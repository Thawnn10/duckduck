import { apiRequest } from './apiClient';
import { RoomSocketClient } from './RoomSocketClient';

export interface VoicePeerStatus {
  userId: string;
  speaking: boolean;
  mutedByMe: boolean;
}

export class VoiceChatManager {
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private remoteAudios = new Map<string, HTMLAudioElement>();
  private mutedPeers = new Set<string>();
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private peerAnalysers = new Map<string, AnalyserNode>();
  private meterTimer: number | null = null;
  private cachedIceServers: RTCIceServer[] | null = null;
  private iceExpiresAtMs = 0;

  public joined = false;
  public micMuted = true;
  public deafened = false;
  public selfSpeaking = false;
  public speakingPeers = new Set<string>();
  public errorCode: string | null = null;

  private listeners = new Set<() => void>();
  private unsubSocket: (() => void) | null = null;

  constructor(
    private readonly selfUserId: string,
    private readonly socket: RoomSocketClient,
  ) {
    this.unsubSocket = this.socket.subscribe((ev) => {
      if (ev.type === 'rtc_offer') void this.handleOffer(ev.fromUserId, ev.payload as RTCSessionDescriptionInit);
      else if (ev.type === 'rtc_answer') void this.handleAnswer(ev.fromUserId, ev.payload as RTCSessionDescriptionInit);
      else if (ev.type === 'rtc_ice') void this.handleIce(ev.fromUserId, ev.payload as RTCIceCandidateInit);
      else if (ev.type === 'voice_state') {
        if (ev.voiceJoined && this.joined && ev.userId !== this.selfUserId) {
          // Deterministic initiator avoids glare: lexicographically smaller userId sends offer
          if (this.selfUserId < ev.userId) {
            void this.initiatePeer(ev.userId);
          }
        } else if (!ev.voiceJoined) {
          this.closePeer(ev.userId);
        }
      }
    });
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  private getFallbackStunServers(): RTCIceServer[] {
    return [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
  }

  private async resolveIceServers(): Promise<RTCIceServer[]> {
    if (this.cachedIceServers && Date.now() < this.iceExpiresAtMs - 60_000) {
      return this.cachedIceServers;
    }
    try {
      const res = await apiRequest<{ iceServers: RTCIceServer[]; ttlSec: number }>(
        '/api/voice/ice-servers',
        { method: 'POST', body: '{}' },
      );
      if (Array.isArray(res.iceServers) && res.iceServers.length > 0) {
        this.cachedIceServers = res.iceServers;
        this.iceExpiresAtMs = Date.now() + Math.max(120, Number(res.ttlSec || 3600)) * 1000;
        return this.cachedIceServers;
      }
    } catch {
      // Offline or unconfigured TURN falls back cleanly to STUN
    }
    return this.getFallbackStunServers();
  }

  public async joinVoice(existingVoiceUserIds: string[]): Promise<boolean> {
    if (this.joined) return true;
    this.errorCode = null;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === 'undefined') {
      this.errorCode = 'VOICE_UNSUPPORTED';
      this.notify();
      return false;
    }

    try {
      this.cachedIceServers = await this.resolveIceServers();
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.micMuted = false;
      for (const tr of this.localStream.getAudioTracks()) tr.enabled = true;

      this.joined = true;
      this.attachAnalyser('__self__', this.localStream);
      this.startSpeakingMeter();
      this.socket.send({ type: 'rtc_join_voice', muted: this.micMuted });

      for (const uid of existingVoiceUserIds) {
        if (uid !== this.selfUserId && this.selfUserId < uid) {
          await this.initiatePeer(uid);
        }
      }
      this.notify();
      return true;
    } catch {
      this.errorCode = 'MIC_PERMISSION_DENIED';
      this.notify();
      return false;
    }
  }

  public leaveVoice(): void {
    this.joined = false;
    this.micMuted = true;
    this.selfSpeaking = false;
    this.speakingPeers.clear();
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    for (const uid of Array.from(this.peers.keys())) {
      this.closePeer(uid);
    }
    if (this.localStream) {
      for (const t of this.localStream.getTracks()) t.stop();
      this.localStream = null;
    }
    this.localAnalyser = null;
    this.socket.send({ type: 'rtc_leave_voice' });
    this.notify();
  }

  public toggleMic(): void {
    if (!this.joined || !this.localStream) return;
    this.micMuted = !this.micMuted;
    for (const t of this.localStream.getAudioTracks()) t.enabled = !this.micMuted;
    this.socket.send({ type: 'rtc_mute_state', muted: this.micMuted });
    this.notify();
  }

  public toggleDeafen(): void {
    this.deafened = !this.deafened;
    for (const [uid, audio] of this.remoteAudios) {
      audio.muted = this.deafened || this.mutedPeers.has(uid);
    }
    this.notify();
  }

  public toggleMutePeer(userId: string): void {
    if (this.mutedPeers.has(userId)) this.mutedPeers.delete(userId);
    else this.mutedPeers.add(userId);
    const audio = this.remoteAudios.get(userId);
    if (audio) audio.muted = this.deafened || this.mutedPeers.has(userId);
    this.notify();
  }

  public isPeerMutedByMe(userId: string): boolean {
    return this.mutedPeers.has(userId);
  }

  private ensurePeer(remoteUserId: string): RTCPeerConnection {
    const existing = this.peers.get(remoteUserId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: this.cachedIceServers ?? this.getFallbackStunServers() });
    this.peers.set(remoteUserId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.socket.send({ type: 'rtc_ice', toUserId: remoteUserId, payload: ev.candidate.toJSON() });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0];
      if (!stream) return;
      let audio = this.remoteAudios.get(remoteUserId);
      if (!audio) {
        audio = new Audio();
        audio.autoplay = true;
        this.remoteAudios.set(remoteUserId, audio);
      }
      audio.srcObject = stream;
      audio.muted = this.deafened || this.mutedPeers.has(remoteUserId);
      void audio.play().catch(() => {});
      this.attachAnalyser(remoteUserId, stream);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(remoteUserId);
      }
    };

    return pc;
  }

  private async initiatePeer(remoteUserId: string): Promise<void> {
    const pc = this.ensurePeer(remoteUserId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.socket.send({ type: 'rtc_offer', toUserId: remoteUserId, payload: offer });
  }

  private async handleOffer(fromUserId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.joined || !offer) return;
    const pc = this.ensurePeer(fromUserId);
    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    this.socket.send({ type: 'rtc_answer', toUserId: fromUserId, payload: answer });
  }

  private async handleAnswer(fromUserId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    const pc = this.peers.get(fromUserId);
    if (!pc || !answer) return;
    await pc.setRemoteDescription(new RTCSessionDescription(answer));
  }

  private async handleIce(fromUserId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const pc = this.peers.get(fromUserId);
    if (!pc || !candidate) return;
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch {
      // Ignore late ICE candidates
    }
  }

  private closePeer(remoteUserId: string): void {
    const pc = this.peers.get(remoteUserId);
    if (pc) {
      pc.close();
      this.peers.delete(remoteUserId);
    }
    const audio = this.remoteAudios.get(remoteUserId);
    if (audio) {
      audio.srcObject = null;
      this.remoteAudios.delete(remoteUserId);
    }
    this.peerAnalysers.delete(remoteUserId);
    this.speakingPeers.delete(remoteUserId);
  }

  private attachAnalyser(id: string, stream: MediaStream): void {
    try {
      if (!this.audioCtx) {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return;
        this.audioCtx = new Ctx();
      }
      const src = this.audioCtx.createMediaStreamSource(stream);
      const analyser = this.audioCtx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      if (id === '__self__') this.localAnalyser = analyser;
      else this.peerAnalysers.set(id, analyser);
    } catch {
      // Audio analysis optional
    }
  }

  private measureSpeaking(analyser: AnalyserNode): boolean {
    const buf = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i];
    return sum / buf.length > 14;
  }

  private startSpeakingMeter(): void {
    if (this.meterTimer !== null) window.clearInterval(this.meterTimer);
    this.meterTimer = window.setInterval(() => {
      let changed = false;
      const selfNow = Boolean(this.localAnalyser && !this.micMuted && this.measureSpeaking(this.localAnalyser));
      if (selfNow !== this.selfSpeaking) {
        this.selfSpeaking = selfNow;
        changed = true;
      }
      for (const [uid, an] of this.peerAnalysers) {
        const active = !this.deafened && !this.mutedPeers.has(uid) && this.measureSpeaking(an);
        const had = this.speakingPeers.has(uid);
        if (active !== had) {
          if (active) this.speakingPeers.add(uid);
          else this.speakingPeers.delete(uid);
          changed = true;
        }
      }
      if (changed) this.notify();
    }, 180);
  }

  public dispose(): void {
    this.leaveVoice();
    this.unsubSocket?.();
    this.unsubSocket = null;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    this.listeners.clear();
  }
}

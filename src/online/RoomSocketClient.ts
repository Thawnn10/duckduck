import { apiRequest } from './apiClient';
import { ONLINE_CONFIG } from './config';
import { MatchResultSummary, MatchSnapshot, RoomChatMessage, RoomMember, RoomMeta } from '../types/online';

export type RoomEvent =
  | {
      type: 'room_snapshot';
      meta: RoomMeta;
      members: RoomMember[];
      startBlockReason: string | null;
      matchSnapshot: MatchSnapshot | null;
      lastResult: MatchResultSummary | null;
    }
  | {
      type: 'lobby_update';
      meta: RoomMeta;
      members: RoomMember[];
      startBlockReason: string | null;
    }
  | { type: 'countdown_started'; endsAtMs: number; serverNowMs: number }
  | { type: 'countdown_cancelled'; reason: string }
  | { type: 'host_changed'; hostUserId: string }
  | { type: 'match_started'; snapshot: MatchSnapshot }
  | {
      type: 'state_delta';
      serverNowMs: number;
      endsAtMs: number;
      players: Array<Record<string, unknown>>;
      ducks: Array<[number, number, number, number, number]>;
    }
  | {
      type: 'ducks_caught';
      userId: string;
      caught: Array<{ id: number; species: string; points: number; rare: boolean }>;
      respawned: Array<{ id: number; species: string; rarity: string; points: number; stageIndex: number; x: number; z: number; yaw: number; speed: number }>;
      playerScore: number;
      playerDucks: number;
      awardedItem: string | null;
    }
  | { type: 'player_swing'; userId: string }
  | { type: 'backup_net_active'; active: boolean }
  | {
      type: 'item_effect';
      effect: { kind: string; sourceUserId: string; targetUserId: string; telegraphUntilMs: number; expiresAtMs: number; reclaimUntilMs?: number };
      droppedDuck: boolean;
      snatchedDuck: boolean;
      snatchedPoints: number;
      spawnedDropDuck: Record<string, unknown> | null;
      serverNowMs: number;
    }
  | { type: 'checkpoint_hit'; label: string }
  | { type: 'stage_advanced'; userId: string; newStageIndex: number | null; newMapId: string | null; finishedMatch: boolean }
  | { type: 'match_result'; result: MatchResultSummary }
  | { type: 'chat_message'; id: string; userId: string; username: string; displayName: string; avatarId: string; text: string; ts: number }
  | { type: 'voice_state'; userId: string; voiceJoined: boolean; voiceMuted: boolean }
  | { type: 'rtc_offer' | 'rtc_answer' | 'rtc_ice'; fromUserId: string; payload: unknown }
  | { type: 'kicked'; roomCode: string }
  | { type: 'action_rejected'; action: string; reason: string }
  | { type: 'error'; code: string }
  | { type: 'pong'; t: number }
  | { type: 'connection_state'; state: 'connecting' | 'connected' | 'reconnecting' | 'disconnected'; pingMs?: number };

const MAX_RECONNECT_ATTEMPTS = 5;

export class RoomSocketClient {
  private ws: WebSocket | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private disposed = false;
  private lastPingMs = 0;
  private listeners = new Set<(ev: RoomEvent) => void>();

  constructor(public readonly roomCode: string) {}

  public subscribe(listener: (ev: RoomEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(ev: RoomEvent): void {
    for (const l of this.listeners) l(ev);
  }

  public async connect(): Promise<void> {
    if (this.disposed) return;
    this.emit({ type: 'connection_state', state: this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting' });

    const ticketRes = await apiRequest<{ ticket: string }>(`/api/rooms/${this.roomCode}/ticket`, {
      method: 'POST',
      body: JSON.stringify({}),
    });

    const wsBase =
      ONLINE_CONFIG.wsBaseUrl ||
      ONLINE_CONFIG.apiBaseUrl.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    const url = `${wsBase}/api/rooms/${this.roomCode}/ws?ticket=${encodeURIComponent(ticketRes.ticket)}`;

    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      let settled = false;

      ws.onopen = () => {
        settled = true;
        this.reconnectAttempts = 0;
        this.emit({ type: 'connection_state', state: 'connected', pingMs: this.lastPingMs });
        this.startPingLoop();
        resolve();
      };

      ws.onmessage = (msgEv) => {
        try {
          const data = JSON.parse(String(msgEv.data)) as RoomEvent & { type: string; t?: number };
          if (data.type === 'pong' && typeof data.t === 'number') {
            this.lastPingMs = Math.max(0, Math.round(performance.now() - data.t));
            this.emit({ type: 'connection_state', state: 'connected', pingMs: this.lastPingMs });
            return;
          }
          this.emit(data);
        } catch {
          // ignore malformed server frame
        }
      };

      ws.onclose = (closeEv) => {
        this.stopPingLoop();
        if (!settled) {
          settled = true;
          reject(new Error(closeEv.reason || 'WS_CONNECT_FAILED'));
        }
        // Do not auto-reconnect on intentional close, kick, or session takeover
        if (this.disposed || closeEv.code === 1000 || closeEv.code === 4001 || closeEv.code === 4003) {
          this.emit({ type: 'connection_state', state: 'disconnected' });
          return;
        }
        this.scheduleReconnect();
      };

      ws.onerror = () => {
        if (!settled) {
          settled = true;
          reject(new Error('WS_ERROR'));
        }
      };
    });
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = window.setInterval(() => {
      this.send({ type: 'ping', t: performance.now(), rttMs: this.lastPingMs });
    }, 3000);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      this.emit({ type: 'connection_state', state: 'disconnected' });
      return;
    }
    const delayMs = Math.min(8000, 1000 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.emit({ type: 'connection_state', state: 'reconnecting' });
    this.reconnectTimer = window.setTimeout(() => {
      void this.connect().catch(() => {
        this.scheduleReconnect();
      });
    }, delayMs);
  }

  public send(payload: Record<string, unknown>): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  public dispose(): void {
    this.disposed = true;
    this.stopPingLoop();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close(1000, 'DISPOSED');
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.listeners.clear();
  }
}

export type { RoomChatMessage };

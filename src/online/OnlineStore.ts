import { SaveData } from '../types/game';
import {
  DailyMissionItem,
  FriendItem,
  MatchResultSummary,
  MatchSnapshot,
  MultiplayerMode,
  OnlineAchievementItem,
  OnlineProfile,
  RoomChatMessage,
  RoomInviteItem,
  RoomMember,
  RoomMeta,
  RoomPrivacy,
} from '../types/online';
import { apiRequest } from './apiClient';
import { isOnlineConfigured } from './config';
import { RoomSocketClient } from './RoomSocketClient';
import { buildCloudOnlySave, computeSaveMerge, SaveMergePreview } from './SaveSyncService';
import { getSupabaseClient } from './supabaseClient';
import { VoiceChatManager } from './VoiceChatManager';

export interface OnlineSnapshot {
  configured: boolean;
  networkOnline: boolean;
  authReady: boolean;
  userId: string | null;
  profile: OnlineProfile | null;
  pendingMerge: SaveMergePreview | null;
  friends: FriendItem[];
  incomingRequests: FriendItem[];
  outgoingRequests: FriendItem[];
  blockedUsers: Array<{ userId: string; profile: OnlineProfile | null }>;
  roomInvites: RoomInviteItem[];
  dailies: DailyMissionItem[];
  dailiesResetUtc: string | null;
  dailyStreak: { current_streak: number; best_streak: number };
  achievements: OnlineAchievementItem[];
  roomMeta: RoomMeta | null;
  roomMembers: RoomMember[];
  roomConnection: 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
  roomPingMs: number;
  startBlockReason: string | null;
  countdownEndsAtMs: number | null;
  chatMessages: RoomChatMessage[];
  activeMatch: MatchSnapshot | null;
  matchResult: MatchResultSummary | null;
  voiceJoined: boolean;
  voiceMicMuted: boolean;
  voiceDeafened: boolean;
  voiceSelfSpeaking: boolean;
  voiceSpeakingUsers: string[];
  voiceError: string | null;
  lastRoomError: string | null;
}

type Listener = (snap: OnlineSnapshot) => void;

export class OnlineStore {
  private state: OnlineSnapshot = {
    configured: isOnlineConfigured(),
    networkOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    authReady: false,
    userId: null,
    profile: null,
    pendingMerge: null,
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    blockedUsers: [],
    roomInvites: [],
    dailies: [],
    dailiesResetUtc: null,
    dailyStreak: { current_streak: 0, best_streak: 0 },
    achievements: [],
    roomMeta: null,
    roomMembers: [],
    roomConnection: 'disconnected',
    roomPingMs: 0,
    startBlockReason: null,
    countdownEndsAtMs: null,
    chatMessages: [],
    activeMatch: null,
    matchResult: null,
    voiceJoined: false,
    voiceMicMuted: true,
    voiceDeafened: false,
    voiceSelfSpeaking: false,
    voiceSpeakingUsers: [],
    voiceError: null,
    lastRoomError: null,
  };

  private listeners = new Set<Listener>();
  private roomClient: RoomSocketClient | null = null;
  private voiceMgr: VoiceChatManager | null = null;
  private unsubRoom: (() => void) | null = null;
  private unsubVoice: (() => void) | null = null;
  private realtimeUnsub: (() => void) | null = null;
  private getLocalSave: () => SaveData;
  private setLocalSave: (s: SaveData) => void;

  constructor(getLocalSave: () => SaveData, setLocalSave: (s: SaveData) => void) {
    this.getLocalSave = getLocalSave;
    this.setLocalSave = setLocalSave;

    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onNetworkChange);
      window.addEventListener('offline', this.onNetworkChange);
    }
    void this.initAuth();
  }

  private onNetworkChange = (): void => {
    this.patch({ networkOnline: navigator.onLine });
  };

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  public getSnapshot(): OnlineSnapshot {
    return this.state;
  }

  public getRoomClient(): RoomSocketClient | null {
    return this.roomClient;
  }

  public getVoiceManager(): VoiceChatManager | null {
    return this.voiceMgr;
  }

  private patch(partial: Partial<OnlineSnapshot>): void {
    this.state = { ...this.state, ...partial };
    for (const l of this.listeners) l(this.state);
  }

  private async initAuth(): Promise<void> {
    const sb = getSupabaseClient();
    if (!sb) {
      this.patch({ authReady: true });
      return;
    }

    const { data } = await sb.auth.getSession();
    const uid = data.session?.user?.id ?? null;
    this.patch({ authReady: true, userId: uid });
    if (uid) {
      await this.loadSignedInData();
    }

    sb.auth.onAuthStateChange((_event, session) => {
      const nextUid = session?.user?.id ?? null;
      const changed = nextUid !== this.state.userId;
      this.patch({ userId: nextUid });
      if (nextUid && changed) {
        void this.loadSignedInData();
      } else if (!nextUid) {
        this.leaveRoom();
        this.teardownRealtime();
        this.patch({
          profile: null,
          pendingMerge: null,
          friends: [],
          incomingRequests: [],
          outgoingRequests: [],
          blockedUsers: [],
          roomInvites: [],
          dailies: [],
          achievements: [],
        });
      }
    });
  }

  public async loadSignedInData(): Promise<void> {
    if (!this.state.configured || !this.state.userId) return;
    try {
      const { profile } = await apiRequest<{ profile: OnlineProfile }>('/api/profile/me');
      this.patch({ profile });

      const mergePreview = computeSaveMerge(this.getLocalSave(), profile);
      if (mergePreview.hasMeaningfulLocalDiff) {
        this.patch({ pendingMerge: mergePreview });
      } else {
        this.setLocalSave(mergePreview.mergedSave);
      }

      await Promise.all([this.refreshFriends(), this.refreshInvites(), this.refreshDailies(), this.refreshAchievements()]);
      await apiRequest('/api/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({ status_activity: this.state.roomMeta ? 'lobby' : 'menu' }),
      }).catch(() => {});

      this.setupRealtimeChannel(profile.id);
    } catch {
      // Offline or unconfigured; local solo mode stays intact
    }
  }

  public async resolveSaveMerge(choice: 'merge' | 'cloud'): Promise<void> {
    const preview = this.state.pendingMerge;
    const profile = this.state.profile;
    if (!preview || !profile) {
      this.patch({ pendingMerge: null });
      return;
    }

    if (choice === 'merge') {
      const merged = preview.mergedSave;
      this.setLocalSave(merged);
      try {
        const res = await apiRequest<{ profile: OnlineProfile }>('/api/profile/sync-merge', {
          method: 'POST',
          body: JSON.stringify({
            highScore: merged.highScore,
            bestDocked: merged.bestDocked,
            unlockedMaps: merged.unlockedMaps,
            unlockedBoats: merged.unlockedBoats,
            unlockedNets: merged.unlockedNets,
            unlockedCosmetics: merged.unlockedCosmetics,
            unlockedTrails: merged.unlockedTrails,
            unlockedFlags: merged.unlockedFlags,
            unlockedFrames: merged.unlockedFrames,
            saveSnapshot: {
              completedQuests: merged.completedQuests,
              unlockedGates: merged.unlockedGates,
              collectionCounts: merged.collectionCounts,
              mapBestScores: merged.mapBestScores,
              totalDocked: merged.totalDocked,
              totalRuns: merged.totalRuns,
            },
          }),
        });
        this.patch({ profile: res.profile, pendingMerge: null });
      } catch {
        this.patch({ pendingMerge: null });
      }
    } else {
      const cloudSave = buildCloudOnlySave(this.getLocalSave(), profile);
      this.setLocalSave(cloudSave);
      this.patch({ pendingMerge: null });
    }
  }

  private setupRealtimeChannel(userId: string): void {
    this.teardownRealtime();
    const sb = getSupabaseClient();
    if (!sb) return;
    // Supabase Realtime is used ONLY for lightweight invite/friend notifications; matches run strictly on DO WebSockets.
    const ch = sb
      .channel(`player-inbox:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_invites', filter: `recipient_id=eq.${userId}` },
        () => void this.refreshInvites(),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'friendships', filter: `addressee_id=eq.${userId}` },
        () => void this.refreshFriends(),
      )
      .subscribe();

    this.realtimeUnsub = () => {
      void sb.removeChannel(ch);
    };
  }

  private teardownRealtime(): void {
    this.realtimeUnsub?.();
    this.realtimeUnsub = null;
  }

  public async refreshProfile(): Promise<void> {
    if (!this.state.userId) return;
    const { profile } = await apiRequest<{ profile: OnlineProfile }>('/api/profile/me');
    this.patch({ profile });
  }

  public async updateProfile(patchBody: Record<string, unknown>): Promise<OnlineProfile> {
    const { profile } = await apiRequest<{ profile: OnlineProfile }>('/api/profile/me', {
      method: 'PATCH',
      body: JSON.stringify(patchBody),
    });
    this.patch({ profile });
    return profile;
  }

  public async refreshFriends(): Promise<void> {
    if (!this.state.userId) return;
    const res = await apiRequest<{
      friends: FriendItem[];
      incoming: FriendItem[];
      outgoing: FriendItem[];
      blocked: Array<{ userId: string; profile: OnlineProfile | null }>;
    }>('/api/friends');
    this.patch({
      friends: res.friends,
      incomingRequests: res.incoming,
      outgoingRequests: res.outgoing,
      blockedUsers: res.blocked,
    });
  }

  public async refreshInvites(): Promise<void> {
    if (!this.state.userId) return;
    const res = await apiRequest<{ invites: RoomInviteItem[] }>('/api/invites');
    this.patch({ roomInvites: res.invites });
  }

  public async refreshDailies(): Promise<void> {
    if (!this.state.userId) return;
    const res = await apiRequest<{
      missions: DailyMissionItem[];
      nextResetUtc: string;
      streak: { current_streak: number; best_streak: number };
    }>('/api/dailies');
    this.patch({
      dailies: res.missions,
      dailiesResetUtc: res.nextResetUtc,
      dailyStreak: res.streak,
    });
  }

  public async refreshAchievements(): Promise<void> {
    if (!this.state.userId) return;
    const res = await apiRequest<{ achievements: OnlineAchievementItem[] }>('/api/achievements');
    this.patch({ achievements: res.achievements });
  }

  public async createAndJoinRoom(mode: MultiplayerMode, mapId: string, privacy: RoomPrivacy): Promise<string> {
    const res = await apiRequest<{ roomCode: string }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify({ mode, mapId, privacy }),
    });
    await this.joinRoom(res.roomCode);
    return res.roomCode;
  }

  public async joinRoom(rawCode: string): Promise<void> {
    const roomCode = rawCode.trim().toUpperCase();
    if (!roomCode) throw new Error('INVALID_ROOM_CODE');
    this.leaveRoom();

    const client = new RoomSocketClient(roomCode);
    this.roomClient = client;

    if (this.state.userId) {
      const vm = new VoiceChatManager(this.state.userId, client);
      this.voiceMgr = vm;
      this.unsubVoice = vm.subscribe(() => {
        this.patch({
          voiceJoined: vm.joined,
          voiceMicMuted: vm.micMuted,
          voiceDeafened: vm.deafened,
          voiceSelfSpeaking: vm.selfSpeaking,
          voiceSpeakingUsers: Array.from(vm.speakingPeers),
          voiceError: vm.errorCode,
        });
      });
    }

    this.unsubRoom = client.subscribe((ev) => {
      if (ev.type === 'connection_state') {
        this.patch({
          roomConnection: ev.state,
          roomPingMs: ev.pingMs ?? this.state.roomPingMs,
        });
      } else if (ev.type === 'room_snapshot') {
        this.patch({
          roomMeta: ev.meta,
          roomMembers: ev.members,
          startBlockReason: ev.startBlockReason,
          activeMatch: ev.matchSnapshot,
          matchResult: ev.lastResult,
          lastRoomError: null,
        });
      } else if (ev.type === 'lobby_update') {
        this.patch({
          roomMeta: ev.meta,
          roomMembers: ev.members,
          startBlockReason: ev.startBlockReason,
          countdownEndsAtMs: ev.meta.countdownEndsAtMs,
          activeMatch: ev.meta.status === 'lobby' ? null : this.state.activeMatch,
          matchResult: ev.meta.status === 'lobby' ? null : this.state.matchResult,
        });
      } else if (ev.type === 'countdown_started') {
        this.patch({ countdownEndsAtMs: ev.endsAtMs, lastRoomError: null });
      } else if (ev.type === 'countdown_cancelled') {
        this.patch({ countdownEndsAtMs: null, lastRoomError: ev.reason });
      } else if (ev.type === 'match_started') {
        this.patch({
          countdownEndsAtMs: null,
          activeMatch: ev.snapshot,
          matchResult: null,
          lastRoomError: null,
        });
      } else if (ev.type === 'match_result') {
        this.patch({ matchResult: ev.result });
        void this.refreshProfile();
        void this.refreshDailies();
        void this.refreshAchievements();
      } else if (ev.type === 'chat_message') {
        this.patch({
          chatMessages: [
            ...this.state.chatMessages.slice(-49),
            {
              id: ev.id,
              userId: ev.userId,
              username: ev.username,
              displayName: ev.displayName,
              avatarId: ev.avatarId,
              text: ev.text,
              ts: ev.ts,
            },
          ],
        });
      } else if (ev.type === 'voice_state') {
        this.patch({
          roomMembers: this.state.roomMembers.map((m) =>
            m.userId === ev.userId ? { ...m, voiceJoined: ev.voiceJoined, voiceMuted: ev.voiceMuted } : m,
          ),
        });
      } else if (ev.type === 'kicked') {
        this.leaveRoom();
        this.patch({ lastRoomError: 'KICKED_BY_HOST' });
      } else if (ev.type === 'error' || ev.type === 'action_rejected') {
        this.patch({ lastRoomError: ev.type === 'error' ? ev.code : ev.reason });
      }
    });

    await client.connect();
  }

  public leaveRoom(): void {
    this.roomClient?.send({ type: 'leave_room' });
    this.unsubVoice?.();
    this.unsubVoice = null;
    this.voiceMgr?.dispose();
    this.voiceMgr = null;
    this.unsubRoom?.();
    this.unsubRoom = null;
    this.roomClient?.dispose();
    this.roomClient = null;
    this.patch({
      roomMeta: null,
      roomMembers: [],
      roomConnection: 'disconnected',
      startBlockReason: null,
      countdownEndsAtMs: null,
      chatMessages: [],
      activeMatch: null,
      matchResult: null,
      voiceJoined: false,
      voiceMicMuted: true,
      voiceDeafened: false,
      voiceSelfSpeaking: false,
      voiceSpeakingUsers: [],
      voiceError: null,
    });
  }

  public async signOut(): Promise<void> {
    this.leaveRoom();
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut();
    }
  }

  public dispose(): void {
    this.leaveRoom();
    this.teardownRealtime();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onNetworkChange);
      window.removeEventListener('offline', this.onNetworkChange);
    }
    this.listeners.clear();
  }
}

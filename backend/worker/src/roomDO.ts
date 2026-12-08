import { DurableObject } from 'cloudflare:workers';
import { verifyRoomTicket } from './auth';
import { sanitizeChatText } from './items';
import { AuthoritativeMatchSim, MatchFinishSummary } from './matchSim';
import {
  isValidMapId,
  isValidMode,
  MULTIPLAYER_BOAT_STATS,
  MULTIPLAYER_NET_STATS,
  ValidMapId,
} from './sharedCatalog';
import { persistMatchResult } from './supabaseAdmin';
import { Env, MultiplayerMode, RoomPrivacy, RoomTicketClaims } from './types';

const MAX_PLAYERS = 4;
const COUNTDOWN_MS = 3000;
const RECONNECT_GRACE_MS = 30_000;
const TICK_INTERVAL_MS = 100; // 10 Hz authoritative delta broadcast
const MAX_MESSAGE_BYTES = 8192;
const CHAT_COOLDOWN_MS = 1200;

export interface RoomMetaState {
  roomCode: string;
  hostUserId: string;
  mode: MultiplayerMode;
  mapId: ValidMapId;
  privacy: RoomPrivacy;
  status: 'lobby' | 'countdown' | 'playing' | 'ended';
  countdownEndsAtMs: number | null;
  matchId: string | null;
  createdAtMs: number;
}

export interface RoomMemberRecord {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarFrame: string;
  boatId: string;
  netId: string;
  trailId: string;
  flagId: string;
  ready: boolean;
  connected: boolean;
  pingMs: number;
  voiceJoined: boolean;
  voiceMuted: boolean;
  allowChat: boolean;
  allowVoice: boolean;
  joinedAtMs: number;
  disconnectedAtMs: number | null;
}

interface WsAttachment {
  userId: string;
  username: string;
  lastChatAtMs: number;
}

export { sanitizeChatText };

export class GameRoomDO extends DurableObject<Env> {
  private meta: RoomMetaState | null = null;
  private members = new Map<string, RoomMemberRecord>();
  private kickedUsers = new Set<string>();
  // shortcut: active 2-4 min match sim stays in DO memory while 100ms alarms keep DO awake; meta/members/kicked/lastResult persist in SQLite.
  private sim: AuthoritativeMatchSim | null = null;
  private lastResult: MatchFinishSummary | null = null;
  private resultPersisted = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_kv (
          k TEXT PRIMARY KEY,
          v TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS room_nonces (
          nonce TEXT PRIMARY KEY,
          exp_ms INTEGER NOT NULL
        );
      `);
      this.restoreStateFromSql();
    });
  }

  private sqlGet<T>(key: string): T | null {
    const rows = this.ctx.storage.sql
      .exec<{ v: string }>('SELECT v FROM room_kv WHERE k = ?', key)
      .toArray();
    if (rows.length === 0) return null;
    try {
      return JSON.parse(rows[0].v) as T;
    } catch {
      return null;
    }
  }

  private sqlPut(key: string, value: unknown): void {
    this.ctx.storage.sql.exec(
      'INSERT INTO room_kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v',
      key,
      JSON.stringify(value),
    );
  }

  private restoreStateFromSql(): void {
    this.meta = this.sqlGet<RoomMetaState>('meta');
    const savedMembers = this.sqlGet<RoomMemberRecord[]>('members');
    if (Array.isArray(savedMembers)) {
      for (const m of savedMembers) this.members.set(m.userId, m);
    }
    const savedKicked = this.sqlGet<string[]>('kicked');
    if (Array.isArray(savedKicked)) {
      for (const k of savedKicked) this.kickedUsers.add(k);
    }
    this.lastResult = this.sqlGet<MatchFinishSummary>('lastResult');
    this.resultPersisted = Boolean(this.sqlGet<boolean>('resultPersisted'));
  }

  private persistMetaAndMembers(): void {
    if (this.meta) this.sqlPut('meta', this.meta);
    this.sqlPut('members', Array.from(this.members.values()));
    this.sqlPut('kicked', Array.from(this.kickedUsers));
  }

  async initRoom(opts: {
    roomCode: string;
    hostUserId: string;
    mode: MultiplayerMode;
    mapId: ValidMapId;
    privacy: RoomPrivacy;
  }): Promise<{ ok: true; meta: RoomMetaState }> {
    const now = Date.now();
    this.meta = {
      roomCode: opts.roomCode,
      hostUserId: opts.hostUserId,
      mode: opts.mode,
      mapId: opts.mapId,
      privacy: opts.privacy,
      status: 'lobby',
      countdownEndsAtMs: null,
      matchId: null,
      createdAtMs: now,
    };
    this.members.clear();
    this.kickedUsers.clear();
    this.sim = null;
    this.lastResult = null;
    this.resultPersisted = false;
    this.persistMetaAndMembers();
    this.sqlPut('resultPersisted', false);
    return { ok: true, meta: this.meta };
  }

  async checkEligibility(userId: string): Promise<{
    exists: boolean;
    allowed: boolean;
    reason?: string;
    meta?: RoomMetaState;
  }> {
    if (!this.meta) return { exists: false, allowed: false, reason: 'ROOM_NOT_FOUND' };
    if (this.kickedUsers.has(userId)) return { exists: true, allowed: false, reason: 'KICKED' };

    const existing = this.members.get(userId);
    if (!existing && this.members.size >= MAX_PLAYERS) {
      return { exists: true, allowed: false, reason: 'ROOM_FULL', meta: this.meta };
    }
    if (!existing && this.meta.status === 'playing') {
      return { exists: true, allowed: false, reason: 'MATCH_IN_PROGRESS', meta: this.meta };
    }
    return { exists: true, allowed: true, meta: this.meta };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return Response.json({ error: 'EXPECTED_WEBSOCKET' }, { status: 426 });
    }

    const ticket = url.searchParams.get('ticket') || '';
    if (!this.meta) {
      return Response.json({ error: 'ROOM_NOT_FOUND' }, { status: 404 });
    }

    const claims = await verifyRoomTicket(ticket, this.meta.roomCode, this.env);
    if (!claims) {
      return Response.json({ error: 'INVALID_OR_EXPIRED_TICKET' }, { status: 401 });
    }

    const nowMs = Date.now();
    this.ctx.storage.sql.exec('DELETE FROM room_nonces WHERE exp_ms <= ?', nowMs);
    const seenNonce = this.ctx.storage.sql
      .exec<{ nonce: string }>('SELECT nonce FROM room_nonces WHERE nonce = ?', claims.nonce)
      .toArray();
    if (seenNonce.length > 0) {
      return Response.json({ error: 'TICKET_REPLAYED' }, { status: 403 });
    }
    this.ctx.storage.sql.exec(
      'INSERT INTO room_nonces (nonce, exp_ms) VALUES (?, ?)',
      claims.nonce,
      claims.exp,
    );

    const elig = await this.checkEligibility(claims.sub);
    if (!elig.allowed) {
      return Response.json({ error: elig.reason || 'FORBIDDEN' }, { status: 403 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    // Close stale sockets for the same user (reconnect takeover)
    for (const oldWs of this.ctx.getWebSockets(claims.sub)) {
      try {
        oldWs.close(4001, 'REPLACED_BY_NEW_SESSION');
      } catch {
        // ignore
      }
    }

    this.ctx.acceptWebSocket(server, [claims.sub]);
    const att: WsAttachment = {
      userId: claims.sub,
      username: claims.username,
      lastChatAtMs: 0,
    };
    server.serializeAttachment(att);

    this.upsertMemberOnJoin(claims);
    this.sendToSocket(server, {
      type: 'room_snapshot',
      meta: this.meta,
      members: Array.from(this.members.values()),
      startBlockReason: this.getStartBlockReason(),
      matchSnapshot: this.buildFullMatchSnapshot(),
      lastResult: this.lastResult,
    });
    this.broadcastLobbyState(claims.sub);

    return new Response(null, { status: 101, webSocket: client });
  }

  private upsertMemberOnJoin(claims: RoomTicketClaims): void {
    const now = Date.now();
    const prev = this.members.get(claims.sub);
    if (prev) {
      prev.connected = true;
      prev.disconnectedAtMs = null;
      prev.displayName = claims.displayName;
      prev.avatarId = claims.avatarId;
      prev.avatarFrame = claims.avatarFrame;
      prev.allowChat = claims.allowChat;
      prev.allowVoice = claims.allowVoice;
      if (this.sim) {
        const sp = this.sim.players.get(claims.sub);
        if (sp) {
          sp.connected = true;
          sp.disconnectedAtMs = null;
        }
      }
    } else {
      if (this.members.size === 0 && this.meta) {
        this.meta.hostUserId = claims.sub;
      }
      this.members.set(claims.sub, {
        userId: claims.sub,
        username: claims.username,
        displayName: claims.displayName,
        avatarId: claims.avatarId,
        avatarFrame: claims.avatarFrame,
        boatId: MULTIPLAYER_BOAT_STATS[claims.boatId] ? claims.boatId : 'classic',
        netId: MULTIPLAYER_NET_STATS[claims.netId] ? claims.netId : 'basic',
        trailId: claims.trailId || 'none',
        flagId: claims.flagId || 'none',
        ready: this.meta?.hostUserId === claims.sub,
        connected: true,
        pingMs: 0,
        voiceJoined: false,
        voiceMuted: true,
        allowChat: claims.allowChat,
        allowVoice: claims.allowVoice,
        joinedAtMs: now,
        disconnectedAtMs: null,
      });
    }
    this.persistMetaAndMembers();
  }

  private getStartBlockReason(): string | null {
    if (!this.meta) return 'NO_ROOM';
    if (this.meta.status !== 'lobby') return 'NOT_IN_LOBBY';
    const list = Array.from(this.members.values());
    if (list.length < 2) return 'NEED_MIN_2_PLAYERS';
    const unready = list.filter((m) => m.userId !== this.meta!.hostUserId && !m.ready);
    if (unready.length > 0) return 'PLAYERS_NOT_READY';
    const disconnected = list.filter((m) => !m.connected);
    if (disconnected.length > 0) return 'PLAYERS_DISCONNECTED';
    return null;
  }

  private sendToSocket(ws: WebSocket, payload: unknown): void {
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Closed socket cleaned up by runtime
    }
  }

  private broadcast(payload: unknown, exceptUserId?: string): void {
    const raw = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      if (exceptUserId) {
        const att = ws.deserializeAttachment() as WsAttachment | null;
        if (att?.userId === exceptUserId) continue;
      }
      try {
        ws.send(raw);
      } catch {
        // Ignore dead socket
      }
    }
  }

  private sendToUser(userId: string, payload: unknown): void {
    const raw = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets(userId)) {
      try {
        ws.send(raw);
      } catch {
        // ignore
      }
    }
  }

  private broadcastLobbyState(exceptUserId?: string): void {
    if (!this.meta) return;
    this.broadcast(
      {
        type: 'lobby_update',
        meta: this.meta,
        members: Array.from(this.members.values()),
        startBlockReason: this.getStartBlockReason(),
      },
      exceptUserId,
    );
  }

  private buildFullMatchSnapshot() {
    if (!this.sim) return null;
    const now = Date.now();
    return {
      matchId: this.sim.matchId,
      mode: this.sim.mode,
      mapId: this.sim.mapId,
      seed: this.sim.seed,
      startedAtMs: this.sim.startedAtMs,
      endsAtMs: this.sim.endsAtMs,
      serverNowMs: now,
      stages: this.sim.stages,
      players: Array.from(this.sim.players.values()),
      ducks: this.sim.ducks.filter((d) => !d.caught),
      activeEffects: this.sim.activeEffects,
    };
  }

  private handoffHostIfNeeded(departingUserId: string): void {
    if (!this.meta || this.meta.hostUserId !== departingUserId) return;
    const next = Array.from(this.members.values()).find((m) => m.userId !== departingUserId && m.connected)
      ?? Array.from(this.members.values()).find((m) => m.userId !== departingUserId);
    if (next) {
      this.meta.hostUserId = next.userId;
      next.ready = true;
      this.broadcast({ type: 'host_changed', hostUserId: next.userId });
    }
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== 'string') {
      this.sendToSocket(ws, { type: 'error', code: 'BINARY_NOT_SUPPORTED' });
      return;
    }
    if (message.length > MAX_MESSAGE_BYTES) {
      this.sendToSocket(ws, { type: 'error', code: 'PAYLOAD_TOO_LARGE' });
      return;
    }

    let msg: Record<string, unknown>;
    try {
      const parsed = JSON.parse(message);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('bad');
      }
      msg = parsed as Record<string, unknown>;
    } catch {
      this.sendToSocket(ws, { type: 'error', code: 'MALFORMED_JSON' });
      return;
    }

    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att || !this.meta) return;
    const userId = att.userId;
    const member = this.members.get(userId);
    if (!member) return;
    const now = Date.now();

    switch (msg.type) {
      case 'ping': {
        if (typeof msg.rttMs === 'number' && Number.isFinite(msg.rttMs)) {
          member.pingMs = Math.max(0, Math.min(9999, Math.round(msg.rttMs)));
        }
        this.sendToSocket(ws, { type: 'pong', t: msg.t ?? now, serverNowMs: now });
        return;
      }

      case 'set_ready': {
        if (this.meta.status !== 'lobby' && this.meta.status !== 'countdown') return;
        member.ready = Boolean(msg.ready);
        if (!member.ready && this.meta.status === 'countdown') {
          this.meta.status = 'lobby';
          this.meta.countdownEndsAtMs = null;
          this.broadcast({ type: 'countdown_cancelled', reason: 'PLAYER_UNREADY' });
        }
        this.persistMetaAndMembers();
        this.broadcastLobbyState();
        return;
      }

      case 'set_loadout': {
        if (this.meta.status !== 'lobby') return;
        if (typeof msg.boatId === 'string' && MULTIPLAYER_BOAT_STATS[msg.boatId]) {
          member.boatId = msg.boatId;
        }
        if (typeof msg.netId === 'string' && MULTIPLAYER_NET_STATS[msg.netId]) {
          member.netId = msg.netId;
        }
        if (typeof msg.trailId === 'string') member.trailId = msg.trailId.slice(0, 32);
        if (typeof msg.flagId === 'string') member.flagId = msg.flagId.slice(0, 32);
        this.persistMetaAndMembers();
        this.broadcastLobbyState();
        return;
      }

      case 'update_room_config': {
        if (userId !== this.meta.hostUserId || this.meta.status !== 'lobby') {
          this.sendToSocket(ws, { type: 'error', code: 'HOST_ONLY' });
          return;
        }
        if (typeof msg.mode === 'string' && isValidMode(msg.mode)) {
          this.meta.mode = msg.mode;
        }
        if (typeof msg.mapId === 'string' && isValidMapId(msg.mapId)) {
          this.meta.mapId = msg.mapId;
        }
        if (msg.privacy === 'private' || msg.privacy === 'friends') {
          this.meta.privacy = msg.privacy;
        }
        this.persistMetaAndMembers();
        this.broadcastLobbyState();
        return;
      }

      case 'kick_player': {
        if (userId !== this.meta.hostUserId || this.meta.status !== 'lobby') {
          this.sendToSocket(ws, { type: 'error', code: 'HOST_ONLY' });
          return;
        }
        const targetId = typeof msg.targetUserId === 'string' ? msg.targetUserId : '';
        if (!targetId || targetId === userId || !this.members.has(targetId)) return;
        this.kickedUsers.add(targetId);
        this.members.delete(targetId);
        this.persistMetaAndMembers();
        this.sendToUser(targetId, { type: 'kicked', roomCode: this.meta.roomCode });
        for (const s of this.ctx.getWebSockets(targetId)) {
          try {
            s.close(4003, 'KICKED_BY_HOST');
          } catch {
            // ignore
          }
        }
        this.broadcastLobbyState();
        return;
      }

      case 'start_match': {
        if (userId !== this.meta.hostUserId) {
          this.sendToSocket(ws, { type: 'error', code: 'HOST_ONLY' });
          return;
        }
        const block = this.getStartBlockReason();
        if (block) {
          this.sendToSocket(ws, { type: 'error', code: block });
          return;
        }
        this.meta.status = 'countdown';
        this.meta.countdownEndsAtMs = now + COUNTDOWN_MS;
        this.persistMetaAndMembers();
        this.broadcastLobbyState();
        this.broadcast({ type: 'countdown_started', endsAtMs: this.meta.countdownEndsAtMs, serverNowMs: now });
        await this.ctx.storage.setAlarm(this.meta.countdownEndsAtMs);
        return;
      }

      case 'return_to_lobby': {
        if (userId !== this.meta.hostUserId || this.meta.status !== 'ended') return;
        this.meta.status = 'lobby';
        this.meta.countdownEndsAtMs = null;
        this.meta.matchId = null;
        this.sim = null;
        for (const m of this.members.values()) {
          m.ready = m.userId === this.meta.hostUserId;
        }
        this.persistMetaAndMembers();
        this.broadcastLobbyState();
        return;
      }

      case 'leave_room': {
        this.removeMemberFully(userId, 'LEFT_VOLUNTARILY');
        try {
          ws.close(1000, 'LEFT');
        } catch {
          // ignore
        }
        return;
      }

      case 'move': {
        if (this.meta.status !== 'playing' || !this.sim) return;
        this.sim.applyMove(
          userId,
          Number(msg.x),
          Number(msg.z),
          Number(msg.yaw),
          Number(msg.speed ?? 0),
          Boolean(msg.braking),
          now,
        );
        return;
      }

      case 'swing_net': {
        if (this.meta.status !== 'playing' || !this.sim) return;
        const yaw = typeof msg.yaw === 'number' ? msg.yaw : 0;
        const res = this.sim.handleSwing(userId, yaw, now);
        if (!res.accepted) {
          this.sendToSocket(ws, { type: 'action_rejected', action: 'swing_net', reason: res.reason });
          return;
        }
        if (res.caughtDucks.length > 0) {
          this.broadcast({
            type: 'ducks_caught',
            userId,
            caught: res.caughtDucks,
            respawned: res.respawnedDucks,
            playerScore: this.sim.players.get(userId)?.score ?? 0,
            playerDucks: this.sim.players.get(userId)?.ducksCaught ?? 0,
            awardedItem: res.awardedItem,
          });
        } else {
          this.broadcast({ type: 'player_swing', userId }, userId);
        }
        return;
      }

      case 'switch_backup_net': {
        if (this.meta.status !== 'playing' || !this.sim) return;
        const switched = this.sim.switchToBackupNet(userId, now);
        if (switched) {
          this.sendToSocket(ws, { type: 'backup_net_active', active: true });
        }
        return;
      }

      case 'use_item': {
        if (this.meta.status !== 'playing' || !this.sim) return;
        const targetUserId = typeof msg.targetUserId === 'string' ? msg.targetUserId : undefined;
        const res = this.sim.useHeldItem(userId, targetUserId, now);
        if (!res.ok || !res.effect) {
          this.sendToSocket(ws, { type: 'action_rejected', action: 'use_item', reason: res.reason });
          return;
        }
        this.broadcast({
          type: 'item_effect',
          effect: res.effect,
          droppedDuck: res.droppedDuck ?? false,
          snatchedDuck: res.snatchedDuck ?? false,
          snatchedPoints: res.snatchedPoints ?? 0,
          spawnedDropDuck: res.spawnedDropDuck ?? null,
          serverNowMs: now,
        });
        return;
      }

      case 'enter_gate': {
        if (this.meta.status !== 'playing' || !this.sim) return;
        const res = this.sim.tryEnterGate(userId, now);
        if (!res.ok) {
          this.sendToSocket(ws, { type: 'action_rejected', action: 'enter_gate', reason: res.reason });
          return;
        }
        this.broadcast({
          type: 'stage_advanced',
          userId,
          newStageIndex: res.newStageIndex ?? null,
          newMapId: res.newMapId ?? null,
          finishedMatch: Boolean(res.finishedMatch),
        });
        return;
      }

      case 'chat_send': {
        if (!member.allowChat) {
          this.sendToSocket(ws, { type: 'error', code: 'CHAT_DISABLED_BY_PRIVACY' });
          return;
        }
        if (now - att.lastChatAtMs < CHAT_COOLDOWN_MS) {
          this.sendToSocket(ws, { type: 'error', code: 'CHAT_RATE_LIMIT' });
          return;
        }
        const rawText = typeof msg.text === 'string' ? msg.text : '';
        const text = sanitizeChatText(rawText);
        if (!text) return;
        att.lastChatAtMs = now;
        ws.serializeAttachment(att);
        this.broadcast({
          type: 'chat_message',
          id: crypto.randomUUID(),
          userId,
          username: member.username,
          displayName: member.displayName,
          avatarId: member.avatarId,
          text,
          ts: now,
        });
        return;
      }

      case 'rtc_join_voice': {
        if (!member.allowVoice) {
          this.sendToSocket(ws, { type: 'error', code: 'VOICE_DISABLED_BY_PRIVACY' });
          return;
        }
        member.voiceJoined = true;
        member.voiceMuted = Boolean(msg.muted);
        this.persistMetaAndMembers();
        this.broadcast({
          type: 'voice_state',
          userId,
          voiceJoined: true,
          voiceMuted: member.voiceMuted,
        });
        return;
      }

      case 'rtc_leave_voice': {
        member.voiceJoined = false;
        member.voiceMuted = true;
        this.persistMetaAndMembers();
        this.broadcast({
          type: 'voice_state',
          userId,
          voiceJoined: false,
          voiceMuted: true,
        });
        return;
      }

      case 'rtc_mute_state': {
        member.voiceMuted = Boolean(msg.muted);
        this.persistMetaAndMembers();
        this.broadcast({
          type: 'voice_state',
          userId,
          voiceJoined: member.voiceJoined,
          voiceMuted: member.voiceMuted,
        });
        return;
      }

      case 'rtc_offer':
      case 'rtc_answer':
      case 'rtc_ice': {
        const toUserId = typeof msg.toUserId === 'string' ? msg.toUserId : '';
        const target = this.members.get(toUserId);
        if (!target || !target.connected || !target.voiceJoined || !member.voiceJoined) return;
        this.sendToUser(toUserId, {
          type: msg.type,
          fromUserId: userId,
          payload: msg.payload ?? null,
        });
        return;
      }

      default:
        this.sendToSocket(ws, { type: 'error', code: 'UNKNOWN_MESSAGE_TYPE' });
    }
  }

  private removeMemberFully(userId: string, reason: string): void {
    const existed = this.members.delete(userId);
    if (!existed || !this.meta) return;
    if (this.meta.status === 'countdown') {
      this.meta.status = 'lobby';
      this.meta.countdownEndsAtMs = null;
      this.broadcast({ type: 'countdown_cancelled', reason });
    }
    this.handoffHostIfNeeded(userId);
    this.persistMetaAndMembers();
    this.broadcastLobbyState();
  }

  async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    if (code === 4001) return; // Replaced by newer reconnect socket
    const att = ws.deserializeAttachment() as WsAttachment | null;
    if (!att || !this.meta) return;
    // Only mark disconnected if user has no other live socket attached
    if (this.ctx.getWebSockets(att.userId).length > 0) return;

    const m = this.members.get(att.userId);
    if (!m) return;
    const now = Date.now();
    m.connected = false;
    m.disconnectedAtMs = now;
    m.voiceJoined = false;
    m.voiceMuted = true;

    if (this.sim) {
      const sp = this.sim.players.get(att.userId);
      if (sp) {
        sp.connected = false;
        sp.disconnectedAtMs = now;
      }
    }

    this.handoffHostIfNeeded(att.userId);
    this.persistMetaAndMembers();
    this.broadcastLobbyState();

    if (this.meta.status === 'lobby' || this.meta.status === 'countdown') {
      await this.ctx.storage.setAlarm(now + RECONNECT_GRACE_MS);
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws, 1006);
  }

  async alarm(): Promise<void> {
    if (!this.meta) return;
    const now = Date.now();

    // Purge members whose reconnect grace period expired in lobby
    if (this.meta.status === 'lobby' || this.meta.status === 'countdown') {
      let purged = false;
      for (const [uid, m] of this.members) {
        if (!m.connected && m.disconnectedAtMs && now - m.disconnectedAtMs >= RECONNECT_GRACE_MS) {
          this.members.delete(uid);
          this.handoffHostIfNeeded(uid);
          purged = true;
        }
      }
      if (purged) {
        this.persistMetaAndMembers();
        this.broadcastLobbyState();
      }
    }

    // Start match when countdown expires
    if (this.meta.status === 'countdown' && this.meta.countdownEndsAtMs !== null) {
      if (now >= this.meta.countdownEndsAtMs) {
        const blockCheck = Array.from(this.members.values()).filter((m) => m.connected).length >= 2;
        if (!blockCheck) {
          this.meta.status = 'lobby';
          this.meta.countdownEndsAtMs = null;
          this.persistMetaAndMembers();
          this.broadcast({ type: 'countdown_cancelled', reason: 'NEED_MIN_2_PLAYERS' });
          this.broadcastLobbyState();
          return;
        }

        const randBytes = new Uint32Array(1);
        crypto.getRandomValues(randBytes);
        const matchId = crypto.randomUUID();
        this.meta.status = 'playing';
        this.meta.countdownEndsAtMs = null;
        this.meta.matchId = matchId;
        this.resultPersisted = false;
        this.sqlPut('resultPersisted', false);

        this.sim = new AuthoritativeMatchSim({
          matchId,
          mode: this.meta.mode,
          mapId: this.meta.mapId,
          seed: randBytes[0],
          startedAtMs: now,
          roster: Array.from(this.members.values()),
        });
        this.persistMetaAndMembers();

        this.broadcast({
          type: 'match_started',
          snapshot: this.buildFullMatchSnapshot(),
        });
        await this.ctx.storage.setAlarm(now + TICK_INTERVAL_MS);
        return;
      } else {
        await this.ctx.storage.setAlarm(this.meta.countdownEndsAtMs);
        return;
      }
    }

    // Active match simulation tick
    if (this.meta.status === 'playing' && this.sim) {
      const stepRes = this.sim.step(now);

      for (const hit of stepRes.checkpointsHit) {
        this.sendToUser(hit.userId, { type: 'checkpoint_hit', label: hit.label });
      }

      if (stepRes.finished) {
        await this.finalizeMatch(now);
        return;
      }

      this.broadcast({
        type: 'state_delta',
        serverNowMs: now,
        endsAtMs: this.sim.endsAtMs,
        players: Array.from(this.sim.players.values()).map((p) => ({
          userId: p.userId,
          x: p.x,
          z: p.z,
          yaw: p.yaw,
          speed: p.speed,
          score: p.score,
          ducksCaught: p.ducksCaught,
          onboardDucks: p.onboardDucks,
          rareDucks: p.rareDucks,
          stageIndex: p.stageIndex,
          stageDucks: p.stageDucks,
          stageSpecialOrRare: p.stageSpecialOrRare,
          visitedCheckpoints: p.visitedCheckpoints,
          gateUnlocked: p.gateUnlocked,
          finished: p.finished,
          heldItem: p.heldItem,
          blindedUntilMs: p.blindedUntilMs,
          waveRockTelegraphUntilMs: p.waveRockTelegraphUntilMs,
          waveRockUntilMs: p.waveRockUntilMs,
          netJammedUntilMs: p.netJammedUntilMs,
          usingBackupNet: p.usingBackupNet,
          reclaimBuffUntilMs: p.reclaimBuffUntilMs,
          connected: p.connected,
        })),
        ducks: this.sim.ducks
          .filter((d) => !d.caught)
          .map((d) => [d.id, d.x, d.z, Number(d.yaw.toFixed(2)), d.stageIndex]),
      });

      await this.ctx.storage.setAlarm(now + TICK_INTERVAL_MS);
      return;
    }

    // Retry match result persistence if ended & previous write failed
    if (this.meta.status === 'ended' && this.lastResult && !this.resultPersisted) {
      await this.tryPersistResult(this.lastResult);
    }
  }

  private async finalizeMatch(now: number): Promise<void> {
    if (!this.meta || !this.sim) return;
    const summary = this.sim.computeStandings(now);
    this.meta.status = 'ended';
    this.lastResult = summary;
    this.sqlPut('lastResult', summary);
    this.persistMetaAndMembers();

    this.broadcast({ type: 'match_result', result: summary });
    await this.tryPersistResult(summary);
  }

  private async tryPersistResult(summary: MatchFinishSummary): Promise<void> {
    if (!this.meta || this.resultPersisted) return;
    const res = await persistMatchResult(this.env, {
      matchId: summary.matchId,
      roomCode: this.meta.roomCode,
      mode: summary.mode,
      mapId: summary.mapId,
      seed: summary.seed,
      startedAtIso: new Date(this.sim?.startedAtMs ?? Date.now() - summary.durationSec * 1000).toISOString(),
      endedAtIso: new Date().toISOString(),
      durationSec: summary.durationSec,
      winnerId: summary.winnerId,
      standings: summary.standings,
    });
    if (res.ok) {
      this.resultPersisted = true;
      this.sqlPut('resultPersisted', true);
    } else {
      await this.ctx.storage.setAlarm(Date.now() + 5000);
    }
  }
}

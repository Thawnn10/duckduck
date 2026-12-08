import { getDailyMissionsForUtcDate, getUtcDateKey, SERVER_ACHIEVEMENTS } from './sharedCatalog';
import { Env } from './types';

export interface ProfileRecord {
  id: string;
  username: string;
  display_name: string;
  friend_code: string;
  avatar_id: string;
  avatar_url: string | null;
  avatar_frame: string;
  level: number;
  xp: number;
  coins: number;
  high_score: number;
  best_docked: number;
  total_ducks_caught: number;
  total_matches: number;
  wins: number;
  losses: number;
  equipped_boat: string;
  equipped_net: string;
  equipped_trail: string;
  equipped_flag: string;
  equipped_cosmetics: string[];
  unlocked_maps: string[];
  unlocked_boats: string[];
  unlocked_nets: string[];
  unlocked_cosmetics: string[];
  unlocked_trails: string[];
  unlocked_flags: string[];
  unlocked_frames: string[];
  boat_upgrades: Record<string, number>;
  collection_counts: Record<string, number>;
  save_version: number;
  save_snapshot: Record<string, unknown>;
  privacy_show_online: boolean;
  privacy_allow_friend_requests: boolean;
  privacy_allow_room_chat: boolean;
  privacy_allow_voice: boolean;
  privacy_public_leaderboard: boolean;
  status_activity: 'offline' | 'menu' | 'lobby' | 'playing';
  last_seen_at: string;
  deleted_at: string | null;
}

/**
 * Ephemeral in-memory test store used ONLY when `env.LOCAL_TEST_STORE === 'memory'`
 * during local `wrangler dev --local` integration verification without live Supabase credentials.
 */
const memoryProfiles = new Map<string, ProfileRecord>();

export function hasLiveSupabase(env: Env): boolean {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY && env.LOCAL_TEST_STORE !== 'memory');
}

function getOrCreateTestProfile(userId: string): ProfileRecord {
  const existing = memoryProfiles.get(userId);
  if (existing) return existing;
  const suffix = userId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase() || 'TEST01';
  const created: ProfileRecord = {
    id: userId,
    username: `duck_${suffix.toLowerCase()}`,
    display_name: `Captain ${suffix}`,
    friend_code: `DC-${suffix.padEnd(6, '0')}`,
    avatar_id: 'brand_duck',
    avatar_url: null,
    avatar_frame: 'wood_classic',
    level: 1,
    xp: 0,
    coins: 120,
    high_score: 0,
    best_docked: 0,
    total_ducks_caught: 0,
    total_matches: 0,
    wins: 0,
    losses: 0,
    equipped_boat: 'classic',
    equipped_net: 'basic',
    equipped_trail: 'none',
    equipped_flag: 'none',
    equipped_cosmetics: [],
    unlocked_maps: ['green_valley'],
    unlocked_boats: ['classic'],
    unlocked_nets: ['basic'],
    unlocked_cosmetics: [],
    unlocked_trails: ['none'],
    unlocked_flags: ['none'],
    unlocked_frames: ['wood_classic'],
    boat_upgrades: { classic: 1, fishing: 1, reinforced: 1, catamaran: 1, collector: 1 },
    collection_counts: {},
    save_version: 3,
    save_snapshot: {},
    privacy_show_online: true,
    privacy_allow_friend_requests: true,
    privacy_allow_room_chat: true,
    privacy_allow_voice: true,
    privacy_public_leaderboard: true,
    status_activity: 'menu',
    last_seen_at: new Date().toISOString(),
    deleted_at: null,
  };
  memoryProfiles.set(userId, created);
  return created;
}

async function sbFetch(
  env: Env,
  path: string,
  init: RequestInit = {},
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const base = (env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY || '';
  const headers = new Headers(init.headers);
  headers.set('apikey', key);
  headers.set('Authorization', `Bearer ${key}`);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${base}${path}`, { ...init, headers });
  let data: unknown = null;
  const txt = await res.text();
  if (txt) {
    try {
      data = JSON.parse(txt);
    } catch {
      data = txt;
    }
  }
  return { ok: res.ok, status: res.status, data };
}

export async function getProfileById(env: Env, userId: string): Promise<ProfileRecord | null> {
  if (!hasLiveSupabase(env)) {
    return env.LOCAL_TEST_STORE === 'memory' ? getOrCreateTestProfile(userId) : null;
  }
  const res = await sbFetch(
    env,
    `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}&deleted_at=is.null&select=*`,
  );
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) return null;
  return res.data[0] as ProfileRecord;
}

export async function checkUsernameAvailable(env: Env, username: string): Promise<boolean> {
  if (!hasLiveSupabase(env)) {
    for (const p of memoryProfiles.values()) {
      if (p.username.toLowerCase() === username.toLowerCase()) return false;
    }
    return true;
  }
  const res = await sbFetch(
    env,
    `/rest/v1/profiles?username=ilike.${encodeURIComponent(username)}&select=id&limit=1`,
  );
  return res.ok && Array.isArray(res.data) && res.data.length === 0;
}

export async function triggerNonEnumeratingRecovery(env: Env, identifier: string): Promise<void> {
  if (!hasLiveSupabase(env)) return;
  let email: string | null = null;
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    email = trimmed;
  } else {
    const profRes = await sbFetch(
      env,
      `/rest/v1/profiles?username=ilike.${encodeURIComponent(trimmed)}&deleted_at=is.null&select=id&limit=1`,
    );
    if (profRes.ok && Array.isArray(profRes.data) && profRes.data.length > 0) {
      const uid = (profRes.data[0] as { id: string }).id;
      const userRes = await sbFetch(env, `/auth/v1/admin/users/${encodeURIComponent(uid)}`);
      if (userRes.ok && userRes.data && typeof (userRes.data as { email?: string }).email === 'string') {
        email = (userRes.data as { email: string }).email;
      }
    }
  }
  if (!email) return;

  // Trigger Supabase recovery OTP email quietly without leaking whether account exists
  await fetch(`${(env.SUPABASE_URL || '').replace(/\/$/, '')}/auth/v1/recover`, {
    method: 'POST',
    headers: {
      apikey: env.SUPABASE_ANON_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email }),
  }).catch(() => {});
}

export async function updateProfileFields(
  env: Env,
  userId: string,
  patch: Partial<ProfileRecord>,
): Promise<ProfileRecord | null> {
  if (!hasLiveSupabase(env)) {
    if (env.LOCAL_TEST_STORE !== 'memory') return null;
    const p = getOrCreateTestProfile(userId);
    const merged = { ...p, ...patch };
    memoryProfiles.set(userId, merged);
    return merged;
  }
  const res = await sbFetch(env, `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify(patch),
  });
  if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) return null;
  return res.data[0] as ProfileRecord;
}

export async function arePlayersFriends(env: Env, a: string, b: string): Promise<boolean> {
  if (a === b) return true;
  if (!hasLiveSupabase(env)) return true;
  const res = await sbFetch(
    env,
    `/rest/v1/friendships?status=eq.accepted&or=(and(requester_id.eq.${a},addressee_id.eq.${b}),and(requester_id.eq.${b},addressee_id.eq.${a}))&select=id&limit=1`,
  );
  return res.ok && Array.isArray(res.data) && res.data.length > 0;
}

export async function isBlockedBetween(env: Env, a: string, b: string): Promise<boolean> {
  if (!hasLiveSupabase(env)) return false;
  const res = await sbFetch(
    env,
    `/rest/v1/player_blocks?or=(and(blocker_id.eq.${a},blocked_id.eq.${b}),and(blocker_id.eq.${b},blocked_id.eq.${a}))&select=blocker_id&limit=1`,
  );
  return res.ok && Array.isArray(res.data) && res.data.length > 0;
}

export async function persistMatchResult(
  env: Env,
  summary: {
    matchId: string;
    roomCode: string;
    mode: 'race_lake' | 'map_circuit';
    mapId: string;
    seed: number;
    startedAtIso: string;
    endedAtIso: string;
    durationSec: number;
    winnerId: string | null;
    standings: Array<{
      userId: string;
      rank: number;
      isTie: boolean;
      score: number;
      ducksCaught: number;
      rareDucks: number;
      mapsCleared: number;
      itemsUsed: number;
      xpAwarded: number;
      coinsAwarded: number;
      disconnected: boolean;
      finishTimeMs: number | null;
    }>;
  },
): Promise<{ ok: boolean; alreadyProcessed?: boolean }> {
  if (!hasLiveSupabase(env)) {
    return { ok: true, alreadyProcessed: false };
  }
  const res = await sbFetch(env, '/rest/v1/rpc/record_match_result_idempotent', {
    method: 'POST',
    body: JSON.stringify({
      p_idempotency_key: `match:${summary.matchId}`,
      p_match: {
        room_code: summary.roomCode,
        mode: summary.mode,
        map_id: summary.mapId,
        seed: summary.seed,
        started_at: summary.startedAtIso,
        ended_at: summary.endedAtIso,
        duration_sec: summary.durationSec,
        winner_id: summary.winnerId,
      },
      p_participants: summary.standings.map((s) => ({
        user_id: s.userId,
        rank: s.rank,
        is_tie: s.isTie,
        score: s.score,
        ducks_caught: s.ducksCaught,
        rare_ducks: s.rareDucks,
        maps_cleared: s.mapsCleared,
        items_used: s.itemsUsed,
        xp_awarded: s.xpAwarded,
        coins_awarded: s.coinsAwarded,
        disconnected: s.disconnected,
        finish_time_ms: s.finishTimeMs,
      })),
    }),
  });
  if (!res.ok) return { ok: false };

  // Also update today's UTC daily mission progress & server achievements for participants
  const dateUtc = getUtcDateKey();
  const dailyDefs = getDailyMissionsForUtcDate(dateUtc);
  for (const d of dailyDefs) {
    await sbFetch(env, '/rest/v1/daily_missions', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify({
        date_utc: dateUtc,
        mission_id: d.missionId,
        kind: d.kind,
        target: d.target,
        reward_coins: d.rewardCoins,
        reward_xp: d.rewardXp,
      }),
    });
  }

  for (const s of summary.standings) {
    for (const d of dailyDefs) {
      let delta = 0;
      if (d.kind === 'catch_ducks') delta = s.ducksCaught;
      else if (d.kind === 'play_matches') delta = 1;
      else if (d.kind === 'win_or_top2' && s.rank <= 2) delta = 1;
      else if (d.kind === 'catch_rare_or_special') delta = s.rareDucks;
      else if (d.kind === 'clear_circuit_stage' && summary.mode === 'map_circuit') delta = s.mapsCleared;
      if (delta <= 0) continue;

      const cur = await sbFetch(
        env,
        `/rest/v1/player_daily_progress?user_id=eq.${s.userId}&date_utc=eq.${dateUtc}&mission_id=eq.${d.missionId}&select=progress`,
      );
      const prevProg =
        cur.ok && Array.isArray(cur.data) && cur.data.length > 0
          ? Number((cur.data[0] as { progress: number }).progress || 0)
          : 0;
      const nextProg = Math.min(d.target, prevProg + delta);
      await sbFetch(env, '/rest/v1/player_daily_progress', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates' },
        body: JSON.stringify({
          user_id: s.userId,
          date_utc: dateUtc,
          mission_id: d.missionId,
          progress: nextProg,
          completed: nextProg >= d.target,
        }),
      });
    }

    // Unlock server-authoritative multiplayer achievements
    const unlocks: Array<{ id: string; prog: number }> = [
      { id: 'mp_first_match', prog: 1 },
    ];
    if (s.rank === 1) unlocks.push({ id: 'mp_first_win', prog: 1 });
    if (summary.mode === 'map_circuit' && s.mapsCleared >= 3) {
      unlocks.push({ id: 'mp_circuit_finisher', prog: 1 });
    }
    if (s.rareDucks > 0) unlocks.push({ id: 'royal_hunter', prog: 1 });

    for (const u of unlocks) {
      const def = SERVER_ACHIEVEMENTS.find((a) => a.id === u.id);
      if (!def) continue;
      await sbFetch(env, '/rest/v1/player_achievements', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates' },
        body: JSON.stringify({
          user_id: s.userId,
          achievement_id: def.id,
          progress: Math.min(def.target, u.prog),
          target: def.target,
          unlocked_at: u.prog >= def.target ? new Date().toISOString() : null,
          source: 'server',
        }),
      });
    }
  }

  return {
    ok: true,
    alreadyProcessed: Boolean((res.data as { already_processed?: boolean } | null)?.already_processed),
  };
}

export { sbFetch, memoryProfiles };

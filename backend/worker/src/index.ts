import { requireAuth, signRoomTicket } from './auth';
import { checkRateLimit } from './rateLimit';
import { GameRoomDO } from './roomDO';
import {
  getDailyMissionsForUtcDate,
  getUtcDateKey,
  isValidMapId,
  isValidMode,
  SERVER_ACHIEVEMENTS,
  VALID_BOAT_IDS,
  VALID_FLAG_IDS,
  VALID_FRAME_IDS,
  VALID_NET_IDS,
  VALID_TRAIL_IDS,
  xpRequiredForLevel,
} from './sharedCatalog';
import {
  arePlayersFriends,
  checkUsernameAvailable,
  getProfileById,
  hasLiveSupabase,
  isBlockedBetween,
  sbFetch,
  triggerNonEnumeratingRecovery,
  updateProfileFields,
} from './supabaseAdmin';
import { Env } from './types';

export { GameRoomDO };

function getCorsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowOrigin =
    allowed.includes('*') || allowed.includes(origin) || origin.startsWith('http://localhost:')
      ? origin || '*'
      : allowed[0] || 'https://duckcatcher.local';

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResp(data: unknown, status = 200, cors: Record<string, string> = {}): Response {
  return Response.json(data, { status, headers: cors });
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[bytes[i] % alphabet.length];
  return code;
}

async function readJsonBody(request: Request, maxBytes = 32_768): Promise<Record<string, unknown> | null> {
  const txt = await request.text();
  if (txt.length > maxBytes) return null;
  try {
    const parsed = JSON.parse(txt);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const startMs = Date.now();
    const url = new URL(request.url);
    const cors = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const logAndReturn = (res: Response): Response => {
      console.log(
        JSON.stringify({
          ts: new Date().toISOString(),
          method: request.method,
          path: url.pathname,
          status: res.status,
          ms: Date.now() - startMs,
        }),
      );
      return res;
    };

    try {
      // 1) Health Check
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return logAndReturn(
          jsonResp(
            {
              ok: true,
              env: env.ENVIRONMENT || 'dev',
              supabaseConfigured: hasLiveSupabase(env),
              ticketSecretConfigured: Boolean(env.ROOM_TICKET_SECRET || env.SUPABASE_JWT_SECRET),
              turnConfigured: Boolean(env.CF_TURN_KEY_ID && env.CF_TURN_API_TOKEN),
              utcDate: getUtcDateKey(),
            },
            200,
            cors,
          ),
        );
      }

      // 2) Username availability check
      if (url.pathname === '/api/auth/check-username' && request.method === 'POST') {
        const ip = request.headers.get('CF-Connecting-IP') || 'local';
        const rl = checkRateLimit(`uname:${ip}`, 20, 60_000);
        if (!rl.allowed) return logAndReturn(jsonResp({ error: 'RATE_LIMITED' }, 429, cors));

        const body = await readJsonBody(request);
        const username = typeof body?.username === 'string' ? body.username.trim() : '';
        if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
          return logAndReturn(jsonResp({ available: false, reason: 'INVALID_FORMAT' }, 200, cors));
        }
        const available = await checkUsernameAvailable(env, username);
        return logAndReturn(jsonResp({ available }, 200, cors));
      }

      // 3) Non-enumerating Account Recovery by email or username
      if (url.pathname === '/api/auth/recover' && request.method === 'POST') {
        const ip = request.headers.get('CF-Connecting-IP') || 'local';
        const rl = checkRateLimit(`recover:${ip}`, 5, 60_000);
        if (!rl.allowed) return logAndReturn(jsonResp({ error: 'RATE_LIMITED' }, 429, cors));

        const body = await readJsonBody(request);
        const identifier = typeof body?.identifier === 'string' ? body.identifier.trim() : '';
        if (identifier.length >= 3 && identifier.length <= 120) {
          await triggerNonEnumeratingRecovery(env, identifier);
        }
        // Always return identical generic 200 response so account existence is never leaked
        return logAndReturn(jsonResp({ ok: true, message: 'RECOVERY_REQUEST_ACCEPTED' }, 200, cors));
      }

      // 4) WebSocket Upgrade Route (validated via signed short-lived ticket, no JWT in URL!)
      const wsMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{4,12})\/ws$/);
      if (wsMatch && request.method === 'GET') {
        const roomCode = wsMatch[1];
        const stub = env.GAME_ROOM.getByName(roomCode);
        return stub.fetch(request);
      }

      // All remaining routes require verified Supabase JWT
      const user = await requireAuth(request, env);
      if (!user) {
        return logAndReturn(jsonResp({ error: 'UNAUTHORIZED' }, 401, cors));
      }

      // 5) Delete Account
      if (url.pathname === '/api/auth/delete-account' && request.method === 'POST') {
        const body = await readJsonBody(request);
        if (body?.confirm !== 'DELETE') {
          return logAndReturn(jsonResp({ error: 'CONFIRM_REQUIRED' }, 400, cors));
        }
        if (hasLiveSupabase(env)) {
          await sbFetch(env, '/rest/v1/rpc/soft_delete_player_data', {
            method: 'POST',
            body: JSON.stringify({ p_user_id: user.id }),
          });
          await sbFetch(env, `/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
            method: 'DELETE',
          });
        }
        return logAndReturn(jsonResp({ ok: true }, 200, cors));
      }

      // 5b) Short-lived WebRTC ICE / TURN credentials for authenticated users
      if (url.pathname === '/api/voice/ice-servers' && request.method === 'POST') {
        const rl = checkRateLimit(`voice:${user.id}`, 10, 60_000);
        if (!rl.allowed) return logAndReturn(jsonResp({ error: 'RATE_LIMITED' }, 429, cors));

        const stunFallback = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
        const ttlSec = 3600;

        if (!env.CF_TURN_KEY_ID || !env.CF_TURN_API_TOKEN) {
          return logAndReturn(jsonResp({ iceServers: stunFallback, ttlSec, turnAvailable: false }, 200, cors));
        }

        try {
          const cfRes = await fetch(
            `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.CF_TURN_KEY_ID)}/credentials/generate-ice-servers`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${env.CF_TURN_API_TOKEN}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ ttl: ttlSec }),
            },
          );
          if (!cfRes.ok) {
            return logAndReturn(jsonResp({ iceServers: stunFallback, ttlSec, turnAvailable: false }, 200, cors));
          }
          const data = (await cfRes.json()) as {
            iceServers?: Array<{ urls: string | string[]; username?: string; credential?: string }>;
          };
          const cleaned = (Array.isArray(data.iceServers) ? data.iceServers : stunFallback).map((srv) => ({
            ...srv,
            // Strip port 53 URLs blocked by WebView/browsers per Cloudflare TURN docs
            urls: Array.isArray(srv.urls) ? srv.urls.filter((u) => !/:53(\?|$)/.test(u)) : srv.urls,
          }));
          return logAndReturn(jsonResp({ iceServers: cleaned, ttlSec, turnAvailable: true }, 200, cors));
        } catch {
          return logAndReturn(jsonResp({ iceServers: stunFallback, ttlSec, turnAvailable: false }, 200, cors));
        }
      }

      // 6) Profile Me (GET / PATCH) & Save Sync Merge
      if (url.pathname === '/api/profile/me' && request.method === 'GET') {
        const profile = await getProfileById(env, user.id);
        if (!profile) return logAndReturn(jsonResp({ error: 'PROFILE_NOT_FOUND' }, 404, cors));
        return logAndReturn(jsonResp({ profile, xpForNextLevel: xpRequiredForLevel(profile.level) }, 200, cors));
      }

      if (url.pathname === '/api/profile/me' && request.method === 'PATCH') {
        const body = await readJsonBody(request);
        if (!body) return logAndReturn(jsonResp({ error: 'INVALID_BODY' }, 400, cors));
        const patch: Record<string, unknown> = {};
        if (typeof body.display_name === 'string') {
          const dn = body.display_name.trim();
          if (dn.length < 2 || dn.length > 24) return logAndReturn(jsonResp({ error: 'INVALID_DISPLAY_NAME' }, 400, cors));
          patch.display_name = dn;
        }
        if (typeof body.avatar_id === 'string' && body.avatar_id.length <= 32) patch.avatar_id = body.avatar_id;
        if (typeof body.avatar_url === 'string' && body.avatar_url.length <= 300) patch.avatar_url = body.avatar_url;
        if (typeof body.avatar_frame === 'string' && (VALID_FRAME_IDS as readonly string[]).includes(body.avatar_frame)) {
          patch.avatar_frame = body.avatar_frame;
        }
        if (typeof body.equipped_boat === 'string' && (VALID_BOAT_IDS as readonly string[]).includes(body.equipped_boat)) {
          patch.equipped_boat = body.equipped_boat;
        }
        if (typeof body.equipped_net === 'string' && (VALID_NET_IDS as readonly string[]).includes(body.equipped_net)) {
          patch.equipped_net = body.equipped_net;
        }
        if (typeof body.equipped_trail === 'string' && (VALID_TRAIL_IDS as readonly string[]).includes(body.equipped_trail)) {
          patch.equipped_trail = body.equipped_trail;
        }
        if (typeof body.equipped_flag === 'string' && (VALID_FLAG_IDS as readonly string[]).includes(body.equipped_flag)) {
          patch.equipped_flag = body.equipped_flag;
        }
        if (typeof body.privacy_show_online === 'boolean') patch.privacy_show_online = body.privacy_show_online;
        if (typeof body.privacy_allow_friend_requests === 'boolean') {
          patch.privacy_allow_friend_requests = body.privacy_allow_friend_requests;
        }
        if (typeof body.privacy_allow_room_chat === 'boolean') patch.privacy_allow_room_chat = body.privacy_allow_room_chat;
        if (typeof body.privacy_allow_voice === 'boolean') patch.privacy_allow_voice = body.privacy_allow_voice;
        if (typeof body.privacy_public_leaderboard === 'boolean') {
          patch.privacy_public_leaderboard = body.privacy_public_leaderboard;
        }
        if (
          typeof body.status_activity === 'string' &&
          ['offline', 'menu', 'lobby', 'playing'].includes(body.status_activity)
        ) {
          patch.status_activity = body.status_activity;
          patch.last_seen_at = new Date().toISOString();
        }
        const updated = await updateProfileFields(env, user.id, patch);
        return logAndReturn(jsonResp({ profile: updated }, 200, cors));
      }

      if (url.pathname === '/api/profile/sync-merge' && request.method === 'POST') {
        const body = await readJsonBody(request, 65_536);
        if (!body) return logAndReturn(jsonResp({ error: 'INVALID_BODY' }, 400, cors));
        const profile = await getProfileById(env, user.id);
        if (!profile) return logAndReturn(jsonResp({ error: 'PROFILE_NOT_FOUND' }, 404, cors));

        const highScore = Math.max(profile.high_score, Math.max(0, Math.floor(Number(body.highScore || 0))));
        const bestDocked = Math.max(profile.best_docked, Math.max(0, Math.floor(Number(body.bestDocked || 0))));
        const mergeStrArr = (a: string[], b: unknown, validSet?: readonly string[]) => {
          const out = new Set(Array.isArray(a) ? a : []);
          if (Array.isArray(b)) {
            for (const x of b) {
              if (typeof x === 'string' && (!validSet || validSet.includes(x))) out.add(x);
            }
          }
          return Array.from(out);
        };

        const updated = await updateProfileFields(env, user.id, {
          high_score: highScore,
          best_docked: bestDocked,
          unlocked_maps: mergeStrArr(profile.unlocked_maps, body.unlockedMaps),
          unlocked_boats: mergeStrArr(profile.unlocked_boats, body.unlockedBoats, VALID_BOAT_IDS),
          unlocked_nets: mergeStrArr(profile.unlocked_nets, body.unlockedNets, VALID_NET_IDS),
          unlocked_cosmetics: mergeStrArr(profile.unlocked_cosmetics, body.unlockedCosmetics),
          unlocked_trails: mergeStrArr(profile.unlocked_trails, body.unlockedTrails, VALID_TRAIL_IDS),
          unlocked_flags: mergeStrArr(profile.unlocked_flags, body.unlockedFlags, VALID_FLAG_IDS),
          unlocked_frames: mergeStrArr(profile.unlocked_frames, body.unlockedFrames, VALID_FRAME_IDS),
          save_snapshot: typeof body.saveSnapshot === 'object' && body.saveSnapshot ? (body.saveSnapshot as Record<string, unknown>) : profile.save_snapshot,
          save_version: 3,
        });
        return logAndReturn(jsonResp({ profile: updated }, 200, cors));
      }

      // 7) Friends & Social
      if (url.pathname === '/api/friends' && request.method === 'GET') {
        if (!hasLiveSupabase(env)) {
          return logAndReturn(jsonResp({ friends: [], incoming: [], outgoing: [], blocked: [] }, 200, cors));
        }
        const [fsRes, blkRes] = await Promise.all([
          sbFetch(
            env,
            `/rest/v1/friendships?or=(requester_id.eq.${user.id},addressee_id.eq.${user.id})&status=in.(pending,accepted)&select=*`,
          ),
          sbFetch(env, `/rest/v1/player_blocks?blocker_id=eq.${user.id}&select=blocked_id`),
        ]);
        const rows = Array.isArray(fsRes.data) ? (fsRes.data as Array<{ id: string; requester_id: string; addressee_id: string; status: string }>) : [];
        const blockedIds = Array.isArray(blkRes.data) ? (blkRes.data as Array<{ blocked_id: string }>).map((b) => b.blocked_id) : [];

        const otherIds = Array.from(
          new Set([
            ...rows.map((r) => (r.requester_id === user.id ? r.addressee_id : r.requester_id)),
            ...blockedIds,
          ]),
        );

        const profileMap = new Map<string, Record<string, unknown>>();
        if (otherIds.length > 0) {
          const pRes = await sbFetch(
            env,
            `/rest/v1/profiles?id=in.(${otherIds.map((id) => encodeURIComponent(id)).join(',')})&deleted_at=is.null&select=id,username,display_name,friend_code,avatar_id,avatar_frame,level,status_activity,privacy_show_online,last_seen_at`,
          );
          if (pRes.ok && Array.isArray(pRes.data)) {
            for (const p of pRes.data as Array<Record<string, unknown>>) {
              const visibleActivity = p.privacy_show_online ? p.status_activity : 'offline';
              profileMap.set(String(p.id), { ...p, status_activity: visibleActivity });
            }
          }
        }

        const friends = [];
        const incoming = [];
        const outgoing = [];
        for (const r of rows) {
          const otherId = r.requester_id === user.id ? r.addressee_id : r.requester_id;
          const prof = profileMap.get(otherId);
          if (!prof) continue;
          const item = { friendshipId: r.id, profile: prof };
          if (r.status === 'accepted') friends.push(item);
          else if (r.addressee_id === user.id) incoming.push(item);
          else outgoing.push(item);
        }
        const blocked = blockedIds.map((id) => ({ userId: id, profile: profileMap.get(id) ?? null }));
        return logAndReturn(jsonResp({ friends, incoming, outgoing, blocked }, 200, cors));
      }

      if (url.pathname === '/api/friends/search' && request.method === 'GET') {
        const q = (url.searchParams.get('q') || '').trim();
        if (q.length < 2 || !hasLiveSupabase(env)) {
          return logAndReturn(jsonResp({ results: [] }, 200, cors));
        }
        const clean = q.replace(/^@/, '');
        const res = await sbFetch(
          env,
          `/rest/v1/profiles?deleted_at=is.null&id=neq.${user.id}&or=(username.ilike.*${encodeURIComponent(clean)}*,friend_code.ilike.${encodeURIComponent(q)}*)&select=id,username,display_name,friend_code,avatar_id,avatar_frame,level&limit=12`,
        );
        const raw = Array.isArray(res.data) ? (res.data as Array<{ id: string }>) : [];
        const visible = [];
        for (const row of raw) {
          if (!(await isBlockedBetween(env, user.id, row.id))) visible.push(row);
        }
        return logAndReturn(jsonResp({ results: visible }, 200, cors));
      }

      if (url.pathname === '/api/friends/request' && request.method === 'POST') {
        const rl = checkRateLimit(`freq:${user.id}`, 10, 60_000);
        if (!rl.allowed) return logAndReturn(jsonResp({ error: 'RATE_LIMITED' }, 429, cors));
        const body = await readJsonBody(request);
        const targetId = typeof body?.targetUserId === 'string' ? body.targetUserId : '';
        if (!targetId || targetId === user.id) return logAndReturn(jsonResp({ error: 'INVALID_TARGET' }, 400, cors));
        if (!hasLiveSupabase(env)) return logAndReturn(jsonResp({ ok: true }, 200, cors));

        if (await isBlockedBetween(env, user.id, targetId)) {
          return logAndReturn(jsonResp({ error: 'PLAYER_BLOCKED' }, 403, cors));
        }
        const targetProf = await getProfileById(env, targetId);
        if (!targetProf || !targetProf.privacy_allow_friend_requests) {
          return logAndReturn(jsonResp({ error: 'FRIEND_REQUESTS_DISABLED' }, 403, cors));
        }
        const ins = await sbFetch(env, '/rest/v1/friendships', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({ requester_id: user.id, addressee_id: targetId, status: 'pending' }),
        });
        if (!ins.ok) return logAndReturn(jsonResp({ error: 'ALREADY_EXISTS_OR_PENDING' }, 409, cors));
        return logAndReturn(jsonResp({ friendship: Array.isArray(ins.data) ? ins.data[0] : ins.data }, 201, cors));
      }

      const friendRespondMatch = url.pathname.match(/^\/api\/friends\/([^/]+)\/respond$/);
      if (friendRespondMatch && request.method === 'POST') {
        const fid = friendRespondMatch[1];
        const body = await readJsonBody(request);
        const action = body?.action;
        if (!['accept', 'decline', 'cancel'].includes(String(action))) {
          return logAndReturn(jsonResp({ error: 'INVALID_ACTION' }, 400, cors));
        }
        if (!hasLiveSupabase(env)) return logAndReturn(jsonResp({ ok: true }, 200, cors));

        const statusMap: Record<string, string> = { accept: 'accepted', decline: 'declined', cancel: 'cancelled' };
        const roleFilter = action === 'cancel' ? `requester_id=eq.${user.id}` : `addressee_id=eq.${user.id}`;
        const upd = await sbFetch(
          env,
          `/rest/v1/friendships?id=eq.${encodeURIComponent(fid)}&${roleFilter}&status=eq.pending`,
          {
            method: 'PATCH',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({ status: statusMap[String(action)], updated_at: new Date().toISOString() }),
          },
        );
        if (!upd.ok || !Array.isArray(upd.data) || upd.data.length === 0) {
          return logAndReturn(jsonResp({ error: 'REQUEST_NOT_FOUND' }, 404, cors));
        }
        return logAndReturn(jsonResp({ friendship: upd.data[0] }, 200, cors));
      }

      const friendDelMatch = url.pathname.match(/^\/api\/friends\/([^/]+)$/);
      if (friendDelMatch && request.method === 'DELETE') {
        const fid = friendDelMatch[1];
        if (hasLiveSupabase(env)) {
          await sbFetch(
            env,
            `/rest/v1/friendships?id=eq.${encodeURIComponent(fid)}&or=(requester_id.eq.${user.id},addressee_id.eq.${user.id})`,
            { method: 'DELETE' },
          );
        }
        return logAndReturn(jsonResp({ ok: true }, 200, cors));
      }

      if (url.pathname === '/api/friends/block' && request.method === 'POST') {
        const body = await readJsonBody(request);
        const targetId = typeof body?.targetUserId === 'string' ? body.targetUserId : '';
        if (!targetId || targetId === user.id) return logAndReturn(jsonResp({ error: 'INVALID_TARGET' }, 400, cors));
        if (hasLiveSupabase(env)) {
          await sbFetch(env, '/rest/v1/player_blocks', {
            method: 'POST',
            headers: { Prefer: 'resolution=ignore-duplicates' },
            body: JSON.stringify({ blocker_id: user.id, blocked_id: targetId }),
          });
        }
        return logAndReturn(jsonResp({ ok: true }, 200, cors));
      }

      const unblockMatch = url.pathname.match(/^\/api\/friends\/block\/([^/]+)$/);
      if (unblockMatch && request.method === 'DELETE') {
        const targetId = unblockMatch[1];
        if (hasLiveSupabase(env)) {
          await sbFetch(
            env,
            `/rest/v1/player_blocks?blocker_id=eq.${user.id}&blocked_id=eq.${encodeURIComponent(targetId)}`,
            { method: 'DELETE' },
          );
        }
        return logAndReturn(jsonResp({ ok: true }, 200, cors));
      }

      if (url.pathname === '/api/friends/report' && request.method === 'POST') {
        const rl = checkRateLimit(`rep:${user.id}`, 5, 60_000);
        if (!rl.allowed) return logAndReturn(jsonResp({ error: 'RATE_LIMITED' }, 429, cors));
        const body = await readJsonBody(request);
        const targetId = typeof body?.targetUserId === 'string' ? body.targetUserId : '';
        const reason = typeof body?.reason === 'string' ? body.reason : 'other';
        const details = typeof body?.details === 'string' ? body.details.slice(0, 400) : null;
        if (!targetId || targetId === user.id) return logAndReturn(jsonResp({ error: 'INVALID_TARGET' }, 400, cors));
        if (hasLiveSupabase(env)) {
          await sbFetch(env, '/rest/v1/player_reports', {
            method: 'POST',
            body: JSON.stringify({
              reporter_id: user.id,
              target_id: targetId,
              reason,
              context_type: typeof body?.contextType === 'string' ? body.contextType : 'profile',
              context_id: typeof body?.contextId === 'string' ? body.contextId : null,
              details,
            }),
          });
        }
        return logAndReturn(jsonResp({ ok: true }, 201, cors));
      }

      // 8) Room Invites
      if (url.pathname === '/api/invites' && request.method === 'GET') {
        if (!hasLiveSupabase(env)) return logAndReturn(jsonResp({ invites: [] }, 200, cors));
        const nowIso = new Date().toISOString();
        const res = await sbFetch(
          env,
          `/rest/v1/room_invites?recipient_id=eq.${user.id}&status=eq.pending&expires_at=gt.${encodeURIComponent(nowIso)}&order=created_at.desc&limit=20`,
        );
        return logAndReturn(jsonResp({ invites: Array.isArray(res.data) ? res.data : [] }, 200, cors));
      }

      if (url.pathname === '/api/invites' && request.method === 'POST') {
        const rl = checkRateLimit(`inv:${user.id}`, 8, 60_000);
        if (!rl.allowed) return logAndReturn(jsonResp({ error: 'RATE_LIMITED' }, 429, cors));
        const body = await readJsonBody(request);
        const recipientId = typeof body?.recipientId === 'string' ? body.recipientId : '';
        const roomCode = typeof body?.roomCode === 'string' ? body.roomCode.toUpperCase().trim() : '';
        const mode = typeof body?.mode === 'string' && isValidMode(body.mode) ? body.mode : 'race_lake';
        const mapId = typeof body?.mapId === 'string' && isValidMapId(body.mapId) ? body.mapId : 'green_valley';
        if (!recipientId || !roomCode) return logAndReturn(jsonResp({ error: 'INVALID_INVITE' }, 400, cors));

        if (hasLiveSupabase(env)) {
          if (await isBlockedBetween(env, user.id, recipientId)) {
            return logAndReturn(jsonResp({ error: 'PLAYER_BLOCKED' }, 403, cors));
          }
          const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
          const ins = await sbFetch(env, '/rest/v1/room_invites', {
            method: 'POST',
            headers: { Prefer: 'return=representation' },
            body: JSON.stringify({
              room_code: roomCode,
              sender_id: user.id,
              recipient_id: recipientId,
              mode,
              map_id: mapId,
              status: 'pending',
              expires_at: expiresAt,
            }),
          });
          return logAndReturn(jsonResp({ invite: Array.isArray(ins.data) ? ins.data[0] : ins.data }, 201, cors));
        }
        return logAndReturn(jsonResp({ ok: true }, 201, cors));
      }

      const invRespondMatch = url.pathname.match(/^\/api\/invites\/([^/]+)\/respond$/);
      if (invRespondMatch && request.method === 'POST') {
        const invId = invRespondMatch[1];
        const body = await readJsonBody(request);
        const status = body?.action === 'accept' ? 'accepted' : 'declined';
        if (hasLiveSupabase(env)) {
          await sbFetch(env, `/rest/v1/room_invites?id=eq.${encodeURIComponent(invId)}&recipient_id=eq.${user.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          });
        }
        return logAndReturn(jsonResp({ ok: true, status }, 200, cors));
      }

      // 9) UTC Daily Missions & Achievements
      if (url.pathname === '/api/dailies' && request.method === 'GET') {
        const dateUtc = getUtcDateKey();
        const defs = getDailyMissionsForUtcDate(dateUtc);
        let progressMap = new Map<string, { progress: number; completed: boolean; claimed_at: string | null }>();
        let streak = { current_streak: 0, best_streak: 0 };

        if (hasLiveSupabase(env)) {
          const [pRes, sRes] = await Promise.all([
            sbFetch(env, `/rest/v1/player_daily_progress?user_id=eq.${user.id}&date_utc=eq.${dateUtc}&select=*`),
            sbFetch(env, `/rest/v1/player_daily_streaks?user_id=eq.${user.id}&select=*`),
          ]);
          if (pRes.ok && Array.isArray(pRes.data)) {
            for (const row of pRes.data as Array<{ mission_id: string; progress: number; completed: boolean; claimed_at: string | null }>) {
              progressMap.set(row.mission_id, row);
            }
          }
          if (sRes.ok && Array.isArray(sRes.data) && sRes.data.length > 0) {
            streak = sRes.data[0] as { current_streak: number; best_streak: number };
          }
        }

        const nextResetIso = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + 1)).toISOString();
        return logAndReturn(
          jsonResp(
            {
              dateUtc,
              nextResetUtc: nextResetIso,
              streak,
              missions: defs.map((d) => {
                const st = progressMap.get(d.missionId);
                return {
                  ...d,
                  progress: st?.progress ?? 0,
                  completed: st?.completed ?? false,
                  claimed: Boolean(st?.claimed_at),
                };
              }),
            },
            200,
            cors,
          ),
        );
      }

      const dailyClaimMatch = url.pathname.match(/^\/api\/dailies\/([^/]+)\/claim$/);
      if (dailyClaimMatch && request.method === 'POST') {
        const missionId = dailyClaimMatch[1];
        const dateUtc = getUtcDateKey();
        const body = await readJsonBody(request);
        const idemKey = typeof body?.idempotencyKey === 'string' && body.idempotencyKey.length >= 8
          ? body.idempotencyKey
          : `daily:${user.id}:${dateUtc}:${missionId}`;

        if (!hasLiveSupabase(env)) return logAndReturn(jsonResp({ ok: true, already_claimed: false }, 200, cors));
        const res = await sbFetch(env, '/rest/v1/rpc/claim_daily_mission_reward', {
          method: 'POST',
          body: JSON.stringify({
            p_user_id: user.id,
            p_date_utc: dateUtc,
            p_mission_id: missionId,
            p_idempotency_key: idemKey,
          }),
        });
        if (!res.ok) return logAndReturn(jsonResp({ error: 'CLAIM_FAILED', details: res.data }, 400, cors));
        return logAndReturn(jsonResp(res.data, 200, cors));
      }

      if (url.pathname === '/api/achievements' && request.method === 'GET') {
        let rows: Array<{ achievement_id: string; progress: number; target: number; unlocked_at: string | null; reward_claimed: boolean }> = [];
        if (hasLiveSupabase(env)) {
          const res = await sbFetch(env, `/rest/v1/player_achievements?user_id=eq.${user.id}&select=*`);
          if (res.ok && Array.isArray(res.data)) rows = res.data as typeof rows;
        }
        const byId = new Map(rows.map((r) => [r.achievement_id, r]));
        return logAndReturn(
          jsonResp(
            {
              achievements: SERVER_ACHIEVEMENTS.map((def) => {
                const row = byId.get(def.id);
                return {
                  ...def,
                  progress: row?.progress ?? 0,
                  unlockedAt: row?.unlocked_at ?? null,
                  rewardClaimed: row?.reward_claimed ?? false,
                };
              }),
            },
            200,
            cors,
          ),
        );
      }

      const achClaimMatch = url.pathname.match(/^\/api\/achievements\/([^/]+)\/claim$/);
      if (achClaimMatch && request.method === 'POST') {
        const achId = achClaimMatch[1];
        const def = SERVER_ACHIEVEMENTS.find((a) => a.id === achId);
        if (!def) return logAndReturn(jsonResp({ error: 'UNKNOWN_ACHIEVEMENT' }, 404, cors));
        const body = await readJsonBody(request);
        const idemKey = typeof body?.idempotencyKey === 'string' && body.idempotencyKey.length >= 8
          ? body.idempotencyKey
          : `ach:${user.id}:${achId}`;
        if (!hasLiveSupabase(env)) return logAndReturn(jsonResp({ ok: true, already_claimed: false }, 200, cors));

        const res = await sbFetch(env, '/rest/v1/rpc/claim_achievement_reward', {
          method: 'POST',
          body: JSON.stringify({
            p_user_id: user.id,
            p_achievement_id: achId,
            p_reward_coins: def.rewardCoins,
            p_reward_xp: def.rewardXp,
            p_idempotency_key: idemKey,
          }),
        });
        if (!res.ok) return logAndReturn(jsonResp({ error: 'CLAIM_FAILED', details: res.data }, 400, cors));
        return logAndReturn(jsonResp(res.data, 200, cors));
      }

      // 10) Online Leaderboard (Weekly / Season / All-time / Friends, filtered by mode/map + pagination)
      if (url.pathname === '/api/leaderboard' && request.method === 'GET') {
        if (!hasLiveSupabase(env)) {
          return logAndReturn(jsonResp({ entries: [], page: 1, totalPages: 1, updatedAt: new Date().toISOString() }, 200, cors));
        }
        const scope = url.searchParams.get('scope') || 'alltime'; // weekly | season | alltime | friends
        const mode = url.searchParams.get('mode') || 'race_lake';
        const mapId = url.searchParams.get('mapId') || 'all';
        const page = Math.max(1, Number(url.searchParams.get('page') || 1));
        const pageSize = 15;
        const offset = (page - 1) * pageSize;

        const now = new Date();
        const seasonKey = `${now.getUTCFullYear()}-S${Math.ceil((now.getUTCMonth() + 1) / 3)}`;
        const tmp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
        const dayNum = tmp.getUTCDay() || 7;
        tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
        const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
        const weekNum = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
        const weekKey = `${tmp.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
        let filters = [`scope_mode=eq.${encodeURIComponent(mode)}`];
        if (mapId !== 'all') filters.push(`map_id=eq.${encodeURIComponent(mapId)}`);
        if (scope === 'weekly') filters.push(`week_key=eq.${encodeURIComponent(weekKey)}`);
        if (scope === 'season') filters.push(`season_key=eq.${encodeURIComponent(seasonKey)}`);

        if (scope === 'friends') {
          const fRes = await sbFetch(
            env,
            `/rest/v1/friendships?status=eq.accepted&or=(requester_id.eq.${user.id},addressee_id.eq.${user.id})&select=requester_id,addressee_id`,
          );
          const friendIds = new Set<string>([user.id]);
          if (fRes.ok && Array.isArray(fRes.data)) {
            for (const f of fRes.data as Array<{ requester_id: string; addressee_id: string }>) {
              friendIds.add(f.requester_id === user.id ? f.addressee_id : f.requester_id);
            }
          }
          filters.push(`user_id=in.(${Array.from(friendIds).join(',')})`);
        }

        const q = `/rest/v1/leaderboard_entries?${filters.join('&')}&select=id,user_id,scope_mode,map_id,season_key,week_key,score,ducks_caught,wins,updated_at&order=score.desc,updated_at.asc&limit=${pageSize}&offset=${offset}`;
        const lRes = await sbFetch(env, q);
        const rows = Array.isArray(lRes.data) ? (lRes.data as Array<{ user_id: string }>) : [];
        const uids = Array.from(new Set(rows.map((r) => r.user_id)));
        const profMap = new Map<string, Record<string, unknown>>();
        if (uids.length > 0) {
          const pRes = await sbFetch(
            env,
            `/rest/v1/profiles?id=in.(${uids.join(',')})&deleted_at=is.null&select=id,username,display_name,avatar_id,avatar_frame,level,privacy_public_leaderboard`,
          );
          if (pRes.ok && Array.isArray(pRes.data)) {
            for (const p of pRes.data as Array<Record<string, unknown>>) profMap.set(String(p.id), p);
          }
        }
        const entries = rows
          .filter((r) => {
            const p = profMap.get(r.user_id);
            if (!p) return false;
            return scope === 'friends' || r.user_id === user.id || Boolean(p.privacy_public_leaderboard);
          })
          .map((r, i) => ({
            ...r,
            rank: offset + i + 1,
            profile: profMap.get(r.user_id) ?? null,
          }));

        return logAndReturn(
          jsonResp(
            {
              entries,
              page,
              hasMore: rows.length === pageSize,
              updatedAt: new Date().toISOString(),
            },
            200,
            cors,
          ),
        );
      }

      // 11) Create Room
      if (url.pathname === '/api/rooms' && request.method === 'POST') {
        const rl = checkRateLimit(`room:${user.id}`, 6, 60_000);
        if (!rl.allowed) return logAndReturn(jsonResp({ error: 'RATE_LIMITED' }, 429, cors));

        const body = await readJsonBody(request);
        const mode = typeof body?.mode === 'string' && isValidMode(body.mode) ? body.mode : 'race_lake';
        const mapId = typeof body?.mapId === 'string' && isValidMapId(body.mapId) ? body.mapId : 'green_valley';
        const privacy = body?.privacy === 'friends' ? 'friends' : 'private';

        const roomCode = generateRoomCode();
        const stub = env.GAME_ROOM.getByName(roomCode);
        const initRes = await stub.initRoom({
          roomCode,
          hostUserId: user.id,
          mode,
          mapId,
          privacy,
        });
        return logAndReturn(jsonResp({ roomCode, meta: initRes.meta }, 201, cors));
      }

      // 12) Issue Short-Lived Room WebSocket Ticket
      const ticketMatch = url.pathname.match(/^\/api\/rooms\/([A-Z0-9]{4,12})\/ticket$/);
      if (ticketMatch && request.method === 'POST') {
        const roomCode = ticketMatch[1];
        const stub = env.GAME_ROOM.getByName(roomCode);
        const elig = await stub.checkEligibility(user.id);
        if (!elig.exists) return logAndReturn(jsonResp({ error: 'ROOM_NOT_FOUND' }, 404, cors));
        if (!elig.allowed) return logAndReturn(jsonResp({ error: elig.reason || 'FORBIDDEN' }, 403, cors));

        if (elig.meta?.privacy === 'friends' && elig.meta.hostUserId !== user.id) {
          const friends = await arePlayersFriends(env, user.id, elig.meta.hostUserId);
          if (!friends) return logAndReturn(jsonResp({ error: 'FRIENDS_ONLY_ROOM' }, 403, cors));
        }
        if (elig.meta && (await isBlockedBetween(env, user.id, elig.meta.hostUserId))) {
          return logAndReturn(jsonResp({ error: 'PLAYER_BLOCKED' }, 403, cors));
        }

        const profile = await getProfileById(env, user.id);
        const ticket = await signRoomTicket(
          {
            sub: user.id,
            roomCode,
            username: profile?.username || `ducker_${user.id.slice(0, 6)}`,
            displayName: profile?.display_name || `Captain ${user.id.slice(0, 4)}`,
            avatarId: profile?.avatar_id || 'brand_duck',
            avatarFrame: profile?.avatar_frame || 'wood_classic',
            boatId: profile?.equipped_boat || 'classic',
            netId: profile?.equipped_net || 'basic',
            trailId: profile?.equipped_trail || 'none',
            flagId: profile?.equipped_flag || 'none',
            allowChat: profile?.privacy_allow_room_chat ?? true,
            allowVoice: profile?.privacy_allow_voice ?? true,
            exp: Date.now() + 45_000,
            nonce: crypto.randomUUID(),
          },
          env,
        );

        return logAndReturn(jsonResp({ ticket, roomCode, meta: elig.meta }, 200, cors));
      }

      return logAndReturn(jsonResp({ error: 'NOT_FOUND' }, 404, cors));
    } catch (err) {
      console.error(
        JSON.stringify({
          ts: new Date().toISOString(),
          level: 'error',
          path: url.pathname,
          message: err instanceof Error ? err.message : 'UNKNOWN_ERROR',
        }),
      );
      return jsonResp({ error: 'INTERNAL_ERROR' }, 500, cors);
    }
  },
};

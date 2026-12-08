import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { execSync, spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const WORKER_DIR = path.join(ROOT, 'backend', 'worker');
const PORT = 8787;
const BASE_HTTP = `http://127.0.0.1:${PORT}`;
const BASE_WS = `ws://127.0.0.1:${PORT}`;
const TEST_JWT_SECRET = 'local-test-secret-key-2026';

function signHs256Jwt(userId, email) {
  const b64u = (obj) =>
    Buffer.from(JSON.stringify(obj), 'utf8')
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  const header = b64u({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const payload = b64u({
    sub: userId,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    iat: now,
    exp: now + 3600,
  });
  const sig = crypto
    .createHmac('sha256', TEST_JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${payload}.${sig}`;
}

async function api(pathname, { method = 'GET', token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_HTTP}${pathname}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

class WsHarness {
  constructor(name, url) {
    this.name = name;
    this.events = [];
    this.waiters = [];
    this.ws = new WebSocket(url);
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      this.events.push(msg);
      for (let i = this.waiters.length - 1; i >= 0; i--) {
        const w = this.waiters[i];
        if (w.pred(msg)) {
          clearTimeout(w.timer);
          this.waiters.splice(i, 1);
          w.resolve(msg);
        }
      }
    });
  }

  async open() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`${this.name} open timeout`)), 8000);
      this.ws.addEventListener('open', () => {
        clearTimeout(t);
        resolve();
      });
      this.ws.addEventListener('error', (err) => {
        clearTimeout(t);
        reject(err);
      });
    });
  }

  waitFor(pred, timeoutMs = 8000, label = 'event') {
    const existing = this.events.find(pred);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`${this.name} timed out waiting for ${label}`));
      }, timeoutMs);
      this.waiters.push({ pred, resolve, timer });
    });
  }

  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }

  close() {
    try {
      this.ws.close(1000, 'TEST_DONE');
    } catch {
      // ignore
    }
  }
}

async function waitForWorkerReady(procLogs) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_HTTP}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // Retry until wrangler binds
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Wrangler did not start within 30s:\n${procLogs.join('')}`);
}

async function connectPlayer(name, userId, token, roomCode) {
  const tRes = await api(`/api/rooms/${roomCode}/ticket`, { method: 'POST', token, body: {} });
  assert.equal(tRes.status, 200, `${name} ticket failed: ${JSON.stringify(tRes.json)}`);
  const client = new WsHarness(name, `${BASE_WS}/api/rooms/${roomCode}/ws?ticket=${encodeURIComponent(tRes.json.ticket)}`);
  await client.open();
  const snap = await client.waitFor((m) => m.type === 'room_snapshot', 6000, 'room_snapshot');
  return { client, snap, userId, token };
}

async function main() {
  const logs = [];
  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const wrangler = spawn(
    npxCmd,
    [
      'wrangler',
      'dev',
      '--local',
      '--port',
      String(PORT),
      '--var',
      'LOCAL_TEST_STORE:memory',
      '--var',
      `SUPABASE_JWT_SECRET:${TEST_JWT_SECRET}`,
      '--var',
      'ENVIRONMENT:test',
    ],
    {
      cwd: WORKER_DIR,
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  wrangler.stdout.on('data', (d) => logs.push(String(d)));
  wrangler.stderr.on('data', (d) => logs.push(String(d)));

  const socketsToClose = [];
  try {
    const health = await waitForWorkerReady(logs);
    assert.equal(health.ok, true);
    console.log('✓ Worker health OK:', health);

    const users = ['u1', 'u2', 'u3', 'u4', 'u5'].map((id) => ({
      id,
      token: signHs256Jwt(id, `${id}@duck.local`),
    }));

    // 1) Auth, TURN endpoint, & non-enumerating recovery checks
    const unauth = await api('/api/profile/me');
    assert.equal(unauth.status, 401, 'Unauthenticated /api/profile/me must return 401');

    const unauthIce = await api('/api/voice/ice-servers', { method: 'POST', body: {} });
    assert.equal(unauthIce.status, 401, 'Unauthenticated /api/voice/ice-servers must return 401');

    const authIce = await api('/api/voice/ice-servers', {
      method: 'POST',
      token: users[0].token,
      body: {},
    });
    assert.equal(authIce.status, 200);
    assert.equal(authIce.json.turnAvailable, false);
    assert.equal(authIce.json.ttlSec, 3600);
    assert.ok(Array.isArray(authIce.json.iceServers) && authIce.json.iceServers.length >= 1);

    const unameCheck = await api('/api/auth/check-username', {
      method: 'POST',
      body: { username: 'new_duck_user' },
    });
    assert.equal(unameCheck.status, 200);
    assert.equal(unameCheck.json.available, true);

    const recA = await api('/api/auth/recover', {
      method: 'POST',
      body: { identifier: 'definitely_nonexistent_user_999' },
    });
    const recB = await api('/api/auth/recover', {
      method: 'POST',
      body: { identifier: 'player1@duck.local' },
    });
    assert.equal(recA.status, 200);
    assert.equal(recB.status, 200);
    assert.equal(recA.json.message, recB.json.message, 'Recovery must never enumerate accounts');
    console.log('✓ Auth gate, username check & non-enumerating recovery passed');

    // 2) Create Mode A room + join 4 players + reject 5th player
    const createRes = await api('/api/rooms', {
      method: 'POST',
      token: users[0].token,
      body: { mode: 'race_lake', mapId: 'green_valley', privacy: 'private' },
    });
    assert.equal(createRes.status, 201);
    const roomCode = createRes.json.roomCode;
    console.log('✓ Room created:', roomCode);

    const p1 = await connectPlayer('p1', users[0].id, users[0].token, roomCode);
    const p2 = await connectPlayer('p2', users[1].id, users[1].token, roomCode);
    const p3 = await connectPlayer('p3', users[2].id, users[2].token, roomCode);
    const p4 = await connectPlayer('p4', users[3].id, users[3].token, roomCode);
    socketsToClose.push(p1.client, p2.client, p3.client, p4.client);
    assert.equal(p4.snap.members.length, 4);

    // 5th user ticket must be rejected with ROOM_FULL
    const p5Ticket = await api(`/api/rooms/${roomCode}/ticket`, {
      method: 'POST',
      token: users[4].token,
      body: {},
    });
    assert.equal(p5Ticket.status, 403);
    assert.equal(p5Ticket.json.error, 'ROOM_FULL');
    console.log('✓ 4-player lobby full & 5th player rejected cleanly');

    // 3) Malformed JSON, >8KB payload & start-before-ready validation
    p1.client.ws.send('{bad-json');
    await p1.client.waitFor((m) => m.type === 'error' && m.code === 'MALFORMED_JSON', 4000, 'MALFORMED_JSON');
    p1.client.ws.send('x'.repeat(9000));
    await p1.client.waitFor((m) => m.type === 'error' && m.code === 'PAYLOAD_TOO_LARGE', 4000, 'PAYLOAD_TOO_LARGE');
    p1.client.send({ type: 'start_match' });
    await p1.client.waitFor((m) => m.type === 'error' && m.code === 'PLAYERS_NOT_READY', 4000, 'PLAYERS_NOT_READY');
    console.log('✓ Malformed JSON, >8KB payload & ready gate verified');

    // 4) Ready -> 3s Countdown -> Active Mode A Match
    p2.client.send({ type: 'set_ready', ready: true });
    p3.client.send({ type: 'set_ready', ready: true });
    p4.client.send({ type: 'set_ready', ready: true });
    await p1.client.waitFor(
      (m) => m.type === 'lobby_update' && m.startBlockReason === null,
      4000,
      'all ready',
    );
    p1.client.send({ type: 'start_match' });
    await p1.client.waitFor((m) => m.type === 'countdown_started', 4000, 'countdown_started');
    const started = await p1.client.waitFor((m) => m.type === 'match_started', 6500, 'match_started');
    assert.ok(Array.isArray(started.snapshot.ducks) && started.snapshot.ducks.length >= 10);
    console.log('✓ Countdown -> Match started with seeded ducks:', started.snapshot.ducks.length);

    // 5) Authoritative incremental sailing + swing catches
    const getLatestU1AndDucks = () => {
      const deltas = p1.client.events.filter((m) => m.type === 'state_delta');
      const latest = deltas[deltas.length - 1];
      if (!latest) {
        const u1Init = started.snapshot.players.find((p) => p.userId === 'u1');
        return {
          px: u1Init.x,
          pz: u1Init.z,
          ducks: started.snapshot.ducks.map((d) => ({ id: d.id, x: d.x, z: d.z })),
        };
      }
      const u1P = latest.players.find((p) => p.userId === 'u1');
      return {
        px: u1P.x,
        pz: u1P.z,
        ducks: latest.ducks.map((d) => ({ id: d[0], x: d[1], z: d[2] })),
      };
    };

    let caughtCount = 0;
    let heldItem = null;
    for (let attempt = 0; attempt < 2 && caughtCount === 0; attempt++) {
      let state = getLatestU1AndDucks();
      const nearest = [...state.ducks].sort(
        (a, b) => Math.hypot(a.x - state.px, a.z - state.pz) - Math.hypot(b.x - state.px, b.z - state.pz),
      )[0];
      if (!nearest) break;

      let curX = state.px;
      let curZ = state.pz;
      for (let step = 0; step < 30; step++) {
        state = getLatestU1AndDucks();
        const liveDuck = state.ducks.find((d) => d.id === nearest.id) ?? nearest;
        const targetX = liveDuck.x;
        const targetZ = liveDuck.z + 2.6;
        const dist = Math.hypot(targetX - curX, targetZ - curZ);
        if (dist <= 1.2) break;
        const stepSize = Math.min(dist, 2.2);
        curX += ((targetX - curX) / dist) * stepSize;
        curZ += ((targetZ - curZ) / dist) * stepSize;
        p1.client.send({ type: 'move', x: curX, z: curZ, yaw: 0, speed: 12, braking: false });
        await new Promise((r) => setTimeout(r, 110));
      }
      p1.client.send({ type: 'swing_net', yaw: 0 });
      await new Promise((r) => setTimeout(r, 520));
      const catchEvents = p1.client.events.filter((m) => m.type === 'ducks_caught' && m.userId === 'u1');
      for (const ev of catchEvents) {
        caughtCount += ev.caught.length;
        if (ev.awardedItem) heldItem = ev.awardedItem;
      }
    }
    assert.ok(caughtCount >= 1, 'Server should confirm at least 1 duck caught');
    console.log(`✓ Server-authoritative catches verified: caught=${caughtCount}, awardedItem=${heldItem}`);

    // 6) Chat sanitization + rate limit + WebRTC targeted signaling relay
    p2.client.send({ type: 'chat_send', text: 'Ping me test@duck.vn or +84 987 654 321!' });
    const chatEv = await p1.client.waitFor(
      (m) => m.type === 'chat_message' && m.userId === 'u2',
      4000,
      'chat_message',
    );
    assert.ok(!chatEv.text.includes('test@duck.vn') && !chatEv.text.includes('987'));
    p2.client.send({ type: 'chat_send', text: 'spam too fast' });
    await p2.client.waitFor((m) => m.type === 'error' && m.code === 'CHAT_RATE_LIMIT', 4000, 'CHAT_RATE_LIMIT');

    p1.client.send({ type: 'rtc_join_voice', muted: false });
    p2.client.send({ type: 'rtc_join_voice', muted: false });
    await p1.client.waitFor((m) => m.type === 'voice_state' && m.userId === 'u2', 4000, 'voice_state');
    p1.client.send({ type: 'rtc_offer', toUserId: 'u2', payload: { sdp: 'dummy-offer' } });
    const relayedOffer = await p2.client.waitFor((m) => m.type === 'rtc_offer', 4000, 'rtc_offer');
    assert.equal(relayedOffer.fromUserId, 'u1');
    assert.equal(p3.client.events.some((m) => m.type === 'rtc_offer'), false, 'Signaling must stay 1-to-1');
    console.log('✓ Chat PII masking, rate limiting & WebRTC peer signaling relay passed');

    // 7) Disconnect & Reconnect preserves score + Host handoff on leave
    p2.client.ws.close(4002);
    await new Promise((r) => setTimeout(r, 250));
    const p2Re = await connectPlayer('p2-re', users[1].id, users[1].token, roomCode);
    socketsToClose.push(p2Re.client);
    assert.equal(p2Re.snap.meta.roomCode, roomCode);

    p1.client.send({ type: 'leave_room' });
    const hostChanged = await p2Re.client.waitFor((m) => m.type === 'host_changed', 4000, 'host_changed');
    assert.ok(hostChanged.hostUserId !== 'u1', 'Host should hand off when host leaves');
    console.log('✓ Reconnect grace & host handoff verified -> new host:', hostChanged.hostUserId);

    // 7b) Single-use WS ticket replay rejection
    const replayTicketRes = await api(`/api/rooms/${roomCode}/ticket`, {
      method: 'POST',
      token: users[2].token,
      body: {},
    });
    assert.equal(replayTicketRes.status, 200);
    const replayWs = new WsHarness(
      'p3-replay-first',
      `${BASE_WS}/api/rooms/${roomCode}/ws?ticket=${encodeURIComponent(replayTicketRes.json.ticket)}`,
    );
    await replayWs.open();
    socketsToClose.push(replayWs);
    const replayStatus = await new Promise((resolve, reject) => {
      const req = http.request(
        `${BASE_HTTP}/api/rooms/${roomCode}/ws?ticket=${encodeURIComponent(replayTicketRes.json.ticket)}`,
        {
          method: 'GET',
          headers: {
            Upgrade: 'websocket',
            Connection: 'Upgrade',
            'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
            'Sec-WebSocket-Version': '13',
          },
        },
        (res) => {
          let body = '';
          res.on('data', (chunk) => { body += String(chunk); });
          res.on('end', () => resolve({ status: res.statusCode, body }));
        },
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(replayStatus.status, 403, 'Reused WS ticket must be rejected with 403');
    assert.ok(replayStatus.body.includes('TICKET_REPLAYED'), `Expected TICKET_REPLAYED, got ${replayStatus.body}`);
    console.log('✓ Single-use WS ticket replay guard verified (403 TICKET_REPLAYED)');

    // 8) Mode B locked-gate rejection check
    const modeBRes = await api('/api/rooms', {
      method: 'POST',
      token: users[0].token,
      body: { mode: 'map_circuit', mapId: 'green_valley', privacy: 'private' },
    });
    assert.equal(modeBRes.status, 201);
    const bCode = modeBRes.json.roomCode;
    const bp1 = await connectPlayer('bp1', users[0].id, users[0].token, bCode);
    const bp2 = await connectPlayer('bp2', users[1].id, users[1].token, bCode);
    socketsToClose.push(bp1.client, bp2.client);
    bp2.client.send({ type: 'set_ready', ready: true });
    await bp1.client.waitFor((m) => m.type === 'lobby_update' && m.startBlockReason === null, 4000, 'Mode B ready');
    bp1.client.send({ type: 'start_match' });
    await bp1.client.waitFor((m) => m.type === 'match_started', 6500, 'Mode B match_started');
    bp1.client.send({ type: 'enter_gate' });
    const gateReject = await bp1.client.waitFor(
      (m) => m.type === 'action_rejected' && m.action === 'enter_gate',
      4000,
      'enter_gate reject',
    );
    assert.equal(gateReject.reason, 'OBJECTIVE_INCOMPLETE');
    console.log('✓ Mode B locked waterway gate rejected cleanly by server:', gateReject.reason);

    console.log('\nALL CLOUDFLARE WORKER + DURABLE OBJECT 4-CLIENT INTEGRATION CHECKS PASSED!');
  } finally {
    for (const s of socketsToClose) s.close();
    if (process.platform === 'win32' && wrangler.pid) {
      try {
        execSync(`taskkill /PID ${wrangler.pid} /T /F`, { stdio: 'ignore' });
      } catch {
        // ignore already exited
      }
    } else {
      wrangler.kill('SIGKILL');
    }
  }
}

main().catch((err) => {
  console.error('WORKER INTEGRATION TEST FAILED:', err);
  process.exit(1);
});

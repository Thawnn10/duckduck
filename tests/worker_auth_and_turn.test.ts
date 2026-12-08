import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  getTicketSecret,
  signRoomTicket,
  verifyRoomTicket,
  verifySupabaseJwt,
} from '../backend/worker/src/auth';

function signTestJwt(payload: Record<string, unknown>, secret: string): string {
  const b64u = (v: unknown) =>
    Buffer.from(JSON.stringify(v), 'utf8')
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
  const header = b64u({ alg: 'HS256', typ: 'JWT' });
  const body = b64u(payload);
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${sig}`;
}

describe('Worker Auth JWT, Ticket & Environment Guards', () => {
  const secret = 'unit-test-jwt-secret-32-chars-min';
  const now = Math.floor(Date.now() / 1000);
  const baseEnv = {
    ENVIRONMENT: 'test',
    SUPABASE_JWT_SECRET: secret,
    SUPABASE_URL: 'https://demo.supabase.co',
  };

  it('rejects expired JWT, missing exp, wrong aud, and wrong iss', async () => {
    const expired = signTestJwt(
      { sub: 'u1', aud: 'authenticated', iss: 'https://demo.supabase.co/auth/v1', exp: now - 10 },
      secret,
    );
    await expect(verifySupabaseJwt(expired, baseEnv)).resolves.toBeNull();

    const noExp = signTestJwt(
      { sub: 'u1', aud: 'authenticated', iss: 'https://demo.supabase.co/auth/v1' },
      secret,
    );
    await expect(verifySupabaseJwt(noExp, baseEnv)).resolves.toBeNull();

    const wrongAud = signTestJwt(
      { sub: 'u1', aud: 'anon', iss: 'https://demo.supabase.co/auth/v1', exp: now + 60 },
      secret,
    );
    await expect(verifySupabaseJwt(wrongAud, baseEnv)).resolves.toBeNull();

    const wrongIss = signTestJwt(
      { sub: 'u1', aud: 'authenticated', iss: 'https://evil.supabase.co/auth/v1', exp: now + 60 },
      secret,
    );
    await expect(verifySupabaseJwt(wrongIss, baseEnv)).resolves.toBeNull();

    const valid = signTestJwt(
      { sub: 'u1', aud: 'authenticated', iss: 'https://demo.supabase.co/auth/v1', exp: now + 60 },
      secret,
    );
    const verified = await verifySupabaseJwt(valid, baseEnv);
    expect(verified?.id).toBe('u1');
  });

  it('signs and verifies room tickets, rejects wrong room code, and rejects expired tickets', async () => {
    const claims = {
      sub: 'u1',
      roomCode: 'ABCD12',
      username: 'duck_1',
      displayName: 'Duck 1',
      avatarId: 'brand_duck',
      avatarFrame: 'wood_classic',
      boatId: 'classic',
      netId: 'basic',
      trailId: 'none',
      flagId: 'none',
      allowChat: true,
      allowVoice: true,
      nonce: 'nonce-1',
      exp: Date.now() + 120_000,
    };
    const ticket = await signRoomTicket(claims, baseEnv);
    const verified = await verifyRoomTicket(ticket, 'ABCD12', baseEnv);
    expect(verified?.sub).toBe('u1');
    expect(verified?.roomCode).toBe('ABCD12');
    expect(verified?.nonce).toBe('nonce-1');

    await expect(verifyRoomTicket(ticket, 'WRONG1', baseEnv)).resolves.toBeNull();

    const expiredTicket = await signRoomTicket({ ...claims, exp: Date.now() - 5_000 }, baseEnv);
    await expect(verifyRoomTicket(expiredTicket, 'ABCD12', baseEnv)).resolves.toBeNull();
  });

  it('fails closed in staging/production when ROOM_TICKET_SECRET and SUPABASE_JWT_SECRET are missing', () => {
    expect(() =>
      getTicketSecret({ ENVIRONMENT: 'production', SUPABASE_SERVICE_ROLE_KEY: 'must-never-be-used' }),
    ).toThrow();
    expect(() =>
      getTicketSecret({ ENVIRONMENT: 'staging', SUPABASE_SERVICE_ROLE_KEY: 'must-never-be-used' }),
    ).toThrow();
    expect(getTicketSecret({ ENVIRONMENT: 'production', ROOM_TICKET_SECRET: 'explicit-secret' })).toBe(
      'explicit-secret',
    );
  });
});

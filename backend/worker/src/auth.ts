import { AuthUser, Env, RoomTicketClaims } from './types';

function base64UrlToUint8Array(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function uint8ArrayToBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function textToUtf8(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

function utf8ToText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    textToUtf8(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

interface JwksCacheEntry {
  keys: JsonWebKey[];
  expiresAt: number;
}

let jwksCache: JwksCacheEntry | null = null;

async function fetchJwksKeys(supabaseUrl: string): Promise<JsonWebKey[]> {
  const now = Date.now();
  if (jwksCache && jwksCache.expiresAt > now) {
    return jwksCache.keys;
  }
  const res = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/.well-known/jwks.json`);
  if (!res.ok) return [];
  const data = (await res.json()) as { keys?: JsonWebKey[] };
  const keys = Array.isArray(data.keys) ? data.keys : [];
  jwksCache = { keys, expiresAt: now + 5 * 60_000 };
  return keys;
}

async function verifyJwtWithJwks(
  alg: string,
  kid: string | undefined,
  signingInput: string,
  sigBytes: Uint8Array,
  supabaseUrl: string,
): Promise<boolean> {
  const keys = await fetchJwksKeys(supabaseUrl);
  const candidates = kid ? keys.filter((k) => (k as { kid?: string }).kid === kid) : keys;
  for (const jwk of candidates) {
    try {
      if (alg === 'ES256' && jwk.kty === 'EC') {
        const key = await crypto.subtle.importKey(
          'jwk',
          jwk,
          { name: 'ECDSA', namedCurve: 'P-256' },
          false,
          ['verify'],
        );
        if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sigBytes, textToUtf8(signingInput))) {
          return true;
        }
      } else if (alg === 'RS256' && jwk.kty === 'RSA') {
        const key = await crypto.subtle.importKey(
          'jwk',
          jwk,
          { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
          false,
          ['verify'],
        );
        if (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sigBytes, textToUtf8(signingInput))) {
          return true;
        }
      }
    } catch {
      // Try next key candidate
    }
  }
  return false;
}

export async function verifySupabaseJwt(token: string, env: Env): Promise<AuthUser | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = JSON.parse(utf8ToText(base64UrlToUint8Array(parts[0]))) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(utf8ToText(base64UrlToUint8Array(parts[1]))) as {
      sub?: string;
      email?: string;
      role?: string;
      aud?: string | string[];
      exp?: number;
      iss?: string;
    };
    if (!payload.sub || typeof payload.sub !== 'string') return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now()) return null;

    const audOk =
      payload.aud === 'authenticated' ||
      (Array.isArray(payload.aud) && payload.aud.includes('authenticated'));
    if (!audOk) return null;

    if (env.SUPABASE_URL) {
      const expectedIss = `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`;
      if (payload.iss !== expectedIss) return null;
    }

    const signingInput = `${parts[0]}.${parts[1]}`;
    const sigBytes = base64UrlToUint8Array(parts[2]);

    let verified = false;
    if (header.alg === 'HS256' && env.SUPABASE_JWT_SECRET) {
      const key = await importHmacKey(env.SUPABASE_JWT_SECRET);
      verified = await crypto.subtle.verify('HMAC', key, sigBytes, textToUtf8(signingInput));
    } else if ((header.alg === 'ES256' || header.alg === 'RS256') && env.SUPABASE_URL) {
      verified = await verifyJwtWithJwks(header.alg, header.kid, signingInput, sigBytes, env.SUPABASE_URL);
    }

    if (!verified) return null;
    return { id: payload.sub, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

export function getTicketSecret(env: Env): string {
  const secret = env.ROOM_TICKET_SECRET || env.SUPABASE_JWT_SECRET;
  if (secret) return secret;
  if (env.ENVIRONMENT === 'production' || env.ENVIRONMENT === 'staging') {
    throw new Error('ROOM_TICKET_SECRET_MISSING');
  }
  return 'local-dev-ephemeral-ticket-key';
}

export async function signRoomTicket(claims: RoomTicketClaims, env: Env): Promise<string> {
  const body = uint8ArrayToBase64Url(textToUtf8(JSON.stringify(claims)));
  const key = await importHmacKey(getTicketSecret(env));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, textToUtf8(body)));
  return `${body}.${uint8ArrayToBase64Url(sig)}`;
}

export async function verifyRoomTicket(
  ticket: string,
  expectedRoomCode: string,
  env: Env,
): Promise<RoomTicketClaims | null> {
  const parts = ticket.split('.');
  if (parts.length !== 2) return null;
  try {
    const key = await importHmacKey(getTicketSecret(env));
    const sigBytes = base64UrlToUint8Array(parts[1]);
    const ok = await crypto.subtle.verify('HMAC', key, sigBytes, textToUtf8(parts[0]));
    if (!ok) return null;
    const claims = JSON.parse(utf8ToText(base64UrlToUint8Array(parts[0]))) as RoomTicketClaims;
    if (!claims.sub || claims.roomCode !== expectedRoomCode) return null;
    if (typeof claims.exp !== 'number' || claims.exp <= Date.now()) return null;
    return claims;
  } catch {
    return null;
  }
}

export async function requireAuth(request: Request, env: Env): Promise<AuthUser | null> {
  const auth = request.headers.get('Authorization');
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  return verifySupabaseJwt(token, env);
}

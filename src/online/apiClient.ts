import { ONLINE_CONFIG } from './config';
import { getSupabaseClient } from './supabaseClient';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message?: string,
  ) {
    super(message || code);
  }
}

async function getAccessToken(): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  requireToken = true,
): Promise<T> {
  if (!ONLINE_CONFIG.apiBaseUrl || ONLINE_CONFIG.apiBaseUrl.includes('YOUR_SUBDOMAIN')) {
    throw new ApiError(0, 'ONLINE_NOT_CONFIGURED');
  }

  const doFetch = async (token: string | null) => {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    return fetch(`${ONLINE_CONFIG.apiBaseUrl}${path}`, { ...init, headers });
  };

  let token = requireToken ? await getAccessToken() : null;
  if (requireToken && !token) {
    throw new ApiError(401, 'NOT_AUTHENTICATED');
  }

  let res: Response;
  try {
    res = await doFetch(token);
  } catch {
    throw new ApiError(0, 'NETWORK_OFFLINE');
  }

  if (res.status === 401 && requireToken) {
    const sb = getSupabaseClient();
    if (sb) {
      const refreshed = await sb.auth.refreshSession();
      token = refreshed.data.session?.access_token ?? null;
      if (token) {
        res = await doFetch(token);
      }
    }
  }

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = { raw: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      typeof parsed.error === 'string' ? parsed.error : `HTTP_${res.status}`,
      typeof parsed.message === 'string' ? parsed.message : undefined,
    );
  }

  return parsed as T;
}

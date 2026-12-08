export const ONLINE_CONFIG = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '',
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '',
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') || '',
  wsBaseUrl: (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.trim().replace(/\/$/, '') || '',
};

export function isSupabaseConfigured(): boolean {
  return (
    Boolean(ONLINE_CONFIG.supabaseUrl) &&
    Boolean(ONLINE_CONFIG.supabaseAnonKey) &&
    !ONLINE_CONFIG.supabaseUrl.includes('YOUR_PROJECT_REF')
  );
}

export function isApiConfigured(): boolean {
  return Boolean(ONLINE_CONFIG.apiBaseUrl) && !ONLINE_CONFIG.apiBaseUrl.includes('YOUR_SUBDOMAIN');
}

export function isOnlineConfigured(): boolean {
  return isSupabaseConfigured() && isApiConfigured();
}

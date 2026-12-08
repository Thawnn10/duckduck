export interface Env {
  GAME_ROOM: DurableObjectNamespace<import('./roomDO').GameRoomDO>;
  ENVIRONMENT?: string;
  ALLOWED_ORIGINS?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  SUPABASE_JWT_SECRET?: string;
  ROOM_TICKET_SECRET?: string;
  CF_TURN_KEY_ID?: string;
  CF_TURN_API_TOKEN?: string;
  /** Used ONLY in local integration tests when no live Supabase project is wired. */
  LOCAL_TEST_STORE?: string;
}

export type MultiplayerMode = 'race_lake' | 'map_circuit';
export type RoomPrivacy = 'private' | 'friends';
export type ItemKind = 'blind_splash' | 'wave_rock' | 'duck_snatch' | 'net_jam';

export interface AuthUser {
  id: string;
  email?: string;
  role?: string;
}

export interface RoomTicketClaims {
  sub: string;
  roomCode: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarFrame: string;
  boatId: string;
  netId: string;
  trailId: string;
  flagId: string;
  allowChat: boolean;
  allowVoice: boolean;
  exp: number;
  nonce: string;
}

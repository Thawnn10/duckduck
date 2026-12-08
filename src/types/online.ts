import { AvatarFrameId, FlagId, MapId, NetId, BoatId, TrailId } from './game';

export type MultiplayerMode = 'race_lake' | 'map_circuit';
export type RoomPrivacy = 'private' | 'friends';
export type ItemKind = 'blind_splash' | 'wave_rock' | 'duck_snatch' | 'net_jam';

export interface OnlineProfile {
  id: string;
  username: string;
  display_name: string;
  friend_code: string;
  avatar_id: string;
  avatar_url: string | null;
  avatar_frame: AvatarFrameId;
  level: number;
  xp: number;
  coins: number;
  high_score: number;
  best_docked: number;
  total_ducks_caught: number;
  total_matches: number;
  wins: number;
  losses: number;
  equipped_boat: BoatId;
  equipped_net: NetId;
  equipped_trail: TrailId;
  equipped_flag: FlagId;
  equipped_cosmetics: string[];
  unlocked_maps: MapId[];
  unlocked_boats: BoatId[];
  unlocked_nets: NetId[];
  unlocked_cosmetics: string[];
  unlocked_trails: TrailId[];
  unlocked_flags: FlagId[];
  unlocked_frames: AvatarFrameId[];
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
}

export interface FriendItem {
  friendshipId: string;
  profile: {
    id: string;
    username: string;
    display_name: string;
    friend_code: string;
    avatar_id: string;
    avatar_frame: AvatarFrameId;
    level: number;
    status_activity: 'offline' | 'menu' | 'lobby' | 'playing';
    last_seen_at?: string;
  };
}

export interface RoomInviteItem {
  id: string;
  room_code: string;
  sender_id: string;
  recipient_id: string;
  mode: MultiplayerMode;
  map_id: MapId;
  status: string;
  expires_at: string;
  created_at: string;
}

export interface DailyMissionItem {
  missionId: string;
  kind: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  title: { vi: string; en: string };
  desc: { vi: string; en: string };
  progress: number;
  completed: boolean;
  claimed: boolean;
}

export interface OnlineAchievementItem {
  id: string;
  category: 'basic' | 'collection' | 'explore' | 'multiplayer';
  target: number;
  rewardCoins: number;
  rewardXp: number;
  progress: number;
  unlockedAt: string | null;
  rewardClaimed: boolean;
}

export interface OnlineLeaderboardRow {
  id: string;
  rank: number;
  user_id: string;
  scope_mode: string;
  map_id: string;
  season_key: string;
  week_key: string;
  score: number;
  ducks_caught: number;
  wins: number;
  updated_at: string;
  profile: {
    id: string;
    username: string;
    display_name: string;
    avatar_id: string;
    avatar_frame: AvatarFrameId;
    level: number;
  } | null;
}

export interface RoomMeta {
  roomCode: string;
  hostUserId: string;
  mode: MultiplayerMode;
  mapId: MapId;
  privacy: RoomPrivacy;
  status: 'lobby' | 'countdown' | 'playing' | 'ended';
  countdownEndsAtMs: number | null;
  matchId: string | null;
}

export interface RoomMember {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarFrame: AvatarFrameId;
  boatId: BoatId;
  netId: NetId;
  trailId: TrailId;
  flagId: FlagId;
  ready: boolean;
  connected: boolean;
  pingMs: number;
  voiceJoined: boolean;
  voiceMuted: boolean;
  allowChat: boolean;
  allowVoice: boolean;
}

export interface MatchPlayerState {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarFrame: AvatarFrameId;
  boatId: BoatId;
  netId: NetId;
  trailId: TrailId;
  flagId: FlagId;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  score: number;
  ducksCaught: number;
  onboardDucks: number;
  rareDucks: number;
  stageIndex: number;
  stageDucks: number;
  stageSpecialOrRare: number;
  visitedCheckpoints: number[];
  gateUnlocked: boolean;
  finished: boolean;
  heldItem: ItemKind | null;
  blindedUntilMs: number;
  waveRockTelegraphUntilMs: number;
  waveRockUntilMs: number;
  netJammedUntilMs: number;
  usingBackupNet: boolean;
  reclaimBuffUntilMs: number;
  connected: boolean;
}

export interface ServerDuckDTO {
  id: number;
  species: string;
  rarity: 'common' | 'special' | 'rare';
  points: number;
  stageIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

export interface CircuitStageInfo {
  mapId: MapId;
  targetDucks: number;
  requireSpecialOrRare: number;
  checkpoints: { x: number; z: number; radius: number; label: string }[];
  modifier: 'none' | 'wind_gust' | 'storm_swell';
}

export interface MatchSnapshot {
  matchId: string;
  mode: MultiplayerMode;
  mapId: MapId;
  seed: number;
  startedAtMs: number;
  endsAtMs: number;
  serverNowMs: number;
  stages: CircuitStageInfo[];
  players: MatchPlayerState[];
  ducks: ServerDuckDTO[];
}

export interface RoomChatMessage {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  text: string;
  ts: number;
}

export interface MatchResultSummary {
  matchId: string;
  mode: MultiplayerMode;
  mapId: string;
  seed: number;
  durationSec: number;
  winnerId: string | null;
  standings: Array<{
    userId: string;
    username: string;
    displayName: string;
    avatarId: string;
    avatarFrame: AvatarFrameId;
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
}

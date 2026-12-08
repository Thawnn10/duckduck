import { ItemKind, MultiplayerMode } from './types';

export const VALID_MAP_IDS = [
  'green_valley',
  'lotus_paradise',
  'misty_forest',
  'tropical_island',
  'autumn_lake',
  'frozen_lake',
  'night_glow',
  'stormy_ocean',
] as const;

export type ValidMapId = (typeof VALID_MAP_IDS)[number];

export const VALID_BOAT_IDS = ['classic', 'fishing', 'reinforced', 'catamaran', 'collector'] as const;
export const VALID_NET_IDS = ['basic', 'wide', 'deep_basket', 'long_reach', 'double_hoop', 'golden'] as const;
export const VALID_TRAIL_IDS = ['none', 'aqua_foam', 'sakura_petals', 'golden_spark'] as const;
export const VALID_FLAG_IDS = ['none', 'duck_pennant', 'pirate_gold', 'emerald_wave'] as const;
export const VALID_FRAME_IDS = ['wood_classic', 'aqua_pearl', 'golden_crown', 'storm_neon'] as const;

/**
 * Fair-play multiplayer stats: boats/nets retain unique feel within tight balanced bounds
 * so higher-level players cannot pay/grind to dominate multiplayer rooms.
 */
export const MULTIPLAYER_BOAT_STATS: Record<
  string,
  { maxSpeed: number; capacity: number; stabilityFactor: number }
> = {
  classic: { maxSpeed: 12.6, capacity: 16, stabilityFactor: 1.05 },
  fishing: { maxSpeed: 12.4, capacity: 18, stabilityFactor: 1.12 },
  reinforced: { maxSpeed: 12.1, capacity: 20, stabilityFactor: 1.2 },
  catamaran: { maxSpeed: 12.5, capacity: 20, stabilityFactor: 1.25 },
  collector: { maxSpeed: 12.0, capacity: 22, stabilityFactor: 1.28 },
};

export const MULTIPLAYER_NET_STATS: Record<
  string,
  { catchRadius: number; catchReach: number; cooldownMs: number; maxMultiCatch: number }
> = {
  basic: { catchRadius: 2.85, catchReach: 2.85, cooldownMs: 420, maxMultiCatch: 2 },
  wide: { catchRadius: 3.15, catchReach: 2.95, cooldownMs: 490, maxMultiCatch: 2 },
  deep_basket: { catchRadius: 3.05, catchReach: 3.05, cooldownMs: 500, maxMultiCatch: 2 },
  long_reach: { catchRadius: 2.95, catchReach: 3.45, cooldownMs: 490, maxMultiCatch: 2 },
  double_hoop: { catchRadius: 3.25, catchReach: 3.05, cooldownMs: 560, maxMultiCatch: 2 },
  golden: { catchRadius: 3.15, catchReach: 3.25, cooldownMs: 460, maxMultiCatch: 2 },
};

export interface DuckSpeciesRule {
  id: string;
  rarity: 'common' | 'special' | 'rare';
  points: number;
  weight: number;
  baseSpeed: number;
}

export const DUCK_RULES: DuckSpeciesRule[] = [
  { id: 'classic', rarity: 'common', points: 10, weight: 26, baseSpeed: 1.55 },
  { id: 'white', rarity: 'common', points: 15, weight: 18, baseSpeed: 1.65 },
  { id: 'pastel', rarity: 'common', points: 15, weight: 14, baseSpeed: 1.65 },
  { id: 'hat', rarity: 'special', points: 25, weight: 10, baseSpeed: 1.8 },
  { id: 'sunhat', rarity: 'special', points: 28, weight: 8, baseSpeed: 1.85 },
  { id: 'cool', rarity: 'special', points: 35, weight: 7, baseSpeed: 2.1 },
  { id: 'scarf', rarity: 'special', points: 30, weight: 8, baseSpeed: 1.8 },
  { id: 'aqua', rarity: 'special', points: 40, weight: 5, baseSpeed: 2.1 },
  { id: 'pink', rarity: 'special', points: 45, weight: 4, baseSpeed: 1.9 },
  { id: 'royal', rarity: 'rare', points: 90, weight: 3, baseSpeed: 2.35 },
];

export interface ItemDropRule {
  kind: ItemKind;
  probabilityPct: number;
  durationMs: number;
  telegraphMs: number;
  cooldownMs: number;
  immunityMs: number;
}

export const ITEM_DROP_RULES: ItemDropRule[] = [
  {
    kind: 'blind_splash',
    probabilityPct: 32,
    durationMs: 2000,
    telegraphMs: 450,
    cooldownMs: 10000,
    immunityMs: 14000,
  },
  {
    kind: 'wave_rock',
    probabilityPct: 30,
    durationMs: 2800,
    telegraphMs: 800,
    cooldownMs: 10000,
    immunityMs: 14000,
  },
  {
    kind: 'duck_snatch',
    probabilityPct: 23,
    durationMs: 6000,
    telegraphMs: 500,
    cooldownMs: 12000,
    immunityMs: 20000,
  },
  {
    kind: 'net_jam',
    probabilityPct: 15,
    durationMs: 3000,
    telegraphMs: 400,
    cooldownMs: 12000,
    immunityMs: 18000,
  },
];

export interface CircuitStageRule {
  mapId: ValidMapId;
  targetDucks: number;
  requireSpecialOrRare: number;
  checkpoints: { x: number; z: number; radius: number; label: string }[];
  modifier: 'none' | 'wind_gust' | 'storm_swell';
}

export const CIRCUIT_PRESETS: Record<'classic_circuit' | 'storm_circuit', CircuitStageRule[]> = {
  classic_circuit: [
    {
      mapId: 'green_valley',
      targetDucks: 4,
      requireSpecialOrRare: 0,
      checkpoints: [
        { x: -24, z: -28, radius: 6.5, label: 'C1' },
        { x: 24, z: -58, radius: 6.5, label: 'C2' },
      ],
      modifier: 'none',
    },
    {
      mapId: 'lotus_paradise',
      targetDucks: 5,
      requireSpecialOrRare: 1,
      checkpoints: [
        { x: -26, z: -20, radius: 6.5, label: 'L1' },
        { x: 26, z: -48, radius: 6.5, label: 'L2' },
        { x: 0, z: -74, radius: 6.5, label: 'L3' },
      ],
      modifier: 'wind_gust',
    },
    {
      mapId: 'misty_forest',
      targetDucks: 6,
      requireSpecialOrRare: 1,
      checkpoints: [
        { x: -28, z: -24, radius: 6.5, label: 'M1' },
        { x: 28, z: -52, radius: 6.5, label: 'M2' },
        { x: 0, z: -78, radius: 6.5, label: 'M3' },
      ],
      modifier: 'storm_swell',
    },
  ],
  storm_circuit: [
    {
      mapId: 'tropical_island',
      targetDucks: 4,
      requireSpecialOrRare: 1,
      checkpoints: [
        { x: -24, z: -28, radius: 6.5, label: 'T1' },
        { x: 24, z: -58, radius: 6.5, label: 'T2' },
      ],
      modifier: 'none',
    },
    {
      mapId: 'autumn_lake',
      targetDucks: 5,
      requireSpecialOrRare: 1,
      checkpoints: [
        { x: -26, z: -24, radius: 6.5, label: 'A1' },
        { x: 26, z: -50, radius: 6.5, label: 'A2' },
        { x: 0, z: -76, radius: 6.5, label: 'A3' },
      ],
      modifier: 'wind_gust',
    },
    {
      mapId: 'stormy_ocean',
      targetDucks: 6,
      requireSpecialOrRare: 2,
      checkpoints: [
        { x: -28, z: -24, radius: 6.5, label: 'S1' },
        { x: 28, z: -52, radius: 6.5, label: 'S2' },
        { x: 0, z: -78, radius: 6.5, label: 'S3' },
      ],
      modifier: 'storm_swell',
    },
  ],
};

export interface DailyMissionDef {
  missionId: string;
  kind: 'catch_ducks' | 'play_matches' | 'win_or_top2' | 'clear_circuit_stage' | 'catch_rare_or_special';
  target: number;
  rewardCoins: number;
  rewardXp: number;
  title: { vi: string; en: string };
  desc: { vi: string; en: string };
}

const DAILY_MISSION_POOL: DailyMissionDef[] = [
  {
    missionId: 'daily_catch_12',
    kind: 'catch_ducks',
    target: 12,
    rewardCoins: 70,
    rewardXp: 85,
    title: { vi: 'Tay Vợt Nhanh Nhẹn', en: 'Swift Net Catcher' },
    desc: { vi: 'Bắt tổng cộng 12 chú vịt trong các trận Online.', en: 'Catch 12 ducks across online matches.' },
  },
  {
    missionId: 'daily_play_2',
    kind: 'play_matches',
    target: 2,
    rewardCoins: 65,
    rewardXp: 80,
    title: { vi: 'Ra Khơi Cùng Bạn', en: 'Sail Together' },
    desc: { vi: 'Hoàn thành 2 trận đấu Multiplayer.', en: 'Complete 2 Multiplayer matches.' },
  },
  {
    missionId: 'daily_top2_1',
    kind: 'win_or_top2',
    target: 1,
    rewardCoins: 95,
    rewardXp: 110,
    title: { vi: 'Chủ Nhân Bục Vinh Quang', en: 'Podium Finish' },
    desc: { vi: 'Đạt Top 2 hoặc Hạng 1 trong một trận đấu.', en: 'Finish Top 2 or 1st place in a match.' },
  },
  {
    missionId: 'daily_special_4',
    kind: 'catch_rare_or_special',
    target: 4,
    rewardCoins: 85,
    rewardXp: 100,
    title: { vi: 'Thợ Săn Vịt Quý', en: 'Rare Duck Seeker' },
    desc: { vi: 'Bắt 4 chú vịt Đặc Biệt hoặc Hoàng Gia.', en: 'Catch 4 Special or Royal ducks.' },
  },
  {
    missionId: 'daily_circuit_2',
    kind: 'clear_circuit_stage',
    target: 2,
    rewardCoins: 90,
    rewardXp: 105,
    title: { vi: 'Vượt Cổng Thủy Lộ', en: 'Waterway Navigator' },
    desc: { vi: 'Vượt qua 2 chặng bản đồ ở chế độ Vượt Map.', en: 'Clear 2 stages in Map Circuit mode.' },
  },
];

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Deterministic UTC daily mission selector so every player shares the same 3 missions per UTC day. */
export function getDailyMissionsForUtcDate(dateUtc: string): DailyMissionDef[] {
  let hash = 2166136261;
  for (let i = 0; i < dateUtc.length; i++) {
    hash ^= dateUtc.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const picks: DailyMissionDef[] = [];
  const used = new Set<number>();
  let cursor = hash >>> 0;
  while (picks.length < 3) {
    const idx = cursor % DAILY_MISSION_POOL.length;
    if (!used.has(idx)) {
      used.add(idx);
      picks.push(DAILY_MISSION_POOL[idx]);
    }
    cursor = (Math.imul(cursor, 1664525) + 1013904223) >>> 0;
  }
  return picks;
}

export interface ServerAchievementDef {
  id: string;
  category: 'basic' | 'collection' | 'explore' | 'multiplayer';
  target: number;
  rewardCoins: number;
  rewardXp: number;
}

export const SERVER_ACHIEVEMENTS: ServerAchievementDef[] = [
  { id: 'first_catch', category: 'basic', target: 1, rewardCoins: 20, rewardXp: 30 },
  { id: 'royal_hunter', category: 'collection', target: 1, rewardCoins: 60, rewardXp: 70 },
  { id: 'big_haul', category: 'basic', target: 15, rewardCoins: 90, rewardXp: 100 },
  { id: 'safe_sailor', category: 'basic', target: 6, rewardCoins: 50, rewardXp: 60 },
  { id: 'collector_5', category: 'collection', target: 5, rewardCoins: 70, rewardXp: 80 },
  { id: 'world_explorer', category: 'explore', target: 3, rewardCoins: 100, rewardXp: 110 },
  { id: 'mp_first_match', category: 'multiplayer', target: 1, rewardCoins: 50, rewardXp: 60 },
  { id: 'mp_first_win', category: 'multiplayer', target: 1, rewardCoins: 110, rewardXp: 120 },
  { id: 'mp_circuit_finisher', category: 'multiplayer', target: 1, rewardCoins: 100, rewardXp: 115 },
  { id: 'mp_catch_50', category: 'multiplayer', target: 50, rewardCoins: 120, rewardXp: 140 },
  { id: 'mp_friendly_crew', category: 'multiplayer', target: 3, rewardCoins: 65, rewardXp: 75 },
  { id: 'mp_fair_counter', category: 'multiplayer', target: 3, rewardCoins: 80, rewardXp: 90 },
];

export function xpRequiredForLevel(level: number): number {
  return 100 + Math.max(0, level - 1) * 55;
}

export function isValidMode(mode: string): mode is MultiplayerMode {
  return mode === 'race_lake' || mode === 'map_circuit';
}

export function isValidMapId(mapId: string): mapId is ValidMapId {
  return (VALID_MAP_IDS as readonly string[]).includes(mapId);
}

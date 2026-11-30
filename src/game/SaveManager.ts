import {
  BoatId,
  CosmeticId,
  DUCK_SPECIES_ORDER,
  DuckSpeciesId,
  GameSettings,
  NetId,
  QualityPreset,
  SaveData,
} from '../types/game';

function normalizeQualityPreset(raw: unknown): QualityPreset {
  if (raw === 'ultra') return 'cinematic_ultra';
  if (raw === 'low') return 'mobile_perf';
  if (
    raw === 'auto' ||
    raw === 'cinematic_ultra' ||
    raw === 'ultra_perf' ||
    raw === 'high' ||
    raw === 'medium' ||
    raw === 'mobile_perf'
  ) {
    return raw;
  }
  return 'auto';
}

const STORAGE_KEY = 'duck_catcher_3d_save_v2';
const LEGACY_STORAGE_KEY = 'duck_catcher_3d_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.3,
  sfxVolume: 0.72,
  musicMuted: false,
  sfxMuted: false,
  musicTrack: 'auto',
  cameraShake: true,
  cameraView: 'standard',
  qualityPreset: 'auto',
  targetFps: 120,
  dynamicResolution: true,
  showFpsCounter: false,
  hapticsEnabled: true,
  sensitivity: 1.0,
  showJoystickOnDesktop: false,
  uiLayout: 'auto',
  language: 'vi',
};

function emptyCollection(): Record<DuckSpeciesId, number> {
  const rec = {} as Record<DuckSpeciesId, number>;
  for (const id of DUCK_SPECIES_ORDER) rec[id] = 0;
  return rec;
}

export function createDefaultSave(): SaveData {
  return {
    coins: 120,
    highScore: 0,
    bestDocked: 0,
    totalDocked: 0,
    totalRuns: 0,
    unlockedMaps: ['green_valley'],
    selectedMap: 'green_valley',
    selectedWeather: 'sunny',
    selectedTime: 'daytime',
    selectedSeason: 'spring',
    unlockedBoats: ['classic'],
    equippedBoat: 'classic',
    boatUpgrades: {
      classic: 1,
      fishing: 1,
      reinforced: 1,
      catamaran: 1,
      collector: 1,
    },
    unlockedNets: ['basic'],
    equippedNet: 'basic',
    unlockedCosmetics: [],
    unlockedAchievements: [],
    enabledCosmetics: [],
    collectionCounts: emptyCollection(),
    mapBestScores: {},
    completedDailyDate: '',
    leaderboard: [],
    carriedDucks: [],
    completedQuests: [],
    questProgress: {},
    unlockedGates: [],
    totalDucksSold: 0,
    saleHistory: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function migrateLegacyBoat(id: string | undefined): BoatId {
  if (id === 'fishing' || id === 'reinforced' || id === 'catamaran' || id === 'collector') return id;
  if (id === 'turquoise') return 'fishing';
  if (id === 'crimson') return 'reinforced';
  if (id === 'royal') return 'collector';
  return 'classic';
}

function migrateLegacyNet(id: string | undefined): NetId {
  if (id === 'wide' || id === 'deep_basket' || id === 'long_reach' || id === 'double_hoop' || id === 'golden') {
    return id;
  }
  if (id === 'aqua') return 'wide';
  return 'basic';
}

export class SaveManager {
  static load(): SaveData {
    const def = createDefaultSave();
    try {
      const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<SaveData> & {
        settings?: Partial<GameSettings> & { graphicsQuality?: string };
      };

      const boats = Array.isArray(parsed.unlockedBoats)
        ? Array.from(new Set(parsed.unlockedBoats.map((b) => migrateLegacyBoat(b))))
        : def.unlockedBoats;
      if (!boats.includes('classic')) boats.unshift('classic');

      const nets = Array.isArray(parsed.unlockedNets)
        ? Array.from(new Set(parsed.unlockedNets.map((n) => migrateLegacyNet(n))))
        : def.unlockedNets;
      if (!nets.includes('basic')) nets.unshift('basic');

      const maps = Array.isArray(parsed.unlockedMaps) && parsed.unlockedMaps.length > 0
        ? parsed.unlockedMaps
        : def.unlockedMaps;
      if (!maps.includes('green_valley')) maps.unshift('green_valley');

      const legacyQual = parsed.settings?.graphicsQuality;
      const qualityPreset = normalizeQualityPreset(
        parsed.settings?.qualityPreset ?? legacyQual ?? 'auto',
      );

      const rawUiLayout = (parsed.settings as { uiLayout?: string } | undefined)?.uiLayout;
      const uiLayout =
        rawUiLayout === 'pc' || rawUiLayout === 'desktop'
          ? 'pc'
          : rawUiLayout === 'mobile' || rawUiLayout === 'tablet'
          ? 'mobile'
          : 'auto';

      return {
        ...def,
        ...parsed,
        unlockedMaps: maps,
        unlockedBoats: boats,
        equippedBoat: migrateLegacyBoat(parsed.equippedBoat),
        boatUpgrades: { ...def.boatUpgrades, ...(parsed.boatUpgrades ?? {}) },
        unlockedNets: nets,
        equippedNet: migrateLegacyNet(parsed.equippedNet),
        unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics) ? (parsed.unlockedCosmetics as CosmeticId[]) : [],
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
        enabledCosmetics: Array.isArray(parsed.enabledCosmetics) ? (parsed.enabledCosmetics as CosmeticId[]) : [],
        collectionCounts: {
          ...def.collectionCounts,
          ...(parsed.collectionCounts ?? {}),
        },
        mapBestScores: { ...(parsed.mapBestScores ?? {}) },
        leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 12) : [],
        carriedDucks: Array.isArray(parsed.carriedDucks) ? parsed.carriedDucks : [],
        completedQuests: Array.isArray(parsed.completedQuests) ? parsed.completedQuests : [],
        questProgress: { ...(parsed.questProgress ?? {}) },
        unlockedGates: Array.isArray(parsed.unlockedGates) ? parsed.unlockedGates : [],
        totalDucksSold: typeof parsed.totalDucksSold === 'number' ? parsed.totalDucksSold : 0,
        saleHistory: Array.isArray(parsed.saleHistory) ? parsed.saleHistory.slice(0, 20) : [],
        settings: {
          ...def.settings,
          ...(parsed.settings ?? {}),
          qualityPreset,
          uiLayout,
        },
      };
    } catch {
      return def;
    }
  }

  static save(data: SaveData): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }
}

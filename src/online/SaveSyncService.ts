import {
  AvatarFrameId,
  BoatId,
  CosmeticId,
  DuckSpeciesId,
  DUCK_SPECIES_ORDER,
  FlagId,
  MapId,
  NetId,
  SaveData,
  TrailId,
} from '../types/game';
import { OnlineProfile } from '../types/online';

export interface SaveMergePreview {
  hasMeaningfulLocalDiff: boolean;
  localSummary: {
    highScore: number;
    coins: number;
    unlockedMaps: number;
    unlockedGear: number;
  };
  cloudSummary: {
    highScore: number;
    coins: number;
    unlockedMaps: number;
    unlockedGear: number;
  };
  mergedSave: SaveData;
}

function unionArr<T extends string>(a: T[], b: T[]): T[] {
  return Array.from(new Set([...a, ...b]));
}

export function computeSaveMerge(local: SaveData, cloud: OnlineProfile): SaveMergePreview {
  const snap = (cloud.save_snapshot || {}) as Partial<SaveData>;

  const mergedCollection = { ...local.collectionCounts };
  for (const sp of DUCK_SPECIES_ORDER) {
    const cVal = Number(cloud.collection_counts?.[sp] ?? snap.collectionCounts?.[sp] ?? 0);
    mergedCollection[sp as DuckSpeciesId] = Math.max(mergedCollection[sp as DuckSpeciesId] ?? 0, cVal);
  }

  const mergedMapScores: Partial<Record<MapId, number>> = { ...(snap.mapBestScores ?? {}), ...local.mapBestScores };
  for (const k of Object.keys(mergedMapScores) as MapId[]) {
    mergedMapScores[k] = Math.max(local.mapBestScores[k] ?? 0, snap.mapBestScores?.[k] ?? 0);
  }

  const mergedBoatUpgrades = { ...local.boatUpgrades };
  for (const b of Object.keys(mergedBoatUpgrades) as BoatId[]) {
    mergedBoatUpgrades[b] = Math.max(
      local.boatUpgrades[b] ?? 1,
      Number(cloud.boat_upgrades?.[b] ?? snap.boatUpgrades?.[b] ?? 1),
    );
  }

  const unlockedMaps = unionArr(local.unlockedMaps, (cloud.unlocked_maps ?? ['green_valley']) as MapId[]);
  const unlockedBoats = unionArr(local.unlockedBoats, (cloud.unlocked_boats ?? ['classic']) as BoatId[]);
  const unlockedNets = unionArr(local.unlockedNets, (cloud.unlocked_nets ?? ['basic']) as NetId[]);
  const unlockedCosmetics = unionArr(local.unlockedCosmetics, (cloud.unlocked_cosmetics ?? []) as CosmeticId[]);
  const unlockedTrails = unionArr(local.unlockedTrails, (cloud.unlocked_trails ?? ['none']) as TrailId[]);
  const unlockedFlags = unionArr(local.unlockedFlags, (cloud.unlocked_flags ?? ['none']) as FlagId[]);
  const unlockedFrames = unionArr(local.unlockedFrames, (cloud.unlocked_frames ?? ['wood_classic']) as AvatarFrameId[]);

  const mergedSave: SaveData = {
    ...local,
    saveVersion: 3,
    coins: Math.max(local.coins, cloud.coins),
    highScore: Math.max(local.highScore, cloud.high_score),
    bestDocked: Math.max(local.bestDocked, cloud.best_docked),
    totalDocked: Math.max(local.totalDocked, Number(snap.totalDocked ?? 0)),
    totalRuns: Math.max(local.totalRuns, Number(snap.totalRuns ?? 0)),
    unlockedMaps,
    unlockedBoats,
    unlockedNets,
    unlockedCosmetics,
    unlockedTrails,
    unlockedFlags,
    unlockedFrames,
    boatUpgrades: mergedBoatUpgrades,
    collectionCounts: mergedCollection,
    mapBestScores: mergedMapScores,
    completedQuests: unionArr(local.completedQuests, (snap.completedQuests ?? []) as MapId[]),
    unlockedGates: unionArr(local.unlockedGates, (snap.unlockedGates ?? []) as MapId[]),
    unlockedAchievements: unionArr(local.unlockedAchievements, snap.unlockedAchievements ?? []),
    avatarId: cloud.avatar_id || local.avatarId,
    avatarFrame: cloud.avatar_frame || local.avatarFrame,
    linkedUserId: cloud.id,
    lastCloudSyncAt: new Date().toISOString(),
  };

  const localGear = local.unlockedBoats.length + local.unlockedNets.length;
  const cloudGear = (cloud.unlocked_boats?.length ?? 1) + (cloud.unlocked_nets?.length ?? 1);

  const hasMeaningfulLocalDiff =
    local.linkedUserId !== cloud.id &&
    (local.totalRuns > 0 ||
      local.highScore > cloud.high_score ||
      local.unlockedMaps.length > (cloud.unlocked_maps?.length ?? 1) ||
      localGear > cloudGear);

  return {
    hasMeaningfulLocalDiff,
    localSummary: {
      highScore: local.highScore,
      coins: local.coins,
      unlockedMaps: local.unlockedMaps.length,
      unlockedGear: localGear,
    },
    cloudSummary: {
      highScore: cloud.high_score,
      coins: cloud.coins,
      unlockedMaps: cloud.unlocked_maps?.length ?? 1,
      unlockedGear: cloudGear,
    },
    mergedSave,
  };
}

export function buildCloudOnlySave(local: SaveData, cloud: OnlineProfile): SaveData {
  const snap = (cloud.save_snapshot || {}) as Partial<SaveData>;
  return {
    ...local,
    saveVersion: 3,
    coins: cloud.coins,
    highScore: cloud.high_score,
    bestDocked: cloud.best_docked,
    unlockedMaps: (cloud.unlocked_maps?.length ? cloud.unlocked_maps : ['green_valley']) as MapId[],
    unlockedBoats: (cloud.unlocked_boats?.length ? cloud.unlocked_boats : ['classic']) as BoatId[],
    unlockedNets: (cloud.unlocked_nets?.length ? cloud.unlocked_nets : ['basic']) as NetId[],
    unlockedCosmetics: (cloud.unlocked_cosmetics ?? []) as CosmeticId[],
    unlockedTrails: (cloud.unlocked_trails?.length ? cloud.unlocked_trails : ['none']) as TrailId[],
    unlockedFlags: (cloud.unlocked_flags?.length ? cloud.unlocked_flags : ['none']) as FlagId[],
    unlockedFrames: (cloud.unlocked_frames?.length ? cloud.unlocked_frames : ['wood_classic']) as AvatarFrameId[],
    equippedBoat: cloud.equipped_boat || 'classic',
    equippedNet: cloud.equipped_net || 'basic',
    equippedTrail: cloud.equipped_trail || 'none',
    equippedFlag: cloud.equipped_flag || 'none',
    avatarId: cloud.avatar_id || 'brand_duck',
    avatarFrame: cloud.avatar_frame || 'wood_classic',
    completedQuests: (snap.completedQuests ?? []) as MapId[],
    unlockedGates: (snap.unlockedGates ?? []) as MapId[],
    linkedUserId: cloud.id,
    lastCloudSyncAt: new Date().toISOString(),
  };
}

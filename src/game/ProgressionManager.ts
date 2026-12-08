import {
  ACHIEVEMENTS,
  AchievementId,
  AvatarFrameId,
  BOAT_CATALOG,
  BoatId,
  CosmeticId,
  DUCK_CATALOG,
  DUCK_SPECIES_ORDER,
  DuckSaleRecord,
  DuckSpeciesId,
  FLAG_CATALOG,
  FlagId,
  FRAME_CATALOG,
  LAKE_COSMETICS,
  LeaderboardEntry,
  MAP_CATALOG,
  MapId,
  NET_CATALOG,
  NetId,
  RunResult,
  SaveData,
  TRAIL_CATALOG,
  TrailId,
  WORLD_QUESTS,
} from '../types/game';
import { SaveManager } from './SaveManager';

export class ProgressionManager {
  static unlockAchievement(
    data: SaveData,
    id: AchievementId,
  ): { newlyUnlocked: boolean; updated: SaveData } {
    if (data.unlockedAchievements.includes(id)) {
      return { newlyUnlocked: false, updated: data };
    }
    const reward = ACHIEVEMENTS[id].rewardCoins;
    const updated: SaveData = {
      ...data,
      coins: data.coins + reward,
      unlockedAchievements: [...data.unlockedAchievements, id],
    };
    SaveManager.save(updated);
    return { newlyUnlocked: true, updated };
  }

  static getDuckSellPrice(species: DuckSpeciesId, mapId: MapId, netId: NetId): number {
    const duckInfo = DUCK_CATALOG[species];
    const mapMult = MAP_CATALOG.find((m) => m.id === mapId)?.coinMultiplier ?? 1.0;
    const netBonus = NET_CATALOG.find((n) => n.id === netId)?.coinBonusPct ?? 0;
    const rarityBoost = duckInfo.rarity === 'rare' ? 1.45 : duckInfo.rarity === 'special' ? 1.18 : 1.0;
    return Math.max(5, Math.round(duckInfo.coins * rarityBoost * mapMult * (1 + netBonus / 100)));
  }

  static syncCarriedDucks(data: SaveData, carried: DuckSpeciesId[]): SaveData {
    const updated: SaveData = {
      ...data,
      carriedDucks: [...carried],
    };
    SaveManager.save(updated);
    return updated;
  }

  static sellCarriedDucks(
    data: SaveData,
    toSell: Partial<Record<DuckSpeciesId, number>>,
    mapId: MapId,
  ): {
    ok: boolean;
    soldCount: number;
    coinsEarned: number;
    soldSpeciesList: DuckSpeciesId[];
    updated: SaveData;
  } {
    // Count current inventory atomically so no duck can ever be double-sold
    const available: Partial<Record<DuckSpeciesId, number>> = {};
    for (const sp of data.carriedDucks) {
      available[sp] = (available[sp] ?? 0) + 1;
    }

    const soldSpeciesList: DuckSpeciesId[] = [];
    let coinsEarned = 0;
    const remainingCounts: Partial<Record<DuckSpeciesId, number>> = { ...available };

    for (const sp of DUCK_SPECIES_ORDER) {
      const req = Math.max(0, Math.floor(toSell[sp] ?? 0));
      const inv = remainingCounts[sp] ?? 0;
      const actual = Math.min(req, inv);
      if (actual <= 0) continue;

      const unitPrice = this.getDuckSellPrice(sp, mapId, data.equippedNet);
      coinsEarned += unitPrice * actual;
      remainingCounts[sp] = inv - actual;
      for (let i = 0; i < actual; i++) {
        soldSpeciesList.push(sp);
      }
    }

    if (soldSpeciesList.length === 0) {
      return { ok: false, soldCount: 0, coinsEarned: 0, soldSpeciesList: [], updated: data };
    }

    // Remove exact sold instances preserving remaining carry order
    const toRemove = { ...remainingCounts };
    const nextCarried: DuckSpeciesId[] = [];
    const removeNeeded: Partial<Record<DuckSpeciesId, number>> = {};
    for (const sp of soldSpeciesList) {
      removeNeeded[sp] = (removeNeeded[sp] ?? 0) + 1;
    }
    void toRemove;
    for (const sp of data.carriedDucks) {
      const rem = removeNeeded[sp] ?? 0;
      if (rem > 0) {
        removeNeeded[sp] = rem - 1;
      } else {
        nextCarried.push(sp);
      }
    }

    const nextCollection = { ...data.collectionCounts };
    for (const sp of soldSpeciesList) {
      nextCollection[sp] = (nextCollection[sp] ?? 0) + 1;
    }

    const saleRec: DuckSaleRecord = {
      id: `sale_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      totalDucks: soldSpeciesList.length,
      coinsEarned,
      date: new Date().toLocaleDateString('vi-VN'),
      mapId,
    };

    let updated: SaveData = {
      ...data,
      coins: data.coins + coinsEarned,
      carriedDucks: nextCarried,
      collectionCounts: nextCollection,
      totalDocked: data.totalDocked + soldSpeciesList.length,
      bestDocked: Math.max(data.bestDocked, soldSpeciesList.length),
      totalDucksSold: data.totalDucksSold + soldSpeciesList.length,
      saleHistory: [saleRec, ...data.saleHistory].slice(0, 20),
    };

    const discovered = DUCK_SPECIES_ORDER.filter((s) => (nextCollection[s] ?? 0) > 0).length;
    if (discovered >= 5) {
      updated = this.unlockAchievement(updated, 'collector_5').updated;
    }

    SaveManager.save(updated);
    return {
      ok: true,
      soldCount: soldSpeciesList.length,
      coinsEarned,
      soldSpeciesList,
      updated,
    };
  }

  static recordWorldQuestCompletion(
    data: SaveData,
    mapId: MapId,
  ): {
    newlyCompleted: boolean;
    unlockedMap: MapId | null;
    rewardCoins: number;
    updated: SaveData;
  } {
    const def = WORLD_QUESTS[mapId];
    if (!def) return { newlyCompleted: false, unlockedMap: null, rewardCoins: 0, updated: data };

    const alreadyDone = data.completedQuests.includes(mapId);
    const nextCompleted = alreadyDone ? data.completedQuests : [...data.completedQuests, mapId];
    const nextGates = data.unlockedGates.includes(mapId)
      ? data.unlockedGates
      : [...data.unlockedGates, mapId];
    const nextMaps =
      def.unlocksMap && !data.unlockedMaps.includes(def.unlocksMap)
        ? [...data.unlockedMaps, def.unlocksMap]
        : data.unlockedMaps;

    let updated: SaveData = {
      ...data,
      coins: data.coins + (alreadyDone ? 0 : def.rewardCoins),
      completedQuests: nextCompleted,
      unlockedGates: nextGates,
      unlockedMaps: nextMaps,
      questProgress: {
        ...data.questProgress,
        [mapId]: { primary: def.targetPrimary, secondary: def.targetSecondary ?? 0 },
      },
    };
    if (nextMaps.length >= 3) {
      updated = this.unlockAchievement(updated, 'world_explorer').updated;
    }
    SaveManager.save(updated);
    return {
      newlyCompleted: !alreadyDone,
      unlockedMap: def.unlocksMap,
      rewardCoins: alreadyDone ? 0 : def.rewardCoins,
      updated,
    };
  }

  static checkMilestoneMapUnlocks(data: SaveData): { updated: SaveData; newlyUnlockedMaps: MapId[] } {
    const newlyUnlockedMaps: MapId[] = [];
    const nextMaps = [...data.unlockedMaps];

    for (const m of MAP_CATALOG) {
      if (nextMaps.includes(m.id)) continue;
      const req = m.unlockRequirement;
      const passScore = req.minHighScore !== undefined && data.highScore >= req.minHighScore;
      const passDocked = req.minTotalDocked !== undefined && data.totalDocked >= req.minTotalDocked;
      if (passScore || passDocked) {
        nextMaps.push(m.id);
        newlyUnlockedMaps.push(m.id);
      }
    }

    if (newlyUnlockedMaps.length === 0) return { updated: data, newlyUnlockedMaps };
    let updated: SaveData = { ...data, unlockedMaps: nextMaps };
    if (updated.unlockedMaps.length >= 3) {
      updated = this.unlockAchievement(updated, 'world_explorer').updated;
    }
    SaveManager.save(updated);
    return { updated, newlyUnlockedMaps };
  }

  static unlockMapWithCoins(data: SaveData, mapId: MapId): { ok: boolean; updated: SaveData } {
    if (data.unlockedMaps.includes(mapId)) {
      const updated = { ...data, selectedMap: mapId };
      SaveManager.save(updated);
      return { ok: true, updated };
    }
    const info = MAP_CATALOG.find((m) => m.id === mapId);
    if (!info || data.coins < info.unlockRequirement.coinUnlockCost) {
      return { ok: false, updated: data };
    }
    let updated: SaveData = {
      ...data,
      coins: data.coins - info.unlockRequirement.coinUnlockCost,
      unlockedMaps: [...data.unlockedMaps, mapId],
      selectedMap: mapId,
    };
    if (updated.unlockedMaps.length >= 3) {
      updated = this.unlockAchievement(updated, 'world_explorer').updated;
    }
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static getBoatUpgradeCost(id: BoatId, currentLevel: number): number {
    const base = BOAT_CATALOG.find((b) => b.id === id)?.cost ?? 120;
    return Math.round((100 + base * 0.45) * currentLevel);
  }

  static upgradeBoat(data: SaveData, id: BoatId): { ok: boolean; updated: SaveData } {
    if (!data.unlockedBoats.includes(id)) return { ok: false, updated: data };
    const lv = data.boatUpgrades[id] ?? 1;
    if (lv >= 3) return { ok: false, updated: data };
    const cost = this.getBoatUpgradeCost(id, lv);
    if (data.coins < cost) return { ok: false, updated: data };
    const updated: SaveData = {
      ...data,
      coins: data.coins - cost,
      boatUpgrades: { ...data.boatUpgrades, [id]: lv + 1 },
    };
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static buyOrEquipBoat(data: SaveData, id: BoatId): { ok: boolean; updated: SaveData } {
    const info = BOAT_CATALOG.find((b) => b.id === id);
    if (!info) return { ok: false, updated: data };
    if (data.unlockedBoats.includes(id)) {
      const updated = { ...data, equippedBoat: id };
      SaveManager.save(updated);
      return { ok: true, updated };
    }
    if (data.coins < info.cost) return { ok: false, updated: data };
    const updated: SaveData = {
      ...data,
      coins: data.coins - info.cost,
      unlockedBoats: [...data.unlockedBoats, id],
      equippedBoat: id,
    };
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static buyOrEquipNet(data: SaveData, id: NetId): { ok: boolean; updated: SaveData } {
    const info = NET_CATALOG.find((n) => n.id === id);
    if (!info) return { ok: false, updated: data };
    if (data.unlockedNets.includes(id)) {
      const updated = { ...data, equippedNet: id };
      SaveManager.save(updated);
      return { ok: true, updated };
    }
    if (data.coins < info.cost) return { ok: false, updated: data };
    const updated: SaveData = {
      ...data,
      coins: data.coins - info.cost,
      unlockedNets: [...data.unlockedNets, id],
      equippedNet: id,
    };
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static buyOrToggleCosmetic(data: SaveData, id: CosmeticId): { ok: boolean; updated: SaveData } {
    const info = LAKE_COSMETICS.find((c) => c.id === id);
    if (!info) return { ok: false, updated: data };
    if (data.unlockedCosmetics.includes(id)) {
      const active = data.enabledCosmetics.includes(id);
      const nextEnabled = active
        ? data.enabledCosmetics.filter((x) => x !== id)
        : [...data.enabledCosmetics, id];
      const updated = { ...data, enabledCosmetics: nextEnabled };
      SaveManager.save(updated);
      return { ok: true, updated };
    }
    if (data.coins < info.cost) return { ok: false, updated: data };
    const updated: SaveData = {
      ...data,
      coins: data.coins - info.cost,
      unlockedCosmetics: [...data.unlockedCosmetics, id],
      enabledCosmetics: [...data.enabledCosmetics, id],
    };
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static buyOrEquipTrail(data: SaveData, id: TrailId): { ok: boolean; updated: SaveData } {
    const info = TRAIL_CATALOG.find((t) => t.id === id);
    if (!info) return { ok: false, updated: data };
    if (data.unlockedTrails.includes(id)) {
      const updated = { ...data, equippedTrail: id };
      SaveManager.save(updated);
      return { ok: true, updated };
    }
    if (data.coins < info.cost) return { ok: false, updated: data };
    const updated: SaveData = {
      ...data,
      coins: data.coins - info.cost,
      unlockedTrails: [...data.unlockedTrails, id],
      equippedTrail: id,
    };
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static buyOrEquipFlag(data: SaveData, id: FlagId): { ok: boolean; updated: SaveData } {
    const info = FLAG_CATALOG.find((f) => f.id === id);
    if (!info) return { ok: false, updated: data };
    if (data.unlockedFlags.includes(id)) {
      const updated = { ...data, equippedFlag: id };
      SaveManager.save(updated);
      return { ok: true, updated };
    }
    if (data.coins < info.cost) return { ok: false, updated: data };
    const updated: SaveData = {
      ...data,
      coins: data.coins - info.cost,
      unlockedFlags: [...data.unlockedFlags, id],
      equippedFlag: id,
    };
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static buyOrEquipFrame(data: SaveData, id: AvatarFrameId): { ok: boolean; updated: SaveData } {
    const info = FRAME_CATALOG.find((f) => f.id === id);
    if (!info) return { ok: false, updated: data };
    if (data.unlockedFrames.includes(id)) {
      const updated = { ...data, avatarFrame: id };
      SaveManager.save(updated);
      return { ok: true, updated };
    }
    if (data.coins < info.cost) return { ok: false, updated: data };
    const updated: SaveData = {
      ...data,
      coins: data.coins - info.cost,
      unlockedFrames: [...data.unlockedFrames, id],
      avatarFrame: id,
    };
    SaveManager.save(updated);
    return { ok: true, updated };
  }

  static recordRun(
    data: SaveData,
    result: RunResult,
    todayKey: string,
  ): {
    updated: SaveData;
    isNewRecord: boolean;
    newlyUnlockedAchievements: AchievementId[];
    newlyUnlockedMaps: MapId[];
  } {
    const isNewRecord = result.totalScore > 0 && result.totalScore > data.highScore;
    const nextCounts = { ...data.collectionCounts };
    for (const [k, v] of Object.entries(result.speciesBreakdown)) {
      const id = k as DuckSpeciesId;
      if (v) nextCounts[id] = (nextCounts[id] ?? 0) + v;
    }

    const entry: LeaderboardEntry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      score: result.totalScore,
      docked: result.dockedCount,
      dropped: result.droppedCount,
      mode: result.mode,
      mapId: result.mapId,
      date: new Date().toLocaleDateString('vi-VN'),
    };

    const nextBoard = [...data.leaderboard, entry].sort((a, b) => b.score - a.score).slice(0, 12);
    const prevMapBest = data.mapBestScores[result.mapId] ?? 0;

    let updated: SaveData = {
      ...data,
      coins: data.coins + result.coinsEarned,
      highScore: Math.max(data.highScore, result.totalScore),
      bestDocked: Math.max(data.bestDocked, result.dockedCount),
      totalDocked: data.totalDocked + result.dockedCount,
      totalRuns: data.totalRuns + 1,
      mapBestScores: {
        ...data.mapBestScores,
        [result.mapId]: Math.max(prevMapBest, result.totalScore),
      },
      completedDailyDate:
        result.mode === 'daily_challenge' && result.missionSuccess
          ? todayKey
          : data.completedDailyDate,
      collectionCounts: nextCounts,
      leaderboard: nextBoard,
    };

    const newlyUnlockedAchievements: AchievementId[] = [];
    const checkAch = (cond: boolean, id: AchievementId) => {
      if (!cond) return;
      const res = this.unlockAchievement(updated, id);
      if (res.newlyUnlocked) {
        updated = res.updated;
        newlyUnlockedAchievements.push(id);
      }
    };

    const discovered = DUCK_SPECIES_ORDER.filter((s) => (nextCounts[s] ?? 0) > 0).length;
    checkAch(result.dockedCount >= 15, 'big_haul');
    checkAch(result.dockedCount >= 6 && result.droppedCount === 0, 'safe_sailor');
    checkAch(discovered >= 5, 'collector_5');

    const mapCheck = this.checkMilestoneMapUnlocks(updated);
    updated = mapCheck.updated;

    SaveManager.save(updated);
    return {
      updated,
      isNewRecord,
      newlyUnlockedAchievements,
      newlyUnlockedMaps: mapCheck.newlyUnlockedMaps,
    };
  }
}

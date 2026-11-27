import {
  ACHIEVEMENTS,
  AchievementId,
  BOAT_CATALOG,
  BoatId,
  CosmeticId,
  DUCK_SPECIES_ORDER,
  DuckSpeciesId,
  LAKE_COSMETICS,
  LeaderboardEntry,
  MAP_CATALOG,
  MapId,
  NET_CATALOG,
  NetId,
  RunResult,
  SaveData,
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

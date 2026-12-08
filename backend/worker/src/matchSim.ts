import { applyItemEffect, ActiveItemEffect, findFairTarget, ItemPlayerState, rollServerItem } from './items';
import {
  CIRCUIT_PRESETS,
  CircuitStageRule,
  DUCK_RULES,
  MULTIPLAYER_BOAT_STATS,
  MULTIPLAYER_NET_STATS,
  ValidMapId,
} from './sharedCatalog';
import { ItemKind, MultiplayerMode } from './types';

export const LAKE_PLAY_RADIUS = 112;
export const MODE_A_DURATION_MS = 120_000;
export const MODE_B_DURATION_MS = 240_000;
export const MODE_B_POST_FINISH_GRACE_MS = 30_000;

export function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ServerDuck {
  id: number;
  species: string;
  rarity: 'common' | 'special' | 'rare';
  points: number;
  stageIndex: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  caught: boolean;
}

export interface MatchPlayerRuntime extends ItemPlayerState {
  username: string;
  displayName: string;
  avatarId: string;
  avatarFrame: string;
  boatId: string;
  netId: string;
  trailId: string;
  flagId: string;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  braking: boolean;
  connected: boolean;
  disconnectedAtMs: number | null;
  lastMoveAtMs: number;
  lastSwingAtMs: number;
  lastCatchAtMs: number;
  comboCount: number;
  rareDucks: number;
  itemsUsed: number;
  firstScoreAtMs: number;
  stageIndex: number;
  stageDucks: number;
  stageSpecialOrRare: number;
  visitedCheckpoints: number[];
  gateUnlocked: boolean;
  finished: boolean;
  finishTimeMs: number | null;
}

export interface MatchStandingRow {
  userId: string;
  username: string;
  displayName: string;
  avatarId: string;
  avatarFrame: string;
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
}

export interface MatchFinishSummary {
  matchId: string;
  mode: MultiplayerMode;
  mapId: string;
  seed: number;
  durationSec: number;
  winnerId: string | null;
  standings: MatchStandingRow[];
}

export class AuthoritativeMatchSim {
  public readonly matchId: string;
  public readonly mode: MultiplayerMode;
  public readonly mapId: ValidMapId;
  public readonly seed: number;
  public readonly startedAtMs: number;
  public readonly endsAtMs: number;
  public readonly stages: CircuitStageRule[];
  public readonly players = new Map<string, MatchPlayerRuntime>();
  public readonly ducks: ServerDuck[] = [];
  public readonly activeEffects: ActiveItemEffect[] = [];

  private rng: () => number;
  private nextDuckId = 1;
  private firstFinishAtMs: number | null = null;
  private lastTickMs: number;
  public ended = false;

  constructor(opts: {
    matchId: string;
    mode: MultiplayerMode;
    mapId: ValidMapId;
    seed: number;
    startedAtMs: number;
    roster: Array<{
      userId: string;
      username: string;
      displayName: string;
      avatarId: string;
      avatarFrame: string;
      boatId: string;
      netId: string;
      trailId: string;
      flagId: string;
    }>;
  }) {
    this.matchId = opts.matchId;
    this.mode = opts.mode;
    this.mapId = opts.mapId;
    this.seed = opts.seed >>> 0;
    this.startedAtMs = opts.startedAtMs;
    this.lastTickMs = opts.startedAtMs;
    this.rng = createMulberry32(this.seed);

    const useStormCircuit =
      opts.mapId === 'tropical_island' || opts.mapId === 'autumn_lake' || opts.mapId === 'stormy_ocean';
    this.stages =
      opts.mode === 'map_circuit'
        ? CIRCUIT_PRESETS[useStormCircuit ? 'storm_circuit' : 'classic_circuit']
        : [{ mapId: opts.mapId, targetDucks: 0, requireSpecialOrRare: 0, checkpoints: [], modifier: 'none' }];

    this.endsAtMs =
      opts.startedAtMs + (opts.mode === 'race_lake' ? MODE_A_DURATION_MS : MODE_B_DURATION_MS);

    const spawnOffsets = [-9, -3, 3, 9];
    opts.roster.forEach((r, idx) => {
      this.players.set(r.userId, {
        userId: r.userId,
        username: r.username,
        displayName: r.displayName,
        avatarId: r.avatarId,
        avatarFrame: r.avatarFrame,
        boatId: MULTIPLAYER_BOAT_STATS[r.boatId] ? r.boatId : 'classic',
        netId: MULTIPLAYER_NET_STATS[r.netId] ? r.netId : 'basic',
        trailId: r.trailId || 'none',
        flagId: r.flagId || 'none',
        x: spawnOffsets[idx % spawnOffsets.length],
        z: 17,
        yaw: 0,
        speed: 0,
        braking: false,
        connected: true,
        disconnectedAtMs: null,
        lastMoveAtMs: opts.startedAtMs,
        lastSwingAtMs: 0,
        lastCatchAtMs: 0,
        comboCount: 0,
        ducksCaught: 0,
        onboardDucks: 0,
        rareDucks: 0,
        score: 0,
        itemsUsed: 0,
        firstScoreAtMs: Number.MAX_SAFE_INTEGER,
        heldItem: null,
        lastItemUseAtMs: 0,
        immuneUntilMs: { blind_splash: 0, wave_rock: 0, duck_snatch: 0, net_jam: 0 },
        blindedUntilMs: 0,
        waveRockTelegraphUntilMs: 0,
        waveRockUntilMs: 0,
        netJammedUntilMs: 0,
        usingBackupNet: false,
        reclaimBuffUntilMs: 0,
        stageIndex: 0,
        stageDucks: 0,
        stageSpecialOrRare: 0,
        visitedCheckpoints: [],
        gateUnlocked: false,
        finished: false,
        finishTimeMs: null,
      });
    });

    if (opts.mode === 'race_lake') {
      this.spawnStageDucks(0, 36, 3);
    } else {
      for (let s = 0; s < this.stages.length; s++) {
        this.spawnStageDucks(s, 22, 2 + s);
      }
    }
  }

  private pickSpecies(forceRare: boolean): (typeof DUCK_RULES)[number] {
    if (forceRare) return DUCK_RULES[DUCK_RULES.length - 1];
    const total = DUCK_RULES.reduce((acc, r) => acc + r.weight, 0);
    let roll = this.rng() * total;
    for (const rule of DUCK_RULES) {
      roll -= rule.weight;
      if (roll <= 0) return rule;
    }
    return DUCK_RULES[0];
  }

  private spawnDuckAtStage(stageIndex: number, forceRare = false): ServerDuck {
    const rule = this.pickSpecies(forceRare);
    const r = 16 + this.rng() * (LAKE_PLAY_RADIUS - 28);
    const ang = this.rng() * Math.PI * 2;
    const x = Number((Math.cos(ang) * r).toFixed(2));
    const z = Number((Math.sin(ang) * r).toFixed(2));
    const yaw = Number((this.rng() * Math.PI * 2).toFixed(3));
    const duck: ServerDuck = {
      id: this.nextDuckId++,
      species: rule.id,
      rarity: rule.rarity,
      points: rule.points,
      stageIndex,
      x,
      z,
      yaw,
      speed: rule.baseSpeed,
      caught: false,
    };
    this.ducks.push(duck);
    return duck;
  }

  private spawnStageDucks(stageIndex: number, count: number, rareCount: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnDuckAtStage(stageIndex, i < rareCount);
    }
  }

  public step(nowMs: number): { finished: boolean; checkpointsHit: Array<{ userId: string; label: string }> } {
    const dt = Math.min(0.25, Math.max(0.01, (nowMs - this.lastTickMs) / 1000));
    this.lastTickMs = nowMs;

    // Move active swimming ducks deterministically
    for (const d of this.ducks) {
      if (d.caught) continue;
      d.yaw += (this.rng() - 0.5) * 0.45 * dt;
      d.x += -Math.sin(d.yaw) * d.speed * dt;
      d.z += -Math.cos(d.yaw) * d.speed * dt;
      const dist = Math.hypot(d.x, d.z);
      if (dist > LAKE_PLAY_RADIUS - 8) {
        d.yaw += Math.PI * 0.78;
        const scale = (LAKE_PLAY_RADIUS - 8.5) / dist;
        d.x *= scale;
        d.z *= scale;
      }
      d.x = Number(d.x.toFixed(2));
      d.z = Number(d.z.toFixed(2));
    }

    // Expire old active item effects
    for (let i = this.activeEffects.length - 1; i >= 0; i--) {
      if (this.activeEffects[i].expiresAtMs <= nowMs) {
        this.activeEffects.splice(i, 1);
      }
    }

    // Mode B checkpoint evaluation
    const checkpointsHit: Array<{ userId: string; label: string }> = [];
    if (this.mode === 'map_circuit') {
      for (const p of this.players.values()) {
        if (p.finished) continue;
        const stage = this.stages[p.stageIndex];
        if (!stage) continue;
        stage.checkpoints.forEach((cp, idx) => {
          if (p.visitedCheckpoints.includes(idx)) return;
          if (Math.hypot(p.x - cp.x, p.z - cp.z) <= cp.radius) {
            p.visitedCheckpoints.push(idx);
            p.score += 35;
            checkpointsHit.push({ userId: p.userId, label: cp.label });
            if (!p.heldItem) {
              p.heldItem = rollServerItem(this.rng());
            }
          }
        });
        this.refreshGateUnlock(p);
      }
    }

    const timeExpired = nowMs >= this.endsAtMs;
    const postFinishExpired =
      this.mode === 'map_circuit' &&
      this.firstFinishAtMs !== null &&
      nowMs - this.firstFinishAtMs >= MODE_B_POST_FINISH_GRACE_MS;
    const allFinished =
      this.mode === 'map_circuit' &&
      this.players.size > 0 &&
      Array.from(this.players.values()).every((p) => p.finished || !p.connected);

    if (timeExpired || postFinishExpired || allFinished) {
      this.ended = true;
      return { finished: true, checkpointsHit };
    }

    return { finished: false, checkpointsHit };
  }

  private refreshGateUnlock(p: MatchPlayerRuntime): void {
    const stage = this.stages[p.stageIndex];
    if (!stage) return;
    p.gateUnlocked =
      p.stageDucks >= stage.targetDucks &&
      p.stageSpecialOrRare >= stage.requireSpecialOrRare &&
      p.visitedCheckpoints.length >= stage.checkpoints.length;
  }

  public applyMove(
    userId: string,
    x: number,
    z: number,
    yaw: number,
    speed: number,
    braking: boolean,
    nowMs: number,
  ): boolean {
    const p = this.players.get(userId);
    if (!p || p.finished || !Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(yaw)) {
      return false;
    }

    const dtSec = Math.max(0.03, Math.min(0.6, (nowMs - p.lastMoveAtMs) / 1000));
    const stats = MULTIPLAYER_BOAT_STATS[p.boatId] ?? MULTIPLAYER_BOAT_STATS.classic;
    const speedBonus = p.reclaimBuffUntilMs > nowMs ? 1.15 : 1.0;
    const maxStep = stats.maxSpeed * speedBonus * dtSec * 1.45 + 1.8;

    const dx = x - p.x;
    const dz = z - p.z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxStep && dist > 0.001) {
      const ratio = maxStep / dist;
      p.x += dx * ratio;
      p.z += dz * ratio;
    } else {
      p.x = x;
      p.z = z;
    }

    const radial = Math.hypot(p.x, p.z);
    if (radial > LAKE_PLAY_RADIUS - 1.5) {
      const s = (LAKE_PLAY_RADIUS - 1.5) / radial;
      p.x *= s;
      p.z *= s;
    }

    p.x = Number(p.x.toFixed(2));
    p.z = Number(p.z.toFixed(2));
    p.yaw = Number(yaw.toFixed(3));
    p.speed = Math.max(-stats.maxSpeed, Math.min(stats.maxSpeed * 1.2, Number.isFinite(speed) ? speed : 0));
    p.braking = braking;
    p.lastMoveAtMs = nowMs;
    return true;
  }

  public switchToBackupNet(userId: string, nowMs: number): boolean {
    const p = this.players.get(userId);
    if (!p) return false;
    if (p.netJammedUntilMs > nowMs) {
      p.usingBackupNet = true;
      return true;
    }
    return false;
  }

  public handleSwing(
    userId: string,
    yaw: number,
    nowMs: number,
  ): {
    accepted: boolean;
    reason?: string;
    caughtDucks: Array<{ id: number; species: string; points: number; rare: boolean }>;
    awardedItem: ItemKind | null;
    respawnedDucks: ServerDuck[];
  } {
    const p = this.players.get(userId);
    if (!p || p.finished) {
      return { accepted: false, reason: 'PLAYER_INACTIVE', caughtDucks: [], awardedItem: null, respawnedDucks: [] };
    }

    const jammed = p.netJammedUntilMs > nowMs && !p.usingBackupNet;
    if (jammed) {
      return { accepted: false, reason: 'NET_JAMMED', caughtDucks: [], awardedItem: null, respawnedDucks: [] };
    }

    const net = p.usingBackupNet
      ? MULTIPLAYER_NET_STATS.basic
      : (MULTIPLAYER_NET_STATS[p.netId] ?? MULTIPLAYER_NET_STATS.basic);

    if (nowMs - p.lastSwingAtMs < net.cooldownMs - 40) {
      return { accepted: false, reason: 'SWING_COOLDOWN', caughtDucks: [], awardedItem: null, respawnedDucks: [] };
    }
    p.lastSwingAtMs = nowMs;
    if (Number.isFinite(yaw)) p.yaw = Number(yaw.toFixed(3));

    const scoopX = p.x - Math.sin(p.yaw) * net.catchReach;
    const scoopZ = p.z - Math.cos(p.yaw) * net.catchReach;

    const candidates = this.ducks
      .filter((d) => !d.caught && d.stageIndex === p.stageIndex)
      .map((d) => ({ d, dist: Math.hypot(d.x - scoopX, d.z - scoopZ) }))
      .filter((entry) => entry.dist <= net.catchRadius + 0.55)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, net.maxMultiCatch);

    if (candidates.length === 0) {
      return { accepted: true, caughtDucks: [], awardedItem: null, respawnedDucks: [] };
    }

    const caughtDucks: Array<{ id: number; species: string; points: number; rare: boolean }> = [];
    const respawnedDucks: ServerDuck[] = [];
    let awardedItem: ItemKind | null = null;

    for (const { d } of candidates) {
      d.caught = true;
      p.ducksCaught += 1;
      p.onboardDucks += 1;
      p.stageDucks += 1;
      if (d.rarity === 'rare') p.rareDucks += 1;
      if (d.rarity === 'rare' || d.rarity === 'special') p.stageSpecialOrRare += 1;

      const withinCombo = nowMs - p.lastCatchAtMs <= 4500;
      p.comboCount = withinCombo ? p.comboCount + 1 : 1;
      p.lastCatchAtMs = nowMs;
      const comboBonus = p.comboCount >= 3 ? Math.min(25, (p.comboCount - 2) * 5) : 0;
      const reclaimBonus = p.reclaimBuffUntilMs > nowMs ? 5 : 0;
      const totalPts = d.points + comboBonus + reclaimBonus;
      p.score += totalPts;
      if (p.firstScoreAtMs === Number.MAX_SAFE_INTEGER) {
        p.firstScoreAtMs = nowMs;
      }

      caughtDucks.push({
        id: d.id,
        species: d.species,
        points: totalPts,
        rare: d.rarity === 'rare',
      });

      if (p.ducksCaught % 4 === 0 && !p.heldItem) {
        p.heldItem = rollServerItem(this.rng());
        awardedItem = p.heldItem;
      }

      respawnedDucks.push(this.spawnDuckAtStage(p.stageIndex, d.rarity === 'rare' && this.rng() < 0.35));
    }

    if (this.mode === 'map_circuit') {
      this.refreshGateUnlock(p);
    }

    return { accepted: true, caughtDucks, awardedItem, respawnedDucks };
  }

  public tryEnterGate(
    userId: string,
    nowMs: number,
  ): {
    ok: boolean;
    reason?: string;
    newStageIndex?: number;
    newMapId?: ValidMapId;
    finishedMatch?: boolean;
  } {
    if (this.mode !== 'map_circuit') {
      return { ok: false, reason: 'WRONG_MODE' };
    }
    const p = this.players.get(userId);
    if (!p || p.finished) return { ok: false, reason: 'PLAYER_INACTIVE' };

    this.refreshGateUnlock(p);
    if (!p.gateUnlocked) {
      return { ok: false, reason: 'OBJECTIVE_INCOMPLETE' };
    }

    // Must be near north gate (x in [-12, 12], z <= -86)
    if (Math.abs(p.x) > 14 || p.z > -84) {
      return { ok: false, reason: 'TOO_FAR_FROM_GATE' };
    }

    p.score += 100;
    if (p.stageIndex + 1 >= this.stages.length) {
      p.finished = true;
      p.finishTimeMs = nowMs - this.startedAtMs;
      p.stageIndex = this.stages.length;
      if (this.firstFinishAtMs === null) {
        this.firstFinishAtMs = nowMs;
      }
      return { ok: true, finishedMatch: true };
    }

    p.stageIndex += 1;
    p.stageDucks = 0;
    p.stageSpecialOrRare = 0;
    p.visitedCheckpoints = [];
    p.gateUnlocked = false;
    p.x = 0;
    p.z = 80;
    p.yaw = 0;
    const nextStage = this.stages[p.stageIndex];
    return {
      ok: true,
      newStageIndex: p.stageIndex,
      newMapId: nextStage.mapId,
      finishedMatch: false,
    };
  }

  public useHeldItem(
    casterId: string,
    targetId: string | undefined,
    nowMs: number,
  ): {
    ok: boolean;
    reason?: string;
    effect?: ActiveItemEffect;
    droppedDuck?: boolean;
    snatchedDuck?: boolean;
    snatchedPoints?: number;
    spawnedDropDuck?: ServerDuck;
  } {
    const caster = this.players.get(casterId);
    if (!caster || !caster.heldItem) {
      return { ok: false, reason: 'NO_HELD_ITEM' };
    }
    const kind = caster.heldItem;
    const all = Array.from(this.players.values());
    const targetRes = findFairTarget(casterId, targetId, all, nowMs, kind);
    if (!targetRes.ok) {
      return { ok: false, reason: targetRes.reason };
    }

    const target = targetRes.target as MatchPlayerRuntime;
    const res = applyItemEffect(caster, target, kind, nowMs, target.braking, this.rng());
    if (!res.ok || !res.effect) {
      return { ok: false, reason: res.reason };
    }

    caster.itemsUsed += 1;
    this.activeEffects.push(res.effect);

    let spawnedDropDuck: ServerDuck | undefined;
    if (res.droppedDuck) {
      const rule = DUCK_RULES[0];
      spawnedDropDuck = {
        id: this.nextDuckId++,
        species: rule.id,
        rarity: rule.rarity,
        points: rule.points,
        stageIndex: target.stageIndex,
        x: Number((target.x + (this.rng() - 0.5) * 6).toFixed(2)),
        z: Number((target.z + (this.rng() - 0.5) * 6).toFixed(2)),
        yaw: 0,
        speed: rule.baseSpeed,
        caught: false,
      };
      this.ducks.push(spawnedDropDuck);
    }

    return {
      ok: true,
      effect: res.effect,
      droppedDuck: res.droppedDuck,
      snatchedDuck: res.snatchedDuck,
      snatchedPoints: res.snatchedPoints,
      spawnedDropDuck,
    };
  }

  public computeStandings(nowMs = Date.now()): MatchFinishSummary {
    const list = Array.from(this.players.values());

    if (this.mode === 'race_lake') {
      list.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.ducksCaught !== a.ducksCaught) return b.ducksCaught - a.ducksCaught;
        if (b.rareDucks !== a.rareDucks) return b.rareDucks - a.rareDucks;
        return a.firstScoreAtMs - b.firstScoreAtMs;
      });
    } else {
      list.sort((a, b) => {
        if (a.finished !== b.finished) return a.finished ? -1 : 1;
        if (a.finished && b.finished) {
          const ftA = a.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
          const ftB = b.finishTimeMs ?? Number.MAX_SAFE_INTEGER;
          if (ftA !== ftB) return ftA - ftB;
        }
        if (b.stageIndex !== a.stageIndex) return b.stageIndex - a.stageIndex;
        if (b.score !== a.score) return b.score - a.score;
        return b.ducksCaught - a.ducksCaught;
      });
    }

    const standings: MatchStandingRow[] = [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const prev = i > 0 ? list[i - 1] : null;
      const isSameAsPrev =
        prev !== null &&
        (this.mode === 'race_lake'
          ? prev.score === p.score && prev.ducksCaught === p.ducksCaught && prev.rareDucks === p.rareDucks
          : prev.finished === p.finished &&
            prev.finishTimeMs === p.finishTimeMs &&
            prev.stageIndex === p.stageIndex &&
            prev.score === p.score);

      const rank = isSameAsPrev ? standings[i - 1].rank : i + 1;
      if (isSameAsPrev) {
        standings[i - 1].isTie = true;
      }

      const rankCoins = rank === 1 ? 85 : rank === 2 ? 60 : rank === 3 ? 42 : 30;
      const rankXp = rank === 1 ? 105 : rank === 2 ? 75 : rank === 3 ? 55 : 40;
      const activityBonusCoins = Math.min(45, p.ducksCaught * 3);
      const activityBonusXp = Math.min(60, p.ducksCaught * 4);

      standings.push({
        userId: p.userId,
        username: p.username,
        displayName: p.displayName,
        avatarId: p.avatarId,
        avatarFrame: p.avatarFrame,
        rank,
        isTie: isSameAsPrev,
        score: p.score,
        ducksCaught: p.ducksCaught,
        rareDucks: p.rareDucks,
        mapsCleared: p.finished ? this.stages.length : p.stageIndex,
        itemsUsed: p.itemsUsed,
        coinsAwarded: rankCoins + activityBonusCoins,
        xpAwarded: rankXp + activityBonusXp,
        disconnected: !p.connected,
        finishTimeMs: p.finishTimeMs,
      });
    }

    const winner = standings.find((s) => s.rank === 1);
    return {
      matchId: this.matchId,
      mode: this.mode,
      mapId: this.mapId,
      seed: this.seed,
      durationSec: Math.max(1, Math.round((nowMs - this.startedAtMs) / 1000)),
      winnerId: winner && !winner.isTie ? winner.userId : winner?.userId ?? null,
      standings,
    };
  }
}

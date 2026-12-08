import { ITEM_DROP_RULES } from './sharedCatalog';
import { ItemKind } from './types';

const PROFANITY_RE = /\b(dm|vcl|dkm|dit|fuck|shit|bitch)\b/gi;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PHONE_RE = /(?:\+?\d[\d\s\-()]{7,}\d)/g;

export function sanitizeChatText(raw: string): string {
  return raw
    .trim()
    .slice(0, 140)
    .replace(EMAIL_RE, '[hidden]')
    .replace(PHONE_RE, '[hidden]')
    .replace(PROFANITY_RE, '***');
}

export interface ActiveItemEffect {
  kind: ItemKind;
  sourceUserId: string;
  targetUserId: string;
  telegraphUntilMs: number;
  expiresAtMs: number;
  reclaimUntilMs?: number;
}

export interface ItemPlayerState {
  userId: string;
  ducksCaught: number;
  onboardDucks: number;
  score: number;
  heldItem: ItemKind | null;
  lastItemUseAtMs: number;
  immuneUntilMs: Record<ItemKind, number>;
  blindedUntilMs: number;
  waveRockTelegraphUntilMs: number;
  waveRockUntilMs: number;
  netJammedUntilMs: number;
  usingBackupNet: boolean;
  reclaimBuffUntilMs: number;
}

export function rollServerItem(randFloat: number): ItemKind {
  const pct = Math.max(0, Math.min(99.999, randFloat * 100));
  let acc = 0;
  for (const rule of ITEM_DROP_RULES) {
    acc += rule.probabilityPct;
    if (pct < acc) return rule.kind;
  }
  return ITEM_DROP_RULES[0].kind;
}

export function getRule(kind: ItemKind) {
  return ITEM_DROP_RULES.find((r) => r.kind === kind) ?? ITEM_DROP_RULES[0];
}

export function findFairTarget(
  casterId: string,
  requestedTargetId: string | undefined,
  players: ItemPlayerState[],
  nowMs: number,
  kind: ItemKind,
): { ok: true; target: ItemPlayerState } | { ok: false; reason: string } {
  const opponents = players.filter((p) => p.userId !== casterId);
  if (opponents.length === 0) return { ok: false, reason: 'NO_OPPONENT' };

  const sortedByScore = [...players].sort((a, b) => a.score - b.score);
  const lastPlaceId = sortedByScore[0]?.userId;

  const isTargetEligible = (p: ItemPlayerState): string | null => {
    if ((p.immuneUntilMs[kind] ?? 0) > nowMs) return 'TARGET_IMMUNE';
    // Protect trailing / last-place player from harsh disruptors
    if (
      players.length >= 3 &&
      p.userId === lastPlaceId &&
      (kind === 'duck_snatch' || kind === 'net_jam')
    ) {
      return 'TRAILING_SHIELD';
    }
    return null;
  };

  if (requestedTargetId && requestedTargetId !== casterId) {
    const chosen = opponents.find((p) => p.userId === requestedTargetId);
    if (!chosen) return { ok: false, reason: 'TARGET_NOT_FOUND' };
    const blockReason = isTargetEligible(chosen);
    if (blockReason) return { ok: false, reason: blockReason };
    return { ok: true, target: chosen };
  }

  // Auto-pick leading eligible opponent
  const byLead = [...opponents].sort((a, b) => b.score - a.score);
  for (const cand of byLead) {
    if (!isTargetEligible(cand)) return { ok: true, target: cand };
  }
  return { ok: false, reason: 'ALL_TARGETS_PROTECTED' };
}

export function applyItemEffect(
  caster: ItemPlayerState,
  target: ItemPlayerState,
  kind: ItemKind,
  nowMs: number,
  isTargetBraking: boolean,
  randFloat: number,
): {
  ok: boolean;
  reason?: string;
  effect?: ActiveItemEffect;
  droppedDuck?: boolean;
  snatchedDuck?: boolean;
  snatchedPoints?: number;
} {
  const rule = getRule(kind);
  if (caster.heldItem !== kind) {
    return { ok: false, reason: 'NO_HELD_ITEM' };
  }
  if (nowMs - caster.lastItemUseAtMs < rule.cooldownMs) {
    return { ok: false, reason: 'ITEM_COOLDOWN' };
  }

  caster.heldItem = null;
  caster.lastItemUseAtMs = nowMs;
  target.immuneUntilMs[kind] = nowMs + rule.immunityMs;

  if (kind === 'blind_splash') {
    target.blindedUntilMs = nowMs + rule.durationMs; // strictly <= 2000ms
    return {
      ok: true,
      effect: {
        kind,
        sourceUserId: caster.userId,
        targetUserId: target.userId,
        telegraphUntilMs: nowMs + rule.telegraphMs,
        expiresAtMs: target.blindedUntilMs,
      },
    };
  }

  if (kind === 'wave_rock') {
    target.waveRockTelegraphUntilMs = nowMs + rule.telegraphMs;
    target.waveRockUntilMs = nowMs + rule.telegraphMs + rule.durationMs;
    // Counterplay: braking/stabilizing drops spill risk from 40% to 10%, and at most 1 duck ever drops
    const dropChance = isTargetBraking ? 0.1 : 0.4;
    let droppedDuck = false;
    if (target.onboardDucks > 0 && randFloat < dropChance) {
      target.onboardDucks -= 1;
      droppedDuck = true;
    }
    return {
      ok: true,
      droppedDuck,
      effect: {
        kind,
        sourceUserId: caster.userId,
        targetUserId: target.userId,
        telegraphUntilMs: target.waveRockTelegraphUntilMs,
        expiresAtMs: target.waveRockUntilMs,
      },
    };
  }

  if (kind === 'duck_snatch') {
    let snatchedDuck = false;
    let snatchedPoints = 0;
    if (target.onboardDucks > 0) {
      target.onboardDucks -= 1;
      caster.onboardDucks += 1;
      caster.ducksCaught += 1;
      caster.score += 15;
      snatchedDuck = true;
      snatchedPoints = 15;
    } else {
      const stealPts = Math.min(15, target.score);
      target.score -= stealPts;
      caster.score += stealPts;
      snatchedPoints = stealPts;
    }
    // Fair counterplay: victim receives 6s speed & bonus-catch Reclaim Buff
    target.reclaimBuffUntilMs = nowMs + rule.durationMs;
    return {
      ok: true,
      snatchedDuck,
      snatchedPoints,
      effect: {
        kind,
        sourceUserId: caster.userId,
        targetUserId: target.userId,
        telegraphUntilMs: nowMs + rule.telegraphMs,
        expiresAtMs: target.reclaimBuffUntilMs,
        reclaimUntilMs: target.reclaimBuffUntilMs,
      },
    };
  }

  // net_jam: locks primary net briefly (3000ms), never deletes owned nets, and unlocks instant FREE backup net
  target.netJammedUntilMs = nowMs + rule.durationMs;
  target.usingBackupNet = false;
  return {
    ok: true,
    effect: {
      kind: 'net_jam',
      sourceUserId: caster.userId,
      targetUserId: target.userId,
      telegraphUntilMs: nowMs + rule.telegraphMs,
      expiresAtMs: target.netJammedUntilMs,
    },
  };
}

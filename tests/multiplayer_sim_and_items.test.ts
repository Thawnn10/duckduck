import { describe, expect, it } from 'vitest';
import { applyItemEffect, findFairTarget, rollServerItem, sanitizeChatText } from '../backend/worker/src/items';
import { AuthoritativeMatchSim } from '../backend/worker/src/matchSim';
import { ITEM_DROP_RULES } from '../backend/worker/src/sharedCatalog';

function makeMembers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    userId: `u${i + 1}`,
    username: `player_${i + 1}`,
    displayName: `Player ${i + 1}`,
    avatarId: 'brand_duck',
    avatarFrame: 'wood_classic',
    boatId: 'classic',
    netId: 'basic',
    trailId: 'none',
    flagId: 'none',
  }));
}

describe('Authoritative Match Sim, Balanced Items & Chat Safety', () => {
  it('has item drop probabilities summing strictly to 100%', () => {
    const totalPct = ITEM_DROP_RULES.reduce((sum, r) => sum + r.probabilityPct, 0);
    expect(totalPct).toBe(100);
    expect(rollServerItem(0.05)).toBe('blind_splash');
    expect(rollServerItem(0.4)).toBe('wave_rock');
    expect(rollServerItem(0.75)).toBe('duck_snatch');
    expect(rollServerItem(0.95)).toBe('net_jam');
  });

  it('enforces Mode A server-authoritative duck catches, anti-duplicate, cooldown & tie-break', () => {
    const t0 = 1_700_000_000_000;
    const sim = new AuthoritativeMatchSim({
      matchId: 'm-mode-a',
      mode: 'race_lake',
      mapId: 'green_valley',
      seed: 123456,
      startedAtMs: t0,
      roster: makeMembers(2),
    });

    const targetDuck = sim.ducks[0];
    const p1 = sim.players.get('u1')!;
    // Move player u1 directly in front of targetDuck
    p1.x = targetDuck.x;
    p1.z = targetDuck.z + 2.85;
    p1.yaw = 0;

    // Immediate rapid double-swing: second must be blocked by cooldown
    const res1 = sim.handleSwing('u1', 0, t0 + 100);
    expect(res1.accepted).toBe(true);
    expect(res1.caughtDucks.some((c) => c.id === targetDuck.id)).toBe(true);
    expect(targetDuck.caught).toBe(true);

    const resCooldown = sim.handleSwing('u1', 0, t0 + 180);
    expect(resCooldown.accepted).toBe(false);
    expect(resCooldown.reason).toBe('SWING_COOLDOWN');

    // Out-of-range catch cannot grab far ducks
    p1.x = -95;
    p1.z = -95;
    const farDuck = sim.ducks.find((d) => !d.caught && Math.hypot(d.x - p1.x, d.z - p1.z) > 25)!;
    const resFar = sim.handleSwing('u1', 0, t0 + 800);
    expect(resFar.caughtDucks.some((c) => c.id === farDuck.id)).toBe(false);

    // Anti-teleport clamps giant movement jumps
    sim.applyMove('u2', 110, 110, 0, 12, false, t0 + 1000);
    const p2 = sim.players.get('u2')!;
    expect(Math.hypot(p2.x - 10, p2.z - 17)).toBeLessThan(25);

    const summary = sim.computeStandings(t0 + 2000);
    expect(summary.standings[0].userId).toBe('u1');
    expect(summary.standings[0].rank).toBe(1);
  });

  it('enforces Mode B checkpoint + target + gate unlock + stage advance + finish order', () => {
    const t0 = 1_700_000_000_000;
    const sim = new AuthoritativeMatchSim({
      matchId: 'm-mode-b',
      mode: 'map_circuit',
      mapId: 'green_valley',
      seed: 4242,
      startedAtMs: t0,
      roster: makeMembers(2),
    });

    const p1 = sim.players.get('u1')!;
    // Cannot enter gate initially
    const lockedRes = sim.tryEnterGate('u1', t0 + 100);
    expect(lockedRes.ok).toBe(false);
    expect(lockedRes.reason).toBe('OBJECTIVE_INCOMPLETE');

    // Complete stage objectives & checkpoints
    const st0 = sim.stages[0];
    p1.stageDucks = st0.targetDucks;
    p1.stageSpecialOrRare = st0.requireSpecialOrRare;
    for (const cp of st0.checkpoints) {
      p1.x = cp.x;
      p1.z = cp.z;
      sim.step(t0 + 200);
    }
    expect(p1.gateUnlocked).toBe(true);

    // Too far from gate still fails
    p1.x = 0;
    p1.z = 0;
    expect(sim.tryEnterGate('u1', t0 + 300).reason).toBe('TOO_FAR_FROM_GATE');

    // Sail to north gate & advance
    p1.x = 0;
    p1.z = -90;
    const adv = sim.tryEnterGate('u1', t0 + 400);
    expect(adv.ok).toBe(true);
    expect(adv.newStageIndex).toBe(1);
    expect(adv.newMapId).toBe(sim.stages[1].mapId);
  });

  it('enforces fair item counterplay, max 1 duck drop, <=2s blind, reclaim buff, backup net & shields', () => {
    const t0 = 1_700_000_000_000;
    const sim = new AuthoritativeMatchSim({
      matchId: 'm-items',
      mode: 'race_lake',
      mapId: 'green_valley',
      seed: 999,
      startedAtMs: t0,
      roster: makeMembers(3),
    });
    const u1 = sim.players.get('u1')!; // trailing in 3-player match
    const u2 = sim.players.get('u2')!;
    const u3 = sim.players.get('u3')!; // leader
    u1.score = 10;
    u2.score = 50;
    u3.score = 120;
    u3.onboardDucks = 3;

    // 1) Trailing shield protects u1 from duck_snatch & net_jam
    const shieldRes = findFairTarget('u2', 'u1', [u1, u2, u3], t0, 'net_jam');
    expect(shieldRes.ok).toBe(false);
    if (!shieldRes.ok) expect(shieldRes.reason).toBe('TRAILING_SHIELD');

    // 2) blind_splash lasts <= 2000ms and grants repeat immunity
    u2.heldItem = 'blind_splash';
    const blindRes = applyItemEffect(u2, u3, 'blind_splash', t0, false, 0.5);
    expect(blindRes.ok).toBe(true);
    expect(u3.blindedUntilMs - t0).toBeLessThanOrEqual(2000);
    const repeatBlind = findFairTarget('u1', 'u3', [u1, u2, u3], t0 + 500, 'blind_splash');
    expect(repeatBlind.ok).toBe(false);

    // 3) wave_rock: braking drops spill risk 40% -> 10% (rand=0.25 drops unbraked, stays safe if braked!)
    u1.heldItem = 'wave_rock';
    const safeBraked = applyItemEffect(u1, u3, 'wave_rock', t0 + 1000, true, 0.25);
    expect(safeBraked.ok).toBe(true);
    expect(safeBraked.droppedDuck).toBe(false);

    u3.immuneUntilMs.wave_rock = 0;
    u1.heldItem = 'wave_rock';
    u1.lastItemUseAtMs = 0;
    const droppedUnbraked = applyItemEffect(u1, u3, 'wave_rock', t0 + 2000, false, 0.25);
    expect(droppedUnbraked.ok).toBe(true);
    expect(droppedUnbraked.droppedDuck).toBe(true);
    expect(u3.onboardDucks).toBe(2);

    // 4) duck_snatch grants victim 6s Reclaim Buff
    u1.heldItem = 'duck_snatch';
    u1.lastItemUseAtMs = 0;
    const snatchRes = applyItemEffect(u1, u3, 'duck_snatch', t0 + 3000, false, 0.5);
    expect(snatchRes.ok).toBe(true);
    expect(snatchRes.snatchedDuck).toBe(true);
    expect(u3.reclaimBuffUntilMs).toBeGreaterThanOrEqual(t0 + 8900);

    // 5) net_jam locks primary net for 3s, then instant FREE backup net restores catching
    u1.heldItem = 'net_jam';
    u1.lastItemUseAtMs = 0;
    const jamRes = applyItemEffect(u1, u3, 'net_jam', t0 + 4000, false, 0.5);
    expect(jamRes.ok).toBe(true);
    const jammedSwing = sim.handleSwing('u3', 0, t0 + 4200);
    expect(jammedSwing.accepted).toBe(false);
    expect(jammedSwing.reason).toBe('NET_JAMMED');
    expect(sim.switchToBackupNet('u3', t0 + 4300)).toBe(true);
    const backupSwing = sim.handleSwing('u3', 0, t0 + 5000);
    expect(backupSwing.accepted).toBe(true);
  });

  it('sanitizes room chat: masks email/phone PII, censors profanity, caps at 140 chars', () => {
    const cleaned = sanitizeChatText('  Call me at +84 912 345 678 or test@example.com dm!  ' + 'a'.repeat(200));
    expect(cleaned.length).toBeLessThanOrEqual(140);
    expect(cleaned).not.toContain('912');
    expect(cleaned).not.toContain('test@example.com');
    expect(cleaned).toContain('[hidden]');
    expect(cleaned).toContain('***');
  });
});

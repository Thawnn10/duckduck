import { describe, expect, it } from 'vitest';
import { getDailyMissionsForUtcDate } from '../backend/worker/src/sharedCatalog';
import { createDefaultSave, SaveManager } from '../src/game/SaveManager';
import { buildCloudOnlySave, computeSaveMerge } from '../src/online/SaveSyncService';
import { OnlineProfile } from '../src/types/online';
import { validateEmailFormat, validateUsernameFormat } from '../src/ui/screens/AuthModal';

function makeProfile(overrides: Partial<OnlineProfile> = {}): OnlineProfile {
  return {
    id: 'user-cloud-1',
    username: 'duck_ace',
    display_name: 'Duck Ace',
    avatar_id: 'brand_duck',
    avatar_frame: 'aqua_pearl',
    avatar_url: null,
    level: 3,
    xp: 45,
    coins: 500,
    high_score: 420,
    best_docked: 12,
    matches_played: 5,
    matches_won: 2,
    ducks_caught_total: 48,
    unlocked_maps: ['green_valley', 'lotus_paradise'],
    unlocked_boats: ['classic', 'fishing'],
    unlocked_nets: ['basic', 'wide'],
    unlocked_cosmetics: [],
    unlocked_trails: ['none', 'aqua_foam'],
    unlocked_flags: ['none'],
    unlocked_frames: ['wood_classic', 'aqua_pearl'],
    boat_upgrades: { classic: 2 },
    equipped_boat: 'fishing',
    equipped_net: 'wide',
    equipped_trail: 'aqua_foam',
    equipped_flag: 'none',
    collection_counts: { classic: 20, royal: 1 },
    save_snapshot: { totalDocked: 14, totalRuns: 4, completedQuests: ['green_valley'], unlockedGates: ['green_valley'] },
    privacy_show_online: true,
    privacy_allow_invites: true,
    privacy_allow_chat: true,
    privacy_allow_voice: true,
    privacy_public_leaderboard: true,
    status_activity: 'menu',
    last_seen_at: '2026-12-07T00:00:00Z',
    ...overrides,
  };
}

describe('Auth validation, Save v3 migration, Save Merge & UTC Dailies', () => {
  it('validates email & username format rules strictly', () => {
    expect(validateEmailFormat('player@duck.vn')).toBe(true);
    expect(validateEmailFormat('bad-email')).toBe(false);
    expect(validateUsernameFormat('thawnnn_99')).toBe(true);
    expect(validateUsernameFormat('ab')).toBe(false);
    expect(validateUsernameFormat('bad space!')).toBe(false);
  });

  it('migrates legacy v1/v2 save blobs cleanly without throwing or losing fields', () => {
    const legacy = JSON.stringify({
      saveVersion: 1,
      coins: 333,
      highScore: 880,
      bestDocked: 16,
      unlockedMaps: ['green_valley', 'misty_forest'],
      settings: { language: 'en', qualityPreset: 'low' },
    });
    const mem = new Map<string, string>([['duck_catcher_3d_save_v1', legacy]]);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => mem.set(k, v),
      },
    });
    const parsed = SaveManager.load();
    expect(parsed.saveVersion).toBe(3);
    expect(parsed.coins).toBe(333);
    expect(parsed.highScore).toBe(880);
    expect(parsed.unlockedTrails).toEqual(['none']);
    expect(parsed.unlockedFlags).toEqual(['none']);
    expect(parsed.unlockedFrames).toEqual(['wood_classic']);
    expect(parsed.settings.reduceMotion).toBe(false);
    expect(parsed.settings.reduceFlash).toBe(false);
    expect(parsed.settings.qualityPreset).toBe('mobile_perf');
  });

  it('merges local and cloud progress monotonically without overwriting higher local scores', () => {
    const local = createDefaultSave();
    local.highScore = 950;
    local.coins = 780;
    local.totalRuns = 6;
    local.unlockedMaps = ['green_valley', 'frozen_lake'];
    local.unlockedBoats = ['classic', 'catamaran'];

    const cloud = makeProfile();
    const preview = computeSaveMerge(local, cloud);
    expect(preview.hasMeaningfulLocalDiff).toBe(true);
    expect(preview.mergedSave.highScore).toBe(950);
    expect(preview.mergedSave.coins).toBe(780);
    expect(preview.mergedSave.unlockedMaps).toEqual(
      expect.arrayContaining(['green_valley', 'frozen_lake', 'lotus_paradise']),
    );
    expect(preview.mergedSave.unlockedBoats).toEqual(
      expect.arrayContaining(['classic', 'catamaran', 'fishing']),
    );
    expect(preview.mergedSave.linkedUserId).toBe('user-cloud-1');

    const cloudOnly = buildCloudOnlySave(local, cloud);
    expect(cloudOnly.highScore).toBe(420);
    expect(cloudOnly.unlockedMaps).toEqual(['green_valley', 'lotus_paradise']);
  });

  it('selects deterministic 3 daily missions per UTC date and rotates across UTC days', () => {
    const day1A = getDailyMissionsForUtcDate('2026-12-07');
    const day1B = getDailyMissionsForUtcDate('2026-12-07');
    expect(day1A).toHaveLength(3);
    expect(day1A.map((m) => m.missionId)).toEqual(day1B.map((m) => m.missionId));
    expect(new Set(day1A.map((m) => m.missionId)).size).toBe(3);

    const nextDay = getDailyMissionsForUtcDate('2026-12-08');
    expect(nextDay).toHaveLength(3);
    expect(new Set(nextDay.map((m) => m.missionId)).size).toBe(3);
  });
});

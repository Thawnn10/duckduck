import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { ProgressionManager } from '../src/game/ProgressionManager';
import { createDefaultSave } from '../src/game/SaveManager';
import { FLAG_CATALOG, FRAME_CATALOG, TRAIL_CATALOG } from '../src/types/game';

const ROOT = path.resolve(__dirname, '..');

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

describe('Single-Player Invariants, RLS Coverage & Security Hygiene', () => {
  it('preserves duck sell atomic math, map/gear progression, and new cosmetic catalogs', () => {
    const save = createDefaultSave();
    save.coins = 1000;
    save.carriedDucks = ['classic', 'classic', 'royal'];

    const sellRes = ProgressionManager.sellCarriedDucks(save, { classic: 2, royal: 1 }, 'green_valley');
    expect(sellRes.ok).toBe(true);
    expect(sellRes.soldCount).toBe(3);
    expect(sellRes.coinsEarned).toBeGreaterThan(0);
    expect(sellRes.updated.carriedDucks).toEqual([]);

    const trail = TRAIL_CATALOG.find((t) => t.id === 'aqua_foam')!;
    const buyTrail = ProgressionManager.buyOrEquipTrail(sellRes.updated, trail.id);
    expect(buyTrail.ok).toBe(true);
    expect(buyTrail.updated.equippedTrail).toBe(trail.id);

    const flag = FLAG_CATALOG.find((f) => f.id === 'duck_pennant')!;
    const buyFlag = ProgressionManager.buyOrEquipFlag(buyTrail.updated, flag.id);
    expect(buyFlag.ok).toBe(true);
    expect(buyFlag.updated.equippedFlag).toBe(flag.id);

    const frame = FRAME_CATALOG.find((f) => f.id === 'aqua_pearl')!;
    const buyFrame = ProgressionManager.buyOrEquipFrame(buyFlag.updated, frame.id);
    expect(buyFrame.ok).toBe(true);
    expect(buyFrame.updated.avatarFrame).toBe(frame.id);
  });

  it('leaves DuckModel.ts and VoxelBuilder.ts completely untouched', () => {
    const diffOut = execSync('git status --porcelain -- src/game/models/DuckModel.ts src/game/utils/VoxelBuilder.ts', {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim();
    expect(diffOut).toBe('');
  });

  it('enables RLS on all 12 Supabase tables and enforces idempotent RPC persistence', () => {
    const sql1 = fs.readFileSync(path.join(ROOT, 'supabase/migrations/0001_initial_schema.sql'), 'utf8');
    const sql2 = fs.readFileSync(path.join(ROOT, 'supabase/migrations/0002_rpc_and_storage.sql'), 'utf8');

    const tables = [
      'profiles',
      'player_blocks',
      'friendships',
      'player_reports',
      'room_invites',
      'matches',
      'match_participants',
      'player_achievements',
      'daily_missions',
      'player_daily_progress',
      'player_daily_streaks',
      'leaderboard_entries',
    ];
    for (const tbl of tables) {
      expect(sql1).toContain(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`);
    }
    expect(sql1).toContain('CREATE POLICY');
    expect(sql2).toContain('record_match_result_idempotent');
    expect(sql2).toContain('idempotency_key');
    expect(sql2).toContain('ON CONFLICT');
  });

  it('never leaks service-role keys or server secrets in client src/ or .env.example', () => {
    const clientFiles = walkFiles(path.join(ROOT, 'src'));
    for (const file of clientFiles) {
      const content = fs.readFileSync(file, 'utf8');
      expect(content).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY|ROOM_TICKET_SECRET|service_role/);
    }

    const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
    expect(envExample).not.toContain('service_role');
    expect(envExample).toMatch(/YOUR_/);
  });
});

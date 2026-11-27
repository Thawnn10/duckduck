import { GameMode, MissionProgress } from '../types/game';

const DELIVERY_WAYPOINTS = [
  { x: -24, z: -4, label: 'A' },
  { x: 24, z: -12, label: 'B' },
];

export interface DailyConfig {
  dateKey: string;
  targetDucks: number;
  timeLimit: number;
  title: { vi: string; en: string };
}

export class MissionManager {
  public progress: MissionProgress = {
    mode: 'classic',
    targetDucks: 0,
    targetRare: 0,
    deliveriesDone: 0,
    deliveriesTarget: 0,
    activeDeliveryZone: null,
    completed: false,
  };

  public static getTodayKey(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  public static getDailyConfig(): DailyConfig {
    const dateKey = this.getTodayKey();
    const seed = dateKey.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const targetDucks = 8 + (seed % 5); // 8..12 ducks
    const timeLimit = 75 + (seed % 3) * 15; // 75..105s
    return {
      dateKey,
      targetDucks,
      timeLimit,
      title: {
        vi: `Nhiệm Vụ Ngày: Bắt ${targetDucks} Vịt & Cập Bến`,
        en: `Daily: Dock ${targetDucks} Ducks Safely`,
      },
    };
  }

  public initMission(mode: GameMode): { timerStart: number; countDown: boolean } {
    const daily = MissionManager.getDailyConfig();

    if (mode === 'time_attack') {
      this.progress = {
        mode,
        targetDucks: 10,
        targetRare: 0,
        deliveriesDone: 0,
        deliveriesTarget: 0,
        activeDeliveryZone: null,
        completed: false,
      };
      return { timerStart: 75, countDown: true };
    }

    if (mode === 'rare_hunt') {
      this.progress = {
        mode,
        targetDucks: 0,
        targetRare: 3,
        deliveriesDone: 0,
        deliveriesTarget: 0,
        activeDeliveryZone: null,
        completed: false,
      };
      return { timerStart: 105, countDown: true };
    }

    if (mode === 'storm_challenge') {
      this.progress = {
        mode,
        targetDucks: 8,
        targetRare: 0,
        deliveriesDone: 0,
        deliveriesTarget: 0,
        activeDeliveryZone: null,
        completed: false,
      };
      return { timerStart: 80, countDown: true };
    }

    if (mode === 'dock_delivery') {
      this.progress = {
        mode,
        targetDucks: 6,
        targetRare: 0,
        deliveriesDone: 0,
        deliveriesTarget: 2,
        activeDeliveryZone: DELIVERY_WAYPOINTS[0],
        completed: false,
      };
      return { timerStart: 0, countDown: false };
    }

    if (mode === 'daily_challenge') {
      this.progress = {
        mode,
        targetDucks: daily.targetDucks,
        targetRare: 0,
        deliveriesDone: 0,
        deliveriesTarget: 0,
        activeDeliveryZone: null,
        completed: false,
        dailyTitle: daily.title,
      };
      return { timerStart: daily.timeLimit, countDown: true };
    }

    // Classic mode
    this.progress = {
      mode: 'classic',
      targetDucks: 0,
      targetRare: 0,
      deliveriesDone: 0,
      deliveriesTarget: 0,
      activeDeliveryZone: null,
      completed: false,
    };
    return { timerStart: 0, countDown: false };
  }

  public updateProgress(onboardCount: number, rareCount: number): void {
    const p = this.progress;
    if (p.mode === 'time_attack' || p.mode === 'storm_challenge' || p.mode === 'daily_challenge') {
      p.completed = onboardCount >= p.targetDucks;
    } else if (p.mode === 'rare_hunt') {
      p.completed = rareCount >= p.targetRare;
    } else if (p.mode === 'dock_delivery') {
      p.completed = p.deliveriesDone >= p.deliveriesTarget && onboardCount >= p.targetDucks;
    } else {
      p.completed = onboardCount > 0;
    }
  }

  public isInsideDeliveryZone(x: number, z: number): boolean {
    const zc = this.progress.activeDeliveryZone;
    if (!zc) return false;
    return Math.hypot(x - zc.x, z - zc.z) <= 5.2;
  }

  public advanceDeliveryZone(onboardCount: number): boolean {
    const p = this.progress;
    if (p.mode !== 'dock_delivery' || !p.activeDeliveryZone || onboardCount < 2) return false;
    p.deliveriesDone += 1;
    if (p.deliveriesDone < p.deliveriesTarget) {
      p.activeDeliveryZone = DELIVERY_WAYPOINTS[p.deliveriesDone] ?? null;
    } else {
      p.activeDeliveryZone = null;
    }
    return true;
  }

  public evaluateSuccess(dockedCount: number, rareCount: number): boolean {
    const p = this.progress;
    if (p.mode === 'time_attack' || p.mode === 'storm_challenge' || p.mode === 'daily_challenge') {
      return dockedCount >= p.targetDucks;
    }
    if (p.mode === 'rare_hunt') {
      return rareCount >= p.targetRare;
    }
    if (p.mode === 'dock_delivery') {
      return p.deliveriesDone >= p.deliveriesTarget && dockedCount >= p.targetDucks;
    }
    return dockedCount > 0;
  }
}

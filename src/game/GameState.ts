import {
  AchievementId,
  ACHIEVEMENTS,
  GameMode,
  GamePhase,
  GameSettings,
  HUDState,
  MapId,
  NPCId,
  PerfMetrics,
  RunResult,
  SaveData,
  SeasonType,
  TimeOfDay,
  ToastEvent,
  ToastKind,
  WeatherType,
} from '../types/game';
import { ItemKind, MatchPlayerState, MultiplayerMode } from '../types/online';
import { STRINGS } from '../i18n/strings';
import { ProgressionManager } from './ProgressionManager';
import { SaveManager } from './SaveManager';

export type InteractionModal =
  | { type: 'npc'; npcId: NPCId }
  | { type: 'duck_market' }
  | { type: 'shop'; tab: 'boats' | 'nets' }
  | { type: 'dock_confirm' }
  | null;

export interface MultiplayerHUDState {
  active: boolean;
  mode: MultiplayerMode;
  selfUserId: string;
  stageIndex: number;
  totalStages: number;
  stageDucks: number;
  stageTargetDucks: number;
  gateUnlocked: boolean;
  heldItem: ItemKind | null;
  blindedRemainingMs: number;
  waveRockWarningMs: number;
  waveRockActiveMs: number;
  netJammedRemainingMs: number;
  usingBackupNet: boolean;
  reclaimBuffRemainingMs: number;
  players: MatchPlayerState[];
  remoteMinimap: Array<{ x: number; z: number; displayName: string }>;
}

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  hud: HUDState;
  mpHud: MultiplayerHUDState | null;
  perf: PerfMetrics;
  lastResult: RunResult | null;
  saveData: SaveData;
  toasts: ToastEvent[];
  interactionModal: InteractionModal;
}

export function createInitialPerf(): PerfMetrics {
  return {
    fps: 60,
    avgFps: 60,
    fps1Low: 60,
    frameMs: 16.6,
    physicsMs: 0.5,
    renderMs: 2.0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    activeObjects: 0,
    particleCount: 0,
    textures: 0,
    memoryMb: 0,
    effectiveQuality: 'high',
    resolutionScale: 1,
    rendererBackend: 'WebGL2',
  };
}

export function createInitialHUD(
  mode: GameMode = 'classic',
  mapId: MapId = 'green_valley',
  weather: WeatherType = 'sunny',
  timeOfDay: TimeOfDay = 'daytime',
  season: SeasonType = 'spring',
  maxCapacity = 8,
): HUDState {
  return {
    caughtCount: 0,
    maxCapacity,
    droppedCount: 0,
    currentRunScore: 0,
    rareCaughtCount: 0,
    comboCount: 0,
    stability: 100,
    stabilityLevel: 'safe',
    timerSeconds: mode === 'time_attack' ? 75 : 0,
    mode,
    mapId,
    weather,
    timeOfDay,
    season,
    canDock: false,
    duckInRange: false,
    netCooldownRatio: 0,
    playerX: 0,
    playerZ: 17,
    playerYaw: 0,
    dockX: 0,
    dockZ: 18.2,
    minimapDucks: [],
    mission: {
      mode,
      targetDucks: mode === 'time_attack' ? 10 : 0,
      targetRare: mode === 'rare_hunt' ? 3 : 0,
      deliveriesDone: 0,
      deliveriesTarget: mode === 'dock_delivery' ? 2 : 0,
      activeDeliveryZone: null,
      completed: false,
    },
    slippingWarning: false,
    cameraView: 'standard',
    nearbyInteractable: null,
    activeWorldQuest: null,
    minimapShops: [],
    minimapCheckpoints: [],
    minimapGates: [],
    transitionBanner: null,
  };
}

type Listener = (snapshot: GameSnapshot) => void;

export class GameStateStore {
  private saveData: SaveData = SaveManager.load();
  private phase: GamePhase = 'menu';
  private mode: GameMode = 'classic';
  private hud: HUDState = createInitialHUD(
    'classic',
    this.saveData.selectedMap,
    this.saveData.selectedWeather,
    this.saveData.selectedTime,
    this.saveData.selectedSeason,
  );
  private perf: PerfMetrics = createInitialPerf();
  private mpHud: MultiplayerHUDState | null = null;
  private lastResult: RunResult | null = null;
  private toasts: ToastEvent[] = [];
  private interactionModal: InteractionModal = null;
  private nextToastId = 1;
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  getSnapshot(): GameSnapshot {
    return {
      phase: this.phase,
      mode: this.mode,
      hud: this.hud,
      mpHud: this.mpHud,
      perf: this.perf,
      lastResult: this.lastResult,
      saveData: this.saveData,
      toasts: this.toasts,
      interactionModal: this.interactionModal,
    };
  }

  getInteractionModal(): InteractionModal {
    return this.interactionModal;
  }

  setInteractionModal(modal: InteractionModal): void {
    this.interactionModal = modal;
    this.emit();
  }

  getPhase(): GamePhase {
    return this.phase;
  }

  getMode(): GameMode {
    return this.mode;
  }

  getSaveData(): SaveData {
    return this.saveData;
  }

  getSettings(): GameSettings {
    return this.saveData.settings;
  }

  setPhase(phase: GamePhase): void {
    if (this.phase === phase) return;
    this.phase = phase;
    this.emit();
  }

  setMode(mode: GameMode): void {
    this.mode = mode;
    this.emit();
  }

  updateHUD(next: HUDState): void {
    this.hud = next;
    this.emit();
  }

  updateMultiplayerHUD(next: MultiplayerHUDState | null): void {
    this.mpHud = next;
    this.emit();
  }

  updatePerf(next: PerfMetrics): void {
    this.perf = next;
    this.emit();
  }

  setLastResult(result: RunResult | null): void {
    this.lastResult = result;
    this.emit();
  }

  setSaveData(data: SaveData): void {
    this.saveData = data;
    SaveManager.save(data);
    this.emit();
  }

  tryUnlockAchievement(id: AchievementId): boolean {
    const res = ProgressionManager.unlockAchievement(this.saveData, id);
    if (!res.newlyUnlocked) return false;
    this.saveData = res.updated;
    const lang = this.saveData.settings.language;
    const info = ACHIEVEMENTS[id];
    this.pushToast(
      'achievement',
      `${STRINGS[lang].achievementUnlocked} ${info.title[lang]}`,
      `+${info.rewardCoins} ${STRINGS[lang].coinsLabel}`,
    );
    return true;
  }

  updateSettings(patch: Partial<GameSettings>): void {
    const next: SaveData = {
      ...this.saveData,
      settings: {
        ...this.saveData.settings,
        ...patch,
      },
    };
    this.saveData = next;
    SaveManager.save(next);
    this.emit();
  }

  pushToast(kind: ToastKind, title: string, subtitle?: string): void {
    const id = this.nextToastId++;
    this.toasts = [...this.toasts.slice(-1), { id, kind, title, subtitle }];
    this.emit();
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.emit();
    }, 1450);
  }

  clearToasts(): void {
    if (this.toasts.length === 0) return;
    this.toasts = [];
    this.emit();
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const l of this.listeners) l(snap);
  }
}

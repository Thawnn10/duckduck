import * as THREE from 'three';
import {
  ACHIEVEMENTS,
  BoatId,
  CameraViewMode,
  CosmeticId,
  DUCK_CATALOG,
  DUCK_SPECIES_ORDER,
  DuckSpeciesId,
  FlagId,
  GameMode,
  GameSettings,
  MAP_CATALOG,
  MapId,
  NearbyInteractable,
  NetId,
  NPCId,
  QualityPreset,
  RunResult,
  SeasonType,
  TimeOfDay,
  TrailId,
  WeatherType,
} from '../types/game';
import { MatchPlayerState, MatchSnapshot, MultiplayerMode } from '../types/online';
import { RoomSocketClient } from '../online/RoomSocketClient';
import { STRINGS } from '../i18n/strings';
import { AudioManager } from './AudioManager';
import { BoatManager } from './BoatManager';
import { BoatPhysicsController } from './BoatPhysicsController';
import { CameraController } from './CameraController';
import { CatchMetrics, CatchSystem } from './CatchSystem';
import { DuckManager } from './DuckManager';
import { FloatingLabelManager } from './FloatingLabelManager';
import { GameScene } from './GameScene';
import { GateGuideSystem } from './GateGuideSystem';
import { createInitialHUD, GameStateStore } from './GameState';
import { GraphicsQualityManager, QualityProfile } from './GraphicsQualityManager';
import { DOCK_ZONE_CENTER, LakeEnvironment } from './LakeEnvironment';
import { LivingWorldManager } from './LivingWorldManager';
import { MissionManager } from './MissionManager';
import { MobileInputManager } from './MobileInputManager';
import { NetManager } from './NetManager';
import { NetPhysicsController } from './NetPhysicsController';
import { NPCManager } from './NPCManager';
import { ParticleSystem } from './ParticleSystem';
import { PerformanceManager } from './PerformanceManager';
import { ProgressionManager } from './ProgressionManager';
import { RemotePlayersManager } from './RemotePlayersManager';
import { SeasonManager } from './SeasonManager';
import { StabilitySystem } from './StabilitySystem';
import { TimeOfDayManager } from './TimeOfDayManager';
import { WeatherManager } from './WeatherManager';
import { WorldQuestManager } from './WorldQuestManager';
import { buildSculptedDuck } from './models/DuckModel';

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly store: GameStateStore;
  private readonly audio = new AudioManager();
  private readonly perfMgr = new PerformanceManager();
  private readonly qualityMgr: GraphicsQualityManager;
  private readonly inputMgr = new MobileInputManager();
  private readonly boatMgr = new BoatManager();
  private readonly netMgr = new NetManager();
  private readonly missionMgr = new MissionManager();
  private readonly weatherMgr = new WeatherManager();
  private readonly timeMgr = new TimeOfDayManager();
  private readonly seasonMgr = new SeasonManager();

  private readonly sceneCtrl: GameScene;
  private readonly lakeEnv: LakeEnvironment;
  private readonly boat: BoatPhysicsController;
  private readonly net: NetPhysicsController;
  private readonly ducks = new DuckManager();
  private readonly particles = new ParticleSystem();
  private readonly catchSys = new CatchSystem();
  private readonly stabilitySys = new StabilitySystem();
  private readonly cameraCtrl = new CameraController();
  private readonly npcMgr = new NPCManager();
  private readonly worldQuestMgr = new WorldQuestManager();
  private readonly livingWorld = new LivingWorldManager();
  private readonly floatingLabels = new FloatingLabelManager();
  private readonly gateGuide = new GateGuideSystem();
  private readonly remotePlayers: RemotePlayersManager;

  // Multiplayer runtime state
  private mpActive = false;
  private mpMode: MultiplayerMode = 'race_lake';
  private mpSelfUserId = '';
  private mpSocket: RoomSocketClient | null = null;
  private unsubMpSocket: (() => void) | null = null;
  private mpSnapshot: MatchSnapshot | null = null;
  private mpPlayers: MatchPlayerState[] = [];
  private mpServerOffsetMs = 0;
  private mpMoveSendTimer = 0;
  private mpSpeakingIds = new Set<string>();
  private mpTrailId: TrailId = 'none';
  private mpBackupNetActive = false;
  private gateUnlockChimePlayed = false;

  private rafId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;
  private perfSyncTimer = 0;
  private wakeTimer = 0;
  private overloadSplashTimer = 0;
  private runTimer = 0;
  private countDown = false;
  private droppedCount = 0;
  private wasInDockZone = false;
  private interactionPaused = false;
  private gateCooldown = 0;
  private gateLockedToastCooldown = 0;
  private transitionBanner: { active: boolean; title: string; subtitle: string } | null = null;
  private transitionTimer = 0;
  private disposed = false;

  private readonly wakeL = new THREE.Vector3();
  private readonly wakeR = new THREE.Vector3();
  private readonly bowTmp = new THREE.Vector3();
  private readonly zoneTmp = new THREE.Vector3();
  private readonly splashTmp = new THREE.Vector3();

  private metrics: CatchMetrics = {
    score: 0,
    rareCount: 0,
    comboCount: 0,
    caughtHistory: [],
  };

  constructor(container: HTMLElement, store: GameStateStore) {
    this.container = container;
    this.store = store;

    const save = store.getSaveData();
    this.qualityMgr = new GraphicsQualityManager(
      save.settings.qualityPreset,
      save.settings.dynamicResolution,
    );

    this.sceneCtrl = new GameScene(container);

    this.lakeEnv = new LakeEnvironment(save.selectedMap);
    this.sceneCtrl.scene.add(this.lakeEnv.group);
    this.sceneCtrl.scene.add(this.weatherMgr.group);
    this.sceneCtrl.scene.add(this.timeMgr.group);
    this.sceneCtrl.scene.add(this.seasonMgr.group);

    this.boat = new BoatPhysicsController(
      this.boatMgr,
      save.equippedBoat,
      save.boatUpgrades[save.equippedBoat] ?? 1,
    );
    this.boat.setFlag(save.equippedFlag);
    this.mpTrailId = save.equippedTrail;
    this.net = new NetPhysicsController(this.netMgr, save.equippedNet);
    this.remotePlayers = new RemotePlayersManager(this.boatMgr, this.netMgr);
    this.boat.getNetHandMount().add(this.net.pivot);
    this.sceneCtrl.scene.add(this.boat.group);

    this.sceneCtrl.scene.add(this.ducks.worldGroup);
    this.sceneCtrl.scene.add(this.particles.group);
    this.sceneCtrl.scene.add(this.npcMgr.group);
    this.sceneCtrl.scene.add(this.livingWorld.group);
    this.sceneCtrl.scene.add(this.floatingLabels.group);
    this.sceneCtrl.scene.add(this.gateGuide.group);
    this.sceneCtrl.scene.add(this.remotePlayers.group);

    this.applyQualityProfile(this.qualityMgr.getProfile());
    this.audio.setVolumes(
      save.settings.musicVolume,
      save.settings.sfxMuted ? 0 : save.settings.sfxVolume,
    );

    this.weatherMgr.setWeather(save.selectedWeather, true);
    this.timeMgr.setTime(save.selectedTime, true);
    this.seasonMgr.setSeason(save.selectedSeason);

    const mapInfo = this.getActiveMapInfo();
    this.bindLoadedMapSystems(mapInfo.id);
    this.ducks.setEnabledCosmetics(save.enabledCosmetics);
    this.ducks.spawnInitialFlock(this.lakeEnv, mapInfo.rareCount, mapInfo.duckSpeedMult, mapInfo.id);

    this.wireNetCallbacks();
    this.bindEvents();

    (window as unknown as { __DUCK_DEBUG__?: unknown }).__DUCK_DEBUG__ = {
      getPerf: () => this.store.getSnapshot().perf,
      setQualityPreset: (p: QualityPreset) =>
        this.applySettings({ qualityPreset: p, dynamicResolution: false }),
      loadMap: (id: MapId) => {
        const s = this.store.getSaveData();
        this.selectEnvironment(id, s.selectedWeather, s.selectedTime, s.selectedSeason);
      },
      setWeather: (w: WeatherType) => this.weatherMgr.setWeather(w, true),
      setTime: (t: TimeOfDay) => this.timeMgr.setTime(t, true),
      checkDuckVariants: () =>
        DUCK_SPECIES_ORDER.map((sp) => {
          const d = buildSculptedDuck(sp);
          let meshes = 0;
          d.root.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) meshes++;
          });
          return { species: sp, meshes };
        }),
    };

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private getActiveMapInfo() {
    const id = this.store.getSaveData().selectedMap;
    return MAP_CATALOG.find((m) => m.id === id) ?? MAP_CATALOG[0];
  }

  private applyQualityProfile(profile: QualityProfile): void {
    const dpr = this.qualityMgr.getTargetPixelRatio();
    this.sceneCtrl.applyQualityProfile(profile, dpr);
    this.sceneCtrl.scene.environmentIntensity = profile.envIntensity;
    this.lakeEnv.setWaterQuality(profile.waterQuality);
    this.particles.setPoolCaps(profile.maxDrops, profile.maxRipples);
    this.weatherMgr.setRainCap(profile.rainCount);
    this.seasonMgr.setCap(profile.seasonParticles);
    this.timeMgr.setFireflyCap(profile.fireflyCount);
    this.ducks.setLodDistance(profile.duckLodDist, profile.duckCullDist);
  }

  private wireNetCallbacks(): void {
    this.net.onScoopPeak = () => {
      if (this.store.getPhase() !== 'playing' || this.interactionPaused) return false;
      if (this.mpActive && this.mpSocket) {
        // Server-authoritative multiplayer swing: send yaw and let server confirm catches
        this.mpSocket.send({ type: 'swing_net', yaw: this.boat.yaw });
        return true;
      }
      const settings = this.store.getSettings();
      return this.catchSys.handleScoopPeak(
        this.elapsed,
        this.boat,
        this.net,
        this.ducks,
        this.particles,
        this.cameraCtrl,
        this.audio,
        this.inputMgr,
        this.store,
        this.metrics,
        settings.language,
        settings.hapticsEnabled,
        (species) => {
          this.syncCarriedDucksToSave();
          const qRes = this.worldQuestMgr.onDuckCaught(species);
          this.syncQuestProgress(qRes.progressChanged, qRes.questJustCompleted);
        },
      );
    };
    this.net.onMissSplash = (worldPos) => {
      this.catchSys.handleMiss(worldPos, this.particles, this.audio);
    };
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    this.sceneCtrl.renderer.domElement.addEventListener('pointerdown', this.onCanvasPointerDown);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const phase = this.store.getPhase();
    if (e.code === 'Escape') {
      if (this.store.getInteractionModal()) {
        this.closeInteractionModal();
        return;
      }
      if (phase === 'playing') this.pauseGame();
      else if (phase === 'paused') this.resumeGame();
      return;
    }
    if (phase !== 'playing' || this.interactionPaused) return;

    this.inputMgr.handleKeyDown(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerCatch();
    } else if (e.code === 'KeyE') {
      this.tryInteractOrDock();
    } else if (e.code === 'KeyC') {
      this.cycleCameraView();
    } else if (e.code === 'KeyQ' && this.mpActive) {
      this.useMultiplayerItem();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.inputMgr.handleKeyUp(e.code);
  };

  private onWindowBlur = (): void => {
    this.inputMgr.clearAll();
  };

  private onResize = (): void => {
    this.sceneCtrl.resize(this.container.clientWidth, this.container.clientHeight);
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.store.getPhase() === 'playing' && e.button === 0 && e.pointerType === 'mouse') {
      this.triggerCatch();
    }
  };

  public setVirtualJoystick(x: number, y: number): void {
    this.inputMgr.setJoystick(x, y);
  }

  public playUiSound(): void {
    this.audio.playUiClick();
  }

  public cycleCameraView(): void {
    const order: CameraViewMode[] = ['standard', 'tactical', 'cinematic'];
    const cur = this.store.getSettings().cameraView;
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this.audio.playUiClick();
    this.store.updateSettings({ cameraView: next });
  }

  public selectEnvironment(
    mapId: MapId,
    weather: WeatherType,
    time: TimeOfDay,
    season: SeasonType,
  ): void {
    const prev = this.store.getSaveData();
    const mapChanged = prev.selectedMap !== mapId;
    this.store.setSaveData({
      ...prev,
      selectedMap: mapId,
      selectedWeather: weather,
      selectedTime: time,
      selectedSeason: season,
    });
    this.weatherMgr.setWeather(weather);
    this.timeMgr.setTime(time);
    this.seasonMgr.setSeason(season);

    if (mapChanged) {
      this.lakeEnv.loadMap(mapId);
      this.bindLoadedMapSystems(mapId);
      const mapInfo = this.getActiveMapInfo();
      this.ducks.spawnInitialFlock(this.lakeEnv, mapInfo.rareCount, mapInfo.duckSpeedMult, mapId);
    }
  }

  private bindLoadedMapSystems(mapId: MapId): void {
    this.sceneCtrl.setMapAtmosphere(mapId);
    const sceneData = this.lakeEnv.getActiveMapScene();
    const save = this.store.getSaveData();
    if (!sceneData) return;
    this.npcMgr.spawnForMap(sceneData.npcMounts, sceneData.interactZones);
    this.floatingLabels.bindForMap(sceneData.npcMounts, save.settings.language);
    this.worldQuestMgr.loadMapQuest(mapId, save, sceneData.questCheckpoints);
    this.gateUnlockChimePlayed = this.worldQuestMgr.isGateUnlocked(save);
    this.lakeEnv.setForwardGateUnlocked(this.gateUnlockChimePlayed);
    this.livingWorld.bindMapEnvironment(
      sceneData.swayTargets,
      sceneData.lanternMats,
      sceneData.smokeOrigins,
      sceneData.flowerCenters,
    );
  }

  private syncCarriedDucksToSave(): void {
    const carried = this.ducks.getCarriedSpeciesList();
    const next = ProgressionManager.syncCarriedDucks(this.store.getSaveData(), carried);
    this.store.setSaveData(next);
  }

  private syncQuestProgress(progressChanged: boolean, questJustCompleted: boolean): void {
    const save = this.store.getSaveData();
    const mapId = save.selectedMap;
    const lang = save.settings.language;

    if (progressChanged || questJustCompleted) {
      let updated = {
        ...save,
        questProgress: {
          ...save.questProgress,
          [mapId]: {
            primary: this.worldQuestMgr.state.primary,
            secondary: this.worldQuestMgr.state.secondary,
          },
        },
      };
      if (questJustCompleted) {
        const comp = ProgressionManager.recordWorldQuestCompletion(updated, mapId);
        updated = comp.updated;
        if (comp.newlyCompleted) {
          this.audio.playCatchSuccess(3);
          this.store.pushToast(
            'achievement',
            STRINGS[lang].worldQuestRewardToast,
            comp.rewardCoins > 0 ? `+${comp.rewardCoins} ${STRINGS[lang].coinsLabel}` : undefined,
          );
          if (comp.unlockedMap) {
            const unlockedInfo = MAP_CATALOG.find((m) => m.id === comp.unlockedMap);
            if (unlockedInfo) {
              this.store.pushToast('bonus', STRINGS[lang].toastMapUnlocked, unlockedInfo.name[lang]);
            }
          }
        }
      }
      this.store.setSaveData(updated);
      this.lakeEnv.setForwardGateUnlocked(this.worldQuestMgr.isGateUnlocked(updated));
    } else {
      this.lakeEnv.setForwardGateUnlocked(this.worldQuestMgr.isGateUnlocked(save));
    }
  }

  public startNewGame(mode: GameMode): void {
    this.audio.unlock();
    this.audio.playUiClick();
    const save = this.store.getSaveData();
    this.store.setMode(mode);
    this.store.clearToasts();
    this.store.setLastResult(null);
    this.store.setInteractionModal(null);
    this.interactionPaused = false;
    this.gateCooldown = 0;
    this.transitionBanner = null;
    this.transitionTimer = 0;
    this.inputMgr.clearAll();

    // Storm challenge automatically spins up squall weather for authentic feel!
    if (mode === 'storm_challenge') {
      this.weatherMgr.setWeather('stormy');
    } else {
      this.weatherMgr.setWeather(save.selectedWeather);
    }
    this.timeMgr.setTime(save.selectedTime);
    this.seasonMgr.setSeason(save.selectedSeason);

    const mapInfo = this.getActiveMapInfo();
    this.bindLoadedMapSystems(mapInfo.id);
    this.boat.setBoat(save.equippedBoat, save.boatUpgrades[save.equippedBoat] ?? 1);
    this.boat.resetAtDock();
    this.net.setNet(save.equippedNet);
    this.ducks.spawnInitialFlock(
      this.lakeEnv,
      mode === 'rare_hunt' ? Math.max(4, mapInfo.rareCount) : mapInfo.rareCount,
      mapInfo.duckSpeedMult,
      mapInfo.id,
    );
    if (mode === 'classic' && save.carriedDucks.length > 0) {
      this.ducks.restoreCarriedDucks(save.carriedDucks, this.boat);
    }
    this.particles.clearAll();
    this.stabilitySys.reset();

    const missionInit = this.missionMgr.initMission(mode);
    this.runTimer = missionInit.timerStart;
    this.countDown = missionInit.countDown;
    this.droppedCount = 0;
    this.wasInDockZone = true;
    this.metrics = { score: 0, rareCount: 0, comboCount: 0, caughtHistory: [] };

    const framing = this.boat.getCameraFraming();
    this.cameraCtrl.snapToGameplay(this.boat.position, this.boat.yaw, framing.dist, framing.height);
    this.store.updateHUD(
      createInitialHUD(
        mode,
        save.selectedMap,
        this.weatherMgr.targetWeather,
        save.selectedTime,
        save.selectedSeason,
        this.boat.getCapacity(),
      ),
    );
    this.store.setPhase('playing');
  }

  public pauseGame(): void {
    if (this.store.getPhase() !== 'playing') return;
    this.audio.playUiClick();
    this.inputMgr.clearAll();
    this.store.setPhase('paused');
  }

  public resumeGame(): void {
    if (this.store.getPhase() !== 'paused') return;
    this.audio.playUiClick();
    this.store.setPhase('playing');
  }

  public returnToMenu(): void {
    this.audio.playUiClick();
    this.inputMgr.clearAll();
    this.store.clearToasts();
    this.store.setInteractionModal(null);
    this.interactionPaused = false;
    this.npcMgr.setTalking(null);
    this.cleanupMultiplayerMatch();
    const save = this.store.getSaveData();
    const mapInfo = this.getActiveMapInfo();
    this.weatherMgr.setWeather(save.selectedWeather);
    this.boat.resetAtDock();
    this.bindLoadedMapSystems(mapInfo.id);
    this.ducks.spawnInitialFlock(this.lakeEnv, mapInfo.rareCount, mapInfo.duckSpeedMult, mapInfo.id);
    this.particles.clearAll();
    this.stabilitySys.reset();
    this.store.setPhase('menu');
  }

  public setVoiceSpeakingIds(ids: string[]): void {
    this.mpSpeakingIds = new Set(ids);
  }

  public equipTrail(id: TrailId): void {
    this.mpTrailId = id;
  }

  public equipFlag(id: FlagId): void {
    this.boat.setFlag(id);
  }

  public useMultiplayerItem(): void {
    if (!this.mpActive || !this.mpSocket) return;
    this.mpSocket.send({ type: 'use_item' });
  }

  public switchToBackupNet(): void {
    if (!this.mpActive || !this.mpSocket) return;
    this.mpBackupNetActive = true;
    this.net.setNet('basic');
    this.mpSocket.send({ type: 'switch_backup_net' });
  }

  private cleanupMultiplayerMatch(): void {
    this.mpActive = false;
    this.unsubMpSocket?.();
    this.unsubMpSocket = null;
    this.mpSocket = null;
    this.mpSnapshot = null;
    this.mpPlayers = [];
    this.mpBackupNetActive = false;
    this.remotePlayers.clearAll();
    this.store.updateMultiplayerHUD(null);
  }

  public enterMultiplayerMatch(
    snapshot: MatchSnapshot,
    socket: RoomSocketClient,
    selfUserId: string,
  ): void {
    this.cleanupMultiplayerMatch();
    this.audio.unlock();
    this.store.clearToasts();
    this.store.setInteractionModal(null);
    this.interactionPaused = false;
    this.mpActive = true;
    this.mpMode = snapshot.mode;
    this.mpSelfUserId = selfUserId;
    this.mpSocket = socket;
    this.mpSnapshot = snapshot;
    this.mpPlayers = snapshot.players;
    this.mpServerOffsetMs = snapshot.serverNowMs - Date.now();
    this.mpMoveSendTimer = 0;
    this.mpBackupNetActive = false;

    const selfState = snapshot.players.find((p) => p.userId === selfUserId);
    const activeStage = snapshot.stages[selfState?.stageIndex ?? 0] ?? snapshot.stages[0];
    const targetMapId = activeStage?.mapId ?? snapshot.mapId;

    this.store.setMode('classic');
    this.selectEnvironment(targetMapId, MAP_CATALOG.find((m) => m.id === targetMapId)?.defaultWeather ?? 'sunny', 'daytime', 'spring');
    this.boat.setBoat(selfState?.boatId ?? 'classic', 1);
    this.boat.setFlag(selfState?.flagId ?? 'none');
    this.mpTrailId = selfState?.trailId ?? 'none';
    this.net.setNet(selfState?.netId ?? 'basic');
    this.boat.placeAtSpawn(selfState?.x ?? 0, selfState?.z ?? 17, selfState?.yaw ?? 0, true);
    this.particles.clearAll();
    this.stabilitySys.reset();

    const stageDucks = snapshot.ducks
      .filter((d) => d.stageIndex === (selfState?.stageIndex ?? 0))
      .map((d) => ({ id: d.id, species: d.species as DuckSpeciesId, x: d.x, z: d.z, yaw: d.yaw, speed: d.speed }));
    this.ducks.clearAll();
    this.ducks.syncServerDucks(stageDucks);

    this.unsubMpSocket = socket.subscribe((ev) => {
      if (!this.mpActive) return;
      const lang = this.store.getSettings().language;

      if (ev.type === 'state_delta') {
        this.mpServerOffsetMs = ev.serverNowMs - Date.now();
        if (this.mpSnapshot) this.mpSnapshot.endsAtMs = ev.endsAtMs;
        const mapById = new Map(this.mpPlayers.map((p) => [p.userId, p]));
        for (const deltaP of ev.players) {
          const uid = String(deltaP.userId);
          const prev = mapById.get(uid);
          if (prev) Object.assign(prev, deltaP);
        }
        const me = this.mpPlayers.find((p) => p.userId === this.mpSelfUserId);
        const myStage = me?.stageIndex ?? 0;
        const stageDucksNow = ev.ducks
          .filter((d) => d[4] === myStage)
          .map((d) => {
            const meta = this.mpSnapshot?.ducks.find((sd) => sd.id === d[0]);
            return {
              id: d[0],
              species: (meta?.species ?? 'classic') as DuckSpeciesId,
              x: d[1],
              z: d[2],
              yaw: d[3],
              speed: meta?.speed ?? 1.6,
            };
          });
        this.ducks.syncServerDucks(stageDucksNow);
        if (me) {
          this.lakeEnv.setForwardGateUnlocked(me.gateUnlocked);
          if (this.mpBackupNetActive && me.netJammedUntilMs <= ev.serverNowMs) {
            this.mpBackupNetActive = false;
            this.net.setNet(me.netId);
          }
        }
      } else if (ev.type === 'ducks_caught') {
        if (this.mpSnapshot) {
          const caughtIds = new Set(ev.caught.map((c) => c.id));
          this.mpSnapshot.ducks = [
            ...this.mpSnapshot.ducks.filter((d) => !caughtIds.has(d.id)),
            ...(ev.respawned as MatchSnapshot['ducks']),
          ];
        }
        if (ev.userId === this.mpSelfUserId) {
          for (const c of ev.caught) {
            this.ducks.catchServerDuckById(c.id, this.boat);
            this.store.pushToast(c.rare ? 'bonus' : 'catch', `+1 ${STRINGS[lang].toastCaught}`, `+${c.points}`);
          }
          this.audio.playCatchSuccess(ev.caught.length);
          if (ev.awardedItem) {
            this.store.pushToast('bonus', '🎲 +1 Item!', ev.awardedItem);
          }
        } else {
          this.remotePlayers.triggerSwing(ev.userId);
        }
      } else if (ev.type === 'player_swing') {
        this.remotePlayers.triggerSwing(ev.userId);
      } else if (ev.type === 'item_effect') {
        const eff = ev.effect;
        if (eff.targetUserId === this.mpSelfUserId) {
          if (eff.kind === 'wave_rock') {
            this.boat.triggerWaveRock(2.8);
            if (ev.droppedDuck) {
              this.ducks.dropOneOnboardDuck(this.boat, this.particles);
              this.store.pushToast('drop', STRINGS[lang].toastDropped);
            }
          } else if (eff.kind === 'duck_snatch') {
            this.store.pushToast('bonus', STRINGS[lang].reclaimBuffLabel);
          } else if (eff.kind === 'net_jam') {
            this.store.pushToast('drop', STRINGS[lang].backupNetBtn);
          }
        }
      } else if (ev.type === 'checkpoint_hit') {
        this.audio.playCatchSuccess(2);
        this.store.pushToast('bonus', STRINGS[lang].checkpointReachedToast, ev.label);
      } else if (ev.type === 'stage_advanced' && ev.userId === this.mpSelfUserId) {
        if (!ev.finishedMatch && ev.newMapId) {
          const nextMap = ev.newMapId as MapId;
          this.lakeEnv.loadMap(nextMap);
          this.bindLoadedMapSystems(nextMap);
          this.boat.placeAtSpawn(0, 80, 0, false);
          this.audio.playDockComplete();
          this.transitionBanner = {
            active: true,
            title: MAP_CATALOG.find((m) => m.id === nextMap)?.name[lang] ?? nextMap,
            subtitle: STRINGS[lang].transitionEntering,
          };
          this.transitionTimer = 2.4;
        }
      } else if (ev.type === 'match_result') {
        this.audio.playDockComplete();
        this.store.setPhase('result');
      }
    });

    const framing = this.boat.getCameraFraming();
    this.cameraCtrl.snapToGameplay(this.boat.position, this.boat.yaw, framing.dist, framing.height);
    this.store.setPhase('playing');
  }

  public setInteractionPaused(paused: boolean): void {
    this.interactionPaused = paused;
    if (paused) {
      this.inputMgr.clearAll();
    }
  }

  public openNPCInteraction(npcId: NPCId): void {
    if (this.store.getPhase() !== 'playing') return;
    this.audio.playUiClick();
    this.setInteractionPaused(true);
    this.npcMgr.setTalking(npcId);
    this.store.setInteractionModal({ type: 'npc', npcId });
  }

  public openDuckMarket(): void {
    this.audio.playUiClick();
    this.setInteractionPaused(true);
    this.npcMgr.setTalking('duck_trader');
    this.store.setInteractionModal({ type: 'duck_market' });
  }

  public openShopModal(tab: 'boats' | 'nets'): void {
    this.audio.playUiClick();
    this.setInteractionPaused(true);
    this.npcMgr.setTalking(tab === 'boats' ? 'boat_builder' : 'net_maker');
    this.store.setInteractionModal({ type: 'shop', tab });
  }

  public closeInteractionModal(): void {
    this.audio.playUiClick();
    this.store.setInteractionModal(null);
    this.npcMgr.setTalking(null);
    this.setInteractionPaused(false);
  }

  public sellDucks(selection: Partial<Record<DuckSpeciesId, number>>): number {
    this.syncCarriedDucksToSave();
    const save = this.store.getSaveData();
    const mapId = save.selectedMap;
    const lang = save.settings.language;

    const res = ProgressionManager.sellCarriedDucks(save, selection, mapId);
    if (!res.ok) return 0;

    this.ducks.removeSoldDucks(res.soldSpeciesList, this.boat, this.particles);
    this.store.setSaveData(res.updated);

    const qRes = this.worldQuestMgr.onDucksSold(res.soldCount);
    this.syncQuestProgress(qRes.progressChanged, qRes.questJustCompleted);

    this.audio.playCatchSuccess(3);
    this.npcMgr.triggerCelebrate('duck_trader');
    this.store.pushToast(
      'bonus',
      STRINGS[lang].tradeSuccessToast,
      `+${res.coinsEarned} ${STRINGS[lang].coinsLabel}`,
    );
    return res.coinsEarned;
  }

  public confirmDockReturnToMenu(): void {
    // Docking at Ben Thuyen preserves carried ducks & progress cleanly — never auto-sells ducks
    this.syncCarriedDucksToSave();
    this.returnToMenu();
  }

  public sailToConnectedMap(targetMapId: MapId, enteredFromSouth: boolean): void {
    const carried = this.ducks.getCarriedSpeciesList();
    const prevSave = this.store.getSaveData();
    const nextUnlocked = prevSave.unlockedMaps.includes(targetMapId)
      ? prevSave.unlockedMaps
      : [...prevSave.unlockedMaps, targetMapId];

    const updatedSave = {
      ...prevSave,
      selectedMap: targetMapId,
      unlockedMaps: nextUnlocked,
      carriedDucks: carried,
    };
    this.store.setSaveData(updatedSave);

    this.lakeEnv.loadMap(targetMapId);
    this.bindLoadedMapSystems(targetMapId);

    if (enteredFromSouth) {
      this.boat.placeAtSpawn(0, 82, 0, true);
    } else {
      this.boat.placeAtSpawn(0, -86, Math.PI, true);
    }

    const targetInfo = this.getActiveMapInfo();
    const mode = this.store.getMode();
    this.ducks.spawnInitialFlock(
      this.lakeEnv,
      mode === 'rare_hunt' ? Math.max(4, targetInfo.rareCount) : targetInfo.rareCount,
      targetInfo.duckSpeedMult,
      targetInfo.id,
    );
    if (carried.length > 0) {
      this.ducks.restoreCarriedDucks(carried, this.boat);
    }

    const framing = this.boat.getCameraFraming();
    this.cameraCtrl.snapToGameplay(this.boat.position, this.boat.yaw, framing.dist, framing.height);

    const lang = updatedSave.settings.language;
    this.gateCooldown = 2.8;
    this.transitionBanner = {
      active: true,
      title: targetInfo.name[lang],
      subtitle: STRINGS[lang].transitionEntering,
    };
    this.transitionTimer = 2.6;
    this.audio.playDockComplete();
  }

  public triggerCatch(): void {
    if (this.store.getPhase() !== 'playing' || this.interactionPaused) return;
    this.audio.unlock();
    if (this.net.trySwing()) {
      this.audio.playNetWhoosh();
    }
  }

  public tryInteractOrDock(): void {
    if (this.store.getPhase() !== 'playing' || this.interactionPaused) return;
    const lang = this.store.getSettings().language;
    const onboard = this.ducks.getOnboardCount();

    if (this.missionMgr.isInsideDeliveryZone(this.boat.position.x, this.boat.position.z)) {
      if (this.missionMgr.advanceDeliveryZone(onboard)) {
        this.audio.playCatchSuccess(3);
        this.metrics.score += 80;
        this.store.pushToast('bonus', STRINGS[lang].toastDeliveryDone, '+80');
        return;
      }
    }

    const npcId = this.npcMgr.findClosestInteractableNPC(this.boat.position);
    if (npcId) {
      this.openNPCInteraction(npcId);
      return;
    }

    if (this.mpActive && this.mpSocket) {
      const me = this.mpPlayers.find((p) => p.userId === this.mpSelfUserId);
      if (me?.gateUnlocked) {
        this.mpSocket.send({ type: 'enter_gate' });
        return;
      }
    }

    const gate = this.lakeEnv.getWaterwayGateTrigger(this.boat.position);
    if (gate) {
      if (gate.unlocked) {
        this.sailToConnectedMap(gate.targetMapId, gate.direction === 'forward');
      } else {
        this.store.pushToast('bonus', STRINGS[lang].gateLockedPrompt);
      }
      return;
    }

    if (this.lakeEnv.isInsideDockZone(this.boat.position)) {
      this.audio.playUiClick();
      this.setInteractionPaused(true);
      this.store.setInteractionModal({ type: 'dock_confirm' });
    }
  }

  public tryDockOrDeliver(): void {
    this.tryInteractOrDock();
  }

  private finishRun(dockedSafely: boolean): void {
    const mode = this.store.getMode();
    const mapInfo = this.getActiveMapInfo();
    const netInfo = this.net.getNetInfo();
    const settings = this.store.getSettings();
    const onboardDucks = this.ducks.getOnboardDucks();
    const dockedCount = dockedSafely ? onboardDucks.length : Math.floor(onboardDucks.length * 0.5);

    const breakdown: Partial<Record<DuckSpeciesId, number>> = {};
    let baseScore = 0;
    let rareBonus = 0;
    let coinsFromDucks = 0;
    let rareDocked = 0;

    for (let i = 0; i < dockedCount; i++) {
      const d = onboardDucks[i];
      const info = DUCK_CATALOG[d.species];
      breakdown[d.species] = (breakdown[d.species] ?? 0) + 1;
      baseScore += info.points;
      coinsFromDucks += info.coins;
      if (info.rarity === 'rare') {
        rareBonus += 45;
        rareDocked++;
      } else if (info.rarity === 'special') {
        rareBonus += 12;
      }
    }

    const dockSafeBonus = dockedSafely && dockedCount > 0 ? dockedCount * 6 + 20 : 0;
    const missionSuccess = this.missionMgr.evaluateSuccess(dockedCount, Math.max(rareDocked, this.metrics.rareCount));
    const missionBonus =
      missionSuccess && mode !== 'classic'
        ? mode === 'daily_challenge'
          ? 200
          : mode === 'storm_challenge'
          ? 180
          : 130
        : 0;

    const totalScore = Math.max(
      0,
      Math.round((baseScore + rareBonus + dockSafeBonus + missionBonus - this.droppedCount * 5) * mapInfo.coinMultiplier),
    );
    const rawCoins =
      (coinsFromDucks + Math.floor((dockSafeBonus + missionBonus) / 5)) *
      mapInfo.coinMultiplier *
      (1 + netInfo.coinBonusPct / 100);
    const coinsEarned = Math.max(dockedCount > 0 ? 8 : 0, Math.round(rawCoins));

    const stars: 1 | 2 | 3 =
      totalScore >= 360 || dockedCount >= 12 ? 3 : totalScore >= 150 || dockedCount >= 6 ? 2 : 1;

    const timeUsed = Math.round(this.runTimer);

    const draftResult: RunResult = {
      dockedCount,
      droppedCount: this.droppedCount,
      baseScore,
      rareBonus,
      dockSafeBonus,
      missionBonus,
      totalScore,
      coinsEarned,
      isNewRecord: false,
      stars,
      speciesBreakdown: breakdown,
      mode,
      mapId: mapInfo.id,
      timeUsed,
      missionSuccess,
      newlyUnlockedMaps: [],
    };

    const rec = ProgressionManager.recordRun(
      this.store.getSaveData(),
      draftResult,
      MissionManager.getTodayKey(),
    );
    draftResult.isNewRecord = rec.isNewRecord;
    draftResult.newlyUnlockedMaps = rec.newlyUnlockedMaps;

    this.store.setSaveData(rec.updated);
    this.store.setLastResult(draftResult);
    this.store.setPhase('result');
    this.audio.playDockComplete();
    this.inputMgr.triggerHaptic('dock', settings.hapticsEnabled);

    const lang = settings.language;
    for (const achId of rec.newlyUnlockedAchievements) {
      const ach = ACHIEVEMENTS[achId];
      this.store.pushToast(
        'achievement',
        `${STRINGS[lang].achievementUnlocked} ${ach.title[lang]}`,
        `+${ach.rewardCoins} ${STRINGS[lang].coinsLabel}`,
      );
    }
    for (const mapId of rec.newlyUnlockedMaps) {
      const m = MAP_CATALOG.find((x) => x.id === mapId);
      if (m) {
        this.store.pushToast('bonus', STRINGS[lang].toastMapUnlocked, m.name[lang]);
      }
    }
  }

  public applySettings(patch: Partial<GameSettings>): void {
    this.store.updateSettings(patch);
    const s = this.store.getSettings();
    this.audio.setVolumes(s.musicVolume, s.sfxMuted ? 0 : s.sfxVolume);
    if (patch.language !== undefined) {
      this.floatingLabels.setLanguage(s.language);
    }
    if (patch.qualityPreset !== undefined || patch.dynamicResolution !== undefined) {
      const profile = this.qualityMgr.setPreset(s.qualityPreset, s.dynamicResolution);
      this.applyQualityProfile(profile);
      this.perfSyncTimer = 0;
      this.store.updatePerf({
        ...this.store.getSnapshot().perf,
        effectiveQuality: this.qualityMgr.effectiveQuality,
        resolutionScale: Number(this.qualityMgr.resolutionScale.toFixed(2)),
      });
    }
  }

  public equipBoat(id: BoatId, upgradeLv: number): void {
    this.boat.setBoat(id, upgradeLv);
  }

  public equipNet(id: NetId): void {
    this.net.setNet(id);
  }

  public syncCosmetics(cosmetics: CosmeticId[]): void {
    this.ducks.setEnabledCosmetics(cosmetics);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const settings = this.store.getSettings();
    if (!this.perfMgr.shouldRenderFrame(now, settings.targetFps)) {
      return;
    }

    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    const phase = this.store.getPhase();
    const mapInfo = this.getActiveMapInfo();

    if (phase === 'paused' || phase === 'result') {
      this.elapsed += dt * 0.25;
      this.lakeEnv.update(this.elapsed, false, this.timeMgr, this.weatherMgr, null);
      this.livingWorld.update(dt * 0.25, this.elapsed, this.timeMgr, this.weatherMgr);
      this.sceneCtrl.render();
      return;
    }

    const physStart = performance.now();
    this.elapsed += dt;
    const isPlaying = phase === 'playing';
    const activePlay = isPlaying && !this.interactionPaused;
    const mode = this.store.getMode();

    if (this.transitionTimer > 0) {
      this.transitionTimer -= dt;
      if (this.transitionTimer <= 0) {
        this.transitionBanner = null;
      }
    }
    if (this.gateCooldown > 0) {
      this.gateCooldown -= dt;
    }
    if (this.gateLockedToastCooldown > 0) {
      this.gateLockedToastCooldown -= dt;
    }

    this.timeMgr.update(dt, this.elapsed);
    this.weatherMgr.update(
      dt,
      this.elapsed,
      this.boat.position.x,
      this.boat.position.z,
      this.particles,
      this.audio,
      activePlay,
    );
    this.seasonMgr.update(
      dt,
      this.elapsed,
      this.boat.position.x,
      this.boat.position.z,
      this.weatherMgr.windVector,
    );

    const input = activePlay ? this.inputMgr.readControlVector() : { throttle: 0, steer: 0 };
    const onboardCount = this.ducks.getOnboardCount();
    const serverNowEst = Date.now() + this.mpServerOffsetMs;
    const meState = this.mpActive ? this.mpPlayers.find((p) => p.userId === this.mpSelfUserId) : undefined;
    const reclaimMult = meState && meState.reclaimBuffUntilMs > serverNowEst ? 1.15 : 1.0;

    this.boat.update(
      dt,
      this.elapsed,
      input,
      settings.sensitivity,
      onboardCount,
      this.stabilitySys.stability,
      this.weatherMgr.waveAmplitude,
      this.weatherMgr.windVector,
      mapInfo.id,
      reclaimMult,
    );

    if (activePlay && this.mpActive && this.mpSocket) {
      this.mpMoveSendTimer -= dt;
      if (this.mpMoveSendTimer <= 0) {
        this.mpMoveSendTimer = 0.066; // ~15Hz telemetry
        this.mpSocket.send({
          type: 'move',
          x: Number(this.boat.position.x.toFixed(2)),
          z: Number(this.boat.position.z.toFixed(2)),
          yaw: Number(this.boat.yaw.toFixed(3)),
          speed: Number(this.boat.speed.toFixed(2)),
          braking: input.throttle < -0.1 || Math.abs(this.boat.speed) < 2.2,
        });
      }
    }

    if (activePlay) {
      const col = this.lakeEnv.resolveBoatCollision(this.boat.position, this.boat.getColliderRadius());
      if (col.hit) {
        const { hardImpact } = this.boat.handleCollision(col.normalX, col.normalZ, col.penetration, dt);
        this.boat.group.position.copy(this.boat.position);
        if (hardImpact) {
          this.cameraCtrl.addMicroShake(0.09);
        }
      }
    }

    if (activePlay && Math.abs(this.boat.speed) > 1.8) {
      this.audio.playPaddleRipple();
      this.wakeTimer -= dt;
      if (this.wakeTimer <= 0) {
        this.wakeTimer = 0.075;
        this.boat.getWakeOriginsWorld(this.wakeL, this.wakeR);
        this.particles.spawnWakeFoam(this.wakeL);
        this.particles.spawnWakeFoam(this.wakeR);
        if (this.mpTrailId !== 'none') {
          this.particles.spawnCosmeticTrail(this.wakeL, this.mpTrailId);
        }
      }
    }

    if (activePlay && this.stabilitySys.stability < 36 && onboardCount >= 4) {
      this.overloadSplashTimer -= dt;
      if (this.overloadSplashTimer <= 0) {
        this.overloadSplashTimer = 0.36;
        this.particles.spawnWaterSplash(this.boat.getGunwaleSplashWorld(this.splashTmp), 5);
      }
    }

    this.net.update(dt, this.elapsed);
    this.boat.applyCaptainNetPose(
      this.net.captainTwist,
      this.net.captainArmPitch,
      this.net.captainArmYaw,
    );

    const netInfo = this.net.getNetInfo();
    const catchZone = this.net.getCatchZoneWorld(this.boat.group, this.zoneTmp);
    const { inRange } = this.ducks.update(
      dt,
      this.elapsed,
      this.boat,
      this.lakeEnv,
      this.particles,
      catchZone,
      netInfo.catchRadius,
      netInfo.evasiveGrace,
      activePlay,
      this.stabilitySys.stability,
      this.weatherMgr.waveAmplitude,
      this.weatherMgr.windVector,
    );
    if (!this.mpActive) {
      this.ducks.maintainFlockPopulation(
        this.lakeEnv,
        mode === 'rare_hunt' ? Math.max(4, mapInfo.rareCount) : mapInfo.rareCount,
        mapInfo.duckSpeedMult,
        mapInfo.id,
      );
    } else if (this.mpSnapshot) {
      this.remotePlayers.syncPlayers(
        this.mpPlayers,
        this.mpSelfUserId,
        meState?.stageIndex ?? 0,
        this.mpSpeakingIds,
      );
      this.remotePlayers.update(dt, this.elapsed, this.weatherMgr.waveAmplitude);
    }

    this.npcMgr.update(dt, this.elapsed, this.boat.position);
    this.floatingLabels.update(this.elapsed, this.boat.position, settings.reduceMotion);
    this.livingWorld.update(dt, this.elapsed, this.timeMgr, this.weatherMgr);

    // 3D Gate & Checkpoint Compass Guide for both Single-Player and Multiplayer Mode B
    const activeScene = this.lakeEnv.getActiveMapScene();
    const forwardGate = activeScene?.forwardGate;
    let guideTarget: { x: number; z: number; isGate: boolean } | null = null;
    if (this.mpActive && this.mpMode === 'map_circuit' && this.mpSnapshot && meState) {
      const stg = this.mpSnapshot.stages[meState.stageIndex];
      if (meState.gateUnlocked && forwardGate) {
        guideTarget = { x: forwardGate.x, z: forwardGate.z, isGate: true };
      } else if (stg) {
        const nextCp = stg.checkpoints.find((_c, idx) => !meState.visitedCheckpoints.includes(idx));
        if (nextCp) guideTarget = { x: nextCp.x, z: nextCp.z, isGate: false };
      }
      this.gateGuide.update(
        this.elapsed,
        this.boat.position,
        guideTarget,
        forwardGate ? { x: forwardGate.x, z: forwardGate.z, unlocked: meState.gateUnlocked } : null,
        settings.reduceMotion,
      );
    } else if (!this.mpActive) {
      const save = this.store.getSaveData();
      const gateUnlocked = this.worldQuestMgr.isGateUnlocked(save);
      if (gateUnlocked && forwardGate) {
        guideTarget = { x: forwardGate.x, z: forwardGate.z, isGate: true };
        if (!this.gateUnlockChimePlayed) {
          this.gateUnlockChimePlayed = true;
          this.audio.playCatchSuccess(3);
        }
      } else {
        const nextCp = this.worldQuestMgr.getActiveCheckpoints().find((cp) => !cp.visited);
        if (nextCp) guideTarget = { x: nextCp.x, z: nextCp.z, isGate: false };
        else if (this.missionMgr.progress.activeDeliveryZone) {
          guideTarget = { x: this.missionMgr.progress.activeDeliveryZone.x, z: this.missionMgr.progress.activeDeliveryZone.z, isGate: false };
        }
      }
      this.gateGuide.update(
        this.elapsed,
        this.boat.position,
        guideTarget,
        forwardGate ? { x: forwardGate.x, z: forwardGate.z, unlocked: gateUnlocked } : null,
        settings.reduceMotion,
      );
    } else {
      this.gateGuide.update(this.elapsed, this.boat.position, null, null, settings.reduceMotion);
    }

    let slippingWarning = false;
    if (activePlay && !this.mpActive) {
      const stabRes = this.stabilitySys.update(
        dt,
        onboardCount,
        this.boat,
        this.ducks,
        this.particles,
        this.audio,
        this.inputMgr,
        this.store,
        this.weatherMgr.stormRollPenalty,
        settings.hapticsEnabled,
        () => {
          this.droppedCount += 1;
          this.syncCarriedDucksToSave();
        },
      );
      slippingWarning = stabRes.slippingWarning;
      this.missionMgr.updateProgress(onboardCount, this.metrics.rareCount);

      const moveQ = this.worldQuestMgr.onBoatMove(
        this.boat.position.x,
        this.boat.position.z,
        onboardCount,
        this.elapsed,
      );
      if (moveQ.checkpointHit) {
        this.audio.playCatchSuccess(2);
        this.store.pushToast('bonus', STRINGS[settings.language].checkpointReachedToast, moveQ.checkpointHit);
      }
      if (moveQ.progressChanged || moveQ.questJustCompleted) {
        this.syncQuestProgress(moveQ.progressChanged, moveQ.questJustCompleted);
      }

      if (this.gateCooldown <= 0) {
        const gateHit = this.lakeEnv.getWaterwayGateTrigger(this.boat.position);
        if (gateHit) {
          if (gateHit.unlocked) {
            this.sailToConnectedMap(gateHit.targetMapId, gateHit.direction === 'forward');
            return;
          } else if (this.gateLockedToastCooldown <= 0) {
            this.gateLockedToastCooldown = 3.2;
            this.store.pushToast('bonus', STRINGS[settings.language].gateLockedPrompt);
          }
        }
      }

      if (this.countDown) {
        this.runTimer = Math.max(0, this.runTimer - dt);
        if (this.runTimer <= 0) {
          this.finishRun(this.lakeEnv.isInsideDockZone(this.boat.position));
          return;
        }
      } else {
        this.runTimer += dt;
      }
    } else if (activePlay && this.mpActive && this.mpMode === 'map_circuit' && this.mpSocket && this.gateCooldown <= 0) {
      const gateHit = this.lakeEnv.getWaterwayGateTrigger(this.boat.position);
      if (gateHit && gateHit.direction === 'forward') {
        const me = this.mpPlayers.find((p) => p.userId === this.mpSelfUserId);
        if (me?.gateUnlocked) {
          this.gateCooldown = 1.5;
          this.mpSocket.send({ type: 'enter_gate' });
        } else if (this.gateLockedToastCooldown <= 0) {
          this.gateLockedToastCooldown = 3.2;
          this.store.pushToast('bonus', STRINGS[settings.language].gateLockedPrompt);
        }
      }
    }

    const nearDelivery =
      activePlay &&
      this.missionMgr.isInsideDeliveryZone(this.boat.position.x, this.boat.position.z) &&
      onboardCount >= 2;
    const nearbyNpc = activePlay ? this.npcMgr.findClosestInteractableNPC(this.boat.position) : null;
    const nearbyGate = activePlay ? this.lakeEnv.getWaterwayGateTrigger(this.boat.position) : null;
    const nearDock = activePlay && this.lakeEnv.isInsideDockZone(this.boat.position);

    let nearbyInteractable: NearbyInteractable | null = null;
    if (nearDelivery) {
      nearbyInteractable = {
        kind: 'delivery',
        id: 'delivery',
        label: { vi: STRINGS.vi.dockBtn, en: STRINGS.en.dockBtn },
      };
    } else if (nearbyNpc) {
      const npcLabelMap: Record<NPCId, { vi: string; en: string }> = {
        boat_builder: { vi: STRINGS.vi.npcBoatBuilderName, en: STRINGS.en.npcBoatBuilderName },
        net_maker: { vi: STRINGS.vi.npcNetMakerName, en: STRINGS.en.npcNetMakerName },
        duck_trader: { vi: STRINGS.vi.npcDuckTraderName, en: STRINGS.en.npcDuckTraderName },
      };
      const shopLabelMap: Record<NPCId, { vi: string; en: string }> = {
        boat_builder: { vi: STRINGS.vi.shopBoatName, en: STRINGS.en.shopBoatName },
        net_maker: { vi: STRINGS.vi.shopNetName, en: STRINGS.en.shopNetName },
        duck_trader: { vi: STRINGS.vi.shopDuckMarketName, en: STRINGS.en.shopDuckMarketName },
      };
      nearbyInteractable = {
        kind: 'npc',
        id: nearbyNpc,
        label: npcLabelMap[nearbyNpc],
        sublabel: shopLabelMap[nearbyNpc],
      };
    } else if (nearbyGate) {
      const targetInfo = MAP_CATALOG.find((m) => m.id === nearbyGate.targetMapId);
      nearbyInteractable = {
        kind: 'gate',
        id: nearbyGate.targetMapId,
        label: targetInfo ? targetInfo.name : { vi: 'Hồ kế tiếp', en: 'Next Lake' },
        sublabel: nearbyGate.unlocked
          ? nearbyGate.direction === 'return'
            ? { vi: STRINGS.vi.gateReturnPrompt, en: STRINGS.en.gateReturnPrompt }
            : { vi: STRINGS.vi.gateEnterPrompt, en: STRINGS.en.gateEnterPrompt }
          : { vi: STRINGS.vi.gateLockedPrompt, en: STRINGS.en.gateLockedPrompt },
        locked: !nearbyGate.unlocked,
      };
    } else if (nearDock) {
      nearbyInteractable = {
        kind: 'dock',
        id: 'dock',
        label: { vi: STRINGS.vi.dockBtn, en: STRINGS.en.dockBtn },
      };
    }

    const canDock = Boolean(nearbyInteractable);

    if (nearDock && !this.wasInDockZone && !nearbyNpc) {
      this.store.pushToast('dock', STRINGS[settings.language].toastDockReady);
    }
    this.wasInDockZone = nearDock;

    this.lakeEnv.update(
      this.elapsed,
      nearDock || nearDelivery,
      this.timeMgr,
      this.weatherMgr,
      this.missionMgr.progress.activeDeliveryZone,
      nearDock ? this.boat.getBowTieWorld(this.bowTmp) : undefined,
      this.boat.position,
      this.boat.yaw,
      this.boat.speed,
      this.qualityMgr.getProfile().envLodScale,
      dt,
    );
    this.particles.update(dt);
    this.sceneCtrl.update(
      dt,
      this.elapsed,
      this.boat.position.x,
      this.boat.position.z,
      this.timeMgr,
      this.weatherMgr,
    );

    const framing = this.boat.getCameraFraming();
    this.cameraCtrl.update(
      dt,
      this.elapsed,
      this.sceneCtrl.camera,
      this.boat.position,
      this.boat.yaw,
      !isPlaying || this.interactionPaused,
      nearDock || nearDelivery,
      this.stabilitySys.stability,
      settings.cameraShake,
      settings.cameraView,
      framing.dist,
      framing.height,
    );

    this.perfMgr.physicsMs = performance.now() - physStart;
    const renderStart = performance.now();
    this.sceneCtrl.render();
    this.perfMgr.renderMs = performance.now() - renderStart;

    const perfStep = this.perfMgr.recordFrame(
      now,
      this.sceneCtrl.renderer,
      this.sceneCtrl.scene,
      this.particles.activeCount,
      this.qualityMgr.effectiveQuality,
      this.qualityMgr.resolutionScale,
      settings.targetFps,
    );

    const adapted = this.qualityMgr.stepAdaptive(perfStep.downgradeHint, perfStep.upgradeHint);
    if (adapted) {
      this.applyQualityProfile(adapted);
    }

    this.perfSyncTimer -= Math.min(0.5, Math.max(0.001, rawDt));
    if (this.perfSyncTimer <= 0) {
      this.perfSyncTimer = 0.25;
      this.store.updatePerf(perfStep.metrics);
    }

    if (isPlaying) {
      this.hudSyncTimer -= dt;
      if (this.hudSyncTimer <= 0) {
        this.hudSyncTimer = 0.05;
        if (this.mpActive && this.mpSnapshot) {
          const me = this.mpPlayers.find((p) => p.userId === this.mpSelfUserId);
          const stage = this.mpSnapshot.stages[me?.stageIndex ?? 0];
          const sNow = Date.now() + this.mpServerOffsetMs;
          this.store.updateMultiplayerHUD({
            active: true,
            mode: this.mpMode,
            selfUserId: this.mpSelfUserId,
            stageIndex: me?.stageIndex ?? 0,
            totalStages: this.mpSnapshot.stages.length,
            stageDucks: me?.stageDucks ?? 0,
            stageTargetDucks: stage?.targetDucks ?? 0,
            gateUnlocked: me?.gateUnlocked ?? false,
            heldItem: me?.heldItem ?? null,
            blindedRemainingMs: me ? Math.max(0, me.blindedUntilMs - sNow) : 0,
            waveRockWarningMs: me ? Math.max(0, me.waveRockTelegraphUntilMs - sNow) : 0,
            waveRockActiveMs: me ? Math.max(0, me.waveRockUntilMs - sNow) : 0,
            netJammedRemainingMs: me && !me.usingBackupNet ? Math.max(0, me.netJammedUntilMs - sNow) : 0,
            usingBackupNet: Boolean(me?.usingBackupNet),
            reclaimBuffRemainingMs: me ? Math.max(0, me.reclaimBuffUntilMs - sNow) : 0,
            players: [...this.mpPlayers],
            remoteMinimap: this.mpPlayers
              .filter((p) => p.userId !== this.mpSelfUserId && p.stageIndex === (me?.stageIndex ?? 0))
              .map((p) => ({ x: p.x, z: p.z, displayName: p.displayName })),
          });
        }
        this.store.updateHUD({
          caughtCount: this.mpActive ? (meState?.ducksCaught ?? 0) : onboardCount,
          maxCapacity: this.boat.getCapacity(),
          droppedCount: this.droppedCount,
          currentRunScore: this.mpActive ? (meState?.score ?? 0) : this.metrics.score,
          rareCaughtCount: this.mpActive ? (meState?.rareDucks ?? 0) : this.metrics.rareCount,
          comboCount: this.metrics.comboCount,
          stability: Math.round(this.stabilitySys.stability),
          stabilityLevel: this.stabilitySys.getLevel(),
          timerSeconds: this.mpActive && this.mpSnapshot
            ? Math.max(0, Math.ceil((this.mpSnapshot.endsAtMs - serverNowEst) / 1000))
            : Math.ceil(this.runTimer),
          mode,
          mapId: mapInfo.id,
          weather: this.weatherMgr.targetWeather,
          timeOfDay: this.timeMgr.targetTime,
          season: this.seasonMgr.season,
          canDock,
          duckInRange: inRange,
          netCooldownRatio: this.net.getCooldownRatio(),
          playerX: this.boat.position.x,
          playerZ: this.boat.position.z,
          playerYaw: this.boat.yaw,
          dockX: DOCK_ZONE_CENTER.x,
          dockZ: DOCK_ZONE_CENTER.z,
          minimapDucks: this.ducks.getMinimapBlips(),
          mission: { ...this.missionMgr.progress },
          slippingWarning,
          cameraView: settings.cameraView,
          nearbyInteractable,
          activeWorldQuest: this.mpActive ? null : { ...this.worldQuestMgr.state },
          minimapShops: this.lakeEnv.getMinimapShops(),
          minimapCheckpoints:
            this.mpActive && this.mpSnapshot && meState
              ? (this.mpSnapshot.stages[meState.stageIndex]?.checkpoints ?? []).map((cp, idx) => ({
                  x: cp.x,
                  z: cp.z,
                  visited: meState.visitedCheckpoints.includes(idx),
                }))
              : this.worldQuestMgr.getActiveCheckpoints().map((cp) => ({
                  x: cp.x,
                  z: cp.z,
                  visited: cp.visited,
                })),
          minimapGates: this.lakeEnv.getMinimapGates(),
          transitionBanner: this.transitionBanner,
        });
      }
    }
  };

  public dispose(): void {
    this.disposed = true;
    this.cleanupMultiplayerMatch();
    delete (window as unknown as { __DUCK_DEBUG__?: unknown }).__DUCK_DEBUG__;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    this.sceneCtrl.renderer.domElement.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.floatingLabels.dispose();
    this.gateGuide.dispose();
    this.remotePlayers.dispose();
    this.audio.dispose();
    this.sceneCtrl.dispose();
  }
}

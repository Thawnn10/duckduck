import * as THREE from 'three';
import {
  ACHIEVEMENTS,
  BoatId,
  CameraViewMode,
  CosmeticId,
  DUCK_CATALOG,
  DuckSpeciesId,
  GameMode,
  GameSettings,
  MAP_CATALOG,
  MapId,
  NetId,
  RunResult,
  SeasonType,
  TimeOfDay,
  WeatherType,
} from '../types/game';
import { STRINGS } from '../i18n/strings';
import { AudioManager } from './AudioManager';
import { BoatManager } from './BoatManager';
import { BoatPhysicsController } from './BoatPhysicsController';
import { CameraController } from './CameraController';
import { CatchMetrics, CatchSystem } from './CatchSystem';
import { DuckManager } from './DuckManager';
import { GameScene } from './GameScene';
import { createInitialHUD, GameStateStore } from './GameState';
import { GraphicsQualityManager, QualityProfile } from './GraphicsQualityManager';
import { DOCK_ZONE_CENTER, LakeEnvironment } from './LakeEnvironment';
import { MissionManager } from './MissionManager';
import { MobileInputManager } from './MobileInputManager';
import { NetManager } from './NetManager';
import { NetPhysicsController } from './NetPhysicsController';
import { ParticleSystem } from './ParticleSystem';
import { PerformanceManager } from './PerformanceManager';
import { ProgressionManager } from './ProgressionManager';
import { SeasonManager } from './SeasonManager';
import { StabilitySystem } from './StabilitySystem';
import { TimeOfDayManager } from './TimeOfDayManager';
import { WeatherManager } from './WeatherManager';
import { createLakeEnvironmentMap } from './materials/ProceduralTextures';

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
    this.sceneCtrl.scene.environment = createLakeEnvironmentMap(this.sceneCtrl.renderer);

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
    this.net = new NetPhysicsController(this.netMgr, save.equippedNet);
    this.boat.getNetHandMount().add(this.net.pivot);
    this.sceneCtrl.scene.add(this.boat.group);

    this.sceneCtrl.scene.add(this.ducks.worldGroup);
    this.sceneCtrl.scene.add(this.particles.group);

    this.applyQualityProfile(this.qualityMgr.getProfile());
    this.audio.setVolumes(
      save.settings.musicVolume,
      save.settings.sfxMuted ? 0 : save.settings.sfxVolume,
    );

    this.weatherMgr.setWeather(save.selectedWeather, true);
    this.timeMgr.setTime(save.selectedTime, true);
    this.seasonMgr.setSeason(save.selectedSeason);

    const mapInfo = this.getActiveMapInfo();
    this.ducks.setEnabledCosmetics(save.enabledCosmetics);
    this.ducks.spawnInitialFlock(this.lakeEnv, mapInfo.rareCount, mapInfo.duckSpeedMult, mapInfo.id);

    this.wireNetCallbacks();
    this.bindEvents();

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
    this.ducks.setLodDistance(profile.duckLodDist);
  }

  private wireNetCallbacks(): void {
    this.net.onScoopPeak = () => {
      if (this.store.getPhase() !== 'playing') return false;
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
      if (phase === 'playing') this.pauseGame();
      else if (phase === 'paused') this.resumeGame();
      return;
    }
    if (phase !== 'playing') return;

    this.inputMgr.handleKeyDown(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerCatch();
    } else if (e.code === 'KeyE') {
      this.tryDockOrDeliver();
    } else if (e.code === 'KeyC') {
      this.cycleCameraView();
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
      const mapInfo = this.getActiveMapInfo();
      this.ducks.spawnInitialFlock(this.lakeEnv, mapInfo.rareCount, mapInfo.duckSpeedMult, mapId);
    }
  }

  public startNewGame(mode: GameMode): void {
    this.audio.unlock();
    this.audio.playUiClick();
    const save = this.store.getSaveData();
    this.store.setMode(mode);
    this.store.clearToasts();
    this.store.setLastResult(null);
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
    this.boat.setBoat(save.equippedBoat, save.boatUpgrades[save.equippedBoat] ?? 1);
    this.boat.resetAtDock();
    this.net.setNet(save.equippedNet);
    this.ducks.spawnInitialFlock(
      this.lakeEnv,
      mode === 'rare_hunt' ? Math.max(4, mapInfo.rareCount) : mapInfo.rareCount,
      mapInfo.duckSpeedMult,
      mapInfo.id,
    );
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
    const save = this.store.getSaveData();
    const mapInfo = this.getActiveMapInfo();
    this.weatherMgr.setWeather(save.selectedWeather);
    this.boat.resetAtDock();
    this.ducks.spawnInitialFlock(this.lakeEnv, mapInfo.rareCount, mapInfo.duckSpeedMult, mapInfo.id);
    this.particles.clearAll();
    this.stabilitySys.reset();
    this.store.setPhase('menu');
  }

  public triggerCatch(): void {
    if (this.store.getPhase() !== 'playing') return;
    this.audio.unlock();
    if (this.net.trySwing()) {
      this.audio.playNetWhoosh();
    }
  }

  public tryDockOrDeliver(): void {
    if (this.store.getPhase() !== 'playing') return;
    const onboard = this.ducks.getOnboardCount();
    if (this.missionMgr.isInsideDeliveryZone(this.boat.position.x, this.boat.position.z)) {
      if (this.missionMgr.advanceDeliveryZone(onboard)) {
        this.audio.playCatchSuccess(3);
        this.metrics.score += 80;
        this.store.pushToast('bonus', STRINGS[this.store.getSettings().language].toastDeliveryDone, '+80');
        return;
      }
    }
    if (this.lakeEnv.isInsideDockZone(this.boat.position)) {
      this.finishRun(true);
    }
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
    if (patch.qualityPreset !== undefined || patch.dynamicResolution !== undefined) {
      const profile = this.qualityMgr.setPreset(s.qualityPreset, s.dynamicResolution);
      this.applyQualityProfile(profile);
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
      this.sceneCtrl.render();
      return;
    }

    const physStart = performance.now();
    this.elapsed += dt;
    const isPlaying = phase === 'playing';
    const mode = this.store.getMode();

    this.timeMgr.update(dt, this.elapsed);
    this.weatherMgr.update(
      dt,
      this.elapsed,
      this.boat.position.x,
      this.boat.position.z,
      this.particles,
      this.audio,
      isPlaying,
    );
    this.seasonMgr.update(
      dt,
      this.elapsed,
      this.boat.position.x,
      this.boat.position.z,
      this.weatherMgr.windVector,
    );

    const input = isPlaying ? this.inputMgr.readControlVector() : { throttle: 0, steer: 0 };
    const onboardCount = this.ducks.getOnboardCount();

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
    );

    if (isPlaying) {
      const col = this.lakeEnv.resolveBoatCollision(this.boat.position, this.boat.getColliderRadius());
      if (col.hit) {
        const { hardImpact } = this.boat.handleCollision(col.normalX, col.normalZ, col.penetration, dt);
        this.boat.group.position.copy(this.boat.position);
        if (hardImpact) {
          this.cameraCtrl.addMicroShake(0.09);
        }
      }
    }

    if (isPlaying && Math.abs(this.boat.speed) > 1.8) {
      this.audio.playPaddleRipple();
      this.wakeTimer -= dt;
      if (this.wakeTimer <= 0) {
        this.wakeTimer = 0.075;
        this.boat.getWakeOriginsWorld(this.wakeL, this.wakeR);
        this.particles.spawnWakeFoam(this.wakeL);
        this.particles.spawnWakeFoam(this.wakeR);
      }
    }

    if (isPlaying && this.stabilitySys.stability < 36 && onboardCount >= 4) {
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
      isPlaying,
      this.stabilitySys.stability,
      this.weatherMgr.waveAmplitude,
      this.weatherMgr.windVector,
    );
    this.ducks.maintainFlockPopulation(
      this.lakeEnv,
      mode === 'rare_hunt' ? Math.max(4, mapInfo.rareCount) : mapInfo.rareCount,
      mapInfo.duckSpeedMult,
      mapInfo.id,
    );

    let slippingWarning = false;
    if (isPlaying) {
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
        },
      );
      slippingWarning = stabRes.slippingWarning;
      this.missionMgr.updateProgress(onboardCount, this.metrics.rareCount);

      if (this.countDown) {
        this.runTimer = Math.max(0, this.runTimer - dt);
        if (this.runTimer <= 0) {
          this.finishRun(this.lakeEnv.isInsideDockZone(this.boat.position));
          return;
        }
      } else {
        this.runTimer += dt;
      }
    }

    const nearDelivery =
      isPlaying &&
      this.missionMgr.isInsideDeliveryZone(this.boat.position.x, this.boat.position.z) &&
      onboardCount >= 2;
    const canDock =
      nearDelivery ||
      (isPlaying && this.lakeEnv.isInsideDockZone(this.boat.position) && onboardCount > 0);

    if (canDock && !this.wasInDockZone) {
      this.store.pushToast('dock', STRINGS[settings.language].toastDockReady);
    }
    this.wasInDockZone = canDock;

    this.lakeEnv.update(
      this.elapsed,
      canDock,
      this.timeMgr,
      this.weatherMgr,
      this.missionMgr.progress.activeDeliveryZone,
      canDock ? this.boat.getBowTieWorld(this.bowTmp) : undefined,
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
      !isPlaying,
      canDock,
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
    );

    const adapted = this.qualityMgr.stepAdaptive(perfStep.downgradeHint, perfStep.upgradeHint);
    if (adapted) {
      this.applyQualityProfile(adapted);
    }

    this.perfSyncTimer -= dt;
    if (this.perfSyncTimer <= 0) {
      this.perfSyncTimer = 0.25;
      this.store.updatePerf(perfStep.metrics);
    }

    if (isPlaying) {
      this.hudSyncTimer -= dt;
      if (this.hudSyncTimer <= 0) {
        this.hudSyncTimer = 0.05;
        this.store.updateHUD({
          caughtCount: onboardCount,
          maxCapacity: this.boat.getCapacity(),
          droppedCount: this.droppedCount,
          currentRunScore: this.metrics.score,
          rareCaughtCount: this.metrics.rareCount,
          comboCount: this.metrics.comboCount,
          stability: Math.round(this.stabilitySys.stability),
          stabilityLevel: this.stabilitySys.getLevel(),
          timerSeconds: Math.ceil(this.runTimer),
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
        });
      }
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    this.sceneCtrl.renderer.domElement.removeEventListener('pointerdown', this.onCanvasPointerDown);
    this.audio.dispose();
    this.sceneCtrl.dispose();
  }
}

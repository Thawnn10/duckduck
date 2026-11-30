import * as THREE from 'three';
import { DUCK_CATALOG, DuckSpeciesId, Language } from '../types/game';
import { STRINGS } from '../i18n/strings';
import { AudioManager } from './AudioManager';
import { BoatPhysicsController } from './BoatPhysicsController';
import { CameraController } from './CameraController';
import { DuckInstance, DuckManager } from './DuckManager';
import { GameStateStore } from './GameState';
import { MobileInputManager } from './MobileInputManager';
import { NetPhysicsController } from './NetPhysicsController';
import { ParticleSystem } from './ParticleSystem';

export interface CatchMetrics {
  score: number;
  rareCount: number;
  comboCount: number;
  caughtHistory: DuckInstance['species'][];
}

export class CatchSystem {
  private lastCatchTime = -10;
  private readonly tmpZone = new THREE.Vector3();

  public handleScoopPeak(
    elapsed: number,
    boat: BoatPhysicsController,
    net: NetPhysicsController,
    ducks: DuckManager,
    particles: ParticleSystem,
    cameraCtrl: CameraController,
    audio: AudioManager,
    inputMgr: MobileInputManager,
    store: GameStateStore,
    metrics: CatchMetrics,
    lang: Language,
    hapticsEnabled: boolean,
    onCaughtSpecies?: (species: DuckSpeciesId) => void,
  ): boolean {
    const netInfo = net.getNetInfo();
    const zone = net.getCatchZoneWorld(boat.group, this.tmpZone);
    const targets = ducks.findDucksInCatchZone(zone, netInfo.catchRadius);
    if (targets.length === 0) return false;

    const str = STRINGS[lang];
    let caughtAny = false;
    let boatFull = false;

    const batch = targets.slice(0, netInfo.maxMultiCatch);
    for (const duck of batch) {
      const slot = boat.allocateSlot(duck.id);
      if (!slot) {
        boatFull = true;
        break;
      }

      ducks.startCatchingDuck(duck, slot);
      caughtAny = true;

      const info = DUCK_CATALOG[duck.species];
      const withinCombo = elapsed - this.lastCatchTime <= 4.5;
      metrics.comboCount = withinCombo ? metrics.comboCount + 1 : 1;
      this.lastCatchTime = elapsed;

      const comboBonus = metrics.comboCount >= 3 ? Math.min(25, (metrics.comboCount - 2) * 5) : 0;
      const gained = info.points + comboBonus;
      metrics.score += gained;
      metrics.caughtHistory.push(duck.species);
      onCaughtSpecies?.(duck.species);

      store.tryUnlockAchievement('first_catch');

      if (info.rarity === 'rare') {
        metrics.rareCount += 1;
        boat.triggerCelebrate();
        particles.spawnWaterSplash(duck.pos, 18);
        particles.spawnSparkleBurst(duck.pos, 22);
        audio.playRareCatch();
        store.tryUnlockAchievement('royal_hunter');
        store.pushToast('bonus', str.toastRare, `+${gained} ${str.scoreLabel}`);
      } else {
        particles.spawnWaterSplash(duck.pos, 14);
        particles.spawnSparkleBurst(duck.pos, 9);
        audio.playCatchSuccess(metrics.comboCount);
        if (comboBonus > 0) {
          boat.triggerCelebrate();
          store.pushToast('bonus', `+1 ${str.toastCaught}`, `${str.toastBonus} +${gained}`);
        } else {
          store.pushToast('catch', `+1 ${str.toastCaught}`, `+${gained} ${str.scoreLabel}`);
        }
      }
      audio.playDuckQuack(info.rarity === 'rare' ? 1.25 : 0.96 + Math.random() * 0.14);
    }

    if (boatFull && !caughtAny) {
      store.pushToast('bonus', str.toastBoatFull);
      return false;
    }

    if (caughtAny) {
      cameraCtrl.addMicroShake(0.28);
      inputMgr.triggerHaptic('catch', hapticsEnabled);
    }
    return caughtAny;
  }

  public handleMiss(
    worldPos: THREE.Vector3,
    particles: ParticleSystem,
    audio: AudioManager,
  ): void {
    const p = new THREE.Vector3(worldPos.x, 0.14, worldPos.z);
    particles.spawnWaterSplash(p, 7);
    audio.playWaterSplash(0.55);
  }
}

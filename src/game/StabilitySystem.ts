import { StabilityLevel } from '../types/game';
import { STRINGS } from '../i18n/strings';
import { AudioManager } from './AudioManager';
import { BoatPhysicsController } from './BoatPhysicsController';
import { DuckManager } from './DuckManager';
import { GameStateStore } from './GameState';
import { MobileInputManager } from './MobileInputManager';
import { ParticleSystem } from './ParticleSystem';

export class StabilitySystem {
  public stability = 100;
  private warningAudioCooldown = 0;

  public reset(): void {
    this.stability = 100;
    this.warningAudioCooldown = 0;
  }

  public getLevel(): StabilityLevel {
    if (this.stability >= 60) return 'safe';
    if (this.stability >= 32) return 'warn';
    return 'danger';
  }

  public update(
    dt: number,
    onboardCount: number,
    boat: BoatPhysicsController,
    ducks: DuckManager,
    particles: ParticleSystem,
    audio: AudioManager,
    inputMgr: MobileInputManager,
    store: GameStateStore,
    stormRollPenalty: number,
    hapticsEnabled: boolean,
    onDuckDropped: () => void,
  ): { slippingWarning: boolean } {
    if (this.warningAudioCooldown > 0) {
      this.warningAudioCooldown -= dt;
    }

    const capacity = Math.max(1, boat.getCapacity());
    const stabFactor = boat.getStabilityFactor();
    const loadRatio = Math.min(1, onboardCount / capacity);

    // Fair equilibrium curve tailored to the equipped boat's capacity (8..40) & stabilityFactor!
    const maxEquilibrium =
      loadRatio <= 0.25
        ? 100
        : loadRatio <= 0.65
        ? 95 - (loadRatio - 0.25) * 48
        : Math.max(20, 75 - (loadRatio - 0.65) * 145);

    const speedRatio = Math.min(1, Math.abs(boat.speed) / 12);
    const turnStress = Math.min(1, Math.abs(boat.angularVelocity) / 2.2);

    const drain =
      onboardCount >= 3
        ? ((speedRatio * 9 + turnStress * 14) * (0.3 + loadRatio * 1.15) + stormRollPenalty) /
          stabFactor
        : 0;

    const calmBonus = speedRatio < 0.35 ? 16 : 7;
    const diff = maxEquilibrium - this.stability;
    this.stability += (diff * 0.9 + (diff > 0 ? calmBonus * 0.25 : 0) - drain) * dt;
    this.stability = Math.max(0, Math.min(100, this.stability));

    const level = this.getLevel();
    if (level === 'danger' && onboardCount >= 3 && this.warningAudioCooldown <= 0) {
      audio.playOverloadWarning();
      inputMgr.triggerHaptic('warn', hapticsEnabled);
      this.warningAudioCooldown = 1.8;
    }

    const activeSlip = ducks.getSlippingDuck();
    if (activeSlip) {
      if (this.stability > 40) {
        ducks.rescueSlippingDuck();
        return { slippingWarning: false };
      }
      if (activeSlip.slipElapsed >= 1.65) {
        ducks.dropSlippingDuck(activeSlip, boat, particles);
        audio.playDuckDrop();
        inputMgr.triggerHaptic('drop', hapticsEnabled);
        onDuckDropped();
        this.stability = Math.min(100, this.stability + 22);
        const lang = store.getSettings().language;
        store.pushToast('drop', STRINGS[lang].toastDropped);
        return { slippingWarning: false };
      }
      return { slippingWarning: true };
    }

    if (this.stability < 30 && onboardCount >= 3) {
      ducks.startSlippingWarning();
      return { slippingWarning: true };
    }

    return { slippingWarning: false };
  }
}

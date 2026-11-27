import { GraphicsQuality, QualityPreset } from '../types/game';

export interface QualityProfile {
  quality: GraphicsQuality;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  waterQuality: number; // 0 = low, 1 = medium, 2 = high, 3 = ultra
  maxDrops: number;
  maxRipples: number;
  rainCount: number;
  seasonParticles: number;
  fireflyCount: number;
  duckLodDist: number;
  envIntensity: number;
}

const PROFILES: Record<GraphicsQuality, QualityProfile> = {
  ultra: {
    quality: 'ultra',
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    waterQuality: 3,
    maxDrops: 220,
    maxRipples: 84,
    rainCount: 520,
    seasonParticles: 110,
    fireflyCount: 90,
    duckLodDist: 70,
    envIntensity: 0.85,
  },
  high: {
    quality: 'high',
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    waterQuality: 2,
    maxDrops: 160,
    maxRipples: 64,
    rainCount: 340,
    seasonParticles: 75,
    fireflyCount: 65,
    duckLodDist: 56,
    envIntensity: 0.78,
  },
  medium: {
    quality: 'medium',
    maxDpr: 1.2,
    shadowsEnabled: true,
    shadowMapSize: 512,
    waterQuality: 1,
    maxDrops: 105,
    maxRipples: 40,
    rainCount: 190,
    seasonParticles: 45,
    fireflyCount: 38,
    duckLodDist: 42,
    envIntensity: 0.65,
  },
  low: {
    quality: 'low',
    maxDpr: 0.9,
    shadowsEnabled: false,
    shadowMapSize: 512,
    waterQuality: 0,
    maxDrops: 64,
    maxRipples: 24,
    rainCount: 95,
    seasonParticles: 24,
    fireflyCount: 20,
    duckLodDist: 30,
    envIntensity: 0.5,
  },
};

const ORDER: GraphicsQuality[] = ['low', 'medium', 'high', 'ultra'];

export class GraphicsQualityManager {
  public preset: QualityPreset = 'auto';
  public effectiveQuality: GraphicsQuality = 'high';
  public dynamicResolution = true;
  public resolutionScale = 1.0;

  constructor(initialPreset: QualityPreset = 'auto', dynamicRes = true) {
    this.preset = initialPreset;
    this.dynamicResolution = dynamicRes;
    this.effectiveQuality =
      initialPreset === 'auto' ? this.detectDeviceTier() : initialPreset;
  }

  private detectDeviceTier(): GraphicsQuality {
    const isTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8;

    if (isTouch) {
      if (mem <= 3 || cores <= 4) return 'medium';
      return 'high';
    }
    if (cores >= 8 && mem >= 8) return 'ultra';
    if (cores >= 4 && mem >= 4) return 'high';
    return 'medium';
  }

  public setPreset(preset: QualityPreset, dynamicRes: boolean): QualityProfile {
    this.preset = preset;
    this.dynamicResolution = dynamicRes;
    this.effectiveQuality = preset === 'auto' ? this.detectDeviceTier() : preset;
    this.resolutionScale = 1.0;
    return this.getProfile();
  }

  public getProfile(): QualityProfile {
    return PROFILES[this.effectiveQuality];
  }

  public stepAdaptive(downgradeHint: boolean, upgradeHint: boolean): QualityProfile | null {
    let changed = false;

    if (downgradeHint) {
      if (this.dynamicResolution && this.resolutionScale > 0.72) {
        this.resolutionScale = Math.max(0.7, this.resolutionScale - 0.14);
        changed = true;
      } else if (this.preset === 'auto') {
        const idx = ORDER.indexOf(this.effectiveQuality);
        if (idx > 0) {
          this.effectiveQuality = ORDER[idx - 1];
          this.resolutionScale = 1.0;
          changed = true;
        }
      }
    } else if (upgradeHint) {
      if (this.dynamicResolution && this.resolutionScale < 1.0) {
        this.resolutionScale = Math.min(1.0, this.resolutionScale + 0.1);
        changed = true;
      } else if (this.preset === 'auto') {
        const idx = ORDER.indexOf(this.effectiveQuality);
        if (idx < ORDER.length - 1) {
          this.effectiveQuality = ORDER[idx + 1];
          changed = true;
        }
      }
    }

    return changed ? this.getProfile() : null;
  }

  public getTargetPixelRatio(): number {
    const native = Math.min(window.devicePixelRatio || 1, 2);
    const base = Math.min(native, this.getProfile().maxDpr);
    return Math.max(0.65, base * (this.dynamicResolution ? this.resolutionScale : 1.0));
  }
}

import { GraphicsQuality, QualityPreset } from '../types/game';

export interface QualityProfile {
  quality: GraphicsQuality;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  shadowFrustum: number;
  waterQuality: number; // 0 = mobile_perf, 1 = medium, 2 = high/ultra_perf, 3 = cinematic_ultra
  maxDrops: number;
  maxRipples: number;
  rainCount: number;
  seasonParticles: number;
  fireflyCount: number;
  duckLodDist: number;
  duckCullDist: number;
  envLodScale: number;
  envIntensity: number;
  anisotropy: number;
  postProcessing: boolean;
  sunShafts: boolean;
}

const PROFILES: Record<GraphicsQuality, QualityProfile> = {
  cinematic_ultra: {
    quality: 'cinematic_ultra',
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowFrustum: 42,
    waterQuality: 3,
    maxDrops: 220,
    maxRipples: 84,
    rainCount: 520,
    seasonParticles: 110,
    fireflyCount: 90,
    duckLodDist: 82,
    duckCullDist: 132,
    envLodScale: 1.35,
    envIntensity: 1.0,
    anisotropy: 8,
    postProcessing: true,
    sunShafts: true,
  },
  ultra_perf: {
    quality: 'ultra_perf',
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowFrustum: 36,
    waterQuality: 2,
    maxDrops: 150,
    maxRipples: 56,
    rainCount: 280,
    seasonParticles: 65,
    fireflyCount: 55,
    duckLodDist: 68,
    duckCullDist: 82,
    envLodScale: 1.05,
    envIntensity: 0.9,
    anisotropy: 4,
    postProcessing: false,
    sunShafts: false,
  },
  high: {
    quality: 'high',
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowFrustum: 36,
    waterQuality: 2,
    maxDrops: 160,
    maxRipples: 64,
    rainCount: 340,
    seasonParticles: 75,
    fireflyCount: 65,
    duckLodDist: 62,
    duckCullDist: 92,
    envLodScale: 1.0,
    envIntensity: 0.86,
    anisotropy: 4,
    postProcessing: false,
    sunShafts: true,
  },
  medium: {
    quality: 'medium',
    maxDpr: 1.2,
    shadowsEnabled: true,
    shadowMapSize: 512,
    shadowFrustum: 30,
    waterQuality: 1,
    maxDrops: 105,
    maxRipples: 40,
    rainCount: 190,
    seasonParticles: 45,
    fireflyCount: 38,
    duckLodDist: 48,
    duckCullDist: 66,
    envLodScale: 0.85,
    envIntensity: 0.72,
    anisotropy: 2,
    postProcessing: false,
    sunShafts: false,
  },
  mobile_perf: {
    quality: 'mobile_perf',
    maxDpr: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    shadowFrustum: 26,
    waterQuality: 0,
    maxDrops: 72,
    maxRipples: 28,
    rainCount: 110,
    seasonParticles: 28,
    fireflyCount: 24,
    duckLodDist: 38,
    duckCullDist: 52,
    envLodScale: 0.72,
    envIntensity: 0.62,
    anisotropy: 1,
    postProcessing: false,
    sunShafts: false,
  },
};

const ORDER: GraphicsQuality[] = ['mobile_perf', 'medium', 'high', 'ultra_perf', 'cinematic_ultra'];

export class GraphicsQualityManager {
  public preset: QualityPreset = 'auto';
  public effectiveQuality: GraphicsQuality = 'high';
  public dynamicResolution = true;
  public resolutionScale = 1.0;

  constructor(initialPreset: QualityPreset = 'auto', dynamicRes = true) {
    this.preset = initialPreset;
    this.dynamicResolution = dynamicRes;
    this.effectiveQuality =
      initialPreset === 'auto' ? this.detectDeviceTier() : this.safeResolve(initialPreset);
  }

  private safeResolve(q: QualityPreset): GraphicsQuality {
    if (q === 'auto') return this.detectDeviceTier();
    return PROFILES[q] ? q : 'high';
  }

  private detectDeviceTier(): GraphicsQuality {
    const isTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8;

    if (isTouch) {
      if (mem <= 3 || cores <= 4) return 'mobile_perf';
      return 'medium';
    }
    if (cores >= 8 && mem >= 8) return 'ultra_perf';
    if (cores >= 4 && mem >= 4) return 'high';
    return 'medium';
  }

  public setPreset(preset: QualityPreset, dynamicRes: boolean): QualityProfile {
    this.preset = preset;
    this.dynamicResolution = dynamicRes;
    this.effectiveQuality = this.safeResolve(preset);
    this.resolutionScale = 1.0;
    return this.getProfile();
  }

  public getProfile(): QualityProfile {
    return PROFILES[this.effectiveQuality] ?? PROFILES.high;
  }

  public stepAdaptive(downgradeHint: boolean, upgradeHint: boolean): QualityProfile | null {
    let changed = false;

    if (downgradeHint) {
      if (this.dynamicResolution && this.resolutionScale > 0.72) {
        this.resolutionScale = Math.max(0.7, this.resolutionScale - 0.12);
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
        this.resolutionScale = Math.min(1.0, this.resolutionScale + 0.08);
        changed = true;
      } else if (this.preset === 'auto') {
        const idx = ORDER.indexOf(this.effectiveQuality);
        // Auto mode caps automatic step-up at ultra_perf so frame rates remain >= 120 FPS
        const maxAutoIdx = ORDER.indexOf('ultra_perf');
        if (idx >= 0 && idx < maxAutoIdx) {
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

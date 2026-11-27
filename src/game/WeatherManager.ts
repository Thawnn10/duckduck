import * as THREE from 'three';
import { WeatherType } from '../types/game';
import { AudioManager } from './AudioManager';
import { ParticleSystem } from './ParticleSystem';

interface WeatherParams {
  waveAmp: number;
  windSpeed: number;
  rainRate: number;
  fogBoost: number;
  cloudTint: THREE.Color;
  stormRoll: number;
  lightning: boolean;
}

const WEATHER_PRESETS: Record<WeatherType, WeatherParams> = {
  sunny: { waveAmp: 1.0, windSpeed: 0.6, rainRate: 0, fogBoost: 0.0, cloudTint: new THREE.Color('#fffdf7'), stormRoll: 0, lightning: false },
  cloudy: { waveAmp: 1.15, windSpeed: 1.1, rainRate: 0, fogBoost: 0.0014, cloudTint: new THREE.Color('#d2dce6'), stormRoll: 0.5, lightning: false },
  rainy: { waveAmp: 1.35, windSpeed: 1.4, rainRate: 0.68, fogBoost: 0.0024, cloudTint: new THREE.Color('#9fb2c7'), stormRoll: 1.2, lightning: false },
  foggy: { waveAmp: 0.85, windSpeed: 0.4, rainRate: 0, fogBoost: 0.0068, cloudTint: new THREE.Color('#dfe8f0'), stormRoll: 0, lightning: false },
  windy: { waveAmp: 1.5, windSpeed: 2.8, rainRate: 0, fogBoost: 0.0008, cloudTint: new THREE.Color('#f0f7ff'), stormRoll: 1.6, lightning: false },
  stormy: { waveAmp: 2.05, windSpeed: 3.4, rainRate: 1.0, fogBoost: 0.0038, cloudTint: new THREE.Color('#66778c'), stormRoll: 2.8, lightning: true },
};

export class WeatherManager {
  public readonly group = new THREE.Group();
  public targetWeather: WeatherType = 'sunny';

  public waveAmplitude = 1.0;
  public fogBoost = 0.0;
  public stormRollPenalty = 0.0;
  public lightningFlash = 0.0;
  public rainIntensity = 0.0;
  public readonly windVector = new THREE.Vector2(0.4, 0.2);
  public readonly cloudTint = new THREE.Color('#fffdf7');

  private readonly maxRain = 520;
  private rainCap = 340;
  private rainMesh: THREE.InstancedMesh;
  private rainX = new Float32Array(this.maxRain);
  private rainY = new Float32Array(this.maxRain);
  private rainZ = new Float32Array(this.maxRain);
  private readonly dummy = new THREE.Object3D();
  private rippleTimer = 0;
  private lightningTimer = 6.0;

  constructor() {
    const geo = new THREE.CylinderGeometry(0.014, 0.014, 0.95, 4);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd9f2ff,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(geo, mat, this.maxRain);
    this.rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.count = 0;

    for (let i = 0; i < this.maxRain; i++) {
      this.rainX[i] = (Math.random() - 0.5) * 68;
      this.rainY[i] = Math.random() * 26;
      this.rainZ[i] = (Math.random() - 0.5) * 68;
    }

    this.group.add(this.rainMesh);
  }

  public setRainCap(cap: number): void {
    this.rainCap = Math.min(this.maxRain, Math.max(0, cap));
  }

  public setWeather(w: WeatherType, instant = false): void {
    this.targetWeather = w;
    if (instant) {
      const p = WEATHER_PRESETS[w];
      this.waveAmplitude = p.waveAmp;
      this.fogBoost = p.fogBoost;
      this.stormRollPenalty = p.stormRoll;
      this.rainIntensity = p.rainRate;
      this.cloudTint.copy(p.cloudTint);
      this.windVector.set(p.windSpeed * 0.8, p.windSpeed * 0.45);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    focusX: number,
    focusZ: number,
    particles: ParticleSystem,
    audio: AudioManager,
    isPlaying: boolean,
  ): void {
    const p = WEATHER_PRESETS[this.targetWeather];
    const lerpA = 1 - Math.exp(-1.5 * dt);

    this.waveAmplitude = THREE.MathUtils.lerp(this.waveAmplitude, p.waveAmp, lerpA);
    this.fogBoost = THREE.MathUtils.lerp(this.fogBoost, p.fogBoost, lerpA);
    this.stormRollPenalty = THREE.MathUtils.lerp(this.stormRollPenalty, p.stormRoll, lerpA);
    this.rainIntensity = THREE.MathUtils.lerp(this.rainIntensity, p.rainRate, lerpA);
    this.cloudTint.lerp(p.cloudTint, lerpA);

    const windAngle = Math.sin(elapsed * 0.14) * 0.5 + 0.4;
    const targetWx = Math.cos(windAngle) * p.windSpeed;
    const targetWz = Math.sin(windAngle) * p.windSpeed;
    this.windVector.x = THREE.MathUtils.lerp(this.windVector.x, targetWx, lerpA);
    this.windVector.y = THREE.MathUtils.lerp(this.windVector.y, targetWz, lerpA);

    audio.setRainAmbience(isPlaying ? this.rainIntensity : this.rainIntensity * 0.35);

    // Subtle distant lightning flash in stormy weather (never harsh or blinding)
    if (p.lightning) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 9;
        this.lightningFlash = 0.55;
        if (isPlaying) audio.playThunderRumble();
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);

    // Instanced rain particles around camera/boat focus
    const activeDrops = Math.round(this.rainCap * this.rainIntensity);
    if (activeDrops <= 2) {
      this.rainMesh.count = 0;
      return;
    }

    const fallSpeed = 24 + this.rainIntensity * 6;
    const slantZ = 0.12 + this.windVector.x * 0.04;
    for (let i = 0; i < activeDrops; i++) {
      this.rainY[i] -= fallSpeed * dt;
      this.rainX[i] += this.windVector.x * dt * 1.4;
      this.rainZ[i] += this.windVector.y * dt * 1.4;
      if (this.rainY[i] < 0) {
        this.rainY[i] = 22 + Math.random() * 6;
        this.rainX[i] = (Math.random() - 0.5) * 64;
        this.rainZ[i] = (Math.random() - 0.5) * 64;
      }
      this.dummy.position.set(focusX + this.rainX[i], this.rainY[i], focusZ + this.rainZ[i]);
      this.dummy.rotation.set(0, 0, slantZ);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.rainMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.rainMesh.count = activeDrops;
    this.rainMesh.instanceMatrix.needsUpdate = true;

    // Random raindrop water ripples across the lake
    this.rippleTimer -= dt;
    if (this.rippleTimer <= 0) {
      this.rippleTimer = 0.055 / Math.max(0.25, this.rainIntensity);
      particles.spawnRipple(
        focusX + (Math.random() - 0.5) * 42,
        focusZ + (Math.random() - 0.5) * 42,
        0.18,
        0.95,
        0.55,
        0xd9f6ff,
      );
    }
  }
}

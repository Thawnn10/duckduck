import * as THREE from 'three';
import { TimeOfDay } from '../types/game';

interface TimeProfile {
  sunDir: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  zenith: THREE.Color;
  midSky: THREE.Color;
  horizon: THREE.Color;
  fogColor: THREE.Color;
  exposure: number;
  starAlpha: number;
  lanternIntensity: number;
}

const TIME_PROFILES: Record<TimeOfDay, TimeProfile> = {
  dawn: {
    sunDir: new THREE.Vector3(0.75, 0.34, -0.56).normalize(),
    sunColor: new THREE.Color('#ffd3a8'),
    sunIntensity: 1.75,
    hemiSky: new THREE.Color('#ffdce6'),
    hemiGround: new THREE.Color('#3b7a78'),
    hemiIntensity: 0.92,
    zenith: new THREE.Color('#4d83c9'),
    midSky: new THREE.Color('#95c5ec'),
    horizon: new THREE.Color('#ffd6c4'),
    fogColor: new THREE.Color('#f7d8cc'),
    exposure: 1.04,
    starAlpha: 0.15,
    lanternIntensity: 1.15,
  },
  daytime: {
    sunDir: new THREE.Vector3(0.54, 0.72, 0.43).normalize(),
    sunColor: new THREE.Color('#fff1ce'),
    sunIntensity: 2.25,
    hemiSky: new THREE.Color('#c2ecff'),
    hemiGround: new THREE.Color('#3b968a'),
    hemiIntensity: 0.95,
    zenith: new THREE.Color('#2e82e0'),
    midSky: new THREE.Color('#70c6fc'),
    horizon: new THREE.Color('#d6f2ff'),
    fogColor: new THREE.Color('#c7eeff'),
    exposure: 1.08,
    starAlpha: 0.0,
    lanternIntensity: 0.85,
  },
  sunset: {
    sunDir: new THREE.Vector3(-0.78, 0.28, -0.55).normalize(),
    sunColor: new THREE.Color('#ffad66'),
    sunIntensity: 1.95,
    hemiSky: new THREE.Color('#ffc499'),
    hemiGround: new THREE.Color('#365a6e'),
    hemiIntensity: 0.88,
    zenith: new THREE.Color('#3b4e8f'),
    midSky: new THREE.Color('#c4747e'),
    horizon: new THREE.Color('#ffbd82'),
    fogColor: new THREE.Color('#f2b891'),
    exposure: 1.02,
    starAlpha: 0.25,
    lanternIntensity: 1.45,
  },
  night: {
    sunDir: new THREE.Vector3(-0.35, 0.68, -0.64).normalize(),
    sunColor: new THREE.Color('#b6d4ff'),
    sunIntensity: 1.05,
    hemiSky: new THREE.Color('#35588c'),
    hemiGround: new THREE.Color('#143547'),
    hemiIntensity: 0.85,
    zenith: new THREE.Color('#09142e'),
    midSky: new THREE.Color('#132854'),
    horizon: new THREE.Color('#214575'),
    fogColor: new THREE.Color('#173054'),
    exposure: 0.98,
    starAlpha: 1.0,
    lanternIntensity: 2.35,
  },
};

export class TimeOfDayManager {
  public readonly group = new THREE.Group();
  public targetTime: TimeOfDay = 'daytime';

  public readonly sunDir = new THREE.Vector3(0.54, 0.72, 0.43).normalize();
  public readonly sunColor = new THREE.Color('#fff1ce');
  public sunIntensity = 2.25;
  public readonly hemiSky = new THREE.Color('#c2ecff');
  public readonly hemiGround = new THREE.Color('#3b968a');
  public hemiIntensity = 0.95;
  public readonly zenith = new THREE.Color('#2e82e0');
  public readonly midSky = new THREE.Color('#70c6fc');
  public readonly horizon = new THREE.Color('#d6f2ff');
  public readonly fogColor = new THREE.Color('#c7eeff');
  public exposure = 1.08;
  public starAlpha = 0.0;
  public lanternIntensity = 0.85;

  private readonly maxFireflies = 90;
  private fireflyCap = 65;
  private fireflyMesh: THREE.InstancedMesh;
  private fireflyAnchors: { x: number; y: number; z: number; phase: number }[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor() {
    const geo = new THREE.SphereGeometry(0.09, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff07a });
    this.fireflyMesh = new THREE.InstancedMesh(geo, mat, this.maxFireflies);
    this.fireflyMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.fireflyMesh.frustumCulled = false;
    this.fireflyMesh.count = 0;

    for (let i = 0; i < this.maxFireflies; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 8 + Math.random() * 54;
      this.fireflyAnchors.push({
        x: Math.cos(ang) * rad,
        y: 0.8 + Math.random() * 3.4,
        z: Math.sin(ang) * rad,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.group.add(this.fireflyMesh);
  }

  public setFireflyCap(cap: number): void {
    this.fireflyCap = Math.min(this.maxFireflies, Math.max(0, cap));
  }

  public setTime(t: TimeOfDay, instant = false): void {
    this.targetTime = t;
    if (instant) {
      const p = TIME_PROFILES[t];
      this.sunDir.copy(p.sunDir);
      this.sunColor.copy(p.sunColor);
      this.sunIntensity = p.sunIntensity;
      this.hemiSky.copy(p.hemiSky);
      this.hemiGround.copy(p.hemiGround);
      this.hemiIntensity = p.hemiIntensity;
      this.zenith.copy(p.zenith);
      this.midSky.copy(p.midSky);
      this.horizon.copy(p.horizon);
      this.fogColor.copy(p.fogColor);
      this.exposure = p.exposure;
      this.starAlpha = p.starAlpha;
      this.lanternIntensity = p.lanternIntensity;
    }
  }

  public update(dt: number, elapsed: number): void {
    const p = TIME_PROFILES[this.targetTime];
    const a = 1 - Math.exp(-1.6 * dt);

    this.sunDir.lerp(p.sunDir, a).normalize();
    this.sunColor.lerp(p.sunColor, a);
    this.sunIntensity = THREE.MathUtils.lerp(this.sunIntensity, p.sunIntensity, a);
    this.hemiSky.lerp(p.hemiSky, a);
    this.hemiGround.lerp(p.hemiGround, a);
    this.hemiIntensity = THREE.MathUtils.lerp(this.hemiIntensity, p.hemiIntensity, a);
    this.zenith.lerp(p.zenith, a);
    this.midSky.lerp(p.midSky, a);
    this.horizon.lerp(p.horizon, a);
    this.fogColor.lerp(p.fogColor, a);
    this.exposure = THREE.MathUtils.lerp(this.exposure, p.exposure, a);
    this.starAlpha = THREE.MathUtils.lerp(this.starAlpha, p.starAlpha, a);
    this.lanternIntensity = THREE.MathUtils.lerp(this.lanternIntensity, p.lanternIntensity, a);

    // Floating night fireflies
    if (this.starAlpha < 0.15) {
      this.fireflyMesh.count = 0;
      return;
    }

    const active = Math.round(this.fireflyCap * Math.min(1, this.starAlpha));
    for (let i = 0; i < active; i++) {
      const f = this.fireflyAnchors[i];
      const pulse = (Math.sin(elapsed * 3.4 + f.phase) * 0.5 + 0.5) * this.starAlpha;
      this.dummy.position.set(
        f.x + Math.sin(elapsed * 0.8 + f.phase) * 1.4,
        f.y + Math.cos(elapsed * 1.3 + f.phase) * 0.65,
        f.z + Math.cos(elapsed * 0.7 + f.phase) * 1.4,
      );
      this.dummy.scale.setScalar(0.55 + pulse * 0.85);
      this.dummy.updateMatrix();
      this.fireflyMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.fireflyMesh.count = active;
    this.fireflyMesh.instanceMatrix.needsUpdate = true;
  }
}

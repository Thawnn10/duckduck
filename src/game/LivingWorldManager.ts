import * as THREE from 'three';
import { TimeOfDayManager } from './TimeOfDayManager';
import { WeatherManager } from './WeatherManager';

interface BirdAgent {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  radius: number;
  speed: number;
  height: number;
  angle: number;
  phase: number;
}

interface ButterflyAgent {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  center: THREE.Vector3;
  phase: number;
  speed: number;
}

interface SmokePuff {
  active: boolean;
  pos: THREE.Vector3;
  age: number;
  maxAge: number;
  originIdx: number;
}

export class LivingWorldManager {
  public readonly group = new THREE.Group();
  private birds: BirdAgent[] = [];
  private butterflies: ButterflyAgent[] = [];
  private smokePuffs: SmokePuff[] = [];
  private smokeInst!: THREE.InstancedMesh;
  private smokeOrigins: THREE.Vector3[] = [];
  private swayTargets: THREE.Object3D[] = [];
  private lanternMats: THREE.MeshStandardMaterial[] = [];
  private smokeSpawnTimer = 0;
  private readonly maxSmoke = 32;
  private readonly dummy = new THREE.Object3D();
  private readonly butterflyWingGeo = new THREE.BoxGeometry(0.14, 0.02, 0.16);
  private readonly butterflyWingMats = [0xfde047, 0xff85b3, 0x38bdf8, 0xc084fc].map(
    (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
  );

  constructor() {
    this.initBirds();
    this.initSmokePool();
  }

  private initBirds(): void {
    const bodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.7 });
    const wingMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.68, side: THREE.DoubleSide });
    const wingGeo = new THREE.BoxGeometry(0.55, 0.04, 0.24);
    const bodyGeo = new THREE.CapsuleGeometry(0.08, 0.24, 4, 6);
    bodyGeo.rotateX(Math.PI / 2);

    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      const lw = new THREE.Mesh(wingGeo, wingMat);
      lw.position.x = -0.28;
      const rw = new THREE.Mesh(wingGeo, wingMat);
      rw.position.x = 0.28;
      g.add(body, lw, rw);
      this.group.add(g);

      this.birds.push({
        group: g,
        leftWing: lw,
        rightWing: rw,
        radius: 36 + (i % 4) * 18,
        speed: 0.12 + (i % 3) * 0.04,
        height: 19 + (i % 4) * 3.5,
        angle: (i / 9) * Math.PI * 2,
        phase: i * 1.1,
      });
    }
  }

  private initSmokePool(): void {
    const geo = new THREE.IcosahedronGeometry(0.32, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.smokeInst = new THREE.InstancedMesh(geo, mat, this.maxSmoke);
    this.smokeInst.frustumCulled = false;
    this.smokeInst.count = 0;
    this.group.add(this.smokeInst);

    for (let i = 0; i < this.maxSmoke; i++) {
      this.smokePuffs.push({
        active: false,
        pos: new THREE.Vector3(),
        age: 0,
        maxAge: 2.8,
        originIdx: 0,
      });
    }
  }

  public bindMapEnvironment(
    swayTargets: THREE.Object3D[],
    lanternMats: THREE.MeshStandardMaterial[],
    smokeOrigins: THREE.Vector3[],
    flowerCenters: THREE.Vector3[],
  ): void {
    this.swayTargets = swayTargets;
    this.lanternMats = lanternMats;
    this.smokeOrigins = smokeOrigins;
    for (const p of this.smokePuffs) p.active = false;
    this.smokeInst.count = 0;

    for (const b of this.butterflies) b.group.removeFromParent();
    this.butterflies = [];

    const limit = Math.min(12, flowerCenters.length * 2);
    for (let i = 0; i < limit; i++) {
      const center = flowerCenters[i % flowerCenters.length];
      const mat = this.butterflyWingMats[i % this.butterflyWingMats.length];
      const bg = new THREE.Group();
      const lw = new THREE.Mesh(this.butterflyWingGeo, mat);
      lw.position.x = -0.07;
      const rw = new THREE.Mesh(this.butterflyWingGeo, mat);
      rw.position.x = 0.07;
      bg.add(lw, rw);
      this.group.add(bg);
      this.butterflies.push({
        group: bg,
        leftWing: lw,
        rightWing: rw,
        center: center.clone(),
        phase: i * 1.4,
        speed: 1.5 + (i % 3) * 0.4,
      });
    }
  }

  public update(
    dt: number,
    elapsed: number,
    timeMgr: TimeOfDayManager,
    weatherMgr: WeatherManager,
  ): void {
    const stormHide = weatherMgr.rainIntensity > 0.72;

    // 1. Soaring lake birds
    for (const b of this.birds) {
      b.group.visible = !stormHide;
      if (stormHide) continue;
      b.angle += b.speed * dt;
      const x = Math.cos(b.angle) * b.radius;
      const z = Math.sin(b.angle) * b.radius;
      const y = b.height + Math.sin(elapsed * 1.1 + b.phase) * 1.2;
      b.group.position.set(x, y, z);
      b.group.rotation.y = -b.angle;
      const flap = Math.sin(elapsed * 7.8 + b.phase) * 0.55;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // 2. Fluttering butterflies near island & village flowers
    for (const bf of this.butterflies) {
      bf.group.visible = !stormHide && timeMgr.targetTime !== 'night';
      if (!bf.group.visible) continue;
      const t = elapsed * bf.speed + bf.phase;
      bf.group.position.set(
        bf.center.x + Math.cos(t) * 0.9,
        bf.center.y + 0.35 + Math.sin(t * 2.2) * 0.25,
        bf.center.z + Math.sin(t * 0.85) * 0.9,
      );
      bf.group.rotation.y = -t;
      const f = Math.sin(elapsed * 18 + bf.phase) * 0.75;
      bf.leftWing.rotation.z = f;
      bf.rightWing.rotation.z = -f;
    }

    // 3. Gentle wind sway on foliage/reeds
    const windStrength = 0.025 + weatherMgr.windVector.length() * 0.035;
    for (let i = 0; i < this.swayTargets.length; i++) {
      const obj = this.swayTargets[i];
      obj.rotation.z = Math.sin(elapsed * 1.8 + i * 0.9) * windStrength;
    }

    // 4. Village/Island shop lanterns glow warmly at dusk/night
    for (let i = 0; i < this.lanternMats.length; i++) {
      this.lanternMats[i].emissiveIntensity =
        timeMgr.lanternIntensity * (0.95 + Math.sin(elapsed * 4.2 + i) * 0.12);
    }

    // 5. Rising chimney smoke puffs
    if (this.smokeOrigins.length > 0) {
      this.smokeSpawnTimer -= dt;
      if (this.smokeSpawnTimer <= 0) {
        this.smokeSpawnTimer = 0.36;
        const slot = this.smokePuffs.find((p) => !p.active);
        if (slot) {
          const idx = Math.floor(Math.random() * this.smokeOrigins.length);
          const orig = this.smokeOrigins[idx];
          slot.active = true;
          slot.age = 0;
          slot.maxAge = 2.4 + Math.random() * 0.8;
          slot.pos.copy(orig);
        }
      }
    }

    let smokeCount = 0;
    for (const p of this.smokePuffs) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      const prog = p.age / p.maxAge;
      p.pos.y += dt * 1.45;
      p.pos.x += weatherMgr.windVector.x * dt * 0.45;
      p.pos.z += weatherMgr.windVector.y * dt * 0.45;

      this.dummy.position.copy(p.pos);
      const s = (0.55 + prog * 1.45) * (1 - prog * 0.35);
      this.dummy.scale.setScalar(s);
      this.dummy.updateMatrix();
      this.smokeInst.setMatrixAt(smokeCount++, this.dummy.matrix);
    }
    this.smokeInst.count = smokeCount;
    if (smokeCount > 0) this.smokeInst.instanceMatrix.needsUpdate = true;
  }
}

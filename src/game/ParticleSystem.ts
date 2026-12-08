import * as THREE from 'three';

interface DropSlot {
  active: boolean;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  baseScale: number;
  color: THREE.Color;
}

interface RippleSlot {
  active: boolean;
  px: number;
  pz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  color: THREE.Color;
}

/**
 * High-performance GPU-batched InstancedMesh ParticleSystem:
 * renders up to 220 droplets/sparkles/wake particles and 84 water ripples
 * in just 2 draw calls total, with zero per-frame object allocations!
 */
export class ParticleSystem {
  public readonly group = new THREE.Group();

  private readonly maxDropCap = 220;
  private readonly maxRippleCap = 84;
  private activeDropLimit = 160;
  private activeRippleLimit = 64;

  private dropMesh: THREE.InstancedMesh;
  private rippleMesh: THREE.InstancedMesh;
  private drops: DropSlot[] = [];
  private ripples: RippleSlot[] = [];

  private readonly dummy = new THREE.Object3D();
  private readonly scratchColor = new THREE.Color();
  public activeCount = 0;

  constructor() {
    const dropGeo = new THREE.SphereGeometry(0.11, 7, 5);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, this.maxDropCap);
    this.dropMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.dropMesh.frustumCulled = false;

    const ringGeo = new THREE.RingGeometry(0.42, 0.62, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rippleMesh = new THREE.InstancedMesh(ringGeo, ringMat, this.maxRippleCap);
    this.rippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rippleMesh.frustumCulled = false;

    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();

    for (let i = 0; i < this.maxDropCap; i++) {
      this.dropMesh.setMatrixAt(i, this.dummy.matrix);
      this.dropMesh.setColorAt(i, this.scratchColor.setHex(0xffffff));
      this.drops.push({
        active: false,
        px: 0,
        py: -20,
        pz: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        gravity: 13,
        baseScale: 1,
        color: new THREE.Color(0xffffff),
      });
    }

    for (let i = 0; i < this.maxRippleCap; i++) {
      this.rippleMesh.setMatrixAt(i, this.dummy.matrix);
      this.rippleMesh.setColorAt(i, this.scratchColor.setHex(0xe8fbff));
      this.ripples.push({
        active: false,
        px: 0,
        pz: 0,
        life: 0,
        maxLife: 0.9,
        startScale: 0.4,
        endScale: 2.1,
        color: new THREE.Color(0xe8fbff),
      });
    }

    this.dropMesh.count = 0;
    this.rippleMesh.count = 0;
    this.group.add(this.dropMesh, this.rippleMesh);
  }

  public setPoolCaps(maxDrops: number, maxRipples: number): void {
    this.activeDropLimit = Math.min(this.maxDropCap, maxDrops);
    this.activeRippleLimit = Math.min(this.maxRippleCap, maxRipples);
  }

  private spawnDrop(
    px: number,
    py: number,
    pz: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    scale: number,
    maxLife: number,
    gravity = 13,
  ): void {
    for (let i = 0; i < this.activeDropLimit; i++) {
      const p = this.drops[i];
      if (!p.active) {
        p.active = true;
        p.px = px;
        p.py = py;
        p.pz = pz;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.life = 0;
        p.maxLife = maxLife;
        p.gravity = gravity;
        p.baseScale = scale;
        p.color.setHex(colorHex);
        return;
      }
    }
  }

  public spawnRipple(
    x: number,
    z: number,
    startScale = 0.45,
    endScale = 2.1,
    maxLife = 0.9,
    colorHex = 0xe8fbff,
  ): void {
    for (let i = 0; i < this.activeRippleLimit; i++) {
      const r = this.ripples[i];
      if (!r.active) {
        r.active = true;
        r.px = x;
        r.pz = z;
        r.life = 0;
        r.maxLife = maxLife;
        r.startScale = startScale;
        r.endScale = endScale;
        r.color.setHex(colorHex);
        return;
      }
    }
  }

  public spawnWaterSplash(pos: THREE.Vector3, count = 14): void {
    this.spawnRipple(pos.x, pos.z, 0.48, 2.85, 0.88, 0xffffff);
    const colors = [0xffffff, 0xcdf5ff, 0x8be4ff];
    const py = Math.max(0.14, pos.y);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.5 + Math.random() * 2.8;
      this.spawnDrop(
        pos.x,
        py,
        pos.z,
        Math.cos(ang) * spd,
        3.1 + Math.random() * 3.1,
        Math.sin(ang) * spd,
        colors[i % colors.length],
        0.85 + Math.random() * 0.7,
        0.48 + Math.random() * 0.24,
        14.2,
      );
    }
  }

  public spawnSparkleBurst(pos: THREE.Vector3, count = 12): void {
    const colors = [0xffe066, 0xffbe2e, 0xfff8c9, 0x6ee7b7];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.5;
      this.spawnDrop(
        pos.x,
        pos.y + 0.5,
        pos.z,
        Math.cos(ang) * spd,
        2.6 + Math.random() * 2.8,
        Math.sin(ang) * spd,
        colors[i % colors.length],
        0.95 + Math.random() * 0.7,
        0.6 + Math.random() * 0.3,
        6.2,
      );
    }
  }

  public spawnCatchTrailSparkle(pos: THREE.Vector3, isRare: boolean): void {
    this.spawnDrop(
      pos.x,
      pos.y,
      pos.z,
      (Math.random() - 0.5) * 0.4,
      0.5 + Math.random() * 0.5,
      (Math.random() - 0.5) * 0.4,
      isRare ? 0xffe047 : 0xdff8ff,
      isRare ? 1.1 : 0.72,
      0.38,
      1.8,
    );
  }

  public spawnCosmeticTrail(pos: THREE.Vector3, trailId: string): void {
    if (trailId === 'none') return;
    const hex =
      trailId === 'aqua_foam'
        ? 0x38bdf8
        : trailId === 'sakura_petals'
        ? 0xf9a8d4
        : 0xfacc15;
    this.spawnDrop(
      pos.x + (Math.random() - 0.5) * 0.35,
      0.16,
      pos.z + (Math.random() - 0.5) * 0.35,
      (Math.random() - 0.5) * 0.65,
      0.7 + Math.random() * 0.6,
      (Math.random() - 0.5) * 0.65,
      hex,
      trailId === 'golden_spark' ? 0.95 : 0.78,
      0.52,
      2.4,
    );
  }

  public spawnRareAmbientSparkle(pos: THREE.Vector3): void {
    this.spawnDrop(
      pos.x + (Math.random() - 0.5) * 0.75,
      pos.y + 0.6,
      pos.z + (Math.random() - 0.5) * 0.75,
      (Math.random() - 0.5) * 0.65,
      1.25 + Math.random() * 0.85,
      (Math.random() - 0.5) * 0.65,
      0xffe45e,
      0.85,
      0.58,
      1.1,
    );
  }

  public spawnWakeFoam(pos: THREE.Vector3): void {
    this.spawnDrop(
      pos.x,
      pos.y,
      pos.z,
      (Math.random() - 0.5) * 0.65,
      0.32 + Math.random() * 0.38,
      (Math.random() - 0.5) * 0.65,
      0xedfaff,
      0.95 + Math.random() * 0.55,
      0.45,
      2.1,
    );
  }

  public clearAll(): void {
    for (const d of this.drops) d.active = false;
    for (const r of this.ripples) r.active = false;
    this.dropMesh.count = 0;
    this.rippleMesh.count = 0;
    this.activeCount = 0;
  }

  public update(dt: number): void {
    let dCount = 0;
    for (let i = 0; i < this.activeDropLimit; i++) {
      const p = this.drops[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.px += p.vx * dt;
      p.py += p.vy * dt;
      p.pz += p.vz * dt;
      const t = p.life / p.maxLife;
      const sc = p.baseScale * (1 - t * 0.85);
      this.dummy.position.set(p.px, p.py, p.pz);
      this.dummy.scale.setScalar(sc);
      this.dummy.updateMatrix();
      this.dropMesh.setMatrixAt(dCount, this.dummy.matrix);
      this.dropMesh.setColorAt(dCount, p.color);
      dCount++;
    }
    this.dropMesh.count = dCount;
    if (dCount > 0) {
      this.dropMesh.instanceMatrix.needsUpdate = true;
      if (this.dropMesh.instanceColor) this.dropMesh.instanceColor.needsUpdate = true;
    }

    let rCount = 0;
    for (let i = 0; i < this.activeRippleLimit; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        continue;
      }
      const t = r.life / r.maxLife;
      const sc = THREE.MathUtils.lerp(r.startScale, r.endScale, 1 - Math.pow(1 - t, 2));
      const fade = 1 - t;
      this.dummy.position.set(r.px, 0.13, r.pz);
      this.dummy.scale.set(sc, Math.max(0.05, fade), sc);
      this.dummy.updateMatrix();
      this.rippleMesh.setMatrixAt(rCount, this.dummy.matrix);
      this.scratchColor.copy(r.color).multiplyScalar(0.5 + 0.5 * fade);
      this.rippleMesh.setColorAt(rCount, this.scratchColor);
      rCount++;
    }
    this.rippleMesh.count = rCount;
    if (rCount > 0) {
      this.rippleMesh.instanceMatrix.needsUpdate = true;
      if (this.rippleMesh.instanceColor) this.rippleMesh.instanceColor.needsUpdate = true;
    }

    this.activeCount = dCount + rCount;
  }
}

import * as THREE from 'three';
import { BoatId, FLAG_CATALOG, FlagId, MapId } from '../types/game';
import { BoatManager, BoatSlot } from './BoatManager';
import { BoatControlVector } from './MobileInputManager';
import { getWaterHeight } from './LakeEnvironment';
import { BoatMeshHandles } from './models/BoatModels';
import { buildCaptainModel, CaptainParts } from './models/CaptainModel';

export class BoatPhysicsController {
  public readonly group = new THREE.Group();
  public readonly visualPivot = new THREE.Group();
  public readonly velocity = new THREE.Vector3();
  public readonly position = new THREE.Vector3(0, 0, 17);
  public yaw = 0;
  public speed = 0;
  public angularVelocity = 0;

  private readonly boatMgr: BoatManager;
  private boatParts!: BoatMeshHandles;
  private captain!: CaptainParts;
  private slots: BoatSlot[] = [];
  private currentBoatId: BoatId = 'classic';
  private upgradeLevel = 1;

  private oarPhase = 0;
  private joltVelocity = 0;
  private joltOffset = 0;
  private collisionCooldown = 0;
  private stuckTimer = 0;
  private celebrateTimer = 0;
  private waveRockTimer = 0;
  private sternFlagGroup: THREE.Group | null = null;
  private sternFlagCloth: THREE.Mesh | null = null;
  private equippedFlagId: FlagId = 'none';
  private readonly tmpVec = new THREE.Vector3();

  constructor(boatMgr: BoatManager, initialBoat: BoatId = 'classic', upgradeLv = 1) {
    this.boatMgr = boatMgr;
    this.currentBoatId = initialBoat;
    this.upgradeLevel = upgradeLv;

    this.group.add(this.visualPivot);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    this.boatParts = this.boatMgr.buildBoatRig(initialBoat);
    this.visualPivot.add(this.boatParts.root);

    this.captain = buildCaptainModel();
    this.repositionCaptainForBoat(initialBoat);
    this.visualPivot.add(this.captain.root);

    this.slots = this.boatMgr.generateSlotsForBoat(initialBoat);
  }

  private repositionCaptainForBoat(id: BoatId): void {
    if (id === 'classic') this.captain.root.position.set(0, 0.58, 0.5);
    else if (id === 'fishing') this.captain.root.position.set(0, 0.64, 0.55);
    else if (id === 'reinforced') this.captain.root.position.set(0, 0.66, 0.56);
    else if (id === 'catamaran') this.captain.root.position.set(0, 0.92, 0.62);
    else this.captain.root.position.set(0, 0.7, 0.62);
  }

  public getNetHandMount(): THREE.Object3D {
    return this.captain.handAnchor;
  }

  public getCapacity(): number {
    const base = this.boatMgr.getBoatInfo(this.currentBoatId).capacity;
    return base + (this.upgradeLevel - 1) * 2;
  }

  public getStabilityFactor(): number {
    const base = this.boatMgr.getBoatInfo(this.currentBoatId).stabilityFactor;
    return base * (1 + (this.upgradeLevel - 1) * 0.12);
  }

  public getColliderRadius(): number {
    return this.boatMgr.getBoatInfo(this.currentBoatId).colliderRadius;
  }

  public getCameraFraming(): { dist: number; height: number } {
    const info = this.boatMgr.getBoatInfo(this.currentBoatId);
    return { dist: info.cameraDist, height: info.cameraHeight };
  }

  public setBoat(id: BoatId, upgradeLv: number): void {
    this.upgradeLevel = upgradeLv;
    if (this.currentBoatId === id) {
      this.slots = this.boatMgr.generateSlotsForBoat(id);
      return;
    }
    this.currentBoatId = id;
    this.visualPivot.remove(this.boatParts.root);
    this.boatParts = this.boatMgr.buildBoatRig(id);
    this.visualPivot.add(this.boatParts.root);
    this.repositionCaptainForBoat(id);
    this.slots = this.boatMgr.generateSlotsForBoat(id);
    this.setFlag(this.equippedFlagId);
  }

  public setFlag(flagId: FlagId): void {
    this.equippedFlagId = flagId;
    if (this.sternFlagGroup) {
      this.visualPivot.remove(this.sternFlagGroup);
      this.sternFlagGroup.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry?.dispose();
          const m = o.material;
          if (m && !Array.isArray(m)) m.dispose();
        }
      });
      this.sternFlagGroup = null;
      this.sternFlagCloth = null;
    }
    if (flagId === 'none') return;
    const info = FLAG_CATALOG.find((f) => f.id === flagId);
    if (!info) return;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6),
      new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.72 }),
    );
    pole.position.set(-0.48, 1.05, 1.55);
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.36, 0.64),
      new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.42 }),
    );
    cloth.position.set(-0.48, 1.52, 1.88);
    g.add(pole, cloth);
    this.visualPivot.add(g);
    this.sternFlagGroup = g;
    this.sternFlagCloth = cloth;
  }

  public triggerWaveRock(durationSec = 2.6): void {
    this.waveRockTimer = Math.max(this.waveRockTimer, durationSec);
  }

  public allocateSlot(duckId: number): BoatSlot | null {
    const free = this.slots.find((s) => s.occupiedBy === null);
    if (!free) return null;
    free.occupiedBy = duckId;
    return free;
  }

  public releaseSlot(duckId: number): void {
    for (const s of this.slots) {
      if (s.occupiedBy === duckId) s.occupiedBy = null;
    }
  }

  public clearSlots(): void {
    for (const s of this.slots) s.occupiedBy = null;
  }

  public triggerLandingJolt(strength = 0.24): void {
    const mass = this.boatMgr.getBoatInfo(this.currentBoatId).mass;
    this.joltVelocity -= (strength * 4.4) / Math.sqrt(mass);
  }

  public triggerCelebrate(): void {
    this.celebrateTimer = 0.72;
  }

  public handleCollision(
    normalX: number,
    normalZ: number,
    penetration: number,
    dt: number,
  ): { hardImpact: boolean } {
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);

    // Project horizontal velocity onto tangent so the boat slides smoothly along obstacles
    const vDotN = this.velocity.x * normalX + this.velocity.z * normalZ;
    let vx = this.velocity.x;
    let vz = this.velocity.z;
    if (vDotN < 0) {
      vx -= normalX * vDotN;
      vz -= normalZ * vDotN;
    }

    const fwdDotN = fwdX * normalX + fwdZ * normalZ;
    // Gently steer the bow around round obstacles when ramming nearly head-on:
    // d(fwd)/d(yaw) = (fwdZ, -fwdX), so dot with outward normal gives deflection sign.
    if (fwdDotN < -0.55 && this.speed > 0.4) {
      const turnTowardOutward = fwdZ * normalX - fwdX * normalZ;
      const steerSign = turnTowardOutward >= 0 ? 1 : -1;
      this.yaw += steerSign * Math.max(0.06, dt * 1.8);
      this.angularVelocity = THREE.MathUtils.clamp(this.angularVelocity + steerSign * 1.6, -3.2, 3.2);
    }

    let hardImpact = false;
    if (this.collisionCooldown <= 0 && -vDotN > 2.4) {
      hardImpact = true;
      this.collisionCooldown = 0.42;
      this.joltVelocity = Math.max(-1.35, this.joltVelocity - Math.min(0.42, -vDotN * 0.08));
    }

    if (fwdDotN < -0.78 && vDotN < -1.2) {
      this.speed = -Math.min(1.4, -vDotN * 0.18);
    } else {
      const tangentSpeed = vx * fwdX + vz * fwdZ;
      this.speed = tangentSpeed * 0.88;
    }
    this.velocity.set(vx * 0.9, 0, vz * 0.9);

    if (penetration > 0.05) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 0.35) {
        this.position.x += normalX * 0.35;
        this.position.z += normalZ * 0.35;
        this.speed = 0;
        this.stuckTimer = 0;
      }
    }

    return { hardImpact };
  }

  public applyCaptainNetPose(twistRad: number, rightArmPitch: number, rightArmYaw: number): void {
    this.captain.torsoPivot.rotation.y = twistRad;
    this.captain.rightArmPivot.rotation.x = rightArmPitch;
    this.captain.rightArmPivot.rotation.y = rightArmYaw;
  }

  public getBowTieWorld(out = this.tmpVec): THREE.Vector3 {
    this.visualPivot.updateMatrixWorld(true);
    return out.copy(this.boatParts.bowTiePoint).applyMatrix4(this.visualPivot.matrixWorld);
  }

  public resetAtDock(): void {
    this.position.set(0, 0, 17);
    this.velocity.set(0, 0, 0);
    this.speed = 0;
    this.angularVelocity = 0;
    this.yaw = 0;
    this.joltOffset = 0;
    this.joltVelocity = 0;
    this.collisionCooldown = 0;
    this.stuckTimer = 0;
    this.celebrateTimer = 0;
    this.clearSlots();
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
    this.visualPivot.rotation.set(0, 0, 0);
  }

  public placeAtSpawn(x: number, z: number, yaw: number, clearDucks = false): void {
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.speed = 0;
    this.angularVelocity = 0;
    this.yaw = yaw;
    this.joltOffset = 0;
    this.joltVelocity = 0;
    this.collisionCooldown = 0;
    this.stuckTimer = 0;
    if (clearDucks) {
      this.clearSlots();
    }
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;
    this.visualPivot.rotation.set(0, 0, 0);
  }

  public getWakeOriginsWorld(outL: THREE.Vector3, outR: THREE.Vector3): void {
    const beam = this.getColliderRadius() * 0.56;
    const sternZ = this.getColliderRadius() * 1.25;
    outL.set(-beam, 0.08, sternZ).applyMatrix4(this.group.matrixWorld);
    outR.set(beam, 0.08, sternZ).applyMatrix4(this.group.matrixWorld);
  }

  public getGunwaleSplashWorld(out = this.tmpVec): THREE.Vector3 {
    const side = Math.random() > 0.5 ? 1 : -1;
    const beam = this.getColliderRadius() * 0.85;
    return out.set(side * beam, 0.25, (Math.random() - 0.5) * 2.4).applyMatrix4(this.group.matrixWorld);
  }

  public update(
    dt: number,
    elapsed: number,
    input: BoatControlVector,
    sensitivity: number,
    onboardCount: number,
    stability: number,
    waveAmp: number,
    windVec: THREE.Vector2,
    mapId: MapId,
    speedBonusMult = 1.0,
  ): void {
    const info = this.boatMgr.getBoatInfo(this.currentBoatId);
    const cap = this.getCapacity();
    const loadRatio = Math.min(1, onboardCount / Math.max(1, cap));
    const upgSpeedMult = (1 + (this.upgradeLevel - 1) * 0.07) * speedBonusMult;

    const maxForward = (info.maxSpeed * upgSpeedMult) - loadRatio * 2.1;
    const maxReverse = maxForward * 0.44;
    const accel = info.accel * upgSpeedMult;

    // Frozen Lake offers slipperier water drag!
    const dragRate = mapId === 'frozen_lake' ? 1.85 : 3.35 / Math.sqrt(info.mass);

    if (Math.abs(input.throttle) > 0.02) {
      this.speed += input.throttle * accel * dt;
    } else {
      this.speed *= Math.exp(-dragRate * dt);
    }
    this.speed = Math.max(-maxReverse, Math.min(maxForward, this.speed));

    const turnAuthority = info.turnRate * sensitivity * (1 + (this.upgradeLevel - 1) * 0.05);
    const targetAngVel = input.steer * turnAuthority * (this.speed < -0.5 ? -0.85 : 1.0);
    const turnLag = (9.0 / Math.sqrt(info.mass)) * (mapId === 'frozen_lake' ? 0.68 : 1.0);
    this.angularVelocity += (targetAngVel - this.angularVelocity) * Math.min(1, dt * turnLag);
    this.yaw += this.angularVelocity * dt;

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);

    // Subtle wind drift in windy/stormy conditions
    const windPush = 0.65 / info.mass;
    this.velocity.set(
      fwdX * this.speed + windVec.x * windPush,
      0,
      fwdZ * this.speed + windVec.y * windPush,
    );
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    this.collisionCooldown = Math.max(0, this.collisionCooldown - dt);
    this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);

    const waveY = getWaterHeight(this.position.x, this.position.z, elapsed, waveAmp);
    const draftSink = Math.min(0.18, (loadRatio * 0.16) / info.mass);
    this.joltVelocity += (-this.joltOffset * 48 - this.joltVelocity * 7.5) * dt;
    this.joltVelocity = THREE.MathUtils.clamp(this.joltVelocity, -2.2, 2.2);
    this.joltOffset += this.joltVelocity * dt;
    this.joltOffset = THREE.MathUtils.clamp(this.joltOffset, -0.22, 0.24);

    this.position.y = waveY - draftSink + this.joltOffset;
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    const pitchTarget =
      (this.speed / Math.max(1, maxForward)) * 0.072 +
      Math.sin(elapsed * 1.9 + this.position.z * 0.3) * 0.022 * waveAmp;
    const overloadFactor = Math.max(0, (100 - stability) / 100);
    if (this.waveRockTimer > 0) this.waveRockTimer = Math.max(0, this.waveRockTimer - dt);
    const rockBoost = this.waveRockTimer > 0 ? Math.sin(elapsed * 14.0) * 0.16 : 0;
    const wobble =
      Math.sin(elapsed * (2.6 + overloadFactor * 3.1)) *
      (0.022 * waveAmp + (overloadFactor * 0.15) / info.stabilityFactor) +
      rockBoost;
    const bankTarget = -(this.angularVelocity * 0.078) / info.stabilityFactor + wobble;

    if (this.sternFlagCloth) {
      this.sternFlagCloth.rotation.y = Math.sin(elapsed * (6.2 + Math.abs(this.speed) * 0.6)) * 0.28;
    }

    this.visualPivot.rotation.x += (pitchTarget - this.visualPivot.rotation.x) * Math.min(1, dt * 7);
    this.visualPivot.rotation.z += (bankTarget - this.visualPivot.rotation.z) * Math.min(1, dt * 7);

    // Lantern pendulum swing
    this.boatParts.lanternPivot.rotation.z = -this.visualPivot.rotation.z * 1.8 + Math.sin(elapsed * 3.1) * 0.06;
    this.boatParts.lanternPivot.rotation.x = this.visualPivot.rotation.x * 1.4;
    this.boatParts.lanternGlowMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 5.2) * 0.2;

    // Captain expressive animation
    const activity = Math.max(Math.abs(input.throttle), Math.abs(input.steer) * 0.65);
    this.oarPhase += dt * (activity > 0.05 ? 4.8 + activity * 4.5 : 0.85);

    this.captain.torsoPivot.rotation.z = -this.angularVelocity * 0.09 - wobble * 0.45;
    this.captain.torsoPivot.rotation.x = Math.sin(this.oarPhase) * 0.08 * activity;
    this.captain.headPivot.rotation.y = THREE.MathUtils.lerp(
      this.captain.headPivot.rotation.y,
      this.angularVelocity * 0.22 + Math.sin(elapsed * 1.1) * 0.06,
      Math.min(1, dt * 6),
    );

    if (this.celebrateTimer > 0) {
      this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
      const lift = Math.sin((this.celebrateTimer / 0.72) * Math.PI);
      this.captain.leftArmPivot.rotation.x = -lift * 1.85;
      this.captain.leftArmPivot.rotation.z = lift * 0.35;
      this.captain.headPivot.rotation.x = -lift * 0.18;
    } else {
      this.captain.leftArmPivot.rotation.x = Math.sin(this.oarPhase) * 0.32 * activity - 0.1;
      this.captain.leftArmPivot.rotation.z = 0.06;
      this.captain.headPivot.rotation.x = Math.sin(elapsed * 2.1) * 0.03;
    }

    const strokeScale = 0.08 + activity * 0.44;
    const leftSign = input.steer > 0.2 ? 0.55 : 1.0;
    const rightSign = input.steer < -0.2 ? 0.55 : 1.0;
    this.boatParts.leftOarPivot.rotation.y = Math.sin(this.oarPhase) * strokeScale * leftSign;
    this.boatParts.leftOarPivot.rotation.z = Math.cos(this.oarPhase) * 0.2 * activity + 0.14;
    this.boatParts.rightOarPivot.rotation.y = -Math.sin(this.oarPhase) * strokeScale * rightSign;
    this.boatParts.rightOarPivot.rotation.z = -Math.cos(this.oarPhase) * 0.2 * activity - 0.14;
  }
}

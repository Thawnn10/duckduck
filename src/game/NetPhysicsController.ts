import * as THREE from 'three';
import { NetId, NetInfo } from '../types/game';
import { NetMeshHandles } from './models/NetModels';
import { NetManager } from './NetManager';

type NetPhase = 'idle' | 'prepare' | 'swing' | 'catch' | 'lift' | 'miss' | 'return';

export class NetPhysicsController {
  public readonly pivot = new THREE.Group();
  private readonly netMgr: NetManager;
  private parts!: NetMeshHandles;
  private phase: NetPhase = 'idle';
  private phaseTime = 0;
  private cooldown = 0;
  private currentNetId: NetId = 'basic';
  private scoopCheckPending = false;
  private bagSpringVel = 0;
  private bagSpringPos = 0;

  public captainTwist = 0;
  public captainArmPitch = 0;
  public captainArmYaw = 0;

  public onScoopPeak?: () => boolean;
  public onMissSplash?: (worldPos: THREE.Vector3) => void;

  constructor(netMgr: NetManager, initialNet: NetId = 'basic') {
    this.netMgr = netMgr;
    this.currentNetId = initialNet;
    this.parts = this.netMgr.buildNetRig(initialNet);
    this.pivot.add(this.parts.root);
    this.applyIdlePose(0);
  }

  public getNetInfo(): NetInfo {
    return this.netMgr.getNetInfo(this.currentNetId);
  }

  public setNet(id: NetId): void {
    if (this.currentNetId === id) return;
    this.currentNetId = id;
    this.pivot.remove(this.parts.root);
    this.parts = this.netMgr.buildNetRig(id);
    this.pivot.add(this.parts.root);
  }

  private applyIdlePose(elapsed: number): void {
    const sway = Math.sin(elapsed * 2.1) * 0.035;
    // Slight outward cant ensures even Wide/Double-Hoop nets never clip the boat gunwale or captain!
    this.pivot.rotation.set(0.3 + sway, -0.34, -0.14);
    this.pivot.position.set(0, 0, 0);
    this.captainTwist = 0;
    this.captainArmPitch = -0.05 + sway * 0.5;
    this.captainArmYaw = -0.12;
  }

  public trySwing(): boolean {
    if (this.phase !== 'idle' || this.cooldown > 0) return false;
    this.phase = 'prepare';
    this.phaseTime = 0;
    this.cooldown = this.getNetInfo().cooldown;
    this.scoopCheckPending = true;
    return true;
  }

  public getCooldownRatio(): number {
    const total = this.getNetInfo().cooldown;
    return Math.max(0, Math.min(1, this.cooldown / Math.max(0.1, total)));
  }

  public getHoopWorldPosition(out = new THREE.Vector3()): THREE.Vector3 {
    this.parts.root.updateMatrixWorld(true);
    return out.copy(this.parts.hoopCenterLocal).applyMatrix4(this.parts.root.matrixWorld);
  }

  public getCatchZoneWorld(boatGroup: THREE.Object3D, out = new THREE.Vector3()): THREE.Vector3 {
    boatGroup.updateMatrixWorld(true);
    const reach = this.getNetInfo().catchReach;
    return out.set(0.35, 0.1, -reach).applyMatrix4(boatGroup.matrixWorld);
  }

  public update(dt: number, elapsed: number): void {
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }

    this.phaseTime += dt;
    const info = this.getNetInfo();

    this.bagSpringVel += (-this.bagSpringPos * 62 - this.bagSpringVel * 8.5) * dt;
    this.bagSpringPos += this.bagSpringVel * dt;
    this.parts.bagPivot.rotation.x = this.bagSpringPos * 0.35;
    this.parts.bagPivot.scale.set(
      1 + this.bagSpringPos * 0.12,
      1 - this.bagSpringPos * 0.08,
      1 + this.bagSpringPos * 0.12,
    );

    if (this.phase === 'idle') {
      this.applyIdlePose(elapsed);
      return;
    }

    if (this.phase === 'prepare') {
      const t = Math.min(1, this.phaseTime / 0.065);
      const ease = 1 - Math.pow(1 - t, 2);
      this.pivot.rotation.set(
        THREE.MathUtils.lerp(0.3, 0.65, ease),
        THREE.MathUtils.lerp(-0.34, -0.48, ease),
        THREE.MathUtils.lerp(-0.14, -0.24, ease),
      );
      this.captainTwist = THREE.MathUtils.lerp(0, -0.22, ease);
      this.captainArmPitch = THREE.MathUtils.lerp(-0.05, -0.35, ease);
      this.captainArmYaw = THREE.MathUtils.lerp(-0.12, -0.24, ease);
      if (t >= 1) {
        this.phase = 'swing';
        this.phaseTime = 0;
        this.bagSpringVel += 2.2;
      }
      return;
    }

    if (this.phase === 'swing') {
      const t = Math.min(1, this.phaseTime / info.swingDuration);
      const ease = 1 - Math.pow(1 - t, 3);
      this.pivot.rotation.set(
        THREE.MathUtils.lerp(0.65, -0.42, ease),
        THREE.MathUtils.lerp(-0.48, 0.12, ease),
        THREE.MathUtils.lerp(-0.24, 0.06, ease),
      );
      this.pivot.position.z = THREE.MathUtils.lerp(0, -0.46, ease);
      this.captainTwist = THREE.MathUtils.lerp(-0.22, 0.28, ease);
      this.captainArmPitch = THREE.MathUtils.lerp(-0.35, 0.38, ease);
      this.captainArmYaw = THREE.MathUtils.lerp(-0.24, 0.16, ease);

      if (t >= 0.72 && this.scoopCheckPending) {
        this.scoopCheckPending = false;
        const hit = this.onScoopPeak ? this.onScoopPeak() : false;
        if (hit) {
          this.phase = 'catch';
          this.phaseTime = 0;
          this.bagSpringVel -= 6.5;
        }
      }

      if (t >= 1 && this.phase === 'swing') {
        if (this.onMissSplash) this.onMissSplash(this.getHoopWorldPosition());
        this.phase = 'miss';
        this.phaseTime = 0;
        this.bagSpringVel += 3.0;
      }
      return;
    }

    if (this.phase === 'catch') {
      const t = Math.min(1, this.phaseTime / 0.1);
      this.pivot.rotation.x = THREE.MathUtils.lerp(-0.42, 0.14, t);
      this.captainArmPitch = THREE.MathUtils.lerp(0.38, -0.18, t);
      if (t >= 1) {
        this.phase = 'lift';
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === 'lift' || this.phase === 'miss') {
      const dur = this.phase === 'lift' ? 0.2 : 0.19;
      const t = Math.min(1, this.phaseTime / dur);
      const ease = 1 - Math.pow(1 - t, 2);
      const startX = this.phase === 'lift' ? 0.14 : -0.42;
      this.pivot.rotation.set(
        THREE.MathUtils.lerp(startX, 0.3, ease),
        THREE.MathUtils.lerp(0.12, -0.34, ease),
        THREE.MathUtils.lerp(0.06, -0.14, ease),
      );
      this.pivot.position.z = THREE.MathUtils.lerp(-0.46, 0, ease);
      this.captainTwist = THREE.MathUtils.lerp(0.28, 0, ease);
      this.captainArmPitch = THREE.MathUtils.lerp(this.phase === 'lift' ? -0.18 : 0.38, -0.05, ease);
      this.captainArmYaw = THREE.MathUtils.lerp(0.16, -0.12, ease);
      if (t >= 1) {
        this.phase = 'return';
        this.phaseTime = 0;
      }
      return;
    }

    if (this.phase === 'return') {
      this.phase = 'idle';
      this.phaseTime = 0;
    }
  }
}

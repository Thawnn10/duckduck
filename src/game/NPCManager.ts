import * as THREE from 'three';
import { NPCId } from '../types/game';
import { buildSculptedNPC, SculptedNPCParts } from './models/NPCModels';

export interface ActiveNPCEntry {
  id: NPCId;
  parts: SculptedNPCParts;
  baseFacingYaw: number;
  interactX: number;
  interactZ: number;
  interactRadius: number;
  phase: number;
  celebrateTimer: number;
  talking: boolean;
}

export class NPCManager {
  public readonly group = new THREE.Group();
  private npcs: ActiveNPCEntry[] = [];
  private readonly tmpVec = new THREE.Vector3();

  public spawnForMap(
    mounts: Partial<Record<NPCId, { pos: THREE.Vector3; facingYaw: number }>>,
    interactZones: { id: NPCId; x: number; z: number; radius: number }[],
  ): void {
    this.clear();
    const ids: NPCId[] = ['boat_builder', 'net_maker', 'duck_trader'];
    ids.forEach((id, idx) => {
      const m = mounts[id];
      const zone = interactZones.find((z) => z.id === id);
      if (!m || !zone) return;

      const parts = buildSculptedNPC(id);
      parts.root.position.copy(m.pos);
      parts.root.rotation.y = m.facingYaw;
      this.group.add(parts.root);

      this.npcs.push({
        id,
        parts,
        baseFacingYaw: m.facingYaw,
        interactX: zone.x,
        interactZ: zone.z,
        interactRadius: zone.radius,
        phase: idx * 2.1,
        celebrateTimer: 0,
        talking: false,
      });
    });
  }

  public setTalking(npcId: NPCId | null): void {
    for (const n of this.npcs) {
      n.talking = n.id === npcId;
    }
  }

  public triggerCelebrate(npcId: NPCId): void {
    const npc = this.npcs.find((n) => n.id === npcId);
    if (npc) npc.celebrateTimer = 1.25;
  }

  public findClosestInteractableNPC(boatPos: THREE.Vector3): NPCId | null {
    let bestId: NPCId | null = null;
    let bestDist = Infinity;
    for (const n of this.npcs) {
      const dZone = Math.hypot(boatPos.x - n.interactX, boatPos.z - n.interactZ);
      const dBody = Math.hypot(
        boatPos.x - n.parts.root.position.x,
        boatPos.z - n.parts.root.position.z,
      );
      const d = Math.min(dZone, dBody - 1.5);
      if (d <= n.interactRadius && d < bestDist) {
        bestDist = d;
        bestId = n.id;
      }
    }
    return bestId;
  }

  public getInteractPos(id: NPCId): THREE.Vector3 | null {
    const n = this.npcs.find((x) => x.id === id);
    if (!n) return null;
    return this.tmpVec.copy(n.parts.root.position);
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    for (const n of this.npcs) {
      const p = n.parts;
      const distPlayer = Math.hypot(
        playerPos.x - p.root.position.x,
        playerPos.z - p.root.position.z,
      );

      // Cull distant NPC skeletal updates cleanly beyond 62m
      if (distPlayer > 62 && !n.talking && n.celebrateTimer <= 0) {
        continue;
      }

      // Gentle breathing & subtle weight-shift idle
      p.torsoPivot.position.y = 0.56 + Math.sin(elapsed * 2.3 + n.phase) * 0.025;
      p.torsoPivot.rotation.z = Math.sin(elapsed * 1.4 + n.phase) * 0.032;

      // Periodic blink every ~4s
      const blinkCycle = (elapsed + n.phase * 1.3) % 4.2;
      const eyeScaleY = blinkCycle < 0.14 ? 0.12 : 1.0;
      p.leftEye.scale.y = eyeScaleY;
      p.rightEye.scale.y = eyeScaleY;

      // Smoothly turn body/head toward player when boat approaches
      if (distPlayer < 16 || n.talking) {
        const targetYaw = Math.atan2(
          playerPos.x - p.root.position.x,
          playerPos.z - p.root.position.z,
        );
        let diff = targetYaw - p.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.root.rotation.y += diff * Math.min(1, dt * 4.5);
        p.headPivot.rotation.y = THREE.MathUtils.clamp(diff * 0.45, -0.45, 0.45);
      } else {
        let diff = n.baseFacingYaw - p.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.root.rotation.y += diff * Math.min(1, dt * 2.5);
        p.headPivot.rotation.y = Math.sin(elapsed * 0.9 + n.phase) * 0.2;
      }

      if (n.celebrateTimer > 0) {
        n.celebrateTimer = Math.max(0, n.celebrateTimer - dt);
        const hop = Math.abs(Math.sin((n.celebrateTimer / 1.25) * Math.PI * 3));
        p.torsoPivot.position.y = 0.56 + hop * 0.24;
        p.leftArmPivot.rotation.x = -2.2 + hop * 0.4;
        p.rightArmPivot.rotation.x = -2.2 + hop * 0.4;
      } else if (n.talking) {
        p.leftArmPivot.rotation.x = -0.65 + Math.sin(elapsed * 7.2) * 0.35;
        p.rightArmPivot.rotation.x = -0.5 + Math.cos(elapsed * 6.4) * 0.28;
        p.headPivot.rotation.x = Math.sin(elapsed * 4.2) * 0.08;
      } else if (distPlayer < 9.5) {
        // Friendly greeting wave when boat nears shop
        p.leftArmPivot.rotation.x = -2.05;
        p.leftArmPivot.rotation.z = -0.35 + Math.sin(elapsed * 8.5 + n.phase) * 0.38;
        p.rightArmPivot.rotation.x = Math.sin(elapsed * 2.5 + n.phase) * 0.14;
        p.headPivot.rotation.x = 0.04;
      } else {
        // Profession idle activity (mallet tap / weaving net hoop / tallying ledger)
        p.leftArmPivot.rotation.z = 0;
        p.leftArmPivot.rotation.x = Math.sin(elapsed * 1.8 + n.phase) * 0.12;
        p.rightArmPivot.rotation.x = -0.35 + Math.sin(elapsed * 4.2 + n.phase) * 0.28;
        p.headPivot.rotation.x = Math.sin(elapsed * 1.6 + n.phase) * 0.04;
      }
    }
  }

  public clear(): void {
    for (const n of this.npcs) {
      n.parts.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!obj.geometry?.userData?.shared) {
            obj.geometry?.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (!m || m.userData?.sharedLibrary) continue;
            if (m.map && m.map.image instanceof HTMLCanvasElement) {
              m.map.dispose();
            }
            m.dispose();
          }
        }
      });
      n.parts.root.removeFromParent();
    }
    this.npcs = [];
  }
}

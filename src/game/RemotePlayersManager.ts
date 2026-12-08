import * as THREE from 'three';
import { BoatId, FLAG_CATALOG, FlagId, NetId } from '../types/game';
import { MatchPlayerState } from '../types/online';
import { BoatManager } from './BoatManager';
import { getWaterHeight } from './LakeEnvironment';
import { buildCaptainModel } from './models/CaptainModel';
import { NetManager } from './NetManager';

interface RemoteRig {
  userId: string;
  boatId: BoatId;
  netId: NetId;
  flagId: FlagId;
  root: THREE.Group;
  visualPivot: THREE.Group;
  flagMesh: THREE.Mesh | null;
  labelSprite: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
  targetPos: THREE.Vector3;
  targetYaw: number;
  swingTimer: number;
  lastScore: number;
  lastSpeaking: boolean;
}

function makeNameplateTexture(name: string, score: number, speaking: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 76;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 320, 76);
    ctx.fillStyle = 'rgba(13, 47, 74, 0.86)';
    ctx.strokeStyle = speaking ? '#4ade80' : '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(6, 6, 308, 64, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${speaking ? '🗣️ ' : ''}${name.slice(0, 14)} • ${score}`, 160, 39);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RemotePlayersManager {
  public readonly group = new THREE.Group();
  private rigs = new Map<string, RemoteRig>();

  constructor(
    private readonly boatMgr: BoatManager,
    private readonly netMgr: NetManager,
  ) {}

  public triggerSwing(userId: string): void {
    const r = this.rigs.get(userId);
    if (r) r.swingTimer = 0.28;
  }

  public syncPlayers(
    players: MatchPlayerState[],
    selfUserId: string,
    selfStageIndex: number,
    speakingIds: Set<string>,
  ): void {
    const activeIds = new Set<string>();

    for (const p of players) {
      if (p.userId === selfUserId) continue;
      if (p.stageIndex !== selfStageIndex) continue;
      activeIds.add(p.userId);

      const speaking = speakingIds.has(p.userId);
      let rig = this.rigs.get(p.userId);
      if (!rig || rig.boatId !== p.boatId || rig.netId !== p.netId || rig.flagId !== p.flagId) {
        if (rig) this.disposeRig(rig);
        rig = this.createRig(p, speaking);
        this.rigs.set(p.userId, rig);
        this.group.add(rig.root);
      }

      rig.targetPos.set(p.x, 0, p.z);
      rig.targetYaw = p.yaw;
      rig.root.visible = p.connected;

      if (rig.lastScore !== p.score || rig.lastSpeaking !== speaking) {
        rig.lastScore = p.score;
        rig.lastSpeaking = speaking;
        rig.labelTex.dispose();
        rig.labelTex = makeNameplateTexture(p.displayName, p.score, speaking);
        (rig.labelSprite.material as THREE.SpriteMaterial).map = rig.labelTex;
        (rig.labelSprite.material as THREE.SpriteMaterial).needsUpdate = true;
      }
    }

    for (const [uid, rig] of this.rigs) {
      if (!activeIds.has(uid)) {
        this.disposeRig(rig);
        this.rigs.delete(uid);
      }
    }
  }

  private createRig(p: MatchPlayerState, speaking: boolean): RemoteRig {
    const root = new THREE.Group();
    const visualPivot = new THREE.Group();
    root.add(visualPivot);

    const boat = this.boatMgr.buildBoatRig(p.boatId || 'classic');
    visualPivot.add(boat.root);

    const captain = buildCaptainModel();
    captain.root.position.set(0, 0.58, 0.5);
    visualPivot.add(captain.root);

    const net = this.netMgr.buildNetRig(p.netId || 'basic');
    captain.handAnchor.add(net.root);

    let flagMesh: THREE.Mesh | null = null;
    if (p.flagId && p.flagId !== 'none') {
      const flagInfo = FLAG_CATALOG.find((f) => f.id === p.flagId);
      if (flagInfo) {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6),
          new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.7 }),
        );
        pole.position.set(-0.45, 1.05, 1.45);
        flagMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.36, 0.62),
          new THREE.MeshStandardMaterial({ color: flagInfo.color, roughness: 0.45 }),
        );
        flagMesh.position.set(-0.45, 1.5, 1.75);
        visualPivot.add(pole, flagMesh);
      }
    }

    const labelTex = makeNameplateTexture(p.displayName, p.score, speaking);
    const labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
    );
    labelSprite.position.set(0, 2.75, 0);
    labelSprite.scale.set(3.2, 0.76, 1);
    labelSprite.renderOrder = 20;
    root.add(labelSprite);

    root.position.set(p.x, 0, p.z);
    root.rotation.y = p.yaw;

    return {
      userId: p.userId,
      boatId: p.boatId,
      netId: p.netId,
      flagId: p.flagId,
      root,
      visualPivot,
      flagMesh,
      labelSprite,
      labelTex,
      targetPos: new THREE.Vector3(p.x, 0, p.z),
      targetYaw: p.yaw,
      swingTimer: 0,
      lastScore: p.score,
      lastSpeaking: speaking,
    };
  }

  public update(dt: number, elapsed: number, waveAmp: number): void {
    const t = Math.min(1, dt * 12);
    for (const rig of this.rigs.values()) {
      rig.root.position.x = THREE.MathUtils.lerp(rig.root.position.x, rig.targetPos.x, t);
      rig.root.position.z = THREE.MathUtils.lerp(rig.root.position.z, rig.targetPos.z, t);
      const wh = getWaterHeight(rig.root.position.x, rig.root.position.z, elapsed, waveAmp);
      rig.root.position.y = wh;

      let diff = rig.targetYaw - rig.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.root.rotation.y += diff * t;

      if (rig.flagMesh) {
        rig.flagMesh.rotation.y = Math.sin(elapsed * 7.5 + rig.targetPos.x) * 0.25;
      }
      if (rig.swingTimer > 0) {
        rig.swingTimer = Math.max(0, rig.swingTimer - dt);
        rig.visualPivot.rotation.x = -Math.sin((rig.swingTimer / 0.28) * Math.PI) * 0.08;
      } else {
        rig.visualPivot.rotation.x = Math.sin(elapsed * 2.2) * 0.025;
      }
    }
  }

  private disposeRig(rig: RemoteRig): void {
    rig.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!obj.geometry?.userData?.shared) obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.sharedLibrary) m.dispose();
        }
      }
    });
    (rig.labelSprite.material as THREE.SpriteMaterial).dispose();
    rig.labelTex.dispose();
    rig.root.removeFromParent();
  }

  public clearAll(): void {
    for (const rig of this.rigs.values()) this.disposeRig(rig);
    this.rigs.clear();
  }

  public dispose(): void {
    this.clearAll();
  }
}

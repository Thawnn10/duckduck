import * as THREE from 'three';
import {
  CosmeticId,
  DUCK_CATALOG,
  DUCK_SPECIES_ORDER,
  DuckSpeciesId,
  MapId,
  MinimapDuckBlip,
} from '../types/game';
import { BoatSlot } from './BoatManager';
import { BoatPhysicsController } from './BoatPhysicsController';
import { getWaterHeight, LAKE_PLAY_RADIUS, LakeEnvironment } from './LakeEnvironment';
import { buildSculptedDuck, SculptedDuckParts } from './models/DuckModel';
import { ParticleSystem } from './ParticleSystem';

export type DuckState = 'swimming' | 'catching' | 'onboard' | 'slipping' | 'falling';

export interface DuckInstance {
  id: number;
  species: DuckSpeciesId;
  parts: SculptedDuckParts;
  alertSprite: THREE.Sprite;
  state: DuckState;
  pos: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  speed: number;
  baseSpeed: number;
  wanderTimer: number;
  rippleTimer: number;
  sparkleTimer: number;
  trailTimer: number;
  landBounceTimer: number;
  phase: number;
  slot: BoatSlot | null;
  jumpProgress: number;
  jumpDuration: number;
  jumpStart: THREE.Vector3;
  slipElapsed: number;
  fallStart: THREE.Vector3;
  fallEnd: THREE.Vector3;
}

export class DuckManager {
  public readonly worldGroup = new THREE.Group();
  private ducks: DuckInstance[] = [];
  private nextDuckId = 1;
  private targetRing: THREE.Mesh;
  private alertTexture: THREE.CanvasTexture;
  private enabledCosmetics: CosmeticId[] = [];
  private readonly desiredLakeDucks = 36;
  private lodDistSq = 56 * 56;
  private cullDistSq = 115 * 115;
  private nightGlowMode = false;

  // Scratch objects to ensure zero per-frame allocations
  private readonly tmpTargetWorld = new THREE.Vector3();
  private readonly tmpEdgeDir = new THREE.Vector3();
  private readonly upAxis = new THREE.Vector3(0, 1, 0);

  constructor() {
    const ringGeo = new THREE.RingGeometry(0.68, 0.94, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffe066,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.targetRing = new THREE.Mesh(ringGeo, ringMat);
    this.targetRing.visible = false;
    this.worldGroup.add(this.targetRing);

    this.alertTexture = this.createAlertTexture();
  }

  private createAlertTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(48, 10);
      ctx.lineTo(86, 80);
      ctx.lineTo(10, 80);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 48px Fredoka, Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 48, 56);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public setEnabledCosmetics(cosmetics: CosmeticId[]): void {
    this.enabledCosmetics = cosmetics;
  }

  public setLodDistance(animDist: number, cullDist = 115): void {
    this.lodDistSq = animDist * animDist;
    this.cullDistSq = cullDist * cullDist;
  }

  public setNightGlowMode(active: boolean): void {
    this.nightGlowMode = active;
    for (const d of this.ducks) {
      if (d.species === 'royal') {
        d.parts.glowMat.emissiveIntensity = active ? 0.55 : 0.16;
      } else if (d.species === 'aqua' || d.species === 'pink') {
        d.parts.glowMat.emissiveIntensity = active ? 0.35 : 0.0;
      } else {
        d.parts.glowMat.emissiveIntensity = active ? 0.12 : 0.0;
      }
    }
  }

  private pickSpecies(forceRare = false, mapId: MapId = 'green_valley'): DuckSpeciesId {
    if (forceRare) return 'royal';
    const hasSailor = this.enabledCosmetics.includes('sailor_flair');
    const hasShades = this.enabledCosmetics.includes('shades_flair');
    const hasScarf = this.enabledCosmetics.includes('scarf_flair');

    const weights: Record<DuckSpeciesId, number> = {
      classic: DUCK_CATALOG.classic.spawnWeight,
      white: DUCK_CATALOG.white.spawnWeight + (mapId === 'frozen_lake' ? 12 : 0),
      pastel: DUCK_CATALOG.pastel.spawnWeight + (mapId === 'lotus_paradise' ? 10 : 0),
      hat: DUCK_CATALOG.hat.spawnWeight + (hasSailor ? 10 : 0),
      sunhat: DUCK_CATALOG.sunhat.spawnWeight + (hasSailor || mapId === 'tropical_island' ? 9 : 0),
      cool: DUCK_CATALOG.cool.spawnWeight + (hasShades ? 10 : 0),
      aqua: DUCK_CATALOG.aqua.spawnWeight + (hasShades || mapId === 'tropical_island' || mapId === 'night_glow' ? 9 : 0),
      scarf: DUCK_CATALOG.scarf.spawnWeight + (hasScarf || mapId === 'autumn_lake' || mapId === 'frozen_lake' ? 10 : 0),
      pink: DUCK_CATALOG.pink.spawnWeight + (hasScarf || mapId === 'lotus_paradise' ? 8 : 0),
      royal: DUCK_CATALOG.royal.spawnWeight + (mapId === 'night_glow' ? 3 : 0),
    };
    const total = DUCK_SPECIES_ORDER.reduce((acc, id) => acc + weights[id], 0);
    let r = Math.random() * total;
    for (const id of DUCK_SPECIES_ORDER) {
      r -= weights[id];
      if (r <= 0) return id;
    }
    return 'classic';
  }

  public spawnInitialFlock(
    env: LakeEnvironment,
    rareCount = 2,
    speedMult = 1.0,
    mapId: MapId = 'green_valley',
  ): void {
    this.clearAll();
    this.nightGlowMode = mapId === 'night_glow';

    for (let i = 0; i < this.desiredLakeDucks; i++) {
      let species: DuckSpeciesId;
      if (i < rareCount) {
        species = 'royal';
      } else if (i < rareCount + DUCK_SPECIES_ORDER.length - 1) {
        species = DUCK_SPECIES_ORDER[(i - rareCount) % DUCK_SPECIES_ORDER.length];
      } else {
        species = this.pickSpecies(false, mapId);
      }
      const pos = this.findSafeSpawnPos(env, i < 9 ? 9 : 18, i < 9 ? 32 : LAKE_PLAY_RADIUS - 10);
      this.spawnDuck(species, pos, speedMult);
    }
    this.setNightGlowMode(this.nightGlowMode);
  }

  private findSafeSpawnPos(env: LakeEnvironment, minR: number, maxR: number): THREE.Vector3 {
    const hotspots = env.getActiveMapScene()?.duckHotspots ?? [];
    for (let attempt = 0; attempt < 36; attempt++) {
      let x: number;
      let z: number;
      if (hotspots.length > 0 && attempt < 18 && Math.random() < 0.56) {
        const hs = hotspots[Math.floor(Math.random() * hotspots.length)];
        const ang = Math.random() * Math.PI * 2;
        const dist = 2.5 + Math.random() * hs.radius;
        x = hs.x + Math.cos(ang) * dist;
        z = hs.z + Math.sin(ang) * dist;
      } else {
        const r = minR + Math.random() * (maxR - minR);
        const ang = Math.random() * Math.PI * 2;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
      }
      if (
        !env.isPointBlocked(x, z, 2.7) &&
        Math.hypot(x, z - 18.2) > 7.5 &&
        Math.hypot(x, z + 100) > 8.5 &&
        Math.hypot(x, z - 94) > 8.5
      ) {
        return new THREE.Vector3(x, 0, z);
      }
    }
    return new THREE.Vector3((Math.random() - 0.5) * 32, 0, -18 - Math.random() * 24);
  }

  private spawnDuck(species: DuckSpeciesId, pos: THREE.Vector3, speedMult = 1.0): DuckInstance {
    const parts = buildSculptedDuck(species);
    const yaw = Math.random() * Math.PI * 2;
    parts.root.position.copy(pos);
    parts.root.rotation.y = yaw;

    const alertSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.alertTexture,
        transparent: true,
        depthTest: false,
      }),
    );
    alertSprite.position.set(0, 1.38, 0);
    alertSprite.scale.set(0.64, 0.64, 0.64);
    alertSprite.visible = false;
    parts.root.add(alertSprite);

    this.worldGroup.add(parts.root);

    const baseSpeed =
      (species === 'royal' ? 2.4 : species === 'cool' || species === 'aqua' ? 2.1 : 1.35 + Math.random() * 0.65) *
      speedMult;

    const duck: DuckInstance = {
      id: this.nextDuckId++,
      species,
      parts,
      alertSprite,
      state: 'swimming',
      pos: pos.clone(),
      yaw,
      targetYaw: yaw,
      speed: baseSpeed,
      baseSpeed,
      wanderTimer: 1.5 + Math.random() * 3.5,
      rippleTimer: Math.random() * 0.8,
      sparkleTimer: 0,
      trailTimer: 0,
      landBounceTimer: 0,
      phase: Math.random() * Math.PI * 2,
      slot: null,
      jumpProgress: 0,
      jumpDuration: 0.42,
      jumpStart: new THREE.Vector3(),
      slipElapsed: 0,
      fallStart: new THREE.Vector3(),
      fallEnd: new THREE.Vector3(),
    };
    this.ducks.push(duck);
    return duck;
  }

  public clearAll(): void {
    for (const d of this.ducks) {
      d.parts.root.removeFromParent();
      d.parts.glowMat.dispose();
      (d.alertSprite.material as THREE.SpriteMaterial).dispose();
    }
    this.ducks = [];
    this.targetRing.visible = false;
  }

  public getOnboardDucks(): DuckInstance[] {
    return this.ducks.filter(
      (d) => d.state === 'onboard' || d.state === 'slipping' || d.state === 'catching',
    );
  }

  public getOnboardCount(): number {
    return this.getOnboardDucks().length;
  }

  public getCarriedSpeciesList(): DuckSpeciesId[] {
    return this.getOnboardDucks().map((d) => d.species);
  }

  public restoreCarriedDucks(speciesList: DuckSpeciesId[], boat: BoatPhysicsController): number {
    let restored = 0;
    for (const species of speciesList) {
      const duck = this.spawnDuck(species, new THREE.Vector3(0, 0.5, 0), 1.0);
      const slot = boat.allocateSlot(duck.id);
      if (!slot) {
        this.worldGroup.remove(duck.parts.root);
        duck.parts.glowMat.dispose();
        (duck.alertSprite.material as THREE.SpriteMaterial).dispose();
        this.ducks = this.ducks.filter((d) => d.id !== duck.id);
        break;
      }
      this.worldGroup.remove(duck.parts.root);
      boat.visualPivot.add(duck.parts.root);
      duck.slot = slot;
      duck.state = 'onboard';
      duck.parts.root.position.copy(slot.localPos);
      duck.parts.root.rotation.set(0, 0, 0);
      duck.parts.root.scale.setScalar(0.84);
      restored++;
    }
    return restored;
  }

  public removeSoldDucks(
    speciesList: DuckSpeciesId[],
    boat: BoatPhysicsController,
    particles: ParticleSystem,
  ): DuckSpeciesId[] {
    const sold: DuckSpeciesId[] = [];
    for (const targetSpecies of speciesList) {
      const idx = this.ducks.findIndex(
        (d) =>
          (d.state === 'onboard' || d.state === 'slipping' || d.state === 'catching') &&
          d.species === targetSpecies,
      );
      if (idx === -1) continue;
      const duck = this.ducks[idx];
      const worldPos = duck.parts.root.getWorldPosition(this.tmpTargetWorld);
      particles.spawnSparkleBurst(worldPos, 10);
      if (duck.slot) {
        boat.releaseSlot(duck.id);
      }
      boat.visualPivot.remove(duck.parts.root);
      this.worldGroup.remove(duck.parts.root);
      duck.parts.glowMat.dispose();
      (duck.alertSprite.material as THREE.SpriteMaterial).dispose();
      this.ducks.splice(idx, 1);
      sold.push(duck.species);
    }
    return sold;
  }

  public getMinimapBlips(): MinimapDuckBlip[] {
    const out: MinimapDuckBlip[] = [];
    for (const d of this.ducks) {
      if (d.state === 'swimming') {
        out.push({ x: d.pos.x, z: d.pos.z, rare: d.species === 'royal' });
      }
    }
    return out;
  }

  public findDucksInCatchZone(zoneCenter: THREE.Vector3, radius: number): DuckInstance[] {
    return this.ducks
      .filter((d) => {
        if (d.state !== 'swimming') return false;
        return Math.hypot(d.pos.x - zoneCenter.x, d.pos.z - zoneCenter.z) <= radius;
      })
      .sort(
        (a, b) =>
          Math.hypot(a.pos.x - zoneCenter.x, a.pos.z - zoneCenter.z) -
          Math.hypot(b.pos.x - zoneCenter.x, b.pos.z - zoneCenter.z),
      );
  }

  public startCatchingDuck(duck: DuckInstance, slot: BoatSlot): void {
    duck.state = 'catching';
    duck.slot = slot;
    duck.jumpProgress = 0;
    duck.jumpDuration = 0.42;
    duck.jumpStart.copy(duck.parts.root.position);
    duck.alertSprite.visible = false;
    duck.pos.copy(duck.parts.root.position);
  }

  public getSlippingDuck(): DuckInstance | undefined {
    return this.ducks.find((d) => d.state === 'slipping');
  }

  public startSlippingWarning(): DuckInstance | null {
    const candidates = this.ducks.filter((d) => d.state === 'onboard' && d.slot);
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => (b.slot?.tier ?? 0) - (a.slot?.tier ?? 0));
    const chosen = candidates[0];
    chosen.state = 'slipping';
    chosen.slipElapsed = 0;
    chosen.alertSprite.visible = true;
    return chosen;
  }

  public rescueSlippingDuck(): void {
    for (const d of this.ducks) {
      if (d.state === 'slipping') {
        d.state = 'onboard';
        d.slipElapsed = 0;
        d.alertSprite.visible = false;
      }
    }
  }

  public dropSlippingDuck(
    duck: DuckInstance,
    boat: BoatPhysicsController,
    particles: ParticleSystem,
  ): void {
    if (!duck.slot) return;
    const worldPos = duck.parts.root.getWorldPosition(this.tmpTargetWorld);
    this.tmpEdgeDir
      .copy(duck.slot.edgeBias)
      .applyAxisAngle(this.upAxis, boat.yaw)
      .normalize();

    boat.releaseSlot(duck.id);
    duck.slot = null;

    boat.visualPivot.remove(duck.parts.root);
    this.worldGroup.add(duck.parts.root);
    duck.parts.root.position.copy(worldPos);
    duck.parts.root.scale.setScalar(1);

    duck.state = 'falling';
    duck.alertSprite.visible = false;
    duck.jumpProgress = 0;
    duck.jumpDuration = 0.45;
    duck.fallStart.copy(worldPos);
    duck.fallEnd.set(
      worldPos.x + this.tmpEdgeDir.x * 2.5,
      0.08,
      worldPos.z + this.tmpEdgeDir.z * 2.5,
    );
    particles.spawnWaterSplash(duck.fallEnd, 10);
  }

  public maintainFlockPopulation(
    env: LakeEnvironment,
    targetRare = 2,
    speedMult = 1.0,
    mapId: MapId = 'green_valley',
  ): void {
    const swimming = this.ducks.filter((d) => d.state === 'swimming');
    const missing = this.desiredLakeDucks - swimming.length;
    const rareAlive = swimming.filter((d) => d.species === 'royal').length;
    for (let i = 0; i < missing; i++) {
      const species = this.pickSpecies(rareAlive + i < targetRare, mapId);
      const pos = this.findSafeSpawnPos(env, 22, LAKE_PLAY_RADIUS - 10);
      this.spawnDuck(species, pos, speedMult);
    }
  }

  /**
   * Synchronize swimming ducks directly from server-seeded multiplayer snapshots
   * while preserving local onboard/catching duck animations.
   */
  public syncServerDucks(
    serverDucks: Array<{ id: number; species: DuckSpeciesId; x: number; z: number; yaw: number; speed: number }>,
  ): void {
    const serverById = new Map(serverDucks.map((sd) => [sd.id, sd]));
    for (let i = this.ducks.length - 1; i >= 0; i--) {
      const d = this.ducks[i];
      if (d.state === 'swimming' && !serverById.has(d.id)) {
        d.parts.root.removeFromParent();
        d.parts.glowMat.dispose();
        (d.alertSprite.material as THREE.SpriteMaterial).dispose();
        this.ducks.splice(i, 1);
      }
    }

    const existingById = new Map(this.ducks.map((d) => [d.id, d]));
    for (const sd of serverDucks) {
      const ex = existingById.get(sd.id);
      if (ex && ex.state === 'swimming') {
        ex.pos.set(THREE.MathUtils.lerp(ex.pos.x, sd.x, 0.35), 0, THREE.MathUtils.lerp(ex.pos.z, sd.z, 0.35));
        ex.targetYaw = sd.yaw;
        ex.speed = sd.speed;
      } else if (!ex) {
        const spawned = this.spawnDuck(sd.species, new THREE.Vector3(sd.x, 0, sd.z), 1.0);
        spawned.id = sd.id;
        spawned.yaw = sd.yaw;
        spawned.targetYaw = sd.yaw;
      }
    }
  }

  public catchServerDuckById(id: number, boat: BoatPhysicsController): boolean {
    const duck = this.ducks.find((d) => d.id === id && d.state === 'swimming');
    if (!duck) return false;
    const slot = boat.allocateSlot(duck.id);
    if (!slot) return false;
    this.startCatchingDuck(duck, slot);
    return true;
  }

  public dropOneOnboardDuck(boat: BoatPhysicsController, particles: ParticleSystem): boolean {
    const onboard = this.ducks.find((d) => d.state === 'onboard' && d.slot);
    if (!onboard) return false;
    this.dropSlippingDuck(onboard, boat, particles);
    return true;
  }

  public update(
    dt: number,
    elapsed: number,
    boat: BoatPhysicsController,
    env: LakeEnvironment,
    particles: ParticleSystem,
    catchZoneWorld: THREE.Vector3,
    catchRadius: number,
    evasiveGrace: number,
    isPlaying: boolean,
    stability: number,
    waveAmp: number,
    windVec: THREE.Vector2,
  ): { inRange: boolean } {
    let closestSwim: DuckInstance | null = null;
    let closestDist = Infinity;

    for (let i = 0; i < this.ducks.length; i++) {
      const d = this.ducks[i];
      const p = d.parts;

      if (d.state === 'swimming') {
        d.wanderTimer -= dt;
        if (d.wanderTimer <= 0) {
          d.wanderTimer = 1.8 + Math.random() * 3.4;
          d.targetYaw = d.yaw + (Math.random() - 0.5) * 1.9;
        }

        const dxBoat = d.pos.x - boat.position.x;
        const dzBoat = d.pos.z - boat.position.z;
        const distBoatSq = dxBoat * dxBoat + dzBoat * dzBoat;
        p.root.visible = distBoatSq < this.cullDistSq;

        if (isPlaying && distBoatSq < 46 && distBoatSq > 0.04) {
          const awayYaw = Math.atan2(-dxBoat, -dzBoat);
          d.targetYaw = awayYaw + Math.sin(elapsed * 2.1 + d.phase) * 0.42;
          const evadeMult = 1 + 0.45 / Math.max(0.7, evasiveGrace);
          d.speed = THREE.MathUtils.lerp(d.speed, d.baseSpeed * evadeMult, dt * 4);
        } else {
          d.speed = THREE.MathUtils.lerp(d.speed, d.baseSpeed, dt * 2.5);
        }

        const lookX = d.pos.x - Math.sin(d.yaw) * 3.2;
        const lookZ = d.pos.z - Math.cos(d.yaw) * 3.2;
        if (env.isPointBlocked(lookX, lookZ, 2.3)) {
          d.targetYaw = d.yaw + Math.PI * 0.72;
        }

        let diff = d.targetYaw - d.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.yaw += diff * Math.min(1, dt * 2.7);

        d.pos.x += (-Math.sin(d.yaw) * d.speed + windVec.x * 0.25) * dt;
        d.pos.z += (-Math.cos(d.yaw) * d.speed + windVec.y * 0.25) * dt;
        const wy = getWaterHeight(d.pos.x, d.pos.z, elapsed, waveAmp);

        p.root.position.set(d.pos.x, wy + 0.02, d.pos.z);
        const bank = THREE.MathUtils.clamp(-diff * 0.16, -0.22, 0.22);
        p.root.rotation.set(
          Math.sin(elapsed * 3.5 + d.phase) * 0.04,
          d.yaw,
          bank + Math.sin(elapsed * 3.2 + d.phase) * 0.05,
        );

        // Distance-based Animation LOD so 120 FPS+ stays crisp even with 30+ ducks
        if (distBoatSq < this.lodDistSq) {
          const paddleFreq = 5.5 + d.speed * 3.4;
          p.leftFoot.rotation.x = Math.sin(elapsed * paddleFreq + d.phase) * 0.75;
          p.rightFoot.rotation.x = -Math.sin(elapsed * paddleFreq + d.phase) * 0.75;
          p.tailGroup.rotation.x = Math.sin(elapsed * paddleFreq * 0.6 + d.phase) * 0.16;

          p.headGroup.rotation.y =
            THREE.MathUtils.clamp(diff * 0.45, -0.45, 0.45) +
            Math.sin(elapsed * 1.1 + d.phase) * 0.14;
          p.headGroup.rotation.x = Math.sin(elapsed * 4.2 + d.phase) * 0.08;
          p.headGroup.rotation.z = Math.sin(elapsed * 1.5 + d.phase) * 0.12;
          p.lowerBeak.rotation.x = Math.max(0, Math.sin(elapsed * 2.2 + d.phase * 2) - 0.88) * 1.8;

          const wingFlutter =
            Math.sin(elapsed * 7.5 + d.phase) * (d.speed > d.baseSpeed * 1.2 ? 0.34 : 0.1);
          p.leftWing.rotation.z = wingFlutter;
          p.rightWing.rotation.z = -wingFlutter;

          d.rippleTimer -= dt;
          if (d.rippleTimer <= 0) {
            d.rippleTimer = 0.78 + Math.random() * 0.55;
            particles.spawnRipple(d.pos.x, d.pos.z, 0.32, 1.35, 0.85, 0xe0f8ff);
          }
        }

        if (d.species === 'royal') {
          d.sparkleTimer -= dt;
          if (d.sparkleTimer <= 0) {
            d.sparkleTimer = 0.34;
            particles.spawnRareAmbientSparkle(p.root.position);
          }
        }

        if (isPlaying) {
          const distCatch = Math.hypot(d.pos.x - catchZoneWorld.x, d.pos.z - catchZoneWorld.z);
          if (distCatch <= catchRadius && distCatch < closestDist) {
            closestDist = distCatch;
            closestSwim = d;
          }
        }
      } else if (d.state === 'catching' && d.slot) {
        d.jumpProgress += dt / d.jumpDuration;
        const t = Math.min(1, d.jumpProgress);
        this.tmpTargetWorld.copy(d.slot.localPos).applyMatrix4(boat.visualPivot.matrixWorld);
        p.root.position.lerpVectors(d.jumpStart, this.tmpTargetWorld, t);
        p.root.position.y += Math.sin(t * Math.PI) * 2.2;
        p.root.rotation.y += dt * 11;
        p.leftWing.rotation.z = 0.65;
        p.rightWing.rotation.z = -0.65;
        p.lowerBeak.rotation.x = 0.35;

        d.trailTimer -= dt;
        if (d.trailTimer <= 0) {
          d.trailTimer = 0.05;
          particles.spawnCatchTrailSparkle(p.root.position, d.species === 'royal');
        }

        if (t >= 1) {
          d.state = 'onboard';
          d.landBounceTimer = 0.36;
          this.worldGroup.remove(p.root);
          boat.visualPivot.add(p.root);
          p.root.position.copy(d.slot.localPos);
          p.root.rotation.set(0, (Math.random() - 0.5) * 1.1, 0);
          boat.triggerLandingJolt(0.24);
        }
      } else if (d.state === 'onboard' && d.slot) {
        if (d.landBounceTimer > 0) {
          d.landBounceTimer = Math.max(0, d.landBounceTimer - dt);
          const bt = d.landBounceTimer / 0.36;
          const squash = Math.sin(bt * Math.PI * 2) * 0.16 * bt;
          p.root.scale.set(1 + squash, 1 - squash, 1 + squash);
          p.leftWing.rotation.z = Math.sin(elapsed * 26) * 0.45;
          p.rightWing.rotation.z = -p.leftWing.rotation.z;
        } else {
          p.root.scale.setScalar(1);
          p.leftWing.rotation.z = Math.sin(elapsed * 5.5 + d.phase) * 0.09;
          p.rightWing.rotation.z = -p.leftWing.rotation.z;
        }

        const crowdFactor = Math.max(0, (100 - stability) / 100);
        const jostleX =
          Math.sin(elapsed * (2.6 + crowdFactor * 3) + d.phase) * (0.015 + crowdFactor * 0.045);
        const jostleZ = Math.cos(elapsed * 2.1 + d.phase) * 0.025;
        p.root.position.set(
          d.slot.localPos.x + jostleX,
          d.slot.localPos.y + Math.abs(Math.sin(elapsed * 3.6 + d.phase)) * 0.028,
          d.slot.localPos.z + jostleZ,
        );
        p.leftFoot.rotation.x = Math.sin(elapsed * 4.0 + d.phase) * 0.18;
        p.rightFoot.rotation.x = -p.leftFoot.rotation.x;
        p.headGroup.rotation.y = Math.sin(elapsed * 1.9 + d.phase) * 0.38;
        p.headGroup.rotation.z = Math.sin(elapsed * 3.1 + d.phase) * (0.08 + crowdFactor * 0.15);
        p.lowerBeak.rotation.x = 0;
      } else if (d.state === 'slipping' && d.slot) {
        d.slipElapsed += dt;
        const urgent = Math.min(1, d.slipElapsed / 1.65);
        const wobble = Math.sin(elapsed * 24) * 0.08;
        p.root.scale.setScalar(1);
        p.root.position.set(
          d.slot.localPos.x + d.slot.edgeBias.x * (0.28 * urgent + 0.06) + wobble,
          d.slot.localPos.y + 0.08 * Math.abs(Math.sin(elapsed * 18)),
          d.slot.localPos.z + d.slot.edgeBias.z * (0.24 * urgent),
        );
        p.root.rotation.z = -d.slot.edgeBias.x * 0.4 * urgent + wobble;
        p.leftWing.rotation.z = Math.sin(elapsed * 28) * 0.65;
        p.rightWing.rotation.z = -p.leftWing.rotation.z;
        p.lowerBeak.rotation.x = 0.28 + Math.abs(Math.sin(elapsed * 18)) * 0.18;
        const pulse = 0.62 + Math.sin(elapsed * 18) * 0.16;
        d.alertSprite.scale.set(pulse, pulse, pulse);
      } else if (d.state === 'falling') {
        d.jumpProgress += dt / d.jumpDuration;
        const t = Math.min(1, d.jumpProgress);
        p.root.position.lerpVectors(d.fallStart, d.fallEnd, t);
        p.root.position.y += Math.sin(t * Math.PI) * 1.48;
        p.root.rotation.z += dt * 7;
        p.leftWing.rotation.z = 0.65;
        p.rightWing.rotation.z = -0.65;
        if (t >= 1) {
          d.state = 'swimming';
          d.pos.set(d.fallEnd.x, 0, d.fallEnd.z);
          d.yaw = Math.random() * Math.PI * 2;
          d.targetYaw = d.yaw;
          p.root.rotation.set(0, d.yaw, 0);
          particles.spawnWaterSplash(d.pos, 14);
        }
      }
    }

    if (closestSwim && isPlaying) {
      this.targetRing.visible = true;
      const wy = getWaterHeight(closestSwim.pos.x, closestSwim.pos.z, elapsed, waveAmp);
      this.targetRing.position.set(closestSwim.pos.x, wy + 0.08, closestSwim.pos.z);
      const s = 1.0 + Math.sin(elapsed * 8.5) * 0.1;
      this.targetRing.scale.set(s, s, s);
      return { inRange: true };
    } else {
      this.targetRing.visible = false;
      return { inRange: false };
    }
  }
}

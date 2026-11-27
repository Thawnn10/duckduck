import * as THREE from 'three';
import { SeasonType } from '../types/game';

interface AmbientParticle {
  x: number;
  y: number;
  z: number;
  phase: number;
  speed: number;
  color: THREE.Color;
}

export class SeasonManager {
  public readonly group = new THREE.Group();
  public season: SeasonType = 'spring';

  private readonly maxCount = 110;
  private cap = 75;
  private mesh: THREE.InstancedMesh;
  private items: AmbientParticle[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor() {
    const geo = new THREE.PlaneGeometry(0.28, 0.22);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    for (let i = 0; i < this.maxCount; i++) {
      this.items.push({
        x: (Math.random() - 0.5) * 70,
        y: 1 + Math.random() * 14,
        z: (Math.random() - 0.5) * 70,
        phase: Math.random() * Math.PI * 2,
        speed: 0.7 + Math.random() * 0.9,
        color: new THREE.Color('#ffb7ce'),
      });
    }
    this.applyColors('spring');
    this.group.add(this.mesh);
  }

  public setCap(cap: number): void {
    this.cap = Math.min(this.maxCount, Math.max(0, cap));
  }

  public setSeason(season: SeasonType): void {
    this.season = season;
    this.applyColors(season);
  }

  private applyColors(season: SeasonType): void {
    const palettes: Record<SeasonType, string[]> = {
      spring: ['#ffb7ce', '#ff9ebb', '#ffd8e6', '#ffffff'],
      summer: ['#fde047', '#38bdf8', '#fb923c', '#f472b6'], // Butterflies!
      autumn: ['#f59e0b', '#ea580c', '#dc2626', '#fbbf24'],
      winter: ['#ffffff', '#e0f2fe', '#f1f5f9', '#dbeafe'],
    };
    const pal = palettes[season];
    for (let i = 0; i < this.maxCount; i++) {
      this.items[i].color.set(pal[i % pal.length]);
      this.mesh.setColorAt(i, this.items[i].color);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  public update(dt: number, elapsed: number, focusX: number, focusZ: number, windVec: THREE.Vector2): void {
    const count = this.cap;
    const isSummer = this.season === 'summer';
    const isWinter = this.season === 'winter';

    for (let i = 0; i < count; i++) {
      const it = this.items[i];
      if (isSummer) {
        // Butterflies flutter horizontally near water & islands
        it.x += (Math.sin(elapsed * 1.4 + it.phase) * 1.6 + windVec.x * 0.3) * dt;
        it.z += (Math.cos(elapsed * 1.2 + it.phase) * 1.6 + windVec.y * 0.3) * dt;
        const y = 1.2 + Math.abs(Math.sin(elapsed * 3.0 + it.phase)) * 2.2;
        this.dummy.position.set(focusX + it.x, y, focusZ + it.z);
        this.dummy.rotation.set(Math.sin(elapsed * 16 + it.phase) * 0.6, elapsed + it.phase, 0);
        this.dummy.scale.setScalar(0.95);
      } else {
        // Petals, autumn leaves, or snowflakes drift softly downward
        const fall = isWinter ? 2.4 : 1.45;
        it.y -= fall * it.speed * dt;
        it.x += (Math.sin(elapsed * 1.3 + it.phase) * 0.8 + windVec.x * 1.1) * dt;
        it.z += (Math.cos(elapsed * 1.1 + it.phase) * 0.8 + windVec.y * 1.1) * dt;
        if (it.y < 0.1) {
          it.y = 13 + Math.random() * 4;
          it.x = (Math.random() - 0.5) * 68;
          it.z = (Math.random() - 0.5) * 68;
        }
        this.dummy.position.set(focusX + it.x, it.y, focusZ + it.z);
        this.dummy.rotation.set(
          elapsed * 1.8 + it.phase,
          elapsed * 1.2 + it.phase,
          Math.sin(elapsed * 2 + it.phase) * 0.5,
        );
        this.dummy.scale.setScalar(isWinter ? 0.62 : 1.0);
      }
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }

    this.mesh.count = count;
    if (count > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }
}

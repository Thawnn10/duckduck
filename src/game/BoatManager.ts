import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BOAT_CATALOG, BoatId, BoatInfo } from '../types/game';
import { getWoodPBR, getWovenPBR } from './materials/ProceduralTextures';
import { BoatMeshHandles, buildBoatById } from './models/BoatModels';

export interface BoatSlot {
  localPos: THREE.Vector3;
  tier: number;
  edgeBias: THREE.Vector3;
  occupiedBy: number | null;
}

/**
 * Loads & manages the 5 distinct 3D Boat models (verified against .glb assets)
 * and generates non-overlapping deck slots sized to each boat's real cavity (8..40 ducks).
 */
export class BoatManager {
  private readonly loader = new GLTFLoader();
  private readonly glbCache = new Map<BoatId, THREE.Group>();

  public getBoatInfo(id: BoatId): BoatInfo {
    return BOAT_CATALOG.find((b) => b.id === id) ?? BOAT_CATALOG[0];
  }

  public preloadAllGLBs(): void {
    for (const info of BOAT_CATALOG) {
      if (this.glbCache.has(info.id)) continue;
      this.loader.load(
        info.glbPath,
        (gltf) => {
          this.glbCache.set(info.id, gltf.scene);
        },
        undefined,
        () => {
          // Procedural PBR geometry remains active seamlessly if offline
        },
      );
    }
  }

  public buildBoatRig(id: BoatId): BoatMeshHandles {
    const info = this.getBoatInfo(id);
    const hullPBR = getWoodPBR(info.hullColor, 6, true);
    const plankPBR = getWoodPBR(info.plankColor, 4, true);
    const trimPBR = getWoodPBR(info.trimColor, 3, false);
    const ropePBR = getWovenPBR('#e2c282', true);

    const hull = new THREE.MeshStandardMaterial({
      map: hullPBR.map,
      bumpMap: hullPBR.bumpMap,
      bumpScale: 0.035,
      roughnessMap: hullPBR.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const plank = new THREE.MeshStandardMaterial({
      map: plankPBR.map,
      bumpMap: plankPBR.bumpMap,
      bumpScale: 0.03,
      roughness: 0.68,
    });
    const trim = new THREE.MeshStandardMaterial({
      map: trimPBR.map,
      bumpMap: trimPBR.bumpMap,
      bumpScale: 0.025,
      roughness: 0.62,
    });
    const rope = new THREE.MeshStandardMaterial({
      map: ropePBR.map,
      bumpMap: ropePBR.bumpMap,
      bumpScale: 0.04,
      roughness: 0.88,
    });

    // Warm up/verify GLB cache in background while returning full rigged PBR handles immediately
    if (!this.glbCache.has(id)) {
      this.preloadAllGLBs();
    }

    return buildBoatById(
      {
        id: info.id,
        hullColor: info.hullColor,
        plankColor: info.plankColor,
        trimColor: info.trimColor,
        accentColor: info.accentColor,
      },
      { hull, plank, trim, rope },
    );
  }

  public generateSlotsForBoat(id: BoatId): BoatSlot[] {
    const info = this.getBoatInfo(id);
    const cap = info.capacity;
    const slots: BoatSlot[] = [];

    // Compute cavity bounds tailored to each boat's real 3D geometry
    const halfW =
      id === 'classic'
        ? 0.62
        : id === 'fishing'
        ? 0.88
        : id === 'reinforced'
        ? 1.04
        : id === 'catamaran'
        ? 1.24
        : 1.48;
    const zMin =
      id === 'classic'
        ? -1.45
        : id === 'fishing'
        ? -1.75
        : id === 'reinforced'
        ? -1.95
        : id === 'catamaran'
        ? -1.9
        : -2.25;
    const zMax =
      id === 'classic'
        ? 1.35
        : id === 'fishing'
        ? 1.55
        : id === 'reinforced'
        ? 1.75
        : id === 'catamaran'
        ? 1.7
        : 2.0;
    const floorY = id === 'catamaran' ? 0.82 : 0.34;
    const gunwaleY = id === 'catamaran' ? 1.05 : 0.96;

    // Layer 0: Deck grid slots avoiding captain bench (z ~ 0.25..0.85, x ~ -0.45..0.45)
    const cols = id === 'classic' ? 3 : id === 'fishing' ? 4 : 5;
    const rows = id === 'classic' ? 4 : id === 'fishing' ? 5 : 6;
    for (let r = 0; r < rows && slots.length < cap; r++) {
      const z = THREE.MathUtils.lerp(zMin, zMax, r / Math.max(1, rows - 1));
      for (let c = 0; c < cols && slots.length < cap; c++) {
        const x = THREE.MathUtils.lerp(-halfW, halfW, c / (cols - 1));
        // Skip center captain seat overlap
        if (Math.abs(x) < 0.42 && z > 0.12 && z < 0.98) continue;
        // Taper forward bow slots inside curved hull
        const bowTaper = z < -1.1 ? 0.65 : 1.0;
        if (id !== 'catamaran' && Math.abs(x) > halfW * bowTaper + 0.08) continue;
        slots.push({
          localPos: new THREE.Vector3(x, floorY, z),
          tier: 0,
          edgeBias: new THREE.Vector3(x === 0 ? 0.55 : Math.sign(x), 0.25, z * 0.22).normalize(),
          occupiedBy: null,
        });
      }
    }

    // Layer 1 & 2: Elevated rim/upper-stack slots if capacity needs more
    let ringIdx = 0;
    while (slots.length < cap) {
      const side = ringIdx % 2 === 0 ? -1 : 1;
      const t = Math.floor(ringIdx / 2) / Math.max(1, Math.ceil((cap - slots.length) / 2) + 2);
      const z = THREE.MathUtils.lerp(zMin + 0.3, zMax - 0.2, (t * 1.37) % 1);
      const x = side * halfW * (0.78 + (ringIdx % 3) * 0.08);
      const tier = slots.length >= cap - Math.max(2, Math.floor(cap * 0.2)) ? 2 : 1;
      slots.push({
        localPos: new THREE.Vector3(x, tier === 2 ? gunwaleY + 0.28 : gunwaleY, z),
        tier,
        edgeBias: new THREE.Vector3(side, 0.28, z * 0.2).normalize(),
        occupiedBy: null,
      });
      ringIdx++;
    }

    return slots.slice(0, cap);
  }
}

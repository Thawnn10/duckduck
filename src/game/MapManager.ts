import * as THREE from 'three';
import {
  MAP_CATALOG,
  MAP_SEQUENCE,
  MapId,
  MapInfo,
  NPCId,
  WORLD_QUESTS,
} from '../types/game';
import {
  buildBushCluster,
  buildChannelBuoy,
  buildDetailedWoodenDock,
  buildFloatingLantern,
  buildFloatingLog,
  buildHorizonLandscape,
  buildLilyPadAndLotus,
  buildReedCluster,
  buildSculptedRock,
  buildStylizedTree,
  buildUniqueIsland,
  buildWoodenBarrel,
} from './models/EnvironmentProps';
import {
  buildQuestCheckpointBuoy,
  buildSmallIsland,
  buildWaterwayGate,
  SmallIslandKind,
} from './models/IslandProps';
import {
  buildHarborTradingOutpost,
  buildTradingVillage,
  VillageInteractZone,
} from './models/VillageBuildings';
import { getFoliageMat, getPaintedAccentMat, getSandMat, getWoodMat } from './materials/MaterialLibrary';
import { batchStaticGroup, DistanceLODEntry } from './WorldOptimizer';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BobbingProp {
  group: THREE.Object3D;
  baseY: number;
  x: number;
  z: number;
  phase: number;
  amp: number;
  sway: number;
}

export interface MapGateSpec {
  x: number;
  z: number;
  targetMapId: MapId;
  rig: ReturnType<typeof buildWaterwayGate>;
  barrierCollider?: BoxCollider;
}

export interface MapCheckpointSpec {
  x: number;
  z: number;
  radius: number;
  label: string;
  rig: ReturnType<typeof buildQuestCheckpointBuoy>;
}

export interface BuiltMapScene {
  root: THREE.Group;
  circleColliders: CircleCollider[];
  boxColliders: BoxCollider[];
  bobbingProps: BobbingProp[];
  shoreUniforms: THREE.Vector4[];
  dockFlag: THREE.Mesh;
  dockBeaconMat: THREE.MeshStandardMaterial;
  mooringPostWorld: THREE.Vector3;
  npcMounts: Partial<Record<NPCId, { pos: THREE.Vector3; facingYaw: number }>>;
  interactZones: VillageInteractZone[];
  forwardGate: MapGateSpec | null;
  returnGate: MapGateSpec | null;
  questCheckpoints: MapCheckpointSpec[];
  duckHotspots: { x: number; z: number; radius: number }[];
  swayTargets: THREE.Object3D[];
  lanternMats: THREE.MeshStandardMaterial[];
  smokeOrigins: THREE.Vector3[];
  flowerCenters: THREE.Vector3[];
  lodEntries: DistanceLODEntry[];
}

function buildPalmTree(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = getWoodMat('#9a683a', 3, false, 0.85);
  const frondMat = getFoliageMat('#4cc952', 0.72);
  const cocoMat = getPaintedAccentMat('#5c3317', 0.8);

  const leanX = Math.sin(seed * 2.1) * 0.9;
  const leanZ = Math.cos(seed * 1.7) * 0.6;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.35, 1.4, leanZ * 0.35),
    new THREE.Vector3(leanX * 0.85, 2.9, leanZ * 0.85),
    new THREE.Vector3(leanX, 4.1, leanZ),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.22, 7, false), trunkMat);
  trunk.castShadow = true;
  g.add(trunk);

  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), cocoMat);
    coco.position.set(leanX + Math.cos(a) * 0.24, 3.92, leanZ + Math.sin(a) * 0.24);
    g.add(coco);
  }

  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + seed * 0.3;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 5), frondMat);
    frond.scale.set(1.2, 1, 0.22);
    frond.position.set(leanX + Math.cos(a) * 0.95, 3.95, leanZ + Math.sin(a) * 0.95);
    frond.rotation.y = -a;
    frond.rotation.z = -1.18;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function buildAutumnMapleTree(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const base = buildStylizedTree('oak', 1.05, seed);
  const autumnCols = ['#f59e0b', '#ea580c', '#dc2626', '#fbbf24'];
  let idx = 0;
  base.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.DodecahedronGeometry) {
      obj.material = getFoliageMat(autumnCols[idx % autumnCols.length], 0.78);
      idx++;
    }
  });
  g.add(base);
  return g;
}

function buildSnowPineTree(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const base = buildStylizedTree('pine', 1.15, seed);
  const snowMat = getPaintedAccentMat('#f8fafc', 0.85);
  for (let tier = 0; tier < 3; tier++) {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.3 - tier * 0.3, 0.65, 9), snowMat);
    cap.position.set(0, 2.55 + tier * 1.05, 0);
    g.add(cap);
  }
  g.add(base);
  return g;
}

function buildIceFloe(radius: number, seed: number): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(radius * 0.88, radius, 0.34, 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const j = 1 + Math.sin(x * 1.8 + seed) * 0.16;
    pos.setX(i, x * j);
    pos.setZ(i, z * j);
  }
  geo.computeVertexNormals();
  const mat = getPaintedAccentMat('#e6f6ff', 0.24);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function buildSandyIslet(radius: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const sandMat = getSandMat('#f7e3b5');
  const mound = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
    sandMat,
  );
  mound.scale.set(1.15, 0.32, 1.05);
  mound.position.y = -0.1;
  mound.receiveShadow = true;
  g.add(mound);

  const palm1 = buildPalmTree(seed);
  palm1.position.set(-radius * 0.25, 0.6, -radius * 0.15);
  g.add(palm1);
  const palm2 = buildPalmTree(seed + 4);
  palm2.scale.setScalar(0.8);
  palm2.position.set(radius * 0.3, 0.55, radius * 0.2);
  g.add(palm2);

  const rock = buildSculptedRock(radius * 0.35, seed + 2, '#73767d', false);
  rock.position.set(radius * 0.45, 0.25, -radius * 0.35);
  g.add(rock);
  return g;
}

interface SmallIslandPlacement {
  x: number;
  z: number;
  r: number;
  kind: SmallIslandKind;
  seed: number;
}

const SMALL_ISLAND_SETS: Record<MapId, SmallIslandPlacement[]> = {
  green_valley: [
    { x: -64, z: -22, r: 5.4, kind: 'flower_meadow', seed: 11 },
    { x: 64, z: -18, r: 5.8, kind: 'ancient_tree', seed: 12 },
    { x: -58, z: -64, r: 5.0, kind: 'wooden_bridge_islet', seed: 13 },
    { x: 56, z: -62, r: 5.2, kind: 'rest_hut', seed: 14 },
    { x: 2, z: -28, r: 4.6, kind: 'lotus_cove', seed: 15 },
    { x: -72, z: 32, r: 4.8, kind: 'sandbar', seed: 16 },
    { x: 70, z: 34, r: 4.9, kind: 'rock_spire', seed: 17 },
  ],
  lotus_paradise: [
    { x: -60, z: -26, r: 5.4, kind: 'lotus_cove', seed: 21 },
    { x: 62, z: -24, r: 5.4, kind: 'flower_meadow', seed: 22 },
    { x: -52, z: -68, r: 5.2, kind: 'wooden_bridge_islet', seed: 23 },
    { x: 52, z: -66, r: 5.0, kind: 'lotus_cove', seed: 24 },
    { x: 4, z: -26, r: 4.4, kind: 'lotus_cove', seed: 25 },
    { x: -68, z: 42, r: 4.8, kind: 'rest_hut', seed: 26 },
    { x: 68, z: 44, r: 4.8, kind: 'ancient_tree', seed: 27 },
  ],
  misty_forest: [
    { x: -62, z: -20, r: 5.6, kind: 'ancient_tree', seed: 31 },
    { x: 64, z: -20, r: 5.4, kind: 'rest_hut', seed: 32 },
    { x: -58, z: -66, r: 5.2, kind: 'rock_spire', seed: 33 },
    { x: 56, z: -64, r: 5.0, kind: 'wooden_bridge_islet', seed: 34 },
    { x: -68, z: 46, r: 4.8, kind: 'flower_meadow', seed: 35 },
    { x: 68, z: 44, r: 4.8, kind: 'ancient_tree', seed: 36 },
  ],
  tropical_island: [
    { x: -62, z: -24, r: 5.5, kind: 'sandbar', seed: 41 },
    { x: 64, z: -20, r: 5.2, kind: 'rest_hut', seed: 42 },
    { x: -56, z: -66, r: 5.0, kind: 'flower_meadow', seed: 43 },
    { x: 58, z: -64, r: 5.2, kind: 'sandbar', seed: 44 },
    { x: -68, z: 46, r: 4.8, kind: 'lotus_cove', seed: 45 },
    { x: 68, z: 44, r: 5.0, kind: 'wooden_bridge_islet', seed: 46 },
  ],
  autumn_lake: [
    { x: -62, z: -22, r: 5.4, kind: 'wooden_bridge_islet', seed: 51 },
    { x: 62, z: -24, r: 5.4, kind: 'ancient_tree', seed: 52 },
    { x: -56, z: -66, r: 5.0, kind: 'rest_hut', seed: 53 },
    { x: 56, z: -64, r: 5.2, kind: 'flower_meadow', seed: 54 },
    { x: -68, z: 46, r: 4.6, kind: 'sandbar', seed: 55 },
    { x: 68, z: 46, r: 4.8, kind: 'rock_spire', seed: 56 },
  ],
  frozen_lake: [
    { x: -64, z: -24, r: 5.4, kind: 'rock_spire', seed: 61 },
    { x: 64, z: -22, r: 5.2, kind: 'rest_hut', seed: 62 },
    { x: -56, z: -68, r: 5.0, kind: 'rock_spire', seed: 63 },
    { x: 58, z: -64, r: 5.0, kind: 'wooden_bridge_islet', seed: 64 },
    { x: -68, z: 48, r: 4.6, kind: 'rock_spire', seed: 65 },
    { x: 68, z: 48, r: 4.6, kind: 'sandbar', seed: 66 },
  ],
  night_glow: [
    { x: -62, z: -22, r: 5.4, kind: 'lotus_cove', seed: 71 },
    { x: 64, z: -20, r: 5.2, kind: 'rest_hut', seed: 72 },
    { x: -56, z: -68, r: 5.0, kind: 'wooden_bridge_islet', seed: 73 },
    { x: 58, z: -64, r: 5.2, kind: 'flower_meadow', seed: 74 },
    { x: -68, z: 46, r: 4.8, kind: 'ancient_tree', seed: 75 },
    { x: 68, z: 46, r: 4.8, kind: 'lotus_cove', seed: 76 },
  ],
  stormy_ocean: [
    { x: -66, z: -24, r: 5.4, kind: 'rock_spire', seed: 81 },
    { x: 66, z: -22, r: 5.6, kind: 'rock_spire', seed: 82 },
    { x: -58, z: -68, r: 5.0, kind: 'rest_hut', seed: 83 },
    { x: 58, z: -66, r: 5.2, kind: 'rock_spire', seed: 84 },
    { x: -70, z: 48, r: 4.8, kind: 'sandbar', seed: 85 },
    { x: 70, z: 48, r: 4.8, kind: 'rock_spire', seed: 86 },
  ],
};

const QUEST_CHECKPOINT_LAYOUTS: Partial<
  Record<MapId, { x: number; z: number; radius: number; label: string }[]>
> = {
  lotus_paradise: [
    { x: -46, z: -4, radius: 5.8, label: 'Đầm Sen Tây' },
    { x: -24, z: -60, radius: 5.8, label: 'Kênh Hoa Súng' },
    { x: 28, z: -58, radius: 5.8, label: 'Vịnh Bạch Liên' },
    { x: 46, z: -6, radius: 5.8, label: 'Hương Sen Đông' },
  ],
  tropical_island: [
    { x: -48, z: -2, radius: 5.8, label: 'Bãi Cát Vàng' },
    { x: 2, z: -72, radius: 5.8, label: 'Rặng Dừa Bắc' },
    { x: 48, z: -4, radius: 5.8, label: 'Eo Biển San Hô' },
  ],
  autumn_lake: [
    { x: -46, z: -4, radius: 5.8, label: 'Lá Phong Tây' },
    { x: -24, z: -62, radius: 5.8, label: 'Cầu Gỗ Vàng' },
    { x: 26, z: -62, radius: 5.8, label: 'Vườn Thu Đông' },
    { x: 46, z: -2, radius: 5.8, label: 'Bến Chiều Tà' },
  ],
  frozen_lake: [
    { x: -38, z: -6, radius: 5.8, label: 'Tảng Băng Tây' },
    { x: -22, z: -62, radius: 5.8, label: 'Khe Tuyết Trắng' },
    { x: 24, z: -62, radius: 5.8, label: 'Đỉnh Sương Giá' },
    { x: 40, z: -6, radius: 5.8, label: 'Eo Băng Đông' },
  ],
  night_glow: [
    { x: -46, z: -6, radius: 5.8, label: 'Đèn Hoa Đăng Tây' },
    { x: 2, z: -74, radius: 5.8, label: 'Miếu Trăng Bắc' },
    { x: 46, z: -6, radius: 5.8, label: 'Bờ Sao Đêm' },
  ],
  stormy_ocean: [
    { x: -44, z: -36, radius: 6.2, label: 'Phao Bão Tây' },
    { x: 44, z: -36, radius: 6.2, label: 'Phao Hải Đăng' },
  ],
};

export class MapManager {
  public getMapInfo(id: MapId): MapInfo {
    return MAP_CATALOG.find((m) => m.id === id) ?? MAP_CATALOG[0];
  }

  public buildMap(id: MapId): BuiltMapScene {
    const root = new THREE.Group();
    const circleColliders: CircleCollider[] = [];
    const boxColliders: BoxCollider[] = [
      { minX: -3.6, maxX: 3.6, minZ: 23.0, maxZ: 46.5 },
    ];
    const bobbingProps: BobbingProp[] = [];
    const shoreUniforms: THREE.Vector4[] = [new THREE.Vector4(0, 30, 5.2, 1.0)];
    const swayTargets: THREE.Object3D[] = [];
    const lanternMats: THREE.MeshStandardMaterial[] = [];
    const smokeOrigins: THREE.Vector3[] = [];
    const flowerCenters: THREE.Vector3[] = [];
    const duckHotspots: { x: number; z: number; radius: number }[] = [
      { x: -22, z: -26, radius: 14 },
      { x: 24, z: -26, radius: 14 },
      { x: -46, z: -46, radius: 14 },
      { x: 46, z: -46, radius: 14 },
      { x: 0, z: -68, radius: 13 },
    ];

    // 1. Detailed Wooden Dock (present on all maps — already static-batched internally)
    const dock = buildDetailedWoodenDock();
    dock.group.userData.noBatch = true;
    root.add(dock.group);

    // 2. Expanded Horizon Hills & Backdrop (framed cleanly outside 112m lake — already batched)
    const horizon = buildHorizonLandscape();
    horizon.userData.noBatch = true;
    root.add(horizon);

    // 3. Lakeside Commercial Village (Map 1) or Harbor Trading Outpost (Maps 2-8 — already batched)
    const village = id === 'green_valley' ? buildTradingVillage() : buildHarborTradingOutpost();
    village.group.userData.noBatch = true;
    root.add(village.group);
    for (const b of village.boxColliders) boxColliders.push(b);
    for (const c of village.circleColliders) circleColliders.push(c);
    for (const lm of village.lanternMats) lanternMats.push(lm);
    for (const so of village.smokeOrigins) smokeOrigins.push(so);
    for (const fc of village.flowerCenters) flowerCenters.push(fc);

    // 4. Connected Waterway Gates (North Forward Gate & South Return Gate)
    const seqIdx = MAP_SEQUENCE.indexOf(id);
    const nextMapId = seqIdx >= 0 && seqIdx < MAP_SEQUENCE.length - 1 ? MAP_SEQUENCE[seqIdx + 1] : null;
    const prevMapId = seqIdx > 0 ? MAP_SEQUENCE[seqIdx - 1] : null;

    let forwardGate: MapGateSpec | null = null;
    if (nextMapId) {
      const nextInfo = this.getMapInfo(nextMapId);
      const gateZ = -102;
      const rig = buildWaterwayGate(`-> ${nextInfo.name.vi}`, false);
      rig.group.position.set(0, 0, gateZ);
      root.add(rig.group);
      // Twin pier stone colliders framing the 9.6m wide channel
      circleColliders.push({ x: -5.2, z: gateZ, radius: 1.55 });
      circleColliders.push({ x: 5.2, z: gateZ, radius: 1.55 });
      forwardGate = {
        x: 0,
        z: gateZ,
        targetMapId: nextMapId,
        rig,
        barrierCollider: {
          minX: -4.4,
          maxX: 4.4,
          minZ: gateZ - 1.1,
          maxZ: gateZ + 1.1,
        },
      };
    }

    let returnGate: MapGateSpec | null = null;
    if (prevMapId) {
      const prevInfo = this.getMapInfo(prevMapId);
      const gateZ = 96;
      const rig = buildWaterwayGate(`<- ${prevInfo.name.vi}`, true);
      rig.group.position.set(0, 0, gateZ);
      rig.setUnlocked(true);
      root.add(rig.group);
      circleColliders.push({ x: -5.2, z: gateZ, radius: 1.55 });
      circleColliders.push({ x: 5.2, z: gateZ, radius: 1.55 });
      returnGate = {
        x: 0,
        z: gateZ,
        targetMapId: prevMapId,
        rig,
      };
    }

    const addIslandCollider = (x: number, z: number, r: number) => {
      circleColliders.push({ x, z, radius: r + 0.4 });
      if (shoreUniforms.length < 18) {
        shoreUniforms.push(new THREE.Vector4(x, z, r, 1.0));
      }
    };

    const hasSafeClearance = (x: number, z: number, r: number): boolean => {
      if (Math.hypot(x, z - 17) < 8.5) return false;
      if (Math.hypot(x, z - 82) < 9.0) return false;
      if (Math.hypot(x, z + 92) < 9.0) return false;
      for (const c of circleColliders) {
        if (Math.hypot(x - c.x, z - c.z) < c.radius + r + 4.4) return false;
      }
      for (const b of boxColliders) {
        const m = r + 4.2;
        if (x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m) {
          return false;
        }
      }
      return true;
    };

    // 5. Primary Signature Landmarks (expanded coordinates with wide navigable channels)
    if (id === 'green_valley') {
      const specs: { x: number; z: number; r: number; v: 0 | 1 | 2 | 3 | 4 }[] = [
        { x: -34, z: -26, r: 6.4, v: 0 },
        { x: 36, z: -28, r: 7.0, v: 1 },
        { x: -46, z: 54, r: 5.9, v: 2 },
        { x: 46, z: 52, r: 6.1, v: 3 },
        { x: -2, z: -58, r: 6.8, v: 4 },
      ];
      for (const s of specs) {
        if (!hasSafeClearance(s.x, s.z, s.r)) continue;
        const isl = buildUniqueIsland(s.v, s.r);
        isl.position.set(s.x, 0, s.z);
        root.add(isl);
        addIslandCollider(s.x, s.z, s.r);
      }
    } else if (id === 'lotus_paradise') {
      const islandSpots: [number, number, number, 0 | 3][] = [
        [-32, -22, 5.5, 3],
        [34, -24, 5.6, 0],
        [-44, 52, 5.2, 3],
        [44, 50, 5.5, 0],
        [0, -56, 6.0, 3],
      ];
      for (const [x, z, r, v] of islandSpots) {
        if (!hasSafeClearance(x, z, r)) continue;
        const isl = buildUniqueIsland(v, r);
        isl.position.set(x, 0, z);
        root.add(isl);
        addIslandCollider(x, z, r);
      }
      for (let i = 0; i < 46; i++) {
        const ang = (i / 46) * Math.PI * 2;
        const rad = 16 + (i % 6) * 11.5;
        const lx = Math.cos(ang) * rad;
        const lz = Math.sin(ang) * rad - 8;
        if (!hasSafeClearance(lx, lz, 1.4)) continue;
        const lp = buildLilyPadAndLotus(i % 2 === 0, i % 3 === 0 ? 'white' : 'pink', 1.25 + (i % 3) * 0.25);
        lp.position.set(lx, 0.05, lz);
        lp.rotation.y = i * 0.7;
        root.add(lp);
        bobbingProps.push({ group: lp, baseY: 0.05, x: lx, z: lz, phase: i, amp: 0.7, sway: 0.03 });
      }
    } else if (id === 'misty_forest') {
      const specs: { x: number; z: number; r: number; v: 1 | 2 | 3 }[] = [
        { x: -34, z: -24, r: 6.4, v: 1 },
        { x: 36, z: -26, r: 6.8, v: 2 },
        { x: -44, z: 54, r: 5.8, v: 3 },
        { x: 44, z: 50, r: 6.0, v: 1 },
        { x: 0, z: -56, r: 6.6, v: 3 },
      ];
      for (const s of specs) {
        if (!hasSafeClearance(s.x, s.z, s.r)) continue;
        const isl = buildUniqueIsland(s.v, s.r);
        isl.position.set(s.x, 0, s.z);
        root.add(isl);
        addIslandCollider(s.x, s.z, s.r);
      }
      for (const [rx, rz] of [[-18, -40], [20, -42], [-56, -2], [58, -4]]) {
        if (!hasSafeClearance(rx, rz, 3.3)) continue;
        const rck = buildSculptedRock(3.2, rx, '#6d7578', true);
        rck.position.set(rx, 0.2, rz);
        const pine = buildStylizedTree('pine', 1.35, rx);
        pine.position.set(rx, 1.3, rz);
        root.add(rck, pine);
        swayTargets.push(pine);
        addIslandCollider(rx, rz, 3.3);
      }
    } else if (id === 'tropical_island') {
      for (const [ix, iz, r, sd] of [
        [-34, -24, 6.2, 1],
        [36, -26, 6.8, 2],
        [-44, 52, 5.6, 3],
        [44, 50, 5.9, 4],
        [0, -56, 6.8, 5],
      ]) {
        if (!hasSafeClearance(ix, iz, r)) continue;
        const islet = buildSandyIslet(r, sd);
        islet.position.set(ix, 0, iz);
        root.add(islet);
        addIslandCollider(ix, iz, r);
      }
    } else if (id === 'autumn_lake') {
      const spots: [number, number, number][] = [
        [-34, -24, 6.2],
        [36, -26, 6.6],
        [-44, 54, 5.8],
        [44, 52, 6.0],
        [0, -56, 6.4],
      ];
      spots.forEach(([ix, iz, r], idx) => {
        if (!hasSafeClearance(ix, iz, r)) return;
        const isl = buildUniqueIsland(idx % 2 === 0 ? 0 : 2, r);
        isl.position.set(ix, 0, iz);
        root.add(isl);
        const maple = buildAutumnMapleTree(idx + 5);
        maple.position.set(ix - 1.2, 1.15, iz + 1.2);
        root.add(maple);
        swayTargets.push(maple);
        addIslandCollider(ix, iz, r);
      });
    } else if (id === 'frozen_lake') {
      const snowMat = getPaintedAccentMat('#f1f8ff', 0.85);
      for (const [ix, iz, r, sd] of [
        [-34, -24, 6.2, 1],
        [36, -26, 6.6, 2],
        [-44, 54, 5.8, 3],
        [44, 52, 5.8, 4],
      ]) {
        if (!hasSafeClearance(ix, iz, r)) continue;
        const rock = buildSculptedRock(r, sd, '#758291', false);
        rock.scale.set(1.1, 0.36, 1.05);
        rock.position.set(ix, 0.12, iz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.9, 0.65, 14), snowMat);
        cap.position.set(ix, 0.85, iz);
        cap.receiveShadow = true;
        const p1 = buildSnowPineTree(sd);
        p1.position.set(ix - 1.5, 1.1, iz - 1.0);
        const p2 = buildSnowPineTree(sd + 3);
        p2.scale.setScalar(0.85);
        p2.position.set(ix + 1.6, 1.1, iz + 1.1);
        root.add(rock, cap, p1, p2);
        addIslandCollider(ix, iz, r);
      }

      for (const [fx, fz, fr, sd] of [
        [-18, -14, 3.0, 1],
        [20, -16, 3.2, 2],
        [-20, 56, 2.8, 3],
        [22, 56, 2.7, 4],
        [0, -44, 3.8, 5],
        [-50, -8, 3.4, 6],
        [52, -6, 3.4, 7],
      ]) {
        if (!hasSafeClearance(fx, fz, fr)) continue;
        const floe = buildIceFloe(fr, sd);
        floe.position.set(fx, 0.08, fz);
        root.add(floe);
        bobbingProps.push({ group: floe, baseY: 0.08, x: fx, z: fz, phase: sd, amp: 0.65, sway: 0.025 });
        addIslandCollider(fx, fz, fr);
      }
    } else if (id === 'night_glow') {
      for (const [ix, iz, r, v] of [
        [-34, -24, 6.2, 3],
        [36, -26, 6.6, 1],
        [-44, 54, 5.8, 3],
        [44, 52, 5.8, 0],
        [0, -56, 6.6, 4],
      ] as [number, number, number, 0 | 1 | 3 | 4][]) {
        if (!hasSafeClearance(ix, iz, r)) continue;
        const isl = buildUniqueIsland(v, r);
        isl.position.set(ix, 0, iz);
        root.add(isl);
        addIslandCollider(ix, iz, r);
      }
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        const rad = 18 + (i % 3) * 18;
        const fx = Math.cos(ang) * rad;
        const fz = Math.sin(ang) * rad - 8;
        if (!hasSafeClearance(fx, fz, 1.0)) continue;
        const lantern = buildFloatingLantern();
        lantern.position.set(fx, 0.02, fz);
        root.add(lantern);
        bobbingProps.push({ group: lantern, baseY: 0.02, x: fx, z: fz, phase: i, amp: 0.85, sway: 0.05 });
      }
    } else {
      for (const [ix, iz, r, v] of [
        [-36, -26, 6.6, 4],
        [38, -26, 7.0, 4],
        [-46, 54, 6.0, 2],
        [46, 52, 6.2, 4],
        [0, -58, 7.0, 4],
      ] as [number, number, number, 2 | 4][]) {
        if (!hasSafeClearance(ix, iz, r)) continue;
        const isl = buildUniqueIsland(v, r);
        isl.position.set(ix, 0, iz);
        root.add(isl);
        addIslandCollider(ix, iz, r);
      }
      for (const [bx, bz] of [[-18, -14], [18, -16], [-24, 52], [24, 52], [0, -34], [-32, -46], [34, -46]]) {
        if (!hasSafeClearance(bx, bz, 1.05)) continue;
        const buoy = buildChannelBuoy();
        buoy.position.set(bx, 0, bz);
        root.add(buoy);
        bobbingProps.push({ group: buoy, baseY: 0, x: bx, z: bz, phase: bx, amp: 1.25, sway: 0.14 });
        circleColliders.push({ x: bx, z: bz, radius: 1.05 });
      }
    }

    // 6. Handcrafted Small Islands & Scenic Coves (7 archetypes distributed safely)
    for (const small of SMALL_ISLAND_SETS[id]) {
      if (!hasSafeClearance(small.x, small.z, small.r)) continue;
      const out = buildSmallIsland(small.kind, small.r, small.seed);
      out.group.position.set(small.x, 0, small.z);
      root.add(out.group);
      addIslandCollider(small.x, small.z, small.r);

      for (const sw of out.swayTargets) swayTargets.push(sw);
      for (const lm of out.lanternMats) lanternMats.push(lm);
      for (const so of out.smokeOrigins) {
        smokeOrigins.push(new THREE.Vector3(small.x + so.x, so.y, small.z + so.z));
      }
      for (const fc of out.flowerCenters) {
        flowerCenters.push(new THREE.Vector3(small.x + fc.x, fc.y, small.z + fc.z));
      }
      duckHotspots.push({ x: small.x, z: small.z, radius: small.r + 7.5 });
    }

    // 7. Map Quest 3D Checkpoint Buoys (for checkpoint/route maps)
    const questCheckpoints: MapCheckpointSpec[] = [];
    const cpDefs = QUEST_CHECKPOINT_LAYOUTS[id] ?? [];
    cpDefs.forEach((cp, idx) => {
      const rig = buildQuestCheckpointBuoy(idx);
      rig.group.position.set(cp.x, 0, cp.z);
      root.add(rig.group);
      questCheckpoints.push({
        x: cp.x,
        z: cp.z,
        radius: cp.radius,
        label: cp.label,
        rig,
      });
    });

    // 8. Shared tasteful foreground props outside central dock & village lanes
    if (id !== 'lotus_paradise') {
      for (const [lx, lz, flower] of [
        [-11.5, 13.5, true],
        [13.5, 12.2, true],
        [-13.5, 15.2, false],
        [15.5, 14.2, false],
      ] as [number, number, boolean][]) {
        const lp = buildLilyPadAndLotus(flower, 'pink', 1.05);
        lp.position.set(lx, 0.04, lz);
        root.add(lp);
        bobbingProps.push({ group: lp, baseY: 0.04, x: lx, z: lz, phase: lx, amp: 0.72, sway: 0.025 });
      }
    }
    for (const [rx, rz, sd] of [[-8.5, 34.5, 1], [8.8, 33.8, 2], [-58, 8, 3], [58, 10, 4]]) {
      const rc = buildReedCluster(sd);
      rc.position.set(rx, 0, rz);
      root.add(rc);
      swayTargets.push(rc);
    }
    for (const [bx, bz] of [[16, 4], [-18, 10], [-14, -78], [16, -78]]) {
      if (!hasSafeClearance(bx, bz, 1.05)) continue;
      const buoy = buildChannelBuoy();
      buoy.position.set(bx, 0, bz);
      root.add(buoy);
      bobbingProps.push({ group: buoy, baseY: 0, x: bx, z: bz, phase: bz, amp: 1.0, sway: 0.09 });
      circleColliders.push({ x: bx, z: bz, radius: 1.05 });
    }
    for (const [lx, lz, rot, sd] of [[-16, -6, 0.45, 1], [21, 50, -0.5, 2]]) {
      if (!hasSafeClearance(lx, lz, 1.45)) continue;
      const log = buildFloatingLog(sd);
      log.position.set(lx, 0, lz);
      log.rotation.y = rot;
      root.add(log);
      bobbingProps.push({ group: log, baseY: 0, x: lx, z: lz, phase: lx, amp: 0.85, sway: 0.05 });
      circleColliders.push({ x: lx, z: lz, radius: 1.45 });
    }
    if (hasSafeClearance(-13.5, 22, 0.85)) {
      const barrel = buildWoodenBarrel(0.95);
      barrel.position.set(-13.5, -0.25, 22);
      barrel.rotation.z = 0.24;
      root.add(barrel);
      bobbingProps.push({ group: barrel, baseY: -0.25, x: -13.5, z: 22, phase: 2, amp: 0.9, sway: 0.1 });
      circleColliders.push({ x: -13.5, z: 22, radius: 0.85 });
    }

    const bush = buildBushCluster(4, '#ffe066');
    bush.position.set(-4.5, 1.25, 39.5);
    root.add(bush);

    // Tag dynamic elements so static island/rock/foliage geometry batches cleanly into minimal draw calls
    const lodEntries: DistanceLODEntry[] = [];
    if (forwardGate) forwardGate.rig.group.userData.noBatch = true;
    if (returnGate) returnGate.rig.group.userData.noBatch = true;
    for (const cp of questCheckpoints) {
      cp.rig.group.userData.noBatch = true;
    }
    for (const bp of bobbingProps) {
      bp.group.userData.noBatch = true;
      lodEntries.push({ object: bp.group, x: bp.x, z: bp.z, cullDist: 105, lodDist: 65 });
    }
    for (const sw of swayTargets) {
      if (sw instanceof THREE.Group) {
        batchStaticGroup(sw);
      }
      sw.userData.noBatch = true;
    }

    batchStaticGroup(root);

    while (shoreUniforms.length < 18) {
      shoreUniforms.push(new THREE.Vector4(999, 999, 1, 0));
    }

    return {
      root,
      circleColliders,
      boxColliders,
      bobbingProps,
      shoreUniforms: shoreUniforms.slice(0, 18),
      dockFlag: dock.flagMesh,
      dockBeaconMat: dock.beaconMat,
      mooringPostWorld: dock.mooringPostWorld,
      npcMounts: village.npcMounts,
      interactZones: village.interactZones,
      forwardGate,
      returnGate,
      questCheckpoints,
      duckHotspots,
      swayTargets,
      lanternMats,
      smokeOrigins,
      flowerCenters,
      lodEntries,
    };
  }

  public getQuestDef(id: MapId) {
    return WORLD_QUESTS[id];
  }
}

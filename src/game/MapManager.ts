import * as THREE from 'three';
import { MAP_CATALOG, MapId, MapInfo } from '../types/game';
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
import { getFoliagePBR, getRockPBR } from './materials/ProceduralTextures';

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

export interface BuiltMapScene {
  root: THREE.Group;
  circleColliders: CircleCollider[];
  boxColliders: BoxCollider[];
  bobbingProps: BobbingProp[];
  shoreUniforms: THREE.Vector4[];
  dockFlag: THREE.Mesh;
  dockBeaconMat: THREE.MeshStandardMaterial;
  mooringPostWorld: THREE.Vector3;
}

function buildPalmTree(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#9a683a', roughness: 0.85 });
  const frondMat = new THREE.MeshStandardMaterial({
    map: getFoliagePBR('#4cc952').map,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const cocoMat = new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.8 });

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

  // Coconuts under crown
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), cocoMat);
    coco.position.set(leanX + Math.cos(a) * 0.24, 3.92, leanZ + Math.sin(a) * 0.24);
    g.add(coco);
  }

  // 7 arching tropical palm fronds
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
      obj.material = new THREE.MeshStandardMaterial({
        map: getFoliagePBR(autumnCols[idx % autumnCols.length]).map,
        roughness: 0.78,
      });
      idx++;
    }
  });
  g.add(base);
  return g;
}

function buildSnowPineTree(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const base = buildStylizedTree('pine', 1.15, seed);
  const snowMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });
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
  const mat = new THREE.MeshStandardMaterial({
    color: '#e6f6ff',
    roughness: 0.24,
    metalness: 0.08,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function buildSandyIslet(radius: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({
    map: getRockPBR('#f7e3b5', false).map,
    roughness: 0.88,
  });
  const mound = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), sandMat);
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

    // 1. Detailed Wooden Dock (present on all maps)
    const dock = buildDetailedWoodenDock();
    root.add(dock.group);

    // 2. Horizon Hills & Backdrop
    root.add(buildHorizonLandscape());

    // Helper to register island + collider + shader foam
    const addIslandCollider = (x: number, z: number, r: number) => {
      circleColliders.push({ x, z, radius: r + 0.4 });
      if (shoreUniforms.length < 10) {
        shoreUniforms.push(new THREE.Vector4(x, z, r, 1.0));
      }
    };

    // Ensure foreground props never overlap existing obstacles or pinch boat lanes
    const hasSafeClearance = (x: number, z: number, r: number): boolean => {
      if (Math.hypot(x, z - 17) < 6.8) return false;
      for (const c of circleColliders) {
        if (Math.hypot(x - c.x, z - c.z) < c.radius + r + 4.4) return false;
      }
      for (const b of boxColliders) {
        const m = r + 4.0;
        if (x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m) {
          return false;
        }
      }
      return true;
    };

    if (id === 'green_valley') {
      const specs: { x: number; z: number; r: number; v: 0 | 1 | 2 | 3 | 4 }[] = [
        { x: -28, z: -18, r: 6.4, v: 0 },
        { x: 34, z: -24, r: 7.2, v: 1 },
        { x: -38, z: 22, r: 5.9, v: 2 },
        { x: 38, z: 20, r: 6.1, v: 3 },
        { x: -2, z: -52, r: 6.8, v: 4 },
      ];
      for (const s of specs) {
        const isl = buildUniqueIsland(s.v, s.r);
        isl.position.set(s.x, 0, s.z);
        root.add(isl);
        addIslandCollider(s.x, s.z, s.r);
      }
    } else if (id === 'lotus_paradise') {
      // Narrow curving waterways & dense lotus mats
      const islandSpots: [number, number, number, 0 | 3][] = [
        [-22, -8, 5.4, 3],
        [24, -14, 5.6, 0],
        [-30, 22, 5.2, 3],
        [32, 18, 5.5, 0],
      ];
      for (const [x, z, r, v] of islandSpots) {
        const isl = buildUniqueIsland(v, r);
        isl.position.set(x, 0, z);
        root.add(isl);
        addIslandCollider(x, z, r);
      }
      // 38 lush lily pads & blooming lotuses forming narrow scenic passages
      for (let i = 0; i < 38; i++) {
        const ang = (i / 38) * Math.PI * 2;
        const rad = 12 + (i % 5) * 9.5;
        const lx = Math.cos(ang) * rad;
        const lz = Math.sin(ang) * rad - 4;
        if (Math.hypot(lx, lz - 17) < 7) continue;
        const lp = buildLilyPadAndLotus(i % 2 === 0, i % 3 === 0 ? 'white' : 'pink', 1.25 + (i % 3) * 0.25);
        lp.position.set(lx, 0.05, lz);
        lp.rotation.y = i * 0.7;
        root.add(lp);
        bobbingProps.push({ group: lp, baseY: 0.05, x: lx, z: lz, phase: i, amp: 0.7, sway: 0.03 });
      }
    } else if (id === 'misty_forest') {
      const specs: { x: number; z: number; r: number; v: 1 | 2 | 3 }[] = [
        { x: -24, z: -14, r: 6.4, v: 1 },
        { x: 28, z: -22, r: 6.8, v: 2 },
        { x: -34, z: 22, r: 5.8, v: 3 },
        { x: 34, z: 18, r: 6.0, v: 1 },
        { x: 0, z: -48, r: 6.6, v: 3 },
      ];
      for (const s of specs) {
        const isl = buildUniqueIsland(s.v, s.r);
        isl.position.set(s.x, 0, s.z);
        root.add(isl);
        addIslandCollider(s.x, s.z, s.r);
      }
      // Extra tall pine rock outcrops
      for (const [rx, rz] of [[-12, -30], [16, -34], [-44, -4], [46, -6]]) {
        const rck = buildSculptedRock(3.2, rx, '#6d7578', true);
        rck.position.set(rx, 0.2, rz);
        const pine = buildStylizedTree('pine', 1.35, rx);
        pine.position.set(rx, 1.3, rz);
        root.add(rck, pine);
        addIslandCollider(rx, rz, 3.3);
      }
    } else if (id === 'tropical_island') {
      // Sandy beach islets with palm trees!
      for (const [ix, iz, r, sd] of [
        [-26, -16, 6.2, 1],
        [30, -20, 6.8, 2],
        [-34, 20, 5.6, 3],
        [34, 16, 5.9, 4],
        [0, -50, 7.0, 5],
      ]) {
        const islet = buildSandyIslet(r, sd);
        islet.position.set(ix, 0, iz);
        root.add(islet);
        addIslandCollider(ix, iz, r);
      }
    } else if (id === 'autumn_lake') {
      const spots: [number, number, number][] = [
        [-26, -16, 6.2],
        [30, -22, 6.6],
        [-34, 20, 5.8],
        [36, 18, 6.0],
        [0, -48, 6.4],
      ];
      spots.forEach(([ix, iz, r], idx) => {
        const isl = buildUniqueIsland(idx % 2 === 0 ? 0 : 2, r);
        isl.position.set(ix, 0, iz);
        root.add(isl);
        const maple = buildAutumnMapleTree(idx + 5);
        maple.position.set(ix - 1.2, 1.15, iz + 1.2);
        root.add(maple);
        addIslandCollider(ix, iz, r);
      });
    } else if (id === 'frozen_lake') {
      // Snow-dusted pine islands + navigable floating polygonal ice floes!
      const snowMat = new THREE.MeshStandardMaterial({ color: '#f1f8ff', roughness: 0.85 });
      for (const [ix, iz, r, sd] of [
        [-28, -18, 6.2, 1],
        [32, -24, 6.8, 2],
        [-36, 20, 5.8, 3],
        [36, 18, 5.8, 4],
      ]) {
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

      // Floating Ice Floes carving cold channels (collidable)
      for (const [fx, fz, fr, sd] of [
        [-14, -4, 3.0, 1],
        [16, -8, 3.2, 2],
        [-18, 12, 2.8, 3],
        [20, 10, 2.7, 4],
        [0, -34, 3.8, 5],
        [-42, -8, 3.5, 6],
        [44, -6, 3.4, 7],
      ]) {
        const floe = buildIceFloe(fr, sd);
        floe.position.set(fx, 0.08, fz);
        root.add(floe);
        bobbingProps.push({ group: floe, baseY: 0.08, x: fx, z: fz, phase: sd, amp: 0.65, sway: 0.025 });
        addIslandCollider(fx, fz, fr);
      }
    } else if (id === 'night_glow') {
      // Moonlit lantern islands + abundant glowing floating water lanterns!
      for (const [ix, iz, r, v] of [
        [-28, -18, 6.2, 3],
        [32, -22, 6.8, 1],
        [-36, 20, 5.8, 3],
        [36, 18, 5.8, 0],
        [0, -50, 6.6, 4],
      ] as [number, number, number, 0 | 1 | 3 | 4][]) {
        const isl = buildUniqueIsland(v, r);
        isl.position.set(ix, 0, iz);
        root.add(isl);
        addIslandCollider(ix, iz, r);
      }
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const rad = 13 + (i % 3) * 14;
        const fx = Math.cos(ang) * rad;
        const fz = Math.sin(ang) * rad;
        const lantern = buildFloatingLantern();
        lantern.position.set(fx, 0.02, fz);
        root.add(lantern);
        bobbingProps.push({ group: lantern, baseY: 0.02, x: fx, z: fz, phase: i, amp: 0.85, sway: 0.05 });
      }
    } else {
      // STORMY OCEAN LAKE: rocky sea stacks + lighthouse crag + extra maritime buoys!
      for (const [ix, iz, r, v] of [
        [-30, -20, 6.6, 4],
        [34, -22, 7.0, 4],
        [-38, 22, 6.0, 2],
        [38, 20, 6.2, 4],
        [0, -52, 7.2, 4],
      ] as [number, number, number, 2 | 4][]) {
        const isl = buildUniqueIsland(v, r);
        isl.position.set(ix, 0, iz);
        root.add(isl);
        addIslandCollider(ix, iz, r);
      }
      for (const [bx, bz] of [[-12, -6], [14, -10], [-20, 12], [22, 10], [0, -28], [-24, -32], [26, -34]]) {
        const buoy = buildChannelBuoy();
        buoy.position.set(bx, 0, bz);
        root.add(buoy);
        bobbingProps.push({ group: buoy, baseY: 0, x: bx, z: bz, phase: bx, amp: 1.25, sway: 0.14 });
        circleColliders.push({ x: bx, z: bz, radius: 1.05 });
      }
    }

    // Shared tasteful foreground props (reeds, buoys, driftwood logs, barrels) outside central dock lane
    if (id !== 'lotus_paradise') {
      for (const [lx, lz, flower] of [[-11.5, 13.5, true], [13.5, 12.2, true], [-13.5, 15.2, false], [15.5, 14.2, false]] as [number, number, boolean][]) {
        const lp = buildLilyPadAndLotus(flower, 'pink', 1.05);
        lp.position.set(lx, 0.04, lz);
        root.add(lp);
        bobbingProps.push({ group: lp, baseY: 0.04, x: lx, z: lz, phase: lx, amp: 0.72, sway: 0.025 });
      }
    }
    for (const [rx, rz, sd] of [[-8.5, 34.5, 1], [8.8, 33.8, 2]]) {
      const rc = buildReedCluster(sd);
      rc.position.set(rx, 0, rz);
      root.add(rc);
    }
    for (const [bx, bz] of [[16, 4], [-18, 10]]) {
      if (!hasSafeClearance(bx, bz, 1.05)) continue;
      const buoy = buildChannelBuoy();
      buoy.position.set(bx, 0, bz);
      root.add(buoy);
      bobbingProps.push({ group: buoy, baseY: 0, x: bx, z: bz, phase: bz, amp: 1.0, sway: 0.09 });
      circleColliders.push({ x: bx, z: bz, radius: 1.05 });
    }
    for (const [lx, lz, rot, sd] of [[-16, -6, 0.45, 1], [21, 26, -0.5, 2]]) {
      if (!hasSafeClearance(lx, lz, 1.45)) continue;
      const log = buildFloatingLog(sd);
      log.position.set(lx, 0, lz);
      log.rotation.y = rot;
      root.add(log);
      bobbingProps.push({ group: log, baseY: 0, x: lx, z: lz, phase: lx, amp: 0.85, sway: 0.05 });
      circleColliders.push({ x: lx, z: lz, radius: 1.45 });
    }
    if (hasSafeClearance(-14, 24, 0.85)) {
      const barrel = buildWoodenBarrel(0.95);
      barrel.position.set(-14, -0.25, 24);
      barrel.rotation.z = 0.24;
      root.add(barrel);
      bobbingProps.push({ group: barrel, baseY: -0.25, x: -14, z: 24, phase: 2, amp: 0.9, sway: 0.1 });
      circleColliders.push({ x: -14, z: 24, radius: 0.85 });
    }

    const bush = buildBushCluster(4, '#ffe066');
    bush.position.set(-4.5, 1.25, 39.5);
    root.add(bush);

    while (shoreUniforms.length < 10) {
      shoreUniforms.push(new THREE.Vector4(999, 999, 1, 0));
    }

    return {
      root,
      circleColliders,
      boxColliders,
      bobbingProps,
      shoreUniforms: shoreUniforms.slice(0, 10),
      dockFlag: dock.flagMesh,
      dockBeaconMat: dock.beaconMat,
      mooringPostWorld: dock.mooringPostWorld,
    };
  }
}

import * as THREE from 'three';
import {
  getFoliageMat,
  getRockMat,
  getRoofTileMat,
  getSandMat,
  getWoodMat,
} from '../materials/MaterialLibrary';
import { addGroundingContactShadow } from '../WorldOptimizer';
import {
  buildBushCluster,
  buildLilyPadAndLotus,
  buildReedCluster,
  buildSculptedRock,
  buildStylizedTree,
  buildWoodenBarrel,
} from './EnvironmentProps';

export type SmallIslandKind =
  | 'sandbar'
  | 'rock_spire'
  | 'ancient_tree'
  | 'flower_meadow'
  | 'lotus_cove'
  | 'wooden_bridge_islet'
  | 'rest_hut';

export interface IslandBuildOutput {
  group: THREE.Group;
  swayTargets: THREE.Object3D[];
  lanternMats: THREE.MeshStandardMaterial[];
  smokeOrigins: THREE.Vector3[];
  flowerCenters: THREE.Vector3[];
}

function makeTextCanvasBoard(title: string, bgHex: string, accentHex: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 14;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = '#fff9eb';
    ctx.font = 'bold 46px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 82);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.3, 0.22),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 }),
  );
}

/**
 * 7 handcrafted small island & scenic cove landmarks so the expanded lake feels alive & varied.
 */
export function buildSmallIsland(
  kind: SmallIslandKind,
  radius: number,
  seed: number,
): IslandBuildOutput {
  const group = new THREE.Group();
  const swayTargets: THREE.Object3D[] = [];
  const lanternMats: THREE.MeshStandardMaterial[] = [];
  const smokeOrigins: THREE.Vector3[] = [];
  const flowerCenters: THREE.Vector3[] = [];

  const grassMat = getFoliageMat(kind === 'lotus_cove' ? '#4fb04d' : '#5bb849', 0.82);
  const sandMat = getSandMat('#ecd59f');
  const woodMat = getWoodMat('#8f5427', 4, true, 0.76);

  // Layered shoreline pebbles & boulders around rim for organic transition into water
  const ringCount = 6;
  for (let i = 0; i < ringCount; i++) {
    const ang = (i / ringCount) * Math.PI * 2 + seed * 0.43;
    const pebble = buildSculptedRock(0.45 + ((i + seed) % 3) * 0.2, seed + i * 2, '#82817a', i % 2 === 0);
    pebble.position.set(
      Math.cos(ang) * radius * 0.86,
      0.08,
      Math.sin(ang) * radius * 0.86,
    );
    group.add(pebble);
  }

  if (kind === 'sandbar') {
    const sandBank = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.82, radius * 1.02, 0.56, 16),
      sandMat,
    );
    sandBank.position.y = 0.22;
    sandBank.receiveShadow = true;
    sandBank.castShadow = true;
    group.add(sandBank);

    const drift = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.21, 1.9, 8),
      woodMat,
    );
    drift.rotation.z = Math.PI / 2;
    drift.rotation.y = seed * 0.8;
    drift.position.set(0.3, 0.56, 0.2);
    group.add(drift);

    const reed = buildReedCluster(seed + 1);
    reed.position.set(-radius * 0.52, 0.12, 0.4);
    swayTargets.push(reed);
    group.add(reed);
    return { group, swayTargets, lanternMats, smokeOrigins, flowerCenters };
  }

  // Standard mossy rock + contoured grass turf bank
  const stoneBase = buildSculptedRock(radius * 0.94, seed * 7, '#7d7f84', true);
  stoneBase.scale.set(1.06, 0.34, 1.02);
  stoneBase.position.y = 0.1;
  group.add(stoneBase);

  if (kind === 'rock_spire') {
    const mainSpire = buildSculptedRock(radius * 0.54, seed + 11, '#787d85', true);
    mainSpire.scale.set(0.85, 1.65, 0.85);
    mainSpire.position.set(0.15, 0.95, -0.1);
    group.add(mainSpire);
    const sideRock = buildSculptedRock(radius * 0.38, seed + 17, '#89857d', true);
    sideRock.position.set(-radius * 0.38, 0.52, 0.35);
    group.add(sideRock);
    const reeds = buildReedCluster(seed);
    reeds.position.set(radius * 0.62, 0.05, 0.5);
    swayTargets.push(reeds);
    group.add(reeds);
    return { group, swayTargets, lanternMats, smokeOrigins, flowerCenters };
  }

  const grassMound = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.74, radius * 0.9, 0.64, 14),
    grassMat,
  );
  grassMound.position.y = 0.68;
  grassMound.castShadow = true;
  grassMound.receiveShadow = true;
  group.add(grassMound);

  if (kind === 'ancient_tree') {
    const tree = buildStylizedTree(seed % 2 === 0 ? 'oak' : 'sakura', 1.38, seed);
    tree.position.set(0, 0.96, 0);
    swayTargets.push(tree);
    group.add(tree);

    const b1 = buildBushCluster(seed + 1, '#fff6a9');
    b1.position.set(-radius * 0.44, 0.9, radius * 0.25);
    group.add(b1);
    flowerCenters.push(new THREE.Vector3(-radius * 0.44, 1.5, radius * 0.25));
  } else if (kind === 'flower_meadow') {
    const flColors = ['#ff85b3', '#ffe066', '#c084fc', '#ffffff'];
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + seed;
      const fx = Math.cos(a) * radius * 0.44;
      const fz = Math.sin(a) * radius * 0.44;
      const bush = buildBushCluster(seed + f, flColors[f % flColors.length]);
      bush.position.set(fx, 0.9, fz);
      group.add(bush);
      flowerCenters.push(new THREE.Vector3(fx, 1.45, fz));
    }
    const saplings = buildStylizedTree('orchard', 0.85, seed + 3);
    saplings.position.set(0.15, 0.96, -0.15);
    swayTargets.push(saplings);
    group.add(saplings);
  } else if (kind === 'lotus_cove') {
    const willow = buildStylizedTree('willow', 1.05, seed + 2);
    willow.position.set(-0.2, 0.95, -0.2);
    swayTargets.push(willow);
    group.add(willow);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + seed;
      const pad = buildLilyPadAndLotus(i % 2 === 0, i % 2 === 0 ? 'pink' : 'white', 1.05);
      pad.position.set(Math.cos(a) * (radius + 0.9), 0.05, Math.sin(a) * (radius + 0.9));
      group.add(pad);
    }
  } else if (kind === 'wooden_bridge_islet') {
    const tree = buildStylizedTree('oak', 0.92, seed + 5);
    tree.position.set(-radius * 0.3, 0.96, -0.2);
    swayTargets.push(tree);
    group.add(tree);

    // Small arched wooden dock / boardwalk bridge jutting toward shore
    for (let i = 0; i < 5; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.42), woodMat);
      const pz = radius * 0.45 + i * 0.48;
      plank.position.set(0.25, 0.86 - i * 0.04, pz);
      plank.castShadow = true;
      group.add(plank);
    }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.5, 8), woodMat);
    post.position.set(0.82, 0.88, radius * 0.45 + 1.8);
    group.add(post);

    const barrel = buildWoodenBarrel(0.75);
    barrel.position.set(-0.55, 0.96, radius * 0.25);
    group.add(barrel);
  } else {
    // rest_hut: Cozy small wooden shelter + terracotta roof + warm lantern + smoking stove chimney
    const roofMat = getRoofTileMat('#c4563a', 1, 1);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 2.1), woodMat);
    deck.position.set(0, 1.02, 0);
    deck.castShadow = true;
    group.add(deck);
    addGroundingContactShadow(group, 1.25, 1.15, 1.14, 0.45);

    for (const [px, pz] of [[-0.9, -0.8], [0.9, -0.8], [-0.9, 0.8], [0.9, 0.8]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.7, 8), woodMat);
      col.position.set(px, 1.9, pz);
      col.castShadow = true;
      group.add(col);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.05, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 3.22, 0);
    roof.castShadow = true;
    group.add(roof);

    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#fff3ba',
      emissive: '#ffaa22',
      emissiveIntensity: 1.15,
      roughness: 0.25,
    });
    lanternMats.push(lanternMat);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.28, 8), lanternMat);
    lantern.position.set(0.85, 2.35, 0.85);
    lantern.userData.noBatch = true;
    group.add(lantern);
    smokeOrigins.push(new THREE.Vector3(0, 3.7, 0));
  }

  const reeds = buildReedCluster(seed + 4);
  reeds.position.set(-radius * 0.72, 0.04, -radius * 0.32);
  swayTargets.push(reeds);
  group.add(reeds);

  for (const sw of swayTargets) {
    sw.userData.noBatch = true;
  }

  return { group, swayTargets, lanternMats, smokeOrigins, flowerCenters };
}

/**
 * 3D Waterway Harbor Gate connecting consecutive lake maps.
 */
export function buildWaterwayGate(
  label: string,
  isReturn: boolean,
): {
  group: THREE.Group;
  barrierMesh: THREE.Group;
  portalMesh: THREE.Mesh;
  beaconMats: THREE.MeshStandardMaterial[];
  setUnlocked: (unlocked: boolean) => void;
} {
  const group = new THREE.Group();
  const woodMat = getWoodMat(isReturn ? '#6f4e37' : '#8d5324', 4, true, 0.74);
  const stoneMat = getRockMat('#79808a', true, true, false);

  const beaconMats: THREE.MeshStandardMaterial[] = [];

  // Twin stone & timber gate piers flanking a 9.6m navigable canal
  for (const sx of [-5.2, 5.2]) {
    const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 2.2, 8), stoneMat);
    stoneBase.position.set(sx, 0.6, 0);
    stoneBase.castShadow = true;
    group.add(stoneBase);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 5.2, 10), woodMat);
    tower.position.set(sx, 4.1, 0);
    tower.castShadow = true;
    group.add(tower);

    const bMat = new THREE.MeshStandardMaterial({
      color: '#fff6cc',
      emissive: isReturn ? '#38bdf8' : '#ef4444',
      emissiveIntensity: 1.3,
      roughness: 0.25,
    });
    beaconMats.push(bMat);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), bMat);
    beacon.position.set(sx, 7.0, 0);
    group.add(beacon);
  }

  // Overhead crossbeam + Destination signboard
  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.48, 0.52), woodMat);
  crossBeam.position.set(0, 6.2, 0);
  crossBeam.castShadow = true;
  group.add(crossBeam);

  const signBoard = makeTextCanvasBoard(
    label,
    isReturn ? '#1e4e6e' : '#7a3e16',
    isReturn ? '#7dd3fc' : '#fde047',
  );
  signBoard.position.set(0, 7.15, 0);
  group.add(signBoard);

  // Shimmering water passage band
  const portalMat = new THREE.MeshBasicMaterial({
    color: isReturn ? 0x38bdf8 : 0x4ade80,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const portalMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 3.0), portalMat);
  portalMesh.rotation.x = -Math.PI / 2;
  portalMesh.position.set(0, 0.14, 0);
  group.add(portalMesh);

  // Red/white floating boom barrier shown when gate is locked
  const barrierMesh = new THREE.Group();
  const redM = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });
  const whiteM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
  for (let i = -3; i <= 3; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.28, 10), Math.abs(i) % 2 === 0 ? redM : whiteM);
    seg.rotation.z = Math.PI / 2;
    seg.position.set(i * 1.25, 0.45, 0);
    seg.castShadow = true;
    barrierMesh.add(seg);
  }
  group.add(barrierMesh);

  const setUnlocked = (unlocked: boolean) => {
    barrierMesh.visible = !unlocked;
    portalMat.color.setHex(unlocked ? (isReturn ? 0x38bdf8 : 0x4ade80) : 0xef4444);
    portalMat.opacity = unlocked ? 0.38 : 0.18;
    for (const m of beaconMats) {
      m.emissive.setHex(unlocked ? (isReturn ? 0x38bdf8 : 0x22c55e) : 0xef4444);
    }
  };
  setUnlocked(isReturn);

  return { group, barrierMesh, portalMesh, beaconMats, setUnlocked };
}

/**
 * Glowing floating quest checkpoint ring + floating buoy pillar.
 */
export function buildQuestCheckpointBuoy(index: number): {
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  setVisited: (v: boolean) => void;
} {
  const group = new THREE.Group();
  const ringGeo = new THREE.RingGeometry(3.4, 4.1, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.15;
  group.add(ring);

  const baseMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.42 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.7, 12), baseMat);
  base.position.y = 0.25;
  group.add(base);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    emissive: '#38bdf8',
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), beaconMat);
  orb.position.y = 1.45 + (index % 2) * 0.15;
  group.add(orb);

  const setVisited = (v: boolean) => {
    ringMat.color.setHex(v ? 0x4ade80 : 0x38bdf8);
    ringMat.opacity = v ? 0.28 : 0.78;
    beaconMat.emissive.setHex(v ? 0x4ade80 : 0x38bdf8);
    beaconMat.emissiveIntensity = v ? 0.45 : 1.45;
  };

  return { group, ringMat, beaconMat, setVisited };
}

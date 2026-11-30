import * as THREE from 'three';
import { NPCId } from '../../types/game';
import {
  getFoliageMat,
  getMetalMat,
  getPaintedAccentMat,
  getRockMat,
  getRoofTileMat,
  getStuccoMat,
  getWarmWindowGlassMat,
  getWoodMat,
  getWovenMat,
} from '../materials/MaterialLibrary';
import { getScoopNetTexture } from '../materials/ProceduralTextures';
import { addGroundingContactShadow, batchStaticGroup } from '../WorldOptimizer';
import { buildBoatById } from './BoatModels';
import {
  buildBushCluster,
  buildReedCluster,
  buildSculptedRock,
  buildStylizedTree,
  buildWoodenBarrel,
} from './EnvironmentProps';
import { buildNetById } from './NetModels';

export interface VillageBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface VillageCircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface VillageInteractZone {
  id: NPCId;
  x: number;
  z: number;
  radius: number;
}

export interface VillageBuildResult {
  group: THREE.Group;
  boxColliders: VillageBoxCollider[];
  circleColliders: VillageCircleCollider[];
  interactZones: VillageInteractZone[];
  npcMounts: Partial<Record<NPCId, { pos: THREE.Vector3; facingYaw: number }>>;
  lanternMats: THREE.MeshStandardMaterial[];
  smokeOrigins: THREE.Vector3[];
  flowerCenters: THREE.Vector3[];
}

function makeShopSign(title: string, bgHex: string, borderHex: string, textHex = '#fff8e7'): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grd = ctx.createLinearGradient(0, 0, 0, 144);
    grd.addColorStop(0, bgHex);
    grd.addColorStop(1, borderHex);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = '#fff3d1';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 128);
    ctx.fillStyle = textHex;
    ctx.font = 'bold 42px Fredoka, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 74);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.25, 0.16),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58 }),
  );
}

function makePier(
  width: number,
  length: number,
  woodMat: THREE.MeshStandardMaterial,
  beamMat: THREE.MeshStandardMaterial,
  ropeMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const g = new THREE.Group();
  const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, length), woodMat);
  deck.position.y = 0.78;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  const halfW = width * 0.44;
  const halfL = length * 0.44;
  for (const [px, pz] of [
    [-halfW, -halfL],
    [halfW, -halfL],
    [-halfW, halfL],
    [halfW, halfL],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 2.1, 10), beamMat);
    post.position.set(px, 0.5, pz);
    post.castShadow = true;
    g.add(post);

    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 6, 14), ropeMat);
    rope.rotation.x = Math.PI / 2;
    rope.position.set(px, 1.28, pz);
    g.add(rope);
  }
  return g;
}

/**
 * Full 3-Shop Lakeside Commercial Village anchoring Map 1 (Green Valley Lake):
 * 1) Xưởng Thuyền Mộc Lam (West-South shore)
 * 2) Tiệm Vợt Sóng Xanh (East-South shore)
 * 3) Vựa Vịt Bờ Lau (West Cove Trading Hall)
 */
export function buildTradingVillage(): VillageBuildResult {
  const group = new THREE.Group();
  const boxColliders: VillageBoxCollider[] = [];
  const circleColliders: VillageCircleCollider[] = [];
  const interactZones: VillageInteractZone[] = [];
  const npcMounts: Partial<Record<NPCId, { pos: THREE.Vector3; facingYaw: number }>> = {};
  const lanternMats: THREE.MeshStandardMaterial[] = [];
  const smokeOrigins: THREE.Vector3[] = [];
  const flowerCenters: THREE.Vector3[] = [];

  const woodA = getWoodMat('#a96936', 5, true, 0.74);
  const woodB = getWoodMat('#854c22', 4, true, 0.78);
  const creamWall = getStuccoMat('#f7edd5');
  const blueTrim = getPaintedAccentMat('#1b7bb5', 0.56);
  const roofClay = getRoofTileMat('#c44d34', 2, 2);
  const roofBlue = getRoofTileMat('#1d6fa3', 2, 2);
  const roofThatch = getWovenMat('#d8a852', true);
  const grassMat = getFoliageMat('#5ab54a', 0.82);
  const stoneMat = getRockMat('#8a857b', true, true, false);
  const ropeMat = getWovenMat('#dfc080', true);
  const ironMat = getMetalMat('#394554', 0.78, 0.34);
  const windowGlass = getWarmWindowGlassMat();
  const doorDark = getPaintedAccentMat('#3b210e', 0.88);

  const addFramedWindow = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    rotY = 0,
  ) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    wg.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.18, 0.16), woodB);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.94, 0.2), windowGlass);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.96, 0.22), woodB);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.08, 0.22), woodB);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.28), woodA);
    sill.position.y = -0.6;
    wg.add(frame, pane, mullionV, mullionH, sill);
    parent.add(wg);
  };

  const makeLantern = (x: number, y: number, z: number, parent: THREE.Group) => {
    const lMat = new THREE.MeshStandardMaterial({
      color: '#fff5bf',
      emissive: '#ffaa22',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    });
    lanternMats.push(lMat);
    const postArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.12), ironMat);
    postArm.position.set(x, y + 0.35, z);
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.34, 8), lMat);
    bulb.position.set(x, y, z);
    bulb.userData.noBatch = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.18, 8), ironMat);
    cap.position.set(x, y + 0.24, z);
    parent.add(postArm, bulb, cap);
  };

  // Seamless South Shoreline Grass Terrace linking Boatyard - Center Dock - Net Shop
  for (const [bx, bz, sx, sz] of [
    [-24, 38, 12.5, 11],
    [-12, 41, 10, 8],
    [12, 41, 10, 8],
    [24, 38, 12.5, 11],
  ]) {
    const bank = new THREE.Mesh(new THREE.CylinderGeometry(sx * 0.92, sx * 1.05, 1.4, 14), grassMat);
    bank.scale.set(1, 1, sz / sx);
    bank.position.set(bx, 0.65, bz);
    bank.receiveShadow = true;
    group.add(bank);
  }
  for (const [rx, rz] of [[-16, 36], [-32, 34], [16, 36], [32, 34]]) {
    const rock = buildSculptedRock(2.4, Math.abs(rx), '#817d74', true);
    rock.scale.set(1.2, 0.5, 1.1);
    rock.position.set(rx, 0.2, rz);
    group.add(rock);
  }
  const tLeft = buildStylizedTree('oak', 1.25, 44);
  tLeft.position.set(-14, 1.15, 38.5);
  const tRight = buildStylizedTree('sakura', 1.25, 51);
  tRight.position.set(14, 1.15, 38.5);
  const bLeft = buildBushCluster(19, '#ff85b3');
  bLeft.position.set(-18.5, 1.1, 35.5);
  const bRight = buildBushCluster(23, '#fde047');
  bRight.position.set(18.5, 1.1, 35.5);
  flowerCenters.push(new THREE.Vector3(-18.5, 1.6, 35.5), new THREE.Vector3(18.5, 1.6, 35.5));
  group.add(tLeft, tRight, bLeft, bRight);

  // =========================================================================
  // 1) XƯỞNG THUYỀN MỘC LAM (Boatyard Workshop) at (-24, 0, 31)
  // =========================================================================
  const yard = new THREE.Group();
  yard.position.set(-24, 0, 31);
  group.add(yard);

  const yardDeck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.6, 8.8), woodB);
  yardDeck.position.set(0, 0.95, 1.5);
  yardDeck.receiveShadow = true;
  yard.add(yardDeck);

  const workshopHall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.6, 5.2), creamWall);
  workshopHall.position.set(0, 3.0, 2.2);
  workshopHall.castShadow = true;
  workshopHall.receiveShadow = true;
  yard.add(workshopHall);

  // Stone foundation plinth + corner rafters + multi-pane glowing glass windows
  const yardPlinth = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.42, 5.6), stoneMat);
  yardPlinth.position.set(0, 1.38, 2.2);
  yard.add(yardPlinth);
  addFramedWindow(yard, -2.2, 3.1, -0.42);
  addFramedWindow(yard, 2.2, 3.1, -0.42);
  addFramedWindow(yard, -3.62, 3.1, 2.2, Math.PI / 2);
  addFramedWindow(yard, 3.62, 3.1, 2.2, Math.PI / 2);

  // Exposed timber framing beams
  for (const bx of [-3.55, 0, 3.55]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.7, 5.35), woodB);
    beam.position.set(bx, 3.0, 2.2);
    yard.add(beam);
  }
  // Open front doorway + warm interior
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 0.2), doorDark);
  door.position.set(0, 2.55, -0.4);
  yard.add(door);
  addGroundingContactShadow(yard, 3.9, 2.9, 1.26, 0.48).position.set(0, 1.26, 2.2);

  const roofYard = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), roofClay);
  roofYard.rotation.y = Math.PI / 4;
  roofYard.scale.set(1.22, 1, 0.95);
  roofYard.position.set(0, 6.0, 2.2);
  roofYard.castShadow = true;
  yard.add(roofYard);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.75), stoneMat);
  chimney.position.set(-2.2, 6.3, 2.8);
  yard.add(chimney);
  smokeOrigins.push(new THREE.Vector3(-26.2, 7.5, 33.8));

  const boatSign = makeShopSign('XƯỞNG THUYỀN MỘC LAM', '#8c4e20', '#5a2f10');
  boatSign.position.set(0, 4.75, -0.52);
  yard.add(boatSign);

  // Jetty extending forward toward z = 22.5 (world)
  const yardPier = makePier(4.6, 6.5, woodA, woodB, ropeMat);
  yardPier.position.set(0, 0, -5.8);
  yard.add(yardPier);
  makeLantern(-2.1, 2.05, -8.5, yard);
  makeLantern(2.1, 2.05, -8.5, yard);

  // Workshop props: stacked timber planks, workbench, barrels, and 2 real miniature 3D showcase boats!
  const planks = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 1.1), woodA);
  planks.position.set(3.4, 1.55, -1.2);
  planks.castShadow = true;
  const barrelY = buildWoodenBarrel(0.9);
  barrelY.position.set(-3.4, 1.25, -1.6);
  yard.add(planks, barrelY);

  const miniClassic = buildBoatById(
    { id: 'classic', hullColor: '#9c5a2d', plankColor: '#bf7942', trimColor: '#6b3917', accentColor: '#ff6b4a' },
    { hull: woodA, plank: woodA, trim: woodB, rope: ropeMat },
  ).root;
  miniClassic.scale.setScalar(0.42);
  miniClassic.position.set(-3.7, 0.08, -7.2);
  miniClassic.rotation.y = 0.5;
  yard.add(miniClassic);

  const miniCat = buildBoatById(
    { id: 'catamaran', hullColor: '#1b9aaa', plankColor: '#d99e5b', trimColor: '#0e5866', accentColor: '#ffe066' },
    { hull: blueTrim, plank: woodA, trim: blueTrim, rope: ropeMat },
  ).root;
  miniCat.scale.setScalar(0.38);
  miniCat.position.set(3.8, 0.08, -6.9);
  miniCat.rotation.y = -0.55;
  yard.add(miniCat);

  boxColliders.push({ minX: -29.8, maxX: -18.2, minZ: 21.8, maxZ: 44.0 });
  npcMounts.boat_builder = { pos: new THREE.Vector3(-24, 0.9, 23.2), facingYaw: Math.PI };
  interactZones.push({ id: 'boat_builder', x: -24, z: 17.5, radius: 5.6 });

  // =========================================================================
  // 2) TIỆM VỢT SÓNG XANH (Scoop Net Shop) at (+24, 0, 31)
  // =========================================================================
  const netShop = new THREE.Group();
  netShop.position.set(24, 0, 31);
  group.add(netShop);

  const netDeck = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.6, 8.6), woodA);
  netDeck.position.set(0, 0.95, 1.5);
  netDeck.receiveShadow = true;
  netShop.add(netDeck);

  const netStore = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.5, 5.0), creamWall);
  netStore.position.set(0, 2.95, 2.1);
  netStore.castShadow = true;
  netShop.add(netStore);
  const netPlinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 5.4), stoneMat);
  netPlinth.position.set(0, 1.38, 2.1);
  netShop.add(netPlinth);
  addFramedWindow(netShop, -2.0, 2.95, -0.42);
  addFramedWindow(netShop, 2.0, 2.95, -0.42);
  addFramedWindow(netShop, -3.42, 2.95, 2.1, Math.PI / 2);
  addGroundingContactShadow(netShop, 3.6, 2.7, 1.26, 0.48).position.set(0, 1.26, 2.1);

  // Coastal aqua stripes + curved canopy awning
  const netRoof = new THREE.Mesh(new THREE.ConeGeometry(5.3, 2.3, 4), roofBlue);
  netRoof.rotation.y = Math.PI / 4;
  netRoof.scale.set(1.2, 1, 0.95);
  netRoof.position.set(0, 5.85, 2.1);
  netRoof.castShadow = true;
  netShop.add(netRoof);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.16, 1.8), blueTrim);
  awning.position.set(0, 3.6, -0.95);
  awning.rotation.x = 0.25;
  awning.castShadow = true;
  netShop.add(awning);

  const netSign = makeShopSign('TIỆM VỢT SÓNG XANH', '#0284c7', '#0e4c80');
  netSign.position.set(0, 4.75, -0.5);
  netShop.add(netSign);

  const netPier = makePier(4.4, 6.5, woodA, woodB, ropeMat);
  netPier.position.set(0, 0, -5.8);
  netShop.add(netPier);
  makeLantern(-2.0, 2.05, -8.5, netShop);
  makeLantern(2.0, 2.05, -8.5, netShop);

  // Display Rack with 3 real 3D scoop nets!
  const rackStand = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 0.6), woodB);
  rackStand.position.set(2.8, 1.35, -1.6);
  netShop.add(rackStand);
  const netTex = getScoopNetTexture('#e0f7ff');
  (['wide', 'double_hoop', 'golden'] as const).forEach((nId, idx) => {
    const netRig = buildNetById(nId, netTex).root;
    netRig.scale.setScalar(0.75);
    netRig.position.set(1.8 + idx * 0.95, 2.2, -1.6);
    netRig.rotation.set(0.35, 0.2, 0);
    netShop.add(netRig);
  });

  const spoolBarrel = buildWoodenBarrel(0.85);
  spoolBarrel.position.set(-3.1, 1.25, -1.4);
  netShop.add(spoolBarrel);

  boxColliders.push({ minX: 18.4, maxX: 29.6, minZ: 21.8, maxZ: 44.0 });
  npcMounts.net_maker = { pos: new THREE.Vector3(24, 0.9, 23.2), facingYaw: Math.PI };
  interactZones.push({ id: 'net_maker', x: 24, z: 17.5, radius: 5.6 });

  // =========================================================================
  // 3) VỰA VỊT BỜ LAU (Reed Shore Duck Market) at (-39, 0, 2) facing East
  // =========================================================================
  const market = new THREE.Group();
  market.position.set(-39, 0, 2);
  group.add(market);

  // West bank grassy island mound anchored behind the market
  const mBank = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.8, 1.5, 16), grassMat);
  mBank.scale.set(1.05, 1, 1.25);
  mBank.position.set(-3.5, 0.65, 0);
  mBank.receiveShadow = true;
  market.add(mBank);

  const mFloor = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.6, 10.2), woodA);
  mFloor.position.set(-0.5, 1.0, 0);
  mFloor.receiveShadow = true;
  market.add(mFloor);

  const marketHall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.4, 7.6), creamWall);
  marketHall.position.set(-2.2, 3.0, 0);
  marketHall.castShadow = true;
  market.add(marketHall);
  const marketPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 8.0), stoneMat);
  marketPlinth.position.set(-2.2, 1.38, 0);
  market.add(marketPlinth);
  addFramedWindow(market, 0.42, 3.0, -2.1, Math.PI / 2);
  addFramedWindow(market, 0.42, 3.0, 2.1, Math.PI / 2);
  addGroundingContactShadow(market, 2.9, 4.1, 1.31, 0.48).position.set(-2.2, 1.31, 0);

  const marketRoof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.4, 4), roofThatch);
  marketRoof.rotation.y = Math.PI / 4;
  marketRoof.scale.set(1.0, 1, 1.32);
  marketRoof.position.set(-2.2, 5.8, 0);
  marketRoof.castShadow = true;
  market.add(marketRoof);

  // Wide wooden counter + weighing scale + transport baskets facing Lake East (+X)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 5.2), woodB);
  counter.position.set(1.8, 1.85, 0);
  counter.castShadow = true;
  market.add(counter);

  const scalePole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), ironMat);
  scalePole.position.set(1.8, 2.95, 1.4);
  const scalePan = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.14, 12), getMetalMat('#eab308', 0.7, 0.3));
  scalePan.position.set(1.8, 2.75, 1.4);
  market.add(scalePole, scalePan);

  const marketSign = makeShopSign('VỰA VỊT BỜ LAU', '#d97706', '#92400e');
  marketSign.rotation.y = Math.PI / 2;
  marketSign.position.set(0.55, 4.7, 0);
  market.add(marketSign);

  // Wooden crates & duck transport baskets on pier
  for (const [bx, bz] of [[2.8, -3.2], [2.4, -2.0], [2.9, 3.1]]) {
    const bsk = buildWoodenBarrel(0.78);
    bsk.position.set(bx, 1.25, bz);
    market.add(bsk);
  }

  // Eastward pier reaching to x = -29 (world)
  const marketPier = makePier(5.4, 6.2, woodA, woodB, ropeMat);
  marketPier.rotation.y = Math.PI / 2;
  marketPier.position.set(6.8, 0, 0);
  market.add(marketPier);
  makeLantern(9.4, 2.05, -2.3, market);
  makeLantern(9.4, 2.05, 2.3, market);

  // Signature dense cattail reeds flanking Vựa Vịt Bờ Lau
  for (const [rx, rz] of [[5.5, -5.8], [7.2, -5.0], [5.8, 5.8], [7.4, 4.9], [-2.5, -7.2], [-2.5, 7.2]]) {
    const reed = buildReedCluster(Math.abs(rx + rz));
    reed.position.set(rx, 0.04, rz);
    market.add(reed);
  }
  const treeM = buildStylizedTree('willow', 1.15, 73);
  treeM.position.set(-5.8, 1.25, -4.6);
  market.add(treeM);

  boxColliders.push({ minX: -48.5, maxX: -28.6, minZ: -4.2, maxZ: 8.2 });
  npcMounts.duck_trader = { pos: new THREE.Vector3(-31.2, 0.9, 2.0), facingYaw: Math.PI / 2 };
  interactZones.push({ id: 'duck_trader', x: -24.5, z: 2.0, radius: 5.8 });

  batchStaticGroup(group);

  return {
    group,
    boxColliders,
    circleColliders,
    interactZones,
    npcMounts,
    lanternMats,
    smokeOrigins,
    flowerCenters,
  };
}

/**
 * Compact Harbor Trading Outpost for Maps 2-8 so players can sell ducks & buy upgrades
 * without needing to sail all the way back to Map 1.
 */
export function buildHarborTradingOutpost(): VillageBuildResult {
  const group = new THREE.Group();
  const boxColliders: VillageBoxCollider[] = [];
  const circleColliders: VillageCircleCollider[] = [];
  const interactZones: VillageInteractZone[] = [];
  const npcMounts: Partial<Record<NPCId, { pos: THREE.Vector3; facingYaw: number }>> = {};
  const lanternMats: THREE.MeshStandardMaterial[] = [];
  const smokeOrigins: THREE.Vector3[] = [];
  const flowerCenters: THREE.Vector3[] = [];

  const woodA = getWoodMat('#a96936', 4, true, 0.74);
  const woodB = getWoodMat('#7d461f', 4, true, 0.78);
  const ropeMat = getWovenMat('#dfc080', true);
  const roofGold = getRoofTileMat('#d97706', 2, 2);
  const roofBlue = getRoofTileMat('#0284c7', 2, 2);

  const makeOutpostStall = (
    x: number,
    z: number,
    yaw: number,
    title: string,
    roofMat: THREE.MeshStandardMaterial,
    signBg: string,
    npcId: NPCId,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;

    const raft = makePier(4.6, 4.8, woodA, woodB, ropeMat);
    g.add(raft);

    for (const [px, pz] of [[-1.6, -1.4], [1.6, -1.4], [-1.6, 1.4], [1.6, 1.4]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.3, 8), woodB);
      post.position.set(px, 2.0, pz);
      g.add(post);
    }
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.25, 4), roofMat);
    canopy.rotation.y = Math.PI / 4;
    canopy.position.set(0, 3.65, 0);
    g.add(canopy);

    const sign = makeShopSign(title, signBg, '#3f220d');
    sign.scale.setScalar(0.8);
    sign.position.set(0, 2.95, 1.65);
    g.add(sign);

    const barrel = buildWoodenBarrel(0.75);
    barrel.position.set(-1.5, 0.88, -0.8);
    g.add(barrel);

    const lMat = new THREE.MeshStandardMaterial({ color: '#fff3ba', emissive: '#ffaa22', emissiveIntensity: 1.2 });
    lanternMats.push(lMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lMat);
    bulb.position.set(1.5, 2.7, 1.5);
    bulb.userData.noBatch = true;
    g.add(bulb);
    addGroundingContactShadow(g, 1.1, 1.1, 0.9, 0.4).position.set(0, 0.9, 0);

    group.add(g);

    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    npcMounts[npcId] = {
      pos: new THREE.Vector3(x + fwdX * 0.6, 0.9, z + fwdZ * 0.6),
      facingYaw: yaw,
    };
    interactZones.push({
      id: npcId,
      x: x + fwdX * 4.4,
      z: z + fwdZ * 4.4,
      radius: 5.5,
    });
    circleColliders.push({ x, z, radius: 3.1 });
  };

  makeOutpostStall(-22, 24, 0, 'VỰA VỊT DI ĐỘNG', roofGold, '#b45309', 'duck_trader');
  makeOutpostStall(22, 24, 0, 'TRẠM THUYỀN & VỢT', roofBlue, '#0369a1', 'boat_builder');
  makeOutpostStall(-28, -2, Math.PI / 2, 'TIỆM VỢT LƯU ĐỘNG', roofBlue, '#0e7490', 'net_maker');

  batchStaticGroup(group);

  return {
    group,
    boxColliders,
    circleColliders,
    interactZones,
    npcMounts,
    lanternMats,
    smokeOrigins,
    flowerCenters,
  };
}

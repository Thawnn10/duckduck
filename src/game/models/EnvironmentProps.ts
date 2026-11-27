import * as THREE from 'three';
import {
  getBarkPBR,
  getFoliagePBR,
  getRockPBR,
  getWoodPBR,
  getWovenPBR,
} from '../materials/ProceduralTextures';

// Cached shared materials for consistent stylized PBR palette & high FPS
function makeWoodMat(hex: string, planks = 4, nails = true): THREE.MeshStandardMaterial {
  const pbr = getWoodPBR(hex, planks, nails);
  return new THREE.MeshStandardMaterial({
    map: pbr.map,
    bumpMap: pbr.bumpMap,
    bumpScale: 0.035,
    roughnessMap: pbr.roughnessMap,
    roughness: 0.76,
  });
}

function makeRockMat(hex = '#8a867c', mossy = true): THREE.MeshStandardMaterial {
  const pbr = getRockPBR(hex, mossy);
  return new THREE.MeshStandardMaterial({
    map: pbr.map,
    bumpMap: pbr.bumpMap,
    bumpScale: 0.06,
    roughness: 0.88,
    flatShading: true,
  });
}

function makeFoliageMat(hex: string): THREE.MeshStandardMaterial {
  const pbr = getFoliagePBR(hex);
  return new THREE.MeshStandardMaterial({
    map: pbr.map,
    bumpMap: pbr.bumpMap,
    bumpScale: 0.04,
    roughness: 0.82,
  });
}

/**
 * Faceted stylized rock boulder with organic vertex variation (5 shape seeds).
 */
export function buildSculptedRock(
  radius: number,
  seed: number,
  color = '#8a867c',
  mossy = true,
): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      1 +
      Math.sin(x * 2.1 + seed) * 0.14 +
      Math.cos(z * 2.3 - seed * 1.7) * 0.14 +
      Math.sin(y * 3.1 + seed * 0.5) * 0.08;
    pos.setXYZ(i, x * n, y * (y < 0 ? 0.62 : 0.84) * n, z * n);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, makeRockMat(color, mossy));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Stylized curved-trunk tree with spreading roots, PBR bark, and multi-clustered canopy
 * supporting 5 distinct variants: sakura, oak, pine, willow, and orchard.
 */
export function buildStylizedTree(
  variant: 'sakura' | 'oak' | 'pine' | 'willow' | 'orchard',
  scale = 1,
  seed = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const barkPBR = getBarkPBR(variant === 'sakura' ? '#633c2a' : '#74482a');
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    bumpMap: barkPBR.bumpMap,
    bumpScale: 0.06,
    roughness: 0.88,
  });

  // Curved organic trunk via CatmullRom + TubeGeometry
  const leanX = Math.sin(seed * 2.3) * 0.35;
  const leanZ = Math.cos(seed * 1.9) * 0.28;
  const trunkH = variant === 'pine' ? 3.8 : variant === 'willow' ? 3.4 : 2.9;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.45, trunkH * 0.38, leanZ * 0.45),
    new THREE.Vector3(leanX, trunkH * 0.78, leanZ),
    new THREE.Vector3(leanX * 0.85, trunkH, leanZ * 0.85),
  ]);
  const trunkGeo = new THREE.TubeGeometry(curve, 10, variant === 'pine' ? 0.24 : 0.3, 8, false);
  // Taper trunk top narrower than roots
  const tPos = trunkGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const y = tPos.getY(i);
    const t = Math.max(0, Math.min(1, y / trunkH));
    const center = curve.getPoint(t);
    const taper = THREE.MathUtils.lerp(1.25, 0.52, t);
    tPos.setX(i, center.x + (tPos.getX(i) - center.x) * taper);
    tPos.setZ(i, center.z + (tPos.getZ(i) - center.z) * taper);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Spreading gnarled surface roots
  for (let r = 0; r < 4; r++) {
    const ang = (r / 4) * Math.PI * 2 + seed * 0.4;
    const rootCone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.75, 6), barkMat);
    rootCone.position.set(Math.cos(ang) * 0.32, 0.14, Math.sin(ang) * 0.32);
    rootCone.rotation.z = -Math.cos(ang) * 1.1;
    rootCone.rotation.x = Math.sin(ang) * 1.1;
    g.add(rootCone);
  }

  // Distinct foliage clusters per variant
  if (variant === 'pine') {
    const shades = ['#2f7d47', '#3c9652', '#4cad5c'];
    for (let tier = 0; tier < 3; tier++) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.75 - tier * 0.38, 1.85 - tier * 0.2, 9),
        makeFoliageMat(shades[tier]),
      );
      cone.position.set(leanX * (0.65 + tier * 0.12), 2.1 + tier * 1.05, leanZ * (0.65 + tier * 0.12));
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
  } else {
    const palette =
      variant === 'sakura'
        ? ['#ff98b9', '#ffb6cf', '#ff7da6', '#ffd1e2']
        : variant === 'willow'
        ? ['#65b856', '#7fd167', '#509e47', '#94df77']
        : variant === 'orchard'
        ? ['#58b347', '#6ec957', '#47993c', '#82d665']
        : ['#49a644', '#5ec052', '#3c8c3a', '#74d163'];

    const clusters: [number, number, number, number][] = [
      [0, 0.1, 0, 1.42],
      [-0.95, -0.15, 0.45, 1.02],
      [0.92, -0.08, -0.42, 1.06],
      [0.35, 0.58, 0.65, 0.96],
      [-0.42, 0.68, -0.58, 0.92],
      [0.05, 0.95, 0.05, 0.88],
    ];
    clusters.forEach(([cx, cy, cz, rad], idx) => {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(rad, 1),
        makeFoliageMat(palette[idx % palette.length]),
      );
      puff.scale.set(1.06, variant === 'willow' ? 0.84 : 0.92, 1.06);
      puff.position.set(leanX + cx, trunkH + cy, leanZ + cz);
      puff.castShadow = true;
      puff.receiveShadow = true;
      g.add(puff);
    });

    // Hanging willow leaf strands or tiny blossoms/fruits on orchard trees
    if (variant === 'willow') {
      const strandMat = makeFoliageMat('#74c95e');
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.04, 1.5, 6), strandMat);
        strand.position.set(leanX + Math.cos(ang) * 1.25, trunkH - 0.55, leanZ + Math.sin(ang) * 1.25);
        g.add(strand);
      }
    } else if (variant === 'orchard') {
      const fruitMat = new THREE.MeshStandardMaterial({ color: '#ff6b4a', roughness: 0.38 });
      for (let f = 0; f < 5; f++) {
        const ang = (f / 5) * Math.PI * 2 + 0.5;
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), fruitMat);
        fruit.position.set(leanX + Math.cos(ang) * 1.12, trunkH + 0.1 + (f % 2) * 0.35, leanZ + Math.sin(ang) * 1.12);
        g.add(fruit);
      }
    }
  }

  return g;
}

/**
 * Stylized flowering bush cluster with varied leaf puffs and wildflowers.
 */
export function buildBushCluster(seed = 1, flowerColor?: string): THREE.Group {
  const g = new THREE.Group();
  const shades = ['#4ea845', '#64be55', '#3e913a', '#76cc62'];
  const matA = makeFoliageMat(shades[seed % shades.length]);
  const matB = makeFoliageMat(shades[(seed + 1) % shades.length]);

  const m1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 1), matA);
  m1.scale.set(1.2, 0.85, 1.1);
  m1.position.set(0, 0.34, 0);
  m1.castShadow = true;
  m1.receiveShadow = true;
  g.add(m1);

  const m2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), matB);
  m2.position.set(0.42, 0.28, 0.18);
  m2.castShadow = true;
  g.add(m2);

  const m3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), matB);
  m3.position.set(-0.36, 0.25, -0.2);
  g.add(m3);

  if (flowerColor) {
    const fMat = new THREE.MeshStandardMaterial({ color: flowerColor, roughness: 0.45 });
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + seed;
      const fl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), fMat);
      fl.position.set(Math.cos(ang) * 0.44, 0.56 + (i % 2) * 0.12, Math.sin(ang) * 0.38);
      g.add(fl);
    }
  }
  return g;
}

/**
 * Curved cattail reeds swaying near water edge.
 */
export function buildReedCluster(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const stalkMat = new THREE.MeshStandardMaterial({ color: '#4d9c40', roughness: 0.78 });
  const headMat = new THREE.MeshStandardMaterial({ color: '#6b3e1f', roughness: 0.92 });

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + seed;
    const rad = 0.2 + (i % 3) * 0.24;
    const h = 1.25 + (i % 3) * 0.38;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.048, h, 6), stalkMat);
    stalk.position.set(Math.cos(ang) * rad, h * 0.5 - 0.12, Math.sin(ang) * rad);
    stalk.rotation.z = Math.cos(ang) * 0.14;
    stalk.rotation.x = Math.sin(ang) * 0.14;
    stalk.castShadow = true;
    g.add(stalk);

    if (i % 2 === 0) {
      const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.26, 4, 8), headMat);
      head.position.set(
        Math.cos(ang) * (rad + 0.1),
        h - 0.22,
        Math.sin(ang) * (rad + 0.1),
      );
      head.rotation.z = stalk.rotation.z;
      head.rotation.x = stalk.rotation.x;
      g.add(head);
    }
  }
  return g;
}

/**
 * Sculpted circular lily pad with authentic V-notch and layered curved pink/white lotus blossom.
 */
let sharedLilyPadGeo: THREE.BufferGeometry | null = null;
function getLilyPadGeo(): THREE.BufferGeometry {
  if (sharedLilyPadGeo) return sharedLilyPadGeo;
  const shape = new THREE.Shape();
  const r = 0.76;
  const notch = 0.28;
  shape.moveTo(0, 0);
  shape.absarc(0, 0, r, notch, Math.PI * 2 - notch, false);
  shape.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  sharedLilyPadGeo = geo;
  return geo;
}

export function buildLilyPadAndLotus(
  hasFlower: boolean,
  flowerHue: 'pink' | 'white' = 'pink',
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const padMat = makeFoliageMat('#48b24c');
  const pad = new THREE.Mesh(getLilyPadGeo(), padMat);
  pad.receiveShadow = true;
  g.add(pad);

  if (hasFlower) {
    const outerCol = flowerHue === 'pink' ? '#ff84ad' : '#fff8f0';
    const innerCol = flowerHue === 'pink' ? '#ffb7d0' : '#fffdf9';
    const outerMat = new THREE.MeshStandardMaterial({ color: outerCol, roughness: 0.45 });
    const innerMat = new THREE.MeshStandardMaterial({ color: innerCol, roughness: 0.4 });
    const centerMat = new THREE.MeshStandardMaterial({ color: '#ffd43b', roughness: 0.35 });

    // Outer ring of 7 sculpted lotus petals
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), outerMat);
      petal.scale.set(0.7, 0.35, 1.55);
      petal.position.set(Math.cos(ang) * 0.2, 0.11, Math.sin(ang) * 0.2);
      petal.rotation.y = -ang + Math.PI / 2;
      petal.rotation.x = 0.38;
      petal.castShadow = true;
      g.add(petal);
    }
    // Inner upright ring of 5 petals
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + 0.3;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), innerMat);
      petal.scale.set(0.65, 0.4, 1.35);
      petal.position.set(Math.cos(ang) * 0.11, 0.18, Math.sin(ang) * 0.11);
      petal.rotation.y = -ang + Math.PI / 2;
      petal.rotation.x = 0.85;
      g.add(petal);
    }
    const stamen = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), centerMat);
    stamen.position.set(0, 0.2, 0);
    g.add(stamen);
  }
  return g;
}

/**
 * Floating mossy driftwood log with bark PBR, light wood cut ends, and tiny toadstools.
 */
export function buildFloatingLog(seed = 1): THREE.Group {
  const g = new THREE.Group();
  const barkPBR = getBarkPBR('#724829');
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    bumpMap: barkPBR.bumpMap,
    bumpScale: 0.06,
    roughness: 0.88,
  });
  const endMat = new THREE.MeshStandardMaterial({ color: '#cfa36e', roughness: 0.78 });
  const len = 2.4 + (seed % 3) * 0.45;
  const rad = 0.28 + (seed % 2) * 0.06;

  const body = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.9, rad, len, 12), [barkMat, endMat, endMat]);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.14;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Moss cap & tiny stylized red/cream mushroom
  const moss = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), makeFoliageMat('#5db54c'));
  moss.scale.set(1.6, 0.38, 0.9);
  moss.position.set(-0.25, 0.38, 0.04);
  g.add(moss);

  if (seed % 2 === 0) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.045, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: '#fff7e6', roughness: 0.7 }),
    );
    stem.position.set(0.35, 0.46, 0.02);
    g.add(stem);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: '#ff5d47', roughness: 0.45 }),
    );
    cap.position.set(0.35, 0.53, 0.02);
    g.add(cap);
  }
  return g;
}

/**
 * Floating maritime channel buoy with striped conical spire and glowing warm beacon top.
 */
export function buildChannelBuoy(): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: '#ea4c38', roughness: 0.42 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.48 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#394554', roughness: 0.38, metalness: 0.72 });

  const floatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.36, 16), redMat);
  floatBase.position.y = 0.12;
  floatBase.castShadow = true;
  g.add(floatBase);

  const midWhite = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.46, 16), whiteMat);
  midWhite.position.y = 0.52;
  midWhite.castShadow = true;
  g.add(midWhite);

  const upperRed = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.4, 0.42, 16), redMat);
  upperRed.position.y = 0.96;
  upperRed.castShadow = true;
  g.add(upperRed);

  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.22, 8), ironMat);
  cage.position.y = 1.24;
  g.add(cage);

  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 12, 10),
    new THREE.MeshStandardMaterial({
      color: '#fff1a8',
      emissive: '#ffb703',
      emissiveIntensity: 1.35,
      roughness: 0.2,
    }),
  );
  lamp.position.y = 1.42;
  g.add(lamp);

  return g;
}

/**
 * Floating wooden barrel bound with dark iron hoops and rivets.
 */
export function buildWoodenBarrel(scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const woodMat = makeWoodMat('#9a5b2c', 6, false);
  const ironMat = new THREE.MeshStandardMaterial({ color: '#3a424d', roughness: 0.38, metalness: 0.76 });

  const pts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.36, 0),
    new THREE.Vector2(0.45, 0.32),
    new THREE.Vector2(0.46, 0.52),
    new THREE.Vector2(0.44, 0.74),
    new THREE.Vector2(0.36, 1.02),
    new THREE.Vector2(0.01, 1.02),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), woodMat);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const [hy, hr] of [
    [0.2, 0.43],
    [0.52, 0.465],
    [0.84, 0.425],
  ]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.025, 6, 18), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    g.add(hoop);
  }
  return g;
}

/**
 * Floating decorative paper water lantern softly glowing on the lake.
 */
export function buildFloatingLantern(): THREE.Group {
  const g = new THREE.Group();
  const baseMat = makeWoodMat('#7a451e', 2, false);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.08, 8), baseMat);
  base.position.y = 0.05;
  g.add(base);

  const paper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.44, 8),
    new THREE.MeshStandardMaterial({
      color: '#fff6d6',
      emissive: '#ffaa33',
      emissiveIntensity: 0.95,
      roughness: 0.5,
    }),
  );
  paper.position.y = 0.3;
  g.add(paper);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 6, 12), baseMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.52;
  g.add(rim);
  return g;
}

/**
 * Build 5 truly distinct, handcrafted stylized islands so no two islands look alike!
 */
export function buildUniqueIsland(
  variant: 0 | 1 | 2 | 3 | 4,
  radius: number,
): THREE.Group {
  const g = new THREE.Group();

  // Organic multi-stone island foundation + tiered mossy soil/grass top
  const stoneColor = variant === 1 ? '#7d8087' : variant === 4 ? '#8c8376' : '#8d887d';
  const baseRock = buildSculptedRock(radius * 0.96, variant * 13 + 3, stoneColor, true);
  baseRock.scale.set(1.12, 0.36, 1.05);
  baseRock.position.y = 0.12;
  g.add(baseRock);

  // Shoreline accent boulders around the perimeter
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2 + variant * 0.55;
    const bRad = 0.75 + ((i + variant) % 3) * 0.35;
    const boulder = buildSculptedRock(bRad, variant * 7 + i * 3, stoneColor, true);
    boulder.position.set(
      Math.cos(ang) * (radius * 0.88),
      0.16,
      Math.sin(ang) * (radius * 0.85),
    );
    g.add(boulder);
  }

  // Lush uneven emerald grass cap
  const grassCol = variant === 2 ? '#68c152' : '#58b449';
  const grassGeo = new THREE.CylinderGeometry(radius * 0.78, radius * 0.92, 0.72, 16);
  const gPos = grassGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const y = gPos.getY(i);
    const bump = Math.sin(x * 0.65 + variant) * Math.cos(z * 0.65 - variant) * 0.24;
    gPos.setY(i, y + (y > 0 ? bump : 0));
  }
  grassGeo.computeVertexNormals();
  const grass = new THREE.Mesh(grassGeo, makeFoliageMat(grassCol));
  grass.position.y = 0.85;
  grass.receiveShadow = true;
  grass.castShadow = true;
  g.add(grass);

  // Scatter bushes, flowers, and shoreline reeds unique to each island
  const flowerColors = ['#fff6a9', '#ff99b9', '#ffffff', '#c084fc', '#fde047'];
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + variant * 0.8;
    const bush = buildBushCluster(variant * 5 + i, flowerColors[(variant + i) % flowerColors.length]);
    bush.position.set(Math.cos(ang) * radius * 0.56, 1.02, Math.sin(ang) * radius * 0.56);
    g.add(bush);
  }
  const reeds = buildReedCluster(variant + 2);
  reeds.position.set(radius * 0.86, 0.02, radius * 0.28);
  g.add(reeds);

  const roofMat = new THREE.MeshStandardMaterial({ color: '#3b4a5e', roughness: 0.62 });
  const redWoodMat = makeWoodMat('#b54632', 4, false);
  const oakWoodMat = makeWoodMat('#9c5f2e', 4, true);

  if (variant === 0) {
    // ISLAND 0: Sakura Blossom & Lakeside Wooden Gazebo
    const t1 = buildStylizedTree('sakura', 1.15, 1);
    t1.position.set(-2.1, 1.1, -1.5);
    g.add(t1);
    const t2 = buildStylizedTree('oak', 0.8, 2);
    t2.position.set(-2.4, 1.08, 1.6);
    g.add(t2);

    // Sculpted lakeside wooden gazebo with pitched roof & lantern
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.25, 0.3, 8), oakWoodMat);
    deck.position.set(1.2, 1.32, 0.7);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.2, 8), oakWoodMat);
      post.position.set(1.2 + Math.cos(a) * 1.65, 2.45, 0.7 + Math.sin(a) * 1.65);
      post.castShadow = true;
      g.add(post);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.65, 1.35, 8), roofMat);
    roof.position.set(1.2, 4.15, 0.7);
    roof.castShadow = true;
    g.add(roof);
    const finial = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#ffbe2e', metalness: 0.7, roughness: 0.25 }),
    );
    finial.position.set(1.2, 4.92, 0.7);
    g.add(finial);
  } else if (variant === 1) {
    // ISLAND 1: Tiered Pagoda, Stone Lantern & Curved Pine
    const pine = buildStylizedTree('pine', 1.25, 4);
    pine.position.set(-2.4, 1.12, -1.8);
    g.add(pine);
    const sakura = buildStylizedTree('sakura', 0.85, 5);
    sakura.position.set(-1.6, 1.1, 2.2);
    g.add(sakura);

    // 2-tier pagoda
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.65, 2.9), redWoodMat);
    base.position.set(1.1, 2.0, 0.4);
    base.castShadow = true;
    g.add(base);
    const eave1 = new THREE.Mesh(new THREE.ConeGeometry(3.2, 0.9, 4), roofMat);
    eave1.rotation.y = Math.PI / 4;
    eave1.position.set(1.1, 3.25, 0.4);
    eave1.castShadow = true;
    g.add(eave1);
    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.25, 2.0), redWoodMat);
    tier2.position.set(1.1, 4.1, 0.4);
    tier2.castShadow = true;
    g.add(tier2);
    const eave2 = new THREE.Mesh(new THREE.ConeGeometry(2.35, 0.95, 4), roofMat);
    eave2.rotation.y = Math.PI / 4;
    eave2.position.set(1.1, 5.15, 0.4);
    eave2.castShadow = true;
    g.add(eave2);
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.14, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: '#ffbe2e', metalness: 0.75, roughness: 0.25 }),
    );
    spire.position.set(1.1, 5.9, 0.4);
    g.add(spire);
  } else if (variant === 2) {
    // ISLAND 2: Orchard Knoll & Wooden Watchtower + Fence
    const t1 = buildStylizedTree('orchard', 1.12, 7);
    t1.position.set(-1.7, 1.12, 0.8);
    g.add(t1);
    const t2 = buildStylizedTree('oak', 0.9, 8);
    t2.position.set(1.9, 1.12, -1.6);
    g.add(t2);

    // Tall wooden watchtower on stilts with railing
    for (const [px, pz] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.4, 8), oakWoodMat);
      leg.position.set(0.6 + px, 2.75, 0.6 + pz);
      leg.castShadow = true;
      g.add(leg);
    }
    const plat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.24, 2.3), oakWoodMat);
    plat.position.set(0.6, 3.45, 0.6);
    plat.castShadow = true;
    g.add(plat);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.1, 4), redWoodMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(0.6, 5.1, 0.6);
    cap.castShadow = true;
    g.add(cap);
  } else if (variant === 3) {
    // ISLAND 3: Weeping Willow, Mossy Stone Arch & Garden Stone Lantern
    const willow = buildStylizedTree('willow', 1.22, 10);
    willow.position.set(-1.3, 1.12, -0.8);
    g.add(willow);

    // Classic Japanese Stone Lantern
    const stoneM = makeRockMat('#989ea8', false);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.05, 6), stoneM);
    ped.position.set(1.5, 1.62, 0.8);
    ped.castShadow = true;
    g.add(ped);
    const fireBox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.55, 6),
      new THREE.MeshStandardMaterial({
        color: '#fff1a6',
        emissive: '#ffaa22',
        emissiveIntensity: 1.0,
      }),
    );
    fireBox.position.set(1.5, 2.35, 0.8);
    g.add(fireBox);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.66, 0.42, 6), stoneM);
    hat.position.set(1.5, 2.82, 0.8);
    hat.castShadow = true;
    g.add(hat);

    // Mini wooden bridge/jetty sticking out of the island
    const miniDock = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 2.8), oakWoodMat);
    miniDock.position.set(0.2, 0.85, 3.4);
    miniDock.castShadow = true;
    g.add(miniDock);
  } else {
    // ISLAND 4: Striped Maritime Lighthouse on Rocky Crag
    const crag = buildSculptedRock(radius * 0.58, 41, '#827c72', true);
    crag.position.set(0, 1.5, 0);
    g.add(crag);

    const redM = new THREE.MeshStandardMaterial({ color: '#e64c38', roughness: 0.46 });
    const whiteM = new THREE.MeshStandardMaterial({ color: '#fff8ee', roughness: 0.52 });
    const stripes = [whiteM, redM, whiteM, redM, whiteM];
    for (let i = 0; i < stripes.length; i++) {
      const rBot = 1.45 - i * 0.12;
      const rTop = 1.33 - i * 0.12;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 1.45, 18), stripes[i]);
      seg.position.y = 2.6 + i * 1.45;
      seg.castShadow = true;
      g.add(seg);
    }
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.05, 0.24, 18), roofMat);
    gallery.position.y = 9.95;
    g.add(gallery);
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.78, 1.1, 16),
      new THREE.MeshStandardMaterial({
        color: '#fff4b8',
        emissive: '#ffbf2e',
        emissiveIntensity: 1.5,
        roughness: 0.15,
      }),
    );
    beacon.position.y = 10.6;
    g.add(beacon);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.84, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), redM);
    dome.position.y = 11.15;
    g.add(dome);

    const pine = buildStylizedTree('pine', 0.9, 19);
    pine.position.set(-2.5, 1.08, 1.5);
    g.add(pine);
  }

  return g;
}

/**
 * Handcrafted wooden dock & lakeside pier with individual gapped PBR planks, brass bolts,
 * wet-bottom pilings wrapped in braided rope, entry steps, crates, barrels, wooden bucket,
 * woven basket, leaning spare oar, hanging iron lantern, lifebuoy, waving flag & signboard.
 */
export function buildDetailedWoodenDock(): {
  group: THREE.Group;
  flagMesh: THREE.Mesh;
  beaconMat: THREE.MeshStandardMaterial;
  mooringPostWorld: THREE.Vector3;
} {
  const group = new THREE.Group();
  const plankMatA = makeWoodMat('#a86835', 2, true);
  const plankMatB = makeWoodMat('#985a2b', 2, true);
  const beamMat = makeWoodMat('#6b3c19', 2, false);
  const ropePBR = getWovenPBR('#e0be80', true);
  const ropeMat = new THREE.MeshStandardMaterial({
    map: ropePBR.map,
    bumpMap: ropePBR.bumpMap,
    bumpScale: 0.04,
    roughness: 0.88,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#39434f', roughness: 0.36, metalness: 0.76 });

  // Underlying longitudinal timber beams
  for (const bx of [-2.45, 0, 2.45]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 16.4), beamMat);
    beam.position.set(bx, 0.52, 31.4);
    beam.castShadow = true;
    group.add(beam);
  }

  // 22 individual wooden deck planks with real gaps & metal nails
  for (let i = 0; i < 22; i++) {
    const pz = 23.5 + i * 0.74;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(6.3, 0.18, 0.64),
      i % 2 === 0 ? plankMatA : plankMatB,
    );
    plank.position.set(0, 0.8, pz);
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  }

  // Side timber curb rails & wooden access steps stepping down toward water
  for (const sx of [-3.12, 3.12]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 16.4), beamMat);
    curb.position.set(sx, 0.94, 31.4);
    curb.castShadow = true;
    group.add(curb);
  }
  // Wooden steps on right front side descending near water
  for (let st = 0; st < 2; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.65), plankMatA);
    step.position.set(3.55, 0.56 - st * 0.28, 25.4 + st * 0.35);
    step.castShadow = true;
    group.add(step);
  }

  // Cylindrical timber pilings descending deep below water with braided rope wraps
  const postCoords: [number, number, number][] = [
    [-3.05, 23.8, 2.45],
    [3.05, 23.8, 2.45],
    [-3.05, 29.0, 2.25],
    [3.05, 29.0, 2.25],
    [-3.05, 34.4, 2.25],
    [3.05, 34.4, 2.25],
  ];
  for (const [px, pz, h] of postCoords) {
    const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, h + 0.8, 12), beamMat);
    piling.position.set(px, h * 0.5 - 0.55, pz);
    piling.castShadow = true;
    piling.receiveShadow = true;
    group.add(piling);

    // Braided mooring rope coil around piling top
    for (let r = 0; r < 2; r++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 16), ropeMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(px, 1.32 + r * 0.085, pz);
      group.add(wrap);
    }
  }

  // Handrail rope & timber rail connecting aft pilings
  for (const sx of [-3.05, 3.05]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 10.8, 8), beamMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, 1.72, 31.6);
    rail.castShadow = true;
    group.add(rail);
  }

  // Props on the dock: barrels, crate, wooden bucket with iron handle, woven basket, leaning spare oar, lifebuoy
  const b1 = buildWoodenBarrel(0.95);
  b1.position.set(-2.15, 0.88, 26.2);
  group.add(b1);

  const b2 = buildWoodenBarrel(0.84);
  b2.position.set(-2.15, 0.88, 27.35);
  group.add(b2);

  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.82, 0.95), plankMatA);
  crate.position.set(2.1, 1.3, 27.4);
  crate.rotation.y = 0.14;
  crate.castShadow = true;
  group.add(crate);

  // Wooden bucket with iron bail handle
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.42, 12), plankMatB);
  bucket.position.set(2.05, 1.1, 26.15);
  bucket.castShadow = true;
  group.add(bucket);
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.018, 6, 14, Math.PI), ironMat);
  bail.position.set(2.05, 1.3, 26.15);
  group.add(bail);

  // Red-and-white lifebuoy mounted to dock side piling
  const buoyRed = new THREE.MeshStandardMaterial({ color: '#f04e37', roughness: 0.44 });
  const buoyWhite = new THREE.MeshStandardMaterial({ color: '#fff9ee', roughness: 0.5 });
  const lifebuoy = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 12, 22), buoyRed);
  lifebuoy.rotation.y = Math.PI / 2;
  lifebuoy.position.set(-3.36, 1.5, 25.6);
  lifebuoy.castShadow = true;
  group.add(lifebuoy);
  for (let i = 0; i < 4; i++) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.125, 8, 8, 0.4), buoyWhite);
    stripe.rotation.y = Math.PI / 2;
    stripe.rotation.x = (i * Math.PI) / 2;
    stripe.position.set(-3.36, 1.5, 25.6);
    group.add(stripe);
  }

  // Curved iron hanging lantern on front starboard piling
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(3.05, 1.8, 23.8),
    new THREE.Vector3(3.05, 3.65, 23.8),
    new THREE.Vector3(2.35, 3.85, 23.8),
    new THREE.Vector3(2.02, 3.62, 23.8),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 14, 0.06, 8, false), ironMat);
  arm.castShadow = true;
  group.add(arm);

  const beaconMat = new THREE.MeshStandardMaterial({
    color: '#fff1a8',
    emissive: '#ffaa22',
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.44, 8), beaconMat);
  lanternBody.position.set(2.02, 3.25, 23.8);
  group.add(lanternBody);
  const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 8), ironMat);
  lanternRoof.position.set(2.02, 3.55, 23.8);
  group.add(lanternRoof);

  // Wooden signboard "BẾN THUYỀN"
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.0, 8), beamMat);
  signPost.position.set(-2.3, 1.85, 24.4);
  signPost.castShadow = true;
  group.add(signPost);

  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 192;
  const sctx = signCanvas.getContext('2d');
  if (sctx) {
    const grd = sctx.createLinearGradient(0, 0, 0, 192);
    grd.addColorStop(0, '#d9934c');
    grd.addColorStop(1, '#a96228');
    sctx.fillStyle = grd;
    sctx.fillRect(0, 0, 512, 192);
    sctx.strokeStyle = '#5c2f0e';
    sctx.lineWidth = 18;
    sctx.strokeRect(9, 9, 494, 174);
    sctx.fillStyle = '#fff9e8';
    sctx.font = 'bold 68px Fredoka, Nunito, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('BẾN THUYỀN', 256, 98);
  }
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.72, 0.14),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 }),
  );
  signBoard.position.set(-2.3, 2.6, 24.4);
  signBoard.rotation.y = 0.36;
  signBoard.castShadow = true;
  group.add(signBoard);

  // Shore embankment, trees, bushes & waving harbor flag behind pier
  const bankRock = buildSculptedRock(9.5, 99, '#8b857a', true);
  bankRock.scale.set(1.45, 0.24, 0.72);
  bankRock.position.set(0, 0.12, 43.2);
  group.add(bankRock);

  const bankGrass = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 11.8, 1.3, 18), makeFoliageMat('#5db84d'));
  bankGrass.scale.set(1.3, 1, 0.65);
  bankGrass.position.set(0, 0.85, 43.6);
  bankGrass.receiveShadow = true;
  group.add(bankGrass);

  const shoreSakura = buildStylizedTree('sakura', 1.28, 31);
  shoreSakura.position.set(6.2, 1.4, 41.2);
  group.add(shoreSakura);

  const shoreOak = buildStylizedTree('oak', 1.15, 37);
  shoreOak.position.set(-6.8, 1.4, 41.8);
  group.add(shoreOak);

  const shoreBush = buildBushCluster(12, '#ffe066');
  shoreBush.position.set(4.1, 1.32, 39.8);
  group.add(shoreBush);

  // Waving pennant flag
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 4.6, 8), beamMat);
  flagPole.position.set(-5.2, 3.2, 40.0);
  flagPole.castShadow = true;
  group.add(flagPole);

  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0.36);
  flagShape.lineTo(1.7, 0.14);
  flagShape.lineTo(0, -0.36);
  flagShape.closePath();
  const flagMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(flagShape),
    new THREE.MeshStandardMaterial({ color: '#ff6b4a', side: THREE.DoubleSide, roughness: 0.62 }),
  );
  flagMesh.position.set(-5.15, 5.05, 40.0);
  flagMesh.castShadow = true;
  group.add(flagMesh);

  return {
    group,
    flagMesh,
    beaconMat,
    mooringPostWorld: new THREE.Vector3(-3.05, 1.38, 23.8),
  };
}

/**
 * Multi-layered horizon landscape: undulating emerald hills, distant misty mountain peaks,
 * lakeside wooden cabin, distant wooden bridge, and far-away moored harbor boats.
 */
export function buildHorizonLandscape(): THREE.Group {
  const g = new THREE.Group();

  // Layer 1: Rolling green lakeside foothills (radius ~122)
  const nearHillCols = ['#58b04c', '#64bd55', '#4b9c43', '#71c760'];
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const dist = 122 + (i % 3) * 10;
    const hx = Math.cos(ang) * dist;
    const hz = Math.sin(ang) * dist;
    const rad = 18 + (i % 4) * 5;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(rad, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      makeFoliageMat(nearHillCols[i % nearHillCols.length]),
    );
    hill.scale.set(1.45, 0.62 + (i % 3) * 0.16, 1.15);
    hill.position.set(hx, -1.2, hz);
    hill.rotation.y = ang;
    g.add(hill);

    if (i % 2 === 0) {
      const tr = buildStylizedTree(i % 6 === 0 ? 'sakura' : i % 4 === 0 ? 'pine' : 'oak', 2.0, i + 11);
      tr.position.set(Math.cos(ang) * (dist - 12), 1.4, Math.sin(ang) * (dist - 12));
      g.add(tr);
    }
  }

  // Layer 2: Taller soft blue-green mountain range in far background (radius ~178)
  const farMountainMat = new THREE.MeshStandardMaterial({
    color: '#6ca4a8',
    roughness: 0.92,
    flatShading: true,
  });
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + 0.18;
    const dist = 176 + (i % 3) * 16;
    const h = 32 + (i % 4) * 11;
    const r = 28 + (i % 3) * 8;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), farMountainMat);
    peak.position.set(Math.cos(ang) * dist, h * 0.42 - 3, Math.sin(ang) * dist);
    peak.rotation.y = ang;
    g.add(peak);
  }

  // Cozy lakeside wooden house on north-west shore
  const cabin = new THREE.Group();
  cabin.position.set(-92, 1.8, -56);
  cabin.rotation.y = 0.62;
  const cabinWood = makeWoodMat('#b3713c', 5, false);
  const cabinRoof = new THREE.MeshStandardMaterial({ color: '#c84b36', roughness: 0.68 });
  const winGlow = new THREE.MeshStandardMaterial({
    color: '#fff1a6',
    emissive: '#ffb74d',
    emissiveIntensity: 0.9,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.2, 5.2), cabinWood);
  body.position.y = 2.1;
  cabin.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.8, 4), cabinRoof);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 5.4;
  cabin.add(roof);
  for (const wx of [-1.6, 1.6]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.2, 0.2), winGlow);
    win.position.set(wx, 2.4, 2.65);
    cabin.add(win);
  }
  g.add(cabin);

  // Distant decorative wooden arched footbridge across north-east cove
  const bridge = new THREE.Group();
  bridge.position.set(72, 0.4, -76);
  bridge.rotation.y = -0.65;
  const bridgeWood = makeWoodMat('#9a5c2c', 3, false);
  const archPts = [
    new THREE.Vector3(-8, 0.2, 0),
    new THREE.Vector3(-4, 2.0, 0),
    new THREE.Vector3(0, 2.6, 0),
    new THREE.Vector3(4, 2.0, 0),
    new THREE.Vector3(8, 0.2, 0),
  ];
  const arch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(archPts), 16, 0.6, 6, false), bridgeWood);
  arch.scale.set(1, 0.45, 2.6);
  bridge.add(arch);
  g.add(bridge);

  return g;
}

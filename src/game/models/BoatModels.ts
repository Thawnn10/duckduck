import * as THREE from 'three';

export type BoatGeometryId = 'classic' | 'fishing' | 'reinforced' | 'catamaran' | 'collector';

export interface BoatBuildConfig {
  id: BoatGeometryId;
  hullColor: string;
  plankColor: string;
  trimColor: string;
  accentColor: string;
}

export interface BoatMeshHandles {
  root: THREE.Group;
  leftOarPivot: THREE.Group;
  rightOarPivot: THREE.Group;
  lanternPivot: THREE.Group;
  lanternGlowMat: THREE.MeshStandardMaterial;
  bowTiePoint: THREE.Vector3;
}

function sampleProfile(
  u: number,
  lengthRear: number,
  lengthFront: number,
  beam: number,
  gunwaleBase: number,
  bowLift: number,
): { z: number; halfWidth: number; bottomHalfWidth: number; keelY: number; gunwaleY: number } {
  const z = THREE.MathUtils.lerp(lengthRear, -lengthFront, u);
  let halfWidth: number;
  if (u < 0.45) {
    const t = u / 0.45;
    halfWidth = THREE.MathUtils.lerp(beam * 0.8, beam, Math.sin(t * Math.PI * 0.5));
  } else {
    const t = (u - 0.45) / 0.55;
    halfWidth = Math.max(0.06, beam * Math.pow(1 - Math.pow(t, 1.68), 0.72));
  }
  const bottomHalfWidth = halfWidth * (0.76 - u * 0.14);
  const keelY = 0.04 + Math.pow(Math.max(0, u - 0.56), 2.1) * (bowLift * 1.4) + Math.pow(Math.max(0, 0.25 - u), 2) * 0.22;
  const gunwaleY = gunwaleBase + Math.pow(Math.max(0, u - 0.38), 1.85) * bowLift + Math.pow(Math.max(0, 0.25 - u), 2) * 0.18;
  return { z, halfWidth, bottomHalfWidth, keelY, gunwaleY };
}

function buildLoftedHull(
  lengthRear: number,
  lengthFront: number,
  beam: number,
  gunwaleBase: number,
  bowLift: number,
  thickness = 0.095,
): THREE.BufferGeometry {
  const stations = 18;
  const ringPts = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const p = sampleProfile(u, lengthRear, lengthFront, beam, gunwaleBase, bowLift);
    const t = Math.min(thickness, p.halfWidth * 0.45);
    const midY = (p.keelY + p.gunwaleY) * 0.46;
    const floorY = p.keelY + 0.14;

    const ring: [number, number, number, number][] = [
      [-p.halfWidth, p.gunwaleY, p.z, 0.0],
      [-p.halfWidth * 0.94, midY, p.z, 0.18],
      [-p.bottomHalfWidth, p.keelY, p.z, 0.36],
      [p.bottomHalfWidth, p.keelY, p.z, 0.64],
      [p.halfWidth * 0.94, midY, p.z, 0.82],
      [p.halfWidth, p.gunwaleY, p.z, 1.0],
      [Math.max(0, p.halfWidth - t), p.gunwaleY, p.z, 0.94],
      [Math.max(0, p.bottomHalfWidth - t), floorY, p.z, 0.62],
      [-Math.max(0, p.bottomHalfWidth - t), floorY, p.z, 0.38],
      [-Math.max(0, p.halfWidth - t), p.gunwaleY, p.z, 0.06],
    ];

    for (let j = 0; j < ring.length; j++) {
      positions.push(ring[j][0], ring[j][1], ring[j][2]);
      uvs.push(u * 2.4, ring[j][3]);
    }
  }

  for (let i = 0; i < stations; i++) {
    const a0 = i * ringPts;
    const b0 = (i + 1) * ringPts;
    for (let j = 0; j < ringPts; j++) {
      const jn = (j + 1) % ringPts;
      indices.push(a0 + j, b0 + j, b0 + jn);
      indices.push(a0 + j, b0 + jn, a0 + jn);
    }
  }

  const sternCenterIdx = positions.length / 3;
  const p0 = sampleProfile(0, lengthRear, lengthFront, beam, gunwaleBase, bowLift);
  positions.push(0, (p0.keelY + p0.gunwaleY) * 0.52, p0.z);
  uvs.push(0.5, 0.5);
  for (let j = 0; j < 5; j++) indices.push(sternCenterIdx, j + 1, j);
  indices.push(sternCenterIdx, 0, 5);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildSheerRail(
  side: -1 | 1,
  lengthRear: number,
  lengthFront: number,
  beam: number,
  gunwaleBase: number,
  bowLift: number,
  radius: number,
  yOffset: number,
  mat: THREE.Material,
): THREE.Mesh {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) {
    const u = i / 16;
    const p = sampleProfile(u, lengthRear, lengthFront, beam, gunwaleBase, bowLift);
    pts.push(new THREE.Vector3(side * Math.max(0.04, p.halfWidth - 0.02), p.gunwaleY + yOffset, p.z));
  }
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, radius, 8, false), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildOar(
  side: -1 | 1,
  shaftMat: THREE.Material,
  bladeMat: THREE.Material,
  gripMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 1.72, 8), shaftMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(side * 0.62, 0, 0);
  shaft.castShadow = true;
  g.add(shaft);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.32, 8), gripMat);
  grip.rotation.z = Math.PI / 2;
  grip.position.set(-side * 0.16, 0, 0);
  g.add(grip);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.22), bladeMat);
  blade.position.set(side * 1.48, 0, 0);
  blade.castShadow = true;
  g.add(blade);
  return g;
}

function buildLifebuoy(redMat: THREE.Material, whiteMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 10, 20), redMat);
  ring.castShadow = true;
  g.add(ring);
  for (let i = 0; i < 4; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.095, 8, 6, 0.42), whiteMat);
    band.rotation.z = (i * Math.PI) / 2 - 0.21;
    g.add(band);
  }
  return g;
}

function buildLantern(
  ironMat: THREE.Material,
  brassMat: THREE.Material,
  glowMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = 'lanternPivot';
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.22, 8), glowMat);
  glass.position.y = -0.17;
  pivot.add(glass);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 8), brassMat);
  cap.position.y = -0.03;
  pivot.add(cap);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.05, 8), ironMat);
  base.position.y = -0.3;
  pivot.add(base);
  return pivot;
}

/**
 * Pure geometry builder for all 5 structurally distinct 3D Boat types.
 * Safe to invoke both in the browser and in Node.js GLB export scripts.
 */
export function buildBoatById(
  cfg: BoatBuildConfig,
  matOverrides?: {
    hull?: THREE.MeshStandardMaterial;
    plank?: THREE.MeshStandardMaterial;
    trim?: THREE.MeshStandardMaterial;
    rope?: THREE.MeshStandardMaterial;
  },
): BoatMeshHandles {
  const root = new THREE.Group();
  root.name = `boat_${cfg.id}`;

  const hullMat =
    matOverrides?.hull ??
    new THREE.MeshStandardMaterial({ color: cfg.hullColor, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide });
  const plankMat =
    matOverrides?.plank ??
    new THREE.MeshStandardMaterial({ color: cfg.plankColor, roughness: 0.68, metalness: 0.04 });
  const trimMat =
    matOverrides?.trim ??
    new THREE.MeshStandardMaterial({ color: cfg.trimColor, roughness: 0.62, metalness: 0.06 });
  const accentMat = new THREE.MeshStandardMaterial({ color: cfg.accentColor, roughness: 0.4, metalness: 0.1 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.26, metalness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: '#39434f', roughness: 0.36, metalness: 0.75 });
  const ropeMat =
    matOverrides?.rope ?? new THREE.MeshStandardMaterial({ color: '#e2c282', roughness: 0.86 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#ef4d37', roughness: 0.44 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#fffaf0', roughness: 0.48 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#fff2aa',
    emissive: '#ffaa22',
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const leftOarPivot = new THREE.Group();
  leftOarPivot.name = 'leftOarPivot';
  const rightOarPivot = new THREE.Group();
  rightOarPivot.name = 'rightOarPivot';

  let lanternPivot = buildLantern(ironMat, brassMat, glowMat);
  let bowTiePoint = new THREE.Vector3(0, 1.1, -2.25);

  if (cfg.id === 'classic') {
    // 1. CLASSIC WOODEN ROWBOAT (compact, nimble, 8 ducks)
    const hull = new THREE.Mesh(buildLoftedHull(1.82, 2.38, 1.12, 0.82, 0.48), hullMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    root.add(hull);
    root.add(buildSheerRail(-1, 1.82, 2.38, 1.12, 0.82, 0.48, 0.068, 0.02, trimMat));
    root.add(buildSheerRail(1, 1.82, 2.38, 1.12, 0.82, 0.48, 0.068, 0.02, trimMat));
    root.add(buildSheerRail(-1, 1.82, 2.38, 1.12, 0.82, 0.48, 0.03, -0.15, accentMat));
    root.add(buildSheerRail(1, 1.82, 2.38, 1.12, 0.82, 0.48, 0.03, -0.15, accentMat));

    for (let i = -3; i <= 3; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 2.9 - Math.abs(i) * 0.28), plankMat);
      b.position.set(i * 0.21, 0.23, -0.1);
      b.receiveShadow = true;
      root.add(b);
    }

    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 0.52), plankMat);
    bench.position.set(0, 0.56, 0.5);
    bench.castShadow = true;
    root.add(bench);

    const buoy = buildLifebuoy(redMat, whiteMat);
    buoy.position.set(0, 0.58, 1.94);
    root.add(buoy);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.72, 8), ironMat);
    pole.position.set(-0.62, 1.24, -1.68);
    root.add(pole);
    lanternPivot.position.set(-0.56, 1.56, -1.72);
    root.add(lanternPivot);

    leftOarPivot.position.set(-1.12, 0.96, 0.22);
    leftOarPivot.add(buildOar(-1, plankMat, trimMat, ropeMat));
    rightOarPivot.position.set(1.12, 0.96, 0.22);
    rightOarPivot.add(buildOar(1, plankMat, trimMat, ropeMat));
    root.add(leftOarPivot, rightOarPivot);
    bowTiePoint.set(0, 1.1, -2.18);
  } else if (cfg.id === 'fishing') {
    // 2. WIDE FISHING SKIFF (wider beam, higher freeboard, dual benches, bait box & fishing rod, 15 ducks)
    const hull = new THREE.Mesh(buildLoftedHull(2.15, 2.75, 1.46, 0.98, 0.54), hullMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    root.add(hull);
    root.add(buildSheerRail(-1, 2.15, 2.75, 1.46, 0.98, 0.54, 0.082, 0.02, trimMat));
    root.add(buildSheerRail(1, 2.15, 2.75, 1.46, 0.98, 0.54, 0.082, 0.02, trimMat));
    root.add(buildSheerRail(-1, 2.15, 2.75, 1.46, 0.98, 0.54, 0.038, -0.2, accentMat));
    root.add(buildSheerRail(1, 2.15, 2.75, 1.46, 0.98, 0.54, 0.038, -0.2, accentMat));

    for (let i = -4; i <= 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 3.55 - Math.abs(i) * 0.28), plankMat);
      b.position.set(i * 0.24, 0.24, -0.15);
      b.receiveShadow = true;
      root.add(b);
    }

    // Captain bench + forward tackle bench
    const rearBench = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.11, 0.56), plankMat);
    rearBench.position.set(0, 0.62, 0.55);
    rearBench.castShadow = true;
    root.add(rearBench);

    const baitCrate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.44, 0.52), trimMat);
    baitCrate.position.set(-0.78, 0.46, -1.25);
    baitCrate.castShadow = true;
    root.add(baitCrate);

    // Fishing rod mounted on port stern rail
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.038, 2.2, 8), brassMat);
    rod.position.set(-1.12, 1.68, 1.45);
    rod.rotation.x = -0.58;
    rod.rotation.z = 0.22;
    rod.castShadow = true;
    root.add(rod);

    // Woven fish basket + lifebuoy
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.36, 12), ropeMat);
    basket.position.set(0.84, 0.42, 1.35);
    root.add(basket);
    const buoy = buildLifebuoy(redMat, whiteMat);
    buoy.position.set(0, 0.68, 2.26);
    root.add(buoy);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.8, 8), ironMat);
    pole.position.set(-0.78, 1.42, -1.95);
    root.add(pole);
    lanternPivot.position.set(-0.72, 1.76, -1.98);
    root.add(lanternPivot);

    leftOarPivot.position.set(-1.44, 1.06, 0.22);
    leftOarPivot.add(buildOar(-1, plankMat, trimMat, ropeMat));
    rightOarPivot.position.set(1.44, 1.06, 0.22);
    rightOarPivot.add(buildOar(1, plankMat, trimMat, ropeMat));
    root.add(leftOarPivot, rightOarPivot);
    bowTiePoint.set(0, 1.32, -2.55);
  } else if (cfg.id === 'reinforced') {
    // 3. REINFORCED IRON-BRACED WORKBOAT (thick armor rub-rails, cross-beams, anchor windlass, twin side bumpers, 22 ducks)
    const hull = new THREE.Mesh(buildLoftedHull(2.45, 3.0, 1.62, 1.06, 0.56, 0.14), hullMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    root.add(hull);
    root.add(buildSheerRail(-1, 2.45, 3.0, 1.62, 1.06, 0.56, 0.1, 0.03, trimMat));
    root.add(buildSheerRail(1, 2.45, 3.0, 1.62, 1.06, 0.56, 0.1, 0.03, trimMat));
    // Heavy iron armor rub-rails
    root.add(buildSheerRail(-1, 2.45, 3.0, 1.62, 1.06, 0.56, 0.055, -0.22, ironMat));
    root.add(buildSheerRail(1, 2.45, 3.0, 1.62, 1.06, 0.56, 0.055, -0.22, ironMat));

    for (let i = -5; i <= 5; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 4.1 - Math.abs(i) * 0.26), plankMat);
      b.position.set(i * 0.24, 0.25, -0.15);
      b.receiveShadow = true;
      root.add(b);
    }

    // Iron cross-brace ribs & side tire bumpers
    for (const rz of [-1.5, -0.35, 0.95]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 0.14), ironMat);
      brace.position.set(0, 0.28, rz);
      root.add(brace);
    }
    for (const sx of [-1.62, 1.62]) {
      for (const bz of [-0.9, 0.85]) {
        const fender = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 10), ropeMat);
        fender.position.set(sx, 0.72, bz);
        root.add(fender);
      }
    }

    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.12, 0.6), plankMat);
    bench.position.set(0, 0.64, 0.56);
    bench.castShadow = true;
    root.add(bench);

    // Bow iron anchor windlass drum
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.56, 12), ironMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 0.92, -2.35);
    root.add(drum);

    const buoy = buildLifebuoy(redMat, whiteMat);
    buoy.position.set(0, 0.72, 2.55);
    root.add(buoy);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), ironMat);
    pole.position.set(-0.85, 1.5, -2.18);
    root.add(pole);
    lanternPivot.position.set(-0.76, 1.9, -2.22);
    root.add(lanternPivot);

    leftOarPivot.position.set(-1.62, 1.12, 0.22);
    leftOarPivot.add(buildOar(-1, plankMat, trimMat, ironMat));
    rightOarPivot.position.set(1.62, 1.12, 0.22);
    rightOarPivot.add(buildOar(1, plankMat, trimMat, ironMat));
    root.add(leftOarPivot, rightOarPivot);
    bowTiePoint.set(0, 1.4, -2.8);
  } else if (cfg.id === 'catamaran') {
    // 4. TWIN-HULL PONTOON CATAMARAN (two sleek parallel pontoons, wide slatted bridge deck, side safety rails, 30 ducks)
    for (const px of [-1.42, 1.42]) {
      const pontoon = new THREE.Mesh(buildLoftedHull(2.55, 3.05, 0.54, 0.88, 0.45), hullMat);
      pontoon.position.x = px;
      pontoon.castShadow = true;
      pontoon.receiveShadow = true;
      root.add(pontoon);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 4.9), accentMat);
      stripe.position.set(px + (px < 0 ? -0.52 : 0.52), 0.58, -0.2);
      root.add(stripe);
    }

    // Wide raised central slatted bridge deck connecting both pontoons
    const bridgeBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 4.45), trimMat);
    bridgeBase.position.set(0, 0.68, -0.08);
    bridgeBase.castShadow = true;
    bridgeBase.receiveShadow = true;
    root.add(bridgeBase);

    for (let i = -7; i <= 7; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.05, 0.22), plankMat);
      slat.position.set(0, 0.78, -0.08 + i * 0.27);
      slat.receiveShadow = true;
      root.add(slat);
    }

    // Perimeter safety railings around the catamaran deck
    for (const sx of [-1.62, 1.62]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4.2, 8), brassMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(sx, 1.24, -0.08);
      rail.castShadow = true;
      root.add(rail);
      for (const pz of [-2.0, -0.7, 0.6, 1.9]) {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.52, 8), ironMat);
        st.position.set(sx, 1.0, pz);
        root.add(st);
      }
    }

    // Captain raised helm bench & stern spoiler arch
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 0.55), plankMat);
    bench.position.set(0, 0.9, 0.62);
    bench.castShadow = true;
    root.add(bench);

    const archL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.4, 8), trimMat);
    archL.position.set(-1.35, 1.45, 2.02);
    const archR = archL.clone();
    archR.position.x = 1.35;
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.12, 0.22), accentMat);
    archTop.position.set(0, 2.15, 2.02);
    root.add(archL, archR, archTop);

    const buoy = buildLifebuoy(redMat, whiteMat);
    buoy.position.set(0, 0.9, 2.18);
    root.add(buoy);

    lanternPivot.position.set(-1.42, 1.45, -2.4);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.6, 8), ironMat);
    pole.position.set(-1.42, 1.15, -2.4);
    root.add(pole, lanternPivot);

    leftOarPivot.position.set(-1.82, 0.95, 0.25);
    leftOarPivot.add(buildOar(-1, plankMat, accentMat, ropeMat));
    rightOarPivot.position.set(1.82, 0.95, 0.25);
    rightOarPivot.add(buildOar(1, plankMat, accentMat, ropeMat));
    root.add(leftOarPivot, rightOarPivot);
    bowTiePoint.set(0, 0.95, -2.45);
  } else {
    // 5. DUCK COLLECTOR EXPEDITION BARGE (massive 40-duck cargo barge, canopy awning, golden duck figurehead!)
    const hull = new THREE.Mesh(buildLoftedHull(2.85, 3.35, 2.02, 1.16, 0.62, 0.13), hullMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    root.add(hull);
    root.add(buildSheerRail(-1, 2.85, 3.35, 2.02, 1.16, 0.62, 0.1, 0.03, trimMat));
    root.add(buildSheerRail(1, 2.85, 3.35, 2.02, 1.16, 0.62, 0.1, 0.03, trimMat));
    root.add(buildSheerRail(-1, 2.85, 3.35, 2.02, 1.16, 0.62, 0.048, -0.22, brassMat));
    root.add(buildSheerRail(1, 2.85, 3.35, 2.02, 1.16, 0.62, 0.048, -0.22, brassMat));

    for (let i = -6; i <= 6; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 4.7 - Math.abs(i) * 0.24), plankMat);
      b.position.set(i * 0.26, 0.28, -0.2);
      b.receiveShadow = true;
      root.add(b);
    }

    // Internal wooden duck-pen divider rails
    const divider = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.18, 0.1), trimMat);
    divider.position.set(0, 0.42, -1.05);
    root.add(divider);

    // Captain helm bench & shaded striped canopy awning over aft deck
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.6), plankMat);
    bench.position.set(0, 0.68, 0.62);
    bench.castShadow = true;
    root.add(bench);

    for (const [cx, cz] of [[-1.35, -0.1], [1.35, -0.1], [-1.35, 2.1], [1.35, 2.1]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.05, 8), brassMat);
      post.position.set(cx, 1.72, cz);
      post.castShadow = true;
      root.add(post);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.14, 2.55), accentMat);
    canopy.position.set(0, 2.78, 1.0);
    canopy.castShadow = true;
    root.add(canopy);
    const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.09, 2.66), whiteMat);
    canopyTrim.position.set(0, 2.71, 1.0);
    root.add(canopyTrim);

    // Sculpted Golden Duck Figurehead perched proudly on the bow!
    const figHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), brassMat);
    figHead.position.set(0, 1.85, -3.15);
    const figBeak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 8), redMat);
    figBeak.rotation.x = -Math.PI / 2;
    figBeak.position.set(0, 1.82, -3.4);
    root.add(figHead, figBeak);

    const buoy = buildLifebuoy(redMat, whiteMat);
    buoy.position.set(0, 0.78, 2.95);
    root.add(buoy);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.9, 8), ironMat);
    pole.position.set(-1.1, 1.56, -2.35);
    root.add(pole);
    lanternPivot.position.set(-1.02, 1.96, -2.4);
    root.add(lanternPivot);

    leftOarPivot.position.set(-2.0, 1.18, 0.25);
    leftOarPivot.add(buildOar(-1, plankMat, trimMat, brassMat));
    rightOarPivot.position.set(2.0, 1.18, 0.25);
    rightOarPivot.add(buildOar(1, plankMat, trimMat, brassMat));
    root.add(leftOarPivot, rightOarPivot);
    bowTiePoint.set(0, 1.48, -3.05);
  }

  return {
    root,
    leftOarPivot,
    rightOarPivot,
    lanternPivot,
    lanternGlowMat: glowMat,
    bowTiePoint,
  };
}

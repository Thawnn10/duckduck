import * as THREE from 'three';

export type NetGeometryId =
  | 'basic'
  | 'wide'
  | 'deep_basket'
  | 'long_reach'
  | 'double_hoop'
  | 'golden';

export interface NetMeshHandles {
  root: THREE.Group;
  bagPivot: THREE.Group;
  hoopCenterLocal: THREE.Vector3;
}

/**
 * Pure geometry builder for all 6 structurally distinct 3D Scoop Nets.
 * Safe in both browser and Node.js GLB export pipeline.
 */
export function buildNetById(
  id: NetGeometryId,
  meshTexture?: THREE.Texture,
): NetMeshHandles {
  const root = new THREE.Group();
  root.name = `net_${id}`;

  const palettes: Record<
    NetGeometryId,
    { handle: string; hoop: string; mesh: string; metal: string; poleLen: number; hoopR: number; bagDepth: number }
  > = {
    basic: { handle: '#c88b4e', hoop: '#b9773a', mesh: '#f7f3e6', metal: '#c99b44', poleLen: 1.95, hoopR: 0.56, bagDepth: 0.72 },
    wide: { handle: '#8d5524', hoop: '#38bdf8', mesh: '#e0f7ff', metal: '#94a3b8', poleLen: 2.05, hoopR: 0.82, bagDepth: 0.85 },
    deep_basket: { handle: '#6d3f1d', hoop: '#ea580c', mesh: '#ffedd5', metal: '#475569', poleLen: 2.05, hoopR: 0.74, bagDepth: 1.28 },
    long_reach: { handle: '#d4a373', hoop: '#22c55e', mesh: '#ecfdf5', metal: '#cbd5e1', poleLen: 2.95, hoopR: 0.64, bagDepth: 0.88 },
    double_hoop: { handle: '#4b5563', hoop: '#a855f7', mesh: '#f3e8ff', metal: '#cbd5e1', poleLen: 2.15, hoopR: 0.56, bagDepth: 0.82 },
    golden: { handle: '#a16207', hoop: '#ffd43b', mesh: '#fffbeb', metal: '#facc15', poleLen: 2.35, hoopR: 0.76, bagDepth: 0.96 },
  };

  const p = palettes[id];
  const handleMat = new THREE.MeshStandardMaterial({ color: p.handle, roughness: 0.56 });
  const gripMat = new THREE.MeshStandardMaterial({ color: '#4e2a12', roughness: 0.84 });
  const brassMat = new THREE.MeshStandardMaterial({ color: p.metal, roughness: 0.25, metalness: 0.82 });
  const hoopMat = new THREE.MeshStandardMaterial({
    color: p.hoop,
    roughness: id === 'golden' ? 0.2 : 0.42,
    metalness: id === 'golden' ? 0.75 : 0.2,
    emissive: id === 'golden' ? '#ffaa00' : '#000000',
    emissiveIntensity: id === 'golden' ? 0.22 : 0,
  });

  const bagMat = new THREE.MeshStandardMaterial({
    map: meshTexture ?? null,
    color: p.mesh,
    transparent: true,
    opacity: meshTexture ? 0.92 : 0.76,
    alphaTest: meshTexture ? 0.14 : 0,
    wireframe: !meshTexture, // Guarantees visible woven lattice even in raw GLB previewers!
    side: THREE.DoubleSide,
    roughness: 0.72,
  });

  // 1. Turned Pole + Wrapped Grip + Pommel
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, p.poleLen, 10), handleMat);
  pole.rotation.x = Math.PI / 2;
  pole.position.set(0, 0, -p.poleLen * 0.42);
  pole.castShadow = true;
  root.add(pole);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.054, 0.48, 10), gripMat);
  grip.rotation.x = Math.PI / 2;
  grip.position.set(0, 0, -0.02);
  root.add(grip);

  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), brassMat);
  pommel.position.set(0, 0, 0.24);
  root.add(pommel);

  if (id === 'long_reach') {
    // Counterweight brass rings along long reach shaft
    for (const wz of [-0.6, -1.4, -2.2]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.09, 10), brassMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0, wz);
      root.add(band);
    }
  }

  const jointZ = -p.poleLen * 0.9;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.2, 10), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0, jointZ);
  root.add(collar);

  const bagPivot = new THREE.Group();
  bagPivot.name = 'bagPivot';
  const hoopCenterLocal = new THREE.Vector3(0, 0, jointZ - p.hoopR * 1.15);

  if (id === 'double_hoop') {
    // TWIN LINKED HOOPS side-by-side on a reinforced Y-fork!
    for (const sx of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.65, 8), brassMat);
      fork.rotation.x = Math.PI / 2;
      fork.rotation.z = sx * 0.55;
      fork.position.set(sx * 0.22, 0, jointZ - 0.24);
      root.add(fork);

      const hoopGeo = new THREE.TorusGeometry(p.hoopR, 0.044, 10, 26);
      hoopGeo.rotateX(Math.PI / 2);
      const hoop = new THREE.Mesh(hoopGeo, hoopMat);
      hoop.position.set(sx * 0.54, 0, hoopCenterLocal.z);
      hoop.scale.set(0.95, 1, 1.15);
      hoop.castShadow = true;
      root.add(hoop);

      const bagProfile = [
        new THREE.Vector2(0.0, -p.bagDepth),
        new THREE.Vector2(p.hoopR * 0.45, -p.bagDepth * 0.85),
        new THREE.Vector2(p.hoopR * 0.85, -p.bagDepth * 0.4),
        new THREE.Vector2(p.hoopR * 0.96, 0.0),
      ];
      const bag = new THREE.Mesh(new THREE.LatheGeometry(bagProfile, 20), bagMat);
      bag.position.set(sx * 0.54, 0, 0);
      bag.scale.set(0.92, 1, 1.12);
      bagPivot.add(bag);
    }
    // Bridge clamp linking the two hoops
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.14), brassMat);
    bridge.position.set(0, 0, hoopCenterLocal.z);
    root.add(bridge);
    bagPivot.position.set(0, 0, hoopCenterLocal.z);
    root.add(bagPivot);
  } else {
    // Single sculpted hoop + Y-struts + contoured woven bag
    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.34, 8), brassMat);
      strut.rotation.x = Math.PI / 2;
      strut.rotation.z = sx * 0.42;
      strut.position.set(sx * 0.09, 0, jointZ - 0.16);
      root.add(strut);
    }

    const hoopGeo = new THREE.TorusGeometry(p.hoopR, id === 'wide' || id === 'golden' ? 0.052 : 0.045, 12, 30);
    hoopGeo.rotateX(Math.PI / 2);
    const hoop = new THREE.Mesh(hoopGeo, hoopMat);
    hoop.position.copy(hoopCenterLocal);
    hoop.scale.set(0.94, 1, 1.18);
    hoop.castShadow = true;
    root.add(hoop);

    bagPivot.position.copy(hoopCenterLocal);
    const bagProfile = [
      new THREE.Vector2(0.0, -p.bagDepth),
      new THREE.Vector2(p.hoopR * 0.42, -p.bagDepth * 0.92),
      new THREE.Vector2(p.hoopR * 0.78, -p.bagDepth * 0.65),
      new THREE.Vector2(p.hoopR * 0.94, -p.bagDepth * 0.25),
      new THREE.Vector2(p.hoopR * 0.98, 0.0),
    ];
    const bag = new THREE.Mesh(new THREE.LatheGeometry(bagProfile, 22), bagMat);
    bag.scale.set(0.92, 1, 1.15);
    bagPivot.add(bag);

    if (id === 'deep_basket') {
      // Reinforced bottom ring ribs for deep basket net
      const midRib = new THREE.Mesh(new THREE.TorusGeometry(p.hoopR * 0.78, 0.024, 8, 22), hoopMat);
      midRib.rotation.x = Math.PI / 2;
      midRib.position.y = -p.bagDepth * 0.55;
      midRib.scale.set(0.92, 1.15, 1);
      bagPivot.add(midRib);
    }

    if (id === 'golden') {
      // Ornate golden crest diamond at tip of hoop
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), brassMat);
      crest.position.set(0, 0.03, hoopCenterLocal.z - p.hoopR * 1.18);
      root.add(crest);
    }

    root.add(bagPivot);
  }

  return { root, bagPivot, hoopCenterLocal };
}

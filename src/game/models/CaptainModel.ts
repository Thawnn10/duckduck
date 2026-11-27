import * as THREE from 'three';
import { getWovenPBR } from '../materials/ProceduralTextures';

export interface CaptainParts {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  handAnchor: THREE.Group;
}

/**
 * Stylized 3D animated captain wearing a cream woven straw hat with red ribbon,
 * white shirt under a coral-red buttoned vest, navy shorts, and lace-up sneakers.
 */
export function buildCaptainModel(): CaptainParts {
  const root = new THREE.Group();
  root.position.set(0, 0.62, 0.52);

  const skinMat = new THREE.MeshStandardMaterial({ color: '#fbd3b2', roughness: 0.62 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: '#ff969e', roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: '#2b1f1a', roughness: 0.72 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#fffbf2', roughness: 0.82 });
  const vestMat = new THREE.MeshStandardMaterial({ color: '#e5453b', roughness: 0.74 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: '#2b3d54', roughness: 0.82 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: '#7a4420', roughness: 0.68 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#f4c14a', roughness: 0.3, metalness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.08, metalness: 0.1 });
  const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  const strawPBR = getWovenPBR('#f3ca66', true);
  const strawMat = new THREE.MeshStandardMaterial({
    map: strawPBR.map,
    bumpMap: strawPBR.bumpMap,
    bumpScale: 0.03,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  // 1. Seated pelvis, thighs, legs, and detailed shoes
  const hips = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), shortsMat);
  hips.scale.set(1.1, 0.78, 0.92);
  hips.position.set(0, 0.12, 0);
  hips.castShadow = true;
  root.add(hips);

  for (const sx of [-0.15, 0.15]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.22, 6, 10), shortsMat);
    thigh.rotation.x = Math.PI * 0.45;
    thigh.position.set(sx, 0.09, -0.17);
    thigh.castShadow = true;
    root.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 6, 10), skinMat);
    shin.position.set(sx, -0.1, -0.28);
    root.add(shin);

    // Shoe with distinct sole and lace bar
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), shoeMat);
    shoe.scale.set(0.95, 0.72, 1.45);
    shoe.position.set(sx, -0.24, -0.33);
    shoe.castShadow = true;
    root.add(shoe);

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.035, 12), soleMat);
    sole.scale.set(0.95, 1, 1.45);
    sole.position.set(sx, -0.3, -0.33);
    root.add(sole);

    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.08), soleMat);
    lace.position.set(sx, -0.18, -0.34);
    root.add(lace);
  }

  // 2. Torso Pivot (layered shirt + coral-red vest + collar + brass buttons)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.24, 0);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.56, 14), shirtMat);
  chest.scale.set(1.12, 1, 0.84);
  chest.position.set(0, 0.3, 0);
  chest.castShadow = true;
  torsoPivot.add(chest);

  // Coral vest wrapping chest with slight open front placket
  const vestBack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.29, 0.54, 14, 1, false, -Math.PI * 0.82, Math.PI * 1.64),
    vestMat,
  );
  vestBack.scale.set(1.14, 1, 0.88);
  vestBack.rotation.y = Math.PI;
  vestBack.position.set(0, 0.3, 0.01);
  vestBack.castShadow = true;
  torsoPivot.add(vestBack);

  // Vest trim buttons on front edges
  for (const by of [0.16, 0.28, 0.4]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), brassMat);
    btn.position.set(0.075, by, -0.22);
    torsoPivot.add(btn);
  }

  // Shirt collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), shirtMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.57, 0);
  torsoPivot.add(collar);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.14, 10), skinMat);
  neck.position.set(0, 0.62, 0);
  torsoPivot.add(neck);

  // 3. Head Pivot (cute sculpted head, ears, expressive eyes, rosy cheeks, layered hair, woven straw hat)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.68, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 20, 16), skinMat);
  head.scale.set(1.04, 0.96, 1.0);
  head.position.set(0, 0.25, 0);
  head.castShadow = true;
  headPivot.add(head);

  // Ears
  for (const sx of [-0.31, 0.31]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
    ear.scale.set(0.6, 1, 0.85);
    ear.position.set(sx, 0.24, 0.02);
    headPivot.add(ear);
  }

  // Cute button nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
  nose.position.set(0, 0.22, -0.3);
  headPivot.add(nose);

  // Expressive eyes + dual catchlights + eyebrows + rosy cheeks
  for (const sx of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), eyeMat);
    eye.position.set(sx, 0.27, -0.27);
    headPivot.add(eye);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), shineMat);
    shine.position.set(sx + 0.014, 0.29, -0.312);
    headPivot.add(shine);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.06, 4, 6), hairMat);
    brow.rotation.z = Math.PI / 2 + (sx < 0 ? 0.12 : -0.12);
    brow.position.set(sx, 0.34, -0.275);
    headPivot.add(brow);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), cheekMat);
    cheek.scale.set(1.2, 0.65, 0.35);
    cheek.position.set(sx * 1.55, 0.19, -0.265);
    headPivot.add(cheek);
  }

  // Friendly curved smile
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12, Math.PI * 0.75), hairMat);
  smile.rotation.z = Math.PI * 1.12;
  smile.position.set(0, 0.16, -0.285);
  headPivot.add(smile);

  // Layered spiky-soft hair cap around back & bangs
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.328, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
    hairMat,
  );
  hairCap.position.set(0, 0.27, 0.02);
  hairCap.castShadow = true;
  headPivot.add(hairCap);

  // Sculpted front hair bangs
  for (const [bx, by, bz, rz] of [
    [-0.14, 0.39, -0.24, 0.3],
    [0.0, 0.41, -0.26, 0.05],
    [0.14, 0.39, -0.24, -0.28],
    [-0.25, 0.31, -0.14, 0.45],
    [0.25, 0.31, -0.14, -0.45],
  ]) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.18, 8), hairMat);
    bang.rotation.x = Math.PI + 0.35;
    bang.rotation.z = rz;
    bang.position.set(bx, by, bz);
    headPivot.add(bang);
  }

  // Wide-brimmed woven straw hat sculpted via LatheGeometry + crimson ribbon
  const hatPts = [
    new THREE.Vector2(0.0, 0.28),
    new THREE.Vector2(0.18, 0.27),
    new THREE.Vector2(0.33, 0.21),
    new THREE.Vector2(0.35, 0.04),
    new THREE.Vector2(0.62, -0.02),
    new THREE.Vector2(0.66, 0.01),
    new THREE.Vector2(0.6, 0.03),
    new THREE.Vector2(0.34, 0.07),
  ];
  const strawHat = new THREE.Mesh(new THREE.LatheGeometry(hatPts, 24), strawMat);
  strawHat.position.set(0, 0.42, 0.02);
  strawHat.rotation.x = 0.08;
  strawHat.castShadow = true;
  headPivot.add(strawHat);

  const hatRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.362, 0.095, 22), vestMat);
  hatRibbon.position.set(0, 0.48, 0.02);
  hatRibbon.rotation.x = 0.08;
  headPivot.add(hatRibbon);

  torsoPivot.add(headPivot);

  // 4. Articulated Arms (Left arm rows / balances; Right arm holds & swings the Scoop Net)
  const buildArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.32, 0.48, 0);

    const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), shirtMat);
    sleeve.scale.set(1, 1.15, 1);
    armPivot.add(sleeve);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.24, 6, 10), skinMat);
    upper.position.set(side * 0.03, -0.16, -0.04);
    upper.rotation.x = -0.35;
    upper.castShadow = true;
    armPivot.add(upper);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.22, 6, 10), skinMat);
    forearm.position.set(side * 0.03, -0.3, -0.2);
    forearm.rotation.x = -1.1;
    forearm.castShadow = true;
    armPivot.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), skinMat);
    hand.position.set(side * 0.02, -0.34, -0.35);
    armPivot.add(hand);

    return armPivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  torsoPivot.add(leftArmPivot);
  torsoPivot.add(rightArmPivot);

  // Exact right-hand anchor point where the Scoop Net handle sits naturally
  const handAnchor = new THREE.Group();
  handAnchor.position.set(0.02, -0.34, -0.36);
  rightArmPivot.add(handAnchor);

  root.add(torsoPivot);

  return {
    root,
    torsoPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    handAnchor,
  };
}

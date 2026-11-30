import * as THREE from 'three';
import { NPCId } from '../../types/game';
import { getWoodMat, getWovenMat } from '../materials/MaterialLibrary';
import { addGroundingContactShadow } from '../WorldOptimizer';

export interface SculptedNPCParts {
  id: NPCId;
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  toolProp: THREE.Object3D;
}

/**
 * Articulated stylized 3D shopkeepers matching CaptainModel quality (head, eyes, blink, mouth,
 * distinct profession outfits, hats, and artisan props — zero bare block/sphere placeholders).
 */
export function buildSculptedNPC(id: NPCId): SculptedNPCParts {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: id === 'boat_builder' ? '#f3c39d' : id === 'net_maker' ? '#fde0c4' : '#edc098',
    roughness: 0.62,
  });
  const cheekMat = new THREE.MeshStandardMaterial({ color: '#ff969e', roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: id === 'boat_builder' ? '#4a3525' : id === 'net_maker' ? '#2c1e16' : '#574a42',
    roughness: 0.74,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.08 });
  const shineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const woodMat = getWoodMat('#8f5427', 3, false, 0.75);
  const strawMat = getWovenMat('#f0c869', true);
  addGroundingContactShadow(root, 0.42, 0.42, 0.02, 0.46);

  const outfitPrimary =
    id === 'boat_builder' ? '#1e5b88' : id === 'net_maker' ? '#0f9aa8' : '#d97706';
  const outfitSecondary =
    id === 'boat_builder' ? '#d9b078' : id === 'net_maker' ? '#fff7e8' : '#fef3c7';
  const shirtMat = new THREE.MeshStandardMaterial({ color: outfitPrimary, roughness: 0.76 });
  const apronMat = new THREE.MeshStandardMaterial({ color: outfitSecondary, roughness: 0.8 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.82 });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.7 });

  // Standing Legs & Boots
  for (const sx of [-0.14, 0.14]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.34, 6, 10), pantsMat);
    leg.position.set(sx, 0.28, 0);
    leg.castShadow = true;
    root.add(leg);

    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bootMat);
    boot.scale.set(0.95, 0.65, 1.38);
    boot.position.set(sx, 0.07, 0.04);
    boot.castShadow = true;
    root.add(boot);
  }

  // Torso Pivot
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.56, 0);
  root.add(torsoPivot);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.6, 14), shirtMat);
  chest.scale.set(1.12, 1, 0.86);
  chest.position.y = 0.32;
  chest.castShadow = true;
  torsoPivot.add(chest);

  if (id === 'boat_builder') {
    // Workman leather/canvas apron front + tool belt
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.12), apronMat);
    apron.position.set(0, 0.26, 0.21);
    apron.castShadow = true;
    torsoPivot.add(apron);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 6, 16), bootMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.06, 0.84, 1);
    belt.position.y = 0.08;
    torsoPivot.add(belt);
  } else if (id === 'net_maker') {
    // Cream woven scarf collar
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 8, 16), apronMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.6, 0.02);
    torsoPivot.add(scarf);
  } else {
    // Duck trader merchant pouch & vest lapels
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.42), apronMat);
    vest.scale.set(1, 1, 0.62);
    vest.position.set(0, 0.31, 0.08);
    torsoPivot.add(vest);
    const pouch = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bootMat);
    pouch.position.set(0.26, 0.06, 0.14);
    torsoPivot.add(pouch);
  }

  // Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72, 0);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14), skinMat);
  head.scale.set(1.03, 0.97, 1.0);
  head.position.y = 0.25;
  head.castShadow = true;
  headPivot.add(head);

  for (const sx of [-0.3, 0.3]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), skinMat);
    ear.scale.set(0.6, 1, 0.85);
    ear.position.set(sx, 0.24, 0);
    headPivot.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), skinMat);
  nose.position.set(0, 0.22, 0.3);
  headPivot.add(nose);

  const eyes: THREE.Mesh[] = [];
  for (const sx of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), eyeMat);
    eye.position.set(sx, 0.27, 0.27);
    headPivot.add(eye);
    eyes.push(eye);

    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), shineMat);
    shine.position.set(sx + 0.012, 0.29, 0.312);
    headPivot.add(shine);

    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.06, 3, 5), hairMat);
    brow.rotation.z = Math.PI / 2 + (sx < 0 ? 0.08 : -0.08);
    brow.position.set(sx, 0.355, 0.282);
    headPivot.add(brow);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), cheekMat);
    cheek.scale.set(1.2, 0.65, 0.35);
    cheek.position.set(sx * 1.55, 0.19, 0.26);
    headPivot.add(cheek);
  }

  if (id === 'boat_builder') {
    // Cheerful craftsman mustache + navy flat cap
    const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.1, 4, 6), hairMat);
    stache.rotation.z = Math.PI / 2;
    stache.position.set(0, 0.17, 0.295);
    headPivot.add(stache);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.325, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      shirtMat,
    );
    cap.position.set(0, 0.32, 0);
    cap.castShadow = true;
    headPivot.add(cap);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 12, 1, false, -0.8, 1.6), shirtMat);
    visor.position.set(0, 0.35, 0.16);
    headPivot.add(visor);
  } else if (id === 'net_maker') {
    // Hair bun + coastal blue flower headband
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.325, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.64),
      hairMat,
    );
    hair.position.set(0, 0.28, -0.02);
    headPivot.add(hair);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hairMat);
    bun.position.set(0, 0.44, -0.26);
    headPivot.add(bun);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.032, 6, 18), shirtMat);
    band.rotation.x = Math.PI / 2 + 0.2;
    band.position.set(0, 0.42, 0);
    headPivot.add(band);
    const flower = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 6),
      new THREE.MeshStandardMaterial({ color: '#ff84ad', roughness: 0.4 }),
    );
    flower.position.set(0.24, 0.46, 0.14);
    headPivot.add(flower);
  } else {
    // Merchant sun-bleached straw hat
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.322, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      hairMat,
    );
    hair.position.set(0, 0.26, -0.02);
    headPivot.add(hair);
    const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.34, 18), strawMat);
    hatCone.position.set(0, 0.54, 0);
    hatCone.castShadow = true;
    headPivot.add(hatCone);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 10, Math.PI * 0.8), hairMat);
    smile.rotation.z = Math.PI * 1.1;
    smile.position.set(0, 0.15, 0.285);
    headPivot.add(smile);
  }

  // Articulated Arms
  const buildArm = (sx: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(sx * 0.33, 0.5, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.24, 6, 10), shirtMat);
    upper.position.set(sx * 0.04, -0.15, 0.03);
    arm.add(upper);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 6, 10), skinMat);
    fore.position.set(sx * 0.04, -0.34, 0.1);
    fore.rotation.x = -0.65;
    arm.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), skinMat);
    hand.position.set(sx * 0.04, -0.44, 0.18);
    arm.add(hand);
    return arm;
  };
  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  torsoPivot.add(leftArmPivot, rightArmPivot);

  // Artisan hand tool prop
  const toolProp = new THREE.Group();
  toolProp.position.set(0.04, -0.4, 0.2);
  if (id === 'boat_builder') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), woodMat);
    handle.rotation.x = Math.PI / 2;
    const mallet = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.1, 0.11),
      new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.7 }),
    );
    mallet.position.z = 0.16;
    toolProp.add(handle, mallet);
  } else if (id === 'net_maker') {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 16), woodMat);
    hoop.position.z = 0.12;
    toolProp.add(hoop);
  } else {
    const ledger = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.04, 0.3),
      new THREE.MeshStandardMaterial({ color: '#9a5a2b', roughness: 0.75 }),
    );
    ledger.position.z = 0.1;
    toolProp.add(ledger);
  }
  rightArmPivot.add(toolProp);

  return {
    id,
    root,
    torsoPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftEye: eyes[0],
    rightEye: eyes[1],
    toolProp,
  };
}

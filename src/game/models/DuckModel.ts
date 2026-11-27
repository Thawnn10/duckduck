import * as THREE from 'three';
import { DUCK_CATALOG, DuckSpeciesId } from '../../types/game';
import { addVoxel } from '../utils/VoxelBuilder';

export interface SculptedDuckParts {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  lowerBeak: THREE.Mesh;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  leftFoot: THREE.Group;
  rightFoot: THREE.Group;
  tailGroup: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
}

/**
 * Restores the beloved cute beveled-voxel 3D toy duck aesthetic (Crossy-Road inspired)
 * with RoundedBoxGeometry, cached geometries & shared materials across all 10 variants!
 */
export function buildSculptedDuck(species: DuckSpeciesId): SculptedDuckParts {
  const info = DUCK_CATALOG[species];
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  root.add(bodyGroup);

  const isRoyal = species === 'royal';
  const rubberOpts = {
    radius: 0.08,
    roughness: isRoyal ? 0.24 : 0.32,
    metalness: isRoyal ? 0.2 : 0.03,
    emissive: isRoyal ? '#ffaa00' : undefined,
    emissiveIntensity: isRoyal ? 0.16 : 0,
  };

  // Dedicated glow material per duck (allows smooth night-glow pulse on Night Glow Lake!)
  const glowMat = new THREE.MeshStandardMaterial({
    color: info.bodyColor,
    roughness: rubberOpts.roughness,
    metalness: rubberOpts.metalness,
    emissive: isRoyal ? new THREE.Color('#ffaa00') : new THREE.Color(info.bodyColor),
    emissiveIntensity: isRoyal ? 0.18 : 0.0,
  });

  // 1. Plump beveled-voxel body + warm belly patch
  addVoxel(bodyGroup, 0.58, 0.39, 0.74, 0, 0.21, 0, info.bodyColor, rubberOpts);
  addVoxel(bodyGroup, 0.44, 0.14, 0.52, 0, 0.39, -0.02, info.bodyColor, {
    ...rubberOpts,
    radius: 0.05,
  });
  addVoxel(bodyGroup, 0.42, 0.24, 0.22, 0, 0.22, -0.29, info.bellyColor, {
    ...rubberOpts,
    radius: 0.05,
  });

  // Upturned voxel tail group
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.36, 0.36);
  addVoxel(tailGroup, 0.26, 0.22, 0.24, 0, 0, 0, info.bodyColor, {
    ...rubberOpts,
    rx: -0.45,
    radius: 0.05,
  });
  bodyGroup.add(tailGroup);

  // Articulated flapping side wings
  const leftWing = new THREE.Group();
  leftWing.position.set(-0.31, 0.24, 0.02);
  addVoxel(leftWing, 0.12, 0.24, 0.44, 0, 0, 0, info.wingColor, { ...rubberOpts, radius: 0.04 });
  bodyGroup.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.31, 0.24, 0.02);
  addVoxel(rightWing, 0.12, 0.24, 0.44, 0, 0, 0, info.wingColor, { ...rubberOpts, radius: 0.04 });
  bodyGroup.add(rightWing);

  // Articulated webbed paddling voxel feet underneath
  const makeFoot = (sx: number) => {
    const fg = new THREE.Group();
    fg.position.set(sx, 0.05, 0.02);
    addVoxel(fg, 0.06, 0.1, 0.06, 0, -0.04, 0, info.beakColor, { radius: 0.02, castShadow: false });
    addVoxel(fg, 0.17, 0.045, 0.2, 0, -0.09, -0.05, info.beakColor, { radius: 0.015, castShadow: false });
    return fg;
  };
  const leftFoot = makeFoot(-0.14);
  const rightFoot = makeFoot(0.14);
  bodyGroup.add(leftFoot, rightFoot);

  // 2. Cute oversized voxel head + feather tuft + dual upper/lower orange bill + shiny eyes
  headGroup.position.set(0, 0.47, -0.2);
  const headMesh = addVoxel(headGroup, 0.49, 0.45, 0.47, 0, 0.22, 0, info.bodyColor, {
    ...rubberOpts,
    radius: 0.11,
  });
  headMesh.material = glowMat;

  // Top head feather tuft
  addVoxel(headGroup, 0.12, 0.13, 0.16, 0, 0.47, 0.02, info.wingColor, {
    ...rubberOpts,
    rx: -0.32,
    radius: 0.03,
  });

  // Upper & hinged lower orange beak
  addVoxel(headGroup, 0.27, 0.11, 0.24, 0, 0.16, -0.28, info.beakColor, {
    radius: 0.04,
    roughness: 0.34,
  });
  const lowerBeak = addVoxel(headGroup, 0.21, 0.07, 0.17, 0, 0.095, -0.24, '#e05d00', {
    radius: 0.03,
    roughness: 0.4,
  });

  // Rosy cheeks on cute pastel/white/pink variants
  if (species === 'white' || species === 'pastel' || species === 'pink') {
    addVoxel(headGroup, 0.06, 0.08, 0.1, -0.23, 0.16, -0.1, '#ff9eb5', { radius: 0.02, castShadow: false });
    addVoxel(headGroup, 0.06, 0.08, 0.1, 0.23, 0.16, -0.1, '#ff9eb5', { radius: 0.02, castShadow: false });
  }

  // Round dark eyes with crisp white catchlights
  if (info.accessory !== 'cool') {
    addVoxel(headGroup, 0.075, 0.105, 0.08, -0.15, 0.26, -0.22, '#18181b', {
      radius: 0.02,
      roughness: 0.14,
    });
    addVoxel(headGroup, 0.075, 0.105, 0.08, 0.15, 0.26, -0.22, '#18181b', {
      radius: 0.02,
      roughness: 0.14,
    });
    addVoxel(headGroup, 0.032, 0.032, 0.03, -0.14, 0.29, -0.258, '#ffffff', {
      radius: 0.01,
      emissive: '#ffffff',
      emissiveIntensity: 0.4,
      castShadow: false,
    });
    addVoxel(headGroup, 0.032, 0.032, 0.03, 0.16, 0.29, -0.258, '#ffffff', {
      radius: 0.01,
      emissive: '#ffffff',
      emissiveIntensity: 0.4,
      castShadow: false,
    });
  }

  // 3. Cute Voxel Accessories across all 10 variants
  if (info.accessory === 'hat') {
    // Sailor cap
    addVoxel(headGroup, 0.38, 0.12, 0.38, 0, 0.48, 0.02, '#1d4ed8', { radius: 0.04 });
    addVoxel(headGroup, 0.44, 0.1, 0.44, 0, 0.56, 0.02, '#f8fafc', { radius: 0.04 });
    addVoxel(headGroup, 0.14, 0.07, 0.14, 0, 0.62, 0.02, '#1d4ed8', { radius: 0.03 });
  } else if (info.accessory === 'sunhat') {
    // Wide-brimmed summer straw sunhat + coral band
    addVoxel(headGroup, 0.72, 0.07, 0.72, 0, 0.45, 0.01, '#f5d073', { radius: 0.03 });
    addVoxel(headGroup, 0.44, 0.08, 0.44, 0, 0.5, 0.01, '#ff6b6b', { radius: 0.03 });
    addVoxel(headGroup, 0.4, 0.15, 0.4, 0, 0.58, 0.01, '#f7db8e', { radius: 0.05 });
  } else if (info.accessory === 'cool') {
    // Chunky voxel sunglasses
    addVoxel(headGroup, 0.2, 0.13, 0.08, -0.13, 0.27, -0.24, '#111827', { radius: 0.02, roughness: 0.14 });
    addVoxel(headGroup, 0.2, 0.13, 0.08, 0.13, 0.27, -0.24, '#111827', { radius: 0.02, roughness: 0.14 });
    addVoxel(headGroup, 0.52, 0.05, 0.06, 0, 0.3, -0.24, '#111827', { radius: 0.01 });
  } else if (info.accessory === 'scarf') {
    // Cozy knitted coral scarf + tail
    addVoxel(bodyGroup, 0.48, 0.12, 0.48, 0, 0.43, -0.18, '#ff5946', { radius: 0.04 });
    addVoxel(bodyGroup, 0.14, 0.26, 0.12, 0.22, 0.3, -0.02, '#e04231', { radius: 0.03, rz: -0.25 });
  } else if (info.accessory === 'starfish') {
    // Golden starfish badge on head
    addVoxel(headGroup, 0.22, 0.08, 0.22, 0.12, 0.48, -0.04, '#ff9f1c', { radius: 0.03, ry: 0.4 });
    addVoxel(headGroup, 0.14, 0.1, 0.14, 0.12, 0.51, -0.04, '#ffd166', { radius: 0.02 });
  } else if (info.accessory === 'ribbon') {
    // Pink satin bow
    addVoxel(headGroup, 0.28, 0.1, 0.1, -0.12, 0.48, -0.05, '#e63975', { radius: 0.03, rz: 0.28 });
    addVoxel(headGroup, 0.1, 0.12, 0.12, -0.12, 0.48, -0.05, '#ff75a3', { radius: 0.02, rz: 0.28 });
  } else if (info.accessory === 'crown') {
    // Golden Royal Crown with glowing ruby
    addVoxel(headGroup, 0.34, 0.1, 0.34, 0, 0.48, 0.0, '#ffbe0b', { radius: 0.03, metalness: 0.58, roughness: 0.24 });
    addVoxel(headGroup, 0.08, 0.14, 0.08, -0.12, 0.57, -0.12, '#ffbe0b', { radius: 0.02, metalness: 0.58 });
    addVoxel(headGroup, 0.08, 0.14, 0.08, 0.12, 0.57, -0.12, '#ffbe0b', { radius: 0.02, metalness: 0.58 });
    addVoxel(headGroup, 0.08, 0.14, 0.08, 0, 0.59, 0.12, '#ffbe0b', { radius: 0.02, metalness: 0.58 });
    addVoxel(headGroup, 0.1, 0.1, 0.1, 0, 0.52, -0.15, '#ef4444', {
      radius: 0.02,
      emissive: '#ef4444',
      emissiveIntensity: 0.55,
    });
  }

  bodyGroup.add(headGroup);

  return {
    root,
    bodyGroup,
    headGroup,
    lowerBeak,
    leftWing,
    rightWing,
    leftFoot,
    rightFoot,
    tailGroup,
    glowMat,
  };
}

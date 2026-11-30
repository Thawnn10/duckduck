import * as THREE from 'three';
import {
  getBarkPBR,
  getContactShadowTexture,
  getFoliagePBR,
  getMetalPBR,
  getRockPBR,
  getRoofTilePBR,
  getSandPBR,
  getStuccoPBR,
  getWoodPBR,
  getWovenPBR,
} from './ProceduralTextures';

const matCache = new Map<string, THREE.Material>();

function tagShared<T extends THREE.Material>(mat: T): T {
  mat.userData.sharedLibrary = true;
  return mat;
}

export function getWoodMat(
  baseHex = '#a96936',
  planks = 5,
  withNails = true,
  roughness = 0.74,
): THREE.MeshStandardMaterial {
  const key = `wood_${baseHex}_${planks}_${withNails ? 1 : 0}_${roughness.toFixed(2)}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getWoodPBR(baseHex, planks, withNails);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: pbr.roughnessMap,
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.65,
      roughness,
      metalness: 0.04,
      envMapIntensity: 0.85,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getBarkMat(baseHex = '#724628'): THREE.MeshStandardMaterial {
  const key = `bark_${baseHex}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getBarkPBR(baseHex);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.7,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.6,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getRockMat(
  baseHex = '#8b877d',
  mossy = true,
  flatShading = true,
  useVertexAO = false,
): THREE.MeshStandardMaterial {
  const key = `rock_${baseHex}_${mossy ? 1 : 0}_${flatShading ? 1 : 0}_${useVertexAO ? 1 : 0}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getRockPBR(baseHex, mossy);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: pbr.roughnessMap,
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.65,
      roughness: 0.88,
      metalness: 0.03,
      flatShading,
      vertexColors: useVertexAO,
      envMapIntensity: 0.65,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getFoliageMat(baseHex = '#5eb84d', roughness = 0.78): THREE.MeshStandardMaterial {
  const key = `foliage_${baseHex}_${roughness.toFixed(2)}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getFoliagePBR(baseHex);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.55,
      roughness,
      metalness: 0.02,
      envMapIntensity: 0.75,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getSandMat(baseHex = '#f1dbb0'): THREE.MeshStandardMaterial {
  const key = `sand_${baseHex}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getSandPBR(baseHex);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: pbr.roughnessMap,
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.45,
      roughness: 0.88,
      metalness: 0.02,
      envMapIntensity: 0.7,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getRoofTileMat(baseHex = '#c44d34', repeatX = 2, repeatY = 2): THREE.MeshStandardMaterial {
  const key = `roof_${baseHex}_${repeatX}_${repeatY}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getRoofTilePBR(baseHex, repeatX, repeatY);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: pbr.roughnessMap,
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.72,
      roughness: 0.6,
      metalness: 0.06,
      envMapIntensity: 0.95,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getStuccoMat(baseHex = '#f7edd5'): THREE.MeshStandardMaterial {
  const key = `stucco_${baseHex}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getStuccoPBR(baseHex);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: pbr.roughnessMap,
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.55,
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.72,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getWovenMat(baseHex = '#d8a852', diagonal = true): THREE.MeshStandardMaterial {
  const key = `woven_${baseHex}_${diagonal ? 1 : 0}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getWovenPBR(baseHex, diagonal);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      aoMap: pbr.aoMap,
      aoMapIntensity: 0.6,
      roughness: 0.88,
      metalness: 0.02,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getMetalMat(
  baseHex = '#394554',
  metalness = 0.82,
  roughness = 0.32,
): THREE.MeshStandardMaterial {
  const key = `metal_${baseHex}_${metalness.toFixed(2)}_${roughness.toFixed(2)}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const pbr = getMetalPBR(baseHex);
  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      map: pbr.map,
      normalMap: pbr.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: pbr.roughnessMap,
      roughness,
      metalness,
      envMapIntensity: 1.35,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getWarmWindowGlassMat(): THREE.MeshPhysicalMaterial {
  const key = 'warm_window_glass';
  const hit = matCache.get(key) as THREE.MeshPhysicalMaterial | undefined;
  if (hit) return hit;

  const mat = tagShared(
    new THREE.MeshPhysicalMaterial({
      color: '#ffe5a3',
      emissive: '#ff9d2e',
      emissiveIntensity: 0.62,
      roughness: 0.12,
      metalness: 0.08,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.45,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getPaintedAccentMat(hex: string, roughness = 0.56): THREE.MeshStandardMaterial {
  const key = `paint_${hex}_${roughness.toFixed(2)}`;
  const hit = matCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (hit) return hit;

  const mat = tagShared(
    new THREE.MeshStandardMaterial({
      color: hex,
      roughness,
      metalness: 0.06,
      envMapIntensity: 0.85,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

export function getContactShadowMat(opacity = 0.58): THREE.MeshBasicMaterial {
  const key = `contact_shadow_${opacity.toFixed(2)}`;
  const hit = matCache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (hit) return hit;

  const mat = tagShared(
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  matCache.set(key, mat);
  return mat;
}

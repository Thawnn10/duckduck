import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface VoxelOptions {
  radius?: number;
  segments?: number;
  roughness?: number;
  metalness?: number;
  emissive?: string | number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
  rx?: number;
  ry?: number;
  rz?: number;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.MeshStandardMaterial>();

export function getRoundedBoxGeo(
  w: number,
  h: number,
  d: number,
  radius = 0.06,
  segments = 2,
): THREE.BufferGeometry {
  const safeR = Math.min(radius, Math.min(w, h, d) * 0.42);
  const key = `${w.toFixed(3)}_${h.toFixed(3)}_${d.toFixed(3)}_${safeR.toFixed(3)}_${segments}`;
  let geo = geoCache.get(key);
  if (!geo) {
    geo = new RoundedBoxGeometry(w, h, d, segments, safeR);
    geoCache.set(key, geo);
  }
  return geo;
}

export function getVoxelMaterial(
  color: string | number,
  opts: VoxelOptions = {},
): THREE.MeshStandardMaterial {
  const c = new THREE.Color(color);
  const roughness = opts.roughness ?? 0.55;
  const metalness = opts.metalness ?? 0.04;
  const em = opts.emissive !== undefined ? new THREE.Color(opts.emissive).getHexString() : '000000';
  const ei = opts.emissiveIntensity ?? 0;
  const tr = opts.transparent ? 1 : 0;
  const op = opts.opacity ?? 1;
  const key = `${c.getHexString()}_${roughness.toFixed(2)}_${metalness.toFixed(2)}_${em}_${ei.toFixed(2)}_${tr}_${op.toFixed(2)}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: c,
      roughness,
      metalness,
      emissive: opts.emissive !== undefined ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: ei,
      transparent: opts.transparent ?? false,
      opacity: op,
    });
    matCache.set(key, mat);
  }
  return mat;
}

export function addVoxel(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  color: string | number,
  opts: VoxelOptions = {},
): THREE.Mesh {
  const geo = getRoundedBoxGeo(w, h, d, opts.radius ?? 0.06, opts.segments ?? 2);
  const mat = getVoxelMaterial(color, opts);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  if (opts.rx) mesh.rotation.x = opts.rx;
  if (opts.ry) mesh.rotation.y = opts.ry;
  if (opts.rz) mesh.rotation.z = opts.rz;
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  parent.add(mesh);
  return mesh;
}

export function shadeColor(hex: string, amount: number): string {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amount);
  return `#${c.getHexString()}`;
}

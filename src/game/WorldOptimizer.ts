import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getContactShadowMat } from './materials/MaterialLibrary';

let sharedShadowPlaneGeo: THREE.PlaneGeometry | null = null;

function getSharedShadowPlane(): THREE.PlaneGeometry {
  if (!sharedShadowPlaneGeo) {
    sharedShadowPlaneGeo = new THREE.PlaneGeometry(1, 1);
    sharedShadowPlaneGeo.rotateX(-Math.PI / 2);
    sharedShadowPlaneGeo.userData.shared = true;
  }
  return sharedShadowPlaneGeo;
}

/**
 * Adds a lightweight contact Ambient Occlusion shadow plane underneath static structures/trees.
 */
export function addGroundingContactShadow(
  parent: THREE.Object3D,
  radiusX: number,
  radiusZ: number,
  y: number,
  opacity = 0.54,
): THREE.Mesh {
  const mesh = new THREE.Mesh(getSharedShadowPlane(), getContactShadowMat(opacity));
  mesh.scale.set(radiusX * 2, 1, radiusZ * 2);
  mesh.position.set(0, y, 0);
  mesh.renderOrder = 1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

/**
 * Bakes smooth vertical height-based Ambient Occlusion into vertex colors
 * so rock bases, cliff bottoms, and trunks ground into terrain cleanly.
 */
export function applyVertexHeightAO(
  geo: THREE.BufferGeometry,
  minY: number,
  maxY: number,
  bottomShade = 0.68,
): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  if (!pos) return geo;
  const colors = new Float32Array(pos.count * 3);
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, (pos.getY(i) - minY) / span));
    const shade = THREE.MathUtils.lerp(bottomShade, 1.0, Math.pow(t, 0.72));
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

interface BatchItem {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
}

interface BatchBucket {
  mat: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  items: BatchItem[];
}

/**
 * Merges static meshes sharing identical material & shadow flags inside a container
 * into single draw-call batched meshes while skipping dynamic subtrees (userData.noBatch = true).
 */
export function batchStaticGroup(root: THREE.Group): THREE.Group {
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, BatchBucket>();

  const visit = (obj: THREE.Object3D) => {
    if (obj.userData?.noBatch === true || !obj.visible) return;
    if (
      obj instanceof THREE.Mesh &&
      !(obj instanceof THREE.InstancedMesh) &&
      !Array.isArray(obj.material)
    ) {
      const mat = obj.material;
      const src = obj.geometry;
      if (!src || !src.attributes.position) return;

      const norm = src.index ? src.toNonIndexed() : src.clone();
      if (!norm.getAttribute('normal')) {
        norm.computeVertexNormals();
      }
      const posAttr = norm.getAttribute('position');
      if (!norm.getAttribute('uv')) {
        norm.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(posAttr.count * 2), 2));
      }

      // Strip secondary attributes so mergeGeometries sees identical attribute layouts
      for (const attrName of Object.keys(norm.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv' && attrName !== 'color') {
          norm.deleteAttribute(attrName);
        }
      }

      const relMatrix = new THREE.Matrix4().multiplyMatrices(invRoot, obj.matrixWorld);
      norm.applyMatrix4(relMatrix);

      const hasColor = Boolean(norm.getAttribute('color'));
      const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${hasColor ? 1 : 0}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          mat,
          castShadow: obj.castShadow,
          receiveShadow: obj.receiveShadow,
          items: [],
        };
        buckets.set(key, bucket);
      }
      bucket.items.push({ mesh: obj, geo: norm });
      return;
    }

    const children = obj.children;
    for (let i = 0; i < children.length; i++) {
      visit(children[i]);
    }
  };

  const topChildren = [...root.children];
  for (let i = 0; i < topChildren.length; i++) {
    visit(topChildren[i]);
  }

  for (const bucket of buckets.values()) {
    if (bucket.items.length < 2) {
      for (const item of bucket.items) {
        item.geo.dispose();
      }
      continue;
    }

    const merged = mergeGeometries(
      bucket.items.map((x) => x.geo),
      false,
    );
    for (const item of bucket.items) {
      item.geo.dispose();
    }
    if (!merged) continue;

    merged.computeBoundingSphere();
    for (const item of bucket.items) {
      item.mesh.removeFromParent();
      if (!item.mesh.geometry.userData?.shared) {
        item.mesh.geometry.dispose();
      }
    }

    const batchedMesh = new THREE.Mesh(merged, bucket.mat);
    batchedMesh.castShadow = bucket.castShadow;
    batchedMesh.receiveShadow = bucket.receiveShadow;
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.updateMatrix();
    batchedMesh.name = 'batched_static';
    root.add(batchedMesh);
  }

  return root;
}

export interface DistanceLODEntry {
  object: THREE.Object3D;
  x: number;
  z: number;
  highDetail?: THREE.Object3D;
  lowDetail?: THREE.Object3D;
  cullDist: number;
  lodDist: number;
}

/**
 * Throttled (10Hz) distance-based LOD & horizon prop culling controller
 * with zero per-frame allocations.
 */
export class DistanceLODController {
  private entries: DistanceLODEntry[] = [];
  private timer = 0;

  public register(entry: DistanceLODEntry): void {
    this.entries.push(entry);
  }

  public clear(): void {
    this.entries.length = 0;
  }

  public update(dt: number, playerX: number, playerZ: number, lodDistScale = 1.0): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.1;

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      const dx = e.x - playerX;
      const dz = e.z - playerZ;
      const dSq = dx * dx + dz * dz;
      const cullD = e.cullDist * lodDistScale;
      const visible = dSq <= cullD * cullD;
      e.object.visible = visible;

      if (visible && e.highDetail && e.lowDetail) {
        const lodD = e.lodDist * lodDistScale;
        const useHigh = dSq <= lodD * lodD;
        e.highDetail.visible = useHigh;
        e.lowDetail.visible = !useHigh;
      }
    }
  }
}

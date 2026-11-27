import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { NET_CATALOG, NetId, NetInfo } from '../types/game';
import { getScoopNetTexture } from './materials/ProceduralTextures';
import { buildNetById, NetMeshHandles } from './models/NetModels';

export class NetManager {
  private readonly loader = new GLTFLoader();
  private readonly glbCache = new Map<NetId, THREE.Group>();

  public getNetInfo(id: NetId): NetInfo {
    return NET_CATALOG.find((n) => n.id === id) ?? NET_CATALOG[0];
  }

  public preloadAllGLBs(): void {
    for (const info of NET_CATALOG) {
      if (this.glbCache.has(info.id)) continue;
      this.loader.load(
        info.glbPath,
        (gltf) => this.glbCache.set(info.id, gltf.scene),
        undefined,
        () => {},
      );
    }
  }

  public buildNetRig(id: NetId): NetMeshHandles {
    const info = this.getNetInfo(id);
    if (!this.glbCache.has(id)) this.preloadAllGLBs();
    const meshTex = getScoopNetTexture(info.meshColor);
    return buildNetById(info.id, meshTex);
  }
}

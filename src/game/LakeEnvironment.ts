import * as THREE from 'three';
import { MapId } from '../types/game';
import { BobbingProp, BoxCollider, BuiltMapScene, CircleCollider, MapManager } from './MapManager';
import { getWaterNormalMap } from './materials/ProceduralTextures';
import { TimeOfDayManager } from './TimeOfDayManager';
import { WeatherManager } from './WeatherManager';

export interface BoatCollisionResult {
  hit: boolean;
  normalX: number;
  normalZ: number;
  penetration: number;
}

export const LAKE_PLAY_RADIUS = 84;
export const DOCK_ZONE_CENTER = new THREE.Vector3(0, 0, 18.2);
export const DOCK_ZONE_RADIUS = 5.6;

/**
 * Analytical wave height shared between the GLSL water vertex shader and CPU floating physics.
 */
export function getWaterHeight(x: number, z: number, time: number, waveAmp = 1.0): number {
  const w1 = Math.sin(x * 0.22 + time * 1.55) * 0.068;
  const w2 = Math.cos(z * 0.26 - time * 1.28) * 0.056;
  const w3 = Math.sin((x + z) * 0.15 + time * 0.98) * 0.042;
  return (w1 + w2 + w3) * waveAmp;
}

export class LakeEnvironment {
  public readonly group = new THREE.Group();
  public circleColliders: CircleCollider[] = [];
  public boxColliders: BoxCollider[] = [];

  private readonly mapMgr = new MapManager();
  private activeMapScene: BuiltMapScene | null = null;
  private waterMesh!: THREE.Mesh;
  private waterMat!: THREE.ShaderMaterial;
  private dockRingMesh!: THREE.Mesh;
  private deliveryRingMesh!: THREE.Mesh;
  private mooringRopeLine!: THREE.Mesh;
  private bobbingProps: BobbingProp[] = [];
  private mooringPostWorld = new THREE.Vector3(-3.05, 1.38, 23.8);

  private targetShallow = new THREE.Color('#3ad4df');
  private targetDeep = new THREE.Color('#136eb5');

  constructor(initialMap: MapId = 'green_valley') {
    this.buildWaterV3();
    this.buildInteractiveZones();
    this.loadMap(initialMap);
  }

  private buildWaterV3(): void {
    const geo = new THREE.PlaneGeometry(440, 440, 132, 132);
    geo.rotateX(-Math.PI / 2);

    const normalMap = getWaterNormalMap();
    const emptyShores = Array.from({ length: 10 }, () => new THREE.Vector4(999, 999, 1, 0));

    this.waterMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWaveAmp: { value: 1.0 },
        uSunDir: { value: new THREE.Vector3(0.54, 0.72, 0.43).normalize() },
        uSunCol: { value: new THREE.Color('#fff1ce') },
        uShallowCol: { value: new THREE.Color('#3ad4df') },
        uDeepCol: { value: new THREE.Color('#136eb5') },
        uSkyRefl: { value: new THREE.Color('#c2ecff') },
        uFogColor: { value: new THREE.Color('#c7eeff') },
        uFogDensity: { value: 0.0038 },
        uQualityLevel: { value: 2 },
        uShores: { value: emptyShores },
        uNormalMap: { value: normalMap },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uWaveAmp;
        varying vec3 vWorldPos;
        varying float vWave;

        float waveHeight(vec2 p, float t, float amp) {
          float w1 = sin(p.x * 0.22 + t * 1.55) * 0.068;
          float w2 = cos(p.y * 0.26 - t * 1.28) * 0.056;
          float w3 = sin((p.x + p.y) * 0.15 + t * 0.98) * 0.042;
          return (w1 + w2 + w3) * amp;
        }

        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float h = waveHeight(wp.xz, uTime, uWaveAmp);
          wp.y += h;
          vWave = h;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uWaveAmp;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        uniform vec3 uShallowCol;
        uniform vec3 uDeepCol;
        uniform vec3 uSkyRefl;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform int uQualityLevel;
        uniform vec4 uShores[10];
        uniform sampler2D uNormalMap;
        varying vec3 vWorldPos;
        varying float vWave;

        void main() {
          vec2 p = vWorldPos.xz;
          float t = uTime;

          vec2 uv1 = p * 0.065 + vec2(t * 0.028, t * 0.019);
          vec3 n1 = texture2D(uNormalMap, uv1).rgb * 2.0 - 1.0;
          vec3 n2 = vec3(0.0, 0.0, 1.0);
          if (uQualityLevel >= 1) {
            vec2 uv2 = p * 0.115 + vec2(-t * 0.022, t * 0.031);
            n2 = texture2D(uNormalMap, uv2).rgb * 2.0 - 1.0;
          }
          float rippleStrength = 0.32 * clamp(uWaveAmp, 0.7, 1.8);
          vec3 waveN = normalize(vec3((n1.x + n2.x) * rippleStrength, 1.0, (n1.y + n2.y) * rippleStrength));

          float shallow = 0.0;
          float foam = 0.0;
          for (int i = 0; i < 10; i++) {
            vec4 s = uShores[i];
            if (s.w < 0.5) continue;
            float d = length(p - s.xy) - s.z;
            shallow = max(shallow, smoothstep(8.5, -0.5, d));
            if (d > -0.8 && d < 2.6) {
              float pulse = sin(d * 4.8 - t * 2.6) * 0.5 + 0.5;
              float band = smoothstep(2.4, 0.0, abs(d)) * (0.45 + 0.55 * pulse);
              foam = max(foam, band * 0.62);
            }
          }

          float radialDepth = smoothstep(10.0, 75.0, length(p));
          vec3 midCol = mix(uShallowCol, uDeepCol, 0.48);
          vec3 waterCol = mix(midCol, uDeepCol, radialDepth * 0.8);
          waterCol = mix(waterCol, uShallowCol, shallow * 0.72);

          if (uQualityLevel >= 2) {
            float cA = texture2D(uNormalMap, p * 0.13 + vec2(t * 0.03, -t * 0.02)).r;
            float cB = texture2D(uNormalMap, p * 0.17 - vec2(t * 0.024, t * 0.026)).g;
            float caustics = pow(clamp(cA * cB * 2.2, 0.0, 1.0), 3.0);
            waterCol += vec3(0.14, 0.25, 0.22) * caustics * (0.22 + shallow * 0.92);
          }

          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 L = normalize(uSunDir);
          vec3 H = normalize(L + V);
          float fresnel = pow(1.0 - max(dot(waveN, V), 0.0), 3.0);
          vec3 col = mix(waterCol, uSkyRefl, fresnel * (uQualityLevel >= 1 ? 0.54 : 0.32));

          float spec = pow(max(dot(waveN, H), 0.0), 86.0);
          float glint = smoothstep(0.42, 0.76, spec) * 0.75;
          col += uSunCol * (spec * 0.45 + glint);
          col += vec3(0.05, 0.10, 0.12) * smoothstep(0.04, 0.16, vWave);

          float edgeR = length(p);
          float boundHint = smoothstep(82.0, 84.5, edgeR) * smoothstep(87.0, 84.5, edgeR);
          foam = max(foam, boundHint * 0.24);
          col = mix(col, vec3(0.95, 0.99, 1.0), clamp(foam, 0.0, 0.78));

          float distCam = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * distCam * distCam);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.waterMesh = new THREE.Mesh(geo, this.waterMat);
    this.group.add(this.waterMesh);
  }

  private buildInteractiveZones(): void {
    const ringGeo = new THREE.RingGeometry(DOCK_ZONE_RADIUS - 0.52, DOCK_ZONE_RADIUS, 52);
    ringGeo.rotateX(-Math.PI / 2);
    this.dockRingMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.72, side: THREE.DoubleSide }),
    );
    this.dockRingMesh.position.set(DOCK_ZONE_CENTER.x, 0.15, DOCK_ZONE_CENTER.z);
    this.group.add(this.dockRingMesh);

    const delivGeo = new THREE.RingGeometry(4.6, 5.2, 48);
    delivGeo.rotateX(-Math.PI / 2);
    this.deliveryRingMesh = new THREE.Mesh(
      delivGeo,
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    this.deliveryRingMesh.visible = false;
    this.group.add(this.deliveryRingMesh);

    const ropeGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
    ropeGeo.rotateX(Math.PI / 2);
    this.mooringRopeLine = new THREE.Mesh(
      ropeGeo,
      new THREE.MeshStandardMaterial({ color: '#e2c282', roughness: 0.85 }),
    );
    this.mooringRopeLine.visible = false;
    this.group.add(this.mooringRopeLine);
  }

  public loadMap(id: MapId): void {
    // Cleanly dispose previous map geometry/materials to prevent memory leaks
    if (this.activeMapScene) {
      this.group.remove(this.activeMapScene.root);
      this.activeMapScene.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    }

    const built = this.mapMgr.buildMap(id);
    this.activeMapScene = built;
    this.group.add(built.root);
    this.circleColliders = built.circleColliders;
    this.boxColliders = built.boxColliders;
    this.bobbingProps = built.bobbingProps;
    this.mooringPostWorld.copy(built.mooringPostWorld);
    this.waterMat.uniforms.uShores.value = built.shoreUniforms;

    const info = this.mapMgr.getMapInfo(id);
    this.targetShallow.set(info.palette.waterShallow);
    this.targetDeep.set(info.palette.waterDeep);
    this.waterMat.uniforms.uShallowCol.value.copy(this.targetShallow);
    this.waterMat.uniforms.uDeepCol.value.copy(this.targetDeep);
  }

  public setWaterQuality(level: number): void {
    this.waterMat.uniforms.uQualityLevel.value = level;
  }

  public isPointBlocked(x: number, z: number, margin = 1.6): boolean {
    if (Math.hypot(x, z) > LAKE_PLAY_RADIUS - margin) return true;
    for (const c of this.circleColliders) {
      if (Math.hypot(x - c.x, z - c.z) < c.radius + margin) return true;
    }
    for (const b of this.boxColliders) {
      if (x > b.minX - margin && x < b.maxX + margin && z > b.minZ - margin && z < b.maxZ + margin) {
        return true;
      }
    }
    return false;
  }

  public resolveBoatCollision(pos: THREE.Vector3, boatRadius = 1.5): BoatCollisionResult {
    const SEP_EPS = 0.04;
    let hit = false;
    let sumNx = 0;
    let sumNz = 0;
    let maxPen = 0;

    for (let iter = 0; iter < 4; iter++) {
      let iterHit = false;
      const dist = Math.hypot(pos.x, pos.z);
      const maxR = LAKE_PLAY_RADIUS - boatRadius;
      if (dist > maxR && dist > 0.0001) {
        const pen = dist - maxR;
        const nx = -pos.x / dist;
        const nz = -pos.z / dist;
        const s = (maxR - SEP_EPS) / dist;
        pos.x *= s;
        pos.z *= s;
        sumNx += nx * pen;
        sumNz += nz * pen;
        if (pen > maxPen) maxPen = pen;
        hit = true;
        iterHit = true;
      }

      for (const c of this.circleColliders) {
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const d = Math.hypot(dx, dz);
        const minD = c.radius + boatRadius;
        if (d < minD) {
          const pen = minD - d;
          const nx = d > 0.0001 ? dx / d : 0;
          const nz = d > 0.0001 ? dz / d : -1;
          pos.x = c.x + nx * (minD + SEP_EPS);
          pos.z = c.z + nz * (minD + SEP_EPS);
          sumNx += nx * pen;
          sumNz += nz * pen;
          if (pen > maxPen) maxPen = pen;
          hit = true;
          iterHit = true;
        }
      }

      for (const b of this.boxColliders) {
        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const d2 = dx * dx + dz * dz;
        if (d2 < boatRadius * boatRadius) {
          const d = Math.sqrt(d2);
          let nx = 0;
          let nz = -1;
          let pen = boatRadius - d;
          if (d > 0.0001) {
            nx = dx / d;
            nz = dz / d;
            pos.x = closestX + nx * (boatRadius + SEP_EPS);
            pos.z = closestZ + nz * (boatRadius + SEP_EPS);
          } else {
            // Boat center inside box: push out along nearest face
            const dLeft = pos.x - b.minX;
            const dRight = b.maxX - pos.x;
            const dFront = pos.z - b.minZ;
            const dBack = b.maxZ - pos.z;
            const minFace = Math.min(dLeft, dRight, dFront, dBack);
            pen = boatRadius + minFace;
            if (minFace === dLeft) {
              nx = -1;
              nz = 0;
              pos.x = b.minX - (boatRadius + SEP_EPS);
            } else if (minFace === dRight) {
              nx = 1;
              nz = 0;
              pos.x = b.maxX + (boatRadius + SEP_EPS);
            } else if (minFace === dFront) {
              nx = 0;
              nz = -1;
              pos.z = b.minZ - (boatRadius + SEP_EPS);
            } else {
              nx = 0;
              nz = 1;
              pos.z = b.maxZ + (boatRadius + SEP_EPS);
            }
          }
          sumNx += nx * pen;
          sumNz += nz * pen;
          if (pen > maxPen) maxPen = pen;
          hit = true;
          iterHit = true;
        }
      }

      if (!iterHit) break;
    }

    if (!hit) {
      return { hit: false, normalX: 0, normalZ: 0, penetration: 0 };
    }

    let nLen = Math.hypot(sumNx, sumNz);
    let normalX = 0;
    let normalZ = -1;
    if (nLen > 0.0001) {
      normalX = sumNx / nLen;
      normalZ = sumNz / nLen;
    } else {
      nLen = Math.hypot(pos.x, pos.z);
      if (nLen > 0.0001) {
        normalX = -pos.x / nLen;
        normalZ = -pos.z / nLen;
      }
    }

    // Emergency de-wedge nudge if still overlapping after max iterations
    if (this.isPointBlocked(pos.x, pos.z, boatRadius * 0.92)) {
      pos.x += normalX * 0.25;
      pos.z += normalZ * 0.25;
    }

    return { hit: true, normalX, normalZ, penetration: maxPen };
  }

  public isInsideDockZone(pos: THREE.Vector3): boolean {
    return Math.hypot(pos.x - DOCK_ZONE_CENTER.x, pos.z - DOCK_ZONE_CENTER.z) <= DOCK_ZONE_RADIUS;
  }

  public update(
    elapsed: number,
    canDock: boolean,
    timeMgr: TimeOfDayManager,
    weatherMgr: WeatherManager,
    deliveryZone: { x: number; z: number } | null,
    boatBowWorld?: THREE.Vector3,
  ): void {
    const u = this.waterMat.uniforms;
    u.uTime.value = elapsed;
    u.uWaveAmp.value = weatherMgr.waveAmplitude;
    u.uSunDir.value.copy(timeMgr.sunDir);
    u.uSunCol.value.copy(timeMgr.sunColor);
    u.uSkyRefl.value.copy(timeMgr.horizon);
    u.uFogColor.value.copy(timeMgr.fogColor).lerp(weatherMgr.cloudTint, weatherMgr.rainIntensity * 0.32);
    u.uFogDensity.value = 0.0036 + weatherMgr.fogBoost;

    // Tint shallow/deep water slightly darker under night or storm clouds
    const nightDarken = timeMgr.targetTime === 'night' ? 0.45 : 1.0;
    u.uShallowCol.value.copy(this.targetShallow).multiplyScalar(nightDarken);
    u.uDeepCol.value.copy(this.targetDeep).multiplyScalar(nightDarken);

    const pulse = 1 + Math.sin(elapsed * 3.4) * 0.038;
    this.dockRingMesh.scale.set(pulse, 1, pulse);
    const ringMat = this.dockRingMesh.material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(canDock ? 0x4ade80 : 0xffe066);
    ringMat.opacity = canDock ? 0.88 : 0.44 + Math.sin(elapsed * 2.4) * 0.12;

    if (deliveryZone) {
      this.deliveryRingMesh.visible = true;
      this.deliveryRingMesh.position.set(deliveryZone.x, 0.18, deliveryZone.z);
      const dp = 1 + Math.sin(elapsed * 5) * 0.08;
      this.deliveryRingMesh.scale.set(dp, 1, dp);
    } else {
      this.deliveryRingMesh.visible = false;
    }

    if (this.activeMapScene) {
      this.activeMapScene.dockBeaconMat.emissiveIntensity =
        (canDock ? 2.2 : timeMgr.lanternIntensity) + Math.sin(elapsed * 2.5) * 0.22;
      this.activeMapScene.dockFlag.rotation.y =
        Math.sin(elapsed * (4.2 + weatherMgr.windVector.length())) * 0.26;
    }

    if (canDock && boatBowWorld) {
      const start = this.mooringPostWorld;
      const dist = start.distanceTo(boatBowWorld);
      this.mooringRopeLine.visible = dist > 0.5 && dist < 14;
      if (this.mooringRopeLine.visible) {
        this.mooringRopeLine.position.copy(start).lerp(boatBowWorld, 0.5);
        this.mooringRopeLine.scale.set(1, 1, dist);
        this.mooringRopeLine.lookAt(boatBowWorld);
      }
    } else {
      this.mooringRopeLine.visible = false;
    }

    for (let i = 0; i < this.bobbingProps.length; i++) {
      const prop = this.bobbingProps[i];
      const wh = getWaterHeight(prop.x, prop.z, elapsed, weatherMgr.waveAmplitude);
      prop.group.position.y = prop.baseY + wh * prop.amp;
      prop.group.rotation.z = Math.sin(elapsed * 1.4 + prop.phase) * prop.sway * weatherMgr.waveAmplitude;
    }
  }
}

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { MAP_CATALOG, MapId, TimeOfDay } from '../types/game';
import { QualityProfile } from './GraphicsQualityManager';
import { TimeOfDayManager } from './TimeOfDayManager';
import { WeatherManager } from './WeatherManager';
import { createTimeEnvironmentMaps, setTextureAnisotropy } from './materials/ProceduralTextures';

interface CloudClusterSpec {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  speed: number;
  phase: number;
}

const COLOR_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.14 },
    uContrast: { value: 1.04 },
    uSaturation: { value: 1.06 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 c = tex.rgb;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, uSaturation);
      c = (c - 0.5) * uContrast + 0.5;
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.75, 0.25, dot(d, d) * 1.45);
      c *= mix(1.0 - uVignette, 1.0, vig);
      gl_FragColor = vec4(max(c, 0.0), tex.a);
    }
  `,
};

export class GameScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly fillLight: THREE.DirectionalLight;
  public readonly webgpuAvailable =
    typeof navigator !== 'undefined' && 'gpu' in (navigator as unknown as { gpu?: unknown });

  private cloudInstMesh!: THREE.InstancedMesh;
  private cloudMat!: THREE.MeshStandardMaterial;
  private cloudClusters: CloudClusterSpec[] = [];
  private readonly cloudDummy = new THREE.Object3D();

  private skyMesh: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private starsMesh!: THREE.Points;
  private moonMesh!: THREE.Mesh;
  private sunShaftsGroup!: THREE.Group;
  private sunShaftMats: THREE.MeshBasicMaterial[] = [];

  private shadowTarget = new THREE.Object3D();
  private shadowFrustum = 36;
  private shadowMapSize = 1024;
  private sunShaftsEnabled = false;
  private postProcessingEnabled = false;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private timeEnvMaps: Record<TimeOfDay, THREE.Texture>;
  private activeEnvTime: TimeOfDay = 'daytime';
  private mapFogTint = new THREE.Color('#c7eeff');

  private static readonly PUFF_OFFSETS: readonly [number, number, number, number, number, number][] = [
    [0, 0, 0, 2.2, 1.15, 1.45],
    [-1.65, -0.15, 0.15, 1.45, 0.95, 1.2],
    [1.6, -0.1, -0.15, 1.5, 0.95, 1.25],
    [-0.7, 0.72, 0.1, 1.35, 1.05, 1.15],
    [0.82, 0.62, -0.08, 1.2, 0.92, 1.05],
  ];

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc7eeff, 0.0036);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.35, 480);
    this.camera.position.set(0, 11, 27);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.info.autoReset = false;
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.timeEnvMaps = createTimeEnvironmentMaps(this.renderer);
    this.scene.environment = this.timeEnvMaps.daytime;

    this.hemiLight = new THREE.HemisphereLight(0xc2ecff, 0x3b968a, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1ce, 2.25);
    this.sunLight.position.set(48, 66, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 210;
    this.setShadowFrustum(36);
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.shadowTarget);
    this.sunLight.target = this.shadowTarget;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xffdfb0, 0.42);
    this.fillLight.position.set(-48, 26, -38);
    this.scene.add(this.fillLight);

    this.skyMesh = this.buildSkyDome();
    this.scene.add(this.skyMesh);
    this.buildStarsAndMoon();
    this.buildInstancedClouds();
    this.buildSunShafts();
  }

  private setShadowFrustum(frustum: number): void {
    this.shadowFrustum = frustum;
    const cam = this.sunLight.shadow.camera;
    cam.left = -frustum;
    cam.right = frustum;
    cam.top = frustum;
    cam.bottom = -frustum;
    cam.updateProjectionMatrix();
  }

  public setMapAtmosphere(mapId: MapId): void {
    const info = MAP_CATALOG.find((m) => m.id === mapId);
    if (info) {
      this.mapFogTint.set(info.palette.sky);
    }
  }

  private buildSkyDome(): THREE.Mesh {
    const geo = new THREE.SphereGeometry(320, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.54, 0.72, 0.43).normalize() },
        uZenith: { value: new THREE.Color('#2e82e0') },
        uMidSky: { value: new THREE.Color('#70c6fc') },
        uHorizon: { value: new THREE.Color('#d6f2ff') },
        uSunCol: { value: new THREE.Color('#fff4d0') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uZenith;
        uniform vec3 uMidSky;
        uniform vec3 uHorizon;
        uniform vec3 uSunCol;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.24, h));
          col = mix(col, uZenith, smoothstep(0.24, 0.85, h));

          // Rayleigh + Mie atmospheric forward scattering glow near sun horizon
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunCol * (pow(sunDot, 4.0) * 0.12 + pow(sunDot, 16.0) * 0.34);
          col += uSunCol * smoothstep(0.9968, 0.9993, sunDot) * 0.92;

          // Subtle wispy high-altitude cirrus bands above horizon
          if (h > 0.08 && h < 0.72) {
            vec2 skyUv = dir.xz / (h + 0.24) * 1.45 + vec2(uTime * 0.008, uTime * 0.004);
            float c1 = valueNoise(skyUv);
            float c2 = valueNoise(skyUv * 2.3 + vec2(3.1, 1.7));
            float cirrus = smoothstep(0.56, 0.85, c1 * 0.65 + c2 * 0.35) * smoothstep(0.08, 0.28, h) * smoothstep(0.72, 0.4, h);
            col = mix(col, mix(uHorizon, uSunCol, 0.28), cirrus * 0.24);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    return new THREE.Mesh(geo, this.skyMat);
  }

  private buildStarsAndMoon(): void {
    const starCount = 260;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 285;
      positions[i * 3] = Math.cos(theta) * Math.sin(phi) * r;
      positions[i * 3 + 1] = Math.cos(phi) * r + 10;
      positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfff9db,
      size: 1.9,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    this.starsMesh = new THREE.Points(geo, mat);
    this.scene.add(this.starsMesh);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0, fog: false }),
    );
    this.scene.add(this.moonMesh);
  }

  /**
   * Renders 90 fluffy stylized clouds in 1 single InstancedMesh draw call!
   */
  private buildInstancedClouds(): void {
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: '#fffdf7',
      roughness: 0.95,
      metalness: 0,
      emissive: '#e8f5ff',
      emissiveIntensity: 0.14,
    });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    const totalPuffs = 18 * GameScene.PUFF_OFFSETS.length;
    this.cloudInstMesh = new THREE.InstancedMesh(puffGeo, this.cloudMat, totalPuffs);
    this.cloudInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cloudInstMesh.frustumCulled = false;

    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + 0.12;
      const dist = 76 + (i % 4) * 34;
      const y = 29 + (i % 5) * 4.8;
      this.cloudClusters.push({
        x: Math.cos(angle) * dist,
        y,
        z: Math.sin(angle) * dist,
        scale: 1.7 + (i % 3) * 0.55,
        rotY: angle + Math.PI * 0.35,
        speed: 0.52 + (i % 4) * 0.2,
        phase: i * 1.13,
      });
    }
    this.scene.add(this.cloudInstMesh);
  }

  private buildSunShafts(): void {
    this.sunShaftsGroup = new THREE.Group();
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(255, 245, 205, 0.32)');
    grad.addColorStop(0.55, 'rgba(255, 238, 185, 0.12)');
    grad.addColorStop(1, 'rgba(255, 238, 185, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
    const fadeMask = ctx.createLinearGradient(0, 0, 128, 0);
    fadeMask.addColorStop(0, 'rgba(0,0,0,0)');
    fadeMask.addColorStop(0.5, 'rgba(255,255,255,1)');
    fadeMask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fadeMask;
    ctx.fillRect(0, 0, 128, 256);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const planeGeo = new THREE.PlaneGeometry(24, 92);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      });
      this.sunShaftMats.push(mat);
      const beam = new THREE.Mesh(planeGeo, mat);
      beam.position.set((i - 1) * 26, 26, (i % 2 === 0 ? -1 : 1) * 14);
      beam.rotation.z = -0.35;
      beam.rotation.y = i * 0.45;
      this.sunShaftsGroup.add(beam);
    }
    this.sunShaftsGroup.visible = false;
    this.scene.add(this.sunShaftsGroup);
  }

  private ensureComposer(): void {
    if (this.composer) return;
    const size = this.renderer.getSize(new THREE.Vector2());
    const composer = new EffectComposer(this.renderer);
    composer.setPixelRatio(this.renderer.getPixelRatio());
    composer.setSize(size.x, size.y);

    const renderPass = new RenderPass(this.scene, this.camera);
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.22, 0.42, 0.88);
    const gradePass = new ShaderPass(COLOR_GRADE_SHADER);
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(gradePass);
    composer.addPass(outputPass);

    this.composer = composer;
    this.bloomPass = bloomPass;
  }

  public applyQualityProfile(profile: QualityProfile, targetPixelRatio: number): void {
    this.renderer.setPixelRatio(targetPixelRatio);
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    this.shadowMapSize = profile.shadowMapSize;
    this.sunShaftsEnabled = profile.sunShafts;
    this.postProcessingEnabled = profile.postProcessing;
    setTextureAnisotropy(profile.anisotropy);

    if (this.shadowFrustum !== profile.shadowFrustum) {
      this.setShadowFrustum(profile.shadowFrustum);
    }
    if (this.sunLight.shadow.mapSize.width !== profile.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }

    if (profile.postProcessing) {
      this.ensureComposer();
      if (this.composer) {
        this.composer.setPixelRatio(targetPixelRatio);
        const sz = this.renderer.getSize(new THREE.Vector2());
        this.composer.setSize(sz.x, sz.y);
      }
    }
  }

  public update(
    dt: number,
    elapsed: number,
    focusX: number,
    focusZ: number,
    timeMgr: TimeOfDayManager,
    weatherMgr: WeatherManager,
  ): void {
    // Sync HDR-style PMREM IBL environment map whenever time of day shifts
    if (this.activeEnvTime !== timeMgr.targetTime) {
      this.activeEnvTime = timeMgr.targetTime;
      this.scene.environment = this.timeEnvMaps[this.activeEnvTime];
    }

    // Texel-snapped directional shadow target eliminates shadow swimming as boat moves
    const texelWorld = (this.shadowFrustum * 2) / Math.max(256, this.shadowMapSize);
    const snapX = Math.round(focusX / texelWorld) * texelWorld;
    const snapZ = Math.round(focusZ / texelWorld) * texelWorld;
    this.shadowTarget.position.set(snapX, 0, snapZ);
    this.sunLight.position.set(
      snapX + timeMgr.sunDir.x * 92,
      timeMgr.sunDir.y * 92,
      snapZ + timeMgr.sunDir.z * 92,
    );
    this.sunLight.color.copy(timeMgr.sunColor);
    const stormDim = 1 - weatherMgr.rainIntensity * 0.28;
    this.sunLight.intensity = timeMgr.sunIntensity * stormDim + weatherMgr.lightningFlash * 2.2;

    this.hemiLight.color.copy(timeMgr.hemiSky);
    this.hemiLight.groundColor.copy(timeMgr.hemiGround);
    this.hemiLight.intensity = timeMgr.hemiIntensity + weatherMgr.lightningFlash * 0.6;

    this.renderer.toneMappingExposure = timeMgr.exposure + weatherMgr.lightningFlash * 0.16;

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color
      .copy(timeMgr.fogColor)
      .lerp(this.mapFogTint, 0.14)
      .lerp(weatherMgr.cloudTint, weatherMgr.rainIntensity * 0.34);
    fog.density = 0.0034 + weatherMgr.fogBoost;

    this.skyMat.uniforms.uTime.value = elapsed;
    this.skyMat.uniforms.uSunDir.value.copy(timeMgr.sunDir);
    this.skyMat.uniforms.uZenith.value.copy(timeMgr.zenith);
    this.skyMat.uniforms.uMidSky.value.copy(timeMgr.midSky);
    this.skyMat.uniforms.uHorizon.value.copy(timeMgr.horizon);
    this.skyMat.uniforms.uSunCol.value.copy(timeMgr.sunColor);
    this.skyMesh.position.set(focusX, 0, focusZ);

    const starMat = this.starsMesh.material as THREE.PointsMaterial;
    starMat.opacity = timeMgr.starAlpha * (1 - weatherMgr.rainIntensity * 0.75);
    this.starsMesh.position.set(focusX, 0, focusZ);

    const moonMat = this.moonMesh.material as THREE.MeshBasicMaterial;
    moonMat.opacity = timeMgr.starAlpha;
    this.moonMesh.visible = timeMgr.starAlpha > 0.03;
    this.moonMesh.position.set(focusX - 85, 135, focusZ - 145);

    // Sun shafts visible when enabled and sky is reasonably bright
    const shaftVisible =
      this.sunShaftsEnabled && timeMgr.starAlpha < 0.45 && weatherMgr.rainIntensity < 0.45;
    this.sunShaftsGroup.visible = shaftVisible;
    if (shaftVisible) {
      this.sunShaftsGroup.position.set(focusX + timeMgr.sunDir.x * 38, 0, focusZ + timeMgr.sunDir.z * 38);
      this.sunShaftsGroup.lookAt(focusX, 0, focusZ);
      const alpha = (1 - weatherMgr.rainIntensity * 1.5) * (1 - timeMgr.starAlpha * 1.8) * 0.2;
      for (const sm of this.sunShaftMats) {
        sm.color.copy(timeMgr.sunColor);
        sm.opacity = Math.max(0.02, alpha);
      }
    }

    // Update all 90 instanced cloud puffs in 1 single draw call
    this.cloudMat.color.copy(weatherMgr.cloudTint);
    const windSpeedBoost = 1 + weatherMgr.windVector.length() * 0.45;
    let idx = 0;
    for (let i = 0; i < this.cloudClusters.length; i++) {
      const c = this.cloudClusters[i];
      c.x += c.speed * windSpeedBoost * dt;
      if (c.x > 195) c.x = -195;
      const cy = c.y + Math.sin(elapsed * 0.42 + c.phase) * 0.45;
      const cosY = Math.cos(c.rotY);
      const sinY = Math.sin(c.rotY);

      for (let p = 0; p < GameScene.PUFF_OFFSETS.length; p++) {
        const [ox, oy, oz, sx, sy, sz] = GameScene.PUFF_OFFSETS[p];
        const rx = (ox * cosY + oz * sinY) * c.scale;
        const rz = (-ox * sinY + oz * cosY) * c.scale;
        this.cloudDummy.position.set(c.x + rx, cy + oy * c.scale, c.z + rz);
        this.cloudDummy.rotation.set(0, c.rotY, 0);
        this.cloudDummy.scale.set(sx * c.scale, sy * c.scale, sz * c.scale);
        this.cloudDummy.updateMatrix();
        this.cloudInstMesh.setMatrixAt(idx++, this.cloudDummy.matrix);
      }
    }
    this.cloudInstMesh.instanceMatrix.needsUpdate = true;
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(w, h);
    }
  }

  public render(): void {
    this.renderer.info.reset();
    if (this.postProcessingEnabled && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}

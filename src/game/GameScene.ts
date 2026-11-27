import * as THREE from 'three';
import { QualityProfile } from './GraphicsQualityManager';
import { TimeOfDayManager } from './TimeOfDayManager';
import { WeatherManager } from './WeatherManager';

interface CloudItem {
  group: THREE.Group;
  speed: number;
  baseY: number;
  phase: number;
}

export class GameScene {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly fillLight: THREE.DirectionalLight;

  private clouds: CloudItem[] = [];
  private cloudMat!: THREE.MeshStandardMaterial;
  private skyMesh: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private starsMesh!: THREE.Points;
  private moonMesh!: THREE.Mesh;
  private shadowTarget = new THREE.Object3D();

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc7eeff, 0.0038);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.3, 460);
    this.camera.position.set(0, 11, 27);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.hemiLight = new THREE.HemisphereLight(0xc2ecff, 0x3b968a, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1ce, 2.25);
    this.sunLight.position.set(48, 66, 38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 190;
    const frustum = 36;
    this.sunLight.shadow.camera.left = -frustum;
    this.sunLight.shadow.camera.right = frustum;
    this.sunLight.shadow.camera.top = frustum;
    this.sunLight.shadow.camera.bottom = -frustum;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.shadowTarget);
    this.sunLight.target = this.shadowTarget;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xffdfb0, 0.4);
    this.fillLight.position.set(-48, 26, -38);
    this.scene.add(this.fillLight);

    this.skyMesh = this.buildSkyDome();
    this.scene.add(this.skyMesh);
    this.buildStarsAndMoon();
    this.buildSoftClouds();
  }

  private buildSkyDome(): THREE.Mesh {
    const geo = new THREE.SphereGeometry(310, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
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
        uniform vec3 uSunDir;
        uniform vec3 uZenith;
        uniform vec3 uMidSky;
        uniform vec3 uHorizon;
        uniform vec3 uSunCol;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.25, h));
          col = mix(col, uZenith, smoothstep(0.25, 0.85, h));

          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunCol * pow(sunDot, 12.0) * 0.3;
          col += uSunCol * smoothstep(0.9965, 0.9992, sunDot) * 0.85;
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
      const r = 275;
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

  private buildSoftClouds(): void {
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: '#fffdf7',
      roughness: 0.95,
      metalness: 0,
      emissive: '#e8f5ff',
      emissiveIntensity: 0.14,
    });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);

    for (let i = 0; i < 18; i++) {
      const group = new THREE.Group();
      const angle = (i / 18) * Math.PI * 2 + 0.12;
      const dist = 70 + (i % 4) * 32;
      const baseY = 27 + (i % 5) * 4.8;
      group.position.set(Math.cos(angle) * dist, baseY, Math.sin(angle) * dist);
      const scale = 1.65 + (i % 3) * 0.55;
      group.scale.setScalar(scale);

      for (const [px, py, pz, sx, sy, sz] of [
        [0, 0, 0, 2.2, 1.15, 1.45],
        [-1.65, -0.15, 0.15, 1.45, 0.95, 1.2],
        [1.6, -0.1, -0.15, 1.5, 0.95, 1.25],
        [-0.7, 0.72, 0.1, 1.35, 1.05, 1.15],
        [0.82, 0.62, -0.08, 1.2, 0.92, 1.05],
      ]) {
        const m = new THREE.Mesh(puffGeo, this.cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(sx, sy, sz);
        group.add(m);
      }

      group.rotation.y = angle + Math.PI * 0.35;
      this.scene.add(group);
      this.clouds.push({
        group,
        speed: 0.52 + (i % 4) * 0.2,
        baseY,
        phase: i * 1.13,
      });
    }
  }

  public applyQualityProfile(profile: QualityProfile, targetPixelRatio: number): void {
    this.renderer.setPixelRatio(targetPixelRatio);
    this.renderer.shadowMap.enabled = profile.shadowsEnabled;
    if (this.sunLight.shadow.mapSize.width !== profile.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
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
    this.shadowTarget.position.set(focusX, 0, focusZ);
    this.sunLight.position.set(
      focusX + timeMgr.sunDir.x * 90,
      timeMgr.sunDir.y * 90,
      focusZ + timeMgr.sunDir.z * 90,
    );
    this.sunLight.color.copy(timeMgr.sunColor);
    const stormDim = 1 - weatherMgr.rainIntensity * 0.28;
    this.sunLight.intensity = timeMgr.sunIntensity * stormDim + weatherMgr.lightningFlash * 2.2;

    this.hemiLight.color.copy(timeMgr.hemiSky);
    this.hemiLight.groundColor.copy(timeMgr.hemiGround);
    this.hemiLight.intensity = timeMgr.hemiIntensity + weatherMgr.lightningFlash * 0.6;

    this.renderer.toneMappingExposure = timeMgr.exposure + weatherMgr.lightningFlash * 0.16;

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(timeMgr.fogColor).lerp(weatherMgr.cloudTint, weatherMgr.rainIntensity * 0.32);
    fog.density = 0.0036 + weatherMgr.fogBoost;

    this.skyMat.uniforms.uSunDir.value.copy(timeMgr.sunDir);
    this.skyMat.uniforms.uZenith.value.copy(timeMgr.zenith);
    this.skyMat.uniforms.uMidSky.value.copy(timeMgr.midSky);
    this.skyMat.uniforms.uHorizon.value.copy(timeMgr.horizon);
    this.skyMat.uniforms.uSunCol.value.copy(timeMgr.sunColor);
    this.skyMesh.position.set(focusX, 0, focusZ);

    // Night stars & moon visibility
    const starMat = this.starsMesh.material as THREE.PointsMaterial;
    starMat.opacity = timeMgr.starAlpha * (1 - weatherMgr.rainIntensity * 0.75);
    this.starsMesh.position.set(focusX, 0, focusZ);

    const moonMat = this.moonMesh.material as THREE.MeshBasicMaterial;
    moonMat.opacity = timeMgr.starAlpha;
    this.moonMesh.visible = timeMgr.starAlpha > 0.03;
    this.moonMesh.position.set(focusX - 85, 135, focusZ - 145);

    // Cloud tint + wind drift
    this.cloudMat.color.copy(weatherMgr.cloudTint);
    const windSpeedBoost = 1 + weatherMgr.windVector.length() * 0.45;
    for (const c of this.clouds) {
      c.group.position.x += c.speed * windSpeedBoost * dt;
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.42 + c.phase) * 0.45;
      if (c.group.position.x > 180) c.group.position.x = -180;
    }
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement) {
      this.renderer.domElement.parentElement.removeChild(this.renderer.domElement);
    }
  }
}

import * as THREE from 'three';
import { BoatId, FLAG_CATALOG, FlagId, NetId, TRAIL_CATALOG, TrailId } from '../types/game';
import { BoatManager } from './BoatManager';
import { NetManager } from './NetManager';

/**
 * Interactive 3D Studio Turntable renderer for the Boat Garage & Net Workshop.
 * Allows smooth mouse/touch 360-degree drag rotation & live PBR inspection.
 */
export class GarageManager {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly turntable = new THREE.Group();
  private readonly boatMgr = new BoatManager();
  private readonly netMgr = new NetManager();

  private yaw = 0.65;
  private pitch = 0.22;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private rafId = 0;
  private disposed = false;

  constructor(private readonly container: HTMLElement) {
    const w = Math.max(240, container.clientWidth);
    const h = Math.max(180, container.clientHeight);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
    this.camera.position.set(0, 2.8, 6.2);
    this.camera.lookAt(0, 0.5, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // Warm 3-point Boatyard Studio Lighting
    this.scene.add(new THREE.HemisphereLight(0xbbe9ff, 0x3b7a8a, 1.15));
    const key = new THREE.DirectionalLight(0xfff1cf, 2.2);
    key.position.set(5, 8, 6);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    rim.position.set(-6, 4, -5);
    this.scene.add(rim);

    // Stylized Circular Wooden Turntable Plinth + Aqua Water Rim
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.8, 0.24, 32),
      new THREE.MeshStandardMaterial({ color: '#1b6f9e', roughness: 0.35 }),
    );
    plinth.position.y = -0.35;
    this.scene.add(plinth);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.62, 0.08, 8, 36),
      new THREE.MeshStandardMaterial({ color: '#fde047', roughness: 0.35 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.23;
    this.scene.add(ring);

    this.scene.add(this.turntable);

    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);

    this.rafId = requestAnimationFrame(this.loop);
  }

  private onDown = (e: PointerEvent): void => {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.yaw += dx * 0.012;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.008, -0.25, 0.68);
  };

  private onUp = (): void => {
    this.dragging = false;
  };

  public showBoat(id: BoatId): void {
    this.turntable.clear();
    const parts = this.boatMgr.buildBoatRig(id);
    const scale = id === 'collector' ? 0.64 : id === 'catamaran' ? 0.72 : 0.86;
    parts.root.scale.setScalar(scale);
    parts.root.position.y = -0.15;
    this.turntable.add(parts.root);
    this.camera.position.set(0, 2.7, 6.4);
    this.camera.lookAt(0, 0.45, 0);
  }

  public showNet(id: NetId): void {
    this.turntable.clear();
    const parts = this.netMgr.buildNetRig(id);
    parts.root.position.set(0, 0.35, 1.35);
    parts.root.rotation.set(0.2, 0.25, 0);
    const scale = id === 'long_reach' ? 0.85 : 1.05;
    parts.root.scale.setScalar(scale);
    this.turntable.add(parts.root);
    this.camera.position.set(0, 1.65, 4.3);
    this.camera.lookAt(0, 0.2, 0);
  }

  public showCosmeticBoat(boatId: BoatId, trailId: TrailId, flagId: FlagId): void {
    this.turntable.clear();
    const parts = this.boatMgr.buildBoatRig(boatId);
    parts.root.scale.setScalar(0.82);
    parts.root.position.y = -0.1;

    if (flagId !== 'none') {
      const fInfo = FLAG_CATALOG.find((f) => f.id === flagId);
      if (fInfo) {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 1.35, 6),
          new THREE.MeshStandardMaterial({ color: '#5c3317', roughness: 0.7 }),
        );
        pole.position.set(-0.45, 1.0, 1.45);
        const cloth = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.36, 0.62),
          new THREE.MeshStandardMaterial({ color: fInfo.color, roughness: 0.4 }),
        );
        cloth.position.set(-0.45, 1.48, 1.78);
        parts.root.add(pole, cloth);
      }
    }

    if (trailId !== 'none') {
      const tInfo = TRAIL_CATALOG.find((t) => t.id === trailId);
      if (tInfo) {
        const mat = new THREE.MeshStandardMaterial({ color: tInfo.color, emissive: tInfo.color, emissiveIntensity: 0.45 });
        for (let i = 0; i < 6; i++) {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11 - i * 0.012, 8, 6), mat);
          orb.position.set((i % 2 === 0 ? -0.32 : 0.32), 0.06, 1.9 + i * 0.32);
          parts.root.add(orb);
        }
      }
    }

    this.turntable.add(parts.root);
    this.camera.position.set(0, 2.5, 6.2);
    this.camera.lookAt(0, 0.4, 0);
  }

  public resize(): void {
    const w = Math.max(240, this.container.clientWidth);
    const h = Math.max(180, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (!this.dragging) {
      this.yaw += 0.0075;
    }
    this.turntable.rotation.y = this.yaw;
    this.turntable.rotation.x = this.pitch;
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }
}

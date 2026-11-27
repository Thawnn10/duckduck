import * as THREE from 'three';
import { CameraViewMode } from '../types/game';

export class CameraController {
  private currentPos = new THREE.Vector3(0, 12, 28);
  private currentLook = new THREE.Vector3(0, 1, 14);
  private desiredPos = new THREE.Vector3();
  private desiredLook = new THREE.Vector3();
  private shakeIntensity = 0;

  public addMicroShake(amount: number): void {
    this.shakeIntensity = Math.min(0.65, this.shakeIntensity + amount);
  }

  public snapToGameplay(boatPos: THREE.Vector3, boatYaw: number, dist = 11.4, height = 8.9): void {
    const fwdX = -Math.sin(boatYaw);
    const fwdZ = -Math.cos(boatYaw);
    this.currentPos.set(boatPos.x - fwdX * dist, height, boatPos.z - fwdZ * dist);
    this.currentLook.set(boatPos.x + fwdX * 4.5, 1.0, boatPos.z + fwdZ * 4.5);
  }

  public update(
    dt: number,
    elapsed: number,
    camera: THREE.PerspectiveCamera,
    boatPos: THREE.Vector3,
    boatYaw: number,
    isMenu: boolean,
    canDock: boolean,
    stability: number,
    shakeEnabled: boolean,
    viewMode: CameraViewMode = 'standard',
    boatDist = 11.4,
    boatHeight = 8.9,
  ): void {
    if (isMenu) {
      const orbit = Math.sin(elapsed * 0.22) * 0.35 + 0.55;
      this.desiredPos.set(
        boatPos.x + Math.sin(orbit) * 11.4,
        6.5 + Math.sin(elapsed * 0.45) * 0.35,
        boatPos.z + Math.cos(orbit) * 11.0,
      );
      this.desiredLook.set(boatPos.x + 0.5, 1.35, boatPos.z - 4.2);
    } else {
      const fwdX = -Math.sin(boatYaw);
      const fwdZ = -Math.cos(boatYaw);

      const viewMultDist = viewMode === 'tactical' ? 1.25 : viewMode === 'cinematic' ? 0.85 : 1.0;
      const viewMultH = viewMode === 'tactical' ? 1.48 : viewMode === 'cinematic' ? 0.72 : 1.0;
      const tensionZoom = stability < 35 ? 1.3 : 0;

      const backDist = (canDock ? boatDist + 1.2 : boatDist) * viewMultDist - tensionZoom;
      const height = (canDock ? boatHeight + 0.9 : boatHeight) * viewMultH - tensionZoom * 0.6;

      this.desiredPos.set(
        boatPos.x - fwdX * backDist,
        Math.max(3.2, boatPos.y + height),
        boatPos.z - fwdZ * backDist,
      );

      if (canDock) {
        this.desiredLook.set(
          THREE.MathUtils.lerp(boatPos.x + fwdX * 4.2, 0, 0.35),
          1.1,
          THREE.MathUtils.lerp(boatPos.z + fwdZ * 4.2, 22, 0.35),
        );
      } else {
        this.desiredLook.set(
          boatPos.x + fwdX * (viewMode === 'tactical' ? 3.5 : 4.8),
          1.05,
          boatPos.z + fwdZ * (viewMode === 'tactical' ? 3.5 : 4.8),
        );
      }
    }

    const posAlpha = 1 - Math.exp(-5.4 * dt);
    const lookAlpha = 1 - Math.exp(-7.2 * dt);

    this.currentPos.lerp(this.desiredPos, posAlpha);
    this.currentLook.lerp(this.desiredLook, lookAlpha);
    this.currentPos.y = Math.max(3.1, this.currentPos.y);

    camera.position.copy(this.currentPos);

    if (this.shakeIntensity > 0.002) {
      if (shakeEnabled) {
        camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
        camera.position.y += (Math.random() - 0.5) * this.shakeIntensity * 0.7;
      }
      this.shakeIntensity *= Math.exp(-12 * dt);
    } else {
      this.shakeIntensity = 0;
    }

    camera.lookAt(this.currentLook);
  }
}

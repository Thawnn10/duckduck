import * as THREE from 'three';

export class GateGuideSystem {
  public readonly group = new THREE.Group();
  private readonly guideArrow = new THREE.Group();
  private readonly arrowMat: THREE.MeshStandardMaterial;
  private readonly gateBeaconGroup = new THREE.Group();
  private readonly beaconBeamMat: THREE.MeshBasicMaterial;
  private readonly beaconChevron: THREE.Mesh;

  constructor() {
    this.arrowMat = new THREE.MeshStandardMaterial({
      color: '#4ade80',
      emissive: '#22c55e',
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.9), this.arrowMat);
    shaft.position.z = 0.25;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.72, 4), this.arrowMat);
    head.rotation.x = -Math.PI / 2;
    head.rotation.z = Math.PI / 4;
    head.position.z = -0.46;
    this.guideArrow.add(shaft, head);
    this.guideArrow.visible = false;
    this.group.add(this.guideArrow);

    this.beaconBeamMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 22, 16, 1, true), this.beaconBeamMat);
    beam.position.y = 11;

    this.beaconChevron = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#4ade80', emissiveIntensity: 1.2 }),
    );
    this.beaconChevron.position.y = 10.2;
    this.gateBeaconGroup.add(beam, this.beaconChevron);
    this.gateBeaconGroup.visible = false;
    this.group.add(this.gateBeaconGroup);
  }

  public update(
    elapsed: number,
    boatPos: THREE.Vector3,
    target: { x: number; z: number; isGate: boolean } | null,
    gatePos: { x: number; z: number; unlocked: boolean } | null,
    reduceMotion = false,
  ): void {
    if (gatePos && gatePos.unlocked) {
      this.gateBeaconGroup.visible = true;
      this.gateBeaconGroup.position.set(gatePos.x, 0, gatePos.z);
      this.beaconChevron.position.y = 10.2 + (reduceMotion ? 0 : Math.sin(elapsed * 3.4) * 0.6);
      this.beaconChevron.rotation.y = reduceMotion ? 0 : elapsed * 1.6;
    } else {
      this.gateBeaconGroup.visible = false;
    }

    if (!target) {
      this.guideArrow.visible = false;
      return;
    }

    const dx = target.x - boatPos.x;
    const dz = target.z - boatPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 6.5) {
      this.guideArrow.visible = false;
      return;
    }

    this.guideArrow.visible = true;
    const dirYaw = Math.atan2(-dx, -dz);
    const orbitDist = 3.5;
    const hover = reduceMotion ? 1.85 : 1.85 + Math.sin(elapsed * 4.2) * 0.14;
    this.guideArrow.position.set(
      boatPos.x - Math.sin(dirYaw) * orbitDist,
      hover,
      boatPos.z - Math.cos(dirYaw) * orbitDist,
    );
    this.guideArrow.rotation.y = dirYaw;
    this.arrowMat.color.set(target.isGate ? '#4ade80' : '#38bdf8');
    this.arrowMat.emissive.set(target.isGate ? '#22c55e' : '#0284c7');
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
  }
}

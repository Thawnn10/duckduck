import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Polyfill FileReader for Node.js so GLTFExporter can serialize binary .glb files
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class NodeFileReader {
    result = null;
    onloadend = null;
    onload = null;
    onerror = null;
    async readAsArrayBuffer(blob) {
      try {
        const ab = await blob.arrayBuffer();
        this.result = ab;
        if (this.onload) this.onload({ target: this });
        if (this.onloadend) this.onloadend({ target: this });
      } catch (err) {
        if (this.onerror) this.onerror(err);
      }
    }
    async readAsDataURL(blob) {
      const ab = await blob.arrayBuffer();
      const b64 = Buffer.from(ab).toString('base64');
      this.result = `data:${blob.type || 'application/octet-stream'};base64,${b64}`;
      if (this.onload) this.onload({ target: this });
      if (this.onloadend) this.onloadend({ target: this });
    }
  };
}

const BOAT_SPECS = [
  { id: 'classic', title: 'Classic Wooden Boat', cap: 8, hullColor: '#9c5a2d', plankColor: '#bf7942', trimColor: '#6b3917', accentColor: '#ff6b4a', len: 4.2, beam: 2.24, hasCanopy: false, isCat: false },
  { id: 'fishing', title: 'Wide Fishing Boat', cap: 15, hullColor: '#7f4d28', plankColor: '#b97b45', trimColor: '#4c2c15', accentColor: '#38bdf8', len: 4.9, beam: 2.92, hasCanopy: false, isCat: false },
  { id: 'reinforced', title: 'Reinforced Workboat', cap: 22, hullColor: '#64462c', plankColor: '#996c44', trimColor: '#3b2818', accentColor: '#f59e0b', len: 5.45, beam: 3.24, hasCanopy: false, isCat: false },
  { id: 'catamaran', title: 'Twin-Hull Catamaran', cap: 30, hullColor: '#1b9aaa', plankColor: '#d99e5b', trimColor: '#0e5866', accentColor: '#ffe066', len: 5.6, beam: 3.6, hasCanopy: false, isCat: true },
  { id: 'collector', title: 'Duck Collector Barge', cap: 40, hullColor: '#b97627', plankColor: '#eab34e', trimColor: '#6d3e0d', accentColor: '#ef4444', len: 6.2, beam: 4.04, hasCanopy: true, isCat: false },
];

const NET_SPECS = [
  { id: 'basic', title: 'Basic Net', handle: '#c88b4e', hoop: '#b9773a', mesh: '#f7f3e6', poleLen: 1.95, hoopR: 0.56, bagDepth: 0.72, isDouble: false },
  { id: 'wide', title: 'Wide Net', handle: '#8d5524', hoop: '#38bdf8', mesh: '#e0f7ff', poleLen: 2.05, hoopR: 0.82, bagDepth: 0.85, isDouble: false },
  { id: 'deep_basket', title: 'Deep Basket Net', handle: '#6d3f1d', hoop: '#ea580c', mesh: '#ffedd5', poleLen: 2.05, hoopR: 0.74, bagDepth: 1.28, isDouble: false },
  { id: 'long_reach', title: 'Long Reach Net', handle: '#d4a373', hoop: '#22c55e', mesh: '#ecfdf5', poleLen: 2.95, hoopR: 0.64, bagDepth: 0.88, isDouble: false },
  { id: 'double_hoop', title: 'Double Hoop Net', handle: '#4b5563', hoop: '#a855f7', mesh: '#f3e8ff', poleLen: 2.15, hoopR: 0.56, bagDepth: 0.82, isDouble: true },
  { id: 'golden', title: 'Golden Net', handle: '#a16207', hoop: '#ffd43b', mesh: '#fffbeb', poleLen: 2.35, hoopR: 0.76, bagDepth: 0.96, isDouble: false },
];

// Dynamically compile/import TS? Instead, construct matching geometries directly via shared Three.js builder logic
// Import from compiled-free pure JS mirror or read TS? Node 22 supports importing JS directly; let's build the exact same 3D parts cleanly here so zero TS transpiler is required!

function buildBoatGroup(spec) {
  const root = new THREE.Group();
  root.name = `boat_${spec.id}`;
  const hullMat = new THREE.MeshStandardMaterial({ color: spec.hullColor, roughness: 0.7, side: THREE.DoubleSide });
  const plankMat = new THREE.MeshStandardMaterial({ color: spec.plankColor, roughness: 0.68 });
  const trimMat = new THREE.MeshStandardMaterial({ color: spec.trimColor, roughness: 0.62 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, roughness: 0.4 });
  const brassMat = new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.28, metalness: 0.82 });

  const halfL = spec.len / 2;
  const halfB = spec.beam / 2;

  if (spec.isCat) {
    for (const sx of [-1, 1]) {
      const pontoon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, spec.len, 12), hullMat);
      pontoon.rotation.x = Math.PI / 2;
      pontoon.position.set(sx * (halfB * 0.78), 0.36, 0);
      root.add(pontoon);
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.92, 0.16, spec.len * 0.78), plankMat);
    deck.position.set(0, 0.68, 0);
    root.add(deck);
  } else {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.9, 0.78, spec.len * 0.85), hullMat);
    hull.position.set(0, 0.42, 0.1);
    root.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(halfB * 0.85, spec.len * 0.36, 8), trimMat);
    bow.rotation.x = -Math.PI / 2;
    bow.position.set(0, 0.56, -halfL * 0.85);
    root.add(bow);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.94, 0.1, spec.len * 0.82), accentMat);
    stripe.position.set(0, 0.62, 0.1);
    root.add(stripe);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.75, 0.08, spec.len * 0.74), plankMat);
    floor.position.set(0, 0.28, 0.1);
    root.add(floor);
  }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.78, 0.1, 0.52), plankMat);
  bench.position.set(0, 0.68, 0.55);
  root.add(bench);

  if (spec.hasCanopy) {
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(spec.beam * 0.76, 0.12, 2.4), accentMat);
    canopy.position.set(0, 2.75, 0.9);
    root.add(canopy);
    const fig = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), brassMat);
    fig.position.set(0, 1.75, -halfL);
    root.add(fig);
  }
  return root;
}

function buildNetGroup(spec) {
  const root = new THREE.Group();
  root.name = `net_${spec.id}`;
  const handleMat = new THREE.MeshStandardMaterial({ color: spec.handle, roughness: 0.56 });
  const hoopMat = new THREE.MeshStandardMaterial({ color: spec.hoop, roughness: 0.35, metalness: spec.id === 'golden' ? 0.75 : 0.2 });
  const bagMat = new THREE.MeshStandardMaterial({ color: spec.mesh, wireframe: true });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, spec.poleLen, 10), handleMat);
  pole.rotation.x = Math.PI / 2;
  pole.position.set(0, 0, -spec.poleLen * 0.42);
  root.add(pole);

  const zHoop = -spec.poleLen * 0.9 - spec.hoopR * 1.15;
  const addHoop = (ox) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(spec.hoopR, 0.048, 10, 26), hoopMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(ox, 0, zHoop);
    root.add(hoop);
    const bag = new THREE.Mesh(new THREE.ConeGeometry(spec.hoopR * 0.95, spec.bagDepth, 16, 4, true), bagMat);
    bag.rotation.x = Math.PI;
    bag.position.set(ox, -spec.bagDepth * 0.5, zHoop);
    root.add(bag);
  };
  if (spec.isDouble) {
    addHoop(-0.54);
    addHoop(0.54);
  } else {
    addHoop(0);
  }
  return root;
}

function writeBoatConceptSVG(spec, outPath) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 520" width="800" height="520">
  <rect width="800" height="520" fill="#eef6ff" rx="18"/>
  <text x="400" y="38" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="22" fill="#1e3a5f">CONCEPT SHEET — ${spec.title.toUpperCase()} (Capacity: ${spec.cap} Ducks)</text>
  <!-- Top View -->
  <g transform="translate(130, 175)">
    <text x="0" y="-95" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#475569">TOP VIEW</text>
    ${spec.isCat
      ? `<rect x="-65" y="-75" width="32" height="150" rx="16" fill="${spec.hullColor}" stroke="#332010" stroke-width="3"/>
         <rect x="33" y="-75" width="32" height="150" rx="16" fill="${spec.hullColor}" stroke="#332010" stroke-width="3"/>
         <rect x="-50" y="-50" width="100" height="105" rx="8" fill="${spec.plankColor}" stroke="#332010" stroke-width="3"/>`
      : `<path d="M0 -85 Q58 -35 48 75 L-48 75 Q-58 -35 0 -85 Z" fill="${spec.hullColor}" stroke="#332010" stroke-width="3"/>
         <path d="M0 -72 Q42 -30 35 64 L-35 64 Q-42 -30 0 -72 Z" fill="${spec.plankColor}" stroke="#332010" stroke-width="2"/>`}
    <rect x="-36" y="18" width="72" height="16" rx="4" fill="${spec.trimColor}"/>
  </g>
  <!-- Side View -->
  <g transform="translate(410, 175)">
    <text x="0" y="-95" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#475569">SIDE VIEW</text>
    <path d="M-110 -12 Q0 2 115 -28 L95 28 L-95 28 Z" fill="${spec.hullColor}" stroke="#332010" stroke-width="3"/>
    <path d="M-104 -4 Q0 8 108 -18" stroke="${spec.accentColor}" stroke-width="6" fill="none"/>
    ${spec.hasCanopy ? `<rect x="-70" y="-65" width="90" height="12" rx="4" fill="${spec.accentColor}" stroke="#332010" stroke-width="2"/>` : ''}
  </g>
  <!-- Front & Back Views -->
  <g transform="translate(650, 130)">
    <text x="0" y="-50" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#475569">FRONT / BACK</text>
    <path d="M-55 -10 L55 -10 L38 30 L-38 30 Z" fill="${spec.hullColor}" stroke="#332010" stroke-width="3"/>
    <rect x="-58" y="-16" width="116" height="8" rx="4" fill="${spec.trimColor}"/>
  </g>
  <!-- 3/4 View -->
  <g transform="translate(400, 390)">
    <text x="0" y="-85" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="14" fill="#1e3a5f">3/4 PERSPECTIVE VIEW</text>
    <ellipse cx="0" cy="48" rx="145" ry="26" fill="#bae6fd" opacity="0.7"/>
    <path d="M-115 -18 L20 -55 L125 -8 L105 34 L-20 55 L-115 20 Z" fill="${spec.hullColor}" stroke="#332010" stroke-width="3"/>
    <path d="M-95 -12 L18 -42 L102 -6 L-12 28 Z" fill="${spec.plankColor}" stroke="#332010" stroke-width="2"/>
  </g>
</svg>`;
  fs.writeFileSync(outPath, svg, 'utf8');
}

function writeNetConceptSVG(spec, outPath) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" width="640" height="360">
  <rect width="640" height="360" fill="#eef6ff" rx="18"/>
  <text x="320" y="36" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="20" fill="#1e3a5f">CONCEPT SHEET — ${spec.title.toUpperCase()}</text>
  <g transform="translate(170, 195)">
    <text x="0" y="-120" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#475569">TOP / 3/4 VIEW</text>
    <line x1="-110" y1="65" x2="25" y2="-20" stroke="${spec.handle}" stroke-width="14" stroke-linecap="round"/>
    ${spec.isDouble
      ? `<ellipse cx="45" cy="-58" rx="44" ry="32" fill="${spec.mesh}" fill-opacity="0.55" stroke="${spec.hoop}" stroke-width="8"/>
         <ellipse cx="95" cy="-16" rx="44" ry="32" fill="${spec.mesh}" fill-opacity="0.55" stroke="${spec.hoop}" stroke-width="8"/>`
      : `<ellipse cx="68" cy="-42" rx="${Math.round(spec.hoopR * 72)}" ry="${Math.round(spec.hoopR * 52)}" fill="${spec.mesh}" fill-opacity="0.55" stroke="${spec.hoop}" stroke-width="9"/>`}
  </g>
  <g transform="translate(465, 185)">
    <text x="0" y="-110" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#475569">SIDE PROFILE (BAG DEPTH)</text>
    <line x1="-110" y1="0" x2="20" y2="0" stroke="${spec.handle}" stroke-width="12" stroke-linecap="round"/>
    <path d="M20 0 L110 0 L82 ${Math.round(spec.bagDepth * 78)} L48 ${Math.round(spec.bagDepth * 78)} Z" fill="${spec.mesh}" fill-opacity="0.7" stroke="${spec.hoop}" stroke-width="6" stroke-linejoin="round"/>
  </g>
</svg>`;
  fs.writeFileSync(outPath, svg, 'utf8');
}

const exporter = new GLTFExporter();

function optimizeGroupForGLB(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  for (const child of [...root.children]) {
    if (!(child instanceof THREE.Mesh)) continue;
    const key = child.material.uuid;
    const g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    g.applyMatrix4(child.matrix);
    if (!buckets.has(key)) buckets.set(key, { mat: child.material, geos: [] });
    buckets.get(key).geos.push(g);
    child.removeFromParent();
    child.geometry.dispose();
  }
  for (const b of buckets.values()) {
    const merged = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos, false);
    const welded = mergeVertices(merged, 1e-4);
    const mesh = new THREE.Mesh(welded, b.mat);
    root.add(mesh);
  }
  return root;
}

function exportGLB(object3d, outPath) {
  optimizeGroupForGLB(object3d);
  return new Promise((resolve, reject) => {
    exporter.parse(
      object3d,
      (res) => {
        const buf = Buffer.from(res);
        fs.writeFileSync(outPath, buf);
        resolve(buf.length);
      },
      (err) => reject(err),
      { binary: true },
    );
  });
}

async function main() {
  const boatsDir = path.resolve('public/assets/models/boats');
  const netsDir = path.resolve('public/assets/models/nets');
  const cBoatsDir = path.resolve('public/assets/concepts/boats');
  const cNetsDir = path.resolve('public/assets/concepts/nets');
  for (const d of [boatsDir, netsDir, cBoatsDir, cNetsDir]) fs.mkdirSync(d, { recursive: true });

  for (const spec of BOAT_SPECS) {
    const group = buildBoatGroup(spec);
    const glbPath = path.join(boatsDir, `boat_${spec.id}.glb`);
    const bytes = await exportGLB(group, glbPath);
    writeBoatConceptSVG(spec, path.join(cBoatsDir, `boat_${spec.id}_concept.svg`));
    console.log(`Exported ${glbPath} (${bytes} bytes)`);
  }

  for (const spec of NET_SPECS) {
    const group = buildNetGroup(spec);
    const glbPath = path.join(netsDir, `net_${spec.id}.glb`);
    const bytes = await exportGLB(group, glbPath);
    writeNetConceptSVG(spec, path.join(cNetsDir, `net_${spec.id}_concept.svg`));
    console.log(`Exported ${glbPath} (${bytes} bytes)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

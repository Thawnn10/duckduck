import * as THREE from 'three';
import { TimeOfDay } from '../../types/game';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  aoMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

const pbrCache = new Map<string, PBRTextureSet>();
const allGeneratedTextures: THREE.CanvasTexture[] = [];
let cachedWaterNormal: THREE.CanvasTexture | null = null;
let cachedWaterDetailNormal: THREE.CanvasTexture | null = null;
let cachedNetMeshTex: THREE.CanvasTexture | null = null;
let cachedContactShadowTex: THREE.CanvasTexture | null = null;
let cachedEnvMap: THREE.Texture | null = null;
let cachedTimeEnvMaps: Record<TimeOfDay, THREE.Texture> | null = null;
let currentAnisotropy = 4;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  channel = 0,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = currentAnisotropy;
  tex.channel = channel;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  allGeneratedTextures.push(tex);
  return tex;
}

/**
 * Dynamically scales texture anisotropy across presets without regenerating canvases.
 */
export function setTextureAnisotropy(aniso: number): void {
  const clamped = Math.max(1, Math.min(8, Math.round(aniso)));
  if (clamped === currentAnisotropy) return;
  currentAnisotropy = clamped;
  for (const tex of allGeneratedTextures) {
    tex.anisotropy = clamped;
    tex.needsUpdate = true;
  }
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates real tangent-space normal map + crevice ambient occlusion map from a height canvas
 * using wrap-around Sobel sampling so tiled textures have zero visible seams.
 */
function buildNormalAndAOFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): { normalMap: THREE.CanvasTexture; aoMap: THREE.CanvasTexture } {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const [nCanvas, nCtx] = createCanvas(w, h);
  const [aCanvas, aCtx] = createCanvas(w, h);
  const nImg = nCtx.createImageData(w, h);
  const aImg = aCtx.createImageData(w, h);

  const sampleH = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const c = sampleH(x, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1.0 / len;

      const idx = (y * w + x) * 4;
      nImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      // Crevice AO: recessed pixels darker than neighbor average receive subtle cavity shading
      const avg = (tl + t + tr + l + r + bl + b + br) * 0.125;
      const cavity = 0.72 + (c - avg) * 0.9 + (c - 0.5) * 0.35;
      const ao = Math.round(Math.max(0.52, Math.min(1.0, cavity)) * 255);
      aImg.data[idx] = ao;
      aImg.data[idx + 1] = ao;
      aImg.data[idx + 2] = ao;
      aImg.data[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);

  return {
    normalMap: finalizeTexture(nCanvas, false, repeatX, repeatY, 0),
    aoMap: finalizeTexture(aCanvas, false, repeatX, repeatY, 0),
  };
}

/**
 * Rich stylized wood plank PBR texture with grain lines, knots, plank variation,
 * dark seams, iron nail heads, tangent-space normal map, AO map, and roughness map.
 */
export function getWoodPBR(
  baseHex: string,
  planks = 5,
  withNails = true,
  repeatX = 1,
  repeatY = 1,
): PBRTextureSet {
  const key = `wood_${baseHex}_${planks}_${withNails ? 1 : 0}_${repeatX}_${repeatY}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const [cRough, rctx] = createCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const rand = seededRand(base.getHex() ^ (planks * 7919));

  const plankH = size / planks;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#b8b8b8';
  rctx.fillRect(0, 0, size, size);

  for (let p = 0; p < planks; p++) {
    const y0 = Math.floor(p * plankH);
    const h = Math.ceil(plankH);

    const col = base.clone();
    col.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.09);
    ctx.fillStyle = `#${col.getHexString()}`;
    ctx.fillRect(0, y0, size, h);

    const grainDark = col.clone().offsetHSL(0, 0.04, -0.14);
    const grainLight = col.clone().offsetHSL(0, -0.02, 0.08);
    for (let i = 0; i < 20; i++) {
      const gy = y0 + 2 + rand() * Math.max(2, h - 4);
      const amp = 1.0 + rand() * 2.2;
      const freq = 0.024 + rand() * 0.03;
      const phase = rand() * Math.PI * 2;
      const isDark = rand() > 0.35;

      ctx.strokeStyle = isDark ? `#${grainDark.getHexString()}66` : `#${grainLight.getHexString()}55`;
      ctx.lineWidth = 1.0 + rand() * 1.4;
      ctx.beginPath();
      bctx.strokeStyle = isDark ? 'rgba(95,95,95,0.48)' : 'rgba(158,158,158,0.36)';
      bctx.lineWidth = ctx.lineWidth;
      bctx.beginPath();

      for (let x = 0; x <= size; x += 12) {
        const y = gy + Math.sin(x * freq + phase) * amp;
        if (x === 0) {
          ctx.moveTo(x, y);
          bctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
          bctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      bctx.stroke();
    }

    if (rand() > 0.48) {
      const kx = 28 + rand() * (size - 56);
      const ky = y0 + h * (0.28 + rand() * 0.44);
      const kr = 4 + rand() * 5;
      ctx.fillStyle = `#${grainDark.getHexString()}88`;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 1.7, kr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#505050';
      bctx.beginPath();
      bctx.ellipse(kx, ky, kr * 1.6, kr * 0.65, 0, 0, Math.PI * 2);
      bctx.fill();
    }

    ctx.fillStyle = 'rgba(255, 240, 210, 0.16)';
    ctx.fillRect(0, y0 + 1, size, 2);
    ctx.fillStyle = 'rgba(28, 14, 4, 0.56)';
    ctx.fillRect(0, y0, size, 2);

    bctx.fillStyle = '#262626';
    bctx.fillRect(0, y0, size, 3);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y0 + 3, size, 2);

    rctx.fillStyle = '#eaeaea';
    rctx.fillRect(0, y0, size, 3);

    const jointX = Math.floor((0.18 + ((p * 0.37) % 0.65)) * size);
    ctx.fillStyle = 'rgba(28, 14, 4, 0.45)';
    ctx.fillRect(jointX, y0, 2, h);
    bctx.fillStyle = '#303030';
    bctx.fillRect(jointX, y0, 2, h);

    if (withNails) {
      for (const nx of [jointX - 8, jointX + 10]) {
        for (const ny of [y0 + h * 0.28, y0 + h * 0.72]) {
          ctx.fillStyle = '#3f4752';
          ctx.beginPath();
          ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
          ctx.fill();
          bctx.fillStyle = '#e8e8e8';
          bctx.beginPath();
          bctx.arc(nx, ny, 2.1, 0, Math.PI * 2);
          bctx.fill();
          rctx.fillStyle = '#3c3c3c';
          rctx.beginPath();
          rctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
          rctx.fill();
        }
      }
    }
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 2.2, repeatX, repeatY);
  const result: PBRTextureSet = {
    map: finalizeTexture(cCol, true, repeatX, repeatY),
    bumpMap: finalizeTexture(cBump, false, repeatX, repeatY),
    normalMap,
    aoMap,
    roughnessMap: finalizeTexture(cRough, false, repeatX, repeatY),
  };
  pbrCache.set(key, result);
  return result;
}

/**
 * Stylized bark texture with organic fissures, mossy accents, normal & AO maps.
 */
export function getBarkPBR(baseHex = '#724628'): PBRTextureSet {
  const key = `bark_${baseHex}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const dark = base.clone().offsetHSL(0, 0.04, -0.16);
  const light = base.clone().offsetHSL(0, -0.04, 0.08);
  const rand = seededRand(4211);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const w = 4 + rand() * 10;
    const isDark = rand() > 0.35;
    ctx.fillStyle = isDark ? `#${dark.getHexString()}aa` : `#${light.getHexString()}77`;
    bctx.fillStyle = isDark ? '#424242' : '#bebebe';
    const y0 = rand() * size;
    const len = 40 + rand() * 110;
    ctx.fillRect(x, y0, w, len);
    bctx.fillRect(x, y0, w, len);
  }

  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(92, 160, 74, 0.35)';
    ctx.beginPath();
    ctx.ellipse(rand() * size, size * (0.7 + rand() * 0.28), 8 + rand() * 14, 5 + rand() * 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 2.5, 1, 2);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 2),
    bumpMap: finalizeTexture(cBump, false, 1, 2),
    normalMap,
    aoMap,
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Stylized layered stone/rock PBR texture with mineral speckles, crevices, normal, AO & roughness.
 */
export function getRockPBR(baseHex = '#8b877d', mossy = true): PBRTextureSet {
  const key = `rock_${baseHex}_${mossy ? 1 : 0}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const [cRough, rctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const rand = seededRand(9931 + (mossy ? 1 : 0));

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const c = base.clone().offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.18);
    const x = rand() * size;
    const y = rand() * size;
    const rx = 6 + rand() * 24;
    const ry = 5 + rand() * 18;
    const rot = rand() * Math.PI;
    ctx.fillStyle = `#${c.getHexString()}99`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(72 + rand() * 116);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.ellipse(x, y, rx * 0.9, ry * 0.9, rot, 0, Math.PI * 2);
    bctx.fill();

    const rv = Math.floor(175 + rand() * 70);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.beginPath();
    rctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    rctx.fill();
  }

  if (mossy) {
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = 'rgba(98, 174, 80, 0.34)';
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 8 + rand() * 18, 6 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 2.4, 1, 1);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 1),
    bumpMap: finalizeTexture(cBump, false, 1, 1),
    normalMap,
    aoMap,
    roughnessMap: finalizeTexture(cRough, false, 1, 1),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Stylized lush grass & foliage dappled texture with normal & AO maps.
 */
export function getFoliagePBR(baseHex = '#5eb84d'): PBRTextureSet {
  const key = `foliage_${baseHex}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const rand = seededRand(base.getHex() ^ 551);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const c = base.clone().offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.16);
    const x = rand() * size;
    const y = rand() * size;
    const r = 5 + rand() * 12;
    ctx.fillStyle = `#${c.getHexString()}bb`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.65, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(88 + rand() * 102);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    bctx.fill();
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 1.8, 1, 1);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 1),
    bumpMap: finalizeTexture(cBump, false, 1, 1),
    normalMap,
    aoMap,
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Braided rope, thatch & woven straw PBR texture.
 */
export function getWovenPBR(baseHex = '#e6c57a', diagonal = true): PBRTextureSet {
  const key = `woven_${baseHex}_${diagonal ? 1 : 0}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 128;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const dark = base.clone().offsetHSL(0, 0.05, -0.15);
  const light = base.clone().offsetHSL(0, -0.02, 0.1);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  const step = 12;
  ctx.lineWidth = 4;
  bctx.lineWidth = 4;
  for (let i = -size; i < size * 2; i += step) {
    ctx.strokeStyle = `#${dark.getHexString()}99`;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + (diagonal ? size : 0), size);
    ctx.stroke();

    ctx.strokeStyle = `#${light.getHexString()}88`;
    ctx.beginPath();
    ctx.moveTo(i + 4, 0);
    ctx.lineTo(i + 4 + (diagonal ? size : 0), size);
    ctx.stroke();

    bctx.strokeStyle = '#d4d4d4';
    bctx.beginPath();
    bctx.moveTo(i + 4, 0);
    bctx.lineTo(i + 4 + (diagonal ? size : 0), size);
    bctx.stroke();
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 2.0, 2, 2);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 2, 2),
    bumpMap: finalizeTexture(cBump, false, 2, 2),
    normalMap,
    aoMap,
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Overlapping terracotta/ceramic shingle roof tile PBR texture set.
 */
export function getRoofTilePBR(baseHex = '#c44d34', repeatX = 2, repeatY = 2): PBRTextureSet {
  const key = `rooftile_${baseHex}_${repeatX}_${repeatY}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const [cRough, rctx] = createCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const rand = seededRand(base.getHex() ^ 317);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#9a9a9a';
  rctx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 6;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x0 = c * colW + offset;
      const tone = base.clone().offsetHSL((rand() - 0.5) * 0.02, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.1);
      ctx.fillStyle = `#${tone.getHexString()}`;
      ctx.beginPath();
      ctx.roundRect(x0 + 1, y0 + 1, colW - 2, rowH - 2, [4, 4, 12, 12]);
      ctx.fill();

      // Overlap shadow under each row lip
      ctx.fillStyle = 'rgba(20, 8, 4, 0.36)';
      ctx.fillRect(x0, y0 + rowH - 4, colW, 4);

      // Height gradient on rounded tile barrel
      const bg = bctx.createLinearGradient(x0, y0, x0 + colW, y0 + rowH);
      bg.addColorStop(0, '#c2c2c2');
      bg.addColorStop(0.7, '#9a9a9a');
      bg.addColorStop(1, '#323232');
      bctx.fillStyle = bg;
      bctx.fillRect(x0 + 1, y0 + 1, colW - 2, rowH - 2);

      // Glaze roughness variation
      const rv = Math.floor(115 + rand() * 55);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x0 + 2, y0 + 2, colW - 4, rowH - 6);
    }
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 2.8, repeatX, repeatY);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, repeatX, repeatY),
    bumpMap: finalizeTexture(cBump, false, repeatX, repeatY),
    normalMap,
    aoMap,
    roughnessMap: finalizeTexture(cRough, false, repeatX, repeatY),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Hand-troweled sunlit lime plaster / stucco wall PBR texture.
 */
export function getStuccoPBR(baseHex = '#f7edd5'): PBRTextureSet {
  const key = `stucco_${baseHex}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const [cRough, rctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const rand = seededRand(base.getHex() ^ 991);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#848484';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 6 + rand() * 20;
    const ry = 4 + rand() * 14;
    const c = base.clone().offsetHSL(0, (rand() - 0.5) * 0.03, (rand() - 0.5) * 0.07);
    ctx.fillStyle = `#${c.getHexString()}77`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.floor(115 + rand() * 36);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
  }

  // Subtle base weathering gradient near bottom of walls
  const grad = ctx.createLinearGradient(0, size * 0.72, 0, size);
  grad.addColorStop(0, 'rgba(90, 72, 48, 0)');
  grad.addColorStop(1, 'rgba(90, 72, 48, 0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 1.35, 1, 1);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 1),
    bumpMap: finalizeTexture(cBump, false, 1, 1),
    normalMap,
    aoMap,
    roughnessMap: finalizeTexture(cRough, false, 1, 1),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Wind-rippled lakeside beach sand PBR texture.
 */
export function getSandPBR(baseHex = '#f1dbb0'): PBRTextureSet {
  const key = `sand_${baseHex}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const [cRough, rctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const rand = seededRand(base.getHex() ^ 613);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.28)';
    ctx.lineWidth = 5;
    bctx.strokeStyle = '#a8a8a8';
    bctx.lineWidth = 5;
    ctx.beginPath();
    bctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const yy = y + Math.sin((x / size) * Math.PI * 4) * 3.5;
      if (x === 0) {
        ctx.moveTo(x, yy);
        bctx.moveTo(x, yy);
      } else {
        ctx.lineTo(x, yy);
        bctx.lineTo(x, yy);
      }
    }
    ctx.stroke();
    bctx.stroke();
  }

  for (let i = 0; i < 320; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const spark = rand() > 0.72;
    ctx.fillStyle = spark ? 'rgba(255,255,240,0.5)' : 'rgba(160,130,85,0.22)';
    ctx.fillRect(x, y, 2, 2);
    if (spark) {
      rctx.fillStyle = '#909090';
      rctx.fillRect(x, y, 2, 2);
    }
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 1.5, 2, 2);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 2, 2),
    bumpMap: finalizeTexture(cBump, false, 2, 2),
    normalMap,
    aoMap,
    roughnessMap: finalizeTexture(cRough, false, 2, 2),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Brushed wrought iron / aged brass PBR texture for metal hardware, lanterns, & scales.
 */
export function getMetalPBR(baseHex = '#394554'): PBRTextureSet {
  const key = `metal_${baseHex}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 128;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const [cRough, rctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const rand = seededRand(base.getHex() ^ 233);

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#5e5e5e';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const y = rand() * size;
    const len = 18 + rand() * 64;
    const x = rand() * size;
    const bright = rand() > 0.5;
    ctx.strokeStyle = bright ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();

    bctx.strokeStyle = bright ? '#989898' : '#686868';
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + len, y);
    bctx.stroke();

    rctx.strokeStyle = bright ? '#484848' : '#7a7a7a';
    rctx.beginPath();
    rctx.moveTo(x, y);
    rctx.lineTo(x + len, y);
    rctx.stroke();
  }

  const { normalMap, aoMap } = buildNormalAndAOFromHeight(cBump, 1.2, 1, 1);
  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 1),
    bumpMap: finalizeTexture(cBump, false, 1, 1),
    normalMap,
    aoMap,
    roughnessMap: finalizeTexture(cRough, false, 1, 1),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Tileable procedural normal map for crisp animated lake micro-waves in the Water Shader.
 */
export function getWaterNormalMap(): THREE.CanvasTexture {
  if (cachedWaterNormal) return cachedWaterNormal;

  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const imgData = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const waves = [
    { fx: 2, fy: 3, amp: 0.35, ph: 0.4 },
    { fx: -4, fy: 2, amp: 0.24, ph: 1.7 },
    { fx: 5, fy: -5, amp: 0.18, ph: 2.9 },
    { fx: -7, fy: -3, amp: 0.12, ph: 0.9 },
    { fx: 9, fy: 8, amp: 0.08, ph: 4.1 },
  ];

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      let h = 0;
      for (const w of waves) {
        h += Math.sin(u * w.fx + v * w.fy + w.ph) * w.amp;
      }
      heights[y * size + x] = h;
    }
  }

  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const nx = -dx / len;
      const ny = -dy / len;
      const nz = 1.0 / len;
      const idx = (y * size + x) * 4;
      imgData.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      imgData.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      imgData.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      imgData.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  cachedWaterNormal = finalizeTexture(c, false, 1, 1);
  return cachedWaterNormal;
}

/**
 * High-frequency capillary water ripple normal map for multi-scale shimmering water highlights.
 */
export function getWaterDetailNormalMap(): THREE.CanvasTexture {
  if (cachedWaterDetailNormal) return cachedWaterDetailNormal;

  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  const imgData = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  const ripples = [
    { fx: 6, fy: 8, amp: 0.28, ph: 0.8 },
    { fx: -9, fy: 7, amp: 0.22, ph: 2.1 },
    { fx: 13, fy: -11, amp: 0.16, ph: 1.4 },
    { fx: -15, fy: -13, amp: 0.12, ph: 3.7 },
    { fx: 18, fy: 14, amp: 0.08, ph: 5.0 },
  ];

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      let h = 0;
      for (const rp of ripples) {
        h += Math.sin(u * rp.fx + v * rp.fy + rp.ph) * rp.amp;
      }
      heights[y * size + x] = h;
    }
  }

  const strength = 2.9;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1.0);
      const idx = (y * size + x) * 4;
      imgData.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      imgData.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      imgData.data[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      imgData.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  cachedWaterDetailNormal = finalizeTexture(c, false, 1, 1);
  return cachedWaterDetailNormal;
}

/**
 * Soft radial grounding AO contact shadow decal for static props, trees & village buildings.
 */
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const size = 128;
  const [c, ctx] = createCanvas(size, size);
  const grd = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grd.addColorStop(0, 'rgba(12, 22, 32, 0.72)');
  grd.addColorStop(0.55, 'rgba(12, 22, 32, 0.34)');
  grd.addColorStop(1, 'rgba(12, 22, 32, 0.0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  cachedContactShadowTex = tex;
  return tex;
}

/**
 * High-detail woven scoop net lattice texture with braided twine thickness & knot dots.
 */
export function getScoopNetTexture(tintHex = '#f7f3e6'): THREE.CanvasTexture {
  if (cachedNetMeshTex && tintHex === '#f7f3e6') return cachedNetMeshTex;
  const size = 256;
  const [c, ctx] = createCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const step = 22;
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  for (let i = -size; i <= size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  for (let y = 0; y <= size; y += step / 2) {
    for (let x = 0; x <= size; x += step / 2) {
      if ((Math.round(x / (step / 2)) + Math.round(y / (step / 2))) % 2 === 0) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = finalizeTexture(c, true, 3, 2);
  if (tintHex === '#f7f3e6') cachedNetMeshTex = tex;
  return tex;
}

function buildSinglePMREMEnv(
  pmrem: THREE.PMREMGenerator,
  zenith: string,
  midSky: string,
  horizon: string,
  waterTop: string,
  waterBottom: string,
  sunX: number,
  sunY: number,
  sunColor: string,
  sunRadius: number,
): THREE.Texture {
  const [c, ctx] = createCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, zenith);
  grad.addColorStop(0.32, midSky);
  grad.addColorStop(0.49, horizon);
  grad.addColorStop(0.52, waterTop);
  grad.addColorStop(1.0, waterBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const sunGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunRadius);
  sunGrad.addColorStop(0, sunColor);
  sunGrad.addColorStop(0.35, sunColor + 'b8');
  sunGrad.addColorStop(1, sunColor + '00');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 512, 145);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  for (const [cx, cy, rx, ry] of [
    [95, 92, 46, 15],
    [220, 82, 54, 17],
    [435, 98, 42, 14],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  return rt.texture;
}

/**
 * Generates and caches 4 time-of-day PMREM IBL environment maps (dawn, daytime, sunset, night)
 * so PBR metals, water, glass windows, and polished wood reflect matching sky lighting.
 */
export function createTimeEnvironmentMaps(
  renderer: THREE.WebGLRenderer,
): Record<TimeOfDay, THREE.Texture> {
  if (cachedTimeEnvMaps) return cachedTimeEnvMaps;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  cachedTimeEnvMaps = {
    dawn: buildSinglePMREMEnv(pmrem, '#4478c4', '#98c4eb', '#ffd8c2', '#429aa8', '#154e63', 385, 90, '#ffe3bd', 82),
    daytime: buildSinglePMREMEnv(pmrem, '#2b7de9', '#78c9ff', '#fff4d6', '#4cc4d4', '#13576e', 340, 68, '#fffce8', 76),
    sunset: buildSinglePMREMEnv(pmrem, '#3a4b8a', '#c9767a', '#ffba7a', '#528096', '#1b3854', 145, 96, '#ffbd70', 88),
    night: buildSinglePMREMEnv(pmrem, '#08122b', '#132854', '#274d80', '#184261', '#0b2236', 200, 62, '#d8e8ff', 60),
  };
  cachedEnvMap = cachedTimeEnvMaps.daytime;
  pmrem.dispose();
  return cachedTimeEnvMaps;
}

export function createLakeEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (cachedEnvMap) return cachedEnvMap;
  const all = createTimeEnvironmentMaps(renderer);
  return all.daytime;
}

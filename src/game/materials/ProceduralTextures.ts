import * as THREE from 'three';

export interface PBRTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

const pbrCache = new Map<string, PBRTextureSet>();
let cachedWaterNormal: THREE.CanvasTexture | null = null;
let cachedNetMeshTex: THREE.CanvasTexture | null = null;
let cachedEnvTexture: THREE.Texture | null = null;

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
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Rich stylized wood plank PBR texture with grain lines, knots, subtle plank hue shift,
 * dark plank seams, metal nail heads, bump map, and roughness map.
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

  const size = 512;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const [cRough, rctx] = createCanvas(size, size);

  const base = new THREE.Color(baseHex);
  const rand = seededRand(base.getHex() ^ (planks * 7919));

  const plankH = size / planks;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, size, size);

  for (let p = 0; p < planks; p++) {
    const y0 = Math.floor(p * plankH);
    const h = Math.ceil(plankH);

    // Subtle per-plank brightness/warmth variation
    const col = base.clone();
    col.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.09);
    ctx.fillStyle = `#${col.getHexString()}`;
    ctx.fillRect(0, y0, size, h);

    // Wood grain fibers
    const grainDark = col.clone().offsetHSL(0, 0.04, -0.14);
    const grainLight = col.clone().offsetHSL(0, -0.02, 0.08);
    for (let i = 0; i < 28; i++) {
      const gy = y0 + 3 + rand() * (h - 6);
      const amp = 1.5 + rand() * 3.5;
      const freq = 0.012 + rand() * 0.018;
      const phase = rand() * Math.PI * 2;
      const isDark = rand() > 0.35;

      ctx.strokeStyle = isDark ? `#${grainDark.getHexString()}66` : `#${grainLight.getHexString()}55`;
      ctx.lineWidth = 1.2 + rand() * 2.2;
      ctx.beginPath();
      bctx.strokeStyle = isDark ? 'rgba(95,95,95,0.45)' : 'rgba(155,155,155,0.35)';
      bctx.lineWidth = ctx.lineWidth;
      bctx.beginPath();

      for (let x = 0; x <= size; x += 16) {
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

    // Occasional organic wood knot
    if (rand() > 0.45) {
      const kx = 48 + rand() * (size - 96);
      const ky = y0 + h * (0.28 + rand() * 0.44);
      const kr = 7 + rand() * 9;
      ctx.fillStyle = `#${grainDark.getHexString()}88`;
      ctx.beginPath();
      ctx.ellipse(kx, ky, kr * 1.7, kr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#505050';
      bctx.beginPath();
      bctx.ellipse(kx, ky, kr * 1.6, kr * 0.65, 0, 0, Math.PI * 2);
      bctx.fill();
    }

    // Plank bevel highlight & dark recessed seam
    ctx.fillStyle = 'rgba(255, 240, 210, 0.16)';
    ctx.fillRect(0, y0 + 2, size, 3);
    ctx.fillStyle = 'rgba(28, 14, 4, 0.58)';
    ctx.fillRect(0, y0, size, 3);
    ctx.fillRect(0, y0 + h - 2, size, 2);

    bctx.fillStyle = '#252525';
    bctx.fillRect(0, y0, size, 4);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y0 + 4, size, 3);

    rctx.fillStyle = '#e5e5e5';
    rctx.fillRect(0, y0, size, 4);

    // Cross-butt joint & metal nail heads
    const jointX = Math.floor((0.18 + ((p * 0.37) % 0.65)) * size);
    ctx.fillStyle = 'rgba(28, 14, 4, 0.45)';
    ctx.fillRect(jointX, y0, 3, h);
    bctx.fillStyle = '#303030';
    bctx.fillRect(jointX, y0, 3, h);

    if (withNails) {
      for (const nx of [jointX - 14, jointX + 16]) {
        for (const ny of [y0 + h * 0.28, y0 + h * 0.72]) {
          ctx.fillStyle = '#3f4752';
          ctx.beginPath();
          ctx.arc(nx, ny, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(nx - 1, ny - 1, 1.4, 0, Math.PI * 2);
          ctx.fill();

          bctx.fillStyle = '#e8e8e8';
          bctx.beginPath();
          bctx.arc(nx, ny, 3.4, 0, Math.PI * 2);
          bctx.fill();

          rctx.fillStyle = '#404040';
          rctx.beginPath();
          rctx.arc(nx, ny, 4, 0, Math.PI * 2);
          rctx.fill();
        }
      }
    }
  }

  const result: PBRTextureSet = {
    map: finalizeTexture(cCol, true, repeatX, repeatY),
    bumpMap: finalizeTexture(cBump, false, repeatX, repeatY),
    roughnessMap: finalizeTexture(cRough, false, repeatX, repeatY),
  };
  pbrCache.set(key, result);
  return result;
}

/**
 * Stylized bark texture with organic vertical fissures and warm mossy hints.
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
    bctx.fillStyle = isDark ? '#454545' : '#b8b8b8';
    const y0 = rand() * size;
    const len = 40 + rand() * 110;
    ctx.fillRect(x, y0, w, len);
    bctx.fillRect(x, y0, w, len);
  }

  // Subtle moss patches near bottom
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = 'rgba(92, 160, 74, 0.35)';
    ctx.beginPath();
    ctx.ellipse(rand() * size, size * (0.7 + rand() * 0.28), 8 + rand() * 14, 5 + rand() * 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 2),
    bumpMap: finalizeTexture(cBump, false, 1, 2),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Stylized layered stone/rock PBR texture with mineral speckles and crevices.
 */
export function getRockPBR(baseHex = '#8b877d', mossy = true): PBRTextureSet {
  const key = `rock_${baseHex}_${mossy ? 1 : 0}`;
  const hit = pbrCache.get(key);
  if (hit) return hit;

  const size = 256;
  const [cCol, ctx] = createCanvas(size, size);
  const [cBump, bctx] = createCanvas(size, size);
  const base = new THREE.Color(baseHex);
  const rand = seededRand(9931 + (mossy ? 1 : 0));

  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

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

    const bv = Math.floor(80 + rand() * 100);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.ellipse(x, y, rx * 0.9, ry * 0.9, rot, 0, Math.PI * 2);
    bctx.fill();
  }

  if (mossy) {
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = 'rgba(98, 174, 80, 0.34)';
      ctx.beginPath();
      ctx.ellipse(rand() * size, rand() * size, 8 + rand() * 18, 6 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 1),
    bumpMap: finalizeTexture(cBump, false, 1, 1),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Stylized lush grass & foliage dappled texture.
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

    const bv = Math.floor(95 + rand() * 90);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    bctx.fill();
  }

  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 1, 1),
    bumpMap: finalizeTexture(cBump, false, 1, 1),
  };
  pbrCache.set(key, res);
  return res;
}

/**
 * Braided rope & woven straw texture.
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

  const res: PBRTextureSet = {
    map: finalizeTexture(cCol, true, 2, 2),
    bumpMap: finalizeTexture(cBump, false, 2, 2),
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

  // Seamless periodic multi-octave sine wave field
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

  // Woven knot highlights at intersections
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

/**
 * Generates a bright daytime sky + turquoise-lake PMREM environment map so PBR materials
 * (metal nails, shiny duck eyes, wooden varnish, sunglasses) have realistic environmental bounce.
 */
export function createLakeEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  if (cachedEnvTexture) return cachedEnvTexture;

  const [c, ctx] = createCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#2b7de9');
  grad.addColorStop(0.32, '#78c9ff');
  grad.addColorStop(0.49, '#fff4d6');
  grad.addColorStop(0.52, '#4cc4d4');
  grad.addColorStop(0.76, '#1f8ea8');
  grad.addColorStop(1.0, '#13576e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Warm sun glow spot in sky hemisphere
  const sunGrad = ctx.createRadialGradient(340, 72, 6, 340, 72, 72);
  sunGrad.addColorStop(0, 'rgba(255, 252, 232, 1)');
  sunGrad.addColorStop(0.35, 'rgba(255, 234, 178, 0.7)');
  sunGrad.addColorStop(1, 'rgba(255, 234, 178, 0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(260, 0, 160, 150);

  // Soft cream clouds along upper horizon
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  for (const [cx, cy, rx, ry] of [
    [95, 92, 46, 16],
    [220, 82, 54, 18],
    [435, 98, 42, 15],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const equirect = new THREE.CanvasTexture(c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();

  cachedEnvTexture = rt.texture;
  return cachedEnvTexture;
}

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const desktopDir = path.join(rootDir, 'desktop');
const zipPath = path.join(desktopDir, 'www.zip');
const icoPath = path.join(desktopDir, 'app.ico');

if (!fs.existsSync(distDir)) {
  console.error('Missing dist/ folder. Run `npm run build` first.');
  process.exit(1);
}

fs.mkdirSync(desktopDir, { recursive: true });
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

// Pack dist/* with .NET ZipFile (clean relative entry names & standard Deflate compression)
const psScript = [
  'Add-Type -AssemblyName System.IO.Compression.FileSystem;',
  `[System.IO.Compression.ZipFile]::CreateFromDirectory('${distDir.replace(/'/g, "''")}', '${zipPath.replace(/'/g, "''")}', [System.IO.Compression.CompressionLevel]::Optimal, $false);`,
].join(' ');

const zipRes = spawnSync('powershell.exe', ['-NoProfile', '-Command', psScript], { stdio: 'inherit' });
if (zipRes.status !== 0 || !fs.existsSync(zipPath)) {
  console.error('Failed to pack dist/ into desktop/www.zip');
  process.exit(1);
}

// Generate a crisp 256x256 RGBA PNG wrapped in a valid Windows .ico container
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function createDuckIconPng(size = 256) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);

  function blendPixel(px, py, r, g, b, a) {
    if (px < 0 || py < 0 || px >= size || py >= size || a <= 0) return;
    const idx = py * stride + 1 + px * 4;
    const srcA = a / 255;
    const dstA = raw[idx + 3] / 255;
    const outA = srcA + dstA * (1 - srcA);
    if (outA <= 0) return;
    raw[idx] = Math.round((r * srcA + raw[idx] * dstA * (1 - srcA)) / outA);
    raw[idx + 1] = Math.round((g * srcA + raw[idx + 1] * dstA * (1 - srcA)) / outA);
    raw[idx + 2] = Math.round((b * srcA + raw[idx + 2] * dstA * (1 - srcA)) / outA);
    raw[idx + 3] = Math.round(outA * 255);
  }

  function fillCircle(cx, cy, rad, r, g, b, a = 255) {
    const r2 = rad * rad;
    const x0 = Math.max(0, Math.floor(cx - rad - 1));
    const x1 = Math.min(size - 1, Math.ceil(cx + rad + 1));
    const y0 = Math.max(0, Math.floor(cy - rad - 1));
    const y1 = Math.min(size - 1, Math.ceil(cy + rad + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= rad - 0.8) blendPixel(x, y, r, g, b, a);
        else if (d < rad + 0.8) {
          const edge = Math.max(0, Math.min(1, (rad + 0.8 - d) / 1.6));
          blendPixel(x, y, r, g, b, Math.round(a * edge));
        }
      }
    }
  }

  function fillEllipse(cx, cy, rx, ry, r, g, b, a = 255) {
    const x0 = Math.max(0, Math.floor(cx - rx - 1));
    const x1 = Math.min(size - 1, Math.ceil(cx + rx + 1));
    const y0 = Math.max(0, Math.floor(cy - ry - 1));
    const y1 = Math.min(size - 1, Math.ceil(cy + ry + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const d = Math.hypot(nx, ny);
        if (d <= 1.0) {
          const edge = Math.min(1, (1.0 - d) * Math.min(rx, ry) * 0.8 + 0.2);
          blendPixel(x, y, r, g, b, Math.round(a * (d < 0.96 ? 1 : edge)));
        }
      }
    }
  }

  // Water circle badge
  fillCircle(128, 128, 120, 255, 255, 255);
  fillCircle(128, 128, 111, 28, 140, 224);
  fillEllipse(128, 178, 92, 34, 15, 92, 168, 220);
  fillEllipse(128, 164, 78, 14, 125, 211, 252, 110);

  // Cute chunky duck body + wing + head + orange beak + glossy eye
  fillEllipse(122, 150, 56, 38, 110, 59, 22);
  fillEllipse(122, 150, 51, 33, 255, 212, 38);
  fillCircle(140, 96, 40, 110, 59, 22);
  fillCircle(140, 96, 35, 255, 224, 71);
  // Wing
  fillEllipse(112, 152, 26, 17, 245, 158, 11);
  // Beak
  fillEllipse(178, 102, 24, 11, 110, 59, 22);
  fillEllipse(178, 102, 20, 8, 255, 122, 26);
  // Eye + catchlight
  fillCircle(152, 86, 8, 24, 34, 56);
  fillCircle(154, 83, 3, 255, 255, 255);
  // Cheek blush
  fillCircle(140, 104, 7, 255, 120, 120, 150);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const png = fs.existsSync(path.join(rootDir, 'public', 'assets', 'ui', 'brand-logo-duck.png'))
  ? fs.readFileSync(path.join(rootDir, 'public', 'assets', 'ui', 'brand-logo-duck.png'))
  : createDuckIconPng(256);
if (!fs.existsSync(icoPath)) {
  const icoHeader = Buffer.alloc(22);
  icoHeader.writeUInt16LE(0, 0); // reserved
  icoHeader.writeUInt16LE(1, 2); // type: ICO
  icoHeader.writeUInt16LE(1, 4); // count: 1 image
  icoHeader[6] = 0; // width 0 => 256px
  icoHeader[7] = 0; // height 0 => 256px
  icoHeader[8] = 0; // colors
  icoHeader[9] = 0; // reserved
  icoHeader.writeUInt16LE(1, 10); // planes
  icoHeader.writeUInt16LE(32, 12); // bpp
  icoHeader.writeUInt32LE(png.length, 14);
  icoHeader.writeUInt32LE(22, 18); // offset
  fs.writeFileSync(icoPath, Buffer.concat([icoHeader, png]));
}

const zipStats = fs.statSync(zipPath);
const icoStats = fs.statSync(icoPath);
console.log(`Packed PC assets -> www.zip (${(zipStats.size / (1024 * 1024)).toFixed(2)} MB), app.ico (${icoStats.size} bytes)`);

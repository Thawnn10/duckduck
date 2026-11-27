import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const androidAssetsDir = path.join(rootDir, 'android', 'app', 'src', 'main', 'assets');

if (!fs.existsSync(distDir)) {
  console.error('Missing dist/ folder. Run `npm run build` first.');
  process.exit(1);
}

fs.rmSync(androidAssetsDir, { recursive: true, force: true });
fs.mkdirSync(androidAssetsDir, { recursive: true });
fs.cpSync(distDir, androidAssetsDir, { recursive: true });

let fileCount = 0;
let totalBytes = 0;
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else {
      fileCount++;
      totalBytes += fs.statSync(full).size;
    }
  }
}
walk(androidAssetsDir);
console.log(`Synced ${fileCount} files (${(totalBytes / (1024 * 1024)).toFixed(2)} MB) to ${androidAssetsDir}`);

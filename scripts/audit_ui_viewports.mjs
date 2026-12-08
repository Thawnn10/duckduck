import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const OUT_DIR =
  'C:\\Users\\Admin\\.gemini\\antigravity\\brain\\67daa0ee-6434-422f-90c8-0fd9c15ea23f\\scratch\\ui-audit';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};

const VIEWPORTS = [
  { w: 667, h: 375, mobile: true, name: '667x375' },
  { w: 844, h: 390, mobile: true, name: '844x390' },
  { w: 1024, h: 768, mobile: false, name: '1024x768' },
  { w: 1280, h: 720, mobile: false, name: '1280x720' },
  { w: 1920, h: 1080, mobile: false, name: '1920x1080' },
];

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close((err) => (err ? reject(err) : resolve(addr.port)));
    });
  });
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || '/').split('?')[0];
      let relPath = rawUrl === '/' ? 'index.html' : decodeURIComponent(rawUrl.replace(/^\/+/, ''));
      const fullPath = path.join(DIST_DIR, relPath);
      if (!fullPath.startsWith(DIST_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      fs.createReadStream(fullPath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.idSeq = 1;
    this.pending = new Map();
    this.errors = [];
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(`PageException: ${JSON.stringify(msg.params?.exceptionDetails?.text || msg.params)}`);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        if (!txt.includes('favicon')) this.errors.push(`ConsoleError: ${txt}`);
      }
    });
  }

  send(method, params = {}) {
    const id = this.idSeq++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evalJs(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error(`Eval error: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result?.value;
  }

  async screenshot(filePath) {
    const res = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
  }

  close() {
    try {
      this.ws.close(1000, 'done');
    } catch {
      // ignore
    }
  }
}

async function waitForMainMenu(cdp) {
  for (let i = 0; i < 60; i++) {
    const ready = await cdp.evalJs(`(() => {
      const txt = document.body.innerText || '';
      const loadingGone = !txt.includes('Đang tải thế giới hồ') && !txt.includes('Loading 3D lake');
      return loadingGone && (txt.includes('Chơi Ngay') || txt.includes('Play Now'));
    })()`);
    if (ready) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Main Menu did not become visible within 15s');
}

async function checkLayout(cdp, label) {
  const info = await cdp.evalJs(`(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sw = document.documentElement.scrollWidth;
    const sh = document.documentElement.scrollHeight;
    const clipped = [];
    const scrollParent = (el) => {
      for (let p = el.parentElement; p; p = p.parentElement) {
        const oy = window.getComputedStyle(p).overflowY;
        const ox = window.getComputedStyle(p).overflowX;
        if ((oy === 'auto' || oy === 'scroll' || ox === 'auto' || ox === 'scroll') &&
            (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return p;
      }
      return null;
    };
    for (const btn of document.querySelectorAll('button')) {
      const style = window.getComputedStyle(btn);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) continue;
      // Buttons inside an intentional scroll container are reachable by scrolling: check the container instead.
      const target = scrollParent(btn) ?? btn;
      const r = target.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.right > vw + 3 || r.bottom > vh + 3 || r.left < -3 || r.top < -3) {
        clipped.push({ text: (btn.innerText || btn.title || '').trim().slice(0, 24), r: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
      }
    }
    return { vw, vh, sw, sh, clippedCount: clipped.length, clipped: clipped.slice(0, 5) };
  })()`);
  assert.ok(info.sw <= info.vw + 2, `${label}: horizontal overflow ${info.sw} > ${info.vw}`);
  assert.ok(info.sh <= info.vh + 2, `${label}: vertical overflow ${info.sh} > ${info.vh}`);
  assert.equal(info.clippedCount, 0, `${label}: clipped buttons ${JSON.stringify(info.clipped)}`);
  return info;
}

async function clickByTextOrTitle(cdp, needles) {
  const ok = await cdp.evalJs(`(() => {
    const list = ${JSON.stringify(needles)};
    const btns = Array.from(document.querySelectorAll('button, [role="button"]'));
    for (const n of list) {
      const match = btns.find((b) => ((b.innerText || '') + ' ' + (b.title || '')).includes(n));
      if (match) { match.click(); return true; }
    }
    return false;
  })()`);
  await new Promise((r) => setTimeout(r, 350));
  return ok;
}

async function main() {
  assert.ok(fs.existsSync(DIST_DIR), 'dist/ missing — run npm run build first');
  assert.ok(fs.existsSync(CHROME_PATH), `Chrome not found at ${CHROME_PATH}`);
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const { server, port: httpPort } = await startStaticServer();
  const cdpPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'duck-audit-'));

  const chrome = spawn(
    CHROME_PATH,
    [
      '--headless=new',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-gpu',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--mute-audio',
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${userDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let cdp = null;
  try {
    let pageWs = null;
    for (let i = 0; i < 60; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json/list`);
        const targets = await res.json();
        const page = targets.find((t) => t.type === 'page');
        if (page?.webSocketDebuggerUrl) {
          pageWs = page.webSocketDebuggerUrl;
          break;
        }
      } catch {
        // wait
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(pageWs, 'Failed to attach to headless Chrome CDP');

    cdp = new CdpClient(pageWs);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    const baseUrl = `http://127.0.0.1:${httpPort}/`;

    for (const vp of VIEWPORTS) {
      await cdp.send('Page.navigate', { url: 'about:blank' });
      await new Promise((r) => setTimeout(r, 150));
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: vp.w,
        height: vp.h,
        deviceScaleFactor: 1,
        mobile: vp.mobile,
      });
      await cdp.send('Page.navigate', { url: baseUrl });
      await waitForMainMenu(cdp);
      await new Promise((r) => setTimeout(r, 450));

      const layout = await checkLayout(cdp, `Menu ${vp.name}`);
      await cdp.screenshot(path.join(OUT_DIR, `menu_${vp.name}.png`));
      console.log(`✓ Viewport ${vp.name} OK (sw=${layout.sw}, sh=${layout.sh}, clipped=${layout.clippedCount})`);

      if (vp.name === '667x375' || vp.name === '1280x720') {
        const modals = [
          { key: 'auth', triggers: ['Đăng Nhập', 'Sign In', 'Khách', 'Guest'] },
          { key: 'lobby', triggers: ['Đua Online', 'Chơi Online', 'Online Race'] },
          { key: 'garage', triggers: ['Xưởng', 'Garage'] },
          { key: 'leaderboard', triggers: ['Bảng Xếp Hạng', 'Xếp Hạng', 'Leaderboard', 'Rankings'] },
          { key: 'settings', triggers: ['Cài Đặt', 'Settings'] },
        ];
        for (const m of modals) {
          const opened = await clickByTextOrTitle(cdp, m.triggers);
          if (opened) {
            await new Promise((r) => setTimeout(r, 350));
            await checkLayout(cdp, `${m.key} ${vp.name}`);
            await cdp.screenshot(path.join(OUT_DIR, `${m.key}_${vp.name}.png`));
            await clickByTextOrTitle(cdp, ['Đóng', 'Close', 'Quay lại', 'Back']);
            await new Promise((r) => setTimeout(r, 250));
          }
        }

        // Solo gameplay regression check
        const startedSolo = await clickByTextOrTitle(cdp, ['Chơi Ngay', 'Play Now']);
        assert.equal(startedSolo, true, `Should start solo play on ${vp.name}`);
        await new Promise((r) => setTimeout(r, 600));
        const hasCanvas = await cdp.evalJs(`(() => {
          const c = document.querySelector('canvas');
          return Boolean(c && c.width > 100 && c.height > 100);
        })()`);
        assert.equal(hasCanvas, true, `Three.js canvas must be rendered on ${vp.name}`);
        await checkLayout(cdp, `HUD ${vp.name}`);
        await cdp.screenshot(path.join(OUT_DIR, `hud_${vp.name}.png`));

        // Pause -> Back to Menu
        await clickByTextOrTitle(cdp, ['Tạm Dừng', 'Pause']);
        await new Promise((r) => setTimeout(r, 250));
        await clickByTextOrTitle(cdp, ['Về Menu', 'Main Menu', 'Menu']);
        await new Promise((r) => setTimeout(r, 300));
        console.log(`✓ Solo Play + Modals verified on ${vp.name}`);
      }
    }

    assert.deepEqual(cdp.errors, [], `Console/Page errors detected:\n${cdp.errors.join('\n')}`);
    console.log('\nALL 5 VIEWPORTS & SCREENSHOTS VERIFIED WITH 0 ERRORS!');
  } finally {
    cdp?.close();
    if (process.platform === 'win32' && chrome.pid) {
      try {
        execSync(`taskkill /PID ${chrome.pid} /T /F`, { stdio: 'ignore' });
      } catch {
        // ignore
      }
    } else {
      chrome.kill('SIGKILL');
    }
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // Windows file lock release timing
    }
  }
}

main().catch((err) => {
  console.error('UI AUDIT FAILED:', err);
  process.exit(1);
});

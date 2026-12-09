// pw16.cjs — shared headless-browser harness for NODE 16.
//
// Why this exists: playwright-core 1.65 (in tools/node_modules) hard-requires
// Node >= 20 and this box only has v16.20.2. The version check is a no-op-able
// `process.exit(1)` in lib/bootstrap.js, and the bundle only needs a handful of
// Node-18+ globals polyfilled (Headers/fetch/WebStreams/net tweak). With those
// in place, real keyboard/mouse simulation works under Node 16 — verified
// 2026-12-09. Chrome is auto-discovered under
// ~/.cache/ms-playwright/chromium-*/ (currently Chromium 136 = playwright
// build 1169, from the fast npmmirror; override with GAME_CHROME=/path).
//
// Usage from ESM (.mjs):
//   import { createRequire } from 'module';
//   const require_ = createRequire(import.meta.url);
//   const { launch, serve, openGame, step, shot } = require_('./pw16.cjs');
// Usage from CJS:  const pw16 = require('./pw16.cjs');
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

// ---------------- Node-16 polyfills (BEFORE requiring playwright-core) -------
// The >=20 version check does `process.exit(1)` in lib/bootstrap.js, and code
// loaded after it can reach the same exit via bootstrap's exported processExit.
// Strategy: swallow process.exit while playwright loads (exitOk=false), then
// re-arm it. IMPORTANT: harness scripts must call pw16.exit(code), NOT
// process.exit(code) directly, if they want a guaranteed exit status — a stray
// swallowed exit would otherwise hang the run (timeouts are the safety net).
const realExit = process.exit.bind(process);
let exitOk = false;
process.exit = (code) => { if (exitOk) realExit(code); };
try {
  for (const k of ['Headers', 'Request', 'Response', 'FormData', 'WebSocket',
    'EventSource', 'Blob', 'File', 'CustomEvent', 'MessageChannel',
    'BroadcastChannel']) {
    if (!globalThis[k]) { try { globalThis[k] = class {}; } catch (e) { /* keep */ } }
  }
  try { Object.assign(globalThis, require('stream/web')); } catch (e) { /* keep */ }
  if (typeof URL.canParse !== 'function') // node18+ API used by playwright 1.65 nav
    URL.canParse = (u, base) => { try { new URL(u, base); return true; } catch (e) { return false; } };
  const net = require('net');
  if (!net.getDefaultAutoSelectFamilyAttemptTimeout)
    net.getDefaultAutoSelectFamilyAttemptTimeout = () => 10000;
  if (!globalThis.structuredClone)
    globalThis.structuredClone = (o) => JSON.parse(JSON.stringify(o));
  if (globalThis.AbortSignal && !globalThis.AbortSignal.timeout)
    globalThis.AbortSignal.timeout = () => ({ aborted: false, addEventListener() {} });
  if (!globalThis.fetch)
    globalThis.fetch = () => Promise.reject(new Error('fetch unavailable on node16 harness'));
  if (!globalThis.crypto)
    globalThis.crypto = require('crypto').webcrypto;
  const pw = require('playwright-core'); // eslint-disable-line
  try {
    const b = require('playwright-core/lib/bootstrap');
    if (b && b.processExit !== undefined)
      Object.defineProperty(b, 'processExit',
        { value: () => {}, configurable: true, writable: false });
  } catch (e) { /* bundle layout changed; exitOk re-arm is enough */ }
  // only NOW let real exits through (bootstrap's own version check already ran
  // under the swallow-stub above):
  exitOk = true;
} catch (loadErr) {
  process.exit = realExit;
  throw loadErr;
}

const pw = require('playwright-core'); // eslint-disable-line cached, no re-check

const ROOT = path.resolve(__dirname, '..');
// Chrome discovery: GAME_CHROME env wins; else first chromium-*/ install found
// under ~/.cache/ms-playwright (chrome-linux/ or chrome-linux64/ layout).
function findChrome() {
  if (process.env.GAME_CHROME) return process.env.GAME_CHROME;
  const base = path.join(os.homedir(), '.cache', 'ms-playwright');
  try {
    for (const d of fs.readdirSync(base).sort()) {
      for (const sub of ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-linux/chrome-wrapper']) {
        const f = path.join(base, d, sub);
        if (fs.existsSync(f)) return f;
      }
    }
  } catch (e) { /* no cache dir */ }
  return path.join(base, 'chromium-1169', 'chrome-linux', 'chrome');
}
const CHROME = findChrome();

const LAUNCH_ARGS = [
  '--no-sandbox', '--disable-dev-shm-usage',
  // Chrome 137+ refuses software WebGL without this; the game is WebGL-heavy
  // and this box has no browser GPU farm anymore -> SwiftShader.
  '--enable-unsafe-swiftshader',
];

// ---------------- static server ---------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.hdr': 'application/octet-stream',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp4': 'video/mp4',
  '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function serve(root, port) {
  root = root || ROOT;
  const srv = http.createServer((req, res) => {
    let p;
    try { p = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { p = '/'; }
    if (p === '/') p = '/index.html';
    const file = path.resolve(path.join(root, p));
    if (!file.startsWith(path.resolve(root))) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(buf);
    });
  });
  return new Promise((resolve, reject) => {
    srv.listen(port || 0, '127.0.0.1', () =>
      resolve({ port: srv.address().port, close: () => srv.close() }));
    srv.on('error', reject);
  });
}

// ---------------- browser ----------------------------------------------------
async function launch(browserOrPw, opts) {
  const b = (browserOrPw && browserOrPw.chromium) ? browserOrPw.chromium : pw.chromium;
  return b.launch({
    executablePath: CHROME, headless: true,
    args: LAUNCH_ARGS.concat((opts && opts.args) || []),
  });
}

// Load the game, wait for boot, optionally start a run.
// Returns { port, page, browser, errors } — errors collects page console errors.
async function openGame(opts) {
  opts = opts || {};
  const query = opts.query !== undefined ? opts.query : '?lowfx=1';
  const readyMs = opts.readyMs || 600000; // boot builds the whole city on CPU
  const start = opts.start !== false;
  const srv = await serve(opts.root || ROOT, opts.port);
  const browser = await launch(pw, opts);
  let page;
  const errors = [];
  try {
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300));
    });
    await page.goto(`http://127.0.0.1:${srv.port}/index.html${query}`,
      { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction('window.ready === true', null,
      { timeout: readyMs, polling: 500 });
    const info = await page.evaluate(
      '({ city: !!(window.GH && GH.city), player: !!(window.GH && GH.player),' +
      ' missions: !!(window.GH && GH.missions), hud: !!(window.GH && GH.hud) })');
    if (!info.city) throw new Error('GH.city missing after boot');
    if (info.player === false) throw new Error('GH.player missing after boot');
    if (start) await page.evaluate('window.ghStart && window.ghStart()');
    return { srv, port: srv.port, browser, page, errors, info };
  } catch (e) {
    try { if (page) await page.context().browser().close(); } catch (e2) { /* keep */ }
    try { srv.close(); } catch (e2) { /* keep */ }
    throw e;
  }
}

// Advance the fixed-step sim n frames WITHOUT relying on rAF (works while the
// renderer is slow under SwiftShader; state.paused may stay false or true).
async function step(page, n) {
  await page.evaluate((k) => {
    for (let i = 0; i < k; i++) window.__demoStep(1 / 60);
  }, n);
}

// Screenshot helper (PNG into the given dir; returns the path).
async function shot(page, dir, name) {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, name.endsWith('.png') ? name : name + '.png');
  // SwiftShader renders slowly; screenshots can exceed the 30s default.
  await page.screenshot({ path: f, timeout: 120000, animations: 'disabled' });
  return f;
}

function loadavg() {
  try { return fs.readFileSync('/proc/loadavg', 'utf8').split(' ').slice(0, 3).join(' '); }
  catch (e) { return '?'; }
}

module.exports = {
  pw, ROOT, CHROME, serve, launch, openGame, step, shot, loadavg,
  exit: (code) => realExit(code === undefined ? 0 : code),
};
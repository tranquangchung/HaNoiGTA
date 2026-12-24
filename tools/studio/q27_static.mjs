// q27_static.mjs — LOI #27 diagnostic (NOT a regression tool): for each R17
// STUCK coordinate, dump what is physically there in THIS tree:
//   - city colliders within 10 m (id, AABB, blocks-at-ground?)
//   - nearest road edge/node: distance, kind, width, corridor half-width
//   - groundY / waterAt at the point
//   - pois within 30 m
//   - train corridors (for death-source checks)
// Run: node --no-warnings --experimental-loader ./tools/three_loader.mjs tools/studio/q27_static.mjs
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function fakeCtx() {
  const g = { addColorStop() {} };
  const ctx = {
    canvas: null,
    fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over',
    lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', font: '10px sans-serif',
    textAlign: 'start', textBaseline: 'alphabetic', shadowBlur: 0, shadowColor: '#000', shadowOffsetX: 0, shadowOffsetY: 0,
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, ellipse() {}, rect() {}, quadraticCurveTo() {}, bezierCurveTo() {},
    fill() {}, stroke() {}, clip() {},
    fillRect() {}, strokeRect() {}, clearRect() {}, fillText() {}, strokeText() {},
    translate() {}, rotate() {}, scale() {}, setTransform() {}, transform() {}, resetTransform() {},
    drawImage() {},
    createLinearGradient() { return g; }, createRadialGradient() { return g; }, createPattern() { return null; },
    measureText(s) { return { width: String(s).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }; },
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    getImageData(x, y, w, h) { return ctx.createImageData(w, h); },
    putImageData() {},
  };
  return ctx;
}
function fakeCanvas(w, h) {
  const c = { width: w || 300, height: h || 150, style: {} };
  c.getContext = () => fakeCtx();
  c.toDataURL = () => 'data:image/png;base64,';
  return c;
}
globalThis.document = {
  createElement(tag) {
    if (String(tag).toLowerCase() === 'canvas') return fakeCanvas();
    return { style: {}, appendChild() {}, addEventListener() {}, setAttribute() {} };
  },
  createElementNS(ns, tag) { return globalThis.document.createElement(tag); },
  body: { appendChild() {}, removeChild() {}, style: {} },
  addEventListener() {}, removeEventListener() {},
};
globalThis.window = globalThis;
globalThis.HTMLCanvasElement = function () {};
globalThis.OffscreenCanvas = undefined;

const THREE = await import('three');
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
const CITYMOD = await import(path.join(ROOT, 'src/world/20_city.js'));
const city = CITYMOD.buildCity(THREE, {});
const roads = city.roads, C = city.colliders;
const gy = (x, z) => (typeof city.groundY === 'function' ? city.groundY(x, z) : 0);
const box = (b) => '[' + [b.minx, b.minz, b.maxx, b.maxz].map((v) => +v.toFixed(2)).join(',')
  + '|y' + (b.miny === undefined ? '?' : +b.miny.toFixed(1)) + '-' + (b.maxy === undefined ? '?' : +b.maxy.toFixed(1)) + ']';
function blocks(b, x, z) {
  if (!(x >= b.minx && x <= b.maxx && z >= b.minz && z <= b.maxz)) return false;
  if (b.miny === undefined || b.maxy === undefined) return true;
  const ey0 = gy(x, z) + 0.05, ey1 = gy(x, z) + 1.75;
  return !(b.maxy < ey0 || b.miny > ey1);
}

// R18 census: ch1m5 x2 + ch10m50 vanished after the #29 fix (harness-starvation
// class) -> dropped. ch1m4 @630.5,-244.2 is the new R18 coord. ch6m28 uses the
// R18 coord (-350.3); the R17 one (-352.1) pins the same house 1405.
const PTS = [
  ['ch1m4', 630.5, -244.2],
  ['ch4m19', 1285.3, -160.0],
  ['ch6m28', 807.3, -350.3],
  ['ch8m39-A', 506.6, -109.5], ['ch8m39-B', 506.4, -110.9],
];

for (const [tag, x, z] of PTS) {
  console.log('=== ' + tag + ' (' + x + ',' + z + ') ===');
  console.log('  groundY=' + gy(x, z).toFixed(2)
    + (typeof city.waterAt === 'function' ? ' water=' + !!city.waterAt(x, z, Math.max(gy(x, z), 0.2)) : ''));
  // colliders within 10 m
  const near = (C.query(x, z, 10) || []).slice().sort((p, q) => {
    const dp = Math.hypot(Math.max(p.minx - x, 0, x - p.maxx), Math.max(p.minz - z, 0, z - p.maxz));
    const dq = Math.hypot(Math.max(q.minx - x, 0, x - q.maxx), Math.max(q.minz - z, 0, z - q.maxz));
    return dp - dq;
  });
  for (const b of near.slice(0, 8)) {
    const d = Math.hypot(Math.max(b.minx - x, 0, x - b.maxx), Math.max(b.minz - z, 0, z - b.maxz));
    console.log('  COL id=' + b.id + ' d=' + d.toFixed(2) + ' blocks=' + blocks(b, x, z) + ' ' + box(b));
  }
  // nearest edge + node
  let be = null, bd = 1e9;
  roads.edges.forEach((e, i) => {
    const A = roads.nodes[e.a], B = roads.nodes[e.b];
    const dx = B.x - A.x, dz = B.z - A.z;
    const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(A.x + dx * t - x, A.z + dz * t - z);
    if (d < bd) { bd = d; be = { i, e, t, x: A.x + dx * t, z: A.z + dz * t }; }
  });
  const hw = (be.e.w || 5) / 2 + 1.2;
  console.log('  EDGE#' + be.i + ' ' + be.e.a + '->' + be.e.b + ' kind=' + (be.e.kind || 'street')
    + ' w=' + (be.e.w || 5) + ' dist=' + bd.toFixed(2) + ' hw=' + hw.toFixed(2)
    + (bd <= hw ? '  ** INSIDE corridor **' : '  (outside corridor)'));
  let bn = null, bnd = 1e9;
  roads.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < bnd) { bnd = d; bn = { i, n }; } });
  console.log('  NODE#' + bn.i + ' (' + bn.n.x + ',' + bn.n.z + ') dist=' + bnd.toFixed(2));
  // pois within 30 m
  if (city.pois) for (const [k, v] of Object.entries(city.pois)) {
    const arr = Array.isArray(v) ? v : [v];
    for (const p of arr) {
      if (p && typeof p.x === 'number' && Math.hypot(p.x - x, (p.z || 0) - z) < 30)
        console.log('  POI ' + k + ' (' + p.x + ',' + p.z + ')');
    }
  }
}
console.log('=== collider 1405 exact ===');
const c1405 = C.items.find((b) => b.id === 1405);
console.log(c1405 ? box(c1405) : 'id 1405 not found (items=' + C.items.length + ')');
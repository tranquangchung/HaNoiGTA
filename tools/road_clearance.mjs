// road_clearance.mjs — LOI #27 regression guard: audit the road graph against
// the city collider registry, offline (no browser).
//
//   node --no-warnings --experimental-loader ./tools/three_loader.mjs tools/road_clearance.mjs
//
// Exit 0 = every road node and every road edge keeps a clear vehicle corridor;
// exit 1 = violations printed (node/edge index, collider id + AABB + Y span).
//
// Method (same semantics as the runtime collision, src/core/32_vehicles.js):
//  - node: disc r=2.2 m around the node must not overlap a solid collider.
//  - edge: the corridor slab (centerline +/- (edge.w/2 + 1.2 m vehicle margin))
//    sampled every 0.5 m must not overlap a solid collider.
//  - y-aware: a collider only blocks when its [miny,maxy] span overlaps the
//    vehicle band [city.groundY(x,z)+0.05, +1.75]. This is what keeps the
//    Long Bien bridge piers (tops y=8.7) from false-flagging the arterial on
//    the 9 m deck above them — decks pass, ground-level walls block.
// Any future city edit that puts a building/pole/wall on a road corridor
// fails here before it reaches a playtest round.
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// --- fake canvas 2D (same recipe as tools/story_city_test.mjs) -------------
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

const box = (b) => '[' + [b.minx, b.minz, b.maxx, b.maxz].map((v) => +v.toFixed(1)).join(',')
  + '|y' + (b.miny === undefined ? '?' : b.miny.toFixed(1)) + '-' + (b.maxy === undefined ? '?' : b.maxy.toFixed(1)) + ']';
// does collider b block a vehicle at point (x,z)? (y-aware, runtime semantics)
function blocks(b, x, z) {
  if (!(x >= b.minx && x <= b.maxx && z >= b.minz && z <= b.maxz)) return false;
  if (b.miny === undefined || b.maxy === undefined) return true; // unknown y: always blocks
  const ey0 = gy(x, z) + 0.05, ey1 = gy(x, z) + 1.75;
  return !(b.maxy < ey0 || b.miny > ey1);
}

const bad = [];
// nodes: 2.2 m disc
roads.nodes.forEach((n, i) => {
  for (const b of C.query(n.x, n.z, 2.2) || []) if (blocks(b, n.x, n.z)) bad.push('NODE ' + i + ' (' + n.x + ',' + n.z + ') in collider ' + b.id + ' ' + box(b));
});
// edges: width-aware corridor slab, 0.5 m sampling
roads.edges.forEach((e, i) => {
  const a = roads.nodes[e.a], b = roads.nodes[e.b];
  const L = Math.hypot(b.x - a.x, b.z - a.z);
  if (L < 1e-6) return;
  const n = Math.max(2, Math.ceil(L / 0.5)), hw = (e.w || 5) / 2 + 1.2, seen = new Set();
  for (let s = 0; s <= n; s++) {
    const t = s / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    for (const c of C.query(x, z, hw) || []) {
      if (seen.has(c.id) || !blocks(c, x, z)) continue;
      seen.add(c.id);
      bad.push('EDGE ' + i + ' (' + e.a + '->' + e.b + ' ' + e.kind + ' w' + (e.w || 5) + ') hits collider ' + c.id + ' ' + box(c) + ' near (' + x.toFixed(1) + ',' + z.toFixed(1) + ')');
    }
  }
});

console.log('road graph: ' + roads.nodes.length + ' nodes / ' + roads.edges.length + ' edges / ' + C.items.length + ' colliders');
if (bad.length) {
  console.log('VIOLATIONS (' + bad.length + '):');
  for (const r of bad) console.log('  ' + r);
  process.exit(1);
}
console.log('CLEAR: no collider inside any road corridor (y-aware, runtime collision semantics)');
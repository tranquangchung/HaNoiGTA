// bake_decor_tiles.mjs — I06 offline decor prebake (BACKLOG WAVE 4).
//
// Runs the REAL runtime placement math (segWays / chordsOf / placeItems exported
// from src/world/osm/decor.js, street profiles from profiles.js) over every slug
// in assets/osm/decor/index.json and writes the resolved instances to
// assets/osm/decor_tiles/<i>_<j>.json — final x,y,z,yaw,scale,color per kind,
// 2 decimals (<= 1 cm quantisation; the task spec mandates 2 decimals).
// decor.js then fetches ONE tile file per 500 m tile instead of spending ~15 s
// of main-thread CPU placing 69k items at boot. Same code path => same look.
//
// Node 16 has no fetch and the game's .js files are ESM without a root
// package.json, so this runs under the esm_js_loader.mjs hook (three/addons
// imports stub — geometry is never built offline):
//   node --experimental-loader ./tools/esm_js_loader.mjs ./tools/bake_decor_tiles.mjs [ROOT]
//
// Output: JSON summary on stdout (placement ms = the old preload CPU cost).
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';

const ROOT = path.resolve(process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), '..'));
const OSM = path.join(ROOT, 'src', 'world', 'osm');
const imp = (p) => import(pathToFileURL(p).href);

// --- THREE stub: Object3D/Matrix4 replicating three r170 updateMatrix()->compose
// bit-for-bit for Euler(x,y,z) order XYZ + scale (the bake path only ever sets
// rotation (0, yaw, 0), so the quaternion/trs arithmetic below mirrors three's
// exact operation order — any residual ulp noise vanishes in the 2-decimal round)
class M4 {
  constructor() { this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }
  clone() { const m = new M4(); m.elements = this.elements.slice(); return m; }
}
class Object3D {
  constructor() {
    const self = this;
    this.position = { x: 0, y: 0, z: 0, set(x, y, z) { self.position.x = x; self.position.y = y; self.position.z = z; } };
    this.rotation = { x: 0, y: 0, z: 0, set(x, y, z) { self.rotation.x = x; self.rotation.y = y; self.rotation.z = z; } };
    this.scale = { x: 1, y: 1, z: 1, setScalar(s) { self.scale.x = s; self.scale.y = s; self.scale.z = s; } };
    this.matrix = new M4();
  }
  updateMatrix() {
    // three: Quaternion.setFromEuler (XYZ) then Matrix4.compose — same ops, same order
    const x = this.rotation.x, y = this.rotation.y, z = this.rotation.z;
    const c1 = Math.cos(x / 2), c2 = Math.cos(y / 2), c3 = Math.cos(z / 2);
    const s1 = Math.sin(x / 2), s2 = Math.sin(y / 2), s3 = Math.sin(z / 2);
    const qx = s1 * c2 * c3 + c1 * s2 * s3;
    const qy = c1 * s2 * c3 - s1 * c2 * s3;
    const qz = c1 * c2 * s3 + s1 * s2 * c3;
    const qw = c1 * c2 * c3 - s1 * s2 * s3;
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2;
    const yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    const sx = this.scale.x, sy = this.scale.y, sz = this.scale.z;
    const te = this.matrix.elements;
    te[0] = (1 - (yy + zz)) * sx; te[4] = (xy - wz) * sx; te[8] = (xz + wy) * sx;
    te[1] = (xy + wz) * sy; te[5] = (1 - (xx + zz)) * sy; te[9] = (yz - wx) * sy;
    te[2] = (xz - wy) * sz; te[6] = (yz + wx) * sz; te[10] = (1 - (xx + yy)) * sz;
    te[3] = 0; te[7] = 0; te[11] = 0;
    te[12] = this.position.x; te[13] = this.position.y; te[14] = this.position.z; te[15] = 1;
  }
}
const THREE_STUB = { Object3D };

const r2 = (v) => { const r = Math.round(v * 100) / 100; return r === 0 ? 0 : r; };
// matrix + tint -> [x, y, z, yaw, scale, color|null] at 2 decimals.
// Column 0 of Ry(yaw)*S(s) is (cos*s, 0, -sin*s): scale = |col0|, yaw = atan2(te[8], te[0]).
function decompose(m, c) {
  const e = m.elements;
  const s = Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]);
  const yaw = Math.atan2(e[8], e[0]);
  return [r2(e[12]), r2(e[13]), r2(e[14]), r2(yaw), r2(s), c];
}

const decor = await imp(path.join(OSM, 'decor.js'));
const { segWays, chordsOf, placeItems } = decor;
// The runtime feeds profiles.js from assets/osm/streets.json (index.js:262
// setStreetIndex) before placing anything — the bake must do the same or
// streetNames()/streetLines() are empty and every slug comes out nosegs.
const profiles = await imp(path.join(OSM, 'profiles.js'));
profiles.setStreetIndex(JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'osm', 'streets.json'), 'utf8')));

const t0 = Date.now();
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'osm', 'decor', 'index.json'), 'utf8'));
const slugsAll = Array.isArray(man) ? man : (man && man.slugs) || [];
const slugs = slugsAll.filter((s) => typeof s === 'string' && /^[a-z0-9_-]{1,64}$/.test(s));

const tiles = new Map(); // "i,j" -> { kind -> rows[] }  (merged across slugs, like the old runtime byTile)
let rawItems = 0, instances = 0, nosegs = 0, badshape = 0, placedSlugs = 0, msPlace = 0;

for (const slug of slugs) {
  let data;
  try { data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'osm', 'decor', slug + '.json'), 'utf8')); }
  catch (e) { badshape++; continue; } // missing/broken file => no decor for that street
  const items = Array.isArray(data) ? data : (data && data.items);
  if (!Array.isArray(items)) { badshape++; continue; }
  const tp = Date.now();
  const segs = [];
  for (const w of segWays(slug.replace(/-/g, ' '))) for (const c of chordsOf(w)) segs.push(c);
  if (!segs.length) { nosegs++; continue; }
  const byTile = new Map();
  placeItems(THREE_STUB, segs, items, byTile);
  msPlace += Date.now() - tp;
  rawItems += items.length; placedSlugs++;
  for (const [key, cell] of byTile) {
    let t = tiles.get(key);
    if (!t) { t = {}; tiles.set(key, t); }
    for (const kind of Object.keys(cell)) {
      const rows = t[kind] || (t[kind] = []);
      for (const { m, c } of cell[kind]) { rows.push(decompose(m, c)); instances++; }
    }
  }
}

const outDir = path.join(ROOT, 'assets', 'osm', 'decor_tiles');
fs.mkdirSync(outDir, { recursive: true });
let bytes = 0;
for (const [key, kinds] of tiles) {
  const [i, j] = key.split(',');
  const txt = JSON.stringify({ i: +i, j: +j, kinds });
  fs.writeFileSync(path.join(outDir, i + '_' + j + '.json'), txt);
  bytes += txt.length;
}

console.log(JSON.stringify({
  slugs: slugs.length, placedSlugs, nosegs, badshape,
  rawItems, instances, skippedItems: rawItems - instances,
  tileFiles: tiles.size, bytes,
  msPlacement: msPlace, msTotal: Date.now() - t0,
}));
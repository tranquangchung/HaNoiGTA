// 20_city.js — Hanoi static city: terrain, water, landmarks, districts, roads, colliders.
// export buildCity(THREE, opts) -> city. Deterministic (mulberry32).
// No top-level side effects. Coordinates: x east(+), z south(+), y up. Ground flat y=0.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Water } from 'three/addons/objects/Water.js';
import { KIT, LAYOUT, mulberry32, clamp, lerp } from '../core/00_const.js';
import { makeTextures, makePBR } from './21_textures.js';

const TAU = Math.PI * 2;

function pt3(v) {
  if (Array.isArray(v)) return [v[0] || 0, v[1] || 0, v[2] || 0];
  return [v.x || 0, v.y || 0, v.z || 0];
}

// ---- SpatialHash: grid-bucketed AABB colliders (contract: add/query/remove) ----
export class SpatialHash {
  constructor(cell = 24) {
    this.cell = cell;
    this.map = new Map();   // "cx,cz" -> [aabb]
    this.items = [];        // all aabb {minx,miny,minz,maxx,maxy,maxz,id}
    this._nid = 0;          // id source, keeps ids unique after remove()
  }
  add(min, max, name) {                 // name: what the crash message calls it
    const a = pt3(min), b = pt3(max);
    const it = {
      id: this._nid++,
      minx: Math.min(a[0], b[0]), maxx: Math.max(a[0], b[0]),
      miny: Math.min(a[1], b[1]), maxy: Math.max(a[1], b[1]),
      minz: Math.min(a[2], b[2]), maxz: Math.max(a[2], b[2]),
    };
    if (name) it.name = name;
    this.items.push(it);
    const c = this.cell;
    const x0 = Math.floor(it.minx / c), x1 = Math.floor(it.maxx / c);
    const z0 = Math.floor(it.minz / c), z1 = Math.floor(it.maxz / c);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const k = cx + ',' + cz;
      let arr = this.map.get(k);
      if (!arr) { arr = []; this.map.set(k, arr); }
      arr.push(it);
    }
    return it;
  }
  // remove an item added earlier (e.g. clutter colliders of a rebuilt crowd);
  // idempotent; does not touch ids already handed out
  remove(it) {
    if (!it || it.__rm) return;
    it.__rm = 1;
    const k = this.items.indexOf(it);
    if (k >= 0) this.items.splice(k, 1);
    const c = this.cell;
    for (let cx = Math.floor(it.minx / c); cx <= Math.floor(it.maxx / c); cx++)
      for (let cz = Math.floor(it.minz / c); cz <= Math.floor(it.maxz / c); cz++) {
        const arr = this.map.get(cx + ',' + cz);
        if (!arr) continue;
        const j = arr.indexOf(it);
        if (j >= 0) arr.splice(j, 1);
      }
  }
  query(x, z, r = 0) {
    const c = this.cell, out = [], seen = new Set();
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const arr = this.map.get(cx + ',' + cz);
      if (!arr) continue;
      for (const it of arr) {
        if (seen.has(it.id)) continue;
        seen.add(it.id);
        if (x + r >= it.minx && x - r <= it.maxx && z + r >= it.minz && z - r <= it.maxz) out.push(it);
      }
    }
    return out;
  }
}

// ---- geometry helpers (all pure; THREE passed in) ----
function tools(THREE) {
  const matCache = new Map();
  function mat(hex, emissive = 0x000000, ds = false) {
    const k = hex + '|' + emissive + '|' + (ds ? 1 : 0);
    let m = matCache.get(k);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92, metalness: 0.0 });
      if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 1.0; }
      if (ds) m.side = THREE.DoubleSide;
      matCache.set(k, m);
    }
    return m;
  }
  const vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 });
  const vmatDS = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  // sign/shutter bands: lit like paint (was MeshBasic — glowed flat at night)
  const vmatLit = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.05 });

  // vertex colors are LINEAR in three.js. The raw hex/255 write treats sRGB
  // values as linear (the original city look); the landmark sections (chua /
  // den / cau) raise the flag via T.srgb(true) while drawing so only they get
  // the sRGB-correct setHex() colours — houses and streets stay byte-identical
  // to the old build.
  let paintSRGB = false;
  const _pc = new THREE.Color();
  function paint(g, hex) {
    let r, gg, b;
    if (paintSRGB) { _pc.setHex(hex); r = _pc.r; gg = _pc.g; b = _pc.b; }
    else { r = (hex >> 16 & 255) / 255; gg = (hex >> 8 & 255) / 255; b = (hex & 255) / 255; }
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = r; arr[i * 3 + 1] = gg; arr[i * 3 + 2] = b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  }
  function box(w, h, d, x, y, z, hex, ry = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return paint(g, hex);
  }
  function cyl(rt, rb, h, seg, x, y, z, hex, ry = 0) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return paint(g, hex);
  }
  // triangular prism (pediments, gable roofs): triangle w wide, h tall, depth d, along z
  function prism(w, h, d, x, y, z, hex, ry = 0) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return paint(g, hex);
  }
  // Cut a polyline into steps of 20 m at most. A 574 m street made of two huge
  // thin triangles lost depth precision in some frames: half the asphalt sank
  // under the pavement tiles and the street blinked.
  function shortSteps(pts, ws, ys) {
    const P = [], W = [], Y = [], w = (i) => (typeof ws === 'number' ? ws : ws[i]), y = (i) => (typeof ys === 'number' ? ys : ys[i]);
    for (let i = 0; i < pts.length; i++) {
      P.push(pts[i]); W.push(w(i)); Y.push(y(i));
      if (i === pts.length - 1) break;
      const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        W.push(w(i) + (w(i + 1) - w(i)) * t); Y.push(y(i) + (y(i + 1) - y(i)) * t);
      }
    }
    return { pts: P, ws: W, ys: Y };
  }
  // flat ribbon along polyline in XZ. pts=[[x,z]..], ws=halfWidth (num|arr), ys=y (num|arr)
  function ribbon(pts, ws, ys, hex) {
    ({ pts, ws, ys } = shortSteps(pts, ws, ys));
    const n = pts.length;
    const W = (i) => (typeof ws === 'number' ? ws : ws[i]);
    const Y = (i) => (typeof ys === 'number' ? ys : ys[i]);
    const pos = new Float32Array(n * 2 * 3);
    const nor = new Float32Array(n * 2 * 3);
    const idx = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
      let dx = pb[0] - pa[0], dz = pb[1] - pa[1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      const px = -dz, pz = dx, w = W(i), y = Y(i);
      pos[i * 6] = p[0] + px * w; pos[i * 6 + 1] = y; pos[i * 6 + 2] = p[1] + pz * w;
      pos[i * 6 + 3] = p[0] - px * w; pos[i * 6 + 4] = y; pos[i * 6 + 5] = p[1] - pz * w;
      for (let k = 0; k < 2; k++) { nor[i * 6 + k * 3 + 1] = 1; }
      if (i < n - 1) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(idx);
    return paint(g, hex);
  }
  // UV ribbon for textured roads/sidewalks: u = metres/tile across, v = metres/tile along
  function ribbonUV(pts, ws, ys, tile) {
    ({ pts, ws, ys } = shortSteps(pts, ws, ys));
    const n = pts.length;
    const W = (i) => (typeof ws === 'number' ? ws : ws[i]);
    const Y = (i) => (typeof ys === 'number' ? ys : ys[i]);
    const pos = new Float32Array(n * 2 * 3);
    const nor = new Float32Array(n * 2 * 3);
    const uvs = new Float32Array(n * 2 * 2);
    const idx = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
      let dx = pb[0] - pa[0], dz = pb[1] - pa[1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      const px = -dz, pz = dx, w = W(i), y = Y(i);
      pos[i * 6] = p[0] + px * w; pos[i * 6 + 1] = y; pos[i * 6 + 2] = p[1] + pz * w;
      pos[i * 6 + 3] = p[0] - px * w; pos[i * 6 + 4] = y; pos[i * 6 + 5] = p[1] - pz * w;
      for (let k = 0; k < 2; k++) { nor[i * 6 + k * 3 + 1] = 1; }
      uvs[i * 4] = 0; uvs[i * 4 + 1] = acc / tile;
      uvs[i * 4 + 2] = (2 * w) / tile; uvs[i * 4 + 3] = acc / tile;
      if (i < n - 1) {
        acc += Math.hypot(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1]);
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    g.setIndex(idx);
    return g;
  }
  // flat convex-hull polygon (fan from centroid, planar UVs) for junction
  // plates on diagonal arms — one piece, no overlapping coplanar quads
  function hullUV(pts, y, tile) {
    const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    lo.pop(); up.pop();
    const H = lo.concat(up);
    if (H.length < 3) return null;
    let s = 0;
    for (let i = 0; i < H.length; i++) { const a = H[i], b = H[(i + 1) % H.length]; s += a[0] * b[1] - b[0] * a[1]; }
    if (s > 0) H.reverse();                       // clockwise in (x,z): fan faces +Y
    let cx = 0, cz = 0;
    for (const p of H) { cx += p[0]; cz += p[1]; }
    cx /= H.length; cz /= H.length;
    const pos = [cx, y, cz], nor = [0, 1, 0], uvs = [cx / tile, cz / tile], idx = [];
    for (const p of H) { pos.push(p[0], y, p[1]); nor.push(0, 1, 0); uvs.push(p[0] / tile, p[1] / tile); }
    for (let i = 0; i < H.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % H.length));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    return g;
  }
  // dashed center line along polyline
  function dashes(pts, hex, y, dash = 3, gap = 3.4, w = 0.16) {
    const gs = [];
    let acc = 0, on = false, run = [];
    const flush = () => { if (run.length > 1) gs.push(ribbon(run, w, y, hex)); run = []; };
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const segL = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let t = 0;
      while (t < segL) {
        const step = 0.8;
        const x = a[0] + (b[0] - a[0]) * (t / segL), z = a[1] + (b[1] - a[1]) * (t / segL);
        const phase = acc % (dash + gap);
        const want = phase < dash;
        if (want !== on) { flush(); on = want; }
        if (on) run.push([x, z]);
        t += step; acc += step;
      }
    }
    flush();
    if (!gs.length) return null;
    return mergeGeometries(gs, false);
  }
  // sagging wire between two XZ points at height y, into a line-segment position array
  function wire(arr, x0, z0, x1, z1, y, sag, segs = 6) {
    let px = x0, py = y, pz = z0;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const x = lerp(x0, x1, t), z = lerp(z0, z1, t);
      const yy = y - sag * 4 * t * (1 - t);
      arr.push(px, py, pz, x, yy, z);
      px = x; py = yy; pz = z;
    }
  }
  // InstancedMesh from a transform list: {x,y,z,ry,rx,rz,sx,sy,sz,c}
  function makeInst(geo, material, list) {
    if (!list.length) return null;
    const m = new THREE.InstancedMesh(geo, material, list.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    let hasC = false;
    for (const it of list) if (it.c !== undefined && it.c !== null) { hasC = true; break; }
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      e.set(it.rx || 0, it.ry || 0, it.rz || 0);
      q.setFromEuler(e);
      p.set(it.x, it.y || 0, it.z);
      s.set(it.sx !== undefined ? it.sx : (it.s !== undefined ? it.s : 1),
            it.sy !== undefined ? it.sy : (it.s !== undefined ? it.s : 1),
            it.sz !== undefined ? it.sz : (it.s !== undefined ? it.s : 1));
      M.compose(p, q, s);
      m.setMatrixAt(i, M);
      if (hasC) m.setColorAt(i, col.setHex(it.c !== undefined && it.c !== null ? it.c : 0xffffff));
    }
    m.instanceMatrix.needsUpdate = true;
    if (hasC && m.instanceColor) m.instanceColor.needsUpdate = true;
    m.frustumCulled = false;
    return m;
  }
  const unitBox = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; })();
  const unitCyl = (() => { const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 8); g.translate(0, 0.5, 0); return g; })();
  return { mat, vmat, vmatDS, vmatLit, paint, box, cyl, prism, ribbon, ribbonUV, hullUV, dashes, wire, makeInst, unitBox, unitCyl,
    srgb: (v) => { paintSRGB = v; } };   // landmark sections toggle the sRGB paint mode
}

function shade(hex, f) {
  const r = clamp(Math.round(((hex >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((hex >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((hex & 255) * f), 0, 255);
  return (r << 16) | (g << 8) | b;
}
function angDiff(a, b) {
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return Math.abs(d);
}

// ============================================================================
// Camera layer for "seen by the main camera, NOT by the lake mirror" (the
// Water.js mirror camera only renders layer 0). See gateReflection below.
export const NO_REFLECT_LAYER = 5;

export function buildCity(THREE, opts = {}) {
  const seed = opts.seed === undefined ? 20261208 : opts.seed;
  const rng = mulberry32(seed);
  const T = tools(THREE);
  const TX = makeTextures(THREE);
  const PBR = makePBR(THREE);   // CC0 Poly Haven sets (assets/pbr, see assets/CREDITS.md)
  // asphalt_proc = re-synthesized asphalt (the CC0 asphalt_02 photo bakes long
  // black crack lines into diffuse+AO; checklist shot 1 forbids road cracks)
  const pAsph = PBR.set('asphalt_proc'), pPave = PBR.set('brick_pavement_02');
  const pWood = PBR.set('wood_planks_dirt'), pRust = PBR.set('rusty_metal_sheet');
  const pCorr = PBR.set('rusty_corrugated_iron'), pConc = PBR.set('concrete_floor_damaged_01');
  const pPlas = PBR.set('worn_plaster_wall');
  // road + sidewalk PBR materials (wet-road night hook mutates roadMat).
  // LOI #51: no map in the constructor — attachTo() binds each map only once
  // its jpg has decoded, so until then the surfaces show a flat tone-correct
  // color instead of sampling an empty texture (the black-road bug).
  const roadMat = new THREE.MeshStandardMaterial({
    color: pAsph.flat, roughness: 1.0, metalness: 0.0,
  });
  pAsph.attachTo(roadMat, 0xffffff);
  const paveMat = new THREE.MeshStandardMaterial({
    color: pPave.flat, roughness: 1.0, metalness: 0.0,
  });
  // the brick_pavement_02 photo is dark: a tint above 1 lifts it to read as stone, also at dusk
  pPave.attachTo(paveMat, new THREE.Color(1.5, 1.36, 1.15));
  const group = new THREE.Group();
  group.name = 'city';
  const colliders = new SpatialHash(opts.cell || 24);
  const L = LAYOUT;
  const riverX = (z) => clamp(1150 + L.river.bend * Math.sin((z - L.longBien.z) / 480), 1040, 1260);
  const RIVER_HW = 110;

  // instance-transform lists (filled by district builders, instanced at the end)
  const LI = {
    facade: [], band: [], parapet: [], balcony: [], plant: [], awning: [],
    cart: [], motor: [], wpole: [], treeT: [], treeC: [], willT: [], willC: [],
    cap: [], podium: [], pier: [], sleeper: [], stool: [], jpole: [],
    roofC: [], roofT: [], tank: [], shop: [], goods: [], awPost: [],
    kapokT: [], kapokF: [], rpost: [], crop: [], bush: [],
  };
  const flat = [];       // painted static geos -> one vertex-color mesh
  const flatDS = [];     // ribbon-ish geos -> DoubleSide vertex-color mesh
  const boatFB = [];     // task-5: sampan boxes -> fallback mesh, swapped for GLB boats
  const boatSpots = [];  // task-5: mooring spots for the wooden-boat GLB instances
  const roadG = [];      // UV road ribbons -> one asphalt-textured mesh
  const walkG = [];      // UV sidewalk ribbons -> one tiled-texture mesh
  const lightsPoles = [];
  const waters = [];
  const pois = {};

  function addBoxCol(x, z, w, d, h, y0 = 0, ry = 0, name = '') {
    const c = Math.abs(Math.cos(ry || 0)), s = Math.abs(Math.sin(ry || 0));
    const ex = (w / 2) * c + (d / 2) * s, ez = (w / 2) * s + (d / 2) * c;
    const it = colliders.add([x - ex, y0, z - ez], [x + ex, y0 + h, z + ez]);
    if (it && (name || h >= 3)) it.name = name || 'tòa nhà';        // q49: named crash toast "Đâm vào tòa nhà"
    if (y0 === 0 && h > 4 && ex > 1 && ez > 1) houses.push([x - ex, x + ex, z - ez, z + ez, h]);
  }
  const houses = [];
  let slits = 0;
  // water-fix: SpatialHash items use lowercase keys (minx/maxx/minz/maxz) but
  // normAABB() in 32_vehicles.js only reads Box3 / x0 / minX styles, so plain
  // colliders are dead until that bug is fixed. aliasCol() stamps the minX/...
  // aliases on WATER-BOUNDARY colliders only (rims, banks, crossing rails) so
  // water stays impassable regardless of the fix; harmless once normAABB learns
  // the lowercase keys too.
  function aliasCol(it) {
    if (it) { it.minX = it.minx; it.minZ = it.minz; it.maxX = it.maxx; it.maxZ = it.maxz; }
    return it;
  }
  function waterCol(x0, z0, x1, z1, yTop) {
    const it = aliasCol(colliders.add(
      [Math.min(x0, x1), -1, Math.min(z0, z1)],
      [Math.max(x0, x1), yTop === undefined ? 1.5 : yTop, Math.max(z0, z1)]));
    if (it) it.name = 'bờ nước';        // q49: named crash toast "Đâm vào bờ nước"
    return it;
  }
  function meshOf(geos, ds, nm) {
    if (!geos.length) return null;
    for (const g of geos) {
      if (g.attributes.uv) g.deleteAttribute('uv');                       // vertexColors only
      if (!g.index) {                                                     // normalize: all indexed
        const n = g.attributes.position.count;
        const idx = (n > 65535 ? Uint32Array : Uint16Array).from({ length: n }, (_, i) => i);
        g.setIndex(new THREE.BufferAttribute(idx, 1));
      }
      if (!g.attributes.normal) g.computeVertexNormals();                  // attribute sets must match
      if (!g.attributes.color) {                                           // vmat needs vertex colors
        const n = g.attributes.position.count;
        const col = new Float32Array(n * 3).fill(1);
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
    }
    const merged = mergeGeometries(geos, false);
    if (!merged) { console.warn('20_city: merge failed, skipping', geos.length, 'geos'); return null; }
    const m = new THREE.Mesh(merged, ds ? T.vmatDS : T.vmat);
    m.name = nm || 'flat';   // coplanar_test.py names layers by mesh name
    group.add(m);
    return m;
  }
  // normalize (drop uv, synthesize index) then merge — returns geometry or null; for instancing
  function mergeAll(gs) {
    for (const g of gs) {
      if (g.attributes.uv) g.deleteAttribute('uv');
      if (!g.index) {
        const n = g.attributes.position.count;
        const idx = (n > 65535 ? Uint32Array : Uint16Array).from({ length: n }, (_, i) => i);
        g.setIndex(new THREE.BufferAttribute(idx, 1));
      }
    }
    return mergeGeometries(gs, false);
  }
  // low-roughness standard water with animated normal map + sky env reflection
  function waterMat(THREE_, hex, op) {
    const m = new THREE.MeshStandardMaterial({
      color: hex, roughness: 0.13, metalness: 0.08,
      side: THREE_.DoubleSide,
      normalMap: TX.waterN, normalScale: new THREE.Vector2(0.38, 0.38),
      envMapIntensity: 1.15,
    });
    if (op < 1) { m.transparent = true; m.opacity = op; }
    return m;
  }
  // merge UV ribbons (same attribute sets) into one textured mesh
  function meshUV(gs, material, nm) {
    if (!gs.length) return null;
    const merged = mergeGeometries(gs, false);
    if (!merged) { console.warn('20_city: UV merge failed, skipping', gs.length, 'geos'); return null; }
    const m = new THREE.Mesh(merged, material);
    m.name = nm || 'uv';   // coplanar_test.py names layers by mesh name
    group.add(m);
    return m;
  }
  function quadWall(x0, z0, x1, z1, yTop, yBot, hex) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(
      new Float32Array([x0, yTop, z0, x1, yTop, z1, x1, yBot, z1, x0, yBot, z0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return T.paint(g, hex === undefined ? KIT.curb : hex);
  }
  // stone rim wall around an ellipse + colliders; optional walkable gap (bridge/causeway)
  function rimWall(cx, cz, rx, rz, n, gapA, gapW) {
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU, a1 = ((k + 1) / n) * TAU, am = (a0 + a1) / 2;
      if (gapA !== null && angDiff(am, gapA) < gapW) continue;
      const x0 = cx + Math.cos(a0) * rx, z0 = cz + Math.sin(a0) * rz;
      const x1 = cx + Math.cos(a1) * rx, z1 = cz + Math.sin(a1) * rz;
      flatDS.push(quadWall(x0, z0, x1, z1, 0.06, -0.7));
      // no collider here: the box around a 30 m slanted chord was an invisible
      // wall up to 9 m inland; the fine shoreRing() below keeps people dry
    }
  }

  // ---- water bodies (y=-0.4, animated) + beds (y=-1.8) ----
  function waterDisc(cx, cz, rx, rz, rings, segs, hex, op) {
    const pos = [cx, 0, cz], idx = [];
    for (let r = 1; r <= rings; r++) {
      const f = r / rings;
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * TAU;
        pos.push(cx + Math.cos(a) * rx * f, 0, cz + Math.sin(a) * rz * f);
      }
    }
    for (let s = 0; s < segs; s++) idx.push(0, 1 + (s + 1) % segs, 1 + s);
    for (let r = 0; r < rings - 1; r++) {
      const r0 = 1 + r * segs, r1 = 1 + (r + 1) * segs;
      for (let s = 0; s < segs; s++) {
        const s2 = (s + 1) % segs;
        // winding must match the center fan (up-facing); reversed winding made
        // DoubleSide flip normals (dark ring) and FrontSide cull the band
        idx.push(r0 + s, r0 + s2, r1 + s, r0 + s2, r1 + s2, r1 + s);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    // fan + band windings disagree; computeVertexNormals bakes -Y into the band
    // (dark ring artifact). Force flat up-normals: water is a flat shaded sheet.
    const nor = new Float32Array(pos.length);
    for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    // planar UVs in metres/6 for the animated normal map
    const uvs = new Float32Array((pos.length / 3) * 2);
    for (let i = 0, v = 0; i < pos.length; i += 3, v += 2) {
      uvs[v] = pos[i] / 6; uvs[v + 1] = pos[i + 2] / 6;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const m = waterMat(THREE, hex, op);
    // round-4: the old mirror-glass override (rough 0.05 / metal 0.45 / env 2.6)
    // turned these discs into white sky mirrors at grazing angles ("a white
    // flooded puddle"). Water.js carries the reflection role for Hoan Kiem now;
    // these discs (fallback lake, West Lake) only need a soft sheen.
    m.roughness = 0.24;
    m.metalness = 0.12;
    m.envMapIntensity = 0.9;
    m.normalScale.set(0.35, 0.35);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.y = -0.4;
    mesh.userData.noCast = true;                 // water never casts (receive only)
    group.add(mesh);
    waters.push({ g, amp: 0.06, f1: 0.05, f2: 0.033, sp1: 1.15, sp2: 0.85, ph: rng() * TAU });
    return mesh;
  }
  function riverWater() {
    // code53: keep this rng() draw — dropping it would shift every downstream
    // random prop (colliders hash must stay identical apart from new objects)
    const ph = rng();
    const HW = RIVER_HW + 6;               // water reaches the revetment berm
    const cols = [-1, -0.34, 0.34, 1], w = cols.length;
    const z0 = -1240, z1 = 1240, step = 40;
    const nz = Math.floor((z1 - z0) / step);
    // ribbon built in the XY plane (local y = -world z) so Water.js can take it
    // with the same rotation as the lake disc
    const pos = [], idx = [], uvs = [];
    for (let i = 0; i <= nz; i++) {
      const z = z0 + i * step, xc = riverX(z);
      for (const c of cols) {
        const wx = xc + c * HW;
        pos.push(wx, -z, 0); uvs.push(wx / 6, z / 6);
      }
    }
    for (let i = 0; i < nz; i++) for (let j = 0; j < w - 1; j++) {
      const a = i * w + j;
      idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    // code53 VIEC #2: the Red River gets the Hoan Kiem recipe — Water.js planar
    // reflector + gated mirror + murky patch — recolored to silt red-brown with
    // ripples and a slight sky reflection
    let mesh = null;
    try {
      mesh = new Water(g, {
        textureWidth: 512, textureHeight: 512, waterNormals: TX.waterN,
        sunDirection: new THREE.Vector3(0.35, 0.75, 0.25).normalize(),
        sunColor: 0xb0a688, waterColor: new THREE.Color(0x7a4630),
        distortionScale: 1.2, alpha: 0.96, fog: true,
      });
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.02;
      mesh.material.uniforms.size.value = 14;   // ~8 m ripple tile at world scale
      mesh.material.transparent = true;
      {
        const fs = mesh.material.fragmentShader;
        const fs2 = fs.replace(
          /vec3 albedo = mix\(.*?\);/s,
          'vec3 murky = reflectionSample * ( waterColor * 1.5 + vec3( 0.05 ) );\n' +
          '\t\t\t\tvec3 albedo = mix( ( sunColor * diffuseLight * 0.3 + scatter ) * getShadowMask(), ' +
          '( vec3( 0.06, 0.035, 0.02 ) + murky * 0.9 + murky * specularLight * 0.5 ), reflectance * 0.88 );');
        if (fs2 !== fs) { mesh.material.fragmentShader = fs2; mesh.material.needsUpdate = true; }
      }
      mesh.userData.noCast = true;
      gateReflection(mesh, (p) => Math.abs(p.x - riverX(p.z)) < 420);
      group.add(mesh);
    } catch (e) {
      console.warn('20_city: Water.js river failed, flat sheet fallback', e);
      mesh = null;
    }
    if (!mesh) {
      // fallback: the old animated flat sheet (XZ plane). y=+0.06 (above the
      // grass sheet): if the ground hole fails to triangulate the river still
      // reads as water instead of a flat grass field
      const pos2 = [], idx2 = [];
      for (let i = 0; i <= nz; i++) {
        const z = z0 + i * step, xc = riverX(z);
        for (const c of cols) pos2.push(xc + c * HW, 0, z);
      }
      for (let i = 0; i < nz; i++) for (let j = 0; j < w - 1; j++) {
        const a = i * w + j;
        idx2.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
      }
      const g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3));
      g2.setIndex(idx2);
      g2.computeVertexNormals();
      const uvs2 = new Float32Array((pos2.length / 3) * 2);
      for (let i = 0, v = 0; i < pos2.length; i += 3, v += 2) {
        uvs2[v] = pos2[i] / 6; uvs2[v + 1] = pos2[i + 2] / 6;
      }
      g2.setAttribute('uv', new THREE.BufferAttribute(uvs2, 2));
      mesh = new THREE.Mesh(g2, waterMat(THREE, 0x7a4630, 1));
      mesh.position.y = 0.06;
      mesh.userData.noCast = true;
      group.add(mesh);
      waters.push({ g: g2, amp: 0.09, f1: 0.03, f2: 0.02, sp1: 0.9, sp2: 1.3, ph });
    }
    // green sandbars along the banks, planted with corn / banana clumps
    const barGeo = new THREE.CircleGeometry(1, 14);
    barGeo.rotateX(-Math.PI / 2);
    const bars = [];
    for (let k = 0; k < 9; k++) {
      const z = -1050 + k * 250 + rng() * 120;
      const xc = riverX(z);
      const side = k % 2 ? 1 : -1;
      const bx = xc + side * (RIVER_HW * (0.62 + rng() * 0.24));
      const rx = 14 + rng() * 22, rz = 26 + rng() * 40;
      const bg = barGeo.clone();
      bg.scale(rx, 1, rz);
      bg.translate(bx, 0.18, z);   // above the +0.06 water sheet (amp 0.09 waves)
      // srgb(true): linear paint made the sand read as a white/cream disc in
      // the brown river (player report) — show the authored hex instead
      T.srgb(true);
      flat.push(T.paint(bg, k % 3 ? 0xb39a6e : 0xc0aa7d));   // sand bars, not grass
      T.srgb(false);
      bars.push({ bx, z, rx, rz });
    }
    for (const b of bars) {
      const n = Math.min(30, 8 + ((b.rx * b.rz) / 55) | 0);
      for (let c = 0; c < n; c++)
        LI.crop.push({
          // y 0.24 (was 0.22): the clump's down-facing base cap sits ~0.02 s above
          // the instance origin; at 0.22 it landed 11-15 mm over the 0.18 sand bar
          // -> flagged coplanar pair. 0.24 keeps >= 28 mm clear (code35 round 2).
          x: b.bx + (rng() - 0.5) * b.rx * 1.35, y: 0.24, z: b.z + (rng() - 0.5) * b.rz * 1.35,
          ry: rng() * TAU, s: 0.8 + rng() * 0.7,
          c: rng() < 0.45 ? 0xb8a83f : (rng() < 0.5 ? 0x4c8a3f : 0x5d7a3a),
        });
      // code53 VIEC #2: reed grass (cỏ lau) stands on the bars — sin-hash
      // scatter so the rng() stream stays untouched; merged into flat
      const nr = 9 + ((b.rx * 7) | 0) % 9;
      T.srgb(true);   // reed hexes are sRGB intent; paint() defaults to linear
      for (let k = 0; k < nr; k++) {
        const h1 = Math.abs(Math.sin(k * 12.9898 + b.z * 0.137) * 43758.5453) % 1;
        const h2 = Math.abs(Math.sin(k * 39.425 + b.bx * 0.071) * 24634.6345) % 1;
        const rx2 = b.bx + (h1 - 0.5) * b.rx * 1.1, rz2 = b.z + (h2 - 0.5) * b.rz * 1.1;
        const hh = 1.1 + h1 * 1.2;
        flat.push(T.box(0.09, hh, 0.09, rx2, 0.18 + hh / 2, rz2, 0x8f9a62));
        flat.push(T.box(0.18, 0.6, 0.18, rx2, 0.18 + hh + 0.2, rz2, 0xcbb27a));
      }
      T.srgb(false);
    }
  }
  function bedDisc(cx, cz, rx, rz, hex) {
    const g = new THREE.CircleGeometry(1, 48);
    g.rotateX(-Math.PI / 2);
    g.scale(rx, 1, rz);
    g.translate(cx, -1.8, cz);
    flat.push(T.paint(g, hex));
  }

  // ---- ground plane with holes for the three water bodies ----
  (function ground() {
    const GX0 = -1550, GX1 = 1950, GZ0 = -1250, GZ1 = 1250;
    const sh = new THREE.Shape();
    sh.moveTo(GX0, -GZ0); sh.lineTo(GX1, -GZ0); sh.lineTo(GX1, -GZ1); sh.lineTo(GX0, -GZ1); sh.closePath();
    const hLake = new THREE.Path();
    hLake.absellipse(L.lake.x, -L.lake.z, L.lake.rx, L.lake.rz, 0, TAU, true);
    sh.holes.push(hLake);
    const hTay = new THREE.Path();
    hTay.absellipse(L.tayLake.x, -L.tayLake.z, L.tayLake.rx, L.tayLake.rz, 0, TAU, true);
    sh.holes.push(hTay);
    const hRiver = new THREE.Path();
    const rp = [];
    for (let z = GZ0 + 20; z <= GZ1 - 20; z += 40) rp.push([riverX(z) - RIVER_HW - 6, -z]);
    for (let z = GZ1 - 20; z >= GZ0 + 20; z -= 40) rp.push([riverX(z) + RIVER_HW + 6, -z]);
    rp.reverse();   // opposite winding from the outer ring so earcut keeps it a hole
    hRiver.moveTo(rp[0][0], rp[0][1]);
    for (const p of rp.slice(1)) hRiver.lineTo(p[0], p[1]);
    hRiver.closePath();
    sh.holes.push(hRiver);
    // pavement patches own their ground (tops 0.02-0.035 z-fight grass at aerial range)
    const holeRect = (x0, z0, x1, z1) => {
      const h = new THREE.Path();
      h.moveTo(x0, -z0); h.lineTo(x1, -z0); h.lineTo(x1, -z1); h.lineTo(x0, -z1); h.closePath();
      sh.holes.push(h);
    };
    holeRect(312, -638, 908, -47);        // Old Quarter field (patch x310..910 z-640..-45, the south street included)
    holeRect(-750, -10, -490, 250);       // Ba Dinh plaza (patch x-752..-488 z-12..252)
    holeRect(382, 412, 998, 988);         // modern district (patch x380..1000 z410..990)
    const g = new THREE.ShapeGeometry(sh, 24);
    g.rotateX(-Math.PI / 2);
    // own material (not the shared T.mat cache entry): a flat 0x6fa050 sheet read as
    // a plastic lawn from the air, so break it up in world space — big dry/lush
    // patches, mid mottling and fine grain. Pure ALU, no texture fetches.
    const grassMat = new THREE.MeshStandardMaterial({ color: KIT.grass, roughness: 0.95, metalness: 0.0 });
    grassMat.customProgramCacheKey = () => 'grass-ground';
    grassMat.onBeforeCompile = (gs) => {
      gs.vertexShader = gs.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vGrW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrW = (modelMatrix * vec4(transformed, 1.0)).xz;');
      gs.fragmentShader = gs.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec2 vGrW;
          float grH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float grN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(grH(i), grH(i + vec2(1, 0)), f.x), mix(grH(i + vec2(0, 1)), grH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            float big = grN(vGrW * 0.012) * 0.6 + grN(vGrW * 0.031 + 5.3) * 0.4;
            float far = grN(vGrW * 0.0035 + 11.7);                    // county-scale patches reach the horizon
            float mid = grN(vGrW * 0.13 + 1.7);
            float fine = grN(vGrW * 1.9) * 0.5 + grN(vGrW * 4.3 + 9.1) * 0.5;
            vec3 g = diffuseColor.rgb * vec3(0.94, 0.98, 0.70);       // warm yellow-green, never neon
            g = mix(g, vec3(0.46, 0.42, 0.22), smoothstep(0.52, 0.80, big) * 0.60);  // dry, trodden earth
            g = mix(g, vec3(0.35, 0.37, 0.20), smoothstep(0.42, 0.08, far) * 0.50);  // cooler hollows, far range
            g = mix(g, g * vec3(0.72, 0.86, 0.62), smoothstep(0.45, 0.15, big) * 0.55); // lush, darker
            float near = 1.0 - smoothstep(25.0, 110.0, length(vViewPosition));   // fine grain only up close (no shimmer)
            g *= (0.78 + 0.34 * mid);                          // mottling at ALL ranges (was near-flat)
            g *= (1.0 + 0.20 * (fine - 0.5) * near);
            diffuseColor.rgb = g;
          }`);
    };
    const m = new THREE.Mesh(g, grassMat);
    group.add(m);
  })();

  // ---- lake reflection budget (perf/drawcalls) -------------------------------
  // Water.js re-renders the WHOLE scene into its 512² mirror target from
  // onBeforeRender every frame the lake is in the frustum: measured 281 extra
  // draw calls at the jetty, 842 in the Old Quarter (lake 270 m away behind
  // buildings) and 1115 on the east shore (ring-road scooters). Three limits:
  //  1. content: the mirror shows the city + sky (+ props, top-level meshes
  //     such as the sky dome / weather FX). Top-level GROUPS that are not the
  //     city or props (crowd, scooter fleet, traffic, player, addon roots) are
  //     hidden for the mirror render only — at 512² they are a few pixels.
  //     Objects tagged userData.reflect = true are always kept. Convention:
  //     camera layer NO_REFLECT_LAYER (5) = "visible to the main camera, not
  //     to the mirror" (the mirror camera only sees layer 0), for meshes
  //     inside the city/props groups that should not be reflected.
  //  2. rate: at most one mirror render per ~30 ms near the lake (every 2nd
  //     frame at 60 fps; also dedups GTAO's second scene pass), and every
  //     0.5 s when the camera is > 60 m outside the shoreline ellipse.
  //  3. skipped frames still run Water.js (mirror camera + textureMatrix stay
  //     in sync with the view) but with renderer.render/clear stubbed, so the
  //     last mirror image is reused instead of being re-drawn.
  // No allocations: the hidden list is a reused array.
  function gateReflection(water, near) {
    const wob = water.onBeforeRender;
    const hidden = [];
    const noop = () => {};
    let last = -1e9;
    const FAR_RX = L.lake.rx + 60, FAR_RZ = L.lake.rz + 60;
    // code53: default gate is the lake shoreline ellipse; the river passes its
    // own predicate (near the river centreline)
    const isNear = near || ((p) => {
      const ex = (p.x - L.lake.x) / FAR_RX, ez = (p.z - L.lake.z) / FAR_RZ;
      return ex * ex + ez * ez <= 1;
    });
    water.onBeforeRender = function (renderer, scene, camera) {
      const now = performance.now();
      const every = isNear(camera.position) ? 30 : 500;
      if (now - last < every) {                    // reuse the last mirror image
        const r = renderer.render, c = renderer.clear;
        renderer.render = noop; renderer.clear = noop;
        try { wob.apply(this, arguments); } finally { renderer.render = r; renderer.clear = c; }
        return;
      }
      last = now;
      hidden.length = 0;
      const ch = scene.children;
      for (let i = 0; i < ch.length; i++) {
        const o = ch[i];
        if (o === group || !o.visible || o.isLight || o.name === 'props' || o.userData.reflect) continue;
        if (o.isGroup || o.type === 'Object3D') { o.visible = false; hidden.push(o); }
      }
      try { wob.apply(this, arguments); } finally { for (let i = 0; i < hidden.length; i++) hidden[i].visible = true; }
    };
  }

  // water + beds
  // Hoan Kiem gets a real planar reflector (Water.js) — but round-4 review saw
  // "a white flooded puddle". Water.js mirrors the sky at rf0=0.3 with
  // reflectance -> 1 at grazing angles, and a bright sunColor blows the glint
  // path out at low camera angles. Fix = deep murky-green waterColor, modest
  // sun, small distortion, AND a fragment-shader patch that tints the mirror
  // sample toward the water colour and caps reflectance so the green survives.
  const LAKE_GREEN = 0x2f4f3a;   // deep green murky lake water (round-4 §3)
  let lakeWater = null;
  try {
    lakeWater = new Water(new THREE.CircleGeometry(1, 96), {
      textureWidth: 512, textureHeight: 512, waterNormals: TX.waterN,
      sunDirection: new THREE.Vector3(0.35, 0.75, 0.25).normalize(),
      sunColor: 0xb0a688, waterColor: new THREE.Color(LAKE_GREEN),
      distortionScale: 1.4, alpha: 0.92, fog: true,
    });
    lakeWater.rotation.x = -Math.PI / 2;
    lakeWater.scale.set(L.lake.rx * 0.99, L.lake.rz * 0.99, 1);
    lakeWater.position.set(L.lake.x, 0.02, L.lake.z);
    lakeWater.material.uniforms.size.value = 12;   // ~8 m noise tile at world scale
    lakeWater.material.transparent = true;
    // murky-water patch: pull the sky mirror toward the green water colour and
    // cap reflectance at 0.86 so grazing angles stay dark green, not sky-white
    {
      const fs = lakeWater.material.fragmentShader;
      const fs2 = fs.replace(
        /vec3 albedo = mix\(.*?\);/s,
        'vec3 murky = reflectionSample * ( waterColor * 1.6 + vec3( 0.04 ) );\n' +
        '\t\t\t\tvec3 albedo = mix( ( sunColor * diffuseLight * 0.3 + scatter ) * getShadowMask(), ' +
        '( vec3( 0.015, 0.03, 0.02 ) + murky * 0.9 + murky * specularLight * 0.5 ), reflectance * 0.9 );');
      if (fs2 !== fs) {
        lakeWater.material.fragmentShader = fs2;
        lakeWater.material.needsUpdate = true;
      }
    }
    lakeWater.userData.noCast = true;
    gateReflection(lakeWater);
    group.add(lakeWater);
  } catch (e) {
    console.warn('20_city: Water.js lake failed, flat-disc fallback', e);
    lakeWater = null;
  }
  if (!lakeWater) waterDisc(L.lake.x, L.lake.z, L.lake.rx, L.lake.rz, 9, 64, LAKE_GREEN, 0.92);
  bedDisc(L.lake.x, L.lake.z, L.lake.rx + 8, L.lake.rz + 8, 0x223c2c);
  waterDisc(L.tayLake.x, L.tayLake.z, L.tayLake.rx, L.tayLake.rz, 9, 64, LAKE_GREEN, 0.92);
  bedDisc(L.tayLake.x, L.tayLake.z, L.tayLake.rx + 8, L.tayLake.rz + 8, 0x223c2c);
  riverWater();
  (function riverBed() {
    const pts = [];
    for (let z = -1240; z <= 1240; z += 40) pts.push([riverX(z), z]);
    // code53: muddy alluvial bed instead of the mint-green strip that read as
    // water through the ground-hole ring
    flat.push(T.ribbon(pts, RIVER_HW + 12, -1.8, 0x4a3423));
  })();

  // ---- rims, promenades, islets ----
  const hucGapA = Math.atan2((-20 - L.lake.z) / L.lake.rz, (252 - L.lake.x) / L.lake.rx);
  const tayGapA = Math.atan2((-401 - L.tayLake.z) / L.tayLake.rz, (-203 - L.tayLake.x) / L.tayLake.rx);
  rimWall(L.lake.x, L.lake.z, L.lake.rx, L.lake.rz, 72, hucGapA, 0.11);
  rimWall(L.tayLake.x, L.tayLake.z, L.tayLake.rx, L.tayLake.rz, 72, tayGapA, 0.09);
  (function rimsAndProms() {
    // lake promenade ring (sidewalk) between wall and ring road
    const pts = [];
    for (let k = 0; k <= 72; k++) {
      const a = (k / 72) * TAU;
      pts.push([L.lake.x + Math.cos(a) * (L.lake.rx + 10), L.lake.z + Math.sin(a) * (L.lake.rz + 10)]);
    }
    // half width 7.0 (was 8.5): the ring road is a 28-segment polygon whose chords
    // bow ~1.7 m inside the ellipse, so an 8.5 m band lapped the asphalt by ~1 m all
    // round at dy 14 mm -> z-fighting. 7.0 keeps >= 0.5 m clear of the inner asphalt
    // edge everywhere; the margin (walkPave, same colour) may lap the shoulder.
    walkG.push(T.ribbonUV(pts, 7.0, 0.032, 4));
    // stone revetment ring hugging the waterline: the 1.5 m grass strip between
    // the lake hole and the promenade read as a forbidden lawn fringe in captures
    const rpts = [];
    for (let k = 0; k <= 96; k++) {
      const a = (k / 96) * TAU;
      rpts.push([L.lake.x + Math.cos(a) * (L.lake.rx + 1.5),
                 L.lake.z + Math.sin(a) * (L.lake.rz + 1.5)]);
    }
    flatDS.push(T.ribbon(rpts, 4.0, 0.062, 0x6b665c));  // warm stone; 16 mm over the road (0.046), 30 mm over the promenade (0.032)
    // West Lake got the same warm-stone waterline ring — without it
    // the shore read as a bare grey concrete band meeting flat lawn (round 4)
    const rpts2 = [];
    for (let k = 0; k <= 72; k++) {
      const a = (k / 72) * TAU;
      rpts2.push([L.tayLake.x + Math.cos(a) * (L.tayLake.rx + 1.5),
                  L.tayLake.z + Math.sin(a) * (L.tayLake.rz + 1.5)]);
    }
    flatDS.push(T.ribbon(rpts2, 4.0, 0.062, 0x6b665c));
    // lamp poles ringing the promenade (night glow + light pools on the walk)
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU + 0.17;
      lightsPoles.push({ x: L.lake.x + Math.cos(a) * (L.lake.rx + 13),
        z: L.lake.z + Math.sin(a) * (L.lake.rz + 13) });
    }
    // sparse street trees on the grass band between promenade and ring road
    // (round-4 review: empty flat-green strip); hash-random so the module rng
    // stream is untouched, and keep the Huc causeway sightline clear
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * TAU + 0.31;
      if (angDiff(a, hucGapA) < 0.5) continue;
      const h1 = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1;
      const h2 = Math.abs(Math.sin(k * 78.233) * 12543.857) % 1;
      // was rx+17..20 on the asphalt shoulder (loop blockers);
      // pulled to the promenade edge like the willow ring
      addTree(L.lake.x + Math.cos(a) * (L.lake.rx + 10 + h1 * 2),
              L.lake.z + Math.sin(a) * (L.lake.rz + 10 + h2 * 2),
              0.85 + h1 * 0.5, h2 < 0.25);
    }
    // stone benches (ghế đá) on the promenade edge, facing the water — round-4 §3.
    // skip the Huc causeway gap and the stone jetty (x=-44, z~192)
    const jettyA = Math.atan2(192 / L.lake.rz, -44 / L.lake.rx);
    const BST = 0xa9a394;
    for (let k = 0; k < 30; k++) {
      const a = (k / 30) * TAU + 0.42;
      if (angDiff(a, hucGapA) < 0.3) continue;
      if (angDiff(a, jettyA) < 0.25) continue;
      // code125 VIEC loi3: the bench ring stood at rx+6.8, mid-promenade, so the
      // slabs blocked the walk. Move it to the water-side edge (rx+4.2, on the
      // grass strip beside the revetment) and keep the 7 m promenade clear.
      const bx = L.lake.x + Math.cos(a) * (L.lake.rx + 4.2);
      const bz = L.lake.z + Math.sin(a) * (L.lake.rz + 4.2);
      const ry = -(a + Math.PI / 2);                       // long axis tangential
      const lx = Math.cos(ry), lz = -Math.sin(ry);
      flat.push(T.box(2.1, 0.14, 0.55, bx, 0.52, bz, BST, ry));   // seat slab
      for (const s of [-0.85, 0.85])
        flat.push(T.box(0.2, 0.48, 0.5, bx + lx * s, 0.24, bz + lz * s, shade(BST, 0.82), ry));
    }
    const tpts = [];
    for (let k = 0; k <= 72; k++) {
      const a = (k / 72) * TAU;
      tpts.push([L.tayLake.x + Math.cos(a) * (L.tayLake.rx + 12), L.tayLake.z + Math.sin(a) * (L.tayLake.rz + 12)]);
    }
    // Q5-11: the Tran Quoc causeway deck (half width 6.5) crosses this loop;
    // the old closed ribbon passed under it with mismatched edges. Open a gap
    // so the band ends meet the deck edges instead.
    const segD = (px, pz, ax, az, bx, bz) => {
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
    };
    const excl = tpts.map((p) => segD(p[0], p[1], -218.3, -410.9, -250, -430) < 7.0);
    if (!excl.some(Boolean)) walkG.push(T.ribbonUV(tpts, 9, 0.03, 4));
    else {
      let s = 0;
      for (let k = 72; k >= 0; k--) if (excl[k]) { s = (k + 1) % 73; break; }
      const run = [];
      for (let k = 0; k < 73; k++) {
        const q = (s + k) % 73;
        if (excl[q]) { if (run.length > 3) walkG.push(T.ribbonUV(run, 9, 0.03, 4)); run.length = 0; }
        else run.push(tpts[q]);
      }
      if (run.length > 3) walkG.push(T.ribbonUV(run, 9, 0.03, 4));
    }
    // river bank paths both sides
    // #7: bank life — three spots get steps down to the water + boats + benches
    const STEPS = [[-120, -1], [-260, -1], [180, 1]];
    T.srgb(true);   // code53: bank/boat hexes below are sRGB intent
    for (const side of [-1, 1]) {
      const bp = [];
      for (let z = -1200; z <= 1200; z += 40) bp.push([riverX(z) + side * (RIVER_HW + 16), z]);
      // code53: darker packed-earth tone — KIT.dirt blew out to cream in the sun
      flatDS.push(T.ribbon(bp, 9, 0.035, 0x5f5138));
      // code53 VIEC #2: sloped stone revetment (bờ kè đá dốc) replaces the pale
      // concrete strip. Top berm ±(HW+6) at y=0.35 covers the ground-hole ring;
      // toe ±(HW-6) at y=-0.8 sits below the waterline. Collider line at ±(HW+2)
      // unchanged (see "Red River banks" below). At each stair the 50 m segment
      // is drawn as two stubs around a 4 m opening.
      const slope = (z0, z1) => {
        const xo0 = riverX(z0) + side * (RIVER_HW + 6), xi0 = riverX(z0) + side * (RIVER_HW - 6);
        const xo1 = riverX(z1) + side * (RIVER_HW + 6), xi1 = riverX(z1) + side * (RIVER_HW - 6);
        const gg = new THREE.BufferGeometry();
        gg.setAttribute('position', new THREE.Float32BufferAttribute([
          xo0, 0.35, z0, xo1, 0.35, z1, xi1, -0.8, z1, xi0, -0.8, z0,
        ], 3));
        gg.setIndex([0, 1, 2, 0, 2, 3]);
        gg.computeVertexNormals();
        const hs = Math.abs(Math.sin(z0 * 0.37) * 43758.5453) % 1;   // no rng()
        flatDS.push(T.paint(gg, hs > 0.5 ? 0x55503f : 0x4a4638));
      };
      for (let z = -1200; z < 1200; z += 50) {
        const st = STEPS.find(([sz, ss]) => ss === side && sz > z + 4 && sz < z + 46);
        if (!st) slope(z, z + 50);
        else { slope(z, st[0] - 2); slope(st[0] + 2, z + 50); }
      }
    }
    // #7: steps down (lối xuống), moored sampans, benches on the path. All boxes
    // merge into flatDS = one draw call, same as the rest of the static city.
    for (const [sz, s] of STEPS) {
      const wx = riverX(sz) + s * (RIVER_HW + 6);              // revetment top line
      // treads cross the slope from the berm (y 0.3) down past the waterline
      // (water y=0.02, meets the slope near x ±112.6)
      for (let k = 0; k < 6; k++)
        flatDS.push(T.box(1.4, 0.35, 3.2, wx - s * (1.5 + k * 2.1), 0.3 - k * 0.28, sz, 0x6a655c));
      const bx = wx - s * 16, bz = sz + 8;                     // sampan floating on the water
      // task-5 (VIEC code107 #5): boxes go to boatFB (fallback mesh) and the
      // spot joins boatSpots — addons/citymuon.js swaps in the wooden-boat GLB
      boatSpots.push({ x: bx, z: bz });
      boatFB.push(T.box(2.2, 0.6, 6.5, bx, -0.22, bz, 0x7a5636));
      boatFB.push(T.box(1.9, 0.12, 6.0, bx, 0.10, bz, 0x6e5638));
      boatFB.push(T.box(1.6, 0.9, 2.2, bx, 0.62, bz - 1.2, 0x6b4a2f));
      for (const dz of [-16, 16]) {                            // stone benches, backs to land
        const px = wx + s * 13;
        flatDS.push(T.box(0.55, 0.12, 1.9, px, 0.45, sz + dz, 0x6e675a));
        flatDS.push(T.box(0.1, 0.5, 1.9, px + 0.25 * s, 0.75, sz + dz, 0x6e675a));
      }
    }
    // code53: two more moored boats — sin-hash spots, no rng() calls
    for (const [bz2, s2] of [[-520, 1], [340, -1]]) {
      const bx2 = riverX(bz2) + s2 * (RIVER_HW - 18), zz = bz2 + 26;
      boatSpots.push({ x: bx2, z: zz });                       // task-5: GLB boat spot
      boatFB.push(T.box(2.0, 0.5, 5.6, bx2, -0.15, zz, 0x6b4a2f));
      boatFB.push(T.box(1.7, 0.1, 5.0, bx2, 0.12, zz, 0x8a6a42));
      boatFB.push(T.box(0.9, 0.5, 1.4, bx2, 0.4, zz - 0.8, 0x7a5636));
    }
    T.srgb(false);
    // islets: stone base + grass top
    for (const [ix, iz, ir] of [[L.islet.x, L.islet.z, L.islet.r], [L.turtle.x, L.turtle.z, L.turtle.r]]) {
      flat.push(T.cyl(ir + 2, ir + 3, 1.0, 40, ix, 0.0, iz, 0x555046));  // warm stone rim, dark enough to survive sun gain + grazing sky sheen
      flat.push(T.cyl(ir - 1, ir - 1, 1.1, 40, ix, 0.08, iz, 0x2c4a16));   // KIT.grassDark washes out to pale mint in the noon sun
    }
    // stone jetty reaching into Hoan Kiem off the shot-03 camera arc: the
    // promenade ring sits edge-on to any tower-facing view, so the lakeside
    // crowd (strollers + photographers) stands on the jetty instead — it also
    // gives the water frame a foreground leading line. Deck top y = 1.275.
    const jx = -44, jz0 = 178, jz1 = 206.5, jzc = (jz0 + jz1) / 2, jzl = jz1 - jz0;
    const JETTY_C = 0x5f5a50;   // warm grey stone: KIT.concrete renders near-white
    flat.push(T.box(3.2, 0.35, jzl, jx, 1.10, jzc, JETTY_C));
    for (let z = jz0 + 2; z < jz1 - 1; z += 4.6) {
      flat.push(T.box(0.34, 2.6, 0.34, jx - 1.35, 0.1, z, JETTY_C));
      flat.push(T.box(0.34, 2.6, 0.34, jx + 1.35, 0.1, z, JETTY_C));
      flat.push(T.box(0.10, 0.95, 0.10, jx - 1.5, 1.75, z, JETTY_C));
      flat.push(T.box(0.10, 0.95, 0.10, jx + 1.5, 1.75, z, JETTY_C));
    }
    flat.push(T.box(0.12, 0.10, jzl - 1, jx - 1.5, 2.20, jzc, JETTY_C));
    flat.push(T.box(0.12, 0.10, jzl - 1, jx + 1.5, 2.20, jzc, JETTY_C));
  })();

  // ---- trees (instanced; canopy tinted per instance) ----
  const treeGeo = (function () {
    function ico(x, y, z, r) { const g = new THREE.IcosahedronGeometry(r, 0); g.translate(x, y, z); return g; }
    // baked canopy AO — vertex colour darkens the underside and the
    // lower lobes, so the stacked-ball crowns read as lit-from-above volumes
    // instead of flat green spheres (instanceColor still tints per tree).
    const canAO = (g, y0, y1) => {
      const p = g.attributes.position, n = g.attributes.normal;
      const col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        let a = 0.60 + 0.40 * clamp((p.getY(i) - y0) / (y1 - y0), 0, 1);
        if (n && n.getY(i) < -0.3) a *= 0.80;                       // down-facing faces
        col[i * 3] = a; col[i * 3 + 1] = a; col[i * 3 + 2] = a;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    // canopies raised ~0.8 m: crowns clear a pedestrian's head and stop grazing
    // the eye-line of cameras running the ring road (round-4 blocker report)
    const roundTrunk = T.cyl(0.22, 0.36, 4.0, 6, 0, 2.0, 0, KIT.trunk);
    const roundCan = canAO(T.paint(mergeGeometries([
      ico(0, 5.2, 0, 2.3), ico(1.35, 4.3, 0.7, 1.5), ico(-1.2, 4.5, -0.8, 1.6), ico(0.2, 4.0, -1.3, 1.2),
    ], false), 0xffffff), 2.8, 6.6);
    const wTrunk = T.cyl(0.28, 0.46, 4.2, 6, 0, 2.1, 0, KIT.trunk);
    const strands = [ico(0, 5.4, 0, 1.75), ico(1.0, 4.8, 0.6, 1.05), ico(-0.9, 4.9, -0.7, 1.0)];
    const skirt = new THREE.CylinderGeometry(1.9, 0.8, 2.7, 8, 1, true).toNonIndexed();
    skirt.translate(0, 4.1, 0);
    strands.push(skirt);
    const wCan = canAO(T.paint(mergeAll(strands), 0xffffff), 2.8, 6.6);
    return { roundTrunk, roundCan, wTrunk, wCan };
  })();
  function addTree(x, z, s, willow) {
    const ry = rng() * TAU;
    if (willow) {
      LI.willT.push({ x, z, ry, s });
      LI.willC.push({ x, z, ry, s, c: shade(KIT.willow, 0.85 + rng() * 0.3) });
    } else {
      LI.treeT.push({ x, z, ry, s });
      LI.treeC.push({ x, z, ry, s, c: shade(rng() < 0.5 ? KIT.leaf : KIT.leafDark, 0.85 + rng() * 0.35) });
    }
  }
  // ---- kapok (xà cừ): tall buttressed trunk + layered ALPHA-CARD foliage ----
  const kapokTrunkGeo = (() => {
    const gs = [];
    const tr = new THREE.CylinderGeometry(0.42, 0.9, 9.5, 7); tr.translate(0, 4.75, 0); gs.push(tr);
    for (let b = 0; b < 4; b++) {           // buttress roots + low branches
      const a = b * 1.7 + 0.4;
      const br = new THREE.CylinderGeometry(0.09, 0.22, 3.4, 5);
      br.translate(0, 1.7, 0); br.rotateZ(1.05); br.rotateY(a);
      br.translate(Math.cos(a) * 0.7, 7.4, Math.sin(a) * 0.7);
      gs.push(br);
    }
    return T.paint(mergeGeometries(gs, false), 0xffffff);
  })();
  const kapokFoliGeo = (() => {
    const gs = [];
    const card = new THREE.PlaneGeometry(5.4, 4.4);
    for (let i = 0; i < 9; i++) {           // 9 crossed cards = layered crown, not a blob
      const g2 = card.clone();
      const a = (i / 9) * TAU + rng() * 0.6;
      const r = 0.5 + rng() * 2.3;
      g2.rotateY(a); g2.rotateX((rng() - 0.5) * 0.5);
      g2.translate(Math.cos(a) * r, 10.4 + (rng() - 0.5) * 2.6, Math.sin(a) * r);
      gs.push(g2);
    }
    // code143 loi1: leafMat runs vertexColors, and a merged PlaneGeometry with no
    // color attribute feeds the shader (0,0,0) — the whole crown read as black
    // rags. White paint keeps instanceColor (the green tint) on top of it.
    return T.paint(mergeGeometries(gs, false), 0xffffff);
  })();
  const cropGeo = (() => {                    // corn / banana clump for the river sandbars
    const gs = [];
    for (let i = 0; i < 5; i++) {
      const c = new THREE.ConeGeometry(0.17, 0.7, 5);
      c.translate((rng() - 0.5) * 0.55, 0.33, (rng() - 0.5) * 0.55);
      // lowfx: keep 2 of the 5 cones (50 -> 20 tris/instance, ~2541 instances);
      // the rng draws stay in the loop so the seed stream is identical
      if (!opts.lowfx || i < 2) gs.push(c);
    }
    return T.paint(mergeGeometries(gs, false), 0xffffff);
  })();
  function addKapok(x, z, s) {
    const ry = rng() * TAU;
    LI.kapokT.push({ x, y: 0, z, ry, s, c: shade(0x8a8378, 0.85 + rng() * 0.3) });
    LI.kapokF.push({ x, y: 0, z, ry, s, c: shade(rng() < 0.5 ? 0x517f3c : 0x5f8f46, 0.82 + rng() * 0.36) });
  }
  // willows along Hoan Kiem shore
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * TAU + (rng() - 0.5) * 0.1;
    if (angDiff(a, hucGapA) < 0.3) continue;
    // was rx+15..18, i.e. ON the ring-road inner shoulder — the
    // runner-loop camera ran straight into crowns (coordinator round 4).
    // Now on the promenade's water-side edge, >= 4 m clear of the asphalt.
    addTree(L.lake.x + Math.cos(a) * (L.lake.rx + 10 + rng() * 2),
            L.lake.z + Math.sin(a) * (L.lake.rz + 10 + rng() * 2), 0.85 + rng() * 0.5, true);
  }
  for (let k = 0; k < 14; k++) {  // West Lake shore willows
    const a = (k / 14) * TAU + 0.2;
    if (angDiff(a, tayGapA) < 0.25) continue;
    addTree(L.tayLake.x + Math.cos(a) * (L.tayLake.rx + 20), L.tayLake.z + Math.sin(a) * (L.tayLake.rz + 20),
            0.9 + rng() * 0.5, true);
  }
  for (let k = 0; k < 4; k++) {   // a few kapoks on the Hoan Kiem promenade
    const a = 0.9 + k * 1.55;
    // was rx+26 = dead on the ring-road asphalt (the canopy that
    // blocked the whole lake loop); moved inboard onto the revetment edge
    addKapok(L.lake.x + Math.cos(a) * (L.lake.rx + 7), L.lake.z + Math.sin(a) * (L.lake.rz + 7),
             1.0 + rng() * 0.4);
  }

  // ---- rejection sampler for filler village (keeps roads/water/districts clear) ----
  const CORRIDORS = [
    [878, -60, 878, 460], [1000, 760, 1000, -160], [900, -160, 878, -122],
    [-200, 760, -620, 760], [-620, 760, -620, 312], [-250, 91, -430, 120],
    [-120, -620, 320, -618], [-810, -70, -560, -250], [1090, 760, 1000, 760],
    [252, -20, 271, -16], [568, -618, 560, -980], [320, -60, 266, -48],
    [192, -164, 320, -184], [-207.5, -403.8, -240, -424], [1420, -160, 1420, -40],
    [940, -160, 900, -160], [380, 760, 980, 760],
    [880, -160, 1440, -160],   // GIAO LẠI #5: Long Bien deck + both ramps — ground trees poking through
    [420, 460, 900, 460], [420, 940, 900, 940], [420, 440, 420, 960], [900, 440, 900, 960],
  ];
  function nearSeg(x, z, x0, z0, x1, z1, r) {
    const dx = x1 - x0, dz = z1 - z0;
    const l2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - x0) * dx + (z - z0) * dz) / l2, 0, 1);
    return Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)) < r;
  }
  function blocked(x, z) {
    if ((x / 292) * (x / 292) + (z / 252) * (z / 252) < 1) return true;
    const tx = (x + 560) / 448, tz = (z + 620) / 378;
    if (tx * tx + tz * tz < 1) return true;
    if (Math.abs(x - riverX(z)) < 150) return true;
    if (x > 295 && x < 925 && z > -700 && z < -35) return true;
    if (x > 355 && x < 1005 && z > 395 && z < 1005) return true;
    if (x > -845 && x < -395 && z > -105 && z < 345) return true;
    if (Math.abs(x - 560) < 30 && z > -1005 && z < -675) return true;
    const nr = Math.hypot(x / 272, z / 232);
    if (nr > 0.9 && nr < 1.12) return true;
    for (const c of CORRIDORS) if (nearSeg(x, z, c[0], c[1], c[2], c[3], 24)) return true;
    return false;
  }

  // ---- Ngoc Son temple complex on the islet ----
  const ISLE_Y = 0.63;
  // Huc bridge geometry, shared by the drawer below, groundY and waterAt.
  // The bridge no longer runs the full span (105,-18)->(6,-26) straight
  // through the islet courtyard + main hall: it stops at the east rim,
  // where steps and the Dac Nguyet Lau gate lead onto the grass.
  // One continuous timber bridge: shore end S(252,-20) -> islet rim, the old
  // concrete causeway (105,-18)->(252,-20) is gone. Deck ends 1.2 m inside
  // the rim, where steps + the Dac Nguyet Lau gate lead onto the grass.
  const hucAX = 105, hucAZ = -18;                                  // old junction (still the A->islet ray)
  const hucICD = Math.hypot(L.islet.x - hucAX, L.islet.z - hucAZ); // A -> islet centre
  const hucUX = (L.islet.x - hucAX) / hucICD, hucUZ = (L.islet.z - hucAZ) / hucICD;
  const hucED = hucICD - (L.islet.r + 1.2);                        // deck end: 1.2 m inside the rim
  const hucEX = hucAX + hucUX * hucED, hucEZ = hucAZ + hucUZ * hucED;
  const hucST = 3.4;                                               // step run, deck -> grass
  const hucSX = hucEX + hucUX * hucST, hucSZ = hucEZ + hucUZ * hucST;
  const hucGT = 5.6;                                               // gate centre, past the steps
  const hucGX = hucEX + hucUX * hucGT, hucGZ = hucEZ + hucUZ * hucGT;
  const hucSHX = 252, hucSHZ = -20;                                // shore end of the span
  const hucBN = 24;                                                // bridge segments
  const hucEDx = hucSHX - hucEX, hucEDz = hucSHZ - hucEZ;          // S->E plan vector
  const hucBpx = hucEDz / Math.hypot(hucEDx, hucEDz), hucBpz = -hucEDx / Math.hypot(hucEDx, hucEDz);
  const hucBow = 3.0;                                              // gentle plan bow of the span
  const hucBridgePts = [];
  for (let i = 0; i <= hucBN; i++) {
    const t = i / hucBN, s = Math.sin(Math.PI * t);
    hucBridgePts.push([lerp(hucSHX, hucEX, t) + hucBpx * hucBow * s,
                       lerp(hucSHZ, hucEZ, t) + hucBpz * hucBow * s]);
  }
  // deck heights along the span: 0.06 at the shore (lapping the promenade),
  // 0.9 at the islet end, with a shallow arch on top -> gently curved deck.
  const hucBridgeYs = [];
  for (let i = 0; i <= hucBN; i++) {
    const t = i / hucBN, m = t * t * (3 - 2 * t) * 0.2 + t * 0.8;
    hucBridgeYs.push(0.06 + 0.84 * m + 0.45 * Math.sin(Math.PI * t));
  }
  (function ngocSon() {
    // round-6: was bare boxes. Now: deeper ochre walls (less glaring yellow),
    // a row of red columns along the east face, twin wood doors with a red
    // frame + threshold steps, and a 2-tier curved tile roof with upturned
    // eave tips (đầu đao). Tháp Bút + Đài Nghiên stay at the bridge's shore end.
    T.srgb(true);
    const cx = L.islet.x, cz = L.islet.z, y0 = ISLE_Y;
    const YELLOW = 0xc79a3d, WOOD = 0x4a2c17, STONE = 0x9a9184;   // paler yellow walls (round-7)
    // brick courtyard paving (walkG -> paveMat), top 0.66 ≈ grass + 3 cm
    walkG.push(T.ribbonUV([[cx - 20, cz], [cx + 16, cz]], 13, 0.66, 4));
    const hx = cx - 6, hz = cz;                                                     // main hall
    flat.push(T.box(16, 6.5, 9, hx, y0 + 3.25, hz, YELLOW));                        // ochre walls
    flat.push(T.box(16.4, 0.5, 9.4, hx, y0 + 0.25, hz, STONE));                     // stone plinth
    // threshold steps: plinth top (1.13) down to the courtyard (0.66)
    for (let i = 0; i < 3; i++)
      flat.push(T.box(5.8, 0.18, 0.6, hx + 8.55 + i * 0.55, y0 + 0.42 - i * 0.16, hz, STONE));
    // THREE wood doors E in a red frame (round-7 VIEC: ba cua go)
    flat.push(T.box(0.28, 4.7, 5.6, hx + 8.02, y0 + 2.55, hz, KIT.templeRed));      // frame
    for (const dz of [-1.72, 0, 1.72])
      flat.push(T.box(0.3, 4.3, 1.6, hx + 8.16, y0 + 2.35, hz + dz, WOOD));         // door leaves
    for (const dz of [-0.86, 0.86])
      flat.push(T.box(0.34, 4.5, 0.14, hx + 8.18, y0 + 2.45, hz + dz, KIT.templeRed)); // mullions
    for (const dz of [-3.5, 3.5])
      flat.push(T.box(0.25, 1.8, 1.4, hx + 8.08, y0 + 2.6, hz + dz, 0x3a2320));     // side windows
    // column row along the east face (6 red timber columns)
    for (let i = 0; i < 6; i++) {
      const dz = -4.4 + i * 1.76;
      flat.push(T.cyl(0.3, 0.34, 5.9, 8, hx + 8.75, y0 + 3.45, hz + dz, KIT.templeRed));
    }
    waterCol(hx + 8.4, hz - 4.8, hx + 9.1, hz + 4.8, y0 + 6.4);                     // column row solid
    // 2-tier curved tile roof + gold ridge + upturned eave tips (đầu đao).
    // Each tier = 3 stacked prisms (ridge along Z, slopes facing E/W over the
    // facade) with shrinking width / rising base -> a curved tile silhouette.
    for (const tr of [[21, 14, 6.5], [13, 9, 9.0]]) {
      const [tw, td, ty] = tr;
      flat.push(T.prism(tw, 1.5, td, hx, y0 + ty, hz, KIT.roofTile, 0));
      flat.push(T.prism(tw * 0.7, 1.4, td * 0.84, hx, y0 + ty + 0.8, hz, KIT.roofTile, 0));
      flat.push(T.prism(tw * 0.42, 1.3, td * 0.66, hx, y0 + ty + 1.5, hz, KIT.roofTile, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {                          // đầu đao
        const tip = T.box(2.2, 0.28, 0.4, 0, 0, 0, KIT.roofTile);
        tip.rotateZ(sx * 0.55);
        tip.translate(hx + sx * tw * 0.5, y0 + ty + 0.3, hz + sz * td * 0.5);
        flat.push(tip);
      }
    }
    flat.push(T.box(0.8, 0.7, 7.0, hx, y0 + 11.9, hz, KIT.templeGold));             // gold ridge, seated on top apex
    for (const sz of [-1, 1]) {                                                     // ridge-end ornaments
      const orn = T.box(0.3, 0.55, 0.9, 0, 0, 0, KIT.templeGold);
      orn.translate(hx, y0 + 12.3, hz + sz * 3.3);
      flat.push(orn);
    }
    // north gate + drum tower
    flat.push(T.box(7, 4.4, 4.4, cx + 12, y0 + 2.2, cz - 8, KIT.templeRed));
    flat.push(T.box(8.4, 0.5, 5.6, cx + 12, y0 + 4.65, cz - 8, KIT.roofTile));
    flat.push(T.box(6.4, 0.4, 0.8, cx + 12, y0 + 5.1, cz - 8, KIT.templeGold));
    const tx = cx - 14, tz = cz + 8;
    flat.push(T.box(5, 4, 5, tx, y0 + 2, tz, KIT.templeRed));
    flat.push(T.box(5.8, 0.45, 5.8, tx, y0 + 4.2, tz, KIT.roofTile));
    flat.push(T.box(4, 3, 4, tx, y0 + 5.9, tz, KIT.templeRed));
    flat.push(T.cyl(0, 3.4, 1.6, 4, tx, y0 + 8.2, tz, KIT.roofTile, Math.PI / 4));
    // low courtyard wall; the EAST wall is split around the bridge path
    // (opening z = cz+4 ±3.2) so cars can drive in from the Dac Nguyet Lau gate
    flat.push(T.box(36, 1.3, 0.5, cx - 2, y0 + 0.65, cz + 13, KIT.templeRed));
    waterCol(cx - 20, cz + 12.75, cx + 16, cz + 13.25, y0 + 1.9);
    flat.push(T.box(0.5, 1.3, 13.8, cx + 16, y0 + 0.65, cz - 6.1, KIT.templeRed));
    flat.push(T.box(0.5, 1.3, 5.8, cx + 16, y0 + 0.65, cz + 10.1, KIT.templeRed));
    waterCol(cx + 15.75, cz - 13, cx + 16.25, cz + 0.8, y0 + 1.9);
    waterCol(cx + 15.75, cz + 7.2, cx + 16.25, cz + 13, y0 + 1.9);
    // brick path: steps foot -> tam quan -> over the grass to the hall doors
    // (half-width 1.7 fits the 3.4 m gate opening; round-7 VIEC item 3)
    walkG.push(T.ribbonUV([[hucSX - 0.2, hucSZ], [hucGX - 3, hucGZ - 0.5], [cx + 18, cz + 4], [hx + 9.5, hz]], 1.7, 0.68, 4));
    waterCol(hx - 8.5, hz - 5, hx + 8.5, hz + 5, y0 + 8);   // hall solid for vehicles too (addBoxCol is lowercase-only)
    addBoxCol(cx + 12, cz - 8, 8, 5.5, 5, y0);
    addBoxCol(tx, tz, 6, 6, 9, y0);
    addTree(cx + 12, cz + 16, 1.15, false);
    addTree(cx - 16, cz - 8, 1.0, false);
    addTree(cx + 2, cz + 17, 0.8, true);
    // extra greens kept OFF the rng stream (fixed ry/shade) so stoolSpots etc.
    // stay byte-identical to the old build's seed sequence
    LI.treeT.push({ x: cx + 12, z: cz - 16, ry: 1.7, s: 0.9 });
    LI.treeC.push({ x: cx + 12, z: cz - 16, ry: 1.7, s: 0.9, c: shade(KIT.leaf, 1.0) });
    LI.willT.push({ x: cx - 12, z: cz + 14, ry: 4.2, s: 1.0 });
    LI.willC.push({ x: cx - 12, z: cz + 14, ry: 4.2, s: 1.0, c: shade(KIT.willow, 0.95) });
    LI.treeT.push({ x: cx + 20, z: cz + 1, ry: 2.6, s: 0.85 });
    LI.treeC.push({ x: cx + 20, z: cz + 1, ry: 2.6, s: 0.85, c: shade(KIT.leafDark, 1.05) });
    // round-7 VIEC item 3: old trees (co thu) + bushes so the islet is not a
    // flat pale-green field. Fixed ry/shade, OFF the rng stream (see above);
    // all kept clear of the brick path, the hall and the eye-level views.
    for (const [ox, oz, os, ory, oc] of [
      [cx - 20, cz - 13, 1.6, 0.7, KIT.leafDark], [cx + 9, cz + 18, 1.5, 2.2, KIT.leaf],
      [cx + 24, cz - 15, 1.45, 4.0, KIT.leafDark]]) {
      LI.treeT.push({ x: ox, z: oz, ry: ory, s: os });
      LI.treeC.push({ x: ox, z: oz, ry: ory, s: os, c: shade(oc, 0.95) });
    }
    for (const [bx2, bz2, bs, will] of [
      [cx + 18, cz + 10, 0.45, false], [cx - 24, cz + 8, 0.42, false], [cx + 26, cz - 10, 0.4, false],
      [cx - 8, cz - 19, 0.5, false], [cx + 2, cz + 20, 0.38, true], [cx - 26, cz - 4, 0.44, false],
      [cx + 30, cz + 2, 0.36, false]]) {
      if (will) {
        LI.willT.push({ x: bx2, z: bz2, ry: 1.1, s: bs });
        LI.willC.push({ x: bx2, z: bz2, ry: 1.1, s: bs, c: shade(KIT.willow, 0.9) });
      } else {
        LI.treeT.push({ x: bx2, z: bz2, ry: bs * 7, s: bs });
        LI.treeC.push({ x: bx2, z: bz2, ry: bs * 7, s: bs, c: shade(KIT.leafDark, 1.0) });
      }
    }
    // stone revetment (bo ke da): one deterministic block ring around the shore,
    // gap where the bridge steps cross the rim (theta ~0.183). Deterministic
    // noise, no rng calls. Tops sit at a uniform 0.516 = rim cap 0.500 + 16 mm:
    // the old per-block +-30 mm jitter lapped the rim cap at dy < 15 mm all the
    // way round the islet -> z-fighting (code35 round 2).
    for (let i = 0; i < 56; i++) {
      const th = (i / 56) * Math.PI * 2;
      const dth = Math.atan2(Math.sin(th - 0.1832), Math.cos(th - 0.1832));
      if (Math.abs(dth) < 0.1) continue;                       // steps crossing
      const fr = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1;
      const rr = 46.8 + fr * 0.7;
      const hh = 1.3 + fr * 0.2;
      flat.push(T.box(3.0 + fr * 1.2, hh, 1.0 + fr * 0.4,
        cx + Math.cos(th) * rr, 0.516 - hh / 2, cz + Math.sin(th) * rr,
        [0x6e675c, 0x7c7568, 0x625b50][i % 3], Math.atan2(-Math.cos(th), -Math.sin(th))));
    }
    // -- Tháp Bút (Pen Tower) + Đài Nghiên (Inkstone) at the bridge's shore
    // end, on the promenade south/north of the bridge mouth (clear of the
    // lamp poles at (258.8,-39.7)/(259.2,37.7) and the bench skip zone).
    const bx = 256, bz = -34;
    flat.push(T.box(3.4, 1.0, 3.4, bx, 0.5, bz, STONE));
    flat.push(T.box(2.2, 2.6, 2.2, bx, 2.3, bz, STONE));
    flat.push(T.box(2.6, 0.35, 2.6, bx, 3.75, bz, KIT.roofTile));
    flat.push(T.box(1.7, 2.2, 1.7, bx, 5.0, bz, STONE));
    flat.push(T.box(2.1, 0.3, 2.1, bx, 6.25, bz, KIT.roofTile));
    flat.push(T.cyl(0, 0.42, 1.4, 4, bx, 7.1, bz, 0x6e675c, Math.PI / 4));   // pen-nib tip
    waterCol(bx - 1.7, bz - 1.7, bx + 1.7, bz + 1.7, 7.8);
    const ix = 257, iz = -8;
    flat.push(T.box(2.6, 0.9, 2.6, ix, 0.45, iz, STONE));
    const slab = T.box(2.2, 0.5, 1.5, 0, 0, 0, STONE);
    slab.rotateZ(0.35);
    slab.translate(ix, 1.15, iz);
    flat.push(slab);
    const ink = T.box(1.7, 0.16, 1.1, 0, 0, 0, 0x2a2622);
    ink.rotateZ(0.35);
    ink.translate(ix, 1.42, iz);
    flat.push(ink);
    waterCol(ix - 1.3, iz - 1.3, ix + 1.3, iz + 1.3, 1.6);
    T.srgb(false);
  })();

  // ---- The Huc bridge (vermilion timber) — ONE span, shore -> islet ----
  (function hucBridge() {
    // round-6: the concrete causeway is gone. ONE continuous red timber bridge
    // runs straight from the shore (252,-20) to the islet rim: one deck colour,
    // one plank style, unbroken railings, evenly spaced round piles under the
    // deck (tops 0.45 m below it), gently bowed plan + arched deck. No tube
    // arches, nothing pierces the deck surface.
    T.srgb(true);
    const RED = 0x9c3524, RED_D = 0x7c2a1c, PILE = 0x8a2f1f;
    const perpAng = Math.atan2(-hucBpz, hucBpx);   // aligns box x-axis across the deck
    const pts = hucBridgePts, ys = hucBridgeYs;
    const hucAt = (t) => {
      const fi = t * hucBN, i0 = Math.min(hucBN - 1, Math.floor(fi)), ft = fi - i0;
      return [lerp(pts[i0][0], pts[i0 + 1][0], ft),
              lerp(pts[i0][1], pts[i0 + 1][1], ft),
              lerp(ys[i0], ys[i0 + 1], ft)];
    };
    // round-7 VIEC: deck ~4 m wide (half 2.0) — transverse wood planks in two
    // red-brown tones with 12 cm gaps over a dark under-layer, so the gaps read
    // clearly; the old bare vermilion strip is gone (fascia keeps the red line).
    const PLK_A = 0x7c4023, PLK_B = 0x8d5130, DECK_D = 0x5f2818;
    flatDS.push(T.ribbon(pts, 2.0, ys, DECK_D));                           // dark under-layer
    flatDS.push(T.ribbon(pts, 2.15, ys.map((v) => v - 0.22), RED_D));      // dark fascia
    for (let i = 0; i < 280; i++) {                                        // transverse planks
      const [px, pz, dy] = hucAt(0.006 + (i / 279) * 0.988);
      flat.push(T.box(3.9, 0.09, 0.46, px, dy + 0.045, pz, i % 2 ? PLK_A : PLK_B, perpAng));
    }
    // evenly spaced round timber piles + cross beams under the deck, t=0.1..0.9
    for (let k = 0; k <= 10; k++) {
      const [px, pz, dy] = hucAt(0.1 + k * 0.08);
      const top = dy - 0.45, bot = -1.2;
      for (const side of [-1, 1]) {
        const qx = px + hucBpx * side * 1.35, qz = pz + hucBpz * side * 1.35;
        flat.push(T.cyl(0.26, 0.3, top - bot, 8, qx, (top + bot) / 2, qz, PILE));
      }
      flat.push(T.box(3.5, 0.4, 0.42, px, dy - 0.72, pz, PILE, perpAng));  // cross beam
    }
    // railings t=0.012..0.917 at ±1.9 (opening only at the islet steps): posts
    // every ~1.4 m + two evenly spaced horizontal bars (round-7 VIEC item 1).
    for (const side of [-1, 1]) {
      const rp = [], ry = [];
      for (let i = 0; i <= 108; i++) {
        const [px, pz, dy] = hucAt(0.012 + (i / 108) * 0.905);
        rp.push([px + hucBpx * side * 1.9, pz + hucBpz * side * 1.9]);
        ry.push(dy);
      }
      flatDS.push(T.ribbon(rp, 0.1, ry.map((v) => v + 1.0), KIT.bridgeRed));
      flatDS.push(T.ribbon(rp, 0.09, ry.map((v) => v + 0.5), KIT.bridgeRed));
      let acc = 0;
      for (let i = 1; i < rp.length; i++) {
        acc += Math.hypot(rp[i][0] - rp[i - 1][0], rp[i][1] - rp[i - 1][1]);
        if (acc < 1.4) continue;
        acc = 0;
        flat.push(T.box(0.15, 1.05, 0.15, rp[i][0], ry[i] + 0.52, rp[i][1], RED_D));
      }
    }
    // railing colliders: dense samples ALONG each rail line (sealed, no slots),
    // tagged .rail = 1 like base so ghostmap_test skips them; inner faces ±1.67
    // -> car centre corridor ±1.3 m on the ~4 m deck.
    for (const side of [-1, 1]) {
      for (let j = 0; j <= 200; j++) {
        const [px, pz] = hucAt(0.012 + (j / 200) * 0.905);
        const rx = px + hucBpx * side * 2.05, rz = pz + hucBpz * side * 2.05;
        const rc = waterCol(rx - 0.38, rz - 0.38, rx + 0.38, rz + 0.38, 2.4);
        if (rc) rc.rail = 1;
      }
    }
    // shore gate at the bridge head, posts straddling the mouth
    {
      const [px, pz, py] = hucAt(0.012);
      const wx = hucEX - hucSHX, wz = hucEZ - hucSHZ, wl = Math.hypot(wx, wz);
      const gAngS = Math.atan2(-wz / wl, wx / wl);   // walking direction S->E
      const tx = -wz / wl, tz = wx / wl;             // across-deck unit vector
      for (const side of [-1, 1]) {
        const gx = px + tx * side * 2.05, gz = pz + tz * side * 2.05;
        flat.push(T.box(0.5, 3.2, 0.5, gx, py + 1.6, gz, RED, gAngS));
        waterCol(gx - 0.35, gz - 0.35, gx + 0.35, gz + 0.35, py + 3.4);
      }
      flat.push(T.box(4.6, 0.45, 0.5, px, py + 3.4, pz, RED_D, gAngS + Math.PI / 2));
      flat.push(T.box(5.4, 0.3, 1.4, px, py + 3.78, pz, KIT.roofTile, gAngS + Math.PI / 2));
    }
    // steps deck -> grass across the rim, then the tam quan gate beyond.
    for (let i = 0; i < 4; i++) {
      const st = (i + 0.5) / 4;
      const sx = lerp(hucEX, hucSX, st), sz = lerp(hucEZ, hucSZ, st);
      const sy = lerp(0.9, ISLE_Y, st);
      flat.push(T.box(4.0, 0.32, hucST / 4 + 0.25, sx, sy - 0.16, sz, shade(RED, 0.92), perpAng));
    }
    // -- round-7 VIEC: the old yellow pavilion-on-posts read as a watchtower.
    // Rebuilt as a LOW tam quan: red posts + yellow side bays under one tiled
    // gable roof with upturned ends (dau dao) and a small round window in the
    // east gable. Opening between the main posts ~3.75 m admits the 3.4 m path.
    const gAng = Math.atan2(-hucUZ, hucUX);   // local x = walking dir, local z = across
    for (const side of [-1, 1]) {
      // main posts flanking the opening
      const gx = hucGX + hucBpx * side * 2.15, gz = hucGZ + hucBpz * side * 2.15;
      flat.push(T.box(0.6, 2.9, 0.6, gx, ISLE_Y + 1.45, gz, RED, gAng));
      waterCol(gx - 0.4, gz - 0.4, gx + 0.4, gz + 0.4, ISLE_Y + 3.1);
      // outer posts + yellow side bay panel with red trim (outboard)
      const ox = hucGX + hucBpx * side * 3.6, oz = hucGZ + hucBpz * side * 3.6;
      flat.push(T.box(0.55, 2.6, 0.55, ox, ISLE_Y + 1.3, oz, RED, gAng));
      waterCol(ox - 0.4, oz - 0.4, ox + 0.4, oz + 0.4, ISLE_Y + 2.8);
      const wx = hucGX + hucBpx * side * 2.95, wz = hucGZ + hucBpz * side * 2.95;
      flat.push(T.box(0.3, 2.4, 1.5, wx, ISLE_Y + 1.2, wz, 0xc9a227, gAng));
      flat.push(T.box(0.42, 0.28, 1.7, wx, ISLE_Y + 2.5, wz, RED_D, gAng));
      waterCol(wx - 0.5, wz - 0.95, wx + 0.5, wz + 0.95, ISLE_Y + 2.6);
    }
    // lintel across + low gable roof (ridge across the path) + ridge beam
    flat.push(T.box(0.55, 0.5, 7.9, hucGX, ISLE_Y + 3.0, hucGZ, RED_D, gAng));
    flat.push(T.prism(2.6, 1.15, 8.4, hucGX, ISLE_Y + 3.3, hucGZ, KIT.roofTile, gAng));
    flat.push(T.box(0.42, 0.3, 8.7, hucGX, ISLE_Y + 4.42, hucGZ, RED_D, gAng));
    // upturned eave tips (dau dao) at both transverse ends of the ridge
    for (const side of [-1, 1]) {
      const tipG = new THREE.BoxGeometry(0.4, 0.26, 1.4);
      tipG.rotateX(side * 0.5);   // lifts the outer end (ridge runs ~world z)
      tipG.translate(hucGX + hucBpx * side * 4.45, ISLE_Y + 4.6, hucGZ + hucBpz * side * 4.45);
      flat.push(T.paint(tipG, KIT.roofTile));
    }
    // round window in the east gable (hole axis along the walking direction)
    const winG = new THREE.TorusGeometry(0.38, 0.09, 6, 16);
    winG.rotateY(gAng + Math.PI / 2);
    winG.translate(hucGX + hucUX * 1.28, ISLE_Y + 3.75, hucGZ + hucUZ * 1.28);
    flat.push(T.paint(winG, KIT.templeGold));
    const discG = new THREE.CircleGeometry(0.33, 16);
    discG.rotateY(gAng + Math.PI / 2);
    discG.translate(hucGX + hucUX * 1.27, ISLE_Y + 3.75, hucGZ + hucUZ * 1.27);
    flat.push(T.paint(discG, 0x2a1c14));
    T.srgb(false);
  })();

  // ---- Turtle Tower (Tháp Rùa) on its planted mound islet ----
  const plasG = [];   // tower plaster tiers -> worn_plaster_wall PBR mesh (ochre-tinted)
  // code117: the podium/railing/cornices/tiled roofs/finial used to be merged
  // into the city-wide 'flatVC' mesh, so addons could not hide them. Split out
  // into their own mesh 'thap_cu' so muon_dia_danh.js can retire the procedural
  // tower when the real Sketchfab model takes over (and bring it back beyond 350 m).
  const thapG = [];   // procedural Turtle Tower stonework -> mesh 'thap_cu'
  (function turtleTower() {
    const cx = L.turtle.x, cz = L.turtle.z, y0 = ISLE_Y;
    const MOSS = 0x66743f, STONE = 0x948d78, OPEN = 0x241d16, TILE = 0x8a4a30;
    // round-4 §3: was three stacked plain boxes — now a planted mound with a
    // 3-tier Pháp-Việt tower: ochre plaster, moss wicking, arched openings,
    // stone cornices, a small tiled pyramid roof per tier, podium railing.
    flat.push(T.cyl(9.5, 15.5, 1.8, 28, cx, y0 + 0.9, cz, KIT.grassDark));  // grass mound
    const my = y0 + 1.8;                                                     // mound top
    thapG.push(T.box(10.5, 1.1, 10.5, cx, my + 0.55, cz, STONE));             // stone podium
    thapG.push(T.box(9.2, 0.35, 9.2, cx, my + 1.27, cz, shade(STONE, 1.12))); // podium cap
    // railing ring on the podium terrace (round-4 §3 "lan can")
    const rh = my + 1.45;
    for (const s of [-1, 1]) {
      thapG.push(T.box(9.0, 0.09, 0.09, cx, rh + 0.62, cz + s * 4.4, shade(STONE, 1.1)));
      thapG.push(T.box(0.09, 0.09, 9.0, cx + s * 4.4, rh + 0.62, cz, shade(STONE, 1.1)));
      for (const p of [-3.6, -1.2, 1.2, 3.6]) {
        thapG.push(T.box(0.11, 0.62, 0.11, cx + p, rh + 0.31, cz + s * 4.4, shade(STONE, 1.02)));
        thapG.push(T.box(0.11, 0.62, 0.11, cx + s * 4.4, rh + 0.31, cz + p, shade(STONE, 1.02)));
      }
    }
    // three tiers: [width, wall height, opening wall height]
    const tiers = [[7.0, 3.3, 2.35], [5.2, 2.8, 1.7], [3.7, 2.4, 1.4]];
    let y = my + 1.45;
    for (let i = 0; i < 3; i++) {
      const tw = tiers[i][0], th = tiers[i][1], wallH = tiers[i][2];
      const bg = new THREE.BoxGeometry(tw, th, tw);
      bg.translate(cx, y + th / 2, cz);
      plasG.push(bg);                                          // ochre plaster body
      thapG.push(T.box(tw + 0.16, 0.5, tw + 0.16, cx, y + 0.25, cz, MOSS));  // moss wicking
      // arched openings on all four faces (door-scale on tier 1, windows above)
      const aw = i === 0 ? 1.5 : 1.05, rh2 = wallH - aw / 2;
      for (const f of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ox = cx + f[0] * (tw / 2 + 0.04), oz = cz + f[1] * (tw / 2 + 0.04);
        if (f[0]) thapG.push(T.box(0.2, rh2, aw, ox, y + 0.5 + rh2 / 2, oz, OPEN));
        else      thapG.push(T.box(aw, rh2, 0.2, ox, y + 0.5 + rh2 / 2, oz, OPEN));
        const cap = new THREE.CylinderGeometry(aw / 2, aw / 2, 0.2, 12);
        if (f[0]) cap.rotateZ(Math.PI / 2); else cap.rotateX(Math.PI / 2);
        cap.translate(ox, y + 0.5 + rh2, oz);
        thapG.push(T.paint(cap, OPEN));
      }
      // stone cornice + small tiled pyramid roof per tier
      thapG.push(T.box(tw + 0.75, 0.32, tw + 0.75, cx, y + th + 0.16, cz, shade(STONE, 1.05)));
      thapG.push(T.box(tw + 1.5, 0.16, tw + 1.5, cx, y + th + 0.4, cz, TILE));
      thapG.push(T.cyl(0, tw * 0.74, 1.35, 4, cx, y + th + 1.13, cz, TILE, Math.PI / 4));
      y += th + 1.15;
    }
    // gold lotus-bud finial on the top roof
    thapG.push(T.cyl(0.1, 0.22, 1.9, 6, cx, y + 0.55, cz, KIT.templeGold));
    thapG.push(T.cyl(0.3, 0.22, 0.55, 6, cx, y + 1.7, cz, KIT.templeGold));
    addBoxCol(cx, cz, 8.5, 8.5, 15, y0);
    // trees on and around the mound
    addTree(cx + 12, cz + 6, 0.85, false);
    addTree(cx - 10, cz - 9, 0.75, true);
    addTree(cx + 4, cz + 13.5, 0.7, true);
    addTree(cx - 12, cz + 10, 0.65, false);
  })();

  // textured ground patch: plane over a plain slab, uv scaled so tiles are `tile` metres
  function tiledPatch(w, d, cx, cz, y, tile) {
    const pg = new THREE.PlaneGeometry(w, d, Math.ceil(w / 20), Math.ceil(d / 20));
    pg.rotateX(-Math.PI / 2);
    const uv = pg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (d / tile));
    const pm = new THREE.Mesh(pg, paveMat);
    pm.name = 'patch' + y;   // coplanar_test.py names layers by mesh name
    pm.position.set(cx, y, cz);
    pm.userData.noCast = true;   // shadowize(): ground must not cast
    group.add(pm);
  }

  // ================= OLD QUARTER =================
  flat.push(T.box(600, 0.06, 595, 610, -0.06, -342.5, KIT.roadOld));   // top -0.03: 50 mm under the tile patch; pavement x310..910 z-640..-45 (the south street, z -60, has houses on both sides)
  tiledPatch(600, 595, 610, -342.5, 0.020, 4);                       // tiles 0.020: 16 mm over the lanes (0.036), 26 mm under the streets (0.046)
  const OQX = [], OQZ = [];
  for (let i = 0; i <= 9; i++) OQX.push(320 + 62 * i);
  for (let j = 0; j <= 9; j++) OQZ.push(-60 - 62 * j);
  // faded tarpaulin awning colours (old Hanoi, not toy-bright)
  const awnCols = [0xa8574a, 0x5b7f96, 0x66907a, 0xc09a4a, 0x8a6f96, 0xb0708a];
  // aged house paint: mustard / cream / sage / grey / tan — the real Old Quarter palette
  const OQ_PAINT = [0xc9b280, 0xb7a58c, 0x9aa88f, 0xc4c0b4, 0xa8927b, 0x8f9b93, 0xd3c39a, 0xb0977f];
  // pitched roof geometry: unit prism, ridge baked along X (instance sx = width, sz = depth)
  const roofGeo = T.prism(1, 1.15, 1, 0, 0, 0, 0xffffff, Math.PI / 2);
  // street-side facade planes per OQ house — props snap signs/AC onto the real wall
  const oqFaces = [];
  const roofSpots = [];   // {x,z,w,d,ry,flat,top,...} per house roof (addons/roofs.js)
  function oqHouse(x, zc, faceS) {
    const floors = 3 + (rng() < 0.55 ? 1 : 0) + (rng() < 0.2 ? 1 : 0);
    const wBase = 4.3 + rng() * 0.8;
    // facades pass: per-lot hash rng so the shared rng sequence (and the whole
    // layout after this) stays identical. Lots only get TALLER (dressing hangs
    // AC/laundry on floors 1-2) and range 3.8..5.25 m wide like real nhà ống.
    const hr = mulberry32((Math.round(x * 10) * 73856093) ^ (Math.round(zc * 10) * 19349663) ^ 0x2f6b);
    const extra = hr() < 0.16 ? 1 + (hr() < 0.45 ? 1 : 0) + (hr() < 0.2 ? 1 : 0) : 0;
    const h = (floors + extra) * 3.15 + 0.4;
    const w = clamp(wBase - 0.6 + hr() * 1.0, 3.8, 5.25);
    const d = 11 + rng() * 2.5;
    const fc = OQ_PAINT[Math.floor(rng() * OQ_PAINT.length)];
    LI.facade.push({ x, y: 0, z: zc, sx: w, sy: h, sz: d, c: shade(fc, 0.88 + rng() * 0.2), cell: (rng() * 4) | 0 });
    const zf = zc + faceS * (d / 2);
    oqFaces.push({ x, z: zf, fs: faceS, row: zc + faceS * 13.5, w, h, floors: floors + extra });
    const open = rng() < 0.74;
    if (open) {
      // ground floor = open shop, warm interior light + goods, not a black block
      // near-white tint: the shelf/goods structure comes from the shopfront
      // map+emissiveMap, not from a flat slab color
      LI.shop.push({ x, y: 0.08, z: zf + faceS * 0.06, sx: w - 1.0, sy: 2.35, sz: 0.1,
                     c: rng() < 0.5 ? 0xffffff : 0xffe3bd });
      const nG = 1 + ((rng() * 3) | 0);
      for (let g = 0; g < nG; g++)
        LI.goods.push({ x: x + (rng() - 0.5) * (w - 1.6), y: 0, z: zf + faceS * (0.7 + rng() * 1.0),
                        ry: rng() * TAU, sx: 0.5 + rng() * 0.25, sy: 0.4 + rng() * 0.2,
                        sz: 0.45, c: rng() < 0.5 ? 0x9a7b52 : 0x7d6244 });
    } else {
      // BUG_050301: nhà nghỉ An Bình lot (x≈513.9, zc=-170.5, facade z≈-176.8
      // facing the z=-184 street) — the closed grey shutter band sat IN FRONT
      // of the glass door life.js hangs on that facade and hid it. Skip the
      // band there; the colour draw still happens so the seeded world stays
      // byte-identical.
      const abInn = faceS < 0 && zc > -173 && zc < -168 && Math.abs(x - 513.9) < 3;
      const bc = rng() < 0.5 ? 0x7d6a56 : 0x68767e;   // closed shutters
      if (!abInn)
        LI.band.push({ x, y: 0.05, z: zf + faceS * 0.14, sx: w - 0.5, sy: 2.7, sz: 0.28, c: bc });
    }
    // BUG_035001 #7: Hàng Bạc gold-shop lot — the blue fascia band made the
    // storefront unreadable; trade.js hangs a gold-on-red sign over the door.
    // rng draws below are NOT skipped, so the seeded world stays identical.
    const hbGold = faceS < 0 && zc > -173 && zc < -168 && Math.abs(x - 599) < 4;
    if (rng() < 0.8) {
      if (!hbGold)
        LI.band.push({ x, y: 3.4, z: zf + faceS * 0.2, sx: w - 1.0, sy: 0.75, sz: 0.16,
                       c: awnCols[Math.floor(rng() * awnCols.length)] });
      else rng();   // keep the palette draw so later lots stay byte-identical
    }
    // roof: 55% pitched (corrugated iron / old tile), else flat concrete + parapet
    const pitched = rng() < 0.55;
    let roofTop = h, ridge = h;
    if (pitched) {
      const corrugated = rng() < 0.6;
      const rsy = 0.9 + rng() * 0.5;
      ridge = h - 0.08 + rsy * 1.15;   // roofGeo prism is 1.15 tall
      LI[corrugated ? 'roofC' : 'roofT'].push({ x, y: h - 0.08, z: zc,
        sx: w + 0.7, sy: rsy, sz: d + 0.7,
        c: corrugated ? (rng() < 0.5 ? 0x8a8f94 : 0x77808a)
                      : (rng() < 0.5 ? 0x9a5a44 : 0x8a4f3e) });
      roofTop = h + 1.0;
      if (rng() < 0.3)   // tum: small skylight box on the slope
        LI.parapet.push({ x: x + (rng() - 0.5) * (w - 2), y: h + 0.45, z: zc + faceS * (d * 0.22),
                          sx: 0.9, sy: 0.55, sz: 0.9, c: 0x6f7377 });
    } else {
      LI.parapet.push({ x, y: h, z: zc, sx: w + 0.25, sy: 0.75, sz: d + 0.25,
                        c: rng() < 0.3 ? KIT.roofGray : shade(fc, 0.7) });
      if (rng() < 0.25)
        LI.cap.push({ x, y: h + 0.75, z: zc, sx: w + 0.5, sy: 0.55, sz: d + 0.5, c: KIT.roofTile });
      roofTop = h + 0.75;
    }
    let tank = null;
    if (rng() < 0.65) {  // stainless steel water tank on the roof
      tank = [x + (rng() - 0.5) * (w - 2.2), zc + (rng() - 0.5) * (d - 3.0)];
      LI.tank.push({ x: tank[0], y: roofTop - 0.1, z: tank[1],
                     sx: 1.3, sy: 1.5, sz: 1.3, c: 0xd4d8dc });   // 1.3 m: reads from the air
    }
    // roof clutter anchors for addons/roofs.js (flat slab top or pitched ridge)
    roofSpots.push({ x, z: zc, w, d, ry: 0, fs: faceS, flat: !pitched, top: pitched ? ridge : roofTop,
                     eave: h, tank, kind: 'oq' });
    for (let f = floors; f < floors + extra; f++) {   // extra storeys: hash-rng balconies
      if (hr() < 0.5) {
        const by = f * 3.15 + 0.4;
        LI.balcony.push({ x, y: by, z: zf + faceS * 0.55, sx: w - 1.2, sy: 0.16, sz: 1.1, c: KIT.concrete });
        LI.balcony.push({ x, y: by + 0.16, z: zf + faceS * 1.02, sx: w - 1.2, sy: 0.7, sz: 0.1, c: shade(fc, 0.55) });
        if (hr() < 0.7)
          LI.plant.push({ x: x + (hr() - 0.5) * (w - 2), y: by + 0.16, z: zf + faceS * 0.6,
                          sx: 1.1, sy: 0.5, sz: 0.45, c: hr() < 0.5 ? KIT.leaf : KIT.leafDark });
      }
    }
    for (let f = 1; f < floors; f++) {
      if (rng() < 0.45) {
        const by = f * 3.15 + 0.4;
        LI.balcony.push({ x, y: by, z: zf + faceS * 0.55, sx: w - 1.2, sy: 0.16, sz: 1.1, c: KIT.concrete });
        LI.balcony.push({ x, y: by + 0.16, z: zf + faceS * 1.02, sx: w - 1.2, sy: 0.7, sz: 0.1, c: shade(fc, 0.55) });
        if (rng() < 0.6)
          LI.plant.push({ x: x + (rng() - 0.5) * (w - 2), y: by + 0.16, z: zf + faceS * 0.6,
                          sx: 1.1, sy: 0.5, sz: 0.45, c: rng() < 0.5 ? KIT.leaf : KIT.leafDark });
      }
    }
    if (rng() < 0.6) {
      const ac = awnCols[Math.floor(rng() * awnCols.length)];
      LI.awning.push({ x, y: 2.95, z: zf + faceS * 0.85, rx: faceS * 0.28,
                       sx: w - 0.4, sy: 0.1, sz: 1.7, c: ac });
      // two steel posts hold the awning up — no floating tarps.
      // GIAO LẠI #2: 2.9 left the tip poking through the tilted tarp (outer edge
      // dips to ~2.71 at the post line); 2.72 ends inside the tarp, no knob.
      LI.awPost.push({ x: x - (w / 2 - 0.45), y: 0, z: zf + faceS * 1.55, sx: 0.07, sy: 2.72, sz: 0.07, c: 0x3a3f44 });
      LI.awPost.push({ x: x + (w / 2 - 0.45), y: 0, z: zf + faceS * 1.55, sx: 0.07, sy: 2.72, sz: 0.07, c: 0x3a3f44 });
    }
    addBoxCol(x, zc, w, d, h, 0);
  }
  for (let j = 0; j <= 9; j++) {
    const zs = OQZ[j];
    for (let i = 0; i < 9; i++) {
      const x0 = OQX[i] + 8, x1 = OQX[i + 1] - 8;
      for (let x = x0; x <= x1; x += 5.3) {
        oqHouse(x + (rng() - 0.5) * 0.6, zs - 13.5, +1);
        oqHouse(x + (rng() - 0.5) * 0.6, zs + 13.5, -1);
      }
    }
  }
  // 15cm concrete curbs edging the 7m roadway, skipped at the N-S lane crossings
  for (let j = 0; j <= 9; j++) {
    const zs = OQZ[j];
    for (let i = 0; i < 9; i++) {
      const x0 = OQX[i] + 2.4, len = OQX[i + 1] - 2.4 - x0, xc = x0 + len / 2;
      flat.push(T.box(len, 0.22, 0.18, xc, 0.075, zs - 3.5, KIT.curb));
      flat.push(T.box(len, 0.22, 0.18, xc, 0.075, zs + 3.5, KIT.curb));
    }
  }
  // big kapoks at OQ intersection corners (xà cừ — the street's shade trees)
  for (let j = 0; j <= 9; j += 3)
    for (let i = 0; i <= 9; i += 3)
      addKapok(OQX[i] + 5.6, OQZ[j] + 5.8, 0.9 + rng() * 0.5);
  // wire poles + lightsPoles (OQ intersections) + tangled wires
  const wirePts = [];
  const wpoleGeo = (function () {
    const gs = [
      T.cyl(0.13, 0.17, 7.2, 6, 0, 3.6, 0, KIT.pole),
      T.box(1.7, 0.12, 0.12, 0, 6.35, 0, 0x44484e),
      T.box(1.2, 0.1, 0.1, 0, 5.75, 0, 0x44484e),
    ];
    return mergeGeometries(gs, false);
  })();
  // the crossing lanes are 2.6 m wide: the corner poles stand on the pavement beside them.
  // BUG_015701: -2.1 left the base 0.8 m off the lane edge (< 1 m); -2.6 gives 1.3 m.
  const PX = -2.6;
  function addPole(x, z) {
    LI.wpole.push({ x, y: 0, z, ry: rng() * TAU });
    lightsPoles.push({ x, z, wp: true });      // wp: a real power pole stands here
  }
  for (let j = 0; j <= 9; j++) {
    const zs = OQZ[j];
    for (let i = 0; i <= 9; i++) addPole(OQX[i] + (i === 9 && j === 0 ? PX - 2.1 : PX), zs + 5.8);   // intersection poles, south side (the A1 corner keeps its total -4.7 step-aside)
    for (let i = 0; i < 9; i++) {
      const xc = OQX[i] + 31;
      LI.wpole.push({ x: xc, y: 0, z: zs + 5.8, ry: rng() * TAU });     // block-center poles, south
      LI.wpole.push({ x: xc, y: 0, z: zs - 5.8, ry: rng() * TAU });     // north side
      // south chain wires: intersection -> center -> next intersection
      T.wire(wirePts, OQX[i] + PX, zs + 5.8, xc, zs + 5.8, 6.3, 0.9);
      T.wire(wirePts, OQX[i] + PX, zs + 5.3, xc, zs + 5.3, 5.9, 1.1);
      T.wire(wirePts, xc, zs + 5.8, OQX[i + 1] + PX, zs + 5.8, 6.3, 0.9);
      T.wire(wirePts, xc, zs + 6.3, OQX[i + 1] + PX, zs + 6.3, 5.9, 1.2);
      // tangled diagonal drops from north-center pole across the street
      T.wire(wirePts, xc, zs - 5.8, OQX[i] + PX, zs + 5.8, 6.1, 1.4);
      T.wire(wirePts, xc, zs - 5.8, OQX[i + 1] + PX, zs + 5.8, 5.7, 1.6);
    }
  }
  // street-level life: food carts, plastic stools, parked motorbikes
  const stoolGeo = (() => { const g = new THREE.CylinderGeometry(0.17, 0.2, 0.34, 6); g.translate(0, 0.17, 0); return T.paint(g, 0xffffff); })();
  const cartGeo = (function () {
    const body = T.box(1.7, 0.9, 1.0, 0, 0.62, 0, 0x6a6a66);
    const pole = T.cyl(0.04, 0.04, 2.4, 5, 0, 1.6, 0, 0x444444);
    const can = (() => { const g = new THREE.CylinderGeometry(1.5, 1.6, 0.1, 8); g.translate(0, 2.75, 0); return T.paint(g, 0xffffff); })();
    const wheel1 = (() => { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 8); g.rotateX(Math.PI / 2); g.translate(-0.6, 0.3, 0.55); return T.paint(g, 0x222222); })();
    const wheel2 = wheel1.clone(); wheel2.translate(1.2, 0, 0);
    return { body: mergeAll([body, pole, wheel1, wheel2]), can };   // canopy separate: tinted per instance
  })();
  const motorGeo = (function () {
    const body = T.box(0.5, 0.42, 1.5, 0, 0.55, 0, 0xffffff);
    const seat = T.box(0.36, 0.14, 0.75, 0, 0.83, -0.15, 0x4a4038);
    const bar = T.box(0.66, 0.06, 0.06, 0, 1.06, 0.55, 0x575757);
    const wF = (() => { const g = new THREE.CylinderGeometry(0.26, 0.26, 0.09, 8); g.rotateX(Math.PI / 2); g.translate(0, 0.26, 0.62); return T.paint(g, 0x333333); })();
    const wR = wF.clone(); wR.translate(0, 0, -1.18);
    return mergeAll([body, seat, bar, wF, wR]);
  })();
  const stoolSpots = [], marketSpots = [];
  for (let c = 0; c < 13; c++) {                                        // food-cart clusters
    const j = 1 + Math.floor(rng() * 8), i = Math.floor(rng() * 9);
    const cx = OQX[i] + 12 + rng() * 38, cz = OQZ[j] + 5.4;
    LI.cart.push({ x: cx, y: 0, z: cz, ry: rng() * TAU, c: awnCols[Math.floor(rng() * awnCols.length)] });
    const nS = 3 + Math.floor(rng() * 4);
    for (let s = 0; s < nS; s++) {
      const a = rng() * TAU, r = 1.6 + rng() * 1.6;
      const sx = cx + Math.cos(a) * r, sz = cz + Math.sin(a) * r * 0.6;
      LI.stool.push({ x: sx, y: 0, z: sz, ry: rng() * TAU, c: rng() < 0.5 ? 0xc94040 : (rng() < 0.5 ? 0x3f6fb5 : 0x3f9b57) });
      if (stoolSpots.length < 60) stoolSpots.push({ x: sx, z: sz });
    }
    addBoxCol(cx, cz, 2, 1.4, 1.2, 0, 0, 'quầy hàng');
  }
  // parked motorbikes: dense rows hugging the curb, the way Old Quarter sidewalks look
  for (let j = 0; j <= 9; j++) {
    for (const side of [1, -1]) {
      for (let i = 0; i < 9; i++) {
        if (rng() < 0.22) continue;                       // some gaps along the street
        const n = 3 + ((rng() * 6) | 0);
        const zRow = OQZ[j] + side * (4.35 + rng() * 0.55);
        let x = OQX[i] + 7 + rng() * 34;
        for (let b = 0; b < n; b++) {
          LI.motor.push({
            x, y: 0, z: zRow + (rng() - 0.5) * 0.3,
            ry: Math.PI / 2 + (rng() - 0.5) * 0.22,
            c: KIT.scooter[(rng() * KIT.scooter.length) | 0],
          });
          x += 0.95 + rng() * 0.25;
          if (x > OQX[i + 1] - 7) break;
        }
      }
    }
  }
  for (const mp of [[352, -330], [610, -58], [878, -330], [610, -622], [450, -462], [760, -202]])
    marketSpots.push({ x: mp[0], z: mp[1] });

  // ---- filler village outside the districts ----
  (function village() {
    let placed = 0, guard = 0;
    while (placed < 340 && guard++ < 9000) {
      const x = -1420 + rng() * 3260, z = -1160 + rng() * 2320;
      if (blocked(x, z)) continue;
      if (x > 1390 && x < 1620 && Math.abs(z + 160) < 22) continue;   // keep bridge road east clear
      const w = 6 + rng() * 6, d = 7 + rng() * 7;
      const fl = 1 + Math.floor(rng() * 3), h = fl * 3.2 + 0.3;
      const fc = KIT.facade[Math.floor(rng() * KIT.facade.length)];
      const ry = (rng() < 0.5 ? 0 : Math.PI / 2) + (rng() - 0.5) * 0.3;
      LI.facade.push({ x, y: 0, z, ry, sx: w, sy: h, sz: d, c: shade(fc, 0.86 + rng() * 0.22), cell: (rng() * 4) | 0 });
      LI.parapet.push({ x, y: h, z, ry, sx: w + 0.3, sy: 0.6, sz: d + 0.3,
                        c: rng() < 0.4 ? KIT.roofTile : shade(fc, 0.62) });
      LI.band.push({ x, y: h - 1.4, z: z + d / 2 + 0.1, ry, sx: w - 1.2, sy: 0.9, sz: 0.15, c: 0x35506a });
      roofSpots.push({ x, z, w, d, ry, fs: 1, flat: true, top: h + 0.6, eave: h, tank: null, kind: 'village' });
      addBoxCol(x, z, w, d, h, 0, ry);
      placed++;
      if (rng() < 0.55) addTree(x + w * 0.8 + 2, z + d * 0.7 + 2, 0.65 + rng() * 0.6, rng() < 0.3);
    }
    let tg = 0;
    while (tg < 150 && guard++ < 14000) {                               // scattered grove trees
      const x = -1420 + rng() * 3260, z = -1160 + rng() * 2320;
      if (blocked(x, z)) continue;
      addTree(x, z, 0.7 + rng() * 0.8, rng() < 0.25);
      tg++;
    }
  })();

  // ================= TRAIN STREET (x=560, z -700..-980) =================
  const trainCafes = [];
  const tsLamps = [];   // wall-lantern spots: only where an awning actually exists
  (function trainStreet() {
    const z0 = -700, z1 = -980, zm = (z0 + z1) / 2, len = z0 - z1;
    flat.push(T.box(15, 0.06, len + 8, 560, 0, zm, 0x494339));          // dirty concrete, never washed-out white
    // round-4 §4: grey crushed-stone ballast (procedural PBR-ish canvas) as a
    // trapezoid bed under/beside the sleepers — was "scattered black blocks"
    const gcv = document.createElement('canvas');
    gcv.width = gcv.height = 256;
    const g2 = gcv.getContext('2d');
    g2.fillStyle = '#5f5b52'; g2.fillRect(0, 0, 256, 256);
    // low-contrast chips: bright/dark extremes were >1 luminance step per texel
    // and shimmered at distance (the "flickering street" complaint)
    for (let i = 0; i < 2200; i++) {                       // grey stone chips
      const v = 82 + ((rng() * 34) | 0);
      g2.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 6) + ')';
      const r = 1.8 + rng() * 3.4;
      g2.beginPath();
      g2.ellipse(rng() * 256, rng() * 256, r, r * (0.55 + rng() * 0.6), rng() * TAU, 0, TAU);
      g2.fill();
    }
    for (let i = 0; i < 600; i++) {                        // dark crevice speckle
      const v = 66 + ((rng() * 16) | 0);
      g2.fillStyle = 'rgb(' + v + ',' + v + ',' + (v - 3) + ')';
      g2.fillRect(rng() * 256, rng() * 256, 1 + rng() * 2, 1 + rng() * 2);
    }
    // the draws the old, denser texture used: the rest of the city must not move
    for (let i = 0; i < 1200 * 6 + 300 * 5; i++) rng();
    const gravelTex = new THREE.CanvasTexture(gcv);
    gravelTex.wrapS = gravelTex.wrapT = THREE.RepeatWrapping;
    gravelTex.colorSpace = THREE.SRGBColorSpace;
    gravelTex.anisotropy = 4;                              // real-GPU grazing-angle fix
    gravelTex.repeat.set(1.6, (len + 8) / 6);              // ~9 m x 6 m tiles: no sub-texel detail
    {
      // bed edges lifted 2 cm above the concrete slab top (0.03): coplanar
      // faces z-fought along the whole street
      const y1 = 0.17, hb = 4.2, ht = 2.9, zl = (len + 8) / 2;
      const pos = [], uvs = [], idx = [];
      const P = (x, y, z, u, v) => { pos.push(x, y, z); uvs.push(u, v); };
      const prof = [[-hb, 0.05], [-ht, y1], [ht, y1], [hb, 0.05]];
      for (let s = 0; s < 3; s++) {                        // west slope + top + east slope
        const i0 = pos.length / 3;
        P(prof[s][0], prof[s][1], -zl, 0, 0); P(prof[s + 1][0], prof[s + 1][1], -zl, 1, 0);
        P(prof[s + 1][0], prof[s + 1][1], zl, 1, 1); P(prof[s][0], prof[s][1], zl, 0, 1);
        idx.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);  // winding: outward/up normals
      }
      for (const zz of [-zl, zl]) {                        // end caps close the solid
        const ic = pos.length / 3;
        P(0, 0.05, zz, 0.5, 0.5);
        for (let s = 0; s < 3; s++) {
          const i1 = pos.length / 3;
          P(prof[s][0], prof[s][1], zz, 0, 0); P(prof[s + 1][0], prof[s + 1][1], zz, 1, 0);
          if (zz < 0) idx.push(ic, i1, i1 + 1); else idx.push(ic, i1 + 1, i1);
        }
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      bg.setIndex(idx);
      bg.computeVertexNormals();
      const bed = new THREE.Mesh(bg, new THREE.MeshStandardMaterial({
        map: gravelTex, roughness: 1.0, metalness: 0.0 }));
      bed.position.set(560, 0, zm);
      bed.userData.noCast = true;
      group.add(bed);
    }
    // rails rest ON the sleeper tops (0.26), were floating 4 cm above them
    flat.push(T.box(0.09, 0.16, len + 8, 559.28, 0.34, zm, 0x48484e));  // dark steel rails, not white
    flat.push(T.box(0.09, 0.16, len + 8, 560.72, 0.34, zm, 0x48484e));
    for (let z = z0 + 2; z > z1; z -= 1.3)
      LI.sleeper.push({ x: 560, y: 0.20, z, sx: 2.3, sy: 0.12, sz: 0.26, c: KIT.tie });
    function tsHouse(x, z, faceE) {
      const fl = 2 + (rng() < 0.4 ? 1 : 0), h = fl * 3.1 + 0.3;
      const d = 10 + rng() * 2;                                          // depth along x after ry
      const fc = KIT.facade[Math.floor(rng() * KIT.facade.length)];
      const ry = faceE * Math.PI / 2;
      const rz = -faceE * 0.055;                                         // lean over the rails
      LI.facade.push({ x, y: 0, z, ry, rz, sx: 4.6, sy: h, sz: d, c: shade(fc, 0.88 + rng() * 0.2), cell: (rng() * 4) | 0 });
      const xf = x + faceE * (d / 2);
      LI.band.push({ x: xf - faceE * 0.14, y: 0.05, z, rz, sx: 0.28, sy: 2.6, sz: 3.9,
                     c: rng() < 0.5 ? 0x6a5648 : 0x57656d });   // gable shutters, not black holes
      // balcony/rail/plant/awning stay clear of the train envelope (|x-560|<2.45,
      // top 3.7 m) — worst-case house front is x 557.7 / 562.3
      for (let f = 1; f < fl; f++) {
        if (rng() < 0.7) {
          const by = f * 3.1 + 0.3;
          LI.balcony.push({ x: xf + faceE * 0.35, y: by, z, sx: 0.8, sy: 0.15, sz: 3.6, c: KIT.concrete });
          LI.balcony.push({ x: xf + faceE * 0.62, y: by + 0.15, z, sx: 0.08, sy: 0.65, sz: 3.6, c: shade(fc, 0.55) });
          if (rng() < 0.5)
            LI.plant.push({ x: xf + faceE * 0.35, y: by + 0.15, z: z + (rng() - 0.5) * 2, sx: 0.36, sy: 0.45, sz: 1.0,
                            c: rng() < 0.5 ? KIT.leaf : KIT.leafDark });
        }
      }
      if (rng() < 0.5) {
        LI.awning.push({ x: xf + faceE * 0.35, y: 2.9, z, rz: -faceE * 0.26, sx: 0.8, sy: 0.1, sz: 4.0,
                         c: awnCols[Math.floor(rng() * awnCols.length)] });
        tsLamps.push({ x: xf + faceE * 0.35, y: 2.55, z });   // lantern hangs under this awning
      }
      addBoxCol(x, z, d, 4.6, h, 0);
    }
    for (let z = z0 - 3; z > z1 + 3; z -= 5.6) {
      tsHouse(551.2 - (rng() - 0.5), z, +1);
      tsHouse(568.8 + (rng() - 0.5), z + 2.4, -1);
    }
    for (let z = z0 - 6; z > z1; z -= 11) {                              // wires across the tracks
      T.wire(wirePts, 553, z, 567, z, 5.2, 0.8);
      T.wire(wirePts, 553, z - 1.5, 567, z - 1.5, 4.6, 1.0);
    }
    for (let s = 0; s < 8; s++) {                                        // stools/carts at the ends
      const z = s < 4 ? z0 + 4 - s * 2 : z1 - 4 + (s - 4) * 2;
      const side = s % 2 ? 1 : -1;                                       // kept off the track envelope
      LI.stool.push({ x: 560 + side * (3.9 + rng() * 2.2), y: 0.10, z, ry: rng() * TAU, c: rng() < 0.5 ? 0xc94040 : 0x3f6fb5 });
    }
    // ballast pebbles removed: 5-11 cm bright chips were sub-pixel at distance
    // and flickered; the (now low-contrast) texture carries the ballast alone.
    // Their random draws stay, or every house built after this would move.
    for (let z = z0 - 2; z > z1 + 2; z -= 1.1) { for (let i = 0; i < 6; i++) rng(); if (rng() >= 0.5) rng(); }
    // plastic-stool coffee clusters every ~35 m, alternating sides: crate
    // table, 4-6 stools, awning tied back against the house wall. Stools stay
    // inside |x-560| < 2.45 so the train passes clean.
    const stoolCols = [0xc94040, 0x3f6fb5, 0x3f9a55, 0xd9a53f];
    for (let z = z0 - 10, ci = 0; z > z1 + 6; z -= 26 + rng() * 18, ci++) {
      rng();                                         // was the random side
      const side = ci % 2 ? 1 : -1;                  // -1 west strip, +1 east strip
      const x0 = 560 + side * 2.45;
      const tc = { x: x0, z, side, stools: [] };
      trainCafes.push(tc);
      LI.goods.push({ x: x0, y: 0.45, z, ry: rng() * 0.6, sx: 0.72, sy: 0.56, sz: 0.56, c: 0x8a6f4c });
      const nS = 4 + ((rng() * 3) | 0);
      for (let s = 0; s < nS; s++) {
        const a = (s / nS) * TAU + rng() * 0.5;
        tc.stools.push({ x: x0 + Math.cos(a) * 0.6, z: z + Math.sin(a) * 1.2 });
        LI.stool.push({ x: x0 + Math.cos(a) * 0.6, y: 0.28, z: z + Math.sin(a) * 1.2,
                        ry: rng() * TAU, c: stoolCols[(rng() * stoolCols.length) | 0] });
      }
      if (rng() < 0.7) {
        LI.awning.push({ x: 560 + side * 2.9, y: 2.7, z, rz: side * 0.3, sx: 1.3, sy: 0.08, sz: 3.0,
                         c: awnCols[Math.floor(rng() * awnCols.length)] });
        tsLamps.push({ x: 560 + side * 2.9, y: 2.35, z });    // under the cafe awning
      }
    }
    // (red lantern strings over the street live in 27_props.js, on the shared
    // OQ lantern mesh, so they get the same night glow)
  })();

  // ================= LONG BIEN BRIDGE (z=-160, x 900..1420) =================
  (function longBien() {
    const bz = L.longBien.z;
    const smooth = (t) => t * t * (3 - 2 * t);
    const deckY = (x) => (x < 1000 ? 9 * smooth(clamp((x - 900) / 100, 0, 1))
                         : x > 1300 ? 9 * smooth(clamp((1420 - x) / 120, 0, 1)) : 9);
    const pts = [];
    for (let x = 900; x <= 1420; x += 10) pts.push([x, bz]);
    const ys = pts.map((p) => deckY(p[0]));
    flatDS.push(T.ribbon(pts, 8.4, ys.map((y) => y - 0.25), KIT.steelDark));     // girder deck
    // west end min 0.040: the OQ tile patch (y 0.020, x <= 910) laps the bridge
    // mouth; ys+0.02 sat within 15 mm of it for x ~ 900..902 -> z-fight (code35 r2)
    roadG.push(T.ribbonUV(pts, 7.0, ys.map((y) => Math.max(y + 0.02, 0.040)), 8)); // road surface
    for (const off of [-7.4, 7.4]) {                                             // sidewalks + rails
      const sp = pts.map((p) => [p[0], bz + off]);
      walkG.push(T.ribbonUV(sp, 0.85, ys.map((y) => y + 0.14), 4));              // patched concrete walkway
      // Q5-11: the north rail stops at x=1410 — the east approach street (x=1420)
      // crosses the rail line at the bridge mouth and must not run into rails.
      let rp = pts.map((p) => [p[0], bz + off * 1.12]);
      if (off > 0) rp = rp.filter((p) => p[0] <= 1410);
      const rys = ys.slice(0, rp.length);
      flatDS.push(T.ribbon(rp, 0.09, rys.map((y) => y + 1.05), KIT.steelRust));   // top rail
      flatDS.push(T.ribbon(rp, 0.06, rys.map((y) => y + 0.62), KIT.steelRust));   // mid rail
    }
    // #6: the deck is a flat ribbon, so on the land approaches nothing stood
    // under it — the raised girder + rust rails read as a floating brown box
    // from ground level. Concrete embankment skirt under both ramp spans.
    T.srgb(true);   // code53: skirt + arcade hexes are sRGB intent
    const skirt = (x) => {
      const h = deckY(x + 5) - 0.25;
      if (h < 0.4) return;
      for (const s of [-8.4, 8.4]) flatDS.push(T.box(10.4, h, 0.6, x + 5, h / 2, bz + s, 0x5d594e));
    };
    for (let x = 900; x < 1000; x += 10) skirt(x);
    for (let x = 1300; x < 1420; x += 10) skirt(x);
    // code53 VIEC #2: simple brick arcade under the approach ramps — piers +
    // half-arch rings, the Long Bien viaduct silhouette. Merged into flatDS
    // (no extra draw calls); no colliders (piers sit behind the deck rails).
    for (const [xa, xb] of [[900, 1000], [1300, 1420]]) {
      for (let x = xa; x < xb; x += 10) {
        const h = deckY(x + 5) - 0.25;
        if (h < 2.2) continue;
        for (const s of [-1, 1]) {
          const zz = bz + s * 8.9;
          flatDS.push(T.box(2.2, h, 1.0, x, h / 2, zz, 0x59301f));
          flatDS.push(T.box(2.2, h, 1.0, x + 10, h / 2, zz, 0x59301f));
          if (h >= 5.0) {                                    // brick half-arch ring
            const cx = x + 5, rad = 3.6, cy = h - rad - 0.55;
            for (let i = 0; i < 7; i++) {
              const a = Math.PI * (i + 0.5) / 7;
              const gb = T.box(1.9, 0.85, 1.0, 0, 0, 0, 0x7a4030);
              gb.rotateZ(a - Math.PI / 2);
              gb.translate(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, zz);
              flatDS.push(gb);
            }
          }
        }
      }
    }
    T.srgb(false);
    for (let x = 900.6; x <= 1419.4; x += 1.2) {                                 // railing posts every 1.2m
      const yy = deckY(x) + 0.14;
      for (const sz of [-8.29, 8.29]) {
        if (sz > 0 && x > 1410) continue;                                        // Q5-11: rail gap at street
        LI.rpost.push({ x, y: yy, z: bz + sz, sx: 0.07, sy: 0.98, sz: 0.07, c: 0x5a4636 });
      }
    }
    for (const off of [-4.0, 4.0]) {                                             // lane dashes (flat span)
      const g = T.dashes([[1002, bz + off], [1298, bz + off]], KIT.line, 9.06, 3, 3.4, 0.14);
      if (g) flatDS.push(g);
    }
    for (const off of [-0.72, 0.72]) {                                           // centre railway
      const rp = pts.map((p) => [p[0], bz + off]);
      flatDS.push(T.ribbon(rp, 0.055, ys.map((y) => y + 0.15), 0x17171a));       // dark steel: white read as lane paint
    }
    flatDS.push(T.ribbon(pts, 1.35, ys.map((y) => y + 0.06), 0x2e2924));         // gravel bed, the whole way over
    for (let x = 903; x <= 1417; x += 1.6)
      LI.sleeper.push({ x, y: deckY(x) + 0.02, z: bz, sx: 0.26, sy: 0.1, sz: 2.4, c: KIT.tie });
    // ARCHED steel truss: top chords follow a sine arch (the real Long Bien silhouette),
    // verticals / alternating diagonals / bottom chords per 10m bay, merged into one rusty geo
    const yTop = (x) => 13.8 + 5.8 * Math.sin(Math.PI * clamp((x - 1000) / 300, 0, 1));
    const trussGeo = (function () {
      const gs = [];
      const seg = (x0, y0, x1, y1, z, th) => {         // member between two XY points at depth z
        const dx = x1 - x0, dy = y1 - y0;
        const g = T.box(Math.hypot(dx, dy), th, th, 0, 0, 0, KIT.steelRust);
        g.rotateZ(Math.atan2(dy, dx));
        g.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
        gs.push(g);
      };
      for (let k = 0; k <= 30; k++) {
        const x = 1000 + k * 10, yt = yTop(x);
        for (const sz of [-8.2, 8.2]) {
          const vb = T.box(0.5, yt - 9.2, 0.5, 0, 0, 0, KIT.steelRust);   // vertical post
          vb.translate(x, (9.2 + yt) / 2, bz + sz);
          gs.push(vb);
        }
        gs.push(T.box(0.4, 0.4, 16.8, x, yt, bz, KIT.steelRust));         // top cross tie
        if (k < 30) {
          const x2 = x + 10, yt2 = yTop(x2), up = k % 2 === 0;
          for (const sz of [-8.2, 8.2]) {
            seg(x, yt, x2, yt2, bz + sz, 0.45);                           // arched top chord
            seg(x, 9.4, x2, 9.4, bz + sz, 0.45);                          // bottom chord
            if (up) seg(x, 9.4, x2, yt2, bz + sz, 0.36);                  // alternating diagonal
            else seg(x, yt, x2, 9.4, bz + sz, 0.36);
          }
        }
      }
      return mergeGeometries(gs, false);
    })();
    LI.bayA = { geo: trussGeo, list: [{ x: 0, y: 0, z: 0 }] };
    // end portals (frame the truss ends at yTop 13.8)
    for (const px of [998, 1302]) {
      for (const sz of [-8.2, 8.2]) {
        flat.push(T.box(1.0, 6.4, 1.0, px, 11.0, bz + sz * 1.06, KIT.steelRust, 0));
      }
      flat.push(T.box(1.2, 1.2, 19, px, 14.4, bz, KIT.steelRust));
    }
    // piers + abutments
    for (const px of [1000, 1060, 1120, 1180, 1240, 1300]) {
      const inRiver = Math.abs(px - riverX(bz)) < RIVER_HW + 4;
      // code53: KIT.concrete blew out to white in the river; dark warm grey.
      // paint() defaults to linear, so the river pier hex needs an srgb window.
      if (inRiver) T.srgb(true);
      flat.push(T.box(3.6, inRiver ? 11.5 : 3, 15, px, inRiver ? 3.2 : 1.2, bz, inRiver ? 0x3e3b36 : KIT.steelDark));
      if (inRiver) T.srgb(false);
      // top 8.7 (was 9.5): below the 9.0 deck surface so y-aware collideCircle
      // lets deck entities pass while ground/swim entities still hit the pier
      colliders.add([px - 2.2, -1.5, bz - 8], [px + 2.2, 8.7, bz + 8], 'trụ cầu');
    }
    // railings as colliders (segments of 20)
    // Q5-13: on the ramps the old band [ym-0.5, ym+1.5] floated 4 m above the
    // ground (cars slid UNDER the ramp sides and got stuck beside the deck) and
    // hung into the road at the ramp feet (phantom wall). Ramp segments now run
    // from below ground to above the rail, so the slope sides are sealed wall to
    // wall; the flat span keeps the old band (traffic passes under the truss).
    for (let x = 900; x < 1420; x += 20) {
      const ym = deckY(x + 10);
      // code58: at the feet (x=900 / x=1400 segments) the deck is at grade —
      // no bridge is visible there, so the old band stood as a phantom wall
      // in the open plaza ("Đâm vào thành cầu" at 900,-169). Only the raised
      // span gets rail colliders; y1 now tops the visible rail (deck+1.05).
      if (ym < 0.5) continue;
      const ramp = x + 10 < 1000 || x + 10 > 1300;
      const y0 = ramp ? -0.6 : ym - 0.5, y1 = ym + 1.15;
      for (const sz of [-1, 1]) {
        // Q5-11: last north segment stops where the rail GEOMETRY stops
        // (x=1410, filtered above) — the old 1414 end left a 4 m invisible
        // stub at the bridge mouth (ghostmap over R4.0).
        const x1 = sz > 0 && x === 1400 ? 1410 : x + 20;
        const rail = colliders.add([x, y0, bz + sz * 8.0 - 0.6], [x1, y1, bz + sz * 8.0 + 0.6]);
        if (rail) rail.name = 'thành cầu';        // q49: named crash toast "Đâm vào thành cầu"
      }
    }
    pois.longBien = { x0: L.longBien.x0, x1: L.longBien.x1, z: bz };
    lightsPoles.push({ x: 905, z: bz + 9.5 }, { x: 1415, z: bz - 9.5 });
  })();

  // ================= BA DINH =================
  (function baDinh() {
    const cx = L.baDinh.x, cz = L.baDinh.z;                    // (-620, 120)
    // srgb(true): the linear-painted concrete sheet blew out to white against
    // the green grass (player report) — plaza now shows the authored hex
    T.srgb(true);
    flat.push(T.box(264, 0.07, 264, cx, 0, cz, KIT.concrete)); // plaza
    T.srgb(false);
    // GIAO LẠI #1: the bare sheet read as blank paper — pave it with the
    // existing brick tile (the one extra draw), stone rim, four lawn plots
    // leaving the cross + ring paths open, and corner planters at the rim.
    tiledPatch(264, 264, cx, cz, 0.045, 4);
    T.srgb(true);   // authored colours: without this the lawns wash out to near white
    for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      flat.push(T.box(264, 0.1, 1.4, cx, 0.06, cz + s[1] * 131.3, KIT.concrete));
      flat.push(T.box(1.4, 0.1, 261.2, cx + s[0] * 131.3, 0.06, cz, KIT.concrete));
      flat.push(T.box(64, 0.1, 64, cx + s[0] * 64, 0.07, cz + s[1] * 64, KIT.grass));
      const px = cx + s[0] * 120, pz = cz + s[1] * 120;
      flat.push(T.box(2.6, 0.9, 2.6, px, 0.45, pz, KIT.concrete));
      flat.push(T.box(2.2, 0.7, 2.2, px, 1.15, pz, KIT.leaf));
      addBoxCol(px, pz, 2.6, 2.6, 1.5, 0, 0, 'bồn cây');
    }
    T.srgb(false);
    // stately colonial building helper
    function stately(x, z, ry, w, d, h, col) {
      const fx = (lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry),
                              z - lx * Math.sin(ry) + lz * Math.cos(ry)];
      flat.push(T.box(w, h, d, x, h / 2, z, col, ry));
      flat.push(T.box(w + 1.4, 0.9, d + 1.4, x, h + 0.45, z, shade(col, 0.82), ry));
      flat.push(T.box(w - 3, 1.7, d - 3, x, h + 1.7, z, KIT.roofTile, ry));
      for (const fy of [1, -1]) {                               // window bands, front AND back (q49: rear face was a smooth blank wall)
        for (const wy of [3.4, 7.0]) {
          const p = fx(0, fy * (d / 2 + 0.08));
          flat.push(T.box(w - 3.5, 1.5, 0.16, p[0], wy, p[1], 0x3d4f63, ry));
        }
      }
      const bd = fx(0, -(d / 2 + 0.12));                        // back door + lintel
      flat.push(T.box(2.6, 4.2, 0.2, bd[0], 2.1, bd[1], 0x4a3627, ry));
      flat.push(T.box(3.4, 0.35, 0.5, bd[0], 4.4, bd[1], 0xf7f2e4, ry));
      const nC = Math.max(4, Math.round(w / 6));                // portico columns
      for (let i = 0; i < nC; i++) {
        const p = fx(-w / 2 + 2.5 + i * (w - 5) / (nC - 1), d / 2 + 1.5);
        flat.push(T.cyl(0.6, 0.72, 8.4, 10, p[0], 4.2, p[1], 0xf7f2e4));
      }
      const pe = fx(0, d / 2 + 1.5);
      flat.push(T.box(w - 2, 1.0, 3.6, pe[0], 8.9, pe[1], 0xf7f2e4, ry));
      flat.push(T.prism(w - 2, 2.6, 3.4, pe[0], 9.4, pe[1], shade(col, 1.04), ry));
      const st = fx(0, d / 2 + 3.6);                            // steps
      for (let s = 0; s < 3; s++)
        flat.push(T.box(w - 4 + s * 2, 0.3, 1.2 + s * 1.1, st[0], 0.15 + (2 - s) * 0.0, st[1], KIT.concrete, ry));
      // collider hugs the cornice (w+1.4 x d+1.4, the widest visible shell);
      // the old +2/+4 inflation left a 1.3-2 m invisible strip around the
      // building (ghostmap over) — steps/portico are walkable approach.
      addBoxCol(x, z, w + 1.4, d + 1.4, h + 2, 0, ry);
    }
    // French colonial villas: ochre walls, white cornices, green louvred shutters,
    // hipped tile roof. Front = local +z. All merged into `flat` (no extra draws).
    function villa(x, z, ry, w, d, fl, col) {
      const fx = (lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
      const h = fl * 3.6 + 0.8;
      flat.push(T.box(w + 0.3, 0.8, d + 0.3, x, 0.4, z, 0x8d877a, ry));            // stone plinth
      flat.push(T.box(w, h - 0.8, d, x, 0.8 + (h - 0.8) / 2, z, col, ry));
      for (let f = 1; f <= fl; f++)                                                 // white cornices
        flat.push(T.box(w + 0.35, 0.26, d + 0.35, x, 0.8 + f * 3.6 - 0.13, z, 0xf3efe4, ry));
      const rf = new THREE.CylinderGeometry(0.28, 1, 1, 4);                         // hipped roof
      rf.rotateY(Math.PI / 4); rf.scale((w + 1.0) / Math.SQRT2, 2.8, (d + 1.0) / Math.SQRT2);
      rf.rotateY(ry); rf.translate(x, h + 1.4, z);
      flat.push(T.paint(rf, KIT.roofTile));
      const nW = Math.max(2, Math.floor(w / 3.2));
      for (const side of [1, -1]) for (let f = 0; f < fl; f++) for (let i = 0; i < nW; i++) {
        const lx = -w / 2 + (i + 0.5) * (w / nW), wy = 0.8 + f * 3.6 + 1.75;
        const lz = side * (d / 2 + 0.04), ryS = ry + (side > 0 ? 0 : Math.PI);
        let p = fx(lx, lz);
        flat.push(T.box(1.05, 2.0, 0.08, p[0], wy, p[1], 0x34404a, ryS));            // glass
        p = fx(lx, lz + side * 0.06);
        flat.push(T.box(1.45, 0.22, 0.14, p[0], wy + 1.15, p[1], 0xf3efe4, ryS));     // lintel
        for (const sx of [-0.84, 0.84]) {                                            // open shutters
          p = fx(lx + sx, lz + side * 0.05);
          flat.push(T.box(0.6, 2.05, 0.06, p[0], wy, p[1], 0x2f6b4a, ryS));
        }
      }
      const pb = fx(0, d / 2 + 0.75);                                                 // 1st-floor balcony
      flat.push(T.box(3.2, 0.2, 1.5, pb[0], 0.8 + 3.6, pb[1], 0xf3efe4, ry));
      const pr = fx(0, d / 2 + 1.45);
      flat.push(T.box(3.2, 0.85, 0.12, pr[0], 0.8 + 3.6 + 0.52, pr[1], 0xf3efe4, ry));
      addBoxCol(x, z, w + 0.4, d + 0.4, h + 2, 0, ry);
    }
    const VC = [0xe3b448, 0xdcae55, 0xe8c066, 0xd9a843];
    let vi = 0;
    for (const vx of [-772, -737, -702, -538, -503, -468]) {
      villa(vx, -38, 0, 15 + (vi % 3), 11, 2 + (vi % 2), VC[vi++ % 4]);            // north strip, face plaza
      villa(vx, 270, Math.PI, 15 + (vi % 3), 11, 2 + (vi % 2), VC[vi++ % 4]);       // south strip
    }
    // code125 VIEC loi11: the old pale stately() box read as an ugly palace,
    // not Lăng Bác. Hand-built mausoleum: grey stepped base, 20 square
    // columns, three-tier roof, "CHỦ TỊCH HỒ CHÍ MINH" board, lawn plot,
    // flagpole, tree rows and floodlights — solemn granite, front faces +z.
    T.srgb(true);
    const MX = cx, MZ = cz - 152;                                // mausoleum centre
    const GR1 = 0x8f8d86, GR2 = 0x999790, GR3 = 0xa3a199, GRD = 0x6e6c66;
    flat.push(T.box(50, 0.5, 30, MX, 0.25, MZ, GR1));            // stepped base ×3
    flat.push(T.box(47, 0.5, 27, MX, 0.75, MZ, GR2));
    flat.push(T.box(44, 0.6, 24, MX, 1.3, MZ, GR3));
    flat.push(T.box(40, 8.8, 20, MX, 6.0, MZ, GR3));             // hall y 1.6..10.4
    for (let i = 0; i < 10; i++)                                 // 20 square columns
      flat.push(T.box(1.0, 8.0, 1.0, MX - 18 + i * 4, 5.6, MZ + 10.75, 0xb0aea6));
    for (const sx of [-1, 1]) for (let i = 0; i < 5; i++)
      flat.push(T.box(1.0, 8.0, 1.0, MX + sx * 20.75, 5.6, MZ - 8 + i * 3.5, 0xb0aea6));
    flat.push(T.box(42, 1.3, 22, MX, 10.25, MZ, GR1));           // entablature
    flat.push(T.box(43, 0.7, 23, MX, 11.25, MZ, GRD));           // three-tier roof
    flat.push(T.box(35, 0.7, 17, MX, 11.95, MZ, 0x75736c));
    flat.push(T.box(27, 0.7, 11, MX, 12.65, MZ, GRD));
    flat.push(T.box(12, 0.9, 6, MX, 13.45, MZ, 0x75736c));       // crown block
    // plaque "CHỦ TỊCH HỒ CHÍ MINH" — gold on red, south face of entablature
    {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 64;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#8e1f14'; g2.fillRect(0, 0, 512, 64);
      g2.strokeStyle = '#f5d76e'; g2.lineWidth = 4; g2.strokeRect(4, 4, 504, 56);
      g2.fillStyle = '#f5d76e'; g2.font = 'bold 40px serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      const txt = 'CHỦ TỊCH HỒ CHÍ MINH';
      const tw = g2.measureText(txt).width;
      if (tw > 470) g2.font = 'bold ' + Math.floor(40 * 470 / tw) + 'px serif';
      g2.fillText(txt, 256, 34);
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      const sg = new THREE.PlaneGeometry(16, 2.0);
      sg.translate(MX, 10.25, MZ + 11.06);
      group.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: tx })));
    }
    flat.push(T.box(36, 0.14, 4.6, MX, 0.1, MZ + 17.4, KIT.grass));   // lawn plot
    for (let i = 0; i < 8; i++)                                            // flower rows
      flat.push(T.box(1.6, 0.3, 1.0, MX - 14 + i * 4, 0.2, MZ + 19.4,
                      [0xd0699a, 0xe8c56a, 0xffffff, 0xd23c2a][i % 4]));
    flat.push(T.cyl(0.14, 0.22, 18, 6, MX - 27.5, 9, MZ + 18.5, KIT.steelDark));  // flagpole
    flat.push(T.box(3.6, 2.2, 0.12, MX - 25.6, 16.6, MZ + 18.5, 0xd23c2a));
    // code138 VIEC loi5: yellow five-point star on BOTH flag faces; pole shifted
    // 3.5 m west so the head-on front view of the mausoleum stays unblocked
    {
      const cv = document.createElement('canvas');
      cv.width = 128; cv.height = 128;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#ffcd00';
      g2.beginPath();
      for (let i = 0; i < 10; i++) {                       // 10-gon: 5 outer + 5 inner
        const rr = i % 2 ? 24 : 60, an = -Math.PI / 2 + i * Math.PI / 5;
        const px = 64 + rr * Math.cos(an), py = 64 + rr * Math.sin(an);
        if (i) g2.lineTo(px, py); else g2.moveTo(px, py);
      }
      g2.closePath(); g2.fill();
      const stx = new THREE.CanvasTexture(cv);
      stx.colorSpace = THREE.SRGBColorSpace;
      for (const s of [1, -1]) {                           // front + back faces
        const sm = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7),
          new THREE.MeshBasicMaterial({ map: stx, transparent: true }));
        sm.position.set(MX - 25.6, 16.6, MZ + 18.5 + s * 0.08);
        sm.rotation.y = s > 0 ? 0 : Math.PI;
        group.add(sm);
      }
    }
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) {          // tree rows (no rng: keep the stream)
      const tx2 = MX + sx * 29, tz2 = MZ + 12 - i * 6, ts = 0.85 + 0.05 * (i % 3);
      LI.treeT.push({ x: tx2, z: tz2, ry: i * 0.7, s: ts });
      LI.treeC.push({ x: tx2, z: tz2, ry: i * 0.7, s: ts, c: shade(i % 2 ? KIT.leaf : KIT.leafDark, 0.9 + 0.06 * (i % 3)) });
    }
    lightsPoles.push({ x: MX - 30, z: MZ + 18 }, { x: MX + 30, z: MZ + 18 },
                     { x: MX - 30, z: MZ - 18 }, { x: MX + 30, z: MZ - 18 });   // floodlights
    T.srgb(false);
    addBoxCol(MX, MZ, 44, 24, 14, 0);
    stately(cx + 152, cz, -Math.PI / 2, 34, 15, 11, 0xf8e0c8);  // east, faces west
    stately(cx - 152, cz, Math.PI / 2, 34, 15, 11, 0xfbe6c4);   // west, faces east
    stately(cx, cz + 152, Math.PI, 34, 15, 11, 0xcde8f6);       // south, faces north
    // monument: base + obelisk + flagpole with red flag
    flat.push(T.cyl(5.5, 6.5, 1.6, 20, cx, 0.8, cz, KIT.concrete));
    flat.push(T.cyl(0.9, 1.7, 15, 8, cx, 9.1, cz, 0xf2ead2));
    flat.push(T.cyl(0, 1.1, 2.4, 8, cx, 17.8, cz, KIT.templeGold));
    flat.push(T.cyl(0.16, 0.2, 21, 6, cx + 12, 10.5, cz + 6, KIT.steelDark));
    flat.push(T.box(4.4, 2.8, 0.14, cx + 14.3, 19.4, cz + 6, 0xd23c2a));
    addBoxCol(cx, cz, 3.4, 3.4, 18, 0);
    // hedge frame + flower beds around monument
    for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      flat.push(T.box(20, 1.0, 1.3, cx + s[0] * 15, 0.5, cz + s[1] * 20.6, KIT.grassDark));
      flat.push(T.box(1.3, 1.0, 20, cx + s[0] * 20.6, 0.5, cz + s[1] * 15, KIT.grassDark));
    }
    for (let f = 0; f < 10; f++) {
      const a = (f / 10) * TAU;
      flat.push(T.box(2.6, 0.35, 2.6, cx + Math.cos(a) * 12, 0.18, cz + Math.sin(a) * 12,
                      [KIT.lantern, KIT.uiGold, 0xd0699a, 0xffffff][f % 4]));
    }
    // avenue trees inside the boulevard ring (-810..-430 x -70..310)
    for (let x = -795; x <= -445; x += 15) { addTree(x, -58, 0.95 + rng() * 0.35, false); addTree(x, 298, 0.95 + rng() * 0.35, false); }
    for (let z = -45; z <= 285; z += 15) { addTree(-798, z, 0.95 + rng() * 0.35, false); addTree(-442, z, 0.95 + rng() * 0.35, false); }
    lightsPoles.push({ x: cx - 34, z: cz - 34 }, { x: cx + 34, z: cz - 34 },
                     { x: cx - 34, z: cz + 34 }, { x: cx + 34, z: cz + 34 });
    pois.baDinh = { x: cx, z: cz };
  })();

  // ================= TRAN QUOC PAGODA (West Lake SE shore) =================
  const TQ_LEG = Math.hypot(L.tranQuoc.x + 226, L.tranQuoc.z + 415.5), TQ_RAMP0 = 13, TQ_RAMP1 = 18;   // m from the pagoda, along the causeway
  (function tranQuoc() {
    // round-5: was a white pagoda on a 26 m bare slab. Now: 11-tier hexagonal
    // dark-red-brown BRICK tower with a Buddha niche on every face + lotus-bud
    // finial, a low tile-roof hall, a tam quan gate reading "CHÙA TRẤN QUỐC",
    // yellow perimeter walls, bodhi trees, and a properly sized brick causeway.
    T.srgb(true);   // landmark section keeps the sRGB-correct colours
    const px = L.tranQuoc.x, pz = L.tranQuoc.z;                 // (-250,-430) in the water
    const BR = 0x8a4436, BRD = 0x6e352b, TILE = 0x7a4030, BUDDHA = 0xefe9dc;
    const YEL = 0xc9a227, WOOD = 0x4a2c17;
    // brick causeway from the road junction to the pagoda. Starts 2.5 m past
    // tqS(-203,-401) so the slab laps the asphalt end (tight junction, no gap:
    // the old 26 m sheet hid this). Width ±4.35 m; groundY follows at 0.05.
    const cpts = [[-205.5, -402.4], [px, pz]];
    const dx0 = px + 205.5, dz0 = pz + 402.4, len0 = Math.hypot(dx0, dz0);
    const ux0 = dx0 / len0, uz0 = dz0 / len0;                   // along the causeway
    const nx0 = -uz0, nz0 = ux0;                                // plan normal
    flatDS.push(T.ribbon(cpts, 4.35, 0.05, 0x9a8877));          // base slab
    walkG.push(T.ribbonUV(cpts, 4.1, 0.07, 4));                 // brick paving overlay
    // curbs flank the deck (perp ±4.75) from past the tam quan to the steps
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const t0 = 0.34 + (0.30 * i) / 4, t1 = 0.34 + (0.30 * (i + 1)) / 4;
        const segLen = (t1 - t0) * len0 + 0.3;
        const mx = lerp(-205.5, px, (t0 + t1) / 2) + nx0 * side * 4.75;
        const mz = lerp(-402.4, pz, (t0 + t1) / 2) + nz0 * side * 4.75;
        flat.push(T.box(segLen, 0.2, 0.32, mx, 0.15, mz, KIT.curb, Math.atan2(-uz0, ux0)));
      }
    }
    // no water-edge colliders along the causeway: the waterline only touches the
    // last ~2 m and the platform SW corner, both bounded by the visible platform
    // rim; the old perp-±7.5 strip boxes shrank into floating patches standing
    // on the deck (invisible obstacles) and the mouth pair walled the junction.
    for (const t of [0.6, 0.85]) {   // beams stay under the deck
      const wx = lerp(-203, px, t), wz = lerp(-401, pz, t);
      flat.push(T.box(2.4, 2.2, 9.4, wx, -1.12, wz, KIT.concrete, Math.atan2(pz + 401, px + 203) + Math.PI / 2));
    }
    // -- tam quan gate straddling the causeway at s≈17.6 m from tqS. Posts at
    // perp ±2.6 (opening inner faces ±2.3 -> car centre ±1.2 m); waterCol so
    // vehicles are blocked too.
    const gtx = -218.6, gtz = -410.8;
    const gAng = Math.atan2(-uz0, ux0);
    for (const side of [-1, 1]) {
      const gx = gtx + nx0 * side * 2.6, gz = gtz + nz0 * side * 2.6;
      flat.push(T.box(0.6, 3.0, 0.6, gx, 1.55, gz, BR, gAng));
      waterCol(gx - 0.3, gz - 0.3, gx + 0.3, gz + 0.3, 3.05);
    }
    flat.push(T.box(6.4, 0.55, 0.5, gtx, 3.3, gtz, BRD, gAng));
    flat.push(T.box(7.0, 0.3, 1.6, gtx, 3.7, gtz, TILE, gAng));
    // sign "CHÙA TRẤN QUỐC" on the beam, facing back along the causeway
    {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 64;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#5a1410'; g2.fillRect(0, 0, 256, 64);
      g2.strokeStyle = '#d9a441'; g2.lineWidth = 4; g2.strokeRect(3, 3, 250, 58);
      g2.fillStyle = '#e8c56a'; g2.font = 'bold 34px serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle';
      // shrink-to-fit: 34px overflowed the 256px canvas and clipped CH…ỐC
      const tw = g2.measureText('CHÙA TRẤN QUỐC').width;
      if (tw > 236) g2.font = 'bold ' + Math.floor(34 * 236 / tw) + 'px serif';
      g2.fillText('CHÙA TRẤN QUỐC', 128, 34);
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      // round-6: hung lower on the beam face and pushed just clear of it, so
      // the roof block (y 3.55..3.85, depth ±0.8) no longer hides half the text.
      const sg = new THREE.PlaneGeometry(5.0, 1.25);
      sg.rotateY(Math.atan2(-ux0, -uz0));       // plane normal faces tqS
      sg.translate(gtx - ux0 * 0.36, 2.6, gtz - uz0 * 0.36);
      group.add(new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: tx })));
    }
    // pagoda platform + steps (groundY ramps along them — keep the geometry)
    flat.push(T.box(24, 1.4, 24, px, 0.7, pz, KIT.concrete));
    flat.push(T.box(20, 0.5, 20, px, 1.6, pz, KIT.curb));
    const sdx = (px + 226) / TQ_LEG, sdz = (pz + 415.5) / TQ_LEG;
    for (let i = 0; i < 5; i++) {
      const top = 1.4 * (i + 0.5) / 5, sd = TQ_RAMP1 - (i + 0.5) * (TQ_RAMP1 - TQ_RAMP0) / 5;
      flat.push(T.box(13, top, (TQ_RAMP1 - TQ_RAMP0) / 5, px - sdx * sd, top / 2, pz - sdz * sd, KIT.curb, Math.atan2(sdx, sdz)));
    }
    // -- 11-tier hexagonal brick tower. CylinderGeometry(6 seg) puts vertices
    // at k·60°, so face centres sit at fa = k·60°+30°, apothem 0.866·R.
    let R = 4.6, y = 1.85;
    for (let i = 0; i < 11; i++) {
      flat.push(T.cyl(R, R * 1.04, 2.5, 6, px, y + 1.25, pz, i % 2 ? BRD : BR));
      flat.push(T.cyl(R * 1.12, R * 1.12, 0.22, 6, px, y + 2.55, pz, 0x5a4038));  // balcony ring
      flat.push(T.cyl(R * 0.86, R * 1.3, 0.7, 6, px, y + 2.9, pz, TILE));          // hex eave
      for (let k = 0; k < 6; k++) {                                                  // Buddha niche
        const fa = (k * 60 + 30) * Math.PI / 180;
        const sx = Math.sin(fa), cz = Math.cos(fa);
        const nx = px + sx * 0.866 * R, nz = pz + cz * 0.866 * R;
        flat.push(T.box(0.9, 1.5, 0.25, nx, y + 1.3, nz, 0x241d16, fa));
        flat.push(T.cyl(0.02, 0.16, 0.5, 6, px + sx * (0.866 * R + 0.06), y + 0.85, pz + cz * (0.866 * R + 0.06), BUDDHA));
        const head = new THREE.IcosahedronGeometry(0.13, 0);
        head.translate(px + sx * (0.866 * R + 0.06), y + 1.22, pz + cz * (0.866 * R + 0.06));
        flat.push(T.paint(head, BUDDHA));
      }
      y += 3.25; R *= 0.925;
    }
    // lotus-bud finial
    flat.push(T.cyl(0.12, 0.5, 1.2, 6, px, y + 0.6, pz, KIT.templeGold));
    flat.push(T.cyl(0.02, 0.34, 0.9, 6, px, y + 1.6, pz, KIT.templeGold));
    const bud = new THREE.IcosahedronGeometry(0.22, 0);
    bud.translate(px, y + 2.2, pz);
    flat.push(T.paint(bud, KIT.templeGold));
    // low tile-roof hall on the SW terrace (clear of the SE steps)
    const hxx = px - 5, hzz = pz - 5;
    flat.push(T.box(7, 3.2, 5.5, hxx, 1.85 + 1.6, hzz, YEL));
    flat.push(T.box(8, 0.4, 6.5, hxx, 1.85 + 3.4, hzz, TILE));
    flat.push(T.box(6, 0.5, 0.8, hxx, 1.85 + 3.85, hzz, KIT.templeGold));
    for (const cx2 of [-2.6, 2.6])
      flat.push(T.cyl(0.22, 0.26, 3.2, 8, hxx + cx2, 1.85 + 1.6, hzz + 3.1, KIT.templeRed));
    flat.push(T.box(1.8, 2.4, 0.25, hxx, 1.85 + 1.2, hzz + 2.8, WOOD));   // doors face NE
    waterCol(hxx - 3.5, hzz - 2.75, hxx + 3.5, hzz + 2.75, 5.2);
    // yellow perimeter walls N + W (the SE side is the steps), tile coping
    flat.push(T.box(21, 1.2, 0.5, px, 2.0, pz - 11.8, YEL));
    flat.push(T.box(21.4, 0.25, 0.8, px, 2.72, pz - 11.8, TILE));
    waterCol(px - 10.5, pz - 12.05, px + 10.5, pz - 11.55, 3.05);
    flat.push(T.box(0.5, 1.2, 21, px - 11.8, 2.0, pz, YEL));
    flat.push(T.box(0.8, 0.25, 21.4, px - 11.8, 2.72, pz, TILE));
    waterCol(px - 12.05, pz - 10.5, px - 11.55, pz + 10.5, 3.05);
    // the tower is round (radius 4.1-4.8): three slabs follow it, a 12 m square
    // stopped people at four empty corners
    for (const [hx2, hz2] of [[4.7, 2], [3.6, 3.4], [2, 4.7]]) {
      addBoxCol(px, pz, hx2 * 2, hz2 * 2, 34, 0);                          // on foot
      waterCol(px - hx2, pz - hz2, px + hx2, pz + hz2, 34);                // vehicles
    }
    addTree(px + 3, pz - 9, 1.4, false);                        // bodhi, N terrace
    addTree(px - 9, pz + 3, 1.2, false);                        // bodhi, W terrace
    addTree(px - 9, pz + 11, 0.8, true);
    addTree(-209.8, -420.5, 0.75, false);                       // off the deck, clear of the ring road
    pois.tranQuoc = { x: px, z: pz };
    lightsPoles.push({ x: -226.3, z: -401.4 });                 // off the deck, clear of the ring road
    T.srgb(false);
  })();

  // ================= MODERN DISTRICT (glass towers) =================
  const towerMeshes = [];
  (function modern() {
    flat.push(T.box(620, 0.05, 580, 690, -0.055, 700, KIT.sidewalk)); // top -0.03: 50 mm under the tile patch
    tiledPatch(620, 580, 690, 700, 0.020, 4);                        // 0.020: 16 mm under the A2 shoulder (0.036), 22 under the grid (0.042/0.046)
    // a lawn with a stone rim inside every block: bare tiles from tower to tower read as an empty lot
    const LX = [420, 540, 660, 780, 900], LZ = [[460, 11], [580, 11], [700, 11], [760, 15], [820, 11], [940, 11]];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
      const x0 = LX[i] + 11, x1 = LX[i + 1] - 11, z0 = LZ[j][0] + LZ[j][1], z1 = LZ[j + 1][0] - LZ[j + 1][1];
      flat.push(T.box(x1 - x0, 0.09, z1 - z0, (x0 + x1) / 2, 0.045, (z0 + z1) / 2, KIT.curb));
      flat.push(T.box(x1 - x0 - 0.8, 0.12, z1 - z0 - 0.8, (x0 + x1) / 2, 0.06, (z0 + z1) / 2, 0x33761f));
    }
    for (const [x, z, w, d] of [[395, 700, 24, 560], [655, 969, 480, 34], [640, 431, 440, 34]]) flat.push(T.box(w, 0.12, d, x, 0.06, z, 0x33761f));   // and round the edge
    function windowTex(seedN) {
      const cv = document.createElement('canvas');
      cv.width = 64; cv.height = 128;
      const g2 = cv.getContext('2d');
      g2.fillStyle = '#7fa3b8'; g2.fillRect(0, 0, 64, 128);   // glass base (day-lit, not night-black)
      const r2 = mulberry32(seedN);
      for (let yy = 0; yy < 16; yy++) for (let xx = 0; xx < 8; xx++) {
        const v = r2();
        g2.fillStyle = v < 0.10 ? '#ffe9b0' : v < 0.6 ? '#54798f' : '#46697d';
        g2.fillRect(xx * 8 + 2, yy * 8 + 2, 5, 5);
      }
      const tx = new THREE.CanvasTexture(cv);
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.colorSpace = THREE.SRGBColorSpace;
      return tx;
    }
    const towers = [
      [480, 520, 26, 24, 62], [600, 520, 30, 26, 88], [840, 520, 24, 22, 55],
      [480, 640, 28, 26, 74], [720, 640, 26, 24, 95], [840, 640, 22, 22, 48],
      [480, 880, 24, 22, 45], [600, 880, 30, 26, 70], [840, 880, 26, 24, 58],
      // mid-rise infill so the district reads as a cluster, not 9 lone towers.
      // Q5-11: infill moved off the grid streets into block centres — the old
      // spots put podiums on x=660/780/900 and z=700/760 roads (roads.py: 8
      // edges blocked, traffic drove through houses). Same sizes, re-centred.
      [560, 520, 18, 16, 26], [615, 560, 20, 16, 34], [720, 560, 16, 14, 22],
      [600, 640, 18, 16, 28], [600, 790, 22, 18, 38], [840, 790, 16, 14, 24],
      [840, 600, 16, 14, 26], [840, 840, 16, 14, 22],
    ];
    const lightGeos = [];
    towers.forEach((tw8, i) => {
      const [tx, tz, w, d, h] = tw8;
      flat.push(T.box(w + 12, 6, d + 12, tx, 3, tz, KIT.concrete));           // podium
      flat.push(T.box(w + 12.6, 0.5, d + 12.6, tx, 6.1, tz, KIT.curb));
      flat.push(T.box(w + 12.2, 3.1, d + 12.2, tx, 1.75, tz, 0x2f5266));        // shop windows round the podium
      for (let k = -3; k <= 3; k++) {                                           // and pillars between them
        flat.push(T.box(0.5, 3.1, d + 12.4, tx + k * (w + 11) / 6, 1.75, tz, KIT.concrete));
        flat.push(T.box(w + 12.4, 3.1, 0.5, tx, 1.75, tz + k * (d + 11) / 6, KIT.concrete));
      }
      const tex = windowTex(100 + i * 17);
      tex.repeat.set(Math.max(1, Math.round(w / 22)), Math.max(1, Math.round(h / 42)));
      const geos = [];
      const g1 = new THREE.BoxGeometry(w, h, d);
      g1.translate(tx, 6 + h / 2, tz);
      geos.push(g1);
      if (h > 60) {
        const g2 = new THREE.BoxGeometry(w * 0.62, h * 0.2, d * 0.62);
        g2.translate(tx, 6 + h + h * 0.1, tz);
        geos.push(g2);
      }
      const mesh = new THREE.Mesh(mergeGeometries(geos, false),
        new THREE.MeshStandardMaterial({          // glassy towers: low roughness + env sheen
          map: tex, roughness: 0.24, metalness: 0.55, envMapIntensity: 1.25,
        }));
      group.add(mesh);
      towerMeshes.push(mesh);
      const topY = 6 + h + (h > 60 ? h * 0.2 : 0);
      flat.push(T.box(w * 0.66 + 1, 1.2, d * 0.66 + 1, tx, topY + 0.6, tz, KIT.steelDark));
      flat.push(T.cyl(0.1, 0.16, 7, 5, tx, topY + 4.6, tz, KIT.steelDark));
      const lg = new THREE.SphereGeometry(0.55, 6, 5);
      lg.translate(tx, topY + 8.3, tz);
      lightGeos.push(lg);
      addBoxCol(tx, tz, w + 3, d + 3, topY, 0);
      // podium rim solid (user bug 2026-12-09 "đi xuyên toà nhà"): the visual
      // podium above spans (w+12, d+12, 6m) but only the tower body had a
      // collider — walk 4.5m into the visible base, then hit an invisible wall.
      addBoxCol(tx, tz, w + 12, d + 12, 6, 0);
    });
    if (lightGeos.length) {
      const lm = new THREE.Mesh(mergeGeometries(lightGeos, false), T.mat(0x661111, 0xff3322));
      group.add(lm);
    }
    for (let x = 450; x <= 930; x += 80) { addTree(x, 442, 0.8 + rng() * 0.3, false); addTree(x + 40, 958, 0.8 + rng() * 0.3, false); }
    for (const gx of [420, 540, 660, 780, 900])
      for (const gz of [460, 580, 700, 820, 940]) {
        if (gx === 780 && gz === 700) continue;
        // BUG_015701: the four grid CORNERS have only two arms, so they never
        // get signal posts and the bare record stood on the carriageway centre
        // (invisible - lampOnly, no mesh - but the occupancy disc sat mid-junction).
        // Stand them 5 m out on the pavement corner, away from the grid interior.
        const ox = gx === 420 ? -5 : gx === 900 ? 5 : 0;
        const oz = gz === 460 ? -5 : gz === 940 ? 5 : 0;
        lightsPoles.push({ x: gx + ox, z: gz + oz });
      }
    pois.modern = { x: 690, z: 700 };
  })();

  // ================= RING ROAD + FLYOVER (z=760) =================
  (function ringRoad() {
    const rz = L.ring.z;
    const gp = [];
    for (let x = L.ring.x0; x <= L.ring.x1; x += 20) gp.push([x, rz]);
    roadG.push(T.ribbonUV(gp, 8, 0.038, 8));     // 18 mm over the district tiles (0.020)
    for (const off of [-10.5, 10.5])
      walkG.push(T.ribbonUV(gp.map((p) => [p[0], rz + off]), 2.1, 0.068, 4));   // 0.068: 16 mm over the A2 arterial (0.052), 26 over the grid verticals (0.042)
    // elevated flyover x -40..940 at y 7.5
    const fp = [];
    for (let x = -40; x <= 940; x += 20) fp.push([x, rz]);
    flatDS.push(T.ribbon(fp, 8.5, 7.1, KIT.steelDark));
    roadG.push(T.ribbonUV(fp, 7.6, 7.52, 8));
    for (const off of [-8.2, 8.2])
      flatDS.push(T.ribbon(fp.map((p) => [p[0], rz + off]), 0.28, 8.35, KIT.concrete));
    // Q5-11: hammerhead piers. The old single centre pillar stood in the middle
    // of the ring-road carriageway (roads.py: 5 ring edges fully blocked). Now
    // two shafts flank the asphalt (inner faces 8.8 m off the centreline, the
    // asphalt is 8 m each side) and a cap beam carries the deck from above; the beam sits
    // at y 6.45..7.05, above head height, so it needs no collider.
    for (let x = -20; x <= 920; x += 60) {
      for (const s of [-1, 1]) {
        flat.push(T.box(2.4, 6.45, 2.4, x, 3.225, rz + s * 10, KIT.concrete));
        colliders.add([x - 1.2, 0, rz + s * 10 - 1.2], [x + 1.2, 6.45, rz + s * 10 + 1.2], 'cột đường ray');
      }
      flat.push(T.box(2.4, 0.6, 22.4, x, 6.75, rz, KIT.concrete));
    }
    // curved ramps down at both ends
    function ramp(xz, y0, y1) {
      const n = xz.length;
      const ys = xz.map((p, i) => lerp(y0, y1, smooth01(i / (n - 1))));
      flatDS.push(T.ribbon(xz, 4.6, ys.map((y) => y - 0.25), KIT.steelDark));
      roadG.push(T.ribbonUV(xz, 4.2, ys.map((y) => y + 0.01), 8));
      for (const side of [-1, 1]) {
        const rp = [], rpy = [];
        for (let i = 0; i < n; i++) {
          const a = xz[Math.max(0, i - 1)], b = xz[Math.min(n - 1, i + 1)];
          let dx = b[0] - a[0], dz = b[1] - a[1];
          const l = Math.hypot(dx, dz) || 1;
          rp.push([xz[i][0] - (dz / l) * side * 4.4, xz[i][1] + (dx / l) * side * 4.4]);
          rpy.push(ys[i] + 0.8);
        }
        flatDS.push(T.ribbon(rp, 0.22, rpy, KIT.concrete));
      }
      for (let i = 1; i < n - 1; i++) {
        // a pier every 20 m or so, never on the ring road, its pavement or A2
        if (ys[i] > 2.6 && i % 5 === 0 && Math.abs(xz[i][1] - rz) > 14 && Math.abs(xz[i][0] - 1000) > 10) {
          flat.push(T.box(2.2, ys[i] - 0.3, 2.6, xz[i][0], (ys[i] - 0.3) / 2, xz[i][1], KIT.concrete));
          colliders.add([xz[i][0] - 1.4, 0, xz[i][1] - 1.6], [xz[i][0] + 1.4, ys[i], xz[i][1] + 1.6], 'cầu thang ga');
        }
      }
      // (removed) per-segment colliders (user bug 2026-12-09): each segment
      // used to add a 24x24m slab at deck height -> near the ramp feet
      // (my <= 2.2) that was an invisible wall across the ring-road corridor
      // at ground level. Rotated thin-railing strips are NOT a substitute:
      // addBoxCol stores axis-aligned AABBs, so a 32 m diagonal strip re-expands
      // to ~28x16 m — same trap. The ramps are decorative here (no road surface
      // runs up them), the piers above keep their colliders; just delete.
    }
    const smooth01 = (t) => t * t * (3 - 2 * t);
    // The slip ramps leave the deck in line with it, swing south over the
    // pavement and come down on the grass beside the ring road: their feet used
    // to lie across the carriageway, where traffic drove through them.
    const slip = [[0, 0], [22, 1.5], [44, 7], [66, 15], [88, 22], [110, 25], [132, 26], [154, 26], [176, 26], [198, 26]];
    const curve = new THREE.CatmullRomCurve3(slip.map((p) => new THREE.Vector3(p[0], 0, p[1]))).getPoints(48);
    for (const [x0, s] of [[-40, -1], [940, 1]]) {
      const xz = curve.map((p) => [x0 + s * p.x, rz + p.z]);
      if (s > 0) ramp(xz, 7.5, 0.05); else ramp(xz.slice().reverse(), 0.05, 7.5);
      const yAt = (i) => lerp(7.5, 0.05, smooth01(i / 48));
      for (let i = 0; i < 48; i++) {                    // earth fill under the low end
        const h = yAt(i + 1) - 0.3, a = xz[i], b = xz[i + 1];
        if (yAt(i) > 2.6 || h < 0.1) continue;
        const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2, w = Math.abs(b[0] - a[0]) + 0.05;
        flat.push(T.box(w, h, 9.2, cx, h / 2, cz, KIT.concrete));
        colliders.add([cx - w / 2, 0, cz - 4.6], [cx + w / 2, yAt(i) + 0.8, cz + 4.6], 'cầu thang ga');
      }
      const foot = xz[48];                              // closed to traffic
      for (const o of [-3, 0, 3]) flat.push(T.box(0.5, 0.9, 2.6, foot[0] - s * 1, 0.45, foot[1] + o, o ? 0xd8d4c8 : 0xc8452f));
      colliders.add([foot[0] - s * 1 - 0.3, 0, foot[1] - 4.4], [foot[0] - s * 1 + 0.3, 1.2, foot[1] + 4.4], 'cầu thang ga');
    }
    // the ring road ends here: red and white blocks across the asphalt
    for (let k = -3; k <= 3; k++) flat.push(T.box(0.7, 0.95, 2.2, 1106, 0.47, rz + k * 2.4, k % 2 ? 0xd8d4c8 : 0xc8452f));
    colliders.add([1105.6, 0, rz - 8.4], [1106.4, 1.2, rz + 8.4], 'hàng rào');
    lightsPoles.push({ x: -200, z: 748 }, { x: 1100, z: 748 }, { x: 380, z: 772 }, { x: 700, z: 772 });
  })();

  // ============ RED RIVER FAR BANK (round-4 §4) — crop-field patchwork,
  // a few low farm houses, tree line on the horizon ============
  (function farBank() {
    const FIELD_C = [0x35641f, 0x3f7426, 0x4a8028, 0x35641f, 0x3f7426,
                     0xa8871f, 0x9a7d1c, 0xb89a2e, 0x5f4a2c];
    const plotGeo = new THREE.PlaneGeometry(1, 1);
    plotGeo.rotateX(-Math.PI / 2);
    const houseSpots = [];
    for (let ix = 0; ix < 4; ix++) {
      for (let z = -1080; z <= 1080; z += 150) {
        const jz = z + (rng() - 0.5) * 60;
        const px = riverX(jz) + 195 + ix * 85 + (rng() - 0.5) * 24;
        if (px < 1750 && Math.abs(jz + 160) < 48) continue;   // keep Long Bien road east clear
        const w = 52 + rng() * 20, d = 95 + rng() * 35;
        const ci = (rng() * FIELD_C.length) | 0;
        const g = plotGeo.clone();
        g.scale(w, 1, d);
        g.translate(px, 0.08, jz);
        flat.push(T.paint(g, shade(FIELD_C[ci], 0.88 + rng() * 0.14)));
        // corn rows (yellow plots) / banana clumps (green plots) on ~half of them
        if (rng() < 0.75) {
          const cc = ci >= 5 && ci <= 7 ? 0xb09a26 : (rng() < 0.5 ? 0x2f6b22 : 0x38762a);
          for (let rz = -d / 2 + 4; rz < d / 2 - 3; rz += 6.5)
            for (let rx2 = -w / 2 + 4; rx2 < w / 2 - 3; rx2 += 7.5)
              LI.crop.push({
                x: px + rx2 + (rng() - 0.5) * 2, y: 0.08, z: jz + rz + (rng() - 0.5) * 2,
                ry: rng() * TAU, s: 2.0 + rng() * 1.4, c: shade(cc, 0.85 + rng() * 0.3),
              });
        }
        if (ix === 0 && rng() < 0.4) houseSpots.push([px + w / 2 + 16, jz]);
      }
    }
    for (const [hx, hz] of houseSpots.slice(0, 7)) {           // low farm houses
      const w = 7 + rng() * 4, d = 8 + rng() * 4, h = 3.0 + rng() * 0.7;
      const ry = rng() * TAU;
      const fc = KIT.facade[Math.floor(rng() * KIT.facade.length)];
      LI.facade.push({ x: hx, y: 0, z: hz, ry, sx: w, sy: h, sz: d, c: shade(fc, 0.86 + rng() * 0.2), cell: (rng() * 4) | 0 });
      LI.parapet.push({ x: hx, y: h, z: hz, ry, sx: w + 0.4, sy: 0.5, sz: d + 0.4,
                        c: rng() < 0.5 ? KIT.roofTile : shade(fc, 0.62) });
      LI.band.push({ x: hx + Math.sin(ry) * (d / 2 + 0.1), y: h - 1.2, z: hz + Math.cos(ry) * (d / 2 + 0.1),
                     ry, sx: w - 1.4, sy: 0.8, sz: 0.15, c: 0x35506a });
      addBoxCol(hx, hz, w, d, h, 0, ry);
      addTree(hx + w * 0.8 + 2.5, hz + d * 0.6 + 2, 0.7 + rng() * 0.5, rng() < 0.3);
    }
    // horizon tree line: dense double row far east + sparse row on the near bank
    for (let z = -1200; z <= 1200; z += 14) {
      addTree(1882 + rng() * 14, z + (rng() - 0.5) * 8, 1.9 + rng() * 0.8, rng() < 0.3);
      addTree(1912 + rng() * 30, z + 7 + (rng() - 0.5) * 8, 1.9 + rng() * 0.8, rng() < 0.3);
    }
    for (let z = -1150; z <= 1150; z += 46) {
      addTree(riverX(z) + RIVER_HW + 34 + rng() * 10, z + rng() * 18, 0.7 + rng() * 0.6, rng() < 0.25);
    }
  })();

  // ================= instantiate collected lists =================
  // NB: meshOf(flat/flatDS) runs at file tail — road ribbons push into them below.
  T.paint(T.unitBox, 0xffffff);               // instanceColor needs white base vertex colors
  T.paint(T.unitCyl, 0xffffff);
  // facade: atlas cell per instance (aCell) — sides get a window-grid cell, top/bottom plain
  const facadeGeo = T.unitBox.clone();
  const cellArr = new Float32Array(LI.facade.length);
  for (let i = 0; i < LI.facade.length; i++) cellArr[i] = LI.facade[i].cell || 0;
  facadeGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cellArr, 1));
  const facadeMat = new THREE.MeshStandardMaterial({
    map: TX.facadeAtlas, roughnessMap: TX.facadeRough,
    roughness: 1.0, metalness: 0.0, vertexColors: true,
  });
  // night look hooks (driven by addons/gfx.js; at 0 they cost one uniform branch)
  const nightU = { winNight: { value: 0 }, wet: { value: 0 }, time: { value: 0 } };
  facadeMat.onBeforeCompile = (sh) => {
    sh.uniforms.uWinNight = nightU.winNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute float aCell;
        varying vec2 vFacUv; varying float vFacSeed; varying float vFacSide;
        varying float vFacH; varying vec3 vFacWp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFacUv = uv;
        #ifdef USE_INSTANCING
        vFacH = length(instanceMatrix[1].xyz);
        vFacWp = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
        vFacH = 10.0; vFacWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif
        vFacSide = step(abs(normal.y), 0.5);
        #ifdef USE_INSTANCING
        vFacSeed = dot(instanceMatrix[3].xz, vec2(0.1371, 0.2713)) + normal.x * 3.1 + normal.z * 7.3;
        #else
        vFacSeed = normal.x * 3.1 + normal.z * 7.3;
        #endif`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        #ifdef USE_MAP
        {
          float ci = floor(aCell + 0.5);
          vec2 cellOrg = vec2(mod(ci, 4.0) * 0.25, (3.0 - floor(ci * 0.25)) * 0.25);
          vec3 anrm = abs(normal);
          vMapUv = (anrm.y > 0.5) ? (vec2(0.75, 0.0) + uv * 0.25) : (cellOrg + uv * 0.25);
          #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = vMapUv;
          #endif
        }
        #endif`);
    // lit windows: same 2x4 window grid as facadeCell() in 21_textures.js
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uWinNight;
        varying vec2 vFacUv; varying float vFacSeed; varying float vFacSide;
        varying float vFacH; varying vec3 vFacWp;
        float fcH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float fcN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(fcH(i), fcH(i + vec2(1, 0)), f.x), mix(fcH(i + vec2(0, 1)), fcH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // weathering (walls only): roofline rain streaks, rising damp, mildew blotches
        if (vFacSide > 0.5) {
          float yM = vFacUv.y * vFacH, topM = (1.0 - vFacUv.y) * vFacH;
          float along = vFacWp.x + vFacWp.z;
          float st = fcN(vec2(along * 1.6, vFacWp.y * 0.09 + vFacSeed));
          float streak = smoothstep(0.5, 0.85, st) * exp(-topM * 0.22);
          float dampH = 0.5 + 0.8 * fcN(vec2(along * 0.55, vFacSeed * 3.0));
          float damp = 1.0 - smoothstep(dampH - 0.35, dampH + 0.25, yM);
          float blot = smoothstep(0.62, 0.86, fcN(vec2(along * 0.22, vFacWp.y * 0.3) + vFacSeed));
          vec3 cw = diffuseColor.rgb;
          cw *= 1.0 - 0.30 * streak;
          cw = mix(cw, cw * vec3(0.60, 0.65, 0.54), damp * 0.65);
          cw = mix(cw, cw * vec3(0.80, 0.83, 0.74), blot * 0.5);
          diffuseColor.rgb = cw;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uWinNight > 0.001 && vFacSide > 0.5) {
          float cy = 1.0 - vFacUv.y, fh = 0.19;          // canvas y (0 = roof), 4 floors over 0.76
          if (cy < 0.76) {
            float fl = floor(cy / fh);
            float col = vFacUv.x < 0.5 ? 0.0 : 1.0;
            float rx = (vFacUv.x - 0.17 - col * 0.42) / 0.24;
            float ry = ((cy - fl * fh) / fh - 0.26) / 0.40;
            if (rx > 0.0 && rx < 1.0 && ry > 0.0 && ry < 1.0) {
              float h = fract(sin(vFacSeed * 12.9898 + fl * 78.233 + col * 37.719) * 43758.5453);
              if (h < 0.44) {
                vec3 wc = h < 0.29 ? vec3(1.0, 0.60, 0.28) : (h < 0.39 ? vec3(0.70, 0.86, 1.0) : vec3(1.0, 0.42, 0.40));
                float m = (1.0 - 0.6 * smoothstep(0.05, 0.55, abs(rx - 0.5))) * (0.7 + 0.3 * ry);
                float mull = step(0.025, abs(rx - 0.5)) * step(0.03, abs(ry - 0.42));
                totalEmissiveRadiance += wc * (m * mull * uWinNight * (0.45 + 0.85 * fract(h * 17.0)));
              }
            }
          }
        }`);
  };
  const stripC = (l) => l.map(({ c, ...r }) => r);
  const roofCMat = new THREE.MeshStandardMaterial({   // rusty corrugated iron roofs
    color: pCorr.flat, vertexColors: true, roughness: 0.9, metalness: 0.25,
  });
  pCorr.attachTo(roofCMat, 0xffffff, ['map', 'normalMap', 'roughnessMap']);
  const tankMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.85 });
  const shopMat = new THREE.MeshStandardMaterial({    // open shopfront: shelves + goods inside
    map: TX.shopfront, vertexColors: true, color: 0xffffff,
    emissive: 0xffffff, emissiveMap: TX.shopfront, emissiveIntensity: 0.75, roughness: 0.9,
  });
  const goodsMat = new THREE.MeshStandardMaterial({   // wooden crates / goods outside shops
    color: pWood.flat, vertexColors: true, roughness: 0.95, metalness: 0.0,
  });
  pWood.attachTo(goodsMat, 0xffffff, ['map', 'normalMap', 'roughnessMap']);
  const awPostMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 });
  const leafMat = new THREE.MeshStandardMaterial({    // kapok alpha-card foliage
    map: TX.leafCard, alphaTest: 0.45, side: THREE.DoubleSide,
    vertexColors: true, roughness: 0.9, metalness: 0.0,
  });
  // the road graph comes first: the trees below keep off it
  const nodes = [], edges = [];
  const nSeen = new Map();
  const rnd1 = (v) => Math.round(v * 10) / 10;
  function N(x, z) {
    const k = Math.round(x) + '|' + Math.round(z);
    if (nSeen.has(k)) return nSeen.get(k);
    const i = nodes.length;
    nodes.push({ x, z, type: 'p' });
    nSeen.set(k, i);
    return i;
  }
  function E(a, b, kind, w, o) {
    const e = { a, b, kind: kind || 'street', w: w || 5 };
    if (o) { if (o.skip) e.skip = true; if (o.y != null) e.y = o.y; }
    edges.push(e);
  }
  // Old Quarter lattice (matches OQX/OQZ)
  const oqN = [];
  for (let j = 0; j <= 9; j++) {
    const row = [];
    for (let i = 0; i <= 9; i++) row.push(N(320 + 62 * i, -60 - 62 * j));
    oqN.push(row);
  }
  for (let j = 0; j <= 9; j++) for (let i = 0; i <= 9; i++) {
    if (i < 9) E(oqN[j][i], oqN[j][i + 1], 'street', 4.5);
    if (j < 9) E(oqN[j][i], oqN[j + 1][i], 'lane', 2.6);
  }
  // Hoan Kiem ring road: 28 nodes on ellipse (272,232)
  const lr = [];
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * TAU;
    lr.push(N(rnd1(Math.cos(a) * 272), rnd1(Math.sin(a) * 232)));
  }
  for (let k = 0; k < 28; k++) E(lr[k], lr[(k + 1) % 28], 'street', 6);
  // West Lake ring: 24 nodes on ellipse (440,370) around (-560,-620)
  const tr = [];
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * TAU;
    tr.push(N(rnd1(-560 + Math.cos(a) * 440), rnd1(-620 + Math.sin(a) * 370)));
  }
  for (let k = 0; k < 24; k++) E(tr[k], tr[(k + 1) % 24], 'street', 6);
  // Ba Dinh perimeter (-810..-430 x -70..310) with mid-side nodes
  const bdC = [N(-810, -70), N(-430, -70), N(-430, 310), N(-810, 310)];
  const bdM = [N(-620, -70), N(-430, 120), N(-620, 310), N(-810, 120)];
  E(bdC[0], bdM[0], 'street', 5.5); E(bdM[0], bdC[1], 'street', 5.5);
  E(bdC[1], bdM[1], 'street', 5.5); E(bdM[1], bdC[2], 'street', 5.5);
  E(bdC[2], bdM[2], 'street', 5.5); E(bdM[2], bdC[3], 'street', 5.5);
  E(bdC[3], bdM[3], 'street', 5.5); E(bdM[3], bdC[0], 'street', 5.5);
  // Ring road south (z=760); ribbon x>=-200 already drawn by ringRoad()
  const rs = [N(-620, 760), N(-200, 760), N(420, 760), N(540, 760), N(660, 760),
              N(780, 760), N(900, 760), N(1000, 760), N(1100, 760)];
  E(rs[0], rs[1], 'arterial', 7);
  for (let k = 1; k < 8; k++) E(rs[k], rs[k + 1], 'arterial', 7, { skip: true });
  // Modern district grid (threads between podiums, crosses ring at z=760)
  const mxs = [420, 540, 660, 780, 900], mzs = [460, 580, 700, 820, 940];
  const mdN = mzs.map((z) => (z === 460 ? [420, 540, 660, 780, 878, 900] : mxs).map((x) => N(x, z)));
  for (let r = 0; r < mdN.length; r++)
    for (let c = 0; c < mdN[r].length - 1; c++) E(mdN[r][c], mdN[r][c + 1], 'street', 5);
  for (let c = 0; c < mxs.length; c++) {
    const col = [N(mxs[c], 460), N(mxs[c], 580), N(mxs[c], 700), N(mxs[c], 760), N(mxs[c], 820), N(mxs[c], 940)];
    for (let r = 0; r < col.length - 1; r++) E(col[r], col[r + 1], 'street', 5);
  }
  // Arterial A1: x=878 from OQ NE corner into the modern grid
  const a1e = N(878, 460);
  E(oqN[0][9], a1e, 'arterial', 7);
  // Long Bien: OQ -> foot; ground link under ramp; truss deck (y 9); east approach
  const lbFoot = N(900, -160), a2s = N(1000, -160), lbE = N(1420, -160), lbApr = N(1420, -40);
  // Q5-11: A2 stops 10 m short of the bridge foot. The deck corridor (groundY
  // jumps 0 -> 9 m at z=-151.6) and the pier at (1000,-160) made the old last
  // stretch undrivable; traffic reaches the ramp from the OQ street at lbFoot.
  E(rs[7], N(1000, -150), 'arterial', 7);           // A2: ring -> bridge foot (shortened)
  E(oqN[2][9], lbFoot, 'street', 5);                // OQ -> bridge foot
  E(a2s, lbFoot, 'arterial', 7, { skip: true });    // under-ramp link (no ground ribbon)
  E(a2s, lbE, 'arterial', 7, { skip: true, y: 9 }); // truss deck drawn by longBien()
  E(lbE, lbApr, 'street', 5);
  // Train Street spur (the strip itself is already drawn)
  const tsA = N(560, -700), tsB = N(560, -980);
  E(oqN[9][4], tsA, 'lane', 3);
  E(tsA, tsB, 'lane', 3, { skip: true });
  // Tran Quoc causeway link (causeway already drawn)
  // Q5-11: lane ends at (-240,-424) on the causeway beside the pagoda platform;
  // the old endpoint (-250,-430) sat inside the pagoda tower collider.
  // Reroute: tqS sits ON the ring chord tr[2]->tr[3] (was (-203,-401) off it,
  // crossing the chord at 7°); the chord edge is split through tqS so the ring
  // polyline keeps drawing unchanged and the approach meets it at ~81°.
  const tqS = N(-207.5, -403.8), tq = N(-240, -424);
  // no lane edge tr[2]->tqS: it duplicated the chord street edge (same two
  // nodes) — doubled ribbon, 0-deg join and stacked zebras at tqS (roadshape)
  E(tqS, tq, 'lane', 4, { skip: true });
  const ci = edges.findIndex((e) => (e.a === tr[2] && e.b === tr[3]) || (e.a === tr[3] && e.b === tr[2]));
  edges.splice(ci, 1);
  E(tr[2], tqS, 'street', 6);
  E(tqS, tr[3], 'street', 6);
  // Cross-district connectors
  E(lr[0], N(252, -20), 'lane', 4, { skip: true }); // bridge mouth: promenade covers the shore end
  E(oqN[0][0], lr[27], 'street', 6);
  E(oqN[2][0], lr[25], 'street', 6);
  E(bdM[1], lr[12], 'street', 6);
  E(bdC[0], tr[6], 'street', 6);
  E(tr[0], oqN[9][0], 'street', 6);
  E(rs[0], bdM[2], 'street', 6);
  // Node types from degree (j = junction with >= 3 roads)
  const deg = new Array(nodes.length).fill(0);
  for (const e of edges) { deg[e.a]++; deg[e.b]++; }
  for (let i = 0; i < nodes.length; i++) nodes[i].type = deg[i] >= 3 ? 'j' : 'p';
  // ---- no tree stands on a road: one that does steps back from the kerb, or goes ----
  {
    // code143 loi2: clearance = mirror of dressing.js roadDist (asphalt edges as
    // drawn + junction plates + the four extra ribbons), so trunk centre AND root
    // base stay >= 1 m past the asphalt edge and out of the junction box.
    // need = 1 m + trunk root radius, so the buttress flare never overhangs.
    const inOQ = (n) => n.x >= 319 && n.x <= 879 && n.z <= -59 && n.z >= -619;
    const segs = [], plates = [];
    for (const e of edges) {
      if (e.y) continue;
      const a = nodes[e.a], b = nodes[e.b];
      let hw = e.w / 2;
      if (inOQ(a) && inOQ(b)) hw = a.z === b.z ? 3.5 : 1.3;   // OQ streets painted 7 m, lanes 2.6 m
      segs.push([a.x, a.z, b.x, b.z, hw]);
    }
    for (let i = 0; i < nodes.length; i++) {
      if (!(deg[i] >= 3 || i < 100)) continue;
      let mw = 0;
      for (const e of edges) if (e.a === i || e.b === i) mw = Math.max(mw, e.w);
      plates.push([nodes[i].x, nodes[i].z, mw / 2 + 3.5]);
    }
    segs.push([-620, 760, 1100, 760, 8]);                                   // ring road ribbon
    for (let j = 0; j <= 9; j++) segs.push([312, -60 - 62 * j, 886, -60 - 62 * j, 3.5]);
    for (let i = 0; i <= 9; i++) segs.push([320 + 62 * i, -54, 320 + 62 * i, -624, 1.3]);
    segs.push([560, -700, 560, -980, 7.5]);                                 // train strip
    const clr = (x, z) => {                    // [gap past asphalt/plate, way out x, z]
      let best = [1e9, 0, 0];
      for (const s of segs) {
        const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
        const t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / l2, 0, 1);
        const ox = x - s[0] - dx * t, oz = z - s[1] - dz * t, d = Math.hypot(ox, oz);
        const k = d - s[4];
        if (k < best[0]) best = [k, d ? ox / d : 1, d ? oz / d : 0];
      }
      for (const p of plates) {
        const ex = Math.abs(x - p[0]) - p[2], ez = Math.abs(z - p[1]) - p[2];
        if (ex > 40 && ez > 40) continue;
        const k = Math.max(ex, ez);
        if (k < best[0]) best = [k, ex > ez ? (x >= p[0] ? 1 : -1) : 0, ex > ez ? 0 : (z >= p[1] ? 1 : -1)];
      }
      return best;
    };
    const ROOT = { treeT: 0.36, willT: 0.46, kapokT: 0.9 };   // trunk root radius at s=1
    const spot = new Map();
    for (const name of ['treeT', 'treeC', 'willT', 'willC', 'kapokT', 'kapokF']) {
      const base = ROOT[name[0] === 'k' ? 'kapokT' : name[0] === 'w' ? 'willT' : 'treeT'];
      LI[name] = LI[name].filter((it) => {
        const need = 1 + base * (it.s || 1);
        const id = it.x + '|' + it.z;
        let s = spot.get(id);
        if (!s) {
          s = [it.x, it.z];
          for (let n = 0; n < 4; n++) {
            const k = clr(s[0], s[1]);
            if (k[0] >= need - 0.01) break;
            s = n < 3 ? [s[0] + k[1] * (need - k[0]), s[1] + k[2] * (need - k[0])] : [];
          }
          spot.set(id, s);
        }
        // code125 loi19 push-out (code138 kept: cityscan chk proves it moved
        // one tree +1.7 m x out of a wall, so not redundant). NOTE: no tree
        // exists at the reported (702,-177) in either build - that "tree" is
        // building geometry; the push-out is a general wall-bed fix.
        // maxy > 1.5 keeps the 1.5 m shore colliders and ground props out.
        for (let n = 0; n < 2 && s.length; n++) {
          const hit = colliders.query(s[0], s[1], 0.5).find((b) =>
            s[0] > b.minx - 0.6 && s[0] < b.maxx + 0.6 &&
            s[1] > b.minz - 0.6 && s[1] < b.maxz + 0.6 && b.maxy > 1.5);
          if (!hit) break;
          const dxl = s[0] - (hit.minx + hit.maxx) / 2, dzl = s[1] - (hit.minz + hit.maxz) / 2;
          if (Math.abs(dxl) * (hit.maxz - hit.minz) > Math.abs(dzl) * (hit.maxx - hit.minx))
            s = [dxl > 0 ? hit.maxx + 0.9 : hit.minx - 0.9, s[1]];
          else
            s = [s[0], dzl > 0 ? hit.maxz + 0.9 : hit.minz - 0.9];
        }
        // code143 loi2: the wall push can land a trunk back on the road — two
        // more clearance nudges, and a tree that still violates gets dropped.
        for (let n = 0; n < 2 && s.length; n++) {
          const k = clr(s[0], s[1]);
          if (k[0] >= need - 0.01) break;
          s = n < 1 ? [s[0] + k[1] * (need - k[0]), s[1] + k[2] * (need - k[0])] : [];
        }
        if (!s.length) return false;
        it.x = s[0]; it.z = s[1];
        return true;
      });
    }
  }
  // perf/shadow: batches are named (the perf tool's group table reads them)
  // and small street clutter is tagged noCast — shadowize() then keeps ties,
  // wall caps, planters, stools, crates, thin posts out of the shadow map.
  // Their shadows are at or below one shadow texel; the big casters (walls,
  // roofs, tanks, trees, poles, carts, motors, shops) keep casting.
  const NOCAST_LI = new Set(['band', 'capSlp', 'plant', 'stool', 'goods', 'awPost', 'rpost', 'crop', 'bush']);
  // perf: big batches are split into 512 m XZ cells, one InstancedMesh each,
  // with frustumCulled=true + an explicit per-cell bounding sphere. makeInst
  // disables culling (one city-wide mesh can never be rejected), so a big
  // batch used to draw EVERY instance in main + shadow + AO regardless of
  // view. Cells keep the culler honest: only blocks the camera (or the sun
  // box) actually sees are submitted. Small batches stay single-mesh — the
  // extra draws would cost more than the triangles they save.
  const LI_CELL = 512;
  const mkInst = (name, geo, mat, list) => {
    if (!list || !list.length) return null;
    const tag = (m) => {
      m.name = 'LI.' + name;
      if (NOCAST_LI.has(name)) m.userData.noCast = true;
      return m;
    };
    if (list.length < 128) {
      const m0 = T.makeInst(geo, mat, list);
      return m0 ? tag(m0) : null;
    }
    const cells = new Map();
    for (const it of list) {
      const k = ((it.x / LI_CELL) | 0) + ',' + ((it.z / LI_CELL) | 0);
      let b = cells.get(k);
      if (!b) cells.set(k, b = []);
      b.push(it);
    }
    const out = [];
    for (const [k, b] of cells) {
      const m = T.makeInst(geo, mat, b);
      if (!m) continue;
      tag(m);
      m.name += '#' + k;
      m.frustumCulled = true;
      m.computeBoundingSphere();
      out.push(m);
    }
    return out.length ? out : null;
  };
  // lowfx: drop two clutter layers outright and halve the sandbar crop —
  // awning posts are 7 cm cylinders (awnings read fine without them at street
  // distance), rooftop tanks and half the crop clumps are distant scenery.
  // ~103k tris at the perf.py probe point; filtering happens AFTER the district
  // builders ran, so the rng stream is untouched. Disclosed in BAO_CAO_Q4.md.
  const keepLI = (list, thin) => (!opts.lowfx ? list : thin ? list.filter((_, i) => (i & 1) === 0) : []);
  // code156 VIEC task4: balcony plants (LI.plant) were flat green boxes; a
  // 4-blob octahedron clump reads as foliage at the same footprint (+20 tri
  // each — 3 icosahedrons = +48 blew the 1.16 M day triangle cap at ~940 plants).
  // Base-origin unit cube (y 0..1) so per-instance sx/sy/sz keep working;
  // vertex colours are a white top-down gradient, instanceColor still supplies
  // the leaf hue (KIT.leaf / KIT.leafDark).
  const plantGeo = (() => {
    const gs = [];
    const blobs = [[-0.22, 0.35, 0.0, 0.28], [0.08, 0.45, 0.1, 0.26], [0.22, 0.38, -0.08, 0.24], [-0.02, 0.68, 0.02, 0.22]];
    for (const [bx, by, bz, r] of blobs) {
      const g = new THREE.OctahedronGeometry(r, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {          // deterministic jitter: organic, not ball-like
        const h = Math.sin(i * 12.9898 + bx * 78.233) * 43758.5453;
        const f = 1 + (h - Math.floor(h) - 0.5) * 0.2;
        p.setXYZ(i, p.getX(i) * f + bx, p.getY(i) * f * 0.9 + by, p.getZ(i) * f + bz);
      }
      g.computeVertexNormals();
      const col = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const t = Math.min(1, Math.max(0, p.getY(i)));   // 0..1 up the clump
        const v = 0.68 + 0.32 * t;
        col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      gs.push(g);
    }
    return mergeGeometries(gs, false);
  })();
  const insts = [
    mkInst('facade', facadeGeo, facadeMat, LI.facade),
    mkInst('band', T.unitBox, T.vmatLit, LI.band),
    // perf/drawcalls: static street items that share (geometry, material,
    // shadow class) go in ONE batch per 512 m cell instead of one batch per
    // kind — unit-box casters (parapet+balcony+awning) and unit-box no-cast
    // clutter (cap+sleeper). Fewer cells = fewer draws in main and shadow.
    mkInst('paraBal', T.unitBox, T.vmat, LI.parapet.concat(LI.balcony, LI.awning)),
    mkInst('capSlp', T.unitBox, T.vmat, LI.cap.concat(LI.sleeper)),
    mkInst('plant', plantGeo, T.vmat, LI.plant),   // code156 task4: leaf clumps, not boxes
    mkInst('bush', plantGeo, T.vmat, LI.bush),     // field bushes / hedge rows
    mkInst('cartBody', cartGeo.body, T.vmat, stripC(LI.cart)),
    mkInst('cartCan', cartGeo.can, T.vmat, LI.cart),   // canopy keeps its awning tint
    mkInst('motor', motorGeo, T.vmat, LI.motor),
    mkInst('stool', stoolGeo, T.vmat, LI.stool),
    mkInst('wpole', wpoleGeo, T.vmat, LI.wpole),
    mkInst('treeT', treeGeo.roundTrunk, T.vmat, LI.treeT),
    mkInst('treeC', treeGeo.roundCan, T.vmat, LI.treeC),
    mkInst('willT', treeGeo.wTrunk, T.vmat, LI.willT),
    mkInst('willC', treeGeo.wCan, T.vmat, LI.willC),
    mkInst('roofC', roofGeo, roofCMat, LI.roofC),
    mkInst('roofT', roofGeo, T.vmat, LI.roofT),
    mkInst('tank', T.unitCyl, tankMat, keepLI(LI.tank)),
    mkInst('shop', T.unitBox, shopMat, LI.shop),
    mkInst('goods', T.unitBox, goodsMat, LI.goods),
    mkInst('awPost', T.unitCyl, awPostMat, keepLI(LI.awPost)),
    mkInst('kapokT', kapokTrunkGeo, T.vmat, LI.kapokT),
    mkInst('kapokF', kapokFoliGeo, leafMat, LI.kapokF),
    mkInst('rpost', T.unitCyl, T.vmat, LI.rpost),
    mkInst('crop', cropGeo, T.vmat, keepLI(LI.crop, true)),
  ];
  // rusted steel (Long Bien truss, rails): CC0 rusty_metal_sheet PBR
  const rustMat = new THREE.MeshStandardMaterial({
    // the rusty_metal_sheet photo is too dark at truss-member scale (reads
    // black); flat rust-brown tint + bump map carries the material instead.
    // LOI #51: bump/rough bind on decode like every other PBR set.
    color: pRust.flat, vertexColors: true, roughness: 0.85, metalness: 0.25,
  });
  pRust.attachTo(rustMat, 0x9a5636, ['normalMap', 'roughnessMap']);
  let bayI = 0;
  for (const b of [LI.bayA, LI.bayB]) {
    if (!b) continue;
    T.paint(b.geo, 0xffffff);                 // the rust map carries the colour now
    const m = T.makeInst(b.geo, rustMat, b.list);
    if (m) m.name = 'LI.bay' + (++bayI);
    insts.push(m);
  }
  for (const m of insts) {
    if (!m) continue;
    if (Array.isArray(m)) for (const mm of m) group.add(mm);
    else group.add(m);
  }
  if (wirePts.length) {                       // tangled OQ + train-street wires as one draw
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wirePts, 3));
    group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: KIT.wire })));
  }

  // ============ ROAD NETWORK — graph (traffic/nav) + asphalt ribbons ============
  // ---- asphalt ribbons: one continuous polyline per family, y-layered ----
  // layer table — every gap >= 15 mm (24-bit depth, near 0.2 / far 2600: 15 mm is stable to ~200 m):
  // margins .016-.024 (trimmed clear of the .020 patches) < patch .020 < lane .036 < modV .042 < street .046
  //   < art .052 < sidewalk .068 < plate .088 < dash .104 < paint .120
  const Y_LANE = 0.036, Y_MODV = 0.042, Y_ST = 0.046, Y_ART = 0.052, Y_PLATE = 0.088;
  const MARG_Y = [0.016, 0.018, 0.020, 0.022, 0.024];
  let margI = 0;
  function road(pts, w, y, closed, marg) {
    const p = closed ? pts.concat([pts[0]]) : pts;
    if (marg) walkG.push(T.ribbonUV(p, w / 2 + 2.2, MARG_Y[(margI++) % MARG_Y.length], 4));
    roadG.push(T.ribbonUV(p, w / 2, y, 8));
  }
  const P = (list) => list.map((i) => [nodes[i].x, nodes[i].z]);
  // lake ring + west lake ring + Ba Dinh perimeter (closed loops with shoulders)
  road(P(lr), 6, Y_ST, true, true);
  road(P(tr), 6, Y_ST, true, true);
  road(P([bdC[0], bdM[0], bdC[1], bdM[1], bdC[2], bdM[2], bdC[3], bdM[3]]), 5.5, Y_ST, true, true);
  // ring road west segment (matches ringRoad(): asphalt y 0.03, sidewalks +-10.5)
  roadG.push(T.ribbonUV([[-620, 760], [-200, 760]], 8, 0.038, 8));
  for (const off of [-10.5, 10.5])
    walkG.push(T.ribbonUV([[-620, 760 + off], [-200, 760 + off]], 2.1, 0.068, 4));   // same 0.068 as ringRoad(): the two join at x -200
  // Old Quarter lattice (sidewalk patch 0.03 is the ground; no margins)
  for (let j = 0; j <= 9; j++) roadG.push(T.ribbonUV([[312, OQZ[j]], [886, OQZ[j]]], 3.5, Y_ST, 8));
  for (let i = 0; i <= 9; i++) roadG.push(T.ribbonUV([[OQX[i], -54], [OQX[i], -624]], 1.3, Y_LANE, 8));
  // modern district grid (verticals 0.042 run under horizontals 0.046)
  for (const z of mzs) roadG.push(T.ribbonUV([[412, z], [908, z]], 2.5, Y_ST, 8));
  for (const x of mxs) roadG.push(T.ribbonUV([[x, 452], [x, 948]], 2.5, Y_MODV, 8));
  // arterials A1 (x=878) and A2 (x=1000) with shoulders + centre dashes
  // A1: shoulder starts where the Old Quarter tiles end (z >= -45) and short of the modern
  // patch (z <= 409.9) so the 0.022 margin never shares a cell with either
  walkG.push(T.ribbonUV([[878, -45], [878, 409.9]], 5.7, MARG_Y[(margI++) % MARG_Y.length], 4));
  roadG.push(T.ribbonUV([[878, -60], [878, 460]], 3.5, Y_ART, 8));
  // A2: shoulder at 0.036 clears the modern patch (0.020) by 16 mm. Q5-11: road ends before the pier.
  // margI++ consumes the slot the baseline road(..., true) used, so later margins keep their layer
  margI++;
  walkG.push(T.ribbonUV([[1000, 752], [1000, -150]], 5.7, 0.036, 4));
  roadG.push(T.ribbonUV([[1000, 752], [1000, -150]], 3.5, Y_ART, 8));
  // dashes at 0.104: 16 mm over the plates (0.088) and clear of every road layer; paint quads (0.120) stay on top
  for (const d of [T.dashes([[878, -46], [878, 446]], KIT.line, 0.104),
                   T.dashes([[1000, 748], [1000, -150]], KIT.line, 0.104),
                   T.dashes([[-612, 760], [1092, 760]], KIT.line, 0.104)])
    if (d) flatDS.push(d);
  // cross-district connectors
  road(P([oqN[0][0], lr[27]]), 6, Y_ST, false, true);
  // shoulder trimmed to x >= 304 so its cap (half width 5.2) stays clear of the OQ patch (x >= 310)
  road(P([oqN[2][0], lr[25]]), 6, Y_ST, false, false);
  walkG.push(T.ribbonUV([[304, -178.1], [nodes[lr[25]].x, nodes[lr[25]].z]], 5.2, MARG_Y[(margI++) % MARG_Y.length], 4));
  road(P([bdM[1], lr[12]]), 6, Y_ST, false, true);
  road(P([bdC[0], tr[6]]), 6, Y_ST, false, true);
  // shoulder trimmed to x <= 304: clear of the OQ patch corner (x 310.., z -640..-80)
  road(P([tr[0], oqN[9][0]]), 6, Y_ST, false, false);
  walkG.push(T.ribbonUV([[-120, -620], [304, -618.1]], 5.2, MARG_Y[(margI++) % MARG_Y.length], 4));
  road(P([rs[0], bdM[2]]), 6, Y_ST, false, true);
  road(P([oqN[2][9], lbFoot]), 5, Y_ST, false, false);
  road(P([lbE, lbApr]), 5, Y_ST, false, true);
  road(P([oqN[9][4], tsA]), 3, Y_LANE, false, false);   // train-street spur, grass part
  // (Tran Quoc approach ribbon dropped: it lay hidden under the 6 m chord street)
  // junction plates: asphalt square over every degree>=3 node (hides same-y crossings)
  const gridN = new Set(mdN.flat());
  for (const x of mxs) for (const z of [460, 580, 700, 820, 940]) gridN.add(N(x, z));
  function plateAt(i) {
    let mw = 0;
    for (const e of edges) if (e.a === i || e.b === i) mw = Math.max(mw, e.w);
    // the two square grids get a tight plate, so their corners stay pavement
    const h = i < 100 ? 3.6 : gridN.has(i) ? (mw >= 7 ? 4 : 3) : mw / 2 + 3.5;   // a1e (w7 arterial) needs h 4
    // diagonal arms: the axis square pokes corners onto the grass, so outside
    // the two grids the plate is the convex hull of a stub along each drawn arm
    if (i >= 100 && !gridN.has(i)) {
      const stub = [];
      for (const e of edges) {
        if (e.skip || e.y || (e.a !== i && e.b !== i)) continue;
        const o = nodes[e.a === i ? e.b : e.a];
        const dx = o.x - nodes[i].x, dz = o.z - nodes[i].z, l = Math.hypot(dx, dz);
        if (l < 1) continue;
        const ux = dx / l, uz = dz / l, hw = e.w / 2 + 0.4, d = Math.min(l, 8);   // stub reaches z 752..768, clear of the sidewalk bands (747.4..751.6)
        stub.push([nodes[i].x + ux * d - uz * hw, nodes[i].z + uz * d + ux * hw]);
        stub.push([nodes[i].x + ux * d + uz * hw, nodes[i].z + uz * d - ux * hw]);
      }
      if (stub.length >= 4) {
        const g = T.hullUV(stub, Y_PLATE, 8);
        if (g) { roadG.push(g); return; }
      }
    }
    roadG.push(T.ribbonUV([[nodes[i].x - h, nodes[i].z], [nodes[i].x + h, nodes[i].z]], h, Y_PLATE, 8));
  }
  for (let i = 0; i < nodes.length; i++) if (deg[i] >= 3 || i < 100 || gridN.has(i)) plateAt(i);   // grid corners are degree 2 and used to go unpated
  plateAt(rs[0]); // ring west end meets the Ba Dinh connector over the sidewalks

  // ---- painted markings + signal corners, both read off the graph ----
  // Every edge gets a centre line, every junction arm a zebra and a stop line;
  // signals: one post per corner of each junction that has a light.
  const paintP = [], paintI = [], signals = [];
  function quad(cx, cz, ux, uz, hl, hw) {          // centre, unit direction, half length, half width
    const b = paintP.length / 3, vx = -uz, vz = ux;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
      paintP.push(cx + ux * hl * a + vx * hw * c, 0.12, cz + uz * hl * a + vz * hw * c);   // top of the road stack (plate .088, dash .104)
    paintI.push(b, b + 2, b + 1, b, b + 3, b + 2);
  }
  // drawn half width of an edge (the lattice and the ring road are not e.w / 2)
  const halfW = (e) => (e.a < 100 && e.b < 100 ? (e.kind === 'lane' ? 1.3 : 3.5) : e.kind === 'arterial' && e.skip ? 8 : e.w / 2);
  const arms = nodes.map(() => []);
  for (const e of edges) {
    if (e.y || e.skip) continue;   // skip edges have no ribbon here: no zebra/stop/pole on them
    const a = nodes[e.a], b = nodes[e.b], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 6) continue;
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, hw = halfW(e);
    arms[e.a].push({ ux, uz, hw, len, e }); arms[e.b].push({ ux: -ux, uz: -uz, hw, len, e });
  }
  // metres past the edge of the nearest carriageway (< 0 = on it)
  const offRoad = (x, z) => {
    let m = 1e9;
    for (const e of edges) {
      if (e.y) continue;
      const a = nodes[e.a], b = nodes[e.b], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
      if (l2 < 1) continue;
      const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / l2));
      m = Math.min(m, Math.hypot(a.x + dx * t - x, a.z + dz * t - z) - halfW(e));
    }
    return m;
  };
  const cut = new Map();                           // edge -> metres of junction at each end
  for (let i = 0; i < nodes.length; i++) {
    const A = arms[i], n = nodes[i];
    if (A.length < 3) continue;
    let pole = null, pd = 15 * 15;
    for (const p of lightsPoles) {
      const d2 = (p.x - n.x) ** 2 + (p.z - n.z) ** 2;
      if (d2 < pd && !p.sig) { pd = d2; pole = p; }
    }
    for (const r of A) {
      let cross = 0;
      for (const o of A) if (o !== r && Math.abs(o.ux * r.uz - o.uz * r.ux) > 0.35) cross = Math.max(cross, o.hw);
      const s0 = cross + 0.7, zl = r.hw > 2 ? 2.4 : 1.6, end = s0 + zl + 1.3;
      if (end > r.len * 0.45) continue;
      cut.set(r.e, Object.assign(cut.get(r.e) || {}, { [i === r.e.a ? 'a' : 'b']: end }));
      const n2 = Math.max(2, Math.floor((r.hw * 2 - 0.4) / 1.0));
      const mx = n.x + r.ux * (s0 + zl / 2), mz = n.z + r.uz * (s0 + zl / 2);
      for (let k = 0; k < n2; k++) {
        const o = (k - (n2 - 1) / 2) * 1.0;
        quad(mx - r.uz * o, mz + r.ux * o, r.ux, r.uz, zl / 2, 0.25);
      }
      if (pole && r.hw > 2) {                      // stop line over the incoming (right-hand) half
        const s = s0 + zl + 0.8, o = r.hw / 2;
        quad(n.x + r.ux * s + r.uz * o, n.z + r.uz * s - r.ux * o, -r.uz, r.ux, o - 0.2, 0.18);
      }
    }
    if (!pole) continue;
    A.sort((p, q) => Math.atan2(p.uz, p.ux) - Math.atan2(q.uz, q.ux));
    const posts = [];
    for (let k = 0; k < A.length; k++) {
      const p = A[k], q = A[(k + 1) % A.length];
      const sn = p.ux * q.uz - p.uz * q.ux;
      if (sn < 0.35) continue;                     // no corner on a straight side
      posts.push({ x: n.x + (p.ux * (q.hw + 0.8) + q.ux * (p.hw + 0.8)) / sn,
                   z: n.z + (p.uz * (q.hw + 0.8) + q.uz * (p.hw + 0.8)) / sn, ry: Math.atan2(p.ux, p.uz) });
    }
    if (posts.length < 2) continue;
    // LOI code52 #7: a corner post must never stand in the carriageway —
    // nudge it straight out from the junction until it clears the kerb.
    // BUG_015701: the clearance target is 1.0 m past the edge (the old 0.4
    // left posts 0.4-0.8 m out, inside the 1 m brief). 8 steps (2 m) is ample:
    // the tightest corner (878,-184 NE, foot street hw 2.5 + lane) settles at
    // ~1.0-1.1 m without exhausting the budget.
    for (const q of posts) {
      let ox = q.x - n.x, oz = q.z - n.z; const ol = Math.hypot(ox, oz) || 1;
      ox /= ol; oz /= ol;
      for (let k = 0; k < 16 && offRoad(q.x, q.z) < 1.0; k++) { q.x += ox * 0.25; q.z += oz * 0.25; }
    }
    pole.sig = posts;
    // centre and main road (the widest arm): the crossing road gets the opposite light
    let main = A[0];
    for (const r of A) if (r.hw > main.hw) main = r;
    pole.cx = n.x; pole.cz = n.z; pole.dx = main.ux; pole.dz = main.uz;
    signals.push(pole);
  }
  // the rest stand where no roads cross (lake promenade, plain bends, street
  // ends): they are street lamps, not signals
  for (const p of lightsPoles) if (!p.sig) p.lampOnly = true;
  // every thin post at street level: addons/softpole.js lets the player slip past them
  const polePts = LI.wpole.map((p) => ({ x: p.x, z: p.z }));
  for (const p of lightsPoles) if (p.sig) for (const q of p.sig) polePts.push({ x: q.x, z: q.z });
  for (const e of edges) {
    if (e.y || e.skip || (e.kind === 'arterial') || halfW(e) < 2) continue;   // arterials dashed above, skip ribbons drawn elsewhere, lanes too narrow
    const a = nodes[e.a], b = nodes[e.b], len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 6) continue;
    const ux = (b.x - a.x) / len, uz = (b.z - a.z) / len, c = cut.get(e) || {};
    for (let s = (c.a || 0) + 1.6; s + 1.4 < len - (c.b || 0); s += 6) quad(a.x + ux * s, a.z + uz * s, ux, uz, 1.4, 0.08);
  }
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(paintP, 3));
    const nor = new Float32Array(paintP.length);
    for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(paintI);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xd9d6cc, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.name = 'road-paint'; m.receiveShadow = true; m.userData.noCast = true;
    group.add(m);
  }

  const roads = {
    nodes, edges,
    nearest(x, z) {
      let best = null, bestD = Infinity, bestN = null, bestND = Infinity;
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i], na = nodes[e.a], nb = nodes[e.b];
        const dx = nb.x - na.x, dz = nb.z - na.z;
        const L2 = dx * dx + dz * dz || 1;
        let t = ((x - na.x) * dx + (z - na.z) * dz) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = na.x + dx * t, pz = na.z + dz * t;
        const d = (px - x) * (px - x) + (pz - z) * (pz - z);
        if (d < bestD) { bestD = d; best = { node: nodes[t < 0.5 ? e.a : e.b], edge: e, t }; }
      }
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i], d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
        if (d < bestND) { bestND = d; bestN = n; }
      }
      return best || { node: bestN, edge: null, t: 0 };
    },
    randomPoint(rng) {
      const e = edges[(rng() * edges.length) | 0];
      const na = nodes[e.a], nb = nodes[e.b];
      const t = 0.15 + rng() * 0.7;
      const x = na.x + (nb.x - na.x) * t, z = na.z + (nb.z - na.z) * t;
      return { x, z, heading: Math.atan2(nb.x - na.x, nb.z - na.z) };
    },
    rings: [{ x: 0, z: 0, r: 262 }, { x: -560, z: -620, r: 405 },
            { x0: -810, z0: -70, x1: -430, z1: 310 }, { x0: 380, z0: 410, x1: 1000, z1: 990 },
            { x0: 310, z0: -640, x1: 910, z1: -80 }],
  };

  // ---- contract pois ----
  pois.oqCenter = { x: 599, z: -339 };
  pois.ngocSon = { x: 40, z: -30 };
  pois.huc = { x: 55, z: -22 };
  pois.turtle = { x: -30, z: 150 };
  pois.trainSt = { x: 560, z0: -700, z1: -980 };
  pois.tayLake = { x: -560, z: -620, rx: 400, rz: 330 };
  pois.start = { x: 506, z: -60, heading: Math.PI };
  pois.lanterns = [
    { x: 351, z: -91 }, { x: 475, z: -153 }, { x: 599, z: -277 }, { x: 723, z: -215 },
    { x: 847, z: -339 }, { x: 537, z: -401 }, { x: 661, z: -463 }, { x: 413, z: -525 },
    { x: 560, z: -760 }, { x: 252, z: 126 },
  ];

  pois.stoolSpots = stoolSpots;
  pois.trainCafes = trainCafes;
  pois.marketSpots = marketSpots;

  // world-boundary colliders (keep riders on the map; ground spans x -1550..1950,
  // z -1250..1250): thin boxes hugging the VISIBLE fence lines below (panels at
  // x=-1519.5/1919.5, z=±1219.5, 1.1 m tall). The old fat 80 m slabs stood up
  // to 80 m BEHIND the fence — an invisible wall well before the fence itself
  // (ghostmap noShape/over flags). Corner zones stay sealed: N/S boxes span the
  // full fence length and overlap the E/W boxes.
  colliders.add([-1519.9, 0, -1220.4], [-1519.1, 4, 1220.4], 'hàng rào');   // west fence
  colliders.add([1919.1, 0, -1220.4], [1919.9, 4, 1220.4], 'hàng rào');     // east fence
  colliders.add([-1520.4, 0, -1219.9], [1920.4, 4, -1219.1], 'hàng rào');   // north fence
  colliders.add([-1520.4, 0, 1219.1], [1920.4, 4, 1219.9], 'hàng rào');     // south fence

  // ... and a fence you can see in front of them. Panels now span the full
  // collider lines (x -1520..1920, z -1220.5..1220.5) including the corners,
  // so every boundary collider box has fence geometry inside it (ghostmap).
  for (const z of [-1219.5, 1219.5]) for (let x = -1520; x < 1920; x += 20) {
    const len = Math.min(20, 1920.5 - x);
    flat.push(T.box(len, 1.1, 0.25, x + len / 2, 0.55, z, (x / 20 & 1) ? 0xd8d4c8 : 0xc8452f));
  }
  for (const x of [-1519.5, 1919.5]) for (let z = -1220.5; z < 1220.5; z += 20) {
    const len = Math.min(20, 1220.5 - z);
    flat.push(T.box(0.25, 1.1, len, x, 0.55, z + len / 2, (z / 20 & 1) ? 0xd8d4c8 : 0xc8452f));
  }

  // ================= WATER BLOCK (gate 1: water impassable) =================
  // Two layers:
  //  (1) shore colliders — dense rings hugging the waterline of the lake and
  //      West Lake (crossing gaps left open) + Red River bank colliders
  //      extended to z ±1240 (the bank-wall loop stops at ±1200, leaving ~20 m
  //      end gaps). All stamped via waterCol() -> live despite the normAABB
  //      lowercase-key bug in 32_vehicles.js.
  //  (2) waterAt()/shoreNear() — geometry queries for the safety net in
  //      30_player.js (teleports/spawns/collision bugs -> respawn on shore).
  // Intended crossings (Thê Húc bridge, Tran Quoc causeway+platform)
  // are excluded from waterAt so a player mid-crossing is not "drowning".

  // -- walkable crossing corridors over water (polylines in xz) -------------
  // The Thê Húc bridge polyline lives next to ISLE_Y (shared with the hucBridge
  // drawer and groundY); the old concrete causeway polyline is gone.
  // Tran Quoc causeway: (-203,-401) -> (-226,-415.5) -> pagoda platform
  const tqCausePts = [[-203, -401], [-226, -415.5], [L.tranQuoc.x, L.tranQuoc.z]];

  function distToPolyline(px, pz, pts) {
    let best = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1];
      const dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
      const L2 = dx * dx + dz * dz;
      let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
      t = clamp(t, 0, 1);
      const qx = px - (ax + dx * t), qz = pz - (az + dz * t);
      const d2 = qx * qx + qz * qz;
      if (d2 < best) best = d2;
    }
    return Math.sqrt(best);
  }

  // -- groundY: deck-follow for the bridges (fix, 2026-12-09) ----------------
  // Surface height under (x,z): 0 everywhere EXCEPT the Long Bien deck and
  // the Thê Húc bridge corridor, where it returns the deck height
  // so the ramps are climbable (player: 30_player.js groundAt; vehicles:
  // 32_vehicles.js st.y). AABB pre-checks keep the per-frame cost to a few
  // compares outside the corridors. Mirrors the geometry: Long Bien deckY
  // (line ~1367), Thê Húc ys = hucBridgeYs (0.06 shore -> 0.9 islet + arch).
  function groundY(x, z) {
    // Long Bien: 9 m deck, smooth ramps x 900->1000 and 1300->1420
    const bz = L.longBien.z;
    if (x > 895 && x < 1425 && z > bz - 8.4 && z < bz + 8.4) {
      const t = x < 1000 ? (x - 900) / 100 : x > 1300 ? (1420 - x) / 120 : 1;
      const s = clamp(t, 0, 1);
      return 9 * s * s * (3 - 2 * s);
    }
    // Thê Húc bridge: ONE bowed timber deck, shore (252,-20) -> islet rim,
    // as wide as the drawn deck (±2.0 m, round-7), heights from hucBridgeYs
    // (0.06 lapping the promenade -> 0.9 at the rim, shallow arch on top).
    if (x > 78 && x < 256 && z > -34 && z < -14) {
      // steps deck(0.9) -> islet grass(0.63) over hucST, a smooth ramp (< 0.35
      // step limit). Checked FIRST: the drawn steps sit within 2.0 m of the
      // bridge end, so the deck loop (bt clamps to 1 there) would float 0.13 m
      // over them. At the mouth st=0 -> 0.9, continuous with the deck.
      const sdx = hucSX - hucEX, sdz = hucSZ - hucEZ, sl2 = sdx * sdx + sdz * sdz;
      let st = ((x - hucEX) * sdx + (z - hucEZ) * sdz) / sl2;
      st = clamp(st, 0, 1);
      const qxx = x - (hucEX + sdx * st), qzz = z - (hucEZ + sdz * st);
      if (qxx * qxx + qzz * qzz <= 4.0) return 0.9 - 0.27 * st;
      let best = 4.0, bt = -1;                         // 2.0²
      for (let i = 0; i < hucBN; i++) {
        const a = hucBridgePts[i], b = hucBridgePts[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const L2 = dx * dx + dz * dz;
        let t = L2 > 0 ? ((x - a[0]) * dx + (z - a[1]) * dz) / L2 : 0;
        t = clamp(t, 0, 1);
        const qx = x - (a[0] + dx * t), qz = z - (a[1] + dz * t);
        const d2 = qx * qx + qz * qz;
        if (d2 < best) { best = d2; bt = (i + t) / hucBN; }
      }
      if (bt >= 0) {
        const fi = bt * hucBN, i0 = Math.min(hucBN - 1, Math.floor(fi));
        return lerp(hucBridgeYs[i0], hucBridgeYs[i0 + 1], fi - i0);
      }
    }
    // Trấn Quốc: stone platform (top 1.4, inner terrace 1.85) and the steps up to it
    const qx0 = x - L.tranQuoc.x, qz0 = z - L.tranQuoc.z;
    if (qx0 > -13 && qx0 < 24 && qz0 > -13 && qz0 < 20) {
      const m = Math.max(Math.abs(qx0), Math.abs(qz0));
      if (m <= 10) return 1.85;
      if (m <= 12) return 1.4;
      const ux = (-226 - L.tranQuoc.x) / TQ_LEG, uz = (-415.5 - L.tranQuoc.z) / TQ_LEG;
      const al = qx0 * ux + qz0 * uz;
      // al <= TQ_RAMP1: past the ramp foot the corridor leaves the ramp — fall
      // through to the causeway branch (0.05) instead of returning a dead 0.
      if (Math.abs(qx0 * uz - qz0 * ux) <= 6.5 && al >= TQ_RAMP0 && al <= TQ_RAMP1) return 1.4 * clamp((TQ_RAMP1 - al) / (TQ_RAMP1 - TQ_RAMP0), 0, 1);
    }
    // Trấn Quốc causeway: brick deck at 0.05 (the old 26 m slab had no groundY
    // branch at all -> a 5 cm sink; VIEC forbids sinking). Platform/steps above
    // return first, so this only catches the deck itself.
    if (x > -252 && x < -201 && z > -433 && z < -399 && distToPolyline(x, z, tqCausePts) <= 4.5) return 0.05;
    // islets: grass 0.63 inside the stone rim (was 0 -> sunk 0.63 m on the islets);
    // rim band returns 0.5 (top of the stone base). Turtle island has the mound.
    for (let k = 0; k < 2; k++) {
      const ix = k ? L.turtle.x : L.islet.x, iz = k ? L.turtle.z : L.islet.z;
      const ir = (k ? L.turtle.r : L.islet.r) + 2;
      const ddx = x - ix, ddz = z - iz, dd = ddx * ddx + ddz * ddz;
      if (dd > ir * ir) continue;
      const R = ir - 2;
      if (dd > (R - 1) * (R - 1)) return 0.5;           // rim band
      if (k === 1) {
        const r = Math.sqrt(dd);
        if (r <= 9.5) return 2.43;                       // turtle mound top
        if (r <= 15.5) return 0.63 + 1.8 * (15.5 - r) / 6;
      }
      return ISLE_Y;
    }
    return 0;
  }

  // islet exclusion radii (stone base rim = ir+2, see rimsAndProms)
  const ISLET_EXCL = [[L.islet.x, L.islet.z, L.islet.r + 2],
                      [L.turtle.x, L.turtle.z, L.turtle.r + 2]];

  // Is (x,z) over water? Optional y: above y=4 inside the Long Bien deck
  // corridor counts as "on the bridge" (the player's flat-y vehicle physics
  // can't reach the deck, but this keeps the rule honest for teleports).
  function waterAt(x, z, y) {
    if (y !== undefined && y > 4 && Math.abs(z - L.longBien.z) <= 9.5 &&
        x >= 895 && x <= 1425) return false;
    // Red River: band |x - riverX(z)| < RIVER_HW, z -1240..1240
    if (z >= -1240 && z <= 1240 && Math.abs(x - riverX(z)) < RIVER_HW) return true;
    // Hoan Kiem lake ellipse minus islets minus Thê Húc bridge/causeway
    const lx = (x - L.lake.x) / L.lake.rx, lz = (z - L.lake.z) / L.lake.rz;
    if (lx * lx + lz * lz < 1) {
      for (const [ix, iz, ir] of ISLET_EXCL) {
        const dx = x - ix, dz = z - iz;
        if (dx * dx + dz * dz < ir * ir) return false;
      }
      // exemption hugs the deck (half-width 2.0, round-7): a wider band would
      // mark the strip beside the railing as land with groundY 0, and stall/prop
      // placement then drops meshes there (extra draw calls)
      if (distToPolyline(x, z, hucBridgePts) <= 2.1) return false;
      // stone jetty deck (x=-44, z 178..206.5, 3.2 m wide, top y 1.275; built
      // in rimsAndProms above) plus its root at the shore rim (z from 174):
      // the lakeside crowd (33_crowd.js, z 176.5..190.5) stands on it
      if (Math.abs(x + 44) <= 1.6 && z >= 174 && z <= 206.5) return false;
      return true;
    }
    // West Lake ellipse minus Tran Quoc causeway + pagoda platform
    const tx = (x - L.tayLake.x) / L.tayLake.rx, tz = (z - L.tayLake.z) / L.tayLake.rz;
    if (tx * tx + tz * tz < 1) {
      if (distToPolyline(x, z, tqCausePts) <= 7) return false;
      if (Math.abs(x - L.tranQuoc.x) <= 12 && Math.abs(z - L.tranQuoc.z) <= 12) return false;
      return true;
    }
    return false;
  }

  // Nearest non-water point to (x,z) — used by the player safety net.
  // Ellipse: walk outward along the gradient of the ellipse quadratic form
  // (f increases monotonically along it, so an exit is guaranteed), then push
  // 3 m further so the respawn point clears the rim collider boxes (~0.8 m
  // past the waterline). River: straight to the nearer bank at RIVER_HW+6
  // (clears the bank colliders at ±112±1 even for the 1.45 m bus radius).
  function shoreNear(x, z) {
    if (!waterAt(x, z)) return { x, z };
    if (z >= -1240 && z <= 1240 && Math.abs(x - riverX(z)) < RIVER_HW) {
      const side = x >= riverX(z) ? 1 : -1;
      return { x: riverX(z) + side * (RIVER_HW + 6), z };
    }
    let cx2 = L.lake.x, cz2 = L.lake.z, rx2 = L.lake.rx, rz2 = L.lake.rz;
    const lx = (x - cx2) / rx2, lz = (z - cz2) / rz2;
    if (lx * lx + lz * lz >= 1) {           // must be West Lake then
      cx2 = L.tayLake.x; cz2 = L.tayLake.z;
      rx2 = L.tayLake.rx; rz2 = L.tayLake.rz;
    }
    let px = x, pz = z;
    for (let i = 0; i < 500; i++) {
      let gx = (px - cx2) / (rx2 * rx2), gz = (pz - cz2) / (rz2 * rz2);
      let gl = Math.hypot(gx, gz);
      if (gl < 1e-9) { gx = 1; gz = 0; gl = 1; }   // dead-centre: head east
      px += (gx / gl) * 1.5; pz += (gz / gl) * 1.5;
      if (!waterAt(px, pz)) break;
    }
    let gx = (px - cx2) / (rx2 * rx2), gz = (pz - cz2) / (rz2 * rz2);
    let gl = Math.hypot(gx, gz);
    if (gl < 1e-9) { gx = 1; gz = 0; gl = 1; }
    px += (gx / gl) * 3; pz += (gz / gl) * 3;
    if (waterAt(px, pz)) return { x, z };   // should not happen; keep old spot
    return { x: px, z: pz };
  }

  // -- (1) shore colliders --------------------------------------------------
  // Dense waterline rings: n=144 chord segments (vs the 72-segment visual rim
  // wall), boxes = chord AABB ±0.8 m so consecutive segments overlap and the
  // ring is sealed; they straddle the waterline so a rider is stopped right at
  // the edge. Crossing gap = corridor-distance culling: skip a segment only if
  // its CENTRE is within D of the crossing polyline (the old angular gapW
  // skipped whole 2.5° chunks ≈ 45 m wide for a 4.2 m corridor — a real hole).
  // Wing boxes below seal the corridor flanks. Verified by a geometry
  // check script: every waterline sample (0.1° steps) is
  // covered by ring/wing/strip or inside the crossing corridor, and the
  // corridor centerline is free of every box.
  function shoreRing(cx, cz, rx, rz, n, crossPts, D) {
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * TAU, a1 = ((k + 1) / n) * TAU, am = (a0 + a1) / 2;
      const mx = cx + Math.cos(am) * rx, mz = cz + Math.sin(am) * rz;
      const open = distToPolyline(mx, mz, crossPts) < D;
      // code125 VIEC loi22: the 1.5 m collider ring was invisible — riders hit a
      // wall in mid-air at the waterline (-246,41). Draw a low stone kerb
      // (kè đá) exactly on the collider line so the boundary reads visually;
      // same corridor gap as the colliders, merged into flat = zero extra calls.
      if (!open) {
        const ax = cx + Math.cos(a0) * rx, az = cz + Math.sin(a0) * rz;
        const bx = cx + Math.cos(a1) * rx, bz = cz + Math.sin(a1) * rz;
        const len = Math.hypot(bx - ax, bz - az) + 0.3;
        flat.push(T.box(len, 0.55, 0.45, (ax + bx) / 2, 0.28, (az + bz) / 2, 0x7a7466,
          Math.atan2(-(bz - az), bx - ax)));
      }
      // a 13 m slanted chord makes a box that reaches 5 m up the bank, a wall
      // nobody can see: cut every chord into short pieces that hug the waterline
      // q49: 6 sub-pieces made 1.7 m chords; an axis-aligned box around a 45°
      // chord reaches ~chord/2+pad ≈ 1.65 m inland of the drawn waterline (the
      // invisible wall at 161,-163). 18 pieces => 0.57 m chords => ~0.56 m lip,
      // rim-scale, and consecutive boxes still overlap (seal kept).
      for (let q = 0; q < 18; q++) {
        const b0 = a0 + (a1 - a0) * q / 18, b1 = a0 + (a1 - a0) * (q + 1) / 18;
        const ax = cx + Math.cos(b0) * rx, az = cz + Math.sin(b0) * rz, bx = cx + Math.cos(b1) * rx, bz = cz + Math.sin(b1) * rz;
        if (open && distToPolyline((ax + bx) / 2, (az + bz) / 2, crossPts) < D - 2) continue;   // the bridge itself
        // q49: ±0.8 m of padding stood an invisible 1.5 m wall ~2 m inland of the
        // visible waterline (crash points 161,-163 / 162,-163). 0.2 m still seals
        // the ring (consecutive chord AABBs overlap at shared endpoints) and hugs
        // the drawn water; the rest is the visible 6 cm rim (rimWall).
        waterCol(Math.min(ax, bx) - 0.2, Math.min(az, bz) - 0.2, Math.max(ax, bx) + 0.2, Math.max(az, bz) + 0.2, 1.5);
      }
    }
  }
  shoreRing(L.lake.x, L.lake.z, L.lake.rx, L.lake.rz, 144, hucBridgePts, 8.0);
  shoreRing(L.tayLake.x, L.tayLake.z, L.tayLake.rx, L.tayLake.rz, 144, tqCausePts, 12.0);
  // Wing walls sealing the corridor flanks (overlap the kept ring boxes and
  // the railing collider line by ≥0.1 m, stay clear of the walkable deck).
  // Lake: the bridge crosses the E waterline at z≈-20.2, deck edge ±2.4;
  // these two boxes close the N and S flanks of the ring opening.
  waterCol(246.16, -27.78, 249.57, -22.62, 1.5);
  waterCol(247.36, -17.65, 250.83, -8.74, 1.5);
  // Tay: Tran Quoc causeway crosses the NE waterline at ≈(-238.6,-422.9);
  // one wing closes the flank between the kept ring boxes and the strips.
  waterCol(-235.94, -432.03, -231.73, -429.1, 1.5);
  // Red River banks extended to z ±1240 (seals the ±1200..1220 end gaps of the
  // existing bank-wall colliders). Same line ±(RIVER_HW+2); overlaps harmless.
  const STEPZ = [[-120, -1], [-260, -1], [180, 1]];   // keep in sync with the #7 bank steps
  for (const side of [-1, 1]) {
    // 4 m pieces: a 40-50 m box on a slanted bank stood up to 12 m inland, unseen
    for (let z = -1240; z < 1240; z += 4) {
      if (STEPZ.some(([sz, ss]) => ss === side && Math.abs(z + 2 - sz) < 5)) continue;  // stair gap
      const x0 = riverX(z) + side * (RIVER_HW + 2), x1 = riverX(z + 4) + side * (RIVER_HW + 2);
      waterCol(Math.min(x0, x1) - 1, z - 0.5, Math.max(x0, x1) + 1, z + 4.5, 1.2);
      // code125 VIEC loi22: same fix as the lakes — a low stone kerb on the
      // (invisible) collider line at ±(HW+2), stair gaps included above.
      // code145: one 40 m box per 10 colliders (curvature ~2 km, chord error
      // ~0.1 m) — 124 boxes instead of 1234, −13k tris in flatVC, looks same.
      if (((z + 1240) % 40) === 0) {
        const zs = z, ze = z + 40;
        if (!STEPZ.some(([sz, ss]) => ss === side && Math.abs(zs + 20 - sz) < 24)) {
          const y0 = riverX(zs) + side * (RIVER_HW + 2), y1 = riverX(ze) + side * (RIVER_HW + 2);
          flat.push(T.box(Math.hypot(y1 - y0, 40) + 0.4, 0.55, 0.45, (y0 + y1) / 2, 0.24, zs + 20,
            0x7a7466, Math.atan2(-40, y1 - y0)));
        }
      }
    }
  }

  // merged static surfaces LAST — road ribbons/plates above pushed into flat/flatDS meanwhile
  meshOf(flat, false, 'flatVC');
  meshOf(flatDS, true, 'flatDSVC');
  // code117: procedural Turtle Tower as its own layer so an addon can retire it
  meshOf(thapG, false, 'thap_cu');
  // task-5: sampan fallback boxes on their own mesh so addons/citymuon.js can
  // hide them once the wooden-boat GLB instances are up (kept visible on load
  // fail, so a missing file or offline fetch leaves the old boats in place)
  if (boatFB.length) {
    meshOf(boatFB, true, 'boatFB');
    pois.boatSpots = boatSpots;
  }
  // textured asphalt + tiled sidewalk ribbons (UV-preserving merge)
  // wet look (driven by nightU.wet from addons/gfx.js): darker surface, glossy
  // puddles from world-space noise, rain ripples. k = puddle threshold (higher =
  // fewer, smaller puddles); gloss = extra wet gloss for materials main.js does
  // not already make glossy. Distinct cache keys: the two variants differ in code.
  function wetShader(mat, key, k, gloss) {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWet = nightU.wet; sh.uniforms.uRTime = nightU.time;
      sh.uniforms.uWinN = nightU.winNight;   // my1: night key for warm puddle light
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRdW;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRdW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uWet; uniform float uRTime; uniform float uWinN; varying vec3 vRdW;
          #define uN min(uWinN, 1.0)   // my1: gfx may push winNight past 1 in rain; mix() must not extrapolate
          float rdH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float rdN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(rdH(i), rdH(i + vec2(1, 0)), f.x), mix(rdH(i + vec2(0, 1)), rdH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float rdPud = 0.0;
          if (uWet > 0.01) {
            float n = rdN(vRdW.xz * 0.16) * 0.65 + rdN(vRdW.xz * 0.53 + 7.0) * 0.35;
            rdPud = smoothstep(${k.toFixed(2)}, ${(k + 0.14).toFixed(2)}, n) * smoothstep(0.15, 0.85, uWet);
            diffuseColor.rgb *= 1.0 - 0.32 * uWet - 0.28 * rdPud;
          }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor *= 1.0 - ${gloss.toFixed(2)} * uWet;
          roughnessFactor = mix(roughnessFactor, mix(0.03, 0.14, uN), rdPud);  // my1: night puddles stop mirroring the blue sky`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (rdPud > 0.0) {
            // flat water surface + rain ripples (two scrolling noise layers)
            vec2 rp = vRdW.xz * 2.3;
            float r1 = rdN(rp + vec2(uRTime * 1.7, 0.0)) - rdN(rp + vec2(0.0, uRTime * 1.9) + 3.1);
            float r2 = rdN(rp * 1.7 - vec2(uRTime * 1.3, 0.0)) - rdN(rp * 1.7 + vec2(0.0, uRTime * 1.1) + 9.4);
            normal = normalize(mix(normal, nonPerturbedNormal, rdPud) + vec3(r1, r2, 0.0) * 0.06 * uWet);
          }`)
        // tarmac goes lamp-grey instead of taking the blue of the moonlight
        .replace('#include <opaque_fragment>', `
          float rdL = dot(outgoingLight, vec3(0.30, 0.50, 0.20));
          outgoingLight = mix(outgoingLight, rdL * vec3(1.12, 1.02, 0.86), 0.8 * smoothstep(0.0, 0.02, outgoingLight.b - outgoingLight.r));
          #include <opaque_fragment>`);
    };
  }
  wetShader(roadMat, 'wet-road', 0.52, 0.0);   // main.js already glosses roadMat when wet
  wetShader(paveMat, 'wet-pave', 0.60, 0.45);  // sidewalks: wet sheen + fewer, smaller puddles
  meshUV(roadG, roadMat, 'roadAsphalt');   // CC0 asphalt_02 PBR — exported so weather can wet it at night
  meshUV(walkG, paveMat, 'walkPave');      // CC0 brick_pavement_02: ~25cm faded pavers
  const plasMat = new THREE.MeshStandardMaterial({   // Turtle Tower: aged plaster PBR
    color: pPlas.flat, roughness: 0.95, metalness: 0.0,
  });
  // round-4 §3: "tường vàng rêu" — mossy yellow-ochre walls (tint once map lands)
  pPlas.attachTo(plasMat, 0xd8ae62);
  meshUV(plasG, plasMat, 'plaster');

  function update(dt, t, camPos) {                 // animate lake / Tay / river water
    void dt; void camPos;
    TX.waterN.offset.set(t * 0.013, t * 0.021);    // ripple normal drift
    if (lakeWater) lakeWater.material.uniforms.time.value = t;
    for (const w of waters) {
      const pos = w.g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        pos.setY(i, w.amp * Math.sin(w.f1 * x + w.sp1 * t + w.ph)
                       * Math.cos(w.f2 * z + w.sp2 * t));
      }
      pos.needsUpdate = true;
    }
  }

  // slits under 1.8 m between two houses: a bike slides in and can never turn round
  const gapWalls = [];
  for (const a of houses) for (const o of colliders.query((a[0] + a[1]) / 2, (a[2] + a[3]) / 2, Math.max(a[1] - a[0], a[3] - a[2]) / 2 + 2)) {
    if (o.slit || o.miny > 0 || o.maxy < 4 || o.maxx - o.minx < 2 || o.maxz - o.minz < 2) continue;
    const gx = o.minx - a[1], gz = o.minz - a[3];
    const z0 = Math.max(a[2], o.minz), z1 = Math.min(a[3], o.maxz), x0 = Math.max(a[0], o.minx), x1 = Math.min(a[1], o.maxx);
    let it = null;
    if (gx > 0.05 && gx < 1.8 && z1 - z0 > 2) it = colliders.add([a[1], 0, z0], [o.minx, Math.min(a[4], o.maxy), z1]);
    else if (gz > 0.05 && gz < 1.8 && x1 - x0 > 2) it = colliders.add([x0, 0, a[3]], [x1, Math.min(a[4], o.maxy), o.minz]);
    if (!it) continue;
    it.slit = true; slits++;
    it.name = 'tường nhà';   // q49: the gap-wall mesh below is visible — name its collider too
    // the closed gap shows: a garden wall between the two houses, never an invisible one
    if (Math.min(it.maxx - it.minx, it.maxz - it.minz) > 0.25)
      gapWalls.push({ x: (it.minx + it.maxx) / 2, y: 0, z: (it.minz + it.maxz) / 2,
        sx: it.maxx - it.minx + 0.04, sy: 3, sz: it.maxz - it.minz - 0.04, c: shade(0xb7a58c, 0.8 + ((slits * 7) % 10) * 0.03) });
  }
  for (const m of [].concat(mkInst('gapWall', T.unitBox, T.vmat, gapWalls) || [])) group.add(m);

  return { group, colliders, slits, roads, pois, offRoad, riverX, riverHW: RIVER_HW, lightsPoles, polePts, roadMat, shopMat, oqFaces, roofSpots, nightU, tsLamps,
           waterAt, shoreNear, groundY, update };
}
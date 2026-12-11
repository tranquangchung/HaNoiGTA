// scenery.js — lake and tree scenery: jade Hồ Gươm water, shore trees, Hồ Tây
// embankment, the Hồ Gươm promenade (lakeside.js) and profile-driven street
// tree rows. Landmark BUILDINGS live in landmarks.js / landmarks2.js.
// Placed from assets/osm data (absolute world coords, metres; origin = Hoan Kiem lake
// centre, x = east, z = south; same projection as tools/osm/build.mjs).
// osm/index.js hooks: buildScenery(), hideSceneryBuilding(b).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/00_const.js';
import { buildLakeside } from './lakeside.js';
import { buildRiverbank } from './riverbank.js';
import { treeLines, districtAt } from './profiles.js';

let T = null; // THREE, assigned in buildScenery

// ---------- palette ----------
const C = {
  stone: 0xa9a294, stoneDark: 0x7d776b, granite: 0xb9b4a8, ochre: 0xc9a25e, gateY: 0xb5924f,
  brickRed: 0x9e4a34, lacquer: 0x9e2b1f, lacquerDk: 0x6e1d14, wood: 0x6b4a2f, woodDk: 0x4a3320,
  tileGray: 0x5d6166, tileBrown: 0x8a5a3a, gold: 0xd9a441, cream: 0xd8cdb4, plaster: 0xcfc6b0,
  dark: 0x2a2f36, steel: 0x8a4a2e, steelDk: 0x3a3f45, roofGreen: 0x4a6b52,
  leafA: 0x6f9c4c, leafB: 0x5c8a42, leafC: 0x86aa58, willow: 0x93b85c, flamboyant: 0xa98fc0,
  // R09 street-tree species tints: hoa sữa (dense yellow-green, cream blossom accent),
  // bằng lăng (crape-myrtle purples)
  su: 0x7fa356, suCream: 0xe9e6cf, lager: 0xb08cc6, lagerDk: 0x9668b4,
  trunk: 0x6b4a2f, water: 0x3f5f3c, walk: 0xb8ad98, rail: 0x8f8c82,
};

// ---------- vertex-coloured bucket -> one merged mesh ----------
const _rgb = {};
function rgb(hex) {
  return _rgb[hex] || (_rgb[hex] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)));
}
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index, c = rgb(hex);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c[0], c[1], c[2]);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    return this;
  }
  get empty() { return !this.v; }
  mesh(mat, noCast) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat);
    m.userData.noCast = !!noCast;
    return m;
  }
}

// wall segment from a to b (axis-aligned boxes; slight corner overlap is fine)
function wallSeg(b, ax, az, bxp, bzp, y, h, th, hex) {
  const dx = bxp - ax, dz = bzp - az, L = Math.hypot(dx, dz);
  if (L < 0.05) return;
  const g = new T.BoxGeometry(L + th, h, th);
  g.rotateY(Math.atan2(-dz, dx));
  g.translate((ax + bxp) / 2, y + h / 2, (az + bzp) / 2);
  b.add(g, hex); g.dispose();
}
function ringWall(b, ring, y, h, th, hex, close = true) {
  const n = ring.length;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    wallSeg(b, p[0], p[1], q[0], q[1], y, h, th, hex);
  }
}
// offset a polygon ring outward (away from its centroid)
function offsetRing(ring, dist) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  return ring.map((p) => {
    const dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / L) * dist, p[1] + (dz / L) * dist];
  });
}
// ribbon along a polyline (walk path), width w, at height y — quads only
function ribbon(b, pts, w, y, hex, close = false) {
  const n = pts.length;
  const P = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
    const q = close || i > 0 ? a : p, r = close || i < n - 1 ? c : p;
    let dx = r[0] - q[0], dz = r[1] - q[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    P.push([p[0] - dz * (w / 2), p[1] + dx * (w / 2), p[0] + dz * (w / 2), p[1] - dx * (w / 2)]);
  }
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = P[i], c = P[(i + 1) % n];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(
      [a[0], y, a[1], a[2], y, a[3], c[2], y, c[3], c[0], y, c[1]], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(
      [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    b.add(g, hex); g.dispose();
  }
}

// ---------- polygon queries ----------
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
function ringBB(ring) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of ring) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
  }
  return [x0, z0, x1, z1];
}
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(a / 2);
}
function ringCentroid(ring) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  return [cx / ring.length, cz / ring.length];
}
// water ring whose centroid is nearest a given anchor (lakes, not the river)
export function nearestRingTo(nav, ax, az, maxDist, minArea) {
  let best = null, bd = maxDist;
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 8 || ringArea(r) < minArea) continue;
    const [cx, cz] = ringCentroid(r);
    const d = Math.hypot(cx - ax, cz - az);
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}
// ---------- landmark material set ----------
function makeMats(TX) {
  const vc = (o) => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, side: T.DoubleSide }, o));
  return {
    solid: vc({ roughness: 0.88, metalness: 0.02 }),
    gloss: vc({ roughness: 0.34, metalness: 0.55 }),
    water: new T.MeshStandardMaterial({
      color: C.water, roughness: 0.22, metalness: 0,
      normalMap: TX.waterN, normalScale: new T.Vector2(0.18, 0.18),
      envMapIntensity: 0.4, side: T.DoubleSide,
      // sits 4 cm above the city water sheet: without offset the depth
      // buffer fights it and aerial views show moire bands
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
    trunk: new T.MeshStandardMaterial({ color: C.trunk, roughness: 0.95, metalness: 0 }),
    leaf: leafMat(),
  };
}

// ---------- instanced trees (sấu / hoa sữa / bằng lăng / lộc vừng / liễu) ----------
let _treeGeos = null;
function leafMat() {
  const m = new T.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.45, vertexColors: true, side: T.DoubleSide, roughness: 0.9, metalness: 0 });
  // keep the crown normal on both faces of a leaf card (DoubleSide would flip it dark)
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize(vNormal);');
  };
  m.customProgramCacheKey = () => 'osm-leaf';
  return m;
}
// leaf-cluster sprite (alpha-tested), drawn once on a canvas
function leafTex() {
  if (typeof document === 'undefined') return null;
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const x = cv.getContext('2d');
  let h = 7; const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 52, l = 165 + ((rnd() * 90) | 0);
    x.save();
    x.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); x.rotate(rnd() * 6.283);
    x.fillStyle = `rgb(${l},${l},${(l * 0.82) | 0})`;
    x.beginPath(); x.ellipse(0, 0, 9, 4, 0, 0, 6.283); x.fill();
    x.restore();
  }
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
// Crown of n leaf cards filling ellipsoids [x,y,z, rx,ry,rz]. Normals point out of
// the crown (soft round shading, no facets) and the underside/inside is shaded dark.
function crown(blobs, n, size) {
  const pos = [], nrm = [], uv = [], col = [];
  let h = 99; const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  const U = new T.Vector3(), V = new T.Vector3(), N = new T.Vector3(), o = new T.Vector3();
  for (const [bx, by, bz, rx, ry, rz, k = 1] of blobs) for (let i = 0; i < n * k; i++) {
    const cy = 1 - 1.75 * rnd(), a = rnd() * 6.283, sr = Math.sqrt(Math.max(0, 1 - cy * cy)), d = 0.6 + 0.4 * rnd();
    N.set(Math.cos(a) * sr, cy, Math.sin(a) * sr);
    o.set(bx + N.x * rx * d, by + N.y * ry * d, bz + N.z * rz * d);
    U.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    V.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(U).normalize();
    const s = size * (0.75 + rnd() * 0.5), L = (0.42 + 0.33 * (cy + 1) / 2) * (0.6 + 0.5 * d) * (0.85 + rnd() * 0.3);
    N.y += 0.35; N.normalize();
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [o.x + (U.x * u + V.x * v) * s, o.y + (U.y * u + V.y * v) * s, o.z + (U.z * u + V.z * v) * s, (u + 1) / 2, (v + 1) / 2]);
    for (const t of [0, 1, 2, 0, 2, 3]) {
      pos.push(c[t][0], c[t][1], c[t][2]); uv.push(c[t][3], c[t][4]);
      nrm.push(N.x, N.y, N.z); col.push(L, L, L);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}
function limb(x0, y0, z0, x1, y1, z1, r0, r1, seg = 6) {
  const a = new T.Vector3(x0, y0, z0), d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0);
  const g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  a.addScaledVector(d, 0.5);
  return g.translate(a.x, a.y, a.z);
}
function treeGeos() {
  if (_treeGeos) return _treeGeos;
  // sấu / xà cừ: tall bare trunk forking into a round, dense crown
  const trunk = mergeGeometries([
    limb(0, 0, 0, 0.1, 3.4, 0, 0.3, 0.2), limb(0.1, 3.3, 0, 1.3, 5.2, 0.5, 0.15, 0.07),
    limb(0.1, 3.3, 0, -1.1, 5.4, -0.6, 0.15, 0.07), limb(0.1, 3.3, 0, 0.1, 5.8, 0.2, 0.15, 0.07),
  ]);
  const can = crown([[0, 5.6, 0, 2.3, 1.7, 2.3, 1], [1.5, 4.8, 0.8, 1.5, 1.1, 1.5, 0.5], [-1.4, 5.0, -0.9, 1.6, 1.2, 1.6, 0.5]], 26, 0.85);
  // liễu: crown with curtains hanging to the water
  const wTrunk = limb(0, 0, 0, 0.5, 4.2, 0, 0.4, 0.2);
  const curtain = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, r = 1.7 + (i % 3) * 0.3;
    curtain.push([Math.cos(a) * r, 3.1 + (i % 2) * 0.5, Math.sin(a) * r, 0.35, 1.8, 0.35, 0.28]);
  }
  const wCan = crown([[0.3, 5.2, 0, 2.1, 1.2, 2.1, 1], ...curtain], 24, 0.75);
  // đa (banyan): flared trunk + broad flat spreading crown
  const banTrunk = mergeGeometries([
    limb(0, 0, 0, 0, 1.3, 0, 1.4, 0.75), limb(0, 1.2, 0, 0, 4.6, 0, 0.75, 0.4),
    limb(0, 3.4, 0, 2.4, 5.2, 0.9, 0.3, 0.14), limb(0, 3.4, 0, -2.2, 5.4, -1, 0.3, 0.14),
  ]);
  const banCan = crown([[0, 6.4, 0, 3.6, 1.6, 3.6, 1.3], [2.4, 5.4, 0.9, 2, 1.2, 2, 0.5], [-2.2, 5.6, -1, 2.1, 1.3, 2.1, 0.5]], 30, 1.0);
  // hoa sữa (R09): straighter tall trunk, narrow dense conic crown set high
  const suTrunk = mergeGeometries([
    limb(0, 0, 0, 0.08, 4.8, 0, 0.26, 0.14), limb(0.05, 3.6, 0, 0.9, 5.0, 0.4, 0.12, 0.06),
    limb(0.05, 3.8, 0, -0.8, 5.2, -0.4, 0.12, 0.06),
  ]);
  const suCan = crown([[0, 6.6, 0, 1.7, 2.4, 1.7, 1], [0.7, 5.4, 0.5, 1.1, 1.4, 1.1, 0.5], [-0.7, 5.6, -0.5, 1.1, 1.4, 1.1, 0.5]], 24, 0.65);
  // far versions: a handful of bigger leaf cards on a three-sided trunk
  const far = {
    trunk: limb(0, 0, 0, 0.1, 4.6, 0, 0.28, 0.14, 3), can: crown([[0, 5.3, 0, 2.5, 1.7, 2.5, 1]], 14, 1.7),
    wTrunk: limb(0, 0, 0, 0.4, 4.2, 0, 0.36, 0.2, 3), wCan: crown([[0.2, 4.2, 0, 2, 2.2, 2, 1]], 14, 1.5),
    banTrunk: limb(0, 0, 0, 0, 4.8, 0, 0.9, 0.4, 3), banCan: crown([[0, 6, 0, 3.6, 1.8, 3.6, 1]], 18, 2.1),
    suTrunk: limb(0, 0, 0, 0.06, 5.0, 0, 0.24, 0.12, 3), suCan: crown([[0, 6.2, 0, 1.8, 2.4, 1.8, 1]], 14, 1.4),
  };
  _treeGeos = { trunk, can, wTrunk, wCan, banTrunk, banCan, suTrunk, suCan, far };
  return _treeGeos;
}

class Trees {
  constructor(rng) { this.rng = rng; this.big = []; this.wil = []; this.ban = []; this.su = []; }
  addBig(x, z, s, hex) {
    this.big.push({ x, z, s: s * (0.85 + this.rng() * 0.35), r: this.rng() * 6.28, hex });
  }
  addWil(x, z, s) {
    this.wil.push({
      x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28,
      hex: this.rng() < 0.7 ? C.willow : C.leafC,
    });
  }
  addBan(x, z, s, hex) {
    this.ban.push({ x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28, hex });
  }
  addSu(x, z, s, hex) {
    this.su.push({ x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28, hex });
  }
  // place along a polyline both sides at perpendicular offset `off`, every `step` m
  row(pts, off, step, fn) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 1) continue;
      const ux = dx / L, uz = dz / L;
      for (let s = (this.rng() * step) % step; s < L; s += step) {
        const x = a[0] + ux * s, z = a[1] + uz * s;
        fn(x - uz * off, z + ux * off);
        fn(x + uz * off, z - ux * off);
      }
    }
  }
  build(mats) {
    const G = treeGeos();
    const g = new T.Group(); g.name = 'lm-trees';
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    const pv = new T.Vector3(), sv = new T.Vector3(), col = new T.Color();
    // one LOD per CELL of city: full trees near, cheap ones far, none past the fog
    const CELL = 160, cells = new Map();
    for (const kind of ['big', 'wil', 'ban', 'su']) for (const t of this[kind]) {
      const i = Math.floor(t.x / CELL), j = Math.floor(t.z / CELL), k = i + ',' + j;
      let c = cells.get(k);
      if (!c) cells.set(k, (c = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, big: [], wil: [], ban: [], su: [] }));
      c[kind].push(t);
    }
    const mk = (par, c, geo, mat, list, useCol) => {
      if (!list.length) return;
      const im = new T.InstancedMesh(geo, mat, list.length);
      list.forEach((t, i) => {
        q.setFromAxisAngle(up, t.r);
        pv.set(t.x - c.x, 0, t.z - c.z); sv.set(t.s, t.s, t.s);
        m4.compose(pv, q, sv);
        im.setMatrixAt(i, m4);
        if (useCol) im.setColorAt(i, col.setHex(t.hex));
      });
      im.userData.noCast = true; // foliage stays out of the shadow pass
      im.computeBoundingSphere(); // cull by the cell, not by the single-tree sphere
      par.add(im);
    };
    for (const c of cells.values()) {
      const lod = new T.LOD();
      lod.position.set(c.x, 0, c.z);
      for (const [dist, H] of [[0, G], [150, G.far]]) {
        const lv = new T.Group();
        mk(lv, c, H.trunk, mats.trunk, c.big, false); mk(lv, c, H.can, mats.leaf, c.big, true);
        mk(lv, c, H.wTrunk, mats.trunk, c.wil, false); mk(lv, c, H.wCan, mats.leaf, c.wil, true);
        mk(lv, c, H.banTrunk, mats.trunk, c.ban, false); mk(lv, c, H.banCan, mats.leaf, c.ban, true);
        mk(lv, c, H.suTrunk, mats.trunk, c.su, false); mk(lv, c, H.suCan, mats.leaf, c.su, true);
        lod.addLevel(lv, dist);
      }
      lod.addLevel(new T.Group(), 1000);
      g.add(lod);
    }
    return g;
  }
}

// ancient-tree shore ring: willows + lộc vừng at the water, đa/banyan behind the path
function shoreTrees(trees, ring, rng, opt = {}) {
  const [cx, cz] = ringCentroid(ring);
  const n = ring.length;
  const seg = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    seg.push(L); total += L;
  }
  const step = opt.step || 13, bigStep = opt.bigStep || 20;
  const offW = opt.offW || 9, offB = opt.offB || 15;
  const sc = opt.scale || 1;
  const leafMix = [C.leafA, C.leafB, C.leafC, C.leafA];
  let bigNext = 0;
  for (let s = 6; s < total; s += step) {
    let acc = 0, i = 0;
    while (i < n - 1 && acc + seg[i] < s) { acc += seg[i]; i++; }
    const p = ring[i], q = ring[(i + 1) % n], t = seg[i] ? (s - acc) / seg[i] : 0;
    const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
    let ox = x - cx, oz = z - cz;
    const ol = Math.hypot(ox, oz) || 1;
    ox /= ol; oz /= ol;
    const wx = x + ox * offW + (rng() - 0.5) * 2, wz = z + oz * offW + (rng() - 0.5) * 2;
    if (!pip(wx, wz, ring)) trees.addWil(wx, wz, (1.0 + rng() * 0.2) * sc);
    if (s >= bigNext) {
      bigNext = s + bigStep + rng() * 9;
      const bxp = x + ox * offB + (rng() - 0.5) * 3, bzp = z + oz * offB + (rng() - 0.5) * 3;
      if (!pip(bxp, bzp, ring)) {
        const sB = (1.5 + rng() * 0.45) * sc;
        if (rng() < 0.42) trees.addBan(bxp, bzp, sB, rng() < 0.5 ? C.leafB : C.leafA);
        else trees.addBig(bxp, bzp, sB, leafMix[(rng() * 4) | 0]);
      }
    }
  }
}

// tree rows (sấu, bằng lăng, phượng) along every street whose profile says it is
// tree-lined (street_profiles/*.js street.trees), on real OSM polylines
// R09 — trees by street, species per district: sấu (Dracontomelon, green) on the
// old boulevards and OQ, hoa sữa (dense conic crowns, cream-blossom accent) on
// French-quarter kerbs, bằng lăng (crape myrtle, purple) on outer-district rows.
// One species per street (kerb planting is single-species in reality); every
// 11th tree gets an accent tint. Sparse-tree profiles (0.35 <= t < 0.5) get
// wider steps instead of being dropped.
function streetTrees(trees, rng) {
  const leafMix = [C.leafA, C.leafB, C.leafC];
  let k = 0, j = 0;
  for (const { pts, width, trees: t } of treeLines(0.35)) {
    const mid = pts[pts.length >> 1];
    const d = districtAt(mid[0], mid[1]);
    const big = t >= 0.85;                          // the old sấu boulevards: taller and closer
    const sparse = t < 0.5;
    const sp = d === 'french' ? (k % 3 === 1 ? 'bang' : 'su')
      : d === 'oq' ? (k % 5 === 3 ? 'su' : 'sau')
        : (k % 4 === 3 ? 'sau' : 'bang');
    const step = (big ? 10 : 13) * (sparse ? 1.5 : 1);
    const sc = sp === 'su' ? 1.15 : sp === 'bang' ? 1.45 : big ? 1.7 : 1.3;
    trees.row(pts, width / 2 + 1.5, step, (x, z) => {
      const accent = (j++ % 11) === 5;
      if (sp === 'su') trees.addSu(x, z, sc + rng() * 0.3, accent ? C.suCream : C.su);
      else if (sp === 'bang') trees.addBig(x, z, sc + rng() * 0.3, accent ? C.lagerDk : C.lager);
      else trees.addBig(x, z, sc + rng() * 0.35, accent ? C.flamboyant : leafMix[(rng() * 3) | 0]);
    });
    k++;
  }
}

// ---------- Hồ Tây shore: kè embankment + lakeside road ----------
function westRing(nav) {
  let best = null, ba = 0;
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 8) continue;
    const a = ringArea(r);
    if (a < 200000 || a <= ba) continue;
    const bb = ringBB(r);
    if (bb[2] - bb[0] > 6000 || bb[3] - bb[1] > 6000) continue; // rivers are long thin polygons, not Ho Tay
    const [cx, cz] = ringCentroid(r);
    if (cx > -1200 || cz > -1000) continue; // only water far to the west
    ba = a; best = r;
  }
  return best;
}
function westShore(S, trees, nav, rng) {
  const ring = westRing(nav);
  if (!ring) return;
  ringWall(S, offsetRing(ring, 2.0), 0, 1.0, 0.8, C.stoneDark, true); // kè stone embankment
  ringWall(S, offsetRing(ring, 2.6), 1.0, 0.35, 1.5, C.stone, true);  // coping course
  ribbon(S, offsetRing(ring, 10.2), 2.4, 0.06, C.walk, true);         // inner sidewalk
  ribbon(S, offsetRing(ring, 15), 9, 0.045, 0x54575c, true);          // đường ven hồ
  ribbon(S, offsetRing(ring, 20.4), 2.4, 0.06, C.walk, true);         // outer sidewalk
  shoreTrees(trees, ring, rng, { step: 11, bigStep: 16, offW: 6.5, offB: 25, scale: 1.05 });
}

// ---------- Hồ Gươm cluster ----------
function lakeCluster(S, trees, nav, rng) {
  // same anchor-based pick as the shore trees: the walk must hug Hoan Kiem,
  // a bbox test grabs the Red River polygon instead
  const ring = nearestRingTo(nav, -12, -206, 700, 30000);
  if (!ring) return;
  // shore path, fence, benches, lamps, people: lakeside.js
  // Tháp Rùa, Ngọc Sơn, Thê Húc, Tháp Bút: landmarks.js (real footprints)
}



// ---------- jade water over every big water body (lake, Red River, west lake) ----------
function jadeOverlay(mats, TX, nav) {
  const b = nav.bounds || null;
  const cx = (x) => (b ? Math.min(b.x1, Math.max(b.x0, x)) : x);
  const cz = (z) => (b ? Math.min(b.z1, Math.max(b.z0, z)) : z);
  const shapes = [];
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 4 || ringArea(r) < 30000 || w.kind === 'river') continue; // river stays silt-brown
    shapes.push(new T.Shape(r.map((p) => new T.Vector2(cx(p[0]), -cz(p[1])))));
  }
  if (!shapes.length) return null;
  const g = new T.ShapeGeometry(shapes);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
  const mesh = new T.Mesh(g, mats.water);
  mesh.position.y = 0.06;
  mesh.renderOrder = 1;
  mesh.userData.noCast = true;
  mesh.onBeforeRender = () => {
    const t = performance.now();
    TX.waterN.offset.set((t * 0.000013) % 1, (t * 0.000009) % 1);
  };
  return mesh;
}

// ---------- hide OSM boxes that landmarks replace (bbox centre in rect) ----------
const HIDE_RECTS = [
  [-1786, -876, -1770, -860], // Ba Dinh flagpole plinth (OSM maps it as a building)
  [16, -232, 48, -202],       // cầu Thê Húc box (landmarks.js draws the bridge)
];
export function hideSceneryBuilding(b) {
  const r = b && b.ring;
  if (!r || !r.length) return false;
  let px = 0, pz = 0;
  for (const p of r) { px += p[0]; pz += p[1]; }
  px /= r.length; pz /= r.length;
  for (const h of HIDE_RECTS) {
    if (px >= h[0] && px <= h[2] && pz >= h[1] && pz <= h[3]) return true;
  }
  return false;
}

// ---------- entry ----------
export function buildScenery({ THREE, TX, nav, colliders }) {
  T = THREE;
  const rng = mulberry32(99);
  const S = new Bkt(); // matte solids
  const G = new Bkt(); // steel / gloss
  const mats = makeMats(TX);
  const trees = new Trees(rng);
  const out = new T.Group();
  out.name = 'osm-landmarks';

  lakeCluster(S, trees, nav, rng);
  // Long Biên, Nhà thờ Lớn, Nhà hát Lớn, Đồng Xuân, Lăng, Cột cờ, Trấn Quốc,
  // Ô Quan Chưởng: modelled on their real OSM footprints in landmarks.js
  // anchor = The Huc bridge / Ngoc Son island: the lake ring must hug them,
  // a bbox test alone grabs the Red River polygon instead
  const lake = nearestRingTo(nav, -12, -206, 700, 30000);
  if (lake) shoreTrees(trees, lake, rng, { step: 12, bigStep: 17, offW: 8, offB: 16, scale: 1.15 });
  if (lake) out.add(buildLakeside(T, lake).group);
  westShore(S, trees, nav, rng);
  buildRiverbank(T, S, trees, nav, rng); // R05: sông Hồng kè + walk + Bãi Giữa scrub
  streetTrees(trees, rng);

  const overlay = jadeOverlay(mats, TX, nav);
  if (overlay) out.add(overlay);
  const sm = S.mesh(mats.solid);
  if (sm) out.add(sm);
  const gm = G.mesh(mats.gloss);
  if (gm) out.add(gm);
  out.add(trees.build(mats));

  return out;
}
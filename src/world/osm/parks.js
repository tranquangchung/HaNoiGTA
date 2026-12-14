// parks.js — Z12 park furniture for OSM green areas (parks, gardens, forests).
//
// The base tile renderer draws each `green` feature as a FLAT coloured polygon
// only (index.js buildTileMeshes: pushRing(greenA, g.ring, ...)); parks had no
// paths, benches or trees inside them. This module adds the missing furniture
// per park/garden/forest ring: an inset perimeter footpath, scattered shade
// trees (instanced trunk + per-instance-tinted canopy) and stone benches along
// the path. Everything is instanced or merged, so a park-bearing tile costs at
// most ~4 draw calls (trunk IM + canopy IM + bench IM + 1 merged path mesh);
// tiles with no qualifying green add nothing. Geometry is module-cached and the
// instanced meshes are flagged userData.shared so their geometry survives tile
// unloads (index.js `geos` filter); the path mesh is tile-local (disposed).
// Self-contained: copies the lakeside.js vertex-bucket / instancing helpers.
// API: buildParkFurniture(THREE, data, ctx) -> [meshes]  (data = one tile json).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/00_const.js';
import { onCarriageway } from './trunk_guard.js'; // TR01: trunk-on-carriageway guard

let T = null; // THREE, assigned at the top of buildParkFurniture (before any geo is built)

// ---------- vertex-coloured bucket -> one merged mesh (from lakeside.js) ----------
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
function bx(b, w, h, d, x, y, z, hex, ry = 0) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  b.add(g, hex); g.dispose();
}
function cyl(b, rt, rb, h, seg, x, y, z, hex) {
  const g = new T.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y + h / 2, z);
  b.add(g, hex); g.dispose();
}
// slight per-instance brightness jitter so long runs do not read flat
function shade(hex, f) {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((hex >> 8) & 255) * f));
  const b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
}
// ---------- ring walker: arc-length position + outward normal (from lakeside.js) ----------
function ringWalker(ring) {
  const segs = [];
  let P = 0, cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    segs.push({ ax: a[0], az: a[1], ux: dx / L, uz: dz / L, L, s0: P });
    P += L;
  }
  return {
    P, segs,
    at(s) {
      s = ((s % P) + P) % P;
      let sg = segs[0];
      for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
      const d = s - sg.s0;
      const x = sg.ax + sg.ux * d, z = sg.az + sg.uz * d;
      let nx = -sg.uz, nz = sg.ux;                       // perpendicular
      if (nx * (x - cx) + nz * (z - cz) < 0) { nx = -nx; nz = -nz; } // outward
      return { x, z, nx, nz, tx: sg.ux, tz: sg.uz };
    },
  };
}
// rotate so local +x lies along (ux, uz) — box-length convention
const angX = (ux, uz) => Math.atan2(-uz, ux);
// rotate so local +z faces (dx, dz)
const angZ = (dx, dz) => Math.atan2(dx, dz);
// Bkt -> BufferGeometry without a material (for merge / single-colour meshes)
function bMeshGeo(b) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(b.nrm, 3));
  if (b.col.length) g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}
// one InstancedMesh per prop kind; list entries {x, z, r, s?, y?, hex?}. Returns the
// mesh (or null when empty) so the caller can collect + hand back a flat array.
function mkInst(geo, mat, list, noCast) {
  if (!list.length) return null;
  const im = new T.InstancedMesh(geo, mat, list.length);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const pv = new T.Vector3(), sv = new T.Vector3(), col = new T.Color();
  list.forEach((t, i) => {
    q.setFromAxisAngle(up, t.r || 0);
    pv.set(t.x, t.y || 0, t.z);
    const s = t.s === undefined ? 1 : t.s;
    sv.set(s, s, s);
    m4.compose(pv, q, sv);
    im.setMatrixAt(i, m4);
    if (t.hex !== undefined) im.setColorAt(i, col.setHex(t.hex));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.userData.noCast = !!noCast;
  im.userData.shared = true;   // module-cached geometry must survive tile unloads
  im.userData.park = true;     // test marker
  if (im.computeBoundingSphere) im.computeBoundingSphere(); else im.frustumCulled = false;
  return im;
}

// ---------- palette (leaf tints from scenery.js, stone from lakeside.js) ----------
const C = {
  leafA: 0x6f9c4c, leafB: 0x5c8a42, leafC: 0x86aa58, leafD: 0x7fa356, leafE: 0x93b85c,
  trunk: 0x6b4a2f,
  path: 0xb0996e, pathAlt: 0xa78f66,
  stone: 0x9d968a, stoneDk: 0x7d776b,
};
let _mats = null;
// leaf-cluster sprite (alpha-tested), drawn once on a canvas — same builder as
// scenery.js leafTex(); KQ28: park canopy was flat solid cards (vc, no map)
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
function makeMats() {
  if (_mats) return _mats;
  _mats = {
    vc: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 }),
    // canopy: leaf-sprite alpha-tested material (KQ28 bug #2 — solid vc cards
    // read as crude broken blobs; matches scenery.js street-tree canopy)
    canopy: new T.MeshStandardMaterial({ vertexColors: true, map: leafTex(), alphaTest: 0.45, side: T.DoubleSide, roughness: 0.92, metalness: 0 }),
    // canopy: plain white material, real green comes from per-instance setColorAt
    leaf: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, flatShading: true }),
    trunk: new T.MeshStandardMaterial({ color: C.trunk, roughness: 0.95, metalness: 0 }),
  };
  return _mats;
}

// ---------- module-cached geometry (shared across tiles; never disposed) ----------
let _treeGeo = null, _benchGeo = null;
// B02: foliage-card crown builder — same look language as scenery.js crown()
// (cards filling ellipsoids, deterministic internal seed, grayscale vertex
// shading that the vc material multiplies with the per-instance tint)
function crownCards(blobs, n, size) {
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
function treeGeo() {
  if (_treeGeo) return _treeGeo;
  // trunk: tapered cylinder, base at y=0, top ~3.0 m
  const trunk = new T.CylinderGeometry(0.15, 0.3, 3.0, 6);
  trunk.translate(0, 1.5, 0);
  // canopy: B02 — layered foliage cards (broad low tier + top dome). The old
  // 4 overlapping icosahedron blobs read as identical faceted spheres; the card
  // crown matches the street-tree look and keeps the same ~80-tri budget.
  const canopy = crownCards([
    [0, 3.3, 0, 1.7, 0.95, 1.7, 1], [0, 4.25, 0, 1.15, 0.8, 1.15, 0.65],
  ], 34, 0.6);
  _treeGeo = { trunk, canopy };
  return _treeGeo;
}
function benchGeoCached() {
  if (_benchGeo) return _benchGeo;
  const b = new Bkt();
  bx(b, 0.16, 0.36, 0.5, -0.72, 0, 0, C.stoneDk);        // legs
  bx(b, 0.16, 0.36, 0.5, 0.72, 0, 0, C.stoneDk);
  bx(b, 1.9, 0.09, 0.56, 0, 0.36, 0, C.stone);           // seat slab, top 0.45
  bx(b, 1.9, 0.4, 0.09, 0, 0.45, -0.26, C.stone);        // low backrest
  bx(b, 0.1, 0.34, 0.1, -0.85, 0.45, -0.26, C.stoneDk);  // back posts
  bx(b, 0.1, 0.34, 0.1, 0.85, 0.45, -0.26, C.stoneDk);
  _benchGeo = bMeshGeo(b);
  return _benchGeo;
}

// ---------- ring / scatter helpers ----------
function shoelace(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return a / 2;
}
function ptInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function centroid(ring) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  return [cx / ring.length, cz / ring.length];
}
function avgRadius(ring, cx, cz) {
  let s = 0;
  for (const p of ring) s += Math.hypot(p[0] - cx, p[1] - cz);
  return s / ring.length;
}
// deterministic per-tile seed so a reload rebuilds identical furniture (no pop-in flicker)
function seedOf(key) {
  if (!key) return 0x9e3779b9;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) || 1;
}
// inset loop ring (centroid-scaled) — the footpath centreline and the bench line
function insetRing(ring, k) {
  const [cx, cz] = centroid(ring);
  return ring.map((p) => [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]);
}
function leafHex(rng) {
  const base = [C.leafA, C.leafB, C.leafC, C.leafD, C.leafE][(rng() * 5) | 0];
  return shade(base, 0.9 + rng() * 0.22);
}
// scatter shade trees inside a ring on a jittered grid, count scaled by area and
// capped; rejects candidates standing in the footpath loop (within ~2.4 m)
function scatterTrees(ring, ir, rng, area) {
  let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
  for (const p of ring) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < minz) minz = p[1]; if (p[1] > maxz) maxz = p[1]; }
  const target = Math.max(3, Math.min(52, Math.round(area / 120)));
  const spanx = maxx - minx, spanz = maxz - minz;
  const cell = Math.sqrt((spanx * spanz) / (target * 2.4)) || 6;
  const out = [];
  for (let z = minz + cell * 0.5; z < maxz && out.length < target; z += cell) {
    for (let x = minx + cell * 0.5; x < maxx && out.length < target; x += cell) {
      const jx = x + (rng() - 0.5) * cell * 0.85, jz = z + (rng() - 0.5) * cell * 0.85;
      if (!ptInRing(jx, jz, ring)) continue;
      let onPath = false;
      for (const q of ir) { const dx = q[0] - jx, dz = q[1] - jz; if (dx * dx + dz * dz < 5.8) { onPath = true; break; } }
      if (onPath) continue;
      if (onCarriageway(jx, jz)) continue; // TR01: no trunks on the carriageway
      out.push({ x: jx, z: jz, s: 0.82 + rng() * 0.7, r: rng() * 6.283, hex: leafHex(rng) });
    }
  }
  return out;
}
// merged perimeter footpath: thin ochre slabs along the inset ring loop (1 mesh)
function buildPath(ir, b, rng) {
  for (let i = 0; i < ir.length; i++) {
    const a = ir[i], c = ir[(i + 1) % ir.length];
    const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.6) continue;
    const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
    const g = new T.BoxGeometry(L + 0.5, 0.1, 2.4);
    g.rotateY(angX(dx / L, dz / L));
    g.translate(mx, 0.05, mz);
    b.add(g, rng() < 0.5 ? shade(C.path, 0.95 + rng() * 0.1) : shade(C.pathAlt, 0.97 + rng() * 0.06));
    g.dispose();
  }
}
// stone benches spaced along the footpath loop, facing the park interior
function benchLine(ir) {
  const w = ringWalker(ir);
  const out = [];
  if (w.P < 90) return out; // small park: skip benches
  for (let s = 20; s < w.P; s += 44) {
    const p = w.at(s);
    out.push({ x: p.x, z: p.z, r: angZ(-p.nx, -p.nz), y: 0.1 });
    if (out.length >= 14) break;
  }
  return out;
}

// ---------- entry point (called per tile from index.js buildTileMeshes) ----------
export function buildParkFurniture(THREE, data, ctx) {
  T = THREE;
  const greens = (data && data.green) || [];
  const out = [];
  if (!greens.length) return out;
  const mats = makeMats();
  const rng = mulberry32(seedOf(ctx && ctx.key));
  const tg = treeGeo();
  const trunkList = [], canopyList = [], benchList = [];
  const pathB = new Bkt();
  for (const g of greens) {
    if (!g || !g.ring || g.ring.length < 3) continue;
    const kind = g.kind || 'park';
    // grass = roadside verge, already reads as a flat lawn; only furnish real parks
    if (kind !== 'park' && kind !== 'garden' && kind !== 'forest') continue;
    const ring = g.ring;
    const area = Math.abs(shoelace(ring));
    if (area < 200) continue; // sliver / alley green
    const [cx, cz] = centroid(ring);
    // WAVE 6 map limit: never furnish outside the built world box
    if (cx < -5000 || cx > 1900 || cz < -5200 || cz > 2200) continue;
    const k = Math.max(0.6, Math.min(0.9, 1 - 6.5 / (avgRadius(ring, cx, cz) || 30)));
    const ir = insetRing(ring, k);
    for (const t of scatterTrees(ring, ir, rng, area)) {
      trunkList.push({ x: t.x, z: t.z, s: t.s, r: t.r });
      canopyList.push({ x: t.x, z: t.z, s: t.s, r: t.r, hex: t.hex });
    }
    for (const b of benchLine(ir)) if (!onCarriageway(b.x, b.z)) benchList.push(b); // TR01: props off the carriageway
    buildPath(ir, pathB, rng);
  }
  const m1 = mkInst(tg.trunk, mats.trunk, trunkList, true); if (m1) { m1.name = 'osm-park-trunk'; out.push(m1); } // TR01: named for census
  // B02: vc material so the card crowns keep their baked inner shading (geo
  // vertex colour × per-instance tint); mats.leaf (flat white) is no longer used
  const m2 = mkInst(tg.canopy, mats.canopy, canopyList, true); if (m2) { m2.name = 'osm-park-canopy'; out.push(m2); }
  const m3 = mkInst(benchGeoCached(), mats.vc, benchList, true); if (m3) { m3.name = 'osm-park-bench'; out.push(m3); }
  if (!pathB.empty) { const pm = pathB.mesh(mats.vc, true); pm.userData.park = true; out.push(pm); } // tile-local geo
  return out;
}

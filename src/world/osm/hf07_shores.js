// hf07_shores.js — HF07 (WAVE 15): "real Hanoi feel" shore furniture for the
// two big lakes. Hồ Gươm already has stone edge + brick walk + benches + iron
// fence (lakeside.js) and Hồ Tây already has its kè + walks + road (scenery.js
// westShore); what both lacked was the tree story: liễu (willow) rows that
// LEAN over the water, and lộc vừng (Barringtonia — the pink-flushed umbrella
// tree Hồ Gươm is known for). Hồ Tây additionally had no benches and no
// railing along its promenade.
// Trees.build is yaw-only and cell-LOD (a new species there = +1 InstancedMesh
// per non-empty 160 m cell), so this module carries its own geometry instead:
// exactly 4 draw calls — railing IM + bench IM + leaning-willow IM + loc IM,
// shared across both lakes. No colliders (furniture stands off the walk bands;
// lakeside.js precedent). Dedicated rng stream (mulberry32(1507)) so the
// buildScenery rng stays byte-identical to base.
import { mulberry32 } from '../../core/00_const.js';
import { roadAt } from './profiles.js';

let T = null; // THREE, assigned in buildHF07Shores

// ---------- palette (lake-side matched: benches/railing read as Hồ Gươm's) ----------
const C = {
  stone: 0x9d968a, stoneDk: 0x7d776b, curb: 0x8f8a7e, iron: 0x2f343a,
  trunk: 0x6b4a2f, woodDk: 0x4a3320,
  willow: 0x93b85c, willowDk: 0x7da24e, leafB: 0x5c8a42,
  bloom: 0xd4586e, bloomDk: 0xa83a50,
};

// ---------- vertex-coloured bucket -> one geometry (scenery/lakeside pattern) ----------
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
  addV(geo) { // copy a pre-coloured geometry (crown cards) verbatim
    const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c.getX(i), c.getY(i), c.getZ(i));
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.idx.push(geo.index.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    return this;
  }
}
function bx(b, w, h, d, x, y, z, hex) {
  const g = new T.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  b.add(g, hex); g.dispose();
}
// Bkt -> BufferGeometry (no material)
function bMeshGeo(b) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(b.nrm, 3));
  if (b.col.length) g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}

// ---------- ring walker: arc-length position + outward normal (lakeside.js copy) ----------
// point-in-polygon (ray cast): true when (x,z) lies inside the water ring.
function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Arc-length walker with an INLAND-oriented normal per segment. lakeside.js
// orients "outward" as away-from-the-vertex-average-centroid; on a convex ring
// that is the bank side, but on a large irregular ring (Ho Tay bays and
// peninsulas) it flips the wrong way on concave stretches and would stand the
// furniture in the water. Probe each segment midpoint 2.5 m to both sides
// instead: the dry side is inland. Degenerate cases (both sides water or both
// dry within the probe span) fall back to the centroid rule.
function ringWalker(ring) {
  const segs = [];
  let P = 0, cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    let nx = -dz / L, nz = dx / L;                        // perpendicular
    const mx = a[0] + dx * 0.5, mz = a[1] + dz * 0.5, D = 2.5;
    const wp = inPoly(ring, mx + nx * D, mz + nz * D);
    const wm = inPoly(ring, mx - nx * D, mz - nz * D);
    if (wp !== wm) { if (wp) { nx = -nx; nz = -nz; } }    // water side known -> inland = dry side
    else if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; } // ambiguous -> centroid rule
    segs.push({ ax: a[0], az: a[1], ux: dx / L, uz: dz / L, L, s0: P, nx, nz });
    P += L;
  }
  return {
    P, segs, ring,
    at(s) {
      s = ((s % P) + P) % P;
      let sg = segs[0];
      for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
      const d = s - sg.s0;
      const x = sg.ax + sg.ux * d, z = sg.az + sg.uz * d;
      return { x, z, nx: sg.nx, nz: sg.nz, tx: sg.ux, tz: sg.uz };
    },
  };
}
// rotate so local +x lies along (ux, uz)  — box-length convention
const angX = (ux, uz) => Math.atan2(-uz, ux);
// rotate so local +z faces (dx, dz)
const angZ = (dx, dz) => Math.atan2(dx, dz);

// ---------- geometry helpers ----------
// tapered cylinder from (x0,y0,z0) to (x1,y1,z1) (scenery.js limb)
function limb(x0, y0, z0, x1, y1, z1, r0, r1, seg = 6) {
  const a = new T.Vector3(x0, y0, z0), d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0);
  const g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  a.addScaledVector(d, 0.5);
  return g.translate(a.x, a.y, a.z);
}
// Crown of n leaf cards filling ellipsoids [x,y,z, rx,ry,rz, k] (scenery.js crown,
// vertex-tinted instead of leaf-textured: solid cards, no alpha).
function crownC(blobs, n, size, hex, rnd) {
  const c0 = rgb(hex);
  const pos = [], nrm = [], col = [];
  const U = new T.Vector3(), V = new T.Vector3(), N = new T.Vector3(), o = new T.Vector3();
  for (const [ox, by, oz, rx, ry, rz, k = 1] of blobs) for (let i = 0; i < n * k; i++) {
    const cy = 1 - 1.75 * rnd(), a = rnd() * 6.283, sr = Math.sqrt(Math.max(0, 1 - cy * cy)), d = 0.6 + 0.4 * rnd();
    N.set(Math.cos(a) * sr, cy, Math.sin(a) * sr);
    o.set(ox + N.x * rx * d, by + N.y * ry * d, oz + N.z * rz * d);
    U.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    V.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(U).normalize();
    const s = size * (0.75 + rnd() * 0.5), L = (0.42 + 0.33 * (cy + 1) / 2) * (0.6 + 0.5 * d) * (0.85 + rnd() * 0.3);
    N.y += 0.35; N.normalize();
    const cc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) =>
      [o.x + (U.x * u + V.x * v) * s, o.y + (U.y * u + V.y * v) * s, o.z + (U.z * u + V.z * v) * s]);
    for (const t of [0, 1, 2, 0, 2, 3]) {
      pos.push(cc[t][0], cc[t][1], cc[t][2]);
      nrm.push(N.x, N.y, N.z);
      col.push(c0[0] * L, c0[1] * L, c0[2] * L);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}

// ---------- the four prop geometries ----------
// stone bench, local +z faces the lake (lakeside.js benchGeo, same hexes)
function benchGeo() {
  const b = new Bkt();
  bx(b, 0.16, 0.36, 0.5, -0.72, 0, 0, C.stoneDk);        // legs
  bx(b, 0.16, 0.36, 0.5, 0.72, 0, 0, C.stoneDk);
  bx(b, 1.9, 0.09, 0.56, 0, 0.36, 0, C.stone);           // seat slab, top 0.45
  bx(b, 1.9, 0.4, 0.09, 0, 0.45, -0.26, C.stone);        // low backrest
  bx(b, 0.1, 0.34, 0.1, -0.85, 0.45, -0.26, C.stoneDk);  // back posts
  bx(b, 0.1, 0.34, 0.1, 0.85, 0.45, -0.26, C.stoneDk);
  return bMeshGeo(b);
}
// low iron railing unit: post + 2 rails running along local +x (tangent),
// 3.0 m spacing -> 3.2 m rails overlap 0.2 m; skipped units leave street gaps
function railGeo() {
  const b = new Bkt();
  bx(b, 0.1, 0.92, 0.1, 0, 0, 0, C.iron);                // post
  bx(b, 0.16, 0.06, 0.16, 0, 0.92, 0, C.curb);           // granite cap
  bx(b, 3.2, 0.07, 0.07, 1.6, 0.42, 0, C.iron);          // lower rail
  bx(b, 3.2, 0.07, 0.07, 1.6, 0.79, 0, C.iron);          // upper rail
  return bMeshGeo(b);
}
// leaning willow (liễu): trunk bows ~24° toward local +x (= toward the water
// after yaw), crown rides out over the water, curtain strips hang VERTICAL
// from the crown — the classic Hồ Gươm / Hồ Tây liễu look.
function willowGeo(rng) {
  const b = new Bkt();
  b.add(limb(0, 0, 0, 1.9, 4.35, 0, 0.36, 0.14, 6), C.trunk);
  b.add(limb(0.55, 1.9, 0.1, -0.35, 4.3, 0.75, 0.13, 0.05, 5), C.woodDk);
  b.add(limb(1.15, 3.0, -0.1, 2.9, 4.5, -0.85, 0.11, 0.04, 5), C.woodDk);
  b.addV(crownC([
    [1.95, 4.95, 0, 2.35, 1.1, 2.05, 1],
    [3.35, 4.45, 0.7, 1.15, 0.7, 1.05, 0.7],
    [1.1, 4.6, -1.0, 1.3, 0.8, 1.15, 0.7],
  ], 13, 0.8, C.willow, rng));
  for (let i = 0; i < 11; i++) { // hanging curtains, two greens so runs read varied
    const a = (i / 11) * 6.283 + rng() * 0.4;
    const rr = 1.5 + rng() * 1.15;
    const len = 1.5 + rng() * 1.5;
    bx(b, 0.24, len, 0.24, 1.95 + Math.cos(a) * rr, 4.7 - len, Math.sin(a) * rr,
      i % 2 ? C.willowDk : C.willow);
  }
  return bMeshGeo(b);
}
// lộc vừng (Barringtonia): straight flared trunk, wide flat umbrella crown,
// drooping pink-red blossom clusters at the rim — the Hồ Gươm signature tree.
function locGeo(rng) {
  const b = new Bkt();
  b.add(limb(0, 0, 0, 0.22, 3.55, 0, 0.44, 0.19, 7), C.trunk);
  for (let i = 0; i < 3; i++) { // buttress flare
    const a = i * 2.094 + 0.4;
    b.add(limb(0, 0.62, 0, Math.cos(a) * 0.6, 0.02, Math.sin(a) * 0.6, 0.15, 0.06, 5), C.woodDk);
  }
  for (let i = 0; i < 4; i++) { // horizontal arms under the umbrella
    const a = i * 1.571 + 0.3;
    b.add(limb(0.15, 2.6, 0, 0.22 + Math.cos(a) * 1.9, 3.7, Math.sin(a) * 1.9, 0.1, 0.04, 5), C.woodDk);
  }
  b.addV(crownC([
    [0.22, 4.0, 0, 3.35, 0.72, 3.35, 1],
    [0.22, 4.42, 0, 2.1, 0.5, 2.1, 0.65],
  ], 16, 0.85, C.leafB, rng));
  for (let i = 0; i < 14; i++) { // blossom clusters hanging at the rim
    const a = rng() * 6.283, rr = 1.4 + rng() * 2.1;
    const s = new T.SphereGeometry(0.2 + rng() * 0.14, 5, 4);
    s.translate(0.22 + Math.cos(a) * rr, 3.35 + rng() * 0.75, Math.sin(a) * rr);
    b.add(s, i % 3 ? C.bloom : C.bloomDk); s.dispose();
  }
  return bMeshGeo(b);
}

// one InstancedMesh per kind (lakeside.js instProps + uniform per-instance scale)
function instProps(geo, mat, list, noCast, parent) {
  if (!list.length) return;
  const im = new T.InstancedMesh(geo, mat, list.length);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const pv = new T.Vector3(), sv = new T.Vector3();
  list.forEach((t, i) => {
    q.setFromAxisAngle(up, t.r);
    pv.set(t.x, t.y || 0, t.z);
    const s = t.s || 1; sv.set(s, s, s);
    m4.compose(pv, q, sv);
    im.setMatrixAt(i, m4);
  });
  im.instanceMatrix.needsUpdate = true;
  im.userData.noCast = !!noCast;
  // instance-aware bounds, else far-away rings get frustum-culled wrongly
  if (im.computeBoundingSphere) im.computeBoundingSphere();
  else im.frustumCulled = false;
  parent.add(im);
}

// ---------- placement ----------
// keep furniture/trunks off drawn carriageways (profiles.roadAt, streetTrees
// convention): [centre-line distance, drawn width] -> pass only beyond the edge
const roadClear = (x, z, m) => {
  const [dd, ww] = roadAt(x, z);
  return dd >= Math.max(ww, 5) / 2 + m;
};

// leaning willows: base `off` m inland of the water edge, leaning toward it.
// Offsets chosen per lake so trunks stay on the bank strip, never on a walk:
// Hồ Tây 4.9 (kè coping ends 3.35, promenade starts 9.0), Hồ Gươm 6.3
// (outer curb 5.45, existing straight willow row at 8).
function placeWillows(w, rng, list, off, step) {
  for (let s = 6; s < w.P; s += step) {
    const p = w.at(s + (rng() - 0.5) * 5);
    const o = off + (rng() - 0.5) * 1.2;
    const x = p.x + p.nx * o, z = p.z + p.nz * o;
    if (inPoly(w.ring, x, z)) continue; // narrow neck: offset would overshoot into water
    if (!roadClear(x, z, 1.4)) continue;
    list.push({ x, y: 0.02, z, r: angX(-p.nx, -p.nz), s: 0.85 + rng() * 0.3 });
  }
}
// lộc vừng: upright, random yaw (arm/blossom asymmetry shows); slightly behind
// the willow row so the pink crowns read over the greens from the walk.
function placeLocs(w, rng, list, off, step) {
  for (let s = step * 0.4; s < w.P; s += step) {
    const p = w.at(s + (rng() - 0.5) * 8);
    const o = off + (rng() - 0.5) * 1.4;
    const x = p.x + p.nx * o, z = p.z + p.nz * o;
    if (inPoly(w.ring, x, z)) continue;
    if (!roadClear(x, z, 1.6)) continue;
    list.push({ x, y: 0.02, z, r: rng() * 6.283, s: 0.9 + rng() * 0.25 });
  }
}
// Hồ Tây promenade furniture: benches on the inner sidewalk (10.2 band,
// 9.0-11.4) facing the lake; low iron railing at its water edge (9.05),
// 3 m units, gaps where side streets reach the walk.
function placeBenches(w, rng, list) {
  for (let s = 21; s < w.P; s += 42) {
    const p = w.at(s + (rng() - 0.5) * 8);
    const x = p.x + p.nx * 10.1, z = p.z + p.nz * 10.1;
    if (inPoly(w.ring, x, z)) continue;
    if (!roadClear(x, z, 1.0)) continue;
    list.push({ x, y: 0.06, z, r: angZ(-p.nx, -p.nz) });
  }
}
function placeRails(w, list) {
  for (let s = 0; s < w.P; s += 3) {
    const p = w.at(s);
    const x = p.x + p.nx * 9.05, z = p.z + p.nz * 9.05;
    if (inPoly(w.ring, x, z)) continue; // narrow neck: railing would stand in the water
    if (!roadClear(x, z, 0.9)) continue; // street gaps
    list.push({ x, y: 0.06, z, r: angX(p.tx, p.tz) });
  }
}

// API: buildHF07Shores({ THREE, hkRing, westRing }) -> Group | null.
// hkRing: Hồ Gươm shore ring (scenery.js `lake`), westRing: Hồ Tây ring
// (westRing(nav)) — either may be null. Returns null when nothing was placed.
export function buildHF07Shores({ THREE, hkRing, westRing }) {
  T = THREE;
  const rng = mulberry32(1507); // own stream: buildScenery rng stays base-identical
  const group = new T.Group();
  group.name = 'hf07-shores';
  const mat = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: 0.92, metalness: 0,
  });
  const gBench = benchGeo(), gRail = railGeo(), gWillow = willowGeo(rng), gLoc = locGeo(rng);
  const willows = [], locs = [], benches = [], rails = [];
  if (westRing) {
    const w = ringWalker(westRing);
    placeWillows(w, rng, willows, 4.9, 24);
    placeLocs(w, rng, locs, 7.8, 32);
    placeBenches(w, rng, benches);
    placeRails(w, rails);
  }
  if (hkRing) {
    const w = ringWalker(hkRing);
    placeWillows(w, rng, willows, 6.3, 22); // lakeside.js already has benches + fence
    placeLocs(w, rng, locs, 7.6, 34);
  }
  const add = (nm, geo, list) => {
    if (!list.length) return;
    instProps(geo, mat, list, true, group);
    group.children[group.children.length - 1].name = nm;
  };
  add('hf07-rail', gRail, rails);
  add('hf07-bench', gBench, benches);
  add('hf07-willow', gWillow, willows);
  add('hf07-loc', gLoc, locs);
  if (!group.children.length) return null;
  return group;
}
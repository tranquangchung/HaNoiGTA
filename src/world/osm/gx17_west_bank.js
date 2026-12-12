// GX17 (WAVE 78): WEST bank of Ho Kiem lake (Pho Le Thai To side — the
// viewpoint where the old Dai Hoc Tong Hop stood looking at Thap Rua).
// Built from the GA photo sheet (backlog_claims/GX17/PHIEU_GX17.md, 6 photos
// read): rubble-stone revetment ("ke da hoc", GA/040+GA/036 weathered grey
// #808080..#A5A59D) at the water edge, replacing the visual flatness of the
// 0.35 m coping box, plus a row of large broad-canopy street trees behind the
// leaning willow / loc vung rows (da / sau / gao, GA/031+GA/036 "than to, tan
// rong"). Stone benches and the Thap Rua reflection are already covered by
// lakeside.js (benches every 46 m around the ring) and landmarks.js
// (thapRuaGhost, mesh pw09_thap_rua_reflection): zero new draws for those.
// Exactly 2 draw calls: two merged vertex-coloured buckets (hf07/lakeside
// pattern). No colliders (waterline colliders already exist in 20_city.js
// shoreRing). Dedicated rng stream mulberry32(780171) so the buildScenery rng
// stays base-identical.
// API: buildGX17WestBank({ THREE, ring }) -> Group | null
//   ring: Ho Kiem shore ring (scenery.js `lake`), closed [x,z] list, water inside.
import { mulberry32 } from '../../core/00_const.js';
import { roadAt } from './profiles.js';

let T = null; // THREE, assigned in buildGX17WestBank

// ---------- palette (weathered stone + broad-canopy greens per the sheet) ----------
const C = {
  stoneA: 0x808080, stoneB: 0x8a8a80, stoneC: 0x9a9a90, stoneD: 0x7d776b, moss: 0x77806b,
  trunk: 0x6b4a2f, trunkDk: 0x553a24,
  da: 0x4e7a3a, daDk: 0x3f6630, sau: 0x6a9448, sauDk: 0x557c3a,
  gao: 0xc23a2e, gaoDk: 0x93261e,
};

const _rgb = {};
function rgb(hex) {
  return _rgb[hex] || (_rgb[hex] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)));
}

// ---------- vertex-coloured bucket -> one geometry (hf07/lakeside pattern) ----------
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
  addV(geo) { // copy a pre-coloured geometry (crown cards, tree templates) verbatim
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

// point-in-polygon (ray cast): true when (x,z) lies inside the water ring.
function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// ring walker: arc-length position + outward (inland) normal (hf07 copy)
function ringWalker(ring) {
  const segs = [];
  let P = 0, cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    let nx = -dz / L, nz = dx / L; // perpendicular
    const mx = a[0] + dx * 0.5, mz = a[1] + dz * 0.5, D = 2.5;
    const wp = inPoly(ring, mx + nx * D, mz + nz * D);
    const wm = inPoly(ring, mx - nx * D, mz - nz * D);
    if (wp !== wm) { if (wp) { nx = -nx; nz = -nz; } } // water side known -> inland = dry side
    else if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; } // ambiguous -> centroid rule
    segs.push({ ax: a[0], az: a[1], ux: dx / L, uz: dz / L, L, s0: P, nx, nz });
    P += L;
  }
  return { P, segs, ring, at(s) {
    s = ((s % P) + P) % P;
    let sg = segs[0];
    for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
    const d = s - sg.s0;
    return { x: sg.ax + sg.ux * d, z: sg.az + sg.uz * d, nx: sg.nx, nz: sg.nz, tx: sg.ux, tz: sg.uz };
  } };
}
// west-bank arc only: segments whose midpoint x < -60 (Pho Le Thai To stretch
// of the Ho Kiem ring, z -314..+270). Returns null when the arc is empty.
function westWalker(ring) {
  const full = ringWalker(ring);
  const segs = [];
  let P = 0;
  for (const sg of full.segs) {
    const mx = sg.ax + sg.ux * sg.L * 0.5;
    if (mx >= -60) continue;
    segs.push({ ax: sg.ax, az: sg.az, ux: sg.ux, uz: sg.uz, L: sg.L, s0: P, nx: sg.nx, nz: sg.nz });
    P += sg.L;
  }
  if (!segs.length) return null;
  return { P, segs, ring, at(s) {
    s = ((s % P) + P) % P;
    let sg = segs[0];
    for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
    const d = s - sg.s0;
    return { x: sg.ax + sg.ux * d, z: sg.az + sg.uz * d, nx: sg.nx, nz: sg.nz, tx: sg.ux, tz: sg.uz };
  } };
}

// tapered cylinder from (x0,y0,z0) to (x1,y1,z1) (scenery.js limb)
function limb(x0, y0, z0, x1, y1, z1, r0, r1, seg = 6) {
  const a = new T.Vector3(x0, y0, z0), d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0);
  const g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  a.addScaledVector(d, 0.5);
  return g.translate(a.x, a.y, a.z);
}
// Crown of n leaf cards filling ellipsoids [x,y,z, rx,ry,rz, k] (hf07 crownC,
// vertex-tinted solid cards, no alpha)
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

// keep trunks off drawn carriageways (hf07 roadClear convention)
const roadClear = (x, z, m) => {
  const [dd, ww] = roadAt(x, z);
  return dd >= Math.max(ww, 5) / 2 + m;
};

// ---------- ke da hoc: two irregular courses of rubble stone at the water edge ----------
// Grey weathered hexes + moss tints (GA/040 #A5A59D..#808080, GA/036), boxes
// 0.5-1.0 m wide, 0.45-0.8 m tall (above the flat 0.35 m coping), jittered
// yaw/size/height; 35% get a second smaller stone perched behind/on top.
function buildKe(w, rng, b) {
  const stones = [C.stoneA, C.stoneB, C.stoneC, C.stoneD, C.moss];
  for (let s = 0; s < w.P; s += 1.7) {
    const p = w.at(s + (rng() - 0.5) * 1.1);
    const o = 0.7 + rng() * 0.9; // 0.7-1.6 m inland of the waterline
    const x = p.x + p.nx * o, z = p.z + p.nz * o;
    if (inPoly(w.ring, x, z)) continue; // narrow neck: stone would stand in water
    const bw = 0.5 + rng() * 0.5, bh = 0.45 + rng() * 0.35, bd = 0.4 + rng() * 0.3;
    const g = new T.BoxGeometry(bw, bh, bd);
    g.rotateY(rng() * 6.283);
    g.translate(x, bh * 0.5 - 0.05, z);
    b.add(g, stones[(rng() * stones.length) | 0]);
    g.dispose();
    if (rng() < 0.35) {
      const g2 = new T.BoxGeometry(bw * 0.6, bh * 0.55, bd * 0.6);
      g2.rotateY(rng() * 6.283);
      g2.translate(x + (rng() - 0.5) * 0.3, bh * 0.85, z + (rng() - 0.5) * 0.3);
      b.add(g2, C.stoneD);
      g2.dispose();
    }
  }
}

// ---------- large broad-canopy tree templates (one coloured geometry each) ----------
// da: thick trunk + branch limbs + wide dark canopy (GA/031,036,035);
// sau: narrower rounded crown; gao: bare branches + sparse red blossom cards.
function treeGeo(rng, species) {
  const b = new Bkt();
  if (species === 'da') {
    b.add(limb(0, 0, 0, 0, 3.4, 0, 0.55, 0.36, 7), C.trunk);
    b.add(limb(0, 2.2, 0, 1.5, 3.6, 0.6, 0.22, 0.1, 5), C.trunkDk);
    b.add(limb(0, 2.4, 0, -1.4, 3.7, -0.7, 0.2, 0.09, 5), C.trunkDk);
    b.addV(crownC([[0, 4.7, 0, 3.6, 1.5, 3.2], [1.9, 4.1, 0.9, 2.2, 1.1, 2.0], [-1.8, 4.2, -1.1, 2.1, 1.0, 1.9]], 22, 1.0, C.da, rng));
    b.addV(crownC([[0.4, 3.9, -0.3, 2.6, 1.0, 2.4]], 14, 0.9, C.daDk, rng));
  } else if (species === 'sau') {
    b.add(limb(0, 0, 0, 0, 3.0, 0, 0.45, 0.3, 7), C.trunk);
    b.add(limb(0, 1.9, 0, 1.1, 3.1, 0.5, 0.18, 0.08, 5), C.trunkDk);
    b.addV(crownC([[0, 4.3, 0, 2.9, 1.6, 2.7], [1.4, 3.7, -0.8, 1.8, 1.0, 1.7]], 20, 0.95, C.sau, rng));
    b.addV(crownC([[-0.9, 3.6, 0.7, 1.6, 0.9, 1.5]], 10, 0.85, C.sauDk, rng));
  } else {
    b.add(limb(0, 0, 0, 0, 3.6, 0, 0.5, 0.32, 7), C.trunk);
    b.add(limb(0, 2.4, 0, 1.6, 4.3, 0.4, 0.2, 0.08, 5), C.trunkDk);
    b.add(limb(0, 2.6, 0, -1.5, 4.4, -0.5, 0.18, 0.07, 5), C.trunkDk);
    b.add(limb(0, 2.8, 0, 0.3, 4.8, -1.2, 0.16, 0.06, 5), C.trunkDk);
    b.addV(crownC([[1.6, 4.4, 0.4, 1.1, 0.7, 1.0], [-1.5, 4.5, -0.5, 1.0, 0.6, 0.9], [0.3, 4.9, -1.2, 0.9, 0.6, 0.8]], 12, 0.55, C.gao, rng));
    b.addV(crownC([[0.8, 4.6, -0.2, 0.8, 0.5, 0.7]], 8, 0.5, C.gaoDk, rng));
  }
  return bMeshGeo(b);
}

// tree row: offset 10.5-13 m inland (behind hf07 willow 6.3 / loc 7.6 rows,
// beyond the 5.45 outer curb), step ~24 m, species da 50% / sau 35% / gao 15%.
function placeTrees(w, rng, specs, list) {
  for (let s = 8; s < w.P; s += 24) {
    const p = w.at(s + (rng() - 0.5) * 10);
    const o = 10.5 + rng() * 2.5;
    const x = p.x + p.nx * o, z = p.z + p.nz * o;
    if (inPoly(w.ring, x, z)) continue;
    if (!roadClear(x, z, 2.0)) continue;
    const r = rng();
    // scale 1.25-1.8 -> total height ~9-12 m per PHIEU (base da ~6.7 m top)
    list.push({ g: specs[r < 0.5 ? 0 : r < 0.85 ? 1 : 2], x, y: 0.02, z, r: rng() * 6.283, s: 1.25 + rng() * 0.55 });
  }
}

// API: buildGX17WestBank({ THREE, ring }) -> Group | null (null = nothing placed)
export function buildGX17WestBank({ THREE, ring }) {
  if (!ring || ring.length < 8) return null;
  T = THREE;
  const rng = mulberry32(780171); // own stream: buildScenery rng stays base-identical
  const w = westWalker(ring);
  if (!w) return null;
  const group = new T.Group();
  group.name = 'gx17-west-bank';
  const mat = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: 0.92, metalness: 0,
  });
  const bKe = new Bkt();
  buildKe(w, rng, bKe);
  if (bKe.v) {
    const ke = new T.Mesh(bMeshGeo(bKe), mat);
    ke.name = 'gx17-ke-da-hoc';
    ke.userData.noCast = true;
    group.add(ke);
  }
  const specs = [treeGeo(rng, 'da'), treeGeo(rng, 'sau'), treeGeo(rng, 'gao')];
  const list = [];
  placeTrees(w, rng, specs, list);
  if (list.length) {
    const bT = new Bkt();
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    const pv = new T.Vector3(), sv = new T.Vector3();
    for (const t of list) {
      q.setFromAxisAngle(up, t.r);
      pv.set(t.x, t.y, t.z);
      sv.set(t.s, t.s, t.s);
      m4.compose(pv, q, sv);
      const g = t.g.clone();
      g.applyMatrix4(m4);
      bT.addV(g);
      g.dispose();
    }
    const tr = new T.Mesh(bMeshGeo(bT), mat);
    tr.name = 'gx17-trees';
    tr.userData.noCast = true;
    group.add(tr);
  }
  for (const g of specs) g.dispose();
  if (!group.children.length) return null;
  return group;
}
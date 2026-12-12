// ps10_westlake.js — PS10 (WAVE 21): West Lake shoreline at Trần Quốc pagoda,
// the đê Thanh Niên causeway, lakeside palms and the water edge from OSM.
// Real facts: Trấn Quốc is one of Hanoi's oldest temples (6th century), on a
// peninsula off đê Thanh Niên at the east shore of Hồ Tây (số 1 đê Thanh Niên,
// Tây Hồ); the approach crosses a short channel on a causeway; the temple is
// famous for its lotus (sen). Geometry sources: assets/osm/nav.json water ring
// #0 (OSM Hồ Tây, 690 pts) for the channel/bay shoreline; landmarks.json
// items.tranQuoc ring (real OSM footprint, fitRect center (-1632.1,-2106.0))
// for the anchor; graph.json shows the nearest drawn road 147 m away, so the
// causeway zone is clear of carriageways. Base coverage: landmarks.js tranQuoc
// builder (pagoda + grounds + 6 palms), scenery.js westShore (full-ring kè +
// radial offsetRing — overshoots into water on this concave notch), HF07
// (inPoly-guarded furniture rows that skip the notch). PS10 fills the gap:
// causeway + approach palms + lotus pond + probe-corrected water edge.
// Budget: ONE merged vertex-coloured Mesh inside Group 'ps10-westlake' = +1
// draw call (HF07 took +4; limit is +6). No colliders (HF07/Z11 furniture
// precedent). Dedicated rng stream mulberry32(2110) so the buildScenery rng
// stays byte-identical to base. Endpoints are re-checked against the live
// ring at build time: if either landing is water the whole module returns null.
import { mulberry32 } from '../../core/00_const.js';
import { roadAt } from './profiles.js';

let T = null; // THREE, assigned in buildPS10WestLake

const C = {
  stone: 0xa9a294, stoneDark: 0x7d776b, granite: 0xb9b4a8, walk: 0xb8ad98,
  trunkP: 0x9a8a68, frond1: 0x4f8a3c, frond2: 0x5c8a42, frond3: 0x3f6d33,
  padA: 0x4a7a3a, padB: 0x5f8f47, lotusPink: 0xd4586e, lotusPale: 0xe9d3da,
  reedA: 0x93b85c, reedB: 0x6b8f42,
};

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
}
// rotated box: ry = rotateY so local +x lies along (cos-ish angX convention),
// y is the box CENTER (not base). All causeway/trim pieces use this.
function rb(b, w, h, d, x, y, z, ry, hex) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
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
// point-in-polygon (ray cast): true when (x,z) lies inside the water ring.
function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// rotate so local +x lies along (ux, uz) — box-length convention (hf07_shores.js)
const angX = (ux, uz) => Math.atan2(-uz, ux);
// tapered cylinder from (x0,y0,z0) to (x1,y1,z1) (scenery.js limb, hf07 copy)
function limb(x0, y0, z0, x1, y1, z1, r0, r1, seg = 6) {
  const a = new T.Vector3(x0, y0, z0), d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0);
  const g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  a.addScaledVector(d, 0.5);
  return g.translate(a.x, a.y, a.z);
}
// keep trunks/coping off drawn carriageways (profiles.roadAt, HF07 convention)
const roadClear = (x, z, m) => {
  const [dd, ww] = roadAt(x, z);
  return dd >= Math.max(ww, 5) / 2 + m;
};
// distance from point to segment AB
function distSeg(px, pz, ax, az, bx2, bz2) {
  const dx = bx2 - ax, dz = bz2 - az, L2 = dx * dx + dz * dz;
  let t = L2 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
// site constants (measured offline against nav.json ring0 + landmarks.json
// items.tranQuoc fitRect; every placement below re-checks inPoly at runtime)
const ANCHOR = { x: -1632.1, z: -2106.0 };  // tranQuoc footprint center
const S1 = { x: -1546, z: -2102 };          // walk-side landing (ven-ho edge)
const S2 = { x: -1602, z: -2114 };          // forecourt landing (gate side)
const LOTUS_BOX = { x0: -1645, x1: -1555, z0: -2112, z1: -2070 };

// ---------- A. đê Thanh Niên causeway ----------
// Deck S1 -> S2 (~57 m) over the channel (nav.json ring0 water x -1583..-1545
// at z -2095..-2120, width 23.5..39.5 m): granite slabs, kè parapets both
// sides, piers only where the axis is water, 2-step stone stairs at landings.
function causeway(b, ring, rng) {
  const dx = S2.x - S1.x, dz = S2.z - S1.z, L = Math.hypot(dx, dz);
  const ux = dx / L, uz = dz / L, nx = -uz, nz = ux, ang = angX(ux, uz);
  const at = (s, off) => ({ x: S1.x + ux * s + nx * (off || 0), z: S1.z + uz * s + nz * (off || 0) });
  const SLAB = 4.2, NS = 14;
  for (let i = 0; i < NS; i++) {
    const s = 2.05 + i * ((L - 2) / (NS - 1)), p = at(s);
    rb(b, SLAB, 0.22, 4.8, p.x, 0.79, p.z, ang, C.granite);            // deck top 0.9
    for (const side of [-2.45, 2.45]) {
      const w = at(s, side);
      rb(b, SLAB, 1.05, 0.5, w.x, 0.72, w.z, ang, C.stoneDark);        // parapet top ~1.25
    }
  }
  for (let s = 14; s <= 42; s += 4) {                                   // piers in water only
    const p = at(s);
    if (inPoly(ring, p.x, p.z)) rb(b, 0.7, 1.6, 0.7, p.x, 0.1, p.z, ang, C.stoneDark);
  }
  for (const [s0, s1] of [[-0.7, -2.1], [L + 0.7, L + 2.1]]) {          // stairs each end
    const a = at(s0), c = at(s1);
    rb(b, 1.4, 0.6, 4.8, a.x, 0.3, a.z, ang, C.stone);
    rb(b, 1.4, 0.3, 4.8, c.x, 0.15, c.z, ang, C.stone);
  }
  return rng; // (rng reserved for future railing detail; deterministic stream kept)
}

// ---------- B. approach palms (merged, base-builder hexes) ----------
function palm(b, x, z, h, rnd) {
  const lean = 0.5 + rnd() * 0.8, la = rnd() * 6.283;
  const m1x = x + Math.cos(la) * lean * 0.15, m1z = z + Math.sin(la) * lean * 0.15;
  const tx = x + Math.cos(la) * lean * 0.35, tz = z + Math.sin(la) * lean * 0.35;
  let g = limb(x, 0, z, m1x, h * 0.55, m1z, 0.26, 0.2, 6); b.add(g, C.trunkP); g.dispose();
  g = limb(m1x, h * 0.55, m1z, tx, h, tz, 0.2, 0.14, 6); b.add(g, C.trunkP); g.dispose();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + rnd() * 0.4, droop = 0.5 + rnd() * 0.35, fl = 2.4 + rnd() * 0.9;
    const f = new T.BoxGeometry(fl, 0.06, 0.5);
    f.translate(fl / 2, 0, 0);
    f.rotateZ(-droop);
    f.rotateY(a);
    f.translate(tx, h, tz);
    b.add(f, i % 3 === 2 ? C.frond3 : (i % 2 ? C.frond1 : C.frond2)); f.dispose();
  }
}

// ---------- C. lotus pond (real: Trấn Quốc sen) ----------
// Scatter in the bay zone, keep only points that are water on the live ring
// and >= 4 m off the causeway axis (pads would sit under the deck otherwise).
function lotus(b, ring, rnd) {
  let pads = 0, bloss = 0;
  for (let i = 0; i < 300 && (pads < 26 || bloss < 7); i++) {
    const x = LOTUS_BOX.x0 + rnd() * (LOTUS_BOX.x1 - LOTUS_BOX.x0);
    const z = LOTUS_BOX.z0 + rnd() * (LOTUS_BOX.z1 - LOTUS_BOX.z0);
    if (!inPoly(ring, x, z)) continue;
    if (distSeg(x, z, S1.x, S1.z, S2.x, S2.z) < 4) continue;
    if (pads < 26) {
      const g = new T.CircleGeometry(0.35 + rnd() * 0.5, 7);
      g.rotateX(-Math.PI / 2);
      g.translate(x, 0.075 + rnd() * 0.02, z);
      b.add(g, rnd() < 0.5 ? C.padA : C.padB); g.dispose(); pads++;
    } else if (bloss < 7) {
      const g = new T.SphereGeometry(0.16 + rnd() * 0.08, 6, 5);
      g.scale(1, 0.62, 1);
      g.translate(x, 0.16, z);
      b.add(g, rnd() < 0.6 ? C.lotusPink : C.lotusPale); g.dispose(); bloss++;
    }
  }
  return { pads, bloss };
}

// ---------- D. water edge from OSM (probe-corrected trim) ----------
// Per ring segment near the anchor: probe midpoint 2.2 m to both sides, the
// DRY side is inland (fixes the radial-offset artifact base offsetRing has on
// this concave notch). Low coping + cap behind the base kè (offset 3.4/3.4),
// reed tufts at 5.2. Skipped when both sides water/dry, over a carriageway,
// or within 13 m of either causeway landing.
function waterEdge(b, ring, rng) {
  let trims = 0, reeds = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 4 || L > 140) continue;
    const mx = a[0] + dx * 0.5, mz = a[1] + dz * 0.5;
    if (Math.hypot(mx - ANCHOR.x, mz - ANCHOR.z) > 150) continue;
    if (distSeg(mx, mz, S1.x, S1.z, S2.x, S2.z) < 13) continue;
    const ux = dx / L, uz = dz / L;
    let px = -uz, pz = ux;
    const wp = inPoly(ring, mx + px * 2.2, mz + pz * 2.2);
    const wm = inPoly(ring, mx - px * 2.2, mz - pz * 2.2);
    if (wp === wm) continue;                 // both water or both dry -> leave to base
    if (wp) { px = -px; pz = -pz; }          // inland = dry side
    const cx = mx + px * 3.4, cz = mz + pz * 3.4;
    if (!roadClear(cx, cz, 1.0)) continue;
    const ang = angX(ux, uz);
    rb(b, L * 0.96, 0.55, 0.45, cx, 0.275, cz, ang, C.stone);
    rb(b, L * 0.96, 0.1, 0.66, cx, 0.6, cz, ang, C.stoneDark);
    trims++;
    if (L >= 12 && i % 2 === 0) {
      const rx = mx + px * 5.2, rz = mz + pz * 5.2;
      if (roadClear(rx, rz, 1.0)) {
        for (let k = 0; k < 3; k++) {
          const hgt = 1.1 + rng() * 0.7;
          rb(b, 0.07, hgt, 0.07, rx + (rng() - 0.5) * 1.2, hgt / 2, rz + (rng() - 0.5) * 1.2, 0, k % 2 ? C.reedA : C.reedB);
        }
        reeds++;
      }
    }
  }
  return { trims, reeds };
}

// ---------- entry ----------
export function buildPS10WestLake({ THREE, westRing }) {
  T = THREE;
  const ring = westRing;
  if (!ring || ring.length < 8) return null;
  // landing guards: both causeway ends must be dry on the live ring
  if (inPoly(ring, S1.x, S1.z) || inPoly(ring, S2.x, S2.z)) return null;
  const rng = mulberry32(2110); // own stream: buildScenery rng stays base-identical
  const b = new Bkt();
  causeway(b, ring, rng);
  // palms: 2 framing the walk-side approach, 2 flanking the forecourt; each
  // skipped when wet or over a carriageway
  const palmSpots = [[-1534, -2092], [-1533, -2103], [-1608, -2106], [-1612, -2121]];
  let palms = 0;
  for (const [x, z] of palmSpots) {
    if (inPoly(ring, x, z) || !roadClear(x, z, 1.5)) continue;
    palm(b, x, z, 7.5 + rng() * 1.5, rng); palms++;
  }
  const lot = lotus(b, ring, rng);
  const edge = waterEdge(b, ring, rng);
  if (!b.idx.length) return null;
  const geo = bMeshGeo(b);
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.9, metalness: 0 });
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'ps10-mesh';
  const group = new T.Group();
  group.name = 'ps10-westlake';
  group.add(mesh);
  group.userData.ps10 = { palms, ...lot, ...edge, verts: geo.attributes.position.count };
  return group;
}
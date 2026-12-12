// lotte_apron.js — Z18 (WAVE 6): paved apron around the Lotte Center block +
// podium footprint ring for the kit-house obstacle grid.
// Defect verification (data + runtime z18w1, 2026-12-11, pristine play-v4):
//   "missing roads"  NOT real — 189 roads within 250 m of META, the w=4 service
//                     ring hugs the block; no road point lies under the visual
//                     podium (1 segment grazes the invisible collider margin).
//   "neighbours"     NOT real — 289 kit-house instances within 400 m (above the
//                     ~89/tile map average), 0 inside the podium footprint.
//   "pavements"      REAL — street.js gives roads w<6.6 no pavement (W_KERB gate)
//                     and Z01's kerb strip covers 3-4 m only, so the 4 m service
//                     ring around the block leaves bare ground between podium and
//                     road (2-14 m bands). Fix = pave those bands here, block-only.
// Also: the Lotte ring lives in landmarks.json `places`, NOT `items`, so it never
// reached the kit obstacle grid (index.js lmRings) — 1 house instance spawned in
// the collider margin against the plinth; lottePodiumRing() closes that gap.
// New file + 3 hook lines in index.js; street.js untouched (Z01/fp1 territory).
// One merged mesh (mats.pave, top + outer skirt) = +1 draw call on tile t_-9_-1.
import { META } from './landmarks_x/lotte_center.js';

const CX = META.x, CZ = META.z;
const CT = Math.cos(META.ry), ST = Math.sin(META.ry);
const UX = CT, UZ = -ST;   // long-side axis (META.width  dir)
const VX = ST, VZ = CT;    // short-side axis (META.depth dir)
const HL = 59.15, HW = 39.15; // visual podium half-extents (PW=NW-2, PD=ND-2)
const TOP = 0.10;          // apron top y — same step as street.js kerb strips
const STEP = 4.0;          // band subdivision along each side (m)
const MAXEXT = 14.0;       // widest apron band (m)
const MARGIN = 3.0;        // kit-ring margin beyond the podium (m); +CLEAR 0.8
// covers the one house instance z18w1 found at b=41.97 from centre (podium 39.15)
// tile key format = `${i},${j}` (index.js tiles.set), NOT the file name
const KEY = '-9,-1';       // the single tile containing the block + 14 m apron

function corner(a, b) { return [CX + UX * a + VX * b, CZ + UZ * a + VZ * b]; }

// closed ring = podium footprint + MARGIN, for index.js lmRings (kit obstacles)
export function lottePodiumRing() {
  const a = HL + MARGIN, b = HW + MARGIN;
  const c = [corner(a, b), corner(-a, b), corner(-a, -b), corner(a, -b)];
  c.push([c[0][0], c[0][1]]);
  return c;
}

function segDist(px, pz, s) { // point-segment distance; s = [ax,az,bx,bz]
  const dx = s[2] - s[0], dz = s[3] - s[1];
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - s[0]) * dx + (pz - s[1]) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = s[0] + dx * t - px, qz = s[1] + dz * t - pz;
  return Math.hypot(qx, qz);
}

// roads whose carriageway (half-width + 0.6 m verge) could overlap the apron
function roadSegs(data) {
  const out = [];
  for (const r of data.roads || []) {
    const pts = r.pts;
    if (!pts || pts.length < 2) continue;
    const hw = (r.width || 5) / 2 + 0.6;
    for (let k = 0; k < pts.length - 1; k++) {
      const mx = (pts[k][0] + pts[k + 1][0]) / 2, mz = (pts[k][1] + pts[k + 1][1]) / 2;
      if (Math.hypot(mx - CX, mz - CZ) > 130) continue;
      out.push([pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], hw]);
    }
  }
  return out;
}

// outward band width at podium-edge midpoint p: limited by the nearest road
// verge (the apron may not cover a carriageway) and by MAXEXT
function extentAt(segs, px, pz) {
  let c = Infinity;
  for (const s of segs) {
    const d = segDist(px, pz, s) - s[4];
    if (d < c) c = d;
  }
  if (!isFinite(c)) c = MAXEXT;
  return Math.min(MAXEXT, c - 0.3);
}

export function buildLotteApron(THREE, mats, data, key) {
  if (key !== KEY) return [];
  const segs = roadSegs(data);
  const pos = [], nor = [], uvs = [];
  const tri = (a, b, c, n) => {
    for (const p of [a, b, c]) {
      pos.push(p[0], p[1], p[2]);
      nor.push(n[0], n[1], n[2]);
      uvs.push(p[0] / 6, p[2] / 6); // ~6 m texture repeat, matches street.js scale
    }
  };
  const UP = [0, 1, 0];
  const sides = [
    { e: HW, du: 1, n: [VX, VZ], len: HL }, // b=+HW side, outward +v
    { e: -HW, du: 1, n: [-VX, -VZ], len: HL },
    { e: HL, du: 0, n: [UX, UZ], len: HW }, // a=+HL side, outward +u
    { e: -HL, du: 0, n: [-UX, -UZ], len: HW },
  ];
  for (const sd of sides) {
    const n = Math.max(1, Math.round((2 * sd.len) / STEP));
    const dStep = (2 * sd.len) / n;
    for (let i = 0; i < n; i++) {
      const t0 = -sd.len + i * dStep, t1 = t0 + dStep;
      const p = sd.du ? corner(t0, sd.e) : corner(sd.e, t0);
      const q = sd.du ? corner(t1, sd.e) : corner(sd.e, t1);
      const ext = extentAt(segs, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      if (ext < 0.6) continue; // road touches the podium here → leave bare
      const s = [p[0] + sd.n[0] * ext, p[1] + sd.n[1] * ext];
      const r = [q[0] + sd.n[0] * ext, q[1] + sd.n[1] * ext];
      const pt = [p[0], TOP, p[1]], qt = [q[0], TOP, q[1]];
      const st = [s[0], TOP, s[1]], rt = [r[0], TOP, r[1]];
      const sb = [s[0], 0, s[1]], rb = [r[0], 0, r[1]];
      tri(pt, qt, rt, UP); tri(pt, rt, st, UP);           // top face
      tri(st, rt, rb, [sd.n[0], 0, sd.n[1]]);             // outer skirt
      tri(st, rb, sb, [sd.n[0], 0, sd.n[1]]);
    }
  }
  if (!pos.length) return [];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const mesh = new THREE.Mesh(g, mats.pave);
  mesh.name = 'lotteApron';
  mesh.receiveShadow = true;
  return [mesh];
}
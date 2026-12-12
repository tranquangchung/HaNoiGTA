// qs07_osm_roofs.js — QS07 (wave 46): OSM roof:shape caps, audit-and-fix.
//
// Audit (int/v10, 2026-12-12): 1853/1853 OSM-tagged buildings baked faithfully
// (levels 0 mismatch, height 0 mismatch), but the bake never extracted
// roof:shape — every tagged building renders flat-topped (parapet / tôn plate).
// This per-tile pass adds pitched caps for the audited eligible set (6
// buildings on 4 tiles = 4 draws): saltbox, mansard, gabled, hipped.
//
// Safety: caps are matched to RUNTIME rings (ring[0] on the 0.1 grid, then
// centroid+nv+kind+levels fallback) and built on the ring actually present —
// buildings shrunk/shifted by road clearance still get a fitted cap; buildings
// dropped/restyled by earlier passes (state zones, civic, villa, icon hides,
// zoning) never match, so no cap floats over absent geometry. Heights are
// recomputed with houses.js block/shed rules and must agree with the baked
// data (±0.05 m) or the cap is skipped. One merged mesh per tile, one draw.
import { QS07_ROOFS } from './qs07_roofs_data.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SHED = new Set(['shed', 'garage', 'roof', 'hut']);
const ROOF_TILE = [0x8a5a42, 0x9a6a4a, 0x75685c, 0xa05840]; // weathered tiles, as houses.js
const ROOF_TON = [0x7a8288, 0x8a9298, 0x6e767c];            // corrugated tone for sheds / saltbox
function rgb(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)); }
let mat = null;

// ---- accumulator: kit.js finish() format (non-indexed pos/normal/color/uv)
function acc() { return { p: [], n: [], c: [], u: [] }; }
function tri(A, p0, p1, p2, n, c, uv) {
  const ps = [p0, p1, p2], us = uv || [[0, 0], [1, 0], [0.5, 1]];
  for (let i = 0; i < 3; i++) {
    A.p.push(ps[i][0], ps[i][1], ps[i][2]); A.n.push(n[0], n[1], n[2]);
    A.c.push(c[0], c[1], c[2]); A.u.push(us[i][0], us[i][1]);
  }
}
// One face (3 or 4 pts); normal oriented AWAY from ref (building centre at eave height).
function face(A, pts, ref, c) {
  const e1 = [pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]];
  const e2 = [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]];
  let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const ln = Math.hypot(n[0], n[1], n[2]); if (ln < 1e-9) return; // degenerate: skip
  n = [n[0] / ln, n[1] / ln, n[2] / ln];
  let ps = pts, fx = 0, fy = 0, fz = 0;
  for (const p of pts) { fx += p[0]; fy += p[1]; fz += p[2]; }
  fx /= pts.length; fy /= pts.length; fz /= pts.length;
  if (n[0] * (fx - ref[0]) + n[1] * (fy - ref[1]) + n[2] * (fz - ref[2]) < 0) {
    n = [-n[0], -n[1], -n[2]]; ps = pts.slice().reverse();
  }
  if (ps.length === 4) {
    tri(A, ps[0], ps[1], ps[2], n, c, [[0, 0], [1, 0], [1, 1]]);
    tri(A, ps[0], ps[2], ps[3], n, c, [[0, 0], [1, 1], [0, 1]]);
  } else tri(A, ps[0], ps[1], ps[2], n, c);
}
function finish(THREE, A) {
  if (!A.p.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  return g;
}

// ---- footprint math
function centroid(ring) { let x = 0, z = 0; for (const p of ring) { x += p[0]; z += p[1]; } return { x: x / ring.length, z: z / ring.length }; }
function ringArea(ring) { let s = 0; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
function hull(ring) { // Andrew monotone chain, CCW
  const pts = ring.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  const up = [];
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop();
  return lo.concat(up);
}
// Minimum-area enclosing rectangle (rotating calipers over hull edges).
// a = LONG axis (ridge direction), b = short; ha/hb = half spans from centre.
function minRect(h) {
  let best = null, bestA = Infinity;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length];
    const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez); if (L < 1e-9) continue;
    const ux = ex / L, uz = ez / L, vx = -uz, vz = ux;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of h) {
      const du = (p[0] - a[0]) * ux + (p[1] - a[1]) * uz, dv = (p[0] - a[0]) * vx + (p[1] - a[1]) * vz;
      if (du < u0) u0 = du; if (du > u1) u1 = du; if (dv < v0) v0 = dv; if (dv > v1) v1 = dv;
    }
    const A = (u1 - u0) * (v1 - v0);
    if (A < bestA) { bestA = A; best = { a, ux, uz, vx, vz, u0, u1, v0, v1 }; }
  }
  if (!best) return null;
  const B = best, mu = (B.u0 + B.u1) / 2, mv = (B.v0 + B.v1) / 2;
  const cx = B.a[0] + mu * B.ux + mv * B.vx, cz = B.a[1] + mu * B.uz + mv * B.vz;
  const su = B.u1 - B.u0, sv = B.v1 - B.v0;
  if (su >= sv) return { cx, cz, ax: B.ux, az: B.uz, bx: B.vx, bz: B.vz, ha: su / 2, hb: sv / 2 };
  return { cx, cz, ax: B.vx, az: B.vz, bx: -B.ux, bz: -B.uz, ha: sv / 2, hb: su / 2 };
}

// ---- cap shapes. All sit on the eave plane y0 above the existing flat top;
// P(u, v, y) maps rect-local (u along long axis a, v along short axis b) to world.
function skirt(A, P, EA, EB, y0, ref, dk) { // fascia band hiding the parapet / tôn plate edge
  const sk = 0.34;
  const ec = [[EA, EB], [-EA, EB], [-EA, -EB], [EA, -EB]];
  for (let i = 0; i < 4; i++) {
    const [u1, v1] = ec[i], [u2, v2] = ec[(i + 1) % 4];
    face(A, [P(u1, v1, y0), P(u2, v2, y0), P(u2, v2, y0 - sk), P(u1, v1, y0 - sk)], ref, dk);
  }
}
function gableCap(A, P, r, EA, EB, y0, rise, col, dk, ref, hip) {
  const rf = hip ? Math.max(0.06, Math.min(0.85, ((r.ha - r.hb) / Math.max(r.ha, 0.01)) * 0.9)) : 1;
  const hr = EA * rf, ry = y0 + rise;
  face(A, [P(EA, EB, y0), P(-EA, EB, y0), P(-hr, 0, ry), P(hr, 0, ry)], ref, col);    // slope +v
  face(A, [P(-EA, -EB, y0), P(EA, -EB, y0), P(hr, 0, ry), P(-hr, 0, ry)], ref, col);  // slope -v
  face(A, [P(EA, -EB, y0), P(EA, EB, y0), P(hr, 0, ry)], ref, dk);                    // end +u
  face(A, [P(-EA, EB, y0), P(-EA, -EB, y0), P(-hr, 0, ry)], ref, dk);                 // end -u
}
function saltboxCap(A, P, EA, EB, y0, rise, col, dk, ref) {
  const vr = -0.40 * EB, ry = y0 + rise; // ridge offset to one side: long shallow + short steep slope
  face(A, [P(EA, EB, y0), P(-EA, EB, y0), P(-EA, vr, ry), P(EA, vr, ry)], ref, col);
  face(A, [P(-EA, -EB, y0), P(EA, -EB, y0), P(EA, vr, ry), P(-EA, vr, ry)], ref, col);
  face(A, [P(EA, -EB, y0), P(EA, EB, y0), P(EA, vr, ry)], ref, dk);                   // asymmetric gable ends
  face(A, [P(-EA, EB, y0), P(-EA, -EB, y0), P(-EA, vr, ry)], ref, dk);
}
function mansardCap(A, P, EA, EB, y0, rise, col, ref) {
  const r1 = 0.62 * rise, r2 = 0.38 * rise; // steep lower band, shallow upper band
  let i1 = r1 * 0.53, i2 = i1 + r2 * 1.43;
  const maxI = Math.min(EA, EB) * 0.55; if (i2 > maxI) { const s = maxI / i2; i1 *= s; i2 *= s; }
  const y1 = y0 + r1, y2 = y0 + rise;
  const mA = EA - i1, mB = EB - i1, dA = EA - i2, dB = EB - i2;
  // lower band: eave -> mid at y1 (4 trapezoids meeting on hip corners)
  face(A, [P(EA, -EB, y0), P(EA, EB, y0), P(mA, mB, y1), P(mA, -mB, y1)], ref, col);
  face(A, [P(-EA, EB, y0), P(-EA, -EB, y0), P(-mA, -mB, y1), P(-mA, mB, y1)], ref, col);
  face(A, [P(-EA, EB, y0), P(EA, EB, y0), P(mA, mB, y1), P(-mA, mB, y1)], ref, col);
  face(A, [P(EA, -EB, y0), P(-EA, -EB, y0), P(-mA, -mB, y1), P(mA, -mB, y1)], ref, col);
  // upper band: mid -> deck at y2
  face(A, [P(mA, -mB, y1), P(mA, mB, y1), P(dA, dB, y2), P(dA, -dB, y2)], ref, col);
  face(A, [P(-mA, mB, y1), P(-mA, -mB, y1), P(-dA, -dB, y2), P(-dA, dB, y2)], ref, col);
  face(A, [P(-mA, mB, y1), P(mA, mB, y1), P(dA, dB, y2), P(-dA, dB, y2)], ref, col);
  face(A, [P(mA, -mB, y1), P(-mA, -mB, y1), P(-dA, -dB, y2), P(dA, -dB, y2)], ref, col);
  // top deck (flat, slightly weathered)
  face(A, [P(-dA, -dB, y2), P(dA, -dB, y2), P(dA, dB, y2), P(-dA, dB, y2)], ref,
    [col[0] * 0.88, col[1] * 0.88, col[2] * 0.88]);
}

function capGeo(A, e, ring, H, kind) {
  const h = hull(ring); if (h.length < 3) return false;
  const r = minRect(h); if (!r) return false;
  const shed = SHED.has(kind);
  const ov = shed ? 0.45 : 0.35;
  const y0 = shed ? H + 0.10 : H + 0.62; // above the tôn plate / parapet top (H+0.57)
  const minspan = 2 * Math.min(r.ha, r.hb);
  const base = shed ? Math.min(2.2, Math.max(1.0, 0.14 * minspan))
                    : Math.min(3.4, Math.max(1.2, 0.18 * minspan));
  const ton = shed || e.shape === 'saltbox';
  const pal = ton ? ROOF_TON : ROOF_TILE;
  const col = rgb(pal[Math.abs(e.id) % pal.length]);
  const dk = [col[0] * 0.74, col[1] * 0.74, col[2] * 0.74];
  const EA = r.ha + ov, EB = r.hb + ov;
  const ref = [r.cx, y0, r.cz];
  const P = (u, v, y) => [r.cx + u * r.ax + v * r.bx, y, r.cz + u * r.az + v * r.bz];
  skirt(A, P, EA, EB, y0, ref, dk);
  if (e.shape === 'mansard') mansardCap(A, P, EA, EB, y0, base, col, ref);
  else if (e.shape === 'saltbox') saltboxCap(A, P, EA, EB, y0, base * 1.35, col, dk, ref);
  else if (e.shape === 'gabled') gableCap(A, P, r, EA, EB, y0, base, col, dk, ref, false);
  else if (e.shape === 'hipped' || e.shape === 'pyramidal') gableCap(A, P, r, EA, EB, y0, base, col, dk, ref, true);
  else return false; // flat / cone / dome / unknown: the existing flat top stays
  return true;
}

// ---- runtime matching: ring[0] exact (0.1 grid), then centroid + nv + kind + levels
function matchCap(b) {
  const r0 = b.ring[0];
  for (const e of QS07_ROOFS)
    if (Math.abs(r0[0] - e.r0[0]) < 0.05 && Math.abs(r0[1] - e.r0[1]) < 0.05) return e;
  const c = centroid(b.ring), kind = b.kind || 'yes';
  for (const e of QS07_ROOFS)
    if (Math.abs(c.x - e.c[0]) < 1.5 && Math.abs(c.z - e.c[1]) < 1.5 &&
        b.ring.length === e.nv && kind === e.kind && (b.levels || 0) === (e.lv || 0)) return e;
  return null;
}

// Per-tile pass: ONE merged mesh (one draw) for every audited building present
// in this tile's bData. Called from buildTileMeshes after zoneVillaPass and
// BEFORE houseMeshesGen, so it sees exactly the buildings houses.js will draw.
export function qs07RoofPass(THREE, group, meshes, bData) {
  const list = (bData && bData.buildings) || [];
  const diag = { matched: [], why: [] }; // QS07 gate diagnostics (browser only)
  if (!list.length) return 0;
  const geos = []; let n = 0;
  for (const b of list) {
    if (!b.ring || b.ring.length < 3) continue;
    const e = matchCap(b); if (!e) continue;
    const kind = b.kind || 'yes';
    if (b.forceStyle === 'tube') { diag.why.push([e.id, 'tube']); continue; } // tube restyle owns the roofline
    const shed = SHED.has(kind);
    const isBlock = !shed && (ringArea(b.ring) > 600 || (b.levels || 3) > 7);
    if (!shed && !isBlock) { diag.why.push([e.id, 'notblock']); continue; } // nhà ống floors are random: height not fixed
    // houses.js deterministic height (pickFloors block/shed rules) — must agree
    const lv = Math.max(1, Math.round(b.levels || (b.h || 10) / 3.2));
    const floors = shed ? 1 : Math.max(2, Math.min(9, lv));
    const H = 3.2 + (floors - 1) * 3.3;
    if (floors !== e.floors || kind !== e.kind || Math.abs(H - e.H) > 0.05) { diag.why.push([e.id, 'h', kind, +H.toFixed(2), e.H, floors, e.floors]); continue; }
    const A = acc();
    if (!capGeo(A, e, b.ring, H, kind)) { diag.why.push([e.id, 'capgeo']); continue; }
    const g = finish(THREE, A); if (!g) continue;
    geos.push(g); n++; diag.matched.push(e.id);
  }
  // why did an audited entry find no building in THIS tile? (nearest centroid <40 m = mutated/kept, else filtered/dropped)
  const seen = new Set(diag.matched); for (const w of diag.why) seen.add(w[0]);
  for (const e of QS07_ROOFS) {
    if (seen.has(e.id)) continue;
    let bd = 1e9, bb = null;
    for (const b of list) {
      if (!b.ring || b.ring.length < 3) continue;
      const c = centroid(b.ring);
      const d = Math.hypot(c.x - e.c[0], c.z - e.c[1]);
      if (d < bd) { bd = d; bb = b; }
    }
    if (bb && bd < 40) {
      const c = centroid(bb.ring);
      diag.why.push([e.id, 'near', +bd.toFixed(2), bb.kind || 'yes', bb.levels || 0, bb.ring.length, +(c.x - e.c[0]).toFixed(2), +(c.z - e.c[1]).toFixed(2)]);
    } else diag.why.push([e.id, 'absent', bb ? +bd.toFixed(0) : -1]);
  }
  if (typeof window !== 'undefined') (window.__qs07 = window.__qs07 || []).push(diag);
  if (!geos.length) return 0;
  let g = geos[0];
  if (geos.length > 1) { g = mergeGeometries(geos, false); for (const q of geos) q.dispose(); }
  if (!g) return 0;
  if (!mat) mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const me = new THREE.Mesh(g, mat);
  me.name = 'qs07-roof'; me.castShadow = me.receiveShadow = true; me.frustumCulled = false;
  group.add(me); meshes.push(me);
  return n;
}
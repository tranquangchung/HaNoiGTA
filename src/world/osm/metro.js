// MP07 — WAVE 17 metro viaducts: 2A Cat Linh–Ha Dong + T3 Nhon–Hanoi through the
// map box on real alignments (offline-placed: /tmp/mp07/place.cjs -> metro_data.js).
// Visual ONLY: no colliders, no mission hooks, noCast (shadow-pass draws stay 0,
// total +2 draw calls). house_kit idiom (ga_hanoi_station.js): accumulator +
// auto-winding quads + material singleton. One merged mesh per line.
import { METRO } from './metro_data.js';

const C = {
  conc: [0.60, 0.59, 0.56], concDk: [0.47, 0.46, 0.43], parapet: [0.66, 0.65, 0.61],
  pier: [0.55, 0.54, 0.51], cap: [0.44, 0.43, 0.41], cream: [0.82, 0.78, 0.68],
  creamDk: [0.70, 0.66, 0.56], dark: [0.13, 0.15, 0.17], roof: [0.33, 0.31, 0.29],
};
// deck half-width, parapet height, parapet thickness, girder depth (soffit = y-GD)
const W = 4.75, PH = 1.1, PT = 0.4, GD = 2.5;

function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
// rotated solid (yaw rad; local +X -> (co,0,si) in x/z): top + 4 sides [+ bottom]
function boxR(A, cx, y0, cz, w, h, d, yr, c, bot) {
  const co = Math.cos(yr), si = Math.sin(yr);
  const hw = w / 2, hd = d / 2, y1 = y0 + h;
  const L = (lx, lz, y) => [cx + lx * co - lz * si, y, cz + lx * si + lz * co];
  const P = (lx, lz, y) => L(lx, lz, y);
  const b = [P(-hw, -hd, y1), P(hw, -hd, y1), P(hw, hd, y1), P(-hw, hd, y1)];
  const B = [P(-hw, -hd, y0), P(hw, -hd, y0), P(hw, hd, y0), P(-hw, hd, y0)];
  q(A, b[0], b[1], b[2], b[3], 0, 1, 0, c);
  const ns = [[si, -co], [co, si], [-si, co], [-co, -si]]; // outward, edges 0..3
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    q(A, B[i], B[j], b[j], b[i], ns[i][0], 0, ns[i][1], c);
  }
  if (bot) q(A, B[0], B[3], B[2], B[1], 0, -1, 0, c);
}
// tapered square column, base b0 -> top b1, exact per-face normals
function pierCol(A, x, z, yr, y0, y1, b0, b1, c) {
  const co = Math.cos(yr), si = Math.sin(yr);
  const L = (lx, lz, y) => [x + lx * co - lz * si, y, z + lx * si + lz * co];
  const hb = b0 / 2, ht = b1 / 2;
  const bo = [L(-hb, -hb, y0), L(hb, -hb, y0), L(hb, hb, y0), L(-hb, hb, y0)];
  const to = [L(-ht, -ht, y1), L(ht, -ht, y1), L(ht, ht, y1), L(-ht, ht, y1)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const e1 = [bo[j][0] - bo[i][0], bo[j][1] - bo[i][1], bo[j][2] - bo[i][2]];
    const e2 = [to[i][0] - bo[i][0], to[i][1] - bo[i][1], to[i][2] - bo[i][2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const fx = (bo[i][0] + bo[j][0]) / 2 - x, fz = (bo[i][2] + bo[j][2]) / 2 - z;
    const sgn = n[0] * fx + n[2] * fz < 0 ? -1 : 1;
    const ln = (Math.hypot(n[0], n[1], n[2]) || 1);
    q(A, bo[i], bo[j], to[j], to[i], sgn * n[0] / ln, sgn * n[1] / ln, sgn * n[2] / ln, c);
  }
}
// deck ribbon: top, soffit, fascia + line-colour stripe + parapet (outer+top) per side
function deckLine(A, line, lc) {
  const D = line.deck, n = D.length;
  for (let i = 0; i + 1 < n; i++) {
    const a = D[i], b = D[i + 1];
    let tx = b[0] - a[0], tz = b[2] - a[2];
    const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    const px = -tz, pz = tx;
    const ya = a[1], yb = b[1];
    const aL = [a[0] + px * W, a[2] + pz * W], aR = [a[0] - px * W, a[2] - pz * W];
    const bL = [b[0] + px * W, b[2] + pz * W], bR = [b[0] - px * W, b[2] - pz * W];
    q(A, [aL[0], ya, aL[1]], [aR[0], ya, aR[1]], [bR[0], yb, bR[1]], [bL[0], yb, bL[1]], 0, 1, 0, C.conc);
    q(A, [aL[0], ya - GD, aL[1]], [bL[0], yb - GD, bL[1]], [bR[0], yb - GD, bR[1]], [aR[0], ya - GD, aR[1]], 0, -1, 0, C.concDk);
    for (const s of [1, -1]) {
      const sx = px * s, sz = pz * s;
      const e0 = s > 0 ? aL : aR, e1 = s > 0 ? bL : bR;
      q(A, [e0[0], ya, e0[1]], [e1[0], yb, e1[1]], [e1[0], yb - GD, e1[1]], [e0[0], ya - GD, e0[1]], sx, 0, sz, C.conc);
      const o = 0.06; // stripe proud of the fascia, girder band 0.55..1.15 below deck
      q(A, [e0[0] + sx * o, ya - 0.55, e0[1] + sz * o], [e1[0] + sx * o, yb - 0.55, e1[1] + sz * o],
        [e1[0] + sx * o, yb - 1.15, e1[1] + sz * o], [e0[0] + sx * o, ya - 1.15, e0[1] + sz * o], sx, 0, sz, lc);
      q(A, [e0[0], ya, e0[1]], [e1[0], yb, e1[1]], [e1[0], yb + PH, e1[1]], [e0[0], ya + PH, e0[1]], sx, 0, sz, C.parapet);
      q(A, [e0[0], ya + PH, e0[1]], [e1[0], yb + PH, e1[1]],
        [e1[0] - sx * PT, yb + PH, e1[1] - sz * PT], [e0[0] - sx * PT, ya + PH, e0[1] - sz * PT], 0, 1, 0, C.parapet);
    }
  }
}
function dressLine(A, line, lc) {
  for (const [x, z, yawD, topY] of line.piers) {
    const yr = yawD * Math.PI / 180;
    pierCol(A, x, z, yr, 0, topY, 2.4, 1.9, C.pier);
    boxR(A, x, topY, z, 1.6, 0.8, 7.5, yr, C.cap, true); // cap beam to soffit
  }
  for (const st of line.stations) {
    if (st.pass) continue; // 2A stations are pass-through inside the existing halls
    const yr = st.yaw * Math.PI / 180;
    boxR(A, st.x, st.floorY, st.z, st.len, 9, st.wid, yr, C.cream);
    boxR(A, st.x, st.floorY + 9, st.z, st.len + 2.4, 0.7, st.wid + 2.4, yr, C.roof);
    boxR(A, st.x, st.floorY + 3.2, st.z, st.len - 6, 2.6, st.wid + 0.3, yr, C.dark);
  }
  for (const [x, z, yawD, w, d, h] of line.cores) {
    const yr = yawD * Math.PI / 180;
    boxR(A, x, 0, z, w, h, d, yr, C.creamDk);
    boxR(A, x, h - 1.2, z, w + 0.3, 1.2, d + 0.3, yr, lc); // line-colour crown band
  }
  for (const [x, z, yawD, h] of line.ends) {
    const yr = yawD * Math.PI / 180;
    boxR(A, x, 0, z, 8, h, 12, yr, C.conc); // end abutment, ground -> soffit
  }
}

let _mat = null;
export function buildMetro(THREE) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    if (!_mat) _mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
    const group = new THREE.Group();
    group.name = 'metro';
    let tris = 0;
    for (const line of METRO.lines) {
      const lc = [((line.color >> 16) & 255) / 255, ((line.color >> 8) & 255) / 255, (line.color & 255) / 255];
      const A = acc();
      deckLine(A, line, lc);
      dressLine(A, line, lc);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
      const m = new THREE.Mesh(g, _mat);
      m.name = 'metro-' + line.id;
      m.userData.noCast = true;
      group.add(m);
      tris += A.p.length / 9;
    }
    return { group, tris };
  } catch (e) { console.warn('metro build failed:', e && e.message); return null; }
}
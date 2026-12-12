// central_circus.js — BACKLOG WAVE 7 K07: Rạp xiếc Trung ương (Vietnam National
// Circus, Tran Nhan Tong street, Ba Dinh), hand-built for ?map=osm.
// Anchor: landmarks.json places[96] {name "Rạp xiếc Trung ương", kind theatre,
// 25-pt near-circular ring, extent x[-1072.7,-1022.2] z[1310,1360.1], a=1970,
// lv:0, h:0} — h:0 = data-only stand-in, real geometry missing (lead ruling
// 2026-12-11: a data ring+name IS an anchor; build new file; the ENTRIES line
// rides the lead registry batch). Centre = ring bbox centre (-1047.45,
// 1335.05) -> META (-1047.5, 1335.1); inside MAP LIMIT (x -4935..1818,
// z -5108..2079). Ring is near-circular (50.5 x 50.1 m) -> circular drum +
// dome, drum r 24.5, dome rim r 25.2, apex y 19.5, finial to y 21.0 = META
// height. Facing is an estimate (ring is symmetric; the street face is not
// derivable from the point data): ry=0, front=+Z, entrance porch on +Z.
// Porch/canopy/step overhang the META footprint by ~3 m (+Z) — structural
// overhang, not a sizing defect (keangnam_landmark_72 /
// national_convention_centre precedent, landmarks_x/index.js I03 note);
// collider covers the body.
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
export const META = {
  id: 'central_circus',
  name: 'Rạp xiếc Trung ương',
  x: -1047.5, z: 1335.1, ry: 0,
  width: 50.5, depth: 50.1, height: 21,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const TAU = Math.PI * 2;
const C = {
  cream: [0.84, 0.79, 0.68], white: [0.90, 0.88, 0.82], stone: [0.66, 0.64, 0.60],
  red: [0.52, 0.17, 0.13], darkRed: [0.42, 0.13, 0.10], glass: [0.15, 0.20, 0.24],
  dark: [0.12, 0.11, 0.10], iron: [0.55, 0.56, 0.58], yellow: [0.85, 0.65, 0.13],
  // Y16 (fp3) grounds shading
  leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17], trunk: [0.35, 0.26, 0.18],
};
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// cylinder side wall: seg outward-facing quads at radius r, y0..y0+h
function cylW(A, y0, h, r, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU, am = (a0 + a1) / 2;
    q(A, [r * Math.cos(a0), y0, r * Math.sin(a0)], [r * Math.cos(a1), y0, r * Math.sin(a1)],
      [r * Math.cos(a1), y0 + h, r * Math.sin(a1)], [r * Math.cos(a0), y0 + h, r * Math.sin(a0)],
      Math.cos(am), 0, Math.sin(am), c);
  }
}
// horizontal annulus cap at height y, ri..ro, seg quads, normal up
function ring(A, y, ri, ro, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
    q(A, [ri * Math.cos(a0), y, ri * Math.sin(a0)], [ro * Math.cos(a0), y, ro * Math.sin(a0)],
      [ro * Math.cos(a1), y, ro * Math.sin(a1)], [ri * Math.cos(a1), y, ri * Math.sin(a1)], 0, 1, 0, c);
  }
}
// cone/dome: rim radius r at y0 to apex y0+h, seg triangles
function cone(A, y0, r, h, seg, c) {
  const L = Math.hypot(r, h) || 1, ny = h / L, nr = r / L;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU, am = (a0 + a1) / 2;
    tri(A, [r * Math.cos(a0), y0, r * Math.sin(a0)], [r * Math.cos(a1), y0, r * Math.sin(a1)],
      [0, y0 + h, 0], nr * Math.cos(am), ny, nr * Math.sin(am), c);
  }
}
// vertical relief quad on a cylinder surface at angle a (chord w, y0..y1)
function relief(A, a, r, w, y0, y1, c) {
  const tx = -Math.sin(a), tz = Math.cos(a);
  const cx = r * Math.cos(a), cz = r * Math.sin(a);
  q(A, [cx - tx * w / 2, y0, cz - tz * w / 2], [cx + tx * w / 2, y0, cz + tz * w / 2],
    [cx + tx * w / 2, y1, cz + tz * w / 2], [cx - tx * w / 2, y1, cz - tz * w / 2],
    Math.cos(a), 0, Math.sin(a), c);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    const SEG = 32;
    // stone podium step, cream drum, white cornice, red dome + finial
    cylW(A, 0, 0.6, 25.2, SEG, C.stone);
    ring(A, 0.6, 24.5, 25.2, SEG, C.stone);
    cylW(A, 0.6, 9.9, 24.5, SEG, C.cream);            // drum y 0.6..10.5
    cylW(A, 10.5, 0.5, 25.0, SEG, C.white);           // cornice y 10.5..11.0
    ring(A, 11.0, 24.5, 25.0, SEG, C.white);
    cone(A, 11.0, 25.2, 8.5, SEG, C.red);             // dome rim y11 -> apex 19.5
    cylW(A, 19.5, 0.9, 0.35, 8, C.iron);              // finial 19.5..20.4
    cone(A, 20.4, 0.5, 0.6, 8, C.darkRed);            // tip to y 21.0 = META height
    // pilaster reliefs + window slits around the drum; entrance sector skipped
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const da = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
      if (Math.abs(da) < 0.42) continue;              // front sector -> porch
      relief(A, a, 24.62, 1.1, 0.6, 10.5, C.white);   // pilaster
      relief(A, a + TAU / 32, 24.62, 1.5, 5.6, 8.6, C.glass); // window between
    }
    // entrance porch (+Z): body, canopy, door, step, 2 flag poles
    boxT(A, 0, 0, 26.0, 12, 6.5, 4.0, C.cream);       // z 24..28
    boxT(A, 0, 6.5, 26.4, 14, 0.45, 5.2, C.white);    // canopy
    q(A, [-2.2, 0, 28.06], [2.2, 0, 28.06], [2.2, 4.6, 28.06], [-2.2, 4.6, 28.06], 0, 0, 1, C.dark);
    boxT(A, 0, 0, 28.8, 14, 0.3, 1.6, C.stone);       // step
    for (const fx of [-8.5, 8.5]) {
      boxT(A, fx, 0, 27.2, 0.3, 8.5, 0.3, C.iron);
      q(A, [fx + 0.15, 8.3, 27.3], [fx + 2.2, 7.95, 27.3], [fx + 2.2, 7.1, 27.3], [fx + 0.15, 7.45, 27.3], 0, 0, 1, C.red);
      q(A, [fx + 0.5, 7.92, 27.36], [fx + 1.0, 7.82, 27.36], [fx + 1.0, 7.45, 27.36], [fx + 0.5, 7.55, 27.36], 0, 0, 1, C.yellow);
    }
    // --- Y16 (fp3) realism pass: 4 shade trees ringing the podium at r ~31 m,
    // clear of the porch (front sector) and the flag poles; insertion-only ---
    for (const [tx, tz] of [[30, 12], [-30, 12], [26, -18], [-26, -18]]) tree(A, tx, tz, 3.4);
    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = META.id;
      group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
    }
    return { group, tris };
  } catch (e) { return null; }
}

// Y16 (fp3): shade tree, trunk + 2 canopy boxes, base at ground y=0
function tree(A, x, z, s) {
  const t = 2.6 * s / 3.2;
  boxT(A, x, 0, z, 0.5, t, 0.5, C.trunk);
  boxT(A, x, t, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, t + 1.3 * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
}

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  return g;
}
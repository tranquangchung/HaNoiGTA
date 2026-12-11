// kim_ma_theatre.js — BACKLOG WAVE 7 K23: Nhà hát Kim Mã (Kim Ma Theatre),
// hand-built for ?map=osm. Anchor: landmarks.json places[175] {name "Nhà hát
// Kim Mã", kind theatre, 12-pt notched ring, extent x[-2642.4,-2598.5]
// z[-344.8,-297], a=1868, lv:3, h:0} — h:0 = no authored height; the lv:3
// stand-in renders ~9.9 m (places.js h = lv*3.3) until this file hides it via
// lmxHit (src/world/osm/index.js:265-270). Task text says "360 Kim Ma"; the
// ring is canon (lead ruling 2026-12-11: canon wins + 1-line discrepancy note
// in done.txt). Centre = ring bbox centre (-2620.45, -320.9) -> META
// (-2620.5, -320.9); inside MAP LIMIT (x -4935..1818, z -5108..2079).
// Footprint = 3 masses matching the ring: main hall (local x -21.7..+16.3,
// z -23.35..+16.15), south foyer annex (x -12.8..+2.2, z +16.35..+23.85),
// east wing (x +16..+22, z -18.2..+15.8). The ring's SE diagonal chamfer
// (ring p4->p5) and small NE steps are simplified away. Facing is an estimate
// (the street side is not derivable from the ring data): ry=0, front=+Z =
// foyer-entrance side. Porch/canopy/step overhang ~3.5 m beyond +Z —
// structural overhang, not a sizing defect (index.js I03 precedent);
// collider covers the body. Height: main hall hip peak ~13.25 = META 13.5
// (lv:3 -> three window rows).
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
export const META = {
  id: 'kim_ma_theatre',
  name: 'Nhà hát Kim Mã',
  x: -2620.5, z: -320.9, ry: 0,
  width: 43.9, depth: 47.8, height: 13.5,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  cream: [0.84, 0.79, 0.68], white: [0.90, 0.88, 0.82], stone: [0.66, 0.64, 0.60],
  tile: [0.48, 0.26, 0.20], glass: [0.15, 0.20, 0.24], dark: [0.12, 0.11, 0.10],
  iron: [0.55, 0.56, 0.58], red: [0.68, 0.16, 0.12],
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
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// hipped roof: eave rect w x d at y0 (+ov overhang); ridge along X of
// half-length rx=(w/2+ov)*rf at y0+rh; 2 trapezoid slopes + 2 end triangles
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
function hip(A, cx, y0, cz, w, d, rh, rf, ov, cT) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh, rx = (w / 2 + ov) * rf;
  const Lz = Math.hypot(z1 - cz, rh) || 1, nyz = (z1 - cz) / Lz, nzz = rh / Lz;
  const Lx = Math.hypot(x1 - cx - rx, rh) || 1, nx = (x1 - cx - rx) / Lx, nyx = rh / Lx;
  q(A, [x0, y0, z1], [x1, y0, z1], [cx + rx, yr, cz], [cx - rx, yr, cz], 0, nyz, nzz, cT);
  q(A, [x1, y0, z0], [x0, y0, z0], [cx - rx, yr, cz], [cx + rx, yr, cz], 0, nyz, -nzz, cT);
  tri(A, [x1, y0, z1], [x1, y0, z0], [cx + rx, yr, cz], nx, nyx, 0, cT);
  tri(A, [x0, y0, z0], [x0, y0, z1], [cx - rx, yr, cz], -nx, nyx, 0, cT);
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

    // main hall: plinth, cream body, white bands, low dark-tile hip roof
    boxT(A, -2.7, 0, -3.6, 38.6, 0.5, 40.1, C.stone);           // plinth 0..0.5
    boxT(A, -2.7, 0.5, -3.6, 38, 10.0, 39.5, C.cream);          // body 0.5..10.5
    boxT(A, -2.7, 4.0, -3.6, 38.3, 0.3, 39.8, C.white);         // mid band
    boxT(A, -2.7, 10.2, -3.6, 38.4, 0.35, 39.9, C.white);       // cornice
    hip(A, -2.7, 10.55, -3.6, 38.4, 39.9, 2.7, 0.45, 0.5, C.tile); // peak ~13.25
    // south foyer annex + flat roof slab
    boxT(A, -5.3, 0, 20.1, 15, 7.5, 7.5, C.cream);
    boxT(A, -5.3, 7.5, 20.1, 15.6, 0.4, 8.1, C.white);
    // east wing + low hip roof
    boxT(A, 19, 0, -1.2, 6, 8.5, 34, C.cream);
    hip(A, 19, 8.5, -1.2, 6, 34, 1.5, 0.3, 0.3, C.tile);        // peak 10

    // windows: main hall north facade 3 rows x 9 + west flank 3 x 8 (lv:3)
    for (let r = 0; r < 3; r++) {
      const y0 = 1.4 + r * 3.2, y1 = y0 + 1.9;
      for (let i = 0; i < 9; i++) {
        const wx = -19.5 + i * 4.2;
        q(A, [wx - 0.9, y0, -23.42], [wx + 0.9, y0, -23.42], [wx + 0.9, y1, -23.42], [wx - 0.9, y1, -23.42], 0, 0, -1, C.glass);
      }
      for (let i = 0; i < 8; i++) {
        const wz = -20 + i * 4.6;
        q(A, [-21.77, y0, wz - 0.9], [-21.77, y0, wz + 0.9], [-21.77, y1, wz + 0.9], [-21.77, y1, wz - 0.9], -1, 0, 0, C.glass);
      }
    }
    // east wing east face 2 rows x 8
    for (let r = 0; r < 2; r++) {
      const y0 = 1.4 + r * 3.4, y1 = y0 + 1.9;
      for (let i = 0; i < 8; i++) {
        const wz = -15 + i * 4.2;
        q(A, [22.07, y0, wz - 0.8], [22.07, y0, wz + 0.8], [22.07, y1, wz + 0.8], [22.07, y1, wz - 0.8], 1, 0, 0, C.glass);
      }
    }
    // foyer entrance (+Z front): porch, canopy, door, step, 2 flag poles
    boxT(A, -5.3, 0, 25.0, 11, 5.8, 2.8, C.cream);              // z 23.6..26.4
    boxT(A, -5.3, 5.8, 25.2, 13, 0.4, 3.6, C.white);            // canopy
    q(A, [-7.3, 0, 26.46], [-3.3, 0, 26.46], [-3.3, 4.2, 26.46], [-7.3, 4.2, 26.46], 0, 0, 1, C.dark);
    boxT(A, -5.3, 0, 26.9, 13, 0.3, 1.2, C.stone);              // step
    for (const fx of [-12.5, 1.9]) {
      boxT(A, fx, 0, 25.5, 0.3, 8, 0.3, C.iron);
      q(A, [fx + 0.15, 7.8, 25.6], [fx + 2.1, 7.5, 25.6], [fx + 2.1, 6.7, 25.6], [fx + 0.15, 7.0, 25.6], 0, 0, 1, C.red);
    }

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

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  return g;
}
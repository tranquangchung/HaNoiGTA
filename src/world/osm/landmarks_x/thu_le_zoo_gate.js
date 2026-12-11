// thu_le_zoo_gate.js — WAVE 5 L13: Thu Le park / zoo entrance gate, base play-v3.
//
// DATA (assets/osm, world metres; projection = tools/osm/build.mjs equirect-
// angular, origin Hoan Kiem 21.0288/105.8525, x=east, z=south+):
//   - marks: ["Công viên Thủ Lệ","Thu Le Zoo","park",-4765,-214.5] — the
//     game's park centre; forest belt x[-4959,-4642] z[-283,-137] in tiles
//     t_-10_-1 / t_-10_0.
//   - north access footway chain ...(-4928,-296) (-4918,-299) (-4907,-300)
//     (-4898,-293) (-4881,-288)... arrives from the service-road side (west)
//     and bends southeast into the park at (-4907,-300).
//   - w4 service road (vehicles) z≈-317..-322 north of the belt; no road with
//     width>=9 touches the gate strip; nearest band buildings start at z=-281.
//   The gate spans the footway at its bend point (-4907,-300): passage axis =
//   local Z, aligned with the downstream segment (9,7) via ry=0.912; pillars
//   flank a 5 m clear passage; wing walls + lamp posts run perpendicular to
//   the path; the arrival apron + benches sit on the upstream (road) side,
//   >=10 m clear of the service road. Assumed footway half-width 1.5 m: the
//   apron merges <=0.4 m into the footway shoulder (flush 8 cm paving, by
//   design); nothing is placed on the carriageway.
//   GEOGRAPHIC DEVIATION (documented, precedent L02/S17): true-world Thu Le
//   (~21.011N 105.828E) projects to (~-2546,+2079), the world south edge, with
//   no OSM backing there; the game data places the park at (-4765,-214.5).
//   This builder follows the game data (internal truth), not true geography.
// Local space: origin = gate centre on the footway, ground y=0, FRONT=+Z faces
// downstream (east-southeast, into the park), Y up, metres. META x,z anchor
// the gate centre; the footprint extends ~7.5 m upstream (local -Z). One
// vertex-coloured BufferGeometry, never throws. Unmanned entrance: no kiosk
// (keeps footway/road clear); no invented park scenery, no trees (R09).
export const META = {
  id: 'thu_le_zoo_gate',
  name: 'Cổng Vườn thú Thủ Lệ',
  x: -4907, z: -300, ry: 0.912,
  width: 19.5, depth: 8.5, height: 7.4,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  cream: [0.78, 0.72, 0.58], tile: [0.26, 0.23, 0.21], ridge: [0.20, 0.18, 0.16],
  stone: [0.60, 0.58, 0.54], ochre: [0.72, 0.60, 0.42], pave: [0.55, 0.53, 0.50],
  sign: [0.10, 0.35, 0.18], letter: [0.93, 0.85, 0.35], lamp: [0.92, 0.86, 0.62],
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
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// gable roof: eave rect w x d at y0 (+ov overhang), ridge along X at y0+rh;
// 2 tile slopes + 2 gable-end triangles in cR
function gable(A, cx, y0, cz, w, d, rh, ov, cT, cR) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh, L = Math.hypot(d / 2 + ov, rh) || 1;
  const ny = (d / 2 + ov) / L, nz = rh / L;
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, yr, cz], [x0, yr, cz], 0, ny, nz, cT);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, yr, cz], [x1, yr, cz], 0, ny, -nz, cT);
  tri(A, [x1, y0, z1], [x1, y0, z0], [x1, yr, cz], 1, 0, 0, cR);
  tri(A, [x0, y0, z0], [x0, y0, z1], [x0, yr, cz], -1, 0, 0, cR);
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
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

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    // two pillars flanking the 5 m passage: stone plinth, ochre shaft, cap band
    for (const sx of [-1, 1]) {
      const px = sx * 3.2;
      boxT(A, px, 0, 0, 1.6, 0.5, 1.6, C.stone);
      boxT(A, px, 0.5, 0, 1.4, 5.0, 1.4, C.ochre);
      boxT(A, px, 5.5, 0, 1.7, 0.25, 1.7, C.stone);
    }
    // entablature + cornice + dark tile gable coping (ridge along the wall line)
    boxT(A, 0, 5.75, 0, 9.2, 1.0, 1.2, C.cream);
    boxT(A, 0, 6.75, 0, 9.8, 0.18, 1.5, C.stone);
    gable(A, 0, 6.93, 0, 10.0, 1.6, 0.4, 0.15, C.tile, C.ridge);
    // green sign panel on BOTH faces: cream borders + abstract letter blocks
    for (const sz of [1, -1]) {
      const z = sz * 0.66;
      q(A, [-3.7, 6.0, z], [3.7, 6.0, z], [3.7, 6.55, z], [-3.7, 6.55, z], 0, 0, sz, C.sign);
      q(A, [-3.7, 6.55, z], [3.7, 6.55, z], [3.7, 6.68, z], [-3.7, 6.68, z], 0, 0, sz, C.cream);
      q(A, [-3.7, 5.87, z], [3.7, 5.87, z], [3.7, 6.0, z], [-3.7, 6.0, z], 0, 0, sz, C.cream);
      for (let i = 0; i < 5; i++) {
        const lx = -2.6 + i * 1.3, lz = z + sz * 0.01;
        q(A, [lx - 0.35, 6.12, lz], [lx + 0.35, 6.12, lz], [lx + 0.35, 6.43, lz], [lx - 0.35, 6.43, lz], 0, 0, sz, C.letter);
      }
    }
    // wing walls perpendicular to the path: base course + cream wall + tile
    // coping; ochre end post carrying a small lamp (gate pylons)
    for (const sx of [-1, 1]) {
      const wx = sx * 6.8, ex = sx * 9.2;
      boxT(A, wx, 0, 0, 5.4, 0.35, 0.6, C.stone);
      boxT(A, wx, 0.35, 0, 5.4, 1.85, 0.4, C.cream);
      boxT(A, wx, 2.2, 0, 5.6, 0.16, 0.6, C.tile);
      boxT(A, ex, 0, 0, 0.6, 2.6, 0.6, C.ochre);
      boxT(A, ex, 2.6, 0, 0.45, 0.5, 0.45, C.lamp);
      boxT(A, ex, 3.1, 0, 0.62, 0.1, 0.62, C.tile);
    }
    // arrival apron on the upstream (service-road) side + 2 stone benches
    boxT(A, 0, 0, -4.75, 7, 0.08, 5.5, C.pave);
    for (const bz of [-3.5, -6.0]) boxT(A, 2.9, 0.08, bz, 0.55, 0.45, 1.8, C.stone);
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
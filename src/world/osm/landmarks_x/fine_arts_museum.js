// fine_arts_museum.js — BACKLOG STRONG S15: Bảo tàng Mỹ thuật Việt Nam
// (Vietnam National Museum of Fine Arts, 66 Nguyễn Thái Học), hand-built for
// ?map=osm. Real OSM 1582902098 (tourism/museum): extent 80.7 m (E-W) x
// 81.9 m (N-S), centre lon 105.8370461 lat 21.0306897 -> world x=-1605.9
// z=-209.0 in the tools/osm/build.mjs equirectangular projection (origin Hoan
// Kiem 21.0288/105.8525, x=east, z=south+). ry=1.44 points the local +Z
// front (portico + gate) back toward the city centre; the real street face
// is not derivable from the point/extent data, so the facing is an estimate.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// Structure: walled garden compound (80 x 82 m: low brick wall + gate
// pillars, lawn, stone path), centred two-storey French-colonial villa —
// ochre plaster, white band + cornice, dark window bays on front and flanks,
// red-tile hipped roof, columned portico with canopy, 2 flag poles.
export const META = {
  id: 'fine_arts_museum',
  name: 'Bảo tàng Mỹ thuật Việt Nam',
  x: -1605.9, z: -209.0, ry: 1.44,
  width: 80.7, depth: 81.9, height: 13,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  lawn: [0.30, 0.45, 0.25], stone: [0.66, 0.64, 0.60], ochre: [0.80, 0.68, 0.40],
  white: [0.90, 0.88, 0.82], tile: [0.48, 0.26, 0.20], glass: [0.15, 0.20, 0.24],
  dark: [0.12, 0.11, 0.10], iron: [0.55, 0.56, 0.58], red: [0.68, 0.16, 0.12],
  yellow: [0.85, 0.65, 0.13], brick: [0.62, 0.50, 0.40],
  // Y15 garden colours (unique floats — probe gate counts them per group)
  tree: [0.27, 0.42, 0.20], trunkY: [0.35, 0.26, 0.18],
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
// hipped roof: eave rect w x d at y0 (+ov overhang); ridge along X of
// half-length rx=(w/2+ov)*rf at y0+rh; 2 trapezoid slopes + 2 end triangles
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // walled garden: lawn, stone path, low brick wall with gate gap on +Z
    boxT(A, 0, 0, 0, 80, 0.25, 81, C.lawn);
    boxT(A, 0, 0.25, 23, 4, 0.06, 31, C.stone);
    boxT(A, 0, 0, -40.4, 79.8, 1.1, 0.4, C.brick);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 39.9, 0, 0, 0.4, 1.1, 80.8, C.brick);
      boxT(A, sx * 21.7, 0, 40.4, 37.3, 1.1, 0.4, C.brick);
      boxT(A, sx * 3.4, 0, 40.4, 1.0, 2.2, 1.0, C.stone);
      boxT(A, sx * 3.4, 2.2, 40.4, 1.3, 0.3, 1.3, C.stone);
    }

    // villa: stone plinth, ochre body, white mid-band + cornice
    boxT(A, 0, 0.25, 0, 34, 0.6, 19, C.stone);
    boxT(A, 0, 0.85, 0, 30, 7.0, 15, C.ochre);
    boxT(A, 0, 4.3, 0, 30.4, 0.35, 15.4, C.white);
    boxT(A, 0, 7.85, 0, 30.8, 0.5, 15.8, C.white);
    hip(A, 0, 8.35, 0, 30.8, 15.8, 3.6, 0.45, 0.9, C.tile);

    // window bays: 7 per floor on the front (centre ground-floor bay = door),
    // 3 per floor on each flank
    for (let i = 0; i < 7; i++) {
      const wx = -12 + i * 4;
      if (i === 3) {
        q(A, [wx - 1.1, 0.85, 7.55], [wx + 1.1, 0.85, 7.55], [wx + 1.1, 3.85, 7.55], [wx - 1.1, 3.85, 7.55], 0, 0, 1, C.dark);
        q(A, [wx - 1.4, 4.9, 7.55], [wx + 1.4, 4.9, 7.55], [wx + 1.4, 7.0, 7.55], [wx - 1.4, 7.0, 7.55], 0, 0, 1, C.glass);
      } else {
        q(A, [wx - 0.8, 1.6, 7.55], [wx + 0.8, 1.6, 7.55], [wx + 0.8, 3.6, 7.55], [wx - 0.8, 3.6, 7.55], 0, 0, 1, C.glass);
        q(A, [wx - 0.8, 5.0, 7.55], [wx + 0.8, 5.0, 7.55], [wx + 0.8, 7.0, 7.55], [wx - 0.8, 7.0, 7.55], 0, 0, 1, C.glass);
      }
    }
    for (const sx of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const wz = -4 + i * 4;
        q(A, [sx * 15.05, 1.6, wz - 0.8], [sx * 15.05, 1.6, wz + 0.8], [sx * 15.05, 3.6, wz + 0.8], [sx * 15.05, 3.6, wz - 0.8], sx, 0, 0, C.glass);
        q(A, [sx * 15.05, 5.0, wz - 0.8], [sx * 15.05, 5.0, wz + 0.8], [sx * 15.05, 7.0, wz + 0.8], [sx * 15.05, 7.0, wz - 0.8], sx, 0, 0, C.glass);
      }

    // portico: 4 white columns + canopy over the door
    for (const cx of [-4.5, -1.5, 1.5, 4.5]) boxT(A, cx, 0.85, 9.2, 0.8, 3.6, 0.8, C.white);
    boxT(A, 0, 4.45, 9.0, 12, 0.4, 4.2, C.white);

    // 2 flag poles flanking the path
    for (const fx of [-6, 6]) {
      boxT(A, fx, 0.25, 30, 0.3, 9.0, 0.3, C.iron);
      q(A, [fx + 0.15, 9.0, 30.1], [fx + 2.3, 8.65, 30.1], [fx + 2.3, 7.75, 30.1], [fx + 0.15, 8.1, 30.1], 0, 0, 1, C.red);
      q(A, [fx + 0.55, 8.62, 30.16], [fx + 1.05, 8.52, 30.16], [fx + 1.05, 8.1, 30.16], [fx + 0.55, 8.2, 30.16], 0, 0, 1, C.yellow);
    }

    // Y15: garden grounds — the compound read as one vast bare lawn (ct-39).
    // Cross path behind + spur west of the villa, tree rows along both side
    // walls, 2 gate-framing trees, 2 flower beds flanking the front path.
    boxT(A, 0, 0.25, -20, 56, 0.06, 3, C.stone);
    boxT(A, -20, 0.25, -6, 3, 0.06, 28, C.stone);
    for (const sx of [-1, 1]) for (const tz of [-32, -16, 0, 16]) {
      boxT(A, sx * 33, 0.25, tz, 0.5, 3.2, 0.5, C.trunkY);
      boxT(A, sx * 33, 3.4, tz, 3.8, 3.4, 3.8, C.tree);
    }
    for (const sx of [-1, 1]) {
      boxT(A, sx * 16, 0.25, 34, 0.5, 3.2, 0.5, C.trunkY);
      boxT(A, sx * 16, 3.4, 34, 3.8, 3.4, 3.8, C.tree);
    }
    for (const sx of [-1, 1]) {
      boxT(A, sx * 10, 0.25, 22, 3.4, 0.5, 10, C.stone);
      boxT(A, sx * 10, 0.75, 22, 2.8, 0.4, 9.4, C.red);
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
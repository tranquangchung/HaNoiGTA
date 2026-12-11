// hanoi_museum.js — BACKLOG STRONG S08: Bảo tàng Hà Nội (Hanoi Museum),
// hand-built for ?map=osm. Real OSM 208255133 (tourism/museum, 1 Đ. Phạm
// Hùng): extent 82.4 m (E-W) x 82.0 m (N-S), centre lon 105.786309 lat
// 21.010013 -> world x=-6877.6 z=2077.4 in the tools/osm/build.mjs
// equirectangular projection (origin Hoan Kiem 21.0288/105.8525, x=east,
// z=south+). ry=1.86 points the local +Z front (grand steps + canopy +
// flags) back toward the city centre along Phạm Hùng. Local space: origin =
// footprint centre, ground y=0, FRONT=+Z, Y up, metres. One vertex-coloured
// BufferGeometry, never throws.
// Structure: plaza slab, granite podium with 4-step grand stair + canopy +
// columns + 3 flag poles, 4-tier stepped pyramid with dark-glass diamond
// lattice faces (the museum's signature steel space-frame), flat roof cap,
// side entrance blocks on the +/-X flanks.
export const META = {
  id: 'hanoi_museum',
  name: 'Bảo tàng Hà Nội',
  x: -6877.6, z: 2077.4, ry: 1.86,
  width: 82.4, depth: 82.0, height: 40,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.72, 0.70, 0.66], granite: [0.32, 0.30, 0.28], glass: [0.14, 0.20, 0.26],
  steel: [0.62, 0.64, 0.66], roof: [0.50, 0.50, 0.48], iron: [0.55, 0.56, 0.58],
  dark: [0.12, 0.11, 0.10], red: [0.68, 0.16, 0.12], yellow: [0.85, 0.65, 0.13],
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
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// Square frustum tier: half-width b at y0 narrowing to t at y1; dark-glass
// sloped face per side + steel X diagonals + mid horizontal band (the
// museum's diamond-lattice space frame). s: 0=+Z 1=+X 2=-Z 3=-X.
function tier(A, y0, y1, b, t, cG, cS) {
  const rise = y1 - y0, run = b - t, L = Math.hypot(rise, run) || 1;
  const ny = run / L, nh = rise / L;
  const pt = (s, u, v) => {
    const hw = b + (t - b) * v, y = y0 + rise * v;
    if (s === 0) return [u * hw, y, hw];
    if (s === 1) return [hw, y, u * hw];
    if (s === 2) return [u * hw, y, -hw];
    return [-hw, y, u * hw];
  };
  const du = 0.55 / ((b + t) / 2);   // ~0.55 m strip half-width in u units
  const dv = 0.055;                  // band half-thickness in v units
  for (let s = 0; s < 4; s++) {
    const n = s === 0 ? [0, ny, nh] : s === 1 ? [nh, ny, 0] : s === 2 ? [0, ny, -nh] : [-nh, ny, 0];
    q(A, pt(s, -1, 0), pt(s, 1, 0), pt(s, 1, 1), pt(s, -1, 1), n[0], n[1], n[2], cG);
    q(A, pt(s, -1, 0), pt(s, 1, 1), pt(s, 1 - 2 * du, 1), pt(s, -1 + 2 * du, 0), n[0], n[1], n[2], cS);
    q(A, pt(s, -1, 1), pt(s, 1, 0), pt(s, 1 - 2 * du, 0), pt(s, -1 + 2 * du, 1), n[0], n[1], n[2], cS);
    q(A, pt(s, -1, 0.5 - dv), pt(s, 1, 0.5 - dv), pt(s, 1, 0.5 + dv), pt(s, -1, 0.5 + dv), n[0], n[1], n[2], cS);
  }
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

    // plaza + granite podium (top y=6.6)
    boxT(A, 0, 0, 0, 82, 0.6, 82, C.plaza);
    boxT(A, 0, 0.6, 0, 74, 6.0, 74, C.granite);

    // grand stair on +Z: 4 steps, 1.5 m rise each, plaza top -> podium top
    for (let i = 0; i < 4; i++)
      boxT(A, 0, 0.6 + 1.5 * (3 - i), 37.6 + i * 0.9, 24, 1.5, 1.2, C.plaza);
    // entrance canopy + 2 columns + 3 flag poles (red flag, yellow star)
    boxT(A, 0, 5.0, 37.25, 26, 0.5, 2.5, C.steel);
    for (const cx of [-10, 10]) boxT(A, cx, 0.6, 38.0, 0.5, 4.4, 0.5, C.iron);
    for (const fx of [-18, 0, 18]) {
      boxT(A, fx, 0.6, 39.8, 0.3, 10.0, 0.3, C.iron);
      q(A, [fx + 0.15, 10.4, 39.9], [fx + 2.5, 10.0, 39.9], [fx + 2.5, 8.9, 39.9], [fx + 0.15, 9.3, 39.9], 0, 0, 1, C.red);
      q(A, [fx + 0.6, 9.95, 39.96], [fx + 1.2, 9.82, 39.96], [fx + 1.2, 9.3, 39.96], [fx + 0.6, 9.43, 39.96], 0, 0, 1, C.yellow);
    }

    // 4-tier stepped pyramid, glass + diamond lattice; flat roof cap to y=40
    tier(A, 6.6, 16.5, 34, 27.5, C.glass, C.steel);
    tier(A, 16.5, 25.5, 27.5, 20, C.glass, C.steel);
    tier(A, 25.5, 33.5, 20, 12.5, C.glass, C.steel);
    tier(A, 33.5, 39.4, 12.5, 5, C.glass, C.steel);
    boxT(A, 0, 39.4, 0, 11, 0.6, 11, C.roof);

    // side entrance blocks on the +/-X flanks, dark opening on the outer face
    for (const sx of [-1, 1]) {
      boxT(A, sx * 38.5, 0.6, 0, 5, 4.0, 14, C.granite);
      q(A, [sx * 41.02, 0.6, -2.5], [sx * 41.02, 0.6, 2.5], [sx * 41.02, 3.4, 2.5], [sx * 41.02, 3.4, -2.5], sx, 0, 0, C.dark);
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
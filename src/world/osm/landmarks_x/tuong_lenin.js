// tuong_lenin.js — BACKLOG WAVE 7 K19: "Lenin statue, Dien Bien Phu", built
// for ?map=osm. ANCHORS: tile t_-3_-1 (500 m grid, cell = floor(x/500),
// floor(z/500)) pois carries the map's ONLY Lenin mention (full 939-tile scan
// for Ленину/lenin = 1 hit): {"kind":"memorial","name":"В.И. Ленину",
// "x":-1362.5,"z":-320.3}. Site: that POI sits inside a park green ring
// (19 pts, bbox x[-1422.1,-1261.3] z[-423.7,-237.0], centroid (-1356.1,
// -322.1); POI is 7 m from the centroid); tile footway passes 6-9.5 m; no
// water in the tile; nearest building blk 79.7 m SE (-1321.4,-388.5, h 9.6,
// 3 levels). streets.json: nearest NAMED road = "Đường Điện Biên Phủ" cls2,
// 54.2 m point-to-segment to (-1486,-536.5)->(-1237.5,-263.5) (next: Hoàng
// Diệu cls3 60.4 m, Trần Phú cls1 72.2 m). FRONT=+Z faces the centreline's
// nearest point (-1322.4,-356.8) => ry = 2.309.
// DISAMBIGUATION (EXISTS check): no 'lenin' in assets/osm/landmarks.json, no
// statue/monument builder in landmarks.js / landmarks2.js (only 'op ENIN g'
// comment hits), none in landmarks_x/* or ENTRIES.
// Local space: origin = footprint centre at plaza base, ground y=0, FRONT=+Z
// (world SSE toward Điện Biên Phủ), Y up, metres. One vertex-coloured
// BufferGeometry, never throws.
// Structure: granite plaza (two slabs) with 4 lawn corner planters and a
// front step; two-tier stone pedestal + shaft with bronze plaque and a red
// five-point star; abstract bronze standing figure — long coat, cap brim,
// right arm extended forward (historic monument; no likeness, no real
// people). Collider covers pedestal+statue (5x5x6.7); the plaza and planters
// are structural overhang beyond it (keangnam_landmark_72 precedent,
// index.js:32-35). NOT in ENTRIES (WAVE 7 rule: landmarks30c registers
// landed ids) => functional gate = offline build check.
export const META = {
  id: 'tuong_lenin',
  name: 'Tượng Lenin',
  x: -1362.5, z: -320.3, ry: 2.309,
  width: 5, depth: 5, height: 6.7,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], stone: [0.66, 0.64, 0.60], stoneDk: [0.46, 0.45, 0.42],
  lawn: [0.30, 0.45, 0.25], bronze: [0.45, 0.36, 0.20], bronzeDk: [0.32, 0.25, 0.13],
  plaque: [0.20, 0.16, 0.10], red: [0.55, 0.16, 0.12],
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
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // plaza: two slabs, top at 0.55
    boxT(A, 0, 0, 0, 8.6, 0.30, 8.6, C.stoneDk);
    boxT(A, 0, 0.30, 0, 8.0, 0.25, 8.0, C.plaza);

    // lawn corner planters on the upper slab (overhang past the collider)
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      boxT(A, sx * 3.0, 0.55, sz * 3.0, 1.3, 0.35, 1.3, C.lawn);

    // front step (+Z), top = tier-1 top (1.05)
    boxT(A, 0, 0.55, 2.15, 3.0, 0.50, 0.70, C.stone);

    // pedestal: tier 1 / tier 2 / shaft / cap (statue stands at 3.85)
    boxT(A, 0, 0.55, 0, 3.6, 0.50, 3.6, C.stone);
    boxT(A, 0, 1.05, 0, 2.8, 0.50, 2.8, C.stoneDk);
    boxT(A, 0, 1.55, 0, 2.0, 2.10, 2.0, C.stone);
    boxT(A, 0, 3.65, 0, 2.3, 0.20, 2.3, C.stoneDk);

    // bronze plaque + red five-point star on the shaft face (+Z)
    q(A, [-0.6, 2.2, 1.011], [0.6, 2.2, 1.011], [0.6, 3.0, 1.011], [-0.6, 3.0, 1.011], 0, 0, 1, C.plaque);
    const sp = [];
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.10 : 0.26, a = Math.PI / 2 + k * Math.PI / 5;
      sp.push([r * Math.cos(a), 3.30 + r * Math.sin(a), 1.013]);
    }
    for (let k = 0; k < 10; k++)
      tri(A, [0, 3.30, 1.013], sp[k], sp[(k + 1) % 10], 0, 0, 1, C.red);

    // abstract bronze figure: coat hem, torso, shoulders, arms, head, cap
    boxT(A, 0, 3.85, 0, 1.15, 0.55, 0.66, C.bronzeDk);        // coat hem
    boxT(A, 0, 4.40, 0, 1.00, 1.35, 0.58, C.bronze);          // torso
    boxT(A, 0, 5.75, 0, 1.28, 0.32, 0.62, C.bronze);          // shoulders
    boxT(A, 0.44, 5.78, 0.62, 0.22, 0.22, 1.00, C.bronze);    // right arm forward
    boxT(A, 0.44, 5.76, 1.18, 0.16, 0.16, 0.14, C.bronzeDk);  // hand
    boxT(A, -0.60, 4.80, 0, 0.22, 1.00, 0.24, C.bronze);      // left arm down
    boxT(A, 0, 6.07, 0, 0.40, 0.48, 0.42, C.bronze);          // head
    boxT(A, 0, 6.55, 0, 0.48, 0.07, 0.50, C.bronzeDk);        // cap brim (top 6.62)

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

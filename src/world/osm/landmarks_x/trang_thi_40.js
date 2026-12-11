// K21 — "40 Trang Thi" (So 40 Pho Trang Thi), Ba Dinh. WAVE 7, fp1.
// Address-only task line -> building type from data; name taken as the address
// itself (K09 precedent: no institution name invented).
//
// ANCHOR CHAIN (no housenumber data anywhere in tiles/streets.json):
// - Street decoded from streets.json roads (delta/2 encoding, profiles.js
//   setStreetIndex): "Pho Trang Thi" (nameIdx 1617) polyline
//   (-85.5,315.5)->(-568.5,170)->(-808,99.5)->(-845,87.5)->(-919.5,58),
//   ~873 m, westward travel, unit dir (-0.957,-0.288).
// - #31 anchor: streets.json nameIdx 1878 "Loi vao Thu vien Quoc gia Pho
//   Trang Thi" (National Library footway) starts (-320,245) exactly ON the
//   Trang Thi centreline at along ~244.9 from the east end.
// - House numbers increase westward from the EAST end (7.9 m/number for tube
//   frontages is plausible; a west-end origin would need 20.3 m/number).
//   #40 (even, 9 numbers west of #31) ~ along 316, NORTH side of street.
// - Census (tiles t_-1_0/-2_0/0_0/-1_-1/-2_-1/0_-1/-2_1, 75 m band): exactly
//   ONE retail-kind ring in the whole corridor: t_-1_0#157 at along 341.9
//   (10.8 m/number, inside window), north side, 15.5 m from centreline,
//   h16 lv5. Ring [[-417.5,193.1],[-422.2,207],[-394.5,215.4],[-390.2,201.8]]
//   = parallelogram 28.9 x 14.5 m, long edges parallel to the street.
//   Corroborated POIs within 41 m: Tech Land hifi, two bicycle shops,
//   Vuvuzela restaurant, HDBank, vietrans tour -> commercial character.
//   Nearest neighbours: office #180 (h19.2, SOUTH side - library side, even
//   #40 is north -> excluded), government ring at east end (out of window).
// - EXISTS check: landmarks.json (35 items) nearest = church (-380.8,18.0),
//   188 m away; 0 "trang" hits in landmarks.json / landmarks.js /
//   landmarks_x. K20 (fp7, "31 Trang Thi" = the library) ~86 m east,
//   separate files.
// - Frontage: tile roads at site ("secondary" w9.9 + "service" w4); front
//   face sits ~2 m behind the carriageway edge; the data ring itself already
//   overlaps the service ribbon (stylized overlap, K03/K08 precedent).
//
// META plan: centroid (-406.1,204.3), footprint = ring + 0.6 m/side inflation
// -> 30 x 15.7. ry = -0.2935 puts local +X along the street ((0.957,0.288))
// and local +Z (front) toward the centreline (-0.288,0.957) = south-southwest.
// Height 16.8 > tile box 16 so the shell swallows the OSM box (K05 pattern).
// 5-storey ochre retail block: ground-floor glass bays + pilasters + red sign
// band + entrance steps; white floor bands; 4 window rows; parapet, stair
// bulkhead, water tank.

export const META = {
  id: 'trang_thi_40',
  name: 'Số 40 Phố Tràng Thi',
  x: -406.1,
  z: 204.3,
  ry: -0.2935,
  width: 30,
  depth: 15.7,
  height: 16.8,
  colH: 16.8,
};

const C = {
  wall: [0.76, 0.66, 0.48], trim: [0.80, 0.78, 0.72], white: [0.87, 0.86, 0.82],
  glass: [0.14, 0.20, 0.26], dark: [0.12, 0.11, 0.10], red: [0.62, 0.14, 0.11],
  conc: [0.62, 0.60, 0.56], sign: [0.92, 0.90, 0.85],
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
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

// ---- local frame: +X along the street (half 15), +Z = front (half 7.85) ----
const HW = 15, HD = 7.85, H = 16.8;
const FLOOR = [4.8, 8.0, 11.2, 14.4]; // white band y0s
const WIN_Y = [5.5, 8.7, 11.9, 15.0]; // window row y0s (h 1.6)
const WIN_X = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5];
const BAY_X = [-11.0, -3.7, 3.7, 11.0]; // ground-floor glass bays
const PIL_X = [-14.7, -7.35, 0, 7.35, 14.7];

function windows(A, y0, w, h, c) {
  for (const x of WIN_X) {
    q(A, [x - w / 2, y0, HD + 0.02], [x + w / 2, y0, HD + 0.02], [x + w / 2, y0 + h, HD + 0.02], [x - w / 2, y0 + h, HD + 0.02], 0, 0, 1, c);
    q(A, [x + w / 2, y0, -HD - 0.02], [x - w / 2, y0, -HD - 0.02], [x - w / 2, y0 + h, -HD - 0.02], [x + w / 2, y0 + h, -HD - 0.02], 0, 0, -1, c);
  }
  for (const z of [-4, 4]) {
    q(A, [HW + 0.02, y0, z - w / 2], [HW + 0.02, y0, z + w / 2], [HW + 0.02, y0 + h, z + w / 2], [HW + 0.02, y0 + h, z - w / 2], 1, 0, 0, c);
    q(A, [-HW - 0.02, y0, z + w / 2], [-HW - 0.02, y0, z - w / 2], [-HW - 0.02, y0 + h, z - w / 2], [-HW - 0.02, y0 + h, z + w / 2], -1, 0, 0, c);
  }
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    // mass: ochre wall block (top + 4 sides)
    boxT(A, 0, 0, 0, HW * 2, H, HD * 2, C.wall);
    // ground floor: white pilasters, glass bays, entrance + steps
    for (const x of PIL_X) boxT(A, x, 0, HD - 0.1, 0.6, 4.8, 0.4, C.white);
    for (const x of BAY_X) {
      if (x === 3.7) { // entrance bay: door under a fixed transom glass
        q(A, [x - 3.0, 0.4, HD + 0.02], [x - 0.9, 0.4, HD + 0.02], [x - 0.9, 3.6, HD + 0.02], [x - 3.0, 3.6, HD + 0.02], 0, 0, 1, C.glass);
        q(A, [x + 0.9, 0.4, HD + 0.02], [x + 3.0, 0.4, HD + 0.02], [x + 3.0, 3.6, HD + 0.02], [x + 0.9, 3.6, HD + 0.02], 0, 0, 1, C.glass);
        q(A, [x - 0.8, 0.0, HD + 0.01], [x + 0.8, 0.0, HD + 0.01], [x + 0.8, 2.6, HD + 0.01], [x - 0.8, 2.6, HD + 0.01], 0, 0, 1, C.dark);
      } else {
        q(A, [x - 3.0, 0.4, HD + 0.02], [x + 3.0, 0.4, HD + 0.02], [x + 3.0, 3.6, HD + 0.02], [x - 3.0, 3.6, HD + 0.02], 0, 0, 1, C.glass);
      }
    }
    boxT(A, 3.7, 0, HD + 0.75, 2.6, 0.16, 0.5, C.conc); // step 1
    boxT(A, 3.7, 0.16, HD + 0.45, 2.2, 0.16, 0.4, C.conc); // step 2
    // red sign band across the front, 3 blank plates (no invented text)
    boxT(A, 0, 3.75, HD + 0.18, 29.4, 0.95, 0.35, C.red);
    for (const x of [-8, 0, 8]) q(A, [x - 2, 3.95, HD + 0.37], [x + 2, 3.95, HD + 0.37], [x + 2, 4.5, HD + 0.37], [x - 2, 4.5, HD + 0.37], 0, 0, 1, C.sign);
    // white floor bands (full wrap, protrude 0.15)
    for (const y of FLOOR) boxT(A, 0, y, 0, HW * 2 + 0.3, 0.35, HD * 2 + 0.3, C.white);
    // window rows on floors 2..5
    for (const y of WIN_Y) windows(A, y, 1.8, 1.6, C.glass);
    // roof: parapet (4 sides), stair bulkhead, water tank
    boxT(A, 0, H, HD - 0.15, HW * 2, 0.9, 0.3, C.trim);
    boxT(A, 0, H, -HD + 0.15, HW * 2, 0.9, 0.3, C.trim);
    boxT(A, HW - 0.15, H, 0, 0.3, 0.9, HD * 2 - 0.6, C.trim);
    boxT(A, -HW + 0.15, H, 0, 0.3, 0.9, HD * 2 - 0.6, C.trim);
    boxT(A, -10, H, -3, 4, 2.6, 3, C.wall);
    boxT(A, 8, H, -2.5, 2.2, 1.6, 2.2, C.conc);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
    g.computeBoundingSphere();
    const tris = g.attributes.position.count / 3;
    const group = new THREE.Group();
    group.name = META.id;
    group.add(new THREE.Mesh(g, (o && o.mats && o.mats.body) || kitMat(THREE)));
    return { group, tris };
  } catch (e) { return null; }
}

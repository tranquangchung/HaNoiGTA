// phung_hung_murals.js — WAVE 7 K11 "Phung Hung viaduct murals" (BACKLOG.md),
// built for ?map=osm. ANCHOR = local OSM-derived data only (WAVE 7 rule:
// position from local tiles/streets data; found via corrected VN fold — NFD
// does NOT decompose ơ/ư/đ, the earlier miss):
//  - streets.json names[1749] 'Phố Phùng Hưng' + 6 road polylines (bbox
//    x[-835.5,-558] z[-1215.5,-7.5]). Rail chain rail19->15->12->11->10->3->
//    18->14->17->13->16 runs parallel ~12.7 m WEST of the street along its
//    whole length; rail16 ends (-225,-1246.5) = landmarks.json longBien P0
//    (-224.9,-1246.7) — this rail line IS the viaduct approach corridor.
//  - Wall on rail19's long straight segment A(-780,-310)->B(-718,-644.5)
//    (340 m, single segment), offset 5.5 m EAST (street side): centre
//    C = mid(A,B) + 5.5*n = (-743.6,-476.2); ry=1.3875 puts local +X along
//    A->B and local +Z (FRONT, bright murals) toward Phố Phùng Hưng.
//  - Flanking junctions (streets.json junc): Nguyễn Quang Bích (-750,-404.5)
//    north of the span, Bát Đàn (-727,-528.5) mid-south — both run EAST of
//    the street only; nothing crosses the rail corridor to block the wall.
//  - Dry check: nearest water poly (Red River ring) >1300 m from all 15 wall
//    points; tiles t_-2_-1.json + t_-2_-2.json present (wall crosses z=-512);
//    inside MAP LIMIT (x -4935..1818, z -5108..2079); wall east face ~5.7 m
//    from the cls3 street centreline — outside the carriageway.
// Local space: origin = wall centre, ground y=0, FRONT=+Z, Y up, metres.
// Design: 140 m weathered plaster retaining wall (tile coping, 8 pilasters,
// stone end pylons overhang META width by ~1 m — structural, collider covers
// the body), central gate with tile hood, 10 bright folk-mural panels on the
// street face, faded panels on the rail face. Design interpretation of
// viaduct-wall murals; no address invented. One vertex-coloured BufferGeometry,
// never throws.
export const META = {
  id: 'phung_hung_murals',
  name: 'Tường tranh ven đường sắt Phố Phùng Hưng',
  x: -743.6, z: -476.2, ry: 1.3875,
  width: 140, depth: 2.5, height: 4.8,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  stone: [0.55, 0.52, 0.47], stoneDk: [0.40, 0.38, 0.35],
  plaster: [0.74, 0.69, 0.58], plaster2: [0.64, 0.58, 0.48],
  tile: [0.28, 0.31, 0.29], dark: [0.13, 0.11, 0.09],
  blue: [0.16, 0.35, 0.62], teal: [0.14, 0.50, 0.48], verm: [0.70, 0.22, 0.14],
  gold: [0.76, 0.57, 0.20], leaf: [0.30, 0.48, 0.22], indigo: [0.22, 0.26, 0.55],
  rose: [0.68, 0.36, 0.40], sky: [0.44, 0.62, 0.75],
  faded1: [0.58, 0.52, 0.44], faded2: [0.50, 0.45, 0.40],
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

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // plinth + wall body (4 weathered segments) + coping + city kerb
    boxT(A, 0, 0, 0, 140, 0.45, 2.2, C.stoneDk);
    const segs = [[-51.75, C.plaster], [-17.25, C.plaster2], [17.25, C.plaster], [51.75, C.plaster2]];
    for (const [cx, c] of segs) boxT(A, cx, 0.45, 0, 34.5, 3.7, 1.5, c);
    boxT(A, 0, 4.15, 0, 140, 0.3, 1.9, C.tile);
    boxT(A, 0, 0, 1.0, 138, 0.18, 0.4, C.stoneDk);

    // pilasters (skip x=0 for the gate; ends are pylons) + end pylons
    for (const px of [-56, -42, -28, -14, 14, 28, 42, 56]) {
      boxT(A, px, 0.45, 0, 1.1, 3.7, 2.0, C.plaster2);
      boxT(A, px, 3.93, 0, 1.5, 0.22, 2.2, C.stoneDk);
    }
    for (const ex of [-70, 70]) {
      boxT(A, ex, 0.45, 0, 2.0, 4.0, 2.2, C.stone);
      boxT(A, ex, 4.45, 0, 2.4, 0.2, 2.4, C.stoneDk);
    }

    // central gate: dark recess both faces, stone jambs + lintel, tile hood
    const gz = 0.74;
    q(A, [-2.5, 0.45, gz], [2.5, 0.45, gz], [2.5, 3.45, gz], [-2.5, 3.45, gz], 0, 0, 1, C.dark);
    q(A, [-2.5, 0.45, -gz], [2.5, 0.45, -gz], [2.5, 3.45, -gz], [-2.5, 3.45, -gz], 0, 0, -1, C.dark);
    for (const jx of [-3.1, 3.1]) boxT(A, jx, 0.45, 0, 1.2, 3.0, 2.0, C.stone);
    boxT(A, 0, 3.45, 0, 7.4, 0.5, 2.0, C.stone);
    boxT(A, 0, 3.95, 0, 8.2, 0.2, 2.4, C.tile);

    // 10 bright folk-mural panels on the city face (+Z), per-bay palette
    const MP = [[C.blue, C.gold], [C.teal, C.sky], [C.verm, C.gold], [C.indigo, C.rose], [C.leaf, C.sky],
                [C.gold, C.verm], [C.sky, C.indigo], [C.rose, C.teal], [C.teal, C.gold], [C.indigo, C.sky]];
    for (let i = 0; i < 10; i++) {
      const bx = -63 + 14 * i, [cb, cm] = MP[i];
      q(A, [bx - 4.25, 1.05, 0.76], [bx + 4.25, 1.05, 0.76], [bx + 4.25, 3.55, 0.76], [bx - 4.25, 3.55, 0.76], 0, 0, 1, cb);
      q(A, [bx - 3.0, 1.5, 0.77], [bx + 3.0, 1.5, 0.77], [bx + 3.0, 3.1, 0.77], [bx - 3.0, 3.1, 0.77], 0, 0, 1, cm);
    }
    // faded panels on the rail face (-Z)
    for (const [k, bx] of [-63, -49, -35, -7, 7, 35, 49, 63].entries())
      q(A, [bx - 3.75, 1.15, -0.74], [bx + 3.75, 1.15, -0.74], [bx + 3.75, 3.35, -0.74], [bx - 3.75, 3.35, -0.74], 0, 0, -1, k % 2 ? C.faded2 : C.faded1);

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
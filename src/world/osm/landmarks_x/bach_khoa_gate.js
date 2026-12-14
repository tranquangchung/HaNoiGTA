// bach_khoa_gate.js — BACKLOG WAVE 5 L17 (fp7, 2026-12-11).
// "Cổng trường Đại học Bách Khoa Hà Nội" (HUST, 1 Đại Cồ Việt) — the main
// university gate, hand-built for ?map=osm.
// PROVENANCE: the real campus (lat ~21.004-21.008, lon ~105.8420) lies SOUTH
// of the map bbox (index.json lat0=21.01). Through the tools/osm/build.mjs
// equirectangular projection (x=(lon-105.805)*103906-4935.5;
// z=2078.8-(lat-21.01)*110574, x=east, z=south+) the gate projects to
// z ~2300-2576 — beyond the world edge z1=2078.8 and beyond the +400 m ground
// margin (index.js PlaneGeometry ends ~2478.8). No Bach Khoa feature exists in
// landmarks.json, landmarks_x or the tile pois, so this is a NEW build (WAVE 5
// "new landmarks: new file only"). Placement is CLAMPED 20 m inside the south
// edge: x=-1091 (true lon projected), z=2058 (SUPERSEDED — see PU02 below).
// PU02 FIX (WAVE 23, fp6, 2026-12-12): BUGS.md test29 — the clamp position
// (-1091,2058) stands fully in water (49/49 footprint grid points inside the
// lake ring bbox [-1120,2000,-1000,2242], tile t_-3_4; water y=0.09 above
// base y0). Relocated to (-1195,2120): the NEAREST position (121 m WSW) that
// is dry AND clear of every road — an offline scan over tiles t_-3..-2 x
// t_3..4 (water polygons + all road widths + building rings, 7x7/9x7
// footprint grids) found no feasible spot closer; the N-S primary road
// (w=13.2, x~-1160) and the lake corridor leave nothing between them and
// the shore. At the new spot: water grid 0/49, nearest water vertex 85.1 m,
// nearest road edge 3.0 m (footway), 0 footprint points inside buildings.
// True-lon deviation grows from 0 to ~104 m E; KNOWN-OBB/I03-sync-deviation
// precedent stands, gate still reads as the south-edge campus gate. KNOWN-OBB / I03-sync-deviation
// precedent: deviation documented here + in done.txt; relocate is a user
// level-design call. Sizes are knowledge-based estimates (wide concrete gate:
// twin pylons, blue name panel with yellow lettering, fence walls, guard
// booths, flag poles); META width/depth round the 46.4 x 24 m footprint up,
// height = measured pylon-cap top (11.35 -> 11.4).
// ry=3.14 (pi): the local +Z front faces world -Z = north = the Đại Cồ Việt
// street side / map interior, matching the real gate facing the street.
// Local space: origin = plot centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
// Structure: front plaza + rear lawn + kerb, fence walls with coping and end
// piers, twin pylons + beam + cornice + blue name panel (yellow stroke
// lettering), barrier bar with motor box, 2 guard booths, 2 flag poles, 4 trees.
export const META = {
  id: 'bach_khoa_gate',
  name: 'Cổng trường Đại học Bách Khoa Hà Nội',
  x: -1195, z: 2120, ry: 3.14,
  width: 47, depth: 25, height: 11.4,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  plaza: [0.62, 0.60, 0.56], lawn: [0.30, 0.45, 0.25], stone: [0.66, 0.64, 0.60],
  white: [0.90, 0.88, 0.82], wall: [0.84, 0.80, 0.72], blue: [0.10, 0.16, 0.38],
  yellow: [0.92, 0.72, 0.10], dark: [0.13, 0.11, 0.10], iron: [0.55, 0.56, 0.58],
  red: [0.68, 0.16, 0.12], glass: [0.30, 0.40, 0.48], tree: [0.22, 0.38, 0.20],
  trunk: [0.35, 0.26, 0.18], bar: [0.90, 0.90, 0.88],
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // plot: front plaza (street side, local +Z), rear lawn, kerb at the edge
    boxT(A, 0, 0, 6, 46, 0.2, 12, C.plaza);       // z 0..12
    boxT(A, 0, 0, -6, 46, 0.2, 12, C.lawn);       // z -12..0
    boxT(A, 0, 0, 11.7, 46, 0.3, 0.6, C.stone);   // kerb

    // fence walls east + west of the gate, with coping and end piers
    for (const sx of [-1, 1]) {
      boxT(A, sx * 15.25, 0, 0, 15.5, 2.2, 0.6, C.wall);
      boxT(A, sx * 15.25, 2.2, 0, 15.9, 0.25, 0.9, C.stone);
      boxT(A, sx * 22.6, 0, 0, 1.2, 2.8, 1.0, C.stone);
      boxT(A, sx * 22.6, 2.8, 0, 1.5, 0.25, 1.3, C.stone);
    }

    // twin pylons + caps (vehicle opening x -5.5..5.5) + beam + cornice
    for (const sx of [-1, 1]) {
      boxT(A, sx * 7, 0, 0, 3, 11, 2.4, C.white);
      boxT(A, sx * 7, 11, 0, 3.4, 0.35, 2.8, C.stone);
    }
    boxT(A, 0, 8.2, 0, 17, 2.8, 1.4, C.white);    // beam over the opening
    boxT(A, 0, 11, 0, 17.4, 0.25, 1.8, C.stone);  // full-width cornice

    // blue name panel, proud of the beam front (beam front z=0.7)
    boxT(A, 0, 8.6, 0.76, 15.6, 2.0, 0.12, C.blue); // z 0.70..0.82
    // yellow stroke lettering: 12 tall strokes + 10 short strokes below
    for (let i = 0; i < 12; i++) {
      const lx = -6.6 + i * 1.2;
      q(A, [lx - 0.3, 9.3, 0.84], [lx + 0.3, 9.3, 0.84], [lx + 0.3, 10.3, 0.84], [lx - 0.3, 10.3, 0.84], 0, 0, 1, C.yellow);
    }
    for (let i = 0; i < 10; i++) {
      const lx = -2.7 + i * 0.6;
      q(A, [lx - 0.2, 8.75, 0.84], [lx + 0.2, 8.75, 0.84], [lx + 0.2, 9.15, 0.84], [lx - 0.2, 9.15, 0.84], 0, 0, 1, C.yellow);
    }

    // barrier bar across the vehicle opening + motor box + red tip
    boxT(A, -5.9, 0.2, 0.9, 0.7, 1.2, 0.7, C.iron);
    boxT(A, 0, 1.05, 0.9, 11, 0.12, 0.12, C.bar);
    boxT(A, 5.2, 1.03, 0.9, 0.6, 0.16, 0.16, C.red);

    // 2 guard booths just inside the opening, windows facing the street (+Z)
    for (const sx of [-1, 1]) {
      boxT(A, sx * 4.2, 0.2, -2.2, 2.2, 2.6, 2.2, C.white);
      boxT(A, sx * 4.2, 2.8, -2.2, 2.6, 0.18, 2.6, C.stone);
      q(A, [sx * 4.2 - 0.7, 1.4, -1.08], [sx * 4.2 + 0.7, 1.4, -1.08], [sx * 4.2 + 0.7, 2.4, -1.08], [sx * 4.2 - 0.7, 2.4, -1.08], 0, 0, 1, C.glass);
    }

    // 2 flag poles on the plaza with red flags + yellow star block
    for (const sx of [-1, 1]) {
      boxT(A, sx * 15, 0.2, 8, 0.25, 10.5, 0.25, C.iron);
      q(A, [sx * 15 + 0.12, 10.4, 8.1], [sx * 15 + 2.4, 10.0, 8.1], [sx * 15 + 2.4, 9.0, 8.1], [sx * 15 + 0.12, 9.4, 8.1], 0, 0, 1, C.red);
      q(A, [sx * 15 + 0.9, 9.5, 8.16], [sx * 15 + 1.5, 9.5, 8.16], [sx * 15 + 1.5, 10.0, 8.16], [sx * 15 + 0.9, 10.0, 8.16], 0, 0, 1, C.yellow);
    }

    // 4 trees: 2 on the plaza corners, 2 on the rear lawn
    for (const tx of [-20.5, 20.5])
      for (const tz of [9, -8]) {
        boxT(A, tx, 0, tz, 0.5, 2.4, 0.5, C.trunk);
        boxT(A, tx, 2.2, tz, 2.6, 1.6, 2.6, C.tree);
        boxT(A, tx, 3.6, tz, 1.7, 1.2, 1.7, C.tree);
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
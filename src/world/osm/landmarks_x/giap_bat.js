// giap_bat.js — WAVE 5 L15: Bến xe Giáp Bát (Giap Bat interprovincial bus
// station), hand-built for ?map=osm. Real position: OSM way 882306394
// (building=transportation, "Bến xe Giáp Bát", Hoàng Mai, Hà Nội) at
// [105.8418504, 20.9802989] -> world (-1106.6, 5363.0) in the
// tools/osm/build.mjs equirectangular frame (origin Hoan Kiem
// 21.0288/105.8525, x=east, z=south+). VERIFIED by Photon forward + reverse
// geocode (reverse at that point returns the same building). The highway bus
// stop node 11684178762 on Giải Phóng sits at world (-1170.0, 5390.2), ~70 m
// west — consistent with a front facing the road.
// CAVEATS for the integrator: (1) the site is ~3.3 km SOUTH of the extracted
// map — index.json world bounds end at z1 2078.8, so this is beyond the
// ground plane with no tile coverage: KNOWN-OBB inert load, same situation as
// military_museum (S22, x -10161.4) and hanoi_museum (S08). Needs world-bounds
// growth or a clamp decision; relocation is a user level-design call.
// (2) OSM has NO building polygon for the way (Photon returns a Point only),
// so size/orientation are an estimate for a large interprovincial terminal:
// long axis parallel to the Giải Phóng/QL1A corridor (north-south here),
// front facing the road to the west -> ry = -PI/2 (front = world -X).
// Footprint 220 x 160 m is generous for one of the largest city bus
// terminals; single-storey hall + 3-storey office block at the east end.
// (3) Registry: ENTRIES one-liner `'giap_bat',` belongs to landmarks30c —
// NOT appended by the task author.
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// Structure: walled compound with a front gate (piers + 3 flag poles),
// forecourt with planters/benches, covered walk canopy, 150 m terminal hall
// with red sign band + glass + roof plant, 3-storey office block, bus yard
// with 19 parked intercity buses in two rows on marked bays, lamp standards,
// trees.
export const META = {
  id: 'giap_bat',
  name: 'Bến xe Giáp Bát',
  x: -1106.6, z: 5363.0, ry: -Math.PI / 2,
  width: 220, depth: 160, height: 16,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  wall: [0.55, 0.53, 0.50], stone: [0.62, 0.60, 0.56], stoneLt: [0.72, 0.70, 0.66],
  glass: [0.16, 0.24, 0.30], dark: [0.12, 0.11, 0.10], steel: [0.55, 0.57, 0.59],
  plaza: [0.70, 0.68, 0.63], yard: [0.58, 0.57, 0.54], line: [0.82, 0.80, 0.74],
  red: [0.70, 0.10, 0.08], letter: [0.92, 0.90, 0.86], roof: [0.30, 0.30, 0.29],
  leaf: [0.28, 0.45, 0.22], leaf2: [0.33, 0.50, 0.25], trunk: [0.36, 0.28, 0.20],
  lamp: [0.90, 0.88, 0.70],
  bus: [[0.16, 0.30, 0.55], [0.15, 0.42, 0.28], [0.62, 0.14, 0.12], [0.75, 0.60, 0.15], [0.72, 0.72, 0.70]],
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
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide });
  return _km;
}
// one parked intercity bus, long axis along x, centred (bx,bz), colour i%5
function bus(A, bx, bz, i) {
  const body = C.bus[i % 5];
  boxT(A, bx, 0, bz, 10.2, 0.6, 2.4, C.dark);                       // shadow/skirt
  boxT(A, bx, 0.55, bz, 11.5, 2.45, 2.7, body);                     // body y 0.55..3.0
  boxT(A, bx, 2.98, bz, 11.0, 0.28, 2.4, C.letter);                 // roof stripe
  const fx = bx + 5.76;                                             // windscreen at +x end
  q(A, [fx, 1.1, bz - 1.05], [fx, 1.1, bz + 1.05], [fx, 2.6, bz + 1.05], [fx, 2.6, bz - 1.05], 1, 0, 0, C.glass);
}
function tree(A, x, z) {
  boxT(A, x, 0, z, 0.35, 2.6, 0.35, C.trunk);
  boxT(A, x, 2.4, z, 3.4, 1.8, 3.4, C.leaf);
  boxT(A, x, 4.0, z, 2.4, 1.5, 2.4, C.leaf2);
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    // FRONT = +Z (world west, toward the road). Half-extents x ±110, z ±80.

    // ground zones: forecourt (z +58..+78), canopy floor (+48..+58),
    // side drives (x ±75..±106, z 22..48), bus yard (z -70..+22)
    boxT(A, 0, 0, 68, 214, 0.12, 20, C.plaza);
    boxT(A, 0, 0, 53, 154, 0.12, 10, C.plaza);
    for (const sx of [-1, 1]) boxT(A, sx * 90.5, 0, 35, 31, 0.1, 26, C.yard);
    boxT(A, 0, 0, -24, 212, 0.1, 92, C.yard);

    // perimeter wall + front gate (opening |x| < 12)
    boxT(A, 0, 0, -78, 216, 2.2, 0.3, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 108, 0, 0, 0.3, 2.2, 156, C.wall);
    for (const sx of [-1, 1]) boxT(A, sx * 60, 0, 78, 96, 2.2, 0.3, C.wall);
    for (const sx of [-1, 1]) {
      boxT(A, sx * 12, 0, 78, 2.4, 5.5, 2.4, C.stoneLt);            // gate pier
      boxT(A, sx * 12, 5.5, 78, 3.0, 0.6, 3.0, C.stone);            // pier cap
      boxT(A, sx * 12, 4.2, 79.3, 1.8, 0.8, 0.12, C.red);           // pier sign band
    }
    for (const fx of [-24, 0, 24]) {                                // flag poles
      boxT(A, fx, 0.15, 72, 0.25, 11, 0.25, C.steel);
      q(A, [fx + 0.12, 10.9, 72.12], [fx + 2.7, 10.5, 72.12], [fx + 2.7, 9.4, 72.12], [fx + 0.12, 9.8, 72.12], 0, 0, 1, C.red);
    }
    for (const px of [-48, -20, 20, 48]) {                          // forecourt planters + benches
      boxT(A, px, 0.12, 70, 3.4, 0.7, 1.4, C.stone);
      boxT(A, px, 0.82, 70, 2.9, 0.55, 1.0, C.leaf);
    }
    for (const bx of [-34, 34]) boxT(A, bx, 0.12, 64, 2.8, 0.5, 0.7, C.stoneLt);

    // covered walk canopy between forecourt and terminal doors
    boxT(A, 0, 5.6, 53, 152, 0.35, 9, C.stoneLt);
    for (let i = 0; i <= 10; i++) boxT(A, -70 + i * 14, 0, 56.5, 0.4, 5.6, 0.4, C.steel);

    // terminal hall: 150 x 24, y 0..9, front z=+48 faces the canopy
    boxT(A, 0, 0, 36, 150, 9, 24, C.stone);
    boxT(A, 0, 1.0, 48.1, 144, 3.0, 0.4, C.glass);                  // front glass band
    for (const x of [-40, 0, 40]) boxT(A, x, 0, 48.15, 10, 3.6, 0.3, C.dark);   // door groups
    for (let i = 0; i <= 9; i++) boxT(A, -67.5 + i * 15, 0, 48.1, 1.2, 9, 0.5, C.stoneLt); // mullions
    boxT(A, 0, 5.4, 48.2, 140, 2.2, 0.4, C.red);                    // sign band
    for (let i = 0; i < 10; i++) boxT(A, -58.5 + i * 13, 5.9, 48.45, 8, 1.2, 0.12, C.letter); // letter plates
    boxT(A, 0, 0.2, 23.85, 140, 2.6, 0.25, C.dark);                 // yard-side door band
    boxT(A, 0, 9, 47.6, 150.8, 1.2, 0.8, C.stoneLt);                // parapets
    boxT(A, 0, 9, 24.4, 150.8, 1.2, 0.8, C.stoneLt);
    for (const sx of [-1, 1]) boxT(A, sx * 74.6, 9, 36, 0.8, 1.2, 24, C.stoneLt);
    boxT(A, -40, 9.05, 32, 6, 1.6, 3, C.roof);                      // roof plant
    boxT(A, 30, 9.05, 40, 5, 1.4, 2.6, C.roof);
    boxT(A, 0, 9.1, 36, 60, 0.5, 4, C.glass);                       // skylight strip

    // office block at the east end: 34 x 28, y 0..13.5, 3 glass bands
    boxT(A, 93, 0, 36, 34, 13.5, 28, C.stone);
    for (let i = 0; i < 3; i++) boxT(A, 93, 3.2 + i * 3.5, 36, 34.4, 1.4, 28.4, C.glass);
    boxT(A, 93, 13.5, 36, 34.8, 0.8, 28.8, C.stoneLt);              // parapet cap
    boxT(A, 100, 14.3, 30, 8, 1.7, 8, C.stone);                     // stair bulkhead (top 16.0)
    boxT(A, 93, 0, 50.1, 4, 3.2, 0.3, C.dark);                      // office door

    // bus yard: bays + 19 buses in two rows (row1 z=+14, row2 z=-26)
    for (let i = 0; i <= 10; i++) {
      boxT(A, -100 + i * 20, 0.1, 14, 0.3, 0.05, 14, C.line);
      boxT(A, -100 + i * 20, 0.1, -26, 0.3, 0.05, 14, C.line);
    }
    let bi = 0;
    for (let i = 0; i < 10; i++) bus(A, -90 + i * 20, 14, bi++);
    for (let i = 0; i < 9; i++) bus(A, -80 + i * 20, -26, bi++);

    // lamp standards along the yard flanks
    for (const sx of [-1, 1]) for (const zz of [-55, -15]) {
      boxT(A, sx * 102, 0, zz, 0.2, 7, 0.2, C.steel);
      boxT(A, sx * 102, 7, zz, 0.9, 0.3, 0.5, C.lamp);
    }
    // trees: forecourt corners + yard flanks
    for (const t of [[-60, 74], [60, 74], [-104, -55], [-104, 15], [104, -55], [104, 15]]) tree(A, t[0], t[1]);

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
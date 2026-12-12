// ga_hanoi_station.js — BACKLOG WAVE 7 Y16: Ga Hà Nội (Hanoi railway station),
// hand-built for ?map=osm. ANCHORS (local data only, WAVE 7 rule):
//   landmarks.json items.gaHaNoi {kind train_station} ring 21 pts, bbox
//     x[-1197.9,-1172.2] z[358,633.4] = 25.7 x 275.4 m, long axis N-S;
//     identical ring in tile t_-3_0 buildings[1] (kind train_station, h 16,
//     levels 5) = the data stand-in UNDER this model (integrator: suppress it,
//     iconHide-style, K04/long_bien precedent, else z-fight);
//   tile t_-3_0 rail: 65 chains, the yard ones run N-S at x[-1252,-1230]
//     z[287,500+] = ~40 m WEST of the ring (track side);
//   tile t_-3_0 roads: narrow (w4) streets meet the ring EAST edge at
//     z[426,500] = forecourt side; POIs (hotels/cafes/marts) cluster east;
//   stock/thamkhao/ga-ha-noi/{1,2,3}.jpg (REAL photos): 2.jpg night front =
//     cream Indochine block, deep white cornice, FLAT roofline, central
//     section carries the big gold-letter name board + parapet balustrade;
//     3.jpg = tree-lined town street beside the station.
// Local space: origin = ring bbox centre, ground y=0, FRONT=+X (east, town),
// Y up, metres. One vertex-coloured BufferGeometry, never throws.
// HN05 (ngo-hanoi3, WAVE 11): cream palette, ground-floor arcade + pier
//   rhythm on the town face, pilaster division, moulding sill/hood lines,
//   lattice screen + gold name board, double-row forecourt trees.
// WL08 (hunt-c, 2026-12-11, WAVE 13): THAM_VAN Ga Hà Nội 3/10 remaining
//   remarks — (a) FILE WAS CORRUPT in play-v6 (whole module duplicated by a
//   bad append at 15:32 => SyntaxError => loadLandmark catch => station not
//   rendered at all); this file de-dups it (single module, HN05 half kept);
//   (b) proportions: hall shortened 264 m -> 176 m visual length (ring 275 m
//   kept = landmarks.json footprint rule; canopy/apron/plaza still fill it),
//   wings raised to 3 storeys (~10 m), TALLER 4-storey central block (~15 m)
//   protruding on the town face = stepped massing centre > wings per photos;
//   (c) per-window hoods + sills on both upper bands (Indochine window
//   frames), layered cornice + parapet balustrade on wings and centre.
//   META height 11->16 / colH 10->13 follow the new geometry; ring footprint
//   (width 26, depth 275) UNCHANGED. Still ONE merged geometry = 1 draw call.
export const META = {
  id: 'ga_hanoi_station',
  name: 'Ga Hà Nội',
  x: -1185.05, z: 495.7, ry: 0,
  width: 26, depth: 275, height: 16, colH: 13,
};
// rotated-META rect for wiring (ry=0): world AABB of the footprint
export const FOOTPRINT_WORLD = [
  [-1198.05, 358.2], [-1172.05, 358.2], [-1172.05, 633.2], [-1198.05, 633.2],
];

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  cream: [0.82, 0.78, 0.68], creamDk: [0.70, 0.66, 0.56], ochre: [0.76, 0.62, 0.40],
  tile: [0.26, 0.29, 0.27], tileDk: [0.20, 0.22, 0.21], dark: [0.12, 0.14, 0.16],
  stone: [0.66, 0.64, 0.60], stoneDk: [0.52, 0.50, 0.47], conc: [0.62, 0.60, 0.56],
  gravel: [0.55, 0.53, 0.50], gold: [0.80, 0.65, 0.25], leaf: [0.27, 0.45, 0.22],
  white: [0.88, 0.86, 0.80],
  leafDk: [0.20, 0.34, 0.17], trunk: [0.35, 0.26, 0.18], red: [0.55, 0.16, 0.12],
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
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // ground: gravel apron on the track (west) side + concrete under hall
    boxT(A, -22, 0, 0, 22, 0.1, 268, C.gravel);
    boxT(A, 0, 0, 0, 26, 0.12, 268, C.conc);

    // ---- wings: 3-storey cream hall, WL08 length 176 m (z ±88) ----
    boxT(A, -1, 0.12, 0, 21, 9.9, 176, C.cream);            // wing volume, top 10.02
    boxT(A, -1, 0.12, 0, 21.4, 1.1, 176.4, C.ochre);        // plinth band
    // HN05: ground-floor arcade on the town face — recessed dark opening
    // band + pier rhythm (thamkhao 2.jpg: row of large lit openings)
    boxT(A, 9.62, 0.12, 0, 0.24, 3.1, 172, C.dark);
    for (let z = -84; z <= 84; z += 8) boxT(A, 9.75, 0.12, z, 0.55, 3.3, 1.1, C.cream);
    // window bands (storeys 2+3), sills, per-bay hoods, pilasters (WL08)
    for (const sx of [-1, 1]) {
      boxT(A, -1 + sx * 10.5, 3.9, 0, 0.35, 2.0, 168, C.dark);   // storey-2 band
      boxT(A, -1 + sx * 10.5, 7.0, 0, 0.35, 2.0, 168, C.dark);   // storey-3 band
      boxT(A, -1 + sx * 10.6, 3.72, 0, 0.5, 0.18, 170, C.creamDk); // sill
      boxT(A, -1 + sx * 10.6, 6.82, 0, 0.5, 0.18, 170, C.creamDk); // sill
      for (let z = -80; z <= 80; z += 8) {                         // per-bay hoods
        boxT(A, -1 + sx * 10.78, 5.95, z, 0.56, 0.22, 2.6, C.creamDk);
        boxT(A, -1 + sx * 10.78, 9.05, z, 0.56, 0.22, 2.6, C.creamDk);
      }
      for (let z = -84; z <= 84; z += 8)                           // pilasters
        boxT(A, -1 + sx * 10.62, 3.4, z, 0.45, 6.6, 0.9, C.creamDk);
    }
    // WL08: layered cornice + parapet balustrade on the wing roofline
    boxT(A, -1, 10.02, 0, 22.0, 0.45, 177.2, C.creamDk);      // fascia
    boxT(A, -1, 10.47, 0, 22.6, 0.55, 177.8, C.white);        // main cornice
    for (const px of [-11.9, 9.9]) {
      boxT(A, px, 11.02, 0, 0.45, 0.75, 176, C.white);        // balustrade wall
      boxT(A, px, 11.77, 0, 0.6, 0.12, 176.4, C.white);       // cap
    }
    // end walls with tile caps close the hall volume at N and S
    for (const sz of [-1, 1]) {
      boxT(A, -1, 0.12, sz * 88.6, 22.0, 9.9, 1.4, C.cream);
      boxT(A, -1, 10.02, sz * 88.6, 22.4, 0.4, 1.8, C.tile);
    }

    // ---- central block: 4 storeys, protrudes on the town face (WL08) ----
    boxT(A, 10.0, 0.12, 0, 7.0, 12.9, 26, C.cream);          // x 6.5..13.5, top 13.02
    boxT(A, 10.0, 0.12, 0, 7.4, 1.1, 26.4, C.ochre);         // plinth
    boxT(A, 13.62, 3.42, 0, 0.34, 0.28, 26, C.creamDk);      // string course
    boxT(A, 13.62, 10.02, 0, 0.34, 0.28, 26, C.creamDk);     // string course
    // storey-2 windows + hoods on the block face
    for (const sz of [-1, 1]) {
      boxT(A, 13.44, 3.9, sz * 6.0, 0.12, 2.0, 2.4, C.dark);
      boxT(A, 13.52, 5.95, sz * 6.0, 0.34, 0.22, 3.0, C.creamDk);
    }
    // WL08/SỬA: bigger clear entrance — tall arched portal + frame + hood
    boxT(A, 13.4, 0.12, 0, 0.4, 5.6, 7.0, C.dark);           // doorway
    boxT(A, 13.4, 5.72, 0, 0.4, 0.6, 7.8, C.creamDk);        // arch lintel
    for (const sz of [-1, 1])
      boxT(A, 13.5, 0.12, sz * 4.2, 0.5, 6.2, 1.2, C.cream); // portal pilasters
    boxT(A, 13.55, 6.32, 0, 0.6, 0.45, 8.6, C.white);        // portal hood
    for (let i = 0; i < 3; i++)                              // entry steps east
      boxT(A, 13.9 + i * 0.8, 0.12, 0, 0.8, 0.85 - i * 0.25, 9.0, C.stone);
    // HN05 lattice screen (resized) carrying the gold-letter name board
    boxT(A, 13.44, 6.9, 0, 0.12, 3.0, 19, C.dark);           // recess panel
    for (let z = -8.8; z <= 8.8; z += 1.6) boxT(A, 13.54, 6.9, z, 0.1, 3.0, 0.12, C.cream);
    for (const y of [6.9, 7.9, 8.9, 9.78]) boxT(A, 13.54, y, 0, 0.1, 0.12, 19, C.cream);
    boxT(A, 13.62, 7.55, 0, 0.26, 1.5, 14, C.white);         // board panel
    boxT(A, 13.68, 7.85, 0, 0.2, 0.9, 12, C.gold);           // lettering band
    // storey-4 windows + hoods
    for (const z of [-8, 0, 8]) {
      boxT(A, 13.44, 10.35, z, 0.12, 1.9, 2.4, C.dark);
      boxT(A, 13.52, 12.3, z, 0.34, 0.22, 3.0, C.creamDk);
    }
    // block cornice + parapet + gold finials (flat roofline per photo)
    boxT(A, 10.0, 13.02, 0, 8.0, 0.5, 27.2, C.creamDk);
    boxT(A, 10.0, 13.52, 0, 8.6, 0.6, 27.8, C.white);
    boxT(A, 10.0, 14.12, 0, 8.0, 0.75, 26.8, C.white);       // parapet
    boxT(A, 10.0, 14.87, 0, 8.4, 0.12, 27.2, C.white);       // cap
    for (const sz of [-1, 1]) boxT(A, 10.0, 14.99, sz * 12.6, 0.5, 0.8, 0.5, C.gold);
    // flanking piers step the massing block > piers > wings
    for (const sz of [-1, 1]) {
      boxT(A, 10.2, 0.12, sz * 14.4, 5.6, 11.6, 2.2, C.cream);
      boxT(A, 10.2, 11.72, sz * 14.4, 6.0, 0.5, 2.6, C.creamDk);
      boxT(A, 10.2, 12.22, sz * 14.4, 1.1, 0.9, 1.1, C.gold);
    }

    // platform canopy on the track (west) side: long slate slab on posts,
    // abutting the hall wall (canopy outlasts the shortened hall = platforms)
    boxT(A, -15.2, 5.0, 0, 6.4, 0.35, 252, C.tile);
    boxT(A, -18.3, 4.6, 0, 0.3, 0.75, 252, C.tileDk);        // fascia
    for (let z = -120; z <= 120; z += 20) {
      boxT(A, -17.6, 0.12, z, 0.35, 4.9, 0.35, C.stoneDk);   // outer posts
      boxT(A, -12.6, 0.12, z, 0.35, 4.9, 0.35, C.stoneDk);   // wall posts
    }

    // forecourt (east): plaza slab, two tree rows, planters, bollard lamps
    boxT(A, 25, 0, 0, 24, 0.14, 200, C.conc);
    boxT(A, 36.6, 0.14, 0, 0.8, 0.5, 200, C.stoneDk);        // kerb edge
    for (let z = -80; z <= 80; z += 20) tree(A, 34, z, 3.6);
    for (let z = -72; z <= 72; z += 24) tree(A, 35.5, z, 3.0); // HN05: 2nd row
    for (const sz of [-1, 1]) {
      boxT(A, 16.2, 0.14, sz * 9.5, 2.2, 0.65, 2.2, C.stone);   // planter
      boxT(A, 16.2, 0.79, sz * 9.5, 1.7, 0.55, 1.7, C.leaf);    // shrub
      boxT(A, 16.5, 0.14, sz * 50, 0.3, 3.4, 0.3, C.stoneDk);   // bollard
      boxT(A, 16.5, 3.54, sz * 50, 0.7, 0.5, 0.7, C.gold);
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

// forecourt shade tree (trunk + 2 canopy boxes), base at plaza top y=0.14
function tree(A, x, z, s) {
  const y0 = 0.14, t = 2.6 * s / 3.2;
  boxT(A, x, y0, z, 0.5, t, 0.5, C.trunk);
  boxT(A, x, y0 + t, z, s, 1.3 * s / 3.2, s, C.leaf);
  boxT(A, x, y0 + t + 1.3 * s / 3.2, z, s * 0.7, 1.1 * s / 3.2, s * 0.7, C.leafDk);
}

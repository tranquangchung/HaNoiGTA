// central_circus.js — BACKLOG WAVE 7 K07: Rạp xiếc Trung ương (Vietnam National
// Circus, Tran Nhan Tong street, Ba Dinh), hand-built for ?map=osm.
// Anchor: landmarks.json places[96] {name "Rạp xiếc Trung ương", kind theatre,
// 25-pt near-circular ring, extent x[-1072.7,-1022.2] z[1310,1360.1], a=1970,
// lv:0, h:0} — h:0 = data-only stand-in, real geometry missing (lead ruling
// 2026-12-11: a data ring+name IS an anchor; build new file; the ENTRIES line
// rides the lead registry batch). Centre = ring bbox centre (-1047.45,
// 1335.05) -> META (-1047.5, 1335.1); inside MAP LIMIT (x -4935..1818,
// z -5108..2079). Ring is near-circular (50.5 x 50.1 m) -> circular drum +
// dome, drum r 24.5, dome rim r 25.2, apex y 19.5, finial to y 21.0 = META
// height. Facing is an estimate (ring is symmetric; the street face is not
// derivable from the point data): ry=0, front=+Z, entrance porch on +Z.
// Porch/canopy/step overhang the META footprint by ~3 m (+Z) — structural
// overhang, not a sizing defect (keangnam_landmark_72 /
// national_convention_centre precedent, landmarks_x/index.js I03 note);
// collider covers the body. KT14 v2 (NT v1 SỬA) adds blue arch gate (z ~31),
// plaza annulus (r ~38) and side wings (x ~±31): larger structural overhangs,
// same precedent; collider still covers the body.
// Local space: origin = footprint centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry, never throws.
export const META = {
  id: 'central_circus',
  name: 'Rạp xiếc Trung ương',
  x: -1047.5, z: 1335.1, ry: 0,
  width: 50.5, depth: 50.1, height: 21,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const TAU = Math.PI * 2;
const C = {
  cream: [0.84, 0.79, 0.68], white: [0.90, 0.88, 0.82], stone: [0.66, 0.64, 0.60],
  red: [0.52, 0.17, 0.13], darkRed: [0.42, 0.13, 0.10], glass: [0.15, 0.20, 0.24],
  dark: [0.12, 0.11, 0.10], iron: [0.55, 0.56, 0.58], yellow: [0.85, 0.65, 0.13],
  // KT14 v2 (NT v1 SỬA): light walls, blue mouldings/gate, gold trim, paving
  wall: [0.87, 0.88, 0.89], blue: [0.29, 0.45, 0.62], blueDk: [0.19, 0.32, 0.47],
  gold: [0.78, 0.64, 0.35], walk: [0.58, 0.58, 0.59],
  // Y16 (fp3) grounds shading
  leaf: [0.27, 0.45, 0.22], leafDk: [0.20, 0.34, 0.17], trunk: [0.35, 0.26, 0.18],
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
// cylinder side wall: seg outward-facing quads at radius r, y0..y0+h
function cylW(A, y0, h, r, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU, am = (a0 + a1) / 2;
    q(A, [r * Math.cos(a0), y0, r * Math.sin(a0)], [r * Math.cos(a1), y0, r * Math.sin(a1)],
      [r * Math.cos(a1), y0 + h, r * Math.sin(a1)], [r * Math.cos(a0), y0 + h, r * Math.sin(a0)],
      Math.cos(am), 0, Math.sin(am), c);
  }
}
// horizontal annulus cap at height y, ri..ro, seg quads, normal up
function ring(A, y, ri, ro, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
    q(A, [ri * Math.cos(a0), y, ri * Math.sin(a0)], [ro * Math.cos(a0), y, ro * Math.sin(a0)],
      [ro * Math.cos(a1), y, ro * Math.sin(a1)], [ri * Math.cos(a1), y, ri * Math.sin(a1)], 0, 1, 0, c);
  }
}
// cone/dome: rim radius r at y0 to apex y0+h, seg triangles
function cone(A, y0, r, h, seg, c) {
  const L = Math.hypot(r, h) || 1, ny = h / L, nr = r / L;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU, am = (a0 + a1) / 2;
    tri(A, [r * Math.cos(a0), y0, r * Math.sin(a0)], [r * Math.cos(a1), y0, r * Math.sin(a1)],
      [0, y0 + h, 0], nr * Math.cos(am), ny, nr * Math.sin(am), c);
  }
}
// vertical relief quad on a cylinder surface at angle a (chord w, y0..y1)
function relief(A, a, r, w, y0, y1, c) {
  const tx = -Math.sin(a), tz = Math.cos(a);
  const cx = r * Math.cos(a), cz = r * Math.sin(a);
  q(A, [cx - tx * w / 2, y0, cz - tz * w / 2], [cx + tx * w / 2, y0, cz + tz * w / 2],
    [cx + tx * w / 2, y1, cz + tz * w / 2], [cx - tx * w / 2, y1, cz - tz * w / 2],
    Math.cos(a), 0, Math.sin(a), c);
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
    const SEG = 32;
    // stone podium step, light drum + blue trims, white cornice, red dome
    cylW(A, 0, 0.6, 25.2, SEG, C.stone);
    ring(A, 0.6, 24.5, 25.2, SEG, C.stone);
    cylW(A, 0.6, 9.9, 24.5, SEG, C.wall);             // drum y 0.6..10.5 (v2: light wall)
    cylW(A, 0.6, 0.22, 24.62, SEG, C.blue);           // blue base trim ring
    cylW(A, 10.28, 0.22, 24.62, SEG, C.blue);         // blue top trim under cornice
    cylW(A, 10.5, 0.5, 25.0, SEG, C.white);           // cornice y 10.5..11.0
    ring(A, 11.0, 24.5, 25.0, SEG, C.white);
    cone(A, 11.0, 25.2, 8.5, SEG, C.red);             // dome rim y11 -> apex 19.5
    cylW(A, 19.5, 0.9, 0.35, 8, C.iron);              // finial 19.5..20.4
    cone(A, 20.4, 0.5, 0.6, 8, C.darkRed);            // tip to y 21.0 = META height
    // pilaster reliefs + window slits around the drum; entrance sector skipped
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const da = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
      if (Math.abs(da) < 0.42) continue;              // front sector -> porch
      relief(A, a, 24.62, 1.1, 0.6, 10.5, C.white);   // pilaster
      relief(A, a + TAU / 64, 24.63, 0.26, 0.82, 10.28, C.blue); // blue rib (v2 SỬA #3)
      relief(A, a + TAU / 32, 24.62, 1.5, 5.6, 8.6, C.glass); // window between
    }
    // entrance porch (+Z): body, canopy, door, step, 2 flag poles
    boxT(A, 0, 0, 26.0, 12, 6.5, 4.0, C.wall);        // z 24..28 (v2: light wall)
    boxT(A, 0, 6.5, 26.4, 14, 0.45, 5.2, C.white);    // canopy
    // v2 SỬA #2: big 3-leaf entrance + blue surround (was one small dark door)
    boxT(A, 0, 0, 27.92, 8.6, 5.1, 0.16, C.blueDk);   // surround panel z 27.84..28.00
    for (const dx of [-2.7, 0, 2.7])
      boxT(A, dx, 0.1, 28.06, 2.4, 4.6, 0.12, C.glass); // 3 leaves proud of panel
    boxT(A, 0, 4.7, 28.06, 8.6, 0.4, 0.14, C.gold);   // header band over doors
    boxT(A, 0, 0, 28.8, 14, 0.3, 1.6, C.stone);       // step
    for (const fx of [-8.5, 8.5]) {
      boxT(A, fx, 0, 27.2, 0.3, 8.5, 0.3, C.iron);
      q(A, [fx + 0.15, 8.3, 27.3], [fx + 2.2, 7.95, 27.3], [fx + 2.2, 7.1, 27.3], [fx + 0.15, 7.45, 27.3], 0, 0, 1, C.red);
      q(A, [fx + 0.5, 7.92, 27.36], [fx + 1.0, 7.82, 27.36], [fx + 1.0, 7.45, 27.36], [fx + 0.5, 7.55, 27.36], 0, 0, 1, C.yellow);
    }
    // --- KT14 v2 SỬA #1: free-standing blue arch gate across the forecourt
    // (refs w_2/w_3: curved steel beam on 2 columns spanning the plaza front).
    // Beam top y ~7.95 stays clear of the lettering band (y 8.75+). ---
    for (const gx of [-16, 16]) {
      boxT(A, gx, 0, 31.0, 1.4, 0.35, 1.4, C.stone);     // column base
      boxT(A, gx, 0.35, 31.0, 0.85, 4.65, 0.85, C.blue); // column to y 5.0
      boxT(A, gx, 4.2, 31.0, 0.7, 1.4, 0.7, C.blueDk);   // beam-end drop
    }
    const ARCH_N = 16, ARCH_X = 16.0;
    for (let i = 0; i < ARCH_N; i++) {
      const x0 = -ARCH_X + (2 * ARCH_X * i) / ARCH_N;
      const x1 = -ARCH_X + (2 * ARCH_X * (i + 1)) / ARCH_N;
      const xm = (x0 + x1) / 2;
      const y = 5.0 + 2.4 * (1 - (xm * xm) / (ARCH_X * ARCH_X)); // parabola 5.0..7.4
      boxT(A, xm, y, 31.0, (x1 - x0) + 0.12, 0.55, 0.7, i % 2 ? C.blue : C.blueDk);
    }
    // --- Y16 (fp3) realism pass: 4 shade trees ringing the podium at r ~31 m,
    // clear of the porch (front sector) and the flag poles; insertion-only ---
    for (const [tx, tz] of [[30, 12], [-30, 12], [26, -18], [-26, -18]]) tree(A, tx, tz, 3.4);
    // --- KT14: static forecourt props (taxi rank + scooter rows), +Z front.
    // Per PHIẾU (DOISONG/102,130,014,053,083). STATIC props only (scooter-spawn
    // trap); merged into this one BufferGeometry -> +0 draw calls. ---
    const KC = {
      tw: [0.95, 0.95, 0.96], tb: [0.12, 0.35, 0.66], tr: [0.78, 0.06, 0.18],
      lemon: [0.84, 0.87, 0.14], lime: [0.23, 0.67, 0.21], plate: [1.0, 0.84, 0.0],
      red: [0.80, 0.0, 0.0], blk: [0.10, 0.10, 0.10], wht: [0.91, 0.91, 0.91],
      crm: [0.93, 0.90, 0.84], orange: [1.0, 0.42, 0.07], umb: [0.91, 0.09, 0.36],
      pot: [0.65, 0.62, 0.56], plant: [0.21, 0.44, 0.16],
    };
    taxi(A, -13, 34.0, KC.tw, KC.tb, KC.tr);        // white/blue/red taxi (102)
    taxi(A, 13, 34.5, KC.lemon, KC.lime, KC.plate); // lemon taxi (130)
    const skc = [KC.red, KC.blk, KC.wht, KC.crm];
    let si = 0;
    for (const sx of [-21, -18, -15, -12]) scooter(A, sx, 37.0, skc[si++ % 4]);
    for (const sx of [12, 15, 18, 21]) scooter(A, sx, 37.0, skc[si++ % 4]);
    for (const [ox, oz] of [[-10, 33.2], [10, 33.8], [-16.5, 34.6]]) {
      coneAt(A, ox, oz, 0, 0.24, 0.55, 8, KC.orange);
      boxT(A, ox, 0.2, oz, 0.3, 0.09, 0.3, KC.wht); // reflective band
    }
    boxT(A, 10.5, 0, 30.5, 0.09, 2.2, 0.09, C.iron);          // umbrella pole
    coneAt(A, 10.5, 30.5, 2.05, 1.25, 0.5, 10, KC.umb);       // red canopy (130)
    for (const px of [-5.5, 5.5]) {                           // planters, step sides
      boxT(A, px, 0, 30.2, 0.72, 0.5, 0.72, KC.pot);
      boxT(A, px, 0.5, 30.2, 0.95, 0.75, 0.95, KC.plant);
    }
    // --- KT14 v2 SỬA #5: plaza pavement + kerbs, front sidewalk, side wings,
    // lamp posts (refs w_2/w_3: paved forecourt, low white side wings). ---
    ring(A, 0.05, 25.4, 38.0, SEG, C.walk);           // paved forecourt annulus
    ring(A, 0.14, 25.2, 25.8, SEG, C.stone);          // kerb ring at podium
    ring(A, 0.14, 37.5, 38.0, SEG, C.stone);          // outer kerb (street edge)
    boxT(A, 0, 0.02, 39.7, 46, 0.14, 3.2, C.stone);   // front sidewalk strip z 38.1..41.3
    for (const wx of [-31, 31]) {                     // low side wings (w_3 refs)
      boxT(A, wx, 0, -8, 9, 4.2, 7, C.wall);
      boxT(A, wx, 4.2, -8, 9.8, 0.4, 7.8, C.white);   // wing cornice
      boxT(A, wx, 1.3, -4.44, 6.4, 1.5, 0.12, C.glass); // window band, plaza face
    }
    for (const [lx, lz] of [[-19, 32], [19, 32], [-7, 35.5], [7, 35.5]]) {
      boxT(A, lx, 0, lz, 0.16, 4.6, 0.16, C.iron);    // lamp post
      boxT(A, lx, 4.6, lz, 0.5, 0.28, 0.5, C.gold);   // lamp head
      boxT(A, lx, 4.88, lz, 0.66, 0.12, 0.66, C.iron); // cap
    }
    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = META.id;
      group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
      // --- KT14 v2 SỬA #2: 'RẠP XIẾC TRUNG ƯƠNG' lettering — curved band on
      // the drum front (canvas texture, gj02 pattern; browser only, node smoke
      // skips via typeof document guard). +1 draw call. UV u flipped so text
      // reads left-to-right for a viewer at +Z; v=1 at band top (flipY). ---
      if (typeof document !== 'undefined' && THREE.CanvasTexture &&
          THREE.MeshStandardMaterial && THREE.BufferGeometry && THREE.Float32BufferAttribute) {
        const cv = document.createElement('canvas');
        cv.width = 1024; cv.height = 128;
        const g2 = cv.getContext('2d');
        if (g2) {
          g2.clearRect(0, 0, 1024, 128);
          g2.font = 'bold 76px sans-serif';
          g2.textAlign = 'center'; g2.textBaseline = 'middle';
          g2.lineWidth = 3; g2.strokeStyle = '#3A2E12';
          g2.strokeText('RẠP XIẾC TRUNG ƯƠNG', 512, 66);
          g2.fillStyle = '#C8A24A';
          g2.fillText('RẠP XIẾC TRUNG ƯƠNG', 512, 66);
          const tex = new THREE.CanvasTexture(cv);
          if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          const R = 24.72, Y0 = 8.75, Y1 = 10.28, A0 = Math.PI / 2 - 0.46, SG = 24;
          const pos = [], nor = [], uvs = [];
          for (let i = 0; i < SG; i++) {
            const a0 = A0 + (0.92 * i) / SG, a1 = A0 + (0.92 * (i + 1)) / SG;
            const u0 = 1 - i / SG, u1 = 1 - (i + 1) / SG;
            const c0 = R * Math.cos(a0), s0 = R * Math.sin(a0);
            const c1 = R * Math.cos(a1), s1 = R * Math.sin(a1);
            const am = (a0 + a1) / 2, nx = Math.cos(am), nz = Math.sin(am);
            const P = [[c0, Y0, s0, u0, 0], [c1, Y0, s1, u1, 0], [c1, Y1, s1, u1, 1], [c0, Y1, s0, u0, 1]];
            for (const vi of [0, 2, 1, 0, 3, 2]) {
              const v = P[vi];
              pos.push(v[0], v[1], v[2]); nor.push(nx, 0, nz); uvs.push(v[3], v[4]);
            }
          }
          const sg = new THREE.BufferGeometry();
          sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          sg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
          sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
          sg.computeBoundingSphere();
          const smat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, metalness: 0.05 });
          const smesh = new THREE.Mesh(sg, smat);
          smesh.name = META.id + '_sign';
          group.add(smesh);
        }
      }
    }
    return { group, tris };
  } catch (e) { return null; }
}

// low-poly rounded crown lobe: 8-tri octahedron blob, centre (cx,cy,cz), radius r
function blob(A, cx, cy, cz, r, c) {
  const P = [[r, 0, 0], [-r, 0, 0], [0, 0.85 * r, 0], [0, -0.55 * r, 0], [0, 0, r], [0, 0, -r]]
    .map(v => [cx + v[0], cy + v[1], cz + v[2]]);
  const F = [[0, 4, 2], [4, 1, 2], [1, 5, 2], [5, 0, 2], [4, 0, 3], [1, 4, 3], [5, 1, 3], [0, 5, 3]];
  for (const f of F) {
    const a = P[f[0]], b = P[f[1]], d = P[f[2]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const L = Math.hypot(nx, ny, nz) || 1;
    tri(A, a, b, d, nx / L, ny / L, nz / L, c);
  }
}
// KT14 v2 SỬA #4: natural shade tree — slim trunk + 3 blob crowns (was boxes)
function tree(A, x, z, s) {
  const u = s / 3.2;
  const t = 3.4 * u;                                  // trunk h ~3.64 at s=3.4
  boxT(A, x, 0, z, 0.44 * u, t, 0.44 * u, C.trunk);   // slim trunk
  blob(A, x, t + 0.95 * u, z, 1.2 * u, C.leaf);       // main crown ~r 1.28u
  blob(A, x + 0.55 * u, t + 1.55 * u, z - 0.3 * u, 0.82 * u, C.leafDk);
  blob(A, x - 0.6 * u, t + 1.3 * u, z + 0.35 * u, 0.72 * u, C.leaf);
}

// KT14 helpers — insertion-only, boxy low-poly like tree(); base at y=0.
// cone() above is origin-centred; coneAt adds an (cx,cz) offset.
function coneAt(A, cx, cz, y0, r, h, seg, c) {
  const L = Math.hypot(r, h) || 1, ny = h / L, nr = r / L;
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU, am = (a0 + a1) / 2;
    tri(A, [cx + r * Math.cos(a0), y0, cz + r * Math.sin(a0)],
      [cx + r * Math.cos(a1), y0, cz + r * Math.sin(a1)],
      [cx, y0 + h, cz], nr * Math.cos(am), ny, nr * Math.sin(am), c);
  }
}
// taxi: 5-seat car, length along X, boxT hull + glass cabin + roof sign + livery
function taxi(A, cx, cz, body, stripe, accent) {
  boxT(A, cx, 0.32, cz, 4.2, 0.75, 1.7, body);            // hull y 0.32..1.07
  boxT(A, cx - 0.25, 1.07, cz, 2.1, 0.5, 1.5, C.glass);   // cabin glass
  boxT(A, cx - 0.25, 1.57, cz, 1.9, 0.12, 1.4, body);     // roof
  boxT(A, cx - 0.25, 1.69, cz, 0.9, 0.22, 0.35, C.white); // roof TAXI sign
  boxT(A, cx, 0.62, cz + 0.86, 4.2, 0.22, 0.03, stripe);  // livery stripe
  boxT(A, cx, 0.62, cz - 0.86, 4.2, 0.22, 0.03, stripe);
  boxT(A, cx + 2.11, 0.5, cz, 0.04, 0.5, 1.5, accent);    // front accent panel
  for (const [wx, wz] of [[-1.45, 0.8], [1.45, 0.8], [-1.45, -0.8], [1.45, -0.8]])
    boxT(A, cx + wx, 0, cz + wz, 0.62, 0.4, 0.24, C.dark); // wheels
}
// scooter: length along Z, 2 wheels + deck + seat + handlebar
function scooter(A, cx, cz, c) {
  boxT(A, cx, 0, cz + 0.62, 0.24, 0.42, 0.24, C.dark);
  boxT(A, cx, 0, cz - 0.62, 0.24, 0.42, 0.24, C.dark);
  boxT(A, cx, 0.3, cz, 0.42, 0.28, 1.5, c);
  boxT(A, cx, 0.58, cz - 0.25, 0.38, 0.2, 0.62, C.dark);
  boxT(A, cx, 0.86, cz + 0.6, 0.52, 0.07, 0.07, C.iron);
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
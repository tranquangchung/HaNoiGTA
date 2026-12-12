// o_quan_chuong.js — L14: Cổng Ô Quan Chương (O Quan Chuong gate), hand-built landmark_x file.
// The last surviving gate of the Thang Long citadel (1802, Nguyen dynasty). Improves the
// old landmarks.js `oqc()` stub on the SAME footprint/placement convention (frame frontLong
// + hint [1,0]: facade = min-area-OBB long axis, front faces the +x hemisphere = east):
//   - ONE REAL SEE-THROUGH ARCH PASSAGE (extruded wall shapes with an arch hole + a swept
//     barrel-vault soffit) instead of the old dark quad fake arches — walkable, raycast-open;
//   - mustard-yellow-ochre repaint palette (the gate's famous 1933 colour) with cream trim;
//   - upper storey + grey-tile gable roof, ridge-end and eave-corner horns (翘角), framed
//   - name plaque on BOTH faces, stone plinth with a flush paving strip through the passage.
//
// LOCAL COORDS (landmarks_x contract): origin = footprint centre, +Z = front (east-ish),
// Y up, ground y=0. Footprint = min-area OBB of the landmarks.json oqc ring (world metres):
// 16.59 m (local X) x 8.01 m (local Z); world centre (-31.43, -943.22), ry = 1.7985 rad
// maps local +Z -> (0.974, -0.226) (east, the +x-hemisphere front of the old frame() rule)
// and local +X -> (-0.226, -0.974) (the ring's long axis, north-south, along Hung Vuong).
// The ring is irregular (gate + wall stubs); the OBB + 0.4 m collider margin covers it.
//
// Palette mirrors the landmarks_x sRGB hex conventions; build() converts to linear vertex
// colours (pow 2.2) and merges every primitive into ONE vertex-coloured mesh (one draw
// call). No addon imports; build must never throw.

export const META = {
  id: 'o_quan_chuong',
  name: 'Ô Quan Chương',
  x: -31.43,
  z: -943.22,
  ry: 1.7985,          // +103.0 deg: front (local +Z) faces east, per the old frame() rule
  width: 17.0,         // real OBB 16.59 along local X + 0.4 collider margin
  depth: 8.4,          // real OBB 8.01 along local Z + 0.4 collider margin
  height: 10.6,        // ridge-horn tips
  colH: 8.1,           // collider height: body + upper storey to just under the eaves
};

const C = {
  wall: 0xc9a24b,     // mustard-yellow ochre (the 1933 repaint)
  wallDk: 0xb8923f,   // upper storey, slightly weathered
  trim: 0xe6dcc0,     // cream cornices / arch dressing / string course
  trimDk: 0xd8cba8,   // pilasters
  stone: 0x8f8a80,    // plinth
  pave: 0x9a958c,     // passage paving (flush)
  vault: 0x35302a,    // barrel-vault soffit (dark stone)
  dark: 0x2e2822,     // window glass / plaque board
  tile: 0x5a544c,     // grey-brown tile roof
  tileDk: 0x45403a,   // ridge cap + horns
};

let T = null; // THREE, injected by build()

// ---------- vertex-colour bucket (merges every primitive into one mesh) ----------
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, ix = geo.index;
    const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(r, g, b);
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    geo.dispose();
  }
  mesh(mat) {
    if (!this.v) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return new T.Mesh(g, mat);
  }
}

class Parts {
  constructor() { this.list = []; }
  put(g, hex) { this.list.push([g, hex]); return g; }
  box(w, h, d, x, y, z, hex, ry = 0) {
    const g = new T.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
  // flat-shaded quad a,b,c,d (counter-clockwise seen from the normal side)
  quad(a, b, c, d, hex) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const L = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((k) => k / L);
    const pos = [], nrm = [];
    for (const p of [a, b, c, a, c, d]) { pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    return this.put(g, hex);
  }
  // wall plate (XY shape, extruded along +Z by t) with a real arch hole: rect jambs +
  // semicircular head, opening reaches the ground. Caller translates into place.
  archWall(W, H, t, aw, spring, hex, zc) {
    const s = new T.Shape();
    s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, H); s.lineTo(-W / 2, H); s.lineTo(-W / 2, 0);
    const h = new T.Path();
    h.moveTo(-aw / 2, 0); h.lineTo(-aw / 2, spring);
    h.absarc(0, spring, aw / 2, Math.PI, 0, true);
    h.lineTo(aw / 2, 0); h.lineTo(-aw / 2, 0);
    s.holes.push(h);
    const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 });
    g.translate(0, 0, zc);
    return this.put(g, hex);
  }
  // cream dressing band hugging the arch (outer r1 = aw/2+band), legs down to y=0.6
  archBand(aw, spring, band, t, hex, zc) {
    const r0 = aw / 2, r1 = r0 + band;
    const s = new T.Shape();
    s.moveTo(-r1, 0.6); s.lineTo(-r1, spring);
    s.absarc(0, spring, r1, Math.PI, 0, true);
    s.lineTo(r1, 0.6); s.lineTo(-r1, 0.6);
    const h = new T.Path();
    h.moveTo(-r0, 0.6); h.lineTo(-r0, spring);
    h.absarc(0, spring, r0, Math.PI, 0, true);
    h.lineTo(r0, 0.6); h.lineTo(-r0, 0.6);
    s.holes.push(h);
    const g = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 });
    g.translate(0, 0, zc);
    return this.put(g, hex);
  }
  // barrel-vault soffit: arch profile swept along Z from z0 to z1, normals face INWARD
  // (flat-shaded quads; the passage sees the dark stone barrel overhead)
  vault(aw, spring, z0, z1, hex) {
    const r = aw / 2, pts = [[-r, 0], [-r, spring * 0.55], [-r, spring]];
    const N = 12;
    for (let i = 1; i < N; i++) {
      const a = Math.PI - (i / N) * Math.PI;
      pts.push([Math.cos(a) * r, spring + Math.sin(a) * r]);
    }
    pts.push([r, spring], [r, spring * 0.55], [r, 0]);
    const pos = [], nrm = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const A = [ax, ay, z0], B = [bx, by, z0], Cc = [ax, ay, z1], D = [bx, by, z1];
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const L = Math.hypot(n[0], n[1], n[2]) || 1; n = n.map((k) => k / L);
      for (const p of [A, B, Cc, B, D, Cc]) { pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    return this.put(g, hex);
  }
  // gable roof: ridge along X at z=zm, y=yr; eaves at y=ye, z=zs (both sides);
  // ridge x-range inset by `ins` vs the eave x-range. Returns nothing (puts slopes).
  gable(xe0, xe1, zs, ye, zm, yr, ins, hex) {
    const xr0 = xe0 + ins, xr1 = xe1 - ins;
    this.quad([xe0, ye, zs], [xe1, ye, zs], [xr1, yr, zm], [xr0, yr, zm], hex);       // front slope
    this.quad([xr0, yr, zm], [xr1, yr, zm], [xe1, ye, -zs], [xe0, ye, -zs], hex);     // back slope
  }
  // horn: short box angled up-and-out at a ridge end / eave corner (翘角 curl)
  horn(x, y, z, axis, sgn, hex) {
    const g = new T.BoxGeometry(axis === 'x' ? 1.5 : 0.24, 0.26, axis === 'x' ? 0.24 : 1.1);
    if (axis === 'x') g.rotateZ(sgn * 0.5); else g.rotateX(-sgn * 0.5);
    g.translate(x, y, z);
    return this.put(g, hex);
  }
}

// ---------- the model (local, front = +Z = east-ish, origin = OBB centre) ----------
// Y11 forecourt: paved slab in front of the gate, brick wall stubs with tile
// coping along both flanks (the real gate keeps wall remnants), corner trees
// and planter boxes — photos ct-26/ct-57 show the gate alone on a bare lot.
function drawGrounds(P) {
  P.box(30, 0.12, 20, 0, 0, 13, 0xa8a294);            // forecourt paving
  P.box(6, 0.14, 4.5, 0, 0, 5.6, C.pave);             // flush strip at the gate
  for (const s of [-1, 1]) {
    P.box(0.6, 2.6, 14, s * 10.5, 0, 9, C.wallDk);    // wall stub
    P.box(0.9, 0.22, 14.3, s * 10.5, 2.6, 9, C.tileDk); // tile coping
    P.box(1.6, 0.7, 1.6, s * 6.5, 0, 8.5, C.stone);   // planter box
    P.put(new T.IcosahedronGeometry(0.95, 1).translate(s * 6.5, 1.15, 8.5), 0x5c8a42);
  }
  for (const [tx, tz] of [[-12.5, 19], [12.5, 19], [-12.5, 7], [12.5, 7]]) {
    P.put(new T.CylinderGeometry(0.22, 0.3, 2.6, 6).translate(tx, 1.3, tz), 0x6b4a32);
    P.put(new T.IcosahedronGeometry(1.9, 1).translate(tx, 3.6, tz), 0x5c8a42);
    P.put(new T.IcosahedronGeometry(1.2, 1).translate(tx + 0.8, 2.6, tz - 0.6), 0x6f9c4c);
  }
}

function drawGate(P) {
  const HW = 8.3, HD = 4.0, WT = 0.6;    // body half width/depth, wall thickness
  const H1 = 5.4;                        // body wall top (cornice base)
  const AW = 3.8, SPR = 2.4;             // arch width, springing height (crown 4.3)

  // ---- plinth (split for the passage) + flush paving strip ----
  P.box(6.55, 0.5, 8.3, -5.175, 0, 0, C.stone);
  P.box(6.55, 0.5, 8.3, 5.175, 0, 0, C.stone);
  P.box(AW, 0.06, 8.6, 0, 0, 0, C.pave);

  // ---- body: front/back walls with the REAL arch hole + side walls ----
  P.archWall(2 * HW, H1, WT, AW, SPR, C.wall, HD - WT);   // front, z 3.4..4.0
  P.archWall(2 * HW, H1, WT, AW, SPR, C.wall, -HD);       // back,  z -4.0..-3.4
  P.box(WT, H1, 2 * HD - 2 * WT, -(HW - WT / 2), 0, 0, C.wall);
  P.box(WT, H1, 2 * HD - 2 * WT, HW - WT / 2, 0, 0, C.wall);
  P.vault(AW, SPR, -HD, HD, C.vault);                     // barrel soffit, inward normals

  // ---- cream arch dressing on both faces ----
  P.archBand(AW, SPR, 0.3, 0.14, C.trim, HD);             // front 4.0..4.14
  P.archBand(AW, SPR, 0.3, 0.14, C.trim, -HD - 0.14);     // back  -4.14..-4.0

  // ---- string course (split at the arch) + corner + arch-flank pilasters ----
  P.box(6.4, 0.18, 8.24, -5.2, 2.4, 0, C.trim);
  P.box(6.4, 0.18, 8.24, 5.2, 2.4, 0, C.trim);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.6, 4.9, 0.6, sx * 8.05, 0.5, sz * 3.75, C.trimDk);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.box(0.5, 4.4, 0.18, sx * 2.75, 0.6, sz * 4.05, C.trimDk);

  // ---- framed name plaque on BOTH faces (backing + board) ----
  for (const sz of [-1, 1]) {
    P.box(2.7, 0.78, 0.08, 0, 4.59, sz * 4.2, C.trim);
    P.box(2.4, 0.55, 0.14, 0, 4.705, sz * 4.3, C.dark);
  }

  // ---- cornice + upper storey + windows ----
  P.box(17.0, 0.35, 8.4, 0, H1, 0, C.trim);               // y 5.4..5.75
  P.box(9.4, 2.3, 5.8, 0, 5.75, 0, C.wallDk);             // y 5.75..8.05
  for (const x of [-2.8, 0, 2.8]) for (const sz of [-1, 1])
    P.box(0.9, 1.1, 0.1, x, 6.3, sz * 2.95, C.dark);
  for (const sx of [-1, 1])
    P.box(0.1, 1.1, 0.9, sx * 4.75, 6.3, 0, C.dark);

  // ---- gable roof (ridge along X), ridge cap, gable ends, horns ----
  P.gable(-5.5, 5.5, 3.6, 8.2, 0, 10.1, 0.2, C.tile);
  P.quad([5.3, 8.05, 2.9], [5.3, 8.05, -2.9], [5.3, 10.05, 0], [5.3, 10.05, 0], C.wallDk);
  P.quad([-5.3, 8.05, -2.9], [-5.3, 8.05, 2.9], [-5.3, 10.05, 0], [-5.3, 10.05, 0], C.wallDk);
  P.box(10.8, 0.26, 0.46, 0, 10.0, 0, C.tileDk);          // ridge cap, top 10.26
  P.horn(5.95, 10.15, 0, 'x', 1, C.tileDk);               // ridge-end horns (tips ~10.6)
  P.horn(-5.95, 10.15, 0, 'x', -1, C.tileDk);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    P.horn(sx * 5.4, 8.3, sz * 3.5, 'z', sz, C.tileDk);   // eave-corner curls

  // ---- back-face detail: small service niche (the passage is the main opening) ----
  P.box(1.1, 1.6, 0.12, 5.2, 0.9, -4.02, C.dark);
}

export function build(THREE, o) {
  T = THREE;
  if (!T || !T.BufferGeometry || !T.BoxGeometry || !T.Group || !T.ExtrudeGeometry || !T.Shape || !T.Path) return null;
  try {
    const P = new Parts();
    drawGate(P);
    drawGrounds(P); // Y11
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness:0.02, side: T.DoubleSide });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new T.Group();
    group.add(mesh);
    return { group, tris: Math.round(mesh.geometry.index.count / 3) };
  } catch (e) {
    return null; // contract: a throwing build is skipped, never an exception
  }
}

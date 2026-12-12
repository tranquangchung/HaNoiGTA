// landmarks_x/hang_buom_corner.js — GX11 (fp2, WAVE 75, 2026-12-12).
// Street-furniture vignette at the Hàng Buồm star junction — the OLD corner
// nearest Hoan Kiem lake ("RA góc Hàng Buồm (cũ, gần hồ Gươm) sáng sớm").
//
// OSM anchor (assets/osm/streets.json, roads=[c,n,e] half-m deltas /2):
// road 8214 'Phố Hàng Buồm' (n=1631) west end A = (-257.5,-721.0) = junction
// with Lãn Ông 8170 (W arm), Hàng Ngang 9054 (SSE arm), Hàng Đường 9055
// (NNW arm). A -> lat 21.0353 lon 105.8497, inside the core zone. The corner
// corner wedge sidewalk between the Hàng Buồm arm (ENE, dir (0.96,-0.27)) and
// the Hàng Ngang arm (SSE, dir (0.44,0.89)) is where the stall row, vendor
// bicycle, drying rack, BTCT pole + wires and plant pots sit. Module centre
// (-244.8,-665.4) ~ A + 14*(0.91,0.40); ry = 0.2746 rad so local +X runs
// along the Hàng Buöm arm and local +Z points into the wedge.
//
// HOUSES / TILE ROOF: the old cream tube houses along Hàng Buồm are already
// baked into the engine (assets/osm/houses/hang-buom.json, oq_tube_* protos,
// one per street side). This module therefore adds NO new house volumes — a
// facade slab here would double the baked frontage (FINDING in done.txt).
// What the vignette adds is the task's street life: morning-market stalls,
// a vendor bicycle cart, a drying rack with hung clothes, a concrete pole
// with tangled wires, plant pots, crates and two figures.
//
// Photo provenance (stock/anh_goc/RA + stock/thamkhao/hang-buom, full phiếu
// in backlog_claims/GX11/PHIEU.md — photos are reference only, never copied):
// RA/06 cream weathered tube-house row; RA/12 'PHỐ HÀNG BUỒM' green awning
// #7CB342 + hung shirts red/yellow/pink; RA/14 vendor bicycle cart with blue
// trays, green bananas, nón lá; RA/10 + hang-buom/1 tangled wires + BTCT pole;
// hang-buom/1 plant pots + vines. GAPS (reported, not invented): no photo of
// a domestic drying rack (nearest = RA/12 shop-hung shirts), no photo of a
// morning market (nearest = RA/14 cart + RA/03 kerbside trade), "sáng sớm" is
// time-of-day atmosphere (static module cannot carry it).
//
// Single vertex-coloured merged mesh = +1 draw call (criterion <= +15).
// Contract: landmarks_x/index.js. META = {id,name,x,z,ry,width,depth,height,colH};
// build(THREE,o) -> {group,tris} | null; never throws.

const C = {
  awnGrn: 0x7cb342,  // RA/12 green awning (Hex #7CB342)
  tin: 0x8a8f94,     // grey corrugated sheet
  wood: 0x8a6a42,    // stall table + crates
  crate: 0x9c7a4e,   // lighter produce crate
  sack: 0xcfc6b2,    // rice/grain sacks
  tray: 0x2e8b57,    // RA/14 blue-green plastic trays
  banana: 0x7ab04a,  // green bananas on the cart
  hat: 0xc8a860,     // nón lá palm cone
  bag: 0x3a6ea5,     // plastic bag blue
  bike: 0x6a8f8a,    // faded blue-green bicycle frame (MO_TA "xanh bạc màu")
  tyre: 0x232323,
  iron: 0x2e2e30,    // drying-rack poles
  cloth: [0xc0392b, 0xe8c547, 0xe08fb0, 0xf0f0ea, 0x3a6ea5], // RA/12 hung shirts
  pole: 0x9a9a94,    // BTCT concrete pole
  wire: 0x1a1a1c,    // tangled black wires
  pot: 0x9a5b33,     // terracotta plant pot
  leaf: 0x4f7a3a,    // pot plant / vine green
  skin: 0xb08a68,
  shirt: [0xd8d2c2, 0x3b5a72],
  pant: [0x3a3f44, 0x54483a],
};

const META = {
  id: 'hang_buom_corner',
  name: 'Góc Hàng Buồm × Lãn Ông × Hàng Ngang (chợ sớm, xe đạp, giàn phơi)',
  x: -244.8,
  z: -665.4,
  ry: 0.2746,     // local +X along the Hàng Buồm arm, local +Z into the wedge
  width: 19.0,
  depth: 4.2,
  height: 7.2,
  colH: 2.2,      // stalls + rack + figures collide; pole/wires stay open-air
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
  // cylinder along local Z (wheel axle), centre (x,y,z), radius r, width w
  wheelZ(x, y, z, r, w, hex) {
    const g = new T.CylinderGeometry(r, r, w, 10);
    g.rotateX(Math.PI / 2);
    g.translate(x, y, z);
    return this.put(g, hex);
  }
  person(P, x, y, z, i) {
    const shirt = C.shirt[i % C.shirt.length], pant = C.pant[(i * 2 + 1) % C.pant.length];
    P.box(0.34, 0.78, 0.2, x, y, z, pant);
    P.box(0.4, 0.62, 0.24, x, y + 0.78, z, shirt);
    P.box(0.2, 0.22, 0.2, x, y + 1.4, z, C.skin);
  }
}

// ---------- the model (local: +X along Hàng Buồm arm, +Z into the wedge) ----------
function stall(P, x, z, awnHex) {
  for (const [lx, lz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, 0.4], [0.85, 0.4]])
    P.box(0.06, 0.75, 0.06, x + lx, 0, z + lz, C.iron);
  P.box(1.8, 0.06, 0.9, x, 0.75, z, C.wood);
  P.box(0.5, 0.22, 0.35, x - 0.5, 0.81, z + 0.1, C.crate);
  P.box(0.5, 0.22, 0.35, x + 0.1, 0.81, z - 0.12, C.banana);
  P.box(0.5, 0.22, 0.35, x + 0.65, 0.81, z + 0.1, C.crate);
  for (const lx of [-0.95, 0.95])
    P.box(0.05, 1.95, 0.05, x + lx, 0, z + 0.55, C.iron);
  P.box(2.1, 0.04, 1.35, x, 1.95, z + 0.18, awnHex);
  P.box(2.1, 0.25, 0.03, x, 1.72, z + 0.84, awnHex);
}

function bike(P, x, z) {
  // RA/14 vendor bicycle cart: 2 wheels (axle along Z), frame, rear tray of
  // green bananas + plastic bags + nón lá.
  P.wheelZ(x - 0.55, 0.34, z, 0.34, 0.04, C.tyre);
  P.wheelZ(x + 0.55, 0.34, z, 0.34, 0.04, C.tyre);
  P.box(0.95, 0.05, 0.05, x, 0.62, z, C.bike);
  P.box(0.05, 0.5, 0.05, x + 0.45, 0.3, z, C.bike);
  P.box(0.04, 0.04, 0.5, x + 0.45, 0.8, z, C.iron);
  P.box(0.04, 0.35, 0.04, x - 0.25, 0.45, z, C.bike);
  P.box(0.28, 0.05, 0.12, x - 0.25, 0.8, z, C.tyre);
  P.box(0.85, 0.05, 0.55, x - 0.9, 0.6, z, C.iron);
  P.box(0.8, 0.18, 0.5, x - 0.9, 0.65, z, C.tray);
  P.box(0.62, 0.1, 0.34, x - 0.9, 0.83, z, C.banana);
  const cone = new T.CylinderGeometry(0.03, 0.3, 0.1, 8);
  cone.translate(x - 0.9, 0.98, z);
  P.put(cone, C.hat);
  P.box(0.22, 0.26, 0.16, x - 0.62, 0.83, z + 0.14, C.bag);
  P.box(0.2, 0.24, 0.15, x - 1.14, 0.83, z - 0.12, C.bag);
}

function drawCorner(P) {
  // morning-market stalls (RA/12 green awning + grey corrugated second stall)
  stall(P, -3.0, 1.5, C.awnGrn);
  stall(P, 1.2, 1.7, C.tin);
  // vendor bicycle cart (RA/14)
  bike(P, -6.3, 1.25);
  // drying rack with hung clothes (RA/12 shirt colours) — 7 garments on the line
  for (const px of [4.5, 8.5]) P.box(0.06, 2.6, 0.06, px, 0, 0.7, C.iron);
  P.box(4.1, 0.05, 0.05, 6.5, 2.5, 0.7, C.iron);
  for (let i = 0; i < 7; i++)
    P.box(0.5, 0.72, 0.03, 5.0 + i * 0.6, 1.72, 0.7 + (i % 2) * 0.06, C.cloth[i % C.cloth.length]);
  // BTCT pole + crossarms + tangled wire runs (RA/10, hang-buom/1)
  P.box(0.22, 7.0, 0.22, -8.8, 0, 0.4, C.pole);
  P.box(1.3, 0.08, 0.08, -8.8, 6.3, 0.4, C.pole);
  P.box(1.0, 0.07, 0.07, -8.8, 5.9, 0.4, C.pole);
  for (const [wy, dz] of [[6.6, 0], [6.85, 0.12], [6.1, 0.24]])
    P.box(17.0, 0.03, 0.03, -1.5, wy, 0.4 + dz, C.wire);
  P.box(9.0, 0.03, 0.03, -4.0, 5.6, 1.4, C.wire, 0.55);
  P.box(7.0, 0.03, 0.03, 2.0, 5.2, 1.6, C.wire, -0.4);
  // plant pots (hang-buom/1, RA/06) + crates & sacks beside stall B
  for (const [px, pz] of [[3.3, 2.0], [3.9, 2.3], [8.9, 1.6]]) {
    P.box(0.35, 0.3, 0.35, px, 0, pz, C.pot);
    P.box(0.5, 0.42, 0.5, px, 0.3, pz, C.leaf);
  }
  P.box(0.5, 0.35, 0.4, -1.0, 0, 2.35, C.wood);
  P.box(0.45, 0.32, 0.38, -0.55, 0, 2.45, C.crate);
  P.box(0.4, 0.5, 0.3, -1.5, 0, 2.3, C.sack);
  // vendor behind stall A + customer at stall B
  P.person(P, -3.0, 0, 2.45, 0);
  P.person(P, 1.6, 0, 2.7, 1);
}

export { META };

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawCorner(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.9, metalness: 0.02, side: T.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new T.Group();
    group.name = 'lmx_hang_buom_corner';
    group.add(mesh);
    return { group, tris: Math.round(bkt.idx.length / 3) };
  } catch (e) {
    return null;
  }
}
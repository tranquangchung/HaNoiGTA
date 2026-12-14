// landmarks_x/post_office_front.js — BACKLOG WAVE 5 L11 (fp5, 2026-12-11).
// "Bưu điện Hà Nội" frontage on Phố Đinh Tiên Hoàng: the west forecourt strip
// between the street tree row and the handcrafted postOffice facade.
//
// Site geometry (local data only: assets/osm/t_0_0.json + landmarks.json +
// street_profiles/dinh-tien-hoang.js):
//   postOffice building: ring 22 pts -> fitRect centre (129.168,253.595),
//   len 112.486 (axis N-S), wid 40.727; frame(f,true,[-1,0]) -> front faces WEST,
//   ry=-1.6108, body x[108.8,149.5] z[197.4,309.8]. FACADE LINE
//   x(z) = 111.08 - 0.04004*(z-196.59)  (ends (111.08,196.59) / (106.58,308.97)).
//   Dinh Tien Hoang (road 22, secondary w16.5 lanes=5): centreline
//   xc(z)=99.9-0.12874*(z-234.9) for z in [234.9,301.7]; xc(z)=91.3-0.19328*(z-301.7)
//   above. Profile roadWidth 11 -> index.js loadTile OVERWRITES r.width with
//   roadWidthAt(midpoint) => DRAWN width 11, edge = xc+5.5 (worst 100.75 @z271);
//   raw OSM 16.5 is NOT what renders. Tree row: scenery.js treeLines(0.5) ->
//   trees.row(pts, width/2+1.5=7.0, spacing 10) on BOTH sides; east trunks at
//   xc(z)+7.0 (worst 102.25+0.4 @z271). Band chosen x[103.1,106.3] z[271,299]:
//   minX clears drawn edge (2.35 m) and trunk radius (0.45 m); maxX 106.3 clears
//   facade min 106.83 (z=299) by 0.53 m; north end 299 clears road 4 (tertiary,
//   covers z>=~302.2 at band x) and footway 113 (z 302.5+); south end 271 because
//   further south the tree trunks eat the strip.
//   NOTE: POI "0 km" (119.3,235.6) sits INSIDE the building block (behind the
//   facade) — not placeable; the 0 KM stele goes at the south end of the band.
//   GA07 (WAVE 66): the band now carries its own 28 x 3.2 m light-tile paving
//   slab (y 0..0.19, joints every 0.8 m) replacing the dark-stone look (THAM_VAN
//   SỬA-3); post box recoloured orange-yellow (SỬA-2 + TK3); lamps got double
//   arms (SỬA-4). decor/dinh-tien-hoang.json has no lamps/planters/bollards ->
//   no duplication. Café furniture = decor's job.
//
// Contract: landmarks_x/index.js. META = { id, name, x, z, ry?, width, depth,
// height, colH? }; build(THREE, o) -> { group, tris } | null. Local: +X = world
// +Z (north along the facade), +Z (front) = world -X (street side). World
// z = 285.0 + x_local, world x = 104.7 - z_local. colH=0.6: WALKABLE forecourt
// furniture, not a wall — collideCircle (30_player.js) respects the Y span, so a
// full-height collider would block the sidewalk; ly_thai_to_garden colH=0.6 is
// the precedent. Vertex-coloured BufferGeometry, BoxGeometry only, never throws.

const C = {
  granite: 0x9a9a94, graniteLt: 0xb4b4ac, cream: 0xefe6cf, stone: 0xb0aca0,
  stoneDk: 0x8a867c, red: 0xb3282d, redDk: 0x8e1f24, gold: 0xd4af37,
  iron: 0x2e2e30, lampWarm: 0xffe9b0, soil: 0x4a3628,
  // GA07 (WAVE 66): orange-yellow post box (THAM_VAN SỬA-2 + TK3), light square
  // tile forecourt paving with joints (SỬA-3), poster paper on the box.
  postBox: 0xd08018, postBoxDk: 0xb06a10, tile: 0xcfc6b2, joint: 0x9a9284, wht: 0xf4f2ea,
  leaf: 0x4f7a3a, flowerR: 0xd94f4f, flowerY: 0xe8c547, flowerP: 0xe08fb0,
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
}

// ---------- the forecourt (local: +x north along facade, +z street side) ----------
// Band 28 (world z 271..299) x 3.2 deep (world x 103.1..106.3). Street side +z,
// facade side -z. Lamp z max 1.275 vs bollard z min 1.31 -> no interpenetration.
function drawFront(P) {
  // (1) 0 KM stele — south end (world z ~273.5); POI itself is inside the block
  const SX = -11.5;
  P.box(2.2, 0.25, 1.4, SX, 0, 0, C.granite);
  P.box(1.8, 0.25, 1.1, SX, 0.25, 0, C.graniteLt);
  P.box(0.9, 1.9, 0.55, SX, 0.5, 0, C.cream);
  P.box(0.7, 0.45, 0.06, SX, 1.55, 0.31, C.gold);      // plaque, street face
  P.box(0.5, 0.3, 0.4, SX, 2.4, 0, C.redDk);
  P.box(0.12, 0.15, 0.12, SX, 2.7, 0, C.gold);

  // (2) red pillar post box (French-colonial column box), street side
  const BX = -8.5, BZ = 0.9;
  P.box(0.55, 0.15, 0.55, BX, 0, BZ, C.iron);
  P.box(0.42, 1.35, 0.42, BX, 0.15, BZ, C.postBox);
  P.box(0.46, 0.12, 0.46, BX, 1.05, BZ, C.gold);
  P.box(0.3, 0.06, 0.06, BX, 0.78, BZ + 0.23, C.iron); // mail slot
  P.box(0.26, 0.36, 0.03, BX, 0.34, BZ + 0.225, C.wht); // poster paper (TK3)
  P.box(0.5, 0.1, 0.5, BX, 1.5, BZ, C.postBoxDk);
  P.box(0.34, 0.1, 0.34, BX, 1.6, BZ, C.postBoxDk);
  P.box(0.1, 0.18, 0.1, BX, 1.7, BZ, C.gold);

  // (3) planter beds, facade side (-z), 4 m long each
  const beds = [-4.5, 1.5, 7.5, 12.0];
  const flowers = [C.flowerR, C.flowerY, C.flowerP, C.flowerR, C.flowerY, C.flowerP, C.flowerY, C.flowerR, C.flowerP, C.flowerR, C.flowerY, C.flowerP];
  beds.forEach((bx, bi) => {
    P.box(4.0, 0.55, 0.7, bx, 0, -0.9, C.granite);
    P.box(3.7, 0.1, 0.45, bx, 0.47, -0.9, C.soil);
    for (let f = 0; f < 3; f++) {
      const fx = bx + (f - 1) * 1.2;
      P.box(0.95, 0.14, 0.45, fx, 0.55, -0.9, C.leaf);
      P.box(0.85, 0.26, 0.38, fx, 0.62, -0.9, flowers[bi * 3 + f]);
    }
  });

  // (4) street lamps, street-side edge — top 4.25
  for (const lx of [-6, 0, 6, 12]) {
    P.box(0.4, 0.35, 0.4, lx, 0, 1.05, C.iron);
    P.box(0.14, 3.5, 0.14, lx, 0.35, 1.05, C.iron);
    P.box(0.35, 0.32, 0.35, lx, 3.85, 1.05, C.lampWarm);
    P.box(0.45, 0.08, 0.45, lx, 4.17, 1.05, C.iron);
    // GA07 SỬA-4: double-arm colonial lamp (TK3 black post + hanging globes)
    P.box(0.9, 0.05, 0.05, lx, 3.5, 1.05, C.iron);
    for (const ax of [-0.4, 0.4]) {
      P.box(0.14, 0.2, 0.14, lx + ax, 3.24, 1.05, C.lampWarm);
      P.box(0.18, 0.04, 0.18, lx + ax, 3.44, 1.05, C.iron);
    }
  }

  // (5) stone benches between the planter beds (gaps -2.5..-0.5 and 3.5..5.5)
  for (const bx of [-1.5, 4.5]) {
    P.box(0.15, 0.45, 0.5, bx - 0.75, 0, -0.9, C.stoneDk);
    P.box(0.15, 0.45, 0.5, bx + 0.75, 0, -0.9, C.stoneDk);
    P.box(1.8, 0.12, 0.5, bx, 0.45, -0.9, C.stone);
  }

  // (6) granite bollards along the kerb line
  for (const ox of [-13, -9.5, -6, -2.5, 1, 4.5, 8, 11.5]) {
    P.box(0.22, 0.75, 0.22, ox, 0, 1.45, C.granite);
    P.box(0.28, 0.08, 0.28, ox, 0.75, 1.45, C.graniteLt);
  }

  // (7) granite kerb strip at the street-side edge (world x ~103.2)
  P.box(28, 0.14, 0.18, 0, 0, 1.5, C.graniteLt);
}

export const META = {
  id: 'post_office_front',
  name: 'Bưu điện Hà Nội — Đinh Tiên Hoàng frontage (0 KM stele, post box, lamps)',
  x: 104.7,   // band centre (facade line 106.83..111.08 west; drawn road edge ~100.75)
  z: 285.0,   // band centre (world z 271..299 along the facade)
  ry: -Math.PI / 2, // front (+Z) faces -X = street side; local X runs world N-S
  width: 28,  // facade span (world N-S at ry=-pi/2)
  depth: 3.2, // forecourt strip width (world E-W)
  height: 4.3, // lamp cap top 4.25
  colH: 0.6,  // walkable furniture — keep the auto collider low (ly_thai_to precedent)
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawFront(P);
    // GA07 SỬA-3: light square-tile forecourt paving. Raised walk top = 0.15
    // (street.js pushOffRibbon); furniture lifted +0.19 onto a 0..0.19 slab with
    // joint lines -> reads as sáng gạch vuông instead of dark stone.
    for (const [g] of P.list) g.translate(0, 0.19, 0);
    P.box(28, 0.19, 3.2, 0, 0, 0, C.tile);
    for (let gx = -13.6; gx <= 13.61; gx += 0.8) P.box(0.03, 0.014, 3.2, gx, 0.19, 0, C.joint);
    for (const gz of [-0.8, 0, 0.8]) P.box(28, 0.014, 0.03, 0, 0.19, gz, C.joint);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness: 0.03, side: THREE.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new THREE.Group();
    group.name = 'lmx_' + META.id;
    group.add(mesh);
    return { group, tris: bkt.idx.length / 3 };
  } catch (e) {
    return null;
  }
}
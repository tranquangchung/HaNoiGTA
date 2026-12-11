// landmarks_x/thong_nhat_gate_dao.js — BACKLOG WAVE 5 L12 (leaktests, 2026-12-11).
// "Cổng Đảo" — the island gate of Công viên Thống Nhất (Thong Nhat park).
// OSM-anchored (local data only): nav.json + t_-3_3 pois bicycle_rental
// "TNGo - Cổng Đảo Công viên Thống Nhất" at (-1143.8, 1977.5). The park grounds
// already render as green 'park' polys (t_-3_3 GREEN0 x[-1146,-1000]
// z[1500,2000]); this is the missing hand-built gate structure at its north-west
// corner, by the primary-road end / E-W road junction (the "đảo" = traffic island).
//
// Site geometry (t_-3_3 roads): primary w13.2 centreline runs N-S at x~-1153..-1159
// (east carriageway edge ~-1152 at this z); E-W residential w5.5 at z~1996.4;
// GREEN0 west boundary x~-1140.7 at z=1984. Gate sits on the POI, wholly in the
// street-side strip: world AABB x[-1145.4,-1142.2] z[1971.5,1983.5] -> >=6.6 m
// clear of the carriageway, >=10 m clear of the E-W road, park edge 1.5 m behind.
// Passage axis E-W (front/west = street side, back/east = park): ry = -pi/2 so
// local +Z (front) faces -X (west); local X (facade span) runs world N-S.
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height }; build(THREE, o) -> { group, tris } | null.
// Vertex-coloured BufferGeometry, self-contained, no imports, never throws.

const C = {
  plaster: 0xe8dcc0, pillar: 0xd9c9a3, plinth: 0xb9ae94,
  tile: 0x9c5a3c, tileDk: 0x7a4630, board: 0x1f5c3a, gold: 0xd8b64a,
  iron: 0x3a3f44, lamp: 0xf2e3b0,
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

// ---------- the gate (local: front = +z, origin = footprint centre) ----------
// Facade span local X = width 12; passage between pillars clear 5.8 m; thickness
// local Z = depth 3.2 (lintel 0.85 + roof eaves 1.8 overhang within footprint).
function drawGate(P) {
  const PX = 3.4;                       // pillar centre offset -> clear passage 5.8
  // plinths + main pillars
  for (const s of [-1, 1]) {
    P.box(1.35, 0.3, 1.35, s * PX, 0, 0, C.plinth);
    P.box(1.0, 4.3, 1.0, s * PX, 0.3, 0, C.pillar);
    // outer end piers (the "đảo" twin-pier look) with tile caps
    P.box(0.55, 2.9, 0.55, s * 5.6, 0, 0, C.plaster);
    P.box(0.75, 0.14, 0.75, s * 5.6, 2.9, 0, C.tileDk);
  }
  // lintel + name board (gold frame + green panel, street side +z)
  P.box(8.4, 0.75, 0.85, 0, 4.3, 0, C.plaster);
  P.box(4.95, 0.68, 0.05, 0, 4.36, 0.45, C.gold);
  P.box(4.7, 0.5, 0.07, 0, 4.42, 0.48, C.board);
  // stepped tile cap roof (eave / mid / ridge)
  P.box(9.0, 0.14, 1.8, 0, 5.05, 0, C.tile);
  P.box(7.4, 0.16, 1.2, 0, 5.19, 0, C.tile);
  P.box(5.8, 0.18, 0.34, 0, 5.35, 0, C.tileDk);
  // low side walls + tile copings (footprint edge +-6.0)
  for (const s of [-1, 1]) {
    P.box(2.0, 2.3, 0.6, s * 4.9, 0, 0, C.plaster);
    P.box(2.2, 0.14, 0.8, s * 4.9, 2.3, 0, C.tile);
    // wall lamp: iron post + warm head + cap
    P.box(0.12, 1.25, 0.12, s * 4.9, 2.44, 0, C.iron);
    P.box(0.3, 0.36, 0.3, s * 4.9, 3.69, 0, C.lamp);
    P.box(0.38, 0.06, 0.38, s * 4.9, 4.05, 0, C.iron);
  }
}

export const META = {
  id: 'thong_nhat_gate_dao',
  name: 'Cổng Đảo — Công viên Thống Nhất (Thong Nhat park island gate)',
  x: -1143.8,   // POI-anchored (nav.json + t_-3_3, see header provenance)
  z: 1977.5,
  ry: -Math.PI / 2, // front (+Z) faces W toward the street/corridor side
  width: 12,    // facade span (world N-S at ry=-pi/2)
  depth: 3.2,   // gate thickness (world E-W = passage axis)
  height: 5.6,  // ridge cap top 5.53
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    drawGate(P);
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
// landmarks_x/thong_nhat_gate_quan_gio.js — BACKLOG WAVE 5 L12 (leaktests, 2026-12-11).
// "Cổng Quán Gió" — the wind-kiosk gate of Công viên Thống Nhất (Thong Nhat park),
// smaller sibling of thong_nhat_gate_dao.js. OSM-anchored (local data only):
// nav.json + t_-3_3 pois "Cổng Quán Gió Công viên Thống Nhất" at (-1145.4, 1700.4).
// Park grounds already render as green 'park' polys; this is the missing
// hand-built gate structure.
//
// Site geometry (t_-3_3): primary w13.2 carriageway east edge ~-1148.7 at this z;
// footway (-1161.7,1700.8)->(-1147.5,1701.1) terminates AT the gate (passage axis
// E-W: west = street/footway side, east = park); footway (-1147.5,1687.5)->
// (-1149.4,2000) runs N-S just west of the gate; GREEN0 west boundary x~-1143 at
// z=1687.8 (park edge ~0.9 m behind the gate). World AABB x[-1146.9,-1143.9]
// z[1695.4,1705.4] -> ~1.3 m clear of the carriageway, footway meets the west
// face, no buildings within 100 m (nearest blk h~-9 m at (-1179,1606/1623)).
// ry = -pi/2 so local +Z (front) faces -X (west/street side); local X (facade
// span) runs world N-S. Passage between pillars clear 4.9 m.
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
// Facade span local X = width 10 (footprint +-5.0); passage clear 4.9 m between
// pillars; thickness local Z = depth 3.0 (roof eaves 1.6 within +-1.5).
function drawGate(P) {
  const PX = 2.9;                       // pillar centre offset -> clear passage 4.9
  for (const s of [-1, 1]) {
    P.box(1.2, 0.3, 1.2, s * PX, 0, 0, C.plinth);
    P.box(0.9, 3.9, 0.9, s * PX, 0.3, 0, C.pillar);
    // outer end piers with tile caps
    P.box(0.5, 2.6, 0.5, s * 4.6, 0, 0, C.plaster);
    P.box(0.7, 0.12, 0.7, s * 4.6, 2.6, 0, C.tileDk);
  }
  // lintel + name board (gold frame + green panel, street side +z)
  P.box(7.2, 0.68, 0.8, 0, 3.9, 0, C.plaster);
  P.box(4.4, 0.6, 0.05, 0, 3.98, 0.42, C.gold);
  P.box(4.15, 0.44, 0.07, 0, 4.04, 0.45, C.board);
  // stepped tile cap roof (eave / mid / ridge; ridge top 4.99 <= height 5.0)
  P.box(7.8, 0.13, 1.6, 0, 4.58, 0, C.tile);
  P.box(6.2, 0.15, 1.0, 0, 4.71, 0, C.tile);
  P.box(4.8, 0.14, 0.3, 0, 4.85, 0, C.tileDk);
  // low side walls + tile copings (footprint edge +-5.0)
  for (const s of [-1, 1]) {
    P.box(1.65, 2.1, 0.55, s * 4.175, 0, 0, C.plaster);
    P.box(1.8, 0.12, 0.75, s * 4.1, 2.1, 0, C.tile);
    // wall lamp: iron post + warm head + cap
    P.box(0.11, 1.15, 0.11, s * 4.1, 2.22, 0, C.iron);
    P.box(0.28, 0.34, 0.28, s * 4.1, 3.37, 0, C.lamp);
    P.box(0.36, 0.06, 0.36, s * 4.1, 3.71, 0, C.iron);
  }
}

export const META = {
  id: 'thong_nhat_gate_quan_gio',
  name: 'Cổng Quán Gió — Công viên Thống Nhất (Thong Nhat park wind-kiosk gate)',
  x: -1145.4,   // POI-anchored (nav.json + t_-3_3, see header provenance)
  z: 1700.4,
  ry: -Math.PI / 2, // front (+Z) faces W toward the street/footway side
  width: 10,    // facade span (world N-S at ry=-pi/2)
  depth: 3.0,   // gate thickness (world E-W = passage axis)
  height: 5.0,  // ridge cap top 4.99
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
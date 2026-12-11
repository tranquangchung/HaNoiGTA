// landmarks_x/train_street.js — BACKLOG WAVE 7 K10 (fp6): "Đường Tàu Hanoi"
// (Hanoi Train Street) — the café-alley rail curve between Phố Trần Phú and
// Phố Phùng Hưng. Street furniture + track fittings, NOT a building.
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height, colH? }; build(THREE, o) -> { group, tris } | null.
// Local coords: origin at curve centre, +Z = along the track toward the SE
// end, Y up, ground y = 0. Vertex-coloured BufferGeometry, self-contained, no
// imports. Canvas sign face is guarded (typeof document) -> offline builds
// still succeed with a plain panel.
//
// POSITION + SIZE PROVENANCE (all local OSM data, no network, no invented
// addresses):
// - Rail: assets/osm/t_-2_-1.json `rail` chains (-872.5,-150.9) -> (-857.4,
//   -164.4) -> (-835.6,-186.5) -> (-825.6,-199.2) -> (-814.8,-216.1) ->
//   (-806,-231.7) -> (-798.7,-248); 123.3 m curve, world bbox x[-872.5,
//   -798.7] z[-248,-150.9] — inside MAP LIMIT. Centre M = (-835.60,
//   -199.45), ry = atan2 chord = 2.4917 (local +Z = chord dir (0.605,-0.797)).
// - Anchors: nav.json POIs hugging the polyline — "70/72/74/76 train street"
//   (-798..-802,-228..-238) 4.4-4.8 m, "hanoi train street" (-876,-150) 3.8 m,
//   "the train since 1881" (-806,-249) 6.5 m, "hanoi train street travel"
//   (-827,-209)/(-845,-167) 6.1/6.9 m. Streets: decoded Phố Trần Phú (S#92)
//   passes 5.8 m from the curve, Phố Phùng Hưng (S#1749) 18.7 m — the task's
//   "Tran Phu-Phung Hung" zone exactly. Side census: 65 buildings <30 m on +X,
//   38 on -X (dense alley both sides, h 9.6-16) -> furniture on BOTH sides.
// - Track fittings: src/world/osm/index.js:154 already draws the rail as a
//   4.5 m grey ribbon at y=0.065, so this module does NOT re-draw ballast —
//   sleepers (base y 0.08) + metre-gauge rails (y 0.20) sit ON TOP of the
//   ribbon (no z-fight; S06 chuong_duong_bridge exclusion precedent respected).
// - Collider: colH 0 (gantry_buoi_ring precedent) — pedestrians cross the
//   track freely, as on the real street; stools/tables stay unblocked.
// - NOT EXISTS: zero train/rail/'đường tàu' hits in landmarks.json (35),
//   landmarks.js/landmarks2.js, landmarks_x (34 modules). gaHaNoi (station,
//   landmarks.json) is a different landmark ~3 km away.

const C = {
  sleeper: 0x4a3826, rail: 0x9a9da2, iron: 0x3a3f44,
  wood: 0x8a6a48, woodDk: 0x6e5238, pot: 0x8c5a3c, bush: 0x3d7a45,
  signBack: 0xb3402f,
  stools: [0x2f6db3, 0xb3402f, 0x3d7a45, 0xc9a227], // blue/red/green/yellow plastic
};

// Baked local-frame curve (gen_k10.py: world pts -> local, M/ry above).
const CURVE_L = [
  [0.00, -60.98], [-3.85, -41.10], [-7.84, -10.31], [-8.11, 5.85],
  [-6.48, 25.84], [-4.05, 43.59], [0.00, 60.98],
];
const PITCH = 1.5;   // sleeper spacing, m
const GAUGE = 0.5;   // rail offset from centreline, m (1 m metre-gauge)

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
  cyl(rt, rb, h, seg, x, y, z, hex) {
    const g = new T.CylinderGeometry(rt, rb, h, seg);
    g.translate(x, y + h / 2, z);
    return this.put(g, hex);
  }
}

// ---------- track: sleepers + metre-gauge rails on top of the drawn ribbon ----------
function track(P) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < CURVE_L.length - 1; i++) {
    const ax = CURVE_L[i][0], az = CURVE_L[i][1];
    const dx = CURVE_L[i + 1][0] - ax, dz = CURVE_L[i + 1][1] - az;
    const len = Math.hypot(dx, dz), th = Math.atan2(dx, dz);
    segs.push({ ax, az, dx, dz, len, th });
    total += len;
  }
  // sleepers every PITCH (first one half-pitch in)
  for (let s = PITCH / 2; s <= total - 0.4; s += PITCH) {
    let acc = 0;
    for (const sg of segs) {
      if (s <= acc + sg.len) {
        const t = (s - acc) / sg.len;
        P.box(2.2, 0.12, 0.26, sg.ax + sg.dx * t, 0.08, sg.az + sg.dz * t, C.sleeper, sg.th);
        break;
      }
      acc += sg.len;
    }
  }
  // two rails per segment, offset +/-GAUGE perpendicular (perp = (cos th, -sin th))
  for (const sg of segs) {
    const mx = sg.ax + sg.dx / 2, mz = sg.az + sg.dz / 2;
    const cx = Math.cos(sg.th), cz = -Math.sin(sg.th);
    for (const sgn of [1, -1])
      P.box(0.09, 0.16, sg.len + 0.6, mx + cx * GAUGE * sgn, 0.20, mz + cz * GAUGE * sgn, C.rail, sg.th);
  }
}

// ---------- café street furniture (the iconic plastic stools by the track) ----------
let si = 0;
function stool(P, x, z) { P.cyl(0.16, 0.19, 0.42, 8, x, 0, z, C.stools[si++ % 4]); }
function table(P, x, z) {
  P.box(0.95, 0.06, 0.95, x, 0.60, z, C.wood);
  for (const lx of [-0.38, 0.38]) for (const lz of [-0.38, 0.38])
    P.box(0.06, 0.60, 0.06, x + lx, 0, z + lz, C.woodDk);
}
function plant(P, x, z) {
  P.cyl(0.20, 0.25, 0.32, 8, x, 0, z, C.pot);
  P.box(0.55, 0.55, 0.55, x, 0.30, z, C.bush);
}
// clusters from the POI census (see header): -X side = "70..76 train street"
// + "hanoi train street travel"; +X side = "the train since 1881" + travel.
function furniture(P) {
  for (const [x, z] of [[-3.6, 44.0], [-3.9, 47.6], [-3.4, 51.2]]) stool(P, x, z);
  table(P, -3.7, 49.3);
  for (const [x, z] of [[3.4, 53.0], [3.7, 56.6]]) stool(P, x, z);
  table(P, 3.5, 54.8);
  for (const [x, z] of [[3.3, 10.0], [3.6, 13.6]]) stool(P, x, z);
  table(P, 3.4, 11.8);
  for (const [x, z] of [[-4.0, -28.0], [-4.3, -31.6]]) stool(P, x, z);
  table(P, -4.1, -29.8);
  plant(P, -4.6, 40.5); plant(P, 4.6, 45.5); plant(P, 4.4, -24.0);
}

// ---------- "Đường Tàu" sign at the SE end, face toward the track (-Z) ----------
const SIGN = [5.6, 58.0];
function sign(P) {
  for (const px of [-1.15, 1.15]) P.box(0.1, 3.0, 0.1, SIGN[0] + px, 0, SIGN[1], C.iron);
  P.box(2.6, 1.0, 0.08, SIGN[0], 1.9, SIGN[1], C.signBack);
}
function signFace() {
  if (typeof document === 'undefined' || !T.CanvasTexture) return null; // offline: plain panel
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 192;
  const g = cv.getContext('2d');
  g.fillStyle = '#b3402f'; g.fillRect(0, 0, 512, 192);
  g.strokeStyle = '#f2f4f0'; g.lineWidth = 7; g.strokeRect(10, 10, 492, 172);
  g.fillStyle = '#f2f4f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 56px sans-serif'; g.fillText('ĐƯỜNG TÀU', 256, 72);
  g.font = '26px sans-serif'; g.fillText('TRAIN STREET · HÀ NỘI', 256, 140);
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(2.5, 0.94), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(SIGN[0], 2.4, SIGN[1] - 0.05);
  m.rotation.y = Math.PI; // face -Z (toward the track)
  return m;
}

export const META = {
  id: 'train_street',
  name: 'Đường Tàu Hanoi (Train Street, Trần Phú - Phùng Hưng)',
  x: -835.6, z: -199.45, ry: 2.4917,
  width: 20,   // curve bulge -8.1 .. sign edge +6.9, sleepers +/-1.1 perp
  depth: 126,  // 123.3 m curve + margins
  height: 3.0, // sign post top
  colH: 0,     // never blocks: pedestrians cross the track (gantry precedent)
};

// Contract: never throws; anything malformed -> null = loader skips this file.
export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    T = THREE;
    const P = new Parts();
    track(P);
    furniture(P);
    sign(P);
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.85, metalness: 0.03, side: THREE.DoubleSide,
    });
    const mesh = bkt.mesh(mat);
    if (!mesh) return null;
    const group = new THREE.Group();
    group.name = 'lmx_train_street';
    group.add(mesh);
    let tris = bkt.idx.length / 3;
    const f = signFace();
    if (f) { group.add(f); tris += 2; }
    return { group, tris };
  } catch (e) {
    return null;
  }
}
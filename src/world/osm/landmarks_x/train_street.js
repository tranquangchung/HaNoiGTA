// landmarks_x/train_street.js — BACKLOG WAVE 7 K10 (fp6): "Đường Tàu Hanoi"
// (Hanoi Train Street) — the café-alley rail curve between Phố Trần Phú and
// Phố Phùng Hưng. Street furniture + track fittings, NOT a building.
//
// Contract: landmarks_x/index.js (landmarks30c, S00). META = { id, name, x, z,
// ry?, width, depth, height, colH? }; build(THREE, o) -> { group, tris } | null.
// Local coords: origin at curve centre, +Z = along the track toward the SE
// end, Y up, ground y = 0. Vertex-coloured BufferGeometry. Canvas sign faces
// are guarded (typeof document) -> offline builds still succeed with plain
// panels. AT08 (WAVE 25, tho38) extends K10 in place: more stool/table
// clusters, painted yellow safe-distance lines, train-warning + 1881 plaque
// canvas faces (+2 draws), string-light spans, parked scooters (shared
// parked.js geometry, vertex colours kept) and seated café guests — all
// merged into the single vertex-colour mesh (+0 draws).
// Train loop itself = PS12_tho19.patch (chain base), not re-done here.
import { parkedScooter } from '../parked.js';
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
  // AT08 additions
  safeLine: 0xd9b23a, wire: 0x26262a, bulb: 0xffd9a0,
  shirts: [0x4a6f8f, 0xb8b0a0, 0x8f4a3f, 0x3f6f5a], skin: 0xc9a184,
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
  // AT08: merge a geometry that carries its OWN vertex colours (parked.js
  // scooter: dark tyres, white light panels). Never disposes: the source is a
  // module-level cached geometry shared with street.js/shopfront.js.
  addVC(geo) {
    const p = geo.attributes.position, n = geo.attributes.normal,
      uv = geo.attributes.uv, col = geo.attributes.color, ix = geo.index;
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(col.getX(i), col.getY(i), col.getZ(i));
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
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

// ================= AT08 (WAVE 25): café life beside the rails =================
// Safe-distance: painted yellow line 1.5 m each side of the centreline (the
// rail ribbon is 4.5 m wide, sleepers +/-1.1 m perp) — furniture stays >=2.2 m
// out, i.e. behind the line, as the warning sign tells pedestrians.
function safeLines(P) {
  const segs = [];
  for (let i = 0; i < CURVE_L.length - 1; i++) {
    const ax = CURVE_L[i][0], az = CURVE_L[i][1];
    const dx = CURVE_L[i + 1][0] - ax, dz = CURVE_L[i + 1][1] - az;
    segs.push({ ax, az, dx, dz, len: Math.hypot(dx, dz), th: Math.atan2(dx, dz) });
  }
  for (const sg of segs) {
    const mx = sg.ax + sg.dx / 2, mz = sg.az + sg.dz / 2;
    const cx = Math.cos(sg.th), cz = -Math.sin(sg.th);
    for (const sgn of [1, -1])
      P.box(0.12, 0.02, sg.len + 0.6, mx + cx * 1.5 * sgn, 0.07, mz + cz * 1.5 * sgn, C.safeLine, sg.th);
  }
}
// seated guest: thighs over the stool top, torso, head; ry = facing
function person(P, x, z, ry, shirt) {
  const mk = (g, ox, oy, oz, hex) => { g.translate(ox, oy, oz); g.rotateY(ry); g.translate(x, 0, z); P.put(g, hex); };
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  mk(box(0.32, 0.14, 0.44), 0, 0.49, 0.20, shirt);     // thighs
  mk(box(0.32, 0.50, 0.20), 0, 0.67, -0.02, shirt);    // torso
  mk(new T.CylinderGeometry(0.09, 0.10, 0.22, 6), 0, 1.03, -0.02, C.skin); // head
  mk(box(0.12, 0.42, 0.12), -0.22, 0.62, 0.02, shirt); // arms
  mk(box(0.12, 0.42, 0.12), 0.22, 0.62, 0.02, shirt);
}
function cafeLife(P) {
  // new clusters: concave (-X) z 18..28, convex (+X) z -33..-26 and 36..39
  for (const [x, z] of [[-4.6, 21.0], [-4.9, 24.4], [-4.4, 27.8]]) stool(P, x, z);
  table(P, -4.7, 24.4); plant(P, -5.2, 18.5);
  for (const [x, z] of [[3.2, -33.0], [3.5, -29.6], [3.0, -26.2]]) stool(P, x, z);
  table(P, 3.3, -29.6);
  stool(P, 2.6, 36.0); stool(P, 2.9, 39.4);
  // guests seated on the new stools (facing the track)
  person(P, -4.9, 24.4, Math.PI / 2, C.shirts[0]);   // concave side faces +X? faces track
  person(P, 3.5, -29.6, -Math.PI / 2, C.shirts[1]);
  person(P, 2.9, 39.4, -Math.PI / 2, C.shirts[2]);
  person(P, -4.4, 27.8, Math.PI / 2, C.shirts[3]);
}
// string lights: two spans across the track on iron poles, sagging warm bulbs
function lights(P) {
  for (const z of [47.0, -28.0]) {
    for (const px of [-5.0, 5.0]) P.cyl(0.06, 0.08, 3.6, 6, px, 0, z, C.iron);
    const N = 9;
    let prev = null;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const x = -5.0 + 10.0 * t, y = 3.4 - 0.45 * 4 * t * (1 - t);
      const b = new T.IcosahedronGeometry(0.05, 0); b.translate(x, y, z); P.put(b, C.bulb);
      if (prev) {
        const dx = x - prev[0], dy = y - prev[1], len = Math.hypot(dx, dy);
        const w = new T.BoxGeometry(len, 0.02, 0.02);
        w.rotateZ(Math.atan2(dy, dx));
        w.translate((x + prev[0]) / 2, (y + prev[1]) / 2, z);
        P.put(w, C.wire);
      }
      prev = [x, y];
    }
  }
}
// warning sign (NW half, faces SE) + "train since 1881" plaque (concave, mid)
const WARN = [-4.6, 54.0];
function warnSign(P) {
  for (const px of [-1.0, 1.0]) P.box(0.08, 2.6, 0.08, WARN[0] + px, 0, WARN[1], C.iron);
  P.box(2.2, 1.1, 0.06, WARN[0], 1.5, WARN[1], C.iron);
}
const PLAQUE = [-5.4, -10.0];
function plaque(P) {
  P.box(0.07, 1.5, 0.07, PLAQUE[0], 0, PLAQUE[1], C.iron);
  P.box(1.0, 0.55, 0.05, PLAQUE[0], 1.15, PLAQUE[1], 0xd8cfb8);
}
function warnFace() {
  if (typeof document === 'undefined' || !T.CanvasTexture) return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#f2c522'; g.fillRect(0, 0, 512, 256);       // warning yellow
  g.fillStyle = '#141414'; g.fillRect(12, 12, 488, 232);
  g.fillStyle = '#f2c522'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 52px sans-serif'; g.fillText('TÀU CHẠY QUA', 256, 66);
  g.font = 'bold 40px sans-serif'; g.fillText('TRAIN PASSING', 256, 128);
  g.font = '28px sans-serif'; g.fillStyle = '#f2f4f0';
  g.fillText('ĐỨNG SAU VẠCH VÀNG · STAND BEHIND THE YELLOW LINE', 256, 196);
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(2.1, 1.0), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(WARN[0], 2.05, WARN[1] + 0.04);
  return m;
}
function plaqueFace() {
  if (typeof document === 'undefined' || !T.CanvasTexture) return null;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 140;
  const g = cv.getContext('2d');
  g.fillStyle = '#d8cfb8'; g.fillRect(0, 0, 256, 140);
  g.strokeStyle = '#6e5238'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 128);
  g.fillStyle = '#3a2c1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 34px sans-serif'; g.fillText('TÀU CHẠY TỪ 1881', 128, 52);
  g.font = '24px sans-serif'; g.fillText('THE TRAIN SINCE 1881', 128, 100);
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(0.94, 0.5), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(PLAQUE[0], 1.42, PLAQUE[1] + 0.035);
  return m;
}
// parked scooters: shared parked.js geometry, own vertex colours kept
function scooters(bkt) {
  const geo = parkedScooter(T);
  if (!geo) return;
  for (const [x, z, ry] of [[5.2, 52.0, 0.3], [5.5, 48.5, -0.5], [-5.6, 40.0, 1.2], [-5.4, -20.0, 2.4]]) {
    const g = geo.clone();
    g.rotateY(ry); g.translate(x, 0, z);
    bkt.addVC(g);
  }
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
  height: 3.7, // AT08: light pole top (was 3.0 sign post)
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
    safeLines(P);   // AT08
    cafeLife(P);    // AT08
    lights(P);      // AT08
    warnSign(P);    // AT08
    plaque(P);      // AT08
    const bkt = new Bkt();
    for (const [g, hex] of P.list) bkt.add(g, hex);
    scooters(bkt);  // AT08: shared geometry, own vertex colours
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
    const w = warnFace();  // AT08: +2 draws total (warn + plaque)
    if (w) { group.add(w); tris += 2; }
    const q = plaqueFace();
    if (q) { group.add(q); tris += 2; }
    return { group, tris };
  } catch (e) {
    return null;
  }
}
// gx12_east_shore.js — GX12 (WAVE 75): Hồ Gươm east bank (Lê Thái Tổ side,
// from the Thê Húc / Ngọc Sơn neck south ~420 m), wave 2 of the shore life.
// Real-photo basis (see GX12 done.txt PHIẾU ĐỐI CHIẾU): stock/anh_goc GA/05,
// GA/029, GA/035, GA/17, GA/040 + RA/01, RA/03, RA/04.
//   - kè đá: GA/05 / GA/040 show a low dark stone edge under the tree line;
//     lakeside.js already carries one smooth 0.35 m revetment box, but the
//     real east bank reads as rubble stone (đá hộc) — this module piles
//     irregular blocks over that box along the east arc only.
//   - người tập thể dục: GA/029 (morning light on the water) + RA/03 (street
//     life); dispatch asks hình khối (blocky) exercise figures. charlib has no
//     exercise clip (POSE_CLIP in 35_chars.js: idle/walk/jog/sit/crouch only),
//     so blocky figures in the lakeside figGeo style, three poses: tai chi
//     (arms forward), forward bend, hands on hips.
// Benches + street trees are NOT duplicated here: lakeside.js benches every
// 46 m facing the lake, shoreTrees(lake) plants the big-tree row at offB 16
// (sấu / bằng lăng / xà cừ) and hf07_shores the liễu / lộc vừng rows — the
// RA/03-04 "big crown at the sidewalk edge" spec is already covered.
// Tháp Rùa + Đền Ngọc Sơn stay frozen (landmarks.js / GA04 / GG01-02); the
// east arc faces them across the water, so nothing here moves coordinates.
// +2 draw calls (kè mesh + figures mesh), own rng stream, no colliders.
import { mulberry32 } from '../../core/00_const.js';
import { roadAt } from './profiles.js';

const C = {
  stone: 0x9d968a, stoneDk: 0x7d776b, stoneDkr: 0x6b665c, stoneMid: 0x8a8478,
  skin: 0xd9a066, pants: 0x33404f,
};
const SHIRTS = [0xc0392b, 0x2980b9, 0x27ae60, 0xe67e22, 0x8e44ad, 0x16a085];
// Thê Húc shore entrance = landmarks.js LM.theHuc[0], same anchor lakeside.js
// buildSigns uses to find the bridge landing on the ring.
const HUC_X = 52.3, HUC_Z = -215.5;
let T = null;

// ---------- vertex-coloured bucket -> one merged mesh (lakeside.js pattern) ----------
const _rgb = {};
function rgb(hex) {
  return _rgb[hex] || (_rgb[hex] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)));
}
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index, c = rgb(hex);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c[0], c[1], c[2]);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    return this;
  }
  mesh(mat, name) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat);
    m.name = name;
    return m;
  }
}
function bx(b, w, h, d, x, y, z, hex, ry = 0) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  b.add(g, hex); g.dispose();
}
function ball(b, r, x, y, z, hex) {
  const g = new T.SphereGeometry(r, 6, 5);
  g.translate(x, y, z);
  b.add(g, hex); g.dispose();
}
// per-stone brightness jitter so long kè runs do not read flat
function shade(hex, f) {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((hex >> 8) & 255) * f));
  const bl = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | bl;
}

// ---------- ring walker (lakeside.js copy: outward normal = inland on a lake) ----------
function ringWalker(ring) {
  const segs = [];
  let P = 0, cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    segs.push({ ax: a[0], az: a[1], ux: dx / L, uz: dz / L, L, s0: P });
    P += L;
  }
  return {
    P, segs, ring,
    at(s) {
      s = ((s % P) + P) % P;
      let sg = segs[0];
      for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
      const d = s - sg.s0;
      const x = sg.ax + sg.ux * d, z = sg.az + sg.uz * d;
      let nx = -sg.uz, nz = sg.ux;
      if (nx * (x - cx) + nz * (z - cz) < 0) { nx = -nx; nz = -nz; }
      return { x, z, nx, nz, tx: sg.ux, tz: sg.uz };
    },
  };
}
function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// rotate so local +z faces (dx, dz)
const angZ = (dx, dz) => Math.atan2(dx, dz);
// keep props off drawn carriageways (hf07_shores roadClear convention)
const roadClear = (x, z, m) => {
  const [dd, ww] = roadAt(x, z);
  return dd >= Math.max(ww, 5) / 2 + m;
};

// ---------- blocky exercise figures (lakeside figGeo style, +z = facing) ----------
// tai chi: upright, both arms extended forward over the water
function figTaiichi(b, hex) {
  bx(b, 0.12, 0.62, 0.13, -0.11, 0, 0, C.pants);
  bx(b, 0.12, 0.62, 0.13, 0.11, 0, 0, C.pants);
  bx(b, 0.32, 0.5, 0.2, 0, 0.62, 0, hex);
  ball(b, 0.11, 0, 1.24, 0, C.skin);
  bx(b, 0.09, 0.09, 0.44, -0.2, 0.95, 0.3, hex);
  bx(b, 0.09, 0.09, 0.44, 0.2, 0.95, 0.3, hex);
}
// forward bend: torso folded over, arms hanging toward the kè
function figBend(b, hex) {
  bx(b, 0.12, 0.62, 0.13, -0.11, 0, 0, C.pants);
  bx(b, 0.12, 0.62, 0.13, 0.11, 0, 0, C.pants);
  const tor = new T.BoxGeometry(0.32, 0.5, 0.2);
  tor.rotateX(-1.05);
  tor.translate(0, 0.8, 0.2);
  b.add(tor, hex); tor.dispose();
  ball(b, 0.11, 0, 1.0, 0.48, C.skin);
  bx(b, 0.09, 0.42, 0.09, -0.2, 0.32, 0.42, hex);
  bx(b, 0.09, 0.42, 0.09, 0.2, 0.32, 0.42, hex);
}
// hands on hips: upright, elbows out, watching the lake
function figHip(b, hex) {
  bx(b, 0.12, 0.62, 0.13, -0.13, 0, 0, C.pants);
  bx(b, 0.12, 0.62, 0.13, 0.13, 0, 0, C.pants);
  bx(b, 0.32, 0.5, 0.2, 0, 0.62, 0, hex);
  ball(b, 0.11, 0, 1.24, 0, C.skin);
  const ua = new T.BoxGeometry(0.09, 0.34, 0.09);
  ua.rotateZ(0.55);
  ua.translate(-0.26, 0.98, 0);
  b.add(ua, hex); ua.dispose();
  const ub = new T.BoxGeometry(0.09, 0.34, 0.09);
  ub.rotateZ(-0.55);
  ub.translate(0.26, 0.98, 0);
  b.add(ub, hex); ub.dispose();
  bx(b, 0.09, 0.09, 0.2, -0.17, 0.72, 0.06, hex);
  bx(b, 0.09, 0.09, 0.2, 0.17, 0.72, 0.06, hex);
}
const POSES = [figTaiichi, figBend, figHip];

// API: buildGX12EastShore({ THREE, hkRing }) -> Group | null.
// hkRing: Hồ Gươm shore ring (scenery.js `lake`). Own rng: streams of
// buildScenery / lakeside / hf07 stay byte-identical.
export function buildGX12EastShore({ THREE, hkRing }) {
  if (!hkRing) return null;
  T = THREE;
  const rng = mulberry32(7512);
  const w = ringWalker(hkRing);
  // s of the Thê Húc landing (ring point nearest the anchor), same probe as
  // lakeside.js buildSigns; the east arc runs from just before it round the
  // +x side to where the ring bends back inland (~420 m of Lê Thái Tổ frontage)
  let sHuc = 0, bd = 1e9;
  for (let s = 0; s < w.P; s += 2) {
    const p = w.at(s);
    const d = (p.x - HUC_X) ** 2 + (p.z - HUC_Z) ** 2;
    if (d < bd) { bd = d; sHuc = s; }
  }
  const east = (s) => {
    const t = ((s - sHuc) % w.P + w.P) % w.P;
    return t <= 420; // metres along the east arc from the bridge landing
  };
  const group = new T.Group();
  group.name = 'gx12-east-shore';
  const mat = new T.MeshStandardMaterial({
    vertexColors: true, side: T.DoubleSide, roughness: 0.93, metalness: 0,
  });
  // ---- kè đá hộc: irregular rubble blocks over the smooth revetment box ----
  const ke = new Bkt();
  const STONES = [C.stoneDk, C.stone, C.stoneDkr, C.stoneMid];
  for (let s = 0; s < w.P; s += 1.7) {
    if (!east(s)) continue;
    if (Math.abs(((s - sHuc) % w.P + w.P) % w.P) < 6) continue; // bridge landing
    const p = w.at(s + (rng() - 0.5) * 1.2);
    const o = 0.45 + rng() * 1.25;                    // inland of the water edge
    const x = p.x + p.nx * o, z = p.z + p.nz * o;
    if (inPoly(w.ring, x, z)) continue;               // narrow neck: into water
    if (!roadClear(x, z, 0.5)) continue;              // street reaches the kè
    const sw = 0.5 + rng() * 0.7, sh = 0.35 + rng() * 0.45, sd = 0.45 + rng() * 0.6;
    const g = new T.BoxGeometry(sw, sh, sd);
    g.rotateX((rng() - 0.5) * 0.24);
    g.rotateZ((rng() - 0.5) * 0.24);
    g.rotateY(rng() * 6.283);
    const y0 = o < 0.7 ? -0.08 : 0.16 + rng() * 0.1;  // front row half in water
    g.translate(x, y0 + sh / 2, z);
    ke.add(g, shade(STONES[(rng() * STONES.length) | 0], 0.9 + rng() * 0.2));
    g.dispose();
  }
  if (!ke.empty) group.add(ke.mesh(mat, 'gx12-ke-da'));
  // ---- người tập thể dục: morning clusters on the east promenade ----
  // offsets 3.2-5.1 keep them on the brick walk (band 2.5-5.3), clear of the
  // lakeside benches (s = 20 + 46k) and lamp posts (s = 9 + 30k)
  const fig = new Bkt();
  let fi = 0;
  for (const cs of [40, 100, 160, 220, 280, 340]) {
    for (let k = 0; k < 2; k++) {
      const s = sHuc + cs + (rng() - 0.5) * 6;
      const p = w.at(s);
      const o = 3.2 + rng() * 1.4 + k * 0.5;
      const x = p.x + p.nx * o, z = p.z + p.nz * o;
      if (inPoly(w.ring, x, z)) continue;
      if (!roadClear(x, z, 1.2)) continue;
      const r = angZ(-p.nx, -p.nz);                   // face the water / tower
      // sink applies the placement transform to every piece the pose builds
      const sink = {
        add(g, hex) { g.rotateY(r); g.translate(x, 0.02, z); fig.add(g, hex); },
      };
      POSES[fi % POSES.length](sink, SHIRTS[fi % SHIRTS.length]);
      fi++;
    }
  }
  if (!fig.empty) group.add(fig.mesh(mat, 'gx12-exercise'));
  if (!group.children.length) return null;
  return group;
}
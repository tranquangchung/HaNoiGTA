// tro_xepdo.js — ch8m40 "Ba gác đồng nát": stack REAL scrap on Cô đồng nát's three-wheeler.
// Side view, hand-written 2D rigid bodies: convex polygons (every item is one box),
// gravity, friction, rotational contacts, split-impulse solver (16 velocity iterations +
// position-only relaxation, ≤2 cm sink), two-tier rest damping, sleeping. Fixed 1/120 s
// step, seeded RNG — same seed ⇒ same run. Rules are pure and node-testable
// (tools/xepdo_test.mjs); visuals use K.THREE — the kho GLB props load through a
// function-scoped dynamic import of muon_xe.js, so node never sees three.js.
// Scene contract: own freeCam (flag xepdo), keys in capture phase, end() restores
// player + camera. Setting: a scrap yard (sân vựa) on flat grass, close side camera.
export const DT = 1 / 120, GRAV = -9.8, MU = 0.7, MU_SIDE = 0.08, LEAN = 0.96,   // cardboard on cardboard; sides slide past each other or a box jams in mid-air
  BETA = 0.08, SLOP = 0.003,
  MAXPEN = 0.02, VEL_IT = 16, BED_W = 3.06, BED_Y = 0.85, WALL_H = 2.25, WALL_T = 0.09,
  HOOK_SPAN = 1.3, N_ITEMS = 16, MAX_BAD = 4, MOVE_SPD = 0.8, SNAP = 0.16, ROT_SPD = 2.0;
export const RED_Y = BED_Y + WALL_H;   // vạch đỏ ở miệng container: thùng nào đỉnh vượt qua là hỏng

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// ---------------------------------------------------------------- the 16 cargo boxes (m, kg)
// Đồ xếp chỉ là THÙNG HÀNG: 4 cỡ thùng giấy các-tông nâu + thùng gỗ + thùng xốp trắng.
// parts: convex CCW polygons in metres, origin = bottom centre (Minh holds it there).
const rect = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
export const ITEMS = [
  { key: 'giay_nho', name: 'thùng giấy nhỏ', m: 2.5, d: 0.42, col: 0xb98a55, snd: [300, 120, 0.09, 0.07, 'sine'], parts: [rect(0.6, 0.45)] },
  { key: 'giay_to', name: 'thùng giấy to', m: 4, d: 0.44, col: 0xb08050, snd: [260, 100, 0.1, 0.08, 'sine'], parts: [rect(0.9, 0.6)] },
  { key: 'giay_det', name: 'thùng giấy dài dẹt', m: 3, d: 0.46, col: 0xc09060, snd: [320, 130, 0.09, 0.07, 'sine'], parts: [rect(1.2, 0.45)] },
  { key: 'giay_cao', name: 'thùng giấy vuông cao', m: 3.5, d: 0.42, col: 0xa87848, snd: [280, 110, 0.1, 0.08, 'sine'], parts: [rect(0.6, 0.6)] },
  { key: 'thung_go', name: 'thùng gỗ', m: 9, d: 0.45, col: 0x8a6238, snd: [420, 160, 0.1, 0.09, 'square'], parts: [rect(0.9, 0.45)] },
  { key: 'xop', name: 'thùng xốp trắng', m: 1.2, d: 0.4, col: 0xeef0ee, snd: [520, 220, 0.08, 0.06, 'triangle'], parts: [rect(1.2, 0.6)] },
];
// Bề rộng chỉ 0.6 / 0.9 / 1.2 m, cao chỉ 0.45 / 0.6 m: mọi hàng dài đúng 3.0 m = lòng
// container, xếp khít nhau thành mặt phẳng. Danh sách chỗ đặt viết SẴN theo hàng (không
// tính toán): 4 hàng × 4 chỗ = 16 thùng nằm gọn là thắng; queue 20 thùng = 16 chỗ + 4 dự
// phòng cho mấy thùng rơi phải nhặt lại.
export const SLOTS = (() => {
  const rows = [   // y0 = chiều cao tính từ mặt bed; mỗi hàng dài đúng 3.0 m
    { y0: 0, w: [1.2, 0.6, 0.6, 0.6], t: [5, 3, 3, 3] },
    { y0: 0.6, w: [0.9, 0.9, 0.6, 0.6], t: [1, 1, 3, 3] },
    { y0: 1.2, w: [0.6, 0.9, 0.9, 0.6], t: [0, 4, 4, 0] },
    { y0: 1.65, w: [1.2, 0.6, 0.6, 0.6], t: [2, 0, 0, 0] },   // hàng đỉnh: tổng 2.1 m
  ];
  const out = [];
  for (const r of rows) {
    const height = ITEMS[r.t[0]].parts[0][2][1];   // all four boxes of a row share one height
    let x = -1.5;   // a full row is 3.0 m, the bed is a little wider
    for (let i = 0; i < r.w.length; i++) {
      out.push({ x0: x, x1: x + r.w[i], y0: BED_Y + r.y0, y1: BED_Y + r.y0 + height, t: r.t[i] });
      x += r.w[i];
    }
  }
  return out;
})();
export const QUEUE = [5, 3, 3, 3, 1, 1, 3, 3, 0, 4, 4, 0, 2, 0, 0, 0, 0, 3, 0, 3];   // 20 thùng: đúng thứ tự chỗ đặt + 4 dự phòng

// ---------------------------------------------------------------- physics core (pure)
function area(vs) { let a = 0; for (let i = 0; i < vs.length; i++) { const p = vs[i], q = vs[(i + 1) % vs.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function inertia(vs) {   // about the body origin, unit density
  let s = 0;
  for (let i = 0; i < vs.length; i++) {
    const p = vs[i], q = vs[(i + 1) % vs.length];
    const cr = p[0] * q[1] - q[0] * p[1];
    s += cr * (p[0] * p[0] + p[1] * p[1] + p[0] * q[0] + p[1] * q[1] + q[0] * q[0] + q[1] * q[1]);
  }
  return s / 12;
}
let BID = 1;
export function makeBody(parts, x, y, a, m, stat) {
  const b = {
    id: BID++, parts, x, y, a, vx: 0, vy: 0, w: 0, stat: !!stat,
    sleep: false, still: 0, item: -1, wv: [], ab: [], settled: false, restY: 0,
  };
  b.cy = 0;
  if (!stat) {   // items are drawn from their bottom centre, but a box turns about its middle
    let lo = 1e9, hi = -1e9; for (const vs of parts) for (const v of vs) { lo = Math.min(lo, v[1]); hi = Math.max(hi, v[1]); }
    b.cy = (lo + hi) / 2;
    parts = b.parts = parts.map((vs) => vs.map(([px, py]) => [px, py - b.cy]));
    b.x = x - Math.sin(a) * b.cy; b.y = y + Math.cos(a) * b.cy;
  }
  let A = 0, I = 0;
  for (const vs of parts) { const s = area(vs) < 0 ? -1 : 1; A += Math.abs(area(vs)); I += s * inertia(vs); }
  b.area = A;
  const mm = stat ? 0 : m;
  b.m = mm; b.invM = mm > 0 ? 1 / mm : 0;
  b.I = A > 0 ? I * (mm / A) : 0; b.invI = b.I > 0 ? 1 / b.I : 0;
  updateWorld(b);
  return b;
}
export const baseOf = (b) => ({ x: b.x + Math.sin(b.a) * b.cy, y: b.y - Math.cos(b.a) * b.cy });   // where the drawing hangs: bottom centre
export function updateWorld(b) {
  const ca = Math.cos(b.a), sa = Math.sin(b.a);
  b.wv = []; b.ab = [];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const vs of b.parts) {
    const w = [];
    let px0 = 1e9, py0 = 1e9, px1 = -1e9, py1 = -1e9;
    for (const [lx, ly] of vs) {
      const wx = b.x + ca * lx - sa * ly, wy = b.y + sa * lx + ca * ly;
      w.push([wx, wy]);
      if (wx < px0) px0 = wx; if (wx > px1) px1 = wx;
      if (wy < py0) py0 = wy; if (wy > py1) py1 = wy;
      if (wx < x0) x0 = wx; if (wx > x1) x1 = wx;
      if (wy < y0) y0 = wy; if (wy > y1) y1 = wy;
    }
    b.wv.push(w);
    b.ab.push({ x0: px0, y0: py0, x1: px1, y1: py1 });
  }
  b.box = { x0, y0, x1, y1 };
}
// deepest separation of poly A along its own face normals (CCW world verts)
function maxSep(avs, bvs) {
  let best = -Infinity, bi = 0;
  const n = avs.length;
  for (let i = 0; i < n; i++) {
    const p = avs[i], q = avs[(i + 1) % n];
    const nx = q[1] - p[1], ny = p[0] - q[0];   // outward normal of edge p→q (CCW)
    let s = Infinity;
    for (let j = 0; j < bvs.length; j++) {
      const d = nx * (bvs[j][0] - p[0]) + ny * (bvs[j][1] - p[1]);
      if (d < s) s = d;
    }
    if (s > best) { best = s; bi = i; }
  }
  return { sep: best, edge: bi };
}
function clipSeg(p1, p2, nx, ny, off) {   // keep the part of the segment with dot(n,p) >= off
  const d1 = nx * p1[0] + ny * p1[1] - off, d2 = nx * p2[0] + ny * p2[1] - off;
  const out = [];
  if (d1 >= 0) out.push(p1);
  if (d2 >= 0) out.push(p2);
  if (d1 * d2 < 0) { const t = d1 / (d1 - d2); out.push([p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]); }
  return out.length >= 2 ? out : null;
}
// contact manifold between two world polys; normal points A→B, pts carry penetration
export function manifold(av, bv) {
  const ra = maxSep(av, bv), rb = maxSep(bv, av);
  if (ra.sep > 0 || rb.sep > 0) return null;
  let ref = ra, inc = rb, refIsA = true;
  if (rb.sep > ra.sep + 0.001) { ref = rb; inc = ra; refIsA = false; }
  const rvs = refIsA ? av : bv, ivs = refIsA ? bv : av;
  const v1 = rvs[ref.edge], v2 = rvs[(ref.edge + 1) % rvs.length];
  let nx = v2[1] - v1[1], ny = v1[0] - v2[0];
  const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
  // incident face: the one most anti-parallel to the reference normal
  let ii = 0, bd = Infinity;
  for (let k = 0; k < ivs.length; k++) {
    const p = ivs[k], q = ivs[(k + 1) % ivs.length];
    let kx = q[1] - p[1], ky = p[0] - q[0];
    const kl = Math.hypot(kx, ky) || 1; kx /= kl; ky /= kl;
    const d = kx * nx + ky * ny;
    if (d < bd) { bd = d; ii = k; }
  }
  let seg = [ivs[ii], ivs[(ii + 1) % ivs.length]];
  // clip the incident segment against the reference face's side planes:
  // keep dot(u,p) >= dot(u,v1) and dot(u,p) <= dot(u,v2)
  const tx = v2[0] - v1[0], ty = v2[1] - v1[1], tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl, uy = ty / tl;
  seg = clipSeg(seg[0], seg[1], ux, uy, ux * v1[0] + uy * v1[1]);
  if (!seg) return null;
  seg = clipSeg(seg[0], seg[1], -ux, -uy, -(ux * v2[0] + uy * v2[1]));
  if (!seg) return null;
  const pts = [];
  for (const p of seg) {
    const s = nx * (p[0] - v1[0]) + ny * (p[1] - v1[1]);
    if (s <= 0.0005) pts.push({ x: p[0], y: p[1], pen: -s, pn: 0, pt: 0 });
  }
  if (!pts.length) return null;
  if (!refIsA) { nx = -nx; ny = -ny; }   // normal must point A→B
  return { nx, ny, pts };
}

export function newWorld() { return { bodies: [], mm: new Map(), maxPen: 0 }; }
export function addBody(W, b) { W.bodies.push(b); for (const o of W.bodies) if (o !== b) { o.sleep = false; o.still = 0; } }
export function removeBody(W, b) {
  const i = W.bodies.indexOf(b); if (i >= 0) W.bodies.splice(i, 1);
  for (const [k, m] of [...W.mm]) if (m.a === b || m.b === b) W.mm.delete(k);
}
const pairKey = (i1, i2, p1, p2) => {
  const lo = Math.min(i1, i2), hi = Math.max(i1, i2);
  return (lo * 1024 + hi) * 256 + Math.min(p1, p2) * 16 + Math.max(p1, p2);
};

export function stepWorld(W, dt) {
  const bs = W.bodies;
  for (const b of bs) if (!b.stat && !b.sleep) b.vy += GRAV * dt;
  for (const b of bs) updateWorld(b);
  // broadphase + narrowphase
  const fresh = new Map();
  for (let i = 0; i < bs.length; i++) {
    for (let j = i + 1; j < bs.length; j++) {
      const A = bs[i], B = bs[j];
      if (A.stat && B.stat) continue;
      if (A.sleep && B.sleep) continue;
      if (A.stat && B.sleep) continue;
      if (B.stat && A.sleep) continue;
      const a = A.box, b2 = B.box;
      if (a.x1 < b2.x0 || b2.x1 < a.x0 || a.y1 < b2.y0 || b2.y1 < a.y0) continue;
      // an awake mover touching a sleeper wakes it
      const mv = (x) => !x.stat && !x.sleep && (x.vx * x.vx + x.vy * x.vy > 2.25e-2 || x.w * x.w > 9e-2);
      if (A.sleep && mv(B)) { A.sleep = false; A.still = 0; }
      if (B.sleep && mv(A)) { B.sleep = false; B.still = 0; }
      if (A.sleep && B.sleep) continue;
      for (let pi = 0; pi < A.wv.length; pi++) {
        for (let pj = 0; pj < B.wv.length; pj++) {
          const m = manifold(A.wv[pi], B.wv[pj]);
          if (!m) continue;
          const key = pairKey(A.id, B.id, pi, pj);
          const old = W.mm.get(key);
          if (old) {   // warm start: carry impulses over to matching points
            for (let k = 0; k < m.pts.length; k++) {
              let best = null, bd = 0.06;
              for (let q = 0; q < old.pts.length; q++) {
                const d = Math.hypot(old.pts[q].x - m.pts[k].x, old.pts[q].y - m.pts[k].y);
                if (d < bd) { bd = d; best = old.pts[q]; }
              }
              if (best) { m.pts[k].pn = best.pn; m.pts[k].pt = best.pt; }
            }
          }
          m.a = A; m.b = B; fresh.set(key, m);
          for (const p of m.pts) if (p.pen > W.maxPen) W.maxPen = p.pen;
        }
      }
    }
  }
  W.mm = fresh;
  // pre-step: tangent basis + warm-start apply
  for (const m of W.mm.values()) {
    const A = m.a, B = m.b, nx = m.nx, ny = m.ny, tx = ny, ty = -nx;
    m.tx = tx; m.ty = ty;
    for (const p of m.pts) {
      p.rax = p.x - A.x; p.ray = p.y - A.y; p.rbx = p.x - B.x; p.rby = p.y - B.y;
      const rnA = p.rax * ny - p.ray * nx, rnB = p.rbx * ny - p.rby * nx;
      p.mn = 1 / (A.invM + B.invM + A.invI * rnA * rnA + B.invI * rnB * rnB || 1);
      const rtA = p.rax * ty - p.ray * tx, rtB = p.rbx * ty - p.rby * tx;
      p.mt = 1 / (A.invM + B.invM + A.invI * rtA * rtA + B.invI * rtB * rtB || 1);
      p.bias = 0;   // split impulse: no Baumgarte in the velocity solver — the position pass
                    // below removes penetration without injecting velocity (no rest buzz, no blow-up)
      const Px = p.pn * nx + p.pt * tx, Py = p.pn * ny + p.pt * ty;   // warm start
      if (!A.stat) { A.vx -= Px * A.invM; A.vy -= Py * A.invM; A.w -= A.invI * (p.rax * Py - p.ray * Px); }
      if (!B.stat) { B.vx += Px * B.invM; B.vy += Py * B.invM; B.w += B.invI * (p.rbx * Py - p.rby * Px); }
    }
  }
  // velocity iterations
  for (let it = 0; it < VEL_IT; it++) {
    for (const m of W.mm.values()) {
      const A = m.a, B = m.b, nx = m.nx, ny = m.ny, tx = m.tx, ty = m.ty;
      for (const p of m.pts) {
        let vx = (B.stat ? 0 : B.vx) + (B.stat ? 0 : -B.w * (p.y - B.y)) - ((A.stat ? 0 : A.vx) + (A.stat ? 0 : -A.w * (p.y - A.y)));
        let vy = (B.stat ? 0 : B.vy) + (B.stat ? 0 : B.w * (p.x - B.x)) - ((A.stat ? 0 : A.vy) + (A.stat ? 0 : A.w * (p.x - A.x)));
        const vn = vx * nx + vy * ny;
        let dP = p.mn * -(vn - p.bias);
        const n0 = p.pn; p.pn = Math.max(n0 + dP, 0); dP = p.pn - n0;
        let Px = dP * nx, Py = dP * ny;
        if (!A.stat) { A.vx -= Px * A.invM; A.vy -= Py * A.invM; A.w -= A.invI * (p.rax * Py - p.ray * Px); }
        if (!B.stat) { B.vx += Px * B.invM; B.vy += Py * B.invM; B.w += B.invI * (p.rbx * Py - p.rby * Px); }
        vx = (B.stat ? 0 : B.vx) + (B.stat ? 0 : -B.w * (p.y - B.y)) - ((A.stat ? 0 : A.vx) + (A.stat ? 0 : -A.w * (p.y - A.y)));
        vy = (B.stat ? 0 : B.vy) + (B.stat ? 0 : B.w * (p.x - B.x)) - ((A.stat ? 0 : A.vy) + (A.stat ? 0 : A.w * (p.x - A.x)));
        const vt = vx * tx + vy * ty;
        let dT = p.mt * -vt;
        const max = (Math.abs(ny) < 0.5 ? MU_SIDE : MU) * p.pn, t0 = p.pt;
        p.pt = Math.max(-max, Math.min(max, t0 + dT)); dT = p.pt - t0;
        Px = dT * tx; Py = dT * ty;
        if (!A.stat) { A.vx -= Px * A.invM; A.vy -= Py * A.invM; A.w -= A.invI * (p.rax * Py - p.ray * Px); }
        if (!B.stat) { B.vx += Px * B.invM; B.vy += Py * B.invM; B.w += B.invI * (p.rbx * Py - p.rby * Px); }
      }
    }
  }
  // integrate
  for (const b of bs) {
    if (b.stat || b.sleep) continue;
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
  }
  // position pass (split impulse): relax penetration toward SLOP, positions only —
  // velocity is untouched, so this can neither buzz nor blow up the solver
  for (const m of W.mm.values()) {
    const A = m.a, B = m.b;
    for (const p of m.pts) {
      if (p.pen <= SLOP) continue;
      // static contacts relax faster: stops the compressed-stack ratchet from
      // pushing a supported body through the (immovable) bed during heavy impacts
      const corr = Math.min((p.pen - SLOP) * (A.stat || B.stat ? 0.5 : 0.2), 0.02);
      const tot = A.invM + B.invM; if (tot <= 0) continue;
      if (!A.stat) { A.x -= m.nx * corr * (A.invM / tot); A.y -= m.ny * corr * (A.invM / tot); }
      if (!B.stat) { B.x += m.nx * corr * (B.invM / tot); B.y += m.ny * corr * (B.invM / tot); }
    }
  }
  // rest damping: kill the micro-buzz of contacting slow bodies so stacks can sleep
  if (W.mm.size) {
    // a box counts as resting only when its middle is above what holds it up; one that
    // hangs over an edge must be free to tip and fall
    const lo = new Map(), hi = new Map();
    for (const m of W.mm.values()) {
      if (Math.abs(m.ny) < 0.6) continue;
      const up = m.ny > 0 ? m.b : m.a;          // the normal points from a to b
      for (const p of m.pts) {
        lo.set(up.id, Math.min(lo.get(up.id) ?? 1e9, p.x)); hi.set(up.id, Math.max(hi.get(up.id) ?? -1e9, p.x));
      }
    }
    const touch = new Set(), lean = new Set();
    for (const m of W.mm.values()) { lean.add(m.a.id); lean.add(m.b.id); }
    for (const b of bs) if (lo.has(b.id) && b.x > lo.get(b.id) + 0.01 && b.x < hi.get(b.id) - 0.01) touch.add(b.id);
    for (const b of bs) {
      if (b.stat || b.sleep || !lean.has(b.id)) continue;
      if (!touch.has(b.id)) { b.vx *= LEAN; b.vy *= LEAN; b.w *= LEAN; continue; }   // leaning or tipping: a little drag only
      const sp2 = b.vx * b.vx + b.vy * b.vy, w2 = b.w * b.w;
      if (sp2 < 2.56e-2 && w2 < 0.16) { b.vx *= 0.35; b.vy *= 0.35; b.w *= 0.35; }     // rest buzz: crush
      else if (sp2 < 0.36 && w2 < 6.25) { b.vx *= 0.85; b.vy *= 0.85; b.w *= 0.85; }   // slow creep: bleed off
    }
  }
  let calm = true;
  for (const b of bs) {
    if (b.stat) continue;
    updateWorld(b);
    const sp2 = b.vx * b.vx + b.vy * b.vy;
    if (sp2 < 3.6e-3 && b.w * b.w < 4e-2) b.still += dt;   // gate 0.06 m/s / 0.2 rad/s: covers solver chatter at rest
    else b.still = Math.max(0, b.still - 2 * dt);   // decay, don't reset: rare stick-slip spikes must not block sleep forever
    if (b.still <= 0.55) calm = false;
  }
  // the whole pile goes to sleep together: a box never stays in the air after the one under it slid away
  for (const b of bs) {
    if (b.stat) continue;
    b.sleep = calm;
    if (calm) { b.vx = b.vy = b.w = 0; b.settled = true; b.restY = b.y; }
  }
}

// ---------------------------------------------------------------- rules (pure, node-testable)
export function cartBody() {   // static: bed slab + the two 0.3 m side walls
  const h = BED_W / 2;
  return makeBody([
    [[-h, BED_Y - 0.14], [h, BED_Y - 0.14], [h, BED_Y], [-h, BED_Y]],
    [[-h - WALL_T, BED_Y], [-h, BED_Y], [-h, BED_Y + WALL_H], [-h - WALL_T, BED_Y + WALL_H]],
    [[h, BED_Y], [h + WALL_T, BED_Y], [h + WALL_T, BED_Y + WALL_H], [h, BED_Y + WALL_H]],
  ], 0, 0, 0, 0, true);
}
export function footPrint(it, rot) {   // rotated AABB of the held item, origin-relative
  const ca = Math.cos(rot), sa = Math.sin(rot);
  let x0 = 0, y0 = 0, x1 = 0, y1 = 0, first = true;
  for (const vs of it.parts) for (const [lx, ly] of vs) {
    const wx = ca * lx - sa * ly, wy = sa * lx + ca * ly;
    if (first) { x0 = x1 = wx; y0 = y1 = wy; first = false; }
    if (wx < x0) x0 = wx; if (wx > x1) x1 = wx;
    if (wy < y0) y0 = wy; if (wy > y1) y1 = wy;
  }
  return { x0, y0, x1, y1, halfW: Math.max(-x0, x1), top: y1 };
}
export function topUnder(G, u0, u1) {   // highest top under the hook column [u0,u1]
  let t = BED_Y;
  for (const b of G.bodies) for (const ab of b.ab)
    if (ab.x1 > u0 && ab.x0 < u1 && ab.y1 > t) t = ab.y1;
  return t;
}
// Where the box really goes: within SNAP of the hook it slides flush against a wall or a
// neighbour, and into a gap rather than onto its edge. A hand error of a few cm is forgiven.
export function snapU(G) {
  const it = G.held >= 0 ? ITEMS[G.held] : null;
  if (!it || Math.abs(G.rotT - G.hookRot) > 0.02) return G.hookU;
  const fp = footPrint(it, G.hookRot), e = 0.004, edges = [-BED_W / 2, BED_W / 2];
  for (const b of G.bodies) for (const ab of b.ab) edges.push(ab.x0, ab.x1);
  const land = (u) => topUnder(G, u + fp.x0 + 0.002, u + fp.x1 - 0.002);
  let best = G.hookU, by = land(best), bd = SNAP;   // staying put is the last choice among equals
  for (const x of edges) for (const u of [x + e - fp.x0, x - e - fp.x1]) {
    const d = Math.abs(u - G.hookU);
    if (d > SNAP || u + fp.x0 < -BED_W / 2 || u + fp.x1 > BED_W / 2) continue;
    const y = land(u);
    if (y < by - 0.03 || (y < by + 0.03 && d < bd)) { best = u; by = y; bd = d; }
  }
  return best;
}
export function hangY(G, u) {
  if (u == null) u = G.hookU;   // Minh holds the box above the column he stands under; near the walls it lifts clear of them
  const it = G.held >= 0 ? ITEMS[G.held] : null;
  // a rotated box hangs OFF-CENTRE (parts are bottom-origin): use the true [x0,x1] span
  const fp = it ? footPrint(it, G.hookRot) : null;
  const x0 = fp ? u + fp.x0 : u - 0.3, x1 = fp ? u + fp.x1 : u + 0.3;
  const bot = fp ? fp.y0 : 0;   // rot-90 boxes straddle the origin: lift so the TRUE bottom clears
  // hover column is inset 5 cm: a 1 cm sliver over a NEIGHBOUR must not lift the box
  // 60 cm — a long fall onto an edge tilts it and the pile goes wrong
  let y = Math.max(BED_Y + 0.09, topUnder(G, x0 + 0.05, x1 - 0.05) + 0.09) - bot;   // Minh lowers it gently
  if (x1 > BED_W / 2 || x0 < -BED_W / 2) y = Math.max(y, RED_Y + 0.12 - bot);   // carry OVER the wall, never through it
  return y;
}
export function newXepdo(seed) {
  const rnd = mulberry32(seed >>> 0);
  const init = QUEUE.slice();   // fixed order = the written slot list; the 4 extras trail
  const G = {
    seed: seed >>> 0, rnd, init, queue: init.slice(), held: -1, next: -1, next2: -1, spawnN: 0,
    hookU: 0, hookRot: 0, rotT: 0, keys: { l: false, r: false },
    phase: 'aim', settleT: 0, clearT: 0, stableT: 0, wcT: 0, bad: 0, t: 0, ev: [], hangY: BED_Y + 0.55,
    world: newWorld(), bodies: [], tilt: 0, comX: 0,
  };
  G.world.bodies.push(cartBody());
  spawnHeld(G);
  return G;
}
function spawnHeld(G) {
  G.held = G.queue.length ? G.queue.shift() : -1;
  G.next = G.queue.length ? G.queue[0] : -1;
  G.next2 = G.queue.length > 1 ? G.queue[1] : -1;   // preview the NEXT 2 boxes
  G.spawnN++;
}
function clearStack(G) {   // more than 3 hỏng: everything comes back down, she restacks from zero
  for (const b of [...G.bodies]) removeBody(G.world, b);
  G.bodies = []; G.bad = 0; G.queue = G.init.slice(); G.dropU = null; G.dropT = null;
}
function checkFalls(G) {
  for (const b of [...G.bodies]) {
    let maxY = 0; for (const ab of b.ab) if (ab.y1 > maxY) maxY = ab.y1;
    // spec hỏng = only two: fell OUT of the cart, or settled above the red line.
    // A box that tilts and settles inside the bed is fine — it just packs differently.
    if (b.y < BED_Y - 0.1 || Math.abs(b.x) > 1.7 || b.y > 9 || (b.settled && maxY > RED_Y + 0.03)) {
      // wake anything sleeping directly above the removed body, or it floats in mid-air
      for (const o of G.bodies) {
        if (o === b || !o.sleep || o.y <= b.y) continue;
        let ov = false;
        for (const ob of o.ab) for (const rb of b.ab)
          if (ob.x1 > rb.x0 && ob.x0 < rb.x1) { ov = true; break; }
        if (ov) { o.sleep = false; o.still = 0; o.settled = false; }
      }
      removeBody(G.world, b);
      G.bodies.splice(G.bodies.indexOf(b), 1);
      G.bad++; G.queue.push(b.item);
      G.ev.push(['fell', b.item, G.bad, +b.x.toFixed(2), +b.y.toFixed(2)]);
      if (G.bad >= MAX_BAD) { G.phase = 'clear'; G.clearT = 1.4; G.ev.push(['rescue']); return; }
      if (G.phase === 'wincheck' || G.phase === 'settle') {
        G.phase = 'aim'; G.stableT = 0; G.settleT = 0;
        if (G.held < 0) spawnHeld(G);   // fresh spawnN: the bot must re-plan for the NEW item, not steer the old target
      }
    }
  }
}
export function xepdoRot(G) {
  if (G.phase !== 'aim' || G.dropU != null) return;
  G.rotT += Math.PI / 2; G.ev.push(['rot']);   // one tap = 90°
}
export function xepdoDrop(G) {   // Space: the crane first brings the box over its place, then lets go
  if (G.phase !== 'aim' || G.held < 0 || G.dropU != null) return;
  G.dropU = snapU(G);
}
function letGo(G) {
  const it = ITEMS[G.held];
  const b = makeBody(it.parts, G.hookU, G.hangY, G.hookRot, it.m, false);
  b.item = G.held; G.dropU = null;
  addBody(G.world, b); G.bodies.push(b);
  G.held = -1; G.phase = 'settle'; G.settleT = 0;
  G.ev.push(['drop', b.item]);
}
export function xepdoStep(G, dt) {
  // rules run on fixed 1/120 s substeps (what node verifies); browser frame h
  // varies, so accumulate here instead of trusting the caller's dt
  G.acc = Math.min(0.25, (G.acc || 0) + dt);
  while (G.acc >= DT) { G.acc -= DT; xstep(G, DT); }
}
function xstep(G, dt) {
  G.t += dt;
  if (G.phase === 'won') return;
  if (G.phase === 'aim') {
    const turning = Math.abs(G.rotT - G.hookRot) > 1e-3;
    if (G.dropU != null && !turning) {
      if (G.dropT == null) { G.dropU = snapU(G); G.dropT = 0; }
      const du = G.dropU - G.hookU;
      G.hookU += Math.sign(du) * Math.min(Math.abs(du), 0.9 * dt);
      G.dropT += dt;
    }
    const dir = G.dropU != null ? 0 : (G.keys.r ? 1 : 0) - (G.keys.l ? 1 : 0);
    G.hookU = Math.max(-HOOK_SPAN, Math.min(HOOK_SPAN, G.hookU + dir * MOVE_SPD * dt));
    const d = G.rotT - G.hookRot;
    G.hookRot += Math.sign(d) * Math.min(Math.abs(d), ROT_SPD * dt);
  }
  if (G.phase !== 'clear') stepWorld(G.world, dt);
  if (G.phase === 'clear') {
    G.clearT -= dt;
    if (G.clearT <= 0) { clearStack(G); G.phase = 'aim'; spawnHeld(G); G.ev.push(['respawn']); }
    return;
  }
  checkFalls(G);
  if (G.phase === 'settle') {
    G.settleT += dt;
    const moving = G.bodies.some(b => !b.sleep && (b.vx * b.vx + b.vy * b.vy > 1e-4 || Math.abs(b.w) > 0.02));
    if (!moving || G.settleT > 2) {
      G.ev.push(['placed', G.bodies.length]);
      if (G.bodies.length >= N_ITEMS) { G.phase = 'wincheck'; G.held = -1; G.next = -1; G.stableT = 0; G.wcT = 0; }
      else { spawnHeld(G); G.phase = 'aim'; G.settleT = 0; }
    }
  } else if (G.phase === 'wincheck') {
    const allSleep = G.bodies.length > 0 && G.bodies.every(b => b.sleep);
    G.stableT = allSleep ? G.stableT + dt : 0;
    G.wcT += dt;
    // safety valve: 8 s of a fully loaded cart is a loaded cart even if one box
    // keeps micro-jittering above the sleep gate — the mission must not hang
    if (G.stableT >= 1.5 || G.wcT > 8) { G.phase = 'won'; G.ev.push(['win']); }
  }
  let M = 0, MX = 0;   // cart tilts toward the heavy side (visual only, ≤3°)
  for (const b of G.bodies) { M += b.m; MX += b.m * b.x; }
  G.comX = M > 0 ? MX / M : 0;
  G.tilt = Math.max(-0.0524, Math.min(0.0524, -G.comX * 0.03));
  const hy = hangY(G), dy = hy - G.hangY;   // the crane lifts fast, lowers gently
  G.hangY += dy > 0 ? Math.min(dy, 9 * dt) : Math.max(dy, -2.6 * dt);
  if (G.phase === 'aim' && G.held >= 0 && G.dropT != null && Math.abs(G.dropU - G.hookU) < 1e-4 && Math.abs(hy - G.hangY) < 0.01) { G.dropT = null; letGo(G); }
}
// Expert lookup, NO computation: walk the written slot list and take the FIRST slot
// that matches the held box (upright only — the list is written for rot 0), is not
// already occupied (4 cm margin; boxes resting on top do NOT block the slot below),
// and already has support under it. Null ⇒ aim u = 0 and land on the pile top.
export function nextSlot(G) {
  const it = ITEMS[G.held];
  if (!it) return null;
  const fp = footPrint(it, 0);
  const w = fp.x1 - fp.x0, h = fp.top - fp.y0, m = 0.04;
  for (const s of SLOTS) {
    if (Math.abs(s.x1 - s.x0 - w) > 1e-3 || Math.abs(s.y1 - s.y0 - h) > 1e-3) continue;
    let free = true;
    // centroid test (not AABB): a leaning neighbour or a box resting on top never
    // falsely blocks this slot — only a box whose centre sits inside it does
    for (const b of G.bodies)
      if (b.x > s.x0 + m && b.x < s.x1 - m && b.y > s.y0 + m && b.y < s.y1 - m) { free = false; break; }
    if (!free) continue;
    if (topUnder(G, s.x0 + 0.03, s.x1 - 0.03) < s.y0 - 0.015) continue;   // row below still empty
    return s;
  }
  return null;
}

// ================================================================ visuals (K.THREE only)
let AC = null;
function snd(K, f0, f1, t, v, type, at) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + (at || 0);
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}
const bell = (K) => { snd(K, 1568, 1560, 0.35, 0.07, 'sine'); snd(K, 2093, 2080, 0.4, 0.05, 'sine', 0.13); };

// shared caches survive replays: geometry per item key, one canvas texture per item,
// plus the street set (facades, road, cart paint, speaker plate, floral mask)
let VG = null, TX = null;
function cv(w, h) {
  const c = (typeof document !== 'undefined' && document.createElement) ? document.createElement('canvas') : null;
  if (!c) return null; c.width = w; c.height = h; return c;
}
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const shade = (n, f) => {   // multiply an 0xrrggbb by f, clamp
  const r = Math.min(255, ((n >> 16) & 255) * f) | 0, g = Math.min(255, ((n >> 8) & 255) * f) | 0, b = Math.min(255, (n & 255) * f) | 0;
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
};
function vg(K) {   // shared unit geometries for the street set
  if (!VG) {
    const T = K.THREE;
    VG = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 14), cone: new T.ConeGeometry(0.5, 1, 12), plane: new T.PlaneGeometry(1, 1), mats: {} };
  }
  return VG;
}
function sm(K, color) {
  const V = vg(K);
  if (!V.mats[color]) V.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return V.mats[color];
}
function tex(K, key, w, h, paint) {   // cached canvas texture
  if (!TX) TX = {};
  if (TX[key]) return TX[key];
  const c = cv(w, h); if (!c) return null;
  paint(c.getContext('2d'), w, h);
  const t = new K.THREE.CanvasTexture(c);
  // RepeatWrapping so every .repeat.set() below actually tiles (clamp made one
  // stretched smear: flat grey slab, washed-out brick)
  t.anisotropy = 2; t.wrapS = t.wrapT = K.THREE.RepeatWrapping; TX[key] = t; return t;
}
const R = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
const blob = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

// per-item wear: rust spots, chips, scratches, a paper sticker — deterministic per key
function wear(g, w, h, seed, col) {
  let s = seed * 2654435761 >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 7; i++) blob(g, rnd() * w, rnd() * h, 3 + rnd() * 9, 'rgba(122,72,32,' + (0.12 + rnd() * 0.22).toFixed(2) + ')');   // rust
  for (let i = 0; i < 5; i++) R(g, rnd() * w, rnd() * h, 2 + rnd() * 5, 2 + rnd() * 4, shade(col, 0.55));                                   // chips
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) { g.beginPath(); const x = rnd() * w, y = rnd() * h; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 12); g.stroke(); }
  const sx = w * (0.15 + rnd() * 0.5), sy = h * (0.15 + rnd() * 0.5);   // sticker: plain colour + two text bars, no brands
  R(g, sx, sy, 34, 20, ['#e8d24a', '#d05050', '#4a90d0', '#7dc860'][(seed * 7) % 4]);
  R(g, sx + 4, sy + 5, 26, 3, 'rgba(255,255,255,0.85)'); R(g, sx + 4, sy + 12, 18, 3, 'rgba(255,255,255,0.65)');
}
// one recognisable silhouette mark per item, drawn over the base colour
function itemMark(g, w, h, it, i) {
  g.lineWidth = 3;
  switch (it.key) {
    case 'tu_lanh': R(g, w * 0.5, 0, 4, h, 'rgba(90,100,108,0.8)'); R(g, w * 0.56, h * 0.18, 8, h * 0.2, '#8d929c'); R(g, w * 0.56, h * 0.5, 8, h * 0.16, '#8d929c'); break;
    case 'may_giat': blob(g, w / 2, h * 0.55, w * 0.3, '#5a6068'); blob(g, w / 2, h * 0.55, w * 0.22, '#2c3036'); blob(g, w / 2, h * 0.55, w * 0.2, '#78828c'); R(g, w * 0.12, h * 0.1, w * 0.3, 8, '#9aa0a6'); break;
    case 'tivi_cu': R(g, w * 0.12, h * 0.12, w * 0.76, h * 0.5, '#20242a'); R(g, w * 0.16, h * 0.16, w * 0.68, h * 0.42, '#3d4a52'); R(g, w * 0.2, h * 0.2, w * 0.2, h * 0.1, 'rgba(160,190,200,0.5)'); R(g, w * 0.12, h * 0.68, w * 0.76, 6, '#2a2d32'); break;
    case 'quat_cay': blob(g, w / 2, h * 0.3, w * 0.34, '#d8dce0'); blob(g, w / 2, h * 0.3, w * 0.28, '#4aa860'); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.strokeStyle = '#2c3036'; g.beginPath(); g.moveTo(w / 2, h * 0.3); g.lineTo(w / 2 + Math.cos(a) * w * 0.26, h * 0.3 + Math.sin(a) * w * 0.26); g.stroke(); } break;
    case 'xe_dap': g.strokeStyle = '#e08a2e'; g.lineWidth = 6; g.beginPath(); g.moveTo(w * 0.15, h * 0.7); g.lineTo(w * 0.45, h * 0.35); g.lineTo(w * 0.75, h * 0.6); g.stroke(); blob(g, w * 0.2, h * 0.75, w * 0.13, '#26282c'); blob(g, w * 0.72, h * 0.75, w * 0.13, '#26282c'); break;
    case 'giuong_sat': for (let k = 1; k < 6; k++) R(g, 0, h * k / 6, w, 3, 'rgba(40,44,48,0.7)'); break;
    case 'noi_gang': blob(g, w / 2, h / 2, w * 0.4, '#26241f'); blob(g, w / 2, h / 2, w * 0.33, '#3a3630'); R(g, w * 0.05, h * 0.42, w * 0.12, 10, '#26241f'); R(g, w * 0.83, h * 0.42, w * 0.12, 10, '#26241f'); break;
    case 'bon_cau': R(g, w * 0.2, h * 0.1, w * 0.6, h * 0.16, '#d8d6cc'); blob(g, w / 2, h * 0.6, w * 0.26, '#cfcdc2'); blob(g, w / 2, h * 0.6, w * 0.16, '#9aa4ac'); break;
    case 'lop_xe': blob(g, w / 2, h / 2, w * 0.44, '#1c1e22'); blob(g, w / 2, h / 2, w * 0.2, '#3a3d42'); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.strokeStyle = '#101214'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * 0.34, h / 2 + Math.sin(a) * w * 0.34); g.lineTo(w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * w * 0.44); g.stroke(); } break;
    case 'ghe_nhua': R(g, w * 0.25, h * 0.15, w * 0.5, h * 0.1, '#b84444'); R(g, w * 0.28, h * 0.3, w * 0.08, h * 0.55, '#b84444'); R(g, w * 0.64, h * 0.3, w * 0.08, h * 0.55, '#b84444'); break;
    case 'ban_gap': for (let k = 0; k < 5; k++) { g.strokeStyle = 'rgba(90,58,26,0.5)'; g.beginPath(); g.moveTo(0, h * (k + 0.5) / 5); g.bezierCurveTo(w * 0.3, h * (k + 0.3) / 5, w * 0.6, h * (k + 0.7) / 5, w, h * (k + 0.5) / 5); g.stroke(); } break;
    case 'bon_nuoc': for (let k = 1; k < 7; k++) R(g, 0, h * k / 7, w, 4, 'rgba(120,130,138,0.55)'); R(g, w * 0.4, 0, w * 0.2, h * 0.14, '#8d929c'); break;
    case 'loa_thung': for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 9; xx++) blob(g, w * (0.08 + xx * 0.105), h * (0.12 + yy * 0.19), 4, '#191713'); break;
    case 'chong_bao': for (let k = 1; k < 9; k++) R(g, 0, h * k / 9, w, 2, 'rgba(120,104,66,0.6)'); R(g, w * 0.44, 0, 8, h, '#7a5a30'); R(g, 0, h * 0.46, w, 7, '#7a5a30'); break;
    case 'thang_ngan': R(g, w * 0.14, 0, 8, h, '#8a6230'); R(g, w * 0.78, 0, 8, h, '#8a6230'); for (let k = 1; k < 7; k++) R(g, w * 0.14, h * k / 7, w * 0.64, 6, '#96692f'); break;
    case 'chau_nhom': R(g, 0, h * 0.3, w, h * 0.14, 'rgba(255,255,255,0.4)'); R(g, 0, h * 0.7, w, h * 0.08, 'rgba(120,128,134,0.5)'); break;
    case 'noi_com': R(g, w * 0.15, h * 0.2, w * 0.7, h * 0.12, '#c9c2b2'); blob(g, w * 0.5, h * 0.62, w * 0.09, '#d05050'); R(g, w * 0.3, h * 0.42, w * 0.4, 5, '#b9b2a2'); break;
  }
}
function itemTex(K, it, i) {   // 256² cap texture: base colour + shading + mark + wear
  return tex(K, 'it' + it.key, 256, 256, (g, w, h) => {
    R(g, 0, 0, w, h, hex(it.col));
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,250,235,0.16)'); gr.addColorStop(1, 'rgba(30,20,10,0.22)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    itemMark(g, w, h, it, i);
    wear(g, w, h, i + 3, it.col);
  });
}
// extruded visuals per item: one mesh-ready geometry per convex part + shared cap/side mats
function itemVis(K, i) {
  if (!VG.iv) VG.iv = {};
  if (VG.iv[i]) return VG.iv[i];
  const it = ITEMS[i], T = K.THREE, t = itemTex(K, it, i);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const geos = it.parts.map(vs => {
    for (const [x, y] of vs) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const sh = new T.Shape(vs.map(([x, y]) => new T.Vector2(x, y)));
    const geo = new T.ExtrudeGeometry(sh, { depth: it.d, bevelEnabled: false });
    geo.translate(0, 0, -it.d / 2);
    return geo;
  });
  if (t) {   // UVs are raw metres (ExtrudeGeometry world generator) → normalise to the item bbox
    t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    t.repeat.set(1 / (x1 - x0), 1 / (y1 - y0)); t.offset.set(-x0 / (x1 - x0), -y0 / (y1 - y0));
  }
  const cap = t ? new T.MeshLambertMaterial({ map: t }) : sm(K, it.col);
  const side = sm(K, shade(it.col, 0.62));
  const ghost = new T.MeshLambertMaterial({ color: it.col, transparent: true, opacity: 0.09, depthWrite: false });
  // every crate renders as a carton BoxGeometry with six printed faces (node has no
  // canvas, so the extruded shapes stay as the fallback there)
  let boxGeo = null, mats6 = null;
  if (t) { boxGeo = new T.BoxGeometry(x1 - x0, y1 - y0, it.d).translate(0, (y0 + y1) / 2, 0); mats6 = cardMats(K, i % 5); }
  VG.iv[i] = { geos, cap, side, ghost, mats: [cap, side], boxGeo, mats6 };
  return VG.iv[i];
}

// ---------------------------------------------------------------- set textures
// concrete yard slab: joints, cracks, oil stains, tyre arcs — no grass any more
const sanTex = (K) => tex(K, 'san', 512, 512, (g, w, h) => {
  R(g, 0, 0, w, h, '#7f7a6c');
  for (let i = 0; i < 60; i++) blob(g, (i * 83) % w, (i * 127) % h, 2 + (i * 7) % 5, i % 2 ? 'rgba(130,130,122,0.5)' : 'rgba(84,84,80,0.4)');
  for (let i = 0; i < 26; i++) blob(g, (i * 157 + 40) % w, (i * 71 + 20) % h, 22 + (i * 11) % 30, i % 3 ? 'rgba(110,96,70,0.16)' : 'rgba(150,140,110,0.14)');   // damp blotches
  for (let i = 0; i < 70; i++) blob(g, (i * 37) % w, (i * 53 + 9) % h, 1 + (i * 3) % 3, i % 2 ? 'rgba(60,56,48,0.45)' : 'rgba(176,166,136,0.35)');   // grit
  for (let i = 0; i < 6; i++) {   // rust drips running down from the slab edge
    const x = (i * 91 + 30) % w, y = (i * 47) % h;
    g.fillStyle = 'rgba(122,62,30,0.28)'; g.fillRect(x, y, 5 + i % 3, 60 + (i * 23) % 60);
    blob(g, x + 2, y + 60 + (i * 23) % 60, 7, 'rgba(122,62,30,0.3)');
  }
  for (const [ox, oy, orr] of [[120, 300, 70], [380, 140, 55], [300, 420, 48]]) {   // oil stains
    g.fillStyle = 'rgba(38,36,34,0.4)'; g.beginPath(); g.ellipse(ox, oy, orr, orr * 0.62, 0.4, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(66,66,62,0.55)'; g.lineWidth = 4;   // slab joints at the tile edge
  g.strokeRect(1, 1, w - 2, h - 2);
  g.lineWidth = 2;   // cracks
  for (let i = 0; i < 5; i++) {
    let x = (i * 173) % w, y = (i * 91 + 30) % h; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (i % 2 ? 18 : -14) + (k * 5) % 9; y += (i % 3 ? 12 : -15); g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {   // oil stains: dark pools + a wet sheen ring
    const x = (i * 191 + 60) % w, y = (i * 137 + 90) % h;
    blob(g, x, y, 26 + i * 6, 'rgba(28,25,22,0.42)'); blob(g, x + 10, y - 6, 14, 'rgba(28,25,22,0.35)');
    g.strokeStyle = 'rgba(70,70,84,0.25)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 30 + i * 6, 0, 7); g.stroke();
  }
  g.strokeStyle = 'rgba(40,40,38,0.3)'; g.lineWidth = 7;   // tyre arcs
  for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(i ? w * 0.8 : w * 0.2, i ? h * 0.1 : h * 0.9, 90, 0.4, 2.2); g.stroke(); }
});
// painted blue steel: panel seams, bolt rows, rust kept to the edges and corners
const cartTex = (K) => tex(K, 'cart', 512, 512, (g, w, h) => {
  R(g, 0, 0, w, h, '#33628f');
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(10,20,40,0.28)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(16,38,60,0.5)';   // vertical panel seams + highlight beside each
  for (let k = 1; k < 4; k++) { g.fillRect(w * k / 4 - 2, 0, 4, h); g.fillRect(w * k / 4 + 2, 0, 2, h); }
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, h * 0.06, w, 3); g.fillRect(0, h * 0.93, w, 3);
  for (let k = 0; k < 9; k++) {   // bolts along top and bottom rails
    const px = w * (0.06 + k * 0.11);
    for (const py of [h * 0.07, h * 0.93]) {
      blob(g, px, py, 6, '#1c3c5c'); blob(g, px - 1, py - 1, 4, '#cfd6dc');
      g.strokeStyle = 'rgba(120,70,35,0.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py + 4); g.lineTo(px, py + 16); g.stroke();
    }
  }
  for (let i = 0; i < 16; i++) {   // rust only in the border band + corners
    const edge = i % 4, px = edge < 2 ? (i * 97) % w : (i % 2 ? 8 + (i * 13) % 26 : w - 8 - (i * 13) % 26);
    const py = edge < 2 ? (i % 2 ? 8 + (i * 7) % 22 : h - 8 - (i * 7) % 22) : (i * 61) % h;
    blob(g, px, py, 5 + (i * 5) % 8, '#8a5a30'); blob(g, px + 2, py - 1, 2 + (i * 3) % 4, '#5c3a1e');
  }
  g.strokeStyle = 'rgba(220,230,240,0.22)'; g.lineWidth = 1;
  for (let i = 0; i < 8; i++) { g.beginPath(); const x = (i * 71) % w, y = (i * 39) % h; g.moveTo(x, y); g.lineTo(x + 24, y + 6); g.stroke(); }
});
const speakerTex = (K) => tex(K, 'speaker', 512, 128, (g, w, h) => {   // the loudspeaker's painted plate
  R(g, 0, 0, w, h, '#20242a');
  R(g, 6, 6, w - 12, h - 12, '#2c3036');
  g.fillStyle = '#e8c23a'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
  g.fillText('AI ĐỒNG NÁT BÁN ĐI', w / 2, h / 2 + 16, w * 0.92);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillText('AI ĐỒNG NÁT BÁN ĐI', w / 2 - 2, h / 2 + 14, w * 0.92);
});
// ---------------------------------------------------------------- carton faces
// Every crate is brown cardboard: 5 printed patterns, each with a big face, a top
// face and a small face on its own 512² canvas. Glossy tape runs down the middle of
// the top and over the two big faces; the folded flaps leave a dark gap; corners
// wear; a ~1 cm dark border keeps every crate's outline readable.
const CARD_COL = ['#8a5f36', '#7d552c', '#96683a', '#8d6234', '#714c26'];
const CARD_TXT = ['HÀNG DỄ VỠ', 'MÌ TÔM', 'ĐỒ BẾP', 'SÁCH CŨ', 'HÀNG DỄ VỠ'];
function cardBase(g, w, h, p) {
  R(g, 0, 0, w, h, CARD_COL[p]);
  g.strokeStyle = 'rgba(96,64,34,0.22)'; g.lineWidth = 3;   // gentle corrugation wave
  for (let x = 6; x < w; x += 14) {
    g.beginPath();
    for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.05 + x) * 2.2, y);
    g.stroke();
  }
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, 'rgba(255,240,210,0.14)'); gr.addColorStop(1, 'rgba(60,36,16,0.2)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function cardEdge(g, w, h) {   // rounded-rect dark border + soft inner light = boiled edge
  g.strokeStyle = 'rgba(58,34,14,0.85)'; g.lineWidth = 11;
  const r = 16, i = 6;
  g.beginPath();
  g.moveTo(i + r, i); g.lineTo(w - i - r, i); g.quadraticCurveTo(w - i, i, w - i, i + r);
  g.lineTo(w - i, h - i - r); g.quadraticCurveTo(w - i, h - i, w - i - r, h - i);
  g.lineTo(i + r, h - i); g.quadraticCurveTo(i, h - i, i, h - i - r);
  g.lineTo(i, i + r); g.quadraticCurveTo(i, i, i + r, i);
  g.stroke();
  g.strokeStyle = 'rgba(255,238,208,0.16)'; g.lineWidth = 4; g.stroke();
}
function cardWear(g, w, h, p) {   // scuffed corners, and a dent smudge on two patterns
  const cs = [[0, 0], [w, h], [w, 0]];
  for (let k = 0; k < 3; k++) {
    const [x, y] = cs[(p + k) % 3];
    g.fillStyle = 'rgba(226,198,158,0.5)';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x ? -34 : 34), y); g.lineTo(x, y + (y ? -30 : 30)); g.fill();
  }
  if (p === 1 || p === 3) {   // dented corner: dark smudge + highlight ridge
    g.fillStyle = 'rgba(84,54,28,0.4)';
    g.beginPath(); g.ellipse(w * 0.82, h * 0.8, 46, 26, 0.5, 0, 7); g.fill();
    g.strokeStyle = 'rgba(240,214,170,0.5)'; g.lineWidth = 4;
    g.beginPath(); g.ellipse(w * 0.82, h * 0.8, 46, 26, 0.5, 3.6, 5.4); g.stroke();
  }
}
function cardTape(g, w, h, vert, y0, y1) {   // glossy translucent strip with shine lines
  const t = vert ? [w * 0.42, w * 0.58] : [h * 0.42, h * 0.58];
  g.fillStyle = 'rgba(232,236,240,0.3)';
  if (vert) g.fillRect(t[0], y0 || 0, t[1] - t[0], (y1 === undefined ? h : y1) - (y0 || 0));
  else g.fillRect(0, t[0], w, (y1 === undefined ? h : y1) - (y0 || 0));
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3;
  g.beginPath();
  if (vert) { g.moveTo(t[0] + 4, y0 || 0); g.lineTo(t[0] + 4, y1 === undefined ? h : y1); g.moveTo(t[1] - 4, y0 || 0); g.lineTo(t[1] - 4, y1 === undefined ? h : y1); }
  else { g.moveTo(0, t[0] + 4); g.lineTo(w, t[0] + 4); g.moveTo(0, t[1] - 4); g.lineTo(w, t[1] - 4); }
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(w * 0.2, h * 0.1); g.lineTo(w * 0.34, h * 0.3); g.stroke();
}
function cardGlass(g, x, y) {   // fragile: cracked glass symbol
  g.strokeStyle = '#191713'; g.lineWidth = 7;
  g.beginPath(); g.moveTo(x - 26, y - 44); g.lineTo(x - 12, y + 8); g.lineTo(x + 12, y + 8); g.lineTo(x + 26, y - 44);
  g.moveTo(x, y + 8); g.lineTo(x, y + 34); g.moveTo(x - 20, y + 40); g.lineTo(x + 20, y + 40); g.stroke();
  g.lineWidth = 5; g.beginPath(); g.moveTo(x - 20, y - 30); g.lineTo(x - 6, y - 16); g.lineTo(x - 14, y - 4); g.lineTo(x + 4, y + 6); g.stroke();
}
function cardArrow(g, x, y) {   // this way up: two arrows over a base line
  g.fillStyle = '#191713';
  for (const dx of [-34, 10]) {
    g.beginPath(); g.moveTo(x + dx + 12, y - 46); g.lineTo(x + dx - 4, y - 16); g.lineTo(x + dx + 28, y - 16); g.fill();
    g.fillRect(x + dx + 6, y - 18, 12, 44);
  }
  g.fillRect(x - 44, y + 30, 96, 8);
}
function cardPrint(g, w, h, p) {
  g.fillStyle = '#191713'; g.textAlign = 'center';
  g.font = 'bold 58px sans-serif';
  g.fillText(CARD_TXT[p], w * 0.5, h * 0.66);
  if (p === 0 || p === 2 || p === 4) cardGlass(g, w * 0.78, h * 0.34);
  else cardArrow(g, w * 0.5, h * 0.34);
  if (p !== 1) cardArrow(g, w * 0.22, h * 0.36);
  g.font = 'bold 30px sans-serif';
  g.fillText(p === 3 ? 'SÁCH CŨ — 2009' : 'Vựa đồng nát Hà Nội', w * 0.5, h * 0.86);
}
function cardMats(K, p) {   // [ +x, -x, +y, -y, +z, -z ] of a carton BoxGeometry
  if (!TX) TX = {};
  if (TX['cm' + p]) return TX['cm' + p];
  const big = tex(K, 'cb' + p, 512, 512, (g, w, h) => {
    cardBase(g, w, h, p);
    g.fillStyle = 'rgba(46,26,10,0.5)'; g.fillRect(0, h * 0.075, w, 5);   // folded flap gap
    g.fillStyle = 'rgba(46,26,10,0.3)'; g.fillRect(0, h * 0.1, w, 2);
    cardTape(g, w, h, true, h * 0.075, h * 0.62);
    cardPrint(g, w, h, p); cardWear(g, w, h, p); cardEdge(g, w, h);
  });
  const top = tex(K, 'ct' + p, 512, 512, (g, w, h) => {
    cardBase(g, w, h, p);
    g.fillStyle = 'rgba(46,26,10,0.55)'; g.fillRect(0, h * 0.49, w, 6);   // flap seam
    cardTape(g, w, h, false);
    cardWear(g, w, h, p); cardEdge(g, w, h);
  });
  const small = tex(K, 'cs' + p, 512, 512, (g, w, h) => {
    cardBase(g, w, h, p);
    g.fillStyle = 'rgba(46,26,10,0.5)'; g.fillRect(0, h * 0.075, w, 5);
    cardWear(g, w, h, p); cardEdge(g, w, h);
  });
  const bot = tex(K, 'cbot', 128, 128, (g, w, h) => { cardBase(g, w, h, 0); cardEdge(g, w, h); });
  if (!big || !top || !small || !bot) return null;
  const m = (t) => new K.THREE.MeshLambertMaterial({ map: t });
  TX['cm' + p] = [m(small), m(small), m(top), m(bot), m(big), m(big)];
  return TX['cm' + p];
}
const coFaceTex = (K) => tex(K, 'coface', 128, 128, (g, w, h) => {   // smiling cô, eyes crinkled
  R(g, 0, 0, w, h, '#d8ae86');
  g.strokeStyle = '#3a2a1a'; g.lineWidth = 5;
  g.beginPath(); g.arc(w * 0.32, h * 0.36, 10, 3.34, 6.08); g.stroke();   // happy arcs
  g.beginPath(); g.arc(w * 0.68, h * 0.36, 10, 3.34, 6.08); g.stroke();
  g.beginPath(); g.arc(w * 0.5, h * 0.55, 26, 0.35, 2.79); g.stroke();   // big smile
  g.fillStyle = 'rgba(200,90,70,0.35)'; blob(g, w * 0.22, h * 0.6, 9, 'rgba(200,90,70,0.35)'); blob(g, w * 0.78, h * 0.6, 9, 'rgba(200,90,70,0.35)');
});
const maskTex = (K) => tex(K, 'mask', 128, 128, (g, w, h) => {   // floral cloth mask
  R(g, 0, 0, w, h, '#e8d8c8');
  for (let i = 0; i < 16; i++) {
    const px = (i * 53 + 9) % w, py = (i * 71 + 5) % h;
    for (let p = 0; p < 5; p++) { const a = p * 1.256; blob(g, px + Math.cos(a) * 6, py + Math.sin(a) * 6, 4, i % 2 ? '#d05050' : '#7a9ab8'); }
    blob(g, px, py, 3, '#e8c23a');
  }
});
// ---------------------------------------------------------------- backdrop textures
const brickTex = (K) => tex(K, 'brick', 512, 256, (g, w, h) => {   // weathered red brick
  R(g, 0, 0, w, h, '#c9bba8');   // pale mortar so the brick pattern reads from afar
  const bh = h / 8, bw = w / 12;
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * (bw / 2);
    for (let i = -1; i < 13; i++) {
      const t = 0.75 + ((i * 7 + r * 13) % 5) * 0.09;
      g.fillStyle = 'rgb(' + ((150 * t) | 0) + ',' + ((84 * t) | 0) + ',' + ((62 * t) | 0) + ')';
      g.fillRect(i * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
    }
  }
  for (let i = 0; i < 40; i++) blob(g, (i * 97) % w, (i * 53) % h, 6 + (i % 4), 'rgba(60,34,26,0.18)');
});
const baleTex = (K) => tex(K, 'bale', 256, 256, (g, w, h) => {   // pressed cardboard, strapped
  R(g, 0, 0, w, h, '#a87848');
  for (let i = 0; i < 30; i++) {   // squashed corrugated edges
    const y = (i * 37) % h;
    g.strokeStyle = i % 2 ? 'rgba(90,58,30,0.5)' : 'rgba(214,174,124,0.4)';
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + ((i % 3) - 1) * 6); g.stroke();
  }
  for (const x of [w * 0.25, w * 0.75]) {   // binding straps
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 10;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
  }
});

// ---------------------------------------------------------------- sân vựa props
// One kho GLB per put(): scaled so its longest side hits the target metres, re-centred
// on its footprint, dropped onto the grass at (u, c). If the model is missing or fails
// to load, a plain painted box of the same size stands in — the yard always reads.
function yardMods(st, K, muon) {
  const T = K.THREE, V = vg(K);
  const fb = (w, h, d, col, u, c, ry) => {
    const m = new T.Mesh(V.box, sm(K, col)); m.scale.set(w, h, d);
    const g2 = st.add(m, u, c, h / 2); g2.rotation.y = st.ry + ry; return g2;
  };
  const put = (name, w, h, d, u, c, ry, col, tilt) => {
    const drop = (root) => {
      if (st.over) return;
      if (!root) { fb(w, h, d, col, u, c, ry); return; }
      const bb = new T.Box3().setFromObject(root), sz = bb.getSize(new T.Vector3()), ct = bb.getCenter(new T.Vector3());
      const k = Math.max(w, h, d) / Math.max(sz.x, sz.y, sz.z, 1e-3);
      root.position.set(-ct.x, -bb.min.y, -ct.z);
      const wrap = new T.Group(); wrap.scale.setScalar(k); wrap.add(root);
      const g2 = st.add(wrap, u, c, 0); g2.rotation.y = st.ry + ry;
      if (tilt) g2.rotation.x = tilt;
    };
    if (muon) muon.get('kho/' + name, drop); else drop(null);
  };
  // container + sân house frame the yard; the fence closes the back line
  put('container', 6.1, 2.6, 2.5, -5.2, -5.0, 0.22, 0x9a4a38);
  put('nha_san', 5.0, 3.2, 4.0, 5.4, -6.0, -0.12, 0x9a7a4a);
  for (let i = 0; i < 6; i++) put('hang_rao', 2.4, 1.8, 0.1, -7.5 + i * 3, -8.6, 0, 0x7a6a50);
  // goods awaiting a ride: cardboard, wood, styrofoam boxes + loose paper
  put('thung_giay', 0.8, 0.6, 0.6, -2.9, -3.1, 0.3, 0xb08050);
  put('thung_giay2', 0.7, 0.55, 0.55, -2.3, -3.5, -0.2, 0xa87848);
  put('thung_go', 0.9, 0.5, 0.5, 2.7, -3.3, 0.15, 0x8a6238);
  put('thung_xop', 1.0, 0.6, 0.6, -6.6, -2.8, 0.5, 0xe8ece8);
  put('giay_vun', 1.2, 0.3, 0.8, 0.6, -3.2, 0.1, 0xc8b898);
  put('thang', 2.3, 2.3, 0.3, -3.4, -4.0, 0.5, 0x8a6a3a, 0.28);   // ladder leaning on the container
  put('cuon_day', 0.6, 0.4, 0.6, -1.7, -2.9, 0, 0x6a5a40);
  put('dong_rom', 1.2, 0.5, 0.5, 6.6, -3.6, 1.35, 0x4a6a5a);
  put('rom_cuon', 1.1, 0.45, 0.45, 7.2, -4.3, 1.2, 0x5a5a6a);
  tonWall(st, K); scrapHeaps(st, K); bales(st, K); sacks(st, K); bike(st, K);
  truck(st, K); tonRoof(st, K); scaleStall(st, K); bottlePile(st, K);
}
// ---------------------------------------------------------------- hand-built backdrop
function tonWall(st, K) {
  const T = K.THREE, V = vg(K);
  const t = tonTex(K); t.repeat.set(16, 1.5);
  const m = new T.Mesh(V.box, new T.MeshLambertMaterial({ map: t }));
  m.scale.set(40, 4.4, 0.6);
  st.add(m, 0, -6.6, 2.2);   // closes the yard right behind the goods, never in front of the cart
}
// scrap beside the cart: rusty bars, tin cans, glass bottles (c <= -0.5: never in front of it)
function scrapHeaps(st, K) {
  const T = K.THREE, V = vg(K);
  const rust = sm(K, 0x7a4a2e), steel = sm(K, 0x8a9096), can = sm(K, 0xa8adb2);
  for (const [u, c, col] of [[-3.5, -2.0, rust], [-3.3, -2.5, steel], [-3.7, -1.6, rust]]) {
    const bar = new T.Mesh(V.cyl, col); bar.scale.set(0.07, 1.6, 0.07); bar.rotation.z = Math.PI / 2; st.add(bar, u, c, 0.08);
  }
  for (const [u, c] of [[2.6, -1.9], [2.9, -2.2]]) {   // tin cans
    const cn = new T.Mesh(V.cyl, can); cn.scale.set(0.3, 0.34, 0.3); st.add(cn, u, c, 0.17);
  }
  const bgl = sm(K, 0x3f6e48), bg = new T.CylinderGeometry(0.07, 0.07, 0.34, 6);   // glass bottles on the right
  for (const [u, c] of [[4.1, -1.2], [4.3, -1.6], [4.0, -2.0]]) { const b = new T.Mesh(bg, bgl); b.rotation.z = 0.5; st.add(b, u, c, 0.18); }
}
// The brick wall closes the yard's back line; the baled-cardboard stacks, the sack
// cluster and the old bicycle are plain geometry — no kho GLB exists for them.
// old corrugated tôn: ridged sheets, rust streaks, a peeled patch of paint
const tonTex = (K) => tex(K, 'ton', 256, 256, (g, w, h) => {
  for (let x = 0; x < w; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, '#5f6a6e'); gr.addColorStop(0.5, '#8a9498'); gr.addColorStop(1, '#5a6468');
    g.fillStyle = gr; g.fillRect(x, 0, 16, h);
  }
  for (let i = 0; i < 26; i++) {   // rust streaks
    const x = (i * 41) % w, y = (i * 67) % h;
    g.fillStyle = 'rgba(140,72,34,' + (0.16 + (i % 4) * 0.06) + ')'; g.fillRect(x, y, 4 + i % 5, 40 + (i * 13) % 70);
  }
  g.fillStyle = 'rgba(70,92,120,0.55)'; g.fillRect(150, 30, 70, 46);   // faded blue patch
  for (let i = 0; i < 30; i++) blob(g, (i * 73) % w, (i * 29) % h, 3 + i % 4, 'rgba(60,40,24,0.35)');   // nail heads and holes
});
function bales(st, K) {
  const T = K.THREE, V = vg(K);
  const bm = new T.MeshLambertMaterial({ map: baleTex(K) });
  for (const [u, c, r] of [[2.1, -4.5, 0.2], [1.0, -4.6, -0.35], [3.4, -4.7, 0.5]]) {
    const g = st.add(new T.Group(), u, c, 0); g.rotation.y = st.ry + r;
    const b1 = new T.Mesh(V.box, bm); b1.scale.set(1.0, 0.7, 0.8); b1.position.set(0, 0.35, 0); g.add(b1);
    const b2 = new T.Mesh(V.box, bm); b2.scale.set(0.9, 0.6, 0.75); b2.position.set(0.08, 1.0, 0.02); b2.rotation.y = 0.25; g.add(b2);
  }
}
function sacks(st, K) {
  const T = K.THREE;
  const sg = new T.SphereGeometry(0.5, 10, 8), m = sm(K, 0xb8a888);
  for (const [u, c, r, sx, sy, sz] of [[-5.6, -3.4, 0, 0.62, 0.46, 0.5], [-4.9, -3.7, 0.5, 0.55, 0.4, 0.48], [-5.3, -3.0, -0.4, 0.5, 0.38, 0.45]]) {
    const s2 = new T.Mesh(sg, m); s2.scale.set(sx, sy, sz); s2.rotation.y = r;
    st.add(s2, u, c, sy * 0.85);
  }
  const top = new T.Mesh(sg, m); top.scale.set(0.5, 0.36, 0.44); top.rotation.y = 0.8;
  st.add(top, -5.35, -3.3, 0.85);
}
function bike(st, K) {   // old bicycle leaning on the wall — kho has NO bike GLB (BAO_CAO, THIẾU)
  const T = K.THREE, V = vg(K);
  const g = new T.Group();
  const tire = sm(K, 0x232529), frame = sm(K, 0x8a3a2a), steel = sm(K, 0x9aa2a8);
  for (const wx of [-0.55, 0.55]) {
    const wh = new T.Mesh(V.cyl, tire); wh.scale.set(0.62, 0.04, 0.62); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.33, 0); g.add(wh);
    const rim = new T.Mesh(V.cyl, steel); rim.scale.set(0.5, 0.05, 0.5); rim.rotation.x = Math.PI / 2; rim.position.set(wx, 0.33, 0); g.add(rim);
  }
  const bar = (x1, y1, x2, y2) => {
    const b = new T.Mesh(V.box, frame), dx = x2 - x1, dy = y2 - y1;
    b.scale.set(Math.hypot(dx, dy), 0.05, 0.05);
    b.position.set((x1 + x2) / 2, (y1 + y2) / 2, 0); b.rotation.z = Math.atan2(dy, dx); g.add(b);
  };
  bar(-0.55, 0.33, 0.0, 0.3);      // chain stay
  bar(0.0, 0.3, -0.18, 0.9);       // seat tube
  bar(-0.55, 0.33, -0.18, 0.9);    // seat stay
  bar(-0.18, 0.9, 0.42, 0.85);     // top tube
  bar(0.0, 0.3, 0.42, 0.85);       // down tube
  bar(0.42, 0.85, 0.55, 0.33);     // fork
  const hb = new T.Mesh(V.box, steel); hb.scale.set(0.06, 0.06, 0.5); hb.position.set(0.44, 0.98, 0); g.add(hb);
  const sd = new T.Mesh(V.box, sm(K, 0x3a2a1a)); sd.scale.set(0.26, 0.07, 0.14); sd.position.set(-0.2, 0.98, 0); g.add(sd);
  const p = st.add(g, -3.6, -9.1, 0);
  p.rotation.x = -0.16;            // leaning back on the brick wall
}
// A small hand-built truck: assets/muon/kho has NO xe tải model (see BAO_CAO, THIẾU),
// so the yard's truck is boxes + wheels, ~5.5 m long, parked behind the cart.
function truck(st, K) {
  const T = K.THREE, V = vg(K);
  const g = new T.Group();
  const bed = new T.Mesh(V.box, sm(K, 0x6a4a2a)); bed.scale.set(4.0, 0.5, 2.0); bed.position.set(-0.9, 0.85, 0);
  const cab = new T.Mesh(V.box, sm(K, 0x2a5a8a)); cab.scale.set(1.7, 1.5, 2.0); cab.position.set(1.9, 1.35, 0);
  const gl = new T.Mesh(V.box, sm(K, 0x1a2a34)); gl.scale.set(0.12, 0.6, 1.7); gl.position.set(2.72, 1.6, 0);
  g.add(bed, cab, gl);
  for (const [wx, wz] of [[1.9, 0.95], [1.9, -0.95], [-1.6, 0.95], [-1.6, -0.95], [-2.6, 0.95], [-2.6, -0.95]]) {
    const wh = new T.Mesh(V.cyl, sm(K, 0x232529)); wh.scale.set(0.72, 0.12, 0.72); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 0.36, wz); g.add(wh);
  }
  for (const [cx2, cy2, cz2, s2] of [[-1.6, 1.4, 0.4, 0.7], [-2.5, 1.35, -0.3, 0.6], [-1.7, 2.0, -0.2, 0.5]]) {
    const bx = new T.Mesh(V.box, sm(K, 0xb08050)); bx.scale.set(s2, s2 * 0.8, s2); bx.position.set(cx2, cy2, cz2); g.add(bx);
  }
  const g2 = st.add(g, 1.6, -6.4, 0); g2.rotation.y = st.ry + 0.35;
}

// Brief props the kho has no GLB for: a tôn canopy over the bales, a dial
// scale and a crate of glass bottles — plain geometry, ~14 draws total.
function tonRoof(st, K) {
  const T = K.THREE, V = vg(K);
  const g = new T.Group();
  const m = sm(K, 0x8a8578);
  const r1 = new T.Mesh(V.box, m); r1.scale.set(3.8, 0.06, 1.5); r1.position.set(0, 2.4, -0.5); r1.rotation.x = 0.24; g.add(r1);
  const r2 = new T.Mesh(V.box, m); r2.scale.set(3.8, 0.06, 1.5); r2.position.set(0, 2.4, 0.5); r2.rotation.x = -0.24; g.add(r2);
  for (const px of [-1.7, 1.7]) {
    const p = new T.Mesh(V.box, sm(K, 0x6a5a40)); p.scale.set(0.12, 2.3, 0.12); p.position.set(px, 1.15, 0); g.add(p);
  }
  const g2 = st.add(g, 2.2, -4.55, 0); g2.rotation.y = st.ry + 0.1;
}
function scaleStall(st, K) {
  const T = K.THREE, V = vg(K);
  const g = new T.Group();
  const base = new T.Mesh(V.box, sm(K, 0x5a6a72)); base.scale.set(0.62, 0.34, 0.5); base.position.set(0, 0.17, 0); g.add(base);
  const pan = new T.Mesh(V.box, sm(K, 0x9aa2a8)); pan.scale.set(0.7, 0.05, 0.56); pan.position.set(0, 0.37, 0); g.add(pan);
  const post = new T.Mesh(V.box, sm(K, 0x9aa2a8)); post.scale.set(0.06, 0.5, 0.06); post.position.set(0, 0.62, -0.2); g.add(post);
  const dial = new T.Mesh(V.cyl, sm(K, 0xe8e4d8)); dial.scale.set(0.34, 0.05, 0.34); dial.rotation.x = Math.PI / 2; dial.position.set(0, 0.85, -0.2); g.add(dial);
  const g2 = st.add(g, -3.9, -3.35, 0); g2.rotation.y = st.ry + 0.3;
}
function bottlePile(st, K) {
  const T = K.THREE, V = vg(K);
  const g = new T.Group();
  const crate = new T.Mesh(V.box, sm(K, 0x7a5a34)); crate.scale.set(0.8, 0.3, 0.6); crate.position.set(0, 0.15, 0); g.add(crate);
  const bm = sm(K, 0x4a7a4a), bg = new T.CylinderGeometry(0.07, 0.07, 0.34, 6);
  let i = 0;
  for (const [bx, bz] of [[-0.24, -0.14], [0, -0.14], [0.24, -0.14], [-0.24, 0.14], [0, 0.14], [0.24, 0.14], [0, 0]]) {
    const b = new T.Mesh(bg, bm);
    b.position.set(bx, 0.47 + (i === 6 ? 0.2 : 0), bz); b.rotation.z = ((i % 3) - 1) * 0.12;
    g.add(b); i++;
  }
  const g2 = st.add(g, -7.4, -3.3, 0); g2.rotation.y = st.ry + 0.7;
}

// ---------------------------------------------------------------- scene
export function init(st, def, spot, K) {
  st.mine = []; st.drops = []; st.G = newXepdo((Math.random() * 1e9) | 0); st.time = 0;
  st.shake = 0; st.clap = 0; st.coHead = 0; st.won = 0; st.endT = 0; st.held = {}; st.dbg = false;
  st.api = { nextSlot, SLOTS, QUEUE, footPrint, topUnder, hangY, ITEMS, N_ITEMS, HOOK_SPAN, MOVE_SPD, ROT_SPD, xepdoRot, xepdoDrop };
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  let y = 0; try { y = K.ctx.city.groundY(spot.x, spot.z) || 0; } catch (e) { y = 0; }
  // frame: u = screen right, c = toward the camera; the cart stands on the street at c≈0.35
  const dirx = spot.dx !== undefined ? spot.dx : 1, dirz = spot.dz !== undefined ? spot.dz : 0;
  const dl = Math.hypot(dirx, dirz) || 1;
  const cx = dirx / dl, cz = dirz / dl;   // c axis = toward camera (camera sits at +c)
  st.f = { x: spot.x, y, z: spot.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, c) => ({ x: spot.x + st.f.ux * u + cx * c, z: spot.z + st.f.uz * u + cz * c });
  const RY = Math.atan2(cx, cz);   // group yaw: local +X → u (screen right), local +Z → toward camera
  st.at = at; st.ry = RY; st.y = y;
  const add = (g, u, c, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = RY; K.ctx.scene.add(g); st.mine.push(g); return g; };
  st.add = add;
  const V = vg(K);
  const box = (col) => new T.Mesh(V.box, sm(K, col));
  // ---- sân vựa (scrap yard): oil-stained concrete slab, the house row is gone.
  // Kho props (container, hàng rào, thùng hàng, thang, dây, rom) stream in via muon_xe —
  // a FUNCTION-scoped dynamic import, because tools/xepdo_test.mjs imports this file
  // into bare node with no three.js; a failed load falls back to plain boxes.
  const san = new T.Mesh(V.plane, new T.MeshLambertMaterial({ map: sanTex(K) }));
  sanTex(K).repeat.set(10, 6); san.scale.set(42, 24, 1); san.rotation.x = -Math.PI / 2;
  add(san, 0, -2.5, 0.02);
  if (typeof window !== 'undefined' && K.ctx) {
    import('./muon_xe.js')
      .then((m) => yardMods(st, K, m.createMuon(K.ctx)))
      .catch(() => yardMods(st, K, null));
  }
  // ---- the tricycle: blue peeling paint, worn tyres, loudspeaker on the near side.
  // cartG carries bed + walls + every stacked item, so the ≤3° tilt moves the whole load.
  const cartG = new T.Group(); { const p = at(0, 0.35); cartG.position.set(p.x, y, p.z); }
  cartG.rotation.order = 'YXZ'; cartG.rotation.y = RY; K.ctx.scene.add(cartG); st.mine.push(cartG); st.cartG = cartG;
  const cadd = (g, u, h2, c2) => { g.position.set(u, h2, c2 || 0); cartG.add(g); return g; };
  const paint = new T.MeshLambertMaterial({ map: cartTex(K) });
  const bed = new T.Mesh(V.box, paint); bed.scale.set(BED_W, 0.14, 1.15); cadd(bed, 0, BED_Y - 0.07);
  for (const su of [-1, 1]) { const wl = new T.Mesh(V.box, paint); wl.scale.set(WALL_T, WALL_H, 1.15); cadd(wl, su * (BED_W / 2 + WALL_T / 2), BED_Y + WALL_H / 2); }
  for (const su of [-1, 1]) {   // vạch đỏ: the limit line painted on the wall tops (RED_Y)
    const rl = box(0xd03030); rl.scale.set(0.02, 0.06, 1.15); cadd(rl, su * (BED_W / 2 - 0.012), RED_Y - 0.03);
  }
  for (const su of [-1, 1]) {   // bolted steel frame outside the walls: posts + mid rail
    for (const c2 of [0.5, -0.5]) {
      const post = box(0x24486e); post.scale.set(0.07, WALL_H, 0.1); cadd(post, su * (BED_W / 2 + WALL_T), BED_Y + WALL_H / 2, c2);
    }
    const rail = box(0x24486e); rail.scale.set(0.06, 0.1, 1.16); cadd(rail, su * (BED_W / 2 + WALL_T), BED_Y + WALL_H * 0.52);
  }
  const chas = box(0x4a4640); chas.scale.set(2.3, 0.1, 0.6); cadd(chas, 0, BED_Y - 0.2);
  for (const su of [-1, 1]) {   // rear wheels (worn: squashed a touch, faded sidewall ring)
    const wh = new T.Mesh(V.cyl, sm(K, 0x232529)); wh.scale.set(0.62, 0.09, 0.62); wh.rotation.x = Math.PI / 2; cadd(wh, -0.95, 0.31, su * 0.52);
    const rim = new T.Mesh(V.cyl, sm(K, 0x6e6a5e)); rim.scale.set(0.3, 0.1, 0.3); rim.rotation.x = Math.PI / 2; cadd(rim, -0.95, 0.31, su * 0.53);
  }
  const fork = box(0x3a6ea8); fork.scale.set(0.09, 0.85, 0.09); fork.rotation.z = 0.18; cadd(fork, 2.05, 0.42);
  const fwh = new T.Mesh(V.cyl, sm(K, 0x232529)); fwh.scale.set(0.56, 0.08, 0.56); fwh.rotation.x = Math.PI / 2; cadd(fwh, 2.13, 0.28);
  const bar = new T.Mesh(V.cyl, sm(K, 0x8d929c)); bar.scale.set(0.05, 0.5, 0.05); bar.rotation.x = Math.PI / 2; cadd(bar, 1.92, 0.92);
  const seat = box(0x2c2620); seat.scale.set(0.42, 0.09, 0.3); cadd(seat, 1.62, 0.98);
  const spd = box(0x3a3630); spd.scale.set(0.5, 0.36, 0.34); cadd(spd, 0, 0.5, 0.72);   // loudspeaker box
  const horn = new T.Mesh(V.cone, sm(K, 0x20242a)); horn.scale.set(0.34, 0.3, 0.34); horn.rotation.x = -Math.PI / 2; cadd(horn, 0, 0.5, 0.92);
  const plate = new T.Mesh(V.plane, new T.MeshLambertMaterial({ map: speakerTex(K) })); plate.scale.set(0.78, 0.2, 1); cadd(plate, 0, 0.16, 0.9);
  const prop2 = box(0x6e6a5e); prop2.scale.set(0.08, 0.75, 0.08); prop2.rotation.z = 0.5; cadd(prop2, -1.15, 0.33, -0.4);
  // ---- crane: mast at the left, telescoping jib over the bed, trolley + cable + hook
  const craneG = new T.Group(); { const p = at(0, 0.35); craneG.position.set(p.x, y, p.z); }
  craneG.rotation.order = 'YXZ'; craneG.rotation.y = RY; K.ctx.scene.add(craneG); st.mine.push(craneG);
  const mast = box(0x7a5a30); mast.scale.set(0.16, 7.8, 0.16); mast.position.set(-3.15, 3.9, 0); craneG.add(mast);
  const mbase = box(0x5c4a28); mbase.scale.set(0.7, 0.16, 0.7); mbase.position.set(-3.15, 0.08, 0); craneG.add(mbase);
  const winch = new T.Mesh(V.cyl, sm(K, 0x4a4640)); winch.scale.set(0.22, 0.3, 0.22); winch.rotation.z = Math.PI / 2; winch.position.set(-2.95, 0.55, 0); craneG.add(winch);
  const jib = box(0x8a6a3a); jib.scale.set(5.9, 0.13, 0.13); jib.position.set(-0.35, 5.4, 0); craneG.add(jib);
  const slider = box(0x4a4640); slider.scale.set(0.3, 0.34, 0.3); slider.position.set(-3.15, 5.4, 0); craneG.add(slider);
  const trol = box(0xd05050); trol.scale.set(0.24, 0.16, 0.24); trol.position.set(0, 5.3, 0); craneG.add(trol);
  const cable = box(0x2c3036); cable.scale.set(0.022, 1, 0.022); cable.position.set(0, 4, 0); craneG.add(cable);
  const hook = new T.Mesh(V.cone, sm(K, 0x8d929c)); hook.scale.set(0.12, 0.18, 0.12); hook.rotation.x = Math.PI; hook.position.set(0, 3.4, 0); craneG.add(hook);
  st.crane = { jib, slider, trol, cable, hook };
  // ---- hang group: the held item + its ghost marker (does NOT tilt with the cart)
  const hangG = new T.Group(); { const p = at(0, 0.35); hangG.position.set(p.x, y, p.z); }
  hangG.rotation.order = 'YXZ'; hangG.rotation.y = RY; K.ctx.scene.add(hangG); st.mine.push(hangG); st.hangG = hangG;
  st.heldM = null; st.ghostM = null; st.imOf = new Map();
  // ---- next-item tray on the right
  const tray = box(0x23262c); tray.scale.set(1.05, 1.05, 0.1); add(tray, 2.5, 0.05, 2.3);
  const trim2 = box(0x9c3b2a); trim2.scale.set(1.2, 0.12, 0.14); add(trim2, 2.5, 0.07, 2.88);
  st.tray = { u: 2.5, yy: 2.3 }; st.pvM = null; st.pvN = -1;
  // ---- cô đồng nát: nón lá + floral mask + pointing stick; neighbours + kids moving house
  // ---- cô đồng nát + neighbours stand BEHIND the cart, both flanks, ~2.5 m back:
  // nobody blocks the camera's view of the bed, the wheels or the red line
  const co = (K.realPerson && K.realPerson(0x7a6a4f, 'Cô đồng nát')) || new T.Group();
  add(co, -1.7, -2.5, 0); st.co = co;
  if (co.children && co.children.length) {
    const hat = new T.Mesh(V.cone, sm(K, 0xc8a860)); hat.scale.set(0.72, 0.2, 0.72); hat.position.y = 1.68; co.add(hat);
    const fc = new T.Mesh(V.plane, new T.MeshLambertMaterial({ map: coFaceTex(K) })); fc.scale.set(0.2, 0.18, 1); fc.position.set(0, 1.44, 0.13); co.add(fc);
    const stick = box(0x8a6a3a); stick.scale.set(0.9, 0.035, 0.035); stick.position.set(0.5, 1.15, 0.1); stick.rotation.z = -0.5; co.add(stick);
    st.coArm = new T.Group(); st.coArm.position.set(0.26, 1.32, 0); st.coArm.rotation.z = -0.12;
    const arm = box(0x7a6a4f); arm.scale.set(0.09, 0.55, 0.09); arm.position.y = -0.27; st.coArm.add(arm);
    co.add(st.coArm);
  }
  st.nbr = [];
  for (const [nu, nc, shirt] of [[-3.2, -2.6, 0x6a8a5a], [3.4, -2.8, 0xb8763a]]) {   // behind, both flanks
    const nb = (K.realPerson && K.realPerson(shirt)) || new T.Group();
    add(nb, nu, nc, 0); st.nbr.push({ g: nb, u0: nu, c0: nc, ph: nu });
    if (nb.children && nb.children.length) { const bd = box(0x9a6a3a); bd.scale.set(0.46, 0.36, 0.4); bd.position.set(0, 1.12, 0.3); nb.add(bd); }
  }
  for (const [ku, kc] of [[-2.9, -3.2], [2.9, -3.2]]) {   // kids watching from the back row
    const kd2 = (K.realPerson && K.realPerson(ku < 0 ? 0x4a90d0 : 0xd05050)) || new T.Group();
    add(kd2, ku, kc, 0); st.kids = st.kids || []; st.kids.push({ g: kd2, u0: ku, c0: kc });
  }
  // ---- scrap piles waiting their turn (left of the cart, on the grass)
  for (const [pu, pc, col, hh] of [[-2.3, -1.3, 0xdfe6ea, 0.9], [-2.7, -1.8, 0x26282c, 0.5], [-2.0, -2.1, 0x9a6a3a, 0.6]]) {
    const pp = box(col); pp.scale.set(0.7, hh, 0.6); add(pp, pu, pc, hh / 2);
  }
  // ---- camera + player spot: CLOSE side view — the cart bed fills ~55% of the width;
  // it only rises a little as the pile grows (the jib leaves the frame on purpose)
  st.stand = at(2.6, 1.5);
  st.ryP = Math.atan2(at(0, 0.35).x - st.stand.x, at(0, 0.35).z - st.stand.z);
  const c0 = at(0.1, 3.05);
  st.cam = { p: [c0.x, y + 2.15, c0.z], l: [at(0.1, 0.35).x, y + 1.4, at(0.1, 0.35).z], xepdo: true };
  st.camBase = [c0.x, y + 2.15, c0.z];
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = keys(st, K);
  place(st, K);
}

// ---------------------------------------------------------------- keys (capture phase)
// ← → hold to slide the hook, ↑ taps 45° rotates, Space drops. Enter only matters
// during the 5 s ending (skip). Everything else passes through to the story UI.
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    const code = e.code, G = st.G;
    const skip = code === 'Enter' && st.endT > 0;
    if (code !== 'ArrowLeft' && code !== 'ArrowRight' && code !== 'ArrowUp' && code !== 'Space' && !skip) return;
    if (st.over || !G || (K.ctx.state && K.ctx.state.paused)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (code === 'ArrowLeft') G.keys.l = true;
    else if (code === 'ArrowRight') G.keys.r = true;
    else if (code === 'ArrowUp') { if (G.phase === 'aim') { xepdoRot(G); snd(K, 480, 700, 0.05, 0.05, 'triangle'); } }
    else if (code === 'Space') { if (G.phase === 'aim') { xepdoDrop(G); snd(K, 320, 130, 0.1, 0.06, 'sine'); } }
    else st.endT = 99;   // Enter skips the ending
  };
  const ku = (e) => { const G = st.G; if (!G) return; if (e.code === 'ArrowLeft') G.keys.l = false; else if (e.code === 'ArrowRight') G.keys.r = false; };
  window.addEventListener('keydown', kd, true);
  window.addEventListener('keyup', ku, true);
  const bl = () => { const G = st.G; if (G) { G.keys.l = false; G.keys.r = false; } };
  window.addEventListener('blur', bl);
  return () => { window.removeEventListener('blur', bl); window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); };
}
function place(st, K) {
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.stand) return;
  if (Math.hypot(s.x - st.stand.x, s.z - st.stand.z) > 0.02 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05 || s.heading !== st.ryP) { try { K.ctx.player.teleport(st.stand.x, st.stand.z, st.ryP); } catch (e) { /* headless */ } }
}

// ---------------------------------------------------------------- visuals sync
function mkItemM(K, i) {   // one group per item: carton box mesh, exact collision shape
  const vis = itemVis(K, i), g = new K.THREE.Group();
  if (vis.boxGeo) {
    const m = new K.THREE.Mesh(vis.boxGeo, vis.mats6 || vis.mats);
    g.add(m);
  } else for (const geo of vis.geos) g.add(new K.THREE.Mesh(geo, vis.mats));
  return g;
}
function syncBodies(st, K) {
  const seen = new Set();
  for (const b of st.G.bodies) {
    if (b.stat || b.item < 0) continue;
    seen.add(b.id);
    let m = st.imOf.get(b.id);
    if (!m) { m = mkItemM(K, b.item); m.userData.it = b.item; st.cartG.add(m); st.imOf.set(b.id, m); }
    const o = baseOf(b); m.position.set(o.x, o.y, 0); m.rotation.z = b.a; m.visible = true;
  }
  for (const [id, m] of st.imOf) if (!seen.has(id)) { st.cartG.remove(m); st.imOf.delete(id); }
}
function syncHeld(st, K) {
  const G = st.G;
  if (G.held >= 0 && G.phase !== 'won') {
    if (!st.heldM || st.heldN !== G.held) {
      if (st.heldM) st.hangG.remove(st.heldM);
      st.heldM = mkItemM(K, G.held); st.hangG.add(st.heldM); st.heldN = G.held;
    }
    st.heldM.position.set(G.hookU, G.hangY, 0); st.heldM.rotation.z = G.hookRot; st.heldM.visible = true;
    const fp = footPrint(ITEMS[G.held], G.hookRot);
    const su = snapU(G), gy = Math.max(BED_Y, topUnder(G, su + fp.x0 + 0.002, su + fp.x1 - 0.002));   // the shadow shows where it will really sit
    if (!st.ghostG || st.ghostN !== G.held) {   // faint silhouette at the landing spot
      if (st.ghostG) st.hangG.remove(st.ghostG);
      const vis = itemVis(K, G.held); st.ghostG = new K.THREE.Group();
      for (const geo of vis.geos) st.ghostG.add(new K.THREE.Mesh(geo, vis.ghost));
      st.hangG.add(st.ghostG); st.ghostN = G.held;
    }
    st.ghostG.position.set(su, gy - fp.y0 + 0.01, 0); st.ghostG.rotation.z = G.hookRot; st.ghostG.visible = true;
  } else {
    if (st.heldM) st.heldM.visible = false;
    if (st.ghostG) st.ghostG.visible = false;
  }
}
function syncCrane(st) {   // jib rides the mast; cable + hook follow the held item's top
  const G = st.G, it = G.held >= 0 && G.phase !== 'won' ? ITEMS[G.held] : null;
  const topY = G.hangY + (it ? footPrint(it, G.hookRot).top : 0.5);
  const jibY = Math.max(5.35, topY + 0.95), C = st.crane;
  C.jib.position.y = jibY; C.slider.position.y = jibY;
  C.trol.position.set(G.hookU, jibY - 0.13, 0);
  const lo = topY + 0.16, len = Math.max(0.06, jibY - 0.2 - lo);
  C.cable.scale.y = len; C.cable.position.set(G.hookU, lo + len / 2, 0);
  C.hook.position.set(G.hookU, lo - 0.06, 0);
}
function syncPreview(st, K) {
  const G = st.G;
  if (!st.pvG) { st.pvG = new K.THREE.Group(); st.pvG.scale.setScalar(0.42); st.add(st.pvG, st.tray.u, 0.26, st.tray.yy); }
  if (G.next < 0) { st.pvG.visible = false; return; }
  st.pvG.visible = true;
  if (st.pvN !== G.next) {
    st.pvN = G.next;
    while (st.pvG.children.length) st.pvG.remove(st.pvG.children[0]);
    const m = mkItemM(K, G.next); st.pvG.add(m);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const vs of ITEMS[G.next].parts) for (const [x, y2] of vs) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y2); y1 = Math.max(y1, y2); }
    m.position.set(-(x0 + x1) / 2, -(y0 + y1) / 2, 0);
  }
}
function shards(st, K, x, y) {   // a few chips fly out when something hits the street
  const T = K.THREE, p = st.at(x, 0.5);
  for (let i = 0; i < 5; i++) {
    const m = new T.Mesh(vg(K).box, sm(K, [0x9a6a3a, 0x8d929c, 0xb9c2c9, 0x7a5230, 0xc9ced2][i]));
    m.scale.set(0.12, 0.08, 0.1); m.position.set(p.x, st.y + Math.max(0.2, y), p.z);
    m.userData.v = [(Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 2];
    m.userData.t = 0.9; K.ctx.scene.add(m); st.drops.push(m);
  }
}
function onEv(e, st, K) {
  if (!Array.isArray(e)) return;
  const it = e[1] >= 0 ? ITEMS[e[1]] : null;
  if (e[0] === 'placed') {   // landing thud: every item type sounds its own
    const b = st.G.bodies[st.G.bodies.length - 1], i2 = b && b.item >= 0 ? ITEMS[b.item] : null;
    if (i2) snd(K, i2.snd[0], i2.snd[1], i2.snd[2], i2.snd[3] * 0.7, i2.snd[4]);
    st.shake = Math.max(st.shake, 0.08);
    if (st.G.bad === 0) st.clap = 1.0;   // smooth so far: she claps
  } else if (e[0] === 'fell') {
    if (it) { snd(K, it.snd[0] * 1.5, it.snd[1], it.snd[2] + 0.1, it.snd[3] * 1.2, it.snd[4]); snd(K, 95, 40, 0.22, 0.16, 'square', 0.02); }
    st.shake = 0.3; st.coHead = 1.4;   // she clutches her head
    shards(st, K, e[3], e[4]);
    K.toast('Hỏng ' + e[2] + '/3!', 'Spoiled ' + e[2] + '/3!', '#ff9d5c');
  } else if (e[0] === 'rescue') {
    K.toast('Cô đồng nát: Đổ hết ra đường rồi! Nhặt lên, xếp lại nào!', 'All spilled! Pick it up and stack again!', '#ff7a5c');
    snd(K, 300, 70, 0.5, 0.2, 'sawtooth'); st.coHead = 2.2;
  } else if (e[0] === 'respawn') snd(K, 200, 320, 0.2, 0.08, 'triangle');
  else if (e[0] === 'win') {
    st.endT = 0.001; bell(K);
    let top = BED_Y + 1.0;   // pile height for the bungee straps of the ending
    for (const b of st.G.bodies) top = Math.max(top, b.y + 0.5);
    st.pileTop = top;
    snd(K, 523, 523, 0.14, 0.12, 'triangle'); snd(K, 659, 659, 0.14, 0.12, 'triangle', 0.15); snd(K, 784, 784, 0.3, 0.14, 'triangle', 0.3);
    K.cue('XẾP XONG!', 'ALL LOADED!', '#7dff9a', 1.6, 1.4);
    const be = (K.realPerson && K.realPerson(0xffb84d, 'Béo')) || null;   // he wanders into the path
    if (be) { st.add(be, 5.2, -2.2, 0); st.beo = be; }   // watches from the back row
  }
}

// ---------------------------------------------------------------- per-frame visual sync
function mkChair(K) {   // little red plastic chair for the ending
  const T = K.THREE, g = new T.Group(), m = sm(K, 0xd05050), B = vg(K).box;
  const seat = new T.Mesh(B, m); seat.scale.set(0.36, 0.06, 0.36); seat.position.y = 0.45;
  const back = new T.Mesh(B, m); back.scale.set(0.36, 0.42, 0.05); back.position.set(0, 0.68, -0.17);
  g.add(seat, back);
  for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
    const lg = new T.Mesh(B, m); lg.scale.set(0.045, 0.45, 0.045); lg.position.set(lx, 0.225, lz); g.add(lg);
  }
  return g;
}
// ---------------------------------------------------------------- dbg: collision outlines
// st.dbg = true draws every body's convex parts as bright lines — proof shots that the
// visuals match the collision shapes exactly (no gaps, no overlaps). Cached per item.
const GO = new Map();
function dbgOn(K, i) {
  let geos = GO.get(i);
  if (!geos) {
    geos = ITEMS[i].parts.map((vs) => {
      const pts = vs.map(([x, y]) => new K.THREE.Vector3(x, y, 0.03));
      pts.push(pts[0].clone());
      return new K.THREE.BufferGeometry().setFromPoints(pts);
    });
    GO.set(i, geos);
  }
  if (!VG.dbgM) VG.dbgM = new K.THREE.LineBasicMaterial({ color: 0x00ff44, depthTest: false });
  return geos;
}
function syncDbg(st, K) {
  for (const [, m] of st.imOf) {
    for (let j = m.children.length - 1; j >= 0; j--) if (m.children[j].userData.dbg) m.remove(m.children[j]);
    if (!st.dbg) continue;
    for (const geo of dbgOn(K, m.userData.it)) {
      const l = new K.THREE.Line(geo, VG.dbgM); l.userData.dbg = true; l.renderOrder = 9; m.add(l);
    }
  }
}
function pose(st, K, h) {
  const G = st.G;
  syncBodies(st, K); syncHeld(st, K); syncCrane(st); syncPreview(st, K); syncDbg(st, K);
  for (let i = st.drops.length - 1; i >= 0; i--) {   // debris chips from a fall (visual only)
    const m = st.drops[i], v = m.userData && m.userData.v; if (!v) continue;
    m.userData.t -= h; v[1] -= 9.8 * h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    m.rotation.x += h * 6; m.rotation.y += h * 5;
    if (m.userData.t <= 0 || m.position.y < st.y) { K.ctx.scene.remove(m); st.drops.splice(i, 1); }
  }
  st.cartG.rotation.z = G.tilt + (st.endT > 0 ? 0 : 0);   // ≤3° tilt toward the heavy side
  // close camera: the 3.2 m cart bed fills ~55% of a 900 px frame at fov 62° (visible
  // width 2·dist·tan31°·1.607 ≈ 5.8 m ⇒ dist ≈ 3.0). It stays close and only RISES as
  // the pile grows; the jib leaving the top of the frame is deliberate.
  let top = BED_Y + 0.9;
  for (const b of G.bodies) for (const ab of b.ab) top = Math.max(top, ab.y1);
  if (G.held >= 0 && G.phase !== 'won') top = Math.max(top, G.hangY + footPrint(ITEMS[G.held], G.hookRot).top);
  const rise = Math.max(0, top - 1);
  const dist = 3.55 + rise * 0.06, cy = st.y + 1.8 + rise * 0.5;   // wide enough for wheels + red line
  const tp = st.at(0.1, dist), tl = st.at(0.1, 0.35);
  const k = Math.min(1, h * 2.2);
  st.cam.p[0] += (tp.x - st.cam.p[0]) * k; st.cam.p[1] += (cy - st.cam.p[1]) * k; st.cam.p[2] += (tp.z - st.cam.p[2]) * k;
  const ly = st.y + 1.05 + rise * 0.45;
  st.cam.l[0] += (tl.x - st.cam.l[0]) * k; st.cam.l[1] += (ly - st.cam.l[1]) * k; st.cam.l[2] += (tl.z - st.cam.l[2]) * k;
  st.shake = Math.max(0, st.shake - h * 1.6);
  if (st.shake > 0) st.cam.p[1] += (Math.random() - 0.5) * st.shake * 0.3;
  // Cô: claps when it is going smoothly, clutches her head after a spill
  if (st.co) {
    if (st.coHead > 0) { st.co.position.y = st.y - 0.1 + Math.sin(st.time * 18) * 0.015; st.co.rotation.z = Math.sin(st.time * 16) * 0.05; }
    else if (st.clap > 0) { st.co.position.y = st.y + Math.abs(Math.sin(st.time * 13)) * 0.16; st.co.rotation.z = 0; }
    else { st.co.position.y = st.y; st.co.rotation.z = 0; }
  }
  for (const nb of st.nbr) {   // neighbours carrying stuff out, strolling along the street
    if (st.endT > 0) break;
    const nu = nb.u0 + Math.sin(st.time * 0.35 + nb.ph) * 1.6, p = st.at(nu, nb.c0);
    nb.g.position.set(p.x, st.y, p.z);
  }
  st.kids.forEach((kd, i) => { kd.g.position.y = st.y + Math.abs(Math.sin(st.time * 2.4 + i * 1.7)) * 0.06; });
}
// ---------------------------------------------------------------- 5 s ending: sealed pile,
// bungee straps snap on, cô đồng nát hops and raises one arm beside it
function mkCord(st, K) {
  const T = K.THREE, V = vg(K), top = st.pileTop || BED_Y + 2.0, hh = top - BED_Y + 0.14;
  const g = new T.Group(), m = sm(K, 0x4a3a22);   // tarred rope, not a black cage
  for (const su of [-0.85, 0.85]) {
    const s2 = new T.Mesh(V.box, m); s2.scale.set(0.05, hh, 0.95); s2.position.set(su, BED_Y - 0.05 + hh / 2, 0); g.add(s2);
  }
  for (const fy of [0.45, 0.8]) {   // two wraps, not one slab
    const front = new T.Mesh(V.box, m); front.scale.set(3.06, 0.05, 0.05); front.position.set(0, BED_Y + hh * fy, 0.55); g.add(front);
  }
  const knot = new T.Mesh(V.box, m); knot.scale.set(0.12, 0.12, 0.12); knot.position.set(0.85, BED_Y + hh - 0.02, 0.42); g.add(knot);
  st.cartG.add(g);
  return g;
}
function endScene(st, K, h) {
  if (st.over) return;
  st.endT += h;   // the 5 s clock: without this the ending never advances
  const t = st.endT;
  // the cart stays put: pile sealed under bungee straps, she hops and raises one arm
  if (!st.cordG && t > 0.5) st.cordG = mkCord(st, K);
  const f = Math.min(1, t / 0.8), coU = -1.7 - 0.5 * f, coC = -2.5 + 3.5 * f;   // front-LEFT, clear of the cart panel
  if (st.co) {
    const cp = st.at(coU, coC);
    st.co.position.set(cp.x, st.y + Math.abs(Math.sin(t * 8)) * 0.14, cp.z);   // happy hop
    st.co.rotation.z = Math.sin(t * 8) * 0.04;
  }
  if (st.coArm) st.coArm.rotation.z = -0.12 + 2.7 * Math.min(1, Math.max(0, (t - 0.6) / 0.6));
  // camera eases back a little so pile + straps + her arm all sit in frame
  const tp = st.at(-0.3, 4.1), tl = st.at(-0.3, 0.35);
  const k = Math.min(1, h * 2);
  st.cam.p[0] += (tp.x - st.cam.p[0]) * k; st.cam.p[1] += (st.y + 2.2 - st.cam.p[1]) * k; st.cam.p[2] += (tp.z - st.cam.p[2]) * k;
  st.cam.l[0] += (tl.x - st.cam.l[0]) * k; st.cam.l[1] += (st.y + 1.5 - st.cam.l[1]) * k; st.cam.l[2] += (tl.z - st.cam.l[2]) * k;
  if (t >= 5) { st.over = true; if (st.off) st.off(); st.off = () => {}; K.succeed(); }
}

// ---------------------------------------------------------------- story.js hooks
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  if (st.endT > 0) { endScene(st, K, h); return; }
  xepdoStep(st.G, h);
  for (const e of st.G.ev.splice(0)) onEv(e, st, K);
  st.clap = Math.max(0, st.clap - h); st.coHead = Math.max(0, st.coHead - h);
  place(st, K);
  pose(st, K, h);
}
export function hud(st, def, en) {
  const G = (st && st.G) || { bodies: [] }, n = G.bodies.length;
  return { prog: en ? 'Loaded ' + n + '/16 boxes' : 'Đã xếp ' + n + '/16 thùng', bar: n / N_ITEMS };
}
export function end(st, def, K) {
  st.over = true;
  if (st.off) st.off();
  st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.xepdo) K.ctx.freeCam = null;
  for (const m of (st.mine || []).concat(st.drops || [])) if (m && m.parent) m.parent.remove(m);
  const ps = K.ctx.player && K.ctx.player.state;
  if (st.back && ps && !ps.dead && st.stand && Math.hypot(ps.x - st.stand.x, ps.z - st.stand.z) < 3) {
    try { K.ctx.player.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ }
  }
  st.mine = []; st.drops = []; st.imOf = new Map();
  st.heldM = st.ghostG = st.pvG = st.co = st.beo = st.chairM = null;
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troXepDo = { init, tick, hud, key: () => false, end };
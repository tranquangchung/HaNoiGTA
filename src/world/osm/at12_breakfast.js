// at12_breakfast.js — AT12 (WAVE 25): morning breakfast street life on
// Phố Hàng Gà + Phố Hàng Bông (Old Quarter). Three pooled decor kinds:
//   gan_vendor      : shoulder-pole vendor (gánh) — nón lá, two hanging loads
//                     (xôi basket + tray stack); the WAVE 25 headline prop
//   banh_cuon_stall : low table, 3-tier bamboo steamer stack, pot, 2 plastic
//                     stools (customer side +x), ground tray stack, menu board
//                     with red band (generic sign, no invented glyphs/prices)
//   xoi_cart        : hand-pushed xôi / bánh mì cart — steel body, display
//                     case, bamboo xôi steamer, 2 wheels, canopy tarp, handle
// Conventions copied from hf04 (hf04_life.js + hf04_props.js): ground origin
// y=0, +z along the street, front faces +x (hf04Wire/hf04Life flip yaw for
// side<0), flat baked vertex colours (decorMat), merged per kind, deterministic
// placement (mulberry32 on street name + slot). Runtime-only (no baked tiles).
// Real shop names are NOT used: egress is blocked in this environment so the
// real Hang Ga / Hang Bong vendor names could not be verified (WAVE 25 rule:
// never guess — generic food names, reported in AT12/done.txt).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { streetNames, streetLines, profileAt } from './profiles.js';

const ENAMEL = 0xe8e4d8, ALU = 0xb8bcc0, METAL = 0x8a8f94, WOOD = 0x6b4a2f;
const FRAME = 0x333333, DARK = 0x262626, SKIN = 0xc99a6b, STRAW = 0xd8c08a;
const BAMBOO = 0xb98d4f, BAMBOO_D = 0x8a6538, RED = 0xc0392b, TARP = 0x3a6ea5;
const BLUE = 0x2f6ea5, GREEN = 0x27865a, WHITE = 0xece7da, TROUSER = 0x3a4048;

export function buildAt12(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const I = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so the decor material shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const wheelZ = (r, x, y, z) => t(new THREE.CylinderGeometry(r, r, 0.05, 8).rotateX(Math.PI / 2).translate(x, y, z), DARK);

  // --- gan_vendor: shoulder-pole breakfast vendor, ~1.6 m tall, pole span 2.3 m --
  const gan_vendor = m([
    t(B(0.13, 0.72, 0.12, 0, 0.36, -0.10), TROUSER),            // legs
    t(B(0.13, 0.72, 0.12, 0, 0.36, 0.10), TROUSER),
    t(B(0.20, 0.58, 0.42, 0, 1.01, 0), ENAMEL),                 // shirt torso
    t(I(0.105, 0.02, 1.42, 0), SKIN),                           // head
    t(C(0.02, 0.28, 0.11, 9, 0.02, 1.54, 0), STRAW),            // nón lá
    t(B(0.05, 0.05, 2.30, 0, 1.32, 0), WOOD),                   // shoulder pole
    t(B(0.02, 0.30, 0.02, 0, 1.15, -0.95), DARK),               // hang cords
    t(B(0.02, 0.30, 0.02, 0, 1.15, 0.95), DARK),
    t(C(0.26, 0.23, 0.20, 10, 0, 0.88, -0.95), BAMBOO),         // xôi basket
    t(C(0.10, 0.27, 0.05, 10, 0, 1.005, -0.95), BAMBOO_D),      // basket lid
    t(B(0.42, 0.10, 0.30, 0, 0.92, 0.95), ALU),                 // tray stack
    t(B(0.44, 0.03, 0.32, 0, 0.985, 0.95), WHITE),              // cloth cover
  ]);

  // --- banh_cuon_stall: steamer stack table + stools + menu board ---------------
  const banh_cuon_stall = m([
    t(B(0.66, 0.05, 1.00, 0, 0.645, 0), WOOD),                  // table top
    t(B(0.05, 0.62, 0.05, -0.27, 0.31, -0.44), FRAME),          // 4 legs
    t(B(0.05, 0.62, 0.05, 0.27, 0.31, -0.44), FRAME),
    t(B(0.05, 0.62, 0.05, -0.27, 0.31, 0.44), FRAME),
    t(B(0.05, 0.62, 0.05, 0.27, 0.31, 0.44), FRAME),
    t(C(0.20, 0.20, 0.09, 10, 0, 0.715, -0.18), BAMBOO),        // steamer tiers x3
    t(C(0.20, 0.20, 0.09, 10, 0, 0.805, -0.18), BAMBOO),
    t(C(0.20, 0.20, 0.09, 10, 0, 0.895, -0.18), BAMBOO),
    t(C(0.06, 0.21, 0.05, 10, 0, 0.965, -0.18), BAMBOO_D),      // woven lid
    t(I(0.03, 0, 1.005, -0.18), WOOD),                          // lid knob
    t(C(0.13, 0.13, 0.16, 9, 0.14, 0.75, 0.30), ALU),           // boiling pot
    t(C(0.15, 0.17, 0.32, 6, 0.66, 0.16, -0.32), BLUE),         // stools (front +x)
    t(C(0.15, 0.17, 0.32, 6, 0.66, 0.16, 0.28), GREEN),
    t(B(0.40, 0.14, 0.30, -0.50, 0.07, 0.28), ALU),             // ground tray stack
    t(B(0.05, 1.55, 0.05, -0.32, 0.78, 0.70), FRAME),           // sign post
    t(B(0.05, 0.80, 0.46, -0.32, 1.32, 0.70), WHITE),           // menu board
    t(B(0.06, 0.17, 0.48, -0.32, 1.62, 0.70), RED),             // red header band
    t(B(0.06, 0.045, 0.34, -0.32, 1.40, 0.70), DARK),           // menu lines (abstract)
    t(B(0.06, 0.045, 0.34, -0.32, 1.26, 0.70), DARK),
  ]);

  // --- xoi_cart: xôi / bánh mì hand cart, ~1.9 m tall, pushed along +x ---------
  const xoi_cart = m([
    wheelZ(0.30, 0, 0.30, -0.56), wheelZ(0.30, 0, 0.30, 0.56),  // wheels (axle z)
    t(B(1.40, 0.10, 0.78, 0, 0.42, 0), METAL),                  // chassis
    t(B(1.16, 0.44, 0.62, 0, 0.74, 0), ALU),                    // display case
    t(B(0.04, 0.44, 0.04, -0.56, 0.74, -0.29), FRAME),          // case corner posts
    t(B(0.04, 0.44, 0.04, 0.56, 0.74, -0.29), FRAME),
    t(B(0.04, 0.44, 0.04, -0.56, 0.74, 0.29), FRAME),
    t(B(0.04, 0.44, 0.04, 0.56, 0.74, 0.29), FRAME),
    t(C(0.24, 0.24, 0.17, 10, -0.30, 1.045, 0), BAMBOO),        // xôi steamer
    t(C(0.07, 0.25, 0.05, 10, -0.30, 1.155, 0), BAMBOO_D),      // steamer lid
    t(B(0.40, 0.09, 0.32, 0.32, 1.005, 0), ALU),                // tray stack
    t(B(0.04, 0.82, 0.04, -0.62, 1.46, -0.32), FRAME),          // canopy poles x4
    t(B(0.04, 0.82, 0.04, 0.62, 1.46, -0.32), FRAME),
    t(B(0.04, 0.82, 0.04, -0.62, 1.46, 0.32), FRAME),
    t(B(0.04, 0.82, 0.04, 0.62, 1.46, 0.32), FRAME),
    t(B(1.44, 0.04, 0.92, 0, 1.89, 0), TARP),                   // canopy tarp
    t(B(0.03, 0.15, 0.92, 0.72, 1.80, 0), TARP),                // front valance
    t(B(0.04, 0.36, 0.04, -0.66, 0.64, -0.24), FRAME),          // handle posts
    t(B(0.04, 0.36, 0.04, -0.66, 0.64, 0.24), FRAME),
    t(B(0.46, 0.045, 0.045, -0.90, 0.80, -0.24), WOOD),         // handle arms
    t(B(0.46, 0.045, 0.045, -0.90, 0.80, 0.24), WOOD),
    t(B(0.045, 0.045, 0.53, -1.12, 0.80, 0), WOOD),             // handle crossbar
  ]);

  return { gan_vendor, banh_cuon_stall, xoi_cart };
}

// ---------------------------------------------------------------- placement --
const TILE = 500, STEP = 15; // identical to hf04_life.js chordsOf
const RAD_AT12 = { gan_vendor: 1.35, banh_cuon_stall: 1.15, xoi_cart: 1.35 };
const KIND_PLAN = ['banh_cuon_stall', 'gan_vendor', 'xoi_cart', 'gan_vendor']; // per slot cycle
const SLOT_EVERY = 5;  // one prop per 5 chords = 75 m along the street
const PAIR_MIN2 = 16;  // 4 m minimum between two AT12 items

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function strSeed(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// identical math to hf04_life.js chordsOf (STEP=15, narrow = roadWidth < 6.6)
function chordsOf(w) {
  const cum = [0];
  let L = 0;
  for (let i = 1; i < w.length; i++) { L += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); cum.push(L); }
  if (L < 2) return [];
  const at = (s) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = w[i - 1], b = w[i], l = cum[i] - cum[i - 1] || 1, u = (s - cum[i - 1]) / l;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const n = Math.max(1, Math.ceil(L / STEP));
  const out = [];
  for (let k = 0; k < n; k++) {
    const A = at((k * L) / n), Bp = at(((k + 1) * L) / n), len = L / n;
    const mx = (A[0] + Bp[0]) / 2, mz = (A[1] + Bp[1]) / 2;
    const rw = (profileAt(mx, mz) || {}).roadWidth || 7;
    out.push({ a: A, b: Bp, dx: (Bp[0] - A[0]) / len, dz: (Bp[1] - A[1]) / len, len, halfW: rw / 2, narrow: rw < 6.6, mx, mz });
  }
  return out;
}

// Deterministic slots on the two task streets only (whole polylines >= 100 m;
// short intersection fragments skipped). Chord midpoints >= 2 chords (~30 m)
// from either line end keep props off junction corners.
export function at12Gen(sj) { // exported for the offline dry-run (chk); wiring uses it via at12Wire
  const cellOf = new Map();
  const stalls = [];
  const stats = { streets: 0, frags: 0, chords: 0, slots: 0, added: 0, rejBand: 0, rejPair: 0, rejEnd: 0, tiles: 0 };
  const names = streetNames();
  for (let ni = 0; ni < names.length; ni++) {
    const nm = names[ni];
    if (!(nm.includes('Hàng Gà') || nm.includes('Hàng Bông'))) continue;
    for (const w of streetLines(ni) || []) {
      if (!w || w.length < 2) continue;
      let L = 0;
      for (let i = 1; i < w.length; i++) L += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]);
      if (L < 100) { stats.frags++; continue; }
      const cs = chordsOf(w);
      if (!cs.length) continue;
      stats.streets++;
      stats.chords += cs.length;
      let slot = 0;
      for (let k = 0; k < cs.length; k++) {
        if (k % SLOT_EVERY !== 2) continue;
        if (k < 2 || k >= cs.length - 2) { stats.rejEnd++; continue; }
        const c = cs[k];
        const side = slot % 2 === 0 ? 1 : -1;
        const kind = KIND_PLAN[slot % KIND_PLAN.length];
        slot++;
        stats.slots++;
        const pr = profileAt(c.mx, c.mz) || {};
        const sw = pr.sidewalk == null ? 2 : pr.sidewalk;
        const r = RAD_AT12[kind];
        // wide street: hf04 band [0.3, sw+0.3-r]; when the sidewalk is too thin
        // (OQ Hàng Bông: sw 0.8) fall back to hugging the kerb — vendors really
        // do sit at the road edge there. narrow street: hf04 inward band.
        const hiW = sw + 0.3 - r;
        const band = c.narrow ? [0.25, Math.min(0.9, c.halfW - r - 0.2)]
          : (hiW >= 0.3 ? [0.3, hiW] : [0.12, 0.3]); // thin OQ sidewalk -> kerb-hug
        if (band[1] < band[0]) { stats.rejBand++; continue; }
        const off = band[0] + (band[1] - band[0]) * 0.5;
        const nx = -c.dz * side, nz = c.dx * side;
        // Candidate spots: first = band midpoint; the rest slide along the
        // street and shift laterally inside the band so the wire can dodge
        // baked/HF04 items instead of dropping the stall — a real vendor
        // nudges the gánh a few steps along the kerb when blocked.
        const lats = [off];
        if (band[1] - band[0] > 0.5) lats.push(band[0] + 0.12, band[1] - 0.12);
        const cands = [];
        for (const sl of [0, 2.5, -2.5, 5, -5, 8, -8, 12, -12, 16, -16, 22, -22]) {
          for (const la of lats) {
            const lat = c.narrow ? c.halfW - la : c.halfW + la;
            cands.push({ x: c.mx + nx * lat + c.dx * sl, z: c.mz + nz * lat + c.dz * sl });
          }
        }
        const x0 = cands[0].x, z0 = cands[0].z;
        let rej = false;
        for (const s of stalls) { const dx = s.x - x0, dz = s.z - z0; if (dx * dx + dz * dz < PAIR_MIN2) { rej = true; break; } }
        if (rej) { stats.rejPair++; continue; }
        const yaw = Math.atan2(c.dx, c.dz) + (side < 0 ? Math.PI : 0); // front (+x) faces the road
        stalls.push({
          kind, nm, x: x0, z: z0, y: c.narrow ? 0.03 : 0.15, yaw,
          scale: 0.92 + mulberry32(strSeed(nm) + slot * 7717)() * 0.18,
          cands, dead: false, placed: false,
        });
        const key = Math.floor(x0 / TILE) + ',' + Math.floor(z0 / TILE);
        let cell = cellOf.get(key);
        if (!cell) cellOf.set(key, (cell = {}));
        const arr = cell[kind] || (cell[kind] = []);
        arr.push([x0, c.narrow ? 0.03 : 0.15, z0, yaw, stalls[stalls.length - 1].scale, null]);
        stats.added++;
      }
    }
  }
  stats.tiles = cellOf.size;
  return { cellFor: (key) => cellOf.get(key) || null, stalls, stats };
}

// ------------------------------------------------- proximity label (EN + VI) --
// Generic food descriptions only — no real shop names (unverifiable here), no
// invented prices, no invented history claims. WAVE 25 rule.
const LAB_R2 = 625; // 25 m
const LINES = {
  banh_cuon_stall: [
    'BÁNH CUỐN GÁNH — bánh cuốn hấp tại chỗ, nhân thịt heo và hành phi, chấm nước mắm; món ăn sáng kinh điển của Hà Nội.',
    'Steamed rice rolls with pork and fried shallots, dipped in fish sauce — a classic Hanoi breakfast from a pavement stall.',
  ],
  gan_vendor: [
    'GÁNH ĐỒ ĂN SÁNG — người bán gánh xôi, bánh cuốn và bánh mì ngược ngang phố cổ mỗi sớm mai.',
    'A shoulder-pole street vendor (gánh) — xôi, rice rolls and bánh mì carried across the Old Quarter at dawn.',
  ],
  xoi_cart: [
    'XE XÔI & BÁNH MÌ — xe đẩy buổi sáng: xôi trong lồng tre, bánh mì nóng; mua ngay bên lề phố.',
    'Morning xôi and bánh mì cart — sticky rice in bamboo steamers and warm baguettes, sold right by the kerb.',
  ],
};
let lab = null;
function ensureLabel() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (lab && lab.parentNode) return lab;
  lab = document.createElement('div');
  lab.id = 'at12-label';
  lab.style.cssText = 'position:absolute;left:50%;top:11%;transform:translateX(-50%);max-width:440px;padding:7px 12px;background:rgba(22,17,10,.84);color:#f2ead8;font:13px/1.5 system-ui,sans-serif;border:1px solid #6b4a32;border-radius:6px;display:none;pointer-events:none;z-index:40;text-align:center';
  document.body.appendChild(lab);
  return lab;
}
function at12Label(kit, cx, cz) {
  const stalls = kit.at12.stalls;
  if (!stalls.length) return;
  const el = ensureLabel();
  if (!el) return;
  let best = null, bd = LAB_R2;
  for (const s of stalls) {
    if (s.dead) continue;
    const dx = s.x - cx, dz = s.z - cz, d2 = dx * dx + dz * dz;
    if (d2 < bd) { bd = d2; best = s; }
  }
  if (!best) { if (el.style.display !== 'none') el.style.display = 'none'; return; }
  if (el.dataset.k !== best.kind) {
    const L = LINES[best.kind] || ['', ''];
    el.innerHTML = '<b style="color:#ffd9a0">' + L[0] + '</b><br><span style="opacity:.85">' + L[1] + '</span>';
    el.dataset.k = best.kind;
  }
  if (el.style.display !== 'block') el.style.display = 'block';
}

// --------------------------------------------------------------- wire-in -----
// Wire AT12 into a makeDecorKit AFTER hf04Wire (index.js calls at12Wire right
// after hf04Wire, so this wrap sees cells already merged with baked + HF04
// items and can collision-check against them). Runtime-only: no baked tiles,
// no new draw-call kinds beyond the 3 pooled meshes when the streets stream in.
export function at12Wire(kit, sj) {
  if (!kit || !sj || !Array.isArray(sj.names) || !Array.isArray(sj.roads)) return;
  kit.at12 = { stats: null, merged: 0, rejBaked: 0, rejSlide: 0, rejDetail: [], stalls: [] };
  const orig = kit.ensure;
  const done = new Set();
  let gen = null;
  let assign = null; // tile key -> [stall] (built once, from cands[0] tiles)
  kit.ensure = function (key) {
    return Promise.resolve(orig.call(kit, key)).then((cell) => {
      if (done.has(key)) return cell;
      done.add(key);
      if (!gen) {
        try {
          gen = at12Gen(sj);
          kit.at12.stats = gen.stats;
          kit.at12.stalls = gen.stalls;
        } catch (e) {
          gen = { cellFor: () => null };
          kit.at12.stats = { error: String((e && e.message) || e) };
          console.warn('at12 gen failed', e);
        }
      }
      if (!gen.stalls || !gen.stalls.length) return cell;
      if (!assign) {
        assign = new Map();
        for (const s of gen.stalls) {
          const tk = Math.floor(s.cands[0].x / TILE) + ',' + Math.floor(s.cands[0].z / TILE);
          let a = assign.get(tk);
          if (!a) assign.set(tk, (a = []));
          a.push(s);
        }
      }
      const list = assign.get(key) || [];
      if (!list.length) return cell;
      const flat = [];
      if (cell) for (const k in cell) for (const it of cell[k] || []) flat.push(it);
      const kept = {};
      let placed = 0, dropped = 0;
      for (const s of list) {
        let pick = null;
        // Two clearance passes: prefer 1.2 m around the prop; if every spot on
        // the kerb is crowded, accept 0.5 m (kerb-side vendors really do squeeze
        // in next to parked carts — only slight touching, never interpenetration
        // of the table/steamer body itself).
        for (const pad of [1.2, 0.5]) {
          const rr = (RAD_AT12[s.kind] + pad) * (RAD_AT12[s.kind] + pad);
          for (const cd of s.cands) { // first free candidate: slide along + shift in band
            let ok = true;
            for (const b of flat) {
              const dx = cd.x - b[0], dz = cd.z - b[2];
              if (dx * dx + dz * dz < rr) { ok = false; break; }
            }
            if (ok) { // keep PAIR_MIN spacing against already-placed stalls
              for (const o of gen.stalls) {
                if (o === s || o.dead || !o.placed) continue;
                const dx = o.x - cd.x, dz = o.z - cd.z;
                if (dx * dx + dz * dz < PAIR_MIN2) { ok = false; break; }
              }
            }
            if (ok) { pick = cd; break; }
          }
          if (pick) break;
        }
        if (!pick) {
          s.dead = true; kit.at12.rejSlide++; dropped++;
          if (kit.at12.rejDetail.length < 8) { // diagnostics: nearest flat item
            let nd = 1e9, nx = 0, nz = 0;
            for (const b of flat) {
              const dx = s.cands[0].x - b[0], dz = s.cands[0].z - b[2];
              const d2 = dx * dx + dz * dz;
              if (d2 < nd) { nd = d2; nx = dx; nz = dz; }
            }
            kit.at12.rejDetail.push({ kind: s.kind, nm: s.nm, x: +s.cands[0].x.toFixed(1), z: +s.cands[0].z.toFixed(1), nearD: +Math.sqrt(nd).toFixed(2), nearDx: +nx.toFixed(2), nearDz: +nz.toFixed(2) });
          }
          continue;
        }
        s.x = pick.x; s.z = pick.z; s.placed = true;
        (kept[s.kind] || (kept[s.kind] = [])).push([s.x, s.y, s.z, s.yaw, s.scale, null]);
        placed++;
      }
      kit.at12.rejBaked += dropped;
      const extra = placed ? kept : null;
      if (!extra) return cell;
      const merged = Object.assign({}, cell || {});
      for (const k in extra) if (extra[k] && extra[k].length) merged[k] = (merged[k] || []).concat(extra[k]);
      kit.at12.merged++;
      kit.cache.set(key, merged);
      return merged;
    });
  };
  const origSync = kit.poolSync;
  kit.poolSync = function (cx, cz) { // property-called by index.js stream tick
    origSync.call(kit, cx, cz);
    try { at12Label(kit, cx, cz); } catch (e) { /* never break the stream tick */ }
  };
  if (typeof window !== 'undefined') window.__at12 = kit.at12; // gate hook
}
// hf04_life.js — HF04 (WAVE 15): pavement life per zone, runtime-only.
// Old quarter (districtAt 'oq') + alleys (narrow chords, rw < 6.6): plastic-stool
// tea stalls, parked bike rows, pho carts on the sidewalk band. Around the Lăng
// Chủ tịch Hồ Chí Minh mark (-1850.5,-880.5): clean and empty inside R=200 m —
// instead white fence runs + guard bollards on the lane side facing the square
// (band R..RF). Placement mirrors decor.js placeItems exactly (same chord math,
// same lateral offsets, same ground y) so props sit in the same sidewalk band.
// Rejections: water rings (streets.json water[] decode C: first pair absolute
// half-m, rest cumulative deltas, /2), baked same-tile items (hf04Wire checks the
// resolved cell), other HF04 items (global 25 m hash), street junctions (chord
// segment hash; own-street chords exempt). Deterministic: all randomness from
// mulberry32 seeded on (street name, way idx, chord idx). No THREE import here
// (offline-censusable); geometry lives in hf04_props.js, hooked via decor.js.
import { streetNames, streetLines, districtAt, profileAt } from './profiles.js';

const TILE = 500, STEP = 15;
const LANG = { x: -1850.5, z: -880.5, R: 200, RF: 245 }; // Lăng mark; life-free / fence band
const RAD = { tea_stall: 0.95, bike_row: 1.05, pho_cart: 1.05, lang_fence: 0.4, guard_post: 0.3 };
const BAKED_R = 0.95; // generous baked-decor footprint for the same-tile check
const CLEAR = 0.35;   // extra gap between two HF04 items
const CJ = 0.4;       // extra gap to a crossing street's carriageway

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

// water[] decode C (verified vs 13 lake marks): [flag, [x0,z0,dx,dz,...]] in half-m
function decodeRings(sj) {
  const out = [];
  for (const e of sj.water || []) {
    const c = e && e[1];
    if (!c || c.length < 4) continue;
    const pts = [];
    let x = c[0] / 2, z = c[1] / 2;
    pts.push([x, z]);
    for (let q = 2; q + 1 < c.length; q += 2) { x += c[q] / 2; z += c[q + 1] / 2; pts.push([x, z]); }
    if (pts.length < 4) continue;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    out.push({ pts, x0, z0, x1, z1 });
  }
  return out;
}
function ringDist(r, x, z) { // min point-to-polyline distance (m)
  let d = 1e9;
  const p = r.pts;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ax = p[j][0], az = p[j][1], bx = p[i][0], bz = p[i][1];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
    let u = ((x - ax) * dx + (z - az) * dz) / l2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const q = Math.hypot(x - (ax + dx * u), z - (az + dz * u));
    if (q < d) d = q;
  }
  return d;
}
// identical math to decor.js chordsOf (STEP=15, narrow = roadWidth < 6.6)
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

export function hf04Gen(sj) {
  const rings = decodeRings(sj);
  const junc = new Map(); // "cx,cz" -> [{ax,az,bx,bz,halfW,name}]
  const spots = new Map(); // "cx,cz" -> [{x,z,r}]  accepted HF04 items
  const cellOf = new Map(); // "i,j" -> {kind: [[x,y,z,yaw,scale,null],...]}
  const stats = { chords: 0, lifeChords: 0, bandChords: 0, cand: 0, added: 0, rejWater: 0, rejJunc: 0, rejPair: 0, rejLang: 0, tiles: 0 };
  const gk = (x, z) => Math.floor(x / 25) + ',' + Math.floor(z / 25);
  function hashAdd(map, x, z, r, v) {
    const k0 = Math.floor((x - r) / 25), k1 = Math.floor((x + r) / 25);
    const j0 = Math.floor((z - r) / 25), j1 = Math.floor((z + r) / 25);
    for (let i = k0; i <= k1; i++) for (let j = j0; j <= j1; j++) {
      const key = i + ',' + j;
      let a = map.get(key);
      if (!a) map.set(key, (a = []));
      a.push(v);
    }
  }
  function hashNear(map, x, z, r) {
    const i = Math.floor(x / 25), j = Math.floor(z / 25), out = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) {
      const arr = map.get(a + ',' + b);
      if (arr) out.push(...arr);
    }
    return out;
  }
  function segDist(s, x, z) {
    const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1;
    let u = ((x - s.ax) * dx + (z - s.az) * dz) / l2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    return Math.hypot(x - (s.ax + dx * u), z - (s.az + dz * u));
  }

  // pass 1 — ways + junction hash over EVERY named chord (crossing streets can
  // be any width; an item must stay clear of all of them but its own street)
  const ways = [];
  const names = streetNames();
  for (let ni = 0; ni < names.length; ni++) {
    const nm = names[ni];
    for (const w of streetLines(ni) || []) {
      if (!w || w.length < 2) continue;
      const cs = chordsOf(w);
      if (!cs.length) continue;
      ways.push({ ni, nm, cs });
      for (const c of cs) {
        stats.chords++;
        hashAdd(junc, (c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2, c.len / 2 + c.halfW, {
          ax: c.a[0], az: c.a[1], bx: c.b[0], bz: c.b[1], halfW: c.halfW, name: nm,
        });
      }
    }
  }

  // pass 2 — zones, draws, rejection
  function tryItem(way, c, kind, t, side, off, yaw) {
    const r = RAD[kind];
    const nx = -c.dz * side, nz = c.dx * side;
    const lat = c.narrow ? c.halfW - off : c.halfW + off;
    const x = c.a[0] + c.dx * t * c.len + nx * lat;
    const z = c.a[1] + c.dz * t * c.len + nz * lat;
    for (const rg of rings) {
      if (x < rg.x0 - r - 2 || x > rg.x1 + r + 2 || z < rg.z0 - r - 2 || z > rg.z1 + r + 2) continue;
      if (ringDist(rg, x, z) < r + 1.5) { stats.rejWater++; return false; }
    }
    for (const s of hashNear(junc, x, z, r + CJ)) {
      if (s.name === way.nm) continue;
      if (segDist(s, x, z) < s.halfW + r + CJ) { stats.rejJunc++; return false; }
    }
    for (const it of hashNear(spots, x, z, r)) {
      const dx = it.x - x, dz = it.z - z;
      if (dx * dx + dz * dz < (it.r + r + CLEAR) * (it.r + r + CLEAR)) { stats.rejPair++; return false; }
    }
    hashAdd(spots, x, z, r, { x, z, r });
    const key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    let cell = cellOf.get(key);
    if (!cell) cellOf.set(key, (cell = {}));
    const arr = cell[kind] || (cell[kind] = []);
    arr.push([x, c.narrow ? 0.03 : 0.15, z, yaw, 0.92 + mulberry32(strSeed(way.nm) + arr.length * 7717)() * 0.18, null]);
    stats.added++;
    return true;
  }
  // sidewalk band for a kind: wide -> outward [0.3, sw+0.3-r]; narrow -> inward
  function bandFor(kind, c, sw) {
    const r = RAD[kind];
    return c.narrow ? [0.25, Math.min(0.9, c.halfW - r - 0.2)] : [0.3, sw + 0.3 - r];
  }

  for (const way of ways) {
    for (let k = 0; k < way.cs.length; k++) {
      const c = way.cs[k];
      const langD = Math.hypot(c.mx - LANG.x, c.mz - LANG.z);
      if (langD < LANG.RF) {
        if (langD < LANG.R) { stats.rejLang++; continue; } // clean and empty inside R
        // fence band: white runs + guard bollards on the square-facing side
        const rngF = mulberry32(strSeed(way.nm) ^ ((way.ni + 1) * 7919) ^ (k * 104729));
        const side = (-c.dz * (LANG.x - c.mx) + c.dx * (LANG.z - c.mz)) >= 0 ? 1 : -1;
        const pr = profileAt(c.mx, c.mz) || {};
        const sw = pr.sidewalk == null ? 2 : pr.sidewalk;
        stats.bandChords++;
        const nF = c.len >= 11 ? 2 : 1; // long chords get two runs -> continuous fence line
        const band = bandFor('lang_fence', c, sw);
        for (let fi = 0; fi < nF && band[1] >= band[0]; fi++) {
          const off = band[0] + rngF() * (band[1] - band[0]);
          const ft = nF === 2 ? (fi === 0 ? 0.3 : 0.7) : 0.5;
          tryItem(way, c, 'lang_fence', ft, side, off, Math.atan2(c.dx, c.dz));
        }
        if (rngF() < 0.65) {
          const band = bandFor('guard_post', c, sw);
          if (band[1] >= band[0]) {
            const off = band[0] + rngF() * (band[1] - band[0]);
            tryItem(way, c, 'guard_post', 0.25 + rngF() * 0.5, side, off, Math.atan2(c.dx, c.dz));
          }
        }
        continue;
      }
      const oq = districtAt(c.mx, c.mz) === 'oq';
      if (!oq && !c.narrow) continue;
      stats.lifeChords++;
      const pr = profileAt(c.mx, c.mz) || {};
      const st = pr.street || {};
      const sw = pr.sidewalk == null ? 2 : pr.sidewalk;
      const pStall = (st.vendors == null ? 0.1 : st.vendors) * 1.0;
      const pBikes = (st.parkedScooters == null ? 0.3 : st.parkedScooters) * 0.55;
      const pCart = (st.vendors == null ? 0.1 : st.vendors) * 0.55;
      const rng = mulberry32(strSeed(way.nm) ^ ((way.ni + 1) * 7919) ^ (k * 104729));
      const side = rng() < 0.5 ? 1 : -1;
      const t = 0.14 + rng() * 0.72;
      const yaw0 = Math.atan2(c.dx, c.dz);
      const yaw = yaw0 + (side < 0 ? Math.PI : 0); // front (+x) faces the road
      stats.cand++;
      if (rng() < pCart) {
        const band = bandFor('pho_cart', c, sw);
        if (band[1] >= band[0]) tryItem(way, c, 'pho_cart', t, side, band[0] + rng() * (band[1] - band[0]), yaw);
      }
      if (rng() < pStall) {
        const band = bandFor('tea_stall', c, sw);
        if (band[1] >= band[0]) tryItem(way, c, 'tea_stall', t, side, band[0] + rng() * (band[1] - band[0]), yaw);
      }
      if (rng() < pBikes) {
        const band = bandFor('bike_row', c, sw);
        if (band[1] >= band[0]) tryItem(way, c, 'bike_row', t, side, band[0] + rng() * (band[1] - band[0]), yaw0);
      }
    }
  }
  stats.tiles = cellOf.size;
  return { cellFor: (key) => cellOf.get(key) || null, stats, cells: cellOf };
}

// Wire HF04 into a makeDecorKit: every baked-tile cell that streams in gets the
// HF04 items for that tile merged in (cache.set, so poolSync/tile/defer all see
// them), after a same-tile check against the baked items. kit.hf04 = stats.
export function hf04Wire(kit, sj) {
  if (!kit || !sj || !Array.isArray(sj.names) || !Array.isArray(sj.roads)) return;
  let gen = null;
  kit.hf04 = { stats: null, rejBaked: 0, merged: 0 };
  const orig = kit.ensure;
  const done = new Set();
  kit.ensure = function (key) {
    return Promise.resolve(orig.call(kit, key)).then((cell) => {
      if (done.has(key)) return cell;
      done.add(key);
      if (!gen) { try { gen = hf04Gen(sj); kit.hf04.stats = gen.stats; } catch (e) { gen = { cellFor: () => null }; console.warn('hf04 gen failed', e); } }
      let extra = gen.cellFor(key);
      if (!extra) return cell;
      if (cell) { // same-tile baked-decor filter (generous footprint vs baked)
        const flat = [];
        for (const k in cell) for (const it of cell[k] || []) flat.push(it);
        if (flat.length) {
          const kept = {};
          let n = 0, dropped = 0;
          for (const k in extra) {
            const rr = (RAD[k] + BAKED_R) * (RAD[k] + BAKED_R);
            kept[k] = extra[k].filter((r0) => {
              for (const b of flat) {
                const dx = r0[0] - b[0], dz = r0[2] - b[2];
                if (dx * dx + dz * dz < rr) { dropped++; return false; }
              }
              return true;
            });
            n += kept[k].length;
          }
          kit.hf04.rejBaked += dropped;
          extra = n ? kept : null;
        }
      }
      if (!extra) return cell;
      const merged = Object.assign({}, cell || {});
      for (const k in extra) if (extra[k] && extra[k].length) merged[k] = (merged[k] || []).concat(extra[k]);
      kit.hf04.merged++;
      kit.cache.set(key, merged);
      return merged;
    });
  };
}
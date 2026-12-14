// scenery.js — lake and tree scenery: jade Hồ Gươm water, shore trees, Hồ Tây
// embankment, the Hồ Gươm promenade (lakeside.js) and profile-driven street
// tree rows. Landmark BUILDINGS live in landmarks.js / landmarks2.js.
// Placed from assets/osm data (absolute world coords, metres; origin = Hoan Kiem lake
// centre, x = east, z = south; same projection as tools/osm/build.mjs).
// osm/index.js hooks: buildScenery(), hideSceneryBuilding(b).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/00_const.js';
import { buildLakeside } from './lakeside.js';
import { lakeShores } from './lake_shores.js';
import { buildHF07Shores } from './hf07_shores.js'; // HF07: lake-shore furniture + leaning liễu/lộc vừng
import { buildGX17WestBank } from './gx17_west_bank.js'; // GX17: bờ tây hồ Gươm — kè đá hộc + cây tán lớn (+2 draw)
import { buildGX13Morning } from './gx13_morning.js'; // GX13: nhóm người tập TD buổi sáng, bờ bắc gần cầu Thê Húc (+1 draw)
import { buildGX12EastShore } from './gx12_east_shore.js'; // GX12: east-bank đá hộc kè + morning exercise figures (+2 draws)
import { px04ShoreFix } from './px04_shore_fix.js'; // PX04: suppress shore furniture in water / inside buildings
import { buildPS10WestLake } from './ps10_westlake.js'; // PS10: đê Thanh Niên causeway + Trần Quốc lotus/water edge
import { buildPX08Quangan } from './px08_quangan.js'; // PX08: Hồ Tây / Quảng An lakeside lamp rows (+2 draws)
import { buildRG08LakeCafe } from './rg08_lakecafe.js'; // RG08: Phố Yên Phụ lakeside cafe frontage, OSM-matched (+1 draw)
import { buildGP12TQK } from './gp12_tqk.js'; // GP12: corner Trần Quang Khải POI sign fascia, real OSM names (+1 draw)
import { buildRiverbank } from './riverbank.js';
import { buildRiverIsle } from './river_isle.js'; // N09: Red River bank + middle island
import { buildRF07EastBank } from './longbien/rf07.js'; // RF07: Long Bien east bridgehead ke (+1 draw)
import { buildTndBank } from './tnd_bank.js'; // GR06: P2 loi dao bo song TND (mo cau + diem nhin + den)
import { treeLines, districtAt, roadAt, normName } from './profiles.js';
import { onCarriageway } from './trunk_guard.js'; // TR01: trunk-on-carriageway guard

let T = null; // THREE, assigned in buildScenery

// ---------- palette ----------
const C = {
  stone: 0xa9a294, stoneDark: 0x7d776b, granite: 0xb9b4a8, ochre: 0xc9a25e, gateY: 0xb5924f,
  brickRed: 0x9e4a34, lacquer: 0x9e2b1f, lacquerDk: 0x6e1d14, wood: 0x6b4a2f, woodDk: 0x4a3320,
  tileGray: 0x5d6166, tileBrown: 0x8a5a3a, gold: 0xd9a441, cream: 0xd8cdb4, plaster: 0xcfc6b0,
  dark: 0x2a2f36, steel: 0x8a4a2e, steelDk: 0x3a3f45, roofGreen: 0x4a6b52,
  leafA: 0x6f9c4c, leafB: 0x5c8a42, leafC: 0x86aa58, willow: 0x93b85c,
  // Z05: phượng (flamboyant) blossoms RED May–Jun — the old 0xa98fc0 pale purple
  // read as a diseased/odd canopy on every accent tree of every 'sau' street
  flamboyant: 0xc25238,
  // MP09: lộc vừng (Lagerstroemia reginae, queen crape-myrtle) — crimson-pink
  // blossom, the classic old-quarter shore tree beside willows at Hồ Gươm
  locVung: 0xc05a6e,
  // R09 street-tree species tints: hoa sữa (dense yellow-green, cream blossom accent),
  // bằng lăng (crape-myrtle). B02: canopies default to green and the purple is
  // desaturated + accent-only — the old 0xb08cc6 read as odd pink down whole streets.
  su: 0x7fa356, suCream: 0xe9e6cf, lager: 0x8a7aa8, lagerDk: 0x6d5f88,
  xacu: 0x4f6f38, // HF01: deep old-green for the Hoàng Diệu xà cừ (vs leafA/B/C)
  trunk: 0x6b4a2f, water: 0x3f5f3c, walk: 0xb8ad98, rail: 0x8f8c82,
};

// ---------- vertex-coloured bucket -> one merged mesh ----------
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
  get empty() { return !this.v; }
  mesh(mat, noCast) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat);
    m.userData.noCast = !!noCast;
    return m;
  }
}

// wall segment from a to b (axis-aligned boxes; slight corner overlap is fine)
function wallSeg(b, ax, az, bxp, bzp, y, h, th, hex) {
  const dx = bxp - ax, dz = bzp - az, L = Math.hypot(dx, dz);
  if (L < 0.05) return;
  const g = new T.BoxGeometry(L + th, h, th);
  g.rotateY(Math.atan2(-dz, dx));
  g.translate((ax + bxp) / 2, y + h / 2, (az + bzp) / 2);
  b.add(g, hex); g.dispose();
}
function ringWall(b, ring, y, h, th, hex, close = true) {
  const n = ring.length;
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    wallSeg(b, p[0], p[1], q[0], q[1], y, h, th, hex);
  }
}
// offset a polygon ring outward (away from its centroid)
function offsetRing(ring, dist) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  return ring.map((p) => {
    const dx = p[0] - cx, dz = p[1] - cz, L = Math.hypot(dx, dz) || 1;
    return [p[0] + (dx / L) * dist, p[1] + (dz / L) * dist];
  });
}
// ---------- MP10: shore-following offset for the Ho Tay band ----------
// offsetRing above is RADIAL (straight away from the centroid): along Ho Tay's
// jagged coast it cuts corners across bays and headlands — probe measured the
// radial bands over water (ke 435, coping 431, road 444 wet samples @5m of
// ~1750). offsetRingShore below offsets along edge normals (miter, clamped at
// 4d, bevelled at sharp corners) and repairs the rings against nav.water until
// every band is dry, flip-free and free of sub-0.3 m segments:
// wet=0 flips=0 minSeg>=0.44 on all five bands (probe /tmp/fp7/mp10/fix3h.log).
// Deterministic — no RNG, identical output on every load.
function shoreWaters(waterList) {
  return (waterList || []).filter((w) => w.ring && w.ring.length >= 3)
    .map((w) => ({ ring: w.ring, bb: ringBB(w.ring) }));
}
// returns the containing water poly {ring, bb} (or false): pushDry needs the
// ring to compute the nearest boundary point; truthiness works as a bool hit
function shoreWaterHit(x, z, WS) {
  for (const w of WS) {
    if (x < w.bb[0] || x > w.bb[2] || z < w.bb[1] || z > w.bb[3]) continue;
    if (pip(x, z, w.ring)) return w;
  }
  return false;
}
function miterOffsetShore(ring, d, WS) {
  const m = ring.length;
  const [cx, cz] = ringCentroid(ring);
  const sgn = ringArea(ring) > 0 ? 1 : -1;
  const norms = [];
  for (let i = 0; i < m; i++) {
    const a = ring[(i - 1 + m) % m], b = ring[(i + 1) % m], p = ring[i];
    const e1x = p[0] - a[0], e1z = p[1] - a[1], l1 = Math.hypot(e1x, e1z) || 1;
    const e2x = b[0] - p[0], e2z = b[1] - p[1], l2 = Math.hypot(e2x, e2z) || 1;
    norms.push([[sgn * e1z / l1, -sgn * e1x / l1], [sgn * e2z / l2, -sgn * e2x / l2]]);
  }
  // orientation: the offset must move AWAY from the centroid (test at the farthest vertex)
  { let far = 0, fd = -1;
    for (let i = 0; i < m; i++) { const dd = Math.hypot(ring[i][0] - cx, ring[i][1] - cz); if (dd > fd) { fd = dd; far = i; } }
    const [c1] = norms[far];
    const tx = ring[far][0] + c1[0] * 10, tz = ring[far][1] + c1[1] * 10;
    if (Math.hypot(tx - cx, tz - cz) < fd) for (const pr of norms) { pr[0][0] *= -1; pr[0][1] *= -1; pr[1][0] *= -1; pr[1][1] *= -1; } }
  const out = [];
  for (let i = 0; i < m; i++) {
    const p = ring[i]; const n1 = norms[i][0], n2 = norms[i][1];
    let bx = n1[0] + n2[0], bz = n1[1] + n2[1]; const bl = Math.hypot(bx, bz);
    if (bl < 1e-6) { out.push([p[0] + n1[0] * d, p[1] + n1[1] * d]); continue; } // U-turn: bisector degenerate
    bx /= bl; bz /= bl;
    const cosHalf = bx * n1[0] + bz * n1[1];
    if (cosHalf < 0.25) { // sharp corner: bevel (two points at distance d)
      out.push([p[0] + n1[0] * d, p[1] + n1[1] * d]);
      out.push([p[0] + n2[0] * d, p[1] + n2[1] * d]);
      continue;
    }
    let t = d / cosHalf; if (t > 4 * d) t = 4 * d; // clamp miter length
    out.push([p[0] + bx * t, p[1] + bz * t]);
  }
  return out;
}
function shoreSegWet(a, b, WS) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const st = Math.max(1, Math.ceil(L / 4));
  for (let s = 0; s <= st; s++) {
    const x = a[0] + (b[0] - a[0]) * s / st, z = a[1] + (b[1] - a[1]) * s / st;
    if (shoreWaterHit(x, z, WS)) return true;
  }
  return false;
}
function shoreFlipAt(a, b, c) {
  const d1x = b[0] - a[0], d1z = b[1] - a[1], d2x = c[0] - b[0], d2z = c[1] - b[1];
  const l1 = Math.hypot(d1x, d1z) || 1, l2 = Math.hypot(d2x, d2z) || 1;
  return (d1x * d2x + d1z * d2z) / (l1 * l2) < -0.5;
}
function shoreFlipIdx(pl) {
  const f = []; const m = pl.length;
  for (let i = 0; i < m; i++) {
    const a = pl[i], b = pl[(i + 1) % m], c = pl[(i + 2) % m];
    if (shoreFlipAt(a, b, c)) f.push((i + 1) % m);
  }
  return f;
}
function shoreDedup(pl, minD) {
  const out = [];
  for (const p of pl) {
    const q = out[out.length - 1];
    if (!q || (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > minD * minD) out.push(p);
  }
  while (out.length > 3) {
    const a = out[0], b = out[out.length - 1];
    if ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 <= minD * minD) out.pop(); else break;
  }
  return out;
}
// push a wet point to dry ground: escape toward the nearest point of the
// containing water boundary, then a fan of 8 directions around that escape
// (verified in probe: 0 stuck points on all five Ho Tay bands).
function shorePushDry(p, WS) {
  const w = shoreWaterHit(p[0], p[1], WS); if (!w) return p;
  const dirs = [];
  { let bq = null, bd = Infinity; const r = w.ring;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length];
      const dx = b[0] - a[0], dz = b[1] - a[1]; const L2 = dx * dx + dz * dz || 1e-9;
      let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = a[0] + dx * t, qz = a[1] + dz * t; const d = (p[0] - qx) ** 2 + (p[1] - qz) ** 2;
      if (d < bd) { bd = d; bq = [qx, qz]; }
    }
    let ux = bq[0] - p[0], uz = bq[1] - p[1]; const L = Math.hypot(ux, uz) || 1;
    dirs.push([ux / L, uz / L, 120]);
    const base = Math.atan2(uz, ux);
    for (const da of [0.78, -0.78, 1.57, -1.57, 2.36, -2.36, 3.14]) dirs.push([Math.cos(base + da), Math.sin(base + da), 60]); }
  for (const [ux, uz, lim] of dirs)
    for (let s = 1.5; s <= lim; s += 1.5) {
      const x = p[0] + ux * s, z = p[1] + uz * s;
      if (!shoreWaterHit(x, z, WS)) return [x, z];
    }
  return null;
}
// drop flip vertices whose A-C chord is dry (safe: no water crossed)
function shoreRemoveFlipsDry(pl, WS) {
  let removed = 0;
  for (let round = 0; round < 8; round++) {
    const f = shoreFlipIdx(pl); if (!f.length) break;
    const dead = new Set();
    for (const i of f) { const m = pl.length; const a = pl[(i - 1 + m) % m], c = pl[(i + 1) % m]; if (!shoreSegWet(a, c, WS)) dead.add(i); }
    if (!dead.size) break;
    pl = pl.filter((_, i) => !dead.has(i)); removed += dead.size;
    if (pl.length < 8) break;
  }
  return { pl, removed };
}
// remove retained flips: dry chord -> drop vertex; wet chord -> drop vertex and
// insert ~8 m detour points (pushed dry) so the band bulges around the sliver
// instead of hairpin-kinking.
function shoreFlipRepair(pl, WS) {
  let fixed = 0;
  for (let round = 0; round < 5; round++) {
    const f = shoreFlipIdx(pl); if (!f.length) break;
    const dead = new Set(); const detour = new Map();
    for (const i of f) {
      const m = pl.length;
      const pa = (i - 1 + m) % m, pc = (i + 1) % m;
      if (dead.has(pa) || dead.has(pc) || pa === pc) continue;
      dead.add(i);
      const a = pl[pa], c = pl[pc];
      if (shoreSegWet(a, c, WS)) detour.set(pa, [a, c]);
    }
    if (!dead.size) break;
    const out = [];
    for (let i = 0; i < pl.length; i++) {
      if (detour.has(i)) {
        const [a, c] = detour.get(i);
        const L = Math.hypot(c[0] - a[0], c[1] - a[1]); const k = Math.max(2, Math.ceil(L / 8));
        for (let s = 1; s < k; s++) {
          let mp = [a[0] + (c[0] - a[0]) * s / k, a[1] + (c[1] - a[1]) * s / k];
          if (shoreWaterHit(mp[0], mp[1], WS)) { const pd = shorePushDry(mp, WS); if (pd) mp = pd; }
          out.push(mp);
        }
      }
      if (dead.has(i)) fixed++;
      if (!dead.has(i)) out.push(pl[i]);
    }
    pl = out;
    if (pl.length < 8) break;
  }
  return { pl, fixed };
}
// push every wet vertex / wet chord midpoint to dry ground; subdivide wet
// chords > 3 m to ~8 m steps so long chords crossing a bay get pulled out
function shoreWetRepair(pl, WS) {
  let pushes = 0, subdivs = 0, stuck = 0;
  for (let round = 0; round < 6; round++) {
    const out = []; let changed = false;
    for (let i = 0; i < pl.length; i++) {
      const a = pl[i], b = pl[(i + 1) % pl.length];
      out.push(a);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L > 3 && shoreSegWet(a, b, WS)) {
        const k = Math.max(2, Math.ceil(L / 8));
        for (let s = 1; s < k; s++) {
          let m = [a[0] + (b[0] - a[0]) * s / k, a[1] + (b[1] - a[1]) * s / k];
          if (shoreWaterHit(m[0], m[1], WS)) { const pd = shorePushDry(m, WS); if (pd) { m = pd; pushes++; } else stuck++; }
          out.push(m); subdivs++;
        }
        changed = true;
      }
    }
    pl = out;
    const nxt = pl.map((p) => {
      if (!shoreWaterHit(p[0], p[1], WS)) return p;
      const pd = shorePushDry(p, WS); if (pd) { pushes++; return pd; } stuck++; return p;
    });
    if (nxt.some((p, i) => p !== pl[i])) changed = true;
    pl = nxt;
    if (!changed) break;
  }
  return { pl, pushes, subdivs, stuck };
}
// flip-aware short-edge merge: collapse edges < minD by dropping ONE endpoint,
// only when the new chord is dry and neither new neighbour becomes a flip.
// Exact-duplicate points (L<0.01) at tight cove folds may stay: they render as
// zero-area quads and any collapse there kinks the band >120°.
function shoreMergeShort(pl, minD, WS) {
  for (let pass = 0; pass < 10; pass++) {
    let did = 0;
    for (let i = 0; i < pl.length; i++) {
      const m = pl.length;
      const a = pl[i], b = pl[(i + 1) % m];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) >= minD || pl.length < 12) continue;
      const j = (i + 1) % m;
      const Z = pl[(j + 1) % m], Znx = pl[(j + 2) % m];
      const X = pl[i], Xpv = pl[(i - 1 + m) % m];
      if (!shoreSegWet(X, Z, WS) && !shoreFlipAt(Xpv, X, Z) && !shoreFlipAt(X, Z, Znx)) {
        pl = pl.filter((_, k) => k !== j); did++; i = j - 1; continue;
      }
      const W = pl[(i - 1 + m) % m], Wpv = pl[(i - 2 + m) % m];
      if (!shoreSegWet(W, Z, WS) && !shoreFlipAt(Wpv, W, Z) && !shoreFlipAt(W, Z, Znx)) {
        pl = pl.filter((_, k) => k !== i); did++; i--; continue;
      }
    }
    if (!did) break;
  }
  return pl;
}
// full MP10 pipeline for one band ring: miter -> dedup -> flip repair -> wet
// repair (iterated to convergence) -> final dedup + verified cleanup + merge.
// probe fix3i: ke/coping/walkIn/road/walkOut all wet=0 flips=0 minSeg>=0.44.
function offsetRingShore(ring, dist, WS) {
  let pl = shoreDedup(miterOffsetShore(ring, dist), 0.4);
  for (let round = 0; round < 6; round++) {
    const rf = shoreRemoveFlipsDry(pl, WS); pl = rf.pl;
    const fr = shoreFlipRepair(pl, WS); pl = fr.pl;
    const rp = shoreWetRepair(pl, WS); pl = rp.pl;
    if (rf.removed === 0 && fr.fixed === 0 && rp.pushes === 0 && rp.subdivs === 0) break;
  }
  pl = shoreDedup(pl, 0.3);
  pl = shoreRemoveFlipsDry(pl, WS).pl;
  pl = shoreFlipRepair(pl, WS).pl;
  pl = shoreWetRepair(pl, WS).pl;
  pl = shoreRemoveFlipsDry(pl, WS).pl;
  return shoreMergeShort(pl, 0.3, WS);
}
// ribbon along a polyline (walk path), width w, at height y — quads only
function ribbon(b, pts, w, y, hex, close = false) {
  const n = pts.length;
  const P = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
    const q = close || i > 0 ? a : p, r = close || i < n - 1 ? c : p;
    let dx = r[0] - q[0], dz = r[1] - q[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    P.push([p[0] - dz * (w / 2), p[1] + dx * (w / 2), p[0] + dz * (w / 2), p[1] - dx * (w / 2)]);
  }
  const last = close ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const a = P[i], c = P[(i + 1) % n];
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(
      [a[0], y, a[1], a[2], y, a[3], c[2], y, c[3], c[0], y, c[1]], 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(
      [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    b.add(g, hex); g.dispose();
  }
}

// ---------- polygon queries ----------
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
function ringBB(ring) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of ring) {
    if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
    if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
  }
  return [x0, z0, x1, z1];
}
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++)
    a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  return Math.abs(a / 2);
}
function ringCentroid(ring) {
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  return [cx / ring.length, cz / ring.length];
}
// water ring whose centroid is nearest a given anchor (lakes, not the river)
export function nearestRingTo(nav, ax, az, maxDist, minArea) {
  let best = null, bd = maxDist;
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 8 || ringArea(r) < minArea) continue;
    const [cx, cz] = ringCentroid(r);
    const d = Math.hypot(cx - ax, cz - az);
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}
// ---------- landmark material set ----------
function makeMats(TX) {
  const vc = (o) => new T.MeshStandardMaterial(Object.assign({ vertexColors: true, side: T.DoubleSide }, o));
  return {
    solid: vc({ roughness: 0.88, metalness: 0.02 }),
    gloss: vc({ roughness: 0.34, metalness: 0.55 }),
    water: new T.MeshStandardMaterial({
      color: C.water, roughness: 0.22, metalness: 0,
      normalMap: TX.waterN, normalScale: new T.Vector2(0.18, 0.18),
      envMapIntensity: 0.4, side: T.DoubleSide,
      // sits 4 cm above the city water sheet: without offset the depth
      // buffer fights it and aerial views show moire bands
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }),
    trunk: new T.MeshStandardMaterial({ color: C.trunk, roughness: 0.95, metalness: 0 }),
    leaf: leafMat(),
    treeM: leafMat(true), // N01 L1: merged trunk+canopy material (aLeaf-masked)
  };
}

// ---------- instanced trees (sấu / hoa sữa / bằng lăng / lộc vừng / liễu) ----------
let _treeGeos = null;
function leafMat(merged) {
  const m = new T.MeshStandardMaterial({ map: leafTex(), alphaTest: 0.45, vertexColors: true, side: T.DoubleSide, roughness: 0.9, metalness: 0 });
  // keep the crown normal on both faces of a leaf card (DoubleSide would flip it dark)
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize(vNormal);');
    if (!merged) return;
    // N01 L1: trunk+canopy share one geometry/material. aLeaf (0=trunk, 1=canopy)
    // masks instanceColor in the vertex stage and the leaf map in the fragment
    // stage, so trunks keep their baked brown and read no leaf texture.
    sh.vertexShader = 'attribute float aLeaf;\nvarying float vLeaf;\n' + sh.vertexShader.replace(
      '#include <color_vertex>',
      'vColor = vec3( 1.0 );\n' +
      '#ifdef USE_COLOR\n\tvColor *= color;\n#endif\n' +
      '#ifdef USE_INSTANCING_COLOR\n\tvColor.xyz *= mix( vec3( 1.0 ), instanceColor.xyz, aLeaf );\n#endif\n' +
      'vLeaf = aLeaf;',
    );
    sh.fragmentShader = 'varying float vLeaf;\n' + sh.fragmentShader.replace(
      '#include <map_fragment>',
      'vec4 sampledDiffuseColor = vec4( 1.0 );\n' +
      '#ifdef USE_MAP\n\tsampledDiffuseColor = texture2D( map, vMapUv );\n' +
      '\tsampledDiffuseColor.rgb = mix( vec3( 1.0 ), sampledDiffuseColor.rgb, vec3( vLeaf ) );\n' +
      '\tsampledDiffuseColor.a = mix( 1.0, sampledDiffuseColor.a, vLeaf );\n#endif\n' +
      'diffuseColor *= sampledDiffuseColor;',
    );
  };
  m.customProgramCacheKey = () => (merged ? 'osm-tree-merged' : 'osm-leaf');
  return m;
}
// leaf-cluster sprite (alpha-tested), drawn once on a canvas
function leafTex() {
  if (typeof document === 'undefined') return null;
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const x = cv.getContext('2d');
  let h = 7; const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 150; i++) {
    const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 52, l = 165 + ((rnd() * 90) | 0);
    x.save();
    x.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); x.rotate(rnd() * 6.283);
    x.fillStyle = `rgb(${l},${l},${(l * 0.82) | 0})`;
    x.beginPath(); x.ellipse(0, 0, 9, 4, 0, 0, 6.283); x.fill();
    x.restore();
  }
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
// Crown of n leaf cards filling ellipsoids [x,y,z, rx,ry,rz]. Normals point out of
// the crown (soft round shading, no facets) and the underside/inside is shaded dark.
function crown(blobs, n, size) {
  const pos = [], nrm = [], uv = [], col = [];
  let h = 99; const rnd = () => ((h = (h * 16807) % 2147483647) / 2147483647);
  const U = new T.Vector3(), V = new T.Vector3(), N = new T.Vector3(), o = new T.Vector3();
  for (const [bx, by, bz, rx, ry, rz, k = 1] of blobs) for (let i = 0; i < n * k; i++) {
    const cy = 1 - 1.75 * rnd(), a = rnd() * 6.283, sr = Math.sqrt(Math.max(0, 1 - cy * cy)), d = 0.6 + 0.4 * rnd();
    N.set(Math.cos(a) * sr, cy, Math.sin(a) * sr);
    o.set(bx + N.x * rx * d, by + N.y * ry * d, bz + N.z * rz * d);
    U.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    V.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(U).normalize();
    const s = size * (0.75 + rnd() * 0.5), L = (0.42 + 0.33 * (cy + 1) / 2) * (0.6 + 0.5 * d) * (0.85 + rnd() * 0.3);
    N.y += 0.35; N.normalize();
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [o.x + (U.x * u + V.x * v) * s, o.y + (U.y * u + V.y * v) * s, o.z + (U.z * u + V.z * v) * s, (u + 1) / 2, (v + 1) / 2]);
    for (const t of [0, 1, 2, 0, 2, 3]) {
      pos.push(c[t][0], c[t][1], c[t][2]); uv.push(c[t][3], c[t][4]);
      nrm.push(N.x, N.y, N.z); col.push(L, L, L);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}
function limb(x0, y0, z0, x1, y1, z1, r0, r1, seg = 6) {
  const a = new T.Vector3(x0, y0, z0), d = new T.Vector3(x1 - x0, y1 - y0, z1 - z0);
  const g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()));
  a.addScaledVector(d, 0.5);
  return g.translate(a.x, a.y, a.z);
}
function treeGeos() {
  if (_treeGeos) return _treeGeos;
  // sấu: tall bare trunk forking into a round, dense crown (B02: the real xà cừ
  // is its own kind 'xc' below — this geometry no longer doubles for it)
  const trunk = mergeGeometries([
    limb(0, 0, 0, 0.1, 3.4, 0, 0.3, 0.2), limb(0.1, 3.3, 0, 1.3, 5.2, 0.5, 0.15, 0.07),
    limb(0.1, 3.3, 0, -1.1, 5.4, -0.6, 0.15, 0.07), limb(0.1, 3.3, 0, 0.1, 5.8, 0.2, 0.15, 0.07),
  ]);
  const can = crown([[0, 5.6, 0, 2.3, 1.7, 2.3, 1], [1.5, 4.8, 0.8, 1.5, 1.1, 1.5, 0.5], [-1.4, 5.0, -0.9, 1.6, 1.2, 1.6, 0.5]], 26, 0.85);
  // liễu: crown with curtains hanging to the water
  const wTrunk = limb(0, 0, 0, 0.5, 4.2, 0, 0.4, 0.2);
  const curtain = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, r = 1.7 + (i % 3) * 0.3;
    curtain.push([Math.cos(a) * r, 3.1 + (i % 2) * 0.5, Math.sin(a) * r, 0.35, 1.8, 0.35, 0.28]);
  }
  const wCan = crown([[0.3, 5.2, 0, 2.1, 1.2, 2.1, 1], ...curtain], 24, 0.75);
  // đa (banyan): flared trunk + broad flat spreading crown
  const banTrunk = mergeGeometries([
    limb(0, 0, 0, 0, 1.3, 0, 1.4, 0.75), limb(0, 1.2, 0, 0, 4.6, 0, 0.75, 0.4),
    limb(0, 3.4, 0, 2.4, 5.2, 0.9, 0.3, 0.14), limb(0, 3.4, 0, -2.2, 5.4, -1, 0.3, 0.14),
  ]);
  const banCan = crown([[0, 6.4, 0, 3.6, 1.6, 3.6, 1.3], [2.4, 5.4, 0.9, 2, 1.2, 2, 0.5], [-2.2, 5.6, -1, 2.1, 1.3, 2.1, 0.5]], 30, 1.0);
  // hoa sữa (R09): straighter tall trunk, narrow dense conic crown set high
  const suTrunk = mergeGeometries([
    limb(0, 0, 0, 0.08, 4.8, 0, 0.26, 0.14), limb(0.05, 3.6, 0, 0.9, 5.0, 0.4, 0.12, 0.06),
    limb(0.05, 3.8, 0, -0.8, 5.2, -0.4, 0.12, 0.06),
  ]);
  const suCan = crown([[0, 6.6, 0, 1.7, 2.4, 1.7, 1], [0.7, 5.4, 0.5, 1.1, 1.4, 1.1, 0.5], [-0.7, 5.6, -0.5, 1.1, 1.4, 1.1, 0.5]], 24, 0.65);
  // B02 bằng lăng (crape-myrtle): slim smooth multi-stem trunk, narrow oval crown —
  // a distinct silhouette from the sấu's wide round mass (was: shared 'big' geometry)
  const lagTrunk = mergeGeometries([
    limb(0, 0, 0, 0.06, 3.8, 0, 0.24, 0.12), limb(0, 2.1, 0, 0.75, 4.1, 0.35, 0.12, 0.06),
    limb(0, 2.3, 0, -0.65, 4.3, -0.3, 0.12, 0.06),
  ]);
  const lagCan = crown([[0, 5.1, 0, 1.5, 2.3, 1.5, 1], [0.75, 4.3, 0.35, 0.95, 1.3, 0.95, 0.5], [-0.6, 4.5, -0.3, 0.95, 1.3, 0.95, 0.5]], 22, 0.62);
  // B02 xà cừ (kapok): very tall straight buttressed trunk + layered horizontal
  // umbrella tiers — the classic emergent silhouette, nothing else in the set reads
  // like it (the default-city addKapok in 20_city.js never runs in osmMode)
  const xcTrunk = mergeGeometries([
    limb(0, 0, 0, 0, 7.2, 0, 0.5, 0.12),
    limb(0.5, 0, 0.5, 0.06, 1.7, 0.06, 0.14, 0.1), limb(-0.5, 0, 0.45, 0.03, 1.6, 0.04, 0.13, 0.09),
    limb(0.45, 0, -0.5, 0.04, 1.7, -0.05, 0.13, 0.09), limb(-0.45, 0, -0.5, 0.02, 1.6, -0.03, 0.12, 0.08),
    limb(0, 4.4, 0, 1.7, 5.3, 0.5, 0.12, 0.06), limb(0, 5.7, 0, -1.5, 6.6, -0.5, 0.11, 0.05),
  ]);
  const xcCan = crown([[0, 5.1, 0, 2.7, 0.5, 2.7, 1], [1.8, 5.5, 0.5, 1.2, 0.4, 1.2, 0.5], [-0.5, 6.5, -0.7, 1.9, 0.45, 1.9, 0.7], [0.2, 7.5, 0.1, 1.2, 0.4, 1.2, 0.5]], 15, 0.66);
  // B02 cổ thụ (ancient tree): massive flared trunk with root buttresses, gnarled
  // arms, huge broad crown — biggest of the set, boulevard/park only
  const ctTrunk = mergeGeometries([
    limb(0, 0, 0, 0, 2.1, 0, 1.8, 0.95), limb(0, 2.0, 0, 0.2, 4.6, -0.1, 0.95, 0.5),
    limb(0.2, 4.4, -0.1, 2.6, 5.9, 1.2, 0.4, 0.17), limb(0.2, 4.4, -0.1, -2.4, 6.1, -1.4, 0.38, 0.16),
    limb(0.2, 4.4, -0.1, 0.6, 6.3, -2.4, 0.36, 0.15),
    limb(0, 0.7, 0, 1.7, 0.05, 1.2, 0.45, 0.13), limb(0, 0.7, 0, -1.6, 0.05, -1.3, 0.42, 0.12),
  ]);
  const ctCan = crown([[0, 6.7, 0, 4.1, 1.8, 4.1, 1.4], [2.6, 6.0, 1.2, 2.0, 1.1, 2.0, 0.6], [-2.4, 6.2, -1.4, 2.1, 1.2, 2.1, 0.6], [0.6, 6.4, -2.4, 1.9, 1.0, 1.9, 0.5]], 20, 1.0);
  // far versions: a handful of bigger leaf cards on a three-sided trunk.
  // KR22 (12/12, Phố Quảng An scout): at >=150 m the old far trunks (single
  // seg-3 cylinder, r 0.22-0.4) shrank to sub-pixel and the lone canopy card
  // read as a floating green blob — "cây xanh thiếu thân và cành lá". Thicken
  // every far trunk (~1.6x base radius, seg 4) and give the leafy species a
  // pair of short side limbs so trunk + branches stay readable at distance.
  // Draw calls unchanged: same InstancedMesh count per cell LOD level.
  const fbr = (x, y, z, dx, dy, dz) => limb(x, y, z, x + dx, y + dy, z + dz, 0.14, 0.06, 3);
  const far = {
    trunk: mergeGeometries([limb(0, 0, 0, 0.1, 4.6, 0, 0.45, 0.22, 4), fbr(0.05, 2.6, 0, 0.9, 1.3, 0.4), fbr(0.05, 2.9, 0, -0.8, 1.2, -0.4)]), can: crown([[0, 5.3, 0, 2.5, 1.7, 2.5, 1]], 14, 1.7),
    wTrunk: mergeGeometries([limb(0, 0, 0, 0.4, 4.2, 0, 0.55, 0.3, 4), fbr(0.2, 2.4, 0, 0.8, 1.1, 0.3)]), wCan: crown([[0.2, 4.2, 0, 2, 2.2, 2, 1]], 14, 1.5),
    banTrunk: mergeGeometries([limb(0, 0, 0, 0, 4.8, 0, 1.3, 0.6, 4), fbr(0, 3.0, 0, 1.6, 1.4, 0.6), fbr(0, 3.2, 0, -1.5, 1.3, -0.6)]), banCan: crown([[0, 6, 0, 3.6, 1.8, 3.6, 1]], 18, 2.1),
    suTrunk: mergeGeometries([limb(0, 0, 0, 0.06, 5.0, 0, 0.4, 0.2, 4), fbr(0.03, 2.8, 0, 0.7, 1.2, 0.3)]), suCan: crown([[0, 6.2, 0, 1.8, 2.4, 1.8, 1]], 14, 1.4),
    lagTrunk: mergeGeometries([limb(0, 0, 0, 0.05, 4.2, 0, 0.38, 0.18, 4), fbr(0.02, 2.2, 0, 0.6, 1.1, 0.3)]), lagCan: crown([[0, 5.1, 0, 1.6, 2.4, 1.6, 1]], 10, 1.2),
    xcTrunk: limb(0, 0, 0, 0, 6.6, 0, 0.6, 0.16, 4), xcCan: crown([[0, 5.4, 0, 2.9, 0.9, 2.9, 1], [0, 6.9, 0, 1.5, 0.5, 1.5, 0.5]], 10, 1.4),
    ctTrunk: limb(0, 0, 0, 0, 4.8, 0, 1.5, 0.55, 4), ctCan: crown([[0, 6.5, 0, 4.2, 2.0, 4.2, 1]], 12, 1.9),
  };
  _treeGeos = { trunk, can, wTrunk, wCan, banTrunk, banCan, suTrunk, suCan, lagTrunk, lagCan, xcTrunk, xcCan, ctTrunk, ctCan, far };
  return _treeGeos;
}

// N01 L1: merge each kind's trunk+canopy into ONE geometry so an active cell
// level draws 4 IMs instead of 8. Trunk verts bake brown + aLeaf=0; canopy
// keeps its grayscale-L vertex color + aLeaf=1. The merged material (leafMat)
// masks instanceColor and the leaf map by aLeaf, so the look is unchanged.
let _treeMerged = null;
function treeMerged() {
  if (_treeMerged) return _treeMerged;
  const G = treeGeos();
  const brown = new T.Color(C.trunk); // Color(hex) -> working (linear) space
  const part = (src, leaf) => {
    const g = src.index ? src.toNonIndexed() : src.clone();
    g.clearGroups();
    const n = g.attributes.position.count;
    if (!g.attributes.color) {
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = brown.r; col[i * 3 + 1] = brown.g; col[i * 3 + 2] = brown.b; }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
    }
    g.setAttribute('aLeaf', new T.BufferAttribute(new Float32Array(n).fill(leaf), 1));
    if (!g.attributes.uv) g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
    return g;
  };
  const mk = (tr, ca) => mergeGeometries([part(tr, 0), part(ca, 1)]);
  _treeMerged = {
    near: { big: mk(G.trunk, G.can), wil: mk(G.wTrunk, G.wCan), ban: mk(G.banTrunk, G.banCan), su: mk(G.suTrunk, G.suCan), lag: mk(G.lagTrunk, G.lagCan), xc: mk(G.xcTrunk, G.xcCan), ct: mk(G.ctTrunk, G.ctCan) },
    far: { big: mk(G.far.trunk, G.far.can), wil: mk(G.far.wTrunk, G.far.wCan), ban: mk(G.far.banTrunk, G.far.banCan), su: mk(G.far.suTrunk, G.far.suCan), lag: mk(G.far.lagTrunk, G.far.lagCan), xc: mk(G.far.xcTrunk, G.far.xcCan), ct: mk(G.far.ctTrunk, G.far.ctCan) },
  };
  return _treeMerged;
}

class Trees {
  constructor(rng) { this.rng = rng; this.big = []; this.wil = []; this.ban = []; this.su = []; this.lag = []; this.xc = []; this.ct = []; this.pits = []; }
  addBig(x, z, s, hex) {
    if (onCarriageway(x, z)) return; // TR01: trunk would stand on the carriageway
    this.big.push({ x, z, s: s * (0.85 + this.rng() * 0.35), r: this.rng() * 6.28, hex });
  }
  addWil(x, z, s) {
    if (onCarriageway(x, z)) return; // TR01
    this.wil.push({
      x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28,
      hex: this.rng() < 0.7 ? C.willow : C.leafC,
    });
  }
  addBan(x, z, s, hex) {
    if (onCarriageway(x, z)) return; // TR01
    this.ban.push({ x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28, hex });
  }
  addSu(x, z, s, hex) {
    if (onCarriageway(x, z)) return; // TR01
    this.su.push({ x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28, hex });
  }
  // B02 species (same 2-draw shape as the others: scale jitter + yaw)
  addLag(x, z, s, hex) {
    this.lag.push({ x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28, hex });
  }
  addXc(x, z, s, hex) {
    this.xc.push({ x, z, s: s * (0.85 + this.rng() * 0.3), r: this.rng() * 6.28, hex });
  }
  addCt(x, z, s, hex) {
    this.ct.push({ x, z, s: s * (0.82 + this.rng() * 0.36), r: this.rng() * 6.28, hex });
  }
  // place along a polyline both sides at perpendicular offset `off`, every `step` m.
  // Z05 opt: { jit, sjit, ok } — lateral jitter (m), spacing jitter (fraction of
  // step), and a keep-gate ok(x,z) (junction/curve clearance); only streetTrees
  // passes opt, the old exact-spacing behaviour is the opt-less path.
  row(pts, off, step, fn, opt) {
    const jit = (opt && opt.jit) || 0, sjit = (opt && opt.sjit) || 0, ok = opt && opt.ok;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      if (L < 1) continue;
      const ux = dx / L, uz = dz / L;
      if (!opt) {
        for (let s = (this.rng() * step) % step; s < L; s += step) {
          const x = a[0] + ux * s, z = a[1] + uz * s;
          fn(x - uz * off, z + ux * off);
          fn(x + uz * off, z - ux * off);
        }
        continue;
      }
      let s = (this.rng() * step) % step;
      while (s < L) {
        const x = a[0] + ux * s, z = a[1] + uz * s;
        const o = off + (this.rng() * 2 - 1) * jit;
        const x1 = x - uz * o, z1 = z + ux * o, x2 = x + uz * o, z2 = z - ux * o;
        if (!ok || ok(x1, z1)) fn(x1, z1);
        if (!ok || ok(x2, z2)) fn(x2, z2);
        s += step * (1 + (this.rng() * 2 - 1) * sjit);
      }
    }
  }
  build(mats) {
    const g = new T.Group(); g.name = 'lm-trees';
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    const pv = new T.Vector3(), sv = new T.Vector3(), col = new T.Color();
    // one LOD per CELL of city: full trees near, cheap ones far, none past the fog
    const CELL = 160, cells = new Map();
    const KINDS = ['big', 'wil', 'ban', 'su', 'lag', 'xc', 'ct']; // B02: 7 species kinds
    for (const kind of KINDS) for (const t of this[kind]) {
      const i = Math.floor(t.x / CELL), j = Math.floor(t.z / CELL), k = i + ',' + j;
      let c = cells.get(k);
      if (!c) cells.set(k, (c = { x: (i + 0.5) * CELL, z: (j + 0.5) * CELL, big: [], wil: [], ban: [], su: [], lag: [], xc: [], ct: [] }));
      c[kind].push(t);
    }
    const mk = (par, c, geo, mat, list, useCol, kind) => {
      if (!list.length) return;
      const im = new T.InstancedMesh(geo, mat, list.length);
      if (kind) im.name = 'lm-tree-' + kind; // PK11: species introspectable (QA + gates)
      list.forEach((t, i) => {
        q.setFromAxisAngle(up, t.r);
        pv.set(t.x - c.x, 0, t.z - c.z); sv.set(t.s, t.s, t.s);
        m4.compose(pv, q, sv);
        im.setMatrixAt(i, m4);
        if (useCol) im.setColorAt(i, col.setHex(t.hex));
      });
      im.userData.noCast = true; // foliage stays out of the shadow pass
      im.computeBoundingSphere(); // cull by the cell, not by the single-tree sphere
      par.add(im);
    };
    const M = treeMerged(); // N01 L1: 4 merged IMs per cell level (was 8)
    for (const c of cells.values()) {
      const lod = new T.LOD();
      lod.position.set(c.x, 0, c.z);
      for (const [dist, K] of [[0, 'near'], [150, 'far']]) {
        const lv = new T.Group();
        for (const kind of KINDS) mk(lv, c, M[K][kind], mats.treeM, c[kind], true, kind);
        lod.addLevel(lv, dist);
      }
      lod.addLevel(new T.Group(), 1000);
      g.add(lod);
    }
    return g;
  }
}

// ancient-tree shore ring: willows + lộc vừng at the water, đa/banyan behind the path
function shoreTrees(trees, ring, rng, opt = {}) {
  const [cx, cz] = ringCentroid(ring);
  const n = ring.length;
  const seg = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    seg.push(L); total += L;
  }
  const step = opt.step || 13, bigStep = opt.bigStep || 20;
  const offW = opt.offW || 9, offB = opt.offB || 15;
  const sc = opt.scale || 1;
  const leafMix = [C.leafA, C.leafB, C.leafC, C.leafA];
  let bigNext = 0, wilN = 0, lv = 0; // wilN: water-edge trees planted (MP09 lv mix)
  for (let s = 6; s < total; s += step) {
    let acc = 0, i = 0;
    while (i < n - 1 && acc + seg[i] < s) { acc += seg[i]; i++; }
    const p = ring[i], q = ring[(i + 1) % n], t = seg[i] ? (s - acc) / seg[i] : 0;
    const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
    let ox = x - cx, oz = z - cz;
    const ol = Math.hypot(ox, oz) || 1;
    ox /= ol; oz /= ol;
    const wx = x + ox * offW + (rng() - 0.5) * 2, wz = z + oz * offW + (rng() - 0.5) * 2;
    if (!pip(wx, wz, ring)) {
      // MP09: with opt.lv, every 3rd water-edge tree is a lộc vừng (queen
      // crape-myrtle, crimson blossom — the old-quarter shore species this
      // comment always promised) instead of a willow. Picked by planted count
      // (deterministic); the lv call draws the same 4 rng values as addWil,
      // so the shared stream downstream stays byte-identical.
      if (opt.lv && wilN % 3 === 1) {
        trees.addLag(wx, wz, (1.0 + rng() * 0.2) * sc, rng() < 0.85 ? C.locVung : C.lagerDk);
        lv++;
      } else trees.addWil(wx, wz, (1.0 + rng() * 0.2) * sc);
      wilN++;
    }
    if (s >= bigNext) {
      bigNext = s + bigStep + rng() * 9;
      const bxp = x + ox * offB + (rng() - 0.5) * 3, bzp = z + oz * offB + (rng() - 0.5) * 3;
      if (!pip(bxp, bzp, ring)) {
        const sB = (1.5 + rng() * 0.45) * sc;
        if (rng() < 0.42) trees.addBan(bxp, bzp, sB, rng() < 0.5 ? C.leafB : C.leafA);
        // B02: every third big shore tree is a xà cừ instead of another sấu —
        // picked from the ring metre s (deterministic), so the rng draws are unchanged
        else if (((s * 7) | 0) % 3 === 0) trees.addXc(bxp, bzp, sB * 1.1, leafMix[(rng() * 4) | 0]);
        else trees.addBig(bxp, bzp, sB, leafMix[(rng() * 4) | 0]);
      }
    }
  }
  return lv; // MP09: lộc vừng planted (0 when opt.lv is off)
}

// tree rows (sấu, bằng lăng, phượng) along every street whose profile says it is
// tree-lined (street_profiles/*.js street.trees), on real OSM polylines
// R09 — trees by street, one species per street (kerb planting is single-species
// in reality); every 11th tree gets an accent tint. Sparse-tree profiles
// (0.35 <= t < 0.5) get wider steps instead of being dropped.
// Z05 — three fixes:
//  (1) species now keys off a hash of the STREET NAME (stable per street, not a
//      global k%3/k%5 carousel that reassigned species as the list order moved)
//      with the district shaping the pool. Real Hanoi kerb species: sấu
//      (Dracontomelon duperreanum — the city tree, shade), phượng (Delonix
//      regia — red blossom May–Jun, the iconic street), hoa sữa (Michelia alba
//      — cream autumn blossom, French quarter/OQ), bằng lăng (Lagerstroemia —
//      purple Jun–Aug, now only ~1 street in 5 so purple stops dominating).
//  (2) cloned look broken: lateral jitter ±0.45 m, spacing jitter ±20%, and the
//      sau rows keep their per-tree 3-green mix + red-blossom accents.
//  (3) no trunks in the carriageway: row() gets a keep-gate — a candidate is
//      dropped when it sits inside any drawn road's ribbon (profiles.roadAt:
//      nearest segment + the width index.js/street.js actually render,
//      max(own row width, gate width) so dual-carriageway width flips along a
//      polyline can't leak trees onto asphalt). This removes trees at junctions
//      and on the inside of sharp curves, where the old exact-offset rows ran
//      straight across other streets' carriageways (probe: 5453 of 31458 trunks
//      were on-road, worst 6.96 m inside a 14 m ribbon).
// HF01 — REAL street species (WAVE 15): the explicit boulevard map below wins
// over the R09 hash pool; streets within 100 m of a lake ring (Hồ Tây, Hoàn
// Kiếm, …) alternate bằng lăng and phượng (phượng gets a red blossom every 4th
// tree instead of every 11th). 'xacu' reuses the banyan-bucket geometry (flared
// buttressed base + broad dark crown — the trunk/can comment above already
// groups "sấu / xà cừ"), so no new InstancedMesh buckets are introduced.
// The Z05 keep-gate (3) is unchanged: trunks stay off the carriageway; only
// canopy overhangs the kerb, as in reality.
const HF_STREETS = {
  'phan dinh phung': { sp: 'sau', sc: 1.7, step: 10 },   // old sấu, dense shade
  'tran hung dao': { sp: 'sau', sc: 1.65, step: 10 },
  'ly thuong kiet': { sp: 'sau', sc: 1.55, step: 12 },
  'hoang dieu': { sp: 'xacu', sc: 1.5 },                 // tall buttressed xà cừ
  'hang gai': { sp: 'xacu', sc: 1.6, step: 10 },         // GX84: ảnh 002/011 cổ thụ rễ nổi tán giao vòm — banyan bucket = buttressed base sẵn có
  'nguyen du': { sp: 'su', sc: 1.5 },                    // hoa sữa rows
  'quang trung': { sp: 'su', sc: 1.5 },
  // PY07 (WAVE 28): street-level species rows — four boulevard streets whose
  // documented kerb species were missing from the HF01 map (delivered by MP04
  // WAVE 17 vs play-v7; that patch never reached play-v9 after the HF01-v7
  // re-cut). Sources: WAVE 17 task text via MP04/done.txt + street_profiles
  // (v9 trees: lang 0.45, lang ha 0.8, thanh nien 0.8, hoang hoa tham 0.5);
  // scales = MP04's measured mature-boulevard sizes; step inherits the HF01
  // defaults, so placement/counts are unchanged — species only. OSM
  // natural=tree matching is impossible from this host (no network/cache);
  // see PY07/done.txt for the fetch query + build-server recipe.
  'lang': { sp: 'xc', sc: 1.6 },                // xà cừ — Đường Láng
  'lang ha': { sp: 'xc', sc: 1.55 },             // xà cừ — Phố Láng Hạ
  'thanh nien': { sp: 'lag', sc: 1.4 },          // bằng lăng — Đường Thanh Niên
  'hoang hoa tham': { sp: 'su', sc: 1.4 },       // hoa sữa — Đường Hoàng Hoa Thám
};
function hashName(s) { // FNV-1a — stable species identity per street name
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function streetTrees(trees, rng, nav) {
  const leafMix = [C.leafA, C.leafB, C.leafC];
  // HF01: lake rings as vertex lists + bboxes (the 100 m rule prefilter keeps
  // the per-vertex scan to a few lakes)
  const lakes = [];
  for (const w of (nav && nav.water) || []) {
    if (w.kind !== 'lake' || !w.ring || w.ring.length < 8) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of w.ring) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
    lakes.push({ ring: w.ring, bb: [x0, z0, x1, z1] });
  }
  const nearLake = (pts) => { // true when any vertex lies within 100 m of a ring
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0], z = pts[i][1];
      for (const L of lakes) {
        if (x < L.bb[0] - 100 || x > L.bb[2] + 100 || z < L.bb[1] - 100 || z > L.bb[3] + 100) continue;
        for (const p of L.ring) { const dx = p[0] - x, dz = p[1] - z; if (dx * dx + dz * dz < 1e4) return true; }
      }
    }
    return false;
  };
  let j = 0;
  for (const { pts, width, trees: t, name } of treeLines(0.35)) {
    const mid = pts[pts.length >> 1];
    const d = districtAt(mid[0], mid[1]);
    const big = t >= 0.85;                          // the old sấu boulevards: taller and closer
    const sparse = t < 0.5;
    const h = hashName(name || '');
    // B02: five street species shapes — sấu (big), bằng lăng (lag), hoa sữa (su),
    // xà cừ (xc), cổ thụ (ct, big boulevards only). Same one-species-per-street
    // rule (R09), wider pool; placement/gates untouched so tree counts don't move.
    // HF01 rebase: the HF_STREETS boulevard map wins first (name folded via
    // normName); within 100 m of a lake ring alternate bằng lăng ('lag' — B02
    // retired the old 'bang' key) and phượng; otherwise B02's hash pool stands.
    // PK11 (WAVE 31): alleys never inherit the boulevard map. normName strips
    // the ngõ/ngách/hem prefix, so 'Ngõ Lý Thường Kiệt' (streets.json idx 2001)
    // collided with 'ly thuong kiet' and took the 1.55x/step-12 sấu override on
    // a 93 m lane. Token test on the RAW name (not a prefix fold — 'Ngô 244 Phố
    // Đội Cấn' must stay a street); alleys fall through to the same hash pool
    // every other non-HF street uses. RNG-safe: each species adder consumes the
    // same 2 rng draws + 1 caller draw, so re-speciesing an alley moves colour
    // and size only — never the stream, the trunk count, or the draw budget.
    const isAlley = /^(ngõ|ngách|ngach|hem)\s/i.test(String(name || '').trim());
    const hf = isAlley ? undefined : HF_STREETS[normName(name || '')];
    const sp = hf ? hf.sp
      : lakes.length && nearLake(pts) ? (h % 2 ? 'lag' : 'phuong')
        : d === 'french' ? (h % 5 === 0 ? 'lag' : h % 5 === 3 ? 'xc' : 'su')
          : d === 'oq' ? (h % 4 === 3 ? 'su' : 'sau')
            : h % 7 === 1 ? 'lag' : h % 7 === 2 || h % 7 === 6 ? 'su' : h % 7 === 3 ? 'xc'
              : h % 7 === 4 && big ? 'ct' : 'sau';
    const step = ((hf && hf.step) || (big ? 10 : 13)) * (sparse ? 1.5 : 1);
    const sc = (hf && hf.sc) || (sp === 'su' ? 1.15 : sp === 'lag' ? 1.35 : sp === 'xc' ? 1.5
      : sp === 'ct' ? 1.5 : sp === 'phuong' ? 1.5 : big ? 1.7 : 1.3);
    // N11 tree pits: dark soil square at each trunk base, on the pavement tier
    // the row stands on (W_WALK top 0.15 / W_KERB 0.10 / alley strip 0.03)
    const pitY = width >= 8 ? 0.152 : width >= 6.6 ? 0.102 : 0.032;
    trees.row(pts, width / 2 + 1.5, step, (x, z) => {
      // KM53 (ruling 12/12): a wide-boulevard row offset (w/2+1.5, e.g.
      // Nguyễn Chí Thanh 24 m) can overshoot onto a parallel neighbour road —
      // trunks then stand mid-carriageway (seen on Phố Chùa Láng). Skip any
      // base that falls inside a road carriageway; own-sidewalk rows keep
      // (their offset w/2+1.5 stays outside the w/2+1 test).
      const rd = roadAt(x, z);
      if (rd[0] < rd[1] / 2 + 1.0) return;
      const accent = sp === 'phuong' ? (j++ % 4) === 1 : (j++ % 11) === 5;
      // N11 pit yaw/size from a coord hash — NOT rng(). HF01 rebase note: the
      // hf step overrides change per-row tree counts, so rng consumption shifts
      // vs v7 base; the stream stays local to buildScenery, nothing downstream
      // re-randomises (decor/houses carry their own).
      const ph = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
      trees.pits.push({ x, z, y: pitY, r: ph * 6.28, s: 1.15 + (ph * 1.7) % 0.3 });
      // B02: per-tree size variety from the coord hash (stable, no extra rng draws)
      const sz = sc * (0.88 + ((ph * 7.31) % 1) * 0.28);
      if (sp === 'su') trees.addSu(x, z, sz + rng() * 0.3, accent ? C.suCream : C.su);
      else if (sp === 'lag') trees.addLag(x, z, sz + rng() * 0.3, accent ? C.lagerDk : ph < 0.5 ? C.leafA : C.leafB);
      else if (sp === 'xc') trees.addXc(x, z, sz + rng() * 0.35, accent ? C.leafC : leafMix[(ph * 3) | 0]);
      else if (sp === 'ct') trees.addCt(x, z, sz + rng() * 0.3, accent ? C.leafA : C.leafB);
      // HF01: lead ruling — xacu keeps the banyan bucket (addBan) with the deep
      // C.xacu tint; coexists with B02's 'xc'→addXc species, no remap.
      else if (sp === 'xacu') trees.addBan(x, z, sz + rng() * 0.3, C.xacu);
      else trees.addBig(x, z, sz + rng() * 0.35, accent ? C.flamboyant : leafMix[(rng() * 3) | 0]);
    }, {
      jit: 0.45, sjit: 0.2,
      ok: (x, z) => {
        if (onCarriageway(x, z)) return false; // TR01: strict graph-width test (also skips the pit)
        const [dd, ww] = roadAt(x, z);
        return dd >= Math.max(ww, width) / 2 + 0.55;
      },
    });
  }
}

// ---------- Hồ Tây shore: kè embankment + lakeside road ----------
function westRing(nav) {
  let best = null, ba = 0;
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 8) continue;
    const a = ringArea(r);
    if (a < 200000 || a <= ba) continue;
    const bb = ringBB(r);
    if (bb[2] - bb[0] > 6000 || bb[3] - bb[1] > 6000) continue; // rivers are long thin polygons, not Ho Tay
    const [cx, cz] = ringCentroid(r);
    if (cx > -1200 || cz > -1000) continue; // only water far to the west
    ba = a; best = r;
  }
  return best;
}
function ringPerimeter(r) {
  let P = 0; const n = r.length;
  for (let i = 0; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; P += Math.hypot(q[0] - p[0], q[1] - p[1]); }
  return P;
}
function ringAtLen(r, s) {
  const n = r.length; let acc = 0;
  for (let i = 0; i < n; i++) {
    const p = r[i], q = r[(i + 1) % n];
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (acc + L >= s || i === n - 1) {
      const t = L < 1e-9 ? 0 : (s - acc) / L;
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    }
    acc += L;
  }
  return r[0];
}
function westShore(S, trees, nav, rng) {
  const ring = westRing(nav);
  if (!ring) return;
  // MP10: bands follow the shore (offsetRingShore) instead of radial offsetRing,
  // and every band is repaired dry/flip-free (probe fix3i: all five bands
  // wet=0 flips=0 minSeg>=0.44; base radial had 435/431/444 wet samples).
  const WS = shoreWaters(nav.water);
  const keR = offsetRingShore(ring, 2.0, WS);
  const copR = offsetRingShore(ring, 2.6, WS);
  ringWall(S, keR, 0, 1.0, 0.8, C.stoneDark, true); // kè stone embankment
  ringWall(S, copR, 1.0, 0.35, 1.5, C.stone, true);  // coping course
  ribbon(S, offsetRingShore(ring, 10.2, WS), 2.4, 0.06, C.walk, true);  // inner sidewalk
  ribbon(S, offsetRingShore(ring, 15, WS), 9, 0.045, 0x54575c, true);   // đường ven hồ (Ve Ho loop)
  ribbon(S, offsetRingShore(ring, 20.4, WS), 2.4, 0.06, C.walk, true);  // outer sidewalk
  // MP10: low railing at the water edge (same recipe as the Z11 lakeside
  // rail): posts stand on the coping top (y 1.35) every ~10 m, top ribbon 2.18.
  // Color 0x2f343a = C.iron in lake_shores.js / lakeside.js (no C.iron here).
  const P = ringPerimeter(copR);
  const nPosts = Math.max(8, Math.round(P / 10));
  for (let i = 0; i < nPosts; i++) {
    const [x, z] = ringAtLen(copR, (i * P) / nPosts);
    const g = new T.BoxGeometry(0.09, 0.85, 0.09);
    g.translate(x, 1.775, z);
    S.add(g, 0x2f343a); g.dispose();
  }
  ribbon(S, copR, 0.14, 2.18, 0x2f343a, true); // top rail
  shoreTrees(trees, ring, rng, { step: 11, bigStep: 16, offW: 6.5, offB: 25, scale: 1.05 });
}

// ---------- Hồ Gươm cluster ----------
function lakeCluster(S, trees, nav, rng) {
  // same anchor-based pick as the shore trees: the walk must hug Hoan Kiem,
  // a bbox test grabs the Red River polygon instead
  const ring = nearestRingTo(nav, -12, -206, 700, 30000);
  if (!ring) return;
  // shore path, fence, benches, lamps, people: lakeside.js
  // Tháp Rùa, Ngọc Sơn, Thê Húc, Tháp Bút: landmarks.js (real footprints)
}



// ---------- jade water over every big water body (lake, Red River, west lake) ----------
function jadeOverlay(mats, TX, nav) {
  const b = nav.bounds || null;
  const cx = (x) => (b ? Math.min(b.x1, Math.max(b.x0, x)) : x);
  const cz = (z) => (b ? Math.min(b.z1, Math.max(b.z0, z)) : z);
  const shapes = [];
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 4 || ringArea(r) < 30000 || w.kind === 'river') continue; // river stays silt-brown
    shapes.push(new T.Shape(r.map((p) => new T.Vector2(cx(p[0]), -cz(p[1])))));
  }
  if (!shapes.length) return null;
  const g = new T.ShapeGeometry(shapes);
  g.rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
  const mesh = new T.Mesh(g, mats.water);
  mesh.position.y = 0.06;
  mesh.renderOrder = 1;
  mesh.userData.noCast = true;
  mesh.onBeforeRender = () => {
    const t = performance.now();
    TX.waterN.offset.set((t * 0.000013) % 1, (t * 0.000009) % 1);
  };
  return mesh;
}

// ---------- hide OSM boxes that landmarks replace (bbox centre in rect) ----------
const HIDE_RECTS = [
  [-1786, -876, -1770, -860], // Ba Dinh flagpole plinth (OSM maps it as a building)
  [16, -232, 48, -202],       // cầu Thê Húc box (landmarks.js draws the bridge)
  // Y18 Pharmacy University (landmarks_x/university_of_pharmacy.js at
  // 641.8,847): OSM amenity=university soviet stand-ins whose rings buried the
  // hand-built hall - only its hip roof cleared the slab roofs (photo ct-64).
  // Rects = each slab's own bbox; hideSceneryBuilding matches on centroid.
  [595, 828, 628, 882],   // west slab lv3: buried the hall's west end
  [630, 840, 655, 860],   // campus ring slab lv3: covered the whole plot
  [655, 795, 674, 831],   // east slab lv5: stood mid-plaza on the flag pole
];
export function hideSceneryBuilding(b) {
  const r = b && b.ring;
  if (!r || !r.length) return false;
  let px = 0, pz = 0;
  for (const p of r) { px += p[0]; pz += p[1]; }
  px /= r.length; pz /= r.length;
  for (const h of HIDE_RECTS) {
    if (px >= h[0] && px <= h[2] && pz >= h[1] && pz <= h[3]) return true;
  }
  return false;
}

// ---------- entry ----------
export function buildScenery({ THREE, TX, nav, colliders }) {
  T = THREE;
  const rng = mulberry32(99);
  const S = new Bkt(); // matte solids
  const G = new Bkt(); // steel / gloss
  const mats = makeMats(TX);
  const trees = new Trees(rng);
  const out = new T.Group();
  out.name = 'osm-landmarks';

  lakeCluster(S, trees, nav, rng);
  // Long Biên, Nhà thờ Lớn, Nhà hát Lớn, Đồng Xuân, Lăng, Cột cờ, Trấn Quốc,
  // Ô Quan Chưởng: modelled on their real OSM footprints in landmarks.js
  // anchor = The Huc bridge / Ngoc Son island: the lake ring must hug them,
  // a bbox test alone grabs the Red River polygon instead
  const lake = nearestRingTo(nav, -12, -206, 700, 30000);
  // MP09: Hồ Gươm water-edge = willows + lộc vừng (lv mix), per the shoreTrees
  // header comment; other rings (westShore, Z11 lakes) keep the plain willow mix
  if (lake) out.userData.lvShore = shoreTrees(trees, lake, rng, { step: 12, bigStep: 17, offW: 8, offB: 16, scale: 1.15, lv: true }) | 0;
  if (lake) out.add(buildLakeside(T, lake).group);
  westShore(S, trees, nav, rng);
  lakeShores(T, S, trees, nav, out); // Z11: kè + railing + walk + trees, 15 untreated marked lakes
  // HF07 (WAVE 15): Hồ Tây promenade benches + low iron railing, and leaning
  // liễu / lộc vừng rows over the water at both lakes (+4 draw calls, own module)
  const hf = buildHF07Shores({ THREE: T, hkRing: lake, westRing: westRing(nav) });
  if (hf) out.add(hf);
  // GX17 (WAVE 78): west bank (Pho Le Thai To) — rubble-stone revetment at the
  // water edge + broad-canopy tree row (da/sau/gao) per the GA photo sheet;
  // benches + Thap Rua reflection already covered (lakeside / thapRuaGhost)
  const gx17 = buildGX17WestBank({ THREE: T, ring: lake });
  if (gx17) out.add(gx17);
  // GX12 (WAVE 75): Hồ Gươm east bank wave 2 — đá hộc rubble kè over the
  // smooth revetment + blocky morning-exercise figures on the Lê Thái Tổ
  // walk (+2 draw calls, own module; benches/trees already covered above)
  const gx12 = buildGX12EastShore({ THREE: T, hkRing: lake });
  if (gx12) out.add(gx12);
  // PX04 (WAVE 27): Hồ Gươm shore audit — drop the lamp standing in the lake at
  // the Ngọc Sơn neck and furniture inside the 6 drawn building footprints;
  // instance compaction only, +0 draw calls
  if (lake) out.userData.px04 = px04ShoreFix(T, out, lake);
  // GX13 (WAVE 76): "góc bờ bắc hồ Gươm buổi sáng" — the only missing element
  // of the task list (kè đá/ghế đá/cây/cầu/đền/tháp đã có ở lakeside+hf07+
  // landmarks): a morning tai-chi / stretch group on the north-bank walk,
  // blocky figures per the dispatch, one merged mesh = +1 draw call, no
  // colliders. Wired after PX04 so the shore audit cannot drop the figures.
  if (lake) {
    const gm = buildGX13Morning({ THREE: T, hkRing: lake });
    if (gm) out.add(gm);
  }
  // PS10 (WAVE 21): đê Thanh Niên causeway + approach palms + lotus pond +
  // probe-corrected water edge at the Trấn Quốc notch (+1 draw call, own module)
  const ps10 = buildPS10WestLake({ THREE: T, westRing: westRing(nav) });
  if (ps10) out.add(ps10);
  // PX08 (WAVE 27): lamp rows on the Quảng An / Tay Ho shore — the west_lake
  // zone's 400 m band of the Hồ Tây loop. Ho Tay had no lamps before (lakeside
  // is Hoan Kiem only; the lamps_main loop-road pass is dead code), and paths
  // + shade trees are already covered by westShore / hf07 / parks.
  const px = buildPX08Quangan({ THREE: T, nav });
  if (px) out.add(px);
  // RG08 (WAVE 54): cafe/restaurant frontage on the on-street run of Phố Yên
  // Phụ — 13 OSM-named shops, tables/stools/parasols/signs/scooters (+1 draw)
  const rg08 = buildRG08LakeCafe({ THREE: T });
  if (rg08) out.add(rg08);
  // GP12 (WAVE 65): dense uppercase OSM-name shopfront signs on the corner
  // Trần Quang Khải / Lương Ngọc Quyến facades (+1 draw, one merged mesh)
  const gp12 = buildGP12TQK({ THREE: T });
  if (gp12) out.add(gp12);
  buildRiverbank(T, S, trees, nav, rng); // R05: sông Hồng kè + walk + Bãi Giữa scrub
  buildTndBank(T, S, trees, nav, rng); // GR06: mo cau Long Bien + diem nhin + den TND (OSM toa do, +0 draws)
  streetTrees(trees, rng, nav);
  // RF07 (WAVE 53): Long Bien EAST bridgehead ke — R05's river pick never
  // selects this bank; frozen OSM-validated run, +1 draw (named mesh).
  // Placed AFTER streetTrees on purpose: addWil/addBig draw from the shared
  // rng (TR01 scale/yaw jitter), so this order keeps every baseline tree
  // bit-identical; all 17 trunks verified against the live graph.json
  // carriageway test (trunk_guard: 0 would be rejected).
  const rf07 = buildRF07EastBank(T, mats, trees);
  if (rf07) out.add(rf07);

  // N11: tree pits — one world-static InstancedMesh of dark soil squares
  // (+1 draw call total), at every street-tree trunk base laid by streetTrees
  if (trees.pits.length) {
    const pg = new T.PlaneGeometry(1, 1);
    pg.rotateX(-Math.PI / 2);
    const pm = new T.MeshStandardMaterial({ color: 0x2e2620, roughness: 1, metalness:0 });
    const im = new T.InstancedMesh(pg, pm, trees.pits.length);
    const m4 = new T.Matrix4(), qq = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    const pv = new T.Vector3(), sv = new T.Vector3();
    trees.pits.forEach((p, i) => {
      qq.setFromAxisAngle(up, p.r);
      pv.set(p.x, p.y, p.z);
      sv.set(p.s, 1, p.s);
      im.setMatrixAt(i, m4.compose(pv, qq, sv));
    });
    im.name = 'osm-treepits';
    im.userData.noCast = true;
    im.computeBoundingSphere();
    out.add(im);
  }

  const overlay = jadeOverlay(mats, TX, nav);
  if (overlay) out.add(overlay);
  const sm = S.mesh(mats.solid);
  if (sm) out.add(sm);
  const n09 = buildRiverIsle({ THREE, mats, nav }); // N09: bank + islet + boats (1 merged mesh)
  if (n09) out.add(n09);
  const gm = G.mesh(mats.gloss);
  if (gm) out.add(gm);
  out.add(trees.build(mats));

  // F3 BUG#1 plan B (CLAUDE 04:39Z): lm-tree-* trunks become camera obstacles.
  // They were visual-only, so camClearance (30_player.js) never saw them and
  // the camera sat inside a trunk/canopy at -132,-163 (encl=1). Register one
  // AABB per tree in city.colliders: half-extent = trunk base radius * scale
  // + 0.5 m, top = trunk-top height * scale (radii from treeGeos near limbs:
  // big .3 / wil .4 / ban 1.4 / su .26 / lag .24 / xc .5 / ct 1.8). Known
  // side effects: trunk boxes also block collideCircle (on-foot/vehicle) and
  // the rescue/stuck queries - intended, a trunk is solid. 0 draw calls.
  if (colliders && typeof colliders.add === 'function') {
    const TR = { big: [0.3, 3.4], wil: [0.4, 4.2], ban: [1.4, 4.6], su: [0.26, 4.8], lag: [0.24, 4.3], xc: [0.5, 7.2], ct: [1.8, 6.3] };
    let n = 0;
    for (const kind of Object.keys(TR)) for (const t of trees[kind]) {
      const R = TR[kind][0] * t.s + 0.5, h = TR[kind][1] * t.s;
      colliders.add([t.x - R, 0, t.z - R], [t.x + R, h, t.z + R]);
      n++;
    }
    out.userData.trunkCols = n;
  }

  return out;
}
// ps04_cafes.js — PS04 (WAVE 21): sidewalk cafés on the two streets around
// St Joseph's Cathedral (Nhà Thờ + Nhà Chung), Old Quarter.
//
// TASK (BACKLOG.md WAVE 21 PS04): "St Joseph Cathedral: real facade with two
// towers, square in front, cafe streets around it (Nha Chung, Nha Tho)."
// The base already carries the facade + twin 31.5 m towers and the fenced
// forecourt square (landmarks.js church(); ref Commons "Hanoi St Joseph's
// cathedral.jpg"; L09/Y09 forecourt: paving, kerb walls, hedges, tree rows,
// urns, fence with gate gap). This module adds the missing third element —
// the cafe-street identity on the two named streets that meet ~48 m east of
// the facade:
//   Phố Nhà Thờ   — streets.json nameIdx 1818, cls 4, 113 m,
//                   (-199,-43)..(-305,-6)
//   Phố Nhà Chung — streets.json nameIdx 1595, cls 4, 305 m,
//                   (-200,280.5)..(-305,-6)
// (assets/osm/streets.json, half-metre delta encoding; both have street
// profiles street_profiles/nha-tho.js + nha-chung.js: 'french' district,
// shop kinds ['cà phê','quần áo'] — the café strip continues what the
// profiles already seed at ground floor.)
// Real-world basis: the Nhà Thờ corner is Old Quarter café country — rows of
// low plastic stools, round tables and parasols along the kerb. No real
// brands/people: stool palette = street.js STOOL_COLORS verbatim
// (0xc8453a/0x2f6ea5/0xd9b23e), parasol tints are plain colours, menu boards
// carry NO text (PC06: web-text blocked).
//
// GEOMETRY SOURCES: cathedral ring centroid (-381.0, 18.1) from
// landmarks.json items['church'].ring (probe2.py replicates fitRect offline:
// len 65.6 × wid 20.9, facade normal (0.862,-0.507), facade mid (-352.7,1.4)).
// Café sets are walked from whichever polyline end is nearer the cathedral —
// for both streets that is the shared junction end (-305,-6) — covering the
// first 95 m ("around it", probe3.py validated placement).
// Set spacing 6.5 m; lateral 1.9 m off the centreline — inside the
// street.js narrow-street corridor (tea tables lat 1.7, stool ring 0.78 →
// reach 2.48; outRoom clamp 2.6 for drawn width < 6.6 m). Drawn carriageway
// here is the OSM default 5 m (neither profile sets roadWidth).
// Guards: a set is dropped when any OTHER named street passes within EDGE m
// (one-time full scan of profiles.streetLines, junction rule = probe3.py),
// when inside the cathedral keep-out circle, or on isWater.
//
// DRAWS: 5 InstancedMeshes (tables / stools / parasols / boards / planters)
// ≤ the +6 cap. chunkGroup skips InstancedMeshes (lod.js). Map-wide static
// glob (buildStreetLamps / Z24 precedent), no unload path.
// COLLIDERS: planter boxes only (rotated AABB, PC04 "solid ground items"
// precedent) — tables/stools/parasols are small walk-over furniture like the
// hf04 tea stalls; boards are thin A-frames (R02 pole precedent: none).
// DETERMINISM: hash01 only, no Math.random (verify.py audits).
import { streetNames, streetLines } from './profiles.js';

const TARGETS = ['Phố Nhà Thờ', 'Phố Nhà Chung'];
const CATH = [-381.0, 18.1]; // landmarks.json items['church'] ring centroid
const CATH_R = 45;           // defensive keep-out (ring max radius ~39 m)
const STEP = 6.5;            // set spacing along the street (m)
const FIRST = 5.0;           // first set from the cathedral-side end
const CAP = 95.0;            // cover the first 95 m of each street
const LAT = 1.9;             // lateral offset from centreline (see header)
const EDGE = 7.0;            // junction guard: other-street distance (m)
const STOOL_COLORS = [0xc8453a, 0x2f6ea5, 0xd9b23e]; // street.js:1137 verbatim
const UMBRELLA = [0xc8453a, 0xe4dcc8, 0x3f7a5a, 0x2f6ea5]; // plain colours
const TABLE_TINTS = [0xd8d2c4, 0xb9b2a2, 0x8a6a48];  // cream / grey / wood

// point + unit direction at arc length d along a polyline (PR11, Z24 origin)
function atDist(pts, d) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
    const L = Math.hypot(dx, dz);
    if (d <= L || i === pts.length - 2) {
      const t = L > 0.001 ? Math.min(1, d / L) : 0;
      return [ax + dx * t, az + dz * t, (L ? dx / L : 1), (L ? dz / L : 0)];
    }
    d -= L;
  }
  return null;
}
function polyLen(pts) {
  let t = 0;
  for (let i = 0; i + 1 < pts.length; i++)
    t += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return t;
}
// deterministic jitter in [0,1) from an integer-ish seed (PR11 verbatim)
function hash01(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// minimal geometry merge (position/normal/uv + optional vertex colour,
// non-indexed) — PR11 mergeSimple extended: when any part carries a colour
// attribute the output does too (untagged parts default to white, so the
// per-instance tint multiplies cleanly onto them).
function vc(THREE, geo, hex) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  const r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, b = (hex & 255) / 255;
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return geo;
}
function mergeSimple(THREE, list) {
  const gs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const hasColor = gs.some((g) => !!g.attributes.color);
  let n = 0;
  for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const col = hasColor ? new Float32Array(n * 3) : null;
  let o = 0;
  for (const g of gs) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (col) {
      if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
      else col.fill(1, o * 3, (o + c) * 3);
    }
    o += c;
    const j = list.indexOf(g);
    if (j < 0) g.dispose(); // toNonIndexed copy — caller keeps owning the original
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}

// ---- geometry builders (all y=0 at ground, origin at item centre) --------
const CYL = (THREE, g, x, y, z) => { g.translate(x, y, z); return g; };

// round café table: enamel top + column + base (hf04 tea_stall ~0.72 m scale)
function tableGeo(THREE) {
  const C = (rt, rb, h, s, x, y, z) =>
    vc(THREE, CYL(THREE, new THREE.CylinderGeometry(rt, rb, h, s), x, y, z), 0xffffff);
  const list = [C(0.375, 0.375, 0.05, 12, 0, 0.70, 0), C(0.05, 0.06, 0.62, 6, 0, 0.365, 0), C(0.20, 0.24, 0.05, 8, 0, 0.025, 0)];
  const out = mergeSimple(THREE, list);
  for (const g of list) g.dispose();
  return out;
}
// low plastic stool (ghế nhựa), street.js tea-stall stool proportions
function stoolGeo(THREE) {
  const C = (rt, rb, h, s, x, y, z) =>
    vc(THREE, CYL(THREE, new THREE.CylinderGeometry(rt, rb, h, s), x, y, z), 0xffffff);
  const list = [C(0.155, 0.17, 0.05, 8, 0, 0.425, 0), C(0.05, 0.065, 0.37, 6, 0, 0.215, 0), C(0.135, 0.155, 0.035, 8, 0, 0.0175, 0)];
  const out = mergeSimple(THREE, list);
  for (const g of list) g.dispose();
  return out;
}
// parasol: dark pole + finial, WHITE open canopy (per-instance tint colours
// only the canopy; DoubleSide material shows it from below)
function parasolGeo(THREE) {
  const B = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const pole = vc(THREE, CYL(THREE, new THREE.CylinderGeometry(0.028, 0.036, 2.30, 6), 0, 1.15, 0), 0x3a3a3a);
  const fin = vc(THREE, CYL(THREE, new THREE.CylinderGeometry(0.022, 0.022, 0.16, 4), 0, 2.62, 0), 0x3a3a3a);
  const can = new THREE.CylinderGeometry(0.05, 1.25, 0.45, 8, 1, true); // openEnded
  can.translate(0, 2.32, 0);
  const list = [pole, fin, can];
  const out = mergeSimple(THREE, list);
  for (const g of list) g.dispose();
  return out;
}
// A-frame menu board: two tilted panels (slate) + wood top bar and feet.
// NO TEXT — PC06 web-text blocked; reads as a café menu stand by shape only.
function boardGeo(THREE) {
  const B = (w, h, d, x, y, z, hex) => {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return vc(THREE, g, hex);
  };
  const pA = new THREE.BoxGeometry(0.55, 0.80, 0.035); pA.rotateX(0.16); pA.translate(0, 0.40, -0.07);
  const pB = new THREE.BoxGeometry(0.55, 0.80, 0.035); pB.rotateX(-0.16); pB.translate(0, 0.40, 0.07);
  vc(THREE, pA, 0x2e4034); vc(THREE, pB, 0x2e4034);
  const list = [pA, pB,
    B(0.60, 0.05, 0.34, 0, 0.79, 0, 0x4a3626),
    B(0.06, 0.05, 0.36, -0.26, 0.025, 0, 0x4a3626),
    B(0.06, 0.05, 0.36, 0.26, 0.025, 0, 0x4a3626)];
  const out = mergeSimple(THREE, list);
  for (const g of list) g.dispose();
  return out;
}
// pavement planter: terracotta box + hedge top (leafA palette family)
function planterGeo(THREE) {
  const B = (w, h, d, x, y, z, hex) => {
    const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return vc(THREE, g, hex);
  };
  const list = [B(0.85, 0.30, 0.36, 0, 0.15, 0, 0x9c5038), B(0.79, 0.26, 0.30, 0, 0.42, 0, 0x3f7a35)];
  const out = mergeSimple(THREE, list);
  for (const g of list) g.dispose();
  return out;
}

export function buildPs04Cafes(THREE, opts) {
  opts = opts || {};
  const isWater = opts.isWater || (() => false);
  const groundY = opts.groundY || (() => 0);
  const colliders = opts.colliders || null;
  const group = new THREE.Group();
  group.name = 'ps04-root';
  const stats = { streets: 0, missing: [], sets: 0, tables: 0, stools: 0, parasols: 0, boards: 0, planters: 0, cols: 0, inst: 0 };
  const names = streetNames() || [];

  // resolve the two target streets -> longest polyline each, walked from the
  // end nearer the cathedral (both are the shared junction end (-305,-6))
  const target = [];
  for (const nm of TARGETS) {
    const ni = names.indexOf(nm);
    if (ni < 0) { stats.missing.push(nm); continue; }
    let pts = null;
    for (const l of streetLines(ni))
      if (l && l.length > 1 && (!pts || polyLen(l) > polyLen(pts))) pts = l;
    if (!pts) { stats.missing.push(nm); continue; }
    const d0 = Math.hypot(pts[0][0] - CATH[0], pts[0][1] - CATH[1]);
    const d1 = Math.hypot(pts[pts.length - 1][0] - CATH[0], pts[pts.length - 1][1] - CATH[1]);
    if (d0 > d1) pts = pts.slice().reverse();
    target.push({ ni, pts, L: polyLen(pts) });
  }
  if (!target.length) {
    group.userData.stats = stats;
    if (typeof window !== 'undefined') window.__ps04 = { state: 'built', counts: stats, group };
    return { group, stats };
  }

  // junction-guard index: every segment of every OTHER named street whose
  // bbox comes within 30 m of a target corridor (one full streetLines pass)
  const tset = new Set(target.map((t) => t.ni));
  const boxes = target.map((t) => {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of t.pts) {
      if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0];
      if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1];
    }
    return [x0 - 30, z0 - 30, x1 + 30, z1 + 30];
  });
  const near = [];
  for (let ni = 0; ni < names.length; ni++) {
    if (tset.has(ni)) continue;
    for (const pts of streetLines(ni)) {
      for (let i = 0; i + 1 < pts.length; i++) {
        const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
        const sx0 = ax < bx ? ax : bx, sx1 = ax < bx ? bx : ax;
        const sz0 = az < bz ? az : bz, sz1 = az < bz ? bz : az;
        for (const bb of boxes)
          if (sx1 >= bb[0] && sx0 <= bb[2] && sz1 >= bb[1] && sz0 <= bb[3]) { near.push([ax, az, bx, bz]); break; }
      }
    }
  }
  const dSeg = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az;
    const L2 = dx * dx + dz * dz;
    let t = L2 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(px - ax - dx * t, pz - az - dz * t);
  };
  const occ = [];
  const take = (x, z, r) => {
    const r2 = r * r;
    for (const o of occ) { const dx = o[0] - x, dz = o[1] - z; if (dx * dx + dz * dz < r2) return false; }
    occ.push([x, z]); return true;
  };

  const tables = [], stools = [], umbs = [], boards = [], planters = [];
  let sideRun = 0, side = 1, kk = 0;
  for (const t of target) {
    const cap = Math.min(t.L - 6, CAP);
    let s = FIRST;
    while (s < cap) {
      const at = atDist(t.pts, s);
      if (!at) break;
      const cx = at[0], cz = at[1], tx = at[2], tz = at[3];
      if (sideRun <= 0) { // café rows run along one side for 3-5 sets
        side = hash01(t.ni * 7.7 + kk * 3.1) < 0.5 ? 1 : -1;
        sideRun = 3 + Math.floor(hash01(t.ni * 3.3 + kk * 5.9) * 3);
      }
      sideRun--;
      const lat = side * LAT;
      const jit = (hash01(t.ni * 11.9 + kk * 17.3) - 0.5) * 0.8;
      const x = cx + tx * jit - tz * lat;
      const z = cz + tz * jit + tx * lat;
      kk++;
      let bad = Math.hypot(x - CATH[0], z - CATH[1]) < CATH_R || isWater(x, z);
      if (!bad)
        for (const sg of near)
          if (dSeg(x, z, sg[0], sg[1], sg[2], sg[3]) < EDGE) { bad = true; break; }
      if (bad || !take(x, z, 2.3)) { s += STEP; continue; }
      const y = groundY(x, z);
      tables.push([x, y, z, Math.atan2(tx, tz), Math.floor(hash01(t.ni * 5.1 + kk * 23.7) * TABLE_TINTS.length) % TABLE_TINTS.length]);
      const ns = 3 + Math.floor(hash01(t.ni * 1.7 + kk * 29.1) * 3);
      const base = Math.floor(hash01(kk * 3.9 + t.ni) * 3) % 3;
      for (let q = 0; q < ns; q++) {
        const a = (q / ns) * Math.PI * 2 + (hash01(kk * 7.9 + q * 3.7) - 0.5) * 0.9;
        stools.push([x + Math.cos(a) * 0.55, y, z + Math.sin(a) * 0.55,
          hash01(kk * 11.3 + q * 5.1) * 6.283, (base + q) % 3]);
      }
      if (hash01(t.ni * 2.3 + kk * 41.7) < 0.45)
        umbs.push([x, y, z, hash01(kk * 13.9 + t.ni) * 6.283,
          Math.floor(hash01(kk * 23.1 + t.ni * 4.4) * UMBRELLA.length) % UMBRELLA.length]);
      if (hash01(kk * 31.7 + t.ni * 6.1) < 0.85) { // menu board 1.2 m along
        const ba = atDist(t.pts, s + 1.2);
        if (ba) {
          const bx = ba[0] - ba[3] * lat, bz = ba[1] + ba[2] * lat;
          if (take(bx, bz, 0.9))
            boards.push([bx, groundY(bx, bz), bz, Math.atan2(side * ba[3], -side * ba[2])]);
        }
      }
      const pa = atDist(t.pts, s + STEP * 0.5); // planter between sets
      if (pa) {
        const px = pa[0] - pa[3] * lat, pz = pa[1] + pa[2] * lat;
        if (take(px, pz, 1.1)) {
          const pyaw = Math.atan2(-pa[2], pa[3]); // long axis along the street
          const py = groundY(px, pz);
          planters.push([px, py, pz, pyaw]);
          if (colliders && colliders.add) {
            const c = Math.abs(Math.cos(pyaw)), sn = Math.abs(Math.sin(pyaw));
            const ex = 0.45 * c + 0.20 * sn, ez = 0.45 * sn + 0.20 * c;
            colliders.add([px - ex, py, pz - ez], [px + ex, py + 0.55, pz + ez]);
            stats.cols++;
          }
        }
      }
      stats.sets++;
      s += STEP;
    }
    stats.streets++;
  }

  // ---- 5 InstancedMeshes (draws = 5 <= +6 cap) ---------------------------
  stats.tables = tables.length;
  stats.stools = stools.length;
  stats.parasols = umbs.length;
  stats.boards = boards.length;
  stats.planters = planters.length;
  stats.inst = stats.tables + stats.stools + stats.parasols + stats.boards + stats.planters;

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler();
  const ONE = new THREE.Vector3(1, 1, 1), PV = new THREE.Vector3(), COL = new THREE.Color();
  const matV = (rough, extra) =>
    new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, vertexColors: true, roughness: rough, metalness: 0 }, extra));
  const mkIM = (name, geo, mat, items, tintArr) => {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length));
    im.name = name;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      EU.set(0, it[3], 0); Q.setFromEuler(EU); PV.set(it[0], it[1], it[2]);
      M4.compose(PV, Q, ONE);
      im.setMatrixAt(i, M4);
      if (tintArr) im.setColorAt(i, COL.setHex(tintArr[it[4]]));
    }
    im.count = items.length;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.instanceMatrix.needsUpdate = true;
    group.add(im);
    return im;
  };
  mkIM('ps04-tables', tableGeo(THREE), matV(0.55, { metalness: 0.05 }), tables, TABLE_TINTS);
  mkIM('ps04-stools', stoolGeo(THREE), matV(0.85), stools, STOOL_COLORS);
  mkIM('ps04-parasols', parasolGeo(THREE), matV(0.9, { side: THREE.DoubleSide }), umbs, UMBRELLA);
  mkIM('ps04-boards', boardGeo(THREE), matV(0.8), boards, null);
  mkIM('ps04-planters', planterGeo(THREE), matV(0.95), planters, null);

  group.userData.stats = stats;
  if (typeof window !== 'undefined') window.__ps04 = { state: 'built', counts: stats, group };
  return { group, stats };
}
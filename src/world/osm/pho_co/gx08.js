// gx08.js — GX08 (WAVE 73): Lương Ngọc Quyến beer-street NIGHT, đợt 2.
// SCOPE — the gap PQ05 leaves on LNQ: probe of PQ05.json shows 0 lanterns /
// 0 bulbs / 0 wires within 60 m of the LNQ corridor (its Ta Hien/Hàng Mã
// strings stop west of the Tạ Hiện junction), and GD01/GD02 (Ta Hien beer
// props) are NOT merged at this tip. GX08 therefore owns, at the OSM polyline
// of names[1763] 'Phố Lương Ngọc Quyến' (w=4, assets/osm/streets.json):
//   * dense plastic-stool + low-table clusters on BOTH shoulders (offset
//     2.6-5.2 m from centreline) with a clear walking channel down the middle
//     (GD02 convention), seated sippers + standers as blocky figures;
//   * beer crates + open bottles by the tables;
//   * bulb-string catenaries ACROSS the street + paper lanterns (y 2.7-3.2) —
//     night-only brightness via tick, wires stay dark by day;
//   * illuminated shop signs with INVENTED names (no real people/brands) on
//     wall-flush plates y 2.68-3.2 (PQ05 sign band), flicker modes like pq05;
//   * 1F awnings over the doorways.
// NO facade/wall geometry, NO colliders (props are small, channel kept clear;
// PQ05/GD02 precedent). Data: assets/osm/pho_co/GX08.json (generated off the
// OSM polyline; deterministic seed 0x6A08). Draws: 3 merged meshes
// (prop / light / sign) within the registry BUDGET=6 cap. Census: window.__gx08.
// Registry: pho_co/index.js — ONE import line ('./gx08.js') added there.
import { registerPhoCo } from './index.js';
import { SKIN_TONES, SHIRT_COLORS, PANTS_COLORS } from '../../35_chars.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const AREA = { x: 47, z: -661, r: 230 }; // LNQ corridor midpoint + half-length
const OPEN_A = 0.02, OPEN_B = 0.54;      // pq05 convention: day window of dayT
// Invented shop names (task rule: no real people / no real brands).
const SIGN_NAMES = ['BIA TƯƠI GÓC 49', 'QUÁN NHẬU ĐÈN VÀNG', 'CÀ PHÊ 53B',
                    'BIA HƠI ĐÊM NGUYỆT', 'NHÀ BẾP 22', 'QUÁN CƠM NHỎ 07'];
const PLATE_OF_NAME = [0, 1, 2, 3, 0, 1]; // yellow / red / blue / black plates
const DAYC = [0.10, 0.10, 0.13];          // unlit plate / dimmed light by day
// Photo-derived palettes (PHIEU_GX08.txt hex): stools, wood, awnings, crates,
// lanterns, bulbs.
const STOOL_C = [[0.78, 0.16, 0.16], [0.95, 0.76, 0.0], [0.12, 0.39, 0.78], [0.18, 0.49, 0.20]];
const WOOD_C = [[0.55, 0.35, 0.17], [0.42, 0.26, 0.13]];
const AWN_C = [[0.18, 0.49, 0.20], [0.08, 0.40, 0.75], [0.72, 0.11, 0.11], [0.85, 0.78, 0.62]];
const CRATE_C = [[0.10, 0.45, 0.20], [0.10, 0.35, 0.65]];
const BOTTLE_C = [0.12, 0.30, 0.10];
const LANT_C = [[0.80, 0.12, 0.10], [0.90, 0.35, 0.55], [0.95, 0.75, 0.15]];
const BULB_C = [[1.0, 0.85, 0.55], [1.0, 0.65, 0.35], [0.65, 1.0, 0.60]];
const WIRE_C = [0.09, 0.08, 0.07];

const DBG = (typeof window !== 'undefined')
  ? (window.__gx08 = { state: 'init', errors: [], counts: null, draws: 3 })
  : null;

// Deferred registration (pq05 pattern): hoisted imports run this body before
// the registry body; queueMicrotask keeps it TDZ-safe.
const MOD = { id: 'GX08', area: AREA, build };
if (typeof queueMicrotask === 'function') queueMicrotask(() => { try { registerPhoCo(MOD); } catch (e) { if (DBG) DBG.errors.push('reg:' + e.message); } });
else if (typeof setTimeout === 'function') setTimeout(() => registerPhoCo(MOD), 0);

let MATS = null, LIGHT = null, SIGN = null, NIGHT_ON = null;
const hex2 = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const pick = (arr, i) => arr[((i | 0) % arr.length + arr.length) % arr.length];

function signDraw(txt, bg) { return (g, cell, cx, cy) => {
  g.save(); g.translate(cx, cy);
  g.fillStyle = bg; g.fillRect(0, 0, cell, cell);
  g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 10; g.strokeRect(5, 5, cell - 10, cell - 10);
  let fs = 52; g.font = 'bold ' + fs + 'px sans-serif';
  while (g.measureText(txt).width > cell - 36 && fs > 14) { fs -= 4; g.font = 'bold ' + fs + 'px sans-serif'; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#ffffff'; g.shadowBlur = 12; g.fillStyle = '#ffffff';
  g.fillText(txt, cell / 2, cell / 2); g.fillText(txt, cell / 2, cell / 2);
  g.restore();
}; }

function ensureMats(ctx) {
  if (MATS) return MATS;
  const THREE = ctx.THREE;
  const atlas = ctx.atlas || null;
  let cells = null;
  if (atlas && typeof atlas.alloc === 'function') {
    const bg = ['#DAA520', '#B71C1C', '#0D47A1', '#141416'];
    cells = SIGN_NAMES.map((t, i) => atlas.alloc(signDraw(t, bg[PLATE_OF_NAME[i]])) || null);
  }
  MATS = {
    prop: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    sign: (cells && cells[0] && atlas.material)
      ? atlas.material()
      : new THREE.MeshBasicMaterial({ color: 0x2a2a2e, toneMapped: false }),
    signUV: !!(cells && cells[0]),
    cells,
  };
  return MATS;
}

// ---- geometry accumulation (vertex-coloured boxes / planes, merged later) ----
function tint(THREE, g, c) {
  const n = g.attributes.position.count;
  const ca = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { ca[i * 3] = c[0]; ca[i * 3 + 1] = c[1]; ca[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(ca, 3));
  return g;
}
function part(THREE, arr, sx, sy, sz, lx, ly, lz, x, y, z, ry, c, rx) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rx) g.rotateX(rx);
  g.translate(lx, ly, lz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  arr.push(tint(THREE, g, c));
}
function seg(THREE, arr, a, b, th, c) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const L = Math.hypot(dx, dy, dz) || 0.001;
  const g = new THREE.BoxGeometry(th, th, L);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1), new THREE.Vector3(dx / L, dy / L, dz / L));
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q,
    new THREE.Vector3(1, 1, 1)));
  arr.push(tint(THREE, g, c));
}
function addStool(THREE, arr, s) {
  const c = pick(STOOL_C, s[3]);
  for (const ox of [-0.12, 0.12]) for (const oz of [-0.12, 0.12])
    part(THREE, arr, 0.035, 0.42, 0.035, ox, 0.21, oz, s[0], 0, s[1], s[2], c);
  part(THREE, arr, 0.32, 0.05, 0.32, 0, 0.44, 0, s[0], 0, s[1], s[2], c);
}
function addTable(THREE, arr, t) {
  const c = pick(WOOD_C, t[3]);
  for (const ox of [-0.26, 0.26]) for (const oz of [-0.26, 0.26])
    part(THREE, arr, 0.045, 0.60, 0.045, ox, 0.30, oz, t[0], 0, t[1], t[2], c);
  part(THREE, arr, 0.62, 0.05, 0.62, 0, 0.60, 0, t[0], 0, t[1], t[2], c);
}
function addFig(THREE, arr, f) {
  const shirt = hex2(pick(SHIRT_COLORS, f[4])), pants = hex2(pick(PANTS_COLORS, f[5])),
        skin = hex2(pick(SKIN_TONES, f[6]));
  if (f[3] === 0) { // seated on a stool: thighs forward, shins down
    part(THREE, arr, 0.26, 0.13, 0.30, 0, 0.46, 0.10, f[0], 0, f[1], f[2], pants);
    part(THREE, arr, 0.09, 0.40, 0.09, -0.08, 0.23, 0.22, f[0], 0, f[1], f[2], pants);
    part(THREE, arr, 0.09, 0.40, 0.09, 0.08, 0.23, 0.22, f[0], 0, f[1], f[2], pants);
    part(THREE, arr, 0.28, 0.16, 0.20, 0, 0.52, -0.02, f[0], 0, f[1], f[2], pants);
    part(THREE, arr, 0.30, 0.44, 0.18, 0, 0.82, -0.02, f[0], 0, f[1], f[2], shirt);
    part(THREE, arr, 0.16, 0.18, 0.16, 0, 1.14, -0.02, f[0], 0, f[1], f[2], skin);
  } else { // stander by a doorway
    part(THREE, arr, 0.10, 0.80, 0.10, -0.08, 0.40, 0, f[0], 0, f[1], f[2], pants);
    part(THREE, arr, 0.10, 0.80, 0.10, 0.08, 0.40, 0, f[0], 0, f[1], f[2], pants);
    part(THREE, arr, 0.30, 0.50, 0.18, 0, 1.05, 0, f[0], 0, f[1], f[2], shirt);
    part(THREE, arr, 0.16, 0.18, 0.16, 0, 1.42, 0, f[0], 0, f[1], f[2], skin);
  }
}
function addCrate(THREE, arr, k) {
  const c = pick(CRATE_C, k[3]);
  part(THREE, arr, 0.40, 0.06, 0.30, 0, 0.03, 0, k[0], 0, k[1], k[2], c);
  part(THREE, arr, 0.40, 0.26, 0.03, 0, 0.16, 0.14, k[0], 0, k[1], k[2], c);
  part(THREE, arr, 0.40, 0.26, 0.03, 0, 0.16, -0.14, k[0], 0, k[1], k[2], c);
  part(THREE, arr, 0.03, 0.26, 0.30, 0.19, 0.16, 0, k[0], 0, k[1], k[2], c);
  part(THREE, arr, 0.03, 0.26, 0.30, -0.19, 0.16, 0, k[0], 0, k[1], k[2], c);
  part(THREE, arr, 0.045, 0.18, 0.045, -0.10, 0.30, 0, k[0], 0, k[1], k[2], BOTTLE_C);
  part(THREE, arr, 0.045, 0.20, 0.045, 0, 0.32, 0.05, k[0], 0, k[1], k[2], BOTTLE_C);
  part(THREE, arr, 0.045, 0.18, 0.045, 0.10, 0.30, -0.05, k[0], 0, k[1], k[2], BOTTLE_C);
}
function addAwning(THREE, arr, a) {
  part(THREE, arr, a[3], 0.05, 1.5, 0, 2.5, 0, a[0], 0, a[1], a[2], pick(AWN_C, a[4]), -0.32);
}

// neon flicker modes (pq05 copy): 0 steady breathe, 1 hard stutter, 2 dropouts
function flickK(t, mode) {
  if (mode === 0) return 0.9 + 0.1 * Math.sin(t * 1.7);
  if (mode === 1) return (Math.sin(t * 11.0) + Math.sin(t * 17.3)) > -1.2 ? 0.95 : 0.30;
  const s = Math.sin(t * 0.9) * Math.sin(t * 7.7);
  return s > 0.6 ? 0.35 : 0.85 + 0.15 * Math.sin(t * 23.0);
}
function tick(t) {
  if (!LIGHT || !SIGN) return; // data not landed yet
  const GH = (typeof window !== 'undefined') ? window.GH : null;
  const dayT = (GH && GH.state && typeof GH.state.dayT === 'number') ? GH.state.dayT : ((t / 900) % 1);
  const night = !(dayT >= OPEN_A && dayT <= OPEN_B);
  const la = LIGHT.attr.array;
  if (night) la.set(LIGHT.base);
  else if (NIGHT_ON !== false) { for (let i = 0; i < la.length; i += 3) { la[i] = DAYC[0]; la[i + 1] = DAYC[1]; la[i + 2] = DAYC[2]; } }
  LIGHT.attr.needsUpdate = true;
  const sa = SIGN.attr.array;
  if (night) {
    for (const s of SIGN.verts) {
      const k = flickK(t, s.flk);
      for (let v = 0; v < 4; v++) {
        const o = (s.i0 + v) * 3;
        sa[o] = s.col[0] * k; sa[o + 1] = s.col[1] * k; sa[o + 2] = s.col[2] * k;
      }
    }
  } else if (NIGHT_ON !== false) {
    for (let i = 0; i < sa.length; i += 3) { sa[i] = DAYC[0]; sa[i + 1] = DAYC[1]; sa[i + 2] = DAYC[2]; }
  }
  SIGN.attr.needsUpdate = true;
  NIGHT_ON = night;
}

function remapUV(g, c) { // PlaneGeometry uv 0..1 -> atlas cell rect (pq05 copy)
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, c.u0 + uv.getX(i) * (c.u1 - c.u0), c.v0 + uv.getY(i) * (c.v1 - c.v0));
  uv.needsUpdate = true;
}

function build(ctx) {
  const THREE = ctx.THREE;
  const M = ensureMats(ctx);
  const group = new THREE.Group();
  group.name = 'GX08';
  const geos = [];
  ctx.load('pho_co/GX08.json').then((D) => {
    if (!group.parent) return; // unloaded before data landed — abort, no leak
    if (!D || !Array.isArray(D.stools)) throw new Error('GX08: bad data');
    // ---- D1: props (stools/tables/figures/crates/awnings), 1 merged mesh ----
    const P = [];
    for (const s of D.stools) addStool(THREE, P, s);
    for (const t of D.tables) addTable(THREE, P, t);
    for (const f of D.figs) addFig(THREE, P, f);
    for (const k of D.crates) addCrate(THREE, P, k);
    for (const a of D.awns) addAwning(THREE, P, a);
    if (P.length) {
      const gP = mergeGeometries(P, false);
      P.forEach((g) => g.dispose());
      geos.push(gP);
      const mP = new THREE.Mesh(gP, M.prop);
      mP.frustumCulled = false;
      group.add(mP);
    }
    // ---- D2: airborne light (wires dark, bulbs/lanterns bright; day-dim via tick) ----
    const L = [];
    for (const w of D.strings) for (let i = 0; i + 1 < w.length; i++) seg(THREE, L, w[i], w[i + 1], 0.02, WIRE_C);
    for (const b of D.bulbs) part(THREE, L, 0.07, 0.09, 0.07, 0, 0, 0, b[0], b[1], b[2], 0, pick(BULB_C, b[3]));
    for (const ln of D.lanterns) {
      part(THREE, L, 0.20, 0.26, 0.20, 0, 0, 0, ln[0], ln[1], ln[2], 0, pick(LANT_C, ln[3]));
      part(THREE, L, 0.10, 0.06, 0.10, 0, 0.16, 0, ln[0], ln[1], ln[2], 0, [0.9, 0.75, 0.2]);
    }
    if (L.length) {
      const gL = mergeGeometries(L, false);
      L.forEach((g) => g.dispose());
      geos.push(gL);
      const mL = new THREE.Mesh(gL, M.light);
      mL.frustumCulled = false;
      group.add(mL);
      LIGHT = { attr: gL.attributes.color, base: gL.attributes.color.array.slice() };
    }
    // ---- D3: invented-name shop signs on atlas cells, wall-flush y 2.68-3.2 ----
    if (M.signUV) {
      const S = [];
      const verts = [];
      D.signs.forEach((s, i) => {
        const g = new THREE.PlaneGeometry(1.7, 0.55);
        const cell = M.cells[s[4] % M.cells.length];
        if (cell) remapUV(g, cell);
        g.rotateY(Math.PI / 2 - s[3]); // plane +z -> facade normal (pq05 yawToTheta)
        g.translate(s[0], s[1], s[2]);
        tint(THREE, g, [1, 1, 1]);
        verts.push({ i0: i * 4, col: [1, 1, 1], flk: s[6] | 0 });
        S.push(g);
      });
      const gS = mergeGeometries(S, false);
      S.forEach((g) => g.dispose());
      geos.push(gS);
      const mS = new THREE.Mesh(gS, M.sign);
      mS.frustumCulled = false;
      group.add(mS);
      SIGN = { attr: gS.attributes.color, verts };
    }
    if (DBG) { DBG.counts = D.stats; DBG.state = 'ready'; }
  }).catch((e) => {
    if (DBG) { DBG.errors.push(String((e && e.message) || e)); DBG.state = 'error'; }
  });
  return { group, cols: [], draws: 3, geos, tick };
}
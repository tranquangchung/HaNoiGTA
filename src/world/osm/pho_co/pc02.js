// pc02.js — PC02 (WAVE 18): tube house facades, Old Quarter (Phố Cổ).
// Task (BACKLOG.md:395): 8-10 real facade types on tube houses — old tiled
// 1-2 storey with loft shutter, French-era stucco with balustrade, 1980s
// concrete with grille, narrow 4-5 storey with glass; ochre/cream/green paint,
// moss and rain stains, wooden louvre shutters, house numbers; varied width,
// uneven roof line.
// Data: assets/osm/pho_co/PC02.json — 5007 street-facing facade units baked
// offline (claim dir: bake_pc02.mjs + gen_pc02_json.mjs) by replicating the
// play-v7+ZP02 houses.js buildOne unit loop bit-identically (real
// applyTileZoning/tubePlan/profiles/fixOverlaps/mulberry32), so unit widths,
// floor counts and facade planes match the runtime house pass exactly. Units
// whose protruded footprint touched a roadway (width/2 + 0.25 m, midpoint +
// both corners) were dropped at bake time (1033 units) -> nothing here can sit
// on the road. 10-type catalog + 17 curated per-street era mixes live in the
// JSON (street facts: REF_NOTES_phoco.md §3, cn.bing/weserv-verified
// 2026-12-11: OQ frontages 3-5 m, 3-6 storeys, floor ~3.2-3.5 m, ochre/cream/
// pale moss-green/earth-brown paint, peeling + rain stains). Invented shop
// character only; no real people or brands.
// Draw calls: 6 InstancedMeshes max (shutter, grille, glass, balustrade, trim
// band, decals+numbers) = exactly the budget; visible=false while empty.
// Atlas: 4 of 64 cells (wood / metal-stone-glass / weathering / numbers),
// approved in PC01 done.txt (2026-12-11 atlas bump 16->64).
// Colliders: NONE — every part is wall-mounted (max protrusion 0.17 m) or
// above the roofline; nothing floor-standing, no doorway or pavement blocked.
// Registration is deferred one microtask: this file's static import is
// hoisted BEFORE pho_co/index.js's own body runs, so calling registerPhoCo
// (which touches the registry-body `const MODS`) synchronously at top level
// would hit a TDZ ReferenceError. queueMicrotask runs after module eval.
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../core/00_const.js';

const FLOOR = 3.3, SHOP_H = 3.2; // same constants as houses.js
const MAXP = 0.17;               // max protrusion from the facade plane (m)

// ---- atlas cell painters (canvas 2D, 256 px cells; g is clipped to the cell) ----
function drawWood(g, cell, cx, cy) {
  const r = mulberry32(20261211);
  g.fillStyle = '#7a5a3a'; g.fillRect(cx, cy, cell, cell);
  for (let i = 0; i < 46; i++) { // vertical grain
    g.strokeStyle = r() < 0.5 ? 'rgba(60,40,22,0.35)' : 'rgba(150,116,74,0.3)';
    g.lineWidth = 1 + r() * 2; const x = cx + r() * cell;
    g.beginPath(); g.moveTo(x, cy); g.lineTo(x + (r() - 0.5) * 8, cy + cell); g.stroke();
  }
  for (let k = 0; k < 4; k++) { // louvre shadow bands (align with geometry slats)
    const y = cy + cell * (0.26 + k * 0.16);
    g.fillStyle = 'rgba(35,22,10,0.55)'; g.fillRect(cx, y, cell, 5);
    g.fillStyle = 'rgba(190,150,100,0.4)'; g.fillRect(cx, y + 5, cell, 3);
  }
}
function drawMetal(g, cell, cx, cy) { // 2x2 quadrants: steel | stone / glass | concrete
  const h = cell / 2, r = mulberry32(770311);
  const q = (qx, qy, base, fn) => {
    g.save(); g.beginPath(); g.rect(cx + qx * h, cy + qy * h, h, h); g.clip();
    g.fillStyle = base; g.fillRect(cx + qx * h, cy + qy * h, h, h); fn(cx + qx * h, cy + qy * h);
    g.restore();
  };
  q(0, 0, '#5a5e64', (x, y) => { // painted steel: sheen + wear specks
    const gr = g.createLinearGradient(x, y, x + h, y);
    gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(255,255,255,0.08)');
    g.fillStyle = gr; g.fillRect(x, y, h, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? 'rgba(140,90,50,0.4)' : 'rgba(200,205,210,0.3)'; g.fillRect(x + r() * h, y + r() * h, 1 + r() * 2, 1 + r() * 2); }
  });
  q(1, 0, '#d8d2c0', (x, y) => { // stone/stucco: noise + molding lines
    for (let i = 0; i < 260; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,112,96,0.16)' : 'rgba(255,252,240,0.2)'; g.fillRect(x + r() * h, y + r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.fillStyle = 'rgba(100,92,78,0.3)'; g.fillRect(x, y + h * 0.3, h, 2); g.fillRect(x, y + h * 0.7, h, 2);
  });
  q(0, 1, '#31414f', (x, y) => { // glass: sky gradient + diagonal highlight
    const gr = g.createLinearGradient(x, y, x, y + h);
    gr.addColorStop(0, '#4a5d6e'); gr.addColorStop(1, '#22303c');
    g.fillStyle = gr; g.fillRect(x, y, h, h);
    g.strokeStyle = 'rgba(220,235,245,0.30)'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(x - 10, y + h * 0.8); g.lineTo(x + h * 0.7, y - 10); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(x + h * 0.3, y + h + 10); g.lineTo(x + h + 10, y + h * 0.2); g.stroke();
  });
  q(1, 1, '#b0aca0', (x, y) => { // bare concrete
    for (let i = 0; i < 200; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,88,80,0.18)' : 'rgba(230,228,220,0.16)'; g.fillRect(x + r() * h, y + r() * h, 1 + r() * 3, 1 + r() * 2); }
  });
}
function drawWeather(g, cell, cx, cy) { // 3 vertical strips: moss | rain | peel (alpha)
  const w3 = cell / 3, r = mulberry32(424242);
  g.save(); g.beginPath(); g.rect(cx, cy, w3, cell); g.clip(); // moss: speckle blobs, denser low
  for (let i = 0; i < 90; i++) {
    const y = cy + cell * (0.15 + 0.85 * r() * r());
    g.fillStyle = r() < 0.5 ? 'rgba(90,107,58,0.75)' : 'rgba(70,92,46,0.7)';
    g.beginPath(); g.arc(cx + r() * w3, y, 2 + r() * 7, 0, 7); g.fill();
  }
  g.restore();
  g.save(); g.beginPath(); g.rect(cx + w3, cy, w3, cell); g.clip(); // rain: vertical streaks
  for (let i = 0; i < 9; i++) {
    const x = cx + w3 + 4 + r() * (w3 - 8), sw = 3 + r() * 4;
    const gr = g.createLinearGradient(0, cy, 0, cy + cell);
    gr.addColorStop(0, 'rgba(58,54,48,0.05)'); gr.addColorStop(0.25, 'rgba(58,54,48,0.5)'); gr.addColorStop(1, 'rgba(40,37,32,0.65)');
    g.fillStyle = gr; g.fillRect(x, cy, sw, cell);
  }
  g.restore();
  g.save(); g.beginPath(); g.rect(cx + 2 * w3, cy, w3, cell); g.clip(); // peel: exposed mortar patch
  const px = cx + 2 * w3;
  g.fillStyle = '#9a9284'; g.beginPath();
  g.moveTo(px + w3 * 0.5, cy + cell * 0.08);
  for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2; const rr = w3 * (0.3 + r() * 0.16); g.lineTo(px + w3 * 0.5 + Math.cos(t) * rr, cy + cell * 0.5 + Math.sin(t) * rr * 1.1); }
  g.closePath(); g.fill();
  for (let i = 0; i < 26; i++) { // ochre paint chips around the edge
    const t = r() * Math.PI * 2, rr = w3 * (0.32 + r() * 0.14);
    g.fillStyle = r() < 0.5 ? '#b08d4f' : '#c9a35f';
    g.fillRect(px + w3 * 0.5 + Math.cos(t) * rr, cy + cell * 0.5 + Math.sin(t) * rr, 2 + r() * 4, 2 + r() * 4);
  }
  g.restore();
}
function drawNums(g, cell, cx, cy) { // digit strip (5x2 of 40x60) + enamel plate (96x118)
  const r = mulberry32(99117);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 44px Georgia, serif';
  for (let d = 0; d < 10; d++) {
    const x = cx + (d % 5) * 40 + 20, y = cy + ((d / 5) | 0) * 60 + 31;
    g.fillStyle = 'rgba(40,38,32,0.55)'; g.fillText(String(d), x + 1.5, y + 1.5);
    g.fillStyle = '#ece8dc'; g.fillText(String(d), x, y);
  }
  const px = cx + 4, py = cy + 134, pw = 96, ph = 118; // plate: blue enamel + border
  g.fillStyle = '#1e3a6e'; g.beginPath();
  g.moveTo(px + 8, py); g.lineTo(px + pw - 8, py); g.quadraticCurveTo(px + pw, py, px + pw, py + 8);
  g.lineTo(px + pw, py + ph - 8); g.quadraticCurveTo(px + pw, py + ph, px + pw - 8, py + ph);
  g.lineTo(px + 8, py + ph); g.quadraticCurveTo(px, py + ph, px, py + ph - 8);
  g.lineTo(px, py + 8); g.quadraticCurveTo(px, py, px + 8, py); g.closePath(); g.fill();
  g.strokeStyle = '#d8d2c0'; g.lineWidth = 3; g.strokeRect(px + 6, py + 6, pw - 12, ph - 12);
  for (let i = 0; i < 24; i++) { g.fillStyle = 'rgba(200,196,180,0.25)'; g.fillRect(px + r() * pw, py + r() * ph, 1 + r() * 2, 1 + r() * 2); }
}

// ---- UV helpers: cell rect + sub-rect fractions (fy from TOP of the cell) ----
function sub(rc, fx, fy, fw, fh) {
  const du = rc.u1 - rc.u0, dv = rc.v1 - rc.v0;
  return { u0: rc.u0 + fx * du, v0: rc.v1 - (fy + fh) * dv, u1: rc.u0 + (fx + fw) * du, v1: rc.v1 - fy * dv };
}
function mapUV(geo, r) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    uv.setXY(i, r.u0 + u * (r.u1 - r.u0), r.v0 + v * (r.v1 - r.v0));
  }
  uv.needsUpdate = true;
}
function white(T, geo) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3).fill(1);
  geo.setAttribute('color', new T.BufferAttribute(a, 3));
  return geo;
}
function box(T, w, h, d, x, y, z, r) {
  const g = new T.BoxGeometry(w, h, d);
  mapUV(g, r); white(T, g); g.translate(x, y, z || 0);
  return g;
}
const M = (...gs) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)), false);

// part geometries are UNIT (1x1x1 envelope, centred); instances scale per part.
function geoShutter(T, rWood) { // frame + 4 louvre slats
  const gs = [box(T, 0.12, 1, 1, -0.44, 0, 0, rWood), box(T, 0.12, 1, 1, 0.44, 0, 0, rWood),
    box(T, 0.76, 0.14, 1, 0, 0.43, 0, rWood), box(T, 0.76, 0.14, 1, 0, -0.43, 0, rWood)];
  for (let k = 0; k < 4; k++) gs.push(box(T, 0.76, 0.1, 0.8, 0, -0.24 + k * 0.16, 0.1, rWood));
  return M(...gs);
}
function geoGrille(T, rSteel) {
  const gs = [box(T, 0.09, 1, 1, -0.455, 0, 0, rSteel), box(T, 0.09, 1, 1, 0.455, 0, 0, rSteel),
    box(T, 0.82, 0.09, 1, 0, 0.455, 0, rSteel), box(T, 0.82, 0.09, 1, 0, -0.455, 0, rSteel)];
  for (const x of [-0.25, 0, 0.25]) gs.push(box(T, 0.045, 0.82, 0.7, x, 0, 0.15, rSteel));
  gs.push(box(T, 0.82, 0.05, 0.7, 0, 0, 0.15, rSteel));
  return M(...gs);
}
function geoGlass(T, rSteel, rGlass) { // frame + recessed pane
  return M(box(T, 0.08, 1, 1, -0.46, 0, 0, rSteel), box(T, 0.08, 1, 1, 0.46, 0, 0, rSteel),
    box(T, 0.84, 0.09, 1, 0, 0.455, 0, rSteel), box(T, 0.84, 0.09, 1, 0, -0.455, 0, rSteel),
    box(T, 0.84, 0.82, 0.4, 0, 0, -0.25, rGlass));
}
function geoBalustrade(T, rStone) { // 2 rails + 5 balusters
  const gs = [box(T, 1, 0.12, 1, 0, 0.44, 0, rStone), box(T, 1, 0.12, 1, 0, -0.44, 0, rStone)];
  for (const x of [-0.4, -0.2, 0, 0.2, 0.4]) gs.push(box(T, 0.09, 0.76, 0.6, x, 0, 0, rStone));
  return M(...gs);
}

// ---- data preload (direct fetch: registry loadPhoCoData would TDZ-crash at top level) ----
let DATA = null;
const READY = fetch('assets/osm/pho_co/PC02.json')
  .then((r) => r.json())
  .then((d) => { DATA = d; })
  .catch((e) => { const E = window.__phoco && window.__phoco.errors; if (E) E.push('pc02 fetch: ' + e); });

// ---- layout: JSON unit records -> per-family instance lists (plain data) ----
function layout(data, R) {
  const L = { sh: [], gr: [], gl: [], bal: [], tr: [], dec: [] };
  const tmap = new Map(data.types.map((t) => [t.id, t]));
  for (const rec of data.units) {
    const fx = rec[0], fz = rec[1], yaw = rec[2], w = rec[3], H = rec[4], fl = rec[5], seed = rec[7];
    const ty = tmap.get(rec[8]); if (!ty) continue;
    const ur = mulberry32(seed | 0);
    const nx = Math.sin(yaw), nz = Math.cos(yaw);   // outward facade normal
    const ux = Math.cos(yaw), uz = -Math.sin(yaw);  // facade tangent
    const tint = ty.tint[(ur() * ty.tint.length) | 0];
    const j = () => 0.88 + ur() * 0.24;
    const put = (k, along, y, off, sx, sy, sz, c, jj, r) => {
      const e = { x: fx + ux * along + nx * off, y, z: fz + uz * along + nz * off, yaw, sx, sy, sz, c, j: jj };
      if (r) e.r = r;
      L[k].push(e);
    };
    const p = ty.parts, rows = fl - 1; // window rows above the shopfront
    const nC = Math.max(1, Math.min(3, Math.floor((w - 0.7) / 1.55)));
    const sp = (w - 0.7) / nC, ww = Math.min(1.35, Math.max(0.3, sp - 0.3));
    for (let i = 0; i < rows; i++) {
      const wy = SHOP_H + i * FLOOR + 1.6;
      for (let k = 0; k < nC; k++) {
        const along = -w / 2 + sp * (k + 0.5);
        if (p.sh && ur() < p.sh)
          for (const sgn of [-1, 1]) put('sh', along + sgn * (ww / 2 + 0.28), wy, 0.03, 0.5, 1.5, 0.06, '#7a5a3a', j());
        if (p.gr && ur() < p.gr) put('gr', along, wy, 0.1, ww * 0.8, 1.4, 0.05, '#3a3d42', j());
      }
      if (p.glass) put('gl', 0, wy, 0.04, w - 0.5, 1.5, 0.05, '#ffffff', 1);
    }
    if (p.loft) put('sh', 0, SHOP_H - 0.5, 0.03, 1.6, 0.9, 0.06, '#6e4f33', j()); // t01 loft shutter
    if (p.bal) {
      if (p.balV === 'parapet') put('bal', 0, H + 0.28, 0.05, w - 0.15, 0.55, 0.08, tint, j());
      else put('bal', 0, H + 0.45, 0.05, w - 0.15, 0.9, 0.06, '#d8d2c0', j());
    }
    if (p.gable) { // t09 stepped tile gable party wall (3 terracotta bands)
      const gw = [0.85, 0.55, 0.3];
      for (let k = 0; k < 3; k++) put('tr', 0, H + 0.15 + k * 0.3, 0.04, w * gw[k], 0.3, 0.08, '#b06a4a', j());
    }
    if (p.tr) {
      put('tr', 0, H - 0.22, 0.08, w + 0.12, 0.3, 0.16, tint, j()); // cornice
      for (let i = 1; i < fl; i++) if (ur() < 0.6) put('tr', 0, SHOP_H + i * FLOOR, 0.05, w + 0.06, 0.12, 0.1, tint, j());
    }
    if (p.fascia) put('tr', 0, SHOP_H + 0.5, 0.06, w - 0.1, 0.5, 0.12, '#33413a', j()); // t10 sign fascia
    const d = p.dec || {};
    if (d.moss) for (let k = 0; k < d.moss; k++) // mossy base band
      put('dec', -w / 2 + (w * (k + 0.5)) / d.moss, 0.45, 0.02, (w / d.moss) * 0.92, 0.9, 1, '#ffffff', 1, R.moss);
    if (d.rain) for (let k = 0; k < d.rain; k++) { // streaks below windows
      const i = (ur() * rows) | 0, along = -w / 2 + sp * (((ur() * nC) | 0) + 0.5);
      put('dec', along, SHOP_H + i * FLOOR + 0.55, 0.02, 0.4, 1.7, 1, '#ffffff', 1, R.rain);
    }
    if (d.peel) for (let k = 0; k < d.peel; k++) // peel patches mid-wall
      put('dec', (ur() - 0.5) * (w - 0.8), SHOP_H + 0.5 + ur() * Math.max(0.5, H - SHOP_H - 1.6), 0.02,
        0.55, 0.55, 1, '#ffffff', 1, R.peel);
    // house number: enamel plate + up to 3 digit quads in front of it
    const s = String(1 + (seed % 199)), nd = s.length;
    const pAlong = (seed & 1) ? w / 2 - 0.32 : -(w / 2 - 0.32);
    put('dec', pAlong, 2.25, 0.12, 0.24, 0.3, 1, '#ffffff', 1, R.plate);
    for (let k = 0; k < nd; k++)
      put('dec', pAlong + (k - (nd - 1) / 2) * 0.105, 2.25, 0.135, 0.1, 0.15, 1, '#ece8dc', 1, R.digits[+s[k]]);
  }
  return L;
}

function setInstances(T, im, arr) {
  const m4 = new T.Matrix4(), q = new T.Quaternion(), p = new T.Vector3(), s = new T.Vector3(),
    Y = new T.Vector3(0, 1, 0), col = new T.Color();
  for (let i = 0; i < arr.length; i++) {
    const e = arr[i];
    p.set(e.x, e.y, e.z); q.setFromAxisAngle(Y, e.yaw); s.set(e.sx, e.sy, e.sz);
    m4.compose(p, q, s); im.setMatrixAt(i, m4);
    col.set(e.c).multiplyScalar(e.j); im.setColorAt(i, col);
  }
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.computeBoundingSphere();
}

// ---- registry module (registration deferred one microtask — see header note) ----
const MOD = { id: 'pc02', area: { x: -321, z: -672, r: 800 }, build };
queueMicrotask(() => registerPhoCo(MOD));

function build(c) {
  const T = c.THREE;
  const cells = [drawWood, drawMetal, drawWeather, drawNums].map((f) => c.atlas.alloc(f));
  const group = new T.Group(); group.name = 'pc02';
  if (cells.some((x) => !x)) return { group, cols: [], geos: [], draws: 0 }; // atlas full (never at 4/64)
  const R = {
    wood: sub(cells[0], 0, 0, 1, 1),
    steel: sub(cells[1], 0, 0, 0.5, 0.5), stone: sub(cells[1], 0.5, 0, 0.5, 0.5),
    glass: sub(cells[1], 0, 0.5, 0.5, 0.5),
    moss: sub(cells[2], 0, 0, 1 / 3, 1), rain: sub(cells[2], 1 / 3, 0, 1 / 3, 1), peel: sub(cells[2], 2 / 3, 0, 1 / 3, 1),
    plate: sub(cells[3], 4 / 256, 134 / 256, 96 / 256, 118 / 256),
    digits: Array.from({ length: 10 }, (_, d) =>
      sub(cells[3], ((d % 5) * 40) / 256, (((d / 5) | 0) * 60) / 256, 40 / 256, 60 / 256)),
  };
  const geos = [geoShutter(T, R.wood), geoGrille(T, R.steel), geoGlass(T, R.steel, R.glass),
    geoBalustrade(T, R.stone)];
  const trimG = new T.BoxGeometry(1, 1, 1); mapUV(trimG, R.stone); white(T, trimG);
  geos.push(trimG);
  const mat = c.atlas.material();
  const decMat = c.atlas.material();
  decMat.alphaTest = 0.5;
  decMat.polygonOffset = true; decMat.polygonOffsetFactor = -1; decMat.polygonOffsetUnits = -2;
  decMat.onBeforeCompile = (sh) => { // per-instance atlas sub-rect for decals/numbers
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aUvRect;')
      .replace('#include <uv_vertex>',
        '#include <uv_vertex>\n#ifdef USE_MAP\n\tvMapUv = vMapUv * aUvRect.zw + aUvRect.xy;\n#endif');
  };
  const h = { group, cols: [], geos, draws: 0 };
  const fill = (data) => {
    const L = layout(data, R);
    const add = (key, geo, m, arr) => {
      if (!arr.length) return;
      const im = new T.InstancedMesh(geo, m, arr.length);
      im.name = 'pc02_' + key;
      setInstances(T, im, arr);
      group.add(im); h.draws++;
    };
    add('sh', geos[0], mat, L.sh); add('gr', geos[1], mat, L.gr);
    add('gl', geos[2], mat, L.gl); add('bal', geos[3], mat, L.bal);
    add('tr', trimG, mat, L.tr);
    if (L.dec.length) {
      const g2 = new T.PlaneGeometry(1, 1); white(T, g2);
      const a = new Float32Array(L.dec.length * 4);
      for (let i = 0; i < L.dec.length; i++) { const r = L.dec[i].r; a.set([r.u0, r.v0, r.u1, r.v1], i * 4); }
      g2.setAttribute('aUvRect', new T.InstancedBufferAttribute(a, 4));
      geos.push(g2);
      add('dec', g2, decMat, L.dec);
    }
  };
  const err = (e) => { const E = window.__phoco && window.__phoco.errors; if (E) E.push('pc02: ' + ((e && e.message) || e)); };
  if (DATA) { try { fill(DATA); } catch (e) { err(e); } }
  else READY.then(() => { try { fill(DATA); } catch (e) { err(e); } }).catch(err);
  return h;
}
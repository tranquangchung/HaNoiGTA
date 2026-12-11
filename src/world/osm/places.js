// places.js — tier-2 named places for ?map=osm: every named OSM temple,
// church, school, hospital, museum, hotel, market, ministry, bank… in
// assets/osm/landmarks.json `places` is rebuilt on its real footprint with the
// matching kit.js template and gets a name signboard over its street side.
// The plain OSM box under it is hidden (placeHide). One merged mesh + one sign
// atlas mesh for all places. Map data (c) OpenStreetMap contributors, ODbL.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildByKind } from './kit.js';
import { applyWinLight } from './house_kit_build.js'; // E05: kit-window night glow on named places

const KIT_OF = {
  temple: 'temple', church: 'church', school: 'school', hospital: 'hospital', museum: 'museum',
  hotel: 'hotel', market: 'market', theatre: 'museum', historic: 'villa', gov: 'villa',
  embassy: 'villa', bank: 'villa', office: 'hotel',
};
const SIGN_STYLE = {
  temple: ['#8a1f14', '#f6d27a'], church: ['#3a3f4a', '#ffffff'], school: ['#1d4f9c', '#ffffff'],
  hospital: ['#ffffff', '#c41e1e'], museum: ['#5a3a1a', '#f6e3b0'], hotel: ['#1f2a44', '#e8c46a'],
  market: ['#b3402a', '#fff3d6'], theatre: ['#6e1a3a', '#ffe0ef'], historic: ['#5a3a1a', '#f6e3b0'],
  gov: ['#b3261e', '#f7d34a'], embassy: ['#2e4a6e', '#ffffff'], bank: ['#0f5e46', '#ffffff'],
  office: ['#2b3440', '#ffffff'],
};

let PL = [];      // [{name, kind, ring, bb}]
let GRID = new Map();
const CELL = 64;

function ringBB(r) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of r) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
  return { x0, x1, z0, z1 };
}
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}

export function setPlaces(lm, skip) {
  PL = []; GRID = new Map();
  if (!lm || !lm.places) return;
  for (const p of lm.places) {
    if (!p.ring || p.ring.length < 4 || !KIT_OF[p.kind]) continue;
    const bb = ringBB(p.ring);
    let cx = 0, cz = 0;
    for (const q of p.ring) { cx += q[0]; cz += q[1]; }
    cx /= p.ring.length; cz /= p.ring.length;
    if (skip && skip(cx, cz)) continue;  // already a hand-made icon
    const it = { ...p, bb, cx, cz };
    PL.push(it);
    for (let i = Math.floor(bb.x0 / CELL); i <= Math.floor(bb.x1 / CELL); i++)
      for (let j = Math.floor(bb.z0 / CELL); j <= Math.floor(bb.z1 / CELL); j++) {
        const k = i * 73856 + j;
        let c = GRID.get(k);
        if (!c) GRID.set(k, (c = []));
        c.push(it);
      }
  }
}
export const placeCount = () => PL.length;

// true when an OSM tile building is the footprint of a kit-built place
export function placeHide(b) {
  if (!PL.length || !b || !b.ring || !b.ring.length) return false;
  let x = 0, z = 0;
  for (const p of b.ring) { x += p[0]; z += p[1]; }
  x /= b.ring.length; z /= b.ring.length;
  const c = GRID.get(Math.floor(x / CELL) * 73856 + Math.floor(z / CELL));
  if (!c) return false;
  for (const it of c) {
    if (x < it.bb.x0 || x > it.bb.x1 || z < it.bb.z0 || z > it.bb.z1) continue;
    if (pip(x, z, it.ring)) return true;
  }
  return false;
}

// longest footprint edge = main facade; outward normal away from the centroid
function frontEdge(it) {
  const r = it.ring;
  let best = null;
  for (let i = 0; i < r.length - 1; i++) {
    const a = r[i], b = r[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!best || L > best.L) {
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      let nx = uz, nz = -ux;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (nx * (mx - it.cx) + nz * (mz - it.cz) < 0) { nx = -nx; nz = -nz; }
      best = { L, mx, mz, ux, uz, nx, nz };
    }
  }
  return best;
}

export function buildPlaces(THREE, colliders) {
  const out = new THREE.Group();
  out.name = 'osm-places';
  if (!PL.length || typeof document === 'undefined') return out;
  const geos = [];
  const signs = [];
  for (const it of PL) {
    // a "market" of several storeys is a mall or office block, not a tin-roofed hall
    const kit = it.kind === 'market' && (it.lv >= 3 || it.h >= 10) ? 'hotel' : KIT_OF[it.kind];
    const lv = it.lv || (kit === 'hotel' ? 6 : kit === 'villa' ? (it.a > 1500 ? 4 : 3) : 0);
    const h = it.h || (lv ? lv * 3.3 : 0);
    let g = null;
    try { g = buildByKind(THREE, kit, it.ring, { levels: lv || undefined, h: kit === 'temple' ? undefined : (h || undefined), seed: it.a }); } catch (e) { g = null; }
    if (!g) continue;
    geos.push(g);
    if (colliders && it.bb.x1 - it.bb.x0 > 1.5 && it.bb.z1 - it.bb.z0 > 1.5)
      colliders.add([it.bb.x0 + 0.3, 0, it.bb.z0 + 0.3], [it.bb.x1 - 0.3, Math.max(4, h || 8), it.bb.z1 - 0.3], it.ring);
    const e = frontEdge(it);
    if (e && e.L > 3) signs.push({ it, e, y: Math.min(Math.max(3.2, (h || 7) * 0.55), 7.5) });
  }
  if (geos.length) {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (merged) {
      const m = new THREE.Mesh(merged, applyWinLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide })));
      out.add(m);
    }
  }
  // name signboards: atlas 8 cols x N rows of 256x48 cells
  const COLS = 8, CW = 256, CH = 48;
  const rows = Math.ceil(signs.length / COLS);
  if (rows) {
    const cv = document.createElement('canvas');
    cv.width = COLS * CW; cv.height = rows * CH;
    const g = cv.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const A = { pos: [], nrm: [], uv: [], idx: [] };
    signs.forEach((s, i) => {
      const x0 = (i % COLS) * CW, y0 = ((i / COLS) | 0) * CH;
      const st = SIGN_STYLE[s.it.kind] || SIGN_STYLE.office;
      g.fillStyle = st[0]; g.fillRect(x0, y0, CW, CH);
      g.strokeStyle = st[1]; g.lineWidth = 2; g.strokeRect(x0 + 3, y0 + 3, CW - 6, CH - 6);
      g.fillStyle = st[1];
      const t = s.it.name.toLocaleUpperCase('vi');
      let fs = 24;
      g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
      const w = g.measureText(t).width;
      if (w > CW - 14) { fs = Math.max(10, Math.floor(fs * (CW - 14) / w)); g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
      g.fillText(t, x0 + CW / 2, y0 + CH / 2 + 1);
      const u0 = (i % COLS) / COLS + 0.001, u1 = ((i % COLS) + 1) / COLS - 0.001;
      const r = (i / COLS) | 0;
      const v1 = 1 - r / rows - 0.002, v0 = 1 - (r + 1) / rows + 0.002;
      const e = s.e;
      const sw = Math.min(e.L * 0.8, 12), sh = sw * CH / CW;
      const cx = e.mx + e.nx * 0.35, cz = e.mz + e.nz * 0.35;
      const base = A.pos.length / 3;
      const y0p = s.y, y1p = s.y + sh;
      // screen-right for a viewer outside looking at the wall (forward = -n): (-n) x up
      const rx = e.nz, rz = -e.nx;
      const lx = cx - rx * sw / 2, lz = cz - rz * sw / 2, qx = cx + rx * sw / 2, qz = cz + rz * sw / 2;
      A.pos.push(lx, y0p, lz, qx, y0p, qz, qx, y1p, qz, lx, y1p, lz);
      for (let k = 0; k < 4; k++) A.nrm.push(e.nx, 0, e.nz);
      A.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
      A.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    geo.setIndex(A.idx);
    geo.computeBoundingSphere();
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const sm = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, side: THREE.DoubleSide, emissive: 0x222222 }));
    sm.userData.noCast = true;
    out.add(sm);
  }
  return out;
}

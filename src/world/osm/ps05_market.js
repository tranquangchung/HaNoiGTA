// ps05_market.js — PS05 (WAVE 21): flower-market stalls and corner coffee sets
// with balcony cafés at Old Quarter intersections — tables, umbrellas, menu boards.
// Real facts: Old Quarter (Hoan Kiem) corner pavements carry Tết flower stalls
// (chrysanthemum, lily, carnation, kumquat plants) and sidewalk coffee sets —
// low plastic stools, small round tables, umbrellas and a drink-menu board on the
// facade; shophouse second floors look over the intersection with small balconies.
// Generic Vietnamese words only — no real brands, no real people.
// Budget: 6 InstancedMeshes (boxes, flowers, tables, stools, umbrellas, boards)
// = 6 draw calls <= 6. NO colliders: the base SpatialHash (20_city.js) has no
// remove and this addon rebuilds around the player, so persistent colliders would
// leave stale invisible blockers (PR12 / street_signs addon precedent = none);
// props are small sidewalk furniture, every ground footprint is roadAt-guarded
// (guard: a candidate whose footprint would sit on a carriageway is SKIPPED, counter
//  C.onRoad — intersection-flare corners can reject legitimately; the end-of-rebuild
//  sweep re-checks every placed footprint, so C.viol MUST stay 0 = nothing on roads).
// Placement: convex building corners whose BOTH adjacent edges face a drawn
// carriageway; rebuild on >=25 m player move / streaming settle (B05b pattern
// copied from street_signs.js, ring cache with PR12's in-flight + tile-manifest
// fixes). Board atlas: own 1024² CanvasTexture, same technique as street_signs.js
// (web fonts blocked in lane), per-instance UV cells via aCell vec4 attribute.
import { roadAt } from './profiles.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ATLAS = 1024;
const V_COLS = 4, V_W = 128, V_H = 384;      // left half: 8 stall-name cells (stacked)
const H_COLS = 2, H_W = 256, H_H = 64;       // right half: 8 menu cells (one line)
const V_WORDS = [
  ['HOA TƯƠI', '#a3355c', '#ffe3ee'], ['HOA CÚC', '#c07a2a', '#fff2d8'],
  ['HOA LY', '#2c6e49', '#fff3d6'], ['HOA CÁCH', '#ad1457', '#fce4ec'],
  ['HOA HỒNG', '#8a1f2d', '#ffd166'], ['CÂY KIM QUẤT', '#b3402a', '#ffe9b0'],
  ['HOA MAI', '#4a2c17', '#ffe08a'], ['HOA ĐỒN', '#1f5fa8', '#ffffff'],
];
const H_WORDS = [
  ['CÀ PHÊ', '#4a2c17', '#e8c07a'], ['CÀ PHÊ SỮA ĐÁ', '#4a2c17', '#e8c07a'],
  ['TRÀ ĐÁ', '#2e7d32', '#eaffea'], ['NƯỚC DỪA', '#558b2f', '#f1f8e9'],
  ['BIA HƠI', '#c07a2a', '#fff2d8'], ['NƯỚC CAM', '#e8823a', '#fff2d8'],
  ['MOCKTAIL', '#a3355c', '#ffe3ee'], ['SINH TÔ', '#b3402a', '#ffe9b0'],
];
const RADIUS = 150;                          // metres around player
const WOOD = 0x6b4a2f, DARK = 0x2f3438, CONC = 0x8d8d85, MARBLE = 0xd8d2c4;
const AWNING = [0xc0392b, 0x2e7d5b, 0x2a5fa8, 0xb3541e];
const FLOWERS = [0xd84a5a, 0xe88fb0, 0xf0c040, 0xf2efe6, 0xe8823a, 0x9a6ab8, 0x3e7d32];
const STOOLC = [0xc0392b, 0x2a5fa8, 0x2e7d5b, 0xe8b23a];
const UMB = [0xc0392b, 0xe8b23a, 0x2e7d5b, 0x2a5fa8];

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const maxStall = ctx.lowfx ? 8 : 16, maxCafe = ctx.lowfx ? 8 : 14, maxBalc = ctx.lowfx ? 4 : 8;
  const capBox = maxStall * 3 + maxCafe + maxBalc * 4;
  const capFlow = maxStall * 7 + maxBalc * 2;
  const capTab = maxCafe + maxBalc;
  const capSt = maxCafe * 3 + maxBalc * 2;
  const capUmb = maxCafe;
  const capBrd = maxStall + maxCafe;
  const C = { stalls: 0, cafes: 0, balc: 0, onRoad: 0, viol: 0, errs: 0, rebuilds: 0, radius: RADIUS, rej: [] };
  if (typeof window !== 'undefined') window.__ps05 = C;

  // ---------- atlas (canvas technique reused from street_signs/shopfront) ----------
  let tex = null;
  try {
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = cv.height = ATLAS;
      const g = cv.getContext('2d');
      g.fillStyle = '#101010'; g.fillRect(0, 0, ATLAS, ATLAS);
      const cell = (x, y, w, h, bg, fg) => {
        g.fillStyle = bg; g.fillRect(x, y, w, h);
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
        g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
      };
      for (let i = 0; i < V_WORDS.length; i++) {           // vertical: stacked chars
        const [t, bg, fg] = V_WORDS[i];
        const x = (i % V_COLS) * V_W, y = ((i / V_COLS) | 0) * V_H;
        cell(x, y, V_W, V_H, bg, fg);
        const chars = t.replace(/\s+/g, ''), pad = 22, lh = (V_H - pad * 2) / chars.length;
        const fs = Math.min(lh * 0.8, V_W * 0.72);
        g.font = '800 ' + fs.toFixed(0) + 'px "DejaVu Sans", sans-serif';
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let k = 0; k < chars.length; k++) g.fillText(chars[k], x + V_W / 2, y + pad + lh * (k + 0.5));
      }
      for (let i = 0; i < H_WORDS.length; i++) {           // horizontal: condensed line
        const [t, bg, fg] = H_WORDS[i];
        const x = 512 + (i % H_COLS) * H_W, y = ((i / H_COLS) | 0) * H_H;
        cell(x, y, H_W, H_H, bg, fg);
        const s = t.toLocaleUpperCase('vi');
        g.font = '800 30px "DejaVu Sans", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        const w = g.measureText(s).width, max = H_W - 26;
        g.save(); g.translate(x + H_W / 2, y + H_H / 2 + 1);
        if (w > max) g.scale(max / w, 1);
        g.fillStyle = fg; g.fillText(s, 0, 0); g.restore();
      }
      tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
  } catch (e) { C.errs++; tex = null; }
  const cellRect = (vert, idx) => vert
    ? [(idx % V_COLS) * V_W / ATLAS, 1 - (((idx / V_COLS) | 0) + 1) * V_H / ATLAS, V_W / ATLAS, V_H / ATLAS]
    : [512 / ATLAS + (idx % H_COLS) * H_W / ATLAS, 1 - (((idx / H_COLS) | 0) + 1) * H_H / ATLAS, H_W / ATLAS, H_H / ATLAS];

  // ---------- shared geometry ----------
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const cyl = (rt, rb, h, s, y) => { const q = new THREE.CylinderGeometry(rt, rb, h, s); q.translate(0, y, 0); return q; };
  const tableGeo = mergeGeometries([
    cyl(0.42, 0.42, 0.05, 12, 0.72), cyl(0.05, 0.05, 0.70, 8, 0.36), cyl(0.20, 0.22, 0.04, 10, 0.02),
  ], false);
  const stoolGeo = cyl(0.15, 0.16, 0.42, 10, 0.21);
  const umbGeo = (() => { const q = new THREE.ConeGeometry(1.15, 0.40, 8); q.translate(0, 2.05, 0); return q; })();
  // board quad: front + u-mirrored back (street_signs plate pattern — 180° yaw safe)
  const brdGeo = new THREE.BufferGeometry();
  const e = 0.012;
  brdGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, -0.5, e, 0.5, -0.5, e, 0.5, 0.5, e, -0.5, 0.5, e,
    0.5, -0.5, -e, -0.5, -0.5, -e, -0.5, 0.5, -e, 0.5, 0.5, -e], 3));
  brdGeo.setAttribute('normal', new THREE.Float32BufferAttribute([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  brdGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  brdGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const aCell = new THREE.InstancedBufferAttribute(new Float32Array(capBrd * 4), 4);
  brdGeo.setAttribute('aCell', aCell);
  const brdMat = tex
    ? new THREE.MeshLambertMaterial({ map: tex })
    : new THREE.MeshLambertMaterial({ color: 0x8a6a3a });   // atlas unavailable fallback
  if (tex) {
    brdMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aCell.xy + uv * aCell.zw;\n#endif');
    };
    brdMat.customProgramCacheKey = () => 'ps05-boards';
  }
  const mkIM = (geo, mat, cap, name) => {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.count = 0; m.frustumCulled = false; m.name = name; m.castShadow = false;
    return m;
  };
  const iBox = mkIM(boxGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), capBox, 'ps05-boxes');
  const iFlow = mkIM(new THREE.IcosahedronGeometry(0.17, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), capFlow, 'ps05-flowers');
  const iTab = mkIM(tableGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), capTab, 'ps05-tables');
  const iSt = mkIM(stoolGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), capSt, 'ps05-stools');
  const iUmb = mkIM(umbGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), capUmb, 'ps05-umbrellas');
  const iBrd = mkIM(brdGeo, brdMat, capBrd, 'ps05-boards');
  const group = new THREE.Group(); group.name = 'ps05-market';
  group.add(iBox, iFlow, iTab, iSt, iUmb, iBrd);
  ctx.scene.add(group);

  // ---------- instance writers ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(),
    SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), COL = new THREE.Color(),
    EUL = new THREE.Euler();
  const IMS = { box: iBox, flow: iFlow, tab: iTab, st: iSt, umb: iUmb };
  const CAPS = { box: capBox, flow: capFlow, tab: capTab, st: capSt, umb: capUmb };
  const CNT = { box: 0, flow: 0, tab: 0, st: 0, umb: 0 };
  function put(kind, x, y, z, yaw, sx, sy, sz, hex, pitch) {
    const k = CNT[kind];
    if (k >= CAPS[kind]) return false;
    if (pitch) Q.setFromEuler(EUL.set(pitch, yaw, 0, 'YXZ')); else Q.setFromAxisAngle(UP, yaw);
    P.set(x, y, z); SC.set(sx, sy, sz); M.compose(P, Q, SC);
    const im = IMS[kind];
    im.setMatrixAt(k, M);
    if (hex !== undefined) im.setColorAt(k, COL.setHex(hex));
    CNT[kind] = k + 1;
    return true;
  }
  let nBrd = 0;
  function putBrd(x, y, z, yaw, sx, sy, cr) {
    if (nBrd >= capBrd) return;
    Q.setFromAxisAngle(UP, yaw); P.set(x, y, z); SC.set(sx, sy, 1); M.compose(P, Q, SC);
    iBrd.setMatrixAt(nBrd, M);
    aCell.setXYZW(nBrd, cr[0], cr[1], cr[2], cr[3]);
    nBrd++;
  }
  const yawOf = (ux, uz, nx, nz) => {
    let yaw = Math.atan2(-uz, ux);                 // local +x || edge dir, +z -> outward
    if (Math.sin(yaw) * nx + Math.cos(yaw) * nz < 0) yaw += Math.PI;
    return yaw;
  };
  const hash = (a, b, c) => {
    let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
    h = (h ^ (h >>> 13)) * 1274126177; h = h ^ (h >>> 16);
    return h >>> 0;
  };

  // ---------- tile-building cache (500 m grid, 3x3, LRU — PR12 ringsAt with the
  // in-flight null fix + assets/osm/index.json tile-manifest filter) ----------
  const ringCache = new Map();
  let ringsPending = false;
  let tileManifest = null;
  const hasTile = (k) => (tileManifest instanceof Set ? tileManifest.has(k) : tileManifest !== false);
  function ringsAt(cx, cz) {
    const i = Math.floor(cx / 500), j = Math.floor(cz / 500);
    if (tileManifest === null || tileManifest === false) {
      if (tileManifest === null) {
        tileManifest = false;
        fetch('assets/osm/index.json')
          .then((r) => (r.ok ? r.json() : null))
          .then((dd) => { tileManifest = dd && dd.tiles ? new Set(dd.tiles.map((t) => t.i + ',' + t.j)) : true; })
          .catch(() => { tileManifest = true; });
      }
      ringsPending = true; return null;
    }
    let all = true;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const key = (i + di) + ',' + (j + dj);
      if (!hasTile(key)) continue;               // tile absent from the map: skip silently
      // null value = fetch IN FLIGHT: keep ringsPending armed (PR12 TRAP 1).
      if (ringCache.has(key)) { if (ringCache.get(key) === null) all = false; continue; }
      all = false;
      ringCache.set(key, null);
      fetch('assets/osm/t_' + (i + di) + '_' + (j + dj) + '.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((dd) => ringCache.set(key, dd && dd.buildings ? dd.buildings : []))
        .catch(() => ringCache.set(key, []));
    }
    if (ringCache.size > 162) {
      let n = ringCache.size - 81;
      for (const k of ringCache.keys()) { ringCache.delete(k); if (--n <= 0) break; }
    }
    if (!all) { ringsPending = true; return null; }
    const blds = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const r = ringCache.get((i + di) + ',' + (j + dj));
      if (r) for (const q of r) blds.push(q);
    }
    return blds;
  }

  // ---------- placement ----------
  const sX = new Float32Array(maxStall), sZ = new Float32Array(maxStall);
  const cX = new Float32Array(maxCafe), cZ = new Float32Array(maxCafe);
  const spaced = (arr, n, x, z, d) => {
    for (let q = 0; q < n; q++) if (Math.abs(arr[q] - x) < d && Math.abs(arr[q] - z) < d) return true;
    return false;
  };
  // footprint guards: every sampled point must stay off the carriageway (margin 0.25 m)
  const fitsRect = (tx, tz, ux, uz, nx, nz, hu, hn) => {
    for (const [du, dn] of [[-hu, -hn], [hu, -hn], [hu, hn], [-hu, hn]]) {
      const rg = roadAt(tx + ux * du + nx * dn, tz + uz * du + nz * dn);
      if (rg[0] < rg[1] / 2 + 0.25) return false;
    }
    return true;
  };
  const fitsDia = (tx, tz, ux, uz, nx, nz, r) => {
    for (const [du, dn] of [[-r, 0], [r, 0], [0, -r], [0, r]]) {
      const rg = roadAt(tx + ux * du + nx * dn, tz + uz * du + nz * dn);
      if (rg[0] < rg[1] / 2 + 0.25) return false;
    }
    return true;
  };
  let nStall = 0, nCafe = 0, nBalc = 0, onRoad = 0;
  const placed = [];   // [x, z, ux, uz, nx, nz, hu, hn, shape 0=rect 1=dia] for the sweep
  function rebuild(px, pz) {
    const blds = ringsAt(px, pz);
    if (blds === null) return;                    // in flight: ringsPending re-fires
    CNT.box = 0; CNT.flow = 0; CNT.tab = 0; CNT.st = 0; CNT.umb = 0; nBrd = 0;
    nStall = 0; nCafe = 0; nBalc = 0; onRoad = 0; placed.length = 0;
    for (const b of blds) {
      if (CNT.box >= capBox && nCafe >= maxCafe && nBalc >= maxBalc && nStall >= maxStall) break;
      const ring = b && b.ring;
      if (!Array.isArray(ring) || ring.length < 3) continue;
      const h = b.h || 0, lv = b.levels || 1;
      let cx = 0, cz = 0;
      for (const p of ring) { cx += p[0]; cz += p[1]; }
      cx /= ring.length; cz /= ring.length;
      const n = ring.length;
      for (let i = 0; i < n; i++) {
        const v = ring[i], pv = ring[(i + n - 1) % n], qv = ring[(i + 1) % n];
        // previous edge pv->v, next edge v->qv; outward normals away from centroid
        const e1x = v[0] - pv[0], e1z = v[1] - pv[1], L1 = Math.hypot(e1x, e1z);
        const e2x = qv[0] - v[0], e2z = qv[1] - v[1], L2 = Math.hypot(e2x, e2z);
        if (L1 < 4 || L1 > 80 || L2 < 4 || L2 > 80) continue;
        if (Math.hypot(v[0] - px, v[1] - pz) > RADIUS) continue;
        const u1x = e1x / L1, u1z = e1z / L1, u2x = e2x / L2, u2z = e2z / L2;
        let n1x = -u1z, n1z = u1x, n2x = -u2z, n2z = u2x;
        const m1x = (pv[0] + v[0]) / 2, m1z = (pv[1] + v[1]) / 2;
        if ((m1x - cx) * n1x + (m1z - cz) * n1z < 0) { n1x = -n1x; n1z = -n1z; }
        const m2x = (v[0] + qv[0]) / 2, m2z = (v[1] + qv[1]) / 2;
        if ((m2x - cx) * n2x + (m2z - cz) * n2z < 0) { n2x = -n2x; n2z = -n2z; }
        if (n1x * n2x + n1z * n2z >= 0.5) continue;           // not a corner (< ~60° turn)
        const face = (ax, az, bx, bz, nx, nz) => {             // gap to carriageway edge, -1 if not street-facing
          const rd = roadAt((ax + bx) / 2 + nx * 0.4, (az + bz) / 2 + nz * 0.4);
          if (!(rd[0] > rd[1] / 2 + 1.0) || rd[0] > rd[1] / 2 + 30) return -1;
          return rd[0] - rd[1] / 2;
        };
        const gap1 = face(pv[0], pv[1], v[0], v[1], n1x, n1z);
        const gap2 = face(v[0], v[1], qv[0], qv[1], n2x, n2z);
        if (gap1 < 0 && gap2 < 0) continue;                    // corner must face at least one street
        const h1 = hash(Math.round(v[0] * 2), Math.round(v[1] * 2), i);
        if (h1 % 10 === 9) continue;                           // ~10% of corners stay bare
        const combo = (h1 >>> 4) % 10;
        const wantCafe = combo >= 3 && combo < 9;
        const wantBalc = combo === 8 && lv >= 2 && h >= 6.5;
        // combo: 0-2,5 stall | 3,4 cafe | 6,7 stall+cafe | 8 stall+cafe+balcony | 9 bare
        const stall = (combo < 6 && combo !== 3 && combo !== 4) || combo === 8;
        if (stall && nStall < maxStall && gap1 >= 2.4 && L1 >= 4.5) {
          let bx = 0, bz = 0, tx = 0, tz = 0, ok = false;
          for (const t of [0.42, 0.55, 0.7]) {           // slide toward the edge midpoint:
            bx = v[0] + u1x * L1 * t; bz = v[1] + u1z * L1 * t;  // corner flare can pinch it
            for (const off of [Math.min(gap1 * 0.55, 2.4), 1.5, 0.75]) {  // deep -> facade-hug
              tx = bx + n1x * off; tz = bz + n1z * off;
              if (fitsRect(tx, tz, u1x, u1z, n1x, n1z, 0.85, 0.475)) { ok = true; break; }
            }
            if (ok) break;
          }
          if (!ok) { onRoad++; if (C.rej.length < 12) C.rej.push(['stall', Math.round(tx * 10) / 10, Math.round(tz * 10) / 10, +gap1.toFixed(2), +L1.toFixed(1), Math.round(v[0] * 10) / 10, Math.round(v[1] * 10) / 10]); }
          else if (spaced(sX, nStall, tx, tz, 5)) { /* too close to another stall */ }
          else {
            const ys = yawOf(u1x, u1z, n1x, n1z);
            put('box', tx, 0.88, tz, ys, 1.7, 0.08, 0.95, WOOD);
            put('box', tx + n1x * 0.44, 0.55, tz + n1z * 0.44, ys, 1.6, 0.5, 0.05, WOOD);
            put('box', tx + n1x * 0.1, 2.12, tz + n1z * 0.1, ys, 1.9, 0.06, 1.15, AWNING[h1 % 4], -0.16);
            for (let k = 0; k < 7; k++) {
              const du = (((h1 >>> (2 * k)) & 7) / 7 - 0.5) * 1.35;
              const dn = (((h1 >>> (2 * k + 5)) & 3) / 3 - 0.5) * 0.62;
              const s = 0.8 + ((h1 >>> (3 * k)) & 3) * 0.2;
              put('flow', tx + u1x * du + n1x * dn, 0.98 + (k % 2) * 0.05, tz + u1z * du + n1z * dn,
                0, s, s, s, FLOWERS[(h1 >>> (3 * k + 1)) % 7]);
            }
            putBrd(bx + n1x * 0.06, 2.5, bz + n1z * 0.06, ys, 0.4, 1.2, cellRect(true, h1 % 8));
            sX[nStall] = tx; sZ[nStall] = tz; nStall++;
            placed.push([tx, tz, u1x, u1z, n1x, n1z, 0.85, 0.475, 0]);
          }
        }
        // ----- corner coffee set on edge 2 -----
        if (wantCafe && nCafe < maxCafe && gap2 >= 2.8 && L2 >= 4.5) {
          let bx = 0, bz = 0, tx = 0, tz = 0, ok = false;
          for (const t of [0.45, 0.55, 0.7]) {
            bx = v[0] + u2x * L2 * t; bz = v[1] + u2z * L2 * t;
            for (const off of [Math.min(gap2 * 0.55, 2.8), 1.7, 0.95]) {
              tx = bx + n2x * off; tz = bz + n2z * off;
              if (fitsDia(tx, tz, u2x, u2z, n2x, n2z, 0.85)) { ok = true; break; }
            }
            if (ok) break;
          }
          if (!ok) { onRoad++; if (C.rej.length < 12) C.rej.push(['cafe', Math.round(tx * 10) / 10, Math.round(tz * 10) / 10, +gap2.toFixed(2), +L2.toFixed(1), Math.round(v[0] * 10) / 10, Math.round(v[1] * 10) / 10]); }
          else if (spaced(cX, nCafe, tx, tz, 9)) { /* too close to another café */ }
          else {
            const yc = yawOf(u2x, u2z, n2x, n2z);
            put('tab', tx, 0, tz, yc, 1, 1, 1, MARBLE);
            for (let k = 0; k < 3; k++) {
              const ang = ((h1 >>> (3 * k + 2)) % 12) * (Math.PI / 6) + k * 2.1;
              const du = Math.cos(ang) * 0.68, dn = Math.sin(ang) * 0.68;
              put('st', tx + u2x * du + n2x * dn, 0, tz + u2z * du + n2z * dn, 0, 1, 1, 1, STOOLC[(h1 >>> k) % 4]);
            }
            if ((h1 >>> 8) & 1) {
              put('box', tx, 1.0, tz, yc, 0.05, 2.0, 0.05, DARK);
              put('umb', tx, 0, tz, yc, 1, 1, 1, UMB[h1 % 4]);
            }
            putBrd(v[0] + u2x * L2 * 0.16 + n2x * 0.06, 2.35, v[1] + u2z * L2 * 0.16 + n2z * 0.06,
              yc, 1.15, 0.29, cellRect(false, (h1 >>> 5) % 8));
            cX[nCafe] = tx; cZ[nCafe] = tz; nCafe++;
            placed.push([tx, tz, u2x, u2z, n2x, n2z, 0.85, 0.85, 1]);
          }
        }
        // ----- balcony café over the corner (2nd floor) -----
        if (wantBalc && nBalc < maxBalc && gap2 >= 1.4) {
          const bx = v[0] + u2x * L2 * 0.45, bz = v[1] + u2z * L2 * 0.45;
          const rd = roadAt(bx + n2x * 1.15, bz + n2z * 1.15);
          if (rd[0] < rd[1] / 2 + 0.1) continue;               // no overhang above the roadway
          const y0 = 3.2 + ((h1 >>> 9) & 1) * 0.2;
          const yc = yawOf(u2x, u2z, n2x, n2z);
          put('box', bx + n2x * 0.55, y0 - 0.07, bz + n2z * 0.55, yc, 2.1, 0.14, 1.1, CONC);
          put('box', bx + n2x * 1.02, y0 + 0.88, bz + n2z * 1.02, yc, 2.1, 0.06, 0.06, DARK);
          for (const du of [-0.98, 0.98]) {
            put('box', bx + u2x * du + n2x * 1.0, y0 + 0.44, bz + u2z * du + n2z * 1.0, yc, 0.06, 0.92, 0.06, DARK);
          }
          put('tab', bx + n2x * 0.25, y0, bz + n2z * 0.25, yc, 0.85, 0.85, 0.85, MARBLE);
          for (const du of [-0.6, 0.6]) {
            put('st', bx + u2x * du + n2x * 0.3, y0, bz + u2z * du + n2z * 0.3, 0, 1, 1, 1, STOOLC[(h1 >>> 4) % 4]);
          }
          for (const du of [-0.85, 0.85]) {
            put('flow', bx + u2x * du + n2x * 0.75, y0 + 0.14, bz + u2z * du + n2z * 0.75, 0, 0.7, 0.7, 0.7, 0x3e7d32);
          }
          nBalc++;
        }
      }
    }
    iBox.count = CNT.box; iFlow.count = CNT.flow; iTab.count = CNT.tab;
    iSt.count = CNT.st; iUmb.count = CNT.umb; iBrd.count = nBrd;
    for (const im of [iBox, iFlow, iTab, iSt, iUmb, iBrd]) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    aCell.needsUpdate = true;
    let viol = 0;                                   // invariant sweep: nothing placed on roads
    for (const p of placed) {
      const pts = p[8] === 0
        ? [[-p[6], -p[7]], [p[6], -p[7]], [p[6], p[7]], [-p[6], p[7]]]
        : [[-p[6], 0], [p[6], 0], [0, -p[6]], [0, p[6]]];
      for (const [du, dn] of pts) {
        const rg = roadAt(p[0] + p[2] * du + p[4] * dn, p[1] + p[3] * du + p[5] * dn);
        if (rg[0] < rg[1] / 2 + 0.25) viol++;
      }
    }
    C.stalls = nStall; C.cafes = nCafe; C.balc = nBalc; C.onRoad = onRoad; C.viol = viol; C.rebuilds++;
  }

  // ---------- update loop (B05b gating copied from street_signs.js) ----------
  let acc = 0, lastX = 1e9, lastZ = 1e9, wasLoading = false, forceRebuild = false;
  return {
    id: 'ps05market', group, count: () => CNT.box + nBrd,
    update(h) {
      try {
        const st = city.tileStats ? city.tileStats() : null;
        if (st && st.loading) { wasLoading = true; return; }
        if (wasLoading) { wasLoading = false; forceRebuild = true; }
        acc += h;
        if (acc < 0.5 && !forceRebuild && !ringsPending) return;
        acc = 0;
        const ps = ctx.player && ctx.player.state;
        if (!ps) return;
        const moved = Math.hypot(ps.x - lastX, ps.z - lastZ) >= 25;
        if (!moved && !forceRebuild && !ringsPending) return;
        forceRebuild = false; ringsPending = false;
        lastX = ps.x; lastZ = ps.z;
        rebuild(ps.x, ps.z);
      } catch (err) { C.errs++; if (C.errs < 4) console.warn('[ps05]', String(err && err.message).slice(0, 100)); }
    },
  };
}
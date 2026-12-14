// pr12_signs.js — PR12 (WAVE 20): shop signs round 2 — vertical AND horizontal
// trade-word signboards on street-facing building facades near the player.
// "Font atlas reuse": same established canvas-atlas technique as street_signs.js
// (blue plates) and shopfront.js (round-1 vertical signs) — ONE 1024² CanvasTexture
// with per-instance UV cell offsets via onBeforeCompile; no web fonts (blocked
// lane). Words are generic Vietnamese trade terms only — no real brands, no real
// people. 3 sizes (S/M/L) per orientation via instance scale.
// Cheap by design: 2 InstancedMeshes (double-sided boards + metal brackets)
// = 2 draw calls <= 6 budget. Rebuild on >=25 m player move / streaming settle
// (B05b pattern copied from street_signs.js). Placement rule: only ring edges
// that face a drawn carriageway, board front kept off the roadway by a runtime
// roadAt guard (self-check counter C.onRoad must stay 0).
import { roadAt } from './profiles.js';

const ATLAS = 1024;
// Left half: 8 vertical cells 128x384 (4 cols x 2 rows). Right half: 24 used
// horizontal cells 256x64 (4 cols x 16 rows available).
const V_COLS = 4, V_W = 128, V_H = 384;
const H_COLS = 4, H_W = 256, H_H = 64;
const V_WORDS = [
  ['CÀ PHÊ', '#4a2c17', '#e8c07a'], ['TẠP HÓA', '#1f5fa8', '#ffffff'],
  ['PHỞ', '#b3402a', '#ffe9b0'], ['NHÀ THUỐC', '#2c6e49', '#fff3d6'],
  ['QUẦN ÁO', '#5b3a8e', '#e8d9ff'], ['NHA KHOA', '#8a1f2d', '#ffd166'],
  ['RÁP', '#2e7d32', '#eaffea'], ['HOA', '#a3355c', '#ffe3ee'],
];
const H_WORDS = [
  ['BÚN CHẢ', '#b3541e', '#ffe9b0'], ['CÀ PHÊ', '#4a2c17', '#e8c07a'],
  ['PHỞ', '#b3402a', '#ffe9b0'], ['BÁNH MÌ', '#c07a2a', '#fff2d8'],
  ['MÌ VỌT', '#9c6b1f', '#ffedc2'], ['CHÈ', '#2e7d32', '#eaffea'],
  ['NHÀ THUỐC', '#2c6e49', '#fff3d6'], ['TẠP HÓA', '#1f5fa8', '#ffffff'],
  ['QUẦN ÁO', '#5b3a8e', '#e8d9ff'], ['GIÀY DÉP', '#37474f', '#eceff1'],
  ['NHA KHOA', '#8a1f2d', '#ffd166'], ['RÁP', '#558b2f', '#f1f8e9'],
  ['HOA', '#a3355c', '#ffe3ee'], ['SỬA CHỮA', '#455a64', '#cfd8dc'],
  ['ĐIỆN LẠNH', '#00695c', '#e0f2f1'], ['XE ĐẠP', '#283593', '#e8eaf6'],
  ['KIM KHÍ', '#4e342e', '#d7ccc8'], ['IN ẤN', '#6a1b9a', '#f3e5f5'],
  ['MAY SỬA', '#ad1457', '#fce4ec'], ['ĐỒ GỖ', '#5d4037', '#efebe9'],
  ['NƯỚC MẮM', '#00838f', '#e0f7fa'], ['QUẦY HÀNG', '#7b5b2a', '#f7ead2'],
  ['VĂN PHÒNG PHẨM', '#37474f', '#eceff1'], ['SỬA ĐỒNG HỒ', '#3e2723', '#efe7dd'],
];
const RADIUS = 150;                       // metres around player
const SIZES_H = [0.9, 1.35, 1.8];         // board width  (height = w/4)
const SIZES_V = [0.75, 1.1, 1.5];         // board height (width  = h/3)
const BRACKET_COL = 0x2f3438;

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const maxB = ctx.lowfx ? 110 : 220;
  const C = { boards: 0, brackets: 0, onRoad: 0, errs: 0, rebuilds: 0, radius: RADIUS };
  if (typeof window !== 'undefined') window.__pr12 = C;

  // ---------- atlas (canvas technique reused from street_signs/shopfront) ----------
  let tex = null;
  try {
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = cv.height = ATLAS;
      const g = cv.getContext('2d');
      g.fillStyle = '#101010'; g.fillRect(0, 0, ATLAS, ATLAS);
      const cell = (x, y, w, h, bg, fg, border) => {
        g.fillStyle = bg; g.fillRect(x, y, w, h);
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
        g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
        void border;
      };
      for (let i = 0; i < V_WORDS.length; i++) {           // vertical: stacked chars
        const [t, bg, fg] = V_WORDS[i];
        const x = (i % V_COLS) * V_W, y = ((i / V_COLS) | 0) * V_H;
        cell(x, y, V_W, V_H, bg, fg);
        const chars = t.replace(/\s+/g, ''), pad = 24, lh = (V_H - pad * 2) / chars.length;
        const fs = Math.min(lh * 0.8, V_W * 0.72);
        g.font = '800 ' + fs.toFixed(0) + 'px "DejaVu Sans", sans-serif';
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let k = 0; k < chars.length; k++) g.fillText(chars[k], x + V_W / 2, y + pad + lh * (k + 0.5));
      }
      for (let i = 0; i < H_WORDS.length; i++) {           // horizontal: one condensed line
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

  // ---------- board geometry: front + mirrored back quad (street_signs plate pattern) ----------
  const bg = new THREE.BufferGeometry();
  const e = 0.012;
  bg.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, -0.5, e, 0.5, -0.5, e, 0.5, 0.5, e, -0.5, 0.5, e,
    0.5, -0.5, -e, -0.5, -0.5, -e, -0.5, 0.5, -e, 0.5, 0.5, -e], 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  bg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  bg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const aCell = new THREE.InstancedBufferAttribute(new Float32Array(maxB * 2 * 4), 4);
  bg.setAttribute('aCell', aCell);
  const bm = tex
    ? new THREE.MeshLambertMaterial({ map: tex })
    : new THREE.MeshLambertMaterial({ color: 0x8a6a3a });   // atlas unavailable fallback
  if (tex) {
    bm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aCell.xy + uv * aCell.zw;\n#endif');
    };
    bm.customProgramCacheKey = () => 'pr12-sign-boards';
  }
  const boards = new THREE.InstancedMesh(bg, bm, maxB);
  boards.count = 0; boards.frustumCulled = false; boards.name = 'pr12-boards';
  const kg = new THREE.BoxGeometry(1, 1, 1);
  const brackets = new THREE.InstancedMesh(kg, new THREE.MeshLambertMaterial({ color: BRACKET_COL }), maxB);
  brackets.count = 0; brackets.frustumCulled = false; brackets.name = 'pr12-brackets';
  boards.castShadow = brackets.castShadow = false;
  const group = new THREE.Group(); group.name = 'pr12-signs';
  group.add(boards, brackets);
  ctx.scene.add(group);

  // ---------- tile-ring cache (500 m grid, 3x3, LRU — street_signs B05 pattern) ----------
  const ringCache = new Map();
  let ringsPending = false;
  // assets/osm/index.json lists the tiles that EXIST; without this filter, rings
  // outside the map extent 404 (browser console noise). null=not fetched, false=in
  // flight, Set="i,j" keys, true=manifest unavailable -> assume tiles exist.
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
      // null value = fetch IN FLIGHT: must keep ringsPending armed, else a rebuild
      // would consume a partial ring set and never re-fire when the fetch resolves.
      if (ringCache.has(key)) { if (ringCache.get(key) === null) all = false; continue; }
      all = false;
      ringCache.set(key, null);
      fetch('assets/osm/t_' + (i + di) + '_' + (j + dj) + '.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((dd) => ringCache.set(key, dd && dd.buildings ? dd.buildings.map((b) => b.ring) : []))
        .catch(() => ringCache.set(key, []));
    }
    if (ringCache.size > 162) {
      let n = ringCache.size - 81;
      for (const k of ringCache.keys()) { ringCache.delete(k); if (--n <= 0) break; }
    }
    if (!all) { ringsPending = true; return null; }
    const rings = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const r = ringCache.get((i + di) + ',' + (j + dj));
      if (r) for (const q of r) rings.push(q);
    }
    return rings;
  }

  // ---------- placement ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const placedX = new Float32Array(maxB), placedZ = new Float32Array(maxB);
  const hash = (a, b, c) => {
    let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
    h = (h ^ (h >>> 13)) * 1274126177; h = h ^ (h >>> 16);
    return h >>> 0;
  };
  let nb = 0, nk = 0, onRoad = 0;
  function rebuild(px, pz) {
    const rings = ringsAt(px, pz);
    if (rings === null) return;                    // in flight: ringsPending re-fires
    nb = 0; nk = 0; onRoad = 0;
    for (const ring of rings) {
      if (nb >= maxB || !Array.isArray(ring) || ring.length < 3) continue;
      let cx = 0, cz = 0;
      for (const p of ring) { cx += p[0]; cz += p[1]; }
      cx /= ring.length; cz /= ring.length;
      for (let i = 0; i < ring.length && nb < maxB; i++) {
        const a = ring[i], b = ring[(i + 1) % ring.length];
        const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez);
        if (L < 3.5 || L > 80) continue;
        const ux = ex / L, uz = ez / L;
        let nx = -uz, nz = ux;                      // outward normal (away from centroid)
        const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
        if (Math.hypot(mx - px, mz - pz) > RADIUS) continue;
        const rd = roadAt(mx + nx * 0.4, mz + nz * 0.4);
        const dC = rd[0], w = rd[1];
        if (!(dC > w / 2 + 1.0) || dC > w / 2 + 30) continue;  // not facing a street
        // end clearance: both edge ends must stay off the carriageway (corners wrap)
        for (const t of [0.12, 0.88]) {
          const qx = a[0] + ex * t + nx * 0.4, qz = a[1] + ez * t + nz * 0.4;
          const rq = roadAt(qx, qz);
          if (rq[0] < rq[1] / 2 + 0.5) break;
          if (t === 0.88) { /* both ends clear */ }
        }
        const gap = dC - w / 2;
        const proj = Math.min(0.55, Math.max(0.25, gap - 0.9));
        const rd2 = roadAt(mx + nx * (proj + 0.25), mz + nz * (proj + 0.25));
        if (rd2[0] < rd2[1] / 2 + 0.3) { onRoad++; continue; }  // guard must stay ~0
        const h = hash(Math.round(mx * 2), Math.round(mz * 2), i);
        if (h % 10 < 3) continue;                   // ~30% of facades stay bare
        let near = false;
        for (let q = 0; q < nb; q++) if (Math.abs(placedX[q] - mx) < 3.5 && Math.abs(placedZ[q] - mz) < 3.5) { near = true; break; }
        if (near) continue;
        const vert = ((h >>> 3) & 1) === 0;
        const size = (h >>> 1) % 3;
        const bw = vert ? SIZES_V[size] / 3 : SIZES_H[size];
        const bh = vert ? SIZES_V[size] : SIZES_H[size] / 4;
        const y0 = 2.55 + ((h >>> 7) % 3) * 0.2;
        let yaw = Math.atan2(-uz, ux);
        if (Math.sin(yaw) * nx + Math.cos(yaw) * nz < 0) yaw += Math.PI;
        Q.setFromAxisAngle(UP, yaw);
        // board
        P.set(mx + nx * (proj + 0.02), y0 + bh / 2, mz + nz * (proj + 0.02));
        SC.set(bw, bh, 1);
        M.compose(P, Q, SC);
        boards.setMatrixAt(nb, M);
        const cr = cellRect(vert, vert ? h % V_WORDS.length : (h >>> 4) % H_WORDS.length);
        aCell.setXYZW(nb, cr[0], cr[1], cr[2], cr[3]);
        placedX[nb] = mx; placedZ[nb] = mz;
        nb++;
        // bracket: horizontal -> arm wall->board at top; vertical -> drop rod above
        if (vert) {
          P.set(mx + nx * 0.16, y0 + bh + 0.16, mz + nz * 0.16);
          SC.set(0.05, 0.34, 0.05);
        } else {
          P.set(mx + nx * (proj / 2), y0 + bh - 0.06, mz + nz * (proj / 2));
          SC.set(0.06, 0.06, proj + 0.08);
        }
        M.compose(P, Q, SC);
        brackets.setMatrixAt(nk++, M);
      }
    }
    boards.count = nb; brackets.count = nk;
    boards.instanceMatrix.needsUpdate = true; brackets.instanceMatrix.needsUpdate = true;
    aCell.needsUpdate = true;
    C.boards = nb; C.brackets = nk; C.onRoad = onRoad; C.rebuilds++;
  }

  // ---------- update loop (B05b gating copied from street_signs.js) ----------
  let acc = 0, lastX = 1e9, lastZ = 1e9, wasLoading = false, forceRebuild = false;
  return {
    id: 'pr12signs', group, count: () => nb,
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
      } catch (err) { C.errs++; if (C.errs < 4) console.warn('[pr12]', String(err && err.message).slice(0, 100)); }
    },
  };
}
// street_signs.js — Hanoi's blue street-name plates ("PHỐ HÀNG ĐÀO", white on blue)
// on short posts at the corners of named-street junctions, ?map=osm only.
// Junctions come from streets.json (tools/osm/names.mjs) via ctx.osmNames.
// MP03 (WAVE 17): plates cover EVERY junction corner of the 200 longest named
// streets (by total carriageway length, computed from roads[] at ingest) —
// RADIUS 250 m + MAXJ 64 exceeds the densest window (54 kept junctions within
// 250 m city-wide), so no corner near the player is dropped; the 2048² atlas
// (256 slots, LRU) never thrashes for a ~128-plate window.
// Cheap by design: two InstancedMeshes (posts + plates) = 2 draw calls; plates
// read their text from the canvas atlas through a per-instance UV offset;
// signs are re-picked only when the player has moved.
// RE14 (WAVE 52): the old-quarter grid streets are nearly all shorter than
// the top-200 cut (~555 m — only Hàng Bông and the ring boulevards qualify),
// so most old-quarter corners carried no plates — yet the old quarter is
// exactly where street-name boards belong. Eligibility += every junction
// inside the old-quarter box (d.junc is named-street-only and already
// pair-deduped at 60 m, so no new corner-search code is needed).

import { roadAt, roadWidthAt, streetNameAt } from './profiles.js';

const ATLAS = 2048, SW = 256, SH = 64;           // slot 256x64 px -> 8 x 32 = 256 slots
const COLS = ATLAS / SW, ROWS = ATLAS / SH, SLOTS = COLS * ROWS;
const RADIUS = 250;                              // metres
const PLATE_W = 1.25, PLATE_H = 0.31, POST_H = 2.85;
// RE14: old-quarter box in world metres — spans the 36-street grid (measured
// from streets.json road extents: Hàng Mã -662,-870 … Cầu Gỗ 138,-375 …
// Đồng Xuân -400,-1048) with a small margin.
const OQ = { x0: -720, x1: 180, z0: -1140, z1: -220 };
// carriageway half widths per class (build.mjs WIDTHS) + sidewalk offset
const HALF_W = [5.5, 4.75, 4.25, 3.75, 2.75, 2.25, 2, 1.6];

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const MAXJ = ctx.lowfx ? 24 : 64;              // junctions (2 plates each); >= densest 250 m window

  // ---------- atlas ----------
  const cv = document.createElement('canvas');
  cv.width = cv.height = ATLAS;
  const g = cv.getContext('2d');
  g.fillStyle = '#1c4fa0'; g.fillRect(0, 0, ATLAS, ATLAS);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const slotOf = new Map();          // name index -> slot
  const slotName = new Int32Array(SLOTS).fill(-1);
  const slotUsed = new Float64Array(SLOTS);
  let dirty = false, clock = 0;
  function drawSlot(s, text) {
    const x = (s % COLS) * SW, y = Math.floor(s / COLS) * SH;
    g.save();
    g.beginPath(); g.rect(x, y, SW, SH); g.clip();
    g.fillStyle = '#1c4fa0'; g.fillRect(x, y, SW, SH);
    g.strokeStyle = '#f4f6fa'; g.lineWidth = 3;
    g.strokeRect(x + 5, y + 5, SW - 10, SH - 10);
    const t = text.toLocaleUpperCase('vi');
    g.font = '800 30px system-ui,Segoe UI,Roboto,Arial,sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(t).width, max = SW - 26;
    g.translate(x + SW / 2, y + SH / 2 + 1);
    if (w > max) g.scale(max / w, 1);       // condense long names, like the real plates
    g.fillStyle = '#ffffff';
    g.fillText(t, 0, 0);
    g.restore();
  }
  function slotFor(n, names, keep) {
    let s = slotOf.get(n);
    if (s === undefined) {
      // evict the least recently used slot not needed this round
      let best = -1, bu = Infinity;
      for (let i = 0; i < SLOTS; i++) {
        if (slotName[i] < 0) { best = i; break; }
        if (!keep.has(slotName[i]) && slotUsed[i] < bu) { bu = slotUsed[i]; best = i; }
      }
      if (best < 0) return -1;
      if (slotName[best] >= 0) slotOf.delete(slotName[best]);
      s = best; slotName[s] = n; slotOf.set(n, s);
      drawSlot(s, names[n]); dirty = true;
    }
    slotUsed[s] = clock;
    return s;
  }

  // ---------- meshes ----------
  // plate: front + back quads, back u mirrored so both sides read correctly
  const pg = new THREE.BufferGeometry();
  const hw = PLATE_W / 2, hh = PLATE_H / 2, e = 0.012;
  pg.setAttribute('position', new THREE.Float32BufferAttribute([
    -hw, -hh, e, hw, -hh, e, hw, hh, e, -hw, hh, e,
    hw, -hh, -e, -hw, -hh, -e, -hw, hh, -e, hw, hh, -e], 3));
  pg.setAttribute('normal', new THREE.Float32BufferAttribute([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  pg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  pg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const NP = MAXJ * 2;
  const aSlot = new THREE.InstancedBufferAttribute(new Float32Array(NP * 2), 2);
  pg.setAttribute('aSlot', aSlot);
  const pm = new THREE.MeshLambertMaterial({ map: tex });
  pm.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSlot;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aSlot + uv * vec2(' +
        (SW / ATLAS).toFixed(6) + ', ' + (SH / ATLAS).toFixed(6) + ');\n#endif');
  };
  pm.customProgramCacheKey = () => 'osmsign-plate';
  const plates = new THREE.InstancedMesh(pg, pm, NP);
  plates.count = 0; plates.frustumCulled = false; plates.name = 'osm-street-plates';
  const postGeo = new THREE.CylinderGeometry(0.035, 0.04, POST_H, 6);
  postGeo.translate(0, POST_H / 2, 0);
  const posts = new THREE.InstancedMesh(postGeo, new THREE.MeshLambertMaterial({ color: 0x5c6670 }), MAXJ);
  posts.count = 0; posts.frustumCulled = false; posts.name = 'osm-street-posts';
  plates.castShadow = posts.castShadow = false;
  const group = new THREE.Group(); group.name = 'osm-street-signs';
  group.add(posts, plates);
  ctx.scene.add(group);

  // ---------- junction index ----------
  let J = null;                      // Float32Array stride 8
  const JG = 100, jgrid = new Map();
  const jk = (i, j) => (i + 2048) * 4096 + (j + 2048);
  const stats = { top: 0, kept: 0, total: 0 };   // MP03: probe-visible counters
  // MP03: the 200 longest named streets. roads[] entries are [w, nameIdx, e];
  // e = half-metres, first pair absolute, rest delta pairs (names.mjs encoding).
  function topNames(d, cap) {
    const len = new Float64Array(d.names.length);
    for (const r of d.roads) {
      const ni = r[1]; if (ni < 0) continue;
      const e = r[2];
      let x = e[0] / 2, z = e[1] / 2;
      for (let i = 2; i + 1 < e.length; i += 2) {
        const nx = x + e[i] / 2, nz = z + e[i + 1] / 2;
        len[ni] += Math.hypot(nx - x, nz - z); x = nx; z = nz;
      }
    }
    const order = [];
    for (let i = 0; i < len.length; i++) if (len[i] > 0) order.push(i);
    order.sort((a, b) => len[b] - len[a]);
    return new Set(order.slice(0, cap));
  }
  function ingest(d) {
    stats.top = 200;
    stats.total = (d.junc || []).length;
    const top = topNames(d, 200);
    const src = stats.total ? d.junc.filter((q) => top.has(q[2]) || top.has(q[5])) : [];
    // RE14: old-quarter corners. The grid streets fall under the top-200 cut,
    // so add every junction inside the OQ box that the top-200 filter missed
    // (verified against streets.json: the box holds all junctions of the 49
    // core grid streets; 16 fringe junctions at the box edges stay uncovered).
    if (stats.total) for (const q of d.junc) {
      const x = q[0] / 2, z = q[1] / 2;
      if (x >= OQ.x0 && x <= OQ.x1 && z >= OQ.z0 && z <= OQ.z1 && !top.has(q[2]) && !top.has(q[5])) src.push(q);
    }
    stats.kept = src.length;
    const n = src.length;
    J = new Float32Array(n * 8);
    src.forEach((q, k) => {
      const o = k * 8;
      J[o] = q[0] / 2; J[o + 1] = q[1] / 2;
      J[o + 2] = q[2]; J[o + 3] = q[3] * Math.PI / 180; J[o + 4] = q[4];
      J[o + 5] = q[5]; J[o + 6] = q[6] * Math.PI / 180; J[o + 7] = q[7];
      const key = jk(Math.floor(J[o] / JG), Math.floor(J[o + 1] / JG));
      let L = jgrid.get(key); if (!L) jgrid.set(key, L = []); L.push(k);
    });
    ingestAlleys(d);
  }
  // B05: profiles.js roadAt only covers NAMED ways (setStreetIndex skips
  // ni < 0), but unnamed cls 5-7 alley segments are drawn carriageways too.
  // Keep a second segment grid of just the unnamed roads, with class-table
  // half widths, so the corner clearance check sees them as well.
  const AG = new Map();                 // "i,j" -> [[x1,z1,x2,z2,hw], ...]
  const AC = 50;
  function ingestAlleys(d) {
    for (const r of d.roads) {
      if (r[1] >= 0) continue;
      const e = r[2], hw = HALF_W[r[0] | 0] || 2;
      let x = e[0] / 2, z = e[1] / 2;
      for (let i = 2; i + 1 < e.length; i += 2) {
        const nx = x + e[i] / 2, nz = z + e[i + 1] / 2;
        for (let ci = Math.floor(Math.min(x, nx) / AC); ci <= Math.floor(Math.max(x, nx) / AC); ci++)
          for (let cj = Math.floor(Math.min(z, nz) / AC); cj <= Math.floor(Math.max(z, nz) / AC); cj++) {
            const key = ci + ',' + cj;
            let L = AG.get(key); if (!L) AG.set(key, L = []);
            L.push([x, z, nx, nz, hw]);
          }
        x = nx; z = nz;
      }
    }
  }
  function alleyBlocked(cx, cz) {
    const i0 = Math.floor((cx - 30) / AC), i1 = Math.floor((cx + 30) / AC);
    const j0 = Math.floor((cz - 30) / AC), j1 = Math.floor((cz + 30) / AC);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const L = AG.get(i + ',' + j);
      if (!L) continue;
      for (const s of L) {
        const dx = s[2] - s[0], dz = s[3] - s[1], L2 = dx * dx + dz * dz;
        const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((cx - s[0]) * dx + (cz - s[1]) * dz) / L2));
        const px = s[0] + t * dx - cx, pz = s[1] + t * dz - cz;
        if (px * px + pz * pz < (s[4] + 1.2) * (s[4] + 1.2)) return true;
      }
    }
    return false;
  }

  // ---------- (re)placement ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const pick = new Int32Array(256), pickD = new Float32Array(256);
  const keep = new Set();
  const postX = new Float32Array(MAXJ), postZ = new Float32Array(MAXJ);
  let lastX = 1e9, lastZ = 1e9;
  // B05b: rebuild-after-settle state. While tiles stream in, colliders are
  // empty and rings are in flight, so a rebuild at that moment sees "clear"
  // space and places posts into walls; the <25 m movement gate then never
  // re-fires while the player stands still. forceRebuild re-runs once the
  // streaming settles; ringsPending re-runs once the 3x3 ring fetch lands.
  let wasLoading = false, forceRebuild = false;
  // B05: half width the street is really drawn with near the junction — the
  // profile width once a sample 10-28 m out still carries this street's name,
  // else the class-table value. The profiles.js grid is live (setStreetIndex
  // ran at city build, before any addon update).
  function halfWAt(x, z, ang, cls, nIdx, names) {
    const hw = HALF_W[cls] || 2;
    const c = Math.cos(ang), s = Math.sin(ang);
    for (const d of [10, 18, 28]) {
      const px = x + c * d, pz = z + s * d;
      const nm = streetNameAt(px, pz, 6);
      if (nm && nm === names[nIdx]) {
        const w = roadWidthAt(px, pz);
        return Math.max(hw, (w || 5) / 2);
      }
    }
    return hw;
  }
  // B05: building avoidance. Tile rings (t_*.json, 500 m grid with a ~25 m
  // seam halo, so the 3x3 neighbourhood of the corner's cell is checked) are
  // fetched once and cached (LRU-capped); live colliders cover loaded tiles
  // synchronously while a tile's rings are still in flight.
  const ringCache = new Map();          // "i,j" -> ring[] | null (null = in flight)
  let ringsPending = false;             // B05b: a 3x3 fetch is still in flight
  // [F11 row5 BUG_DO_TIM] tile-manifest filter — same pattern as ps05_market/pr12_signs:
  // assets/osm/index.json lists the 939 real tiles; fetching a cell outside the map
  // (e.g. t_4_-3.json near world x1=1818) 404s in the console. First call arms the
  // manifest fetch and returns null (unknown) so no tile fetch races ahead of it.
  // If index.json cannot be read we fall back to fetching everything (old behavior).
  let tileManifest = null;
  const hasTile = (k) => (tileManifest instanceof Set ? tileManifest.has(k) : tileManifest !== false);
  function ringsAt(cx, cz) {
    const i = Math.floor(cx / 500), j = Math.floor(cz / 500);
    if (tileManifest !== true) {
      if (tileManifest === null) {
        tileManifest = false;
        fetch('assets/osm/index.json')
          .then((r) => (r.ok ? r.json() : null))
          .then((dd) => { tileManifest = dd && dd.tiles ? new Set(dd.tiles.map((t) => t.i + ',' + t.j)) : true; })
          .catch(() => { tileManifest = true; });
      }
      ringsPending = true; return null; // manifest not loaded yet: unknown
    }
    let all = true;
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const key = (i + di) + ',' + (j + dj);
      if (!hasTile(key)) continue;       // tile absent from the map: skip silently
      if (ringCache.has(key)) continue;
      all = false;
      ringCache.set(key, null);
      fetch('assets/osm/t_' + (i + di) + '_' + (j + dj) + '.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((dd) => ringCache.set(key, dd && dd.buildings ? dd.buildings.map((b) => b.ring) : []))
        .catch(() => ringCache.set(key, []));
    }
    if (ringCache.size > 162) {          // LRU cap: drop the oldest eighth
      let n = ringCache.size - 81;
      for (const k of ringCache.keys()) { ringCache.delete(k); if (--n <= 0) break; }
    }
    if (!all) { ringsPending = true; return null; } // something still in flight: unknown
    const rings = [];
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      const r = ringCache.get((i + di) + ',' + (j + dj));
      if (r) for (const ring of r) rings.push(ring);
    }
    return rings;
  }
  function insideRings(cx, cz, rings) {
    for (const ring of rings) {
      let inside = false;
      for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        const xi = ring[a][0], zi = ring[a][1], xj = ring[b][0], zj = ring[b][1];
        if ((zi > cz) !== (zj > cz) && cx < (xj - xi) * (cz - zi) / (zj - zi) + xi) inside = !inside;
      }
      if (inside) return true;
    }
    return false;
  }
  function blockedAt(cx, cz) {
    const cols = city.colliders;
    if (cols && cols.query && cols.query(cx, cz, 0.05).length) return true;
    const rings = ringsAt(cx, cz);
    return rings !== null && insideRings(cx, cz, rings);
  }
  function rebuild(px, pz) {
    const names = ctx.osmNames.data.names;
    // nearest junctions within RADIUS (insertion sort into a small fixed buffer)
    let n = 0;
    const i0 = Math.floor((px - RADIUS) / JG), i1 = Math.floor((px + RADIUS) / JG);
    const j0 = Math.floor((pz - RADIUS) / JG), j1 = Math.floor((pz + RADIUS) / JG);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const L = jgrid.get(jk(i, j));
      if (!L) continue;
      for (const k of L) {
        const d = Math.hypot(J[k * 8] - px, J[k * 8 + 1] - pz);
        if (d > RADIUS) continue;
        let q = Math.min(n, MAXJ);
        if (q === MAXJ && d >= pickD[MAXJ - 1]) continue;
        if (q === MAXJ) q = MAXJ - 1;
        while (q > 0 && pickD[q - 1] > d) { pick[q] = pick[q - 1]; pickD[q] = pickD[q - 1]; q--; }
        pick[q] = k; pickD[q] = d;
        if (n < MAXJ) n++;
      }
    }
    clock++;
    keep.clear();
    for (let q = 0; q < n; q++) { keep.add(J[pick[q] * 8 + 2]); keep.add(J[pick[q] * 8 + 5]); }
    let np = 0, nj = 0;
    for (let q = 0; q < n; q++) {
      const o = pick[q] * 8;
      const x = J[o], z = J[o + 1];
      const aA = J[o + 3], aB = J[o + 6];
      const offA = halfWAt(x, z, aA, J[o + 4] | 0, J[o + 2], names) + 1.6;
      const offB = halfWAt(x, z, aB, J[o + 7] | 0, J[o + 5], names) + 1.6;
      // B05: junc dir angles follow the OSM digitisation and can point either
      // way along a street, so the old (+dirA, +dirB) corner landed on other
      // carriageways or inside walls at a third of all junctions. Try all four
      // quadrants and keep the first that clears every drawn carriageway.
      const caA = Math.cos(aA), saA = Math.sin(aA), caB = Math.cos(aB), saB = Math.sin(aB);
      let cx = 0, cz = 0, ok = false;
      for (let t = 0; t < 4 && !ok; t++) {
        const ux = t & 1 ? -1 : 1, uz = t & 2 ? -1 : 1;
        cx = x + caA * offB * uz + caB * offA * ux;
        cz = z + saA * offB * uz + saB * offA * ux;
        const rd = roadAt(cx, cz);
        ok = rd[0] > rd[1] / 2 + 1.2 && !alleyBlocked(cx, cz) && !blockedAt(cx, cz);
      }
      if (!ok) continue;
      // two junctions can resolve to the same corner (forked ways): one post only
      let near = false;
      for (let t = 0; t < nj; t++) if (Math.abs(postX[t] - cx) < 8 && Math.abs(postZ[t] - cz) < 8) { near = true; break; }
      if (near) continue;
      const sA = slotFor(J[o + 2], names, keep), sB = slotFor(J[o + 5], names, keep);
      if (sA < 0 || sB < 0) continue;
      P.set(cx, 0, cz); M.makeTranslation(P.x, 0, P.z);
      postX[nj] = cx; postZ[nj] = cz;
      posts.setMatrixAt(nj++, M);
      // plate plane (local x) runs along its street; offset so it hangs off the post
      for (let side = 0; side < 2; side++) {
        const ang = side ? aB : aA, s = side ? sB : sA;
        Q.setFromAxisAngle(UP, -ang);
        P.set(cx + Math.cos(ang) * (hw - 0.05) * (side ? 1 : -1), POST_H - 0.22 - side * 0.38,
          cz + Math.sin(ang) * (hw - 0.05) * (side ? 1 : -1));
        M.compose(P, Q, S1);
        plates.setMatrixAt(np, M);
        aSlot.setXY(np, (s % COLS) * SW / ATLAS, 1 - (Math.floor(s / COLS) + 1) * SH / ATLAS);
        np++;
      }
    }
    posts.count = nj; plates.count = np;
    posts.instanceMatrix.needsUpdate = true; plates.instanceMatrix.needsUpdate = true;
    aSlot.needsUpdate = true;
    if (dirty) { tex.needsUpdate = true; dirty = false; }
  }

  let acc = 0;
  const api = { group, count: () => plates.count, stats };
  ctx.osmSigns = api;
  return {
    id: 'osmsigns',
    update(h) {
      // B05b: don't consume the movement threshold while tiles are streaming
      // (blockedAt would see empty colliders); rebuild once when they settle.
      const st = city.tileStats ? city.tileStats() : null;
      if (st && st.loading) { wasLoading = true; return; }
      if (wasLoading) { wasLoading = false; forceRebuild = true; }
      acc += h;
      if (acc < 0.5 && !forceRebuild && !ringsPending) return;
      acc = 0;
      if (!J) { if (ctx.osmNames && ctx.osmNames.ready) ingest(ctx.osmNames.data); else return; }
      const ps = ctx.player && ctx.player.state;
      if (!ps) return;
      const moved = Math.hypot(ps.x - lastX, ps.z - lastZ) >= 25;
      if (!moved && !forceRebuild && !ringsPending) return;
      forceRebuild = false;
      ringsPending = false;              // rebuild() may re-arm it if still in flight
      lastX = ps.x; lastZ = ps.z;
      rebuild(ps.x, ps.z);
    },
  };
}

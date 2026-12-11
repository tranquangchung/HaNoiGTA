// street_signs.js — Hanoi's blue street-name plates ("PHỐ HÀNG ĐÀO", white on blue)
// on short posts at the corners of named-street junctions, ?map=osm only.
// Junctions come from streets.json (tools/osm/names.mjs) via ctx.osmNames.
// Cheap by design: two InstancedMeshes (posts + plates) = 2 draw calls; plates
// read their text from a 1024² canvas atlas (64 slots, LRU) through a
// per-instance UV offset; signs are re-picked only when the player has moved.

const ATLAS = 1024, SW = 256, SH = 64;           // slot 256x64 px -> 4 x 16 slots
const COLS = ATLAS / SW, ROWS = ATLAS / SH, SLOTS = COLS * ROWS;
const RADIUS = 200;                              // metres
const PLATE_W = 1.25, PLATE_H = 0.31, POST_H = 2.85;
// carriageway half widths per class (build.mjs WIDTHS) + sidewalk offset
const HALF_W = [5.5, 4.75, 4.25, 3.75, 2.75, 2.25, 2, 1.6];

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const MAXJ = ctx.lowfx ? 12 : 28;              // junctions (2 plates each)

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
  function ingest(d) {
    const n = d.junc.length;
    J = new Float32Array(n * 8);
    d.junc.forEach((q, k) => {
      const o = k * 8;
      J[o] = q[0] / 2; J[o + 1] = q[1] / 2;
      J[o + 2] = q[2]; J[o + 3] = q[3] * Math.PI / 180; J[o + 4] = q[4];
      J[o + 5] = q[5]; J[o + 6] = q[6] * Math.PI / 180; J[o + 7] = q[7];
      const key = jk(Math.floor(J[o] / JG), Math.floor(J[o + 1] / JG));
      let L = jgrid.get(key); if (!L) jgrid.set(key, L = []); L.push(k);
    });
  }

  // ---------- (re)placement ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const pick = new Int32Array(256), pickD = new Float32Array(256);
  const keep = new Set();
  const postX = new Float32Array(MAXJ), postZ = new Float32Array(MAXJ);
  let lastX = 1e9, lastZ = 1e9;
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
      const offA = HALF_W[J[o + 4] | 0] + 1.6, offB = HALF_W[J[o + 7] | 0] + 1.6;
      // corner between +dirA and +dirB, clear of both carriageways
      const cx = x + Math.cos(aA) * offB + Math.cos(aB) * offA;
      const cz = z + Math.sin(aA) * offB + Math.sin(aB) * offA;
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
  const api = { group, count: () => plates.count };
  ctx.osmSigns = api;
  return {
    id: 'osmsigns',
    update(h) {
      acc += h;
      if (acc < 0.5) return;
      acc = 0;
      if (!J) { if (ctx.osmNames && ctx.osmNames.ready) ingest(ctx.osmNames.data); else return; }
      const ps = ctx.player && ctx.player.state;
      if (!ps) return;
      if (Math.hypot(ps.x - lastX, ps.z - lastZ) < 25) return;
      lastX = ps.x; lastZ = ps.z;
      rebuild(ps.x, ps.z);
    },
  };
}

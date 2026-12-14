// pq05.js — PQ05 (WAVE 19): Old Quarter night mode.
// Streetlamp ground pools (decals under the EXACT runtime lamp globes), Hang Ma
// lantern strings + Ta Hien bulb strings (catenary across the street, airborne),
// flickering neon signs + closed shutters on corridor facades PC05 does not
// cover (Phố Hàng Mã, Phố Tạ Hiện). Data: assets/osm/pho_co/PQ05.json.
//   pools:    [[x,z,r],...]            centre = runtime globe world pos (lamps.js)
//   lanterns/bulbs: [[x,y,z,s],...]    y = height above local ground (PC20 rule)
//   wires:    [[[x,y,z]x7],...]        catenary polylines, y above ground
//   shutters: [{x,z,yaw,w},...]        yaw = facade normal direction (atan2(nz,nx))
//   signs:    [{x,y,z,yaw,w,h,name,cell,col,flk},...]
// Draws: 6 (pool IM / lantern IM / bulb IM / neon merged / shutter IM / dark
// merge of wires+housings) — within the BUDGET=6 cap.
// Colliders: NONE. Pools are flat additive decals; lanterns/bulbs/wires are
// airborne y>=2.7; signs are wall-flush above head height (y 2.68..3.23);
// shutters are flush on building fronts that already carry colliders —
// PC20 CONDITION-1 precedent (architecture-scale only).
// Atlas: 4 shared cells max, alloc order deterministic (0 stripes, 1-3 texts);
// null-alloc fallback = plain untextured materials. No real brands: the 3
// neon texts are invented shared shop slogans.
// Registry: pho_co/index.js — ONE import line ('./pq05.js') added there.
import { registerPhoCo } from './index.js';
import { registerGlobe } from '../night.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const AREA = { x: -262, z: -572, r: 800 }; // PC05 precedent: old_quarter bounding circle
const OPEN_A = 0.02, OPEN_B = 0.54;        // pc05 convention: day window of dayT
const NEON_TEXTS = ['QUÁN ĐÈN XANH', 'BIA TƯƠI 10 GIỜ', 'LỒNG ĐỎ 36'];
const TINTS = [[1.0, 0.28, 0.38], [0.32, 1.0, 0.55], [0.38, 0.66, 1.0],
               [1.0, 0.72, 0.32], [0.86, 0.46, 1.0]];
const DAYC = [0.15, 0.15, 0.19];           // unlit sign plate by day

const DBG = (typeof window !== 'undefined')
  ? (window.__pq05 = { state: 'init', errors: [], counts: null, draws: 6 })
  : null;

// Deferred registration (pc05 pattern): hoisted imports run this module body
// before the registry body; queueMicrotask keeps it TDZ-safe on both registry
// revisions (const MODS / lazy modStore).
const MOD = { id: 'PQ05', area: AREA, build };
if (typeof queueMicrotask === 'function') queueMicrotask(() => { try { registerPhoCo(MOD); } catch (e) { if (DBG) DBG.errors.push('reg:' + e.message); } });
else if (typeof setTimeout === 'function') setTimeout(() => registerPhoCo(MOD), 0);

// ---- module-cached atlas cells / materials / gradient tex (pc05 E05 pattern:
// they survive unload; emissives are RE-registered every build) ----
let MATS = null, CELLS = null, POOL_TEX = null;
let NEON = null;   // { attr, verts:[{i0,col,flk}] } set when neon mesh is built
let NIGHT_ON = null;

function stripeDraw(g, cell) { // corrugated steel shutter
  g.fillStyle = '#454a52'; g.fillRect(0, 0, cell, cell);
  g.fillStyle = '#343940';
  for (let y = 0; y < cell; y += 20) g.fillRect(0, y, cell, 9);
  g.fillStyle = '#22262b'; g.fillRect(0, 0, cell, 10); g.fillRect(0, cell - 10, cell, 10);
}
function textDraw(txt) { return (g, cell) => { // white glyphs; tinted by vertex color
  g.fillStyle = '#0b0b13'; g.fillRect(0, 0, cell, cell);
  g.strokeStyle = '#26263a'; g.lineWidth = 8; g.strokeRect(4, 4, cell - 8, cell - 8);
  let fs = 54; g.font = 'bold ' + fs + 'px sans-serif';
  while (g.measureText(txt).width > cell - 40 && fs > 16) { fs -= 4; g.font = 'bold ' + fs + 'px sans-serif'; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = '#ffffff'; g.shadowBlur = 14; g.fillStyle = '#ffffff';
  g.fillText(txt, cell / 2, cell / 2);
  g.fillText(txt, cell / 2, cell / 2);
}; }
function poolTex(THREE) { // radial falloff for the lamp pools (emissiveMap)
  if (POOL_TEX !== null) return POOL_TEX;
  const cv = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
  if (!cv) { POOL_TEX = null; return null; }
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  rg.addColorStop(0, '#ffffff'); rg.addColorStop(0.45, '#8a8a8a'); rg.addColorStop(1, '#000000');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  POOL_TEX = new THREE.CanvasTexture(cv);
  POOL_TEX.colorSpace = THREE.SRGBColorSpace;
  return POOL_TEX;
}
function ensureMats(ctx) {
  if (MATS) return MATS;
  const THREE = ctx.THREE;
  const atlas = ctx.atlas || null;
  let cells = null;
  if (atlas && typeof atlas.alloc === 'function') {
    const stripe = atlas.alloc(stripeDraw);
    const texts = NEON_TEXTS.map((t) => atlas.alloc(textDraw(t)));
    cells = { stripe: stripe || null, texts };
  }
  CELLS = cells;
  const gtex = poolTex(THREE);
  const poolParams = {
    color: 0x000000, emissive: 0xffc477, emissiveIntensity: 0.04, roughness: 1, metalness: 0,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  };
  if (gtex) poolParams.emissiveMap = gtex;
  MATS = {
    pool: new THREE.MeshStandardMaterial(poolParams),
    lantern: new THREE.MeshStandardMaterial({ color: 0x8a1f14, emissive: 0xff4a28, emissiveIntensity: 0.04, roughness: 0.55, metalness: 0 }),
    bulb: new THREE.MeshStandardMaterial({ color: 0xe9d9a6, emissive: 0xffd9a0, emissiveIntensity: 0.04, roughness: 0.30, metalness: 0 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 0.85, metalness: 0.2 }),
    // neon: unlit MeshBasic so per-sign vertex-colour flicker works (instanceColor/
    // emissiveIntensity are per-material, not per-sign); atlas texture as map.
    neon: new THREE.MeshBasicMaterial({
      map: (atlas && atlas.texture) || null, vertexColors: true,
      side: THREE.DoubleSide, toneMapped: false,
    }),
    shutter: (cells && cells.stripe && atlas.material)
      ? atlas.material()
      : new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.8, metalness: 0.3 }),
    shutterUV: !!(cells && cells.stripe),
  };
  return MATS;
}
function remapUV(g, c) { // PlaneGeometry/BoxGeometry uv 0..1 -> cell rect
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, c.u0 + uv.getX(i) * (c.u1 - c.u0), c.v0 + uv.getY(i) * (c.v1 - c.v0));
  uv.needsUpdate = true;
}

// facade normal (nx,nz) from gen yaw=atan2(nz,nx); three Y-rotation that maps
// local +z onto the normal: theta = PI/2 - yaw (Ry(th)*(0,0,1) = (sin th,0,cos th))
function yawToTheta(yaw) { return Math.PI / 2 - yaw; }

function build(ctx) {
  const THREE = ctx.THREE;
  const M = ensureMats(ctx);
  // E05: re-register emissives EVERY build (nightGlobes empties on layer dispose)
  registerGlobe(M.pool); registerGlobe(M.lantern); registerGlobe(M.bulb);
  const group = new THREE.Group();
  group.name = 'PQ05';
  const geos = [];
  const cols = []; // airborne / flush / flat only => no ground colliders (see header)
  const gyAt = (x, z) => (typeof ctx.groundY === 'function') ? ctx.groundY(x, z) : 0;

  ctx.load('pho_co/PQ05.json').then((D) => {
    if (!group.parent) return; // unloaded before data landed — abort, no leak
    if (!D || !D.pools) throw new Error('PQ05: bad data');
    const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(),
          p3 = new THREE.Vector3(), v3 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const counts = {};

    // ---- D1: lamp pools (additive radial decals under the runtime globes) ----
    const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2); geos.push(pg);
    const pm = new THREE.InstancedMesh(pg, M.pool, D.pools.length);
    pm.frustumCulled = false; pm.renderOrder = 2;
    D.pools.forEach((pl, i) => {
      p3.set(pl[0], gyAt(pl[0], pl[1]) + 0.03, pl[1]);
      v3.set(pl[2] * 2, 1, pl[2] * 2);
      pm.setMatrixAt(i, m4.compose(p3, q0, v3));
    });
    pm.instanceMatrix.needsUpdate = true;
    group.add(pm); counts.pools = D.pools.length;

    // ---- D2: Hang Ma lanterns (airborne IM, PC20 material convention) ----
    const lg = new THREE.SphereGeometry(0.17, 8, 6); lg.scale(1, 0.82, 1); geos.push(lg);
    const lm = new THREE.InstancedMesh(lg, M.lantern, D.lanterns.length);
    lm.frustumCulled = false;
    D.lanterns.forEach((l, i) => {
      p3.set(l[0], gyAt(l[0], l[2]) + l[1], l[2]);
      v3.set(l[3], l[3], l[3]);
      lm.setMatrixAt(i, m4.compose(p3, q0, v3));
    });
    lm.instanceMatrix.needsUpdate = true;
    group.add(lm); counts.lanterns = D.lanterns.length;

    // ---- D3: Ta Hien bulbs (airborne IM) ----
    const bg = new THREE.SphereGeometry(0.075, 6, 5); geos.push(bg);
    const bm = new THREE.InstancedMesh(bg, M.bulb, D.bulbs.length);
    bm.frustumCulled = false;
    D.bulbs.forEach((b, i) => {
      p3.set(b[0], gyAt(b[0], b[2]) + b[1], b[2]);
      v3.set(b[3], b[3], b[3]);
      bm.setMatrixAt(i, m4.compose(p3, q0, v3));
    });
    bm.instanceMatrix.needsUpdate = true;
    group.add(bm); counts.bulbs = D.bulbs.length;

    // ---- D4: neon signs (merged planes, per-sign cell UVs + vertex-colour
    // flicker driven by tick; unlit MeshBasic => per-sign brightness works) ----
    const planes = []; const verts = [];
    D.signs.forEach((s, i) => {
      const cell = (CELLS && CELLS.texts && CELLS.texts[(s.cell || 1) - 1]) || null;
      const g = new THREE.PlaneGeometry(s.w, s.h);
      if (cell) remapUV(g, cell);
      const n = g.attributes.position.count; // 4
      const carr = new Float32Array(n * 3);
      for (let v = 0; v < n; v++) { carr[v * 3] = DAYC[0]; carr[v * 3 + 1] = DAYC[1]; carr[v * 3 + 2] = DAYC[2]; }
      g.setAttribute('color', new THREE.BufferAttribute(carr, 3));
      const nx = Math.cos(s.yaw), nz = Math.sin(s.yaw);
      p3.set(s.x + nx * 0.07, gyAt(s.x, s.z) + s.y, s.z + nz * 0.07);
      q0.setFromAxisAngle(up, yawToTheta(s.yaw));
      v3.set(1, 1, 1);
      g.applyMatrix4(m4.compose(p3, q0, v3));
      planes.push(g);
      verts.push({ i0: i * n, col: TINTS[(s.col || 0) % TINTS.length], flk: s.flk || 0 });
    });
    const ng = mergeGeometries(planes); planes.forEach((g) => g.dispose());
    geos.push(ng);
    const nm = new THREE.Mesh(ng, M.neon);
    nm.frustumCulled = false;
    group.add(nm); counts.signs = D.signs.length;
    NEON = { attr: ng.attributes.color, verts };
    NIGHT_ON = null;

    // ---- D5: closed shutters (IM, stripe cell or plain steel fallback) ----
    const sg = new THREE.BoxGeometry(1, 2.6, 0.08);
    if (M.shutterUV) remapUV(sg, CELLS.stripe);
    const sc = new Float32Array(sg.attributes.position.count * 3).fill(1);
    sg.setAttribute('color', new THREE.BufferAttribute(sc, 3)); // atlas mat has vertexColors
    geos.push(sg);
    const sm = new THREE.InstancedMesh(sg, M.shutter, D.shutters.length);
    sm.frustumCulled = false;
    D.shutters.forEach((sh, i) => {
      const nx = Math.cos(sh.yaw), nz = Math.sin(sh.yaw);
      p3.set(sh.x + nx * 0.05, gyAt(sh.x, sh.z) + 1.35, sh.z + nz * 0.05);
      q0.setFromAxisAngle(up, yawToTheta(sh.yaw));
      v3.set(sh.w, 1, 1);
      sm.setMatrixAt(i, m4.compose(p3, q0, v3));
    });
    sm.instanceMatrix.needsUpdate = true;
    group.add(sm); counts.shutters = D.shutters.length;

    // ---- D6: dark statics — wire catenaries + shutter housings (merged) ----
    const parts = [];
    const signAt = (x, z) => D.signs.some((s) => Math.abs(s.x - x) < 1.5 && Math.abs(s.z - z) < 1.5);
    for (const w of D.wires) {
      for (let k = 0; k < w.length - 1; k++) {
        const a = w[k], b = w[k + 1];
        const ay = gyAt(a[0], a[2]) + a[1], by = gyAt(b[0], b[2]) + b[1];
        const dx = b[0] - a[0], dy = by - ay, dz = b[2] - a[2];
        const len = Math.hypot(dx, dy, dz);
        if (len < 1e-4) continue;
        const cg = new THREE.CylinderGeometry(0.018, 0.018, len, 4, 1, true);
        const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
        q0.setFromUnitVectors(up, dir);
        p3.set((a[0] + b[0]) / 2, (ay + by) / 2, (a[2] + b[2]) / 2);
        cg.applyMatrix4(m4.compose(p3, q0, v3.set(1, 1, 1)));
        parts.push(cg);
      }
    }
    for (const sh of D.shutters) {
      if (signAt(sh.x, sh.z)) continue; // sign plate replaces the housing
      const nx = Math.cos(sh.yaw), nz = Math.sin(sh.yaw);
      const hg = new THREE.BoxGeometry(sh.w + 0.3, 0.24, 0.22);
      p3.set(sh.x + nx * 0.06, gyAt(sh.x, sh.z) + 2.75, sh.z + nz * 0.06);
      q0.setFromAxisAngle(up, yawToTheta(sh.yaw));
      hg.applyMatrix4(m4.compose(p3, q0, v3.set(1, 1, 1)));
      parts.push(hg);
    }
    const dg = mergeGeometries(parts); parts.forEach((g) => g.dispose());
    geos.push(dg);
    const dm = new THREE.Mesh(dg, M.dark);
    dm.frustumCulled = false;
    group.add(dm); counts.wires = D.wires.length; counts.housings = D.shutters.length;

    if (DBG) { DBG.state = 'built'; DBG.counts = counts; }
  }).catch((err) => {
    if (DBG) { DBG.state = 'error'; DBG.errors.push(String((err && err.message) || err)); }
  });
  return { group, cols, geos, draws: 6, tick };
}

// neon flicker modes: 0 steady breathe, 1 hard stutter, 2 slow dropouts
function flickK(t, mode) {
  if (mode === 0) return 0.9 + 0.1 * Math.sin(t * 1.7);
  if (mode === 1) return (Math.sin(t * 11.0) + Math.sin(t * 17.3)) > -1.2 ? 0.95 : 0.30;
  const s = Math.sin(t * 0.9) * Math.sin(t * 7.7);
  return s > 0.6 ? 0.35 : 0.85 + 0.15 * Math.sin(t * 23.0);
}

function tick(t, x, z) {
  if (!NEON) return; // data not landed yet
  const GH = (typeof window !== 'undefined') ? window.GH : null;
  const dayT = (GH && GH.state && typeof GH.state.dayT === 'number') ? GH.state.dayT : ((t / 900) % 1);
  const night = !(dayT >= OPEN_A && dayT <= OPEN_B);
  const arr = NEON.attr.array;
  if (night) {
    for (const s of NEON.verts) {
      const k = flickK(t, s.flk);
      for (let v = 0; v < 4; v++) {
        const o = (s.i0 + v) * 3;
        arr[o] = s.col[0] * k; arr[o + 1] = s.col[1] * k; arr[o + 2] = s.col[2] * k;
      }
    }
    NEON.attr.needsUpdate = true;
  } else if (NIGHT_ON !== false) {
    for (let i = 0; i < arr.length; i += 3) { arr[i] = DAYC[0]; arr[i + 1] = DAYC[1]; arr[i + 2] = DAYC[2]; }
    NEON.attr.needsUpdate = true;
  }
  NIGHT_ON = night;
}
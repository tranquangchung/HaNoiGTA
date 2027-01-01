// tro_duoingo.js — ch9m44 "Tóm ông bán đất": the land seller runs off with the
// deposit money down a Hanoi alley; Minh chases on foot. Daytime 15:00 always
// (dayT forced, restored in end). Pure rules on top (s = metres down the alley,
// x = metres across it), node testable; three.js scene below. The alley is
// STRAIGHT and ends in a dead end: the seller stays 8-15 m ahead, centred in
// frame, and is tackled only at the dead end. Clean running holds 8 m; one
// stumble costs 2.5 m + 0.5 s wobble; gap > 15.5 = he got away.
// All walls/obstacles are kho models (nha_ong facades, stools, jars, trays,
// cart, boxes) — no hand-built BoxGeometry walls or props.
// Own GLTFLoader instead of muon_xe: muon fetched the kho GLBs but its
// get/inst callbacks died silently (try{cb}catch swallow), so nothing rendered.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const HALF = 1.8, MR = 0.3;                    // alley half-width, Minh radius
export const RUN_V = 5.5, LAT_V = 2.8;                // forward (visual) / lateral m/s
export const JUMP_H = 0.9, JUMP_T = 0.6;              // jump: 0.9 m high, 0.6 s
export const GAP0 = 9, CATCH = 1.2, LOST = 15.5;      // seller gap, metres (band 8-15)
export const GAPMIN = 8;                              // camera keeps him >= 8 m ahead
export const CLOSE = 0.3, SLIP = 2.5, WOB = 0.5;      // closing m/s, stumble loss, wobble s
export const SEE_A = 1.2;                             // thrown stuff visible >= 1.2 s ahead
export const PATH_LEN = 260;                          // straight alley length, m
// kinds: w = metres across, jump = 1 means Space clears it. Visuals are kho
// models (see OBSK); w stays the collision width.
export const KIND = {
  xe: { w: 0.85, jump: 0 },    // red plastic stool (ghe_do)
  cay: { w: 0.6, jump: 0 },    // clay jar (chum_lam)
  bun: { w: 1.5, jump: 0 },    // vendor cart (xe_day_quan)
  ba: { w: 0.7, jump: 0, lady: 1 }, // old lady picking vegetables
  tu: { w: 1.25, jump: 0 },    // low produce tray, long side down the alley (thung_trai_cay)
  ghe: { w: 0.75, jump: 1 },   // stool he threw
  chan: { w: 0.7, jump: 1 },   // pot cluster he threw (chum_cu)
  gio: { w: 0.7, jump: 1 },    // fruit tray he threw (thung_trai_cay)
  cho: { w: 0.6, jump: 1 },    // unused (no dog in kho)
  bau: { w: 3.4, jump: 1 },    // unused (no threshold in kho)
};
export const DODGE = ['xe', 'cay', 'bun', 'tu'], JUMPK = ['ghe', 'chan', 'gio'];

// ---------------------------------------------------------------- path (pure)
// STRAIGHT alley, sampled every 0.5 m into pts[]; ends at a dead end so the
// seller never runs out of frame and the tackle happens against the wall.
const PSTEP = 0.5;
export function buildPath(rnd, len) {
  rnd = rnd || Math.random;
  const pts = [{ x: 0, z: 0, th: 0 }]; let z = 0, s = 0;
  const n = Math.round(len / PSTEP);
  for (let i = 0; i < n; i++) { z += PSTEP; pts.push({ x: 0, z, th: 0 }); s += PSTEP; }
  return { pts, step: PSTEP, len: s };
}
export function pathAt(P, s) {
  const i = Math.max(0, Math.min(P.pts.length - 1.001, s / P.step));
  const a = P.pts[i | 0], b = P.pts[(i | 0) + 1] || a, u = i - (i | 0);
  return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, th: a.th + (b.th - a.th) * u };
}

// ---------------------------------------------------------------- obstacles (pure)
// One row = 1-2 items. A dodge row must always leave a lane >= 1.1 m wide;
// jump rows are cleared with Space (the threshold spans the whole alley).
const PL = 1.1;                                          // min free lane, metres
function gapOf(items) {
  const it = items.slice().sort((p, q) => p[0] - q[0]);   // sort by start: one item can nest inside another
  let cur = -HALF, best = 0;
  for (const [a, b] of it) { best = Math.max(best, a - cur); cur = Math.max(cur, b); }
  return Math.max(best, HALF - cur);
}
function dodgeRow(rnd, s) {
  for (let t = 0; t < 16; t++) {
    const items = [], n = rnd() < 0.5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const k = DODGE[(rnd() * DODGE.length) | 0], w = KIND[k].w;
      items.push({ s: s + rnd() * 0.5, x: -HALF + w / 2 + rnd() * (2 * HALF - w), k, w });
    }
    items.sort((a, b) => a.x - b.x);
    if (gapOf(items.map((o) => [o.x - o.w / 2, o.x + o.w / 2])) >= PL) return items;
  }
  const k = DODGE[(rnd() * DODGE.length) | 0], w = KIND[k].w;   // guaranteed single side item
  return [{ s, x: (rnd() < 0.5 ? -1 : 1) * (HALF - w / 2 - 0.06), k, w }];
}
function jumpRow(rnd, s) {
  const k = JUMPK[(rnd() * JUMPK.length) | 0], w = KIND[k].w;
  return [{ s, x: -HALF + w / 2 + 0.1 + rnd() * (2 * HALF - w - 0.2), k, w, jump: 1 }];
}
function ladyRow(rnd, s) {
  const w = KIND.ba.w;
  return [{ s, x: (rnd() < 0.5 ? -1 : 1) * (HALF - w / 2 - 0.15), k: 'ba', w, lady: 1 }];
}
export function genObs(rnd, sFrom, sTo) {
  rnd = rnd || Math.random;
  const obs = [];
  for (let s = sFrom; s < sTo;) {
    const r = rnd();
    const row = r < 0.52 ? dodgeRow(rnd, s) : r < 0.72 ? jumpRow(rnd, s) : r < 0.84 ? ladyRow(rnd, s) : [];
    for (const o of row) obs.push(Object.assign({ hit: 0, thrown: 0, fly: -1, passed: 0 }, o));
    s += 7 + rnd() * 5.5;
  }
  return obs.sort((a, b) => a.s - b.s);
}
// nearest open-lane gaps of the row ahead (dodge items only — jump stuff is cleared)
export function laneAt(G) {
  let s0 = Infinity;
  for (const o of G.obs) if (!o.hit && !o.jump && o.s > G.s - 0.4 && o.s < G.s + 6 && o.s < s0) s0 = o.s;
  if (s0 === Infinity) return { s: 0, gaps: [[-HALF, HALF]] };
  const items = G.obs.filter((o) => !o.hit && !o.jump && Math.abs(o.s - s0) < 1.6)
    .map((o) => [o.x - o.w / 2, o.x + o.w / 2]).sort((a, b) => a[0] - b[0]);
  const gaps = []; let cur = -HALF;
  for (const [a, b] of items) { if (a > cur) gaps.push([cur, Math.min(a, HALF)]); cur = Math.max(cur, b); }
  if (cur < HALF) gaps.push([cur, HALF]);
  return { s: s0, gaps };
}
// nearest jump obstacle ahead (for the Space timing)
export function jumpAt(G) {
  let best = null, bd = 6.5;
  for (const o of G.obs) {
    if (!o.jump || o.hit || o.passed || o.s <= G.s + 0.1) continue;
    const d = o.s - G.s; if (d < bd) { bd = d; best = o; }
  }
  return best ? { o: best, d: bd } : null;
}

// ---------------------------------------------------------------- run state (pure)
export function newGame(rnd) {
  rnd = rnd || Math.random;
  const G = { rnd, P: buildPath(rnd, PATH_LEN), s: 0, x: 0, lat: 0, y: 0, jt: 0, gap: GAP0, wob: 0, t: 0, phase: 'run', ev: [], stum: 0, left: 0, right: 0, jreq: 0, scold: 0 };
  G.obs = genObs(rnd, 20, PATH_LEN - 40);
  return G;
}
function slip(G) { G.gap += SLIP; G.wob = WOB; G.stum++; }
export function step(G, h, inp) {
  if (G.phase !== 'run') return;
  G.t += h; G.scold = Math.max(0, G.scold - h);
  const want = (inp && inp.l ? 1 : 0) - (inp && inp.r ? 1 : 0);   // +x is the LEFT side of the screen (the camera looks down +z)
  G.lat += (want * LAT_V - G.lat) * Math.min(1, h * 12);
  if (G.wob > 0) { G.wob -= h; G.lat *= 0.4; }
  G.x += G.lat * h;
  const lim = HALF - MR;
  if (G.x > lim) { G.x = lim; G.lat = 0; } else if (G.x < -lim) { G.x = -lim; G.lat = 0; }
  if ((inp && inp.j) && G.jt <= 0) { G.jt = JUMP_T; G.ev.push('nhay'); }
  if (G.jt > 0) {
    G.jt -= h; const u = 1 - Math.max(0, G.jt) / JUMP_T;
    G.y = 4 * JUMP_H * u * (1 - u); if (G.jt <= 0) { G.jt = 0; G.y = 0; }
  }
  const v = G.wob > 0 ? RUN_V * 0.5 : RUN_V;
  const p0 = G.s; G.s += v * h;
  G.gap += (G.wob > 0 ? 1.6 : -CLOSE) * h;
  const win = 0.3 + v * h * 0.6;
  for (const o of G.obs) {
    if (o.hit || o.passed || o.s < p0 - win || o.s > G.s + win) continue;
    if (Math.abs(o.s - G.s) > win) continue;
    if (Math.abs(o.x - G.x) >= o.w / 2 + MR - 0.04) continue;
    o.hit = 1;
    if (o.lady) { slip(G); G.scold = 1.8; G.ev.push(['ma', o]); }         // Minh dodges, the lady scolds
    else if (o.jump && G.y > 0.3) G.ev.push(['bo', o]);                    // clean jump over
    else { slip(G); G.ev.push(['vap', o]); }
  }
  for (const o of G.obs) if (!o.passed && o.s < G.s - 1) o.passed = 1;
  // gap stays in the on-screen band [GAPMIN, LOST]; the dead end closes it for good
  if (G.gap < GAPMIN) G.gap = GAPMIN;
  const sEnd = G.P.len - 0.6;
  const eff = Math.min(G.gap, sEnd - G.s);
  if (eff <= CATCH) { G.gap = Math.max(eff, 0); G.phase = 'tam'; G.ev.push('tom'); }
  else if (G.gap > LOST) { G.phase = 'thoat'; G.ev.push('chay'); }
}
export function resetRun(G) {                                // replay from the alley start
  Object.assign(G, { s: 0, x: 0, lat: 0, y: 0, jt: 0, gap: GAP0, wob: 0, t: 0, phase: 'run', ev: [], stum: 0, scold: 0, left: 0, right: 0, jreq: 0 });
  for (const o of G.obs) { o.hit = 0; o.passed = 0; o.thrown = 0; o.fly = -1; }
}

// ---------------------------------------------------------------- visuals: shared caches
let VC = null;
function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function cv2(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function texGround(T) {                                        // cracked alley concrete, oil stains
  const [cv, q] = cv2(256, 256);
  q.fillStyle = '#8b8377'; q.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    q.fillStyle = ['rgba(110,102,90,.4)', 'rgba(150,142,128,.3)', 'rgba(96,90,80,.35)'][i % 3];
    q.beginPath(); q.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 24, 5 + Math.random() * 16, Math.random() * 3, 0, 7); q.fill();
  }
  q.fillStyle = 'rgba(52,48,42,.4)';                           // oil stains
  for (let i = 0; i < 5; i++) { q.beginPath(); q.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 14, 6 + Math.random() * 8, 0, 0, 7); q.fill(); }
  q.strokeStyle = 'rgba(60,56,50,.6)'; q.lineWidth = 1.6;      // cracks
  for (let i = 0; i < 6; i++) {
    let x = Math.random() * 256, y = Math.random() * 256; q.beginPath(); q.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; q.lineTo(x, y); }
    q.stroke();
  }
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t;
}
function texSign(T) {                                          // "KHOAN CẮT BÊ TÔNG" sign, no phone number
  const [cv, q] = cv2(512, 256);
  q.fillStyle = '#b93a2b'; q.fillRect(0, 0, 512, 256);
  q.strokeStyle = '#f4e9d2'; q.lineWidth = 10; q.strokeRect(10, 10, 492, 236);
  q.fillStyle = '#f8f1de'; q.textAlign = 'center'; q.textBaseline = 'middle';
  q.font = '900 84px system-ui,sans-serif';
  q.fillText('KHOAN CẮT', 256, 82); q.fillText('BÊ TÔNG', 256, 178);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}
function texHalo(T) {                                          // soft radial glow, the seller's halo sprite
  const [cv, q] = cv2(128, 128);
  const gr = q.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,228,178,.95)'); gr.addColorStop(0.45, 'rgba(255,196,106,.38)'); gr.addColorStop(1, 'rgba(255,196,106,0)');
  q.fillStyle = gr; q.fillRect(0, 0, 128, 128);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; return t;
}

function vc(K) {
  if (!VC) {
    const T = K.THREE;
    VC = {
      box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(0.5, 0.5, 1, 10), sph: new T.SphereGeometry(0.5, 8, 6),
      floor: new T.MeshLambertMaterial({ map: texGround(T) }),
      sign: new T.MeshBasicMaterial({ map: texSign(T) }),
      mats: {},
    };
  }
  return VC;
}
let K0 = null;                                                 // THREE holder, set in init
const GLBT = {};                                               // name -> Promise<scene|null>
function glb(name) {                                           // cached kho GLB fetch; null on failure, never throws
  if (!GLBT[name]) GLBT[name] = new GLTFLoader().loadAsync('assets/muon/kho/' + name + '.glb')
    .then((g) => g.scene)
    .catch((e) => { console.warn('[duoingo] glb fail ' + name + ': ' + (e && e.message)); return null; });
  return GLBT[name];
}
function kho(g, name, x, y, z, ry, hide) {                     // kho model clone into a group; hide stand-ins
  if (!g) return;
  glb(name).then((root) => {
    if (!root || !g.parent) return;                            // mission ended while loading
    if (hide) for (const o of hide) o.visible = false;
    const c = root.clone(true);
    c.position.set(x || 0, y || 0, z || 0);
    if (ry) c.rotation.y = ry;
    g.add(c);
  });
}
function instK(name, count) {                                  // InstancedMesh set, one per material node
  return glb(name).then((root) => {
    if (!root) return null;
    const T = K0.THREE, group = new T.Group(), ims = [];
    root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert();   // bake node transforms into the geometry
    root.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh) return;
      const geo = o.geometry.clone();
      geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!geo.boundingBox) geo.computeBoundingBox();
      const mc = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
        const c = m.clone(); c.side = T.DoubleSide; return c;   // facade normals may face either way
      });
      const im = new T.InstancedMesh(geo, Array.isArray(o.material) ? mc : mc[0], count);
      im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false;
      ims.push(im); group.add(im);
    });
    const zero = new T.Matrix4().makeScale(0, 0, 0);
    for (const im of ims) for (let i = 0; i < count; i++) im.setMatrixAt(i, zero);
    let fz = -1e9;                                             // facade plane: model +Z face (shutter side)
    for (const im of ims) if (im.geometry.boundingBox) fz = Math.max(fz, im.geometry.boundingBox.max.z);
    return {
      group, fz: fz > -1e8 ? fz : 3,
      set(i, mat) { for (const im of ims) im.setMatrixAt(i, mat); },
      hide(i) { for (const im of ims) im.setMatrixAt(i, zero); },
      flush() { for (const im of ims) im.instanceMatrix.needsUpdate = true; },
      count(n) { for (const im of ims) im.count = n; },
    };
  });
}
// materials cached by colour so 10 enter/exit cycles do not leak
function lam(c) { const V = vc(K0); return V.mats[c] || (V.mats[c] = new K0.THREE.MeshLambertMaterial({ color: c })); }
function bas(c) { const V = vc(K0); return V.mats['b' + c] || (V.mats['b' + c] = new K0.THREE.MeshBasicMaterial({ color: c })); }
function bX(c, w, h, d, x, y, z, ry, rx) {                     // box mesh, coloured Lambert (props, obstacles)
  const m = new K0.THREE.Mesh(vc(K0).box, lam(c));
  m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0);
  if (ry) m.rotation.y = ry; if (rx) m.rotation.x = rx || 0;
  return m;
}
function cX(c, dia, h, x, y, z, rz) {
  const m = new K0.THREE.Mesh(vc(K0).cyl, lam(c));
  m.scale.set(dia, h, dia); m.position.set(x || 0, y || 0, z || 0);
  if (rz) m.rotation.z = rz;
  return m;
}
function sX(c, dia, x, y, z) {
  const m = new K0.THREE.Mesh(vc(K0).sph, lam(c));
  m.scale.setScalar(dia); m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function gX(c, w, h, x, y, z) {                                // glowing cell (window, stove, TV)
  const m = new K0.THREE.Mesh(vc(K0).box, bas(c));
  m.scale.set(w, h, 0.05); m.position.set(x || 0, y || 0, z || 0);
  return m;
}

// ---------------------------------------------------------------- obstacle visuals
// Origin at floor, +z = down the alley. ONLY kho models - no hand-built
// geometry. People ('ba') get a realPerson separately. 'tu'/'gio' are trays
// with the long side down the alley so the free lane stays visible.
const OBSK = { xe: 'ghe_do', cay: 'chum_lam', bun: 'xe_day_quan', tu: 'thung_trai_cay', ghe: 'ghe_do', chan: 'chum_cu', gio: 'thung_trai_cay', ba: 'ghe_do' };
const OBSR = { tu: Math.PI / 2, gio: Math.PI / 2 };             // tray long-axis rotation
function obsMesh(o, i) {
  const r = mulberry(i * 7919 + o.k.charCodeAt(0) * 31), g = new K0.THREE.Group();
  const name = OBSK[o.k];
  if (name) kho(g, name, (r() - 0.5) * 0.24, 0, (r() - 0.5) * 0.24, (OBSR[o.k] || 0) + (r() - 0.5) * 0.7, null);
  return g;
}

// ---------------------------------------------------------------- alley chunks (instanced)
// The walls are real kho house facades drawn as InstancedMeshes over a window
// that follows the runner (rebuildHouses); buildChunk only lays ground slabs.
const HEDGE = 2.35;                                            // facade plane offset from the lane axis, m
const HIDX = { nha_ong3: 0, nha_ong4: 1, nha_ong1: 2 };
function buildChunk(i, st) {
  const G = st.G, p = pathAt(G.P, i * 4 + 2), th = p.th;
  const cs = Math.cos(th), sn = Math.sin(th), r = mulberry(i * 48271 + st.seed);
  const GR = [];
  const put = (arr, lat, y, lz, w, h, d, c) => arr.push({ x: p.x + lat * cs + lz * sn, y, z: p.z - lat * sn + lz * cs, w, h, d, c, ry: th, rx: 0, tv: false });
  put(GR, 0, 0.02, 0, 4.4, 0.06, 4.24, r() < 0.5 ? 0xffffff : 0xe8e2d4);
  return { grounds: GR };
}
const _m4 = () => new K0.THREE.Matrix4();
function writeIM(im, j, rec, col) {
  const q = new K0.THREE.Quaternion().setFromEuler(new K0.THREE.Euler(rec.rx || 0, rec.ry || 0, 0, 'YXZ'));
  const m = _m4().compose(new K0.THREE.Vector3(rec.x, rec.y, rec.z), q, new K0.THREE.Vector3(rec.w, rec.h, rec.d));
  im.setMatrixAt(j, m);
  if (col) im.setColorAt(j, new K0.THREE.Color(rec.c));
}
function rebuild(st) {                                         // rebuild only the chunks in view
  const a = Math.max(0, st.win0), b = Math.min(st.nCh - 1, st.win1);
  let ngr = 0;
  for (let i = a; i <= b; i++) {
    const c = st.chunks[i] || (st.chunks[i] = buildChunk(i, st));
    for (const rec of c.grounds) if (ngr < st.fcap) writeIM(st.floorIM, ngr++, rec, true);
  }
  st.floorIM.count = ngr;
  st.floorIM.instanceMatrix.needsUpdate = true;
  if (st.floorIM.instanceColor) st.floorIM.instanceColor.needsUpdate = true;
  rebuildHouses(st, a, b);
}
function rebuildHouses(st, a, b) {                             // contiguous house fronts, both sides
  const H = st.hsets; if (!H) return;
  const G = st.G, T = K0.THREE, cnt = [0, 0, 0];
  const m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  for (let i = a; i <= b; i++) {
    const p = pathAt(G.P, i * 4 + 2), th = p.th, cs = Math.cos(th), sn = Math.sin(th);
    for (let sd = -1; sd <= 1; sd += 2) {
      const t = (i * 7 + (sd > 0 ? 3 : 0) + st.seed) % 10;
      const name = t < 5 ? 'nha_ong3' : t < 9 ? 'nha_ong4' : 'nha_ong1';
      const set = H[HIDX[name]]; if (!set) continue;
      const lat = sd * (HEDGE + (set.fz || 3));                // origin is the house centre: push back by facade depth
      v.set(p.x + lat * cs, 0, p.z - lat * sn);
      e.set(0, th + (sd < 0 ? Math.PI / 2 : -Math.PI / 2), 0, 'YXZ');
      q.setFromEuler(e); m.compose(v, q, one);
      set.set(cnt[HIDX[name]], m); cnt[HIDX[name]]++;
    }
  }
  for (let k = 0; k < 3; k++) if (H[k]) { H[k].count(cnt[k]); H[k].flush(); }
}
function wireGeom(st) {                                        // tangled wires crossing overhead
  const G = st.G, pos = [];
  const openS = (s) => (s < 4 || (s > 152 && s < 168) || (s > 296 && s < 328));
  for (let s = 9; s < G.P.len - 12; s += 9) {
    if (openS(s)) continue;
    const p = pathAt(G.P, s), th = p.th, cs = Math.cos(th), sn = Math.sin(th);
    let prev = null;
    for (let k = 0; k <= 5; k++) {
      const u = k / 5, lat = -1.92 + u * 3.84;
      const y = 4.75 - Math.sin(u * Math.PI) * 0.55;
      const x = p.x + lat * cs, z = p.z - lat * sn;
      if (prev) pos.push(prev[0], prev[1], prev[2], x, y, z);
      prev = [x, y, z];
    }
  }
  const geo = new K0.THREE.BufferGeometry();
  geo.setAttribute('position', new K0.THREE.Float32BufferAttribute(pos, 3));
  return new K0.THREE.LineSegments(geo, new K0.THREE.LineBasicMaterial({ color: 0x1f2126 }));
}
// The city street runs straight through this block: awnings, tarpaulins and
// crates poke into the chase corridor. Hide whatever sits inside the tube
// around the path (wider tube at the well yard + market openings), and put it
// all back in end().
function purgeCity(st, K, win) {
  const P = st.G.P, own = new Set();
  st.root.traverse((o) => own.add(o));
  for (const c of st.chars) c.g.traverse((o) => own.add(o));
  for (const g of st.queue) g.traverse((o) => own.add(o));
  if (st.conf) st.conf.traverse((o) => own.add(o));
  if (K.ctx.player && K.ctx.player.group) K.ctx.player.group.traverse((o) => own.add(o));   // never purge Minh's own body
  if (!win) K.ctx.scene.updateMatrixWorld(true);               // init runs before the first render:
  const s0 = win ? Math.max(0, win[0]) : 0;                    // city transforms are stale until now
  const s1 = win ? Math.min(P.len, win[1]) : P.len;
  const ps = [];
  for (let s = s0; s <= s1; s += 2) ps.push(pathAt(P, s));
  const px = st.p0.x, pz = st.p0.z, cr = Math.cos(st.ry), sr = Math.sin(st.ry);
  const zero = new K0.THREE.Matrix4().makeScale(0, 0, 0);
  const hits = [];
  const inCorr = (lx, ly, lz, r) => {                          // r = prop margin: an awning anchored
    if (ly + r < -0.3 || ly - r > 4.7 || lz < -12 || lz > P.len + 12) return false;
    for (let k = 0; k < ps.length; k++) {
      const p = ps[k], dx = lx - p.x, dz = lz - p.z;
      const s = s0 + k * 2;                                    // on the wall still hangs into the lane
      const rad = (s > 146 && s < 174) || (s > 290 && s < 334) ? 6.6 : 2.7;
      const R = rad + r;                                       // yard + market open to a wider tube
      if (dx * dx + dz * dz > R * R) continue;
      const th = p.th, cs = Math.cos(th), sn = Math.sin(th);
      const lat = dx * cs - dz * sn;
      if (lat > -R && lat < R) return true;
    }
    return false;
  };
  const loc = (v) => {
    const dx = v.x - px, dz = v.z - pz;
    return [(dx * cr - dz * sr), v.y - st.y, (dx * sr + dz * cr)];
  };
  const mm = new K0.THREE.Matrix4(), pm = new K0.THREE.Matrix4(), v = new K0.THREE.Vector3();
  K.ctx.scene.traverse((o) => {
    if (own.has(o) || !(o.isMesh || o.isInstancedMesh)) return;
    if (!o.isInstancedMesh) {
      if (!o.visible) return;                                  // already purged earlier
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const bs = o.geometry.boundingSphere;
      if (!bs) return;
      const big = bs.radius > 5.5;                               // merged walls/fences across the lane go too
      const c = bs.center.clone().applyMatrix4(o.matrixWorld);
      const l = loc(c);
      if (big && Math.abs(l[0]) > 2.2) return;                    // towers keep
      if (inCorr(l[0], l[1], l[2], big ? 1.2 : Math.min(3, bs.radius))) { o.visible = false; hits.push({ o }); }
      return;
    }
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const gr = o.geometry.boundingSphere ? o.geometry.boundingSphere.radius : 0.5;
    for (let j = 0; j < o.count; j++) {
      o.getMatrixAt(j, mm);
      const e = mm.elements;
      if (e[0] === 0 && e[12] === 0 && e[13] === 0 && e[14] === 0) continue;  // zeroed before
      const sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
      const r = gr * sc > 6 ? 0 : Math.min(3, gr * sc);         // merged blocks: origin test only
      v.set(e[12], e[13], e[14]).applyMatrix4(o.matrixWorld);
      const l = loc(v);
      let hit = inCorr(l[0], l[1], l[2], r);
      if (!hit && r === 0 && Math.abs(l[0]) < 18) {
        // merged block: the origin can sit exactly on the tube edge while an
        // awning or tarp still reaches into the lane — test the 8 bbox corners
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox;
        pm.copy(mm).multiply(o.matrixWorld);
        for (let i = 0; i < 8 && !hit; i++) {
          v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(pm);
          const lc = loc(v);
          if (inCorr(lc[0], lc[1], lc[2], 0)) hit = true;
        }
      }
      if (hit) { o.setMatrixAt(j, zero); hits.push({ o, j, m: mm.clone() }); }
    }
  });
  for (const h of hits) if (h.m) h.o.instanceMatrix.needsUpdate = true;
  if (win && st.purged) { for (const h of hits) st.purged.push(h); }
  else st.purged = hits;
  // city trim batches can rewrite instance matrices on render frames (39_trim
  // look() -> b.update) and chunks stream in after init, so a tick-time zero is
  // not enough: re-apply it inside scene.onBeforeRender, after the city rewrite
  const sc = K.ctx.scene;
  if (!sc.userData.duoWrap) {
    const prev = sc.onBeforeRender;
    const wrap = { prev, on: false, list: [], zm: new K0.THREE.Matrix4().makeScale(0, 0, 0), tv: new K0.THREE.Matrix4() };
    sc.userData.duoWrap = wrap;
    sc.onBeforeRender = function (r, s, cam, rt) {
      if (prev) prev.call(this, r, s, cam, rt);
      if (!wrap.on) return;
      for (const h of wrap.list) {
        h.o.getMatrixAt(h.j, wrap.tv);
        const e = wrap.tv.elements;
        if (e[12] === 0 && e[13] === 0 && e[14] === 0) continue;   // still zero: nothing to redo
        h.o.setMatrixAt(h.j, wrap.zm); h.o.instanceMatrix.needsUpdate = true;
      }
    };
  }
  const wrap = sc.userData.duoWrap;
  wrap.on = true; wrap.list = st.purged.filter((h) => h.m);
}

// ---------------------------------------------------------------- sound
let AC = null;
function snd(K, f0, f1, t, v, type) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---------------------------------------------------------------- coordinate helpers
function rl(st, lat, s) {                                      // path-local (lat, s) -> root-local
  const p = pathAt(st.G.P, s), c = Math.cos(p.th), n = Math.sin(p.th);
  return { x: p.x + lat * c, z: p.z - lat * n };
}
function loc2w(st, lat, s) {                                   // root-local -> world (same maths as three's Y rotation)
  const r = rl(st, lat, s);
  return { x: st.p0.x + r.x * st.mc + r.z * st.mn, z: st.p0.z - r.x * st.mn + r.z * st.mc };
}
function sellerW(st) {                                         // where the seller is right now (world); never past the dead end
  const G = st.G, sEnd = G.P.len - 0.6;
  if (G.phase === 'tam' && st.selFix) return st.selFix;        // caught: he stands where Minh grabbed him
  return loc2w(st, Math.sin(st.t * 3) * 0.25, Math.min(G.s + G.gap + (st.slide || 0) + (st.flee || 0), sEnd));
}
function minhLat(G) {                                          // which side of him Minh hugs in from; ~1 m apart so both silhouettes read
  if (G.phase !== 'tam') return G.x;
  return G.x >= 0 ? Math.min(G.x + 1.05, 1.45) : Math.max(G.x - 1.05, -1.45);
}

// ---------------------------------------------------------------- static features
// Daytime dressing only: the sign on the right facade, string lights across
// the alley, jar/stool/box piles against the walls, and the flip-flop Lan
// mentions in the dialogue.
function addFeatures(st, K) {
  const G = st.G, T = K0.THREE;
  const putG = (lat, s, y) => {
    const g = new T.Group(), r = rl(st, lat, s);
    g.position.set(r.x, y || 0, r.z); g.rotation.y = pathAt(G.P, s).th; st.root.add(g); return g;
  };
  const sg = putG(1.98, 26, 2.95);                             // "KHOAN CAT BÊ TÔNG" sign, right facade
  sg.add(bX(0x4a4038, 0.07, 1.12, 2.02, 0.05, 0, 0));
  const sign = new T.Mesh(vc(K).box, vc(K).sign);
  sign.scale.set(0.09, 0.95, 1.85); sg.add(sign);
  for (const s of [40, 110, 180]) {                            // string lights across the alley: kho den_day
    const g = putG(0, s, 3.4);
    kho(g, 'den_day', 0, 0, 0, 0, null);
  }
  for (const [lat, s, name] of [[-1.62, 52, 'chum_cu'], [1.62, 96, 'thung_giay'], [-1.62, 148, 'ghe_do'], [1.62, 204, 'thung_trai_cay']]) {
    const g = putG(lat, s, 0);                                 // piles against the wall, long side down the alley
    kho(g, name, 0, 0, 0, Math.PI / 2 + (lat > 0 ? -0.15 : 0.15), null);
  }
  const sd = putG(-0.95, 64, 0);                               // the flip-flop he dropped on the way
  sd.add(bX(0x2f6db5, 0.1, 0.03, 0.26, 0, 0.02, 0, 0.4));
  sd.add(bX(0x2a5f9e, 0.1, 0.03, 0.26, 0.24, 0.02, 0.12, -0.3));
}

// ---------------------------------------------------------------- keys (capture phase, like nhaong)
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    const G = st.G;
    if (st.over || (K.ctx.state && K.ctx.state.paused)) return;
    if (e.code === 'ArrowLeft') { G.left = 1; e.preventDefault(); e.stopPropagation(); }
    else if (e.code === 'ArrowRight') { G.right = 1; e.preventDefault(); e.stopPropagation(); }
    else if (e.code === 'Space') { if (!e.repeat && G.phase === 'run') G.jreq = 1; e.preventDefault(); e.stopPropagation(); }
  };
  const ku = (e) => {
    const G = st.G; if (!G) return;
    if (e.code === 'ArrowLeft') G.left = 0; else if (e.code === 'ArrowRight') G.right = 0;
  };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true);
  return () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); };
}

// ---------------------------------------------------------------- init
export function init(st, def, spot, K) {
  K0 = K;
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state, city = K.ctx.city;
  st.seed = (Math.random() * 1e9) | 0;
  st.G = newGame(mulberry(st.seed));
  st.over = false; st.t = 0; st.shake = 0; st.cutT = 0; st.slide = 0; st.flee = 0;
  st.mS = 0; st.hit = 0; st.replay = 0; st.flyT = 0;
  st.chars = []; st.obsG = []; st.queue = []; st.chunks = {}; st.parts = [];
  st.win0 = -99; st.win1 = -100;
  // the mission ALWAYS runs 15:00 sunny, whatever the city clock says; end() puts it back
  st.day0 = K.ctx.state.dayT; K.ctx.state.dayT = 0.375;
  // city pedestrians stand in the chase lane; hide the crowd group, restore in end()
  st.crowd0 = K.ctx.crowd && K.ctx.crowd.group ? K.ctx.crowd.group.visible : null;
  if (st.crowd0) K.ctx.crowd.group.visible = false;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  // pick the heading that reads as an alley BETWEEN houses, not down a street:
  // reward flanking walls on both sides, punish colliders straight ahead
  let best = null;
  for (let a = 0; a < 12; a++) {
    const th = a * Math.PI / 6, dx = Math.sin(th), dz = Math.cos(th);
    const ox = dz, oz = -dx;                                 // perpendicular
    let hits = 0, both = 0;
    for (let d = 6; d <= 60; d += 6) {
      const x = spot.x + dx * d, z = spot.z + dz * d;
      try {
        hits += (city.colliders.query(x, z, 2.6) || []).length;
        if (city.waterAt && city.waterAt(x, z)) hits += 3;
        let l = 0, r = 0;
        for (const o of [-4.4, -3.2]) if ((city.colliders.query(x + ox * o, z + oz * o, 1.2) || []).length) l = 1;
        for (const o of [4.4, 3.2]) if ((city.colliders.query(x + ox * o, z + oz * o, 1.2) || []).length) r = 1;
        if (l && r) both++;
      } catch (e) { /* headless */ }
    }
    const cost = hits - both * 2;
    if (!best || cost < best.cost) best = { th, hits, both, cost };
  }
  let p0, ry;
  if (best && best.both >= 6 && best.cost <= 2) { p0 = { x: spot.x, z: spot.z }; ry = best.th; }
  else if (best && best.hits <= 6) { p0 = { x: spot.x, z: spot.z }; ry = best.th; }
  else {                                                       // nowhere clear: fall back to the lake shore
    const cx = Math.cos(0.25), cz = Math.sin(0.25), lake = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 };
    p0 = { x: lake.x + cx * 318, z: lake.z + cz * 318 }; ry = Math.atan2(cx, cz);
  }
  st.p0 = p0; st.ry = ry; st.mc = Math.cos(ry); st.mn = Math.sin(ry);
  let y = 0; try { y = city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  y = Math.max(y, 0.13);                                     // alley floor must sit above city road paint (0.120)
  st.y = y;
  const root = st.root = new T.Group();
  root.position.set(p0.x, y, p0.z); root.rotation.y = ry; K.ctx.scene.add(root);
  const V = vc(K);
  st.fcap = 40;
  const mkIM = (mat, cap) => {
    const im = new T.InstancedMesh(V.box, mat, cap);
    im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; im.count = 0;
    root.add(im); return im;
  };
  st.floorIM = mkIM(V.floor, st.fcap);
  st.hsets = null;                                             // house InstancedMesh sets, filled by instK loader
  st.nCh = Math.ceil((st.G.P.len + 12) / 4);
  st.wire = wireGeom(st); root.add(st.wire);
  st.win0 = Math.floor((0 - 8) / 4); st.win1 = Math.floor(36 / 4);
  rebuild(st);
  addFeatures(st, K);
  // obstacles live under the root; thrown ones stay hidden until he hurls them
  for (const [i, o] of st.G.obs.entries()) {
    const g = obsMesh(o, i), r = rl(st, o.x, o.s);
    g.position.set(r.x, 0, r.z); g.rotation.y = pathAt(st.G.P, o.s).th;
    g.visible = false; root.add(g); st.obsG.push(g);
    if (o.lady) {                                              // the lady is a real person, in the scene
      const w = K.realPerson && K.realPerson(0x5b7f5a, 'Bà');
      if (w) {
        const ww = loc2w(st, o.x * 0.5, o.s);
        w.position.set(ww.x, y, ww.z); w.rotation.y = ry + pathAt(st.G.P, o.s).th;
        w.visible = false; K.ctx.scene.add(w); st.chars.push({ g: w, d: 45 });
      }
    }
  }
  // white vest, daytime: no glow or halo needed — he reads against the sunlit alley
  const sg = K.realPerson && K.realPerson(0xfbfaf2, 'Ông bán đất');
  if (sg) { K.ctx.scene.add(sg); st.seller = sg; st.chars.push({ g: sg }); }
  // residents along the alley, only drawn up close
  for (const [who, lat, sq] of [['Chú Chiến', 1.55, 70], ['Cô hàng xóm', -1.55, 140], ['Ông cụ', 1.55, 210]]) {
    const g = K.realPerson && K.realPerson(0xffffff, who); if (!g) continue;
    const w = loc2w(st, lat, sq);
    g.position.set(w.x, y, w.z); g.visible = false; K.ctx.scene.add(g); st.chars.push({ g, d: 42 });
  }
  // sổ đỏ + money in the air: one instanced pool
  st.conf = new T.InstancedMesh(V.box, new T.MeshLambertMaterial({}), 44);
  st.conf.instanceMatrix.setUsage(T.DynamicDrawUsage); st.conf.frustumCulled = false;
  st.conf.count = 0; K.ctx.scene.add(st.conf);
  purgeCity(st, K);
  const L = st.G.P.len;
  Promise.all(['nha_ong3', 'nha_ong4', 'nha_ong1'].map((n) => instK(n, st.nCh)))
    .then((rs) => {                                            // kho house facades + dead end
      if (st.over || !st.root) return;
      for (const s of rs) if (s && s.group) st.root.add(s.group);   // instanced facades live in root-local space
      st.hsets = rs; st.win0 = -99; st.win1 = -100;            // force rebuild on the next tick
      // dead end past the path end (pathAt clamps, so step out along the heading)
      const pe = pathAt(st.G.P, L), fx = Math.sin(pe.th), fz = Math.cos(pe.th), cx = Math.cos(pe.th), nz = -Math.sin(pe.th);
      const put = (fl, la) => ({ x: pe.x + fx * fl + cx * la, z: pe.z + fz * fl + nz * la });
      const de = put(8, 0), dl = put(6, -5.06), dr = put(6, 5.06);
      for (const [r, hry] of [[de, Math.PI], [dl, Math.PI / 2], [dr, -Math.PI / 2]])   // houses across + flanks
        kho(st.root, 'nha_ong1', r.x, 0, r.z, hry, null);
    }).catch((e) => { console.warn('[duoingo] houses fail ' + (e && e.message)); });
  K.setBeacon([]);
  st.cam = { p: [p0.x, y + 2.1, p0.z], l: [p0.x, y + 1.2, p0.z], duoingo: true };
  K.ctx.freeCam = st.cam;
  st.off = keys(st, K);
  st.api = { laneAt: (G) => laneAt(G), jumpAt: (G) => jumpAt(G) };
  const w0 = loc2w(st, 0, 0.5);
  if (pl && pl.teleport) { try { pl.teleport(w0.x, w0.z, ry); } catch (e) { /* headless */ } }
}

// ---------------------------------------------------------------- events
function onEv(st, K, ev) {
  if (ev === 'nhay') snd(K, 320, 560, 0.2, 0.05, 'triangle');
  else if (ev === 'vap') { st.shake = 0.45; snd(K, 150, 55, 0.25, 0.09, 'square'); K.cue('VẬP!', 'BUMP!', '#ff7a5c', 0.5, 0.55); }
  else if (ev[0] === 'ma') { st.shake = 0.3; snd(K, 620, 300, 0.3, 0.06, 'sawtooth'); K.cue('Bà cụ: Ê! Cẩn thận chứ!', 'Lady: Hey! Watch it!', '#ffd166', 0.9, 0.5); }
  else if (ev[0] === 'bo') snd(K, 540, 820, 0.18, 0.04, 'triangle');
  else if (ev === 'tom') { st.selFix = sellerW(st); st.cutT = 0; snd(K, 200, 90, 0.3, 0.08, 'square'); }
  else if (ev === 'chay') { st.cutT = 0; snd(K, 400, 180, 0.4, 0.06, 'sawtooth'); }
}

// ---------------------------------------------------------------- phases
function tackleStep(st, K, h) {
  const G = st.G; st.cutT += h; const t = st.cutT;
  const lunge = Math.min(1, t / 0.45);                         // he lunges into a hug
  st.slide = t > 0.45 ? 1.2 * (1 - Math.exp(-(t - 0.45) * 1.3)) : 0;   // then both slide a little
  st.mS = G.s + (G.gap - 0.55) * lunge + st.slide;
  if (t >= 0.45 && !st.hit) {
    st.hit = 1;
    const w = sellerW(st);
    partBurst(st, K, w.x, w.z, 40, 3.0);                       // sổ đỏ rain like confetti
    K.cue('TÓM!', 'GOT HIM!', '#ffe14a', 0.7, 0.75);
    snd(K, 120, 45, 0.35, 0.1, 'square'); snd(K, 700, 1200, 0.25, 0.04, 'triangle');
    st.shake = 0.8;
  }
  if (t > 5.8) { st.over = true; st.off(); K.succeed(); }
}
function escapeStep(st, K, h) {
  const G = st.G; st.cutT += h;
  if (st.cutT < 1.5) st.flee += 11 * h;                        // he gets a head start...
  if (st.cutT >= 1.5 && !st.replay) {
    st.replay = 1;
    K.talk([{ sp: 'Lan', vi: 'Ông ấy vòng lại lấy dép kìa! Đuổi tiếp đi anh!' }], {
      after: () => {                                           // ...but comes back for his flip-flops: replay
        st.replay = 0; st.cutT = 0; st.slide = 0; st.flee = 0; st.hit = 0;
        resetRun(G);
        st.win0 = -99; st.win1 = -100;
      },
    });
  }
}

// ---------------------------------------------------------------- per-frame bits
function drivePlayer(st, K, mS) {
  const pl = K.ctx.player, s = pl && pl.state; if (!s) return;
  const G = st.G, p = pathAt(G.P, mS);
  const w = loc2w(st, minhLat(G), mS);                          // side of him: both silhouettes read
  s.x = w.x; s.z = w.z; s.y = st.y + G.y;
  s.heading = G.phase === 'tam'                                 // Minh looks at the seller he holds
    ? Math.atan2(sellerW(st).x - w.x, sellerW(st).z - w.z)
    : st.ry + p.th;
  const run = G.phase === 'run';
  const fx = Math.sin(s.heading), fz = Math.cos(s.heading);
  s.vx = run ? fx * RUN_V : 0; s.vz = run ? fz * RUN_V : 0;
  s.vy = 0; s.onGround = G.y <= 0.001;
}
const THROWK = { ghe: 1, chan: 1, gio: 1 };                    // stuff he hurls out of the case
function obsTick(st, K, h) {
  const G = st.G;
  for (let i = 0; i < G.obs.length; i++) {
    const o = G.obs[i], g = st.obsG[i]; if (!g) continue;
    if (o.lady) continue;                                      // the lady is a realPerson, charTick shows her
    if (THROWK[o.k]) {
      // he hurls it ahead of him: the player sees it fly for >= 1.2 s before it lands
      if (!o.thrown && !o.hit && G.phase === 'run' && o.s - G.s <= Math.max(G.gap + 3.5, 7.5)) {
        o.thrown = 1; o.fly = 0; o.ts = G.s + G.gap; o.tx = Math.sin(st.t * 3) * 0.25;
        snd(K, 240, 120, 0.18, 0.05, 'sawtooth');
      }
      g.visible = !!o.thrown;
      if (o.thrown && o.fly >= 0) {
        o.fly += h; const u = Math.min(1, o.fly / 0.55);
        const a = rl(st, o.tx, o.ts), b = rl(st, o.x, o.s);
        g.position.x = a.x + (b.x - a.x) * u;
        g.position.z = a.z + (b.z - a.z) * u;
        g.position.y = (1 - u) * 0.95 + Math.sin(u * Math.PI) * 0.45;
        g.rotation.x = u * 5.5;
        if (u >= 1) { o.fly = -2; g.rotation.x = 0; g.position.y = 0; snd(K, 90, 50, 0.15, 0.06, 'square'); }
      }
      continue;
    }
    const d = o.s - G.s; g.visible = d > -8 && d < 30;
  }
}
function charTick(st, K) {
  const pl = K.ctx.player, s = pl && pl.state; if (!s) return;
  for (const c of st.chars) {
    if (!c.d || c.g === st.seller) continue;
    const dx = c.g.position.x - s.x, dz = c.g.position.z - s.z;
    c.g.visible = dx * dx + dz * dz < c.d * c.d;
  }
}
let _cols = null;
function _col(c) { _cols = _cols || {}; return _cols[c] || (_cols[c] = new K0.THREE.Color(c)); }
const _pm4 = () => new K0.THREE.Matrix4(), _pq = () => new K0.THREE.Quaternion(), _pe = () => new K0.THREE.Euler(), _pv = () => new K0.THREE.Vector3();
function partBurst(st, K, x, z, n, up) {                       // sổ đỏ + money, one instanced pool
  for (let i = 0; i < n; i++) {
    st.parts.push({
      x: x + (Math.random() - 0.5) * 0.9, y: st.y + 1.1 + Math.random() * 0.7, z: z + (Math.random() - 0.5) * 0.9,
      vx: (Math.random() - 0.5) * 3.6, vz: (Math.random() - 0.5) * 3.6, vy: up + Math.random() * 3,
      rx: Math.random() * 6, rz: Math.random() * 6, t: 5, land: 0,
      c: Math.random() < 0.5 ? 0xc23b2e : 0x8fb56a,
    });
  }
  while (st.parts.length > 44) st.parts.shift();
}
function partsTick(st, h) {
  const im = st.conf; if (!im) return;
  const m = _pm4(), q = _pq(), e = _pe(), v = _pv();
  let j = 0;
  for (const p of st.parts) {
    p.t -= h; if (p.t <= 0) continue;
    p.vy -= 6.5 * h; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
    if (p.y <= st.y + 0.03) { p.y = st.y + 0.03; p.vy = 0; p.vx *= 0.86; p.vz *= 0.86; p.land = 1; }
    if (!p.land) { p.rx += 4 * h; p.rz += 3 * h; } else { p.rx = 0; p.rz = 0; }
    e.set(p.rx, 0, p.rz, 'YXZ'); q.setFromEuler(e); v.set(p.x, p.y, p.z);
    m.compose(v, q, new K0.THREE.Vector3(0.24, 0.02, 0.17));
    im.setMatrixAt(j, m); im.setColorAt(j, _col(p.c));
    j++;
  }
  im.count = j;
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  if (j < st.parts.length) st.parts = st.parts.filter((p) => p.t > 0);
}
function camRun(st, K, h, mS) {
  const G = st.G; st.shake = Math.max(0, st.shake - 1.5 * h);
  const q = () => (Math.random() - 0.5) * st.shake * 0.3;
  const tam = G.phase === 'tam';                                // tackle: inside the lane, both in frame
  const cs = Math.min(mS - (tam ? 4.6 : 5.4), G.P.len - 5);     // never at/inside the dead end
  const cl = Math.max(-1.6, Math.min(1.6, G.x * 0.5));          // half lane (2.2) minus 0.6
  const p = loc2w(st, cl, cs), sw = sellerW(st), mw = loc2w(st, minhLat(G), mS);
  st.cam.p[0] = p.x + q(); st.cam.p[1] = st.y + (tam ? 2.0 : 2.1) + G.y * 0.35 + q(); st.cam.p[2] = p.z + q();
  st.cam.l[0] = (mw.x + sw.x) / 2 + q();                        // look between Minh and the seller
  st.cam.l[1] = st.y + 1.3 + q(); st.cam.l[2] = (mw.z + sw.z) / 2 + q();
}

// ---------------------------------------------------------------- mission hooks
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  K.ctx.state.dayT = 0.375;                                    // 15:00 stays pinned all mission
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  st.t += h;
  const G = st.G;
  if (G.phase === 'run') {
    step(G, h, { l: G.left, r: G.right, j: G.jreq }); G.jreq = 0;
    for (const ev of G.ev) onEv(st, K, ev); G.ev.length = 0;
    st.flyT -= h;                                              // sổ đỏ flapping out of the case while he runs
    if (st.flyT <= 0) { st.flyT = 0.62; const w = sellerW(st); partBurst(st, K, w.x, w.z, 1, 1.4); }
  } else if (G.phase === 'tam') tackleStep(st, K, h);
  else if (G.phase === 'thoat') escapeStep(st, K, h);
  const mS = G.phase === 'tam' ? st.mS : G.s;
  drivePlayer(st, K, mS);
  if (st.seller) {
    if (G.phase === 'tam') {
      // caught: frozen where Minh grabbed him (no bob -> cast plays Idle), face turned to Minh
      const w = sellerW(st);
      st.seller.position.set(w.x, st.y, w.z);
      const mw = loc2w(st, minhLat(G), st.mS || G.s);
      st.seller.rotation.y = Math.atan2(mw.x - w.x, mw.z - w.z);
      st.seller.visible = true;
    } else {                                                    // lạch bạch ahead, looks back panicking
      const w = sellerW(st), f = 6 + Math.max(0, GAP0 - G.gap) * 0.22;
      st.seller.position.set(w.x, st.y + Math.abs(Math.sin(st.t * f)) * 0.07, w.z);
      let twist = 0;
      const ph = st.t % 2.3; if (ph < 0.55) twist = Math.sin(ph / 0.55 * Math.PI) * 0.85;
      const ss = Math.min(G.s + G.gap + (st.flee || 0), G.P.len - 0.6);
      st.seller.rotation.y = st.ry + pathAt(G.P, ss).th + twist;
      st.seller.visible = true;
    }
  }
  obsTick(st, K, h);
  charTick(st, K);
  partsTick(st, h);
  const w0 = Math.max(0, Math.floor((G.s - 8) / 4)), w1 = Math.min(st.nCh - 1, Math.floor((G.s + 36) / 4));
  if (w0 !== st.win0 || w1 !== st.win1) { st.win0 = w0; st.win1 = w1; rebuild(st); }
  st.puT = (st.puT || 0) - h;                                  // city props stream in as we run:
  if (st.puT <= 0) { st.puT = 0.7; purgeCity(st, K, [G.s - 16, G.s + 64]); }
  camRun(st, K, h, mS);
}
export function hud(st, def, en) {
  const G = st && st.G; if (!G) return { prog: '', bar: 0 };
  const gap = Math.max(1, Math.round(G.gap));
  return {
    prog: en ? 'He is ' + gap + ' m ahead' : 'Còn cách ' + gap + ' m',
    bar: Math.min(1, Math.max(0, G.s / (G.P.len - 2))),        // progress to the dead end
  };
}
export function end(st, def, K) {
  if (!st || !st.root) return;
  st.over = true;
  if (st.off) { st.off(); st.off = null; }
  if (K.ctx.freeCam && K.ctx.freeCam === st.cam) K.ctx.freeCam = null;
  const w = loc2w(st, 0, 0.5);
  for (const g of st.chars) if (g.g.parent) g.g.parent.remove(g.g);   // cast auto-disposes orphans
  if (st.conf && st.conf.parent) st.conf.parent.remove(st.conf);
  if (st.day0 !== undefined) { K.ctx.state.dayT = st.day0; }   // give the in-game clock back
  if (st.crowd0 !== null && st.crowd0 !== undefined && K.ctx.crowd && K.ctx.crowd.group)
    K.ctx.crowd.group.visible = st.crowd0;                     // give the city crowd back
  for (const h of st.purged || []) {                              // give the city its props back
    if (h.m) { h.o.setMatrixAt(h.j, h.m); h.o.instanceMatrix.needsUpdate = true; }
    else h.o.visible = true;
  }
  st.purged = null;
  const wrap = K.ctx.scene.userData && K.ctx.scene.userData.duoWrap;   // hand the city hook back
  if (wrap && wrap.on) { wrap.on = false; K.ctx.scene.onBeforeRender = wrap.prev; delete K.ctx.scene.userData.duoWrap; }
  if (st.wire) { st.wire.geometry.dispose(); st.wire.material.dispose(); }
  if (st.root.parent) st.root.parent.remove(st.root);
  st.root = null;
  const pl = K.ctx.player, s = pl && pl.state;
  if (s && st.back && !s.dead) {                               // still in the alley: back to the meeting spot
    const dx = s.x - w.x, dz = s.z - w.z;
    if (dx * dx + dz * dz < 81) { try { pl.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  }
  if (pl && pl.camera) pl.camera.snap = true;
}
export const troDuoingo = { init, tick, hud, key: () => false, end };
// muon_dia_danh.js — code117 VIEC: real Sketchfab landmark models for HaNoiGTA.
// Round ships the Turtle Tower ONLY. The upstream GLB is NOT broken (code105's
// "broken" verdict was an artefact of its decimator): rendered side by side at
// the same angle, original vs lightened, it is the same building (see
// BAO_CAO.md). So per VIEC the tower keeps its full ~58k triangles and is
// lightened by TEXTURES ONLY (2 used images, 1024px PNG 6.6MB -> 512px webp
// 79KB), which is the one change that costs no shape at all.
//   < 350 m  : the real model (assets/muon/thap_rua.glb, 1.40MB, lazy-loaded)
//   >= 350 m : the old procedural shape in 20_city.js (meshes 'thap_cu' +
//              'plaster') again. 'thap_cu' is a new 20_city.js layer holding
//              the podium/railing/roofs that used to be merged into 'flatVC'.
// Nothing is disposed: the old shape comes back with distance, so hiding is a
// visibility flip. On any load failure the old shape simply stays. VISUALS
// ONLY — terrain, colliders, POI, mission spots untouched. Loads gated by
// player distance, one file per 250ms tick, so no frame spikes at boot.
// Long Bien / Khue Van Cac / Chua Mot Cot are NOT here: the bridge could not be
// rebuilt from fitted bars without breaking its silhouette (VIEC's own gate),
// and the two pavilions have no site in this city. Measured, reported.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = 'assets/muon/';

// s: uniform scale (source GLB is in Mineways block units, not metres)
// y: world y of the model's own base (plinth bottom), sunk into the mound
// hide: procedural city meshes the real model replaces while it is shown
const LMS = [
  { id: 'turtle', file: 'thap_rua.glb', x: -30, y: 1.0, z: 150,
    s: 0.30, gate: 420, nearD: 350, hide: ['thap_cu', 'plaster'],
    vi: 'Tháp Rùa', en: 'Turtle Tower' },
];

export function create(ctx) {
  // coordinate-bound landmark: off under ?map=osm like boats/metro/dressing
  try { if (new URLSearchParams(location.search).get('map') === 'osm') return null; } catch { /* no location */ }
  // Low graphics keeps the old shape only (VIEC: "Low dùng hình cũ/nhẹ nhất")
  let low = false;
  try { low = localStorage.getItem('hanoi36_gfx') === 'low'; } catch { /* private mode */ }
  if (low) return null;
  const T = ctx.THREE, scene = ctx.scene, city = ctx.city, hud = ctx.hud;
  if (!T || !scene || !city) return null;
  const loader = new GLTFLoader();
  const root = new T.Group();
  root.name = 'muon';
  scene.add(root);

  const S = {};
  for (const lm of LMS) S[lm.id] = { state: 'idle', obj: null, shown: false, armed: true };
  const queue = [];
  let gateT = 0, loadT = 0, busy = false, started = false, nightI = -1;

  // ---------------- old procedural shape ----------------
  function oldMesh(lm) {
    for (const nm of (lm.hide || [])) {
      const o = scene.getObjectByName(nm) || (city.group && city.group.getObjectByName(nm));
      if (o) return o;
    }
    return null;
  }
  function setShow(lm, on, force) {    // real model on / off, old shape inverse
    const st = S[lm.id];
    if (!st || !st.obj || (!force && st.shown === on)) return;
    st.shown = on;
    st.obj.visible = on;
    for (const nm of (lm.hide || [])) {
      const o = scene.getObjectByName(nm) || (city.group && city.group.getObjectByName(nm));
      if (o) o.visible = !on;
    }
  }

  // ---------------- load + place ----------------
  async function loadOne(file) {
    let last;
    for (let i = 0; i < 4; i++) {
      try {
        return await Promise.race([loader.loadAsync(BASE + file),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 15s ' + file)), 15000))]);
      } catch (e) {
        last = e;
        if (i < 3) { console.warn('[muon] load fail, retry', i + 1, '-', file, '-', e && e.message);
          await new Promise((r) => setTimeout(r, 300 * Math.pow(3, i))); }
      }
    }
    throw last;
  }
  async function loadPair(lm) {
    const st = S[lm.id];
    st.state = 'loading';
    try {
      const g = await loadOne(lm.file);
      g.scene.traverse((m) => {
        if (!m.isMesh) return;
        // castShadow stays OFF on purpose: the model is 58k tris and the shadow
        // pass would draw it a second time (+58k tris/frame at Hoan Kiem lake,
        // measured). It still RECEIVES shadow, so the mound and trees shade it.
        m.receiveShadow = true;
        // webp baseColor only: no normal/rough maps in this model
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) if (mt) {
          mt.envMapIntensity = 0.7;
          // warm floodlight at night: the baseColor texture reused as an
          // emissive map. Set here (before the first render) so the shader is
          // compiled once; per frame only emissiveIntensity changes = no spike.
          if (mt.map) { mt.emissiveMap = mt.map; mt.emissive = new T.Color(0xffb877); mt.emissiveIntensity = 0; }
        }
      });
      g.scene.scale.setScalar(lm.s);       // uniform: original proportions kept
      g.scene.position.set(lm.x, lm.y, lm.z);
      st.obj = g.scene;
      root.add(st.obj);
      st.state = 'done';
    } catch (e) {
      st.state = 'failed';
      console.warn('[muon] ' + lm.id + ' stays old:', e && e.message);
    }
  }

  // ---------------- per-frame ----------------
  function frame(dt) {
    if (!started) return;
    const ps = ctx.player && ctx.player.state;
    if (!ps) return;
    // gate: only start fetching when the player is near (checked every 2.5 s),
    // so a fresh boot downloads nothing this addon did not ask for
    gateT += dt;
    if (gateT >= 2.5) {
      gateT = 0;
      for (const lm of LMS) {
        const st = S[lm.id];
        if (st.state !== 'idle' || queue.includes(lm)) continue;
        if (Math.hypot(ps.x - lm.x, ps.z - lm.z) < lm.gate) queue.push(lm);
      }
    }
    loadT += dt;
    if (!busy && queue.length && loadT >= 0.25) {   // one file per 250 ms
      loadT = 0; busy = true;
      const lm = queue.shift();
      loadPair(lm).then(() => { busy = false; });
    }
    // night floodlight: sun elevation is sin(2*PI*dayT) (0 sunrise, .25 noon,
    // .5 sunset, .75 midnight). Written only when it moved, so a still frame
    // costs nothing.
    const el = Math.sin(2 * Math.PI * ((ctx.state && ctx.state.dayT) || 0.3));
    const lit = Math.max(0, Math.min(1, (0.12 - el) / 0.5)) * 0.75;
    if (Math.abs(lit - nightI) > 0.02) {
      nightI = lit;
      for (const lm of LMS) {
        const o = S[lm.id].obj;
        if (!o) continue;
        o.traverse((m) => {
          if (!m.isMesh || !m.material || !m.material.emissiveMap) return;
          const ms = Array.isArray(m.material) ? m.material : [m.material];
          for (const mt of ms) if (mt && mt.emissiveMap) mt.emissiveIntensity = nightI;
        });
      }
    }
    for (const lm of LMS) {
      const st = S[lm.id];
      if (st.state !== 'done') continue;
      const d = Math.hypot(ps.x - lm.x, ps.z - lm.z);
      setShow(lm, d < lm.nearD);          // throttled by the setShow guard
      if (st.armed && d < 45) {
        st.armed = false;
        if (hud && hud.toast) { try { hud.toast(lm.vi, lm.en, '#ffd54a'); } catch { /* hud off */ } }
      } else if (!st.armed && d > 60) st.armed = true;
    }
  }

  // studio/tests: poll readiness, force the LOD tick
  try {
    window.__muon = {
      ready: (id) => !!(S[id] && S[id].state === 'done'),
      status: () => { const o = {}; for (const lm of LMS) o[lm.id] = S[lm.id].state; return o; },
      loadAll: () => { for (const lm of LMS) { if (S[lm.id].state === 'idle' && !queue.includes(lm)) queue.push(lm); } },
      hideAll: () => { for (const lm of LMS) setShow(lm, false, true); },
      lod: () => { for (const lm of LMS) if (S[lm.id].state === 'done') setShow(lm, true, true); },
    };
  } catch { /* no window */ }

  return {
    id: 'muon',
    start() { started = true; },
    update() { /* per-tick: nothing */ },
    frame,
  };
}
// src/addons/muon_cau.js — code121 VIEC: cầu Long Biên từ mẫu Sketchfab gốc.
// NO decimation, NO weld, NO rebuild (2 predecessor rounds failed on exactly
// that). The GLB (assets/muon/cau_nhip.glb, tools/release/cau_nhip.py) keeps
// every ORIGINAL triangle of the steel truss — only handrails/rails/road/deck
// nodes are dropped (the game already has its own deck + handrails) and the
// model is stretched x3, z 0.78 -> 8.2 (truss planes) so one 60 m span fits
// pier-to-pier. Built-in far LOD: 46 straight boxes (552 tris), one per source
// member, same silhouette, flat rust colour = the texture's mean colour.
//   span < 130 m from camera : real model ('nhip', 42.8k tris/span)
//   span >= 130 m            : far LOD ('nhip_xa', 552 tris/span)
// 5 spans share ONE geometry + ONE material each (plain Meshes, per-span
// frustum culling). Ends are asymmetric in the source (low 1.9 m vs high
// 4.8 m): odd spans mirror via scale.x = -1 (doubleSided, no NORMAL attr ->
// derivative normals + gl_FrontFacing keep lighting correct) so high ends
// meet high ends at piers 1060 / 1180 / 1300.
// On load success the old procedural truss (mesh 'LI.bay1' in 20_city.js) is
// hidden by name — nothing disposed, so a failed load keeps the old truss.
// VISUALS ONLY: colliders, road surface, heights, vehicle paths untouched.
// castShadow=false (the truss would double-draw 43k tris in the shadow pass),
// receiveShadow=true. Night: baseColor reused as warm floodlight emissive,
// capped low so the bridge reads, never glows. Loads gated by player distance
// (< 450 m), one file per 250 ms tick, retry x4 with backoff, 15 s timeout:
// no boot spike, no frame > 50 ms from this addon's content.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = 'assets/muon/';
const FILE = 'cau_nhip.glb';
const BR = { x: 1150, z: -160 };        // bridge midpoint (piers 1000..1300)
const DECK_Y = 9;                        // game deck height (road 9.02)
const GATE = 450, LOD_D = 130;           // VIEC: load < 450 m, real model < 130 m/span
// span centres between piers 1000,1060,1120,1180,1240,1300
const SPAN_X = [1030, 1090, 1150, 1210, 1270];

export function create(ctx) {
  // coordinate-bound landmark: off under ?map=osm like boats/dressing
  try { if (new URLSearchParams(location.search).get('map') === 'osm') return null; } catch { /* no location */ }
  let low = false;
  try { low = localStorage.getItem('hanoi36_gfx') === 'low'; } catch { /* private mode */ }
  if (low) return null;                  // Low graphics keeps the old truss
  const T = ctx.THREE, scene = ctx.scene, city = ctx.city;
  if (!T || !scene || !city) return null;
  const loader = new GLTFLoader();
  const root = new T.Group();
  root.name = 'muonCau';
  scene.add(root);

  let state = 'idle';                    // idle|loading|done|failed
  let geoReal = null, geoLod = null;     // shared by all 5 spans
  const real = [], lod = [];             // 5 Meshes each
  let queue = false, gateT = 0, loadT = 0, busy = false, started = false, nightI = -1;
  let oldTruss = null, oldHidden = false, frozen = false;

  function findOld() {
    if (oldTruss !== null) return oldTruss;
    // every LI.bay* instanced truss mesh (currently only 'LI.bay1' is built —
    // LI.bayB is never assigned in 20_city.js — but hide by prefix anyway)
    const list = [];
    const scan = (gr) => gr && gr.traverse((o) => {
      if (o.name && o.name.indexOf('LI.bay') === 0) list.push(o);
    });
    scan(scene);
    if (city.group) scan(city.group);
    oldTruss = list.length ? list : false;
    return oldTruss;
  }
  function setOld(on) {                  // on = the real bridge is shown
    const o = findOld();
    if (!Array.isArray(o)) return;
    for (const m of o) m.visible = !on;
    oldHidden = on;
  }

  async function loadOne() {
    let last;
    for (let i = 0; i < 4; i++) {
      try {
        return await Promise.race([loader.loadAsync(BASE + FILE),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout 15s ' + FILE)), 15000))]);
      } catch (e) {
        last = e;
        if (i < 3) { console.warn('[muonCau] load fail, retry', i + 1, '-', e && e.message);
          await new Promise((r) => setTimeout(r, 300 * Math.pow(3, i))); }
      }
    }
    throw last;
  }

  async function loadSpan() {
    state = 'loading';
    try {
      const g = await loadOne();
      const mReal = g.scene.getObjectByName('nhip');
      const mLod = g.scene.getObjectByName('nhip_xa');
      if (!mReal || !mReal.isMesh) throw new Error('mesh nhip missing');
      geoReal = mReal.geometry;
      geoReal.computeBoundingSphere();
      for (const m of [mReal, mLod]) {
        if (!m || !m.isMesh) continue;
        m.castShadow = false;            // VIEC: shadow pass must not redraw 43k tris
        m.receiveShadow = true;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) if (mt) {
          mt.envMapIntensity = 0.8;
          if (mt.map) { mt.emissiveMap = mt.map; mt.emissive = new T.Color(0xffb877); mt.emissiveIntensity = 0; }
        }
      }
      geoLod = mLod && mLod.isMesh ? mLod.geometry : null;
      if (geoLod) geoLod.computeBoundingSphere();
      const matR = Array.isArray(mReal.material) ? mReal.material : [mReal.material];
      const matL = geoLod ? (Array.isArray(mLod.material) ? mLod.material : [mLod.material]) : matR;
      SPAN_X.forEach((cx, i) => {
        const a = new T.Mesh(geoReal, matR[0]);
        a.name = 'cau_nhip_' + i;
        a.position.set(cx, DECK_Y, BR.z);
        if (i % 2) a.scale.x = -1;       // mirror odd spans: high ends meet
        a.frustumCulled = true;
        root.add(a); real.push(a);
        if (geoLod) {
          const b = new T.Mesh(geoLod, matL[0]);
          b.name = 'cau_xa_' + i;
          b.position.copy(a.position);
          b.scale.x = a.scale.x;
          b.visible = false;
          root.add(b); lod.push(b);
        }
      });
      state = 'done';
      setOld(true);                      // real bridge on: hide old truss
      console.log('[muonCau] cau_nhip.glb ok —', real.length, 'spans, old truss hidden:', oldHidden);
    } catch (e) {
      state = 'failed';
      setOld(false);                     // VIEC: load failure keeps the old truss
      console.warn('[muonCau] stays old:', e && e.message);
    }
  }

  function frame(dt) {
    if (frozen) return;                  // tests: hideAll() pauses LOD/show logic
    if (!started || state !== 'idle') {
      if (state !== 'done') return;
    }
    const ps = ctx.player && ctx.player.state;
    if (!ps) return;
    if (state === 'idle') {              // gate: fetch only when the player is near
      gateT += dt;
      if (gateT >= 2.5) {
        gateT = 0;
        if (!queue && Math.hypot(ps.x - BR.x, ps.z - BR.z) < GATE) { queue = true; loadT = 1; }
      }
      if (queue && !busy && loadT >= 0.25) {
        loadT = 0; busy = true;
        loadSpan().then(() => { busy = false; });
      }
      return;
    }
    if (state !== 'done') return;
    // per-span LOD: real model < 130 m from the span centre, far boxes beyond.
    // Distance to centre vs 130 m: at the switch the span still fills a good
    // part of the view and the two shapes share silhouette + colour, so the
    // swap does not pop.
    const el = Math.sin(2 * Math.PI * ((ctx.state && ctx.state.dayT) || 0.3));
    const lit = Math.max(0, Math.min(1, (0.12 - el) / 0.5)) * 0.22;
    if (Math.abs(lit - nightI) > 0.02) {
      nightI = lit;
      for (const a of real) for (const mt of (Array.isArray(a.material) ? a.material : [a.material]))
        if (mt && mt.emissiveMap) mt.emissiveIntensity = nightI;
    }
    for (let i = 0; i < real.length; i++) {
      const d = Math.hypot(ps.x - SPAN_X[i], ps.z - BR.z);
      const near = d < LOD_D;
      if (real[i].visible !== near) real[i].visible = near;
      if (lod[i]) { const v = !near; if (lod[i].visible !== v) lod[i].visible = v; }
    }
  }

  // studio/tests: poll readiness, force show/hide for before-after shots
  try {
    window.__muonCau = {
      ready: () => state === 'done',
      status: () => ({ state, spans: real.length, oldHidden, lodTris: geoLod ? geoLod.index.count / 3 : 0,
        realTris: geoReal ? geoReal.index.count / 3 : 0 }),
      loadAll: () => { if (state === 'idle') { queue = true; loadT = 1; } },
      hideAll: () => { frozen = true; for (const a of real) a.visible = false; for (const b of lod) b.visible = false; setOld(false); },
      lod: () => { frozen = false; for (let i = 0; i < real.length; i++) { real[i].visible = true; if (lod[i]) lod[i].visible = false; } setOld(true); },
      vis: () => {
        const o = findOld(), ps = ctx.player && ctx.player.state;
        return { frozen, old: Array.isArray(o) ? o[0].visible : null,
          r: real.filter((a) => a.visible).length, l: lod.filter((b) => b.visible).length,
          px: ps ? Math.round(ps.x) : -1, pz: ps ? Math.round(ps.z) : -1 };
      },
    };
  } catch { /* no window */ }

  return {
    id: 'muon_cau',
    start() { started = true; },
    update() { /* per-tick: nothing */ },
    frame,
  };
}
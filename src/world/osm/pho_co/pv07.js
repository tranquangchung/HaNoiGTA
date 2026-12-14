// pv07.js — PV07 (WAVE 24): Old Quarter Round 7 — LED sign flicker + canvas
// awnings + fabric canopies, per street, on 4 OQ streets:
//   Phố Hàng Buồm (ô mai/sweets + night food), Phố Hàng Ngang (silk-strip
//   south end), Phố Lương Ngọc Quyến (tailors/bars), Phố Hàng Mành (curtains).
// Registry: pho_co/index.js (PC01 contract) — PV07 adds ONLY its own import
// line there (WAVE 18 rule, BACKLOG.md:393). Main index.js NOT touched.
// Draws: 4 merged meshes — 3 LED flicker groups + 1 static canvas/fabric mesh
// (within the 6-call budget). EVERYTHING is elevated (>= 2.5 m): no colliders,
// ground band and pavement stay clear (CV04/PT08 precedent; nothing on road).
// Flicker: per-group emissiveIntensity modulation in tick(t,x,z) — cheaper
// than a custom shader (spec "cheap shader" = cost intent, not mechanism);
// LEDs dim out by day via the PC05 dayT clock pattern.
// Data: OSM centreline chords decoded from assets/osm/streets.json half-metre
// deltas (roads #8214 buồm, #9054 ngang, #8307 lnrq, #8212 mành;
// © OpenStreetMap contributors), cross-checked against PC10.json baked
// anchors (identical coords for buom/lnrq). Widths: PC10 baked w (buom 5.5,
// lnrq 6.6) / profile roadWidth (ngang 5). Trade character: street_profiles/
// hang-buom.js, hang-ngang.js, luong-ngoc-quyen.js. Invented shop signage
// only — no brands, no real people.
// Deterministic: mulberry32 seeded per street id; coords are literals.

import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../core/00_const.js';
import { onCarriageway } from '../trunk_guard.js';

const AREA = { x: -121, z: -526, r: 400 }; // bounding circle, max street pt 392 m
const STEP = 6.5;   // sampling step along the centreline (m)
const JUNC = 11;    // keep segment ends (junction mouths) clear (m)

// hw = corridor half-width (m); food = night-food share -> canopy bias
const STREETS = [
  { id: 'buom', hw: 2.75, food: 0.9,
    pts: [[-257.5, -721], [-33.5, -797.5], [-9.5, -802], [30.5, -802]] },
  { id: 'ngang', hw: 2.5, food: 0.5,
    pts: [[-189.5, -583.5], [-221, -642.5], [-257.5, -721]] },
  { id: 'lnrq', hw: 3.3, food: 0.8,
    pts: [[-125.5, -666], [-120, -662], [-75.5, -664], [-35.5, -654],
          [62.5, -669], [220.5, -668.5]] },
  { id: 'manh', hw: 3.0, food: 0.3,
    pts: [[-399.5, -250], [-462, -400.5]] },
];

const CANVAS = [0xc9b48a, 0xb98d5e, 0x8a9a7b, 0xa8574e, 0x6e7f8d, 0xd9c9a0];
const FABRIC = [0x9db4c0, 0xc0a4b4, 0xa4b9c0, 0xb9c0a4];
const LEDG = [
  { hex: 0xffdf9e, base: 1.5, sp: 2.1, ph: 0.0 },  // warm-white shop signs
  { hex: 0xff4a33, base: 1.3, sp: 3.7, ph: 2.1 },  // red
  { hex: 0x49d7ff, base: 1.2, sp: 2.9, ph: 4.4 },  // cyan/blue
];

const DBG = (typeof window !== 'undefined')
  ? (window.__pv07 = { state: 'init', errors: [], items: 0, draws: 0 }) : null;

function strSeed(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// vertex-colour a geometry (the static mesh merges everything under one
// vertexColors material)
function colored(T, g, hex) {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = new T.Color(hex);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(arr, 3));
  return g;
}

// transform into a merge list: yaw around Y, then translate (PT08 pattern)
function put(T, out, g, hex, yaw, x, y, z) {
  g.rotateY(yaw);
  g.translate(x, y, z);
  out.push(colored(T, g, hex));
}

function build(ctx) {
  const T = ctx.THREE;
  const statics = [];          // canvas awnings + fabric canopies -> 1 mesh
  const leds = [[], [], []];   // 3 flicker groups -> 3 meshes
  let items = 0;

  for (const st of STREETS) {
    const rnd = mulberry32(strSeed(st.id));
    for (let i = 0; i < st.pts.length - 1; i++) {
      const x0 = st.pts[i][0], z0 = st.pts[i][1];
      const x1 = st.pts[i + 1][0], z1 = st.pts[i + 1][1];
      const dx = x1 - x0, dz = z1 - z0;
      const L = Math.hypot(dx, dz);
      if (L < JUNC * 2 + STEP) continue; // short connector — leave clear
      const ux = dx / L, uz = dz / L;    // along the street
      const nx = -uz, nz = ux;           // left normal
      for (let s = JUNC; s <= L - JUNC; s += STEP) {
        for (let k = 0; k < 2; k++) {
          const side = k === 0 ? 1 : -1;
          const ox = nx * side, oz = nz * side;        // outward
          const lat = st.hw + 0.3 + rnd() * 0.45;      // sidewalk band
          let px = x0 + ux * s + ox * lat;
          let pz = z0 + uz * s + oz * lat;
          if (onCarriageway(px, pz)) {                 // TR01 guard
            px += ox * 0.6; pz += oz * 0.6;
            if (onCarriageway(px, pz)) continue;
          }
          const yaw = Math.atan2(-ox, -oz);            // front faces the road
          const wx = x0 + ux * s + ox * (st.hw + 0.12); // facade-line point
          const wz = z0 + uz * s + oz * (st.hw + 0.12);

          // --- canvas awning: 2-tier flat sheet + 2 wall brackets (p=0.5)
          if (rnd() < 0.5) {
            const cx = CANVAS[(rnd() * CANVAS.length) | 0];
            const w = 2.4 + rnd() * 0.8;
            put(T, statics, new T.BoxGeometry(w, 0.06, 0.85), cx, yaw, px, 3.02, pz);
            put(T, statics, new T.BoxGeometry(w, 0.05, 0.7),
              rnd() < 0.5 ? cx : CANVAS[(rnd() * CANVAS.length) | 0], yaw,
              px + ox * 0.75, 2.78, pz + oz * 0.75);
            for (let e = -1; e <= 1; e += 2) {
              put(T, statics, new T.BoxGeometry(0.06, 0.5, 0.06), 0x5a4632, yaw,
                px + ux * e * (w / 2 - 0.15), 2.76, pz + uz * e * (w / 2 - 0.15));
            }
            items++;
          }

          // --- LED sign panel on the sign band (p=0.34), group by roll
          if (rnd() < 0.34) {
            const gr = rnd();
            const g = gr < 0.55 ? 0 : (gr < 0.78 ? 1 : 2);
            put(T, leds[g], new T.BoxGeometry(0.8 + rnd() * 0.5, 0.3, 0.08),
              LEDG[g].hex, yaw, wx, 2.72 + rnd() * 0.5, wz);
            items++;
          }

          // --- fabric canopy: shade sail over the pavement (p=0.04+0.10*food)
          if (rnd() < 0.04 + 0.1 * st.food) {
            const fc = FABRIC[(rnd() * FABRIC.length) | 0];
            const cw = 3.0 + rnd();
            put(T, statics, new T.BoxGeometry(cw, 0.04, 1.05), fc, yaw,
              px + ox * 0.2, 3.14, pz + oz * 0.2);
            put(T, statics, new T.BoxGeometry(cw * 0.9, 0.04, 0.55), fc, yaw,
              px + ox * 0.7, 3.0, pz + oz * 0.7); // sag tier toward the road
            for (let e = -1; e <= 1; e += 2) {
              put(T, statics, new T.BoxGeometry(0.05, 0.35, 0.05), 0x6a6a6a, yaw,
                wx + ux * e * (cw / 2 - 0.2), 3.24, wz + uz * e * (cw / 2 - 0.2));
            }
            items++;
          }
        }
      }
    }
  }

  const group = new T.Group();
  group.name = 'pv07';
  const geos = [];
  let draws = 0;
  let tris = 0;
  function addMerged(list, name, mat) {
    if (!list.length) return;
    const g = mergeGeometries(list, false);
    for (const src of list) src.dispose();
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    const m = new T.Mesh(g, mat);
    m.name = name;
    group.add(m);
    geos.push(g);
    draws++;
  }
  addMerged(statics, 'pv07-static',
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0 }));
  const ledMats = [];
  for (let i = 0; i < LEDG.length; i++) {
    const mat = new T.MeshStandardMaterial({
      color: 0x141210, emissive: LEDG[i].hex,
      emissiveIntensity: LEDG[i].base, roughness: 0.4, metalness: 0,
    });
    ledMats.push(mat);
    addMerged(leds[i], 'pv07-led-' + i, mat);
  }

  group.userData.items = items;
  group.userData.tris = tris;
  if (DBG) { DBG.items = items; DBG.draws = draws; DBG.tris = tris; }

  // hash -> [0,1); zero-alloc dropout source for the flicker
  function hash11(n) {
    const s = Math.sin(n * 127.1) * 43758.5453;
    return s - Math.floor(s);
  }

  // called by the registry every frame while loaded: (t, x, z)
  function tick(t, x, z) {
    if (typeof t !== 'number' || !isFinite(t)) return;
    // PC05 dayT clock pattern (0=rise, 0.5=set); continuous across wrap
    const GH = (typeof window !== 'undefined') ? window.GH : null;
    const dayT = (GH && GH.state && typeof GH.state.dayT === 'number')
      ? GH.state.dayT : ((t / 900) % 1);
    const nf = dayT >= 0.5
      ? Math.min(1, (dayT - 0.5) / 0.12)
      : (dayT < 0.06 ? 1 - dayT / 0.06 : 0);
    for (let i = 0; i < ledMats.length; i++) {
      const lg = LEDG[i];
      let f = 0.82 + 0.18 * Math.sin(t * lg.sp + lg.ph);
      if (hash11(Math.floor(t * 6) + lg.ph * 31.7) < 0.055) f *= 0.3; // dropout
      ledMats[i].emissiveIntensity = lg.base * f * nf;
    }
  }

  return { group, cols: [], draws, geos, tick };
}

const MOD = { id: 'PV07', area: AREA, build };

// Deferred registration (PC05 pattern — ELSE-IF, NOT both: registerPhoCo does
// not dedupe by id, a second call would double-build). The registry's bottom
// import lines are HOISTED, so this module body runs before the registry body;
// queueMicrotask keeps this working on both registry revisions (TDZ-safe since
// the 2026-12-11 lazy-modStore re-cut).
if (typeof queueMicrotask === 'function') {
  queueMicrotask(() => {
    try { registerPhoCo(MOD); if (DBG) DBG.state = 'registered'; }
    catch (e) { if (DBG) { DBG.state = 'regfail'; DBG.errors.push('reg:' + e.message); } }
  });
} else if (typeof setTimeout === 'function') {
  setTimeout(() => { try { registerPhoCo(MOD); } catch (e) { /* reported at build */ } }, 0);
}
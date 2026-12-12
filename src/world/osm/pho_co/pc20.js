// pc20.js — WAVE 18 PC20: sounds and light of the Old Quarter (Phố Cổ).
// Two layers, both 100% procedural (no downloads, no new real lights):
//   LIGHT — warm paper lanterns (đèn lồng, den red) and bare bulbs hung over the
//     pavement along the OQ street network. Every glow material is registered with
//     the base night system (registerGlobe -> night.js, driven by gfx.js from dayT),
//     so the lanterns/bulbs warm up after dark with NO PointLight/SpotLight added —
//     the same emissive-only convention lamps.js uses. A hung bronze bell (chuông)
//     fixture marks eight real worship sites.
//   AUDIO — a synthesised temple-bell layer (inharmonic bronze strike-tone, long
//     exponential decay) triggered by proximity to those eight bell sites. This is
//     the sound the base ambience.js LACKS (it has vendor calls, horn chorus, bowl
//     clinks and a traffic/motorbike drone bed, but no bell/gong/chime — verified by
//     grep), so PC20 adds a missing voice rather than duplicating one. Vendor calls
//     + motorbike hum are therefore already covered by ambience.js and are NOT
//     re-synthesised here. The bell rides the SHARED game AudioContext
//     (window.GH.audio.context) — no new AudioContext, honours master mute/volume.
// Data: assets/osm/pho_co/PC20.json (502 items, off-road verified vs graph.json
// widths + 61 hero footprints). ALL items are AIRBORNE (hung at y 3.0-3.6 m, walkable
// under) => NO ground colliders (PC07 airborne rule y>=2.7 + lead CONDITION-1 ruling:
// only architecture-scale items get colliders). Solid-color emissive only => ATLAS-FREE
// (0 of the 64 shared cells). Budget: 3 InstancedMeshes = 3 draws (<=6).
// Base: play-v7 + ZP02 + PC01(f990958b). Chains on ZP02+PC01 only (NOT PC19).
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerGlobe } from '../night.js';

const AREA = { x: -286.4, z: -618.6, r: 435.3 }; // circle covering all 502 items
const KINDS = ['lanternRed', 'bulbWarm', 'bell'];
const DRAWS = KINDS.length;                       // 3 (one InstancedMesh per kind)
// module-cached materials (created on first build, NEVER in geos => never disposed;
// shared, live to page exit — the PC19 MAT19 pattern). Emissive ones re-register into
// nightGlobes at EVERY build (E05: layer dispose empties nightGlobes, cached mats live).
let MAT_LANTERN = null, MAT_BULB = null, MAT_BELL = null;
const bellSites = [];                             // [{x,z,f}] of bell items, filled at populate

// ---- geometry: merged primitives per kind (NO vertex colors — solid material) ----
function geoFor(kind, THREE) {
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  let g;
  if (kind === 'lanternRed') {
    // red paper lantern: squashed sphere body + top/bottom rims + hanging cord + tassel
    const body = new THREE.SphereGeometry(0.34, 12, 9); body.scale(1, 0.86, 1);
    const rimT = new THREE.CylinderGeometry(0.13, 0.15, 0.07, 10).translate(0, 0.30, 0);
    const rimB = new THREE.CylinderGeometry(0.12, 0.10, 0.06, 10).translate(0, -0.30, 0);
    const cord = new THREE.CylinderGeometry(0.013, 0.013, 0.55, 4).translate(0, 0.60, 0);
    const tassel = new THREE.ConeGeometry(0.06, 0.16, 6).translate(0, -0.40, 0);
    g = m([body, rimT, rimB, cord, tassel]);
  } else if (kind === 'bulbWarm') {
    // bare warm bulb: glass sphere + screw socket + cord
    const glass = new THREE.SphereGeometry(0.115, 9, 7);
    const sock = new THREE.CylinderGeometry(0.05, 0.062, 0.11, 7).translate(0, 0.14, 0);
    const cord = new THREE.CylinderGeometry(0.013, 0.013, 0.50, 4).translate(0, 0.44, 0);
    g = m([glass, sock, cord]);
  } else {
    // bronze temple bell (chuông) hung from a yoke beam: flared body + dome crown +
    // lip ring + yoke + loop + clapper rod/ball. Airborne (no ground posts).
    const body = new THREE.CylinderGeometry(0.15, 0.30, 0.46, 14);
    const crown = new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.22, 0);
    const lip = new THREE.TorusGeometry(0.30, 0.028, 6, 16).rotateX(Math.PI / 2).translate(0, -0.23, 0);
    const yoke = new THREE.BoxGeometry(0.92, 0.09, 0.13).translate(0, 0.40, 0);
    const loop = new THREE.TorusGeometry(0.05, 0.016, 5, 10).translate(0, 0.31, 0);
    const rod = new THREE.CylinderGeometry(0.012, 0.012, 0.34, 4).translate(0, -0.13, 0);
    const clapper = new THREE.SphereGeometry(0.06, 7, 6).translate(0, -0.30, 0);
    g = m([body, crown, lip, yoke, loop, rod, clapper]);
  }
  return g;
}

// ---- synthesised temple bell (the voice ambience.js lacks; rides GH.audio.context) --
let AC = null, BELL_BUS = null, nextStrike = 0;
const AUDIBLE_R = 78;                  // m: a strike is heard within this of its site
const STRIKE_MIN = 10, STRIKE_MAX = 26; // s between strikes (sparse, ambient cadence)
const FREQS = [146.83, 164.81, 196.00]; // D3 / E3 / G3 — per-site fundamental variety

function ensureAudio() {
  if (AC) return AC;
  if (typeof window === 'undefined') return null;
  const A = (window.GH && window.GH.audio) || null;
  const ac = (A && A.context) ? A.context : null;   // SHARED game context — never new AudioContext
  if (!ac || typeof ac.createGain !== 'function') return null;
  AC = ac;
  BELL_BUS = ac.createGain();
  BELL_BUS.gain.value = 0.8;
  BELL_BUS.connect((A.master && A.context === ac) ? A.master : ac.destination);
  return AC;
}

function strikeBell(vol, f0) {
  const ac = AC, t0 = ac.currentTime + 0.02;
  // inharmonic bronze strike-tone partials [ratio, amp, decay-s]; higher partials die faster
  const parts = [[1, 1.0, 5.6], [2.0, 0.5, 4.4], [2.76, 0.42, 3.6], [5.4, 0.22, 2.2], [8.9, 0.12, 1.4]];
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.005); // soft attack, then hold
  g.connect(BELL_BUS);
  let lastEnd = t0;
  for (const pr of parts) {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0 * pr[0] * (1 + (Math.random() - 0.5) * 0.006), t0);
    const pg = ac.createGain();
    pg.gain.setValueAtTime(Math.max(0.0002, pr[1] * vol), t0);
    pg.gain.exponentialRampToValueAtTime(0.0001, t0 + pr[2]);
    o.connect(pg); pg.connect(g);
    o.start(t0); o.stop(t0 + pr[2] + 0.05);
    o.onended = () => { try { o.disconnect(); pg.disconnect(); } catch (e) { /* already gone */ } };
    if (t0 + pr[2] > lastEnd) lastEnd = t0 + pr[2];
  }
  // partials fade the tail; drop the strike gain from the bus once the longest dies
  setTimeout(() => { try { g.disconnect(); } catch (e) { /* noop */ } }, (lastEnd - t0 + 0.4) * 1000);
}

// called by the registry every frame while loaded (t = elapsed, x/z = camera). Audio
// throttles on the AUDIO clock; on unload tick stops => no new strikes => existing
// one-shots decay naturally (graceful fade — the registry has no teardown hook).
function tick(t, x, z) {
  if (!ensureAudio()) return;
  const ac = AC;
  if (ac.state && ac.state !== 'running') return;   // not gesture-initialised yet => silent
  if (!bellSites.length) return;
  if (ac.currentTime < nextStrike) return;
  let best = 1e18, bi = 0;
  for (let i = 0; i < bellSites.length; i++) {
    const s = bellSites[i], d = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
    if (d < best) { best = d; bi = i; }
  }
  best = Math.sqrt(best);
  if (best > AUDIBLE_R) { nextStrike = ac.currentTime + 1.5; return; } // recheck soon, no strike
  const vol = 0.42 * Math.max(0.0, 1 - best / AUDIBLE_R);
  try { strikeBell(vol, bellSites[bi].f); } catch (e) { /* audio never breaks the frame */ }
  nextStrike = ac.currentTime + STRIKE_MIN + Math.random() * (STRIKE_MAX - STRIKE_MIN);
}

registerPhoCo({
  id: 'PC20',
  area: AREA,
  build(ctx) {
    const THREE = ctx.THREE;
    if (!MAT_LANTERN) {
      MAT_LANTERN = new THREE.MeshStandardMaterial({ color: 0x8a1f14, emissive: 0xff4a28, emissiveIntensity: 0.04, roughness: 0.55, metalness: 0.0 });
      MAT_BULB = new THREE.MeshStandardMaterial({ color: 0xe9d9a6, emissive: 0xffd9a0, emissiveIntensity: 0.04, roughness: 0.30, metalness: 0.0 });
      MAT_BELL = new THREE.MeshStandardMaterial({ color: 0x6e5a3a, roughness: 0.42, metalness: 0.55 }); // bronze, NOT emissive
    }
    // E05: re-register the emissive materials EVERY build (nightGlobes is emptied on
    // layer dispose; the cached material objects survive, so indexOf makes this cheap).
    registerGlobe(MAT_LANTERN);
    registerGlobe(MAT_BULB);
    const MATS = { lanternRed: MAT_LANTERN, bulbWarm: MAT_BULB, bell: MAT_BELL };
    const group = new THREE.Group();
    group.name = 'PC20';
    const geos = [];
    const cols = [];   // ALL items airborne (y>=3.0) => no ground colliders
    ctx.load('pho_co/PC20.json').then((D) => {
      if (!group.parent) return;               // unloaded before data arrived => abort, no leak
      const items = (D && D.items) || [];
      bellSites.length = 0;
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), v = new THREE.Vector3();
      const byKind = {};
      for (const k of KINDS) {
        const list = items.filter((it) => it.k === k);
        if (!list.length) continue;
        const geo = geoFor(k, THREE);
        geos.push(geo);
        const mesh = new THREE.InstancedMesh(geo, MATS[k], list.length);
        mesh.frustumCulled = false;
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          const gy = (typeof ctx.groundY === 'function') ? ctx.groundY(it.x, it.z) : 0;
          e.set(0, it.yaw || 0, 0); q.setFromEuler(e);
          p.set(it.x, gy + (it.y || 3.2), it.z);   // it.y = hang height above local ground (airborne)
          v.set(it.s || 1, it.s || 1, it.s || 1);
          m4.compose(p, q, v);
          mesh.setMatrixAt(i, m4);
          if (k === 'bell') bellSites.push({ x: it.x, z: it.z, f: FREQS[bellSites.length % FREQS.length] });
        }
        mesh.instanceMatrix.needsUpdate = true;
        group.add(mesh);
        byKind[k] = list.length;
      }
      const w = (window.__pc20 = window.__pc20 || { built: 0, mods: {} });
      w.mods.PC20 = { items: items.length, byKind, meshes: group.children.length, cols: cols.length, geos: geos.length, bellSites: bellSites.length };
      w.built++;
    }).catch((err) => {
      const w = (window.__pc20 = window.__pc20 || { built: 0, mods: {} });
      w.error = 'PC20: ' + String((err && err.message) || err);
    });
    return { group, cols, geos, draws: DRAWS, tick };
  },
});
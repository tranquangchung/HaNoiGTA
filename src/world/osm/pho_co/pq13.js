// pq13.js — PQ13 (WAVE 19): weather look for the Old Quarter in osm mode.
// Wet-street look driven by the LIVE weather system (GH.weather.wetness()):
//   pq13-wet  — dark reflective sheen/gutter patches on the roadway (data-driven,
//               PQ13.json, sampled along graph.json edges inside the canonical
//               OQ circle from streets.json areas);
//   pq13-pud  — puddles at the curb/gully line, stronger opacity, low roughness;
//   pq13-coat — rider raincoats (áo mưa) on traffic scooter/cyclo riders;
//   pq13-umb  — umbrellas: static canopies over street vendors (GH.traffic.vendors)
//               + hand-held over traffic peds (GH.traffic.peds, moving, per-tick).
// NPC hosts (documented in done.txt): the crowd module is gated !osmMode in
// main.js (:260), but TRAFFIC runs ungated in osm mode (main.js:279) and exposes
// its own 150 peds + 20 vendors on BOTH bases — those are the NPC/rider hosts.
// Rider source: v9 traffic has dbg() (live vehicle list, :807); v7 does NOT, so
// the fallback finds the scooter-body InstancedMesh (unique count === stats.scooters)
// and reads world positions from its instance matrices.
// Budget: 4 InstancedMeshes = 4 draws (<= 6), 0 colliders (flat decals + overhead
// gear; decals are zero-thickness surface treatments per MP01 lane-marking precedent).
// TDZ-safe registration: same try/catch + queueMicrotask idiom as pc06/pc12 (the
// registry's bottom import lines are hoisted and run BEFORE its const initializers).
import { registerPhoCo } from './index.js';

const C = {
  built: 0, patches: 0, puddles: 0, coats: 0, umbs: 0, waterSkipped: 0,
  errs: 0, umbDone: false, dbg: null, coatSrc: 'none', umbVend: 0, umbPed: 0,
};
if (typeof window !== 'undefined') window.__phocoPQ13 = C;

// Module area = content bbox from pq13gen (2026-12-12), all points inside the
// canonical OQ circle streets.json areas[0] "Phố cổ Hà Nội" (-284,-616) r420.
const AREA = { x: -300.5, z: -639.8, r: 450 };
const DATA = 'pho_co/PQ13.json';
const MAXW = 520, MAXP = 200, MAXC = 160;
const MAXVEND = 32, MAXPED = 150;      // vendor canopies + hand-held ped umbrellas
const MAXV = MAXVEND + MAXPED;         // one instanced mesh, vendors in slots [0..MAXVEND)

// áo mưa palette (real Vietnamese raincoat colours: yellow-green translucent,
// sky blue, pink/red, pale yellow) + umbrella hues (market umbrellas: red/blue/
// green/yellow). No brands, no real people.
const COAT_C = [0xcddc39, 0x29b6f6, 0xef5350, 0xffee58];
const UMB_C = [0xd32f2f, 0x1976d2, 0x388e3c, 0xfbc02d];

function build(ctx) {
  const { THREE } = ctx;
  // rebuild after unload must re-place vendor umbrellas + reset gear counters
  C.umbDone = false; C.umbVend = 0; C.umbPed = 0; C.coats = 0; C.coatSrc = 'none';
  const group = new THREE.Group();
  group.name = 'phoco-pq13';

  // shared unit plane, laid flat (XZ); decals get per-instance yaw/scale
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  planeGeo.rotateX(-Math.PI / 2);

  const wetMat = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0,
    roughness: 0.2, metalness: 0.05,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  });
  const pudMat = new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0,
    roughness: 0.05, metalness: 0.3,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
  });
  const wet = new THREE.InstancedMesh(planeGeo, wetMat, MAXW);
  wet.name = 'pq13-wet';
  const pud = new THREE.InstancedMesh(planeGeo, pudMat, MAXP);
  pud.name = 'pq13-pud';
  for (const m of [wet, pud]) { m.count = 0; m.frustumCulled = false; group.add(m); }

  // raincoat poncho: flared cone over the rider torso
  const coatGeo = new THREE.CylinderGeometry(0.14, 0.42, 0.62, 7);
  const coatMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0 });
  const coats = new THREE.InstancedMesh(coatGeo, coatMat, MAXC);
  coats.name = 'pq13-coat';
  coats.count = 0; coats.frustumCulled = false; coats.visible = false;
  for (let i = 0; i < MAXC; i++) coats.setColorAt(i, new THREE.Color(COAT_C[i % COAT_C.length]));
  group.add(coats);

  // vendor umbrella: wide flat open canopy (DoubleSide so the underside reads)
  const umbGeo = new THREE.ConeGeometry(0.95, 0.38, 9, 1, true);
  const umbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  const umbs = new THREE.InstancedMesh(umbGeo, umbMat, MAXV);
  umbs.name = 'pq13-umb';
  umbs.count = 0; umbs.frustumCulled = false; umbs.visible = false;
  for (let i = 0; i < MAXV; i++) umbs.setColorAt(i, new THREE.Color(UMB_C[i % UMB_C.length]));
  group.add(umbs);

  C.dbg = { wet, pud, coats, umbs, wetMat, pudMat };
  ctx.load(DATA).then((d) => {
    if (!group.parent) return; // unloaded before data arrived
    try { fill(ctx, d, wet, pud); } catch (e) { err('fill:' + msg(e)); }
  }).catch((e) => err('load:' + msg(e)));

  return {
    group, cols: [], draws: 4, geos: [planeGeo, coatGeo, umbGeo],
    tick: (t, x, z) => tick(ctx, t, x, z),
  };
}

function msg(e) { return String((e && e.message) || e).slice(0, 100); }
function err(s) {
  C.errs++;
  const P = typeof window !== 'undefined' && window.__phoco;
  if (P && P.errors.length < 20) P.errors.push('PQ13:' + s);
}

function fill(ctx, d, wet, pud) {
  const { THREE, groundY, isWater } = ctx;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
  let nw = 0, np = 0;
  for (const p of (d.patches || [])) {
    if (nw >= MAXW) break;
    const x = p[0], z = p[1];
    if (isWater(x, z)) { C.waterSkipped++; continue; }
    pos.set(x, groundY(x, z) + 0.015, z);
    q.setFromAxisAngle(up, p[2]);
    scl.set(p[3], 1, p[4]);
    m.compose(pos, q, scl);
    wet.setMatrixAt(nw, m);
    wet.setColorAt(nw, col.set(p[5]));
    nw++;
  }
  for (const p of (d.puddles || [])) {
    if (np >= MAXP) break;
    const x = p[0], z = p[1];
    if (isWater(x, z)) { C.waterSkipped++; continue; }
    pos.set(x, groundY(x, z) + 0.022, z);
    q.setFromAxisAngle(up, p[2]);
    scl.set(p[3], 1, p[4]);
    m.compose(pos, q, scl);
    pud.setMatrixAt(np, m);
    pud.setColorAt(np, col.set(p[5]));
    np++;
  }
  wet.count = nw; pud.count = np;
  wet.instanceMatrix.needsUpdate = true; pud.instanceMatrix.needsUpdate = true;
  if (wet.instanceColor) wet.instanceColor.needsUpdate = true;
  if (pud.instanceColor) pud.instanceColor.needsUpdate = true;
  C.patches = nw; C.puddles = np; C.built = 1;
}

// Moving hosts (peds/riders) get a small margin past the content radius so gear
// does not pop while the host is mid-stride across the boundary.
const AREA_R = AREA.r + 50;
function inArea(x, z) { return Math.hypot(x - AREA.x, z - AREA.z) <= AREA_R; }

// tick: opacity follows the LIVE wetness; rider/ped gear follows rain.
function tick(ctx, t, x, z) {
  const g = globalThis.GH;
  const w = g && g.weather;
  const d = C.dbg;
  if (!d) return;
  const wet = w ? Math.min(1, Math.max(0, w.wetness())) : 0;
  const oWet = Math.min(0.55, wet * 0.75);
  const oPud = Math.min(0.7, wet * 0.95);
  d.wetMat.opacity = oWet; d.wet.visible = oWet > 0.02;
  d.pudMat.opacity = oPud; d.pud.visible = oPud > 0.02;
  const raining = !!(w && (w.isRaining() || w.intensity > 0.05));
  d.coats.visible = raining; d.umbs.visible = raining;
  if (!raining) { C.coats = 0; C.umbPed = 0; C.umbs = C.umbVend; return; }
  const tr = g.traffic;
  if (!tr) return;
  const THREE = ctx.THREE;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const q0 = new THREE.Quaternion(); // identity: the umbrella cone is rotation-symmetric
  const pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const small = new THREE.Vector3(0.55, 0.55, 0.55); // hand-held ped umbrella ~0.52 m radius
  // -- vendor canopies: static, placed once per build into slots [0..MAXVEND) --
  if (!C.umbDone && tr.vendors) {
    let nv = 0;
    for (const s of tr.vendors) {
      if (nv >= MAXVEND) break;
      if (!inArea(s.x, s.z)) continue;
      pos.set(s.x, ctx.groundY(s.x, s.z) + 2.35, s.z);
      q.setFromAxisAngle(up, nv * 2.4); // deterministic spread of yaw
      m.compose(pos, q, one);
      d.umbs.setMatrixAt(nv, m);
      nv++;
    }
    C.umbVend = nv; C.umbs = nv; C.umbDone = true;
    if (nv > 0) d.umbs.instanceMatrix.needsUpdate = true;
  }
  // -- hand-held umbrellas on traffic peds: moving, matrices rewritten per tick --
  {
    let np = 0;
    const peds = tr.peds || [];
    for (let i = 0; i < peds.length && np < MAXPED; i++) {
      const p = peds[i];
      if (!p || p.down > 0 || !inArea(p.x, p.z)) continue; // downed ped: no umbrella
      pos.set(p.x, ctx.groundY(p.x, p.z) + 1.55, p.z); // ped head top ~1.41 m
      m.compose(pos, q0, small);
      d.umbs.setMatrixAt(C.umbVend + np, m);
      np++;
    }
    d.umbs.count = C.umbVend + np;
    C.umbPed = np; C.umbs = C.umbVend + np;
    if (np > 0) d.umbs.instanceMatrix.needsUpdate = true;
  }
  // -- raincoats (áo mưa) on scooter/cyclo riders (cars/buses are roofed) --
  {
    let nc = 0;
    if (typeof tr.dbg === 'function') {
      C.coatSrc = 'dbg'; // v9: live vehicle list (read-only test aid, :807)
      let vs = null;
      try { vs = tr.dbg(); } catch (e) { vs = null; }
      for (const v of (vs || [])) {
        if (nc >= MAXC) break;
        if (v.kind !== 'scooter' && v.kind !== 'cyclo') continue;
        if (!inArea(v.x, v.z)) continue;
        pos.set(v.x, ctx.groundY(v.x, v.z) + 1.02, v.z);
        q.setFromAxisAngle(up, v.h || 0);
        m.compose(pos, q, one);
        d.coats.setMatrixAt(nc, m);
        nc++;
      }
    } else if (tr.stats && tr.stats.scooters > 0 && tr.group) {
      // v7 fallback (no dbg()): the scooter-body InstancedMesh is the unique mesh
      // with count === stats.scooters (wheels are 2x, torso/head carry the passenger
      // pool). setInst bakes groundY into the matrix y, so matrices give world pos.
      C.coatSrc = 'mat';
      let mesh = null;
      tr.group.traverse((o) => {
        if (!mesh && o.isInstancedMesh && o.count === tr.stats.scooters) mesh = o;
      });
      if (mesh) {
        for (let i = 0; i < mesh.count && nc < MAXC; i++) {
          mesh.getMatrixAt(i, m);
          const px = m.elements[12], py = m.elements[13], pz = m.elements[14];
          if (!inArea(px, pz)) continue;
          pos.set(px, py + 1.02, pz);
          m.compose(pos, q0, one);
          d.coats.setMatrixAt(nc, m);
          nc++;
        }
      }
    }
    d.coats.count = nc; C.coats = nc;
    if (nc > 0) d.coats.instanceMatrix.needsUpdate = true;
  }
}

function regAll() {
  registerPhoCo({ id: 'PQ13', area: AREA, build });
}
try { regAll(); } catch (e) {
  queueMicrotask(() => { try { regAll(); } catch (e2) { setTimeout(regAll, 0); } });
}
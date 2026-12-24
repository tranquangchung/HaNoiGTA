// roofs.js — rooftop clutter + window cages that make tube houses read as Hanoi:
// solar water heaters, TV antennas, rooftop pot gardens, corrugated lean-to sheds
// on the roofs listed in city.roofSpots, and "chuồng cọp" steel window cages on
// the street faces of Old Quarter houses (window grid of 21_textures facadeCell).
// Cost: 5 InstancedMesh draws (+3 shadow casters on High). Instances are written
// in random-rank order, so a quality tier just lowers mesh.count (Low 40%, Med 75%).
// Static: nothing runs per frame except a cheap tier check.
import { mulberry32 } from '../core/00_const.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function create(ctx) {
  const { THREE, scene } = ctx;
  const city = ctx.city;
  if (!city || !city.roofSpots) return null;

  // ---------- geometry (unit-ish, vertex colours, merged per kind) ----------
  function paint(g, hex) {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    return g;
  }
  const B = (w, h, d, x, y, z, hex, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz);
    g.translate(x, y, z); return paint(g, hex);
  };
  const C = (r, h, seg, x, y, z, hex, rz = 0) => {
    const g = new THREE.CylinderGeometry(r, r, h, seg);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z); return paint(g, hex);
  };
  // solar water heater: tilted collector + horizontal steel tank + legs (faces local +z)
  const solarGeo = mergeGeometries([
    B(1.1, 0.06, 1.6, 0, 0.75, 0, 0x1c2840, -0.55),
    C(0.24, 1.3, 8, 0, 1.25, -0.62, 0xd3d7da, Math.PI / 2),
    B(0.06, 1.1, 0.06, -0.5, 0.55, -0.6, 0x8a8f94), B(0.06, 1.1, 0.06, 0.5, 0.55, -0.6, 0x8a8f94),
    B(0.06, 0.35, 0.06, -0.5, 0.17, 0.6, 0x8a8f94), B(0.06, 0.35, 0.06, 0.5, 0.17, 0.6, 0x8a8f94),
  ]);
  // TV antenna: mast + three crossbars + guy-wire-ish diagonal
  const antGeo = mergeGeometries([
    C(0.03, 3.2, 5, 0, 1.6, 0, 0x6c7278),
    B(1.3, 0.03, 0.03, 0, 2.9, 0, 0x7a8086), B(1.0, 0.03, 0.03, 0, 2.6, 0, 0x7a8086),
    B(0.7, 0.03, 0.03, 0, 2.3, 0, 0x7a8086), B(0.03, 0.03, 0.9, 0, 3.1, 0, 0x7a8086),
  ]);
  // rooftop garden: terracotta planter trough + clipped shrubs + a styrofoam box
  const leaf = (x, y, z, r, hex) => { const g = new THREE.IcosahedronGeometry(r, 0); g.translate(x, y, z); return paint(g, hex); };
  const gardenGeo = mergeGeometries([
    B(2.2, 0.45, 0.5, 0, 0.22, 0, 0x9a5a3c),
    leaf(-0.7, 0.75, 0, 0.42, 0x4f7d3c), leaf(0.05, 0.85, 0.02, 0.5, 0x5d8f45), leaf(0.75, 0.72, -0.02, 0.38, 0x3f6b33),
    B(0.6, 0.35, 0.45, 0.4, 0.17, 0.7, 0xe8e8e2), leaf(0.4, 0.52, 0.7, 0.25, 0x6b9a4a),
  ]);
  // corrugated lean-to shed / stair hut ("tum") with a sloped sheet roof
  const shedGeo = mergeGeometries([
    B(2.4, 2.1, 2.0, 0, 1.05, 0, 0xb8b0a2),
    B(2.8, 0.06, 2.5, 0, 2.25, 0, 0x7f878d, 0.16),
    B(0.8, 1.7, 0.05, 0.5, 0.85, 1.01, 0x5b4a3a),
  ]);
  const matV = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.25 });

  // window cage: one unit box, bars cut in the fragment shader (12 tris per cage)
  const cageGeo = new THREE.BoxGeometry(1, 1, 1);
  const cageMat = new THREE.MeshStandardMaterial({ color: 0x2c3136, roughness: 0.6, metalness: 0.5, side: THREE.DoubleSide });
  cageMat.customProgramCacheKey = () => 'roof-cage';
  cageMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCgUv; varying vec3 vCgN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCgUv = uv; vCgN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vCgUv; varying vec3 vCgN;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        {
          vec2 u = vCgUv;
          float edge = step(u.x, 0.05) + step(0.95, u.x) + step(u.y, 0.05) + step(0.95, u.y);
          float bars = step(fract(u.x * 7.0), 0.16);                  // vertical bars
          float rail = step(abs(u.y - 0.5), 0.025);                    // mid rail
          bool solid = abs(vCgN.y) > 0.5 && vCgN.y < 0.0;              // floor plate stays solid
          if (!solid && edge + bars + rail < 0.5) discard;
        }`);
  };

  // ---------- placement (hash rng per house; nothing touches the shared rng) ----------
  const L = { solar: [], ant: [], garden: [], shed: [], cage: [] };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
    _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function put(list, x, y, z, ry, sx = 1, sy = 1, sz = 1, rank) {
    list.push({ x, y, z, ry, sx, sy, sz, r: rank });
  }
  const fx = (s, lx, lz) => [s.x + lx * Math.cos(s.ry) + lz * Math.sin(s.ry), s.z - lx * Math.sin(s.ry) + lz * Math.cos(s.ry)];
  const nearTank = (s, x, z, r) => s.tank && Math.hypot(x - s.tank[0], z - s.tank[1]) < r;
  for (const s of city.roofSpots) {
    const hr = mulberry32((Math.round(s.x * 10) * 2654435761) ^ (Math.round(s.z * 10) * 40503) ^ 0x51ab);
    const fs = s.fs || 1;
    if (!s.flat) {                                    // pitched: antenna on the ridge
      if (hr() < 0.45) put(L.ant, s.x + (hr() - 0.5) * (s.w * 0.3), s.top - 0.05, s.z + (hr() - 0.5) * (s.d * 0.4), hr() * 6.28, 1, 0.8 + hr() * 0.5, 1, hr());
      continue;
    }
    const y = s.top;
    const hw = s.w / 2 - 0.6, hd = s.d / 2;
    // front edge (street side): pot garden
    if (hr() < 0.45 && s.w >= 3.2) {
      const p = fx(s, 0, fs * (hd - 0.7));
      if (!nearTank(s, p[0], p[1], 1.4)) put(L.garden, p[0], y, p[1], s.ry + (fs > 0 ? 0 : Math.PI), Math.min(1, (s.w - 1.0) / 2.2), 0.9 + hr() * 0.3, 1, hr());
    }
    // middle: solar heater facing the street (sun side in the shots doesn't matter)
    if (hr() < 0.38 && s.d >= 6) {
      const p = fx(s, (hr() - 0.5) * Math.max(0, hw - 0.7) * 2, fs * (hr() - 0.5) * 1.5);
      if (!nearTank(s, p[0], p[1], 1.7)) put(L.solar, p[0], y, p[1], s.ry + (fs > 0 ? 0 : Math.PI), 1, 1, 1, hr());
    }
    // rear: shed / stair hut
    if (hr() < 0.3 && s.w >= 3.0 && s.d >= 7) {
      const p = fx(s, 0, -fs * (hd - 1.4));
      if (!nearTank(s, p[0], p[1], 2.0)) put(L.shed, p[0], y, p[1], s.ry + (fs > 0 ? 0 : Math.PI), Math.min(1, (s.w - 0.6) / 2.8), 0.9 + hr() * 0.25, 1, hr());
    }
    if (hr() < 0.3) {                                  // antenna at a corner
      const p = fx(s, (hr() < 0.5 ? -1 : 1) * hw, (hr() - 0.5) * (s.d - 2));
      put(L.ant, p[0], y, p[1], hr() * 6.28, 1, 0.8 + hr() * 0.4, 1, hr());
    }
  }
  // chuồng cọp: atlas window grid on the street face (2 columns x 4 floors over the
  // facade height); only the two middle floors, above the shop awnings
  for (const f of city.oqFaces || []) {
    if (!f.w || !f.h) continue;
    const hr = mulberry32((Math.round(f.x * 10) * 2246822519) ^ (Math.round(f.z * 10) * 3266489917) ^ 0x77);
    if (hr() > 0.55) continue;
    const ry = f.fs > 0 ? 0 : Math.PI;
    for (let fl = 1; fl <= 2; fl++) for (let c = 0; c < 2; c++) {
      if (hr() > 0.6) continue;
      const cy = fl * 0.19 + 0.19 * 0.46;                     // window centre, canvas y (0 = roof)
      const y = f.h * (1 - cy), wh = 0.076 * f.h + 0.25;
      if (y - wh / 2 < 3.6) continue;                          // keep clear of awnings / signs
      const x = f.x + f.fs * f.w * (c * 0.42 - 0.21);
      put(L.cage, x, y - wh / 2, f.z + f.fs * 0.24, ry, 0.24 * f.w + 0.25, wh, 0.46, hr());
    }
  }

  // ---------- instanced meshes ----------
  const group = new THREE.Group(); group.name = 'roofs';
  const meshes = [];
  // perf: big roof batches are split into 512 m XZ cells so the frustum culler
  // can reject whole blocks (the city-wide sphere used to keep every instance
  // in main + shadow + AO). Rank order is preserved inside each cell, so the
  // per-cell quality prefix stays statistically identical to the global one.
  const ROOF_CELL = 512;
  function addRoofMesh(list, geo, mat, cast, yIsBase, suffix) {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((o, i) => {
      _e.set(0, o.ry, 0); _q.setFromEuler(_e);
      _p.set(o.x, yIsBase ? o.y + o.sy / 2 : o.y, o.z); _s.set(o.sx, o.sy, o.sz);
      m.setMatrixAt(i, _m.compose(_p, _q, _s));
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
    m.receiveShadow = true; m.castShadow = false;
    m.userData.cast = cast; m.userData.full = list.length;
    m.userData.thin = { k: 330, low: 0.4, lodR: 70 };   // 39_trim.js: one batch, simpler far shape
    m.name = 'roof' + suffix;
    group.add(m); meshes.push(m);
  }
  function build(list, geo, mat, cast, yIsBase) {
    if (!list.length) return;
    list.sort((a, b) => a.r - b.r);                     // rank order: quality = prefix
    if (list.length < 512) { addRoofMesh(list, geo, mat, cast, yIsBase, ''); return; }
    const cells = new Map();
    for (const o of list) {
      const k = ((o.x / ROOF_CELL) | 0) + ',' + ((o.z / ROOF_CELL) | 0);
      let b = cells.get(k);
      if (!b) cells.set(k, b = []);
      b.push(o);
    }
    for (const [k, b] of cells) addRoofMesh(b, geo, mat, cast, yIsBase, '#' + k);
  }
  build(L.solar, solarGeo, matV, true, false);
  build(L.ant, antGeo, matV, false, false);
  build(L.garden, gardenGeo, matV, true, false);
  build(L.shed, shedGeo, matV, true, false);
  build(L.cage, cageGeo, cageMat, false, true);
  scene.add(group);

  // ---------- quality tier ----------
  let lastTier = -1;
  function tier() {
    if (ctx.lowfx || !ctx.post || !ctx.post.enabled) return 0;
    const perf = ctx.addons && ctx.addons.find((a) => a.id === 'perf');
    if (perf) return (perf.quality === 'high' || perf.quality === 'auto') ? 2 : 1;
    return 2;
  }
  function applyTier(t) {
    lastTier = t;
    const frac = t === 0 ? 0.4 : t === 1 ? 0.75 : 1;
    for (const m of meshes) m.userData.keep = frac;
    for (const m of meshes) {
      m.userData.keep = frac;
      if (!(ctx.trim && ctx.trim.refresh(m))) m.count = Math.max(1, Math.round(m.userData.full * frac));
      m.castShadow = t === 2 && m.userData.cast;
    }
    if (ctx.renderer && ctx.renderer.shadowMap) ctx.renderer.shadowMap.needsUpdate = true;
  }
  applyTier(tier());

  return {
    id: 'roofs',
    get counts() { const o = {}; for (const k in L) o[k] = L[k].length; return o; },
    get tier() { return lastTier; },
    get group() { return group; },
    items: L,
    frame() { const t = tier(); if (t !== lastTier) applyTier(t); },
  };
}

// at11.js — AT11 (WAVE 25): night food street on Phố Tống Duy Tân + Ngõ Cấm
// Chỉ (continues PH14 street furniture). Charcoal-grill / snail / nom-salad
// carts, low plastic tables + stools with seated night customers, parked
// motorbikes and hung paper lanterns; approach toasts introduce each stall.
// Names: the fictional PH14 trade names from street_profiles/tong-duy-tan.js
// (OSM has NO named food shop on these two streets — verified, see claim
// done.txt). No real brands, no invented prices, no fame/since claims.
// 5 InstancedMeshes (budget <= 6): stalls / tables / sitters / scooters /
// lanterns; merged vertex-colour geometry, NO atlas cells burned (PC11/PC22
// precedent). Placement is deterministic (seeded) at build time from the live
// street index; PH14 decor items (decor/tong-duy-tan.json + decor/cam-chi.json
// via ctx.load) are resolved to world points and used as keep-out blockers so
// nothing overlaps the daytime furniture. Chord math replicates decor.js
// segWays/chordsOf (decor.js itself is NOT imported: heavy prop tree).
import { registerPhoCo } from './index.js';
import { normName, streetNames, streetLines, profileAt } from '../profiles.js';

const AREA = { x: -918, z: -58, r: 100 }; // covers TĐT (-845,-138)..(-992,-1) + Cấm Chỉ (-885,23)..(-921,-58)
const STEP = 15; // same resample as decor.js => same chord table PH14 used
const STREETS = [
  { want: 'tong duy tan', decor: 'decor/tong-duy-tan.json', zones: [[0, 3], [4, 8], [9, 13]], seed: 0x41711 },
  { want: 'cam chi', decor: 'decor/cam-chi.json', zones: [[0, 2], [3, 5]], seed: 0x41712 },
];
const INTRO = [ // one per zone, in STREETS/zones order; fictional PH14 names only
  { vi: 'Quán Ốc Đêm — ốc luộc, xào me, bia hơi góc phố.', en: 'Night snail stall: boiled snails, tamarind stir-fry, corner lager.' },
  { vi: 'Nướng Than Hoa — xiên nướng than, rau sống, bánh mì.', en: 'Charcoal grill house: skewers over coals, fresh herbs, baguette.' },
  { vi: 'Phở Đêm — nước dùng nóng, bún và cháo khuya.', en: 'Night phở: hot broth noodles, bún and midnight congee.' },
  { vi: 'Quán Ăn Khuya Phố Cũ — nom bail, gỏi cuốn, bánh cuốn đêm.', en: 'Late-night eatery: green-mango salad, fresh rolls, night rice rolls.' },
  { vi: 'Cháo Đêm Khuya — cháo nóng, đậu phộng rang, dưa cải.', en: 'Midnight congee: hot rice porridge, roasted peanuts, pickles.' },
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function segWays(want) { // ways of the street named 'want' (normName form)
  const nis = [];
  streetNames().forEach((n, i) => { if (normName(n) === want) nis.push(i); });
  const out = [];
  for (const ni of nis) for (const w of streetLines(ni)) if (w && w.length >= 2) out.push(w);
  return out;
}
function chordsOf(w) { // one way -> <=STEP m chords (arclength resample, profileAt half-width)
  const cum = [0]; let L = 0;
  for (let i = 1; i < w.length; i++) { L += Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]); cum.push(L); }
  if (L < 2) return [];
  const at = (s) => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const a = w[i - 1], b = w[i], l = cum[i] - cum[i - 1] || 1, u = (s - cum[i - 1]) / l;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  const n = Math.max(1, Math.ceil(L / STEP)); const out = [];
  for (let k = 0; k < n; k++) {
    const A = at((k * L) / n), B = at(((k + 1) * L) / n), len = L / n;
    const rw = (profileAt((A[0] + B[0]) / 2, (A[1] + B[1]) / 2) || {}).roadWidth || 7;
    out.push({ a: A, dx: (B[0] - A[0]) / len, dz: (B[1] - A[1]) / len, len, halfW: rw / 2, narrow: rw < 6.6 });
  }
  return out;
}
// chord slot -> world point (same placement rule as decor.js placeItems)
function slotPt(sg, t, side, off) {
  const px = sg.a[0] + sg.dx * t * sg.len, pz = sg.a[1] + sg.dz * t * sg.len;
  const nx = -sg.dz * side, nz = sg.dx * side;
  const lat = sg.narrow ? sg.halfW - off : sg.halfW + off;
  return { x: px + nx * lat, z: pz + nz * lat, yaw: Math.atan2(sg.dx, sg.dz), nx, nz };
}

registerPhoCo({
  id: 'AT11',
  area: AREA,
  build(ctx) {
    const THREE = ctx.THREE;
    const g = new THREE.Group(); g.name = 'phoco-AT11';
    const cols = [];
    const geos = [];
    const clusters = [];
    let started = false; // street-index populate kicked off
    let placed = false;  // InstancedMeshes exist

    const tick = (t, px, pz) => {
      if (!started) { tryPopulate(); if (!placed) return; }
      try {
        const gh = (typeof window !== 'undefined') && window.GH;
        for (const c of clusters) {
          const d = Math.hypot(px - c.x, pz - c.z);
          if (!c.in && d < 22) {
            c.in = true;
            if (gh && gh.hud && gh.hud.toast) gh.hud.toast(c.vi, c.en, '#ffd54a');
          } else if (c.in && d > 30) c.in = false;
        }
      } catch (e) { /* toasts are cosmetic; never break streaming */ }
    };

    function tryPopulate() {
      if (started) return;
      const streets = [];
      for (const S of STREETS) {
        const chs = [];
        for (const w of segWays(S.want)) chs.push(...chordsOf(w));
        if (!chs.length) return; // street index not up yet; tick retries
        streets.push({ S, chs });
      }
      started = true;
      Promise.all(STREETS.map((S) => ctx.load(S.decor).catch(() => ({ items: [] }))))
        .then((Ds) => { if (!g.parent) return; place(streets, Ds); }) // A1: unloaded before data landed
        .catch(() => { /* decor JSON missing: blockers just empty */ });
    }

    // ---- placement ----------------------------------------------------------
    function place(streets, Ds) {
      if (placed) return;
      placed = true;
      const blocks = []; // PH14 ground items (keep-out); air items (lantern/sign) don't block
      streets.forEach((st, i) => {
        const items = (Ds[i] && Ds[i].items) || [];
        for (const it of items) {
          if (!it || it.kind === 'lantern' || it.kind === 'sign') continue;
          const sg = st.chs[it.seg];
          if (!sg || !(it.t >= 0 && it.t <= 1) || (it.side !== 1 && it.side !== -1) || !(+it.off >= 0)) continue;
          blocks.push(slotPt(sg, it.t, it.side, +it.off));
        }
      });
      const own = []; // my own placements (mutual spacing)
      const clear = (x, z, cb, co) => {
        for (const b of blocks) { if (Math.hypot(x - b.x, z - b.z) < cb) return false; }
        for (const o of own) { if (Math.hypot(x - o.x, z - o.z) < co) return false; }
        return true;
      };
      // first free slot in the zone: chord-major, t 0.10..0.80, both sides
      const scan = (chs, zone, off, cb, co, rnd) => {
        const sides = rnd() < 0.5 ? [1, -1] : [-1, 1];
        for (let ci = zone[0]; ci <= Math.min(zone[1], chs.length - 1); ci++) {
          const sg = chs[ci];
          for (let ti = 2; ti <= 16; ti++) {
            for (const side of sides) {
              const t = ti * 0.05;
              const p = slotPt(sg, t, side, off);
              p.y = sg.narrow ? 0.03 : 0.15;
              p.sg = sg; p.t = t; p.dx = sg.dx; p.dz = sg.dz;
              if (clear(p.x, p.z, cb, co)) { own.push(p); return p; }
            }
          }
        }
        return null;
      };
      const stalls = [], tables = [], sitters = [], scooters = [], lanterns = [];
      let zi = 0;
      for (const st of streets) {
        const rnd = mulberry32(st.S.seed);
        for (const zone of st.S.zones) {
          const intro = INTRO[zi % INTRO.length];
          const narrow = st.chs[Math.min(zone[0], st.chs.length - 1)].narrow;
          const stall = scan(st.chs, zone, narrow ? 0.30 : 0.55, 1.6, 2.6, rnd);
          let cx, cz;
          if (stall) {
            stalls.push(stall);
            // 2 lanterns hung roadward from the canopy front edge (n = outward)
            for (let li = 0; li < 2; li++) {
              const s = li === 0 ? -0.75 : 0.75;
              lanterns.push({
                x: stall.x + stall.dx * s - stall.nx * 0.5,
                z: stall.z + stall.dz * s - stall.nz * 0.5,
                y: 2.02, tint: (zi + li) % 4,
              });
            }
            cx = stall.x; cz = stall.z;
          } else {
            const m = st.chs[Math.min(zone[0] + 1, st.chs.length - 1)];
            cx = m.a[0] + m.dx * 0.5 * m.len; cz = m.a[1] + m.dz * 0.5 * m.len;
          }
          clusters.push({ x: cx, z: cz, vi: intro.vi, en: intro.en, in: false });
          zi++;
          // 2 low tables flanking the stall + a seated customer each
          for (let k = 0; k < 2; k++) {
            const tab = scan(st.chs, zone, narrow ? 0.22 : 0.34, 1.15, 2.2, rnd);
            if (!tab) continue;
            tables.push(tab);
            // sit at the kit's stool spots (local +X = roadward, +Z = along street)
            const stoolL = k === 0 ? [[0.62, 0], [0, 0.62]] : [[0.62, 0]];
            for (const [lx, lz] of stoolL) {
              const sx = tab.x + tab.dz * lx + tab.dx * lz;
              const sz = tab.z - tab.dx * lx + tab.dz * lz;
              sitters.push({ x: sx, z: sz, y: tab.y, yaw: Math.atan2(tab.x - sx, tab.z - sz) });
            }
          }
          // 1 parked motorbike in the wall-hugging band
          const sco = scan(st.chs, zone, narrow ? 0.12 : 0.92, 1.35, 1.7, rnd);
          if (sco) scooters.push({ x: sco.x, z: sco.z, y: sco.y, yaw: sco.yaw + (rnd() - 0.5) * 0.6, tint: Math.floor(rnd() * 5) });
          // lantern string across the street at the stall t (3 hanging lights)
          if (stall && stall.sg) {
            const sg = stall.sg;
            const px = sg.a[0] + sg.dx * stall.t * sg.len, pz = sg.a[1] + sg.dz * stall.t * sg.len;
            const span = sg.narrow ? 1.25 : sg.halfW - 0.3;
            for (let li = -1; li <= 1; li++) {
              const lat = li * span;
              lanterns.push({
                x: px - sg.dz * lat, z: pz + sg.dx * lat,
                y: (sg.narrow ? 2.75 : 3.3) + (li === 0 ? -0.25 : 0.15) + rnd() * 0.2,
                tint: Math.floor(rnd() * 4),
              });
            }
          }
        }
      }
      buildMeshes(THREE, ctx, g, cols, geos, stalls, tables, sitters, scooters, lanterns);
    }

    tryPopulate(); // kick; tick retries while the street index isn't up yet
    return { group: g, cols, draws: 5, geos, tick };
  },
});

// ---- merged-geometry helpers (pc22.js pattern: bake vertex colors, no utils) ----
function partGeo(THREE, geo, color, mtx) {
  const gg = geo.index ? geo.toNonIndexed() : geo;
  if (gg !== geo) geo.dispose();
  if (mtx) gg.applyMatrix4(mtx);
  const n = gg.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = color[0]; col[i * 3 + 1] = color[1]; col[i * 3 + 2] = color[2]; }
  gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return gg;
}
function mergeGeos(THREE, list) {
  let total = 0;
  for (const gg of list) total += gg.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2), col = new Float32Array(total * 3);
  let o = 0;
  for (const gg of list) {
    const n = gg.attributes.position.count;
    pos.set(gg.attributes.position.array, o * 3);
    nor.set(gg.attributes.normal.array, o * 3);
    if (gg.attributes.uv) uv.set(gg.attributes.uv.array, o * 2);
    col.set(gg.attributes.color.array, o * 3);
    o += n;
    gg.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

// ---- 5 InstancedMeshes: stalls / tables / sitters / scooters / lanterns -------
// Stall kit: long axis = local Z (along street), roadward front = local +X.
function buildMeshes(THREE, ctx, g, cols, geos, stalls, tables, sitters, scooters, lanterns) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const lmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, emissive: 0xff9a3c, emissiveIntensity: 0.55 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eul = new THREE.Euler();
  const v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const RZ = new THREE.Matrix4().makeRotationZ(Math.PI / 2); // cylinder axis -> X (wheels/bars)
  const addCol = (x, z, hx, hz, h, yaw) => { // rotated AABB (pc22 formula)
    const cs = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw));
    const ex = cs * hx + sn * hz, ez = sn * hx + cs * hz;
    cols.push(ctx.colliders.add([x - ex, 0, z - ez], [x + ex, h, z + ez]));
  };
  const im = (name, geo, mtl, list, setup) => {
    if (!list.length) { geo.dispose(); return null; }
    geos.push(geo);
    const mesh = new THREE.InstancedMesh(geo, mtl, list.length);
    mesh.name = name; mesh.frustumCulled = false;
    for (let i = 0; i < list.length; i++) setup(mesh, i, list[i]);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    g.add(mesh);
    return mesh;
  };
  const put = (mesh, i, x, y, z, yaw) => {
    eul.set(0, yaw || 0, 0); q.setFromEuler(eul);
    m4.compose(v3.set(x, y, z), q, s3);
    mesh.setMatrixAt(i, m4);
  };

  // street cart: body + counter + grill/embers + pot + canopy + 4 poles + 4 wheels
  const stallGeo = mergeGeos(THREE, [
    partGeo(THREE, new THREE.BoxGeometry(0.8, 0.85, 1.7), [0.4, 0.28, 0.19], T(0, 0.62, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.95, 0.06, 1.8), [0.55, 0.54, 0.5], T(0.02, 1.07, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.62, 0.07, 0.66), [0.13, 0.12, 0.12], T(0.08, 1.13, -0.42)),
    partGeo(THREE, new THREE.BoxGeometry(0.52, 0.03, 0.56), [1.0, 0.42, 0.1], T(0.08, 1.18, -0.42)),
    partGeo(THREE, new THREE.CylinderGeometry(0.17, 0.17, 0.22, 10), [0.62, 0.62, 0.64], T(0.02, 1.21, 0.48)),
    partGeo(THREE, new THREE.BoxGeometry(1.15, 0.05, 1.95), [0.68, 0.13, 0.11], T(0.1, 2.1, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.05, 1.03, 0.05), [0.3, 0.22, 0.15], T(-0.32, 1.56, -0.82)),
    partGeo(THREE, new THREE.BoxGeometry(0.05, 1.03, 0.05), [0.3, 0.22, 0.15], T(0.52, 1.56, -0.82)),
    partGeo(THREE, new THREE.BoxGeometry(0.05, 1.03, 0.05), [0.3, 0.22, 0.15], T(-0.32, 1.56, 0.82)),
    partGeo(THREE, new THREE.BoxGeometry(0.05, 1.03, 0.05), [0.3, 0.22, 0.15], T(0.52, 1.56, 0.82)),
    partGeo(THREE, new THREE.CylinderGeometry(0.2, 0.2, 0.07, 10), [0.12, 0.1, 0.09], T(0.44, 0.2, 0.55).multiply(RZ)),
    partGeo(THREE, new THREE.CylinderGeometry(0.2, 0.2, 0.07, 10), [0.12, 0.1, 0.09], T(-0.44, 0.2, 0.55).multiply(RZ)),
    partGeo(THREE, new THREE.CylinderGeometry(0.2, 0.2, 0.07, 10), [0.12, 0.1, 0.09], T(0.44, 0.2, -0.55).multiply(RZ)),
    partGeo(THREE, new THREE.CylinderGeometry(0.2, 0.2, 0.07, 10), [0.12, 0.1, 0.09], T(-0.44, 0.2, -0.55).multiply(RZ)),
  ]);
  im('at11-stalls', stallGeo, mat, stalls, (mesh, i, st) => {
    put(mesh, i, st.x, st.y, st.z, st.yaw);
    addCol(st.x, st.z, 0.58, 0.98, 2.12, st.yaw);
  });

  // low plastic table + plate + 3 stools (stool spots match sitter placement)
  const tableGeo = mergeGeos(THREE, [
    partGeo(THREE, new THREE.BoxGeometry(0.66, 0.05, 0.66), [0.6, 0.15, 0.12], T(0, 0.365, 0)),
    partGeo(THREE, new THREE.CylinderGeometry(0.045, 0.055, 0.34, 8), [0.45, 0.42, 0.38], T(0, 0.17, 0)),
    partGeo(THREE, new THREE.CylinderGeometry(0.09, 0.09, 0.03, 8), [0.88, 0.86, 0.8], T(0.07, 0.4, 0.05)),
    partGeo(THREE, new THREE.BoxGeometry(0.28, 0.05, 0.28), [0.82, 0.7, 0.25], T(0.62, 0.245, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.09, 0.22, 0.09), [0.6, 0.5, 0.2], T(0.62, 0.11, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.28, 0.05, 0.28), [0.82, 0.7, 0.25], T(0, 0.245, 0.62)),
    partGeo(THREE, new THREE.BoxGeometry(0.09, 0.22, 0.09), [0.6, 0.5, 0.2], T(0, 0.11, 0.62)),
    partGeo(THREE, new THREE.BoxGeometry(0.28, 0.05, 0.28), [0.82, 0.7, 0.25], T(0, 0.245, -0.62)),
    partGeo(THREE, new THREE.BoxGeometry(0.09, 0.22, 0.09), [0.6, 0.5, 0.2], T(0, 0.11, -0.62)),
  ]);
  im('at11-tables', tableGeo, mat, tables, (mesh, i, tb) => {
    put(mesh, i, tb.x, tb.y, tb.z, tb.yaw);
    addCol(tb.x, tb.z, 0.4, 0.4, 0.42, tb.yaw);
  });

  // seated customer, facing local +Z (shins forward off the stool)
  const sitterGeo = mergeGeos(THREE, [
    partGeo(THREE, new THREE.BoxGeometry(0.28, 0.36, 0.16), [0.16, 0.2, 0.32], T(0, 0.18, 0.2)),
    partGeo(THREE, new THREE.BoxGeometry(0.32, 0.14, 0.44), [0.16, 0.2, 0.32], T(0, 0.36, 0.02)),
    partGeo(THREE, new THREE.BoxGeometry(0.36, 0.46, 0.22), [0.85, 0.85, 0.82], T(0, 0.66, -0.03)),
    partGeo(THREE, new THREE.BoxGeometry(0.09, 0.34, 0.12), [0.78, 0.78, 0.75], T(-0.22, 0.64, 0.06)),
    partGeo(THREE, new THREE.BoxGeometry(0.09, 0.34, 0.12), [0.78, 0.78, 0.75], T(0.22, 0.64, 0.06)),
    partGeo(THREE, new THREE.SphereGeometry(0.105, 10, 8), [0.8, 0.58, 0.42], T(0, 0.99, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.21, 0.1, 0.2), [0.1, 0.08, 0.07], T(0, 1.07, -0.01)),
  ]);
  im('at11-sitters', sitterGeo, mat, sitters, (mesh, i, sn) => put(mesh, i, sn.x, sn.y, sn.z, sn.yaw));

  // parked motorbike (body vertex-white; instanceColor tints frame + shield)
  const SC = [[0.2, 0.3, 0.62], [0.6, 0.14, 0.12], [0.24, 0.24, 0.27], [0.78, 0.72, 0.18], [0.85, 0.85, 0.85]];
  const scoGeo = mergeGeos(THREE, [
    partGeo(THREE, new THREE.BoxGeometry(0.44, 0.22, 1.3), [1, 1, 1], T(0, 0.42, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.3, 0.06, 0.6), [0.09, 0.09, 0.1], T(0, 0.33, 0.08)),
    partGeo(THREE, new THREE.BoxGeometry(0.28, 0.1, 0.5), [0.08, 0.08, 0.09], T(0, 0.62, -0.3)),
    partGeo(THREE, new THREE.BoxGeometry(0.3, 0.4, 0.1), [1, 1, 1], T(0, 0.64, 0.5)),
    partGeo(THREE, new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), [0.15, 0.15, 0.16], T(0, 0.88, 0.46).multiply(RZ)),
    partGeo(THREE, new THREE.BoxGeometry(0.1, 0.1, 0.06), [0.92, 0.9, 0.72], T(0, 0.82, 0.55)),
    partGeo(THREE, new THREE.CylinderGeometry(0.26, 0.26, 0.07, 10), [0.1, 0.1, 0.1], T(0, 0.26, 0.58).multiply(RZ)),
    partGeo(THREE, new THREE.CylinderGeometry(0.26, 0.26, 0.07, 10), [0.1, 0.1, 0.1], T(0, 0.26, -0.58).multiply(RZ)),
  ]);
  im('at11-scooters', scoGeo, mat, scooters, (mesh, i, sc) => {
    put(mesh, i, sc.x, sc.y, sc.z, sc.yaw);
    const t = SC[sc.tint % SC.length];
    mesh.setColorAt(i, col.setRGB(t[0], t[1], t[2]));
  });

  // paper lanterns (white body tinted; dark caps + tassel stay dark under tint)
  const LT = [[1, 0.3, 0.2], [1, 0.78, 0.3], [1, 0.55, 0.62], [1, 0.92, 0.75]];
  const lanGeo = mergeGeos(THREE, [
    partGeo(THREE, new THREE.SphereGeometry(0.17, 10, 8), [1, 1, 0.94], T(0, 0, 0)),
    partGeo(THREE, new THREE.CylinderGeometry(0.055, 0.055, 0.045, 6), [0.45, 0.3, 0.18], T(0, 0.16, 0)),
    partGeo(THREE, new THREE.CylinderGeometry(0.055, 0.055, 0.045, 6), [0.45, 0.3, 0.18], T(0, -0.16, 0)),
    partGeo(THREE, new THREE.BoxGeometry(0.035, 0.1, 0.035), [0.85, 0.62, 0.2], T(0, -0.24, 0)),
  ]);
  im('at11-lanterns', lanGeo, lmat, lanterns, (mesh, i, ln) => {
    put(mesh, i, ln.x, ln.y, ln.z, 0);
    const t = LT[ln.tint % LT.length];
    mesh.setColorAt(i, col.setRGB(t[0], t[1], t[2]));
  });
}
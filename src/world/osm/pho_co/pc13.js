// pc13.js — PC13 (WAVE 18 Old Quarter): Long Bien end + Phung Hung mural
// arches + Gam Cau. Stone viaduct arches (instanced torus rings + piers) and
// INVENTED Dong Son-style murals painted on street walls / arch spandrels.
// Data: assets/osm/pho_co/PC13.json — regenerate offline with gen_pc13.mjs
// (deterministic mulberry32; positions validated against decoded roads/water/
// landmarks from play-v7 assets/osm/streets.json, so no runtime isWater/road
// queries are needed here).
// Draws = 4: archIM (stone torus rings), boxIM (piers + keystones + walls,
// stone), panelStarIM + panelRoosterIM (murals; one IM per atlas cell since
// UVs are baked per geometry). Budget 6 — contract CONTRACT.md §1.
// Contract: A2 top-level registerPhoCo (TDZ-safe via lazy modStore, pin
// f990958b) + A1 async populate from ctx.load with `if (!g.parent) return;`.
import { registerPhoCo } from './index.js';

// Module-scope caches: materials survive unload/reload on purpose (registry
// disposes IMs + geos only; PC04/PC07 precedent = module-owned materials).
// Atlas cells are allocated ONCE (first populate) and reused — alloc() never
// frees, so re-allocating per reload would leak shared-atlas cells.
const M = { stoneMat: null, panelMat: null, cellStar: null, cellRooster: null };
const LEGH = 2.2; // arch springing height (m) at scale 1 — mirrors JSON arch.legH

// ---- invented mural art (no real people, no trademarks; geometric folk
// motifs inspired by Dong Son bronze-drum ornamentation, drawn in code) ----
function drawStar(g, c) {
  // cell 0: drum-face star + concentric rings + rice-pattern borders
  g.fillStyle = '#c9bea6'; g.fillRect(0, 0, c, c); // aged plaster base
  g.strokeStyle = '#8a7f6a'; g.lineWidth = 3;
  g.strokeRect(7, 7, c - 14, c - 14);
  for (let i = 0; i < 4; i++) { // concentric drum rings
    g.beginPath(); g.arc(c / 2, c / 2, 34 + i * 21, 0, Math.PI * 2);
    g.strokeStyle = i % 2 ? '#a89878' : '#8a7a5c'; g.lineWidth = 2.5; g.stroke();
  }
  g.save(); g.translate(c / 2, c / 2); // 12-ray star
  g.fillStyle = '#b5541c';
  for (let i = 0; i < 12; i++) {
    g.rotate(Math.PI / 6);
    g.beginPath(); g.moveTo(0, -13); g.lineTo(7, -36); g.lineTo(0, -58); g.lineTo(-7, -36);
    g.closePath(); g.fill();
  }
  g.restore();
  g.beginPath(); g.arc(c / 2, c / 2, 13, 0, Math.PI * 2);
  g.fillStyle = '#2e6f63'; g.fill(); // teal sun centre
  g.strokeStyle = '#6d5f45'; g.lineWidth = 3; // zigzag borders (top+bottom)
  for (const y0 of [18, c - 18]) {
    g.beginPath();
    for (let x = 12, k = 0; x <= c - 12; x += 14, k++) g.lineTo(x, y0 + (k % 2 ? 7 : -7) * (y0 < c / 2 ? 1 : -1));
    g.stroke();
  }
}
function drawRooster(g, c) {
  // cell 1: stylised rooster over wave lines (invented silhouette)
  g.fillStyle = '#c4b8a0'; g.fillRect(0, 0, c, c);
  g.strokeStyle = '#8a7f6a'; g.lineWidth = 3; g.strokeRect(7, 7, c - 14, c - 14);
  g.save(); g.translate(c / 2, c / 2 + 16);
  g.fillStyle = '#8c3b22'; // body
  g.beginPath(); g.ellipse(0, 0, 46, 26, -0.15, 0, Math.PI * 2); g.fill();
  g.beginPath(); // neck + head
  g.moveTo(28, -12); g.quadraticCurveTo(44, -44, 34, -62);
  g.lineTo(18, -56); g.quadraticCurveTo(24, -34, 14, -14); g.closePath(); g.fill();
  g.beginPath(); g.arc(28, -62, 11, 0, Math.PI * 2); g.fill(); // head
  g.fillStyle = '#d9a441'; // beak + comb + wattle
  g.beginPath(); g.moveTo(38, -64); g.lineTo(52, -58); g.lineTo(38, -55); g.closePath(); g.fill();
  g.beginPath(); g.arc(24, -74, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2e6f63'; // tail feathers (3 arcs)
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(-38, -6);
    g.quadraticCurveTo(-72 - i * 8, -30 - i * 14, -40 - i * 10, -64 - i * 16);
    g.quadraticCurveTo(-52 - i * 6, -34 - i * 10, -30, -2);
    g.closePath(); g.fill();
  }
  g.restore();
  g.strokeStyle = '#3d6f8e'; g.lineWidth = 4; // water waves (Red River)
  for (let r = 0; r < 3; r++) {
    g.beginPath();
    for (let x = 16; x <= c - 16; x += 8) {
      const y = c - 34 + r * 12 + Math.sin((x / c) * Math.PI * 6 + r) * 4;
      if (x === 16) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = '#b5541c'; // small drum-star roundel, corner motif
  g.save(); g.translate(44, 44);
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4);
    g.beginPath(); g.moveTo(0, -6); g.lineTo(4, -16); g.lineTo(0, -24); g.lineTo(-4, -16);
    g.closePath(); g.fill();
  }
  g.restore();
}
function remapUV(geo, cell) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, cell.u0 + uv.getX(i) * (cell.u1 - cell.u0),
      cell.v0 + uv.getY(i) * (cell.v1 - cell.v0));
  }
  uv.needsUpdate = true;
}

// ---- registration (contract §1) -------------------------------------------
registerPhoCo({
  id: 'PC13',
  area: { x: -450, z: -1120, r: 330 }, // covers Long Bien end + Phung Hung + Gam Cau
  build(ctx) {
    const g = new ctx.THREE.Group();
    g.name = 'phoco-pc13';
    const h = { group: g, cols: [], geos: [], draws: 4 };
    // A1: build() is sync-only; populate when JSON arrives, guarded so a
    // post-unload resolution adds nothing (single-threaded => race-free).
    ctx.load('pho_co/PC13.json')
      .then((D) => { if (!g.parent) return; populate(ctx, D, g, h); })
      .catch((e) => console.warn('PC13: data load failed', e && e.message));
    return h;
  },
});

// ---- populate (async; runs once JSON arrives) -----------------------------
function populate(ctx, D, g, h) {
  const THREE = ctx.THREE;
  if (!M.stoneMat) {
    M.stoneMat = new THREE.MeshStandardMaterial({ color: 0x9b9184, roughness: 0.95, metalness: 0 });
  }
  // Atlas cells: allocate once, reuse on reload (alloc() never frees cells).
  if (!M.cellStar) M.cellStar = ctx.atlas.alloc(drawStar);
  if (!M.cellRooster) M.cellRooster = ctx.atlas.alloc(drawRooster);
  if (!M.cellStar || !M.cellRooster) { console.warn('PC13: atlas full — panels skipped'); return; }
  if (!M.panelMat) {
    M.panelMat = ctx.atlas.material();
    M.panelMat.side = THREE.DoubleSide;
  }
  const gyAt = (x, z) => { const y = ctx.groundY(x, z); return Number.isFinite(y) ? y : 0; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(),
    E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const put = (im, i, x, y, z, rot, sx, sy, sz) => {
    E.set(0, rot, 0); Q.setFromEuler(E); V.set(x, y, z); S.set(sx, sy, sz);
    im.setMatrixAt(i, M4.compose(V, Q, S));
  };

  // 1) archIM — half-torus rings (upper arch in XY, standing after rotY)
  const R = D.arch.R;
  const archGeo = new THREE.TorusGeometry(R, 0.55, 10, 18, Math.PI);
  const archIM = new THREE.InstancedMesh(archGeo, M.stoneMat, D.arches.length);
  D.arches.forEach((a, i) => {
    put(archIM, i, a.x, gyAt(a.x, a.z) + LEGH * a.s, a.z, a.rot, a.s, a.s, a.s);
  });
  h.geos.push(archGeo); g.add(archIM);

  // 2) boxIM — unit box instanced as legs + keystones + walls (shared stone)
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const boxIM = new THREE.InstancedMesh(boxGeo, M.stoneMat, D.arches.length * 3 + D.walls.length);
  let bi = 0;
  for (const a of D.arches) {
    const gy = gyAt(a.x, a.z);
    const ux = Math.cos(a.rot), uz = -Math.sin(a.rot); // rotY maps local +X
    for (const sgn of [1, -1]) { // two piers under the arch springs
      put(boxIM, bi++, a.x + sgn * ux * R * a.s, gy + LEGH * a.s / 2,
        a.z + sgn * uz * R * a.s, a.rot, 0.95 * a.s, LEGH * a.s, 0.95 * a.s);
    }
    put(boxIM, bi++, a.x, gy + LEGH * a.s + R * a.s + 0.15 * a.s, a.z, a.rot,
      0.7 * a.s, 0.9 * a.s, 1.0 * a.s); // keystone at ring crown
  }
  for (const w of D.walls) {
    put(boxIM, bi++, w.x, gyAt(w.x, w.z) + w.h / 2 - 0.05, w.z, w.rot, w.len, w.h, w.t);
  }
  h.geos.push(boxGeo); g.add(boxIM);

  // 3+4) panelIMs — murals, one IM per atlas cell (UVs baked per geometry)
  const C = new THREE.Color();
  for (const [cell, which] of [[M.cellStar, 0], [M.cellRooster, 1]]) {
    const ps = D.panels.filter((p) => p.cell === which);
    if (!ps.length) continue;
    const plGeo = new THREE.PlaneGeometry(1, 1);
    remapUV(plGeo, cell);
    const im = new THREE.InstancedMesh(plGeo, M.panelMat, ps.length);
    ps.forEach((p, i) => {
      // plane local +X = width (along wall), normal ⊥ wall; DoubleSide covers facing
      put(im, i, p.x, gyAt(p.x, p.z) + p.y, p.z, p.rot, p.w, p.h, 1);
      im.setColorAt(i, C.setRGB(p.tint[0], p.tint[1], p.tint[2]));
    });
    im.instanceColor.needsUpdate = true;
    h.geos.push(plGeo); g.add(im);
  }

  // colliders: registry removes exactly h.cols on unload (contract A1)
  for (const c of D.cols) h.cols.push(ctx.colliders.add([c[0], 0, c[1]], [c[2], 2.4, c[3]]));
}
// AT02 (WAVE 25 food lane): Phở Cuốn Hương Mai — Phố Ngũ Xã, Trúc Bạch.
// SITE (2 sources, in-repo OSM data):
//  S1: tile t_-3_-4 POI "Phở Cuốn Hương Mai" (-1163.1,-1908.0) + duplicate (-1168.2,-1906.7)
//  S2: graph.json edge A(-1142.7,-1919.5)->B(-1266.9,-1880.2) w=5.5 passes 4.81 m from the POI
// All tile buildings here are AU08 water-dropped (lake ring covers the district), so the shop
// is SELF-BUILT: 4-storey tube-house shopfront, front wall 5.0 m from the graph centreline
// (the old slab line 4.4-5.4 m), enterable ground floor (1.4 m door gap), sign board over the
// door (street profile signStyle 'board-over-door'), awning, bulbs, 2 tables + plastic stools,
// 2 seated NPCs, 2 parked motorbikes. 6 draw calls total. Decor only: no mission/save/NPC state.
// Deviations (done.txt): no internet -> fame/open-status unverifiable, not claimed; no public
// photos -> sign text-only (OSM-verified name), no logo/slogan/prices.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---- site frame: local +x = S (east along street), +z = N (parcel side, toward POI) ----
const SX = 0.9536, SZ = -0.3018;          // S = -graphDir (graph runs west)
const NX = 0.3018, NZ = 0.9536;           // N = toward POI side (verified: dot(POI-A, N) = +4.81)
const YAW = Math.atan2(NX, NZ);           // rotateY maps local +x->S, +z->N  (right-handed pair)
const C = [-1163.05, -1907.81];           // facade-centre: graph projection + 5.0 m along N
const W2 = 2.1, D = 8.0, H = 11.75;       // half frontage, depth, wall height (4 floors)
const DOOR = 0.7, DOOR_H = 2.4;           // half door gap, door height
const GND = 3.2;                          // ground-floor height

export function initAt02({ THREE, colliders, isWater, groundY }) {
  const root = new THREE.Group();
  root.name = 'at02_pho_cuon_huong_mai';

  // ground height, NaN/water-safe (lake sheet must not sink the shop)
  let gy = 0;
  try { const r = groundY ? groundY(C[0], C[1]) : 0; if (Number.isFinite(r)) gy = Math.min(Math.max(r, 0), 0.5); } catch (e) { gy = 0; }

  // world point from local (u along S, v along N)
  const wx = (u, v) => C[0] + SX * u + NX * v;
  const wz = (u, v) => C[1] + SZ * u + NZ * v;

  // ---- geometry helpers (ph16_props pattern) ----
  const B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  function t(g, hex) {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  }
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  // box in local frame: (u0..u1, v0..v1, y0..y1) -> world, rotated by street yaw
  const L = (u0, u1, v0, v1, y0, y1) => {
    const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, v1 - v0);
    g.rotateY(YAW);
    g.translate(wx((u0 + u1) / 2, (v0 + v1) / 2), (y0 + y1) / 2 + gy, wz((u0 + u1) / 2, (v0 + v1) / 2));
    return g;
  };
  const mesh = (geo, mat, name) => {
    const mm = new THREE.Mesh(geo, mat);
    mm.name = name; mm.castShadow = false; mm.receiveShadow = false; mm.frustumCulled = true;
    root.add(mm); return mm;
  };
  const matVC = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02 });

  // ---- 1. structure (1 draw): walls, parapet, bands, windows, ceiling, counter, awning ----
  const P = 0xc2a06a, P2 = 0xb8955f;
  const parts = [];
  // front wall: piers + header (door gap u [-DOOR, DOOR] open, visual only above DOOR_H)
  parts.push(t(L(-W2, -DOOR, 0, 0.24, 0, GND), P));
  parts.push(t(L(DOOR, W2, 0, 0.24, 0, GND), P));
  parts.push(t(L(-DOOR, DOOR, 0, 0.24, DOOR_H, GND), P2));
  // door frame trim
  parts.push(t(L(-DOOR - 0.08, -DOOR, -0.04, 0.28, 0, DOOR_H + 0.08), 0x4a3524));
  parts.push(t(L(DOOR, DOOR + 0.08, -0.04, 0.28, 0, DOOR_H + 0.08), 0x4a3524));
  parts.push(t(L(-DOOR - 0.08, DOOR + 0.08, -0.04, 0.28, DOOR_H, DOOR_H + 0.08), 0x4a3524));
  // side + back walls
  parts.push(t(L(-W2, -W2 + 0.24, 0.24, D, 0, H), P));
  parts.push(t(L(W2 - 0.24, W2, 0.24, D, 0, H), P));
  parts.push(t(L(-W2, W2, D - 0.24, D, 0, H), P));
  // interior floor + ceiling slab (visible through the door)
  parts.push(t(L(-W2 + 0.24, W2 - 0.24, 0.24, D - 0.24, 0, 0.06), 0x9a938a));
  parts.push(t(L(-W2 + 0.24, W2 - 0.24, 0.24, D - 0.24, GND - 0.25, GND - 0.05), 0x7d766c));
  // parapet cap + string courses between floors
  parts.push(t(L(-W2 - 0.15, W2 + 0.15, -0.15, D + 0.15, H, H + 0.55), 0x6e675e));
  for (const yb of [GND, 6.05, 8.9]) parts.push(t(L(-W2 - 0.1, W2 + 0.1, -0.1, D + 0.1, yb, yb + 0.22), 0xe8e0d0));
  // front windows (2 per upper floor) + sills; floor-1 row clears the sign band (3.5-4.5)
  for (const yc of [5.2, 7.5, 10.35]) for (const uc of [-1.0, 1.0]) {
    parts.push(t(L(uc - 0.5, uc + 0.5, -0.06, 0.06, yc - 0.65, yc + 0.65), 0x26313d));
    parts.push(t(L(uc - 0.58, uc + 0.58, -0.1, 0.08, yc - 0.73, yc - 0.65), 0xd8d0c0));
  }
  // side windows (1 per floor per side)
  for (const yc of [5.2, 7.5, 10.35]) for (const vc of [2.5, 5.5]) for (const s of [-1, 1]) {
    parts.push(t(L(s * W2 - 0.06, s * W2 + 0.06, vc - 0.5, vc + 0.5, yc - 0.65, yc + 0.65), 0x26313d));
  }
  // awning over the door + valance
  parts.push(t(L(-1.5, 1.5, -1.35, 0.02, 2.42, 2.5), 0x8f3b2e));
  parts.push(t(L(-1.5, 1.5, -1.35, -1.27, 2.28, 2.5), 0x7d3327));
  // interior counter along the back wall
  parts.push(t(L(-1.6, 0.6, 6.6, 7.3, 0.06, 1.0), 0x6e4a2f));
  mesh(m(parts), matVC, 'at02_structure');

  // ---- 2. sign board (1 draw): canvas texture, OSM-verified name only ----
  const cv = document.createElement('canvas');
  cv.width = 640; cv.height = 164;
  const g2 = cv.getContext('2d');
  g2.fillStyle = '#b3271e'; g2.fillRect(0, 0, 640, 164);
  g2.strokeStyle = '#ffd23f'; g2.lineWidth = 6; g2.strokeRect(9, 9, 622, 146);
  g2.textAlign = 'center'; g2.textBaseline = 'middle';
  const fit = (s, y, w0, hex) => {
    let fs = w0;
    g2.font = `bold ${fs}px "DejaVu Sans", sans-serif`;
    while (g2.measureText(s).width > 596 && fs > 24) { fs -= 2; g2.font = `bold ${fs}px "DejaVu Sans", sans-serif`; }
    g2.fillStyle = hex; g2.fillText(s, 320, y);
  };
  fit('PHỞ CUỐN HƯƠNG MAI', 62, 60, '#ffd23f');
  fit('PHỐ NGŨ XÃ · TRÚC BẠCH', 126, 32, '#ffe9b0');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const signGeo = new THREE.PlaneGeometry(3.9, 1.0);
  signGeo.rotateY(YAW + Math.PI);          // face the street (-N side)
  signGeo.translate(wx(0, -0.08), 3.95 + gy, wz(0, -0.08));
  const signMesh = new THREE.Mesh(signGeo, new THREE.MeshBasicMaterial({ map: tex }));
  signMesh.name = 'at02_sign'; signMesh.castShadow = false; signMesh.receiveShadow = false;
  root.add(signMesh);

  // ---- 3. bulbs (1 draw): unlit warm spheres under the awning + one inside ----
  const bulbs = [];
  for (const ub of [-1.0, 0, 1.0]) {
    const s = new THREE.SphereGeometry(0.06, 6, 5);
    s.translate(wx(ub, -1.1), 2.32 + gy, wz(ub, -1.1));
    bulbs.push(s);
  }
  const sIn = new THREE.SphereGeometry(0.07, 6, 5);
  sIn.translate(wx(0, 3.5), 2.55 + gy, wz(0, 3.5));
  bulbs.push(sIn);
  mesh(m(bulbs), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), 'at02_bulbs');

  // ---- 4. furniture (1 draw): pavement pad, 2 tables, 6 plastic stools ----
  const fp = [];
  fp.push(t(L(-2.4, 2.4, -2.6, -0.05, 0, 0.07), 0x8d867c)); // pad (top gy+0.07 > water sheet)
  const stool = (uc, vc, hex) => {
    fp.push(t(L(uc - 0.17, uc + 0.17, vc - 0.17, vc + 0.17, 0.07, 0.44), hex));
  };
  for (const tc of [-1.15, 1.15]) { // table: top + pedestal + base
    fp.push(t(L(tc - 0.475, tc + 0.475, -1.925, -0.975, 0.72, 0.77), 0xa8763e));
    fp.push(t(L(tc - 0.06, tc + 0.06, -1.51, -1.39, 0.07, 0.72), 0x555555));
    fp.push(t(L(tc - 0.25, tc + 0.25, -1.7, -1.2, 0.07, 0.11), 0x555555));
  }
  stool(-1.9, -1.45, 0x3d7a4a); stool(-1.15, -2.15, 0xc8b23a);
  stool(1.9, -1.45, 0x3f6fb5); stool(1.15, -2.15, 0x3d7a4a);
  stool(-2.15, -0.7, 0xc8b23a); stool(2.15, -0.7, 0x3f6fb5); // spare pair by the piers (on pad)
  mesh(m(fp), matVC, 'at02_furniture');

  // ---- 5. NPCs (1 draw): 2 seated figures, static decor (no AI, no state) ----
  const np = [];
  const seated = (uc, vc, faceA, shirt) => {
    // built facing local +z, then rotateY(faceA - YAW offset) about its own spot
    const px = wx(uc, vc), pz = wz(uc, vc);
    // local offsets relative to seat centre (facing +z before rotation)
    const box = (w, h, d, x, y, z) => {
      const gg = new THREE.BoxGeometry(w, h, d);
      gg.translate(x, y + gy, z);
      return gg;
    };
    const add = (gg, hex) => { gg.rotateY(faceA); gg.translate(px, 0, pz); np.push(t(gg, hex)); };
    add(box(0.36, 0.18, 0.30, 0, 0.56, 0), 0x3a3f4a);                       // pelvis on stool
    add(box(0.34, 0.12, 0.42, 0, 0.53, 0.33), 0x3a3f4a);                    // thighs forward
    add(box(0.12, 0.40, 0.14, -0.20, 0.30, 0.52), 0x3a3f4a);                // shins
    add(box(0.12, 0.40, 0.14, 0.20, 0.30, 0.52), 0x3a3f4a);
    add(box(0.38, 0.55, 0.22, 0, 0.925, 0), shirt);                         // torso
    add(box(0.10, 0.42, 0.12, -0.24, 0.86, 0.10), shirt);                   // arms
    add(box(0.10, 0.42, 0.12, 0.24, 0.86, 0.10), shirt);
    add(box(0.22, 0.22, 0.22, 0, 1.31, 0), 0xd9a066);                       // head
    add(box(0.24, 0.07, 0.24, 0, 1.455, 0), 0x1e1a17);                      // hair
  };
  seated(-1.9, -1.45, Math.atan2(SX, SZ), 0x4a6fa5);   // faces +S (toward the table)
  seated(1.15, -2.15, YAW, 0xa5544a);                  // faces +N (toward the table)
  mesh(m(np), matVC, 'at02_npcs');

  // ---- 6. motorbikes (1 draw): 2 scooters parked on the road shoulder ----
  const bp = [];
  const scooter = (uc, vc, faceA, hex) => {
    const px = wx(uc, vc), pz = wz(uc, vc);
    const add = (gg, h) => { gg.rotateY(faceA); gg.translate(px, gy, pz); bp.push(t(gg, h)); };
    const wheel = (x) => {
      const c = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 10);
      c.rotateX(Math.PI / 2);          // axle along local z (rolls along x)
      c.translate(x, 0.3, 0);
      c.rotateY(faceA); c.translate(px, gy, pz);
      bp.push(t(c, 0x222222));
    };
    wheel(-0.55); wheel(0.6);
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    add(box(1.15, 0.09, 0.30, 0.02, 0.34, 0), hex);                          // floorboard
    add(box(0.30, 0.42, 0.26, 0.52, 0.62, 0), hex);                          // leg shield
    add(box(0.52, 0.12, 0.30, -0.32, 0.78, 0), 0x333333);                    // seat
    add(box(0.40, 0.26, 0.28, -0.62, 0.55, 0), hex);                         // rear body
    add(box(0.06, 0.40, 0.06, 0.52, 0.85, 0), 0x444444);                     // stem
    const bar = new THREE.CylinderGeometry(0.025, 0.025, 0.52, 6);
    bar.rotateX(Math.PI / 2); bar.translate(0.52, 1.04, 0);
    add(bar, 0x444444);                                                       // crossbar
  };
  scooter(-2.9, -3.1, YAW, 0x2f6db3);
  scooter(2.6, -3.35, YAW + Math.PI, 0xb03a30);
  mesh(m(bp), matVC, 'at02_bikes');

  // ---- colliders: 5 wall rings (rotated rects, AABB broadphase + poly fine).
  // Door gap u [-0.7, 0.7] = 1.4 m open; the header (y 2.4-3.2) is visual-only —
  // collideCircle skips boxes whose y0 is above eye+0.05. Furniture: NO colliders.
  const wallCol = (u0, u1, v0, v1, y0, y1) => {
    const ring = [[wx(u0, v0), wz(u0, v0)], [wx(u1, v0), wz(u1, v0)], [wx(u1, v1), wz(u1, v1)], [wx(u0, v1), wz(u0, v1)]];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const c = colliders.add([x0, gy + y0, z0], [x1, gy + y1, z1], ring);
    if (c) c.tag = 'at02';
  };
  wallCol(-W2, -DOOR, 0, 0.24, 0, GND);      // front pier west of the door
  wallCol(DOOR, W2, 0, 0.24, 0, GND);        // front pier east of the door
  wallCol(-W2, -W2 + 0.24, 0.24, D, 0, H);   // west side wall
  wallCol(W2 - 0.24, W2, 0.24, D, 0, H);     // east side wall
  wallCol(-W2, W2, D - 0.24, D, 0, H);       // back wall

  // ---- proximity intro toast (minimap.js pattern: cooldown + re-arm on leave) ----
  let lastToast = -1e9, toasted = 0;
  let iw = false;
  try { iw = !!(isWater && isWater(C[0], C[1])); } catch (e) { iw = false; }
  // enterability probes (trade.js semantics: a box blocks feet iff maxy > 0.25 && miny < 2.6)
  const nBlocks = (u, v) => {
    try {
      return colliders.query(wx(u, v), wz(u, v), 0.25)
        .filter((b) => b.tag === 'at02' && b.maxy > 0.25 && b.miny < 2.6).length;
    } catch (e) { return -1; }
  };
  window.__at02 = {
    cx: C[0], cz: C[1], gy, yaw: YAW, isWater: iw,
    meshes: root.children.length, toasted: 0,
    gapBlocked: nBlocks(0, 0.12), pierBlocked: nBlocks(-1.4, 0.12), insideBlocked: nBlocks(0, 4),
  };
  function update(x, z, t) {
    const d = Math.hypot(x - C[0], z - C[1]);
    root.visible = d < 600;                    // far away: no cost at all
    if (d < 24 && t - lastToast > 300) {
      lastToast = t; toasted++; window.__at02.toasted = toasted;
      const GH = window.GH;
      if (GH && GH.hud && GH.hud.toast) GH.hud.toast(
        'Phở Cuốn Hương Mai — đặc sản phở cuốn phố Ngũ Xã',
        'Pho Cuon Huong Mai - the rolled-pho specialty of Ngu Xa street', 0xffd166);
    } else if (d > 40) lastToast = -1e9;       // re-arm after leaving
  }
  return { root, update };
}
// pc14.js — PC14 (WAVE 18): Hang Bong + Hang Hom + Hang Non + Hang Da market.
// Lacquerware, nón lá (hat street), pennant/banner rolls, market crates, and
// the Hang Da covered market hall rows along 'Lối đi nội bộ Chợ Hàng Da'
// (82 m interior path, streets.json roads, NO street profile — dead decor JSON
// loi-di-noi-bo-cho-hang-da.json left untouched; we render over existing ground).
// Registry route per CONTRACT.md (PC01 f990958b): self-registers, async data
// populate per Addendum A1, instanced, <=6 draws, solid-ground colliders only.
// Sources: street_profiles refs for the 4 streets (roadWidth 7/5/5/6, sidewalk
// 0.8); web per-street photos unreachable (REF_NOTES §1 network block, sandbox
// curl dead 2026-12-11 — same sourcing note as PC09). Invented shop context
// only — no real people, no real brands.
//   lacquer_set  Hang Bong  sơn mài tray stack + lidded boxes + vase (black /
//                           red / gold, complements HF02 fabric_bolts rows)
//   pennant      Hang Hom   cloth-roll pole with 2-3 trade pennants (banner
//                           trade; hangs above 2 m so pavement stays clear)
//   non_rack     Hang Non   nón lá: conical-hat stack on a bamboo rack pole
//                           (the hat street's namesake goods)
//   market_crate Hang Da    open wood crate + produce mound + scale board
//                           (exterior rows + open-air hall section)
//   hall_bay     interior   ONE wall-attached market bay: 2 side stall frames
//                           (posts inside facades, clear span over the ~3 m
//                           path) + pitched tile roof + ridge beam + hanging
//                           lamp. Instanced N times; NO ground posts => the
//                           corridor stays walkable, so no colliders needed
//                           (lead ruling 2026-12-11: small alley items are
//                           visual-only; colliders on solids target
//                           architecture-scale props — wall-attached frames
//                           add nothing new to the corridor).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerPhoCo } from './index.js';

// lacquer (Hang Bong family — black lacquer, cinnabar red, gold leaf)
const LACBLK = 0x1c1a18, LACRED = 0x8e2323, LACRED2 = 0xa83226, GOLD = 0xc9a227;
// cloth / banner (Hang Hom)
const CLOTH = 0x2f4a8a, CLOTB = 0xc8b23a, CLOTR = 0xb03a2e, CLOTP = 0x7a4a8a;
// nón lá straw + bamboo
const STRAW = 0xc8a95a, STRAW2 = 0xb3924a, BAMBOO = 0x9a8a4a;
// market wood + produce
const WOOD = 0x8a6a3c, WOOD2 = 0x6b4a2f, WOOD3 = 0xa58252;
const GREEN = 0x5a7a3a, ORANGE = 0xc47a2a, REDV = 0xa83a2a;
// hall: terracotta tile roof, dark timber posts, lamp
const TILE = 0x9a4f35, TILE2 = 0x84412c, BEAM = 0x4a3524, LAMP = 0xe8d8a0;

export function buildPc14Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, seg, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
  const S = (r, seg, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so the shared material shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const M = (...gs) => mergeGeometries(gs, false);

  // ---- lacquer_set: tray stack + 2 lidded boxes + small vase (~0.55 m tall)
  const lacquer = M(
    t(B(0.62, 0.05, 0.42, 0, 0.025, 0), LACBLK),            // base tray
    t(B(0.56, 0.05, 0.36, 0.02, 0.10, 0.01), LACRED),       // red tray
    t(B(0.50, 0.05, 0.30, -0.01, 0.175, -0.01), LACBLK),    // black tray
    t(B(0.20, 0.16, 0.20, 0.16, 0.30, 0.04), LACRED2),      // lidded box
    t(B(0.22, 0.02, 0.22, 0.16, 0.39, 0.04), GOLD),         // box lid rim
    t(B(0.16, 0.12, 0.16, -0.14, 0.27, -0.05), LACBLK),     // small box
    t(C(0.045, 0.07, 0.22, 8, -0.14, 0.44, 0.10), LACRED),  // vase body
    t(C(0.03, 0.045, 0.08, 8, -0.14, 0.59, 0.10), GOLD),    // vase neck
  );

  // ---- pennant: pole (2.6 m) + rolled cloth + 3 triangular pennants.
  // Ground kind visually (pole base at y=0); flags above 2 m keep pavement clear.
  const pennant = M(
    t(C(0.035, 0.045, 2.6, 6, 0, 1.3, 0), WOOD2),           // pole
    t(C(0.06, 0.06, 0.7, 6, 0.10, 0.38, 0), CLOTH),         // rolled cloth on base
    t(C(0.075, 0.075, 0.06, 6, 0.10, 0.06, 0), WOOD),       // roll cradle
    // pennants: thin boxes angled off the pole (flat panels ~0.5 x 0.28)
    t(B(0.50, 0.26, 0.02, 0.27, 2.38, 0), CLOTR),
    t(B(0.44, 0.24, 0.02, 0.24, 2.00, 0.02), CLOTH),
    t(B(0.38, 0.22, 0.02, 0.21, 1.66, -0.02), CLOTB),
    t(S(0.05, 6, 0, 2.64, 0), GOLD),                        // finial
  );

  // ---- non_rack: bamboo pole + stacked nón lá cones (hat street)
  const cones = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.30 - i * 0.02, y = 0.55 + i * 0.30;
    cones.push(t(new THREE.ConeGeometry(r, 0.10, 10).translate(-0.16, y, 0), i % 2 ? STRAW2 : STRAW));
    cones.push(t(new THREE.ConeGeometry(r, 0.10, 10).rotateZ(Math.PI).translate(-0.16, y - 0.05, 0), WOOD3));
  }
  const nonRack = M(
    t(C(0.03, 0.04, 1.9, 6, 0, 0.95, 0), BAMBOO),           // rack pole
    t(C(0.10, 0.12, 0.10, 8, 0, 0.05, 0), WOOD2),           // base foot
    t(C(0.02, 0.02, 0.42, 5).rotateZ(Math.PI / 2).translate(-0.16, 1.75, 0), BAMBOO), // hat rail
    ...cones,
    t(C(0.05, 0.05, 0.06, 6, -0.16, 1.90, 0), WOOD),        // top knob
  );

  // ---- market_crate: open wood crate + produce mound + lid leaning (~0.5 m)
  const crate = M(
    t(B(0.52, 0.04, 0.36, 0, 0.02, 0), WOOD2),              // bottom
    t(B(0.52, 0.20, 0.04, 0, 0.14, 0.16), WOOD),            // front wall
    t(B(0.52, 0.20, 0.04, 0, 0.14, -0.16), WOOD),           // back wall
    t(B(0.04, 0.20, 0.36, 0.24, 0.14, 0), WOOD),            // side
    t(B(0.04, 0.20, 0.36, -0.24, 0.14, 0), WOOD),           // side
    t(S(0.16, 7, 0.02, 0.26, 0), GREEN),                    // produce mound
    t(S(0.07, 6, -0.14, 0.24, 0.06), ORANGE),
    t(S(0.06, 6, 0.15, 0.24, -0.05), REDV),
    t(B(0.50, 0.03, 0.34, 0.05, 0.16, 0.30).rotateX(-0.5), WOOD3), // lid leaning
  );

  // ---- hall_bay: ONE wall-attached covered-market bay (instanced along the
  // interior path; ~3 m long, 3.7 m span tucks into the facades on both sides).
  // Ridge x=0 y=3.08, eaves x=±1.85 y=2.68 (slope atan(0.40/1.85)≈0.213 rad);
  // cross ties at y=2.55 (>=2.5 m head clearance); NO ground posts.
  const RZ = 0.213;
  const bay = M(
    t(B(0.14, 0.14, 3.0, 1.72, 2.62, 0), BEAM),             // eave beam in facade R
    t(B(0.14, 0.14, 3.0, -1.72, 2.62, 0), BEAM),            // eave beam in facade L
    t(B(1.92, 0.07, 3.0).rotateZ(-RZ).translate(0.925, 2.88, 0), TILE),   // roof R
    t(B(1.92, 0.07, 3.0).rotateZ(RZ).translate(-0.925, 2.88, 0), TILE2),  // roof L
    t(B(0.16, 0.10, 3.05, 0, 3.13, 0), TILE2),              // ridge cap
    t(B(3.5, 0.09, 0.09, 0, 2.55, 1.1), BEAM),              // cross tie S
    t(B(3.5, 0.09, 0.09, 0, 2.55, -1.1), BEAM),             // cross tie N
    t(B(0.02, 0.32, 0.02, 0, 2.87, 0), BEAM),               // lamp cord
    t(B(0.14, 0.18, 0.14, 0, 2.62, 0), LAMP),               // hanging lamp
  );

  return { lacquer_set: lacquer, pennant, non_rack: nonRack, market_crate: crate, hall_bay: bay };
}

// ---- placement: JSON rows are precomputed OFFLINE (gen_pc14.py) in world
// coords: items=[{kind,x,z,yaw,scale}], bays=[{x,z,yaw}]. Nothing is chosen at
// runtime, so the render is deterministic and verifiable without a boot.
function populate(THREE, group, kinds, mat, data, groundY) {
  const IMs = { lacquer_set: [], pennant: [], non_rack: [], market_crate: [], hall_bay: [] };
  for (const it of data.items || []) if (IMs[it.kind]) IMs[it.kind].push(it);
  for (const b of data.bays || []) IMs.hall_bay.push(b);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), s = new THREE.Vector3();
  for (const kind of Object.keys(IMs)) {
    const rows = IMs[kind];
    if (!rows.length) continue;
    const im = new THREE.InstancedMesh(kinds[kind], mat, rows.length);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], sc = r.scale || 1;
      e.set(0, r.yaw || 0, 0); q.setFromEuler(e);
      const gy = groundY ? groundY(r.x, r.z) : NaN;
      v.set(r.x, (typeof gy === 'number' && isFinite(gy)) ? gy : 0, r.z);
      s.set(sc, sc, sc);
      m4.compose(v, q, s);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
    im.name = 'pc14-' + kind;
    group.add(im);
  }
}

// one PC14 record covers the four streets + the Hang Da interior market path:
// extents x[-938,-350] z[-434,60] -> max corner dist ~384 m from (-644,-187).
registerPhoCo({
  id: 'PC14',
  area: { x: -644, z: -187, r: 420 },
  build(ctx) {
    const { THREE, groundY } = ctx;
    const group = new THREE.Group();
    group.name = 'pc14';
    const kinds = buildPc14Props(THREE);
    const geos = Object.keys(kinds).map((k) => kinds[k]);
    // own material (vertex colours only, NO atlas map — props carry baked
    // colours; atlas cells are reserved for banner print graphics later)
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    ctx.load('pho_co/PC14.json').then((data) => {
      if (!group.parent) return; // A1: unloaded before data arrived
      populate(THREE, group, kinds, mat, data, groundY);
    }).catch(() => { /* data missing: the empty group still satisfies the contract */ });
    return { group, cols: [], draws: 5, geos: [mat, ...geos] };
  },
});
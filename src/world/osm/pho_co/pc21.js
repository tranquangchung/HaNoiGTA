// pc21.js — PC21 (WAVE 18): trees and pavements at real old-quarter streets.
// Big old street trees (sấu / bằng lăng / banyan đa) with brick pit rings and
// roots lifting the paving, uneven kerb lumps, cast-iron drain covers, and red
// plastic bins. Registry route per CONTRACT.md (PC01 f990958b): self-registers,
// async data populate per Addendum A1, instanced, 6 kinds = 6 draws (BUDGET).
// Placement is OFFLINE (gen_pc21.py): rows=[{kind,x,z,y,yaw,scale}] in world
// coords on 29 profile streets; nothing chosen at runtime.
// y tiers are baked per row and match the scenery.js street-tree pit tiers
// (roadWidth>=8 -> 0.152, >=6.6 -> 0.102, else 0.032) so pits/drains sit at
// the same height as the existing visible tree pits.
// Colliders: TREE TRUNKS ONLY (big solids; trunks sit on the kerb strip /
// sidewalk of rw>=6.6 streets, 0.56 m box). Drains, kerb lumps and bins are
// flush/low visual-only per the lead ruling (small-item colliders risk
// blocking narrow passages — PC18/PC24 defect class).
// Sources: street_profiles refs (roadWidth/sidewalk per street); species and
// prop references per web photo blocks (REF_NOTES §1 network block, same
// sourcing note as PC09/PC14 — profile-driven, no invented shop context here).
// NOTE: BASE-BUG-N05FIX2-TILEGEN (GATE_v7) kills street.js per-tile kerb/sidewalk
// geometry in live boots — these overlay items are among the few visible
// pavement details; they render over existing ground ribbons.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerPhoCo } from './index.js';

// bark / foliage
const BARK = 0x5a4632, BARK2 = 0x4a3a2a, BARK3 = 0x6a5540;
const GREEN = 0x4a6a30, GREEN2 = 0x5a7a3a, GREEN3 = 0x3a5a28, GREEN4 = 0x66884a;
const BLOSSOM = 0x9a6ab0;
// brick pit / soil / roots / lifted paving
const BRICK = 0x8a5a42, BRICK2 = 0x7a4a35, SOIL = 0x3a2e22, ROOT = 0x54402c;
const SLAB = 0x8f8d86, SLAB2 = 0x9a978e;
// ironwork / kerb stone / moss
const IRON = 0x3a3d40, IRON2 = 0x55595e, CON = 0x8f8d86, CON2 = 0x7d7b74, MOSS = 0x6f7a5e;
// red plastic bin
const BINR = 0xa83028, BINR2 = 0x8e2323, BIND = 0x3a2220;

export function buildPc21Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, seg, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, seg).translate(x, y, z);
  const S = (r, seg, x = 0, y = 0, z = 0) => new THREE.SphereGeometry(r, seg, Math.max(4, seg >> 1)).translate(x, y, z);
  const t = (gg, hex) => { // bake a flat vertex colour so the shared material shows it
    const c = new THREE.Color(hex), k = gg.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    gg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return gg;
  };
  const M = (...gs) => mergeGeometries(gs, false);

  // shared base: brick pit ring (1.3 m square, 0.14 high) + soil + root slabs
  // lifting two paving tiles. Returns merged geometry pieces for a tree.
  function pitAndRoots() {
    return [
      t(B(1.34, 0.13, 0.13, 0, 0.065, 0.605), BRICK),        // pit wall S
      t(B(1.34, 0.13, 0.13, 0, 0.065, -0.605), BRICK2),      // pit wall N
      t(B(0.13, 0.13, 1.08, 0.605, 0.065, 0), BRICK2),       // pit wall E
      t(B(0.13, 0.13, 1.08, -0.605, 0.065, 0), BRICK),       // pit wall W
      t(B(1.08, 0.05, 1.08, 0, 0.045, 0), SOIL),             // soil inside
      t(B(0.95, 0.09, 0.20).rotateY(0.5).translate(0.62, 0.05, 0.30), ROOT),  // root out
      t(B(0.80, 0.08, 0.18).rotateY(-1.9).translate(-0.45, 0.045, -0.52), ROOT),
      t(B(0.60, 0.06, 0.55).rotateX(0.14).rotateY(0.8).translate(1.05, 0.05, -0.25), SLAB),  // lifted paving
      t(B(0.50, 0.06, 0.45).rotateX(-0.10).rotateY(-0.6).translate(-0.95, 0.04, 0.55), SLAB2),
    ];
  }

  // ---- tree_sau: sấu — broad round crown, straight trunk (~4.6 m total)
  const sau = M(
    ...pitAndRoots(),
    t(C(0.20, 0.30, 2.9, 7, 0, 1.55, 0), BARK),              // trunk (base in pit)
    t(C(0.07, 0.12, 1.1, 5).rotateZ(0.5).translate(0.42, 2.75, 0.10), BARK2), // limb
    t(S(1.85, 8, 0, 4.05, 0), GREEN),                        // main crown
    t(S(1.25, 7, 0.95, 3.55, 0.45), GREEN2),
    t(S(1.15, 7, -0.85, 3.65, -0.55), GREEN3),
    t(S(0.85, 6, 0.15, 4.85, -0.25), GREEN4),
  );

  // ---- tree_lag: bằng lăng — crape myrtle, smaller crown + blossom speckle
  const lag = M(
    ...pitAndRoots(),
    t(C(0.16, 0.24, 2.5, 7, 0, 1.35, 0), BARK3),
    t(C(0.06, 0.10, 0.9, 5).rotateZ(-0.55).translate(-0.34, 2.45, -0.08), BARK2),
    t(S(1.55, 8, 0, 3.45, 0), GREEN2),
    t(S(1.05, 7, 0.80, 3.05, -0.40), GREEN),
    t(S(0.95, 7, -0.70, 3.15, 0.45), GREEN4),
    t(S(0.34, 5, 0.95, 3.95, 0.30), BLOSSOM),                // blossom speckle
    t(S(0.30, 5, -0.85, 3.75, -0.35), BLOSSOM),
    t(S(0.26, 5, 0.10, 4.35, -0.15), BLOSSOM),
  );

  // ---- tree_ban: đa — banyan, massive spread + prop roots to the ground
  const ban = M(
    ...pitAndRoots(),
    t(C(0.30, 0.44, 2.4, 8, 0, 1.30, 0), BARK2),
    t(C(0.09, 0.15, 3.2, 5).rotateZ(0.30).translate(1.30, 1.75, 0.35), BARK),  // prop root
    t(C(0.08, 0.13, 3.0, 5).rotateZ(-0.34).translate(-1.20, 1.70, -0.40), BARK2),
    t(C(0.07, 0.11, 2.8, 5).rotateX(0.30).translate(0.25, 1.70, -1.15), BARK),
    t(S(2.10, 8, 0, 4.30, 0), GREEN3),                       // wide crown
    t(S(1.50, 7, 1.45, 3.85, 0.60), GREEN),
    t(S(1.35, 7, -1.35, 3.95, -0.70), GREEN2),
    t(S(1.20, 7, 0.30, 4.05, 1.35), GREEN3),
    t(S(1.00, 6, -0.45, 5.10, 0.30), GREEN),
  );

  // ---- drain: cast-iron gutter cover, flush (~0.06 m proud)
  const drain = M(
    t(B(0.64, 0.05, 0.64, 0, 0.025, 0), IRON),
    t(B(0.72, 0.04, 0.05, 0, 0.02, 0.335), IRON2),           // frame rims
    t(B(0.72, 0.04, 0.05, 0, 0.02, -0.335), IRON2),
    t(B(0.05, 0.04, 0.62, 0.335, 0.02, 0), IRON2),
    t(B(0.05, 0.04, 0.62, -0.335, 0.02, 0), IRON2),
    t(B(0.52, 0.03, 0.04, 0, 0.05, -0.18), IRON2),           // slot ridges
    t(B(0.52, 0.03, 0.04, 0, 0.05, -0.06), IRON2),
    t(B(0.52, 0.03, 0.04, 0, 0.05, 0.06), IRON2),
    t(B(0.52, 0.03, 0.04, 0, 0.05, 0.18), IRON2),
  );

  // ---- kerb_lump: uneven kerb — displaced + chipped concrete blocks
  const kerb = M(
    t(B(0.95, 0.20, 0.42, 0, 0.09, 0).rotateZ(0.05), CON),   // main block tipped up
    t(B(0.55, 0.15, 0.38, 0.72, 0.07, 0.10).rotateX(-0.08), CON2), // sunken neighbour
    t(B(0.22, 0.09, 0.24, -0.52, 0.045, 0.16), MOSS),        // mossy chip
    t(B(0.16, 0.06, 0.14, 0.40, 0.03, -0.22), CON2),         // small chip
  );

  // ---- bin: red plastic street bin (~0.72 m) + lid + foot ring
  const bin = M(
    t(B(0.44, 0.58, 0.44, 0, 0.33, 0), BINR),                // body
    t(B(0.48, 0.05, 0.48, 0, 0.635, 0), BINR2),              // rim
    t(B(0.50, 0.04, 0.34, 0, 0.685, -0.10).rotateX(-0.30), BINR2), // half-open lid
    t(B(0.40, 0.07, 0.40, 0, 0.035, 0), BIND),               // foot ring
  );

  return { tree_sau: sau, tree_lag: lag, tree_ban: ban, drain, kerb_lump: kerb, bin };
}

const TREE_KINDS = { tree_sau: 1, tree_lag: 1, tree_ban: 1 };

// rows are precomputed offline; y comes from the row (baked scenery.js pit
// tier), NOT groundY, so items sit level with the existing street-tree pits.
function populate(THREE, group, kinds, mat, data, colliders, cols) {
  const IMs = { tree_sau: [], tree_lag: [], tree_ban: [], drain: [], kerb_lump: [], bin: [] };
  for (const it of data.items || []) if (IMs[it.kind]) IMs[it.kind].push(it);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), s = new THREE.Vector3();
  for (const kind of Object.keys(IMs)) {
    const rows = IMs[kind];
    if (!rows.length) continue;
    const im = new THREE.InstancedMesh(kinds[kind], mat, rows.length);
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], sc = r.scale || 1;
      e.set(0, r.yaw || 0, 0); q.setFromEuler(e);
      v.set(r.x, r.y || 0, r.z);
      s.set(sc, sc, sc);
      m4.compose(v, q, s);
      im.setMatrixAt(i, m4);
      // trunk collider (big solid only; flush/low items stay visual-only)
      if (TREE_KINDS[kind] && colliders) {
        const h = 0.28 * sc;
        cols.push(colliders.add(
          [r.x - h, r.y, r.z - h], [r.x + h, r.y + 2.1 * sc, r.z + h]));
      }
    }
    im.instanceMatrix.needsUpdate = true;
    im.name = 'pc21-' + kind;
    group.add(im);
  }
}

// one record covers the whole old-quarter street set (29 streets);
// generator bbox x[-838,233] z[-1308,-1] -> circle (-302,-654) r 875.
registerPhoCo({
  id: 'PC21',
  area: { x: -302, z: -654, r: 875 },
  build(ctx) {
    const { THREE, colliders } = ctx;
    const group = new THREE.Group();
    group.name = 'pc21';
    const kinds = buildPc21Props(THREE);
    const geos = Object.keys(kinds).map((k) => kinds[k]);
    const cols = []; // same array reference the host keeps for unload removal
    // own material (vertex colours only, NO atlas map — props carry baked
    // colours; PC21 adds no banner/print graphics)
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    ctx.load('pho_co/PC21.json').then((data) => {
      if (!group.parent) return; // A1: unloaded before data arrived
      populate(THREE, group, kinds, mat, data, colliders, cols);
    }).catch(() => { /* data missing: the empty group still satisfies the contract */ });
    return { group, cols, draws: 6, geos: [mat, ...geos] };
  },
});
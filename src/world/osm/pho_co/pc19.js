// pc19.js — WAVE 18 PC19: temples & communal houses (đền / đình) of the Old Quarter.
// Builds the MISSING streamed sacred-site content AROUND the existing landmarks_x
// heroes (Đền Bạch Mã + đình Kim Ngân are already detailed heroes — NOT rebuilt here):
//   • the absent Đền Hàng Trống shrine + two house-shrines (miếu) on the painting street
//   • red-lacquer gates (cổng) with gold-boards, at Bach Ma / Kim Ngan / Hang Trong /
//     Cau Dong / den Huong Tuong / Viet Dong (all OSM-marked real temples)
//   • bronze incense burners (lư hương), banyan trees (cây đa), scarlet silk-cotton
//     trees (cây gạo) at those same real forecourts.
// Data: assets/osm/pho_co/PC19.json (22 items, off-road verified vs graph.json widths
// + 61 hero footprints). Vertex-color only => ATLAS-FREE (no shared-texture cell used,
// so no coordination with fp3's 53-cell pool). Base: play-v7 + ZP02 + PC01(f990958b).
// Budget: 5 InstancedMeshes = 5 draws (<=6). Colliders: shrine body (rotated footprint
// ring -> accurate collision via ringNearest), gate posts, incense burner, tree trunks.
// Canopies + gate openings are passable (no collider). Nothing is placed on the roadway.
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const AREA = { x: -182.5, z: -584.3, r: 413.1 }; // circle covering all 22 items
const KINDS = ['shrine', 'gate', 'incense', 'banyan', 'cotton'];
const DRAWS = KINDS.length;                       // 5 (one InstancedMesh per kind)
let MAT19 = null;                                 // shared, created on first build

function geoFor(kind, THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const C = (rt, rb, h, s, x = 0, y = 0, z = 0) => new THREE.CylinderGeometry(rt, rb, h, s).translate(x, y, z);
  const I = (r, x, y, z, sy = 1) => { const g = new THREE.IcosahedronGeometry(r, 0); if (sy !== 1) g.scale(1, sy, 1); return g.translate(x, y, z); };
  const t = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const STONE = 0x9a958a, STONE_DK = 0x847f74, RED = 0x9e2b22, RED_DK = 0x7e1f18,
    TILE = 0x33383a, TILE_DK = 0x2a2e30, GOLD = 0xd9a441, BRONZE = 0x6e5a3a,
    BRONZE_DK = 0x574628, BARK = 0x6b4f2a, BARK_DK = 0x57401f, LEAF = 0x2f6e33,
    LEAF_DK = 0x26592b, CBARK = 0x7a6248, FLOWER = 0xc0392b, FLOWER_DK = 0xa52d22;
  let g;
  if (kind === 'shrine') {
    g = m([
      t(B(5.0, 0.5, 5.8, 0, 0.25, 0), STONE),                 // stone podium
      t(B(4.4, 2.6, 5.2, 0, 1.8, 0), RED),                    // red-lacquer body
      t(C(0.22, 0.24, 2.6, 8, 1.6, 1.8, 2.4), RED_DK),        // front columns
      t(C(0.22, 0.24, 2.6, 8, -1.6, 1.8, 2.4), RED_DK),
      t(B(1.7, 0.55, 0.12, 0, 2.7, 2.62), GOLD),              // gold board over the door
      t(new THREE.ConeGeometry(4.4, 1.8, 4).rotateY(Math.PI / 4).translate(0, 3.95, 0), TILE), // hip roof
      t(C(0.06, 0.2, 0.7, 6, 0, 5.1, 0), GOLD),               // finial
    ]);
  } else if (kind === 'gate') {
    g = m([
      t(B(0.42, 3.4, 0.42, 2.0, 1.7, 0), RED),                // posts
      t(B(0.42, 3.4, 0.42, -2.0, 1.7, 0), RED),
      t(B(4.9, 0.42, 0.5, 0, 3.25, 0), RED_DK),               // lintel
      t(B(5.5, 0.28, 1.15, 0, 3.6, 0), TILE),                 // roof lower tier
      t(B(4.7, 0.24, 0.85, 0, 3.84, 0), TILE_DK),             // roof upper tier
      t(B(1.9, 0.72, 0.14, 0, 2.55, 0), GOLD),                // board gold frame
      t(B(1.6, 0.5, 0.08, 0, 2.55, 0.09), RED),               // board red face
    ]);
  } else if (kind === 'incense') {
    g = m([
      t(C(0.16, 0.26, 0.7, 8, 0, 0.35, 0), STONE_DK),         // pedestal
      t(C(0.40, 0.28, 0.42, 10, 0, 0.92, 0), BRONZE),         // bowl
      t(C(0.44, 0.42, 0.09, 10, 0, 1.12, 0), BRONZE_DK),      // rim
      t(C(0.02, 0.02, 0.50, 4, 0.09, 1.40, 0.03), 0x6a3a2a),  // incense sticks
      t(C(0.02, 0.02, 0.46, 4, -0.08, 1.38, -0.05), 0x6a3a2a),
      t(C(0.02, 0.02, 0.44, 4, 0.00, 1.36, 0.09), 0x6a3a2a),
    ]);
  } else if (kind === 'banyan') {
    g = m([
      t(C(0.30, 0.46, 3.6, 7, 0, 1.8, 0), BARK),              // main trunk
      t(C(0.18, 0.30, 2.8, 6, 0.7, 1.4, 0.4).rotateZ(-0.12), BARK),
      t(C(0.16, 0.28, 2.6, 6, -0.6, 1.3, -0.4).rotateZ(0.14), BARK_DK),
      t(C(0.44, 0.62, 0.42, 8, 0, 0.21, 0), BARK_DK),         // root flare
      t(I(1.5, 0, 3.9, 0, 0.55), LEAF),                       // canopy blobs
      t(I(1.2, 1.3, 3.6, 0.6, 0.55), LEAF_DK),
      t(I(1.1, -1.2, 3.7, -0.7, 0.55), LEAF),
      t(I(0.9, 0.4, 3.5, -1.3, 0.5), LEAF_DK),
    ]);
  } else { // cotton (cây gạo — tall bare trunk, scarlet crown in bloom)
    g = m([
      t(C(0.26, 0.50, 5.2, 7, 0, 2.6, 0), CBARK),             // tall trunk
      t(C(0.10, 0.30, 1.5, 4, 0.4, 0.70, 0.2).rotateZ(-0.18), CBARK),
      t(C(0.10, 0.30, 1.4, 4, -0.35, 0.65, -0.25).rotateZ(0.20), CBARK),
      t(C(0.40, 0.60, 0.4, 8, 0, 0.20, 0), CBARK),            // root flare
      t(I(1.30, 0, 5.3, 0, 0.60), FLOWER),                    // scarlet crown
      t(I(1.05, 1.1, 5.0, 0.5, 0.60), FLOWER_DK),
      t(I(1.00, -1.0, 5.1, -0.6, 0.60), FLOWER),
      t(I(0.80, 0.2, 5.6, -0.9, 0.55), FLOWER_DK),
    ]);
  }
  return g;
}

// Solid ground props get colliders; canopies + gate openings stay passable.
function addCol(ctx, cols, k, it, gy) {
  const s = it.s || 1, x = it.x, z = it.z, yaw = it.yaw || 0;
  const A = (minx, minz, maxx, maxz, h, poly) => {
    const c = ctx.colliders.add([minx, gy, minz], [maxx, gy + h, maxz], poly);
    if (c) cols.push(c);
  };
  if (k === 'shrine') {                       // rotated 4.4 x 5.2 body -> poly ring
    const hw = 2.2 * s, hd = 2.6 * s, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const cor = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs]);
    let mnx = 1e9, mxx = -1e9, mnz = 1e9, mxz = -1e9;
    for (const [cx, cz] of cor) { if (cx < mnx) mnx = cx; if (cx > mxx) mxx = cx; if (cz < mnz) mnz = cz; if (cz > mxz) mxz = cz; }
    A(mnx, mnz, mxx, mxz, 4.2 * s, cor);
  } else if (k === 'gate') {                  // two posts (square in plan -> yaw-invariant AABB)
    const cs = Math.cos(yaw), sn = Math.sin(yaw), off = 2.0 * s, h = 0.34 * s;
    for (const sx of [off, -off]) A(x + sx * cs - h, z - sx * sn - h, x + sx * cs + h, z - sx * sn + h, 3.4 * s, null);
  }
  // CONDITION (1) ruling (lead, WAVE 18): only ARCHITECTURE-SCALE items (shrine, gate) get
  // colliders. Incense burner (lu huong) + trees (banyan/cotton) are VISUAL ONLY / walkable,
  // matching base convention: decor_props_ph10.js banyan is "VISUAL ONLY -- no collider".
}

registerPhoCo({
  id: 'PC19',
  area: AREA,
  build(ctx) {
    const THREE = ctx.THREE;
    if (!MAT19) MAT19 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
    const group = new THREE.Group();
    group.name = 'PC19';
    const geos = [];
    const cols = [];
    ctx.load('pho_co/PC19.json').then((D) => {
      if (!group.parent) return;               // unloaded before data arrived => abort, no leak
      const items = (D && D.items) || [];
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), v = new THREE.Vector3();
      const byKind = {};
      for (const k of KINDS) {
        const list = items.filter((it) => it.k === k);
        if (!list.length) continue;
        const geo = geoFor(k, THREE);
        geos.push(geo);
        const mesh = new THREE.InstancedMesh(geo, MAT19, list.length);
        mesh.frustumCulled = false;
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          const gy = (typeof ctx.groundY === 'function') ? ctx.groundY(it.x, it.z) : (it.y || 0);
          e.set(0, it.yaw || 0, 0); q.setFromEuler(e);
          p.set(it.x, gy + 0.01, it.z);
          v.set(it.s || 1, it.s || 1, it.s || 1);
          m4.compose(p, q, v);
          mesh.setMatrixAt(i, m4);
          addCol(ctx, cols, k, it, gy);
        }
        mesh.instanceMatrix.needsUpdate = true;
        group.add(mesh);
        byKind[k] = list.length;
      }
      const w = (window.__pc19 = window.__pc19 || { built: 0, mods: {} });
      w.mods.PC19 = { items: items.length, byKind, meshes: group.children.length, cols: cols.length, geos: geos.length };
      w.built++;
    }).catch((err) => {
      const w = (window.__pc19 = window.__pc19 || { built: 0, mods: {} });
      w.error = 'PC19: ' + String((err && err.message) || err);
    });
    return { group, cols, geos, draws: DRAWS };
  },
});
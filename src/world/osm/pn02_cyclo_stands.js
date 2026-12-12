// osm/pn02_cyclo_stands.js — PN02 (WAVE 34): parked xe xích lô (cyclo) stands at
// four kerb clusters of the Hoan Kiem lake loop — the way cyclo drivers actually
// wait for fares: tight rows nose-along-the-kerb at junction corners, canopies up,
// no drivers on board (task spec: no real people).
// Stands (real street names, all r <= 400 m of the lake origin, baked OFFLINE):
//   Phố Lê Lai × Phố Đinh Tiên Hoàng (3), Phố Lê Thạch × Phố Đinh Tiên Hoàng (2),
//   Phố Báo Khánh × Phố Lê Thái Tổ (3), Phố Lò Sũ × Phố Đinh Tiên Hoàng (3).
// Placement follows the PL08 precedent exactly: rows along the kerb tangent
// (yaw = atan2(-dz, dx)), spacing 2.35 m (cyclo ~2.1 m long + gap), baked
// jitter +-0.06 m, y = 0.15 street level, strip between the lakeside promenade
// bin line (6.9 m off the shore) and the road edge — verified clear of both.
// Draw calls: +2 total (1 InstancedMesh for ALL 11 cyclo bodies, 1 for the
// canopies — WAVE 34 budget +6). Canopy colours reuse the 25_traffic.js cyclo
// palette (green 0x2f6e4f / blue 0x2f6ea5 / red 0xa8322a) per instance.
// Geometry mirrors parked.js conventions: merged low-poly, length along +x
// (front wheel +x), baked dark tyres/frame/seat, non-indexed position/normal/
// uv/color. NO colliders (decorative kerb dressing, AT07/PL08 precedent).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// [x, z, yaw, canopyColourIdx] — baked by stands.py from streets.json ring facts
const CYCLOS = [
  [105.91, 95.74, -1.7200, 0], // Phố Lê Lai × Phố Đinh Tiên Hoàng
  [105.45, 98.16, -1.7200, 1],
  [105.18, 100.47, -1.7200, 2],
  [93.41, 179.98, -1.7200, 0], // Phố Lê Thạch × Phố Đinh Tiên Hoàng
  [93.18, 182.38, -1.7200, 2],
  [-131.96, -188.37, 1.8100, 1], // Phố Báo Khánh × Phố Lê Thái Tổ
  [-132.44, -190.56, 1.8100, 0],
  [-133.10, -192.82, 1.8100, 1],
  [71.43, -271.94, -1.0900, 2], // Phố Lò Sũ × Phố Đinh Tiên Hoàng
  [72.44, -269.77, -1.0900, 0],
  [73.63, -267.74, -1.0900, 1],
];
const HOOD_COLS = [0x2f6e4f, 0x2f6ea5, 0xa8322a];

let _base = null, _hood = null;

function build(THREE) {
  if (_base) return;
  const parts = [];
  const add = (g, hex) => {
    const n = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(hex), k = n.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(n);
  };
  const TYRE = 0x15161a, RIM = 0x8d9196, METAL = 0x2a2c30, FRAME = 0x1f2226;
  const BODY = 0x23262b, SEAT = 0x1b1a1a, LAMP = 0xf4f1d8;
  // side profile (x,y) extruded across z, centred — parked.js convention
  const slab = (pts, w, hex) => {
    const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
    add(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), hex);
  };
  const tube = (x0, y0, z0, x1, y1, z1, r, hex) => {
    const a = new THREE.Vector3(x0, y0, z0), d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0);
    const g = new THREE.CylinderGeometry(r, r, d.length(), 3, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    const m = a.addScaledVector(d, 0.5);
    add(g.translate(m.x, m.y, m.z), hex);
  };
  const wheel = (x, z) => {
    add(new THREE.TorusGeometry(0.28, 0.055, 4, 9).translate(x, 0.335, z), TYRE);
    add(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 6).rotateX(Math.PI / 2).translate(x, 0.335, z), RIM);
  };
  // --- running gear: one front wheel (driver steers), two rear under the box ---
  wheel(0.85, 0); wheel(-0.62, 0.52); wheel(-0.62, -0.52);
  tube(-0.62, 0.335, -0.55, -0.62, 0.335, 0.55, 0.03, METAL);          // rear axle
  tube(0.80, 0.92, 0, 0.85, 0.335, 0, 0.03, METAL);                    // fork
  tube(0.78, 0.97, -0.30, 0.78, 0.97, 0.30, 0.022, METAL);             // handlebar
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.10, 0.03, 0.03).translate(0.78, 0.97, s * 0.33), SEAT); // grips
  tube(0.80, 0.92, 0, 0.45, 0.30, 0, 0.035, FRAME);                    // down tube to crank
  add(new THREE.BoxGeometry(0.10, 0.10, 0.16).translate(0.45, 0.30, 0), METAL); // crank
  tube(0.45, 0.30, 0.10, 0.45, 0.22, 0.16, 0.018, METAL);              // pedals
  tube(0.45, 0.30, -0.10, 0.45, 0.38, -0.16, 0.018, METAL);
  tube(0.45, 0.30, 0, -0.62, 0.335, 0, 0.03, FRAME);                   // chainstay
  tube(0.30, 0.78, 0, -0.50, 0.42, 0, 0.028, FRAME);                   // seat stay
  slab([[0.16, 0.78], [0.20, 0.86], [0.52, 0.84], [0.56, 0.76]], 0.22, SEAT); // driver saddle
  add(new THREE.IcosahedronGeometry(0.07, 0).translate(0.84, 0.66, 0), LAMP);  // headlamp
  // --- passenger compartment (rear; passenger faces forward, backrest at -x) ---
  slab([[-0.14, 0.30], [-0.14, 0.38], [-0.96, 0.38], [-0.96, 0.30]], 0.90, BODY); // footwell base
  slab([[-0.20, 0.38], [-0.20, 0.56], [-0.90, 0.56], [-0.90, 0.38]], 0.92, BODY); // box body
  slab([[-0.26, 0.56], [-0.29, 0.68], [-0.84, 0.68], [-0.84, 0.56]], 0.82, SEAT); // cushion
  slab([[-0.84, 0.56], [-0.87, 1.04], [-0.97, 1.04], [-0.94, 0.56]], 0.82, BODY); // backrest
  add(new THREE.BoxGeometry(0.05, 0.10, 0.92).translate(-0.955, 0.44, 0), RIM);   // rear trim strip
  for (const s of [-1, 1]) { // canopy props (fold-back hood frame)
    tube(-0.24, 0.60, s * 0.44, -0.30, 1.00, s * 0.30, 0.016, METAL);
    tube(-0.86, 0.60, s * 0.44, -0.80, 1.00, s * 0.30, 0.016, METAL);
  }
  _base = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  // --- canopy: half-cylinder arch over the box, baked WHITE (instance-tinted) ---
  const hp = [];
  const addH = (g) => { const n = g.index ? g.toNonIndexed() : g; hp.push(n); };
  const arch = new THREE.CylinderGeometry(0.46, 0.46, 0.78, 10, 1, true, 0, Math.PI);
  arch.rotateZ(Math.PI / 2); // axis along x, opening downward, spans z +-0.46
  addH(arch.translate(-0.55, 0.70, 0));
  addH(new THREE.BoxGeometry(0.10, 0.05, 0.90).translate(-0.17, 0.72, 0)); // front visor lip
  _hood = mergeGeometries(hp, false);
  for (const g of hp) g.dispose();
}

export function buildPn02CycloStands(THREE) {
  build(THREE);
  const group = new THREE.Group();
  group.name = 'pn02-cyclo-stands';
  const census = { stands: 4, cyclos: CYCLOS.length, verts: 0, tris: 0 };

  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 });
  const cyclos = new THREE.InstancedMesh(_base, bodyMat, CYCLOS.length);
  cyclos.name = 'pn02-cyclos';
  const hoodMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.02 });
  const hoods = new THREE.InstancedMesh(_hood, hoodMat, CYCLOS.length);
  hoods.name = 'pn02-hoods';

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();
  const col = new THREE.Color();
  CYCLOS.forEach((c, i) => {
    pos.set(c[0], 0.15, c[1]);          // y 0.15 = hf04 street level (PL08)
    q.setFromAxisAngle(up, c[2]);       // nose along the kerb tangent
    m4.compose(pos, q, one);
    cyclos.setMatrixAt(i, m4);
    hoods.setMatrixAt(i, m4);
    hoods.setColorAt(i, col.setHex(HOOD_COLS[c[3] % HOOD_COLS.length]));
  });
  cyclos.instanceMatrix.needsUpdate = true;
  hoods.instanceMatrix.needsUpdate = true;
  if (hoods.instanceColor) hoods.instanceColor.needsUpdate = true;
  // instance-aware bounds (lakeside.js:198 pattern) or far stands cull wrongly
  for (const im of [cyclos, hoods]) {
    if (im.computeBoundingSphere) im.computeBoundingSphere();
    else im.frustumCulled = false;
    group.add(im);
  }
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  census.verts = _base.attributes.position.count + _hood.attributes.position.count;
  census.tris = tri(_base) + tri(_hood);
  group.userData.pn02 = census;
  return { group, census };
}
// osm/parked.js — the parked motorbike (Honda Wave/Vision kind) used by the kerb
// dressing in shopfront.js and street.js. One merged low-poly geometry (~250 tris):
// length along +x (front wheel +x), wheels on y = 0, light panels take the instance
// colour; tyres, seat and fork are baked dark. Non-indexed: position, normal, uv, color.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let _geo = null;
export function parkedScooter(THREE) {
  if (_geo) return _geo;
  const parts = [];
  const add = (g, hex) => {
    const n = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(hex), k = n.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(n);
  };
  const TYRE = 0x15161a, RIM = 0x8d9196, BODY = 0xffffff, SEAT = 0x1b1a1a, METAL = 0x4a4d52;
  // a side profile (x,y pairs) extruded across the bike, z centred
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
  for (const x of [-0.6, 0.62]) {
    add(new THREE.TorusGeometry(0.235, 0.055, 4, 9).translate(x, 0.29, 0), TYRE);
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 6).rotateX(Math.PI / 2).translate(x, 0.29, 0), RIM);
  }
  slab([[-0.86, 0.62], [-0.8, 0.8], [-0.1, 0.72], [0.02, 0.5], [-0.12, 0.36], [-0.45, 0.4]], 0.27, BODY);   // rear body
  slab([[-0.8, 0.8], [-0.62, 0.87], [-0.2, 0.84], [-0.06, 0.73], [-0.12, 0.7]], 0.26, SEAT);                 // seat
  slab([[-0.1, 0.3], [-0.1, 0.4], [0.36, 0.4], [0.42, 0.3]], 0.3, BODY);                                     // floor
  slab([[0.3, 0.34], [0.46, 0.96], [0.56, 0.98], [0.5, 0.62], [0.44, 0.32]], 0.36, BODY);                    // leg shield
  slab([[0.36, 0.93], [0.42, 1.06], [0.56, 1.08], [0.6, 0.94]], 0.2, BODY);                                  // headset
  slab([[0.42, 0.5], [0.5, 0.62], [0.78, 0.62], [0.88, 0.48], [0.62, 0.56]], 0.12, BODY);                    // front mudguard
  add(new THREE.IcosahedronGeometry(0.075, 0).translate(0.6, 1.0, 0), 0xf4f1d8);                             // headlight
  add(new THREE.BoxGeometry(0.05, 0.08, 0.14).translate(-0.87, 0.7, 0), 0xb3201c);                           // tail light
  add(new THREE.BoxGeometry(0.02, 0.14, 0.2).translate(-0.93, 0.5, 0), 0xe8e6dc);                            // plate
  tube(0.47, 1.06, -0.32, 0.47, 1.06, 0.32, 0.022, METAL);
  tube(0.5, 0.95, 0, 0.62, 0.29, 0, 0.035, METAL);
  tube(-0.2, 0.28, 0.17, -0.82, 0.36, 0.17, 0.045, METAL);
  for (const s of [-1, 1]) {
    tube(0.46, 1.08, s * 0.2, 0.4, 1.25, s * 0.27, 0.012, METAL);
    add(new THREE.BoxGeometry(0.03, 0.08, 0.12).translate(0.4, 1.28, s * 0.28), METAL);
  }
  _geo = mergeGeometries(parts, false);
  return _geo;
}

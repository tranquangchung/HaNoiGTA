// 33_crowd.js — dense local life for the realism round: animated pedestrians
// (head/torso/arms/legs as separate instanced parts, walk cycle, varied height,
// shirt/pants/skin, nón lá / cap / mask, dress), chatting clusters, people
// sitting on plastic stools and lake benches, slow vendors with shoulder poles,
// people walking their motorbikes, a swarm of motorbikes looping the Old Quarter
// grid, extra parked-bike rows and sidewalk clutter (foam boxes, plant pots,
// A-frame signs, stone benches). buildCrowd(THREE, city, opts).
// No top-level side effects.
import { KIT, LAYOUT, mulberry32, clamp } from '../core/00_const.js';
import { applyImpact, inAir } from '../core/32_vehicles.js';
import { getLib } from './35_chars.js';

const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;
// drive-pose origin height above the bike base line (seat ~0.74 top minus the
// 0.42 origin->seat offset of 35_chars.js); tuned against crowd_test shots
// Seat offsets. 35_chars.js retargets clips to QUATERNION tracks only, so the
// UAL root-position drop that lowers hips into sit/drive is NOT in the clips
// (hips stay ~0.894 above origin in every pose). These constants compensate for
// that: origin = seatTop - SEAT_DROP puts the hips ~6cm on the seat top.
// If the lib ever restores root motion (or applies SIT_DROP/DRIVE_DROP itself),
// drop both back to SIT_DROP 0.48 / DRIVE_DROP 0.42.
const RIDER_Y = -0.07;          // swarm seat top 0.74 - 0.81 (drive compensation)
const SEAT_DROP = 0.83;         // seat-top -> sitting origin (hips land on seat)

// muted, natural fabric palette (no neon)
const SHIRT = [0x767c85, 0x5a6a7c, 0x8f7f62, 0x665646, 0x7a8776, 0x9a8f7c,
  0x4a5665, 0x745844, 0x424d3f, 0xa89f8a, 0x363c44, 0x68745a, 0xbdb8aa,
  0x8499a6, 0x5a4e43, 0x77584a];
const PANTS = [0x3a4048, 0x4a5568, 0x5a5348, 0x2e3238, 0x6e6a5e, 0x8a8578,
  0x414a54, 0x57503f];
const SKIN = [0xe0b494, 0xc99a76, 0xb58564, 0x9a7355, 0x8d6748];
const DRESS = [0x667383, 0x7d6a58, 0x596a5e, 0x8d8086, 0x6b5f54, 0x4b5c6e,
  0x7a7166, 0x5f6b58];
const HELM = [0xd8d4c8, 0x22262c, 0xc23b3b, 0x2f6ea5, 0xe0a52c, 0x3f9b57,
  0x8a8f96, 0xb5651d, 0x4a5568, 0xe8e2d0];
// classic street scooter colours — saturated enough to read as motorbikes at
// 5-15 m (the old grey/brown palette made parked rows look like benches)
const SCOOT = [0xb03a2e, 0x2e6da4, 0xd9d9d2, 0x2f855a, 0x1c1e22, 0xc0c4c8,
  0x8d3b72, 0x394049, 0xd97b2f, 0x4a5a68];
// VIEC rain/night palettes: umbrella canopies, vendor tarps (bạt), and the
// classic blue "áo mưa cánh dơi" poncho riders wear while it rains
const UMB_COL = [0xd94f3d, 0x2f6fb2, 0xe8c33a, 0x3f9a55, 0x7a4fb5, 0x2b2f36, 0xe07a9a];
const TARP_COL = [0x2e6f8e, 0x3a7d44, 0xb5533c, 0x5a67a8];
const PONCHO = 0x3f74c9, PONCHO_P = 0x2f5fa8;

const OQX = (i) => 320 + 62 * i;
const OQZ = (j) => -60 - 62 * j;

export function buildCrowd(THREE, city, opts = {}) {
  const _t0 = performance.now();          // build-time budget check (debug.buildMs)
  let CLEAN = 0;                          // ms spent by the sidewalk-clearing pass
  const rng = mulberry32(opts.seed ?? 20261209);
  const group = new THREE.Group();
  group.name = 'crowd';
  // round 4: real CC0 characters through 35_chars.js when the lib is loaded
  // (CharRenderer: skinned clones near, baked impostors far). The box-dummy
  // instanced path below remains as fallback while getLib() is null.
  const lib = opts.lib || getLib();
  const CH = !!lib;
  // debug hook for bake/LOD probes (same surface as GH/__demoStep)
  if (typeof window !== 'undefined' && lib) window.__crowdLib = lib;

  // ---- scratch (never allocated per frame) ----
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(),
    _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3(),
    _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(),
    _white = new THREE.Color(0xffffff),
    // VIEC r3: balloon-sway scratch (never allocated per frame)
    _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _v2 = new THREE.Vector3();
  // full put: world pos, euler X-tilt + Y-heading, uniform scale
  function put(mesh, slot, x, y, z, tiltX, head, sc) {
    _e.set(tiltX, head, 0); _q.setFromEuler(_e); _v.set(x, y, z);
    _s.set(sc, sc, sc);
    _m.compose(_v, _q, _s);
    mesh.setMatrixAt(slot, _m);
  }
  function setInst(mesh, i, x, y, z, h) { put(mesh, i, x, y, z, 0, h, 1); }
  // merge geos (position/normal/uv, + color when ANY part carries one) into
  // one non-indexed geometry — VIEC r3: the cart/balloon paints live in vertex
  // colours, parts without a color attribute default to white
  function mergeGeos(list) {
    const parts = []; let n = 0;
    for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; parts.push(g); n += g.attributes.position.count; }
    const hasC = parts.some((g) => g.attributes.color);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    const col = hasC ? new Float32Array(n * 3).fill(1) : null;
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, o * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      if (col && g.attributes.color) col.set(g.attributes.color.array, o * 3);
      o += c;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return out;
  }
  // VIEC r3 helpers: flat vertex paint + pink/white striped cone (ice cart)
  const paint = (g, hx) => {
    const c = new THREE.Color(hx), n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const stripeCone = (r, h, seg) => {   // alternating pink/white gores, flat shaded
    const g = new THREE.ConeGeometry(r, h, seg, 1, false).toNonIndexed();
    const p = g.attributes.position, a = new Float32Array(p.count * 3);
    const pk = new THREE.Color(0xe85d8a), wh = new THREE.Color(0xf7f3ea);
    for (let f = 0; f < p.count; f += 3) {
      const cx = (p.getX(f) + p.getX(f + 1) + p.getX(f + 2)) / 3;
      const cz = (p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2)) / 3;
      const c = (Math.floor((Math.atan2(cz, cx) + Math.PI) / (Math.PI * 2) * seg) & 1) ? pk : wh;
      for (let v = 0; v < 3; v++) { a[(f + v) * 3] = c.r; a[(f + v) * 3 + 1] = c.g; a[(f + v) * 3 + 2] = c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const lam = (c) => new THREE.MeshStandardMaterial({
    color: c, emissive: c, emissiveIntensity: 0.05, roughness: 0.62, metalness: 0.03,
  });
  function inst(geo, mat, count, colors) {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    if (colors) {
      for (let i = 0; i < count; i++) m.setColorAt(i, colors[i] || _white);
      m.instanceColor.needsUpdate = true;
    }
    return m;
  }
  const colArr = (n, fn) => { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = new THREE.Color(fn()); return a; };
  const pick = (arr) => arr[(rng() * arr.length) | 0];
  // VIEC: secondary random stream for the rain/night additions — the rng()
  // draw order of every pre-existing entity stays byte-identical
  const R2 = mulberry32(((opts.seed ?? 20261209) ^ 0x9E3779B9) >>> 0);
  const pick2 = (arr) => arr[(R2() * arr.length) | 0];
  const dens = opts.lowfx ? 0.55 : 1;   // low graphics: fewer added peds

  // ---- geometry (nominal height 1.7 m, origin at feet, +z forward) ----
  // limbs pivot at their top (hip / shoulder) so the swing rotates about the joint
  const torsoGeo = new THREE.BoxGeometry(0.34, 0.56, 0.22); torsoGeo.translate(0, 1.06, 0);
  const headGeo = new THREE.SphereGeometry(0.115, 8, 6); headGeo.translate(0, 1.48, 0);
  const legGeo = new THREE.BoxGeometry(0.15, 0.80, 0.17); legGeo.translate(0, -0.40, 0);
  const armGeo = new THREE.BoxGeometry(0.10, 0.58, 0.12); armGeo.translate(0, -0.29, 0);
  const dressGeo = new THREE.CylinderGeometry(0.19, 0.34, 0.60, 10); dressGeo.translate(0, 0.75, 0);
  const hatConeGeo = new THREE.ConeGeometry(0.26, 0.15, 12); hatConeGeo.translate(0, 1.60, 0);
  const capGeo = mergeGeos([
    new THREE.CylinderGeometry(0.125, 0.13, 0.10, 10).translate(0, 1.60, 0),
    new THREE.BoxGeometry(0.16, 0.025, 0.10).translate(0, 1.565, 0.11),
  ]);
  const maskGeo = new THREE.BoxGeometry(0.13, 0.09, 0.04); maskGeo.translate(0, 1.44, 0.10);
  const vendPoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6);
  vendPoleGeo.rotateX(Math.PI / 2); vendPoleGeo.translate(0, 1.38, 0);
  const vendBasketGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.24, 10);
  // hanging stem merged into the basket: the tub used to float 0.5 m under the
  // pole end with nothing visible joining them; the stem reads as the rope
  const vendStemGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.52, 5);
  vendStemGeo.translate(0, 0.38, 0);   // spans basket rim (0.12) up to pole (0.64)
  const vendHangGeo = mergeGeos([vendBasketGeo, vendStemGeo]);
  // motorbike silhouette (used by swarm, parked rows and bike-pushers)
  // [geometry, colour] parts -> one mesh with vertex colours
  function painted(P) {
    const g = mergeGeos(P.map((q) => q[0])), col = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color();
    let o = 0;
    for (const [q, hex] of P) {
      c.setHex(hex);
      const n = q.index ? q.index.count : q.attributes.position.count;
      for (let k = 0; k < n; k++, o += 3) { col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }
  // white panels take the instance colour; seat, bars, floor and lamps keep their own
  const bikeBodyGeo = (() => {
    const P = [], BODY = 0xffffff, DARK = 0x1c1c1e, STEEL = 0x8d9196;
    const b = (w, h, d, c, x, y, z, rx = 0) => P.push([new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c]);
    b(0.34, 0.26, 0.66, BODY, 0, 0.55, -0.30);            // rear cowl
    b(0.26, 0.12, 0.26, BODY, 0, 0.66, -0.62, 0.25);      // tail
    b(0.26, 0.07, 0.44, 0x303236, 0, 0.36, 0.12);         // floorboard
    b(0.38, 0.56, 0.08, BODY, 0, 0.64, 0.38, -0.2);       // leg shield
    b(0.12, 0.34, 0.12, BODY, 0, 0.88, 0.42, -0.2);       // steering column
    b(0.26, 0.15, 0.17, BODY, 0, 1.00, 0.47, -0.1);       // headlight cowl
    b(0.15, 0.08, 0.03, 0xf4f0dc, 0, 1.00, 0.56);         // headlight
    b(0.17, 0.08, 0.34, BODY, 0, 0.58, 0.54, 0.25);       // front fender
    b(0.05, 0.40, 0.05, DARK, 0, 0.44, 0.50, -0.2);       // fork
    b(0.62, 0.04, 0.04, DARK, 0, 1.06, 0.42);             // handlebar
    b(0.03, 0.14, 0.03, DARK, -0.24, 1.14, 0.41); b(0.03, 0.14, 0.03, DARK, 0.24, 1.14, 0.41);
    b(0.10, 0.06, 0.02, DARK, -0.26, 1.22, 0.41); b(0.10, 0.06, 0.02, DARK, 0.26, 1.22, 0.41);   // mirrors
    b(0.30, 0.09, 0.62, 0x26201d, 0, 0.71, -0.26);        // seat
    b(0.18, 0.06, 0.03, 0xb01818, 0, 0.66, -0.76);        // tail light
    b(0.09, 0.09, 0.46, STEEL, 0.19, 0.30, -0.46, 0.1);   // exhaust
    return painted(P);
  })();
  const bikeWheelGeo = mergeGeos([
    new THREE.CylinderGeometry(0.28, 0.28, 0.09, 10).rotateZ(Math.PI / 2).translate(0, 0.28, 0.52),
    new THREE.CylinderGeometry(0.28, 0.28, 0.09, 10).rotateZ(Math.PI / 2).translate(0, 0.28, -0.52),
  ]);
  // single wheel centred on its axle (parked/swarm keep the merged pair); the
  // two light valve weights make the spin readable on the walked bikes
  const bikeWheel1Geo = painted([
    [new THREE.CylinderGeometry(0.28, 0.28, 0.09, 10).rotateZ(Math.PI / 2), 0x24262a],
    [new THREE.BoxGeometry(0.10, 0.09, 0.055).translate(0, 0.245, 0), 0x9aa0a6],
    [new THREE.BoxGeometry(0.10, 0.09, 0.055).translate(0, -0.245, 0), 0x9aa0a6],
  ]);
  const riderTorsoGeo = new THREE.CapsuleGeometry(0.14, 0.34, 3, 8);
  riderTorsoGeo.rotateX(0.22); riderTorsoGeo.translate(0, 1.00, 0.02);
  const riderHeadGeo = new THREE.SphereGeometry(0.105, 8, 6); riderHeadGeo.translate(0, 1.42, 0.05);
  const helmGeo = new THREE.SphereGeometry(0.135, 8, 6); helmGeo.translate(0, 1.45, 0.05);
  // seated figure (static): thighs forward, shins down
  const sitTorsoGeo = new THREE.BoxGeometry(0.32, 0.50, 0.20); sitTorsoGeo.translate(0, 0.72, 0.02);
  const sitHeadGeo = new THREE.SphereGeometry(0.11, 8, 6); sitHeadGeo.translate(0, 1.10, 0.02);
  const sitLegsGeo = mergeGeos([
    new THREE.BoxGeometry(0.34, 0.13, 0.44).translate(0, 0.44, 0.16),
    new THREE.BoxGeometry(0.14, 0.40, 0.14).translate(-0.09, 0.20, 0.32),
    new THREE.BoxGeometry(0.14, 0.40, 0.14).translate(0.09, 0.20, 0.32),
  ]);
  const sitHatGeo = new THREE.ConeGeometry(0.24, 0.14, 12); sitHatGeo.translate(0, 1.20, 0.02);
  // clutter
  const foamGeo = painted([   // styrofoam fish box: tub, lid, brown packing tape
    [new THREE.BoxGeometry(0.42, 0.23, 0.60).translate(0, 0.115, 0), 0xffffff],
    [new THREE.BoxGeometry(0.46, 0.06, 0.64).translate(0, 0.27, 0), 0xd4dadb],
    [new THREE.BoxGeometry(0.47, 0.305, 0.06).translate(0, 0.153, 0.12), 0xa9793f],
    [new THREE.BoxGeometry(0.445, 0.02, 0.625).translate(0, 0.232, 0), 0x6f7a7d],
  ]);
  const potGeo = new THREE.CylinderGeometry(0.16, 0.20, 0.26, 8); potGeo.translate(0, 0.13, 0);
  const plantGeo = mergeGeos([
    new THREE.SphereGeometry(0.17, 6, 5).translate(0, 0.40, 0),
    new THREE.SphereGeometry(0.13, 6, 5).translate(-0.12, 0.32, 0.08),
    new THREE.SphereGeometry(0.12, 6, 5).translate(0.11, 0.34, -0.07),
  ]);
  const signGeo = mergeGeos([
    new THREE.BoxGeometry(0.50, 0.72, 0.04).rotateX(0.20).translate(0, 0.36, 0.07),
    new THREE.BoxGeometry(0.50, 0.72, 0.04).rotateX(-0.20).translate(0, 0.36, -0.07),
  ]);
  const benchGeo = mergeGeos([
    new THREE.BoxGeometry(1.50, 0.09, 0.42).translate(0, 0.45, 0),
    new THREE.BoxGeometry(1.50, 0.30, 0.07).translate(0, 0.66, -0.19),
    new THREE.BoxGeometry(0.09, 0.45, 0.36).translate(-0.62, 0.22, 0),
    new THREE.BoxGeometry(0.09, 0.45, 0.36).translate(0.62, 0.22, 0),
  ]);

  // ---- instance meshes ----
  const HOT = { x0: OQX(2), x1: OQX(6), z0: OQZ(5), z1: OQZ(2) };   // 444..754, -370..-184
  const pois = (city && city.pois) || {};
  const stoolSpots = (pois.stoolSpots && pois.stoolSpots.length) ? pois.stoolSpots : null;

  const W = {
    torso: null, head: null, legs: null, arms: null, dress: null,
    hat: null, cap: null, mask: null, pole: null, basket: null,
    pwb: null, pww: null,
  };
  const N = { walk: 0, sit: 0, swarm: 0, parked: 0 };
  const cr = CH ? lib.renderer(group) : null;

  // walker record builder — kinds: walk | stand | jog | vend | push
  const walkers = [];
  const hatSlots = [], capSlots = [], maskSlots = [], dressSlots = [];
  // rnd: optional alternate stream (VIEC additions pass R2 so the main rng()
  // order is untouched); w.h2 forces a height (kids / elders), w.dress may be
  // pre-set by the caller (the draw still happens, only the choice changes)
  function addWalker(w, rnd) {
    w.i = walkers.length;
    const R = rnd || rng;
    const pk = (arr) => arr[(R() * arr.length) | 0];
    w.rnd = rnd || null;
    const r = R();
    w.shirt = pk(SHIRT); w.pants = pk(PANTS); w.skin = pk(SKIN);
    w.h = w.h2 || (r < 0.12 ? 1.12 + R() * 0.24          // children
      : r > 0.90 ? 1.50 + R() * 0.16 : 1.58 + R() * 0.22);   // elders / adults
    // NB: scale lives in w.sc — w.s is the walker's position along its segment
    // (overwriting it here once clamped every walker to a segment endpoint)
    w.sc = w.h / 1.7;                               // uniform scale
    const hr = R();
    w.hat = w.kind === 'stand' ? (hr < 0.3 ? 1 : hr < 0.45 ? 2 : 0)
      : hr < 0.38 ? 1 : hr < 0.60 ? 2 : 0;
    w.mask = R() < 0.22 ? 1 : 0;
    const dr = R();
    w.dress = w.dress === undefined ? dr < 0.30 ? 1 : 0 : w.dress ? 1 : 0;
    w.ph = R() * TAU;
    w.freq = 6.5 * (0.85 + R() * 0.3);
    // gate-1 knock-down state (0 = upright; downT counts the lie, riseT the get-up)
    w.downT = 0; w.riseT = -1; w.fall = 0; w.ox = 0; w.oz = 0; w.kvx = 0; w.kvz = 0;
    // npc-reactions state (see "NPC reactions" below): rs = 0 none | 1 dodge |
    // 2 flinch (horn) | 3 flee (fight) | 4 watch (police chase); rt = time in
    // state; rk = speed factor along the route; lo/lf = lateral / forward
    // offset from the route (eased toward lt/lft); tilted = rig tipped (fall)
    w.rs = 0; w.rt = 0; w.rdur = 0; w.rk = 1; w.lo = 0; w.lt = 0; w.lf = 0; w.lft = 0;
    w.tilted = false;
    walkers.push(w);
    if (w.hat === 1) hatSlots.push(w.i);
    else if (w.hat === 2) capSlots.push(w.i);
    if (w.mask) maskSlots.push(w.i);
    if (w.dress) dressSlots.push(w.i);
    return w;
  }
  // sidewalk segment walker: axis 'z' walks east-west at fixed z, 'x' north-south
  // each call records a route descriptor so the one-time sidewalk-clearing pass
  // (see "sidewalk clearing" below) can shift/split the whole route together
  const ROUTES = [];
  function segWalker(axis, fixed, from, to, kind, n, band, rnd) {
    const R = rnd || rng;
    const rt = { axis, fixed, from, to, kind: kind || 'walk', band: band || 0, ws: [] };
    ROUTES.push(rt);
    for (let k = 0; k < n; k++) {
      const s0 = from + R() * (to - from);
      const w = addWalker({
        kind: kind || 'walk', axis, fixed: fixed + (band ? (R() - 0.5) * 2 * band : 0),
        from, to, s: s0, dir: R() < 0.5 ? 1 : -1,
        speed: kind === 'jog' ? 2.0 + R() * 0.5
          : kind === 'vend' ? 0.55 + R() * 0.2
          : kind === 'push' ? 0.9 + R() * 0.3 : 1.0 + R() * 0.6,
      }, rnd);
      rt.ws.push(w);
    }
  }
  // ring walker around the lake promenade (ellipse 260 x 220 + radial offset)
  function ringWalker(th, off, kind, span, rnd) {
    const R = rnd || rng;
    addWalker({
      kind: kind || 'walk', ring: true, th, off,
      from: span ? th - span : 0, to: span ? th + span : TAU,
      dir: R() < 0.5 ? 1 : -1,
      speed: kind === 'jog' ? 2.1 + R() * 0.5 : 1.0 + R() * 0.6,
      jogLoop: kind === 'jog',
    }, rnd);
  }

  // ---- populate: Old Quarter hot district ----
  // east-west streets j=2..5: north sidewalk clear, south side walks past the
  // food-cart canopies (heads stay under the 2.75 m awning — natural street life)
  for (let j = 2; j <= 5; j++) {
    const zs = OQZ(j);
    segWalker('z', zs - 4.15, HOT.x0, HOT.x1, 'walk', 12, 0.35);
    segWalker('z', zs + 5.05, HOT.x0, HOT.x1, 'walk', 10, 1.0);   // the pavement: kerb 3.5 m .. shop fronts 7 m
    // north-south side streets i=2..6 crossing the district
    if (j < 5) {
      const xs = OQX(2 + j);
      segWalker('x', xs - 4.15, HOT.z0, HOT.z1, 'walk', 4, 0.35);
    }
  }
  // crossers at signalised corners (walk straight across the roadway)
  for (let j = 2; j <= 5; j++) {
    for (let i of [2, 4, 6]) {
      const zs = OQZ(j), xs = OQX(i);
      segWalker('x', xs + (rng() - 0.5) * 4, zs - 6.5, zs + 6.5, 'walk', 1, 0.4);
    }
  }
  // chatting clusters of 3 on the busy sidewalks (stand, face each other)
  const standCenters = [];
  for (let k = 0; k < 10; k++) {
    const cx = HOT.x0 + 20 + rng() * (HOT.x1 - HOT.x0 - 40);
    const cz = rng() < 0.55 ? OQZ(2 + ((rng() * 4) | 0)) - 4.6 : OQZ(2 + ((rng() * 4) | 0)) + 4.4;
    standCenters.push({ x: cx, z: cz });
    for (let m = 0; m < 3; m++) {
      const a = (m / 3) * TAU + rng() * 0.8;
      addWalker({
        kind: 'stand', axis: 'z', fixed: cz, s: cx + Math.cos(a) * 1.1,
        from: cx, to: cx, dir: 1, speed: 0, faceX: cx, faceZ: cz,
      });
    }
  }
  // wider OQ ring roads (background density outside the hot district)
  for (let j = 0; j <= 8; j++) {
    segWalker('z', OQZ(j) - 4.3, 340, 860, 'walk', 3, 0.5);
  }
  // vendors with shoulder poles, slow, on the hot sidewalks
  segWalker('z', OQZ(3) - 4.3, HOT.x0 + 10, HOT.x1 - 10, 'vend', 8, 0.3);
  // people walking their motorbikes (bike rides 0.46 m to the pusher's right:
  // lane kept between the curb at zs-3.5 and the clutter band at zs-4.5)
  segWalker('z', OQZ(2) - 4.05, HOT.x0 + 10, HOT.x1 - 10, 'push', 6, 0.2);

  // ---- showcase crowd on the shot-01/07/09 street (z=OQZ(3)): both sidewalks,
  // crossers + chat clusters so the eye-level frames read >=15 pedestrians ----
  const S3 = OQZ(3);
  segWalker('z', S3 + 5.0, 500, 668, 'walk', 32, 0.7);    // south sidewalk (cart side)
  segWalker('z', S3 - 6.0, 500, 668, 'walk', 30, 0.45);   // north sidewalk (shop side)
  for (let k = 0; k < 5; k++)                             // roadway crossers
    segWalker('x', 500 + k * 38 + rng() * 10, S3 - 6.0, S3 + 5.0, 'walk', 1, 0);
  for (let c = 0; c < 6; c++) {                           // chat clusters of 3
    const ccx = 500 + c * 30 + rng() * 10;
    const ccz = S3 + (rng() < 0.5 ? 4.3 : -4.4);   // clear of the parked-bike rows at S3 +- 6.1/6.3
    for (let m = 0; m < 3; m++) {
      const a = (m / 3) * TAU + rng() * 0.8;
      addWalker({
        kind: 'stand', axis: 'z', fixed: ccz + Math.sin(a) * 0.75,
        s: ccx + Math.cos(a) * 0.9, from: ccx, to: ccx, dir: 1, speed: 0,
        faceX: ccx, faceZ: ccz,
      });
    }
  }
  segWalker('z', S3 + 5.6, 480, 660, 'vend', 2, 0.4);     // shoulder-pole vendors
  segWalker('z', S3 + 4.4, 480, 660, 'push', 2, 0.3);     // walking their bikes (off the S3+3.5 curb, clear of the parked row at -239.9)

  // ---- populate: lake promenade (shot-03 view arc gets the densest band) ----
  const SHOT_TH = 1.78;                       // ~102 deg: the shot-03 camera arc
  for (let k = 0; k < 20; k++) {
    ringWalker(SHOT_TH + (rng() - 0.5) * 1.5, -1 + rng() * 5, 'walk', 0.30 + rng() * 0.25);
  }
  for (let k = 0; k < 8; k++) ringWalker(rng() * TAU, 1 + rng() * 4, 'jog', 0);
  for (let k = 0; k < 4; k++) {               // photographers leaning on the revetment
    const th = SHOT_TH + (rng() - 0.5) * 0.9;
    addWalker({
      kind: 'stand', ring: true, th, off: -5.6, speed: 0, dir: 1,
      from: th, to: th, faceLake: true,
    });
  }
  // ---- stone jetty off the shot-03 arc (x=-44, deck top y 1.275): the
  // promenade ring is edge-on to any tower-facing frame, so the lakeside
  // crowd stands ON the jetty — strollers + photographers facing the view ----
  // 3j: crowd pulled back to z 176..190 — from the shot-03 water cam that
  // window lands 10-16 m out inside the frame, while the jetty base stays clear
  const JX = -44, JZ0 = 176.5, JZ1 = 190.5, JY = 1.28;
  for (let k = 0; k < 18; k++)
    addWalker({
      kind: 'walk', axis: 'x', fixed: JX + (rng() - 0.5) * 2.1,
      from: JZ0, to: JZ1, s: JZ0 + rng() * (JZ1 - JZ0),
      dir: rng() < 0.5 ? 1 : -1, speed: 1.0 + rng() * 0.6, y0: JY,
    });
  for (let k = 0; k < 16; k++)                            // leaning on the rail
    addWalker({
      kind: 'stand', axis: 'x', fixed: JX + (rng() - 0.5) * 2.3,
      s: JZ0 + rng() * 14, from: 0, to: 0, dir: 1, speed: 0,
      faceLake: false, y0: JY,
    });
  // ---- populate: train street (margins beside the rails, corridor stays clear;
  // lanes sit 1 m off the worst-case house fronts at x 557.7 / 562.3) ----
  for (let k = 0; k < 6; k++) segWalker('x', 558.75 + (rng() - 0.5) * 0.3, -968, -712, 'walk', 3, 0.25);
  for (let k = 0; k < 6; k++) segWalker('x', 561.25 + (rng() - 0.5) * 0.3, -968, -712, 'walk', 3, 0.25);
  // cafe-local clusters: the shot-05 window is ~25 m of a 256 m street, so the
  // sparse bands alone leave fewer than 15 pedestrians in frame
  for (const c of (pois.trainCafes || []).slice(0, 3)) {
    segWalker('x', 558.75, c.z - 14, c.z + 14, 'walk', 2, 0.3);
    segWalker('x', 561.25, c.z - 14, c.z + 14, 'walk', 2, 0.3);
  }
  // a vendor strolling the trackside
  addWalker({
    kind: 'vend', axis: 'x', fixed: 558.2, from: -960, to: -730, s: -850,
    dir: 1, speed: 0.6,
  });
  // dense band around the cafe cluster the shot-05 camera stands next to
  for (let k = 0; k < 12; k++)
    segWalker('x', 558.75 + (rng() - 0.5) * 0.3, -880, -715, 'walk', 2, 0.3);
  for (let k = 0; k < 12; k++)
    segWalker('x', 561.25 + (rng() - 0.5) * 0.3, -880, -715, 'walk', 2, 0.3);
  for (let k = 0; k < 2; k++) {
    const ccz = -855 + rng() * 110;
    for (let m = 0; m < 3; m++) {
      const a = (m / 3) * TAU + rng() * 0.8;
      addWalker({
        kind: 'stand', axis: 'x', fixed: 558.9 + (m % 2) * 2.2,
        s: ccz + Math.cos(a) * 1.0, from: ccz, to: ccz, dir: 1, speed: 0,
        faceX: 560, faceZ: ccz,
      });
    }
  }
  // ---- VIEC: rain + night life (all on the R2 stream; existing rng order
  // above and below is untouched). Gates live in updateCrowd: w.rain = only
  // while it rains, w.win = only inside the [h0, h1) hour window. ----
  const EVE = [19, 22];                     // evening lake life
  // (a) rain shelter: onlookers tucked under the OQ shop awnings (south side,
  // heads under the 2.75 m canopy line) — they only appear while it rains
  for (let k = 0, n = Math.max(4, Math.round(10 * dens)); k < n; k++) {
    const zs = OQZ(2 + ((R2() * 4) | 0));
    const sx = HOT.x0 + 12 + R2() * (HOT.x1 - HOT.x0 - 24);
    addWalker({
      kind: 'stand', rain: true, axis: 'z', fixed: zs + 5.4 + R2() * 0.9,
      s: sx, from: sx, to: sx, dir: 1, speed: 0, faceX: sx, faceZ: zs - 30,
    }, R2);
  }
  // (b) evening lake strollers on the promenade (19-22 h)
  for (let k = 0, n = Math.max(4, Math.round(9 * dens)); k < n; k++)
    ringWalker(R2() * TAU, -0.5 + R2() * 4, 'walk', 0.18 + R2() * 0.3, R2);
  for (let q = walkers.length - Math.max(4, Math.round(9 * dens)); q < walkers.length; q++)
    walkers[q].win = EVE;
  // (c) kids zig-zagging laps of the lake in the evening (small, fast)
  for (let k = 0, n = Math.max(2, Math.round(5 * dens)); k < n; k++) {
    const w = (ringWalker(R2() * TAU, 0.5 + R2() * 3, 'jog', 0, R2), walkers[walkers.length - 1]);
    w.win = EVE; w.speed = 2.3 + R2() * 0.7;
    w.h = 1.12 + R2() * 0.24; w.sc = w.h / 1.7;
  }
  // (d) ice-cream + balloon vendors standing on the evening promenade
  const iceV = [], balV = [];
  for (let k = 0, n = Math.max(1, Math.round(2 * dens)); k < n; k++) {
    const th = SHOT_TH - 0.9 + R2() * 1.8, off = 1.4 + R2() * 1.8;
    // VIEC r2: the seller stands 0.7 m BEHIND the cart (land side); both face
    // the lake, where the customers are
    addWalker({
      kind: 'stand', ring: true, th, off: off + 0.7, speed: 0, dir: 1,
      from: th, to: th, faceLake: true, win: EVE,
    }, R2);
    iceV.push({ x: Math.cos(th) * (260 + off), z: Math.sin(th) * (220 + off), h: Math.atan2(-Math.cos(th), -Math.sin(th)) });
  }
  for (let k = 0, n = Math.max(1, Math.round(2 * dens)); k < n; k++) {
    const th = SHOT_TH + 0.4 + R2() * 1.4, off = 1.2 + R2() * 1.6;
    R2();   // was a random heading; the seller now faces the lake (R2 order kept)
    // VIEC r3: 'bal' marks the balloon seller — the rig plays the raised-arm
    // pose so the bunch strings land in the hand (BAL_HAND below)
    const wq = addWalker({
      kind: 'stand', ring: true, th, off, speed: 0, dir: 1,
      from: th, to: th, faceLake: true, win: EVE, bal: true,
    }, R2);
    balV.push({ x: Math.cos(th) * (260 + off), z: Math.sin(th) * (220 + off), h: Math.atan2(-Math.cos(th), -Math.sin(th)) });
  }
  // VIEC r2: expose the two vendor spots for the shot tools (studio only)
  N.iceV = iceV; N.balV = balV;
  // (e) morning dưỡng sinh grandmas (5-7 h): a row facing the lake; the 'tai'
  // kind plays the jog clip at playback-rate floor => slow-motion tai-chi
  for (let k = 0, n = Math.max(3, Math.round(6 * dens)); k < n; k++) {
    // VIEC r2 fix: ~2 m apart so the class reads as ONE row (0.22 rad spread
    // put neighbours ~10 m apart at r=223 — no row visible from 4-6 m)
    const th = SHOT_TH + Math.PI - 0.5 + (k / Math.max(1, n - 1)) * 0.045
      + (R2() - 0.5) * 0.008;
    addWalker({
      kind: 'tai', ring: true, th, off: 2.0 + R2() * 1.4, speed: 0, dir: 1,
      from: th, to: th, faceLake: true, win: [5, 7],
      h2: 1.50 + R2() * 0.14, dress: 1,
    }, R2);
  }
  N.walk = walkers.length;

  // only adults walk motorbikes — a child wheeling a scooter read wrong (VIEC 33)
  for (const w of walkers) if (w.kind === 'push' && w.h < 1.5) {
    w.h = 1.60 + rng() * 0.18; w.sc = w.h / 1.7;
  }

  // VN street dress (VIEC): áo dài / khăn vấn / học sinh / xe ôm gear on a
  // random template; null result => plain passer-by, caller keeps fallbacks.
  const dressOf = (tpl, hat) => {
    const vd = lib.vnDress ? lib.vnDress(tpl, rng) : null;
    return vd
      ? { hat: vd.hat === undefined ? hat : vd.hat, mask: !!vd.mask,
          // dress = palette + acc: the near path reads e.dress.acc, the impostor
          // bake reads dress.shirt/dress.acc (see 35_chars bakePose)
          palette: vd.palette,
          dress: vd.acc ? Object.assign({}, vd.palette, { acc: vd.acc })
                        : vd.palette }
      : { hat, mask: false, palette: null, dress: null };
  };

  // ---- round-4 character entries for the walkers (same placement, real rigs)
  if (CH) {
    const WF = 6;                                  // women templates start at 6
    for (const w of walkers) {
      // VIEC: additions carry their own rnd stream so the main rng() order
      // (and every pre-existing look) is untouched
      const wr = w.rnd || rng;
      const pkW = w.rnd ? (arr) => arr[(wr() * arr.length) | 0] : pick;
      w.tpl = w.dress ? WF + ((wr() * 3) | 0) : (wr() * lib.count) | 0;
      w.pal = lib.randomColors(wr,
        { shirt: w.shirt, pants: w.pants, skin: w.skin });
      w.hatC = pkW(HELM);
      const d = dressOf(w.tpl, w.hat === 1 ? 1 : w.hat === 2 ? 2 : 0);
      w.e = cr.add({
        tpl: w.tpl, scale: clamp(w.sc, 0.85, 1.1),
        pose: w.bal ? 'raise' : w.kind === 'stand' ? 'stand' : w.kind === 'jog'
          ? 'jog' : w.kind === 'tai' ? 'tai' : w.kind === 'push' ? 'pushbike'
            : 'walk',      // pushers walk their bike: leaning two-hand grip clip
        hat: d.hat, hatColor: w.hatC,
        mask: d.palette ? d.mask : !!w.mask,
        palette: d.palette || w.pal, dress: d.dress,
      });
    }
  }

  // ---- instance mesh factory ----
  function addInst(name, geo, count, colors) {
    const mat = lam(0xffffff);
    if (geo.attributes.color) { mat.vertexColors = true; mat.emissiveIntensity = 0; }
    const m = inst(geo, mat, count, colors);
    group.add(m); W[name] = m; return m;
  }
  let nVend = 0, nPush = 0;
  for (const w of walkers) { if (w.kind === 'vend') nVend++; else if (w.kind === 'push') nPush++; }
  const nw = walkers.length;
  if (!CH) {
    const shirtC = walkers.map((w) => new THREE.Color(w.shirt));
    const skinC = walkers.map((w) => new THREE.Color(w.skin));
    const pantsC = walkers.map((w) => new THREE.Color(w.pants));
    addInst('torso', torsoGeo, nw, shirtC);
    addInst('head', headGeo, nw, skinC);
    addInst('legs', legGeo, nw * 2, [pantsC, pantsC].flat());
    addInst('arms', armGeo, nw * 2, [shirtC, shirtC].flat());
    addInst('dress', dressGeo, dressSlots.length, colArr(dressSlots.length, () => pick(DRESS)));
    addInst('hat', hatConeGeo, hatSlots.length, colArr(hatSlots.length, () => 0xb59a62));
    addInst('cap', capGeo, capSlots.length,
      colArr(capSlots.length, () => pick([0x3a4048, 0x6e6a5e, 0x8a8578, 0x53604f])));
    addInst('mask', maskGeo, maskSlots.length, colArr(maskSlots.length, () => 0xd9d9d2));
  }
  addInst('pole', vendPoleGeo, nVend, colArr(nVend, () => 0x8a6f4a));
  addInst('basket', vendHangGeo, nVend * 2, colArr(nVend * 2, () => 0xb09a6a));
  addInst('pwb', bikeBodyGeo, nPush, colArr(nPush, () => pick(SCOOT)));
  // two wheel instances per walked bike (front/rear) so each can spin (draw loop)
  addInst('pww', bikeWheel1Geo, nPush * 2, colArr(nPush * 2, () => 0xffffff));

  // ---- VIEC rain/night props: umbrellas, vendor tarps, ice-cream carts,
  // balloon bunches. All four start hidden; updateCrowd shows them while it
  // rains / in the evening window. 4 extra draw calls, ~1 % of the budget.
  let nUmb = 0;
  const umbCols = [];
  for (const w of walkers) {
    // rain gear: ~half the plain walkers get an umbrella (no bike-pushers, no
    // window-gated or already-sheltered peds — they are not out in the rain)
    if (w.kind === 'push' || w.win || w.rain) continue;
    if (R2() < 0.5) {
      w.umb = pick2(UMB_COL); w.umbI = nUmb++; umbCols.push(w.umb);
      // VIEC r3: remember the pre-rain pose so the grip can be switched back
      // off when it stops (rigs only; instanced fallback has no poses)
      if (w.e) w.pose0 = w.e.pose;
      // VIEC r2: the shaft goes through the hand — a nón lá/cap would sit
      // inside it, so umbrella holders go bareheaded (rigs spawn lazily and
      // read e.hat then; the instanced slot is zeroed once hatM exists)
      if (w.hat === 1 || w.hat === 2) {
        w.hatOff = w.hat; w.hat = 0;
        if (w.e) w.e.hat = 0;
      }
    }
  }
  // VIEC r3: the shaft now runs from below the hand UP INTO the cone (no
  // floating gap) and white vertex colours switch off the lam() emissive, so
  // the canopy never glows in daytime (instance colours still tint each one)
  const umbGeo = mergeGeos([
    paint(new THREE.ConeGeometry(0.54, 0.40, 10).translate(0, 0.32, 0), 0xffffff),  // canopy (deeper than a nón lá)
    paint(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 5).translate(0, -0.06, 0), 0xffffff),  // shaft: fist..cone, short tail
  ]);
  addInst('umb', umbGeo, nUmb, umbCols.map((c) => new THREE.Color(c)));
  W.umb.visible = false;
  const tarpGeo = new THREE.BoxGeometry(1.8, 0.05, 2.6);
  addInst('tarp', tarpGeo, nVend, colArr(nVend, () => pick2(TARP_COL)));
  W.tarp.visible = false;
  // VIEC r3: the ice-cream cart is a LOW THREE-WHEELED handcart — a 1.1 m long
  // box (0.75 high x 0.6 wide) on two thin side wheels standing in the rolling
  // direction (+z, toward the lake) plus a small front wheel, pink trim bands,
  // a pink/white striped canopy on a pole and a "KEM BỜ HỒ" sign facing the
  // lake. All paint lives in vertex colours: one instanced mesh, no glow.
  const cartGeo = mergeGeos([
    paint(new THREE.BoxGeometry(0.60, 0.75, 1.10).translate(0, 0.66, 0), 0xf6efe0),  // body box
    paint(new THREE.BoxGeometry(0.66, 0.05, 1.16).translate(0, 1.06, 0), 0xe85d8a),  // pink rim trim
    paint(new THREE.BoxGeometry(0.63, 0.09, 1.13).translate(0, 0.82, 0), 0xe85d8a),  // pink waist band
    paint(new THREE.CylinderGeometry(0.30, 0.30, 0.05, 14).rotateZ(Math.PI / 2).translate(-0.34, 0.30, -0.10), 0x33333a),  // left wheel
    paint(new THREE.CylinderGeometry(0.30, 0.30, 0.05, 14).rotateZ(Math.PI / 2).translate(0.34, 0.30, -0.10), 0x33333a),   // right wheel
    paint(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 10).rotateZ(Math.PI / 2).translate(0, 0.14, 0.58), 0x44444c),       // front wheel
    paint(new THREE.CylinderGeometry(0.02, 0.02, 0.60, 5).translate(0.22, 1.35, -0.35), 0x8a8f96),  // canopy pole
    stripeCone(0.68, 0.34, 12).translate(0, 1.68, 0.05),                                // striped canopy
  ]);
  addInst('cart', cartGeo, iceV.length, null);
  W.cart.visible = false;
  // "KEM BỜ HỒ" sign: one tiny canvas texture on a plane, instanced with the
  // carts (max 2) — +1 draw call, ~90 KB VRAM, zero network load
  const signTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 88;
    const c2 = cv.getContext('2d');
    c2.fillStyle = '#fff6e8'; c2.fillRect(0, 0, 256, 88);
    c2.strokeStyle = '#e85d8a'; c2.lineWidth = 8; c2.strokeRect(4, 4, 248, 80);
    c2.fillStyle = '#d43f77'; c2.font = 'bold 40px sans-serif';
    c2.textAlign = 'center'; c2.textBaseline = 'middle';
    c2.fillText('KEM BỜ HỒ', 128, 46);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const iceSignGeo = new THREE.PlaneGeometry(0.52, 0.18).translate(0, 0.72, 0.556);
  // (key 'iceSign', NOT 'sign' — W.sign is the Old Quarter A-frame board)
  W.iceSign = new THREE.InstancedMesh(iceSignGeo, new THREE.MeshLambertMaterial({
    map: signTex, emissive: 0x444444, emissiveMap: signTex,
  }), iceV.length);
  W.iceSign.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  W.iceSign.frustumCulled = false;
  group.add(W.iceSign); W.iceSign.visible = false;
  // VIEC r3: a bunch of 8 multicolour balloons (0.3 m across) floating
  // 0.5-1.0 m ABOVE the seller's raised right hand, white strings converging
  // on that one hand (BAL_HAND = the raiseArm wrist, local -x side); the
  // golden-angle spread reads from every side. updateCrowd sways the bunch.
  const BAL_HAND = new THREE.Vector3(-0.30, 1.95, 0.10);
  const balParts = [];
  {
    const up = new THREE.Vector3(0, 1, 0);
    const str = (a, b) => {
      const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
      const g = new THREE.CylinderGeometry(0.005, 0.005, len, 4);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()));
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      return paint(g, 0xffffff);
    };
    const BC = [0xe0483e, 0xf2b134, 0x3f9ad9, 0x59b459, 0xe87ab8, 0x9b6dd6, 0xf07830, 0x40c8c0];
    for (let q = 0; q < 8; q++) {
      const ang = q * 2.399963;                          // golden angle: even spread
      const rr = 0.15 + 0.16 * (((q * 5) % 8) / 7);
      const b = new THREE.Vector3(
        BAL_HAND.x + Math.cos(ang) * rr,
        BAL_HAND.y + 0.50 + 0.48 * (((q * 3) % 8) / 7),  // 0.50..0.98 above the hand
        BAL_HAND.z + Math.sin(ang) * rr);
      const g = new THREE.SphereGeometry(0.15, 8, 6);
      g.scale(1, 1.15, 1);                               // slightly oval balloon
      g.translate(b.x, b.y, b.z);
      balParts.push(paint(g, BC[q % BC.length]));
      balParts.push(str(BAL_HAND, b));
    }
  }
  addInst('balloon', mergeGeos(balParts), balV.length, null);
  for (let k = 0; k < iceV.length; k++) {
    setInst(W.cart, k, iceV[k].x, 0, iceV[k].z, iceV[k].h);
    setInst(W.iceSign, k, iceV[k].x, 0, iceV[k].z, iceV[k].h);
  }
  for (let k = 0; k < balV.length; k++)
    setInst(W.balloon, k, balV[k].x, 0, balV[k].z, balV[k].h);
  W.balloon.visible = false;

  // ---- sitters (static): OQ plastic stools, lake benches, train-street cafes ----
  const SITS = [];
  const stools = (pois.stoolSpots || []).filter((s) => s.x > HOT.x0 && s.x < HOT.x1
    && s.z > HOT.z0 && s.z < HOT.z1);
  for (let k = 0; k < 16 && stools.length; k++) {
    const s = stools[(rng() * stools.length) | 0];
    SITS.push({ x: s.x + (rng() - 0.5) * 0.5, z: s.z + (rng() - 0.5) * 0.4,
      h: rng() * TAU, hat: rng() < 0.3 ? 1 : 0, sy: 0.355,
      shirt: pick(SHIRT), pants: pick(PANTS), skin: pick(SKIN) });
  }
  // lake benches on the shot-03 camera arc + elsewhere; sitters face the water
  const BENCH = [];
  for (let k = 0; k < 14; k++) {
    const th = k < 10 ? SHOT_TH + (rng() - 0.5) * 1.1 : rng() * TAU;
    const off = -6.0;
    const x = Math.cos(th) * (260 + off), z = Math.sin(th) * (220 + off);
    const tx = -Math.sin(th), tz = Math.cos(th);
    BENCH.push({ x, z, bh: Math.atan2(tx, tz), tx, tz, sits: [] });
    const ns = 1 + (rng() < 0.4 ? 1 : 0);
    for (let m = 0; m < ns; m++) {
      const o = (m - (ns - 1) / 2) * 0.7;
      const s = { x: x + tx * o, z: z + tz * o, h: Math.atan2(-x, -z),
        hat: rng() < 0.25 ? 1 : 0, sy: 0.495,
        shirt: pick(SHIRT), pants: pick(PANTS), skin: pick(SKIN) };
      s.bi = k; s.bo = o;                    // bench index + along-seat offset
      BENCH[k].sits.push(s);
      SITS.push(s);
    }
  }
  const cafes = pois.trainCafes || [];
  const TSITS = [];                                   // cafe sitters: step back when a train comes
  for (let k = 0; k < 8 && cafes.length; k++) {
    const c = cafes[(rng() * cafes.length) | 0];
    const side = c.x < 560 ? -1 : 1;
    // sitters stay on their own side of the track envelope (|x-560| > 2.45 - r)
    let sx = c.x + (rng() - 0.5) * 2.4;
    sx = side < 0 ? Math.min(sx, 558.0) : Math.max(sx, 562.0);
    const s = { x: sx, z: c.z + (rng() - 0.5) * 2.0,
      h: rng() * TAU, hat: rng() < 0.3 ? 1 : 0, sy: 0.355,
      shirt: pick(SHIRT), pants: pick(PANTS), skin: pick(SKIN) };
    s.side = side; s.k = SITS.length;
    SITS.push(s); TSITS.push(s);
  }
  // VIEC r2: evening couples on the lake stone benches (19-22 h) — THREE
  // couples of two, each pair side by side on its own bench; existing sitters
  // on a couple bench slide over so everyone keeps >= 0.55 m of seat. The 2.1 m
  // slab holds offsets up to +-0.96. All draws stay on the R2 stream.
  const COUPLES = [];
  {
    const cands = [];
    for (let k = 0; k < 10 && cands.length < 6; k++) if (BENCH[k].sits.length <= 1) cands.push(k);
    for (let k = 0; k < 10; k++) if (!cands.includes(k)) cands.push(k);
    for (let c = 0; c < 3; c++) {
      const j = (R2() * cands.length) | 0;
      const b = BENCH[cands.splice(j, 1)[0]];
      const offs = b.sits.length === 2 ? [-0.78, -0.20] : b.sits.length === 1 ? [-0.58] : [];
      for (let m = 0; m < b.sits.length; m++) {
        const s = b.sits[m];
        s.x = b.x + b.tx * offs[m]; s.z = b.z + b.tz * offs[m]; s.bo = offs[m];
      }
      const cp = [];
      for (const o of b.sits.length === 2 ? [0.38, 0.96] : [0, 0.58]) {
        const s = {
          x: b.x + b.tx * o, z: b.z + b.tz * o, h: Math.atan2(-b.x, -b.z),
          hat: R2() < 0.25 ? 1 : 0, sy: 0.495, shirt: pick2(SHIRT),
          pants: pick2(PANTS), skin: pick2(SKIN), win: EVE, rnd: R2, on: false,
        };
        SITS.push(s); cp.push(s);
      }
      COUPLES.push({ x: b.x, z: b.z, tx: b.tx, tz: b.tz, s: cp });   // studio shots use this
    }
  }
  N.couples = COUPLES;
  N.sit = SITS.length;
  if (!CH) {
    addInst('sitT', sitTorsoGeo, N.sit, SITS.map((s) => new THREE.Color(s.shirt)));
    addInst('sitH', sitHeadGeo, N.sit, SITS.map((s) => new THREE.Color(s.skin)));
    addInst('sitL', sitLegsGeo, N.sit, SITS.map((s) => new THREE.Color(s.pants)));
  }
  const hatSits = SITS.filter((s) => s.hat);
  if (!CH) addInst('sitHat', sitHatGeo, hatSits.length, colArr(hatSits.length, () => 0xb59a62));
  // hat instance index per cafe sitter (-1 = no hat): needed to move the hat
  // along with its sitter when a train comes
  for (const s of TSITS) s.hi = s.hat ? hatSits.indexOf(s) : -1;
  for (let k = 0; k < SITS.length; k++) {
    const s = SITS[k];
    // VIEC: evening bench sitters start parked far away; updateCrowd toggles
    // them in during 19-22 h (same hide machinery as the walkers)
    if (CH) {
      // VIEC: additions carry their own rnd stream (see the walker rig loop)
      const sr = s.rnd || rng;
      const pkS = s.rnd ? (arr) => arr[(sr() * arr.length) | 0] : pick;
      // sit pose origin sits ~SIT_DROP below the seat top (35_chars.js)
      const tpl = sr() < 0.5 ? 6 + ((sr() * 3) | 0) : (sr() * lib.count) | 0;
      const d = dressOf(tpl, s.hat ? 1 : 0);
      s.e = cr.add({
        tpl, pose: 'sit', hat: d.hat, hatColor: pkS(HELM),
        palette: d.palette
          || lib.randomColors(sr, { shirt: s.shirt, pants: s.pants, skin: s.skin }),
        mask: d.palette ? d.mask : false, dress: d.dress,
        scale: 0.85 + sr() * 0.25,
      });
      if (!s.win) cr.set(s.e, s.x, s.sy - SEAT_DROP, s.z, s.h, 0);
      else cr.set(s.e, 1e6, 0, 1e6, 0, 0);
      continue;
    }
    if (s.win) { put(W.sitT, k, 0, -50, 0, 0, 0, 0); put(W.sitH, k, 0, -50, 0, 0, 0, 0); put(W.sitL, k, 0, -50, 0, 0, 0, 0); continue; }
    setInst(W.sitT, k, s.x, 0, s.z, s.h);
    setInst(W.sitH, k, s.x, 0, s.z, s.h);
    setInst(W.sitL, k, s.x, 0, s.z, s.h);
  }
  if (!CH) {
    for (let k = 0; k < hatSits.length; k++) {
      const s = hatSits[k];
      if (s.win) { put(W.sitHat, k, 0, -50, 0, 0, 0, 0); continue; }
      setInst(W.sitHat, k, s.x, 0, s.z, s.h);
    }
  }
  // VIEC: evening-only sitters (toggle list kept next to the walker windows)
  const WSITS = SITS.filter((s) => s.win);
  for (const s of WSITS) { s.k = SITS.indexOf(s); s.hi = s.hat ? hatSits.indexOf(s) : -1; }
  addInst('bench', benchGeo, BENCH.length, colArr(BENCH.length, () => 0x9a968c));
  for (let k = 0; k < BENCH.length; k++)
    setInst(W.bench, k, BENCH[k].x, 0, BENCH[k].z, BENCH[k].bh);

  // ---- parked motorbikes filling the north sidewalks (checklist: >=10) ----
  const PARK = [];
  // on the pavement (the kerb is at 3.5 m), never across a side lane or its zebra
  for (let x = 424; x < 664; x += 2.9)
    PARK.push({ x: x + (rng() - 0.5) * 0.5, z: -252.3 + (rng() - 0.5) * 0.5,
      h: Math.PI / 2 + (rng() - 0.5) * 0.25 });
  for (let x = 470; x < 610; x += 2.9)
    PARK.push({ x: x + (rng() - 0.5) * 0.5, z: -314.3 + (rng() - 0.5) * 0.5,
      h: Math.PI / 2 + (rng() - 0.5) * 0.25 });
  // south sidewalk row: shot 01's right half was bare pavement, so the
  // >=10-parked-bikes-in-frame count needs a second row by the shop line
  for (let x = 566; x < 668; x += 2.9)
    PARK.push({ x: x + (rng() - 0.5) * 0.5, z: -239.9 + (rng() - 0.5) * 0.4,
      h: -Math.PI / 2 + (rng() - 0.5) * 0.25 });
  for (let k = PARK.length - 1; k >= 0; k--) {
    let d = 1e9;
    for (let i = 0; i <= 9; i++) d = Math.min(d, Math.abs(PARK[k].x - LAYOUT.oq.x0 - i * LAYOUT.oqStreet));
    if (d < 4.2) PARK.splice(k, 1);
  }
  N.parked = PARK.length;
  addInst('pkF', bikeBodyGeo, N.parked, colArr(N.parked, () => pick(SCOOT)));
  addInst('pkW', bikeWheelGeo, N.parked, colArr(N.parked, () => 0x24262a));
  for (let k = 0; k < N.parked; k++) {
    setInst(W.pkF, k, PARK[k].x, 0, PARK[k].z, PARK[k].h);
    setInst(W.pkW, k, PARK[k].x, 0, PARK[k].z, PARK[k].h);
  }

  // ---- sidewalk clutter: foam boxes, plant pots, A-frame signs ----
  const foam = [], pot = [], plant = [], sign = [];
  for (let k = 0; k < 40; k++) {
    const j = 2 + ((rng() * 4) | 0);
    foam.push({ x: HOT.x0 + 8 + rng() * (HOT.x1 - HOT.x0 - 16),
      z: OQZ(j) - 4.8 - rng() * 0.4, h: rng() * TAU });
  }
  for (let k = 0; k < 36; k++) {
    const j = 1 + ((rng() * 5) | 0);
    const p = { x: HOT.x0 + 6 + rng() * (HOT.x1 - HOT.x0 - 12),
      z: OQZ(j) - 4.75 - rng() * 0.5, h: rng() * TAU };
    pot.push(p); plant.push(p);
  }
  for (let k = 0; k < 20; k++) {
    const j = 2 + ((rng() * 4) | 0);
    sign.push({ x: HOT.x0 + 10 + rng() * (HOT.x1 - HOT.x0 - 20),
      z: OQZ(j) - 5.1 - rng() * 0.3, h: (rng() - 0.5) * 0.6 });
  }
  // never in the mouth of a side lane (2.6 m wide): shift it to the lane's edge
  for (const p of [...foam, ...pot, ...sign]) for (let i = 0; i <= 9; i++) {
    const d = p.x - LAYOUT.oq.x0 - i * LAYOUT.oqStreet;
    if (Math.abs(d) < 2.3) p.x += (d < 0 ? -2.3 : 2.3) - d;
  }
  addInst('foam', foamGeo, foam.length,
    colArr(foam.length, () => pick([0xdfe3e0, 0xcfd6d2, 0xe8e4da])));
  addInst('pot', potGeo, pot.length,
    colArr(pot.length, () => pick([0xa86a48, 0x8f5a3e, 0x9a7050])));
  addInst('plant', plantGeo, plant.length,
    colArr(plant.length, () => pick([0x5f7a4a, 0x6e8a52, 0x4f6a40])));
  addInst('sign', signGeo, sign.length,
    colArr(sign.length, () => pick([0xc8c0b0, 0xb0a890, 0xd0c8b8])));
  for (let k = 0; k < foam.length; k++) setInst(W.foam, k, foam[k].x, 0, foam[k].z, foam[k].h);
  for (let k = 0; k < pot.length; k++) {
    setInst(W.pot, k, pot[k].x, 0, pot[k].z, pot[k].h);
    setInst(W.plant, k, pot[k].x, 0.24, pot[k].z, pot[k].h);
  }
  for (let k = 0; k < sign.length; k++) setInst(W.sign, k, sign[k].x, 0, sign[k].z, sign[k].h);

  // ---- one-time sidewalk clearing (VIEC code98 l3): runs ONCE here at build
  // time, adds nothing to updateCrowd. Every segWalker route is a 0.9 m strip;
  // 1) score lateral shifts (<=1.6 m, whole route together, kept offRoad>=0.3)
  //    against obstacles found through an 8 m grid (crowd items) + the city
  //    collider grid (hard boxes); 2) small items still in the strip get pushed
  //    away from the road or dropped (mesh zero-scaled + collider unregistered,
  //    cap 12% of all crowd props); 3) routes cut around immovable hard boxes
  //    are split into clear segments so walkers turn around 1 m before them.
  //    No rng() calls anywhere below: the spawn stream is untouched.
  const _tc0 = performance.now();
  const SKIPCLEAN = false;
  const STRIP = 0.45, SHIFT_MAX = 1.6, OFF_MIN = 0.3, TURN = 1.0;
  const OBS = [];                                  // small/synthetic obstacles
  const addObs = (o) => { OBS.push(o); return o; };
  const zeroInst = (mesh, k) => { if (mesh) put(mesh, k, 0, -999, 0, 0, 0, 0); };
  for (let k = 0; k < SITS.length; k++) {
    const s = SITS[k];
    addObs({ x: s.x, z: s.z, ex: 0.5, ez: 0.5, prio: 3, dead: false, ref: s,
      move(nx, nz) {
        s.x = nx; s.z = nz; this.x = nx; this.z = nz;
        if (CH) cr.set(s.e, s.x, s.sy - SEAT_DROP, s.z, s.h, 0);
        else if (W.sitT) {
          setInst(W.sitT, k, s.x, 0, s.z, s.h); setInst(W.sitH, k, s.x, 0, s.z, s.h);
          setInst(W.sitL, k, s.x, 0, s.z, s.h);
          if (s.hat) setInst(W.sitHat, hatSits.indexOf(s), s.x, 0, s.z, s.h);
        }
      },
      kill() {
        s.dead = true; this.dead = true;
        if (CH) cr.set(s.e, 1e5, -60, 1e5, s.h, 0);   // far off: never near, never drawn
        else if (W.sitT) {
          zeroInst(W.sitT, k); zeroInst(W.sitH, k); zeroInst(W.sitL, k);
          if (s.hat) zeroInst(W.sitHat, hatSits.indexOf(s));
        }
      } });
  }
  for (let k = 0; k < BENCH.length; k++) {
    const b = BENCH[k], c = Math.abs(Math.cos(b.bh)), sn = Math.abs(Math.sin(b.bh));
    addObs({ x: b.x, z: b.z, ex: 0.9 * c + 0.6 * sn, ez: 0.9 * sn + 0.6 * c,
      prio: 2, dead: false, ref: b,
      move(nx, nz) { b.x = nx; b.z = nz; this.x = nx; this.z = nz; setInst(W.bench, k, nx, 0, nz, b.bh); },
      kill() { b.dead = true; this.dead = true; zeroInst(W.bench, k); } });
  }
  for (let k = 0; k < PARK.length; k++) {
    const p = PARK[k], c = Math.abs(Math.cos(p.h)), sn = Math.abs(Math.sin(p.h));
    addObs({ x: p.x, z: p.z, ex: 1.0 * c + 0.4 * sn, ez: 1.0 * sn + 0.4 * c,
      prio: 2, dead: false, ref: p,
      move(nx, nz) { p.x = nx; p.z = nz; this.x = nx; this.z = nz;
        setInst(W.pkF, k, nx, 0, nz, p.h); setInst(W.pkW, k, nx, 0, nz, p.h); },
      kill() { p.dead = true; this.dead = true; zeroInst(W.pkF, k); zeroInst(W.pkW, k); } });
  }
  for (let k = 0; k < foam.length; k++) {
    const f = foam[k];
    addObs({ x: f.x, z: f.z, ex: 0.34, ez: 0.34, prio: 1, dead: false, ref: f,
      move(nx, nz) { f.x = nx; f.z = nz; this.x = nx; this.z = nz; setInst(W.foam, k, nx, 0, nz, f.h); },
      kill() { f.dead = true; this.dead = true; zeroInst(W.foam, k); } });
  }
  for (let k = 0; k < pot.length; k++) {
    const p = pot[k];
    addObs({ x: p.x, z: p.z, ex: 0.26, ez: 0.26, prio: 1, dead: false, ref: p,
      move(nx, nz) { p.x = nx; p.z = nz; this.x = nx; this.z = nz;
        setInst(W.pot, k, nx, 0, nz, p.h); setInst(W.plant, k, nx, 0.24, nz, p.h); },
      kill() { p.dead = true; this.dead = true; zeroInst(W.pot, k); zeroInst(W.plant, k); } });
  }
  for (let k = 0; k < sign.length; k++) {
    const g = sign[k];
    addObs({ x: g.x, z: g.z, ex: 0.3, ez: 0.26, prio: 1, dead: false, ref: g,
      move(nx, nz) { g.x = nx; g.z = nz; this.x = nx; this.z = nz; setInst(W.sign, k, nx, 0, nz, g.h); },
      kill() { g.dead = true; this.dead = true; zeroInst(W.sign, k); } });
  }
  // synthetic bands: the city's parked-motorbike rows (LI.motor, no colliders,
  // not exposed) hug the kerb at OQZ(j) +- 4.35..4.9. Used ONLY to keep pushed
  // items out of those rows — never scored for shifts (they flank both kerbs,
  // so scoring on them would freeze every route at zero shift).
  if (city) {
    for (let j = 0; j <= 9; j++) for (const side of [1, -1]) {
      for (let i = 0; i < 9; i++) {
        const x0 = OQX(i) + 7, x1 = OQX(i + 1) - 7;
        addObs({ x: (x0 + x1) / 2, z: OQZ(j) + side * 4.625,
          ex: (x1 - x0) / 2, ez: 0.62, prio: 9, dead: false, syn: true,
          move() {}, kill() {} });
      }
    }
  }
  // 8 m grid over the small obstacles (broad phase, no pairwise sweeps)
  const grid = new Map();
  const gAdd = (o) => {
    const a0 = Math.floor((o.x - o.ex) / 8), a1 = Math.floor((o.x + o.ex) / 8);
    const b0 = Math.floor((o.z - o.ez) / 8), b1 = Math.floor((o.z + o.ez) / 8);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      const k = a + '|' + b; let arr = grid.get(k);
      if (!arr) { arr = []; grid.set(k, arr); }
      arr.push(o);
    }
  };
  for (const o of OBS) gAdd(o);
  const _near = [];
  const nearObs = (x0, z0, x1, z1) => {
    _near.length = 0;
    const a0 = Math.floor(x0 / 8), a1 = Math.floor(x1 / 8);
    const b0 = Math.floor(z0 / 8), b1 = Math.floor(z1 / 8);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) {
      const arr = grid.get(a + '|' + b);
      if (arr) for (const o of arr) if (_near.indexOf(o) < 0) _near.push(o);
    }
    return _near;
  };
  const offRoad = city && city.offRoad;
  // does obstacle o (live pos) intersect a strip {lateral lat, along [f0,f1]}?
  const hits = (o, latZ, lat, f0, f1, m) => {
    const ol = latZ ? o.z : o.x, oe = latZ ? o.ez : o.ex;
    if (Math.abs(ol - lat) >= STRIP + m + oe) return false;
    const oa = latZ ? o.x : o.z, oae = latZ ? o.ex : o.ez;
    return oa + oae >= f0 && oa - oae <= f1;
  };
  // ---- pass A: shift each route to its least-obstructed parallel line, then
  // split it into the clear segments between hard city boxes ----
  const FIN = [];
  const queue = SKIPCLEAN ? [] : ROUTES.slice();
  let nShift = 0, nSplit = 0;
  while (queue.length) {
    const rt = queue.pop();
    const latZ = rt.axis === 'z';
    let minOff = 1e9, toward = 1;
    if (offRoad && !rt.noShift) {
      const mid = (rt.from + rt.to) / 2;
      for (let a = rt.from; a <= rt.to; a += 6) {
        const o0 = offRoad(latZ ? a : rt.fixed, latZ ? rt.fixed : a);
        if (o0 < minOff) minOff = o0;
      }
      toward = offRoad(latZ ? mid : rt.fixed + 0.8, latZ ? rt.fixed + 0.8 : mid)
        < offRoad(latZ ? mid : rt.fixed, latZ ? rt.fixed : mid) ? 1 : -1;
    }
    rt.toward = toward;
    const canShift = offRoad && !rt.noShift && minOff >= OFF_MIN + 0.05;
    // hard city boxes near the strip (city collider grid), boxy = walkable-height
    const hard = [];
    if (city.colliders && !rt.noShift) {
      const seenH = new Set();
      const steps = Math.max(1, Math.ceil((rt.to - rt.from) / 8));
      for (let i = 0; i <= steps; i++) {
        const a = rt.from + (rt.to - rt.from) * i / steps;
        for (const o of city.colliders.query(latZ ? a : rt.fixed, latZ ? rt.fixed : a, 6.5)) {
          if (o.soft || seenH.has(o.id)) continue;
          if ((o.maxy || 0) <= 0.35 || (o.miny || 0) >= 1.5) continue;
          seenH.add(o.id); hard.push(o);
        }
      }
    }
    // score lateral shifts: small items weigh 1+prio, hard boxes weigh 4
    let bestD = 0;
    if (canShift) {
      let dMin = -SHIFT_MAX, dMax = SHIFT_MAX;
      const lim = Math.min(SHIFT_MAX, Math.max(0, minOff - OFF_MIN));
      if (toward > 0) dMax = Math.min(dMax, lim); else dMin = Math.max(dMin, -lim);
      // train street: never shift toward the rails (corridor x=560 stays clear)
      if (rt.to < -690 && Math.abs(rt.fixed - 560) < 8) {
        if (rt.fixed < 560) dMax = 0; else dMin = 0;
      }
      let bestS = Infinity;
      for (let d = dMin; d <= dMax + 1e-6; d += 0.2) {
        const lat = rt.fixed + d;
        let n = 0;
        const x0 = latZ ? rt.from : lat - 2.4, x1 = latZ ? rt.to : lat + 2.4;
        const z0 = latZ ? lat - 2.4 : rt.from, z1 = latZ ? lat + 2.4 : rt.to;
        for (const o of nearObs(x0, z0, x1, z1)) {
          if (o.dead || o.syn) continue;
          // small items: score over the walkers' full lateral spread (band + body)
          if (hits(o, latZ, lat, rt.from, rt.to, (rt.band || 0) + 0.3)) n += 1 + o.prio;
        }
        for (const o of hard) {
          const hb = { x: (o.minx + o.maxx) / 2, z: (o.minz + o.maxz) / 2,
            ex: (o.maxx - o.minx) / 2, ez: (o.maxz - o.minz) / 2 };
          if (hits(hb, latZ, lat, rt.from, rt.to, 0)) n += 4;
        }
        n -= d * 0.01;                             // hair preference: stay put
        if (n < bestS) { bestS = n; bestD = d; }
      }
    }
    if (bestD) { for (const w of rt.ws) w.fixed += bestD; nShift++; }
    const lat = rt.fixed + bestD;
    // blocked along-intervals from hard boxes (walkers turn TURN m before them)
    const blocks = [];
    if (!rt.noShift) for (const o of hard) {
      const hb = { x: (o.minx + o.maxx) / 2, z: (o.minz + o.maxz) / 2,
        ex: (o.maxx - o.minx) / 2, ez: (o.maxz - o.minz) / 2 };
      if (!hits(hb, latZ, lat, rt.from - TURN, rt.to + TURN, 0.15)) continue;
      blocks.push([(latZ ? o.minx : o.minz) - TURN, (latZ ? o.maxx : o.maxz) + TURN]);
    }
    let cut = false;
    if (blocks.length) {
      blocks.sort((a, b) => a[0] - b[0]);
      const gaps = [];
      let cur = rt.from;
      for (const [b0, b1] of blocks) {
        if (b0 > cur) gaps.push([cur, Math.min(b0, rt.to)]);
        cur = Math.max(cur, b1);
      }
      if (cur < rt.to) gaps.push([cur, rt.to]);
      const ok = gaps.filter((g) => g[1] - g[0] >= 6);
      let okLen = 0; for (const g of ok) okLen += g[1] - g[0];
      if (ok.length && okLen >= 0.6 * (rt.to - rt.from)) {
        // split: every walker joins the clear segment its start s falls in
        cut = true; nSplit++;
        for (const g of ok) {
          const rt2 = { axis: rt.axis, fixed: lat, from: g[0], to: g[1], kind: rt.kind,
            band: rt.band || 0, ws: [], noShift: true, toward: rt.toward };
          FIN.push(rt2); queue.push(rt2);
        }
        for (const w of rt.ws) {
          let bg = ok[0], bd = 1e9;
          for (const g of ok) {
            const d = w.s < g[0] ? g[0] - w.s : w.s > g[1] ? w.s - g[1] : 0;
            if (d < bd) { bd = d; bg = g; }
          }
          w.from = bg[0]; w.to = bg[1];
          if (w.s < w.from) w.s = w.from;
          if (w.s > w.to) w.s = w.to;
        }
        continue;
      }
    }
    FIN.push({ axis: rt.axis, fixed: lat, from: rt.from, to: rt.to, kind: rt.kind,
      band: rt.band || 0, ws: rt.ws, noShift: cut, toward: rt.toward });
  }
  // ---- pass B: small items still inside a final strip: push away from the
  // road (toward the shop line), else drop them (cap 12% of crowd props) ----
  const totalProps = SITS.length + BENCH.length + PARK.length
    + foam.length + pot.length + sign.length;
  const REM_CAP = Math.ceil(totalProps * 0.12);
  let nMoved = 0, nRem = 0, nStuck = 0;
  for (const rt of FIN) {
    const latZ = rt.axis === 'z', lat = rt.fixed;
    const x0 = latZ ? rt.from : lat - 2.6, x1 = latZ ? rt.to : lat + 2.6;
    const z0 = latZ ? lat - 2.6 : rt.from, z1 = latZ ? lat + 2.6 : rt.to;
    for (const o of nearObs(x0, z0, x1, z1).slice()) {
      if (o.dead || o.syn) continue;
      if (!hits(o, latZ, lat, rt.from, rt.to, (rt.band || 0) + 0.3)) continue;
      // push: away from the road first, then toward it (never onto the road)
      const tw = rt.toward || 1;
      let moved = false;
      for (const dir of [-tw, tw]) {
        for (let t = 0.6; t <= 1.95 && !moved; t += 0.45) {
          const nx = latZ ? o.x : o.x + dir * t, nz = latZ ? o.z + dir * t : o.z;
          if (offRoad && offRoad(nx, nz) < OFF_MIN + 0.15) continue;
          if (o.ref && o.ref.side !== undefined && Math.abs(nx - 560) < 2.6) continue;
          let clash = false;
          for (const f of FIN) {        // candidate spot must clear every final strip
            const lz = f.axis === 'z';
            const ol = lz ? nz : nx, oe = lz ? o.ez : o.ex;
            const oa = lz ? nx : nz, oae = lz ? o.ex : o.ez;
            if (Math.abs(ol - f.fixed) < STRIP + (f.band || 0) + oe
              && oa + oae >= f.from && oa - oae <= f.to) { clash = true; break; }
          }
          if (clash) continue;
          for (const p of OBS) {        // and must not land on top of another item
            if (p === o || p.dead) continue;
            if (Math.abs(p.x - nx) < p.ex + o.ex + 0.05
              && Math.abs(p.z - nz) < p.ez + o.ez + 0.05) { clash = true; break; }
          }
          if (clash) continue;
          o.move(nx, nz); gAdd(o); moved = true; nMoved++;
        }
        if (moved) break;
      }
      if (!moved) {
        if (nRem < REM_CAP) { o.kill(); nRem++; }
        else nStuck++;
      }
    }
  }
  CLEAN = performance.now() - _tc0;
  N.clean = { shift: nShift, split: nSplit, moved: nMoved, removed: nRem,
    stuck: nStuck, cap: REM_CAP, ms: +CLEAN.toFixed(1) };

  // ---- motorbike swarm: rectangle loops through the hot district ----
  const LOOPS = [
    // x0, z0, x1, z1 with z0 < z1: the other way round the perimeter came out short and
    // the bikes rode one street, then jumped back to its start
    [506, -246, 630, -184], [568, -308, 692, -246],
    [444, -370, 568, -308], [630, -370, 754, -308], [506, -122, 630, -60],
  ];
  const loopPer = (L0) => 2 * ((L0[2] - L0[0]) + (L0[3] - L0[1]));
  // code111: shared result buffer — loopPos ran ~100x per frame (every swarm bike,
  // every red-light probe) and each call used to allocate a fresh 4-array.
  const _lp = [0, 0, 0, 0];
  function loopPos(L0, u) {
    const w = L0[2] - L0[0], d = L0[3] - L0[1], P = loopPer(L0);
    u = mod(u, P);
    if (u < w) { _lp[0] = L0[0] + u; _lp[1] = L0[1]; _lp[2] = 1; _lp[3] = 0; }
    else if (u < w + d) { _lp[0] = L0[2]; _lp[1] = L0[1] + (u - w); _lp[2] = 0; _lp[3] = 1; }
    else if (u < 2 * w + d) { _lp[0] = L0[2] - (u - w - d); _lp[1] = L0[3]; _lp[2] = -1; _lp[3] = 0; }
    else { _lp[0] = L0[0]; _lp[1] = L0[3] - (u - 2 * w - d); _lp[2] = 0; _lp[3] = -1; }
    return _lp;
  }
  // red lights on the loops: where along each one a lit junction lies (found on the first frames)
  let loopStops = null;
  function findStops(traffic) {
    loopStops = LOOPS.map((L0) => {
      const out = [], P = loopPer(L0), nodes = (city && city.roads && city.roads.nodes) || [];
      for (const n of nodes) {
        if (!traffic.lightsAt(n.x, n.z, 12)) continue;
        for (let u = 0; u < P; u += 1) {
          const q = loopPos(L0, u);
          if (Math.abs(q[0] - n.x) < 0.75 && Math.abs(q[1] - n.z) < 0.75) { out.push({ u, x: n.x, z: n.z }); break; }
        }
      }
      return out;
    });
  }
  // metres to the next junction showing red OR amber ahead of bike b, or -1
  // (item 4: amber far from the line = stop too; the d < 5 skip keeps bikes
  // already at/in the junction clearing it)
  function redAhead(b, L0, traffic) {
    const P = loopPer(L0), q = loopPos(L0, b.u), qx = q[2], qz = q[3];
    for (const s of loopStops[b.li]) {
      const d = mod((s.u - b.u) * b.dir, P);
      if (d < 5 || d > 28) continue;                       // under 5 m: already in it, clear the junction
      const st = traffic.lightsAt(s.x, s.z, 12, qx, qz);
      if (st === 'red' || st === 'amber') return d;
    }
    return -1;
  }
  const SW = [];
  let SWFREEZE = false;   // debug.freeze(true) halts the loops (test close-ups)
  for (let k = 0; k < 52; k++) {
    const li = k % LOOPS.length;
    SW.push({ li, u: rng() * loopPer(LOOPS[li]), dir: rng() < 0.85 ? 1 : -1,
      speed: 6.5 + rng() * 3, lane: 1.2 + rng() * 0.8,
      riders: rng() < 0.5 ? 2 : 1, x: 0, z: 0 });
  }
  // real figures for the traffic scooters next to the camera: 25_traffic.js draws
  // its riders as a capsule and a ball, fine from afar and silly from 3 m
  const RIDERS = [], RIDE_R2 = 34 * 34;
  if (CH) for (let i = 0; i < 16; i++) {
    const tpl = (rng() * lib.count) | 0, d = dressOf(tpl, 2);
    RIDERS.push({ v: null, two: false, e: cr.add({
      tpl, pose: 'drive', hat: d.hat, hatColor: pick(HELM),
      palette: d.palette || lib.randomColors(rng, { shirt: pick(SHIRT), pants: pick(PANTS), skin: pick(SKIN) }),
      mask: d.palette ? d.mask : false, dress: d.dress, scale: 0.95, x: 1e6, z: 1e6 }) });
  }
  const STROLL = [];
  // BUG.md #2: walking figures must cover 45 m (RIDERS stay 34 m — scooters ride past faster)
  const STROLL_R2 = 45 * 45;
  if (CH) for (let i = 0; i < 14; i++) {
    const tpl = (rng() * lib.count) | 0, d = dressOf(tpl, rng() < 0.25 ? 1 : 0);
    STROLL.push({ v: null, e: cr.add({
      tpl, pose: 'walk', hat: d.hat, hatColor: pick(HELM),
      palette: d.palette || lib.randomColors(rng, { shirt: pick(SHIRT), pants: pick(PANTS), skin: pick(SKIN) }),
      mask: d.palette ? d.mask : false, dress: d.dress, scale: 0.9 + rng() * 0.15, x: 1e6, z: 1e6 }) });
  }
  function strollAlong(list, d2, scan) {
    for (const r of STROLL) if (r.v && d2(r.v) > STROLL_R2 * 1.3) { r.v.rig = false; r.v = null; cr.set(r.e, 1e6, 0, 1e6, 0, 0); }
    if (scan) {
      const near = [];
      for (const p of list) { const d = d2(p); if (!p.rig && d < STROLL_R2) near.push([d, p]); }
      near.sort((a, b) => a[0] - b[0]);
      for (const [, p] of near) { const r = STROLL.find((q) => !q.v); if (!r) break; r.v = p; p.rig = true; }
    }
    for (const r of STROLL) if (r.v) {
      const p = r.v, down = p.down > 0;
      r.fall = clamp((r.fall || 0) + (down ? dtNow * 4 : -dtNow * 2), 0, 1);
      cr.setPose(r.e, p.mv > 2.4 ? 'jog' : p.mv > 0.1 ? 'walk' : 'stand');
      cr.set(r.e, p.x, 0, p.z, p.h, p.mv);
    }
  }
  let rideT = 0, dtNow = 0;
  const free = (r) => { if (r.v) { if (r.two) r.v.rig2 = false; else r.v.rig = false; r.v = null; cr.set(r.e, 1e6, 0, 1e6, 0, 0); } };
  let rideCX = 0, rideCZ = 0;   // code111: camera spot, so d2 needs no per-frame closure
  const d2 = (v) => (v.x - rideCX) ** 2 + (v.z - rideCZ) ** 2;
  function rideAlong(traffic, cp, dt) {
    const sc = traffic && traffic.scooters;
    if (!sc) return;
    rideCX = cp.x; rideCZ = cp.z;
    const shown = traffic.group.visible !== false;
    dtNow = dt;
    if (shown && traffic.peds) strollAlong(traffic.peds, d2, rideT - dt <= 0);
    for (const r of RIDERS) if (r.v && (!shown || d2(r.v) > RIDE_R2 * 1.3)) free(r);
    rideT -= dt;
    if (shown && rideT <= 0) {
      rideT = 0.2;
      const near = [];
      for (const v of sc) { const d = d2(v); if (d < RIDE_R2) near.push([d, v]); }
      near.sort((a, b) => a[0] - b[0]);
      for (const [d, v] of near) for (const two of v.r2 ? [false, true] : [false]) {
        if (two ? v.rig2 : v.rig) continue;
        let r = RIDERS.find((q) => !q.v);
        if (!r) {                                       // take the farthest one if this is clearly nearer
          for (const q of RIDERS) if (!r || d2(q.v) > d2(r.v)) r = q;
          if (d2(r.v) < d * 1.5) break;
          free(r);
        }
        r.v = v; r.two = two;
        if (two) v.rig2 = true; else v.rig = true;
      }
    }
    for (const r of RIDERS) if (r.v) {
      const v = r.v, h = v.h || 0, lz = r.two ? -0.54 : -0.15;   // on the seat of the near bike (25_traffic.js)
      cr.set(r.e, v.x + Math.sin(h) * lz, RIDER_Y + 0.09, v.z + Math.cos(h) * lz, h, v.speed || v.v || 0);
    }
  }
  let nRide = 0;
  for (const b of SW) nRide += b.riders;
  N.swarm = SW.length;
  addInst('sf', bikeBodyGeo, SW.length, colArr(SW.length, () => pick(SCOOT)));
  addInst('sw', bikeWheelGeo, SW.length, colArr(SW.length, () => 0x24262a));
  if (CH) {
    // riders in drive pose + helmet on each swarm bike (positioned per frame)
    for (const b of SW) {
      b.re = [];
      for (let r = 0; r < b.riders; r++) {
        const tpl = (rng() * lib.count) | 0, d = dressOf(tpl, 2);
        b.re.push(cr.add({
          tpl, pose: 'drive', hat: d.hat, hatColor: pick(HELM),
          palette: d.palette || lib.randomColors(rng,
            { shirt: pick(SHIRT), pants: pick(PANTS), skin: pick(SKIN) }),
          mask: d.palette ? d.mask : false, dress: d.dress,
          scale: 0.9 + rng() * 0.15,
        }));
      }
    }
  } else {
    addInst('rt', riderTorsoGeo, nRide, colArr(nRide, () => pick(SHIRT)));
    addInst('rh', riderHeadGeo, nRide, colArr(nRide, () => pick(SKIN)));
    addInst('hm', helmGeo, nRide, colArr(nRide, () => pick(HELM)));
  }

  // VIEC: "áo mưa cánh dơi" — while it rains every motorbike rider swaps to
  // the classic blue bat-wing poncho. The entry palette object is shared with
  // the spawned char (35_chars.js), so mutating it + dress() on the live char
  // recolors the rig; far impostors pick the palette up on their next bake.
  const RIDER_ES = [];
  if (CH) {
    for (const r of RIDERS) RIDER_ES.push(r.e);
    for (const r of STROLL) RIDER_ES.push(r.e);
    for (const b of SW) if (b.re) for (const e of b.re) RIDER_ES.push(e);
  }
  let rtCol0 = null;                               // original rider-torso colors
  function setPoncho(on) {
    if (CH) {
      for (const e of RIDER_ES) {
        if (!e.palette) continue;
        if (on) {
          if (!e.pal0) e.pal0 = { shirt: e.palette.shirt, pants: e.palette.pants };
          e.palette.shirt = PONCHO; e.palette.pants = PONCHO_P;
          if (e.char) e.char.dress({ shirt: PONCHO, pants: PONCHO_P });
        } else if (e.pal0) {
          e.palette.shirt = e.pal0.shirt; e.palette.pants = e.pal0.pants;
          if (e.char) e.char.dress(e.pal0);
          e.pal0 = null;
        }
      }
    } else if (W.rt) {
      if (on) {
        if (!rtCol0) rtCol0 = new Float32Array(W.rt.instanceColor.array);
        for (let i = 0; i < nRide; i++) W.rt.setColorAt(i, _c.setHex(PONCHO));
      } else if (rtCol0) {
        for (let i = 0; i < nRide; i++) W.rt.setColorAt(i, _c.fromArray(rtCol0, i * 3));
      }
      W.rt.instanceColor.needsUpdate = true;
    }
  }
  // VIEC: rain/evening state seen by the last updateCrowd frame — props and
  // ponchos only toggle when the state actually changes
  let crowdRain = false, crowdEve = false;
  // VIEC r2: solid boxes for the ice-cream carts, added/removed together with
  // the cart visibility (no invisible obstacle in daylight)
  const cartCols = [];

  // ---- per-frame animation: walk cycle, avoidance, swarm flow ----
  const slotOf = (arr) => { const m = new Map(); arr.forEach((wi, k) => m.set(wi, k)); return m; };
  const hatM = slotOf(hatSlots), capM = slotOf(capSlots);
  const maskM = slotOf(maskSlots), dressM = slotOf(dressSlots);
  // VIEC r2: umbrella holders dropped their nón lá/cap (w.hat = 0) — zero the
  // now-unused instanced slots once, or they would render at the world origin
  if (!CH) for (const w of walkers) if (w.hatOff) {
    const slot = (w.hatOff === 1 ? hatM : capM).get(w.i);
    if (slot !== undefined)
      put(w.hatOff === 1 ? W.hat : W.cap, slot, 0, -50, 0, 0, 0, 0);
  }
  // Q4 item 7: buckets are static after this build loop (nothing else ever
  // adds a key), so cache the values as a plain array — the per-frame
  // buckets.values() Map iterator was garbage every updateCrowd call.
  const buckets = new Map();
  const bucketList = [];
  for (const w of walkers) {
    const key = (w.ring ? 'r' : w.axis) + '|' + Math.round((w.ring ? w.off : w.fixed) * 2);
    let list = buckets.get(key);
    if (!list) { list = []; buckets.set(key, list); bucketList.push(list); }
    list.push(w);
  }
  const DYN = ['torso', 'head', 'legs', 'arms', 'dress', 'hat', 'cap', 'mask',
    'pole', 'basket', 'pwb', 'pww', 'sf', 'sw', 'rt', 'rh', 'hm'];
  // Q4 item 7: CH is fixed per build (const CH = !!lib above), so pick the
  // matrix-update list once instead of allocating the CH literal per frame.
  const DYN_CH = ['pole', 'basket', 'pwb', 'pww', 'sf', 'sw'];
  const dynUse = CH ? DYN_CH : DYN;
  // Q4 item 7: scratch for the run-over applyImpact record (copied into
  // state.impact synchronously by applyImpact; nothing retains it).
  const _imp = { kind: 'ped', speed: 0, x: 0, z: 0 };
  // ---- NPC reactions (feat/npc-reactions) ------------------------------------
  // Walkers within 40 m of the player react like open-world pedestrians:
  //   dodge  - a vehicle (> 4 m/s) is about to run them over (ahead within
  //            ~6 m, < 2.2 m off its path): quick sidestep clear of the path,
  //            stand and stare, then drift back onto the route;
  //   flinch - the player's horn within 14 m (crowd.honkAt from main.js H):
  //            stop, turn to look; a few shout a speech bubble;
  //   flee   - the player punches/kicks (F/G) within 12 m: run away along the
  //            route for a few seconds (cower at the route's end), then calm;
  //   watch  - police chase (2+ stars, a chaser within 40 m of the player):
  //            walkers within 25 m stop and watch.
  // Knock-downs keep the existing gate-1 mechanic below (downT/riseT); near
  // skinned rigs now visibly tip over (see after cr.update).
  // Offsets are validated against city colliders and water ONCE at trigger
  // time (never per frame); per-frame work is scalar math, no allocations.
  const REACT_R2 = 40 * 40;
  const RO = { x: 0, z: 0, h: 0 };                          // reactWalker output
  const RSTAT = { dodge: 0, flinch: 0, flee: 0, watch: 0, shout: 0, blocked: 0, train: 0 };
  const RF = { px: 0, pz: 0, vx: 0, vz: 0, spd: 0, riding: false, fight: false,
    honk: false, hx: 0, hz: 0, hr2: 0, chase: false, chaseT: 0, lastAtk: 0, shouts: 0,
    train: false };
  let honkQ = false, honkQX = 0, honkQZ = 0, honkQR = 14;
  function honkAt(x, z, r) { honkQ = true; honkQX = x; honkQZ = z; honkQR = r || 14; }
  function blockedAt(x, z) {
    if (city && typeof city.waterAt === 'function' && city.waterAt(x, z, 0)) return true;
    const cols = city && city.colliders;
    if (!cols || typeof cols.query !== 'function') return false;
    const items = cols.query(x, z, 0.8);
    if (!items) return false;
    for (let i = 0; i < items.length; i++) {
      const b = items[i];
      if (b.miny !== undefined && b.miny > 1.6) continue;       // overhead (awnings)
      if (x > b.minx - 0.3 && x < b.maxx + 0.3 && z > b.minz - 0.3 && z < b.maxz + 0.3) return true;
    }
    return false;
  }
  function reactFrame(ctx, pst, dt, px, pz, vx, vz, spd) {
    RF.px = px; RF.pz = pz; RF.vx = vx; RF.vz = vz; RF.spd = spd;
    RF.riding = !!(pst && pst.vehicle && pst.onFoot === false);
    // a new F/G swing: 30_player.js arms state.attackT (0.26 / 0.38 s) and
    // lets it decay every step, so a rise marks a fresh punch or kick
    const at = pst ? (pst.attackT || 0) : 0;
    RF.fight = !!pst && at > RF.lastAtk + 0.05;
    RF.lastAtk = at;
    RF.honk = honkQ; RF.hx = honkQX; RF.hz = honkQZ; RF.hr2 = honkQR * honkQR; honkQ = false;
    RF.shouts = 0;
    // train street: a service is on the span or less than 3 s out
    RF.train = false;
    const ttc = ctx && ctx.traffic;
    if (ttc && ttc.trainNext && ttc.trainNext('trainst') < 3) RF.train = true;
    RF.chaseT -= dt;
    if (RF.chaseT <= 0) {                                       // 2 Hz is plenty
      RF.chaseT = 0.5; RF.chase = false;
      const pol = ctx && ctx.police, ch = pol && pol._chasers;
      if (pst && ch && (pol.stars || 0) >= 2) {
        for (let i = 0; i < ch.length; i++) {
          const c = ch[i];
          if (c.mode !== 'out' && (c.x - px) * (c.x - px) + (c.z - pz) * (c.z - pz) < 1600) { RF.chase = true; break; }
        }
      }
    }
  }
  function startState(w, st, dur) { w.rs = st; w.rt = 0; w.rdur = dur; }
  function reactWalker(w, x, z, h, dt) {
    if (w.bp === undefined) w.bp = w.e ? w.e.pose : 'walk';     // route pose to return to
    const fx = Math.sin(h), fz = Math.cos(h);                   // route forward
    const lx = Math.cos(h), lz = -Math.sin(h);                  // route lateral
    const dxp = x - RF.px, dzp = z - RF.pz;
    const d2 = dxp * dxp + dzp * dzp;
    let trig = false;
    // flee (highest priority): a punch / kick within 12 m
    if (RF.fight && d2 < 144 && w.rs !== 3) {
      startState(w, 3, 3.5 + rng() * 1.5); RSTAT.flee++; trig = true;
      if (w.speed > 0.05 && w.kind !== 'stand') {
        if (dxp * fx + dzp * fz < 0) w.dir = -w.dir;            // run AWAY along the route
        w.rk = 3.6 / Math.max(0.6, w.speed);                    // ~3.6 m/s
      } else w.rk = 0;                                          // stand-ins cower
      w.lt = 0; w.lft = 0;
    }
    // train street (z -690..-990): a service is coming — everyone by the rails
    // edges back onto their own side and stands until it has gone. w.tr marks
    // the state so the release branch can undo it exactly once.
    if (RF.train && z < -690 && z > -990 && Math.abs(x - 560) < 6 && w.rs !== 3) {
      if (!w.tr) {
        w.tr = 1;
        if (w.rs === 0 || w.rs === 4) { startState(w, 1, 30); w.rk = 0; RSTAT.train++; trig = true; }
        // back off the rails, but never shove peds into the house fronts flanking
        // the street: try 0.9 m, then smaller steps, and stand put as a last resort
        // the applied offset is world ±x for every axis-'x' walker in this zone,
        // so test the same world direction (lx/lz would flip with the heading)
        const sgn = x < 560 ? -1 : 1;
        let twx = 0;
        for (const m of [0.9, 0.55, 0.25]) {
          if (!blockedAt(x + sgn * m, z)) { twx = sgn * m; break; }
        }
        w.twx = twx;
      }
      w.rt = Math.min(w.rt, 28);                                 // never time out mid-service
      const wx = w.twx || 0;
      w.lt = wx * lx; w.lft = wx * fx;
    } else if (w.tr) {
      w.tr = 0;
      if (w.rs === 1) { w.rs = 0; w.rk = 1; }
      w.lt = 0; w.lft = 0;
    }
    // dodge: a vehicle is about to plough through. LOI #33: threshold lowered
    // 4 -> 1.5 m/s so crawling traffic (market street, queue creep) still makes
    // peds step aside; the look-ahead 6 + spd*0.15 still leaves 4+ s of reaction
    // at 1.5 m/s. Peds walled in on both sides stay put (see blocked comment).
    if (!trig && RF.riding && RF.spd > 1.5 && w.rs !== 3 && w.rs !== 1) {
      const ivx = RF.vx / RF.spd, ivz = RF.vz / RF.spd;
      const along = dxp * ivx + dzp * ivz;                     // metres ahead of the vehicle
      const lat = dxp * ivz - dzp * ivx;                         // signed distance off the path
      if (along > 0 && along < 6 + RF.spd * 0.15 && Math.abs(lat) < 2.2) {
        trig = true;
        let side = lat >= 0 ? 1 : -1;
        if (Math.abs(lat) < 0.2) side = rng() < 0.5 ? 1 : -1;
        let ok = false;
        for (let t = 0; t < 2 && !ok; t++, side = -side) {
          const m = Math.min(2.6, 2.4 - lat * side);             // clear 2.4 m of the path
          const Dx = side * m * ivz, Dz = -side * m * ivx;
          const a = Dx * lx + Dz * lz, b = Dx * fx + Dz * fz;
          if (!blockedAt(x + lx * a + fx * b, z + lz * a + fz * b)) {
            w.lt = a; w.lft = b; ok = true;
          }
        }
        // Only enter the dodge state when a clear lateral lane was actually found.
        // startState(w,1) with w.lt still 0 flags the ped "dodged" while it never moves
        // sideways, so a vehicle clips it (regress bug 1: dodged:true, lat:0, run over).
        // A ped walled in on both sides is NOT dodging - leave it on its route (rk left
        // untouched, so it is never counted a dodger it cannot serve) and just log blocked.
        if (ok) { startState(w, 1, 1.4 + rng() * 0.6); w.rk = 0; RSTAT.dodge++; }
        else RSTAT.blocked++;                                    // no clear lane: not a dodge
      }
    }
    // flinch at the horn
    if (!trig && RF.honk && w.rs === 0) {
      const hx = x - RF.hx, hz = z - RF.hz;
      if (hx * hx + hz * hz < RF.hr2) {
        trig = true;
        startState(w, 2, 0.8 + rng() * 0.9); w.rk = 0; RSTAT.flinch++;
        if (RF.shouts < 2 && rng() < 0.4 && shout(w)) { RF.shouts++; RSTAT.shout++; }
      }
    }
    // watch a police chase
    if (!trig && RF.chase && w.rs === 0 && d2 < 625) {
      startState(w, 4, 2 + rng() * 2); w.rk = 0; RSTAT.watch++;
    }
    // ---- progress / calm down ----
    if (w.rs !== 0) {
      w.rt += dt;
      if (w.rs === 4 && RF.chase && w.rt > w.rdur - 0.2) w.rt = w.rdur - 0.2;   // keep watching
      if (w.rt >= w.rdur) { w.rs = 0; w.rk = 1; w.lt = 0; w.lft = 0; }
    }
    // ease offsets: snappy sidestep, slow drift back onto the route
    const k = 1 - Math.exp(-(w.rs === 1 ? 12 : 1.6) * dt);
    w.lo += (w.lt - w.lo) * k; w.lf += (w.lft - w.lf) * k;
    if (w.rs === 0 && Math.abs(w.lo) < 0.01 && Math.abs(w.lf) < 0.01) { w.lo = 0; w.lf = 0; }
    RO.x = x + lx * w.lo + fx * w.lf;
    RO.z = z + lz * w.lo + fz * w.lf;
    // heading: stare at the player (dodge after the hop, flinch, watch);
    // cowering fleers turn their back
    let hh = h;
    if ((w.rs === 1 && w.rt > 0.3) || w.rs === 2 || w.rs === 4) hh = Math.atan2(RF.px - RO.x, RF.pz - RO.z);
    else if (w.rs === 3 && w.rk === 0) hh = Math.atan2(dxp, dzp);
    RO.h = hh;
    if (CH && w.e) {
      const want = w.rs === 3 ? (w.rk > 0.05 ? 'run' : 'crouch')
        : w.rs === 1 ? (w.rt < 0.35 ? 'jog' : 'stand')
        : (w.rs === 2 || w.rs === 4) ? 'stand' : w.bp;
      if (w.e.pose !== want) cr.setPose(w.e, want);
    }
  }
  // speech bubbles: a pool of 3 sprites, created on the first shout
  const SHOUTS = [['Bấm còi gì lắm thế!', 'Stop honking!'], ['Từ từ thôi!', 'Easy there!'],
    ['Đi đứng kiểu gì vậy?!', 'Who taught you to ride?!'], ['Ồn quá!', 'So loud!']];
  const bubbles = [];
  function shout(w) {
    if (typeof document === 'undefined') return false;
    if (!bubbles.length) {
      for (let i = 0; i < 3; i++) {
        const c = document.createElement('canvas'); c.width = 256; c.height = 96;
        const tex = new THREE.CanvasTexture(c);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true, depthWrite: false, transparent: true }));
        sp.scale.set(2.2, 0.82, 1); sp.visible = false; sp.renderOrder = 10;   // depth-tested (hidden by walls), drawn after opaque
        group.add(sp);
        bubbles.push({ sp, c, tex, t: 0, w: null });
      }
    }
    let b = null;
    for (let i = 0; i < bubbles.length; i++) if (bubbles[i].t <= 0) { b = bubbles[i]; break; }
    if (!b) return false;
    const line = SHOUTS[(rng() * SHOUTS.length) | 0];
    const g = b.c.getContext('2d');
    g.clearRect(0, 0, 256, 96);
    g.fillStyle = 'rgba(255,255,255,0.94)'; g.strokeStyle = '#222'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(14, 4); g.lineTo(242, 4); g.lineTo(252, 14); g.lineTo(252, 66); g.lineTo(242, 76);
    g.lineTo(140, 76); g.lineTo(128, 92); g.lineTo(116, 76); g.lineTo(14, 76); g.lineTo(4, 66); g.lineTo(4, 14);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1a1a1a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 24px sans-serif'; g.fillText(line[0], 128, 30);
    g.font = '16px sans-serif'; g.fillStyle = '#555'; g.fillText(line[1], 128, 57);
    b.tex.needsUpdate = true;
    b.t = 2.2; b.w = w; b.sp.visible = true;
    return true;
  }
  // bubbles fade out between 22 and 30 m from the camera (hidden beyond)
  function updateBubbles(dt, cam) {
    for (let i = 0; i < bubbles.length; i++) {
      const b = bubbles[i];
      if (b.t <= 0) continue;
      b.t -= dt;
      if (b.t <= 0 || !b.w || b.w.downT > 0) { b.t = 0; b.sp.visible = false; continue; }
      b.sp.position.set(b.w.cx, (b.w.y0 || 0) + 2.2 * b.w.sc, b.w.cz);
      let a = Math.min(1, b.t * 2.5);
      if (cam) {
        const dx = b.w.cx - cam.x, dz = b.w.cz - cam.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        a *= d >= 30 ? 0 : d <= 22 ? 1 : (30 - d) / 8;
      }
      b.sp.material.opacity = a;
      b.sp.visible = a > 0.01;
    }
  }
  const debugShout = () => { let n = 0; for (const b of bubbles) if (b.t > 0) n++; return n; };

  let T = 0, nearTick = 0, perfA;   // perfA: cached perf addon (quality gate below)
  function updateCrowd(dt, ctx) {
    T += dt;
    // same-band neighbours too close: the trailing one eases off (no overlap).
    // code111: this O(n^2) pass over ~1300 peds only feeds a soft speed flag,
    // so on Low/Auto it runs every other frame — the flag then lives one extra
    // frame, which at walking speed nobody can see. Med and High keep the
    // per-frame pass so their pictures stay pixel-identical to the old build.
    if (perfA === undefined && ctx && ctx.addons) perfA = ctx.addons.find(a => a && a.id === 'perf') || null;
    if (!perfA || (perfA.quality !== 'low' && perfA.quality !== 'auto') || nearTick++ % 2 === 0) {
      for (let bi = 0; bi < bucketList.length; bi++) {
        const list = bucketList[bi];
        for (let a = 0; a < list.length; a++) {
          const wa = list[a];
          wa.slow = 1;
          for (let b = a + 1; b < list.length; b++) {
            const wb = list[b];
            if (wa.dir !== wb.dir) continue;
            const sa = wa.ring ? wa.th : wa.s, sb = wb.ring ? wb.th : wb.s;
            if (Math.abs(sa - sb) < (wa.ring ? 0.02 : 0.85)) wa.slow = 0.35;
          }
        }
      }
    }
    const pp = ctx && ctx.player ? ctx.player.group.position : null;
    // --- gate-1: player running peds over (on foot or in a vehicle) ---
    const pst = ctx && ctx.player ? ctx.player.state : null;
    let pHit = false, ppx = 0, ppz = 0, pvx = 0, pvz = 0, pspd = 0,
      knockR = 0, flingK = 0, downBase = 0;
    if (pst && pst.onFoot === false && pst.vehicle && pst.vehicle.state) {
      const vst = pst.vehicle.state;
      ppx = pst.x; ppz = pst.z; pvx = vst.vx || 0; pvz = vst.vz || 0;
      pspd = pst.speed || Math.hypot(pvx, pvz);
      knockR = (pst.vehicle.dims ? pst.vehicle.dims.r : 0.6) + 0.55;
      flingK = 0.5; downBase = 2.6; pHit = pspd > 1.4 && !inAir(pst);   // ~3 s on the ground
    } else if (pst) {
      ppx = pst.x; ppz = pst.z; pvx = pst.vx || 0; pvz = pst.vz || 0;
      pspd = Math.max(pst.speed || 0, Math.hypot(pvx, pvz));
      knockR = 0.8; flingK = 0.32; downBase = 0.8; pHit = pspd > 3.2;
    }
    reactFrame(ctx, pst, dt, ppx, ppz, pvx, pvz, pspd);
    // GOPY: late-night thinning — 23:00–05:00 most peds are home, the streets
    // shouldn't be as crowded as noon. Deterministic per-walker subset (hash of
    // w.i) so the same peds vanish every frame; street vendors (vend) and push
    // carts keep working — xiên que sellers ARE the 3 AM crowd.
    const hr = ctx && ctx.state ? (6 + (ctx.state.dayT || 0) * 24) % 24 : 12;
    const keepPct = hr >= 23 || hr < 4 ? 0.16 : hr < 5 ? 0.38 : 1;
    const thinned = keepPct < 1;
    // VIEC: rain + hour-window gates (see the populate block above)
    const rainy = !!(ctx && ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining());
    const inWin = (win) => hr >= win[0] && hr < win[1];
    if (rainy !== crowdRain) {
      crowdRain = rainy;
      W.umb.visible = rainy;             // umbrellas + vendor tarps
      W.tarp.visible = rainy;
      setPoncho(rainy);                  // áo mưa cánh dơi on the riders
      // VIEC r3: holders switch to the one-arm umbrella-grip pose (right arm
      // only, legs keep walking); w.bp feeds reactFrame's return-to-pose
      if (CH) for (const w of walkers)
        if (w.umbI !== undefined && w.e) {
          w.bp = rainy ? 'umb' : (w.pose0 || w.bp);
          cr.setPose(w.e, w.bp);
        }
    }
    const eveOn = hr >= 19 && hr < 22;   // evening lake life (carts, balloons, couples)
    if (eveOn !== crowdEve) {
      crowdEve = eveOn;
      W.cart.visible = eveOn;
      W.balloon.visible = eveOn;
      if (W.iceSign) W.iceSign.visible = eveOn;
      // VIEC r2: cart collider lives only while the carts are visible
      // (19–22 h) — no invisible obstacle in daylight. VIEC r3: named 'xe kem',
      // rotated half-extents follow the cart heading (0.38 half-wide × 0.62
      // half-long), and the cart appearing on top of the player pushes them out.
      if (city && city.colliders) {
        while (cartCols.length) city.colliders.remove(cartCols.pop());
        if (eveOn) for (const c of iceV) {
          const ca = Math.cos(c.h || 0), sa = Math.sin(c.h || 0);
          const ex = Math.abs(ca) * 0.38 + Math.abs(sa) * 0.62;
          const ez = Math.abs(sa) * 0.38 + Math.abs(ca) * 0.62;
          const it = city.colliders.add(
            { x: c.x - ex, y: 0, z: c.z - ez },
            { x: c.x + ex, y: 1.10, z: c.z + ez });
          if (it) it.name = 'xe kem';
          cartCols.push(it);
          // push the player (on foot or riding) out of the new cart
          const dx = ppx - c.x, dz = ppz - c.z;
          if (Math.abs(dx) < ex + 0.45 && Math.abs(dz) < ez + 0.45 && pst) {
            const px2 = ex + 0.46, pz2 = ez + 0.46;
            const ox = px2 - Math.abs(dx), oz = pz2 - Math.abs(dz);
            if (ox < oz) ppx = c.x + (dx < 0 ? -px2 : px2);
            else ppz = c.z + (dz < 0 ? -pz2 : pz2);
            if (pst.onFoot === false && pst.vehicle && pst.vehicle.group) {
              pst.vehicle.group.position.x = ppx;
              pst.vehicle.group.position.z = ppz;
              pst.vehicle.state.x = ppx; pst.vehicle.state.z = ppz;
            } else { pst.x = ppx; pst.z = ppz; }
          }
        }
      }
      for (const s of WSITS) {
        s.on = eveOn;
        if (CH) {
          if (eveOn) cr.set(s.e, s.x, s.sy - SEAT_DROP, s.z, s.h, 0);
          else cr.set(s.e, 1e6, 0, 1e6, 0, 0);
        } else {
          const y = eveOn ? 0 : -50;
          put(W.sitT, s.k, s.x, y, s.z, 0, s.h, 1);
          put(W.sitH, s.k, s.x, y, s.z, 0, s.h, 1);
          put(W.sitL, s.k, s.x, y, s.z, 0, s.h, 1);
          if (s.hi >= 0) put(W.sitHat, s.hi, s.x, y, s.z, 0, s.h, 1);
        }
      }
      if (!CH) {
        W.sitT.instanceMatrix.needsUpdate = true;
        W.sitH.instanceMatrix.needsUpdate = true;
        W.sitL.instanceMatrix.needsUpdate = true;
        if (W.sitHat) W.sitHat.instanceMatrix.needsUpdate = true;
      }
    }
    let vI = 0, pI = 0;
    for (const w of walkers) {
      if ((thinned && w.kind !== 'vend' && w.kind !== 'push' &&
          ((w.i * 2654435761) >>> 0) % 100 >= keepPct * 100) ||
          (w.win && !inWin(w.win)) || (w.rain && !rainy)) {
        // park the hidden ped: skinned rig far away, instanced slots zeroed,
        // excluded from debug near/nearest counts, shout bubble cleared
        if (CH) {
          if (w.e) cr.set(w.e, 1e6, 0, 1e6, 0, 0);
        } else {
          // instanced fallback: W.* only exist when CH is false
          put(W.torso, w.i, 0, -50, 0, 0, 0, 0);
          put(W.head, w.i, 0, -50, 0, 0, 0, 0);
          put(W.legs, w.i * 2, 0, -50, 0, 0, 0, 0);
          put(W.legs, w.i * 2 + 1, 0, -50, 0, 0, 0, 0);
          put(W.arms, w.i * 2, 0, -50, 0, 0, 0, 0);
          put(W.arms, w.i * 2 + 1, 0, -50, 0, 0, 0, 0);
          if (w.dress) put(W.dress, dressM.get(w.i), 0, -50, 0, 0, 0, 0);
          if (w.hat === 1) put(W.hat, hatM.get(w.i), 0, -50, 0, 0, 0, 0);
          else if (w.hat === 2) put(W.cap, capM.get(w.i), 0, -50, 0, 0, 0, 0);
          if (w.mask) put(W.mask, maskM.get(w.i), 0, -50, 0, 0, 0, 0);
        }
        // an umbrella in hand must not stay hanging where the ped vanished
        if (rainy && W.umb && w.umbI !== undefined)
          put(W.umb, w.umbI, 0, -50, 0, 0, 0, 0);
        for (const b of bubbles) if (b.w === w) { b.t = 0; b.sp.visible = false; }
        w.cx = undefined; w.cz = undefined;
        continue;
      }
      // knocked-down / getting-up state machine (skips normal locomotion)
      let wDown = false;
      if (w.downT > 0 || w.riseT >= 0) {
        wDown = true;
        if (w.downT > 0) {
          w.downT -= dt;
          w.ox += w.kvx * dt; w.oz += w.kvz * dt;
          w.kvx *= 0.86; w.kvz *= 0.86;
          w.fall = Math.min(1, (w.fall || 0) + dt * 5);
          if (w.downT <= 0) { w.downT = 0; w.riseT = 0; }
        } else {
          w.riseT = Math.min(1, w.riseT + dt * 2.6);
          w.fall = 1 - w.riseT;
          const k = 1 - w.riseT; w.ox *= k; w.oz *= k;
          if (w.riseT >= 1) { w.riseT = -1; w.fall = 0; w.ox = 0; w.oz = 0; w.kvx = 0; w.kvz = 0; }
        }
      }
      let x, z, h;
      if (w.ring) {
        const a = 260 + w.off, b = 220 + w.off;
        x = Math.cos(w.th) * a; z = Math.sin(w.th) * b;
        const tx = -Math.sin(w.th) * a, tz = Math.cos(w.th) * b;
        h = Math.atan2(tx * w.dir, tz * w.dir);
        if (w.jogLoop) { if (!wDown) w.th = mod(w.th + w.dir * w.speed * dt / 240, TAU); }
        else {
          if (w.th > w.to) { w.th = w.to; w.dir = -1; }
          if (w.th < w.from) { w.th = w.from; w.dir = 1; }
          if (!wDown) w.th += w.dir * w.speed * (w.slow || 1) * w.rk * dt / 240;
        }
      } else {
        if (w.kind !== 'stand' && !wDown) {
          w.s += w.dir * w.speed * (w.slow || 1) * (w.flee || 1) * w.rk * dt;
          // a fleeing walker cowers at the end of its route (never turns back
          // toward the trouble); everyone else bounces as before
          if (w.s > w.to) { w.s = w.to; if (w.rs === 3) w.rk = 0; else w.dir = -1; }
          if (w.s < w.from) { w.s = w.from; if (w.rs === 3) w.rk = 0; else w.dir = 1; }
        }
        x = w.axis === 'z' ? w.s : w.fixed;
        z = w.axis === 'z' ? w.fixed : w.s;
        h = w.axis === 'z' ? (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2)
          : (w.dir > 0 ? 0 : Math.PI);
        if (w.kind === 'stand') {
          if (w.faceLake) h = Math.atan2(-x, -z);
          else if (w.faceX !== undefined) h = Math.atan2(w.faceX - x, w.faceZ - z);
        }
      }
      // NPC reactions (near the player only): offsets + heading override
      if (!wDown && (w.rs !== 0 || w.lo !== 0 || w.lf !== 0 || w.tr ||
          (RF.train && z < -690 && z > -990 && Math.abs(x - 560) < 6) ||
          (pst && (x - ppx) * (x - ppx) + (z - ppz) * (z - ppz) < REACT_R2))) {
        reactWalker(w, x, z, h, dt);
        x = RO.x; z = RO.z; h = RO.h;
      }
      // step aside for the player; bolt when he charges in (a downed ped doesn't)
      if (pp && !wDown) {
        const dx = pp.x - x, dz = pp.z - z;
        const d = Math.hypot(dx, dz);
        w.flee = 1;
        if (d < 5.5 && d > 0.001) {
          const fx = Math.sin(h), fz = Math.cos(h);
          const dot = dx * fx + dz * fz;
          const px = dx - fx * dot, pz = dz - fz * dot;
          const pl = Math.hypot(px, pz);
          if (pl > 0.05) {
            const push = ((5.5 - d) / 5.5) * 0.7;
            x += (px / pl) * push; z += (pz / pl) * push;
          }
          if (d < 2.6 && w.kind !== 'stand') w.flee = 1.7;
        }
      }
      // VIEC r2: walking pedestrians detour around the ice-cream carts (only
      // while the carts are out, 19–22 h — the push itself is visual)
      if (crowdEve && !wDown && w.kind === 'walk') {
        for (let ci = 0; ci < iceV.length; ci++) {
          const c = iceV[ci];
          const cdx = x - c.x, cdz = z - c.z;
          const cd2 = cdx * cdx + cdz * cdz;
          if (cd2 < 1.21 && cd2 > 0.0001) {
            const cd = Math.sqrt(cd2), k = (1.1 - cd) / 1.1 / cd;
            x += cdx * k; z += cdz * k;
          }
        }
      }
      if (wDown) { x += (w.ox || 0); z += (w.oz || 0); }
      // run-over detection: a fast player (on foot or vehicle) plowing into this
      // ped knocks them down + flings them and fires the 'ped' impact contract
      // (camera shake / heat / sound — applyImpact throttles so a pile-up counts once)
      if (!wDown && pHit) {
        const hx = x - ppx, hz = z - ppz;
        if (hx * hx + hz * hz < knockR * knockR) {
          w.downT = downBase + rng() * 0.9; w.riseT = -1; w.fall = 0;
          w.ox = 0; w.oz = 0;
          const fl = clamp(pspd * flingK, 1.0, 7.5);
          let fdx = pvx, fdz = pvz; const fl2 = Math.hypot(fdx, fdz);
          if (fl2 < 0.05) { fdx = -hx; fdz = -hz; const t2 = Math.hypot(fdx, fdz) || 1; fdx /= t2; fdz /= t2; }
          else { fdx /= fl2; fdz /= fl2; }
          w.kvx = fdx * fl + (rng() - 0.5) * 1.1;
          w.kvz = fdz * fl + (rng() - 0.5) * 1.1;
          wDown = true;
          _imp.speed = pspd; _imp.x = x; _imp.z = z;
          applyImpact(ctx, pst, _imp);
        }
      }
      // 'tai' (dưỡng sinh) never travels: they stand on the promenade and
      // practise slowly raising/lowering their arms (own 'tai' pose clip)
      const moving = w.kind !== 'stand' && w.kind !== 'tai' && !wDown && w.rk > 0.05;
      w.ph += (moving ? w.freq * (w.kind === 'jog' ? 1.25 : 1) : 0.6) * dt;
      const rx = Math.cos(h), rz = -Math.sin(h);
      const pS = w.sc, pB = w.y0 || 0;   // prop anchors for vend/push (both modes)
      if (wDown && !CH) {
        // knocked down: body tipped over, low to the ground at the flung offset
        const s = w.sc, i = w.i, tilt = (w.fall || 0) * 1.5;
        const ly = 0.19 * s, fx = Math.sin(h), fz = Math.cos(h);
        const hx2 = x + fx * 0.16 * s, hz2 = z + fz * 0.16 * s;
        put(W.torso, i, x, ly + 0.03, z, tilt, h, s);
        put(W.head, i, hx2, ly + 0.05, hz2, tilt, h, s);
        put(W.legs, i * 2, x - fx * 0.10 * s, 0.07 * s, z - fz * 0.10 * s, tilt * 0.5 + 0.25, h, s);
        put(W.legs, i * 2 + 1, x - fx * 0.10 * s, 0.07 * s, z - fz * 0.10 * s, -tilt * 0.5 - 0.25, h, s);
        put(W.arms, i * 2, x + rx * 0.22 * s, ly, z + rz * 0.22 * s, -0.5 + tilt * 0.4, h, s);
        put(W.arms, i * 2 + 1, x - rx * 0.22 * s, ly, z - rz * 0.22 * s, 0.5 - tilt * 0.4, h, s);
        if (w.dress) put(W.dress, dressM.get(i), x, ly, z, tilt, h, s);
        if (w.hat === 1) put(W.hat, hatM.get(i), hx2, ly + 0.05, hz2, tilt, h, s);
        else if (w.hat === 2) put(W.cap, capM.get(i), hx2, ly + 0.05, hz2, tilt, h, s);
        if (w.mask) put(W.mask, maskM.get(i), hx2, ly + 0.05, hz2, tilt, h, s);
      } else if (CH) {
        // real rig: the clip supplies bob/stride; we only feed position +
        // world speed (mps) so playbackRate kills foot-slide
        cr.set(w.e, x, w.y0 || 0, z, h,
          moving ? w.speed * (w.slow || 1) * (w.flee || 1) * w.rk
            : (w.rs === 1 && w.rt < 0.35 ? 3 : 0));   // quick sidestep stride
        // VIEC r2: the whole dưỡng sinh row shares ONE clip phase — every
        // TaiChi-clipped walker is rewound to the global T so they move in sync
        if (w.kind === 'tai' && w.e && w.e.char) {
          const a = w.e.char.action;
          if (a && a.getClip && a.getClip().name.indexOf('TaiChi') === 0)
            a.time = T % a.getClip().duration;
        }
      } else {
      const sw = moving ? (w.kind === 'jog' ? 0.75 : w.kind === 'vend' ? 0.3 : 0.55) : 0;
      const swing = Math.sin(w.ph) * sw;
      const bob = (moving ? Math.abs(Math.sin(w.ph)) * 0.035 * w.sc
        : Math.sin(T * 1.6 + w.ph) * 0.008) + (w.y0 || 0);
      const s = w.sc, i = w.i;
      put(W.torso, i, x, bob, z, 0, h, s);
      put(W.head, i, x, bob, z, 0, h, s);
      // legGeo pivots at the hip (top at y=0), so the instance sits at hip
      // height — placing it at bob buried both legs under the ground plane
      // VIEC r2: 'tai' stands with legs wide apart (no stride — they practise
      // slowly raising/lowering both arms, one shared phase for the whole row)
      const lg = w.kind === 'tai' ? 0.17 : 0.09;
      put(W.legs, i * 2, x + rx * lg * s, 0.80 * s + bob, z + rz * lg * s, swing, h, s);
      put(W.legs, i * 2 + 1, x - rx * lg * s, 0.80 * s + bob, z - rz * lg * s, -swing, h, s);
      // pushers hold the bars: both arms forward, right arm shifted toward the
      // bike (on their right) instead of swinging
      const push = w.kind === 'push';
      const taiS = w.kind === 'tai' ? 0.5 - 0.5 * Math.cos(T * Math.PI / 3) : 0;
      const aL = push ? -0.5 : w.kind === 'vend' ? -0.35 : w.kind === 'tai' ? -(0.2 + 1.1 * taiS) : -swing * 0.85;
      const aR = push ? -0.55 : w.kind === 'vend' ? swing * 0.85 : w.kind === 'tai' ? -(0.2 + 1.1 * taiS) : swing * 0.85;
      const ar = push ? 0.30 : 0.23;
      put(W.arms, i * 2, x + rx * 0.23 * s, 1.32 * s + bob, z + rz * 0.23 * s, aL, h, s);
      put(W.arms, i * 2 + 1, x - rx * ar * s, 1.32 * s + bob, z - rz * ar * s, aR, h, s);
      if (w.dress) put(W.dress, dressM.get(i), x, bob, z, 0, h, s);
      if (w.hat === 1) put(W.hat, hatM.get(i), x, bob, z, 0, h, s);
      else if (w.hat === 2) put(W.cap, capM.get(i), x, bob, z, 0, h, s);
      if (w.mask) put(W.mask, maskM.get(i), x, bob, z, 0, h, s);
      }
      if (w.kind === 'vend') {
        // pole along the walk, a basket at each end (the pole shape already sits
        // at shoulder height); all of it drops when the vendor is knocked down
        put(W.pole, vI, x, wDown ? pB - 1.3 * pS : pB, z, 0, h, pS);
        for (let q = 0; q < 2; q++) {
          const o = (q ? -0.85 : 0.85) * pS;
          put(W.basket, vI * 2 + q, x + Math.sin(h) * o, wDown ? 0.12 * pS + pB : 0.75 * pS + pB + (moving ? Math.sin(w.ph * 2 + q) * 0.02 : 0),
            z + Math.cos(h) * o, 0, h, pS);
        }
        // VIEC: while it rains the vendor throws a tarp (bạt) over the cart
        if (rainy && !wDown)
          put(W.tarp, vI, x - Math.sin(h) * 0.2, pB + 2.05 * pS, z - Math.cos(h) * 0.2, 0.06, h, pS);
        vI++;
      }
      if (w.kind === 'push') {
        // bike on the pusher's RIGHT (local -x), at arm's length; scale 1.0 so
        // the bar height matches the pushbike grip pose at every walker height
        const d = 0.42;   // matches PUSH_D in 35_chars pushGrip
        const bx = x - rx * d, bz = z - rz * d;
        put(W.pwb, pI, bx, 0, bz, 0, h, 1);
        // front/rear wheels as separate instances (bike-local z ±0.52), spun by
        // travel so the valve weights read as rotation; upright, never sinking
        if (w.spin === undefined) w.spin = 0;
        if (moving) w.spin += w.speed * (w.slow || 1) * (w.rk || 1) * dt / 0.28;
        const sh = Math.sin(h), ch2 = Math.cos(h);
        for (let q = 0; q < 2; q++) {
          const o = q ? -0.52 : 0.52;
          put(W.pww, pI * 2 + q, bx + sh * o, 0.28, bz + ch2 * o, w.spin, h, 1);
        }
        pI++;
      }
      // VIEC: umbrella over the shoulder while it rains (canopy tilt wobbles
      // with the walk phase; dropped out of sight when the ped is knocked down)
      if (rainy && w.umbI !== undefined) {
        if (wDown) put(W.umb, w.umbI, 0, -50, 0, 0, 0, 0);
        else {
          // VIEC r3: instance origin sits AT the right hand (local -0.20, 1.30,
          // +0.26 — matches the umbGrip wrist target); the shaft (local
          // -0.70..+0.30) runs through the fist, canopy apex ~1.83 m covers head
          const ux = x + pS * (-0.20 * rx - 0.26 * rz);
          const uz = z + pS * (0.26 * rx - 0.20 * rz);
          put(W.umb, w.umbI, ux, 1.34 * pS + pB + Math.sin(w.ph * 0.5) * 0.02,
            uz, 0.10 + Math.sin(w.ph * 0.31) * 0.03, h + 0.2, pS);
        }
      }
      w.cx = x; w.cz = z;
    }
    let rI = 0;
    for (let k = 0; k < SW.length; k++) {
      const b = SW[k];
      const L0 = LOOPS[b.li];
      const tr = ctx && ctx.traffic;
      if (!loopStops && tr && tr.lightsAt) findStops(tr);
      const red = loopStops ? redAhead(b, L0, tr) : -1, stopAt = 7 + (k % 5) * 2.2;
      const want = red < 0 ? b.speed : red <= stopAt + 1 ? 0 : Math.min(b.speed, (red - stopAt) * 1.2);
      b.cur = b.cur === undefined ? b.speed : b.cur + (want - b.cur) * Math.min(1, dt * (want < b.cur ? 6 : 1.8));
      if (want === 0 && b.cur < 0.3) b.cur = 0;
      if (!SWFREEZE) b.u = mod(b.u + b.dir * b.cur * dt, loopPer(L0));
      const q = loopPos(L0, b.u);
      const h = Math.atan2(q[2] * b.dir, q[3] * b.dir);
      const rx = Math.cos(h), rz = -Math.sin(h);
      const x = q[0] + rx * b.lane * b.dir, z = q[1] + rz * b.lane * b.dir;
      put(W.sf, k, x, 0, z, 0, h, 1);
      put(W.sw, k, x, 0, z, 0, h, 1);
      for (let r = 0; r < b.riders; r++) {
        const lz = r === 0 ? 0.05 : -0.42;
        const px2 = x + Math.sin(h) * lz, pz2 = z + Math.cos(h) * lz;
        if (CH) cr.set(b.re[r], px2, RIDER_Y, pz2, h, b.cur);
        else {
          put(W.rt, rI, px2, 0, pz2, 0, h, 1);
          put(W.rh, rI, px2, 0, pz2, 0, h, 1);
          put(W.hm, rI, px2, 0, pz2, 0, h, 1);
        }
        rI++;
      }
      b.x = x; b.z = z;
    }
    // near-camera skinned selection + clip stepping (CharRenderer)
    if (CH) {
      const cp = ctx && ctx.camera ? ctx.camera.position : (pp || null);
      if (cp) rideAlong(ctx.traffic, cp, dt);
      cr.update(dt, cp ? cp.x : 0, cp ? cp.z : 0, 40 + RIDERS.length + STROLL.length, ctx && ctx.camera);
      for (const r of STROLL) if ((r.fall > 0 || r.tilted) && r.e.char) {
        const g = r.e.char.group;
        if (g.rotation.order !== 'YXZ') g.rotation.order = 'YXZ';
        g.rotation.x = -(r.fall || 0) * 1.45; r.tilted = r.fall > 0;
      }
      // knocked-down walkers: tip the near skinned rig onto its back (the
      // CharRenderer only writes position + yaw, so pitch is ours to set)
      for (let k = 0; k < walkers.length; k++) {
        const w = walkers[k];
        if (!(w.fall > 0) && !w.tilted) continue;
        const c = w.e && w.e.char;
        if (!c) continue;
        const g = c.group;
        if (g.rotation.order !== 'YXZ') g.rotation.order = 'YXZ';
        g.rotation.x = -(w.fall || 0) * 1.45;
        w.tilted = (w.fall || 0) > 0;
      }
    }
    // cafe sitters edge back from the rails while a train is coming (train
    // street); writes stop once everyone is back home so idle frames cost 8 compares
    let sitMoved = false;
    for (const s of TSITS) {
      if (s.dead) continue;               // dropped by the sidewalk-clearing pass
      const ro = s.ro || 0;
      if (!RF.train && ro === 0) continue;
      const tgt = RF.train ? s.side * 0.55 : 0;
      const nro = ro + (tgt - ro) * (1 - Math.exp(-6 * dt));
      s.ro = Math.abs(tgt - nro) < 0.003 ? tgt : nro;
      sitMoved = true;
      if (CH) cr.set(s.e, s.x + s.ro, s.sy - SEAT_DROP, s.z, s.h, 0);
      else {
        setInst(W.sitT, s.k, s.x + s.ro, 0, s.z, s.h);
        setInst(W.sitH, s.k, s.x + s.ro, 0, s.z, s.h);
        setInst(W.sitL, s.k, s.x + s.ro, 0, s.z, s.h);
        if (s.hi >= 0) setInst(W.sitHat, s.hi, s.x + s.ro, 0, s.z, s.h);
      }
    }
    if (sitMoved && !CH) {
      W.sitT.instanceMatrix.needsUpdate = true;
      W.sitH.instanceMatrix.needsUpdate = true;
      W.sitL.instanceMatrix.needsUpdate = true;
      W.sitHat.instanceMatrix.needsUpdate = true;
    }
    const bcam = ctx && ctx.camera ? ctx.camera.position : pp;
    updateBubbles(dt, bcam);
    for (let di = 0; di < dynUse.length; di++) {
      const key = dynUse[di];
      if (W[key]) W[key].instanceMatrix.needsUpdate = true;
    }
    // VIEC: umbrella/tarp matrices only churn while it rains
    if (crowdRain) {
      if (W.umb) W.umb.instanceMatrix.needsUpdate = true;
      if (W.tarp) W.tarp.instanceMatrix.needsUpdate = true;
    }
    // VIEC r3: the balloon bunch sways gently around the raised hand while the
    // evening lot is up — only visible instances touch the matrix buffer
    if (crowdEve && W.balloon && W.balloon.visible) {
      for (let k = 0; k < balV.length; k++) {
        const b = balV[k], ph2 = k * 1.7;
        _e.set(Math.sin(T * 0.9 + ph2) * 0.05, 0, Math.cos(T * 0.72 + ph2) * 0.05);
        _q2.setFromEuler(_e);                       // sway Rt
        _q3.setFromEuler(_e.set(0, b.h, 0));        // heading Ry
        _v2.copy(BAL_HAND).applyQuaternion(_q2).sub(BAL_HAND).negate();
        _v2.applyQuaternion(_q3);                   // keep the hand pinned
        _q3.multiply(_q2);                          // Ry * Rt
        _s.set(1, 1, 1);
        _m.compose(_v.set(b.x + _v2.x, 0, b.z + _v2.z), _q3, _s);
        W.balloon.setMatrixAt(k, _m);
      }
      W.balloon.instanceMatrix.needsUpdate = true;
    }
  }
  // LOI #33: sidewalk clutter was visual-only - instanced meshes outside
  // city.colliders, so vehicles and peds passed through the foam boxes, plant
  // pots and A-frame signs lining the Old Quarter kerbs. Register a tight box
  // per piece (foam 0.68 m, pot+plant 0.52 m, sign board 0.60 x 0.52 m;
  // rotations ignored - sub-0.35 m half-extents, AABB is close enough).
  // No rng() calls: spawn stream unchanged.
  // Registered LAST (after every visual above is built) so a throw anywhere in
  // buildCrowd can never leave a collider without geometry; items are returned
  // as clutterCols so a crowd rebuild can drop the old boxes.
  const clutterCols = [];
  if (city && city.colliders && typeof city.colliders.add === 'function') {
    const reg = (a, b, name) => { const it = city.colliders.add(a, b, name); it.soft = true; clutterCols.push(it); };
    for (let k = 0; k < foam.length; k++) {
      if (foam[k].dead) continue;         // cleared from the sidewalk: no collider
      reg([foam[k].x - 0.34, 0, foam[k].z - 0.34], [foam[k].x + 0.34, 0.36, foam[k].z + 0.34], 'thùng xốp');
    }
    for (let k = 0; k < pot.length; k++) {
      if (pot[k].dead) continue;
      reg([pot[k].x - 0.26, 0, pot[k].z - 0.26], [pot[k].x + 0.26, 0.78, pot[k].z + 0.26], 'chậu cây');
    }
    for (let k = 0; k < sign.length; k++) {
      if (sign[k].dead) continue;
      reg([sign[k].x - 0.30, 0, sign[k].z - 0.26], [sign[k].x + 0.30, 0.76, sign[k].z + 0.26], 'biển quảng cáo');
    }
  }

  updateCrowd(1 / 60, null);   // seed matrices before the first render
  // static props: 39_trim.js draws them only where they are more than a pixel or two
  for (const k of ['bench', 'pkF', 'pkW', 'foam', 'pot', 'plant', 'sign']) if (W[k]) W[k].userData.thin = { k: 420 };

  const debug = {
    near(x, z, r) {
      let n = 0;
      for (const w of walkers)
        if (w.cx !== undefined && Math.hypot(w.cx - x, w.cz - z) < r) n++;
      return n;
    },
    // gate-1 test hooks: how many peds are currently knocked down, and the
    // closest upright walker to (x,z) so a test can aim a run-over at one.
    downed() {
      let n = 0;
      for (const w of walkers) if (w.downT > 0) n++;
      return n;
    },
    nearest(x, z) {
      let best = null, bd = 1e9;
      for (const w of walkers) {
        if (w.cx === undefined || w.downT > 0) continue;
        const d = (w.cx - x) * (w.cx - x) + (w.cz - z) * (w.cz - z);
        if (d < bd) { bd = d; best = w; }
      }
      return best ? { i: best.i, x: best.cx, z: best.cz, kind: best.kind } : null;
    },
    densest(x0, x1, z0, z1) {
      const bins = new Map();
      for (const w of walkers) {
        if (w.cx === undefined || w.cx < x0 || w.cx > x1
            || w.cz < z0 || w.cz > z1) continue;
        const k = ((w.cx / 10) | 0) + ',' + ((w.cz / 10) | 0);
        if (!bins.has(k)) bins.set(k, { x: 0, z: 0, n: 0 });
        const b = bins.get(k); b.x += w.cx; b.z += w.cz; b.n++;
      }
      let best = null;
      for (const b of bins.values()) if (!best || b.n > best.n) best = b;
      return best ? [best.x / best.n, best.z / best.n, best.n] : null;
    },
    swarmNear(x, z, r) {
      let n = 0;
      for (const b of SW) if (Math.hypot(b.x - x, b.z - z) < r) n++;
      return n;
    },
    freeze(v) { SWFREEZE = !!v; },
    swarm: SW,
    // first rider char target per swarm bike (camera-independent)
    riderSample(n) {
      const out = [];
      for (const b of SW) {
        const e = b.re && b.re[0];
        if (e) out.push([+e.x.toFixed(2), +e.y.toFixed(2), +e.z.toFixed(2)]);
        if (out.length >= (n || 4)) break;
      }
      return out;
    },
  };
  debug.reactStats = RSTAT;
  debug.bubbles = debugShout;
  // read-only prop lists for the overlap probes (vong98.py); .dead marks items
  // the sidewalk-clearing pass removed (mesh zero-scaled, collider unregistered)
  debug.sits = SITS; debug.bench = BENCH; debug.park = PARK;
  debug.cleanMs = +CLEAN.toFixed(1);
  debug.buildMs = +(performance.now() - _t0).toFixed(1);
  debug.reacting = () => { let n = 0; for (const w of walkers) if (w.rs) n++; return n; };
  return { group, update: updateCrowd, stats: N, walkers, debug, cr, honkAt, clutterCols,
    nearScooter: (x, z, r) => PARK.some((p) => !p.dead
      && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r),
    crStats: () => (cr ? cr.stats() : null) };
}
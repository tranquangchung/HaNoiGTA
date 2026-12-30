// thuyen_dep.js — "Thuyền Du lịch Hồ Tây": a two-deck cruise boat moored
//   beside the swan-boat dock on West Lake. Board with E for 30.000₫: an
//   ~80 s auto loop that passes chùa Trấn Quốc, the player sits on the bench
//   (VIEC code128: sit, never perch on the mooring piling), ←/→ look around,
//   C swaps deck cam / chase cam, O or Esc ends the
//   ride at the dock. 5 passengers + captain ride along; string lights glow
//   at night. The swanbig GLB loads lazily (<200 m); a boxy procedural swan
//   stands in until then and forever if the file is missing.
import { LAYOUT } from '../core/00_const.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { people } from './nguoi_that.js';

const FEE = 30000;
const LOOP_T = 80;              // seconds per cruise loop
const DOCK_R = 3.0;             // board radius around the cruise dock end
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function create(ctx) {
  const { THREE } = ctx;
  const city = ctx.city, player = ctx.player;
  if (!city || !player || typeof city.waterAt !== 'function') return null;
  const boatsApi = ctx.boats;                       // boats.js must exist (index order)
  const swan = boatsApi && boatsApi.docks && boatsApi.docks.find((d) => d.kind === 'swan');
  if (!swan) return null;
  const ps = player.state;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const TAY = LAYOUT.tayLake;
  const inTay = (x, z) => {
    const a = (x - TAY.x) / TAY.rx, b = (z - TAY.z) / TAY.rz;
    return a * a + b * b < 1;
  };
  const water = (x, z) => city.waterAt(x, z) && inTay(x, z);
  const freeLand = (x, z) => !city.waterAt(x, z) && !(city.colliders && city.colliders.query(x, z, 0.8).length);

  // ---------------- cruise dock: a few metres along the shore from the swan dock
  // tangent pointing from the swan dock towards Tran Quoc pagoda
  const aSwan = Math.atan2(swan.shore.z - TAY.z, swan.shore.x - TAY.x);
  const pg = LAYOUT.tranQuoc || { x: TAY.x + Math.cos(0.55) * TAY.rx, z: TAY.z + Math.sin(0.55) * TAY.rz };
  let tx = -Math.sin(aSwan), tz = Math.cos(aSwan);           // +tangent
  if (Math.hypot(pg.x - swan.shore.x, pg.z - swan.shore.z) > 1e-6) {
    const dpg = { x: pg.x - swan.shore.x, z: pg.z - swan.shore.z };
    const L = Math.hypot(dpg.x, dpg.z) || 1;
    if ((dpg.x * tx + dpg.z * tz) / L < 0) { tx = -tx; tz = -tz; }   // aim at the pagoda
  }
  // The cruise boat moors ALONGSIDE the pier, bow pointing down the lake, so
  // the hull never clips it: pier half-width 1.5 + hull half-width 1.7 + 0.5.
  const SIDE = 3.7;
  // a moored hull must lie in open water: centre, both bows and both beams
  const hullOk = (x, z, hy) => {
    const fx = Math.sin(hy), fz = Math.cos(hy), rx = fz, rz = -fx;
    for (const p of [[0, 0], [1.7, 6.5], [-1.7, 6.5], [1.7, -6.5], [-1.7, -6.5], [1.7, 0], [-1.7, 0]])
      if (!water(x + rx * p[0] + fx * p[1], z + rz * p[0] + fz * p[1])) return false;
    // the lake bank is a line of 1.5 m "bờ nước" colliders: anything solid
    // above the waterline within the hull's beam would bulldoze it
    if (city.colliders && city.colliders.query(x, z, 3.0).some((o) => !(o.miny > 1.6 || o.maxy < 0.3))) return false;
    return true;
  };
  // nearby.js claims KeyE for every boat dock within 10 m (specs r:10) and its
  // key handler swallows the press before input.enter is ever set, so the
  // cruise pier has to sit clear of the swan pier's E radius.
  const AWAY = 13;
  let dock = null;
  for (let s = AWAY; s <= 34 && !dock; s += 2) {
    for (const sg of [1, -1]) {
      const lx = swan.land.x + tx * s * sg, lz = swan.land.z + tz * s * sg;
      // the board spot must be free land with shoulder room on BOTH sides —
      // measured across the shore, not along it
      if (!freeLand(lx, lz)) continue;
      const ax = -tz * sg, az = tx * sg;
      if (!freeLand(lx + ax * 1.6, lz + az * 1.6)) continue;
      if (!freeLand(lx - ax * 1.6, lz - az * 1.6)) continue;
      // straight out from the shore towards the middle of the lake
      let wx = TAY.x - lx, wz = TAY.z - lz;
      const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
      const sx = wz, sz = -wx;                       // starboard of the pier
      const hy = Math.atan2(wx, wz);                 // boat faces down the lake
      for (let k = 6; k <= 18 && !dock; k += 1) {
        for (const sd of [1, -1]) {
          const mx = lx + wx * k + sx * SIDE * sd, mz = lz + wz * k + sz * SIDE * sd;
          if (!hullOk(mx, mz, hy)) continue;
          dock = { land: { x: lx, z: lz }, moor: { x: mx, z: mz }, out: { x: -wx, z: -wz }, heading: hy };
          break;
        }
      }
      if (dock) break;
    }
  }
  if (!dock) return null;

  // ---------------- shared bits ----------------
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  // merge coloured boxes/spheres/cylinders into ONE geometry -> one draw call
  function mergeParts(parts) {
    const pos = [], nor = [], col = [];
    const c = new THREE.Color();
    for (const p of parts) {
      const g = p.geo.clone().applyMatrix4(p.m);
      const pa = g.attributes.position, na = g.attributes.normal;
      c.set(p.color);
      for (let i = 0; i < pa.count; i++) {
        pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
        nor.push(na.getX(i), na.getY(i), na.getZ(i));
        col.push(c.r, c.g, c.b);
      }
      const idx = g.index;
      p.off = pos.length / 3 - pa.count;
      p.n = idx ? idx.count : pa.count;
      p.idx = idx ? Array.from(idx.array) : null;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    let n = 0; for (const p of parts) n += p.n;
    const index = new (n > 65535 ? Uint32Array : Uint16Array)(n);
    let o = 0;
    for (const p of parts) {
      if (p.idx) for (const v of p.idx) index[o++] = v + p.off;
      else for (let i = 0; i < p.n; i++) index[o++] = i + p.off;
    }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    return geo;
  }
  const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const Sx = (r) => new THREE.SphereGeometry(r, 10, 8);
  const Cx = (r, h) => new THREE.CylinderGeometry(r, r, h, 10);
  const mM = (x, y, z, ry) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(1, 1, 1));

  // ---------------- the dock: pier + canopy + sign + 2 waiting guests ----------------
  // dockG local +z = open water (heading faces it): the pier reaches OUT over
  // the water, the sign greets the guest walking in from the shore (-z side).
  const dockG = new THREE.Group();
  dockG.position.set(dock.land.x, 0, dock.land.z);
  dockG.rotation.y = dock.heading;
  ctx.scene.add(dockG);
  {
    const wood = 0x7a5636, post = 0x4e3a26, roofC = 0x8a4632;
    const parts = [
      { geo: Bx(3.0, 0.16, 8.0), m: mM(0, 0.42, 2.6), color: wood },           // deck, reaching into the water
      { geo: Bx(3.0, 0.10, 0.5), m: mM(0, 0.52, 6.4), color: 0x8f6a44 },       // end plank
    ];
    for (const pz of [0.8, 2.8, 4.8, 6.4]) for (const px of [-1.3, 1.3])
      parts.push({ geo: Cx(0.14, 1.6), m: mM(px, -0.3, pz), color: post });    // pier posts
    for (const pz of [1.6, 4.2]) for (const px of [-1.2, 1.2])
      parts.push({ geo: Cx(0.09, 2.3), m: mM(px, 1.6, pz), color: post });     // canopy posts
    parts.push({ geo: Bx(3.2, 0.12, 4.0), m: mM(0, 2.8, 2.9, 0), color: roofC });
    dockG.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    // sign: name + price, canvas texture — faces the arriving guest (land side)
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#123a5c'; g2.fillRect(0, 0, 512, 128);
    g2.strokeStyle = '#ffd54a'; g2.lineWidth = 6; g2.strokeRect(6, 6, 500, 116);
    // fit(): the long Vietnamese strings overflow a 512 px canvas at a fixed
    // size (the first draft clipped to "UYỀN DU LỊCH HỒ T"), so shrink to fit.
    g2.textAlign = 'center';
    const fit = (t, y, px, col) => {
      g2.font = `700 ${px}px sans-serif`;
      const w = g2.measureText(t).width;
      if (w > 468) g2.font = `700 ${Math.floor(px * 468 / w)}px sans-serif`;
      g2.fillStyle = col; g2.fillText(t, 256, y);
    };
    fit('THUYỀN DU LỊCH HỒ TÂY', 54, 44, '#ffe9a8');
    fit('30.000₫ · vòng hồ ~80 s · nhấn E', 104, 40, '#9ad0ff');
    const tex = new THREE.CanvasTexture(cv);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65),
      new THREE.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.15 }));
    sign.position.set(0, 1.9, -0.9); sign.rotation.y = Math.PI;
    dockG.add(sign);
    // two guests waiting under the canopy
    const np = [];
    const shirts = [0x3f7fbf, 0xc0563c];
    [[-0.7, 1.4, 0], [0.75, 2.6, 1]].forEach(([nx, nz, si]) => {
      np.push({ geo: Cx(0.09, 0.75), m: mM(nx - 0.09, 0.87, nz), color: 0x151515 });
      np.push({ geo: Cx(0.09, 0.75), m: mM(nx + 0.09, 0.87, nz), color: 0x151515 });
      np.push({ geo: Cx(0.16, 0.55), m: mM(nx, 1.5, nz), color: shirts[si] });
      np.push({ geo: Sx(0.13), m: mM(nx, 1.92, nz), color: 0xd9a877 });
      np.push({ geo: Sx(0.135), m: mM(nx, 1.99, nz - 0.02), color: 0x241a12 });
    });
    dockG.add(new THREE.Mesh(mergeParts(np), new THREE.MeshLambertMaterial({ vertexColors: true })));
  }

  // ---------------- the cruise boat ----------------
  // group.children[0] is an EMPTY grip frame: 30_player.js vehicleBody() reads
  // children[0] and aims the rider's arms at its local (±0.225, 1.0, 0.31) —
  // parking that frame at the bow rail makes the standing rider hold the rail.
  const group = new THREE.Group();
  const grip = new THREE.Object3D();
  const DECK_Y = 2.47;                       // swanbig main-deck floor (probe: deckprobe.py)
  const EYE_Z = -2.0;                        // deck-cam eye, hull-local Z (aft = negative)
  grip.position.set(0, DECK_Y, 2.6);
  group.add(grip);
  ctx.scene.add(group);
  const visual = new THREE.Group();          // swan model goes here once loaded
  group.add(visual);
  let lightMat = null, paxMesh = null, lightMesh = null;
  function buildFallback() {
    // boxy two-deck swan until (or unless) the GLB arrives
    const parts = [
      { geo: Bx(3.2, 1.3, 13.0), m: mM(0, 0.65, 0), color: 0xf4f2ec },          // hull
      { geo: Bx(3.4, 0.14, 13.4), m: mM(0, 1.32, 0), color: 0xe9edf2 },
      { geo: Bx(2.6, 1.5, 6.0), m: mM(0, 2.1, -1.0), color: 0xf4f2ec },         // cabin
      { geo: Bx(2.8, 0.12, 6.4), m: mM(0, 2.9, -1.0), color: 0x8a4632 },        // cabin roof
      { geo: Bx(2.4, 0.14, 4.6), m: mM(0, DECK_Y, 2.6), color: 0xc9a06a },      // bow deck
      { geo: Cx(0.28, 3.4), m: mM(0, 2.6, 5.6, 0), color: 0xf4f2ec },           // neck
      { geo: Sx(0.5), m: mM(0, 4.4, 5.9), color: 0xf4f2ec },                    // head
      { geo: Bx(0.3, 0.24, 0.7), m: mM(0, 4.35, 6.5), color: 0xf08a24 },        // beak
    ];
    visual.add(new THREE.Mesh(mergeParts(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    // bow rail — separate mesh so the GLB (which has its own bow) replaces it
    const rail = [];
    rail.push({ geo: Bx(1.3, 0.07, 0.07), m: mM(0, DECK_Y + 0.95, 2.95), color: 0xd8dde2 });
    for (const px of [-0.6, 0.6]) rail.push({ geo: Cx(0.03, 0.95), m: mM(px, DECK_Y + 0.48, 2.95), color: 0xd8dde2 });
    visual.add(new THREE.Mesh(mergeParts(rail), new THREE.MeshLambertMaterial({ vertexColors: true })));
  }
  buildFallback();
  const guests = [];
  // passengers + captain + string lights: one merged mesh each
  {
    const pp = [];
    const shirts = [0x3f7fbf, 0xc0563c, 0x5d8f4a, 0xb8a03c, 0x7a4fbf];
    const seats = [[-0.95, -1.6], [0.95, -1.6], [-0.95, 0.4], [0.95, 0.4], [0.95, 2.4]];
    seats.forEach(([px, pz], i) => {
      pp.push({ geo: Cx(0.15, 0.78), m: mM(px, DECK_Y + 0.39, pz), color: 0x2b3a55 });
      pp.push({ geo: Cx(0.17, 0.5), m: mM(px, DECK_Y + 1.0, pz), color: shirts[i] });
      pp.push({ geo: Sx(0.13), m: mM(px, DECK_Y + 1.4, pz), color: 0xd9a877 });
      pp.push({ geo: Sx(0.135), m: mM(px, DECK_Y + 1.47, pz - 0.02), color: 0x241a12 });
    });
    pp.push({ geo: Cx(0.16, 0.6), m: mM(-0.8, DECK_Y + 0.3, 3.1), color: 0x1d3f7a });   // captain
    pp.push({ geo: Sx(0.13), m: mM(-0.8, DECK_Y + 0.75, 3.1), color: 0xd9a877 });
    pp.push({ geo: Cx(0.2, 0.1), m: mM(-0.8, DECK_Y + 0.86, 3.1), color: 0xf4f2ec });
    paxMesh = new THREE.Mesh(mergeParts(pp), new THREE.MeshLambertMaterial({ vertexColors: true }));
    visual.add(paxMesh);
    // the real guests and the captain (place() moves them)
    const plain = (on) => { paxMesh.visible = !on; };
    [[-0.65, -0.25], [0.65, 0.3], [-0.65, 1.0], [0.65, 1.75], [0.65, -3.0]].forEach(([px, pz], i) => guests.push({ px, pz, y: 2.78 - 0.83 * 0.8, h: 0,   // on the cabin seats
      p: people(ctx).add({ shirt: shirts[i], tpl: [6, 0, 7, 1, 6][i], pose: 'sit', scale: 0.8 }, plain) }));
    guests.push({ px: -0.5, pz: 3.5, y: DECK_Y, h: 0, p: people(ctx).add({ shirt: 0xf4f2ec, pants: 0x1d3f7a, tpl: 4 }, plain) });
    const lp = [];
    for (let z = -2.2; z <= 3.2; z += 0.9) for (const px of [-1.78, 1.78])
      lp.push({ geo: Sx(0.06), m: mM(px, DECK_Y - 0.12, z), color: 0xffe9a8 });
    lightMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xffd27a, emissiveIntensity: 0 });
    lightMesh = new THREE.Mesh(mergeParts(lp), lightMat);
    visual.add(lightMesh);
  }
  // lazy GLB: <200 m from the dock, like boats.js — missing file keeps fallback
  let tried = false;
  function wantTpl() {
    if (tried) return;
    tried = true;
    new GLTFLoader().loadAsync('assets/muon/swanbig.glb').then((g) => {
      visual.clear();
      visual.add(g.scene);
      visual.add(paxMesh);
      visual.add(lightMesh);
    }).catch(() => { /* keep the boxy swan */ });
  }

  // ---------------- the route: an ellipse loop in open water near the pagoda
  // Every 1 m sample must sit on water with the pagoda side clear AND both
  // hull edges (±1.7 m) on water AND no solid collider within 2 m — VIEC:
  // "kiểm bằng city.waterAt cả hai mép thuyền mỗi 1 m, không xuyên đảo, cầu,
  // bến, thuyền khác". Retries push the loop deeper into the lake and shrink
  // it until clean; the first clean route wins.
  const EDGE = 1.7;
  const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  function ptOk(x, z, tx2, tz2) {
    if (!water(x, z)) return false;
    if (!water(x + tz2 * EDGE, z - tx2 * EDGE)) return false;
    if (!water(x - tz2 * EDGE, z + tx2 * EDGE)) return false;
    if (city.colliders) {
      for (const o of city.colliders.query(x, z, 2.0))
        if (!(o.miny > 1.6 || o.maxy < 0.3 || o.vis === 0)) return false;
    }
    return true;
  }
  let route = null, routeSpeed = 6, routeTries = 0;
  {
    let best = null;
    for (let att = 0; att < 6; att++) {
      routeTries = att + 1;
      const L0 = Math.hypot(TAY.x - pg.x, TAY.z - pg.z) || 1;
      const ux = (TAY.x - pg.x) / L0, uz = (TAY.z - pg.z) / L0;   // pagoda -> lake centre
      const wx = uz, wz = -ux;
      const Lc = { x: pg.x + ux * (140 + att * 8), z: pg.z + uz * (140 + att * 8) };
      const A = 110 * Math.pow(0.92, att), B = 80 * Math.pow(0.92, att);
      const mdx = dock.moor.x - Lc.x, mdz = dock.moor.z - Lc.z;
      const th0 = Math.atan2(mdx * wx + mdz * wz, mdx * ux + mdz * uz);
      const N = 16, raw = [{ x: dock.moor.x, z: dock.moor.z }];
      for (let k = 0; k < N; k++) {
        const th = th0 - (k + 1) * 2 * Math.PI / N;   // theta decreasing: pagoda passes on the LEFT
        const c = Math.cos(th), s = Math.sin(th);
        raw.push({ x: Lc.x + ux * A * c + wx * B * s, z: Lc.z + uz * A * c + wz * B * s });
      }
      raw.push({ x: dock.moor.x, z: dock.moor.z });
      // resample ~1 m and validate
      const pts = [{ x: raw[0].x, z: raw[0].z }];
      let bad = 0, minPg = 1e9, minPt = null;
      for (let i = 1; i < raw.length; i++) {
        const ax = raw[i - 1].x, az = raw[i - 1].z, bx = raw[i].x, bz = raw[i].z;
        const seg = Math.hypot(bx - ax, bz - az) || 1e-6;
        const tx2 = (bx - ax) / seg, tz2 = (bz - az) / seg;
        const steps = Math.max(1, Math.round(seg));
        for (let j = 1; j <= steps; j++) {
          const t = j / steps, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
          if (!ptOk(x, z, tx2, tz2)) { bad++; continue; }
          pts.push({ x, z });
          const dp = Math.hypot(x - pg.x, z - pg.z);
          if (dp < minPg) { minPg = dp; minPt = { x, z }; }
        }
      }
      const cand = { pts, bad, minPg, nearPg: minPt };
      if (!best || cand.bad < best.bad) best = cand;
      if (best.bad === 0 && pts.length > 8) break;
    }
    if (best) {
      const cum = [0];
      for (let i = 1; i < best.pts.length; i++)
        cum.push(cum[i - 1] + Math.hypot(best.pts[i].x - best.pts[i - 1].x, best.pts[i].z - best.pts[i - 1].z));
      best.cum = cum;
      best.len = cum[cum.length - 1] || 0;
      best.ok = best.bad === 0 && best.pts.length > 8 && best.len > 100;
      route = best;
      routeSpeed = clamp(best.len / LOOP_T, 4, 12);   // ~80 s per loop
    }
  }
  const _smp = { x: 0, z: 0, a: 0 };
  function sampleAt(d) {
    const cum = route.cum, pts = route.pts, n = cum.length;
    let i = 1;
    while (i < n - 1 && cum[i] < d) i++;
    const t = clamp((d - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), 0, 1);
    _smp.x = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t;
    _smp.z = pts[i - 1].z + (pts[i].z - pts[i - 1].z) * t;
    _smp.a = Math.atan2(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  }

  // ---------------- the pseudo-vehicle (30_player.js ride contract) ----------------
  const WATER_Y = -0.35;
  const st = {
    x: dock.moor.x, z: dock.moor.z, y: WATER_Y, heading: dock.heading,
    speed: 0, vx: 0, vz: 0, steer: 0, throttle: 0, brake: 0, occupied: false,
    roll: 0, pitch: 0, t: Math.random() * 10, arrived: false, _hit: null,
    aabb: { minX: 0, minZ: 0, maxX: 0, maxZ: 0 },
  };
  let routeD = 0, rideT = 0, updN = 0;
  function place() {
    group.position.set(st.x, st.y, st.z);
    group.rotation.y = st.heading;
    const sn = Math.sin(st.heading), cs = Math.cos(st.heading);
    for (const g of guests) g.p.set(st.x + cs * g.px + sn * g.pz, st.y + g.y, st.z - sn * g.px + cs * g.pz, st.heading + g.h, 0);
    const e = 2.2;
    st.aabb.minX = st.x - e; st.aabb.maxX = st.x + e;
    st.aabb.minZ = st.z - e; st.aabb.maxZ = st.z + e;
  }
  function bob(dt, sp) {
    st.t += dt;
    st.y = WATER_Y + Math.sin(st.t * 1.1) * 0.04 + Math.sin(st.t * 1.9 + 1) * 0.02;
    const rollT = Math.sin(st.t * 0.9 + 2) * 0.02 + st.speed * 0.002;
    const pitchT = Math.sin(st.t * 1.3) * 0.012;
    st.roll += (rollT - st.roll) * (1 - Math.exp(-3 * dt));
    st.pitch += (pitchT - st.pitch) * (1 - Math.exp(-3 * dt));
    visual.rotation.z = st.roll; visual.rotation.x = st.pitch;
  }
  // autopilot: cmd is ignored — the boat runs its own loop (VIEC: "thuyền tự chạy").
  // NOT named update(): the addon-level update(h) below shares this scope, and
  // two function declarations of one name in one scope collapse into the last.
  function boatUpdate(dt, cmd) {
    updN++;
    if (!route || !route.ok) return;
    if (st.arrived) {
      st.speed = Math.max(0, st.speed - 2 * dt);
    } else {
      st.speed += clamp(routeSpeed - st.speed, -3 * dt, 1.2 * dt);
      routeD += st.speed * dt;
      if (routeD >= route.len) { routeD = route.len; st.arrived = true; }
    }
    sampleAt(routeD);
    st.x = _smp.x; st.z = _smp.z;
    st.heading += clamp(wrapA(_smp.a - st.heading), -0.9 * dt, 0.9 * dt);
    st.vx = Math.sin(st.heading) * st.speed;
    st.vz = Math.cos(st.heading) * st.speed;
    st.throttle = st.arrived ? 0 : 1;
    bob(dt, st.speed);
    place();
  }
  const v = {
    type: 'cruise', group, state: st, update: boatUpdate,
    dims: { r: 2.2, hx: 1.8, hz: 6.7, seatY: 0.81, seatZ: -0.10 },
    // seatLocal is grip-local: the ride branch computes (seatY - 0.81, seatZ + 0.10)
    // = (0, 0, 0) = the grip origin = the bow-deck standing spot
    seatLocal: new THREE.Vector3(0, 0.81, -0.10),
    onWater: true, isBoat: true, dock,
    honk() {},
    idle(dt) { bob(dt, 0); place(); },
    moor() {
      st.x = dock.moor.x; st.z = dock.moor.z; st.heading = dock.heading;
      st.vx = st.vz = st.speed = 0; st.steer = 0; st.occupied = false;
      routeD = 0; rideT = 0; st.arrived = false;
      visual.rotation.set(0, 0, 0); st.roll = st.pitch = 0;
      place();
    },
    dispose() { if (group.parent) group.parent.remove(group); },
  };
  place();

  // ---------------- boarding / ending the ride ----------------
  const SAVE_KEY = 'hanoi36_cruise';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch { saved = {}; }
  const stats = { boarded: 0, exits: 0, loops: 0, beached: 0 };
  let exitCool = 0, mustLeave = false, brokeT = 0, deckCam = false, hinted = false;
  let line1 = false, line2 = false, line3 = false;
  // the captain's three lines — verbatim from VIEC, shown as toast text
  // VIEC code128: "một lúc chỉ một dòng" — boarding used to stack the dock hint,
  // the ticket line and the captain's first line on top of each other. The
  // money lines (fee paid / boat returned) are forced; the hint, camera and
  // captain lines wait in a one-deep queue until the screen is clear again.
  // the money line wins the screen outright, so it also wipes whatever another
  // addon (nearby.js shop hint, story achievement) had left in the stack
  const stackN = () => { const b = document.getElementById('sh-toasts'); return b ? b.children.length : 0; };
  const said = [];                    // every line this addon put up — the studio
  let sayT = 0, sayQ = null;          // test counts how many are on screen at once
  function put(vi, en, col) {
    said.push(vi); if (said.length > 40) said.shift();
    if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col);
  }
  function say(vi, en, col, force) {
    if (force) {
      sayQ = null; sayT = 5.4;
      if (ctx.hud && ctx.hud.clearToasts) ctx.hud.clearToasts();
      put(vi, en, col); return;
    }
    if (sayT > 0 || stackN() > 0) { sayQ = { vi, en, col }; return; }
    put(vi, en, col); sayT = 3.4;
  }
  function sayTick(h) {
    if (sayT > 0) { sayT -= h; return; }
    if (sayQ) { const q = sayQ; sayQ = null; put(q.vi, q.en, q.col); sayT = 3.4; }
  }
  const LINES = [
    { vi: 'Bên trái là chùa Trấn Quốc. Bên phải là gió, miễn phí.',
      en: 'On the left is Tran Quoc Pagoda. On the right, the wind — free of charge.' },
    { vi: 'Hồ này rộng lắm, ngày xưa bác tán bác gái phải đạp ba vòng.',
      en: 'This lake is wide — back in my day it took three whole laps to win her hand.' },
    { vi: 'Ai say sóng thì nhìn xa xa. Ai say tình thì bác chịu.',
      en: 'Seasick? Look far away. Lovesick? That one is on me.' },
  ];
  // The ride branch calls setPose('drive') every frame; remap it to 'sit' so the
  // guest sits on the bench instead of straddling an invisible seat or perching
  // on the mooring piling (VIEC code128). Wrapped on the instance, undone on
  // exit/death (other boats must keep drive).
  function wrapPose() {
    const pc = player.pchar;
    if (!pc || pc.__c113sit) return;
    const os = pc.setPose, ov = pc.setSpeed;
    pc.setPose = function (p, f) { return os.call(this, p === 'drive' ? 'sit' : p, f); };
    if (ov) pc.setSpeed = function (s) { return ov.call(this, Math.min(s, 1)); };
    pc.__c113un = function () {
      pc.setPose = os; if (ov) pc.setSpeed = ov;
      delete pc.__c113sit; delete pc.__c113un;
    };
    pc.__c113sit = true;
  }
  function unwrapPose() {
    const pc = player.pchar;
    if (pc && pc.__c113un) pc.__c113un();
  }
  function boardCruise() {
    if (!ps.onFoot || ps.dead || ps.vehicle || v.state.occupied) return false;
    if (!route || !route.ok) return false;
    if ((ps.money || 0) < FEE) {
      if (brokeT <= 0) {
        brokeT = 4;
        const lack = FEE - (ps.money || 0);
        say('Không đủ tiền đi thuyền du lịch Hồ Tây (' + fmtVND(FEE) + ') — còn thiếu ' + fmtVND(lack),
          'Not enough for the West Lake cruise (' + fmtVND(FEE) + ') — short by ' + fmtVND(lack), '#ff5544', true);
      }
      return false;
    }
    ps.money -= FEE;
    v.moor();
    player.attachVehicle(v);
    ps.x = v.state.x; ps.z = v.state.z; ps.heading = v.state.heading;
    deckCam = false;
    wrapPose();
    say('Đã mua vé du lịch Hồ Tây (' + fmtVND(FEE) + ') — vòng hồ ~80 s · ←/→ ngó quanh · V đổi góc · O về bến',
      'West Lake cruise ticket (' + fmtVND(FEE) + ') — ~80 s loop · arrows look around · V swaps camera · O to dock', '#9ad0ff', true);
    stats.boarded++;
    if (!saved.first) {
      saved.first = 1;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch { /* private mode */ }
      try {
        if (ctx.feed && typeof ctx.feed.post === 'function')
          ctx.feed.post('Leo boong thuyền thiên nga lớn, hồ Tây gió mát rượi 🦢✨',
            'On the deck of the big swan boat, West Lake breeze 🦢✨');
      } catch { /* optional */ }
    }
    return true;
  }
  function endRide(auto) {
    if (ps.vehicle !== v) return false;
    unwrapPose();
    player.detachVehicle();
    player.teleport(dock.land.x, dock.land.z, Math.atan2(dock.out.x, dock.out.z));
    v.moor();
    deckCam = false;
    exitCool = 1.5; mustLeave = true;   // held E must not instantly re-board
    if (auto) {
      stats.loops++;
      say('Thuyền về bến — kết thúc chuyến du lịch Hồ Tây, hẹn lại nhé!',
        'The boat is back at the dock — cruise over, see you again!', '#8f8', true);
    } else {
      say('Đã kết thúc chuyến du lịch — về bến ngay', 'Cruise ended — back at the dock', '#8f8', true);
    }
    stats.exits++;
    return true;
  }

  // ---------------- riding: wrap player.update (E to board, no mid-water E)
  // Created after boats.js, so this wrapper runs FIRST and strips enter before
  // the boats wrapper / core ever see it while aboard the cruise boat.
  const boatsUpdate = player.update;
  const cut = {};
  let prevEnter = false, eSeen = 0;
  player.update = function (dt, input, c) {
    if (exitCool > 0) exitCool -= dt;
    if (brokeT > 0) brokeT -= dt;
    if (mustLeave && Math.hypot(ps.x - dock.land.x, ps.z - dock.land.z) > 6) mustLeave = false;
    const riding = ps.vehicle === v && !ps.dead;
    const enter = !!input.enter, edge = enter && !prevEnter;
    prevEnter = enter;
    if (riding) {
      Object.assign(cut, input); cut.enter = 0; cut.enterTap = 0;
      const r = boatsUpdate.call(this, dt, cut, c);
      input.mouseDx = cut.mouseDx; input.mouseDy = cut.mouseDy;
      return r;
    }
    if (edge && ps.onFoot && !ps.dead && !mustLeave && exitCool <= 0 &&
        Math.hypot(ps.x - dock.land.x, ps.z - dock.land.z) < DOCK_R) {
      if (boardCruise()) {
        // strip E so core/boats don't ALSO board the swan boat underneath us
        Object.assign(cut, input); cut.enter = 0; cut.enterTap = 0;
        const r = boatsUpdate.call(this, dt, cut, c);
        input.mouseDx = cut.mouseDx; input.mouseDy = cut.mouseDy;
        return r;
      }
      // refused (broke / no route): fall through with the REAL input — the
      // player may still afford the 20k swan boat at the neighbouring dock
    }
    return boatsUpdate.call(this, dt, input, c);
  };

  function key(e) {
    if (ps.vehicle !== v || ps.dead) return false;
    const code = e.code;
    if (code === 'KeyV' || code === 'KeyC') {   // V everywhere, same as on foot
      deckCam = !deckCam;
      const cam = player.camera;
      if (deckCam) cam.pitch = 0.15;
      cam.snap = true;
      say(deckCam ? 'Góc nhìn: trên boong' : 'Góc nhìn: cả thuyền',
        deckCam ? 'Camera: on deck' : 'Camera: whole boat', '#bfe0ff');
      return true;
    }
    if (code === 'KeyO' || code === 'Escape') { endRide(false); return true; }
    if (deckCam && (code === 'ArrowLeft' || code === 'ArrowRight')) {
      player.camera.yaw += (code === 'ArrowLeft' ? 1 : -1) * 0.055;
      return true;
    }
    return false;
  }

  // ---------------- per step ----------------
  function update(h) {
    if (!ctx.state.started) return;
    sayTick(h);
    if (Math.hypot(ps.x - dock.land.x, ps.z - dock.land.z) < 200) wantTpl();
    const riding = ps.vehicle === v;
    // something teleported the player while aboard: a hull on dry land can
    // never reach the dock again — drop the guest and park the boat
    if (riding && !ps.dead && route && route.ok && !water(st.x, st.z)) {
      player.detachVehicle();
      player.teleport(st.x, st.z, ps.heading);
      v.moor();
      unwrapPose();
      exitCool = 1.5; mustLeave = true;
      stats.beached++;
      say('Chuyến du lịch đã kết thúc tại chỗ', 'The cruise was cut short', '#9ad0ff', true);
      return;
    }
    if (!riding) {
      unwrapPose();
      if (v.state.occupied) v.moor();       // dropped by something else (death etc.)
      else idleTick(h);
      if (!hinted && ps.onFoot && !ps.vehicle && !ps.dead &&
          Math.hypot(ps.x - dock.land.x, ps.z - dock.land.z) < 5) {   // 12 m also covered the pedal-boat dock
        hinted = true;
        say('Thuyền thiên nga lớn — du lịch Hồ Tây ' + fmtVND(FEE) + ', nhấn E lên thuyền',
          'Big swan cruise boat — West Lake tour ' + fmtVND(FEE) + ', press E to board', '#ffd54a');
      }
      return;
    }
    // aboard: guest sits, the captain talks, the loop runs
    wrapPose();
    rideT += h;
    if (!line1 && (Math.hypot(st.x - pg.x, st.z - pg.z) < 75 || rideT > 6)) {
      line1 = true; say(LINES[0].vi, LINES[0].en, '#ffd54a');
    }
    if (!line2 && routeD > route.len * 0.45) { line2 = true; say(LINES[1].vi, LINES[1].en, '#ffd54a'); }
    if (!line3 && routeD > route.len * 0.8) { line3 = true; say(LINES[2].vi, LINES[2].en, '#ffd54a'); }
    if (st.arrived) endRide(true);
  }
  function idleTick(h) {
    st.t += h;
    st.y = WATER_Y + Math.sin(st.t * 1.7) * 0.05 + Math.sin(st.t * 2.9 + 1) * 0.025;
    visual.rotation.z = Math.sin(st.t * 1.1 + 2) * 0.02;
    visual.rotation.x = Math.sin(st.t * 1.3) * 0.012;
    place();
  }

  // ---------------- per frame: night string lights + deck camera ----------------
  let night = -1;
  function frame(dt) {
    const n = ctx.night || 0;
    if (lightMat && Math.abs(n - night) > 0.02) {
      night = n;
      lightMat.emissiveIntensity = 0.15 + 2.0 * n;
    }
    if (ps.vehicle === v && !ps.dead) {
      const cam = player.camera;
      if (deckCam) {
        // Eye on the covered mid-deck, 2 m aft of centre (EYE_Z below): the
        // swanbig canopy roof sits at y 4.5 and the swan neck rises right at the
        // bow deck, so an eye forward of centre looks straight into white
        // geometry. Aft under the canopy the view runs the length of the hull.
        const eyeY = st.y + DECK_Y + 1.6;
        const ex = st.x + Math.sin(st.heading) * EYE_Z;
        const ez = st.z + Math.cos(st.heading) * EYE_Z;
        const p = clamp(cam.pitch, 0.06, 1.25), yw = cam.yaw;
        const dirx = Math.sin(yw) * Math.cos(p), diry = -Math.sin(p), dirz = Math.cos(yw) * Math.cos(p);
        ctx.camera.position.set(ex, eyeY, ez);
        ctx.camera.lookAt(ex + dirx * 30, eyeY + diry * 30, ez + dirz * 30);
        player.group.visible = false;            // hide the standing guest's own body
        cam.lastMouseT = cam.t;                  // suppress the chase auto-follow
      } else {
        // Outside view. The stock boat rig (30_player.js:412) sits 6.2 m back for
        // the little swan pedal boat; this hull is 13.4 m long with a swan neck
        // that stands 10 m up, so from there the camera is inside the planking.
        // Orbit it instead: ~21 m out, a third of the way round to the beam and
        // high enough that bow, both decks, the guests and the whole neck fit the
        // frame (VIEC: "ngoài nhìn cả thuyền"). Mouse yaw/pitch still orbit.
        const p = clamp(cam.pitch, 0.08, 0.8), yw = cam.yaw + 0.55;
        const r = 21 * Math.cos(p);
        const ex = st.x - Math.sin(yw) * r, ez = st.z - Math.cos(yw) * r;
        ctx.camera.position.set(ex, st.y + 3 + Math.sin(p) * 21, ez);
        ctx.camera.lookAt(st.x, st.y + 3.2, st.z);
        cam.lastMouseT = cam.t;
      }
    }
  }

  // audio: the cruise boat is silent (no engine hum over the captain's lines)
  if (ctx.audio && typeof ctx.audio.engine === 'function') {
    const eng = ctx.audio.engine;
    ctx.audio.engine = function (type, speed, thr) {
      if (type === 'cruise') { if (this.stopEngine) this.stopEngine(); return; }
      return eng.call(this, type, speed, thr);
    };
  }

  const api = {
    id: 'thuyen_dep', update, frame, key, dock, stats, pg, said,
    get route() {
      return route ? { ok: route.ok, len: Math.round(route.len), speed: +routeSpeed.toFixed(2),
        bad: route.bad, minPg: Math.round(route.minPg), tries: routeTries,
        // point of the real route nearest the pagoda (bi_an places the sandal there)
        nearPg: route.nearPg ? { x: +route.nearPg.x.toFixed(1), z: +route.nearPg.z.toFixed(1) } : null,
        // live autopilot state, for the studio tests
        d: Math.round(routeD), sp: +st.speed.toFixed(2), arr: st.arrived, n: updN } : null;
    },
    board() { return boardCruise(); },
    get pos() { return { x: +st.x.toFixed(1), y: +st.y.toFixed(2), z: +st.z.toFixed(1) }; },
    end() { return endRide(false); },
    get riding() { return ps.vehicle === v; },
    get deckCam() { return deckCam; },
    helpTitle: ['Thuyền du lịch', 'Cruise boat'],
    help: [
      { key: 'E', vi: 'Ở bến thuyền thiên nga lớn: mua vé du lịch Hồ Tây 30.000₫', en: 'At the big swan dock: buy a West Lake cruise ticket, 30,000₫' },
      { key: '←/→', vi: 'Trên boong: ngó quanh', en: 'On deck: look around' },
      { key: 'V', vi: 'Đổi góc nhìn: trên boong / ngoài nhìn cả thuyền', en: 'Swap camera: on deck / whole boat' },
      { key: 'O', vi: 'Về bến ngay (Esc cũng được)', en: 'Return to the dock now (Esc works too)' },
    ],
  };
  ctx.thuyen = api;
  return api;
}
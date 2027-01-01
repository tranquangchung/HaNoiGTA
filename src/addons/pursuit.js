// pursuit.js — modern open-world police pursuit on top of core/34_police.js
// and addons/wanted.js (no core edits):
//   * Wanted level 4–5: a sustained 3-star chase (core heat caps at 3)
//     escalates to 4 stars after 25 s and 5 stars after 55 s of being seen.
//     Two extra HUD stars appear next to the core three.
//   * Roadblocks (3+ stars): two police cars park across the road ~140 m
//     ahead on the player's predicted route (road graph walk along the
//     current direction), with a spike strip in front: crossing it blows the
//     tyres (speed capped for 8 s). The cars are solid; the officers there
//     count as police sight.
//   * Patrol cars join the chase at 4 stars (core/34_police.js, police.tier).
//   * Helicopter (5 stars): flies in, circles above the suspect and tracks
//     him with a lagging searchlight cone at night. It sees the player unless
//     he hides under Long Biên bridge or in the covered Old Quarter alleys.
//   * Radio chatter: "📻 Đối tượng đi xe máy đỏ, hướng Hàng Bài" — real
//     street / area names from the map, the suspect description that
//     wanted.js remembers, roadblock and search calls.
//   * Phây post when the player escapes a helicopter chase.
// Everything is built once and pooled (2 cars, 1 strip, 1 helicopter).
import { streetAt } from '../core/streets.js';
import { KIT, LAYOUT } from '../core/00_const.js';
import { drawIcon } from './mapicons.js';
import { createMuon } from './muon_xe.js';
import { makeCar } from './police_car.js';

const LVL4_T = 25, LVL5_T = 55;          // s at 3 stars (seen) before 4 / 5 stars
const RB_AHEAD = 140;                    // m along the route to the roadblock
const RB_COOLDOWN = 15;
const FLAT_T = 8, FLAT_VMAX = 7;         // blown tyres: seconds, speed cap m/s
// low and ahead of the suspect: at 55 m overhead nobody ever saw it (owner 29/12)
const HELI_FUEL = 90;
const CHATTER_GAP = 13;

// colour names from a hex (HSL buckets)
export function colorName(hex) {
  if (hex === undefined || hex === null || hex < 0) return null;
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (s < 0.18 || d < 0.08) return l > 0.72 ? ['trắng', 'white'] : l < 0.22 ? ['đen', 'black'] : ['xám', 'grey'];
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h < 15 || h >= 340) return ['đỏ', 'red'];
  if (h < 35) return ['cam', 'orange'];
  if (h < 68) return ['vàng', 'yellow'];
  if (h < 165) return ['xanh lá', 'green'];
  if (h < 255) return ['xanh dương', 'blue'];
  if (h < 290) return ['tím', 'purple'];
  return ['hồng', 'pink'];
}
const VEH_NAME = {
  scooter: ['xe tay ga', 'scooter'], motor: ['xe máy', 'motorbike'], car: ['ô tô', 'car'],
  bus: ['xe buýt', 'bus'], cyclo: ['xích lô', 'cyclo'], swan: ['thuyền vịt', 'swan boat'],
  canoe: ['ca nô', 'speedboat'], foot: ['đi bộ', 'on foot'],
};

export function create(ctx) {
  const { THREE } = ctx;
  const police = ctx.police, player = ctx.player, city = ctx.city;
  if (!police || !player || !city || !city.roads) return null;
  const ps = player.state;
  const R = city.roads;
  const wanted = () => (ctx.addons || []).find((a) => a && a.id === 'wanted') || null;
  // item 18 (story quiet): while a story mission is active the police do not add to
  // the noise — no radio chatter, no new roadblocks, no new helicopter. Obstacles
  // already deployed keep playing out; chatter/pursuit resumes when the story ends.
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  const toast = (vi, en, col, opts) => { if (storyOn()) return; if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col, opts); };
  const stats = { roadblocks: 0, spiked: 0, carHits: 0, helis: 0, heliEscapes: 0, chatter: 0 };
  const muon = createMuon(ctx);

  // ---------------- radio chatter ----------------
  let chatT = 4, lastRadio = null;
  function radio(vi, en, force) {
    if (storyOn()) return false;
    if (!force && chatT > 0) return false;
    chatT = CHATTER_GAP;
    lastRadio = { vi, en, t: ctx.state.t };
    stats.chatter++;
    // item 14 (2026-12-22): police radio chatter goes to the corner stack
    toast('📻 ' + vi, '📻 ' + en, '#9ad0ff', { corner: true });
    return true;
  }
  function describe(d) {
    if (!d) return ['đối tượng', 'the suspect'];
    const vn = VEH_NAME[d.type] || ['xe', 'vehicle'];
    const cn = colorName(d.hex);
    if (d.type === 'foot') return ['đối tượng đi bộ', 'suspect on foot'];
    return ['đối tượng đi ' + vn[0] + (cn ? ' ' + cn[0] : ''), 'suspect in a ' + (cn ? cn[1] + ' ' : '') + vn[1]];
  }
  // street ~6 s ahead along the current heading ("hướng Hàng Bài")
  function aheadStreet() {
    const sp = Math.abs(ps.speed || 0), k = sp > 3 ? 6 * sp : 0;
    return streetAt(ps.x + Math.sin(ps.heading || 0) * k, ps.z + Math.cos(ps.heading || 0) * k);
  }

  // ---------------- wanted level 0..5 ----------------
  let lvl3T = 0, level = 0, forceLevel = null, prevStars = 0;
  function computeLevel(h) {
    const W = wanted();
    const stars = police.stars || 0;
    if (forceLevel !== null) return forceLevel;
    if (police.heat <= 0.001) { lvl3T = 0; return 0; }
    if (stars >= 3 && (!W || W.mode === 'chase')) lvl3T += h;
    else if (stars < 3) lvl3T = Math.max(0, lvl3T - 2 * h);
    if (stars < 3) return stars;
    return 3 + (lvl3T >= LVL4_T ? 1 : 0) + (lvl3T >= LVL5_T ? 1 : 0);
  }

  // ---------------- shared meshes ----------------
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  const M = {
    white: lam(0xeef1f5), navy: lam(0x1b2a4a), dark: lam(0x1c1e22), glass: lam(0x334455),
    red: lam(KIT.uiRed || 0xff3344, KIT.uiRed || 0xff3344, 1.2), blue: lam(0x38a0ff, 0x38a0ff, 1.2),
    strip: lam(0x202020), stripe: lam(0xffd54a, 0xffd54a, 0.2), grey: lam(0x60666e),
  };
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  function part(p, geo, mat, sx, sy, sz, x, y, z) {
    const m = new THREE.Mesh(geo, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.castShadow = true; p.add(m); return m;
  }
  // VIEC code155 DOC_TRUOC: police car = the shared white pickup from
  // addons/police_car.js (ban_tai.glb repacked) with stripe, door words and
  // self-flashing light bar; userData.matL/matR are read by 34_police and the
  // box fallback inside makeCar stays forever if the load fails.
  function policeCar() { return makeCar(); }
  police.makeCar = policeCar;
  function spikeStrip() {
    const g = new THREE.Group();
    part(g, box, M.strip, 1, 0.06, 0.7, 0, 0.04, 0).castShadow = false;
    for (let i = -6; i <= 6; i++) part(g, box, M.stripe, 0.08, 0.08, 0.72, i / 13, 0.06, 0).castShadow = false;
    return g;
  }
  // faint rotor blur disc (VIEC heli5): one shared geometry+material, no shadow
  const blurGeo = new THREE.CircleGeometry(5.6, 26); blurGeo.rotateX(-Math.PI / 2);
  const blurMat = new THREE.MeshBasicMaterial({ color: 0x2a2e33, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide });
  function addBlurDisc(parent) {
    const d = new THREE.Mesh(blurGeo, blurMat);
    d.position.y = 0.06; d.castShadow = false; d.userData.noCast = true; parent.add(d);
  }

  // ---------------- roadblock ----------------
  const adj = R.nodes.map(() => []);
  for (const e of R.edges) if (adj[e.a] && adj[e.b]) { adj[e.a].push(e); adj[e.b].push(e); }
  const rb = { on: false, x: 0, z: 0, ux: 0, uz: 1, w: 6, t: 0, cars: [policeCar(), policeCar()],
    strip: spikeStrip(), group: new THREE.Group(), circles: [], street: null, cd: 0 };
  rb.group.name = 'roadblock';
  rb.group.add(rb.cars[0], rb.cars[1], rb.strip);
  function planRoadblock() {
    const sp = Math.hypot(ps.vehicle && !ps.onFoot ? ps.vehicle.state.vx : ps.vx || 0,
      ps.vehicle && !ps.onFoot ? ps.vehicle.state.vz : ps.vz || 0);
    let dx = Math.sin(ps.heading || 0), dz = Math.cos(ps.heading || 0);
    if (sp > 2) {
      const vs = ps.vehicle && !ps.onFoot ? ps.vehicle.state : ps;
      dx = vs.vx / sp; dz = vs.vz / sp;
    }
    const nr = R.nearest(ps.x, ps.z);
    if (!nr || !nr.edge) return null;
    const e0 = nr.edge, A = R.nodes[e0.a], B = R.nodes[e0.b];
    let cur = ((B.x - A.x) * dx + (B.z - A.z) * dz) >= 0 ? e0.b : e0.a;
    let prev = cur === e0.b ? e0.a : e0.b;
    let px = A.x + (B.x - A.x) * nr.t, pz = A.z + (B.z - A.z) * nr.t;
    let dist = Math.hypot(R.nodes[cur].x - px, R.nodes[cur].z - pz);
    for (let k = 0; k < 40 && dist < RB_AHEAD; k++) {
      const n = R.nodes[cur];
      let best = null, bestDot = -2;
      for (const e of adj[cur]) {
        const o = e.a === cur ? e.b : e.a;
        if (o === prev) continue;
        const m = R.nodes[o], L = Math.hypot(m.x - n.x, m.z - n.z) || 1;
        const dot = ((m.x - n.x) * dx + (m.z - n.z) * dz) / L;
        if (dot > bestDot) { bestDot = dot; best = e; }
      }
      if (!best || bestDot < 0.2) return null;     // dead end / U-turn: no block
      const o = best.a === cur ? best.b : best.a, m = R.nodes[o];
      const L = Math.hypot(m.x - n.x, m.z - n.z) || 1;
      dx = dx * 0.4 + ((m.x - n.x) / L) * 0.6; dz = dz * 0.4 + ((m.z - n.z) / L) * 0.6;
      const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
      if (dist + L >= RB_AHEAD) {
        const t = (RB_AHEAD - dist) / L;
        return { x: n.x + (m.x - n.x) * t, z: n.z + (m.z - n.z) * t, ux: (m.x - n.x) / L, uz: (m.z - n.z) / L, w: best.w || 6, edge: best };
      }
      dist += L; prev = cur; cur = o;
    }
    return null;
  }
  function placeRoadblock(p) {
    const ground = city.groundY ? city.groundY(p.x, p.z) || 0 : 0;
    if (ground > 0.6 || (city.waterAt && city.waterAt(p.x, p.z))) return false;   // no blocks on bridges / water
    rb.on = true; rb.pinned = false; rb.x = p.x; rb.z = p.z; rb.ux = p.ux; rb.uz = p.uz; rb.w = Math.max(4, p.w); rb.t = 0;
    const hd = Math.atan2(p.ux, p.uz);
    // cars across the road (perpendicular), staggered so the gap is narrow
    const vx = p.uz, vz = -p.ux;                              // across-road unit
    const off = rb.w / 4 + 0.2;
    rb.circles.length = 0;
    rb.cars.forEach((c, i) => {
      const s = i === 0 ? -1 : 1;
      const cx = p.x + vx * off * s + p.ux * (i === 0 ? 0 : 1.6), cz = p.z + vz * off * s + p.uz * (i === 0 ? 0 : 1.6);
      c.position.set(cx, 0, cz);
      c.rotation.y = hd + Math.PI / 2 + (i === 0 ? 0.25 : -0.25);
      const ax = Math.sin(c.rotation.y), az = Math.cos(c.rotation.y);
      for (const k of [-1.3, 0, 1.3]) rb.circles.push({ x: cx + ax * k, z: cz + az * k, r: 1.05 });
    });
    // spike strip 9 m before the cars (towards the player)
    rb.sx = p.x - p.ux * 9; rb.sz = p.z - p.uz * 9;
    rb.strip.position.set(rb.sx, 0, rb.sz);
    rb.strip.rotation.y = hd;
    rb.strip.scale.set(rb.w + 1, 1, 1);
    rb.street = streetAt(p.x, p.z);
    ctx.scene.add(rb.group);
    stats.roadblocks++;
    // LOI: "rải đinh" is the scatterer's crime (nails.js pays to bust him);
    // police lay a spike strip, wording must not sound like the same crime
    // code58 bug2: no blind radio at set-up time — the call is deferred (rb.said)
    // and goes out from updateRb only once the player can see the block
    rb.said = false;
    return true;
  }
  function clearRoadblock() {
    if (!rb.on) return;
    rb.on = false; rb.cd = RB_COOLDOWN;
    if (rb.group.parent) rb.group.parent.remove(rb.group);
  }
  let flatT = 0, tripT = 0;
  function stepRoadblock(h) {
    const v = ps.vehicle && !ps.onFoot ? ps.vehicle : null;
    // blown tyres: speed cap while the timer runs
    if (flatT > 0) {
      flatT -= h;
      if (v && !v.onWater) {
        const s = v.state, sp = Math.hypot(s.vx, s.vz);
        if (sp > FLAT_VMAX) { const k = Math.max(FLAT_VMAX / sp, Math.exp(-2.5 * h)); s.vx *= k; s.vz *= k; s.speed = sp * k; ps.speed = s.speed; }
      }
    }
    // GOPY: spikes bite ankles too — a suspect crossing the strip on foot
    // stumbles (speed bled off for a beat), not a free pass through
    if (tripT > 0) {
      tripT -= h;
      if (ps.onFoot) {
        const k = Math.exp(-6 * h);
        ps.vx *= k; ps.vz *= k; ps.speed = Math.hypot(ps.vx, ps.vz);
      }
    }
    if (!rb.on) return;
    rb.t += h;
    // code58 bug2: deferred radio — fire once the block is seen (<150 m, LOS, in frame)
    if (!rb.said) {
      const d0 = Math.hypot(ps.x - rb.x, ps.z - rb.z);
      if (d0 < 150 && rbSeen()) {
        rb.said = true;
        radio('Lập chốt chặn tại ' + rb.street[0] + '! Trải dải đinh chặn đường', 'Roadblock set up on ' + rb.street[1] + '! Spike strip down', true);
      }
    }
    // spike strip: local road coordinates of the player
    const rx = ps.x - rb.sx, rz = ps.z - rb.sz;
    const along = rx * rb.ux + rz * rb.uz, across = rx * rb.uz - rz * rb.ux;
    if (v && !v.onWater && Math.abs(along) < 0.9 && Math.abs(across) < rb.w / 2 + 0.6 && Math.abs(ps.speed || 0) > 2 && flatT <= 0) {
      flatT = FLAT_T; stats.spiked++;
      toast('DÍNH ĐINH! Xe xì lốp', 'Spike strip! Tyres blown', '#ff5544');
      if (ctx.audio && ctx.audio.impact) ctx.audio.impact('prop', 6);
    } else if (!v && ps.onFoot && Math.abs(along) < 0.9 && Math.abs(across) < rb.w / 2 + 0.6 &&
        Math.abs(ps.speed || 0) > 2 && tripT <= 0) {
      tripT = 1.1; stats.spiked++;
      toast('DÍNH ĐINH! Vấp dải đinh, vấp cả người', 'Spike strip! You trip and sprawl', '#ff5544');
      if (ctx.audio && ctx.audio.impact) ctx.audio.impact('prop', 4);
    }
    // solid cars: circle push-out
    const r = v ? (v.dims ? v.dims.r : 0.6) : 0.35;
    for (const c of rb.circles) {
      const dx = ps.x - c.x, dz = ps.z - c.z, d = Math.hypot(dx, dz), rr = r + c.r;
      if (d >= rr) continue;
      const nx = d > 1e-4 ? dx / d : -rb.ux, nz = d > 1e-4 ? dz / d : -rb.uz;
      const px = c.x + nx * rr, pz = c.z + nz * rr;
      if (v) {
        const s = v.state;
        const vn = s.vx * nx + s.vz * nz;
        if (vn < 0) { s.vx -= nx * vn * 1.3; s.vz -= nz * vn * 1.3; s.vx *= 0.6; s.vz *= 0.6; }
        if (Math.abs(vn) > 4) { stats.carHits++; if (ctx.audio && ctx.audio.impact) ctx.audio.impact('vehicle', Math.abs(vn)); }
        s.x = px; s.z = pz; s.speed = Math.hypot(s.vx, s.vz);
        if (v.group) v.group.position.set(px, v.group.position.y, pz);
      }
      ps.x = px; ps.z = pz;
    }
    // done: passed and far behind, too far, too old, or the heat dropped
    const dx = ps.x - rb.x, dz = ps.z - rb.z, d = Math.hypot(dx, dz);
    const passed = dx * rb.ux + dz * rb.uz > 30;
    if ((level < 3 && !rb.pinned) || rb.t > 75 || d > 420 || (passed && d > 120)) clearRoadblock();
  }
  const rbSees = (x, z) => {
    if (!rb.on) return false;
    const d = Math.hypot(x - rb.x, z - rb.z);
    if (d > 70) return false;
    const W = wanted();
    return !W || !W.losClear || W.losClear(rb.x, rb.z, x, z);
  };
  // code58 bug2: the player-side view of a roadblock — line of sight, so the radio never announces a block hidden behind buildings
  function rbSeen() {
    const W = wanted();
    if (W && W.losClear && !W.losClear(ps.x, ps.z, rb.x, rb.z)) return false;
    return true;
  }

  // ---------------- helicopter ----------------
  const heli = { on: false, leaving: false, x: 0, y: 0, z: 0, tx: 0, tz: 0, t: 0, g: new THREE.Group(),
    rotor: new THREE.Group(), tail: new THREE.Group(), cone: null, spot: null, sees: false, everInChase: false,
    fuel: 0, lostT: 0, seenOnce: false,
    // flight state: p=(x,y,z), v=(vx,vy,vz), smoothed accel (ax,ay,az), nose yaw, phase
    vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, yaw: 0, pitch: 0, bank: 0,
    phase: 'vao', th: 0, th0: 0, bamT: 0, hs: 0 };
  {
    const g = heli.g;
    // body-shell parts (userData.heli) are swapped for assets/muon/heli.glb when
    // it loads; rotors/tail/searchlight are kept so spin + night cone logic
    // and chase behaviour stay exactly as before
    const sh = (m) => { m.userData.heli = true; return m; };
    g.rotation.order = 'YXZ';
    sh(part(g, new THREE.SphereGeometry(0.5, 14, 10), M.navy, 2.4, 2.0, 4.2, 0, 0, 0));
    // clear canopy so the pilot is visible through the glass (VIEC heli5)
    sh(part(g, new THREE.SphereGeometry(0.5, 12, 8),
      new THREE.MeshLambertMaterial({ color: 0x9fc8ee, transparent: true, opacity: 0.32 }), 1.9, 1.3, 1.8, 0, 0.2, 1.3));
    // pilot: dark torso + head, kept through the GLB swap (no userData.heli)
    part(g, box, M.navy, 0.46, 0.5, 0.3, 0, -0.05, 1.15);
    part(g, new THREE.SphereGeometry(0.5, 8, 6), lam(0xd9a67e), 0.4, 0.4, 0.4, 0, 0.38, 1.15);
    sh(part(g, box, M.white, 2.42, 0.3, 3.0, 0, -0.2, -0.2));
    sh(part(g, box, M.navy, 0.35, 0.35, 5.2, 0, 0.3, -4.2));
    sh(part(g, box, M.navy, 0.12, 1.3, 0.9, 0, 0.9, -6.6));
    for (const x of [-0.9, 0.9]) sh(part(g, box, M.dark, 0.1, 0.1, 3.6, x, -1.35, 0));
    sh(part(g, box, M.dark, 0.3, 0.6, 0.3, 0, 1.25, 0));
    // main rotor: thin blades + blur disc
    part(heli.rotor, box, M.dark, 0.16, 0.05, 11, 0, 0, 0);
    part(heli.rotor, box, M.dark, 11, 0.05, 0.16, 0, 0, 0);
    addBlurDisc(heli.rotor);
    heli.rotor.position.set(0, 1.6, 0); g.add(heli.rotor);
    part(heli.tail, box, M.dark, 0.05, 2.0, 0.2, 0, 0, 0);
    heli.tail.position.set(0.15, 0.9, -6.6); g.add(heli.tail);
    sh(part(g, box, M.red, 0.2, 0.2, 0.2, -1.2, -0.3, 0.3));
    sh(part(g, box, M.blue, 0.2, 0.2, 0.2, 1.2, -0.3, 0.3));
    // tail beacon on the boom: flashes with M.red in frame(), survives the GLB swap
    part(g, box, M.red, 0.14, 0.14, 0.14, 0, 0.62, -3.7);
    muon.get('heli', (root) => {                 // body-only GLB, 8 m long z±4
      if (!root) return;
      const kill = [];
      g.traverse((o) => { if (o.userData.heli) kill.push(o); });
      for (const o of kill) if (o.parent) o.parent.remove(o);   // shared geos: no dispose
      root.position.y = -1.35;                   // GLB skids sit where the procedural ones were
      root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      g.add(root);
      // the model's own blades are one still mesh: cut it into main + tail rotor, each on its hub
      let fan = null;
      root.traverse((o) => { if (o.isMesh && (!fan || o.geometry.attributes.position.count < fan.geometry.attributes.position.count)) fan = o; });
      root.updateMatrixWorld(true);
      const P = fan.geometry.attributes.position, ix = fan.geometry.index, cut = { rotor: [], tail: [] };
      for (let i = 0; i < ix.count; i += 3) cut[P.getZ(ix.getX(i)) < -2 ? 'tail' : 'rotor'].push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
      for (const k of ['rotor', 'tail']) {
        const hub = new THREE.Vector3(), v = new THREE.Vector3(), used = new Set(cut[k]);
        for (const i of used) hub.add(v.fromBufferAttribute(P, i));
        hub.divideScalar(used.size);
        const geo = new THREE.BufferGeometry();
        for (const n in fan.geometry.attributes) geo.setAttribute(n, fan.geometry.attributes[n]);
        geo.setIndex(cut[k]);
        const m = new THREE.Mesh(geo, fan.material);
        m.position.copy(hub).negate(); m.frustumCulled = false;
        heli[k].clear(); heli[k].add(m);
        heli[k].position.copy(hub).add(root.position);
      }
      fan.parent.remove(fan);
      addBlurDisc(heli.rotor);                    // clear() above wiped the procedural disc
      // paint over the maker's lettering (a foreign police name and number)
      root.traverse((o) => {
        const im = o.isMesh && o.material.map && o.material.map.image;
        if (!im || !im.width || o.material.map.userData.painted) return;
        const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
        const x = c.getContext('2d'), k = im.width / 500; x.drawImage(im, 0, 0); x.fillStyle = '#1a1c62';
        for (const r of [[388, 90, 48, 76], [206, 348, 49, 76], [203, 60, 18, 46], [264, 58, 20, 46]]) x.fillRect(r[0] * k, r[1] * k, r[2] * k, r[3] * k);
        const t2 = o.material.map.clone(); t2.image = c; t2.source = new THREE.Source(c); t2.userData.painted = true; t2.needsUpdate = true;
        o.material = o.material.clone(); o.material.map = t2;
      });
      // "CẢNH SÁT" canvas decals, one per cabin side
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
      const c2 = cv.getContext('2d');
      c2.font = 'bold 64px sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
      c2.fillStyle = '#ffffff'; c2.fillText('CẢNH SÁT', 256, 68);
      const tex = new THREE.CanvasTexture(cv);
      const dm = new THREE.MeshLambertMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
      const pg = new THREE.PlaneGeometry(1.7, 0.42);
      for (const s of [1, -1]) {
        const p = new THREE.Mesh(pg, dm);
        p.position.set(s * 0.9, -0.35, 0.1);
        p.rotation.y = s * Math.PI / 2;
        p.userData.noCast = true; p.frustumCulled = false;
        g.add(p);
      }
    });
    // searchlight: unit cone with the apex at the origin, opening along -Y
    // soft at the rim and fading towards the ground: a hard cone looked like a grey pipe
    const cg = new THREE.CylinderGeometry(0.07, 1, 1, 28, 1, true); cg.translate(0, -0.5, 0);
    const lightMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { k: { value: 0 } },
      vertexShader: 'varying float t;varying vec3 n,e;void main(){t=-position.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*vec3(normal.x,0.,normal.z));e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: 'uniform float k;varying float t;varying vec3 n,e;void main(){float r=pow(abs(dot(normalize(n),normalize(e))),2.2);gl_FragColor=vec4(vec3(1.,.95,.82)*k*r*mix(1.,.12,t),1.);}' });
    heli.cone = new THREE.Mesh(cg, lightMat);
    const sc = document.createElement('canvas'); sc.width = sc.height = 128;
    const s2 = sc.getContext('2d'), sr = s2.createRadialGradient(64, 64, 0, 64, 64, 64);
    sr.addColorStop(0, 'rgba(255,244,214,1)'); sr.addColorStop(0.55, 'rgba(255,240,205,.62)'); sr.addColorStop(0.8, 'rgba(255,236,196,.2)'); sr.addColorStop(1, 'rgba(255,236,196,0)');
    s2.fillStyle = sr; s2.fillRect(0, 0, 128, 128);
    const sg = new THREE.PlaneGeometry(2, 2); sg.rotateX(-Math.PI / 2);
    heli.spot = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, opacity: 0.5,
      depthWrite: false, blending: THREE.AdditiveBlending }));
    for (const m of [heli.cone, heli.spot]) { m.castShadow = false; m.userData.noCast = true; m.frustumCulled = false; }
  }
  const _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
  function heliCovered(x, z) {
    const LB = LAYOUT.longBien;
    if (x > LB.x0 && x < LB.x1 && Math.abs(z - LB.z) < 10 && (ps.y || 0) < 4) return 'bridge';
    const W = wanted();
    if (W && W.inAlley && W.inAlley(x, z)) return 'alley';
    return null;
  }
  function heliSees(x, z) {
    if (!heli.on || heli.leaving) return false;
    if (Math.hypot(heli.x - x, heli.z - z) > 140) return false;      // still flying in
    if (heliCovered(x, z)) return false;
    return Math.hypot(heli.tx - x, heli.tz - z) < 24;                // the light / camera is on him
  }
  // top of the tallest house under the rotor disc, 0 over open street
  const roofAt = (x, z) => {
    let top = 0;
    for (const o of city.colliders.query(x, z, 4.5)) {
      if (o.maxy < 5 || o.maxx - o.minx < 2 || o.maxz - o.minz < 2) continue;
      if (Math.hypot(Math.max(o.minx - x, 0, x - o.maxx), Math.max(o.minz - z, 0, z - o.maxz)) < 4.5) top = Math.max(top, o.maxy);
    }
    return top;
  };
  const headingOf = () => (ps.vehicle && !ps.onFoot && ps.vehicle.state ? ps.vehicle.state.heading : ps.heading) || 0;
  function startHeli() {
    if (heli.on && !heli.leaving) return;
    if (!heli.on || heli.leaving) {
      const hh = headingOf();                      // flies in from far BEHIND the player
      heli.x = ps.x - Math.sin(hh) * 220; heli.z = ps.z - Math.cos(hh) * 220; heli.y = 42;
      heli.vx = heli.vy = heli.vz = 0; heli.ax = heli.ay = heli.az = 0;
      heli.yaw = hh; heli.hs = hh; heli.pitch = 0; heli.bank = 0;
      heli.phase = 'vao'; heli.th = 0; heli.th0 = 0; heli.bamT = 0;
      heli.tx = ps.x; heli.tz = ps.z;
      if (!heli.g.parent) ctx.scene.add(heli.g);
      stats.helis++;
    }
    heli.on = true; heli.leaving = false; heli.t = 0; heli.everInChase = true;
    heli.fuel = 0; heli.lostT = 0; heli.seenOnce = false; heli.spent = false;   // code32 item 7
    const st = streetAt(ps.x, ps.z);
    radio('Trực thăng đã cất cánh, hỗ trợ truy đuổi khu vực ' + st[0], 'Helicopter airborne, supporting the pursuit near ' + st[1], true);
  }
  function stepHeli(h) {
    if (!heli.on) return;
    heli.t += h;
    // the searchlight target follows the suspect with a soft lag (~0.7 s)
    const k = 1 - Math.exp(-1.4 * h);
    heli.tx += (ps.x - heli.tx) * k; heli.tz += (ps.z - heli.tz) * k;
    // player relocated far away (teleport): hide now; update() re-launches a fresh 'vao' sortie
    if ((heli.phase === 'bam' || heli.phase === 'luon') && Math.hypot(heli.x - ps.x, heli.z - ps.z) > 190) {
      if (heli.g.parent) heli.g.parent.remove(heli.g);
      hideLight(); heli.on = false; return;
    }
    const hh = headingOf(), spd = Math.abs(ps.speed || 0);
    // player heading smoothed over ~2 s: the trail point swings wide in turns, never snaps
    heli.hs += Math.atan2(Math.sin(hh - heli.hs), Math.cos(hh - heli.hs)) * Math.min(1, h / 2);
    const fx = Math.sin(heli.hs), fz = Math.cos(heli.hs);      // smoothed forward
    const rx = Math.cos(heli.hs), rz = -Math.sin(heli.hs);     // smoothed right
    let dx0, dz0;
    if (heli.phase === 'luon') {
      heli.th += 0.5 * h;                                      // one wide loop at 0.5 rad/s
      dx0 = ps.x + Math.sin(heli.th) * 35; dz0 = ps.z + Math.cos(heli.th) * 35;
      if (heli.th - heli.th0 >= Math.PI * 2) { heli.phase = 'bam'; heli.bamT = 0; }
    } else if (heli.phase === 'roi') {
      const sp = Math.hypot(heli.vx, heli.vz);
      const ux = sp > 1 ? heli.vx / sp : Math.sin(heli.yaw), uz = sp > 1 ? heli.vz / sp : Math.cos(heli.yaw);
      dx0 = heli.x + ux * 400; dz0 = heli.z + uz * 400;        // 400 m straight ahead of the flight
      if (Math.hypot(heli.x - ps.x, heli.z - ps.z) > 250) {    // beyond 250 m: gone from the scene
        heli.on = false; heli.leaving = false;
        if (heli.g.parent) heli.g.parent.remove(heli.g); hideLight(); return;
      }
    } else {                                                   // 'vao' and 'bam' share one trail point
      const ld = 45 + Math.min(55, spd * 4);                    // leads the chase: far enough ahead to sit above the street in view
      dx0 = ps.x + fx * ld + rx * 3; dz0 = ps.z + fz * ld + rz * 3;
      if (heli.phase === 'vao') {
        if (Math.hypot(dx0 - heli.x, dz0 - heli.z) < 45) { heli.phase = 'bam'; heli.bamT = 0; }
      } else {
        heli.bamT += h;
        if (heli.bamT >= 15) {                                 // after 15 s trailing: one wide loop
          heli.phase = 'luon';
          heli.th = Math.atan2(heli.x - ps.x, heli.z - ps.z); heli.th0 = heli.th;
        }
      }
    }
    // --- flight model: velocity + acceleration only; p is assigned here and nowhere else ---
    const pvx = Math.sin(hh) * spd, pvz = Math.cos(hh) * spd;  // player velocity
    let vmx = pvx + (dx0 - heli.x) * 0.6, vmz = pvz + (dz0 - heli.z) * 0.6;
    const vm = Math.hypot(vmx, vmz);
    if (vm > 32) { vmx *= 32 / vm; vmz *= 32 / vm; }           // max speed 32 m/s
    let amx = (vmx - heli.vx) * 1.2, amz = (vmz - heli.vz) * 1.2;
    const am = Math.hypot(amx, amz);
    if (am > 9) { amx *= 9 / am; amz *= 9 / am; }              // max accel 9 m/s^2
    heli.ax += (amx - heli.ax) * Math.min(1, h * 3);
    heli.az += (amz - heli.az) * Math.min(1, h * 3);
    heli.vx += heli.ax * h; heli.vz += heli.az * h;
    heli.x += heli.vx * h; heli.z += heli.vz * h;
    // altitude: clear the tallest roof along the next 2 s of flight, +10, never below 24
    let top = 0;
    const ex = heli.vx * 2, ez = heli.vz * 2;
    for (const f of [0, 0.5, 1]) top = Math.max(top, roofAt(heli.x + ex * f, heli.z + ez * f));
    const gy = Math.max(top + 10, 24);
    const vyt = Math.max(-8, Math.min(8, (gy - heli.y) * 1.5));
    // vy feedback (not just a -> position): a pure double integrator rings forever
    heli.ay += ((vyt - heli.vy) - heli.ay) * Math.min(1, h * 3);
    heli.vy += heli.ay * h;
    heli.vy = Math.max(-8, Math.min(8, heli.vy));              // vertical rate limit 8 m/s
    heli.y += heli.vy * h;
    if (heli.y < 24) { heli.y = 24; if (heli.vy < 0) heli.vy = 0; }   // hard floor 24 m
    // nose: along the flight direction above 6 m/s, towards the player below it; <=1.2 rad/s
    const sp2 = Math.hypot(heli.vx, heli.vz);
    const want = sp2 > 6 ? Math.atan2(heli.vx, heli.vz) : Math.atan2(ps.x - heli.x, ps.z - heli.z);
    heli.yaw += Math.max(-1.2 * h, Math.min(1.2 * h, Math.atan2(Math.sin(want - heli.yaw), Math.cos(want - heli.yaw))));
    // never fly backwards faster than 3 m/s along the nose
    const nx = Math.sin(heli.yaw), nz = Math.cos(heli.yaw);
    const dot = heli.vx * nx + heli.vz * nz;
    if (dot < -3) { heli.vx -= nx * (dot + 3); heli.vz -= nz * (dot + 3); }
    heli.sees = heliSees(ps.x, ps.z);
    // code32 item 7: chases can't run forever — the heli flies home on fumes
    // after HELI_FUEL s up, or once the suspect stays out of the searchlight 10 s
    if (!heli.leaving) {
      if (heli.sees) { heli.seenOnce = true; heli.lostT = 0; }
      else if (heli.seenOnce) heli.lostT += h;
      heli.fuel += h;
      if (heli.fuel > HELI_FUEL || heli.lostT > 10) {
        heli.leaving = true; heli.phase = 'roi'; heli.spent = true; heli.t = 0;
        radio('Trực thăng hết nhiên liệu, quay về căn cứ', 'Helicopter low on fuel, returning to base', true);
      }
    }
  }
  function hideLight() {
    if (heli.cone.parent) heli.cone.parent.remove(heli.cone);
    if (heli.spot.parent) heli.spot.parent.remove(heli.spot);
  }
  let rotA = 0;
  // rotor chop, louder as it closes in; silent when paused or gone
  let rot = null;
  function rotorSound() {
    const ac = ctx.audio && ctx.audio.context, out = ctx.audio && ctx.audio.master;
    if (!ac || !out) return;
    const on = heli.on && !ctx.state.paused;
    try {
      if (!on) {
        if (!rot) return;
        const n = rot; rot = null;
        n.g.gain.setTargetAtTime(0, ac.currentTime, 0.15);
        setTimeout(() => { try { n.o.stop(); n.lfo.stop(); n.g.disconnect(); } catch { /* gone */ } }, 900);
        return;
      }
      if (!rot) {
        const g = ac.createGain(), chop = ac.createGain(), lp = ac.createBiquadFilter(), o = ac.createOscillator(), lfo = ac.createOscillator(), depth = ac.createGain();
        g.gain.value = 0; chop.gain.value = 0.5; depth.gain.value = 0.5; lp.type = 'lowpass'; lp.frequency.value = 420;
        o.type = 'sawtooth'; o.frequency.value = 62; lfo.type = 'sine'; lfo.frequency.value = 11;
        o.connect(lp); lp.connect(chop); lfo.connect(depth); depth.connect(chop.gain); chop.connect(g); g.connect(out);
        o.start(); lfo.start(); rot = { g, o, lfo };
      }
      const d = Math.hypot(heli.x - ps.x, heli.y, heli.z - ps.z);
      rot.g.gain.setTargetAtTime(0.26 * Math.max(0, 1 - d / 230), ac.currentTime, 0.12);
    } catch { rot = null; }
  }
  function drawHeli(dt) {
    rotorSound();
    if (!heli.on) return;
    rotA += dt * 28;
    heli.g.position.set(heli.x, heli.y, heli.z);
    // pitch from fore-aft accel (accelerate -> nose down), bank into the turn; smoothed
    const nx = Math.sin(heli.yaw), nz = Math.cos(heli.yaw);
    const axF = heli.ax * nx + heli.az * nz, axR = heli.ax * nz - heli.az * nx;
    heli.pitch += (Math.max(-0.22, Math.min(0.22, axF * 0.02)) - heli.pitch) * Math.min(1, dt * 3);
    heli.bank += (Math.max(-0.45, Math.min(0.45, -axR * 0.05)) - heli.bank) * Math.min(1, dt * 3);
    heli.g.rotation.set(heli.pitch, heli.yaw, heli.bank);
    heli.rotor.rotation.y = rotA; heli.tail.rotation.x = rotA * 1.6;
    const night = ctx.night || 0;
    if (night > 0.3 && !heli.leaving) {
      if (!heli.cone.parent) ctx.scene.add(heli.cone, heli.spot);
      const hx = heli.x - heli.tx, hz = heli.z - heli.tz, hd = Math.max(1, Math.hypot(hx, hz));
      // the pool of light slides towards the heli's ground track but shrinks to
      // zero overhead: no flip/jitter when it passes directly above
      const off = Math.min(3.5, hd * 0.1);
      const lx = heli.tx + hx / hd * off, lz = heli.tz + hz / hd * off;
      const len = Math.max(1, Math.hypot(lx - heli.x, heli.y, lz - heli.z));
      _v.set(lx - heli.x, -heli.y + 0.1, lz - heli.z).normalize();
      _q.setFromUnitVectors(_up.set(0, -1, 0), _v);
      heli.cone.position.set(heli.x, heli.y - 1.2, heli.z);
      heli.cone.quaternion.copy(_q);
      const rad = Math.min(5, len * 0.14);
      heli.cone.scale.set(rad, len, rad);
      heli.spot.position.set(lx, 0.12 + (city.groundY ? city.groundY(lx, lz) || 0 : 0), lz);
      heli.spot.scale.setScalar(rad * 1.5);
      heli.cone.material.uniforms.k.value = 0.3 * night;
    } else hideLight();
  }

  // ---------------- extra HUD stars (4, 5) ----------------
  let extra = null, extraShown = -1;
  function drawStars() {
    if (!extra) {
      const row = document.getElementById('sh-heat');
      if (!row) return;
      const proto = row.querySelector('.sh-star');
      extra = [0, 1].map(() => {
        const s = document.createElement('span');
        s.className = 'sh-star pu-star';
        s.innerHTML = proto ? proto.innerHTML : '★';
        s.style.display = 'none';
        row.appendChild(s);
        return s;
      });
    }
    const n = level >= 4 ? level - 3 : 0;
    if (n === extraShown) return;
    extraShown = n;
    extra.forEach((s, i) => { s.style.display = n > 0 ? '' : 'none'; s.classList.toggle('on', i < n); });
  }

  // ---------------- per step ----------------
  let lastMode = 'none', lastDescKey = null, warnedSwap = false, wasHot = false, lastBusts = 0, postT = 0, postTry = 0;
  function update(h) {
    if (!ctx.state.started) return;
    const W = wanted();
    chatT = Math.max(0, chatT - h);
    rb.cd = Math.max(0, rb.cd - h);
    level = computeLevel(h);
    police.tier = storyOn() ? 0 : level;      // missions keep the plain 3-star chase
    if (level > prevStars && level >= 4) toast(level === 5 ? '5 SAO! Công an điều cả trực thăng đi bắt một mình Minh.' : '4 SAO! Ô tô công an vào cuộc.', level === 5 ? '5 stars: the helicopter joins' : '4 stars: patrol cars join the chase', '#ff5544');
    prevStars = level;

    // roadblocks at 3+ stars while the police know where you are
    if (level >= 3 && !storyOn() && !rb.on && rb.cd <= 0 && ps.vehicle && !ps.onFoot && !(ps.vehicle.onWater) &&
        Math.abs(ps.speed || 0) > 4 && (!W || W.mode === 'chase')) {
      const p = planRoadblock();
      if (!p || !placeRoadblock(p)) rb.cd = 4;
    }
    stepRoadblock(h);

    // helicopter at 5 stars; leaves when the level drops below 5 (or a story
    // mission starts — it flies off quietly, the radio line is silent via storyOn)
    if (level >= 5 && !storyOn() && !heli.spent && (!heli.on || heli.leaving)) startHeli();
    else if ((level < 5 || storyOn()) && heli.on && !heli.leaving) {
      heli.leaving = true; heli.phase = 'roi'; heli.spent = false; heli.t = 0;
      if (police.heat > 0) radio('Trực thăng hết nhiên liệu, quay về căn cứ', 'Helicopter low on fuel, returning to base', true);
    }
    stepHeli(h);

    // escape after a helicopter chase -> Phây
    // (core escape or wanted.js search decay: heat hits 0 without a bust / death)
    const hot = police.heat > 0.001, busts = police.bustedCount || 0;
    if (!hot && wasHot && heli.everInChase && busts === lastBusts && !ps.dead) {
      stats.heliEscapes++;
      heli.everInChase = false;    // one escape per chase; re-latched by the next startHeli
      toast('Cắt đuôi cả trực thăng!', 'Shook off the police helicopter!', '#8f8');
      postT = 1.5; postTry = 1;    // after wanted.js's own escape post (feed rate limit)
    }
    // Retry until the feed accepts it. feed.add() rate-limits on REAL Date.now()
    // (GLOBAL_GAP 400 ms), but __demoStep advances game-time with almost no wall-clock,
    // so the single fire-and-forget attempt at postT<=0 can be rejected by a hair and
    // then never retried -> the Phây post silently never lands (regress bug 4).
    if (postTry && !storyOn()) {   // item 18: the Phây escape post waits for the story to end
      postT -= h;
      if (postT <= 0) {
        let landed = false;
        try { landed = !!(ctx.feed && ctx.feed.post && ctx.feed.post('Vừa thấy trực thăng cảnh sát quần mãi trên phố rồi bỏ về tay trắng. Ai mà lì thế nhỉ 🚁😂',
          'Watched a police chopper circle the streets for ages and fly home empty-handed. Who is this guy? 🚁😂', 'heli')); } catch { landed = false; }
        if (landed || postT < -20) postTry = 0;   // accepted, or give up after ~20 game-s
      }
    }
    wasHot = hot; lastBusts = busts;
    if (police.heat <= 0.001) {
      // a bust also drops heat to 0 mid-chase; keep the chase memory while the
      // helicopter is still up so the genuine escape (heat -> 0 later) counts once.
      if (!heli.on) { heli.everInChase = false; heli.spent = false; }
      warnedSwap = false; lastDescKey = null;
    }

    // radio chatter
    const mode = W ? W.mode : (police.heat > 0 ? 'chase' : 'none');
    const d = W && W.description;
    if (mode === 'search' && lastMode === 'chase') {
      const st = streetAt(W.center.x, W.center.z);
      radio('Mất dấu đối tượng gần ' + st[0] + ', khoanh vùng tìm kiếm', 'Lost visual near ' + st[1] + ', setting up a search perimeter', true);
    } else if (mode === 'search' && d && W.descMatches && !W.descMatches() && !warnedSwap) {
      warnedSwap = true;
      const ds = describe(d);
      radio('Không thấy ' + ds[0] + ' đâu nữa — có thể đã đổi xe', 'No sign of the ' + ds[1] + ' — may have switched vehicles');
    } else if (mode === 'chase' && d) {
      if (d.key !== lastDescKey) chatT = Math.min(chatT, 1);
      lastDescKey = d.key;
      if (chatT <= 0) {
        const ds = describe(d), st = aheadStreet();
        const sp = Math.abs(ps.speed || 0) > 3;
        radio(ds[0].charAt(0).toUpperCase() + ds[0].slice(1) + (sp ? ', hướng ' : ', đang ở ') + st[0],
          ds[1].charAt(0).toUpperCase() + ds[1].slice(1) + (sp ? ', heading for ' : ', at ') + st[1]);
      }
    }
    lastMode = mode;
  }
  // flashing light bars (shared materials) + helicopter + HUD stars
  let ft = 0;
  function frame(dt) {
    ft += dt;
    if (rb.on || heli.on) {
      const on = Math.sin(ft * 14) > 0;
      M.red.emissiveIntensity = on ? 1.6 : 0.1; M.blue.emissiveIntensity = on ? 0.1 : 1.6;
    }
    drawHeli(dt);
    // VIEC lỗi 7: 50_hud.js giờ tự vẽ đủ 5 sao (sáng theo tier>=4 ? tier : stars) —
    // hàng pu-star clone ở đây sẽ chồng sao 4-5 thành 7 sao, nên không gọi nữa
    // drawStars();
  }

  // register sighting sources with wanted.js (roadblock officers + helicopter)
  {
    const W = wanted();
    if (W && W.sightHooks) W.sightHooks.push(rbSees, heliSees);
  }
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      const k = S / 360;
      if (rb.on) {
        const [x, y] = W2M(rb.x, rb.z);
        const [x2, y2] = W2M(rb.x + rb.uz * rb.w, rb.z - rb.ux * rb.w);
        g.strokeStyle = '#ff3344'; g.lineWidth = 5 * k; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - (x2 - x), y - (y2 - y)); g.lineTo(x2, y2); g.stroke();
      }
      if (heli.on) {
        const [x, y] = W2M(heli.x, heli.z);
        // VIEC code72: helicopter badge instead of dot + rotor cross
        drawIcon(g, 'heli', x, y, 8 * k, null, true);   // raw: single dynamic marker
        if (g.note) g.note(x, y, 8 * k, 'Trực thăng');
        if (big) {
          const en = ctx.hud && ctx.hud.lang === 'en';
          g.fillStyle = '#cfe4ff'; g.textAlign = 'left'; g.textBaseline = 'middle';
          g.needName = true;
          g.fillText(en ? 'Helicopter' : 'Trực thăng', x + 10 * k, y);
          g.needName = false;
        }
      }
    });
  }

  const api = {
    id: 'pursuit', update, frame,
    helpTitle: ['Truy đuổi', 'Police pursuit'],
    help: [
      { key: '★4-5', vi: 'Bị truy đuổi 3 sao lâu: lên 4 sao (25 giây), 5 sao (55 giây). Từ 4 sao có ô tô công an, đuổi nhanh hơn xe của bạn: chạy thẳng không thoát, phải rẽ ngõ cho khuất mắt', en: 'A long 3-star chase escalates to 4 stars (25 s) and 5 stars (55 s). From 4 stars patrol cars join and every unit is faster than you: break their line of sight' },
      { key: '—', vi: 'Từ 3 sao: chốt chặn xe cảnh sát + dải đinh phía trước (xì lốp 8 giây)', en: '3+ stars: police roadblocks with spike strips ahead (blown tyres 8 s)' },
      { key: '—', vi: '5 sao: trực thăng soi đèn — trốn dưới gầm cầu Long Biên hoặc ngõ nhỏ phố cổ', en: '5 stars: helicopter searchlight — hide under Long Biên bridge or in Old Quarter alleys' },
      { key: '—', vi: 'Cảnh sát nhớ màu xe: đổi xe khi không ai thấy để khó bị nhận ra', en: 'Police remember your ride: switch vehicles unseen to be harder to spot' },
    ],
    stats, streetAt, colorName,
    get level() { return level; },
    get forceLevel() { return forceLevel; }, set forceLevel(v) { forceLevel = v; },
    get roadblock() { return rb.on ? { x: rb.x, z: rb.z, ux: rb.ux, uz: rb.uz, w: rb.w, sx: rb.sx, sz: rb.sz, circles: rb.circles.slice(), street: rb.street } : null; },
    get flatT() { return flatT; },
    get heli() { return heli.on ? { x: heli.x, y: heli.y, z: heli.z, tx: heli.tx, tz: heli.tz, leaving: heli.leaving,
      sees: heli.sees, light: !!heli.cone.parent, rot: heli.rotor.rotation.y, tail: heli.tail.rotation.x,
      mode: heli.phase, yaw: heli.yaw, speed: Math.hypot(heli.vx, heli.vz),
      vx: heli.vx, vy: heli.vy, vz: heli.vz, pitch: heli.pitch, bank: heli.bank } : null; },
    get lastRadio() { return lastRadio; },
    heliCovered,
    // test hook: a roadblock that stays even without heat (until passed / 75 s)
    debugRoadblock() { const p = planRoadblock(); if (!(p && placeRoadblock(p))) return null; rb.pinned = true; return this.roadblock; },
    clearRoadblock,
  };
  ctx.pursuit = api;
  return api;
}
export { streetAt };

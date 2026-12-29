// 34_police.js — heat system + police scooter chasers.
// Heat 0..3 stars: raised by speeding (> TUN.heatSpeed), running red lights,
// crashing into police. Chasers pursue along city.roads with lookahead, ram
// you. Lose them by getting >120 m away for 6 s or crossing Long Bien bridge.
// Bust: a chaser holds within 1.2 m for 2 s at min(3, heatCap) stars (3 as
// before; story missions 1–2 are capped at 1 — LOI #50): flash, fixed fine
// 50k/100k/200k by stars (owner 2026-12-29: police fines cap at 200k),
// heat reset, respawn at nearest road. No gore, no weapons.
// Ticket (player report "1, 2 sao sao không bị bắt?"): in free roam below the
// bust threshold (stars 1–2 with heatCap 3, story/dialogue untouched) a cop
// within 2.5 m of a standing / <5 km/h player for 3 s (2.5 s at 2 stars)
// writes a ticket — fixed fine 50k/100k, wallet never negative ("hết tiền thì
// cảnh cáo, lần này tha"), heat reset, chasers stand off, no re-hunt for 15 s.
// Fleeing the stand-off adds +0.5 heat (≥10 s apart) so running has a cost.
import { KIT, LAYOUT, TUN, clamp, damp } from './00_const.js';
import { collideCircle } from './32_vehicles.js';
import { getLib } from '../world/35_chars.js';
// VIEC code155 #4: mau/xe_ca.glb is outside the served root (assets are shared
// and off-limits), so the police bike is the existing cub GLB, repainted white
// with the light bar re-mounted over the handlebar. Box bike stays as fallback.
import { upgradeScooter } from '../world/36_scooter.js';
import { seatRider, aimArmsAtBars } from '../addons/biker.js';

// round 4: cop riders render through 35_chars.js when the lib is loaded
// (worker / suits / casual templates, dark-navy recolor + helmet)
const COP_TPL = [5, 0, 1];

function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function createPolice(THREE, city, opts) {
  opts = opts || {};
  const lib = opts.lib || getLib();
  const group = new THREE.Group();
  if (city && city.group) city.group.add(group); // world-space chasers

  // shared geometry/materials (chasers are cheap clones)
  const lam = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 });
  const mBody = lam(KIT.police), mStripe = lam(KIT.policeStripe);
  const mDark = lam(KIT.steelDark), mSkin = lam(KIT.skin), mHelmet = lam(KIT.line);
  const gBody = new THREE.BoxGeometry(0.26, 0.30, 1.00);
  const gStripe = new THREE.BoxGeometry(0.28, 0.10, 0.62);
  const gWheel = new THREE.CylinderGeometry(0.26, 0.26, 0.09, 10);
  const gTorso = new THREE.BoxGeometry(0.30, 0.42, 0.20);
  const gHead = new THREE.SphereGeometry(0.105, 10, 8);
  const gLight = new THREE.BoxGeometry(0.13, 0.09, 0.11);
  const gBar = new THREE.BoxGeometry(0.34, 0.04, 0.06);
  const gHbar = new THREE.BoxGeometry(0.58, 0.04, 0.04), gStem = new THREE.BoxGeometry(0.05, 0.28, 0.05);

  let heat = 0;
  const chasers = [];
  let spawnCd = 0, redT = 0, redCd = 0, bumpCd = 0, loseT = 0, bustT = 0;
  // ticket state (1–2 sao free roam): ticketT counts the stand-off seconds,
  // ticketMode is true while the ticket path is the live one (drives the HUD
  // meter), fleeCd spaces the escape penalty, graceT blocks re-hunts for 15 s
  // after a ticket ("không bám lại ngay vì lỗi cũ").
  let ticketT = 0, ticketNeed = 3, ticketMode = false, fleeCd = 0, graceT = 0, ticketSeen = false;
  let t = 0;
  // GOPY E (#58): counters for the violations actually committed since the
  // last bust / clear, so the arrest screen can name them ("lỗi vi phạm thật
  // vừa phạm"). Bumped in the heat-source branches of update()/addHeat();
  // consumed and reset by doBust() and clear().
  let stolen = false;            // on the run with somebody else's bike
  const cap = () => (stolen ? 3 : police.heatCap);
  let violSteal = 0;
  let violRed = 0, violPed = 0, violRam = 0, violSpeed = 0, violSpeedT = 0;
  function violReset() { violSteal = 0; violRed = 0; violPed = 0; violRam = 0; violSpeed = 0; violSpeedT = 0; }
  const police = {
    group,
    get heat() { return heat; },
    // GOPY E (#58): "ĐANG BỊ BẮT" meter fill — bustT is the chaser-in-range
    // time inside the 2 s arrest window, so prog 0..1 fills the bar. In the
    // 1–2 sao ticket window the same meter tracks the stand-off seconds and
    // bustKind() tells the HUD which label to show.
    get bustProg() { return ticketMode ? clamp(ticketT / ticketNeed, 0, 1) : clamp(bustT / 2, 0, 1); },
    bustKind() { return ticketMode ? 'ticket' : 'bust'; },
    // round (not floor): heat decays continuously, so floor(2.99)=2 would
    // silently drop the top star the moment heat slips below 3.0
    get stars() { return clamp(Math.round(heat), 0, cap()); },
    bustedCount: 0,
    // search phase hook (addons/wanted.js): when set to {x, z}, chasers hunt
    // that point instead of homing on the player, who is out of their sight.
    searchAt: null,
    // LOI #48: story missions 1–2 (new players) lower both via story.js:
    // heatCap clamps every heat rise (stars = round(heat) can never exceed it);
    // chaseGate 'ped' blocks chaser spawns unless the player really ran someone
    // over in the last 30 s (pedT = sim time of the last ped ram).
    heatCap: 3,
    // 4 = patrol cars join the bikes, 5 = more cars (the helicopter is in
    // addons/pursuit.js, which sets this). Units then outrun the player.
    tier: 0,
    makeCar: null,
    chaseGate: null,
    pedT: -1e9,
  };

  function buildChaser(x, z, heading) {
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const add = (geo, mat, px, py, pz, rx) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      if (rx) m.rotation.x = rx;
      body.add(m);
      return m;
    };
    add(gBody, mBody, 0, 0.45, 0);
    add(gStripe, mStripe, 0, 0.52, -0.05);
    add(new THREE.BoxGeometry(0.24, 0.07, 0.45), mDark, 0, 0.62, -0.15); // seat
    add(new THREE.BoxGeometry(0.20, 0.40, 0.06), mBody, 0, 0.60, 0.48);  // shield
    const wl = add(gWheel, mDark, 0, 0.26, 0.58); wl.rotation.z = Math.PI / 2;
    const wr = add(gWheel, mDark, 0, 0.26, -0.55); wr.rotation.z = Math.PI / 2;
    // rider: real rig in drive pose (yellow CSGT palette + white helmet); boxy fallback
    let cchar = null;
    if (lib) {
      cchar = lib.spawn(COP_TPL[chasers.length % COP_TPL.length], {
        pose: 'drive', hat: 'helmet', hatColor: 0xf4f4f0,
        palette: lib.randomColors(Math.random,
          { shirt: KIT.copCloth, pants: KIT.copPants, shoes: 0x0E0E0E }),
      });
      // Seat top ~0.655 (box y 0.62 h 0.07). The drive clip keeps hips ~0.894
      // above origin (quaternion-only retarget, no root drop), so the origin
      // goes 0.81 below the seat: 0.655 - 0.81 = -0.155. If the lib restores
      // root motion / applies DRIVE_DROP internally, change back to 0.235.
      cchar.group.position.set(0, -0.155, -0.12);
      cchar.group.userData.bikeRider = true;   // code155: survive the bike swap
      body.add(cchar.group);
    } else {
      // box rider in its own tagged group so a successful bike swap keeps him
      const fb = new THREE.Group();
      fb.userData.bikeRider = true;
      body.add(fb);
      const addf = (geo, mat, px, py, pz) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.set(px, py, pz);
        fb.add(m);
        return m;
      };
      addf(gTorso, lam(KIT.copCloth), 0, 0.92, -0.12);
      addf(gHead, mSkin, 0, 1.22, -0.10);
      addf(new THREE.SphereGeometry(0.115, 10, 8), mHelmet, 0, 1.26, -0.10);
    }
    // light bar (per-chaser cloned materials so flash phase is independent)
    const hbM = add(gHbar, mDark, 0, 0.975, 0.28);                         // handlebar under the hands
    const stM = add(gStem, mDark, 0, 0.88, 0.37); stM.rotation.x = -0.75;
    const barM = add(gBar, mDark, 0, 1.06, 0.30);
    const matL = lam(KIT.uiRed, KIT.uiRed);
    const matR = lam(0x38e1ff, 0x38e1ff);
    const liL = add(gLight, matL, -0.11, 1.12, 0.30);
    const liR = add(gLight, matR, 0.11, 1.12, 0.30);
    // code155 #4: the bar rides above whatever handlebar the bike has
    for (const m of [hbM, stM, barM, liL, liR]) m.userData.bikeRider = true;
    // code155 r2: 'wave' (the real VN police motorbike) — the cub read as a
    // bicycle next to the rider; flasher rack goes BEHIND the seat (VIEC r2),
    // rider slides back onto the saddle after seatRider's forward hip offset.
    upgradeScooter(THREE, body, 'wave', {
      color: 0xe8ecef, lod: '', keepMats: true,
      onSwap: (g2) => {
        seatRider(THREE, body, cchar);
        const u = body.userData, st = u.seat;
        hbM.visible = false;                        // the bike has its own bars
        if (cchar && cchar.group) {
          cchar.group.position.z -= 0.14;           // sit ON the saddle, not ahead
          aimArmsAtBars(THREE, body, cchar);        // re-aim hands at the grips
        }
        // flasher rack: post + bar mounted right behind the saddle (VIEC r2)
        const bz = st ? st.z - 0.16 : -0.52, by = st ? st.y + 0.24 : 0.97;
        stM.visible = true; stM.rotation.set(0, 0, 0);
        stM.position.set(0, by - 0.14, bz + 0.02);
        barM.position.set(0, by, bz);
        liL.position.set(-0.11, by + 0.07, bz);
        liR.position.set(0.11, by + 0.07, bz);
      },
    });   // load failed -> box bike + hand-placed rider stay, silently
    g.position.set(x, 0, z);
    g.rotation.y = heading;
    g.scale.setScalar(0.01);
    group.add(g);
    return {
      x, z, heading, speed: 0, steer: 0, throttle: 1, brake: 0, vx: 0, vz: 0,
      targetSpeed: 12, group: g, body, matL, matR, char: cchar,
      phase: chasers.length * 2.13,               // deterministic flash offset
      mode: 'in', mt: 0,
    };
  }

  function buildCar(x, z, heading) {
    const g = new THREE.Group(), body = police.makeCar();
    g.add(body);
    g.position.set(x, 0, z); g.rotation.y = heading;   // code155: makeCar() returns metres now
    group.add(g);
    return { x, z, heading, speed: 0, steer: 0, throttle: 1, brake: 0, vx: 0, vz: 0,
      // code155 #4: flash materials come from the car body (baked or box)
      targetSpeed: 12, group: g, body,
      matL: (body.userData && body.userData.matL) || {}, matR: (body.userData && body.userData.matR) || {},
      char: null, car: true, phase: 0, mode: 'in', mt: 0 };
  }

  function spawnChaser(x, z, car) {
    const ps = opts.player && opts.player.state;
    const heading = ps ? Math.atan2(ps.x - x, ps.z - z) : 0;
    const c = car && police.makeCar ? buildCar(x, z, heading) : buildChaser(x, z, heading);
    chasers.push(c);
    const ctxAudio = police._ctxAudio;
    if (ctxAudio && ctxAudio.horn) ctxAudio.horn('police');
    return c;
  }
  police.spawnChaser = spawnChaser;
  police._chasers = chasers;   // debug hook for the crowd_test page; not API

  function clear() {
    for (const c of chasers) if (c.mode !== 'out') { c.mode = 'out'; c.mt = 0; }
    heat = 0; loseT = 0; bustT = 0; police.searchAt = null; police.pedT = -1e9; stolen = false;
    ticketT = 0; ticketMode = false; ticketSeen = false;   // stand-off window closed with the heat
    violReset();   // GOPY E: wanted level gone ⇒ old violations no longer "vừa phạm"
  }
  police.clear = clear;

  police.setHeat = function (n) {
    heat = clamp(n, 0, cap());
    if (heat <= 0) clear();
  };

  // addHeat(n) — bump heat by n (collision / recklessness consequence). Clamped
  // 0..3; update() spawns chasers up to `stars` and syncs ps.heat from it, so a
  // single fast crash or running a pedestrian over escalates the wanted level.
  police.addHeat = function (n, o) {
    if (!n) return;
    heat = clamp(heat + n, 0, cap());
    if (o && o.ped) { police.pedT = t; violPed++; }   // LOI #48: a real ped ram unlocks the chase gate
  };

  // train-street corridor: police must never spawn, ride or route through it
  // (cars/trucks alike are barred from the tracks — VIEC code39 item 2)
  const ts = LAYOUT.trainSt;
  const inCorr = (x, z) => Math.abs(x - ts.x) < 10 && z > ts.z1 - 10 && z < ts.z0 + 10;

  // pick a road node 45..90 m from the player to spawn a chaser
  function roadSpawnPoint(px, pz) {
    const roads = city && city.roads;
    if (roads && roads.nodes && roads.nodes.length) {
      let best = null, bestScore = -1;
      for (const n of roads.nodes) {
        const d = Math.hypot(n.x - px, n.z - pz);
        if (d < 40 || d > 95) continue;
        if (inCorr(n.x, n.z)) continue;               // no spawn inside the street
        const score = -Math.abs(d - 65);
        if (score > bestScore) { bestScore = score; best = n; }
      }
      if (best) return { x: best.x, z: best.z };
    }
    const a = (px * 0.37 + pz * 0.71 + t) % (Math.PI * 2);
    const fx = px + Math.sin(a) * 55, fz = pz + Math.cos(a) * 55;
    if (inCorr(fx, fz)) return { x: ts.x + (fx >= ts.x ? 16 : -16), z: ts.z0 - 8 };
    return { x: fx, z: fz };
  }

  function chaserThink(c, dt, px, pz, pvx, pvz) {
    const tx = px + pvx * 0.8, tz = pz + pvz * 0.8;   // lookahead target
    let gx = tx, gz = tz;
    const roads = city && city.roads;
    const distP = Math.hypot(px - c.x, pz - c.z);
    if (roads && roads.nodes && roads.nodes.length && distP > 26) {
      const near = roads.nearest(c.x, c.z);
      const node = near && near.node;
      if (node) {
        const ni = node.i !== undefined ? node.i : roads.nodes.indexOf(node);
        let best = null, bestD = Infinity;
        for (const e of roads.edges) {
          let other = -1;
          if (e.a === ni) other = e.b;
          else if (e.b === ni) other = e.a;
          else continue;
          const nd = roads.nodes[other];
          if (!nd) continue;
          if (inCorr(nd.x, nd.z)) continue;           // waypoint never on the rails
          const d = Math.hypot(nd.x - gx, nd.z - gz) +
                    Math.hypot(nd.x - c.x, nd.z - c.z) * 0.12;
          if (d < bestD) { bestD = d; best = nd; }
        }
        if (best) { gx = best.x; gz = best.z; }
        else if (inCorr(tx, tz)) { gx = c.x; gz = c.z; }  // player hid in the street: hold position
      }
    }
    const want = Math.atan2(gx - c.x, gz - c.z);
    const d = angDiff(c.heading, want);
    c.steer = clamp(d * 2.4, -1, 1);
    c.throttle = Math.abs(d) > 2.0 ? 0.25 : 1;
    c.brake = Math.abs(d) > 2.5 && c.speed > 9 ? 1 : 0;
    // close & slow -> creep onto the player so a bust can complete;
    // otherwise pursuit speed scales with distance
    c.targetSpeed = (distP < 3.5 && c.speed < 9)
      ? clamp(distP * 1.3 + 0.6, 1.0, 4.5)
      : police.tier >= 4 ? clamp(distP * 0.6 + Math.hypot(pvx, pvz), 8, police.tier >= 5 ? 26.5 : 24.5)   // the player tops out at 22.2
        : clamp(distP * 0.85, 5, 13.5);  // code32 item 7: below city driving pace — a clean getaway can pull away
    // The turning circle has a fixed ~2.3 m radius at low speed, so a target
    // inside it was orbited forever. Up close, slow to what the arc to the
    // target allows and let the bike pivot (c.pivot) until it points at it.
    const goalD = Math.hypot(gx - c.x, gz - c.z), off = Math.abs(d);
    c.pivot = goalD < 12;
    if (c.pivot && off > 0.3) {
      const arc = goalD / (2 * (off > Math.PI / 2 ? 1 : Math.sin(off)));
      c.targetSpeed = Math.min(c.targetSpeed, Math.max(0.4, arc * 1.2));
    }
  }

  // GOPY E (#58): arrest now has visible consequences — the "BỊ BẮT" screen
  // (hud #sh-bust) names the real violations, the star-scaled fine, what is
  // left in the wallet and whether the running mission survives. Fine ladder
  // (owner 2026-12-29, police fines cap at 200k per incident):
  // 1 sao 50k, 2 sao 100k, ≥3 sao 200k; the wallet never goes negative.
  const fmtV = (n) => Math.round(n || 0).toLocaleString('vi-VN');
  function doBust(ps) {
    police.bustedCount++;
    const stars = Math.max(police.stars, police.stars >= 3 ? police.tier : 0);   // read BEFORE heat resets
    const m0 = ps ? Math.max(0, Math.round(ps.money || 0)) : 0;
    const fine = stars >= 3 ? 200000 : stars === 2 ? 100000 : 50000;   // owner 2026-12-29: max 200k
    const paid = Math.min(fine, m0);                  // never overdraw the wallet
    const broke = paid < fine;
    const lines = [];
    if (violSteal > 0) lines.push('Lấy xe không hỏi ×' + violSteal);
    if (violRed > 0) lines.push('Vượt đèn đỏ ×' + violRed);
    if (violPed > 0) lines.push('Tông người đi bộ ×' + violPed);
    if (violRam > 0) lines.push('Xô / tông xe cảnh sát ×' + violRam);
    if (violSpeed > 0) lines.push('Chạy quá tốc độ ×' + violSpeed);
    lines.push('Bỏ chạy khi đang bị truy nã');        // always true at a bust
    violReset();
    let note = null;
    try {
      const st = window.GH && window.GH.story;
      if (st && st.isActive && st.isActive()) note = 'Nhiệm vụ đang làm KHÔNG bị hỏng — cứ chạy tiếp.';
    } catch { /* story off */ }
    const vi = ['Cảnh sát truy nã: ' + stars + ' sao',
      'Tiền phạt: ' + fmtV(fine) + 'đ',
      'Còn lại: ' + fmtV(m0 - paid) + 'đ'].concat(lines);
    // broke wording: empty wallet vs partial payment — never says "nộp 0đ"
    if (broke) vi.push(paid > 0
      ? 'Không đủ tiền — nộp hết ' + fmtV(paid) + 'đ, thiếu bao nhiêu đứng phạt 5 giây bù.'
      : 'Ví không còn đồng nào, đứng phạt 5 giây thay tiền.');
    if (broke) vi.push('Cần xe? Xe máy đỗ ven đường bấm E là lấy được, nhưng bị truy nã 3 sao.');
    // a running mission may have its load on that bike: leave it then
    const pl = opts.player || (window.GH && window.GH.player);
    const wasRide = !!(ps && ps.vehicle);            // code58 bug3: retrieval info
    let retBorrow = false;
    if (!note && pl && pl.returnBorrowed && pl.returnBorrowed()) { retBorrow = true; vi.push('Xe lấy của người khác đã trả lại chủ. Xe của bạn vẫn ở chỗ cũ, xem trên bản đồ.'); }
    if (note) vi.push(note);
    police.lastBust = {
      id: (police.lastBust ? police.lastBust.id : 0) + 1, at: Date.now(),
      stars, fine, paid, broke, lines, money: m0 - paid, note,
      hold: broke ? 5 : 0, vi,
      viFeed: 'Bị bắt: phạt ' + fmtV(fine) + 'đ' + (broke ? ', hết tiền nên bị giữ xe' : '') +
        ' vì ' + lines.slice(0, 2).join('; '),
    };
    // LOI #30: only 3+ star busts go in the hồ sơ (profile) record
    if (stars >= 3) try { if (window.GH && window.GH.hoso && window.GH.hoso.add) window.GH.hoso.add('bust', 'Bị bắt — phạt ' + fmtV(fine) + 'đ' + (broke ? ' (không đủ tiền, bị giữ xe)' : ''), 'Busted — fined ' + fine + ' VND'); } catch { /* hồ sơ off */ }
    try {
      const f = window.GH && window.GH.feed;
      if (f && f.postForce) f.postForce(police.lastBust.viFeed,
        'Busted: fined ' + fine + ' VND' + (broke ? ', wallet emptied and bike held' : ''), 'busted');
    } catch { /* feed off */ }
    const ctxAudio = police._ctxAudio;
    if (ctxAudio && ctxAudio.siren) ctxAudio.siren();
    if (opts.onFlash) opts.onFlash();
    if (ps) {
      ps.money = m0 - paid;
      if (broke) ps.bustHold = 5;                     // GOPY E: held 5 s when broke
      const roads = city && city.roads;
      let rx = ps.x, rz = ps.z, rh = ps.heading || 0;
      if (roads && roads.nearest) {
        const near = roads.nearest(ps.x, ps.z);
        if (near && near.node) {
          rx = near.node.x; rz = near.node.z;
          // face down a street: towards the arrest spot meant nose to a house wall
          const N = roads.nodes || [], ni = N.indexOf(near.node);
          let best = -2;
          for (const e of roads.edges || []) {
            const o = e.a === ni ? N[e.b] : e.b === ni ? N[e.a] : null;
            if (!o) continue;
            const a = Math.atan2(o.x - rx, o.z - rz), c = Math.cos(a - (ps.heading || 0));
            if (c > best) { best = c; rh = a; }
          }
        }
      }
      if (opts.player && opts.player.teleport) opts.player.teleport(rx, rz, rh);
      else { ps.x = rx; ps.z = rz; ps.heading = rh; ps.speed = 0; }
      // code58 bug3: after the arrest teleport, say where the player's own
      // scooter is and that it can be reached on foot ("nói chỗ lấy xe").
      // vi is the same live array lastBust.vi points at, so these lines still
      // reach the arrest screen.
      const gH = window.GH;
      const ownV = gH && gH.startVehicle && gH.startVehicle.state && gH.startVehicle.group && gH.startVehicle.group.parent ? gH.startVehicle : null;
      if (wasRide && !retBorrow && ps.vehicle && ps.vehicle.state) {
        const dd = Math.round(Math.hypot(ps.vehicle.state.x - rx, ps.vehicle.state.z - rz));
        vi.push(dd <= 3 ? 'Xe của bạn ở ngay cạnh, lên là chạy.'
          : 'Xe của bạn còn ở chỗ cũ, cách đây ' + dd + ' m. Đi bộ ra lấy, có chấm xe trên bản đồ.');
      } else if (ownV && !retBorrow) {
        const dd = Math.round(Math.hypot(ownV.state.x - rx, ownV.state.z - rz));
        if (dd > 3) vi.push('Xe của bạn còn ở chỗ cũ, cách đây ' + dd + ' m. Đi bộ ra lấy, có chấm xe trên bản đồ.');
      }
    }
    vi.push('Enter để qua');
    heat = 0;
    clear();
  }

  // Ticket (1–2 sao free roam): the cop writes it on the spot — no arrest
  // screen, no teleport ("đi tiếp ngay tại chỗ"), chasers stand down and do
  // not re-hunt for 15 s. Fine ladder per player report: 1 sao 20k, 2 sao
  // 50k; wallet never goes negative — broke players pay everything they have
  // and get the "lần này tha" warning instead of a hold. The named faults are
  // the ones actually committed since the last clear (GOPY E counters), on
  // foot included.
  function doTicket(ps) {
    const stars = police.stars;                       // read BEFORE heat resets
    const fine = stars >= 2 ? 100000 : 50000;   // same ladder as the bust below 3 stars
    const m0 = ps ? Math.max(0, Math.round(ps.money || 0)) : 0;
    const paid = Math.min(fine, m0);                  // never overdraw the wallet
    const broke = paid < fine;
    const faults = [];
    if (violSteal > 0) faults.push('Lấy xe không hỏi ×' + violSteal);
    if (violRed > 0) faults.push('Vượt đèn đỏ ×' + violRed);
    if (violPed > 0) faults.push('Tông người đi bộ ×' + violPed);
    if (violRam > 0) faults.push('Xô / tông xe cảnh sát ×' + violRam);
    if (violSpeed > 0) faults.push('Chạy quá tốc độ ×' + violSpeed);
    violReset();
    const vi = [];
    if (faults.length) vi.push('Lỗi vi phạm: ' + faults.join('; '));
    vi.push('Phạt ' + fmtV(fine) + '₫.' +
      (stars >= 2 ? ' Còn tái phạm là giữ xe đấy!' : ' Lần sau đi đứng cho cẩn thận nhé!'));
    if (broke) vi.push('Không đủ tiền nộp phạt nên lần này tha. Đã nộp ' + fmtV(paid) + '₫');
    police.lastTicket = {
      id: (police.lastTicket ? police.lastTicket.id : 0) + 1, at: Date.now(),
      stars, fine, paid, broke, money: m0 - paid, vi,
    };
    if (ps) ps.money = m0 - paid;
    const ctxAudio = police._ctxAudio;
    if (ctxAudio && ctxAudio.siren) ctxAudio.siren();
    ticketT = 0; ticketMode = false; fleeCd = 0;
    heat = 0;
    clear();          // chasers giải tán ngay tại chỗ
    graceT = 15;      // ... và không bám lại ngay vì lỗi cũ
  }

  // story mission / dialogue / cutscene running? While it does, the OLD
  // heatCap-driven behaviour stands ("không làm nhiệm vụ nào khó vô lý").
  function storyBusy() {
    try {
      const st = window.GH && window.GH.story;
      if (!st) return false;
      if (typeof st.busy === 'function') return !!st.busy();
      return !!(st.isActive && st.isActive());
    } catch { return false; }
  }

  // Addon hook (src/addons/redlight.js) — the only addition to this file.
  // `heat` is private and mirrored out through a getter, so an addon had no way
  // to raise it; "you ran a red right next to a patrol car" needs exactly this.
  // Purely additive: nothing in core calls it, so with no callers the behaviour
  // of this module is unchanged.
  police.addHeat = function (n, o) { if (o && o.steal) stolen = true; heat = clamp(heat + (n || 0), 0, cap()); if (o && o.ped) { police.pedT = t; violPed++; } if (o && o.steal) violSteal++; };
  // a taken bike is 3 stars at once, even in the gentle first missions where the
  // cap is 0 or 1: the owner is standing right there and calls it in

  police.update = function (dt, ctx, playerState) {
    t += dt;
    ctx = ctx || {};
    police._ctxAudio = ctx.audio;
    const ps = playerState || (opts.player && opts.player.state) || null;
    if (!ps) return;
    const px = ps.x, pz = ps.z;
    const pvx = ps.vx || 0, pvz = ps.vz || 0;
    const speed = ps.speed || 0;

    // ---- heat sources ----
    // speeding heat: above TUN.speedLaw, i.e. only with Shift held. A single
    // global threshold sat above every vehicle's vmax (fastest = motor 22 m/s),
    // so the headline "speed to attract police" mechanic could never trigger.
    const vt = ps.vehicle && ps.vehicle.type && TUN.veh[ps.vehicle.type]
      ? TUN.veh[ps.vehicle.type] : null;
    const hs = vt ? Math.max(vt.v * 0.85, TUN.speedLaw) : TUN.heatSpeed;
    if (speed > hs) {
      heat = clamp(heat + 0.22 * dt, 0, cap());
      violSpeedT += dt;                                // GOPY E: speeding episodes
      if (violSpeedT >= 4) { violSpeed++; violSpeedT -= 4; }
    } else violSpeedT = 0;
    redCd = Math.max(0, redCd - dt);
    bumpCd = Math.max(0, bumpCd - dt);
    fleeCd = Math.max(0, fleeCd - dt);
    graceT = Math.max(0, graceT - dt);
    const light = ctx.traffic && ctx.traffic.lightsAt ? ctx.traffic.lightsAt(px, pz, 6) : null;
    // both the road they came in on and the way they are heading must show red
    if (light === 'red' && speed > 4 && ps.vehicle && !ps.onFoot &&
        ctx.traffic.lightsAt(px, pz, 6, pvx / speed, pvz / speed) === 'red') {   // running across on foot is no offence
      redT += dt;
      if (redT > 0.35 && redCd <= 0) { heat = clamp(heat + 0.9, 0, cap()); redCd = 6; redT = 0; violRed++; }
    } else redT = Math.max(0, redT - dt * 2);
    if (speed < hs * 0.6 && police.tier < 4) heat = clamp(heat - 0.035 * dt, 0, cap());
    ps.heat = heat;

    // ---- spawn chasers up to star count ----
    const stars = police.stars;
    // Ticket window (player report "1, 2 sao sao không bị bắt?"): 1–2 stars
    // below the arrest threshold in free roam. Story mission / dialogue /
    // cutscene keep the old heatCap-driven behaviour untouched.
    const bustStars = Math.min(3, Math.max(1, cap()));
    // code47: no arrests during a free race — police chase but cannot bust
    const frPh = (window.GH && window.GH.race && window.GH.race.state)
      ? window.GH.race.state.phase : 'idle';
    const racing = frPh === 'race' || frPh === 'count';
    ticketMode = stars >= 1 && stars < bustStars && !storyBusy() && !racing;
    spawnCd = Math.max(0, spawnCd - dt);
    const active = chasers.filter((c) => c.mode !== 'out' && !c.car).length;
    const nCars = chasers.filter((c) => c.mode !== 'out' && c.car).length, wantCars = stars < 3 ? 0 : police.tier >= 5 ? 2 : police.tier >= 4 ? 1 : 0;
    if (nCars > wantCars) for (const c of chasers) if (c.car && c.mode !== 'out' && wantCars === 0) { c.mode = 'out'; c.mt = 0; }
    // the last star went out: nobody keeps hunting a player who shows 0 stars
    if (stars === 0) stolen = false;
    if (stars === 0 && active > 0) { clear(); ps.heat = 0; }
    // code32 item 7: no fresh interceptors once every unit is 220 m+ back —
    // backup is radioed to where the chase actually is, not dropped on a
    // getaway that already pulled away clean
    let dMinA = 1e9;
    for (const c of chasers) { if (c.mode === 'out') continue; const d = Math.hypot(c.x - px, c.z - pz); if (d < dMinA) dMinA = d; }
    const needCar = nCars < wantCars && active > 0;
    if (stars > 0 && (active < stars || needCar) && spawnCd <= 0 && graceT <= 0 && (active === 0 || dMinA < 220) &&
        (stolen || police.chaseGate !== 'ped' || t - police.pedT < 30)) {   // LOI #48
      // code32 LOI item 7: while the player is hidden (wanted.js search mode)
      // fresh units join the SWEEP near the last-seen point — not next to the
      // player — or a good getaway could never cool the stars down.
      const sa = police.searchAt;
      const p = sa ? roadSpawnPoint(sa.x, sa.z) : roadSpawnPoint(px, pz);
      spawnChaser(p.x, p.z, needCar);
      spawnCd = 2.5;
    }

    // ---- bridge escape (Long Bien) ----
    const lb = (city && city.pois && city.pois.longBien) || LAYOUT.longBien;
    const lbMid = (lb.x0 + lb.x1) / 2;
    const onBridge = px > lbMid && Math.abs(pz - lb.z) < 30;
    if (onBridge && chasers.length) { clear(); return; }

    // ---- chaser update ----
    let minDist = Infinity;
    let closest = null;
    // Nobody is arrested through a wall: the officer needs a clear line to the player.
    const _W = (window.GH && window.GH.addons) ? window.GH.addons.find((a) => a && a.id === 'wanted') : null;
    const seen = (c, d) => c.mode === 'run' && d <= 8 && !(_W && _W.losClear && !_W.losClear(c.x, c.z, px, pz));
    let minSeen = Infinity;
    for (let i = chasers.length - 1; i >= 0; i--) {
      const c = chasers[i];
      c.mt += dt;
      if (c.char) { c.char.setSpeed(c.speed); c.char.update(dt); }
      if (c.mode === 'in') {
        const s = clamp(c.mt / 0.25, 0, 1);
        c.group.scale.setScalar(s);
        if (s >= 1) c.mode = 'run';
      } else if (c.mode === 'out') {
        const s = clamp(1 - c.mt / 0.35, 0, 1);
        c.group.scale.setScalar(s);
        if (s <= 0) {
          group.remove(c.group);
          if (c.char) c.char.dispose();   // free the cloned skin buffers
          chasers.splice(i, 1);
          continue;
        }
      } else {
        // despawn at bridge mid (chasers won't follow onto the bridge)
        if (c.x > lbMid && Math.abs(c.z - lb.z) < 30) { c.mode = 'out'; c.mt = 0; continue; }
        const sa = police.searchAt;
        if (sa) chaserThink(c, dt, sa.x, sa.z, 0, 0);
        else chaserThink(c, dt, px, pz, pvx, pvz);
        const distH = Math.hypot(px - c.x, pz - c.z);
        if (c.car && distH < 2.7) {              // a car stops alongside, never on top of the player
          c.steer = 0; c.speed = 0; c.targetSpeed = 0;
          const k = distH > 0.05 ? (2.6 - distH) / distH : 0;
          if (k > 0) { c.x += (c.x - px) * k; c.z += (c.z - pz) * k; }
        } else if (distH < 1.4) {
          // bust hover: turn onto the player and creep so the 2 s window
          // can complete instead of oscillating around them. The heading
          // turn is rate-limited (~4 rad/s, shortest path) so the render
          // slerp never lags a one-step snap (LOI #69); the bust check
          // below only uses stars + distance, so the bust still fires.
          if (distH > 1e-4) {
            const want = Math.atan2(px - c.x, pz - c.z);
            let dh = want - c.heading;
            while (dh > Math.PI) dh -= 2 * Math.PI;
            while (dh < -Math.PI) dh += 2 * Math.PI;
            const maxTurn = 4 * dt;
            c.heading += dh > maxTurn ? maxTurn : (dh < -maxTurn ? -maxTurn : dh);
          }
          c.steer = 0;
          // one step away, never inside the player: an officer standing in the same
          // spot was hidden by the player's own body ("arrested by nobody")
          c.speed = Math.min(1.2, Math.max(0, distH - 1.05) * 3);
          if (distH < 1) {
            const k = distH > 0.05 ? (1 - distH) * Math.min(1, dt * 6) / distH : 0;
            c.x += (c.x - px) * k + (k ? 0 : 0.3); c.z += (c.z - pz) * k;
          }
        } else if (ticketMode && distH < 2.4) {
          // stand-off at ticket range: stop short instead of crowding the
          // player ("công an chừa đường" — no hard surround at 1–2 sao)
          c.targetSpeed = 0;
        }
        const sf = Math.max(clamp(c.speed / 6, 0, 1), c.pivot && distH >= 1.4 ? 0.7 : 0);
        c.heading += c.steer * 2.6 * sf * dt;
        if (c.speed < c.targetSpeed) c.speed = Math.min(c.targetSpeed, c.speed + 7 * dt);
        else c.speed = Math.max(c.targetSpeed, c.speed - 10 * dt);
        c.vx = Math.sin(c.heading) * c.speed;
        c.vz = Math.cos(c.heading) * c.speed;
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        collideCircle(c, c.car ? 1.05 : 0.55);
        // separation between chasers
        for (const o of chasers) {
          if (o === c || o.mode !== 'run') continue;
          const dx = c.x - o.x, dz = c.z - o.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < 2.25 && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            c.x += (dx / d) * (1.5 - d) * 0.5;
            c.z += (dz / d) * (1.5 - d) * 0.5;
          }
        }
        c.group.position.set(c.x, 0, c.z);
        c.group.rotation.y = c.heading;
        c.body.rotation.z = -c.steer * (c.car ? 0.04 : 0.3) * clamp(c.speed / 12, 0, 1);
        // siren flash (faster while about to get busted)
        const flashRate = bustT > 0 ? 14 : 7;
        c.phase += dt * flashRate;
        const on = Math.sin(c.phase) > 0;
        c.matL.emissiveIntensity = on ? 1.4 : 0.15;
        c.matR.emissiveIntensity = on ? 0.15 : 1.4;
        // ram / crash into police -> push + heat
        const dx = px - c.x, dz = pz - c.z;
        const d = Math.max(0, Math.hypot(dx, dz) - (c.car ? 1.6 : 0));   // measured from the car's side
        if (d < minDist) { minDist = d; closest = c; }
        if (d < minSeen && seen(c, d)) minSeen = d;
        if (d < 1.5 && c.speed > 3 && bumpCd <= 0) {
          const nx = dx / (d || 1), nz = dz / (d || 1);
          if (ps.vehicle && ps.vehicle.group) {   // shove the ridden vehicle too
            ps.vehicle.group.position.x += nx * 0.6;
            ps.vehicle.group.position.z += nz * 0.6;
          }
          ps.x += nx * 0.6; ps.z += nz * 0.6;
          heat = clamp(heat + 0.35, 0, cap());
          violRam++;                                   // GOPY E: rammed a chaser
          ps.heat = heat;
          bumpCd = 3;
          c.speed *= 0.5;
          if (opts.onBump) opts.onBump();
        }
      }
    }

    // ---- busted / ticket check ----
    // Bust (unchanged): chaser within 1.2 m for 2 s at >= bustStars. The
    // threshold scales with heatCap (LOI #50): free roam / missions 3+ keep
    // the default cap 3 ⇒ bust at 3 stars; story missions 1–2 clamp heat to
    // cap 1 ⇒ 1-star bust as before. max(1,·) keeps a cap 0 bust-free.
    // Below the threshold, ticketMode (computed with the spawn block) runs
    // the 1–2 sao stand-off ticket instead of nothing-but-pincer.
    if (stars >= bustStars && minDist < 1.2 && minSeen < 1.2 && !racing) {
      bustT += dt;
      if (bustT >= 2) doBust(ps);
      ticketT = Math.max(0, ticketT - dt * 2);
    } else {
      bustT = Math.max(0, bustT - dt * 2);
      if (ticketMode) {
        // 1 sao: 3 s, 2 sao: 2.5 s — cop within 2.5 m, player standing still
        // or slower than 5 km/h (5/3.6 m/s). On foot included.
        ticketNeed = stars >= 2 ? 2.5 : 3;
        if (minDist <= 2.5 && minSeen <= 2.5 && speed < 5 / 3.6) { ticketT += dt; ticketSeen = true; }
        else {
          ticketT = Math.max(0, ticketT - dt * 2);   // run away -> the meter drops
          // fled a stand-off that had started: +half a star, >= 10 s apart —
          // escaping has a consequence but never a star-spike
          if (ticketSeen && minDist > 6.5 && fleeCd <= 0 && stars < 3) {
            fleeCd = 10; ticketSeen = false;
            heat = clamp(heat + 0.5, 0, cap());
            ps.heat = heat;
          }
        }
        if (ticketT >= ticketNeed) doTicket(ps);
      } else { ticketT = Math.max(0, ticketT - dt * 2); ticketSeen = false; }
    }

    // ---- lose condition: >120 m away for 6 s ----
    if (chasers.length === 0 && heat > 0) {
      if (minDist > 120 || minDist === Infinity) {
        loseT += dt;
        if (loseT > 6) { heat = 0; ps.heat = 0; loseT = 0; }
      } else loseT = Math.max(0, loseT - dt * 2);
    } else loseT = 0;
  };

  return police;
}
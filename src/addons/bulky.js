// src/addons/bulky.js — CHỞ HÀNG CỒNG KỀNH (absurd scooter deliveries)
// Press F2 to take a delivery job: a fridge, a kumquat tree, fifty beer
// crates, a sofa, a fish tank or rice sacks gets strapped behind your scooter.
// Hard braking, sharp turns and crashes shake items loose — they fly off,
// tumble and lie on the street. You are paid by what survives (plus a bonus
// for a perfect run). One Phây post per outcome, one achievement hook, state
// in localStorage hanoi36_bulky {runs, perfect, bestPay, fails}.
// VIEC 2026-12-26: hết cột sáng — điểm giao dùng cờ/vạch từ waymark.js chung
import { makeFlag, makePaint, kerbSpot } from './waymark.js';
export function create(ctx) {
  const { THREE } = ctx;
  const city = ctx.city, player = ctx.player;
  if (!city || !player || !city.roads) return null;
  const ps = player.state;
  const R = city.roads;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const feed = (vi, en, tag) => {
    try { if (ctx.feed && typeof ctx.feed.post === 'function') ctx.feed.post(vi, en, tag); } catch { /* optional */ }
  };

  const SAVE_KEY = 'hanoi36_bulky';
  const GRAV = 14;
  const JOB_CD = 25;

  let save = { runs: 0, perfect: 0, bestPay: 0, fails: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') Object.assign(save, s);
  } catch { /* fresh save */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* full */ } };
  const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

  const root = new THREE.Group();
  root.name = 'bulky';
  ctx.scene.add(root);

  // shared geometry/materials
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const sph = new THREE.SphereGeometry(0.5, 10, 8);
  const lam = (c, o) => new THREE.MeshLambertMaterial(o ? Object.assign({ color: c }, o) : { color: c });
  const M = {
    white: lam(0xe9e7dc), grey: lam(0x8b9199), dark: lam(0x23262a),
    wood: lam(0x7a5230), crate: lam(0xc98a3d), crateDark: lam(0x8a5a24),
    leaf: lam(0x2e7d32), fruit: lam(0xe53935, 0x8a1f1a, 0.4), pot: lam(0xb5623c),
    sofa: lam(0xa33b32), sofaDark: lam(0x7c2a24),
    glass: lam(0xbfe3ef, { transparent: true, opacity: 0.38 }),
    water: lam(0x2f6db5, { transparent: true, opacity: 0.8 }),
    fish: lam(0xef7c21), rice: lam(0xf0ead8), rope: lam(0xd9c48a),
    gold: lam(0xffd54a, 0xffd54a, 0.9), red: lam(0xd84335),
  };
  function part(parent, geo, mat, sx, sy, sz, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // ---------------- cargo item builders (each returns a Group) ----------------
  function itemFridge() {
    const g = new THREE.Group();
    part(g, box, M.white, 0.7, 1.55, 0.66, 0, 0.78, 0);
    part(g, box, M.grey, 0.72, 0.03, 0.68, 0, 0.95, 0);      // door split
    part(g, box, M.grey, 0.05, 0.5, 0.05, 0.26, 1.2, 0.35);  // handles
    part(g, box, M.grey, 0.05, 0.3, 0.05, 0.26, 0.62, 0.35);
    return g;
  }
  function itemTree() {
    const g = new THREE.Group();
    part(g, cyl, M.pot, 0.55, 0.4, 0.55, 0, 0.2, 0);
    part(g, cyl, M.wood, 0.12, 1.0, 0.12, 0, 0.9, 0);
    part(g, sph, M.leaf, 1.0, 0.9, 1.0, 0, 1.55, 0);
    part(g, sph, M.leaf, 0.7, 0.6, 0.7, 0.25, 1.25, 0.15);
    part(g, sph, M.leaf, 0.6, 0.55, 0.6, -0.25, 1.3, -0.15);
    for (let i = 0; i < 5; i++) {   // kumquats
      const a = i * 1.7;
      part(g, sph, M.fruit, 0.09, 0.09, 0.09, Math.sin(a) * 0.42, 1.35 + (i % 3) * 0.18, Math.cos(a) * 0.42);
    }
    return g;
  }
  function itemCrates() {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const lx = (i % 2) * 0.48 - 0.24, lz = ((i >> 1) % 2) * 0.48 - 0.24;
      const ly = 0.22 + Math.floor(i / 4) * 0.44;
      part(g, box, M.crate, 0.44, 0.42, 0.44, lx, ly, lz);
      part(g, box, M.crateDark, 0.46, 0.06, 0.46, lx, ly, lz);   // strap
    }
    return g;
  }
  function itemSofa() {
    const g = new THREE.Group();
    part(g, box, M.sofa, 1.75, 0.45, 0.85, 0, 0.3, 0);
    part(g, box, M.sofaDark, 1.75, 0.6, 0.2, 0, 0.72, -0.32);
    part(g, box, M.sofaDark, 0.2, 0.34, 0.85, -0.78, 0.62, 0);
    part(g, box, M.sofaDark, 0.2, 0.34, 0.85, 0.78, 0.62, 0);
    return g;
  }
  function itemTank() {
    const g = new THREE.Group();
    part(g, box, M.water, 0.74, 0.5, 0.44, 0, 0.33, 0);
    part(g, box, M.glass, 0.8, 0.6, 0.5, 0, 0.36, 0);
    part(g, box, M.fish, 0.1, 0.07, 0.05, 0.15, 0.35, 0);
    part(g, box, M.fish, 0.08, 0.06, 0.04, -0.18, 0.28, 0.05);
    part(g, box, M.dark, 0.84, 0.06, 0.54, 0, 0.04, 0);
    return g;
  }
  function itemRice() {
    const g = new THREE.Group();
    const s = part(g, sph, M.rice, 0.52, 0.7, 0.4, 0, 0.33, 0);
    s.rotation.z = 0.12;
    part(g, box, M.rope, 0.5, 0.05, 0.42, 0, 0.62, 0);
    return g;
  }

  // cargo catalogue: name, pay, builder, per-item grip, layout offsets
  const LOADS = [
    {
      name: 'Tủ lạnh cũ', en: 'an old fridge', pay: 60000,
      items: [
        { make: itemFridge, ox: 0, oy: 0.1, oz: -0.1, grip: 0.9, half: 0.8 },
        { make: itemRice, ox: 0.55, oy: 0.1, oz: 0.25, grip: 0.6, half: 0.3 },
      ],
    },
    {
      name: 'Cây quất bonsai', en: 'a kumquat tree', pay: 60000,
      items: [
        { make: itemTree, ox: 0, oy: 0.1, oz: 0, grip: 0.42, half: 0.9 },
        { make: itemCrates, ox: 0.6, oy: 0.1, oz: -0.3, grip: 0.65, half: 0.4 },
      ],
    },
    {
      name: '50 thùng bia', en: 'fifty beer crates', pay: 55000,
      items: [
        { make: itemCrates, ox: -0.35, oy: 0.1, oz: 0, grip: 0.6, half: 0.4 },
        { make: itemCrates, ox: 0.35, oy: 0.1, oz: 0, grip: 0.6, half: 0.4 },
        { make: itemCrates, ox: 0, oy: 0.98, oz: 0, grip: 0.45, half: 0.4 },
      ],
    },
    {
      name: 'Ghế sofa đỏ', en: 'a red sofa', pay: 65000,
      items: [
        { make: itemSofa, ox: 0, oy: 0.1, oz: -0.05, grip: 0.7, half: 0.5 },
        { make: itemRice, ox: -0.7, oy: 0.1, oz: 0.35, grip: 0.55, half: 0.3 },
      ],
    },
    {
      name: 'Bể cá kính', en: 'a glass fish tank', pay: 70000,
      items: [
        { make: itemTank, ox: 0, oy: 0.1, oz: -0.1, grip: 0.38, half: 0.4 },
        { make: itemRice, ox: 0.55, oy: 0.1, oz: 0.3, grip: 0.6, half: 0.3 },
      ],
    },
    {
      name: 'Bao gạo nếp', en: 'bags of sticky rice', pay: 50000,
      items: [
        { make: itemRice, ox: -0.3, oy: 0.1, oz: -0.2, grip: 0.55, half: 0.3 },
        { make: itemRice, ox: 0.3, oy: 0.1, oz: -0.2, grip: 0.55, half: 0.3 },
        { make: itemRice, ox: -0.3, oy: 0.75, oz: 0.25, grip: 0.4, half: 0.3 },
        { make: itemRice, ox: 0.3, oy: 0.75, oz: 0.25, grip: 0.4, half: 0.3 },
      ],
    },
  ];

  // ---------------- road helper (find a far drop-off) ----------------
  const freeAt = (x, z, r) => !(city.waterAt && city.waterAt(x, z)) &&
    !(city.colliders && city.colliders.query(x, z, r).length);
  function findSpot(minD, maxD) {
    const px = ps.x, pz = ps.z;
    const cand = [];
    for (const e of R.edges) {
      const a = R.nodes[e.a], b = R.nodes[e.b];
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 12) continue;
      const d = Math.hypot(mx - px, mz - pz);
      if (d > maxD + L / 2 || d < minD - L / 2) continue;
      cand.push(e);
    }
    for (let k = 0; k < 140 && cand.length; k++) {
      const e = cand[(Math.random() * cand.length) | 0];
      const a = R.nodes[e.a], b = R.nodes[e.b];
      const t = 0.2 + Math.random() * 0.6;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < minD || d > maxD) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      const off = (e.w || 5) / 2 + 1.2;
      const sx = x - uz * off, sz = z + ux * off;
      if (!freeAt(x, z, 2) || !freeAt(sx, sz, 1.5)) continue;
      if (city.groundY && Math.abs(city.groundY(x, z) || 0) > 0.6) continue;
      return { x, z, sx, sz };
    }
    return null;
  }

  // ---------------- destination marker (shared, toggled) ----------------
  // VIEC round 2: bỏ hẳn disc vàng (kể cả "bệ xoay") — chỉ còn cờ/vạch waymark
  // đặt thêm khi nhận job (thấy ở startJob bên dưới). beacon giờ là nhóm rỗng
  // giữ vị trí đích, toggled như cũ.
  const beacon = new THREE.Group();
  let mark = null;   // cờ hoặc vạch sơn của job hiện tại
  beacon.visible = false;
  root.add(beacon);
  function clearMark() { if (mark) { root.remove(mark); mark = null; } }

  // ---------------- job state ----------------
  let job = null;
  let cdT = 0, ft = 0;
  let lastImpT = -1;   // last crash timestamp seen (ctx.state.impact contract)
  const debris = [];   // fallen items: ballistic tumble on the street

  const missionBusy = () => {
    try {
      return !!(ctx.missions && ctx.missions.active) ||
        !!(ctx.race && ctx.race.state && ctx.race.state.phase !== 'idle');
    } catch { return false; }
  };

  function startJob() {
    const spot = findSpot(110, 240);
    if (!spot) {
      toast('Gần đây chưa có chỗ nào nhận hàng — ra đầu phố khác thử lại!',
        'No delivery address found — try from another street!', '#ffb74d');
      return false;
    }
    const def = LOADS[(Math.random() * LOADS.length) | 0];
    const lowfx = !!ctx.lowfx;
    const lg = new THREE.Group();
    const items = [];
    let idx = 0;
    for (const spec of def.items) {
      if (lowfx && def.items.length > 2 && idx >= 2) { idx++; continue; }  // Low preset trims the load
      const g = spec.make();
      g.position.set(spec.ox, spec.oy, spec.oz);
      lg.add(g);
      items.push({
        g, ox: spec.ox, oy: spec.oy, oz: spec.oz, half: spec.half,
        grip: spec.grip * (lowfx ? 1.3 : 1), stress: 0, fallen: false,
        ph: Math.random() * 6.28,
      });
      idx++;
    }
    part(lg, box, M.rope, 1.5, 0.045, 0.06, 0, 0.62, 0.18);   // lashing rope
    root.add(lg);
    const d = Math.hypot(spot.x - ps.x, spot.z - ps.z);
    const time = d / 6.5 + 75;
    job = {
      def, lg, items, dest: { x: spot.x, z: spot.z },
      t: 0, time, onFootT: 0, hitCd: 0, prevSpeed: ps.speed, hintT: 6,
    };
    beacon.position.set(spot.x, 0, spot.z);
    beacon.visible = true;
    clearMark();
    // VIEC 2026-12-26: cờ vàng trên vỉa hè (hoặc vạch sơn nếu không có vỉa)
    const ks = ctx.city ? kerbSpot(ctx.city, spot.x, spot.z) : null;
    if (ks) {
      mark = makeFlag(THREE, 0xffd54a);
      mark.position.set(ks.x, 0, ks.z);
    } else {
      mark = makePaint(THREE, 0xffd54a);
      mark.position.set(spot.x, 0, spot.z);
    }
    root.add(mark);
    lastImpT = (ctx.state && ctx.state.impact) ? ctx.state.impact.t : -1;
    save.runs++;
    persist();
    toast('Đơn hàng: ' + def.name + ' — chỗ giao cách ' + Math.round(d) + 'm, có ' + Math.ceil(time) + ' giây!',
      'Job: ' + def.en + ' — drop-off ' + Math.round(d) + 'm away, ' + Math.ceil(time) + 's left!', '#ffd54a');
    return true;
  }

  function fallItem(it) {
    if (!job || it.fallen) return;
    it.fallen = true;
    const lg = job.lg, h = lg.rotation.y;
    const cos = Math.cos(h), sin = Math.sin(h);
    const wx = lg.position.x + it.ox * cos + it.oz * sin;
    const wz = lg.position.z - it.ox * sin + it.oz * cos;
    const wy = (lg.position.y || 0) + it.oy;
    lg.remove(it.g);
    root.add(it.g);
    it.g.position.set(wx, wy, wz);
    it.g.rotation.set(0, h, 0);
    debris.push({
      g: it.g, x: wx, y: wy, z: wz, half: it.half,
      vx: ps.vx * 0.6 + (Math.random() - 0.5) * 3.2,
      vy: 2.2 + Math.random() * 1.6,
      vz: ps.vz * 0.6 + (Math.random() - 0.5) * 3.2,
      rx: (Math.random() - 0.5) * 6, ry: (Math.random() - 0.5) * 4, rz: (Math.random() - 0.5) * 6,
      rest: 0,
    });
    toast('Rầm! Một món hàng văng xuống đường…', 'Crash! An item flew off the load…', '#ff8a65');
    if (ctx.audio && ctx.audio.impact) ctx.audio.impact('ped', 6);
  }

  function finishJob(success) {
    if (!job) return;
    const def = job.def;
    let alive = 0;
    for (const it of job.items) if (!it.fallen) alive++;
    const total = job.items.length;
    const perfect = success && alive === total;
    if (success) {
      let pay = Math.round(def.pay * (alive / total));
      if (perfect) pay = Math.round(pay * 1.25);
      ps.money += pay;
      save.perfect += perfect ? 1 : 0;
      if (pay > save.bestPay) save.bestPay = pay;
      const tip = perfect ? ' Khách cho thêm tiền vì chạy êm như ru!' : '';
      toast('Giao "' + def.name + '" tới nơi! Còn nguyên ' + alive + '/' + total + ' món — tiền công ' + fmtVND(pay) + '.' + tip,
        'Delivered ' + def.en + '! ' + alive + '/' + total + ' items survived — pay ' + fmtVND(pay) + '.' + tip, '#ffd54a');
      feed(
        'Giao "' + def.name + '" xong! Còn nguyên ' + alive + '/' + total + ' món, tiền công ' + fmtVND(pay) + '.' +
        (perfect ? ' Chủ tiệm cho thêm tiền vì đi êm.' : ' Món nào rơi vỡ thì trừ vào tiền công đấy…') +
        ' Bình luận: "chở kiểu này mà vẫn có tiền à?"',
        'Delivered ' + def.en + ' intact-ish: ' + alive + '/' + total + ' items survived, pay ' + fmtVND(pay) + '.' +
        (perfect ? ' The shop threw in a tip for smooth riding.' : ' The broken bits come out of next month salary…') +
        ' Comments: "that pay barely covers the walk"',
        'bulky');
    } else {
      save.fails++;
      toast('Hết giờ! Khách hủy đơn "' + def.name + '" — coi như chở hàng đi dạo một vòng…',
        'Out of time! The customer cancelled the ' + def.en + ' job…', '#ff8a65');
      feed(
        'Đơn "' + def.name + '" hết giờ, khách hủy. Chủ hàng mắng cho một trận, không được đồng nào! Bình luận: "kiếp làm thuê là thế"',
        'The ' + def.en + ' job ran out of time — customer cancelled and the shop owner yelled, not a single đồng!! Comments: "wage slave life"',
        'bulky');
    }
    // clean up the load + any debris on the street
    root.remove(job.lg);
    for (let i = debris.length - 1; i >= 0; i--) root.remove(debris[i].g);
    debris.length = 0;
    beacon.visible = false;
    clearMark();
    job = null;
    cdT = JOB_CD;
    persist();
  }

  // ---------------- update ----------------
  function update(h) {
    if (ctx.state.paused) return;
    cdT -= h;
    ft += h;

    // fallen-item debris: ballistic tumble, bounce, then fade away
    for (let i = debris.length - 1; i >= 0; i--) {
      const d = debris[i];
      if (d.rest > 0) {
        d.rest += h;
        if (d.rest > 4) {
          const k = Math.max(0, 1 - (d.rest - 4) / 2);
          d.g.scale.setScalar(k);
        }
        if (d.rest > 6) { root.remove(d.g); debris.splice(i, 1); }
        continue;
      }
      d.vy -= GRAV * h;
      d.x += d.vx * h; d.y += d.vy * h; d.z += d.vz * h;
      d.g.position.set(d.x, d.y, d.z);
      d.g.rotation.x += d.rx * h;
      d.g.rotation.y += d.ry * h;
      d.g.rotation.z += d.rz * h;
      // LOI: land on the actual ground (bridge decks are raised, not y=0)
      const gy0 = (city && city.groundY) ? (city.groundY(d.x, d.z) || 0) : 0;
      const fl = gy0 + d.half * 0.5;
      if (d.y <= fl) {
        d.y = fl;
        if (Math.abs(d.vy) > 2.5) { d.vy = -d.vy * 0.28; d.vx *= 0.5; d.vz *= 0.5; d.rx *= 0.4; d.rz *= 0.4; }
        else {
          d.rest = 0.01;
          d.vx = d.vy = d.vz = 0;
          d.g.rotation.x = 0; d.g.rotation.z = 0;
        }
      }
    }
    if (!job) return;

    job.t += h;
    job.hitCd -= h;
    const vs = ps.vehicle && ps.vehicle.state;
    const onFoot = ps.onFoot || !vs;

    // walking off mid-job: the load waits for you (8s grace, then cancelled)
    if (onFoot) {
      if (job.onFootT === 0) {
        toast('Hàng cồng kềnh, không vác bộ được đâu! Quay lại xe ngay (8 giây)',
          'This load is bulky — you need a vehicle! Get back (8s)', '#ff8a65');
      }
      job.onFootT += h;
      if (job.onFootT > 8) finishJob(false);
      return;
    }
    job.onFootT = 0;

    // the load follows the bike, tilted by lean
    const lh = vs.heading;
    const back = 1.15;
    job.lg.position.set(vs.x - Math.sin(lh) * back, vs.y || 0, vs.z - Math.cos(lh) * back);
    job.lg.rotation.y = lh;
    job.lg.rotation.z = (vs.steer || 0) * 0.05 + Math.sin(job.t * 7.3) * 0.015;

    // stress model: hard braking + sharp turns + crashes shake items loose
    const decel = (job.prevSpeed - vs.speed) / Math.max(h, 0.001);
    job.prevSpeed = vs.speed;
    let calm = true;
    // NOTE: vs._hit is consumed (nulled) by the core inside player.update, before
    // addons run — the observable crash signal is ctx.state.impact (camera contract).
    const imp = ctx.state && ctx.state.impact;
    if (imp && imp.t !== lastImpT && job.hitCd <= 0) {   // one-shot crash impulse on every item
      lastImpT = imp.t;
      job.hitCd = 0.9;
      for (const it of job.items) if (!it.fallen) it.stress += 0.5;
      calm = false;
      toast('Xóc quá! Hàng trên xe nảy tưng tưng…', 'Impact! The load bounced merrily…', '#ff8a65');
      if (ctx.audio && ctx.audio.impact) ctx.audio.impact('ped', 5);
    }
    const steerAbs = Math.abs(vs.steer || 0);
    const turnK = steerAbs * (vs.speed / 22) * (vs.speed / 22);
    for (const it of job.items) {
      if (it.fallen) continue;
      if (decel > 4.5) { it.stress += (decel - 4.5) * 0.13 * h; calm = false; }
      if (turnK > 0.16 && vs.speed > 6) { it.stress += turnK * 0.55 * h; calm = false; }
      if (calm) it.stress = Math.max(0, it.stress - 0.12 * h);
      if (it.stress >= it.grip) fallItem(it);
    }

    // arrival / timeout
    const dd = Math.hypot(ps.x - job.dest.x, ps.z - job.dest.z);
    if (dd < 4.5) { finishJob(true); return; }
    if (job.t > job.time) { finishJob(false); return; }

    job.hintT -= h;
    if (job.hintT <= 0) {
      job.hintT = 8;
      toast('Còn ' + Math.round(dd) + 'm tới điểm giao — ' + Math.ceil(job.time - job.t) + 's. Đi nhẹ nhàng thôi!',
        Math.round(dd) + 'm to the drop-off — ' + Math.ceil(job.time - job.t) + 's left. Ride gently!', '#ffd54a');
    }
  }

  function frame() {
    if (ctx.state.paused) return;
    if (job) {
      for (const it of job.items) {
        if (it.fallen) continue;
        it.g.rotation.z = Math.sin(ft * 8 + it.ph) * 0.05 * (1 + it.stress * 2.2);
      }
    }
  }

  // ---------------- map layer ----------------
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      if (!job) return;
      const k = S / 360;
      const [x, y] = W2M(job.dest.x, job.dest.z);
      const r = (big ? 7 : 6) * k * (1 + 0.25 * Math.sin(ft * 6));
      g.fillStyle = '#ffd54a';
      g.strokeStyle = '#000'; g.lineWidth = 2 * k;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#000'; g.font = 'bold ' + Math.round(9 * k + 2) + 'px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('$', x, y + 0.5);
      for (const d of debris) {
        if (d.rest <= 0) continue;
        const [dx, dy] = W2M(d.x, d.z);
        g.fillStyle = 'rgba(230,90,60,0.9)';
        g.beginPath(); g.arc(dx, dy, 2.4 * k + 1, 0, Math.PI * 2); g.fill();
      }
    });
  }

  // ---------------- key ----------------
  function key(e) {
    if (e.code !== 'F2' || e.repeat) return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    if (job) {
      const dd = Math.hypot(ps.x - job.dest.x, ps.z - job.dest.z);
      toast('Đang chở "' + job.def.name + '" — còn ' + Math.round(dd) + 'm, ' + Math.ceil(job.time - job.t) + 's!',
        'Hauling ' + job.def.en + ' — ' + Math.round(dd) + 'm to go, ' + Math.ceil(job.time - job.t) + 's left!', '#ffd54a');
      return true;
    }
    if (cdT > 0) { toast('Vừa chở xong, nghỉ tay chút đã… còn ' + Math.ceil(cdT) + ' giây', 'One job at a time… ' + Math.ceil(cdT) + 's left', '#ffb74d'); return true; }
    if (ps.onFoot || !ps.vehicle) {
      toast('Phải có xe đã! Hàng này cồng kềnh lắm — ra chỗ đỗ xe lấy xe đi',
        'Get a vehicle first! This load is bulky', '#ffb74d');
      return true;
    }
    if (missionBusy()) { toast('Đang dở nhiệm vụ khác — xong rồi hẵng chở hàng', 'Finish the current mission first', '#ffb74d'); return true; }
    return startJob();
  }

  // small test/debug handle — GH === ctx
  ctx.bulky = {
    get job() { return !!job; },
    get alive() { let n = 0; if (job) for (const i of job.items) if (!i.fallen) n++; return n; },
    get total() { return job ? job.items.length : 0; },
    get debris() { return debris.length; },
    get dest() { return job ? { x: job.dest.x, z: job.dest.z } : null; },
    get name() { return job ? job.def.name : null; },
  };

  return {
    id: 'bulky',
    key,
    start() {
      // phone app — job pickup lives on the phone, F2 stays as legacy (VIEC code12)
      const ph = (ctx.addons || []).find((a) => a.id === 'phone');
      if (ph && typeof ph.registerApp === 'function') {
        try { ph.registerApp({ id: 'bulky', icon: '🛋️', vi: 'Hàng cồng kềnh', en: 'Bulky load', bg: 'linear-gradient(135deg,#455a64,#263238)', open: () => { if (!job && cdT <= 0 && !ps.onFoot && ps.vehicle && !missionBusy()) startJob(); } }); } catch { /* optional */ }
      }
      if (job) {
        root.remove(job.lg);
        for (let i = debris.length - 1; i >= 0; i--) root.remove(debris[i].g);
        debris.length = 0;
        job = null;
      }
      beacon.visible = false;
      clearMark();
      cdT = 0;
    },
    update,
    frame,
    helpTitle: ['Chở hàng cồng kềnh', 'Bulky-load deliveries'],
    help: [
      { key: 'F2', vi: 'Nhận đơn giao hàng cồng kềnh (tủ lạnh, cây quất, 50 thùng bia, sofa, bể cá…)', en: 'Take a bulky delivery job (fridge, kumquat tree, 50 beer crates, sofa, fish tank…)' },
      { key: '—', vi: 'Phanh gấp, ôm cua gắt hay va chạm là hàng văng — trả công theo số món còn nguyên, đủ hết thì được thưởng thêm!', en: 'Hard braking, sharp turns or crashes shake items loose — paid by what survives, perfect runs earn a tip!' },
    ],
  };
}
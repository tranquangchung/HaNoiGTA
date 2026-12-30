// tro_muoidua.js — nhiệm vụ 10 "Họp lớp": mười đứa trẻ trên một chiếc xe, chạy giữ thăng bằng.
// Pha: 'board' (cả lớp trèo xe, <6s, Enter bỏ qua) -> 'ride' (con lắc đảo: nghiêng bên nào
// bấm mũi tên bên kia) -> 'nga' (quá 35°: cả lớp văng ra đường, 2s sau tự trèo lên — không
// thua nhiệm vụ) -> 'den' (tới quán, giảm tốc, thắng). Trong nhiệm vụ giới hạn tốc độ xe ở
// VCAP (~35 km/h); hết nhiệm vụ xe chạy bình thường lại (chỉ shave trong tick, không đổi TUN).
const VCAP = 9.7;                       // ~35 km/h — giới hạn trong nhiệm vụ
const CRASH = 0.61;                     // nghiêng quá ~35° là đổ
const WIN_R = 11;                       // mét tới quán là tới nơi
const KID_SC = 0.84, TOP_SC = 0.8;
const SHIRTS = [0xe74c3c, 0xf39c12, 0xf1c40f, 0x27ae60, 0x16a085,
  0x2980b9, 0x8e44ad, 0xe84393, 0xecf0f1, 0xd35400];
const TOASTS = [
  ['Ai giẫm vào mặt tao đấy?', 'Who is stepping on my face?'],
  ['Đứa nào ôm chặt thế?', 'Who is hugging that tight?'],
  ['Rẽ thì bảo trước nhé!', 'Give a heads-up before you turn!'],
  ['Tao rơi mất một chiếc dép rồi!', 'I lost a sandal!'],
];

const stateOf = (K) => K.ctx && K.ctx.player && K.ctx.player.state;
const gyOf = (K, x, z) => {
  try { return (K.ctx.city && K.ctx.city.groundY && K.ctx.city.groundY(x, z)) || 0; } catch (e) { return 0; }
};
function castOf(K, g) {
  const list = (K.ctx && K.ctx.storyCast && K.ctx.storyCast.list) || [];
  return list.find((e) => e.g === g) || null;
}

// Mười chỗ ngồi, hệ local của body (gốc ~ mặt đất, +z là đầu xe). Kim tự tháp:
// 1 đứa ngồi trước mặt Minh (quay về phía anh), 3 đứa ngồi sau theo hàng, 2 đứa đứng
// hai bên bám, 3 đứa ngồi trên vai hàng dưới, 1 đứa đứng trên đỉnh dang tay.
function seatsOf(v) {
  const sl = v.seatLocal || { x: 0, y: 0.6, z: -0.12 };
  const SY = sl.y - 0.81;                                  // anchor ngồi — công thức rider
  const tz = (slot) => sl.z + 0.1 - 0.48 - slot * 0.42;
  return [
    { x: 0, y: SY + 0.1, z: sl.z + 0.34, ry: Math.PI, sc: 0.82, tier: 0.15 },
    { x: 0, y: SY, z: tz(1), tier: 0.35 },
    { x: 0, y: SY, z: tz(2), tier: 0.35 },
    { x: 0, y: SY, z: tz(3), tier: 0.35 },
    { x: -0.76, y: 0.03, z: sl.z - 0.3, tier: 0.55, stand: 1 },
    { x: 0.76, y: 0.03, z: sl.z - 0.3, tier: 0.55, stand: 1 },
    { x: 0, y: SY + 0.2, z: tz(1), tier: 0.9 },
    { x: 0, y: SY + 0.2, z: tz(2), tier: 0.9 },
    { x: 0, y: SY + 0.2, z: tz(3), tier: 0.9 },
    { x: 0, y: SY + 1.12, z: tz(2), sc: TOP_SC, tier: 1.35, stand: 1 },
  ];
}

// tư thế tay + khoá rotation vào nhiệm vụ (cast.tick không ghi đè người đã ngồi)
function seatInit(K, p, seat) {
  const e = castOf(K, p.grp);
  if (!e || !e.char) return;
  e.own = true;
  e.char.setPose(seat.stand ? 'stand' : 'drive', 0);
  p.aR = e.arm || null;
  p.aL = e.char.group.getObjectByName('UpperArmL') || null;
  if (seat.tier > 1) {                                     // đỉnh: dang rộng tay
    p.aRz = -1.5; p.aLz = 1.5;
    if (p.aR) p.aR.rotation.set(0, 0, -1.5);
    if (p.aL) p.aL.rotation.set(0, 0, 1.5);
  } else if (seat.stand) {                                 // hai bên: ôm chặt
    p.aRz = 0.35; p.aLz = -0.35;
    if (p.aR) p.aR.rotation.set(-0.9, 0, 0.35);
    if (p.aL) p.aL.rotation.set(-0.9, 0, -0.35);
  }
}

// cả lớp nghiêng theo thân xe: tầng trên nghiêng nhiều hơn, tay vẫy theo độ nghiêng
function poseRide(K, st, h) {
  const lean = st.lean;
  for (let i = 0; i < st.kids.length; i++) {
    const p = st.kids[i], seat = st.seats[i];
    if (p.st !== 'seat') continue;
    const g = p.grp, w = seat.tier;
    const wob = Math.sin(st.t * 6.3 + i * 1.7) * 0.05 * Math.min(1, Math.abs(lean) * 3 + 0.15);
    g.position.set(seat.x + lean * w * 0.1, seat.y, seat.z);
    g.rotation.set(-0.04 - w * 0.03, seat.ry || 0, (seat.ry ? -1 : 1) * (lean * w * 0.8 + wob));
    const e = castOf(K, g);
    if (e && e.char) {
      e.char.update(h);
      const amp = Math.min(1, Math.abs(lean) * 2.2);
      if (seat.stand) {
        if (p.aR) p.aR.rotation.z = p.aRz + Math.sin(st.t * 7 + i) * 0.35 * amp;
        if (p.aL) p.aL.rotation.z = p.aLz - Math.sin(st.t * 7 + i) * 0.35 * amp;
      }
    }
  }
}

function startRide(st, K) {
  st.phase = 'ride'; st.lean = 0; st.noise = 0; st.pspd = null;
  st.toastT = 7 + Math.random() * 5;
  K.toast('Giữ thăng bằng! Xe nghiêng bên nào thì bấm mũi tên bên kia.',
    'Keep your balance! Bike tips one way — press the arrow key on the other side.', '#8aff6a');
}

function spawnKids(st, K, v) {
  const s = stateOf(K);
  const bx = v.group.position.x, bz = v.group.position.z;
  st.seats = seatsOf(v);
  st.kids = []; st.wt = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.35;
    const r = 3.2 + (i % 3) * 0.8;
    const g = K.realPerson(SHIRTS[i], '');
    if (!g) continue;
    g.scale.setScalar(st.seats[i].sc || KID_SC);
    const e = castOf(K, g);
    if (e) e.own = true;                                   // nhiệm vụ tự xoay người
    const p = K.pax({ custom: g, x: bx + Math.cos(a) * r, z: bz + Math.sin(a) * r,
      seat: st.seats[i], climbT: 0.8 });
    if (p) { st.kids.push(p); st.wt.push(0.25 + st.kids.length * 0.3); }
  }
}

// Enter (hoặc an toàn quá 10s): xếp cả lớp lên xe ngay, không chờ trèo
function seatAll(st, K) {
  const s = stateOf(K), v = s && s.vehicle;
  if (!v || !st.seats) return false;
  const vb = v.group.children[0];
  for (let i = 0; i < st.kids.length; i++) {
    const p = st.kids[i], seat = st.seats[i], g = p.grp;
    if (p.st === 'seat') continue;
    if (g.parent) g.parent.remove(g);
    vb.add(g);
    g.position.set(seat.x, seat.y, seat.z);
    g.rotation.set(0, seat.ry || 0, 0);
    p.st = 'seat'; p.t = 0; p.body = vb; p.veh = v;
    p.bust0 = (K.ctx.police && K.ctx.police.bustedCount) || 0;
    seatInit(K, p, seat);
  }
  startRide(st, K);
  return true;
}

function boardStep(h, st, K) {
  const s = stateOf(K), v = s && s.vehicle;
  st.bt += h;
  if (!v) return;                                          // chờ Minh lên xe
  if (!st.seats) spawnKids(st, K, v);
  for (const p of st.kids) {
    if ((p.st === 'wait' || p.st === 'idle') && st.bt >= st.wt[st.kids.indexOf(p)]) {
      p.climbT = 0.8; p.board();
    }
  }
  let all = st.kids.length > 0;
  for (const p of st.kids) if (p.st !== 'seat') all = false;
  if (all) startRide(st, K);
  else if (st.t > 10) seatAll(st, K);                      // lưới an toàn, hy vọng không tới
}

// quá nghiêng: cả lớp văng ra đường, xe đổ bên, 2s sau tự trèo lên lại
function crash(st, K) {
  const s = stateOf(K), v = s.vehicle, T = K.THREE;
  st.phase = 'nga'; st.nt = 0; st.crashes++;
  K.cue('ĐỔ XE!', 'WIPEOUT!', '#ff4d6d', 1.2, 1.2);
  K.toast('Lớp trưởng: Đứa nào thở mạnh đấy? Lên lại, đi tiếp!',
    'Class president: Easy on the breathing! Back on, keep going!', '#ffd166');
  const hd = v ? v.group.rotation.y : 0;
  const tmp = new T.Vector3();
  for (const p of st.kids) {
    if (p.st !== 'seat') continue;
    const g = p.grp, vb = p.body;
    if (!vb) continue;
    vb.updateWorldMatrix(true, false);
    tmp.copy(g.position); vb.localToWorld(tmp);
    vb.remove(g); K.ctx.scene.add(g); g.position.copy(tmp);
    g.rotation.set(0, hd, 0);
    p.st = 'fly'; p.t = 0; p.body = null; p.veh = null;
    const side = Math.random() < 0.5 ? -1 : 1;
    const rx = -Math.cos(hd) * side, rz = Math.sin(hd) * side;   // phía bên người lái
    p.fl = {
      vx: rx * (2.4 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.2,
      vz: rz * (2.4 + Math.random() * 2.2) + (Math.random() - 0.5) * 1.2,
      vy: 2 + Math.random() * 2,
      wx: (Math.random() - 0.5) * 10, wz: (Math.random() - 0.5) * 10,
      land: false,
    };
  }
}

function ngaStep(h, st, K) {
  const s = stateOf(K), v = s && s.vehicle, vs = v && v.state;
  st.nt += h;
  if (vs) {
    const k = Math.exp(-3.2 * h);
    vs.vx *= k; vs.vz *= k; vs.speed *= k;
    if (st.nt < 1.4) { vs.lean += (1.25 - vs.lean) * Math.min(1, 6 * h); vs.pitch = 0; }
    else vs.lean *= Math.exp(-3 * h);                      // dựng xe lại
  }
  for (const p of st.kids) {
    if (p.st !== 'fly') continue;
    const g = p.grp, f = p.fl;
    g.position.x += f.vx * h; g.position.z += f.vz * h;
    if (!f.land) {
      f.vy -= 9.8 * h; g.position.y += f.vy * h;
      g.rotation.x += f.wx * h; g.rotation.z += f.wz * h;
      const gy = gyOf(K, g.position.x, g.position.z) + 0.02;
      if (g.position.y <= gy && f.vy < 0) {
        g.position.y = gy;
        if (f.vy < -3) { f.vy *= -0.35; f.wx *= 0.35; f.wz *= 0.35; }   // nảy một cái
        else { f.land = true; f.vx = f.vz = 0; }
      }
    }
  }
  if (st.nt <= 2) return;
  for (const p of st.kids) {
    if (p.st === 'fly' && p.fl.land) { p.st = 'idle'; p.t = 0; }
    if (p.st === 'idle' && K.dist(p.grp.position.x, p.grp.position.z) > 10) p.respawn(K.px(), K.pz());
  }
  let pending = false;
  for (const p of st.kids) {
    if (p.st === 'idle') { p.climbT = 0.8; p.board(); }
    if (p.st !== 'seat') pending = true;
  }
  if (!pending) { st.phase = 'ride'; st.lean = 0; st.noise = 0; st.pspd = null; }
}

function rideStep(h, st, K) {
  const s = stateOf(K), v = s.vehicle, vs = v && v.state;
  const inp = (K.ctx && K.ctx.input) || {};
  st.remain = Math.round(Math.hypot(K.px() - st.dest.x, K.pz() - st.dest.z));
  // giới hạn ~35 km/h trong nhiệm vụ (hết nhiệm vụ shave dừng — xe lại thường)
  if (vs && vs.speed > VCAP) {
    const k = VCAP / vs.speed;
    vs.vx *= k; vs.vz *= k; vs.speed = VCAP;
    if (s.speed > VCAP) s.speed = VCAP;
  }
  // ai đó vừa xuống xe (bị bắt / Minh bộ hành): gọi trèo lại, thăng bằng tạm pause
  let aboard = 0;
  for (const p of st.kids) if (p.st === 'seat') aboard++;
  if (aboard < st.kids.length) {
    for (const p of st.kids) {
      if (p.st === 'idle' || p.st === 'wait') {
        if (K.dist(p.grp.position.x, p.grp.position.z) > 9) p.respawn(K.px(), K.pz());
        else { p.climbT = 0.85; p.board(); }
      }
    }
    poseRide(K, st, h);
    return;
  }
  // con lắc đảo: càng nhanh càng khó giữ; rẽ thì nghiêng ra ngoài; ga/phanh mạnh làm nghiêng
  const spd = vs ? vs.speed : 0;
  const sn = Math.min(1.3, spd / VCAP);
  st.noise += (Math.random() - 0.5) * h * 5;
  st.noise *= Math.exp(-1.8 * h);
  if (st.pspd != null && st.pspd - spd > 2.2) st.noise += (Math.random() - 0.5) * 5.5; // xe NPC va nhẹ
  st.pspd = spd;
  let dL = (0.3 + 0.62 * sn) * st.lean;
  dL += st.noise * (0.45 + 0.75 * sn);
  if (inp.f) dL += Math.sin(st.t * 9.1) * 0.3 * sn;
  if (inp.brake) dL += Math.sin(st.t * 12.7) * 0.55;
  if (inp.run && inp.f && spd > 1.2) {                     // Shift: wheelie + nghiêng dữ
    dL += Math.sin(st.t * 15.3) * 1.8;
    if (vs) vs.pitch = -0.3;
  }
  // an arrow pulls the pile back hard, but tips it over only slowly: a long turn must be possible.
  // The turn itself throws everybody outwards, much more when fast.
  const kd = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  if (kd) dL += kd * (st.lean * kd < -0.02 ? 1.7 : 0.35) - kd * Math.min(1, spd / 3) * (0.2 + 1.5 * sn * sn);
  st.lean += dL * h;
  poseRide(K, st, h);
  if (Math.abs(st.lean) > CRASH) { crash(st, K); return; }
  // đôi khi mấy câu than vãn của bọn trẻ — mỗi câu một lần
  st.toastT -= h;
  if (st.toastT <= 0 && st.qi < TOASTS.length) {
    const t = TOASTS[st.qi++];
    K.toast(t[0], t[1], '#ffd166');
    st.toastT = 11 + Math.random() * 8;
  }
  // tới quán: tắt beacon, giảm tốc rồi thắng
  if (st.remain <= WIN_R) {
    st.phase = 'den';
    K.setBeacon([]);
    if (st.lt) { K.dropProp(st.lt); st.lt = null; }
    const lt2 = K.realPerson(0x2f5d9b, 'Lớp trưởng');      // lớp trưởng đứng sẵn ở quán
    if (lt2) st.lt = K.addProp(lt2, st.dest.x + 2.2, st.dest.z + 1.5);
  }
}

function denStep(h, st, K) {
  const s = stateOf(K), v = s.vehicle, vs = v && v.state;
  st.remain = 0;
  if (vs) { const k = Math.exp(-3 * h); vs.vx *= k; vs.vz *= k; vs.speed *= k; }
  st.lean *= Math.exp(-3 * h);
  poseRide(K, st, h);
  if (!st.said && (!vs || vs.speed < 0.6)) { st.said = true; K.succeed(); }
}

// ---------------------------------------------------------------- khung nhiệm vụ
function init(st, def, spot, K) {
  const s = stateOf(K), v = s && s.vehicle;
  st.phase = 'board'; st.bt = 0;
  st.lean = 0; st.noise = 0; st.pspd = null; st.crashes = 0; st.qi = 0;
  st.remain = 0; st.toastT = 0;
  st.dest = K.resolveSpot(def.params.spot) || { x: spot.x, z: spot.z };
  K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 30 }]);
  // lớp trưởng đứng cạnh nhóm chờ (khung đã gỡ NPC giao nhiệm vụ lúc bắt đầu)
  const lt = K.realPerson(0x2f5d9b, 'Lớp trưởng');
  if (lt) {
    const bx = v ? v.group.position.x : spot.x, bz = v ? v.group.position.z : spot.z;
    st.lt = K.addProp(lt, bx - 2.4, bz + 1.8);
    try { K.ctx.storyCast.waver(lt); } catch (e) { /* không bắt buộc */ }
  }
  st.kids = []; st.seats = null; st.wt = [];
  if (v) spawnKids(st, K, v);
}

function tick(h, st, def, K) {
  if (K.dead()) return;
  if (st.phase === 'board') { boardStep(h, st, K); return; }
  if (st.phase === 'nga') { ngaStep(h, st, K); return; }
  if (st.phase === 'den') { denStep(h, st, K); return; }
  rideStep(h, st, K);
}

function key(e, st, def, K) {
  if (st.phase === 'board' && e && e.code === 'Enter' && seatAll(st, K)) return true;
  return false;
}

function hud(st, def, en) {
  const bar = Math.min(1, Math.abs(st.lean || 0) / CRASH);
  if (st.phase === 'board') return { prog: en ? 'The class is climbing on…' : 'Cả lớp đang lên xe…', bar };
  if (st.phase === 'den') return { prog: en ? 'At the cafe!' : 'Tới quán rồi!', bar };
  return { prog: en ? (st.remain || 0) + ' m to the cafe' : 'Còn ' + (st.remain || 0) + ' m', bar };
}

export const troMuoiDua = { init, tick, hud, key };
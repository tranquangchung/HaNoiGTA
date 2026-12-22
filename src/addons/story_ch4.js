// src/addons/story_ch4.js
// Chương 4 — "Chở cả thế giới trên xe máy" — nhiệm vụ 16–20.
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// KHÔNG import gì cả — mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) — vì vậy prop của chương này
// KHÔNG đăng ký qua K.addProp (dropProp sẽ dispose geometry chung); thay vào đó
// track trong st.mine và gỡ sạch trong end(). NPC/xe đỗ tạo bằng K.makeNpc /
// K.makeParkedScooter (geometry mới mỗi lần) thì vẫn dùng K.addProp cho khung quản lý.

// ------------------------------------------------------------------ shared props
let SH = null;
function sh(K) {
  if (!SH) {
    const T = K.THREE;
    SH = {
      box: new T.BoxGeometry(1, 1, 1),
      cyl: new T.CylinderGeometry(0.5, 0.5, 1, 12),
      sph: new T.SphereGeometry(0.5, 10, 8),
      mats: {},
    };
  }
  return SH;
}
function mat(K, color) {
  const S = sh(K);
  if (!S.mats[color]) S.mats[color] = new K.THREE.MeshLambertMaterial({ color });
  return S.mats[color];
}
// blk/cylM/sphM: khối đơn giản dùng geometry chung; tham số là kích thước đầy đủ.
function blk(K, color, w, h, d, x, y, z) {
  const m = new K.THREE.Mesh(sh(K).box, mat(K, color));
  m.scale.set(w, h, d);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function cylM(K, color, dia, h, x, y, z) {
  const m = new K.THREE.Mesh(sh(K).cyl, mat(K, color));
  m.scale.set(dia, h, dia);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function sphM(K, color, dia, x, y, z) {
  const m = new K.THREE.Mesh(sh(K).sph, mat(K, color));
  m.scale.set(dia, dia, dia);
  m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function person(K, shirt, s) {
  const g = new K.THREE.Group();
  g.add(blk(K, shirt, 0.46 * s, 0.62 * s, 0.28 * s, 0, 0.98 * s, 0));
  g.add(sphM(K, K.KIT.skin, 0.34 * s, 0, 1.46 * s, 0));
  g.add(sphM(K, K.KIT.hair, 0.37 * s, 0, 1.54 * s, -0.03 * s));
  g.add(blk(K, K.KIT.denim, 0.36 * s, 0.62 * s, 0.24 * s, 0, 0.36 * s, 0));
  return g;
}
// Gỡ obj khỏi parent mà KHÔNG dispose (geometry chung của module).
function unprop(obj) {
  if (obj && obj.parent) obj.parent.remove(obj);
}
function clearMine(st) {
  if (!st || !st.mine) return;
  while (st.mine.length) unprop(st.mine.pop());
}

// ------------------------------------------------------------------ toán học nhỏ
function dpt(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }
function lerpPt(a, b, t) { return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }; }
// Point A→B vuông góc với AB, dài len (bên trái hoặc phải tuỳ dấu).
function perpPt(a, b, len) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const L = Math.hypot(dx, dz) || 1e-6;
  return { x: (a.x + b.x) / 2 + (-dz / L) * len, z: (a.z + b.z) / 2 + (dx / L) * len };
}
// Tọa độ local trong group xe (rotation.y = heading) ra thế giới.
function localToWorld(vs, lx, lz) {
  const c = Math.cos(vs.heading), s = Math.sin(vs.heading);
  return { x: vs.x + lx * c + lz * s, z: vs.z - lx * s + lz * c };
}
// Đoạn thẳng A→B có cắt hình tròn nào (sạp hàng) không — chặn tầm nhìn.
function segBlocked(ax, az, bx, bz, circles) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz || 1e-6;
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    let t = ((c.x - ax) * dx + (c.z - az) * dz) / L2;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const px = ax + dx * t - c.x, pz = az + dz * t - c.z;
    if (px * px + pz * pz < c.r * c.r) return true;
  }
  return false;
}
function groundAt(K, x, z) {
  let y = 0;
  try { if (K.ctx.city && K.ctx.city.groundY) y = K.ctx.city.groundY(x, z) || 0; } catch (e) { y = 0; }
  return y;
}

// ------------------------------------------------------------------ xe & hàng
function vehOf(K) {
  const ps = K.ctx.player && K.ctx.player.state;
  return ps && ps.vehicle ? ps.vehicle : null;
}
function steerOf(K) {
  const v = vehOf(K);
  return v && v.state ? v.state.steer || 0 : 0;
}
// Hàng/gia đình attach vào xe khi đang cưỡi; xuống xe thì đặt tại chỗ xe đứng.
// st.rideV ghi xe đang mang — đổi xe sẽ re-attach.
function ridePlace(K, st, cargo, lx, ly, lz) {
  const v = vehOf(K);
  if (K.onScooter() && v && v.group) {
    if (st.rideV !== v) {
      v.group.add(cargo); // three.js tự gỡ khỏi parent cũ
      cargo.position.set(lx, ly, lz);
      cargo.rotation.set(0, 0, 0);
      st.rideV = v;
    }
  } else if (st.rideV) {
    const vs = st.rideV.state;
    st.rideV.group.remove(cargo);
    K.ctx.scene.add(cargo);
    cargo.position.set(vs.x, vs.y || 0, vs.z);
    cargo.rotation.set(0, vs.heading, 0);
    st.rideV = null;
  }
}
// Gỡ hàng khỏi xe (gọi trong end()).
function rideDetach(K, st) {
  if (st.rideV && st.cargo) st.rideV.group.remove(st.cargo);
  st.rideV = null;
}

// ------------------------------------------------------------------ SPOTS
// V1 map không có chợ Đồng Xuân / Hàng Bông / Long Biên thật — chọn điểm hợp lý
// trong city.pois + LAYOUT (ghi rõ trong BAO_CAO_Q3.md). Không hard-code tọa độ.
export const SPOTS = {
  doxuan: (city, LAYOUT) => {
    const ms = city && city.pois && city.pois.marketSpots && city.pois.marketSpots[0];
    if (ms) return { x: ms[0], z: ms[1], name: 'chợ Đồng Xuân' };
    const oq = LAYOUT.oq;
    return { x: oq.x0 + 30, z: (oq.z0 + oq.z1) / 2, name: 'chợ Đồng Xuân' };
  },
  hangbong: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    const oq = LAYOUT.oq;
    const cx = oqc ? oqc.x : (oq.x0 + oq.x1) / 2;
    const cz = oqc ? oqc.z : (oq.z0 + oq.z1) / 2;
    return { x: cx + 30, z: cz + 150, name: 'phố Hàng Bông' };
  },
  // Nhà hàng tiệc cưới — bờ đông-nam hồ Gươm, gần khu phố cổ.
  nhadahang: (city, LAYOUT) => {
    const lake = LAYOUT.lake;
    const a = -0.55;
    return { x: lake.x + Math.cos(a) * lake.rx * 1.18, z: lake.z + Math.sin(a) * lake.rz * 1.18, name: 'nhà hàng tiệc cưới' };
  },
  // Nhà cô Lan — đầu cầu Long Biên, phía này sông.
  nhalan: (city, LAYOUT) => {
    const b = (city && city.pois && city.pois.longBien) || LAYOUT.longBien;
    return { x: b.x0 - 80, z: b.z + 40, name: 'nhà cô Lan' };
  },
};

// ==================================================================
// 16. TỦ LẠNH CŨ — thanh nghiêng: rẽ gấp/phanh gấp làm tăng, đi êm tự hồi.
// ==================================================================
function initFridge(st, def, spot, K) {
  st.tilt = 0; st.tilted = false; st.lastImp = -1; st.warnT = 0; st.mine = [];
  st.dest = K.resolveSpot('hangbo');
  // Tủ lạnh 80 cân: khối xám + tay nắm + dây chằng "dây phơi quần áo".
  const cab = new K.THREE.Group();
  cab.add(blk(K, 0xb8bcc4, 0.78, 1.12, 0.56, 0, 0.56, 0));
  cab.add(blk(K, 0x9aa0aa, 0.7, 0.5, 0.06, 0, 0.82, 0.29));
  cab.add(blk(K, 0x9aa0aa, 0.7, 0.5, 0.06, 0, 0.28, 0.29));
  cab.add(blk(K, 0x565b64, 0.06, 0.3, 0.06, 0.26, 0.62, 0.31));
  cab.add(blk(K, 0xd9c9a3, 0.84, 0.05, 0.6, 0, 0.62, 0)); // dây chằng
  const p0 = K.dryPoint(spot.x + 4, spot.z + 2);
  cab.position.set(p0.x, groundAt(K, p0.x, p0.z), p0.z);
  K.ctx.scene.add(cab);
  st.mine.push(cab);
  st.cargo = cab;
  st.parked = K.makeParkedScooter(K.KIT.scooter[0]);
  K.addProp(st.parked, p0.x + 1.4, p0.z + 0.4);
  K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 22 }]);
}
function tickFridge(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  st.t += h;
  ridePlace(K, st, st.cargo, 0, 0.5, -1.05);
  const v = vehOf(K);
  if (v && v.state) {
    const vs = v.state;
    const spd = Math.abs(vs.speed || 0);
    const sharp = Math.abs(vs.steer || 0) > 0.42 && spd > 5.5;
    const hardBrake = (vs.brake || 0) > 0.5 && spd > 6;
    if (sharp) st.tilt += P.tiltUp * h;
    if (hardBrake) st.tilt += P.tiltBrake * h;
    if (!sharp && !hardBrake) st.tilt -= P.tiltRec * h;
    if (spd < 2) st.tilt -= 0.4 * h; // đứng yên tự cân bằng
    st.tilt = K.clamp(st.tilt, 0, 1);
    // va chạm: cú kick một lần (pattern ctx.state.impact như bulky.js)
    const imp = K.ctx.state && K.ctx.state.impact;
    if (imp && imp.t !== st.lastImp) {
      st.lastImp = imp.t;
      if (!st.tilted) {
        st.tilt = K.clamp(st.tilt + P.tiltKick, 0, 1);
        K.toast('Cú va! Tủ lạnh nghiêng theo!', 'A bump! The fridge tips along!', '#ff4d6d');
      }
    }
    // tủ nghiêng theo lái khi đang chở hàng
    if (st.cargo.parent === v.group) {
      st.cargo.rotation.z = -K.clamp(vs.steer || 0, -1, 1) * st.tilt * 0.55;
    }
    st.warnT -= h;
    if (st.tilt > 0.7 && st.warnT <= 0 && !st.tilted) {
      st.warnT = 3;
      K.toast('Nghiêng! Đi êm thôi — dây chằng là dây phơi quần áo!', 'Tipping! Ride smooth — the strap is a clothesline!', '#ffd166');
    }
    if (st.tilt >= 1 && !st.tilted) {
      st.tilted = true;
      st.cargo.rotation.z = 1.25;
      K.fail();
      return;
    }
  }
  const d = dpt({ x: K.px(), z: K.pz() }, st.dest);
  st.dLast = d; // hud(st, def, en) không nhận K → distance do tick lưu lại
  if (K.onScooter() && d < P.arriveR) {
    K.succeed();
    return;
  }
}
function hudFridge(st, def, en) {
  const d = Math.round(st.dLast || 0);
  return {
    prog: en
      ? 'Fridge: ' + d + ' m to Hang Bo — tilt ' + Math.round(st.tilt * 100) + '%'
      : 'Tủ lạnh: còn ' + d + ' m tới Hàng Bồ — nghiêng ' + Math.round(st.tilt * 100) + '%',
    bar: 1 - st.tilt,
  };
}

// ==================================================================
// 17. HAI CON LỢN — lợn quẫy theo đợt; khi quẫy phải đi chậm/giữ thẳng.
// Lợn số 2 nhảy xuống theo kịch bản (vẫn thắng). Mất cả hai = thua.
// ==================================================================
function makePig(K) {
  const g = new K.THREE.Group();
  g.add(blk(K, 0xf2a7b3, 0.5, 0.4, 0.72, 0, 0.3, 0));
  g.add(sphM(K, 0xf2a7b3, 0.3, 0, 0.4, 0.42));
  g.add(blk(K, 0xe88fa0, 0.16, 0.12, 0.06, 0, 0.36, 0.56));
  g.add(blk(K, 0xe88fa0, 0.09, 0.16, 0.05, -0.16, 0.56, 0.4));
  g.add(blk(K, 0xe88fa0, 0.09, 0.16, 0.05, 0.16, 0.56, 0.4));
  for (const sx of [-0.16, 0.16]) for (const sz of [-0.24, 0.24]) g.add(blk(K, 0xd97f90, 0.09, 0.2, 0.09, sx, 0.1, sz));
  g.add(cylM(K, 0xe88fa0, 0.05, 0.16, 0, 0.44, -0.38));
  return g;
}
function initPigs(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.alive = 2; st.onBoard = [true, true]; st.s = [0, 0];
  st.wave = false; st.waveT = P.waveGap0; st.waveLeft = 0;
  st.prog = 0; st.scriptDone = false; st.walkers = []; st.lastImp = -1;
  st.start = { x: spot.x, z: spot.z };
  st.dest = K.resolveSpot('hangda');
  st.total = Math.max(1, dpt(st.start, st.dest));
  const rack = new K.THREE.Group();
  st.pigs = [makePig(K), makePig(K)];
  st.pigs[0].position.set(-0.27, 0, 0);
  st.pigs[1].position.set(0.27, 0, 0);
  rack.add(st.pigs[0], st.pigs[1]);
  const p0 = K.dryPoint(spot.x + 4, spot.z + 2);
  rack.position.set(p0.x, groundAt(K, p0.x, p0.z), p0.z);
  K.ctx.scene.add(rack);
  st.mine.push(rack);
  st.cargo = rack;
  st.parked = K.makeParkedScooter(K.KIT.scooter[1]);
  K.addProp(st.parked, p0.x + 1.4, p0.z + 0.4);
  K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 22 }]);
}
function pigJump(K, st, i, scripted) {
  if (!st.onBoard[i]) return;
  st.onBoard[i] = false;
  st.alive--;
  const pig = st.pigs[i];
  if (pig.parent !== K.ctx.scene) {
    let wx = pig.position.x, wz = pig.position.z;
    if (st.rideV && st.rideV.state && st.cargo) {
      // pig là con của rack, rack gắn vào xe — cộng cả offset của rack
      const w = localToWorld(st.rideV.state,
        st.cargo.position.x + pig.position.x, st.cargo.position.z + pig.position.z);
      wx = w.x; wz = w.z;
    }
    if (pig.parent) pig.parent.remove(pig);
    K.ctx.scene.add(pig);
    pig.position.set(wx, 0, wz);
    pig.rotation.set(0, 0, 0);
  }
  // đi bộ về hướng chợ (điểm xuất phát)
  const dx = st.start.x - pig.position.x, dz = st.start.z - pig.position.z;
  const L = Math.hypot(dx, dz) || 1e-6;
  st.walkers.push({ g: pig, t: 0, dx: dx / L, dz: dz / L });
  if (scripted) {
    K.toast('Lợn số 2 nhảy xuống xe, chậm rãi đi về hướng chợ. Nó thuộc đường hơn Minh.',
      'Pig #2 hops off and ambles back toward the market. It knows the way better than Minh.', '#ffd166');
  } else {
    K.toast('Con lợn số ' + (i + 1) + ' quẫy đứt dây, nhảy xuống xe!',
      'Pig #' + (i + 1) + ' broke loose and jumped off!', '#ff4d6d');
  }
  if (st.alive <= 0) { K.fail(); return; }
}
function tickPigs(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  st.t += h;
  ridePlace(K, st, st.cargo, 0, 0.55, -1.05);
  const spd = Math.abs(K.speed());
  const steer = Math.abs(steerOf(K));
  // lợn vẫn quẫy kể cả khi đi bộ — nhưng tại xe đỗ thì đứng yên: chỉ tính khi đang cưỡi
  const riding = K.onScooter();
  if (riding) st.prog += spd * h;
  if (st.wave) {
    st.waveLeft -= h;
    const bad = riding && (spd > 8.5 || steer > 0.3);
    for (let i = 0; i < 2; i++) {
      if (!st.onBoard[i]) continue;
      st.s[i] = K.clamp(st.s[i] + (bad ? P.upRate * (0.85 + 0.3 * i) : -P.recRate) * h, 0, 1);
      st.pigs[i].rotation.z = Math.sin(st.t * 22 + i * 2) * 0.35 * (0.25 + st.s[i]);
      if (st.s[i] >= 1) { pigJump(K, st, i, false); if (st.alive <= 0) return; }
    }
    if (st.waveLeft <= 0 && st.alive > 0) {
      st.wave = false;
      st.waveT = P.waveGap0 + Math.random() * (P.waveGap1 - P.waveGap0);
      for (let i = 0; i < 2; i++) if (st.onBoard[i]) st.pigs[i].rotation.z = 0;
    }
  } else {
    st.waveT -= h;
    if (st.waveT <= 0 && st.alive > 0 && riding) {
      st.wave = true;
      st.waveLeft = P.waveLen;
      K.toast('Hai con lợn bắt đầu quẫy! Chạy chậm hoặc giữ thẳng lái!',
        'The pigs start squirming! Slow down or hold the line straight!', '#ffd166');
    }
  }
  // lợn số 2 nhảy theo kịch bản — vẫn thắng
  if (!st.scriptDone && riding && st.onBoard[0] && st.onBoard[1] && st.prog / st.total >= P.scriptFrac) {
    st.scriptDone = true;
    pigJump(K, st, 1, true);
    if (st.alive <= 0) return;
  }
  // lợn đã nhảy: đi bộ dần về chợ
  for (let i = st.walkers.length - 1; i >= 0; i--) {
    const w = st.walkers[i];
    w.t += h;
    w.g.position.x += w.dx * 1.7 * h;
    w.g.position.z += w.dz * 1.7 * h;
    w.g.rotation.y = Math.atan2(w.dx, w.dz);
    if (w.t > 8) { unprop(w.g); st.walkers.splice(i, 1); }
  }
  const d = dpt({ x: K.px(), z: K.pz() }, st.dest);
  if (riding && st.alive >= 1 && d < P.arriveR) {
    K.succeed();
    return;
  }
}
function hudPigs(st, def, en) {
  let mx = 0;
  for (let i = 0; i < 2; i++) if (st.onBoard[i] && st.s[i] > mx) mx = st.s[i];
  return {
    prog: en
      ? 'Pigs on board: ' + st.alive + '/2' + (st.wave ? ' — SQUIRMING! Slow down / hold straight!' : '')
      : 'Lợn trên xe: ' + st.alive + '/2' + (st.wave ? ' — ĐANG QUẪY! Chậm lại / giữ thẳng!' : ''),
    bar: st.wave ? 1 - mx : -1,
  };
}

// ==================================================================
// 18. BÁNH CƯỚI BA TẦNG — ổ gà đặt làm prop trên đường; qua nhanh mất ổn định.
// ==================================================================
function initCake(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.stab = 1; st.tiers = 0; st.lastImp = -1;
  st.start = { x: spot.x, z: spot.z };
  const ds = SPOTS.nhadahang(K.ctx.city, K.LAYOUT);
  const dd = K.dryPoint(ds.x, ds.z);
  st.dest = K.snapPoint(dd.x, dd.z);
  // bánh: 3 tầng trắng + hoa hồng trên đỉnh
  const cab = new K.THREE.Group();
  const t1 = cylM(K, 0xfffdf5, 1.0, 0.34, 0, 0.17, 0);
  const t2 = cylM(K, 0xfffdf5, 0.72, 0.3, 0, 0.49, 0);
  const t3 = cylM(K, 0xfffdf5, 0.48, 0.26, 0, 0.77, 0);
  cab.add(t1, t2, t3);
  cab.add(sphM(K, 0xf2a7b3, 0.14, 0, 0.97, 0));
  st.tierMeshes = [t1, t2, t3];
  const p0 = K.dryPoint(spot.x + 4, spot.z + 2);
  cab.position.set(p0.x, groundAt(K, p0.x, p0.z), p0.z);
  K.ctx.scene.add(cab);
  st.mine.push(cab);
  st.cargo = cab;
  st.parked = K.makeParkedScooter(K.KIT.scooter[2]);
  K.addProp(st.parked, p0.x + 1.4, p0.z + 0.4);
  // ổ gà: xen kẽ hai bên lề — tránh được, nhưng qua nhanh là mất ổn định
  st.holes = [];
  for (let i = 0; i < P.holes; i++) {
    const f = P.f0 + (P.f1 - P.f0) * (i / (P.holes - 1));
    const base = lerpPt(st.start, st.dest, f);
    const side = i % 2 ? 1 : -1;
    const dx = st.dest.x - st.start.x, dz = st.dest.z - st.start.z;
    const L = Math.hypot(dx, dz) || 1e-6;
    const hx = base.x + (-dz / L) * P.lat * side;
    const hz = base.z + (dx / L) * P.lat * side;
    const dp = K.dryPoint(hx, hz);
    const pt = K.snapPoint(dp.x, dp.z);
    const hole = cylM(K, 0x23262c, 2.4, 0.1, pt.x, groundAt(K, pt.x, pt.z) + 0.03, pt.z);
    K.ctx.scene.add(hole);
    st.mine.push(hole);
    st.holes.push({ x: pt.x, z: pt.z, cool: 0 });
  }
  K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 22 }]);
}
function tickCake(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  st.t += h;
  ridePlace(K, st, st.cargo, 0, 0.5, -1.05);
  const spd = Math.abs(K.speed());
  for (const hole of st.holes) {
    hole.cool -= h;
    if (hole.cool <= 0 && spd > P.fastSpd && dpt({ x: K.px(), z: K.pz() }, hole) < P.hitR) {
      hole.cool = P.cool;
      st.stab = K.clamp(st.stab - P.loss, 0, 1);
      st.tiers++;
      K.toast('Roàn! Một tầng bánh nghiêng theo!', 'Jolt! A cake tier slides along!', '#ff4d6d');
    }
  }
  const imp = K.ctx.state && K.ctx.state.impact;
  if (imp && imp.t !== st.lastImp) {
    st.lastImp = imp.t;
    st.stab = K.clamp(st.stab - P.impactLoss, 0, 1);
    st.tiers++;
  }
  // bánh nghiêng dần theo mức stab
  if (st.cargo && st.tierMeshes) {
    const w = Math.sin(st.t * 7) * 0.06 * (1 - st.stab);
    st.cargo.rotation.z = w + st.tiers * 0.1;
    if (st.tierMeshes[2]) st.tierMeshes[2].position.x = st.tiers * 0.05;
    if (st.tierMeshes[1]) st.tierMeshes[1].position.x = st.tiers * 0.03;
  }
  if (st.stab <= 0) {
    if (st.tierMeshes) {
      st.tierMeshes[1].position.y = 0.2; st.tierMeshes[2].position.y = 0.1;
      st.tierMeshes[1].rotation.z = 0.5; st.tierMeshes[2].rotation.z = -0.6;
    }
    K.fail();
    return;
  }
  const d = dpt({ x: K.px(), z: K.pz() }, st.dest);
  if (K.onScooter() && d < P.arriveR) {
    K.succeed();
    return;
  }
}
function hudCake(st, def, en) {
  return {
    prog: en
      ? 'Wedding cake stability: ' + Math.round(st.stab * 100) + '%'
      : 'Ổn định bánh cưới: ' + Math.round(st.stab * 100) + '%',
    bar: st.stab,
  };
}

// ------------------------------------------------------------------ end chung
function endRide(st, def, K) {
  rideDetach(K, st); // gỡ hàng khỏi xe (nếu đang gắn)
  clearMine(st);
  if (st.pigs) for (const p of st.pigs) unprop(p);
  if (st.dog) unprop(st.dog);
}

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch4_fridge: { init: initFridge, tick: tickFridge, hud: hudFridge, key: () => false, end: endRide },
  ch4_pigs: { init: initPigs, tick: tickPigs, hud: hudPigs, key: () => false, end: endRide },
  ch4_cake: { init: initCake, tick: tickCake, hud: hudCake, key: () => false, end: endRide },
};

// ------------------------------------------------------------------ CHAPTER
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

export const CHAPTER = {
  id: 4,
  title: 'Chương 4 — Chở cả thế giới trên xe máy',
  quote: 'Hãy cho tôi một điểm tựa, tôi... mỏi lắm rồi.',
  missions: [
    {
      id: 'ch4m16', num: 16, title: 'Tủ lạnh cũ', type: 'ch4_fridge', reward: 50000,
      giver: {
        name: 'Cô bán hàng (chợ Đồng Xuân)', short: 'Cô bán hàng',
        where: { vi: 'Chợ Đồng Xuân, sạp tủ lạnh cũ', en: 'Dong Xuan market, old-fridge stall' },
        spot: 'doxuan',
        objVi: 'Tìm cô bán hàng — chợ Đồng Xuân (Q để nói chuyện)',
        objEn: 'Find the vendor — Dong Xuan market (Q to talk)',
      },
      intro: [
        { sp: 'Cô bán hàng', vi: 'Tủ lạnh cũ ba mươi năm, cô bán lỗ cho em đó.' },
        { sp: 'Cô bán hàng', vi: 'Nó nặng 80 cân — em chở chậm thôi, đừng rẽ gấp, đừng phanh gấp!' },
        { sp: 'Minh', vi: 'Dạ, con đi từ tốn!' },
      ],
      objective: {
        vi: 'Chở tủ lạnh 80 cân từ chợ Đồng Xuân tới Hàng Bồ. Rẽ gấp hoặc phanh gấp làm thanh nghiêng tăng; đi êm thì tự hồi. Đầy thanh là đổ, mất đơn.',
        en: 'Haul the 80 kg fridge from Dong Xuan market to Hang Bo. Sharp turns and hard braking grow the tilt bar; smooth riding recovers it. Full bar = tip over = order lost.',
      },
      params: { tiltUp: 0.5, tiltBrake: 0.55, tiltKick: 0.3, tiltRec: 0.28, arriveR: 12 },
      success: [{ sp: '', vi: 'Tủ lạnh 80 cân tới Hàng Bồ còn nguyên không trầy. Cô bán hàng mừng như thấy cháu.' }],
      fail: [{ sp: '', vi: 'Tủ lạnh đổ sì. Dây chằng là dây phơi quần áo, đứt thì đứt. Thử lại — từ từ thôi!' }],
      joke: 'Tới nơi tủ còn nguyên. Mở ra: con mèo của cô bán hàng đã đi theo từ chợ.',
      captions: [
        CAP('Ship tủ lạnh tặng kèm mèo. Dịch vụ 5 sao ⭐', '@co_doxuan', 'con mèo về nhà mát mẻ lắm 🐈'),
        CAP('Tủ lạnh 80 cân, dây chằng là dây phơi quần áo. Tôi tin vào số phận.', '@co_doxuan', 'dây đó của cô 20 năm rồi đấy'),
        CAP('Mở tủ lạnh ra thấy... một con mèo. Không phải meme.', '@ai_hoi', 'có cả mèo trong tủ lạnh nhà tôi'),
      ],
    },
    {
      id: 'ch4m17', num: 17, title: 'Hai con lợn', type: 'ch4_pigs', reward: 70000,
      giver: {
        name: 'Thương lái lợn (chợ Long Biên)', short: 'Thương lái',
        where: { vi: 'Chợ Long Biên, đầu cầu phía này sông', en: 'Long Bien market, near side of the bridge' },
        spot: 'longbien',
        objVi: 'Tìm thương lái — chợ Long Biên (Q để nói chuyện)',
        objEn: 'Find the pig trader — Long Bien market (Q to talk)',
      },
      intro: [
        { sp: 'Thương lái', vi: 'Hai con lợn giống, từ chợ Long Biên ra nhà hàng Hàng Da.' },
        { sp: 'Thương lái', vi: 'Chúng nó biết đường về nhà lắm. Đợt quẫy tới là em mà chậm chân thì chúng nhảy.' },
        { sp: 'Minh', vi: 'Lợn mà phải giữ thế...' },
      ],
      objective: {
        vi: 'Chở 2 con lợn sống từ chợ Long Biên tới nhà hàng Hàng Da. Lợn quẫy theo đợt — khi quẫy, chạy chậm hoặc giữ thẳng lái để giữ. Lợn số 2 nhảy xuống theo kịch bản (vẫn thắng). Mất cả hai con là thua.',
        en: 'Haul 2 live pigs from Long Bien market to the Hang Da restaurant. Pigs squirm in waves — when they do, slow down or hold straight. Pig #2 jumps down on schedule (you still win). Losing both = lose.',
      },
      params: { waveGap0: 4.5, waveGap1: 7.5, waveLen: 2.8, upRate: 0.5, recRate: 0.45, scriptFrac: 0.55, arriveR: 12 },
      success: [{ sp: '', vi: 'Giao lợn cho nhà hàng Hàng Da. Người ta trả công, Minh không dám nhìn thẳng vào con lợn còn lại.' }],
      fail: [{ sp: '', vi: 'Cả hai con lợn đều đã về nhà. Thử lại — đợt quẫy tới sớm lắm!' }],
      joke: 'Lợn số 2 nhảy xuống, tự đi về chợ. Nó thuộc đường hơn Minh.',
      captions: [
        CAP('Hôm nay bị một con lợn chỉ đường. Không biết nên buồn hay vui.', '@cho_longbien', 'con đấy năm nào cũng tự về 🐷'),
        CAP('Giao 2 con lợn. Tới nơi 1 con. Con kia về trước.', '@chu_hang_lon', 'trừ tiền 1 con nhé'),
        CAP('Bạn tôi ngồi sau xe kêu suốt đường. Lần này là lợn.', '@beo_tahien', 'ý mày là sao 😡'),
      ],
    },
    {
      id: 'ch4m18', num: 18, title: 'Bánh cưới ba tầng', type: 'ch4_cake', reward: 90000,
      giver: {
        name: 'Thợ bánh (phố Hàng Bông)', short: 'Thợ bánh',
        where: { vi: 'Tiệm bánh, phía nam phố cổ', en: 'Bakery, south Old Quarter' },
        spot: 'hangbong',
        objVi: 'Tìm thợ bánh — phố Hàng Bông (Q để nói chuyện)',
        objEn: 'Find the baker — Hang Bong street (Q to talk)',
      },
      intro: [
        { sp: 'Thợ bánh', vi: 'Bánh cưới ba tầng — chở tới nhà hàng tiệc cưới, không được run!' },
        { sp: 'Thợ bánh', vi: 'Một ổ gà cũng kể là... ba tầng thành một tầng.' },
        { sp: 'Minh', vi: 'Con chạy chậm nhất có thể anh.' },
      ],
      objective: {
        vi: 'Chở bánh cưới ba tầng từ Hàng Bông tới nhà hàng tiệc cưới. Ổ gà nằm trên đường: qua nhanh là mất ổn định, qua chậm hoặc tránh thì không. Hết ổn định là ba tầng thành một.',
        en: 'Haul the 3-tier wedding cake from Hang Bong to the banquet hall. Potholes sit on the road: passing fast loses stability, passing slow or avoiding does not. Stability gone = tiers collapsed.',
      },
      params: { holes: 7, f0: 0.16, f1: 0.88, lat: 2.6, hitR: 1.9, fastSpd: 7, loss: 0.34, impactLoss: 0.15, cool: 2.5, arriveR: 12 },
      success: [{ sp: '', vi: 'Bánh cưới ba tầng tới nơi, ba tầng còn đủ. Cô dâu sẽ không biết chuyện ổ gà.' }],
      fail: [{ sp: '', vi: 'Tầng thứ ba đã lăn. Ba tầng thành một đống xốp. Thử lại — đi chậm, tránh ổ gà!' }],
      joke: 'Tới nơi bánh còn nguyên. Cô dâu cắt, con dao gãy: bánh bằng xốp, bánh thật ở trong bếp.',
      captions: [
        CAP('Chở bánh cưới cẩn thận như chở người yêu. Hóa ra là bánh xốp 🥲', '@codau_2026', 'em xin lỗi anh shipper ạ 😂'),
        CAP('Chúc 2 bạn trăm năm hạnh phúc. Bánh của 2 bạn sống được trăm năm.', '@chure_2026', 'cảm ơn anh 🙏'),
        CAP('Tôi vừa tránh 47 ổ gà để chở 1 cục xốp.', '@ai_hoi', 'ít nhất xốp không vỡ'),
      ],
    }
  ],
};
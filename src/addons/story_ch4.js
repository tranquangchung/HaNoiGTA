// src/addons/story_ch4.js
// Chương 4 — "Chở cả thế giới trên xe máy" — nhiệm vụ 16–20.
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// KHÔNG import gì cả — mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) — vì vậy prop của chương này
// KHÔNG đăng ký qua K.addProp (dropProp sẽ dispose geometry chung); thay vào đó
// track trong st.mine và gỡ sạch trong end(). NPC/xe đỗ tạo bằng K.makeNpc /
// K.makeParkedScooter (geometry mới mỗi lần) thì vẫn dùng K.addProp cho khung quản lý.
// Ngoại lệ cho nhiệm vụ 20: luật minesweeper tách riêng trong tro_matphuc.js (test được bằng node).
import { troMatphuc } from './tro_matphuc.js';
import { troHungdo } from './tro_hungdo.js';
import { HINH16 } from './hinh_ch4m16.js';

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
// Tọa độ local trong group xe (rotation.y = heading) ra thế giới.
function localToWorld(vs, lx, lz) {
  const c = Math.cos(vs.heading), s = Math.sin(vs.heading);
  return { x: vs.x + lx * c + lz * s, z: vs.z - lx * s + lz * c };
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
// Đang ngồi trên xe? (cùng công thức onScooter() trong story.js — ps.vehicle && !ps.onFoot;
// api của K không lộ onScooter nên tự đọc state như vehOf.)
function ridingOf(K) {
  const ps = K.ctx && K.ctx.player && K.ctx.player.state;
  return !!(ps && ps.vehicle && !ps.onFoot);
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
// tới nơi: có người nhận thật thì dừng xe, dỡ hàng xuống cạnh họ rồi nói chuyện; không có thì xong luôn
function giveLoad(K, st, lines, done) {
  if (!st.nhan) { done(); return; }
  if (!st.nhan.give(st.cargo, lines, done)) return;
  st.giao = true; st.rideV = null;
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
  // VIEC code75: ch4m17 lời thoại "chợ Long Biên, đầu cầu phía này sông" nhưng
  // spot built-in của story.js là GIỮA nhịp cầu (đứng giữa hai cột giàn thép).
  // Dời về chân cầu phía này sông, bờ nam — để snap về nút đường gần nhất.
  longbien: (city, LAYOUT) => {
    const b = (city && city.pois && city.pois.longBien) || LAYOUT.longBien;
    if (b && typeof b.x0 === 'number') return { x: b.x0 - 20, z: b.z - 20, name: 'cầu Long Biên' };
    return { x: 875, z: -180, name: 'cầu Long Biên' };
  },
  doxuan: (city, LAYOUT) => {
    const ms = city && city.pois && city.pois.marketSpots && city.pois.marketSpots[0];
    // marketSpots là các object {x,z} (20_city.js) — không phải mảng [x,z]
    if (ms) return { x: ms.x, z: ms.z, name: 'chợ Đồng Xuân' };
    const oq = LAYOUT.oq;
    return { x: oq.x0 + 30, z: (oq.z0 + oq.z1) / 2, name: 'chợ Đồng Xuân' };
  },
  // Nhà bà — đầu cầu Long Biên, phía này sông (cả nhà sang bên kia giúp con Lan bán hàng).
  nhalan: (city, LAYOUT) => {
    const b = (city && city.pois && city.pois.longBien) || LAYOUT.longBien;
    return { x: b.x0 - 26, z: b.z - 22, name: 'nhà bà' };
  },
};

// ==================================================================
// 16. TỦ LẠNH CŨ — thanh nghiêng: rẽ gấp/phanh gấp làm tăng, đi êm tự hồi.
// ==================================================================
function initFridge(st, def, spot, K) {
  st.tilt = 0; st.tilted = false; st.warnT = 0; st.mine = [];
  // SUA_Q3_V1 muc 2: baseline = cú va cũ (nếu có) từ trước khi nhận nhiệm vụ —
  // không được tính thành va chạm mới ngay tick đầu tiên (pattern bulky.js).
  st.lastImp = (K.ctx.state && K.ctx.state.impact) ? K.ctx.state.impact.t : -1;
  st.dest = K.resolveSpot('hangbo');
  st.nhan = K.receiver ? K.receiver(st.dest, 'Chú mua tủ', 0x7d8f6a) : null;
  // Tủ lạnh 80 cân (VIEC kho_ch4m16): HINH16.cargo — dolly gỗ 4 bánh, thân enamel
  // có đường cửa/tay nắm/rỉ sét, hai dây chằng; model kho tu_lanh thay dần khi nạp.
  const cab = HINH16.cargo(K);
  const p0 = K.dryPoint(spot.x + 4, spot.z + 2);
  cab.position.set(p0.x, groundAt(K, p0.x, p0.z), p0.z);
  K.ctx.scene.add(cab);
  st.mine.push(cab);
  st.cargo = cab;
  // Cửa hàng đồ cũ ở điểm đầu + đống đồ cũ ở điểm trả: chỗ trước từng là
  // cỏ trơn/hetat trống trơn. Đặt giữa bờ và xe, lệch ngang 4.5 m để máy
  // quay từ bờ nhìn ra một khung thấy cả xe lẫn cửa hàng.
  const dir = HINH16.landDir(K, p0);
  const shop = HINH16.shop(K, p0.x + dir.x * 3.0 - dir.z * 4.5, p0.z + dir.z * 3.0 + dir.x * 4.5, p0.x, p0.z);
  K.ctx.scene.add(shop);
  st.mine.push(shop);
  const pd = K.dryPoint(st.dest.x + 1.8, st.dest.z + 1.2);
  const pileG = HINH16.pile(K, pd.x, pd.z);
  K.ctx.scene.add(pileG);
  st.mine.push(pileG);
  st.parked = K.makeParkedScooter(K.KIT.scooter[0]);
  K.addProp(st.parked, p0.x + 1.4, p0.z + 0.4);
  K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 22 }]);
}
function tickFridge(h, st, def, K) {
  if (st.giao) return;
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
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
        K.toast('Rầm! Tủ lạnh nghiêng rồi!', 'A bump! The fridge tips along!', '#ff4d6d');
      }
    }
    // tủ nghiêng theo lái khi đang chở hàng
    if (st.cargo.parent === v.group) {
      st.cargo.rotation.z = -K.clamp(vs.steer || 0, -1, 1) * st.tilt * 0.55;
    }
    st.warnT -= h;
    if (st.tilt > 0.7 && st.warnT <= 0 && !st.tilted) {
      st.warnT = 3;
      K.toast('Tủ nghiêng rồi, đi êm thôi! Dây buộc là dây phơi quần áo đấy!', 'Tipping! Ride smooth — the strap is a clothesline!', '#ffd166');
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
    giveLoad(K, st, [
      { sp: 'Chú mua tủ', vi: 'Ơ, chú đặt mua cái quạt cơ mà?' },
      { sp: 'Minh', vi: 'Chú ơi, cháu không chở nó về đâu đấy!' },
    ], () => K.succeed());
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
// Lái êm thì giữ được cả hai (PIGS_BOTH); mất một con vẫn thắng; mất cả hai = thua.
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
  st.walkers = []; st.lastImp = -1;
  st.start = { x: spot.x, z: spot.z };
  st.dest = K.resolveSpot('hangda');
  st.nhan = K.receiver ? K.receiver(st.dest, 'Đầu bếp', 0xf4f1ea) : null;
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
function pigJump(K, st, i) {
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
  K.toast('Con lợn số ' + (i + 1) + ' quẫy đứt dây, nhảy xuống xe, thong thả đi bộ về chợ!',
    'Pig #' + (i + 1) + ' broke loose, jumped off and is strolling back to the market!', '#ff4d6d');
  if (st.alive <= 0) { K.fail(); return; }
}
function tickPigs(h, st, def, K) {
  if (st.giao) return;
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  ridePlace(K, st, st.cargo, 0, 0.55, -1.05);
  const spd = Math.abs(K.speed());
  const steer = Math.abs(steerOf(K));
  // lợn vẫn quẫy kể cả khi đi bộ — nhưng tại xe đỗ thì đứng yên: chỉ tính khi đang cưỡi
  const riding = K.onScooter();
  if (st.wave) {
    st.waveLeft -= h;
    const bad = riding && (spd > 8.5 || steer > 0.3);
    for (let i = 0; i < 2; i++) {
      if (!st.onBoard[i]) continue;
      st.s[i] = K.clamp(st.s[i] + (bad ? P.upRate * (0.85 + 0.3 * i) : -P.recRate) * h, 0, 1);
      st.pigs[i].rotation.z = Math.sin(st.t * 22 + i * 2) * 0.35 * (0.25 + st.s[i]);
      if (st.s[i] >= 1) { pigJump(K, st, i); if (st.alive <= 0) return; }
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
      K.toast('Lợn quẫy rồi! Chạy chậm lại, giữ thẳng lái!',
        'The pigs start squirming! Slow down or hold the line straight!', '#ffd166');
    }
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
    const two = st.alive === 2;
    giveLoad(K, st, two ? [
      { sp: 'Đầu bếp', vi: 'Đủ hai con, giỏi thế! Mọi lần toàn thấy mỗi cái dây.' },
    ] : [
      { sp: 'Đầu bếp', vi: 'Anh đặt hai con cơ mà, con kia đâu?' },
      { sp: 'Minh', vi: 'Dạ, con kia xin nghỉ việc rồi ạ.' },
    ], () => (two ? K.succeed(null, PIGS_BOTH) : K.succeed()));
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


// ------------------------------------------------------------------ end chung
function endRide(st, def, K) {
  rideDetach(K, st); // gỡ hàng khỏi xe (nếu đang gắn)
  if (st.giao) unprop(st.cargo);
  HINH16.release(K, st); // dispose geometry riêng của HINH16 trước khi clearMine
  clearMine(st);
  if (st.pigs) for (const p of st.pigs) unprop(p);
  if (st.dog) unprop(st.dog);
}

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch4_fridge: { init: initFridge, tick: tickFridge, hud: hudFridge, key: () => false, end: endRide },
  ch4_pigs: { init: initPigs, tick: tickPigs, hud: hudPigs, key: () => false, end: endRide },
  ch4_hungdo: troHungdo,
  ch4_matphuc: troMatphuc,
};

// ------------------------------------------------------------------ CHAPTER
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });
// kết khi giao đủ cả hai con — kết trong CHAPTER là cho lúc đã mất một con
const PIGS_BOTH = {
  success: [{ sp: '', vi: 'Giao đủ hai con lợn cho nhà hàng Hàng Da. Minh cầm tiền công, không dám nhìn vào mắt con nào.' }],
  joke: 'Tối nhà hàng gọi điện: "Em ơi, một con vừa tự mở cửa, đi bộ về chợ rồi." Nó thuộc đường hơn Minh.',
  captions: [
    CAP('Chở 2 con lợn, tới nơi vẫn đủ 2. Xin phép được tự hào.', '@cho_longbien', 'lần đầu tiên đấy cháu ạ 🐷'),
    CAP('Chiều giao 2 con lợn. Tối gặp lại 1 con ở chợ.', '@chu_hang_lon', 'bắt lại hộ tôi với'),
    CAP('Bạn tôi ngồi sau xe kêu suốt đường. Lần này là lợn.', '@beo_tahien', 'ý mày là sao 😡'),
  ],
};

export const CHAPTER = {
  id: 4,
  title: 'Chương 4 — Chở cả thế giới trên xe máy',
  quote: 'Hãy cho tôi một điểm tựa, tôi... mỏi lắm rồi.',
  missions: [
    {
      id: 'ch4m16', num: 16, title: 'Tủ lạnh cũ', type: 'ch4_fridge', reward: 50000, needBike: true,
      giver: {
        name: 'Cô bán hàng (chợ Đồng Xuân)', short: 'Cô bán hàng',
        where: { vi: 'Chợ Đồng Xuân, sạp tủ lạnh cũ', en: 'Dong Xuan market, old-fridge stall' },
        spot: 'doxuan',
        objVi: 'Tìm cô bán hàng — chợ Đồng Xuân (Q để nói chuyện)',
        objEn: 'Find the vendor — Dong Xuan market (Q to talk)',
      },
      intro: [
        { sp: 'Cô bán hàng', vi: 'Cái tủ này dùng ba mươi năm rồi mà vẫn lạnh nhé. Lạnh hơn cả chồng cô.' },
        { sp: 'Cô bán hàng', vi: '80 cân đấy, chở chậm thôi, đừng rẽ gấp, đừng phanh gấp. Cô buộc bằng dây phơi quần áo rồi, chắc lắm!' },
        { sp: 'Minh', vi: 'Dây phơi ạ? ...Dạ, cháu đi thật chậm.' },
      ],
      objective: {
        vi: 'Chở tủ lạnh 80 cân từ chợ Đồng Xuân tới Hàng Bồ. Rẽ gấp hoặc phanh gấp làm tủ lạnh nghiêng thêm; đi êm thì hết nghiêng. Nghiêng quá là đổ, thua.',
        en: 'Haul the 80 kg fridge from Dong Xuan market to Hang Bo. Sharp turns and hard braking grow the tilt bar; smooth riding recovers it. Full bar = tip over = order lost.',
      },
      params: { tiltUp: 0.5, tiltBrake: 0.55, tiltKick: 0.3, tiltRec: 0.28, arriveR: 12 },
      success: [{ sp: '', vi: 'Tủ lạnh tới Hàng Bồ, không trầy một vết. Bốc xuống vẫn nặng hơn 80 cân, không hiểu sao.' }],
      fail: [{ sp: '', vi: 'Tủ lạnh đổ rồi. Dây phơi chỉ chịu được quần áo thôi. Thử lại nhé, từ từ thôi!' }],
      joke: 'Mở tủ ra: con mèo của cô bán hàng nằm trong đấy từ lúc ở chợ.',
      captions: [
        CAP('Ship tủ lạnh tặng kèm mèo. Dịch vụ 5 sao ⭐', '@co_doxuan', 'con mèo về nhà mát mẻ lắm 🐈'),
        CAP('Tủ lạnh 80 cân, dây chằng là dây phơi quần áo. Tôi tin vào số phận.', '@co_doxuan', 'dây đó của cô 20 năm rồi đấy'),
        CAP('Mở tủ lạnh ra thấy một con mèo. Nó còn bảo tôi đóng cửa vào.', '@ai_hoi', 'đúng rồi, hết lạnh bây giờ'),
      ],
    },
    {
      id: 'ch4m17', num: 17, title: 'Hai con lợn', type: 'ch4_pigs', reward: 70000, needBike: true,
      giver: {
        name: 'Thương lái lợn (chợ Long Biên)', short: 'Thương lái',
        where: { vi: 'Chợ Long Biên, đầu cầu phía này sông', en: 'Long Bien market, near side of the bridge' },
        spot: 'longbien',
        objVi: 'Tìm thương lái — chợ Long Biên (Q để nói chuyện)',
        objEn: 'Find the pig trader — Long Bien market (Q to talk)',
      },
      intro: [
        { sp: 'Thương lái', vi: 'Hai con lợn sống, từ chợ Long Biên ra nhà hàng Hàng Da.' },
        { sp: 'Thương lái', vi: 'Hai con này khôn lắm, thuộc đường về chuồng đấy. Lúc nó quẫy mà em phóng nhanh là nó nhảy xuống về luôn.' },
        { sp: 'Minh', vi: 'Dạ, em chở người say còn được, lợn thì ăn thua gì.' },
      ],
      objective: {
        vi: 'Chở 2 con lợn sống từ chợ Long Biên tới nhà hàng Hàng Da. Lợn quẫy thì chạy chậm lại và giữ thẳng lái. Mất cả hai con là thua.',
        en: 'Haul 2 live pigs from Long Bien market to the Hang Da restaurant. Slow down and steer straight when the pigs squirm — losing both loses the job.',
      },
      params: { waveGap0: 4.5, waveGap1: 7.5, waveLen: 2.8, upRate: 0.5, recRate: 0.45, arriveR: 12 },
      success: [{ sp: '', vi: 'Giao được một con cho nhà hàng Hàng Da. Minh cầm tiền công, không dám nhìn vào mắt nó.' }],
      fail: [{ sp: '', vi: 'Cả hai con lợn đã về tới nhà an toàn. Chỉ có Minh là chưa giao được hàng. Thử lại nhé!' }],
      joke: 'Giữa đường một con nhảy xuống, tự đi bộ về chợ. Nó thuộc đường hơn Minh.',
      captions: [
        CAP('Hôm nay bị một con lợn chỉ đường. Không biết nên buồn hay vui.', '@cho_longbien', 'con đấy năm nào cũng tự về 🐷'),
        CAP('Giao 2 con lợn. Tới nơi 1 con. Con kia về trước.', '@chu_hang_lon', 'trừ tiền 1 con nhé'),
        CAP('Bạn tôi ngồi sau xe kêu suốt đường. Lần này là lợn.', '@beo_tahien', 'ý mày là sao 😡'),
      ],
    },
    {
      id: 'ch4m19', num: 19, title: 'Hứng đồ chuyển nhà', type: 'ch4_hungdo', reward: 60000,
      giver: {
        name: 'Bà', short: 'Bà',
        where: { vi: 'Góc Hàng Bạc, gần đầu cầu Long Biên', en: 'Hang Bac corner, near the Long Bien bridge end' },
        spot: 'nhalan',
        objVi: 'Tìm bà — góc Hàng Bạc, gần cầu Long Biên (Q để nói chuyện)',
        objEn: 'Find grandma — Hang Bac corner near Long Bien bridge (Q to talk)',
      },
      intro: [
        { sp: 'Bà', vi: 'Cháu ơi, nhà bà chuyển nhà mà cầu thang hẹp quá!' },
        { sp: 'Minh', vi: 'Thế đồ đạc xuống bằng gì hả bà?' },
        { sp: 'Bà', vi: 'Bà ném!' },
      ],
      objective: {
        vi: 'Bấm mũi tên trái, phải chạy ra hứng đồ. Rơi vỡ 5 món là làm lại.',
        en: 'Use the left and right arrows to run under the falling stuff. Five drops broken and you start over.',
      },
      success: [
        { sp: 'Minh', vi: 'Hết chưa bà ơi?' },
        { sp: 'Bà', vi: 'Còn một món nữa! Đứng yên đấy, bà nhảy đây!' },
        { sp: 'Minh', vi: 'Bà ơi! Bà đi thang bộ đi ạ!' },
      ],
      fail: [{ sp: 'Bà', vi: 'Vỡ hết cả bát đĩa rồi! Thôi, chạy lên lấy hộ bà, ném lại từ đầu!' }],
      joke: '',
      captions: [
        { text: 'Chuyển nhà không cần thang máy. Cần đôi tay.', comments: [{ user: 'Bà', text: 'Cháu hứng khéo hơn chồng bà' }, { user: 'Béo', text: 'Con mèo có sao không mày?' }] },
      ],
    },
    {
      id: 'ch4m20', num: 20, title: 'Mật phục trong chợ', type: 'ch4_matphuc', reward: 45000,
      giver: {
        name: 'Bà bán quà (chợ Đồng Xuân)', short: 'Bà bán quà',
        where: { vi: 'Chợ Đồng Xuân, sạp quà cửa tây', en: 'Dong Xuan market, snack stall at the west gate' },
        spot: 'doxuan',
        objVi: 'Tìm bà bán quà — chợ Đồng Xuân (Q để nói chuyện)',
        objEn: 'Find the snack vendor — Dong Xuan market (Q to talk)',
      },
      intro: [
        { sp: 'Bà bán quà', vi: 'Cháu ơi, công an mật phục khắp chợ! Mang hộ bà rổ cá ra cổng sau với!' },
        { sp: 'Minh', vi: 'Họ núp ở đâu hả bà?' },
        { sp: 'Bà bán quà', vi: 'Bà mà biết thì bà đã không nhờ cháu!' },
      ],
      objective: {
        vi: 'Bấm mũi tên để bước từng ô. Số hiện ra là số công an đang núp ở mấy ô xung quanh. Đừng bước trúng họ, tới được cổng sau là thắng.',
        en: 'Step cell by cell with the arrow keys. A number shows how many cops hide in the cells around it. Don\'t step on one — reach the back gate to win.',
      },
      params: { cols: 8, rows: 9, mines: 12 },
      success: [
        { sp: 'Anh Phong', vi: 'Đứng lại! Rổ cá này bán bao nhiêu?' },
        { sp: 'Minh', vi: 'Các anh núp cả buổi sáng để bắt bà bán cá ạ?' },
        { sp: 'Anh Phong', vi: 'Bắt gì? Bọn anh xếp hàng mua cá, mà sợ sếp nhìn thấy.' },
      ],
      fail: [],
      joke: '',
      captions: [
        { text: 'Cả chợ có mười hai anh công an núp. Hoá ra xếp hàng mua cá.', comments: [{ user: 'Anh Phong', text: 'Cá tươi' }, { user: 'Bà bán quà', text: 'Biết thế bà bán đắt hơn' }] },
      ],
    },
  ],
};
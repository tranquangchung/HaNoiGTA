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
// Đường đi a→b theo mạng đường thật (city.roads): node gần nhất của mỗi đầu,
// BFS theo edges, trả polyline các node ở giữa. Không roads / không tới được
// => null — nơi gọi tự quyết định fallback (SUA_Q3_V1 muc 3).
function roadRoute(K, a, b) {
  const R = K.ctx.city && K.ctx.city.roads;
  if (!R || !R.nodes || !R.nodes.length || !R.edges || !R.edges.length) return null;
  let ia = -1, ib = -1, da = Infinity, db = Infinity;
  for (let i = 0; i < R.nodes.length; i++) {
    const n = R.nodes[i];
    const na = dpt(a, n), nb = dpt(b, n);
    if (na < da) { da = na; ia = i; }
    if (nb < db) { db = nb; ib = i; }
  }
  if (ia < 0 || ib < 0 || ia === ib) return null;
  const adj = new Map();
  for (const e of R.edges) {
    if (!adj.has(e.a)) adj.set(e.a, []);
    if (!adj.has(e.b)) adj.set(e.b, []);
    adj.get(e.a).push(e.b);
    adj.get(e.b).push(e.a);
  }
  const prev = new Map();
  const seen = new Set([ia]);
  const q = [ia];
  for (let qi = 0; qi < q.length; qi++) {
    for (const nx of (adj.get(q[qi]) || [])) {
      if (seen.has(nx)) continue;
      seen.add(nx);
      prev.set(nx, q[qi]);
      if (nx === ib) {
        const path = [];
        for (let c = ib; c !== undefined; c = prev.get(c)) path.push({ x: R.nodes[c].x, z: R.nodes[c].z });
        return path.reverse();
      }
      q.push(nx);
    }
  }
  return null;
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
  hangbong: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    const oq = LAYOUT.oq;
    const cx = oqc ? oqc.x : (oq.x0 + oq.x1) / 2;
    const cz = oqc ? oqc.z : (oq.z0 + oq.z1) / 2;
    // dời lên đúng hàng Hàng Bông (z=-60 theo streetAt) — tên phố trong lời thoại khớp
    return { x: cx + 30, z: cz + 279, name: 'phố Hàng Bông' };
  },
  // Nhà hàng tiệc cưới — bờ đông-nam hồ Gươm, gần khu phố cổ.
  nhadahang: (city, LAYOUT) => {
    const lake = LAYOUT.lake;
    const a = -0.55;
    return { x: lake.x + Math.cos(a) * lake.rx * 1.18, z: lake.z + Math.sin(a) * lake.rz * 1.18, name: 'nhà hàng tiệc cưới' };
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

// ==================================================================
// 18. BÁNH CƯỚI BA TẦNG — ổ gà đặt làm prop trên đường; qua nhanh mất ổn định.
// ==================================================================
function initCake(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.stab = 1; st.tiers = 0;
  // SUA_Q3_V1 muc 2: baseline = cú va cũ (nếu có) từ trước khi nhận nhiệm vụ —
  // không được tính thành va chạm mới ngay tick đầu tiên (pattern bulky.js).
  st.lastImp = (K.ctx.state && K.ctx.state.impact) ? K.ctx.state.impact.t : -1;
  st.cleanT = 0; // SUA_Q3_V2 muc 38: đồng hồ chạy sạch —stab hồi sau regenT giây (xem tickCake)
  st.start = { x: spot.x, z: spot.z };
  const ds = SPOTS.nhadahang(K.ctx.city, K.LAYOUT);
  const dd = K.dryPoint(ds.x, ds.z);
  st.dest = K.snapPoint(dd.x, dd.z);
  st.nhan = K.receiver ? K.receiver(st.dest, 'Chú rể', 0x23262e) : null;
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
  // Ổ gà (SUA_Q3_V1 muc 3): đặt DỌC THEO ĐƯỜNG THẬT (city.roads) từ điểm
  // nhận tới điểm đến, cùng một bên lề, cách nhau tối thiểu 12 m — luôn còn
  // một làn tránh. KHÔNG snapPoint cho ổ gà: snap về node gần nhất làm mất
  // offset ngang và dồn nhiều ổ chồng lên nhau (3 ổ cùng node = lose tức thì).
  st.holes = [];
  const MIN_GAP = 12; // mét — khoảng cách tối thiểu giữa hai ổ gà
  let route = roadRoute(K, st.start, st.dest);
  if (!route || route.length < 2) route = [st.start, { x: st.dest.x, z: st.dest.z }];
  const segs = [];
  let total = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], b = route[i + 1];
    const L = dpt(a, b);
    if (L <= 0) continue;
    segs.push({ ax: a.x, az: a.z, dx: (b.x - a.x) / L, dz: (b.z - a.z) / L, len: L, s0: total });
    total += L;
  }
  const at = (s) => {
    // điểm trên polyline tại cung s, lệch P.lat sang MỘT phía vuông góc đoạn chứa nó
    let g = segs[segs.length - 1];
    for (const sg of segs) { if (s < sg.s0 + sg.len) { g = sg; break; } }
    const t = K.clamp(s - g.s0, 0, g.len);
    return K.dryPoint(g.ax + g.dx * t - g.dz * P.lat, g.az + g.dz * t + g.dx * P.lat);
  };
  if (total > 0) {
    for (let i = 0; i < P.holes; i++) {
      const f = P.f0 + (P.f1 - P.f0) * (i / (P.holes - 1));
      let s = total * f;
      // đẩy dịch về phía trước tới khi cách MỌI ổ đã đặt >= MIN_GAP
      let guard = 0;
      while (s < total && guard++ < 800) {
        const p = at(s);
        if (st.holes.every((h) => dpt(p, h) >= MIN_GAP)) break;
        s += 0.25;
      }
      const pt = at(Math.min(s, total));
      // hết tuyến mà vẫn sát ổ trước: bỏ ổ này — thà ít ổ còn hơn chồng ổ
      if (st.holes.some((h) => dpt(pt, h) < MIN_GAP)) continue;
      const hole = cylM(K, 0x23262c, 2.4, 0.1, pt.x, groundAt(K, pt.x, pt.z) + 0.03, pt.z);
      K.ctx.scene.add(hole);
      st.mine.push(hole);
      st.holes.push({ x: pt.x, z: pt.z, cool: 0 });
    }
  }
  K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 22 }]);
}
function tickCake(h, st, def, K) {
  if (st.giao) return;
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  ridePlace(K, st, st.cargo, 0, 0.5, -1.05);
  const spd = Math.abs(K.speed());
  for (const hole of st.holes) {
    hole.cool -= h;
    if (hole.cool <= 0 && spd > P.fastSpd && dpt({ x: K.px(), z: K.pz() }, hole) < P.hitR) {
      hole.cool = P.cool;
      st.stab = K.clamp(st.stab - P.loss, 0, 1);
      st.tiers++;
      st.cleanT = 0; // SUA_Q3_V2 muc 38: trúng ổ gà = không còn sạch, hồi lại từ đầu
      K.toast('Xóc! Bánh nghiêng mất một tầng rồi!', 'Jolt! A cake tier slides along!', '#ff4d6d');
    }
  }
  const imp = K.ctx.state && K.ctx.state.impact;
  if (imp && imp.t !== st.lastImp) {
    st.lastImp = imp.t; // luôn tiêu thụ kể cả va nhẹ — không thì cùng một sự kiện bị đếm lại mỗi tick
    // SUA_Q3_V2 muc 38: chỉ va chạm >= minImp mới trừ stab (va nhẹ = tiếp xúc
    // tự do); va mạnh thì cleanT về 0, giai đoạn sạch tính lại từ đầu.
    if (imp.speed >= P.minImp) {
      st.stab = K.clamp(st.stab - P.impactLoss, 0, 1);
      st.tiers++;
      st.cleanT = 0;
    }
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
  // SUA_Q3_V2 muc 38: chạy sạch >= regenT(6) giây thì stab hồi chậm
  // (regen 0.025 mỗi giây) — cứu va chạm lẻ tẻ, không cứu chuỗi ram bất
  // cẩn (xem ghi chú params ch4_cake). Đặt SAU phép thử fail để cú sập tại
  // 0 vẫn là fail tức thì, không được hồi cho sống lại.
  st.cleanT += h;
  if (st.cleanT >= P.regenT) st.stab = K.clamp(st.stab + P.regen * h, 0, 1);
  const d = dpt({ x: K.px(), z: K.pz() }, st.dest);
  if (K.onScooter() && d < P.arriveR) {
    giveLoad(K, st, [
      { sp: 'Chú rể', vi: 'Bánh tới rồi! Giờ còn mỗi cô dâu là chưa thấy đâu.' },
      { sp: 'Minh', vi: 'Cái đấy thì em không nhận chở đâu ạ.' },
    ], () => K.succeed());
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
  if (st.giao) unprop(st.cargo);
  clearMine(st);
  if (st.pigs) for (const p of st.pigs) unprop(p);
  if (st.dog) unprop(st.dog);
}

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch4_fridge: { init: initFridge, tick: tickFridge, hud: hudFridge, key: () => false, end: endRide },
  ch4_pigs: { init: initPigs, tick: tickPigs, hud: hudPigs, key: () => false, end: endRide },
  ch4_cake: { init: initCake, tick: tickCake, hud: hudCake, key: () => false, end: endRide },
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
      id: 'ch4m18', num: 18, title: 'Bánh cưới ba tầng', type: 'ch4_cake', reward: 90000, needBike: true,
      giver: {
        name: 'Thợ bánh (phố Hàng Bông)', short: 'Thợ bánh',
        where: { vi: 'Tiệm bánh, phía nam phố cổ', en: 'Bakery, south Old Quarter' },
        spot: 'hangbong',
        objVi: 'Tìm thợ bánh — phố Hàng Bông (Q để nói chuyện)',
        objEn: 'Find the baker — Hang Bong street (Q to talk)',
      },
      intro: [
        { sp: 'Thợ bánh', vi: 'Bánh cưới ba tầng, một tuần anh mới làm xong đấy. Em chở tới nhà hàng, tay đừng có run!' },
        { sp: 'Thợ bánh', vi: 'Xóc một cái ổ gà thôi là ba tầng thành một tầng ngay.' },
        { sp: 'Minh', vi: 'Em đi chậm tới mức cô dâu chú rể kịp có con luôn.' },
      ],
      objective: {
        vi: 'Chở bánh cưới ba tầng tới nhà hàng tiệc cưới, chạy êm, đừng phóng nhanh qua ổ gà kẻo bánh lung lay. Thanh ổn định về 0 là bánh sập.',
        en: 'Deliver the 3-tier wedding cake to the banquet hall, riding smoothly so it does not shake. Fast over a pothole and the cake loses stability — at zero it collapses.',
      },
      // SUA_Q3_V2 muc 38 (LOI): va chạm dưới minImp chỉ là tiếp xúc tự do
      // (không trừ stab); chạy sạch regenT giây thì stab hồi chậm regen mỗi
      // giây. Gốc lỗi R18 lượt 1: xe sau dồn ép, từng chạm 1.5-2.4 m/s đều
      // trừ 0.15 mà stab không hồi → mất 75% rồi fail. Nhiệm vụ không có hạn
      // giờ nên hồi chậm sau giai đoạn sạch là hợp lý cho cả hai bên chơi.
      // Hiệu chỉnh regen 0.05/4s -> 0.025/6s: chạy ẩu liên tục (bằng chứng
      // BAD gate: 9 lần ram >= minImp trong 45s, hp 18) được hồi ~+0.6 và
      // sống sót đến đích với stab 0.25 — hồi phải cứu cho va chạm lẻ tẻ,
      // không được absorb nguyên chuỗi ram bất cẩn. Với 0.025/6s: chuỗi ram
      // dày (sự kiện < 6s một lần) gần như không được hồi -> sập; đi sạch
      // thật thì mỗi quãng sạch >= 6s vẫn hồi +0.15 trở lên.
      params: { holes: 7, f0: 0.16, f1: 0.88, lat: 2.6, hitR: 1.9, fastSpd: 7, loss: 0.34, impactLoss: 0.15, cool: 2.5, arriveR: 12, minImp: 1.5, regen: 0.025, regenT: 6 },
      success: [{ sp: '', vi: 'Bánh tới nơi, đếm đi đếm lại vẫn đủ ba tầng.' }],
      fail: [{ sp: '', vi: 'Tầng ba lăn xuống đường, hai tầng kia đi theo. Thử lại nhé: đi chậm, tránh ổ gà!' }],
      joke: 'Cô dâu cắt bánh, dao kêu ken két: bánh trưng bày làm bằng xốp. Bánh thật nằm trong bếp nhà hàng từ sáng.',
      captions: [
        CAP('Chở bánh cưới cẩn thận như chở người yêu. Hóa ra là bánh xốp 🥲', '@codau_2026', 'em xin lỗi anh shipper ạ 😂'),
        CAP('Chúc 2 bạn trăm năm hạnh phúc. Bánh của 2 bạn sống được trăm năm.', '@chure_2026', 'cảm ơn anh 🙏'),
        CAP('Tôi vừa tránh 47 ổ gà để chở 1 cục xốp.', '@ai_hoi', 'ít nhất xốp không vỡ'),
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
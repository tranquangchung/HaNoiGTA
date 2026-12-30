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

// ==================================================================
// 19. CẢ NHÀ 📒 — chở bà, mẹ, em trai, chó, 2 bao gạo, 1 cây quất qua cầu
// Long Biên. Bốn hành vi nối tiếp nhau, mỗi hành vi có tác động chơi được.
// ==================================================================
function initFamily(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.stage = 'em_wait'; st.time = P.time; st.prog = 0;
  st.dogLost = false; st.honk = false; st.calm = 0; st.honkRep = 0;
  st.emT = 0; st.leafT = 0; st.warnT = 0; st.catSeen = false; st.dogRun = null;
  st.emDir = 1; st.emDirT = 0; st.cayWarn = 0;
  st.start = { x: spot.x, z: spot.z };
  const b = (K.ctx.city && K.ctx.city.pois && K.ctx.city.pois.longBien) || K.LAYOUT.longBien;
  // route shortened: pickup at the bridge approach, drop-off right at the east
  // end of Long Bien bridge (node 1420,-160) — no wandering over the whole span
  const dp = K.dryPoint(b.x1 - 10, b.z);
  st.dest = K.snapPoint(dp.x, dp.z);
  st.total = Math.max(1, dpt(st.start, st.dest));
  const p0 = K.dryPoint(spot.x + 4, spot.z + 2);
  // LOI #56 (GOPY mục C): bà/mẹ/em là pax rig THẬT — đứng chờ ở điểm đón vẫy
  // tay, người chơi dừng gần thì đi tới trèo lên xe (Bà slot 0, Mẹ slot 1 tandem
  // sau; Em trai front:true ngồi trước người lái — GOPY 23/12: slot 2 cũ neo ở
  // z −1.34 lơ lửng sau đuôi xe, vượt cả hàng gạo), nghiêng mình chạy cùng xe,
  // tới nơi alight bước vào lề rồi mới mở
  // màn kết. Headless => K.pax trả null => giữ nguyên đường cũ (người hộp nằm
  // trong cluster hàng, không cổng đón). Hàng (gạo, quất, cún) vẫn là cargo
  // attach vào xe như các mission ch4 khác — con chó có kịch bản nhảy xuống
  // đuổi mèo gắn với cluster nên giữ nguyên; ca "chở chó" đầy đủ là ch8m39.
  st.baP = K.pax({ x: p0.x - 1.2, z: p0.z - 0.6, tpl: 7, scale: 0.92, palette: { shirt: 0x8a8f99 }, slot: 0, name: 'Bà' });
  st.meP = K.pax({ x: p0.x + 0.4, z: p0.z - 1.2, tpl: 7, palette: { shirt: 0x7fd8ff }, slot: 1, name: 'Mẹ' });
  st.emP = K.pax({ x: p0.x - 0.6, z: p0.z + 1.2, tpl: 4, scale: 0.76, palette: { shirt: 0x8aff6a }, slot: 2, front: true, name: 'Em trai' });
  const hasPax = !!(st.baP || st.meP || st.emP);
  st.famIn = false; st.famNag = null; st.farT = 0; st.giveWarn = false;
  // cả nhà + hàng hóa, một group duy nhất để attach vào xe
  const fam = new K.THREE.Group();
  if (!hasPax) {
    st.ba = person(K, 0x8a8f99, 0.92); st.ba.position.set(0, 0.5, -0.78);
    st.me = person(K, 0x7fd8ff, 1.0); st.me.position.set(-0.24, 0.5, -0.42);
    st.em = person(K, 0x8aff6a, 0.76); st.em.position.set(0.24, 0.48, -0.42);
    fam.add(st.ba, st.me, st.em);
  }
  st.rice1 = blk(K, 0xd9c9a3, 0.42, 0.55, 0.3, -0.4, 0.72, -1.1);
  st.rice2 = blk(K, 0xcbb98f, 0.42, 0.55, 0.3, 0.4, 0.72, -1.1);
  st.rice1.rotation.y = 0.2; st.rice2.rotation.y = -0.15;
  fam.add(st.rice1, st.rice2);
  // cây quất: trunk + tán + quất
  const kit = new K.THREE.Group();
  kit.add(cylM(K, 0x6b4a2b, 0.09, 0.9, 0, 0.45, 0));
  kit.add(sphM(K, 0x3f7d3a, 0.95, 0, 1.1, 0));
  kit.add(sphM(K, 0xff9f2b, 0.12, 0.3, 1.25, 0.2));
  kit.add(sphM(K, 0xff9f2b, 0.12, -0.25, 1.0, 0.25));
  kit.add(sphM(K, 0xff9f2b, 0.12, 0.05, 1.35, -0.2));
  kit.position.set(0, 0.55, -1.55);
  fam.add(kit);
  // con chó
  const dog = new K.THREE.Group();
  dog.add(blk(K, 0x8a5a2b, 0.44, 0.24, 0.2, 0, 0.16, 0));
  dog.add(sphM(K, 0x8a5a2b, 0.18, 0, 0.3, 0.22));
  dog.add(blk(K, 0x6b4a2b, 0.06, 0.14, 0.06, 0, 0.3, -0.22));
  dog.position.set(0.32, 0.5, -0.85);
  st.dog = dog;
  fam.add(dog);
  // tán quất "che tầm nhìn" — ẩn đến khi tới stage 'cay'
  const leaf = new K.THREE.Group();
  leaf.add(sphM(K, 0x3f7d3a, 1.5, 0, 0, 0));
  leaf.add(sphM(K, 0x356b31, 1.1, 0.5, -0.2, 0.2));
  leaf.add(sphM(K, 0xff9f2b, 0.12, 0.3, 0.3, 0.4));
  leaf.position.set(0, 1.55, 0.55);
  leaf.visible = false;
  st.leaf = leaf;
  fam.add(leaf);
  fam.position.set(p0.x, groundAt(K, p0.x, p0.z), p0.z);
  K.ctx.scene.add(fam);
  st.mine.push(fam);
  st.cargo = fam;
  st.parked = K.makeParkedScooter(K.KIT.scooter[3]);
  K.addProp(st.parked, p0.x + 1.4, p0.z + 0.4);
  if (hasPax) {
    // LOI #56: beacon đón ở điểm tập kết; cả nhà đủ yên vị mới về đích (famGate)
    K.setBeacon([{ x: p0.x, z: p0.z, color: K.KIT.uiGold, h: 16, label: 'Chở cả nhà' }]);
    K.toast('Dừng xe sát chỗ cả nhà đứng: bà với mẹ ngồi sau, em trai ngồi trước, còn lại gạo, cây quất và con cún nhét đâu thì nhét.',
      'The family waits at the pickup — stop close so grandma and mom climb on behind while little brother rides up front, then haul the rice, the kumquat tree and the pup across the bridge.', '#ffd166');
  } else {
    K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 26 }]);
  }
}
// said on the bridge, once there really is river on the left
function famFireBa(K, st) {
  K.talk([
    { sp: 'Bà', vi: 'Rẽ trái đi cháu, lối này tắt hơn đấy!' },
    { sp: 'Minh', vi: 'Bà ơi, bên trái là sông Hồng ạ!' },
    { sp: 'Bà', vi: 'Ừ nhỉ. Thế thôi, cứ đi thẳng.' },
  ], {});
  st.stage = 'cho_wait'; st.emT = st.t + 5;
}
function famFireEm(K, st) {
  st.stage = 'em'; st.honk = true; st.calm = 0; st.honkRep = 0; st.emT = st.t;
  st.emDir = 1; st.emDirT = 0;
  const v = vehOf(K);
  if (v && v.honk) { try { v.honk(); } catch (e) { /* headless */ } }
  K.toast('Em trai giật tay lái, xe nghiêng rồi! Bấm ← → ngược hướng nghiêng để giữ xe.',
    'Little brother is wrestling the handlebars! Steer with the arrows AGAINST the lean to settle him.', '#ffd166');
}
function famFireCho(K, st) {
  st.stage = 'cho';
  const v = vehOf(K);
  const h = v && v.state ? v.state.heading : 0;
  const fx = K.px() + Math.sin(h) * 38, fz = K.pz() + Math.cos(h) * 38;
  const dp = K.dryPoint(fx, fz);
  st.catPt = K.snapPoint(dp.x, dp.z);
  const cat = new K.THREE.Group();
  cat.add(blk(K, 0xd9843b, 0.3, 0.18, 0.14, 0, 0.12, 0));
  cat.add(sphM(K, 0xd9843b, 0.13, 0, 0.24, 0.12));
  cat.add(blk(K, 0xb56a28, 0.05, 0.12, 0.05, 0, 0.26, -0.14));
  cat.position.set(st.catPt.x, groundAt(K, st.catPt.x, st.catPt.z), st.catPt.z);
  K.ctx.scene.add(cat);
  st.mine.push(cat);
  st.cat = cat;
  K.toast('Con chó dựng tai lên: nó thấy mèo bên đường!',
    'The dog perks up: it spots a stray cat!', '#ffd166');
}
function famDogLeave(K, st, toCat) {
  // chó nhảy xuống xe và chạy (về mèo / hoặc đi trước)
  st.dogLost = true;
  const dog = st.dog;
  if (dog.parent) dog.parent.remove(dog);
  K.ctx.scene.add(dog);
  let wx = K.px(), wz = K.pz();
  if (st.rideV && st.rideV.state && st.cargo) {
    // dog là con của fam, fam gắn vào xe — cộng cả offset của fam
    const w = localToWorld(st.rideV.state,
      st.cargo.position.x + dog.position.x, st.cargo.position.z + dog.position.z);
    wx = w.x; wz = w.z;
  }
  dog.position.set(wx, 0, wz);
  if (toCat && st.catPt) {
    const dx = st.catPt.x - wx, dz = st.catPt.z - wz;
    const L = Math.hypot(dx, dz) || 1e-6;
    st.dogRun = { g: dog, dx: dx / L, dz: dz / L, t: 0 };
  }
  K.toast('Con chó nhảy xuống xe, chạy biến!', 'The dog hops off and takes off!', '#ffd166');
}
// LOI #56: cổng đón — cả nhà phải ngồi yên vị trên mới chạy; headless (không
// pax) trả true ngay để nhiệm vụ chạy như đường cũ.
function famGate(h, st, K, P, onReady) {
  const ps = [st.baP, st.meP, st.emP].filter(Boolean);
  if (!ps.length) return true;
  const seated = (p) => p && !p.gone && p.st === 'seat';
  if (ps.every(seated)) {
    if (!st.famIn) { st.famIn = true; if (onReady) onReady(); }
    return true;
  }
  // VIEC 2026-12-28: cổng đón đóng băng đồng hồ đến khi cả nhà lên xe — nhiệm
  // vụ không thể thua nếu bỏ mặc cả nhà. Cho nên lái xe ra xa điểm đón quá
  // giveR trong giveT giây thì bà gọi điện hủy: thua có lý do, rõ ràng.
  const waiting = ps.find((p) => !p.gone && (p.st === 'wait' || p.st === 'idle'));
  if (waiting && K.onScooter()) {
    const df = K.dist(waiting.grp.position.x, waiting.grp.position.z);
    if (df > P.giveR) st.farT += h; else st.farT = Math.max(0, st.farT - h * 2);
    if (st.farT > P.giveR * 0.15 && !st.giveWarn) {
      st.giveWarn = true;
      K.toast('Bà gọi: "Cháu đi đâu thế? Quay lại đi, nhầm đường rồi!"', 'Grandma calls: "Where are you off to, so far from the family? Come back and pick us up!"', '#ff6a6a');
    }
    if (st.farT >= P.giveT) { K.fail(); return false; }
  } else {
    st.farT = Math.max(0, st.farT - h);
  }
  // they got off on the way (the driver was knocked down or arrested): the gold
  // beam goes back to them until everybody is on again
  const left = ps.find((p) => !p.gone && (p.st === 'idle' || p.st === 'wait'));
  if (left) {
    const q = left.grp.position;
    if (st.famIn || (st.famAt && Math.hypot(q.x - st.famAt.x, q.z - st.famAt.z) > 4)) {
      st.famIn = false; st.famAt = { x: q.x, z: q.z };
      K.setBeacon([{ x: q.x, z: q.z, color: K.KIT.uiGold, h: 16, label: 'Chở cả nhà' }]);
    }
  }
  let moving = false;
  for (const p of ps) {
    if (!p || p.gone) continue;
    if (p.st === 'toBike' || p.st === 'climb' || p.st === 'off' || p.st === 'home') { moving = true; continue; }
    if ((p.st === 'wait' || p.st === 'idle')
      && K.onScooter() && K.speed() < 10
      && K.dist(p.grp.position.x, p.grp.position.z) < 13) p.board({});
  }
  if (!moving) {
    st.famNag = (st.famNag == null ? 6 : st.famNag) - h;
    if (st.famNag <= 0) {
      st.famNag = 6;
      K.toast('Dừng xe sát lại cho cả nhà trèo lên nhé.',
        'The family waits to board — stop close so grandma, mom and little brother climb on.', '#ffd166');
    }
  }
  return false;
}
function tickFamily(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (st.fin) { ridePlace(K, st, st.cargo, 0, 0.5, -1.05); return; } // khách đang xuống, chờ kết
  if (!famGate(h, st, K, P, () => {
    K.setBeacon([{ x: st.dest.x, z: st.dest.z, color: K.KIT.uiGold, h: 26 }]);
  })) return;
  st.time -= h;
  if (st.time <= 0) { K.fail(); return; }
  ridePlace(K, st, st.cargo, 0, 0.5, -1.05);
  const riding = K.onScooter();
  const spd = Math.abs(K.speed());
  if (riding) st.prog += spd * h;
  const frac = K.clamp(st.prog / st.total, 0, 1);
  const d = dpt({ x: K.px(), z: K.pz() }, st.dest);
  // hành vi theo mốc hành trình, nối tiếp nhau
  const c = K.ctx.city;
  if (st.stage === 'ba') {
    if (st.t >= st.emT && (frac >= P.baSkipFrac || ( c && c.waterAt && c.waterAt(K.px(), K.pz() - 16)))) famFireBa(K, st);
  } else if (st.stage === 'em_wait' && st.t >= st.emT && frac >= P.emFrac) famFireEm(K, st);
  else if (st.stage === 'em') {
    const v = vehOf(K);
    st.honkRep -= h;
    if (st.honkRep <= 0 && v && v.honk) { st.honkRep = 1.4; try { v.honk(); } catch (e) { /* headless */ } }
    // em trai giật tay lái từng hướng random — chống lái ngược hướng mới ngồi yên
    st.emDirT -= h;
    if (st.emDirT <= 0) { st.emDirT = 1.6; st.emDir = Math.random() < 0.5 ? -1 : 1; }
    if (v && v.state) v.state.heading += st.emDir * 0.5 * h + Math.sin(st.t * 10) * 0.4 * h;
    const inp = K.ctx.input || {};
    const counter = (inp.left && st.emDir < 0) || (inp.right && st.emDir > 0);
    if (riding && counter) st.calm += h * 1.5; else st.calm = Math.max(0, st.calm - h * 0.4);
    if (st.calm >= 3 || st.t - st.emT > 60) {
      st.honk = false;
      K.toast('Em trai chán quá, ngủ gật trên ghi đông. Yên hẳn.', 'Little brother gives up and dozes off. Silence.', '#8aff6a');
      st.stage = 'ba';
      st.emT = st.t + 2;
    }
  } else if (st.stage === 'cho_wait' && st.t >= st.emT && frac >= P.choFrac) famFireCho(K, st);
  else if (st.stage === 'cho') {
    const dc = st.catPt ? dpt({ x: K.px(), z: K.pz() }, st.catPt) : 1e9;
    if (dc < 45) st.catSeen = true;
    if (riding && dc < 13) {
      if (spd > 7.5) { famDogLeave(K, st, true); st.stage = 'cay_wait'; st.emT = st.t + 2; }
      else {
        K.toast('Minh gọi "Cún! Ngồi im!" — con chó ngồi im, vẫy đuôi.', 'Minh calls "Sit! Stay!" — the dog sits, tail wagging.', '#8aff6a');
        unprop(st.cat); st.cat = null;
        st.stage = 'cay_wait'; st.emT = st.t + 2;
      }
    } else if (frac >= P.choFrac + 0.15 || d < P.arriveR) {
      // bỏ lỡ mèo (hoặc tới nơi) — chó vẫn đi trước (kịch bản), không kẹt stage
      famDogLeave(K, st, false);
      st.stage = 'cay_wait'; st.emT = st.t + 2;
    }
  } else if (st.stage === 'cay_wait' && st.t >= st.emT && frac >= P.cayFrac) {
    st.stage = 'cay'; st.leafT = P.leafT; st.cayWarn = 0;
    st.leaf.visible = true;
    K.toast('Cây quất đổ ra trước, che hết mặt rồi! Phóng nhanh lên cho gió thổi cành dạt ra.',
      'The kumquat branches block the whole road! Floor it through the canopy — slow down and they close back in.', '#ffd166');
  } else if (st.stage === 'cay') {
    // pha ga: giữ tốc độ cao để vọt qua tán quất, chậm thì cành rủ phủ lại
    if (riding && spd >= P.caySpd) st.leafT -= h * 1.6;
    else st.leafT -= h * 0.2;
    st.cayWarn -= h;
    if (riding && spd < P.caySpd && st.cayWarn <= 0) {
      st.cayWarn = 3;
      K.toast('Vẫn toàn quất là quất! Phóng nhanh nữa lên.', 'The kumquat closes back in! Keep the throttle wide open to blast through.', '#ff4d6d');
    }
    if (st.leafT <= 0) {
      st.leaf.visible = false;
      K.toast('Vén được cành quất sang bên, lại nhìn thấy đường rồi.', 'Out of the trees. The kumquat sits still on the rack.', '#8aff6a');
      st.stage = 'done';
    }
  }
  // chó chạy về phía mèo
  if (st.dogRun) {
    const r = st.dogRun;
    r.t += h;
    r.g.position.x += r.dx * 3 * h;
    r.g.position.z += r.dz * 3 * h;
    r.g.rotation.y = Math.atan2(r.dx, r.dz);
    if (r.t > 2.5) st.dogRun = null;
  }
  if (riding && d < P.arriveR) {
    // LOI #56: tới nơi thì khách xuống xe trước (alight), hết khách mới mở màn kết
    st.fin = true;
    const done = () => {
      // BUG_115325#1: nhánh dogLost mới là thiếu chó; chó còn nguyên thì succeed trần
      if (st.dogLost) K.succeed([{ sp: '', vi: 'Đủ cả nhà. Riêng con chó... khoan, con chó đâu?' }]);
      else K.succeed(null, {
        joke: 'Cả nhà qua bên kia cầu an toàn. Con chó cũng thế — ngồi im trên xe, không đuổi con mèo nào.',
        // BUG_130142#8: caption mặc định kể "chó tự về bằng xe ôm" — mâu thuẫn khi
        // chó còn ngồi trên xe; thay đúng caption đó bằng chuyện chó nghe lời.
        captions: [def.captions[0],
          CAP('Chó ngồi im trên xe suốt đường. Không đuổi được con mèo nào.', '@lan_shop', 'ngoan hơn cả em trai'),
          def.captions[2]],
      });
    };
    const riders = [st.baP, st.meP, st.emP].filter((p) => p && !p.gone && p.st === 'seat');
    if (!riders.length) { done(); return; }
    let n = riders.length;
    for (const p of riders) p.alight({ after: () => { if (--n <= 0) done(); } });
    return;
  }
}
function hudFamily(st, def, en) {
  const tl = Math.max(0, Math.round(st.time));
  const names = en
    ? { em: 'little brother wrestles the bars — steer against the lean', cho: 'the dog wants to chase a cat', cay: 'kumquat blocks the road — floor it!', done: 'everyone sits still' }
    : { em: 'em trai giật tay lái: bấm ← → giữ xe', cho: 'chó đòi đuổi mèo', cay: 'cây quất che mặt: phóng nhanh lên!', done: 'cả nhà ngồi im' };
  let cur = names[st.stage] || '';
  if (st.stage === 'ba' || st.stage === 'em_wait' || st.stage === 'cho_wait' || st.stage === 'cay_wait') cur = '...';
  return {
    prog: en
      ? 'Family ride — ' + tl + 's left. Now: ' + cur
      : 'Chở cả nhà — còn ' + tl + 's. Đang: ' + cur,
    bar: st.time / (def.params.time || 1),
  };
}

// ==================================================================
// 20. TRỐN TRONG CHỢ — đi bộ lẫn vào chợ Đồng Xuân; anh Phong tuần tra,
// tầm nhìn hình NAN; sạp + đám đông che; bị nhìn thẳng thì chọn câu chống chế.
// ==================================================================
function makeStall(K, color) {
  const g = new K.THREE.Group();
  g.add(blk(K, 0x9a6b3f, 3.6, 1.1, 2.6, 0, 0.55, 0));
  g.add(blk(K, color, 3.9, 0.12, 3.0, 0, 2.2, 0));
  g.add(blk(K, 0x6b4a2b, 0.12, 2.2, 0.12, -1.7, 1.1, -1.2));
  g.add(blk(K, 0x6b4a2b, 0.12, 2.2, 0.12, 1.7, 1.1, 1.2));
  return g;
}
function initMarket(st, def, spot, K) {
  const P = def.params;
  st.mine = []; st.miss = 0; st.hasFish = false; st.talking = false;
  st.spotCool = 3; st.phongLeave = 0; st.exitNag = 0; st.paidFish = false; // code165: reset theo lượt chơi
  st.ax = spot.x; st.az = spot.z;
  const ax = st.ax, az = st.az;
  // hai hàng sạp che tầm nhìn (không có collider trong K — sạp chặn sight, không chặn bước)
  st.stalls = [];
  // item 16 (2026-12-22): sạp cá đặt về PHÍA ĐÔNG hành lang. Trước đây nó ở
  // i:-2 (16 m về TÂY, sau điểm spawn) nên cú "vơ cá chống chế" theo thiết kế
  // gần như không thể kịp trước lần bị nhìn đầu tiên. Giờ chỉ là một bước
  // vòng nhỏ ngay trên đường đi.
  const fishSlot = { i: 1, row: 1 };
  for (let i = -3; i <= 3; i++) {
    for (let r = 0; r < 2; r++) {
      if (i === fishSlot.i && r === fishSlot.row) continue; // chỗ sạp cá để trống
      const x = ax + i * 8;
      const z = az + (r ? 5.5 : -5.5);
      const dp = K.dryPoint(x, z);
      const stall = makeStall(K, K.KIT.shirt[((i + 3) + r * 2) % K.KIT.shirt.length]);
      stall.position.set(dp.x, groundAt(K, dp.x, dp.z), dp.z);
      K.ctx.scene.add(stall);
      st.mine.push(stall);
      st.stalls.push({ x: dp.x, z: dp.z, r: P.stallR });
    }
  }
  // sạp cá + con cá (vũ khí chống chế)
  const fd = K.dryPoint(ax + fishSlot.i * 8, az + 5.5);
  const fishStall = makeStall(K, 0x7fa8c9);
  fishStall.position.set(fd.x, groundAt(K, fd.x, fd.z), fd.z);
  K.ctx.scene.add(fishStall);
  st.mine.push(fishStall);
  st.stalls.push({ x: fd.x, z: fd.z, r: P.stallR });
  const fish = new K.THREE.Group();
  fish.add(blk(K, 0x7fa8c9, 0.55, 0.14, 0.24, 0, 0, 0));
  fish.add(blk(K, 0x5f88a9, 0.14, 0.1, 0.2, -0.32, 0, 0));
  fish.position.set(fd.x, groundAt(K, fd.x, fd.z) + 1.25, fd.z);
  K.ctx.scene.add(fish);
  st.mine.push(fish);
  st.fish = fish;
  st.fishPt = { x: fd.x, z: fd.z };
  // đám đông đi chợ — đứng gần là lẫn vào
  st.crowd = [];
  for (let i = 0; i < 7; i++) {
    const hx = ax - 20 + i * 6.5 + (i % 2 ? 2 : -2);
    const hz = az + ((i % 3) - 1) * 4;
    const g = K.makeNpc(K.KIT.shirt[i % K.KIT.shirt.length], i % 3 === 0);
    K.addProp(g, hx, hz);
    st.crowd.push({ g, x: hx, z: hz, tx: hx, tz: hz, spd: 0.9 + (i % 3) * 0.25 });
  }
  // anh Phong tuần hành lang giữa chợ.
  // item 16 (2026-12-22): anh bắt đầu ở ĐẦU PHÍA ĐÔNG và quét về TÂY vào chợ.
  // Trước đây anh đứng ax-26 (sau lưng người chơi, phía TÂY) và đi hướng ĐÔNG
  // với tốc độ 2.4 = đúng tốc độ đi bộ của người chơi => khoảng cách khóa ở
  // ~26 m, ngoài tầm nhìn 19 m, đi thẳng một mạch không bao giờ bị phát hiện
  // (đo trước: 0 lần vào tầm nhìn, thắng sau 21.7 s).
  const pg = K.makeNpc(K.KIT.copCloth, false);
  pg.add(blk(K, K.KIT.copCloth, 0.34, 0.12, 0.34, 0, 1.8, 0)); // mũ CSGT
  K.addProp(pg, ax + 26, az);
  const coneGeo = new K.THREE.CircleGeometry(1, 18, -Math.PI / 2 - P.visionHalf, P.visionHalf * 2);
  const coneMat = new K.THREE.MeshBasicMaterial({
    color: K.KIT.uiRed, transparent: true, opacity: 0.16, depthWrite: false, side: K.THREE.DoubleSide,
  });
  const cone = new K.THREE.Mesh(coneGeo, coneMat);
  cone.rotation.x = -Math.PI / 2;
  cone.scale.set(P.visionR, P.visionR, 1);
  cone.position.y = 0.07;
  pg.add(cone);
  st.phong = { g: pg, x: ax + 26, z: az, h: -Math.PI / 2, dir: -1, pauseT: 0 };
  // Lối ra phía đông — KHÔNG được trùng nút đường với chỗ người giao việc: snapPoint
  // của khung dop ve node gan nhat, ma spot (resolveSpot) cũng nằm trên node đó, nên
  // "phóng xe 46 m" có thể trả về đúng node của spot => nhận nhiệm vụ là thắng luôn.
  // Đẩy dần về phía đông (10 bước × 10 m) tới khi điểm dop KHÁC node của spot.
  // Không có roads thì snapPoint là danh tính (identity) nên không bao giờ trùng.
  const gs = K.snapPoint(ax, az);
  let ex = ax + P.exitDx;
  let ed = K.dryPoint(ex, az);
  st.exit = K.snapPoint(ed.x, ed.z);
  for (let k = 0; k < 10 && st.exit.x === gs.x && st.exit.z === gs.z; k++) {
    ed = K.dryPoint(ax + P.exitDx + (k + 1) * 10, az);
    st.exit = K.snapPoint(ed.x, ed.z);
  }
  K.setBeacon([{ x: st.exit.x, z: st.exit.z, color: K.KIT.uiGreen, h: 16 }]);
}
function grabFish(K, st) {
  st.hasFish = true;
  unprop(st.fish);
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) {
    pg.add(st.fish);
    st.fish.position.set(0.34, 1.0, 0.4);
    st.fish.rotation.set(0, 0.4, 0.5);
  }
  K.toast('Minh vơ vội con cá trên sạp: "Em đi chợ ạ!"',
    'Minh grabs a fish off the stall: "I\'m just shopping!"', '#8aff6a');
}
function marketSpotEncounter(K, st, def) {
  st.talking = true;
  const lines = [{ sp: 'Anh Phong', vi: 'Ê, Minh. Giờ này em làm gì trong chợ một mình thế?' }];
  lines.push(st.hasFish
    ? { sp: '', vi: '(Minh đang cầm một con cá vừa vơ ở sạp.)' }
    : { sp: '', vi: '(Tay Minh chẳng cầm gì, chỉ toàn mồ hôi.)' });
  const c1 = st.hasFish
    ? 'Giơ con cá lên: "Em đi chợ ạ!"'
    : 'Giơ hai bàn tay không lên: "Em đi chợ ạ!"';
  K.talk(lines, {
    choices: [
      { vi: c1 },
      { vi: '"Em... em mua ít quà."' },
      { vi: 'Im lặng, bước tiếp thật nhanh.' },
    ],
    onPick: (c, i) => { st.talking = false; marketExcuse(K, st, def, i); },
  });
}
// BUG_130142#6: con cá ươn 80 nghìn giờ trừ tiền thật MỘT lần — cờ module
// chống trừ lại khi chơi lại nhiệm vụ trong cùng một lượt (tải lại trang
// thì reset, giống các cờ phiên khác). Ví không đủ: trừ hết số đang có,
// phần thiếu ghi vào sổ nợ chung fuel.js như phạt bia hơi (biahoi.js caught()).
const FISH_PRICE = 80000;
let fishPaid = false;
function payFish(K) {
  if (fishPaid) return;
  fishPaid = true;
  // ví: cùng thứ tự ưu tiên với addMoneyGuard trong story.js (player → state)
  const c = (K.ctx) || {};
  const ps = [c.player, c.state, c.player && c.player.state]
    .find((o) => o && typeof o.money === 'number') || null;
  const money = ps ? ps.money : 0;
  const paid = Math.min(money, FISH_PRICE);
  if (ps) ps.money = money - paid;
  const owe = FISH_PRICE - paid;
  let F = null;
  try { F = ((K.ctx && K.ctx.addons) || []).find((a) => a && a.id === 'fuel' && a.addDebt) || null; } catch { /* fuel off */ }
  if (owe > 0 && F) F.addDebt(owe);
  K.toast('Mua con cá ươn: −80.000đ', 'Rotten fish: −80,000đ', '#ff4d6d');
}
function marketExcuse(K, st, def, i) {
  const P = def.params;
  if (i === 0 && st.hasFish) {
    K.talk([
      { sp: 'Anh Phong', vi: '(Anh nhìn con cá trên tay Minh, mặt không đổi.) "Cá này ươn."' },
      { sp: '', vi: 'Rồi anh đi tiếp.' },
      { sp: 'Bà bán cá', vi: '"Cầm rồi thì trả tiền nhé cháu!"' },
    ], {
      after: () => {
        st.spotCool = P.spotCool;
        st.phongLeave = 6; // anh Phong bỏ đi, không tuần tra 6s
        payFish(K);        // BUG_130142#6: con cá ươn 80k giờ trừ tiền thật
        st.paidFish = true; // code165: đánh dấu đã mua cá — thắng sạch không được nói "mua cá"
      },
    });
    return;
  }
  st.miss++;
  const bad =
    i === 0 ? { sp: 'Anh Phong', vi: '"Đi chợ mà không mua gì, cũng không mang tiền à?" Anh ghi sổ.' }
      : i === 1 ? { sp: 'Anh Phong', vi: '"Quà đâu? Đưa anh xem." Không có quà nào cả. Anh ghi sổ.' }
        : { sp: 'Anh Phong', vi: '"Đi nhanh thế, chắc có tật giật mình." Anh ghi sổ.' };
  K.talk([bad], {
    after: () => {
      if (st.miss >= P.maxMiss) { K.fail(); return; }
      st.spotCool = P.spotCool;
      // item 16: sau khi ghi sổ, anh Phong quay đầu về PHÍA ĐÔNG (hướng lối ra).
      // Người chơi vẫn đi thẳng cùng tốc độ thì ở lại trong tầm nhìn quay lưng
      // của anh (khoảng cách ~12 m < 19 m) và bị bắt tiếp — chỉ nấp hoặc có
      // cá mới thoát được chuỗi này.
      st.phong.dir = 1;
      K.toast('Bị bắt quả tang! (' + st.miss + '/' + P.maxMiss + ')',
        'Busted! (' + st.miss + '/' + P.maxMiss + ')', '#ff4d6d');
    },
  });
}
function tickMarket(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  st.spotCool -= h;
  const px = K.px(), pz = K.pz();
  // đám đông lang thang
  for (const c of st.crowd) {
    const dx = c.tx - c.x, dz = c.tz - c.z;
    const L = Math.hypot(dx, dz);
    if (L < 0.5) {
      c.tx = st.ax - 24 + Math.random() * 48;
      c.tz = st.az - 10 + Math.random() * 20;
    } else {
      c.x += (dx / L) * c.spd * h;
      c.z += (dz / L) * c.spd * h;
      c.g.rotation.y = Math.atan2(dx, dz);
    }
    c.g.position.x = c.x; c.g.position.z = c.z;
  }
  // anh Phong tuần tra / bỏ đi
  const ph = st.phong;
  if (st.phongLeave > 0) {
    st.phongLeave -= h;
    const dx = ph.x - px, dz = ph.z - pz;
    const L = Math.hypot(dx, dz) || 1e-6;
    ph.x += (dx / L) * 2 * h;
    ph.z += (dz / L) * 2 * h;
    ph.h = Math.atan2(dx, dz);
    if (st.phongLeave <= 0) ph.dir = ph.x > st.ax ? -1 : 1;
  } else if (ph.pauseT > 0) {
    ph.pauseT -= h;
  } else {
    ph.x += ph.dir * P.patrolSpd * h;
    // item 16: cận đông kéo tới ax+38 để anh Phong bao được cả tiếp cận lối ra
    // (lối ra ở ax+46..ax+62) — trước đây anh quay đầu ở ax+26, để nguyên
    // cả phía đông là vùng an toàn cho người chơi kéo dài tới exit.
    if (ph.x > st.ax + 38) { ph.x = st.ax + 38; ph.dir = -1; ph.pauseT = 1.2; }
    if (ph.x < st.ax - 26) { ph.x = st.ax - 26; ph.dir = 1; ph.pauseT = 1.2; }
    ph.h = ph.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }
  ph.g.position.x = ph.x; ph.g.position.z = ph.z;
  ph.g.rotation.y = ph.h;
  // vơ cá khi tới sạp (hoặc bấm E)
  if (!st.hasFish && dpt({ x: px, z: pz }, st.fishPt) < P.fishR) grabFish(K, st);
  // anh Phong nhìn thấy?
  if (st.spotCool <= 0 && !st.talking && st.phongLeave <= 0) {
    const dx = px - ph.x, dz = pz - ph.z;
    const d = Math.hypot(dx, dz);
    if (d < P.visionR) {
      const dot = (dx * Math.sin(ph.h) + dz * Math.cos(ph.h)) / (d || 1e-6);
      const ang = Math.acos(K.clamp(dot, -1, 1));
      let hidden = false;
      for (const c of st.crowd) {
        if (dpt({ x: c.x, z: c.z }, { x: px, z: pz }) < P.crowdR) { hidden = true; break; }
      }
      if (!hidden && segBlocked(ph.x, ph.z, px, pz, st.stalls)) hidden = true;
      if (!hidden && ang < P.visionHalf) marketSpotEncounter(K, st, def);
    }
  }
  // Tới lối ra phía đông — nhiệm vụ này là ĐI BỘ: ngồi trên xe tới đó thì không tính,
  // phải nhắc xuống xe (toast cooldown 3 s cho khỏi spam).
  st.dExit = dpt({ x: px, z: pz }, st.exit); // hud(st, def, en) không nhận K
  st.dPhExit = dpt({ x: ph.x, z: ph.z }, st.exit); // item 16: cho cổng lối ra + hud
  if (st.dExit < P.exitR) {
    if (ridingOf(K)) {
      st.exitNag -= h;
      if (st.exitNag <= 0) {
        st.exitNag = 3;
        K.toast('Nhiệm vụ này phải đi bộ. Xuống xe rồi mới được tính.',
          'You\'re still on the scooter — this mission is on foot. Step off to count the exit.', '#ffd166');
      }
      return;
    }
    // item 16 (2026-12-22): cổng lối ra — anh Phong còn đứng gần exit (dưới
    // exitGuardR) thì chưa thoát được. Bán kính 30 m > khoảng cách từ cận
    // tuần tra ax+38 tới exit ngoài đời thật (24 m), nên anh luôn phải đi xa
    // ra rồi mới mở cổng. Buộc mọi đường thắng có ít nhất một nhịp chờ/nấp
    // trước khi tới exit, kể cả khi người chơi thắng bằng nước rút.
    if (st.dPhExit < P.exitGuardR) {
      st.exitNag -= h;
      if (st.exitNag <= 0) {
        st.exitNag = 3;
        K.toast('Anh Phong đang đứng ngay lối ra. Chờ anh ấy đi xa rồi hẵng ra.',
          'Officer Phong still guards the exit — wait until he moves away.', '#ffd166');
      }
      return;
    }
    // code165: thoại con cá 80k chỉ đúng khi thật sự bị bắt quả tang + trả tiền.
    // Thắng sạch (không vơ cá, không trả 80k) => joke/caption/success phải nói chuyện khác.
    if (st.paidFish) { K.succeed(); } else {
      K.succeed(null, {
        success: [{ sp: '', vi: 'Giao xong gói quà, không ai nhận ra. Trót lọt cả buổi.' }],
        joke: 'Đi hết chợ không mua gì, không nói câu nào. Bà hàng cá nhìn theo: "Thằng này chắc hết tiền."',
        captions: [
          CAP('Hôm nay đi chợ mà không tốn đồng nào. Mẹ biết chắc khen.', '@me_Minh', 'không mua thì không mất tiền anh ơi'),
          CAP('Mẹo đi chợ: thấy người quen thì cúi mặt đi tiếp.', '@anhPhong_CSKV', 'cá ươn'),
        ],
      });
    }
    return;
  }
}
function hudMarket(st, def, en) {
  const d = Math.round(st.dExit || 0);
  // item 16: sắp tới lối ra mà anh Phong còn chắn (cổng exitGuardR) => nói rõ
  // lý do chưa thoát được, không để người chơi đứng im mà không hiểu.
  // (KHÔNG dùng `|| 99`: dExit = 0 đúng lúc đứng trên lối ra lại thành 99.)
  const dE = st.dExit == null ? 99 : st.dExit;
  const dP = st.dPhExit == null ? 99 : st.dPhExit;
  const guarded = dE < def.params.exitR + 8 && dP < def.params.exitGuardR;
  return {
    prog: en
      ? 'Sneak through the market — exit ' + d + ' m, busted ' + st.miss + '/' + def.params.maxMiss + (st.hasFish ? ' — fish in hand' : ' — no fish yet') + (guarded ? ' — Officer Phong guards the exit, wait' : '')
      : 'Lẻn qua chợ — lối ra còn ' + d + ' m, bị bắt ' + st.miss + '/' + def.params.maxMiss + (st.hasFish ? ' — đã có cá' : ' — chưa có cá') + (guarded ? ' — chờ anh Phong ra xa lối ra' : ''),
    bar: 1 - st.miss / def.params.maxMiss,
  };
}
function keyMarket(e, st, def, K) {
  const P = def.params;
  if (e && e.code === 'KeyE' && !st.hasFish && dpt({ x: K.px(), z: K.pz() }, st.fishPt) < P.fishR + 0.8) {
    grabFish(K, st);
    return true;
  }
  return false;
}
function endMarket(st, def, K) {
  if (st.hasFish && st.fish && st.fish.parent) st.fish.parent.remove(st.fish); // gỡ khỏi tay player
  clearMine(st);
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
  ch4_family: { init: initFamily, tick: tickFamily, hud: hudFamily, key: () => false, end: endRide },
  ch4_market: { init: initMarket, tick: tickMarket, hud: hudMarket, key: keyMarket, end: endMarket },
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
      id: 'ch4m19', num: 19, title: 'Cả nhà 📒', type: 'ch4_family', reward: 60000, hoso: true, needBike: true,
      // code160: trong xe chỉ spawn 3 người + 1 chó (bà cũng nói "có mỗi ba người")
      hosoVi: 'Chở cả nhà bà qua cầu Long Biên: ba người, 1 chó, 2 bao gạo, 1 cây quất',
      hosoEn: 'Carried grandma\'s whole family — 3 people, 1 dog, 2 rice bags, 1 kumquat tree over the Long Bien bridge',
      giver: {
        name: 'Bà', short: 'Bà',
        where: { vi: 'Góc Hàng Bạc, gần đầu cầu Long Biên', en: 'Hang Bac corner, near the Long Bien bridge end' },
        spot: 'nhalan',
        objVi: 'Tìm cả nhà — góc Hàng Bạc, gần cầu Long Biên (Q để nói chuyện)',
        objEn: 'Find the family — Hang Bac corner near Long Bien bridge (Q to talk)',
      },
      intro: [
        { sp: 'Bà', vi: 'Cháu ơi, cả nhà muốn sang bên kia cầu, giúp con Lan bán hàng bên đó. Cháu chở nổi không?' },
        { sp: 'Bà', vi: 'Có mỗi ba người, một con chó, hai bao gạo với cây quất thôi mà.' },
        { sp: 'Bà', vi: 'Bà dặn trước: thằng bé hay giật tay lái, con chó hay đuổi mèo, cây quất thì che hết đường. Còn chỉ đường thì cứ để bà!' },
        { sp: 'Minh', vi: '...Dạ. Hay là cháu chở cái xe, còn cả nhà đi bộ ạ?' },
      ],
      objective: {
        vi: 'Chở cả nhà bà qua cầu Long Biên trước khi hết giờ. Trên xe mỗi người bày một trò, làm theo chữ hiện trên màn hình là qua.',
        en: 'Get the family across the Long Bien bridge before time runs out — the route is short now, but every member plays a different trick. When it is someone\'s turn, the screen tells you what to do.',
      },
      params: { time: 430, arriveR: 26, baSkipFrac: 0.7, emFrac: 0.1, choFrac: 0.6, cayFrac: 0.75, leafT: 12, caySpd: 9, giveR: 80, giveT: 20 },
      success: [{ sp: '', vi: 'Cả nhà sang bên kia cầu an toàn. Lan chạy ra ôm bà, ôm mẹ, ôm em, ôm cả cây quất. Minh đứng đợi mãi không tới lượt.' }],
      fail: [{ sp: '', vi: 'Hết giờ! Cả nhà xuống ngồi nghỉ, mở luôn bao gạo ra nấu cơm. Thử lại nhé!' }],
      joke: 'Tới nơi mới thấy thiếu con chó. Nó đã bắt xe ôm khác sang trước rồi.',
      captions: [
        CAP('Kỷ lục cá nhân: ba người, 1 chó, 2 bao gạo, 1 cây quất 🏆', '@lan_shop', 'anh chở cả nhà em mà không rơi ai, chỉ rơi mất liêm sỉ 😂'),
        CAP('Chó tự về bằng xe ôm khác. Nó còn trả tiền.', '@xeom_longbien', 'con chó bo 10k'),
        CAP('Bà chỉ đường, em trai giật tay lái, chó chỉ huy. Tôi chỉ là tài xế.', '@anhPhong_CSKV', 'và là người bị ghi sổ 📒'),
      ],
    },
    {
      id: 'ch4m20', num: 20, title: 'Trốn trong chợ', type: 'ch4_market', reward: 45000,
      giver: {
        name: 'Bà bán quà (chợ Đồng Xuân)', short: 'Bà bán quà',
        where: { vi: 'Chợ Đồng Xuân, sạp quà cửa tây', en: 'Dong Xuan market, snack stall at the west gate' },
        spot: 'doxuan',
        objVi: 'Tìm bà bán quà — chợ Đồng Xuân (Q để nói chuyện)',
        objEn: 'Find the snack vendor — Dong Xuan market (Q to talk)',
      },
      intro: [
        { sp: 'Bà bán quà', vi: 'Cháu giao gói quà sang sạp phía đông chợ nhé.' }, // code165: thúng→gói, khỏi hứa cái thúng không tồn tại
        { sp: 'Bà bán quà', vi: 'Mà cẩn thận, chú công an đang tìm cái thằng hôm qua chở ba người 1 chó. Có gặp thì cứ giả vờ đang đi mua cá nhé.' },
        { sp: 'Minh', vi: 'Cháu... cháu có quen thằng nào thế đâu ạ.' },
      ],
      objective: {
        vi: 'Đi bộ lẻn qua chợ Đồng Xuân, tránh tầm nhìn anh Phong. Sạp hàng và đám đông che được. Lỡ bị nhìn thấy thì vơ lấy con cá, giả vờ đi chợ. Bị bắt 3 lần là thua. Anh Phong hay đứng gần lối ra, chờ anh ấy đi xa rồi hẵng ra.',
        en: 'Sneak on foot through Dong Xuan market, out of anh Phong\'s line of sight. Stalls and crowds hide you. If seen head-on, grab a fish and talk your way out — 3 misses = lose. He lingers near the exit — wait until he moves away before you slip out.',
      },
      params: { visionR: 19, visionHalf: 0.62, patrolSpd: 2.4, maxMiss: 3, crowdR: 3.6, exitDx: 46, exitR: 9, stallR: 2.3, spotCool: 8, fishR: 2.4, exitGuardR: 30 },
      success: [{ sp: '', vi: 'Giao xong gói quà, không ai nhận ra. Chỉ có điều người Minh toàn mùi cá.' }], // code165: thúng→gói; "toàn mùi cá" chỉ đúng nhánh đã mua (thắng sạch bị override ở trên)
      fail: [{ sp: '', vi: 'Bị anh Phong bắt ba lần. "Lại là em à? Anh ghi sổ nhé!" Thử lại, nhớ vơ con cá.' }],
      joke: 'Quà thì giao xong. Còn con cá ươn 80 nghìn, Minh phải tự ăn.', // code165: chỉ hiện khi thật sự trả tiền (st.paidFish); thắng sạch dùng joke riêng
      captions: [
        CAP('Hôm nay đi chợ mua được con cá. Tôi có định mua đâu.', '@ba_banca', 'con cá đấy 80k nhé cháu'),
        CAP('Mẹo đi chợ: thấy người quen thì cầm ngay một con cá.', '@anhPhong_CSKV', 'cá ươn'),
        CAP('Tối nay ăn cá. Cá hơi ươn nhưng tự do thì tươi.', '@me_Minh', 'con mua cá ở đâu mà mùi thế'),
      ],
    },
  ],
};
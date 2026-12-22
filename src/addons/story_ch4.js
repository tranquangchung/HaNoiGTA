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
    }
  ],
};
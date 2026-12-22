// src/addons/story_ch7.js
// Chương 7 — "Tốc độ Hồ Tây" — nhiệm vụ 31–35.
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// KHÔNG import gì cả — mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
// Đạo cụ xe đua/đạo cụ cảnh ở chương này dùng geometry MỚI mỗi lần tạo nên đăng ký
// qua K.addProp được (khung tự dispose khi kết thúc nhiệm vụ). thứ nào dùng geometry
// chung (cache SH) thì track trong st.mine và gỡ tay trong end() — KHÔNG addProp.
// Ghi sổ (hoso): nhiệm vụ nào có loại riêng (streetrace/wheelie/dog/nails) thì tự gọi
// K.hoso(vi, en, kind) trước khi succeed và KHÔNG đặt def.hoso (tránh ghi trùng 'story').

// ------------------------------------------------------------------ toán học nhỏ
function dpt(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }
function groundAt(K, x, z) {
  let y = 0;
  try { if (K.ctx.city && K.ctx.city.groundY) y = K.ctx.city.groundY(x, z) || 0; } catch (e) { y = 0; }
  return y;
}
function vehOf(K) {
  const ps = K.ctx.player && K.ctx.player.state;
  return ps && ps.vehicle ? ps.vehicle : null;
}
// Đang ngồi trên xe? (cùng công thức onScooter() trong story.js)
function ridingOf(K) {
  const ps = K.ctx && K.ctx.player && K.ctx.player.state;
  return !!(ps && ps.vehicle && !ps.onFoot);
}
function steerOf(K) {
  const v = vehOf(K);
  return v && v.state ? v.state.steer || 0 : 0;
}

// ------------------------------------------------------------------ đường đua Hồ Tây
// Vòng đua dựng theo mạng đường thật: tìm vòng tròn (ring) trong city.roads.rings có
// tâm gần pois.tayLake nhất, gom các node cách tâm đúng bán kính ring (±40m), sắp theo
// góc rồi quay danh sách để node gần điểm hẹn (giver) nhất thành cp[0] — vạch xuất phát
// ngay chỗ đứng nói chuyện với Tùng. Không có roads / ít node => fallback ellipse.
function lakeCircuit(K, anchor) {
  const city = K.ctx.city || {};
  const R = city.roads || null;
  const pois = city.pois || {};
  const L = K.LAYOUT || {};
  const tay = pois.tayLake || L.tayLake || { x: -560, z: -620, rx: 400, rz: 330 };
  const cx = tay.x, cz = tay.z;
  let ring = null, bd = Infinity;
  for (const r of (R && R.rings) || []) {
    if (!r || r.x == null || r.z == null || r.r == null) continue; // chỉ nhận hình tròn
    const d = Math.hypot(r.x - cx, r.z - cz);
    if (d < bd) { bd = d; ring = r; }
  }
  let pts = [];
  if (ring && R && R.nodes && R.nodes.length) {
    for (const n of R.nodes) {
      if (!n || typeof n.x !== 'number') continue;
      const d = Math.hypot(n.x - ring.x, n.z - ring.z);
      if (Math.abs(d - ring.r) <= 40) pts.push({ x: n.x, z: n.z });
    }
  }
  // Sắp theo góc quanh tâm hồ, bỏ node trùng sát nhau (<45m) — DOT2 bài 4.
  pts.sort((p, q) => Math.atan2(p.z - cz, p.x - cx) - Math.atan2(q.z - cz, q.x - cx));
  const out = [];
  for (const p of pts) {
    let ok = true;
    for (const q of out) if (dpt(p, q) < 45) { ok = false; break; }
    if (ok) out.push(p);
  }
  if (out.length < 8) {
    out.length = 0;
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      out.push({ x: cx + Math.cos(a) * (tay.rx + 60), z: cz + Math.sin(a) * (tay.rz + 60) });
    }
  }
  // Quay danh sách: cp[0] = điểm gần anchor nhất (vạch xuất phát cạnh người phát nhiệm vụ).
  let bi = 0, best = Infinity;
  for (let i = 0; i < out.length; i++) {
    const d = anchor ? dpt(anchor, out[i]) : i;
    if (d < best) { best = d; bi = i; }
  }
  return out.slice(bi).concat(out.slice(0, bi));
}

// ------------------------------------------------------------------ xe đua đối thủ
// Geometry tạo mới từng xe (không dùng cache) => K.addProp/K.dropProp dispose an toàn.
function rivalScooter(K, bodyColor, shirtColor) {
  const T = K.THREE;
  const g = new T.Group();
  const body = new T.Mesh(new T.BoxGeometry(0.7, 0.8, 1.9), new T.MeshLambertMaterial({ color: bodyColor }));
  body.position.y = 0.75;
  const wmat = new T.MeshLambertMaterial({ color: 0x22242c });
  const w1 = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.22, 10), wmat);
  w1.rotation.z = Math.PI / 2; w1.position.set(0, 0.34, 0.75);
  const w2 = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.22, 10), new T.MeshLambertMaterial({ color: 0x22242c }));
  w2.rotation.z = Math.PI / 2; w2.position.set(0, 0.34, -0.75);
  const torso = new T.Mesh(new T.BoxGeometry(0.44, 0.62, 0.3), new T.MeshLambertMaterial({ color: shirtColor }));
  torso.position.y = 1.32;
  const head = new T.Mesh(new T.SphereGeometry(0.21, 10, 8), new T.MeshLambertMaterial({ color: K.KIT.skin }));
  head.position.y = 1.82;
  const helmet = new T.Mesh(new T.SphereGeometry(0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshLambertMaterial({ color: bodyColor }));
  helmet.position.y = 1.86;
  g.add(body, w1, w2, torso, head, helmet);
  g.scale.setScalar(1.35);
  g.userData.raceRival = true;
  return g;
}

// ------------------------------------------------------------------ lõi đua
// Đối thủ chạy theo đồ thị đường (aim về cp kế tiếp, giới hạn tốc độ quay), có
// rubber-band nhẹ theo hạng của người chơi — cùng công thức với src/core/38_race.js
// nhưng tự viết trong chương (38_race đang khóa theo nhiệm vụ khác, không gọi được).
function hitCp(r, cps, R) {
  const t = cps[(r.cp + 1) % cps.length];
  const d = Math.hypot(t.x - r.x, t.z - r.z);
  if (d < R) { r.cp = (r.cp + 1) % cps.length; return r.cp === 0; }
  return false;
}
function nextCpD(st, r) {
  const t = st.cps[(r.cp + 1) % st.cps.length];
  return Math.hypot(t.x - r.x, t.z - r.z);
}
function rivalStep(K, st, r, h, pKey) {
  const t = st.cps[(r.cp + 1) % st.cps.length];
  const rKey = r.lap * 1000 + r.cp;
  const band = rKey < pKey ? 1.2 : (rKey > pKey ? 0.85 : 1.0);
  const want = st.baseSpd * band * r.skill;
  r.speed += K.clamp(want - r.speed, -9 * h, 6 * h);
  const aim = Math.atan2(t.x - r.x, t.z - r.z);
  let dh = aim - r.heading;
  while (dh > Math.PI) dh -= Math.PI * 2;
  while (dh < -Math.PI) dh += Math.PI * 2;
  r.heading += K.clamp(dh, -2.4 * h, 2.4 * h);
  const spd = Math.abs(r.speed);
  r.x += Math.sin(r.heading) * spd * h;
  r.z += Math.cos(r.heading) * spd * h;
  let done = false;
  if (hitCp(r, st.cps, st.cpR)) { r.lap++; done = r.lap > st.laps; }
  if (r.g) { r.g.position.set(r.x, groundAt(K, r.x, r.z), r.z); r.g.rotation.y = r.heading; }
  return done;
}
function raceSetup(K, st, spot, opt) {
  const P = opt.params;
  st.phase = 'count';
  st.cd = P.cd;
  st.cps = lakeCircuit(K, spot);
  st.laps = P.laps;
  st.cpR = P.cpR;
  st.baseSpd = P.baseSpd;
  st.me = { x: K.px(), z: K.pz(), cp: 0, lap: 1 };
  st.nagCd = 0;
  const s0 = st.cps[0], s1 = st.cps[1 % st.cps.length];
  const fx = s1.x - s0.x, fz = s1.z - s0.z;
  const fl = Math.hypot(fx, fz) || 1;
  const ux = fx / fl, uz = fz / fl;   // hướng xuất phát
  const nx = -uz, nz = ux;            // vuông góc (bên trái)
  st.rivals = [];
  const hd = Math.atan2(ux, uz);
  for (let i = 0; i < opt.names.length; i++) {
    const lat = (i - (opt.names.length - 1) / 2) * 2.6;
    const g = rivalScooter(K, opt.colors[i], K.KIT.shirt[(i + 2) % K.KIT.shirt.length]);
    const rx = s0.x - ux * 6 + nx * lat, rz = s0.z - uz * 6 + nz * lat;
    K.addProp(g, rx, rz);
    st.rivals.push({
      name: opt.names[i], x: rx, z: rz, heading: hd, speed: 0,
      skill: P.skills[i] != null ? P.skills[i] : 1, lap: 1, cp: 0, g,
    });
  }
  st.beacCp = -1;
  raceBeacon(K, st);
  ensureRaceMap(K, st);
}
// Cột mốc vàng = cp kế tiếp của người chơi (cập nhật khi qua cp).
function raceBeacon(K, st) {
  const ni = (st.me.cp + 1) % st.cps.length;
  if (ni === st.beacCp) return;
  st.beacCp = ni;
  const c = st.cps[ni];
  K.setBeacon([{ x: c.x, z: c.z, color: K.KIT.uiGold, h: 20 }]);
}
function raceRank(st) {
  const ent = st.rivals.map((r) => ({ key: r.lap * 1000 + r.cp, d: nextCpD(st, r) }));
  ent.push({ key: st.me.lap * 1000 + st.me.cp, d: nextCpD(st, st.me), me: true });
  ent.sort((a, b) => (b.key - a.key) || (a.d - b.d));
  return ent.findIndex((e) => e.me) + 1;
}

// ------------------------------------------------------------------ bản đồ: đối thủ
// Đăng ký layer MỘT lần cho cả chương (hud không có API gỡ layer); nội dung đọc từ
// RACE_MAP — null khi ngoài nhiệm vụ => layer vẽ nothing.
let RACE_MAP = null;
let raceMapDone = false;
function ensureRaceMap(K, st) {
  if (raceMapDone) return;
  const hud = K.ctx && K.ctx.hud;
  if (!hud || typeof hud.addMapLayer !== 'function') return;
  raceMapDone = true;
  hud.addMapLayer((g, W2M, S, big) => {
    if (!RACE_MAP) return;
    for (const r of RACE_MAP.rivals) {
      const pt = W2M(r.x, r.z);
      if (!pt) continue;
      g.fillStyle = '#ff4d6d';
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.lineWidth = big ? 2 : 1.4;
      g.beginPath();
      g.arc(pt[0], pt[1], big ? 7 : 4.5, 0, Math.PI * 2);
      g.fill(); g.stroke();
      if (big) {
        g.font = '700 ' + Math.round(S / 60) + 'px system-ui';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.8)';
        g.strokeText(r.name, pt[0] + 9, pt[1]);
        g.fillStyle = '#ffd7de';
        g.fillText(r.name, pt[0] + 9, pt[1]);
      }
    }
  });
}
function syncRaceMap(st) {
  if (!RACE_MAP) return;
  for (let i = 0; i < st.rivals.length && i < RACE_MAP.rivals.length; i++) {
    RACE_MAP.rivals[i].x = st.rivals[i].x;
    RACE_MAP.rivals[i].z = st.rivals[i].z;
  }
}

// ------------------------------------------------------------------ nag khi rời xe
function rideNag(K, st, h, vi, en) {
  st.nagCd = (st.nagCd || 0) - h;
  if (ridingOf(K)) return false;
  if (st.nagCd <= 0) {
    st.nagCd = 4;
    K.toast(vi, en, '#ff4d6d');
  }
  return true;
}

// ==================================================================
// 31. GẶP TÙNG Ở HỒ TÂY 📒 — đua 1 vòng, 3 đối thủ, hạng + đối thủ trên bản đồ.
// Thắng: người chơi hoàn thành vòng trước mọi đối thủ. Thua: có đối thủ về trước.
// ==================================================================
function initTayRace(st, def, spot, K) {
  st.mine = [];
  raceSetup(K, st, spot, {
    params: def.params,
    names: ['Tùng Bốc Đầu', 'Tuấn "Cà Méo"', 'Hoàng "Gió"'],
    colors: [0x3d6a96, 0x4a8a58, 0xc99a3e],
  });
  RACE_MAP = { rivals: st.rivals.map((r) => ({ x: r.x, z: r.z, name: r.name })) };
}
function tickTayRace(h, st, def, K) {
  if (K.ctx.state && K.ctx.state.paused) return;
  if (st.phase === 'count') {
    st.cd -= h;
    if (st.cd <= 0) { st.phase = 'race'; K.toast('Xuất phát!', 'GO!', '#8aff6a'); }
    return;
  }
  if (st.phase !== 'race') return;
  // Rời xe giữa chừng: chỉ nhắc — cuộc đua vẫn chạy, đứng yên là thua thật.
  rideNag(K, st, h, 'Đua Hồ Tây — phải ngồi trên xe đã!', 'West Lake race — get on the scooter!');
  const pKey = st.me.lap * 1000 + st.me.cp;
  let rivalDone = null;
  for (const r of st.rivals) {
    if (rivalStep(K, st, r, h, pKey) && !rivalDone) rivalDone = r;
  }
  syncRaceMap(st);
  // Người chơi chỉ được tính tiến độ khi đang lái xe.
  if (ridingOf(K)) {
    st.me.x = K.px(); st.me.z = K.pz();
    if (hitCp(st.me, st.cps, st.cpR)) st.me.lap++;
    // Beacon cập nhật sau MỌI mốc (raceBeacon tự chặn gọi trùng khi mốc không đổi).
    raceBeacon(K, st);
    if (st.me.lap > st.laps) {
      K.hoso('Vụ đua Hồ Tây — về nhất trước Tùng Bốc Đầu',
        'West Lake race — finished ahead of Tung Boc Dau', 'streetrace');
      K.succeed([]);
      return;
    }
  }
  st.rank = raceRank(st);
  st.dLast = nextCpD(st, st.me);
  if (rivalDone) { K.fail(); return; }
}
function hudTayRace(st, def, en) {
  if (st.phase === 'count') {
    return {
      prog: en ? 'Get ready — West Lake race in ' + Math.max(0, Math.ceil(st.cd)) + 's'
        : 'Sẵn sàng — đua Hồ Tây sau ' + Math.max(0, Math.ceil(st.cd)) + 's',
      bar: 0,
    };
  }
  const total = st.cps.length * st.laps;
  const done = (st.me.lap - 1) * st.cps.length + st.me.cp;
  const rk = st.rank || 1;
  return {
    prog: en
      ? 'Rank ' + rk + '/' + (st.rivals.length + 1) + ' — lap ' + Math.min(st.me.lap, st.laps) + '/' + st.laps + ' — next mark ' + Math.round(st.dLast || 0) + ' m'
      : 'Hạng ' + rk + '/' + (st.rivals.length + 1) + ' — vòng ' + Math.min(st.me.lap, st.laps) + '/' + st.laps + ' — mốc kế tiếp ' + Math.round(st.dLast || 0) + ' m',
    bar: Math.max(0, Math.min(1, done / total)),
  };
}
function endTayRace(st, def, K) {
  RACE_MAP = null;
  st.rivals = [];
}

// ==================================================================
// 32. VÁN CƯỢC MŨ BẢO HIỂM — chọn cược (mũ/xe/tiền) rồi đua riêng Tùng.
// Thắng hay thua cược VẪN hoàn thành nhiệm vụ (Q2.md); thua là mất đúng thứ đã cược.
// Không lấy xe thật của người chơi:bet xe = Tùng "giữ hộ", thua thì chuộc 150k (clamp
// theo tiền đang có). Cờ lưu trong K.save.ch7 (lostHelmet/lostBike/lostMoney).
// Thua cược => đổi def.success/joke/captions sang bản thua TRƯỚC khi K.succeed: khung
// đọc def tại thời điểm succeed NHƯNG cleanupMission() (=> end()) chạy TRƯỚC khi đọc
// (story.js:967-1006) nên end() KHÔNG được trả def về bản gốc — init của lượt chơi kế
// mới trả (M32_ORIG chụp bản nguyên bản ở lần init đầu).
// ==================================================================
let M32_ORIG = null; // bản nguyên bản def.success/joke/captions của nhiệm vụ 32

function betLossText(st, def) {
  const P = def.params;
  if (st.bet === 1) { // xe — giữ hộ, chuộc
    return {
      success: [{ sp: '', vi: 'Thua ván cược. Cái xe bị Tùng "giữ hộ" tới sáng, sáng ra đòi ' + Math.round(P.bikeFee / 1000) + 'k tiền chuộc.' }],
      joke: 'Minh thua cái xe. Tùng đi xe mất, gửi lại tin nhắn: "' + Math.round(P.bikeFee / 1000) + 'k chuộc, trả ngay đấy."',
      captions: [
        CAP('Thua cược, mất xe. Tùng giữ hộ một đêm, chuộc ' + Math.round(P.bikeFee / 1000) + 'k.', '@tung_bocdau', 'xe đẹp, giữ hộ đúng giá'),
        CAP('Hôm nay đi taxi. Lý do: cái xe đang bị giữ làm tin.', '@anhPhong_CSKV', '📒'),
        CAP('Cược gì được nấy. Tôi cược cái xe, mất cái xe.', '@lan_shop', 'sao không cược cái mũ'),
      ],
    };
  }
  if (st.bet === 2) { // tiền
    return {
      success: [{ sp: '', vi: 'Thua ván cược. ' + Math.round(P.betMoney / 1000) + 'k tiền độ xe bay mất — Tùng đếm ngay bên Hồ Tây.' }],
      joke: 'Minh thua ' + Math.round(P.betMoney / 1000) + 'k. "Đua lại mai không?" — "Có, nhưng thôi không cược tiền nữa."',
      captions: [
        CAP('Thua ' + Math.round(P.betMoney / 1000) + 'k ngay Hồ Tây. Sòng bạc ngoài trời không hoàn tiền.', '@tung_bocdau', 'cảm ơn tài trợ'),
        CAP('Tiền độ xe bay mất. Xe vẫn Led 7 màu — đỡ được một phần.', '@dien_luc_HN', 'coi like'),
        CAP('Hôm nay đi bộ. Lý do: thể thao, và vì mất ' + Math.round(P.betMoney / 1000) + 'k.', '@anhPhong_CSKV', '📒'),
      ],
    };
  }
  // mũ — verbatim theo KICH_BAN_50 (mũ của Lan)
  return {
    success: [{ sp: '', vi: 'Thua ván cược. Cái mũ đi luôn — sòng bạc Hồ Tây không nói điêu.' }],
    joke: 'Minh thua cái mũ. Cái mũ là của Lan.',
    captions: [
      CAP('Mất mũ bảo hiểm. Không sao, mai mua mũ mới. (mũ của Lan)', '@lan_shop', 'MŨ CỦA EM ĐÂU 😡'),
      CAP('Thắng không kiêu, thua thì... mượn mũ.', '@tung_bocdau', 'mũ đẹp, cảm ơn'),
      CAP('Hôm nay đi không mũ. Lý do: thể thao.', '@anhPhong_CSKV', '👀'),
    ],
  };
}
function resolveBetLoss(st, def, K) {
  st.lost = true;
  const ch7 = (K.save.ch7 = K.save.ch7 || {});
  const ps = K.ctx.player && K.ctx.player.state;
  const money = ps && typeof ps.money === 'number' ? ps.money : 0;
  const P = def.params;
  if (st.bet === 1) {
    ch7.lostBike = true;
    const fee = Math.min(P.bikeFee, Math.max(0, money));
    if (fee > 0) K.addMoney(-fee);
    st.fee = fee;
  } else if (st.bet === 2) {
    ch7.lostMoney = true;
    const amt = Math.min(P.betMoney, Math.max(0, money));
    if (amt > 0) K.addMoney(-amt);
    st.paid = amt;
  } else {
    ch7.lostHelmet = true;
  }
  K.persist();
  // Đổi thoại kết + caption sang bản thua để khung đọc tại lúc succeed
  const L = betLossText(st, def);
  def.success = L.success;
  def.joke = L.joke;
  def.captions = L.captions;
}
function finishBet(won, st, def, K) {
  st.phase = 'done';
  st.rank = raceRank(st);
  st.dLast = nextCpD(st, st.me);
  if (!won) resolveBetLoss(st, def, K);
  if (won) {
    K.hoso('Ván cược Hồ Tây — thắng Tùng Bốc Đầu, giữ nguyên phần đã cược',
      'West Lake bet race — beat Tung Boc Dau, stake kept', 'streetrace');
  } else {
    K.hoso('Ván cược Hồ Tây — thua, mất đúng thứ đã cược',
      'West Lake bet race — lost, paid exactly the stake', 'streetrace');
  }
  K.succeed([]);
}
function initBet(st, def, spot, K) {
  if (!M32_ORIG) M32_ORIG = { s: def.success, j: def.joke, c: def.captions };
  def.success = M32_ORIG.s;
  def.joke = M32_ORIG.j;
  def.captions = M32_ORIG.c;
  st.mine = [];
  st.bet = -1;
  st.lost = false;
  st.phase = 'bet';
  K.talk([
    { sp: 'Tùng', vi: 'Minh! Đua mà không cược thì chán. Hôm nay tao chuẩn bị sẵn mức cược rồi.' },
    { sp: 'Tùng', vi: 'Mày chọn đi. Cái nào cũng được. Thắng thì mày lấy của tao. Thua thì... mất đúng cái mày đã cược.' },
    { sp: 'Minh', vi: 'Cược thì cược. Nhưng để coi xe tối nay của em ra sao.' },
  ], {
    choices: [
      { vi: 'Cược cái mũ bảo hiểm' },
      { vi: 'Cược cái xe — Tùng giữ hộ, thua chuộc 150k' },
      { vi: 'Cược 60k tiền độ xe' },
    ],
    onPick: (c, i) => {
      if (st.phase !== 'bet') return; // callback cũ, bỏ qua
      st.bet = i;
      st.phase = 'count';
      raceSetup(K, st, spot, {
        params: def.params,
        names: ['Tùng Bốc Đầu'],
        colors: [0x3d6a96],
      });
      RACE_MAP = { rivals: st.rivals.map((r) => ({ x: r.x, z: r.z, name: r.name })) };
      if (i === 1) K.toast('Tùng giữ hộ cái xe — thắng thì trả, thua thì chuộc 150k', 'Tung holds the bike — win it back, or pay 150k', '#ffd166');
    },
  });
}
function tickBet(h, st, def, K) {
  if (st.phase === 'bet' || st.phase === 'done') return; // chờ chọn cược / đã chốt
  if (K.ctx.state && K.ctx.state.paused) return;
  if (st.phase === 'count') {
    st.cd -= h;
    if (st.cd <= 0) { st.phase = 'race'; K.toast('Xuất phát!', 'GO!', '#8aff6a'); }
    return;
  }
  if (st.phase !== 'race') return;
  // Rời xe giữa chừng: chỉ nhắc — cuộc đua vẫn chạy, đứng yên là thua cược thật.
  rideNag(K, st, h, 'Đua cược — phải ngồi trên xe đã!', 'Bet race — get on the scooter!');
  const pKey = st.me.lap * 1000 + st.me.cp;
  let rivalDone = null;
  for (const r of st.rivals) {
    if (rivalStep(K, st, r, h, pKey) && !rivalDone) rivalDone = r;
  }
  syncRaceMap(st);
  if (ridingOf(K)) {
    st.me.x = K.px(); st.me.z = K.pz();
    if (hitCp(st.me, st.cps, st.cpR)) st.me.lap++;
    raceBeacon(K, st);
    if (st.me.lap > st.laps) { finishBet(true, st, def, K); return; }
  }
  st.rank = raceRank(st);
  st.dLast = nextCpD(st, st.me);
  if (rivalDone) { finishBet(false, st, def, K); return; }
}
function hudBet(st, def, en) {
  if (!st.cps) {
    return {
      prog: en ? 'Choose your stake with Tung...' : 'Chọn mức cược với Tùng...',
      bar: -1,
    };
  }
  return hudTayRace(st, def, en);
}

// ==================================================================
// 33. HỌC BỐC ĐẦU — giữ bánh trước qua 3 đoạn dài dần (120 → 180 → 260 m).
// Dùng ctx.wheelie của addon wheelie.js (phím / bật tắt; stats.crashes đếm cú úp).
// Addon có thể không load được (main.js catch) => fallback: tự làm thanh thăng bằng
// (st.bal trôi theo sin theo giờ + người chơi cân bằng bằng A/D — steerOf).
// Úp xe / rơi bánh trước => làm lại từ đầu đoạn đó; tiếp đất an toàn => giữ thành tích.
// ==================================================================
function wheelieOf(K) {
  const w = K.ctx && K.ctx.wheelie;
  if (!w || !w.stats || typeof w.stats.crashes !== 'number') return null;
  return w;
}
function balBars(bal) {
  const n = Math.min(5, Math.ceil(Math.abs(bal) * 5));
  const dir = bal > 0.15 ? '→' : bal < -0.15 ? '←' : '·';
  return '▮'.repeat(n) + '▯'.repeat(5 - n) + dir;
}
function initWheelie(st, def, spot, K) {
  st.mine = [];
  st.seg = 0;
  st.d = 0;
  st.bal = 0;
  st.t0 = 0;
  st.nagCd = 0;
  st.liftNow = false;
  const w = wheelieOf(K);
  st.hasW = !!w;
  // DOT2 bài 3: stats.crashes là số cộng dồn cả đời => ghi mốc gốc lúc init.
  st.lastCr = w ? w.stats.crashes : 0;
  if (!w) K.toast('Tập bốc đầu ở sân Ba Đình: giữ W ga, A/D cân bằng — rơi bánh trước là làm lại đoạn đó',
    'Wheelie practice at Ba Dinh square: hold W, balance with A/D — dropping the front resets the section', '#ffd166');
  else K.toast('Bấm phím / để bốc đầu — W ga lên, S hạ, A/D cân bằng. Quá 60 độ là úp!',
    'Press / to wheelie — W lifts, S lowers, A/D balances. Past 60 degrees you flip!', '#ffd166');
}
function wheelieSectionDone(st, def, K) {
  const P = def.params;
  if (st.d < P.need[st.seg]) return false;
  st.seg++;
  st.d = 0;
  if (st.seg >= P.need.length) {
    K.hoso('Học bốc đầu — cả 3 đoạn dài dần, không úp xe',
      'Learned to wheelie — three ever-longer sections, no flips', 'wheelie');
    K.succeed([]);
    return true;
  }
  K.toast('Xong đoạn ' + st.seg + '! Đoạn sau dài hơn: ' + P.need[st.seg] + ' m — bốc đầu tiếp!',
    'Section ' + st.seg + ' done! Next is longer: ' + P.need[st.seg] + ' m — keep wheelieing!', '#ffd166');
  return false;
}
function tickWheelie(h, st, def, K) {
  const P = def.params;
  const w = wheelieOf(K);
  // Úp xe (addon wheelie báo crashes tăng) => làm lại từ đầu đoạn hiện tại.
  if (w && w.stats.crashes > st.lastCr) {
    st.lastCr = w.stats.crashes;
    if (st.d > 0) {
      st.d = 0;
      K.toast('Úp xe rồi — làm lại từ đầu đoạn ' + (st.seg + 1) + '!',
        'Flipped it! Redo section ' + (st.seg + 1) + ' from scratch', '#ff4d6d');
    }
  }
  if (!ridingOf(K)) {
    rideNag(K, st, h, 'Nhiệm vụ bốc đầu — phải ngồi trên xe đã!', 'Wheelie mission — get on the scooter first!');
    return;
  }
  if (st.hasW && w) {
    st.liftNow = !!(w.active && w.lifted);
    if (st.liftNow) {
      st.d += Math.abs(K.speed()) * h;
    } else {
      st.liftNow = false;
      st.nagCd -= h;
      if (st.nagCd <= 0) {
        st.nagCd = P.nagCd;
        K.toast('Nhấn phím / để bốc đầu — W ga lên, S hạ, A/D cân bằng',
          'Press / to wheelie — W lifts, S lowers, A/D balances', '#7fd8ff');
      }
    }
  } else {
    // Fallback không có addon wheelie: thanh thăng bằng tự làm.
    // Trôi tính từ st.t0 (đặt lại mỗi lần rơi). biên độ nguyên hàm = 0.30/1.7 + 0.18/0.9
    // = 0.376 => |bal| <= 2 x 0.376 = 0.752 < 1 với steer=0: không bao giờ tự rơi —
    // đường thắng tất yếu; giữ steer sai (1.8 >> 0.48) là rơi ngay — có luật thua thật.
    st.liftNow = false;
    const bt = st.t - (st.t0 || 0);
    const drift = Math.sin(bt * 1.7) * 0.30 + Math.sin(bt * 0.9 + 1.3) * 0.18;
    st.bal += (drift - steerOf(K) * 1.8) * h;
    if (Math.abs(st.bal) > 1) {
      st.bal = 0;
      st.t0 = st.t;
      if (st.d > 0) {
        st.d = 0;
        K.toast('Rơi bánh trước — làm lại từ đầu đoạn ' + (st.seg + 1) + '!',
          'Dropped the front! Redo section ' + (st.seg + 1) + ' from scratch', '#ff4d6d');
      }
    } else if (Math.abs(K.speed()) > 3) {
      st.d += Math.abs(K.speed()) * h;
    }
  }
  wheelieSectionDone(st, def, K);
}
function hudWheelie(st, def, en) {
  const P = def.params;
  const need = P.need[Math.min(st.seg, P.need.length - 1)];
  const d = Math.floor(st.d);
  const where = (st.seg + 1) + '/' + P.need.length;
  let prog;
  if (st.hasW && st.liftNow) {
    prog = en ? 'Section ' + where + ' — ' + d + '/' + need + ' m — WHEELIE UP, hold it!'
      : 'Đoạn ' + where + ' — ' + d + '/' + need + ' m — đang bốc đầu, giữ tiếp!';
  } else if (!st.hasW) {
    prog = en ? 'Section ' + where + ' — ' + d + '/' + need + ' m · balance: ' + balBars(st.bal)
      : 'Đoạn ' + where + ' — ' + d + '/' + need + ' m · thăng bằng: ' + balBars(st.bal);
  } else {
    prog = en ? 'Section ' + where + ' — ' + d + '/' + need + ' m (press / to wheelie)'
      : 'Đoạn ' + where + ' — ' + d + '/' + need + ' m (nhấn / để bốc đầu)';
  }
  return { prog, bar: Math.min(1, Math.max(0, st.d / need)) };
}
function endWheelie(st, def, K) {
  st.seg = 0; st.d = 0; st.bal = 0; st.liftNow = false;
}

// ==================================================================
// 34. ĐỘ XE TRƯỚC GIẢI — chia 500k tiền độ ở tiệm giữa tốc độ / bám đường /
// LED rồi chạy thử một vòng theo mốc vàng. "Độ" là chọn thoại lúc init
// (phase 'choose' => 'ride'), tiệm ứng trước nên KHÔNG đụng tiền thật của
// người chơi (không gọi K.addMoney). Chạy thử dùng lại lõi mốc (hitCp/
// raceBeacon) nhưng không đối thủ, không đếm ngược — qua hết mốc là xong,
// không có nhánh thua (theo KỊCH BẢN: nhiệm vụ hài, nhẹ).
// Đèn LED là đạo cụ GẮN VÀO XE (veh.group): build 3 = 7 bóng nhiều màu,
// build 1/2 = 3 bóng đơn sắc. Chọn build => đổi def.joke/captions sang bản
// theo build (chiến thuật M32_ORIG: chụp + trả ở init kế; end() KHÔNG trả
// def vì khung đọc def sau cleanupMission).
// ==================================================================
let M34_ORIG = null; // bản nguyên bản def.joke/captions của nhiệm vụ 34

// LED7 — mảng màu viết thẳng: không phụ thuộc KIT.neon (KIT thật chỉ có 5
// màu và fake KIT trong smoke test không có neon).
const LED7 = [0xff4d6d, 0xff8a3d, 0xffd166, 0x8aff6a, 0x38e1ff, 0x3ad5d0, 0xc77dff];

// Gỡ + dispose đạo cụ geometry MỚI (LED gắn trên xe — không nằm trong
// st.mine/addProp nên end() phải tự gỡ khỏi xe và dispose).
function unpropFresh(obj) {
  if (!obj) return;
  if (obj.parent) obj.parent.remove(obj);
  obj.traverse((o) => {
    if (o.geometry && typeof o.geometry.dispose === 'function') o.geometry.dispose();
    if (o.material && typeof o.material.dispose === 'function') o.material.dispose();
  });
}
// Bộ đèn LED: n bóng Box nhỏ xếp dọc theo xe, MeshBasicMaterial => tự sáng.
function ledRig(K, colors) {
  const T = K.THREE;
  const g = new T.Group();
  const n = colors.length;
  for (let i = 0; i < n; i++) {
    const m = new T.Mesh(new T.BoxGeometry(0.12, 0.06, 0.3), new T.MeshBasicMaterial({ color: colors[i] }));
    m.position.set(0, 0.24 + (i % 2) * 0.06, (i - (n - 1) / 2) * 0.34);
    g.add(m);
  }
  g.userData.ledRig = true;
  return g;
}
// Gắn LED vào xe hiện tại — gọi mỗi tick: xe chưa có thì thử lại sau, đổi
// xe thì gắn lại (three tự gỡ khỏi parent cũ). Chỉ toast một lần đầu.
function ledTryAttach(K, st) {
  if (!st.led) return;
  const v = vehOf(K);
  if (!v || !v.group) return;
  if (st.ledV === v.group && st.led.parent === v.group) return;
  v.group.add(st.led);
  st.ledV = v.group;
  if (!st.ledDone) {
    st.ledDone = true;
    const b = TUNE_BUILDS[st.build] || TUNE_BUILDS[2];
    K.toast(b.ledVi, b.ledEn, '#8aff6a');
  }
}
// Đạo cụ tiệm độ xe: bàn máy + hộp đồ nghề + 2 xe để chờ (geometry mới =>
// K.addProp an toàn, khung dispose khi kết thúc nhiệm vụ).
function makeGarageProps(K, spot) {
  const T = K.THREE;
  const colors = (K.KIT && K.KIT.scooter && K.KIT.scooter.length) ? K.KIT.scooter : [0x3a7bd5, 0xd53a3a];
  const bench = new T.Group();
  const top = new T.Mesh(new T.BoxGeometry(2.4, 0.12, 1.0), new T.MeshLambertMaterial({ color: 0x8a6a4a }));
  top.position.y = 0.86;
  const legM = new T.MeshLambertMaterial({ color: 0x4a4f5a });
  const l1 = new T.Mesh(new T.BoxGeometry(0.12, 0.8, 0.12), legM);
  l1.position.set(-1.05, 0.4, 0);
  const l2 = new T.Mesh(new T.BoxGeometry(0.12, 0.8, 0.12), new T.MeshLambertMaterial({ color: 0x4a4f5a }));
  l2.position.set(1.05, 0.4, 0);
  const toolbox = new T.Mesh(new T.BoxGeometry(0.5, 0.28, 0.3), new T.MeshLambertMaterial({ color: 0xc94a3e }));
  toolbox.position.set(0.7, 1.06, 0.1);
  bench.add(top, l1, l2, toolbox);
  K.addProp(bench, (spot.x || 0) + 3.2, (spot.z || 0) + 2.2);
  for (let i = 0; i < 2; i++) {
    const p = K.makeParkedScooter(colors[(i + 3) % colors.length]);
    K.addProp(p, (spot.x || 0) - 2.4 - i * 2.6, (spot.z || 0) + 1.4 + i * 1.1);
  }
}
// Lộ trình chạy thử: lấy vòng Hồ Tây rồi lấy mỗi stride mốc => ~cpsTarget
// mốc (24 node => stride 2 => 12 mốc trải hết một vòng ring).
function tuneSetup(K, st, spot, def) {
  const P = def.params;
  const full = lakeCircuit(K, spot);
  const stride = Math.max(1, Math.floor(full.length / Math.max(4, P.cpsTarget || 12)));
  st.cps = full.filter((p, i) => i % stride === 0);
  if (st.cps.length < 4) st.cps = full; // đường thật ít mốc => dùng hết
  st.laps = 1;
  st.cpR = P.cpR;
  st.me = { x: K.px(), z: K.pz(), cp: 0, lap: 1 };
  st.nagCd = 0;
  st.beacCp = -1;
  raceBeacon(K, st);
}
function applyTuneBuild(def, i) {
  const b = TUNE_BUILDS[i] || TUNE_BUILDS[2];
  def.joke = b.joke;
  def.captions = b.captions;
}
function initTune(st, def, spot, K) {
  if (!M34_ORIG) M34_ORIG = { j: def.joke, c: def.captions };
  def.joke = M34_ORIG.j;
  def.captions = M34_ORIG.c;
  st.mine = [];
  st.build = -1;
  st.phase = 'choose';
  st.led = null; st.ledV = null; st.ledDone = false;
  makeGarageProps(K, spot);
  K.talk([
    { sp: 'Thợ Cường', vi: 'Minh đấy hả? Tùng gọi điện bảo mày độ xe trước giải. Ngồi xuống, anh tính bài này.' },
    { sp: 'Thợ Cường', vi: 'Tiệm anh ứng trước 500k, khỏi cần bàn tiền. Mày muốn chia thế nào: tốc độ, bám đường, hay đèn LED?' },
    { sp: 'Minh', vi: 'Cho em chia sao cho xe chạy ngon mà tối còn nổi bật nữa anh. Giải đêm đông tay đua lắm.' },
  ], {
    choices: TUNE_BUILDS.map((b) => ({ vi: b.choice })),
    onPick: (c, i) => {
      if (st.phase !== 'choose') return; // callback cũ, bỏ qua
      st.build = i;
      st.phase = 'ride';
      applyTuneBuild(def, i);
      st.led = ledRig(K, TUNE_BUILDS[i].led);
      tuneSetup(K, st, spot, def);
      ledTryAttach(K, st);
      K.toast(TUNE_BUILDS[i].pickVi, TUNE_BUILDS[i].pickEn, '#ffd166');
    },
  });
}
function tickTune(h, st, def, K) {
  if (st.phase !== 'ride') return; // chờ chọn cách chia tiền
  if (K.ctx.state && K.ctx.state.paused) return;
  ledTryAttach(K, st);
  if (!ridingOf(K)) {
    rideNag(K, st, h, 'Chạy thử xe độ — phải ngồi trên xe đã!', 'Test ride the tuned bike — get on the scooter first!');
    return;
  }
  st.me.x = K.px(); st.me.z = K.pz();
  if (hitCp(st.me, st.cps, st.cpR)) st.me.lap++;
  raceBeacon(K, st);
  if (st.me.lap > st.laps) {
    K.succeed([TUNE_BUILDS[st.build].pre]);
    return;
  }
  st.dLast = nextCpD(st, st.me);
}
function hudTune(st, def, en) {
  if (st.phase !== 'ride' || !st.cps || !st.me) {
    return {
      prog: en ? 'Split the tuning money with Tho Cuong...' : 'Chọn cách chia tiền độ xe với thợ Cường...',
      bar: -1,
    };
  }
  const total = st.cps.length;
  const done = Math.min(total, (st.me.lap - 1) * total + st.me.cp);
  const b = TUNE_BUILDS[st.build] || TUNE_BUILDS[2];
  return {
    prog: en
      ? 'Test ride (' + b.labelEn + ') — mark ' + done + '/' + total + ' — next mark ' + Math.round(st.dLast || 0) + ' m'
      : 'Chạy thử xe độ (' + b.label + ') — mốc ' + done + '/' + total + ' — mốc kế tiếp ' + Math.round(st.dLast || 0) + ' m',
    bar: Math.max(0, Math.min(1, done / total)),
  };
}
function endTune(st, def, K) {
  unpropFresh(st.led); // LED gắn trên xe thật => phải tự gỡ + dispose
  st.led = null; st.ledV = null; st.ledDone = false;
  st.build = -1;
  st.phase = 'idle';
}

// ==================================================================
// 35. TRỐN ANH PHONG 📒 — đi từ Hồ Tây về Phố Cổ ban đêm, tránh tầm nhìn
// xe tuần. Mẫu ẩn nấp theo story_ch4.js m20: cone nhìn hình NAN gắn trên xe
// tuần, tường ngõ che tầm nhìn (segBlocked), đèn pha tắt được (hồi nhiệt),
// bị nhìn thẳng là hội thoại chọn câu — 3 lần ghi sổ là thua.
// ==================================================================
function segBlk(ax, az, bx, bz, circles) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz || 1e-6;
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    let t = ((c.x - ax) * dx + (c.z - az) * dz) / L2;
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    const qx = ax + dx * t - c.x, qz = az + dz * t - c.z;
    if (qx * qx + qz * qz < c.r * c.r) return true;
  }
  return false;
}
function alleyProp(K) {
  // Góc tường ngõ — vật che tầm nhìn (không chặn bước, giống sạp chợ bên ch4).
  const T = K.THREE;
  const g = new T.Group();
  const c1 = K.KIT && K.KIT.denim ? K.KIT.denim : 0x3a4a6a;
  const w1 = new T.Mesh(new T.BoxGeometry(4.2, 1.5, 0.4), new T.MeshLambertMaterial({ color: 0x4a4f5a }));
  w1.position.set(0, 0.75, 0);
  const w2 = new T.Mesh(new T.BoxGeometry(0.4, 1.5, 3.2), new T.MeshLambertMaterial({ color: c1 }));
  w2.position.set(2.1, 0.75, 1.4);
  g.add(w1, w2);
  g.userData.alley = true;
  return g;
}
function initEscape(st, def, spot, K) {
  const P = def.params;
  st.miss = 0; st.talking = false;
  st.spd = 0; st.lpx = null; st.lpz = null;
  st.spotCool = P.spotCool; st.lightsT = 0; st.lightsCd = 0; st.nagCd = 0;
  st.ax = spot.x; st.az = spot.z;
  const g0 = K.resolveSpot(def.goalSpot);
  const gp = K.dryPoint(g0.x, g0.z);
  st.goal = { x: gp.x, z: gp.z };
  st.d0 = Math.max(1, dpt({ x: st.ax, z: st.az }, st.goal));
  st.dGoal = st.d0;
  // Hành lang start -> goal: đơn vị theo hành lang (ux,uz) + pháp tuyến (nx,nz).
  // Mọi thứ đặt dọc đường (trạm tuần, tường ngõ) đều suy ra từ đây, không hard-code.
  const dx = st.goal.x - st.ax, dz = st.goal.z - st.az;
  const L = Math.hypot(dx, dz) || 1e-6;
  st.ux = dx / L; st.uz = dz / L;
  st.nx = -st.uz; st.nz = st.ux;
  // Tường ngõ che tầm nhìn ("luồn ngõ") — xen kẽ hai bên hành lang.
  st.blocks = [];
  const nb = P.nBlocks;
  for (let i = 1; i <= nb; i++) {
    const s = i / (nb + 1);
    const side = (i % 2) ? 1 : -1;
    const p = K.dryPoint(st.ax + dx * s + st.nx * side * P.latB, st.az + dz * s + st.nz * side * P.latB);
    K.addProp(alleyProp(K), p.x, p.z);
    st.blocks.push({ x: p.x, z: p.z, r: P.blockR });
  }
  // Xe tuần của anh Phong — mỗi xe chạy qua lại quanh trạm của nó, cone nhìn NAN.
  st.pats = [];
  const np = P.nPatrols;
  for (let i = 0; i < np; i++) {
    const s = (i + 1) / (np + 1);
    const side = (i % 2) ? P.latP : -P.latP;
    const base = K.dryPoint(st.ax + dx * s + st.nx * side, st.az + dz * s + st.nz * side);
    const car = K.makePoliceCar ? K.makePoliceCar() : K.makeNpc(K.KIT.police, false);
    const coneGeo = new K.THREE.CircleGeometry(1, 18, -Math.PI / 2 - P.visionHalf, P.visionHalf * 2);
    const coneMat = new K.THREE.MeshBasicMaterial({
      color: K.KIT.uiRed, transparent: true, opacity: 0.14, depthWrite: false, side: K.THREE.DoubleSide,
    });
    const cone = new K.THREE.Mesh(coneGeo, coneMat);
    cone.rotation.x = -Math.PI / 2;
    cone.scale.set(P.visionR, P.visionR, 1);
    cone.position.y = 0.07;
    car.add(cone);
    K.addProp(car, base.x, base.z);
    st.pats.push({ g: car, bx: base.x, bz: base.z, s: 0, dir: (i % 2) ? -1 : 1, x: base.x, z: base.z, h: 0 });
  }
  K.setBeacon([{ x: st.goal.x, z: st.goal.z, color: K.KIT.uiGreen, h: 18 }]);
  K.toast('Đường về Phố Cổ tối nay có xe tuần của anh Phong. Tắt đèn, luồn ngõ — về im lặng nhé.',
    'Anh Phong is patrolling the road home tonight. Lights off, slip through the alleys — go quietly.', '#ffd166');
}
function escapeEncounter(K, st, def) {
  st.talking = true;
  const ready = st.lightsCd <= 0;
  K.talk([
    { sp: 'Anh Phong', vi: 'Dừng xe! Đêm nay đua xong còn không về, định ngủ luôn ngoài đường à?' },
  ], {
    choices: [
      { vi: ready ? 'Tắt đèn pha, đi men theo bóng tối' : '(Đèn chưa hết hồi — không tắt thêm được lúc này)' },
      { vi: 'Cười tươi: "Em đi tập thể dục ạ, anh Phong!"' },
      { vi: 'Đạp hết ga, lẹm vào con ngõ gần nhất' },
    ],
    onPick: (c, i) => { st.talking = false; escapeExcuse(K, st, def, i); },
  });
}
function escapeExcuse(K, st, def, i) {
  const P = def.params;
  if (i === 0 && st.lightsCd <= 0) {
    st.lightsT = P.lightsT;
    st.lightsCd = P.lightsCd;
    st.spotCool = Math.max(st.spotCool, P.spotCool);
    K.toast('Minh tắt đèn pha, xe trượt vào bóng tối — trạm tuần lướt qua, không thấy gì.',
      'Minh kills the headlight and glides into the dark — the patrol rolls past, sees nothing.', '#8aff6a');
    return;
  }
  let bad;
  if (i === 2) {
    const px = K.px(), pz = K.pz();
    let near = false;
    for (const b of st.blocks) {
      if (dpt({ x: px, z: pz }, b) < b.r + P.alleyR) { near = true; break; }
    }
    if (near) {
      st.spotCool = P.spotCool;
      K.toast('Minh lẹm vào ngõ — bức tường che kín, trạm tuần đi thẳng qua.',
        'Minh dives into an alley — the wall hides him completely, the patrol rolls on.', '#8aff6a');
      return;
    }
    bad = { sp: 'Anh Phong', vi: '"Ngõ nào? Con này toàn tường với cửa hàng đóng cửa." — vệt đèn vẫn còn trên đường. Anh ghi sổ.' };
  } else if (i === 1) {
    bad = { sp: 'Anh Phong', vi: '"Tập thể dục? Đi bộ gì mà ngồi trên xe LED?" — Anh ghi sổ.' };
  } else {
    bad = { sp: 'Anh Phong', vi: '"Đèn chưa tắt được thì lảng sang chuyện khác?" — Anh ghi sổ.' };
  }
  st.miss++;
  K.talk([bad], {
    after: () => {
      if (st.miss >= P.maxMiss) { K.fail(); return; }
      st.spotCool = P.spotCool;
      K.toast('Bị anh Phong bắt quả tang! (' + st.miss + '/' + P.maxMiss + ')',
        'Caught by anh Phong! (' + st.miss + '/' + P.maxMiss + ')', '#ff4d6d');
    },
  });
}
function tickEscape(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  st.spotCool -= h; st.lightsT -= h; st.lightsCd -= h;
  const px = K.px(), pz = K.pz();
  // Tốc độ xe làm mượt: rú ga quá P.spotSpd thì trạm tuần để ý từ xa hơn —
  // chạy rùa gre thì cone NAN hẹp vẫn lẩn được, còn xe bốc thì bị nhìn cả góc rộng lẫn tầm gần.
  const spNow = Math.hypot(px - (st.lpx == null ? px : st.lpx), pz - (st.lpz == null ? pz : st.lpz)) / Math.max(h, 1e-6);
  st.spd = st.spd == null ? spNow : st.spd * 0.85 + spNow * 0.15;
  st.lpx = px; st.lpz = pz;
  const hot = st.spd > P.spotSpd;
  // Xe tuần chạy qua lại quanh trạm (theo hành lang start -> goal).
  for (const p of st.pats) {
    p.s += p.dir * P.patrolSpd * h;
    if (p.s > P.span) { p.s = P.span; p.dir = -1; }
    if (p.s < -P.span) { p.s = -P.span; p.dir = 1; }
    p.x = p.bx + st.ux * p.s;
    p.z = p.bz + st.uz * p.s;
    p.h = Math.atan2(st.ux * p.dir, st.uz * p.dir);
    p.g.position.x = p.x; p.g.position.z = p.z;
    p.g.rotation.y = p.h;
  }
  // Bị xe tuần nhìn thấy? (cone NAN + tường ngõ che + đèn tắt thì lẩn được)
  if (st.spotCool <= 0 && st.lightsT <= 0 && !st.talking) {
    const vR = hot ? P.visionR + P.spotR : P.visionR;
    const vH = hot ? P.visionHalf + P.spotHalf : P.visionHalf;
    for (const p of st.pats) {
      const dx = px - p.x, dz = pz - p.z;
      const d = Math.hypot(dx, dz);
      // Xe rú ga, trạm tuần sát bên: bị thấy từ mọi hướng (quá gần để lẩn).
      if (hot && d < P.spotRing) { escapeEncounter(K, st, def); return; }
      if (d >= vR) continue;
      const dot = (dx * Math.sin(p.h) + dz * Math.cos(p.h)) / (d || 1e-6);
      if (Math.acos(K.clamp(dot, -1, 1)) >= vH) continue;
      let hidden = false;
      for (const b of st.blocks) {
        if (segBlk(p.x, p.z, px, pz, [b])) { hidden = true; break; }
      }
      if (!hidden) { escapeEncounter(K, st, def); return; }
    }
  }
  // Đài radio: xe rú ga quá nhanh thì trạm tuần đọc biển số là chặn đầu —
  // đường bộ quanh co lệch khỏi hành lang thẳng, cone nhìn không với tới hết.
  if (hot) {
    st.radarT = (st.radarT == null ? P.radarFirst : st.radarT) - h;
    if (st.radarT <= 0 && st.spotCool <= 0 && st.lightsT <= 0 && !st.talking) {
      st.radarT = P.radarT;
      escapeEncounter(K, st, def);
      return;
    }
  }
  // Tới Phố Cổ là xong. Đi bộ giữa đường thì nhắc (nhiệm vụ là phi xe về).
  st.dGoal = dpt({ x: px, z: pz }, st.goal);
  if (st.dGoal > P.nagD && !ridingOf(K)) {
    rideNag(K, st, h, 'Phi xe từ Hồ Tây về Phố Cổ — đi bộ thì tới sáng mất.',
      'Race the scooter home to the Old Quarter — on foot you\'d arrive at dawn.');
  }
  if (st.dGoal < P.goalR) { K.succeed(); return; }
}
function hudEscape(st, def, en) {
  const P = def.params;
  const d = Math.round(st.dGoal || 0);
  const prog = Math.max(0, Math.min(1, 1 - (st.dGoal || st.d0 || 0) / (st.d0 || 1)));
  const lt = st.lightsT > 0 ? (en ? ' — LIGHTS OFF' : ' — ĐANG TẮT đèn') : '';
  return {
    prog: en
      ? 'Sneak home to the Old Quarter — ' + d + ' m left, busted ' + st.miss + '/' + P.maxMiss + lt
      : 'Lẩn về Phố Cổ — còn ' + d + ' m, bị bắt ' + st.miss + '/' + P.maxMiss + lt,
    bar: prog,
  };
}
function endEscape(st, def, K) {
  st.pats = []; st.blocks = []; st.talking = false; // tường + xe tuần qua addProp — khung tự dọn
}

// ------------------------------------------------------------------ SPOTS
export const SPOTS = {
  // Hồ Tây — bờ đông, điểm hẹn của mấy tay đua (frame snap về node đường gần nhất).
  hoytay: (city, LAYOUT) => {
    const p = city && city.pois && city.pois.tayLake;
    const t = p || (LAYOUT && LAYOUT.tayLake) || { x: -560, z: -620, rx: 400, rz: 330 };
    const a = 0.38;
    return { x: t.x + Math.cos(a) * (t.rx + 15), z: t.z + Math.sin(a) * (t.rz + 15), name: 'Hồ Tây' };
  },
  // Sân Ba Đình — mặt bằng rộng, ít xe, hợp tập bốc đầu (frame snap về node đường gần nhất).
  bodin: (city, LAYOUT) => {
    const lay = (LAYOUT && LAYOUT.baDinh) || { x: -620, z: 120, sq: 260 };
    const p = city && city.pois && city.pois.baDinh;
    const t = p && typeof p.x === 'number' ? p : lay;
    const sq = lay.sq || 260;
    return { x: t.x + sq * 0.3, z: t.z + sq * 0.3, name: 'Ba Đình' };
  },
  // Tiệm độ xe Hồ Tây — bờ đông bắc, bám đường ring quanh hồ (frame snap về
  // node đường gần nhất). Không có pois riêng cho tiệm => suy ra từ tayLake.
  garage: (city, LAYOUT) => {
    const p = city && city.pois && city.pois.tayLake;
    const t = p || (LAYOUT && LAYOUT.tayLake) || { x: -560, z: -620, rx: 400, rz: 330 };
    const a = 0.15;
    return { x: t.x + Math.cos(a) * (t.rx + 15), z: t.z + Math.sin(a) * (t.rz + 15), name: 'Tiệm độ xe Hồ Tây' };
  },
  // Phố Cổ — điểm cuối của đường trốn về. Không có pois riêng => ưu tiên
  // pois.oqCenter, không có thì lấy tâm khu phố cổ trong LAYOUT.oq (frame snap).
  phoco: (city, LAYOUT) => {
    const p = city && city.pois && city.pois.oqCenter;
    let t = p && typeof p.x === 'number' ? p : null;
    const lay = LAYOUT && LAYOUT.oq;
    if (!t && lay && typeof lay.x0 === 'number') {
      t = { x: (lay.x0 + lay.x1) / 2, z: (lay.z0 + lay.z1) / 2 };
    }
    if (!t) t = { x: 0, z: 0 };
    return { x: t.x, z: t.z, name: 'Phố Cổ' };
  },
};

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch7_tayrace: { init: initTayRace, tick: tickTayRace, hud: hudTayRace, key: () => false, end: endTayRace },
  ch7_bet: { init: initBet, tick: tickBet, hud: hudBet, key: () => false, end: endTayRace },
  ch7_wheelie: { init: initWheelie, tick: tickWheelie, hud: hudWheelie, key: () => false, end: endWheelie },
  ch7_tune: { init: initTune, tick: tickTune, hud: hudTune, key: () => false, end: endTune },
  ch7_escape: { init: initEscape, tick: tickEscape, hud: hudEscape, key: () => false, end: endEscape },
};

// ------------------------------------------------------------------ CHAPTER
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

// Ba cách chia 500k tiền độ xe (nhiệm vụ 34) — tiệm ứng trước nên chỉ là
// chọn thoại + đạo cụ LED; joke/captions build 3 (LED 7 màu) verbatim theo
// KỊCH BẢN, build 1/2 là biến thể song hành.
const TUNE_BUILDS = [
  {
    label: 'bản tốc độ', labelEn: 'speed build',
    choice: 'Tốc độ là trên hết — 350k tốc độ, 100k bám đường, 50k LED',
    led: [LED7[0], LED7[0], LED7[0]],
    ledVi: 'Đèn LED đã gắn lên xe — 3 bóng đỏ, đúng 10% ngân sách',
    ledEn: 'LED rig mounted — three red lights, exactly the 10% budget',
    pickVi: 'Chốt: tốc độ là trên hết. Thợ Cường đấu lại pô ngay.',
    pickEn: 'Locked in: speed first. Tho Cuong refits the exhaust right away.',
    pre: { sp: 'Thợ Cường', vi: 'Xe bốc hẳn. Cường đấm ngực: "tiền tốc độ không bao giờ lãng phí."' },
    joke: 'Dồn hết vào tốc độ. Xe nhanh hơn thật, nhưng anh Phong vẫn thấy từ cách 2 cây số — nhờ tiếng pô.',
    captions: [
      CAP('Độ tốc độ xong, xe như muốn bay 🏁', '@hoi_hotay', 'chưa bay, nhưng pô thì kêu'),
      CAP('Nhanh hơn 5%. Tự tin hơn 50%. Như tôi.', '@lan_shop', '🤡'),
      CAP('Pô mới độ — cả bờ đông Hồ Tây nghe thấy từ đây 📢', '@tung_bocdau', 'pô to thế thì khỏi cần cảnh sát'),
    ],
  },
  {
    label: 'bản bám đường', labelEn: 'grip build',
    choice: 'An toàn là chính — 100k tốc độ, 350k bám đường, 50k LED',
    led: [LED7[4], LED7[4], LED7[4]],
    ledVi: 'Đèn LED đã gắn lên xe — 3 bóng xanh, đỡ được một phần ngân sách',
    ledEn: 'LED rig mounted — three blue lights, saving part of the budget',
    pickVi: 'Chốt: an toàn là chính. Thợ Cường thay bộ lốp trước ngay.',
    pickEn: 'Locked in: safety first. Tho Cuong fits a fresh front tire.',
    pre: { sp: 'Thợ Cường', vi: 'Xe bám mặt đường như bị dán. Cường gật gù: "đi đêm dài là đúng bài này."' },
    joke: 'Dồn hết vào bám đường. Xe vào cua không trượt, nhưng anh Phong vẫn thấy từ cách 2 cây số — vì Minh cứ ôm cua hoài trước mặt anh.',
    captions: [
      CAP('Độ bám đường xong, ôm cua không trượt một cái 🌀', '@hoi_hotay', 'chạy chậm thôi anh Minh ơi'),
      CAP('Bám đường thì tốt, nhưng tốc độ thì không. Như tôi.', '@lan_shop', '🤡'),
      CAP('Đường Hồ Tây đêm nay là của tôi 🌀', '@beo_tahien', 'đùa nhau à'),
    ],
  },
  {
    label: 'bản LED 7 màu', labelEn: 'LED build',
    choice: 'LED 7 màu trước đã — 50k tốc độ, 50k bám đường, 400k LED',
    led: LED7,
    ledVi: 'Bảy bóng LED nhiều màu gắn kín xe — đi đêm không cần đèn đường!',
    ledEn: 'Seven-color LED rig mounted — night rides need no streetlights!',
    pickVi: 'Chốt: LED 7 màu trước đã. Thợ Cường gắn đèn kín xe.',
    pickEn: 'Locked in: rainbow LEDs first. Tho Cuong wraps the whole bike in lights.',
    pre: { sp: 'Thợ Cường', vi: 'Bảy bóng LED gắn kín gầm xe. Cường nhìn một lúc rồi nói: "tiền LED không bao giờ lãng phí."' },
    joke: 'dồn hết vào LED 7 màu. Xe không nhanh hơn, nhưng anh Phong thấy từ cách 2 cây số.',
    captions: [
      CAP('Xe mới độ, sáng nhất Hà Nội 🌈', '@anhPhong_CSKV', 'anh thấy rồi 👀'),
      CAP('Không nhanh hơn, nhưng đẹp hơn. Như tôi.', '@lan_shop', '🤡'),
      CAP('Wave 7 màu. Đi đêm không cần đèn đường.', '@dien_luc_HN', 'cảm ơn anh'),
    ],
  },
];

export const CHAPTER = {
  id: 7,
  title: 'Chương 7 — Tốc độ Hồ Tây',
  quote: 'Tuyệt đối điện ảnh! — Tùng Bốc Đầu',
  missions: [
    {
      id: 'ch7m31', num: 31, title: 'Gặp Tùng ở Hồ Tây 📒', type: 'ch7_tayrace', reward: 80000,
      giver: {
        name: 'Tùng Bốc Đầu', short: 'Tùng',
        where: { vi: 'Hồ Tây, bờ đông — điểm hẹn của tay đua', en: 'West Lake, east shore — the racers spot' },
        spot: 'hoytay',
        objVi: 'Tìm Tùng Bốc Đầu — Hồ Tây (Q để nói chuyện)',
        objEn: 'Find Tung Boc Dau — West Lake (Q to talk)',
      },
      intro: [
        { sp: 'Tùng', vi: 'Minh! Đêm nay Hồ Tây mát lắm. Tao đứng đây từ chiều đấy.' },
        { sp: 'Tùng', vi: 'Một vòng, tao với mày, thêm hai tay đua nữa. Ai về nhất Hồ Tây đêm nay?' },
        { sp: 'Minh', vi: 'Đua thì đua. Nhưng nói trước: xe hôm nay của em đặc biệt khỏe.' },
      ],
      objective: {
        vi: 'Đua một vòng Hồ Tây với Tùng Bốc Đầu và 2 tay đua. Đi đúng thứ tự các mốc vàng — qua mốc nào cột sáng nhảy tới mốc kế tiếp. Về nhất trước cả ba là thắng; để bất kỳ ai về trước là thua. Phải đang ngồi trên xe thì tiến độ mới tính.',
        en: 'Race one lap of West Lake against Tung Boc Dau and 2 rivals. Pass the gold beacons in order — each one lights the next. Finish ahead of all three = win; if any rival finishes first = lose. Progress only counts while riding.',
      },
      params: { laps: 1, cpR: 14, baseSpd: 13, skills: [1.0, 0.96, 0.92], cd: 3.2 },
      success: [{ sp: '', vi: 'Cán về nhất vòng Hồ Tây. Gió đêm Hồ Tây chưa bao giờ mát thế này.' }],
      fail: [{ sp: '', vi: 'Có tay đua về trước. "Hồ Tây là của anh," — Tùng kéo áo lên trời. Thử lại — giữ ga đều, đừng để đối thủ vượt!' }],
      joke: 'Minh thắng. Tùng đòi đua lại. Lại thắng. "Mày ăn gì sáng nay?" — "Nửa ổ bánh mì."',
      captions: [
        CAP('Hôm nay gáy Tùng Bốc Đầu 2 lần 🐓', '@hoi_hotay', 'lần đầu thấy Tùng bị gáy'),
        CAP('Bí quyết thắng đua: nửa ổ bánh mì.', '@tung_bocdau', 'mai tao ăn cả ổ'),
        CAP('Hồ Tây đêm nay đẹp lắm. Nhất là lúc tôi về nhất.', '@anhPhong_CSKV', 'đua đêm 📒'),
      ],
    },
    {
      id: 'ch7m32', num: 32, title: 'Ván cược mũ bảo hiểm', type: 'ch7_bet', reward: 100000,
      giver: {
        name: 'Tùng Bốc Đầu', short: 'Tùng',
        where: { vi: 'Hồ Tây, bờ đông — sòng cược của mấy tay đua', en: 'West Lake, east shore — the racers betting spot' },
        spot: 'hoytay',
        objVi: 'Tìm Tùng Bốc Đầu — Hồ Tây (Q để nói chuyện)',
        objEn: 'Find Tung Boc Dau — West Lake (Q to talk)',
      },
      intro: [
        { sp: 'Tùng', vi: 'Minh! Đêm nay đua không cược thì chán. Tao ngồi chờ mày cả tiếng rồi đấy.' },
        { sp: 'Tùng', vi: 'Ván này đàng hoàng: một vòng Hồ Tây, chỉ hai đứa mình. Mất là mất thật, thắng là thắng thật.' },
        { sp: 'Minh', vi: 'Em không sợ. Nhưng nói trước: xe tối nay của em đặc biệt khỏe.' },
      ],
      objective: {
        vi: 'Chọn mức cược với Tùng (1: mũ bảo hiểm — của Lan đấy; 2: cái xe, Tùng giữ hộ, thua chuộc 150k; 3: 60k tiền độ xe), rồi đua một vòng Hồ Tây chỉ với Tùng. Thắng hay thua cược đều hoàn thành nhiệm vụ — nhưng thua là mất đúng thứ đã cược. Phải đang ngồi trên xe thì tiến độ mới tính; để Tùng cán đích trước là thua cược.',
        en: 'Pick a stake with Tung (1: helmet — it is Lan\'s; 2: the bike, Tung holds it, 150k redemption fee if you lose; 3: 60k tuning money), then race one lap of West Lake against Tung alone. You finish the mission win or lose — but losing costs exactly the stake. Progress only counts while riding; let Tung finish first = bet lost.',
      },
      params: { laps: 1, cpR: 14, baseSpd: 13, skills: [1.0], cd: 3.2, betMoney: 60000, bikeFee: 150000 },
      success: [{ sp: '', vi: 'Thắng ván cược Hồ Tây. Tùng sòng phẳng trả đủ — sòng ngoài trời không nói điêu.' }],
      fail: [{ sp: '', vi: 'Có chuyện ngoài dự tính với cuộc đua. Tùng: "Thôi, mai đua lại." Thử lại — giữ ga đều, đừng để Tùng vượt!' }],
      joke: 'Tùng thua mà vẫn đòi đua lại. "Mai không?" — "Mai. Để tao mua mũ mới trước."',
      captions: [
        CAP('Thắng ván cược Hồ Tây. Cược xong sòng phẳng, không ăn gian.', '@hoi_hotay', 'Tùng đòi đấu lại'),
        CAP('Nhìn mặt Tùng lúc thấy Minh cán đích trước.', '@tung_bocdau', 'mai tao lấy lại hết'),
        CAP('Đua có cược, cược có mũ. An toàn là trên hết 📒.', '@anhPhong_CSKV', 'xe đẹp, mũ đẹp'),
      ],
    },
    {
      id: 'ch7m33', num: 33, title: 'Học bốc đầu 📒', type: 'ch7_wheelie', reward: 90000,
      giver: {
        name: 'Tùng Bốc Đầu', short: 'Tùng',
        where: { vi: 'Sân Ba Đình — bãi tập bốc đầu rộng nhất thành phố', en: 'Ba Dinh square — the widest wheelie practice ground in town' },
        spot: 'bodin',
        objVi: 'Tìm Tùng Bốc Đầu — sân Ba Đình (Q để nói chuyện)',
        objEn: 'Find Tung Boc Dau — Ba Dinh square (Q to talk)',
      },
      intro: [
        { sp: 'Tùng', vi: 'Minh! Đua xe ai chả biết. Bốc đầu mới là của diễn viên — mày học không?' },
        { sp: 'Tùng', vi: 'Ba đoạn, mỗi đoạn dài hơn đoạn trước. Úp xe là làm lại từ đầu đoạn đó, không thương lượng.' },
        { sp: 'Minh', vi: 'Em tập mãi mới lên được bánh trước. Tối nay em xin pa-lô cả buổi.' },
      ],
      objective: {
        vi: 'Bốc đầu (phím /) giữ bánh trước qua 3 đoạn dài dần: 120m, rồi 180m, rồi 260m. Đang bốc đầu thì W ga cho mũi xe lên, S/Space hạ xuống, A/D cân bằng — quá 60 độ là úp xe, làm lại từ đầu đoạn đó. Tiếp đất an toàn thì giữ thành tích, lúc nào cũng bấm / lại được. Xong cả 3 đoạn là thắng nhiệm vụ. (Không có addon bốc đầu thì cứ ga W, dùng A/D giữ thanh thăng bằng trên HUD.)',
        en: 'Wheelie (/) through three ever-longer sections: 120m, then 180m, then 260m. While up, W lifts the nose, S/Space lowers it, A/D balances — past 60 degrees you flip and must redo that section. A safe landing keeps your progress; press / again any time. Finish all three sections = mission complete. (Without the wheelie addon: hold W and use A/D to hold the balance bar on the HUD.)',
      },
      params: { need: [120, 180, 260], nagCd: 6 },
      success: [{ sp: '', vi: 'Xong cả ba đoạn bốc đầu. Tùng gật gù: "được đấy — đủ tư cách đứng hàng với anh rồi."' }],
      fail: [{ sp: '', vi: 'Chuyện ngoài dự tính lại xảy ra. Tùng: "Hôm khác tập tiếp." Thử lại — giữ ga đều, đừng quá 60 độ!' }],
      joke: 'Bốc đầu đẹp nhất đời đúng lúc anh Phong đi qua. Anh vỗ tay. Rồi lấy sổ ra.',
      captions: [
        CAP('Nghệ thuật 🔥', '@anhPhong_CSKV', 'đẹp đấy em. Phạt 10% tài sản nhé 👏'),
        CAP('Bánh trước lên trời, tiền xuống đất.', '@tung_bocdau', 'tuyệt đối điện ảnh 🎬'),
        CAP('Hôm nay được công an vỗ tay.', '@anhPhong_CSKV', 'và ghi sổ'),
      ],
    },
    {
      id: 'ch7m34', num: 34, title: 'Độ xe trước giải', type: 'ch7_tune', reward: 85000,
      giver: {
        name: 'Thợ Cường (tiệm độ xe Hồ Tây)', short: 'Thợ Cường',
        where: { vi: 'Hồ Tây, bờ đông bắc — tiệm độ xe bám đường ring quanh hồ', en: 'West Lake, northeast shore — the tuning shop on the ring road' },
        spot: 'garage',
        objVi: 'Tìm thợ Cường — tiệm độ xe Hồ Tây (Q để nói chuyện)',
        objEn: 'Find Tho Cuong — West Lake tuning shop (Q to talk)',
      },
      intro: [
        { sp: 'Thợ Cường', vi: 'Minh đấy hả? Tùng gọi điện bảo mày độ xe trước giải. Ngồi xuống, anh tính bài này.' },
        { sp: 'Thợ Cường', vi: 'Tiệm anh ứng trước 500k, khỏi cần bàn tiền. Mày muốn chia thế nào: tốc độ, bám đường, hay đèn LED?' },
        { sp: 'Minh', vi: 'Cho em chia sao cho xe chạy ngon mà tối còn nổi bật nữa anh. Giải đêm đông tay đua lắm.' },
      ],
      objective: {
        vi: 'Nói chuyện với thợ Cường ở tiệm độ xe Hồ Tây rồi chọn cách chia 500k tiền độ (1: tốc độ, 2: bám đường, 3: LED 7 màu) — đèn LED sẽ được gắn lên xe. Sau đó chạy thử theo các cột mốc vàng, qua hết mốc là xong nhiệm vụ. Phải đang ngồi trên xe thì tiến độ mới tính.',
        en: 'Talk to Tho Cuong at the West Lake tuning shop and pick how to split the 500k (1: speed, 2: grip, 3: rainbow LED) — the LED rig gets mounted on your scooter. Then take the test ride along the gold beacons; pass every mark to finish. Progress only counts while riding.',
      },
      params: { cpsTarget: 12, cpR: 15 },
      success: [{ sp: '', vi: 'Xong vụ độ xe trước giải. Máy mượt, xe vào ga vọt — giải đua đêm đợi ở Hồ Tây.' }],
      fail: [{ sp: '', vi: 'Chuyện ngoài dự tính lại xảy ra. Thợ Cường: "Xe vẫn độ, tiền vẫn ứng — thử lại nhé."' }],
      joke: 'dồn hết vào LED 7 màu. Xe không nhanh hơn, nhưng anh Phong thấy từ cách 2 cây số.',
      captions: [
        CAP('Xe mới độ, sáng nhất Hà Nội 🌈', '@anhPhong_CSKV', 'anh thấy rồi 👀'),
        CAP('Không nhanh hơn, nhưng đẹp hơn. Như tôi.', '@lan_shop', '🤡'),
        CAP('Wave 7 màu. Đi đêm không cần đèn đường.', '@dien_luc_HN', 'cảm ơn anh'),
      ],
    },
    {
      id: 'ch7m35', num: 35, title: 'Trốn anh Phong 📒', type: 'ch7_escape', reward: 95000,
      giver: {
        name: 'Tùng Bốc Đầu', short: 'Tùng',
        where: { vi: 'Hồ Tây — nhưng đường về Phố Cổ tối nay có xe tuần của anh Phong', en: 'West Lake — but anh Phong is patrolling the road home to the Old Quarter tonight' },
        spot: 'hoytay',
        objVi: 'Tìm Tùng Bốc Đầu — Hồ Tây (Q để nói chuyện)',
        objEn: 'Find Tung Boc Dau — West Lake (Q to talk)',
      },
      goalSpot: 'phoco',
      hoso: true,
      hosoVi: 'Đêm đó lẩn qua trạm tuần của anh Phong từ Hồ Tây về tới Phố Cổ — xe không sứt gì, tên không nằm trong sổ nào.',
      hosoEn: 'That night Minh slipped past anh Phong\'s patrols from West Lake all the way to the Old Quarter — bike unscratched, name in no notebook.',
      intro: [
        { sp: 'Tùng', vi: 'Minh, tin xấu: anh Phong đang tuần dọc đường về Phố Cổ tối nay. Xe mới độ, không muốn lên sổ của anh ấy chứ?' },
        { sp: 'Minh', vi: 'Thì em đi chậm chậm, tắt đèn, luồn ngõ — về im lặng.' },
        { sp: 'Tùng', vi: 'Đúng bài đó. Về tới Phố Cổ thì nhớ tin cho tao — giải mai bắt đầu sớm lắm.' },
      ],
      objective: {
        vi: 'Phi xe từ Hồ Tây về Phố Cổ (cột mốc xanh) mà không bị anh Phong nhìn thấy. Xe tuần có tầm nhìn hình NAN — bức tường ngõ che được tầm nhìn, đèn pha thì tắt được khi bị bắt gặp (có hồi nhiệt). Bị nhìn thẳng là phải chọn câu: tắt đèn (khi đèn chưa hết hồi) hoặc lẹm vào gần ngõ là thoát, chọn câu khác là bị ghi sổ — 3 lần ghi sổ là nhiệm vụ thất bại. Chú ý: rú ga quá ~54 km/h thì trạm tuần để ý từ xa và từ mọi hướng — muốn lẩn thì chạy vừa phải.',
        en: 'Ride from West Lake to the Old Quarter (green beacon) without being seen by anh Phong. Patrol cars have vision cones — alley walls block their sight, and when caught you can kill your headlight (it has a cooldown). Caught head-on you must pick an answer: lights off (when off cooldown) or diving into a nearby alley gets you clear; picking anything else is logged — 3 logs = mission failed. Careful: screaming past ~54 km/h makes the patrols notice you from far away and from every angle — ride at a sane speed to slip through.',
      },
      params: {
        visionR: 22, visionHalf: 0.62, patrolSpd: 7.5, span: 80, nPatrols: 3,
        spotSpd: 15, spotR: 16, spotHalf: 0.5, spotRing: 14, radarFirst: 6, radarT: 12,
        nBlocks: 6, latB: 15, latP: 13, blockR: 5, alleyR: 3, maxMiss: 3,
        goalR: 14, nagD: 120, lightsT: 8, lightsCd: 16, spotCool: 5,
      },
      success: [{ sp: '', vi: 'Về tới Phố Cổ lúc nào không hay. Mấy trạm tuần của anh Phong để lại hết sau lưng — đêm nay coi như chưa có vụ đua nào.' }],
      fail: [{ sp: '', vi: 'Bị anh Phong tóm quá nhiều lần. Thôi, chuyện ngoài dự tính — thử lại nhé, lần này nhớ tắt đèn sớm.' }],
      joke: '"Không được chạy!" Minh dừng hẳn, dắt bộ: "Em có chạy đâu, em đi bộ."',
      captions: [
        CAP('Hôm nay đi bộ thể dục buổi tối 🚶 (không liên quan gì đến đua xe)', '@anhPhong_CSKV', 'đi bộ dắt xe LED 7 màu à'),
        CAP("Cảnh sát nói 'không được chạy'. Tôi nghe lời.", '@anhPhong_CSKV', 'ngoan đấy 📒'),
        CAP('Ngõ Phố Cổ là nhà tôi. Tôi thuộc từng con mèo.', '@baTu_nuocche', 'mèo nó cũng thuộc mày'),
      ],
    },
  ],
};
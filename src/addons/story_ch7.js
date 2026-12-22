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

// ------------------------------------------------------------------ SPOTS
export const SPOTS = {
  // Hồ Tây — bờ đông, điểm hẹn của mấy tay đua (frame snap về node đường gần nhất).
  hoytay: (city, LAYOUT) => {
    const p = city && city.pois && city.pois.tayLake;
    const t = p || (LAYOUT && LAYOUT.tayLake) || { x: -560, z: -620, rx: 400, rz: 330 };
    const a = 0.38;
    return { x: t.x + Math.cos(a) * (t.rx + 15), z: t.z + Math.sin(a) * (t.rz + 15), name: 'Hồ Tây' };
  },
};

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch7_tayrace: { init: initTayRace, tick: tickTayRace, hud: hudTayRace, key: () => false, end: endTayRace },
};

// ------------------------------------------------------------------ CHAPTER
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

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
      params: { laps: 1, cpR: 14, baseSpd: 18, skills: [1.0, 0.96, 0.92], cd: 3.2 },
      success: [{ sp: '', vi: 'Cán về nhất vòng Hồ Tây. Gió đêm Hồ Tây chưa bao giờ mát thế này.' }],
      fail: [{ sp: '', vi: 'Có tay đua về trước. "Hồ Tây là của anh," — Tùng kéo áo lên trời. Thử lại — giữ ga đều, đừng để đối thủ vượt!' }],
      joke: 'Minh thắng. Tùng đòi đua lại. Lại thắng. "Mày ăn gì sáng nay?" — "Nửa ổ bánh mì."',
      captions: [
        CAP('Hôm nay gáy Tùng Bốc Đầu 2 lần 🐓', '@hoi_hotay', 'lần đầu thấy Tùng bị gáy'),
        CAP('Bí quyết thắng đua: nửa ổ bánh mì.', '@tung_bocdau', 'mai tao ăn cả ổ'),
        CAP('Hồ Tây đêm nay đẹp lắm. Nhất là lúc tôi về nhất.', '@anhPhong_CSKV', 'đua đêm 📒'),
      ],
    },
  ],
};
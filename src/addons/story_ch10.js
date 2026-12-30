// src/addons/story_ch10.js
// Chương 10 — "Phi vụ cuối" — nhiệm vụ 46–50.
// Nguồn: KICH_BAN_50.md — MỌI DÒNG KỊCH BẢN CHỐT NGUYÊN VĂN (joke, caption, tiêu đề, quote).
// Phần còn lại (lời thoại mở đầu, lựa chọn, params) theo CHUNG.md: ngắn, cùng
// giọng Hà Nội, không đưa người thật vào.
//
// Giao ước module (CHUNG.md): export đúng 3 tên CHAPTER, SPOTS, TYPES; zero-import.
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) => KHÔNG đăng ký qua
// K.addProp (clearProps của khung sẽ dispose geometry chung); track trong st.mine
// và gỡ sạch trong end(). NPC tạo bằng K.makeNpc/makeParkedScooter/makePoliceCar
// (geometry mới mỗi lần) thì dùng K.addProp cho khung quản lý.
// Save xuyên chương (DOT2): chương 10 chỉ ĐỌC ch9.saved ('lan' => Lan dễ mời);
// GHI ch10.team khi gom đủ đội (46). Mỗi lần ghi kèm K.persist().
// Nhiệm vụ 47 đăng Phây bằng tài khoản Béo, 50 bằng tài khoản anh Phong, còn 48
// Minh tự đăng (không opts.who) — hợp đồng mở rộng opts của K.succeed theo DOT2.
// 49 thì K.succeed() thường: màn Phây của khung chính là giao diện chọn 1 trong 3 caption.

// ------------------------------------------------------------------ caption helpers
// Cùng shape với CAP bên story_data.js (khung đọc def.captions khi lên Phây).
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });
const CAP2 = (text, c1, c2) => ({ text, comments: [c1, c2] });
const CAP0 = (text) => ({ text, comments: [] });

// ------------------------------------------------------------------ shared props (theo story_ch9.js)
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
// Gỡ obj khỏi parent mà KHÔNG dispose (geometry chung của module).
function unprop(obj) {
  if (obj && obj.parent) obj.parent.remove(obj);
}
function clearMine(st) {
  if (!st || !st.mine) return;
  while (st.mine.length) unprop(st.mine.pop());
}
// Prop dùng chung geometry: add thẳng vào scene, track trong st.mine.
function placeMine(st, K, g) {
  st.mine.push(g);
  K.ctx.scene.add(g);
  return g;
}

// ------------------------------------------------------------------ toán & địa hình nhỏ
function groundAt(K, x, z) {
  let y = 0;
  try { if (K.ctx.city && K.ctx.city.groundY) y = K.ctx.city.groundY(x, z) || 0; } catch (e) { y = 0; }
  return y;
}
function dpt(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }
// snapPoint đẩy điểm về NÚT đường gần nhất — đồ thị thưa thì nhiều điểm ý định
// cùng rơi vào một node. spreadPoint (chép từ story_ch2.js): nếu node của điểm
// ý định cách đủ xa mọi điểm trong taken thì giữ nguyên; không thì quét xoắn
// ốc vàng quanh điểm ý định và chốt node đầu tiên cách taken tối thiểu minSep.
function spreadPoint(x, z, minSep, taken, K) {
  const sepOf = (c) => {
    let sep = Infinity;
    for (let j = 0; j < taken.length; j++) {
      const d = Math.hypot(c.x - taken[j].x, c.z - taken[j].z);
      if (d < sep) sep = d;
    }
    return sep;
  };
  const first = K.snapPoint(x, z);
  const firstSep = sepOf(first);
  if (firstSep >= minSep) return first;
  const GA = 2.3999632297286; // golden angle (rad)
  let best = first;
  let bestSep = firstSep;
  for (let ring = 1; ring <= 8; ring++) {
    const r = minSep * ring * 1.5;
    const n = 8 + ring * 4;
    for (let i = 0; i < n; i++) {
      const a = GA * (ring * n + i);
      const c = K.snapPoint(x + Math.cos(a) * r, z + Math.sin(a) * r);
      const sep = sepOf(c);
      if (sep >= minSep) return c;
      if (sep > bestSep) { bestSep = sep; best = c; }
    }
  }
  return best;
}
// ---- nhiệm vụ 50 (rượt đuổi): polyline nút đường thật (đã probe bản đồ thật:
// vòng 939m Tạ Hiện → Phố Cổ → cầu Long Biên). nearestOnRoute trả khoảng cách từ
// người chơi tới polyline + tiến độ dọc tuyến (mét) — dùng phán "lạc tuyến" và
// cho xe anh Phong chạy bám theo tuyến.
function nearestOnRoute(route, cum, x, z) {
  let bestD = Infinity, bestP = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], b = route[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len2 = dx * dx + dz * dz;
    let t = len2 > 0 ? ((x - a.x) * dx + (z - a.z) * dz) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
    if (d < bestD) { bestD = d; bestP = cum[i] + Math.sqrt(len2) * t; }
  }
  return { d: bestD, prog: bestP };
}
function pointAt(route, cum, prog) {
  if (prog <= 0) return { x: route[0].x, z: route[0].z };
  for (let i = 0; i < cum.length - 1; i++) {
    if (prog <= cum[i + 1]) {
      const a = route[i], b = route[i + 1];
      const t = (prog - cum[i]) / (cum[i + 1] - cum[i]);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    }
  }
  const e = route[route.length - 1];
  return { x: e.x, z: e.z };
}
// Chốt thứ i thuộc chặng nào: legStarts = chốt đầu tiên của mỗi chặng.
function legOf(i, P) {
  let L = 0;
  for (let k = 0; k < P.legStarts.length; k++) if (i >= P.legStarts[k]) L = k;
  return L;
}
// Fisher–Yates: đáp án đúng không nằm cố định ở phương án 1 (DOT2 bài học 2).
function shuffled(list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}
// SPOTS kiểu khu vực thành phố: pois[key] → LAYOUT[key] → mặc định (chỉ fallback).
function areaSpot(key, dx, dz, label, def) {
  return (city, L) => {
    const a = (city && city.pois && city.pois[key]) || (L && L[key]) || def;
    return { x: a.x + dx, z: a.z + dz, name: label };
  };
}

// ------------------------------------------------------------------ đèn giao thông (47)
// lightsAt có thể trả null (không có cột đèn gần đó) => coi là "không có đèn",
// không phán (quan điểm story_ch3.js + CHUNG.md: guard khi thiếu API).
// Bán kính nhỏ: chỉ phán khi thực sự chạy qua cột đèn.
function lightState(K, x, z, r) {
  const tr = K.ctx && K.ctx.traffic;
  if (!tr || typeof tr.lightsAt !== 'function') return null;
  try {
    const s = tr.lightsAt(x, z, r);
    return s == null ? null : s;
  } catch (e) { return null; }
}
// Mọi vi phạm đều có toast nêu rõ lý do rồi mới K.fail() (khung hiện def.fail).
function lawFail(K, vi, en) {
  K.toast(vi, en, '#ff4d6d');
  K.fail();
}
// LUẬT HAI LẦN (m47): sai lần 1 được tha kèm lời cảnh cáo; sai lần 2 là thổi
// còi thật. Trả true nếu lần sai đó kết thúc chặng (gọi K.fail).
function lawStrike(st, K, vi, en) {
  st.strikes = (st.strikes || 0) + 1;
  if (st.strikes >= 2) {
    K.toast(vi + ' Lần thứ hai rồi, thua!', (en || 'Fault') + ' — second strike, pulled over!', '#ff4d6d');
    K.fail();
    return true;
  }
  K.toast(vi + ' Còn 1 lần nữa thôi đấy!', (en || 'Fault') + ' — forgiven this time. One more and you are out!', '#ff4d6d');
  return false;
}

// LOI #56 (GOPY mục C): Béo & Còi là hành khách rig THẬT ngồi sau xe ở chặng
// 47/48 — đứng chờ ở điểm tập kết vẫy tay, người chơi dừng gần thì đi tới trèo
// lên yên sau (Béo slot 0 trước, Còi slot 1 sau, phân biệt áo + scale), nghiêng
// mình chạy cùng xe, tới nơi alight bước vào lề rồi mới mở thoại kết. Headless
// (không scene) => K.pax trả null => giữ nguyên hành vi cũ (chỉ thoại gag).
function spawnCrew(st, spot, K) {
  st.beo = K.pax({ x: spot.x, z: spot.z, tpl: 4, scale: 1.12, palette: { shirt: 0xffb84d }, slot: 0, name: 'Béo' });
  st.coi = K.pax({ x: spot.x + 1.3, z: spot.z + 0.6, tpl: 4, scale: 0.94, palette: { shirt: 0x4dd0e1 }, slot: 1, name: 'Còi' });
  return !!(st.beo || st.coi);
}
// Cổng đón: đóng băng đồng hồ + luật cho tới khi CẢ HAI ngồi yên vị trên xe.
// Trả true khi sẵn sàng (hoặc headless) — onReady chạy MỘT lần khi đủ cặp.
// Pax đang trèo lên / vừa xuống (toBike/climb/off/home) thì im lặng chờ, không nag.
function crewGate(h, st, K, nagVi, nagEn, onReady) {
  if (!st.beo && !st.coi) return true; // headless: nhiệm vụ chạy như cũ
  const seated = (p) => p && !p.gone && p.st === 'seat';
  if (seated(st.beo) && seated(st.coi)) {
    if (!st.crewIn) { st.crewIn = true; if (onReady) onReady(); }
    return true;
  }
  let moving = false;
  for (const p of [st.beo, st.coi]) {
    if (!p || p.gone) continue;
    if (p.st === 'toBike' || p.st === 'climb' || p.st === 'off' || p.st === 'home') { moving = true; continue; }
    if ((p.st === 'wait' || p.st === 'idle')
      && K.onScooter() && K.speed() < 10
      && K.dist(p.grp.position.x, p.grp.position.z) < 13) p.board({});
  }
  if (!moving) {
    st.crewNag = (st.crewNag == null ? 6 : st.crewNag) - h;
    if (st.crewNag <= 0) { st.crewNag = 6; K.toast(nagVi, nagEn, '#ffd166'); }
  }
  return false;
}
// Win có hành khách: cho cả hai alight xuống lề, mở thoại kết khi người cuối
// đứng yên (đếm ngược). Không ai còn trên yên (headless hoặc đã alight trước
// đó vì người chơi xuống xe) => fin() ngay như cũ.
function rideFinish(K, st, fin) {
  const riders = [st.beo, st.coi].filter((p) => p && !p.gone && p.st === 'seat');
  if (!riders.length) { fin(); return; }
  let n = riders.length;
  for (const p of riders) p.alight({ after: () => { if (--n <= 0) fin(); } });
}
// Tròn vẹn: người chơi chọn caption để Béo "lén đăng" (Đại ca cấm đăng).
// Headless (test bản đồ thật): openTalk chỉ gọi after => mặc định chọn caption
// đầu, tuyến vẫn chứng minh được là thắng được. Trong DOM: thoại có choices
// mà closable:false là BẮT BUỘC trả lời (story.js nuốt Escape) => after không
// bao giờ chạy — after chỉ là đường dự phòng headless.
function lawWin(st, def, K) {
  st.won = true;
  // LOI #56: Béo & Còi xuống xe, bước vào lề rồi mới mở thoại kết
  rideFinish(K, st, () => {
    const caps = shuffled(def.captions);
    K.talk([
      // code160: được tha 1 lỗi thì vẫn thắng — không nói "không một lỗi nào" ở đây
      { sp: 'Béo', vi: 'Xong chặng rồi! Đại ca cấm đăng Facebook, nhưng mà... đăng một cái thôi, chắc không ai để ý đâu.' },
      { sp: 'Còi', vi: 'Đăng đi! Tao giơ cái túi "Lui Vuiton" lên cho sang!' },
    ], {
      choices: caps.map((c) => ({ vi: c.text, cap: c })),
      onPick: (c) => lawPost(st, def, c && c.cap, K),
      after: () => lawPost(st, def, caps[0], K),
    });
  });
}
function lawPost(st, def, cap, K) {
  if (!st.won || st.posted) return;
  st.posted = true;
  // Hợp đồng DOT2: opts.captions = caption được chọn; opts.who = tài khoản Béo.
  // code160: tha 1 lỗi (strikes>0) thì thoại kết không được nói "không một lỗi nào"
  const okLines = st.strikes > 0
    ? [{ sp: 'Béo', vi: 'Chạy sạch luật, dù có lần suýt trượt. Tao ngồi sau mà cứ tưởng lên nhầm xe người khác.' }, def.success[1]]
    : null;
  K.succeed(null, {
    success: okLines || undefined,
    captions: cap ? [cap] : def.captions.slice(0, 1),
    who: { av: '@beo_tahien', name: 'Béo', col: 0xffb84d },
  });
}

// ------------------------------------------------------------------ phong bì 48
// Giao xong: toast phong bì 500 triệu — TIỀN TRUYỆN, KHÔNG cộng vào ví thật
// (Q3.md: không def.reward, không addMoney; khung tự cộng def.reward khi thắng
// lần đầu nên def 48 buộc phải không có reward). Rồi "Minh luôn tự đăng Phây
// khoe (người chơi chỉ chọn caption)": thoại choices => K.succeed(pre,
// {captions:[chosen]}) — KHÔNG có opts.who (khác 47 Béo đăng, 50 anh Phong đăng).
// Headless (test bản đồ thật): openTalk chỉ gọi after => mặc định caption đầu.
// the 300 fake handbags: a Christmas tree of them behind Béo and Còi; it shrinks as bags fall off
const BAG_N = 96, BAG_COL = [0x8a5a2b, 0xc9a227, 0x7a2e2e, 0x2b2b30, 0xd9b38c, 0xb5475d];
function bagTree(K) {
  const T = K.THREE;
  if (!T.InstancedMesh || !T.TorusGeometry || !T.Object3D) return null;
  const g = new T.Group(), body = new T.InstancedMesh(new T.BoxGeometry(0.27, 0.2, 0.11), new T.MeshLambertMaterial({ color: 0xffffff }), BAG_N),
    ring = new T.InstancedMesh(new T.TorusGeometry(0.075, 0.012, 5, 10, Math.PI), new T.MeshLambertMaterial({ color: 0xe8c25a }), BAG_N), o = new T.Object3D(), c = new T.Color();
  let i = 0;
  for (let lay = 0; i < BAG_N; lay++) {
    const R = Math.max(0.1, 0.62 - lay * 0.055), n = Math.max(3, Math.round(R * 21));
    for (let k = 0; k < n && i < BAG_N; k++, i++) {
      const a = (k + (lay % 2) * 0.5) / n * Math.PI * 2;
      o.position.set(Math.sin(a) * R, lay * 0.17, Math.cos(a) * R * 0.8); o.rotation.set(-0.25, a, ((i * 7) % 5 - 2) * 0.07); o.updateMatrix();
      body.setMatrixAt(i, o.matrix); body.setColorAt(i, c.setHex(BAG_COL[(i * 5 + lay) % BAG_COL.length]));
      o.translateY(0.1); o.updateMatrix(); ring.setMatrixAt(i, o.matrix);
    }
  }
  body.frustumCulled = ring.frustumCulled = false; body.castShadow = true;
  g.add(body, ring); g.userData.set = (n) => { body.count = ring.count = n; };
  return g;
}
function bagTick(st, P, K, h) {
  const b = st.tree;
  if (!b) return;
  const ps = K.ctx.player && K.ctx.player.state, v = ps && ps.vehicle, on = K.onScooter() && v && v.group;
  if (on && b.parent !== v.group) { v.group.add(b); b.position.set(0, 0.62, -1.42); }
  b.userData.set(Math.ceil(BAG_N * st.left / P.bags));
  const want = Math.min(1, st.sway / P.swayMax) * 0.42 * -Math.sign((v && v.state && v.state.steer) || 1);
  b.rotation.z += (want - b.rotation.z) * Math.min(1, h * 5);
}
function bagSpill(st, K) {
  const ps = K.ctx.player && K.ctx.player.state;
  if (!st.tree || !ps) return;
  const hd = ps.heading || 0;
  for (let i = 0; i < 7; i++) {
    const x = K.px() - Math.sin(hd) * (1.6 + i * 0.35) + Math.cos(hd) * (((i * 5) % 7) / 3.5 - 1), z = K.pz() - Math.cos(hd) * (1.6 + i * 0.35) - Math.sin(hd) * (((i * 5) % 7) / 3.5 - 1);
    const m = blk(K, BAG_COL[i % BAG_COL.length], 0.27, 0.11, 0.2, x, (ps.y || groundAt(K, x, z)) + 0.07, z); m.rotation.y = i * 1.7; placeMine(st, K, m);
  }
}
function dropWin(st, def, K) {
  st.won = true;
  // LOI #56: Béo & Còi xuống xe, bước vào lề rồi mới mở thoại kết
  rideFinish(K, st, () => {
    // code158#46: nợ CHƯA trả lúc này — phải kịp đưa phong bì cho Đại ca mới hết nợ (xem success)
    K.toast('📩 Nhận phong bì 500 triệu. Cầm chưa ấm tay đã phải đưa Đại ca trả nợ.',
      '📩 The 500-million envelope — story money, NOT added to your wallet. The big job now: hand it to Dai ca.', '#ffd166');
    const caps = shuffled(def.captions);
    // VIEC: còn nhiều túi thì được khen nhiều — 3 mức theo số túi giữ được
    const left = st.left == null ? def.params.bags : st.left;
    const praise = left >= def.params.bags
      ? { sp: 'Còi', vi: 'Đủ 300 túi, một túi cũng không rơi! Bên kho đưa phong bì rồi này, dày như cục gạch!' }
      : left >= def.params.bags - 60
        ? { sp: 'Còi', vi: 'Còn ' + left + '/300 túi — rơi vài túi thôi, ai mà đếm. Phong bì đây, dày như cục gạch!' }
        : { sp: 'Béo', vi: 'Còn ' + left + '/300 túi thôi... Cả cầu Long Biên hôm nay ai cũng có túi hiệu. Thôi, phong bì đây!' };
    K.talk([
      praise,
      { sp: 'Béo', vi: 'Chụp ảnh với phong bì đi! Phi vụ bí mật mà không khoe thì phí lắm!' },
    ], {
      choices: caps.map((c) => ({ vi: c.text, cap: c })),
      onPick: (c) => dropPost(st, def, c && c.cap, K),
      after: () => dropPost(st, def, caps[0], K),
    });
  });
}
function dropPost(st, def, cap, K) {
  if (!st.won || st.posted) return;
  st.posted = true;
  K.succeed(null, { captions: cap ? [cap] : def.captions.slice(0, 1) });
}

// ------------------------------------------------------------------ 49 ăn mừng vòng bàn
// VIEC: bỏ trò canh vạch lần thứ ba — đi bộ một vòng bàn, tới cạnh từng bạn
// thì bấm E cụng ly; mỗi bạn kể lại MỘT kỷ niệm đã xảy ra thật trong truyện:
// Béo = 4 ghế nhựa trà đá bà Tư (ch2), Còi = ngã tư Ba Đình gật đầu chào (m47),
// Tùng = tên phim "Tuyệt đối điện ảnh" (m46), Lan = Điều 7 hợp đồng (m46).
// Đủ 4 ly => cả hội chụp ảnh chung, anh Phong đứng ở góc (nguyên văn joke §49)
// => K.succeed() THƯỜNG: màn Phây của khung là giao diện chọn 1 trong 3 caption.
function nextFriend(st) {
  for (let i = 0; i < st.friends.length; i++) if (!st.done[i]) return i;
  return -1;
}
// Free standing places round the table: near enough to see, never inside a
// house, on the road or behind a wall (fixed offsets put one friend indoors).
function roundTable(K, bs, n) {
  const c = (K.ctx && K.ctx.city) || {}, out = [];
  const hit = (x, z, r) => {
    try {
      for (const o of c.colliders.query(x, z, r + 0.5)) {
        if (o.vis === 0) continue;
        if (x > o.minx - r && x < o.maxx + r && z > o.minz - r && z < o.maxz + r) return true;
      }
    } catch (e) { /* headless */ }
    return false;
  };
  const free = (x, z) => {
    if (typeof c.offRoad === 'function' && c.offRoad(x, z) < 0.6) return false;
    if (c.waterAt && c.waterAt(x, z)) return false;
    if (hit(x, z, 0.45)) return false;
    for (let t = 0.3; t < 1; t += 0.1) if (hit(bs.x + (x - bs.x) * t, bs.z + (z - bs.z) * t, 0.1)) return false;
    return true;
  };
  for (const gap of [2.2, 1.5, 1]) {
    for (const r of [2.2, 2.8, 3.4, 4.2, 5]) for (let k = 0; k < 16 && out.length < n; k++) {
      const a = k * Math.PI / 8 + 0.4, x = bs.x + Math.cos(a) * r, z = bs.z + Math.sin(a) * r;
      if (free(x, z) && out.every((q) => Math.hypot(q.x - x, q.z - z) >= gap)) out.push({ x, z });
    }
    if (out.length >= n) break;
  }
  while (out.length < n) out.push({ x: bs.x + 1.4 * Math.cos(out.length * 1.6), z: bs.z + 1.4 * Math.sin(out.length * 1.6) });
  return out;
}

function clinkOne(st, def, K, i) {
  const f = st.friends[i];
  st.done[i] = true;
  st.n++;
  K.talk([{ sp: f.who, vi: f.mem }], {
    after: () => {
      const nx = nextFriend(st);
      if (nx < 0) { photoWin(st, def, K); return; }
      K.toast('🍻 Cạch! (' + st.n + '/4) ' + f.who + ' uống rồi. Sang người tiếp theo nào!',
        '🍻 Clink! (' + st.n + '/4) — the beacon points at the next friend.', '#8aff6a');
      const nf = st.friends[nx];
      K.setBeacon([{ x: nf.prop.position.x, z: nf.prop.position.z, color: K.KIT.uiGold, h: 14 }]);
    },
  });
}
function photoWin(st, def, K) {
  // Anh Phong bước vào đúng lúc chụp ảnh chung — đứng ở góc (nguyên văn joke §49).
  st.phong = K.addProp(K.makeNpc(K.KIT.copCloth, null), st.tx + 4.5, st.tz - 3.5);
  K.toast('📸 Cạch! Cả hội chen vào một tấm ảnh. Góc ảnh có anh Phong, không ai biết anh đến từ lúc nào.',
    '📸 Click! The whole table crowds into one frame — Officer Phong in the corner, nobody steps out.', '#ffd166');
  K.succeed();
}

// ------------------------------------------------------------------ 50 Không được chạy — rượt đuổi không thể thoát
// Chạm beacon cuối (đầu dàn thép) => pha giơ tay: beacon biến mất, thắng = dừng
// im giữa cầu (vùng deck + P.raiseHold giây). Vượt qua cầu (px > deckX1+20) là
// tìm cách bỏ chạy => thua (Q3.md: "rượt đuổi KHÔNG thể thoát"). Bị xe chốt
// chặn bắt / hết giờ chặng => chơi lại từ chốt đầu chặng của chặng đó (nguyên
// văn kịch bản §50: "bị bắt sớm thì chơi lại từ chốt gần nhất"). Thoại thắng:
// anh Phong đăng hộ (opts.who — hợp đồng DOT2, khác 47 Béo đăng), người chơi
// chọn caption. Joke (chương 7 / ổ bánh mì đầu tiên / hồ sơ dày từ điển —
// nguyên văn §50) do khung tự nối vào sau def.success (story.js) => thoại ở
// dưới KHÔNG được lặp lại nội dung joke.
function chaseWin(st, def, K) {
  st.won = true;
  const caps = shuffled(def.captions);
  K.talk([
    { sp: 'Anh Phong', vi: 'Mệt chưa em? Anh thì mệt lắm rồi. Thôi giơ tay lên đi.' },
    { sp: 'Anh Phong', vi: 'Trước giờ em khoe gì cũng đăng Facebook, vụ này để anh đăng hộ. Em muốn viết câu nào?' },
  ], {
    choices: caps.map((c) => ({ vi: c.text, cap: c })),
    onPick: (c) => chasePost(st, def, c && c.cap, K),
    after: () => chasePost(st, def, caps[0], K),
  });
}
function chasePost(st, def, cap, K) {
  if (!st.won || st.posted) return;
  st.posted = true;
  // Hợp đồng DOT2: opts.captions = caption được chọn; opts.who = tài khoản anh Phong (47 là Béo).
  K.succeed(null, {
    captions: cap ? [cap] : def.captions.slice(0, 1),
    who: { av: '@anhPhong_CSKV', name: 'Anh Phong', col: 0x2f5fd0 },
  });
}
// Bị xe chốt chặn bắt / hết giờ chặng: chơi lại từ chốt đầu chặng hiện tại.
function chaseCatch(st, def, K, why) {
  const P = def.params;
  st.i = P.legStarts[legOf(st.i, P)];
  st.legT = P.legTime;
  st.hold = 0;
  const cp = st.cps[st.i];
  // VIEC 2026-12-26: chốt chặng = cổng 2 lá cờ; chốt giữa cầu (dàn thép) = vạch sơn
  const lastCp = st.i >= st.cps.length - 1;
  K.setBeacon([{ x: cp.x, z: cp.z, color: K.KIT.uiGreen, h: 16, gate: !lastCp, paint: lastCp }]);
  K.toast(why + ' Chạy lại từ "' + cp.vi + '" nhé.', why + ' Restart from "' + cp.en + '".', '#ff4d6d');
}
// Chạm chốt cuối (đầu dàn thép): beacon biến mất — con đường duy nhất còn lại
// là dừng giữa cầu, giơ tay (đừng phi tiếp, không thoát đâu).
function chaseRaise(st, def, K) {
  st.phase = 'raise';
  K.setBeacon([]);
  K.toast('🌉 Tới giữa cầu rồi! DỪNG xe, đứng yên mà GIƠ TAY! Hết đường chạy rồi.',
    '🌉 You reached the steel truss — STOP still mid-bridge, HANDS UP! Do not keep riding, there is no escape.', '#ffd166');
}

// ------------------------------------------------------------------ chuỗi thoại 46 (gom đội)
// Mỗi thành viên một "điều kiện" (joke gốc: Béo ăn trước, Còi ngồi sau Béo, Lan
// hợp đồng, Tùng đặt tên phi vụ). Tới gần (dist <= talkR) => hỏi với 3 phương án
// xáo trộn; chọn sai thì từ chối + mời lại (không phạt, đồng hồ vẫn chạy khi đã
// rời thoại). LAN đặc biệt (Q3.md): không cứu tình bạn chương 9 (ch9.saved !==
// 'lan') thì lần chọn đúng đầu tiên vẫn bị chặn — phải ra xa 10m rồi quay lại
// mời lần nữa; "khó mời hơn, nhưng vẫn làm được".
function memAsk(st, def, m, K) {
  st.asking = true;
  st.optsNow = shuffled(m.opts);
  K.talk([{ sp: m.name, vi: m.pitch }], {
    choices: st.optsNow,
    onPick: (c) => memPick(st, def, m, c, K),
  });
}
function memPick(st, def, m, c, K) {
  if (!st.asking) return;
  st.asking = false;
  if (c && c.ok) {
    if (c.reply) K.toast(c.reply.vi, c.reply.en, '#ffd166');
    memJoin(st, def, m, K);
    return;
  }
  K.toast(m.refuse, m.refuseEn, '#ffd166');
  memAsk(st, def, m, K);
}
function memJoin(st, def, m, K) {
  const savedLan = !!(K.save && K.save.ch9 && K.save.ch9.saved === 'lan');
  if (m.key === 'lan' && !savedLan && !st.lanMad) {
    st.lanMad = true;
    // code158#42: en trước đây hardcode "saved the scooter" — nhưng ch9m45 còn cứu quán/xe/mất trắng
    K.toast('Lan khoanh tay nhìn Minh: "Hôm đó anh không chạy tới chỗ em. Giờ cần người thì mới nhớ ra em à? Hợp đồng đâu, đưa đây em đọc từng chữ."',
      'Lan watches you with folded arms: "That day you did not come running to me. Now you need someone, so you remember me? Fine — hand over the contract. Once I\'m over it, I\'ll sign."', '#ff4d6d');
    K.toast('Lan vẫn còn giận. Đi ra xa một lúc rồi quay lại mời lần nữa nhé.',
      'Lan has not signed yet — walk away, then come back and ask once more.', '#ffd166');
    return;
  }
  st.joined[m.key] = true;
  const n = Object.keys(st.joined).length;
  K.toast('(' + n + '/4) ' + m.join, m.joinEn, '#8aff6a');
  if (n >= def.params.members.length) {
    K.save.ch10 = K.save.ch10 || {};
    K.save.ch10.team = true;
    K.persist();
    K.succeed();
  }
}

export const CHAPTER = {
  id: 10,
  title: 'Chương 10 — Phi vụ cuối',
  quote: 'Nghe xong kế hoạch, em mới biết khả năng của con người là có giới hạn.',
  missions: [
    // ---- 46. Gom đội ----
    {
      id: 'ch10m46', num: 46, title: 'Gom đội', type: 'ch10_team', hoso: false,
      giver: {
        name: 'Đại ca',
        short: 'Đại ca',
        where: { vi: 'Điểm tụ họp — phố cổ', en: 'Rally point — the Old Quarter' },
        objVi: 'Tìm Đại ca — điểm tụ họp ở phố cổ (Q để nói chuyện)',
        objEn: 'Find Dai ca — the rally point in the Old Quarter (press Q to talk)',
        spot: 'hopmat',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Minh à, vụ cuối nhé. Chở 300 cái túi "Lui Vuiton" ra kho bờ sông Hồng. Xong vụ này, 500 triệu nợ coi như xóa. Xe thì em cứ lấy mà chạy, giấy tờ anh giữ.' },
        { sp: 'Minh', vi: '300 túi thì một mình em chở sao nổi. Để em rủ thêm Béo, Còi, Tùng Bốc Đầu với Lan.' },
        { sp: 'Đại ca', vi: 'Toàn người đáng tin cậy chứ?' },
        { sp: 'Minh', vi: 'Dạ, một đứa ham ăn, một đứa ăn theo, một đứa mê đóng phim. Được mỗi Lan là bình thường, mà Lan thì chưa chắc đã chịu đi.' },
        { sp: 'Đại ca', vi: '...Bốn phút, gom đủ bốn đứa cho anh. Đứa nào thích gì thì cứ hứa cái đó.' },
      ],
      objective: {
        vi: 'Rủ đủ 4 người vào đội: đi bộ tới từng lá cờ vàng, mỗi người đòi một thứ, chọn câu trả lời đúng ý họ. Chọn sai thì mời lại. Hết 240 giây là thua.',
        en: 'Recruit all 4 teammates: walk up to each teammate waiting by a golden flag and pick the invitation line matching their condition. Wrong picks mean re-asking; 240 seconds and the team breaks up.',
      },
      params: {
        time: 240, sep: 40, talkR: 4,
        members: [
          {
            key: 'beo', name: 'Béo', color: 0xffb84d, dx: 32, dz: 12,
            pitch: 'Ê Minh! Việc lớn à? Việc lớn thì phải bàn lúc no. Tao đang đói, mày hiểu ý tao không?',
            pitchEn: 'Hey Minh! What\'s the rush? Hold on — we eat first, then we talk.',
            refuse: 'Béo ôm bụng: "Đói thế này tao không nghe thấy mày nói gì cả."',
            refuseEn: 'Beo folds his arms: "No free meal? Let me think about it some more."',
            join: 'Béo quẹt mồm: "No rồi! Mà việc lớn là việc gì đấy?"',
            joinEn: 'Beo finishes his tea: "Full now — time for the big job!"',
            opts: [
              { vi: 'Được, tao bao! Ăn no rồi tính.', ok: true, reply: { vi: 'Béo kéo Minh ra quán: "Bạn tốt là phải thế! Cho hai bát, à ba bát!"', en: 'Beo drags you out at once: "See? I knew we\'d get each other."' } },
              { vi: 'Vội lắm, để hôm khác ăn.', ok: false },
              { vi: 'Mày vừa ăn xong còn gì!', ok: false },
            ],
          },
          {
            key: 'coi', name: 'Còi', color: 0x4dd0e1, dx: -30, dz: 18,
            pitch: 'Đi chứ! Nhưng tao phải được ngồi sau Béo. Nó to, ngồi sau nó không sợ gió.',
            pitchEn: 'I\'m in — but my condition is riding behind Beo. The two of them go together on one bike, keeps it simple.',
            refuse: 'Còi: "Không được ngồi sau Béo thì tao cảm lạnh mất. Tao về đây."',
            refuseEn: 'Coy: "I said behind Beo. Otherwise no thanks — I\'m heading back."',
            // code158#47: Béo và Còi đứng hai cờ cách nhau ~62m — bỏ động tác tiếp xúc
            join: 'Còi: "Ngồi sau Béo thì chuẩn rồi. Ấm thật, đi đâu cũng được."',
            joinEn: 'Coy: "Behind Beo it is — warm, out of the wind. OK with me."',
            opts: [
              { vi: 'Yên tâm, mày ngồi sau Béo.', ok: true, reply: { vi: 'Còi gật gù: "Béo nghe thấy chưa? Từ giờ mày là cái chắn gió của tao."', en: 'Coy nods: "Hear that? Behind Beo." The two of them giggle.' } },
              { vi: 'Mày ngồi sau tao, còn Béo chạy bộ theo.', ok: false },
              { vi: 'Ngồi đâu chẳng được, lắm chuyện!', ok: false },
            ],
          },
          {
            key: 'tung', name: 'Tùng Bốc Đầu', color: 0x7a4adf, dx: 16, dz: -38,
            pitch: 'Khoan! Phim nào cũng phải có tên. Phi vụ này tên là "Tuyệt đối điện ảnh". Tao đặt đấy, không được sửa!',
            pitchEn: 'Hold up. This operation needs a proper name: "Absolutely cinematic". I\'m naming it — whoever names it has a say.',
            refuse: 'Tùng Bốc Đầu: "Không có tên thì lúc lên phim người ta gọi là gì? Thôi tao không đóng nữa."',
            refuseEn: 'Tung Boc Dau: "Fine then — the operation name is coming home with me."',
            join: 'Tùng Bốc Đầu đeo kính râm vào: "Tuyệt đối điện ảnh. Đi đứng cho đẹp vào, biết đâu có người quay."',
            joinEn: 'Tung Boc Dau writes the operation name in his notebook: "Absolutely cinematic — locked, no more edits."',
            opts: [
              { vi: '"Tuyệt đối điện ảnh"! Hay quá, lấy luôn!', ok: true, reply: { vi: 'Tùng Bốc Đầu giơ ngón cái: "Đấy, có mắt nhìn đấy. Cho mày đóng vai chính, sau tao."', en: 'Tung Boc Dau gives a thumbs up: "There. Tell anyone who asks it\'s mine."' } },
              { vi: 'Tên gì cũng được, miễn là làm cho nhanh.', ok: false },
              { vi: 'Để Đại ca đặt tên cho — anh ấy là sếp mà.', ok: false },
            ],
          },
          {
            key: 'lan', name: 'Lan', color: 0xe75480, dx: -24, dz: -34,
            pitch: 'Em đi, nhưng phải có hợp đồng. Lần trước anh ký mà không đọc, xong mất cả lô đất.',
            pitchEn: 'I\'m in when there\'s a contract: who does what, how it\'s split, and nobody walks out midway. Handwritten is fine, fully signed.',
            refuse: 'Lan: "Không có hợp đồng thì em không đi. Em tin anh, nhưng em không tin trí nhớ của anh."',
            refuseEn: 'Lan: "No contract, no ride. Come back when you\'re ready to sign properly."',
            join: 'Lan gập tờ hợp đồng lại: "Em ký rồi. Em đi là vì sợ anh lạc đường thôi đấy."',
            joinEn: 'Lan folds the contract and hands it to you: "Signed. Keep your word."',
            opts: [
              { vi: 'Có hợp đồng ngay! Em viết gì anh cũng ký.', ok: true, reply: { vi: 'Lan viết thêm một dòng: "Điều 7: anh phải về an toàn." Rồi mới ký.', en: 'Lan reads every line, then signs: "I keep one copy. And you — keep your word."' } },
              { vi: 'Mình với nhau cần gì hợp đồng cho xa cách.', ok: false },
              { vi: 'Hợp đồng để sau, đi trước đã.', ok: false },
            ],
          },
        ],
      },
      success: [
        { sp: 'Đại ca', vi: 'Đủ cả rồi à? ...Đội hình này thì công an cũng không ngờ tới. Anh cũng không ngờ tới.' },
        { sp: 'Tùng Bốc Đầu', vi: '"Tuyệt đối điện ảnh"! Nhắc lại là tên tao đặt nhé.' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ rồi, đội chưa đủ người. Đại ca: "Rủ bốn đứa bạn mà cũng không xong à?"' },
      ],
      joke: 'Béo đòi ăn trước. Còi đòi ngồi sau Béo. Lan đòi hợp đồng. Tùng đòi đặt tên phim. Chưa ai hỏi vụ này là vụ gì.',
      captions: [
        CAP('Anh em tụ họp, chuẩn bị làm việc lớn 💼 (không được nói)', '@daica_hangbac', 'đã bảo xóa bài đi'),
        CAP('Đội hình trong mơ: 1 tay đua, 1 bà chủ shop, 2 đứa ăn hại.', '@beo_tahien', 'ai ăn hại'),
        CAP('Phi vụ \'Tuyệt đối điện ảnh\' chính thức bắt đầu 🎬', '@tung_bocdau', 'tên do tao đặt nhé'),
      ],
    },
    // ---- 47. Chặng Ba Đình — luật tuyệt đối: một lỗi là thua ----
    {
      id: 'ch10m47', num: 47, title: 'Chặng Ba Đình', type: 'ch10_lawful', hoso: false, needBike: true, needHelmet: true,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Điểm tập kết — khu Ba Đình', en: 'Rally point — Ba Dinh area' },
        objVi: 'Tìm Béo — điểm tập kết ở khu Ba Đình (Q để nói chuyện)',
        objEn: 'Find Beo — the rally point in the Ba Dinh area (press Q to talk)',
        spot: 'taptrung',
      },
      intro: [
        { sp: 'Béo', vi: 'Trước khi chở hàng, Đại ca bắt mình chạy thử một vòng Ba Đình. Chỗ này công an đứng dày như cây ven đường.' },
        { sp: 'Còi', vi: 'Đi đúng luật từng tí một: không vượt đèn, không phóng nhanh, đội mũ, không quệt vào ai. Sai một lần thì tha, lần thứ hai là hỏng.' },
        { sp: 'Béo', vi: 'Khó nhỉ. Mày đã bao giờ đi đúng luật chưa?' },
        { sp: 'Còi', vi: 'Có một lần rồi, ở Hàng Da ấy. Lần đấy nó bị công an tông.' },
        { sp: 'Béo', vi: 'Cứ theo bốn cổng cờ xanh mà đi. Tao với Còi ngồi sau canh cho.' },
      ],
      objective: {
        vi: 'Đi đúng luật một vòng Ba Đình, qua đủ 4 cổng cờ xanh. Vượt đèn đỏ, chạy quá 65 km/h, va chạm, không đội mũ đều là lỗi. Được sai 1 lần, sai lần thứ hai là thua.',
        en: 'Ride one legal lap of Ba Dinh, passing between all 4 green flag gates in order. Running a light, speeding, crashing or losing the helmet are faults — ONE mistake is forgiven, the second stops you.',
      },
      params: {
        // time 300s: vòng 4cp cùng tuyến cũ ~1140m (4 góc của vòng 6cp) — pace
        // đúng luật an toàn đo được 3.8-4.5 m/s ⇒ hoàn thành 257-297s.
        time: 300, maxSpd: 18, overT: 1.0, runSpd: 4, hitR: 10, minSep: 20,
        stopSpd: 0.5, stopHold: 1.2, amberGap: 8, coiAt: 20, lightR: 3,
        // 4 cổng trên vòng đường khu Ba Đình (vòng -810..-430 x -70..310) — lấy
        // 4 góc của tuyến 6cp cũ; mỗi đoạn dài 190-380m, tổng ~1140m như cũ.
        cps: [
          { dx: 0, dz: -190, vi: 'Khúc đầu Phan Đình Phùng', en: 'First bend of Phan Dinh Phung' },
          { dx: -380, dz: -190, vi: 'Góc tây bắc — sang Hoàng Diệu', en: 'NW corner — onto Hoang Dieu' },
          { dx: -380, dz: 190, vi: 'Góc tây nam', en: 'SW corner' },
          { dx: -190, dz: 190, vi: 'Về đích — giữa cạnh nam', en: 'Finish post — mid south edge' },
        ],
        // Mỗi cổng qua được là một lần dụ: chọn sai = TÍNH LỖI (còn 1 lần nữa
        // thôi đấy); chọn đúng = anh em khen. ok:true là lựa chọn đúng luật.
        tempt: [
          {
            sp: 'Thanh niên', ask: 'Mấy thanh niên rồ ga bên cạnh: "Đua không anh? Đường vắng lắm!"',
            opts: [
              { vi: '"Thôi, anh đang chở hai ông béo."', ok: true },
              { vi: '"Đua thì đua! Ai sợ ai!"', ok: false },
            ],
            good: 'Còi: "Ai béo? Nhưng mà từ chối thế là chuẩn!"',
            bad: 'Đua xe giữa phố là lỗi rồi!',
          },
          {
            sp: 'Điện thoại', ask: 'Đang chạy thì điện thoại reo. Số lạ.',
            opts: [
              { vi: 'Tấp vào lề rồi mới nghe.', ok: true },
              { vi: 'Vừa chạy vừa nghe luôn.', ok: false },
            ],
            good: 'Đầu dây bên kia: "Chào anh, anh có muốn mua đất nền không ạ?"',
            bad: 'Vừa lái xe vừa nghe điện thoại là lỗi rồi!',
          },
          {
            sp: 'Ngã tư', ask: 'Đèn đỏ, mà đường vắng tanh, chẳng có ai.',
            opts: [
              { vi: 'Vắng cũng dừng.', ok: true },
              { vi: 'Có ai đâu mà dừng, đi luôn!', ok: false },
            ],
            good: 'Còi: "May mà dừng! Anh Phong đứng ngay sau gốc cây kia kìa."',
            bad: 'Vắng thì đèn đỏ vẫn là đèn đỏ. Lỗi rồi!',
          },
        ],
      },
      success: [
        { sp: 'Béo', vi: 'Không một lỗi nào! Tao ngồi sau mà cứ tưởng lên nhầm xe người khác.' },
        { sp: 'Còi', vi: 'Anh công an ở ngã tư còn gật đầu chào mình. Tao sợ quá chào lại luôn.' },
      ],
      fail: [
        { sp: 'Béo', vi: 'Hai lỗi rồi! Đã bảo chỉ được sai một lần mà. Quay lại chạy từ đầu thôi.' },
      ],
      joke: 'Đi đúng luật tuyệt đối, để tập cho vụ phạm luật.',
      captions: [
        CAP('Đang chở đồ hiệu cùng anh em 😎', '@daica_hangbac', 'XÓA'),
        CAP('Lui Vuiton chính hãng giá tốt, nhắn em 👜', '@daica_hangbac', 'XÓA NGAY'),
        CAP('Hôm nay thằng Minh đi đúng luật, lạ lắm các bác ạ', '@anhPhong_CSKV', '👀'),
      ],
    },
    // ---- 48. Giao hàng & flex — 500 triệu là tiền truyện, KHÔNG cộng vào ví ----
    {
      id: 'ch10m48', num: 48, title: '300 cái túi hiệu', type: 'ch10_drop', hoso: false, needBike: true,
      giver: {
        name: 'Đại ca',
        short: 'Đại ca',
        where: { vi: 'Điểm lấy hàng — phía đông phố cổ', en: 'Pickup point — east Old Quarter' },
        objVi: 'Tìm Đại ca — điểm lấy hàng ở phía đông phố cổ (Q để nói chuyện)',
        objEn: 'Find Dai ca — the pickup point in the east Old Quarter (press Q to talk)',
        spot: 'layhang',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Đúng giờ đấy. 300 cái túi đây, chở qua cầu Long Biên tới kho bên kia sông.' },
        { sp: 'Minh', vi: '300 túi trên một cái xe máy ạ? ...Vâng, xe này chở cả tủ lạnh với hai con lợn rồi, chắc là được.' },
        { sp: 'Béo', vi: 'Tao với Còi ngồi sau ôm hàng cho. Mỗi đứa ôm 150 túi, nhìn như cái cây thông.' },
        { sp: 'Còi', vi: 'Xong vụ này chụp ảnh đăng Facebook nhé! Phi vụ bí mật, phải cho mọi người biết là bí mật chứ.' },
        { sp: 'Đại ca', vi: 'Anh cấm đăng Facebook! ...Cứ theo hai cột cờ xanh mà đi. Vào cua chậm thôi, túi chất cao thế kia, phóng nhanh là rơi hết. Muộn là hỏng việc đấy.' },
      ],
      objective: {
        vi: 'Chở 300 túi "Lui Vuiton" qua cầu Long Biên tới kho bên kia sông, đi theo 2 cờ xanh. Vào cua chậm thôi, nghiêng quá là rơi túi. Có 5 phút.',
        en: 'Haul 300 bags across the Long Bien bridge to the east-bank depot, passing both green marks in order (bridge foot, depot gate). Sharp turns at speed make the bag stack sway — sway too far and bags fall; the more you keep, the more praise you get. 300 seconds — late means the job is lost.',
      },
      params: {
        time: 300, hitR: 10,
        bags: 300,     // tổng số túi lúc xuất phát
        dropN: 20,     // số túi rơi mỗi lần chao nghiêng quá mức
        swayGain: 0.05, swayDecay: 0.35, swayMax: 1.0, swayWarn: 0.6,
        // Tuyến thật, mỗi mốc là MỘT nút đường đã probe bản đồ thật: điểm lấy
        // hàng (692,-308) → chân cầu (900,-160) → cổng kho (1420,-40). Đồ thị
        // không có nút nào giữa hai đầu cầu nên KHÔNG thể đặt beacon giữa cầu
        // (checkPoint của test cũng coi giữa cầu là NGẬP khi đo ở y=0) — see
        // smoke 4. VIEC: 4 mốc -> 2 mốc, thêm cơ chế chao túi theo cua.
        cps: [
          { x: 900, z: -160, vi: 'Chân cầu Long Biên, vào cua chậm thôi', en: 'Long Bien bridge foot — hug the cargo, corner slow' },
          { x: 1420, z: -40, vi: 'Cổng kho, giao hàng', en: 'East-bank depot gate — deliver' },
        ],
      },
      success: [
        { sp: 'Còi', vi: 'Giao xong rồi! 500 triệu! Tao đếm mãi mà tay vẫn run!' },
        { sp: 'Minh', vi: 'Đếm cho sướng tay thôi. Tí nữa đưa Đại ca là hết nợ, mà cũng hết tiền.' },
        { sp: 'Béo', vi: 'Hồi đầu mày còn đi giao bánh mì lấy 50 nghìn. Mà hồi đấy đêm nào mày cũng ngủ ngon nhỉ?' },
      ],
      fail: [
        { sp: 'Đại ca', vi: 'Muộn giờ, hay là rơi hết hàng rồi? Quay lại lấy hàng, chạy lại! Vào cua chậm thôi.' },
      ],
      joke: 'Anh Phong là người thả tim đầu tiên.',
      captions: [
        CAP('500 TRIỆU 💰 Đời là bể khổ, qua được bể khổ là... qua cầu Long Biên', '@anhPhong_CSKV', '❤️'),
        CAP2('Từ cuốc bánh mì 50k đến 500 triệu. Đừng bao giờ bỏ cuộc 🙏',
          { user: '@anhPhong_CSKV', text: '❤️' }, { user: '@baTu_nuocche', text: 'cháu xóa đi, xóa nhanh lên' }),
        CAP2('Tiền với tôi không còn là vấn đề 😎',
          { user: '@anhPhong_CSKV', text: '❤️' }, { user: '@daica_hangbac', text: 'mày điên à' }),
      ],
    },
    // ---- 49. Ăn mừng Tạ Hiện — đi một vòng bàn cụng ly, mỗi bạn một chuyện cũ,
    // đủ 4 ly thì cả hội chụp ảnh chung (VIEC: bỏ trò canh vạch lần thứ ba)
    {
      id: 'ch10m49', num: 49, title: 'Ăn mừng Tạ Hiện', type: 'ch10_cheer', hoso: false,
      // code46 VIEC#6: bàn nhậu 50.000₫ góp trước — ví phải có, trừ trước khi dzô
      need: 50000, fee: 50000,
      needLine: { sp: 'Béo', vi: 'Đi nhậu mà không góp, bạn bè nào chịu nổi. Kiếm năm chục đã.' },
      giver: {
        name: 'Béo', short: 'Béo',
        where: { vi: 'Quán bia — góc phố Tạ Hiện', en: 'Beer stall — Ta Hien street corner' },
        objVi: 'Tìm Béo — quán bia Tạ Hiện (Q để nói chuyện)',
        objEn: 'Find Beo — the Ta Hien beer stall (press Q to talk)',
        spot: 'quatien',
      },
      intro: [
        { sp: 'Béo', vi: 'Xong vụ cuối rồi, ăn mừng thôi! Tao đặt cái bàn to nhất Tạ Hiện, ngay mặt đường, ai đi qua cũng thấy!' },
        { sp: 'Còi', vi: 'Vừa xong phi vụ bí mật mà ngồi giữa phố à? Thôi kệ, vui đã! Đi một vòng cụng ly với từng đứa đi Minh.' },
        { sp: 'Minh', vi: 'Bốn cốc thôi nhé. Từ mai tao chạy xe ôm lại, chở khách bình thường, sống bình thường.' },
        { sp: 'Tùng Bốc Đầu', vi: 'Trong phim, đứa nào nói "từ mai sống bình thường" là sắp có chuyện đấy.' },
        { sp: 'Béo', vi: 'Nói gở! Dzô đi, có chuyện gì được chứ!' },
      ],
      objective: {
        vi: 'Đi bộ quanh bàn, tới cạnh từng người bạn rồi bấm E để cụng ly. Đủ 4 người là cả hội chụp ảnh chung. Có 2 phút.',
        en: 'Celebrate at Ta Hien: walk a lap around the table and press E beside each friend to clink a glass — each one recalls an old memory of the crew. Four clinks and the whole table takes one group photo. 120 seconds — late means the party dies.',
      },
      params: { time: 120, clinkR: 3.5 },
      success: [
        { sp: 'Tùng Bốc Đầu', vi: 'Bốn cốc không trượt cốc nào. Tuyệt đối điện ảnh!' },
        { sp: 'Tùng Bốc Đầu', vi: 'Khoan... cái anh mặc đồng phục đứng ở cửa kia, phim này tao có mời đâu nhỉ?' },
      ],
      fail: [
        { sp: 'Tùng Bốc Đầu', vi: 'Mày đi cụng ly chậm quá, bia thành nước lã rồi! Rót lại, làm lại từ đầu!' },
      ],
      joke: 'Cụng xong cốc thứ tư thì anh Phong bước vào. Quay ra, Béo với Còi đã biến mất từ lúc nào.',
      captions: [
        CAP('Ăn mừng cùng anh em 🍻 (ảnh có anh Phong đứng ở góc)', '@beo_tahien', 'tao với Còi không liên quan nhé các bác 🙏'),
        CAP('Mãi keo 🍻', '@anhPhong_CSKV', 'keo thật. Không chạy được đâu.'),
        CAP('Tối nay ai trả tiền? Không phải tôi.', '@chu_quan_tahien', 'anh công an trả à?'),
      ],
    },
    // ---- 50. Không được chạy! — rượt đuổi KHÔNG thể thoát (Q3.md): từ Tạ Hiện
    // luồn Phố Cổ ra cầu Long Biên; mọi đường đều bị chốt chặn (lạc tuyến => đồng
    // hồ gấp 3; xe chốt chặn => bắt lại chạy lại; hết giờ chặng => chạy lại).
    // Chạm chốt cuối (đầu dàn thép) rồi DỪNG im giữa cầu, giơ tay — vượt cầu là
    // thua. Anh Phong đăng hộ (opts.who); kết cục "Phòng giam" là việc của Q1.
    // Không def.reward, không addMoney, không save.
    {
      id: 'ch10m50', num: 50, title: 'Không được chạy!', type: 'ch10_chase', hoso: false, needBike: true,
      giver: {
        name: 'Tùng Bốc Đầu', short: 'Tùng',
        where: { vi: 'Quán bia — góc phố Tạ Hiện', en: 'Beer stall — Ta Hien street corner' },
        objVi: 'Tìm Tùng Bốc Đầu — quán bia Tạ Hiện (Q để nói chuyện)',
        objEn: 'Find Tung — the Ta Hien beer stall (press Q to talk)',
        spot: 'quatien',
      },
      intro: [
        { sp: 'Béo', vi: '(gọi điện) Chạy đi Minh ơi! Tao với Còi vừa thấy anh Phong là chạy rồi, giờ về tới nhà, đắp chăn rồi!' },
        { sp: 'Minh', vi: 'Sao chúng mày thấy anh Phong mà không bảo tao?' },
        { sp: 'Béo', vi: 'Tao có nháy mắt mà! Thôi chạy theo mấy lá cờ xanh, luồn phố cổ ra cầu Long Biên. Đường khác bị chặn hết rồi, đừng rẽ lung tung!' },
        { sp: 'Tùng Bốc Đầu', vi: 'Nghe tao này Minh. Phim hay là phải biết kết ở đâu. Ra tới giữa cầu thì dừng lại, giơ tay lên. Đẹp nhất là đoạn đấy.' },
        { sp: 'Tùng Bốc Đầu', vi: 'Mười lá cờ thôi! Chạy đi, anh Phong lên xe rồi kìa!' },
        { sp: 'Béo', vi: 'Mà Minh này... ba bát phở hôm trước mày bao, tao nhớ đấy. Tao sẽ vào thăm mày.' },
      ],
      objective: {
        vi: 'Chạy trốn anh Phong: đi qua đủ 10 cổng cờ xanh từ Tạ Hiện ra cầu Long Biên. Đi lạc đường thì đồng hồ chạy nhanh gấp 3. Tới giữa cầu thì DỪNG xe, giơ tay. Chạy quá cầu là thua.',
        en: 'Flee the CSGT: pass between all 10 green flag gates in order from Ta Hien out to the Long Bien bridge. At the last post, STOP and raise your hands — riding across the bridge loses it.',
      },
      params: {
        time: 300, legTime: 150, legStarts: [0, 6],
        hitR: 10, corridorR: 120, drainMul: 3, offR: 25,
        catchR: 20, coolT: 5, toastGap: 6,
        chaseSpd: 9, stopGap: 14, pdx: 62, pdz: 0,
        raiseSpd: 0.6, raiseHold: 2.5,
        deckX0: 995, deckX1: 1305, deckZ: -160, deckZR: 10,
        // Ba xe chốt chặn đậu ở nhánh phố phụ — cách tuyến ít nhất 44m: người
        // chơi đi đúng tuyến luôn an toàn, chỉ ai lạc tuyến mới bị bắt.
        cops: [{ x: 444, z: -370 }, { x: 692, z: -308 }, { x: 878, z: -122 }],
        // 10 chốt = vòng 939m đã probe bản đồ thật: từ điểm tụ họp luồn Phố Cổ
        // ra đầu dàn thép. Toạ độ tuyệt đối, đều là nút đường thật.
        cps: [
          { x: 506, z: -308, vi: 'Rẽ ra khỏi Tạ Hiện', en: 'Swerve off Ta Hien' },
          { x: 506, z: -370, vi: 'Ngõ sau phố cổ', en: 'Back alley of the Old Quarter' },
          { x: 568, z: -432, vi: 'Qua ngã tư lớn', en: 'Big crossroads — loop around' },
          { x: 630, z: -370, vi: 'Xuyên qua hai dãy phố', en: 'Cut through two blocks' },
          { x: 630, z: -246, vi: 'Ra đường lớn, tăng tốc', en: 'Onto the main road — speed up' },
          { x: 754, z: -246, vi: 'Giữa phố cổ, còi hú phía sau', en: 'Mid Old Quarter — siren behind' },
          { x: 816, z: -184, vi: 'Hết phố cổ, ra cầu Long Biên', en: 'End of the Old Quarter — toward Long Bien bridge' },
          { x: 878, z: -184, vi: 'Sắp tới chân cầu', en: 'Almost at the bridge foot — hold the line' },
          { x: 900, z: -160, vi: 'Chân cầu Long Biên, chuẩn bị lên dốc', en: 'Long Bien bridge foot — up the ramp' },
          { x: 1000, z: -160, vi: 'Giữa cầu: dừng lại, giơ tay!', en: 'Steel truss start — stop and raise your hands!' },
        ],
      },
      success: [
        { sp: 'Anh Phong', vi: 'Anh em mình quen nhau từ hôm anh tông vào xe em nhỉ. Thôi, về phường uống trà. Lần này anh mời thật.' },
        { sp: 'Béo', vi: '(nhắn tin) Minh ơi, thoát chưa? Tao để phần mày nửa cái bánh mì này.' },
      ],
      fail: [
        { sp: 'Anh Phong', vi: 'Chặn hết đường rồi em ơi, chạy làm gì cho tốn xăng.' },
        { sp: 'Tùng Bốc Đầu', vi: 'Bắt ở đây thì chưa đẹp đâu! Quay lại Tạ Hiện chạy lại đi, phải ra được tới cầu!' },
      ],
      joke: '"Anh theo em từ hôm đua xe à?" "Từ cái bánh mì đầu tiên." Anh Phong giơ hồ sơ ra, dày như cuốn từ điển.',
      captions: [
        CAP('Đã mời bạn Minh lên phường uống trà ☕', '@baTu_nuocche', 'bà biết ngay mà'),
        CAP('Không được chạy. Bạn Minh đã không chạy được.', '@tung_bocdau', 'tuyệt đối điện ảnh 😭'),
        CAP('Hồ sơ dày nhất năm 📒', '@lan_shop', 'anh vi phạm Điều 7 rồi. Em sẽ vào thăm, mang theo hợp đồng'),
      ],
    },
  ],
};

export const SPOTS = {
  // Điểm tụ họp: gốc phố Cổ, lệch tây-bắc từ tâm phố cổ (pois.oqCenter).
  hopmat: areaSpot('oqCenter', -60, -40, 'điểm tụ họp', { x: 599, z: -339 }),
  // Điểm tập kết (47): phía đông tâm quảng trường Ba Đình (pois.baDinh -620,120);
  // mặc định trùng đúng nút đường vòng đông (-430,120) — cp0 cách 190m. def là
  // toạ độ pois.baDinh để cả 3 nguồn (pois/LAYOUT/def) cho cùng một kết quả.
  taptrung: areaSpot('baDinh', 190, 0, 'điểm tập kết', { x: -620, z: 120 }),
  // Điểm lấy hàng (48): phía đông tâm phố cổ (pois.oqCenter 599,-339), offset
  // (100,40) => (699,-299); resolveSpot snap về nút đường thật (692,-308) — đã
  // probe bản đồ thật. def trùng toạ độ pois.oqCenter => cả 3 nguồn một kết quả.
  layhang: areaSpot('oqCenter', 100, 40, 'điểm lấy hàng', { x: 599, z: -339 }),
  // Quán bia Tạ Hiện (49): góc tây tâm phố cổ (pois.oqCenter 599,-339), offset
  // (-39,+39) => (560,-300) — đúng toạ độ quán bia Tạ Hiện đầu tiên trong
  // pois.trainCafes; resolveSpot snap về nút đường thật (568,-308) — đã probe
  // bản đồ thật. def trùng toạ độ pois.oqCenter => cả 3 nguồn một kết quả.
  quatien: areaSpot('oqCenter', -39, 39, 'quán bia Tạ Hiện', { x: 599, z: -339 }),
};

export const TYPES = {
  // ---- 46. Gom đội — mỗi người một điều kiện; Lan khó mời nếu ch9.saved !== 'lan'
  ch10_team: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.asking = false;
      t.joined = {};
      t.at = {};
      t.lanMad = false;
      const taken = [];
      const bs = K.kerb(spot);   // điểm gom đội: vỉa hè, thành viên không đứng giữa lòng đường
      t.members = P.members.map((m) => {
        const p = spreadPoint(bs.x + m.dx, bs.z + m.dz, P.sep, taken, K);
        taken.push(p);
        K.addProp(K.makeNpc(m.color, null, m.name || m.sp), p.x, p.z);
        return {
          key: m.key, name: m.name, x: p.x, z: p.z,
          pitch: m.pitch, refuse: m.refuse, refuseEn: m.refuseEn,
          join: m.join, joinEn: m.joinEn, opts: m.opts,
        };
      });
      K.setBeacon(t.members.map((m) => ({ x: m.x, z: m.z, color: K.KIT.uiGold, h: 14 })));
      K.toast('Gom đội cho phi vụ cuối: 4 lá cờ vàng — Béo, Còi, Tùng Bốc Đầu, Lan. Tới gần từng người rồi bấm Q để nói chuyện. Mỗi người đòi một thứ, nói đúng ý thì họ mới đi.',
        'Recruit the team for the last job: 4 golden flags — Beo, Coy, Tung Boc Dau, Lan. Approach each and press Q to talk; each has one condition — pick the right line to recruit.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.asking) return; // thoại đang mở: đồng hồ đứng
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      for (const m of st.members) {
        if (st.joined[m.key]) continue;
        const d = K.dist(m.x, m.z);
        if (d > 10) { st.at[m.key] = false; continue; }
        if (d <= P.talkR && !st.at[m.key]) {
          st.at[m.key] = true;
          memAsk(st, def, m, K);
          return;
        }
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const n = Object.keys(st.joined).length;
      const t = Math.max(0, Math.ceil(st.time));
      return en
        ? { prog: 'Team ' + n + '/4 · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Gom đội ' + n + '/4 · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
  // ---- 47. Chặng Ba Đình — luật tuyệt đối: đèn, tốc độ, mũ, va chạm (một lỗi = thua)
  // LOI #56: Béo & Còi là pax rig thật ngồi sau xe (đón ở điểm tập kết, đồng hồ
  // đóng băng tới khi cả hai ngồi yên vị); gag đi đường của họ vẫn là toast.
  // Headless => không pax, nhiệm vụ chạy đúng hành vi cũ.
  ch10_lawful: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.i = 0;
      t.won = false;
      t.posted = false;
      t.strikes = 0;   // luật hai lần: sai 1 lần được tha, sai lần 2 là thua
      t.redOk = true;  // đã qua một nhịp đèn không đỏ => vượt đèn mới tính lỗi tiếp
      t.over = 0;      // thời gian vượt tốc độ liên tục
      t.stopT = 0;     // thời gian dừng đứng yên ở đèn vàng (gag của Béo)
      t.gagBeo = false;
      t.gagCoi = false;
      t.amberT = -99;  // throttle toast đèn vàng
      t.hintT = -99;   // throttle toast "đang đi bộ"
      const pl = K.ctx && K.ctx.player && K.ctx.player.state;
      t.hadHelmet = !!(pl && pl.helmet);
      if (pl) pl.helmet = true; // luật chặng: tự động lên mũ; tuột ra giữa chừng là thua
      // code46 VIEC#7: chưa có mũ thì nhắc trước khi bắt đầu (game không có phím đội
      // mũ — mũ là đồ mua ở tiệm; chặng này luật bắt nên Minh tự đội theo)
      if (pl && !t.hadHelmet) K.toast('Luật chặng Ba Đình: bắt buộc đội mũ bảo hiểm. Minh đã đội sẵn theo luật chặng.', 'Helmet is mandatory on this run — Minh straps on per stage rules.', '#ffd166');
      const imp = K.ctx && K.ctx.state && K.ctx.state.impact;
      t.lastImp = imp ? imp.t : -1; // DOT2 bài học 3: ghi mốc ban đầu, không phạt va chạm từ trước
      const taken = [];
      // spreadPoint trả object {x,z} mới — giữ lại tên chốt (vi/en) cho toast tiến trình
      t.cps = P.cps.map((c) => Object.assign(
        spreadPoint(spot.x + c.dx, spot.z + c.dz, P.minSep, taken, K), { vi: c.vi, en: c.en }));
      // LOI #56: beacon đón vàng ở điểm tập kết; đủ cặp mới về chốt 1 (crewGate)
      t.crewIn = false;
      t.crewNag = null;
      const bs = K.kerb(spot);   // điểm đón crew: vỉa hè (chốt cua-rơ giữa đường là cố ý, giữ nguyên)
      if (spawnCrew(t, bs, K)) {
        K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 16, label: 'Đón Béo & Còi' }]);
        K.toast('Béo với Còi đang đợi, dừng xe sát lại cho hai đứa trèo lên.',
          'Beo and Coy wait at the pickup — stop close so they climb on behind you.', '#ffd166');
      } else {
        K.setBeacon([{ x: t.cps[0].x, z: t.cps[0].z, color: K.KIT.uiGreen, h: 16 }]);
      }
      K.toast('Đi đúng luật qua 4 cổng cờ xanh: không vượt đèn đỏ, dưới 65 km/h, đội mũ, không va chạm. Chỉ được sai 1 lần.',
        'Ba Dinh run — obey the lights, under 65 km/h, helmet on, no collisions. ONE mistake is forgiven, the second stops you. Pass between all 4 green flag gates in order.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.won) return; // thoại đang mở: luật không phán nữa (khung cũng pause đồng hồ)
      // LOI #56: đóng băng đồng hồ + luật cho tới khi Béo & Còi ngồi sau đủ
      if (!crewGate(h, st, K,
        'Chưa đón Béo với Còi! Dừng xe sát lại cho hai đứa trèo lên đã!',
        'Beo and Coy are not aboard yet — stop close so they climb on!',
        () => {
          K.setBeacon([{ x: st.cps[0].x, z: st.cps[0].z, color: K.KIT.uiGreen, h: 16, gate: true }]);
          K.toast('Béo với Còi lên xe rồi, cái xe lún hẳn xuống. Xuất phát!', 'Beo and Coy are aboard — roll out!', '#8aff6a');
        })) return;
      const P = def.params;
      st.time -= h;
      // code160: hết giờ ≠ sai 2 lỗi — thoại riêng cho hết giờ
      if (st.time <= 0) { st.time = 0; K.fail([{ sp: 'Béo', vi: 'Hết giờ rồi! Đại ca mà thấy xe về chậm thì toi. Chạy lại từ đầu thôi.' }]); return; }
      // Mũ: tuột ra là lỗi — lần 1 tự đội lại được tha, lần 2 thua
      const pl = K.ctx && K.ctx.player && K.ctx.player.state;
      if (pl && pl.helmet === false) {
        if (!lawStrike(st, K, 'Không đội mũ!', 'Helmet off!')) pl.helmet = true;
        return;
      }
      // Va chạm: ctx.state.impact.t đổi giá trị = có va chạm mới (pattern baseline của ch4)
      // LOI #53: impact mang fault 'npc' = xe NPC đâm vào mình (25_traffic.js so
      // vận tốc xe NPC với vận tốc mình trên pháp tuyến va chạm — chỉ gọi là
      // lỗi NPC khi xe NPC áp sát mình). Va chạm do lỗi NPC không làm thua
      // chặng, nhưng vẫn phải tiêu thụ mốc lastImp để (a) impact 'npc' cũ
      // không re-fire mỗi tick và (b) va chạm do mình gây ra sau đó vẫn bị
      // phạt đúng. Fault mặc định là 'player' — mọi đường ghi impact khác
      // (xe đỗ, tường, tàu, người đi bộ) giữ nguyên hành vi cũ.
      const imp = K.ctx && K.ctx.state && K.ctx.state.impact;
      if (imp && imp.t !== st.lastImp) {
        st.lastImp = imp.t;
        // VIEC 2026-12-26: va quẹt dưới 10 km/h không tính lỗi (imp.speed là m/s)
        if (imp.speed !== undefined && imp.speed < 10 / 3.6) { /* graze: bỏ qua */ }
        else if (imp.fault !== 'npc') { lawStrike(st, K, 'Va chạm xe!', 'Crashed!'); return; }
      }
      const sp = K.speed();
      // Tốc độ: vượt 65 km/h (18 m/s) liên tục quá P.overT giây là LỖI; lần 2 thua.
      // Reset đồng hồ sau lần 1 — cứ giữ nguyên tốc độ quá mức là dính lỗi tiếp
      if (sp > P.maxSpd) {
        st.over += h;
        if (st.over >= P.overT) {
          if (lawStrike(st, K, 'Chạy quá tốc độ!', 'Speeding!')) return;
          st.over = 0;
        }
      } else st.over = 0;
      // Đèn: ĐỎ mà vẫn chạy (>= P.runSpd) là LỖI; mỗi nhịp đèn chỉ tính một lần
      const col = lightState(K, K.px(), K.pz(), P.lightR);
      if (col === 'red') {
        if (sp >= P.runSpd && st.redOk) {
          st.redOk = false;
          if (lawStrike(st, K, 'Vượt đèn đỏ!', 'Ran a red light!')) return;
        }
      } else st.redOk = true;
      if (col === 'amber') {
        // Dừng đứng yên ở đèn vàng đủ lâu => gag Béo nguyên văn (một lần duy nhất)
        if (sp <= P.stopSpd) {
          st.stopT += h;
          if (!st.gagBeo && st.stopT >= P.stopHold) {
            st.gagBeo = true;
            K.toast('Béo: "Mày ốm à? Bình thường mày có thế đâu."', 'Beo: "Yo, this is not you, man."', '#ffd166');
          }
        } else st.stopT = 0;
        if (st.t - st.amberT > P.amberGap) {
          st.amberT = st.t;
          K.toast('Đèn vàng rồi, đi chậm lại, đừng cố vượt.', 'Amber light — ease off the throttle, no need to rush.', '#ffd166');
        }
      } else st.stopT = 0;
      // Gag Còi: mở túi ra xem mác (một lần, sau P.coiAt giây)
      if (!st.gagCoi && st.t >= P.coiAt) {
        st.gagCoi = true;
        K.toast('Còi mở túi ra xem: mác "Lui Vuiton".', 'Coy opens the bag to check: a "Lui Vuiton" tag.', '#ffd166');
      }
      // Tiến trình: chốt chỉ tính khi ĐANG trên xe máy (DOT2 bài học 5);
      // tụt xe giữa chừng = toast gợi ý (pattern ch2), không phạt, đồng hồ vẫn chạy.
      const cp = st.cps[st.i];
      if (!cp || K.dist(cp.x, cp.z) > P.hitR) return;
      if (!K.onScooter()) {
        if (st.t - st.hintT > 4) {
          st.hintT = st.t;
          K.toast('Phải đi xe tới mới được tính. Béo với Còi đang ngồi đợi trên xe kìa!',
            'At the checkpoint — but on foot. Get on the bike, Beo and Coy are waiting for you to roll on.', '#ffd166');
        }
        return;
      }
      st.i++;
      if (st.i >= st.cps.length) { lawWin(st, def, K); return; }
      K.toast('(' + st.i + '/' + P.cps.length + ') ' + cp.vi + ', đúng luật!',
        '(' + st.i + '/' + P.cps.length + ') ' + cp.en + ' — by the book!', '#8aff6a');
      const nx = st.cps[st.i];
      K.setBeacon([{ x: nx.x, z: nx.z, color: K.KIT.uiGreen, h: 16, gate: true }]);
      // Dụ sau mỗi cổng qua được: chọn đúng luật được khen, chọn sai = TÍNH LỖI
      // (luật hai lần của lawStrike). st.optsNow để auto-pilot đọc lựa chọn.
      const tp = P.tempt && P.tempt[st.i - 1];
      if (tp) {
        st.optsNow = tp.opts;
        K.talk([{ sp: tp.sp, vi: tp.ask }], {
          choices: tp.opts,
          onPick: (c) => {
            st.optsNow = null;
            if (c && c.ok) K.toast(tp.good, 'By the book — the crew approves.', '#8aff6a');
            else lawStrike(st, K, tp.bad, 'Broke the rules of the run!');
          },
        });
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const n = Math.min(st.i, P.cps.length);
      const t = Math.max(0, Math.ceil(st.time));
      const sk = st.strikes || 0;
      return en
        ? { prog: 'Lawful ' + n + '/' + P.cps.length + ' · faults ' + sk + '/1 · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Đúng luật ' + n + '/' + P.cps.length + ' · lỗi ' + sk + '/1 · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st);
      const pl = K.ctx && K.ctx.player && K.ctx.player.state;
      if (pl && st.hadHelmet !== undefined) pl.helmet = st.hadHelmet; // khôi phục khi thắng lẫn thua
    },
  },
  // ---- 48. Giao hàng & flex — chở hàng qua cầu Long Biên, phong bì 500 triệu là
  // tiền truyện (KHÔNG def.reward, KHÔNG addMoney). Mốc là toạ độ NÚT THẬT của bản
  // đồ (params.cps xé ra trực tiếp, không snap — chúng đã đúng nút); đi bộ tới
  // mốc chỉ bị gợi ý lên xe (pattern 47), hết 300s là trễ hẹn => thua.
  ch10_drop: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.i = 0;
      t.won = false;
      t.posted = false;
      t.hintT = -99; // throttle toast "đang đi bộ"
      t.cps = P.cps.map((c) => ({ x: c.x, z: c.z, vi: c.vi, en: c.en }));
      if (K.receiver) K.receiver(t.cps[t.cps.length - 1], 'Thủ kho', 0x3f5f8f);
      // LOI #56: Béo & Còi ngồi sau ôm hàng — beacon đón vàng trước, đủ cặp mới
      // về mốc 1 (crewGate). Headless => beacon mốc 1 như cũ.
      t.crewIn = false;
      t.crewNag = null;
      // VIEC: chồng túi chao nghiêng theo cua — nghiêng quá thì rơi túi
      t.left = P.bags;   // túi còn giữ được
      t.tree = bagTree(K);
      t.sway = 0;
      t.prevH = null;    // heading lượt trước để tính độ cua
      t.warned = false;  // toast cảnh báo chao nghiêng (một lần mỗi chặng)
      const bs = K.kerb(spot);   // điểm đón crew: vỉa hè (mốc giao hàng giữa đường/cầu là cố ý, giữ nguyên)
      if (spawnCrew(t, bs, K)) {
        K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 16, label: 'Đón Béo & Còi' }]);
        K.toast('Béo với Còi đang ôm hàng đợi, dừng xe sát lại cho hai đứa trèo lên.',
          'Beo and Coy wait to ride with the cargo — stop close so they climb on first.', '#ffd166');
      } else {
        K.setBeacon([{ x: t.cps[0].x, z: t.cps[0].z, color: K.KIT.uiGreen, h: 16 }]);
      }
      K.toast('Chở 300 túi theo 2 cờ xanh qua cầu Long Biên. Vào cua chậm thôi kẻo rơi túi!',
        'Delivery: 300 "Lui Vuiton" bags — pass the 2 green marks across Long Bien bridge to the depot gate. Sharp turns tilt the stack and drop bags.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.won) return; // thoại đang mở: không phán nữa (khung cũng pause đồng hồ)
      bagTick(st, def.params, K, h);
      // LOI #56: đóng băng đồng hồ 300s cho tới khi Béo & Còi ngồi sau đủ
      if (!crewGate(h, st, K,
        'Chưa đón Béo với Còi! Hàng ở chỗ hai đứa nó hết đấy!',
        'Beo and Coy are not aboard — stop close so they climb on with the cargo!',
        () => {
          K.setBeacon([{ x: st.cps[0].x, z: st.cps[0].z, color: K.KIT.uiGreen, h: 16 }]);
          K.toast('Đủ người, đủ 300 túi rồi. Đi theo cờ xanh, vào cua chậm thôi.',
            'Crew complete — 300 bags intact, pass the 2 green marks. Corner slow.', '#8aff6a');
        })) return;
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      // VIEC: chồng túi chao nghiêng theo cua. |đổi heading| × tốc độ × gain tích
      // tụ, trôi dần theo thời gian; quá ngưỡng => rơi P.dropN túi. Cua chậm,
      // chạy thẳng thì không bao giờ rơi — người mới cũng hiểu sau lần cảnh báo đầu.
      const plh = K.ctx && K.ctx.player && K.ctx.player.state ? K.ctx.player.state.heading || 0 : 0;
      if (st.prevH === null) st.prevH = plh;
      let dh = plh - st.prevH;
      st.prevH = plh;
      if (dh > Math.PI) dh -= 2 * Math.PI;
      else if (dh < -Math.PI) dh += 2 * Math.PI;
      st.sway = Math.max(0, st.sway + Math.abs(dh) * K.speed() * P.swayGain - P.swayDecay * h);
      if (st.sway >= P.swayMax) {
        st.sway = 0;
        st.left = Math.max(0, st.left - P.dropN);
        bagSpill(st, K);
        K.toast('Nghiêng quá! Rơi ' + P.dropN + ' túi rồi, còn ' + st.left + '/' + P.bags + ' túi. Đi chậm lại!',
          'Too much tilt! ' + P.dropN + ' bags hit the road — ' + st.left + '/' + P.bags + ' left. Ease into the corners!', '#ff4d6d');
        if (st.left <= 0) {
          K.toast('Rơi sạch 300 túi rồi! Còn mặt mũi nào gặp Đại ca nữa.',
            'All 300 bags gone — there is no face left to show Dai ca.', '#ff4d6d');
          K.fail();
          return;
        }
      } else if (!st.warned && st.sway >= P.swayWarn) {
        st.warned = true;
        K.toast('Chồng túi nghiêng rồi! Đi chậm lại!',
          'The bag stack is tilting! Ease off and widen your line.', '#ffd166');
      }
      const cp = st.cps[st.i];
      if (!cp || K.dist(cp.x, cp.z) > P.hitR) return;
      if (!K.onScooter()) {
        if (st.t - st.hintT > 4) {
          st.hintT = st.t;
          K.toast('Đi bộ thì vác sao nổi 300 túi? Lên xe đã!',
            'At the marker — but on foot with 300 bags? Get on the bike first.', '#ffd166');
        }
        return;
      }
      st.i++;
      if (st.i >= st.cps.length) { dropWin(st, def, K); return; }
      K.toast('(' + st.i + '/' + P.cps.length + ') ' + cp.vi + ': còn ' + st.left + '/' + P.bags + ' túi!',
        '(' + st.i + '/' + P.cps.length + ') ' + cp.en + ': ' + st.left + '/' + P.bags + ' bags left!', '#8aff6a');
      const nx = st.cps[st.i];
      K.setBeacon([{ x: nx.x, z: nx.z, color: K.KIT.uiGreen, h: 16 }]);
    },
    hud(st, def, en) {
      const P = def.params;
      const n = Math.min(st.i, P.cps.length);
      const t = Math.max(0, Math.ceil(st.time));
      const sway = st.sway >= P.swayWarn ? ' · hàng chao!' : '';
      return en
        ? { prog: 'Delivery ' + n + '/' + P.cps.length + ' · ' + st.left + ' bags · ' + t + 's left' + sway, bar: Math.max(0, st.time / P.time) }
        : { prog: 'Giao hàng ' + n + '/' + P.cps.length + ' · còn ' + st.left + ' túi · ' + t + ' giây' + sway, bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      if (st.tree) { unprop(st.tree); st.tree.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); st.tree = null; }
      clearMine(st);
    },
  },
  // ---- 49. Ăn mừng Tạ Hiện — dzô theo nhịp: beacon nhấp XANH/ĐỎ theo pha;
  // đứng trong talkR quanh bàn, tới nhịp thì giữ im để cạch ly; sai nhịp (hold
  // tụt 2×) hoặc rời bàn (hold về 0) là ly đó tính lại. Đủ 4 ly => anh Phong
  // bước vào + K.succeed() thường (màn Phây của khung chọn caption, như 46).
  ch10_cheer: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.n = 0;
      t.done = [false, false, false, false];
      t.hintT = -99;
      const bs = K.kerb(spot);   // bàn nhậu + crew: vỉa hè, không giữa lòng đường
      t.tx = bs.x;
      t.tz = bs.z;
      // Bàn bia: geometry chung (SH) => track st.mine, KHÔNG K.addProp. Hội
      // nhóm: NPC geometry mới mỗi lần => K.addProp cho khung dọn (cleanupMission).
      const gy = groundAt(K, bs.x, bs.z);
      placeMine(t, K, cylM(K, 0x8a5a2b, 1.5, 0.85, bs.x, gy + 0.43, bs.z));
      // Mỗi bạn mang theo MỘT kỷ niệm canon để kể khi cụng ly (xem clinkOne).
      const crew = [
        { color: 0x4dd0e1, who: 'Còi', sp: 'Còi', mem: 'Nhớ hôm Ba Đình không? Cả đời tao chưa bao giờ dừng đèn đỏ nhiều thế.' },
        { color: 0x7a4adf, who: 'Tùng', sp: 'Tùng Bốc Đầu', mem: 'Phim này tao đặt tên đấy: "Tuyệt đối điện ảnh". Mày đóng chính, sau tao.' },
        { color: 0xe75480, who: 'Lan', sp: 'Lan', mem: 'Hợp đồng của em ghi rồi, Điều 7: anh phải về an toàn. Hôm nay tính là xong điều đấy.' },
        { color: 0xffb84d, who: 'Béo', sp: 'Béo', mem: 'Nhớ hôm mày giữ cho tao 4 cái ghế nhựa không? Hôm nay đủ người ngồi rồi đấy.' },
      ];
      const seats = roundTable(K, bs, crew.length);
      t.friends = crew.map((m, i) => ({
        who: m.who, sp: m.sp, mem: m.mem,
        prop: K.addProp(K.makeNpc(m.color, null, m.who), seats[i].x, seats[i].z),
      }));
      K.setBeacon([{ x: seats[0].x, z: seats[0].z, color: K.KIT.uiGold, h: 14 }]);
      K.toast('Đi tới cạnh từng người bạn, bấm E để cụng ly.',
        'Ta Hien celebration — walk a lap around the table and press E beside each friend to clink a glass and hear one old story. Four clinks, then the group photo.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      const P = def.params;
      st.time -= h;
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      // cụng ly chỉ tính khi đi bộ + bấm E cạnh bạn (xem key); còn ôm xe thì nhắc
      if (st.n < 4 && K.onScooter() && st.t - st.hintT > 6) {
        st.hintT = st.t;
        K.toast('Xuống xe đã, ai lại ngồi trên xe mà cụng ly.',
          'Get off the bike first — clinking with a hand on the throttle spills the glass.', '#ffd166');
      }
    },
    key(e, st, def, K) {
      if (e.code !== 'KeyE' || st.n >= 4) return false;
      const P = def.params;
      let bi = -1, bd = 1e9;
      for (let i = 0; i < st.friends.length; i++) {
        if (st.done[i]) continue;
        const f = st.friends[i];
        const d = K.dist(f.prop.position.x, f.prop.position.z);
        if (d < bd) { bd = d; bi = i; }
      }
      if (bi < 0 || bd > P.clinkR) {
        if (st.t - st.hintT > 4) {
          st.hintT = st.t;
          K.toast('Lại gần thêm chút nữa rồi bấm E.',
            'Nobody close yet — walk to the friend the beacon points at, then press E.', '#ffd166');
        }
        return false;
      }
      if (K.onScooter()) {
        K.toast('Xuống xe đã, ai lại ngồi trên xe mà cụng ly.',
          'Get off the bike first — clinking with a hand on the throttle spills the glass.', '#ffd166');
        return false;
      }
      clinkOne(st, def, K, bi);
      return true;
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      return en
        ? { prog: 'Clinks ' + st.n + '/4 · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Cụng ly ' + st.n + '/4 · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st);
    },
  },
  // ---- 50. Không được chạy! — rượt đuổi không thể thoát: 10 chốt beacon vòng
  // từ điểm tụ họp qua Phố Cổ ra cầu Long Biên (luôn trên xe máy), 3 xe chốt
  // chặn đậu ở nhánh phố phụ + xe anh Phong bám tuyến sau lưng. Pha chase: lạc
  // tuyến quá corridorR => đồng hồ chính chạy drainMul lần + toast giới hạn;
  // bị xe chốt chặn bắt (offD > offR và gần xe) / hết giờ chặng => chạy lại từ
  // chốt đầu chặng. Chạm chốt cuối => pha giơ tay: hết beacon, dừng im trên
  // deck P.raiseHold giây => thắng; vượt qua cầu => thua. Xe chốt + xe anh
  // Phong: K.addProp (khung dọn bằng clearProps) — không gì phải track st.mine.
  ch10_chase: {
    init(t, def, spot, K) {
      const P = def.params;
      t.mine = [];
      t.time = P.time;
      t.legT = P.legTime;
      t.leg = 0;
      t.i = 0;
      t.phase = 'chase';
      t.won = false;
      t.posted = false;
      t.hold = 0;
      t.offD = 0;
      t.coolUntil = -99; // sau khi bị bắt: P.coolT giây không bắt lại lần nữa
      t.hintT = -99;     // throttle toast "đang đi bộ"
      t.corT = -99;      // throttle toast "lạc tuyến"
      t.cps = P.cps.map((c) => ({ x: c.x, z: c.z, vi: c.vi, en: c.en }));
      // Tuyến = điểm tụ họp -> 10 chốt -> giữa mặt cầu (để xe anh Phong bám lên
      // hết cầu; phán "lạc tuyến" dùng chính polyline này).
      t.route = [{ x: spot.x, z: spot.z }].concat(t.cps, [{ x: (P.deckX0 + P.deckX1) / 2, z: P.deckZ }]);
      t.cum = [0];
      for (let i = 1; i < t.route.length; i++) t.cum.push(t.cum[i - 1] + dpt(t.route[i - 1], t.route[i]));
      // Xe chốt chặn: "mọi đường đều bị chặn" (nguyên văn kịch bản §50).
      for (const c of P.cops) K.addProp(K.makePoliceCar(), c.x, c.z);
      // Xe anh Phong: khởi đầu cách điểm tụ họp P.pdx mét, bám tuyến P.chaseSpd
      // m/s, dừng cách người chơi P.stopGap mét. CHỈ HÌNH ẢNH — không ai bị
      // xe anh Phong bắt (tránh kẹt cứng khi chơi thật trên bản đồ).
      t.phongCar = K.addProp(K.makePoliceCar(), spot.x + P.pdx, spot.z + P.pdz);
      K.setBeacon([{ x: t.cps[0].x, z: t.cps[0].z, color: K.KIT.uiGreen, h: 16, gate: true }]);
      K.toast('Chạy theo 10 cổng cờ xanh, từ Tạ Hiện ra cầu Long Biên. Đừng xuống xe, đừng đi lạc: lạc xa quá là đồng hồ chạy nhanh gấp 3. Tới giữa cầu thì dừng xe, giơ tay.',
        'Max wanted: from Ta Hien through the Old Quarter out to Long Bien bridge — pass between the 10 green flag gates in order, staying on the bike. Every way out is blocked: straying more than 120m from the route triples the clock, and each leg gets its own 150 seconds. The last post is the steel truss start: stop still mid-bridge and raise your hands — do not ride across, there is no escape.', '#ffd166');
    },
    tick(h, st, def, K) {
      if (K.dead()) return;
      if (st.won) return; // thoại đang mở: luật không phán nữa (khung cũng đóng băng đồng hồ)
      const P = def.params;
      const px = K.px(), pz = K.pz();
      const np = nearestOnRoute(st.route, st.cum, px, pz);
      st.offD = np.d;
      // Đồng hồ chính luôn chạy; pha rượt đuổi mà lạc tuyến => chạy gấp P.drainMul
      // lần — "mọi đường đều bị chặn", không thể lang thang khỏi tuyến. Pha
      // giơ tay: không nhân (đồng hồ chính là áp lực cuối cùng).
      const offRoute = st.phase === 'chase' && st.offD > P.corridorR;
      st.time -= h * (offRoute ? P.drainMul : 1);
      if (st.time <= 0) { st.time = 0; K.fail(); return; }
      if (offRoute && st.t - st.corT > P.toastGap) {
        st.corT = st.t;
        K.toast('⛔ Đường này bị chặn rồi! Quay lại chỗ lá cờ xanh mau, đang mất giờ gấp 3!',
          '⛔ Every way out is blocked — get back on the route before the clock eats you up!', '#ff4d6d');
      }
      // Xe anh Phong bám polyline, luôn cập nhật cả khi đang pha giơ tay.
      const car = st.phongCar;
      const tp = pointAt(st.route, st.cum, np.prog - P.stopGap);
      const dx = tp.x - car.position.x, dz = tp.z - car.position.z;
      const dd = Math.hypot(dx, dz);
      if (dd > 1e-4) {
        const mv = Math.min(P.chaseSpd * h, dd);
        car.position.x += (dx / dd) * mv;
        car.position.z += (dz / dd) * mv;
      }
      car.position.y = groundAt(K, car.position.x, car.position.z);
      if (st.phase === 'chase') {
        // Đồng hồ chặng: hết giờ => chốt chặn kéo về chốt đầu chặng.
        st.legT -= h;
        if (st.legT <= 0) { chaseCatch(st, def, K, '⏱ Chậm quá, bị chặn lại rồi!'); return; }
        // Xe chốt chặn: chỉ bắt người đã rời tuyến (offD > offR) và vào gần xe
        // trong catchR — người đi đúng tuyến luôn an toàn (xe cách tuyến >= 44m).
        if (st.t >= st.coolUntil) {
          for (const c of P.cops) {
            if (Math.hypot(px - c.x, pz - c.z) < P.catchR && st.offD > P.offR) {
              st.coolUntil = st.t + P.coolT;
              chaseCatch(st, def, K, '⛔ Đâm vào xe chặn đường rồi!');
              return;
            }
          }
        }
        // Chốt: phải đang trên xe máy (cuộc rượt đuổi là trên xe — đi bộ chỉ được gợi ý).
        const cp = st.cps[st.i];
        if (K.dist(cp.x, cp.z) <= P.hitR) {
          if (!K.onScooter()) {
            if (st.t - st.hintT > 4) {
              st.hintT = st.t;
              K.toast('Chạy bộ thì sao thoát được! Lên xe mau, anh Phong tới sát rồi!',
                'At the checkpoint — but on foot. Get on the bike, the police are right on your tail!', '#ffd166');
            }
            return;
          }
          st.i++;
          if (st.i >= st.cps.length) { chaseRaise(st, def, K); return; }
          K.toast('(' + st.i + '/' + st.cps.length + ') ' + cp.vi + ', thoát rồi!',
            '(' + st.i + '/' + st.cps.length + ') ' + cp.en + ' — clean escape!', '#8aff6a');
          const leg = legOf(st.i, P);
          if (leg !== st.leg) { st.leg = leg; st.legT = P.legTime; } // chặng mới: đồng hồ chặng đặt lại
          const nx = st.cps[st.i];
          // VIEC 2026-12-26: chốt giữa cầu (dàn thép, mốc cuối) = vạch sơn
          const lastM = st.i >= st.cps.length - 1;
          K.setBeacon([{ x: nx.x, z: nx.z, color: K.KIT.uiGreen, h: 16, gate: !lastM, paint: lastM }]);
        }
      } else {
        // Pha giơ tay: vượt qua cầu là hết đường chạy => thua (nguyên văn: rượt
        // đuổi không thể thoát). Quay lại phía điểm tụ họp không phạt — đồng hồ
        // chính vẫn đang chạy mòn.
        if (px > P.deckX1 + 20) {
          lawFail(K, '🚨 Chạy quá cầu mất rồi. Tùng Bốc Đầu: "Đã bảo dừng giữa cầu mà! Quay lại đoạn đấy!"',
            '🚨 You crossed the bridge — the police pull over: "Let it go. That\'s a wrap!"');
          return;
        }
        // Dừng giữa cầu: trong vùng deck + gần như đứng im => đếm P.raiseHold giây giơ tay.
        const inDeck = px >= P.deckX0 && px <= P.deckX1 && Math.abs(pz - P.deckZ) <= P.deckZR;
        if (inDeck && K.speed() < P.raiseSpd) {
          st.hold += h;
          if (st.hold >= P.raiseHold) { chaseWin(st, def, K); return; }
        } else {
          st.hold = 0;
        }
      }
    },
    hud(st, def, en) {
      const P = def.params;
      const t = Math.max(0, Math.ceil(st.time));
      if (st.phase === 'raise') {
        return en
          ? { prog: 'Hands up — hold still ' + st.hold.toFixed(1) + '/' + P.raiseHold + 's · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
          : { prog: 'Giơ tay — giữ im ' + st.hold.toFixed(1) + '/' + P.raiseHold + 's · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
      }
      const n = Math.min(st.i, P.cps.length);
      return en
        ? { prog: 'Chase ' + n + '/' + P.cps.length + ' · ' + t + 's left', bar: Math.max(0, st.time / P.time) }
        : { prog: 'Rượt đuổi ' + n + '/' + P.cps.length + ' · còn ' + t + ' giây', bar: Math.max(0, st.time / P.time) };
    },
    end(st, def, K) {
      clearMine(st); // xe chốt + xe anh Phong: khung dọn bằng clearProps
    },
  },
};
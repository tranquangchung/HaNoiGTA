// src/addons/story_ch8.js
// Chương 8 — Giang hồ là bể thính (nhiệm vụ 36–40). File SẠCH: không import gì cả —
// mọi thứ lấy từ K (toolkit do khung story.js cấp). Xem CHUNG.md cho hợp đồng chương.
// Đạo cụ (camera rig, NPC đầu hói, cổng làng, chó, vệt đinh, xe vá) đều dùng geometry
// MỚI mỗi lần tạo nên đăng ký qua K.addProp được (khung tự dispose khi kết thúc nhiệm vụ).
// Nhiệm vụ nào có loại riêng (dog/nails) thì tự gọi K.hoso(vi, en, kind) trước khi
// succeed và KHÔNG đặt def.hoso (tránh ghi trùng 'story').
//
// Ghi chú thiết kế:
// - m36 (live): người xem 0..100, tụt dần theo thời gian; sự kiện theo đồng hồ, chọn
//   câu trả lời (xáo trộn thứ tự phương án khi bắn sự kiện — DOT2 bài học 1).
// - m37 (giữ mặt nghiêm): thanh căng 0..1; sự kiện theo CỬA -progress (chắn hơn đồng
//   hồ vì tuyến đường ngắn, người chơi có thể tới sớm/muộn).
// - m38 (Đại ca): thuần hội thoại; từ chối thì hỏi lại, từ chối quá maxDecline lần là
//   mất cơ hội (fail nhưng nhiệm vụ thử lại được).
// - m39 (chó): mượn chó ở làng ven đô, dân làng cầm dép đuổi; chạm nhau thì hội thoại
//   thoát; về tới cổng làng là xong, ghi sổ loại 'dog'.
// - m40 (rải đinh): rải 4 điểm trong con ngõ, rời đi, tự cán đinh của mình rồi dắt bộ
//   tới tiệm vá; ghi sổ loại 'nails'. Không có nhánh thua (như m33/m34 chương 7).

// ------------------------------------------------------------------ helper chung
function dpt(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }
function vehOf(K) { const ps = K.ctx && K.ctx.player && K.ctx.player.state; return ps && ps.vehicle ? ps.vehicle : null; }
function ridingOf(K) { const ps = K.ctx && K.ctx.player && K.ctx.player.state; return !!(ps && ps.vehicle && !ps.onFoot); }
function steerOf(K) { const v = vehOf(K); return v && v.state ? v.state.steer || 0 : 0; }
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  return arr;
}
// Nhiệm vụ cần ngồi trên xe: kêu nhắc theo cooldown, trả về true khi đang đi bộ.
function rideNag(K, st, h, vi, en, cd) {
  if (ridingOf(K)) return false;
  st.nagCd = (st.nagCd || 0) - h;
  if (st.nagCd <= 0) { st.nagCd = cd || 5; K.toast(vi, en, '#ffd166'); }
  return true;
}
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

// ------------------------------------------------------------------ đạo cụ m36: camera rig + Tùng Xích đầu hói
function cameraRig(K) {
  const T = K.THREE;
  const g = new T.Group();
  const dark = new T.MeshLambertMaterial({ color: 0x2a2d31 });
  const gold = new T.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.4 });
  const leg = new T.BoxGeometry(0.08, 1.6, 0.08);
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(leg, dark);
    const a = (i / 3) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.45, 0.8, Math.sin(a) * 0.45);
    m.rotation.z = Math.cos(a) * 0.35; m.rotation.x = -Math.sin(a) * 0.35;
    g.add(m);
  }
  const cam = new T.Mesh(new T.BoxGeometry(0.3, 0.22, 0.16), dark);
  cam.position.set(0, 1.72, 0); g.add(cam);
  const ring = new T.Mesh(new T.CircleGeometry(0.3, 16), gold);
  ring.position.set(0, 1.72, 0.12); g.add(ring);
  return g;
}
function baldNpc(K) {
  const T = K.THREE;
  const g = new T.Group();
  const skin = new T.MeshLambertMaterial({ color: (K.KIT && K.KIT.skin) || 0xe8b48c });
  // Đầu hói nhưng không được to hơn thân: tỉ lệ đầu/thân ~0.75 như makeNpc của khung.
  const head = new T.Mesh(new T.SphereGeometry(0.16, 12, 10), skin);
  head.position.set(0, 1.56, 0); g.add(head);
  const torso = new T.Mesh(new T.BoxGeometry(0.42, 0.6, 0.26), new T.MeshLambertMaterial({ color: 0x3ad5a0 }));
  torso.position.set(0, 1.1, 0); g.add(torso);
  const legs = new T.Mesh(new T.BoxGeometry(0.3, 0.8, 0.24), new T.MeshLambertMaterial({ color: 0x33507a }));
  legs.position.set(0, 0.4, 0); g.add(legs);
  const chain = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.03, 12), new T.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.5 }));
  chain.rotation.x = Math.PI / 2; chain.position.set(0, 1.32, 0.14); g.add(chain);
  return g;
}

// ------------------------------------------------------------------ nhiệm vụ 36 — live nước thần kỳ
// Sự kiện live: mỗi sự kiện 1 thoại + 3 phương án (xáo trộn khi bắn). delta người xem:
// tốt +16..+20, tạm +4..+6, tệ -14..-20. Người xem tụt dần 1.1%/s ngay cả lúc không
// hội thoại — giữ nhanh tay.
const LIVE_REACT = {
  good: { vi: '💬 Người xem tăng vọt — comment dồn tới liên tục!', en: 'Viewers surge — comments flooding!' },
  meh: { vi: '💬 Vài người ở lại, vài người bấm đi...', en: 'Some stay, some leave...' },
  bad: { vi: '💬 "Bỏ live thôi anh..." — người xem tụt', en: '"Leaving the stream..." — viewers drop' },
};
const LIVE_EVENTS = [
  {
    id: 'moodong',
    lines: [
      { sp: 'Comment', vi: '"Theo dõi kênh đi anh! Kênh bao giờ mới live lại?"' },
      { sp: 'Tùng Xích', vi: 'Có người hỏi kìa. Mở màn phải giữ chân người xem đã — em chọn câu đi.' },
    ],
    choices: [
      { tone: 'good', delta: 16, vi: '"Anh em! Hôm nay hợp tác với giang hồ mạng 200k người theo dõi — bấm theo dõi đi, nước thần kỳ sắp mở nắp!"' },
      { tone: 'meh', delta: 5, vi: '"Vâng live đây, để tôi mở máy đã... xong... xong rồi"' },
      { tone: 'bad', delta: -16, vi: '"Ai xem là người có duyên — à mà thôi, mở máy đã rồi tính"' },
    ],
  },
  {
    id: 'banmuonay',
    lines: [
      { sp: 'Comment', vi: '"Cái chai trên tay là gì vậy anh? Nói rõ đi!"' },
      { sp: 'Tùng Xích', vi: '(thì thầm) "Hỏi hay đấy. Trả lời sao cho nó... khoa học?"' },
    ],
    choices: [
      { tone: 'good', delta: 18, vi: '"Hôm nay mở nắp nước thần kỳ ngay live! Số lượng có hạn — ai theo dõi mới được mua!"' },
      { tone: 'meh', delta: 5, vi: '"Nước lọc có gas thôi anh em, đừng ai tin chuyện thần kỳ"' },
      { tone: 'bad', delta: -18, vi: '"Đây là... nước lã. Thôi đừng ai chụp màn hình"' },
    ],
  },
  {
    id: 'thidau',
    lines: [
      { sp: 'Comment', vi: '"Đặt cược đi anh! Đặt 500k thì tóc mọc thật không?"' },
      { sp: 'Minh', vi: 'Hỏi khó đấy anh Tùng. Chọn câu nào...' },
    ],
    choices: [
      { tone: 'good', delta: 20, vi: '"Không đặt tiền — đặt niềm tin! Niềm tin bao nhiêu thì tóc mọc bấy nhiêu"' },
      { tone: 'meh', delta: 6, vi: '"Haizz, chuyện tiền nong... để hôm khác tính"' },
      { tone: 'bad', delta: -20, vi: '"Đặt bao nhiêu cũng được, anh em chuyển trước đi"' },
    ],
  },
  {
    id: 'thidauong',
    lines: [
      { sp: 'Camera', vi: 'Camera lia ngang qua... đầu hói bóng loáng của Tùng Xích. Comment lướt chậm lại.' },
    ],
    choices: [
      { tone: 'good', delta: 16, vi: '"Đó là thí nghiệm đối chứng! Một nửa đầu hói, một nửa thử nước — khoa học đó anh em!"' },
      { tone: 'meh', delta: 4, vi: '"...Camera ơi, hạ thấp xuống một chút"' },
      { tone: 'bad', delta: -14, vi: '"Đừng nhìn đầu tôi — nhìn nước đi! (vừa nói vừa che đầu)"' },
    ],
  },
  {
    id: 'camon',
    lines: [
      { sp: 'Comment', vi: '"Sắp hết live rồi — hứa tập sau đi anh!"' },
      { sp: 'Tùng Xích', vi: 'Câu chốt đấy Minh. Nói hay một câu giữ chân người xem luôn.' },
    ],
    choices: [
      { tone: 'good', delta: 17, vi: '"Hẹn anh em tập sau — ai theo dõi thì tôi nhớ mặt hết!"' },
      { tone: 'meh', delta: 6, vi: '"Cảm ơn anh em đã xem, bye đi nghe"' },
      { tone: 'bad', delta: -17, vi: '"Thôi kết thúc tại đây, ai ở lại tôi chào chưa kìa"' },
    ],
  },
];

function initLive(st, def, spot, K) {
  const P = def.params;
  st.viewers = P.start; st.events = 0; st.eventT = P.firstCd;
  st.talking = false; st.over = false;
  st.rig = cameraRig(K); K.addProp(st.rig, K.px() + 2.5, K.pz() + 1.5);
  st.tung = baldNpc(K); K.addProp(st.tung, K.px() - 2.5, K.pz() + 1.5);
  K.toast('Live bắt đầu! Giữ người xem trên 0% qua ' + P.events + ' sự kiện — chọn câu trả lời khôn ngoan.', 'Live started! Keep viewers above 0% through ' + P.events + ' events — pick your lines wisely.', '#ffd166');
}
function fireLiveEvent(st, def, K) {
  const P = def.params;
  const ev = LIVE_EVENTS[st.events % LIVE_EVENTS.length];
  st.events++;
  st.eventT = P.eventCd;
  st.talking = true;
  const choices = shuffle(ev.choices.slice());
  K.talk(ev.lines, {
    choices,
    onPick: (c) => {
      st.talking = false;
      st.viewers = K.clamp(st.viewers + c.delta, 0, P.max);
      const r = LIVE_REACT[c.tone] || LIVE_REACT.meh;
      K.toast(r.vi, r.en, c.tone === 'good' ? '#8aff6a' : c.tone === 'bad' ? '#ff4d6d' : '#ffd166');
      if (st.viewers <= 0) {
        st.over = true;
        K.toast('Live thất bại — người xem về hết. Tùng Xích ôm đầu hói: "Mai live lại nhé anh em..."', 'Live failed — everyone left. Try again!', '#ff4d6d');
        K.fail();
        return;
      }
      if (st.events >= P.events) { st.over = true; K.succeed(); return; }
    },
  });
}
function tickLive(h, st, def, K) {
  const P = def.params;
  if (st.over) return;
  if (st.talking) return;
  st.viewers -= P.drain * h;
  if (st.viewers <= 0) {
    st.viewers = 0; st.over = true;
    K.toast('Live thất bại — người xem về hết. Tùng Xích ôm đầu hói: "Mai live lại nhé anh em..."', 'Live failed — everyone left. Try again!', '#ff4d6d');
    K.fail();
    return;
  }
  st.eventT -= h;
  if (st.eventT <= 0 && st.events < P.events) fireLiveEvent(st, def, K);
}
function hudLive(st, def, en) {
  const P = def.params;
  const v = Math.round(st.viewers || 0);
  const n = Math.min(st.events || 0, P.events);
  return {
    prog: en ? 'Miracle-water live — ' + v + '% still watching (event ' + n + '/' + P.events + ')'
      : 'Live nước thần kỳ — còn ' + v + '% người xem (' + n + '/' + P.events + ')',
    bar: Math.max(0, Math.min(1, (st.viewers || 0) / 100)),
  };
}
function endLive(st) { st.talking = false; st.over = true; }

// ------------------------------------------------------------------ nhiệm vụ 37 — giữ mặt nghiêm
// Căng 0..1: tụt khi đi êm (relax/s), tăng khi chạy quá tốc độ (spdK trên mỗi m/s
// vượt safeSpd) và khi bẻ lái (strK). >= 1 là phá công -> fail. 3 sự kiện chọn câu
// gắn theo CỬA tiến độ (prog >= gates[i]) — chịu được người chơi nhanh/chậm khác thường.
const STERN_EVENTS = [
  {
    id: 'fan',
    lines: [
      { sp: 'Fan', vi: '"A! Anh Tùng Xích! Anh Minh! Cho em xin chữ ký với!"' },
      { sp: 'Tùng Xích', vi: '(thì thầm) "Shhh — đang đi giải quyết. Mặt nghiêm, mặt nghiêm."' },
    ],
    choices: [
      { tone: 'good', dt: -0.3, vi: '"Giơ tay chào nhanh 2 giây rồi lại quay mặt nghiêm như đá"' },
      { tone: 'meh', dt: 0.05, vi: '"Cho fan chụp ảnh lưu niệm — kèm tạo dáng đặc trưng của Tùng Xích"' },
      { tone: 'bad', dt: 0.3, vi: '"Cười toe toét vẫy chào fan — Tùng Xích phía sau phải che mặt"' },
    ],
  },
  {
    id: 'phong',
    lines: [
      { sp: 'Đường phố', vi: 'Xe tuần của anh Phong chạy ngang, đèn nháy nhịp đều đều.' },
      { sp: 'Minh', vi: '(Tùng Xích phía sau: "Lái êm thôi, đừng làm trò gì nhé")' },
    ],
    choices: [
      { tone: 'good', dt: -0.3, vi: '"Giảm đúng tốc độ, mặt nghiêm như đang đi làm"' },
      { tone: 'meh', dt: 0.1, vi: '"Đi chậm lại nhưng vẫn lẹm qua một nhịp đèn"' },
      { tone: 'bad', dt: 0.35, vi: '"Rú ga vọt — live quay lại hết, Tùng Xích toát mồ hôi hột"' },
    ],
  },
  {
    id: 'den',
    lines: [
      { sp: 'Đèn đỏ', vi: 'Đèn chuyển đỏ ngay trước mắt — có xe sau muốn vượt.' },
    ],
    choices: [
      { tone: 'good', dt: -0.3, vi: '"Dừng đúng đèn, mặt nghiêm như đang chờ bạn già"' },
      { tone: 'meh', dt: 0.1, vi: '"Nhả ga qua đèn — nhanh nhưng mất mặt"' },
      { tone: 'bad', dt: 0.3, vi: '"Vượt ẩu ngay trước camera live — comment: "giang hồ gì mà không biết đèn""' },
    ],
  },
];
const STERN_REACT = {
  good: { vi: '😐 Tùng Xích gật đầu: "Được. Đó là mặt nghiêm."', en: 'Tung Xich nods: "Good. That is the straight face."' },
  meh: { vi: '😑 Tùng Xích thở dài: "Thôi... được."', en: 'Tung Xich sighs: "Well... fine."' },
  bad: { vi: '😱 Tùng Xích: "Cái gì vậy! Live quay hết đấy!"', en: 'Tung Xich: "What was that! The live saw everything!"' },
};

function initStern(st, def, spot, K) {
  const P = def.params;
  st.tension = 0; st.evIdx = 0; st.talking = false; st.over = false; st.warned = false; st.nagCd = 0;
  st.phase = 'pickup';
  st.pick = { x: spot.x, z: spot.z };
  const goal = K.resolveSpot('hangbuom');
  st.gx = goal.x; st.gz = goal.z;
  st.d0 = Math.max(1, dpt(spot, goal));
  st.dGoal = st.d0;
  // LOI #56 (GOPY mục C): Tùng Xích là hành khách thật — đứng ở điểm đón (chính chỗ
  // anh ấy giao nhiệm vụ), xe dừng gần thì đi tới trèo lên yên sau. Áo teal 0x3ad5a0
  // + quần 0x33507a giữ nhận diện như prop cũ (lib không có option cạo đầu).
  // Headless (không scene) -> prop cũ bám đuôi xe như trước.
  st.h = K.pax({ x: spot.x, z: spot.z, tpl: 2, palette: { shirt: 0x3ad5a0, pants: 0x33507a }, name: 'Tùng Xích' });
  if (st.h) {
    K.setBeacon([{ x: spot.x, z: spot.z, color: K.KIT.uiGold, h: 16, label: 'Đón Tùng Xích' }]);
  } else {
    st.phase = 'ride';
    st.tung = baldNpc(K); K.addProp(st.tung, K.px(), K.pz());
    K.setBeacon([{ x: st.gx, z: st.gz, color: K.KIT.uiGreen, h: 16 }]);
  }
  K.toast('Tùng Xích chờ ở điểm đón — dừng xe gần để anh ấy trèo lên sau. Live vẫn đang chạy, đi êm tới Hàng Buồm, giữ mặt nghiêm!', 'Tung Xich waits at the pickup — stop close so he climbs on the back. The live is still running. Ride smooth to Hang Buom, keep a straight face!', '#ffd166');
}
function tickStern(h, st, def, K) {
  const P = def.params;
  if (st.over) return;
  st.nagCd = (st.nagCd || 0) - h;
  if (rideNag(K, st, h, 'Chở Tùng Xích đi giải quyết — phải ngồi trên xe!', 'Drive Tung Xich to the showdown — get on the scooter!', P.nagCd)) return;
  // LOI #56: Tùng Xích chưa ngồi sau (chưa đón / xuống lề vì offMax / bị bắt) ->
  // đóng băng tension + sự kiện; người chơi quay lại gần xe thì đón tiếp.
  const hh = st.h;
  if (hh && !hh.gone && hh.st !== 'seat') {
    if (hh.st === 'idle' && K.onScooter() && K.speed() < 10
      && K.dist(hh.grp.position.x, hh.grp.position.z) < 13) hh.board({});
    if (st.phase === 'pickup' && K.onScooter() && K.speed() < 10
      && K.dist(st.pick.x, st.pick.z) < 13) {
      hh.board({
        onSeated: () => {
          if (st.phase !== 'pickup') return;
          st.phase = 'ride';
          K.setBeacon([{ x: st.gx, z: st.gz, color: K.KIT.uiGreen, h: 16 }]);
          K.toast('Tùng Xích đã ngồi sau xe — live vẫn đang chạy. Đi êm tới Hàng Buồm, giữ mặt nghiêm!', 'Tung Xich is on the back — the live is still running. Ride smooth to Hang Buom, keep a straight face!', '#ffd166');
        },
      });
    }
    return;
  }
  // Headless / không rig: prop cũ bám đuôi xe mỗi tick.
  const ps = K.ctx && K.ctx.player ? K.ctx.player.state : null;
  if (st.tung && ps && !ps.onFoot) {
    const hd = ps.heading || 0;
    let gy = 0;
    try { gy = (K.ctx.city && K.ctx.city.groundY) ? K.ctx.city.groundY(ps.x, ps.z) || 0 : 0; } catch (e) { gy = 0; }
    st.tung.position.set(ps.x - Math.sin(hd) * 0.85, gy + 0.45, ps.z - Math.cos(hd) * 0.85);
    st.tung.rotation.y = hd;
  }
  if (st.talking) return;
  const spd = K.speed();
  const steer = Math.abs(steerOf(K));
  if (spd > P.safeSpd) st.tension += (spd - P.safeSpd) * P.spdK * h + steer * P.strK * h;
  else st.tension -= P.relax * h;
  st.tension = Math.max(0, Math.min(1, st.tension));
  if (st.tension > P.warnT && !st.warned) {
    st.warned = true;
    K.toast('Mặt bắt đầu nhão ra — giảm ga, đừng bẻ lái vội!', 'Your face is cracking — ease off, no jerky steering!', '#ff4d6d');
  }
  if (st.tension < P.warnT - 0.15) st.warned = false;
  if (st.tension >= 1) { st.over = true; K.fail(); return; }
  const dGoal = K.dist(st.gx, st.gz);
  st.dGoal = dGoal;
  const prog = 1 - Math.min(1, dGoal / st.d0);
  if (st.evIdx < P.gates.length && prog >= P.gates[st.evIdx]) {
    const ev = STERN_EVENTS[st.evIdx];
    st.evIdx++;
    st.talking = true;
    const choices = shuffle(ev.choices.slice());
    K.talk(ev.lines, {
      choices,
      onPick: (c) => {
        st.talking = false;
        st.tension = Math.max(0, Math.min(1, st.tension + c.dt));
        const r = STERN_REACT[c.tone] || STERN_REACT.meh;
        K.toast(r.vi, r.en, c.tone === 'good' ? '#8aff6a' : c.tone === 'bad' ? '#ff4d6d' : '#ffd166');
        if (st.tension >= 1) { st.over = true; K.fail(); return; }
      },
    });
    return;
  }
  if (dGoal < P.goalR) {
    st.over = true;
    // LOI #56: Tùng Xích xuống xe, bước vào lề rồi nhiệm vụ mới kết — không để
    // hắn bay lơ lửng trên yên khi lên bảng thành công.
    if (hh && !hh.gone && hh.st === 'seat') {
      hh.alight({ after: () => K.succeed() });
      return;
    }
    K.succeed();
  }
}
function hudStern(st, def, en) {
  const m = Math.max(0, Math.round(st.dGoal || 0));
  const pct = Math.round((st.tension || 0) * 100);
  return {
    prog: en ? 'Escorting Tung Xich — ' + m + ' m left · tension ' + pct + '%'
      : 'Chở Tùng Xích đi giải quyết — còn ' + m + ' m · căng: ' + pct + '%',
    bar: Math.max(0, Math.min(1, st.tension || 0)),
  };
}
function endStern(st) { st.talking = false; st.over = true; }

// ------------------------------------------------------------------ nhiệm vụ 38 — nhận việc Đại ca
// Thuần hội thoại: hỏi nhận việc (trễ talkDelay giây để intro kịp đóng). Nhận -> succeed
// kèm pre-talk verbatim ("Không hỏi, không mở, không chậm." / "Lái."). Từ chối -> Đại ca
// hỏi lại với lời lẽ tăng dần; từ chối đủ maxDecline lần là mất cơ hội (fail, thử lại được).
const DEAL_ACCEPT = [
  { sp: 'Đại ca', vi: 'Tốt. Không hỏi, không mở, không chậm.' },
  { sp: 'Minh', vi: 'Thế... thế em được làm gì ạ?' },
  { sp: 'Đại ca', vi: 'Lái.' },
];
const DEAL_ASK_FIRST = [
  { sp: 'Đại ca', vi: 'Vậy chứ? Nhận việc không?' },
];
const DEAL_ASK_2 = [
  { sp: 'Đại ca', vi: 'Sao? Để anh hỏi lại cho rõ: tiền mặt, đúng giờ, không hỏi gì thừa.' },
  { sp: 'Đại ca', vi: 'Cơ hội này anh chỉ mời một lần đâu. Nhận không?' },
];
const DEAL_ASK_3 = [
  { sp: 'Đại ca', vi: 'Anh hỏi lần cuối: chỉ cần em biết lái xe và biết giữ mồm.' },
  { sp: 'Đại ca', vi: 'Sáng mai xe đã sẵn sàng. Nhận hay không?' },
];

function initDeal(st, def, spot, K) {
  const P = def.params;
  st.declined = 0; st.talking = false; st.over = false;
  st.talkT = P.talkDelay; st.asked = false;
  K.toast('Khách kính đen đang chờ ở Hàng Bạc #5 — tiến đến nói chuyện...', 'The man in dark glasses waits at Hang Bac #5 — go talk to him...', '#ffd166');
}
function askDeal(st, def, K) {
  const P = def.params;
  st.talking = true;
  const lines = st.declined <= 0 ? DEAL_ASK_FIRST : st.declined === 1 ? DEAL_ASK_2 : DEAL_ASK_3;
  K.talk(lines, {
    choices: shuffle([
      { vi: 'Nhận việc', act: 'accept' },
      { vi: 'Từ chối — để hôm khác', act: 'decline' },
    ]),
    onPick: (c) => {
      st.talking = false;
      if (c.act === 'accept') { st.over = true; K.succeed(DEAL_ACCEPT); return; }
      st.declined++;
      if (st.declined >= P.maxDecline) { st.over = true; K.fail(); return; }
      K.toast('Đại ca chưa hài lòng — hỏi lại (' + st.declined + '/' + P.maxDecline + ')', 'The Big Brother is not satisfied — asking again (' + st.declined + '/' + P.maxDecline + ')', '#ffd166');
      askDeal(st, def, K);
    },
  });
}
function tickDeal(h, st, def, K) {
  if (st.over) return;
  if (st.talking) return;
  if (st.asked) return;
  st.talkT -= h;
  if (st.talkT <= 0) { st.asked = true; askDeal(st, def, K); }
}
function hudDeal(st, def, en) {
  const P = def.params;
  return {
    prog: en ? 'Negotiating with the Big Brother — declined ' + (st.declined || 0) + '/' + P.maxDecline
      : 'Thương lượng với Đại ca — từ chối ' + (st.declined || 0) + '/' + P.maxDecline,
    bar: -1,
  };
}
function endDeal(st) { st.talking = false; st.over = true; }

// ------------------------------------------------------------------ nhiệm vụ 39 — Mang chó đi chơi 📒
// Mượn con chó hay sủa của đối thủ ở làng ven đô (rìa phía bắc khu đô thị mới — bản đồ
// không có POI Việt Hưng, xem báo cáo). Ba pha: 'go' — đạp xe tới giữa làng (beacon xanh);
// 'meet' — ông Cho chủ chó vui vẻ cho mượn (hội thoại); 'flee' — cún ngồi sau xe, dân làng
// cầm gậy dép đuổi theo; bị bắt thì mở hội thoại 3 lựa chọn (2 thoát: đuổi dân làng ra xa,
// 1 phanh gấp: dép trúng xe = cún hoảng + miss). Miss đủ maxMiss là hỏng việc (fail).
// Thắng: chở chó tới cổng làng (cách tâm làng gateD mét, hướng về chỗ Đại ca) khi đang
// ngồi trên xe — gọi K.hoso(vi, en, 'dog') rồi mới succeed.
// Đạo cụ dựng hình fresh qua K.THREE rồi addProp — mượn thước đo hình khối từ dogthief.js
// (chó/dép/gậy/người) chứ KHÔNG import và không kích hoạt nhiệm vụ của nó.
const VILL_SHIRTS = [0xb5453c, 0x33507a, 0x3ad5a0, 0xc49a6c, 0x80868e];

function boxIn(g, T, mat, sx, sy, sz, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z); g.add(m);
  return m;
}
function dogProp(K) {
  const T = K.THREE;
  const fur = new T.MeshLambertMaterial({ color: 0xa57130 });
  const dark = new T.MeshLambertMaterial({ color: 0x6d4520 });
  const g = new T.Group();
  boxIn(g, T, fur, 0.26, 0.24, 0.5, 0, 0.3, 0);            // thân
  boxIn(g, T, dark, 0.2, 0.18, 0.2, 0, 0.46, 0.28);        // đầu
  boxIn(g, T, dark, 0.06, 0.1, 0.04, -0.07, 0.58, 0.28);   // tai
  boxIn(g, T, dark, 0.06, 0.1, 0.04, 0.07, 0.58, 0.28);
  boxIn(g, T, fur, 0.05, 0.05, 0.22, 0, 0.4, -0.3);        // đuôi
  boxIn(g, T, dark, 0.07, 0.18, 0.07, -0.09, 0.09, 0.16);  // chân
  boxIn(g, T, dark, 0.07, 0.18, 0.07, 0.09, 0.09, 0.16);
  boxIn(g, T, dark, 0.07, 0.18, 0.07, -0.09, 0.09, -0.16);
  boxIn(g, T, dark, 0.07, 0.18, 0.07, 0.09, 0.09, -0.16);
  return g;
}
function villagerProp(K, shirt) {
  const T = K.THREE;
  const skin = new T.MeshLambertMaterial({ color: 0xd99a5b });
  const dark = new T.MeshLambertMaterial({ color: 0x202326 });
  const top = new T.MeshLambertMaterial({ color: shirt });
  const stickM = new T.MeshLambertMaterial({ color: 0x7a5230 });
  const sandalM = new T.MeshLambertMaterial({ color: 0x2f6db5 });
  const g = new T.Group();
  boxIn(g, T, dark, 0.3, 0.8, 0.2, 0, 0.4, 0);             // chân
  boxIn(g, T, top, 0.4, 0.55, 0.24, 0, 1.08, 0);           // áo
  const head = new T.Mesh(new T.SphereGeometry(0.11, 10, 8), skin);
  head.position.set(0, 1.5, 0); g.add(head);
  const stick = boxIn(g, T, stickM, 0.05, 1.1, 0.05, 0.3, 1.05, 0.1); // gậy
  stick.rotation.x = -0.5;
  boxIn(g, T, sandalM, 0.13, 0.05, 0.3, -0.28, 0.95, 0.05); // dép trong tay
  return g;
}
function ownerProp(K) {
  // ông Cho (chủ chó): người làng + nón lá (hình trụ thuôn)
  const T = K.THREE;
  const g = villagerProp(K, 0x6d4520);
  const hat = new T.Mesh(new T.CylinderGeometry(0.02, 0.3, 0.14, 10), new T.MeshLambertMaterial({ color: 0xc49a6c }));
  hat.position.set(0, 1.63, 0); g.add(hat);
  return g;
}
function gateProp(K) {
  const T = K.THREE;
  const wood = new T.MeshLambertMaterial({ color: 0x7a5230 });
  const gold = new T.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.4 });
  const g = new T.Group();
  boxIn(g, T, wood, 0.5, 3, 0.5, -2.2, 1.5, 0);            // cột trái
  boxIn(g, T, wood, 0.5, 3, 0.5, 2.2, 1.5, 0);             // cột phải
  boxIn(g, T, wood, 4.9, 0.4, 0.6, 0, 3.1, 0);             // beams
  boxIn(g, T, gold, 2, 0.8, 0.1, 0, 2.35, 0.36);           // biển "Cổng làng"
  return g;
}

function initDog(st, def, spot, K) {
  const P = def.params;
  st.phase = 'go'; st.miss = 0; st.cool = 0; st.talking = false; st.over = false;
  st.nagCd = 0;
  if (!st.home) st.home = { x: spot.x, z: spot.z }; // khung thật đã đặt st.home = spot người giao
  const lang = K.resolveSpot('lang');
  st.cx = lang.x; st.cz = lang.z;
  st.dGoal = Math.max(1, K.dist(lang.x, lang.z));
  K.setBeacon([{ x: lang.x, z: lang.z, color: K.KIT.uiGreen, h: 16 }]);
  // LOI #56 (GOPY mục C): cún là hành khách — visual hộp do chương tự dựng (chó
  // không có rig người), ngồi trên giá để đồ phía sau yên (seat override). Đứng
  // chờ ở làng; hết nói chuyện với ông Cho thì tới xe trèo lên. Headless (không
  // scene) -> prop cũ + glue bám chân người chơi trong tickDog.
  const dogG = dogProp(K);
  st.h = K.pax({ x: lang.x + 2, z: lang.z + 2, custom: dogG, seat: { x: 0, y: 0.48, z: -0.70 }, name: 'cún' });
  if (!st.h) st.dog = K.addProp(dogG, lang.x + 2, lang.z + 2);
  st.owner = K.addProp(ownerProp(K), lang.x - 1.5, lang.z + 1);
  st.vills = [];
  for (let i = 0; i < P.nVill; i++) {
    const a = (i / P.nVill) * Math.PI * 2;
    const r = 30 + (i % 2) * 12;
    const x = lang.x + Math.cos(a) * r, z = lang.z + Math.sin(a) * r;
    const g = K.addProp(villagerProp(K, VILL_SHIRTS[i % VILL_SHIRTS.length]), x, z);
    st.vills.push({ x, z, g, k: 0.9 + i * 0.06 });
  }
  K.toast('Đại ca muốn con chó của thằng đối thủ "đi chơi" một hôm — tới làng ven đô đã (cột sáng xanh)!',
    'Big Brother wants the rival\'s dog for a "joyride" — ride to the fringe village (green beacon)!', '#ffd166');
}
function startFlee(st, def, K) {
  const P = def.params;
  st.phase = 'flee';
  const dx = st.home.x - st.cx, dz = st.home.z - st.cz;
  const d = Math.max(1, Math.hypot(dx, dz));
  st.gx = st.cx + (dx / d) * P.gateD;
  st.gz = st.cz + (dz / d) * P.gateD;
  st.dg0 = Math.max(1, Math.hypot(st.gx - K.px(), st.gz - K.pz()));
  st.gate = K.addProp(gateProp(K), st.gx, st.gz);
  K.setBeacon([{ x: st.gx, z: st.gz, color: K.KIT.uiGreen, h: 16 }]);
  // LOI #56: cún tự chạy tới xe trèo lên giá để đồ; nếu người chơi chưa ngồi lái
  // hoặc bỏ lại thì gate trong tickDog đón lại (kèm nhắc mỗi P.nagCd giây).
  if (st.h) st.h.board({});
  K.toast('Cún đã lên xe — cả làng đuổi theo kìa, dép bay tung! Ra tới cổng làng!',
    'The pup is on the bike — the whole village chases, sandals flying! Reach the village gate!', '#ff4d6d');
}
function ownerMeet(st, def, K) {
  st.phase = 'meet'; st.talking = true;
  K.talk([
    { sp: 'Ông Cho (chủ chó)', vi: 'Ơ — con chó biết sủa của thằng đối thủ! Chú tìm nó cả ngày đấy.' },
    { sp: 'Ông Cho', vi: 'Muốn cho nó đi chơi một hôm à? Chú cho đấy — trả nó nguyên vẹn nhé, nó sợ dép lắm.' },
    { sp: 'Minh', vi: 'Dạ, bọn cháu sẽ trả nó an toàn ngay ạ.' },
  ], { after: () => { st.talking = false; startFlee(st, def, K); } });
}
function dogCaught(st, def, K) {
  const P = def.params;
  st.talking = true;
  K.talk([
    { sp: '', vi: 'Một ông làng cầm dép chắn đầu xe! (suýt dính ' + st.miss + '/' + P.maxMiss + ' lần) — Chọn nước đi:' },
  ], {
    choices: shuffle([
      { vi: 'Rú ga phi thẳng — dép bay vọt qua!', tone: 'good', act: 'escape' },
      { vi: 'Bóp còi inh ỏi, rẽ gấp thoát ra', tone: 'good', act: 'escape' },
      { vi: 'Phanh gấp — dép trúng vào xe!', tone: 'bad', act: 'hit' },
    ]),
    onPick: (c) => {
      st.talking = false;
      if (c.act === 'hit') {
        st.miss++;
        st.cool = 2;
        K.toast('Dép trúng vào xe, cún con hoảng! (' + st.miss + '/' + P.maxMiss + ')',
          'A sandal hit the bike — the pup is panicked! (' + st.miss + '/' + P.maxMiss + ')', '#ff4d6d');
        if (st.miss >= P.maxMiss) { st.over = true; K.fail(); return; }
        return;
      }
      st.cool = P.cool;
      for (const v of st.vills) {
        const vx = v.x - K.px(), vz = v.z - K.pz();
        const vd = Math.max(0.001, Math.hypot(vx, vz));
        v.x += (vx / vd) * P.pushD; v.z += (vz / vd) * P.pushD;
        v.g.position.set(v.x, 0, v.z);
      }
      K.toast('Thoát rồi — phi tiếp!', 'Escaped — keep riding!', '#8aff6a');
    },
  });
}
function tickDog(h, st, def, K) {
  const P = def.params;
  if (st.over) return;
  st.cool = Math.max(0, (st.cool || 0) - h);
  if (st.talking) return;
  if (st.phase === 'go') {
    st.dGoal = K.dist(st.cx, st.cz);
    if (st.dGoal < P.goR) ownerMeet(st, def, K);
    return;
  }
  if (st.phase !== 'flee') return;
  if (rideNag(K, st, h, 'Cún đang ngồi sau xe — phải ngồi lái chứ!', 'The pup is riding behind — get on the bike!', P.nagCd)) return;
  // LOI #56: cún chưa ngồi sau (bỏ lại trong làng / xuống lề) -> đóng băng cuộc
  // đuổi, nhắc đường quay lại; gần xe + đi chậm thì đón tiếp.
  const dh = st.h;
  if (dh && !dh.gone && dh.st !== 'seat') {
    if (dh.st === 'idle' || dh.st === 'wait' || dh.st === 'home') {
      if (K.onScooter() && K.speed() < 10
        && K.dist(dh.grp.position.x, dh.grp.position.z) < 13) dh.board({});
      else {
        st.dogNag = (st.dogNag || 0) - h;
        if (st.dogNag <= 0) {
          st.dogNag = P.nagCd || 5;
          K.toast('Cún chưa ngồi sau xe — quay lại làng đón nó đã!',
            'The pup is not on the bike yet — go back and get him!', '#ffd166');
        }
      }
    }
    return;
  }
  if (st.dog) st.dog.position.set(K.px(), 0, K.pz());   // headless: prop cũ bám chân
  st.dGoal = K.dist(st.gx, st.gz);
  if (st.dGoal < P.goalR) {
    st.over = true;
    // LOI #56: cún nhảy xuống cổng, chạy bộ vào lề rồi mới kết — "trả nó nguyên vẹn".
    const fin = () => {
      K.hoso('Đi chơi cùng cún làng — trả chó an toàn, xe không sứt gì',
        'Joyride with the village pup — dog returned safe, bike unscratched', 'dog');
      K.succeed([]);
    };
    if (dh && !dh.gone && dh.st === 'seat') {
      dh.alight({ after: fin });
      return;
    }
    fin();
    return;
  }
  if (st.cool > 0) return;
  for (const v of st.vills) {
    const dx = K.px() - v.x, dz = K.pz() - v.z;
    const d = Math.hypot(dx, dz);
    if (d < P.catchR) { dogCaught(st, def, K); return; }
    if (d > 0.001) {
      const s = P.villSpd * v.k * h;
      v.x += (dx / d) * s; v.z += (dz / d) * s;
      v.g.position.set(v.x, 0, v.z);
      v.g.rotation.y = Math.atan2(dx, dz);
    }
  }
}
function hudDog(st, def, en) {
  const P = def.params;
  if (st.phase === 'go') {
    return {
      prog: en ? 'Fringe village — borrow the dog — ' + Math.round(st.dGoal || 0) + ' m'
        : 'Làng ven đô — đi mượn chó — còn ' + Math.round(st.dGoal || 0) + ' m',
      bar: -1,
    };
  }
  if (st.phase === 'meet') {
    return { prog: en ? 'Talking with the dog owner...' : 'Đang nói chuyện với chủ chó...', bar: -1 };
  }
  return {
    prog: en ? 'Fleeing with the pup — gate ' + Math.round(st.dGoal || 0) + ' m (dép suýt dính ' + (st.miss || 0) + '/' + P.maxMiss + ')'
      : 'Gánh cún thoát làng — còn ' + Math.round(st.dGoal || 0) + ' m tới cổng (dép suýt dính ' + (st.miss || 0) + '/' + P.maxMiss + ')',
    bar: Math.max(0, Math.min(1, 1 - (st.dGoal || 0) / Math.max(1, st.dg0 || 1))),
  };
}
function endDog(st) {
  st.talking = false; st.over = true;
  // LOI #56: visual chó do chương tự dựng — pax.dispose() chỉ gỡ mesh khỏi scene,
  // nên dispose geometry/material tại đây. T.end chạy TRƯỚC khi cleanupMission
  // dispose pax trong cùng một tác vụ đồng bộ, không có frame render nào ở giữa.
  const g = st.h && !st.h.gone ? st.h.grp : null;
  if (g && g.traverse) {
    g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => mm.dispose());
    });
  }
}

// ------------------------------------------------------------------ m40: rải đinh 📒
// Tiệm vá xe đối thủ "ông Ba" ở spot 'va' (trục lộ Phố Cổ). Tuyến: điểm hẹn (hangbac)
// -> 4 điểm rải đinh dọc đường -> điểm cuối là trước tiệm. Rải xong phi thẳng về điểm
// hẹn; ra tới đầu ngõ tự cán sợi đinh của mình (kịch bản cố định, không fail) rồi DẮT BỘ xe
// tới tiệm vá. Không có nhánh thua theo thiết kế (như m33/m34 ch7) — ghi vào báo cáo.
// Props dựng hình khối mới qua K.THREE (quy ước như m39); hình khối vay mượn từ
// dogthief.js / nails.js, KHÔNG import.
function nailStripProp(K) {
  const T = K.THREE;
  const g = new T.Group();
  const stripM = new T.MeshLambertMaterial({ color: 0x3a3f44 });
  const glintM = new T.MeshLambertMaterial({ color: 0xd8dce2, emissive: 0x9aa4b0, emissiveIntensity: 0.8 });
  boxIn(g, T, stripM, 1.1, 0.03, 0.3, 0, 0.02, 0);
  boxIn(g, T, glintM, 0.07, 0.05, 0.07, -0.3, 0.06, 0.05);
  boxIn(g, T, glintM, 0.07, 0.05, 0.07, 0.1, 0.06, -0.06);
  boxIn(g, T, glintM, 0.07, 0.05, 0.07, 0.4, 0.06, 0.02);
  return g;
}
function shopStallProp(K) {
  const T = K.THREE;
  const g = new T.Group();
  const woodM = new T.MeshLambertMaterial({ color: 0x7a5230 });
  const roofM = new T.MeshLambertMaterial({ color: 0xb5453c });
  const goldM = new T.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.25 });
  const tireM = new T.MeshLambertMaterial({ color: 0x202326 });
  boxIn(g, T, woodM, 1.6, 0.9, 0.7, 0, 0.45, 0);           // quầy vá
  boxIn(g, T, woodM, 0.08, 2.05, 0.08, -1.0, 1.02, 0.62);  // cột mái
  boxIn(g, T, woodM, 0.08, 2.05, 0.08, 1.0, 1.02, 0.62);   // cột mái
  boxIn(g, T, roofM, 2.3, 0.1, 1.6, 0, 2.1, 0.15);         // mái che
  boxIn(g, T, goldM, 1.5, 0.45, 0.08, 0, 1.62, 0.44);      // biển "vá xe"
  for (const sx of [-1.05, 1.05]) {                        // lốp xếp bên quầy
    const tire = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 0.16, 14), tireM);
    tire.position.set(sx, 0.35, -0.4); tire.rotation.z = Math.PI / 2; g.add(tire);
  }
  return g;
}
function initNails(st, def, spot, K) {
  const P = def.params;
  st.phase = 'scatter'; st.i = 0; st.over = false; st.nagCd = 0;
  if (!st.home) st.home = { x: spot.x, z: spot.z };
  const va = K.resolveSpot('va');
  // Trước tiệm ("trước tiệm nó"): 6 m từ nút va về phía điểm hẹn
  const dx = st.home.x - va.x, dz = st.home.z - va.z;
  const d = Math.max(1, Math.hypot(dx, dz));
  st.hx = va.x + (dx / d) * 6; st.hz = va.z + (dz / d) * 6;
  st.shop = K.addProp(shopStallProp(K), st.hx, st.hz);
  st.shop.rotation.y = Math.atan2(-dx, -dz); // quay mặt ra đường (về phía điểm hẹn)
  st.stops = [];
  for (let i = 0; i < P.fractions.length; i++) {
    const f = P.fractions[i];
    const fx = st.home.x + (st.hx - st.home.x) * f;
    const fz = st.home.z + (st.hz - st.home.z) * f;
    const dp = K.dryPoint(fx, fz);
    const p = K.snapPoint(dp.x, dp.z);
    st.stops.push({ x: p.x, z: p.z });
  }
  st.heading = Math.atan2(st.hx - st.home.x, st.hz - st.home.z);
  // Khoảng cách cho HUD — tick cập nhật lại mỗi giây; hud(st,def,en) không có K.
  st.dStop = K.dist(st.stops[0].x, st.stops[0].z);
  st.dHome = K.dist(st.home.x, st.home.z);
  st.dShop = K.dist(st.hx, st.hz);
  // label rõ ràng — tránh nearName gán tên phố gần đó (sai phố thật của điểm rải đinh)
  K.setBeacon([{ x: st.stops[0].x, z: st.stops[0].z, color: K.KIT.uiGold, h: 14, label: 'Điểm rải đinh 1/4' }]);
  K.toast('Rải đinh trước tiệm vá ông Ba — 4 điểm dọc đường. Điểm đầu tiên đang đánh dấu, phi tới!',
    'Scatter nails in front of Ong Ba\'s repair shop — 4 spots along the way. First one is marked, ride!', '#ffd166');
}
function tickNails(h, st, def, K) {
  const P = def.params;
  if (st.over) return;
  if (st.phase === 'scatter') {
    const s = st.stops[st.i];
    st.dStop = K.dist(s.x, s.z);
    if (st.dStop < P.stopR) {
      const g = K.addProp(nailStripProp(K), s.x, s.z);
      g.rotation.y = st.heading + (st.i % 2 ? 0.3 : -0.3);
      st.i++;
      if (st.i >= st.stops.length) {
        st.phase = 'leave';
        st.dl0 = Math.max(1, K.dist(st.home.x, st.home.z));
        K.setBeacon([{ x: st.home.x, z: st.home.z, color: K.KIT.uiGold, h: 14 }]);
        K.toast('Rải xong 4/4! Giờ thì đi thẳng về điểm hẹn — đừng dừng lại, đừng quay lại.',
          'All 4 spots down! Now ride straight back to the meeting point — no stopping, no looking back.', '#8aff6a');
      } else {
        K.toast('Rải xong mố ' + st.i + '/4.', 'Nail strip down — ' + st.i + '/4.', '#8aff6a');
        K.setBeacon([{ x: st.stops[st.i].x, z: st.stops[st.i].z, color: K.KIT.uiGold, h: 14, label: 'Điểm rải đinh ' + (st.i + 1) + '/4' }]);
      }
    }
    return;
  }
  if (st.phase === 'leave') {
    st.dHome = K.dist(st.home.x, st.home.z);
    if (rideNag(K, st, h, 'Rải xong rồi thì phi xe về — đừng để chân xuống!',
      'Nails are down — ride back, feet stay up!', P.nagCd)) return;
    if (st.dHome < P.leaveR) {
      st.phase = 'walk';
      st.dw0 = Math.max(1, K.dist(st.hx, st.hz));
      K.setBeacon([{ x: st.hx, z: st.hz, color: K.KIT.uiRed, h: 14 }]);
      K.toast('Ra tới đầu ngõ thì có sợi đinh lăn ra từ túi áo mình... XẸP! — cán đúng sợi của mình.',
        'At the alley mouth a nail rolls out of your own pocket... PSSH! — you just ran over YOUR nail.', '#ff4d6d');
    }
    return;
  }
  if (st.phase === 'walk') {
    // Ngược với rideNag: giai đoạn này phải DẮT BỘ — còn lái xe thì nag bắt xuống.
    st.dShop = K.dist(st.hx, st.hz);
    if (ridingOf(K)) {
      st.nagCd = (st.nagCd || 0) - h;
      if (st.nagCd <= 0) {
        st.nagCd = P.nagCd;
        K.toast('Xe xẹp bánh — xuống dắt bộ đã!', 'Flat tire — get off and walk the bike!', '#ffd166');
      }
      return;
    }
    if (st.dShop < P.walkR) {
      st.over = true;
      K.hoso('Tự rải tự cán — dắt bộ xe tới tiệm vá ông Ba',
        'Scattered your own nails and ran over one — walked the bike into Ong Ba\'s shop', 'nails');
      K.succeed([]);
    }
  }
}
function hudNails(st, def, en) {
  const P = def.params;
  const n = P.fractions.length;
  if (st.phase === 'scatter') {
    const d = Math.round(st.dStop || 0);
    return {
      prog: en ? 'Scatter nails — spot ' + (st.i + 1) + '/' + n + ', ' + d + ' m'
        : 'Rải đinh — mố ' + (st.i + 1) + '/' + n + ', còn ' + d + ' m',
      bar: st.i / n * 0.8,
    };
  }
  if (st.phase === 'leave') {
    const dh = Math.round(st.dHome || 0);
    return {
      prog: en ? 'Nails down 4/4 — ride out, ' + dh + ' m to the alley mouth'
        : 'Rải xong 4/4 — phi thẳng về, còn ' + dh + ' m ra đầu ngõ',
      bar: 0.8 + 0.1 * Math.max(0, Math.min(1, 1 - (st.dHome || 0) / Math.max(1, st.dl0 || 1))),
    };
  }
  const dw = Math.round(st.dShop || 0);
  return {
    prog: en ? 'FLAT TIRE — walk the bike to the shop, ' + dw + ' m'
      : 'XẾP BANH — dắt bộ xe tới tiệm vá, còn ' + dw + ' m',
    bar: 0.9 + 0.1 * Math.max(0, Math.min(1, 1 - (st.dShop || 0) / Math.max(1, st.dw0 || 1))),
  };
}
function endNails(st) { st.over = true; }

// ------------------------------------------------------------------ SPOTS
export const SPOTS = {
  // Phố Cổ — điểm hẹn Tùng Xích (khung tự snap về nút đường gần nhất).
  oq: (city, LAYOUT) => {
    const p = city && city.pois && city.pois.oqCenter;
    let t = p && typeof p.x === 'number' ? p : null;
    const lay = LAYOUT && LAYOUT.oq;
    if (!t && lay && typeof lay.x0 === 'number') t = { x: (lay.x0 + lay.x1) / 2, z: (lay.z0 + lay.z1) / 2 };
    if (!t) t = { x: 0, z: 0 };
    return { x: t.x, z: t.z, name: 'Phố Cổ' };
  },
  // Hàng Buồm — điểm cuối tuyến "giải quyết" của m37. Ô chợ Phố Cổ: LAYOUT.oq +
  // bước ô oqStreet; giao lộ 7 bước từ mép phía tây × 2 bước từ mép phía bắc.
  hangbuom: (city, LAYOUT) => {
    const lay = (LAYOUT && LAYOUT.oq) || { x0: 320, z1: -60 };
    const step = (LAYOUT && LAYOUT.oqStreet) || 62;
    return { x: lay.x0 + 7 * step, z: lay.z1 - 2 * step, name: 'Hàng Buồm' };
  },
  // Hàng Bạc #5 — chỗ đứng của Đại ca (khách kính đen): ô 3 bước từ west × 2 bước
  // từ north của ô Phố Cổ.
  hangbac: (city, LAYOUT) => {
    const lay = (LAYOUT && LAYOUT.oq) || { x0: 320, z1: -60 };
    const step = (LAYOUT && LAYOUT.oqStreet) || 62;
    return { x: lay.x0 + 3 * step, z: lay.z1 - 2 * step, name: 'Hàng Bạc #5' };
  },
  // Làng ven đô — chỗ mượn chó (m39). Bản đồ không có POI Việt Hưng nên lấy rìa phía bắc
  // của khu đô thị mới (LAYOUT.modern) làm "vùng ven" phù hợp nhất; ghi vào báo cáo.
  lang: (city, LAYOUT) => {
    const lay = LAYOUT && LAYOUT.modern;
    const p = city && city.pois && city.pois.modern;
    let x, z;
    if (lay && typeof lay.x0 === 'number' && typeof lay.z0 === 'number') {
      x = (lay.x0 + lay.x1) / 2; z = lay.z0 + 60;
    } else if (p && typeof p.x === 'number' && typeof p.z === 'number') { x = p.x; z = p.z; }
    else { x = 680; z = 480; }
    return { x, z, name: 'Làng Ven Đô' };
  },
  // Tiệm vá xe ông Ba (m40) — ô 5 bước từ west × 5 bước từ north của ô Phố Cổ,
  // cùng trục lộ với Hàng Bạc; không có POI tiệm vá nên suy từ LAYOUT.oq.
  va: (city, LAYOUT) => {
    const lay = (LAYOUT && LAYOUT.oq) || { x0: 320, z1: -60 };
    const step = (LAYOUT && LAYOUT.oqStreet) || 62;
    return { x: lay.x0 + 5 * step, z: lay.z1 - 5 * step, name: 'Tiệm vá ông Ba' };
  },
};

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch8_live: { init: initLive, tick: tickLive, hud: hudLive, key: () => false, end: endLive },
  ch8_stern: { init: initStern, tick: tickStern, hud: hudStern, key: () => false, end: endStern },
  ch8_deal: { init: initDeal, tick: tickDeal, hud: hudDeal, key: () => false, end: endDeal },
  ch8_dog: { init: initDog, tick: tickDog, hud: hudDog, key: () => false, end: endDog },
  ch8_nails: { init: initNails, tick: tickNails, hud: hudNails, key: () => false, end: endNails },
};

// ------------------------------------------------------------------ CHAPTER
export const CHAPTER = {
  id: 8,
  title: 'Chương 8 — Giang hồ là bể thính',
  quote: 'Anh em mình cứ phải sống tử tế, nhớ bấm theo dõi kênh anh. — Tùng Xích',
  missions: [
    {
      id: 'ch8m36', num: 36, title: 'Nước thần kỳ', type: 'ch8_live', reward: 70000,
      giver: {
        name: 'Tùng Xích (giang hồ mạng)', short: 'Tùng Xích',
        where: { vi: 'Góc Phố Cổ', en: 'Old Quarter corner' }, spot: 'oq',
        objVi: 'Giữ người xem live nước thần kỳ qua 5 sự kiện chọn câu',
        objEn: 'Hold the miracle-water live through 5 choice events',
      },
      intro: [
        { sp: 'Tùng Xích', vi: 'Minh ơi! Kênh tôi chuẩn bị live nước thần kỳ — nhưng người xem đang bỏ hết, cần người giữ kênh!' },
        { sp: 'Tùng Xích', vi: 'Em đứng máy, tôi quay. Mỗi lần comment hỏi thì mình chọn câu trả lời cho khôn ngoan — người xem tụt về 0 là toang.' },
        { sp: 'Minh', vi: 'Giữ người xem bằng nước... thần kỳ? Được, thử xem tóc anh còn mọc không đã.' },
      ],
      objective: {
        vi: 'Giữ thanh người xem trên 0% qua 5 sự kiện live, mỗi sự kiện chọn 1 câu trả lời. Người xem tụt về 0 là thất bại; vượt qua 5 sự kiện là xong.',
        en: 'Keep the viewer bar above 0% through 5 live events, picking one answer each. Viewers at 0% means fail; clear all 5 events to win.',
      },
      params: { events: 5, firstCd: 8, eventCd: 15, drain: 1.1, start: 55, max: 100 },
      success: [
        { sp: '', vi: 'Live kết thúc trong cơn mưa comment. Tùng Xích đếm người theo dõi mới: +200k. "Tóc chưa mọc mà người theo dõi thì mọc thật!"' },
      ],
      fail: [
        { sp: '', vi: 'Người xem rớt sạch để lại đúng 1 comment: "buôn nước lã". Thử lại — chọn câu chắc ăn hơn, đừng để thanh về 0!' },
      ],
      joke: 'camera quay đúng cái đầu hói của Tùng Xích. "Đó là thí nghiệm đối chứng!"',
      captions: [
        CAP('Hợp tác với giang hồ mạng 200k người theo dõi. Tóc chưa mọc nhưng người theo dõi thì mọc 📈', '@tungxich_official', 'nhớ bấm theo dõi 🙏'),
        CAP('Khoa học chứng minh: nước mọc tóc làm mọc... đơn hàng.', '@khach_hoi', 'em mua 3 chai'),
        CAP('Đầu anh Tùng sáng hơn xe LED của tôi.', '@tungxich_official', 'xóa đi em'),
      ],
    },
    {
      id: 'ch8m37', num: 37, title: 'Đi giải quyết', type: 'ch8_stern', reward: 90000,
      giver: {
        name: 'Tùng Xích (giang hồ mạng)', short: 'Tùng Xích',
        where: { vi: 'Góc Phố Cổ', en: 'Old Quarter corner' }, spot: 'oq',
        objVi: 'Chở Tùng Xích tới Hàng Buồm mà không được mất mặt',
        objEn: 'Drive Tung Xich to Hang Buom without losing your face',
      },
      intro: [
        { sp: 'Tùng Xích', vi: 'Hội Hàng Buồm rủ tôi đi "giải quyết" — cần người giữ mặt! Suốt đường live vẫn đang chạy đấy.' },
        { sp: 'Tùng Xích', vi: 'Em giữ mặt nghiêm, lái êm thôi — ga quá hoặc bẻ lái vội là thanh căng đầy, mà đầy thì toang. Dọc đường còn có 3 sự kiện chọn câu.' },
        { sp: 'Minh', vi: 'Giải quyết... cái gì vậy anh?' },
      ],
      objective: {
        vi: 'Chở Tùng Xích tới Hàng Buồm (cột mốc) mà không được mất mặt. Thanh căng đầy 100% là thất bại.',
        en: 'Drive Tung Xich to Hang Buom (beacon) without losing your face. Tension at 100% = fail.',
      },
      params: { goalR: 16, safeSpd: 11, spdK: 0.006, strK: 0.05, relax: 0.045, warnT: 0.7, gates: [0.25, 0.55, 0.85], nagCd: 5 },
      success: [
        { sp: '', vi: 'Giải quyết xong chuyện hội Hàng Buồm — hóa ra chỉ là hóa đơn nhầm. Căng thẳng kết thúc bằng cảnh hai bên tranh nhau trả tiền lẩu.' },
      ],
      fail: [
        { sp: '', vi: 'Giữ mặt không nổi nữa — Tùng Xích phá lên cười giữa live: "Thôi thôi, về lại đi đồng chí." Thử lại — đi đều ga, giữ mặt nghiêm hơn!' },
      ],
      joke: 'căng như dây đàn. Kết thúc: hai bên tranh nhau trả tiền lẩu.',
      captions: [
        CAP('Đi giải quyết về. Đã giải quyết: 2 nồi lẩu.', '@tungxich_official', 'GIẢI QUYẾT XONG ✅ anh em một nhà 🙏'),
        CAP('Giang hồ bây giờ đánh nhau bằng... hóa đơn.', '@hoi_hangbuom', 'lần sau bọn tao trả'),
        CAP('Căng thẳng tột độ. Nước lẩu sôi.', '@beo_tahien', 'sao không rủ tao'),
      ],
    },
    {
      id: 'ch8m38', num: 38, title: 'Nhận việc Đại ca', type: 'ch8_deal', reward: 100000,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'Hàng Bạc #5, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Nói chuyện với Đại ca ở Hàng Bạc #5 — nhận việc là xong nhiệm vụ',
        objEn: 'Talk to the Big Brother at Hang Bac #5 — accepting completes the mission',
      },
      intro: [
        { sp: 'Khách kính đen', vi: 'Ngồi đi. Lần trước em bo anh 500k — lần này anh mời em một việc: có người cần gặp, có đồ cần chở.' },
        { sp: 'Khách kính đen', vi: 'Nội quy chỉ ba câu. Em nghe cho hết đã rồi tính nhận hay không.' },
        { sp: 'Minh', vi: '(Khách kính đen đẩy một phong bì qua mặt bàn — trên đó chỉ viết ba câu.)' },
      ],
      objective: {
        vi: 'Nói chuyện với Đại ca ở #5 Hàng Bạc. Nhận việc là xong nhiệm vụ; từ chối đủ 3 lần là mất cơ hội.',
        en: 'Talk to the Big Brother at Hang Bac #5. Accepting completes the mission; three declines lose the chance.',
      },
      params: { maxDecline: 3, talkDelay: 1.2 },
      success: [
        { sp: '', vi: 'Nhận việc xong. Công việc mới chính thức: tài xế riêng của khách kính đen — lương thật, nội quy ba câu.' },
      ],
      fail: [
        { sp: '', vi: 'Từ chối ba lần liên tiếp, Đại ca gật đầu: "Thôi, để hôm khác." Khách kính đen bước đi không nhìn lại. Thử lại — lần này nghe cho hết đã!' },
      ],
      joke: '"Không hỏi, không mở, không chậm." — "Thế em được làm gì?" — "Lái."',
      captions: [
        CAP('Hôm nay được lên chức. Chức gì thì không được nói 🤫', '@daica_hangbac', 'xóa bài đi'),
        CAP('Gặp lại người bo 500k. Lần này anh ấy không bo nữa.', '@daica_hangbac', 'lần này trả lương'),
        CAP('Công việc mới: tài xế riêng. Sếp đeo kính cả ban đêm.', '@daica_hangbac', 'XÓA'),
      ],
    },
    {
      id: 'ch8m39', num: 39, title: 'Mang chó đi chơi 📒', type: 'ch8_dog', reward: 110000,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'Hàng Bạc #5, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Mượn con chó ở làng ven đô và chở nó ra cổng làng an toàn',
        objEn: 'Borrow the dog in the fringe village and ride it out to the village gate safely',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Thằng đối thủ có con chó sủa cả ngày. Đại ca muốn nó đi chơi một hôm — cho nó nếm mùi xe máy.' },
        { sp: 'Đại ca', vi: 'Nó ở con làng ven đô phía khu đô thị mới. Mượn chó thì dễ, nhưng dân làng ở đó cầm gậy cầm dép — suýt bị dép đuổi là cún hoảng một phen, đủ ba lần là hỏng việc.' },
        { sp: 'Minh', vi: 'Chó... biết đi xe máy chứ anh?' },
      ],
      objective: {
        vi: 'Đạp xe tới làng ven đô mượn con chó, chở nó ra cổng làng an toàn. Để dân làng dép đuổi kịp ba lần là hỏng việc.',
        en: 'Ride to the fringe village, borrow the dog and carry it to the village gate. Let the sandal-wielding villagers catch you three times and the job is blown.',
      },
      params: { goR: 22, gateD: 170, goalR: 12, villSpd: 8.5, nVill: 4, catchR: 3.2, cool: 6, maxMiss: 3, nagCd: 5, pushD: 22 },
      success: [
        { sp: '', vi: 'Cún con "đi chơi" xong — sủa cả đường về như chỉ huy. Chó nguyên vẹn, xe nguyên vẹn, Đại ca gật đầu hài lòng.' },
      ],
      fail: [
        { sp: '', vi: 'Cún con hoảng thật — sủa loạn, cào cửa xe đòi xuống. Đại ca thở dài: "Thôi, trả nó về." Hỏng việc rồi — thử lại, nhớ giữ khoảng cách với dép!' },
      ],
      joke: 'con chó cực thích đi xe máy, sủa cả làng như chỉ huy. Trả về, nó đứng ở cổng đòi đi tiếp.',
      captions: [
        CAP('Hôm nay dắt chó đi dạo. Kèm 30 người dắt dép đi theo.', '@lang_vietHung', 'con chó còn vẫy chào bọn tôi 🐕'),
        CAP('Bạn mới của tôi thích đi xe máy hơn cả Béo.', '@beo_tahien', '😡'),
        CAP('Đã trả chó về. Chó không muốn về.', '@chu_cho', 'lần sau mang nó đi tiếp đi, nhà tôi được ngủ'),
      ],
    },
    {
      id: 'ch8m40', num: 40, title: 'Rải đinh 📒', type: 'ch8_nails', reward: 95000,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'Hàng Bạc #5, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Rải đinh 4 điểm dọc đường, phi thẳng về điểm hẹn rồi dắt bộ xe tới tiệm vá',
        objEn: 'Scatter nails at 4 spots, ride straight back, then walk the bike into the repair shop',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Việc hôm nay: tiệm vá xe của thằng đối thủ, ở đầu con ngõ tối kia. Rải đinh trước tiệm nó rồi biến mất — điểm rải là cột sáng vàng, rải xong thì đi thẳng, đừng dừng lại.' },
        { sp: 'Minh', vi: 'Sao anh lại bảo đừng dừng lại ạ?' },
        { sp: 'Đại ca', vi: 'Cán phải sợi đinh của mình thì khó đường về. Còn đầu ngõ... tự nhiên xe xẹp là chuyện của mình rồi, dắt bộ vào tiệm ông Ba vá "giá đặc biệt" nhé.' },
      ],
      objective: {
        vi: 'Rải đinh ở 4 điểm dọc đường, rồi phi thẳng về điểm hẹn — đừng dừng lại. Cán đúng sợi đinh của mình rồi dắt bộ xe tới tiệm vá.',
        en: 'Scatter nails at 4 spots, then ride straight back to the meeting point — no stopping. Run over your own nail and walk the bike into the shop.',
      },
      params: { fractions: [0.35, 0.6, 0.85, 1.0], stopR: 10, leaveR: 12, walkR: 12, nagCd: 5 },
      success: [
        { sp: '', vi: 'Ông Ba vá xe với nụ cười chiến thắng: "Giá đặc biệt cho người quen — gấp đôi!" Sợi đinh trong túi áo Minh vẫn chưa hết lạnh.' },
      ],
      fail: [
        { sp: '', vi: 'Chuyện ngoài dự tính lại xảy ra — nhiệm vụ dang dở. Thử lại: rải đủ 4 điểm, phi thẳng về điểm hẹn, rồi dắt bộ tới tiệm vá ông Ba.' },
      ],
      joke: 'về nhà tự cán đinh của chính mình. Tiệm vá gần nhất là tiệm vừa bị rải.',
      captions: [
        CAP('Luật quả táo không chừa một ai 🍎', '@tiemva_ongBa', 'vá cho cháu giá đặc biệt: gấp đôi 😏'),
        CAP('Hôm nay đi bộ. Lý do: kỹ thuật.', '@anhPhong_CSKV', '📒'),
        CAP('Gieo gió gặt bão. Gieo đinh gặt... đinh.', '@baTu_nuocche', 'đúng rồi'),
      ],
    },
  ],
};
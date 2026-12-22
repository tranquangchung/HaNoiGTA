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
  const head = new T.Mesh(new T.SphereGeometry(0.26, 12, 10), skin);
  head.position.set(0, 1.62, 0); g.add(head);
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
  good: { vi: '💬 Người xem tăng vọt — comment flood luôn!', en: 'Viewers surge — comments flooding!' },
  meh: { vi: '💬 Vài người ở lại, vài người bấm đi...', en: 'Some stay, some leave...' },
  bad: { vi: '💬 "Bỏ live thôi anh..." — người xem tụt', en: '"Leaving the stream..." — viewers drop' },
};
const LIVE_EVENTS = [
  {
    id: 'moodong',
    lines: [
      { sp: 'Comment', vi: '"Follow kênh đi anh! Kênh bao giờ mới live lại?"' },
      { sp: 'Tùng Xích', vi: 'Có người hỏi kìa. Mở màn phải giữ chân người xem đã — em chọn câu đi.' },
    ],
    choices: [
      { tone: 'good', delta: 16, vi: '"Anh em! Hôm nay collab với giang hồ mạng 200k follow — bấm theo dõi đi, nước thần kỳ sắp mở nắp!"' },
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
      { sp: 'Camera', vi: 'Camera lia ngang qua... đầu hói bóng loáng của Tùng Xích. Comment scroll chậm lại.' },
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
      { tone: 'meh', dt: 0.05, vi: '"Cho fan chụp ảnh lưu niệm — kèm creation pose của Tùng Xích"' },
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
  const goal = K.resolveSpot('hangbuom');
  st.gx = goal.x; st.gz = goal.z;
  st.d0 = Math.max(1, dpt(spot, goal));
  st.dGoal = st.d0;
  K.setBeacon([{ x: st.gx, z: st.gz, color: K.KIT.uiGreen, h: 16 }]);
  K.toast('Tùng Xích đã ngồi sau xe — live vẫn đang chạy. Đi êm tới Hàng Buồm, giữ mặt nghiêm!', 'Tung Xich is on the back — the live is still running. Ride smooth to Hang Bo, keep a straight face!', '#ffd166');
}
function tickStern(h, st, def, K) {
  const P = def.params;
  if (st.over) return;
  st.nagCd = (st.nagCd || 0) - h;
  if (rideNag(K, st, h, 'Chở Tùng Xích đi giải quyết — phải ngồi trên xe!', 'Drive Tung Xich to the showdown — get on the scooter!', P.nagCd)) return;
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
  if (dGoal < P.goalR) { st.over = true; K.succeed(); return; }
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
  // bước ô oqStreet; giao lộ 6 bước từ mép phía đông × 2 bước từ mép phía bắc.
  hangbuom: (city, LAYOUT) => {
    const lay = (LAYOUT && LAYOUT.oq) || { x0: 320, z1: -60 };
    const step = (LAYOUT && LAYOUT.oqStreet) || 62;
    return { x: lay.x0 + 6 * step, z: lay.z1 - 2 * step, name: 'Hàng Buồm' };
  },
  // Hàng Bạc #5 — chỗ đứng của Đại ca (khách kính đen): ô 3 bước từ west × 4 bước
  // từ north của ô Phố Cổ.
  hangbac: (city, LAYOUT) => {
    const lay = (LAYOUT && LAYOUT.oq) || { x0: 320, z1: -60 };
    const step = (LAYOUT && LAYOUT.oqStreet) || 62;
    return { x: lay.x0 + 3 * step, z: lay.z1 - 4 * step, name: 'Hàng Bạc #5' };
  },
};

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch8_live: { init: initLive, tick: tickLive, hud: hudLive, key: () => false, end: endLive },
  ch8_stern: { init: initStern, tick: tickStern, hud: hudStern, key: () => false, end: endStern },
  ch8_deal: { init: initDeal, tick: tickDeal, hud: hudDeal, key: () => false, end: endDeal },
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
        vi: 'Giữ thanh người xem trên 0% qua 5 sự kiện live — mỗi sự kiện chọn 1 câu trả lời; người xem tụt về 0 là thất bại. Vượt qua 5 sự kiện là xong.',
        en: 'Keep the viewer bar above 0% through 5 live events — pick one answer each; viewers at 0% means fail. Clear all 5 events to win.',
      },
      params: { events: 5, firstCd: 8, eventCd: 15, drain: 1.1, start: 55, max: 100 },
      success: [
        { sp: '', vi: 'Live kết thúc trong tiếng comment flood. Tùng Xích đếm follow mới: +200k. "Tóc chưa mọc mà follow thì mọc thật!"' },
      ],
      fail: [
        { sp: '', vi: 'Người xem rớt sạch để lại đúng 1 comment: "buôn nước lã". Thử lại — chọn câu chắc ăn hơn, đừng để thanh về 0!' },
      ],
      joke: 'camera quay đúng cái đầu hói của Tùng Xích. "Đó là thí nghiệm đối chứng!"',
      captions: [
        CAP('Collab với giang hồ mạng 200k follow. Tóc chưa mọc nhưng follow thì mọc 📈', '@tungxich_official', 'nhớ bấm theo dõi 🙏'),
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
        objEn: 'Drive Tung Xich to Hang Bo without losing your face',
      },
      intro: [
        { sp: 'Tùng Xích', vi: 'Hội Hàng Buồm rủ tôi đi "giải quyết" — cần người giữ mặt! Suốt đường live vẫn đang chạy đấy.' },
        { sp: 'Tùng Xích', vi: 'Em giữ mặt nghiêm, lái êm thôi — ga quá hoặc bẻ lái vội là thanh căng đầy, mà đầy thì toang.' },
        { sp: 'Minh', vi: 'Giải quyết... cái gì vậy anh?' },
      ],
      objective: {
        vi: 'Chở Tùng Xích tới Hàng Buồm (cột mốc) mà không được mất mặt: thanh căng 0–100% — tăng khi chạy quá tốc độ hoặc bẻ lái, giảm khi đi êm. Có 3 sự kiện chọn câu dọc đường; căng tới 100% là thất bại.',
        en: 'Drive Tung Xich to Hang Bo without breaking: tension 0–100% — rises when speeding or jerking the steering, falls when smooth. 3 choice events en route; tension at 100% = fail.',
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
        objVi: 'Nói chuyện với Đại ca ở Hàng Bạc #5. Nhận việc là xong; từ chối thì anh ta hỏi lại — từ chối đủ 3 lần là mất cơ hội',
        objEn: 'Talk to the Big Brother at Hang Bac #5. Accepting completes the mission; declining makes him ask again — three declines lose the chance',
      },
      intro: [
        { sp: 'Khách kính đen', vi: 'Ngồi đi. Lần trước em bo anh 500k — lần này anh mời em một việc: có người cần gặp, có đồ cần chở.' },
        { sp: 'Khách kính đen', vi: 'Nội quy chỉ ba câu. Em nghe cho hết đã rồi tính nhận hay không.' },
        { sp: 'Minh', vi: '(Khách kính đen đẩy một phong bì qua mặt bàn — trên đó chỉ viết ba câu.)' },
      ],
      objective: {
        vi: 'Nói chuyện với Đại ca ở #5 Hàng Bạc. Nhận việc là xong nhiệm vụ; từ chối thì Đại ca hỏi lại — từ chối đủ 3 lần là mất cơ hội (thất bại, thử lại được).',
        en: 'Talk to the Big Brother at Hang Bac #5. Accepting completes the mission; declining makes him ask again — three declines lose the chance (fail, retryable).',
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
  ],
};
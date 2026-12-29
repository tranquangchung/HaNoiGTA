// src/addons/story_ch8.js
// Chương 8 — Giang hồ là bể thính (nhiệm vụ 36–40). File SẠCH: không import tĩnh —
// mọi thứ lấy từ K (toolkit do khung story.js cấp), ngoại lệ DUY NHẤT là import động
// tro_nemdep.js cho minigame NÉM DÉP ở m39 (có .catch, thiếu là chơi thường).
// Xem CHUNG.md cho hợp đồng chương.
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

// ------------------------------------------------------------------ đạo cụ m36: camera rig + Quang Xích đầu hói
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
  const real = K.realPerson && K.realPerson(0x3ad5a0, 'Quang Xích');
  if (real) return real;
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
  good: { vi: '💬 Người xem tăng vọt, bình luận nhảy liên tục!', en: 'Viewers surge — comments flooding!' },
  meh: { vi: '💬 Vài người ở lại, vài người bấm đi...', en: 'Some stay, some leave...' },
  bad: { vi: '💬 "Bỏ live thôi anh..." — người xem bỏ đi rồi', en: '"Leaving the stream..." — viewers drop' },
};
const LIVE_EVENTS = [
  {
    id: 'moodong',
    lines: [
      { sp: 'Bình luận', vi: '"Kênh này bao giờ mới live thế? Em chờ từ chiều tới giờ rồi!"' },
      { sp: 'Quang Xích', vi: 'Có người hỏi kìa! Mở màn là quan trọng nhất đấy, em nói đi!' },
    ],
    choices: [
      { tone: 'good', delta: 16, vi: '"Live ngay bây giờ đây anh em! Ở lại xem anh Quang mọc tóc trực tiếp!"' },
      { tone: 'meh', delta: 5, vi: '"Vâng live đây ạ, mà... mọi người có nghe thấy gì không?"' },
      { tone: 'bad', delta: -16, vi: '"Chắc hôm nay live nốt thôi, ít người quá"' },
    ],
  },
  {
    id: 'banmuonay',
    lines: [
      { sp: 'Bình luận', vi: '"Cái chai trên tay là cái gì thế anh?"' },
      { sp: 'Quang Xích', vi: '(thì thầm) "Nói cho nó khoa học vào. Có chữ phân tử là được."' },
    ],
    choices: [
      { tone: 'good', delta: 18, vi: '"Đây là nước mọc tóc phân tử! Thành phần gồm có nước, và phân tử!"' },
      { tone: 'meh', delta: 5, vi: '"Cũng là nước thôi anh em, uống cho đỡ khát"' },
      { tone: 'bad', delta: -18, vi: '"Đây là... nước lã. Ấy, đừng ai chụp màn hình!"' },
    ],
  },
  {
    id: 'thidau',
    lines: [
      { sp: 'Bình luận', vi: '"500k một chai cơ à? Uống vào tóc mọc thật không anh?"' },
      { sp: 'Minh', vi: 'Câu này khó đấy anh Quang ạ...' },
    ],
    choices: [
      { tone: 'good', delta: 20, vi: '"Quan trọng là niềm tin! Tin bao nhiêu thì tóc mọc bấy nhiêu"' },
      { tone: 'meh', delta: 6, vi: '"Chuyện tóc tai còn tùy người anh ạ"' },
      { tone: 'bad', delta: -20, vi: '"Cứ chuyển tiền trước đi rồi tính"' },
    ],
  },
  {
    id: 'thidauong',
    lines: [
      { sp: 'Camera', vi: 'Camera lia ngang qua cái đầu hói bóng loáng của Quang Xích. Khung chat bỗng im phăng phắc.' },
    ],
    choices: [
      { tone: 'good', delta: 16, vi: '"Đó là thí nghiệm đối chứng! Phải có người không uống thì mới so sánh được chứ!"' },
      { tone: 'meh', delta: 4, vi: '"Ấy, camera hạ thấp xuống một chút"' },
      { tone: 'bad', delta: -14, vi: '"Anh ấy hói từ bé, không tính"' },
    ],
  },
  {
    id: 'camon',
    lines: [
      { sp: 'Bình luận', vi: '"Sắp hết live rồi à? Mai có live nữa không anh?"' },
      { sp: 'Quang Xích', vi: 'Câu cuối rồi đấy Minh. Nói câu nào cho người ta nhớ mãi vào!' },
    ],
    choices: [
      { tone: 'good', delta: 17, vi: '"Có chứ! Mai mọi người vào đếm xem tóc anh Quang mọc được mấy sợi nhé!"' },
      { tone: 'meh', delta: 6, vi: '"Cảm ơn anh em đã xem, chào anh em nhé"' },
      { tone: 'bad', delta: -17, vi: '"Chưa biết, còn tùy hôm nay bán được không"' },
    ],
  },
];

function initLive(st, def, spot, K) {
  const P = def.params;
  st.viewers = P.start; st.events = 0; st.eventT = P.firstCd;
  st.talking = false; st.over = false;
  st.rig = cameraRig(K); K.addProp(st.rig, K.px() + 2.5, K.pz() + 1.5);
  st.tung = baldNpc(K); K.addProp(st.tung, K.px() - 2.5, K.pz() + 1.5);
  K.toast('Live bắt đầu! Giữ người xem trên 0% qua ' + P.events + ' câu hỏi, trả lời cho khéo nhé.', 'Live started! Keep viewers above 0% through ' + P.events + ' events — pick your lines wisely.', '#ffd166');
}
function fireLiveEvent(st, def, K) {
  const P = def.params;
  const ev = LIVE_EVENTS[st.events % LIVE_EVENTS.length];
  st.events++;
  st.eventT = P.eventCd;
  st.talking = true;
  const choices = shuffle(ev.choices.slice());
  K.talk(ev.lines, { recap: true,
    choices,
    onPick: (c) => {
      st.talking = false;
      st.viewers = K.clamp(st.viewers + c.delta, 0, P.max);
      const r = LIVE_REACT[c.tone] || LIVE_REACT.meh;
      K.toast(r.vi, r.en, c.tone === 'good' ? '#8aff6a' : c.tone === 'bad' ? '#ff4d6d' : '#ffd166');
      if (st.viewers <= 0) {
        st.over = true;
        K.toast('Người xem bỏ đi hết rồi. Quang Xích ôm đầu, tóc không có để mà vò.', 'Live failed — everyone left. Try again!', '#ff4d6d');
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
    K.toast('Người xem bỏ đi hết rồi. Quang Xích ôm đầu, tóc không có để mà vò.', 'Live failed — everyone left. Try again!', '#ff4d6d');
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
      { sp: 'Fan', vi: '"A! Anh Quang Xích! Anh Minh! Cho em xin chữ ký với!"' },
      { sp: 'Quang Xích', vi: '(thì thầm) "Đang đi giải quyết đấy. Mặt phải lạnh vào!"' },
    ],
    choices: [
      { tone: 'good', dt: -0.3, vi: '"Gật đầu một cái, mặt lạnh như tiền"' },
      { tone: 'meh', dt: 0.05, vi: '"Dừng lại cho fan chụp một tấm ảnh"' },
      { tone: 'bad', dt: 0.3, vi: '"Cười toe toét, giơ hai ngón tay"' },
    ],
  },
  {
    id: 'phong',
    lines: [
      { sp: 'Đường phố', vi: 'Anh Phong đi tuần ngang qua, nhìn chằm chằm.' },
      { sp: '', vi: 'Quang Xích tự nhiên ngồi thẳng lưng, cài lại dây mũ.' },
    ],
    choices: [
      { tone: 'good', dt: -0.3, vi: '"Đi đúng tốc độ, mặt như đang đi làm"' },
      { tone: 'meh', dt: 0.1, vi: '"Đi thật chậm, mắt nhìn đi chỗ khác"' },
      { tone: 'bad', dt: 0.35, vi: '"Rú ga phóng vọt qua mặt anh Phong"' },
    ],
  },
  {
    id: 'den',
    lines: [
      { sp: 'Đèn đỏ', vi: 'Đèn vừa chuyển đỏ. Xe phía sau bấm còi giục.' },
    ],
    choices: [
      { tone: 'good', dt: -0.3, vi: '"Dừng lại. Giang hồ cũng phải chờ đèn đỏ"' },
      { tone: 'meh', dt: 0.1, vi: '"Dừng lại, nhưng lấn vạch một tí cho oai"' },
      { tone: 'bad', dt: 0.3, vi: '"Vượt luôn, live đang quay cũng kệ"' },
    ],
  },
];
const STERN_REACT = {
  good: { vi: '😐 Quang Xích gật đầu: "Chuẩn. Nhìn em anh còn sợ."', en: 'Quang Xich nods: "Good. That is the straight face."' },
  meh: { vi: '😑 Quang Xích thở dài: "Thôi... được."', en: 'Quang Xich sighs: "Well... fine."' },
  bad: { vi: '😱 Quang Xích: "Trời ơi, live quay hết rồi! Còn gì là giang hồ nữa!"', en: 'Quang Xich: "What was that! The live saw everything!"' },
};

function initStern(st, def, spot, K) {
  const P = def.params;
  st.tension = 0; st.evIdx = 0; st.talking = false; st.over = false; st.warned = false; st.nagCd = 0;
  st.phase = 'pickup';
  const bs = K.kerb(spot);   // điểm đón Quang Xích: vỉa hè, không giữa lòng đường
  st.pick = { x: bs.x, z: bs.z };
  const goal = K.resolveSpot('hangbuom');
  st.gx = goal.x; st.gz = goal.z;
  st.d0 = Math.max(1, dpt(spot, goal));
  st.dGoal = st.d0;
  // LOI #56 (GOPY mục C): Quang Xích là hành khách thật — đứng ở điểm đón (chính chỗ
  // anh ấy giao nhiệm vụ), xe dừng gần thì đi tới trèo lên yên sau. Áo teal 0x3ad5a0
  // + quần 0x33507a giữ nhận diện như prop cũ (lib không có option cạo đầu).
  // Headless (không scene) -> prop cũ bám đuôi xe như trước.
  st.h = K.pax({ x: bs.x, z: bs.z, tpl: 2, palette: { shirt: 0x3ad5a0, pants: 0x33507a }, name: 'Quang Xích' });
  if (st.h) {
    K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 16, label: 'Đón Quang Xích' }]);
  } else {
    st.phase = 'ride';
    st.tung = baldNpc(K); K.addProp(st.tung, K.px(), K.pz());
    K.setBeacon([{ x: st.gx, z: st.gz, color: K.KIT.uiGreen, h: 16 }]);
  }
  K.toast('Dừng xe sát chỗ Quang Xích để đón anh ấy, rồi chở tới Hàng Buồm.', 'Quang Xich waits at the pickup — stop close so he climbs on the back. The live is still running. Ride smooth to Hang Buom, keep a straight face!', '#ffd166');
}
function tickStern(h, st, def, K) {
  const P = def.params;
  if (st.over) return;
  st.nagCd = (st.nagCd || 0) - h;
  if (rideNag(K, st, h, 'Chở Quang Xích đi giải quyết — phải ngồi trên xe!', 'Drive Quang Xich to the showdown — get on the scooter!', P.nagCd)) return;
  // LOI #56: Quang Xích chưa ngồi sau (chưa đón / xuống lề vì offMax / bị bắt) ->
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
          K.toast('Quang Xích lên xe rồi, điện thoại vẫn đang live. Đi êm tới Hàng Buồm, mặt phải thật ngầu!', 'Quang Xich is on the back — the live is still running. Ride smooth to Hang Buom, keep a straight face!', '#ffd166');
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
    K.toast('Sắp phì cười rồi! Đi chậm lại, đừng bẻ lái gấp!', 'Your face is cracking — ease off, no jerky steering!', '#ff4d6d');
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
    K.talk(ev.lines, { recap: true,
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
  // phải dừng xe mới thả khách, chạy ngang qua không tính
  if (dGoal < 9 && K.speed() < 2) {
    st.over = true;
    // LOI #56: Quang Xích xuống xe, bước vào lề rồi nhiệm vụ mới kết — không để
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
    prog: en ? 'Escorting Quang Xich — ' + m + ' m left · tension ' + pct + '%'
      : 'Chở Quang Xích đi giải quyết — còn ' + m + ' m · căng: ' + pct + '%',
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
  { sp: 'Đại ca', vi: 'Sao? Nhận việc không?' },
];
const DEAL_ASK_2 = [
  { sp: 'Đại ca', vi: 'Anh hỏi lại nhé. Lương trả tiền mặt, có cơm trưa.' },
  { sp: 'Đại ca', vi: 'Người ta xếp hàng xin việc này đấy. Nhận không?' },
];
const DEAL_ASK_3 = [
  { sp: 'Đại ca', vi: 'Anh hỏi lần cuối. Thêm cả tiền xăng, tiền gửi xe.' },
  { sp: 'Đại ca', vi: 'Có thưởng Tết nữa. Nhận hay không?' },
];

function initDeal(st, def, spot, K) {
  const P = def.params;
  st.declined = 0; st.talking = false; st.over = false;
  st.talkT = P.talkDelay; st.asked = false;
  K.toast('Khách kính đen đang chờ ở số 5 Hàng Bạc, tới nói chuyện đi...', 'The man in dark glasses waits at Hang Bac #5 — go talk to him...', '#ffd166');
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
// không có POI Việt Hưng, xem báo cáo). Các pha: 'go' — đạp xe tới giữa làng (beacon xanh);
// 'meet' — chú Chiến chủ chó vui vẻ cho mượn (hội thoại); 'flee' — cún ngồi sau xe, dân làng
// cầm gậy dép đuổi theo; 'nemtalk'/'nemdep' — code164: gần cổng làng dân làng chặn đường
// bằng sạp hàng, minigame NÉM DÉP (tro_nemdep.js, lượt chơi-Minh-dân làng, nhìn ngang);
// 'gate' — sạp mở, chở cún ra cổng làng khi đang ngồi trên xe — K.hoso(vi, en, 'dog')
// rồi succeed. Thua minigame (dính 3 phát) chỉ ném lại đoạn đó, không hỏng nhiệm vụ.
// tro_nemdep.js import động (như story_ch2.js); nếu không nạp được (smoke/headless) thì
// bỏ qua minigame, vẫn ra cổng được. Đạo cụ dựng hình fresh qua K.THREE rồi addProp.
let NDP_MOD = null;
import('./tro_nemdep.js').then((m) => { NDP_MOD = m; }).catch(() => null);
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
function villagerProp(K, shirt, who) {
  const real = K.realPerson && K.realPerson(shirt, who || 'Dân làng');
  if (real) return real;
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
  // chú Chiến (chủ chó): người làng + nón lá (hình trụ thuôn)
  const T = K.THREE;
  const real = K.realPerson && K.realPerson(0x6d4520, 'Chú Chiến');
  if (real) return real;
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
  // chờ ở làng; hết nói chuyện với chú Chiến thì tới xe trèo lên. Headless (không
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
  K.toast('Tới làng ven đô (lá cờ xanh) để đón con chó đi chơi!',
    'Big Brother wants the rival\'s dog for a "joyride" — ride to the fringe village (green flag)!', '#ffd166');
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
  K.toast('Cún lên xe rồi! Cả làng tưởng trộm chó, cầm dép đuổi theo kìa! Chạy ra cổng làng mau!',
    'The pup is on the bike — the whole village chases, sandals flying! Reach the village gate!', '#ff4d6d');
}
function ownerMeet(st, def, K) {
  st.phase = 'meet'; st.talking = true;
  K.talk([
    { sp: 'Chú Chiến (chủ chó)', vi: 'Mượn con chó này á? Nó sủa từ 5 giờ sáng tới giờ, chú đang nhức hết cả đầu.' },
    { sp: 'Chú Chiến', vi: 'Đi chơi một hôm à? Đi hai hôm cũng được. Nhưng nhớ trả nhé, mà nó sợ dép lắm đấy.' },
    { sp: 'Minh', vi: 'Dạ. Mà chú nhớ báo cho làng biết là cháu MƯỢN nhé... Chú ơi?' },
  ], { after: () => { st.talking = false; startFlee(st, def, K); } });
}
function dogCaught(st, def, K) {
  const P = def.params;
  st.talking = true;
  K.talk([
    { sp: '', vi: 'Một ông cầm dép chặn đầu xe! (đã dính ' + st.miss + '/' + P.maxMiss + ' lần) Làm gì đây?' },
  ], {
    choices: shuffle([
      { vi: 'Vít ga phóng thẳng qua', tone: 'good', act: 'escape' },
      { vi: 'Bấm còi rồi lách sang bên', tone: 'good', act: 'escape' },
      { vi: 'Phanh lại giải thích là mình mượn chó', tone: 'bad', act: 'hit' },
    ]),
    onPick: (c) => {
      st.talking = false;
      if (c.act === 'hit') {
        st.miss++;
        st.cool = 2;
        K.toast('Chưa kịp giải thích thì dép đã bay tới! Cún sợ quá! (' + st.miss + '/' + P.maxMiss + ')',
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
      K.toast('Thoát rồi, chạy tiếp!', 'Escaped — keep riding!', '#8aff6a');
    },
  });
}
// ---- minigame NÉM DÉP (code164): đối thoại mở màn + mount/pha gate ----
function startNemdep(st, def, K) {
  st.phase = 'nemtalk'; st.talking = true;
  st.nd = { mod: NDP_MOD, G: null, handle: null };
  K.talk([
    { sp: 'Dân làng', vi: 'Thằng kia! Bỏ con chó xuống!' },
    { sp: 'Minh', vi: 'Cháu mượn thật mà! Cháu có hỏi rồi!' },
    { sp: 'Dân làng', vi: 'Trộm nào chẳng bảo thế! Bà con đâu, tháo dép ra!' },
  ], { after: () => mountNemdep(st, def, K) });
}
function mountNemdep(st, def, K) {
  st.talking = false; st.phase = 'nemdep';
  const mod = st.nd.mod;
  if (!mod || !K.ctx || !K.ctx.scene || !K.THREE || !K.THREE.Points) {
    // headless/smoke: không mount được — bỏ qua minigame, ra cổng luôn
    st.ndDone = true; st.nd = null; st.phase = 'gate'; st.winT = 0;
    K.setBeacon([{ x: st.gx, z: st.gz, color: K.KIT.uiGreen, h: 16 }]);
    return;
  }
  // sạp chặn cổng, đặt trong làng 8 m; +s hướng từ Minh về phía cổng
  const dx = st.gx - st.cx, dz = st.gz - st.cz;
  const d = Math.max(1, Math.hypot(dx, dz));
  const ux = dx / d, uz = dz / d;
  const O = { x: st.gx - ux * 8, z: st.gz - uz * 8 };
  const G = mod.newGame((Math.random() * 1e9) | 0);
  st.nd.G = G;
  st.nd.handle = mod.mount(K, {
    O, u: { x: ux, z: uz }, G,
    villagers: (st.vills || []).map((v) => v.g),
    onEvent: (ev, g) => ndEvent(st, def, K, ev, g),
  });
  if (st.h && st.h.grp) st.h.grp.visible = false;   // cún do mount vẽ, pax giữ nguyên ghế
  K.setBeacon([]);
  K.toast(mod.INSTR.vi, mod.INSTR.en, '#ffd166');
}
function ndEvent(st, def, K, ev, G) {
  if (ev.t === 'lose') {
    K.toast('Dính ba phát dép, cún nhảy xuống đứng về phe dân làng. Ném lại nhé!',
      'Three sandals hit — the pup jumps down and sides with the villagers. Throw them back!', '#ff4d6d');
    const nd = st.nd;
    if (nd) {
      const ng = nd.handle ? nd.handle.replay() : (nd.mod ? nd.mod.replayGame(G) : null);
      if (ng) nd.G = ng;
    }
  } else if (ev.t === 'win') {
    nemWin(st, def, K);
  } else if (ev.t === 'hitMinh' && ev.type === 'ong') {
    K.toast('Tổ ong trúng trán! Có cả vân.', 'Honeycomb slipper right on the forehead — you can even see the weave.', '#ff4d6d');
  }
}
function nemWin(st, def, K) {
  st.phase = 'nemwin'; st.talking = true;
  K.talk([
    { sp: 'Trưởng làng', vi: 'Khoan! Nó ném trả dép à? Trộm chó ai lại trả dép bao giờ!' },
    { sp: 'Dân làng', vi: 'Ừ nhỉ. Mà trả đúng đôi nữa.' },
    { sp: 'Trưởng làng', vi: 'Thế thì đi đi cháu. Chiều nhớ đưa nó về, với cả đưa hộ bác chiếc bên trái.' },
  ], {
    after: () => {
      st.talking = false; st.phase = 'gate'; st.winT = 1.4;
      K.setBeacon([{ x: st.gx, z: st.gz, color: K.KIT.uiGreen, h: 16 }]);
      if (st.nd && st.nd.handle) st.nd.handle.openStall();
    },
  });
}
function finishNem(st, K) {
  if (st.nd && st.nd.handle) { try { st.nd.handle.dispose(); } catch (e) { /* ignore */ } }
  if (st.h && st.h.grp) st.h.grp.visible = true;
  st.nd = null; st.ndDone = true;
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
  if (st.phase === 'nemdep') {
    const nd = st.nd;
    if (!nd) { st.phase = 'gate'; return; }
    if (nd.handle) return;                    // trình duyệt: mount tự dẫn sim + event
    const G = nd.G;
    if (!G || G.over) return;
    if (!nd.mod) { st.ndDone = true; st.nd = null; st.phase = 'gate'; st.winT = 0; return; }
    let rem = h;
    while (rem > 1e-6) { const s2 = Math.min(rem, 1 / 30); nd.mod.stepGame(G, s2); rem -= s2; }
    for (const ev of nd.mod.drainEvents(G)) ndEvent(st, def, K, ev, G);
    return;
  }
  if (st.phase === 'gate') {
    if (st.winT > 0) {                        // chờ sạp mở ra (mount còn ghim người chơi)
      st.winT -= h;
      if (st.winT <= 0) finishNem(st, K);
      return;
    }
    const dh = st.h;
    if (dh && !dh.gone && dh.st !== 'seat') {
      if (dh.st === 'idle' || dh.st === 'wait' || dh.st === 'home') {
        if (K.onScooter() && K.speed() < 10
          && K.dist(dh.grp.position.x, dh.grp.position.z) < 13) dh.board({});
      }
      return;
    }
    st.dGoal = K.dist(st.gx, st.gz);
    if (st.dGoal < P.goalR) {
      st.over = true;
      const fin = () => {
        K.hoso('Mượn chó đi chơi, trả lại nguyên vẹn',
          'Joyride with the village pup — dog returned safe, bike unscratched', 'dog');
        K.succeed([]);
      };
      if (dh && !dh.gone && dh.st === 'seat') { dh.alight({ after: fin }); return; }
      fin();
    }
    return;
  }
  if (st.phase !== 'flee') return;
  if (rideNag(K, st, h, 'Cún đang ngồi sau xe đợi kìa, lên lái đi!', 'The pup is riding behind — get on the bike!', P.nagCd)) return;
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
          K.toast('Chưa đón cún mà! Quay lại làng đã!',
            'The pup is not on the bike yet — go back and get him!', '#ffd166');
        }
      }
    }
    return;
  }
  if (st.dog) st.dog.position.set(K.px(), 0, K.pz());   // headless: prop cũ bám chân
  st.dGoal = K.dist(st.gx, st.gz);
  // code164: gần cổng làng thì dân làng chặn đường — mở minigame NÉM DÉP
  if (st.dGoal < (P.nemTrig || 26) && !st.nd && !st.ndDone) { startNemdep(st, def, K); return; }
  if (st.dGoal < P.goalR) {
    st.over = true;
    // LOI #56: cún nhảy xuống cổng, chạy bộ vào lề rồi mới kết — "trả nó nguyên vẹn".
    const fin = () => {
      K.hoso('Mượn chó đi chơi, trả lại nguyên vẹn',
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
        : 'Tới làng ven đô mượn chó, còn ' + Math.round(st.dGoal || 0) + ' m',
      bar: -1,
    };
  }
  if (st.phase === 'meet') {
    return { prog: en ? 'Talking with the dog owner...' : 'Đang nói chuyện với chủ chó...', bar: -1 };
  }
  if (st.phase === 'nemdep' || st.phase === 'nemtalk' || st.phase === 'nemwin') {
    const nd = st.nd, G = nd && nd.G, mod = nd && nd.mod;
    if (!G || !mod) return { prog: en ? 'Villagers block the gate!' : 'Dân làng chặn cổng!', bar: -1 };
    const sand = mod.SANDALS[G.round % mod.SANDALS.length];
    const wind = G.wind > 0.3 ? ' →' : (G.wind < -0.3 ? ' ←' : ' ·');
    const prog = en
      ? 'Sandal fight — down ' + G.down + '/4 · hits ' + G.hits + '/3 · ' + sand.en + ' · wind' + wind
      : 'Ném dép — hạ ' + G.down + '/4 · dính ' + G.hits + '/3 · ' + sand.vi + ' · gió' + wind;
    const bar = G.charging ? Math.max(0, Math.min(1, G.power))
      : (G.phase === 'nemdep' ? Math.max(0, Math.min(1, (G.aimLeft == null ? 6 : G.aimLeft) / (mod.AIM_TIME || 6))) : 0);
    return { prog, bar };
  }
  return {
    prog: en ? 'Fleeing with the pup — gate ' + Math.round(st.dGoal || 0) + ' m (hit by slippers ' + (st.miss || 0) + '/' + P.maxMiss + ')'
      : 'Chở cún ra khỏi làng, còn ' + Math.round(st.dGoal || 0) + ' m tới cổng (dính dép ' + (st.miss || 0) + '/' + P.maxMiss + ')',
    bar: Math.max(0, Math.min(1, 1 - (st.dGoal || 0) / Math.max(1, st.dg0 || 1))),
  };
}
function endDog(st) {
  st.talking = false; st.over = true;
  // code164: minigame NÉM DÉP có thể còn đang chạy (giveUp/fail/thắng) —
  // dispose trả phím, camera, xe, dân làng về nguyên trạng trước khi cleanup.
  if (st.nd && st.nd.handle) { try { st.nd.handle.dispose(); } catch (e) { /* ignore */ } }
  st.nd = null;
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
  st.time = P.time; st.seen = false; st.seenT = -99;
  st.asked = false; // one-shot choice dialog at the first flag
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
  // Ông bảo vệ đi tuần: qua lại dọc tuyến, lệch một bên đường — random phía + vị
  // đầu mỗi lượt chơi để lần sau không giống lần trước.
  st.routeLen = Math.max(1, d);
  st.patSide = Math.random() < 0.5 ? 1 : -1;
  st.patT = 0.15 + Math.random() * 0.7; st.patDir = Math.random() < 0.5 ? 1 : -1;
  st.patSpd = P.patrolSpd * (0.85 + Math.random() * 0.3);
  const rx = -(st.hz - st.home.z), rz = (st.hx - st.home.x);
  const rl = Math.max(0.001, Math.hypot(rx, rz));
  st.patOff = { x: (rx / rl) * P.patrolOff * st.patSide, z: (rz / rl) * P.patrolOff * st.patSide };
  const pp = patrolPoint(st);
  st.pat = K.addProp(K.makeNpc(0x2f6fb3, null, 'Bảo vệ'), pp.x, pp.z);
  // Khoảng cách cho HUD — tick cập nhật lại mỗi giây; hud(st,def,en) không có K.
  st.dStop = K.dist(st.stops[0].x, st.stops[0].z);
  st.dHome = K.dist(st.home.x, st.home.z);
  st.dShop = K.dist(st.hx, st.hz);
  // label rõ ràng — tránh nearName gán tên phố gần đó (sai phố thật của điểm rải đinh)
  K.setBeacon([{ x: st.stops[0].x, z: st.stops[0].z, color: K.KIT.uiGold, h: 14, label: 'Điểm rải đinh 1/2' }]);
  K.toast('Rải đinh ở 2 lá cờ vàng. Ông bảo vệ nhìn sang thì chờ đã!',
    'Scatter nails at 2 spots in front of Ong Ba\'s shop. A guard patrols the street — wait until he looks away!', '#ffd166');
}
// Vị trí ông bảo vệ tại thời điểm hiện tại (trục home→tiệm, lệch bên patOff)
function patrolPoint(st) {
  return {
    x: st.home.x + (st.hx - st.home.x) * st.patT + st.patOff.x,
    z: st.home.z + (st.hz - st.home.z) * st.patT + st.patOff.z,
  };
}
// BUG_165752: public hook into the nails addon (setFlat/fixFlat are its public
// API). The m40 script says a nail rolls out of Minh's pocket at the alley
// mouth - without this call the puncture stayed narrative only and the scooter
// kept full throttle through the "walk" phase. Returns null when the addon
// isn't loaded so the mission never hard-depends on it.
function nailsApi(K) {
  try {
    return (K.ctx.addons || []).find((a) => a && a.id === 'nails' && typeof a.setFlat === 'function') || null;
  } catch (e) { return null; }
}
function tickNails(h, st, def, K) {
  const P = def.params;
  if (st.over) return;
  // Long clock (300s): careless play can still lose, newcomers get plenty of time
  st.time -= h;
  // code160: hết giờ ≠ bị bảo vệ bắt quả tang — thoại riêng cho hết giờ
  if (st.time <= 0) { st.time = 0; st.over = true; K.fail([{ sp: '', vi: 'Hết giờ rồi! Rải đinh chậm quá, chưa xong cả 2 điểm rải. Thử lại nhé!' }]); return; }
  // Ông bảo vệ đi tuần qua lại + soi tầm nhìn (trong P.sightR và đang quay về phía người chơi)
  st.patT += st.patDir * st.patSpd * h / st.routeLen;
  if (st.patT > 1) { st.patT = 1; st.patDir = -1; }
  if (st.patT < 0) { st.patT = 0; st.patDir = 1; }
  const pp = patrolPoint(st);
  if (st.pat) {
    st.pat.position.set(pp.x, st.pat.position.y, pp.z);
    st.pat.rotation.y = Math.atan2((st.hx - st.home.x) * st.patDir, (st.hz - st.home.z) * st.patDir);
  }
  const vx = K.px() - pp.x, vz = K.pz() - pp.z;
  const vd = Math.max(0.001, Math.hypot(vx, vz));
  const fx = Math.sin(st.pat.rotation.y), fz = Math.cos(st.pat.rotation.y);
  st.seen = vd < P.sightR && ((vx / vd) * fx + (vz / vd) * fz) > P.sightDot;
  if (st.phase === 'scatter') {
    const s = st.stops[st.i];
    st.dStop = K.dist(s.x, s.z);
    if (st.dStop < P.stopR) {
      // Một lần chọn lựa ở lá cờ đầu: chờ ông bảo vệ quay đi vs rải vội.
      // Chọn rải vội = bị bắt quả tang ngay (lối THUA của lối chơi cẩu thả).
      if (!st.asked) {
        st.asked = true;
        const opts = [
          { vi: 'Chờ ông ấy quay đi đã.', ok: true },
          { vi: 'Rải luôn cho nhanh, ông ấy không thấy đâu.', ok: false },
        ];
        st.optsNow = opts;
        K.talk([{ sp: 'Minh', vi: 'Đến điểm rải đinh đầu tiên. Ông bảo vệ vẫn đang đi tuần kia...' }], {
          choices: opts,
          onPick: (c) => {
            st.optsNow = null;
            if (c && c.ok) {
              K.toast('Minh giả vờ buộc dây giày, chờ ông bảo vệ quay đi.',
                'Ease back and hold your breath until the guard turns away.', '#8aff6a');
            } else {
              st.over = true;
              K.toast('Vừa cúi xuống thì ông bảo vệ quay lại. Ông ấy thấy hết!',
                'The instant you crouched to scatter, the guard turned around — he saw all of it.', '#ff4d6d');
              K.fail();
            }
          },
        });
        return;
      }
      if (st.seen) {
        // Đang bị nhìn: không rải được — chờ ông bảo vệ quay đi (throttle toast)
        if (st.t - st.seenT > P.nagSeenCd) {
          st.seenT = st.t;
          K.toast('Ông bảo vệ đang nhìn! Chờ ông ấy quay đi đã.',
            'The guard is looking right at you — hold still until he turns away!', '#ffd166');
        }
        return;
      }
      const g = K.addProp(nailStripProp(K), s.x, s.z);
      g.rotation.y = st.heading + (st.i % 2 ? 0.3 : -0.3);
      st.i++;
      if (st.i >= st.stops.length) {
        st.phase = 'leave';
        st.dl0 = Math.max(1, K.dist(st.home.x, st.home.z));
        K.setBeacon([{ x: st.home.x, z: st.home.z, color: K.KIT.uiGold, h: 14 }]);
        K.toast('Rải xong cả 2 điểm! Giờ đi thẳng về điểm hẹn, đừng dừng lại.',
          'Both spots down! Now ride straight back to the meeting point — no stopping, no looking back.', '#8aff6a');
      } else {
        K.toast('Rải xong điểm ' + st.i + '/2.', 'Nail strip down — ' + st.i + '/2.', '#8aff6a');
        K.setBeacon([{ x: st.stops[st.i].x, z: st.stops[st.i].z, color: K.KIT.uiGold, h: 14, label: 'Điểm rải đinh ' + (st.i + 1) + '/2' }]);
      }
    }
    return;
  }
  if (st.phase === 'leave') {
    st.dHome = K.dist(st.home.x, st.home.z);
    if (rideNag(K, st, h, 'Rải xong rồi thì đi xe về, đừng xuống xe!',
      'Nails are down — ride back, feet stay up!', P.nagCd)) return;
    if (st.dHome < P.leaveR) {
      st.phase = 'walk';
      // BUG_165752: make the puncture real at the pivot - nails.setFlat(true)
      // caps the ridden vehicle at FLAT_V (6 m/s), so "dắt bộ" is enforced.
      // setFlat clears flatV, so the cap applies to whatever the player rides.
      const na = nailsApi(K); if (na) na.setFlat(true);
      st.dw0 = Math.max(1, K.dist(st.hx, st.hz));
      K.setBeacon([{ x: st.hx, z: st.hz, color: K.KIT.uiRed, h: 14 }]);
      K.toast('Một cái đinh rơi từ túi áo Minh xuống ngay trước bánh xe... XẸP!',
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
        K.toast('Xe xẹp lốp rồi, xuống dắt bộ thôi!', 'Flat tire — get off and walk the bike!', '#ffd166');
      }
      return;
    }
    if (st.dShop < P.walkR) {
      st.over = true;
      K.hoso('Rải đinh rồi tự cán đinh, dắt xe vào tiệm ông Ba vá',
        'Scattered your own nails and ran over one — walked the bike into Ong Ba\'s shop', 'nails');
      K.succeed([]);
    }
  }
}
function hudNails(st, def, en) {
  const P = def.params;
  const n = P.fractions.length;
  const t = Math.max(0, Math.ceil(st.time || 0));
  if (st.phase === 'scatter') {
    const d = Math.round(st.dStop || 0);
    return {
      prog: st.seen
        ? (en ? 'GUARD IS LOOKING — wait, then scatter spot ' + (st.i + 1) + '/' + n + ' · ' + t + 's'
          : 'Ông bảo vệ đang nhìn, CHỜ đã! Điểm ' + (st.i + 1) + '/' + n + ' · còn ' + t + 's')
        : (en ? 'Scatter nails — spot ' + (st.i + 1) + '/' + n + ', ' + d + ' m · ' + t + 's'
          : 'Rải đinh: điểm ' + (st.i + 1) + '/' + n + ', còn ' + d + ' m · còn ' + t + 's'),
      bar: st.i / n * 0.8,
    };
  }
  if (st.phase === 'leave') {
    const dh = Math.round(st.dHome || 0);
    return {
      prog: en ? 'Nails down ' + n + '/' + n + ' — ride out, ' + dh + ' m to the alley mouth · ' + t + 's'
        : 'Rải xong ' + n + '/' + n + ', đi thẳng về, còn ' + dh + ' m ra đầu ngõ · còn ' + t + 's',
      bar: 0.8 + 0.1 * Math.max(0, Math.min(1, 1 - (st.dHome || 0) / Math.max(1, st.dl0 || 1))),
    };
  }
  const dw = Math.round(st.dShop || 0);
  return {
    prog: en ? 'FLAT TIRE — walk the bike to the shop, ' + dw + ' m · ' + t + 's'
      : 'XẸP LỐP! Dắt xe tới tiệm vá, còn ' + dw + ' m · còn ' + t + 's',
    bar: 0.9 + 0.1 * Math.max(0, Math.min(1, 1 - (st.dShop || 0) / Math.max(1, st.dw0 || 1))),
  };
}
// BUG_165752: the bike was walked into Ong Ba's shop - repair the tire on
// mission end so the player isn't left permanently flat (nails.fixFlat is the
// public API; story.js calls end(st, def, K) so K is available here).
function endNails(st, def, K) {
  st.over = true;
  const na = K && nailsApi(K); if (na) na.fixFlat();
}

// ------------------------------------------------------------------ SPOTS
export const SPOTS = {
  // Phố Cổ — điểm hẹn Quang Xích (khung tự snap về nút đường gần nhất).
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
  // số 5 Hàng Bạc — chỗ đứng của Đại ca (khách kính đen): ô 3 bước từ west × 2 bước
  // từ north của ô Phố Cổ.
  hangbac: (city, LAYOUT) => {
    const lay = (LAYOUT && LAYOUT.oq) || { x0: 320, z1: -60 };
    const step = (LAYOUT && LAYOUT.oqStreet) || 62;
    return { x: lay.x0 + 3 * step, z: lay.z1 - 2 * step, name: 'số 5 Hàng Bạc' };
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
  // _ndp: smoke/testInject module tro_nemdep thật (dynamic import không chạy được
  // khi nạp file qua data-URL); trình duyệt thì import động tự nạp.
  ch8_dog: { init: initDog, tick: tickDog, hud: hudDog, key: () => false, end: endDog, _ndp: (m) => { NDP_MOD = m; } },
  ch8_nails: { init: initNails, tick: tickNails, hud: hudNails, key: () => false, end: endNails },
};

// ------------------------------------------------------------------ CHAPTER
export const CHAPTER = {
  id: 8,
  title: 'Chương 8 — Giang hồ là bể thính',
  quote: 'Anh em mình cứ phải sống tử tế, nhớ bấm theo dõi kênh anh. — Quang Xích',
  missions: [
    {
      id: 'ch8m36', num: 36, title: 'Nước thần kỳ', type: 'ch8_live', reward: 70000,
      giver: {
        name: 'Quang Xích (giang hồ mạng)', short: 'Quang Xích',
        where: { vi: 'Góc Phố Cổ', en: 'Old Quarter corner' }, spot: 'oq',
        objVi: 'Giữ chân người xem live nước thần kỳ, trả lời khéo 5 câu hỏi',
        objEn: 'Hold the miracle-water live through 5 choice events',
      },
      intro: [
        { sp: 'Quang Xích', vi: 'Minh ơi! Hôm nay anh live bán nước mọc tóc, em phụ anh nhé!' },
        { sp: 'Quang Xích', vi: 'Em trả lời bình luận hộ anh, nói sao cho người ta đừng bỏ đi. Bí quá thì cứ nói "khoa học đã chứng minh".' },
        { sp: 'Minh', vi: 'Nước mọc tóc ạ? Thế... sao anh không uống?' },
      ],
      objective: {
        vi: 'Khách hỏi 5 câu, mỗi câu chọn một cách trả lời. Nói khéo thì người xem tăng, nói dở thì người xem bỏ đi. Còn 0% là thua.',
        en: 'Keep the viewer bar above 0% through 5 live events, picking one answer each. Viewers at 0% means fail; clear all 5 events to win.',
      },
      params: { events: 5, firstCd: 8, eventCd: 15, drain: 1.1, start: 55, max: 100 },
      success: [
        { sp: '', vi: 'Hết buổi live, Quang Xích có thêm 200 nghìn người theo dõi. "Tóc chưa mọc mà người theo dõi thì mọc thật!"' },
      ],
      fail: [
        { sp: '', vi: 'Người xem bỏ đi hết, để lại đúng một bình luận: "buôn nước lã". Thử lại nhé!' },
      ],
      joke: 'Camera quay đúng cái đầu hói của Quang Xích. "Đó là thí nghiệm đối chứng!"',
      captions: [
        CAP('Hợp tác với giang hồ mạng 200k người theo dõi. Tóc chưa mọc nhưng người theo dõi thì mọc 📈', '@quangxich_official', 'nhớ bấm theo dõi 🙏'),
        CAP('Khoa học chứng minh: nước mọc tóc làm mọc... đơn hàng.', '@khach_hoi', 'em mua 3 chai'),
        CAP('Đầu anh Quang sáng hơn xe LED của tôi.', '@quangxich_official', 'xóa đi em'),
      ],
    },
    {
      id: 'ch8m37', num: 37, title: 'Đi giải quyết', type: 'ch8_stern', reward: 90000, needBike: true,
      giver: {
        name: 'Quang Xích (giang hồ mạng)', short: 'Quang Xích',
        where: { vi: 'Góc Phố Cổ', en: 'Old Quarter corner' }, spot: 'oq',
        objVi: 'Chở Quang Xích tới Hàng Buồm mà không được mất mặt',
        objEn: 'Drive Quang Xich to Hang Buom without losing your face',
      },
      intro: [
        { sp: 'Quang Xích', vi: 'Hội Hàng Buồm hẹn anh ra "nói chuyện phải trái". Em chở anh đi! Anh live cả đường cho chúng nó sợ.' },
        { sp: 'Quang Xích', vi: 'Nhớ giữ mặt lạnh nhé, cả mạng đang xem. Đi êm thôi, phóng nhanh anh say xe, nôn ra thì còn gì là giang hồ.' },
        { sp: 'Minh', vi: 'Mà giải quyết cái gì thế anh?' },
      ],
      objective: {
        vi: 'Chở Quang Xích tới Hàng Buồm mà vẫn giữ được mặt ngầu. Phóng nhanh, bẻ lái gấp hay xử lý dở là thanh căng thẳng tăng. Đầy 100% là thua.',
        en: 'Drive Quang Xich to Hang Buom (flag) without losing your face. Tension at 100% = fail.',
      },
      params: { safeSpd: 11, spdK: 0.006, strK: 0.05, relax: 0.045, warnT: 0.7, gates: [0.25, 0.55, 0.85], nagCd: 5 }, // code165: bỏ goalR chết — điều kiện thắng dùng dGoal<9 cứng ở trên
      success: [
        { sp: '', vi: 'Hóa ra hai bên cãi nhau vì hôm trước tính nhầm tiền lẩu. Giải quyết bằng cách đi ăn lẩu tiếp.' },
      ],
      fail: [
        { sp: '', vi: 'Quang Xích phì cười ngay giữa buổi live. Hội Hàng Buồm gửi một nghìn cái mặt cười. Thử lại nhé, đi êm vào!' },
      ],
      joke: 'Hai bên suýt đánh nhau thật, vì ai cũng đòi trả tiền lẩu.',
      captions: [
        CAP('Đi giải quyết về. Đã giải quyết: 2 nồi lẩu.', '@quangxich_official', 'GIẢI QUYẾT XONG ✅ anh em một nhà 🙏'),
        CAP('Giang hồ bây giờ đánh nhau bằng... hóa đơn.', '@hoi_hangbuom', 'lần sau bọn tao trả'),
        CAP('Căng thẳng tột độ. Nước lẩu sôi.', '@beo_tahien', 'sao không rủ tao'),
      ],
    },
    {
      id: 'ch8m38', num: 38, title: 'Nhận việc Đại ca', type: 'ch8_deal', reward: 100000,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'số 5 Hàng Bạc, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Nói chuyện với Đại ca ở số 5 Hàng Bạc — nhận việc là xong nhiệm vụ',
        objEn: 'Talk to the Big Brother at Hang Bac #5 — accepting completes the mission',
      },
      intro: [
        { sp: 'Khách kính đen', vi: 'Ngồi đi. Nhớ anh không? Hôm trước anh đi xe em, bo 500k. Anh thích em ở chỗ không hỏi gì.' },
        { sp: 'Khách kính đen', vi: 'Anh đang cần một tài xế. Nội quy có ba câu thôi, đọc đi.' },
        { sp: 'Minh', vi: '(đọc tờ giấy) "Không hỏi. Không mở. Không chậm." ...Em hỏi một câu được không ạ? À thôi.' },
      ],
      objective: {
        vi: 'Nói chuyện với Đại ca ở số 5 Hàng Bạc và nhận việc. Từ chối 3 lần là mất việc.',
        en: 'Talk to the Big Brother at Hang Bac #5. Accepting completes the mission; three declines lose the chance.',
      },
      params: { maxDecline: 3, talkDelay: 1.2 },
      success: [
        { sp: '', vi: 'Từ hôm nay Minh là tài xế riêng của Đại ca. Lái cho ai, chở cái gì thì không được hỏi.' },
      ],
      fail: [
        { sp: '', vi: 'Từ chối ba lần, Đại ca đứng dậy, bước đi rất ngầu, va phải cái ghế. Trời tối mà vẫn đeo kính đen. Thử lại nhé!' },
      ],
      joke: 'Nội quy có ba câu. Minh phạm câu đầu tiên ngay lúc vừa đọc xong.',
      captions: [
        CAP('Hôm nay được lên chức. Chức gì thì không được nói 🤫', '@daica_hangbac', 'xóa bài đi'),
        CAP('Gặp lại người bo 500k. Lần này anh ấy không bo nữa.', '@daica_hangbac', 'lần này trả lương'),
        CAP('Công việc mới: tài xế riêng. Sếp đeo kính cả ban đêm.', '@daica_hangbac', 'XÓA'),
      ],
    },
    {
      id: 'ch8m39', num: 39, title: 'Mang chó đi chơi 📒', type: 'ch8_dog', reward: 110000, needBike: true,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'số 5 Hàng Bạc, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Mượn con chó ở làng ven đô, ném trả dép cho dân làng rồi chở nó ra cổng làng',
        objEn: 'Borrow the dog in the fringe village, throw the sandals back to the villagers, then ride out to the gate',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Dạo này tối nào anh cũng phải về quê vợ. Con chó nhà bên sủa suốt đêm, ba hôm rồi anh chưa ngủ được. Em đưa nó đi chơi một hôm cho anh ngủ.' },
        { sp: 'Đại ca', vi: 'Nhớ hỏi mượn đàng hoàng nhé. Mà làng ấy mới mất chó, thấy người lạ chở chó là họ cầm dép đuổi đấy.' },
        { sp: 'Minh', vi: 'Đại ca mà cũng mất ngủ vì chó ạ? ...À em không hỏi, em không hỏi.' },
      ],
      objective: {
        vi: 'Tới làng ven đô mượn con chó rồi chở nó về. Dân làng tưởng trộm chó, ném dép chặn cổng: ném trả cho họ tin là được.',
        en: 'Ride to the fringe village, borrow the dog and carry it home. The villagers think you are a dog thief and block the gate with sandals: throw them back to earn their trust.',
      },
      params: { goR: 22, gateD: 170, goalR: 12, nemTrig: 26, villSpd: 8.5, nVill: 4, catchR: 3.2, cool: 6, maxMiss: 3, nagCd: 5, pushD: 22 },
      success: [
        { sp: '', vi: 'Con chó đi chơi cả ngày, về lăn ra ngủ. Đêm ấy cả Đại ca cũng ngủ được.' },
      ],
      fail: [
        { sp: '', vi: 'Bỏ giữa đường, cún chạy bộ về nhà chú Chiến. Đêm ấy Đại ca lại thức trắng. Thử lại nhé!' },
      ],
      joke: 'Con chó mê đi xe máy quá. Trả về rồi, nó ngồi ở cổng đợi Minh tới đón tiếp.',
      captions: [
        CAP('Hôm nay dắt chó đi dạo. Có 30 người cầm dép chạy theo.', '@lang_vietHung', 'con chó còn vẫy chào bọn tôi 🐕'),
        CAP('Bạn mới của tôi thích đi xe máy hơn cả Béo.', '@beo_tahien', '😡'),
        CAP('Đã trả chó về. Chó không muốn về.', '@chu_cho', 'mai lại đón nó nhé, cả xóm ngủ ngon lắm'),
      ],
    },
    {
      id: 'ch8m40', num: 40, title: 'Rải đinh 📒', type: 'ch8_nails', reward: 95000, needBike: true,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'số 5 Hàng Bạc, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Rải đinh ở 2 điểm trước tiệm vá ông Ba, chờ ông bảo vệ quay đi rồi hãy rải. Có 5 phút.',
        objEn: 'Scatter nails at 2 spots by the repair shop — wait until the guard looks away. You have 5 minutes.',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Việc hôm nay: ra trước tiệm vá xe của ông Ba, rải đinh ở hai lá cờ vàng. Có ông bảo vệ hay đi tuần, ông ấy nhìn sang thì đứng im.' },
        { sp: 'Minh', vi: 'Rải đinh trước tiệm vá xe thì... ông ấy càng đông khách chứ ạ?' },
        { sp: 'Đại ca', vi: 'Không hỏi nhiều. Cầm lấy cái túi, đi nhanh lên.' },
      ],
      objective: {
        vi: 'Rải đinh ở 2 lá cờ vàng. Ông bảo vệ nhìn sang thì chờ ông ấy quay đi. Có 5 phút. Cẩn thận đinh trong túi áo.',
        en: 'Scatter nails at 2 spots. If the guard is looking at you, wait until he turns away. 5 minutes — run over your own nail and walk the bike into the shop.',
      },
      params: {
        fractions: [0.45, 0.9], stopR: 10, leaveR: 12, walkR: 12, nagCd: 5,
        time: 300, patrolSpd: 1.5, patrolOff: 6, sightR: 17, sightDot: 0.55, nagSeenCd: 4,
      },
      success: [
        { sp: '', vi: 'Ông Ba rút cái đinh ra, ngắm một lúc rồi ngắm Minh: "Đinh này quen lắm. Giá đặc biệt cho cháu: gấp đôi!"' },
        { sp: 'Minh', vi: 'Cháu... cháu sai rồi ạ. Cháu quét đinh, cháu trả tiền vá, cháu không dám làm thế nữa đâu ạ.' },
        { sp: 'Ông Ba', vi: 'Biết sai là tốt. Quét sạch đinh cho chú, còn tiền vá thì vẫn gấp đôi.' },
      ],
      fail: [
        { sp: '', vi: 'Không xong rồi. Thử lại nhé: chờ ông bảo vệ quay đi rồi hãy rải.' },
      ],
      joke: 'Minh tự cán phải đinh của mình. Tiệm vá gần nhất chính là tiệm vừa bị rải đinh.',
      captions: [
        CAP('Luật quả táo không chừa một ai 🍎', '@tiemva_ongBa', 'vá cho cháu giá đặc biệt: gấp đôi 😏'),
        CAP('Hôm nay đi bộ. Lý do: kỹ thuật.', '@anhPhong_CSKV', '📒'),
        CAP('Gieo gió gặt bão. Gieo đinh gặt... đinh.', '@baTu_nuocche', 'đúng rồi'),
      ],
    },
  ],
};
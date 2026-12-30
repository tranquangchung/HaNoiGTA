// src/addons/story_ch8.js
// Chương 8 — Giang hồ là bể thính (nhiệm vụ 36–40). Mọi thứ lấy từ K (toolkit story.js cấp),
// trừ hai trò riêng: tro_nemdep.js (m39, ném dép) và tro_dinhtac.js (m40, đuổi đinh tặc).
// Xem CHUNG.md cho hợp đồng chương.
// Đạo cụ (camera rig, NPC đầu hói, cổng làng, chó, vệt đinh, xe vá) đều dùng geometry
// MỚI mỗi lần tạo nên đăng ký qua K.addProp được (khung tự dispose khi kết thúc nhiệm vụ).
// Nhiệm vụ nào có loại riêng (dog/anhphong) thì tự gọi K.hoso(vi, en, kind) trước khi
// succeed và KHÔNG đặt def.hoso (tránh ghi trùng 'story').
//
// Ghi chú thiết kế:
// - m36 (live): người xem 0..100, tụt dần theo thời gian; sự kiện theo đồng hồ, chọn
//   câu trả lời (xáo trộn thứ tự phương án khi bắn sự kiện — DOT2 bài học 1).
// - m37 (giữ mặt nghiêm): thanh căng 0..1; sự kiện theo CỬA -progress (chắn hơn đồng
//   hồ vì tuyến đường ngắn, người chơi có thể tới sớm/muộn).
// - m38 (Đại ca): thuần hội thoại; từ chối thì hỏi lại, từ chối quá maxDecline lần là
//   mất cơ hội (fail nhưng nhiệm vụ thử lại được).
// - m39 (trai phố về làng): giao hoa tới cổng làng, trai làng chặn, ném dép thắng thì vào.
// - m40 (đinh tặc): đuổi thằng rải đinh quanh phố cổ, tông trúng 3 lần. Trò nằm trong
//   tro_dinhtac.js; chương này chỉ đăng ký type + thoại.

import { troDinhTac } from './tro_dinhtac.js';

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
  if (K.receiver) {                          // the Hàng Buồm crew really are there, waiting in a row
    const r = K.receiver({ x: st.gx, z: st.gz }, null, 0x1f2a44), dx = st.gx - r.x, dz = st.gz - r.z, l = Math.hypot(dx, dz) || 1;
    for (const k of [-1.2, 1.2]) { const m = K.addProp(K.makeNpc(k < 0 ? 0x8c2f2f : 0x3f3f46, false), r.x - (dz / l) * k, r.z + (dx / l) * k); if (m && m.rotation) m.rotation.y = r.g.rotation.y; }
  }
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

// ------------------------------------------------------------------ nhiệm vụ 39 — Trai phố về làng
// Đại ca nhờ mang bó hoa về làng cho Thắm. Các pha: 'go' — chạy tới cổng làng (lá cờ);
// 'chan' — Minh dựng xe, ôm hoa đi bộ, bốn trai làng chặn (hội thoại); 'nemdep' — trò
// NÉM DÉP (tro_nemdep.js), Minh đứng dưới đất ném; 'tham' — thắng thì sạp mở, Thắm chạy ra
// nhận hoa rồi xong. Dính ba phát chỉ chơi lại trận ném, không hỏng nhiệm vụ.
// tro_nemdep.js import động; không nạp được (chạy thử không màn hình) thì bỏ qua trận ném.
let NDP_MOD = null;
const NDP = import('./tro_nemdep.js').catch(() => null);
NDP.then((m) => { NDP_MOD = m; });
const TRAI_SHIRTS = [0xb5453c, 0x33507a, 0x2f9e6f, 0xc49a6c];
const TRAI_AT = [[-1, 1.6], [1, 3.2], [-1, 4.8], [1, 6.4]];   // [ngang, dọc] — đúng chỗ đứng trong trận ném

function boxIn(g, T, mat, sx, sy, sz, x, y, z) {
  const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), mat);
  m.position.set(x, y, z); g.add(m);
  return m;
}
function langPerson(K, shirt, who) {
  return (K.realPerson && K.realPerson(shirt, who)) || new K.THREE.Group();
}
function gateProp(K) {
  const T = K.THREE;
  const wood = new T.MeshLambertMaterial({ color: 0x7a5230 });
  const gold = new T.MeshLambertMaterial({ color: 0xffd166, emissive: 0xffd166, emissiveIntensity: 0.4 });
  const g = new T.Group();
  boxIn(g, T, wood, 0.5, 3, 0.5, -2.2, 1.5, 0);            // cột trái
  boxIn(g, T, wood, 0.5, 3, 0.5, 2.2, 1.5, 0);             // cột phải
  boxIn(g, T, wood, 4.9, 0.4, 0.6, 0, 3.1, 0);             // xà ngang
  boxIn(g, T, gold, 2, 0.8, 0.1, 0, 2.35, 0.36);           // biển cổng làng
  return g;
}
function hoaProp(K) {                                      // bó hoa: giấy gói + bông đỏ
  const T = K.THREE, g = new T.Group();
  const paper = new T.MeshLambertMaterial({ color: 0xf6e7ee });
  const leaf = new T.MeshLambertMaterial({ color: 0x3f8f4a });
  const red = new T.MeshLambertMaterial({ color: 0xe0304e });
  const wrap = new T.Mesh(new T.CylinderGeometry(0.17, 0.05, 0.36, 10), paper);
  wrap.position.set(0, 0.18, 0); g.add(wrap);
  const top = new T.Mesh(new T.CylinderGeometry(0.19, 0.15, 0.06, 10), leaf);
  top.position.set(0, 0.37, 0); g.add(top);
  for (let i = 0; i < 7; i++) {
    const a = i * 1.047, r = i === 6 ? 0 : 0.11;
    const b = new T.Mesh(new T.SphereGeometry(0.065, 8, 6), red);
    b.position.set(Math.cos(a) * r, i === 6 ? 0.47 : 0.43, Math.sin(a) * r); g.add(b);
  }
  return g;
}
// toạ độ sân trước cổng: ngang (lat), dọc (s, + là vào làng) -> bản đồ
function langAt(st, lat, s) {
  return { x: st.ox + st.ux * s + st.uz * lat, z: st.oz + st.uz * s - st.ux * lat };
}
function initLang(st, def, spot, K) {
  const P = def.params;
  st.phase = 'go'; st.talking = false; st.over = false;
  if (!st.home) st.home = { x: spot.x, z: spot.z };
  const lang = K.resolveSpot('lang');
  const dx = st.home.x - lang.x, dz = st.home.z - lang.z, d = Math.max(1, Math.hypot(dx, dz));
  st.gx = lang.x + (dx / d) * P.gateD; st.gz = lang.z + (dz / d) * P.gateD;   // cổng làng
  st.ux = -dx / d; st.uz = -dz / d;                                           // hướng đi vào làng
  st.ox = st.gx - st.ux * 8; st.oz = st.gz - st.uz * 8;                       // giữa sân trước cổng
  const ry = Math.atan2(-st.ux, -st.uz);
  const gate = K.addProp(gateProp(K), st.gx, st.gz); if (gate && gate.rotation) gate.rotation.y = ry;
  st.trai = TRAI_AT.map((a, i) => {
    const p = langAt(st, a[0], a[1]);
    const g = K.addProp(langPerson(K, TRAI_SHIRTS[i], 'Trai làng'), p.x, p.z);
    if (g && g.rotation) g.rotation.y = ry;
    return g;
  });
  st.hoa = K.addProp(hoaProp(K), K.px(), K.pz());
  st.dGoal = K.dist(st.ox, st.oz);
  K.setBeacon([{ x: st.ox, z: st.oz, color: K.KIT.uiGreen, h: 16 }]);
  K.toast('Mang bó hoa về cổng làng cho Thắm!', 'Take the flowers to Tham at the village gate!', '#ffd166');
}
// bó hoa: trước ngực Minh -> đặt dưới đất lúc ném -> trên tay Thắm
function carryHoa(st, K) {
  if (!st.hoa) return;
  const p = st.hoa.position;
  if (st.phase === 'nemdep') { const a = langAt(st, 1.1, -7.9); p.set(a.x, 0.02, a.z); return; }
  if (st.given && st.tham) {
    const q = st.tham.position, h = st.tham.rotation.y;
    p.set(q.x + Math.sin(h) * 0.32, 1.02, q.z + Math.cos(h) * 0.32); return;
  }
  const ps = K.ctx && K.ctx.player && K.ctx.player.state;
  if (!ps) return;
  const v = !ps.onFoot && ps.vehicle, h = v ? v.state.heading : ps.heading || 0, f = v ? 0.62 : 0.34;
  p.set(ps.x + Math.sin(h) * f, (ps.y || 0) + (v ? 0.95 : 1.0), ps.z + Math.cos(h) * f);
}
// Minh dựng xe phía sau, đứng dưới đất ôm hoa
function getOff(st, K) {
  const pl = K.ctx && K.ctx.player, ps = pl && pl.state;
  if (!ps) return;
  const v = !ps.onFoot && ps.vehicle;
  if (v && pl.detachVehicle) {
    pl.detachVehicle();
    if (v.group && v.state) {
      const b = langAt(st, -1.6, -13);
      v.state.x = b.x; v.state.z = b.z; v.state.heading = Math.atan2(st.ux, st.uz);
      v.group.position.x = b.x; v.group.position.z = b.z; v.group.rotation.y = v.state.heading;
    }
  }
  const m = langAt(st, 0, -7);
  if (pl.teleport) pl.teleport(m.x, m.z, Math.atan2(st.ux, st.uz));
}
function traiChan(st, def, K) {
  st.phase = 'chan'; st.talking = true;
  K.setBeacon([]);
  getOff(st, K);
  K.talk([
    { sp: 'Trai làng', vi: 'Trai phố về tán gái làng à?' },
    { sp: 'Minh', vi: 'Em đi giao hộ thôi!' },
    { sp: 'Trai làng', vi: 'Thằng nào chẳng bảo thế! Anh em, tháo dép!' },
  ], { after: () => mountNemdep(st, def, K) });
}
function mountNemdep(st, def, K) {
  st.talking = false; st.phase = 'nemdep';
  const mod = NDP_MOD;
  if (!mod || !K.ctx || !K.ctx.scene || !K.THREE || !K.THREE.Points) { thamRa(st, def, K); return; }
  const G = mod.newGame((Math.random() * 1e9) | 0);
  st.nd = { mod, G, handle: null };
  st.nd.handle = mod.mount(K, {
    O: { x: st.ox, z: st.oz }, u: { x: st.ux, z: st.uz }, G, villagers: st.trai,
    onEvent: (ev, g) => ndEvent(st, def, K, ev, g),
  });
}
function ndEvent(st, def, K, ev, G) {
  if (ev.t === 'lose') {
    K.toast('Dính ba phát dép rồi! Chơi lại trận này.', 'Three sandals hit you! Play this round again.', '#ff4d6d');
    const nd = st.nd;
    if (nd) {
      const ng = nd.handle ? nd.handle.replay() : (nd.mod ? nd.mod.replayGame(G) : null);
      if (ng) nd.G = ng;
    }
  } else if (ev.t === 'win') {
    thamRa(st, def, K);
  } else if (ev.t === 'fetch') {
    K.toast('Nhặt được cả đôi, ném hai phát!', 'Found a whole pair: two throws!', '#8aff6a');
  } else if (ev.t === 'hitMinh' && ev.type === 'ong') {
    K.toast('Tổ ong trúng trán! Có cả vân.', 'Honeycomb slipper right on the forehead: you can even see the weave.', '#ff4d6d');
  }
}
function thamRa(st, def, K) {
  st.phase = 'tham'; st.thamS = 8; st.thamT = 0;
  const a = langAt(st, 0, st.thamS);
  st.tham = K.addProp(langPerson(K, 0xf08fb0, 'Thắm'), a.x, a.z);
  if (st.nd && st.nd.handle) st.nd.handle.openStall();
}
function thamTalk(st, def, K) {
  st.talking = true;
  K.talk([
    { sp: 'Thắm', vi: 'Hoa của ai đấy anh?', on: () => { st.given = true; carryHoa(st, K); } },
    { sp: 'Minh', vi: 'Của Đại ca anh.' },
    { sp: 'Trai làng', vi: 'Sao không nói sớm?' },
    { sp: 'Minh', vi: 'Em nói rồi, các anh bận tháo dép!' },
  ], {
    after: () => {
      st.talking = false; st.over = true;
      dropNem(st);
      K.succeed([]);
    },
  });
}
function dropNem(st) {
  if (st.nd && st.nd.handle) { try { st.nd.handle.dispose(); } catch (e) { /* ignore */ } }
  st.nd = null;
}
function tickLang(h, st, def, K) {
  if (st.over) return;
  carryHoa(st, K);
  if (st.talking) return;
  if (st.phase === 'go') {
    st.dGoal = K.dist(st.ox, st.oz);
    if (st.dGoal < def.params.goR) traiChan(st, def, K);
    return;
  }
  if (st.phase === 'nemdep') {
    const nd = st.nd;
    if (!nd || nd.handle) return;             // trình duyệt: mount tự chạy trận ném
    const G = nd.G;
    if (!G || G.over) return;
    let rem = h;
    while (rem > 1e-6) { const s2 = Math.min(rem, 1 / 30); nd.mod.stepGame(G, s2); rem -= s2; }
    for (const ev of nd.mod.drainEvents(G)) ndEvent(st, def, K, ev, G);
    return;
  }
  if (st.phase === 'tham') {                  // Thắm chạy từ cổng ra chỗ Minh
    st.thamT += h;
    if (st.thamT < 0.7) return;               // chờ sạp mở
    st.thamS = Math.max(-5.7, st.thamS - 4.6 * h);
    const a = langAt(st, 0, st.thamS), g = st.tham;
    if (g) { g.position.set(a.x, g.position.y, a.z); g.rotation.y = Math.atan2(-st.ux, -st.uz); }
    if (st.thamS <= -5.7) thamTalk(st, def, K);
  }
}
function hudLang(st, def, en) {
  if (st.phase === 'go') {
    return { prog: en ? 'To the village gate' : 'Tới cổng làng', bar: -1 };
  }
  if (st.phase === 'chan') return { prog: en ? 'The village lads block the gate!' : 'Trai làng chặn cổng!', bar: -1 };
  if (st.phase === 'tham') return { prog: en ? 'Tham is coming out' : 'Thắm chạy ra kìa', bar: -1 };
  const nd = st.nd, G = nd && nd.G, mod = nd && nd.mod;
  if (!G || !mod) return { prog: en ? 'Sandal fight!' : 'Ném dép!', bar: -1 };
  const sand = mod.SANDALS[G.round % mod.SANDALS.length];
  const prog = en
    ? 'Sandal fight: down ' + G.down + '/4 · hits ' + G.hits + '/3 · ' + sand.en
    : 'Ném dép: hạ ' + G.down + '/4 · dính ' + G.hits + '/3 · ' + sand.vi;
  return { prog, bar: G.charging ? Math.max(0, Math.min(1, G.power)) : G.down / 4 };
}
function endLang(st) { st.talking = false; st.over = true; dropNem(st); }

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
  // Làng ven đô (m39). Bản đồ không có POI Việt Hưng nên lấy rìa phía bắc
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
  ch8_lang: { init: initLang, tick: tickLang, hud: hudLang, key: () => false, end: endLang, _ndp: (m) => { NDP_MOD = m; } },
  ch8_dinhtac: troDinhTac,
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
      id: 'ch8m39', num: 39, title: 'Trai phố về làng', type: 'ch8_lang', reward: 110000, needBike: true,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'số 5 Hàng Bạc, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Mang bó hoa của Đại ca về làng cho Thắm. Trai làng chặn cổng thì ném dép lại',
        objEn: 'Take the boss\'s flowers to Tham in the village. If the lads block the gate, throw sandals back',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Mang bó hoa này về làng cho em Thắm hộ anh. Anh ngại, trai làng ở đấy dữ lắm.' },
      ],
      objective: {
        vi: 'Mang bó hoa về cổng làng cho Thắm. Trai làng chặn thì ném dép lại, hạ đủ bốn người là được vào.',
        en: 'Take the flowers to Tham at the village gate. If the lads block it, throw sandals back: knock down all four.',
      },
      params: { goR: 14, gateD: 170 },
      success: [],
      fail: [
        { sp: '', vi: 'Hoa chưa tới tay Thắm. Lên gặp Đại ca nhận lại nhé!' },
      ],
      joke: 'Đại ca hỏi: "Thắm có thích hoa không?" Minh: "Có ạ. Trai làng thì thích ném dép."',
      captions: [
        { text: 'Đi giao một bó hoa, về được bốn đôi dép.', comments: [
          { user: '@tham_langven', text: 'Hoa đẹp lắm, bảo Đại ca lần sau tự mang nhé' },
          { user: '@trailang_so1', text: 'Cho bọn anh xin lại dép, đang đi chân đất đây' },
        ] },
      ],
    },
    {
      id: 'ch8m40', num: 40, title: 'Đinh tặc', type: 'ch8_dinhtac', reward: 95000, needBike: true,
      giver: {
        name: 'Đại ca Hàng Bạc', short: 'Đại ca',
        where: { vi: 'số 5 Hàng Bạc, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Tới tiệm vá xe ông Ba, đuổi theo thằng rải đinh và tông trúng nó 3 lần',
        objEn: 'Go to the tyre shop, chase the nail scatterer and bump him 3 times',
      },
      intro: [
        { sp: 'Đại ca', vi: 'Tuần này anh xịt lốp ba lần! Tìm thằng rải đinh cho anh!' },
      ],
      objective: {
        vi: 'Đuổi theo đinh tặc, lạng tránh đinh nó rải. Tông trúng 3 lần là nó ngã.',
        en: 'Chase the nail scatterer and swerve around his nails. Bump him 3 times to bring him down.',
      },
      params: {},
      success: [],
      fail: [
        { sp: '', vi: 'Đinh tặc vẫn nhởn nhơ ngoài phố. Lên gặp Đại ca nhận lại nhé!' },
      ],
      joke: 'Đại ca hỏi: "Lốp anh đâu?" Minh: "Ông Ba vá miễn phí cả tháng rồi ạ."',
      captions: [
        { text: 'Bắt được đinh tặc. Tiệm vá xe nghỉ bán hôm nay, vì chủ tiệm cũng xịt lốp.', comments: [
          { user: '@tiemva_ongBa', text: 'Ai vá xe giỏi chỉ chú với' },
          { user: '@daica_hangbac', text: 'Ba lần xịt lốp của anh, tính sao đây chú Ba?' },
        ] },
      ],
    },
  ],
};
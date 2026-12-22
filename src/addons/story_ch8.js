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
};

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch8_live: { init: initLive, tick: tickLive, hud: hudLive, key: () => false, end: endLive },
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
  ],
};
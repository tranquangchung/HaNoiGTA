// story_ch3.js — Chương 3: Tắc đường & người thương (nhiệm vụ 11–15).
// Nguồn kịch bản: KICH_BAN_50.md — tiêu đề/caption/bình luận/câu hài NGUYÊN VĂN;
// lời thoại còn thiếu tự viết ngắn, cùng giọng, không đưa người thật vào.
//
// File tự chứa: KHÔNG import gì cả — THREE/KIT/LAYOUT/clamp và mọi hàm khác nhận
// qua bộ đồ nghề K do khung đưa vào (xem CHUNG.md). Nhờ vậy file chạy được cả trong
// game lẫn smoke test (tools/story_ch3_smoke.mjs) với K giả.
//
// Giao ước: xuất đúng 3 tên CHAPTER, SPOTS, TYPES.
//   - type nhiệm vụ tiền tố `ch3_`, id `ch3m11`..`ch3m15`.
//   - def.reward do khung cộng một lần khi thắng lần đầu — chương không tự cộng.
//   - đạo cụ qua K.addProp được khung dọn khi nhiệm vụ kết (cleanupMission).
//
// Địa danh kịch bản không có trên bản đồ v1 → dùng khu thay thế (ghi trong báo cáo):
//   Kim Mã        → đại đường Ba Đình (vuông LAYOUT.baDinh)
//   Giảng Võ      → hàng đường ngang khu hiện đại (LAYOUT.modern, z = pois.modern.z)
//   Đại Cồ Việt   → hàng phố cổ j=1 (LAYOUT.oq, z = oq.z1 - oqStreet)
//   đường Thanh Niên → vòng hồ Tây (LAYOUT.tayLake)

const TAU = Math.PI * 2;

// ---------------- helpers dùng chung ----------------

// km/h từ m/s, làm tròn — dùng cho HUD
const kmh = (v) => Math.round(v * 3.6);

// khoảng cách từ điểm tới đoạn thẳng (2D) — kiểm "lạc" của nhiệm vụ sương
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / L2 : 0;
  if (t < 0) t = 0; else if (t > 1) t = 1;
  const qx = ax + dx * t, qz = az + dz * t;
  return Math.hypot(px - qx, pz - qz);
}

// ---------------- SPOTS: tên địa danh → toạ độ (khung tự snap về đường) ----------------
export const SPOTS = {
  // Kim Mã (thay thế): đầu đại đường Ba Đình, góc tây bắc
  kimma: (city, L) => ({ x: L.baDinh.x - 170, z: L.baDinh.z - 170, name: 'Đại đường Ba Đình' }),
};

// ---------------- TYPES ----------------
export const TYPES = {

  // ---- 11. Giờ cao điểm: đồng hồ 08:00→08:30 + thanh hoảng loạn của khách ----
  // hoảng loạn tăng khi đứng yên/va chạm, giảm khi đi trơn tru → tiền bo cuối cuộc.
  ch3_rush: {
    init(st, def, spot, K) {
      const P = def.params;
      const L = K.LAYOUT;
      // Tuyến: vòng đại đường Ba Đình — điểm đón ở nút cực tây, điểm trả ở nút
      // cực đông trong bán kính 320m quanh tâm Ba Dinh (không hard-code toạ độ).
      const bd = L.baDinh;
      const nodes = (K.ctx.city && K.ctx.city.roads && K.ctx.city.roads.nodes) || [];
      let start = null, dest = null;
      for (const n of nodes) {
        if (Math.hypot(n.x - bd.x, n.z - bd.z) > 320) continue;
        if (!start || n.x < start.x) start = n;
        if (!dest || n.x > dest.x) dest = n;
      }
      if (!start || !dest) {
        start = K.snapPoint(bd.x - 190, bd.z - 190);
        dest = K.snapPoint(bd.x + 190, bd.z - 190);
      }
      st.start = { x: start.x, z: start.z };
      st.dest = { x: dest.x, z: dest.z };
      st.panic = P.panic0;
      st.lastImp = (K.ctx.state && K.ctx.state.impact && K.ctx.state.impact.t) || 0;
      st.impT = -99; // thời điểm (st.t) của va chạm gần nhất
      st.warn55 = false; st.warn85 = false;
      K.setBeacon([{ x: dest.x, z: dest.z, color: K.KIT.uiGold, h: 26 }]);
      K.toast('8h sáng — giờ cao điểm. Khách trễ họp rồi.',
        '8 AM rush hour — the client is already late.', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      const spd = K.speed();

      // va chạm: ctx.state.impact.t đổi giá trị = một cú va chạm mới
      const imp = K.ctx.state && K.ctx.state.impact;
      if (imp && imp.t !== st.lastImp) {
        st.lastImp = imp.t;
        st.impT = st.t;
        st.panic = K.clamp(st.panic + P.panicHit, 0, 100);
        K.toast('Va chạm! Anh khách bám chặt lấy tay nắm...',
          'Impact! The client grabs the handlebar...', '#ff4d6d');
      }

      // thanh hoảng loạn: đứng yên thì tăng, đi trơn tru thì giảm
      if (spd < 1) st.panic = K.clamp(st.panic + P.panicIdle * h, 0, 100);
      else if (spd >= P.smoothSpeed && st.t - st.impT > P.smoothGrace)
        st.panic = K.clamp(st.panic - P.panicSmooth * h, 0, 100);

      if (!st.warn55 && st.panic >= 55) {
        st.warn55 = true;
        K.toast('Anh khách gọi sếp: "Em đang trên đường." — anh ấy ở trên đường nãy giờ rồi.',
          'The client calls his boss: "I\'m on my way." — he has been on the way for ages.', '#ffd166');
      }
      if (!st.warn85 && st.panic >= 85) {
        st.warn85 = true;
        K.toast('Anh khách đã ngừng hy vọng vào cây số kế tiếp.',
          'The client has stopped believing in the next kilometre.', '#ff4d6d');
      }

      // đồng hồ trong nhiệm vụ: 08:00 → 08:30 ánh xạ với P.time
      if (st.t >= P.time) { K.fail(); return; }

      // tới nơi
      const d = K.dist(st.dest.x, st.dest.z);
      if (d < P.destR && spd < P.arriveSpeed) {
        const tip = Math.round((P.tipBase * (1 - 0.75 * st.panic / 100)) / 1000) * 1000;
        if (tip > 0) {
          K.addMoney(tip);
          K.toast('Tiền bo: +' + Math.round(tip / 1000) + 'k — hoảng loạn ' +
            Math.round(st.panic) + '%',
            'Tip: +' + Math.round(tip / 1000) + 'k — panic ' + Math.round(st.panic) + '%',
            '#8aff6a');
        } else {
          K.toast('Khách xuống xe không nói lời nào. Không bo.',
            'The client gets off without a word. No tip.', '#ff4d6d');
        }
        K.succeed();
        return;
      }
    },

    hud(st, def, en) {
      const P = def.params;
      const mm = String(Math.floor((st.t / P.time) * 30)).padStart(2, '0');
      const d = Math.round(K.dist(st.dest.x, st.dest.z));
      const panic = Math.round(st.panic);
      return en
        ? { prog: '08:' + mm + ' · ' + d + 'm to office · panic ' + panic + '%', bar: 1 - st.t / P.time }
        : { prog: '08:' + mm + ' · còn ' + d + 'm · hoảng loạn ' + panic + '%', bar: 1 - st.t / P.time };
    },
  },
};

// ---------------- CHAPTER ----------------
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

export const CHAPTER = {
  id: 3,
  title: 'Chương 3 — Tắc đường & người thương',
  quote: 'Bản đồ nói 500 mét. Hà Nội nói 40 phút.',
  missions: [

    // ---- 11. Giờ cao điểm ----
    {
      id: 'ch3m11', num: 11, title: 'Giờ cao điểm', type: 'ch3_rush', hoso: false, reward: 80000,
      giver: {
        name: 'Anh khách muộn họp',
        short: 'Anh khách',
        where: { vi: 'Vỉa hè đại đường Ba Đình, giờ cao điểm', en: 'Sidewalk, Ba Dinh boulevard, rush hour' },
        objVi: 'Tìm anh khách — vỉa hè đại đường Ba Đình (Q để nói chuyện)',
        objEn: 'Find the client — Ba Dinh boulevard sidewalk (Q to talk)',
        spot: 'kimma',
      },
      intro: [
        { sp: 'Anh khách', vi: '8h30 họp! Em chạy nhanh giúp anh — trễ họp là trễ cả sếp.' },
        { sp: 'Anh khách', vi: 'Đường nào vắng thì đi, anh bo thêm. Anh mà trễ họp thì người nghỉ là anh đó.' },
        { sp: 'Minh', vi: 'Dạ. Bác ngồi vững — chỗ này là "vắng" nhất thành phố rồi đó.' },
      ],
      objective: {
        vi: 'Chở khách tới công ty trước 8h30. Khách hoảng khi xe đứng yên hoặc va chạm, hết hoảng khi đi trơn tru — mức hoảng loạn quyết định tiền bo.',
        en: 'Get the client to the office before 8:30. He panics when you stand still or crash, calms when you ride smooth — his panic decides your tip.',
      },
      params: {
        time: 150, destR: 26, arriveSpeed: 14,
        panic0: 25, panicIdle: 9, panicHit: 16, panicSmooth: 6, smoothSpeed: 5, smoothGrace: 2.5,
        tipBase: 60000,
      },
      success: [
        { sp: '', vi: '8h29. Anh khách nhảy xuống xe, còn run nhưng vẫn bo — vì kịp họp thật.' },
      ],
      fail: [
        { sp: '', vi: 'Trễ họp thật rồi. Anh khách gọi sếp: "Em đang trên đường." ... Thử lại nhé — đi trơn tru, đừng đứng yên lâu.' },
      ],
      joke: 'Khách gọi sếp: "Em đang trên đường." Đúng, anh ấy ở trên đường 45 phút rồi.',
      captions: [
        CAP('Luồn lách như ninja 🥷', '@nhanvien_kimma', 'tới nơi sếp còn chưa tới 😎'),
        CAP('Kim Mã 8h sáng: 3 cây số, 45 phút, 1 khách khóc.', '@nhanvien_kimma', 'em không khóc, em đổ mồ hôi mắt'),
        CAP('Đi làm là đi... trên đường.', '@sep_tong', 'ai cho em nghỉ họp?'),
      ],
    },
  ],
};
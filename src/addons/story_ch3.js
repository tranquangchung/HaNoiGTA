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

// ---------------- Đạo cụ: khối three.js đơn giản, dùng chung geometry/material ----------------
const _geoCache = {};
function G(K, name, make) {
  if (!_geoCache[name]) _geoCache[name] = make(K.THREE);
  return _geoCache[name];
}
const _matCache = {};
function M(K, key, color, extra) {
  const k = key + '|' + color + '|' + (extra ? JSON.stringify(extra) : '');
  if (!_matCache[k]) {
    _matCache[k] = new K.THREE.MeshLambertMaterial(
      Object.assign({ color }, extra ? { transparent: true, opacity: extra.opacity } : {}));
  }
  return _matCache[k];
}
// khối hộp (đơn vị) đã scale + dịch trong group đạo cụ
function box(K, color, sx, sy, sz, x, y, z, opacity) {
  const m = new K.THREE.Mesh(G(K, 'box', (T) => new T.BoxGeometry(1, 1, 1)),
    M(K, 'lam' + (opacity != null ? '|t' : ''), color, opacity != null ? { opacity } : null));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  return m;
}
// vũng nước ngập (phi bản mỏng, trong suốt)
function makePuddle(K, len, wid) {
  const g = new K.THREE.Group();
  g.add(box(K, 0x3a7ca5, len, 0.1, wid, 0, 0.07, 0, 0.55));
  return g;
}
// hàng phở bên đường: thân quầy + mui + nồi nước dùng
function makePhoStall(K) {
  const g = new K.THREE.Group();
  g.add(box(K, 0x8a5a33, 2.4, 1.1, 1.3, 0, 0.55, 0));
  g.add(box(K, 0xc0392b, 2.9, 0.08, 1.8, 0, 1.42, 0));
  g.add(box(K, 0xd9d9d9, 0.5, 0.35, 0.5, -0.7, 1.27, 0));
  return g;
}
// xe kem: thùng + cột + ống kem + bóng kem
function makeIceCart(K) {
  const g = new K.THREE.Group();
  g.add(box(K, 0xe8e4d8, 1.6, 1.0, 0.9, 0, 0.5, 0));
  g.add(box(K, 0xff8fb1, 1.7, 0.12, 1.0, 0, 1.06, 0));
  const pole = new K.THREE.Mesh(G(K, 'cyl', (T) => new T.CylinderGeometry(0.5, 0.5, 1, 8)),
    M(K, 'lam', 0x9a9a9a));
  pole.scale.set(0.08, 1.6, 0.08); pole.position.set(0, 1.8, 0);
  g.add(pole);
  const cone = new K.THREE.Mesh(G(K, 'cone', (T) => new T.ConeGeometry(0.5, 1, 8)),
    M(K, 'lam', 0xd9a05b));
  cone.scale.set(0.3, 0.4, 0.3); cone.position.set(0, 2.6, 0); cone.rotation.x = Math.PI;
  g.add(cone);
  const scoop = new K.THREE.Mesh(G(K, 'sph', (T) => new T.SphereGeometry(0.5, 8, 6)),
    M(K, 'lam', 0xfff3e0));
  scoop.scale.set(0.34, 0.3, 0.34); scoop.position.set(0, 2.85, 0);
  g.add(scoop);
  return g;
}
// trả mưa về như cũ: forceRain(0) = forceUntil <= lastT => hu ngay, lịch trời tự nhiên chạy tiếp
function restoreRain(st, K) {
  if (st.cleaned) return;
  st.cleaned = true;
  const w = K.ctx.weather;
  if (st.rainForced && w && w.forceRain) w.forceRain(0);
}

// đèn giao thông: lightsAt() có thể trả null (không có cột đèn) => coi là không có đèn,
// nhiệm vụ "sóng xanh" cho đi qua. Không có API đếm ngược nên không hiện số giây.
function lightState(K, g, r) {
  const tr = K.ctx && K.ctx.traffic;
  if (!tr || typeof tr.lightsAt !== 'function') return null;
  try {
    const s = tr.lightsAt(g.x, g.z, r);
    return s == null ? null : s;
  } catch (e) { return null; }
}
function stateLabel(s) {
  return s === 'green' ? 'XANH' : s === 'amber' ? 'VÀNG' : s === 'red' ? 'ĐỎ' : 'không đèn';
}
function stateLabelEn(s) {
  return s === 'green' ? 'GREEN' : s === 'amber' ? 'AMBER' : s === 'red' ? 'RED' : 'no light';
}
function gateBeacon(g, s, K) {
  const c = s === 'green' ? K.KIT.uiGreen : s === 'red' ? K.KIT.uiRed : K.KIT.uiGold;
  return { x: g.x, z: g.z, color: c, h: 16 };
}

// sương: khung chưa có API => nhớ density gốc khi init, ghi đè mỗi tick trong
// mission, trả lại khi end (weather chỉ damp dần nên ghi đè mỗi tick là thắng).
function restoreFog(st, K) {
  if (st.cleaned) return;
  st.cleaned = true;
  const sc = K.ctx.scene;
  if (st.fogOn && sc && sc.fog && typeof st.fog0 === 'number') sc.fog.density = st.fog0;
}

// ---- 14: lời thoại các chặng + màn chọn người thương ----
const LEG_TALKS = [
  [
    { sp: 'Giọng trong sương', vi: '"Anh chạy đúng hướng đó. Sương che mất số nhà, nhưng em biết anh ở đâu. Cứ thế mà chạy."' },
    { sp: 'Minh', vi: '"Dạ. Chị đứng ở đâu để em còn... ơ thôi, sương này em không thấy gì hết luôn."' },
    { sp: 'Giọng trong sương', vi: '"Không thấy thì nghe. Chặng còn xa — điện thoại để chế độ loa nhé."' },
  ],
  [
    { sp: 'Giọng trong sương', vi: '"Anh biết vì sao hôm nay sương dày không? Vì thành phố cũng đang... giấu mặt. Che hết, rồi ai tới điểm hẹn người đó."' },
    { sp: 'Minh', vi: '"Dạ. Tới điểm hẹn thì em thấy chị thôi."' },
    { sp: 'Giọng trong sương', vi: '"Chưa chắc. Còn chặng nữa cơ mà."' },
  ],
  [
    { sp: 'Giọng trong sương', vi: '"Chặng cuối rồi. Điểm hẹn cuối — chỗ nào sương mỏng nhất thì tới đó."' },
    { sp: 'Minh', vi: '"Sương mỏng dày gì em cũng tới. Giọng chị phát trên loa xe này, nghe cả thành phố cũng phải vòng theo."' },
  ],
];
const FINALE_TALK = [
  { sp: '', vi: 'Sương thưa dần. Ba cô gái đứng chờ ở điểm hẹn — cùng một kiểu cười.' },
  { sp: 'Giọng trong sương', vi: '"Alo... tới rồi à? Ba đứa bọn em thay nhau gọi chỉ đường cho anh đó. Giờ chọn đi: tối nay chở ai?"' },
];
const LOVE_NAMES = ['Nhi', 'Vy', 'Trang'];   // tên tự đặt (kịch bản không nêu) — xem báo cáo

function fogFinale(st, K) {
  const w = st.wps[4], tl = K.LAYOUT.tayLake;
  let ix = tl.x - w.x, iz = tl.z - w.z;
  const il = Math.hypot(ix, iz) || 1;
  ix /= il; iz /= il;
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * 4.5;
    K.addProp(K.makeNpc(K.KIT.shirt[i], false),
      w.x + ix * 9 - iz * off, w.z + iz * 9 + ix * off);
  }
  const pick = (c, i) => {
    if (st.picked) return;
    st.picked = true;
    const idx = Math.min(Math.max(i | 0, 0), 2);
    K.save.ch3 = K.save.ch3 || {};
    K.save.ch3.love = { who: idx, name: LOVE_NAMES[idx] };
    K.persist();
    K.succeed([{ sp: '', vi: 'Ba cô gái cùng cười — người được chọn bước lên sau xe. Sương tan đúng lúc.' }]);
  };
  K.talk(FINALE_TALK, {
    choices: [
      { vi: 'Giọng nói trong sương — người đã chỉ đường: Nhi.', en: 'The fog voice — the one who guided me: Nhi.' },
      { vi: 'Cô mở đầu bằng tiếng cười: Vy.', en: 'The one who laughed first: Vy.' },
      { vi: 'Im nhất mà chỉ đường chuẩn nhất: Trang.', en: 'The quietest one, best directions: Trang.' },
    ],
    onPick: pick,
    after: () => pick(null, 0),   // headless không có onPick => mặc định Nhi
  });
}

// ---------------- SPOTS: tên địa danh → toạ độ (khung tự snap về đường) ----------------
export const SPOTS = {
  // Kim Mã (thay thế): đầu đại đường Ba Đình, góc tây bắc
  kimma: (city, L) => ({ x: L.baDinh.x - 170, z: L.baDinh.z - 170, name: 'Đại đường Ba Đình' }),
  // Giảng Võ (thay thế): đầu hàng đường ngang khu hiện đại — đoạn ngập
  giangvo: (city, L) => {
    const pz = (city && city.pois && city.pois.modern && city.pois.modern.z) ||
      (L.modern.z0 + L.modern.z1) / 2;
    return { x: L.modern.x0 + 20, z: pz, name: 'Khu hiện đại — đoạn ngập' };
  },
  // Đại Cồ Việt (thay thế): đầu hàng phố cổ j=1 (LAYOUT.oq), tuyến có 9 cột đèn
  dcv: (city, L) => ({ x: L.oq.x0 + 25, z: L.oq.z1 - L.oqStreet, name: 'Phố cổ — tuyến sóng xanh' }),
  // Thanh Niên (thay thế): góc đường phía Tran Quoc — cổng hồ Tây
  thannien: (city, L) => {
    const pq = city && city.pois && city.pois.tranQuoc;
    const tl = L.tayLake;
    return pq
      ? { x: pq.x, z: pq.z + 25, name: 'Đầu đường Thanh Niên — trong sương' }
      : { x: tl.x + tl.rx + 20, z: tl.z, name: 'Hồ Tây — trong sương' };
  },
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
      st.hudD = Math.hypot(dest.x - start.x, dest.z - start.z); // hud() không nhận K → tick nhét sẵn
      st.hudP = P.panic0;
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
      st.hudD = d; st.hudP = st.panic;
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
      const d = Math.round(st.hudD || 0);
      const panic = Math.round(st.hudP || 0);
      return en
        ? { prog: '08:' + mm + ' · ' + d + 'm to office · panic ' + panic + '%', bar: 1 - st.t / P.time }
        : { prog: '08:' + mm + ' · còn ' + d + 'm · hoảng loạn ' + panic + '%', bar: 1 - st.t / P.time };
    },
  },

  // ---- 12. Ét o ét ngày mưa: lội đoạn ngập, giữ tốc độ trong dải ----
  // quá chậm → chết máy, quá nhanh → tạo sóng; mỗi loại 3 lần là thua.
  // Mưa: bật bằng API thời tiết có sẵn (forceRain), trả lại như cũ trong end.
  ch3_flood: {
    init(st, def, spot, K) {
      const P = def.params, L = K.LAYOUT;
      const pois = (K.ctx.city && K.ctx.city.pois) || {};
      const rowZ = (pois.modern && pois.modern.z) || (L.modern.z0 + L.modern.z1) / 2;
      st.rowZ = rowZ;
      st.zx0 = L.modern.x0 + P.zonePad0;
      st.zx1 = L.modern.x1 - P.zonePad1;
      st.stalls = 0; st.waves = 0; st.lowT = 0; st.hiT = 0;
      st.warned = false; st.cleaned = false; st.rainForced = false;
      st.end = K.snapPoint(L.modern.x1 - 60, rowZ);
      st.hudP = 0;
      // bật mưa nếu trời đang không mưa (đang mưa rồi thì giữ nguyên, end không đụng)
      const w = K.ctx.weather;
      if (w && w.forceRain && w.isRaining && !w.isRaining()) {
        w.forceRain(P.rainSec);
        st.rainForced = true;
      }
      // đạo cụ: 4 vũng nước trải dọc đoạn ngập + 2 hàng phở bên đường
      const seg = (st.zx1 - st.zx0) / 4;
      for (let i = 0; i < 4; i++) K.addProp(makePuddle(K, seg - 6, 10), st.zx0 + (i + 0.5) * seg, rowZ);
      K.addProp(makePhoStall(K), st.zx0 + 45, rowZ - 10);
      K.addProp(makePhoStall(K), st.zx1 - 55, rowZ + 10);
      K.setBeacon([{ x: st.end.x, z: st.end.z, color: K.KIT.uiGold, h: 22 }]);
      K.toast('Mưa rồi — đoạn ngập trước mặt. Ga nhẹ, giữ đều trong dải tốc độ.',
        'Rain is on — flooded stretch ahead. Feather the throttle, hold the speed band.', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      const px = K.px(), pz = K.pz(), spd = K.speed();
      st.hudP = K.clamp((px - st.zx0) / (st.zx1 - st.zx0), 0, 1);
      if (st.t >= P.time) { restoreRain(st, K); K.fail(); return; }

      if (!st.warned && px > st.zx0 - 20 && Math.abs(pz - st.rowZ) < 45) {
        st.warned = true;
        K.toast('Nước ngập tới nút dừng xe — dải tốc độ cho phép: ' +
          kmh(P.minSpd) + '–' + kmh(P.maxSpd) + ' km/h.',
          'Water up to the kickstand — allowed band: ' +
          kmh(P.minSpd) + '–' + kmh(P.maxSpd) + ' km/h.', '#ffd166');
      }

      const inZone = px > st.zx0 && px < st.zx1 && Math.abs(pz - st.rowZ) < P.laneTol;
      if (inZone) {
        // chết máy: quá chậm
        if (spd < P.minSpd) {
          st.lowT += h;
          if (st.lowT >= P.stallHold) {
            st.lowT = -1.5; st.stalls++;
            K.toast('Chết máy giữa dòng nước! (' + st.stalls + '/' + P.strikes + ')',
              'Stalled in the middle of the water! (' + st.stalls + '/' + P.strikes + ')', '#ff4d6d');
            if (st.stalls >= P.strikes) { restoreRain(st, K); K.fail(); return; }
          }
        } else if (st.lowT < 0) st.lowT = Math.min(0, st.lowT + h * 2);
        else st.lowT = 0;
        // tạo sóng: quá nhanh
        if (spd > P.maxSpd) {
          st.hiT += h;
          if (st.hiT >= P.waveHold) {
            st.hiT = -1.2; st.waves++;
            K.toast('Ga mạnh quá — sóng hất ướt cả hàng phở! (' + st.waves + '/' + P.strikes + ')',
              'Full throttle — your wave soaks the pho stall! (' + st.waves + '/' + P.strikes + ')', '#ff4d6d');
            if (st.waves >= P.strikes) { restoreRain(st, K); K.fail(); return; }
          }
        } else if (st.hiT < 0) st.hiT = Math.min(0, st.hiT + h * 2);
        else st.hiT = 0;
      } else { st.lowT = Math.max(0, st.lowT); st.hiT = Math.max(0, st.hiT); }

      // tới điểm cuối đoạn ngập
      const d = K.dist(st.end.x, st.end.z);
      if (d < P.endR && spd < P.arriveSpeed) { restoreRain(st, K); K.succeed(); return; }
    },

    hud(st, def, en) {
      const P = def.params;
      const prog = st.hudP || 0;
      const strikes = st.stalls + st.waves;
      const band = kmh(P.minSpd) + '–' + kmh(P.maxSpd) + ' km/h';
      return en
        ? { prog: 'Flooded stretch · keep ' + band + ' · ' + Math.round(prog * 100) + '% · mistakes ' + strikes + '/' + P.strikes, bar: prog }
        : { prog: 'Đoạn ngập · giữ ' + band + ' · ' + Math.round(prog * 100) + '% · lỗi ' + strikes + '/' + P.strikes, bar: prog };
    },

    end(st, def, K) { restoreRain(st, K); },
  },

  // ---- 13. Sóng xanh: tuyến nhiều đèn — chỉ được dừng khi đèn đỏ, không vượt đèn ----
  // lightsAt() có thể trả null (không có cột đèn) => coi là không có đèn, cho qua (theo CHUNG).
  // Khả thắng (tính toán, xem báo cáo): chu kỳ đèn 26s = xanh 11 + vàng 3 + đỏ 12;
  // cổng cách nhau 62m, cần ~5 m/s là vượt trong 12.4s < 14s cửa sổ cho qua;
  // xấu nhất 9 cổng đều đỏ, chờ ≤12s/cổng => tổng ≤220s < hạn 300s.
  ch3_wave: {
    init(st, def, spot, K) {
      const P = def.params, L = K.LAYOUT;
      const rowZ = L.oq.z1 - L.oqStreet;            // hàng phố cổ j=1 (Đại Cồ Việt thay thế)
      const startX = L.oq.x0 + 25;
      // cổng = cột đèn gần hàng này và phía đông điểm đầu, lấy từ city.lightsPoles;
      // không có đủ cột thì rải lại theo oqStreet — không hard-code tọa độ
      const poles = (K.ctx.city && K.ctx.city.lightsPoles) || [];
      let gates = poles
        .filter((p) => Math.abs(p.z - rowZ) < 12 && p.x > startX + 12 && p.x <= L.oq.x1 + 5)
        .map((p) => ({ x: p.x, z: p.z }))
        .sort((a, b) => a.x - b.x);
      if (gates.length < 5) {
        gates = [];
        for (let x = L.oq.x0 + L.oqStreet; x <= L.oq.x1 + 1; x += L.oqStreet)
          gates.push({ x, z: rowZ + 5.8 });
      }
      const start = K.snapPoint(startX, rowZ);
      st.rowZ = rowZ; st.gates = gates; st.gate = 0;
      st.prevPx = start.x; st.stopT = 0; st.moved = false;
      st.hudG = 1; st.hudD = gates.length ? Math.max(0, Math.round(gates[0].x - start.x)) : 0; st.hudS = null;
      if (gates.length) K.setBeacon([gateBeacon(gates[0], lightState(K, gates[0], P.checkR), K)]);
      K.toast('Tùng Bốc Đầu: "Chạy hết tuyến mà không vượt đèn đỏ. Tao bao cafe."',
        'Tung: "Ride the whole route without running a red. Coffee is on me."', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      const px = K.px(), pz = K.pz(), spd = K.speed();
      if (!st.moved && spd > 1) st.moved = true;
      const g = st.gates[st.gate];

      // vừa vượt qua vạch cổng theo hướng đông? xem đèn đúng lúc đó
      if (g && st.prevPx < g.x && px >= g.x && Math.abs(pz - st.rowZ) < P.laneTol) {
        const s = lightState(K, g, P.checkR);
        if (s === 'red') {
          K.toast('Vượt đèn đỏ! Tùng Bốc Đầu: "Không tính, không tính."',
            'Ran a red light!', '#ff4d6d');
          K.fail(); return;
        }
        st.gate++;
        K.toast('Đèn ' + st.gate + '/' + st.gates.length + ' — ' + stateLabel(s),
          'Light ' + st.gate + '/' + st.gates.length + ' — ' + stateLabelEn(s), '#8aff6a');
        if (st.gate >= st.gates.length) { K.succeed(); return; }
      }
      st.prevPx = px;

      // đèn của cổng kế tiếp: dẫn beacon, fed HUD và luật dừng
      const ng = st.gates[st.gate];
      const ns = ng ? lightState(K, ng, P.checkR) : null;
      st.hudG = Math.min(st.gate + 1, st.gates.length);
      st.hudS = ns;
      st.hudD = ng ? Math.max(0, Math.round(ng.x - px)) : 0;
      if (ng) K.setBeacon([gateBeacon(ng, ns, K)]);

      // luật dừng: chỉ được đứng yên khi cổng kế tiếp đang đỏ (đợi qua đường),
      // còn lại phải lăn bánh — dừng giữa dòng là mất
      if (st.moved && spd < P.stopSpd && ns !== 'red') {
        st.stopT += h;
        if (st.stopT >= P.stopHold) {
          K.toast('Không đèn đỏ mà dừng giữa đường? Tùng Bốc Đầu sặc cả cafe.',
            'Stopped mid-route — no red light!', '#ff4d6d');
          K.fail(); return;
        }
      } else {
        st.stopT = Math.max(0, st.stopT - h * 1.5);
      }

      if (st.t >= P.time) { K.fail(); return; }
    },

    hud(st, def, en) {
      const total = st.gates.length || 1;
      const lbl = en ? stateLabelEn(st.hudS) : stateLabel(st.hudS);
      const tip = en ? ' — stop only on red' : ' — chỉ dừng khi đèn đỏ';
      return en
        ? { prog: 'Light ' + st.hudG + '/' + total + ' · ' + st.hudD + 'm · ' + lbl + tip, bar: (st.hudG - 1) / total }
        : { prog: 'Đèn ' + st.hudG + '/' + total + ' · còn ' + st.hudD + 'm · ' + lbl + tip, bar: (st.hudG - 1) / total };
    },
  },

  // ---- 14. Giọng nói trong sương: sương dày, cô gái chỉ đường từng chặng ----
  // Tuyến: 4 chặng quanh hồ Tây (Thanh Niên thay thế), mốc suy ra từ LAYOUT.tayLake
  // rồi snapPoint kéo về nút đường gần nhất — không hard-code tọa độ.
  // "Lạc" = cách MỌI đoạn của tuyến quá lostR trong lostHold giây (đo theo đoạn
  // thẳng tới polyline; không dùng khoảng cách tới điểm vì các mốc cách nhau ~600m).
  ch3_fog: {
    init(st, def, spot, K) {
      const P = def.params, tl = K.LAYOUT.tayLake;
      const ringPt = (a) =>
        K.snapPoint(tl.x + Math.cos(a) * tl.rx * 1.1, tl.z + Math.sin(a) * tl.rz * 1.12);
      const a0 = 0.6;                                  // phía Tran Quoc — đầu đường Thanh Niên
      st.wps = [ringPt(a0)];
      for (let k = 1; k <= 4; k++) st.wps.push(ringPt(a0 + (k * TAU) / 4));
      st.wp = 1; st.lostT = 0; st.warned = false;
      st.done = false; st.picked = false; st.cleaned = false;
      st.hudL = 0; st.hudD = 0;
      const sc = K.ctx.scene;
      st.fogOn = !!(sc && sc.fog);
      st.fog0 = st.fogOn ? sc.fog.density : null;
      K.setBeacon([{ x: st.wps[1].x, z: st.wps[1].z, color: K.KIT.uiGold, h: 14 }]);
      K.toast('Giọng trong sương: "Vòng hồ nha anh. Chặng nào em chỉ chặng đó."',
        'Fog voice: "Around the lake — each leg, I call the next."', '#ffd166');
    },

    tick(h, st, def, K) {
      const P = def.params;
      if (st.done) return;
      if (st.fogOn && K.ctx.scene && K.ctx.scene.fog) K.ctx.scene.fog.density = P.fogDensity;
      st.hudL = st.wp - 1;
      if (st.wp > 4) return;
      const w = st.wps[st.wp];
      const d = K.dist(w.x, w.z);
      st.hudD = Math.round(d);
      // tới mốc chặng -> giọng nói chỉ đường chặng kế tiếp (dialogue tạm dừng game)
      if (d < P.legR) {
        const leg = st.wp;
        st.wp++;
        if (leg < 4) {
          K.talk(LEG_TALKS[leg - 1], {
            after: () => {
              const nw = st.wps[st.wp];
              if (nw) K.setBeacon([{ x: nw.x, z: nw.z, color: K.KIT.uiGold, h: 14 }]);
            },
          });
        } else {
          st.done = true;
          fogFinale(st, K);
        }
        return;
      }
      // lạc đường? — khoảng cách gần nhất tới polyline của tuyến
      const px = K.px(), pz = K.pz();
      let dm = Infinity;
      for (let i = 0; i < st.wps.length - 1; i++) {
        const a = st.wps[i], b = st.wps[i + 1];
        const dd = distSeg(px, pz, a.x, a.z, b.x, b.z);
        if (dd < dm) dm = dd;
      }
      if (dm > P.lostR) {
        st.lostT += h;
        if (!st.warned && st.lostT > 6) {
          st.warned = true;
          K.toast('Sương đặc quá — bám lại tuyến hồ!',
            'Thick fog — get back on the lake route!', '#ff4d6d');
        }
        if (st.lostT >= P.lostHold) {
          st.done = true;
          restoreFog(st, K);
          K.fail();
          return;
        }
      } else {
        st.lostT = Math.max(0, st.lostT - h);
      }
    },

    hud(st, def, en) {
      const leg = Math.min((st.hudL || 0) + 1, 4);
      return en
        ? { prog: 'Leg ' + leg + '/4 · ' + (st.hudD || 0) + 'm · thick fog — follow the voice', bar: (st.hudL || 0) / 4 }
        : { prog: 'Chặng ' + leg + '/4 · còn ' + (st.hudD || 0) + 'm · sương dày — theo giọng nói', bar: (st.hudL || 0) / 4 };
    },

    end(st, def, K) { restoreFog(st, K); },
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

    // ---- 12. Ét o ét ngày mưa ----
    {
      id: 'ch3m12', num: 12, title: 'Ét o ét ngày mưa', type: 'ch3_flood', hoso: false, reward: 50000,
      giver: {
        name: 'Anh shipper (bao bún chả)',
        short: 'Anh shipper',
        where: { vi: 'Cuối hàng đường khu hiện đại, đoạn đang ngập', en: 'End of the modern-district street, the flooded stretch' },
        objVi: 'Tìm anh shipper — đầu hàng đường khu hiện đại (Q để nói chuyện)',
        objEn: 'Find the shipper — start of the modern-district street (Q to talk)',
        spot: 'giangvo',
      },
      intro: [
        { sp: 'Anh shipper', vi: 'Xe em chết máy giữa đoạn ngập rồi... Bao bún chả tới là hết giờ.' },
        { sp: 'Anh shipper', vi: 'Anh chạy bộ trần được, nhưng nhớ: nước sâu, ga nhẹ thôi — ga mạnh là tạo sóng, ướt cả hàng phở bên đường đó.' },
        { sp: 'Minh', vi: 'Chạy chậm mà chắc. Bao hàng để em.' },
      ],
      objective: {
        vi: 'Lội hết đoạn ngập một mạch: giữ tốc độ trong dải cho phép — nhả ga quá thì chết máy, ga quá thì tạo sóng. Sai 3 lần là toi.',
        en: 'Ride the flooded stretch in one go: keep the speed in the band — too slow stalls, too fast makes waves. 3 mistakes and you are done.',
      },
      params: {
        minSpd: 1.8, maxSpd: 9.5, stallHold: 0.9, waveHold: 0.45, strikes: 3,
        zonePad0: 50, zonePad1: 90, laneTol: 22, endR: 26, arriveSpeed: 10,
        time: 420, rainSec: 900,
      },
      success: [
        { sp: '', vi: 'Bún chả giao đúng giờ, còn nóng. Riêng mình thì ướt như mới vớt ra.' },
      ],
      fail: [
        { sp: '', vi: 'Trượt ngã giữa dòng... Thử lại nhé: vào nước thì ga nhẹ, giữ tốc độ trong dải mới an toàn.' },
      ],
      joke: 'Sóng của Minh hất ướt cả hàng phở. Cống rãnh cứ đòi sóng sánh với đại dương, và hôm nay cống thắng.',
      captions: [
        CAP('Xe máy hay ca nô? Cả hai 🚤', '@hangpho_giangvo', 'thằng nào vừa tạo sóng thần ở đây 😡'),
        CAP('Hà Nội không có biển. Hà Nội có Giảng Võ.', '@ai_hoi', '+1'),
        CAP('Xe chết máy 3 lần, tôi chết 1 lần.', '@tiemsua_xe', 'mai qua anh sửa, giá mùa mưa'),
      ],
    },

    // ---- 13. Sóng xanh ----
    {
      id: 'ch3m13', num: 13, title: 'Sóng xanh', type: 'ch3_wave', hoso: true, reward: 150000,
      hosoVi: 'Chạy hết tuyến phố cổ đúng luật đèn — không vượt đèn đỏ, không dừng giữa đường',
      hosoEn: 'Rode the whole old-quarter route by the book — no red lights run, no stops mid-road',
      giver: {
        name: 'Tùng "Bốc Đầu"',
        short: 'Tùng Bốc Đầu',
        where: { vi: 'Đầu tuyến phố cổ — hàng cột đèn', en: 'Start of the old-quarter route — the signal-pole row' },
        objVi: 'Tìm Tùng Bốc Đầu — đầu tuyến phố cổ (Q để nói chuyện)',
        objEn: 'Find Tung Boc Dau — start of the old-quarter route (Q to talk)',
        spot: 'dcv',
      },
      intro: [
        { sp: 'Tùng Bốc Đầu', vi: 'Bốc Đầu tao thách đây: chạy hết tuyến phố cổ này — không vượt đèn đỏ, không dừng giữa chừng. Đèn đỏ thì dừng, thế thôi.' },
        { sp: 'Tùng Bốc Đầu', vi: 'Làm được thì tao công nhận mày là tay lái cứng. Không làm được thì bao cafe cả tuần.' },
        { sp: 'Minh', vi: 'Cafe thì anh trả nhé. Nhưng tuyến này em chạy đúng luật từ đầu tới cuối.' },
      ],
      objective: {
        vi: 'Chạy một mạch từ đầu tới cuối tuyến: chỉ được dừng khi gặp đèn đỏ — dừng giữa đường là thua, vượt đèn đỏ là thua, hết giờ cũng thua.',
        en: 'Ride the whole route in one go: stopping is only allowed at red lights — stopping mid-route loses, running a red loses, running out of time also loses.',
      },
      params: { time: 300, stopSpd: 0.5, stopHold: 2.5, laneTol: 20, checkR: 8 },
      success: [
        { sp: '', vi: 'Tới đầu tuyến bên kia. Tùng Bốc Đầu nhìn theo từ đầu tới cuối, không nói câu nào — cầm ly cafe đi thẳng vào quán.' },
      ],
      fail: [
        { sp: '', vi: 'Đứt sóng xanh rồi... Thử lại nhé: gặp đỏ thì dừng chờ tới xanh, còn đừng dừng giữa dòng đèn.' },
      ],
      joke: 'Tùng Bốc Đầu thách cho vui. Minh làm được. Tùng: "Ừ... tao bảo đùa thôi mà."',
      captions: [
        CAP('Đi hết tuyến không dừng đèn đỏ nào. Đúng luật 100%. Lần đầu trong đời 🟢', '@tung_bocdau', 'tuyệt đối điện ảnh 🎬'),
        CAP('Hôm nay thắng Tùng Bốc Đầu. Bằng cách đi đúng luật.', '@tung_bocdau', 'không tính'),
        CAP('Đèn xanh thì đi, đèn đỏ thì... tôi không biết, tôi không gặp.', '@anhPhong_CSKV', '👀'),
      ],
    },

    // ---- 14. Giọng nói trong sương ----
    {
      id: 'ch3m14', num: 14, title: 'Giọng nói trong sương', type: 'ch3_fog', hoso: false,
      giver: {
        name: 'Béo',
        short: 'Béo',
        where: { vi: 'Góc đường phía Tran Quoc — đầu đường Thanh Niên', en: 'Corner near Tran Quoc — the Thanh Niên approach' },
        objVi: 'Tìm Béo — đầu đường Thanh Niên (Q để nói chuyện)',
        objEn: 'Find Beo — Thanh Niên street start (Q to talk)',
        spot: 'thannien',
      },
      intro: [
        { sp: 'Béo', vi: 'Anh sắp xếp hết rồi: sương hôm nay là sương đẹp nhất thành phố. Gặp cô ấy ở điểm hẹn cuối.' },
        { sp: 'Béo', vi: 'Cô ấy chỉ đường qua điện thoại, từng chặng thôi. Giọng hay lắm — anh cứ chạy theo giọng đó.' },
        { sp: 'Giọng trong sương', vi: '"Alo... anh chạy xe khách chứ ạ? Vòng hồ một mạch, chặng nào em chỉ chặng đó. Sương dày, anh đi chậm thôi."' },
        { sp: 'Minh', vi: '"Dạ. Em chạy theo giọng chị."' },
      ],
      objective: {
        vi: 'Lái xe quanh hồ theo giọng chỉ đường: tới đủ 4 mốc là gặp cô ấy. Lạc quá xa tuyến 15 giây là mất liên lạc — cuộc hẹn coi như tan.',
        en: 'Ride around the lake following the voice: reach all 4 marks and you meet her. Stray too far off the route for 15 seconds and the call drops — the date is over.',
      },
      params: { legR: 30, lostR: 160, lostHold: 15, fogDensity: 0.02 },
      success: [
        { sp: '', vi: 'Trao số, chào Béo, và xe máy quay đầu ra khỏi sương — hôm nay sương tan đúng lúc.' },
      ],
      fail: [
        { sp: '', vi: 'Giữa sương, tín hiệu tắt cái "tút"... Thử lại nhé: bám sát tuyến hồ, đừng cắt vào trong.' },
      ],
      joke: 'Cô chỉ "rẽ phải" đúng chỗ đường một chiều. Hai người cùng đi sai, cùng cười, trao số.',
      captions: [
        CAP('Hôm nay lạc đường. Nhưng tìm được số điện thoại ❤️', '@nguoithuong', 'ai lạc đường thì tự biết 🙂'),
        CAP('Sương mù Hà Nội đẹp lắm. Nhất là khi có người chỉ đường sai.', '@nguoithuong', 'em chỉ đúng mà 😤'),
        CAP('Đường một chiều, tình cảm hai chiều 😌', '@beo_tahien', 'ôi giời ơi 🤮'),
      ],
    },
  ],
};
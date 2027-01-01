// src/addons/story_ch8.js
// Chương 8 — Giang hồ là bể thính (nhiệm vụ 36–40). Mọi thứ lấy từ K (toolkit story.js cấp),
// trừ hai trò riêng: tro_nemdep.js (m39, ném dép) và tro_xepdo.js (m40, ba gác đồng nát).
// Xem CHUNG.md cho hợp đồng chương.
// Đạo cụ (camera rig, NPC đầu hói, cổng làng, chó, vệt đinh, xe vá) đều dùng geometry
// MỚI mỗi lần tạo nên đăng ký qua K.addProp được (khung tự dispose khi kết thúc nhiệm vụ).
// Nhiệm vụ nào có loại riêng (dog/anhphong) thì tự gọi K.hoso(vi, en, kind) trước khi
// succeed và KHÔNG đặt def.hoso (tránh ghi trùng 'story').
//
// Ghi chú thiết kế:
// - m36 (kho báu Hồ Tây): trò vớt đồ nằm trọn trong tro_khobau.js; chương này chỉ
//   đăng ký type + thoại (hết giờ là chơi lại tại chỗ, không fail nhiệm vụ).
// - m37 (flycam dây điện): trò bay một nút SPACE nằm trọn trong tro_flycam.js; chương
//   này chỉ đăng ký type + thoại. XẸT là bay lại từ chỗ hở gần nhất chia hết cho 5 —
//   nhiệm vụ không bao giờ thua, cứ chơi lại tại chỗ.
// - m38 (Rồng rắn lên mây): trò rắn săn mồi trẻ mẫu giáo trong tro_rongran.js; chạm
//   cháu nào thì cháu đấy nối đuôi, đủ 14 cháu là bắt Béo → thắng. Tự đâm thì ngã tại
//   chỗ, bắt lại, không thua.
// - m39 (trai phố về làng): giao hoa tới cổng làng, trai làng chặn, ném dép thắng thì vào.
// - m40 (ba gác đồng nát): xếp 16 thùng hàng lên xe ba gác bằng vật lý 2D tự viết
//   (đúc convex, ma sát, xoay). Trò nằm trong tro_xepdo.js; chương này chỉ đăng ký type + thoại.

import { troFlycam } from './tro_flycam.js';
import { troXepDo } from './tro_xepdo.js';
import { troKhobau } from './tro_khobau.js';
import { troRongRan } from './tro_rongran.js';
import { GATE } from './lang_battrang.js';
import { cam, tha } from './cam_do.js';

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






// ------------------------------------------------------------------ nhiệm vụ 39 — Trai phố về làng
// Đại ca nhờ mang bó hoa về làng cho Thắm. Các pha: 'go' — chạy tới cổng làng (lá cờ);
// 'chan' — Minh dựng xe, ôm hoa đi bộ, bốn trai làng chặn (hội thoại); 'nemdep' — trò
// NÉM DÉP (tro_nemdep.js), Minh đứng dưới đất ném; 'tham' — thắng thì sạp mở, Thắm chạy ra
// nhận hoa rồi xong. Dính ba phát chỉ chơi lại trận ném, không hỏng nhiệm vụ.
// tro_nemdep.js import động; không nạp được (chạy thử không màn hình) thì bỏ qua trận ném.
let NDP_MOD = null;
const NDP = import('./tro_nemdep.js').catch(() => null);
NDP.then((m) => { NDP_MOD = m; });
// VIEC: sân ném dép đặt tại làng gốm Bát Tràng thật (lang_battrang.js) — không còn
// cụm làng giả trong hinh_m39.js nữa; cổng/thửa/nhà dùng chung với làng
const TRAI_SHIRTS = [0xb5453c, 0x33507a, 0x2f9e6f, 0xc49a6c];
const TRAI_AT = [[-1.5, 8], [1.5, 11], [-1.5, 14], [1.5, 18]]; // [ngang, dọc] — dọc ngõ gạch, cách 8-18 m

function langPerson(K, shirt, who) {
  return (K.realPerson && K.realPerson(shirt, who)) || new K.THREE.Group();
}
// gateProp cũ (cột gỗ + bảng vàng) đã xoá: cổng làng thật nằm trong lang_battrang.js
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
  st.phase = 'go'; st.talking = false; st.over = false;
  if (!st.home) st.home = { x: spot.x, z: spot.z };
  // VIEC: cả cụm đặt tại làng gốm Bát Tràng thật — cổng = cổng làng (GATE trong
  // lang_battrang), ux/uz = hướng vào làng (+z nam); không dựng làng giả nữa
  st.gx = GATE.x; st.gz = GATE.z;
  st.ux = 0; st.uz = 1;
  // VIEC: gốc cụm sâu 10 m vào làng để Minh (s=-7 khi ném dép) đứng NGAY TRONG
  // cổng (~3 m), trai làng dọc ngõ 8.6-13.4 m, sạp giữa ngõ — toàn bộ trong làng
  st.ox = st.gx + st.ux * 10; st.oz = st.gz + st.uz * 10;
  const ry = Math.atan2(-st.ux, -st.uz);
  st.vtime = 0; st.vtick = null;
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
// bó hoa: trong tay Minh -> đặt dưới đất lúc ném -> tay Thắm (cam_do giữ đúng nắm tay)
function carryHoa(st, K) {
  if (!st.hoa) return;
  const p = st.hoa.position;
  const ps = K.ctx && K.ctx.player && K.ctx.player.state;
  if (st.phase === 'nemdep') {
    if (st.hoaBy) { tha(st.hoa); st.hoaBy = null; }
    const a = langAt(st, 1.1, -2.2); p.set(a.x, 0.02, a.z); return;
  }
  if (st.given && st.tham) {
    if (st.hoaBy !== 'tham') {
      if (st.hoaBy) { tha(st.hoa); st.hoaBy = null; }
      st.hoaBy = cam(st.tham, st.hoa, { tay: 'P', diem: [0, 0.1, 0] }) ? 'tham' : null;
    }
    if (!st.hoaBy) {                                // headless: float in front of Thắm
      const q = st.tham.position, h = st.tham.rotation.y;
      p.set(q.x + Math.sin(h) * 0.32, 1.02, q.z + Math.cos(h) * 0.32);
    }
    return;
  }
  if (!ps) return;
  if (ps.onFoot) {
    if (!st.hoaBy) {
      st.hoaBy = cam(K.ctx.player, st.hoa, { tay: 'P', diem: [0, 0.1, 0] }) ? 'minh' : null;
      if (!st.hoaBy) { const h = ps.heading || 0; p.set(ps.x + Math.sin(h) * 0.34, (ps.y || 0) + 1.0, ps.z + Math.cos(h) * 0.34); }
    }
    return;
  }
  if (st.hoaBy) { tha(st.hoa); st.hoaBy = null; }   // trên xe: hoa như trước, trước đầu xe
  const v = ps.vehicle, h = v.state.heading;
  p.set(ps.x + Math.sin(h) * 0.62, (ps.y || 0) + 0.95, ps.z + Math.cos(h) * 0.62);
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
  const m = langAt(st, 0, 0);                                 // xuống xe, đứng ngay trong cổng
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
  // Thắm hiện ra trước cửa nhà mình cuối ngõ (nhà gạch VILLAS (12,26), cửa tây
  // ~local (8,27)); t=0.7s cô đã "lén ra sau sạp" theo công thức chạy bên dưới
  st.phase = 'tham'; st.thamS = 17; st.thamT = 0;
  const a = langAt(st, 8, st.thamS);
  st.tham = K.addProp(langPerson(K, 0x6b4a2f, 'Thắm'), a.x, a.z);   // áo cánh nâu + khăn mỏ quạ (CAST)
  if (st.nd && st.nd.handle) st.nd.handle.openStall();
}
function thamTalk(st, def, K) {
  st.talking = true;
  K.talk([
    { sp: 'Thắm', vi: 'Hoa của ai đấy anh?', on: () => { st.given = true; carryHoa(st, K); } },
    { sp: 'Minh', vi: 'Của Đại ca Khá Giả.' },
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
  if (st.vtick) {                                // gà chạy, trâu nhai, lá cờ bay…
    st.vtime += h;
    try { st.vtick.tick(h, st.vtime); } catch (e) { /* ignore */ }
  }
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
  if (st.phase === 'tham') {                  // Thắm: rón ra sau sạp nhìn lén, rồi chạy ra
    st.thamT += h;
    const g = st.tham;
    if (st.thamT < 0.7) return;               // chờ sạp mở
    if (st.thamS > 1.1) {                     // lat -1.35, s 8 → 1.1 (sau sạp, sát trai làng)
      const k = Math.min(1, (st.thamT - 0.7) / 0.9);
      st.thamS = Math.max(1.1, 8 - 6.9 * k);
      const a = langAt(st, -1.35 * k, st.thamS);
      if (g) {
        g.position.set(a.x, g.position.y, a.z);
        g.rotation.order = 'YXZ';
        // ngả người nhìn lén qua sạp (0.55 rad lúc giữa đường, thẳng lại khi tới)
        g.rotation.set(0.55 * Math.sin(Math.PI * k), Math.atan2(-st.ux, -st.uz), 0);
      }
      return;
    }
    st.thamS = Math.max(-5.7, st.thamS - 4.6 * h);
    const a = langAt(st, 0, st.thamS);
    if (g) { g.position.set(a.x, g.position.y, a.z); g.rotation.set(0, Math.atan2(-st.ux, -st.uz), 0); }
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
function endLang(st) { if (st.hoa && st.hoaBy) { tha(st.hoa); st.hoaBy = null; } st.talking = false; st.over = true; dropNem(st); st.vtick = null; }

// ------------------------------------------------------------------ SPOTS
export const SPOTS = {
  // Phố Cổ — điểm hẹn Phế Lu (khung tự snap về nút đường gần nhất).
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
  // Vườn hoa gần hồ Gươm (m38 — Rồng rắn lên mây). Không có POI vườn hoa nên lấy bãi
  // đất trống góc 0.25 rad, cách tâm hồ 318 m (nền gạch + rào hoa trò tự dựng); noSnap
  // vì sân nằm trên cỏ, không phải vỉa hè.
  vuonho: (city, LAYOUT) => {
    const lake = (LAYOUT && LAYOUT.lake) || (city && city.pois && city.pois.lake) || { x: 0, z: 0 };
    return { x: lake.x + Math.cos(0.35) * 318, z: lake.z + Math.sin(0.35) * 318, name: 'vườn hoa gần hồ Gươm', noSnap: true };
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
  // Bãi trống ven hồ Gươm (m40 — Ba gác đồng nát): góc 0.25 rad cách tâm hồ 318 m,
  // cùng kiểu bãi với vườn hoa m38; sân + xe hàng tro_xepdo.js tự dựng; noSnap.
  dongnat: (city, LAYOUT) => {
    const lake = (LAYOUT && LAYOUT.lake) || (city && city.pois && city.pois.lake) || { x: 0, z: 0 };
    return { x: lake.x + Math.cos(0.25) * 318, z: lake.z + Math.sin(0.25) * 318, name: 'bãi trống ven hồ Gươm', noSnap: true };
  },
  // Bến thuyền vịt Hồ Tây (m36): bến neo thuyền vịt của boats.js đất ở (-210.7,-456)
  // (góc a=0.5); đứng cách bến ~3 m trong bờ. noSnap: nếu không resolveSpot kéo điểm
  // về nút đường xa nhất 37 m, lệch cả bến. tro_khobau.js neo thuyền ra hồ.
  benthuyen: (city, LAYOUT) => ({ x: -208.2, z: -454.8, name: 'Bến thuyền vịt — Hồ Tây', noSnap: true }),
};

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch8_khobau: troKhobau,
  ch8_flycam: troFlycam,
  ch8_rongran: troRongRan,
  // _ndp: smoke/testInject module tro_nemdep thật (dynamic import không chạy được
  // khi nạp file qua data-URL); trình duyệt thì import động tự nạp.
  ch8_lang: { init: initLang, tick: tickLang, hud: hudLang, key: () => false, end: endLang, _ndp: (m) => { NDP_MOD = m; } },
  ch8_dongnat: troXepDo,
};

// ------------------------------------------------------------------ CHAPTER
export const CHAPTER = {
  id: 8,
  title: 'Chương 8 — Giang hồ là bể thính',
  quote: 'Anh em mình cứ phải sống tử tế, nhớ bấm theo dõi kênh anh. — Phế Lu',
  missions: [
    {
      id: 'ch8m36', num: 36, title: 'Kho báu Hồ Tây', type: 'ch8_khobau', reward: 70000,
      need: 60000, fee: 60000, feeVi: 'Thuê thuyền vịt', feeEn: 'Swan boat rental',
      needLine: { sp: 'Phế Lu', vi: 'Thuê thuyền hết 60 nghìn, em trả hộ anh nhé. Ơ, em còn {M} thôi à?' },
      giver: {
        name: 'Phế Lu (giang hồ mạng)', short: 'Phế Lu',
        where: { vi: 'Bờ Hồ Tây, gần bến thuyền vịt', en: 'West Lake shore, near the swan-boat dock' }, spot: 'benthuyen',
        objVi: 'Tìm Phế Lu ở bến thuyền vịt Hồ Tây (Q để nói chuyện)',
        objEn: 'Find Phe Lu at the West Lake swan-boat dock (Q to talk)',
      },
      intro: [
        { sp: 'Phế Lu', vi: 'Minh! Dưới hồ này có kho báu. Anh đọc trên mạng.' },
        { sp: 'Minh', vi: 'Trên mạng còn bảo uống nước anh bán là mọc tóc.' },
        { sp: 'Phế Lu', vi: 'Thì anh đang mọc đây này! Lên thuyền!' },
      ],
      objective: {
        vi: 'Móc câu đu qua đu lại, bấm Space để thả xuống. Đồ nặng kéo lâu, đồ quý được nhiều điểm. Vớt đủ 1.200 điểm trong 60 giây, đủ rồi cứ vớt tiếp tới hết giờ.',
        en: 'Swing the hook, press Space to drop it. Heavy junk pulls slow, rare loot scores big. Net 1,200 points in 60 seconds — once you hit it, keep netting till the buzzer.',
      },
      success: [
        { sp: 'Phế Lu', vi: 'Mở két đi! Mở đi! Anh hồi hộp quá!' },
        { sp: '', vi: 'Trong két có đúng một tờ giấy, ghi: Phế Lu nợ 200 nghìn tiền nước.' },
        { sp: 'Phế Lu', vi: '...Thả nó xuống lại đi em.' },
      ],
      fail: [
        { sp: 'Phế Lu', vi: 'Hết giờ thuê thuyền rồi! Làm lại, lần này em ngắm cho kỹ vào.' },
      ],
      joke: 'Hôm sau Phế Lu nhắn tin: "Cái hồ kia còn két nào không em?"',
      captions: [
        CAP('Vớt kho báu ở Hồ Tây. Được một giấy nợ.', '@phelu_official', 'Giấy đấy là giả'),
        CAP('Vớt kho báu ở Hồ Tây. Được một giấy nợ.', '@beo_doi_trua', 'Còn chiếc dép kia của tao đấy, trả đây'),
      ],
    },
    {
      id: 'ch8m37', num: 37, title: 'Flycam dây điện', type: 'ch8_flycam', reward: 90000,
      giver: {
        name: 'Phế Lu (giang hồ mạng)', short: 'Phế Lu',
        where: { vi: 'Góc Phố Cổ', en: 'Old Quarter corner' }, spot: 'oq',
        objVi: 'Tìm Phế Lu ở Góc Phố Cổ (Q để nói chuyện)',
        objEn: 'Find Phe Lu at the Old Quarter corner (Q to talk)',
      },
      intro: [
        { sp: 'Phế Lu', vi: 'Minh! Con chim tha mất bộ tóc giả của anh rồi!' },
        { sp: 'Minh', vi: 'Ơ, em tưởng tóc anh mọc thật?' },
        { sp: 'Phế Lu', vi: 'Nói bé thôi! Năm phút nữa anh lên sóng. Lấy flycam đuổi theo nó đi!' },
      ],
      objective: {
        vi: 'Bấm Space để flycam bay lên, thả ra thì nó rơi xuống. Lách qua 20 chỗ hở giữa đám dây điện để đuổi kịp con chim.',
        en: 'Tap Space to lift the flycam; let go and it drops. Weave through 20 gaps in the wires to catch up with the bird.',
      },
      success: [
        { sp: 'Phế Lu', vi: 'Lấy được rồi à? Đội lên cho anh nhanh, lên sóng rồi!' },
        { sp: '', vi: 'Phế Lu đội tóc lên. Con chim vẫn ngồi trong đó, nhất định không ra.' },
        { sp: 'Phế Lu', vi: '...Cả nhà thả tim cho con chim giúp anh.' },
      ],
      fail: [],
      joke: '',
      captions: [
        {
          text: 'Đuổi theo một bộ tóc giữa đám dây điện. Tóc về rồi, kèm một con chim.', comments: [
            { user: '@phelu_official', text: 'Tóc thật nhé cả nhà!' },
            { user: '@beo_doi_trua', text: 'Bao giờ nó đẻ hả anh?' },
          ],
        },
      ],
    },
    {
      id: 'ch8m38', num: 38, title: 'Rồng rắn lên mây', type: 'ch8_rongran', reward: 100000,
      giver: {
        name: 'Cô giáo mầm non', short: 'Cô giáo',
        where: { vi: 'vườn hoa gần hồ Gươm', en: 'flower garden near Hoan Kiem lake' }, spot: 'vuonho',
        objVi: 'Tìm cô giáo mầm non ở vườn hoa gần hồ Gươm (Q để nói chuyện)',
        objEn: 'Find the kindergarten teacher at the flower garden near Hoan Kiem lake (Q to talk)',
      },
      intro: [
        { sp: 'Cô giáo', vi: 'Anh ơi giúp em! Em quay đi một phút, cả lớp chạy hết rồi!' },
        { sp: 'Minh', vi: 'Lớp mình bao nhiêu cháu hả cô?' },
        { sp: 'Cô giáo', vi: 'Mười bốn cháu! Anh cứ dắt cháu nào về là cháu đấy bám đuôi!' },
      ],
      objective: {
        vi: 'Bấm mũi tên để rẽ, chạm vào cháu nào là cháu đấy nắm áo nối đuôi. Đừng đâm vào đuôi của mình!',
        en: 'Use the arrow keys to turn; touching a kid makes it grab your shirt and join the line. Do not crash into your own tail!',
      },
      params: {},
      success: [
        { sp: 'Cô giáo', vi: 'Mười ba, mười bốn, mười lăm... Ơ, lớp em có mười bốn cháu thôi mà?' },
        { sp: '', vi: 'Cháu thứ mười lăm là Béo, đội mũ tai thỏ, tay cầm hộp sữa.' },
        { sp: 'Béo', vi: 'Lớp này có bữa phụ, mày ạ.' },
      ],
      fail: [],
      joke: '',
      captions: [
        {
          text: 'Hôm nay làm đầu rồng. Đuôi rồng đòi đi tè ba lần.', comments: [
            { user: '@co_giao_memnon', text: 'Mai lớp em đi công viên, anh rảnh không ạ' },
            { user: '@beo_tahien', text: 'Sữa ngon' },
          ],
        },
      ],
    },
    {
      id: 'ch8m39', num: 39, title: 'Trai phố về làng', type: 'ch8_lang', reward: 110000, needBike: true,
      giver: {
        name: 'Đại ca Khá Giả', short: 'Đại ca Khá Giả',
        where: { vi: 'số 5 Hàng Bạc, Phố Cổ', en: 'Hang Bac #5, Old Quarter' }, spot: 'hangbac',
        objVi: 'Mang bó hoa của Đại ca Khá Giả về làng cho Thắm. Trai làng chặn cổng thì ném dép lại',
        objEn: 'Take the boss\'s flowers to Tham in the village. If the lads block the gate, throw sandals back',
      },
      intro: [
        { sp: 'Đại ca Khá Giả', vi: 'Mang bó hoa này về làng cho em Thắm hộ anh. Anh ngại, trai làng ở đấy dữ lắm.' },
      ],
      objective: {
        vi: 'Mang bó hoa về cổng làng cho Thắm. Trai làng chặn thì ném dép lại, hạ đủ bốn người là được vào. Bị ném thì bấm ← → chạy né.',
        en: 'Take the flowers to Tham at the village gate. If the lads block it, throw sandals back: knock down all four. When they throw, press ← → to dodge!',
      },
      params: { goR: 14, gateD: 170 },
      success: [],
      fail: [
        { sp: '', vi: 'Hoa chưa tới tay Thắm. Lên gặp Đại ca Khá Giả nhận lại nhé!' },
      ],
      joke: 'Đại ca Khá Giả hỏi: "Thắm có thích hoa không?" Minh: "Có ạ. Trai làng thì thích ném dép."',
      captions: [
        { text: 'Đi giao một bó hoa, về được bốn đôi dép.', comments: [
          { user: '@tham_langven', text: 'Hoa đẹp lắm, bảo Đại ca Khá Giả lần sau tự mang nhé' },
          { user: '@trailang_so1', text: 'Cho bọn anh xin lại dép, đang đi chân đất đây' },
        ] },
      ],
    },
    {
      id: 'ch8m40', num: 40, title: 'Ba gác đồng nát', type: 'ch8_dongnat', reward: 95000,
      giver: {
        name: 'Cô đồng nát', short: 'Cô đồng nát',
        where: { vi: 'bãi trống ven hồ Gươm', en: 'open ground by Hoan Kiem lake' }, spot: 'dongnat',
        objVi: 'Giúp cô đồng nát xếp hàng lên xe. Xếp kín 10 hàng là xong',
        objEn: 'Help the scrap dealer stack her goods. Crush 10 full rows to finish',
      },
      intro: [
        { sp: 'Cô đồng nát', vi: 'Cháu ơi, xếp hộ cô lên xe với! Cả phố dọn nhà!' },
        { sp: 'Minh', vi: 'Xe cô bé tí thế kia, chở sao hết?' },
        { sp: 'Cô đồng nát', vi: 'Hết chứ! Khéo xếp là vừa!' },
      ],
      objective: {
        vi: 'Bấm ← → để ngắm, ↑ để xoay, Space để thả. Xếp đủ 16 thùng vào xe, không quá vạch đỏ. Hỏng quá 3 thùng là xếp lại.',
        en: 'Press ← → to aim, ↑ to rotate, Space to drop. Fit all 16 boxes in the cart without passing the red line. Break more than 3 and you restack.',
      },
      params: {},
      success: [
        { sp: 'Cô đồng nát', vi: 'Giỏi quá! Khít như đóng hộp!' },
        { sp: 'Minh', vi: 'Ơ, xe cháu dựng đây đâu rồi cô?' },
        { sp: 'Cô đồng nát', vi: 'Cái xe đỏ đỏ á? Hình như hàng thứ ba...' },
        { sp: '', vi: 'Cô đùa đấy. Xe vẫn dựng ở góc phố. Minh ôm nó mất năm phút.' },
      ],
      fail: [
        { sp: 'Cô đồng nát', vi: 'Đầy tới nóc rồi! Dỡ xuống, xếp lại nào!' },
      ],
      joke: '',
      captions: [
        { text: 'Hôm nay học được cách xếp đồ. Suýt mất xe.', comments: [
          { user: '@co_dongnat', text: 'Hôm nào bán xe thì gọi cô' },
          { user: '@beo_tahien', text: 'Cái thùng giấy to nhất định để dành' },
        ] },
      ],
    },
  ],
};
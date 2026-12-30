import { troDzo } from './tro_dzo.js';
import { troDibao } from './tro_dibao.js';
import { troDendo } from './tro_dendo.js';
import { troDapchuot } from './tro_dapchuot.js';
import { troDaybeo } from './tro_daybeo.js';
// src/addons/story_ch5.js
// Chương 5 — "Bia hơi & tệ nạn" — nhiệm vụ 21–25.
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// Ngoài các trò riêng (tro_*.js) thì mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
// Đạo cụ dùng geometry/material DÙNG CHUNG (cache SH) — prop của chương này
// track trong st.mine và gỡ sạch trong end() (KHÔNG qua K.addProp vì dropProp
// sẽ dispose geometry chung). NPC/xe đỗ tạo bằng K.makeNpc/K.makeParkedScooter
// (geometry mới mỗi lần) thì vẫn dùng K.addProp cho khung quản lý.
//
// Phím của chương: SPACE (dzô/rít — nhiệm vụ đứng tại chỗ, yêu cầu xuống xe)
// và DIGIT1–3 (chọn đáp án — pattern ch2/ch3). Space chỉ bị nuốt khi đang
// ĐỨNG YÊN trong minigame; đang cưỡi xe trả false để main.js còn cho phanh.

// ------------------------------------------------------------------ shared props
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
function person(K, shirt, s, who) {
  const real = K.realPerson && K.realPerson(shirt, who);
  if (real) { real.scale.setScalar(s); return real; }
  const g = new K.THREE.Group();
  g.add(blk(K, shirt, 0.46 * s, 0.62 * s, 0.28 * s, 0, 0.98 * s, 0));
  g.add(sphM(K, K.KIT.skin, 0.34 * s, 0, 1.46 * s, 0));
  g.add(sphM(K, K.KIT.hair, 0.37 * s, 0, 1.54 * s, -0.03 * s));
  g.add(blk(K, K.KIT.denim, 0.36 * s, 0.62 * s, 0.24 * s, 0, 0.36 * s, 0));
  return g;
}
// Gỡ obj khỏi parent mà KHÔNG dispose (geometry chung của module).
function unprop(obj) {
  if (obj && obj.parent) obj.parent.remove(obj);
}
function clearMine(st) {
  if (!st || !st.mine) return;
  while (st.mine.length) unprop(st.mine.pop());
}

// ------------------------------------------------------------------ toán học nhỏ
function dpt(a, b) { return Math.hypot(b.x - a.x, b.z - a.z); }
function groundAt(K, x, z) {
  let y = 0;
  try { if (K.ctx.city && K.ctx.city.groundY) y = K.ctx.city.groundY(x, z) || 0; } catch (e) { y = 0; }
  return y;
}
function shuffleArr(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
const dong = (n) => Math.round(n / 1000) + 'k';
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

// ------------------------------------------------------------------ SPOTS
// Toạ độ tính theo offset từ city.pois + LAYOUT (không hard-code tọa độ tuyệt đối).
export const SPOTS = {
  // Bia hơi Tạ Hiện — góc Tạ Hiện × Hàng Quạt theo streetAt; đúng toạ độ
  // 'quatien' bên ch10. Trước đây đặt bờ đông hồ Gươm (V1 chưa có phố thật) — dời về.
  tahien: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    const oq = (LAYOUT && LAYOUT.oq) || { x0: 320, x1: 892, z0: -630, z1: -50 };
    const cx = (oqc && typeof oqc.x === 'number') ? oqc.x : (oq.x0 + oq.x1) / 2;
    const cz = (oqc && typeof oqc.z === 'number') ? oqc.z : (oq.z0 + oq.z1) / 2;
    return { x: cx - 39, z: cz + 39, name: 'bia hơi Tạ Hiện' };
  },
  // Góc Phố Cổ — chỗ hội fan tập trung (offset từ tâm phố cổ).
  phoco: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x + 25, z: oqc.z + 30, name: 'góc Phố Cổ' };
    }
    return { x: 0, z: 0, name: 'góc Phố Cổ' };
  },
  // Lối qua đường hồ Gươm — đoạn đường vòng rộng nhất sát bờ hồ (góc a=0.25
  // rad). Toạ độ = tâm hồ + 256 m theo hướng a (tim vỉa hè), khớp tro_dendo.js.
  // noSnap: nút đường gần nhất nằm trong lòng đường — snap sẽ kéo Minh ra đó.
  dendo: (city, LAYOUT) => {
    const L = (LAYOUT && LAYOUT.lake) || { x: 0, z: 0 };
    const a = 0.25;
    return { x: L.x + Math.cos(a) * 256, z: L.z + Math.sin(a) * 256, name: 'lối qua đường hồ Gươm', noSnap: true };
  },
  // Nhà Minh — điểm cuối của nv25 (V1 map không có poi "nhà", nên lấy
  // offset từ tâm Phố Cổ; resolveSpot sẽ snap về điểm đường gần nhất).
  nhaminh: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x + 85, z: oqc.z + 55, name: 'nhà Minh' };
    }
    return { x: 85, z: 55, name: 'nhà Minh' };
  },
  // Quán bún chả Phố Cổ — chỗ cô Hạnh giao nhiệm vụ đập chuột (ch5m24).
  // Vỉa hè dọn ra nên để noSnap như sạp sổ giải mơ, tránh snap ra lòng đường.
  buncha: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x + 34, z: oqc.z + 16, name: 'quán bún chả Phố Cổ', noSnap: true };
    }
    return { x: 34, z: 16, name: 'quán bún chả Phố Cổ' };
  },
};

// ==================================================================

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch5_dzo: troDzo,
  ch5_dibao: troDibao,
  ch5_dendo: troDendo,
  ch5_dapchuot: troDapchuot,
  ch5_daybeo: troDaybeo,
};

// ------------------------------------------------------------------ CHAPTER
export const CHAPTER = {
  id: 5,
  title: 'Chương 5 — Bia hơi & tệ nạn',
  quote: 'Mãi keo anh em ơi, dzô!',
  missions: [
    {
      id: 'ch5m21', num: 21, title: 'Dzô đúng nhịp', type: 'ch5_dzo', cost: 90000,
      needLine: { sp: 'Béo', vi: 'Khoan, ví mày có {M} à? Bàn này hết {N} cơ! Đi kiếm thêm đi, anh em giữ ghế cho. Ghế thôi nhé, bia thì không đợi.' },
      giver: {
        name: 'Béo (bia hơi Tạ Hiện)', short: 'Béo',
        where: { vi: 'Bia hơi Tạ Hiện, bàn nhựa ngoài vỉa hè', en: 'Ta Hien beer street, plastic table on the sidewalk' },
        spot: 'tahien',
        objVi: 'Tìm Béo — bia hơi Tạ Hiện (Q để nói chuyện)',
        objEn: 'Find Beo — Ta Hien beer street (Q to talk)',
      },
      intro: [
        { sp: 'Béo', vi: 'Minh ơi, bàn bên thách mình thi uống! Thua là trả tiền bia cả hai bàn!' },
        { sp: 'Minh', vi: 'Thế thắng thì sao?' },
        { sp: 'Béo', vi: 'Thắng thì... mày chỉ phải trả bàn mình thôi.' },
      ],
      objective: {
        vi: 'Thi uống với bàn bên. Béo hô DZÔ! thì giữ Space để tu, nhả ra để thở. Cốc lệch khỏi miệng thì bấm ← → kéo về.',
        en: 'Out-drink the next table. On "DZÔ!" hold Space to drink, let go to breathe. Arrows pull the glass back to your mouth.',
      },
      params: {},
      success: [
        { sp: '', vi: 'Bàn bên gục cả ba. Hóa đơn được đặt xuống, cả bàn im bặt quay sang nhìn Minh.' },
        { sp: 'Béo', vi: 'Mày mời mà?' },
      ],
      fail: [
        { sp: '', vi: 'Minh gục trước. Bàn bên gọi thêm một đĩa nem, tính vào hóa đơn của Minh.' },
        { sp: 'Béo', vi: 'Dậy đi Minh! Uống lại ván nữa, tao không mang ví!' },
      ],
      joke: 'Béo mời, Minh trả. Đúng nhịp như mọi lần.',
      captions: [
        CAP('Hôm nay khao anh em. Mai ăn mì tôm.', '@beo_tahien', 'hôm nay Minh khao, mai Minh khóc 🍺'),
        CAP('Mãi keo 🍻 (keo dính ví)', '@coi_hangbo', 'mai lại keo tiếp'),
        CAP('Tôi không say. Tôi chỉ đang nhìn thế giới hơi nghiêng.', '@me_Minh', 'về nhà ngay'),
      ],
    },
    {
      id: 'ch5m22', num: 22, title: 'Đi bão', type: 'ch5_dibao', reward: 45000, needBike: true,
      giver: {
        name: 'Hội fan (góc Phố Cổ)', short: 'Hội fan',
        where: { vi: 'Góc Phố Cổ — chỗ hội fan tập trung', en: 'Old Quarter corner — where the fans gather' },
        spot: 'phoco',
        objVi: 'Tìm hội fan — góc Phố Cổ (Q để nói chuyện)',
        objEn: 'Find the fans — Old Quarter corner (Q to talk)',
      },
      intro: [
        { sp: 'Hội fan', vi: 'Bác Xa vô địch rồi! Đi bão thôi Minh ơi!' },
        { sp: 'Minh', vi: 'Khoan, đi đâu cơ?' },
        { sp: 'Hội fan', vi: 'Không ai biết! Mày cứ chạy trước, cả phố chạy theo!' },
      ],
      objective: {
        vi: 'Dẫn đoàn đi bão: chạy gần nhóm fan thì bấm Space để bấm còi rủ họ theo. Gom đủ 20 xe rồi về góc Phố Cổ.',
        en: 'Lead the victory ride: roll up near a fan group and press Space to honk them in. Gather 20 bikes, then ride back to the Old Quarter corner.',
      },
      params: { goal: 20, pickR: 16, fastKmh: 60, idleT: 6, homeR: 24, sizes: [4, 4, 4, 4, 4, 4, 4, 4] },
      success: [
        { sp: 'Hội fan', vi: 'Hai mươi xe! Mà ai mang theo cái nồi thế?' },
        { sp: 'Minh', vi: 'Nhà tao mất cái nồi từ tối.' },
      ],
      joke: '',
      captions: [
        {
          text: 'Dẫn đầu 20 xe đi bão. Không ai biết đường, kể cả tôi.',
          comments: [
            { user: '@hoifan_bacxa', text: 'Mai Bác Xa đá tiếp, chuẩn bị nồi!' },
            { user: '@baTu_nuocche', text: 'Trả nồi cho bà!' },
          ],
        },
      ],
    },
    {
      id: 'ch5m23', num: 23, title: 'Đèn xanh đèn đỏ', type: 'ch5_dendo', reward: 25000,
      giver: {
        name: 'Hướng dẫn viên (bờ hồ Gươm)', short: 'Hướng dẫn viên',
        where: { vi: 'Lối qua đường rộng sát bờ hồ Gươm — chỗ anh Phong đang làm đèn', en: 'Wide crossing along Hoan Kiem lake — where anh Phong is the traffic light' },
        spot: 'dendo',
        objVi: 'Tìm hướng dẫn viên — lối qua đường bờ hồ Gươm (Q để nói chuyện) · Đi bộ, nhận đoàn từ 8h đến 18h, hẹn 10h',
        objEn: 'Find the tour guide — lakeside crossing, Hoan Kiem (Q to talk) · On foot, 8am to 6pm, appointment at 10am',
      },
      intro: [
        { sp: 'Hướng dẫn viên', vi: 'Minh ơi, cứu anh! Đoàn này đợi qua đường từ sáng!' },
        { sp: 'Minh', vi: 'Đèn xanh thì đi thôi anh.' },
        { sp: 'Hướng dẫn viên', vi: 'Đèn hỏng rồi! Hôm nay anh Phong làm đèn!' },
      ],
      objective: {
        vi: 'Anh Phong giơ cờ xanh thì giữ ↑ để đi. Giơ cờ đỏ thì nhả ra, đứng im.',
        en: 'When anh Phong raises the green flag, hold Up to walk. When he raises the red flag, let go and stand still.',
      },
      params: {},
      success: [
        { sp: 'Minh', vi: 'Qua rồi! Cả đoàn qua rồi!' },
        { sp: 'Hướng dẫn viên', vi: 'Chết, khách sạn ở bên kia!' },
        { sp: 'Anh Phong', vi: 'Vào vạch. Làm lại từ đầu.' },
      ],
      fail: [
        { sp: '', vi: 'Đèn đỏ mà cứ đi thì cả đoàn lại đứng chờ từ sáng.' },
      ],
      joke: 'Đoàn Tây khen đèn giao thông Hà Nội là đặc sản: không cần điện, cần tay.',
      captions: [
        { text: 'Dắt một đoàn Tây qua đường. Mất cả buổi sáng, đường rộng mười hai mét.', comments: [
          { user: 'Hướng dẫn viên', text: 'Mai có đoàn nữa em nhé' },
          { user: 'Anh Phong', text: 'Mai đèn vẫn hỏng nhé' },
        ] },
      ],
    },
    {
      id: 'ch5m24', num: 24, title: 'Đập chuột', type: 'ch5_dapchuot', reward: 35000,
      giver: {
        name: 'Cô Hạnh (quán bún chả Phố Cổ)', short: 'Cô Hạnh',
        where: { vi: 'Quán bún chả Phố Cổ, dọn ra vỉa hè', en: 'Pho Co bun cha stall, tables on the sidewalk' },
        spot: 'buncha',
        objVi: 'Tìm cô Hạnh — quán bún chả Phố Cổ (Q để nói chuyện)',
        objEn: 'Find Ms. Hanh — the bun cha stall in the Old Quarter (Q to talk)',
      },
      intro: [
        { sp: 'Cô Hạnh', vi: 'Minh ơi, chuột nó ăn hết chả của cô rồi!' },
        { sp: 'Minh', vi: 'Nhà cô có mèo cơ mà?' },
        { sp: 'Cô Hạnh', vi: 'Có. Nó đang ngủ.' },
      ],
      objective: {
        vi: 'Chuột thò lên ở nắp nào thì bấm mũi tên về phía nắp đó để đập. Để nó tha hết 10 miếng chả là thua.',
        en: 'When a rat pops up from a manhole lid, press the arrow key toward that lid to whack it. Let it steal all 10 pieces of cha and you lose.',
      },
      params: {},
      success: [
        { sp: 'Minh', vi: 'Xong rồi cô ơi! Không còn con nào!' },
        { sp: 'Cô Hạnh', vi: 'Giỏi quá! Con mèo nhà cô mà được một nửa như cháu...' },
        { sp: '', vi: 'Con mèo mở một mắt, nhìn đĩa chả, rồi tha đi miếng cuối cùng.' },
      ],
      fail: [
        { sp: 'Cô Hạnh', vi: 'Hết sạch chả rồi! Thôi, tối nay bán bún không vậy.' },
      ],
      joke: 'Chuột thì hết, chả thì vơi, còn con mèo thì chưa tỉnh.',
      captions: [
        {
          text: 'Đập chuột cả tối ở quán bún chả. Con mèo thì ngủ.',
          comments: [
            { user: '@co_hanh', text: 'Mai qua cô trả công một suất, nhiều chả' },
            { user: '@beo_tahien', text: 'Chả đấy chuột gặm chưa mày?' },
          ],
        },
      ],
    },
    {
      id: 'ch5m25', num: 25, title: 'Đẩy Béo về nhà', type: 'ch5_daybeo', reward: 50000,
      giver: {
        name: 'Còi (bia hơi Tạ Hiện)', short: 'Còi',
        where: { vi: 'Bia hơi Tạ Hiện, sau chầu bia của Béo', en: 'Ta Hien beer street, after Beo drank the whole set' },
        spot: 'tahien',
        objVi: 'Tìm Còi — bia hơi Tạ Hiện (Q để nói chuyện)',
        objEn: 'Find Còi — Ta Hien beer street (Q to talk)',
      },
      intro: [
        { sp: 'Còi', vi: 'Béo ngủ như chết rồi! Mày đưa nó về đi, say thì không được lái xe đâu!' },
        { sp: 'Minh', vi: 'Thế đưa về bằng gì?' },
        { sp: 'Còi', vi: 'Quán cho mượn cái xe đẩy bia đấy. Nhớ trả!' },
      ],
      objective: {
        vi: 'Đẩy Béo về nhà. Xe lượn thì bấm ← → giữ thẳng, tránh ổ gà kẻo Béo lăn xuống đường.',
        en: 'Push Beo home. The cart sways — hold ← → to keep it straight and dodge potholes or Beo rolls onto the street.',
      },
      params: { base: 2.4, boost: 1.4, slow: 1.1, slope: 1.5, needPulls: 5 },
      success: [
        { sp: 'Anh Phong', vi: 'Lại là em à?' },
        { sp: 'Béo', vi: 'Mẹ ơi, con về rồi...' },
        { sp: 'Anh Phong', vi: 'Vào đi con.' },
      ],
      fail: [
        { sp: '', vi: 'Giữa đường xe trượt tay, Béo lăn mất. Minh ngồi cười một mình ngoài phố.' },
      ],
      joke: 'Đẩy bạn về nhà thì miễn phí, nhưng Béo lăn thì tốn sức.',
      captions: [
        {
          text: 'Đưa bạn về tận nhà. Nhà của ai thì chưa rõ.',
          comments: [
            { user: '@beo_tahien', text: 'Sáng dậy thấy còng tay trên tường, tưởng khách sạn' },
            { user: '@anhPhong_CSKV', text: 'Lần sau mang theo chăn' },
          ],
        },
      ],
    },
  ],
};
// src/addons/story_ch5.js
// Chương 5 — "Bia hơi & tệ nạn" — nhiệm vụ 21–25.
// Hợp đồng module: CHUNG.md (export đúng 3 tên: CHAPTER, SPOTS, TYPES).
// KHÔNG import gì cả — mọi thứ lấy từ K (toolkit do khung cấp): THREE, KIT, LAYOUT...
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
function person(K, shirt, s) {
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

// ------------------------------------------------------------------ SPOTS
// V1 map không có bia hơi Tạ Hiện / sổ mơ thật — chọn điểm hợp lý trong
// city.pois + LAYOUT (offset, không hard-code tọa độ tuyệt đối).
export const SPOTS = {
  // Bia hơi Tạ Hiện — dải phố bia phía đông hồ Gươm, sát khu phố cổ.
  tahien: (city, LAYOUT) => {
    const lake = LAYOUT && LAYOUT.lake;
    if (lake && lake.rx) {
      const a = -0.35;
      return { x: lake.x + Math.cos(a) * lake.rx * 1.15, z: lake.z + Math.sin(a) * lake.rz * 1.15, name: 'bia hơi Tạ Hiện' };
    }
    const oqc = city && city.pois && city.pois.oqCenter;
    return { x: (oqc ? oqc.x : 0) + 60, z: (oqc ? oqc.z : 0) - 40, name: 'bia hơi Tạ Hiện' };
  },
};

// ==================================================================
// 21. DZÔ ĐÚNG NHỊP — bia hơi Tạ Hiện: dzô theo nhịp cả bàn, trụ tới ly
// thứ 5 mà không gục. Bấm SPACE lúc "DZÔ!" hiện lên; bấm sớm (chưa hô)
// hoặc bỏ ly đều say thêm; thanh men đầy là gục => thua.
// ==================================================================
function initDzo(st, def, spot, K) {
  st.mine = []; st.cups = 0; st.drunk = 0;
  st.round = 'lead'; st.roundT = 0; st.hintT = 0;
  const p0 = K.dryPoint(spot.x + 3, spot.z + 2);
  const gy = groundAt(K, p0.x, p0.z);
  // bàn nhựa + 5 ly bia hơi (children[0]=mặt, [1]=chân, [2..6] là ly — hết ly thì scale.y = 0)
  const table = new K.THREE.Group();
  table.add(cylM(K, 0xc8b89a, 1.7, 0.08, 0, 0.72, 0));
  table.add(cylM(K, 0x8a7a5c, 0.14, 0.72, 0, 0.36, 0));
  for (let i = 0; i < def.params.cups; i++) {
    const a = (i / def.params.cups) * Math.PI * 2;
    table.add(cylM(K, 0xf5e9c8, 0.13, 0.22, Math.cos(a) * 0.6, 0.87, Math.sin(a) * 0.6));
  }
  table.position.set(p0.x, gy, p0.z);
  K.ctx.scene.add(table);
  st.mine.push(table);
  st.table = table;
  // bạn nhậu vây bàn: Béo + 2 — cuối buổi cả bàn quay sang nhìn Minh
  st.buds = [];
  const cols = [K.KIT.shirt[0], K.KIT.shirt[2], K.KIT.shirt[3]];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.7;
    const g = person(K, cols[i], 1);
    const sx = p0.x + Math.cos(a) * 1.6, sz = p0.z + Math.sin(a) * 1.6;
    g.position.set(sx, groundAt(K, sx, sz), sz);
    K.ctx.scene.add(g);
    st.mine.push(g);
    st.buds.push(g);
  }
  K.setBeacon([{ x: spot.x, z: spot.z, color: K.KIT.uiGold, h: 18 }]);
}
function tickDzo(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (K.onScooter()) {
    st.hintT -= h;
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Đang cưỡi xe thì chưa dzô được — bỏ xe đã, Béo nhìn đấy.', 'No chugging on the bike — park it, Beo is watching.', '#ffd166');
    }
    return;
  }
  st.roundT += h;
  if (st.round === 'lead') {
    if (st.roundT >= P.lead) {
      st.round = 'open'; st.roundT = 0;
      K.toast('DZÔ!', 'CHUG!', '#8aff6a');
    }
  } else if (st.round === 'open') {
    if (st.roundT > P.win) {
      // bỏ ly: cả bàn ép rót ly mới — say thêm
      st.drunk = K.clamp(st.drunk + P.dNoTap, 0, 1);
      st.round = 'lead'; st.roundT = 0;
      if (st.drunk >= 1) { K.fail(); return; }
      K.toast('Để ly nguội — cả bàn rót ly mới, ực một hơi vì không dzô.', 'Let it go flat — the table pours a new one.', '#ffd166');
    }
  }
}
function keyDzo(e, st, def, K) {
  if (!e || e.code !== 'Space' || e.repeat) return false;
  if (K.onScooter()) return false; // đang cưỡi: Space là phanh, nhả cho main.js
  const P = def.params;
  if (st.round === 'open') {
    st.cups++;
    st.drunk = K.clamp(st.drunk + P.dDrink, 0, 1);
    const g = st.table && st.table.children[st.cups + 1]; // +1: children[0] là mặt bàn, [1] là chân
    if (g && g.scale) g.scale.y = 0.02; // ly đã hết
    K.toast('DZÔ! Ly ' + st.cups + '/' + P.cups, 'CHUG! Cup ' + st.cups + '/' + P.cups, '#8aff6a');
    st.round = 'lead'; st.roundT = 0;
    if (st.drunk >= 1) { K.fail(); return true; }
    if (st.cups >= P.cups) { K.succeed(); return true; }
    return true;
  }
  if (st.round === 'lead') {
    // bấm sớm — chưa hô mà dzô trước
    st.drunk = K.clamp(st.drunk + P.dSlip, 0, 1);
    K.toast('Chưa hô "DZÔ" mà dzô trước — ực! Say thêm.', 'Too early — gulp! More drunk.', '#ff4d6d');
    if (st.drunk >= 1) { K.fail(); return true; }
  }
  return true;
}
function hudDzo(st, def, en) {
  const P = def.params;
  return {
    prog: en
      ? 'Beers: ' + st.cups + '/' + P.cups + ' — drunk ' + Math.round(st.drunk * 100) + '% (SPACE when "CHUG!" shows)'
      : 'Ly bia: ' + st.cups + '/' + P.cups + ' — men: ' + Math.round(st.drunk * 100) + '% (SPACE lúc hiện "DZÔ!")',
    bar: 1 - st.drunk,
  };
}
function endDzo(st, def, K) { clearMine(st); }

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch5_dzo: { init: initDzo, tick: tickDzo, hud: hudDzo, key: keyDzo, end: endDzo },
};

// ------------------------------------------------------------------ CHAPTER
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });

export const CHAPTER = {
  id: 5,
  title: 'Chương 5 — Bia hơi & tệ nạn',
  quote: 'Mãi keo anh em ơi, dzô!',
  missions: [
    {
      id: 'ch5m21', num: 21, title: 'Dzô đúng nhịp', type: 'ch5_dzo', reward: 40000,
      giver: {
        name: 'Béo (bia hơi Tạ Hiện)', short: 'Béo',
        where: { vi: 'Bia hơi Tạ Hiện, bàn nhựa ngoài vỉa hè', en: 'Ta Hien beer street, plastic table on the sidewalk' },
        spot: 'tahien',
        objVi: 'Tìm Béo — bia hơi Tạ Hiện (Q để nói chuyện)',
        objEn: 'Find Beo — Ta Hien beer street (Q to talk)',
      },
      intro: [
        { sp: 'Béo', vi: 'Mãi keo anh em ơi, dzô! Hôm nay Béo bao... một ly, cả bàn dzô!' },
        { sp: 'Béo', vi: 'Uống theo nhịp đấy — đúng lúc tao hô "DZÔ!" mà dzô. Sai nhịp là gục đó.' },
        { sp: 'Minh', vi: 'Uống thì không sợ, chỉ sợ ví thôi.' },
      ],
      objective: {
        vi: 'Ngồi vào bàn bia hơi Tạ Hiện. Khi chữ "DZÔ!" hiện lên, bấm SPACE để dzô. Dzô đủ 5 ly mà chưa gục là thắng. Bấm sớm khi chưa hô hoặc bỏ ly đều khiến thanh men tăng — men đầy là gục, mất cả bàn. Đang cưỡi xe phải xuống xe đã.',
        en: 'Sit at the Ta Hien beer table. When "CHUG!" appears, press SPACE to chug. Finish 5 beers without passing out to win. Pressing early or letting a beer go flat grows the drunk bar — full bar = face down = whole table lost. Dismount first if riding.',
      },
      params: { cups: 5, lead: 1.0, win: 0.55, dDrink: 0.16, dNoTap: 0.1, dSlip: 0.14 },
      success: [
        { sp: '', vi: 'Ly thứ 5 được đặt xuống bàn. Cả bàn im bặt, quay sang nhìn Minh.' },
        { sp: 'Béo', vi: 'Mày mời mà?' },
      ],
      fail: [
        { sp: '', vi: 'Minh gục xuống bàn. Cả bàn dzô tiếp tới ly thứ 9.' },
        { sp: 'Béo', vi: 'Đã bảo rồi mà, uống theo nhịp!' },
      ],
      joke: 'Dzô đúng nhịp. Chỉ có ví là sai nhịp.',
      captions: [
        CAP('Hôm nay khao anh em. Mai ăn mì tôm.', '@beo_tahien', 'hôm nay Minh khao, mai Minh khóc 🍺'),
        CAP('Mãi keo 🍻 (keo dính ví)', '@coi_hangbo', 'mai lại keo tiếp'),
        CAP('Tôi không say. Tôi chỉ đang nhìn thế giới hơi nghiêng.', '@me_Minh', 'về nhà ngay'),
      ],
    },
  ],
};
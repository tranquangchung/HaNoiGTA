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
function shuffleArr(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
const dong = (n) => Math.round(n / 1000) + 'k';
const RIVAL_RED = 0xd53a3a; // áo M10 — phe đối thủ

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
  // Góc Phố Cổ — chỗ hội fan tập trung xem kèo (offset từ tâm phố cổ).
  phoco: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x + 25, z: oqc.z + 30, name: 'góc Phố Cổ' };
    }
    return { x: 0, z: 0, name: 'góc Phố Cổ' };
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

// ==================================================================
// 22. CƯỢC TRẬN CẦU — cá độ với hội fan ở góc Phố Cổ: kèo luôn thua 95%.
// Thua => mặc áo phe đối thủ (M10) + đi qua 4 cột mốc một vòng Phố Cổ
// trước khi hết giờ; giữa vòng bắt gặp Cậu bé Rung Động "Siuuu..." buồn.
// Thắng (5%) => ăn tiền, thắng luôn, không phải mặc áo.
// ==================================================================
function initBet(st, def, spot, K) {
  st.mine = []; st.phase = 'ask'; st.asking = false; st.waitT = 0;
  st.pick = null; st.optsNow = null; st.matchT = 0; st.result = null;
  st.lapT = 0; st.cp = 0; st.cps = []; st.shirt = null; st.kid = null;
  // hội fan: 3 thường dân + 1 fan phe đối thủ (áo đỏ M10) đứng quanh góc phố
  const cols = [K.KIT.shirt[1], K.KIT.shirt[5], RIVAL_RED];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.1;
    const g = person(K, cols[i], 1);
    const sx = spot.x + Math.cos(a) * 2.2, sz = spot.z + Math.sin(a) * 2.2;
    g.position.set(sx, groundAt(K, sx, sz), sz);
    K.ctx.scene.add(g);
    st.mine.push(g);
  }
  K.setBeacon([{ x: spot.x, z: spot.z, color: K.KIT.uiGold, h: 18 }]);
}
function betPicked(st, def, K, c) {
  if (!st.asking) return;
  st.asking = false;
  st.pick = c;
  st.phase = 'match';
  st.matchT = 0;
  K.toast('Đánh kèo: ' + ((c && c.vi) || '?') + '. Coi cái đã...', 'Bet placed — watching...', '#ffd166');
}
function askBet(st, def, K) {
  st.asking = true;
  st.optsNow = shuffleArr(def.params.bets, Math.random);
  K.talk([
    { sp: 'Hội fan', vi: 'Chọn một kèo đi Minh — hội anh em cả chục người, có khi nào thua đâu?' },
  ], { choices: st.optsNow, onPick: (c) => betPicked(st, def, K, c) });
}
function tickBet(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (st.phase === 'ask') {
    st.waitT += h;
    if (!st.asking && st.waitT >= P.askDelay) askBet(st, def, K);
    return;
  }
  if (st.phase === 'match') {
    st.matchT += h;
    if (st.matchT < P.matchT) return;
    if (Math.random() < P.loseP) {
      // THUA 95%: mất tiền, mặc áo phe kia, đi một vòng Phố Cổ
      st.phase = 'lap'; st.result = 'lose'; st.lapT = 0; st.cp = 0;
      K.addMoney(-P.stake);
      st.shirt = blk(K, RIVAL_RED, 0.52, 0.7, 0.34, 0, 1.02, 0);
      K.ctx.player.group.add(st.shirt);
      st.mine.push(st.shirt);
      const oqc = (K.ctx.city && K.ctx.city.pois && K.ctx.city.pois.oqCenter) || { x: K.px(), z: K.pz() };
      st.cps = [];
      for (let i = 0; i < P.cps; i++) {
        const a = (i / P.cps) * Math.PI * 2 + 0.6;
        st.cps.push(K.snapPoint(oqc.x + Math.cos(a) * P.ringR, oqc.z + Math.sin(a) * P.ringR));
      }
      K.toast('Thua kèo — mất ' + dong(P.stake) + 'đ. Và giờ: mặc áo phe kia, đi một vòng Phố Cổ cho tỉnh.', 'You lost — rival shirt on, one lap of the Old Quarter.', '#ff4d6d');
      K.setBeacon([{ x: st.cps[0].x, z: st.cps[0].z, color: K.KIT.uiRed, h: 16 }]);
      return;
    }
    // THẮNG 5%: ăn tiền, thắng luôn, không mặc áo
    st.phase = 'done'; st.result = 'win';
    K.addMoney(P.stake);
    K.toast('Thắng kèo 5% — về ví ' + dong(P.stake) + 'đ!', 'Beat the 5% odds!', '#8aff6a');
    K.succeed(null, {
      success: [
        { sp: '', vi: 'Minh thắng kèo 5% — ví dày lên, còn áo phe kia thì... không ai bắt mặc.' },
        { sp: 'Hội fan', vi: 'Đặt cho tôi cái kèo mai nha Minh!' },
      ],
    });
    return;
  }
  if (st.phase === 'lap') {
    st.lapT += h;
    if (st.lapT > P.lapT) { K.fail(); return; } // lạc mãi trong Phố Cổ của mình
    const cp = st.cps[st.cp];
    if (K.dist(cp.x, cp.z) <= P.cpR) {
      st.cp++;
      if (st.cp >= st.cps.length) {
        st.phase = 'done';
        K.setBeacon([]);
        // Cậu bé Rung Động đứng nhìn chiếc áo M10 — "Siuuu..." (giọng buồn)
        st.kid = K.makeNpc(K.KIT.shirt[4]);
        K.addProp(st.kid, cp.x + 3, cp.z + 2);
        st.mine.push(st.kid);
        K.talk([
          { sp: '', vi: 'Minh mặc áo M10 đi qua chỗ Cậu bé Rung Động. Thằng bé đứng im, nhìn theo...' },
          { sp: 'Cậu bé Rung Động', vi: 'Siuuu...' },
          { sp: '', vi: '(giọng buồn)' },
        ], { after: () => { K.succeed(); } });
        return;
      }
      K.toast('Cột mốc ' + st.cp + '/' + st.cps.length + ' — còn ' + (st.cps.length - st.cp) + ', đi tiếp!', 'Marker ' + st.cp + '/' + st.cps.length, '#ffd166');
      K.setBeacon([{ x: st.cps[st.cp].x, z: st.cps[st.cp].z, color: K.KIT.uiRed, h: 16 }]);
    }
  }
}
function hudBet(st, def, en) {
  const P = def.params;
  if (st.phase === 'lap' && st.cps && st.cps.length) {
    const left = Math.ceil(Math.max(0, P.lapT - st.lapT));
    return {
      prog: en
        ? 'Rival shirt: pass ' + st.cp + '/' + st.cps.length + ' Old Quarter markers (' + left + 's left)'
        : 'Mặc áo phe kia: qua ' + st.cp + '/' + st.cps.length + ' cột mốc Phố Cổ (còn ' + left + 's)',
      bar: Math.max(0, 1 - st.lapT / P.lapT),
    };
  }
  if (st.phase === 'match') {
    return {
      prog: en ? 'Watching the match... win 5% / lose 95%' : 'Đang coi kèo — thắng 5% / thua 95%...',
      bar: Math.max(0, 1 - st.matchT / P.matchT),
    };
  }
  if (st.phase === 'done') {
    return { prog: en ? (st.result === 'win' ? 'Bet won!' : 'Lap done.') : (st.result === 'win' ? 'Thắng kèo!' : 'Xong một vòng Phố Cổ.'), bar: 1 };
  }
  return { prog: en ? 'Pick a bet with the fans (Q)' : 'Chọn kèo với hội fan (Q để nói chuyện)', bar: st.pick ? 1 : 0.4 };
}
function keyBet(e, st, def, K) {
  if (!e || e.repeat) return false;
  // fallback số: nếu hộp thoại kèo bị đóng mất mà vẫn chờ chọn
  if (st.phase === 'ask' && st.asking && Array.isArray(st.optsNow)) {
    const d = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
    if (d >= 0 && d < st.optsNow.length) { betPicked(st, def, K, st.optsNow[d]); return true; }
  }
  return false;
}
function endBet(st, def, K) {
  clearMine(st); // áo M10 cũng nằm trong st.mine => gỡ khỏi người Minh
  st.shirt = null; st.kid = null; st.cps = [];
}

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch5_dzo: { init: initDzo, tick: tickDzo, hud: hudDzo, key: keyDzo, end: endDzo },
  ch5_bet: { init: initBet, tick: tickBet, hud: hudBet, key: keyBet, end: endBet },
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
    {
      id: 'ch5m22', num: 22, title: 'Cược trận cầu', type: 'ch5_bet', reward: 45000,
      giver: {
        name: 'Hội fan bóng đá (góc Phố Cổ)', short: 'Hội fan',
        where: { vi: 'Góc Phố Cổ — chỗ hội fan tập trung xem kèo', en: 'Old Quarter corner — where the fans gather for odds' },
        spot: 'phoco',
        objVi: 'Tìm hội fan — góc Phố Cổ (Q để nói chuyện)',
        objEn: 'Find the fans — Old Quarter corner (Q to talk)',
      },
      intro: [
        { sp: 'Hội fan', vi: 'Minh! Kèo hot tối nay — cá với hội anh em, 9 chọi 1 đó!' },
        { sp: 'Minh', vi: '9 chọi 1 mà cũng gọi là kèo à? Cửa thắng có 5% thôi đấy.' },
        { sp: 'Hội fan', vi: '5% cũng là cơ hội! Thua thì chịu — nhưng mà thắng thì đổi đời!' },
      ],
      objective: {
        vi: 'Chọn một kèo với hội fan ở góc Phố Cổ — kèo luôn có 95% thua. Thua là mất tiền, mặc áo phe đối thủ và đi qua 4 cột mốc (beacon đỏ) một vòng Phố Cổ trước khi hết giờ. Thắng 5% thì ăn tiền, thắng luôn, khỏi mặc áo.',
        en: 'Pick a bet with the fans at the Old Quarter corner — the odds lose 95% of the time. Lose and you pay up, wear the rival shirt and pass 4 (red beacon) markers around the Old Quarter before time runs out. Win the 5% and you keep the cash — no shirt.',
      },
      params: {
        stake: 50000, loseP: 0.95, askDelay: 0.8, matchT: 3.5,
        lapT: 150, ringR: 90, cpR: 15, cps: 4,
        bets: [
          { vi: 'Kèo 1: đội cửa trên thắng 2-0' },
          { vi: 'Kèo 2: đội khách thắng bất ngờ' },
          { vi: 'Kèo 3: tổng phạt góc trên 9 quả' },
        ],
      },
      success: [
        { sp: '', vi: 'Một vòng Phố Cổ xong trong chiếc áo M10. Cậu bé Rung Động vẫn đứng nhìn theo...' },
        { sp: 'Hội fan', vi: 'Thua kèo thì phải mặc — quy tắc nhà mình mà!' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ — Minh vẫn đi lạc trong chính cái Phố Cổ mình sống.' },
        { sp: 'Hội fan', vi: 'Áo này coi như dính luôn nha, mai mặc tiếp.' },
      ],
      joke: 'Kèo 9 chọi 1: cửa thắng 5%, cửa mặc áo 95%.',
      captions: [
        CAP('Cá độ là xấu. Tôi biết vì tôi vừa thua 💸', '@cauberungdong', 'mặc đẹp đấy, mặc luôn đi'),
        CAP('Hôm nay mặc áo mới. Không phải tôi chọn.', '@bin_metxi', 'chào mừng về đội 🐐'),
        CAP('5% thắng. Tôi tin vào 5%. 5% không tin tôi.', '@baTu_nuocche', 'bà bảo rồi'),
      ],
    },
  ],
};
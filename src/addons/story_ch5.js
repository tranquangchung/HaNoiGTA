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
const BACXA = 0x0a4595, BACXA2 = 0xa0123c;       // the Bác Xa shirt: half blue, half maroon (24/25 home)
const RIVAL_RED = 0xd53a3a; // áo đỏ fan phe đối thủ (m22); còn áo Minh mặc khi thua là bộ BACXA
const CAP = (text, user, ctext) => ({ text, comments: [{ user, text: ctext }] });
// nv25 — mỗi kiểu về nhà một bộ caption riêng (KICH_BAN #25, theo lựa chọn):
// [0] xe ôm, [1] dắt bộ, [2] tự lái (bị bắt). def.captions gộp cả 3 bộ.
const CAPS25 = [
  CAP('Lần đầu ngồi sau xe ôm. Cả đời chở người, hôm nay được người chở 🥲', '@anh_xeom2', 'bo đi em'),
  CAP('Hôm nay dắt xe đi bộ 6 cây số. Sức khỏe là vàng.', '@me_Minh', '4 giờ sáng tập thể dục à con?'),
  CAP('Hôm nay được mời đi uống trà ở phường ☕', '@anhPhong_CSKV', 'Mời đoàn mình di chuyển lên... phường.'),
];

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
  // Góc Phố Cổ — chỗ hội fan tập trung xem kèo (offset từ tâm phố cổ).
  phoco: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      return { x: oqc.x + 25, z: oqc.z + 30, name: 'góc Phố Cổ' };
    }
    return { x: 0, z: 0, name: 'góc Phố Cổ' };
  },
  // Sạp sổ giải mơ — chỗ ông bán sổ giải mơ ngồi, gần Phố Cổ (offset từ tâm phố cổ).
  // Vỉa hè sát hàng nhà (offRoad ≈3.5): trước đây đặt giữa lòng đường / vạch
  // sang đường nên sạp + ông bán + Minh đứng ngay giữa ngã tư.
  sode: (city, LAYOUT) => {
    const oqc = city && city.pois && city.pois.oqCenter;
    if (oqc && typeof oqc.x === 'number') {
      // code34 VIEC #1: offset cũ (-14,-24) rơi xuống giữa lòng đường.
      // code56 VIEC#2: offset (-6,-20) → (593,-359) nằm TRONG building collider,
      // cách đoạn đường 11 m (city.log). Quét lại bằng tools/sode_probe.mjs: điểm
      // vỉa hè (593,-365.5) = oqCenter + (-6,-26.5) — cách tim đường 4.5 m (ngoài
      // hành lang xe w/2+1.2 còn 1.05 m), footprint sạp bán kính 1 m sạch collider,
      // có chỗ đứng cách sạp 2 m về phía đông.
      // noSnap: nút đường gần nhất nằm giữa lòng đường — snap sẽ kéo sạp ra đó.
      return { x: oqc.x - 6, z: oqc.z - 26.5, name: 'sạp sổ giải mơ', noSnap: true };
    }
    return { x: -14, z: -26.5, name: 'sạp sổ giải mơ' };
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
};

// ==================================================================
// 21. DZÔ ĐÚNG NHỊP — bia hơi Tạ Hiện: dzô theo nhịp cả bàn, trụ tới ly
// thứ 5 mà không gục. Bấm SPACE lúc "DZÔ!" hiện lên; bấm sớm (chưa hô)
// hoặc bỏ ly đều say thêm; thanh men đầy là gục => thua.
// ==================================================================
function initDzo(st, def, spot, K) {
  st.mine = []; st.cups = 0; st.drunk = 0;
  st.round = 'lead'; st.roundT = 0; st.hintT = 0;
  const bs = K.kerb(spot);   // bàn nhậu + beacon lên vỉa hè, không giữa lòng đường
  const p0 = K.kerb(K.dryPoint(bs.x + 3, bs.z + 2));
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
  // bạn nhậu vây bàn: 3 người thường (không tag Béo) — cuối buổi cả bàn quay sang nhìn Minh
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
  K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 18 }]);
}
function tickDzo(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (K.onScooter()) {
    st.hintT -= h;
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Xuống xe đã rồi hẵng dzô. Ai lại ngồi trên xe mà uống!', 'No chugging on the bike — park it, Beo is watching.', '#ffd166');
    }
    return;
  }
  st.roundT += h;
  if (st.round === 'lead') {
    if (st.roundT >= P.lead) {
      st.round = 'open'; st.roundT = 0;
      K.toast('DZÔ!', 'CHUG!', '#8aff6a');
      if (K.cue) K.cue('DZÔ!', 'CHUG!', '#8aff6a', P.win + 0.25);
    }
  } else if (st.round === 'open') {
    if (st.roundT > P.win) {
      // bỏ ly: cả bàn ép rót ly mới — say thêm
      st.drunk = K.clamp(st.drunk + P.dNoTap, 0, 1);
      st.round = 'lead'; st.roundT = 0;
      if (st.drunk >= 1) { K.fail(); return; }
      K.toast('Chậm mất rồi! Cả bàn bắt uống phạt, say thêm.', 'Missed it — the table pours a new one, and you must down it.', '#ffd166');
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
    K.toast('DZÔ! Cốc ' + st.cups + '/' + P.cups, 'CHUG! Cup ' + st.cups + '/' + P.cups, '#8aff6a');
    st.round = 'lead'; st.roundT = 0;
    if (st.drunk >= 1) { K.fail(); return true; }
    if (st.cups >= P.cups) { K.succeed(); return true; }
    return true;
  }
  if (st.round === 'lead') {
    // bấm sớm — chưa hô mà dzô trước
    st.drunk = K.clamp(st.drunk + P.dSlip, 0, 1);
    K.toast('Béo chưa hô mà đã uống! Phạt thêm một ngụm, say thêm.', 'Too early — gulp! More drunk.', '#ff4d6d');
    if (st.drunk >= 1) { K.fail(); return true; }
  }
  return true;
}
function hudDzo(st, def, en) {
  const P = def.params;
  return {
    prog: en
      ? 'Beers: ' + st.cups + '/' + P.cups + ' — drunk ' + Math.round(st.drunk * 100) + '% (SPACE when "CHUG!" shows)'
      : 'Cốc bia: ' + st.cups + '/' + P.cups + ' — men: ' + Math.round(st.drunk * 100) + '% (SPACE lúc hiện "DZÔ!")',
    bar: 1 - st.drunk,
  };
}
function endDzo(st, def, K) { clearMine(st); }

// ==================================================================
// 22. CƯỢC TRẬN CẦU — cá độ với hội fan ở góc Phố Cổ: kèo luôn thua 95%.
// Thua => mặc áo phe đối thủ (M10) + đi qua 4 cột mốc một vòng Phố Cổ
// trước khi hết giờ; cột cuối bắt gặp Cậu bé Rung Động reo "SIUUU! RONALDO 1000 BÀN!".
// Thắng (5%) => ăn tiền, thắng luôn, không phải mặc áo.
// ==================================================================
function initBet(st, def, spot, K) {
  st.mine = []; st.phase = 'ask'; st.asking = false; st.waitT = 0;
  st.pick = null; st.optsNow = null; st.matchT = 0; st.result = null; st.lose = null; st.said = 0;
  st.lapT = 0; st.cp = 0; st.cps = []; st.shirt = null; st.kid = null;
  // hội fan: 2 thường dân + 1 fan phe đối thủ (áo đỏ) đứng quanh góc phố
  const bs = K.kerb(spot);   // nhóm fan + beacon lên vỉa hè góc phố
  const cols = [K.KIT.shirt[1], K.KIT.shirt[5], RIVAL_RED];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 1.1;
    const g = person(K, cols[i], 1);
    const sx = bs.x + Math.cos(a) * 2.2, sz = bs.z + Math.sin(a) * 2.2;
    g.position.set(sx, groundAt(K, sx, sz), sz);
    K.ctx.scene.add(g);
    st.mine.push(g);
  }
  K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 18 }]);
}
function betPicked(st, def, K, c) {
  if (!st.asking) return;
  st.asking = false;
  st.pick = c;
  st.phase = 'match';
  st.matchT = 0;
  K.toast('Đã đặt: ' + ((c && c.vi) || 'Rê An thắng') + '. Bóng lăn rồi!', 'Bet placed — watching...', '#ffd166');
}
function askBet(st, def, K) {
  st.asking = true;
  st.optsNow = shuffleArr(def.params.bets, Math.random);
  K.talk([
    { sp: 'Hội fan', vi: 'Trận Bác Xa – Rê An! Hội mình là fan Rê An, nên kèo nào cũng là Rê An thắng. Đặt ' + dong(def.params.stake) + ', trúng ăn gấp ' + def.params.odds + '. Mày đoán tỉ số mấy?' },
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
    if (st.lose === null) st.lose = Math.random() < P.loseP;
    const says = st.lose
      ? ['Phút 34: Bác Xa – Rê An: 1–0! Cả hội bảo: "Mới một quả thôi mà."', 'Phút 67: Bác Xa – Rê An: 3–0! Có người đã đi lấy sẵn cái áo.']
      : (st.pick && st.pick.on) || [];
    if (st.said < says.length && st.matchT > P.matchT * (st.said ? 0.66 : 0.3)) {
      K.toast(says[st.said], 'The match goes on...', '#ffd166'); st.said++;
    }
    if (st.matchT < P.matchT) return;
    if (st.lose) {
      // THUA 95%: mất tiền, mặc áo phe kia, đi một vòng Phố Cổ
      st.phase = 'lap'; st.result = 'lose'; st.lapT = 0; st.cp = 0;
      K.addMoney(-P.stake);
      st.undress = K.dressPlayer ? K.dressPlayer(BACXA, 10, BACXA2, 0x111a3a) : null;
      if (!st.undress) {                              // no character models: a plain block stands in for the shirt
        st.shirt = blk(K, RIVAL_RED, 0.52, 0.7, 0.34, 0, 1.02, 0);
        K.ctx.player.group.add(st.shirt);
        st.mine.push(st.shirt);
      }
      const oqc = (K.ctx.city && K.ctx.city.pois && K.ctx.city.pois.oqCenter) || { x: K.px(), z: K.pz() };
      st.cps = [];
      for (let i = 0; i < P.cps; i++) {
        const a = (i / P.cps) * Math.PI * 2 + 0.6;
        st.cps.push(K.snapPoint(oqc.x + Math.cos(a) * P.ringR, oqc.z + Math.sin(a) * P.ringR));
      }
      K.toast('KẾT THÚC — Bác Xa – Rê An: 4–0! Thua cược, phải mặc áo Bác Xa.', 'You lost — rival shirt on, one lap of the Old Quarter.', '#ff4d6d');   // loss is silent: purse changes, no amount toast
      K.setBeacon([{ x: st.cps[0].x, z: st.cps[0].z, color: K.KIT.uiRed, h: 16 }]);
      return;
    }
    // THẮNG 5%: ăn tiền, thắng luôn, không mặc áo
    st.phase = 'done'; st.result = 'win';
    K.addMoney(P.stake * P.odds);
    K.toast('KẾT THÚC — ' + ((st.pick && st.pick.fin) || 'Rê An thắng') + '! Thắng cược, về ví ' + dong(P.stake * P.odds) + '!', 'Beat the 5% odds!', '#8aff6a');
    K.succeed(null, {
      success: [
        { sp: '', vi: 'Minh thắng kèo 5% — ví dày lên. Lần đầu tiên trong mười năm hội này thắng.' },
        { sp: 'Hội fan', vi: 'Minh! Mai chọn kèo hộ anh em với!' },
      ],
      joke: 'Hội này chờ mười năm mới thắng một kèo. Lẩu ăn mừng thì hết gấp đôi tiền thắng.',
      captions: [
        CAP('Hôm nay thắng kèo 5%. Mai nghỉ chơi, thề luôn 🤞', '@baTu_nuocche', 'bà nghe câu này nhiều rồi'),
        CAP('Cá độ là xấu. Tôi vừa thắng nên càng phải nói.', '@cauberungdong', 'thế anh mặc áo Rô đi'),
        CAP('5% là vẫn có thật các bác ạ.', '@bin_metxi', 'mai cho xin kèo'),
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
        // the kid shouts his three lines at the number 10 shirt; Minh just walks on
        st.kid = K.makeNpc(K.KIT.shirt[4], false, 'Em trai Lan');
        K.addProp(st.kid, cp.x + 3, cp.z + 2);
        st.mine.push(st.kid);
        K.talk([
          { sp: 'Cậu bé Rung Động', vi: 'SIUUU!' },
          { sp: 'Cậu bé Rung Động', vi: 'RONALDO 1000 BÀN!' },
          { sp: 'Cậu bé Rung Động', vi: 'Ronaldo là GOAT!' },
          { sp: '', vi: 'Minh không đáp gì, cứ thế đi tiếp.' },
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
        : 'Mặc áo Bác Xa: qua ' + st.cp + '/' + st.cps.length + ' cột mốc Phố Cổ (còn ' + left + 's)',
      bar: Math.max(0, 1 - st.lapT / P.lapT),
    };
  }
  if (st.phase === 'match') {
    return {
      prog: en ? 'Watching the match... win 5% / lose 95%' : 'Minh đặt: ' + ((st.pick && st.pick.vi) || '?'),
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
  if (st.undress) { st.undress(); st.undress = null; }
  st.shirt = null; st.kid = null; st.cps = [];
}

// ==================================================================
// 23. GIẤC MƠ SỐ ĐỀ — ngủ gục ở sạp sổ giải mơ, mơ thấy mèo vàng, tra sổ ra
// số 73, đánh lô — nhưng luôn thua (về 37, đảo ngược 73). Tiền chỉ mất một
// lần lúc ghi số (20k); thua xong Bà Tư đứng chờ nhắc "Đã bảo rồi mà." rồi
// mới cho qua — không có bước trả nợ riêng.
// ==================================================================
function initDe(st, def, spot, K) {
  st.mine = []; st.spot = { x: spot.x, z: spot.z };
  st.phase = 'dream'; st.asking = false; st.waitT = 0;
  st.pick = null; st.optsNow = null; st.ba = null;
  // Sạp đặt trên vỉa hè: đẩy sát tường gần nhất (hàng nhà), ông bán + beacon ở
  // phía đường trước sạp — trước đây sạp nằm giữa vạch sang đường.
  const p0 = K.dryPoint(spot.x, spot.z);
  let wdx = 0, wdz = -1;
  try {
    const cs = K.ctx.city && K.ctx.city.colliders;
    const q = cs ? (cs.query(p0.x, p0.z, 3) || []) : [];
    let best = null, bd = 1e9;
    for (const b of q) {
      if (b.maxy < 2.5 || b.soft) continue;
      const bx = (b.minx + b.maxx) / 2, bz = (b.minz + b.maxz) / 2;
      const d = Math.hypot(bx - p0.x, bz - p0.z);
      if (d < bd) { bd = d; best = [bx, bz]; }
    }
    if (best) {
      const l = Math.hypot(best[0] - p0.x, best[1] - p0.z) || 1;
      wdx = (best[0] - p0.x) / l; wdz = (best[1] - p0.z) / l;
    }
  } catch (e) { /* headless không city: giữ hướng mặc định */ }
  const p1 = { x: p0.x + wdx * 0.75, z: p0.z + wdz * 0.75 };  // tâm sạp: mép sau sát tường
  const gy = groundAt(K, p1.x, p1.z);
  // sạp gỗ + cuốn sổ giải mơ mở (bìa + trang giấy)
  const stall = new K.THREE.Group();
  stall.add(blk(K, 0x9c6b3f, 1.3, 0.85, 0.8, 0, 0.425, 0));
  stall.add(blk(K, 0x7a4a2a, 0.5, 0.05, 0.36, 0.15, 0.88, 0));
  stall.add(blk(K, 0xf5f0e0, 0.44, 0.05, 0.3, 0.15, 0.93, 0));
  stall.position.set(p1.x, gy, p1.z);
  K.ctx.scene.add(stall);
  st.mine.push(stall);
  st.stall = stall;
  // mèo vàng — mèo trong mơ, hay là mèo thật?
  const cat = new K.THREE.Group();
  cat.add(blk(K, 0xd9a441, 0.46, 0.2, 0.2, 0, 0.12, 0));
  cat.add(sphM(K, 0xd9a441, 0.22, 0.2, 0.26, 0));
  cat.add(blk(K, 0xd9a441, 0.05, 0.09, 0.04, 0.24, 0.4, 0.05));
  cat.add(blk(K, 0xd9a441, 0.05, 0.09, 0.04, 0.24, 0.4, -0.05));
  cat.add(cylM(K, 0xc8933a, 0.045, 0.26, -0.26, 0.2, 0));
  const cx = p1.x - wdz * 1.0, cz = p1.z + wdx * 1.0;   // mèo nằm cạnh sạp, dọc chân tường
  cat.position.set(cx, groundAt(K, cx, cz), cz);
  K.ctx.scene.add(cat);
  st.mine.push(cat);
  st.cat = cat;
  // beacon (điểm Minh đứng) phía đường trước sạp — vẫn trên vỉa hè, không ra lòng đường
  K.setBeacon([{ x: p0.x - wdx * 1.7, z: p0.z - wdz * 1.7, color: K.KIT.uiGold, h: 18 }]);
}
function askDe(st, def, K) {
  st.asking = true;
  st.optsNow = shuffleArr(def.params.choices, Math.random);
  K.talk([
    { sp: '', vi: 'Minh gục đầu xuống sạp sổ giải mơ và thiếp đi. Trong mơ: một con mèo vàng ngồi trên cuốn sổ, nhìn thẳng vào Minh...' },
    { sp: 'Mèo vàng (trong mơ)', vi: 'Số của mày ở trong cuốn sổ tao đang ngồi đấy. Đợi tao ngủ dậy tao nhích ra cho.' },
    { sp: '', vi: 'Minh tỉnh dậy. Cuốn sổ giải mơ đang mở — trang "mèo": số 73.' },
    { sp: 'Ông bán sổ giải mơ', vi: 'Tỉnh rồi à? Mơ thấy gì nào, đánh con mấy đây?' },
  ], { choices: st.optsNow, onPick: (c) => dePicked(st, def, K, c) });
}
function dePicked(st, def, K, c) {
  if (!st.asking) return;
  st.asking = false;
  st.pick = c;
  st.phase = 'draw';
  st.waitT = 0;
  K.addMoney(-def.params.bet);      // cash on the table, like every other customer
  K.toast('Đánh ' + ((c && c.num) || '?') + ' — ' + dong(def.params.bet) + '... chờ số về.', 'Bet ' + ((c && c.num) || '?') + ' — waiting for the draw.', '#ffd166');
  K.toast('Ghi rồi nhé. 6 giờ rưỡi ra số, ngồi uống chén nước đã.', 'Noted. The draw is at 6:30 — sit down, have a tea first.', '#cfe3ff');
  // the clock runs fast (visibly, ~5 s) until the 18:30 draw; smoke fakes have no dayT
  const P = def.params, s = K.ctx && K.ctx.state;
  st.hasClock = !!(s && typeof s.dayT === 'number');
  if (st.hasClock) {
    const dayLen = (K.ctx.weather && K.ctx.weather.dayLen) || 1200;   // TUN.dayLen (VIEC code48 #1)
    const target = (((P.drawHour || 18.5) - 6 + 24) % 24) / 24;
    let d = target - s.dayT;
    // cap scales with dayLen so the real-time wait to 18:30 stays ~5 s (drawWait)
    // whether the clock is capped or not (was min(12, …) at dayLen 480)
    if (d > 0) s.clockRate = Math.min(30, Math.max(1, d * dayLen / (P.drawWait || 5)));
  }
}
function tickDe(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  st.waitT += h;
  if (st.phase === 'dream') {
    if (!st.asking && st.waitT >= P.dreamT) askDe(st, def, K);
    return;
  }
  if (st.phase === 'draw') {
    // the draw lands at 18:30 on the world clock; smoke fakes (no dayT) fall back to drawT
    const s = K.ctx && K.ctx.state;
    const drawn = s && typeof s.dayT === 'number'
      ? (6 + s.dayT * 24) % 24 >= (P.drawHour || 18.5)
      : st.waitT >= P.drawT;
    if (!drawn && st.waitT < 30) return; // safety valve: a stalled clock must not hang the mission
    if (s && s.clockRate) s.clockRate = 1; // Bà Tư's debt chat runs at normal speed again
    // LUÔN THUA: số về không bao giờ khớp số đã đánh — về 37
    st.phase = 'debt'; st.waitT = 0;
    if (st.pick && st.pick.num === '73') {
      K.toast('18:30 — Về 37! Minh đánh 73. Đúng cả hai số, chỉ sai thứ tự.', '18:30 — Draw: 37! Minh bet 73 — mirrored the wrong way.', '#ff4d6d');
    } else {
      K.toast('18:30 — Về ' + P.result + '. Trượt rồi, toi tiền đề.', '18:30 — Draw: ' + P.result + '. Nothing won — the bet is gone.', '#ff4d6d');
    }
    return;
  }
  if (st.phase === 'debt') {
    if (st.waitT < P.debtT) return;
    st.phase = 'done';
    st.ba = K.makeNpc(K.KIT.shirt[3], false, 'Bà Tư');
    K.addProp(st.ba, st.spot.x - 2, st.spot.z + 2);
    st.mine.push(st.ba);
    K.talk([
      { sp: '', vi: 'Minh vừa về tới ngõ thì gặp Bà Tư đứng chống nạnh trước cửa.' },
      { sp: 'Bà Tư', vi: 'Bà nghe nói mày vừa đánh đề hả?' },
      { sp: 'Bà Tư', vi: 'Đã bảo rồi mà.' },
      { sp: 'Minh', vi: 'Con mất ' + dong(P.bet) + ' rồi bà ạ. Con tính gỡ lại một ván nữa thôi.' },
      { sp: 'Bà Tư', vi: 'Gỡ cái gì mà gỡ, về! Lần sau còn đánh nữa là bà giữ hộ cái ví, mỗi ngày phát cho tiền cốc trà.' },
    ], { after: () => {
      K.toast('Tiền đề tiêu rồi. Ví nhẹ đi, đầu thì nặng hẳn.', 'Bet lost. Wallet lighter, soul heavier.', '#ffd166');
      K.succeed();
    } });
    return;
  }
}
function hudDe(st, def, en) {
  const P = def.params;
  if (st.phase === 'draw') {
    // with the world clock the bar eases toward 18:30 over drawWait s; without one, the
    // old drawT countdown (smoke checks the exact 1 − waitT/drawT formula)
    const frac = st.hasClock ? Math.min(1, Math.max(0, st.waitT / (P.drawWait || 5))) : st.waitT / P.drawT;
    return {
      prog: en
        ? 'Waiting for the draw — 18:30. Minh bet ' + (st.pick ? st.pick.num : '?')
        : 'Chờ 18:30 ra số... Chờ số về. Minh đã đánh ' + (st.pick ? st.pick.num : '?'),
      bar: Math.max(0, 1 - frac),
    };
  }
  if (st.phase === 'debt') {
    return { prog: en ? 'Lost — Bà Tư is waiting' : 'Trượt rồi — về thôi, Bà Tư đang đợi', bar: 0.5 };
  }
  if (st.phase === 'done') {
    return { prog: en ? 'Dream over.' : 'Hết một giấc mơ.', bar: 1 };
  }
  return { prog: en ? 'Dozing off at the dream-book stall...' : 'Đang ngủ gật ở sạp sổ giải mơ...', bar: 0.4 };
}
function keyDe(e, st, def, K) {
  if (!e || e.repeat) return false;
  // fallback số: nếu hộp thoại chọn số bị đóng mất mà vẫn đang chờ chọn
  if (st.phase === 'dream' && st.asking && Array.isArray(st.optsNow)) {
    const d = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
    if (d >= 0 && d < st.optsNow.length) { dePicked(st, def, K, st.optsNow[d]); return true; }
  }
  return false;
}
function endDe(st, def, K) {
  clearMine(st);
  st.ba = null; st.cat = null; st.stall = null;
}

// ==================================================================
// 24. THUỐC LÀO ĐẦU NGÕ — rít điếu cày ở quán nước Hàng Bồ. Chỉ 2 điếu:
// điếu đầu bấm SPACE đúng nhịp "RÍT!", xong là màn hình lảo đảo — vào
// pha GIỮ THĂNG BẰNG: thanh thăng bằng trôi lung tung, nhấn ←/→ ngược
// hướng nghiêng để giữ giữa trong balT giây. Điếu thứ hai lại SPACE
// đúng nhịp. Khác hẳn trò nhịp SPACE của ch5m21 dzô.
// ==================================================================
function initLao(st, def, spot, K) {
  st.mine = []; st.pipes = 0; st.sick = 0;
  st.round = 'lead'; st.roundT = 0; st.hintT = 0;
  // pha giữ thăng bằng sau điếu đầu: bal trôi lung tung, ←/→ để chống
  st.bal = 0; st.balT = 0; st.balDir = 1; st.balDirT = 0; st.tipT = 0;
  const bs = K.kerb(spot);   // quán nước + beacon lên vỉa hè đầu ngõ
  const p0 = K.kerb(K.dryPoint(bs.x + 2, bs.z + 2));
  const gy = groundAt(K, p0.x, p0.z);
  // bàn gỗ con + điếu cày nằm ngang (ống quay 90° quanh z) + bát thuốc + bình nước
  const set = new K.THREE.Group();
  set.add(blk(K, 0x9c6b3f, 0.95, 0.08, 0.7, 0, 0.56, 0)); // mặt bàn
  set.add(cylM(K, 0x8a7a5c, 0.1, 0.56, 0, 0.28, 0));       // chân bàn
  const tube = cylM(K, 0x9c8a5a, 0.05, 1.1, 0, 0, 0);
  tube.rotation.z = Math.PI / 2;                            // ống điếu nằm ngang
  tube.position.set(0.05, 0.63, 0.12);
  set.add(tube);
  set.add(cylM(K, 0xb08d57, 0.11, 0.1, 0.6, 0.67, 0.12));  // bát thuốc (đầu ống)
  set.add(cylM(K, 0x79b6c2, 0.2, 0.24, -0.42, 0.72, -0.12)); // bình nước
  set.position.set(p0.x, gy, p0.z);
  K.ctx.scene.add(set);
  st.mine.push(set);
  st.table = set;
  // ông cụ quán nước ngồi cạnh — người hô nhịp và ép rít bù khi trôi nhịp
  // beside the table, on whichever side is free (a fixed side put him indoors)
  let ox = p0.x + 1.3, oz = p0.z + 0.9;
  const cc = K.ctx.city && K.ctx.city.colliders;
  for (let k = 0; cc && cc.query && k < 8; k++) {
    const a = 0.605 + k * Math.PI / 4, x = p0.x + Math.cos(a) * 1.58, z = p0.z + Math.sin(a) * 1.58;
    if (cc.query(x, z, 0.5).some((o) => o.vis !== 0 && x > o.minx - 0.4 && x < o.maxx + 0.4 && z > o.minz - 0.4 && z < o.maxz + 0.4)) continue;
    if (K.ctx.city.offRoad && K.ctx.city.offRoad(x, z) < 0.4) continue;
    ox = x; oz = z; break;
  }
  st.op = person(K, K.KIT.shirt[2], 1, 'Ông cụ');
  st.op.position.set(ox, groundAt(K, ox, oz), oz);
  K.ctx.scene.add(st.op);
  st.mine.push(st.op);
  K.setBeacon([{ x: bs.x, z: bs.z, color: K.KIT.uiGold, h: 18 }]);
}
function tickLao(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (K.onScooter()) {
    st.hintT -= h;
    if (st.hintT <= 0) {
      st.hintT = 4;
      K.toast('Xuống xe đã rồi hẵng rít. Ông cụ đang nhìn kìa.', 'No puffing on the bike — park it, the old man is watching.', '#ffd166');
    }
    return;
  }
  st.roundT += h;
  if (st.round === 'can') {
    // pha lảo đảo: bàn + đầu ông cụ lắc lư, thanh thăng bằng trôi lung tung
    const inp = K.ctx.input || {};
    st.balT -= h;
    st.balDirT -= h;
    if (st.balDirT <= 0) { st.balDirT = 1.2; st.balDir = Math.random() < 0.5 ? -1 : 1; }
    st.bal += st.balDir * P.balPush * h;
    if (inp.left) st.bal -= P.balKey * h;
    if (inp.right) st.bal += P.balKey * h;
    if (st.table) st.table.rotation.z = Math.sin(st.t * 7) * 0.07;
    if (st.op) st.op.rotation.z = Math.sin(st.t * 7 + 1.3) * 0.09;
    if (Math.abs(st.bal) >= 1) {
      // quá tay nghiêng — suýt lăn, say thêm (lý do thua luôn rõ)
      st.bal = 0; st.tipT = 1.2;
      st.sick = K.clamp(st.sick + P.dTip, 0, 1);
      K.toast('Suýt ngã khỏi ghế! Bấm ← → ngược hướng nghiêng.', 'You nearly toppled the table — counter the lean with the arrow keys.', '#ff4d6d');
      if (st.sick >= 1) { K.fail(); return; }
    }
    if (st.balT <= 0) {
      st.round = 'lead'; st.roundT = 0;
      if (st.table) st.table.rotation.z = 0;
      if (st.op) st.op.rotation.z = 0;
      K.toast('Tỉnh lại rồi! Còn một điếu nữa thôi.', 'The room stops spinning. One pipe to go.', '#8aff6a');
    }
    return;
  }
  if (st.round === 'lead') {
    if (st.roundT >= P.lead) {
      st.round = 'open'; st.roundT = 0;
      K.toast('RÍT!', 'PUFF!', '#8aff6a');
      if (K.cue) K.cue('RÍT!', 'PUFF!', '#8aff6a', P.win + 0.25);
    }
  } else if (st.round === 'open') {
    if (st.roundT > P.win) {
      // trôi nhịp: điếu gần tắt, ông cụ ép rít bù — say thêm
      st.sick = K.clamp(st.sick + P.dNoTap, 0, 1);
      st.round = 'lead'; st.roundT = 0;
      if (st.sick >= 1) { K.fail(); return; }
      K.toast('Chậm mất rồi! Ông cụ bắt rít bù, say thêm.', 'Off beat — the old man makes you puff to make up for it. More dizzy.', '#ffd166');
    }
  }
}
function keyLao(e, st, def, K) {
  if (!e || e.code !== 'Space' || e.repeat) return false;
  if (K.onScooter()) return false; // đang cưỡi: Space là phanh, nhả cho main.js
  const P = def.params;
  if (st.round === 'can') return true;   // đang giữ thăng bằng — SPACE vô tác dụng
  if (st.round === 'open') {
    st.pipes++;
    st.sick = K.clamp(st.sick + P.dPuff, 0, 1);
    K.toast('RÍT! Điếu ' + st.pipes + '/' + P.pipes + ' — đúng nhịp.', 'PUFF! Pipe ' + st.pipes + '/' + P.pipes + ' — on the beat.', '#8aff6a');
    if (st.sick >= 1) { K.fail(); return true; }
    if (st.pipes >= P.pipes) { K.succeed(); return true; }
    // điếu đầu xong → cả quán quay mòng mòng: pha giữ thăng bằng
    st.round = 'can'; st.balT = P.balT; st.bal = 0; st.balDir = 1; st.balDirT = 1.2;
    K.toast('Rít xong một hơi, cả quán quay mòng mòng! Bấm ← → ngược hướng nghiêng để ngồi vững.',
      'One puff and the whole stall spins! Press the arrow keys against the lean to stay upright.', '#ffd166');
    if (K.cue) K.cue('LẢO ĐẢO!', 'WOAH!', '#ff4d6d', 1.6);
    return true;
  }
  if (st.round === 'lead') {
    // quá tay — chưa hô mà rít trước
    st.sick = K.clamp(st.sick + P.dSlip, 0, 1);
    K.toast('Ông chưa hô mà đã rít! Sặc khói, say thêm.', 'Overdid it — choked on an early puff. More dizzy.', '#ff4d6d');
    if (st.sick >= 1) { K.fail(); return true; }
  }
  return true;
}
function hudLao(st, def, en) {
  const P = def.params;
  if (st.round === 'can') {
    // thanh biến mất thành thanh thăng bằng — trôi theo ←/→
    return {
      prog: en
        ? 'Pipe 1/' + P.pipes + ' done — BALANCE: hold the arrows against the lean (' + Math.round((1 - Math.abs(st.bal)) * 100) + '%), ' + Math.max(0, Math.ceil(st.balT)) + 's'
        : 'Điếu 1/' + P.pipes + ' xong. NGỒI VỮNG, bấm ← → (' + Math.round((1 - Math.abs(st.bal)) * 100) + '%), còn ' + Math.max(0, Math.ceil(st.balT)) + 's',
      bar: Math.max(0, 1 - Math.abs(st.bal)),
    };
  }
  return {
    prog: en
      ? 'Pipes: ' + st.pipes + '/' + P.pipes + ' — dizzy ' + Math.round(st.sick * 100) + '% (SPACE when "PUFF!" shows)'
      : 'Điếu: ' + st.pipes + '/' + P.pipes + ' — say: ' + Math.round(st.sick * 100) + '% (SPACE lúc hiện "RÍT!")',
    bar: 1 - st.sick,
  };
}
function endLao(st, def, K) { clearMine(st); st.op = null; st.table = null; }

// ==================================================================
// 25. VỀ NHÀ AN TOÀN — hết ca dzô, say không biết đường nữa. Nói chuyện
// với Béo rồi chọn cách về: (1) gọi xe ôm — trả phí, nhàn nhất;
// (2) dắt bộ — tỉnh rượu dần, phải đi hết các cột mốc; (3) tự lái — nhanh
// nhất nhưng có chốt thổi nồng độ giữa đường: bị bắt là mất tiền, ghi sổ
// 'drunk' cho anh Phong, mà vẫn phải về tới nhà mới xong nhiệm vụ.
// ==================================================================
function initHome(st, def, spot, K) {
  st.mine = []; st.phase = 'ask'; st.asking = false; st.waitT = 0;
  st.pick = null; st.optsNow = null; st.route = null;
  st.startPt = K.kerb(spot);   // điểm đứng đầu nhiệm vụ: vỉa hè, không giữa đường
  st.routeT = 0; st.hintT = 0; st.wp = 0; st.caught = false; st.rideStep = 0;
  st.wps = []; st.cp = null;
  st.driver = null; st.ride = null; st.police = null; st.officer = null;
  // Nhà Minh — offset từ tâm Phố Cổ, dryPoint + snapPoint để khỏi đứng giữa hồ
  const h = SPOTS.nhaminh(K.ctx.city, K.LAYOUT);
  const hd = K.dryPoint(h.x, h.z);
  st.homePt = K.snapPoint(hd.x, hd.z);
  K.setBeacon([{ x: st.startPt.x, z: st.startPt.z, color: K.KIT.uiGold, h: 18 }]);
}
function askHome(st, def, K) {
  st.asking = true;
  st.optsNow = shuffleArr(def.params.choices, Math.random);
  K.talk([
    { sp: 'Béo', vi: 'Mày đang nói chuyện với cái cột điện đấy, tao ở bên này. Về kiểu gì đây?' },
  ], { choices: st.optsNow, onPick: (c) => homePicked(st, def, K, c) });
}
function homePicked(st, def, K, c) {
  if (!st.asking) return;
  st.asking = false;
  st.pick = c;
  st.route = (c && c.route) || 'walk';
  st.phase = st.route;
  st.routeT = 0; st.hintT = 0; st.wp = 0; st.caught = false; st.rideStep = 0;
  const s = st.startPt, hp = st.homePt;
  if (st.route === 'om') {
    // anh tài xe ôm + xe đỗ ngay đầu ngõ, chờ Minh ra tới
    const dp = K.dryPoint(s.x + 4, s.z + 3);
    st.driver = K.makeNpc(K.KIT.shirt[5], false, 'Anh shipper');
    K.addProp(st.driver, dp.x, dp.z);
    st.ride = K.makeParkedScooter(K.KIT.scooter[3]);
    K.addProp(st.ride, dp.x + 1.4, dp.z + 0.9);
    st.mine.push(st.driver, st.ride);
    K.toast('Gọi được xe ôm rồi, anh ấy đang đợi ngay đầu ngõ.', 'Xe om called — the driver waits at the alley corner.', '#ffd166');
    K.setBeacon([{ x: dp.x, z: dp.z, color: K.KIT.uiGold, h: 16 }]);
  } else if (st.route === 'walk') {
    // 3 cột mốc trên đường về (30/55/80%) — bộ hết mới tới cửa nhà
    st.wps = [0.3, 0.55, 0.8].map((f) => {
      const d = K.dryPoint(s.x + (hp.x - s.x) * f, s.z + (hp.z - s.z) * f);
      return K.snapPoint(d.x, d.z);
    });
    K.toast('Dắt xe đi bộ về: đi qua hết các lá cờ xanh là tới nhà.', 'Walk home — pass every green flag and get to your door.', '#8aff6a');
    K.setBeacon([{ x: st.wps[0].x, z: st.wps[0].z, color: K.KIT.uiGreen, h: 16 }]);
  } else {
    // chốt thổi nồng độ giữa đường: xe CSGT + cảnh sát đứng chờ tại beacon đỏ
    const c0 = K.dryPoint(s.x + (hp.x - s.x) * 0.5, s.z + (hp.z - s.z) * 0.5);
    const cp = K.snapPoint(c0.x, c0.z);
    st.cp = cp;
    st.police = K.makePoliceCar();
    K.addProp(st.police, cp.x, cp.z);
    st.officer = K.makeNpc(K.KIT.copCloth);
    K.addProp(st.officer, cp.x + 2.4, cp.z + 1.6);
    st.mine.push(st.police, st.officer);
    K.toast('Tự lái về nhà Minh — chỗ lá cờ đỏ là chốt công an thổi nồng độ cồn đấy.', 'Drive home — a red flag marks the breathalyser checkpoint mid-way.', '#ff4d6d');
    K.setBeacon([
      { x: cp.x, z: cp.z, color: K.KIT.uiRed, h: 16 },
      { x: hp.x, z: hp.z, color: K.KIT.uiGreen, h: 20 },
    ]);
  }
}
function tickHome(h, st, def, K) {
  const P = def.params;
  if (K.ctx.state && K.ctx.state.paused) return; // đang hội thoại
  if (K.dead()) return;
  if (st.phase === 'ask') {
    st.waitT += h;
    if (!st.asking && st.waitT >= P.askDelay) askHome(st, def, K);
    return;
  }
  if (st.phase === 'om') {
    st.routeT += h;
    if (st.routeT >= P.timeCall) { K.fail(); return; } // anh tài không chờ vô hạn
    if (st.driver && K.dist(st.driver.position.x, st.driver.position.z) <= P.omR) {
      st.phase = 'board';
      K.talk([
        { sp: '', vi: 'Minh ra tới chỗ anh xe ôm. Anh ta nhìn Minh một cái, rồi nhìn cái xe của Minh:' },
        { sp: 'Anh xe ôm', vi: 'Ngồi sau ôm chắc vào nhé. Buồn nôn thì vỗ vai trước, đừng vỗ sau.' },
      ], { after: () => {
        st.phase = 'ride'; st.routeT = 0; st.rideStep = 0;
        K.toast('Lên xe, nhắm mắt lại, gió mát rượi.', 'Hop on the xe om — hold on tight.', '#ffd166');
        K.setBeacon([{ x: st.homePt.x, z: st.homePt.z, color: K.KIT.uiGreen, h: 20 }]);
      } });
    }
    return;
  }
  if (st.phase === 'board') return; // đang nói chuyện với anh tài
  if (st.phase === 'ride') {
    st.routeT += h;
    if (st.rideStep === 0 && st.routeT >= 3) {
      st.rideStep = 1;
      K.toast('Xe ôm len qua những con phố, đèn neon lướt qua hết chỗ này đến chỗ khác...', 'The xe om weaves through streets of neon...', '#ffd166');
    } else if (st.rideStep === 1 && st.routeT >= 6) {
      st.rideStep = 2;
      K.toast('Gió đêm thổi vào mặt, tỉnh được một nửa. Nửa kia vẫn ở quán bia.', 'Night wind — half sober. Thanks, driver.', '#ffd166');
    }
    if (st.routeT >= P.rideT) {
      st.phase = 'home';
      // về tới cửa: player.teleport lo cả trường hợp đang cưỡi xe (resetMotion)
      const pl = K.ctx.player;
      if (pl && typeof pl.teleport === 'function') pl.teleport(st.homePt.x, st.homePt.z, 0);
      K.talk([
        { sp: '', vi: 'Xe ôm dừng trước cửa nhà Minh. Anh tài quay sang:' },
        { sp: 'Anh xe ôm', vi: 'Tới rồi. Cho anh xin ' + dong(P.omFee) + '. Nãy em ngủ gật, chảy dãi ra hết áo anh đấy.' },
      ], { after: () => {
        K.addMoney(-P.omFee);
        K.toast('Trả tiền xe ôm: ' + dong(P.omFee) + '. Về đến nhà rồi.', 'Xe om fare paid — home safe.', '#8aff6a');
        K.succeed(null, {
          success: [
            { sp: '', vi: 'Minh về tới nhà bằng xe ôm. Mất ' + dong(P.omFee) + ', nhưng người vẫn còn nguyên.' },
            { sp: 'Anh xe ôm', vi: 'Lần sau uống say cứ gọi anh. Đồng nghiệp với nhau, anh chỉ lấy đủ tiền thôi.' },
          ],
          joke: 'Về nhà bằng xe ôm: ' + dong(P.omFee) + ' một chuyến. Rẻ hơn nhiều so với một đêm ngồi với anh Phong.',
          captions: [CAPS25[0]],
        });
      } });
    }
    return;
  }
  if (st.phase === 'walk') {
    if (K.onScooter()) {
      // dắt bộ mà còn ngồi trên xe thì chưa gọi là dắt bộ
      st.hintT += h;
      if (st.hintT >= 4) {
        st.hintT = 0;
        K.toast('Đã chọn đi bộ thì phải xuống xe chứ!', 'Walking means walking — dismount first.', '#ff4d6d');
      }
      return; // đồng bộ: ngồi trên xe thì chưa tính là đi bộ
    }
    st.hintT = 0;
    st.routeT += h;
    if (st.routeT >= P.timeWalk) { K.fail(); return; } // lạc mãi trong phố quen
    // hết cột mốc + về tới cửa => Mẹ mở cửa, câu hài "Đi tập thể dục à con?"
    if (st.wp >= st.wps.length && K.dist(st.homePt.x, st.homePt.z) <= P.homeR) {
      st.phase = 'home';
      K.setBeacon([]);
      K.talk([
        { sp: '', vi: '4 giờ sáng. Minh dắt bộ về tới cửa, mồ hôi ướt hết lưng áo. Mẹ mở cửa, nhìn từ đầu đến chân:' },
        { sp: 'Mẹ', vi: 'Đi tập thể dục à con?' },
        { sp: 'Minh', vi: 'Vâng... con vừa chạy... chạy bộ về ạ.' },
        { sp: 'Mẹ', vi: 'Tập thể dục gì mà toàn mùi bia. Vào nhà ngủ đi.' },
      ], { after: () => {
        K.succeed(null, {
          success: [
            { sp: '', vi: 'Minh vào nhà, lăn ra ngủ, quên cả cởi giày.' },
            { sp: 'Mẹ', vi: 'Lần sau tập môn ấy nhớ gọi về cho mẹ một tiếng.' },
          ],
          joke: 'Uống bia hai tiếng, đi bộ 6 cây số. Tính ra vẫn là tập thể dục.',
          captions: [CAPS25[1]],
        });
      } });
      return;
    }
    if (st.wp < st.wps.length) {
      const wp0 = st.wps[st.wp];
      if (K.dist(wp0.x, wp0.z) <= P.wpR) {
        st.wp++;
        if (st.wp < st.wps.length) {
          K.toast('Cột mốc ' + st.wp + '/' + st.wps.length + ' — còn ' + (st.wps.length - st.wp) + ', đi tiếp cho tỉnh.', 'Marker ' + st.wp + '/' + st.wps.length + ' — keep walking it off.', '#8aff6a');
        } else {
          K.toast('Qua hết cột mốc rồi, nhà ngay trước mặt kìa!', 'Last marker — home is right ahead.', '#8aff6a');
        }
        const nt = st.wp < st.wps.length ? st.wps[st.wp] : st.homePt;
        K.setBeacon([{ x: nt.x, z: nt.z, color: K.KIT.uiGreen, h: st.wp < st.wps.length ? 16 : 20 }]);
      }
    }
    return;
  }
  if (st.phase === 'drive') {
    if (!K.onScooter()) {
      st.hintT += h;
      if (st.hintT >= 4) {
        st.hintT = 0;
        K.toast('Muốn tự lái thì phải lên xe đã.', 'You picked driving but you are on foot — get the scooter.', '#ff4d6d');
      }
      return; // bỏ xe thì đồng hồ tạm dừng — tha cho người say
    }
    st.hintT = 0;
    st.routeT += h;
    if (st.routeT >= P.timeDrive) { K.fail(); return; } // say tới mức lạc luôn
    // tới chốt: thổi nồng độ, phạt, ghi sổ 'drunk' — nhưng vẫn cho về tiếp
    if (!st.caught && st.cp && K.dist(st.cp.x, st.cp.z) <= P.cpR) {
      st.caught = true;
      const ps = K.ctx.player && K.ctx.player.state;
      // fine can never exceed what the wallet holds (addMoneyGuard floors at 0) —
      // say and charge the SAME number (an empty wallet used to be told "mất 100k")
      const money = (ps && typeof ps.money === 'number') ? Math.max(0, ps.money) : P.fine;
      const fine = Math.min(P.fine, money);
      st.fine = fine;
      K.addMoney(-fine);
      K.hoso('Uống bia rồi mà vẫn tự lái xe về nhà', 'Drove myself home after drinking', 'drunk');
      K.setBeacon([{ x: st.homePt.x, z: st.homePt.z, color: K.KIT.uiGreen, h: 20 }]);
      K.talk([
        { sp: '', vi: 'Chốt thổi nồng độ. Anh công an vẫy Minh lại, chìa cái máy ra:' },
        { sp: 'Anh CSGT', vi: 'Uống bia rồi mà vẫn tự lái? Thổi vào đây...' },
        { sp: '', vi: 'Minh thổi. Cái máy kêu tít tít như còi báo cháy. Anh công an im lặng ba giây:' },
        { sp: 'Anh CSGT', vi: 'Mời em lên phường uống chén trà cho tỉnh nhé.' },
      ], { after: () => {
        K.toast(fine > 0
          ? 'Bị phạt nồng độ cồn: mất ' + dong(fine) + ', anh Phong ghi sổ. Phạt xong vẫn phải tự về nhà.'
          : 'Bị phạt nồng độ cồn: ví không còn đồng nào để đóng, anh Phong ghi sổ. Vẫn phải tự về nhà.',
          'Caught at the breathalyser: ' + (fine > 0 ? 'fine ' + dong(fine) : 'not a dong in the wallet to pay') + ' and a line in anh Phong\'s ledger — still heading home.',
          '#ff4d6d');
      } });
    }
    // về tới cửa nhà thì xong — trót lọt hay bị bắt cũng phải về tới nhà
    if (K.dist(st.homePt.x, st.homePt.z) <= P.homeR) {
      st.phase = 'home';
      K.setBeacon([]);
      K.succeed(null, {
        success: st.caught ? [
          { sp: '', vi: st.fine > 0 ? 'Nộp phạt xong, xe còn, người còn, chỉ có ví là nhẹ đi ' + dong(st.fine) + '.' : 'Nộp phạt xong, xe còn, người còn — chỉ cái sổ của anh Phong là dày thêm.' },
          { sp: '', vi: '(Anh Phong ghi sổ: "Uống bia rồi mà vẫn tự lái." — và mời một chén trà phường.)' },
        ] : [
          { sp: '', vi: 'Về tới nhà, không gặp chốt nào. Nhưng tim thì đập thình thịch từ nãy tới giờ.' },
          { sp: '', vi: 'Minh dựng xe trước cửa nhà, tự nhủ: lần sau không bao giờ tự lái nữa.' },
        ],
        joke: st.caught
          ? 'Đã uống mà còn tự lái: tiền phạt đủ uống bia cả tháng.'
          : 'Lần này may thôi. Lần sau gọi xe ôm, đồng nghiệp cả mà.',
        // code165: caption "uống trà ở phường" chỉ đúng nhánh bị bắt (anh Phong mời trà);
        // thắng sạch không gặp chốt nào => caption về nhà an toàn.
        captions: st.caught ? [CAPS25[2]] : [CAP('Tự lái một mạch về nhà, không gặp chốt nào. Xe nguyên, người nguyên, tim thì vẫn còn run. 🛵', '@me_Minh', 'lần này may, lần sau không tự nhận tài xế nữa')],
      });
    }
    return;
  }
  if (st.phase === 'home') return; // đã succeed — chờ khung dọn dẹp
}
function hudHome(st, def, en) {
  const P = def.params;
  if (st.phase === 'om') {
    const left = Math.ceil(Math.max(0, P.timeCall - st.routeT));
    return {
      prog: en
        ? 'Call the xe om — find the driver (gold flag, ' + left + 's left)'
        : 'Ra chỗ anh xe ôm (lá cờ vàng, còn ' + left + 's)',
      bar: Math.max(0, 1 - st.routeT / P.timeCall),
    };
  }
  if (st.phase === 'board') return { prog: en ? 'Talk to the driver...' : 'Đang nói chuyện với anh xe ôm...', bar: 1 };
  if (st.phase === 'ride') {
    return {
      prog: en ? 'Riding home on the xe om...' : 'Đang ngồi xe ôm về, gió mát rượi...',
      bar: Math.max(0, 1 - st.routeT / P.rideT),
    };
  }
  if (st.phase === 'walk') {
    const left = Math.ceil(Math.max(0, P.timeWalk - st.routeT));
    return {
      prog: en
        ? 'Walk home: marker ' + Math.min(st.wp, st.wps.length) + '/' + st.wps.length + ' (' + left + 's left)'
        : 'Dắt bộ về: cột mốc ' + Math.min(st.wp, st.wps.length) + '/' + st.wps.length + ' (còn ' + left + 's)',
      bar: Math.max(0, 1 - st.routeT / P.timeWalk),
    };
  }
  if (st.phase === 'drive') {
    const left = Math.ceil(Math.max(0, P.timeDrive - st.routeT));
    return {
      prog: en
        ? (st.caught ? 'Fine paid — drive home (green flag)' : 'Drive home — mind the breathalyser checkpoint (' + left + 's left)')
        : (st.caught ? 'Nộp phạt rồi, về nhà thôi (lá cờ xanh)' : 'Tự lái về — để ý chốt thổi nồng độ (còn ' + left + 's)'),
      bar: Math.max(0, 1 - st.routeT / P.timeDrive),
    };
  }
  if (st.phase === 'home') return { prog: en ? 'Home.' : 'Về tới nhà.', bar: 1 };
  return {
    prog: en ? 'Too drunk to route — pick how to get home (Q to talk)' : 'Say quá rồi, chọn cách về nhà (Q để nói chuyện)',
    bar: st.pick ? 1 : 0.4,
  };
}
function keyHome(e, st, def, K) {
  if (!e || e.repeat) return false;
  // fallback số: nếu hộp thoại chọn đường bị đóng mất mà vẫn chờ chọn
  if (st.phase === 'ask' && st.asking && Array.isArray(st.optsNow)) {
    const d = e.code === 'Digit1' ? 0 : e.code === 'Digit2' ? 1 : e.code === 'Digit3' ? 2 : -1;
    if (d >= 0 && d < st.optsNow.length) {
      // mirror the engine's choiceOff lock: a ride that needs money stays locked
      // even when the choice dialog is gone and digits are pressed
      const c = st.optsNow[d];
      if (c && typeof c.offNeed === 'number' && K.purse() < c.offNeed) {
        K.toast(c.why || 'Lựa chọn này chưa làm được.', 'Not available yet.', '#ffb35c');
        return true;
      }
      homePicked(st, def, K, c); return true;
    }
  }
  return false;
}
function endHome(st, def, K) {
  clearMine(st);
  st.driver = null; st.ride = null; st.police = null; st.officer = null;
  st.wps = []; st.cp = null;
}

// ------------------------------------------------------------------ TYPES
export const TYPES = {
  ch5_dzo: { init: initDzo, tick: tickDzo, hud: hudDzo, key: keyDzo, end: endDzo },
  ch5_bet: { init: initBet, tick: tickBet, hud: hudBet, key: keyBet, end: endBet },
  ch5_de: { init: initDe, tick: tickDe, hud: hudDe, key: keyDe, end: endDe },
  ch5_lao: { init: initLao, tick: tickLao, hud: hudLao, key: keyLao, end: endLao },
  ch5_home: { init: initHome, tick: tickHome, hud: hudHome, key: keyHome, end: endHome },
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
        { sp: 'Béo', vi: 'Mãi keo anh em ơi, dzô! Hôm nay tao bao... cốc đầu tiên! Còn lại tính sau!' },
        { sp: 'Béo', vi: 'Nghe tao hô "DZÔ!" thì mới uống nhé. Uống linh tinh là gục đấy.' },
        { sp: 'Minh', vi: 'Uống thì tao không sợ, tao chỉ sợ hai chữ "tính sau".' },
      ],
      objective: {
        vi: 'Ngồi bàn bia hơi Tạ Hiện, dzô đủ 5 cốc mà chưa gục là thắng. Thấy chữ "DZÔ!" hiện lên thì bấm SPACE. Bấm sớm hay bỏ lỡ đều say thêm, say quá là gục. Xong là Minh trả tiền cả bàn.',
        en: 'Sit at the Ta Hien beer table and down 5 pints without passing out. Hit SPACE when "CHUG!" shows — early taps or skipped glasses grow the drink meter.',
      },
      params: { cups: 5, lead: 1.0, win: 0.55, dDrink: 0.16, dNoTap: 0.1, dSlip: 0.14 },
      success: [
        { sp: '', vi: 'Hết cốc thứ 5, hóa đơn được đặt xuống bàn. Cả bàn im bặt, quay sang nhìn Minh.' },
        { sp: 'Béo', vi: 'Mày mời mà?' },
      ],
      fail: [
        { sp: '', vi: 'Minh gục xuống bàn. Cả bàn dzô tiếp tới cốc thứ 9.' },
        { sp: 'Béo', vi: 'Đã bảo nghe tao hô rồi hẵng uống! Hóa đơn cứ để đấy, nó tỉnh rồi uống lại, trả một thể.' },
      ],
      joke: 'Béo mời, Minh trả. Đúng nhịp như mọi lần.',
      captions: [
        CAP('Hôm nay khao anh em. Mai ăn mì tôm.', '@beo_tahien', 'hôm nay Minh khao, mai Minh khóc 🍺'),
        CAP('Mãi keo 🍻 (keo dính ví)', '@coi_hangbo', 'mai lại keo tiếp'),
        CAP('Tôi không say. Tôi chỉ đang nhìn thế giới hơi nghiêng.', '@me_Minh', 'về nhà ngay'),
      ],
    },
    {
      id: 'ch5m22', num: 22, title: 'Cược trận cầu', type: 'ch5_bet', reward: 45000, need: 50000, needBike: true,
      needLine: { sp: 'Hội fan', vi: 'Ví có {M} mà đòi cược? Một kèo {N}, tiền tươi. Hội này nghèo nên không cho nợ!' },
      giver: {
        name: 'Hội fan bóng đá (góc Phố Cổ)', short: 'Hội fan',
        where: { vi: 'Góc Phố Cổ — chỗ hội fan tập trung xem kèo', en: 'Old Quarter corner — where the fans gather for odds' },
        spot: 'phoco',
        objVi: 'Tìm hội fan — góc Phố Cổ (Q để nói chuyện)',
        objEn: 'Find the fans — Old Quarter corner (Q to talk)',
      },
      intro: [
        { sp: 'Hội fan', vi: 'Minh! Tối nay Rê An nhà mình đá với Bác Xa. Đặt Rê An thắng, một ăn chín! Vào với anh em!' },
        { sp: 'Minh', vi: 'Một ăn chín, tức là cả phố nghĩ Rê An thua chắc rồi còn gì?' },
        { sp: 'Hội fan', vi: 'Vẫn còn 5% cơ mà! Luật của hội: Rê An thua thì phải mặc áo Bác Xa đi một vòng phố.' },
      ],
      objective: {
        vi: 'Hội fan Rê An đặt đội mình thắng Bác Xa, cửa thắng chỉ 5%. Rê An thua là mất tiền, phải mặc áo Bác Xa đi qua đủ 4 cột mốc đỏ trước khi hết giờ.',
        en: 'Pick a bet with the fans at the Old Quarter corner — only a 5% chance to win. Lose and you pay up, wear the rival shirt and hit all 4 red markers before time runs out.',
      },
      params: {
        stake: 50000, odds: 9, loseP: 0.95, askDelay: 0.8, matchT: 10,
        lapT: 150, ringR: 90, cpR: 15, cps: 4,
        // every bet is on Rê An, the side this whole table supports: that is why it keeps losing
        bets: [
          { vi: 'Bác Xa – Rê An: 0–5, Rê An thắng đậm', fin: 'Bác Xa – Rê An: 0–5', on: ['Phút 20: Bác Xa – Rê An: 0–2! Cả hội đứng hết lên ghế!', 'Phút 70: Bác Xa – Rê An: 0–4! Có người bật khóc!'] },
          { vi: 'Bác Xa – Rê An: 2–3, Rê An thắng ngược', fin: 'Bác Xa – Rê An: 2–3', on: ['Phút 30: Bác Xa – Rê An: 2–0. Đúng một nửa kèo rồi!', 'Phút 80: Bác Xa – Rê An: 2–2! Cái bàn nhựa gãy một chân!'] },
          { vi: 'Bác Xa – Rê An: 0–1, thủ môn Rê An ghi bàn phút 90+9', fin: 'Bác Xa – Rê An: 0–1', on: ['Phút 60: Bác Xa – Rê An: vẫn 0–0. Thủ môn đứng khởi động.', 'Phút 90+8: phạt góc, thủ môn chạy lên!'] },
        ],
      },
      success: [
        { sp: '', vi: 'Minh đi xong một vòng Phố Cổ trong chiếc áo của đội vừa thắng đội mình.' },
        { sp: 'Hội fan', vi: 'Chơi đẹp đấy! Mai mặc tiếp nhé, có nhiều kèo lắm!' },
      ],
      fail: [
        { sp: '', vi: 'Hết giờ! Minh ngượng quá, trốn sau cột điện không chịu đi tiếp.' },
        { sp: 'Hội fan', vi: 'Chưa đi hết vòng thì chưa được cởi áo đâu nhé!' },
      ],
      joke: 'Cửa thắng tiền: 5%. Cửa thắng một cái áo: 95%.',
      captions: [
        CAP('Cá độ là xấu. Tôi biết vì tôi vừa thua 💸', '@cauberungdong', 'mặc đẹp đấy, mặc luôn đi'),
        CAP('Hôm nay mặc áo mới. Không phải tôi chọn.', '@bin_metxi', 'chào mừng về đội 🐐'),
        CAP('5% thắng. Tôi tin vào 5%. 5% không tin tôi.', '@baTu_nuocche', 'bà bảo rồi'),
      ],
    },
    {
      id: 'ch5m23', num: 23, title: 'Giấc mơ số đề', type: 'ch5_de', reward: 25000, need: 20000,
      needLine: { sp: 'Ông bán sổ giải mơ', vi: 'Một con {N}, ví cháu có {M}. Thế thì mơ miễn phí ở nhà cháu ạ.' },
      giver: {
        name: 'Ông bán sổ giải mơ (gần Phố Cổ)', short: 'Ông sổ giải mơ',
        where: { vi: 'Sạp sổ giải mơ nhỏ ở gần Phố Cổ', en: 'Small dream-book stall near the Old Quarter' },
        spot: 'sode',
        objVi: 'Tìm ông bán sổ giải mơ — sạp sổ giải mơ gần Phố Cổ (Q để nói chuyện) · Nhận ghi đến 18:15, 18:30 ra số',
        objEn: 'Find the dream-book seller — stall near the Old Quarter (Q to talk) · Slips until 18:15, draw at 18:30',
      },
      intro: [
        { sp: 'Ông bán sổ giải mơ', vi: 'Sổ giải mơ đây! Mơ thấy con gì, tra ra số đề con đó, chuẩn không cần chỉnh!' },
        { sp: 'Minh', vi: 'Cháu... cháu chỉ xem thử thôi đấy.' },
        { sp: 'Ông bán sổ giải mơ', vi: 'Ai lúc đầu cũng bảo xem thử. Ngồi xuống đây, ghế êm lắm.' },
      ],
      objective: {
        vi: 'Ngủ một giấc ở sạp sổ giải mơ, mơ thấy gì thì chọn số đó mà đánh. Trượt là mất tiền.',
        en: 'Doze off at the dream-book stall and play the golden-cat number — the draw never matches. After losing, Ba Tu is still waiting to remind you: "I told you so."', // code165: không có bước "trả nốt nợ" — tiền chỉ mất một lần lúc ghi số
      },
      params: {
        bet: 20000, dreamT: 0.8, drawT: 3.0, debtT: 1.2, result: '37',
        drawHour: 18.5, drawWait: 5,
        choices: [
          { vi: 'Đánh 73 — số trong sổ giải mơ', num: '73' },
          { vi: 'Đánh 21 — số Béo vừa mách', num: '21' },
          { vi: 'Đánh 08 — số tự nghĩ ra, khỏi cần sổ', num: '08' },
        ],
      },
      success: [
        { sp: '', vi: 'Minh rời sạp đề. Bà Tư đi bên cạnh, một mắt nhìn đường, một mắt canh cái ví của Minh.' },
        { sp: 'Bà Tư', vi: 'Bà bán trà đá 30 năm, chưa thấy ai giàu nhờ sổ giải mơ, trừ thằng bán sổ.' },
        { sp: 'Minh', vi: 'Nhưng mà con mơ thấy mèo thật mà bà...' },
        { sp: 'Bà Tư', vi: 'Mèo nó còn chẳng biết đếm. Về nhà!' },
      ],
      fail: [
        { sp: '', vi: 'Đề về 37. Chơi đề thì chỉ có tiền là đi đúng hẹn.' },
      ],
      joke: 'Mơ thấy mèo, sổ bảo 73, đề về 37. Hóa ra con mèo nằm ngược.',
      captions: [
        CAP('Đánh đề là sai. Tôi còn sai cả thứ tự.', '@baTu_nuocche', 'đề không về thì mày về nhà đi'),
        CAP('Mơ thấy mèo, sáng ra mất tiền. Tôi nghi con mèo.', '@co_doxuan', 'mèo nhà cô à?'),
        CAP('Con số may mắn của tôi là con số tôi không đánh.', '@beo_tahien', 'mai cho tao số'),
      ],
    },
    {
      id: 'ch5m24', num: 24, title: 'Thuốc lào đầu ngõ', type: 'ch5_lao', reward: 35000, need: 10000, fee: 10000,
      needLine: { sp: 'Ông cụ', vi: 'Ví cháu có {M} thôi à? Ông lấy {N}, trả trước. Rít xong ai cũng bảo ông là trả rồi!' },
      giver: {
        name: 'Ông cụ quán nước (Hàng Bồ)', short: 'Ông cụ',
        where: { vi: 'Quán nước trà đá đầu ngõ Hàng Bồ', en: 'Ice tea stand, Hang Bo alley corner' },
        spot: 'hangbo',
        objVi: 'Tìm ông cụ — quán nước trà đá Hàng Bồ (Q để nói chuyện)',
        objEn: 'Find the old man — Hang Bo tea stand (Q to talk)',
      },
      intro: [
        { sp: 'Ông cụ', vi: 'Chạy ca đêm mà ngáp thế kia à? Lại đây ông cho rít điếu thuốc lào, tỉnh như sáo!' },
        { sp: 'Minh', vi: 'Hôm qua cháu thấy có bác rít xong nằm ghế đá tới sáng mà ông.' },
        { sp: 'Ông cụ', vi: 'Bác ấy rít sai nhịp. Đưa ông 10 nghìn đã, rồi chờ ông hô "RÍT!" thì hẵng rít.' },
      ],
      objective: {
        vi: 'Rít 2 điếu thuốc lào ở quán nước Hàng Bồ. Thấy chữ "RÍT!" thì bấm SPACE. Say quá thì bấm ← → ngược hướng nghiêng để ngồi vững. Say đầy là lăn ra ngủ.',
        en: 'Puff the water pipe at the Hang Bo tea stand: just two puffs. Hit SPACE on "PUFF!" for the first. After it the room spins — hold the arrow keys against the lean until it stops, then puff again. Get too dizzy and you sleep it off.',
      },
      params: { pipes: 2, lead: 1.1, win: 0.22, dPuff: 0.12, dNoTap: 0.1, dSlip: 0.22, balT: 5, balPush: 0.45, balKey: 0.95, dTip: 0.3 },
      success: [
        { sp: '', vi: 'Đủ hai điếu. Mắt Minh mở to, đếm được cả số hạt dưa trên bàn.' },
        { sp: 'Ông cụ', vi: 'Thấy chưa! Mà cháu đừng nghiện như ông, tốn tiền lắm.' },
      ],
      fail: [
        { sp: '', vi: 'Minh lăn ra ngủ. Tỉnh dậy thấy mình nằm trên ghế đá, trời đã sáng, bên cạnh là cái bác hôm qua.' },
        { sp: 'Minh', vi: 'Bác nằm đây lâu chưa ạ?' },
      ],
      joke: 'Vào thì ngồi ghế nhựa, ra thì nằm ghế đá.',
      // KICH_BAN_50 ghi chú "(ảnh mờ, nghiêng 45 độ)" của caption 1 là chỉ dẫn
      // ảnh, KHÔNG phải phần text caption.
      captions: [
        CAP('Chill 😵‍💫', '@ongCuu_ngo5', 'thanh niên gì yếu thế, ông rít 10 điếu'),
        CAP('Một hơi thuốc lào, thấy cả Hà Nội quay.', '@tung_bocdau', 'quay thế mới gọi là drift'),
        CAP('Bác nằm đây lâu chưa ạ?', '@baTu_nuocche', 'dậy trả tiền điếu cày'),
      ],
    },
    {
      // code46 VIEC#7: bỏ need 30.000₫ — dắt bộ luôn được; chỉ lựa "gọi xe ôm" cần tiền
      id: 'ch5m25', num: 25, title: 'Về nhà an toàn', type: 'ch5_home', reward: 50000,
      giver: {
        name: 'Béo (bia hơi Tạ Hiện)', short: 'Béo',
        where: { vi: 'Bia hơi Tạ Hiện, sau chầu bia', en: 'Ta Hien beer street, after the chugging session' },
        spot: 'tahien',
        objVi: 'Tìm Béo — bia hơi Tạ Hiện (Q để nói chuyện)',
        objEn: 'Find Beo — Ta Hien beer street (Q to talk)',
      },
      intro: [
        { sp: 'Béo', vi: 'Minh ơi, mới uống với tao thêm ba cốc mà mày đã bắt tay cái cột điện rồi à? Say thế này về kiểu gì?' },
        { sp: 'Minh', vi: 'Tao lái được mà. Mày bảo hai cái xe kia đứng yên cho tao chọn đã.' },
        { sp: 'Béo', vi: 'Có một cái xe thôi! Thôi chọn cách về đi, tao còn về ngủ.' },
      ],
      objective: {
        vi: 'Say quá rồi. Nói chuyện với Béo rồi chọn cách về nhà: gọi xe ôm, dắt bộ hay tự lái. Về tới nhà là xong.',
        en: 'The shift is over and you are too drunk to route: talk to Beo and choose how to get home. Reaching home ends the mission — every ride home has its price.',
      },
      params: {
        askDelay: 0.8, timeCall: 240, timeWalk: 360, timeDrive: 240,
        rideT: 9, omR: 7, wpR: 12, cpR: 22, homeR: 14,
        omFee: 30000, fine: 100000,
        choices: [
          // code46: chỉ lựa xe ôm cần 30k; dắt bộ / tự lái luôn mở
          { vi: 'Gọi xe ôm: tốn tiền, nhưng ngủ gật vẫn về tới nhà', route: 'om', offNeed: 30000, why: 'không đủ tiền xe ôm' },
          { vi: 'Dắt xe đi bộ: không tốn đồng nào, chỉ tốn chân', route: 'walk' },
          { vi: 'Tự lái: đang say, và công an đang thổi nồng độ cồn', route: 'drive' },
        ],
      },
      // fallback — mỗi kiểu về đều succeed bằng success/joke/captions riêng (xem tickHome)
      success: [
        { sp: '', vi: 'Về tới nhà rồi! Cắm chìa khóa năm lần mới trúng ổ.' },
      ],
      fail: [
        { sp: '', vi: 'Quá nửa đêm, Minh vẫn chưa về tới nhà. Hình như đang gõ nhầm cửa nhà ai đó.' },
        { sp: 'Béo', vi: 'Quá nửa đêm rồi mà chưa thấy mặt mày. Để tao gọi taxi nhé?' }, // code165: intro không có ai khuyên chọn xe ôm, bỏ "đã bảo"
      ],
      joke: 'Đi xe ôm tốn tiền. Đi bộ tốn chân. Tự lái thì tốn cả tháng lương.',
      captions: [CAPS25[0], CAPS25[1], CAPS25[2]],
    },
  ],
};
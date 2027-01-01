// tro_keoco.js — minigame "Kéo co với công an phường" (nhiệm vụ ch1m4).
// 1 file, 1 dynamic import (muon_xe — model kho): lõi kéo co thuần (giữ được
// replays) + mount 3D + glue story. Dynamic import để bài thử lõi chạy trong node.
//
// Luật — MỘT quy tắc bấm duy nhất, DẠY CHƠI NGAY TRONG TRÒ (chủ game không hiểu
// cách chơi với lời thoại cũ => làm lại theo VIEC):
//  - Kéo co 4 đấu 4 quanh CÁI XE MÁY của Minh buộc giữa dây (thay nơ đỏ).
//    Đội ta ở s>0 (màn hình TRÁI, vạch XANH "XE CỦA MINH"), công an ở s<0
//    (màn hình PHẢI, vạch VÀNG "VỀ PHƯỜNG"). Xe trượt theo dây, qua vạch nào
//    bên đó thắng hiệp (|x| >= WIN_X).
//  - Bấm ← → đổi qua đổi lại. Mỗi lần bấm KHÁC phím lần trước = một cú giật
//    (+PULL_W). Bấm TRÙNG phím cũ = phím kia nháy báo, KHÔNG phạt. Bắt đầu bằng
//    phím nào cũng được.
//  - Trước hiệp 1 có ĐOẠN THỬ (phase 'tut'): công an cầm dây chưa kéo, bấm đúng
//    6 lần => đếm 3,2,1,KÉO (phase 'count') => vào hiệp 1. Không bấm thì cứ chờ,
//    KHÔNG bao giờ thua. Đấu lại (replayGame) bỏ qua đoạn thử.
//  - Đối thủ kéo đều mỗi giây (opp). Hết 16s: bên x lớn hơn (xe nghiêng về bên
//    đó) thắng hiệp. Thỉnh thoảng hô "Hò dô!" kéo mạnh hơn SHOUT_F lần trong 1s.
//  - Thắng 2/3 hiệp. Thua trận => đấu lại từ đầu (glue), không fail nhiệm vụ.
// Cân bằng (bảng thật in bởi tools/keoco_core_test.mjs): 3 lần/s thắng hiệp 1;
// 3,5 lần/s thắng hiệp 2; 4 lần/s thắng hiệp 3; 6 lần/s thắng mọi hiệp trong
// 5–9s; 2 lần/s không thắng hiệp nào; 3 lần/s thua hiệp 2-3; đứng im thua.
//
// Giao ước CHUNG_TRO: không vay hình/sound addon khác; trống tự tạo bằng
// AudioContext (như tro_nemdep); người chơi dùng K.realPerson (story_cast).
// Toạ độ cục bộ: s = dọc dây (ta ở s>0 = màn hình trái, bạn ở s<0), lat = ngang
// (camera ở lat+; màn hình phải = −s nên đội ta đứng s>0 theo yêu cầu VIEC).
// Lõi không chạm DOM/THREE — chỉ số, chạy được cả trong node (smoke test).

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// thông số theo hiệp: đối thủ kéo đều, hiệp sau khỏe hơn một chút.
// x > 0 = lệch về phía ta. Mỗi cú giật hợp lệ +PULL_W; đối thủ kéo -opp mỗi giây.
const ROUND_P = {
  1: { limit: 16, opp: 0.13 },   // 3 lần/s đủ thắng (VIEC: hiệp 1 dễ)
  2: { limit: 16, opp: 0.155 },  // cần 3,5 lần/s
  3: { limit: 16, opp: 0.18 },   // cần 4 lần/s
};
const WIN_X = 1.0;        // lệch đủ xa => hết hiệp
const PULL_W = 0.05;      // mỗi cú giật hợp lệ (đơn vị x)
const SHOUT_F = 1.2;      // "Hò dô!": đối thủ kéo mạnh hơn 1s — chỉ kịch tính
const SHOUT_DUR = 1.0;

export function newGame(seed) {
  const G = {
    seed: seed | 0, replays: 0, rnd: null,
    round: 1, myW: 0, opW: 0,
    phase: 'tut',        // tut | count | pull | end | matchEnd
    t: 0, x: 0, combo: 0,
    tutN: 0, tutNeed: 6, countN: 3,   // đoạn thử: bấm đúng 6 lần => đếm 3,2,1,KÉO
    lastPress: -9, lastKey: null,
    shout: { on: false, t: 0, dur: 0, next: 0 },
    limit: ROUND_P[1].limit, opp: ROUND_P[1].opp,
    winBy: null,         // kết quả trận: 'us' | 'them'
    events: [],
    // trường di sản (test cũ đọc): không còn vai trò trong luật mới
    beatT: 0, beatN: 0, want: 'L', stun: 0, dn: false,
  };
  G.rnd = mulberry32(G.seed);
  return G;
}

function applyRound(G) {
  const p = ROUND_P[clamp(G.round, 1, 3)];
  G.limit = p.limit; G.opp = p.opp;
  G.phase = 'pull'; G.t = 0;
  G.x = 0; G.combo = 0; G.stun = 0; G.lastPress = -9; G.lastKey = null;
  G.dn = false; G.shout = { on: false, t: 0, dur: 0, next: 3 + G.rnd() * 2 };
  G.events.push({ k: 'round', r: G.round });
}

// MỘT quy tắc: bấm khác phím lần trước = một cú giật về phía ta.
// Bấm trùng phím = sự kiện 'wrong' (phím cần bấm nháy báo), không tính, không phạt.
// Trong đoạn thử 'tut': bấm đúng 6 lần liên tiếp => đếm ngược rồi vào hiệp 1.
export function press(G, key) {
  if (key !== 'L' && key !== 'R') return;
  if (G.phase === 'tut') {
    if (G.lastKey === key) { G.events.push({ k: 'wrong', key }); return; }
    G.lastKey = key; G.tutN++;
    G.events.push({ k: 'tut', n: G.tutN, key });
    if (G.tutN >= G.tutNeed) {
      G.phase = 'count'; G.t = 0; G.countN = 3; G.lastKey = null;
      G.events.push({ k: 'count', n: 3 });
    }
    return;
  }
  if (G.phase !== 'pull') return;
  if (G.lastKey === key) { G.events.push({ k: 'wrong', key }); return; }
  G.lastKey = key; G.lastPress = G.t; G.combo++;
  G.x = clamp(G.x + PULL_W, -1.6, 1.6);
  G.events.push({ k: 'pull', n: G.combo, key });
  checkRound(G);
}

export function release() { /* luật mới không có phím giữ */ }
export function hold() { /* luật mới không có phím giữ */ }

function shoutNow(G) {
  G.shout.on = true; G.shout.dur = SHOUT_DUR; G.shout.t = 0;
  G.events.push({ k: 'shout' });
}

function checkRound(G) {
  if (G.phase !== 'pull') return;
  if (Math.abs(G.x) >= WIN_X) endRound(G, G.x > 0 ? 'us' : 'them');
}

function endRound(G, by) {
  G.phase = 'end'; G.t = 0;
  G.shout.on = false;   // hiệp kết giữa lúc đang "Hò dô!" thì đừng để chữ còn dính
  if (by === 'us') G.myW++; else G.opW++;
  G.winBy = by;
  G.events.push({ k: 'roundEnd', by, myW: G.myW, opW: G.opW });
  if (G.myW >= 2 || G.opW >= 2 || G.round >= 3) {
    // thắng 2/3 hiệp; hòa điểm sau 3 hiệp => so số hiệp thắng
    const us = G.myW > G.opW;
    G.phase = 'matchEnd'; G.winBy = us ? 'us' : 'them';
    G.events.push({ k: 'matchEnd', us });
  }
}

export function replayGame(G) {
  G.replays++;
  G.round = 1; G.myW = 0; G.opW = 0; G.winBy = null;
  G.rnd = mulberry32(G.seed + G.replays * 7919);
  applyRound(G);
  return G;
}

// hook cho test: nhảy tới hiệp r và reset trạng thái hiệp đó (giữ myW/opW)
export function setRound(G, r) { G.round = clamp(r | 0, 1, 3); applyRound(G); }

// dt bất kỳ; ghi đè mảng events của bước này (glue tự đọc và xoá)
export function stepGame(G, dt) {
  G.events.length = 0;
  if (G.phase === 'count') { // đếm 3, 2, 1 rồi KÉO (3s); không bấm gì cũng không sao
    G.t += dt;
    if (G.t >= 1) {
      G.t -= 1;
      if (G.countN > 1) { G.countN--; G.events.push({ k: 'count', n: G.countN }); }
      else { G.events.push({ k: 'go' }); applyRound(G); }
    }
    return G.events;
  }
  if (G.phase === 'end') { // nghỉ giữa các hiệp ~1.6s rồi tự vào hiệp sau
    G.t += dt;
    if (G.t > 1.6) { G.round++; applyRound(G); }
    return G.events;
  }
  if (G.phase !== 'pull') return G.events; // 'tut': không đồng hồ, không thua — cứ chờ bấm
  G.t += dt;
  // đối thủ thỉnh thoảng hô "Hò dô!": kéo mạnh hơn một chút trong 1s (chỉ hình + tiếng)
  const sh = G.shout;
  if (sh.on) {
    sh.t += dt;
    if (sh.t >= sh.dur) sh.on = false;
  } else if (G.t >= sh.next) {
    shoutNow(G); sh.next = G.t + 4.5 + G.rnd() * 4;
  }
  // đối thủ kéo đều; ta chỉ được điểm từ các cú giật (press)
  G.x = clamp(G.x - G.opp * (sh.on ? SHOUT_F : 1) * dt, -1.6, 1.6);
  // hết giờ: bên đang thắng điểm thắng hiệp (hòa => ta thắng, công bằng)
  if (G.t >= G.limit) endRound(G, G.x >= 0 ? 'us' : 'them');
  else checkRound(G);
  return G.events;
}

export function drainEvents(G) { const e = G.events.slice(); G.events.length = 0; return e; }

// state cho HUD/test: chuỗi ngắn ổn định
export function kcLog(G) {
  return G.phase + '|' + G.round + '|' + G.myW + '-' + G.opW +
    '|x' + G.x.toFixed(2) + '|' + (G.lastKey || '-') + (G.shout.on ? '|SHOUT' : '');
}

// ====================== MOUNT 3D (chỉ chạy trong trình duyệt) ======================
// Toạ độ cục bộ (thân root): x = lat (về phía máy quay), z = s (dọc dây).
// _slot[0] phía ta là Minh (người chơi thật, mount teleport vào); còn lại opts.ours.
// Màn hình phải = −s (camera nhìn từ lat+): đội ta s>0 => màn hình TRÁI (theo VIEC).
export const OUR_SLOTS = [1.0, 1.9, 2.8, 3.7];
export const OPP_SLOTS = [-1.0, -1.9, -2.8, -3.7];
const PLAT = -0.32;       // người đứng lùi sau dây 0.28–0.35m (XA phía máy quay):
                          // dây nằm NGOÀI bụng, máy quay thấy dây liền một mạch
const ROPE_Y = 1.12;      // dây ngang hông~bụng (cũ 0.85 ngang gối, 1.06 vẫn thấp
                          // hơn với tay => vai cao không với tới; 1.12 vừa tầm)
const SAG = 0.045;        // dây chùng nhẹ giữa khi thả
const SAG_TAUT = 0.006;   // giật dây => dây căng ngay
const ROLL = 0.18;        // nghiêng thân VỀ PHÍA DÂY vừa phải: vai xa (lat ~-0.5)
                          // với tới dây lat 0 (tay với ~0.45m); ngả sau chỉ 0.16rad
                          // nên thân ko quét qua mặt dây => dây vẫn NGOÀI bụng
const ROLM = 0.26;        // Minh nghiêng hông 0.26rad: trụ xoay là xương Hips
                          // (cao ~0.95m) nên vai chỉ dịch ~sin*0.44m — ít hơn
                          // đội (quay quanh chân 1.4m); chân + đầu hủy nghiêng
const GRIP_F = 0.12;      // tay phải giữ trước, tay trái giữ sau — so le trên dây
                          // => hai nắm đấm cách nhau 0.24m trên dây
// nắm đấm thay bàn tay (xương bàn tay thu nhỏ ~0.01): khối bo tròn + 4 gờ ngón
const FIST_W = 0.09, FIST_H = 0.08, FIST_L = 0.10;
// khán giả vỗ tay hai bên sân (lat sau lưng hai đội, s rải hai đầu + giữa)
const SPEC = [
  { lat: -2.0, s: -5.6, shirt: 0xff7043 }, { lat: -2.0, s: -4.4, shirt: 0x26a69a },
  { lat: -2.1, s: -3.2, shirt: 0xab47bc }, { lat: -2.4, s: -1.6, shirt: 0xffca28 },
  { lat: -2.4, s: 1.6, shirt: 0x42a5f5 }, { lat: -2.0, s: 3.2, shirt: 0xef5350 },
  { lat: -2.0, s: 4.4, shirt: 0x9ccc65 }, { lat: -2.1, s: 5.6, shirt: 0x8d6e63 },
];
const BANNER_TXT = 'GIAO HỮU KÉO CO TỔ DÂN PHỐ';

export function mount(K, opts) {
  const T = K.THREE, ctx = K.ctx;
  const O = opts.O, ux = opts.u.x, uz = opts.u.z;
  const k = opts.scale || 1;                       // sân co lại khi chỗ trống hẹp
  const L = 4.3 * k;                               // nửa chiều dài dây
  const H = { G: opts.G || newGame((Math.random() * 1e9) | 0) };
  let rootY = 0;
  try { if (ctx.city && ctx.city.groundY) rootY = ctx.city.groundY(O.x, O.z) || 0; } catch (e) { /* headless */ }
  const gy = (x, z) => { try { return ctx.city && ctx.city.groundY ? (ctx.city.groundY(x, z) || 0) : rootY; } catch (e) { return rootY; } };
  const wl = (lat, y, s) => ({ x: O.x + ux * s + uz * lat, y: rootY + (y || 0), z: O.z + uz * s - ux * lat });
  const wlat = (lat, s) => ({ x: O.x + ux * s + uz * lat, z: O.z + uz * s - ux * lat });
  const faceUs = Math.atan2(ux, uz);               // người ta quay mặt về phía bạn
  const faceThem = Math.atan2(-ux, -uz);
  let sagCur = SAG, sagBuilt = SAG;                                 // chùng hiện tại / đã dựng dây
  const ropeY = (s) => ROPE_Y - sagCur * (1 - (s * s) / (L * L));   // chùng khi thả

  const root = new T.Group();
  root.position.set(O.x, rootY, O.z);
  root.rotation.y = Math.atan2(ux, uz);
  ctx.scene.add(root);
  root.updateMatrixWorld(true);
  // KHÔNG gắn DirectionalLight/HemisphereLight riêng: đèn phụ làm máy yếu giật
  // khung; ánh sáng của cảnh sẵn đủ sáng.

  // overlay DOM (VIEC: dạy chơi ngay trong trò) — đúng 2 khối, bỏ mọi thanh/số khác:
  //  1) elTop trên giữa: MỘT thanh, chấm hình XE MÁY chạy giữa vạch xanh (trái,
  //     phía ta) và vạch vàng (phải, công an) + đồng hồ đếm giờ của hiệp.
  //  2) elInstr dưới giữa: chữ hướng dẫn + 2 phím ← → VÔ CÙNG to; phím CẦN BẤM
  //     TIẾP THEO sáng + nhún, phím vừa bấm đúng nhấp sáng 0.3s, bấm sai phím
  //     (trùng phím cũ) => phím cần bấm nháy đỏ 0.6s, không phạt.
  const domSt = 'position:fixed;left:50%;transform:translateX(-50%);pointer-events:none;' +
    'font:700 13px system-ui,sans-serif;color:#fff;text-shadow:0 2px 4px #000;' +
    'z-index:46;white-space:nowrap;text-align:center;';
  const panelSt = domSt + 'background:rgba(8,10,20,.55);border:1px solid rgba(255,255,255,.22);border-radius:9px;padding:4px 12px;';
  // thanh trên: canvas 420x34 — đường ray, 2 vạch đích, chấm xe, số giây
  const elTop = document.createElement('div');
  elTop.id = 'kcTop';
  elTop.style.cssText = panelSt + 'top:10px;display:none;padding:3px 8px;';
  const cvTop = document.createElement('canvas');
  cvTop.width = 420; cvTop.height = 34;
  cvTop.style.cssText = 'width:420px;height:34px;display:block;';
  elTop.append(cvTop);
  document.body.appendChild(elTop);
  const topC = cvTop.getContext('2d');
  // chấm hình xe máy vẽ sẵn (44x26): 2 bánh + khung + ghi đông, đầu xe hướng TRÁI
  // (xe bị kéo về phía vạch xanh bên trái khi ta thắng)
  const cvBike = document.createElement('canvas');
  cvBike.width = 44; cvBike.height = 26;
  const bc = cvBike.getContext('2d');
  bc.strokeStyle = '#fff'; bc.lineWidth = 2.4;
  bc.beginPath(); bc.arc(9, 18, 5.4, 0, 7); bc.stroke();          // bánh trước (trái)
  bc.beginPath(); bc.arc(35, 18, 5.4, 0, 7); bc.stroke();         // bánh sau (phải)
  bc.beginPath(); bc.moveTo(9, 18); bc.lineTo(17, 9); bc.lineTo(29, 9); bc.lineTo(35, 18); bc.stroke();
  bc.beginPath(); bc.moveTo(13, 12); bc.lineTo(8, 5); bc.stroke(); // ghi đông
  bc.fillStyle = '#fff'; bc.fillRect(18, 5.5, 10, 3.4);            // yên
  // chữ + 2 phím lớn dưới màn hình
  const elInstr = document.createElement('div');
  elInstr.id = 'kcInstr';
  elInstr.style.cssText = domSt + 'bottom:16px;display:none;';
  const elTut = document.createElement('div');
  elTut.textContent = 'Bấm lần lượt ← rồi →';   // nguyên văn VIEC (đoạn thử trước hiệp 1)
  elTut.style.cssText = 'margin-bottom:8px;font-size:22px;color:#ffd166;background:rgba(8,10,20,.7);border-radius:9px;padding:6px 18px;display:none;';
  const keysEl = document.createElement('div'), caps = {};
  keysEl.style.cssText = 'display:flex;gap:20px;justify-content:center;';
  for (const [n, t] of [['L', '←'], ['R', '→']]) {
    const c = caps[n] = document.createElement('div'); c.textContent = t;
    c.style.cssText = 'width:88px;height:62px;line-height:56px;font-size:36px;border-radius:12px;' +
      'border:3px solid #54608a;background:#1c2646;box-sizing:border-box;opacity:.4;' +
      'box-shadow:0 3px 10px rgba(0,0,0,.5);';
    keysEl.append(c);
  }
  elInstr.append(elTut, keysEl);
  document.body.appendChild(elInstr);

  const lam = (c) => new T.MeshLambertMaterial({ color: c });
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };
  const mesh = (geo, mat, x, y, z, parent) => {
    const m = new T.Mesh(track(geo), mat); m.position.set(x, y, z);
    (parent || root).add(m); return m;
  };

  // dải sân + vạch sơn hai đầu + 2 vạch đích (VIEC): XANH phía ta (s>0, màn hình
  // trái) chữ "XE CỦA MINH", VÀNG phía công an (s<0, màn hình phải) chữ "VỀ
  // PHƯỜNG". Xe (buộc giữa dây) trượt qua vạch nào => bên đó thắng hiệp.
  mesh(new T.BoxGeometry(3.4, 0.05, 9.4 * k), lam(0x565c64), 0, 0.025, 0);
  const lineM = lam(0xf0efe8);
  mesh(new T.BoxGeometry(3.4, 0.06, 0.16), lineM, 0, 0.03, -4.3 * k);
  mesh(new T.BoxGeometry(3.4, 0.06, 0.16), lineM, 0, 0.03, 4.3 * k);
  const WIN_S = 1.15 * k;   // = WIN_X * 1.15k: khớp đúng vị trí x trong lõi
  mesh(new T.BoxGeometry(3.4, 0.06, 0.12), lam(0x3ddc6a), 0, 0.032, WIN_S);
  mesh(new T.BoxGeometry(3.4, 0.06, 0.12), lam(0xffd166), 0, 0.032, -WIN_S);
  // chữ trên đất: canvas phẳng nằm ngang, chữ chạy dọc màn hình (local x =>
  // root −z = màn hình phải), đọc được từ vị trí camera. Đặt lệch về phía
  // vạch của mình để không che giữa sân nơi xe nằm.
  const groundText = (txt, col, s) => {
    const cvT = document.createElement('canvas'); cvT.width = 512; cvT.height = 160;
    const g2 = cvT.getContext('2d');
    g2.fillStyle = col; g2.font = '700 64px system-ui, sans-serif';
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText(txt, 256, 84);
    const tx = track(new T.CanvasTexture(cvT)); tx.colorSpace = T.SRGBColorSpace;
    const m = track(new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }));
    const p = new T.Mesh(track(new T.PlaneGeometry(1.5, 0.47)), m);
    p.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    p.position.set(1.05, 0.062, s);
    root.add(p);
  };
  groundText('XE CỦA MINH', '#8dffab', WIN_S + 0.85);
  groundText('VỀ PHƯỜNG', '#ffe28a', -WIN_S - 0.85);
  // dây thừng ngang bụng: lõi + 2 dải xoắn quanh lõi => đúng kiểu dây bện;
  // bán kính ngoài ~0.03 (vừa cỡ nắm). Chùng nhẹ khi thả, căng khi giật:
  // visuals() đổi sagCur rồi gọi lại buildRope khi độ chùng đổi đủ nhiều.
  const ropeG = new T.Group(); root.add(ropeG);
  const ropeCoreM = track(lam(0xcdb891));
  const ropeStrandM = track(lam(0xa8946f));
  let ropeGeos = [];
  const buildRope = () => {
    for (const g of ropeGeos) g.dispose();
    ropeGeos = []; ropeG.clear();
    const cpts = [];
    for (let i = 0; i <= 16; i++) { const s = -L + (2 * L * i) / 16; cpts.push(new T.Vector3(0, ropeY(s), s)); }
    const core = new T.TubeGeometry(new T.CatmullRomCurve3(cpts), 24, 0.024, 6);
    ropeGeos.push(core); ropeG.add(new T.Mesh(core, ropeCoreM));
    for (const ph of [0, Math.PI]) {                       // 2 dải xoắn ngược pha
      const pts = [];
      for (let i = 0; i <= 64; i++) {
        const t = i / 64, s = -L + 2 * L * t, a = t * L * 7 + ph;
        pts.push(new T.Vector3(Math.cos(a) * 0.021, ropeY(s) + Math.sin(a) * 0.021, s));
      }
      const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 72, 0.010, 5);
      ropeGeos.push(g); ropeG.add(new T.Mesh(g, ropeStrandM));
    }
  };
  buildRope();
  // XE CỦA MINH buộc giữa dây (VIEC): dùng NGUYÊN chiếc xe thật của người chơi
  // (opts.bike = xe đã xuống, hoặc ctx.startVehicle) — không dựng xe bằng khối,
  // không nhân đôi xe. Đầu xe hướng +s (về phía đội ta). visuals() trượt xe dọc
  // dây theo G.x; bánh xe miết để lại vệt trên nhựa. Hết trận dispose() trả xe
  // về chỗ cũ (bikeHome) nên người chơi lên đi được ngay.
  const ropeV = (opts.bike && opts.bike.group && opts.bike.state) ? opts.bike
    : (ctx.startVehicle && ctx.startVehicle.group && ctx.startVehicle.state) ? ctx.startVehicle : null;
  const bikeHome = ropeV ? { x: ropeV.state.x, z: ropeV.state.z, h: ropeV.state.heading } : null;
  const bikeRY = Math.atan2(ux, uz);              // đầu xe quay về phía +s (đội ta)
  // 2 dây thừng buộc xe vào dây kéo (segment ống nhỏ, cùng chất liệu dây)
  const strapG = new T.Group(); root.add(strapG);
  const strapM = track(lam(0xcdb891));
  for (const pts of [
    [[0, 1.10, 0.33], [0, 0.98, 0.30]],           // dây buộc qua ghi đông
    [[0, 1.10, -0.30], [0, 0.80, -0.26]],         // dây buộc qua yên
  ]) {
    const g = track(new T.TubeGeometry(
      new T.LineCurve3(new T.Vector3(pts[0][0], pts[0][1], pts[0][2]),
        new T.Vector3(pts[1][0], pts[1][1], pts[1][2])), 4, 0.013, 5));
    strapG.add(new T.Mesh(g, strapM));
  }
  // vệt bánh xe: pool 18 mạt tối, hiện ra khi xe trượt >= 0.16m, mờ dần ~3.5s
  const skidGeo = new T.PlaneGeometry(0.16, 1.2);
  const skids = [];
  let lastSkidS = 0;
  for (let i = 0; i < 18; i++) {
    const sm = track(new T.MeshBasicMaterial({ color: 0x14161a, transparent: true, opacity: 0, depthWrite: false }));
    const m = new T.Mesh(track(skidGeo), sm);
    m.rotation.x = -Math.PI / 2;
    m.position.set(0, 0.057, 0);
    m.visible = false;
    root.add(m);
    skids.push({ m, life: 0 });
  }

  // người: đặt vào slot (group do story spawn, mount chỉ đặt vị trí — dispose để story lo)
  // dir: hướng mặt theo trục s (ta -1, bạn +1). Cache xương tay + độ dài xương
  // cho IK 2 đoạn mỗi khung hình (mẫu: gripBars ở 35_chars.js).
  const V3 = () => new T.Vector3();
  const boneSet = (g) => {
    if (!g) return null;
    const B = {};
    for (const sd of ['L', 'R']) {
      B['ua' + sd] = g.getObjectByName('UpperArm' + sd);
      B['la' + sd] = g.getObjectByName('LowerArm' + sd);
      B['hd' + sd] = g.getObjectByName('Hand' + sd);
    }
    return B.uaL || B.uaR || B.hdL ? B : null;
  };
  const armLens = (B) => {
    const len = {};
    if (!B) return len;
    for (const sd of ['L', 'R']) {
      const ua = B['ua' + sd], la = B['la' + sd], hd = B['hd' + sd];
      if (ua && la && hd) len[sd] = [ua.getWorldPosition(V3()).distanceTo(la.getWorldPosition(V3())),
        la.getWorldPosition(V3()).distanceTo(hd.getWorldPosition(V3()))];
    }
    return len;
  };
  // màu da riêng của từng người (mesh đầu + material đặt tên /skin/) để nắm
  // đấm cùng màu tay người đó
  const skinOf = (g) => {
    let c = 0;
    if (g) g.traverse((o) => {
      if (c || !o.isMesh || !o.material) return;
      const mn = o.material.name || '';
      if (/head/i.test(o.name || '') && /skin/i.test(mn)) c = o.material.color.getHex();
      else if (!c && /skin/i.test(mn)) c = o.material.color.getHex();
    });
    return c || 0xe0b089;
  };
  // nắm đấm: khối bàn tay + 4 gờ ngón quấn trước dây + ngón cái vắt trên.
  // geometries dùng chung cho cả 16 nắm đấm; mesh gắn vào root, mỗi khung
  // hình bám theo tâm dây (s, ropeY) => giật dây thì nắm đấm chạy theo dây.
  const fistGeo = (() => {
    const palm = track(new T.BoxGeometry(0.05, FIST_H, FIST_L));
    const fing = track(new T.BoxGeometry(0.024, FIST_H * 0.86, 0.02));
    const thumb = track(new T.BoxGeometry(0.024, 0.024, 0.075));
    return { palm, fing, thumb };
  })();
  const makeFist = (hex) => {
    const m = track(new T.MeshLambertMaterial({ color: hex }));
    const g = new T.Group();
    const pm = new T.Mesh(fistGeo.palm, m); pm.position.set(-0.035, 0, 0); g.add(pm);
    for (let i = 0; i < 4; i++) {
      const f = new T.Mesh(fistGeo.fing, m);
      f.position.set(0.03, 0, -0.033 + i * 0.022); f.rotation.x = 0.18; g.add(f);
    }
    const th = new T.Mesh(fistGeo.thumb, m);
    th.position.set(0.018, 0.036, 0.012); th.rotation.y = 0.6; g.add(th);
    g.visible = false; root.add(g);
    return { g, m };
  };
  const fistHide = (holder) => {
    if (!holder) return;
    // nắm đấm nằm ở holder['fL'/'fR'] (gripOne tạo qua holder['f'+sd])
    for (const sd of ['L', 'R']) if (holder['f' + sd]) holder['f' + sd].g.visible = false;
  };
  const put = (g, s, ry, dir, who) => {
    if (!g) return null;
    const w = wlat(PLAT, s);
    g.position.set(w.x, gy(w.x, w.z), w.z);
    g.rotation.order = 'YXZ'; g.rotation.set(0, ry, 0);
    g.updateMatrixWorld(true);
    const B = boneSet(g);
    // xương bàn tay thu nhỏ ~0.01 (bàn tay rig không uốn được ngón): nắm đấm
    // riêng che chỗ đó; nhớ scale gốc để trả về khi hết lượt chơi
    const hdBase = {};
    for (const sd of ['L', 'R']) {
      const hd = B && B['hd' + sd];
      if (hd) { hdBase[sd] = hd.scale.clone(); hd.scale.setScalar(0.01); }
    }
    // xương chân + đầu: giữ pose gốc để mỗi khung ghi đè "đầu gối hơi khuỵu,
    // đầu nghiêng gồng mặt" (tugLegs) mà không làm pose mixer nhảy loạn
    const lgB = {};
    for (const sd of ['L', 'R']) {
      lgB['ul' + sd] = g.getObjectByName('UpperLeg' + sd);
      lgB['ll' + sd] = g.getObjectByName('LowerLeg' + sd);
    }
    lgB.head = g.getObjectByName('Head');
    const lgBase = {};
    for (const key in lgB) if (lgB[key]) lgBase[key] = lgB[key].quaternion.clone();
    return { g, B, len: armLens(B), s, ry, dir, who: who || '', slide: 0, fall: 0,
      skin: skinOf(g), hdBase, lgB, lgBase };
  };
  const names = opts.names || {};
  // ta ở s>0 facing công an (faceThem), dir=-1 (hướng mặt theo trục s);
  // công an ở s<0 facing ta, dir=+1. Các công thức nghiêng/nắm dây suy ra
  // theo dir nên tự khớp (xem leanOf, gripOne).
  const ours = (opts.ours || []).map((g, i) => put(g, OUR_SLOTS[i + 1] * k, faceThem, -1, (names.ours || [])[i]));
  const opps = (opts.opps || []).map((g, i) => put(g, OPP_SLOTS[i] * k, faceUs, 1, (names.opps || [])[i]));
  const crew = ours.concat(opps);

  // khán giả hai bên sân (SPEC): người thật của story_cast, đứng sau lưng hai
  // đội, mỗi khung hình vỗ tay trước ngực bằng IK tay (bên trên)
  const specs = [];
  for (let i = 0; i < SPEC.length; i++) {
    const sp = SPEC[i];
    const g = (K.realPerson && K.realPerson(sp.shirt, '')) || new T.Group();
    if (!g || !g.isObject3D) continue;
    const w = wlat(sp.lat, sp.s * k);
    g.position.set(sp.lat, gy(w.x, w.z) - rootY, sp.s * k);
    g.rotation.order = 'YXZ';
    g.rotation.set(0, Math.atan2(-sp.lat, -sp.s * k), 0);   // quay vào giữa sân
    root.add(g);
    g.updateMatrixWorld(true);
    const B = boneSet(g), len = armLens(B);
    if (!B || !len.L) continue;
    specs.push({ g, B, len, ph: i * 1.3 });
  }

  // Trang trí theo KHO.md — đồ có trong kho phải lấy từ kho, không tự dựng hình:
  // màn chiếu (man_chieu) thay 2 cột sắt + khung biểu ngữ (chữ nguyên văn giữ lại,
  // dán lên mặt trước màn), dây đèn (den_day) thay dây cờ tam giác, cuộn dây thừng
  // (cuon_day) hai đầu dây, rào công an (rao_cong_an) sau lưng đội công an, cọc
  // tiêu giao thông (coc_giao_thong) hai góc sân. Model tải bất đồng bộ bằng dynamic
  // import (bài thử lõi import file này trong node nên không được import tĩnh):
  // nhiệm vụ kết thúc trước khi tải xong thì root đã rời scene => bỏ, không add.
  // Geometry/material của muon là dùng chung toàn app => KHÔNG dispose ở đây.
  const banG = new T.Group(); root.add(banG);
  let muonAPI = null;
  const khoGet = (name, place) => {
    import('./muon_xe.js').then((m) => {
      if (!muonAPI) muonAPI = m.createMuon(ctx);
      muonAPI.get('kho/' + name, (r) => {
        if (!r || !root.parent) return;
        try { place(r); banG.add(r); } catch (e) { /* thiếu model: sân vắng đồ, không sập */ }
      });
    }).catch(() => { /* không tải được: chơi bình thường */ });
  };
  khoGet('man_chieu', (r) => {
    r.position.set(-2.9, 0, 0);          // mặt màn vuông góc trục lat, hướng về máy quay
    r.scale.setScalar(1.3);              // rộng 6.0 x cao 3.12 (kho: 4.62 x 2.4) — cao để dây đèn nằm trọn trên màn
  });
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 140;
  const c2 = cv.getContext('2d');
  c2.fillStyle = '#b3202e'; c2.fillRect(0, 0, 1024, 140);
  c2.strokeStyle = '#ffe9a8'; c2.lineWidth = 8; c2.strokeRect(6, 6, 1012, 128);
  c2.fillStyle = '#ffe9a8';
  c2.font = '700 58px system-ui, sans-serif';
  c2.textAlign = 'center'; c2.textBaseline = 'middle';
  c2.fillText(BANNER_TXT, 512, 74);
  const banTx = track(new T.CanvasTexture(cv)); banTx.colorSpace = T.SRGBColorSpace;
  const banM = track(new T.MeshBasicMaterial({ map: banTx, side: T.DoubleSide }));
  const ban = new T.Mesh(track(new T.PlaneGeometry(4.3 * k, 0.62)), banM);
  ban.position.set(-2.68, 1.5, 0); ban.rotation.y = Math.PI / 2; banG.add(ban);
  khoGet('den_day', (r) => {
    r.rotation.y = Math.PI / 2;          // dây đèn chạy dọc trục dây (s)
    r.scale.set((6.0 * k) / 3.96, 1, 1); // dài 6.0k, bóng đèn không dẹt theo
    // vắt thấp trước màn chiếu: bóng đèn + dây nổi bật trên nền trắng của màn,
    // không trôi lơ lửng trên trời như để y=2.45
    r.position.set(-2.86, 1.7, 0);
  });
  for (const cs of [-4.55 * k, 4.55 * k]) {
    khoGet('cuon_day', (r) => { r.position.set(-0.75, 0, cs); r.scale.setScalar(2); });
  }
  khoGet('rao_cong_an', (r) => { r.position.set(-0.15, 0, -4.9 * k); });
  for (const cs of [-4.2 * k, 4.2 * k]) {
    khoGet('coc_giao_thong', (r) => { r.position.set(0.9, 0, cs); r.scale.setScalar(0.7); });
  }

  // sân kéo co theo trục cục bộ: dài phủ 2 đội + 2m, ngang từ máy quay ra
  // sau khán giả — mọi xe (đỗ hay chạy) đều không được nằm trong ô này lúc đá
  const SY = 4.3 * k + 2.0, LY0 = -3.2, LY1 = 7.6 * Math.max(k, 0.8);

  // xe máy công an + xe của Minh đỗ chắn sân: quét cảnh quanh sân, chuyển các
  // prop nhỏ (xe máy cỡ đó) ra sau máy quay; ghi vị trí cũ để dispose trả về
  const parked = [];
  let frameT = 0, bikeT0 = 0, bikeT1 = 0, bikeT2 = 0;
  const parkBikes = () => {
    const zone = new T.Box3();
    for (const la of [LY0, LY1]) for (const s of [-SY, SY]) {
      const w = wlat(la, s);
      zone.expandByPoint(new T.Vector3(w.x, rootY - 0.3, w.z));
      zone.expandByPoint(new T.Vector3(w.x, rootY + 1.9, w.z));
    }
    const isRootKin = (o) => { let q = o; while (q) { if (q === root) return true; q = q.parent; } return false; };
    const hasHips = (o) => { let h = false; o.traverse((x) => { if (x.name === 'Hips') h = true; }); return h; };
    const mcount = (o) => { let n = 0; o.traverse((x) => { if (x.isMesh) n++; }); return n; };
    const scan = (o, depth) => {
      if (!o || depth > 6 || o === root || o === (ropeV && ropeV.group) || isRootKin(o)
        || parked.some((q) => q.o === o)) return;   // xe của Minh trên dây: không quét
      if (o.isGroup || o.isObject3D) {
        if (hasHips(o)) return;   // subtree có người (crew/Minh/khán giả/công an): bỏ qua luôn, không quét xuống
        const n = mcount(o);
        if (n >= 1 && n <= 80) {
          const box = new T.Box3().setFromObject(o);
          const hz = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
          if (box.max.y - box.min.y <= 1.6 && hz <= 3.0 && box.intersectsBox(zone)) {
            const dest = wlat(8.8 + (parked.length % 3) * 0.9, (parked.length % 2 ? 6.5 : -6.5) * k);
            parked.push({ o, p: o.position.clone() });
            o.position.copy(o.parent ? o.parent.worldToLocal(new T.Vector3(dest.x, rootY, dest.z)) : new T.Vector3(dest.x, rootY, dest.z));
            return;   // đã chuyển cả subtree, khỏi quét xuống nữa
          }
        }
      }
      for (const c of o.children) scan(c, depth + 1);
    };
    for (const c of ctx.scene.children) scan(c, 0);
  };

  // xe máy instanced quanh sân (dressing_scooter/helmet/nearbike): không chuyển
  // cả group được (dùng chung cả thành phố), dịch từng instance trong sân ra
  // sau máy quay. Layer LOD của dressing repack ma trận instance từ cache riêng
  // mỗi lần máy quay nhảy qua chunk -> ghi nhớ theo slot luôn bị đè; quét theo
  // vị trí (stateless): instance nào nằm trong sân là dịch sang ô đỗ, khoá theo
  // toạ độ nguồn, dispose trả về theo khoá đó. Hook onBeforeRender để lần sửa
  // sau cùng rơi xuống trước khi vẽ, sau cả repack.
  const instFix = [];
  const instMeshes = [];
  const fixM4 = new T.Matrix4();
  const fixInstOne = (o) => {
    const a = o.instanceMatrix && o.instanceMatrix.array;
    if (!a) return;
    const e = o.matrixWorld.elements;
    let moved = 0;
    for (let i = 0; i < o.count; i++) {
      const b = i * 16;
      const lx = a[b + 12], ly = a[b + 13], lz = a[b + 14];
      const wx = e[0] * lx + e[4] * ly + e[8] * lz + e[12];
      const wy = e[1] * lx + e[5] * ly + e[9] * lz + e[13];
      const wz = e[2] * lx + e[6] * ly + e[10] * lz + e[14];
      const la = (wx - O.x) * uz - (wz - O.z) * ux;
      const sv = (wx - O.x) * ux + (wz - O.z) * uz;
      if (la < LY0 - 0.6 || la > LY1 + 0.6 || sv < -SY - 0.6 || sv > SY + 0.6) continue;
      const key = Math.round(la * 4) + ',' + Math.round(sv * 4);
      let ent = instFix.find((q) => q.o === o && q.key === key);
      if (!ent) {
        o.getMatrixAt(i, fixM4);
        const dest = wlat(9.4 + (instFix.length % 3) * 0.9, (instFix.length % 2 ? 6.5 : -6.5) * k);
        ent = { o, key, dp: dest, wy, orig: fixM4.clone() };
        instFix.push(ent);
      }
      fixM4.copy(ent.orig);
      fixM4.setPosition(o.worldToLocal(new T.Vector3(ent.dp.x, ent.wy, ent.dp.z)));
      o.setMatrixAt(i, fixM4);
      moved++;
    }
    if (moved) { o.instanceMatrix.needsUpdate = true; o.frustumCulled = false; }
  };
  const parkInsts = () => {
    if (!instMeshes.length) {
      ctx.scene.traverse((o) => {
        if (!o.isInstancedMesh) return;
        const nm = o.name || '';
        if (nm.indexOf('scooter') < 0 && nm.indexOf('nearbike') < 0 && nm.indexOf('helmet') < 0) return;
        instMeshes.push(o);
        if (o.__kcFix) return;
        o.__kcFix = 1;
        o.__kcFc = o.frustumCulled;
        const prev = o.onBeforeRender;
        o.onBeforeRender = function () { fixInstOne(o); if (prev) prev.apply(this, arguments); };
      });
    }
    for (const o of instMeshes) fixInstOne(o);
  };

  // xe hơi/xe máy đang chạy trong thành phố: lúc trận đang đá, dừng xe ngoài
  // mép sân (vạch dừng = ô sân + 0.8m) kẻo chạy xuyên qua 2 đội người; xe đã
  // nằm trong sân (đèn đỏ xếp hàng) thì đẩy dọc theo hướng đi ra khỏi sân.
  // xe là instance động của ctx.traffic nên dispose không cần trả vị trí.
  const pinned = new Map();
  const enterT = (c0, vel, lo, hi) => {
    if (c0 >= hi) return vel < -1e-6 ? (c0 - hi) / -vel : 1e9;
    if (c0 <= lo) return vel > 1e-6 ? (lo - c0) / vel : 1e9;
    return 0;
  };
  const clearTraffic = () => {
    const tr = ctx.traffic;
    if (!tr || !tr.dbgE) return;
    for (const list of [tr.scooters, tr.cars, tr.buses, tr.cyclos]) {
      if (!list) continue;
      for (const v of list) {
        const e = tr.dbgE[v.edge];
        if (!e) { pinned.delete(v); continue; }
        const laE = v.lat * v.dir;
        const x = e.ax + e.ux * e.len * v.t + e.uz * laE;
        const z = e.az + e.uz * e.len * v.t - e.ux * laE;
        const s0 = (x - O.x) * ux + (z - O.z) * uz;
        const l0 = (x - O.x) * uz - (z - O.z) * ux;
        const gs = (e.ux * ux + e.uz * uz) * v.dir;   // ds/darc
        const gl = (e.ux * uz - e.uz * ux) * v.dir;   // dlat/darc
        if (Math.abs(s0) < SY && l0 > LY0 && l0 < LY1) {
          // đẩy dọc hướng đi cho cả thân xe (dài ~4m) ra khỏi sân
          const ts = gs > 1e-6 ? (SY + 2.5 - s0) / gs : gs < -1e-6 ? (-SY - 2.5 - s0) / gs : 0;
          const tl = gl > 1e-6 ? (LY1 + 2.5 - l0) / gl : gl < -1e-6 ? (LY0 - 2.5 - l0) / gl : 0;
          v.t += Math.max(ts, tl, 0.5) * v.dir / e.len;
          pinned.delete(v);
          continue;
        }
        const p = pinned.get(v);
        if (p) { v.t = p.t; v.cur = 0; continue; }   // đã xếp hàng ngoài vạch, đợi hết trận
        if ((v.cur || 0) <= 0.05) continue;
        const tHit = Math.max(enterT(s0, gs, -SY, SY), enterT(l0, gl, LY0, LY1));
        if (tHit > 6) continue;
        pinned.set(v, { t: v.t });   // freeze ngay chỗ hiện tại (còn cách sân ≥0), khỏi lao vào
      }
    }
  };

  // ghim Minh vào đầu đội ta, quay mặt về phía công an (đối thủ ở s<0)
  const anchor = wlat(PLAT, OUR_SLOTS[0] * k);
  const freeze = () => {
    const ps = ctx.player && ctx.player.state;
    if (!ps || ps.health <= 0) return;
    const dx = ps.x - anchor.x, dz = ps.z - anchor.z;
    if (dx * dx + dz * dz > 4e-4 || Math.abs(ps.vx || 0) + Math.abs(ps.vz || 0) > 0.05 || ps.heading !== faceThem) {
      try { ctx.player.teleport(anchor.x, anchor.z, faceThem); } catch (e) { /* ignore */ }
    }
  };
  try { ctx.player.teleport(anchor.x, anchor.z, faceThem); } catch (e) { /* ignore */ }

  // máy quay cao + xa hơn một chút: cả 8 người, dây và xe máy của Minh lọt khung,
  // không bị bảng nhiệm vụ (góc dưới-trái) và bảng phím (mép dưới) che
  const CAM_LAT = 6.8 * Math.max(k, 0.8);
  // lệch tâm về phía bạn: đội hình nằm giữa vùng an toàn giữa 2 panel HUD
  // (bảng nhiệm vụ trái, bảng radio phải) ở cả 1280x760 lẫn 1440x900
  const cp0 = wlat(CAM_LAT, 0.55 * k), cl0 = wlat(0, 0.55 * k);
  ctx.freeCam = { p: [cp0.x, rootY + 2.0, cp0.z], l: [cl0.x, rootY + 0.95, cl0.z], keoco: true };

  // phím: capture trước main.js; CHỈ ← → (luật mới không có phím ↓).
  // Trận đang pause (Esc / bảng L): nhả phím cho menu, không nuốt.
  const paused = () => !!(ctx.state && ctx.state.paused);
  const held = { ArrowLeft: false, ArrowRight: false };
  const onKeyDown = (e) => {
    if (paused()) return;
    const c = e.code;
    if (c !== 'ArrowLeft' && c !== 'ArrowRight') {
      if (c === 'KeyE') { e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.repeat || held[c]) return;
    e.preventDefault(); e.stopPropagation();
    held[c] = true;
    press(H.G, c === 'ArrowLeft' ? 'L' : 'R');
  };
  const onKeyUp = (e) => { const c = e.code; if (held[c]) held[c] = false; };
  const onBlur = () => { held.ArrowLeft = held.ArrowRight = false; };
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', onBlur);

  // trống "dô ta" tự tạo bằng AudioContext (không vay sound addon khác)
  let actx = null;
  const drum = (hi, f2) => {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const t0 = actx.currentTime;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hi ? 260 : 150, t0);
      o.frequency.exponentialRampToValueAtTime(f2 || (hi ? 120 : 65), t0 + 0.1);
      g.gain.setValueAtTime(0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.15);
      o.connect(g); g.connect(actx.destination);
      o.start(t0); o.stop(t0 + 0.17);
    } catch (e) { /* headless / chặn audio */ }
  };
  // bụi chân: 14 khối nhỏ phồng + mờ dần trong 0.45s mỗi cú giật dây
  const puffs = [];
  const puffGeo = track(new T.SphereGeometry(0.05, 6, 5));
  for (let i = 0; i < 14; i++) {
    const pm = track(new T.MeshBasicMaterial({ color: 0xd8cdb2, transparent: true, opacity: 0 }));
    const m = new T.Mesh(puffGeo, pm);
    m.visible = false; root.add(m);
    puffs.push({ m, life: 0 });
  }
  const puffAt = (lat, s) => {
    for (const q of puffs) if (q.life <= 0) {
      q.life = 0.45; q.m.visible = true;
      q.m.position.set(lat + (Math.random() - 0.5) * 0.24, 0.05, s + (Math.random() - 0.5) * 0.3);
      q.m.scale.setScalar(0.6 + Math.random() * 0.5);
      return;
    }
  };
  const updPuffs = (d) => {
    for (const q of puffs) if (q.life > 0) {
      q.life -= d;
      if (q.life <= 0) { q.m.visible = false; q.m.material.opacity = 0; continue; }
      q.m.material.opacity = 0.5 * (q.life / 0.45);
      q.m.scale.setScalar(q.m.scale.x + d * 2.4);
    }
  };

  let fallT = -1, fallSide = null;                 // ngã ngồi bệt khi hết trận
  let jerkT = 0, flashT = 0, flashKey = '', wrongT = 0;  // giật dây / phím sáng / phím sai nháy
  const fxEvent = (ev) => {
    if (ev.k === 'pull' || ev.k === 'tut') {
      // cú giật dây (đoạn thử cũng giật cho xe nhích thấy rõ) + phím đúng sáng
      drum(ev.n % 2 === 0);
      jerkT = 1; flashT = 0.3; flashKey = ev.key;
      const c = ours.filter((p) => p && p.g);      // bụi chân dưới đội ta
      if (c.length) { const p = c[(Math.random() * c.length) | 0]; puffAt(PLAT, p.s); }
    } else if (ev.k === 'wrong') {
      wrongT = 0.6;                                // bấm trùng phím: phím cần bấm nháy đỏ
    } else if (ev.k === 'shout') drum(false, 40);
    else if (ev.k === 'count') drum(false, 90);    // đếm 3, 2, 1
    else if (ev.k === 'go') drum(true, 140);       // KÉO!
    else if (ev.k === 'matchEnd') { fallT = 0; fallSide = ev.us ? 'opp' : 'our'; }
  };
  // trả xương Hips của Minh về pose gốc (bỏ nghiêng kéo co)
  const KC_ARMS = ['uaL', 'laL', 'hdL', 'uaR', 'laR', 'hdR'];
  const kcUnTilt = (pg) => {
    const ud = pg.userData;
    if (ud.kcHips && ud.kcHipsBase) ud.kcHips.quaternion.copy(ud.kcHipsBase);
    // trả xương tay về pose gốc: IK ghi trực tiếp quaternion, không trả thì
    // tay Minh đứng chết ở tư thế kéo co sau khi addon rời sân
    const B = ud.kcB;
    if (B && ud.kcBoneBase) {
      for (const k of KC_ARMS) if (B[k] && ud.kcBoneBase[k]) B[k].quaternion.copy(ud.kcBoneBase[k]);
    }
    // trả xương chân + đầu về pose gốc (tư thế kéo co chỉ là hiệu ứng thị giác)
    if (ud.kcLegB && ud.kcLegBase) {
      for (const key in ud.kcLegBase) {
        const b = ud.kcLegB[key];
        if (b) b.quaternion.copy(ud.kcLegBase[key]);
      }
    }
    if (ud.kcHips || B) pg.updateWorldMatrix(false, true);
  };
  const resetVisuals = () => {
    fallT = -1; fallSide = null; jerkT = 0; flashT = 0; wrongT = 0;
    crewUnPose();
    sagCur = SAG;
    strapG.position.set(0, 0, 0);
    lastSkidS = 0;
    for (const q of skids) { q.life = 0; q.m.visible = false; q.m.material.opacity = 0; }
    for (const p of crew) {
      if (!p || !p.g) continue;
      p.slide = 0; p.fall = 0;
      const w = wlat(PLAT, p.s);
      p.g.position.set(w.x, gy(w.x, w.z), w.z);
      p.g.rotation.set(0, p.ry, 0);
    }
    for (const q of puffs) { q.life = 0; q.m.visible = false; q.m.material.opacity = 0; }
    const pg = ctx.player && ctx.player.group;
    if (pg) { pg.rotation.x = 0; pg.rotation.z = 0; kcUnTilt(pg); }
  };

  // IK 2 đoạn như gripBars (35_chars.js): vai → khuỷu (pole chúc xuống + xa
  // dây) → cổ tay đặt đúng điểm trên dây. Chạy mỗi khung hình SAU mixer nên
  // tay luôn bám dây khi ngả ra sau / giật / bị dồn (chỉ nhả khi ngã ngồi).
  const poleW = new T.Vector3(-0.45 * uz, -0.8, 0.45 * ux).normalize();
  const FW = new T.Vector3(ux, 0, uz);        // trục trước theo thế giới (chiều ta kéo)
  const RW = new T.Vector3(uz, 0, -ux);       // trục phải theo thế giới
  const turn = (bone, dq) => {                     // xoay xương theo quaternion thế giới
    const pw = bone.parent.getWorldQuaternion(new T.Quaternion());
    bone.quaternion.premultiply(pw.clone().invert().multiply(dq).multiply(pw));
    bone.updateWorldMatrix(false, true);
  };
  const aim = (bone, child, to) => turn(bone, new T.Quaternion().setFromUnitVectors(
    child.getWorldPosition(new T.Vector3()).sub(bone.getWorldPosition(new T.Vector3())).normalize(),
    to.clone().sub(bone.getWorldPosition(new T.Vector3())).normalize()));
  const ikArm = (ua, la, hd, S, tgt, L1, L2) => {
    const dir = tgt.clone().sub(S);
    const d = Math.min(dir.length(), L1 + L2 - 0.012);
    dir.normalize();
    const pole = poleW.clone().addScaledVector(dir, -poleW.dot(dir)).normalize();
    const c = clamp((d * d + L1 * L1 - L2 * L2) / (2 * d * L1), -1, 1);
    aim(ua, la, S.clone().addScaledVector(dir, L1 * c).addScaledVector(pole, L1 * Math.sqrt(1 - c * c)));
    aim(la, hd, S.clone().addScaledVector(dir, d));
  };
  // tư thế kéo co: đầu gối hơi khuỵu, gót trụ ra trước, đầu nghiêng xuống +
  // sang một bên (gồng mặt). Ghi đè mỗi khung SAU mixer (như IK tay); khi ngã
  // ngồi bệt thì trả pose gốc để fall pose của leanOf lộ ra
  const tugLegs = (p, bend, tG, i) => {
    if (!p || !p.lgB || !p.lgBase) return;
    const B = p.lgB, base = p.lgBase;
    for (const key in base) { const b = B[key]; if (b) b.quaternion.copy(base[key]); }
    if (p.fall > 0) return;
    const side = i % 2 ? 1 : -1;
    const q1 = new T.Quaternion().setFromAxisAngle(RW, -bend);
    if (B.ulL) turn(B.ulL, q1);
    if (B.ulR) turn(B.ulR, q1);
    const q2 = new T.Quaternion().setFromAxisAngle(RW, bend * 1.8);
    if (B.llL) turn(B.llL, q2);
    if (B.llR) turn(B.llR, q2);
    if (B.head) turn(B.head, new T.Quaternion().setFromAxisAngle(RW, 0.13 * side)
      .multiply(new T.Quaternion().setFromAxisAngle(FW, 0.10 + 0.05 * Math.sin(tG * 7 + i))));
  };
  const crewUnPose = () => {
    for (const p of crew) if (p && p.lgB && p.lgBase)
      for (const key in p.lgBase) { const b = p.lgB[key]; if (b) b.quaternion.copy(p.lgBase[key]); }
  };
  const gsh = {};                                            // debug: vai + khoảng cách với tới
  const gripOne = (B, len, dirS, release, tag, holder, hdBase) => {
    if (release || !B) {
      fistHide(holder);
      if (holder && hdBase && B) for (const sd of ['L', 'R']) {  // trả xương bàn tay
        const hd = B['hd' + sd];
        if (hd && hdBase[sd]) hd.scale.copy(hdBase[sd]);
      }
      return;
    }
    for (const sd of ['L', 'R']) {
      const ua = B['ua' + sd], la = B['la' + sd], hd = B['hd' + sd], ln = len[sd];
      if (!ua || !la || !hd || !ln) continue;
      const S = ua.getWorldPosition(new T.Vector3());
      const sSh = (S.x - O.x) * ux + (S.z - O.z) * uz;       // vai ở vị trí s nào
      const sT = sSh + GRIP_F * dirS * (sd === 'R' ? 1 : -1); // tay phải trước, trái sau
      const tgt = new T.Vector3(0, ropeY(sT), sT);
      root.localToWorld(tgt);
      ikArm(ua, la, hd, S, tgt, ln[0], ln[1]);
      const Hd = hd.getWorldPosition(new T.Vector3());
      gsh[tag + sd] = { slat: +((S.x - O.x) * uz - (S.z - O.z) * ux).toFixed(3),
        sy: +S.y.toFixed(3), ss: +sSh.toFixed(3), gap: +Hd.distanceTo(tgt).toFixed(4) };
      // nắm đấm bám đúng tâm dây tại s của tay đó (kéo giật => dây runs
      // qua nắm đấm); bàn tay thật (đã thu 0.01) nối vào sát cổ tay nắm
      if (holder) {
        if (!holder['f' + sd] && holder.mk) holder['f' + sd] = holder.mk();
        const f = holder['f' + sd];
        if (f) { f.g.position.set(-0.02, ropeY(sT), sT); f.g.visible = true; }
      }
      if (hdBase && hdBase[sd]) hd.scale.setScalar(0.01);
    }
  };
  // Minh bị story cắt cảnh ngồi xe máy → xương pchar đóng băng ở dáng ngồi và
  // engine KHÔNG cập nhật pchar.mixer trong minigame → ngồi suốt trận (vi phạm:
  // Minh đầu đội phải kéo co như những người khác). Mỗi khung:
  //  1. nếu pose chưa phải 'stand' → setPose('stand', 0) (weight=1 tức thì nhờ
  //     setEffectiveWeight huỷ fade), dừng clip cũ, play + speed 0;
  //  2. LUÔN mixer.update(0.0001) — dt không đáng kể nhưng ép clip stand ghi
  //     xương đứng thẳng mỗi khung, kể cả khi harness FREEZE (dt=0);
  //  3. khi kcB đã tồn tại (gripAll tạo khung 1) mà chưa "sửa xong" → chụp lại
  //    kcBoneBase/kcLegBase từ xương ĐỨNG (frames 1 có thể đã chụp lúc ngồi),
  //     và huỷ kcHipsBase để visuals chụp lại ngay trong khung đó.
  const forceStand = () => {
    const p = ctx.player;
    const pc = p && p.pchar;
    if (!pc || !pc.mixer || !pc.actions) return;
    const ud = p.group && p.group.userData;
    if (pc.pose !== 'stand' || !pc.action) {
      try { pc.setPose('stand', 0); } catch (e) { /* ignore */ }
      for (const k in pc.actions) {
        const a = pc.actions[k];
        if (!a || a === pc.action) continue;
        try { a.stop(); } catch (e) { /* ignore */ }
      }
      try {
        if (pc.action) { pc.action.play(); pc.action.setEffectiveWeight(1); }
        pc.setSpeed(0);
      } catch (e) { /* ignore */ }
      // setPose dùng fade||0.25 → luôn có crossfade sit→stand 0.25s; mixer time
      // của ta chạy chậm (0.0001/khung) nên chụp base lúc đó được pose MIX ngồi
      // + đứng. Chạyburst 30 bước 0.02s để crossfade xong hẳn, xương = stand
      // thuần trước khi visuals/gripAll chụp base.
      try { for (let i = 0; i < 30; i++) pc.mixer.update(0.02); } catch (e) { /* ignore */ }
      if (ud) { ud.kcHipsBase = null; ud.kcLen = null; ud.kcBaseFixed = false; }
    }
    try { pc.mixer.update(0.0001); } catch (e) { /* ignore */ }
    if (ud && ud.kcB && !ud.kcBaseFixed) {
      // crossfade sit→stand (0.25s) có thể chưa xong khi kcB xuất hiện (khung
      // 1-2, mixer time còn nhỏ): chạy burst cho crossfade xong hẳn rồi mới
      // chụp base, tránh chụp pose MIX ngồi+ đứng làm chân ngồi vĩnh viễn.
      try { for (let i = 0; i < 30; i++) pc.mixer.update(0.02); } catch (e) { /* ignore */ }
      const bb = {};
      for (const k of KC_ARMS) if (ud.kcB[k]) bb[k] = ud.kcB[k].quaternion.clone();
      ud.kcBoneBase = bb;
      if (ud.kcLegB) {
        const lb = {};
        for (const key in ud.kcLegB) if (ud.kcLegB[key]) lb[key] = ud.kcLegB[key].quaternion.clone();
        ud.kcLegBase = lb;
      }
      ud.kcHipsBase = null;   // visuals chụp lại hips đứng ở cuối khung này
      ud.kcBaseFixed = true;
    }
  };
  const gripAll = (release) => {
    for (const p of crew) if (p && p.g && p.B) {
      if (!p.mk) p.mk = () => makeFist(p.skin);
      gripOne(p.B, p.len, p.dir, release, p.who || 'P', p, p.hdBase);
    }
    const pg = ctx.player && ctx.player.group;               // Minh dùng cùng một IK
    if (pg) {
      if (!pg.userData.kcB) {
        pg.userData.kcB = boneSet(pg);
        const bb = {};
        for (const k of KC_ARMS) if (pg.userData.kcB[k]) bb[k] = pg.userData.kcB[k].quaternion.clone();
        pg.userData.kcBoneBase = bb;
        const hb = {};
        for (const sd of ['L', 'R']) {
          const hd = pg.userData.kcB['hd' + sd];
          if (hd) { hb[sd] = hd.scale.clone(); hd.scale.setScalar(0.01); }
        }
        pg.userData.kcHdBase = hb;
        pg.userData.kcFists = { mk: () => makeFist(skinOf(pg)) };
        const lgB = {};
        for (const sd of ['L', 'R']) {
          lgB['ul' + sd] = pg.getObjectByName('UpperLeg' + sd);
          lgB['ll' + sd] = pg.getObjectByName('LowerLeg' + sd);
        }
        lgB.head = pg.getObjectByName('Head');
        pg.userData.kcLegB = lgB;
        pg.userData.kcLegBase = {};
        for (const key in lgB) if (lgB[key]) pg.userData.kcLegBase[key] = lgB[key].quaternion.clone();
      }
      if (!pg.userData.kcLen) pg.userData.kcLen = armLens(pg.userData.kcB);
      gripOne(pg.userData.kcB, pg.userData.kcLen, -1, release, 'Minh',
        pg.userData.kcFists, pg.userData.kcHdBase);
    }
  };

  const leanOf = (p, base, slideT, d, tGlob) => {
    // ngả ra sau khi kéo + nghiêng nhẹ về phía dây (rotation.z) + ngã ngồi bệt
    const falling = p.fall > 0;
    const target = falling ? -1.25 : base + 0.05 * Math.sin(tGlob * 9 + p.s * 3);
    p.slide += (slideT * p.dir - p.slide) * Math.min(1, 6 * d);
    p.g.rotation.x += (target - p.g.rotation.x) * Math.min(1, 8 * d);
    p.g.rotation.z += ((falling ? 0 : -p.dir * ROLL) - p.g.rotation.z) * Math.min(1, 6 * d);
    // x>0 (ta đang thắng): cả sân nhích nhẹ về phía ta (s>0) cho xe tới vạch
    const w = wlat(PLAT, p.s + p.slide + H.G.x * 0.5 * k);
    p.g.position.x += (w.x - p.g.position.x) * Math.min(1, 8 * d);
    p.g.position.z += (w.z - p.g.position.z) * Math.min(1, 8 * d);
    const sink = falling ? -0.45 : 0;
    p.g.position.y += (gy(w.x, w.z) + sink - p.g.position.y) * Math.min(1, 5 * d);
  };

  // thanh trên duy nhất (VIEC): đường ray + vạch XANH (trái, phía ta) + vạch
  // VÀNG (phải, công an); chấm hình xe máy chạy dọc ray; đồng hồ giây còn lại.
  const drawTop = (G) => {
    topC.clearRect(0, 0, 420, 34);
    const x0 = 34, x1 = 330;
    topC.strokeStyle = 'rgba(255,255,255,.35)'; topC.lineWidth = 3;
    topC.beginPath(); topC.moveTo(x0, 13); topC.lineTo(x1, 13); topC.stroke();
    topC.fillStyle = '#43d04a'; topC.fillRect(x0 - 3, 3, 6, 20);   // vạch xanh
    topC.fillStyle = '#ffd600'; topC.fillRect(x1 - 3, 3, 6, 20);   // vạch vàng
    const fx = clamp((G.x + 1) / 2, 0, 1);         // x>0 (ta thắng) => chấm về vạch xanh
    topC.drawImage(cvBike, x1 - fx * (x1 - x0) - 22, 1);
    if (G.phase === 'pull' || G.phase === 'end') {
      const left = Math.max(0, Math.ceil(G.limit - G.t));
      topC.fillStyle = '#fff'; topC.font = '700 20px system-ui,sans-serif';
      topC.textAlign = 'right'; topC.textBaseline = 'middle';
      topC.fillText(left + 's', 414, 14);
    }
  };

  const visuals = (G, d) => {
    if (fallT >= 0) fallT += d;
    jerkT = Math.max(0, jerkT - d * 3.5);
    flashT = Math.max(0, flashT - d);
    wrongT = Math.max(0, wrongT - d);
    // giật dây => dây căng ngay (SAG_TAUT); thả tay => chùng nhẹ lại (SAG)
    const sagWant = jerkT > 0.05 ? SAG_TAUT : SAG;
    sagCur += (sagWant - sagCur) * Math.min(1, 9 * d);
    if (Math.abs(sagCur - sagBuilt) > 0.006) { sagBuilt = sagCur; buildRope(); }
    const inTut = G.phase === 'tut' || G.phase === 'count';
    const tG = performance.now() / 1000;
    const pulling = G.phase === 'pull';
    // XE của Minh trượt dọc dây: x>0 => xe về phía ta (s>0, màn hình trái, vạch
    // xanh). Mỗi cú giật (kể cả đoạn thử) xe nhích rõ + nghiêng theo lực kéo.
    const lurch = (inTut ? 0.2 : 0.05) * jerkT * k;
    const kz = clamp(G.x * 1.15 * k + lurch, -L * 0.92, L * 0.92);
    strapG.position.set(0, 0, kz);
    if (ropeV) {                                   // xe thật trượt dọc dây theo G.x
      const bw = wlat(0, kz);
      ropeV.group.position.set(bw.x, gy(bw.x, bw.z), bw.z);
      ropeV.group.rotation.y = bikeRY;
      if (ropeV.state) { ropeV.state.x = bw.x; ropeV.state.z = bw.z; }
    }
    // vệt bánh xe: xe trượt >= 0.16m để lại một mạt, mờ dần trong 3.5s
    if ((pulling || inTut) && Math.abs(kz - lastSkidS) > 0.16) {
      lastSkidS = kz;
      for (const q of skids) if (q.life <= 0) {
        q.life = 3.5; q.m.visible = true;
        q.m.position.set(0, 0.057, kz);
        q.m.material.opacity = 0.55;
        break;
      }
    }
    for (const q of skids) if (q.life > 0) {
      q.life -= d;
      if (q.life <= 0) { q.m.visible = false; q.m.material.opacity = 0; continue; }
      q.m.material.opacity = 0.55 * Math.min(1, q.life / 1.2);
    }
    // ta ngả ra sau = rotation.x âm; mỗi cú giật nhún thêm theo jerkT
    // ngả sâu (>0.45rad) làm vai XÔNG ngang qua dây (đo thực tế: slat văng
    // +0.45 khi gx=-0.53) → giới hạn ngả vừa phải, vẫn thấy rõ dáng kéo
    // ngả vừa phải: vai giữ ở lat <= -0.10 (đo bằng gripDebug) để dây chạy
    // NGOÀI bụng; cả hai đội giật chung nhịp theo jerkT
    // đoạn thử: hai đội chỉ CẦM DÂY chờ (công an chưa kéo), mỗi lần bấm đúng
    // thì cả sân giật một cái cho người chơi thấy "bấm = kéo được ngay"
    const ourLean = inTut ? -(0.10 + 0.22 * jerkT)
      : pulling ? -(0.16 + 0.08 * clamp(G.combo / 8, 0, 1)) - 0.08 * jerkT : 0;
    const oppLean = inTut ? -(0.03 + 0.20 * jerkT)
      : (G.shout.on ? -0.30 : pulling ? -0.18 : -0.05) - (G.shout.on ? 0.10 * jerkT : 0);
    const ourFall = fallT >= 0 && fallSide === 'our';
    const oppFall = fallT >= 0 && fallSide === 'opp';
    for (const p of ours) {
      if (!p || !p.g) continue;
      p.fall = ourFall ? 1 : 0;
      leanOf(p, ourLean, ourFall ? 0.5 : 0, d, tG);
    }
    for (const p of opps) {
      if (!p || !p.g) continue;
      p.fall = oppFall ? 1 : 0;
      leanOf(p, oppLean, oppFall ? 0.4 : 0, d, tG);
    }
    // cả 8 người: gối khuỵu + đầu nghiêng gồng mặt, giật theo jerkT
    crew.forEach((p, i) => tugLegs(p, (pulling || G.shout.on ? 0.16 : 0.10) + 0.05 * jerkT, tG, i));
    // khán giả vỗ tay: hai bàn tay chạm nhau trước ngực theo nhịp
    for (const sp of specs) {
      const cl = Math.max(0, Math.sin(tG * 9 + sp.ph));   // 0 = mở, 1 = chạm
      for (const sd of ['L', 'R']) {
        const ua = sp.B['ua' + sd], la = sp.B['la' + sd], hd = sp.B['hd' + sd], ln = sp.len[sd];
        if (!ua || !la || !hd || !ln) continue;
        const S = ua.getWorldPosition(new T.Vector3());
        const off = (sd === 'R' ? 1 : -1) * (0.015 + 0.05 * (1 - cl));
        const tgt = sp.g.localToWorld(new T.Vector3(0, 1.22 + 0.03 * cl, 0.24));
        tgt.addScaledVector(RW, off);
        ikArm(ua, la, hd, S, tgt, ln[0], ln[1]);
      }
    }
    // Minh (người chơi) cũng ngả + nghiêng theo.rotation.x/z của NHÓM bị game
    // reset mỗi bước (irp interpolation trong main.js) → nghiêng qua xương
    // Hips: write trong addon.frame sống tới render (như IK tay đã chứng minh).
    const pg = ctx.player && ctx.player.group;
    if (pg) {
      const tl = G.phase === 'matchEnd' ? (fallSide === 'our' ? -1.2 : 0) : ourLean;
      const ud = pg.userData;
      if (ud.kcHips === undefined) ud.kcHips = pg.getObjectByName('Hips') || null;
      const hips = ud.kcHips;
      if (hips) {
        if (!ud.kcHipsBase) ud.kcHipsBase = hips.quaternion.clone();
        hips.quaternion.copy(ud.kcHipsBase);
        // delta thế giới = ngả ra sau quanh trục phải + nghiêng về phía dây
        // quanh trục trước (cùng hướng nghiêng với các thành viên trong đội)
        turn(hips, new T.Quaternion().setFromAxisAngle(RW, tl));
        turn(hips, new T.Quaternion().setFromAxisAngle(FW, -ROLM));
      }
      // Minh cũng khuỵu gối + nghiêng đầu như các thành viên khác
      tugLegs({ lgB: ud.kcLegB, lgBase: ud.kcLegBase, fall: ourFall ? 1 : 0 },
        (pulling ? 0.16 : 0.10) + 0.05 * jerkT, tG, 0);
      // hông nghiêng ngang => chân + đầu inherit nghiêng theo; hủy nghiêng cho
      // đùi + đầu (cẳng chân là con của đùi nên thừa hưởng bản hủy của đùi)
      if (ud.kcLegB) {
        const cq = new T.Quaternion().setFromAxisAngle(FW, ROLM);
        const LB = ud.kcLegB;
        if (LB.ulL) turn(LB.ulL, cq);
        if (LB.ulR) turn(LB.ulR, cq);
        if (LB.head) turn(LB.head, cq);
      }
    }
    updPuffs(d);
    drawTop(G);
    elTop.style.display = G.phase === 'matchEnd' ? 'none' : 'block';
    // cửa sổ hẹp: cụm nút VI/?/tạm dừng nằm ngay giữa-top => hạ thanh một hàng
    // xuống dưới để số giây + vạch đích không bị nút che (ở 1280 không chồng)
    elTop.style.top = (window.innerWidth < 1100 ? 54 : 10) + 'px';
    elInstr.style.display = G.phase === 'matchEnd' ? 'none' : 'block';
    elTut.style.display = G.phase === 'tut' ? 'block' : 'none';
    // phím CẦN BẤM tiếp theo: sáng + nhún; phím khác mờ; bấm trùng phím =>
    // phím cần bấm nháy đỏ 0.6s (không phạt); phím vừa bấm đúng: sáng xanh 0.3s
    const nextK = G.lastKey === 'L' ? 'R' : 'L';
    const blinkOn = wrongT > 0 && Math.floor(wrongT * 9) % 2 === 0;
    const bounce = 1 + 0.06 * Math.sin(tG * 9);
    for (const n of ['L', 'R']) {
      const c = caps[n].style;
      if (flashT > 0 && flashKey === n) {
        c.background = '#1fae54'; c.borderColor = '#d6ffe4';
        c.opacity = '1'; c.transform = 'scale(1.1)';
      } else if (blinkOn && n === nextK) {
        c.background = '#c62828'; c.borderColor = '#ff8a80';
        c.opacity = '1'; c.transform = 'scale(1.05)';
      } else if (n === nextK) {
        c.background = '#3949ab'; c.borderColor = '#c5cae9';
        c.opacity = '1'; c.transform = 'scale(' + bounce.toFixed(3) + ')';
      } else {
        c.background = '#1c2646'; c.borderColor = '#54608a';
        c.opacity = '0.4'; c.transform = 'scale(1)';
      }
    }
  };

  const addon = {
    id: 'keoco',
    frame(dtIn) {
      const d = (typeof dtIn === 'number' && dtIn > 0) ? Math.min(dtIn, 1) : 0.016;
      frameT += d;
      // xe chắn sân: quét ngay khi vào trận + 2 lần sau đó (1.2s sau khi story
      // đặt xe, 3.0s lần cuối)
      if (!bikeT0 && frameT > 0.1) { bikeT0 = 1; parkBikes(); }
      if (!bikeT1 && frameT > 1.2) { bikeT1 = 1; parkBikes(); }
      if (!bikeT2 && frameT > 3.0) { bikeT2 = 1; parkBikes(); }
      parkInsts();   // mỗi khung: layer LOD của dressing có thể ghi đè ma trận instance
      clearTraffic();   // mỗi khung: giữ xe chạy ngoài mép sân, không xuyên qua người
      forceStand();   // Minh đứng thẳng kéo co, không ngồi chết ở clip cutscene
      const G = H.G;
      // Esc pause / bảng L (mmmenu cũng set paused): trận đứng im, bảng phím + tỉ số ẩn
      if (paused()) { elInstr.style.display = 'none'; return; }
      const ps = ctx.player && ctx.player.state;
      const dead = !ps || ps.health <= 0, evs = [];
      if (!dead && G.phase !== 'matchEnd') {
        let rem = d;
        while (rem > 1e-6) { const h = Math.min(rem, 1 / 60); evs.push(...drainEvents(G)); stepGame(G, h); evs.push(...drainEvents(G)); rem -= h; }
      }
      freeze();
      evs.push(...drainEvents(G));
      for (const ev of evs) {
        fxEvent(ev);
        if (!dead && opts.onEvent) opts.onEvent(ev, G);
      }
      visuals(G, d);
      gripAll(fallT >= 0.3);   // ngã ngồi bệt cuối cùng: tay nhả khỏi dây
    },
  };
  ctx.addons.push(addon);

  const handle = {
    get G() { return H.G; },
    addon, root,
    replay() {
      H.G = replayGame(H.G);
      resetVisuals();
      return H.G;
    },
    // đo khoảng cách từ mỗi bàn tay tới tâm dây (test studio: < 0.08 m)
    gripDebug() {
      const out = [];
      const one = (who, g) => {
        if (!g) { out.push({ who: who + '?', d: -1 }); return; }
        const P0 = g.position;                                  // nhóm đứng ở lat/s nào
        const glat = (P0.x - O.x) * uz - (P0.z - O.z) * ux;
        const gs = (P0.x - O.x) * ux + (P0.z - O.z) * uz;
        const gz = g.rotation ? +g.rotation.z.toFixed(3) : -9;  // nghiêng về dây bao nhiêu
        const gx = g.rotation ? +g.rotation.x.toFixed(3) : -9;  // ngả ra sau bao nhiêu
        const go = g.rotation ? g.rotation.order : '?';
        for (const sd of ['L', 'R']) {
          const hd = g.getObjectByName('Hand' + sd);
          if (!hd) { out.push({ who: who + sd, d: -1 }); continue; }
          const W = hd.getWorldPosition(new T.Vector3());
          const s = (W.x - O.x) * ux + (W.z - O.z) * uz;
          const R = new T.Vector3(0, ropeY(s), s);
          root.localToWorld(R);
          const e = gsh[who + sd] || {};
          out.push(Object.assign({ who: who + sd, d: +W.distanceTo(R).toFixed(4),
            glat: +glat.toFixed(3), gs: +gs.toFixed(3), gz, gx, go }, e));
        }
      };
      for (const p of crew) one(p && p.who ? p.who : 'P', p && p.g);
      one('Minh', ctx.player && ctx.player.group);
      return out;
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('blur', onBlur);
      const i = ctx.addons.indexOf(addon);
      if (i >= 0) ctx.addons.splice(i, 1);
      if (ctx.freeCam && ctx.freeCam.keoco) ctx.freeCam = null;
      if (root.parent) root.parent.remove(root);
      try { elInstr.remove(); elTop.remove(); } catch (e) { /* ignore */ }
      try { if (actx) actx.close(); } catch (e) { /* ignore */ }
      // Minh + 8 người trở lại tư thế thường (nghiêng/khuỵu kéo co chỉ là hiệu
      // ứng thị giác); nắm đấm bị ẩn, xương bàn tay đã trả scale khi nhả
      try {
        const pg = ctx.player && ctx.player.group;
        if (pg) { pg.rotation.x = 0; pg.rotation.z = 0; kcUnTilt(pg); }
        crewUnPose();
        // chắc chắn: ẩn nắm đấm + trả scale xương bàn tay (phòng hờ dispose
        // lúc đang nắm — thắng/thua/nhả tay đã lo rồi qua gripAll(true))
        for (const p of crew) {
          if (p) fistHide(p);
          if (p && p.hdBase && p.B) for (const sd of ['L', 'R']) {
            const hd = p.B['hd' + sd];
            if (hd && p.hdBase[sd]) hd.scale.copy(p.hdBase[sd]);
          }
        }
        const pg2 = ctx.player && ctx.player.group;
        if (pg2 && pg2.userData && pg2.userData.kcFists) fistHide(pg2.userData.kcFists);
        if (pg2 && pg2.userData.kcHdBase && pg2.userData.kcB) {
          for (const sd of ['L', 'R']) {
            const hd = pg2.userData.kcB['hd' + sd];
            if (hd && pg2.userData.kcHdBase[sd]) hd.scale.copy(pg2.userData.kcHdBase[sd]);
          }
        }
      } catch (e) { /* ignore */ }
      // xe đã chuyển ra sau máy quay: trả về chỗ cũ
      for (const q of parked) { try { q.o.position.copy(q.p); } catch (e) { /* ignore */ } }
      parked.length = 0;
      // XE CỦA MINH: trả về đúng chỗ cũ (VIEC: thắng xong lên đi được, không
      // nhân đôi xe — vẫn là NGUYÊN chiếc instance đó, không clone mới)
      if (ropeV && bikeHome && ropeV.state) {
        try {
          ropeV.state.x = bikeHome.x; ropeV.state.z = bikeHome.z;
          ropeV.state.heading = bikeHome.h;
          ropeV.state.vx = ropeV.state.vz = 0; ropeV.state.speed = 0;
          ropeV.state.y = gy(bikeHome.x, bikeHome.z);
          ropeV.group.position.set(bikeHome.x, ropeV.state.y, bikeHome.z);
          ropeV.group.rotation.y = bikeHome.h;
        } catch (e) { /* ignore */ }
      }
      pinned.clear();   // xe traffic tự đi tiếp sau khi addon rời sân
      // instance instanced đã dịch: slot nào đang giữ ô đỗ thì trả ma trận cũ
      for (const o of instMeshes) {
        try {
          const a = o.instanceMatrix && o.instanceMatrix.array;
          if (a) {
            const e = o.matrixWorld.elements;
            for (let i = 0; i < o.count; i++) {
              const b = i * 16;
              const wx = e[0] * a[b + 12] + e[4] * a[b + 13] + e[8] * a[b + 14] + e[12];
              const wz = e[2] * a[b + 12] + e[6] * a[b + 13] + e[10] * a[b + 14] + e[14];
              for (const q of instFix) {
                if (q.o !== o) continue;
                const dx = wx - q.dp.x, dz = wz - q.dp.z;
                if (dx * dx + dz * dz < 0.16) { o.setMatrixAt(i, q.orig); break; }
              }
            }
          }
          o.frustumCulled = o.__kcFc;
          o.instanceMatrix.needsUpdate = true;
        } catch (e) { /* ignore */ }
      }
      instFix.length = 0;
      for (const g of ropeGeos) g.dispose();
      ropeGeos = [];
      for (const o of disposables) {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { if (m.map && m.map.dispose) m.map.dispose(); m.dispose(); }
      }
      try { ctx.player.camera.snap = true; } catch (e) { /* ignore */ }
    },
  };
  return handle;
}

// ====================== GLUE STORY — type ch1_keoco ======================
// Minh gặp anh Phong lần đầu tại trạm Hàng Da: xe đỗ đè vạch trắng,
// thắng kéo co 4v4 thì được tha xe (thua => đấu lại, không fail nhiệm vụ).
function kcPerson(K, shirt, who) {
  return (K.realPerson && K.realPerson(shirt, who)) || new K.THREE.Group();
}
function kcAt(st, lat, s) {
  return { x: st.ox + st.ux * s + st.uz * lat, z: st.oz + st.uz * s - st.ux * lat };
}
const KC_OURS = [
  { shirt: 0xffb84d, who: 'Béo' },
  { shirt: 0x7fd8ff, who: 'Còi' },
  { shirt: 0x3f6fb0, who: 'Chú bảo vệ' },
];

// chỉ truyền dòng tiếng Anh khi game đang ở tiếng Anh: tiếng Việt không có
// dòng chữ Anh nhỏ dưới chữ to (VIEC round 2, mục 5)
function kcEn(K) {
  try { return !!(K.ctx && K.ctx.state && K.ctx.state.lang === 'en'); } catch (e) { return false; }
}

// xuống xe (nếu đang cưỡi) và trả về XE CỦA MINH để buộc lên dây kéo: chính là
// ctx.startVehicle — cùng một instance, không clone; visuals() giữ vị trí trên
// dây mỗi khung, dispose() trả xe về chỗ cũ nên lên đi được ngay.
function kcGetOff(st, K) {
  const pl = K.ctx && K.ctx.player, ps = pl && pl.state;
  if (ps && !ps.onFoot && ps.vehicle && pl.detachVehicle) pl.detachVehicle();
  const sv = K.ctx && K.ctx.startVehicle;
  return (sv && sv.group && sv.state) ? sv : null;
}

function initKeoco(st, def, spot, K) {
  st.phase = 'kc'; st.talking = false; st.over = false; st.kc = null;
  // tìm dải trống gần điểm hẹn: bán kính to trước, không đứng giữa làn xe
  let pt = null, rad = 2.2;
  for (const r of [3.4, 2.8, 2.2]) {
    for (const md of [30, 70]) {
      try { pt = K.clearSpot(spot.x, spot.z, r, md); } catch (e) { pt = null; }
      if (pt) { rad = r; break; }
    }
    if (pt) break;
  }
  if (!pt) pt = { x: spot.x, z: spot.z, fx: 1, fz: 0 };
  st.ox = pt.x; st.oz = pt.z; st.ux = pt.fx || 1; st.uz = pt.fz || 0;
  st.kk = clamp((rad + 1.1) / 4.3, 0.55, 1);            // sân co khi chỗ hẹp
  const bike = kcGetOff(st, K);
  // người: 3 đội mình (Minh là người chơi) + 4 công an, anh Phong đứng đầu
  const ours = [];
  for (let i = 0; i < KC_OURS.length; i++) {
    const a = kcAt(st, 0, OUR_SLOTS[i + 1] * st.kk);
    const g = K.addProp(kcPerson(K, KC_OURS[i].shirt, KC_OURS[i].who), a.x, a.z);
    if (g && g.rotation) g.rotation.y = Math.atan2(st.ux, st.uz);
    ours.push(g);
  }
  const opps = [];
  for (let i = 0; i < 4; i++) {
    const a = kcAt(st, 0, OPP_SLOTS[i] * st.kk);
    const g = K.addProp(kcPerson(K, K.KIT.copCloth, i === 0 ? 'anh Phong' : ''), a.x, a.z);
    if (g && g.rotation) g.rotation.y = Math.atan2(-st.ux, -st.uz);
    opps.push(g);
  }
  const G = newGame((Math.random() * 1e9) | 0);
  st.kc = { G, handle: null, winT: 0, replayT: 0, done: false };
  if (K.ctx && K.ctx.scene && typeof document !== 'undefined') {
    st.kc.handle = mount(K, {
      O: { x: st.ox, z: st.oz }, u: { x: st.ux, z: st.uz }, G,
      ours, opps, scale: st.kk, bike,
      names: { ours: KC_OURS.map((o) => o.who), opps: ['anh Phong', 'CA2', 'CA3', 'CA4'] },
      onEvent: (ev, g) => kcEvent(st, def, K, ev, g),
    });
    st.kc.G = st.kc.handle.G;
  }
  K.setBeacon([]);
  // mục tiêu nguyên văn VIEC
  K.toast('Kéo xe về vạch xanh: bấm lần lượt ← → ← →, càng nhanh càng khỏe. Thắng 2 trong 3 hiệp.',
    kcEn(K) ? 'Drag the bike to the green line: tap ← → ← → in turn, faster is stronger. Win 2 of 3 rounds.' : '', '#ffd166');
}

function kcEvent(st, def, K, ev, G) {
  const kc = st.kc;
  if (!kc) return;
  if (ev.k === 'shout') {
    // chỉ là cảnh cho đã: công an hét "Hò dô!" dồn mạnh 1s — không cần bấm phím
    try { K.cue('HÒ DÔ!', kcEn(K) ? 'They surge!' : '', '#ff4d6d', 0.9, 0.6); } catch (e) { /* ignore */ }
  } else if (ev.k === 'count') {
    try { K.cue(String(ev.n), kcEn(K) ? '' : '', '#ffd166', 0.9, 0.9); } catch (e) { /* ignore */ }
  } else if (ev.k === 'go') {
    try { K.cue('KÉO!', kcEn(K) ? 'PULL!' : '', '#8aff6a', 1.0, 0.9); } catch (e) { /* ignore */ }
  } else if (ev.k === 'roundEnd') {
    // nguyên văn VIEC
    if (ev.by === 'us') K.toast('Hiệp ' + G.round + ': mình thắng!', kcEn(K) ? 'Round ' + G.round + ': we win!' : '', '#8aff6a');
    else K.toast('Hiệp ' + G.round + ': công an thắng.', kcEn(K) ? 'Round ' + G.round + ': the police win.' : '', '#ff4d6d');
  } else if (ev.k === 'matchEnd') {
    if (ev.us) {
      kc.winT = 2.2;                                    // cho công an ngã ngồi bệt rồi mới thắng
    } else {
      // thua: nguyên văn lời chú bảo vệ, 2s sau đấu lại tại chỗ (DEP)
      K.toast('Chú bảo vệ: "Nghỉ tay một tí rồi kéo lại, xe vẫn còn kia kìa!"',
        kcEn(K) ? 'Security guard: "Take a breather then pull again, the bike is still over there!"' : '', '#ffd166');
      kc.replayT = 2.0;
    }
  }
}

function tickKeoco(h, st, def, K) {
  const kc = st.kc;
  if (!kc) return;
  const G = kc.G;
  if (kc.winT > 0) {
    kc.winT -= h;
    if (kc.winT <= 0 && !kc.done) { kc.done = true; K.succeed('keoco'); return; }
  }
  if (kc.replayT > 0) {                                 // thua: đợi 2s rồi đấu lại tại chỗ
    kc.replayT -= h;
    if (kc.replayT <= 0) {
      kc.replayT = 0;
      const ng = kc.handle ? kc.handle.replay() : replayGame(G);
      if (ng) kc.G = ng;
    }
  }
  if (!kc.handle) {                                     // headless (node smoke): tự chạy lõi
    let rem = h;
    while (rem > 1e-6) { const s = Math.min(rem, 1 / 30); stepGame(G, s); rem -= s; }
    for (const ev of drainEvents(G)) kcEvent(st, def, K, ev, G);
  }
}

function hudKeoco(st, def) {
  // VIEC: MỘT thanh duy nhất ở trên (elTop trong mount) — bỏ mọi thanh/số khác
  return {};
}

function endKeoco(st, def, K) {
  const kc = st.kc;
  st.kc = null;
  if (kc && kc.handle) { try { kc.handle.dispose(); } catch (e) { /* ignore */ } }
}

export const TYPES = {
  ch1_keoco: { init: initKeoco, tick: tickKeoco, hud: hudKeoco, key: () => false, end: endKeoco },
};
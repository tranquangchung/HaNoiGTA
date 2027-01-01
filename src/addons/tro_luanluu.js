// tro_luanluu.js — mini-game ĐÁ LUÂN LƯU TRONG NGÕ (VIEC.md, cuối ch2m9).
// Hai chồng ghế nhựa làm cột gôn, hai trận: Ri Con bắt gôn, rồi Râu Con bắt gôn.
// Mỗi trận Minh đá 5 quả, vào 3 là thắng; thua trận nào đá lại đúng trận đó.
// File này KHÔNG import gì: story_ch2.js nạp động rồi gọi startSet/tick/key/hud/end.
// Headless (st.gs null — smoke test không mount được cảnh) chạy thuần trạng máy
// trên st.ll, điều khiển bằng api.key như một TYPES.key thật.
// Phím chỉ dùng ←/→ (dời tâm ngắm) và Space (GIỮ nạp lực, THẢ đá). Chỉ nuốt
// phím khi trò đang chạy (st.llOn); Escape/Enter/Q trả về cho hệ thống.
// Toạ độ cục bộ của cảnh (goat_scene): gốc là mặt bàn, +Z cục bộ = về phía dãy
// nhà; công thức đổi world w(lx,lz,ly) khớp camTargets trong goat_scene.js.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- lời thoại ----
const LINES_INTRO = [
  { sp: 'Bà Tư', vi: 'Gãy ghế của bà rồi! Minh, ra ngõ đá thắng cả hai thằng cho bà!', en: 'You broke my stool! Minh, go out in the alley and beat them both for me!' },
  { sp: 'Ri Con', vi: 'Tao bắt gôn trước! Vào ba quả thì tao chịu!', en: 'I keep goal first! Score three and I give up!' },
];
// Two shoot-outs, one against each man; `fig` is the figure's name in goat_scene.
const LINE_OVER = { sp: 'Bà Tư', vi: 'Con đá bóng hay đá máy bay đấy?', en: 'Are you kicking a football or an aeroplane?' };
const LINE_CAT = { sp: 'Bà Tư', vi: 'Mèo bắt gôn còn giỏi hơn mày!', en: 'That cat keeps goal better than you do!' };
const KEEPERS = [
  { sp: 'Ri Con', fig: 'ro',
    goal: { sp: 'Ri Con', vi: 'Ăn may thôi! Tại nắng chói mắt tao!', en: 'Pure luck! The sun was in my eyes!' },
    save: { sp: 'Ri Con', vi: 'Bay người chuẩn Rô luôn! Thấy chưa?', en: 'I fly just like Ro! See that?' },
    lose: [{ sp: 'Ri Con', vi: 'Chưa được ba quả! Đá lại đi!', en: 'Not three yet! Go again!' }],
    win: [{ sp: 'Ri Con', vi: 'Thôi tao chịu!', en: 'Fine, I give up!' },
      { sp: 'Râu Con', vi: 'Đến lượt tao! Vào ba quả thì tao cũng chịu!', en: 'My turn! Score three and I give up too!' }] },
  { sp: 'Râu Con', fig: 'm10',
    goal: { sp: 'Râu Con', vi: 'Ơ, tao tưởng mày đá sang bên kia!', en: 'Oh, I thought you were going the other way!' },
    save: { sp: 'Râu Con', vi: 'Đi bộ tao cũng bắt được, chuẩn M10!', en: 'I can save that walking, just like M10!' },
    lose: [{ sp: 'Râu Con', vi: 'Chưa được ba quả! Đá lại đi!', en: 'Not three yet! Go again!' }],
    win: [{ sp: 'Râu Con', vi: 'Thôi tao cũng chịu! Thế ai mới là GOAT?', en: 'Fine, I give up too! So who is the GOAT?' }] },
];
const INSTR = { vi: 'Thủ môn nghiêng bên nào thì đá bên kia · ← → ngắm · GIỮ Space, thả ở vạch xanh', en: 'Shoot away from the side the keeper leans to · ←/→ aim · HOLD Space, release in the green' };

// offset xương tay (cùng shape với wantOff trong goat_scene.js)
const ARMS_DIVE = [[-1.5, 0, 1.0], [-1.5, 0, -1.0], [-0.4, 0, 0.4], [-0.4, 0, -0.4]];
const ARMS_FAN = [[-2.2, 0, 0.25], [-2.2, 0, -0.25], [-0.3, 0, 0], [-0.3, 0, 0]];
const ARMS_KEEP = [[0, 0, 1.2], [0, 0, -1.2], [0.15, 0, 0.3], [0.15, 0, -0.3]]; // dang tay sẵn sàng

const GOAL_HALF = 1.95;   // nửa khung thành ~3,9 m bề rộng (cột = chồng ghế)
const RISE_T = 0.5;       // lực đổi từ 0→1 trong bao nhiêu giây (thang tam giác)
const KEEP_T = 0.3;       // quá lâu không thấy tín hiệu Space → tự thả (giây, giờ sim)
const FLY_T = 0.62;       // thời gian bóng bay (s)
const RES_T = 1.6;        // thời gian hiện kết quả mỗi quả (s)
const TALK_T = 0.6;       // sau mấy giây pha kết quả mới mở hộp thoại
const AIM_SPD = 1.7;      // tốc độ dời tâm ngắm khi giữ phím (sanby/giây)

// ngẫu nhiên tất định theo (đợt đá, quả thứ mấy) — cùng set+kick cho cùng một
// hướng nghiêng của thủ môn, cùng giờ mèo qua, cùng độ xoáy bóng (CHUNG_TRO).
function seedKick(L) {
  const rnd = mulberry32(L.set * 977 + L.kick * 131 + 17);
  L.leanSide = rnd() < 0.5 ? -1 : 1;       // thủ môn nghiêng về phía nào (±1)
  L.leanAt = 1.0 + rnd() * 1.6;            // giờ thủ môn nghiêng người (trong pha ngắm)
  L.curve = (rnd() - 0.5) * 0.5;           // bóng bay cong nhẹ (xoáy)
  L.broom = L.kick >= 4;                   // từ quả 4: thủ môn cầm chổi — với xa hơn
  L.cat = null;
  if (L.kick >= 4 && rnd() < 0.75) {
    const from = rnd() < 0.5 ? -1 : 1;
    L.cat = { t0: 0.8 + rnd() * 1.6, from: from, v: 0.7 + rnd() * 0.4, lat: null, done: false };
  }
  L.prop = Math.floor(rnd() * 3);          // quả đá quá mạnh sẽ trúng vật này
  L.midRes = '';
}

// hỏi va chạm toạ độ world tại điểm cục bộ (lx,lz) bán kính r — cục bộ→world
// khớp công thức w() của goat_scene (sp.yaw, +Z cục bộ = về phía hồ).
function probe(L, K, lx, lz, r) {
  try {
    const c = K.ctx && K.ctx.city;
    const gs = L.gs;
    if (!c || !c.colliders || !c.colliders.query || !gs) return true;
    const cY = Math.cos(gs.sp.yaw), sY = Math.sin(gs.sp.yaw);
    const wx = gs.sp.x + lx * cY + lz * sY, wz = gs.sp.z - lx * sY + lz * cY;
    // hồ Gươm (LAYOUT.lake trong 00_const.js): không kê sân giữa mặt hồ
    const hx = wx / 250, hz = wz / 210;
    if (hx * hx + hz * hz < 1.0) return false;
    const hits = c.colliders.query(wx, wz, r + 0.6) || [];
    for (const b of hits) {
      if (!b || b.maxy < 0.4) continue;
      const dx = Math.max(b.minx - wx, 0, wx - b.maxx);
      const dz = Math.max(b.minz - wz, 0, wz - b.maxz);
      if (dx * dx + dz * dz < r * r) return false;
    }
  } catch (e) { /* không có dữ liệu va chạm: coi như trống */ }
  return true;
}

// VIEC vòng 2 #1: probe collider không thấy mesh ngõ (trụ nhà, xe máy) nên camera
// cũ xuyên trụ. pickCam raycast từ từng candidate tới 5 điểm chính (giữa gôn,
// hai cột, ngực Minh, bóng) vào mesh city — bỏ nhóm người + sân khấu — và chọn
// candidate ít tia bị chắn nhất; đồng điểm thì điểm collider cao hơn thắng.
function pickCam(L, K, cands) {
  const ctx = K.ctx, THREE = K.THREE, gs = L.gs;
  if (!cands.length || !ctx || !ctx.scene || !gs || !THREE || !THREE.Raycaster) return cands[0] || null;
  const skip = [ctx.crowd && ctx.crowd.group, ctx.player && ctx.player.group, gs.root];
  const objs = ctx.scene.children.filter((o) => skip.indexOf(o) < 0);
  if (!objs.length) return cands[0];
  const sp = gs.sp, cY = Math.cos(sp.yaw), sY = Math.sin(sp.yaw);
  const w = (lx, lz, ly) => [sp.x + lx * cY + lz * sY, gs.gy + (ly || 0), sp.z - lx * sY + lz * cY];
  const rc = new THREE.Raycaster();
  rc.camera = ctx.camera || null;               // sprite trong cảnh cần camera để raycast
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vd = new THREE.Vector3();
  // Đếm tia bị chắn từ một chỗ đặt máy: 5 điểm chính nặng gấp ba, mép khung hình
  // (hai bên gôn và hai bên Minh) để không lọt mảng tường hay cột vào nửa màn.
  const look = (c, C, cap = 99) => {
    const s = c.side, n = c.n, G = c.G, M = c.M;
    const tgt = [[w(G[0], G[1], 0.8), 3],
      [w(G[0] + s[0] * GOAL_HALF, G[1] + s[1] * GOAL_HALF, 0.5), 3],
      [w(G[0] - s[0] * GOAL_HALF, G[1] - s[1] * GOAL_HALF, 0.5), 3],
      [w(M[0], M[1], 1.2), 3], [w(c.S[0], c.S[1], 0.2), 3]];
    for (const e of [-1, 1]) {
      tgt.push([w(G[0] + s[0] * e * 2.9, G[1] + s[1] * e * 2.9, 1.0), 2]);
      tgt.push([w(M[0] + n[0] + s[0] * e * 2.1, M[1] + n[1] + s[1] * e * 2.1, 0.9), 2]);
      tgt.push([w(M[0] - n[0] * 1.5 + s[0] * e * 1.4, M[1] - n[1] * 1.5 + s[1] * e * 1.4, 1.6), 1]);
    }
    const cp = w(C[0], C[1], 2.2);
    let bad = 0;
    for (const [t, k] of tgt) {
      if (bad > cap) break;
      va.set(cp[0], cp[1], cp[2]);
      const dist = va.distanceTo(vb.set(t[0], t[1], t[2]));
      vd.set(t[0] - cp[0], t[1] - cp[1], t[2] - cp[2]).normalize();
      rc.set(va, vd);
      rc.far = Math.max(dist - 0.35, 0.1);
      try { if (rc.intersectObjects(objs, true).length) bad += k; } catch (e) { /* mesh lạ: bỏ qua tia này */ }
    }
    return bad;
  };
  let best = null;
  const top = [];
  // tia vào cả thành phố rất đắt: gặp chỗ thoáng hẳn là lấy luôn, chỗ tệ thì bỏ giữa chừng
  let cap = 99;
  for (const c of cands) { c.rbad = look(c, c.C, cap); if (c.rbad === 0) return c; if (c.rbad < cap) cap = c.rbad; top.push(c); if (top.length >= 8 && cap <= 2) break; }
  top.sort((a, b) => a.rbad - b.rbad || b.score - a.score);
  best = top[0];
  // Vẫn vướng: thử dời máy quay (gần hơn, bớt lệch hoặc lệch nhiều hơn) ở vài hướng đầu bảng.
  for (const c of top.slice(0, 2)) {
    if (best.rbad === 0) break;
    for (const [back, off] of [[4.6, 2.8], [3.8, 2.4], [5.4, 1.4]]) {
      const C = [c.M[0] - c.n[0] * back - c.side[0] * off, c.M[1] - c.n[1] * back - c.side[1] * off];
      const b = look(c, C, best.rbad);
      if (b < best.rbad) { best = Object.assign({}, c, { C, rbad: b }); if (b === 0) break; }
    }
  }
  return best;
}

// ---- phím vật lý: main.js không chuyển keyup xuống addon nên trò tự nghe DOM
// (kiểu danfolk_kite.js). story.js bỏ phím repeat nên LU.key chỉ thấy phím mới;
// còn giữ-phím-nhìn-cháy thì theo Set `held` do keydown/keyup/blur nuôi.
function installDom(L, st, K) {
  const held = new Set();
  L.dom = true; L.held = held;
  const on = () => st.llOn && st.ll === L;
  const kd = (e) => {
    if (!on()) return;
    const c = e.code;
    if (c !== 'Space' && c !== 'ArrowLeft' && c !== 'ArrowRight' && c !== 'ArrowUp' && c !== 'ArrowDown') return;
    const ctx = K.ctx;
    if (ctx && ctx.state && ctx.state.paused) return;   // đang thoại: không ăn phím
    if (c === 'Space') {
      if (!held.has('Space')) LU.charge(L);
      L.lastSpaceT = L.time;                            // tín hiệu giữ (kể cả repeat)
    }
    held.add(c);
  };
  const ku = (e) => {
    held.delete(e.code);
    if (e.code === 'Space' && on() && L.phase === 'power') LU.release(L, K);
  };
  const bl = () => held.clear();
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  window.addEventListener('blur', bl);
  L._dom = { kd: kd, ku: ku, bl: bl };
}
function removeDom(L) {
  if (!L.dom) return;
  L.dom = false;
  if (L.held) L.held.clear();
  const d = L._dom;
  L._dom = null;
  if (d && typeof window !== 'undefined' && window.removeEventListener) {
    window.removeEventListener('keydown', d.kd);
    window.removeEventListener('keyup', d.ku);
    window.removeEventListener('blur', d.bl);
  }
}

// ---- dựng công trình phụ trong ngõ (chỉ khi có cảnh goat_scene) ----
// Chọn hướng đá: từ bàn qua vị trí Minh, xoay vài góc thử — chỗ nào thông
// (không collider, cách bàn ≥3,2 m) thì đặt khung dép ở đó; không tìm được thì
// dùng phương án thông nhiều nhất. Mọi mesh nằm trong một group duy nhất để
// removeAll + dispose lúc kết thúc (~24 draw call, không tạo object mỗi khung).
function setupScene(L, K, st) {
  const H = L.gs, THREE = K.THREE;
  const sp = H.sp, gy = H.gy;
  const cY = Math.cos(sp.yaw), sY = Math.sin(sp.yaw);
  const w = (lx, lz, ly) => [sp.x + lx * cY + lz * sY, gy + (ly || 0), sp.z - lx * sY + lz * cY];
  const ml = (H.minh && H.minh.local) || [2.05, 0.8];
  const mn = Math.hypot(ml[0], ml[1]) || 1;
  const ux = ml[0] / mn, uz = ml[1] / mn;
  const phi0 = Math.atan2(ux, uz);
  const cands = [];
  const tryDir = (mx, mz, nx, nz) => {
    const gx = mx + nx * 3.6, gz = mz + nz * 3.6;
    for (const s2 of [1, -1]) {
      const sx = -nz * s2, sz = nx * s2;                // hai phía lệch ngang để thử
      // camera lùi sau Minh ~6 m, lệch ngang 2 m, cao 2,2 m (VIEC vòng 2 #1);
      // phía nào trống hơn do pickCam quyết bằng raycast
      const cand = {
        n: [nx, nz], side: [sx, sz], G: [gx, gz], M: [mx, mz],
        C: [mx - nx * 5.4 - sx * 3.3, mz - nz * 5.4 - sz * 3.3],
        S: [mx + nx * 0.45 + sx * 0.42, mz + nz * 0.45 + sz * 0.42],
      };
      const pts = [
        [gx, gz, 1.25], [mx + nx * 1.2, mz + nz * 1.2, 0.6],
        [mx + nx * 2.4, mz + nz * 2.4, 0.6], [cand.C[0], cand.C[1], 0.5],
        [cand.C[0] + (gx - cand.C[0]) * 0.35, cand.C[1] + (gz - cand.C[1]) * 0.35, 0.45],
        [cand.C[0] + (gx - cand.C[0]) * 0.7, cand.C[1] + (gz - cand.C[1]) * 0.7, 0.45],
        [gx + sx * 2.6, gz + sz * 2.6, 0.45], [gx - sx * 2.6, gz - sz * 2.6, 0.45],
        [gx + nx * 1.5, gz + nz * 1.5, 0.5],
      ];
      let score = 0;
      for (const p of pts) if (probe(L, K, p[0], p[1], p[2])) score++;
      cand.score = score;
      cands.push(cand);
    }
  };
  // Góc quán trà chật (tường, bàn, cột): cả hội kéo ra khoảng vỉa hè trống gần
  // nhất để đá; không có chỗ nào thì đá ngay cạnh bàn như cũ.
  const seen = [];
  if (K.clearSpot) for (const [ox, oz] of [[0, 0], [22, 0], [-22, 0], [0, 22], [0, -22]]) {
    let cs = null;
    try { cs = K.clearSpot(sp.x + ox, sp.z + oz, 3.4, 30); } catch (e) { cs = null; }
    if (!cs || seen.some((q) => Math.hypot(q.x - cs.x, q.z - cs.z) < 4)) continue;
    seen.push(cs);
    const dx = cs.x - sp.x, dz = cs.z - sp.z;
    const lx = dx * cY - dz * sY, lz = dx * sY + dz * cY;
    for (let k = 0; k < 8; k++) {
      const nx = Math.sin(k * Math.PI / 4), nz = Math.cos(k * Math.PI / 4);
      tryDir(lx - nx * 1.8, lz - nz * 1.8, nx, nz);
    }
  }
  for (const d of [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5]) {
    const nx = Math.sin(phi0 + d), nz = Math.cos(phi0 + d);
    if (nx * ux + nz * uz >= 0.05) tryDir(ml[0], ml[1], nx, nz);   // không đá ngược về bàn
  }
  cands.sort((a, b) => b.score - a.score);
  cands.length = Math.min(cands.length, 24);
  const t0 = performance.now();
  const lay0 = pickCam(L, K, cands);
  L.pickMs = performance.now() - t0; L.pickBad = lay0 && lay0.rbad;
  const lay = lay0 || { n: [ux, uz], side: [-uz, ux], G: [ml[0] + ux * 3.6, ml[1] + uz * 3.6], M: [ml[0], ml[1]], C: [ml[0] - ux * 5.4 + uz * 2.2, ml[1] - uz * 5.4 - ux * 2.2], S: [ml[0] + ux * 0.45 - uz * 0.42, ml[1] + uz * 0.45 + ux * 0.42], score: 0 };
  L.lay = lay;
  const gx = lay.G[0], gz = lay.G[1], sx = lay.side[0], sz = lay.side[1];

  const lug = new THREE.Group();
  lug.name = 'luuanluu';
  H.root.add(lug);
  L.lug = lug;
  const mat = (col) => new THREE.MeshLambertMaterial({ color: col });
  const box = (bw, bh, bd, m) => new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), m);
  const mRed = mat(0xd9534f), mBlue = mat(0x4a7fb5), mWhite = mat(0xf2f2f2);
  const mChalk = new THREE.MeshBasicMaterial({ color: 0xf6f6f2 });
  // hai cột gôn: mỗi bên một chồng 3 ghế nhựa (~1 m cao), đỏ/xanh xen kẽ
  const posts = [];
  for (const s of [-1, 1]) {
    const px = gx + sx * s * GOAL_HALF, pz = gz + sz * s * GOAL_HALF;
    for (let i = 0; i < 3; i++) {
      const mC = (i + (s > 0 ? 1 : 0)) % 2 ? mBlue : mRed;
      const seat = box(0.44, 0.3, 0.42, mC);
      seat.position.set(px, 0.15 + i * 0.3, pz);
      seat.rotation.y = s * 0.1 + i * 0.08;
      lug.add(seat);
      if (i === 0) posts.push(seat);
      const back = box(0.44, 0.34, 0.05, mC);
      back.position.set(px + lay.n[0] * 0.185, 0.44 + i * 0.3, pz + lay.n[1] * 0.185);
      back.rotation.y = s * 0.1 + i * 0.08;
      lug.add(back);
    }
  }
  // vạch vôi trắng kẻ trên đất nối hai cột gôn
  const chalk = box(GOAL_HALF * 2 + 1.0, 0.02, 0.08, mChalk);
  chalk.position.set(gx, 0.012, gz);
  chalk.rotation.y = Math.atan2(-sz, sx);
  lug.add(chalk);
  // tâm ngắm: đốm sáng viền tối đặt đứng giữa khung thành, quay về phía camera
  const cw = w(lay.C[0], lay.C[1], 2.2);
  const ret = new THREE.Group();
  const rDark = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.24, 20),
    new THREE.MeshBasicMaterial({ color: 0x14181f, side: THREE.DoubleSide }));
  const rLite = new THREE.Mesh(new THREE.CircleGeometry(0.14, 18),
    new THREE.MeshBasicMaterial({ color: 0xffee55, side: THREE.DoubleSide }));
  rLite.position.z = 0.006;
  ret.add(rDark); ret.add(rLite);
  ret.position.set(gx, 0.9, gz);
  // quay mặt về camera: hướng tính bằng world, trừ yaw của root (lug con của root)
  const gwc = w(gx, gz, 0.9);
  ret.rotation.y = Math.atan2(cw[0] - gwc[0], cw[2] - gwc[2]) - sp.yaw;
  lug.add(ret);
  // quả bóng
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mWhite);
  ball.position.set(lay.S[0], 0.11, lay.S[1]);
  lug.add(ball);
  // con mèo ngang qua (dựng tay 3 mesh như mèo của story_ch4 — không phải nhân vật)
  const mCat = mat(0xd9843b);
  const cat = new THREE.Group();
  const cbody = box(0.3, 0.15, 0.12, mCat); cbody.position.y = 0.12; cat.add(cbody);
  const chead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), mCat); chead.position.set(0.17, 0.2, 0); cat.add(chead);
  const ctail = box(0.04, 0.04, 0.16, mat(0xb56a28)); ctail.position.set(-0.18, 0.18, 0); ctail.rotation.x = 0.6; cat.add(ctail);
  cat.position.set(gx - sx * 2.1, 0, gz - sz * 2.1);
  cat.visible = false;
  lug.add(cat);
  // cây chổi thủ môn cầm từ quả 4
  const broom = new THREE.Group();
  const stick = box(0.035, 1.15, 0.035, mat(0x8a5a2b)); stick.position.y = 0.55; broom.add(stick);
  const brush = box(0.2, 0.22, 0.06, mat(0xc9a227)); brush.position.y = 0.06; broom.add(brush);
  broom.rotation.z = 0.3;
  broom.position.set(gx + sx * 0.45, 0, gz + sz * 0.45);
  broom.visible = false;
  lug.add(broom);
  // ba món quá tải phía sau khung thành: biển hiệu / chậu cây / nồi bún
  const props = [];
  const pcol = [0x7d8ea3, 0x9c5b34, 0xb8bfc6];
  for (let i = 0; i < 3; i++) {
    const off = (i - 1) * 1.7;                    // lệch xa: không nằm trong miệng gôn
    const px = gx + lay.n[0] * 1.8 + sx * off, pz = gz + lay.n[1] * 1.8 + sz * off;
    let me;
    if (i === 0) { me = box(0.55, 0.4, 0.05, mat(pcol[0])); me.position.set(px, 0.55, pz); me.rotation.z = 0.18; }
    else if (i === 1) { me = box(0.28, 0.26, 0.28, mat(pcol[1])); me.position.set(px, 0.13, pz); }
    else { me = box(0.32, 0.24, 0.32, mat(pcol[2])); me.position.set(px, 0.12, pz); }
    me.rotation.y = i * 0.4;
    lug.add(me); props.push(me);
  }
  L.meshes = { ball: ball, ret: ret, cat: cat, broom: broom, props: props, posts: posts };

  // This match's keeper goes in goal; the other man and bà Tư stand back on either side.
  const stand = (f) => { f.sit = false; f.chYT = 0; if (f.ch) f.ch.setPose('stand', 0.3); };
  const spotOf = (f) => ({ f: f, x: f.root.position.x, z: f.root.position.z, yaw: f.root.rotation.y, order: f.root.rotation.order });
  const other = L.kp.fig === 'ro' ? H.m10 : H.ro;
  L.keep = H[L.kp.fig];
  L.watch = [other, H.btu];
  L.was = [L.keep, other, H.btu].map(spotOf);
  stand(L.keep); stand(other);
  const b = L.keep.root;
  b.position.set(gx, 0, gz);
  b.rotation.set(0, Math.atan2(lay.M[0] - gx, lay.M[1] - gz), 0);
  b.rotation.order = 'YZX';                      // nghiêng người trong hệ đã quay theo yaw
  L.watch.forEach((f, i) => {
    const s2 = i ? -1 : 1;
    const x = gx + lay.n[0] * 1.6 + sx * s2 * 2.9, z = gz + lay.n[1] * 1.6 + sz * s2 * 2.9;
    f.root.position.set(x, 0, z);
    f.root.rotation.y = Math.atan2(lay.M[0] - x, lay.M[1] - z);
  });
  // camera cao 2,2 m lùi sau lệch ngang Minh, fov 30°: một khung hình thấy
  // cả Minh góc dưới, quả bóng, cả khung thành (~40% ngang màn) và thủ môn giữa
  if (H.applyCam) H.applyCam({ p: cw, l: w(gx, gz, 0.8) });
  const cam3 = K.ctx && K.ctx.camera;
  if (cam3 && cam3.fov != null) {
    if (st.llFov0 == null) st.llFov0 = cam3.fov;
    cam3.fov = 30;
    cam3.updateProjectionMatrix();
  }
  // ghim Minh tại chỗ + quay về phía khung thành
  const mw = w(lay.M[0], lay.M[1], 0), gw = w(gx, gz, 0);
  const pl = K.ctx && K.ctx.player && K.ctx.player.state;
  if (pl && !pl.vehicle) {
    L.pin = { x: pl.x, z: pl.z, h: pl.heading };
    pl.x = mw[0]; pl.z = mw[2];
    pl.heading = Math.atan2(gw[0] - mw[0], gw[2] - mw[2]);
    if (K.ctx.player.camera) K.ctx.player.camera.snap = true;
    L.pinTo = [mw[0], mw[2]];
  }
}

// ---- nạp lực / thả bóng ---------------------------------------------------
function charge(L) {
  if (L.done || L.phase !== 'aim') return;
  L.phase = 'power';
  L.powT = 0;
  L.power = 0;
  L.lastSpaceT = L.time;
}

function release(L, K) {
  if (L.done || L.phase !== 'power') return;
  const lay = L.lay;
  const p = L.power;
  let res;
  if (p < 1 / 3) res = 'save-foot';            // yếu: thủ môn dùng chân chặn
  else if (p > 2 / 3) res = 'over';            // quá mạnh: bay vọt qua đầu
  else {
    res = 'mid';
    // giữa: đọc được cú nghiêng của bà thì đá NGƯỢC lại mới ghi bàn;
    // từ quả 4 bà cầm chổi — với xa hơn nên phải đá ngược thật sắc.
    const reach = L.broom ? 0.45 : 0.15;
    L.midRes = (L.aim * L.lean >= -reach) ? 'save-dive' : 'goal';
  }
  L.res = res;
  L.phase = 'fly';
  if (!lay) { L.flight = { t: 0, res: res, tx: 0, ty: 0.5, tz: 0, arc: 0.3, hit: false }; return; }
  const gx = lay.G[0], gz = lay.G[1], nx = lay.n[0], nz = lay.n[1], sx = lay.side[0], sz = lay.side[1];
  let tx, ty, tz, arc;
  if (res === 'over') { tx = gx + nx * 1.35; tz = gz + nz * 1.35; ty = 1.55; arc = 0.55; }
  else {
    tx = gx + sx * (L.aim * GOAL_HALF); tz = gz + sz * (L.aim * GOAL_HALF);
    ty = res === 'save-foot' ? 0.15 : 0.5;
    arc = 0.3;
  }
  L.flight = { t: 0, res: res, tx: tx, ty: ty, tz: tz, arc: arc, hit: false };
}

// ---- các mảnh nhỏ của vòng chơi ------------------------------------------
function updateCat(L, dt) {
  const c = L.cat;
  if (!c || c.done || L.time < c.t0) return;
  if (c.lat == null) c.lat = c.from * 1.6;
  c.lat -= c.from * c.v * dt;
  if (c.from * c.lat <= -1.6) {
    c.lat = null; c.done = true;
    if (L.meshes) L.meshes.cat.visible = false;
  }
}

function moveBall(L, t) {
  const m = L.meshes, F = L.flight;
  if (!m || !L.lay || !F) return;
  const lay = L.lay, sx = lay.side[0], sz = lay.side[1];
  const bend = L.curve * Math.sin(Math.PI * t);   // bóng xoáy nhẹ cho bay cong
  m.ball.position.set(
    lay.S[0] + (F.tx - lay.S[0]) * t + sx * bend,
    0.11 + (F.ty - 0.11) * t + Math.sin(Math.PI * t) * F.arc,
    lay.S[1] + (F.tz - lay.S[1]) * t + sz * bend);
}

function land(L, K) {
  if (!L.flight || L.flight.hit) return;
  L.flight.hit = true;
  if (L.res === 'mid') {
    const c = L.cat, aimX = L.aim * GOAL_HALF;
    if (c && c.lat != null && Math.abs(c.lat - aimX) < 0.5) L.res = 'cat';
    else L.res = L.midRes;
  }
  if (L.res === 'goal') L.goals++;
  if (L.res === 'over') {
    L.shakeT = 0.45;
    try { if (K.ctx && K.ctx.audio && K.ctx.audio.impact) K.ctx.audio.impact('prop', 6); } catch (e) { /* headless */ }
  }
  if (L.res === 'save-foot' || L.res === 'save-dive' || L.res === 'goal') L.arms = ARMS_DIVE;
}

const RES_TXT = {
  goal: ['VÀOOOO!', 'GOAL!'],
  'save-foot': ['{k} dùng chân chặn!', '{k} blocks with his foot!'],
  'save-dive': ['{k} đổ người bắt được!', '{k} dives and saves!'],
  over: ['Quá mạnh, bóng bay vọt qua đầu {k}!', 'Too strong, it sails right over {k}!'],
  cat: ['Bóng trúng con mèo!', 'The ball hits the cat!'],
};
const resLine = (L) => (L.res === 'over' ? LINE_OVER : L.res === 'cat' ? LINE_CAT : L.res === 'goal' ? L.kp.goal : L.kp.save);

function resultStart(L, K) {
  const res = L.res;
  const txt = (RES_TXT[res] || ['', '']).map((t) => t.replace('{k}', L.kp.sp));
  // "VÀOOOO!" nhỏ hơn một nửa để không che khung thành (VIEC vòng 2 #5)
  if (K.cue) K.cue(txt[0], txt[1], res === 'goal' ? '#8aff6a' : '#ffd166', 1.7, res === 'goal' ? 0.5 : 1);
  // lời thủ môn đi qua hộp thoại chuẩn (có tên + giọng đọc) — mở ở tick khi resT≥TALK_T
  if (res === 'goal') { L.fansT = 0; L.fans = ARMS_FAN; }
  if (res === 'cat') L.catHop = 0;
}

function resultFx(L, dt) {
  const lay = L.lay, m = L.meshes, F = L.flight;
  if (!lay || !m || !F) return;
  const t = L.resT, k = Math.min(1, t / RES_T), res = L.res;
  const ball = m.ball;
  if (res === 'goal') {
    const d = 0.4 + k * 0.9;                     // bóng lăn tiếp ra sau khung thành
    ball.position.set(F.tx + lay.n[0] * d, 0.11, F.tz + lay.n[1] * d);
  } else if (res === 'over') {
    ball.position.set(F.tx, Math.max(0.11, 1.5 - t * t * 4.5), F.tz);
  } else {
    ball.position.set(F.tx + (lay.S[0] - F.tx) * k * 0.5, Math.max(0.11, F.ty - t * t * 1.5), F.tz + (lay.S[1] - F.tz) * k * 0.5);
  }
  if (L.shakeT > 0) {
    L.shakeT -= dt;
    const pr = m.props[L.prop];
    if (pr) pr.rotation.z = (L.prop === 0 ? 0.18 : 0) + Math.sin(t * 42) * 0.14 * Math.max(0, L.shakeT / 0.45);
  }
  if (L.catHop != null) {
    L.catHop += dt;
    m.cat.position.y = Math.sin(Math.min(Math.PI, L.catHop * 6)) * 0.3;
    if (L.catHop > 0.7) { L.catHop = null; m.cat.position.y = 0; }
  }
}

function animateKeeper(L, dt) {
  const b = L.keep;
  if (!b || !L.lay) return;
  const lay = L.lay, lean = L.lean;
  let tz = 0, tsh = 0;
  if (L.phase === 'fly' || L.phase === 'result') {
    if (L.res === 'save-foot') { tz = -lean * 0.35; tsh = lean * 0.22; }
    else if (L.res === 'save-dive' || L.res === 'goal' || L.res === 'cat') { tz = -lean * 0.85; tsh = lean * 0.62; }
  } else if (lean) { tz = -lean * 0.25; tsh = lean * 0.18; }
  else { const s = Math.sin(L.time * 2.3); tsh = s * 0.24; tz = -s * 0.07; }  // lắc qua lắc lại khi chưa nghiêng
  const kk = Math.min(1, dt * 7);
  L.btuZ += (tz - L.btuZ) * kk;
  L.btuSh += (tsh - L.btuSh) * kk;
  b.root.rotation.z = L.btuZ;                    // nghiêng về phía đã đổ (order YZX)
  const gx = lay.G[0], gz = lay.G[1], sx = lay.side[0], sz = lay.side[1];
  b.root.position.set(gx + sx * L.btuSh, 0, gz + sz * L.btuSh);
  const br = m_broom(L);
  if (br) br.position.set(gx + sx * (L.btuSh + 0.42), 0, gz + sz * (L.btuSh + 0.42));
}
function m_broom(L) { return L.meshes && L.meshes.broom; }

function animateFans(L, dt) {
  const H = L.gs;
  if (!H || L.fansT < 0) return;
  L.fansT += dt;
  const u = L.fansT;
  const hop = u < 1.3 ? Math.abs(Math.sin(u * 9)) * 0.22 * (1 - u / 1.6) : 0;
  const w = L.watch || [];
  w.forEach((f, i) => { f.root.position.y = hop * (i ? 0.7 : 1); });
  if (u > 1.6) {
    L.fansT = -1; L.fans = null;
    for (const f of w) f.root.position.y = 0;
  }
}

function moveReticle(L) {
  const m = L.meshes;
  if (!m || !L.lay || !m.ret) return;
  const lay = L.lay, lat = L.aim * GOAL_HALF;
  m.ret.position.set(lay.G[0] + lay.side[0] * lat, 0.9, lay.G[1] + lay.side[1] * lat);
  const s = L.phase === 'power' ? 1.2 + 0.25 * Math.sin(L.time * 14) : 1;
  m.ret.scale.set(s, s, 1);
}

function catMesh(L) {
  const m = L.meshes, c = L.cat;
  if (!m || !c || c.lat == null || !L.lay) return;
  const lay = L.lay;
  m.cat.visible = true;
  // mèo chạy trong miệng gôn, ngồi trước vạch vôi để không bị chồng ghế che
  m.cat.position.set(lay.G[0] + lay.side[0] * c.lat - lay.n[0] * 0.5, m.cat.position.y, lay.G[1] + lay.side[1] * c.lat - lay.n[1] * 0.5);
  m.cat.rotation.y = Math.atan2(c.from * lay.side[1], -c.from * lay.side[0]);
}

// ---- thanh lực DOM: giữa màn hình phía dưới, khoảng 1/3 giữa tô xanh ----
function installBar(L) {
  if (typeof document === 'undefined' || !document.body) return;
  const el = document.createElement('div');
  el.id = 'll-pow';
  el.style.cssText = 'position:fixed;left:50%;bottom:56px;transform:translateX(-50%);width:min(420px,46vw);height:20px;background:rgba(10,14,20,0.72);border:2px solid #e8eef4;border-radius:10px;pointer-events:none;display:none;z-index:60;';
  const zone = document.createElement('div');
  zone.style.cssText = 'position:absolute;left:33.33%;width:33.34%;top:0;bottom:0;background:#3fae5a;';
  const mk = document.createElement('div');
  mk.style.cssText = 'position:absolute;top:-4px;bottom:-4px;width:4px;left:0;background:#fff;border-radius:2px;';
  el.appendChild(zone); el.appendChild(mk);
  document.body.appendChild(el);
  L.bar = el; L.barMk = mk;
}
function updateBar(L) {
  if (!L.bar) return;
  const show = L.phase === 'power';
  L.bar.style.display = show ? 'block' : 'none';
  if (show) L.barMk.style.left = (clamp(L.power, 0, 1) * 100).toFixed(1) + '%';
}
function removeBar(L) {
  if (L.bar && L.bar.parentNode) L.bar.parentNode.removeChild(L.bar);
  L.bar = null; L.barMk = null;
}

function nextKick(L, st, K) {
  // decided already: three in, or too few kicks left to get there
  if (L.kick >= 5 || L.goals >= 3 || L.goals + 5 - L.kick < 3) { endSet(L, st, K); return; }
  L.kick++;
  seedKick(L);
  L.time = 0; L.aim = 0; L.power = 0; L.powT = 0; L.lean = 0;
  L.lastSpaceT = -9; L.arms = ARMS_KEEP; L.fans = null; L.fansT = -1;
  L.res = ''; L.midRes = ''; L.flight = null; L.catHop = null; L.shakeT = 0;
  L.talked = false;
  L.phase = 'aim';
  const m = L.meshes;
  if (m && L.lay) {
    m.ball.position.set(L.lay.S[0], 0.11, L.lay.S[1]);
    if (m.broom) m.broom.visible = L.broom;
    if (m.cat) { m.cat.visible = false; m.cat.position.y = 0; }
    for (let i = 0; i < m.props.length; i++) m.props[i].rotation.z = i === 0 ? 0.18 : 0;
  }
}

function endSet(L, st, K) {
  L.done = true;
  L.phase = 'done';
  const win = L.goals >= 3;
  const after = () => {
    if (win && L.leg < KEEPERS.length - 1) {
      st.llLeg = L.leg + 1; st.llTry = 0;        // beat one: the other man goes in goal
      LU.begin(st, L.def, K);
    } else if (win) {
      st.goatWin = true;
      if (K.succeed) K.succeed();
    } else {
      LU.begin(st, L.def, K);                    // thua: đá lại 5 quả ngay, không cãi lại
    }
  };
  if (K.talk) K.talk(win ? L.kp.win : L.kp.lose, { after: after });
  else after();
}

// ---- vòng khung chính ------------------------------------------------------
function tick(h, st, K) {
  const L = st.ll;
  if (!st.llOn || !L || L.done) return;
  const dt = Math.min(h || 0.016, 0.05);
  L.time += dt;
  const pl = K.ctx && K.ctx.player && K.ctx.player.state;
  if (L.pinTo && pl && !pl.vehicle) { pl.x = L.pinTo[0]; pl.z = L.pinTo[1]; }
  if (L.phase === 'aim' || L.phase === 'power') {
    let dir = 0;
    if (L.held) {
      if (L.held.has('ArrowLeft')) dir -= 1;
      if (L.held.has('ArrowRight')) dir += 1;
    }
    if (dir) L.aim = clamp(L.aim + dir * AIM_SPD * dt, -1, 1);
    if (L.phase === 'aim' && !L.lean && L.time >= L.leanAt) L.lean = L.leanSide;
    updateCat(L, dt);
    if (L.phase === 'power') {
      L.powT += dt;
      const u = (L.powT / RISE_T) % 2;
      L.power = u < 1 ? u : 2 - u;
      if (L.time - L.lastSpaceT > KEEP_T) release(L, K);   // headless/bot: tự thả
    }
  } else if (L.phase === 'fly') {
    const F = L.flight;
    F.t += dt;
    updateCat(L, dt);
    moveBall(L, Math.min(1, F.t / FLY_T));
    if (F.t >= FLY_T) land(L, K);
    if (F.t >= FLY_T + 0.05) { L.phase = 'result'; L.resT = 0; resultStart(L, K); }
  } else if (L.phase === 'result') {
    L.resT += dt;
    resultFx(L, dt);
    // hộp thoại chuẩn cho lời thủ môn: mở trễ chút cho cú đổ người xong rồi tạm dừng
    if (L.resT >= TALK_T && !L.talked) {
      L.talked = true;
      if (K.talk && !L.done) K.talk([resLine(L)]);
    }
    if (L.resT >= RES_T) { nextKick(L, st, K); return; }   // endSet có thể thay st.ll
  }
  updateBar(L);
  if (L.gs) { animateKeeper(L, dt); animateFans(L, dt); moveReticle(L); catMesh(L); }
}

const LU = {
  startSet: function (st, def, K) {
    st.llDef = def;
    st.busy = true;
    const go = () => { st.busy = false; LU.begin(st, def, K); };
    if (K.talk) K.talk(LINES_INTRO, { after: go });
    else go();
  },
  begin: function (st, def, K) {
    if (st.llOn && st.ll) LU.end(st, K);
    st.llSet = (st.llSet || 0) + 1;
    st.llTry = (st.llTry || 0) + 1;
    const leg = st.llLeg || 0;
    const L = {
      def: def, gs: st.gs || null, kick: 1, goals: 0, set: st.llSet, leg: leg, kp: KEEPERS[leg], tries: st.llTry,
      phase: 'aim', time: 0, aim: 0, power: 0, powT: 0, lastSpaceT: -9,
      lean: 0, leanSide: 1, leanAt: 2, curve: 0, broom: false, cat: null, prop: 0,
      flight: null, res: '', midRes: '', resT: 0, fansT: -1, fans: null,
      arms: ARMS_KEEP, catHop: null, shakeT: 0, dom: false, held: null, pin: null,
      pinTo: null, lay: null, lug: null, meshes: null, btuZ: 0, btuSh: 0,
      keep: null, watch: null, was: null, done: false, talked: false, bar: null, barMk: null,
    };
    st.ll = L;
    st.llOn = true;
    seedKick(L);
    if (typeof window !== 'undefined' && window.addEventListener) installDom(L, st, K);
    installBar(L);
    if (L.gs) { try { setupScene(L, K, st); } catch (e) { L.lay = null; console.error('LU setup fail:', e && e.message); } }
    if (!st.llMsg) {
      st.llMsg = true;
      if (K.toast) K.toast(INSTR.vi, INSTR.en, '#8ad3ff');
    }
  },
  tick: tick,
  charge: charge,
  release: release,
  key: function (e, st, K) {
    if (!st.llOn || !st.ll) return false;
    const L = st.ll;
    const fresh = !e.repeat && !e.auto;
    const c = e && e.code;
    if (c === 'ArrowLeft' || c === 'ArrowRight') {
      if (fresh && !L.dom && !L.done) L.aim = clamp(L.aim + (c === 'ArrowLeft' ? -0.12 : 0.12), -1, 1);
      return true;
    }
    if (c === 'Space') {
      const ctx = K.ctx;
      if (ctx && ctx.state && ctx.state.paused) return true;
      L.lastSpaceT = L.time;
      if (fresh) charge(L);
      return true;
    }
    if (c === 'ArrowUp' || c === 'ArrowDown') return true;
    return false;                                        // Enter/Q/E: trả cho hệ thống
  },
  hud: function (st, def, en) {
    const L = st.ll;
    if (!L || L.done) return null;
    const again = L.tries > 1 ? (en ? 'Try ' : 'Đá lại lần ') + (en ? L.tries : L.tries - 1) + ' · ' : '';
    // panel khi đá chỉ hiện 2 dòng này (obj + prog), VIEC vòng 2 #5
    return {
      obj: en ? 'Match ' + (L.leg + 1) + '/2: ' + L.kp.sp + ' in goal. 5 kicks, score 3 to beat him'
        : 'Trận ' + (L.leg + 1) + '/2: ' + L.kp.sp + ' bắt gôn. Đá 5 quả, vào 3 là thắng',
      prog: en ? (again + 'Kick ' + L.kick + '/5 · Scored ' + L.goals + '/3') : (again + 'Quả ' + L.kick + '/5 · Vào ' + L.goals + '/3'),
      bar: L.goals / 3,
    };
  },
  end: function (st, K) {
    const L = st.ll;
    st.llOn = false;
    st.ll = null;
    st.llDef = null;
    if (!L) return;
    L.done = true;
    removeDom(L);
    removeBar(L);
    const cam3 = K.ctx && K.ctx.camera;
    if (cam3 && cam3.fov != null && st.llFov0 != null) {
      cam3.fov = st.llFov0;
      st.llFov0 = null;
      cam3.updateProjectionMatrix();
    }
    const H = L.gs;
    if (H && !H.disposed) {
      for (const w of L.was || []) {                   // everyone back beside the table
        w.f.root.rotation.set(0, w.yaw, 0);
        w.f.root.rotation.order = w.order;
        w.f.root.position.set(w.x, 0, w.z);
      }
      if (H.applyCam && H.cam) H.applyCam(H.cam);
    }
    const pl = K.ctx && K.ctx.player && K.ctx.player.state;
    if (L.pin && pl && !pl.vehicle) { pl.x = L.pin.x; pl.z = L.pin.z; pl.heading = L.pin.h; }
    if (K.ctx && K.ctx.player && K.ctx.player.camera) K.ctx.player.camera.snap = true;
    if (L.lug && H && H.root) {
      H.root.remove(L.lug);
      L.lug.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    }
    L.lug = null;
    L.meshes = null;
  },
};

export { LU };

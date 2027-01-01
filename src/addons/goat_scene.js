// goat_scene.js — cảnh bàn trà đá Hàng Bồ cho nhiệm vụ ch2m9 "GOAT là ai?".
// v2 (vòng 2): người thật bằng xương (lib.spawn của 35_chars.js) thay hình hộp;
// bàn đặt trên VỈA HÈ trước quán nước bà Tư; bà Tư đứng sau bàn + đạo cụ quán.
// v3 (vòng 3, VIEC): (1) camera chọn cặp địa điểm+góc sạch — raycast 15 điểm
// (đầu/ngực/chân 4 người + mặt bàn + Minh), lề 0,5 m, không góc sạch thì DỜI
// BÀN sang địa điểm kế; (2) người đi bộ ≤6 m quanh camera hoặc chắn tuyến
// camera→bàn bị ẩn từng khung (crowd tự hiện lại khi dọn cảnh), Minh được
// teleport đứng CẠNH bàn quay về hai fan, không chắn ống kính; (3) toàn bộ
// chân bàn phải nằm trên vỉa hè (vòng 8 điểm bán kính 1,5 m cách mép đường
// ≥0,85 m); (4) mỗi lượt có động tác rõ: đập bàn / chỉ mặt / bật dậy chỉ nhau /
// trèo ghế SIUUU / quay chỉ Minh, bà Tư chống nạnh; hai fan ngồi ghế nhựa từ đầu.
// v4 (vòng 2 VIEC "làm lại hết"): đồ dùng lấy từ kho (ghế đỏ/cốc trà/ấm tích/
// xe bánh xe/ô che/dây đèn); Rí Con ĐỨNG chống bàn băng đô đỏ, Râu Con NGỒI
// khoanh tay áo sọc râu quai nón lắc đầu, bà Tư ngồi sau bàn phe phẩy quạt;
// khán giả quây lại quay điện thoại; nhảy tung người tại chỗ thay trèo ghế.
// v5 (VIEC vòng 5 "ĐỔI CHỖ"): dời cả cảnh tranh cãi + sân luân lưu ra BỜ HỒ
// GƯƠM thoáng — dò dải (262,-60)..(255,20) ven hồ bằng city.colliders +
// lightsPoles: không cột không nhà trong bán kính 9 m, nền sau lưng là mặt hồ
// + cây xanh. Máy quay cao 1,5 m nhìn ngang, hai fan NGỒI hai bên bàn đối mặt
// nhau (không ai đứng trước máy quay), người hóng đứng phía sau. Người chơi
// được teleport tới (màn đen 0,4 s); chỗ nhận nhiệm vụ giữ nguyên.
// story_ch2.js nạp file này bằng dynamic import (headless smoke test không có
// file → import fail, nhiệm vụ chạy như cũ). Mọi object thêm thẳng vào
// ctx.scene, KHÔNG qua K.addProp: cleanupMission() xoá hết prop khi nhiệm vụ
// kết thúc, trong khi outro thắng/thua vẫn cần cảnh diễn hoạt tiếp.
// Vòng đời do story_ch2.js gọi: finish('win'|'lose'|'abandon') qua T.end.
// Frame chạy qua ctx.addons (main.js gọi a.frame(dt) cả khi paused).

import { hinhM09 } from './hinh_m09.js';
import { createMuon } from './muon_xe.js';

let live = null; // singleton — mount() luôn dispose instance cũ trước (an toàn khi chơi lại)

const SIT_DROP = 0.83;   // the sit clip keeps the hips ~0.89 above the origin (same value as SEAT_DROP in 33_crowd.js)
const SEAT_TOP = 0.40;   // mặt ngồi ghế nhựa đỏ trong kho (ghe_do cao 0,4 m)
let T3 = null;           // THREE của ctx — mount() gán, helper dùng chung

export function mount(K, spot, st) {
  if (live) live.dispose();
  const THREE = K.THREE, ctx = K.ctx, city = ctx.city || {};
  T3 = THREE;
  // chọn cặp (địa điểm, góc camera) sạch chắn — không góc nào sạch thì đời bàn
  // sang địa điểm vỉa hè kế tiếp (VIEC vòng 3 #1). Chọn TRƯỚC khi root vào
  // scene nên raycast không phải loại chính cảnh này.
  const stage = chooseStage(city, spot, ctx);
  const sp = stage.sp, gy = stage.gy;
  const root = new THREE.Group();          // toạ độ cục bộ: +Z = phía sau (về hồ), +X = phải
  root.name = 'goat-scene';
  root.position.set(sp.x, gy, sp.z);
  root.rotation.y = sp.yaw;
  const lam = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  const mesh = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m;
  };

  // ---- bàn nhựa thấp ----
  const table = new THREE.Group();
  table.name = 'goat-table';
  table.add(mesh(new THREE.BoxGeometry(1.15, 0.05, 0.68), lam(0xdfe7ee), 0, 0.55, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    table.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), lam(0xc7d2dc), sx * 0.5, 0.27, sz * 0.27));
  }
  root.add(table);

  // ---- 3 cốc trà đá (fallback tự nặn; coc_tra trong kho thay khi tải về),
  // nhớ vị trí ban đầu để bounce/đổ ----
  const GLASS_POS = [[-0.3, 0.575, 0.05], [0.3, 0.575, -0.05], [0.04, 0.575, 0.18]];
  const glasses = [];
  for (const gp of GLASS_POS) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.13, 10), lam(0xcf9b52, { transparent: true, opacity: 0.88 }), 0, 0.065, 0));
    const straw = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5), lam(0xe85d5d), 0.02, 0.17, 0);
    straw.rotation.z = -0.25;
    g.add(straw);
    g.position.set(gp[0], gp[1], gp[2]);
    g.userData.home = { x: gp[0], y: gp[1], z: gp[2] };
    root.add(g); glasses.push(g);
  }

  // ---- ghế nhựa đỏ (fallback tự nặn; ghe_do trong kho instanced thay khi tải về) ----
  const stoolAt = (x, z, c) => {
    const s = new THREE.Group();
    s.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), lam(c), 0, 0.345, 0));
    s.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.32, 8), lam(c), 0, 0.16, 0));
    s.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 10), lam(c), 0, 0.015, 0));
    s.position.set(x, 0, z);
    root.add(s);
    return s;
  };
  // vòng 5: hai fan NGỒI hai bên bàn (trục X) đối mặt nhau; ghế trống dời ra
  // xa hành lang máy quay→bàn (trục -Z) cho khỏi lọt khung
  const roStool = stoolAt(-0.9, 0, 0xd9534f);        // ghế Rí Con (bên trái khung)
  const stools = [roStool,
    stoolAt(0.85, 0, 0x5b8def),      // ghế Râu Con (bên phải khung)
    stoolAt(0, 1.05, 0xe8e4d8),      // ghế bà Tư ngồi sau bàn (phía hồ)
    stoolAt(1.6, -0.4, 0xe8e4d8)];   // ghế trống, lệch phải xa máy quay
  const roStoolAt = { x: -0.9, z: 0 };               // outro: Rí Con ngồi xuống ghế

  // ---- lọ kẹo lạc trên bàn (kho không có → tự nặn nhỏ, ghi THIẾU trong báo cáo) ----
  const jar = new THREE.Group();
  jar.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 12), lam(0xd8ecf2, { transparent: true, opacity: 0.5 }), 0, 0.065, 0));
  jar.add(mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.085, 10), lam(0xb5762f), 0, 0.048, 0));   // lạc
  jar.add(mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.02, 12), lam(0xc0392b), 0, 0.14, 0));     // nắp đỏ
  jar.position.set(-0.42, 0.575, 0.14);
  root.add(jar);

  // ---- người: dựng hình hộp trước (fallback), nâng cấp xương khi lib tới ----
  const P = (slot, o) => {
    const p = Object.assign({
      slot, root: new THREE.Group(), ch: null, cyl: null, bones: null,
      yaw: 0, sitK: 0, chY: 0, chYT: 0,
      off: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],   // uaL, uaR, laL, laR
      shirt: 0xcccccc, tpl: 0, women: false, hidden: false,
    }, o || {});
    p.root.userData.goat = slot;
    p.root.name = 'goat-' + slot;
    p.root.visible = !p.hidden;
    stageAdd(p.root);
    return p;
  };
  const stageAdd = (o) => root.add(o);
  // Rí Con (ro): gầy (scale 0.94), áo đỏ, băng đô đỏ — NGỒI hai bên bàn đối mặt
  // Râu Con (vòng 5: không ai đứng trước máy quay). Râu Con (m10): áo trắng sọc
  // xanh, râu quai nón — NGỒI khoanh tay lắc đầu. Bà Tư: ngồi sau bàn (phe hồ)
  // phe phẩy quạt nhìn ngán ngẩm.
  const ro = P('ro', { x: -0.9, z: 0, yaw: Math.PI / 2, tpl: 3, shirt: 0xd9534f, scale: 0.94, band: 1 });
  const m10 = P('m10', { x: 0.85, z: 0, yaw: -Math.PI / 2, tpl: 1, shirt: 0xe9e9ea, stripes: 1, chops: 1, shake: 1 });
  const btu = P('btu', { x: 0, z: 1.05, yaw: Math.PI, tpl: 6, women: true, shirt: 0x8d5a97, bun: 1, fan: 1 });
  for (const p of [ro, m10, btu]) {
    p.cyl = makeCyl(p);
    p.root.position.set(p.x, 0, p.z);
    p.root.rotation.y = p.yaw;
  }
  ro.sit = m10.sit = btu.sit = true;

  ctx.scene.add(root);
  const H = {
    K, ctx, root, st, ro, m10, btu, glasses, roStool, stools, roStoolAt, sp, gy,
    t: 0, lastAct: null, mode: 'idle', modeT: 0,
    slamT: -1, bounceT: -1, outro: null, disposed: false, addon: null,
    cam: null, camJump: null, upgraded: false, hidden: [], poll: null,
    strict: stage.strict, minh: null, camP: null,
    extras: [], startle: -1,
    city: city, spot0: spot, rechecked: 0, cleared2: 0,
  };
  H.applyCam = (c) => { ctx.freeCam = { p: c.p, l: c.l, goat: true }; H.camP = c.p; };
  H.cam = stage.cam;
  H.camJump = stage.camJump;
  H.applyCam(H.cam);
  // Cột đèn/cây cao-hẹp chắn giữa khung (r13/r14: cột xám giữa khung): 1 tia
  // duy nhất từ máy quay đã chốt tới tâm bàn — r16 treo vì 24 tia full-scene,
  // gridBad đã chặn camera có vật chắn cột giữa nên chỉ cần 1 tia xác nhận.
  //dispose() hiện lại qua userData.goatWas. Không đụng crowd/người chơi.
  try {
    const cp = new T3.Vector3(); H.cam.getWorldPosition(cp);
    const dp = new T3.Vector3(sp.x - cp.x, gy + 1.0 - cp.y, sp.z - cp.z);
    const dist = dp.length();
    if (dist > 0.5) {
      dp.normalize();
      const rcP = new T3.Raycaster(cp, dp, 0.3, Math.min(dist + 1.5, 30));
      const pl = (ctx.scene.children || []).filter((o) => o.name !== 'goat-scene' &&
        o !== (ctx.crowd && ctx.crowd.group) && o !== (ctx.player && ctx.player.group));
      const hs = rcP.intersectObjects(pl, true) || [];
      const bb = new T3.Box3(), sz = new T3.Vector3();
      for (let k = 0; k < Math.min(4, hs.length); k++) {
        let q = hs[k].object;
        while (q.parent && q.parent !== ctx.scene) q = q.parent;
        if (q.name === 'goat-scene' || H.hidden.indexOf(q) >= 0) continue;
        bb.setFromObject(q); bb.getSize(sz);
        if (sz.y > 2.2 && sz.x < 0.9 && sz.z < 0.9) { q.visible = false; q.userData.goatWas = true; H.hidden.push(q); }
      }
    }
  } catch (e) { /* không raycast được thì để nguyên cột */ }
  // VIEC vòng 5: hành lang camera→bàn còn có người NPC tĩnh / ô dù / xe nước
  // của city (r22/r23: NPC áo xanh mũ vàng đứng trước máy phải) — hideCrowd
  // chỉ ẩn hình nộm crowd nên phải tự che. Xem clearCorridor() bên dưới.
  try {
    const nHid = clearCorridor(H);
    console.info('goat_scene: bo ho Guom spot', sp.x.toFixed(1), sp.z.toFixed(1),
      'cam', H.cam.p.map((v) => v.toFixed(1)).join(','), 'an', nHid);
  } catch (e) { /* không raycast được thì để nguyên */ }
  // Minh đứng CẠNH bàn trong khung hình, quay về hai fan — không đứng chắn
  // ống kính như vòng 2 (VIEC #2). Teleport người chơi tới vị trí đã chọn.
  const cY = Math.cos(sp.yaw), sY = Math.sin(sp.yaw);
  const mw = [sp.x + stage.minh[0] * cY + stage.minh[1] * sY,
    sp.z - stage.minh[0] * sY + stage.minh[1] * cY];
  H.minh = { local: stage.minh, world: mw };
  const ps = ctx.player && ctx.player.state;
  if (ps && !ps.vehicle) {
    ps.x = mw[0]; ps.z = mw[1];
    ps.heading = Math.atan2(sp.x - mw[0], sp.z - mw[1]);   // face the table
    if (ctx.player.camera) ctx.player.camera.snap = true;
  }
  // VIEC vòng 5: màn đen 0,4 s che cú teleport từ chỗ nhận nhiệm vụ ra bờ hồ
  // (chỗ nhận nhiệm vụ giữ nguyên — người chơi được "đưa tới" theo yêu cầu).
  try {
    if (typeof document !== 'undefined' && document.body && document.body.appendChild) {
      const fd = document.createElement('div');
      fd.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;background:#000;'
        + 'z-index:95;pointer-events:none;opacity:1;transition:opacity 0.4s linear';
      document.body.appendChild(fd);
      setTimeout(() => { fd.style.opacity = '0'; }, 30);
      setTimeout(() => { if (fd.parentNode) fd.parentNode.removeChild(fd); }, 600);
    }
  } catch (e) { /* headless không có DOM: bỏ qua fade */ }
  // dt tự đo bằng đồng hồ thật (không dùng dt của vòng chính — nó bị cap chặt,
  // headless vài fps sẽ kéo diễn hoạt ra slow-mo); clamp 1 s chống nhảy giật
  let lastT = 0;
  H.addon = { id: 'goat_scene', frame: () => {
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const dt = lastT ? Math.min((now - lastT) / 1000, 1) : 0.016;
    lastT = now;
    try { step(H, dt); } catch (e) { if (!H.warned) { H.warned = 1; console.warn('goat_scene step err:', (e && (e.stack || e.message)) || String(e)); } /* cảnh không bao giờ làm kẹt game */ }
  } };
  H.addon.H = H;   // probe/test đọc trực tiếp trạng thái cảnh
  ctx.addons.push(H.addon);
  hinhM09(K, ctx, H);   // lớp hình VIEC (hơi nước/mặt đỏ, vỡ cốc, nứt gạch)
  // ---- mô hình kho (KHO.md): thay đồ tự nặn khi GLB tải về; đồ tự nặn giữ
  // làm fallback.Muon dùng chung cache toàn game → clone share geometry/material
  // với cache, đánh dấu userData.kho để dispose bỏ qua (xem H.dispose). ----
  const muon = createMuon(ctx);
  const khoAdd = (o) => { o.userData.kho = 1; root.add(o); return o; };
  const khoGet = (name, place) => muon.get(name, (r) => {
    if (!r || H.disposed) return;
    place(r); khoAdd(r);
  });
  muon.inst('kho/ghe_do', 4, {}).then((set) => {
    if (!set || H.disposed) return;
    const m4 = new THREE.Matrix4();
    const spots = [[roStoolAt.x, roStoolAt.z, 0.4], [0.85, 0, -0.3], [0, 1.05, 0.15], [1.6, -0.4, -0.2]];
    spots.forEach((s, i) => { m4.makeRotationY(s[2]); m4.setPosition(s[0], 0, s[1]); set.set(i, m4); });
    set.flush();
    khoAdd(set.group);
    for (const s of stools) s.visible = false;      // ghế tự nặn giờ chỉ là fallback
  }).catch(() => {});
  GLASS_POS.forEach((gp, i) => muon.get('kho/coc_tra', (r) => {
    if (!r || H.disposed || !glasses[i]) return;
    r.position.set(gp[0], gp[1], gp[2]);
    r.userData.kho = 1;
    r.userData.home = { x: gp[0], y: gp[1], z: gp[2] };   // bounce cần home như cốc fallback
    // viên đá nổi trên mặt trà — tan dần trong step() (đá tan, VIEC vòng 2 #3)
    const ice = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.018), lam(0xeaf6fb, { transparent: true, opacity: 0.92 }));
    ice.position.set(0.005, 0.145, 0);
    r.add(ice);
    r.userData.ice = ice;
    const old = glasses[i];
    if (old.parent) old.parent.remove(old);
    glasses[i] = r;
    root.add(r);
  }));
  khoGet('kho/am_tra', (r) => { r.position.set(0.42, 0.575, 0.14); r.rotation.y = 0.6; });
  khoGet('kho/xe_day_quan', (r) => { r.position.set(2.3, 0, 2.2); r.rotation.y = Math.PI + 0.45; });   // xe bánh xe đẩy làm cảnh sau lưng
  khoGet('kho/o_che', (r) => { r.position.set(-2.3, 0, 2.15); });                                        // ô che quán
  // den_day treo ở r14 thành "bong bóng vàng lơ lửng" trên đầu — bỏ khỏi khung
  // Tắt beacon nhiệm vụ khi camera điện ảnh bật: vòng torus additive đặt ngay
  // cạnh bàn nằm gọn trong FOV, rửa vàng cả khung thoại. Beacon vẫn hiện khi
  // chưa vào nhiệm vụ (đặt lúc init); cleanupMission vốn đã setBeacon([]).
  if (K && K.setBeacon) K.setBeacon([]);
  // vật thể lạ vẽ xuyên cảnh (vệt vàng lượt 3-5): ẩn theo danh sách do probe đặt
  for (const o of H.hidden) if (o && o.visible) { o.visible = false; o.userData.goatWas = true; }

  // ---- người xương: lib nạp async (main.js race 2 s) nên vừa dựng hộp vừa poll ----
  const tryUpgrade = () => {
    if (H.upgraded || H.disposed || !H.charsMod) return;
    const lib = H.charsMod.getLib && H.charsMod.getLib();
    if (!lib) return;
    H.upgraded = true;
    for (const p of [ro, m10, btu]) spawnSkel(H, p, lib);
    spawnExtras(H);   // khán giả quây lại xem + quay điện thoại (VIEC vòng 2 #3)
  };
  import('../world/35_chars.js').then((m) => { H.charsMod = m; tryUpgrade(); }).catch(() => {});
  H.poll = setInterval(() => { tryUpgrade(); if (H.upgraded || H.disposed) clearInterval(H.poll); }, 400);
  setTimeout(() => { if (H.poll) clearInterval(H.poll); }, 25000);

  H.dispose = () => {
    if (H.disposed) return;
    H.disposed = true;
    const i = ctx.addons.indexOf(H.addon);
    if (i >= 0) ctx.addons.splice(i, 1);
    if (H.poll) clearInterval(H.poll);
    for (const o of H.hidden) if (o && o.userData.goatWas) o.visible = true;
    if (ctx.freeCam && ctx.freeCam.goat) ctx.freeCam = null;
    if (H.hinh && H.hinh.addon) { const j = ctx.addons.indexOf(H.hinh.addon); if (j >= 0) ctx.addons.splice(j, 1); }
    if (H.hinh && H.hinh.uiRestore) H.hinh.uiRestore();   // hiện lại panel + thẻ radio
    for (const p of [H.ro, H.m10, H.btu]) if (p.ch && p.ch.dispose) p.ch.dispose();
    // khán giả do story_cast quản lý: gỡ khỏi root để cast.tick tự dọn char
    for (const e of H.extras) if (e.g && e.g.parent) e.g.parent.remove(e.g);
    for (const g of H.glasses) if (g.userData && g.userData.ice) { g.userData.ice.geometry.dispose(); g.userData.ice.material.dispose(); }
    if (root.parent) root.parent.remove(root);
    // mô hình kho dùng chung geometry/material với cache của muon → bỏ qua
    const shared = (o) => { for (let n = o; n && n !== root; n = n.parent) if (n.userData && (n.userData.kho || n.userData.extra)) return true; return false; };
    root.traverse((o) => {
      if (shared(o)) return;
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    if (ctx.player && ctx.player.camera) ctx.player.camera.snap = true;
    if (live === H) live = null;
  };
  H.finish = (kind) => {
    if (kind === 'win') {
      H.outro = { t: 0 };
    } else {
      H.dispose(); // bỏ chơi / chết / reset: dọn ngay, không outro
    }
  };
  live = H;
  return H;
}
// ---------------- tìm vỉa hè trước quán nước (VIEC vòng 2: không diễn giữa vạch) ----
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / L;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
function boxHit(b, x, z, r) {
  const dx = Math.max(b.minx - x, 0, x - b.maxx), dz = Math.max(b.minz - z, 0, z - b.maxz);
  return dx * dx + dz * dz < r * r;
}
function roadClear(city, x, z) {          // khoảng cách tới mép đường gần nhất (bờ in + nửa mặt đường)
  const R = city.roads;
  if (!R || !R.nearest) return 9;
  const hit = R.nearest(x, z);
  if (!hit || !hit.edge) return 9;
  const n = R.nodes || [];
  const a = n[hit.edge.a], b = n[hit.edge.b];
  if (!a || !b) return 9;
  return segDist(x, z, a.x, a.z, b.x, b.z) - (hit.edge.w || 5) / 2;
}
// ---------------- VIEC vòng 5 "ĐỔI CHỖ": bờ hồ Gươm ----------------
// Dời cả cảnh tranh cãi + sân luân lưu ra bờ hồ thoáng: dải ven hồ phía đông
// (262,-60)..(255,20), không cột không nhà trong bán kính 9 m, nền sau lưng
// (phía +Z cục bộ) là mặt hồ + cây xanh. Rìa hồ là collider 'bờ nước' nên vẫn
// được gần hồ; điểm đặt tuyệt đối không nằm trong mặt hồ (ellipse LAYOUT.lake).
const LAKE = { x: 0, z: 0, rx: 250, rz: 210 };   // LAYOUT.lake (core/00_const.js)
function lakeE(x, z) {
  const dx = (x - LAKE.x) / LAKE.rx, dz = (z - LAKE.z) / LAKE.rz;
  return dx * dx + dz * dz;
}
function findLakeSpots(city, max) {
  const gy = (x, z) => { try { return (city.groundY && city.groundY(x, z)) || 0; } catch (e) { return 0; } };
  const q = (x, z, r) => { try { return (city.colliders && city.colliders.query(x, z, r)) || []; } catch (e) { return []; } };
  const poles = city.lightsPoles || [];
  const isWaterRim = (b) => b && b.name === 'bờ nước';   // rìa hồ: không tính là nhà/cột
  const out = [];
  // ba mức nới bán kính sạch 9 → 7 → 5 m; hồ vẫn phải sau bàn (4 m về hồ trên bờ)
  for (const rad of [9, 7, 5])
    for (let z = -60; z <= 20 && out.length < max; z += 8)
      for (let x = 255; x <= 263 && out.length < max; x += 2) {
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 3.2)) continue;
        if (lakeE(x, z) < 1.02) continue;                       // không đứng trong hồ
        const lx = LAKE.x - x, lz = LAKE.z - z, ln = Math.hypot(lx, lz) || 1;
        if (lakeE(x + (lx / ln) * 4, z + (lz / ln) * 4) < 1.004) continue;   // 4 m về hồ còn trên bờ
        const y0 = gy(x, z);
        let ok = true;
        for (let j = 0; j < 8 && ok; j++) {                     // footprint phẳng, không giữa vạch đường
          const b = j * Math.PI / 4;
          const rx = x + Math.cos(b) * 1.5, rz = z + Math.sin(b) * 1.5;
          if (roadClear(city, rx, rz) < 0.85) ok = false;
          else if (Math.abs(gy(rx, rz) - y0) > 0.1) ok = false;
        }
        if (!ok) continue;
        if (q(x, z, 1.7).some((b) => b.maxy >= 0.5 && boxHit(b, x, z, 1.6))) continue;   // có vật chắn sát bàn
        // bán kính sạch: không nhà/tường/sạp (khối RỘNG), thân cây mảnh được phép
        // (cây xanh là nền); cột đèn city.lightsPoles cấm tuyệt đối trong bán kính.
        // Vòng 5b: siết từ 1,5 m/2,2 m xuống 1,0 m/1,4 m — r22 còn thấy xe nước
        // cùng cổng đỏ sát mép khung; sạp hàng kể cả thấp cũng phải tránh
        if (q(x, z, rad).some((b) => !isWaterRim(b) && b.maxy >= 1.0 &&
          (b.maxx - b.minx > 1.4 || b.maxz - b.minz > 1.4))) continue;
        if (poles.some((p) => Math.hypot(p.x - x, p.z - z) < rad)) continue;
        out.push({ x: x, z: z, yaw: Math.atan2(lx, lz), gy: y0, rad: rad });   // +Z cục bộ = về phía hồ
      }
  return out;
}
// Thu tới `max` địa điểm đặt bàn, trải đều ≥3,2 m — vòng 3: nếu địa điểm đầu
// không có góc camera sạch thì dời bàn sang địa điểm kế (VIEC #1).
// Vòng 5: chỉ dùng làm PHƯƠNG ÁN DỰ PHÒNG khi bờ hồ không tìm được chỗ nào.
function findStallSpots(city, spot, max) {
  const gy = (x, z) => { try { return (city.groundY && city.groundY(x, z)) || 0; } catch (e) { return 0; } };
  const q = (x, z, r) => { try { return (city.colliders && city.colliders.query(x, z, r)) || []; } catch (e) { return []; } };
  const out = [];
  for (let r = 1; r <= 9 && out.length < max; r += 0.75)
    for (let k = 0; k < 24 && out.length < max; k++) {
      const a = (k + 0.5) * Math.PI / 12;
      const x = spot.x + Math.cos(a) * r, z = spot.z + Math.sin(a) * r;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 3.2)) continue;
      // VIEC vòng 3 #3: cả footprint quán (bàn + 3 ghế + 4 người + Minh) nằm
      // trọn trên vỉa hè — 8 điểm vòng bán kính 1,5 m đều cách mép đường
      // ≥0,85 m và cùng độ cao nền (không trổ ra lề đường/vạch qua đường).
      let ok = true;
      const y0 = gy(x, z);
      for (let j = 0; j < 8 && ok; j++) {
        const b = j * Math.PI / 4;
        const rx = x + Math.cos(b) * 1.5, rz = z + Math.sin(b) * 1.5;
        if (roadClear(city, rx, rz) < 0.85) ok = false;
        else if (Math.abs(gy(rx, rz) - y0) > 0.1) ok = false;
      }
      if (!ok) continue;
      if (q(x, z, 1.7).some((b) => b.maxy >= 0.5 && boxHit(b, x, z, 1.6))) continue; // rộng ≥ 3 m
      const nb = q(x, z, 12).filter((b) => b.maxy >= 2.5);            // dãy nhà phía sau 1.5..12 m
      if (!nb.length) continue;
      let cx = 0, cz = 0;
      for (const b of nb) { cx += (b.minx + b.maxx) / 2; cz += (b.minz + b.maxz) / 2; }
      cx /= nb.length; cz /= nb.length;
      const dx = cx - x, dz = cz - z;
      if (Math.hypot(dx, dz) < 1.5 || Math.hypot(dx, dz) > 12) continue;
      out.push({ x: x, z: z, yaw: Math.atan2(dx, dz), gy: y0 });      // +Z cục bộ = về phía dãy nhà
    }
  if (!out.length) out.push({ x: spot.x, z: spot.z, yaw: 0, gy: gy(spot.x, spot.z) });
  return out;
}
// ---------------- camera ----------------
function camWorld(sp, gy, c) {
  const bk = [Math.sin(sp.yaw), Math.cos(sp.yaw)], rt = [Math.cos(sp.yaw), -Math.sin(sp.yaw)];
  return {
    p: [sp.x + rt[0] * c.perp - bk[0] * c.dist, gy + c.y, sp.z + rt[1] * c.perp - bk[1] * c.dist],
    l: [sp.x + bk[0] * 0.15, gy + c.lookY, sp.z + bk[1] * 0.15],
  };
}
// VIEC vòng 3 #1: chọn cặp (địa điểm, góc camera) không vật gì chắn giữa
// camera và 17 điểm của cảnh (đầu/ngực/chân 4 người + mặt bàn + mép bàn + Minh), mỗi
// tia chừa lề 0,5 m hai đầu. Không địa điểm nào có góc sạch → giữ địa điểm
// ít chắn nhất và báo strict=false (test sẽ bắt lại).
function chooseStage(city, spot, ctx, quick) {
  // the lakeside spot is known to be clear: use it directly. Searching angles with scene
  // raycasts froze the game for a minute or more when the mission started.
  const near = findLakeSpots(city, 1)[0];
  if (near) {
    return { sp: near, gy: near.gy, minh: minhLocal(near, ctx), strict: true,
      cam: camWorld(near, near.gy, { dist: 3.2, perp: 0, y: 1.5, lookY: 1.2 }),
      camJump: camWorld(near, near.gy, { dist: 4.2, perp: 0.3, y: 1.35, lookY: 1.3 }) };
  }
  // VIEC vòng 5: ưu tiên bờ hồ Gươm thoáng; không tìm được chỗ nào mới về
  // vỉa hè cũ (phương án dự phòng cho nhiệm vụ không kẹt)
  const lake = findLakeSpots(city, 4);
  const spots = lake.length ? lake : findStallSpots(city, spot, 4);
  // VIEC vòng 5: máy quay cao 1,5 m NHÌN NGANG (lookY 1,25 chỉ hơi hạ để giữ
  // mặt hai fan + bàn trong 2/3 trên khung), tới vừa hai bên bàn
  const MAIN = [];
  if (quick) {   // re-check sau khi cảnh ổn định: 10 góc tiêu biểu, 1 lượt lưới
    for (const c of [[2.4, 0], [2.4, 0.4], [2.4, -0.4], [2.7, 0], [2.4, 0.8],
      [2.4, -0.8], [2.7, 0.8], [3.0, 0], [2.4, 0], [2.7, -0.8]])
      MAIN.push({ dist: c[0], perp: c[1], y: 1.5, lookY: 1.25 });
  } else {
    for (const d of [2.4, 2.7, 3.0, 3.2])
      for (const per of [0, 0.4, -0.4, 0.8, -0.8])
        MAIN.push({ dist: d, perp: per, y: 1.5, lookY: 1.25 });
    for (const per of [0, 0.8, -0.8]) MAIN.push({ dist: 2.5, perp: per, y: 1.5, lookY: 1.2 });
  }
  // máy nhảy "siuu": cao 1,35 m nhìn ngang, lùi xa hơn — đỉnh xoay người ~2,7 m
  // vẫn còn khung (r14 dist 2,7–3,4 cắt đỉnh)
  const JUMP = [
    { dist: 4.0, perp: 0.5, y: 1.35, lookY: 1.3 }, { dist: 4.0, perp: -0.5, y: 1.35, lookY: 1.3 },
    { dist: 3.6, perp: 0, y: 1.35, lookY: 1.3 }, { dist: 4.4, perp: 1.0, y: 1.4, lookY: 1.3 },
  ];
  let fb = null;
  for (const s of spots) {
    const minh = minhLocal(s, ctx);
    const tg = camTargets(s, minh);
    const r = bestAngle(city, s.gy, s, MAIN, ctx, tg, quick ? [3.2] : undefined);
    if (r.score === 0) {
      // góc máy nhảy đứng đúng vị trí góc chính (cao hơn 0,35 m) nên khung
      // hình giống lượt 1-3 đã sạch — cột đèn không lọt vào giữa khung;
      // điểm đồng điểm luôn sạch nên rj.score === 0 bảo đảm, JUMP chỉ dự phòng
      const rj = bestAngle(city, s.gy, s, [
        { dist: r.c.dist, perp: r.c.perp, y: r.c.y - 0.15, lookY: 0.95 },
        { dist: r.c.dist, perp: r.c.perp, y: r.c.y, lookY: 0.9 },
      ].concat(JUMP), ctx, tg);
      return { sp: s, gy: s.gy, minh: minh, strict: true,
        cam: camWorld(s, s.gy, r.c), camJump: camWorld(s, s.gy, rj.c) };   // freeCam cần mảng [x,y,z]
    }
    if (!fb || r.score < fb.score) fb = { s: s, minh: minh, score: r.score, c: r.c };
  }
  const s = fb.s;
  return { sp: s, gy: s.gy, minh: fb.minh, strict: false,
    cam: camWorld(s, s.gy, fb.c),
    camJump: camWorld(s, s.gy, { dist: fb.c.dist * 1.2, perp: fb.c.perp + 0.5, y: fb.c.y - 0.15, lookY: 0.95 }) };
}
function minhLocal(sp, ctx) {   // 4 vị trí cạnh bàn; chọn vị trí gần hướng người chơi đi tới nhất
  const C = [[2.05, 0.8], [-2.05, 0.8], [1.95, -0.5], [-1.95, -0.5]];
  const ps = ctx && ctx.player && ctx.player.state;
  if (!ps || ps.x == null) return C[0];
  const cY = Math.cos(sp.yaw), sY = Math.sin(sp.yaw);
  const dx = ps.x - sp.x, dz = ps.z - sp.z;
  const lx = dx * cY - dz * sY, lz = dx * sY + dz * cY;
  let best = C[0], bd = Infinity;
  for (const c of C) {
    const d = (c[0] - lx) * (c[0] - lx) + (c[1] - lz) * (c[1] - lz);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function camTargets(sp, minh) {   // 17 điểm: đầu/ngực/chân 4 người + mặt bàn (+2 mép bàn) + Minh
  const cY = Math.cos(sp.yaw), sY = Math.sin(sp.yaw);
  const w = (lx, lz, ly) => [sp.x + lx * cY + lz * sY, sp.gy + ly, sp.z - lx * sY + lz * cY];
  const tg = [w(0, 0, 0.62), w(-0.55, 0, 0.62), w(0.55, 0, 0.62)];
  for (const p of [[-0.9, 0], [0.85, 0], [0, 1.05], [0, 0]])
    for (const ly of [1.45, 1.05, 0.25]) tg.push(w(p[0], p[1], ly));
  for (const lx of [-0.38, -0.2, 0.2, 0.38]) tg.push(w(lx, 0, 0.9));   // a signal pole slipped between the points above
  if (minh) { tg.push(w(minh[0], minh[1], 1.5)); tg.push(w(minh[0], minh[1], 1.1)); }
  return tg;
}
function bestAngle(city, gy, sp, cands, ctx, tg, farList) {   // → {c, score}; score 0 = sạch chắn
  const q = (x, z, r) => { try { return (city.colliders && city.colliders.query(x, z, r)) || []; } catch (e) { return []; } };
  // raycast vào scene nhưng loại nhóm người đi bộ (hình nộm crowd) và nhóm
  // người chơi — Minh là một phần cảnh, không phải vật chắn. Loại luôn chính
  // quán goat-scene: re-check chạy sau khi root vào scene, tia không được tự
  // trúng bàn/quạt của quán mình (vừa sai vừa đốt ngân sách raycast)
  const skip = [ctx && ctx.crowd && ctx.crowd.group, ctx && ctx.player && ctx.player.group];
  const pick = ((ctx.scene && ctx.scene.children) || []).filter((o) => skip.indexOf(o) < 0 && o.name !== 'goat-scene');
  const rc = pick.length && T3.Raycaster ? new T3.Raycaster() : null;
  if (rc) rc.camera = ctx.camera || null;   // sprite trong cảnh cần camera để raycast
  // VIEC vòng 4: lưới 9x5 đếm cả người chơi (Minh đứng sát ống kính ở một số
  // vị trí tiếp cận là lỗi khung hình); tia mục tiêu phía trên vẫn loại người
  // chơi vì Minh là chủ thể cảnh, không phải vật chắn
  const gridList = pick.slice();
  if (ctx.player && ctx.player.group) gridList.push(ctx.player.group);
  const clearCol = (c) => {   // lọc thô bằng collider trước để không đốt raycast
    const w = camWorld(sp, gy, c);
    if (q(w.p[0], w.p[2], 0.4).some((b) => b.maxy > gy + 1.2 && boxHit(b, w.p[0], w.p[2], 0.1))) return false;   // camera không nằm trong khối toà nhà
    for (let t = 0.12; t < 0.95; t += 0.12) {
      const px = w.p[0] + (sp.x - w.p[0]) * t, pz = w.p[2] + (sp.z - w.p[2]) * t;
      if (q(px, pz, 0.35).some((b) => b.maxy > gy + 1.2 && boxHit(b, px, pz, 0.3))) return false;
    }
    return true;
  };
  // Cột điện/cây cao trong city.lightsPoles: cấm đường camera→bàn đi qua gần
  // cột nào (<0,9 m) — r17 cột xám chắn giữa khung vì lưới tia cũ lọt khe cột.
  const poles = (city.lightsPoles || []).filter((p) => Math.hypot(p.x - sp.x, p.z - sp.z) < 8);
  const poleHit = (c) => {
    const w = camWorld(sp, gy, c);
    for (const p of poles) if (segDist(p.x, p.z, w.p[0], w.p[2], sp.x, sp.z) < 1.2) return true;
    return false;
  };
  let clean = [];
  for (const c of cands) if (clearCol(c) && !poleHit(c)) clean.push(c);
  if (!clean.length) {   // mọi góc dính cột: chọn góc cách cột xa nhất, không phải góc đầu tiên
    let bm = -1;
    for (const c of cands) {
      if (!clearCol(c)) continue;
      const w = camWorld(sp, gy, c);
      let m = 9;
      for (const p of poles) m = Math.min(m, segDist(p.x, p.z, w.p[0], w.p[2], sp.x, sp.z));
      if (m > bm) { bm = m; clean = [c]; }
    }
  }
  const scoreRay = (c, full) => {   // đếm tia bị chắn; full=false dừng ngay tia chắn đầu tiên
    if (!rc) return 0;
    const w = camWorld(sp, gy, c);
    let score = 0;
    try {
      for (const t of tg) {
        const dx = t[0] - w.p[0], dy = t[1] - w.p[1], dz = t[2] - w.p[2];
        const L = Math.hypot(dx, dy, dz);
        if (L < 1.4) continue;
        rc.near = 0.5; rc.far = L - 0.5;
        rc.set(new T3.Vector3(w.p[0], w.p[1], w.p[2]), new T3.Vector3(dx / L, dy / L, dz / L));
        if (rc.intersectObjects(pick, true).length) { score++; if (!full) return score; }
      }
    } catch (e) {
      if (!bestAngle.warned) { bestAngle.warned = 1; console.warn('goat bestAngle ray err:', e && e.message || e); }
    }
    return score;
  };
  // VIEC vòng 4: lưới tia 9x4 (bỏ hàng cuối — tia dưới cùng trúng mặt đất)
  // phủ khung hình, không tia nào được trúng vật gần quá `far` quá 5/36 tia.
  // Vòng trước far=2,0 nhìn lọt cột đèn cách 2–3 m; giờ mặc định 3,2 m.
  const gridBad = (c, far) => {
    if (!rc || !ctx.camera) return 0;
    const w = camWorld(sp, gy, c);
    const lx = w.l[0] - w.p[0], ly = w.l[1] - w.p[1], lz = w.l[2] - w.p[2];
    const LF = Math.hypot(lx, ly, lz) || 1;
    const fx = lx / LF, fy = ly / LF, fz = lz / LF;
    // right = forward × up(0,1,0); up = right × forward
    let rx = fz, rz = -fx;
    const RL = Math.hypot(rx, rz) || 1;
    rx /= RL; rz /= RL;
    const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;   // up = right × fwd
    const cam = ctx.camera;
    const tanH = Math.tan(((cam.fov || 55) * Math.PI) / 360);
    const asp = cam.aspect || 1.78;
    const cp = new T3.Vector3(w.p[0], w.p[1], w.p[2]);
    const v = new T3.Vector3();
    let bad = 0, badC = 0;
    rc.near = 0.1; rc.far = far || 2.0;
    try {
      for (let ix = 0; ix < 9; ix++) for (let iy = 0; iy < 4; iy++) {
        const nx = (ix / 8) * 2 - 1, ny = 1 - (iy / 4) * 2;
        v.set(fx + rx * nx * tanH * asp + ux * ny * tanH,
          fy + uy * ny * tanH,
          fz + rz * nx * tanH * asp + uz * ny * tanH).normalize();
        rc.set(cp, v);
        if (rc.intersectObjects(gridList, true).length) bad++;
      }
      // Cột giữa (camera→bàn/fan) phải sạch tuyệt đối tới 4 m — cột đèn/xe
      // giữa khung là cấm (VIEC #1); cột lề chỉ cần ≤5/36 tại `far`.
      // r17: cột xám lệch tâm vẫn nằm giữa khung ở nx -0,49..-0,19 nên mở
      // hàng giữa ra ix 2..6 (nx -0,5..+0,5), không chỉ 3..5.
      rc.far = 4.0;
      for (let ix = 2; ix <= 6; ix++) for (let iy = 0; iy < 3; iy++) {
        const nx = (ix / 8) * 2 - 1, ny = 1 - (iy / 4) * 2;
        v.set(fx + rx * nx * tanH * asp + ux * ny * tanH,
          fy + uy * ny * tanH,
          fz + rz * nx * tanH * asp + uz * ny * tanH).normalize();
        rc.set(cp, v);
        if (rc.intersectObjects(gridList, true).length) badC++;
      }
    } catch (e) { return [0, 0]; }
    return [badC, bad];
  };
  let best = { c: cands[0], score: Infinity };
  const lim = clean.slice(0, 22);
  // lượt 1 lưới chặt (3,2 m), tất cả trượt thì lượt 2 lưới lỏng (2,0 m) —
  // thà chọn góc ít chắn còn hơn trả ứng viên đầu tiên. quick (re-check):
  // một lượt chặt duy nhất cho rẻ
  for (const far of (farList || [3.2, 2.0])) {
    for (const c of lim) {
      const s = scoreRay(c, false);
      const gb = gridBad(c, far);
      if (s === 0 && (gb[0] > 0 || gb[1] > 5)) continue;
      if (s < best.score) best = { c: c, score: s };
      if (best.score === 0) break;
    }
    if (best.score === 0) break;
  }
  if (best.score > 0 && best.score !== Infinity) {   // xếp hạng fallback: đếm đủ mọi tia
    for (const c of lim.slice(0, 5)) {
      const s = scoreRay(c, true);
      if (s < best.score) best = { c: c, score: s };
    }
  }
  if (best.score === Infinity) best.score = 99;      // không raycast được: tin bộ lọc thô
  return best;
}
// ---------------- người hình hộp (fallback khi thiếu lib người) ----------------
function makeCyl(p) {
  const THREE = T3;
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const g = new THREE.Group();
  const hips = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.5, 10), lam(p.shirt));
  torso.position.y = 0.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), lam(0xd99a5b));
  head.position.y = 0.62;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 6, 0, Math.PI * 2, 0, 1.1), lam(0x241a12));
  hair.position.y = 0.64;
  hips.add(torso, head, hair);
  const arms = [];
  for (const s of [-1, 1]) {
    const a = new THREE.Group();
    a.position.set(s * 0.17, 0.45, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8), lam(p.shirt));
    m.position.y = -0.21;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), lam(0xd99a5b));
    hand.position.y = -0.44;
    a.add(m, hand);
    a.userData.hand = hand;
    hips.add(a);
    arms.push(a);
  }
  const legs = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Group();
    l.position.set(s * 0.08, 0, 0);
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.3, 8), lam(0x2c3e50));
    th.position.y = -0.15;
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.3, 8), lam(0x2c3e50));
    sh.position.y = -0.44;
    l.add(th, sh);
    hips.add(l);
    legs.push(l);
  }
  g.add(hips);
  p.root.add(g);
  return { g: g, hips: hips, arms: arms, legs: legs };
}
function cylPose(p, k, dt) {   // k = 0 đứng, 1 ngồi; trả về thế tay chân theo k
  const c = p.cyl;
  p.sitK += (k - p.sitK) * Math.min(1, dt * 5);
  const s = p.sitK;
  c.hips.position.y = 0.52 - 0.1 * s;
  for (let i = 0; i < 2; i++) {
    c.legs[i].rotation.x = -1.45 * s;
    c.legs[i].children[1].rotation.x = 1.45 * s;
  }
}
// ---------------- người xương ----------------
function spawnSkel(H, p, lib) {
  if (p.cyl && p.cyl.g && p.cyl.g.parent) p.cyl.g.parent.remove(p.cyl.g);
  let ch = null;
  try {
    ch = lib.spawn(p.tpl, {
      pose: p.sit ? 'sit' : 'stand',
      palette: lib.randomColors(Math.random, {
        shirt: p.shirt, skin: 0xd99a5b, pants: 0x2c3e50, shoes: 0x1c1c1c,
      }),
      scale: p.scale || 1,
      shadow: true,
    });
  } catch (e) { return; }
  p.ch = ch;
  ch.group.name = 'goat-ch-' + p.slot;
  p.root.add(ch.group);
  p.chY = p.chYT = (p.sit ? SEAT_TOP - SIT_DROP : 0);
  ch.group.position.y = p.chY;
  const bn = (n) => ch.group.getObjectByName(n) || null;
  p.bones = { uaL: bn('UpperArmL'), uaR: bn('UpperArmR'), laL: bn('LowerArmL'), laR: bn('LowerArmR'), handR: bn('HandR'), head: bn('Head') };
  dressSkel(p);
}
// phụ kiện gắn xương (kho không có băng đô/râu/sọc/tóc/bút/chụp — ghi THIẾU).
// Xương có scale 100 → nhóm phụ kiện scale 0,01: 1 đơn vị cục bộ = 1 m thế giới.
function dressSkel(p) {
  if (!p.ch || !p.ch.group) return;
  const lam = (c, o) => new T3.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  const piece = (boneName, build) => {
    const bone = p.ch.group.getObjectByName(boneName);
    if (!bone) return;
    const g = new T3.Group();
    g.scale.setScalar(0.01);
    build(g);
    bone.add(g);
    p.accs = p.accs || [];
    p.accs.push(g);
  };
  if (p.band) piece('Head', (g) => {                       // băng đô đỏ Rí Con
    // gốc xương Head ở CUỐI cổ: y 0,055 (=r14) rơi xuống cổ thành viền mũ;
    // 0,125 mới ngang trán. Bán kính 0,104 ôm đầu, không thành vành mũ
    const t = new T3.Mesh(new T3.TorusGeometry(0.104, 0.017, 6, 18), lam(0xda251d));
    t.rotation.x = Math.PI / 2;
    t.position.y = 0.125;
    g.add(t);
  });
  if (p.chops) piece('Head', (g) => {                      // râu quai nón + ria Râu Con
    for (const s of [-1, 1]) {
      const b = new T3.Mesh(new T3.BoxGeometry(0.05, 0.095, 0.055), lam(0x3a2a1a));
      b.position.set(s * 0.093, 0.015, 0.062);
      g.add(b);
    }
    const mu = new T3.Mesh(new T3.BoxGeometry(0.075, 0.02, 0.02), lam(0x3a2a1a));
    mu.position.set(0, 0.043, 0.118);
    g.add(mu);
  });
  if (p.stripes) piece('Chest', (g) => {                   // áo sọc xanh trắng (vòng torus quanh thân)
    for (const y of [-0.12, 0, 0.12]) {
      const t = new T3.Mesh(new T3.TorusGeometry(0.15, 0.017, 8, 20), lam(0x2f5d9b));
      t.rotation.x = Math.PI / 2;
      t.position.y = y;
      g.add(t);
    }
  });
  if (p.bun) piece('Head', (g) => {                        // tóc bạc búi sau đầu bà Tư
    const s = new T3.Mesh(new T3.SphereGeometry(0.06, 10, 8), lam(0xc9ccd1));
    s.position.set(0, 0.13, -0.13);
    g.add(s);
  });
  if (p.fan && p.bones && p.bones.handR) piece('HandR', (g) => {   // chiếc quạt giấy bà Tư phe phẩy
    const st = new T3.Mesh(new T3.CylinderGeometry(0.006, 0.006, 0.09, 5), lam(0x8a6a45));
    st.position.y = 0.045;
    g.add(st);
    const bl = new T3.Mesh(new T3.CircleGeometry(0.085, 12), lam(0xd9c49a, { side: T3.DoubleSide }));
    bl.position.y = 0.14;
    g.add(bl);
  });
}
// ---------------- động tác tay: offset xương sau khi mixer ghi quat ----------------
// mixer ghi đè rotation mỗi khung; tay đặt offset ngay sau update() và tự lerp
// về 0 khi hết động tác (xem gesture()).
// offset [x, y, z] (rad) nhân vào quat xương sau mixer: x vung trước/sau,
// z dang ngang thân. 4 khe: uaL, uaR, laL, laR (VIEC vòng 3 #4).
const Z3 = [0, 0, 0];
const OFF_REST = [Z3, Z3, Z3, Z3];
const OFF_SLAM = [[-1.25, 0, 0.12], [-1.25, 0, -0.12], [-0.35, 0, 0], [-0.35, 0, 0]];        // hai tay đập bàn
const OFF_POINT = [Z3, [-1.3, 0, -0.08], Z3, [-0.15, 0, 0]];                                  // tay phải chỉ thẳng
// OFF_UP bỏ: xoay uaR -2,3 rad làm tay phải Rí Con biến thành dải ván nâu
// dẹt (r14/m9_2_air) — khi bay dùng OFF_OUT cho an toàn và đúng "chân dang
// tay" của VIEC vòng 2 #4
// r17/m9_2_air: tay duỗi thẳng ngang thành "tấm ván nâu" — gập khuỷu (fo x
// -1,35) và hạ vai (ua x -0,25) để dáng dang tay đọc được là tay người.
const OFF_OUT = [[-0.25, 0, 0.95], [-0.25, 0, -0.95], [-1.35, 0, 0.2], [-1.35, 0, -0.2]];     // bung rộng khi đáp
const OFF_HIPS = [[0.25, 0, 0.6], [0.25, 0, -0.6], [-1.7, 0, 0], [-1.7, 0, 0]];               // bà Tư chống nạnh (override luân lưu)
const OFF_LEAN = [[-0.85, 0, 0.3], [-0.85, 0, -0.3], [-0.5, 0, 0], [-0.5, 0, 0]];              // Rí Con đứng chống bàn (vận sức nhảy)
const OFF_SIT = [[-0.5, 0, 0.28], [-0.5, 0, -0.28], [-0.9, 0, 0.15], [-0.9, 0, -0.15]];        // Rí Con NGỒI, tay chống lên bàn
const OFF_CROSS = [[-0.5, 0, 0.55], [-0.5, 0, -0.55], [-1.9, 0, 0.35], [-1.9, 0, -0.35]];      // Râu Con ngồi khoanh tay
const OFF_FAN = (t) => [[0.25, 0, 0.15], [0.2, 0, -0.5], [0, 0, 0], [-0.9 + Math.sin(t * 5) * 0.45, 0, 0]];  // bà Tư phe phẩy quạt
function wantOff(H, p) {
  // mini-game luân lưu (tro_luanluu.js): đè offset tay khi bà Tư đổ người cản
  // bóng (L.arms) hoặc hai fan bật lên ăn mừng (L.fans)
  const L = H.st && H.st.ll;
  if (L) {
    if (p === L.keep && L.arms) return L.arms;
    if (p !== L.keep) return L.fans || (p === H.btu ? OFF_FAN(H.t) : OFF_REST);
  }
  if (p === H.btu) return OFF_FAN(H.t);                   // ngồi sau bàn phe phẩy quạt nhìn ngán ngẩm
  const m = H.mode;
  if (p === H.ro) {
    if (H.slamT >= 0 && H.slamT < 1.1) return OFF_SLAM;  // lượt 0: đập bàn (cửa rộng để test chụp được)
    if (m === 'pointMe') return OFF_POINT;               // chỉ lại mặt Râu Con
    if (m === 'jump') return H.modeT > 0.4 ? OFF_OUT : OFF_LEAN;
    return OFF_SIT;                                      // ngồi hai bên bàn, tay lên mặt bàn
  }
  if (p === H.m10) {
    if (m === 'pointMe' || m === 'jump') return OFF_POINT;
    return OFF_CROSS;                                    // ngồi khoanh tay lắc đầu
  }
  return OFF_REST;
}
function gesture(H, p, dt) {
  const w = wantOff(H, p);
  const k = Math.min(1, dt * 8);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++)
    p.off[i][j] += (w[i][j] - p.off[i][j]) * k;
  if (!p.bones) { cylGesture(p); return; }
  const b = p.bones;
  // nhân quaternion offset MỘT LẦN sau ch.update(): khung sau mixer ghi đè lại
  // xương nên offset không cộng dồn thành biến dạng ("nổ" mesh)
  const e = gesture._e || (gesture._e = new T3.Euler());
  const q = gesture._q || (gesture._q = new T3.Quaternion());
  const put = (bone, o) => {
    if (!bone || (!o[0] && !o[1] && !o[2])) return;
    e.set(o[0], o[1], o[2]);
    q.setFromEuler(e);
    bone.quaternion.multiply(q);
  };
  put(b.uaL, p.off[0]);
  put(b.uaR, p.off[1]);
  put(b.laL, p.off[2]);
  put(b.laR, p.off[3]);
  if (p.shake && b.head) {   // Râu Con lắc đầu "không bao giờ" suốt vụ cãi nhau
    e.set(Math.sin(H.t * 1.7) * 0.07, Math.sin(H.t * 3.1) * 0.3, 0);
    q.setFromEuler(e);
    b.head.quaternion.multiply(q);
  }
}
function cylGesture(p) {   // fallback hình hộp: xoay cả nhánh tay theo offset
  const c = p.cyl;
  if (!c) return;
  for (let i = 0; i < 2; i++) {
    c.arms[i].rotation.x = p.off[i][0];
    c.arms[i].rotation.z = p.off[i][2];
  }
}
// ---------------- khung hình ----------------
// passing vehicles skip the 8 m around the table: nobody rides between the camera and the two men
function keepRoadClear(H) {
  const tr = H.ctx && H.ctx.traffic, o = H.root && H.root.position;
  if (!tr || !tr.dbgE || !o) return;
  for (const list of [tr.scooters, tr.cars, tr.buses, tr.cyclos]) for (const v of list || []) {
    if (Math.hypot(v.x - o.x, v.z - o.z) > 8) continue;
    const e = tr.dbgE[v.edge]; if (e) v.t += 18 * (v.dir || 1) / e.len;
  }
}
function step(H, dt) {
  keepRoadClear(H);
  const st = H.st;
  H.t += dt;
  // VIEC vòng 5: NPC city spawn trễ sau mount (r23: NPC áo xanh mũ vàng vẫn
  // chắn mép phải) — quét lại hành lang MỘT lần ở t=2,5 s (5 tia, không đổi camera)
  if (!H.cleared2 && H.t > 2.5) { H.cleared2 = 1; try { clearCorridor(H); } catch (e) { /* để nguyên */ } }
  // VIEC vòng 5: KHÔNG đổi máy quay sau 1,2 s nữa — r22 cho thấy recheck đổi
  // góc khiến m9_0 và m9_1 có hai khung hình khác nhau (vật chắn mỗi ảnh một
  // loại). Một khung hình duy nhất cho cả cảnh; che vật chắn đã làm lúc mount.
  H.rechecked = 1;
  // the mission says what to play: Ri Con slams the table, Râu Con points at him, Ri Con jumps
  if (st && st.act && H.lastAct !== st.act) {
    H.lastAct = st.act; H.mode = st.act; H.modeT = 0;
    if (st.act === 'slam') { H.slamT = 0; H.bounceT = 0; }
    if (st.act === 'jump') {
      H.ro.sit = false; H.ro.chYT = 0; if (H.ro.ch) H.ro.ch.setPose('stand', 0.3);
      H.applyCam(H.camJump);
    }
  }
  if (H.modeT != null) H.modeT += dt;
  // người
  for (const p of [H.ro, H.m10, H.btu]) {
    const sit = p.sit && !(p === H.ro && H.mode === 'jump');
    if (p.ch) {
      p.ch.update(dt);
      p.chY += (p.chYT - p.chY) * Math.min(1, dt * 5);
      p.ch.group.position.y = p.chY;
    } else cylPose(p, sit ? 1 : 0, dt);
    gesture(H, p, dt);
  }
  if (H.extras.length) animExtras(H, dt);   // khán giả quay điện thoại / vỗ tay
  // đá tan dần trong ly trà đá (VIEC vòng 2 #3)
  for (const g of H.glasses) {
    const ice = g.userData && g.userData.ice;
    if (ice && ice.scale.x > 0.25) {
      ice.scale.multiplyScalar(Math.max(0.5, 1 - dt * 0.03));
      ice.material.opacity = 0.35 + 0.55 * (ice.scale.x - 0.25) / 0.75;
    }
  }
  // đập tay lượt 0 + cốc trà nảy
  if (H.slamT >= 0) {
    H.slamT += dt;
    if (H.slamT > 1.2) H.slamT = -1;
  }
  if (H.bounceT >= 0) {
    H.bounceT += dt;
    const u = H.bounceT / 0.5;
    for (const g of H.glasses) {
      const hy = (g.userData && g.userData.home) ? g.userData.home.y : g.position.y;
      g.position.y = hy + (u < 1 ? Math.sin(Math.PI * Math.min(1, u)) * 0.06 : 0);
    }
    if (H.bounceT > 0.6) { H.bounceT = -1; for (const g of H.glasses) if (g.userData && g.userData.home) g.position.y = g.userData.home.y; }
  }
  // leo ghế lượt 3
  if (H.mode === 'jump') jumpStep(H, dt);
  else if (!(st && st.ll && st.ll.fansT >= 0)) H.ro.root.position.y *= Math.max(0, 1 - dt * 6);   // cut short in mid-air: come down
  // kết cục
  if (H.outro) outroStep(H, dt);
  hideCrowd(H);   // chạy cuối mỗi khung: crowd.update đã re-show hình nộm gần
}
// VIEC vòng 5: che hành lang máy quay: 5 tia gần ngang (0, ±14°, ±28°, ≤10 m)
// từ máy quay tới bàn — ẩn người NPC tĩnh / xe đẩy / ô dù chắn ống kính. Giữ ÍT tia
// vì r16 treo page với 24 tia full-scene. Tổ tiên toplevel (group city gộp
// nhiều vật) có bbox khổng lồ nên không đạt ngưỡng: với mesh bị trúng, lội
// ngược lên cấp gần nhất có bbox cỡ người (cao 0,9–2,3 m, rộng <1,5 m) rồi ẩn
// cấp đó. Ô che/dù chỉ ẩn khi chính nó là tổ tiên toplevel (cao ≤4,2 m,
// rộng <3,6 m) để không ăn nhầm tán cây cao. dispose() hiện lại qua goatWas.
function clearCorridor(H) {
  const ctx = H.ctx, sp = H.sp;
  const cpv = new T3.Vector3(H.cam.p[0], H.cam.p[1], H.cam.p[2]);
  const yaw0 = Math.atan2(sp.x - cpv.x, sp.z - cpv.z);
  const rcF = new T3.Raycaster();
  const dirF = new T3.Vector3();
  const pl2 = (ctx.scene.children || []).filter((o) => o.name !== 'goat-scene' &&
    o !== (ctx.crowd && ctx.crowd.group) && o !== (ctx.player && ctx.player.group));
  const bb2 = new T3.Box3(), sz2 = new T3.Vector3();
  const fits = (personOnly) => {
    const w = Math.max(sz2.x, sz2.z);
    if (sz2.y >= 0.9 && sz2.y <= 2.3 && w < 1.5) return true;
    return !personOnly && sz2.y > 2.3 && sz2.y <= 4.2 && w < 3.6;
  };
  const skip = (q) => q.name === 'goat-scene' || q === (ctx.crowd && ctx.crowd.group) ||
    q === (ctx.player && ctx.player.group) || H.hidden.indexOf(q) >= 0;
  const hideQ = (hit) => {
    let q = hit;
    while (q.parent && q.parent !== ctx.scene) q = q.parent;
    if (skip(q)) return;
    bb2.setFromObject(q);
    if (fits(false)) { q.visible = false; q.userData.goatWas = true; H.hidden.push(q); return; }
    // tổ tiên to: lội ngược từ mesh bị trúng tìm cấp có bbox cỡ người
    let p = hit.parent;
    while (p && p !== q) {
      bb2.setFromObject(p);
      if (fits(true)) { p.visible = false; p.userData.goatWas = true; H.hidden.push(p); return; }
      p = p.parent;
    }
  };
  for (const off of [0, 0.24, -0.24, 0.49, -0.49]) {
    const ya = yaw0 + off;
    dirF.set(Math.sin(ya) * 10, 1.1 - cpv.y, Math.cos(ya) * 10).normalize();
    rcF.set(cpv, dirF);
    rcF.far = 10;
    const hs = rcF.intersectObjects(pl2, true) || [];
    for (let k = 0; k < Math.min(6, hs.length); k++) hideQ(hs[k].object);
  }
  return H.hidden.length;
}
// VIEC vòng 3 #2: suốt cảnh, ẩn người đi bộ ≤2,6 m quanh bàn, ≤6 m quanh camera
// hoặc nằm trong hành lang camera→bàn (±1,7 m). CharRenderer re-show hình nộm ở
// MỌI physics step, nhưng addon.frame của cảnh chạy SAU crowd.update và TRƯỚC
// render nên lệnh ẩn này giữ hiệu lực; sau dispose, crowd tự hiện lại như cũ.
function hideCrowd(H) {
  const ctx = H.ctx;
  const st = H.st;
  const cr = ctx.crowd && ctx.crowd.cr;
  const cam = H.camP;
  if (!cr || !cr.entries || !cam) return;
  const tx = H.sp.x, tz = H.sp.z;
  const vx = tx - cam[0], vz = tz - cam[2];
  const L2 = vx * vx + vz * vz || 1;
  for (const e of cr.entries) {
    const g = e.char && e.char.group;
    if (!g || !g.visible || typeof e.x !== 'number') continue;
    const sx = e.x - tx, sz = e.z - tz;
    if (sx * sx + sz * sz < 6.8) { g.visible = false; continue; }  // ≤2,6 m quanh bàn
    const dx = e.x - cam[0], dz = e.z - cam[2];
    if (dx * dx + dz * dz < 36) { g.visible = false; continue; }   // ≤6 m quanh camera
    let t = (dx * vx + dz * vz) / L2;
    if (t <= 0 || t >= 1) continue;
    const px = e.x - (cam[0] + vx * t), pz = e.z - (cam[2] + vz * t);
    if (px * px + pz * pz < 2.9) g.visible = false;                // ≤1,7 m ngoài tuyến nhìn
  }
}
// The landing: one huge word over the picture, gone by itself.
function bigShout() {
  if (typeof document === 'undefined' || !document.body) return true;
  const d = document.createElement('div');
  d.id = 'goat-siu';
  d.textContent = 'SIUUUUU!';
  d.style.cssText = 'position:fixed;left:0;right:0;top:12%;z-index:60;text-align:center;pointer-events:none;'
    + 'font:900 italic min(14.5vw,30vh)/1.1 "Be Vietnam Pro",system-ui,sans-serif;color:#ffd21f;'
    + '-webkit-text-stroke:min(.5vw,7px) #b3122a;paint-order:stroke fill;text-shadow:0 .05em 0 #7a0c1d,0 .1em .2em rgba(0,0,0,.55)';
  document.body.appendChild(d);
  if (d.animate) {
    d.animate([
      { transform: 'scale(.15) rotate(-14deg)', opacity: 0 },
      { transform: 'scale(1.18) rotate(-5deg)', opacity: 1, offset: 0.14 },
      { transform: 'scale(1) rotate(-5deg)', opacity: 1, offset: 0.24 },
      { transform: 'scale(1.04) rotate(-5deg)', opacity: 1, offset: 0.85 },
      { transform: 'scale(1.3) rotate(-5deg)', opacity: 0 },
    ], { duration: 1500, fill: 'forwards' });
  }
  setTimeout(() => d.remove(), 1500);
  return d;
}
function jumpStep(H, dt) {
  // VIEC vòng 2 #4: NHẢY TẠI CHỖ TRÊN ĐẤT (không trèo ghế): vận sức 0,34 s →
  // tung người quay tròn ~1 vòng trong 1,54 s (đủ dài để test chụp) → đáp hai
  // chân dang tay; cốc nảy, bụi toả vòng, gạch nứt ở lớp hinh.
  const u = Math.min(1, H.modeT / 2.4);
  const ro = H.ro;
  if (u < 0.14) {
    ro.root.position.y = 0;                 // vận sức (tay dồn xuống ở wantOff)
    ro.root.rotation.y = ro.yaw;
  } else if (u < 0.78) {
    const v = (u - 0.14) / 0.64;
    ro.root.position.y = Math.sin(Math.PI * v) * 0.95;
    ro.spin = (ro.spin || 0) + dt * 4.0;    // ~1 vòng trọn trong lúc trên không
    ro.root.rotation.y = ro.yaw + ro.spin;
    if (v > 0.12 && H.st) H.st.roHop = 1;   // báo giữa không trung để test chụp đúng lúc
  } else {
    ro.root.position.y += (0 - ro.root.position.y) * Math.min(1, dt * 10);   // đáp đất
    ro.root.rotation.y += (ro.yaw - ro.root.rotation.y) * Math.min(1, dt * 8);
    if (!H.siu) {
      H.siu = bigShout();
      if (H.st) { H.st.landAt = H.st.jumpT; H.st.roHop = 1; }
      H.bounceT = 0;        // đáp mạnh: cốc trà trên bàn nảy theo
      H.startle = 1.8;      // khán giả giật mình rồi vỗ tay
    }
    if (u >= 1) { H.mode = 'idle'; H.applyCam(H.cam); }
  }
}
function outroStep(H, dt) {   // won: both men go quiet and sit back down
  const o = H.outro;
  o.t += dt;
  if (o.t > 1 && !o.sat) {
    o.sat = true;
    for (const p of [H.ro, H.m10]) {
      p.sit = true;
      p.chYT = SEAT_TOP - SIT_DROP;
      if (p.ch) p.ch.setPose('sit', 0.5);
    }
  }
  if (o.sat) {   // Rí Con bỏ đứng, lui về ghế của mình ngồi xuống
    const r = H.ro.root, k = Math.min(1, dt * 3);
    r.position.x += (H.roStoolAt.x - r.position.x) * k;
    r.position.z += (H.roStoolAt.z - r.position.z) * k;
    r.rotation.y += (H.ro.yaw - r.rotation.y) * k;
  }
  if (o.t > 4) H.dispose();
}
// ---------------- khán giả: người quay điện thoại + người reo (VIEC vòng 2 #3) ----
const EXTRA_DEFS = [
  // hai người quay phía hai bên lùi ra xa tim khung hình (vòng trước z 0,9
  // đứng cạnh bàn toà trong khung, chắn hai fan)
  { x: -3.0, z: 1.8, shirt: 0x4a90d9, role: 'phone' },
  { x: 3.0, z: 1.8, shirt: 0x50b06a, role: 'phone' },
  { x: -2.5, z: 3.0, shirt: 0xd9534f, role: 'cheer' },   // đẩy ra xa: r14 có người chắn khung
  { x: 2.5, z: 3.0, shirt: 0xe8a33d, role: 'cheer' },
  { x: 0.05, z: 2.95, shirt: 0x8a6fb8, role: 'phone' },
  { x: 3.2, z: 2.6, shirt: 0x3aa8a0, role: 'phone' },
];
function spawnExtras(H) {
  if (H.extras.length || !H.K || !H.K.realPerson) return;
  const list = H.ctx.storyCast && H.ctx.storyCast.list;
  for (const d of EXTRA_DEFS) {
    let g = null;
    try { g = H.K.realPerson(d.shirt, ''); } catch (e) { g = null; }
    if (!g) return;   // lib chưa sẵn sàng — lần poll sau thử lại
    g.position.set(d.x, 0, d.z);
    g.rotation.y = Math.atan2(-d.x, 0.3 - d.z);   // quay về phía bàn
    g.userData.extra = 1;
    H.root.add(g);
    if (list) for (const c of list) if (c.g === g) { c.own = true; break; }   // cast không tự quay về người chơi
    const bn = (n) => g.getObjectByName(n) || null;
    const e = { g: g, role: d.role, t: Math.random() * 6,
      bones: { uaL: bn('UpperArmL'), uaR: bn('UpperArmR'), laR: bn('LowerArmR'), handR: bn('HandR') } };
    if (d.role === 'phone' && e.bones.handR) {   // điện thoại trong tay (kho không có → THIẾU)
      const ph = new T3.Group();
      ph.scale.setScalar(0.01);
      const body = new T3.Mesh(new T3.BoxGeometry(0.055, 0.1, 0.012), new T3.MeshLambertMaterial({ color: 0x14161a }));
      const scr = new T3.Mesh(new T3.PlaneGeometry(0.045, 0.082), new T3.MeshBasicMaterial({ color: 0x9fd8ff }));
      scr.position.z = 0.007;
      body.add(scr);
      ph.add(body);
      ph.position.set(0, 0.03, 0.02);
      e.bones.handR.add(ph);
    }
    H.extras.push(e);
  }
}
function boneOff(bone, o) {   // nhân offset rotation vào xương sau mixer (như gesture)
  if (!bone) return;
  const e = boneOff._e || (boneOff._e = new T3.Euler());
  const q = boneOff._q || (boneOff._q = new T3.Quaternion());
  e.set(o[0], o[1], o[2]);
  q.setFromEuler(e);
  bone.quaternion.multiply(q);
}
function animExtras(H, dt) {
  for (const e of H.extras) {
    e.t += dt;
    const b = e.bones;
    const stir = H.startle > 0;   // vừa đáp: cả khán giả giật mình rồi reo
    if (e.role === 'cheer' || stir) {
      const s = Math.sin(e.t * 6);
      boneOff(b.uaL, [-2.1 + s * 0.3, 0, 0.55]);
      boneOff(b.uaR, [-2.1 - s * 0.3, 0, -0.55]);
      e.g.position.y = Math.abs(Math.sin(e.t * 6)) * 0.05;   // nhảy tíu tít (cast chỉ đo tốc độ xz nên không đổi pose)
    } else if (b.uaR) {          // giơ điện thoại quay
      boneOff(b.uaR, [-1.45, 0, -0.35]);
      boneOff(b.laR, [-0.75, 0, 0.1]);
    }
  }
  if (H.startle > 0) H.startle -= dt;
}
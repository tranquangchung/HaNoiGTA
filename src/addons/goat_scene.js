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
// story_ch2.js nạp file này bằng dynamic import (headless smoke test không có
// file → import fail, nhiệm vụ chạy như cũ). Mọi object thêm thẳng vào
// ctx.scene, KHÔNG qua K.addProp: cleanupMission() xoá hết prop khi nhiệm vụ
// kết thúc, trong khi outro thắng/thua vẫn cần cảnh diễn hoạt tiếp.
// Vòng đời do story_ch2.js gọi: finish('win'|'lose'|'abandon') qua T.end.
// Frame chạy qua ctx.addons (main.js gọi a.frame(dt) cả khi paused).

let live = null; // singleton — mount() luôn dispose instance cũ trước (an toàn khi chơi lại)

const SIT_DROP = 0.83;   // the sit clip keeps the hips ~0.89 above the origin (same value as SEAT_DROP in 33_crowd.js)
const SEAT_TOP = 0.37;   // mặt ngồi ghế nhựa của cảnh này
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
  const root = new THREE.Group();          // toạ độ cục bộ: +Z = phía sau (nhà), +X = phải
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

  // ---- 2 cốc trà đá (nước trà + ống hút), nhớ vị trí ban đầu để bounce/đổ ----
  const glasses = [];
  for (const sx of [-1, 1]) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.13, 10), lam(0xcf9b52, { transparent: true, opacity: 0.88 }), 0, 0.065, 0));
    const straw = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5), lam(0xe85d5d), 0.02, 0.17, 0);
    straw.rotation.z = -0.25;
    g.add(straw);
    g.position.set(sx * 0.24, 0.575, sx > 0 ? 0.09 : -0.07);
    g.userData.home = { x: g.position.x, y: g.position.y, z: g.position.z };
    root.add(g); glasses.push(g);
  }

  // ---- ghế nhựa ----
  const stoolAt = (x, z, c) => {
    const s = new THREE.Group();
    s.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10), lam(c), 0, 0.345, 0));
    s.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.32, 8), lam(c), 0, 0.16, 0));
    s.add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.03, 10), lam(c), 0, 0.015, 0));
    s.position.set(x, 0, z);
    root.add(s);
  };
  stoolAt(-0.85, 0, 0xd9534f);        // ghế của fan Rô
  stoolAt(0.85, 0, 0x5b8def);         // ghế của fan M10
  stoolAt(0.35, -0.95, 0xe8e4d8);     // ghế trống

  // ---- đạo cụ quán nước bà Tư: phích nước, khay cốc, đĩa hướng dương ----
  const props = new THREE.Group();
  const phich = new THREE.Group();    // phích nước ấm
  phich.add(mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.30, 12), lam(0x9c2b2b), 0, 0.15, 0));
  phich.add(mesh(new THREE.CylinderGeometry(0.05, 0.062, 0.07, 12), lam(0xd8d8d8), 0, 0.33, 0));
  phich.add(mesh(new THREE.BoxGeometry(0.03, 0.16, 0.05), lam(0x3a3a3a), 0.09, 0.18, 0));
  phich.position.set(0.40, 0.575, 0.16);
  const khay = new THREE.Group();     // khay cốc thuỷ tinh
  khay.add(mesh(new THREE.BoxGeometry(0.36, 0.02, 0.24), lam(0xaebac4), 0, 0.01, 0));
  for (const cx of [-0.1, 0, 0.1])
    khay.add(mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.09, 10), lam(0xcfe8ef, { transparent: true, opacity: 0.8 }), cx, 0.065, 0));
  khay.position.set(0, 0.575, 0.20);
  const dia = new THREE.Group();      // đĩa hướng dương
  dia.add(mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.025, 14), lam(0xe8e4d8), 0, 0.012, 0));
  dia.add(mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.035, 12), lam(0x4a4038), 0, 0.04, 0));
  dia.position.set(-0.40, 0.575, 0.16);
  props.add(phich, khay, dia);
  root.add(props);

  // ---- người: dựng hình hộp trước (fallback), nâng cấp xương khi lib tới ----
  const P = (slot, o) => {
    const p = Object.assign({
      slot, root: new THREE.Group(), ch: null, cyl: null, bones: null,
      yaw: 0, sitK: 0, chY: 0, chYT: 0,
      off: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],   // uaL, uaR, laL, laR
      shirt: 0xcccccc, tpl: 0, women: false, sandal: null, hidden: false,
    }, o || {});
    p.root.userData.goat = slot;
    p.root.name = 'goat-' + slot;
    p.root.visible = !p.hidden;
    stageAdd(p.root);
    return p;
  };
  const stageAdd = (o) => root.add(o);
  const ro = P('ro', { x: -0.85, z: 0, yaw: Math.PI / 2, tpl: 3, shirt: 0xd9534f, sandal: true });
  const m10 = P('m10', { x: 0.85, z: 0, yaw: -Math.PI / 2, tpl: 1, shirt: 0x9fc3ec, sandal: true });
  const btu = P('btu', { x: 0, z: 1.05, yaw: Math.PI, tpl: 6, women: true, shirt: 0x7a5ea8 });
  const kid = P('kid', { x: 0, z: 0, hidden: true, scale: 0.68, shirt: 0xffd166 });
  for (const p of [ro, m10, btu, kid]) {
    p.cyl = makeCyl(p);
    p.root.position.set(p.x, 0, p.z);
    p.root.rotation.y = p.yaw;
  }
  // hai fan NGỒI ghế nhựa ngay từ đầu (mặt bàn 0,55 m vừa ghế 0,37 m — kiểu
  // trà đá phố, không phải quầy bar); lượt 2 bật dậy chỉ mặt nhau; ngồi hẳn
  // xuống là màn hình thắng (VIEC vòng 3 #4)
  ro.sit = m10.sit = true;
  btu.sit = kid.sit = false;

  ctx.scene.add(root);
  const H = {
    ctx, root, st, ro, m10, btu, kid, glasses, sp, gy,
    t: 0, lastTurn: -1, mode: 'idle', modeT: 0,
    slamT: -1, bounceT: -1, outro: null, disposed: false, addon: null,
    cam: null, camJump: null, upgraded: false, hidden: [], poll: null,
    strict: stage.strict, minh: null, camP: null,
  };
  H.applyCam = (c) => { ctx.freeCam = { p: c.p, l: c.l, goat: true }; H.camP = c.p; };
  H.cam = stage.cam;
  H.camJump = stage.camJump;
  H.applyCam(H.cam);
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
  // dt tự đo bằng đồng hồ thật (không dùng dt của vòng chính — nó bị cap chặt,
  // headless vài fps sẽ kéo diễn hoạt ra slow-mo); clamp 1 s chống nhảy giật
  let lastT = 0;
  H.addon = { id: 'goat_scene', frame: () => {
    const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const dt = lastT ? Math.min((now - lastT) / 1000, 1) : 0.016;
    lastT = now;
    try { step(H, dt); } catch (e) { if (!H.warned) { H.warned = 1; console.warn('goat_scene step err:', e && e.message || e); } /* cảnh không bao giờ làm kẹt game */ }
  } };
  H.addon.H = H;   // probe/test đọc trực tiếp trạng thái cảnh
  ctx.addons.push(H.addon);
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
    for (const p of [ro, m10, btu, kid]) spawnSkel(H, p, lib);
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
    for (const p of [H.ro, H.m10, H.btu, H.kid]) if (p.ch && p.ch.dispose) p.ch.dispose();
    if (root.parent) root.parent.remove(root);
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    if (ctx.player && ctx.player.camera) ctx.player.camera.snap = true;
    if (live === H) live = null;
  };
  H.finish = (kind) => {
    if (kind === 'win') {
      // VIEC vòng 4: thằng bé đi phía SAU bàn (phía dãy nhà, +Z cục bộ) —
      // trước đây đi trước bàn nên áp sát ống kính, chắn Minh. Tuyến z=2,4 lệch
      // sang +x: probe cho thấy z=1,7 bị thân Rô + cây kapok che hết khung.
      H.outro = { kind: 'win', t: 0, from: [3.4, 2.4], to: [0.8, 2.4] };
      kid.root.visible = true;
      kid.root.position.set(H.outro.from[0], 0, H.outro.from[1]);
      kid.root.rotation.y = -Math.PI / 2;   // mặt theo hướng đi (-x cục bộ)
      if (kid.ch) kid.ch.setPose('walk', 0.2);
    } else if (kind === 'lose') {
      H.outro = { kind: 'lose', t: 0 };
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
// Thu tới `max` địa điểm đặt bàn, trải đều ≥3,2 m — vòng 3: nếu địa điểm đầu
// không có góc camera sạch thì dời bàn sang địa điểm kế (VIEC #1).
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
function chooseStage(city, spot, ctx) {
  const spots = findStallSpots(city, spot, 4);
  const MAIN = [];
  for (const d of [3.5, 3.9, 3.3, 4.3, 4.8])
    for (const per of [0, 0.7, -0.7, 1.4, -1.4])
      MAIN.push({ dist: d, perp: per, y: 1.55, lookY: 1.05 });
  for (const per of [0, 1.4, -1.4]) MAIN.push({ dist: 3.5, perp: per, y: 1.75, lookY: 1.1 });
  const JUMP = [
    { dist: 5.2, perp: 0.9, y: 1.85, lookY: 1.3 }, { dist: 5.2, perp: -0.9, y: 1.85, lookY: 1.3 },
    { dist: 5.8, perp: 0, y: 1.9, lookY: 1.3 }, { dist: 4.8, perp: 1.6, y: 1.8, lookY: 1.3 },
  ];
  let fb = null;
  for (const s of spots) {
    const minh = minhLocal(s, ctx);
    const tg = camTargets(s, minh);
    const r = bestAngle(city, s.gy, s, MAIN, ctx, tg);
    if (r.score === 0) {
      // góc máy nhảy đứng đúng vị trí góc chính (cao hơn 0,35 m) nên khung
      // hình giống lượt 1-3 đã sạch — cột đèn không lọt vào giữa khung;
      // điểm đồng điểm luôn sạch nên rj.score === 0 bảo đảm, JUMP chỉ dự phòng
      const rj = bestAngle(city, s.gy, s, [
        { dist: r.c.dist, perp: r.c.perp, y: r.c.y + 0.35, lookY: 1.3 },
        { dist: r.c.dist, perp: r.c.perp, y: r.c.y, lookY: 1.05 },
      ].concat(JUMP), ctx, tg);
      return { sp: s, gy: s.gy, minh: minh, strict: true,
        cam: camWorld(s, s.gy, r.c), camJump: camWorld(s, s.gy, rj.c) };   // freeCam cần mảng [x,y,z]
    }
    if (!fb || r.score < fb.score) fb = { s: s, minh: minh, score: r.score, c: r.c };
  }
  const s = fb.s;
  return { sp: s, gy: s.gy, minh: fb.minh, strict: false,
    cam: camWorld(s, s.gy, fb.c),
    camJump: camWorld(s, s.gy, { dist: fb.c.dist * 1.5, perp: fb.c.perp + 0.6, y: fb.c.y + 0.3, lookY: 1.3 }) };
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
  for (const p of [[-0.85, 0], [0.85, 0], [0, 1.05], [0, 0]])
    for (const ly of [1.45, 1.05, 0.25]) tg.push(w(p[0], p[1], ly));
  for (const lx of [-0.38, -0.2, 0.2, 0.38]) tg.push(w(lx, 0, 0.9));   // a signal pole slipped between the points above
  if (minh) { tg.push(w(minh[0], minh[1], 1.5)); tg.push(w(minh[0], minh[1], 1.1)); }
  return tg;
}
function bestAngle(city, gy, sp, cands, ctx, tg) {   // → {c, score}; score 0 = sạch chắn
  const q = (x, z, r) => { try { return (city.colliders && city.colliders.query(x, z, r)) || []; } catch (e) { return []; } };
  // raycast vào scene nhưng loại nhóm người đi bộ (hình nộm crowd) và nhóm
  // người chơi — Minh là một phần cảnh, không phải vật chắn
  const skip = [ctx && ctx.crowd && ctx.crowd.group, ctx && ctx.player && ctx.player.group];
  const pick = ((ctx.scene && ctx.scene.children) || []).filter((o) => skip.indexOf(o) < 0);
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
  const clean = [];
  for (const c of cands) if (clearCol(c)) clean.push(c);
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
  // VIEC vòng 4: lưới tia 9x5 phủ cả khung hình, không tia nào được trúng vật
  // gần hơn 2 m quá 15% số tia (≤6/45). Chỉ chạy cho ứng viên đã sạch tia cảnh.
  const gridBad = (c) => {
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
    let bad = 0;
    rc.near = 0.1; rc.far = 2.0;
    try {
      for (let ix = 0; ix < 9; ix++) for (let iy = 0; iy < 5; iy++) {
        const nx = (ix / 8) * 2 - 1, ny = 1 - (iy / 4) * 2;
        v.set(fx + rx * nx * tanH * asp + ux * ny * tanH,
          fy + uy * ny * tanH,
          fz + rz * nx * tanH * asp + uz * ny * tanH).normalize();
        rc.set(cp, v);
        if (rc.intersectObjects(gridList, true).length) bad++;
      }
    } catch (e) { return 0; }
    return bad;
  };
  let best = { c: cands[0], score: Infinity };
  const lim = clean.slice(0, 22);
  for (const c of lim) {
    const s = scoreRay(c, false);
    if (s === 0 && gridBad(c) > 6) continue;   // quá 15% tia chắn gần 2 m
    if (s < best.score) best = { c: c, score: s };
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
  return { g: g, hips: hips, arms: arms, legs: legs, sandal: null };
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
  p.bones = { uaL: bn('UpperArmL'), uaR: bn('UpperArmR'), laL: bn('LowerArmL'), laR: bn('LowerArmR'), handR: bn('HandR') };
  if (p.sandal) attachSandal(H, p);
}
function attachSandal(H, p) {              // dép tổ ong bắt vào xương bàn tay phải
  if (!p.sandalMesh) {
    const wrap = new T3.Group();           // không gian xương có tỉ lệ world ×100
    wrap.scale.setScalar(0.01);            // (xem buildHat trong 35_chars.js)
    const m = new T3.Mesh(
      new T3.BoxGeometry(0.09, 0.03, 0.24),
      new T3.MeshLambertMaterial({ color: 0x8a5a2b }));
    m.position.set(0, -0.02, 0.06);
    m.visible = false;                     // chỉ hiện khi cao trào (tension ≥ 86)
    wrap.add(m);
    p.sandalMesh = m;
    p.sandalWrap = wrap;
  }
  const bone = !!(p.bones && p.bones.handR);
  const host = bone ? p.bones.handR
    : (p.cyl && p.cyl.arms[1] ? p.cyl.arms[1].userData.hand : null);
  p.sandalWrap.scale.setScalar(bone ? 0.01 : 1);   // fallback hình hộp: mét thật
  if (host && p.sandalWrap.parent !== host) {
    if (p.sandalWrap.parent) p.sandalWrap.parent.remove(p.sandalWrap);
    host.add(p.sandalWrap);
  }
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
const OFF_UP = [Z3, [-2.3, 0, -0.15], Z3, [-0.35, 0, 0]];                                     // giơ tay trời (SIUUU)
const OFF_OUT = [[0, 0, 1.0], [0, 0, -1.0], [0, 0, 0.3], [0, 0, -0.3]];                       // bung rộng khi đáp
const OFF_HIPS = [[0.25, 0, 0.6], [0.25, 0, -0.6], [-1.7, 0, 0], [-1.7, 0, 0]];               // bà Tư chống nạnh
function wantOff(H, p) {
  // mini-game luân lưu (tro_luanluu.js): đè offset tay khi bà Tư đổ người cản
  // bóng (L.arms) hoặc hai fan bật lên ăn mừng (L.fans)
  const L = H.st && H.st.ll;
  if (L) {
    if (p === H.btu && L.arms) return L.arms;
    if (L.fans && (p === H.ro || p === H.m10)) return L.fans;
  }
  if (p === H.btu) return OFF_HIPS;                       // đứng sau bàn chống nạnh từ đầu tới cuối
  if (p === H.kid) return OFF_REST;
  const m = H.mode;
  if (p === H.ro) {
    if (H.slamT >= 0 && H.slamT < 1.1) return OFF_SLAM;  // lượt 0: đập bàn (cửa rộng để test chụp được)
    if (m === 'jump') return H.modeT > 0.55 ? OFF_UP : OFF_REST;
    if (m === 'pointBoth' || m === 'faceMinh') return OFF_POINT;
    return OFF_REST;
  }
  if (p === H.m10) {
    if (m === 'pointMe' || m === 'pointBoth' || m === 'jump' || m === 'faceMinh') return OFF_POINT;
    return OFF_REST;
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
function step(H, dt) {
  const st = H.st;
  H.t += dt;
  // kích hoạt theo lượt thoại — mỗi lượt một động tác rõ (VIEC vòng 3 #4):
  // 0 đập bàn, 1 M10 chỉ Rô, 2 bật dậy chỉ mặt nhau, 3 trèo ghế SIUUU, 4 chỉ Minh
  if (st && st.asking && H.lastTurn !== st.turn) {
    H.lastTurn = st.turn;
    if (st.turn === 0) { H.mode = 'slam'; H.slamT = 0; H.bounceT = 0; }
    if (st.turn === 1) { H.mode = 'pointMe'; H.modeT = 0; }
    if (st.turn === 2) {
      H.mode = 'pointBoth'; H.modeT = 0;
      for (const p of [H.ro, H.m10]) {           // "đứng bật dậy, chỉ mặt nhau"
        p.sit = false; p.chYT = 0;
        if (p.ch) p.ch.setPose('stand', 0.4);
      }
    }
    if (st.turn === 3) { H.mode = 'jump'; H.modeT = 0; H.applyCam(H.camJump); }
    if (st.turn === 4) { H.mode = 'faceMinh'; H.modeT = 0; H.applyCam(H.cam); }
  }
  if (H.modeT != null) H.modeT += dt;
  // người
  for (const p of [H.ro, H.m10, H.btu, H.kid]) {
    const sit = p.sit && !(p === H.ro && H.mode === 'jump');
    if (p.ch) {
      p.ch.update(dt);
      p.chY += (p.chYT - p.chY) * Math.min(1, dt * 5);
      p.ch.group.position.y = p.chY;
    } else cylPose(p, sit ? 1 : 0, dt);
    gesture(H, p, dt);
    if (p.sandalMesh) p.sandalMesh.visible = st && st.tension >= 86;
  }
  // quay mặt về phía Minh từ lượt 4 trở đi (công thức đổi toạ độ world→local
  // phải khớp wpt/minhLocal: lx = dx·cos − dz·sin, lz = dx·sin + dz·cos)
  if (H.lastTurn >= 4) {
    const pl = H.ctx.player && (H.ctx.player.state || H.ctx.player.pos);
    if (pl && pl.x != null) {
      const cY = Math.cos(H.sp.yaw), sY = Math.sin(H.sp.yaw);
      const dx = pl.x - H.sp.x, dz = pl.z - H.sp.z;
      const lx = dx * cY - dz * sY, lz = dx * sY + dz * cY;
      for (const p of [H.ro, H.m10]) {
        p.yaw = Math.atan2(lx, lz);
        let d = p.yaw - p.root.rotation.y;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        p.root.rotation.y += d * Math.min(1, dt * 4);
      }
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
      const hy = g.userData.home.y;
      g.position.y = hy + (u < 1 ? Math.sin(Math.PI * Math.min(1, u)) * 0.06 : 0);
    }
    if (H.bounceT > 0.6) { H.bounceT = -1; for (const g of H.glasses) g.position.y = g.userData.home.y; }
  }
  // leo ghế lượt 3
  if (H.mode === 'jump') jumpStep(H, dt);
  else if (!(st && st.ll && st.ll.fansT >= 0)) H.ro.root.position.y *= Math.max(0, 1 - dt * 6);   // cut short in mid-air: come down
  // kết cục
  if (H.outro) outroStep(H, dt);
  hideCrowd(H);   // chạy cuối mỗi khung: crowd.update đã re-show hình nộm gần
}
// VIEC vòng 3 #2: suốt cảnh, ẩn người đi bộ ≤2,6 m quanh bàn, ≤6 m quanh camera
// hoặc nằm trong hành lang camera→bàn (±1,7 m). CharRenderer re-show hình nộm ở
// MỌI physics step, nhưng addon.frame của cảnh chạy SAU crowd.update và TRƯỚC
// render nên lệnh ẩn này giữ hiệu lực; sau dispose, crowd tự hiện lại như cũ.
function hideCrowd(H) {
  const ctx = H.ctx;
  const st = H.st;
  if (st && st.kid) {   // thằng bé của story.js trùng vai outro của cảnh → ẩn
    const g = st.kid.group || st.kid;
    if (g && g.visible !== false) g.visible = false;
  }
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
function jumpStep(H, dt) {
  // 2,4 s: leo ghế 0,72 → giữa không trung 1,32 (đủ dài để chụp được) → đáp
  const u = Math.min(1, H.modeT / 2.4);
  const ro = H.ro;
  if (u < 0.3) ro.root.position.y = (u / 0.3) * 0.37;
  else if (u < 0.85) {
    const v = (u - 0.3) / 0.55;
    ro.root.position.y = 0.37 + Math.sin(Math.PI * v) * 0.7;
    ro.root.rotation.y += dt * 3;
    if (H.st && v > 0.1) H.st.roHop = 1;   // báo giữa không trung để test chụp đúng lúc
  } else {
    ro.root.position.y += (0 - ro.root.position.y) * Math.min(1, dt * 6);   // đáp xuống đất
    if (H.st) H.st.roHop = 1;
    if (u >= 1) { H.mode = 'idle'; H.applyCam(H.cam); }
  }
}
function outroStep(H, dt) {
  const o = H.outro;
  o.t += dt;
  if (o.kind === 'win') {
    const k = Math.min(1, o.t / 3.5);
    const x = o.from[0] + (o.to[0] - o.from[0]) * k;
    const z = o.from[1] + (o.to[1] - o.from[1]) * k;
    H.kid.root.position.set(x, 0, z);
    if (H.kid.ch) H.kid.ch.setSpeed(k < 1 ? 1.1 : 0);
    if (k >= 1 && !o.sat) {
      o.sat = true;
      if (H.kid.ch) H.kid.ch.setPose('stand', 0.4);
      H.kid.root.rotation.y = Math.PI;   // đứng lại thì quay mặt về phía camera
      for (const p of [H.ro, H.m10]) {          // hai fan ngồi xuống ghế (VIEC #5)
        p.sit = true;
        p.chYT = SEAT_TOP - SIT_DROP;
        if (p.ch) p.ch.setPose('sit', 0.5);
      }
    }
    if (o.t > 6.5) H.dispose();
  } else {
    // thua: cốc trà đổ
    for (const g of H.glasses) {
      g.rotation.z += (1.45 - g.rotation.z) * Math.min(1, dt * 3);
      g.position.y += (g.userData.home.y - 0.1 - g.position.y) * Math.min(1, dt * 2);
    }
    if (o.t > 2.5) H.dispose();
  }
}
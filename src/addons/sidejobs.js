// sidejobs.js — VIEC code20 (A+B): người giao việc vặt + 5 bà bán hàng rong.
// A: mỗi việc đã mở có một người đứng ở điểm nhận (biển tên chỉ hiện khi gần);
//    Q -> thoại kiểu cốt truyện (first / again), chọn "Nhận việc" mới bắt đầu;
//    việc giao hàng có người nhận ở mỗi điểm; xong/thua -> thanks/fail + {P} tiền thật.
// B: 5 bà ngồi bán với gánh hai thúng ở vỉa hè phố cổ; tông trên 3 m/s -> thúng
//    nghiêng, cam lăn, rồi: đền 30.000₫ / giao 3 túi cam / bỏ chạy hơn 60 m ->
//    truy nã 1 sao. Trong nhiệm vụ: vẫn crash + cam lăn, không thoại không truy nã.
// Draw budget phố cổ: 4 char người giao + 5 char bà bán + 1 mesh prop gộp +
// 1 InstancedMesh gánh = 11 (+1 cam lăn khi tai nạn, +1 khi giao cam đền bà).
import { JOB_TALK, CHOICES } from './sidejob_talk.js';
import { getLib, CONE_COLOR } from '../world/35_chars.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/00_const.js';

export function create(ctx) {
  const { THREE: T } = ctx;
  const rng = mulberry32(0x51d3b);            // bảng màu/vị trí ổn định mỗi phiên
  const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';
  const scene = () => ctx.scene;
  const gy = (x, z) => { const c = ctx.city; return c && c.groundY ? c.groundY(x, z) : 0; };
  const distXZ = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  // ---------------- helpers ----------------
  // vỉa hè gần nhất (vay kerb() của story.js): điểm nào cách mặt đường >= 1.6 m,
  // không dưới nước, không trong collider — người đứng không chắn đường.
  function kerb(p) {
    const c = ctx.city;
    if (!c || !c.offRoad) return { x: p.x, z: p.z };
    if (c.offRoad(p.x, p.z) > 0.8) return { x: p.x, z: p.z };
    for (let r = 3; r <= 11; r += 0.5) {
      for (let k = 0; k < 16; k++) {
        const a = (k + 0.5) * Math.PI / 8;
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (c.offRoad(x, z) < 1.6 || (c.waterAt && c.waterAt(x, z))) continue;
        if (c.colliders && c.colliders.query(x, z, 0.8).length) continue;
        return { x, z };
      }
    }
    return { x: p.x, z: p.z };
  }
  function faceRoad(x, z) {
    const c = ctx.city;
    const r = c && c.roads && c.roads.nearest ? c.roads.nearest(x, z) : null;
    const n = r && r.node;
    return n ? Math.atan2(n.x - x, n.z - z) : 0;
  }
  function paint(geo, color) {
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const col = new T.Color(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
    geo.setAttribute('color', new T.BufferAttribute(arr, 3));
    return geo;
  }
  const mkLines = (ls) => (ls || []).map((l) => (Array.isArray(l) ? { sp: l[0], vi: l[1] } : l));
  const withPay = (ls, pay) => mkLines(ls).map((l) => ({ sp: l.sp, vi: String(l.vi).replace(/\{P\}/g, pay) }));

  // ---------------- props của người giao (1 mesh gộp = 1 lần vẽ) ----------------
  const PROP_OFF = {   // [ox ngang, oz trước] tính theo hướng người quay mặt ra đường
    tray: [0, 0.45], camera: [0, 0.4], bag: [0.55, 0.3],
    ice: [0.8, 0.1], lantern: [0.8, 0.05], hotpot: [0.8, 0.1],
    crate: [0.8, 0.05], flowers: [0.75, 0.1], scooter: [1.35, 0],
  };
  function propParts(kind, over) {
    const P = [];
    const box = (w, h, d, x, y, z, col) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); P.push(paint(g, col)); };
    const cyl = (r1, r2, h, x, y, z, col, seg, rx) => {
      const g = new T.CylinderGeometry(r1, r2, h, seg || 8);
      if (rx) g.rotateX(rx);
      g.translate(x, y, z); P.push(paint(g, col));
    };
    const sph = (r, x, y, z, col) => { const g = new T.SphereGeometry(r, 7, 5); g.translate(x, y, z); P.push(paint(g, col)); };
    if (kind === 'tray') {                       // khay cà phê trứng bưng tại chỗ
      box(0.55, 0.05, 0.4, 0, 0.86, 0, 0x6d4c41);
      cyl(0.05, 0.045, 0.1, -0.14, 0.93, 0.06, 0xffffff);
      cyl(0.05, 0.045, 0.1, 0.0, 0.93, -0.08, 0xffffff);
      cyl(0.05, 0.045, 0.1, 0.15, 0.93, 0.04, 0xf5f0e6);
    } else if (kind === 'camera') {              // máy ảnh du lịch ôm trước ngực
      box(0.22, 0.14, 0.1, 0, 1.02, 0.06, 0x212121);
      cyl(0.045, 0.05, 0.09, 0, 1.02, 0.14, 0x424242, 8, Math.PI / 2);
    } else if (kind === 'ice') {                 // thùng đá
      box(0.52, 0.34, 0.36, 0, 0.17, 0, 0x4fc3f7);
      box(0.54, 0.06, 0.38, 0, 0.37, 0, 0x0277bd);
    } else if (kind === 'lantern') {             // chồng đèn lồng + sào
      sph(0.13, 0, 0.13, 0, 0xe53935);
      sph(0.13, 0.06, 0.33, 0.04, 0xffb300);
      sph(0.13, -0.03, 0.52, 0, 0xe53935);
      cyl(0.02, 0.02, 0.62, 0.16, 0.31, -0.06, 0x8d6e63);
    } else if (kind === 'scooter') {             // xe máy dựng bên đường
      const body = over != null ? over : 0xd32f2f;
      cyl(0.27, 0.27, 0.07, -0.52, 0.27, 0, 0x1a1a1a, 10, Math.PI / 2);
      cyl(0.27, 0.27, 0.07, 0.55, 0.27, 0, 0x1a1a1a, 10, Math.PI / 2);
      box(1.0, 0.16, 0.26, 0, 0.45, 0, body);
      box(0.34, 0.09, 0.28, -0.18, 0.58, 0, 0x3e2723);
      box(0.12, 0.44, 0.24, 0.42, 0.62, 0, body);
      cyl(0.03, 0.03, 0.6, 0.48, 0.78, 0, 0x9e9e9e);
      cyl(0.022, 0.022, 0.44, 0.48, 1.04, 0, 0x212121, 6, Math.PI / 2);
    } else if (kind === 'hotpot') {              // nồi lẩu than
      cyl(0.3, 0.26, 0.26, 0, 0.13, 0, 0x37474f, 10);
      cyl(0.26, 0.3, 0.18, 0, 0.35, 0, 0xb0bec9, 10);
      cyl(0.06, 0.06, 0.3, 0, 0.56, 0, 0x78909c);
      sph(0.05, 0, 0.73, 0, 0xffa726);
    } else if (kind === 'bag') {                 // túi xách
      box(0.26, 0.34, 0.16, 0, 0.17, 0, 0x8d6e63);
      box(0.26, 0.05, 0.16, 0, 0.36, 0, 0x6d4c41);
    } else if (kind === 'crate') {               // thùng nước ngọt xếp
      box(0.46, 0.3, 0.34, 0, 0.15, 0, 0x2e7d32);
      box(0.46, 0.3, 0.34, 0.05, 0.45, 0.03, 0x43a047);
      box(0.4, 0.06, 0.3, 0.05, 0.63, 0.03, 0xeceff1);
    } else if (kind === 'flowers') {             // lẵng hoa
      cyl(0.24, 0.19, 0.24, 0, 0.12, 0, 0x8d6e63, 10);
      sph(0.07, -0.08, 0.3, 0.06, 0xec407a);
      sph(0.07, 0.09, 0.32, -0.06, 0xffb300);
      sph(0.07, 0.0, 0.37, 0.0, 0xab47bc);
      sph(0.06, 0.11, 0.27, 0.08, 0xffffff);
      sph(0.06, -0.1, 0.28, -0.08, 0xef5350);
    }
    return P;
  }
  const propGeos = [];
  const propMat = new T.MeshLambertMaterial({ vertexColors: true });
  let propMesh = null;
  const _pm = new T.Matrix4();
  function placeProp(kind, color, gx, gz, face) {
    const off = PROP_OFF[kind] || [0.8, 0.1];
    _pm.makeRotationY(face);
    _pm.setPosition(gx + Math.cos(face) * off[0] + Math.sin(face) * off[1], gy(gx, gz),
      gz - Math.sin(face) * off[0] + Math.cos(face) * off[1]);
    for (const g of propParts(kind, color)) { g.applyMatrix4(_pm); propGeos.push(g); }
  }
  function rebuildPropMesh() {
    const sc = scene(); if (!sc) return;
    if (propMesh) { sc.remove(propMesh); propMesh.geometry.dispose(); propMesh = null; }
    if (!propGeos.length) return;
    const merged = mergeGeometries(propGeos, false);
    if (!merged) return;
    propMesh = new T.Mesh(merged, propMat);
    propMesh.name = 'sjprops';
    sc.add(propMesh);
  }

  // ---------------- người giao việc (VIEC A.1) ----------------
  const GIVER = {
    1: { tpl: 8, over: { shirt: 0x7b5b3a }, prop: 'tray' },        // Chị Ngà — cà phê trứng
    2: { tpl: 4, over: { shirt: 0xcfd8dc }, prop: 'camera' },      // Anh Tom — du khách
    3: { tpl: 6, over: { shirt: 0x26c6da }, prop: 'ice' },         // Cô Mận — đá
    4: { tpl: 5, over: {}, hat: 'cone', prop: 'lantern' },         // Bác tổ trưởng — đèn lồng
    5: { tpl: 3, over: { shirt: 0x212121 }, prop: 'scooter', pc: 0xd32f2f }, // Hùng hồ Tây
    6: { tpl: 1, over: { shirt: 0xff8f00 }, prop: 'hotpot' },      // Anh Lực — lẩu chợ đêm
    7: { tpl: 7, over: { shirt: 0xb39ddb }, prop: 'bag' },         // Chị Thảo — khách say xe
    9: { tpl: 2, over: {}, prop: 'crate' },                        // Chú Đạt — nước ngọt
    10: { tpl: 0, over: { shirt: 0x455a64 }, prop: 'scooter', pc: 0x303f9f }, // Cường đầu ngõ
    13: { tpl: 6, over: { shirt: 0xec407a }, prop: 'flowers' },    // Chị Vân — hoa
  };
  const givers = new Map();
  let labelBox = null;
  function makeLabel(text) {
    if (typeof document === 'undefined') return null;
    if (!labelBox) {
      labelBox = document.createElement('div');
      labelBox.setAttribute('style', 'position:absolute;left:0;top:0;width:0;height:0;overflow:visible;pointer-events:none;z-index:12;');
      document.body.appendChild(labelBox);
    }
    const d = document.createElement('div');
    d.textContent = text;
    d.setAttribute('style', 'position:absolute;transform:translate(-50%,-100%);white-space:nowrap;' +
      'background:rgba(24,18,8,.74);color:#ffd54a;font:600 12px system-ui,sans-serif;' +
      'padding:2px 9px;border-radius:9px;border:1px solid rgba(255,213,74,.45);display:none;');
    labelBox.appendChild(d);
    return d;
  }
  // Tránh điểm Q nóng của addon khác (quán bánh mì) — nếu không, nearby sẽ ưu tiên
  // chỗ đó gần hơn và Q mở nhầm sổ tay nghề thay vì nói chuyện nhận việc.
  function avoidQ(p) {
    const l = (ctx.addons || []).find((a) => a && a.id === 'life');
    const pl = (l && l.debug && l.debug.places ? l.debug.places : []).filter((q) => q && q.job);
    if (!pl.length) return p;
    for (let rad = 2; rad <= 16; rad += 2) {
      for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2 + rad;
        const q = kerb({ x: p.x + Math.cos(ang) * rad, z: p.z + Math.sin(ang) * rad });
        if (!q) continue;
        let ok = true;
        for (const s of pl) if (Math.hypot(s.x - q.x, s.z - q.z) < 13) { ok = false; break; }
        if (ok) return q;
      }
    }
    return p;
  }
  function spawnGiver(id, pos) {
    const lib = getLib();
    if (!lib || !lib.spawn || !scene()) return false;
    const t = JOB_TALK[id], g = GIVER[id] || {};
    const p0 = kerb(pos);
    const p = p0 ? avoidQ(p0) : p0;
    if (!p) return false;
    const face = faceRoad(p.x, p.z);
    const grp = new T.Group();
    let ch = null;
    try {
      ch = lib.spawn(g.tpl != null ? g.tpl : 0, {
        palette: lib.randomColors(rng, g.over || {}),
        hat: g.hat || null, hatColor: g.hat ? CONE_COLOR : undefined,
        shadow: false, pose: 'stand',
      });
    } catch (e) { ch = null; }
    if (!ch) return false;
    grp.add(ch.group);
    grp.position.set(p.x, gy(p.x, p.z), p.z);
    grp.rotation.y = face;
    grp.visible = false;                 // update() bật lại khi người chơi vào tầm 90 m
    scene().add(grp);
    // warm-up: matrix world + xương sẵn trước frame vẽ đầu tiên
    grp.updateMatrixWorld(true);
    ch.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) { try { o.skeleton.update(); } catch (e) { /* warm only */ } } });
    if (g.prop) placeProp(g.prop, g.pc, p.x, p.z, face);
    rebuildPropMesh();
    givers.set(id, { id, ch, grp, x: p.x, z: p.z, face, taken: 0, label: makeLabel(t.who), vis: true, hide: false });
    return true;
  }
  // beacon 'start' của việc nào mở khóa -> người đó xuất hiện (một lần, không.remove)
  let pollT = 0;
  function pollGivers() {
    const M = ctx.missions;
    if (!M || !M.markers) return;
    let mk;
    try { mk = M.markers() || []; } catch (e) { return; }
    for (const m of mk) {
      if (!m || m.kind !== 'start') continue;
      const id = +m.id;
      if (!JOB_TALK[id] || id === 21 || givers.has(id)) continue;
      spawnGiver(id, { x: m.x, z: m.z });
    }
  }

  // ---------------- Q: nói chuyện nhận việc (VIEC A.2/A.6) ----------------
  const raceBusy = () => { const r = ctx.race; return !!(r && r.state && r.state.phase !== 'idle'); };
  const busyNow = () => !!(ctx.missions && ctx.missions.active) ||
    !!(ctx.story && ctx.story.isActive && ctx.story.isActive()) || raceBusy() || !!mini.active;
  function talkable(id) { return givers.has(id) && !busyNow(); }
  function talkTo(id) {
    const g = givers.get(id);
    if (!g || busyNow() || !ctx.story || !ctx.story.talk) return false;
    const t = JOB_TALK[id];
    const lines = g.taken === 0 ? t.first : t.again[(g.taken - 1) % t.again.length];
    ctx.story.talk(mkLines(lines), {
      title: t.who,
      choices: [{ vi: CHOICES.take }, { vi: CHOICES.later }],
      onPick: (c, i) => { if (i === 0 && ctx.missions.start(id)) g.taken++; },
    });
    return true;
  }
  function regNearby() {
    const nb = ctx.nearby;
    if (!nb || !nb.register) return;
    for (const k of Object.keys(JOB_TALK)) {
      const id = +k;
      if (id === 21) continue;                    // bà Sáu không nhận việc bằng Q
      const t = JOB_TALK[id];
      nb.register({
        id: 'sj:' + id, key: 'KeyQ', r: 13, ride: true,
        pos() { const g = givers.get(id); return g ? { x: g.x, z: g.z } : null; },
        text() { return talkable(id) ? 'Q: nói chuyện với ' + t.who : null; },
        usable() { return givers.has(id); },
        act() { return talkTo(id); },
      });
    }
  }

  // ---------------- xong / thua: thoại thanks-fail + {P} tiền thật (VIEC A.5) ----------------
  const toast = (vi, en, color) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, color); };
  const playerPos = () => {
    const p = ctx.player, s = p && p.state;
    if (!s) return { x: 0, z: 0 };
    if (!s.onFoot && s.vehicle) return { x: s.vehicle.state.x, z: s.vehicle.state.z };
    return { x: s.x || 0, z: s.z || 0 };
  };
  const playerVeh = () => { const p = ctx.player, s = p && p.state; return (s && !s.onFoot && s.vehicle) ? s.vehicle : null; };

  function onComplete(cb) {
    if (ctx.missions && ctx.missions.onComplete) ctx.missions.onComplete(cb);
  }

  // ---------------- người nhận ở điểm giao (VIEC A.4) ----------------
  const recv = { id: 0, chars: [], prev: [], lines: null, who: '' };
  function clearReceivers() {
    for (const r of recv.chars) {
      if (r.grp.parent) r.grp.parent.remove(r.grp);
      if (r.ch) { try { r.ch.dispose(); } catch (e) { /* dọn tiếp */ } }
    }
    recv.chars.length = 0; recv.prev.length = 0; recv.id = 0; recv.lines = null;
  }
  function ensureReceivers() {
    const M = ctx.missions, act = M && M.active;
    if (!act) { if (recv.id) clearReceivers(); return; }
    const t = JOB_TALK[act.id];
    const spots = act.data && act.data.spots;
    if (!t || !t.to || !spots || !spots.length) { if (recv.id) clearReceivers(); return; }
    if (recv.id === act.id) return;
    clearReceivers();
    recv.id = act.id; recv.who = t.who; recv.lines = t.to;
    const lib = getLib();
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      recv.prev.push(!!s.got);
      if (!lib || !lib.spawn || !scene()) continue;
      const p = kerb({ x: s.x, z: s.z });
      const face = faceRoad(p.x, p.z);
      const grp = new T.Group();
      let ch = null;
      try {
        ch = lib.spawn(Math.floor(rng() * 9), {
          palette: lib.randomColors(rng, {}), shadow: false, pose: 'stand',
        });
      } catch (e) { ch = null; }
      if (!ch) continue;
      grp.add(ch.group);
      grp.position.set(p.x, gy(p.x, p.z), p.z);
      grp.rotation.y = face;
      scene().add(grp);
      recv.chars.push({ ch, grp, x: p.x, z: p.z });
    }
  }
  function stepReceivers(h) {
    const M = ctx.missions, act = M && M.active;
    if (!act || recv.id !== act.id) return;
    const spots = act.data && act.data.spots;
    if (!spots) return;
    const pp = playerPos();
    for (let i = 0; i < spots.length && i < recv.chars.length; i++) {
      const r = recv.chars[i];
      if (!spots[i].got) continue;
      if (!recv.prev[i]) {
        recv.prev[i] = true;
        // một dòng thoại người nhận — toast/bong bóng, không dừng game
        toast(recv.lines[i % recv.lines.length], '', 0xffd54a);
      }
      const vis = distXZ(pp.x, pp.z, r.x, r.z) <= 90;
      r.grp.visible = vis;
      if (vis && r.ch) r.ch.update(h);
    }
  }

  // ---------------- việc taxi: khách lên xe thật (VIEC A.4) ----------------
  const TAXI = { 2: true, 7: true };
  let taxiPax = null;
  function pickupPos(id) {
    const M = ctx.missions;
    if (!M || !M.markers) return null;
    let mk;
    try { mk = M.markers() || []; } catch (e) { return null; }
    for (const m of mk) if (m && m.id === id && m.kind === 'target') return { x: m.x, z: m.z };
    return null;
  }
  function stepTaxi(h) {
    const M = ctx.missions, act = M && M.active;
    if (!act || !TAXI[act.id] || !ctx.story || !ctx.story.pax) return;
    const data = act.data || {};
    const pp = playerPos();
    const veh = playerVeh();
    // luôn có khách: phase 0 đứng chờ ở điểm đón; phase 1 (đón ngay khi đã tới
    // điểm — updTaxi có thể lật phase trước khi bước 0 chạy) sinh cạnh người chơi
    const pk = pickupPos(act.id);
    const sx = data.phase === 1 ? pp.x + 2.5 : (pk ? pk.x : pp.x);
    const sz = data.phase === 1 ? pp.z : (pk ? pk.z : pp.z);
    if (!taxiPax || taxiPax.gone || (taxiPax.st !== 'wait' && taxiPax.st !== 'idle')) {
      if (taxiPax) { try { taxiPax.dispose(); } catch (e) { /* ok */ } }
      try { taxiPax = ctx.story.pax({ x: sx, z: sz, tpl: 2, palette: { shirt: 0x7fd8ff }, satchel: true }); }
      catch (e) { taxiPax = null; }
    }
    if (taxiPax && taxiPax.st === 'idle') { try { taxiPax.respawn(sx, sz); } catch (e) { /* ok */ } }
    // người giao #2 cũng là điểm đón — ẩn đi để không có hai Anh Tom
    const g = givers.get(2);
    if (g && data.phase !== undefined) { g.hide = true; g.grp.visible = false; if (g.label) g.label.style.display = 'none'; }
    if (data.phase === 1 && taxiPax && !taxiPax.gone && taxiPax.st === 'wait' && veh) {
      try { taxiPax.board({}); } catch (e) { /* ok */ }
    }
  }
  function endTaxiPax() {
    if (!taxiPax) return;
    const p = taxiPax;
    taxiPax = null;
    if (p.gone) return;
    try {
      if (p.st === 'seat') p.alight({ after: () => { try { p.dispose(); } catch (e) { /* ok */ } } });
      else p.dispose();
    } catch (e) { /* ok */ }
  }

  // ---------------- 5 bà bán hàng rong + gánh (VIEC B.1/B.2) ----------------
  const T21 = JOB_TALK[21];
  const VEND_TPL = [6, 7, 8, 6, 7];
  const VEND_SHIRT = [0x795548, 0x607d8b, 0x8d6e63, 0x5d4037, 0x455a64];
  const vendors = [];
  let loadMesh = null;
  const _m4 = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(),
    _e = new T.Euler(), _v3 = new T.Vector3(), _lv = new T.Vector3(),
    _s1 = new T.Vector3(1, 1, 1), _axZ = new T.Vector3(0, 0, 1);

  // gánh = 1 geometry dùng chung cho cả 5 instance (sào + 2 thúng + cam): 1 lần vẽ
  function buildLoadGeo() {
    const parts = [];
    // gốc toạ độ đặt đúng vào sào (y=0) để gánh khoác lên vai người ngồi
    const pole = new T.CylinderGeometry(0.025, 0.025, 1.9, 6);
    pole.rotateZ(Math.PI / 2);
    parts.push(paint(pole, 0x8d6e63));
    for (const s of [-1, 1]) {
      const bx = s * 0.78;
      const rope = new T.CylinderGeometry(0.008, 0.008, 0.28, 4);
      rope.translate(bx, -0.18, 0);
      parts.push(paint(rope, 0xa1887f));
      const basket = new T.CylinderGeometry(0.24, 0.19, 0.2, 10, 1, true);
      basket.translate(bx, -0.42, 0);
      parts.push(paint(basket, 0xbcaaa4));
      const bot = new T.CylinderGeometry(0.19, 0.19, 0.02, 10);
      bot.translate(bx, -0.51, 0);
      parts.push(paint(bot, 0x8d6e63));
      for (let i = 0; i < 5; i++) {
        const a = i * 1.256 + s;
        const o = new T.SphereGeometry(0.055, 7, 5);
        o.translate(bx + Math.cos(a) * 0.1, -0.40 + (i % 2) * 0.03, Math.sin(a) * 0.1);
        parts.push(paint(o, i % 3 === 0 ? 0xfb8c00 : 0xff9800));
      }
    }
    return mergeGeometries(parts, false);
  }
  function setLoadMatrix(v) {
    if (!loadMesh) return;
    const idx = vendors.indexOf(v);
    if (idx < 0) return;
    _e.set(0, v.face, 0);
    _q.setFromEuler(_e);
    _q2.setFromAxisAngle(_axZ, -1.35 * v.tip);
    _q.multiply(_q2);
    _v3.set(v.x, gy(v.x, v.z) + 1.02 - 0.55 * v.tip, v.z);
    _m4.compose(_v3, _q, _s1);
    loadMesh.setMatrixAt(idx, _m4);
    loadMesh.instanceMatrix.needsUpdate = true;
  }
  function spawnVendors() {
    const c = ctx.city, lib = getLib();
    if (!c || !c.roads || !lib || !lib.spawn || !scene() || loadMesh) return false;
    const oq = (c.pois && c.pois.oqCenter) || { x: 599, z: -339 };
    const near = [];
    for (const n of c.roads.nodes) {
      if (n.type !== 'p' && n.type !== 'j') continue; // old quarter nodes are junctions
      const d = distXZ(n.x, n.z, oq.x, oq.z);
      if (d <= 170) near.push({ n, d });
    }
    near.sort((a, b) => a.d - b.d);
    const picks = [];
    for (const cand of near) {                     // cách nhau >= 32 m trước
      if (picks.length >= 5) break;
      let ok = true;
      for (const p of picks) if (distXZ(p.x, p.z, cand.n.x, cand.n.z) < 32) { ok = false; break; }
      if (ok) picks.push(cand.n);
    }
    if (picks.length < 5) {                        // thưa quá thì nới ra 18 m
      for (const cand of near) {
        if (picks.length >= 5) break;
        if (picks.indexOf(cand.n) >= 0) continue;
        let ok = true;
        for (const p of picks) if (distXZ(p.x, p.z, cand.n.x, cand.n.z) < 18) { ok = false; break; }
        if (ok) picks.push(cand.n);
      }
    }
    loadMesh = new T.InstancedMesh(buildLoadGeo(), new T.MeshLambertMaterial({ vertexColors: true }), 5);
    loadMesh.frustumCulled = false;
    loadMesh.name = 'sjloads';
    loadMesh.visible = false;
    scene().add(loadMesh);
    picks.forEach((n, i) => {
      const p = kerb(n);                           // ngồiAtA vỉa hè, không chắn đường
      const face = faceRoad(p.x, p.z);
      const grp = new T.Group();
      let ch = null;
      try {
        ch = lib.spawn(VEND_TPL[i % VEND_TPL.length], {
          palette: lib.randomColors(rng, { shirt: VEND_SHIRT[i % VEND_SHIRT.length] }),
          hat: 'cone', hatColor: CONE_COLOR, shadow: false, pose: 'sit',
        });
      } catch (e) { ch = null; }
      if (!ch) return;
      grp.add(ch.group);
      grp.position.set(p.x, gy(p.x, p.z), p.z);
      grp.rotation.y = face;
      scene().add(grp);
      // warm-up: matrix world + xương sẵn trước frame vẽ đầu tiên (như spawnGiver)
      grp.updateMatrixWorld(true);
      ch.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) { try { o.skeleton.update(); } catch (e) { /* warm only */ } } });
      const baskets = [];
      for (const s of [-1, 1]) {
        baskets.push({ x: p.x + Math.cos(face) * (s * 0.78), z: p.z - Math.sin(face) * (s * 0.78) });
      }
      const v = {
        i, ch, grp, x: p.x, z: p.z, face, baskets,
        st: 'ok', t: 0, done: false, rounds: 0, dialogs: 0,
        tip: 0, restoreT: 0,
      };
      vendors.push(v);
      setLoadMatrix(v);
    });
    return vendors.length >= 3;
  }

  // ---------------- cam lăn (VIEC B.2): InstancedMesh, tự sạch sau 25 s ----------------
  const OR_N = 120;
  let orMesh = null;
  const oranges = [];
  function initOranges() {
    if (orMesh || !scene()) return;
    orMesh = new T.InstancedMesh(new T.SphereGeometry(0.05, 7, 5),
      new T.MeshLambertMaterial({ color: 0xff9800 }), OR_N);
    orMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    orMesh.frustumCulled = false;
    orMesh.count = 0;
    orMesh.visible = false;
    orMesh.name = 'sJORANGES';
    scene().add(orMesh);
  }
  function scatter(v, side) {
    if (!orMesh) return;
    if (oranges.length + 21 > OR_N) oranges.splice(0, 20);
    const b = v.baskets[side];
    const n = 12 + Math.floor(rng() * 9);
    for (let i = 0; i < n && oranges.length < OR_N; i++) {
      const a = rng() * Math.PI * 2, sp = 1.5 + rng() * 2.5;
      oranges.push({
        x: b.x + (rng() - 0.5) * 0.3, y: gy(b.x, b.z) + 0.55 + rng() * 0.15,
        z: b.z + (rng() - 0.5) * 0.3,
        vx: Math.cos(a) * sp, vy: 1 + rng() * 2, vz: Math.sin(a) * sp, life: 25,
      });
    }
    orMesh.visible = true;
  }
  function stepOranges(h) {
    if (!orMesh) return;
    let w = 0;
    for (let i = 0; i < oranges.length; i++) {
      const o = oranges[i];
      o.life -= h;
      if (o.life <= 0) continue;
      o.vy -= 9.8 * h;
      o.x += o.vx * h; o.y += o.vy * h; o.z += o.vz * h;
      const g0 = gy(o.x, o.z) + 0.05;
      if (o.y < g0) {
        o.y = g0; o.vy *= -0.32; o.vx *= 0.72; o.vz *= 0.72;
        if (o.vy > -0.4 && o.vy < 0.4) o.vy = 0;
      }
      if (o.vy === 0) {
        const f = 1 - Math.min(1, 2.2 * h);
        o.vx *= f; o.vz *= f;
      }
      oranges[w++] = o;
    }
    oranges.length = w;
    orMesh.count = w;
    orMesh.visible = w > 0;
    if (w) {
      for (let i = 0; i < w; i++) {
        const o = oranges[i];
        _m4.makeTranslation(o.x, o.y, o.z);
        orMesh.setMatrixAt(i, _m4);
      }
      orMesh.instanceMatrix.needsUpdate = true;
    }
  }
  function clearOrangesNear(x, z, r) {
    for (let i = oranges.length - 1; i >= 0; i--) {
      const o = oranges[i];
      if (distXZ(o.x, o.z, x, z) <= r) { oranges[i] = oranges[oranges.length - 1]; oranges.pop(); }
    }
  }

  // ---------------- tông gánh: crash -> thoại/đền/giao cam/bỏ chạy (VIEC B.2-B.4) ----------------
  function crashVendor(v, spd, side) {
    v.st = 'crashed'; v.t = 0; v.done = false; v.rounds++;
    if (ctx.audio && ctx.audio.impact) { try { ctx.audio.impact('prop', spd); } catch (e) { /* ok */ } }
    scatter(v, side);
    const veh = playerVeh();
    if (veh) {                                     // chỉ chậm lại, không kẹt —
      const vs = veh.state;                        // speed được physics tính lại
      vs.vx *= 0.55; vs.vz *= 0.55; vs.speed *= 0.55;   // từ vx/vz nên scale cả hai
    }
    toast(T21.crash[(v.rounds - 1) % T21.crash.length], '', 0xff7043);
  }
  function openVendorTalk(v) {
    if (!ctx.story || !ctx.story.talk) { v.st = 'done'; return; }
    const lines = v.dialogs === 0 ? T21.first : T21.again[(v.dialogs - 1) % T21.again.length];
    v.dialogs++;
    const money = (ctx.player && ctx.player.state && ctx.player.state.money) || 0;
    const canPay = money >= 30000;
    ctx.story.talk(mkLines(lines), {
      title: T21.who,
      choices: canPay ? [{ vi: CHOICES.pay }, { vi: CHOICES.work }] : [{ vi: CHOICES.work }],
      onPick: (c, i) => {
        if (canPay && i === 0) {
          ctx.player.state.money -= 30000;
          if (ctx.missions && ctx.missions.save) ctx.missions.save();
          if (ctx.story && ctx.story.talk) ctx.story.talk(mkLines(T21.pay), { title: T21.who });
          v.st = 'done';
        } else if (i === (canPay ? 1 : 0)) {
          startWork(v);
        }
      },
    });
  }
  function stepVendors(h) {
    const pp = playerPos();
    const veh = playerVeh();
    const spd = veh ? Math.abs(veh.state.speed || 0) : 0;
    let anyVis = false;
    for (const v of vendors) {
      const d = distXZ(pp.x, pp.z, v.x, v.z);
      const vis = d <= 90;                         // xa 90 m: không vẽ, không update
      v.grp.visible = vis;
      if (vis) anyVis = true;
      if (vis && v.ch) v.ch.update(h);
      if (v.st === 'ok' && veh && spd > 3) {
        for (let s = 0; s < 2; s++) {
          if (distXZ(veh.state.x, veh.state.z, v.baskets[s].x, v.baskets[s].z) < 1.7) {
            crashVendor(v, spd, s);
            break;
          }
        }
      }
      if (v.st === 'crashed') {
        v.t += h;
        if (v.tip < 1) { v.tip = Math.min(1, v.tip + h / 0.35); setLoadMatrix(v); }
        if (!v.done) {
          if (d > 60) {
            // B.3 bỏ chạy > 60 m: truy nã 1 sao — trừ khi đang trong nhiệm vụ (B.4)
            v.done = true; v.st = 'fled';
            if (!busyNow()) {
              try { if (ctx.police && ctx.police.addHeat) ctx.police.addHeat(1, { witnessed: true }); } catch (e) { /* ok */ }
              toast('Tông đổ gánh hàng rồi bỏ chạy, bị truy nã 1 sao!', '', 0xff1744);
            }
          } else if (v.t > 2 || spd < 0.5) {
            v.done = true;
            if (busyNow()) v.st = 'silent';        // B.4: trong nhiệm vụ — không thoại
            else { v.st = 'talk'; openVendorTalk(v); }
          }
        }
      } else if (v.st === 'done' || v.st === 'fled' || v.st === 'silent' || v.st === 'talk') {
        // B.5: xa 50 m liên tục 60 s -> dựng lại gánh như cũ
        if (d > 50) v.restoreT += h; else v.restoreT = 0;
        if (v.restoreT >= 60) {
          v.restoreT = 0;
          v.st = 'ok'; v.t = 0; v.done = false;
          if (v.tip > 0) { v.tip = 0; setLoadMatrix(v); }
          clearOrangesNear(v.x, v.z, 8);
        }
      }
    }
    if (loadMesh) loadMesh.visible = anyVis || oranges.length > 0;
  }

  // ---------------- nhiệm vụ nhỏ: giao 3 túi cam đền bà (VIEC B.3) ----------------
  const mini = { active: null };
  let beaconGeo = null, beaconMat = null;
  function startWork(v) {
    v.st = 'work';
    const c = ctx.city;
    const spots = [];
    let tries = 0;
    while (spots.length < 3 && tries++ < 300) {
      const a = rng() * Math.PI * 2, r = 50 + rng() * 90;
      const cand = kerb({ x: v.x + Math.cos(a) * r, z: v.z + Math.sin(a) * r });
      if (c && c.offRoad && c.offRoad(cand.x, cand.z) < 1.6) continue;
      if (c && c.waterAt && c.waterAt(cand.x, cand.z)) continue;
      if (c && c.colliders && c.colliders.query(cand.x, cand.z, 0.8).length) continue;
      let ok = true;
      for (const s of spots) if (distXZ(s.x, s.z, cand.x, cand.z) < 18) { ok = false; break; }
      if (!ok) continue;
      spots.push({ x: cand.x, z: cand.z, got: false, beacon: null });
    }
    if (!beaconGeo) {
      beaconGeo = new T.CylinderGeometry(0.7, 0.7, 7, 10, 1, true);
      beaconMat = new T.MeshBasicMaterial({
        color: 0xffd54a, transparent: true, opacity: 0.4,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
      });
    }
    for (const s of spots) {
      const b = new T.Mesh(beaconGeo, beaconMat);
      b.position.set(s.x, gy(s.x, s.z) + 3.5, s.z);
      scene().add(b);
      s.beacon = b;
    }
    mini.active = { vendor: v, spots, got: 0, t: 100 };
    toast('Giao 3 túi cam cho khách quen của bà Sáu — trong 100 giây!', 'Deliver 3 orange bags — 100 s!', KIT_GOLD);
  }
  const KIT_GOLD = 0xffd54a;
  function endWork(m, win) {
    for (const s of m.spots) if (s.beacon && s.beacon.parent) s.beacon.parent.remove(s.beacon);
    mini.active = null;
    const v = m.vendor;
    v.st = 'done';
    if (!ctx.story || !ctx.story.talk) return;
    if (win) {
      if (ctx.player && ctx.player.state) ctx.player.state.money += 30000;
      if (ctx.missions && ctx.missions.save) ctx.missions.save();
      ctx.story.talk(withPay(T21.thanks, fmtVND(30000)), { title: T21.who });
    } else {
      ctx.story.talk(mkLines(T21.fail), { title: T21.who });
    }
  }
  function stepMini(h) {
    const m = mini.active;
    if (!m) return;
    m.t -= h;
    const pp = playerPos();
    for (const s of m.spots) {
      if (s.got) continue;
      if (distXZ(pp.x, pp.z, s.x, s.z) < 6) {
        s.got = true; m.got++;
        if (s.beacon) s.beacon.visible = false;
        toast(T21.to[(m.got - 1) % T21.to.length], '', KIT_GOLD);
      }
    }
    if (m.spots.length && m.got >= m.spots.length) { endWork(m, true); return; }
    if (m.t <= 0) endWork(m, false);
  }

  // ---------------- hooks ----------------
  function regComplete() {
    if (!ctx.missions || !ctx.missions.onComplete) return;
    ctx.missions.onComplete((ev) => {
      clearReceivers();
      const id = ev && ev.id;
      if (!JOB_TALK[id] || id === 21) return;
      const t = JOB_TALK[id];
      if (TAXI[id]) {
        endTaxiPax();
        const g = givers.get(2);
        if (g) g.hide = false;                     // Anh Tom đứng lại chỗ cũ
      }
      if (!ctx.story || !ctx.story.talk) return;
      const lines = ev.win ? withPay(t.thanks, fmtVND(ev.reward || 0)) : mkLines(t.fail);
      ctx.story.talk(lines, { title: t.who });
    });
  }
  function updateLabels() {
    if (!labelBox || !ctx.camera || !ctx.renderer || !ctx.renderer.domElement) return;
    const w = ctx.renderer.domElement.clientWidth || 1;
    const hg = ctx.renderer.domElement.clientHeight || 1;
    const pp = playerPos();
    for (const g of givers.values()) {
      const el = g.label;
      if (!el) continue;
      const d = distXZ(pp.x, pp.z, g.x, g.z);
      if (g.hide || d > 26) { if (el.style.display !== 'none') el.style.display = 'none'; continue; }
      _lv.set(g.x, gy(g.x, g.z) + 2.15, g.z).project(ctx.camera);
      if (_lv.z > 1 || _lv.z < -1) { el.style.display = 'none'; continue; }
      el.style.display = '';
      el.style.left = ((_lv.x * 0.5 + 0.5) * w) + 'px';
      el.style.top = ((-_lv.y * 0.5 + 0.5) * hg) + 'px';
    }
  }
  function update(h) {
    if (!scene()) return;
    if (!vendors.length && !loadMesh) spawnVendors();
    initOranges();
    pollT -= h;
    if (pollT <= 0) { pollT = 1; pollGivers(); }
    const pp = playerPos();
    for (const g of givers.values()) {
      if (g.hide) continue;
      const vis = distXZ(pp.x, pp.z, g.x, g.z) <= 90;
      if (g.grp.visible !== vis) {
        g.grp.visible = vis;
        // vào tầm: khẳng định lại visible — rig có thể bị trim ẩn bằng
        // matrixWorld cũ ngay frame sau khi spawn (flake người giao biến mất)
        if (vis && g.ch && g.ch.managed !== true) {
          g.ch.group.visible = true;
          for (const k of g.ch.group.children) k.visible = true;
        }
      }
      if (vis && g.ch) g.ch.update(h);
    }
    ensureReceivers();
    stepReceivers(h);
    stepTaxi(h);
    stepVendors(h);
    stepMini(h);
    stepOranges(h);
  }
  function frame(dt) { updateLabels(); }
  function start() {
    regNearby();
    regComplete();
  }

  // khẳng định visible cho rig nhân vật + warm xương (dùng cho ảnh test cận cảnh)
  function assertChar(grp, ch) {
    grp.visible = true;
    ch.group.visible = true;
    for (const k of ch.group.children) k.visible = true;
    ch.group.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.visible = true;
      o.frustumCulled = false;               // chỉ nhân vật cận cảnh
      if (o.skeleton) { try { o.skeleton.update(); } catch (e) { /* warm */ } }
    });
    grp.updateMatrixWorld(true);
    return true;
  }

  ctx.sidejobs = {
    giverPos(id) {
      const g = givers.get(+id);
      if (!g) return null;
      return { x: g.x, z: g.z, who: (JOB_TALK[+id] || {}).who || '' };
    },
    debug: {
      // draw-call test: ẩn/hiện mọi thứ sidejobs thêm vào scene
      setVisible(on) {
        for (const g of givers.values()) g.grp.visible = on;
        for (const v of vendors) v.grp.visible = on;
        for (const r of recv.chars) r.grp.visible = on;
        if (loadMesh) loadMesh.visible = on;
        if (orMesh) orMesh.visible = on && oranges.length > 0;
        if (propMesh) propMesh.visible = on;
      },
      spawnAll() { pollGivers(); return givers.size; },
      stats() {
        return {
          givers: givers.size, vendors: vendors.length,
          oranges: oranges.length, recv: recv.chars.length,
        };
      },
      vpos() { return vendors.map((v) => ({ x: v.x, z: v.z, st: v.st, tip: v.tip, rounds: v.rounds, b: v.baskets })); },
      miniPos() { return mini.active ? mini.active.spots.map((s) => ({ x: s.x, z: s.z, got: s.got })) : null; },
      // debug render: raw refs for in-page diagnostics only
      giver(id) { const g = givers.get(+id); return g ? { grp: g.grp, ch: g.ch } : null; },
      // ép người giao vào render list trước khi chụp ảnh test
      reassert(id) {
        const g = givers.get(+id);
        if (!g || !g.ch) return false;
        return assertChar(g.grp, g.ch);
      },
      // ép người ngồi bán vào render list trước khi chụp ảnh test
      vreassert(i) {
        const v = vendors[+i];
        if (!v || !v.ch) return false;
        return assertChar(v.grp, v.ch);
      },
    },
  };
  return { key: null, start, update, frame };
}
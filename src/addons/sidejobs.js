// sidejobs.js — VIEC code43 B: the odd-job givers (part A) are removed — side
// income now lives in the Grap gig app (gig.js). Kept: the 5 street vendors and
// the id-21 orange-bag errand (bà Sáu).
// 5 bà ngồi bán với gánh hai thúng ở vỉa hè phố cổ; tông trên 3 m/s -> thúng
// nghiêng, cam lăn, rồi: đền 30.000₫ / giao 3 túi cam / bỏ chạy hơn 60 m ->
// truy nã 1 sao.
import { JOB_TALK, CHOICES } from './sidejob_talk.js';
import { getLib, CONE_COLOR } from '../world/35_chars.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../core/00_const.js';
// VIEC 2026-12-26: hết cột sáng — điểm giao cam dùng cờ waymark.js chung
import { makeFlag } from './waymark.js';
// VIEC code72: roadside jobs share one orange-red guide colour
import { GUIDE_COL } from './guide.js';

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

  // ---------------- busy check (bà Sáu: trong nhiệm vụ thì không thoại) ----------------
  const raceBusy = () => { const r = ctx.race; return !!(r && r.state && r.state.phase !== 'idle'); };
  const busyNow = () => !!(ctx.missions && ctx.missions.active) ||
    !!(ctx.story && ctx.story.isActive && ctx.story.isActive()) || raceBusy() || !!mini.active;

  // VIEC code136 (LOI #31): bà Sáu chỉ bán 5:00-21:00 — ngoài giờ thì cả người,
  // gánh, vùng tông đều không có. Flip giờ CHỈ khi người chơi xa > 60 m khỏi mọi
  // gánh, khỏi biến mất/hiện ra ngay trước mắt. Kiểu openNow ở danfolk_*.js.
  const hour = () => (6 + ((ctx.state && ctx.state.dayT) || 0) * 24) % 24;
  const openNow = () => hour() >= 5 && hour() < 21;
  const gate = { open: null };
  function gateStep() {
    const want = openNow();
    if (gate.open === null) { gate.open = want; return; }
    if (gate.open === want) return;
    const pp = playerPos();
    for (const v of vendors) if (distXZ(pp.x, pp.z, v.x, v.z) < 60) return;   // chờ ra xa
    gate.open = want;
    if (!want) for (const v of vendors) {
      // đổ gánh dở mà tới giờ đóng: xử lý xong im lặng, khuya không truy nã ma
      if (v.st === 'crashed' && !v.done) { v.done = true; v.st = 'silent'; }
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
    // she is seated: the baskets stand on the ground, the pole lies in front of her knees
    _v3.set(v.x + Math.sin(v.face) * 0.62, gy(v.x, v.z) + 0.53 - 0.12 * v.tip, v.z + Math.cos(v.face) * 0.62);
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
    const stoolGeo = new T.CylinderGeometry(0.15, 0.2, 0.4, 8), stoolMat = new T.MeshLambertMaterial({ color: 0xc62828 });
    stoolGeo.translate(0, 0.2, 0);
    const stools = new T.InstancedMesh(stoolGeo, stoolMat, 5);    // one draw for all five; shown and hidden with the loads
    stools.frustumCulled = false; stools.count = 0;
    loadMesh.add(stools);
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
      ch.group.position.y = -0.5;                  // the sit clip keeps the hips 1 m up: down onto the stool
      grp.add(ch.group);
      grp.position.set(p.x, gy(p.x, p.z), p.z);
      grp.rotation.y = face;
      scene().add(grp);
      // warm-up: matrix world + xương sẵn trước frame vẽ đầu tiên (như spawnGiver)
      grp.updateMatrixWorld(true);
      ch.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) { try { o.skeleton.update(); } catch (e) { /* warm only */ } } });
      const baskets = [];
      for (const s of [-1, 1]) {
        baskets.push({ x: p.x + Math.cos(face) * (s * 0.78) + Math.sin(face) * 0.62, z: p.z - Math.sin(face) * (s * 0.78) + Math.cos(face) * 0.62 });
      }
      const v = {
        i, ch, grp, x: p.x, z: p.z, face, baskets,
        st: 'ok', t: 0, done: false, rounds: 0, dialogs: 0,
        tip: 0, restoreT: 0,
      };
      vendors.push(v);
      setLoadMatrix(v);
      stools.setMatrixAt(stools.count++, _m4.makeTranslation(p.x, gy(p.x, p.z), p.z));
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
          // VIEC code136: không sinh việc giao mà khách nhận sau 21:30 (chạy 100 s
          // + buffers; thoại mở từ 20:5x có thể kéo qua giờ đóng gánh)
          if (hour() + 25 / 60 >= 21.5) {
            toast('Giờ này khách ngủ rồi — mai cháu giao cam nhé!', '', 0xff7043);
            v.st = 'done';
          } else startWork(v);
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
  function startWork(v) {
    v.st = 'work';
    const c = ctx.city;
    const spots = [];
    let tries = 0;
    while (spots.length < 3 && tries++ < 300) {
      const a = rng() * Math.PI * 2, r = 50 + rng() * 90;
      const cand = kerb({ x: v.x + Math.cos(a) * r, z: v.z + Math.sin(a) * r });
      // on the pavement: far from the road is a yard or a back wall nobody can ride to
      if (c && c.offRoad) { const o = c.offRoad(cand.x, cand.z); if (o < 1.2 || o > 4) continue; }
      if (c && c.waterAt && c.waterAt(cand.x, cand.z)) continue;
      if (c && c.colliders && c.colliders.query(cand.x, cand.z, 0.8).length) continue;
      let ok = true;
      for (const s of spots) if (distXZ(s.x, s.z, cand.x, cand.z) < 18) { ok = false; break; }
      if (!ok) continue;
      spots.push({ x: cand.x, z: cand.z, got: false, beacon: null, who: null });
    }
    for (const s of spots) {
      // VIEC 2026-12-26: cột sáng additive -> cờ dọc đường (spot đã lọc mép đường,
      // không nước, không collider nên dựng thẳng tại chỗ, không cần kerbSpot)
      // VIEC code72: roadside job = CAM ĐỎ, không dùng vàng nhầm với nhiệm vụ
      const b = makeFlag(T, GUIDE_COL.side.hex);
      b.position.set(s.x, gy(s.x, s.z), s.z);
      scene().add(b);
      s.beacon = b;
    }
    mini.active = { vendor: v, spots, got: 0, t: 100, next: null, card: null };
    toast('Giao 3 túi cam cho khách quen của bà Sáu — trong 100 giây!', 'Deliver 3 orange bags — 100 s!', KIT_GOLD);
  }
  const KIT_GOLD = GUIDE_COL.side.hex;   // VIEC code72: toast colour = roadside-job colour
  function endWork(m, win) {
    for (const s of m.spots) {
      if (s.beacon && s.beacon.parent) s.beacon.parent.remove(s.beacon);
      if (s.who && !s.who.gone) s.who.dispose();
    }
    mini.active = null;
    if (ctx.story && ctx.story.errand) ctx.story.errand(null);
    const v = m.vendor;
    v.st = 'done';
    if (win === null || !ctx.story || !ctx.story.talk) return;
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
    if (ctx.story && ctx.story.isActive && ctx.story.isActive()) { endWork(m, null); return; }   // a mission takes over
    m.t -= h;
    const pp = playerPos();
    for (const s of m.spots) {
      if (s.got) continue;
      const d = distXZ(pp.x, pp.z, s.x, s.z);
      if (!s.who && d < 80 && ctx.story && ctx.story.pax) {      // the customer, waving by the flag
        s.who = ctx.story.pax({ x: s.x + 0.9, z: s.z, tpl: VEND_TPL[m.spots.indexOf(s)] });
        if (s.who && s.who.grp) s.who.grp.rotation.y = faceRoad(s.x, s.z);
      }
      if (d < 6) {
        s.got = true; m.got++;
        if (s.beacon) s.beacon.visible = false;
        toast(T21.to[(m.got - 1) % T21.to.length], '', KIT_GOLD);
      }
    }
    if (m.spots.length && m.got >= m.spots.length) { endWork(m, true); return; }
    if (m.t <= 0) { endWork(m, false); return; }
    // arrow, street route, map star and the goal box: one customer at a time, nearest first
    if (!m.next || m.next.got) {
      m.next = null;
      for (const s of m.spots) if (!s.got && (!m.next || distXZ(pp.x, pp.z, s.x, s.z) < distXZ(pp.x, pp.z, m.next.x, m.next.z))) m.next = s;
      if (m.next && ctx.story && ctx.story.errand) {
        m.card = ctx.story.errand({ x: m.next.x, z: m.next.z, label: 'Khách nhận cam', title: 'Giao cam đền bà Sáu',
          obj: 'Túi ' + (m.got + 1) + '/' + m.spots.length + ': đi theo lá cờ trên bản đồ, chạy sát lá cờ cam là giao xong', prog: '' });
      }
    }
    if (m.card) m.card.prog = 'còn ' + Math.ceil(m.t) + ' giây';
  }

  // ---------------- hooks ----------------
  function update(h) {
    if (!scene()) return;
    if (!vendors.length && !loadMesh) spawnVendors();
    initOranges();
    gateStep();
    if (gate.open) stepVendors(h);
    else {
      // VIEC code136: đóng giờ — người + gánh + vùng tông không tồn tại.
      // Việc giao cam đang chạy dở (stepMini) vẫn giao đủ + nhận tiền bình thường.
      for (const v of vendors) v.grp.visible = false;
      if (loadMesh) loadMesh.visible = false;
    }
    stepMini(h);
    stepOranges(h);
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
    seats() { return vendors; },     // { x, z }: story givers keep clear of them
    debug: {
      // draw-call test: ẩn/hiện mọi thứ sidejobs thêm vào scene
      setVisible(on) {
        for (const v of vendors) v.grp.visible = on;
        if (loadMesh) loadMesh.visible = on;
        if (orMesh) orMesh.visible = on && oranges.length > 0;
      },
      stats() {
        return { vendors: vendors.length, oranges: oranges.length };
      },
      vpos() { return vendors.map((v) => ({ x: v.x, z: v.z, st: v.st, tip: v.tip, rounds: v.rounds, face: v.face, b: v.baskets })); },
      // VIEC code136: giờ gánh đang mở + người/gánh có hiện ra không (test b31)
      gateOpen() { return { open: gate.open, vis: vendors.length ? vendors[0].grp.visible : null, load: loadMesh ? loadMesh.visible : null }; },
      miniPos() { return mini.active ? mini.active.spots.map((s) => ({ x: s.x, z: s.z, got: s.got })) : null; },
      // ép người ngồi bán vào render list trước khi chụp ảnh test
      vreassert(i) {
        const v = vendors[+i];
        if (!v || !v.ch) return false;
        return assertChar(v.grp, v.ch);
      },
    },
  };
  return { key: null, update };
}
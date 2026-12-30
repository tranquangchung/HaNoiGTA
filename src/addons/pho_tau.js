// pho_tau.js — hai quán "Cà phê đường tàu" trên phố tàu (x=560, z −700…−980).
// gọi món cà phê trứng / trà đá tại bàn sát tường, ngồi chờ tàu thật
// chạy qua (≤10 s bà chủ hét "Tàu tới! Co chân lại!", khách kéo ghế áp tường),
// bấm P đúng lúc tàu lướt qua mũi để ăn huy hiệu "Tàu lướt qua mũi" + một bài
// Phây — KHÔNG thưởng tiền. Ngồi trong quán là an toàn tuyệt đối (ghế cách tim
// đường ray 3.25 m, bán kính tàu đâm ~2.55 m) và làn giữa hai ray để trống
// cho xe máy chạy xuyên phố.
// Keys: B = gọi món, uống là ngồi / đứng dậy (qua nearby),
// P = chụp ảnh (phím chụp sẵn có — addon này chỉ quan sát, không nuốt phím).
// Draw budget: 6 lần vẽ tĩnh tại phố này (mỗi quán 3: nội thất merge + mặt biển
// hiệu + ghế khách kéo được), 0 lần vẽ thêm chỗ khác. 4 nhân vật (chủ quán + khách
// mỗi quán) là charLib — cùng loại với bà chủ bia hơi, không tính đồ dựng phố.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drawIcon } from './mapicons.js';
import { getLib } from '../world/35_chars.js';

const RAIL_X = 560;            // rail centre of the train street
const Z0 = -700, Z1 = -980;    // street span (city-built)
const SEAT_OFF = 3.25;         // m from rail centre to the seat row (> 2.55 hit r)
const TABLE_OFF = 2.55;        // m from rail centre to the table
const SIGN_X = 1.9;            // m from rail centre to the hanging sign plane
const SHOUT_ETA = 10;          // s before arrival the lady shouts
const PHOTO_R = 10;            // m — photo allowed near either café
const PHOTO_DZ = 18;           // m — train head within this of the player counts
const PHOTO_CD = 15;           // s between rewarded photos
const STAND_R2 = 0.5;          // stepping 0.7 m off the stool = standing up
const SIT_Y = 0.45 - 0.83;     // stool top minus the sit clip's hip height (SEAT_DROP in 33_crowd.js)

export function create(ctx) {
  const { THREE } = ctx;
  const ps = () => ctx.player.state;

  // ---------------------------------------------------------------- state
  const S = { seat: null, hasDrink: false, shots: 0, photoCd: 0, t: 0 };
  const cafes = [];            // filled by buildCafe() below
  let root = null;

  function toast(vi, en, col) {
    try { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); } catch { /* ok */ }
  }
  const lifeDbg = () => {
    const a = ctx.addons && ctx.addons.find((q) => q.id === 'life');
    return a && a.debug;
  };
  function blocked(x, z, r) {
    try { const d = lifeDbg(); return !!(d && d.blockedAt && d.blockedAt(x, z, r)); } catch { return false; }
  }
  const trState = () => {
    try { return ctx.traffic && ctx.traffic.trainState ? ctx.traffic.trainState() : null; } catch { return null; }
  };
  const trNext = () => {
    try { return ctx.traffic && ctx.traffic.trainNext ? ctx.traffic.trainNext('trainst') : 1e9; } catch { return 1e9; }
  };

  // ---------------------------------------------------------------- people
  const charLib = (() => { try { const g = getLib ? getLib() : null; return g || null; } catch { return null; } })();
  function makeFigure(shirt) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.25), new THREE.MeshLambertMaterial({ color: shirt || 0x4a6fa5 }));
    body.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9a066 }));
    head.position.y = 1.45;
    g.add(body, head);
    return g;
  }
  function spawnPerson(pose, x, z, heading, shirt) {
    if (charLib && charLib.spawn) {
      try {
        const c = charLib.spawn(Math.floor(Math.random() * charLib.count), {
          pose, hat: null, palette: charLib.randomColors(Math.random, { shirt }),
        });
        c.group.position.set(x, pose === 'sit' ? SIT_Y : 0, z);
        c.group.rotation.y = heading;
        return { group: c.group, char: c };
      } catch { /* fall through */ }
    }
    const g = makeFigure(shirt);
    g.position.set(x, 0, z); g.rotation.y = heading;
    return { group: g, char: null };
  }
  function disposePerson(p) {
    if (!p) return;
    if (p.group && p.group.parent) p.group.parent.remove(p.group);
    if (p.char && p.char.dispose) { try { p.char.dispose(); } catch { /* ok */ } }
  }

  // ---------------------------------------------------------------- seat scan
  // House fronts on this street vary z-wise (20_city.js tsHouse), so pick a z
  // where seat + table + customer stool are all clear of city colliders and of
  // the existing decorative café props, closest to the wanted spot.
  function findSeatZ(targetZ, wallDir) {
    const seatX = RAIL_X + wallDir * SEAT_OFF;
    const tabX = RAIL_X + wallDir * TABLE_OFF;
    const custZ = 1.15;
    const tcs = (ctx.city && ctx.city.pois && ctx.city.pois.trainCafes) || [];
    let best = null, bd = 1e9;
    for (let z = Z0 - 20; z >= Z1 + 20; z -= 1.5) {
      if (blocked(seatX, z, 0.45) || blocked(tabX, z, 0.5) || blocked(seatX, z + custZ, 0.45)) continue;
      let ok = true;
      for (const tc of tcs) {
        const tx = tc.x !== undefined ? tc.x : (tc.pos && tc.pos.x);
        const tz = tc.z !== undefined ? tc.z : (tc.pos && tc.pos.z);
        if (tx !== undefined && tz !== undefined && Math.hypot(tx - tabX, tz - z) < 2.4) { ok = false; break; }
      }
      if (!ok) continue;
      const d = Math.abs(z - targetZ);
      if (d < bd) { bd = d; best = z; }
    }
    return best !== null ? best : targetZ;
  }

  // ---------------------------------------------------------------- shared geo/materials
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const geos = [box, cyl];       // disposed at dispose()
  const mats = [];               // every material we make
  function lam(c, e, ei) {
    const m = new THREE.MeshLambertMaterial({ color: c });
    if (e !== undefined) { m.emissive = new THREE.Color(e); m.emissiveIntensity = ei != null ? ei : 1; }
    mats.push(m);
    return m;
  }
  function signTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 160;
    const g = cv.getContext('2d');
    g.fillStyle = '#f6d33c'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = '#b3261e'; g.lineWidth = 10; g.strokeRect(6, 6, 500, 148);
    g.textAlign = 'center';
    g.fillStyle = '#b3261e';
    g.font = 'bold 44px Arial, sans-serif';
    g.fillText('CÀ PHÊ ĐƯỜNG TÀU', 256, 70);
    g.fillStyle = '#4a2c12';
    g.font = 'bold 26px Arial, sans-serif';
    g.fillText('TRỨNG 25.000₫ · TRÀ ĐÁ 5.000₫', 256, 122);
    const tx = new THREE.CanvasTexture(cv);
    return tx;
  }

  // ---------------------------------------------------------------- build one café
  // side = -1 west (wall at smaller x) / +1 east. Everything stays at
  // |x − 560| ≥ 2.4 — the motorbike lane between the rails (x 558…562) is kept
  // completely clear, and the seats sit outside the 2.55 m train hit radius.
  let signTex = null, signMat = null, signGeo = null, stoolGeo = null;
  function buildCafe(side, targetZ) {
    const z = findSeatZ(targetZ, side);
    const seatX = RAIL_X + side * SEAT_OFF;
    const tabX = RAIL_X + side * TABLE_OFF;
    const awnX = seatX - side * 0.55;
    const poleX = seatX + side * 0.15;
    const signX = RAIL_X + side * SIGN_X;
    const seatH = -side * Math.PI / 2;              // face the table
    const custX = seatX, custZ = z + 1.15;
    const custH = Math.atan2(tabX - custX, z - custZ);

    // --- merged furniture (1 draw): table + stools + awning + sign board
    const gs = [];
    const put = (geo, c, sx, sy, sz, x, y, zz) => {
      geo = geo.clone();
      geo.scale(sx, sy, sz); geo.translate(x, y, zz);
      geo.deleteAttribute('uv');
      const n = geo.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c);
      for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
      gs.push(geo);
    };
    put(box, 0xb0763f, 0.8, 0.07, 1.5, tabX, 0.72, z);                       // table top
    for (const lx of [-0.3, 0.3]) for (const lz of [-0.6, 0.6]) put(box, 0x777777, 0.06, 0.72, 0.06, tabX + lx, 0.36, z + lz);
    put(cyl, 0xb8c9d9, 0.18, 0.22, 0.18, tabX, 0.87, z - 0.35);              // kettle
    put(cyl, 0xf2f2e6, 0.09, 0.07, 0.09, tabX - 0.18, 0.79, z + 0.2);        // cups
    put(cyl, 0xf2f2e6, 0.09, 0.07, 0.09, tabX + 0.12, 0.79, z + 0.32);
    put(cyl, 0xd84343, 0.34, 0.45, 0.34, seatX, 0.225, z);                   // player stool
    put(cyl, 0x3b7dd8, 0.34, 0.45, 0.34, seatX, 0.225, z - 1.15);            // spare stool
    put(box, 0x2b6cb0, 1.75, 0.06, 2.6, awnX, 2.45, z);                      // awning
    put(cyl, 0x8a8a8a, 0.07, 2.45, 0.07, poleX, 1.225, z - 1.2);             // poles
    put(cyl, 0x8a8a8a, 0.07, 2.45, 0.07, poleX, 1.225, z + 1.2);
    put(box, 0xf6d33c, 0.09, 0.85, 2.6, signX, 2.95, z);                     // sign board
    const mFur = new THREE.MeshLambertMaterial({ vertexColors: true });
    mats.push(mFur);
    const merged = mergeGeometries(gs, false);
    for (const q of gs) q.dispose();
    geos.push(merged);
    const fur = new THREE.Mesh(merged, mFur);
    root.add(fur);

    // --- sign face (1 draw, shared texture): canvas lettering, basic mat so it
    // reads day and night
    if (!signTex) { signTex = signTexture(); signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }); signMat.toneMapped = false; mats.push(signMat); }
    if (!signGeo) { signGeo = new THREE.PlaneGeometry(2.45, 0.72); geos.push(signGeo); }
    const face = new THREE.Mesh(signGeo, signMat);
    face.position.set(signX - side * 0.05, 2.95, z);
    face.rotation.y = -side * Math.PI / 2;
    root.add(face);

    // --- the customer's stool (1 draw): merged once, pulled toward the wall
    // when the train is 10 s out
    if (!stoolGeo) {
      const a = new THREE.CylinderGeometry(0.17, 0.17, 0.07, 10); a.translate(0, 0.44, 0);
      const legs = [];
      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const lg = new THREE.BoxGeometry(0.05, 0.44, 0.05);
        lg.translate(Math.cos(ang) * 0.12, 0.22, Math.sin(ang) * 0.12);
        legs.push(lg);
      }
      stoolGeo = mergeGeometries([a, ...legs], false);
      a.dispose(); for (const lg of legs) lg.dispose();
      geos.push(stoolGeo);
    }
    const stool = new THREE.Mesh(stoolGeo, lam(0x3fa34d));
    stool.position.set(custX, 0, custZ);
    root.add(stool);

    // --- people: seller behind the table, one customer on the stool
    const seller = spawnPerson('stand', tabX + side * 0.55, z - 0.75, Math.atan2(tabX - (tabX + side * 0.55), 0.75), 0x7a4988);
    root.add(seller.group);
    let cust = null;
    try { cust = spawnPerson('sit', custX, custZ, custH, undefined); root.add(cust.group); } catch { cust = null; }

    cafes.push({
      id: side < 0 ? 'W' : 'E', side, z,
      seat: { x: seatX, z, h: seatH },
      tab: { x: tabX, z },
      custX, stool, cust, seller, pull: 0, shout: false,
    });
  }

  root = new THREE.Group();
  root.name = 'pho-tau';
  ctx.scene.add(root);
  buildCafe(-1, -800);   // west café, against the west wall
  buildCafe(1, -872);    // east café, against the east wall

  // ---------------------------------------------------------------- ordering
  // prices: egg coffee 25.000₫, iced tea 5.000₫; the drinks feed /
  // stamina exactly like the equivalent life.js items (trứng +5hp/+20st + the
  // 90 s coffee buff, trà đá +4hp/+35st and unlocks stamina at ≥30).
  const MENU = [
    { id: 'trung', vi: 'Cà phê trứng', en: 'Egg coffee', cost: 25000, hp: 5, fed: 5, st: 20, buff: true },
    { id: 'trada', vi: 'Cốc trà đá', en: 'Iced tea', cost: 5000, hp: 4, fed: 4, st: 35 },
  ];
  function openShop() {
    if (!ctx.hud || !ctx.hud.shopOpen) return false;
    ctx.hud.shopOpen(MENU.map((m) => ({ id: m.id, vi: m.vi, en: m.en, cost: m.cost })).concat(S.seat ? [] : [{ id: 'ngoi', vi: 'Ngồi chơi thôi, chưa uống gì', en: 'Just sit for a while', cost: 0 }]), (it) => doBuy(it.id));
    return true;
  }
  function doBuy(id) {
    if (id === 'ngoi') { const p = ps(), c = nearestCafe(p.x, p.z, 6); if (c && !S.seat) { if (ctx.hud.shopClose) ctx.hud.shopClose(); trySit(c); } return true; }
    const m = MENU.find((q) => q.id === id);
    if (!m) return false;
    const st = ps();   // player state (money/health live here — NOT ctx.state)
    if (!st) return false;
    if ((st.money || 0) < m.cost) { toast('Không đủ tiền rồi — để hôm sau ghé tiếp nhé.', 'Not enough money'); return false; }
    st.money -= m.cost;
    st.health = Math.min(100, st.health + m.hp);
    st.fed = Math.min(100, st.fed + m.fed);
    st.stamina = Math.min(100, st.stamina + m.st);
    if (m.st >= 30) st.staminaLock = false;
    if (m.buff) { try { const d = lifeDbg(); if (d && d.setBuff) d.setBuff('coffee', 90); } catch { /* ok */ } }
    S.hasDrink = true;
    toast(m.id === 'trung'
      ? '☕ Cà phê trứng đây: đắng, ngọt, béo ngậy.'
      : '🧊 Trà đá đây, uống cho mát.',
    m.id === 'trung' ? 'Egg coffee' : 'Iced tea');
    const c = nearestCafe(st.x, st.z, 6);
    if (c && !S.seat) {                         // a drink comes with a stool
      if (!sitWhy() && ctx.hud.shopClose) ctx.hud.shopClose();
      trySit(c);
    }
    return true;
  }

  // ---------------------------------------------------------------- sit / stand
  function nearestCafe(x, z, rmax) {
    let best = null, bd = rmax * rmax;
    for (const c of cafes) {
      const dx = x - c.tab.x, dz = z - c.z;
      const d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  // the plastic stools along the whole street: sit on any of them, nothing to buy
  const benches = [];
  for (const tc of (ctx.city && ctx.city.pois && ctx.city.pois.trainCafes) || []) {
    for (const q of tc.stools || []) {
      if (Math.abs(q.x - RAIL_X) < 2.3 || blocked(q.x, q.z, 0.3)) continue;      // too near the rails, or inside a wall
      benches.push({ id: 'ghe', free: true, seat: { x: q.x, z: q.z, h: -tc.side * Math.PI / 2 }, tab: { x: q.x, z: q.z }, z: q.z });
    }
  }
  function nearestBench(x, z, r) {
    let b = null, bd = r;
    for (const q of benches) { const d = Math.hypot(q.seat.x - x, q.seat.z - z); if (d < bd) { bd = d; b = q; } }
    return b;
  }
  function trySit(c) { const w = sitWhy(); if (w) { toast(w, 'Not allowed to sit right now'); return false; } sitDown(c); return true; }
  // one short sentence per blocked reason (#4)
  function sitWhy() {
    const story = ctx.story;
    if (story && ((story.isActive && story.isActive()) || (story.busy && story.busy()))) return 'Đang mang nhiệm vụ — ngồi chờ tàu để lần khác nhé.';
    const gig = ctx.gig || ctx.grab;
    const ph = gig && gig.state && gig.state.phase;
    // only mid-order phases block ('off'/'idle' = Grap app off or free — sit away)
    if (ph === 'offer' || ph === 'toPickup' || ph === 'toDrop') return 'Đang giao đơn Grap — giao xong đã rồi hẵng ngồi!';
    if (ctx.police && ctx.police.heat > 0.001) return 'Công an đang đuổi — chạy ngay, chưa kịp ngồi.';
    return null;
  }
  // Minh really sits: the player rig asks for a walking pose every frame, so
  // the request is swapped on the instance while he is on the stool.
  let sat = null;
  function poseSit() {
    const pc = S.seat ? ctx.player && ctx.player.pchar : null;
    if (sat && sat.pc !== pc) {
      sat.pc.setPose = sat.os; sat.pc.group.position.y = 0; sat.pc.setPose('stand', 0.2); sat = null;
    }
    if (!pc) return;
    if (!sat) {
      const os = pc.setPose;
      pc.setPose = function (p, f) { return os.call(this, 'sit', f); };
      sat = { pc, os };
      pc.setPose('sit', 0.25);
    }
    pc.group.position.y = SIT_Y;
  }
  function sitDown(c) {
    const p = ctx.player;
    try { if (p.detachVehicle) p.detachVehicle(); } catch { /* ok */ }
    try { p.teleport(c.seat.x, c.seat.z, c.seat.h); } catch { /* ok */ }
    S.seat = c;
    toast('Ngồi chờ tàu thôi. Tàu tới thì bấm P chụp ảnh, bấm B để đứng dậy.',
      'Seated and safe — B leaves the chair anytime');
  }
  function standUp(say) {
    if (!S.seat) return;
    S.seat = null;
    if (say) toast('Đứng lên rồi — sẵn sàng bấm P khi tàu lướt qua.', 'Off the chair — ready for the P shot');
  }

  // ---------------------------------------------------------------- the P photo
  // P is the existing photo key (main.js → hud.photoToggle). This addon only
  // watches it and returns false, so photo mode still toggles as usual.
  const POSTS = [
    ['📸 "Tàu lướt qua mũi" — đúng giây tàu liếm qua mép mặt, tim đập nhanh hơn cả còi tàu.', 'Shot as the train grazed my nose — heartbeat faster than the horn.'],
    ['📸 Tàu lướt qua mũi — bà chủ còn đang co chân, mình đã bấm máy xong. Ảnh này đăng Facebook liền.', 'Train grazed my nose — the lady was still pulling her legs in. Straight to Facebook.'],
    ['📸 Thêm tấm "tàu lướt qua mũi" nữa — nghề chụp tàu đường tàu chính là đây.', 'Another "train grazed my nose" shot — this is the train-street photographer life.'],
  ];
  function tryPhoto() {
    const st = ps();
    if (!st) return false;
    if (!nearestCafe(st.x, st.z, PHOTO_R)) return false;
    const ts = trState();
    if (!ts || !ts.active || ts.kind !== 'trainst') return false;
    if (Math.abs(ts.x - RAIL_X) > 1.5) return false;
    if (Math.abs(ts.z - st.z) > PHOTO_DZ) return false;
    if (S.photoCd > 0) return false;
    S.photoCd = PHOTO_CD;
    S.shots++;
    try {
      const ach = ctx.addons && ctx.addons.find((a) => a.id === 'achieve');
      if (ach && ach.bump) ach.bump('photau', 1);
    } catch { /* ok */ }
    const [vi, en] = POSTS[(S.shots - 1) % POSTS.length];
    try {
      // the badge post is a consequence the player must see: if the rate/story
      // guards drop it, postForce lands it anyway (same channel, force flag)
      if (ctx.feed && ctx.feed.post) {
        S.lastPost = ctx.feed.post(vi, en, 'photau') ? 'ok'
          : (ctx.feed.postForce ? (ctx.feed.postForce(vi, en, 'photau') ? 'forced' : 'dropped') : 'dropped');
      } else S.lastPost = 'no-feed';
    } catch { S.lastPost = 'err'; }
    toast('📸 "Tàu lướt qua mũi"! +1 thành tích — không thưởng tiền, tiền nào bằng khoảnh khắc.', 'Badge unlocked — no cash, and none needed');
    return true;
  }

  // ---------------------------------------------------------------- keys
  function key(e) {
    if (!e || e.repeat) return false;
    if (!ctx.state || !ctx.state.started || ctx.state.paused) return false;
    if (ctx.mmenu && ctx.mmenu.isOpen) return false;
    const st = ps();
    if (!st || st.dead) return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    if (e.code === 'KeyP') { tryPhoto(); return false; }   // never swallow: photo mode still toggles
    return false;
  }

  // ---------------------------------------------------------------- update
  function update(h) {
    if (!root) return;
    S.t += h;
    if (S.photoCd > 0) S.photoCd -= h;
    const st = ps();
    if (!st) return;
    // strolled away from the seat = stood up (same 2.5 m rule as biahoi)
    if (S.seat) {
      const dx = st.x - S.seat.seat.x, dz = st.z - S.seat.seat.z;
      if (dx * dx + dz * dz > STAND_R2) S.seat = null;
    }
    poseSit();
    const tn = trNext();
    for (const c of cafes) {
      if (tn > SHOUT_ETA + 4) c.shout = false;              // pass over — re-arm for the next one
      const near = S.seat === c || (st.x - c.tab.x) * (st.x - c.tab.x) + (st.z - c.z) * (st.z - c.z) < 196;
      const want = near && tn > 0 && tn <= SHOUT_ETA ? 1 : 0;
      if (want && !c.shout) {
        c.shout = true;
        toast('🚂 Bà chủ: "Tàu tới! Co chân lại!"', 'Train coming! Pull your legs in!', '#ffd24a');
      }
      c.pull += (want - c.pull) * Math.min(1, h * 5);
      if (c.pull < 0.001) c.pull = 0;
      c.stool.position.x = c.custX + c.side * 0.4 * c.pull;
      if (c.cust) {
        c.cust.group.position.x = c.custX + c.side * 0.35 * c.pull;
        c.cust.group.rotation.z = c.side * 0.16 * c.pull;   // lean against the wall
        if (c.cust.char && c.cust.char.update) { try { c.cust.char.update(h); } catch { /* ok */ } }
      }
      if (c.seller && c.seller.char && c.seller.char.update) { try { c.seller.char.update(h); } catch { /* ok */ } }
    }
  }
  function frame() { /* visuals all live in update(); nothing per-render here */ }

  // ---------------------------------------------------------------- map marker
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, MS, big) => {
      const k = MS / 360;
      for (const c of cafes) {
        const [x, y] = W2M(c.tab.x, c.z);
        drawIcon(g, 'bowl', x, y, (big ? 7 : 8) * k, '#ff9f1c', true);
      }
    });
  }

  // ---------------------------------------------------------------- start
  function start() {
    if (ctx.addons && ctx.nearby && ctx.nearby.register) {
      ctx.nearby.register({
        id: 'photaucf', key: 'KeyB', r: 4.6,
        pos() { const p = ps(); if (!p) return null; const c = S.seat || nearestBench(p.x, p.z, 2) || nearestCafe(p.x, p.z, 30); return c ? c.tab : null; },
        text() {
          const p = ps();
          if (!p) return null;
          if (S.seat) return 'B: rời ghế';
          if (p.onFoot && nearestBench(p.x, p.z, 2)) return 'B: ngồi xuống ghế nhựa';
          const c = nearestCafe(p.x, p.z, 4.6);
          return c ? 'B: gọi món — cà phê đường tàu' : null;
        },
        greet: {
          name: 'Bà chủ quán cà phê đường tàu',
          lines: [
            'Ngồi đi em! Tàu chạy sát quán này mấy chục năm rồi.',
            'Ngồi uống nước chờ tàu nhé. Nhớ cầm sẵn máy ảnh.',
            'Tàu đi sát lắm, nhưng cứ ngồi yên trong quán là không sao.',
          ],
        },
        act() {
          if (S.seat) { standUp(true); return true; }
          const p = ps();
          const q = p && p.onFoot && nearestBench(p.x, p.z, 2);
          if (q) return trySit(q);
          const c = p && nearestCafe(p.x, p.z, 4.6);
          if (!c) return false;
          return openShop();
        },
      });
      ctx.nearby.register({
        id: 'photausit', key: 'Space', r: 1e9, ride: true,
        pos() { const p = ps(); return p ? { x: p.x, z: p.z } : null; },
        text() {
          if (!S.seat) return null;
          const ts = trState();
          if (ts && ts.active && ts.kind === 'trainst') return 'Tàu đang lướt qua — bấm P chụp đi!';
          const tn = trNext();
          if (tn >= 1e8) return null;
          return 'Tàu tới sau ' + Math.ceil(tn) + ' giây — P: chụp ảnh · B: đứng dậy';
        },
        usable() { return !!S.seat; },
        act() { return false; },                                 // Space stays the brake
      });
    }
    // badge def — bump('photau') on a well-timed P shot unlocks it (no money)
    try {
      const ach = ctx.addons.find((a) => a.id === 'achieve');
      if (ach && ach.register) ach.register({
        id: 'photau', icon: '📸', vi: 'Tàu lướt qua mũi', en: 'Train grazed your nose',
        hvi: 'Chụp đúng lúc tàu lướt qua mũi mặt — vẫn ngồi yên một chỗ, không một sợi tóc bay.',
        hen: 'Snap the shot as the train grazes your nose — still seated, not a hair ruffled.',
        c: 'photauHits', goal: 1,
      });
    } catch { /* ok */ }
    toast('🚂 Phố tàu có quán cà phê rồi — tìm chấm 🥣 trên bản đồ, tới quán bấm B gọi món.',
      'Train-street cafés are open — find the bowl dot on the map, press B to order');
  }

  // ---------------------------------------------------------------- dispose
  function dispose() {
    try {
      if (root && root.parent) root.parent.remove(root);
      for (const c of cafes) { disposePerson(c.seller); disposePerson(c.cust); }
      cafes.length = 0;
      for (const q of geos) { try { q.dispose(); } catch { /* ok */ } }
      for (const m of mats) { try { m.dispose(); } catch { /* ok */ } }
      if (signTex) { try { signTex.dispose(); } catch { /* ok */ } }
    } catch { /* ok */ }
    root = null;
  }

  // ---------------------------------------------------------------- api
  const api = {
    id: 'pho_tau',
    key, start, update, frame, dispose,
    helpTitle: 'Cà phê đường tàu',
    help: 'Hai quán sát đường ray. B: gọi món (cà phê trứng 25.000₫, trà đá 5.000₫) rồi ngồi chờ tàu. Tàu lướt qua thì bấm P chụp ảnh để lấy huy hiệu. B: đứng dậy.',
    get phase() { return S.seat ? 'sitting' : 'idle'; },
    leave() { standUp(true); },
    get seatId() { return S.seat ? S.seat.id : null; },
    get shots() { return S.shots; },
    debug: {
      sitWhy,
      sit() { const p = ps(); const c = p && nearestCafe(p.x, p.z, 6); if (!c) return 'no-cafe'; const w = sitWhy(); if (w) return w; sitDown(c); return 'ok'; },
      stand() { standUp(true); return 'ok'; },
      order() { const p = ps(); const c = p && nearestCafe(p.x, p.z, 6); if (!c) return 'no-cafe'; return openShop() ? 'ok' : 'no-hud'; },
      buy: (id) => doBuy(id),
      eta: () => trNext(),
      state: () => ({
        phase: api.phase, shots: S.shots, hasDrink: S.hasDrink, photoCd: +S.photoCd.toFixed(1), lastPost: S.lastPost,
        benches: benches.map((q) => [+q.seat.x.toFixed(2), +q.seat.z.toFixed(1)]),
        cafes: cafes.map((c) => ({ id: c.id, z: c.z, seat: { x: +c.seat.x.toFixed(2), z: c.seat.z }, pull: +c.pull.toFixed(2), shout: c.shout })),
      }),
    },
  };
  ctx.phoTau = api;
  return api;
}
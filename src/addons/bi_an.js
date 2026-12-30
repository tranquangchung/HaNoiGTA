// bi_an.js — VIỆC BÍ ẨN (VIEC code146: ported from code116 to the current build).
// Occasional errands texted by "Số lạ". Rules: never touches story progress/save
// keys; badge rewards only, no money, no penalties; tickets/rental fees are paid
// at the real prices (metro 8k, cruise boat 30k, canoe 100k, VF car 150k, heli
// 200k); abandonable anytime; first message only after story mission ch1m5, then
// at least 3 in-game days apart; never while on a mission, carrying a passenger,
// holding a Grap order, being chased, or riding train/boat/heli. Story mission
// or Grap order taken mid-errand -> errand auto-stashes and comes back.
// Private save key 'hanoi36_bian'; old v1 saves open. Zero scene draws idle.
import { getLib } from '../world/35_chars.js';
import { createFishing } from './cau_dep.js';
import { LAYOUT } from '../core/00_const.js';

const KEY = 'hanoi36_bian';
const ORDER = ['tau_dien', 'dep', 'thung', 'oto', 'truc_thang', 'gap'];
// what each errand costs at the real price (the addons charge it themselves;
// bi_an only shows the price up front when the player cannot pay yet)
const FEE = { tau_dien: 8000, dep: 20000, thung: 100000, oto: 150000, truc_thang: 200000, gap: 0 };
const PRICE = { tau_dien: 'Vé tàu điện', dep: 'Thuê thuyền vịt', thung: 'Thuê ca nô', oto: 'Thuê ô tô', truc_thang: 'Thuê trực thăng' };

// exact message texts required by VIEC.md — do not reword
const MSG = {
  tau_dien: 'Có người để quên cái ô đỏ ở ga Cát Linh. Lại gần là nhặt được. Mang đi tàu điện tới ga Thái Hà, trả ông cụ đứng ở cửa ga. Đừng hỏi tôi là ai.',
  dep: 'Giữa hồ Tây có chiếc dép tổ ong đang trôi. Thuê thuyền vịt ra câu hộ tôi, cần câu tôi để sẵn trên thuyền. Câu một chiếc thôi, chiếc kia chủ nó đang đi, đứng đợi ở bến ấy.',
  thung: 'Ba thùng xốp trôi trên sông Hồng, gần cầu Long Biên. Thuê ca nô vớt cho sạch sông. Bên trong không có gì đâu, tôi xem rồi.',
  oto: 'Có bà cụ gần ga Cát Linh muốn đi ô tô một vòng Hồ Gươm. Thuê xe rồi chở bà đi hộ tôi. Chạy êm thôi, bà đang bế con gà.',
  truc_thang: 'Bay qua hồ Gươm xem hộ Cụ Rùa có nhà không. Tôi gọi mãi cụ không nghe máy.',
  gap: 'Cảm ơn nhé, đi đủ cả rồi. Ra ga Thái Hà gặp tôi.',
};
const TITLES = {
  tau_dien: ['Chiếc ô đỏ', 'The red umbrella'],
  dep: ['Chiếc dép tổ ong', 'The honeycomb sandal'],
  thung: ['Ba thùng xốp', 'Three foam boxes'],
  oto: ['Bà cụ và con gà', 'The grandma and her chicken'],
  truc_thang: ['Cụ Rùa từ trên trời', 'Turtle Tower from above'],
  gap: ['Gặp Số lạ', 'Meeting the stranger'],
};
// [icon, vi, en] — registered through achieve.register(), bumped on completion
const BADGE = {
  tau_dien: ['☂️', 'Người trả ô', 'Umbrella returned'],
  dep: ['🩴', 'Cứu hộ dép tổ ong', 'Honeycomb-sandal rescue'],
  thung: ['📦', 'Sạch một khúc sông', 'One stretch of river cleaned'],
  oto: ['🐔', 'Tài xế của gà', "The chicken's driver"],
  truc_thang: ['🚁', 'Thăm Cụ Rùa từ trên trời', 'Turtle Tower visit from above'],
  gap: ['🤝', 'Bạn của số lạ', 'Friend of the unknown number'],
};
const DONE_LINE = {
  tau_dien: 'Ông cụ: “Ô của tôi đây rồi. Trời nắng chang chang, may quá.”',
  dep: 'Chủ dép: “Đúng dép của tôi rồi! Hai hôm nay tôi nhảy lò cò, trẻ con cả phố cứ rủ vào chơi cùng.”',
  thung: 'Sông sạch rồi. Ba thùng xốp đã vào bờ.',
  oto: 'Bà cụ: “Êm quá. Con gà ngủ mất rồi.”',
  truc_thang: 'Số lạ: "Cụ vẫn khoẻ à? Thế là yên tâm rồi, cảm ơn nhé."',
  gap: 'Xong hết việc của Số lạ. Bạn có thêm một người bạn: ông Hoè.',
};

export function create(ctx) {
  // hand-placed coordinates (metro stations, docks, river) — meaningless under ?map=osm
  try { if (new URLSearchParams(location.search).get('map') === 'osm') return null; } catch { /* no location */ }
  const T = ctx.THREE;
  if (!T) return null;

  // ---------------- save (private key, never touches story saves) ----------------
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) return s; } catch { /* fresh */ }
    return null;
  }
  const sv0 = load();
  const sv = Object.assign({ v: 1, done: {}, cur: null, parked: null, offer: null, lastAt: 0, playT: 0, need: 0, seen: 0 }, sv0 || {});
  if (sv0) {
    // old v1 saves (code116 era): messages were already going out — treat them as
    // seen and replace the old 10-15 min spacing with the 3 in-game day spacing
    if (sv.lastAt > 0) sv.seen = 1;
    if (!sv.seen) sv.need = 0;
    else if (sv.need < 3600) sv.need = 3600 + Math.random() * 300;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch { /* full/blocked */ } }

  const boatDocks = () => { const b = (ctx.addons || []).find((a) => a && Array.isArray(a.docks)) || ctx.boats; return (b && b.docks) || []; };
  let padC = null;
  const heliPads = (h) => { if (!padC) { try { padC = h.debug().pads; } catch { return []; } } return padC || []; };   // the pads never move: asked once
  const A = (id) => (ctx.addons || []).find((a) => a && a.id === id);
  const gy = (x, z) => { const c = ctx.city; return c && c.groundY ? c.groundY(x, z) : 0; };
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col || '#c39bff'); };
  const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  // ---------------- fixed spots (resolved lazily once city + addons exist) ----------------
  let SP = null;
  // straight ahead of whoever steps out of the station, far enough to be seen and walked up to
  function manSpot(c, s) {
    const h = s.exitH || 0, fx = Math.sin(h), fz = Math.cos(h);
    for (const f of [7, 6, 8, 5]) for (const r of [0, 2, -2, 4, -4]) {
      const x = s.exitX + fx * f - fz * r, z = s.exitZ + fz * f + fx * r;
      if (c.waterAt && c.waterAt(x, z)) continue;
      if (c.colliders && [...c.colliders.query(x, z, 0.8)].some((k) => k.miny < 2)) continue;
      return { x, z, h: h + Math.PI };
    }
    return { x: s.exitX + fx * 5, z: s.exitZ + fz * 5, h: h + Math.PI };
  }
  function spots() {
    if (SP) return SP;
    const c = ctx.city; if (!c) return null;
    const m = A('metro');
    const s0 = m && m.stations ? m.stations.find((s) => /Cát Linh/i.test(s.vi || '')) : null;
    const s2 = m && m.stations ? m.stations.find((s) => /Thái Hà/i.test(s.vi || '')) : null;
    const lake = LAYOUT.lake || { x: 0, z: 0, rx: 250, rz: 210 };
    const tb = LAYOUT.turtle || { x: -30, z: 150 };
    // carDest: drop-off ON LAND beside the east shore of Hoan Kiem.
    // Scan inland→water along z = lake.z+40, then back off 8 m onto the shore.
    let carDest = { x: lake.x + lake.rx * 1.05, z: lake.z + 40 };
    if (c.waterAt) {
      for (let x = lake.x + lake.rx * 1.35; x > lake.x; x -= 4) {
        if (c.waterAt(x, lake.z + 40)) { carDest = { x: x + 8, z: lake.z + 40 }; break; }
      }
    }
    const o = {
      iCat: s0 ? s0.i : 0, iThai: s2 ? s2.i : 2,
      // plaza in front of the gate: the +0.6 point sat INSIDE the station
      // building's collider (umbrella spawned unseen inside a wall — probe dbg10)
      gate: s0 ? { x: s0.ex, z: s0.ez } : null,
      umb: s0 ? { x: s0.ex - 8.0, z: s0.ez + 6.0 } : null,   // open grass, clear of the tower and the stairs
      man: s2 ? manSpot(c, s2) : null,                 // a few steps ahead of the Thái Hà exit
      grandma: s0 ? { x: s0.ex - 4.2, z: s0.ez - 1.0 } : null,
      carDest,
      turtle: { x: tb.x, z: tb.z },
      sandal: null, boxes: [],
    };
    // dep errand: the sandal floats a short pedal out from the duck-boat pier
    const sw = boatDocks().find((k) => k.kind === 'swan');
    if (sw && c.waterAt) {
      const lx = sw.moor.x - sw.land.x, lz = sw.moor.z - sw.land.z, a0 = Math.atan2(lx, lz);
      out: for (const r of [42, 34, 26]) for (const da of [0.35, -0.35, 0, 0.7, -0.7]) {
        const x = sw.moor.x + Math.sin(a0 + da) * r, z = sw.moor.z + Math.cos(a0 + da) * r;
        let ok = true;
        for (let k = 0; k < 8 && ok; k++) ok = !!c.waterAt(x + Math.sin(k * 0.785) * 8, z + Math.cos(k * 0.785) * 8);
        if (ok) { o.sandal = { x, z }; break out; }
      }
      // its owner waits on the bank a few steps from the pier
      for (const [f, q] of [[-3.5, 3], [-3.5, -3], [-5, 0], [-2, 4.5], [-2, -4.5], [-6, 3], [-6, -3]]) {
        const x = sw.land.x + Math.sin(a0) * f + Math.cos(a0) * q, z = sw.land.z + Math.cos(a0) * f - Math.sin(a0) * q;
        if (c.waterAt(x, z) || (c.colliders && c.colliders.query && c.colliders.query(x, z, 0.6).length)) continue;
        o.owner = { x, z, h: Math.atan2(sw.land.x - x, sw.land.z - z) }; break;
      }
    }
    if (c.waterAt) {                                   // three foam boxes on the Red River near Long Bien
      // out in the stream: 16 m of water on every side, or they are picked up from the bank
      const deep = (x, z) => { for (let a = 0; a < 8; a++) if (!c.waterAt(x + Math.cos(a * 0.785) * 16, z + Math.sin(a * 0.785) * 16)) return false; return c.waterAt(x, z); };
      for (const bx of [1080, 1140, 1190]) {
        for (let z = -400 + o.boxes.length * 60; z <= -60; z += 10) {
          if (deep(bx, z)) { o.boxes.push({ x: bx, z }); break; }
        }
      }
    }
    if (!o.boxes.length) o.boxes = null;
    SP = o;
    return o;
  }
  function taskOk(id) {
    const s = spots(); if (!s) return false;
    if (id === 'tau_dien' || id === 'gap') return !!(s.umb || s.man) && !!s.man;
    if (id === 'dep') return !!s.sandal;
    if (id === 'thung') return !!s.boxes;
    if (id === 'oto') return !!s.grandma;
    if (id === 'truc_thang') return !!A('truc_thang');  // errand 5 only when the heli addon exists
    return false;
  }
  function nextTask() {
    for (const id of ORDER) {
      if (sv.done[id]) continue;
      if (id === 'gap' && !ORDER.slice(0, 5).every((k) => sv.done[k])) continue; // 6 waits for all five
      if (!taskOk(id)) continue;
      return id;
    }
    return null;
  }

  // ---------------- idle gate — checked at most every 2 s, zero draws ----------------
  function storyBusyNow() {
    const ms = ctx.missions;
    const story = A('story');
    return !!(ms && ms.active) || !!(story && story.busy && story.busy());
  }
  function gigBusyNow() {
    const g = A('gig');
    return !!(g && g.state && g.state.order);
  }
  function grabBusyNow() {                             // player is a passenger on the scooter
    const g = ctx.grab;
    return !!(g && g.state && g.state.phase === 'riding');
  }
  function rideBusyNow() {                             // on a train, boat or helicopter
    const m = A('metro'); if (m && m.ride) return true;
    if (ctx.thuyen && ctx.thuyen.riding) return true;
    const p = ctx.player && ctx.player.state;
    const v = p && p.vehicle;
    if (v && (v.type === 'heli' || v.type === 'swan' || v.type === 'canoe' || v.onWater)) return true;
    return false;
  }
  function ch1m5Done() {                               // first message only after story mission 5
    const story = A('story');
    try { if (story && story.debug && story.debug.info) { const d = story.debug.info().done; if (Array.isArray(d) && d.indexOf('ch1m5') >= 0) return true; } } catch { /* guard */ }
    try { const s = JSON.parse(localStorage.getItem('hanoi36_story')); if (s && Array.isArray(s.done) && s.done.indexOf('ch1m5') >= 0) return true; } catch { /* guard */ }
    return false;
  }
  function idleNow() {
    const st = ctx.state; if (!st || !st.started || st.paused) return false;
    const p = ctx.player && ctx.player.state; if (!p || p.dead) return false;
    if (storyBusyNow() || gigBusyNow() || grabBusyNow() || rideBusyNow()) return false;
    const pol = ctx.police;
    if (pol && ((pol.stars || 0) > 0 || (pol.heat || 0) > 0)) return false;
    const hud = ctx.hud;
    if (hud && ((hud.shopIsOpen && hud.shopIsOpen()) || hud.bigMapOpen)) return false;
    if (ctx.mmenu && ctx.mmenu.isOpen) return false;
    return true;
  }
  function gateOk() {                                  // full offer conditions
    if (sv.cur || sv.parked || sv.offer) return false;
    if (!idleNow()) return false;
    if (!ch1m5Done()) return false;                    // sau khi xong nhiệm vụ 5
    if (sv.seen && sv.playT - sv.lastAt < sv.need) return false;   // >= 3 in-game days apart
    const id = nextTask(); if (!id) return false;
    return id;                                        // money no longer blocks: the phone shows the price
  }
  function buzz() {                                    // phone vibrates gently (same CSS class)
    const root = document.getElementById('ph-root');
    if (!root) return;
    root.classList.add('ph-buzz');
    clearTimeout(buzz._t);
    buzz._t = setTimeout(() => root.classList.remove('ph-buzz'), 1900);
  }
  function makeOffer(id) {
    sv.offer = id; sv.seen = 1; sv.lastAt = sv.playT; sv.need = 3600 + Math.random() * 300; save();
    buzz();
    toast('Có tin nhắn từ Số lạ. Bấm I mở điện thoại ra đọc.', 'New message from an unknown number — press I to read it', '#c39bff');
  }

  // ---------------- props & NPCs — only while an errand is active (≤4 extra draws) ----------------
  const lam = (c) => new T.MeshLambertMaterial({ color: c });
  let sceneFor = null;                 // errand id currently built
  let sceneObjs = [];                  // groups added to the scene
  let props = [];                      // bobbing water props {g, y0, ph}

  function keep(g) { if (ctx.scene) ctx.scene.add(g); sceneObjs.push(g); return g; }
  function clearScene() {
    if (man) { try { man.dispose(); } catch (e) { /* already gone */ } man = null; }
    if (show) { show = null; ctx.freeCam = null; }
    for (const g of sceneObjs) {
      if (ctx.scene) ctx.scene.remove(g);
      g.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
    }
    sceneObjs = []; props = [];
  }

  // closed red umbrella stuck in the ground (visible from ~15 m)
  function propUmbrella(x, z, tilt) {
    const g = new T.Group();
    const shaft = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.95, 6), lam(0x37474F));
    shaft.position.y = 0.47;
    const bundle = new T.Mesh(new T.CylinderGeometry(0.055, 0.08, 0.5, 8), lam(0xC62828));
    bundle.position.y = 0.62;
    const tip = new T.Mesh(new T.ConeGeometry(0.06, 0.18, 8), lam(0xC62828));
    tip.position.y = 0.95;
    g.add(shaft, bundle, tip);
    g.position.set(x, gy(x, z), z);
    g.rotation.z = tilt || 0.08;
    g.name = 'bianprop';
    return keep(g);
  }
  // honeycomb slide sandal floating on the water
  function propSandal(x, z) {
    const g = new T.Group();
    const sole = new T.Mesh(new T.BoxGeometry(0.46, 0.06, 0.22), lam(0xFF7043));
    const strap = new T.Mesh(new T.BoxGeometry(0.2, 0.05, 0.24), lam(0xE64A19));
    strap.position.set(-0.06, 0.05, 0);
    g.add(sole, strap);
    const y0 = -0.36;
    g.position.set(x, y0, z);
    g.rotation.y = 1.1;
    g.name = 'bianprop';
    keep(g);
    props.push({ g, y0, ph: Math.random() * 6 });
    return g;
  }
  // white styrofoam box floating on the river
  function propBox(x, z, i) {
    const g = new T.Mesh(new T.BoxGeometry(0.5, 0.42, 0.5), lam(0xF5F5F0));
    const y0 = 0.1;
    g.position.set(x, y0, z);
    g.rotation.y = i * 0.7;
    g.name = 'bianprop';
    keep(g);
    props.push({ g, y0, ph: i * 2.1 });
    return g;
  }

  // skinned NPC from the shared char lib; returns the wrapper group or null
  function makeNPC(tpl, pal, x, z, face, extra) {
    const lib = getLib();
    if (!lib || !lib.spawn || !ctx.scene) return null;
    const grp = new T.Group();
    let ch = null;
    try { ch = lib.spawn(tpl, { palette: pal, shadow: false, pose: 'stand', hat: pal.hat, hatColor: pal.hatColor }); } catch { ch = null; }
    if (!ch) return null;
    grp.add(ch.group);
    if (ch.update) { grp.userData.ch = ch; ch.update(0.02); }   // without its idle clip a person stands arms out
    grp.position.set(x, gy(x, z), z);
    grp.rotation.y = face || 0;
    if (pal.small) ch.group.scale.multiplyScalar(pal.small);
    if (extra) extra(grp);
    grp.name = 'biannpc';
    keep(grp);
    grp.updateMatrixWorld(true);                       // warm-up like sidejobs/story
    ch.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) { try { o.skeleton.update(); } catch (e) { /* warm only */ } } });
    return grp;
  }
  const OLD_MAN = { skin: 0xD99A5B, shirt: 0x78909C, pants: 0x455A64, shoes: 0x33261E, hair: 0xE0E0E0 };
  // lighter browns than the literal áo-nâu hex: 0x5D4037 rendered near-black
  // in shots (probe bs_ba) — spec says a clearly brown áo
  const GRANDMA = { skin: 0xD9A06B, shirt: 0x7B4B3A, pants: 0x2B2622, shoes: 0x3E2723, hair: 0xD8D8D8, hat: 'cone', hatColor: 0xE3CD9A, small: 0.9 };
  function cane(grp) {
    const c = new T.Mesh(new T.CylinderGeometry(0.018, 0.022, 1.0, 6), lam(0x6D4C41));
    c.position.set(0.34, 0.5, 0.14);
    grp.add(c);
  }
  function chicken(grp) {                              // in the grandma's arms, held in front of her
    const hen = new T.Group(), ball = new T.SphereGeometry(1, 12, 9);
    const add = (geo, col, x, y, z, sx, sy, sz) => { const m = new T.Mesh(geo, lam(col)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); hen.add(m); return m; };
    add(ball, 0xB5561F, 0, 0, 0, 0.2, 0.15, 0.14); add(ball, 0x8A3C12, -0.02, 0.01, 0.1, 0.14, 0.1, 0.06);   // body, wing
    add(ball, 0x2E3B2A, -0.21, 0.1, 0, 0.09, 0.14, 0.05);                                                    // tail
    add(ball, 0xC9772B, 0.15, 0.12, 0, 0.07, 0.13, 0.07); add(ball, 0xC9772B, 0.18, 0.24, 0, 0.065, 0.065, 0.06);   // neck, head
    add(ball, 0xD32F2F, 0.17, 0.32, 0, 0.055, 0.04, 0.015); add(ball, 0xD32F2F, 0.23, 0.18, 0, 0.018, 0.035, 0.015);   // comb, wattle
    add(new T.ConeGeometry(0.022, 0.07, 6), 0xF2A51A, 0.265, 0.235, 0, 1, 1, 1).rotation.z = -Math.PI / 2;
    for (const k of [-1, 1]) add(ball, 0x111111, 0.215, 0.255, k * 0.05, 0.012, 0.012, 0.012);
    hen.position.set(0, 0.98, 0.27); grp.add(hen);
  }

  // the people models can still be loading right after a reload: try again next tick
  let tries = 0;
  // the sandal's owner: one foot in a sandal, the other bare (both once it is back)
  const OWNER = { skin: 0xD99A5B, shirt: 0x4E8D7C, pants: 0x4A3B2C, shoes: 0xD99A5B, hair: 0x2A2420 };
  function sandalsOn(g, feet) {
    for (const x of feet) {
      const sole = new T.Mesh(new T.BoxGeometry(0.13, 0.05, 0.31), lam(0xFF7043)), strap = new T.Mesh(new T.BoxGeometry(0.15, 0.07, 0.1), lam(0xE64A19));
      sole.position.set(x, 0.025, 0.06); strap.position.set(x, 0.09, 0.1); g.add(sole, strap);
    }
  }
  const oneSandal = (g) => sandalsOn(g, [0.11]), bothSandals = (g) => sandalsOn(g, [0.11, -0.11]);
  function ownerStays() {
    const s = spots(), m = s && s.owner, p = ps();
    if (m && makeNPC(2, OWNER, m.x, m.z, Math.atan2(p.x - m.x, p.z - m.z), bothSandals)) byeT = 20;
  }
  function again() { if (tries++ < 60) sceneFor = undefined; }
  // the old man stays where he is, umbrella beside him, until the player has walked off
  function manStays() {
    const m = spots() && spots().man; if (!m) return;
    const p = ctx.player.state;
    if (makeNPC(0, OLD_MAN, m.x, m.z, Math.atan2(p.x - m.x, p.z - m.z), cane)) { propUmbrella(m.x + 0.6, m.z + 0.3, -0.06); byeT = 20; }
  }
  function rebuildScene(force) {
    const id = sv.cur ? sv.cur.id : null;
    if (!force && id === sceneFor) return;
    if (id && !spots()) return;        // city/addons not ready yet — retry next tick
    clearScene();
    sceneFor = id;
    if (!id) return;
    const s = spots();
    const d = sv.cur.data || {};
    if (id === 'tau_dien') {
      if (!d.got && s.umb) propUmbrella(s.umb.x, s.umb.z, 0.1);
      if (s.man && !makeNPC(0, OLD_MAN, s.man.x, s.man.z, s.man.h, cane)) again();
    } else if (id === 'dep') {
      if (s.sandal && !d.got) sandalG = propSandal(s.sandal.x, s.sandal.z);
      if (s.owner && !makeNPC(2, OWNER, s.owner.x, s.owner.z, s.owner.h, oneSandal)) again();
    } else if (id === 'thung') {
      (s.boxes || []).forEach((b, i) => { if (!d.got || !d.got[i]) propBox(b.x, b.z, i); });
    } else if (id === 'oto') {
      if (!d.picked && s.grandma && !makeNPC(6, GRANDMA, s.grandma.x, s.grandma.z, Math.PI * 1.5, chicken)) again();
    } else if (id === 'truc_thang') {
      if (d.seen && d.at) turtleG = propTurtle(d.at[0], d.at[1], false);
    } else if (id === 'gap') {
      if (s.man && !d.stage) { if (!makeNPC(0, OLD_MAN, s.man.x, s.man.z, s.man.h, cane)) again(); propUmbrella(s.man.x + 0.6, s.man.z + 0.3, -0.06); }
    }
  }

  // ---------------- badge + completion ----------------
  function finish(id) {
    sv.done[id] = Date.now();
    const ach = A('achieve');
    if (ach && typeof ach.bump === 'function') { try { ach.bump('bian_' + id); } catch (e) { /* badge optional */ } }
    sv.cur = null; sv.parked = null; save();
    rebuildScene(true);
    // the achieve addon shows its own "🏅 THÀNH TỰU" toast on bump — don't double up
    toast(DONE_LINE[id], 'Badge: ' + BADGE[id][1], '#8f8');
  }
  function abandon(quiet) {
    if (!sv.cur && !sv.parked) return;
    sv.cur = null; sv.parked = null; save();
    rebuildScene(true);
    if (!quiet) toast('Bỏ việc này rồi. Không sao, hôm khác Số lạ lại nhắn.', 'Errand dropped — the stranger will text again another day.', '#c39bff');
  }

  // ---------------- progress — 2 checks per second while an errand is active ----------------
  const ps = () => (ctx.player && ctx.player.state) || {};
  const afloat = () => { const v = ps().vehicle; return !!(v && !ps().onFoot && (/^(canoe|swan|cruise)$/.test(v.type) || v.onWater)) || !!(ctx.thuyen && ctx.thuyen.riding); };
  const inCar = () => { const v = ps().vehicle; return !!v && !ps().onFoot && v.type === 'car'; };
  const nearestOf = (list) => { const p = ps(); let b = null, bd = Infinity; for (const q of list || []) { const d = dist(p.x, p.z, q.x, q.z); if (d < bd) { bd = d; b = q; } } return b; };
  // the ring road round Hoan Kiem: its point at angle a
  const LK = LAYOUT.lake || { x: 0, z: 0, rx: 250, rz: 210 };
  const ringAt = (a) => ({ x: (LK.x || 0) + Math.cos(a) * (LK.rx + 22), z: (LK.z || 0) + Math.sin(a) * (LK.rz + 22) });
  const lakeA = (p) => Math.atan2((p.z - (LK.z || 0)) / (LK.rz + 22), (p.x - (LK.x || 0)) / (LK.rx + 22));
  const onRing = (p) => { const e = Math.hypot((p.x - (LK.x || 0)) / LK.rx, (p.z - (LK.z || 0)) / LK.rz); return e > 1 && e < 1.4; };
  let sandalG = null, turtleG = null;
  // ---- the last errand: the stranger wants to hear how it all went, then asks for one ride to the lake
  const bikeOn = (p) => !!(p.vehicle && !p.onFoot && !p.vehicle.onWater && ['car', 'heli', 'bicycle'].indexOf(p.vehicle.type) < 0);
  const lakeSpot = () => ringAt(Math.PI / 2 + 0.1);        // the south bank, straight across from the Turtle Tower
  const HE = 'Ông Hoè';
  function chat(after) {
    const st = A('story'); if (!st || !st.talk) { after(); return; }
    const ask = (lead, q, opts, next) => st.talk(lead.concat([{ sp: HE, vi: q }]), {
      choices: opts.map((o) => ({ vi: o[0] })), onPick: (c, i) => next({ sp: HE, vi: opts[i < 0 || !opts[i] ? 0 : i][1] }),
    });
    ask([{ sp: HE, vi: 'Cháu tới rồi à? Số lạ là tôi đây, tên Hoè. Cái ô đỏ hôm nọ cũng của tôi.' },
      { sp: HE, vi: 'Tôi về hưu, chân đau, chẳng đi đâu được. Nhờ cháu đi hộ, rồi về đây kể tôi nghe.' }],
    'Con gà của bà cụ đi ô tô có ngoan không?', [
      ['Ngoan ạ, nó ngủ suốt.', 'Thế là hơn tôi. Tôi cứ lên ô tô là say.'],
      ['Nó cứ đòi lái ông ạ.', 'Gà chưa có bằng, cháu không cho nó lái là đúng.']], (a) =>
      ask([a], 'Thế ba thùng xốp dưới sông, bên trong có gì không?', [
        ['Không có gì ạ.', 'Tôi bảo rồi mà cháu vẫn mở ra xem chứ gì!'],
        ['Có một con cá ngồi trong ạ.', 'Thôi chết, cháu vớt mất thuyền của nó rồi.']], (b) =>
        ask([b], 'Còn Cụ Rùa, cụ có nhà không?', [
          ['Cụ có nhà, vẫn khoẻ ông ạ.', 'Mấy chục năm ra hồ, tôi chưa được gặp cụ lần nào.'],
          ['Cụ hỏi thăm ông đấy ạ.', 'Cháu nịnh khéo thế! Mấy chục năm ra hồ, tôi đã gặp cụ lần nào đâu.']], (c) =>
          st.talk([c, { sp: HE, vi: 'Cháu có xe máy, chở tôi ra Hồ Gươm một lát được không? Lâu lắm rồi tôi chưa ra đấy.' },
            { sp: 'Minh', vi: 'Được chứ ạ. Ông lên xe đi, cháu chạy êm thôi.' }], { after }))));
  }
  let man = null, show = null, asking = false;
  function meet(p, s, d) {
    const story = A('story');
    if (!d.stage) {
      if (!asking && s.man && dist(p.x, p.z, s.man.x, s.man.z) < 3.5 && Math.abs(p.speed || 0) < 2) {
        asking = true;
        chat(() => { asking = false; if (sv.cur && sv.cur.id === 'gap') { sv.cur.data.stage = 1; save(); rebuildScene(true); } });
      }
      return;
    }
    if (d.stage < 3 && (!man || man.gone)) {                  // also after a reload in the middle of the ride
      const far = d.stage === 2;
      man = story && story.pax ? story.pax({ tpl: 0, palette: OLD_MAN, hat: 'helmet', hatColor: 0xeeeeee, wave: false, name: HE, x: far ? p.x + 2 : s.man.x, z: far ? p.z + 2 : s.man.z }) : null;
      d.stage = 1; save();
      if (!man) { finish('gap'); return; }
    }
    if (d.stage === 1) {
      const g = man.grp.position;
      if ((man.st === 'wait' || man.st === 'idle') && bikeOn(p) && dist(p.x, p.z, g.x, g.z) < 6 && Math.abs(p.speed || 0) < 1.5) man.board({});
      if (man.st === 'seat') { d.stage = 2; save(); toast(HE + ' lên xe rồi. Chở ông ra bờ Hồ Gươm nhé.', 'He is on. Take him to the lake.', '#8f8'); }
    } else if (d.stage === 2) {
      if (man.st !== 'seat') { d.stage = 1; save(); return; }   // got off on the way: pick him up again
      const q = lakeSpot();
      if (dist(p.x, p.z, q.x, q.z) < 14) {
        if (Math.abs(p.speed || 0) > 1) { if (!d.near) { d.near = 1; toast('Tới nơi rồi, dừng hẳn xe cho ông xuống.', 'Here we are. Stop the bike.', '#ffd166'); } }
        else { d.stage = 3; save(); man.alight({}); show = { t: 0, k: 0 }; }
      }
    } else if (d.stage === 3 && !show) show = { t: 0, k: 0 };    // reloaded during the scene
  }
  // both stand on the bank, the old turtle comes up, he finally sees it
  function showTick(h) {
    const q = lakeSpot(), c = ctx.city;
    show.t += h;
    if (show.t < 2.2) return;                                 // he gets off first
    if (show.z === undefined) {                               // the cut to the lake: he stands right at the water's edge
      let z = q.z; while (z > (LK.z || 0) + LK.rz - 12 && !(c && c.waterAt && c.waterAt(q.x, z))) z -= 0.5;
      show.z = z;
      if (man && !man.gone) man.respawn(q.x, z + 2);
    }
    const tx = q.x - 1.5, tz = show.z - 10;
    const mg = man && !man.gone ? man.grp : null, mx = mg ? mg.position.x : q.x, mz = mg ? mg.position.z : q.z;
    if (mg) mg.rotation.y = Math.atan2(tx - mx, tz - mz);
    const dx = tx - mx, dz = tz - mz, l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l;
    ctx.freeCam = { p: [mx - fx * 3.6 - fz * 1.8, gy(mx, mz) + 2.9, mz - fz * 3.6 + fx * 1.8], l: [mx + fx * 9, 0.2, mz + fz * 9] };
    if (show.k === 0 && show.t > 3.4) { show.k = 1; turtleG = propTurtle(tx, tz, true); }
    if (show.k === 1 && show.t > 7.5) {
      show.k = 2;
      const st = A('story'), end = () => { const x = mx, z = mz, a = mg ? mg.rotation.y : 0; finish('gap'); if (makeNPC(0, OLD_MAN, x, z, a, cane)) byeT = 30; turtleG = propTurtle(tx, tz, false); };
      if (st && st.talk) st.talk([
        { sp: HE, vi: 'Kìa! Cụ nổi lên thật kìa! Mấy chục năm rồi, giờ tôi mới được gặp cụ.' },
        { sp: 'Minh', vi: 'Chắc cụ cũng ra xem ai nhắn tin cho cụ suốt đấy ông ạ.' },
        { sp: HE, vi: 'Cảm ơn cháu nhé. Từ nay đừng gọi tôi là Số lạ nữa, lưu tên vào: ông Hoè.' },
        { sp: HE, vi: 'Cháu cứ về trước đi, tôi ngồi với cụ một lát. Con gái tôi ra đón sau.' }], { after: end });
      else end();
    }
  }
  // open water beside the tower, on the side the helicopter looks from
  function turtleSpot(p, t) {
    const a0 = Math.atan2(p.x - t.x, p.z - t.z), c = ctx.city;
    for (let k = 0; k < 24; k++) {
      const a = a0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.27, x = t.x + Math.sin(a) * 32, z = t.z + Math.cos(a) * 32;
      if (!c || !c.waterAt || c.waterAt(x, z)) return [Math.round(x), Math.round(z), a];
    }
    return [Math.round(t.x + Math.sin(a0) * 32), Math.round(t.z + Math.cos(a0) * 32)];
  }
  function propTurtle(x, z, rise) {                      // as big as a small car: it must be seen from the air
    const g = new T.Group(), add = (geo, col, px, py, pz, sx, sy, sz) => {
      const m = new T.Mesh(geo, lam(col)); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); g.add(m); return m;
    };
    const ball = new T.SphereGeometry(1, 20, 14);
    add(ball, 0x5d6b3a, 0, 0.1, 0, 1.9, 0.95, 2.4);          // shell
    add(ball, 0x8a8f5a, 0, 0, 0, 2.1, 0.35, 2.6);            // rim
    for (const [px, pz] of [[0, 0], [0, 1.2], [0, -1.2], [0.95, 0.6], [-0.95, 0.6], [0.95, -0.6], [-0.95, -0.6]]) {
      const q = 1 - (px * px) / 3.61 - (pz * pz) / 5.76;
      add(ball, 0x465129, px, 0.1 + 0.95 * Math.sqrt(q) - 0.02, pz, 0.42, 0.08, 0.5);
    }
    add(ball, 0x9aa06a, 0, 0.35, 2.9, 0.42, 0.4, 0.85);      // neck
    add(ball, 0x9aa06a, 0, 0.72, 3.6, 0.5, 0.42, 0.62);      // head
    for (const k of [-1, 1]) {
      add(ball, 0xffffff, k * 0.3, 0.92, 3.92, 0.13, 0.13, 0.13); add(ball, 0x111111, k * 0.33, 0.94, 4.02, 0.07, 0.07, 0.07);
      add(ball, 0x9aa06a, k * 2.1, -0.02, 1.4, 0.95, 0.16, 0.45); add(ball, 0x9aa06a, k * 1.8, -0.02, -1.7, 0.7, 0.14, 0.4);
    }
    const ring = add(new T.RingGeometry(3.6, 4.1, 32), 0xe8f4f4, 0, 0, 0, 1, 1, 1);
    ring.rotation.x = -Math.PI / 2; ring.material.transparent = true; ring.material.opacity = 0.55;
    g.userData.ring = ring; g.userData.up = rise ? 0 : 1; g.userData.t = 0;
    g.position.set(x, -0.38, z); g.rotation.y = 0.8; g.name = 'bianturtle';
    keep(g); swimTurtle(g, 0);
    return g;
  }
  function swimTurtle(g, dt) {
    const u = g.userData; u.t += dt; u.up = Math.min(1, u.up + dt / 2.5);
    g.position.y = -0.38 - (1 - u.up) * 2.2 + Math.sin(u.t * 1.3) * 0.06;
    g.rotation.y = 0.8 + Math.sin(u.t * 0.25) * 0.4;
    u.ring.position.y = -0.3 - g.position.y;
    const k = 1 + (u.t * 0.35) % 1; u.ring.scale.set(k, k, 1); u.ring.material.opacity = 0.55 * (2 - k);
  }
  const fishing = createFishing(ctx, {
    spot: () => { const s = sv.cur && sv.cur.id === 'dep' && !(sv.cur.data || {}).got ? spots() : null; return (s && s.sandal) || null; },
    sandal: () => sandalG, water: () => -0.38,
    done: () => { if (sv.cur && sv.cur.id === 'dep') { (sv.cur.data = sv.cur.data || {}).got = 1; save(); rebuildScene(true);
      toast('Câu được dép rồi! Con cá trê tiếc lắm, nó tưởng dép là nhà. Đạp vịt về bến trả chủ dép.', 'Got it! The catfish had moved in. Take the sandal back to its owner at the pier.', '#8f8'); } },
  });
  // where grandma gets out: a stretch further along the lake road, fixed once chosen
  function dropAt(d, p) {
    if (!d.drop) { const q = ringAt(lakeA(p) + ((d.acc || 0) < 0 ? -0.35 : 0.35)); d.drop = [Math.round(q.x), Math.round(q.z)]; }
    return { x: d.drop[0], z: d.drop[1] };
  }
  // what to do right now: a place and one plain sentence (map "?" and the job panel)
  function step() {
    if (!sv.cur) return null;
    const s = spots(); if (!s) return null;
    const d = sv.cur.data || {}, p = ps(), at = (q, obj, prog) => (q ? { x: q.x, z: q.z, obj, prog: prog || '' } : null);
    switch (sv.cur.id) {
      case 'tau_dien':
        if (d.stage !== 1) return at(s.umb || s.man, 'Nhặt cái ô đỏ bên ga Cát Linh.');
        if (!d.rode) return at(s.gate || s.umb, 'Lên tàu ở ga Cát Linh, chọn ga Thái Hà.', 'Vé 8.000₫');
        return at(s.man, 'Trả ô cho ông cụ đứng ngoài cửa ga Thái Hà.');
      case 'dep': {
        if (d.got) return at(s.owner, afloat() ? 'Đạp vịt về bến, bấm E trả thuyền.' : 'Trả dép cho chủ nó đứng ở bến thuyền vịt.');
        const v = p.vehicle, docks = boatDocks().filter((k) => k.kind === 'swan').map((k) => k.land);
        if (!(v && !p.onFoot && v.type === 'swan') && docks.length) return at(nearestOf(docks), 'Ra bến Hồ Tây thuê thuyền vịt.', 'Giá thuê 20.000₫');
        return at(s.sandal, fishing.tip());
      }
      case 'thung': {
        const got = d.got || [], left = (s.boxes || []).filter((b, i) => !got[i]), n = (s.boxes || []).length;
        const docks = boatDocks().filter((k) => k.kind === 'canoe').map((k) => k.land);
        if (!afloat() && docks.length) return at(nearestOf(docks), 'Ra bến ca nô sông Hồng thuê ca nô.', 'Giá thuê 100.000₫');
        return at(nearestOf(left), 'Lái ca nô sát vào thùng xốp để vớt.', 'Đã vớt ' + (n - left.length) + '/' + n);
      }
      case 'oto': {
        if (d.stage !== 1 && d.stage !== 2) {
          const o = A('oto');
          if (!inCar()) return at(nearestOf(o && o.spots) || s.grandma, 'Thuê ô tô điện VF để đón bà cụ.', 'Giá thuê 150.000₫');
          return at(s.grandma, 'Lái ô tô tới đón bà cụ gần ga Cát Linh.');
        }
        if (!inCar()) return at(d.car ? { x: d.car[0], z: d.car[1] } : s.grandma, 'Quay lại ô tô đi, bà cụ với con gà đang ngồi đợi.');
        if (d.stage === 2) return at(dropAt(d, p), 'Tới chỗ cờ rồi dừng hẳn xe cho bà cụ xuống.');
        const acc = d.acc || 0;
        if (!onRing(p) && Math.abs(acc) < 0.05) return at(s.carDest, 'Chở bà cụ ra Hồ Gươm.');
        return at(ringAt(lakeA(p) + (acc < 0 ? -0.7 : 0.7)), 'Đi một vòng quanh Hồ Gươm, chạy êm thôi.', 'Được ' + Math.min(99, Math.round(Math.abs(acc) / LOOP * 100)) + '% vòng hồ');
      }
      case 'truc_thang': {
        const h = A('truc_thang'), v = p.vehicle, up = v && !p.onFoot && v.type === 'heli';
        if (!up) return at(nearestOf(heliPads(h)) || s.turtle, 'Ra bãi trực thăng thuê một chuyến.', 'Giá thuê 200.000₫');
        if (d.seen) return at(nearestOf(heliPads(h)) || s.turtle, 'Thấy Cụ Rùa rồi. Bay về bãi đáp báo cho Số lạ.', 'Bấm O để máy bay tự về');
        return at(s.turtle, 'Bay tới trên Tháp Rùa giữa Hồ Gươm, ở đó 5 giây tìm Cụ Rùa.', d.t ? 'Đã ngó ' + Math.floor(d.t) + '/5 giây' : '');
      }
      case 'gap': {
        if (!d.stage) return at(s.man, 'Ra ga Thái Hà gặp Số lạ.');
        if (d.stage === 2) return at(lakeSpot(), 'Chở ông ra bờ Hồ Gươm, chỗ nhìn thẳng ra Tháp Rùa.', 'Tới nơi thì dừng hẳn xe');
        if (d.stage === 3) return at(lakeSpot(), 'Đứng ngắm hồ với ông một lát.');
        const g = man && !man.gone ? man.grp.position : s.man;
        return at({ x: g.x, z: g.z }, bikeOn(p) ? 'Đỗ xe máy cạnh ông cho ông lên.' : 'Lấy xe máy rồi quay lại đón ông.');
      }
    }
    return null;
  }
  const LOOP = Math.PI * 2 * 0.95;
  const target = step;
  // the job panel and "Chỉ đường" of the story, while no mission needs them
  let mine = null, panT = 0;
  function panel() {
    const st = A('story'); if (!st || !st.errand) return;
    const t = sv.cur && !sv.parked && !storyBusyNow() && !gigBusyNow() ? step() : null;
    if (!t) { if (mine) { if (st.errandNow === mine) st.errand(null); mine = null; } return; }
    if (st.errandNow && st.errandNow !== mine) return;            // somebody else's job is on the panel
    const title = 'Số lạ nhờ: ' + TITLES[sv.cur.id][0];
    if (mine && st.errandNow === mine) Object.assign(mine, { x: t.x, z: t.z, title, obj: t.obj, prog: t.prog, label: TITLES[sv.cur.id][0] });
    else mine = st.errand({ x: t.x, z: t.z, title, obj: t.obj, prog: t.prog, label: TITLES[sv.cur.id][0], bian: true });
  }

  function progress() {
    const p = ctx.player && ctx.player.state; if (!p) return;
    rebuildScene();
    // story mission or Grap order taken mid-errand -> stash, restore when clear
    if (sv.cur && !sv.parked && (storyBusyNow() || gigBusyNow())) {
      sv.parked = sv.cur; sv.cur = null; save(); rebuildScene(true);
      toast(gigBusyNow() && !storyBusyNow() ? 'Bạn vừa nhận đơn Grap: việc của Số lạ tạm để đó, giao xong làm tiếp.' : 'Bạn đang làm nhiệm vụ: việc của Số lạ tạm để đó, xong nhiệm vụ sẽ làm tiếp.', 'Errand stashed — it comes back after this mission.', '#c39bff');
      return;
    }
    if (sv.parked && !sv.cur && !storyBusyNow() && !gigBusyNow() && !p.dead) {
      sv.cur = sv.parked; sv.parked = null; save(); rebuildScene(true);
      toast('Số lạ: “Việc mình nhờ làm đến đâu rồi?”', 'The stranger asks about the stashed errand.', '#c39bff');
    }
    const cur = sv.cur; if (!cur) return;
    const d0 = cur.data;
    if (p.dead) { const b = d0 && sv.cur.id === 'oto' && d0.picked; abandon(true);
      toast(b ? 'Bạn vào viện nên bà cụ gọi xe khác về rồi. Hôm khác Số lạ nhắn lại.' : 'Bạn vào viện nên việc của Số lạ dừng ở đây. Hôm khác Số lạ nhắn lại.', 'You were taken to hospital, so the errand is off. The stranger will text again.', '#c39bff'); return; }
    const s = spots(); if (!s) return;
    cur.data = cur.data || {};
    const d = cur.data;
    if (cur.id === 'tau_dien') {
      if (d.stage === 0 && s.umb && dist(p.x, p.z, s.umb.x, s.umb.z) < 3.5) {
        d.stage = 1; d.got = 1; save(); rebuildScene(true);
        toast('Nhặt được cái ô đỏ rồi. Đi tàu điện tới ga Thái Hà trả ông cụ.', 'Red umbrella in hand — take the metro to Thai Ha.', '#8f8');
      }
      const m = A('metro');
      // any train that ends at Thai Ha counts, once the umbrella is in hand
      if (m && m.ride) d.toIdx = d.stage === 1 ? m.ride.to : -1;
      else if (d.toIdx === s.iThai && !d.rode) { d.rode = true; save(); }
      if (d.stage === 1 && s.man) {
        const dm = dist(p.x, p.z, s.man.x, s.man.z);
        if (dm < 3.0 && d.rode) { finish('tau_dien'); manStays(); return; }
        if (dm < 3.0 && !d.hinted) {
          d.hinted = 1; save();
          toast('Ông cụ: "Ô này phải đi tàu điện tới mới đúng ô của tôi." Ra ga Cát Linh đi tàu đã.', 'The old man waits — ride the metro from Cat Linh first.', '#ffb74d');
        }
      }
    } else if (cur.id === 'dep') {
      if (d.got && !s.owner) finish('dep');
      else if (d.got && p.onFoot && dist(p.x, p.z, s.owner.x, s.owner.z) < 3) { finish('dep'); ownerStays(); }
    } else if (cur.id === 'thung') {
      d.got = d.got || [0, 0, 0];
      let changed = false;
      (s.boxes || []).forEach((b, i) => {
        if (d.got[i] || !afloat()) return;
        if (dist(p.x, p.z, b.x, b.z) < 5.5) { d.got[i] = 1; changed = true; }
      });
      const n = (s.boxes || []).length, k = (s.boxes || []).filter((b, i) => d.got[i]).length;
      if (n && k >= n) finish('thung');
      else if (changed) { save(); rebuildScene(true); toast('Vớt được ' + k + '/' + n + ' thùng xốp rồi.', k + '/' + n + ' foam boxes scooped.', '#8f8'); }
    } else if (cur.id === 'oto') {
      const vt = p.vehicle && p.vehicle.type;
      if (d.stage === 0 && vt === 'car' && s.grandma && dist(p.x, p.z, s.grandma.x, s.grandma.z) < 6 && Math.abs(p.speed || 0) < 2) {
        d.stage = 1; d.picked = 1; save(); rebuildScene(true);
        toast('Bà cụ lên xe rồi, tay còn bế con gà. Chở bà một vòng Hồ Gươm nhé.', 'Grandma is in, chicken and all — drive smoothly.', '#8f8');
      }
      if (d.stage === 1 && vt === 'car') {
        d.car = [Math.round(p.x), Math.round(p.z)];
        const sp = p.speed || 0;
        if (!d.rude && d.prevSp !== undefined && d.prevSp - sp > 9 && sp < 7) {
          d.rude = 1; save();
          toast('Bà cụ: "Từ từ thôi cháu, gà nó đẻ ra xe bây giờ!"', 'Grandma: slow down, mind the chicken!', '#ffb74d');
        }
        d.prevSp = sp;
        // one whole lap: add up the angle driven along the lake road, either way round
        if (onRing(p)) {
          const a = lakeA(p);
          if (lapA != null) { let k = a - lapA; if (k > Math.PI) k -= Math.PI * 2; else if (k < -Math.PI) k += Math.PI * 2; if (Math.abs(k) < 0.4) d.acc = (d.acc || 0) + k; }
          lapA = a;
          if (Math.abs(d.acc || 0) >= LOOP) {
            d.stage = 2; save();                      // the ride ends with the car standing still, not under way
            toast('Đủ một vòng Hồ Gươm rồi! Bà cụ: “Cho bà xuống chỗ cờ kia nhé.”', 'A whole lap! Grandma: "Drop me at that flag."', '#8f8');
            return;
          }
        } else lapA = null;
      }
      if (d.stage === 2 && vt === 'car') {
        d.car = [Math.round(p.x), Math.round(p.z)];
        const q = dropAt(d, p);
        if (dist(p.x, p.z, q.x, q.z) < 14) {
          if (Math.abs(p.speed || 0) > 1) { if (!d.near) { d.near = 1; toast('Tới nơi rồi, dừng hẳn xe cho bà cụ xuống.', 'Here we are. Stop the car so she can get out.', '#ffd166'); } }
          else {
            const h = p.heading || 0; finish('oto');
            if (makeNPC(6, GRANDMA, p.x + Math.cos(h) * 2.4, p.z - Math.sin(h) * 2.4, h - Math.PI / 2, chicken)) byeT = 25;   // she steps out beside the car and waves it off
          }
        }
      }
    } else if (cur.id === 'truc_thang') {
      const py = p.y || (p.vehicle && p.vehicle.state && p.vehicle.state.y) || 0;
      if (dist(p.x, p.z, s.turtle.x, s.turtle.z) < 60 && py > 12) {
        d.t = (d.t || 0) + 0.5;               // progress() ticks at 2 Hz
        if (d.t >= 5 && !d.seen) {
          d.seen = 1; d.at = turtleSpot(p, s.turtle); save();
          turtleG = propTurtle(d.at[0], d.at[1], true);
          const fl = A('truc_thang'); if (fl && fl.look) fl.look(d.at[0], 0, d.at[1], 6);      // show it: it may be behind the machine
          toast('Cụ Rùa nổi lên cạnh tháp kìa! Cụ vẫn khoẻ. Bay về bãi đáp báo cho Số lạ.', 'The old turtle is up beside the tower! Fly back to the pad and report.', '#8f8');
        }
      }
      if (d.seen && (p.onFoot || !p.vehicle || p.vehicle.type !== 'heli')) finish('truc_thang');   // back on the ground: report
    } else if (cur.id === 'gap') {
      meet(p, s, d);
    }
  }

  function gateTick() {
    if (sv.offer || sv.cur || sv.parked) return;
    const id = gateOk();
    if (id) makeOffer(id);
  }
  let lapA = null, byeT = 0;
  let gateT = 0, progT = 0, saveT = 0, bobT = 0;
  function update(h) {
    if (!ctx.state || !ctx.state.started || ctx.state.paused) return;
    gateT += h; progT += h;
    if (progT >= 0.5) { progT = 0; progress(); panel(); }
    if (byeT > 0) {
      byeT -= h;
      if (byeT <= 0 && !sv.cur) {                      // nobody vanishes in front of the player
        const p = ctx.player.state;
        if (sceneObjs.some((o) => o.name === 'biannpc' && dist(p.x, p.z, o.position.x, o.position.z) < 45)) byeT = 2; else rebuildScene(true);
      }
    }
    if (gateT >= 2) { gateT = 0; gateTick(); }
    if (show) showTick(h);
    if (turtleG && turtleG.parent) swimTurtle(turtleG, h);
    fishing.update(h);                                 // the sandal errand's rod
  }
  function frame(dt) {
    if (!ctx.state || !ctx.state.started || ctx.state.paused) return;
    sv.playT += dt;                                  // real play seconds for the 3-day gap
    bobT += dt;
    fishing.frame();
    for (const o of sceneObjs) if (o.userData.ch) o.userData.ch.update(dt);
    for (const pr of props) {                        // bob with the water — active errands only
      pr.g.position.y = pr.y0 + Math.sin(bobT * 1.8 + pr.ph) * 0.07;
      pr.g.rotation.z = Math.sin(bobT * 1.3 + pr.ph) * 0.09;
    }
    saveT += dt;
    if (saveT > 30) { saveT = 0; save(); }
  }

  // ---------------- phone app "Số lạ" ----------------
  function appScreen() {
    return {
      html(api) {
        const h = api.head('Số lạ', 'Unknown number');
        if (sv.offer) {
          const id = sv.offer;
          // short of money for the ticket/rental? say the price BEFORE the ask
          const money = (ctx.player && ctx.player.state && ctx.player.state.money) || 0;
          const fee = FEE[id] || 0;
          const price = fee > 0 && money < fee
            ? `<div class="ph-hint" style="margin-bottom:6px">${PRICE[id]} ${api.fmtVND(fee)}. Cháu đang thiếu ${api.fmtVND(fee - money)}.</div>`
            : '';
          return h + price +
            `<div class="ph-card" style="text-align:left"><div style="font-size:10px;opacity:.65;letter-spacing:1px;margin-bottom:5px">SỐ LẠ · BÂY GIỜ</div>` +
            `<div style="font-size:12.5px;line-height:1.5">${api.esc(MSG[id])}</div></div>` +
            `<div style="display:flex;gap:8px;margin-top:9px">` +
            `<button class="ph-btn" data-act="x:go" style="flex:1"><span class="em">👍</span>Đi</button>` +
            `<button class="ph-btn" data-act="x:later" style="flex:1"><span class="em">🕐</span>Để sau</button></div>` +
            `<div class="ph-hint">Một việc mỗi lần · vé/thuê trả đúng giá thường · chỉ thưởng huy hiệu</div>` + api.msgHtml();
        }
        if (sv.cur) {
          const t = TITLES[sv.cur.id] || ['', ''];
          return h +
            `<div class="ph-card" style="text-align:left"><div style="font-weight:800">${api.esc(t[0])}</div>` +
            `<div style="font-size:11px;opacity:.8;margin-top:5px;line-height:1.45">${api.esc(MSG[sv.cur.id])}</div></div>` +
            (sv.parked ? '<div class="ph-hint">Việc đang tạm cất — xong nhiệm vụ chính sẽ tự quay lại.</div>' : '') +
            `<button class="ph-btn" data-act="x:drop" style="margin-top:9px"><span class="em">🗑</span>Bỏ việc này</button>` + api.msgHtml();
        }
        const n = ORDER.filter((k) => sv.done[k]).length;
        return h + `<div class="ph-card" style="text-align:center;opacity:.75">Không có tin nhắn mới.` +
          `<br><span style="font-size:10.5px">Đã giúp số lạ ${n}/6 việc</span></div>`;
      },
      act(a, api) {
        if (a === 'go' && sv.offer) {
          const id = sv.offer;
          sv.cur = { id, data: { stage: 0 } }; sv.offer = null; sv.need = 3600 + Math.random() * 300; save();
          rebuildScene(true);
          api.close();
          toast('Nhận rồi! Bảng nhiệm vụ ghi việc cần làm, dấu "?" tím trên bản đồ là chỗ cần tới.', 'Accepted — press M, look for the purple "?" mark.', '#c39bff');
          return;
        }
        if (a === 'later' && sv.offer) {
          sv.offer = null; sv.lastAt = sv.playT; sv.need = 3600 + Math.random() * 300; save();
          api.msg('Để sau. Số lạ nhắn lại sau vậy.');
          return;
        }
        if (a === 'drop') {
          abandon();                              // toasts the "bỏ việc" line
        }
      },
    };
  }

  // purple "?" map mark — only after pressing "Đi" (canvas 2D, no extra GL draws)
  function mapLayer(g, W2M, S, big) {
    if (!sv.cur || sv.parked) return;
    const t = target(); if (!t) return;
    const xy = W2M(t.x, t.z);
    if (!xy) return;
    const k = S / 360;
    const r = (big ? 9 : 7.5) * k;
    // pin style: the '?' bubble sits ABOVE the spot. Buffered POI icons (metro
    // stations, cameras — mapicons flush runs after every layer) would swallow
    // a bubble centred on the spot itself.
    const by = xy[1] - r * 1.7;
    g.save();
    g.strokeStyle = '#8e44ad'; g.lineWidth = Math.max(1.5, 2.2 * k);
    g.beginPath(); g.moveTo(xy[0], xy[1]); g.lineTo(xy[0], by + r * 0.6); g.stroke();
    g.beginPath(); g.arc(xy[0], xy[1], Math.max(2, r * 0.38), 0, Math.PI * 2);
    g.fillStyle = '#8e44ad'; g.fill();
    g.beginPath(); g.arc(xy[0], by, r, 0, Math.PI * 2);
    g.fillStyle = '#8e44ad'; g.fill();
    g.lineWidth = Math.max(1, 1.6 * k); g.strokeStyle = 'rgba(255,255,255,.92)'; g.stroke();
    g.fillStyle = '#fff';
    g.font = `800 ${Math.round(r * 1.35)}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // big map discards fillText below 1.9x zoom unless g.imp
    g.imp = true; g.fillText('?', xy[0], by + r * 0.06); g.imp = false;
    g.restore();
  }

  // small test/debug handle — GH === ctx (same idea as the dogthief addon's ctx.dogthief)
  ctx.bian = {
    get sv() { return sv; },
    get target() { return target(); },
    get step() { return step(); },
    spots: () => spots(),
    fees: FEE,
    force(id) { if (ORDER.includes(id)) { sv.cur = null; sv.parked = null; makeOffer(id); } },
    accept() {                                    // mirrors the phone "Đi" button, for tests
      if (!sv.offer) return false;
      sv.cur = { id: sv.offer, data: { stage: 0 } }; sv.offer = null;
      sv.need = 3600 + Math.random() * 300; save(); rebuildScene(true); return true;
    },
    drop() { abandon(); },
    mature() { sv.seen = 1; sv.lastAt = sv.playT - 999999; sv.need = 0; },  // test only: the 3-day gap is up
  };

  return {
    id: 'bi_an',
    key(e) { return fishing.owns(e); },            // only while the rod is in use
    start() {
      const ph = A('phone');
      if (ph && typeof ph.registerApp === 'function') {
        try {
          ph.registerApp({
            id: 'sola', icon: '❓', vi: 'Số lạ', en: 'Unknown number',
            bg: 'linear-gradient(135deg,#8e24aa,#4a148c)', open: () => appScreen(),
          });
        } catch { /* optional */ }
      }
      const ach = A('achieve');
      if (ach && typeof ach.register === 'function') {
        for (const id of ORDER) {
          const b = BADGE[id];
          try {
            ach.register({
              id: 'bian_' + id, icon: b[0], vi: b[1], en: b[2],
              hvi: 'Việc bí ẩn: ' + TITLES[id][0], hen: 'Mystery errand: ' + TITLES[id][1],
              c: 'bian_' + id, goal: 1,
            });
          } catch { /* badge optional */ }
        }
      }
      if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
        try { ctx.hud.addMapLayer(mapLayer); } catch { /* optional */ }
      }
      rebuildScene(true);                          // restore an active errand after a page reload
    },
    update, frame, fishing,
    helpTitle: ['Việc bí ẩn', 'Mystery errands'],
    help: [
      { key: 'I', vi: 'Điện thoại → app “Số lạ”: đọc tin nhắn, chọn Đi hoặc Để sau', en: 'Phone → "Unknown number" app: read the text, pick Go or Later' },
      { key: '', vi: 'Nhận rồi thì dấu “?” tím trên bản đồ chỉ chỗ cần tới — bỏ bất cứ lúc nào trong app', en: 'Once accepted, a purple "?" on the map marks the spot — quit anytime in the app' },
    ],
  };
}
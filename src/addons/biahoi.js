// biahoi.js — "Bia hơi về nhà": sit at a bia hơi stall near the Old Quarter,
// dzô glasses on the beat (each glass raises the drunk level), then get home.
//   • drunk level → steering wobble, swaying/blurry vision, delayed braking
//   • at night, police breathalyzer checkpoints (chốt thổi nồng độ cồn) appear
//     on the wide roads: caught ON a vehicle = fine + comic bike impound;
//     on foot (or as a Grap pillion — the game keeps you onFoot) = waved through
//   • reaching home = reward + Phây post; getting breathalysed posts with the
//     'breathtest' tag (unlocks the existing 'breath' achievement)
// Keys: , (Comma) = sit / dzô (on the beat), . (Period) = stand up & head home.
// Save: localStorage 'hanoi36_biahoi'. Debug: ctx.biahoi.
import { getLib } from '../world/35_chars.js';
import { drawIcon } from './mapicons.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SAVE_KEY = 'hanoi36_biahoi';
const CUP_PRICE = 10000;        // ₫ per glass
// VIEC code48 #6b: safe arrival pays no cash — the toast keeps the praise only
const HOME_REWARD = 0;          // ₫ safe-arrival gift (kept as a knob, now 0)
const FINE = 100000;           // ₫ nồng độ cồn fine (owner rule: no police fine above 100.000đ)
const DRUNK_MAX = 6;            // glasses that fit in one head
const DECAY_PER_S = 1 / 120;    // sober up: 1 glass per 2 min of sim
const BEAT = 1.0;               // s per dzô beat while sitting
const GOOD = 0.24;              // beat-phase window that counts
const NIGHT_ON = 0.55;          // ctx.night threshold for checkpoints
const CATCH_R = 7;              // m — checkpoint detection radius
const HOME_R = 14;              // m — arrival radius
const STALL_R = 4.5;            // m — stall interaction radius
const CP_COOL = 90;             // s per-checkpoint cooldown after a catch
const CATCH_CD = 45;            // s global cooldown between catches

export function create(ctx) {
  const { THREE } = ctx;
  const P = () => ctx.player;
  const lowfx = () => !!ctx.lowfx;
  const night = () => ctx.night || 0;

  // ---------------------------------------------------------------- state
  const S = {
    phase: 'idle',              // idle | sitting | gotohome
    drunk: 0,                   // 0..DRUNK_MAX (float, decays)
    cups: 0,                    // glasses this sitting
    clock: 0, rhythmClock: 0, beatN: -1, wobPhase: 0,
    hintT: 0, homeHintT: 0, catchCd: 0, flashT: 0,
    sitX: 0, sitZ: 0, sitH: 0,
    stall: null,                // {x,z,group,lady}
    cps: [],                    // checkpoints
    home: null,                 // {x,z}
  };
  const stats = { drinks: 0, caught: 0, homes: 0, waved: 0, postDay: -1 };
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && typeof d === 'object') for (const k in stats) if (Number.isFinite(d[k])) stats[k] = d[k];
  } catch { /* fresh */ }
  let saveDue = false, saveT = 0;
  function save() { saveDue = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(stats)); } catch { /* private */ } }

  // ---------------------------------------------------------------- audio
  let ac = null, bus = null;
  function audioInit() {
    const A = ctx.audio;
    if (!A || !A.context || !A.master) return false;
    ac = A.context;
    bus = ac.createGain(); bus.gain.value = 0.5; bus.connect(A.master);
    return true;
  }
  const now = () => (ac ? ac.currentTime : 0);
  function blip(f0, f1, dur, type, vol, when) {
    if (!ac) return;
    const t = when != null ? when : now();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol != null ? vol : 0.2, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function sndClink() { blip(1500, 1500, 0.05, 'sine', 0.18); blip(1900, 1900, 0.07, 'sine', 0.14, now() + 0.05); }
  function sndPour() { blip(220, 130, 0.25, 'sine', 0.14); }
  function sndSpill() { blip(400, 120, 0.25, 'sawtooth', 0.16); }
  function sndSiren() { const t = now(); blip(720, 700, 0.18, 'square', 0.1, t); blip(520, 500, 0.18, 'square', 0.1, t + 0.2); blip(720, 700, 0.18, 'square', 0.1, t + 0.4); blip(520, 500, 0.18, 'square', 0.1, t + 0.6); }
  function sndHome() { const t = now(); blip(523, 523, 0.12, 'triangle', 0.18, t); blip(659, 659, 0.12, 'triangle', 0.18, t + 0.12); blip(784, 784, 0.2, 'triangle', 0.2, t + 0.24); }
  function sndTick() { blip(900, 900, 0.04, 'square', 0.05); }

  // ---------------------------------------------------------------- NPCs
  const charLib = getLib ? getLib() : null;
  function makeFigure() {           // box-person fallback if the char lib is down
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.7, 0.25), new THREE.MeshLambertMaterial({ color: 0x4a6fa5 }));
    body.position.y = 0.95;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshLambertMaterial({ color: 0xd9a066 }));
    head.position.y = 1.45;
    g.add(body, head);
    return g;
  }
  function spawnPerson(pose, palette) {
    if (charLib && charLib.spawn) {
      try {
        const c = charLib.spawn(Math.floor(Math.random() * charLib.count), {
          pose, hat: null, palette: charLib.randomColors(Math.random, palette || {}),
        });
        return { group: c.group, char: c };
      } catch { /* fall through */ }
    }
    return { group: makeFigure(), char: null };
  }

  // ---------------------------------------------------------------- shared geo/mats
  const root = new THREE.Group();
  root.name = 'bia-hoi';
  ctx.scene.add(root);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const cone = new THREE.ConeGeometry(0.5, 1, 8);
  const sph = new THREE.SphereGeometry(0.5, 8, 6);
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  function part(parent, geo, mat, sx, sy, sz, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  // ---------------------------------------------------------------- helpers
  function post(vi, en, tag) {
    if (ctx.feed && typeof ctx.feed.post === 'function') {
      try { ctx.feed.post(vi, en, tag); } catch { /* feed off */ }
    }
  }
  function toast(vi, en, col) {
    if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col || '#ffd54a');
  }
  const groundOK = (x, z) => {
    const c = ctx.city;
    if (!c) return false;
    if (c.waterAt && c.waterAt(x, z, 0)) return false;
    if (c.groundY && Math.abs(c.groundY(x, z) || 0) > 0.6) return false;   // no bridge decks
    return true;
  };

  // ---------------------------------------------------------------- the stall
  // parked next to the plastic stool closest to the Old Quarter centre
  function findStallSpot() {
    const c = ctx.city;
    const spots = (c && c.pois && c.pois.stoolSpots) || [];
    const oq = (c && c.pois && c.pois.oqCenter) || { x: 599, z: -339 };
    let best = null, bd = Infinity;
    for (const s of spots) {
      const d = (s.x - oq.x) * (s.x - oq.x) + (s.z - oq.z) * (s.z - oq.z);
      if (d < bd && groundOK(s.x, s.z)) { bd = d; best = s; }
    }
    return best ? { x: best.x + 2.2, z: best.z } : { x: oq.x, z: oq.z + 6 };
  }

  function buildStall() {
    const spot = findStallSpot();
    const g = new THREE.Group();
    g.position.set(spot.x, 0, spot.z);
    root.add(g);
    const bulbM = lam(0x664422, 0xffd27f, 2.2);
    // VIEC code152: one merged vertex-coloured mesh instead of ~12 Lambert parts
    const gs = [];
    const put = (geo, c, sx, sy, sz, x, y, z) => {
      geo = geo.clone();
      geo.scale(sx, sy, sz); geo.translate(x, y, z);
      geo.deleteAttribute('uv');
      const n = geo.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c);
      for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
      geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
      gs.push(geo);
    };
    // canopy + poles
    put(box, 0xc0392b, 3.4, 0.1, 2.4, 0, 2.5, 0);
    for (const px of [-1.5, 1.5]) for (const pz of [-1.0, 1.0]) put(cyl, 0x8a5a2b, 0.09, 2.5, 0.09, px, 1.25, pz);
    // table + legs + bench stools
    put(box, 0x8a5a2b, 2.2, 0.08, 0.9, 0, 0.75, 0);
    put(box, 0x8a5a2b, 0.12, 0.75, 0.12, -0.9, 0.37, 0);
    put(box, 0x8a5a2b, 0.12, 0.75, 0.12, 0.9, 0.37, 0);
    const nSt = lowfx() ? 3 : 5;
    for (let i = 0; i < nSt; i++) {
      const a = (i / nSt) * Math.PI * 2;
      put(cyl, 0xd84343, 0.34, 0.42, 0.34, Math.cos(a) * 1.5, 0.21, Math.sin(a) * 1.2 + 0.2);
    }
    // bia hơi tank + tap + sign pole + sign; bulb stays separate (emissive)
    put(cyl, 0xb8c9d9, 0.9, 1.3, 0.9, 1.55, 0.65, -0.2);
    put(cyl, 0xb8c9d9, 0.06, 0.22, 0.06, 1.55, 0.5, 0.32);
    part(g, sph, bulbM, 0.16, 0.16, 0.16, 0, 2.25, 0.4);
    put(cyl, 0x8a5a2b, 0.07, 2.9, 0.07, -1.9, 1.45, 1.1);
    put(box, 0xf2c230, 0.9, 0.55, 0.06, -1.9, 2.6, 1.1);
    g.add(new THREE.Mesh(mergeGeometries(gs, false),
      new THREE.MeshLambertMaterial({ vertexColors: true })));
    // bà chủ quán
    const lady = spawnPerson('stand', { shirt: 0x7a4988, pants: 0x333344 });
    lady.group.position.set(spot.x + 0.2, 0, spot.z - 1.0);
    root.add(lady.group);
    S.stall = { x: spot.x, z: spot.z, group: g, lady };
    return S.stall;
  }

  // ---------------------------------------------------------------- checkpoints
  // three fixed spots on the widest, longest roads (deterministic pick)
  function buildCheckpoints() {
    const R = ctx.city && ctx.city.roads;
    if (!R || !R.edges || !R.nodes) return;
    const cand = [];
    const scan = (minW, minL) => {
      for (let i = 0; i < R.edges.length; i++) {
        const e = R.edges[i], a = R.nodes[e.a], b = R.nodes[e.b];
        if (!a || !b || (e.w || 0) < minW) continue;
        const L = Math.hypot(b.x - a.x, b.z - a.z);
        if (L < minL) continue;
        const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
        if (!groundOK(mx, mz)) continue;
        if (S.home && Math.hypot(mx - S.home.x, mz - S.home.z) < 140) continue;  // keep home approach clear
        cand.push({ mx, mz, L, ux: (b.x - a.x) / L, uz: (b.z - a.z) / L, w: e.w });
      }
    };
    scan(5.5, 45);
    if (!cand.length) scan(4.5, 40);              // widest roads are ~7 m; never leave a night without checks
    const picked = [];
    for (const spread of [260, 150]) {            // greedy, relaxing the min distance if needed
      for (const c of cand) {
        let ok = true;
        for (const p of picked) if (Math.hypot(p.mx - c.mx, p.mz - c.mz) < spread) { ok = false; break; }
        if (ok) picked.push(c);
        if (picked.length >= 3) break;
      }
      if (picked.length >= 3) break;
    }
    if (!picked.length && cand.length) picked.push(cand[(cand.length / 2) | 0]);
    const barrierM = lam(0xe8e2d2), redM = lam(0xd0342c), coneM = lam(0xff7a1a);
    const poleM = lam(0x556066), blueM = lam(0x1133aa, 0x2266ff, 2.5), redL = lam(0x881111, 0xff3322, 2.5);
    const signM = lam(0xf2c230);
    for (const c of picked) {
      const g = new THREE.Group();
      const heading = Math.atan2(c.ux, c.uz);
      g.position.set(c.mx, 0, c.mz);
      g.rotation.y = heading;
      root.add(g);
      // barrier across the road + warning sign
      part(g, box, barrierM, c.w * 0.85, 0.16, 0.14, 0, 0.85, 0);
      part(g, box, redM, c.w * 0.85, 0.05, 0.16, 0, 0.95, 0);
      part(g, cyl, poleM, 0.09, 1.5, 0.09, c.w * 0.42, 0.75, 0.4);
      part(g, box, signM, 0.7, 0.5, 0.05, c.w * 0.42, 1.55, 0.4);
      if (!lowfx()) {
        part(g, cone, coneM, 0.5, 0.7, 0.5, -c.w * 0.3, 0.35, 1.2);
        part(g, cone, coneM, 0.5, 0.7, 0.5, c.w * 0.3, 0.35, -1.2);
      }
      // flashing blue/red light
      part(g, cyl, poleM, 0.08, 2.2, 0.08, -c.w * 0.42, 1.1, -0.4);
      const lA = part(g, sph, blueM, 0.22, 0.22, 0.22, -c.w * 0.42, 2.3, -0.4);
      const lB = part(g, sph, redL, 0.22, 0.22, 0.22, -c.w * 0.42 + 0.3, 2.3, -0.4);
      // officer at the kerb
      const px = -c.uz * (c.w / 2 + 1.6), pz = c.ux * (c.w / 2 + 1.6);
      const cp = { x: c.mx, z: c.mz, heading, w: c.w, ux: c.ux, uz: c.uz, group: g, lA, lB, cool: 0, officer: null, waved: false };
      const o = spawnPerson('stand', { shirt: 0x31518f, pants: 0x22304a });
      o.group.position.set(c.mx + px, 0, c.mz + pz);
      root.add(o.group);
      cp.officer = o;
      S.cps.push(cp);
    }
  }

  // ---------------------------------------------------------------- sit & dzô
  function nearStall() {
    if (!S.stall) return false;
    const st = P() && P().state;
    if (!st) return false;
    const dx = st.x - S.stall.x, dz = st.z - S.stall.z;
    return dx * dx + dz * dz < STALL_R * STALL_R;
  }
  function sitDown() {
    const p = P(), st = p && p.state;
    if (!st || !nearStall()) return false;
    if (st.vehicle && typeof p.detachVehicle === 'function') p.detachVehicle();
    const stl = S.stall;
    p.teleport(stl.x, stl.z + 0.6, Math.PI);      // face the table
    S.phase = 'sitting';
    S.cups = 0;
    S.rhythmClock = 0; S.beatN = -1;
    S.sitX = stl.x; S.sitZ = stl.z + 0.6; S.sitH = Math.PI;
    sndPour();
    toast('🍺 Ngồi xuống đi bà con! Bấm phím phẩy [,] đúng nhịp để dzô', 'Sit! Press , on the beat to dzô');
    // code66: feed post "gọi liền 5 cốc" chỉ một lần mỗi ngày in-game —
    // trước đây cứ ngồi xuống là đăng lại một bài y hệt
    const dayN = (ctx.state && ctx.state.dayN) || 0;
    if (stats.postDay !== dayN) {
      stats.postDay = dayN; saveDue = true;
      post('🍺 Vào quán bia hơi phố cổ, gọi liền 5 cốc không cần nhìn thực đơn — chủ quán tưởng tôi tới đòi nợ 💸', 'At the Old Quarter bia hoi stall, ordering 5 glasses without looking at the menu', 'biahoi');
    }
    return true;
  }
  function judgeDzo() {
    if (S.phase !== 'sitting') return;
    const ph = (S.rhythmClock % BEAT) / BEAT;
    if (Math.abs(ph - 0.5) <= GOOD) {
      const ps = P().state;
      const money = (ps && ps.money) || 0;
      if (money < CUP_PRICE) {
        toast('Hết tiền rồi — cốc này trả bằng... ánh mắt 😅', 'Out of money — pay with eye contact this time', '#ff8a65');
        sndSpill();
        return;
      }
      ps.money = money - CUP_PRICE;
      S.drunk = Math.min(DRUNK_MAX, S.drunk + 1);
      S.cups++; stats.drinks++;
      sndClink();
      if (S.drunk >= DRUNK_MAX) {
        toast('🍺 Đủ 6 cốc rồi! Chủ quán chốt sổ: "Uống nữa là anh ở lại rửa cốc đấy!" — đứng lên thôi (.)', 'Six glasses! "Any more and marry me?" — stand up (.)', '#ff8a65');
      } else {
        toast(`🍺 Cạch! Dzô! (cốc ${S.cups}, say ${S.drunk}/${DRUNK_MAX}) — . để về nhà`, `Clink! Down it (cup ${S.cups}) — . to head home`);
      }
      saveDue = true;
    } else {
      sndSpill();
      toast('💦 Tràn ra bàn rồi! Chủ quán: "Anh uống bia hay tưới bàn đấy?"', 'Spilled it! "Was that the beer or the glass you missed?"', '#ff8a65');
    }
  }
  function standUp() {
    if (S.phase !== 'sitting') return;
    S.phase = S.drunk >= 1 ? 'gotohome' : 'idle';
    toast(S.drunk >= 1 ? '🏠 Về nhà thôi — nhớ đừng tự lái xe nếu đã quá chén!' : 'Ra khỏi quán rồi. Khi nào thèm thì bấm phím phẩy [,] ngồi xuống dzô tiếp', S.drunk >= 1 ? 'Heading home — do not drive if too drunk!' : 'Left the stall. Press , near it to dzô again');
  }

  // ---------------------------------------------------------------- checkpoints
  function caught(cp) {
    const ps = P().state;
    const money = (ps && ps.money) || 0;
    // code66: phạt 100.000đ nhưng ví không đủ thì phần thiếu vào sổ nợ chung
    // (fuel.js addDebt — cùng cách nails.js ghi nợ khi vá xe), không im lặng xóa nợ
    const paid = Math.min(money, FINE);
    if (ps) ps.money = money - paid;
    if (FINE - paid > 0) {
      let F = null;
      try { F = (ctx.addons || []).find((a) => a && a.id === 'fuel' && a.addDebt) || null; } catch { /* off */ }
      if (F) F.addDebt(FINE - paid);
    }
    stats.caught++;
    cp.cool = CP_COOL;
    S.catchCd = CATCH_CD;
    // comic impound: park the bike crooked just past the barrier, hop off
    const p = P();
    if (ps.vehicle && ps.vehicle.state) {
      const v = ps.vehicle.state;
      v.speed = 0; v.vx = 0; v.vz = 0;
      v.x = cp.park ? cp.park[0] : cp.x + cp.ux * 18 - cp.uz * (cp.w / 2 + 2);
      v.z = cp.park ? cp.park[1] : cp.z + cp.uz * 18 + cp.ux * (cp.w / 2 + 2);
      v.heading = cp.heading + 0.45;
      if (typeof p.detachVehicle === 'function') p.detachVehicle();
    }
    sndSiren();
    toast('🚨 Chốt thổi nồng độ cồn! Phạt 100.000đ, xe để lại ven đường, đi bộ cho tỉnh rượu 😭', 'Breathalyzer! 100k fine + your bike got "parked" by the police 😭', '#ff5252');
    post(`🚨 Đêm nay chốt thổi nồng độ cồn kín đường, tôi vừa được "mời" thổi. Kết quả: mất xe, mất tiền, được mỗi cái tỉnh rượu 🍺😭 Ai rảnh ra lấy xe giúp tôi với!`, 'Breathalyzer checkpoint tonight: fine, bike impounded, at least now I am fully sober', 'breathtest');
    saveDue = true;
  }

  // ---------------------------------------------------------------- arrive home
  function arriveHome() {
    const ps = P().state;
    if (ps && HOME_REWARD > 0) ps.money = (ps.money || 0) + HOME_REWARD;
    stats.homes++;
    sndHome();
    S.drunk = 0;
    S.phase = 'idle';
    toast('🏠 Về đến nhà an toàn! Đi một mạch không dừng ngả nào, giỏi lắm!', 'Home safe — straight through the night without stopping. Well done!', '#7bd88a');
    post('🏠 Uống bia hơi xong đi bộ về cho lành. Tới cửa mới nhớ ra xe máy vẫn để ở quán. Ai từng như thế giơ tay!!! 🍺🛵', 'Made it home after bia hoi night — Grab driver even wished me good night', 'biahoi');
    saveDue = true;
  }

  // ---------------------------------------------------------------- hooks
  // one head, one drunk level: a glass bought at any food stall counts at these posts too
  const booze = () => {
    const l = (ctx.addons || []).find((a) => a && a.id === 'life');
    return Math.max(S.drunk, l && l.tipsyLeft && l.tipsyLeft() > 0 ? 1 : 0);
  };
  function update(h) {
    if (!ctx.state || !ctx.state.started) return;
    S.clock += h;
    if (S.drunk > 0) S.drunk = Math.max(0, S.drunk - DECAY_PER_S * h);
    const p = P(), st = p && p.state;
    if (!st) return;
    if (S.phase === 'sitting') {
      S.rhythmClock += h;
      const bn = Math.floor(S.rhythmClock / BEAT);
      if (bn !== S.beatN) { S.beatN = bn; sndTick(); }
      const dx = st.x - S.sitX, dz = st.z - S.sitZ;
      if (dx * dx + dz * dz > 6.25) standUp();        // player strolled away
    }
    // drunk steering wobble + delayed braking (runs AFTER player.update)
    const wob = S.drunk / DRUNK_MAX;
    if (wob > 0.01 && !ctx.state.dead) {
      S.wobPhase += h * (2.5 + 3.5 * wob);
      const w = Math.sin(S.wobPhase) * wob;
      st.heading += w * 0.9 * h;
      if (st.vehicle && st.vehicle.state) {
        st.vehicle.state.heading += w * 0.8 * h;
        const inp = ctx.input;
        if (inp && (inp.b || inp.brake)) st.vehicle.state.speed += 4.5 * wob * h;
      }
    }
    // night breathalyzer checkpoints
    if (night() > NIGHT_ON && !ctx.state.dead) {
      for (const cp of S.cps) {
        if (cp.cool > 0) cp.cool -= h;
        const dx = st.x - cp.x, dz = st.z - cp.z;
        if (dx * dx + dz * dz > CATCH_R * CATCH_R) continue;
        if (S.catchCd > 0 || cp.cool > 0) continue;
        if (st.vehicle) {
          if (booze() >= 0.5) caught(cp);
          else if (!cp.passed) {
            cp.passed = true;
            toast('💨 Chốt thổi đêm — bạn còn tỉnh táo, bác cảnh sát vẫy cho qua', 'Checkpoint — sober enough, the officer waves you through');
          }
        } else if (booze() >= 0.5 && !cp.waved) {
          cp.waved = true; stats.waved++;
          toast('🚶 Đi bộ qua chốt: bác cảnh sát nhìn cốc bia trên tay bạn rồi... vẫy cho qua 😄', 'On foot: the officer sees your beer breath and waves you through');
          post('🚶 Đêm nay đi bộ qua chốt thổi nồng độ cồn, bác còn cười vẫy tay. Bài học: tối bia hơi thì bắt Grap, hoặc đi bộ như tôi 😂', 'Walked past the breathalyzer tonight — the officer waved me through', 'biawai');
        }
      }
    }
    if (S.catchCd > 0) S.catchCd -= h;
    // arrival home
    if (S.phase === 'gotohome' && S.home && !ctx.state.dead) {
      const dx = st.x - S.home.x, dz = st.z - S.home.z;
      if (dx * dx + dz * dz < HOME_R * HOME_R) arriveHome();
    }
  }

  function frame(dt) {
    S.flashT += dt;
    const on = (S.flashT % 0.7) < 0.35;
    for (const cp of S.cps) { cp.lA.visible = on; cp.lB.visible = !on; }
    // the lady and the officers breathe: a figure nobody steps stands with its arms out
    const pp = P() && P().state;
    if (pp) for (const o of [S.stall && { np: S.stall.lady, x: S.stall.x, z: S.stall.z }, ...S.cps.map((c) => ({ np: c.officer, x: c.x, z: c.z }))]) {
      const ch = o && o.np && o.np.char;
      if (ch && ch.update && (!o.np.posed || Math.hypot(pp.x - o.x, pp.z - o.z) < 70)) { ch.update(dt); o.np.posed = true; }
    }
    // hint toasts
    S.hintT -= dt; S.homeHintT -= dt;
    if (S.phase === 'idle' && nearStall() && S.hintT <= 0) {
      S.hintT = 25;
      toast('🍺 Quán bia hơi kìa! Bấm B để ngồi xuống dzô', 'Bia hoi stall nearby! Press B to sit and dzô');
    }
    if (S.phase === 'gotohome' && S.homeHintT <= 0) {
      S.homeHintT = 40;
      toast('🏠 Về đến nhà là xong — nếu say quá thì đừng tự lái xe!', 'Get home to finish — do not drive if too drunk!');
    }
    // camera sway + blurry-vision fov pulse (applied after camera.update)
    const wob = S.drunk / DRUNK_MAX;
    if (wob > 0.02 && ctx.camera) {
      const cam = ctx.camera;
      const k = wob * (lowfx() ? 0.5 : 1);
      cam.position.x += Math.sin(S.wobPhase * 1.3) * 0.06 * k;
      cam.position.y += Math.abs(Math.sin(S.wobPhase * 0.9)) * 0.04 * k;
      if (!lowfx() && S.drunk >= 2) {
        cam.fov += Math.sin(S.clock * 1.7) * 1.2 * Math.min(1, (S.drunk - 2) / 2);
        cam.updateProjectionMatrix();
      }
    }
    if (saveDue) { saveT += dt; if (saveT > 2) { saveT = 0; save(); } }
  }

  function key(e) {
    if (e.code !== 'Comma' && e.code !== 'Period') return false;
    if (e.repeat || !ctx.state || !ctx.state.started) return false;
    if (ctx.state.paused || ctx.state.dead) return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    audioInit();
    if (e.code === 'Comma') {
      if (S.phase === 'sitting') { judgeDzo(); return true; }
      if (S.phase === 'gotohome') {
        toast('🏠 Đang trên đường về — tới nhà rồi tính tiếp!', 'On the way home — beer can wait till you arrive');
        return true;
      }
      if (!nearStall()) {
        toast('🍺 Tìm quán bia hơi — chấm 🍺 trên bản đồ', 'Find the bia hoi stall — look for the dot on the map');
        return true;
      }
      return sitDown();
    }
    // Period
    if (S.phase === 'sitting') { standUp(); return true; }
    return false;
  }

  function start() {
    toast('🍺 Quán bia hơi gần phố cổ — tìm chấm 🍺 trên bản đồ, đứng trước quán bấm B để ngồi', 'Find the bia hoi stall (map dot), stand in front and press B to sit down');
  }

  // ---------------------------------------------------------------- map
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, MS, big) => {
      const k = MS / 360;
      // VIEC code72: beer-mug icon for the stall, flag for the home waypoint.
      // Emoji glyphs never render in QA fonts (LOI #25) — all canvas paths.
      const dot = (mx, mz, key, col, pulse) => {
        const [x, y] = W2M(mx, mz);
        const r = (big ? 7 : 8) * k * (pulse ? 1 + 0.25 * Math.sin(S.clock * 5) : 1);
        drawIcon(g, key, x, y, r, col, true);   // raw: transient single markers
      };
      if (S.stall) dot(S.stall.x, S.stall.z, 'beer', '#ffb347', false);
      if (S.phase === 'gotohome' && S.home) dot(S.home.x, S.home.z, 'dest', '#7bd88a', true);
    });
  }

  // ---------------------------------------------------------------- cleanup
  function disposePerson(np) {
    if (!np) return;
    try { if (np.group && np.group.parent) np.group.parent.remove(np.group); } catch { /* gone */ }
    try { if (np.char && np.char.dispose) np.char.dispose(); } catch { /* lib */ }
  }
  function dispose() {
    try { ctx.scene.remove(root); } catch { /* gone */ }
    disposePerson(S.stall && S.stall.lady);
    for (const cp of S.cps) disposePerson(cp.officer);
    const mats = new Set();
    root.traverse((o) => { if (o.material) mats.add(o.material); });
    for (const m of mats) m.dispose();
    box.dispose(); cyl.dispose(); cone.dispose(); sph.dispose();
    S.cps.length = 0;
  }

  // ---------------------------------------------------------------- boot
  try {
    const home = ctx.city && ctx.city.pois && ctx.city.pois.start;
    if (home) S.home = { x: home.x, z: home.z };
    buildStall();
    buildCheckpoints();
  } catch (e) {
    console.warn('biahoi: build failed', e && e.message);
  }

  const api = {
    id: 'biahoi', key, start, update, frame,
    helpTitle: ['Uống bia hơi rồi về nhà 🍺', 'Bia hoi: drink & get home'],
    help: [
      { key: 'B', vi: 'Ngồi quán bia hơi (gần chấm 🍺 trên bản đồ); khi đã ngồi: SPACE nhấn đúng nhịp để dzô', en: 'Sit at the bia hoi stall; then press SPACE on the beat to clink' },
      { key: 'B', vi: 'Đứng lên khỏi quán, bắt đầu về nhà', en: 'Stand up and head home' },
      { key: '—', vi: 'Ban đêm có chốt thổi nồng độ cồn: say mà lái xe thì phạt 100.000đ, xe để lại ven đường. Đi bộ về cho lành', en: 'Night breathalyzer checks: drunk on a vehicle = 100k fine + impound; on foot or Grab = safe' },
      { key: '—', vi: 'Về đến nhà an toàn: một bài đăng Facebook chúc mừng', en: 'Get home safe: a congratulatory Facebook post' },
    ],
    get phase() { return S.phase; },
    get stall() { return S.stall ? { x: S.stall.x, z: S.stall.z } : null; },
    get drunk() { return S.drunk; },
    // the police posts of life.js use the same law: same fine, bike left by the kerb
    stopDrunk(cp) { if (S.catchCd > 0 || cp.cool > 0) return false; caught(cp); return true; },
    get cups() { return S.cups; },
    get home() { return S.home; },
    get cpCount() { return S.cps.length; },
    stats: () => Object.assign({}, stats),
    debug: {
      sit() {
        const p = P();
        if (S.stall && p) p.teleport(S.stall.x, S.stall.z + 0.6, Math.PI);
        return sitDown();
      },
      dzoo: () => { judgeDzo(); return S.cups; },
      stand: () => { standUp(); return S.phase; },
      setDrunk: (n) => { S.drunk = Math.max(0, Math.min(DRUNK_MAX, +n || 0)); return S.drunk; },
      catchTest() {
        const cp = S.cps[0];
        if (!cp) return false;
        const p = P();
        if (p) p.teleport(cp.x, cp.z, cp.heading);
        if (S.drunk < 1) S.drunk = 1;
        S.catchCd = 0;
        caught(cp);
        return true;
      },
      arrive() { arriveHome(); return stats.homes; },
    },
    dispose,
    root,
  };
  ctx.biahoi = api;
  return api;
}
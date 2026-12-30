// story.js — ctx.story: chế độ cốt truyện. Mở đầu nhà tù + Chương 1 "Tân binh phố cổ"
// với 5 nhiệm vụ (dữ liệu + lời thoại nguyên văn ở story_data.js).
// Độc lập với 15 nhiệm vụ của 40_missions.js: save riêng (hanoi36_story), beacon riêng;
// KHÔNG ghi hanoi36_save/doneIds. API của agent song song luôn được guard:
//   ctx.phay.post({ id, title, photo, captions, onDone }) — màn hình Phây khi xong nhiệm vụ
//   ctx.hoso.add('story', vi, en) — sổ anh Phong (nhiệm vụ 📒)
// Đèn giao thông chỉ ĐỌC qua ctx.traffic.lightsAt (redlight.js cũng đọc, không ghi gì).
// Phím tương tác: Q (phím trống — xem audit phím trong redlight.js, 2026-12-09).
// Enter/Space/Esc/chữ số chỉ bị "nuốt" khi UI cốt truyện (intro/hộp thoại/thẻ chương) đang mở.
import { CHAPTERS, INTRO, SPOTS, TYPES } from './story_data.js';
import { PAY_LINES, HOURS, GATES } from './story_pay.js';
import { createCast, lookOf } from './story_cast.js';
import { makeFlag, makeGate, makePaint, makeTag, kerbSpot, clearSpot } from './waymark.js';
import { KIT, LAYOUT, clamp } from '../core/00_const.js';
import { getLib } from '../world/35_chars.js';
import { buildBiker } from '../world/37_scootfleet.js';
import { upgradeScooter } from '../world/36_scooter.js';
// VIEC code72: shared guide colours + one-route/one-needle arbitration
import { GUIDE_COL, setGuide, clearGuide, isGuide } from './guide.js';
import { drawIcon } from './mapicons.js';

const KEY = 'KeyQ';
const SAVE_KEY = 'hanoi36_story'; // riêng — không đụng hanoi36_save của 40_missions.js
const hasDom = typeof document !== 'undefined';

// LOI #19 R4: mission/chapter titles carry emoji (📒 in ch1m4/ch4m19, and other
// chapters too) that render as tofu boxes "▯" on fonts without an emoji glyph —
// "Gặp Tùng ở Hồ Tây ▯" (ch7m31 panel, R4 shots ch7m31_1/2). Strip symbol
// codepoints from DISPLAYED titles only; the data strings stay untouched.
// Ranges: pictographs/symbols/dingbats/arrows+math (2190–2BFF), emoji blocks
// (1F000–1FAFF, covers flags), variation selector, ZWJ, keycap. Vietnamese
// letters and punctuation (– — ' ' · ₫) are all outside these ranges.
const EMOJI_RE = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu;
function plainTitle(s) {
  return String(s == null ? '' : s).replace(EMOJI_RE, '').replace(/[ \t]{2,}/g, ' ').trim();
}

// Save cũ {introSeen, done} hoặc save bất kỳ: chương nào ĐÃ có nhiệm vụ hoàn thành thì
// coi như đã hiện thẻ của chương đó — mở lại game không hiện lại thẻ chương cũ. Kết hợp
// start(): save đã xong Chương 1 khi mở lại → maybeCard hiện thẻ Chương 2; save đang dở
// Chương 1 → không hiện lại thẻ Chương 1. PHẢI mutate save tại chỗ (K.save giữ tham chiếu).
function reconcileDone(save) {
  if (!Array.isArray(save.done)) save.done = [];
  if (!Array.isArray(save.paid)) save.paid = [];
  if (!Array.isArray(save.cardSeen)) save.cardSeen = [];
  for (const id of save.done) {
    for (const ch of CHAPTERS) {
      if (ch && ch.missions && ch.missions.some((m) => m.id === id)) {
        if (save.cardSeen.indexOf(ch.id) < 0) save.cardSeen.push(ch.id);
        break;
      }
    }
  }
  return save;
}

export function create(ctx) {
  const THREE = ctx.THREE;
  if (!THREE) return null;

  // ---------------- save ----------------
  // Save cũ {introSeen, done} đọc tiếp được: thiếu field nào thì giữ default của field đó.
  let save = { introSeen: false, done: [], cardSeen: [], paid: [] };
  try {
    const raw = hasDom ? localStorage.getItem(SAVE_KEY) : null;
    if (raw) { const o = JSON.parse(raw); if (o && typeof o === 'object') save = Object.assign(save, o); }
  } catch (e) { /* save mới */ }
  reconcileDone(save);
  // stale bread-delivery progress (mission already done, or corrupt entry) must
  // never resume — save.prog is written by updBread, cleared on win/lose
  if (save.prog && (!save.prog.i || save.done.indexOf(save.prog.id) >= 0)) delete save.prog;
  const persist = () => { try { if (hasDom) localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ } };

  // ---------------- phase & chương ----------------
  // idle | intro | card | talk | active | post
  let phase = 'idle';
  // Nhiều chương: nhiệm vụ kế tiếp lấy theo thứ tự CHAPTERS (story_data.js gộp các chương).
  const chapterOf = (m) => {
    for (const ch of CHAPTERS) if (ch && ch.missions && ch.missions.indexOf(m) >= 0) return ch;
    return null;
  };
  const allMissions = () => {
    const out = [];
    for (const ch of CHAPTERS) if (ch && ch.missions) for (const m of ch.missions) out.push(m);
    return out;
  };
  const nextMission = () => {
    for (const ch of CHAPTERS) {
      if (!ch || !ch.missions) continue;
      for (const m of ch.missions) if (save.done.indexOf(m.id) < 0) return m;
    }
    return null;
  };

  // ---------------- player helpers (chịu nhiều shape của player.state) ----------------
  const pst = () => (ctx.player && ctx.player.state) || ctx.player || {};
  const px = () => { const s = pst(); return typeof s.x === 'number' ? s.x : 0; };
  const pz = () => { const s = pst(); return typeof s.z === 'number' ? s.z : 0; };
  const pDead = () => !!pst().dead;
  const pSpd = () => {
    const s = pst(), v = s.vehicle;
    if (v) {
      if (v.state && typeof v.state.speed === 'number') return v.state.speed;
      if (typeof v.speed === 'number') return v.speed;
    }
    return typeof s.speed === 'number' ? s.speed : 0;
  };
  const onScooter = () => { const s = pst(); return !s.onFoot && !!s.vehicle; };
  const dist = (x, z) => Math.hypot(px() - x, pz() - z);
  const toast = (vi, en, col, opts) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col, opts); };

  // ---------------- giải quyết địa danh lúc chạy ----------------
  // Thứ tự: city.pois (có cả ?map=osm) → LAYOUT → snap nút đường gần nhất.
  // Không hard-code toạ độ chỉ tồn tại trên một bản đồ.
  function resolveSpot(spot) {
    const city = ctx.city || {};
    const pois = city.pois || {};
    const lake = (pois.lake && pois.lake.rx) ? pois.lake : LAYOUT.lake;
    const oqc = pois.oqCenter || {
      x: (LAYOUT.oq.x0 + LAYOUT.oq.x1) / 2, z: (LAYOUT.oq.z0 + LAYOUT.oq.z1) / 2,
    };
    let p = null;
    // SPOTS registry của các chương (story_chN.js): khung tự snap về đường ngay bên dưới.
    // Tên do chương đặt phải duy nhất; chương nào ghi trùng tên thì chương sau ghi trước
    // (registry gộp theo thứ tự CHAPTERS) — đặt tên tiền tố chương để tránh đụng.
    const sf = (typeof spot === 'string' && SPOTS) ? SPOTS[spot] : null;
    if (typeof sf === 'function') {
      try {
        const r = sf(city, LAYOUT);
        if (r && typeof r.x === 'number' && typeof r.z === 'number') {
          // code34 VIEC #1: noSnap cho điểm cố ý đặt ngoài lòng đường (vỉa hè) —
          // nếu không, snap về nút đường gần nhất sẽ kéo sạp sổ ch5m23 ra giữa đường.
          p = { x: r.x, z: r.z, name: r.name || String(spot), noSnap: !!r.noSnap };
        }
      } catch (e) { /* SPOTS lỗi → rơi xuống tên built-in / tâm phố cổ */ }
    }
    if (!p) {
      if (spot === 'hangbo') p = { x: oqc.x - 70, z: oqc.z + 90, name: 'trà đá Hàng Bồ' };
      else if (spot === 'hangma') p = { x: oqc.x - 40, z: oqc.z - 120, name: 'Hàng Mã' };
      else if (spot === 'hangda') p = { x: oqc.x + 100, z: oqc.z + 60, name: 'Hàng Da' };
      // tên theo streetAt: điểm snap về (265,51) nằm trên phố Đinh Tiên Hoàng
      else if (spot === 'nguyenhuuhan') p = { x: lake.x + lake.rx * 0.92, z: lake.z + 40, name: 'Đinh Tiên Hoàng' };
      else if (spot === 'holuom') {
        const a = 2.35; // bờ tây-nam hồ Gươm
        p = { x: lake.x + Math.cos(a) * lake.rx * 1.16, z: lake.z + Math.sin(a) * lake.rz * 1.16, name: 'vòng hồ Gươm' };
      } else if (spot === 'longbien') {
        const b = pois.longBien || LAYOUT.longBien;
        p = { x: (b.x0 + b.x1) / 2, z: b.z, name: 'cầu Long Biên' };
      } else p = { x: oqc.x, z: oqc.z, name: String(spot) };
    }
    // snap về nút đường gần nhất nếu có đồ thị đường (cả hai map đều có)
    const R = city.roads;
    if (R && R.nodes && R.nodes.length && typeof R.nearest === 'function' && !p.noSnap) {
      try {
        const nr = R.nearest(p.x, p.z);
        const n = nr && (typeof nr.node === 'number' ? R.nodes[nr.node] : nr.node);
        if (n && typeof n.x === 'number' && typeof n.z === 'number') { p.x = n.x; p.z = n.z; }
      } catch (e) { /* giữ toạ độ chưa snap */ }
    }
    let y = 0;
    try { if (city.groundY) y = city.groundY(p.x, p.z) || 0; } catch (e) { y = 0; }
    return { x: p.x, z: p.z, y, name: p.name };
  }

  // ---------------- đạo cụ cảnh (beacon / NPC / xe) ----------------
  const propObjs = [];
  function addProp(obj, x, z) {
    if (!ctx.scene) return obj;
    let y = 0;
    try { if (ctx.city && ctx.city.groundY) y = ctx.city.groundY(x || 0, z || 0) || 0; } catch (e) { y = 0; }
    obj.position.set(x || 0, y, z || 0);
    ctx.scene.add(obj);
    propObjs.push(obj);
    return obj;
  }
  function dropProp(obj) {
    const i = propObjs.indexOf(obj);
    if (i >= 0) propObjs.splice(i, 1);
    if (ctx.scene) ctx.scene.remove(obj);
    obj.traverse && obj.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      const ms = c.material ? (Array.isArray(c.material) ? c.material : [c.material]) : [];
      if (!c.isSkinnedMesh) for (const m of ms) m.dispose();      // people share one material
    });
  }
  function clearProps() { while (propObjs.length) dropProp(propObjs[propObjs.length - 1]); }

  // VIEC 2026-12-26: hết cột sáng/vòng sáng trên trời. Marker = vật có thật dùng
  // chung bộ waymark.js: cờ mép đường (mặc định), cổng 2 cờ (gate:true, đường đua/
  // chạy theo chặng), vạch sơn sát đất (paint:true, chờ đèn XANH). Không tìm được
  // mép đường (giữa cầu...) thì rơi về vạch sơn — không bao giờ cắm cờ giữa đường.
  // Toạ độ logic (x,z) trong beaconInfo KHÔNG đổi: bán kính kích hoạt giữ nguyên.
  function makeBeacon(color, h) { return makeFlag(THREE, color); } // giữ tên gọi cũ
  const beacons = [];
  const beaconInfo = []; // LOI #40: thông tin song song {x,z,color,h,label,guide} — nguồn đích duy nhất của lớp dẫn đường
  // Cờ nhỏ không rửa khung hình khi tới gần nên không cần fade theo khoảng cách
  // nữa; từ xa lớp dẫn đường LOI #40 (mark màn hình + số mét + route) lo phần đó.
  function fadeBeacons() { /* no-op từ 2026-12-26: marker là cờ/vạch, không phát sáng */ }
  function setBeacon(list) { // list: [{x,z,color,h,label?,guide?,gate?,paint?}]
    for (const b of beacons) dropProp(b);
    beacons.length = 0;
    beaconInfo.length = 0;
    const arr = list || [];
    for (let i = 0; i < arr.length; i++) {
      const d = arr[i];
      // VIEC code72: mọi cờ/vạch nhiệm vụ = VÀNG (GUIDE_COL.mission) — một loại
      // việc một màu giữ nguyên ở mọi nơi (cờ, tuyến, sao, chữ)
      const col = GUIDE_COL.mission.hex;
      let b, bx = d.x, bz = d.z;
      if (d.bare) {      // a moving person is the target: guide to them, no flag in the street
        beaconInfo.push({ x: d.x, z: d.z, color: col, h: d.h, label: d.label || '', guide: d.guide !== false });
        continue;
      }
      if (d.paint) {
        b = makePaint(THREE, col);
        // VIEC round 2 #2/#6: mission paint-only (ch9 step-on-stripe game...) vẫn
        // cần cờ mép đường nhìn thấy từ xa; vạch sơn giữ nguyên tại đích để
        // nhiệm vụ tương tác. Không tìm được mép (giữa cầu) thì chỉ có vạch sơn.
        const kp = kerbSpot(ctx.city, d.x, d.z, px(), pz());
        if (kp) {
          const pf = makeFlag(THREE, col);
          pf.rotation.y = Math.atan2(px() - kp.x, pz() - kp.z);
          addProp(pf, kp.x, kp.z);
          beacons.push(pf);
        }
      } else if (d.gate) {
        // cổng vuông góc hướng chạy: mốc kế trong list, fallback mốc trước,
        // không có thì vuông góc hướng từ player tới mốc (list 1 phần tử)
        b = makeGate(THREE, col, d.gateW);
        const nx = arr[i + 1] || arr[i - 1];
        const gx = nx ? nx.x - d.x : d.x - px();
        const gz = nx ? nx.z - d.z : d.z - pz();
        if (gx || gz) b.rotation.y = Math.atan2(gx, gz);
      } else {
        // VIEC round 2: cắm mép đường PHÍA người chơi đang tới, mặt cờ hướng về phía đó
        const ks = kerbSpot(ctx.city, d.x, d.z, px(), pz());
        if (ks) {
          b = makeFlag(THREE, col); bx = ks.x; bz = ks.z;
          b.rotation.y = Math.atan2(px() - bx, pz() - bz);
          // VIEC round 2 #2: chỗ phải dừng thêm ô sơn chữ nhật 2,5 x 4 m dưới đích
          const pm = makePaint(THREE, col);
          addProp(pm, d.x, d.z);
          beacons.push(pm);
        } else b = makePaint(THREE, col);    // giữa cầu/sàn: chỉ vạch sơn sát đất
      }
      // several flags at once: a name over each says which is which
      if (d.tag) {
        const tg = makeTag(THREE, d.tag, true);
        tg.position.y = 5.5; tg.scale.set(3.6, 1, 1); b.add(tg);
      }
      addProp(b, bx, bz);
      beacons.push(b);
      beaconInfo.push({
        x: d.x, z: d.z, color: col, h: d.h,
        label: d.label || '', guide: d.guide !== false,
      });
    }
  }

  // ---------------- LOI #40 (2026-12-22): dẫn đường tới đích (Q2B.md) ----------------
  // Mọi nhiệm vụ dùng CHUNG một nguồn đích: beaconInfo[0] (đặt qua setBeacon). Khung tự
  // đọc và vẽ — sao nhấp nháy + tuyến đường theo đường phố thật trên minimap/bản đồ lớn,
  // mark trên màn hình khi đích trong khung nhìn (tên + số mét), mũi tên mép màn hình khi
  // ngoài khung — không cần sửa từng nhiệm vụ. Hai loại trừ có chủ đích:
  //   • cảnh mù tìm đường (sương dày): fog.density > 0.008 → tắt dẫn đường
  //   • type khai báo guideOff(st) → tắt theo giai đoạn (ch4_family 'ba_wrong' cố tình
  //     chỉ sai đường làm trò cười — hook vá vào registry ở story_data.js, không đụng story_ch4.js)
  let errand = null;      // a small job outside the story ({x,z,label,title,obj,prog}); guided like a mission while no mission runs
  let destOn = false, destX = 0, destZ = 0, destY = 0, destD = 0, destInView = false;
  let destFaint = null;   // VIEC code72: story đích ThUA trọng tài -> chỉ dấu nhỏ mờ, không đường/kim
  let destCat = 'mission';   // VIEC code72: which guide claim owns the line+needle (mission/side/giver/grap)
  let destTag = '';          // VIEC code83: category tag for the needle text ("Nhiệm vụ · ", "Đón · ", …)
  let guideRouteOn = false;   // VIEC code86: mission route line OFF by default; "Chỉ đường" toggles it
  let destLabel = '', destColor = 0xffd166;
  let routePts = null, routeN = 0, routeMs = 0;
  let routePX = 1e9, routePZ = 1e9, routeDX = 1e9, routeDZ = 1e9, routeAt = -1e9;
  let clock = 0;
  const cssCol = (n) => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const fmtDist = (d) => (d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m');
  function fogBlind() {
    try { return !!(ctx.scene && ctx.scene.fog && ctx.scene.fog.density > 0.008); } catch (e) { return false; }
  }
  function guideOff() {
    try {
      if (!cur || !TYPES) return false;
      const T = TYPES[cur.def.type];
      return !!(T && typeof T.guideOff === 'function' && T.guideOff(cur.st));
    } catch (e) { return false; }
  }
  // tên phố gần đích nhất (fallback khi beacon không có label sẵn) — cache một lần
  let nameCache = null;
  function nearName(x, z) {
    try {
      if (!nameCache) {
        nameCache = [];
        const keys = ['hangbo', 'hangma', 'hangda', 'nguyenhuuhan', 'holuom', 'longbien'];
        if (SPOTS) keys.push(...Object.keys(SPOTS));
        for (const k of keys) {
          try {
            const s = resolveSpot(k);
            if (s && s.name) nameCache.push({ x: s.x, z: s.z, name: s.name });
          } catch (e) { /* spot lỗi → bỏ qua */ }
        }
      }
      let best = '', bd = 350;
      for (const n of nameCache) {
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < bd) { bd = d; best = n.name; }
      }
      return best;
    } catch (e) { return ''; }
  }
  // A* trên đồ thị đường thật (roadAdj) — buffer typed-array tái sử dụng, heap nhị phân,
  // cap ~40k pop rồi rơi về tuyến thẳng. Gọi bị throttle ở destTick (đổi đích >0.5 m
  // hoặc ≥0.4 s VÀ đã đi >16 m) → tối đa vài lần/giây, ms đo vào routeMs.
  let rb = null;
  // Standing between houses: the way on foot from (ax, az) out to the nearest street,
  // as [{x, z}...]; null when the straight way is already free (or nothing was found).
  function walkOut(ax, az) {
    const c = ctx.city, C = c && c.colliders, R = c && c.roads;
    if (!C || !C.query || !R || !R.nearest) return null;
    const wall = (x, z) => {
      const l = C.query(x, z, 0.6) || [];
      for (let i = 0; i < l.length; i++) {
        const o = l[i];
        if (x > o.minx - 0.4 && x < o.maxx + 0.4 && z > o.minz - 0.4 && z < o.maxz + 0.4
          && !(o.miny > 1.4) && !(o.maxy < 0.45)) return true;
      }
      return false;
    };
    const free = (x0, z0, x1, z1) => {
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0));
      for (let i = 1; i <= n; i++) if (wall(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false;
      return true;
    };
    const street = (x, z) => {
      const r = R.nearest(x, z), e = r && r.edge; if (!e) return null;
      const p = R.nodes[e.a], q = R.nodes[e.b], t = r.t;
      return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
    };
    const s0 = street(ax, az);
    if (!s0 || free(ax, az, s0.x, s0.z)) return null;
    const N = 81, H = 40, from = new Int32Array(N * N).fill(-1), q = [H * N + H];   // 1 m cells
    from[q[0]] = q[0];
    for (let k = 0; k < q.length; k++) {
      const u = q[k], i = (u / N | 0) - H, j = u % N - H, x = ax + i, z = az + j, st = k ? street(x, z) : null;
      if (st && Math.hypot(st.x - x, st.z - z) < 3.6) {
        const cells = [];
        for (let v = u; v !== q[0]; v = from[v]) cells.push({ x: ax + (v / N | 0) - H, z: az + v % N - H });
        cells.reverse();
        const out = []; let cur = { x: ax, z: az };       // keep only the corners
        for (let m = 0; m < cells.length; m++) {
          if (m + 1 < cells.length && free(cur.x, cur.z, cells[m + 1].x, cells[m + 1].z)) continue;
          out.push(cells[m]); cur = cells[m];
        }
        return out;
      }
      if (i <= -H || i >= H || j <= -H || j >= H) continue;
      for (const d of [N, -N, 1, -1]) {
        const v = u + d;
        if (from[v] >= 0) continue;
        // (pressed against a wall: the first two steps may still touch it)
        if (wall(ax + (v / N | 0) - H, az + v % N - H) && !(Math.abs((v / N | 0) - H) + Math.abs(v % N - H) <= 2)) continue;
        from[v] = u; q.push(v);
      }
    }
    return null;
  }
  // LOI code52 #6: on foot an unobstructed straight line to the goal IS the
  // walking route (roads and crossings may be cut through); walls force the
  // street route instead. Same wall test as walkOut.
  function footFree(x0, z0, x1, z1) {
    const C = ctx.city && ctx.city.colliders;
    if (!C || !C.query) return false;
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0));
    for (let i = 1; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n;
      const l = C.query(x, z, 0.6) || [];
      for (let j = 0; j < l.length; j++) {
        const o = l[j];
        if (x > o.minx - 0.35 && x < o.maxx + 0.35 && z > o.minz - 0.35 && z < o.maxz + 0.35
          && !(o.miny > 1.4) && !(o.maxy < 0.45)) return false;
      }
    }
    return true;
  }
  function roadRoute(ax, az, bx, bz) {
    // LOI code52 #6: đi bộ — tuyến đi bộ thẳng nếu không trúng tường
    try {
      const p = pst();
      if (p && p.onFoot && Math.hypot(bx - ax, bz - az) < 400 && footFree(ax, az, bx, bz))
        return [{ x: ax, z: az }, { x: bx, z: bz }];
    } catch (e) { /* fall through to the street route */ }
    let out = null;
    try { out = walkOut(ax, az); } catch (e) { out = null; }
    if (!out || !out.length) return streetRoute(ax, az, bx, bz);
    const e = out[out.length - 1], r = streetRoute(e.x, e.z, bx, bz);
    return r ? [{ x: ax, z: az }, ...out, ...r.slice(1)] : r;
  }
  function streetRoute(ax, az, bx, bz) {
    const R = ctx.city && ctx.city.roads;
    const G = roadAdj();
    if (!R || !G || !R.nodes || !R.nodes.length) return null;
    const t0 = performance.now();
    try {
      const N = R.nodes, n = N.length;
      const sn = R.nearest(ax, az), tn = R.nearest(bx, bz);
      const s = sn && sn.node != null ? (typeof sn.node === 'number' ? sn.node : G.idx.get(sn.node)) : null;
      const t = tn && tn.node != null ? (typeof tn.node === 'number' ? tn.node : G.idx.get(tn.node)) : null;
      if (s == null || t == null) return null;
      if (!rb || rb.n !== n) {
        rb = { n, g: new Float64Array(n), from: new Int32Array(n), closed: new Uint8Array(n),
          heap: new Int32Array(n + 1), hf: new Float64Array(n + 1) };
      }
      const g = rb.g, from = rb.from, closed = rb.closed, heap = rb.heap, hf = rb.hf;
      g.fill(1e18); closed.fill(0); from.fill(-1);
      const tx = N[t].x, tz = N[t].z;
      let hn = 0;
      const hv = (i) => g[i] + Math.hypot(N[i].x - tx, N[i].z - tz);
      const push = (i) => {
        let k = ++hn; heap[k] = i; hf[k] = hv(i);
        while (k > 1) {
          const p = k >> 1; if (hf[p] <= hf[k]) break;
          const ti = heap[p]; heap[p] = heap[k]; heap[k] = ti;
          const tf = hf[p]; hf[p] = hf[k]; hf[k] = tf; k = p;
        }
      };
      const pop = () => {
        const top = heap[1];
        heap[1] = heap[hn]; hf[1] = hf[hn]; hn--;
        let k = 1;
        for (;;) {
          const l = k << 1, r = l + 1; let m = k;
          if (l <= hn && hf[l] < hf[m]) m = l;
          if (r <= hn && hf[r] < hf[m]) m = r;
          if (m === k) break;
          const ti = heap[m]; heap[m] = heap[k]; heap[k] = ti;
          const tf = hf[m]; hf[m] = hf[k]; hf[k] = tf; k = m;
        }
        return top;
      };
      g[s] = 0; push(s);
      let found = s === t, pops = 0;
      while (hn > 0 && pops < 40000 && !found) {
        const u = pop(); pops++;
        if (closed[u]) continue;
        closed[u] = 1;
        if (u === t) { found = true; break; }
        const list = G.adj[u], nu = N[u];
        for (let i = 0; i < list.length; i++) {
          const v = list[i];
          if (closed[v]) continue;
          const nv = N[v];
          const ng = g[u] + Math.hypot(nv.x - nu.x, nv.z - nu.z);
          if (ng < g[v]) { g[v] = ng; from[v] = u; push(v); }
        }
      }
      if (!found) return null;
      // LOI #47: chỉ reverse chuỗi node — trước đây pts.reverse() lật luôn điểm người
      // chơi (push đầu mảng) xuống gần đích, vẽ thêm nét dest→player→dest cắt khối nhà
      const pts = [{ x: ax, z: az }];
      const chain = [];
      if (s !== t) for (let u = t; u >= 0 && u !== s; u = from[u]) chain.push(u);
      chain.push(s); chain.reverse();
      // step onto the street at its nearest point (not at the junction, which can
      // lie behind a row of houses), and leave it the same way at the goal
      const foot = (r) => {
        const e = r.edge; if (!e) return null;
        const p = N[e.a], q = N[e.b];
        return { x: p.x + (q.x - p.x) * r.t, z: p.z + (q.z - p.z) * r.t, a: e.a, b: e.b };
      };
      const on = foot(sn), off = foot(tn), has = (f, u) => f && (f.a === u || f.b === u);
      if (on && off && on.a === off.a && on.b === off.b) chain.length = 0;            // same block
      if (chain.length > 1 && has(on, chain[0]) && has(on, chain[1])) chain.shift();   // the junction behind you
      if (chain.length > 1 && has(off, chain[chain.length - 1]) && has(off, chain[chain.length - 2])) chain.pop();
      if (on) pts.push({ x: on.x, z: on.z });
      for (const u of chain) pts.push({ x: N[u].x, z: N[u].z });
      if (off) pts.push({ x: off.x, z: off.z });
      pts.push({ x: bx, z: bz });
      routeMs = performance.now() - t0;
      return pts;
    } catch (e) { routeMs = performance.now() - t0; return null; }
  }
  function destTick(h) {
    clock += h;
    destOn = false;
    destFaint = null;
    const live = (phase === 'active' && !!cur && !pDead()) ||
      (phase === 'idle' && (!!errand || (!!giverDef && !!giverSpot)) && !pDead());
    // VIEC code72: register each guide claim, then only the winner draws line+needle
    if (phase === 'active' && !!cur && !pDead()) setGuide('mission'); else clearGuide('mission');
    if (errand && !pDead()) setGuide(errand.guideId || 'side'); else clearGuide(errand && errand.guideId ? errand.guideId : 'side');
    if (phase === 'idle' && !!giverDef && !!giverSpot && !pDead()) setGuide('giver'); else clearGuide('giver');
    // VIEC code83: a won Grap order takes the one needle — the edge arrow points at
    // the pickup/drop spot ("Đón · …m" / "Giao · …m") instead of stale giver text.
    // The minimap line + marker stay gig's own layer (destLayer skips grap).
    if (!live) guideRouteOn = false;   // VIEC code86: mission over → route line off
    let b = null, cat = null;
    destTag = '';
    if (isGuide('grap')) {
      const gs = ctx.gig && ctx.gig.state;
      const go = gs && gs.order;
      if (go && (gs.phase === 'toPickup' || gs.phase === 'toDrop')) {
        // sua2 bug3: bom leg 2 returns to the sender — tag/color/label flip to Đón
        const goP = gs.phase === 'toPickup' || (go.sp === 'bom' && go.leg === 2);
        const tp = goP ? go.ptA : go.ptB;
        if (tp && tp.x != null) {
          const enG = !!(ctx.state && ctx.state.lang === 'en');
          destTag = enG ? (goP ? 'Pick · ' : 'Drop · ') : (goP ? 'Đón · ' : 'Giao · ');
          b = { x: tp.x, z: tp.z, color: goP ? 0x00d26a : 0xffd166, label: (goP ? go.spotAvi : go.spotBvi) || '', guide: true };
          cat = 'grap';
        }
      }
    }
    if (!b) {
      if (!live) return hideDestLabel();
      b = phase === 'idle' && errand ? errand : beaconInfo[0];
      cat = b === errand ? (errand.guideId || 'side') : (phase === 'active' ? 'mission' : 'giver');
    }
    if (!b || !b.guide || fogBlind() || guideOff()) return hideDestLabel();
    destX = b.x; destZ = b.z; destColor = b.color;
    destD = dist(b.x, b.z);
    destLabel = b.label || nearName(b.x, b.z);
    // VIEC code72: needle always says where it leads — "Nhiệm vụ · Cô Lụa · 93 m"
    if (!destTag && cat !== 'side') {
      const en = !!(ctx.state && ctx.state.lang === 'en');
      destLabel = (en ? 'Mission · ' : 'Nhiệm vụ · ') + destLabel;
    }
    if (!isGuide(cat)) {
      // another job owns the one line + one needle: story chỉ còn dấu nhỏ mờ
      destFaint = { x: b.x, z: b.z, color: b.color };
      return hideDestLabel();
    }
    destFaint = null;
    destCat = cat;
    destOn = true;
    try { if (ctx.city && ctx.city.groundY) destY = ctx.city.groundY(b.x, b.z) || 0; } catch (e) { destY = 0; }
    // throttle: chỉ tính lại tuyến khi đích đổi, hoặc đã đi xa >16 m và cách tính trước ≥0.4 s
    const moved = Math.hypot(px() - routePX, pz() - routePZ);
    const dchg = Math.hypot(destX - routeDX, destZ - routeDZ) > 0.5;
    if (!routePts || dchg || routePts2 || (moved > 16 && clock - routeAt > 0.4)) {
      routePts2 = false;
      routePX = px(); routePZ = pz(); routeDX = destX; routeDZ = destZ; routeAt = clock;
      const r = roadRoute(px(), pz(), destX, destZ);
      // LOI code52 #6: a failed reroute KEEPS the old route (wayD no longer
      // collapses to 0 and back — the metre counter stopped oscillating);
      // a new route replaces the old one only when it is >15 % shorter.
      if (dchg) mShown = 0;
      if (r) {
        let nlen = 0;
        for (let i = 1; i < r.length; i++) nlen += Math.hypot(r[i].x - r[i - 1].x, r[i].z - r[i - 1].z);
        // LOI code52 #6: keep the old route only while the player is still near it
        // (wayLat) and the new one is not >15 % shorter — far off-route the old
        // polyline is useless (its wayD trap blocks every reroute), so replace it.
        const keep = routePts && routePts.length > 1 && !dchg && wayLat < 20 && nlen > wayD * 0.85;
        if (!keep) { routePts = r; routeN = r.length; }
      } else if (!routePts) { routeN = 0; routeMs = 0; }
    }
    showDestLabel();
  }
  // ---- mark trên màn hình khi đích trong khung nhìn: tên + số mét ngay trên đích ----
  let destV = null;
  // GOPY (Q5) mục 3: mark đích không được đè — cũng không bị che — bởi các ô UI
  // cố định ở giữa màn: dải chip đèn giao thông + toast (trên), ô gợi ý onboarding
  // (dưới), popup thành tựu (giữa, phủ gần hết màn nên chỉ còn cách ẩn mark).
  // getBoundingClientRect mỗi frame sẽ thrash layout => cache 0.3 s một lần.
  let zoneAt = -9, zoneCache = null;
  function visRect(n) {
    if (!n) return null;
    const s = getComputedStyle(n);
    if (s.display === 'none' || s.visibility === 'hidden') return null;
    const r = n.getBoundingClientRect();
    return (r.width > 1 && r.height > 1) ? r : null;
  }
  function destZones() {
    if (zoneCache && clock - zoneAt < 0.3) return zoneCache;
    zoneAt = clock;
    let band = visRect(document.getElementById('rl-chip'));
    const tb = document.getElementById('sh-toasts');
    if (tb && tb.children.length) {
      const r = visRect(tb);
      // union, không chọn "bottom lớn hơn": khi có toast thì chip park NGAY DƯỚI
      // toast, chọn 1 ô sẽ bỏ sót khoảng giữa 2 ô — nhãn đè lên toast mà không né.
      if (r) band = band ? { left: Math.min(band.left, r.left), right: Math.max(band.right, r.right),
        top: Math.min(band.top, r.top), bottom: Math.max(band.bottom, r.bottom) } : r;
    }
    let ach = null;
    const ac = document.getElementById('ach');
    if (ac && getComputedStyle(ac).display !== 'none') ach = visRect(ac.querySelector('.pn'));
    // BUG_035001-1: half-width of the label as drawn (prefix makes it wide) —
    // cached with the zones so showDestLabel never reads offsetWidth per frame
    const hw = Math.max(90, ((el.dest && el.dest.offsetWidth) || 180) / 2 + 6);
    zoneCache = { band, tip: visRect(document.getElementById('tp-tip')), ach, hw };
    return zoneCache;
  }
  function showDestLabel() {
    if (!hasDom || !el.dest || !ctx.camera) return hideDestLabelEl();
    try {
      const cam = ctx.camera;
      const yaw = ctx.player && ctx.player.camera && typeof ctx.player.camera.yaw === 'number'
        ? ctx.player.camera.yaw : (pst().heading || 0);
      const F = (destX - cam.position.x) * Math.sin(yaw) + (destZ - cam.position.z) * Math.cos(yaw);
      if (F < 0.5) { destInView = false; return hideDestLabelEl(); }   // sau lưng
      if (!destV) destV = new THREE.Vector3();
      destV.set(destX, destY + 4.2, destZ);
      cam.updateMatrixWorld();
      destV.project(cam);
      const vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
      // VIEC lỗi 28: thêm trễ (hysteresis) cho destInView — mép cũ 0.9/0.85 làm
      // nhãn và mũi tên đổi nhau từng frame khi mục tiêu chạy sát mép màn hình.
      // Đang TRONG thì phải vào khung hẹp (0.73/0.69) mới giữ nhãn; đang NGOÀI
      // thì vào khung rộng (0.95/0.90) mới đổi sang nhãn → không còn nhấp nháy.
      const mx2 = destInView ? 0.815 : 1.06, my2 = destInView ? 0.815 : 1.06;
      destInView = destV.z < 1 && Math.abs(destV.x) <= 0.9 * mx2 && Math.abs(destV.y) <= 0.85 * my2;
      // behind the houses: the name would point through the walls while the arrows turn off
      if (!direct()) destInView = false;
      if (!destInView) return hideDestLabelEl();
      // VIEC code72 mục 4: chữ nói rõ dẫn tới việc gì — "Nhiệm vụ · Cô Lụa · 93 m".
      // BUG_035001-1: destLabel ĐÃ mang tiền tố loại việc (khối ~dòng 520, dùng cho
      // bản đồ lớn + debug) — cộng thêm `pre` ở đây là in tiền tố hai lần.
      // VIEC code83: grap tag ("Đón · " / "Giao · ") vẫn đứng trước.
      el.dN.textContent = destTag ? destTag + destLabel : (destLabel || '');
      if (el.dN.dataset.gc !== String(destColor)) {   // màu chữ = màu việc (không đổi mỗi frame)
        el.dN.dataset.gc = String(destColor);
        el.dN.style.color = cssCol(destColor);
      }
      el.dM.textContent = fmtDist(goD());
      // GOPY (Q5) mục 3: né các ô UI cố định — nhãn gắn translate(-50%,-100%) tại
      // (lx,ly) nên rect = [lx±HW, ly-LH..ly]; ước lượng kích thước cố định để
      // không đọc offsetHeight mỗi frame. Đè dải trên => đẩy xuống, đè ô gợi ý
      // => đẩy lên, popup thành tựu phủ => ẩn mark (hiện lại khi popup đóng).
      let lx = (destV.x * 0.5 + 0.5) * vw;
      let ly = (-destV.y * 0.5 + 0.5) * vh;
      const z = destZones();
      const LH = 42;
      // BUG_035001-1: ước lượng 90 px quá hẹp cho nhãn có tiền tố (~340 px thật)
      const HW = z.hw || 90;
      const hit = (r) => r && lx + HW > r.left && lx - HW < r.right && ly > r.top && ly - LH < r.bottom;
      if (hit(z.ach)) { destInView = false; return hideDestLabelEl(); }   // mark ẩn => minimap nhận lại kim chỉ
      // clamp xuống dưới hàng nút TRƯỚC khi né dải trên: clamping sau né đẩy nhãn
      // (đang trên dải toast) vào đúng giữa dải — hit() đã miss vì ly <= r.top
      ly = Math.max(ly, 104);
      if (hit(z.band)) ly = z.band.bottom + LH + 4;
      else if (hit(z.tip)) ly = z.tip.top - 4;
      // status column (top left) and minimap (top right): slide sideways off them
      const av = chipColRect(), box = (r) => r && lx + HW > r.left && lx - HW < r.right && ly > r.top && ly - LH < r.bottom;
      if (av && box({ left: av.l, right: av.r, top: av.t, bottom: av.b })) lx = av.r + HW + 8;
      for (const r of edgeBoxes()) if (box(r)) {
        if (r.left > vw / 2) lx = r.left - HW - 8;
        else if (r.right < vw / 2) lx = r.right + HW + 8;
      }
      el.dest.style.left = lx.toFixed(0) + 'px';
      el.dest.style.top = ly.toFixed(0) + 'px';
      el.dest.style.display = 'block';
    } catch (e) { hideDestLabelEl(); }
  }
  // ---- where to go next along the streets: feeds the pointer and the metres on screen.
  // Nothing is drawn on the road itself (user, 2026-12-24: arrows there spoil the ride).
  let trailAt = -9;
  let routePts2 = false;
  let aimOn = false, aimX = 0, aimZ = 0;      // a point on the route some 14 m ahead
  // metres still to go along the streets: every number on screen is this one, so it falls
  // steadily for whoever follows the arrows (the straight line rises on every detour)
  let wayD = 0;
  let wayLat = 0;                                       // lateral metres off the route polyline
  let nearD = 1e9, nearX = 0, nearZ = 0, awayAt = -1e9;     // closest they have been to this goal
  function awayTick() {
    if (!destOn || phase !== 'active' || Math.hypot(destX - nearX, destZ - nearZ) > 3) { nearD = 1e9; nearX = destX; nearZ = destZ; if (!destOn || phase !== 'active') return; }
    const d = goD();
    if (!(d > 0)) return;
    if (d < nearD) { nearD = d; return; }
    if (d - nearD < 90 || destD < 60 || clock - awayAt < 15) return;
    awayAt = clock; nearD = d;
    toast('Bạn đang đi xa dần — quay đầu lại, nhìn lá cờ và bản đồ nhỏ', 'You are getting further away — turn round and follow the pointer on screen', '#ffb74d');
  }
  // LOI code52 #6: the on-screen metre number may fall freely but rises slowly
  // (<= 3 m/s), so walking the right way never shows the counter climbing;
  // mShown resets on a destination change so a new far goal appears at once.
  let mShown = 0, mShownT = -1e9;
  function goD() {
    const d = (destD < 15 ? destD : Math.max(destD, wayD));
    const dt = clamp(clock - mShownT, 0, 1);
    if (!(mShown > 0) || d <= mShown || destD < 15) mShown = d;
    else mShown = Math.min(d, mShown + 3 * Math.max(dt, 0.016));
    mShownT = clock;
    return mShown;
  }
  const direct = () => wayD <= destD * 1.15 + 6;       // the goal lies down this very street
  function trailTick() {
    if (!destOn || !routePts || routePts.length < 1 || destD < 9) { wayD = 0; wayLat = 0; aimOn = false; return; }
    if (clock - trailAt < 0.12) return;
    trailAt = clock;
    const X = px(), Z = pz(), pt = (i) => (i < routePts.length ? routePts[i] : { x: destX, z: destZ });
    // where on the route is the player? (ties go to the later leg: never lead back)
    let bi = 0, bt = 0, bd = 1e18;
    for (let i = 0; i < routePts.length; i++) {
      const p = pt(i), q = pt(i + 1), dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? clamp(((X - p.x) * dx + (Z - p.z) * dz) / l2, 0, 1) : 0;
      const d = Math.hypot(p.x + dx * t - X, p.z + dz * t - Z);
      if (d <= bd + 0.5) { bd = Math.min(bd, d); bi = i; bt = t; }
    }
    wayD = bd;
    wayLat = bd;
    for (let i = bi; i < routePts.length; i++) {
      const p = pt(i), q = pt(i + 1); wayD += Math.hypot(q.x - p.x, q.z - p.z) * (i === bi ? 1 - bt : 1);
    }
    awayTick();
    if (bd > 5 && clock - routeAt > 1) routePts2 = true;       // strayed off the route: work it out again
    let left = 14;                                  // look this many metres ahead
    aimOn = false;
    for (let i = bi; i < routePts.length; i++) {
      const p = pt(i), q = pt(i + 1), dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
      const from = i === bi ? bt * l : 0, d = Math.min(from + left, l);
      if (l > 0) {
        aimX = p.x + dx * d / l; aimZ = p.z + dz * d / l; aimOn = true;
        // Long Biên bridge: trains run down the middle, so aim at the right-hand lane
        if (aimX > 895 && aimX < 1425 && Math.abs(aimZ + 160) < 2) aimZ += dx > 0 ? 4 : -4;
      }
      left -= l - from;
      if (left <= 0) break;
    }
  }
  function hideDestLabelEl() { if (el.dest && el.dest.style.display !== 'none') el.dest.style.display = 'none'; }
  function hideDestLabel() { destInView = false; hideDestLabelEl(); }
  // ---- sao nhấp nháy + tuyến đường trên minimap và bản đồ lớn (lớp .storyDest luôn sáng) ----
  function starPath(g, cx, cy, ro, ri) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 === 0 ? ro : ri;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
  }
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    const destLayer = (g, W2M, S, big) => {
      // VIEC code83: grap's map line + Đón/Giao marker + label are gig's own layer —
      // story only lends its edge needle, so skip drawing here (one line, one marker)
      if (destOn && destCat === 'grap') return;
      if (!destOn) {
        // VIEC code72: việc thua trọng tài = dấu nhỏ mờ, không đường kẻ không kim
        if (destFaint) {
          const [fx, fy] = W2M(destFaint.x, destFaint.z);
          g.globalAlpha = 0.45; g.fillStyle = cssCol(destFaint.color);
          g.beginPath(); g.arc(fx, fy, big ? 4 : 2.5, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 1;
        }
        return;
      }
      // tuyến đường theo đường phố thật (giảm còn ≤64 đoạn để giữ ngân sách vẽ)
      // VIEC code86: only while "Chỉ đường" is on (owner: it hid under the Grap line)
      if (guideRouteOn && !rideBusy() && routePts && routePts.length > 1) {   // VIEC lỗi 28: ẩn đường dẫn khi đang đi tàu / chơi trò
        const step = Math.max(1, Math.ceil(routePts.length / 64));
        // VIEC code72: route line takes the guide colour of the winning job (mission gold, side orange-red…)
        g.strokeStyle = cssCol(destColor);
        g.globalAlpha = 0.9;
        g.lineWidth = big ? 3 : 2.2;
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.beginPath();
        const p0 = W2M(routePts[0].x, routePts[0].z);
        g.moveTo(p0[0], p0[1]);
        for (let i = step; i < routePts.length; i += step) {
          const p = W2M(routePts[i].x, routePts[i].z);
          g.lineTo(p[0], p[1]);
        }
        const pd = W2M(destX, destZ);
        g.lineTo(pd[0], pd[1]);
        g.stroke();
      }
      // sao nhấp nháy — khác hẳn kim cương/vuông/chữ nhật của các marker khác;
      // ngoài khung → ghim vào mép (clamp), trong khung → to hơn
      const blink = 0.55 + 0.45 * Math.sin(clock * 7);
      let [mx, my] = W2M(destX, destZ);
      const pad = big ? 16 : 12;
      const cl = mx < pad || mx > S - pad || my < pad || my > S - pad;
      mx = clamp(mx, pad, S - pad); my = clamp(my, pad, S - pad);
      const r1 = (big ? S / 42 : 9) * (cl ? 0.8 : 1);
      // code53: reserve the star area so the goal name never lands on top of
      // it ("Tìm.Cô Lụa" was the star sitting between the words)
      if (big && g.keep) g.keep(mx - r1 * 1.8, my - r1 * 1.8, mx + r1 * 1.8, my + r1 * 1.8);
      g.globalAlpha = blink * 0.85;                       // vòng pulse theo màu beacon
      g.strokeStyle = cssCol(destColor);
      g.lineWidth = big ? 3 : 2.4;
      g.beginPath(); g.arc(mx, my, r1 * 1.55 + blink * 2.5, 0, Math.PI * 2); g.stroke();
      g.globalAlpha = 0.6 + 0.4 * blink;                  // sao trắng + lõi màu beacon
      starPath(g, mx, my, r1, r1 * 0.45);
      g.fillStyle = '#ffffff'; g.fill();
      g.lineWidth = big ? 2 : 1.4;
      g.strokeStyle = 'rgba(0,0,0,0.9)'; g.stroke();
      starPath(g, mx, my, r1 * 0.55, r1 * 0.25);
      g.fillStyle = cssCol(destColor); g.fill();
      g.globalAlpha = 1;
      if (big && destLabel) {
        g.font = '800 ' + Math.round(S / 48) + 'px system-ui';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.85)';
        g.fillStyle = cssCol(destColor);   // VIEC code72: label colour follows the guide colour
        g.goalName = true;                                // the big map places this name first
        g.fillText(destLabel, mx, my);
        g.goalName = false;
      }
    };
    destLayer.over = true;
    destLayer.storyDest = true; // HUD làm mờ marker không liên quan khi có story — lớp này giữ sáng
    ctx.hud.addMapLayer(destLayer);
  }

  // a real animated person (story_cast.js); the plain figure below only where models cannot load
  const cast = createCast(ctx, THREE, getLib, KIT);
  ctx.storyCast = cast;
  function makeNpc(shirtColor, bag, who) {
    const person = cast.make(shirtColor, bag, who);
    if (person) return person;
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.78, 8),
      new THREE.MeshLambertMaterial({ color: shirtColor }));
    body.position.y = 1.06;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8),
      new THREE.MeshLambertMaterial({ color: KIT.skin }));
    head.position.y = 1.63;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.195, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.2),
      new THREE.MeshLambertMaterial({ color: KIT.hair }));
    hair.position.y = 1.66;
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.7, 6),
      new THREE.MeshLambertMaterial({ color: shirtColor === KIT.copCloth ? KIT.copPants : KIT.denim }));
    legs.position.y = 0.35;
    g.add(body, head, hair, legs);
    if (bag) {
      const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.16),
        new THREE.MeshLambertMaterial({ color: 0x7a5a33 }));
      satchel.position.set(0.3, 1.0, 0.1);
      g.add(satchel);
    }
    return g;
  }

  // ---------------- hệ pax (LOI #56 / GOPY.md mục C): khách phải lên xe THẬT ----------------
  // Một hàm chung cho MỌI nhiệm vụ chở người (taxi, chở khách, chở bạn, chở Béo/Còi,
  // chở chó...): khách đứng ở điểm đón vẫy tay, xe dừng gần thì đi tới rồi trèo lên
  // (climbT 1.05 s, trong khoảng GOPY 0.8–1.5 s), NGỒI SAU trên yên — là con của BODY
  // xe nên nghiêng/pitch/nhấp nhô theo xe ("nghiêng và chạy cùng xe"), tới nơi xuống xe
  // bước vào lề. Khách rời xe khi: tới nơi (alight có cb), nhiệm vụ kết (cleanupMission
  // dispose hết), bị bắt (bustedCount tăng), chết (pDead), người chơi xuống xe quá lâu
  // (offT > offMax, mặc định 25 s). Không bao giờ để sót người trên yên.
  // Vòng đời rig quản lý bằng char.dispose() — KHÔNG qua addProp/dropProp vì dropProp
  // dispose cả material (lib.material dùng chung sẽ chết theo một khách).
  const paxes = [];
  const _v3 = new THREE.Vector3();
  // Cùng một body group với rider anchor của 30_player.js:650 — pax là con của BODY
  // (xe nghiêng → pax nghiêng theo; driver anchor ride thẳng group nên không).
  const vBodyOf = (v) => (v && v.group && v.group.children[0] && v.group.children[0].isObject3D)
    ? v.group.children[0] : (v && v.group ? v.group : null);
  const gyAt = (x, z) => {
    let y = 0;
    try { if (ctx.city && ctx.city.groundY) y = ctx.city.groundY(x, z) || 0; } catch (e) { y = 0; }
    return y;
  };
  const shortAng = (a, b) => {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  // seat anchor trong hệ local của body — đúng công thức rider 30_player.js:1249
  // (seatLocal.y − 0.81, driver ở seatLocal.z + 0.10) lùi ra sau 0.48 m, mỗi slot
  // tandem thêm 0.42 m. opts.seat {y,z} ghi đè cho visual lạ (chó ở giá để đồ).
  // opts.front: người nhỏ ngồi TRƯỚC người lái (GOPY 23/12, ch4m19 "Em trai"):
  // cùng chiều cao anchor với driver (y = seatLocal.y − 0.81), z trước hông driver
  // 0.20 m (sl.z + 0.30 thay vì tandem lùi sau) — slot không còn áp dụng.
  // Tính vào p._sl tại chỗ (không cấp phát mới mỗi tick); veh đổi thì công thức đổi.
  function paxSeatLocalOf(p) {
    const o = p._sl || (p._sl = { x: 0, y: 0, z: 0 });
    const sl = (p.veh && p.veh.seatLocal) || { x: 0, y: 0.60, z: -0.12 };
    if (p.seat) { o.x = p.seat.x; o.y = p.seat.y; o.z = p.seat.z; return o; }
    if (p.front) { o.x = sl.x; o.y = sl.y - 0.81; o.z = sl.z + 0.30; return o; }
    o.x = sl.x; o.y = sl.y - 0.81; o.z = sl.z + 0.10 - 0.48 - (p.slot || 0) * 0.42;
    return o;
  }

  function paxSpawn(opts) {
    opts = opts || {};
    if (!ctx.scene) return null;               // headless không có scene: mission tự fallback
    let char = null;
    let grp = opts.custom || null;
    const lib = getLib();
    if (!grp && lib) {
      try {
        char = lib.spawn(opts.tpl != null ? opts.tpl : 2, {
          palette: lib.randomColors(Math.random, opts.palette || undefined),
          hat: opts.hat, hatColor: opts.hatColor, scale: opts.scale || 1, shadow: true,
        });
        grp = char.group;
      } catch (e) { char = null; }
    }
    if (!grp) grp = makeNpc(opts.color != null ? opts.color : KIT.shirt[3], !!opts.satchel);
    const x = opts.x || 0, z = opts.z || 0;
    grp.position.set(x, gyAt(x, z), z);
    grp.rotation.set(0, 0, 0);
    ctx.scene.add(grp);
    const p = {
      st: 'wait',                              // wait -> toBike -> climb -> seat -> off -> idle
                                              // (giveUp khi xe bỏ chạy: về 'home' rồi lại 'wait')
      grp, char,
      arm: char ? (char.group.getObjectByName('UpperArmR') || null) : null,
      slot: opts.slot || 0,
      front: !!opts.front,                       // GOPY 23/12: ngồi trước người lái
      seat: opts.seat || null,
      custom: !!opts.custom,
      wave: opts.wave !== false && !opts.custom,
      waveT: Math.random() * 6,
      waveK: 0,                                             // biên độ vẫy, mượt theo khoảng cách
      offMax: opts.offMax != null ? opts.offMax : 25,
      climbT: opts.climbT != null ? opts.climbT : 1.05,   // GOPY: trèo lên 0.8–1.5 s
      home: { x, z },
      name: opts.name || '',
      veh: null, body: null, bust0: 0, offT: 0, t: 0, after: null,
      gone: false,
    };
    p.board = (o) => {
      o = o || {};
      // 'wait': từ điểm đón vẫy tay. 'idle': đã xuống lề (offMax/bị bắt/... ) — người
      // chơi quay lại gần xe thì đón tiếp, không cần teleport về điểm đón.
      if (p.gone || (p.st !== 'wait' && p.st !== 'idle')) return false;
      const v = pst().vehicle;
      if (!v || !vBodyOf(v)) return false;
      const hd = v.group.rotation.y;
      const rx = -Math.cos(hd), rz = Math.sin(hd);          // phía bên phải người lái (grab.js)
      const fx = Math.sin(hd), fz = Math.cos(hd);
      p.bp = { x: v.group.position.x + rx * 1.0 - fx * 0.15, z: v.group.position.z + rz * 1.0 - fz * 0.15 };
      p.st = 'toBike'; p.t = 0;
      if (o.onSeated) p.onSeated = o.onSeated;
      if (p.arm) { p.arm.rotation.z = 0; p.arm.rotation.x = 0; }   // hạ tay đang vẫy
      if (p.char) p.char.setPose('walk', 0.2);
      return true;
    };
    p.alight = (o) => {
      o = o || {};
      if (p.gone) return;
      if (p.st === 'wait' || p.st === 'idle' || p.st === 'home') { if (o.after) o.after(); return; }
      if (p.st === 'toBike' || p.st === 'climb') { giveUp(p); if (o.after) o.after(); return; }
      if (p.st !== 'seat') { if (o.after) o.after(); return; }
      const sl = paxSeatLocalOf(p);
      const vb = p.body;
      if (vb) { vb.updateWorldMatrix(true, false); vb.localToWorld(_v3.set(sl.x, sl.y, sl.z)); }
      else _v3.set(p.grp.position.x, p.grp.position.y, p.grp.position.z);
      const hd = (p.veh && p.veh.group) ? p.veh.group.rotation.y : 0;
      const rx = -Math.cos(hd), rz = Math.sin(hd);
      // LOI #56: re-parent to the scene, not into nowhere — the pax must stay
      // visible while walking off to the curb (GOPY C: "tới nơi xuống xe đi vào lề").
      if (vb && p.grp.parent === vb) { vb.remove(p.grp); ctx.scene.add(p.grp); }
      p.body = null; p.veh = null;
      p.grp.position.set(_v3.x, gyAt(_v3.x, _v3.z), _v3.z);
      p.grp.rotation.set(0, Math.atan2(rx, rz), 0);          // quay ra phía lề bên phải
      p.st = 'off'; p.t = 0;
      p.offTo = { x: p.grp.position.x + rx * 1.3, z: p.grp.position.z + rz * 1.3 };
      if (p.char) p.char.setPose('walk', 0.15);
      p.after = o.after || null;
    };
    p.respawn = (rx2, rz2) => {                               // chainBreak: khách quay lại điểm đón
      if (p.gone) return;
      // LOI #56: same scene re-parent as alight() so a respawned pax is visible.
      if (p.body && p.grp.parent === p.body) { p.body.remove(p.grp); ctx.scene.add(p.grp); }
      p.body = null; p.veh = null; p.after = null;
      p.st = 'wait'; p.t = 0; p.offT = 0; p.waveT = 0; p.waveK = 0;
      p.home = { x: rx2, z: rz2 };
      p.grp.visible = true;
      p.grp.position.set(rx2, gyAt(rx2, rz2), rz2);
      p.grp.rotation.set(0, 0, 0);
      if (p.char) p.char.setPose('stand', 0);
    };
    p.dispose = () => {
      if (p.gone) return;
      p.gone = true;
      const i = paxes.indexOf(p);
      if (i >= 0) paxes.splice(i, 1);
      if (p.body && p.grp.parent === p.body) p.body.remove(p.grp);
      if (p.grp.parent) p.grp.parent.remove(p.grp);
      if (p.char) { try { p.char.dispose(); } catch (e) { /* geometry dispose lỗi không chặn cleanup */ } }
      // custom visual (chó hộp...): chỉ gỡ khỏi scene — owner (chương) tự dispose geometry.
    };
    p.tick = (dt) => {
      if (p.gone) return;
      const v = pst().vehicle;
      const g = p.grp;
      // the driver died and came back somewhere else (off the rails, out of the
      // lake): the passengers wait beside them, not where the accident was
      if (p.lostT > 0 && !pDead() && (p.st === 'idle' || p.st === 'off')) {
        p.lostT += dt;
        if (p.lostT > 1) {
          p.lostT = 0;
          if (dist(g.position.x, g.position.z) > 12) {
            const k = paxes.indexOf(p) * 1.1, h = pst().heading || 0;
            p.respawn(px() - Math.sin(h) * (2 + k) + Math.cos(h) * 1.6, pz() - Math.cos(h) * (2 + k) - Math.sin(h) * 1.6);
          }
        }
      }
      // driver died while this pax was still walking/climbing aboard: hold mid-board
      // and let the lostT follow above regroup them with the player after respawn,
      // instead of giveUp-home which strands them at the old pickup point (m48 fall)
      if (pDead() && (p.st === 'toBike' || p.st === 'climb')) {
        if (p.body && g.parent === p.body) { p.body.remove(g); ctx.scene.add(g); }
        p.body = null; p.veh = null;
        g.position.y = gyAt(g.position.x, g.position.z);
        p.st = 'idle'; p.t = 0; p.lostT = 0.01;
        if (p.char) p.char.setPose('stand', 0.3);
      }
      if (p.st === 'wait') {
        const dx = px() - g.position.x, dz = pz() - g.position.z;
        const want = Math.atan2(dx, dz);
        g.rotation.y += shortAng(g.rotation.y, want) * Math.min(1, dt * 4);
        if (p.char) {
          p.char.update(dt);
          if (p.wave && p.arm) {
            p.waveT += dt;
            // chỉ vẫy khi người chơi đủ gần (≤ 12 m) — xa thì hạ tay từ từ cho nhẹ
            const target = (dx * dx + dz * dz < 144) ? 1 : 0;
            p.waveK += (target - p.waveK) * Math.min(1, dt * 3);
            const k = p.waveK * Math.min(1, p.waveT / 0.4);
            p.arm.rotation.z = -(2.05 + 0.4 * Math.sin(p.waveT * 6.5)) * k;
            p.arm.rotation.x = -0.25 * k;
          }
        }
        return;
      }
      if (p.st === 'toBike') {
        p.t += dt;
        if (v && (Math.hypot(v.group.position.x - p.bp.x, v.group.position.z - p.bp.z) > 7
          || (v.state && v.state.speed > 4))) { giveUp(p); return; }
        const dx = p.bp.x - g.position.x, dz = p.bp.z - g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.22 && p.t < 6) {
          const sp = Math.min(1.5 * dt, d);
          g.position.x += (dx / d) * sp;
          g.position.z += (dz / d) * sp;
          g.position.y = gyAt(g.position.x, g.position.z);
          g.rotation.y += shortAng(g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
          if (p.char) { p.char.setSpeed(1.4); p.char.update(dt); }
        } else {
          p.st = 'climb'; p.t = 0;
          p.from = { x: g.position.x, y: g.position.y, z: g.position.z };
        }
        return;
      }
      if (p.st === 'climb') {
        p.t += dt;
        if (!v || !vBodyOf(v)) { giveUp(p); return; }
        const vb = vBodyOf(v);
        if (Math.hypot(v.group.position.x - g.position.x, v.group.position.z - g.position.z) > 5) { giveUp(p); return; }
        const sl = paxSeatLocalOf(p);
        vb.updateWorldMatrix(true, false);
        vb.localToWorld(_v3.set(sl.x, sl.y, sl.z));
        const u = Math.min(1, p.t / p.climbT);
        if (u < 1) {
          const e = u * u * (3 - 2 * u);                       // smoothstep
          g.position.x = p.from.x + (_v3.x - p.from.x) * e;
          g.position.z = p.from.z + (_v3.z - p.from.z) * e;
          g.position.y = p.from.y + (_v3.y - p.from.y) * e + Math.sin(Math.PI * u) * 0.3;
          g.rotation.y += shortAng(g.rotation.y, v.group.rotation.y) * Math.min(1, dt * 6);
          if (p.char) {
            if (u > 0.5 && p.char.pose !== 'drive') p.char.setPose('drive', 0.4);
            p.char.update(dt);
          }
        } else {
          p.body = vb; p.veh = v;
          vb.add(g);
          g.position.set(sl.x, sl.y, sl.z);
          g.rotation.set(0, 0, 0);
          p.st = 'seat'; p.t = 0; p.offT = 0;
          p.bust0 = (ctx.police && ctx.police.bustedCount) || 0;
          if (p.char) { p.char.setPose('drive', 0); p.char.setSpeed(v.state ? v.state.speed : 0); p.char.update(dt); }
          const cb = p.onSeated; p.onSeated = null;
          if (cb) { try { cb(p); } catch (e) { /* mission cb lỗi không giết vòng pax */ } }
        }
        return;
      }
      if (p.st === 'seat') {
        // rời xe khi: chết / bị bắt / xuống xe quá lâu — không để sót người trên yên
        if (pDead()) { p.alight({}); p.lostT = 0.01; return; }
        if (ctx.police && ((ctx.police.bustedCount || 0) > p.bust0)) { p.alight({}); return; }
        const vv = pst().vehicle;
        if (!vv || !vBodyOf(vv)) { p.alight({}); return; }
        if (vv !== p.veh) {
          // người chơi đổi xe giữa chừng: pax chuyển thẳng sang xe mới (hiếm gặp, im lặng)
          p.body = vBodyOf(vv); p.veh = vv;
          p.body.add(g);
          const sl = paxSeatLocalOf(p);
          g.position.set(sl.x, sl.y, sl.z);
          g.rotation.set(0, 0, 0);
        }
        if (onScooter()) p.offT = Math.max(0, p.offT - dt * 2);
        else {
          p.offT += dt;
          if (p.offT > p.offMax) { p.alight({}); return; }
        }
        if (p.char) { p.char.setSpeed(vv.state ? vv.state.speed : 0); p.char.update(dt); }
        return;
      }
      if (p.st === 'off') {
        p.t += dt;
        const dx = p.offTo.x - g.position.x, dz = p.offTo.z - g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.15 && p.t < 3) {
          const sp = Math.min(1.3 * dt, d);
          g.position.x += (dx / d) * sp;
          g.position.z += (dz / d) * sp;
          g.position.y = gyAt(g.position.x, g.position.z);
          g.rotation.y += shortAng(g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
          if (p.char) { p.char.setSpeed(1.3); p.char.update(dt); }
          else if (!p.custom) { /* primitive: trượt nhẹ, chấp nhận */ }
          else g.position.y += Math.abs(Math.sin(p.t * 9)) * 0.12;   // chó hộp: nhảy tưng
        } else {
          p.st = 'idle';                                             // đã tới lề: đứng yên vĩnh viễn
          if (p.char) p.char.setPose('stand', 0.3);
          const cb = p.after; p.after = null;
          if (cb) { try { cb(p); } catch (e) { /* cb mission lỗi không chặn pax */ } }
        }
        return;
      }
      if (p.st === 'home') {                                         // giveUp: quay về điểm đón
        p.t += dt;
        const dx = p.offTo.x - g.position.x, dz = p.offTo.z - g.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.2 && p.t < 12) {
          const sp = Math.min(1.4 * dt, d);
          g.position.x += (dx / d) * sp;
          g.position.z += (dz / d) * sp;
          g.position.y = gyAt(g.position.x, g.position.z);
          g.rotation.y += shortAng(g.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
          if (p.char) { p.char.setSpeed(1.4); p.char.update(dt); }
        } else {
          if (d > 0.2) g.position.set(p.home.x, gyAt(p.home.x, p.home.z), p.home.z);  // quá lâu: về đúng điểm
          p.st = 'wait'; p.t = 0;
          if (p.char) p.char.setPose('stand', 0.3);
        }
        return;
      }
    };
    paxes.push(p);
    return p;
  }
  function giveUp(p) {
    // xe bỏ chạy giữa lúc khách đang tới/trèo: khách quay bộ về điểm đón (home) vẫy lại,
    // nhiệm vụ giữ nguyên — cổng đón trong mission tự kích hoạt lại khi khách về đến nơi.
    p.grp.position.y = gyAt(p.grp.position.x, p.grp.position.z);     // climb giữa không trung: đáp xuống đất
    p.st = 'home'; p.t = 0;
    p.offTo = { x: p.home.x, z: p.home.z };
    if (p.char) p.char.setPose('walk', 0.2);
  }
  function paxStep(dt) {
    for (let i = paxes.length - 1; i >= 0; i--) {
      const p = paxes[i];
      try { p.tick(dt); } catch (e) { p.dispose(); }   // lỗi một khách không giết story loop
    }
  }

  // Boxes only for the moment before the real model has loaded (or if it fails to).
  function makeParkedScooter(color, kind) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 1.7),
      new THREE.MeshLambertMaterial({ color }));
    body.position.y = 0.55;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.72),
      new THREE.MeshLambertMaterial({ color: 0x23252b }));
    seat.position.set(0, 0.86, -0.18);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.07, 0.07),
      new THREE.MeshLambertMaterial({ color: 0x8a8f99 }));
    bar.position.set(0, 1.02, 0.62);
    const wg = new THREE.CylinderGeometry(0.28, 0.28, 0.12, 12);
    const wm = new THREE.MeshLambertMaterial({ color: 0x17181c });
    const w1 = new THREE.Mesh(wg, wm); w1.rotation.z = Math.PI / 2; w1.position.set(0, 0.28, 0.78);
    const w2 = new THREE.Mesh(wg, wm); w2.rotation.z = Math.PI / 2; w2.position.set(0, 0.28, -0.8);
    g.add(body, seat, bar, w1, w2);
    if (hasDom) upgradeScooter(THREE, g, kind || 'wave', { color });
    return g;
  }

  function makePoliceCar() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 4.2),
      new THREE.MeshLambertMaterial({ color: 0xe8e8e8 }));
    body.position.y = 0.7;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2.0),
      new THREE.MeshLambertMaterial({ color: KIT.police }));
    cab.position.set(0, 1.25, -0.2);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.22, 4.24),
      new THREE.MeshLambertMaterial({ color: KIT.police }));
    stripe.position.y = 0.72;
    const lightMat = new THREE.MeshBasicMaterial({ color: 0x3a6bff, transparent: true, opacity: 0.9 });
    const beaconL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.3), lightMat);
    beaconL.position.set(0, 1.62, -0.2);
    g.add(body, cab, stripe, beaconL);
    g.userData.flash = lightMat;
    return g;
  }

  // ---------------- DOM UI ----------------
  // Vị trí: panel nhiệm vụ GÓC DƯỚI TRÁI (trên cần cảm ứng nếu có), hộp thoại giữa-dưới
  // (cao hơn #sh-mission ở bottom:16px), intro/card phủ toàn màn hình. Không đụng HUD chính.
  const el = {};
  let domBuilt = false;
  let cueT = 0, cueMax = 0; // K.cue: đồng hồ hiệu lệnh nhịp
  // ready: start() đã chạy. update() dùng cờ này thay domBuilt để smoke test headless
  // (không DOM) vẫn step được nhiệm vụ; trong game thật hành vi y hệt domBuilt.
  let ready = false;
  function elH(tag, cls, parent, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    if (parent) parent.appendChild(n);
    return n;
  }
  function buildDom() {
    if (domBuilt || !hasDom) return;
    domBuilt = true;
    const st = document.createElement('style');
    st.textContent = [
      // item 3 (2026-12-22): z-index 21 -> 46 and appended to <body> (see
      // buildDom) so the radio station card (fixed bottom-left, z-index 45)
      // never covers the panel — the story panel IS the one objective board
      // while a mission runs; it must stay readable. #ui is a fixed-position
      // stacking context: a z-index inside it loses to the card regardless.
      '#st-panel{position:fixed;left:12px;bottom:16px;max-width:320px;z-index:46;',
      '  padding:9px 13px 10px;border-radius:11px;background:rgba(10,12,20,.82);',
      '  border:1px solid rgba(255,209,102,.4);color:#fff;font:500 12.5px system-ui;pointer-events:none;display:none}',
      '@media (pointer:coarse){#st-panel{bottom:176px}}',
      // VIEC code83 mục 1: 50_hud docks this board under the top-left cluster
      // (LOI #57) once its throttle allows, and phone.js shrinks the docked
      // phone on short screens. Until the dock lands (or if it is late), the
      // CSS corner must still sit ABOVE the docked phone, never under it.
      '@media (min-height:701px){#st-panel{bottom:250px}}',
      '@media (max-height:700px){',
      '  #st-panel{bottom:172px}',
      '  #st-panel{max-width:300px;padding:6px 10px 7px;font:500 11px/1.25 system-ui}',
      '  #st-p-title{font-size:11.5px}',
      '  #st-p-obj{font-size:11px;line-height:1.25}',
      '  #st-p-prog{font-size:10.5px;margin-top:4px}',
      '  #st-p-bar{margin-top:4px}',
      '}',
      'body.mm-open #st-panel,body.st-ask #st-panel{visibility:hidden!important}',
      '#st-p-title{font-weight:900;color:#ffd166;font-size:12.5px;letter-spacing:.4px}',
      '#st-p-obj{margin-top:3px;font-size:12.5px;line-height:1.35}',
      '#st-p-prog{margin-top:6px;font-size:11.5px;opacity:.92}',
      '#st-p-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.14);margin-top:5px;overflow:hidden;display:none}',
      '#st-p-fill{height:100%;width:0%;border-radius:3px;background:linear-gradient(90deg,#ffd166,#ff4d6d)}',
      // mũi tên chỉ hướng người phát nhiệm vụ ở mép màn hình + khoảng cách (khi ở xa)
      '#st-arrow{position:absolute;left:0;top:0;width:0;height:0;z-index:20;display:none;pointer-events:none}',
      '#st-a-g{position:absolute;left:-12px;top:-12px;width:24px;height:24px;transform-origin:12px 12px;',
      '  filter:drop-shadow(0 1px 2px rgba(0,0,0,.9))}',
      '#st-a-t{position:absolute;left:-60px;top:14px;width:120px;text-align:center;white-space:nowrap;',
      '  font:800 11.5px system-ui;color:#ffd166;text-shadow:0 1px 2px #000,0 0 5px #000}',
      '#st-prompt{position:absolute;left:50%;bottom:104px;transform:translateX(-50%);z-index:22;display:none;',
      '  padding:7px 15px;border-radius:9px;background:rgba(8,14,30,.88);border:1px solid rgba(255,209,102,.55);',
      '  color:#ffd166;font:800 13.5px system-ui;text-shadow:0 1px 2px #000;pointer-events:none;text-align:center}',
      '#st-prompt small{display:block;color:#cfd6e4;font-weight:600;font-size:11px;margin-top:2px}',
      '#st-dlg{position:absolute;left:50%;bottom:150px;transform:translateX(-50%);z-index:23;display:none;',
      '  width:min(660px,92vw);padding:12px 16px 11px;border-radius:12px;background:rgba(9,11,19,.93);',
      '  border:1px solid rgba(255,209,102,.5);color:#f2ead8;font:500 14.5px system-ui;cursor:pointer}',
      '#st-d-sp{font-weight:900;color:#ffd166;font-size:13px;margin-bottom:3px}',
      '#st-d-tx{line-height:1.45;min-height:20px;white-space:pre-wrap}',
      '#st-d-ch{margin-top:8px;display:none;flex-direction:column;gap:5px}',
      '.st-opt{padding:6px 10px;border-radius:8px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18);',
      '  font-size:13px;cursor:pointer;color:#fff}',
      '.st-opt:hover{background:rgba(255,209,102,.18);border-color:#ffd166}',
      '.st-opt b{color:#ffd166}',
      '#st-d-hint{margin-top:7px;text-align:right;font-size:11px;opacity:.6}',
      '#st-intro{position:absolute;inset:0;z-index:60;display:none;align-items:center;justify-content:center;',
      '  flex-direction:column;background:radial-gradient(120% 100% at 50% 20%,#10131c 0%,#05070c 70%);',
      '  color:#e8e2d2;transition:opacity .7s;cursor:pointer;pointer-events:none}',
      '#st-in-place{font:700 13px system-ui;letter-spacing:3px;color:#8b93a5;margin-bottom:26px}',
      '#st-in-sp{font:900 17px system-ui;color:#ffd166;margin-bottom:8px;min-height:22px}',
      '#st-in-tx{font:600 21px system-ui;max-width:640px;text-align:center;line-height:1.5;min-height:64px;',
      '  text-shadow:0 2px 8px #000;white-space:pre-wrap}',
      '#st-in-hint{margin-top:34px;font:600 12px system-ui;opacity:.55}',
      '#st-card{position:absolute;inset:0;z-index:59;display:none;align-items:center;justify-content:center;',
      '  flex-direction:column;background:rgba(4,6,12,.9);transition:opacity .6s;cursor:pointer;text-align:center;pointer-events:none}',
      '#st-c-ti{font:900 clamp(26px,4.4vw,40px) system-ui;color:#ffd166;letter-spacing:1px;',
      '  text-shadow:0 3px 0 #a8322a,0 8px 26px rgba(255,77,109,.4)}',
      '#st-c-qu{margin-top:16px;font:600 italic 16px system-ui;color:#dfe6f2;max-width:560px;line-height:1.5}',
      '#st-c-hint{margin-top:30px;font:600 12px system-ui;color:#8b93a5}',
      // hiệu lệnh nhịp game cỡ lớn giữa màn hình (K.cue) — chữ nhỏ ở góc không đủ thấy nhịp
      '#st-cue{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);z-index:24;display:none;',
      '  pointer-events:none;text-align:center;font:900 clamp(30px,6vw,64px) system-ui;letter-spacing:2px;',
      '  text-shadow:0 2px 0 rgba(0,0,0,.85),0 0 28px currentColor}',
      '#st-cue small{display:block;font:800 clamp(12px,1.6vw,17px) system-ui;letter-spacing:4px;opacity:.82;margin-top:6px}',
      // LOI #40: mark trên đích khi trong khung nhìn — tên + số mét
      '#st-dest{position:absolute;z-index:22;display:none;pointer-events:none;transform:translate(-50%,-100%);',
      '  text-align:center;font:800 13px system-ui;color:#fff;white-space:nowrap;',
      '  text-shadow:0 1px 3px #000,0 0 10px rgba(0,0,0,.8)}',
      '#st-dest b{display:block;color:#ffd166;font-size:14px}',
      '#st-dest span{display:block;font-size:11.5px;opacity:.92}',
    ].join('\n');
    document.head.appendChild(st);
    const root = document.getElementById('ui') || document.body;
    // panel nhiệm vụ (dưới-trái) — on <body>, not #ui: item 3 (2026-12-22),
    // the panel must compete with the radio card (z 45) in the root stacking
    // context, which a child of #ui can never do.
    el.panel = elH('div', null, document.body); el.panel.id = 'st-panel';
    el.pTitle = elH('div', null, el.panel, ''); el.pTitle.id = 'st-p-title';
    el.pObj = elH('div', null, el.panel, ''); el.pObj.id = 'st-p-obj';
    el.pProg = elH('div', null, el.panel, ''); el.pProg.id = 'st-p-prog';
    el.pBar = elH('div', null, el.panel); el.pBar.id = 'st-p-bar';
    el.pFill = elH('div', null, el.pBar); el.pFill.id = 'st-p-fill';
    // prompt tương tác
    el.prompt = elH('div', null, root, ''); el.prompt.id = 'st-prompt';
    // mũi tên mép màn hình (chỉ hướng người phát nhiệm vụ khi ở xa)
    el.arrow = elH('div', null, root,
      '<div id="st-a-g"><svg width="24" height="24" viewBox="0 0 24 24">' +
      '<path d="M12 1 L22 22 L12 17 L2 22 Z" fill="#ffd166" stroke="#0a0c14" stroke-width="1.6"/></svg></div>' +
      '<div id="st-a-t"></div>'); el.arrow.id = 'st-arrow';
    el.aG = el.arrow.querySelector('#st-a-g');
    el.aT = el.arrow.querySelector('#st-a-t');
    // LOI #40: mark tên + khoảng cách trên đích khi đích nằm trong khung nhìn
    el.dest = elH('div', null, root, '<b id="st-d-n"></b><span id="st-d-m"></span>'); el.dest.id = 'st-dest';
    el.dN = el.dest.querySelector('#st-d-n');
    el.dM = el.dest.querySelector('#st-d-m');
    // hộp thoại
    el.dlg = elH('div', null, root); el.dlg.id = 'st-dlg';
    el.dSp = elH('div', null, el.dlg, ''); el.dSp.id = 'st-d-sp';
    el.dTx = elH('div', null, el.dlg, ''); el.dTx.id = 'st-d-tx';
    el.dCh = elH('div', null, el.dlg); el.dCh.id = 'st-d-ch';
    el.dHint = elH('div', null, el.dlg, 'Enter ▸'); el.dHint.id = 'st-d-hint';
    el.dlg.addEventListener('click', () => dlgAdvance());
    // intro nhà tù
    el.intro = elH('div', null, root); el.intro.id = 'st-intro';
    elH('div', null, el.intro, INTRO.place.vi).id = 'st-in-place';
    el.inSp = elH('div', null, el.intro, ''); el.inSp.id = 'st-in-sp';
    el.inTx = elH('div', null, el.intro, ''); el.inTx.id = 'st-in-tx';
    elH('div', null, el.intro, 'Enter ▸ tiếp · Esc bỏ qua').id = 'st-in-hint';
    el.intro.addEventListener('click', () => introAdvance());
    // thẻ chương
    el.card = elH('div', null, root); el.card.id = 'st-card';
    el.cTi = elH('div', null, el.card, ''); el.cTi.id = 'st-c-ti';
    el.cQu = elH('div', null, el.card, ''); el.cQu.id = 'st-c-qu';
    elH('div', null, el.card, 'Enter ▸').id = 'st-c-hint';
    el.card.addEventListener('click', () => closeCard());
    // hiệu lệnh nhịp (K.cue): chữ lớn giữa màn hình, tự ẩn khi hết giờ hoặc nhiệm vụ kết
    el.cue = elH('div', null, root); el.cue.id = 'st-cue';
  }

  // ---------------- intro nhà tù (lần đầu started) ----------------
  let intro = null;         // { i, chars, full }
  let cardTimer = 0;
  // NOTE: intro/card deliberately do NOT set state.paused — every other addon's key
  // handler bails while paused, so a boot-time pause would wedge shop/metro/phone/help
  // in headless tests. The intro is a visual overlay; the sim keeps running behind it.
  function runIntro() {
    if (!hasDom || phase !== 'idle') return;
    phase = 'intro';
    intro = { i: 0, chars: 0, full: '' };
    el.intro.style.display = 'flex';
    el.intro.style.opacity = '1';
    showIntroLine();
  }
  function showIntroLine() {
    const L = INTRO.lines[intro.i];
    intro.full = L.vi;
    intro.chars = 0;
    el.inSp.textContent = L.sp || '';
    if (ctx.voice) { ctx.voice.say(L.sp, L.vi); ctx.voice.prepareAll(INTRO.lines.slice(intro.i + 1)); }   // preload the rest of the intro
    el.inTx.textContent = '';
  }
  function introAdvance() {
    if (!intro) return;
    if (intro.chars < intro.full.length) { intro.chars = intro.full.length; el.inTx.textContent = intro.full; return; }
    intro.i++;
    if (intro.i >= INTRO.lines.length) endIntro();
    else showIntroLine();
  }
  function endIntro() {
    if (ctx.voice) ctx.voice.stop();
    save.introSeen = true; persist();
    if (el.intro) {
      el.intro.style.opacity = '0';
      setTimeout(() => { if (el.intro) el.intro.style.display = 'none'; }, 720);
    }
    intro = null;
    placePending = true;   // hết cảnh nhà tù: đặt người chơi gần người phát việc (~60 m)
    phase = 'idle';        // maybeCard có thể nâng lên 'card' nếu chương kế tiếp chưa hiện thẻ
    maybeCard();
  }
  function skipIntro() {
    save.introSeen = true; persist();
    if (el.intro) { el.intro.style.display = 'none'; el.intro.style.opacity = '1'; }
    intro = null;
    placePending = true;   // bỏ qua intro: vẫn đặt gần người phát việc như trên
    phase = 'idle';
  }

  // ---------------- thẻ chương (title + quote) ----------------
  // Hiện khi người chơi VÀO chương mới: nhiệm vụ kế tiếp thuộc chương chưa hiện
  // (save.cardSeen). Chương đã hiện rồi thì bỏ qua — chơi lại không bị chặn lại thẻ cũ.
  function maybeCard() {
    const m = nextMission();
    if (!m) return;
    const ch = chapterOf(m);
    if (!ch) return;
    if (save.cardSeen.indexOf(ch.id) >= 0) return;
    save.cardSeen.push(ch.id); persist();
    showCard(ch);
  }
  function showCard(ch) {
    phase = 'card';
    if (!hasDom) { // headless: không UI, bỏ qua thẻ
      phase = 'idle';
      return;
    }
    el.cTi.textContent = plainTitle(ch.title);
    el.cQu.textContent = '“' + ch.quote + '”';
    el.card.style.display = 'flex';
    el.card.style.opacity = '1';
    cardTimer = 6.5; // tự đóng sau 6.5s nếu người chơi không bấm
  }
  function hideCardDom() {
    if (!el.card) return;
    el.card.style.opacity = '0';
    setTimeout(() => { if (el.card) el.card.style.display = 'none'; el.card.style.opacity = '1'; }, 620);
  }
  function closeCard() {
    if (phase !== 'card') return;
    hideCardDom();
    phase = 'idle';
  }

  // ---------------- hộp thoại (giver / nhiệm vụ / lựa chọn) ----------------
  // dlg = { lines, i, chars, full, choices, onDone, after, closable, wasPaused }
  let dlg = null;
  // lần thoại cuối cùng đã mở (bản sao nông) — để smoke test headless đọc được
  // nội dung thoại thắng/thua (debug.info().lastTalk), không đụng đường render.
  let lastTalk = null;
  function openTalk(lines, opts) {
    opts = opts || {};
    if (Array.isArray(lines) && lines.length > 1) { const l2 = lines.filter((l) => !(l && l.vi === '')); if (l2.length) lines = l2; }   // a line emptied in the text sheet is skipped
    lastTalk = Array.isArray(lines) ? lines.slice() : [];
    if (!hasDom) { // headless: chạy thẳng callback
      if (opts.after) opts.after();
      return;
    }
    if (dlg) dlgClose(true);
    // fix 2026-12-27 (code62): talk mở đè khi đang hiện thẻ chương (grap_tut/sidejobs
    // không coi 'card' là busy) → trước đây thẻ kẹt vĩnh viễn vì closeCard chỉ chạy
    // khi phase==='card'. Ẩn thẻ ngay tại đây.
    if (phase === 'card') hideCardDom();
    dlg = {
      lines: lines || [], i: 0, chars: 0, full: '',
      choices: opts.choices || null, onPick: opts.onPick || null,
      after: opts.after || null, cancel: opts.cancel || null, closable: !!opts.closable,
      title: opts.title || '', recap: !!opts.recap,
      wasPaused: !!(ctx.state && ctx.state.paused), t0: performance.now(),
    };
    if (ctx.state) ctx.state.paused = true;
    phase = 'talk';
    el.dlg.style.display = 'block';
    el.dCh.style.display = 'none';
    el.dCh.textContent = '';
    if (ctx.voice && ctx.voice.prepareAll) ctx.voice.prepareAll(lines);   // preload every line of this talk, not just the next
    showDlgLine();
  }
  function showDlgLine() {
    const L = dlg.lines[dlg.i] || { sp: '', vi: '' };
    dlg.full = L.vi != null ? L.vi : String(L);
    dlg.chars = 0;
    el.dTx.style.whiteSpace = '';
    el.dSp.textContent = L.sp || '';
    el.dSp.style.display = L.sp ? 'block' : 'none';
    el.dTx.textContent = '';
    dlgHint();
    if (ctx.voice) { ctx.voice.say(L.sp, dlg.full); const n = dlg.lines[dlg.i + 1]; if (n) ctx.voice.prepare(n.sp, n.vi); }
    if (ctx.talkLog) ctx.talkLog.add(L.sp, dlg.full, dlg.title);
  }
  function dlgHint() {
    el.dHint.textContent = (dlg.i > 0 ? '← câu trước   ' : '') + ((dlg.i < dlg.lines.length - 1 || !dlg.choices) ? 'Enter ▸' : '');
  }
  // ← : back to the previous line, shown whole at once
  function dlgBack() {
    if (!dlg || dlg.i <= 0 || el.dCh.style.display === 'flex') return;
    dlg.i--; showDlgLine(); dlg.chars = dlg.full.length; el.dTx.textContent = dlg.full;
  }
  function dlgAdvance() {
    if (!dlg) return;
    if (dlg.chars < dlg.full.length) { dlg.chars = dlg.full.length; el.dTx.textContent = dlg.full; return; }
    if (dlg.i < dlg.lines.length - 1) { dlg.i++; showDlgLine(); return; }
    if (dlg.choices) { showChoices(); return; }
    dlgClose(false);
  }
  // code46: một lựa chọn có thể bị khoá — hiện mờ, kèm lý do (c.why); bấm/phím vẫn
  // tới pickChoice nhưng bị từ chối + toast. Lock kiểu: c.offNeed = số (ví < số → khoá,
  // dùng cho def tĩnh) hoặc c.off = true/hàm kiểm tra.
  const choiceOff = (c) => {
    try {
      if (typeof c.offNeed === 'number' && purse() < c.offNeed) return true;
      return typeof c.off === 'function' ? !!c.off() : !!c.off;
    } catch (e) { return false; }
  };
  function showChoices() {
    el.dCh.textContent = '';
    el.dCh.style.display = 'flex';
    if (dlg.recap && dlg.lines.length > 1) {   // the question and what was said after it, together above the replies
      el.dSp.style.display = 'none';
      el.dTx.style.whiteSpace = 'pre-line';
      el.dTx.textContent = dlg.lines.map((l) => (l.sp ? l.sp + ': ' : '') + l.vi).join('\n');
    }
    dlg.choices.forEach((c, i) => {
      const off = choiceOff(c);
      const o = elH('div', 'st-opt', el.dCh, '<b>' + (i + 1) + '.</b> ' + esc(c.vi) + (off && c.why ? ' <span style="opacity:.85">— ' + esc(c.why) + '</span>' : ''));
      if (off) { o.style.opacity = '.45'; o.style.cursor = 'default'; }
      o.addEventListener('click', (ev) => { ev.stopPropagation(); pickChoice(i); });
    });
    el.dHint.textContent = 'Bấm 1–3 hoặc bấm vào câu muốn chọn';
    // the goal box would lie on top of the replies in a small window: out of the way until one is picked
    document.body.classList.add('st-ask');
  }
  function pickChoice(i) {
    if (!dlg || !dlg.choices || i < 0 || i >= dlg.choices.length) return;
    const c = dlg.choices[i];
    if (choiceOff(c)) { toast(c.why || 'Lựa chọn này chưa làm được.', '', '#ffb35c'); return; }
    const pick = dlg.onPick;
    dlgClose(true);
    if (ctx.talkLog) ctx.talkLog.add('Minh (chọn)', c.vi);
    if (pick) pick(c, i);
  }
  function dlgClose(silent, esc) {
    if (!dlg) return;
    const d = dlg;
    dlg = null;
    if (ctx.voice) ctx.voice.stop();
    if (el.dlg) el.dlg.style.display = 'none';
    document.body.classList.remove('st-ask');
    if (ctx.state) ctx.state.paused = d.wasPaused;
    if (phase === 'talk') phase = cur ? 'active' : 'idle';
    if (esc && d.cancel) { d.cancel(); return; }
    if (!silent && d.after) d.after();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ---------------- người phát nhiệm vụ (NPC + beacon + prompt) ----------------
  let giverDef = null;   // nhiệm vụ đang chờ ở giver
  let giverSpot = null;
  let giverNpc = null;
  let nearGiverNow = false;
  let placePending = false;  // hết intro nhà tù → đặt người chơi ~60 m quanh giver
  let placeDone = false;
  // LOI #40 item 3 + VIEC 2026-12-26: trước là kim cương vàng phát sáng; giờ là
  // nhãn "Tên !" trên đầu, CHỈ hiện khi gần ≤ 30 m (gặp người thì gọi thẳng tên).
  let giverMark = null, markT = 0;
  function makeGiverMark(name) {
    try { return makeTag(THREE, name || '?'); } catch (e) { return null; } // headless/no DOM
  }
  function removeGiver() {
    if (giverNpc) { dropProp(giverNpc); giverNpc = null; }
    giverMark = null;   // con của giverNpc — dropProp đã dispose theo traverse
    setBeacon([]);
    giverDef = null; giverSpot = null;
    nearGiverNow = false;
    if (el.prompt) el.prompt.style.display = 'none';
  }
  // spots snap to road nodes, the middle of a crossing: stand on the pavement beside it
  // somebody already sits here (street vendors use the same kerb search and get the same point)
  const seatTaken = (x, z) => !!(ctx.sidejobs && ctx.sidejobs.seats && ctx.sidejobs.seats().some((v) => Math.hypot(v.x - x, v.z - z) < 2.6));
  // inside (or hugging the wall of) a house: nobody can reach a person standing there
  const indoors = (x, z) => {
    const q = ctx.city && ctx.city.colliders && ctx.city.colliders.query ? ctx.city.colliders.query(x, z, 0.6) : null;
    return !!q && q.some((o) => o.vis !== 0 && !o.prop && Math.min(o.maxx - o.minx, o.maxz - o.minz) > 1.2
      && x > o.minx - 0.3 && x < o.maxx + 0.3 && z > o.minz - 0.3 && z < o.maxz + 0.3);
  };
  function kerb(p) {
    const c = ctx.city || {};
    if (!p || typeof c.offRoad !== 'function' || (c.offRoad(p.x, p.z) > 0.8 && !seatTaken(p.x, p.z) && !indoors(p.x, p.z))) return p;
    for (let r = 3; r <= 11; r += 0.5) for (let k = 0; k < 16; k++) {
      const x = p.x + Math.cos((k + 0.5) * Math.PI / 8) * r, z = p.z + Math.sin((k + 0.5) * Math.PI / 8) * r;
      if (c.offRoad(x, z) < 1.6 || (c.waterAt && c.waterAt(x, z)) || seatTaken(x, z)) continue;
      const near = c.colliders && c.colliders.query ? c.colliders.query(x, z, 0.8) : null;
      if (near && near.length) continue;
      return Object.assign({}, p, { x, z });
    }
    return p;
  }
  function ensureGiver() {
    // hook goat (ch2m9): khi camera điện ảnh của cảnh còn tại bàn (kể cả 2.5 s outro
    // sau thoại thắng/thua) thì chưa đặt lại người phát/beacon — nếu không nó bật vào
    // đúng khung hình điện ảnh ngay lúc hộp thoại đóng (vệt vàng rửa khung, xem
    // tools/studio/goat_test.py goat_lose_fall). Hết outro → freeCam.goat mất → đặt lại bình thường.
    if (ctx.freeCam && ctx.freeCam.goat) return;
    const def = nextMission();
    // fix(v1-beacon): bo dieu kien '|| beacons.length' — truoc sua, khi phase !== 'idle'
    // ensureGiver() goi removeGiver() => setBeacon([]) xoa beacon nhiem vu moi frame ngay
    // sau khi mission set (bread stop 0xffb347 bien mat, probe: BREAD_NO_BEACON i=0).
    if (!def || phase !== 'idle' || pDead()) { if (giverDef) removeGiver(); return; }
    if (giverDef === def) return;
    removeGiver();
    giverDef = def;
    giverSpot = kerb(resolveSpot(def.giver.spot));
    giverNpc = makeNpc(KIT.shirt[def.num % KIT.shirt.length], def.type === 'taxi_map', def.giver.short || def.giver.name);
    cast.waver(giverNpc);
    addProp(giverNpc, giverSpot.x, giverSpot.z);
    giverNpc.rotation.y = Math.atan2(px() - giverSpot.x, pz() - giverSpot.z);
    giverMark = makeGiverMark(def.giver.short || def.giver.name);
    if (giverMark) giverNpc.add(giverMark);
    setBeacon([{ x: giverSpot.x, z: giverSpot.z, color: KIT.uiGold, h: 22, label: 'Gặp ' + (def.giver.short || def.giver.name) }]);
  }
  function promptTick() {
    if (phase !== 'idle' || !giverDef || !giverSpot || !hasDom) {
      nearGiverNow = false;
      if (el.prompt) el.prompt.style.display = 'none';
      return;
    }
    const d = dist(giverSpot.x, giverSpot.z);
    // On foot only — riding past the giver must not steal Q from radio.js (station cycling).
    nearGiverNow = d < 13 && !!pst().onFoot && !pDead();
    if (nearGiverNow) {
      const g = giverDef.giver;
      el.prompt.innerHTML = '<b>[Q]</b> Nói chuyện — ' + esc(g.name) +
        '<small>' + esc(ctx.state && ctx.state.lang === 'en' ? g.where.en : g.where.vi) + '</small>' +
        ((giverDef.need || giverDef.cost) ? '<small>Cần có ' + dong(giverDef.need || giverDef.cost) + '</small>' : '');
      el.prompt.style.display = 'block';
    } else if (onScooter() && !pDead() && d < 15 && pSpd() < 2) {
      // fix(v1-ux Q5-1): trước đây prompt chỉ hiện khi đi bộ (onFoot), nên người chơi
      // đang cưỡi xe cạnh người phát nhiệm vụ chẳng thấy gì và không biết phải bấm E
      // xuống xe để nói chuyện. Giờ: trên xe + gần giver + gần dừng (<2 m/s) →
      // prompt "[E] Xuống xe để nói chuyện". nearGiverNow vẫn false nên phím Q
      // vẫn thuộc về radio.js (chuyển đài khi đang lái xe) như cũ.
      const g = giverDef.giver;
      const en = !!(ctx.state && ctx.state.lang === 'en');
      el.prompt.innerHTML = '<b>[E]</b> ' + (en ? 'Dismount to talk — ' : 'Xuống xe để nói chuyện — ') +
        esc(g.name) + '<small>' + esc(en ? g.where.en : g.where.vi) + '</small>';
      el.prompt.style.display = 'block';
    } else el.prompt.style.display = 'none';
  }
  // code46 VIEC#2: trước khi nhận việc mà đói lả / sắp hết xăng — nhắc MỘT dòng toast,
  // không chặn (trừ need tiền đã chặn ở talkToGiver bên dưới).
  function finWarn() {
    const parts = [];
    try {
      const L = ctx.addons && ctx.addons.find((a) => a.id === 'life');
      if (L && L.debug && L.debug.stats && L.debug.stats.fed <= 20) parts.push('Bụng đói');
      let F = ctx.fuel;   // code46: fuel.js không gắn ctx.fuel — tìm trong ctx.addons
      if (!F) F = (ctx.addons || []).find((a) => a && a.id === 'fuel');
      const s = pst();
      const v = onScooter() ? s.vehicle : (ctx.startVehicle || null);   // xe sẽ dùng: đang cưỡi, hoặc xe mình
      if (F && v && F.fuelOf(v) < 1) parts.push('xăng cạn');
    } catch (e) { /* guard */ }
    if (!parts.length) return;
    toast(parts.join(', ') + ' mà đòi làm việc lớn à? Bấm L xem mục Tài chính.', '', '#ffb35c');
  }
  function talkToGiver() {
    if (!giverDef) return;
    const def = giverDef;
    // hard closing gate (GATES in story_pay.js): past the closing hour the giver turns
    // Minh away — no fee, no mission. Only when the world clock exists (smoke fakes lack dayT).
    const gt = GATES[def.id], s = ctx.state;
    if (gt && s && typeof s.dayT === 'number' && (6 + s.dayT * 24) % 24 >= gt.after) {
      openTalk([
        { sp: gt.sp, vi: gt.vi },
        { sp: '', vi: 'Nhận ghi đến 18:15, 18:30 ra số.' },
      ], { after: () => {}, cancel: () => {} });
      return;
    }
    // a job that costs money (treating the table, a bet, a gift) needs the money first
    const need = def.need || def.cost || 0;
    if (need > purse()) {
      const put = (t) => t.replace('{M}', purse() > 0 ? dong(purse()) : 'mỗi không khí').replace('{N}', dong(need));
      openTalk([
        { sp: def.needLine.sp, vi: put(def.needLine.vi) },
        { sp: '', vi: 'Cần có ' + dong(need) + ' mới làm được việc này. Bấm L xem mục Tài chính rồi quay lại nhé.' },
        { sp: '', vi: 'Hết tiền? Bấm I, mở Grap chạy vài đơn.' },
      ], { after: () => {}, cancel: () => {} });
      return;
    }
    finWarn();   // code46: đói lả / xăng cạn → nhắc một dòng, không chặn
    removeGiver();
    openTalk(def.intro, { title: api.titleOf(def.id), after: () => {
      if (def.fee) { addMoneyGuard(-def.fee); }   // silent up-front payment, no toast
      startMission(def);
    }, cancel: () => {} });   // Esc = not now: the giver stays
  }

  // ---------------- tìm người phát việc (bug 2026-12-11: "không tìm thấy Cô Lụa") ----
  // (a) marker kim cương vàng trên minimap + bản đồ lớn (cơ chế addMapLayer của HUD,
  //     cùng cách 40_missions.js markers() được vẽ), (b) mũi tên mép màn hình + khoảng
  //     cách khi ở xa, (c) dòng mục tiêu HUD, (d) sau cảnh nhà tù đặt người chơi ~60 m.
  function giverObjLine() {
    if (!giverDef || !giverDef.giver) return '';
    const g = giverDef.giver;
    const en = !!(ctx.state && ctx.state.lang === 'en');
    let line = (en ? g.objEn : g.objVi) ||
      ((en ? 'Find ' : 'Tìm ') + g.name + ' — ' + (en ? g.where.en : g.where.vi) +
        (en ? ' (Q to talk)' : ' (Q để nói chuyện)'));
    // fix(v1-ux Q5-1): khi đang cưỡi xe, dòng mục tiêu phải nhắc cả cách xuống xe
    // (trước chỉ ghi "(Q để nói chuyện)" — Q không hoạt động khi đang lái).
    if (onScooter() && dist(giverSpot ? giverSpot.x : 1e9, giverSpot ? giverSpot.z : 1e9) < 60) {
      line += en ? ' · on bike: press E to dismount' : ' · đang trên xe: bấm E xuống xe';
    }
    return line;
  }
  // khoảng cách tới nút đường gần nhất (0 nếu đồ thị không có → không chặn đặt chỗ)
  function roadDist(x, z) {
    const city = ctx.city || {}, R = city.roads;
    if (!R || !R.nodes || !R.nodes.length || typeof R.nearest !== 'function') return 0;
    try {
      const nr = R.nearest(x, z);
      const n = nr && (typeof nr.node === 'number' ? R.nodes[nr.node] : nr.node);
      if (!n || typeof n.x !== 'number') return 0;
      return Math.hypot(n.x - x, n.z - z);
    } catch (e) { return 0; }
  }
  // đặt người chơi ~60 m quanh giver, hướng mặt về giver; ưu tiên điểm khô + gần đường
  function placeNearGiver(g0, near) {
    placePending = false;
    placeDone = true;
    const g = g0 || giverSpot, R = near || 60;
    if (!g || pDead() || !ctx.player || typeof ctx.player.teleport !== 'function') return;
    if (dist(g.x, g.z) < R) return;   // đã đủ gần
    const city = ctx.city || {};
    const wet = (x, z) => { try { return !!(city.waterAt && city.waterAt(x, z)); } catch (e) { return false; } };
    let any = null, onRoad = null;
    for (let i = 0; i < 24 && !onRoad; i++) {
      const a = (i / 24) * Math.PI * 2;
      const x = g.x + Math.sin(a) * R, z = g.z + Math.cos(a) * R;
      if (wet(x, z)) continue;
      if (!any) any = { x, z };
      if (roadDist(x, z) <= 14) onRoad = { x, z };
    }
    const p = onRoad || any;
    if (!p) return;
    const hd = Math.atan2(g.x - p.x, g.z - p.z);
    ctx.player.teleport(p.x, p.z, hd);
    // The own bike comes along: left behind, the first "press E" of a new player
    // was somebody else's bike and three stars.
    const sv = ctx.startVehicle;
    if (sv && sv.state && dist(sv.state.x, sv.state.z) > 12) {
      for (let k = 0; k < 24; k++) {
        const r = 1.7 + (k >> 3) * 0.8, a = hd + Math.PI / 2 + (k % 8) * Math.PI / 4;
        const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
        if (wet(x, z)) continue;
        const hit = city.colliders && city.colliders.query ? city.colliders.query(x, z, 1.1) : [];
        if (hit.some((o) => x > o.minx - 0.9 && x < o.maxx + 0.9 && z > o.minz - 0.9 && z < o.maxz + 0.9)) continue;
        const v = sv.state;
        v.x = x; v.z = z; v.heading = hd; v.vx = v.vz = v.speed = 0;
        if (city.groundY) v.y = city.groundY(x, z) || 0;
        break;
      }
    }
    // On foot camera.yaw NEVER follows state.heading (30_player.js:246 — auto-follow
    // chỉ khi đang lái xe); teleport chỉ snap vị trí, giữ yaw cũ → màn hình quay NGƯỢC
    // phía giver và mũi tên chỉ 180° sau. Snap luôn yaw + snap vị trí để người chơi
    // thấy Cô Lụa ngay sau cảnh phòng giam (đúng tinh thần bug "không tìm thấy Cô Lụa").
    const cam = ctx.player.camera;
    if (cam && typeof cam.yaw === 'number') { cam.yaw = hd; cam.snap = true; }
  }
  // marker giver trên minimap + bản đồ lớn (HUD gọi drawMapLayers cho cả hai)
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      if (phase !== 'idle' || !giverSpot) return;
      let [mx, my] = W2M(giverSpot.x, giverSpot.z);
      const pad = big ? 16 : 12;
      const cl = mx < pad || mx > S - pad || my < pad || my > S - pad;
      mx = clamp(mx, pad, S - pad); my = clamp(my, pad, S - pad);
      const r = big ? S / 70 : (cl ? 5 : 7);
      // VIEC code72: the giver suggestion is the LOWEST priority — when another job
      // owns the line + needle the diamond stays as a small faint dot (no line, no arrow)
      const win = isGuide('giver');
      g.globalAlpha = win ? 1 : 0.35;
      // VIEC code72: portrait-of-a-person badge instead of the plain diamond
      drawIcon(g, 'giver', mx, my, r, null, true);   // raw: single dynamic marker
      if (g.note) g.note(mx, my, r, 'Người giao nhiệm vụ');
      if (win && big && !destOn && giverDef && giverDef.giver) {   // name only while the giver wins
        const nm = giverDef.giver.short || giverDef.giver.name;
        g.font = '700 ' + Math.round(S / 55) + 'px system-ui';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.8)';
        g.strokeText(nm, mx + r + 4, my);
        g.fillStyle = '#ffd166';
        g.imp = true;   // code53 VIEC #1: mission giver keeps its name at 1x
        g.fillText(nm, mx + r + 4, my);
        g.imp = false;
      }
      g.globalAlpha = 1;
    });
  }
  // mũi tên mép màn hình: chỉ hướng + khoảng cách tới giver khi d > 45 m.
  // Toạ độ màn hình: forward camera = (sin yaw, cos yaw); screen-RIGHT = (-cos yaw, sin yaw)
  // (30_player.js di chuyển) → góc th = atan2(R, F), 0 = ngay trước mặt, dương = phải.
  // Canvas y dương xuống dưới → hướng vẽ = (sin th, -cos th); CSS rotate(+th) cùng chiều kim đồng hồ.
  // LOI #45: live rect of the top-left HUD chip column (.sh-tl — NGÀY/NÓNG/MÁU…
  // built in 50_hud.js), refreshed at most every 0.5 s: arrowTick runs every
  // frame and a getBoundingClientRect per frame would force layout on this box.
  let avRect = null, avAt = -1e9;
  function chipColRect() {
    const now = performance.now();
    if (now - avAt < 500) return avRect;
    avAt = now;
    const c = hasDom ? document.querySelector('.sh-tl') : null;
    const r = c ? c.getBoundingClientRect() : null;
    avRect = (r && r.width) ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null;
    return avRect;
  }
  // the other fixed boxes the edge marker must stay clear of (same 0.5 s cache rule)
  const EDGE_BOXES = ['sh-toasts', 'sh-toasts-corner', 'sh-mapwrap', 'sh-spdwrap', 'sh-feed', 'tp-tip', 'collect-pill', 'st-panel'];
  let ebRects = [], ebAt = -1e9;
  function edgeBoxes() {
    const now = performance.now();
    if (now - ebAt < 500) return ebRects;
    ebAt = now; ebRects = [];
    for (const id of EDGE_BOXES) {
      const n = document.getElementById(id);
      if (!n || (id.startsWith('sh-toasts') && !n.children.length)) continue;
      const r = visRect(n);
      if (r) ebRects.push(r);
    }
    return ebRects;
  }
  // VIEC code54 #5: "quay lại" only after facing >120° away from the way to
  // go for 1.5 s CONTINUOUSLY (was: instant at >132°, flipped ~15 times while
  // walking straight at the marker). backT = seconds the condition has held.
  const BACK_ANG = 2.0944, BACK_T = 1.5;
  let backT = 0, backOn = false;
  function showArrowTo(x, z, d, dt) {
    const dx = x - px(), dz = z - pz();
    const cam = ctx.player && ctx.player.camera;
    const yaw = cam && typeof cam.yaw === 'number' ? cam.yaw : (pst().heading || 0);
    const cfx = Math.sin(yaw), cfz = Math.cos(yaw);
    const F = dx * cfx + dz * cfz;        // thành phần trước mặt
    const R = -dx * cfz + dz * cfx;       // thành phần bên phải màn hình
    const th = Math.atan2(R, F);
    if (Math.abs(th) > BACK_ANG) backT += Math.min(dt || 0, 0.1); else { backT = 0; backOn = false; }
    if (backT >= BACK_T) backOn = true;
    const vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
    const m = 72;                          // lề mép màn hình
    const hw = Math.max(40, vw / 2 - m), hh = Math.max(40, vh / 2 - m);
    const sx = Math.sin(th), sy = -Math.cos(th);
    const t = Math.min(hw / Math.max(1e-6, Math.abs(sx)), hh / Math.max(1e-6, Math.abs(sy)));
    let X = vw / 2 + sx * t, Y = vh / 2 + sy * t;
    // LOI #45: the edge clamp knows nothing about the top-left HUD chip column,
    // so a giver in the top-left quadrant clamps the marker ONTO the chips
    // (R23 shots ch6m28/ch10m50: arrow + "70m" over the NÓNG row, probe q45
    // measured 4061/4101 px² pre-fix). Nudge out of the column along the
    // clamped edge instead of hiding — the direction hint survives; the column
    // rect is measured live (chipColRect, cached 0.5 s). Marker bbox ≈
    // (X±46, Y-12..Y+30): 24px rotated glyph + distance label below it.
    const av = chipColRect();
    if (av && X - 46 < av.r + 6 && X + 46 > av.l - 6 && Y - 12 < av.b + 6 && Y + 30 > av.t - 6) {
      if (Y <= m + 4) X = av.r + 52;   // clamped on top edge: slide right of column
      else Y = av.b + 18;              // clamped on left edge: slide below column
    }
    // Same for the other boxes: take the shortest slide that clears the box,
    // stays on screen and does not land on another one.
    const boxes = edgeBoxes();
    // VIEC code72: edge needle also says where it leads (short category tag)
    const enA = !!(ctx.state && ctx.state.lang === 'en');
    const tagA = destTag || (destCat === 'side' ? '' : (enA ? 'Mission · ' : 'Nhiệm vụ · '));
    const hwM = (backOn ? 62 : 46) + (tagA ? 42 : 0);   // half width of the text under the arrow
    const over = (px_, py_, r) => px_ - hwM < r.right + 4 && px_ + hwM > r.left - 4 && py_ - 14 < r.bottom + 4 && py_ + 32 > r.top - 4;
    if (Y < 78) Y = 78;                         // below the row of buttons along the top
    const clear = (px_, py_) => px_ > 48 && px_ < vw - 48 && py_ > 77 && py_ < vh - 36 && !boxes.some((r) => over(px_, py_, r)) &&
      !(av && over(px_, py_, { left: av.l, right: av.r, top: av.t, bottom: av.b }));
    if (boxes.some((r) => over(X, Y, r))) {
      let bx = X, by = Y, bd = Infinity;
      for (const r of boxes) for (const [cx, cy] of [[r.left - hwM - 6, Y], [r.right + hwM + 6, Y], [X, r.top - 43], [X, r.bottom + 20]]) {
        const dd = Math.hypot(cx - X, cy - Y);
        if (dd < bd && clear(cx, cy)) { bd = dd; bx = cx; by = cy; }
      }
      X = bx; Y = by;
    }
    el.arrow.style.transform = 'translate(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px)';
    el.aG.style.transform = 'rotate(' + (th * 180 / Math.PI).toFixed(1) + 'deg)';
    if (el.aT.dataset.gc !== String(destColor)) {   // pointer and words in the colour of the flag they lead to
      el.aT.dataset.gc = String(destColor);
      el.aT.style.color = cssCol(destColor); el.aG.querySelector('path').setAttribute('fill', cssCol(destColor));
    }
    el.aT.textContent = tagA + (d >= 1000 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm') + (backOn ? ' · quay lại' : '');
    el.arrow.style.display = 'block';
  }
  // VIEC lỗi 28: đang đi tàu / thuyền / ca nô / trực thăng (truy đuổi) hoặc đang
  // chơi trò phụ (bốc đầu, trộm chó, thả diều, đá cầu, đua) →
  // mũi tên + đường dẫn ẩn đi, xuống khỏi trò là hiện lại.
  function rideBusy() {
    const st = pst();
    if (st && (st.onWater || (st.vehicle && st.vehicle.onWater))) return true;   // thuyền / ca nô
    for (const a of (ctx.addons || [])) {
      if (a && a.id === 'metro' && a.ride) return true;                          // tàu điện
    }
    const pu = ctx.pursuit;
    if (pu && pu.heli && !pu.heli.leaving) return true;                          // trực thăng công an
    if (ctx.missions && ctx.missions.active) return true;                        // đua tự do (R)
    if (cur && /^ch7_(tayrace|bet)$/.test(cur.def.type)) return true;            // đua chuyện chính
    if (ctx.wheelie && ctx.wheelie.active) return true;                          // bốc đầu
    if (ctx.dogthief && ctx.dogthief.active) return true;                        // trộm chó
    try {
      if (ctx.danfolk && ctx.danfolk.kite && ctx.danfolk.kite.state().active) return true;
      if (ctx.danfolkDacau && ctx.danfolkDacau.debug && ctx.danfolkDacau.debug.state().active) return true;
    } catch { /* addon optional */ }
    return false;
  }
  function arrowTick(dt) {
    const hide = () => { if (el.arrow && el.arrow.style.display !== 'none') el.arrow.style.display = 'none'; backT = 0; backOn = false; };
    if (!hasDom || !el.arrow) return hide();
    if (rideBusy()) return hide();          // VIEC lỗi 28
    // LOI #40: mũi tên mép màn hình bám theo ĐÍCH hiện hành (destOn — cùng nguồn với
    // sao/trên minimap): khi đích trong khung nhìn → ẩn (đã có mark #st-dest),
    // ngoài khung → mũi tên + khoảng cách. Idle: đích = người phát nhiệm vụ.
    if (!destOn) return hide();
    if (destInView) return hide();
    const minD = 10;        // out of view and close is when people circle around it: keep pointing
    if (destD < minD) return hide();
    // far away: point along the street to take, not through the houses at the goal
    if (aimOn && (destD > 22 || !direct())) {
      return showArrowTo(aimX, aimZ, goD(), dt);
    }
    return showArrowTo(destX, destZ, goD(), dt);
  }

  // ---------------- vòng đời nhiệm vụ ----------------
  let cur = null; // { def, st } — đang chơi
  function cleanupMission() {
    if (ctx.state) ctx.state.clockRate = 1;
    // end() của type chương: dọn những gì nó tự tạo ngoài K.addProp.
    // Mọi đường kết thúc nhiệm vụ (thắng / thua / reset / start mission khác) đều qua đây.
    // LOI #48: trả cảnh sát về mức thường (cổng mở trong startMission cho num<=2).
    if (ctx.police) { ctx.police.heatCap = 3; ctx.police.chaseGate = null; }
    const T = cur && TYPES ? TYPES[cur.def.type] : null;
    if (T && typeof T.end === 'function') {
      try { T.end(cur.st, cur.def, K); } catch (e) { /* dọn dẹp không bao giờ được làm kẹt game */ }
    }
    // LOI #56: không để sót người trên yên — mọi đường kết thúc nhiệm vụ dispose hết pax.
    while (paxes.length) { try { paxes[paxes.length - 1].dispose(); } catch (e) { paxes.length--; } }
    setBeacon([]); clearProps();
  }
  function failToIdle() { cur = null; phase = 'idle'; }

  function snapPoint(x, z) {
    const city = ctx.city || {};
    const R = city.roads;
    if (R && R.nodes && R.nodes.length && typeof R.nearest === 'function') {
      try {
        const nr = R.nearest(x, z);
        const n = nr && (typeof nr.node === 'number' ? R.nodes[nr.node] : nr.node);
        if (n && typeof n.x === 'number' && typeof n.z === 'number') { x = n.x; z = n.z; }
      } catch (e) { /* giữ nguyên */ }
    }
    let y = 0;
    try { if (city.groundY) y = city.groundY(x, z) || 0; } catch (e) { y = 0; }
    return { x, z, y };
  }
  function dryPoint(x, z) {
    const city = ctx.city || {};
    if (!city.waterAt) return { x, z };
    let inW = false;
    try { inW = !!city.waterAt(x, z); } catch (e) { inW = false; }
    if (!inW) return { x, z };
    const cands = [[x, z - 45], [x + 45, z], [x - 45, z], [x, z + 45], [x + 95, z - 95], [x - 95, z + 95]];
    for (const c of cands) {
      try { if (!city.waterAt(c[0], c[1])) return { x: c[0], z: c[1] }; }
      catch (e) { return { x: c[0], z: c[1] }; }
    }
    return { x, z };
  }
  const lerpPt = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  // item 15 (2026-12-22): waypoints must sit on a road the player can actually
  // drive to. A raw lerp/detour midpoint can land in the river, inside a block
  // or on an unreachable stretch. Snap the ideal point to the closest point of
  // a road edge in the drivable component containing the origin node — edges
  // include the bridges, so both river banks share one component.
  let wpGraph = null, wpGraphFor = null;
  function roadAdj() {
    const R = ctx.city && ctx.city.roads;
    if (!R || !R.nodes || !R.nodes.length) return null;
    if (wpGraphFor === R) return wpGraph;
    const idx = new Map();
    const adj = R.nodes.map((n, i) => { idx.set(n, i); return []; });
    for (const e of R.edges) { if (adj[e.a] && adj[e.b]) { adj[e.a].push(e.b); adj[e.b].push(e.a); } }
    wpGraph = { adj, idx };
    wpGraphFor = R;
    return wpGraph;
  }
  function roadWaypoint(from, ideal) {
    const R = ctx.city && ctx.city.roads;
    const G = roadAdj();
    if (!R || !G) return snapPoint(ideal.x, ideal.z);
    try {
      const nr = R.nearest(from.x, from.z);
      const s = nr && nr.node ? G.idx.get(nr.node) : null;
      if (s == null) return snapPoint(ideal.x, ideal.z);
      const seen = new Uint8Array(R.nodes.length);
      const stack = [s]; seen[s] = 1;
      while (stack.length) {
        const u = stack.pop();
        const list = G.adj[u];
        for (let i = 0; i < list.length; i++) { const v = list[i]; if (!seen[v]) { seen[v] = 1; stack.push(v); } }
      }
      let bp = null, bd = Infinity;
      for (let i = 0; i < R.edges.length; i++) {
        const e = R.edges[i];
        if (!seen[e.a] || !seen[e.b]) continue;
        const na = R.nodes[e.a], nb = R.nodes[e.b];
        const dx = nb.x - na.x, dz = nb.z - na.z;
        const L2 = dx * dx + dz * dz || 1;
        let t = ((ideal.x - na.x) * dx + (ideal.z - na.z) * dz) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const px = na.x + dx * t, pz = na.z + dz * t;
        const d = (px - ideal.x) * (px - ideal.x) + (pz - ideal.z) * (pz - ideal.z);
        if (d < bd) { bd = d; bp = { x: px, z: pz }; }
      }
      if (bp) {
        let y = 0;
        try { if (ctx.city.groundY) y = ctx.city.groundY(bp.x, bp.z) || 0; } catch (e) { y = 0; }
        return { x: bp.x, z: bp.z, y };
      }
    } catch (e) { /* graph unusable — keep the old behaviour */ }
    return snapPoint(ideal.x, ideal.z);
  }
  function detourPoint(from, to, k) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    const mx = from.x + dx * 0.5, mz = from.z + dz * 0.5;
    const s = (k === 1 ? 1 : -1) * (k === 1 ? 150 : 210);
    const d = dryPoint(mx + (-dz / len) * s, mz + (dx / len) * s);
    return roadWaypoint(from, d);
  }

  // ---------------- K — bộ đồ nghề giao cho chương (đúng danh sách trong CHUNG.md) ----------------
  // TYPES/SPOTS của story_chN.js chỉ tương tác với khung qua bundle này.
  // Quy ước: mọi nơi gọi K.fail()/K.succeed() phải return ngay sau đó (chương tự giữ).
  const K = {
    ctx, THREE, KIT, LAYOUT, clamp,
    px, pz, dist,
    speed: pSpd,
    onScooter,
    dead: pDead,
    toast,
    resolveSpot, snapPoint, dryPoint, roadDist,
    kerb, // neo lên vỉa hè cho chương tự đặt prop/điểm đứng (không để giữa lòng đường)
    // VIEC 2026-12-29: tìm chỗ đất trống đủ rộng cho prop (bán kính radius, quét tới
    // maxDist) — tránh đường/nước/collider/ghế dân buôn; trả {x,z,fx,fz} hướng ra
    // đường hoặc null. Chương (zero-import) dùng qua đây.
    clearSpot: (x, z, radius, maxDist) => {
      let seats = [];
      try { seats = (ctx.sidejobs && ctx.sidejobs.seats && ctx.sidejobs.seats()) || []; } catch (e) { seats = []; }
      return clearSpot(ctx.city, x, z, radius, maxDist, seats);
    },
    addProp, dropProp,
    makeNpc, makeParkedScooter, makePoliceCar,
    tag: (text) => { try { return makeTag(THREE, text); } catch (e) { return null; } },
    biker: (o) => { try { return getLib() ? buildBiker(THREE, o) : null; } catch (e) { return null; } },
    realPerson: (shirt, who) => cast.make(shirt, false, who), dressPlayer: cast.dressPlayer,
    // LOI #56 (GOPY.md mục C): hệ khách lên xe thật — xem paxSpawn phía trên.
    // Chapter gọi K.pax({x,z,tpl,palette,name,slot,...}) => handle {board,alight,respawn,dispose,st}.
    // Headless không scene: trả null, chapter phải tự fallback tiến trình thẳng.
    pax: (opts) => paxSpawn(opts),
    paxList: paxes,
    paxCount: () => paxes.length,
    setBeacon,
    // K.cue: hiệu lệnh nhịp cỡ lớn giữa màn hình (vi, en, màu, giây). Headless: no-op.
    // code133: tham số scale = chữ to dần theo chuỗi combo (mặc định 1)
    cue: (vi, en, col, secs, scale) => cueShow(vi, en, col, secs, scale),
    talk: (lines, opts) => openTalk(lines, opts),
    addMoney: (n) => addMoneyGuard(n),
    purse,   // code46: chương cần biết ví để mở/khoá lựa chọn (off/why của choice)
    // kind: loại hồ sơ anh Phong (bảng kinds trong hoso.js: redlight, wheelie,
    // streetrace, bust, dog, nails, overload, drunk, ...); mặc định 'story'.
    hoso: (vi, en, kind) => {
      try {
        if (ctx.hoso && ctx.hoso.add) {
          ctx.hoso.add(typeof kind === 'string' && kind ? kind : 'story', vi, en);
        }
      } catch (e) { /* guard */ }
    },
    succeed: (pre, opts) => succeed(pre, opts),
    fail: (lines) => failMission(Array.isArray(lines) ? lines : null),
    isActive: () => !!cur,
    save, persist,
  };

  // the clock moves on to the hour the story speaks of (HOURS in story_pay.js)
  function waitForHour(id) {
    const w = HOURS[id], s = ctx.state;
    if (!w || !s || typeof s.dayT !== 'number') return;
    s.clockRate = 0.13;                                          // a morning job must not end at sunset
    const now = (6 + s.dayT * 24) % 24;
    if (w[0] <= w[1] ? (now >= w[0] && now <= w[1]) : (now >= w[0] || now <= w[1])) return;
    const to = ((w[2] - 6 + 24) % 24) / 24;
    if (to < s.dayT) s.dayN = (s.dayN || 0) + 1;                 // that hour has passed today: tomorrow
    s.dayT = to;
    const hm = Math.floor(w[2]) + ':' + (w[2] % 1 ? '30' : '00');
    toast('Chưa tới giờ hẹn, Minh ngồi chờ tới ' + hm, 'Minh waits until ' + hm, '#cfe3ff');
  }
  function startMission(def) {
    cleanupMission();
    placePending = false;
    phase = 'active';
    const st = { t: 0 };
    cur = { def, st };
    // reset bộ đếm nag: nhiệm vụ needBike sau nhiệm vụ trước nag xong mà nhận
    // liền sẽ chờ 25 s mới nag lần đầu — sai ý "nag đầu tiên tới sớm ~5 s sau
    // khi nhận việc" (bikewalk test ch1m3-5 bắt được).
    bikeNagT = 20;
    waitForHour(def.id);
    const spot = resolveSpot(def.giver.spot);
    st.home = spot;
    // Type của chương (tiền tố chN_) đi qua registry TYPES; 5 type Chương 1 giữ nguyên đường riêng.
    const T = TYPES ? TYPES[def.type] : null;
    if (T && typeof T.init === 'function') {
      try { T.init(st, def, spot, K); }
      catch (e) {
        // init ném lỗi: dọn đạo cụ/beacon/T.end TRƯỚC khi bỏ cur — nếu không, thứ tạo
        // nửa chừng vẫn còn sót trong cảnh và nhiệm vụ sau phải dọn hộ.
        console.error('story: init ' + def.type + ' failed:', e); // surface the swallowed error for probes
        toast('Nhiệm vụ lỗi: ' + def.type, 'Mission error: ' + def.type, '#ff4d6d');
        cleanupMission();
        failToIdle();
        return;
      }
    }
    else if (def.type === 'bread') initBread(st, def, spot);
    else if (def.type === 'taxi_map') initTaxiMap(st, def, spot);
    else if (def.type === 'park_gap') initParkGap(st, def, spot);
    else if (def.type === 'redline5') initRedline(st, def, spot);
    else if (def.type === 'taxi_chain5') initChain(st, def, spot);
    else { toast('Loại nhiệm vụ chưa hỗ trợ', 'Unsupported mission type', '#ff4d6d'); failToIdle(); return; }
    if (cur) toast('Nhiệm vụ: ' + plainTitle(def.title), 'Mission: ' + plainTitle(def.title), '#ffd166');
    // LOI #48: nhiệm vụ 1–2 cho người mới — nhiệt tối đa 1 sao, không có xe
    // cảnh sát đuổi trừ khi người chơi thực sự tông người (cleanupMission đóng cổng).
    if (cur && def.num <= 2 && ctx.police) {
      // the very first job is for finding one's feet: no stars, no fines (redlight.js), no arrest
      ctx.police.heatCap = def.num <= 1 ? 0 : 1; ctx.police.chaseGate = 'ped'; ctx.police.clear();
    }
  }

  // ---- 1. bread: giao 3 bánh mì, thanh độ nóng tụt ----
  // LOI #40 item 2: mỗi khách có TÊN + TÊN PHỐ thật (params.customers ở story_data.js)
  // → bảng nhiệm vụ trả lời đủ "giao cho ai — ở đâu — còn bao xa". Toạ độ stop vẫn
  // tính từ spot của giver như cũ (không hard-code toạ độ).
  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  function breadBeacon(st, i) {
    const b = { x: st.stops[i].x, z: st.stops[i].z, color: 0xffb347, h: 18 };
    const c = st.cust && st.cust[i];
    if (c) b.label = 'Giao bánh cho ' + c.name + ' — phố ' + c.street;
    return b;
  }
  function initBread(st, def, spot) {
    const P = def.params;
    st.heat = P.heat0; st.i = 0;
    st.cust = (P.customers || []).slice(0, 3);
    const offs = [[-85, -55], [95, 35], [25, -125]];
    st.stops = offs.map((o) => {
      const d = dryPoint(spot.x + o[0], spot.z + o[1]);
      return snapPoint(d.x, d.z);
    });
    // reload/abandon mid-delivery: resume at the saved stop (save.prog, written
    // by updBread, cleared on win/lose). Heat refills; stops already delivered
    // stay delivered — only the remaining ones are walked.
    const pg = save.prog;
    if (pg && pg.id === def.id && pg.i > 0 && pg.i < st.stops.length) st.i = pg.i | 0;
    // somebody really waits at each stop, on the pavement next to the ring
    st.who = st.stops.map((p, i) => {
      const c = st.cust[i], w = kerbSide(p.x, p.z);
      if (!c || i < st.i) return null;          // decoration; a delivered stop needs no one waiting
      try { return paxSpawn({ x: w.x, z: w.z, name: c.name, tpl: /^chú/i.test(c.name) ? 4 : 2, palette: { shirt: [0xe0607a, 0x3f7fb5, 0xe0a23a][i] } }); }
      catch (e) { return null; }               // only decoration: the delivery works without
    });
    setBeacon([breadBeacon(st, st.i)]);
  }
  // a free spot on the pavement beside a point of the street
  function kerbSide(x, z) {
    try {
      const c = ctx.city, r = c.roads.nearest(x, z), a = c.roads.nodes[r.edge.a], b = c.roads.nodes[r.edge.b];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      const X = a.x + (b.x - a.x) * r.t, Z = a.z + (b.z - a.z) * r.t, ux = nz, uz = -nx;
      const offRoad = (qx, qz) => {            // at a crossing the side street is road too
        const q = c.roads.nearest(qx, qz), p = c.roads.nodes[q.edge.a], w = c.roads.nodes[q.edge.b];
        return Math.hypot(p.x + (w.x - p.x) * q.t - qx, p.z + (w.z - p.z) * q.t - qz) > 4;
      };
      for (const along of [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6]) for (const off of [4.4, -4.4, 5.2, -5.2]) {
        const qx = X + nx * off + ux * along, qz = Z + nz * off + uz * along;
        if (offRoad(qx, qz) && !(c.colliders.query(qx, qz, 0.6) || []).some((o) => qx > o.minx - 0.4 && qx < o.maxx + 0.4 && qz > o.minz - 0.4 && qz < o.maxz + 0.4)) return { x: qx, z: qz };
      }
    } catch (e) { /* no street data: stand on the point itself */ }
    return { x, z };
  }

  // ---- 2. taxi_map: khách Tây + bản đồ 1998, 3 lượt chọn đường ----
  function initTaxiMap(st, def, spot) {
    const P = def.params;
    st.pickPhase = true; st.leg = 0; st.time = P.time; st.final = false; st.waypoint = null;
    st.pick = snapPoint(spot.x + 3, spot.z);
    st.dest = resolveSpot('longbien');
    // LOI #56 (GOPY.md mục C): John là rig nhân vật thật đứng ở điểm đón vẫy tay,
    // tới nơi trèo lên sau xe người chơi. Headless không scene: pax trả null → giữ
    // đường primitive cũ để mission không kẹt trong smoke test.
    st.dropping = false;
    // John phải đúng look trong story_cast.js — trước đây palette chỉ override
    // shirt nên skin/hair/pants random mỗi lần spawn: khách Tây "đổi người"
    // (da trắng trong thoại, da tối trên yên xe). lookOf trả CAST['John'].
    const JL = lookOf('John');
    st.h = paxSpawn({ x: st.pick.x, z: st.pick.z, tpl: JL.tpl, palette: { shirt: JL.shirt, pants: JL.pants, hair: JL.hair, skin: JL.skin }, satchel: true, scale: JL.sy, name: 'John' });
    if (!st.h) {
      st.npc = makeNpc(JL.shirt, true, 'John');
      addProp(st.npc, st.pick.x, st.pick.z);
    }
    updateTaxiBeacon();
  }
  function updateTaxiBeacon() {
    if (!cur || cur.def.type !== 'taxi_map') return;
    const st = cur.st, P = cur.def.params;
    // item 19: the gold goal only shows on the final leg. Before that the single
    // objective is the green pickup point or the cyan waypoint — charging at the
    // bridge while John's turn points are still unpassed did nothing at all.
    const list = [];
    // LOI #40 item 2: label cho sao/trên map + mark màn hình — bảng nhiệm vụ tự nói rõ đích
    if (st.final) list.push({ x: st.dest.x, z: st.dest.z, color: KIT.uiGold, h: 30, label: st.dest.name || '' });
    if (st.pickPhase) list.push({ x: st.pick.x, z: st.pick.z, color: 0x8aff6a, h: 14, label: 'Đón John (khách Tây)' });
    else if (st.waypoint && !st.final) list.push({ x: st.waypoint.x, z: st.waypoint.z, color: 0x38e1ff, h: 18, label: 'Điểm chỉ đường ' + (st.leg + 1) + '/' + P.legs });
    setBeacon(list);
  }
  function taxiAskLeg() {
    if (!cur || cur.def.type !== 'taxi_map') return;
    const st = cur.st;
    const opts = (cur.def.choices && cur.def.choices[st.leg]) || [];
    const onPick = (c) => {
      if (!cur || cur.def.type !== 'taxi_map') return;
      const s2 = cur.st;
      const from = { x: px(), z: pz() };
      if (c && c.ok) {
        // item 15 (2026-12-22): raw lerp could drop the point off-road — snap it
        s2.waypoint = roadWaypoint(from, lerpPt(from, s2.dest, 0.55));
        toast('John: "Yes yes — this way!"', 'John: "Yes yes — this way!"', '#8aff6a');
      } else {
        s2.waypoint = detourPoint(from, s2.dest, (c && c.detour) || 1);
        toast(cur.def.params.wrongToast || 'Đường xa thêm... John vẫn tự tin chỉ đường',
          'A longer way... John still navigates with confidence', '#ff4d6d');
      }
      s2.pickPhase = false;
      updateTaxiBeacon();
    };
    // headless (city test): openTalk không hiện hộp thoại — theo đúng chuẩn ch3 (:288)
    // truyền `after` để tự trả lời (đường mặc định => waypoint vòng), ch1m2 không kẹt.
    // Trong DOM after không bao giờ fired: hộp bắt buộc chỉ đóng qua pickChoice (silent).
    const ASK = [
      'John trải tấm bản đồ giấy 1998 ra, chỉ tay: "Where we go now, driver?"',
      'John xoay ngược tấm bản đồ, gật gù: "Ah, now I understand! Which way, driver?"',
      'Gió thổi bay mất nửa tấm bản đồ. John vẫn cười: "No problem, driver! Next?"',
    ];
    openTalk([{ sp: 'John', vi: ASK[Math.min(st.leg, ASK.length - 1)] }], {
      choices: opts, onPick, after: () => onPick(null, 0),
    });
  }

  // ---- 3. park_gap: đỗ vào kẽ hai xe, không chạm, giữ yên ----
  function initParkGap(st, def, spot) {
    st.hold = 0;
    const P = def.params || {};
    st.slot = snapPoint(spot.x, spot.z);
    // VIEC 2026-12-29 (đồ đạc giữa lòng đường): chuyển kẽ đỗ sang chỗ trống gần đó
    // — cả kẽ xe (slot ± off) nằm ngoài tim đường, đầu xe hướng ra đường; ông Tài
    // đứng phía sau lưng xe (phía ngược đường), vẫn tra chỗ trống cho người.
    let _pkSeats = [];
    try { _pkSeats = (ctx.sidejobs && ctx.sidejobs.seats && ctx.sidejobs.seats()) || []; } catch (e) { _pkSeats = []; }
    const _cs = clearSpot(ctx.city, st.slot.x, st.slot.z, 3.2, 25, _pkSeats);
    if (_cs) st.slot = { x: _cs.x, z: _cs.z, y: st.slot.y };
    const d = _cs ? Math.atan2(_cs.fx, _cs.fz) : 0.6; // hướng kẽ xe: hướng ra đường (cũ: 0.6 cứng)
    const ux = Math.cos(d), uz = Math.sin(d);
    // fix(v1-mis): off la literal 2.0, khong lien quan gi den touchR 1.7 => mien an toan
    // theo truc chi rong 2*(off - touchR) = 0.6 m (do that 0.56 m trong probe S14).
    // updPark (:1033-1046) vet cham-xe TRUOC vong slot va return ngay voi st.hold = 0, nen
    // nguoi choi phai dung cách tâm <= 0.3 m roi giu 1.5 s o toc do < 0.6 — khong lam duoc.
    // Probe S1/S5/S13 khong thay vi ho tele CHINH XAC vao beacon (a = b = 0 => luon an toan).
    // params.gap (1.0) truoc day là dead data, khong noi nao doc. Nay no là khoang cho nguoi
    // choi moi ben: off = touchR + gap => bang truc = 2*gap = 2.0 m, con HINH hai xe va vi
    // tri prop giu nguyen nhan (off = 1.0 + 1.0 = 2.0), chi bo rong mien an toan ra.
    const off = (P.touchR || 1.7) + (P.gap == null ? 1.0 : P.gap);
    // fix(v1-mis): snapPoint() dop ve NODE duong gan nhat — 20_city.js:2203 nearest() tra ve
    // node gan nhat cua canh (khong phai diem chieu tren duong). resolveSpot() (:79-86) DA dop
    // spot ve chinh node do roi, nen slot +/- off (2.0 m) deu dop ve CUNG mot node: hai xe "do"
    // nam chung mot cho, ke hop mat, va st.scootPos = [N0, N0]. Dan dat nguoi chơi theo beacon
    // (beacon dat dung slot) la nam trong touchR 1.7 => "Cham xe roi! Giu yen lai tu dau" chay
    // lien tuc, hold khong bao gio tang. Chi slot moi can snap; hai xe lech dung off met.
    const p1 = { x: st.slot.x + ux * off, z: st.slot.z + uz * off, y: st.slot.y };
    const p2 = { x: st.slot.x - ux * off, z: st.slot.z - uz * off, y: st.slot.y };
    st.scootPos = [p1, p2];
    const s1 = makeParkedScooter(KIT.scooter[0], 'air');   // ông Tài's: the expensive one
    const s2 = makeParkedScooter(KIT.scooter[4], 'cub');
    addProp(s1, p1.x, p1.z); s1.rotation.y = Math.PI / 2 - d;
    addProp(s2, p2.x, p2.z); s2.rotation.y = Math.PI / 2 - d;
    st.watcher = makeNpc(KIT.shirt[2], false, 'Ông Tài');
    // sau lưng kẽ xe theo hướng ra đường; nếu chỗ đó bí thì giữ vị trí cũ
    let _wx = spot.x - ux * 3.5, _wz = spot.z - uz * 3.5;
    if (_cs) {
      const _w = clearSpot(ctx.city, st.slot.x - _cs.fx * 3.5, st.slot.z - _cs.fz * 3.5, 0.6, 10, _pkSeats);
      if (_w) { _wx = _w.x; _wz = _w.z; }
    }
    addProp(st.watcher, _wx, _wz);
    setBeacon([{ x: st.slot.x, z: st.slot.z, color: 0x8aff6a, h: 10 }]);
  }

  // ---- 4. redline5: 3 ngã tư quanh Hàng Da, dừng đúng vạch khi đèn đỏ ----
  // code133: mỗi ngã tư một thử thách (ngã tư 2: xe sau bấm còi giục, ngã tư 3:
  // bà gánh băng qua lúc đèn vàng sát giờ). Vượt đèn = trừ một strike tại chính
  // ngã tư đó, sai đủ P.strikes lần mới thua — bỏ hết kiểu "sai 1 lần hỏng cả chuỗi".
  function initRedline(st, def, spot) {
    const P = def.params;
    st.i = 0; st.count = 0; st.done = false; st.watch = { stopT: 0 }; st.bump = null;
    st.strikes = 0; st.chalKind = null; st.chalT = 0;
    st.targets = pickLights(spot, P.need, P.areaR, P.minSep);
    if (!st.targets.length) {
      toast('Quanh Hàng Da chưa thấy đèn đỏ nào — chưa làm được nhiệm vụ này',
        'No red-light system found near Hang Da on this map', '#ff4d6d');
      failToIdle();
      return;
    }
    st.watcher = makeNpc(KIT.shirt[1], false, 'Chú bảo vệ');
    addProp(st.watcher, spot.x, spot.z);
    setBeacon([{ x: st.targets[0].x, z: st.targets[0].z, color: 0xff4d6d, h: 16 }]);
  }
  function pickLights(center, n, areaR, minSep) {
    const city = ctx.city || {};
    const cand = [];
    const poles = city.lightsPoles;
    if (poles && poles.length) {
      for (const p of poles) if (p && typeof p.x === 'number') cand.push({ x: p.x, z: p.z });
    }
    const R = city.roads;
    if (!cand.length && R && R.nodes) {
      for (const nd of R.nodes) {
        if (!nd || typeof nd.x !== 'number') continue;
        if (nd.type && nd.type !== 'j') continue;
        cand.push({ x: nd.x, z: nd.z });
      }
    }
    if (!cand.length) return [];
    const tr = ctx.traffic;
    const hasLights = !!(tr && typeof tr.lightsAt === 'function');
    let list = cand.filter((c) => Math.hypot(c.x - center.x, c.z - center.z) < areaR);
    if (hasLights) {
      // fix(v1-mis): lightsAt() trả null (không phải undefined) khi không có cột đèn nào trong
      // bán kính (25_traffic.js:175), nên `!== undefined` luôn đúng => bộ lọc chết, mục tiêu
      // không đèn vẫn được chọn vào "5 ngã tư". Dùng đúng phép kiểm truthy như redlight.js:98.
      list = list.filter((c) => {
        try { return !!tr.lightsAt(c.x, c.z, 2); } catch (e) { return false; }
      });
    }
    list.sort((a, b) =>
      Math.hypot(a.x - center.x, a.z - center.z) - Math.hypot(b.x - center.x, b.z - center.z));
    const out = [];
    let sep = minSep;
    while (out.length < n && sep >= 25) {
      out.length = 0;
      for (const c of list) {
        if (out.length >= n) break;
        let ok = true;
        for (const o of out) if (Math.hypot(c.x - o.x, c.z - o.z) < sep) { ok = false; break; }
        if (ok) out.push(c);
      }
      sep *= 0.6;
    }
    return out;
  }

  // ---- 5. taxi_chain5: 5 khách quanh hồ Gươm, mỗi khách một tính ----
  function initChain(st, def, spot) {
    const P = def.params;
    st.time = P.time; st.idx = 0; st.stage = 'pickup';
    st.over = 0; st.band = 0; st.moved = false; st.tLeg = 0; st.teaDone = false; st.dropping = false;
    const city = ctx.city || {};
    const pois = city.pois || {};
    const lake = (pois.lake && pois.lake.rx) ? pois.lake : LAYOUT.lake;
    st.pax = [];
    for (let i = 0; i < 5; i++) {
      // fix(v1-mis): a = 2.35 + hệ số 1.16 chép nguyên từ resolveSpot('holuom') (story.js:72-73)
      // => pax[0] nằm ĐÚNG lên chỗ người phát nhiệm vụ. Người chơi vừa dứt thoại intro còn đi bộ
      // tại chỗ, updChain:1123-1131 chỉ hỏi dist < pickupR và tốc độ (không hỏi có xe) nên tự
      // động "đón" khách 0 ngay frame đầu: bước đầu tiên của nhiệm vụ tự hoàn thành không cần
      // thao tác nào (sim B7: stage=pickup->drop, beacon trùng giver d=0 m). Lệch cả vòng hồ
      // 0.55 rad (~126 m) để lần đón đầu là một hành động thật; 5 khách vẫn cách đều cung 2π/5.
      const a = 2.35 + 0.55 + i * (Math.PI * 2 / 5);
      const d = dryPoint(lake.x + Math.cos(a) * lake.rx * 1.16, lake.z + Math.sin(a) * lake.rz * 1.16);
      st.pax.push(snapPoint(d.x, d.z));
    }
    st.finalDrop = snapPoint(spot.x, spot.z);
    st.drops = [];
    for (let i = 0; i < 5; i++) st.drops.push(i < 4 ? st.pax[i + 1] : st.finalDrop);
    // LOI #56 (GOPY.md mục C): 5 khách là rig thật đứng vẫy ở điểm đón, trèo lên sau
    // xe người chơi. Headless không scene: pax trả null → giữ đường primitive cũ.
    st.npcs = [];
    st.h = [];
    const TPL = [3, 1, 6, 0, 4];   // 5 hình dạng khác nhau; cuối là "người kính đen" (suit)
    for (let i = 0; i < 5; i++) {
      const hh = paxSpawn({
        x: st.pax[i].x, z: st.pax[i].z, tpl: TPL[i],
        palette: { shirt: KIT.shirt[(i + 3) % KIT.shirt.length] },
        satchel: i === 2, name: (def.quirks && def.quirks[i] && def.quirks[i].name) || '',
      });
      st.h.push(hh);
      if (hh) { st.npcs.push(null); continue; }
      const npc = makeNpc(KIT.shirt[(i + 3) % KIT.shirt.length], i === 2);
      addProp(npc, st.pax[i].x, st.pax[i].z);
      st.npcs.push(npc);
    }
    const tea = (pois.marketSpots && pois.marketSpots[0]) ||
                (pois.lanterns && pois.lanterns[0]) || st.pax[2];
    const td = dryPoint(tea.x, tea.z);
    st.teaPt = snapPoint(td.x, td.z);
    chainBeacon();
  }
  function chainBeacon() {
    if (!cur || cur.def.type !== 'taxi_chain5') return;
    const st = cur.st;
    const t = chainTarget();
    if (!t) { setBeacon([]); return; }
    const isPick = st.stage === 'pickup';
    setBeacon([{ x: t.x, z: t.z, color: isPick ? 0x8aff6a : 0x38e1ff, h: isPick ? 14 : 18 }]);
  }
  function chainTarget() {
    if (!cur) return null;
    const st = cur.st;
    if (st.stage === 'pickup') return st.pax[st.idx];
    if (st.stage === 'tea') return st.teaPt;
    return st.drops[st.idx];
  }

  // ---- kết thúc game (KÍCH_BAN_50.md "Kết — Phòng giam") ----
  // Thắng nhiệm vụ CUỐI của chương CUỐI và đủ 10 chương đã đăng ký → chạy
  // story_ending.js MỘT LẦN (cờ save.ending ghi ngay trước khi chạy để crash
  // cũng không chạy lại), xong chơi tự do. Ít hơn 10 chương: không bao giờ
  // kích hoạt — truyện còn viết dở, không được cắt giữa chương.
  function maybeEnding() {
    if (save.ending) return;
    if (CHAPTERS.length !== 10) return;
    if (nextMission()) return;
    save.ending = true;
    persist();
    try {
      if (ctx.storyEnding && typeof ctx.storyEnding.run === 'function') {
        ctx.storyEnding.run({ ctx, save, persist });
      }
    } catch (e) { /* kết lỗi không bao giờ được chặn chơi tự do */ }
  }

  // ---- thành công / thất bại ----
  // pre: thoại chen vào trước (ví dụ gag "không ra được xe" của nhiệm vụ đỗ xe)
  // opts (tùy chọn, chương tự chọn): { captions, who, success, joke } — ghi đè
  // caption Phây, người đăng bài (nhiệm vụ 47 Béo lén đăng, 50 anh Phong đăng hộ),
  // thoại thắng và joke theo lựa chọn của người chơi (nhiệm vụ 25 có 3 bộ riêng).
  // only real hired jobs (and the bet/prize wins) pay — everyone else pays nothing
  const dong = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';
  const PAID = new Set(['ch1m1', 'ch1m2', 'ch1m5', 'ch2m6', 'ch3m11', 'ch3m12', 'ch3m13',
    'ch4m16', 'ch4m17', 'ch4m18', 'ch4m20', 'ch6m27', 'ch7m31', 'ch8m36', 'ch8m39', 'ch10m48']);
  const payOf = (def) => !PAID.has(def.id) ? 0
    : (def.cost ? 0 : def.reward ? 20000 + Math.round(def.reward * 0.55 / 5000) * 5000 : 50000);   // Grap is the main income
  for (const c of CHAPTERS) for (const m of c.missions) m.pay = payOf(m);       // shown in the journal (51_mmenu.js)
  function succeed(pre, opts) {
    if (!cur || phase === 'post') return;
    const def = cur.def;
    if (save.prog) { delete save.prog; persist(); }   // win: delivery progress no longer valid
    const o = (opts && typeof opts === 'object') ? opts : {};
    const payLine = typeof o.payLine === 'string' ? o.payLine : PAY_LINES[def.id];
    const success = (Array.isArray(o.success) && o.success.length) ? o.success : def.success;
    const joke = (typeof o.joke === 'string' && o.joke) ? o.joke : def.joke;
    const captions = (Array.isArray(o.captions) && o.captions.length) ? o.captions : def.captions;
    phase = 'post';
    cleanupMission();
    cur = null;
    const firstWin = save.done.indexOf(def.id) < 0;
    // paid once per mission; saves from before every job paid get it on a replay
    const pay = save.paid.indexOf(def.id) < 0 ? payOf(def) : 0;
    const cost = def.cost ? Math.min(def.cost, purse()) : 0;      // Minh is the one paying here
    if (cost) {
      addMoneyGuard(-cost);   // silent: the purse number changes, no toast
    }
    if (pay) {
      save.paid.push(def.id); persist(); addMoneyGuard(pay);
      toast('Nhận được ' + dong(pay), 'Received ' + dong(pay), '#ffd166');
    }
    if (firstWin) {
      save.done.push(def.id); persist();
      // 📒 def.hoso === true: khung ghi sổ anh Phong bằng hosoVi/hosoEn.
      // (ch1m4 tự ghi qua hosoAdd trong updBump và không có hosoVi → không ghi trùng.)
      if (def.hoso && def.hosoVi) {
        try { if (ctx.hoso && ctx.hoso.add) ctx.hoso.add('story', def.hosoVi, def.hosoEn || def.hosoVi); }
        catch (e) { /* guard */ }
      }
    }
    const finish = () => {
      // money line: shown when money moved, or when the line has no {P} (no-money keepsake lines)
      const line = (pay || cost || (payLine && payLine.indexOf('{P}') < 0))
        ? [{ sp: '', vi: (payLine || (pay ? 'Tiền công: {P}.' : 'Minh đã trả {P}.')).replace('{P}', dong(pay || cost)) }] : [];
      openTalk((pre || []).concat(success, line, [{ sp: '', vi: joke }]), {
        closable: false,
        // hết thoại thắng: về idle rồi xét kết (đủ 10 chương) / thẻ chương mới
        after: () => { phase = 'idle'; maybeEnding(); maybeCard(); },
      });
    };
    // Phây (addon song song) — luôn gọi có điều kiện; không có thì tự hiện thoại.
    // fix(v1-mis): post() CÓ THỂ trả false (phay.js:370 req không phải object, :373 captions[]
    // rỗng sau khi lọc). Trước đây return vô điều kiện => phase kẹt ở 'post', cur=null,
    // giver=null: không phím nào cứu được, thoại kết nhiệm vụ không bao giờ hiện, nhiệm vụ
    // kế tiếp không xuất hiện (sim B1: kẹt tới khi tải lại trang). Chỉ return khi thật sự
    // đã nhận yêu cầu — khi đó onDone mới gọi finish().
    if (ctx.phay && ctx.phay.post) {
      try {
        const req = { id: def.id, title: def.title, photo: null, captions, onDone: finish };
        // ảnh tự vẽ cho thẻ Facebook (dataURL string) — mission nào có thì gửi kèm
        if (typeof o.photo === 'string' && o.photo) req.photo = o.photo;
        if (o.who && typeof o.who === 'object') req.who = o.who;
        if (ctx.phay.post(req)) return;
      } catch (e) { /* rơi xuống finish */ }
    }
    finish();
  }
  function failMission(lines) {
    if (!cur || phase === 'post') return;
    const def = cur.def;
    if (save.prog) { delete save.prog; persist(); }   // lose/abandon: progress is void, redo from scratch
    phase = 'post';
    cleanupMission();
    cur = null;
    openTalk(lines || def.fail, { closable: false, after: () => { phase = 'idle'; } });
  }
  // đứt chuỗi taxi_chain5: thử lại từ chính khách đó
  // Prop cua khach chi duoc goi boi cleanupMission() khi CA chuoi ket. Vi drops[i]===pax[i+1]
  // (diem tra khach i cung la diem don khach i+1) nen moi khach da don van dung cho den het 5
  // cuoc -> tai diem tra luc nao cung co 2 prop trung nhau, va khach da xuong van con o do.
  function npcGone(i) {
    const st = cur && cur.st;
    if (!st || !st.npcs || !st.npcs[i]) return;
    dropProp(st.npcs[i]);
    st.npcs[i] = null;
  }
  function npcBack(i) {   // chainBreak giu nguyen idx -> khach cu phai con quay ra cho lai
    const st = cur && cur.st;
    if (!st || !st.npcs || st.npcs[i] || !st.pax || !st.pax[i]) return;
    st.npcs[i] = addProp(makeNpc(KIT.shirt[(i + 3) % KIT.shirt.length], i === 2),
      st.pax[i].x, st.pax[i].z);
  }

  function chainBreak(vi, en) {
    if (!cur || cur.def.type !== 'taxi_chain5') return;
    const st = cur.st;
    st.stage = 'pickup';
    st.over = 0; st.band = 0; st.moved = false; st.tLeg = 0; st.teaDone = false; st.nagT = 0; st.dropping = false;
    const hh = st.h && st.h[st.idx];
    if (hh && !hh.gone) {
      // LOI #56: khách đang ngồi thì xuống xe THẬT (bước vào lề), xong quay lại điểm đón
      if (hh.st === 'seat') {
        hh.alight({ after: () => { if (!hh.gone) hh.respawn(st.pax[st.idx].x, st.pax[st.idx].z); } });
      } else {
        hh.respawn(st.pax[st.idx].x, st.pax[st.idx].z);
      }
    } else {
      npcBack(st.idx);
    }
    toast(vi, en || '', '#ff4d6d');
    chainBeacon();
  }

  // LOI #56: tại điểm trả khách (drop/tea) — khách phải xuống xe thật, bước vào lề,
  // xong cuốc mới kết. Không còn handle (headless/primitive): tiến trình thẳng như cũ.
  function chainAlightDrop(stage) {
    const st = cur.st;
    const hh = st.h && st.h[st.idx];
    if (!hh || hh.gone) { chainComplete(); return; }
    if (st.dropping) return;                       // đang chờ khách bước vào lề
    if (hh.st === 'seat') {
      const idx = st.idx;
      st.dropping = true;
      hh.alight({
        after: () => {
          st.dropping = false;
          if (!cur || cur.def.type !== 'taxi_chain5') return;
          const s3 = cur.st;
          if (s3.stage !== stage || s3.idx !== idx) return;   // break/fail giữa chừng: bỏ cb cũ
          chainComplete();
        },
      });
      return;
    }
    // khách đã bị bắt/chết/xuống lâu trước đó: coi như mất khách, phải đón lại
    chainBreak('Khách đã xuống xe giữa cuốc — quay lại điểm đón để đón lại.',
      'The passenger got off mid-ride — go back to the pickup point.');
  }

  // ---- redline5: xe CSGT (anh Phong) chạm nhẹ sau lần dừng cuối ----
  function phongSequence() {
    if (!cur || cur.def.type !== 'redline5') return;
    const st = cur.st;
    const car = makePoliceCar();
    const hd = pst().heading || 0;
    const cx = px() - Math.sin(hd) * 8, cz = pz() - Math.cos(hd) * 8;
    addProp(car, cx, cz);
    st.bump = { car, t: 0, hit: false, talked: false };
    toast('Xe công an phía sau chạm nhẹ vào xe mình...', 'A police car gently bumps you from behind...', '#38e1ff');
  }
  function updBump(h) {
    if (!cur || cur.def.type !== 'redline5') return;
    const st = cur.st;
    const b = st.bump;
    if (!b) return;
    if (!b.hit) {
      const dx = px() - b.car.position.x, dz = pz() - b.car.position.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d > 2.3) {
        const sp = Math.min(6.5, 2 + b.t * 7);
        b.car.position.x += (dx / d) * sp * h;
        b.car.position.z += (dz / d) * sp * h;
        b.car.rotation.y = Math.atan2(dx, dz);
      } else b.hit = true;
      b.t += h;
      if (b.t > 6) b.hit = true; // an toàn: không bao giờ kẹt nhiệm vụ
    }
    if (b.hit && !b.talked) {
      b.talked = true;
      const def = cur.def;
      openTalk([def.phong], {
        closable: false,
        after: () => {
          if (def.hoso && ctx.hoso && ctx.hoso.add) {
            try { ctx.hoso.add('story', def.hosoAdd.vi, def.hosoAdd.en); } catch (e) { /* guard */ }
          }
          succeed();
        },
      });
    }
  }

  // ---------------- cập nhật theo nhiệm vụ ----------------
  let bikeNagT = 20;   // nag đầu tiên tới sớm (~5 s) sau khi nhận việc
  function bikeNag(h) {
    bikeNagT += h;
    if (bikeNagT < 25) return;
    bikeNagT = 0;
    const sv = ctx.startVehicle;
    const where = sv && sv.state ? ' Xe mình ở ' + Math.round(dist(sv.state.x, sv.state.z)) + ' m, bấm E khi đứng cạnh.' : '';
    toast('Việc này phải lái xe — đồng hồ đang dừng chờ.' + where, 'This job needs the scooter — the clock waits for you.', '#ffb35c');
  }
  // VIEC code59 #4: true when a board covers the screen and the mission clock
  // must hold — L board (self-pauses + isOpen), big map (pauses + bigMapOpen),
  // shop panel B (never pauses, so it is checked here). Covers the one-frame
  // gap before main.js frame() flips state.paused as well.
  function boardStopped() {
    return !!(ctx.state && ctx.state.paused) ||
      !!(ctx.mmenu && ctx.mmenu.isOpen) ||
      !!(ctx.hud && (ctx.hud.bigMapOpen || (ctx.hud.shopIsOpen && ctx.hud.shopIsOpen())));
  }
  function curUpd(h) {
    if (!cur || phase !== 'active') return;
    // fix(v1-mis): Chết giữa nhiệm vụ (30_player.js:584-602 — health<=0 → dead, 2.5 s rồi tự
    // hồi sinh) KHÔNG làm game pause, nên main.js:464 vẫn step addon. Trước sửa: đồng hồ
    // ch1m2/ch1m5 vẫn chạy, hold kẽ đỗ xe tụt 1.5× và cả vạch đèn đỏ vẫn tính khi người
    // chơi nằm bất động (sim B6.1: 299.95 s → 297.95 s sau 2 s chết). story.js đã quán
    // chiếu "chết = đứng lại" ở ensureGiver/promptTick/placeNearGiver → curUpd phải vậy.
    if (pDead()) return;
    // code46 VIEC#7: nhiệm vụ phải lái xe — đồng hồ KHÔNG chạy tới khi lên xe,
    // thỉnh thoảng nhắc xe mình ở đâu để người chơi biết đường lấy xe.
    // Chỉ chờ tới lần lên xe ĐẦU TIÊN: sau đó có đoạn phải dắt bộ (rải đinh) hoặc
    // chương tự nhắc lên xe, đứng hình ở đây là treo nhiệm vụ.
    if (cur.def.needBike && !cur.rode) {
      if (!onScooter()) { bikeNag(h); return; }
      cur.rode = true;
    }
    cur.st.t += h;
    const t = cur.def.type;
    // type của chương: tick do chính chương dẫn (nó tự gọi K.succeed/K.fail và return)
    const T = TYPES ? TYPES[t] : null;
    if (T && typeof T.tick === 'function') { T.tick(h, cur.st, cur.def, K); return; }
    if (t === 'bread') updBread(h);
    else if (t === 'taxi_map') updTaxiMap(h);
    else if (t === 'park_gap') updPark(h);
    else if (t === 'redline5') { updRed(h); updRedChal(h); updBump(h); }
    else if (t === 'taxi_chain5') updChain(h);
  }

  function updBread(h) {
    const st = cur.st, P = cur.def.params;
    st.heat -= P.drain * h;
    if (st.heat <= 0) { st.heat = 0; failMission(); return; }
    const stop = st.stops[st.i];
    if (!stop) return;
    if (dist(stop.x, stop.z) < P.arriveR) {
      if (pSpd() < P.arriveSpeed) {
        st.i++;
        st.nagT = 0;
        // remember the count across a page reload (initBread resumes from it;
        // succeed/failMission clear it)
        save.prog = { id: cur.def.id, i: st.i }; persist();
        if (st.i >= st.stops.length) { succeed(); return; }
        const got = st.cust && st.cust[st.i - 1];
        toast((got ? cap1(got.name) + ': "Bánh nóng quá, cảm ơn cháu!" ' : '') + 'Giao xong cái thứ ' + st.i + '/3 — còn nóng ' + Math.round(st.heat) + '%',
          'Delivered ' + st.i + '/3 — heat left ' + Math.round(st.heat) + '%', '#8aff6a');
        setBeacon([breadBeacon(st, st.i)]);
      } else {
        // Q5.md item 6 (2026-12-22): the drop gate was silent — rolling through
        // the 9m zone at 13 m/s gave no feedback at all. Same 8s nudge as
        // chainNag (item 4), reused here.
        chainNag(st, h,
          'Tới chỗ khách rồi, dừng hẳn xe lại mới giao bánh được',
          'At the delivery stop but the bread cannot be handed over yet: too fast — slow down');
      }
    }
  }

  function updTaxiMap(h) {
    const st = cur.st, P = cur.def.params;
    st.time -= h;
    if (st.time <= 0) { st.time = 0; failMission(); return; }
    if (st.pickPhase) {
      const hh = st.h;
      if (!hh || hh.gone) {   // headless fallback: cổng cũ, không đòi ngồi xe
        if (dist(st.pick.x, st.pick.z) < P.pickupR && pSpd() < 9) {
          toast('John đã lên xe. Mở bản đồ giấy 1998 thôi...', 'John is in. Unfolding the 1998 paper map...', '#8aff6a');
          taxiAskLeg();
        }
        return;
      }
      if (hh.st === 'idle') hh.respawn(st.pick.x, st.pick.z);   // đã bị bắt/xuống lâu: về lại điểm đón
      if (hh.st === 'wait' && dist(st.pick.x, st.pick.z) < P.pickupR && pSpd() < 9) {
        if (onScooter()) {
          // LOI #56: John đi tới rồi trèo lên (board), đã NGỒI im mới hỏi đường —
          // openTalk pause sim nên không được mở thoại trước khi pax xong climb.
          hh.board({
            onSeated: () => {
              if (!cur || cur.def.type !== 'taxi_map' || !cur.st.pickPhase) return;
              toast('John đã lên xe. Mở bản đồ giấy 1998 thôi...', 'John is in. Unfolding the 1998 paper map...', '#8aff6a');
              taxiAskLeg();
            },
          });
        } else {
          st.nagT = (st.nagT || 0) - h;
          if (st.nagT <= 0) {
            st.nagT = 8;
            toast('John chờ bên xe — phải ngồi trên xe máy mới đón khách được',
              'John waits by the bike — you must be on the scooter to pick him up', '#38e1ff');
          }
        }
      }
      return;
    }
    if (st.final) {
      // phải dừng hẳn sát đích mới thả khách, chạy ngang qua không tính
      if (dist(st.dest.x, st.dest.z) < 9 && pSpd() < 2) {
        const hh = st.h;
        if (!st.dropping && hh && !hh.gone && hh.st === 'seat') {
          st.dropping = true;
          // LOI #56: John xuống xe, bước vào lề rồi mới kết cuốc
          hh.alight({ after: () => { st.dropping = false; if (cur && cur.def.type === 'taxi_map') succeed(); } });
          return;
        }
        if (st.dropping) return;
        succeed();
      }
      return;
    }
    // item 19: standing at the gold goal while turn points are still unpassed used
    // to do nothing at all — the HUD now says why, rate-limited so it cannot spam.
    if (dist(st.dest.x, st.dest.z) < P.destR) {
      st.nagT = (st.nagT || 0) - h;
      if (st.nagT <= 0) {
        st.nagT = 8;
        toast('Qua điểm xanh trước rồi hẵng ra cầu',
          'Pass the green waypoint first, then head to the bridge', '#38e1ff');
      }
    }
    if (st.waypoint) {
      if (dist(st.waypoint.x, st.waypoint.z) < 16) {
        if (st.leg < P.legs - 1) {
          st.leg++;
          st.waypoint = null;
          updateTaxiBeacon();
          taxiAskLeg();
        } else {
          st.waypoint = null;
          st.final = true;
          updateTaxiBeacon();
          toast('John: "Cầu! Long Biên! Go go go!"', 'John: "The bridge! Right ahead!"', '#8aff6a');
        }
      }
    }
  }

  function updPark(h) {
    const st = cur.st, P = cur.def.params;
    // Dong kiem tra o cuoi ham yeu cau onScooter() nhung muc tieu (story_data.js:139-142) khong
    // noi dieu nay. Dung trong ke tren chan = khong tien do, khong toast (vong duoi return truoc)
    // -> nhiem vu km kien. Bao mot lan duy nhat, truoc vong cham-xe.
    if (!st.noSeat && !onScooter() && dist(st.slot.x, st.slot.z) < P.slotR) {
      st.noSeat = true;
      // item 14 (2026-12-22): tight-space hint -> corner stack
      toast('Phải ngồi trên xe máy mới đỗ được vào kẽ hở', 'You must be sitting on a scooter to park in the gap', '#ffd166', { corner: true });
    }
    let touching = false;
    for (const sp of st.scootPos) {
      if (dist(sp.x, sp.z) < P.touchR) { touching = true; break; }
    }
    if (touching) {
      // Truoc chi toast khi hold > 0: cham xe khi chua bat dau giu = im lang, nguoi choi khong
      // biet minh da pha luuat "cham = thu lai". st.touched = 1 toast/van cham-xe (roi xe -> reset).
      if (st.hold > 0 || !st.touched) {
        st.touched = true;
        toast('Chạm xe rồi! Giữ yên lại từ đầu...', 'You touched a scooter — hold from scratch...', '#ff4d6d', { corner: true });
      }
      st.hold = 0;
      return;
    }
    st.touched = false;
    if (dist(st.slot.x, st.slot.z) < P.slotR && pSpd() < 0.6 && onScooter()) {
      st.hold += h;
      if (st.hold >= P.hold) succeed(cur.def.gag || []);
    } else st.hold = Math.max(0, st.hold - h * 1.5);
  }

  function redState(tgt) {
    const tr = ctx.traffic;
    if (!tr || typeof tr.lightsAt !== 'function') return undefined;
    try { return tr.lightsAt(tgt.x, tgt.z, 3); } catch (e) { return undefined; }
  }

  function updRed(h) {
    const st = cur.st, P = cur.def.params;
    if (st.done || st.bump) return;
    const tgt = st.targets[st.i];
    if (!tgt) return;
    const d = dist(tgt.x, tgt.z);
    if (d > P.stopR * 2.2) { st.watch.stopT = 0; return; }
    const s = pSpd();
    const col = redState(tgt);
    // fix(v1-mis): traffic.lightsAt() trả về null (KHÔNG phải undefined) khi không có cột đèn
    // nào trong bán kính (25_traffic.js:169-176). So sánh === undefined làm nhánh dự phòng bên
    // dưới không bao giờ chạy -> mục tiêu không đèn không cách nào hoàn thành được; ch1m4
    // (redline5) không có đồng hồ nên nhiệm vụ kẹt vĩnh viễn. == null bắt cả hai giá trị.
    if (col == null) {
      // dự phòng: map không có đèn → chỉ cần dừng đúng chỗ
      if (d < P.stopR && s < P.stopSpeed) {
        st.watch.stopT += h;
        if (st.watch.stopT >= P.stopHold) redPassed();
      } else st.watch.stopT = Math.max(0, st.watch.stopT - h * 2);
      return;
    }
    if (col === 'red') {
      if (d < P.stopR && s > P.runSpeed) { redStrike(); return; } // code133: vượt đèn = 1 strike, không thua luôn
      if (d < P.stopR && s < P.stopSpeed) {
        st.watch.stopT += h;
        if (st.watch.stopT >= P.stopHold) redPassed();
      } else st.watch.stopT = Math.max(0, st.watch.stopT - h);
    } else st.watch.stopT = Math.max(0, st.watch.stopT - h * 2);
  }
  // code133: vượt đèn đỏ chỉ trừ một strike tại chính ngã tư đó; beacon giữ nguyên
  // đích cũ nên người chơi quay lại dừng đúng vạch là xong. Đủ P.strikes lần mới thua.
  function redStrike() {
    const st = cur.st, P = cur.def.params;
    st.strikes = (st.strikes || 0) + 1;
    st.watch.stopT = 0;
    redClearChal(st);
    const n = P.strikes || 3;
    if (st.strikes >= n) { failMission(); return; }
    toast('Vượt đèn đỏ! Làm lại ngã tư này (' + st.strikes + '/' + n + ')',
      'Ran the red! Retry this crossing (' + st.strikes + '/' + n + ')', '#ff4d6d');
  }
  // code133: thử thách per ngã tư — đạo cụ tạo một lần lúc init, ẩn/hiện để khỏi
  // dispose material chung của cast (bài học pax: dropProp người = chết material).
  function redMakeChal(st) {
    st.hornProp = addProp(makeParkedScooter(0x2b6cb0), 0, 0);
    st.hornProp.visible = false;
    st.grannyProp = addProp(makeNpc(0xb0623d, true, 'Bà gánh'), 0, 0);
    st.grannyProp.visible = false;
  }
  function redClearChal(st) {
    if (!st.chalKind) return;
    if (st.hornProp) st.hornProp.visible = false;
    if (st.grannyProp) st.grannyProp.visible = false;
    st.chalKind = null; st.chalT = 0;
  }
  function updRedChal(h) {
    // code133: updRed có thể kết thúc nhiệm vụ ngay tick này (cur -> null), giống updBump
    if (!cur) return;
    const st = cur.st, P = cur.def.params;
    if (st.done || st.bump || !st.targets) return;
    if (!st.hornProp) redMakeChal(st);
    const tgt = st.targets[st.i];
    if (!tgt) return;
    const d = dist(tgt.x, tgt.z);
    if (d > P.stopR * 2.2) { redClearChal(st); return; }
    const kind = st.i === 1 ? 'horn' : st.i === 2 ? 'granny' : null;
    if (!kind) { redClearChal(st); return; }
    let col = redState(tgt);
    if (col == null) col = 'red';
    if (!st.chalKind) {
      if (kind === 'horn' && col === 'red') {
        st.chalKind = 'horn'; st.chalT = 0;
        // xe máy đậu ngay sau lưng, bấm còi giục cho qua đèn đỏ
        const ps = ctx.player.state;
        const hh = (ps.vehicle && !ps.onFoot) ? ps.vehicle.state.heading : (ps.heading || 0);
        st.hornProp.visible = true;
        st.hornProp.position.set(tgt.x - Math.sin(hh) * 6.5, st.hornProp.position.y, tgt.z - Math.cos(hh) * 6.5);
        try { if (ctx.audio && ctx.audio.honk) ctx.audio.honk(); } catch (e) { /* no audio */ }
        toast('Xe sau bấm còi: "Đi đi còn chờ gì nữa!" Kệ nó, đèn vẫn đỏ, cứ đứng im.',
          'A scooter honks behind: "Move it!" — the light is still red, holding still wins', '#ffd166');
      } else if (kind === 'granny' && col === 'amber') {
        st.chalKind = 'granny'; st.chalT = 0;
        st.grannyProp.visible = true;
        st.grannyProp.position.set(tgt.x - 7.5, st.grannyProp.position.y, tgt.z + 1.2);
        toast('Đèn vàng rồi! Có bà gánh hàng đang băng qua, dừng lại!', 'Amber at the last second: a street vendor crosses!', '#ffd166');
      }
    }
    if (!st.chalKind) return;
    st.chalT += h;
    if (st.chalKind === 'granny') st.grannyProp.position.x += 1.35 * h;   // bà đi bộ ngang ~1.35 m/s
    const col2 = redState(tgt);
    if ((st.chalKind === 'horn' && col2 !== 'red') || (st.chalKind === 'granny' && col2 !== 'amber') || st.chalT > 18) redClearChal(st);
  }
  function redPassed() {
    const st = cur.st, P = cur.def.params;
    st.watch.stopT = 0;
    redClearChal(st);
    st.count++;
    st.i++;
    if (st.count >= P.need) {
      st.done = true;
      toast(P.need + '/' + P.need + ' đúng vạch trắng!', P.need + '/' + P.need + ' on the white line!', '#8aff6a');
      phongSequence();
      return;
    }
    toast('Dừng đúng vạch! ' + st.count + '/' + P.need, 'Stopped on the line! ' + st.count + '/' + P.need, '#8aff6a');
    const nx = st.targets[st.i];
    setBeacon(nx ? [{ x: nx.x, z: nx.z, color: 0xff4d6d, h: 16 }] : []);
  }

  function purse() {
    const o = [ctx.player, ctx.state, ctx.player && ctx.player.state].find((q) => q && typeof q.money === 'number');
    return o ? Math.max(0, o.money) : Infinity;                 // no wallet at all (tests): never block
  }
  function addMoneyGuard(n) {
    const objs = [ctx.player, ctx.state, ctx.player && ctx.player.state];
    for (const o of objs) {
      if (o && typeof o.money === 'number') { o.money = n < 0 ? Math.max(Math.min(0, o.money), o.money + n) : o.money + n; return true; }
    }
    return false;
  }

  function chainComplete() {
    const st = cur.st, P = cur.def.params;
    if (st.idx >= 4) {
      st.stage = 'end';
      addMoneyGuard(P.tip);
      toast('Khách kính đen bo ' + Math.round(P.tip / 1000) + 'k...', 'The man in sunglasses tips 500k...', '#ffd166');
      openTalk([cur.def.mysteryLine], { closable: false, after: () => succeed() });
      return;
    }
    st.idx++;
    st.stage = 'pickup';
    st.over = 0; st.tLeg = 0; st.nagT = 0;
    const q2 = cur.def.quirks[st.idx];
    toast('Xong cuốc ' + st.idx + '/5. Khách kế tiếp: ' + q2.name,
      'Ride ' + st.idx + '/5 done. Next passenger: ' + q2.name, '#8aff6a');
    chainBeacon();
  }

  // Q5.md item 4: mọi cổng pickup/tea/drop đều đòi s < 9, nhưng chạy thẳng qua
  // vùng đích với tốc độ quá lớn trước đây KHÔNG nói gì cả — người chơi đứng
  // ngay trong vòng tròn mà không hiểu vì sao khách chưa lên/xuất. Nudge có
  // nhịp 8 s, cùng tiền lệ với nag của taxi_map (updTaxiMap).
  function chainNag(st, h, vi, en) {
    st.nagT = (st.nagT || 0) - h;
    if (st.nagT <= 0) { st.nagT = 8; toast(vi, en, '#38e1ff'); }
  }

  function updChain(h) {
    const st = cur.st, P = cur.def.params;
    st.time -= h;
    if (st.time <= 0) { st.time = 0; failMission(); return; }
    if (st.stage === 'end') return;
    const q = cur.def.quirks[st.idx] || {};
    const s = pSpd();
    // tính cách khách (chỉ khi đang chở)
    if (st.stage === 'drop' || st.stage === 'tea') {
      if (q.key === 'sick') {
        if (s > P.slowCap) {
          st.over += h;
          if (st.over > P.slowGrace) {
            chainBreak('Mạnh ga quá! Cô gái say xe bịt miệng: "Dừng xe... em xuống đây!"',
              'Too fast! The motion-sick passenger gets off!');
            return;
          }
        } else st.over = Math.max(0, st.over - h * 0.5);
      } else if (q.key === 'chatty') {
        if (s > 2 && (s < P.steadyMin || s > P.steadyMax)) {
          st.over += h;
          if (st.over > P.steadyGrace) {
            chainBreak('Phóng gì ghê thế! Bác khách nói nhiều: "Xóc thế này bác quên mất đang kể tới đâu rồi. Cho bác xuống!"',
              'Erratic driving! The chatty uncle gets off!');
            return;
          }
        } else st.over = Math.max(0, st.over - h);
      } else if (q.key === 'late') {
        st.tLeg += h;
        if (st.tLeg > P.lateTime) {
          chainBreak('Muộn họp thật rồi! Anh khách nhảy xuống xe chạy mất.',
            'Meeting missed! The late passenger jumps out and runs off.');
          return;
        }
      }
    }
    if (st.stage === 'pickup') {
      const p = st.pax[st.idx];
      const inP = dist(p.x, p.z) < P.pickupR;
      const hh = st.h && st.h[st.idx];
      if (hh && !hh.gone) {
        if (hh.st === 'idle') hh.respawn(p.x, p.z);   // bảo hiểm: khách đã xuống lề → về lại điểm đón
        if (hh.st === 'wait' && inP && s < 9) {
          if (onScooter()) {
            // LOI #56: khách đi tới, trèo lên, NGỒI im mới chuyển stage — openTalk/pause
            // không đụng được ở đây, nhưng quirk chỉ chạy khi stage drop/tea nên an toàn.
            const idx = st.idx;
            hh.board({
              onSeated: () => {
                if (!cur || cur.def.type !== 'taxi_chain5') return;
                const s2 = cur.st;
                if (s2.stage !== 'pickup' || s2.idx !== idx) return;
                const q2 = cur.def.quirks[idx] || {};
                s2.stage = 'drop';
                s2.over = 0; s2.tLeg = 0; s2.nagT = 0;
                toast('Đón ' + q2.name + ' — "' + q2.vi + '"', 'Picked up ' + q2.name, '#8aff6a');
                chainBeacon();
              },
            });
          } else chainNag(st, h,
            'Phải ngồi trên xe máy mới đón được khách',
            'You must be on the scooter to pick the passenger up');
        }
        return;
      }
      if (inP && s < 9) {   // headless/primitive fallback — cổng cũ nguyên văn
        st.stage = 'drop';
        st.over = 0; st.tLeg = 0; st.nagT = 0;
        npcGone(st.idx);   // khach len xeo: prop cua ho bien di, khong con dung cho den het chuoi
        toast('Đón ' + q.name + ' — "' + q.vi + '"', 'Picked up ' + q.name, '#8aff6a');
        chainBeacon();
      } else if (inP) chainNag(st, h,
        'Tới chỗ đón rồi, dừng hẳn xe lại cho khách lên',
        'At the pickup point but the passenger cannot board yet: too fast — slow down');
      return;
    }
    if (st.stage === 'tea') {
      const inT = dist(st.teaPt.x, st.teaPt.z) < P.teaR;
      if (inT && s < 9) chainAlightDrop('tea');   // LOI #56: khách xuống xe ở điểm trà sữa
      else if (inT) chainNag(st, h,
        'Tới quán trà sữa rồi, dừng hẳn xe lại mới mua được',
        'At the milk-tea stop but cannot stop there yet: too fast — slow down');
      return;
    }
    // stage 'drop'
    const dpt = st.drops[st.idx];
    if (dist(dpt.x, dpt.z) < P.dropR) {
      if (s < 9) {
        if (q.key === 'tea' && !st.teaDone) {
          st.teaDone = true;
          st.stage = 'tea';
          st.nagT = 0;
          toast('Chị khách trà sữa: "Ghé mua giúp em cốc trà sữa nhé!"',
            'Milk-tea passenger: "Grab me a milk tea on the way!"', '#ffd166');
          chainBeacon();
          return;
        }
        chainAlightDrop('drop');   // LOI #56: khách bước xuống, vào lề, rồi cuốc mới kết
      } else chainNag(st, h,
        'Tới nơi rồi, dừng hẳn xe lại cho khách xuống',
        'At the drop-off but the passenger cannot get off yet: too fast — slow down');
    }
  }

  // ---------------- panel HUD: objective + timer/bar (góc dưới trái) ----------------
  function panelTick() {
    if (phase === 'talk') return;             // keep the task on screen while people talk
    const job = phase === 'idle' ? errand : null;
    const give = phase === 'idle' && !!giverDef && !!giverSpot;
    const show = (phase === 'active' && cur) || give || job;
    el.panel.style.display = show ? 'block' : 'none';
    if (!show) return;
    const en = !!(ctx.state && ctx.state.lang === 'en');
    if (job) {
      el.pTitle.textContent = job.title;
      el.pObj.textContent = job.obj;
      // sua2 bug4 (choiC-1 mục 3): khoảng cách tới đích CỦA VIỆC itself —
      // goD() bám theo guide winner nên đơn Grap đang bật sẽ đè số của sidejob
      const jd = (job.x != null && isFinite(job.x)) ? fmtDist(dist(job.x, job.z)) : '';
      el.pProg.textContent = [jd, job.prog].filter(Boolean).join(' · ');
      el.pBar.style.display = 'none';
      return;
    }
    if (give) {
      // dòng mục tiêu: tìm người phát nhiệm vụ kế tiếp (cùng panel góc dưới-trái)
      el.pTitle.textContent = plainTitle(giverDef.title);
      el.pObj.textContent = giverObjLine();
      // sua2 bug4 (choiC-1 mục 3): LUÔN hiện khoảng cách tới người phát nhiệm vụ
      // itself — trước đây goD() bị đơn Grap đè số khi Grap thắng guide
      el.pProg.textContent = giverSpot ? fmtDist(dist(giverSpot.x, giverSpot.z)) : '';
      el.pBar.style.display = 'none';
      return;
    }
    const def = cur.def, st = cur.st, P = def.params;
    el.pTitle.textContent = plainTitle(def.title);
    // LOI #40 item 2: bread — objective nói rõ đang giao CHO AI, Ở ĐÂU (tên khách +
    // tên phố thật từ params.customers), bảng nhiệm vụ tự trả lời đủ, không cần mở map.
    let pObj = en ? def.objective.en : def.objective.vi;
    if (def.type === 'bread' && st.cust && st.cust[st.i]) {
      const c = st.cust[st.i];
      pObj = en ? 'Banh mi for ' + c.name + ' — ' + c.street + ' st.'
        : 'Giao bánh cho ' + c.name + ' — phố ' + c.street + ' (dừng lại chỗ có cờ)';
    }
    // VIEC code59 #5: only nudge toward a ride when OUR OWN scooter is near and
    // point at it — the old line pushed newcomers to grab any scooter (3 stars)
    const sv5 = ctx.startVehicle;
    const ownNear = !!(sv5 && sv5.state && sv5.group && sv5.group.parent &&
      Math.hypot(sv5.state.x - px(), sv5.state.z - pz()) < 100);
    if (def.num <= 5 && destOn && goD() > 120 && pst().onFoot && ownNear) {
      pObj += en ? ' · far: your own scooter is close — press E beside it'
        : ' · còn xa, ra xe của mình bấm E mà đi cho nhanh';
    }
    let prog = '', bar = -1;
    // type của chương tự vẽ tiến độ qua hud(st, def, en) → {prog, bar, obj?}
    const T = TYPES ? TYPES[def.type] : null;
    if (T && typeof T.hud === 'function') {
      let r = null;
      try { r = T.hud(st, def, en); } catch (e) { r = null; }
      r = r || {};
      if (r.obj != null) pObj = String(r.obj);   // mini-game ghi đè dòng mục tiêu (VIEC code163 v2)
      prog = r.prog != null ? String(r.prog) : '';
      bar = typeof r.bar === 'number' ? r.bar : -1;
    }
    else if (def.type === 'bread') {
      // LOI #40 item 2: progress theo dạng "(1/3)" của Q2B — số điểm ĐANG giao
      prog = (en ? 'Bread ' : 'Giao ') + (st.i + 1) + '/3 — ' +
        (en ? 'heat ' : 'nóng ') + Math.round(st.heat) + '%';
      bar = st.heat / P.heat0;
    } else if (def.type === 'taxi_map') {
      const leg = st.pickPhase ? (en ? 'Pick up John' : 'Đón John')
        : st.final ? (en ? 'To the bridge!' : 'Về cầu!')
        : (en ? 'Waypoint ' : 'Điểm chỉ đường ') + (st.leg + 1) + '/' + P.legs;
      prog = leg + ' — ' + Math.ceil(st.time) + 's';
      bar = st.time / P.time;
    } else if (def.type === 'park_gap') {
      prog = (en ? 'Hold still: ' : 'Giữ yên: ') + st.hold.toFixed(1) + '/' + P.hold + 's';
      bar = st.hold / P.hold;
    } else if (def.type === 'redline5') {
      prog = (en ? 'On the line: ' : 'Đúng vạch: ') + st.count + '/' + P.need +
        (st.strikes ? ' · ' + (en ? 'violations ' : 'vượt đèn ') + st.strikes + '/' + (P.strikes || 3) : '') +
        (st.bump ? (en ? ' — police car bumping!' : ' — đang bị xe công an đâm!') : '');
      bar = st.count / P.need;
    } else if (def.type === 'taxi_chain5') {
      const q = def.quirks[st.idx] || {};
      prog = (en ? 'Ride ' : 'Cuốc ') + (st.idx + 1) + '/5 (' + q.name + ') — ' +
        Math.ceil(st.time) + 's';
      bar = st.time / P.time;
    }
    el.pObj.textContent = pObj;
    // LOI #40 item 2: dòng tiến độ + khoảng cách còn lại tới đích (m) khi dẫn đường bật.
    // sua2 bug4 (choiC-1 mục 3): chỉ khi chính nhiệm vụ đang thắng guide — nếu
    // không goD() là đích của guide khác (VD đơn Grap) và đè sai số lên panel
    // mini-game đá luân lưu không có đích đi bộ → không phụ khoảng cách
    if (prog && destOn && isGuide('mission') && !st.llOn) prog += ' · ' + fmtDist(goD());
    el.pProg.textContent = prog;
    if (bar >= 0) {
      el.pBar.style.display = 'block';
      el.pFill.style.width = Math.round(Math.max(0, Math.min(1, bar)) * 100) + '%';
    } else el.pBar.style.display = 'none';
  }

  // hiệu ứng gõ chữ cho intro/hộp thoại + tự đóng thẻ chương.
  // Chạy trong frame(dt): khi paused thì update(h) dừng nhưng frame vẫn chạy.
  function typeTick(dt) {
    if (intro && intro.chars < intro.full.length) {
      intro.chars = Math.min(intro.full.length, intro.chars + dt * 30);
      el.inTx.textContent = intro.full.slice(0, Math.floor(intro.chars));
    }
    if (dlg && dlg.chars < dlg.full.length) {
      dlg.chars = Math.min(dlg.full.length, dlg.chars + dt * 38);
      el.dTx.textContent = dlg.full.slice(0, Math.floor(dlg.chars));
    }
    if (phase === 'card' && cardTimer > 0) {
      cardTimer -= dt;
      if (cardTimer <= 0) closeCard();
    }
  }

  // ---------------- phím ----------------
  // Q: nói chuyện với người phát nhiệm vụ (KeyQ trống — xem audit phím redlight.js).
  // Enter/Space/Esc/1–3 chỉ bị nuốt khi UI cốt truyện đang mở;
  // màn hình Phây do phay.js nhận (nó đứng trước story trong ADDONS).
  const DIGIT = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 };
  function key(e) {
    if (e.repeat) return false;
    const c = e.code;
    if (phase === 'intro') {
      // No Space here: intro does not pause the sim, so Space must stay the brake key.
      if (c === 'Enter' || c === 'NumpadEnter') { introAdvance(); return true; }
      if (c === 'Escape') { skipIntro(); return true; }    // the screen says Esc skips: only that, no pause menu
      return false;
    }
    if (phase === 'card') {
      if (c === 'Escape') { closeCard(); return true; }
      if (c === 'Enter' || c === 'NumpadEnter') { closeCard(); return true; }
      return false;
    }
    if (phase === 'talk' && dlg) {
      // riding with Space (brake) held or tapped must not skip the first line of a talk that just popped up
      if (c === 'Space' && performance.now() - dlg.t0 < 900) return true;
      if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { dlgAdvance(); return true; }
      if (c === 'ArrowLeft') { dlgBack(); return true; }
      // fix(v1-mis): hop thoại CO lua chon bat buoc phai tra loi. Escape truoc day goi
      // dlgClose(false) ngay lap tuc, khong doc dlg.closable (truong do ghi tai :389
      // nhung khong no doc bao gio). taxiAskLeg() (:691-713) khong truyen after, chi
      // onPick moi set st.waypoint va tat st.pickPhase => dong bang Escape o chiec
      // chuyen 2/3 de lai pickPhase=false, waypoint=null, final=false: khong nhanh nao
      // trong updTaxiMap (:1005-1030) con fire nua => nhiem vu mat duong hoan thanh,
      // ton het P.time roi failMission(). Nuot Escape khi dang cho chon 1/2/3.
      if (c === 'Escape') {
        const mustPick = !!dlg.choices && dlg.choices.length > 0 && !dlg.closable;
        if (!mustPick) dlgClose(false, true);
        return true;
      }
      if (dlg.choices && el.dCh.style.display === 'flex' && DIGIT[c] != null) {
        pickChoice(DIGIT[c]);
        return true;
      }
      return false;
    }
    if (ctx.state && ctx.state.paused) return false;   // pause menu owns the keys; giver talk only while playing
    // phím riêng của type chương (chỉ khi nhiệm vụ đang active); trả true = đã dùng phím
    if (phase === 'active' && cur) {
      const T = TYPES ? TYPES[cur.def.type] : null;
      if (T && typeof T.key === 'function') {
        let used = false;
        try { used = !!T.key(e, cur.st, cur.def, K); } catch (e2) { used = false; }
        if (used) return true;
      }
    }
    if (c === KEY && !e.repeat && phase === 'idle' && nearGiverNow && giverDef) {
      talkToGiver();
      return true;
    }
    return false;
  }

  // ---------------- hook addon ----------------
  function start() {
    buildDom();
    ready = true;
    // IntroSeen: mở lại game với save đã xong chương trước → hiện thẻ chương kế tiếp
    // (save cũ không có cardSeen đã được reconcileDone đánh dấu lúc load).
    if (!save.introSeen) runIntro();
    else { placePending = true; maybeCard(); }   // coming back: start near the next job, like after the intro
  }
  function update(h) {
    if (!ready) return;   // main.js steps addons from page load, before start()
    ensureGiver();
    // VIEC 2026-12-26: nhãn "Tên !" chỉ hiện khi gần ≤ 30 m (trước: kim cương xoay)
    if (giverMark && giverSpot) {
      giverMark.visible = Math.hypot(px() - giverSpot.x, pz() - giverSpot.z) < 30;
    }
    if (placePending && phase === 'idle') placeNearGiver();
    // still looking for the very first job: no police yet; cleanupMission() opens it up afterwards
    if (phase === 'idle' && !save.done.length && ctx.police && ctx.police.heatCap === 3) {
      ctx.police.heatCap = 0; ctx.police.chaseGate = 'ped';
    }
    // LOI #40: dẫn đường tới đích (mark minimap/map lớn + route đường phố + mũi tên
    // mép màn hình + mark #st-dest trong khung nhìn). Đặt ở đây (không phải frame)
    // để debug.info().dest chạy được cả headless.
    destTick(h);
    trailTick();
    promptTick();
    paxStep(h);   // LOI #56: bước pax chạy ở mọi phase active (trước curUpd để mission thấy st mới)
    // VIEC code59 #4: mission bars only tick while the world runs — a board that
    // stops the game (L, big map → state.paused) or the shop panel (does not
    // pause) must freeze the drain. A police chase pauses nothing: still drains.
    if (phase === 'active' && !boardStopped()) curUpd(h);
    // Lưới an toàn cho kết: mở game với save đã xong HẾT nhiệm vụ của 10 chương
    // (chương 7–10 được thêm sau khi save này đã chạy hết) → kích hoạt kết luôn,
    // không đợi thắng thêm nhiệm vụ. Rẻ: chỉ quét khi đủ 10 chương và chưa kết.
    if (!cur && phase === 'idle' && !save.ending && CHAPTERS.length === 10 && !nextMission()) maybeEnding();
  }
  // ---------------- K.cue: hiệu lệnh nhịp lớn giữa màn hình ----------------
  // Chương gọi lúc cửa sổ nhịp mở ('open'): chữ to + màu nổi, tự mờ dần rồi ẩn.
  // Headless (smoke test không DOM): no-op — không ảnh hưởng logic thắng/thua.
  function cueShow(vi, en, col, secs, scale) {
    if (!hasDom || !domBuilt || !el.cue) return;
    cueMax = cueT = secs > 0 ? secs : 0.8;
    el.cue.innerHTML = String(vi == null ? '' : vi) +
      (en ? '<small>' + String(en) + '</small>' : '');
    el.cue.style.color = col || '#ffd166';
    // code133: combo chữ to dần — scale 2, 3, 4… nhân với cỡ gốc của #st-cue
    // VIEC code163 v2: cho phép scale < 1 ("VÀOOOO!" nhỏ lại 0,5 để không che khung thành)
    el.cue.style.fontSize = scale && Math.abs(scale - 1) > 0.01
      ? 'calc(clamp(30px,6vw,64px) * ' + Math.min(Math.max(scale, 0.4), 4) + ')' : '';
    el.cue.style.opacity = '1';
    el.cue.style.display = 'block';
  }
  function cueTick(dt) {
    if (!domBuilt || !el.cue || el.cue.style.display === 'none') return;
    cueT -= dt;
    if (cueT <= 0 || !cur) { el.cue.style.display = 'none'; return; }
    const k = cueT / (cueMax || 1);
    el.cue.style.opacity = k < 0.35 ? (k / 0.35).toFixed(2) : '1';
  }

  function frame(dt) {
    fadeBeacons();
    // VIEC round 2 #2: lá cờ phải hướng mặt màu về người đang tới. Một lần xoay
    // lúc setBeacon chỉ chĩa về vị trí player lúc đó (thường là phía khác đường),
    // nên trên đường tới cờ nghiêng ngang/lộn ngược. Xoay lại mỗi frame render
    // (rẻ: vài đối tượng) — chạy cả lúc paused nên ảnh headless cũng đúng.
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      if (b.userData && b.userData.waymark === 'flag') {
        b.rotation.y = Math.atan2(px() - b.position.x, pz() - b.position.z);
      }
    }
    cast.tick(Math.min(dt, 0.1));                    // people keep breathing while a talk box is open
    if (!domBuilt) return;
    typeTick(dt);
    panelTick();
    arrowTick(dt);
    cueTick(dt);
  }

  // ---------------- API test/debug: GH.story.debug ----------------
  const debug = {
    // VIEC round 2: PILOT reads the logic destination list (beaconInfo) — markers
    // are flags/paint now and carry no shape to scan for.
    beacons() { return beaconInfo.map((b) => ({ x: b.x, z: b.z, color: b.color, label: b.label })); },
    // test: giải spot như start() làm — places_test cần toạ độ giver của mission
    // taxi (giverPos null vì giver là hành khách, không có beacon riêng)
    resolveSpot(s) {
      try { const p = resolveSpot(s); return p ? { x: p.x, z: p.z } : null; } catch (e) { return null; }
    },
    info() {
      const nx = nextMission();
      // VIEC code48 #4: tên người giao — đang chờ ở giver (idle) hoặc đang làm (cur)
      const gd = giverDef || (cur && cur.def);
      return {
        phase, introSeen: !!save.introSeen, done: save.done.slice(),
        cardSeen: save.cardSeen.slice(),
        chKeys: Object.keys(save).filter((k) => k !== 'introSeen' && k !== 'done' && k !== 'cardSeen' && k !== 'paid'),
        next: nx ? nx.id : null,
        cur: cur ? cur.def.id : null,
        giver: giverDef ? giverDef.id : null,
        // VIEC code48 #4: tên người giao (báo "tới gặp <tên> làm lại" khi gục giữa nhiệm vụ)
        giverName: gd && gd.giver ? (gd.giver.short || gd.giver.name || '') : '',
        giverPos: giverSpot ? { x: giverSpot.x, z: giverSpot.z } : null,
        nearGiver: nearGiverNow,
        placePending, placed: placeDone,
        // LOI #40: đích + route hiện hành cho automated test (headless chạy được)
        dest: destOn ? { x: destX, z: destZ, label: destLabel, d: Math.round(destD), way: Math.round(goD()), inView: destInView, aim: aimOn ? { x: aimX, z: aimZ } : null } : null,
        routeN, routeMs: Math.round(routeMs * 10) / 10,
        guideRoute: guideRouteOn,   // VIEC code86: tuyến vàng nhiệm vụ đang bật/tắt
        // LOI #47: toạ độ tuyến (world, 0.1 m) để test kiểm tra tuyến bám đường phố
        route: routePts ? routePts.map((p) => [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]) : null,
        obj: phase === 'idle' && giverDef ? giverObjLine() : null,
        ending: !!save.ending,
        // thoại của hộp thoại cuối cùng đã mở (headless smoke đọc được nội dung)
        lastTalk: lastTalk ? lastTalk.map((l) => (l && l.vi != null ? l.vi : String(l == null ? '' : l))).join(' | ') : null,
      };
    },
    // bản sao primitives của state nhiệm vụ hiện tại (bỏ Object3D/obj tham chiếu)
    state() {
      if (!cur) return null;
      const o = { type: cur.def.type };
      for (const k in cur.st) {
        const v = cur.st[k];
        if (v == null || typeof v !== 'object') o[k] = v;
      }
      if (cur.st.watch) o.watchT = cur.st.watch.stopT;
      // LOI #40: toạ độ 3 điểm giao bánh (test Teleport tới từng đích để chụp màn hình)
      if (cur.def.type === 'bread' && Array.isArray(cur.st.stops)) o.stops = cur.st.stops.map((p) => ({ x: Math.round(p.x), z: Math.round(p.z) }));
      // VIEC code163: st.ll (mini-game luân lưu ch2m9) là object nên vòng trên bỏ
      // qua — expose bản sao các trường cần để smoke test/bot lái được trò.
      if (cur.st.ll) {
        const l = cur.st.ll;
        o.ll = {
          phase: l.phase, kick: l.kick, goals: l.goals, set: l.set,
          time: l.time, aim: l.aim, power: l.power, powT: l.powT,
          lean: l.lean, leanSide: l.leanSide, leanAt: l.leanAt,
          lastSpaceT: l.lastSpaceT, done: l.done,
          cat: l.cat ? { lat: l.cat.lat, done: l.cat.done, t0: l.cat.t0 } : null,
        };
      }
      // LOI #56: handle pax là object nên vòng trên bỏ qua — hiện lại trạng thái cho test
      o.paxCount = paxes.length;
      if (paxes.length) o.pax = paxes.map((p) => p.st);
      return o;
    },
    // start thẳng nhiệm vụ (bỏ qua thoại giver) — id cụ thể ở MỌI chương, hoặc nhiệm vụ kế tiếp
    start(id) {
      buildDom(); // debug.start có thể chạy trước addon start() (el.dlg chưa tồn tại) — K.talk sẽ ném
      const m = id ? allMissions().find((x) => x.id === id) : nextMission();
      if (!m) return false;
      if (phase === 'intro') skipIntro();
      else if (phase === 'card') closeCard();
      if (dlg) dlgClose(true);
      removeGiver();
      startMission(m);
      return !!(cur && cur.def.id === m.id);
    },
    // complete thẳng: redline5 chạy đủ chuỗi anh Phong (hoso + Phây), còn lại succeed()
    complete(id) {
      buildDom();
      if (phase === 'intro') skipIntro();
      else if (phase === 'card') closeCard();
      const m = id ? allMissions().find((x) => x.id === id) : (cur ? cur.def : nextMission());
      if (!m) return false;
      if (dlg) dlgClose(true);
      if (!cur || cur.def.id !== m.id) {
        if (!debug.start(m.id)) return false;
      }
      if (cur.def.type === 'redline5' && !cur.st.bump) {
        cur.st.count = cur.def.params.need;
        cur.st.done = true;
        phongSequence();
        return true;
      }
      succeed();
      return true;
    },
    fail() { if (cur) { failMission(); return true; } return false; },
    reset() {
      save.done = []; save.introSeen = false; save.cardSeen = []; save.paid = [];
      // Xóa luôn tiến độ riêng của chương (save.ch2, save.ch3, cờ kiểu ch3.breakup...).
      // Giữ NGUYÊN object save — K.save đang giữ tham chiếu object này, chỉ xóa field.
      for (const k of Object.keys(save)) {
        if (k !== 'introSeen' && k !== 'done' && k !== 'cardSeen' && k !== 'paid') delete save[k];
      }
      persist();
      if (cur) { cleanupMission(); cur = null; }
      if (dlg) dlgClose(true);
      removeGiver();
      placePending = false; placeDone = false;
      phase = 'idle';
      return true;
    },
    // Seam test: thay save bằng shape cho trước (mô phỏng save cũ khi mở game — đường
    // localStorage chỉ chạy có DOM). Mutate tại chỗ + reconcileDone giống lúc load.
    load(o) {
      for (const k of Object.keys(save)) delete save[k];
      Object.assign(save, { introSeen: false, done: [], cardSeen: [], paid: [] }, o || {});
      reconcileDone(save);
      persist();
      return true;
    },
  };

  // item 18: isActive is exposed so world-event addons (nails, dogthief, events,
  // fuelsos, pursuit, feed) can stay quiet while a story mission runs.
  // busy(): cho events.js biết đang giữa nhiệm vụ truyện — sự kiện đường phố
  // (xe chết máy chắn lộ trình...) tự hủy, không làm kẹt người lái.
  const api = { key, start, update, frame, debug, titleOf: (id) => { for (const c of CHAPTERS) for (const m of (c && c.missions) || []) if (m.id === id) return typeof m.title === 'string' ? m.title : (m.title && m.title.vi) || ''; return ''; }, nearGiver: () => nearGiverNow, isActive: () => !!cur, racing: () => !!cur && /^ch7_(tayrace|bet)$/.test(cur.def.type), busy: () => phase === 'active' || phase === 'talk' || phase === 'post',   // con_lai #3: 'post' = bảng chọn caption FB đang mở — sự kiện đường phố phải im
    // sidejobs.js dùng lại khung thoại + hành khách của cốt truyện (VIEC A.2/A.4)
    get errandNow() { return errand; },
    errand(e) { errand = e ? Object.assign({ guide: true, color: GUIDE_COL.side.hex }, e) : null; return errand; },
    // VIEC code86: mission route line — 51_mmenu.js toggles it from "Chỉ đường"; returns new state
    toggleGuideRoute() { guideRouteOn = !guideRouteOn; return guideRouteOn; },
    setGuideRoute(on) { guideRouteOn = !!on; return guideRouteOn; },
    talk: (lines, opts) => openTalk(lines, opts), pax: (opts) => paxSpawn(opts),
    // code160: bỏ giữa chừng ≠ hết giờ — thoại nói đúng nguyên nhân
    get over() { return !!save.ending; },
    // after the ending: Minh is out of prison, back where the story began
    placeAtFirst() {
      const m = CHAPTERS[0] && CHAPTERS[0].missions[0], P = ctx.player;
      if (!m || !P) return false;
      try {
        if (P.state && P.state.vehicle && P.detachVehicle) P.detachVehicle();
        if (ctx.police && ctx.police.setHeat) ctx.police.setHeat(0);
        if (ctx.state) ctx.state.dayT = 1 / 24;        // 7:00
        if (P.state && !P.state.dead) P.state.health = 100;
      } catch (e) { /* the walk home still works */ }
      placeNearGiver(kerb(resolveSpot(m.giver.spot)), 8);
      return true;
    },
    giveUp() { if (phase === 'active') failMission([{ sp: '', vi: 'Bỏ nhiệm vụ giữa chừng rồi. Khi nào sẵn sàng thì nhận việc lại nhé!' }]); } };
  ctx.story = api;
  // Q1C mục 5: hook native cho QA đọc trạng thái chuyện — bản đóng gói không
  // còn file src riêng để Fetch interception cần tìm, hook này chạy thẳng.
  // LOI #68: thêm __pax (registry hành khách) — trước đây chỉ lib.py chèn khi
  // chạy repo, nên spin.py trên bản dist crash ở window.__pax (thiếu hook).
  try { window.__cur = () => cur; window.__pax = () => paxes; } catch (e) { /* không phải trình duyệt */ }
  return api;
}
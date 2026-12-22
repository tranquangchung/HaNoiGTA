// 40_missions.js — 15 missions over 4 story chapters: the arc of a Hanoi xe-om rider.
// createMissions(ctx) -> missions. ctx = {THREE, scene?, city, player, traffic, police?, hud, audio, night?}
// Objective engine types: deliver / race / taxi / escape / train / lantern / final.
// Chapter gating (needs 0/3/7/11 done) + story toasts + menu API (select/chapters/getStory/getPrologue).
// No top-level side effects; deterministic (seeded rng for spot picking).

import { KIT, LAYOUT, TUN, mulberry32, clamp } from './00_const.js';
// race fix: story-race rivals use the same scooter factory as the traffic fleet
import { buildScooter } from '../world/36_scooter.js';

const SAVE_KEY = 'hanoi36_save';
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

// ---- prologue shown by the mission menu before chapter 1 ----
const PROLOGUE = {
  vi: 'Hà Nội về đêm không ngủ — và cũng chẳng chờ ai. Bạn là một tay xe ôm mới vào nghề: ' +
      'một chiếc xe máy cũ, hai tay ga, và một thành phố trăm tuổi đang chờ câu chuyện của bạn.',
  en: 'Hanoi at night never sleeps — and never waits. You are a rookie xe-om rider: ' +
      'one old motorbike, two throttles, and a hundred-year-old city waiting for your story.',
};

// ---- the four chapters; need = completed missions required to unlock ----
const CHAPTERS = [
  { n: 1, vi: 'Tập sự', en: 'Rookie', need: 0,
    blurb: { vi: 'Một chiếc xe cũ, hai tay ga — Hà Nội bắt đầu bằng những chuyến nhỏ nhất.',
             en: 'An old scooter, two throttles — Hanoi begins with the smallest trips.' } },
  { n: 2, vi: 'Lăn bánh', en: 'Rolling', need: 3,
    blurb: { vi: 'Bánh xe đã quen đường, tên tuổi bắt đầu bay trong giới xe ôm.',
             en: 'Wheels know the roads now — your name spreads among the riders.' } },
  { n: 3, vi: 'Làm lớn', en: 'Big leagues', need: 7,
    blurb: { vi: 'Tiền nhiều hơn, nhưng bóng tối cũng bám đuôi dày hơn.',
             en: 'More money — and more shadows on your tail.' } },
  { n: 4, vi: 'Huyền thoại', en: 'Legend', need: 11,
    blurb: { vi: 'Chuyến cuối cùng luôn dài nhất — và thành phố sẽ nhớ tên bạn mãi.',
             en: 'The last ride is always the longest — and the city will remember your name.' } },
];

// ---- story lines per mission (iv/ie = intro vi/en, ov/oe = outro vi/en) ----
const STORY = {
  1: {
    iv: 'Ngày đầu làm xe ôm, cô hàng xén ở phố Cổ dúi vào tay bạn ba phần bánh mì còn nóng: ' +
        '"Tài trẻ, giao nhanh lên kẻo nguội!"',
    ie: 'First day on the xe-om job — the Old Quarter grocer shoves three hot banh mi into your ' +
        'hands: "Kid, deliver fast before they go cold!"',
    ov: 'Cô hàng xén mỉm cười: "Tài xe ôm đáng tin rồi đó nhé — mai lại phố Cổ nha."',
    oe: 'The grocer smiles: "A rider you can trust now — come back to the Old Quarter tomorrow."',
  },
  2: {
    iv: 'Một khách du lịch nước ngoài vẫy bạn bên hồ Gươm: "Đến cầu Long Biên chụp ảnh với — ' +
        'lái êm thôi, tôi sợ bị chặt chém lắm!"',
    ie: 'A foreign tourist waves you by Hoan Kiem lake: "Drive me to Long Bien bridge for photos — ' +
        'smooth riding, please. I am scared of being ripped off!"',
    ov: 'Những tấm ảnh cầu Long Biên đẹp tuyệt. Khách nước ngoài cúi đầu cảm ơn — ' +
        'thành phố bắt đầu thân thiện với bạn.',
    oe: 'The Long Bien photos turn out stunning. The tourist bows in thanks — ' +
        'the city is starting to feel friendly.',
  },
  3: {
    iv: 'Người địa phương bảo: muốn giống dân phố Cổ chính hiệu, phải biết vượt phố tàu đúng giờ tàu về.',
    ie: 'The locals say: to be truly Old Quarter, you must cross Train Street right at train time.',
    ov: 'Vượt qua kịp khi tàu rít qua — biệt danh "tài phố tàu" bắt đầu quen với bạn.',
    oe: 'You slip through just as the train screams past — the nickname "Train Street rider" starts sticking.',
  },
  4: {
    iv: 'Bà cụ ở Tháp Rùa nhờ bạn thắp giúp 10 chiếc đèn lồng trước đêm hội — ' +
        '"Đêm hội mà thiếu đèn thì phí cả thành phố."',
    ie: 'An old lady at Turtle Tower asks you to light 10 lanterns before the festival night — ' +
        '"A festival without lanterns would waste the whole city."',
    ov: 'Bà cụ nắm tay bạn: "Thành phố sẽ nhớ kẻ vì mình mà đạp xe ban đêm." — và bạn biết mình sẽ còn quay lại.',
    oe: 'The old lady takes your hand: "This city remembers those who ride for it at night." — ' +
        'and you know you will come back.',
  },
  5: {
    iv: 'Băng tay đua hồ Tây chặn đầu bạn: "Một vòng hồ, ai nhanh hơn thì mời nước — còn không thì biết tay."',
    ie: 'The West Lake racing crew blocks your way: "One lap of the lake — the winner buys the drinks, ' +
        'the loser had better know his place."',
    ov: 'Bạn cán đích đầu tiên. Cả băng reo hò: "Từ nay đua hồ Tây có chỗ của mày!"',
    oe: 'You take the flag first. The whole crew roars: "From now on, West Lake racing has a place for you!"',
  },
  6: {
    iv: 'Chợ đêm cần tay giao nhanh: 5 suất lẩu nóng phải tới tay khách trước khi nước dùng nguội — ' +
        'chủ chợ đứng cân từng cân, không sai một lạng.',
    ie: 'The night market needs a fast runner: 5 steaming hotpot sets, delivered before the broth cools — ' +
        'the market boss weighs every gram, not one off.',
    ov: 'Cả 5 suất còn bốc khói. Chủ chợ gật đầu — chữ "uy tín" của bạn bắt đầu chạy trong giới buôn đêm.',
    oe: 'All 5 sets still steaming. The market boss nods — your name for honesty starts spreading ' +
        'through the night traders.',
  },
  7: {
    iv: '11 giờ đêm, một hành khách run rẩy lên xe: "...đi chậm thôi anh, em sợ xe nhanh lắm. ' +
        'Đến Ba Đình trước nửa đêm nhé."',
    ie: '11 PM, a trembling passenger climbs on: "...drive slow, please, I am scared of fast bikes. ' +
        'Ba Dinh before midnight, okay?"',
    ov: 'Bạn đặt chân xuống Ba Đình đúng 11h57. Hành khách thì thầm: "Lần sau em chỉ dám đi xe của anh thôi."',
    oe: 'You set her down at Ba Dinh at 11:57 sharp. The passenger whispers: ' +
        '"Next time, I will only ride with you."',
  },
  8: {
    iv: 'Gã áo đỏ bên hồ đẩy tờ cược qua mặt bàn cờ: "Cược tiền trên chính tay lái nhé. ' +
        'Thua là mất, thắng thì... lấy cả."',
    ie: 'The man in red by the lake slides his bet across the chess table: "Bet money on your own ' +
        'handlebars. Lose, you pay. Win... you take it all."',
    ov: 'Gã áo đỏ vỗ tay cái rầm: "Cược ăn tiền, người cũng vậy. Giới xe ôm đang để ý mày đó."',
    oe: 'The man in red slaps the table: "You win money, and you win respect. ' +
        'The rider world is watching you now."',
  },
  9: {
    iv: 'Người đàn ông mũ đen ở quán cà phê góc phố: "Giao cái thùng này tới 4 địa chỉ. ' +
        'Đừng mở, đừng hỏi, đừng chậm." Anh ta trả trước bằng ánh mắt.',
    ie: 'The man in the black hat at the corner cafe: "Take these crates to 4 addresses. Do not open, ' +
        'do not ask, do not be late." He pays in advance with his eyes.',
    ov: 'Thùng cuối cùng đã hết. Trên mặt bàn chỉ còn mẩu giấy: "Còn một chuyến nữa. Nếu bạn dám."',
    oe: 'The last crate is gone. On the table only a note remains: "One more ride. If you dare."',
  },
  10: {
    iv: 'Từ chiếc thùng hôm trước, xe lạ bám bạn cả tuần. Hôm nay còi công an rú lên phía sau — ' +
        'bốn sao, không đường lui. Sống sót 75 giây.',
    ie: 'Ever since that crate, strange cars have tailed you all week. Today the sirens flare behind you — ' +
        'four stars, no way out. Survive 75 seconds.',
    ov: 'Bạn hất đổ đuôi cảnh sát trong hẻm phố Cổ. Nhưng điện thoại reo — số lạ. Mọi chuyện mới chỉ bắt đầu.',
    oe: 'You shake the police in the Old Quarter alleys. But your phone rings — an unknown number. ' +
        'This is only the beginning.',
  },
  11: {
    iv: 'Ba tay đua từng vô địch phố cũ lập kèo: thắng cả ba trên đường hồ Tây, ' +
        'họ sẽ công nhận bạn là đối thủ duy nhất.',
    ie: 'Three former champion riders make a wager: beat all three on the West Lake road, ' +
        'and they will recognize you as their only rival.',
    ov: 'Ba nhà vô địch nhường đường: "Hồ Tây đã có vua mới — nhớ kỹ cái tên này."',
    oe: 'The three champions yield the road: "West Lake has a new king — remember that name well."',
  },
  12: {
    iv: 'Đêm hội đèn — 15 chiếc đèn lồng rải khắp Hà Nội phải được thắp trước nửa đêm. ' +
        'Cả thành phố đang chờ ngọn lửa của bạn.',
    ie: 'Lantern festival night — 15 lanterns scattered across Hanoi must be lit before midnight. ' +
        'The whole city waits for your flame.',
    ov: '15 ngọn sáng soi mặt hồ. Cả Hà Nội cùng nín thở một giây — rồi reo hò.',
    oe: 'Fifteen flames mirror on the water. All Hanoi holds its breath for one second — then cheers.',
  },
  13: {
    iv: 'Cuộc gọi từ gã mũ đen: cái thùng hôm trước chứa bằng chứng một vụ cướp đất. ' +
        'Ba tập hồ sơ cuối, ba địa danh — giao trước khi bằng chứng tới tay kẻ muốn làm nó biến mất.',
    ie: 'A call from the man in the black hat: the crate held proof of a land grab. Three final folders, ' +
        'three landmarks — deliver them before the evidence vanishes.',
    ov: 'Tập hồ sơ cuối đến tay phóng viên. Sáng sau, báo đưa tin lớn trang nhất. ' +
        'Hà Nội nợ bạn một lời cảm ơn — coi như món nợ đó đã trả.',
    oe: 'The last folder reaches a journalist. Next morning it runs on the front page. ' +
        'Hanoi owes you a thank-you — consider that debt settled.',
  },
  14: {
    iv: 'Chuyến cuối trước khi giải nghệ: giao 2 kiện hàng tới hai địa danh, ' +
        'trong khi công an vẫn chưa tha cho bạn.',
    ie: 'The last ride before retirement: deliver 2 crates to two landmarks ' +
        'while the police still will not let you go.',
    ov: 'Bạn dựng xe bên hồ, hút một hơi. Giải nghệ ư? Chưa hết truyện đâu...',
    oe: 'You park by the lake and take a long drag. Retire? The story is not over yet...',
  },
  15: {
    iv: 'Cuộc đua lớn nhất năm trên đường hồ Tây: ba nhà vô địch, gã áo đỏ, và cả thành phố đều về dự. ' +
        'Thắng — bạn thành huyền thoại.',
    ie: 'The biggest race of the year on the West Lake road: the three champions, the man in red, ' +
        'and the whole city watching. Win — and you become a legend.',
    ov: 'EPILOGUE — Bạn cán đích đầu tiên. Cả đường hồ Tây hô tên bạn. Từ anh xe ôm trắng tay đến huyền ' +
        'thoại phố Hà Nội: truyện của bạn vẫn còn dài, nếu bạn quay lại.',
    oe: 'EPILOGUE — You take the flag first. The whole West Lake road chants your name. From a broke ' +
        'scooter rider to a Hanoi legend: your story goes on, if you come back.',
  },
};

export function createMissions(ctx) {
  const THREE = ctx.THREE || null;
  const city = ctx.city || {};
  const pois = city.pois || {};
  const rng = mulberry32(40401);

  // ---- fallbacks so missions work before/without the full city ----
  const lake = pois.lake || LAYOUT.lake;
  const tay = pois.tayLake || LAYOUT.tayLake;
  const oq = pois.oqCenter || { x: (LAYOUT.oq.x0 + LAYOUT.oq.x1) / 2, z: (LAYOUT.oq.z0 + LAYOUT.oq.z1) / 2 };
  const trainSt = pois.trainSt || LAYOUT.trainSt;
  const longBien = pois.longBien || LAYOUT.longBien;
  const baDinh = pois.baDinh || LAYOUT.baDinh;
  const turtle = pois.turtle || LAYOUT.turtle;
  const marketSpots = (pois.marketSpots && pois.marketSpots.length >= 3)
    ? pois.marketSpots.slice(0, 12)
    : Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2;
        return { x: oq.x + Math.cos(a) * 180, z: oq.z + Math.sin(a) * 220 };
      });
  const lanternPts = (pois.lanterns && pois.lanterns.length >= 10)
    ? pois.lanterns.slice(0, 10)
    : Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const r = 300 + (i % 3) * 160;
        return { x: Math.cos(a) * r, z: Math.sin(a) * r };
      });
  // Wider scatter for the 15-lantern festival mission (#12).
  // BUG (measured, /tmp/v1c3/lantern_pool.mjs): v1 ships exactly 10 real lanterns
  // (20_city.js:2241), so the old `length >= 15` test always failed and threw the
  // real ones away for a ring of 15 points around the ORIGIN. One of them,
  // (-644,-344), is inside the West Lake ellipse (k=0.744 < 1): the shore
  // colliders + the 30_player.js water safety net make it unreachable, so
  // data.count could never reach 15 and #12 (350000 VND) was uncompletable.
  // FIX: real lanterns first, then market spots, then a water-filtered ring as
  // top-up — every point is a place the city actually built, and >= 30 m apart so
  // one pickup cannot clear two beacons.
  const landOk = (x, z) => (typeof city.waterAt === 'function' ? !city.waterAt(x, z) : true);
  const lanternWide = (() => {
    const out = [];
    const add = (s) => {
      if (out.length >= 15 || !s || !landOk(s.x, s.z)) return;
      if (out.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 30)) return;
      out.push({ x: s.x, z: s.z });
    };
    for (const s of (pois.lanterns || [])) add(s);
    for (const s of marketSpots) add(s);
    for (let k = 0; k < 4 && out.length < 15; k++) {
      for (let i = 0; i < 15 && out.length < 15; i++) {
        const a = (i / 15) * Math.PI * 2 + 0.7 + k * 0.13;
        const r = 340 + k * 130;
        add({ x: Math.cos(a) * r, z: Math.sin(a) * r });
      }
    }
    // chi dat khi thanh pho khong co du du (cay gia): giong chan cu cua pickSpots
    while (out.length < 15) out.push({ x: oq.x + out.length * 50, z: oq.z });
    return out;
  })();
  // race ring: prefer a city.roads ring near West Lake, else a circle on the lakeshore road
  let ring = null;
  const rings = (city.roads && city.roads.rings) || [];
  for (const rg of rings) {
    if (rg.r && Math.hypot(rg.x - tay.x, rg.z - tay.z) < rg.r + 260) { ring = { x: rg.x, z: rg.z, r: rg.r }; break; }
    if (rg.x0 !== undefined) {
      const cx = (rg.x0 + rg.x1) / 2, cz = (rg.z0 + rg.z1) / 2;
      const rr = Math.max(Math.abs(rg.x1 - rg.x0), Math.abs(rg.z1 - rg.z0)) / 2;
      if (Math.hypot(cx - tay.x, cz - tay.z) < rr + 320) { ring = { x: cx, z: cz, r: rr }; break; }
    }
  }
  if (!ring) ring = { x: tay.x, z: tay.z, r: (tay.rx + tay.rz) / 2 + 30 };
  const shoreA = 1.25; // taxi pickup: south-east shore of Hoan Kiem
  const taxiPickup = { x: Math.cos(shoreA) * lake.rx * 1.12, z: Math.sin(shoreA) * lake.rz * 1.12 };
  // Long Bien deck centreline (z = longBien.z), NOT z+26: +26 sat in the Red
  // River (RIVER_HW=110) — the rail collider stops deck vehicles at z≈-153.6,
  // ~19.6 m from the dest, so dist<13 could never fire (user bug 2026-12-09:
  // "đi đến giữa cầu thì ko đi được tiếp"). y=9 = flat deck top at mid-span.
  const taxiDest = { x: (longBien.x0 + longBien.x1) / 2, z: longBien.z, y: 9 };
  const baDinhPt = { x: baDinh.x ?? -620, z: baDinh.z ?? 120 };
  // landmark pool for deliver-type spot picks (ch3/ch4 runs)
  const landmarkPool = [
    { x: oq.x, z: oq.z },
    { x: turtle.x, z: turtle.z },
    { x: baDinhPt.x, z: baDinhPt.z },
    { x: (longBien.x0 + longBien.x1) / 2, z: longBien.z, y: 9 }, // deck centre (z+20 was river)
    { x: trainSt.x, z: (trainSt.z0 + trainSt.z1) / 2 },
    { x: ring.x - ring.r, z: ring.z },
    { x: taxiPickup.x, z: taxiPickup.z },
  ];

  // ---- save / load ----
  let money = 0;
  const done = new Set();
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return { money, done: [...done] };
      const s = JSON.parse(raw);
      money = s.money || 0;
      done.clear();
      (s.done || []).forEach((id) => done.add(id));
      // reload giua cuoc: tra lai phi cuoc cua nhiem vu chua hoan thanh (xem FEE_KEY o duoi)
      const refunded = refundFee();
      if (ctx.player && ctx.player.state) ctx.player.state.money = money;
      if (refunded > 0) {
        // main.js:330 loadSave() runs AFTER missions.load() (:298) and overwrites
        // player.state.money from THIS blob, so the refund has to be on disk immediately
        // (an autosave is up to 10s away). Rewrite the same blob changing only `money`, so
        // saveGame()'s weapon/helmet/lang/muted fields survive untouched.
        s.money = money;
        localStorage.setItem(SAVE_KEY, JSON.stringify(s));
        toast('Hoàn lại phí cược ' + fmtVND(refunded) + ' — nhiệm vụ chưa xong',
          'Entry fee ' + fmtVND(refunded) + ' refunded — the mission was not finished', KIT.uiGold);
      }
    } catch (e) { /* private mode etc. */ }
    syncStartBeacons(); // loaded save may have unlocked chapters 2-4
    return { money, done: [...done] };
  }
  function save() {
    try {
      let prev = {};
      try { prev = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch (e) { /* ignore */ }
      if (ctx.player && ctx.player.state && typeof ctx.player.state.money === 'number') money = ctx.player.state.money;
      // SAVE_KEY is shared with saveGame() (main.js): writing only money/done/lang/muted here
      // silently drops the shop items, so a purchase is lost whenever a mission/race finishes
      // before the next 10s autosave. Prefer the live player state, fall back to what is on disk.
      const psv = (ctx.player && ctx.player.state) ? ctx.player.state : null;
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        money, done: [...done], lang: prev.lang || 'vi', muted: !!prev.muted,
        weapon: psv ? (psv.weapon || null) : (prev.weapon || null),
        helmet: psv ? !!psv.helmet : !!prev.helmet,
      }));
    } catch (e) { /* ignore */ }
  }

  // ---- wager entry fee (`hanoi36_fee`) ----
  // start() commits the entry fee right away (#8 50000, #15 100000) but `active` is NOT
  // persisted, so a reload mid-race destroyed the money with no mission left to show for it.
  // The fee cannot ride along in `hanoi36_save`: main.js:412 saveGame() rewrites that shared
  // blob every 10s (and on visibilitychange) from a fixed field list, dropping any extra key.
  // Own key => one write at start(), one clear at finish() (win or lose), refund in load().
  const FEE_KEY = 'hanoi36_fee';
  function setFee(id, amt) {
    try { localStorage.setItem(FEE_KEY, JSON.stringify({ id: id, amt: amt })); } catch (e) { /* ignore */ }
  }
  function clearFee() {
    try { localStorage.removeItem(FEE_KEY); } catch (e) { /* ignore */ }
  }
  // returns the amount refunded (0 = nothing owed); the record is consumed even when the refund
  // is refused, so a second load() cannot refund the same fee twice
  function refundFee() {
    try {
      const raw = localStorage.getItem(FEE_KEY);
      if (!raw) return 0;
      clearFee();
      const f = JSON.parse(raw);
      if (!f || !(f.amt > 0) || done.has(f.id) || !DEFS[f.id]) return 0;
      money = Math.max(0, money + f.amt);
      if (ctx.player && ctx.player.state) ctx.player.state.money = money;
      return f.amt;
    } catch (e) { return 0; }
  }

  // ---- beacons (start pillars + active target pillars) ----
  const beaconRoot = (THREE && THREE.Group) ? new THREE.Group() : null;
  if (beaconRoot) {
    const host = ctx.scene || (city.group) || null;
    if (host) host.add(beaconRoot);
  }
  function makeBeacon(colorHex, h = 46) {
    if (!THREE || !THREE.Group) return null;
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending || 2, depthWrite: false, side: 2,
    });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.5, h, 10, 1, true), mat);
    col.position.y = h / 2;
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending || 2, depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.3, 8, 28), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.7;
    g.add(col); g.add(ring);
    g.userData = { mat, ringMat, base: 0.32 };
    return g;
  }

  let active = null;      // {id, vi, en, reward, timer, timerMax, data}
  let t = 0;              // mission clock (s)
  const cbs = [];
  const startBeacons = {};  // id -> group
  let targetBeacons = [];   // groups for active mission targets
  let rivals = [];          // race AI meshes/states

  function placeBeacon(g, x, z, y = 0) { if (g) { g.position.set(x, y || 0, z); if (!g.parent && beaconRoot) beaconRoot.add(g); } }
  function clearTargets() {
    for (const g of targetBeacons) { if (g.parent) g.parent.remove(g); }
    targetBeacons = [];
    rivals.forEach((r) => { if (r.mesh && r.mesh.parent) r.mesh.parent.remove(r.mesh); });
    rivals = [];
  }
  function addTarget(x, z, colorHex, y = 0) {
    const g = makeBeacon(colorHex || KIT.uiGreen, 16);
    placeBeacon(g, x, z, y);
    if (g) targetBeacons.push(g);
    return g;
  }

  // gold start beacons: only for unlocked, not-done missions (locked ids get none).
  // Dong bo HAI chieu: cot cua nhiem vu da xong / bi khoa phai BI XOa, khong chi them.
  // Bura cu (do luong): factory goi syncStartBeacons() luc tao the, khi do `done` con
  // rong nen no dung cot cho chuong 1 (id 1-4); sau do main.js:298 goi load() nap save
  // 14/15 nhiem vu da xong => 4 cot vang do van dung trong scene hon su so. markers()
  // loc theo done nen la cham khong nhin thay, but 3D thi co: nguoi choi thay cot
  // "bat dau tai day" cua nhiem vu minh da xong roi.
  function syncStartBeacons() {
    if (!beaconRoot) return;
    for (const idStr of Object.keys(DEFS)) {
      const id = +idStr;
      const g = startBeacons[id];
      if (done.has(id) || isLocked(id)) { if (g) dropStartBeacon(id); continue; }
      if (g) continue;
      const d = DEFS[id];
      const ng = makeBeacon(KIT.uiGold, 26);
      placeBeacon(ng, d.start.x, d.start.z, d.start.y);
      if (ng) startBeacons[id] = ng;
    }
  }

  // An cot vang "start" cua nhiem vu VO HIEU LUC. markers() chi tra cot muc tieu khi
  // active, nen cot 3D nay tai choi nguoi choi den cho khong phai di tim; rieng #5
  // no nam DUNG vi tri cot muc tieu (ring.x, ring.z + ring.r) => hai cot chong nhieu lan.
  // start() goi ham nay; finish(false) goi syncStartBeacons() de cot quay lai khi thu
  // lai, finish(true) thi khong (id da nam trong done nen syncStartBeacons bo qua).
  function dropStartBeacon(id) {
    const g = startBeacons[id];
    if (!g) return;
    if (g.parent) g.parent.remove(g);
    delete startBeacons[id];
  }

  // ---- rival scooters for the race (road-follow + rubber-band) ----
  // FIX race bug: the rival was a box + a ball head, and any throw inside the
  // build left a logic-only record (mesh null, no console trace) = an invisible
  // rival. Now every rival is a real 36_scooter.js scooter with a seated rider
  // (the fleet's factory), the old cheap shape is kept as a fallback, and the
  // placement lives in one helper so start() and updRace() cannot drift apart.
  const RACE_A0 = Math.PI / 2;   // start line: south point of the ring
  function makeRival(colorHex, latOff) {
    const r = { ang: 0, prog: 0, speed: 0, lat: latOff, mesh: null, wheels: [] };
    if (!THREE || !THREE.Group) return r;
    let g = null;
    try { g = buildScooter(THREE, { color: colorHex, rider: true }); } catch (e) { g = null; }
    if (!g) g = cheapRival(colorHex);
    if (!g) return r;                       // nothing we can draw: stay a ghost
    r.mesh = g;
    g.userData.raceRival = true;   // tag: lets the headless test find rival scooters
    r.wheels = g.children.filter((o) => o.isGroup);   // wheel hubs spin (37_scootfleet)
    const host = ctx.scene || city.group || null;
    if (host) host.add(g);
    return r;
  }
  // cheap stand-in (box body + 2 wheels + rider blob) if the factory throws
  function cheapRival(colorHex) {
    try {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 1.9),
        new THREE.MeshLambertMaterial({ color: colorHex }));
      body.position.y = 0.75;
      const wheelMat = new THREE.MeshLambertMaterial({ color: 0x22242a });
      const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 10), wheelMat);
      w1.rotation.z = Math.PI / 2; w1.position.set(0, 0.34, 0.75);
      const w2 = w1.clone(); w2.position.z = -0.75;
      const rider = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshLambertMaterial({ color: KIT.skin }));
      rider.position.set(0, 1.5, -0.15);
      g.add(body, w1, w2, rider);
      g.scale.setScalar(1.4);
      return g;
    } catch (e) { return null; }
  }
  // put a rival on the ring road at its progress (race dir = angle decreasing)
  function placeRival(r) {
    if (!r.mesh) return;
    const ra = RACE_A0 - r.prog / ring.r;
    const rr = ring.r + r.lat;
    r.mesh.position.set(ring.x + Math.cos(ra) * rr, 0, ring.z + Math.sin(ra) * rr);
    r.mesh.rotation.y = Math.atan2(Math.sin(ra), -Math.cos(ra)); // tangent heading
  }

  // ---- mission catalogue: 15 missions, 4 chapters ----
  // p.pool: 'market' (default) | 'landmark'; race p: laps/skillMul/entry/prize
  const DEFS = {
    1: { ch: 1, type: 'deliver', reward: 120000, start: { x: oq.x, z: oq.z },
      vi: 'Giao bánh mì nóng hổi', en: 'Deliver hot banh mi orders',
      desc: 'Giao 3 phần bánh mì còn nóng khắp phố Cổ',
      p: { n: 3, timer: 90, fresh: true } },
    2: { ch: 1, type: 'taxi', reward: 200000, start: taxiPickup,
      vi: 'Taxi: khách du lịch', en: 'Taxi: tourist to Long Bien bridge',
      desc: 'Đón khách bên hồ Gươm và đưa bạn ấy ra cầu Long Biên',
      p: { dest: taxiDest, timer: 300, payFn: (fear) => 200000 * (1 - 0.6 * fear) } },
    3: { ch: 1, type: 'train', reward: 150000, start: { x: trainSt.x, z: trainSt.z0 + 14 },
      vi: 'Vượt phố tàu', en: 'Dash through Train Street',
      desc: 'Vượt phố tàu đúng lúc tàu về mà không bị đâm',
      p: { timer: 45 } },
    // Beacons start must stay on dry land: the old turtle.z + 34 = (-30,184) sits in the
    // middle of Hoan Kiem (k = 0.782 < 1; the islet exclusion radius is only L.turtle.r+2 = 24,
    // 20_city.js:2348) so 30_player.js:605-607/:954-958 always pushed the player to the shore
    // and the gold beacon could never be reached. DIALOG[4] gives the job at Turtle Tower, so
    // plant it on the stone base 16 m off the tower axis (inside r=24, clear of the tower mesh).
    4: { ch: 1, type: 'lantern', reward: 250000, start: { x: turtle.x, z: turtle.z - 16 },
      vi: 'Sưu tầm 10 đèn lồng', en: 'Collect 10 night lanterns',
      desc: 'Thắp 10 chiếc đèn lồng trước đêm hội',
      p: { n: 10, pts: 'narrow' } },
    5: { ch: 2, type: 'race', reward: 250000, start: { x: ring.x, z: ring.z + ring.r },
      vi: 'Đua xe hồ Tây', en: 'Scooter race around West Lake',
      desc: 'Đua một vòng hồ Tây, thắng cả băng tay đua',
      p: { laps: 1, skillMul: 1.0, entry: 0 } },
    6: { ch: 2, type: 'deliver', reward: 180000, start: { x: oq.x + 30, z: oq.z + 24 },
      vi: 'Lẩu nóng chợ đêm', en: 'Night-market hotpot runs',
      desc: 'Giao 5 suất lẩu nóng khắp chợ đêm trước khi nguội',
      p: { n: 5, timer: 120 } },
    7: { ch: 2, type: 'taxi', reward: 250000, start: { x: taxiPickup.x - 32, z: taxiPickup.z + 28 },
      vi: 'Taxi đêm: hành khách run rẩy', en: 'Night taxi: the trembling passenger',
      desc: 'Đưa hành khách sợ hãi đến Ba Đình trước nửa đêm',
      p: { dest: { x: baDinhPt.x, z: baDinhPt.z + 40 }, timer: 300,
        payFn: (fear) => 250000 * (1 - 0.6 * fear) } },
    8: { ch: 2, type: 'race', reward: 600000, start: { x: ring.x + 36, z: ring.z + ring.r },
      vi: 'Ván cược đỏ hồ Tây', en: 'The red bet at West Lake',
      desc: 'Cược một vòng hồ Tây với gã áo đỏ — thắng ăn 600 nghìn',
      p: { laps: 1, skillMul: 1.08, entry: 50000, prize: 600000 } },
    9: { ch: 3, type: 'deliver', reward: 300000, start: { x: oq.x - 38, z: oq.z - 26 },
      vi: 'Bốn thùng hàng bí ẩn', en: 'Four mysterious crates',
      desc: 'Giao 4 thùng hàng bí ẩn tới các địa danh trong thành phố',
      p: { n: 4, timer: 150, pool: 'landmark' } },
    10: { ch: 3, type: 'escape', reward: 450000,
      start: { x: baDinhPt.x - 30, z: baDinhPt.z + 66 },
      vi: 'Trốn công an 4 sao', en: 'Escape the 4-star police chase',
      desc: 'Sống sót 75 giây dưới truy đuổi của công an',
      p: { heat: 4, dur: 75 } },
    11: { ch: 3, type: 'race', reward: 350000, start: { x: ring.x - 44, z: ring.z + ring.r },
      vi: 'Ba nhà vô địch', en: 'Three champions',
      desc: 'Thắng ba nhà vô địch cũ trên đường hồ Tây',
      p: { laps: 1, skillMul: 1.14, entry: 0 } },
    12: { ch: 3, type: 'lantern', reward: 350000, start: { x: turtle.x + 28, z: turtle.z + 66 },
      vi: 'Thắp đèn đêm hội', en: 'Lanterns for the festival night',
      desc: 'Thắp 15 chiếc đèn lồng rải khắp Hà Nội',
      p: { n: 15, pts: 'wide' } },
    13: { ch: 4, type: 'deliver', reward: 500000, start: { x: oq.x + 46, z: oq.z - 30 },
      vi: 'Ba tập hồ sơ', en: 'Three folders of evidence',
      desc: 'Giao 3 tập hồ sơ bằng chứng tới ba địa danh',
      p: { n: 3, timer: 100, pool: 'landmark' } },
    14: { ch: 4, type: 'final', reward: 400000,
      start: { x: (longBien.x0 + longBien.x1) / 2 + 30, z: longBien.z, y: 9 }, // z+64 was river
      vi: 'Chuyến cuối', en: 'The last ride',
      desc: 'Giao 2 kiện hàng khi công an vẫn đang truy đuổi',
      p: { n: 2, timer: 130, pool: 'landmark', heat: 2 } },
    15: { ch: 4, type: 'race', reward: 1000000, start: { x: ring.x + 76, z: ring.z + ring.r },
      vi: 'Vô địch hồ Tây', en: 'Champion of West Lake',
      desc: 'Thắng cuộc đua lớn nhất năm trên đường hồ Tây',
      p: { laps: 1, skillMul: 1.18, entry: 100000, prize: 1000000 } },
  };

  // ---- chapter gating ----
  const CH_NEED = {};
  for (const c of CHAPTERS) CH_NEED[c.n] = c.need;
  function chUnlocked(ch) { return done.size >= (CH_NEED[ch] || 0); }
  function isLocked(id) {
    const d = DEFS[id];
    return !!d && !chUnlocked(d.ch);
  }
  function lockWhyVi(id) {
    const d = DEFS[id];
    if (!d) return '';
    const miss = (CH_NEED[d.ch] || 0) - done.size;
    return miss > 0 ? 'Hoàn thành thêm ' + miss + ' nhiệm vụ để mở Chương ' + d.ch : '';
  }
  function lockWhyEn(id) {
    const d = DEFS[id];
    if (!d) return '';
    const miss = (CH_NEED[d.ch] || 0) - done.size;
    return miss > 0 ? 'complete ' + miss + ' more missions to unlock Chapter ' + d.ch : '';
  }

  // ---- helpers ----
  const px = () => (ctx.player && ctx.player.state ? ctx.player.state.x : 0);
  const pz = () => (ctx.player && ctx.player.state ? ctx.player.state.z : 0);
  const pSpeed = () => (ctx.player && ctx.player.state ? Math.abs(ctx.player.state.speed) : 0);
  const dist = (x, z) => Math.hypot(px() - x, pz() - z);
  function toast(vi, en, color) { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, color); }

  // pick n distinct spots from a pool (seeded shuffle + 40m spacing guard)
  function pickSpots(pool, n) {
    const out = [];
    const idx = pool.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = idx[i]; idx[i] = idx[j]; idx[j] = tmp;
    }
    for (const i of idx) {
      if (out.length >= n) break;
      const s = pool[i];
      if (!out.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 40)) out.push({ x: s.x, z: s.z, got: false });
    }
    let guard = 0;
    while (out.length < n && guard++ < 60) {
      const s = pool[Math.floor(rng() * pool.length)];
      if (!out.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 40)) out.push({ x: s.x, z: s.z, got: false });
    }
    while (out.length < n) out.push({ x: oq.x + out.length * 50, z: oq.z, got: false });
    return out;
  }

  // Diem sinh xe nam tren luoi duong. Truoc day setHeatNow() lay goc ngau nhien 60 m quanh player
  // ma khong hoi luoi duong (34_police.js roadSpawnPoint() chi duong update() dung no) -> xe sinh
  // ra co hoi nam giua khoi nha hoac mat nuoc, khong duong ma chay toi (V1D bao board 17:13Z).
  // Snap ve node gan nhat trong ban 160 m; khong co luoi duong thi giu nguyen vi tri cu.
  function snapToRoad(x, z) {
    const nodes = (city.roads && city.roads.nodes) || null;
    if (!nodes || !nodes.length) return { x, z };
    let best = null, bestD = 160;
    for (const nd of nodes) {
      const d = Math.hypot(nd.x - x, nd.z - z);
      if (d < bestD) { bestD = d; best = nd; }
    }
    return best ? { x: best.x, z: best.z } : { x, z };
  }

  // set heat + spawn chasers around the player (escape / final missions)
  function setHeatNow(n) {
    if (ctx.player && ctx.player.state) ctx.player.state.heat = n;
    if (ctx.police) {
      if (ctx.police.setHeat) ctx.police.setHeat(n);
      if (ctx.police.spawnChaser) {
        for (let i = 0; i < n; i++) {
          const ang = rng() * Math.PI * 2;
          const sp = snapToRoad(px() + Math.cos(ang) * 60, pz() + Math.sin(ang) * 60);
          ctx.police.spawnChaser(sp.x, sp.z);
        }
      }
    }
  }

  // pick up cash changes made elsewhere (race prizes in 38_race.js, shop spends in main.js)
  function syncMoney() {
    if (ctx.player && ctx.player.state && typeof ctx.player.state.money === 'number') money = ctx.player.state.money;
  }

  function finish(win, rewardOverride) {
    if (!active) return;
    const a = active;
    const reward = win ? Math.max(0, Math.round((rewardOverride != null ? rewardOverride : a.reward) / 1000) * 1000) : 0;
    if (win) {
      syncMoney();
      money += reward;
      done.add(a.id);
      if (ctx.player && ctx.player.state) ctx.player.state.money = money;
      const sb = startBeacons[a.id];
      if (sb && sb.parent) sb.parent.remove(sb);
      delete startBeacons[a.id];
      save();
      syncStartBeacons(); // completing may unlock the next chapter's beacons
      toast(a.vi + ' — hoàn thành! +' + fmtVND(reward), a.en + ' — complete!', KIT.uiGreen);
      const st = getStory(a.id);
      if (st.outroVi) toast(st.outroVi, st.outroEn, KIT.uiGold);
      if (ctx.audio && ctx.audio.horn) ctx.audio.horn('scooter');
    } else {
      toast(a.vi + ' — thất bại. Thử lại!', a.en + ' — failed. Try again!', KIT.uiRed);
    }
    clearTargets();
    active = null;
    clearFee();   // cuoc da giai quyet (thang hoac thua) -> khong con phi cuoc nao no luc
    syncStartBeacons(); // thua: start() da an cot vang -> tra lai cho lan thu lai
    // (thang: khong tac dung, id da trong done nen syncStartBeacons() bo qua)
    for (const cb of cbs) { try { cb({ id: a.id, win, reward, vi: a.vi, en: a.en }); } catch (e) { /* cb error */ } }
  }

  // ---- mission start (beacon path, select() path, or direct call) ----
  function start(id) {
    id = +id;
    if (!DEFS[id] || done.has(id)) return false;
    if (isLocked(id)) {
      toast('Nhiệm vụ chưa mở khóa', 'Mission locked — ' + lockWhyEn(id), KIT.uiRed);
      return false;
    }
    // V1I r18: re-selecting the mission that is ALREADY active must not charge the
    // wager entry fee a second time. The menu lets status 'active' through to
    // select() on purpose (51_mmenu.js:261-263, Enter/second-click = accept :277/:297)
    // and start() deducts p.entry immediately below, so capture that case here,
    // before `active` is replaced on the next lines.
    const reSelect = !!(active && active.id === id);
    clearTargets();
    dropStartBeacon(id);
    const d = DEFS[id];
    const p = d.p || {};
    active = { id, vi: d.vi, en: d.en, reward: d.reward, timer: 0, timerMax: 0, data: {} };
    const a = active;
    // wager races: entry fee is deducted up front, never refunded
    // (skipped when the same mission is simply re-selected: the fee was already paid)
    if (p.entry > 0 && !reSelect) {
      syncMoney();
      money = Math.max(0, money - p.entry);
      if (ctx.player && ctx.player.state) ctx.player.state.money = money;
      save();
      setFee(id, p.entry);   // reload giua cuoc -> load() hoan phi (active khong duoc luu)
      toast('Cược ' + fmtVND(p.entry) + ' — may rủi nha!',
        'Entry fee ' + fmtVND(p.entry) + ' paid — good luck!', KIT.uiGold);
    }
    if (d.type === 'deliver' || d.type === 'final') {
      const pool = p.pool === 'landmark' ? landmarkPool : marketSpots;
      const picks = pickSpots(pool, p.n);
      a.data = { spots: picks, delivered: 0, earned: 0 };
      a.timer = a.timerMax = p.timer || 120;
      picks.forEach((s) => addTarget(s.x, s.z, KIT.uiGold, s.y));
      if (d.type === 'final') setHeatNow(p.heat || 2); // heat stays until finish
    } else if (d.type === 'race') {
      const lapLen = 2 * Math.PI * ring.r;
      a.data = { prog: 0, lastAng: null, offT: 0, wrongT: 0 };
      a.timer = a.timerMax = Math.max(90, Math.round(lapLen / 5) + 40);
      // FIX race bug: the ring is West Lake, but a race can be started from the
      // mission menu (L -> pick) or select() while the player is anywhere in the
      // city — ~900 m from the line, so the road in front of them looked empty
      // ("no opponents"). Drop the player on the ring road at the mission's own
      // start angle, facing the race direction, and hand them a scooter. Same
      // contract as the free race (38_race.js start()).
      const sAng = Math.atan2(d.start.z - ring.z, d.start.x - ring.x);
      const sx = ring.x + Math.cos(sAng) * ring.r;
      const sz = ring.z + Math.sin(sAng) * ring.r;
      const sh = Math.atan2(Math.sin(sAng), -Math.cos(sAng)); // forward = (sin h, cos h)
      try {
        const ps = ctx.player && ctx.player.state;
        if (ps && ps.vehicle && ctx.player.detachVehicle) ctx.player.detachVehicle();
        if (ctx.player && ctx.player.teleport) ctx.player.teleport(sx, sz, sh);
        if (ctx.vehicleTypes && typeof ctx.vehicleTypes.scooter === 'function' &&
            ctx.player && ctx.player.attachVehicle) {
          ctx.player.attachVehicle(ctx.vehicleTypes.scooter({ x: sx, z: sz, heading: sh }));
        }
      } catch (e) { /* mount failed: race from the line on foot */ }
      const cols = [0x2f6ea5, 0x3f9b57, 0xe0a52c];
      const names = ['Hùng', 'Lan', 'Tú'];   // shown on the results card
      for (let i = 0; i < 3; i++) {
        const r = makeRival(cols[i], (i - 1) * 3.4);
        r.name = names[i];
        r.prog = -(4 + i * 5); // lined up just behind the start beacon
        r.base = (lapLen / (a.timerMax * 0.68)) * (0.95 + 0.05 * i) * (p.skillMul || 1);
        placeRival(r);         // visible on the very first frame, not frame 60
        rivals.push(r);
      }
      addTarget(ring.x, ring.z + ring.r, KIT.uiGreen);
    } else if (d.type === 'taxi') {
      a.data = { phase: 0, fear: 0, lastSpeed: 0 };
      a.timer = a.timerMax = p.timer || 300;
      addTarget(taxiPickup.x, taxiPickup.z, KIT.uiGold);
    } else if (d.type === 'escape') {
      // Cot muc bustedCount cua 34_police.js tai thoi diem nhan nhiem vu. 'Tron cong an' chi
      // that bai khi bi BAT moi; -1 = ctx.police khong co truong nay (cu phap an toan).
      a.data = { bust0: (ctx.police && typeof ctx.police.bustedCount === 'number') ? ctx.police.bustedCount : -1 };
      a.timer = a.timerMax = p.dur || 60;
      setHeatNow(p.heat || 3);
      toast('Công an đã thấy bạn! Sống sót ' + a.timerMax + ' giây.',
        'Police spotted you! Survive ' + a.timerMax + ' seconds.', KIT.uiRed);
    } else if (d.type === 'train') {
      a.data = { goalZ: trainSt.z1 - 6, warnT: 0 };
      a.timer = a.timerMax = p.timer || 45;
      addTarget(trainSt.x, a.data.goalZ, KIT.uiGreen);
    } else if (d.type === 'lantern') {
      const pts = (p.pts === 'wide' ? lanternWide : lanternPts).slice(0, p.n);
      a.data = { got: pts.map(() => false), count: 0, earned: 0, pts, beacons: [] };
      pts.forEach((L) => {
        const g = addTarget(L.x, L.z, KIT.lantern);
        if (g && g.userData) g.userData.lantern = true;
        a.data.beacons.push(g);
      });
    }
    // story: intro toast, then the objective line
    const st = getStory(id);
    if (st.introVi) toast(st.introVi, st.introEn, KIT.uiGold);
    toast(d.vi + ' — ' + d.desc, d.en, KIT.uiGold);
    if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
    return true;
  }

  // ---- per-frame update ----
  function update(dt) {
    t += dt;
    // beacon pulse
    const pulse = 0.24 + 0.12 * Math.sin(t * 3.1);
    const all = Object.values(startBeacons).concat(targetBeacons);
    for (const g of all) {
      if (!g || !g.userData) continue;
      g.userData.mat.opacity = pulse;
      g.userData.ringMat.opacity = 0.4 + 0.25 * Math.sin(t * 3.1 + 1);
      g.rotation.y = t * 0.6;
    }
    // Lantern beacons ALWAYS visible (user bug 2026-12-09: "xiu tầm đèn lồng
    // mà chả thấy đèn lồng" — the old night gate hid them all day because
    // ctx.night ≤ 0.45 in daytime). Night only adds a glow boost; in daytime the
    // others are dimmed and the nearest uncollected one keeps the full pulse.
    const nightK = (typeof ctx.night === 'number') ? ctx.night : 1;
    const lit = nightK > 0.45;
    let nearL = null, nearD = Infinity;
    for (const g of targetBeacons) {
      if (!g || !g.userData || !g.userData.lantern || g.userData.collected) continue;
      const dd = dist(g.position.x, g.position.z);
      if (dd < nearD) { nearD = dd; nearL = g; }
    }
    for (const g of targetBeacons) {
      if (!g) continue;
      if (g.userData && g.userData.lantern) {
        g.visible = !g.userData.collected;
        if (g.userData.mat) {
          if (lit) g.userData.mat.opacity = Math.max(g.userData.mat.opacity, 0.55);
          else if (g !== nearL) g.userData.mat.opacity = pulse * 0.6;
        }
      } else g.visible = true;
    }
    // MENU-ONLY (user rule 2026-12-09): walking/driving into a gold start
    // beacon must NOT auto-start a mission. Beacons stay as location hints;
    // the only way to begin is ctx.mmissions.select(id) from the L menu.
    if (!active) return;
    // Chet (30_player.js: health<=0 -> state.dead, dong bang 2.5 s roi respawn): dung dong ho
    // nhiem vu va dung viec chong dich mucieu trong luc do. Truoc day mot nhiem vu tau 45 s
    // mat 2.5 s ngay khi bi ban, va van lay duoc hang tai diem giao khi Dang chet
    // (probe v11fix/probe/v1c_mis_sweep.mjs S6.1/S6.3).
    const pst = ctx.player && ctx.player.state;
    if (pst && pst.dead) return;
    const a = active;
    a.timer -= dt;
    const type = DEFS[a.id].type;
    if (type === 'deliver' || type === 'final') {
      updDeliver(a, dt);
      if (active && type === 'final') reassertHeat(active);
    } else if (type === 'race') updRace(a, dt);
    else if (type === 'taxi') updTaxi(a, dt);
    else if (type === 'escape') {
      // Bi bat KHONG dat state.dead (34_police.js doBust: bustedCount++, mat 10% tien, dich vao
      // node duong gan nhat, heat=0) nen stand-down chet o tren khong chan no. Before: duoc bat
      // van song sot het dong ho va thang 450000, lai con duoc loi the (heat ve 0 = de song sot
      // hon) -> nhiem vu 'tron cong an' thuong huong. Bat moi lan bustedCount tang = that bai.
      const bc = ctx.police && typeof ctx.police.bustedCount === 'number' ? ctx.police.bustedCount : -1;
      if (bc >= 0 && a.data.bust0 >= 0 && bc > a.data.bust0) {
        toast('Bi cong an bat — nhiem vu tron that bai.',
          'Arrested — escape failed.', KIT.uiRed);
        finish(false);
      } else if (a.timer <= 0) finish(true);
    }
    else if (type === 'train') updTrain(a, dt);
    else if (type === 'lantern') updLantern(a, dt);
  }

  // deliver: N spots — freshness pay (fresh) or flat pay per spot
  function updDeliver(a, dt) {
    const d = DEFS[a.id], p = d.p, data = a.data;
    const el = a.timerMax - a.timer;
    const label = p.fresh ? 'Giao bánh mì' : 'Giao hàng';
    const labelEn = p.fresh ? 'Banh mi delivered ' : 'Delivered ';
    data.spots.forEach((s, i) => {
      if (s.got) return;
      if (dist(s.x, s.z) < 11) {
        s.got = true;
        data.delivered++;
        let pay, noteVi = '', noteEn = '';
        if (p.fresh) {
          const fresh = clamp(1 - el / 130 - i * 0.04, 0.3, 1);
          // FIX: rate phan tu suy ra tu d.reward/p.n (menu dang Quang cao d.reward),
          // khong phai 45000 co dinh -> tong chi du >= khong vuot qua reward.
          pay = Math.round(((d.reward / p.n) * fresh) / 1000) * 1000;
          noteVi = fresh > 0.75 ? ' (còn nóng!)' : fresh > 0.5 ? ' (âm ấm)' : ' (nguội rồi...)';
          noteEn = fresh > 0.75 ? ' (still hot!)' : fresh > 0.5 ? ' (warm)' : ' (gone cold...)';
        } else {
          const per = Math.round(d.reward / p.n / 1000) * 1000;
          pay = (data.delivered >= p.n) ? (d.reward - data.earned) : per;
        }
        data.earned += pay;
        toast(label + ' ' + data.delivered + '/' + p.n + ' · +' + fmtVND(pay) + noteVi,
          labelEn + data.delivered + '/' + p.n + noteEn, KIT.uiGold);
        if (data.delivered >= p.n) { finish(true, data.earned); return; }
      }
    });
    if (!active) return;
    if (a.timer <= 0) {
      // m1-style fresh runs pay out whatever was delivered; flat runs must be completed
      if (p.fresh) finish(a.data.delivered > 0, a.data.earned);
      else finish(false);
    }
  }

  // race: West-Lake ring, angle progress + rubber-band rivals + wrong-way/off-road checks
  function updRace(a, dt) {
    const p = DEFS[a.id].p, d0 = a.data;
    const lapLen = 2 * Math.PI * ring.r;
    const goal = lapLen * (p.laps || 1);
    const ang = Math.atan2(pz() - ring.z, px() - ring.x);
    if (d0.lastAng === null) d0.lastAng = ang;
    let da = ang - d0.lastAng;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    d0.lastAng += da;
    d0.prog += -da * ring.r; // FIX S-14: arc-length in METERS (was raw radians — prog could
    // never reach goal=2π·r·laps ⇒ all story races unwinnable, ch3/ch4 locked forever).
    // Race direction = angle decreasing (clockwise over the lake).
    const offRing = Math.abs(Math.hypot(px() - ring.x, pz() - ring.z) - ring.r);
    d0.offT = offRing > 90 ? d0.offT + dt : 0;
    d0.wrongT = d0.prog < -25 ? d0.wrongT + dt : 0;
    // rivals: ring-follow with rubber-banding toward the player
    rivals.forEach((r, i) => {
      const gap = (d0.prog - r.prog) / lapLen;
      const band = clamp(1 + gap * 2.4, 0.7, 1.4);
      r.speed = r.base * band * (1 + 0.07 * Math.sin(t * 0.9 + i * 2.1));
      r.prog += r.speed * dt;
      placeRival(r);
      const spin = (r.speed / 0.33) * dt;   // wheel hubs spin (37_scootfleet)
      for (const w of r.wheels) { const hub = w.children[0]; if (hub) hub.rotation.z -= spin; }
    });
    // rivals that reach the line are "home" (race fix req 3): the race no longer
    // ends on the first rival, so the player always learns their rank and gets a
    // purse that scales with it.
    for (const r of rivals) {
      if (!r.fin && r.prog >= goal) {
        r.fin = true;
        toast('Một tay đua đã về đích!', 'A rival just crossed the line!', KIT.uiRed);
      }
    }
    const home = rivals.reduce((n, r) => n + (r.fin ? 1 : 0), 0);
    if (d0.prog >= goal) { raceFinish(a, p, 1 + home, true); return; }
    if (home >= rivals.length || a.timer <= 0) { raceFinish(a, p, 0, false); return; }
    // Toast LAP LAI: wrongT/offT vuot nguong thi dieu kien dung nguyen nen toast() goi MOI
    // frame. 50_hud.js:932 toast() tao 1 div moi (song 3.9 s, chi giu 4 gan nhat) => nam
    // nguoc huong 12 s ~ 480 toast, day het stack (tien, ve dich, story) va tao node lien tuc.
    // Throttle 6 s moi loai canh bao; nguong va thong bao khong doi.
    if (d0.wrongT > 2.5 && t - (d0.wT != null ? d0.wT : -99) >= 6) { d0.wT = t; toast('Quay lại hướng đua!', 'Wrong way — turn around!', KIT.uiRed); }
    else if (d0.offT > 5 && t - (d0.oT != null ? d0.oT : -99) >= 6) { d0.oT = t; toast('Về đường đua!', 'Get back on the race road!', KIT.uiRed); }
  }

  // rank-scaled purse for a story race (race fix req 3). pos 0 = "did not
  // finish": the rank is read off the current progress instead.
  const RANK_MULT = [1, 0.6, 0.35, 0.15];
  const RANK_VI = ['nhất', 'nhì', 'ba', 'tư'];
  // results card: ~9 s of phase 'done' after a finish so the HUD shows the final
  // rank + purse on screen (38_race.js already does this for the free race).
  const lastRace = { until: 0, pos: 1, results: [] };
  const nowMs = () => (typeof performance !== 'undefined' && performance.now)
    ? performance.now() : Date.now();
  function raceFinish(a, p, pos, win) {
    const total = rivals.length + 1;
    let rk = pos;
    if (!rk) rk = 1 + rivals.reduce((n, r) => n + (r.prog > (a.data.prog || 0) ? 1 : 0), 0);
    rk = clamp(rk, 1, total);
    const base = p.prize != null ? p.prize : a.reward;
    const pay = win
      ? Math.max(0, Math.round((base * RANK_MULT[Math.min(rk - 1, RANK_MULT.length - 1)]) / 1000) * 1000)
      : 0;
    // final table — built once, at the finish, never per frame
    const rows = [];
    for (const r of rivals) rows.push({ name: r.name || 'TC', prog: r.prog, money: 0 });
    rows.push({ name: 'Bạn', prog: (a.data && a.data.prog) || 0, money: pay });
    rows.sort((x, y) => y.prog - x.prog);
    lastRace.results = rows.map((r, i) => ({ name: r.name, pos: i + 1, money: r.money }));
    lastRace.pos = rk;
    lastRace.until = nowMs() + 9000;
    if (win) {
      const ord = RANK_VI[Math.min(rk - 1, RANK_VI.length - 1)];
      toast('Về hạng ' + rk + '/' + total + ' (#' + ord + ') — +' + fmtVND(pay),
        'Finished ' + rk + '/' + total + ' — +' + fmtVND(pay),
        rk === 1 ? KIT.uiGold : KIT.uiGreen);
      finish(true, pay);
    } else {
      toast('Hết đường đua — hạng ' + rk + '/' + total + ', chưa ăn tiền. Thử lại!',
        'Race over — ' + rk + '/' + total + ', no prize. Try again!', KIT.uiRed);
      finish(false);
    }
  }

  // taxi: pickup -> dest with jerk/fear meter; pay scales down with fear
  function updTaxi(a, dt) {
    const d = DEFS[a.id], data = a.data;
    const sp = pSpeed();
    const jerk = Math.abs(sp - data.lastSpeed) / Math.max(dt, 1e-4);
    data.lastSpeed = sp;
    if (data.phase === 0) {
      if (dist(taxiPickup.x, taxiPickup.z) < 9) {
        data.phase = 1;
        toast('Khách đã lên xe! Lái êm nhé.', 'Passenger aboard! Drive smooth.', KIT.uiGreen);
        clearTargets();
        addTarget(d.p.dest.x, d.p.dest.z, KIT.uiGreen, d.p.dest.y);
      }
    } else {
      // 2026-12-15 N7D (N7-MIS-3): nguong 8.5 m/s^2 THAP HON chinh gia toc hop phap cua game
      // (di bo 16-18, phanh full motor 9*2.4 + drag 0.18*28 = 26.6) nen di bo thuong cung mat nhiem vu.
      // Nang 30 = tren moi gia toc hop phap, chi sot khi gay ra cham gat; gain *dt*60 giu dung ty le 60 fps cu.
      if (jerk > 30) data.fear = clamp(data.fear + (jerk - 30) * 0.028 * dt * 60, 0, 1);
      else data.fear = clamp(data.fear - 0.035 * dt * 10, 0, 1);
      if (data.fear >= 1) { finish(false); return; }
      if (dist(d.p.dest.x, d.p.dest.z) < 13) {
        finish(true, d.p.payFn ? d.p.payFn(data.fear) : a.reward);
        return;
      }
    }
    if (a.timer <= 0) finish(false);
  }

  // train: cross Train Street at train time; getting hit fails the run
  function updTrain(a, dt) {
    const d5 = a.data;
    const inStrip = Math.abs(px() - trainSt.x) < 10 && pz() < trainSt.z0 + 20 && pz() > trainSt.z1 - 20;
    if (ctx.traffic && ctx.traffic.trainState) {
      let ts = null;
      try { ts = ctx.traffic.trainState(t); } catch (e) { ts = null; }
      if (ts && ts.active && ts.kind === 'trainst' && inStrip) {
        const dTrain = Math.hypot(px() - (ts.x != null ? ts.x : trainSt.x), pz() - (ts.z != null ? ts.z : pz()));
        if (dTrain < 34) { finish(false); return; }
      }
    }
    // 2026-12-15 N7D (N7-MIS-4): phep so sanh z trung khong canh bao x/strip -> cu xong ngay tu bat ky
    // dau nao ma z <= vach dich (runtime: 590.8,-1519.2 = 539 m ve phia bac vach dich, +150000 o mau dau tien).
    // Yeu cau phai dung TRONG hanh lang tau (inStrip, cung dinh nghia nhom tau dung de chan cham)
    // hoac den gan den diem duoc danh dau.
    if ((inStrip && pz() <= d5.goalZ + 6) || dist(trainSt.x, d5.goalZ) < 10) {
      finish(true, a.reward * (0.5 + 0.5 * clamp(a.timer / a.timerMax, 0, 1)));
      return;
    }
    if (a.timer <= 0) finish(false);
  }

  // lantern: collect n points (night-gated beacons), flat pay
  function updLantern(a, dt) {
    const d = DEFS[a.id], p = d.p, data = a.data;
    const per = Math.round(d.reward / p.n / 1000) * 1000;
    data.pts.forEach((L, i) => {
      if (data.got[i]) return;
      if (dist(L.x, L.z) < 7) {
        data.got[i] = true;
        data.count++;
        const g = data.beacons[i];
        if (g && g.userData) g.userData.collected = true;
        const pay = (data.count >= p.n) ? (d.reward - data.earned) : per;
        data.earned += pay;
        toast('Đèn lồng ' + data.count + '/' + p.n + ' · +' + fmtVND(pay),
          'Lantern ' + data.count + '/' + p.n, KIT.lantern);
        if (data.count >= p.n) finish(true, d.reward);
      }
    });
  }

  // final mission: police heat must stay up until the last crate lands
  function reassertHeat(a) {
    const p = DEFS[a.id].p;
    if (t - (a.data.heatT != null ? a.data.heatT : -99) < 4) return;
    a.data.heatT = t;
    const ps = ctx.player && ctx.player.state;
    if (ps && typeof ps.heat === 'number' && ps.heat < (p.heat || 2)) {
      ps.heat = p.heat || 2;
      if (ctx.police && ctx.police.setHeat) ctx.police.setHeat(p.heat || 2);
    }
  }

  // ---- markers for the HUD minimap ----
  function markers() {
    const out = [];
    if (active) {
      const a = active, id = a.id, type = DEFS[id].type;
      if (type === 'deliver' || type === 'final') {
        a.data.spots.forEach((s) => { if (!s.got) out.push({ x: s.x, z: s.z, id, kind: 'target' }); });
      } else if (type === 'race') {
        out.push({ x: ring.x, z: ring.z + ring.r, id, kind: 'target' });
      } else if (type === 'taxi') {
        const p = a.data.phase === 0 ? taxiPickup : DEFS[id].p.dest;
        out.push({ x: p.x, z: p.z, id, kind: 'target' });
      } else if (type === 'train') {
        out.push({ x: trainSt.x, z: a.data.goalZ, id, kind: 'target' });
      } else if (type === 'lantern') {
        a.data.pts.forEach((L, i) => { if (!a.data.got[i]) out.push({ x: L.x, z: L.z, id, kind: 'lantern' }); });
      }
      return out;
    }
    for (const idStr of Object.keys(DEFS)) {
      const id = +idStr;
      if (!done.has(id) && !isLocked(id) && startBeacons[id]) {
        out.push({ x: DEFS[id].start.x, z: DEFS[id].start.z, id, kind: 'start' });
      }
    }
    return out;
  }

  // ---- catalogue / chapter / story API (menu module codes against this) ----
  function list() {
    return Object.keys(DEFS).map((k) => {
      const id = +k, d = DEFS[id];
      const locked = isLocked(id);
      const isDone = done.has(id);
      const isActive = !!(active && active.id === id);
      return {
        id, ch: d.ch, vi: d.vi, en: d.en, desc: d.desc, reward: d.reward,
        status: isDone ? 'done' : isActive ? 'active' : locked ? 'locked' : 'available',
        lockedWhy: locked ? lockWhyVi(id) : '',
        done: isDone, active: isActive,
      };
    });
  }
  function chapters() {
    return CHAPTERS.map((c) => ({
      n: c.n, vi: c.vi, en: c.en, blurb: c.blurb, need: c.need,
      unlocked: done.size >= c.need,
    }));
  }
  function getStory(id) {
    const s = STORY[+id];
    if (!s) return { introVi: '', introEn: '', outroVi: '', outroEn: '' };
    return { introVi: s.iv, introEn: s.ie, outroVi: s.ov, outroEn: s.oe };
  }
  function getPrologue() { return { vi: PROLOGUE.vi, en: PROLOGUE.en }; }
  function select(id) {
    id = +id;
    if (!DEFS[id]) return false;
    if (isLocked(id)) {
      toast('Nhiệm vụ chưa mở khóa', 'Mission locked — ' + lockWhyEn(id), KIT.uiRed);
      return false;
    }
    if (done.has(id)) {
      toast('Đã hoàn thành nhiệm vụ này', 'You have already completed this mission', KIT.uiGold);
      return false;
    }
    // 2026-12-15 N7D (N7-MIS-5/6): bảng nhiệm vụ (51_mmenu.js open() :331) mở được ngay khi đang có
    // nhiệm vụ chạy, mà select() ở đây không kiểm tra `active`. Hai lỗi thật, cả hai đều mất tiền:
    //  (a) chọn thêm một dòng đang "available" -> start() ghi đè `active`: nhiệm vụ cũ mất IM LẶNG
    //      (không toast, không onComplete, mất tiến độ + đồng hồ). Chính 51_mmenu.js:290 ghi
    //      "hand over to the missions module (it toasts why on false)" nhưng select() trả true
    //      và không nói gì -> người chơi không biết việc mình vừa mất.
    //  (b) chọn TRÙNG dòng đang chạy -> start() chạy lại từ đầu, đồng hồ đảo về MAX. MIS-4 có
    //      timerMax 45 s và tiền = reward*(0.5+0.5*timer/timerMax), nên sắp hết giờ chỉ cần mở
    //      bảng chọn lại là được 45 s mới -> hồi sinh đồng hồ, vẫn ăn thưởng theo giờ còn lại.
    // Chặn cả hai theo đúng mẫu storyBusy() ở trên. Không đổi start(): đường debug/story giữ nguyên.
    if (active && active.id === id) {
      toast('Nhiệm vụ này đang chạy — chờ hết giờ nếu muốn nhận lại',
        'This mission is already running — wait for the timer to run out to take it again', KIT.uiGold);
      return false;
    }
    if (active) {
      toast('Đang làm: ' + active.vi + ' — hoàn thành trước khi nhận việc khác',
        'Already working on: ' + active.en + ' — finish it before taking another job', KIT.uiGold);
      return false;
    }
    return start(id);
  }
  function onComplete(cb) { if (typeof cb === 'function') cbs.push(cb); }
  function debugComplete(id) {
    id = +id;
    if (!DEFS[id] || done.has(id)) return false;
    if (active && active.id === id) { finish(true); return true; }
    if (active) clearTargets();
    const d = DEFS[id];
    active = { id, vi: d.vi, en: d.en, reward: d.reward, timer: 1, timerMax: 1, data: {} };
    finish(true, d.reward);
    return true;
  }

  // ---- public race state for the HUD (race fix) ----
  // 50_hud.js reads ONE shape for the "Hạng x/y · Vòng a/b" panel and the
  // minimap rival dots, and it used to look only at GH.race.state (the free
  // race) — so story races showed no rank/lap at all. Story races now publish
  // the same shape while a race mission is active. The state object and its
  // rival dots are reused in place: the HUD polls this every frame.
  const raceSt = {
    phase: 'idle', pos: 1, total: 4, lap: 1, laps: 1,
    time: 0, countdown: 0, rivals: [], results: null,
  };
  function raceState() {
    const d = active ? DEFS[active.id] : null;
    if (!d || d.type !== 'race') {
      // results card lingers ~9 s after the finish (active is already null)
      if (lastRace.results.length && nowMs() < lastRace.until) {
        raceSt.phase = 'done';
        raceSt.pos = lastRace.pos;
        raceSt.results = lastRace.results;
        return raceSt;
      }
      raceSt.phase = 'idle';
      raceSt.results = null;
      return null;
    }
    const p = d.p || {};
    const lapLen = 2 * Math.PI * ring.r;
    const laps = p.laps || 1;
    const prog = active.data.prog || 0;
    let pos = 1;
    for (const r of rivals) if (r.prog > prog) pos++;
    while (raceSt.rivals.length < rivals.length) raceSt.rivals.push({ x: 0, z: 0, name: '' });
    raceSt.rivals.length = rivals.length;
    for (let i = 0; i < rivals.length; i++) {
      const m = rivals[i].mesh;
      raceSt.rivals[i].x = m ? m.position.x : 0;
      raceSt.rivals[i].z = m ? m.position.z : 0;
    }
    raceSt.phase = 'race';
    raceSt.pos = pos;
    raceSt.total = rivals.length + 1;
    raceSt.lap = clamp(Math.floor(Math.max(0, prog) / lapLen) + 1, 1, laps);
    raceSt.laps = laps;
    raceSt.time = Math.max(0, (active.timerMax || 0) - active.timer);
    return raceSt;
  }

  syncStartBeacons();

  return {
    start, update, markers, list, onComplete, save, load, debugComplete,
    select, chapters, getStory, getPrologue, raceState,
    get beacons() { return beaconRoot; },
    get active() { return active; },
    get money() { return money; },
    get doneIds() { return [...done]; },
    get ring() { return ring; },
  };
}
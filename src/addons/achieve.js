// achieve.js — "Thành tựu": achievements with a toast + chime on unlock, an
// overlay list with progress bars, persistence in localStorage 'hanoi36_achieve'.
//   `  (Backquote) toggle the list (Esc closes). A phone app is registered too
//      when the phone addon exposes registerApp().
// Data: read-only polling of public state every 0.5 s (player, police, missions,
// race, other addons' stats — all guarded) PLUS ctx.feed.onPost(cb) when the
// Phây feed exists (tags: stamps, timetrial, dogrescue, banhmi,
// breathtest, tradeprofit, pawn, garage, metro, wanted, fireworks, liondance…).
// Nothing here writes to other systems.
const SAVE_KEY = 'hanoi36_achieve';
const POLL = 0.5;

// [id, icon, vi name, en name, vi how, en how, counter, goal]
const DEFS = [
  ['first_ride', '🛵', 'Lên xe đi em ơi', 'Hop on, darling', 'Lần đầu leo lên xe', 'Ride a vehicle for the first time', 'rides', 1],
  ['km10', '🗺️', 'Xe ôm tập sự', 'Trainee xe ôm', 'Chạy xe 10 km', 'Ride 10 km', 'km', 10],
  ['km100', '🏍️', 'Phượt thủ Hà thành', 'Hanoi road warrior', 'Chạy xe 100 km', 'Ride 100 km', 'km', 100],
  ['kmh80', '💨', 'Gió thổi bay mũ', 'Hat blown away', 'Đạt 60 km/h', 'Reach 60 km/h', 'topKmh', 60],
  ['kmh120', '🚀', 'Tốc độ bàn thờ', 'Altar speed', 'Đạt 80 km/h (kịch kim, đừng thử ngoài đời!)', 'Reach 80 km/h (flat out, never in real life!)', 'topKmh', 80],
  ['walk5', '👟', 'Đi bộ cho khoẻ', 'Walking is healthy', 'Đi bộ 5 km', 'Walk 5 km', 'walkKm', 5],
  ['night20', '🦉', 'Cú đêm phố cổ', 'Old Quarter night owl', 'Chạy 20 km lúc trời tối', 'Ride 20 km at night', 'nightKm', 20],
  ['rain5', '🦇', 'Áo mưa cánh dơi', 'Bat-wing raincoat', 'Chạy 5 km dưới mưa', 'Ride 5 km in the rain', 'rainKm', 5],
  ['longbien', '🌉', 'Qua cầu gió bay', 'Windy bridge crossing', 'Chạy qua cầu Long Biên', 'Cross the Long Biên bridge', 'bridge', 1],
  ['explorer', '🧭', 'Thổ địa Hà Nội', 'Local spirit of Hanoi', 'Ghé 6 khu: phố cổ, hồ Gươm, Ba Đình, hồ Tây, phố đường tàu, khu nhà cao tầng', 'Visit 6 districts: Old Quarter, Hoàn Kiếm, Ba Đình, West Lake, Train Street, glass towers', 'places', 6],
  ['honk100', '📯', 'Bấm còi như hơi thở', 'Honking is breathing', 'Bấm còi 100 lần', 'Honk 100 times', 'honks', 100],
  ['escape3', '🫥', 'Cắt đuôi 3 sao', 'Shook off 3 stars', 'Thoát khỏi truy đuổi 3 sao', 'Escape a 3-star police chase', 'escapes3', 1],
  ['busted', '🚓', 'Mời anh về phường', 'Down to the station', 'Bị cảnh sát tóm một lần', 'Get busted once', 'busted', 1],
  ['died', '🩹', 'Ngã đâu đứng dậy đấy', 'Fall down, get up', 'Gục ngã và hồi sinh', 'Go down and respawn', 'deaths', 1],
  ['mission1', '📋', 'Việc đầu tiên', 'First job', 'Hoàn thành 1 nhiệm vụ', 'Finish a mission', 'missions', 1],
  ['mission15', '🏆', 'Tay chạy Grap', 'Grap rider', 'Hoàn thành 20 đơn Grap', 'Finish 20 Grap orders', 'gigDone', 20],
  ['race_win', '🥇', 'Vua đường đua hồ Gươm', 'King of the lake race', 'Về nhất cuộc đua tự do', 'Win the free race', 'raceWins', 1],
  ['stamps10', '📮', 'Nhà sưu tầm tem', 'Stamp collector', 'Nhặt 10 con tem Hà Nội xưa', 'Collect 10 old Hanoi stamps', 'stamps', 10],
  ['stamps30', '🖼️', 'Bộ tem Hà Nội xưa', 'The full old Hanoi set', 'Nhặt đủ 30 con tem', 'Collect all 30 stamps', 'stamps', 30],
  // LOI #26: phạt nguội cameras removed — 'speedcam' is retired (already-unlocked
  // saves keep showing it; it no longer counts toward the total).
  ['speedcam', '📸', 'Lên ảnh phạt nguội', 'Starring on a speed camera', 'Bị camera phạt nguội chụp', 'Get snapped by a speed camera', 'speedcams', 1],
  ['timetrial', '⏱️', 'Đua với đồng hồ', 'Racing the clock', 'Chạy xong một lượt đua tính giờ', 'Finish a time trial', 'trials', 1],
  ['dogs3', '🐕', 'Hiệp sĩ cứu cún', 'Doggo knight', 'Cứu 3 chú chó khỏi bọn trộm', 'Rescue 3 dogs from thieves', 'dogs', 3],
  ['banhmi', '🥖', 'Vua bánh mì', 'Bánh mì tycoon', 'Kiếm 1.000.000₫ nhờ bán bánh mì', 'Earn 1,000,000₫ selling bánh mì', 'banhmi', 1000000],
  ['breath', '🍺', 'Thổi vào đây!', 'Blow into this!', 'Bị kiểm tra nồng độ cồn', 'Get breathalysed', 'breath', 1],
  ['sos', '🆘', 'Được cả mạng xã hội cứu', 'Saved by social media', 'Đăng Facebook cầu cứu khi hết xăng', 'Post a Facebook SOS when dry', 'sos', 1],
  ['thuoclao', '🪈', 'Biết mùi thuốc lào', 'Thuoc lao dizzy', 'Rít hơi thuốc lào đầu tiên', 'Take the first hit of the thuoc lao pipe', 'laoHits', 1],
  ['trade10m', '🦈', 'Cá mập phố nghề', 'Craft-street shark', 'Lãi 10.000.000₫ khi buôn bán', 'Make 10,000,000₫ trading profit', 'tradeProfit', 10000000],
  ['pawn', '🏦', 'Bước chân vào tiệm cầm đồ', 'First time at the pawnshop', 'Cầm đồ một lần', 'Pawn something', 'pawns', 1],
  ['stage3', '✈️', 'Độ 3 kêu như máy bay', 'Stage 3, sounds like a jet', 'Độ máy lên Độ 3', 'Upgrade an engine to Stage 3', 'stage3', 1],
  ['metro', '🚇', 'Lên tàu điện', 'All aboard the metro', 'Đi tàu điện một chuyến', 'Ride the metro once', 'metro', 1],
  ['grab', '🟢', 'Khách quen của Grap', 'Grap regular', 'Đi Grap tới nơi 3 lần', 'Finish 3 Grap rides', 'grab', 3],
  ['puppet', '🎭', 'Xem múa rối nước', 'Water puppet fan', 'Xem một buổi múa rối nước', 'Watch a water puppet show', 'puppet', 1],
  ['fireworks', '🎆', 'Đón giao thừa bên hồ', 'New Year by the lake', 'Xem pháo hoa Giao thừa ở hồ Gươm', 'Watch the Giao thừa fireworks at the lake', 'fireworks', 1],
  ['liondance', '🦁', 'Chạy theo múa lân', 'Chasing the lion dance', 'Gặp đoàn múa lân Trung thu', 'Meet the Mid-Autumn lion dance', 'liondance', 1],
  ['millionaire', '💰', 'Triệu phú phố cổ', 'Old Quarter millionaire', 'Có 10.000.000₫ trong túi', 'Hold 10,000,000₫', 'maxMoney', 10000000],
  ['dogcatch', '🐶', 'Trộm chó nghe tên là chạy', 'Terror of dog thieves', 'Bắt được 3 tên trộm chó', 'Bust 3 dog thieves', 'dogCatches', 3],
  ['nailbust', '🔨', 'Khắc tinh đinh tặc', 'Bane of the nail scatterers', 'Tóm được 3 thằng rải đinh', 'Bust 3 nail scatterers', 'nailBusts', 3],
  ['bulky3', '🛋️', 'Chở hàng cồng kềnh', 'Bulky-load legend', 'Giao trọn 3 đơn hàng cồng kềnh', 'Finish 3 bulky deliveries', 'bulkyDelivers', 3],
].map(([id, icon, vi, en, hvi, hen, c, goal]) => ({ id, icon, vi, en, hvi, hen, c, goal, retired: id === 'speedcam' }));

const PLACES = [   // [key, x, z, radius]
  ['oq', 599, -339, 260], ['lake', 0, 0, 300], ['badinh', -620, 120, 200],
  ['taylake', -560, -620, 420], ['train', 560, -840, 140], ['modern', 690, 700, 300],
];
const fmtVND = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '₫';
// money in a feed post: "1.200.000₫", "1,200,000₫", "12 triệu", "1,5 triệu"
export function parseMoney(s) {
  if (!s) return 0;
  s = String(s);
  let m = s.match(/(\d+(?:[.,]\d+)?)\s*(triệu|million)/i);
  if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 1e6);
  m = s.match(/(\d{1,3}(?:[.,]\d{3})+|\d{4,})\s*(₫|đ|vnd|dong)/i);
  if (m) return parseInt(m[1].replace(/[.,]/g, ''), 10) || 0;
  return 0;
}

export function create(ctx) {
  // ---------------------------------------------------------------- state
  const S = { v: 1, un: {}, c: {}, seen: {} };
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && typeof d === 'object') {
      if (d.un && typeof d.un === 'object') S.un = d.un;
      if (d.c && typeof d.c === 'object') for (const k in d.c) if (Number.isFinite(d.c[k])) S.c[k] = d.c[k];
      if (d.seen && typeof d.seen === 'object') S.seen = d.seen;
    }
  } catch { /* fresh */ }
  let dirty = false, saveT = 0;
  function save() { dirty = false; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* private */ } }
  const get = (k) => S.c[k] || 0;
  function add(k, n) { if (!(n > 0)) return; S.c[k] = get(k) + n; dirty = true; }
  function setMax(k, v) { if (Number.isFinite(v) && v > get(k)) { S.c[k] = v; dirty = true; } }

  // corner stack: a medal must not cover the road ahead or the traffic lights
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col, { corner: true }); };

  // ---------------------------------------------------------------- chime
  let own = null;   // private AudioContext only when the game's is not exposed
  function chime() {
    const A = ctx.audio;
    if (!A || A.running === false || ctx.state.muted || A.muted) return;
    try {
      let ac, dest;
      if (A.context && A.master) { ac = A.context; dest = A.master; }
      else {
        if (!own) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; own = new AC(); }
        ac = own; dest = own.destination;
      }
      if (ac.state !== 'running') { if (ac.resume) ac.resume().catch(() => {}); return; }
      const t0 = ac.currentTime + 0.02;
      [784, 988, 1319].forEach((f, i) => {   // G5 B5 E6 arpeggio
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        const t = t0 + i * 0.09;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o.connect(g); g.connect(dest);
        o.onended = () => { o.disconnect(); g.disconnect(); };
        o.start(t); o.stop(t + 0.5);
      });
      api.chimes++;
    } catch { /* audio optional */ }
  }

  // ---------------------------------------------------------------- unlock
  const queue = [];        // toasts spaced out when several unlock together
  let queueT = 0;
  function check() {
    let fresh = false;
    for (const d of DEFS) {
      if (S.un[d.id] || d.retired) continue;
      if (get(d.c) >= d.goal) {
        S.un[d.id] = Date.now();
        dirty = true;
        queue.push(d);
        api.unlocks++;
        fresh = true;
      }
    }
    if (fresh) save();           // counters alone are flushed every 10 s / on page hide
    if (open) render();
  }

  // ---------------------------------------------------------------- feed
  let subscribed = false;
  function onPost(p) {
    if (!p) return;
    const tag = String(p.tag || ''), txt = (p.vi || '') + ' ' + (p.en || '');
    switch (tag) {
      case 'stamps': add('stampPosts', 1); if (!addon('collect')) setMax('stamps', get('stampPosts')); break;
      case 'dogrescue': if (!lifeStats()) add('dogs', 1); break;
      case 'banhmi': if (!lifeStats()) add('banhmi', parseMoney(p.vi) || parseMoney(p.en)); break;
      case 'breathtest': add('breath', 1); break;
      case 'fuelsos': add('sos', 1); break;
      case 'thuoclao': add('laoHits', 1); break;   // thuoclao.js: first pipe hit
      case 'garage': if (/độ\s*3|stage\s*3/i.test(txt)) add('stage3', 1); break;
      case 'metro': add('metro', 1); break;
      case 'grab': add('grabPosts', 1); if (!ctx.grab) setMax('grab', get('grabPosts')); break;
      case 'fireworks': if (/giao thừa|midnight|new year/i.test(txt)) add('fireworks', 1); break;
      case 'liondance': add('liondance', 1); break;
      case 'dogthief': if (/bắt|caught/i.test(txt)) add('dogCatches', 1); break;
      case 'nails': if (/tóm|bắt được|caught/i.test(txt)) add('nailBusts', 1); break;
      case 'bulky': if (/giao|deliver/i.test(txt)) add('bulkyDelivers', 1); break;
      default: break;
    }
    if (/rối nước|water puppet/i.test(txt)) add('puppet', 1);
    check();
  }
  function trySubscribe() {
    if (subscribed || !ctx.feed || typeof ctx.feed.onPost !== 'function') return;
    subscribed = true;
    try { (ctx.feed.onTry || ctx.feed.onPost)(onPost); } catch { subscribed = false; }
  }

  // ---------------------------------------------------------------- polling
  const addon = (id) => (ctx.addons || []).find((a) => a && a.id === id) || null;
  const val = (o, k) => { try { const v = o && o[k]; return typeof v === 'function' ? v.call(o) : v; } catch { return undefined; } };
  function lifeStats() { const l = addon('life'); const s = l && val(l, 'stats'); return s && s.stats ? s.stats : null; }
  let last = null, wasOnFoot = true, wasDead = false, maxStars = 0, lastBusted = null, racePhase = 'idle';
  let fireT = 0;
  function poll() {
    const P = ctx.player, ps = P && P.state;
    if (!ps || !ctx.state.started) return;
    const v = !ps.onFoot && ps.vehicle ? ps.vehicle : null;
    const s = v && v.state ? v.state : ps;
    // distances (teleports and respawns filtered out)
    if (last) {
      const d = Math.hypot(s.x - last.x, s.z - last.z);
      if (d < 50 && !ps.dead) {
        if (v && last.v) {
          add('km', d / 1000);
          if ((ctx.night || 0) > 0.6) add('nightKm', d / 1000);
          if (ctx.weather && ctx.weather.isRaining && ctx.weather.isRaining()) add('rainKm', d / 1000);
        } else if (!v && !last.v) add('walkKm', d / 1000);
      }
    }
    // Long Biên: on the deck (y > 5) east of the river band, having started west of it
    if (v && s.y > 5 && Math.abs(s.z + 160) < 25) {
      if (s.x < 1000) S.seen.lbW = 1;
      if (s.x > 1320 && S.seen.lbW) { setMax('bridge', 1); }
    } else if (!(Math.abs(s.z + 160) < 40 && s.x > 900 && s.x < 1420)) S.seen.lbW = 0;
    last = { x: s.x, z: s.z, v: !!v };
    if (v) setMax('topKmh', Math.abs(s.speed || 0) * 3.6);
    if (v && wasOnFoot) add('rides', 1);
    wasOnFoot = !v;
    if (ps.dead && !wasDead) { add('deaths', 1); maxStars = 0; }   // going down wipes the stars: that is no escape
    wasDead = !!ps.dead;
    setMax('maxMoney', ps.money || 0);
    for (const [k, x, z, r] of PLACES) {
      if (!S.seen[k] && (s.x - x) ** 2 + (s.z - z) ** 2 < r * r) { S.seen[k] = 1; dirty = true; }
    }
    setMax('places', PLACES.filter((p) => S.seen[p[0]]).length);
    // police: escape = reached 3 stars, back to 0 without a new bust
    const pol = ctx.police;
    if (pol) {
      const st = val(pol, 'stars') || 0, bc = val(pol, 'bustedCount') || 0;
      if (lastBusted === null) lastBusted = bc;
      if (bc > lastBusted) { add('busted', bc - lastBusted); maxStars = 0; }
      lastBusted = bc;
      if (st >= 3) maxStars = 3;
      if (st === 0 && maxStars >= 3) { add('escapes3', 1); maxStars = 0; }
    }
    // missions
    const m = ctx.missions;
    if (m) { const d = val(m, 'doneIds'); if (d && typeof d.length === 'number') setMax('missions', d.length); }
    try { setMax('missions', ctx.story.debug.info().done.length); } catch { /* story not ready */ }   // the missions of today live in the story
    // race
    const rs = ctx.race && ctx.race.state;
    if (rs) {
      if (rs.phase === 'done' && racePhase !== 'done') { add('races', 1); if (rs.pos === 1) add('raceWins', 1); }
      racePhase = rs.phase;
    }
    // other addons (all optional)
    const col = addon('collect');
    if (col) setMax('stamps', val(col, 'collected') || 0);
    if (!col) setMax('stamps', get('stampPosts'));
    const ls = lifeStats();
    if (ls) { setMax('dogs', ls.dogs || 0); setMax('banhmi', ls.earned || 0); }
    if (ctx.grab && ctx.grab.stats) { const g = ctx.grab.stats(); if (g && g.done) setMax('grab', g.done); }
    if (ctx.gig && ctx.gig.stats) { const g = ctx.gig.stats(); if (g && g.done) setMax('gigDone', g.done); }
    const me = addon('metro');
    if (me) { const st = val(me, 'stats'); if (st && st.rides) setMax('metro', st.rides); }
    // festival: big show running while the player is near the lake
    const fe = ctx.festival;
    if (fe && fe.stats) {
      const fs = fe.stats();
      if (fs && fs.show && fs.show.kind === 'big' && Math.hypot(s.x, s.z) < 700) {
        fireT += POLL;
        if (fireT >= 5) setMax('fireworks', 1);
      } else fireT = 0;
      if (fs && fs.troupe && Math.hypot(s.x - fs.troupe.x, s.z - fs.troupe.z) < 30) setMax('liondance', 1);
    }
    check();
  }

  // ---------------------------------------------------------------- overlay
  const css = document.createElement('style');
  css.textContent = [
    '#ach{position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:45;pointer-events:none}',
    '#ach .pn{pointer-events:auto;width:min(560px,94vw);max-height:82vh;overflow:auto;background:rgba(12,14,20,.94);border:1px solid #d4a537;',
    '  border-radius:12px;padding:12px 14px;color:#eee;font:500 13px/1.35 system-ui,sans-serif;box-shadow:0 8px 40px #000}',
    '#ach h2{margin:0 0 2px;font:900 17px system-ui;color:#ffd24a;letter-spacing:.5px}#ach .sub{opacity:.7;font-size:11px;margin-bottom:8px}',
    '#ach .r{display:flex;gap:10px;align-items:center;padding:6px 2px;border-bottom:1px solid #2a2d36}',
    '#ach .ic{font-size:22px;width:30px;text-align:center;filter:grayscale(1);opacity:.45}#ach .r.u .ic{filter:none;opacity:1}',
    '#ach .nm{font-weight:800}#ach .r.u .nm{color:#ffd24a}#ach .en{opacity:.65;font-size:11px}',
    '#ach .bar{height:5px;border-radius:3px;background:#2a2d36;margin-top:3px;overflow:hidden}#ach .bar i{display:block;height:100%;background:#d4a537}',
    '#ach .r.u .bar i{background:#6fdc6f}#ach .pr{margin-left:auto;font-size:11px;opacity:.8;white-space:nowrap;text-align:right}',
  ].join('\n');
  document.head.appendChild(css);
  const root = document.createElement('div'); root.id = 'ach';
  root.innerHTML = '<div class="pn"><h2></h2><div class="sub"></div><div class="ls"></div></div>';
  document.body.appendChild(root);
  let open = false;
  function prog(d) {
    const v = get(d.c);
    if (d.goal >= 100000) return [Math.min(v, d.goal), fmtVND(Math.min(v, d.goal)) + ' / ' + fmtVND(d.goal)];
    const shown = d.c.endsWith('Km') || d.c === 'km' ? Math.min(v, d.goal).toFixed(1) : Math.floor(Math.min(v, d.goal));
    return [Math.min(v, d.goal), shown + ' / ' + d.goal + (d.c === 'topKmh' ? ' km/h' : d.c.toLowerCase().endsWith('km') ? ' km' : '')];
  }
  function render() {
    // LOI #26: retired defs (speedcam) count toward nothing — the total is the
    // active list; an already-unlocked retired def still shows with its date.
    const active = DEFS.filter((d) => !d.retired);
    const n = active.filter((d) => S.un[d.id]).length;
    root.querySelector('h2').textContent = '🏅 THÀNH TỰU · ACHIEVEMENTS  ' + n + '/' + active.length;
    root.querySelector('.sub').textContent = 'Nhấn ` hoặc Esc để đóng · Press ` or Esc to close';
    const ls = root.querySelector('.ls');
    ls.textContent = '';
    for (const d of DEFS) {
      const u = !!S.un[d.id];
      if (d.retired && !u) continue;
      const [v, txt] = prog(d);
      const r = document.createElement('div'); r.className = 'r' + (u ? ' u' : ''); r.dataset.id = d.id;
      const ic = document.createElement('div'); ic.className = 'ic'; ic.textContent = d.icon;
      const mid = document.createElement('div'); mid.style.flex = '1';
      const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = d.vi;
      const en = document.createElement('div'); en.className = 'en'; en.textContent = d.en + ' — ' + d.hvi + ' / ' + d.hen;
      const bar = document.createElement('div'); bar.className = 'bar';
      const fill = document.createElement('i'); fill.style.width = (u ? 100 : Math.floor(100 * v / d.goal)) + '%';
      bar.appendChild(fill);
      mid.append(nm, en, bar);
      const pr = document.createElement('div'); pr.className = 'pr';
      pr.textContent = u ? '✓ ' + new Date(S.un[d.id]).toLocaleDateString('vi-VN') : txt;
      r.append(ic, mid, pr);
      ls.appendChild(r);
    }
  }
  function setOpen(o) {
    open = !!o;
    root.style.display = open ? 'flex' : 'none';
    if (open) render();
  }
  // phone app (only if the phone addon offers a registration hook)
  function tryPhone() {
    const ph = addon('phone');
    if (ph && typeof ph.registerApp === 'function' && !api.phoneApp) {
      try {
        ph.registerApp({ id: 'achieve', icon: '🏅', vi: 'Thành tựu', en: 'Achievements', bg: '#8a6a12', open: () => setOpen(true) });
        api.phoneApp = true;
      } catch { /* optional */ }
    }
  }

  // ---------------------------------------------------------------- hooks
  let pollT = 0;
  const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
  const api = {
    id: 'achieve',
    helpTitle: ['Thành tựu', 'Achievements'],
    help: [
      { key: '`', vi: 'Mở / đóng danh sách thành tựu (Esc cũng đóng)', en: 'Open / close the achievements list (Esc closes too)' },
      { key: '—', vi: DEFS.filter((d) => !d.retired).length + ' thành tựu: chạy xe, cảnh sát, nhiệm vụ, sưu tầm, lễ hội, buôn bán…', en: DEFS.filter((d) => !d.retired).length + ' achievements: riding, police, missions, collecting, festivals, trading…' },
    ],
    unlocks: 0, chimes: 0, phoneApp: false,
    defs: DEFS,
    get isOpen() { return open; },
    get state() { return JSON.parse(JSON.stringify(S)); },
    progress(id) { const d = DEFS.find((x) => x.id === id); return d ? { v: get(d.c), goal: d.goal, unlocked: !!S.un[d.id] } : null; },
    // Minimal addon-registration hook (added 2026-12-10 for shipper.js/wheelie.js —
    // addons previously had no way to define their own achievement):
    register(def) {
      if (!def || !def.id || DEFS.some((d) => d.id === def.id)) return false;
      DEFS.push({
        id: def.id, icon: def.icon || '🏅', vi: def.vi || def.id, en: def.en || def.id,
        hvi: def.hvi || def.vi || def.id, hen: def.hen || def.en || def.id,
        c: def.c || def.id, goal: def.goal || 1,
      });
      dirty = true; save(); if (open) render();
      return true;
    },
    bump(id, n) { const d = DEFS.find((x) => x.id === id); if (!d) return false; add(d.c, n || 1); check(); return true; },
    setCounter(id, v) { const d = DEFS.find((x) => x.id === id); if (!d) return false; setMax(d.c, v); check(); return true; },
    unlocked() { return DEFS.filter((d) => S.un[d.id]).map((d) => d.id); },
    setOpen,
    pollNow() { poll(); },
    flush() { save(); },
    key(e) {
      if (open && (e.code === 'Escape' || e.code === 'Backquote')) { setOpen(false); return true; }
      if (e.code !== 'Backquote' || e.repeat) return false;
      if (!ctx.state.started || ctx.state.paused || typing()) return false;
      if ((ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) || (ctx.mmenu && ctx.mmenu.isOpen)) return false;
      setOpen(true);
      return true;
    },
    start() { trySubscribe(); tryPhone(); },
    update(h) {
      pollT += h;
      if (pollT < POLL) return;
      pollT = 0;
      trySubscribe();
      tryPhone();
      poll();
    },
    frame(dt) {
      // real-time spacing (main.js caps frame dt, so slow frames would stall the queue)
      if (queue.length) {
        const now = performance.now();
        if (now >= queueT) {
          const d = queue.shift();
          toast('🏅 THÀNH TỰU: ' + d.icon + ' ' + d.vi, 'Achievement unlocked: ' + d.en + ' — ' + d.hen, '#ffd24a');
          chime();
          queueT = now + 2200;
        }
      }
      saveT += dt;
      if (dirty && saveT > 10) { saveT = 0; save(); }
      if (open && ctx.state.paused) setOpen(false);
    },
  };
  // horn: observe H presses (main.js plays the horn; we only count them)
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyH' || e.repeat || typing()) return;
    const ps = ctx.player && ctx.player.state;
    if (!ps || ps.onFoot || !ps.vehicle || ps.dead || ctx.state.paused || !ctx.state.started) return;
    add('honks', 1);
    check();
  });
  window.addEventListener('visibilitychange', () => { if (dirty) save(); });
  window.addEventListener('pagehide', () => { if (dirty) save(); });
  return api;
}

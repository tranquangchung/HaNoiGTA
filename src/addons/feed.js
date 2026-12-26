// feed.js — "Phây": an in-game social feed that reacts to what the player does.
// Fictional Hanoi users post (Vietnamese + English) about speed records, police
// chases, busts, races, finished missions, big money moves, rain and nightfall.
// The phone addon renders it (app "Phây", with an unread badge).
//
// Public API for other addons (always guard: `if (ctx.feed && ctx.feed.post) ...`):
//   ctx.feed.post(textVi, textEn, tag) -> post id, or null when rejected/rate-limited
//     textVi/textEn: plain text (HTML is escaped on render, max 220 chars),
//     tag: short [a-z0-9_-] label (e.g. 'speedcam', 'trade'); same tag at most every 3 s.
// Game state is read only through public ctx fields; nothing is written back.
const SAVE_KEY = 'hanoi36_radio_feed';
const MAX_POSTS = 50;
const TAG_GAP = 3000;            // ms between two posts with the same tag
const GLOBAL_GAP = 400;          // ms between any two posts

const USERS = [
  ['Hùng Xe Ôm Đầu Ngõ', '🧔', '#ff9d5c'], ['Lan Phở Gánh', '👩‍🍳', '#ff6fa8'],
  ['Hội Trà Đá Vỉa Hè', '🧊', '#5cc8ff'], ['Thánh Soi Camera', '📸', '#ffd54a'],
  ['Hội Ghét Tắc Đường', '😤', '#ff5f5f'], ['Bà Tám Hàng Mã', '👵', '#c59cff'],
  ['Minh Hóng Biến', '👀', '#7dff9a'], ['Cô Giáo Thảo Hồ Tây', '👩‍🏫', '#ffb86b'],
  ['Tuấn Đua Đêm', '🏍️', '#6fd3ff'], ['Hà Nội Mưa Không Em', '🌧️', '#9ab8ff'],
  ['Shipper Dũng 5 Sao', '📦', '#ffc857'], ['Chú Bảy Bán Kem Tràng Tiền', '🍦', '#ff9ecf'],
];

// templates per event: [vi, en]; placeholders {kmh} {area} {n} {money} {stars} {pos}
const T = {
  speedcam: [
    ['Camera phạt nguội vừa chụp được một con xe chạy {kmh} km/h {area}. Bay chứ không phải chạy 😱', 'Speed camera just caught someone doing {kmh} km/h {area}. That was flying, not riding 😱'],
    ['Ai vừa phóng {kmh} km/h {area} thế, gió thổi bay cả mẹt bún của tôi 😭', 'Who just zoomed through {area} at {kmh} km/h? Blew my noodle tray away 😭'],
    ['Kỷ lục mới {area}: {kmh} km/h. Phiếu phạt chắc dài hơn sớ Táo Quân 📜', 'New record {area}: {kmh} km/h. That ticket will be longer than a New Year comedy script 📜'],
  ],
  chase: [
    ['Có biến {area}! Cảnh sát đang rượt một thanh niên, {stars} sao truy nã 🚨🚨', 'Drama {area}! Police chasing some guy, {stars}-star wanted level 🚨🚨'],
    ['Đang ngồi trà đá {area} thì cả đoàn xe cảnh sát hú còi chạy qua. Phim hành động miễn phí 🍿', 'Sipping iced tea when a whole police convoy screams past {area}. Free action movie 🍿'],
  ],
  escape: [
    ['Ơ thế là thoát à? Cảnh sát mất dấu thanh niên đó rồi các bác ạ 🫥', 'Wait, he got away? The police lost him, folks 🫥'],
    ['Pha cắt đuôi {area} đỉnh thật, đề nghị cho đi đóng phim Hollywood 🎬', 'That getaway {area} was legendary — send him to Hollywood 🎬'],
  ],
  busted: [
    ['Cuối cùng cũng bị tóm {area}. Lần sau đi chậm thôi em ơi 👮', 'Finally busted {area}. Slow down next time, kiddo 👮'],
    ['Vừa thấy {area} có bạn được mời về phường uống trà. Không phải trà đá đâu 😬', 'Just saw someone "invited for tea" at the police station {area}. Not iced tea 😬'],
  ],
  // LOI #57 (GOPY D 2026-12-22): crash reactions — a sudden speed kill while
  // riding means somebody just hit something, and Hanoi always films it.
  crash: [
    ['Nghe RẦM một tiếng {area} — hình như có bạn vừa tông xe, ai cũng dừng cả lại xem 😳', 'Heard a huge CRASH {area} — looks like somebody just wrecked, everyone stopped to look 😳'],
    ['Va chạm {area}, tiếng sắt thép nghe chói tai. Các bác đi đứng thận trọng nhé 🙏', 'Metal crunching {area} — ride careful, folks 🙏'],
  ],
  racewin: [
    ['VÔ ĐỊCH! Có người vừa thắng cuộc đua quanh hồ, bỏ xa cả hội đua đêm 🏆', 'CHAMPION! Someone just won the lake race and left the night riders in the dust 🏆'],
    ['Hội đua Hồ Tây xin bái phục, tay lái lụa thật sự 🙇', 'The West Lake racing crew bows down — silky-smooth handling 🙇'],
  ],
  racelose: [
    ['Về thứ {pos} thôi nhưng tinh thần thể thao 10 điểm 👏', 'Only P{pos}, but 10/10 sportsmanship 👏'],
    ['Đua xong về thứ {pos}, chắc tại xe chưa đổ xăng A95 😅', 'Finished P{pos} — must be the cheap fuel 😅'],
  ],
  mission: [
    ['Nghe đồn có người vừa xong nhiệm vụ thứ {n} rồi. Dân chơi phố cổ có khác 😎', 'Word is someone just wrapped up mission #{n}. Old Quarter pro 😎'],
    ['Lại một phi vụ thành công ({n} nhiệm vụ). Ai thuê người này vậy, cho xin số 📞', 'Another job done ({n} missions). Who hires this person? Need their number 📞'],
  ],
  rich: [
    ['Có ông vừa bỏ túi {money} một phát. Khao trà đá cả phố đi anh ơi 💸', 'Someone just pocketed {money} in one go. Iced tea for the whole street, please 💸'],
    ['Đếm tiền {money} mà mặt tỉnh bơ, đúng chất đại gia ngầm 🤑', 'Counting {money} with a straight face — true undercover tycoon 🤑'],
  ],
  spend: [
    ['Vừa thấy người vung {money} không chớp mắt. Tiền nhiều để làm gì 🛍️', 'Just watched someone blow {money} without blinking. What is money even for 🛍️'],
  ],
  rain: [
    ['Mưa rồi! Áo mưa cánh dơi đâu hết rồi các bác ☔', 'It is raining! Where are the bat-wing raincoats, folks ☔'],
    ['Hà Nội mưa, đường {area} trơn như đổ mỡ. Đi chậm nhé cả nhà 🌧️', 'Hanoi rain — roads {area} slippery as grease. Ride slow, fam 🌧️'],
  ],
  night: [
    ['Đêm xuống, phố cổ lên đèn. Ai đi ăn ốc đêm không 🐌', 'Night falls, the Old Quarter lights up. Late-night snails anyone? 🐌'],
    ['Giờ này mới là giờ của dân đua đêm. Nhớ bật đèn nhé 🌙', 'Now is the night riders\' hour. Lights on, please 🌙'],
  ],
  welcome: [
    ['Chào mừng bạn lên Facebook! Ở Hà Nội này, làm gì cũng có người hóng 👀', 'Welcome to Facebook! In Hanoi, whatever you do, someone is watching 👀'],
  ],
};

const REPLIES = ['Chuẩn luôn bạn ơi!', 'Haha đọc mà cười xỉu', 'Hôm nào cà phê kể tiếp nhé', 'Bạn ở gần đấy à?', 'Mình cũng thấy y như vậy',
  'Công nhận, Hà Nội chỗ nào cũng có chuyện', 'Đi đường cẩn thận nhé bạn', 'Ai có clip không cho xin với'];

// LOI code52 #8: sentence signature for the no-repeat rule — digits collapse
// so "...62 km/h..." vs "...63 km/h..." count as the SAME sentence (the feed
// used to repost identical lines that differed only in the number/likes).
const sig = (t) => String(t || '').toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();

export function create(ctx) {
  const gs = ctx.state;
  let posts = [], unread = 0, nextId = 1, record = 0, version = 0;
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && Array.isArray(s.posts)) {
      posts = s.posts.filter((p) => p && typeof p.vi === 'string' && typeof p.id === 'number').slice(0, MAX_POSTS);
      unread = Math.max(0, Math.min(99, s.unread | 0));
      record = +s.record || 0;
      nextId = posts.reduce((m, p) => Math.max(m, p.id), 0) + 1;
    }
  } catch { /* fresh */ }
  let saveDue = false;
  const save = () => {
    saveDue = false;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ posts, unread, record })); } catch { /* private */ }
  };
  window.addEventListener('pagehide', () => { if (saveDue) save(); });

  const rnd = (n) => Math.floor(Math.random() * n);
  // {area} brings its own preposition ("ở phố cổ", "in the Old Quarter")
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m))
    .replace(/ở (ở|trên|quanh|bên|trong) /g, '$1 ').replace(/qua (ở|trên|quanh|trong) /g, 'qua ').replace(/(through|past) (in|on|around|by) /g, '$1 ');
  const fmtVND = (n) => Math.round(n || 0).toLocaleString('vi-VN') + '₫';
  function area() {
    const p = ctx.player && ctx.player.state;
    if (!p) return ['trong phố', 'in town'];
    const x = p.x, z = p.z;
    if (x > 900 && x < 1420 && Math.abs(z + 160) < 40) return ['trên cầu Long Biên', 'on Long Bien bridge'];
    if (x > 320 && x < 878 && z > -618 && z < -60) return ['ở phố cổ', 'in the Old Quarter'];
    if ((x / 300) ** 2 + (z / 260) ** 2 < 1) return ['quanh hồ Gươm', 'around Hoan Kiem lake'];
    if (Math.hypot(x + 560, z + 620) < 520) return ['bên hồ Tây', 'by West Lake'];
    if (x > 1320) return ['bên kia sông Hồng', 'across the Red River'];
    return ['trong phố', 'in town'];
  }

  // item 18 (story quiet): a story mission owns the screen — no Phây posts of any
  // kind while it runs (internal event templates, addon posts via ctx.feed.post,
  // and the "new post" toast all funnel through add()).
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  const lastTag = new Map();
  let lastAny = 0, toastAt = 0, lastExternal = 0;
  const listeners = [];
  function add(vi, en, tag, user, base, force) {
    // GOPY E (#58): force bypasses the story-quiet and rate gates — the bust
    // line ("BỊ BẮT" consequences) must land even mid-mission and immediately.
    const now = Date.now();
    if (!force) {
      if (storyOn()) return null;
      if (now - lastAny < GLOBAL_GAP) return null;
      if (now - (lastTag.get(tag) || 0) < TAG_GAP) return null;
      // LOI code52 #8: a sentence may not return within the last 25 posts —
      // drop it (the feed simply posts less often when its pool runs short).
      const sVi = sig(vi), sEn = sig(en);
      for (let i = 0; i < posts.length && i < 25; i++) {
        if (sig(posts[i].vi) === sVi || (sEn && posts[i].en && sig(posts[i].en) === sEn)) return null;
      }
    }
    lastAny = now; lastTag.set(tag, now);
    const u = user || USERS[rnd(USERS.length)];
    const p = { id: nextId++, user: u[0], av: u[1], col: u[2], vi, en, tag, at: now,
      likes0: base != null ? base : 3 + rnd(40), rate: 0.4 + Math.random() * 2.2, cmt: rnd(30), liked: false };
    posts.unshift(p);
    if (posts.length > MAX_POSTS) posts.length = MAX_POSTS;
    unread = Math.min(99, unread + 1);
    version++;
    saveDue = true;
    for (const cb of listeners) { try { cb(p); } catch (e) { console.warn('[feed] listener', e); } }
    const phone = (ctx.addons || []).find((a) => a.id === 'phone');
    const reading = phone && phone.isOpen && phone.screen === 'feed';
    if (!reading && now - toastAt > 15000 && gs.started && ctx.hud && ctx.hud.toast) {
      toastAt = now;
      // LOI #40 item 5 (2026-12-22): notify WITH the post itself (who + snippet),
      // routed by hud to the bottom-right Phây panel ({phay:true}) instead of the
      // centre toast stack; still 15s rate-limited, still suppressed while reading.
      const snip = String(vi).replace(/\s+/g, ' ').trim();
      const sn = snip.length > 46 ? snip.slice(0, 46) + '…' : snip;
      ctx.hud.toast('Facebook: ' + u[0] + ': “' + sn + '”', 'Facebook: ' + u[0] + ' posted', '#4f8cff', { phay: true });
    }
    return p.id;
  }
  // template post from a game event
  function event(tag, vars) {
    const list = T[tag];
    if (!list) return null;
    const [aVi, aEn] = area();
    const tpl = list[rnd(list.length)];
    const v = Object.assign({ area: aVi }, vars), ve = Object.assign({ area: aEn }, vars);
    return add(fill(tpl[0], v), fill(tpl[1], ve), tag, null, 20 + rnd(200));
  }

  // ---- public API (guarded; safe to call from any addon at any time) ----
  const feed = {
    post(textVi, textEn, tag) {
      try {
        if (textVi == null || (typeof textVi !== 'string' && typeof textVi !== 'number')) return null;
        const vi = String(textVi).replace(/\s+/g, ' ').trim().slice(0, 220);
        if (!vi) return null;
        const en = textEn == null ? '' : String(textEn).replace(/\s+/g, ' ').trim().slice(0, 220);
        const tg = (typeof tag === 'string' ? tag.toLowerCase().replace(/[^a-z0-9_-]/g, '') : '').slice(0, 20) || 'misc';
        lastExternal = Date.now();
        return add(vi, en, tg);
      } catch (e) { console.warn('[feed] post failed', e); return null; }
    },
    postForce(vi, en, tag) {
      // GOPY E (#58): same guards as post() but bypasses story-quiet and the
      // tag/global gaps — for consequences the player must see (arrest).
      try {
        if (vi == null || (typeof vi !== 'string' && typeof vi !== 'number')) return null;
        const v = String(vi).replace(/\s+/g, ' ').trim().slice(0, 220);
        if (!v) return null;
        const e = en == null ? '' : String(en).replace(/\s+/g, ' ').trim().slice(0, 220);
        const tg = (typeof tag === 'string' ? tag.toLowerCase().replace(/[^a-z0-9_-]/g, '') : '').slice(0, 20) || 'misc';
        lastExternal = Date.now();
        return add(v, e, tg, null, null, true);
      } catch (e2) { console.warn('[feed] postForce failed', e2); return null; }
    },
    get posts() { return posts; },
    get unread() { return unread; },
    get version() { return version; },
    likes(p) {   // likes keep trickling in for ~10 minutes after posting
      const age = Math.max(0, (Date.now() - p.at) / 1000);
      return p.likes0 + Math.floor(p.rate * Math.pow(Math.min(age, 600), 0.8)) + (p.liked ? 1 : 0);
    },
    like(id) {
      const p = posts.find((x) => x.id === id);
      if (!p) return false;
      p.liked = !p.liked; version++; saveDue = true;
      return p.liked;
    },
    comment(id, text) {   // the player's own comment; a resident answers a little later
      const p = posts.find((x) => x.id === id);
      const t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, 140);
      if (!p || !t) return false;
      const put = (u, c) => { p.cm = (p.cm || []).concat([{ u, c }]).slice(-12); p.cmt = (p.cmt | 0) + 1; version++; saveDue = true; };
      put('Bạn', t);
      setTimeout(() => { if (posts.includes(p)) put(USERS[rnd(USERS.length)][0], REPLIES[rnd(REPLIES.length)]); }, 2500 + rnd(3500));
      return true;
    },
    markRead() { if (unread) { unread = 0; saveDue = true; } },
    onPost(cb) { if (typeof cb === 'function') listeners.push(cb); },
  };
  if (!ctx.feed) ctx.feed = feed;

  // ---- event detectors (read-only on public ctx state) ----
  let init = false, prevStars = 0, maxStars = 0, prevBusted = 0, prevPhase = 'idle', prevDone = 0;
  let prevMoney = 0, prevRain = false, prevNight = false, peak = 0, peakT = 0, saveT = 0, camCd = 0;
  let prevV = 0, crashCd = 0;   // LOI #57: crash detector (m/s, cooldown s)
  // feature addons that post their own (better) version of an event: skip ours
  const hasAddon = (id) => (ctx.addons || []).some((a) => a && a.id === id);
  const doneCount = () => {
    const m = ctx.missions; if (!m || !m.doneIds) return 0;
    const d = typeof m.doneIds === 'function' ? m.doneIds() : m.doneIds;
    return d && d.length ? d.length : 0;
  };
  function update(h) {
    if (!gs.started) return;
    const p = ctx.player && ctx.player.state;
    if (!p) return;
    const pol = ctx.police, race = ctx.race, W = ctx.weather;
    const stars = pol ? pol.stars || 0 : 0, busted = pol ? pol.bustedCount || 0 : 0;
    const phase = race && race.state ? race.state.phase : 'idle';
    const done = doneCount(), money = p.money || 0;
    const rain = !!(W && W.isRaining && W.isRaining()), night = ctx.night > 0.55;
    if (!init) {
      init = true; prevStars = stars; prevBusted = busted; prevPhase = phase; prevDone = done;
      prevMoney = money; prevRain = rain; prevNight = night;
      if (!posts.length) event('welcome', {});
      return;
    }
    let ev = false;
    // speed camera: post the peak once the rider eases off a new record (>= 60 km/h)
    camCd -= h;
    const kmh = !p.onFoot && p.vehicle ? Math.abs(p.vehicle.state.speed || 0) * 3.6 : 0;
    // tông xe (LOI #57 / GOPY D): losing ≥7 m/s in ONE frame is far beyond
    // braking (~10 m/s² ⇒ ≤0.2 m/s per frame) — that is a crash. h ≥ 0.5
    // skips stalled frames (tab refocus) that would look like a fake crash.
    crashCd -= h;
    const vs = !p.onFoot && p.vehicle ? Math.abs(p.vehicle.state.speed || 0) : 0;
    if (crashCd <= 0 && h < 0.5 && prevV > 7 && prevV - vs >= 7) {
      crashCd = 25;
      ev = event('crash', {}) != null || ev;
    }
    prevV = vs;
    if (kmh >= 60 && kmh > record + 5 && kmh < 400) { if (kmh > peak) { peak = kmh; peakT = 0; } }
    if (peak > 0 && hasAddon('collect')) peak = 0;         // real speed cameras post instead
    if (peak > 0) {
      peakT += h;
      if ((kmh < peak * 0.8 || peakT > 2.5) && camCd <= 0) {
        record = peak; camCd = 20; saveDue = true;
        ev = event('speedcam', { kmh: Math.round(peak) }) != null || ev;
        peak = 0;
      } else if (camCd > 0 && kmh < peak * 0.8) peak = 0;
    }
    // police
    // GOPY E (#58): the generic "busted" template is retired — doBust posts
    // the detailed line itself (fine + violations) via GH.feed.postForce.
    if (busted > prevBusted) { maxStars = 0; }
    else if (stars >= 2 && prevStars < 2) ev = event('chase', { stars }) != null || ev;
    else if (stars === 0 && prevStars > 0 && maxStars >= 1) {
      if (!hasAddon('wanted')) ev = event('escape', {}) != null || ev;   // wanted.js posts its own getaway
      maxStars = 0;
    }
    if (stars > maxStars) maxStars = stars;
    // race finished
    if (phase === 'done' && prevPhase !== 'done') {
      const pos = race.state.pos || 0;
      ev = (pos === 1 ? event('racewin', {}) : event('racelose', { pos: pos || '?' })) != null || ev;
    }
    if (done > prevDone) ev = event('mission', { n: done }) != null || ev;
    // big money moves (skipped when an event above already explains the money)
    const dm = money - prevMoney;
    if (Date.now() - lastExternal < 1500) ev = true;        // an addon just posted about this money move
    if (!ev && dm >= 150000) event('rich', { money: fmtVND(dm) });
    else if (!ev && dm <= -100000 && busted === prevBusted) event('spend', { money: fmtVND(-dm) });
    if (rain && !prevRain) event('rain', {});
    if (night && !prevNight) event('night', {});
    prevStars = stars; prevBusted = busted; prevPhase = phase; prevDone = done;
    prevMoney = money; prevRain = rain; prevNight = night;
    saveT += h;
    if (saveT > 5) { saveT = 0; if (saveDue) save(); }
  }

  return {
    id: 'feed',
    feed,
    update,
    debug() { return { n: posts.length, unread, record, version, tags: posts.slice(0, 8).map((p) => p.tag), apiOwned: ctx.feed === feed }; },
    save,
  };
}

// wanted.js — smarter wanted level on top of core/34_police.js.
// 1. Witnesses: a crime only raises heat when someone sees it — a police
//    chaser with line of sight (≤ 110 m, buildings block it) or a pedestrian
//    within 25 m with line of sight. Implemented by wrapping police.update
//    (speeding / red lights / rams are detected inside it) and
//    police.addHeat (crashes, run-overs, assault): an unwitnessed rise is
//    rolled back.
// 2. Search: once every chaser has lost sight of the player for 3 s the
//    police switch to searching a circle around the last known position
//    (shown on the minimap when the HUD supports map layers; HUD stars
//    blink). Chasers hunt random points in that circle via police.searchAt.
//    While unseen, heat decays — faster hidden in the narrow Old Quarter
//    alleys or outside the circle, and a vehicle swap nobody saw drops it
//    sharply. Being spotted again resumes the chase. Bust/escape logic of the
//    core module is unchanged.
// 3. Description: police remember the vehicle type + colour of the last
//    sighting; in a different ride (or on foot) their sight range drops to
//    40%. Other addons can add sighting sources via api.sightHooks.
import { KIT } from '../core/00_const.js';

const SEE_POLICE = 110;      // m, chaser sight range
const SEE_PED = 25;          // m, pedestrian witness range
const LOSE_SIGHT = 3;        // s unseen before the search starts
const DECAY = 0.05;          // heat/s while searched for, out of sight
const OQ = { x0: 320, x1: 878, z0: -618, z1: -60 };   // Old Quarter block field

export function create(ctx) {
  const police = ctx.police, player = ctx.player, city = ctx.city;
  if (!police || !player || !city) return null;
  const ps = player.state;
  // item 14 (2026-12-22): chase status lines are police-radio chatter — corner
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col, { corner: true }); };
  // Phây social feed (radio-phone addon): optional, guarded
  function feedPost(lines, vars, tag) {
    if (!(ctx.feed && ctx.feed.post)) return;
    const l = lines[Math.floor(Math.random() * lines.length)];
    const f = (s) => s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    ctx.feed.post(f(l[0]), f(l[1]), tag);
  }
  const FEED_ESCAPE = [
    ['Cảnh sát lùng sục cả khu mà không tìm ra. Thanh niên này chắc học ninja ở Nhật về 🥷', 'Police searched the whole block and found nothing. This guy must have trained as a ninja 🥷'],
    ['Vừa thấy xe cảnh sát quay về tay trắng. Ai đó đang trốn trong ngõ nhỏ phố cổ cười thầm 🤫', 'Police cars just went back empty-handed. Someone hiding in an Old Quarter alley is quietly laughing 🤫'],
    ['Thoát truy nã thành công! Đề nghị đổi tên thành "Bóng Ma Hồ Gươm" 👻', 'Wanted level cleared! Suggest the nickname "Ghost of Hoan Kiem" 👻'],
  ];

  // ---------------- line of sight vs building colliders ----------------
  // 2D slab test of the segment against every AABB taller than eye level.
  function losClear(ax, az, bx, bz) {
    const col = city.colliders;
    if (!col || !col.query) return true;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    const half = Math.hypot(bx - ax, bz - az) / 2;
    const dx = bx - ax, dz = bz - az;
    const hits = col.query(mx, mz, half);
    for (let i = 0; i < hits.length; i++) {
      const b = hits[i];
      if (b.maxy < 1.6 || b.miny > 1.6) continue;        // low walls / bridge decks
      // ignore boxes containing either end (player/cop standing in a porch box)
      if (ax >= b.minx && ax <= b.maxx && az >= b.minz && az <= b.maxz) continue;
      if (bx >= b.minx && bx <= b.maxx && bz >= b.minz && bz <= b.maxz) continue;
      let t0 = 0, t1 = 1;
      if (Math.abs(dx) < 1e-9) { if (ax < b.minx || ax > b.maxx) continue; }
      else {
        let u = (b.minx - ax) / dx, w = (b.maxx - ax) / dx;
        if (u > w) { const k = u; u = w; w = k; }
        t0 = Math.max(t0, u); t1 = Math.min(t1, w);
        if (t0 > t1) continue;
      }
      if (Math.abs(dz) < 1e-9) { if (az < b.minz || az > b.maxz) continue; }
      else {
        let u = (b.minz - az) / dz, w = (b.maxz - az) / dz;
        if (u > w) { const k = u; u = w; w = k; }
        t0 = Math.max(t0, u); t1 = Math.min(t1, w);
        if (t0 > t1) continue;
      }
      return false;
    }
    return true;
  }

  // ---- suspect description: police remember the last vehicle (type + colour)
  // they saw. A different ride (or on foot) must come much closer to be
  // recognised: sight range drops to 40%.
  let desc = null;                       // { key, type, hex } of the last sighting
  function curDesc() {
    const v = ps.onFoot ? null : ps.vehicle;
    if (!v) return { key: 'foot', type: 'foot', hex: -1 };
    const g = v._g && v._g.look;         // garage respray (addons/garage.js)
    const hex = g && g.paint != null ? g.paint
      : (v.colorIdx !== undefined ? KIT.scooter[v.colorIdx % KIT.scooter.length] : -1);
    return { key: v.type + ':' + hex, type: v.type, hex };
  }
  const descMatches = () => !desc || desc.key === curDesc().key;
  // extra sighting sources (e.g. the pursuit helicopter): fn(x, z) -> bool
  const sightHooks = [];
  function policeSees(x, z) {
    const R = SEE_POLICE * (descMatches() ? 1 : 0.4);
    const ch = police._chasers || [];
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i];
      if (c.mode === 'out') continue;
      const dx = c.x - x, dz = c.z - z;
      if (dx * dx + dz * dz > R * R) continue;
      if (losClear(c.x, c.z, x, z)) return true;
    }
    for (let i = 0; i < sightHooks.length; i++) if (sightHooks[i](x, z)) return true;
    return false;
  }
  // pedestrians: traffic peds {x,z} + crowd walkers {cx,cz}; nearest few get a LOS check
  const near = [];
  function pedWitness(x, z) {
    near.length = 0;
    const R2 = SEE_PED * SEE_PED;
    const peds = ctx.traffic && ctx.traffic.peds;
    if (peds) for (let i = 0; i < peds.length && near.length < 6; i++) {
      const p = peds[i];
      if (p.down > 0) continue;
      const dx = p.x - x, dz = p.z - z;
      if (dx * dx + dz * dz < R2) near.push(p.x, p.z);
    }
    const ws = ctx.crowd && ctx.crowd.walkers;
    if (ws) for (let i = 0; i < ws.length && near.length < 12; i++) {
      const w = ws[i];
      if (w.cx === undefined || w.downT > 0) continue;
      const dx = w.cx - x, dz = w.cz - z;
      if (dx * dx + dz * dz < R2) near.push(w.cx, w.cz);
    }
    for (let i = 0; i < near.length; i += 2) if (losClear(near[i], near[i + 1], x, z)) return true;
    return false;
  }
  // witness result cached for 0.25 s (speeding raises heat every step)
  let wT = -1, wRes = false, wWho = '';
  function witnessed() {
    const t = ctx.state.t;
    if (t - wT < 0.25) return wRes;
    wT = t;
    if (api.forceWitness !== null) { wRes = !!api.forceWitness; wWho = 'forced'; return wRes; }
    if (policeSees(ps.x, ps.z)) { wRes = true; wWho = 'police'; }
    else if (pedWitness(ps.x, ps.z)) { wRes = true; wWho = 'ped'; }
    else { wRes = false; wWho = ''; }
    return wRes;
  }

  // ---------------- state ----------------
  let mode = 'none';           // none | chase | search
  let unseenT = 0, seenT = 0;
  let lastX = 0, lastZ = 0;    // last known position (centre of the search circle)
  let radius = 0, pickT = 0;
  let lastVeh = null, swapped = false;
  const target = { x: 0, z: 0 };
  let stats = { blocked: 0, passed: 0 };

  function report(x, z, why) {
    // a witness phones it in: police know where the player is right now
    lastX = x; lastZ = z;
    if (mode === 'search') { radius = Math.max(60, radius * 0.7); pickT = 0; }
  }
  let slow = 0;                          // s of hiding the stars take to go out after a 4-5 star chase
  function startSearch() {
    mode = 'search';
    radius = 55 + 25 * police.stars;
    pickT = 0;
    swapped = false;
    lastVeh = ps.onFoot ? null : ps.vehicle;
    searchT = 0;
    if (everSeen) toast('Cảnh sát mất dấu — đang lùng sục khu vực', 'Out of sight — police are searching the area', '#9ad0ff');
    else toast('Có người báo công an — họ đang đi tìm bạn', 'Someone called the police — they are looking for you', '#9ad0ff');
  }
  let escapes = 0, everSeen = false, searchT = 0;
  const MIN_SEARCH = 12;                 // s: nobody gives up after two seconds
  const ESC_GRACE = 15;                  // s after a clean escape: passive heat stays down
  let escapeT = -1e9;                    // missions that force speeding re-hunt instantly without it
  function endWanted(escaped) {
    slow = 0;
    everSeen = false;
    mode = 'none'; police.searchAt = null; unseenT = 0; radius = 0; desc = null;
    if (escaped) {
      escapes++;
      escapeT = ctx.state.t;
      toast('THOÁT TRUY NÃ', 'You lost the police', '#8f8'); feedPost(FEED_ESCAPE, {}, 'wanted');
    }
  }

  // ---------------- wrap heat sources ----------------
  const origUpdate = police.update;
  police.update = function (dt, c, playerState) {
    const before = police.heat;
    const r = origUpdate.call(this, dt, c, playerState);
    const after = police.heat;
    if (after > before + 1e-6) {
      // speeding and red lights count only when the police see them, not passers-by
      // grace window after a clean escape: passive heat (speeding, red lights)
      // must not restart the chase, else the player is re-hunted ~2 s after THOÁT TRUY NÃ
      const inGrace = ctx.state.t - escapeT < ESC_GRACE;
      if (!inGrace && witnessed() && wWho !== 'ped') { stats.passed++; report(ps.x, ps.z); }
      else {
        stats.blocked++;
        police.setHeat(before);
        ps.heat = police.heat;
      }
    }
    return r;
  };
  const origAdd = police.addHeat;
  // addHeat(n, { witnessed: true }) — the caller is itself the witness
  // (CSGT breath test, a shopkeeper reporting you), so the
  // line-of-sight check is skipped.
  police.addHeat = function (n, opts) {
    const seen = !!(opts && opts.witnessed);
    if (n > 0 && !seen && !witnessed()) { stats.blocked++; return; }
    if (n > 0) { stats.passed++; report(ps.x, ps.z); }
    return origAdd.call(this, n, opts);   // forward opts (LOI #48: ped flag)
  };

  function inAlley(x, z) {
    if (x < OQ.x0 || x > OQ.x1 || z < OQ.z0 || z > OQ.z1) return false;
    const R = city.roads;
    if (!R || !R.nearest) return true;
    const nr = R.nearest(x, z);
    if (!nr || !nr.edge) return true;
    if (nr.edge.kind === 'lane') return true;
    const a = R.nodes[nr.edge.a], b = R.nodes[nr.edge.b];
    const px = a.x + (b.x - a.x) * nr.t, pz = a.z + (b.z - a.z) * nr.t;
    return Math.hypot(px - x, pz - z) > (nr.edge.w || 4) / 2 + 3;   // off the street, between houses
  }

  let alleyT = 0, alleyRes = false;
  function update(h) {
    if (!ctx.state.started) return;
    const heat = police.heat;
    if (heat <= 0.001 || ps.dead) {
      if (mode !== 'none') {
        // VIEC lỗi 5: sao tắt vì NGUỘI DẦN phải đi qua đúng đường thoát của
        // wanted.js — endWanted(true) cho toast 'THOÁT TRUY NÃ' đúng MỘT lần.
        // 34_police.js:517 xoá đuổi trước khi tới đây nên trước nay im lặng.
        // Bị bắt / nộp phạt / chết / đang giữa nhiệm vụ truyện thì thôi, không toast.
        const nowMs = Date.now();
        const busted = !!(police.lastBust && nowMs - police.lastBust.at < 3000);
        const ticketed = !!(police.lastTicket && nowMs - police.lastTicket.at < 3000);
        let mission = false;
        try {
          const st = window.GH && window.GH.story;
          if (st) mission = typeof st.busy === 'function' ? !!st.busy() : !!st.isActive();
        } catch (e) { mission = false; }
        endWanted(!(!!ps.dead || busted || ticketed || mission));
      }
      return;
    }
    if (mode === 'none') {
      mode = 'chase'; unseenT = 0; lastX = ps.x; lastZ = ps.z;
      desc = curDesc();                    // the crime report describes the current ride
    }
    slow = Math.max(slow, police.tier >= 5 ? 60 : police.tier >= 4 ? 40 : 0);
    // sight check at 5 Hz
    seenT += h;
    if (seenT >= 0.2) {
      const dtc = seenT; seenT = 0;
      const seen = api.forceSeen !== null ? !!api.forceSeen : policeSees(ps.x, ps.z);
      if (seen) {
        everSeen = true;
        desc = curDesc();                  // police note what the suspect rides now
        if (mode === 'search') toast('Bị phát hiện!', 'Spotted — the chase is back on', '#ff5544');
        mode = 'chase'; unseenT = 0; lastX = ps.x; lastZ = ps.z;
        police.searchAt = null;
      } else {
        unseenT += dtc;
        if (mode === 'chase' && unseenT > LOSE_SIGHT) startSearch();
      }
    }
    if (mode !== 'search') return;
    searchT += h;

    // chasers sweep random points of the circle
    pickT -= h;
    if (pickT <= 0) {
      pickT = 5;
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * radius * 0.8;
      let tx = lastX + Math.cos(a) * d, tz = lastZ + Math.sin(a) * d;
      // code32 item 7: a hidden getaway must not be re-found by every sweep —
      // push sweep points off the player's current position (>=140 m away)
      const dpx = tx - ps.x, dpz = tz - ps.z, dpl = Math.hypot(dpx, dpz);
      const gap = slow ? 60 : 140;       // after a big chase the sweep comes much closer
      if (dpl < gap) { tx = ps.x + dpx / (dpl || 1) * gap; tz = ps.z + dpz / (dpl || 1) * gap; }
      target.x = tx; target.z = tz;
      police.searchAt = target;
    }
    radius = Math.min(220, radius + 1.2 * h);            // the net slowly widens

    // vehicle swapped (or bailed on foot) while nobody watched
    const veh = ps.onFoot ? null : ps.vehicle;
    if (veh !== lastVeh) {
      lastVeh = veh;
      if (!swapped && !witnessed()) {
        swapped = true;
        police.setHeat(Math.max(0, police.heat - 0.8));
        if (veh) toast('Đổi xe — cảnh sát mất dấu xe cũ', 'Switched rides unseen — police lose the description', '#9ad0ff');
        else toast('Bỏ xe đi bộ — cảnh sát mất dấu xe', 'Left the bike unseen — police lose the description', '#9ad0ff');
      }
    }

    alleyT -= h;
    if (alleyT <= 0) { alleyT = 0.5; alleyRes = inAlley(ps.x, ps.z); }
    const outside = Math.hypot(ps.x - lastX, ps.z - lastZ) > radius;
    // code32 LOI item 7: hidden AND far from every unit ⇒ the stars cool off
    // visibly faster (up to ×2.5 on top of alley/outside) — a long getaway
    // must actually work within a minute or two of clean driving.
    let dMin = 1e9;
    for (const c of police._chasers || []) {
      if (c.mode === 'out') continue;
      const d = Math.hypot(c.x - ps.x, c.z - ps.z);
      if (d < dMin) dMin = d;
    }
    const farK = dMin > 90 ? 1 + Math.min(1.5, (dMin - 90) / 110) : 1;
    let k = (alleyRes ? 3 : 1) * (outside ? 1.6 : 1) * farK;
    if (slow) k = Math.min(k, 2.5 / slow / DECAY);
    let nh = police.heat - DECAY * k * h;
    if (searchT < MIN_SEARCH) nh = Math.max(nh, 0.55);
    // below half a point the HUD shows 0 stars: the hunt ends with the last star
    if (nh <= 0.02 || (police.stars > 0 && nh < 0.5)) { police.setHeat(0); ps.heat = 0; endWanted(true); return; }
    police.setHeat(nh);
    ps.heat = nh;
  }

  // ---------------- HUD: blinking stars + search circle ----------------
  let starEl = null, blinkOn = false, fT = 0;
  function frame(dt) {
    fT += dt;
    if (fT < 0.15) return;
    fT = 0;
    if (!starEl) {
      starEl = document.getElementById('sh-heat');
      if (!starEl) return;
      const st = document.createElement('style');
      st.textContent = '#sh-heat.wa-search .sh-star.on{animation:wa-blink .7s steps(2,start) infinite}' +
        '@keyframes wa-blink{to{opacity:.25}}';
      document.head.appendChild(st);
    }
    const on = mode === 'search';
    if (on !== blinkOn) { blinkOn = on; starEl.classList.toggle('wa-search', on); }
  }
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M, S) => {
      if (mode !== 'search') return;
      const [x, y] = W2M(lastX, lastZ);
      const [x2] = W2M(lastX + radius, lastZ);
      const r = Math.abs(x2 - x);
      g.fillStyle = 'rgba(56,140,255,0.16)';
      g.strokeStyle = (Math.floor(ctx.state.t * 2) % 2) ? 'rgba(255,70,70,0.9)' : 'rgba(80,160,255,0.9)';
      g.lineWidth = 2 * (S / 360);
      g.setLineDash([6 * (S / 360), 4 * (S / 360)]);
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.setLineDash([]);
    });
  }

  const api = {
    id: 'wanted', update, frame,
    helpTitle: ['Truy nã', 'Wanted level'],
    help: [
      { key: '—', vi: 'Chỉ bị truy nã khi có người (cảnh sát, người đi đường) nhìn thấy', en: 'Heat only rises when police or pedestrians see the crime' },
      { key: '—', vi: 'Thoát khỏi tầm nhìn để cảnh sát chuyển sang lục soát vùng tròn trên bản đồ', en: 'Break line of sight and the police switch to searching a circle on the map' },
      { key: '—', vi: 'Trốn vào ngõ nhỏ phố cổ hoặc đổi xe khi không ai thấy để giảm truy nã nhanh', en: 'Hide in Old Quarter alleys or swap vehicles unseen to lose heat fast' },
    ],
    // test hooks: null = real checks, true/false = override
    forceWitness: null, forceSeen: null,
    get mode() { return mode; },
    get radius() { return radius; },
    get center() { return { x: lastX, z: lastZ }; },
    get stats() { return stats; },
    get lastWitness() { return wWho; },
    get escapes() { return escapes; },
    // suspect description (pursuit.js radio chatter / tests)
    get description() { return desc; },
    curDesc, descMatches, sightHooks,
    policeSees(x, z) { return policeSees(x === undefined ? ps.x : x, z === undefined ? ps.z : z); },
    witnessed() { wT = -1; return witnessed(); },
    losClear, inAlley,
  };
  return api;
}

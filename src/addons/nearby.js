import { vehiclesNear } from '../core/32_vehicles.js';
// nearby.js — manager tập trung "lại gần làm được gì" (VIEC code12).
// Mỗi tính năng đăng ký một spec {phím, vị trí, bán kính, chữ, việc}. Quét ~4.5
// lần/giây, chọn ĐÚNG MỘT thứ cho mỗi phím (gần nhất), hiện tối đa hai dòng
// gợi ý + một dòng chào của người bán (60s một chỗ, không lặp câu vừa nói).
// Bấm phím = làm đúng thứ đang hiện. Phím cũ (O, , . , Y, ;) của addon gốc vẫn
// chạy — addon đó tự nhận phím, nearby chỉ trả false khi không có ứng viên.
// Story (nhiệm vụ) luôn thắng: story active thì nearby nhả hết phím.
const SCAN_H = 0.22;            // ~4.5 Hz scan, not every frame
const BUSY = ['st-intro', 'st-card', 'st-dlg', 'st-prompt', 'st-cue',
  'mm-root', 'hp-ov', 'sh-bigmap', 'sh-bust', 'sh-shop', 'tp-tip'];
const GREET_S = 6, GREET_CD = 60;
const FIRST_STORE = 'hanoi36_nb_first';
const RIDE_SLOW = 5 / 3.6;      // m/s — hint "gần quanh" chỉ hiện khi gần dừng

// lời chào đúng từng câu trong VIEC (không sửa chữ)
const G = {
  food: { name: 'Cô bán hàng', lines: ['Ăn gì con? Nồi còn nóng đây!',
    'Ngồi xuống đã, đói thì chạy xe sao nổi.',
    'Mua đi cháu, bán nốt cô còn về đón con.'] },
  nails: { name: 'Anh vá xe', lines: ['Đinh à? Hôm nay đinh được mùa lắm.',
    'Để đấy anh vá, năm phút là xong.'] },
  fuel: { name: 'Nhân viên cây xăng', lines: ['Đầy bình hay đổ cho đủ về nhà?',
    'Tắt máy nhé, thuốc lá cũng tắt luôn.'] },
  garage: { name: 'Anh thợ độ xe', lines: ['Xe zin à? Vào đây một lúc là hàng xóm hết nhận ra.',
    'Độ gì cũng được, trừ độ tuổi.'] },
  trade: { name: 'Chị bán phố nghề', lines: ['Mua giúp chị mở hàng đi em!',
    'Bán lại hả? Để chị xem hàng đã.'] },
  dockSwan: { name: 'Chú giữ bến', lines: ['Đạp vịt không em? Vịt này không cắn.'] },
  dockEn: { name: 'Anh lái ca nô', lines: ['Ca nô thì bám cho chắc, mũ bay anh không đền.'] },
  metro: { name: 'Nhân viên ga', lines: ['Vé tám nghìn, không tắc đường, không đèn đỏ.'] },
  biahoi: { name: 'Chị chủ quán', lines: ['Ngồi đi, đứng thì uống sao được.',
    'Mấy cốc? Đừng nói một, không ai tin đâu.'] },
};

export function create(ctx) {
  const specs = [];   // {id,key,r,pos(),text(),act(),usable(),greet,ride}
  const greetState = {};   // specId -> {cd, line}
  let scanT = 0, clock = 0;
  let el = null, shown = '';
  let greetId = null, greetT = 0;
  let prevIds = new Set();
  const A = (id) => (ctx.addons || []).find((a) => a && a.id === id);
  const ps = () => ctx.player && ctx.player.state;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en || vi, col); };

  function pos() {
    const p = ps();
    if (!p) return null;
    if (!p.onFoot && p.vehicle) return { x: p.vehicle.state.x, z: p.vehicle.state.z };
    return { x: p.x, z: p.z };
  }
  function synth(id, code) {
    const a = A(id);
    if (!a || typeof a.key !== 'function') return false;
    return a.key({ code, repeat: false, target: null }) === true;
  }
  function nearest(list, r) {
    const p = pos();
    if (!p) return null;
    let best = null, bd = r * r;
    for (const it of list) {
      const d = (it.x - p.x) ** 2 + (it.z - p.z) ** 2;
      if (d <= bd) { bd = d; best = it; }
    }
    return best;
  }
  // same reach as the player's own mount check (30_player.js, 2.5 m)
  function bikeAtHand() {
    const p = ps();
    return !!(p && p.onFoot && vehiclesNear(p.x, p.z, 2.5).length);
  }
  const lifeDbg = () => { const l = A('life'); return l && l.debug; };
  const ridingBoat = () => { const b = A('boats'); return !!(b && b.riding); };

  // ---------------- registrations ----------------
  function regFood() {
    specs.push({
      id: 'food', key: 'KeyB', r: 6, greet: G.food,
      pos() {
        const d = lifeDbg();
        if (!d) return null;
        const p = pos(); if (!p) return null;
        let best = null, bd = 36;
        for (const pl of d.places) {
          const dd = (pl.x - p.x) ** 2 + (pl.z - p.z) ** 2;
          if (dd <= bd) { bd = dd; best = pl; }
        }
        return best ? { x: best.x, z: best.z, ref: best } : null;
      },
      text() {
        const p = pos(); if (!p) return null;
        let best = null, bd = 36;
        for (const pl of (lifeDbg() ? lifeDbg().places : [])) {
          const dd = (pl.x - p.x) ** 2 + (pl.z - p.z) ** 2;
          if (dd <= bd) { bd = dd; best = pl; }
        }
        if (!best) return null;
        if (best.open) return 'B: mua đồ ăn (' + best.vi + ')';
        const hs = (best.hours || []).map(([a, b]) => (a < 10 ? '0' : '') + (a % 24) + ':00–' + (b % 24) + ':00').join(', ');
        return best.vi + ': đóng cửa, mở ' + hs;
      },
      act() { return synth('life', 'KeyB'); },
    });
    specs.push({
      id: 'vendor', key: 'KeyB', r: 6, greet: G.food,
      pos() { const d = lifeDbg(); const v = d && d.vendorsNear(6); return v ? { x: v.x, z: v.z } : null; },
      text() { return lifeDbg() && lifeDbg().vendorsNear(6) ? 'B: mua đồ ăn vặt' : null; },
      act() { return synth('life', 'KeyB'); },
    });
  }
  function regFuel() {
    specs.push({
      id: 'fuel', key: 'KeyB', r: 12, greet: G.fuel,
      pos() {
        const f = A('fuel'); if (!f || !f.stations) return null;
        const p = pos(); if (!p) return null;
        let best = null, bd = 144;
        for (const s of f.stations) {
          const d = (s.x - p.x) ** 2 + (s.z - p.z) ** 2;
          if (d <= bd) { bd = d; best = s; }
        }
        return best;
      },
      text() {
        const f = A('fuel'), p = ps();
        if (!f || !p) return null;
        const v = !p.onFoot && p.vehicle ? p.vehicle : null;
        if (f.refuelling) return 'B: dừng đổ xăng';
        if (!v) return 'B: đổ xăng cho xe mình (đứng cạnh xe)';
        const tank = f.tankOf(v), cur = f.fuelOf(v);
        if (!tank) return null;
        if (cur >= tank - 0.02) return 'Bình đầy rồi';
        return 'B: đổ xăng (đầy bình khoảng ' + Math.round(tank * f.PRICE / 1000) + '.000₫)';
      },
      usable() {
        const p = ps(); if (!p) return false;
        if (!p.onFoot && p.vehicle) return Math.abs(p.vehicle.state.speed || 0) < 3;
        return true;
      },
      act() { const f = A('fuel'); return !!(f && f.tryRefuel && f.tryRefuel()); },
    });
  }
  function regGarage() {
    specs.push({
      id: 'garage', key: 'KeyB', r: 10, greet: G.garage,
      pos() { const g = A('garage'); return g && g.bay ? { x: g.bay.x, z: g.bay.z } : null; },
      // garage.key đòi phải có xe — đi bộ thì không hiện gợi ý (bấm B vô ích)
      text() { const g = A('garage'); const st = ps();
        return g && g.bay && st && st.vehicle ? 'B: vào tiệm độ xe (độ, sửa xe)' : null; },
      usable() { const g = A('garage'); return !(g && g.isOpen); },
      act() { return synth('garage', 'KeyB'); },
    });
  }
  function regTrade() {
    specs.push({
      id: 'trade', key: 'KeyB', r: 6.5, greet: G.trade,
      pos() {
        const t = A('trade'); if (!t || !t.shops) return null;
        const n = nearest(t.shops, 6.5);
        return n ? { x: n.px, z: n.pz, ref: n } : null;
      },
      text() {
        const t = A('trade'); if (!t) return null;
        const n = t.nearShop && t.nearShop();
        if (!n) return null;
        const s = t.shops.find((x) => x.id === n);
        return 'B: mua bán (' + (s ? s.vi : 'tiệm phố nghề') + ')';
      },
      usable() { const t = A('trade'); return !(t && t.isOpen); },
      act() { return synth('trade', 'KeyB'); },
    });
  }
  function regBiaHoi() {
    specs.push({
      id: 'biahoi', key: 'KeyB', r: 4.5, greet: G.biahoi,
      pos() { const b = ctx.biahoi; return b && b.stall ? { x: b.stall.x, z: b.stall.z } : null; },
      text() {
        const b = ctx.biahoi; if (!b || !b.stall) return null;
        return b.phase === 'sitting' ? 'B: đứng dậy, về nhà' : 'B: ngồi xuống quán bia hơi';
      },
      act() {
        const b = ctx.biahoi;
        return synth('biahoi', b && b.phase === 'sitting' ? 'Period' : 'Comma');
      },
    });
    specs.push({
      id: 'dzo', key: 'Space', r: 1e9, ride: true,
      pos() { const p = pos(); return p; },
      text() { const b = ctx.biahoi; return b && b.phase === 'sitting' ? 'SPACE: nhấn theo nhịp để dzô!' : null; },
      usable() { const p = ps(); const b = ctx.biahoi; return !!(b && b.phase === 'sitting' && p && p.onFoot); },
      act() { return synth('biahoi', 'Comma'); },
    });
    specs.push({
      id: 'lao', key: 'Space', r: 1e9, ride: true,
      pos() { return pos(); },
      text() { const t = ctx.thuoclao; return t && t.phase === 'rhythm' ? 'SPACE: rít theo nhịp!' : null; },
      usable() { const p = ps(); const t = ctx.thuoclao; return !!(t && t.phase === 'rhythm' && p && p.onFoot); },
      act() { return synth('thuoclao', 'KeyO'); },
    });
  }
  function regMetro() {
    specs.push({
      id: 'metro', key: 'KeyE', r: 40, greet: G.metro,
      pos() {
        const m = A('metro');
        if (!m || m.near < 0) return null;
        const st = m.stations[m.near];
        return st ? { x: st.ex, z: st.ez } : null;
      },
      text() {
        const m = A('metro');
        if (!m || m.near < 0) return null;
        const st = m.stations[m.near];
        return st ? 'E: lên tàu điện (Ga ' + st.vi + ' — vé 8.000₫)' : null;
      },
      usable() { const m = A('metro'); const p = ps(); return !!(m && p && p.onFoot && !m.ride); },
      act() { return synth('metro', 'KeyO'); },
    });
  }
  function regBoats() {
    const docks = () => { const b = A('boats'); return b && b.docks ? b.docks : []; };
    for (const kind of ['swan', 'canoe']) {
      specs.push({
        id: 'dock:' + kind, key: 'KeyE', r: 10,
        greet: kind === 'swan' ? G.dockSwan : G.dockEn,
        pos() {
          const d = docks().find((x) => x.kind === kind);
          return d ? { x: d.land.x, z: d.land.z } : null;
        },
        text() {
          const b = A('boats'); if (!b) return null;
          const K = b.KINDS[kind];
          return 'E: thuê ' + (kind === 'swan' ? 'thuyền vịt' : 'ca nô') + ' (' +
            Math.round(K.fee / 1000) + '.000₫)';
        },
        usable() { const p = ps(); return !!(p && p.onFoot && !ridingBoat()); },
        act() { const b = A('boats'); return !!(b && b.board(kind)); },
      });
    }
    // ride-control line (replaces the old #bt-hint) — shown while riding a boat
    specs.push({
      id: 'boat:ride', key: 'KeyE', r: 1e9, ride: true,
      pos() { return pos(); },
      text() {
        if (!ridingBoat()) return null;
        const b = A('boats');
        const kind = b ? b.riding : null;
        return kind === 'canoe'
          ? 'Ca nô — W/S tiến · lùi, A/D quay · E ở bến để trả (100.000₫)'
          : 'Thuyền vịt — W/S tiến · lùi, A/D quay · E ở bến để trả (20.000₫)';
      },
      usable() { return ridingBoat(); },
      act() { return false; },   // E đi qua input.enter như cũ (boats tự xử lý)
    });
  }
  function regLifeJob() {
    specs.push({
      id: 'banhmy', key: 'KeyQ', r: 8,
      pos() {
        const d = lifeDbg(); if (!d) return null;
        const pl = d.places.find((p) => p.job);
        return pl ? { x: pl.x, z: pl.z } : null;
      },
      text() {
        const d = lifeDbg(); if (!d) return null;
        const pl = d.places.find((p) => p.job);
        if (!pl) return null;
        const j = d.job;
        return 'Q: ' + (j && j.on ? 'nghỉ bán bánh mì' : 'bán bánh mì ở ' + pl.vi);
      },
      act() { return synth('life', 'KeyY'); },
    });
  }
  function regNails() {
    // nails.js registers its stalls after nearby boots — resolve lazily (3 stalls)
    for (let i = 0; i < 3; i++) {
      specs.push({
        id: 'nail:' + i, key: null, r: 4.5, greet: G.nails,
        pos() { const n = A('nails'); const l = n && n.stalls; return l && l[i] ? { x: l[i].x, z: l[i].z } : null; },
        text() { return null; },   // vá xe tự động khi dừng — chỉ chào
        act() { return false; },
      });
    }
  }

  // ---------------- candidate scan ----------------
  function candidates() {
    const p = pos();
    const out = { KeyB: [], KeyE: [], KeyQ: [], Space: [] };
    if (!p || !ctx.state.started || ctx.state.paused) return out;
    const st = ps();
    let fast = false;
    if (!st.onFoot && st.vehicle) fast = Math.abs(st.vehicle.state.speed || 0) >= RIDE_SLOW;
    for (const s of specs) {
      if (!s.key) {
        // greet-only spot (vá xe tự động khi dừng — không có phím): chào khi vào gần
        if (s.greet && (!s.usable || s.usable())) {
          const pt = s.pos && s.pos();
          if (pt && Math.hypot(pt.x - p.x, pt.z - p.z) <= s.r) out._greet = (out._greet || []).concat(s.id);
        }
        continue;
      }
      if (s.usable && !s.usable()) continue;
      if (fast && !s.ride) continue;   // riding fast: no nearby hints
      const pt = s.pos && s.pos();
      if (!pt) continue;
      const d = Math.hypot(pt.x - p.x, pt.z - p.z);
      if (d > s.r) continue;
      const txt = s.text && s.text();
      if (!txt) continue;
      out[s.key].push({ s, d, txt });
    }
    if (bikeAtHand()) out.KeyE.length = 0;   // the hint must not promise a train when E mounts the bike
    for (const k of ['KeyB', 'KeyE', 'KeyQ', 'Space']) {
      out[k].sort((a, b) => a.d - b.d);
      out[k] = out[k][0] || null;      // ONE thing per key
    }
    return out;
  }

  function busyUi() {
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) return true;
    if (ctx.mmenu && ctx.mmenu.isOpen) return true;
    for (const id of BUSY) {
      const n = document.getElementById(id);
      if (n && getComputedStyle(n).display !== 'none') return true;
    }
    return false;
  }

  function ensureEl() {
    if (el) return el;
    const st = document.createElement('style');
    st.textContent = '#nb-hint{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:24;display:none;pointer-events:none;' +
      'background:rgba(10,16,32,.88);border:1px solid rgba(255,213,74,.55);border-radius:10px;padding:8px 14px;' +
      'color:#fff4d0;font:600 14px system-ui;max-width:min(460px,92vw);text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.45)}' +
      '@media (max-width:1180px){#nb-hint{bottom:210px}}' +
      '@media (pointer:coarse){#nb-hint{bottom:330px}}';
    document.head.appendChild(st);
    el = document.createElement('div');
    el.id = 'nb-hint';
    (document.getElementById('ui') || document.body).appendChild(el);
    return el;
  }

  function render(lines) {
    const txt = lines.join('\n');
    if (txt === shown) return;
    shown = txt;
    const e = ensureEl();
    if (!lines.length) { e.style.display = 'none'; return; }
    e.textContent = '';
    for (const l of lines) {
      const d = document.createElement('div');
      d.textContent = l;
      e.appendChild(d);
    }
    e.style.display = 'block';
  }

  function update(h) {
    clock += h;
    if (greetT > 0) greetT -= h;
    scanT += h;
    if (scanT < SCAN_H) return;
    scanT = 0;
    let lines = [];
    const ok = ctx.state.started && !ctx.state.paused && !busyUi();
    if (ok) {
      const cands = candidates();
      // greeting: entering range of a greet spot (60s per spot, no repeat)
      const ids = new Set(cands._greet || []);
      for (const k in cands) if (k !== '_greet' && cands[k]) ids.add(cands[k].s.id);
      for (const id of ids) {
        if (prevIds.has(id)) continue;
        const s = specs.find((x) => x.id === id);
        if (!s || !s.greet) continue;
        const gs = greetState[id] || (greetState[id] = { cd: -999, line: -1 });
        if (clock < gs.cd) continue;
        let i = Math.floor(Math.random() * s.greet.lines.length);
        if (i === gs.line) i = (i + 1) % s.greet.lines.length;
        gs.line = i; gs.cd = clock + GREET_CD;
        greetId = id; greetT = GREET_S;
      }
      prevIds = ids;
      // riding fast: greeting stops too (no hints at all while riding fast)
      const st0 = ps();
      if (st0 && !st0.onFoot && st0.vehicle && Math.abs(st0.vehicle.state.speed || 0) >= RIDE_SLOW) greetT = 0;
      // walked out of range: greeting line stops right away (no 6 s tail)
      if (greetT > 0 && greetId) {
        const s = specs.find((x) => x.id === greetId);
        const gp = s && s.pos && s.pos(); const pp = pos();
        if (!s || !gp || !pp || Math.hypot(gp.x - pp.x, gp.z - pp.z) > s.r) greetT = 0;
      }
      if (greetT > 0 && greetId) {
        const s = specs.find((x) => x.id === greetId);
        const gs = s && greetState[greetId];
        if (s && gs) lines.push(s.greet.name + ': "' + s.greet.lines[gs.line] + '"');
      }
      // hint lines: max two — urgent rhythm first, then B, E, Q
      const order = ['Space', 'KeyB', 'KeyE', 'KeyQ'];
      for (const k of order) {
        if (lines.length >= 2) break;
        if (cands[k]) lines.push(cands[k].txt);
      }
    } else {
      prevIds = new Set();
    }
    render(lines);
  }

  function panelOpen() {
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) return true;
    if (ctx.mmenu && ctx.mmenu.isOpen) return true;
    return false;
  }

  function key(e) {
    if (!e || e.repeat) return false;
    if (!ctx.state || !ctx.state.started || ctx.state.paused) return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    const st = ps();
    if (!st || st.dead) return false;
    const story = ctx.story;
    // a running mission gets the key first (ice cream B, market E, choices);
    // what it does not use still buys petrol, food, a train ride...
    if (story && story.isActive && story.isActive()) {
      if (story.key && story.key(e) === true) return true;
      if (story.debug && story.debug.info().phase !== 'active') return false;
    }
    if (panelOpen()) return false;
    const m = A('metro');
    if (m && m.menuOpen) {
      // metro menu owns digits/Esc; E also closes it (same as O)
      if (e.code === 'KeyE') return synth('metro', 'KeyO');
      return false;
    }
    if (e.code === 'KeyE') {
      if (!st.onFoot && st.vehicle) return false;   // lên/xuống xe qua input.enter
      if (bikeAtHand()) return false;               // a bike within reach: E mounts it
      const c = candidates().KeyE;
      if (c && c.s.act && c.s.act()) return true;
      return false;
    }
    if (e.code === 'KeyB') {
      const c = candidates().KeyB;
      if (c && c.s.act && c.s.act()) return true;
      return false;   // không có gì: phím cũ (life/garage/trade) tự nhận
    }
    if (e.code === 'KeyQ') {
      if (story && story.nearGiver && story.nearGiver()) return false;   // nói chuyện nhiệm vụ thắng
      const c = candidates().KeyQ;
      if (c && c.s.act && c.s.act()) return true;
      return false;
    }
    if (e.code === 'Space') {
      const c = candidates().Space;
      if (c && c.s.act && c.s.act()) return true;
      return false;   // Space = phanh như cũ
    }
    return false;
  }

  // first-purchase tip: one short line per place type (VIEC mục 8)
  let firstSeen = null;
  try { firstSeen = JSON.parse(localStorage.getItem(FIRST_STORE) || '{}') || {}; } catch { firstSeen = {}; }
  function firstTip(kind) {
    if (firstSeen[kind]) return false;
    firstSeen[kind] = 1;
    try { localStorage.setItem(FIRST_STORE, JSON.stringify(firstSeen)); } catch { /* private */ }
    return true;
  }

  regFood(); regFuel(); regGarage(); regTrade(); regBiaHoi();
  regMetro(); regBoats(); regLifeJob(); regNails();

  const api = {
    id: 'nearby',
    key, update,
    register(s) { specs.push(s); return s.id; },
    firstTip,
    debug: {
      get hints() { return shown ? shown.split('\n') : []; },
      visible() { return !!el && el.style.display === 'block'; },
      specs() { return specs.map((s) => s.id); },
      reset() { for (const k in greetState) delete greetState[k]; prevIds = new Set(); greetT = 0; },
      why() {
        const p = ps();
        let fast = false;
        if (p && !p.onFoot && p.vehicle) fast = Math.abs(p.vehicle.state.speed || 0) >= RIDE_SLOW;
        const c = candidates();
        const busy = BUSY.filter((id) => { const n = document.getElementById(id); return n && getComputedStyle(n).display !== 'none'; });
        return {
          started: !!ctx.state.started, paused: !!ctx.state.paused, dead: !!(p && p.dead),
          fast, story: !!(ctx.story && ctx.story.isActive && ctx.story.isActive()),
          panel: panelOpen(), busy,
          cands: { B: c.KeyB && c.KeyB.txt, E: c.KeyE && c.KeyE.txt, Q: c.KeyQ && c.KeyQ.txt, SP: c.Space && c.Space.txt },
        };
      },
    },
  };
  ctx.nearby = api;
  return api;
}
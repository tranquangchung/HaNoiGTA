import { vehiclesNear } from '../core/32_vehicles.js';
// VIEC code72: shared guide colours + one-route/one-needle arbitration
import { GUIDE_COL, setGuide, clearGuide, isGuide } from './guide.js';
// nearby.js — manager tập trung "lại gần làm được gì" (VIEC code12).
// Mỗi tính năng đăng ký một spec {phím, vị trí, bán kính, chữ, việc}. Quét ~4.5
// lần/giây, chọn ĐÚNG MỘT thứ cho mỗi phím (gần nhất), hiện tối đa hai dòng
// gợi ý + một dòng chào của người bán (60s một chỗ, không lặp câu vừa nói).
// Bấm phím = làm đúng thứ đang hiện. Phím cũ (O, , . , Y, ;) của addon gốc vẫn
// chạy — addon đó tự nhận phím, nearby chỉ trả false khi không có ứng viên.
// VIEC code31 (phím B): MỌI dịch vụ đăng ký {vị trí, tầm, tên, làm gì, vì sao
// chưa làm được}; B ở bất cứ đâu cũng được trả lời — dịch vụ gần nhất trong tầm
// nhận phím (kể cả khi phải từ chối, nói đúng lý do), hai dịch vụ sát nhau thì
// hiện panel chọn 1/2, không có gì thì panel "Tìm chỗ gần nhất" (chọn xong vẽ
// đường trên bản đồ). Đang hội thoại/đua xe/bị rượt: chỉ một dòng nhắc, không
// panel nào che màn hình.
// Story (nhiệm vụ) luôn thắng: story active thì nearby nhả hết phím.
const SCAN_H = 0.22;            // ~4.5 Hz scan, not every frame
const BUSY = ['st-intro', 'st-card', 'st-dlg', 'st-prompt', 'st-cue',
  'mm-root', 'hp-ov', 'sh-bigmap', 'sh-bust', 'sh-shop', 'tp-tip'];
// VIEC code31: B while busy (dialog/panel/map/chase) — ONE reminder line, never a panel.
// st-cue and tp-tip stay OUT on purpose: mission cues and onboarding tips must not
// block B (keys_mission_test refuels mid-mission; borrow_fuel_test B's at a station
// while the tips overlay is up). Tips get dismissed by the B press itself, below.
const BUSY_B = ['st-intro', 'st-card', 'st-dlg', 'st-prompt',
  'mm-root', 'hp-ov', 'sh-shop', 'sh-bust', 'sh-bigmap'];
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
      why() { return 'Quán này chưa bán được gì — đứng đây thêm chút nhé.'; },
    });
    specs.push({
      id: 'vendor', key: 'KeyB', r: 6, greet: G.food,
      pos() { const d = lifeDbg(); const v = d && d.vendorsNear(6); return v ? { x: v.x, z: v.z } : null; },
      text() { return lifeDbg() && lifeDbg().vendorsNear(6) ? 'B: mua đồ ăn vặt' : null; },
      act() { return synth('life', 'KeyB'); },
      why() { return 'Chú hàng vặt này chưa bán được gì — để ý lần sau nhé.'; },
    });
  }
  // VIEC code51 #9: the hospital gate sells one thing — an IV drip that restores HP
  function regHospital() {
    specs.push({
      id: 'hosp', key: 'KeyB', r: 8, greet: G.food,
      pos() { const d = lifeDbg(); const h = d && d.hosp; return h ? { x: h.x, z: h.z } : null; },
      text() {
        const d = lifeDbg(), p = ps();
        if (!d || !d.hosp || !p) return null;
        if ((p.health || 0) >= 99.5) return 'Bệnh viện: bạn đang khoẻ, không cần khám';
        return 'B: Khám và truyền nước — 50.000₫';
      },
      act() { const d = lifeDbg(); return !!(d && d.hospService && d.hospService()); },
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
        return 'B: đổ xăng — ' + f.PRICE.toLocaleString('vi-VN') + '₫/L';
      },
      usable() {
        const p = ps(); if (!p) return false;
        if (!p.onFoot && p.vehicle) return Math.abs(p.vehicle.state.speed || 0) < 3;
        return true;
      },
      act() { const f = A('fuel'); return !!(f && f.tryRefuel && f.tryRefuel()); },
      // VIEC code31: B phải được lời đúng lý do khi chưa đổ được
      why() {
        const f = A('fuel'), p = ps();
        if (!p) return null;
        // hint reach is 12 m but the pump bay only 7.5 m (fuel.js BAY_R)
        const pp = pos();
        if (f && pp) {
          let dm = Infinity;
          for (const s of f.stations || []) dm = Math.min(dm, Math.hypot(s.x - pp.x, s.z - pp.z));
          if (dm > 7.5) return 'Lại sát trụ xăng hơn nữa — chưa với tới vòi.';
        }
        if (!p.onFoot && p.vehicle) {
          if (Math.abs(p.vehicle.state.speed || 0) >= 3) return 'Dừng hẳn xe đã rồi đổ xăng.';
          if (f && !f.tankOf(p.vehicle)) return 'Xe này không có bình xăng — đẩy bằng chân là được.';
          return null;   // bình đầy / hết tiền: fuel.js tự nói
        }
        // on foot only ownV within 6 m can be filled — a stranger bike cannot
        return 'Dắt xe tới đây mới đổ được, đổ vào túi quần à?';
      },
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
      why() {
        const st = ps();
        if (st && st.onFoot) return 'Kéo xe tới đây đã rồi vào độ — đi bộ thì ngồi chơi.';
        return 'Đỗ xe sát cửa tiệm đã rồi mới vào độ được.';
      },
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
      why() { return 'Tiệm này chưa buôn bán được gì — thử lần khác nhé.'; },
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
      why() {
        const st = ps();
        if (st && !st.onFoot) return 'Xuống xe đã, ngồi trên xe thì uống bia gì được.';
        return 'Chưa ngồi xuống quán được — thử lại lần nữa nhé.';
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
      id: 'metro', key: 'KeyE', r: 10, greet: G.metro,  // VIEC code140: board shows within 10 m (match metro.ENTRANCE_R)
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
        return st ? 'Mua vé 8.000₫, bấm E' : null;   // VIEC code130 wording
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
          ? 'Ca nô — ↑ ↓ tiến · lùi, ← → quay · E ở bến để trả (100.000₫)'
          : 'Thuyền vịt — ↑ ↓ tiến · lùi, ← → quay · E ở bến để trả (20.000₫)';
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
    // nails.js registers its stalls after nearby boots — resolve lazily (3 stalls).
    // VIEC code31: vá xe là một DỊCH VỤ đầy đủ — B nhận đúng lý do khi chưa vá được
    // (vá thật vẫn tự động khi dừng yên gần quán, nails.js repairStep).
    for (let i = 0; i < 3; i++) {
      specs.push({
        id: 'nail:' + i, key: 'KeyB', r: 4.5, greet: G.nails, greetAlways: true,
        // stalls chỉ có trên ctx.nails (cầu nối test), addon API có isFlat
        pos() { const b = ctx.nails; const l = b && b.stalls; return l && l[i] ? { x: l[i].x, z: l[i].z } : null; },
        text() { const n = A('nails'); return n && n.isFlat && n.isFlat() ? 'B: vá xe — 30.000₫ (dừng yên để anh vá)' : null; },
        usable() {
          const n = A('nails'), st = ps();
          return !!(n && n.isFlat && n.isFlat() && st && !st.onFoot && st.vehicle &&
            Math.abs(st.vehicle.state.speed || 0) < 1.2);
        },
        // repair runs automatically once stopped at the bench (nails.js repairStep, 3.5 m)
        act() { const n = A('nails'); return !!(n && n.isFlat && n.isFlat() && n.nearStall && n.nearStall(3.5)); },
        why() {
          const n = A('nails'), st = ps();
          if (n && n.isFlat && !n.isFlat()) return 'Lốp vẫn căng, vá cái gì?';
          if (n && n.nearStall && !n.nearStall(3.5)) return 'Lại sát bàn vá hơn nữa — anh với không tới.';
          if (st && st.onFoot) return 'Leo lên xe ngồi im đã — anh chỉ vá được lúc xe đứng yên.';
          return 'Dừng hẳn xe lại đã, anh chỉ vá lúc xe đứng yên.';
        },
      });
    }
  }
  function regInns() {
    // BUG_035001-8: B trước nhà nghỉ → gọi phone.sleep() thẳng. Mọi điều kiện
    // từ chối (trên xe, bị rượt, đang bận, xa giường, hết tiền) nằm trong sleep()
    // — nó tự toast lý do, nên act() trả false là xong, không cần why().
    // ctx.inns chỉ có sau khi life.js chạy — pos() giải quyết lười theo index.
    // BUG_050301: life_data.js INNS vẫn 4 chỗ (An Bình dựng lại + 3 nhà mới
    // Hồ Tây/Gia Lâm/Vĩnh Tuy); chạy tới 6 cho phép thêm sau này không phải
    // sửa vòng lặp, pos() trả null nếu chưa có.
    for (let i = 0; i < 6; i++) {
      specs.push({
        id: 'inn:' + i, key: 'KeyB', r: 8,
        pos() { const n = (ctx.inns || [])[i]; return n ? { x: n.x, z: n.z } : null; },
        text() {
          const st = ps();
          if (st && !st.onFoot && st.vehicle) return 'B: Xuống xe để vào nhà nghỉ';
          return 'B: Ngủ đến sáng — 20.000đ';
        },
        act() {
          const st = ps();
          if (st && !st.onFoot && st.vehicle) {
            toast('Xuống xe để vào nhà nghỉ đã!', 'Get off the vehicle to check in!', '#9ad0ff');
            return true;
          }
          const ph = A('phone');
          return !!(ph && ph.sleep && ph.sleep());
        },
      });
    }
    // BUG_050301 (owner 28/12): nhà Minh cũng là mục B — ngủ miễn phí ở nhà
    // mình. toạ độ lấy từ phone.minhHouse() (một công thức duy nhất), mọi điều
    // kiện từ chối vẫn nằm trong sleep().
    specs.push({
      id: 'inn:minh', key: 'KeyB', r: 8,
      pos() { const ph = A('phone'); return ph && ph.minhHouse ? ph.minhHouse() : null; },
      text() {
        const st = ps();
        if (st && !st.onFoot && st.vehicle) return 'B: Xuống xe để vào nhà';
        return 'B: Ngủ đến sáng';
      },
      act() {
        const st = ps();
        if (st && !st.onFoot && st.vehicle) {
          toast('Xuống xe để vào nhà đã!', 'Get off the vehicle to go inside!', '#9ad0ff');
          return true;
        }
        const ph = A('phone');
        return !!(ph && ph.sleep && ph.sleep());
      },
    });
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
      if (!s.key || s.greetAlways) {
        // greet spot (greet-only, or a service that also greets on approach):
        // chào khi vào gần, kể cả khi chưa dùng được
        if (s.greet && (!s.usable || s.usable() || s.greetAlways)) {
          const pt = s.pos && s.pos();
          if (pt && Math.hypot(pt.x - p.x, pt.z - p.z) <= s.r) out._greet = (out._greet || []).concat(s.id);
        }
      }
      if (!s.key) continue;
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

  // VIEC code31: MỌI dịch vụ trong tầm nhận phím — kể cả khi đang phải từ chối
  // (đầy bình, đang chạy, hết tiền...). Không lọc usable/text như candidates().
  function reachable(key) {
    const p = pos();
    const out = [];
    if (!p || !ctx.state.started || ctx.state.paused) return out;
    for (const s of specs) {
      if (!s.key || (key && s.key !== key)) continue;
      const pt = s.pos && s.pos();
      if (!pt) continue;
      const d = Math.hypot(pt.x - p.x, pt.z - p.z);
      if (d > s.r) continue;
      out.push({ s, d, pt });
    }
    out.sort((a, b) => a.d - b.d);
    return out;
  }

  // B bấm mà không dịch vụ nào trong tầm: nói tên loại dịch vụ đang CẦN và
  // chỗ gần nhất (VIEC code31 mục 3) — hết xăng → cây xăng, xẹp lốp → tiệm vá,
  // còn lại → tiệm buôn.
  function nearestNeed() {
    const p = pos(); if (!p) return;
    const st = ps(); if (!st) return;
    const v = !st.onFoot && st.vehicle ? st.vehicle : null;
    let kind = null, best = null, bd = Infinity;
    const f = A('fuel');
    if (f && v && f.tankOf(v) && f.fuelOf(v) < f.tankOf(v) * 0.25) {
      for (const s of f.stations || []) {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < bd) { bd = d; best = s; kind = { vi: 'cây xăng Petrolimex', en: 'nearest Petrolimex station' }; }
      }
    }
    if (!kind) {
      const n = A('nails');
      if (n && n.isFlat && n.isFlat()) {
        bd = Infinity;
        for (const s of n.stalls || []) {
          const d = Math.hypot(s.x - p.x, s.z - p.z);
          if (d < bd) { bd = d; best = s; kind = { vi: 'tiệm vá xe', en: 'nearest tyre patch shop' }; }
        }
      }
    }
    if (!kind && ctx.nearestShop) {
      const s = ctx.nearestShop();
      if (s) { bd = s.d; kind = { vi: 'tiệm buôn ' + s.vi, en: 'nearest trading shop ' + s.en }; }
    }
    if (!kind) { toast('Chỗ này chẳng có gì để bấm B cả.', 'Nothing to do here.', '#9ad0ff'); return; }
    const m = Math.round(bd);
    toast((m <= 25 ? 'Ngay đây rồi: ' : 'Gần nhất: ') + kind.vi + ', cách ' + m + ' m',
      (m <= 25 ? 'Right here: ' : 'Nearest: ') + kind.en + ', ' + m + ' m away', '#9ad0ff');
    return best;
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

  // ---------------- VIEC code31: B dispatch everywhere ----------------
  // (a) anywhere in reach B runs the service (or says the exact why-not);
  // (b) two services side by side -> tiny 1/2 chooser;
  // (c) nothing around -> "Tìm chỗ gần nhất" panel, choosing draws a route;
  // during dialog/race/chase: never cover the screen — ONE reminder line.
  const CAT_VI = { fuel: 'Đổ xăng', nails: 'Vá xe', 'nail:': 'Vá xe', food: 'Ăn uống',
    vendor: 'Ăn uống', garage: 'Độ xe', trade: 'Buôn bán', biahoi: 'Quán bia hơi', 'inn:': 'Nhà nghỉ' };
  function catOf(s) {
    if (CAT_VI[s.id]) return CAT_VI[s.id];
    if (s.id.indexOf('nail:') === 0) return CAT_VI['nail:'];
    if (s.id.indexOf('inn:') === 0) return CAT_VI['inn:'];
    return s.id;
  }
  // VIEC code74 #3: the chooser must NAME the place, not just the category —
  // "Ăn uống" next to "Buôn bán" 4 m apart is exactly the phở-bán-vàng trap.
  // Falls back to the service text name (code70 BUG_092805) when no pt ref.
  function nameOf(c) {
    const r = c.pt && c.pt.ref;
    let n = (r && r.vi) || (c.pt && c.pt.vi) || (c.s.greet && c.s.greet.name);
    if (!n) {
      // reachable() không kèm txt (khác candidates()) — phải tự gọi s.text()
      let t = c && c.txt ? String(c.txt) : '';
      if (!t && c && c.s && c.s.text) { try { t = String(c.s.text() || ''); } catch (e) { t = ''; } }
      t = t.replace(/^[A-Za-z]:\s*/, '');
      n = t || null;
    }
    return n || catOf(c && c.s ? c.s : { id: '?' });
  }
  function busyB() {
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) return true;
    if (ctx.mmenu && ctx.mmenu.isOpen) return true;
    for (const id of BUSY_B) {
      const n = document.getElementById(id);
      if (n && getComputedStyle(n).display !== 'none') return true;
    }
    const p = ps();
    if (p && (p.heat || 0) > 0) {
      // heat cao nhưng xe công an chưa đuổi tới gần: chưa "bị rượt" thật —
      // B vẫn phải chạy được việc của nó (vd. đổ xăng ngay sau khi mượn xe)
      const ch = ctx.police && ctx.police._chasers;
      for (const c of ch || []) {
        if (c.mode === 'out') continue;
        if (Math.hypot((c.x || 0) - (p.x || 0), (c.z || 0) - (p.z || 0)) < 35) return true;
      }
    }
    return false;
  }
  function remindB() {
    const reach = reachable('KeyB');
    if (reach.length) {
      const c = reach[0];
      toast('Đang bận — gần nhất có ' + catOf(c.s) + ', cách ' + Math.round(c.d) + ' m.',
        'Busy — nearest service: ' + catOf(c.s) + ', ' + Math.round(c.d) + ' m', '#9ad0ff');
    } else {
      toast('Đang bận — quanh đây chẳng có dịch vụ nào để bấm B.',
        'Busy — no service around here.', '#9ad0ff');
    }
  }
  function runCand(c) {
    const s = c.s;
    if ((!s.usable || s.usable()) && s.act && s.act()) return true;
    const w = s.why && s.why();
    if (w) toast(w, w, '#ff9d5c');
    return true;
  }

  // nearest place of a category, any distance (panel rows + routing)
  function nearestOf(cat) {
    const p = pos(); if (!p) return null;
    let best = null, bd = Infinity;
    const add = (x, z, label) => {
      if (x == null || z == null) return;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < bd) { bd = d; best = { x, z, d, label }; }
    };
    if (cat === 'fuel') { const f = A('fuel'); for (const s of (f && f.stations) || []) add(s.x, s.z, 'cây xăng Petrolimex'); }
    else if (cat === 'nails') { const n = A('nails'); for (const s of (n && n.stalls) || []) add(s.x, s.z, 'tiệm vá xe'); }
    else if (cat === 'food') {
      // code32 LOI: route only to eateries that are OPEN right now — a closed
      // buncha stall must never be the answer to the "Ăn uống" row.
      // VIEC code51 #2: while starving (fed<=20) also skip places the wallet
      // cannot pay for — the row must never lead to a "không đủ tiền" dead end.
      const d = lifeDbg();
      const p0 = ps();
      const money = p0 ? (p0.money || 0) : 1e12;
      const aff = !!(p0 && typeof p0.fed === 'number' && p0.fed <= 20);
      for (const pl of (d && d.places) || []) {
        if (pl.open === false) continue;
        if (aff && typeof pl.minCost === 'number' && pl.minCost > money) continue;
        add(pl.x, pl.z, pl.vi || 'quán ăn');
      }
      const v = d && d.vendorsNear ? d.vendorsNear(1e6) : null;
      if (v) {
        const sn = (d && d.snacks) || [];
        const minSnack = sn.length ? Math.min.apply(null, sn.map((s) => s.cost)) : 0;
        if (!aff || money >= minSnack) add(v.x, v.z, 'hàng ăn vặt');
      }
    } else if (cat === 'trade') {
      const t = A('trade');
      for (const s of (t && t.shops) || []) add(s.px, s.pz, s.vi || 'tiệm phố nghề');
    }
    return best;
  }
  // what the player likely needs right now (VIEC mục 3)
  function needCat() {
    const f = A('fuel'), st = ps();
    const v = st && !st.onFoot ? st.vehicle : null;
    if (f && v && f.tankOf && f.tankOf(v) && f.fuelOf(v) < f.tankOf(v) * 0.25) return 'fuel';
    const n = A('nails');
    if (n && n.isFlat && n.isFlat()) return 'nails';
    return 'trade';
  }

  // ---- chooser / "Tìm chỗ gần nhất" panel ----
  let pick = null, pickEl = null;
  const NEED_ROWS = [['fuel', 'Đổ xăng'], ['nails', 'Vá xe'], ['food', 'Ăn uống'], ['trade', 'Buôn bán']];
  function fmtM(d) { return d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'; }
  function openPick(mode, list) {
    closePick();
    const rows = mode === 'pick' ? list.map((c) => ({ vi: c.vi, nm: c.nm || null, d: c.d, c: c.c }))
      : NEED_ROWS.map(([cat, vi]) => {
        const dest = nearestOf(cat);
        return { vi, d: dest ? dest.d : null, dest, need: cat === needCat() };
      });
    // VIEC code51 #2: a starving player gets "Ăn uống" as the FIRST row
    if (mode === 'near') {
      const p1 = ps();
      if (p1 && typeof p1.fed === 'number' && p1.fed <= 20) {
        const i = rows.findIndex((r) => r.vi === 'Ăn uống');
        if (i > 0) rows.unshift(rows.splice(i, 1)[0]);
      }
    }
    if (mode === 'near' && !rows.some((r) => r.dest)) { nearestNeed(); return; }
    pick = { mode, rows };
    renderPick();
  }
  function ensurePick() {
    if (pickEl) return pickEl;
    const st = document.createElement('style');
    st.textContent = '#nb-pick{position:absolute;left:50%;bottom:64px;transform:translateX(-50%);z-index:25;display:none;' +
      'background:rgba(10,16,32,.93);border:1px solid rgba(120,220,255,.5);border-radius:10px;padding:8px 12px;' +
      'color:#eaf6ff;font:600 13px system-ui;min-width:240px;box-shadow:0 4px 18px rgba(0,0,0,.5)}' +
      '#nb-pick .ttl{color:#78dcff;margin-bottom:4px}' +
      '#nb-pick .row{cursor:pointer;padding:2px 6px;border-radius:6px;white-space:nowrap}' +
      '#nb-pick .row:hover{background:rgba(120,220,255,.15)}' +
      '#nb-pick .row.need{color:#ffd54a}' +
      '#nb-pick .hintx{color:#8fa3bf;font-weight:500;font-size:11px;margin-top:4px}' +
      '@media (max-width:1180px){#nb-pick{bottom:254px}}' +
      // VIEC code68: on short viewports the 254px lift put the panel over the
      // top hint banner; keep it low there (bottom HUD is side-anchored, clear).
      '@media (max-width:1180px) and (max-height:520px){#nb-pick{bottom:64px}}' +
      '@media (pointer:coarse){#nb-pick{bottom:374px}}';
    document.head.appendChild(st);
    pickEl = document.createElement('div');
    pickEl.id = 'nb-pick';
    (document.getElementById('ui') || document.body).appendChild(pickEl);
    return pickEl;
  }
  function renderPick() {
    if (!pick) return;
    const e = ensurePick();
    e.textContent = '';
    const t = document.createElement('div');
    t.className = 'ttl';
    t.textContent = pick.mode === 'pick' ? 'Hai chỗ sát nhau — chọn:' : 'Tìm chỗ gần nhất';
    e.appendChild(t);
    pick.rows.forEach((r, i) => {
      const d = document.createElement('div');
      d.className = 'row' + (r.need ? ' need' : '');
      // VIEC code74 #3: row = category + place NAME so two close shops are told apart
      d.textContent = (i + 1) + '. ' + r.vi + (r.nm ? ' — ' + r.nm : '') + ' — ' +
        (r.d == null ? '—' : fmtM(r.d)) + (r.need ? ' (đang cần)' : '');
      d.onclick = () => chooseRow(i);
      e.appendChild(d);
    });
    const h = document.createElement('div');
    h.className = 'hintx';
    h.textContent = 'phím 1–4 hoặc bấm chuột · B/Esc đóng';
    e.appendChild(h);
    e.style.display = 'block';
  }
  function closePick() {
    if (!pick) return;
    pick = null;
    if (pickEl) pickEl.style.display = 'none';
  }
  function chooseRow(i) {
    const p0 = pick;
    if (!p0 || !p0.rows[i]) { closePick(); return; }
    const r = p0.rows[i], mode = p0.mode;
    closePick();
    if (mode === 'pick') { runCand(r.c); return; }
    if (!r.dest) { toast('Chỗ này chẳng có ' + r.vi.toLowerCase() + ' nào.', 'Nothing like that around here.', '#9ad0ff'); return; }
    setRoute(r.dest);
  }

  // ---- route on the map: own Dijkstra over city.roads (story.js keeps its own) ----
  let route = null, rGraph = null;
  let routeAt = 0;   // VIEC code72: when the route was drawn — 60 s then it hands the needle back
  function roadGraph() {
    const R = ctx.city && ctx.city.roads;
    if (!R || !R.nodes || !R.edges) return null;
    if (rGraph && rGraph.R === R) return rGraph;
    const idx = new Map();
    const adj = R.nodes.map((n, i) => { idx.set(n, i); return []; });
    for (const e of R.edges) {
      if (e.kind === 'lane' || !adj[e.a] || !adj[e.b]) continue;
      adj[e.a].push(e.b); adj[e.b].push(e.a);
    }
    rGraph = { R, idx, adj };
    return rGraph;
  }
  function roadRouteTo(a, b) {
    const G = roadGraph();
    if (!G) return [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
    try {
      const nr = G.R.nearest(a.x, a.z), nt = G.R.nearest(b.x, b.z);
      const s = nr && G.idx.get(nr.node), t = nt && G.idx.get(nt.node);
      if (s == null || t == null || s === t) throw 0;
      const N = G.R.nodes.length;
      const dist = new Float64Array(N).fill(Infinity);
      const from = new Int32Array(N).fill(-1);
      const seen = new Uint8Array(N);
      const hd = [0], hi = [s];          // binary heap of [dist, node]
      dist[s] = 0;
      const sw = (i, j) => { const td = hd[i]; hd[i] = hd[j]; hd[j] = td; const ti = hi[i]; hi[i] = hi[j]; hi[j] = ti; };
      const push = (d, i) => { hd.push(d); hi.push(i); let c = hd.length - 1;
        while (c > 0) { const p = (c - 1) >> 1; if (hd[p] <= hd[c]) break; sw(p, c); c = p; } };
      const pop = () => { const d = hd[0], i = hi[0]; const ld = hd.pop(), li = hi.pop();
        if (hd.length) { hd[0] = ld; hi[0] = li; let p = 0;
          for (;;) { const l = 2 * p + 1, r = l + 1; let m = p;
            if (l < hd.length && hd[l] < hd[m]) m = l;
            if (r < hd.length && hd[r] < hd[m]) m = r;
            if (m === p) break; sw(m, p); p = m; } }
        return [d, i]; };
      while (hd.length) {
        const [d, u] = pop();
        if (seen[u]) continue;
        seen[u] = 1;
        if (u === t) break;
        const un = G.R.nodes[u];
        for (const v of G.adj[u]) {
          const vn = G.R.nodes[v];
          const nd = d + Math.hypot(un.x - vn.x, un.z - vn.z);
          if (nd < dist[v]) { dist[v] = nd; from[v] = u; push(nd, v); }
        }
      }
      if (!seen[t]) throw 0;
      const rev = [];
      for (let u = t; u >= 0; u = from[u]) { rev.push(u); if (u === s) break; }
      rev.reverse();
      const pts = [{ x: a.x, z: a.z }];
      for (const u of rev) pts.push({ x: G.R.nodes[u].x, z: G.R.nodes[u].z });
      pts.push({ x: b.x, z: b.z });
      return pts;
    } catch (err) { return [{ x: a.x, z: a.z }, { x: b.x, z: b.z }]; }
  }
  function setRoute(dest) {
    const p = pos(); if (!p) return;
    route = { x: dest.x, z: dest.z, label: dest.label, pts: roadRouteTo(p, dest) };
    // VIEC code72: the just-pressed "find nearest" claims the one route + needle
    // (above Grap) until arrival or 60 s — then it hands back.
    routeAt = performance.now();
    setGuide('near');
    toast('Vẽ đường tới ' + dest.label + ' — ' + fmtM(dest.d) + ' (bản đồ đang mở)',
      'Route drawn — ' + fmtM(dest.d) + ' away', GUIDE_COL.near.css);
    if (ctx.hud && ctx.hud.toggleBigMap) ctx.hud.toggleBigMap(true);
  }
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    ctx.hud.addMapLayer((g, W2M) => {
      if (!route) return;
      g.save();
      const pd = W2M(route.x, route.z);
      // VIEC code72: while another job wins, "find nearest" keeps only a faint dot
      if (!isGuide('near')) {
        g.globalAlpha = 0.4;
        g.fillStyle = GUIDE_COL.near.css;
        g.beginPath(); g.arc(pd[0], pd[1], 2.5, 0, Math.PI * 2); g.fill();
        g.restore();
        return;
      }
      g.setLineDash([7, 5]);
      g.strokeStyle = GUIDE_COL.near.css;
      g.lineWidth = 3;
      g.beginPath();
      const pts = route.pts || [];
      for (let i = 0; i < pts.length; i++) {
        const q = W2M(pts[i].x, pts[i].z);
        if (i === 0) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]);
      }
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = GUIDE_COL.near.css;
      g.beginPath(); g.arc(pd[0], pd[1], 5, 0, Math.PI * 2); g.fill();
      g.restore();
    });
  }

  function ensureEl() {
    if (el) return el;
    const st = document.createElement('style');
    st.textContent = '#nb-hint{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:24;display:none;pointer-events:none;' +
      'background:rgba(10,16,32,.88);border:1px solid rgba(255,213,74,.55);border-radius:10px;padding:8px 14px;' +
      'color:#fff4d0;font:600 14px system-ui;max-width:min(460px,92vw);text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.45)}' +
      '@media (max-width:1180px){#nb-hint{bottom:210px}}' +
      '@media (pointer:coarse){#nb-hint{bottom:330px}}' +
      // item 6 (2026-12-31): at 900x560 bottom:210 put the hint ON the mission
      // card. top:172 = the free band between toast stack (ends ~170) and the
      // mission card (starts ~208); clears radio/phone (left) and FM card (right).
      '@media (max-height:640px){#nb-hint{top:172px;bottom:auto;max-width:min(400px,52vw)}}' +
      // VIEC code130: the metro ticket board is a BIG sign
      '#nb-hint.mtbig{font-size:21px;padding:14px 28px;background:rgba(8,40,26,.92);border:2px solid #29d17f;letter-spacing:.3px}';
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
    // VIEC code130: enlarge the sign when the metro ticket board is showing
    e.classList.toggle('mtbig', lines.includes('Mua vé 8.000₫, bấm E'));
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
    // route ends when the player arrives; a busy screen closes the chooser panel
    if (route) {
      const pr = pos();
      // VIEC code72: expire after 60 s as well — "find nearest" only outranks Grap while fresh
      if (!pr || Math.hypot(pr.x - route.x, pr.z - route.z) < 15 || performance.now() - routeAt > 60000) {
        route = null;
        clearGuide('near');
      }
    }
    // VIEC code68: auto-close must use BUSY_B (not BUSY): mission cues and
    // onboarding tips must not yank an open panel away (same intent as code31).
    if (pick && busyB()) closePick();
    scanT += h;
    if (scanT < SCAN_H) return;
    scanT = 0;
    // VIEC code68: "Tìm chỗ gần nhất" froze the distances computed at open time,
    // so the panel kept showing stale metres while the player walked or rode.
    // Refresh on the scan tick; the panel stays truthful on foot AND on the bike.
    if (pick && pick.mode === 'near' && pick.rows.some((r) => r.dest)) openPick('near');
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
    // VIEC code31: tiệm buôn / tiệm độ tự vẽ panel riêng (không qua hud) —
    // đứng trước panel thì B phải để chính nó đóng, không được từ chối
    const t = A('trade'); if (t && t.isOpen) return true;
    const g = A('garage'); if (g && g.isOpen) return true;
    return false;
  }

  function key(e) {
    if (!e || e.repeat) return false;
    if (!ctx.state || !ctx.state.started || ctx.state.paused) return false;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return false;
    const st = ps();
    if (!st || st.dead) return false;
    // in the helicopter every street service is out of reach (B used to open the
    // shop under the aircraft at any height)
    if (!st.onFoot && st.vehicle && st.vehicle.type === 'heli') return false;
    const story = ctx.story;
    // a running mission gets the key first (ice cream B, market E, choices);
    // what it does not use still buys petrol, food, a train ride...
    if (story && story.isActive && story.isActive()) {
      if (story.key && story.key(e) === true) return true;
      if (story.debug && story.debug.info().phase !== 'active') {
        // code70: intro/thẻ chương từng nuốt B im lặng — nhắc một dòng (dùng
        // nguyên remindB, không thêm câu chữ mới) rồi vẫn trả false như cũ
        if (e.code === 'KeyB') remindB();
        return false;
      }
    }
    if (panelOpen()) return false;
    const m = A('metro');
    if (m && m.menuOpen) {
      // VIEC code130: metro menu owns ↑↓/Esc; E confirms the picked station
      if (e.code === 'KeyE') return synth('metro', 'KeyE');
      if (e.code === 'KeyB') return true;   // consume — no off-topic "Chưa tới tiệm"
      return false;
    }
    // chooser / nearest-place panel owns its digits first (B/Esc close it)
    if (pick) {
      if (e.code === 'Escape' || e.code === 'KeyB') { closePick(); return true; }
      const mm = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (mm) { chooseRow(+mm[1] - 1); return true; }
      closePick();   // phím khác: panel chỉ là tạm bợ — đóng, phím xuống xử tiếp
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
      // VIEC code31: dịch vụ GẦN NHẤT trong tầm nhận phím B — kể cả khi phải
      // từ chối (nói đúng lý do). Không còn đường rơi xuống "Chưa tới tiệm".
      // onboarding tip đang hiện: B chính là phím dismiss — tips.key() không
      // nuốt phím, chỉ hoàn thành hint; xong rồi thì dịch vụ cứ chạy bình thường
      const tp = A('tips'); if (tp && tp.key) tp.key(e);
      if (busyB()) { remindB(); return true; }   // dialog/race/chase: one line only
      // on a stool by the railway: B always means getting up
      if (ctx.phoTau && ctx.phoTau.phase === 'sitting') { ctx.phoTau.leave(); return true; }
      const reach = reachable('KeyB');
      if (reach.length) {
        // two DIFFERENT services standing side by side: tiny chooser, no guessing
        const byCat = [];
        for (const c of reach) {
          const cat = catOf(c.s);
          if (!byCat.some((x) => x.cat === cat)) byCat.push({ cat, c });
        }
        if (byCat.length > 1 &&
            Math.hypot(byCat[1].c.pt.x - byCat[0].c.pt.x, byCat[1].c.pt.z - byCat[0].c.pt.z) < 8) {
          // đang ngồi quán bia: B = đứng dậy luôn, không hỏi lại (ý định rõ)
          const sit = ctx.biahoi && ctx.biahoi.phase === 'sitting'
            ? byCat.find((x) => x.cat === CAT_VI.biahoi) : null;
          if (sit) return runCand(sit.c);
          // VIEC code74 #3: hai dịch vụ sát nhau -> B hỏi chọn THEO TÊN chỗ,
          // kể cả khi đứng sát cái gần nhất (trước đây B chạy luôn cái gần
          // nhất -> đứng trước quán phở cạnh tiệm vàng lại mở bảng vàng)
          openPick('pick', byCat.map((x) => ({ vi: x.cat, nm: nameOf(x.c), d: x.c.d, c: x.c })));
          return true;
        }
        return runCand(reach[0]);
      }
      openPick('near');
      return true;   // luôn có một câu trả lời — phím không rơi xuống đâu cả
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
  regMetro(); regBoats(); regLifeJob(); regNails(); regInns(); regHospital();

  const api = {
    id: 'nearby',
    key, update,
    register(s) { specs.push(s); return s.id; },
    firstTip,
    debug: {
      get hints() { return shown ? shown.split('\n') : []; },
      visible() { return !!el && el.style.display === 'block'; },
      specs() { return specs.map((s) => s.id); },
      // VIEC code31 test hooks: chooser/nearest panel + drawn route
      pick() { return pick ? { mode: pick.mode, rows: pick.rows.map((r) => ({ vi: r.vi, nm: r.nm || null, d: r.d, need: !!r.need })) } : null; },
      route() { return route ? { x: route.x, z: route.z, label: route.label, n: (route.pts || []).length } : null; },
      clearRoute() { route = null; clearGuide('near'); },
      // VIEC code72 test seam: draw a route like pressing "chỗ gần nhất"
      routeTo(x, z, label) { const p = pos(); if (!p) return false; setRoute({ x, z, label: label || 'đích', d: Math.hypot(p.x - x, p.z - z) }); return true; },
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
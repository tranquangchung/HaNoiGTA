// oto.js — VIEC code115: the VF electric-car rental flow.
//   line 2: rent at the two depots (150.000đ, same price as the phone ride) for
//           RENT_S of play. E only gets off: the car stays where it was left.
//           Hand it back at either depot; late = LATE_FEE a minute, LATE_MAX
//           times, then the shop takes it back. The clock rests during missions.
//   line 5: quiet electric hum on the master volume bus, car horn (KeyH while
//           driving a car), the old fuel gauge relabelled "PIN" and kept full
//           while the VF is rented (never dies mid-rental).
//   line 6: helmet hidden while driving a car; "Việc này cần xe máy" when the
//           Grap app is waiting in a car (gig itself is untouched — a car just
//           never gets an offer, exactly as before).
// Camera: KeyC already belongs to feedui.js (phone/Facebook) and runs before
// this addon, so per VIEC "nếu phím C đã dùng khi đi xe thì theo cách có sẵn"
// we keep the built-in chase cam + KeyV first-person (sees dash/steering wheel).
import { buildDepots } from './oto_dep.js';
import { vehiclesNear } from '../core/32_vehicles.js';

const FEE = 150000;
const RENT_S = 480, LATE_FEE = 50000, LATE_MAX = 3;
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + 'đ';

// One E press reaches BOTH key() and nearby.act(). Without a lock the second
// handler sees the just-rented car and returns it (or re-rents into "Chưa đủ
// tiền") — the exact bug VIEC reported. 500 ms covers one keydown+act pair.
let eLockT = -1e9;
const eLocked = () => (performance.now() - eLockT) < 500;
const eTake = () => { eLockT = performance.now(); };

export function create(ctx) {
  let depots = null;
  let fuelApi = null;
  let hum = null;              // { o1, o2, whine, filt, gain }
  let gaugeVF = false;         // did we relabel the fuel gauge to PIN?
  let gigT = 0, gigNoticed = false;
  let loan = null;             // { v, left, late, prev, warned, told }
  let chip = null;

  const ps = () => ctx.player && ctx.player.state;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const getFuel = () => {
    if (fuelApi === null) fuelApi = (ctx.addons || []).find((a) => a && a.id === 'fuel') || false;
    return fuelApi || null;
  };

  // ---- rent: money check first (say HOW MUCH is short), then attach ----
  function rent(d) {
    const p = ps();
    if (!p || p.dead || !p.onFoot || !d) return false;
    if (loan) {
      toast('Cháu đang thuê một xe rồi. Mang xe đó về đây trả đã.', 'You already have a rental. Bring that one back first.', '#ff9d5c');
      return true;
    }
    const money = p.money || 0;
    if (money < FEE) {
      toast('Chưa đủ tiền thuê ô tô điện VF — thiếu ' + fmtVND(FEE - money) +
            ' (giá thuê 150.000đ)',
            'Not enough for the VF rental — short by ' + fmtVND(FEE - money), '#ff9d5c');
      return true;
    }
    let v = null;
    for (let i = 0; i < 3; i++) {
      const s = d.slots[i];
      if (s && !s.state.occupied) { v = s; break; }
    }
    if (!v) for (let i = 0; i < 3; i++) if (!d.slots[i]) { v = d.takeCar(i); break; }
    if (!v) return false;
    p.money = money - FEE;
    v._vf = true;
    d.release(v);
    loan = { v, left: RENT_S, late: 0, prev: ctx.player.ownRide, warned: false, told: false };
    const f = getFuel();
    if (f && f.setFuel && f.tankOf) f.setFuel(v, f.tankOf(v));   // PIN đầy khi thuê
    ctx.player.attachVehicle(v);
    toast('Thuê ô tô điện VF — 150.000đ. PIN đầy, cháu lái vui vẻ!',
          'VF electric rented — 150,000đ. Fully charged!', '#8f8');
    toast('Thuê ' + RENT_S / 60 + ' phút. Trả ở điểm thuê VF; quá giờ mất ' + fmtVND(LATE_FEE) + ' mỗi phút.',
          RENT_S / 60 + ' minutes. Return it at a VF depot; late costs ' + fmtVND(LATE_FEE) + ' a minute.', '#ffd166');
    return true;
  }

  // the rented car stands at a depot, stopped, with the player in or beside it
  function canReturn() {
    const p = ps();
    if (!loan || !p || p.dead || !depots) return false;
    const vs = loan.v.state;
    if (Math.abs(vs.speed || 0) >= 2.5 || !depots.nearest(vs.x, vs.z, 14)) return false;
    return p.vehicle === loan.v || (p.onFoot && Math.hypot(p.x - vs.x, p.z - vs.z) < 14);
  }
  function endLoan() {
    const p = ps(), { v, prev } = loan;
    loan = null;
    if (p && p.vehicle === v) ctx.player.detachVehicle();
    v._vf = false;
    v.dispose();
    // the map points at the player's own bike again
    if (ctx.player.ownRide === v) ctx.player.ownRide = prev && prev.group && prev.group.parent ? prev : null;
  }
  function returnCar() {
    if (!canReturn()) return false;
    endLoan();
    toast('Còn nguyên bốn bánh. Cháu là khách quý đấy.',
          'All four wheels intact. You are a dear customer.', '#9f9');
    return true;
  }
  const inMission = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch (e) { return false; } };
  function tickLoan(h) {
    const p = ps(), v = loan.v;
    if (!v.group || !v.group.parent) { loan = null; return; }     // removed by someone else: no fine
    const riding = p.vehicle === v;
    const far = !riding && Math.hypot(p.x - v.state.x, p.z - v.state.z) > (v._far ? 38 : 35);
    if (far !== !!v._far) { v._far = far; if (v.setLod) v.setLod(far); }
    if (v.group.visible === false) v.group.visible = true;
    if (p.dead || inMission()) return;
    loan.left -= h;
    if (!riding && !loan.told) {
      loan.told = true;
      toast('Xe vẫn đỗ ở đây, bấm E để lên lại. Nhớ mang về điểm thuê VF để trả.', 'The car stays here, E to get back in. Return it at a VF depot.', '#ffd166');
    }
    if (!loan.warned && loan.left <= 120) {
      loan.warned = true;
      toast('Còn 2 phút phải trả ô tô. Bấm M tìm dấu VF.', '2 minutes left to return the car. Press M and look for VF.', '#ffb35c');
    }
    if (loan.late < LATE_MAX && loan.left <= -60 * loan.late) {
      loan.late++;
      const pay = Math.min(p.money || 0, LATE_FEE);
      p.money = (p.money || 0) - pay;
      toast('Quá giờ trả ô tô: mất ' + fmtVND(pay) + '.', 'Car is overdue: ' + fmtVND(pay) + ' charged.', '#ff5252');
    }
    if (loan.left <= -60 * LATE_MAX && (!riding || Math.abs(v.state.speed || 0) < 2.5)) {
      endLoan();
      toast('Quá giờ lâu quá, chủ xe tới lấy ô tô về rồi.', 'Far too late: the owner has taken the car back.', '#ff5252');
    }
  }
  function drawChip() {
    const show = !!loan && !inMission();
    if (!show) { if (chip && chip.style.display !== 'none') chip.style.display = 'none'; return; }
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'oto-chip';
      chip.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);padding:3px 10px;white-space:nowrap;' +
        'font:bold 14px/1.3 system-ui,sans-serif;background:rgba(10,10,12,.72);border:2px solid #18a999;border-radius:6px;color:#fff;' +
        'pointer-events:none;z-index:20;font-variant-numeric:tabular-nums';
      document.body.appendChild(chip);
    }
    if (chip.style.display !== 'block') chip.style.display = 'block';
    const en = ctx.hud && ctx.hud.lang === 'en', l = loan.left;
    const t = l > 0 ? (en ? 'Return car in ' : 'Trả ô tô: còn ') + mmss(l) : (en ? 'Car overdue ' : 'Quá giờ trả ô tô ') + mmss(-l);
    if (chip.textContent !== t) { chip.textContent = t; chip.style.borderColor = l > 120 ? '#18a999' : l > 0 ? '#ffb35c' : '#ff5252'; }
    const tb = document.getElementById('sh-toasts'), rl = document.getElementById('rl-chip');
    const top = (tb && tb.children.length ? 72 + tb.offsetHeight : 64) + (rl && rl.style.display === 'block' ? 34 : 0) + 'px';
    if (chip.style.top !== top) chip.style.top = top;
  }

  // ---- quiet electric hum (WebAudio, straight into the master bus) ----
  function ensureHum() {
    if (hum) return hum;
    try {
      const ac = ctx.audio && ctx.audio.context;
      const out = ctx.audio && ctx.audio.master;
      if (!ac || !out) return null;
      const o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = 160;
      const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = 640;
      const wg = ac.createGain(); wg.gain.value = 0.22;           // whine quieter
      const filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 800;
      const gain = ac.createGain(); gain.gain.value = 0;
      o1.connect(filt); o2.connect(wg); wg.connect(filt);
      filt.connect(gain); gain.connect(out);
      o1.start(); o2.start();
      hum = { o1, o2, wg, filt, gain };
    } catch (e) { hum = null; }
    return hum;
  }
  function setHum(on, sp01) {
    try {
      const ac = ctx.audio && ctx.audio.context;
      if (!ac) return;
      const t = ac.currentTime;
      if (!on) {
        if (hum) hum.gain.gain.setTargetAtTime(0, t, 0.15);
        return;
      }
      const h = ensureHum();
      if (!h) return;
      h.gain.gain.setTargetAtTime(0.045 + 0.09 * sp01, t, 0.12);
      h.o1.frequency.setTargetAtTime(140 + 110 * sp01, t, 0.15);
      h.o2.frequency.setTargetAtTime(560 + 480 * sp01, t, 0.15);
      h.filt.frequency.setTargetAtTime(650 + 850 * sp01, t, 0.2);
    } catch (e) { /* audio not ready — silent */ }
  }

  return {
    id: 'oto',
    get spots() { return depots ? depots.list.map((d) => ({ x: d.ix, z: d.iz })) : []; },   // bi_an points the player here
    key(e) {
      const st = ctx.state;
      if (!st || !st.started || st.paused || e.repeat) return false;
      const p = ps();
      if (!p || p.dead) return false;
      if (e.code === 'KeyE') {
        // second handler of the same press (nearby.act already acted): swallow
        // it so the core can't free-mount the demo car either
        if (eLocked()) return true;
        // the rented VF stands at a depot -> hand it back; anywhere else E just gets off or on
        if (canReturn()) { eTake(); return returnCar(); }
        if (loan && p.onFoot && Math.hypot(p.x - loan.v.state.x, p.z - loan.v.state.z) < 2.6) return false;
        // on foot next to a display car -> that IS the rental counter:
        // take the E press so the core can't free-mount the demo car
        if (p.onFoot && depots) {
          for (const v of vehiclesNear(p.x, p.z, 2.6)) {
            if (v._depot && !v.state.occupied) { eTake(); return rent(v._depot); }
          }
        }
        return false;
      }
      if (e.code === 'KeyH' && !p.onFoot && p.vehicle && p.vehicle.type === 'car') {
        // car horn — distinct from the two-tone motorbike honk
        const vs = p.vehicle.state;
        if (ctx.traffic && ctx.traffic.honkAt) ctx.traffic.honkAt(vs.x, vs.z, 14);
        if (ctx.crowd && ctx.crowd.honkAt) ctx.crowd.honkAt(vs.x, vs.z, 14);
        if (ctx.audio && ctx.audio.horn) ctx.audio.horn('car');
        return true;
      }
      return false;
    },

    start() {
      depots = buildDepots(ctx);
      // nearby.js hint + greet line (exact wording from VIEC line 2)
      if (ctx.nearby && ctx.nearby.register) {
        ctx.nearby.register({
          id: 'oto', key: 'KeyE', r: 9,
          greet: { name: 'Nhân viên cho thuê', lines: ['Xe điện, không tốn xăng. Tốn mỗi chỗ đỗ.'] },
          pos() {
            const p = ps();
            if (!p || !depots) return null;
            const x = (!p.onFoot && p.vehicle) ? p.vehicle.state.x : p.x;
            const z = (!p.onFoot && p.vehicle) ? p.vehicle.state.z : p.z;
            const d = depots.nearest(x, z, 12);
            return d ? { x: d.ix, z: d.iz } : null;
          },
          text() {
            const p = ps();
            if (!p) return null;
            if (loan) return canReturn() ? 'E: Trả xe ô tô điện VF' : 'Mang ô tô đang thuê về đây để trả';
            return 'E: Thuê ô tô điện VF, 150.000đ / ' + RENT_S / 60 + ' phút';
          },
          usable() {
            const p = ps();
            if (!p) return false;
            if (p.onFoot) return true;
            return !!(p.vehicle && p.vehicle._vf);      // driving it back to return
          },
          act() {
            const p = ps();
            if (!p || !depots || eLocked()) return false;
            if (canReturn()) { eTake(); return returnCar(); }
            const d = depots.nearest(p.x, p.z, 12);
            if (!d) return false;
            eTake();
            return rent(d);
          },
        });
      }
      // map marker — mapicons.js has no car kind and is not ours to edit, so
      // draw a custom teal badge in a hud map layer (VIEC line 2: "có dấu").
      if (ctx.hud && ctx.hud.addMapLayer) {
        ctx.hud.addMapLayer((g, W2M, S, big) => {
          if (!depots) return;
          const p = ps();
          let px = 0, pz = 0;
          if (p) {
            if (!p.onFoot && p.vehicle) { px = p.vehicle.state.x; pz = p.vehicle.state.z; }
            else { px = p.x; pz = p.z; }
          }
          for (const d of depots.list) {
            // minimap keeps only nearby spots (same spirit as code72's rule);
            // the big map always shows both depots
            if (!big && Math.hypot(px - d.x, pz - d.z) > 350) continue;
            const w = W2M(d.x, d.z);
            if (!w) continue;
            const r = (big ? 7 : 8) * (S / 360);
            g.fillStyle = '#18a999';
            g.beginPath(); g.arc(w[0], w[1], r, 0, Math.PI * 2); g.fill();
            g.strokeStyle = '#083f38'; g.lineWidth = Math.max(1, r * 0.18); g.stroke();
            g.fillStyle = '#ffffff';
            g.font = 'bold ' + Math.max(8, Math.round(r * 1.0)) + 'px sans-serif';
            g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText('VF', w[0], w[1] + r * 0.06);
            if (big && g.note) g.note(w[0], w[1] + r * 2.4, r, 'Thuê ô tô điện VF');
          }
        });
      }
    },

    update(h) {
      if (depots) depots.update(h, h);
      const st = ctx.state;
      if (loan && st && st.started && !st.paused && ps()) tickLoan(h);
    },

    frame(dt) {
      drawChip();
      const st = ctx.state;
      if (!st || !st.started || st.paused) { setHum(false, 0); return; }
      const p = ps();
      const v = p && !p.onFoot ? p.vehicle : null;
      const vfCar = !!(v && v._vf && v.type === 'car');
      // 1) electric hum — follows the shared volume (connected to master bus)
      setHum(vfCar, Math.min(1, Math.abs((v && v.state.speed) || 0) / 25));
      // 2) helmet: car roofs are low — hide it while driving ANY car
      if (v && v.type === 'car' && ctx.player && ctx.player.pchar && ctx.player.pchar.hat) {
        if (ctx.player.pchar.hat.visible) ctx.player.pchar.hat.visible = false;
      }
      // 3) PIN: keep the rented VF full (our frame runs AFTER fuel.js, so this
      //    wins over its consumption) and relabel the old gauge.
      const f = getFuel();
      if (f && f.setFuel && f.tankOf) {
        const gauge = document.getElementById('fu-gauge');
        const ic = gauge && gauge.querySelector('.ic');
        const txt = document.getElementById('fu-txt');
        if (vfCar) {
          f.setFuel(v, f.tankOf(v));
          if (ic && ic.textContent !== 'PIN') ic.textContent = 'PIN';
          if (txt && txt.textContent !== '100%') txt.textContent = '100%';
          gaugeVF = true;
        } else if (gaugeVF) {
          // hand the gauge back to fuel.js with the right labels
          if (ic) ic.textContent = 'N.LIỆU';
          if (txt && v && f.fuelOf) {
            const L = f.fuelOf(v) || 0;
            txt.textContent = L >= 10 ? Math.round(L) + 'L' : L.toFixed(1) + 'L';
          }
          gaugeVF = false;
        }
      }
      // 4) Grap waiting in a car never gets an offer (gig.js unchanged) —
      //    say so once, plainly, instead of silence.
      gigT -= dt;
      if (gigT <= 0) {
        gigT = 1;
        const gi = ctx.gig && ctx.gig.debug && ctx.gig.debug.info ? ctx.gig.debug.info() : null;
        const wantBike = !!(gi && gi.phase === 'idle' && gi.vw === 'car');
        const busy = (ctx.missions && ctx.missions.active) ||
                     (ctx.story && ctx.story.busy && ctx.story.busy()) ||
                     (ctx.police && (ctx.police.stars || 0) > 0);
        if (wantBike && !busy && !gigNoticed) {
          toast('Việc này cần xe máy', 'This job needs a motorbike', '#ffb35c');
          gigNoticed = true;
        }
        if (!wantBike) gigNoticed = false;
      }
    },

    // test hooks
    debug: {
      get fee() { return FEE; },
      get loan() { return loan; },
      endLoan() { if (loan) endLoan(); },
      get depots() { return depots ? depots.list.length : 0; },
      get spots() { return depots ? depots.list.map(d => ({ x: d.x | 0, z: d.z | 0, ix: d.ix | 0, iz: d.iz | 0, rx: +d.rx.toFixed(2), rz: +d.rz.toFixed(2) })) : []; },
      rentAt(i) { const d = depots && depots.list[i]; return d ? rent(d) : false; },
    },
  };
}
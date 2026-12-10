// duo.js — two playable protagonists, switched with C.
//   Minh: young food courier (the default look).
//   Lan:  street racer in a dark leather jacket and red helmet.
// Each keeps her/his own position, heading, health, wallet, police heat and
// vehicle (a bike left behind stays parked as a normal world vehicle and is
// re-mounted automatically when you switch back). Mission progress is shared.
// The switch is a short sky cinematic (rise, pan, drop, ~1.5 s); C skips it.
// Switching is blocked while a mission or a race is running.
//
// Saving: the ACTIVE wallet lives in player.state.money, which main.js and
// 40_missions.js persist in hanoi36_save. This addon stores the INACTIVE
// wallet (plus both positions/health) in hanoi36_duo, and rewrites
// hanoi36_save.money in the same moment it swaps wallets, so the two keys can
// never disagree about whose money is whose (no duplication, no loss).
import { KIT } from '../core/00_const.js';
import { getLib } from '../world/35_chars.js';

const SAVE_KEY = 'hanoi36_duo';
const MAIN_KEY = 'hanoi36_save';
const CINE = { rise: 0.45, pan: 0.55, drop: 0.5 };   // seconds (1.5 s total)
const CINE_H = 120;                                    // metres above ground

const CHARS = {
  minh: {
    name: 'Minh', vi: 'Minh — anh shipper', en: 'Minh — the courier',
    // same look 30_player.js spawns by default (Worker template)
    look: { tpl: 5, palette: { skin: KIT.skin, shirt: KIT.shirt[1], pants: KIT.denim, shoes: KIT.steelDark },
      hatColor: KIT.line },
  },
  lan: {
    name: 'Lan', vi: 'Lan — tay đua đường phố', en: 'Lan — the street racer',
    // women/Casual template; dark brown leather jacket, black jeans, red boots + helmet
    look: { tpl: 6, palette: { skin: 0xE8B07E, shirt: 0x2B1D16, pants: 0x1B1B22, shoes: 0x8E1B1B },
      hatColor: 0xC0392B },
  },
};
const OTHER = { minh: 'lan', lan: 'minh' };

function fmt(n) { return Math.round(n || 0).toLocaleString('en-US'); }
function ease(u) { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }

export function create(ctx) {
  const { THREE } = ctx;
  let active = 'minh';
  // per-character records; `vehicle` is a live runtime ref (not saved)
  const rec = {
    minh: { x: 0, z: 0, heading: 0, health: 100, money: 0, heat: 0, riding: false, vehicle: null },
    lan: { x: 0, z: 0, heading: 0, health: 100, money: 0, heat: 0, riding: false, vehicle: null },
  };
  const standIn = { minh: null, lan: null };      // idle body of the inactive character
  let cine = null;                                 // running switch cinematic
  let saveT = 0;
  const v3a = new THREE.Vector3(), v3b = new THREE.Vector3();

  const P = () => ctx.player;
  const ps = () => ctx.player.state;
  const toast = (vi, en, c) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, c); };
  const groundY = (x, z) => (ctx.city && typeof ctx.city.groundY === 'function') ? ctx.city.groundY(x, z) : 0;

  // ---- persistence ---------------------------------------------------------
  function snapshotActive() {
    const s = ps(), r = rec[active];
    r.x = s.x; r.z = s.z; r.heading = s.heading;
    r.health = s.health; r.money = s.money || 0;
    r.heat = ctx.police ? ctx.police.heat : (s.heat || 0);
    r.riding = !!s.vehicle; r.vehicle = s.vehicle || null;
  }
  function save() {
    if (!ctx.player) return;
    try {
      snapshotActive();
      const out = { v: 1, active, chars: {} };
      for (const k of ['minh', 'lan']) {
        const r = rec[k];
        out.chars[k] = { x: r.x, z: r.z, heading: r.heading, health: r.health, money: r.money,
          riding: r.riding, vType: r.vehicle ? r.vehicle.type : 'scooter' };
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify(out));
    } catch { /* private mode */ }
  }
  // keep main's save in step with the wallet that is now active
  function writeMainMoney(m) {
    try {
      let s = {};
      try { s = JSON.parse(localStorage.getItem(MAIN_KEY) || '{}') || {}; } catch { s = {}; }
      s.money = m;
      localStorage.setItem(MAIN_KEY, JSON.stringify(s));
    } catch { /* private mode */ }
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; }
  }

  // ---- inactive character body --------------------------------------------
  function showStandIn(k) {
    const lib = getLib();
    if (!lib || !ctx.scene) return;
    let c = standIn[k];
    if (!c) {
      const L = CHARS[k].look;
      c = lib.spawn(L.tpl, { pose: 'stand', palette: L.palette, hat: 'helmet', hatColor: L.hatColor });
      if (c.hat) c.hat.visible = false;
      c.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      standIn[k] = c;
    }
    const r = rec[k];
    c.group.position.set(r.x, groundY(r.x, r.z), r.z);
    c.group.rotation.y = r.heading;
    if (!c.group.parent) ctx.scene.add(c.group);
    c.group.visible = true;
  }
  function hideStandIn(k) {
    const c = standIn[k];
    if (c && c.group.parent) c.group.parent.remove(c.group);
  }
  function parkScooterNear(k) {
    // a parked bike for the inactive character (new game / after reload)
    const r = rec[k];
    if (!ctx.vehicleTypes) return;
    const h = r.heading;
    const vt = ctx.vehicleTypes[r.vType] ? r.vType : 'scooter';
    // right of the character, so the dismount spot (vehicle's left) is where she stands
    r.vehicle = ctx.vehicleTypes[vt]({ x: r.x + Math.cos(h) * 0.9, z: r.z - Math.sin(h) * 0.9, heading: h });
  }

  // ---- the switch ------------------------------------------------------------
  function blockedReason() {
    const s = ps();
    if (s.dead) return ['Không thể đổi nhân vật lúc này', 'Cannot switch right now'];
    if (ctx.missions && ctx.missions.active)
      return ['Đang làm nhiệm vụ — không thể đổi nhân vật', 'Mission in progress — cannot switch character'];
    if (ctx.race && ctx.race.state && ctx.race.state.phase && ctx.race.state.phase !== 'idle')
      return ['Đang đua — không thể đổi nhân vật', 'Race in progress — cannot switch character'];
    return null;
  }

  function switchTo(next, opts) {
    opts = opts || {};
    if (!ctx.player || next === active || !rec[next]) return false;
    const pl = P(), s = ps();
    const from = active;
    // 1. freeze the outgoing character where she/he is
    snapshotActive();
    const out = rec[from];
    const fromCam = ctx.camera.position.clone();
    if (s.vehicle) {
      pl.detachVehicle();                 // bike stays parked (unoccupied = not simulated)
      out.x = s.x; out.z = s.z; out.heading = s.heading;
    }
    showStandIn(from);
    // 2. bring in the other one
    const inn = rec[next];
    hideStandIn(next);
    pl.setLook(CHARS[next].look);
    pl.teleport(inn.x, inn.z, inn.heading);
    s.health = inn.health; s._prevHp = inn.health;
    s.money = inn.money;
    s.stamina = 100; s.staminaLock = false;
    s.combo = 0;
    if (ctx.police) { ctx.police.setHeat(inn.heat || 0); }
    s.heat = inn.heat || 0;
    const v = inn.vehicle;
    if (inn.riding && v && !v.state.occupied &&
        Math.hypot(v.state.x - inn.x, v.state.z - inn.z) < 5) {
      pl.attachVehicle(v);
    }
    active = next;
    // 3. persist both keys together (wallet swap is atomic for saves)
    writeMainMoney(s.money);
    save();
    toast(CHARS[next].vi + ' · Ví: ' + fmt(s.money) + '₫',
      CHARS[next].en + ' · Wallet: ' + fmt(s.money) + 'đ', '#ffd24a');
    // 4. cinematic (camera only; the sim keeps running)
    if (!opts.instant) {
      cine = { t: 0, p0: fromCam, a: { x: out.x, z: out.z } };
      ctx.freeCam = { p: [fromCam.x, fromCam.y, fromCam.z], l: [out.x, 1.4, out.z] };
    }
    return true;
  }

  function endCine() {
    cine = null;
    ctx.freeCam = null;
    if (ctx.player) ctx.player.camera.snap = true;
  }

  function cineFrame(dt) {
    if (!cine) return;
    if (!ctx.state.paused) cine.t += dt;
    const s = ps(), cam = ctx.player.camera;
    const T1 = CINE.rise, T2 = T1 + CINE.pan, T3 = T2 + CINE.drop;
    if (cine.t >= T3) { endCine(); return; }
    const a = cine.a, bx = s.x, bz = s.z;
    // follow pose behind the incoming character (same maths as the orbit cam)
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), d = cam.dist;
    const headY = s.y + (s.onFoot ? 1.45 : 1.02);
    const fx = bx - Math.sin(cam.yaw) * cp * d, fy = headY + sp * d, fz = bz - Math.cos(cam.yaw) * cp * d;
    const hiA = v3a.set(a.x, groundY(a.x, a.z) + CINE_H, a.z - 30);
    const hiB = v3b.set(bx, groundY(bx, bz) + CINE_H, bz - 30);
    let p, l;
    if (cine.t < T1) {
      const u = ease(cine.t / T1);
      p = [cine.p0.x + (hiA.x - cine.p0.x) * u, cine.p0.y + (hiA.y - cine.p0.y) * u, cine.p0.z + (hiA.z - cine.p0.z) * u];
      l = [a.x, 1.4, a.z];
    } else if (cine.t < T2) {
      const u = ease((cine.t - T1) / CINE.pan);
      p = [hiA.x + (hiB.x - hiA.x) * u, hiA.y + (hiB.y - hiA.y) * u, hiA.z + (hiB.z - hiA.z) * u];
      l = [a.x + (bx - a.x) * u, 1.4, a.z + (bz - a.z) * u];
    } else {
      const u = ease((cine.t - T2) / CINE.drop);
      p = [hiB.x + (fx - hiB.x) * u, hiB.y + (fy - hiB.y) * u, hiB.z + (fz - hiB.z) * u];
      l = [bx, 1.4 + (headY - 0.1 - 1.4) * u, bz];
    }
    ctx.freeCam = { p, l };
    // main already placed the camera from last frame's freeCam; apply now so
    // this frame renders the current pose
    ctx.camera.position.set(p[0], p[1], p[2]);
    ctx.camera.lookAt(l[0], l[1], l[2]);
  }

  // ---- hooks ---------------------------------------------------------------
  function overlayOpen() {
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) return true;
    if (ctx.mmenu && ctx.mmenu.isOpen) return true;
    const ae = document.activeElement;
    return !!(ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable));
  }

  const api = {
    id: 'duo',
    helpTitle: ['Hai nhân vật', 'Two protagonists'],
    help: [
      { key: 'C', vi: 'Đổi nhân vật Minh ⇄ Lan (bấm C lần nữa để bỏ qua cảnh chuyển)', en: 'Switch character Minh ⇄ Lan (press C again to skip the fly-over)' },
      { key: '—', vi: 'Không đổi được khi đang làm nhiệm vụ, đua xe hoặc bị gục', en: 'Switching is blocked during missions, races or while knocked down' },
    ],
    get active() { return active; },
    get cine() { return cine ? cine.t : -1; },
    rec, switchTo, save,
    key(e) {
      if (e.code !== 'KeyC') return false;
      if (!ctx.state.started || ctx.state.paused || overlayOpen() || !ctx.player) return false;
      if (e.repeat) return true;
      if (cine) { endCine(); return true; }            // C again = skip the cinematic
      const why = blockedReason();
      if (why) { if (!ps().dead) toast(why[0], why[1], '#ff9a3c'); return !ps().dead; }
      switchTo(OTHER[active]);
      return true;
    },
    start() {
      if (!ctx.player) return;
      const s = ps(), pl = P();
      const st = (ctx.city && ctx.city.pois && ctx.city.pois.start) || { x: s.x, z: s.z, heading: 0 };
      const sv = load();
      // defaults: Minh where main spawned him; Lan on the lake ring road
      const ring = ctx.missions && ctx.missions.ring;
      Object.assign(rec.minh, { x: s.x, z: s.z, heading: s.heading, health: s.health, money: s.money || 0 });
      Object.assign(rec.lan, ring ? { x: ring.x + 3, z: ring.z + ring.r, heading: Math.PI / 2 }
        : { x: st.x + 24, z: st.z, heading: st.heading || 0 });
      rec.lan.money = 0; rec.lan.health = 100;
      if (sv && sv.chars) {
        active = sv.active === 'lan' ? 'lan' : 'minh';
        for (const k of ['minh', 'lan']) {
          const c = sv.chars[k];
          if (!c) continue;
          const r = rec[k];
          if (Number.isFinite(c.x) && Number.isFinite(c.z)) { r.x = c.x; r.z = c.z; }
          if (Number.isFinite(c.heading)) r.heading = c.heading;
          r.health = Number.isFinite(c.health) && c.health > 0 ? Math.min(100, c.health) : 100;
          r.riding = !!c.riding; r.vType = c.vType || 'scooter';
          // active wallet comes from hanoi36_save (main), never from here
          r.money = k === active ? (s.money || 0) : Math.max(0, Math.round(c.money || 0));
        }
      }
      // active character: look, place (main attached a scooter at the start point)
      if (active !== 'minh') pl.setLook(CHARS[active].look);
      const ra = rec[active];
      if (sv && sv.chars) {
        pl.teleport(ra.x, ra.z, ra.heading);           // the attached bike moves along
        s.health = ra.health; s._prevHp = ra.health;
        if (!ra.riding && s.vehicle) pl.detachVehicle();
      }
      // inactive character: idle body + parked bike beside it
      const io = OTHER[active];
      if (!sv || rec[io].riding !== false || !sv.chars) { rec[io].riding = true; parkScooterNear(io); }
      showStandIn(io);
      save();
    },
    update(h) {
      for (const k of ['minh', 'lan']) { const c = standIn[k]; if (c && c.group.parent) c.update(h); }
      if (!ctx.state.started) return;
      saveT += h;
      if (saveT > 5) { saveT = 0; save(); }
    },
    frame(dt) { cineFrame(dt); },
  };
  window.addEventListener('visibilitychange', () => { if (ctx.state.started) save(); });
  window.addEventListener('beforeunload', () => { if (ctx.state.started) save(); });
  return api;
}

// 40_missions.js — 6 missions: start beacons, objectives, timers, rewards, save.
// createMissions(ctx) -> missions. ctx = {THREE, scene?, city, player, traffic, police?, hud, audio, night?}
// No top-level side effects; deterministic (seeded rng for spot picking).

import { KIT, LAYOUT, TUN, mulberry32, clamp } from './00_const.js';

const SAVE_KEY = 'hanoi36_save';
const START_R = 9;          // walk/drive into this radius to begin a mission
const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

export function createMissions(ctx) {
  const THREE = ctx.THREE || null;
  const city = ctx.city || {};
  const pois = city.pois || {};
  const rng = mulberry32(40401);

  // ---- fallbacks so missions work before/without the full city ----
  const lake = LAYOUT.lake;
  const tay = pois.tayLake || LAYOUT.tayLake;
  const oq = pois.oqCenter || { x: (LAYOUT.oq.x0 + LAYOUT.oq.x1) / 2, z: (LAYOUT.oq.z0 + LAYOUT.oq.z1) / 2 };
  const trainSt = pois.trainSt || LAYOUT.trainSt;
  const longBien = pois.longBien || LAYOUT.longBien;
  const baDinh = pois.baDinh || LAYOUT.baDinh;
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
  const taxiDest = { x: (longBien.x0 + longBien.x1) / 2, z: longBien.z + 26 };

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
      if (ctx.player && ctx.player.state) ctx.player.state.money = money;
    } catch (e) { /* private mode etc. */ }
    return { money, done: [...done] };
  }
  function save() {
    try {
      let prev = {};
      try { prev = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch (e) { /* ignore */ }
      if (ctx.player && ctx.player.state && typeof ctx.player.state.money === 'number') money = ctx.player.state.money;
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        money, done: [...done], lang: prev.lang || 'vi', muted: !!prev.muted,
      }));
    } catch (e) { /* ignore */ }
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

  // ---- mission catalogue ----
  const DEFS = {
    1: { vi: 'Giao bánh mì nóng hổi', en: 'Deliver hot banh mi orders', start: { x: oq.x, z: oq.z }, reward: 120000 },
    2: { vi: 'Đua xe hồ Tây', en: 'Scooter race around West Lake', start: { x: ring.x, z: ring.z + ring.r }, reward: 250000 },
    3: { vi: 'Taxi: khách du lịch', en: 'Taxi: tourist to Long Bien bridge', start: taxiPickup, reward: 200000 },
    4: { vi: 'Trốn công an 3 sao', en: 'Escape the 3-star police chase', start: { x: baDinh.x ?? -620, z: (baDinh.z ?? 120) + 40 }, reward: 300000 },
    5: { vi: 'Vượt phố tàu', en: 'Dash through Train Street', start: { x: trainSt.x, z: trainSt.z0 + 14 }, reward: 150000 },
    6: { vi: 'Sưu tầm 10 đèn lồng', en: 'Collect 10 night lanterns', start: { x: pois.turtle ? pois.turtle.x : -30, z: (pois.turtle ? pois.turtle.z : 150) + 34 }, reward: 250000 },
  };

  let active = null;      // {id, vi, en, reward, timer, timerMax, data}
  let t = 0;              // mission clock (s)
  const cbs = [];
  const startBeacons = {};  // id -> group
  let targetBeacons = [];   // groups for active mission targets
  let rivals = [];          // race AI meshes/states

  function placeBeacon(g, x, z) { if (g) { g.position.set(x, 0, z); if (!g.parent && beaconRoot) beaconRoot.add(g); } }
  function clearTargets() {
    for (const g of targetBeacons) { if (g.parent) g.parent.remove(g); }
    targetBeacons = [];
    rivals.forEach((r) => { if (r.mesh && r.mesh.parent) r.mesh.parent.remove(r.mesh); });
    rivals = [];
  }
  function addTarget(x, z, colorHex) {
    const g = makeBeacon(colorHex || KIT.uiGreen, 16);
    placeBeacon(g, x, z);
    if (g) targetBeacons.push(g);
    return g;
  }

  function buildStartBeacons() {
    if (!beaconRoot) return;
    for (const idStr of Object.keys(DEFS)) {
      const id = +idStr;
      if (done.has(id)) continue;
      const d = DEFS[id];
      const g = makeBeacon(KIT.uiGold, 26);
      placeBeacon(g, d.start.x, d.start.z);
      if (g) startBeacons[id] = g;
    }
  }

  // ---- rival scooters for the race (simple road-follow + rubber-band) ----
  function makeRival(colorHex, latOff) {
    if (!THREE || !THREE.Group) return { ang: 0, prog: 0, speed: 0, lat: latOff, mesh: null };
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
    if (ctx.scene || city.group) (ctx.scene || city.group).add(g);
    return { ang: 0, prog: 0, speed: 0, lat: latOff, mesh: g };
  }

  // ---- helpers ----
  const px = () => (ctx.player && ctx.player.state ? ctx.player.state.x : 0);
  const pz = () => (ctx.player && ctx.player.state ? ctx.player.state.z : 0);
  const pSpeed = () => (ctx.player && ctx.player.state ? Math.abs(ctx.player.state.speed) : 0);
  const dist = (x, z) => Math.hypot(px() - x, pz() - z);
  function toast(vi, en, color) { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, color); }
  function finish(win, rewardOverride) {
    if (!active) return;
    const a = active;
    const reward = win ? Math.max(0, Math.round((rewardOverride != null ? rewardOverride : a.reward) / 1000) * 1000) : 0;
    if (win) {
      money += reward;
      done.add(a.id);
      if (ctx.player && ctx.player.state) ctx.player.state.money = money;
      const sb = startBeacons[a.id];
      if (sb && sb.parent) sb.parent.remove(sb);
      delete startBeacons[a.id];
      save();
      toast(a.vi + ' — hoàn thành! +' + fmtVND(reward), a.en + ' — complete!', KIT.uiGreen);
      if (ctx.audio && ctx.audio.horn) ctx.audio.horn('scooter');
    } else {
      toast(a.vi + ' — thất bại. Thử lại!', a.en + ' — failed. Try again!', KIT.uiRed);
    }
    clearTargets();
    active = null;
    for (const cb of cbs) { try { cb({ id: a.id, win, reward, vi: a.vi, en: a.en }); } catch (e) { /* cb error */ } }
  }

  // ---- mission start ----
  function start(id) {
    id = +id;
    if (!DEFS[id] || done.has(id)) return false;
    clearTargets();
    const d = DEFS[id];
    active = { id, vi: d.vi, en: d.en, reward: d.reward, timer: 0, timerMax: 0, data: {} };
    const a = active;
    if (id === 1) {
      // pick 3 distinct market spots (seeded)
      const picks = [];
      let guard = 0;
      while (picks.length < 3 && guard++ < 60) {
        const s = marketSpots[Math.floor(rng() * marketSpots.length)];
        if (!picks.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 40)) picks.push({ x: s.x, z: s.z, got: false });
      }
      while (picks.length < 3) picks.push({ x: oq.x + picks.length * 50, z: oq.z, got: false });
      a.data = { spots: picks, delivered: 0, earned: 0 };
      a.timer = a.timerMax = 90;
      picks.forEach((s) => addTarget(s.x, s.z, KIT.uiGold));
    } else if (id === 2) {
      const lapLen = 2 * Math.PI * ring.r;
      a.data = { prog: 0, lastAng: null, offT: 0, wrongT: 0 };
      a.timer = a.timerMax = Math.max(90, Math.round(lapLen / 5) + 40);
      const cols = [0x2f6ea5, 0x3f9b57, 0xe0a52c];
      for (let i = 0; i < 3; i++) {
        const r = makeRival(cols[i], (i - 1) * 3.4);
        r.prog = -(4 + i * 5); // lined up just behind the start beacon
        r.base = (lapLen / (a.timerMax * 0.68)) * (0.95 + 0.05 * i);
        rivals.push(r);
      }
      addTarget(ring.x, ring.z + ring.r, KIT.uiGreen);
    } else if (id === 3) {
      a.data = { phase: 0, fear: 0, lastSpeed: 0 };
      a.timer = a.timerMax = 300;
      addTarget(taxiPickup.x, taxiPickup.z, KIT.uiGold);
    } else if (id === 4) {
      a.data = {};
      a.timer = a.timerMax = 60;
      if (ctx.player && ctx.player.state) ctx.player.state.heat = 3;
      if (ctx.police) {
        if (ctx.police.setHeat) ctx.police.setHeat(3);
        if (ctx.police.spawnChaser) {
          for (let i = 0; i < 3; i++) {
            const ang = rng() * Math.PI * 2;
            ctx.police.spawnChaser(px() + Math.cos(ang) * 60, pz() + Math.sin(ang) * 60);
          }
        }
      }
      toast('Công báo đã thấy bạn! Sống sót 60 giây.', 'Police spotted you! Survive 60 seconds.', KIT.uiRed);
    } else if (id === 5) {
      a.data = { goalZ: trainSt.z1 - 6, warnT: 0 };
      a.timer = a.timerMax = 45;
      addTarget(trainSt.x, a.data.goalZ, KIT.uiGreen);
    } else if (id === 6) {
      a.data = { got: lanternPts.map(() => false), count: 0 };
      lanternPts.forEach((L) => {
        const g = addTarget(L.x, L.z, KIT.lantern);
        if (g && g.userData) g.userData.lantern = true;
      });
    }
    toast(d.vi, d.en, KIT.uiGold);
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
    // night gating for lantern beacons (mission 6): only glow after dusk
    const nightK = (typeof ctx.night === 'number') ? ctx.night : 1;
    const lit = nightK > 0.45;
    for (const g of targetBeacons) {
      if (!g) continue;
      if (g.userData && g.userData.lantern) g.visible = lit && !g.userData.collected;
      else g.visible = true;
    }
    // auto-start: drive/walk into a gold start beacon
    if (!active) {
      for (const idStr of Object.keys(DEFS)) {
        const id = +idStr;
        if (done.has(id) || !startBeacons[id]) continue;
        const d = DEFS[id];
        if (dist(d.start.x, d.start.z) < START_R) { start(id); break; }
      }
      return;
    }
    const a = active;
    a.timer -= dt;
    const id = a.id;

    if (id === 1) {
      const el = a.timerMax - a.timer;
      a.data.spots.forEach((s, i) => {
        if (s.got) return;
        if (dist(s.x, s.z) < 11) {
          s.got = true;
          a.data.delivered++;
          const fresh = clamp(1 - el / 130 - i * 0.04, 0.3, 1);
          const pay = Math.round((45000 * fresh) / 1000) * 1000;
          a.data.earned += pay;
          toast('Giao bánh mì ' + a.data.delivered + '/3 · +' + fmtVND(pay) +
            (fresh > 0.75 ? ' (còn nóng!)' : fresh > 0.5 ? ' (âm ấm)' : ' (nguội rồi...)'),
            'Banh mi delivered ' + a.data.delivered + '/3' + (fresh > 0.75 ? ' (still hot!)' : fresh > 0.5 ? ' (warm)' : ' (gone cold...)'),
            KIT.uiGold);
          if (a.data.delivered >= 3) { finish(true, a.data.earned); return; }
        }
      });
      if (active && a.timer <= 0) finish(a.data.delivered > 0, a.data.earned);
    } else if (id === 2) {
      const lapLen = 2 * Math.PI * ring.r;
      const A0 = Math.PI / 2; // start line: south point of the ring
      const d0 = a.data;
      const ang = Math.atan2(pz() - ring.z, px() - ring.x);
      if (d0.lastAng === null) d0.lastAng = ang;
      let da = ang - d0.lastAng;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      d0.lastAng += da;
      d0.prog += -da; // race direction = angle decreasing (clockwise over the lake)
      const offRing = Math.abs(Math.hypot(px() - ring.x, pz() - ring.z) - ring.r);
      d0.offT = offRing > 90 ? d0.offT + dt : 0;
      d0.wrongT = d0.prog < -25 ? d0.wrongT + dt : 0;
      // rivals: ring-follow with rubber-banding toward the player
      rivals.forEach((r, i) => {
        const gap = (d0.prog - r.prog) / lapLen;
        const band = clamp(1 + gap * 2.4, 0.7, 1.4);
        r.speed = r.base * band * (1 + 0.07 * Math.sin(t * 0.9 + i * 2.1));
        r.prog += r.speed * dt;
        if (r.mesh) {
          const ra = A0 - r.prog / ring.r;
          const rr = ring.r + r.lat;
          r.mesh.position.set(ring.x + Math.cos(ra) * rr, 0, ring.z + Math.sin(ra) * rr);
          r.mesh.rotation.y = Math.atan2(Math.sin(ra), -Math.cos(ra)); // tangent heading
        }
      });
      if (d0.prog >= lapLen) { finish(true); return; }
      if (rivals.some((r) => r.prog >= lapLen)) { finish(false); return; }
      if (d0.wrongT > 2.5) toast('Quay lại hướng đua!', 'Wrong way — turn around!', KIT.uiRed);
      else if (d0.offT > 5) toast('Về đường đua!', 'Get back on the race road!', KIT.uiRed);
      if (a.timer <= 0) finish(false);
    } else if (id === 3) {
      const d3 = a.data;
      const sp = pSpeed();
      const jerk = Math.abs(sp - d3.lastSpeed) / Math.max(dt, 1e-4);
      d3.lastSpeed = sp;
      if (d3.phase === 0) {
        if (dist(taxiPickup.x, taxiPickup.z) < 9) {
          d3.phase = 1;
          toast('Khách đã lên xe! Lái êm nhé.', 'Passenger aboard! Drive smooth.', KIT.uiGreen);
          clearTargets();
          addTarget(taxiDest.x, taxiDest.z, KIT.uiGreen);
        }
      } else {
        if (jerk > 8.5) d3.fear = clamp(d3.fear + (jerk - 8.5) * 0.028, 0, 1);
        else d3.fear = clamp(d3.fear - 0.035 * dt * 10, 0, 1);
        if (d3.fear >= 1) { finish(false); return; }
        if (dist(taxiDest.x, taxiDest.z) < 13) {
          finish(true, a.reward * (1 - 0.6 * d3.fear));
          return;
        }
      }
      if (a.timer <= 0) finish(false);
    } else if (id === 4) {
      if (a.timer <= 0) finish(true);
    } else if (id === 5) {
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
      if (pz() <= d5.goalZ + 6 || dist(trainSt.x, d5.goalZ) < 10) {
        finish(true, a.reward * (0.5 + 0.5 * clamp(a.timer / a.timerMax, 0, 1)));
        return;
      }
      if (a.timer <= 0) finish(false);
    } else if (id === 6) {
      const d6 = a.data;
      lanternPts.forEach((L, i) => {
        if (d6.got[i]) return;
        if (dist(L.x, L.z) < 7) {
          d6.got[i] = true;
          d6.count++;
          const g = targetBeacons[i];
          if (g && g.userData) g.userData.collected = true;
          toast('Đèn lồng ' + d6.count + '/10 · +' + fmtVND(25000), 'Lantern ' + d6.count + '/10', KIT.lantern);
          if (d6.count >= 10) finish(true, 250000);
        }
      });
    }
  }

  // ---- markers for the HUD minimap ----
  function markers() {
    const out = [];
    if (active) {
      const id = active.id;
      if (id === 1) {
        active.data.spots.forEach((s) => { if (!s.got) out.push({ x: s.x, z: s.z, id: 1, kind: 'target' }); });
      } else if (id === 2) {
        out.push({ x: ring.x, z: ring.z + ring.r, id: 2, kind: 'target' });
      } else if (id === 3) {
        const p = active.data.phase === 0 ? taxiPickup : taxiDest;
        out.push({ x: p.x, z: p.z, id: 3, kind: 'target' });
      } else if (id === 5) {
        out.push({ x: trainSt.x, z: active.data.goalZ, id: 5, kind: 'target' });
      } else if (id === 6) {
        lanternPts.forEach((L, i) => { if (!active.data.got[i]) out.push({ x: L.x, z: L.z, id: 6, kind: 'target' }); });
      }
      return out;
    }
    for (const idStr of Object.keys(DEFS)) {
      const id = +idStr;
      if (!done.has(id) && startBeacons[id]) out.push({ x: DEFS[id].start.x, z: DEFS[id].start.z, id, kind: 'start' });
    }
    return out;
  }
  function list() {
    return Object.keys(DEFS).map((k) => {
      const id = +k, d = DEFS[id];
      return { id, vi: d.vi, en: d.en, reward: d.reward, done: done.has(id), active: !!(active && active.id === id) };
    });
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

  buildStartBeacons();

  return {
    start, update, markers, list, onComplete, save, load, debugComplete,
    get beacons() { return beaconRoot; },
    get active() { return active; },
    get money() { return money; },
    get doneIds() { return [...done]; },
    get ring() { return ring; },
  };
}
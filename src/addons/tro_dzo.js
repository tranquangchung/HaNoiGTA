// tro_dzo.js — ch5m21 "Dzô đúng nhịp": a drinking duel against the next table.
// Béo counts, shouts "DZÔ!" (and sometimes a snack order, to fool everybody). Hold Space to tip
// the glass, let go to breathe: out of breath = cough the beer into the rival's face. From the
// second glass on the glass drifts off the mouth: arrows pull it back. Three rivals down = win,
// three glasses lost = Minh goes down.
export const NEED = 3;
const FAKES = ['DƯA CHUỘT!', 'LẠC RANG!', 'NEM CHUA!'];
const RIVAL_T = [8.6, 7.6, 6.6];          // seconds each rival needs for a glass
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame(rnd) {
  const G = { rnd: rnd || Math.random, wins: 0, loss: 0, held: false, dir: 0, ev: [], over: '' };
  startRound(G); return G;
}
export function startRound(G) {
  const n = G.wins + G.loss, r = G.rnd;
  G.phase = 'ho'; G.t = 0; G.me = 1; G.rv = 1; G.tilt = 0; G.breath = 0; G.cough = 0; G.wipe = 0; G.wait = 0;
  G.drift = 0; G.dv = 0; G.drunk = Math.min(1, n * 0.25); G.last = '';
  G.calls = [[0.7, 'MỘT!'], [1.35, 'HAI!'], [2.0, 'BA!']];
  let t = 2.0;
  if (n > 0 && r() < 0.6) { t += 0.8 + r() * 0.4; G.calls.push([t, FAKES[(r() * FAKES.length) | 0], 1]); }
  t += 0.6 + r() * 0.8; G.goT = t; G.calls.push([t, 'DZÔ!', 2]);
}
export function press(G) {
  if (G.held) return;
  G.held = true;
  if (G.phase === 'ho' && G.t > 0.7 && !G.wait) { G.wait = 1; G.ev.push('som'); }     // drank before the shout
}
export function release(G) { G.held = false; }
export function step(G, h) {
  if (G.over) return;
  G.t += h;
  if (G.phase === 'ho') {
    while (G.calls.length && G.t >= G.calls[0][0]) { const c = G.calls.shift(); G.last = c[1]; G.ev.push(['ho', c[1], c[2] || 0]); }
    G.tilt = 0;
    if (G.t >= G.goT) { G.phase = 'uong'; G.t = 0; }
    return;
  }
  if (G.phase === 'xong') {
    G.tilt = Math.max(0, G.tilt - 5 * h);
    if (G.t < 2.6) return;
    if (G.wins >= NEED) { G.over = 'win'; G.ev.push('win'); } else if (G.loss >= NEED) { G.over = 'lose'; G.ev.push('lose'); } else startRound(G);
    return;
  }
  // the glass wanders when drunk
  if (G.drunk > 0) {
    G.dv += (G.rnd() - 0.5) * 9 * G.drunk * Math.sqrt(h) - G.dv * 1.5 * h;
    G.drift += (G.dv * 0.5 + G.drift * 0.5 * G.drunk + G.dir * 1.9) * h;
    if (Math.abs(G.drift) > 1.2) { G.drift = clamp(G.drift, -1.2, 1.2); G.dv = 0; }
  }
  if (G.wait > 0) G.wait = Math.max(0, G.wait - h);
  if (G.cough > 0) G.cough = Math.max(0, G.cough - h);
  const up = G.held && !G.wait && !G.cough;
  G.tilt = clamp(G.tilt + (up ? 4.5 : -7) * h, 0, 1);
  const flow = Math.max(0, G.tilt - 0.3) / 0.7;
  G.spill = flow > 0.1 && Math.abs(G.drift) > 0.6;
  if (!G.spill) G.me = Math.max(0, G.me - flow * 0.33 * h);
  if (flow > 0.05) G.breath += flow * 0.62 * h; else G.breath = Math.max(0, G.breath - 1.05 * h);
  if (G.breath >= 1) { G.breath = 0.35; G.cough = 1.3; G.me = Math.min(1, G.me + 0.05); G.wipe = 0.6; G.ev.push('sac'); }
  if (G.wipe > 0) G.wipe -= h; else G.rv = Math.max(0, G.rv - h / (RIVAL_T[Math.min(G.wins, 2)]) * (1 + 0.35 * Math.sin(G.t * 3.1)));
  if (G.me <= 0 || G.rv <= 0) {
    G.phase = 'xong'; G.t = 0; G.held = false;
    if (G.me <= 0) { G.wins++; G.res = 'an'; G.ev.push('an'); } else { G.loss++; G.res = 'thua'; G.ev.push('thua'); }
  }
}

// ---------------------------------------------------------------- sound
let AC = null;
function snd(K, f0, f1, t, v, type) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---------------------------------------------------------------- scene
function glass(K) {
  const T = K.THREE, g = new T.Group();
  const m = (geo, c, o) => new T.Mesh(geo, new T.MeshLambertMaterial(Object.assign({ color: c }, o)));
  g.add(m(new T.CylinderGeometry(0.052, 0.042, 0.17, 12, 1, true), 0xbfe3d0, { transparent: true, opacity: 0.45, side: T.DoubleSide }));
  const beer = m(new T.CylinderGeometry(0.046, 0.038, 0.15, 12), 0xf0a91c); g.add(beer);
  const foam = m(new T.CylinderGeometry(0.048, 0.046, 0.025, 12), 0xfffaf0); g.add(foam);
  g.scale.setScalar(1.35);
  return { g, set(v) { beer.scale.y = Math.max(0.02, v); beer.position.y = -0.075 * (1 - v); foam.visible = v > 0.03; foam.position.y = -0.075 + 0.15 * v; } };
}
const bones = (g) => ({ ua: g && g.getObjectByName('UpperArmR'), la: g && g.getObjectByName('LowerArmR'), h: g && g.getObjectByName('HandR'), hd: g && g.getObjectByName('Head') });

export function init(st, def, spot, K) {
  st.mine = []; st.G = newGame(); st.end = 0; st.time = 0; st.fall = [0, 0, 0]; st.meFall = 0; st.drops = []; st.hits = 0;
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  const bs = K.kerb(spot), p0 = K.kerb(K.dryPoint(bs.x + 3, bs.z + 2));
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  // c = towards the street (camera side), u = from Minh to the rival
  let cx = spot.x - p0.x, cz = spot.z - p0.z; const L = Math.hypot(cx, cz);
  if (L < 0.3) { cx = 0; cz = 1; } else { cx /= L; cz /= L; }
  st.f = { x: p0.x, y, z: p0.z, cx, cz, ux: cz, uz: -cx };
  const at = (u, c) => ({ x: p0.x + st.f.ux * u + cx * c, z: p0.z + st.f.uz * u + cz * c });
  const add = (g, u, c, ry, h) => { const p = at(u, c); g.position.set(p.x, y + (h || 0), p.z); g.rotation.order = 'YXZ'; g.rotation.y = ry; K.ctx.scene.add(g); st.mine.push(g); return g; };
  const mt = (geo, col) => new T.Mesh(geo, new T.MeshLambertMaterial({ color: col }));
  const table = new T.Group();
  const top = mt(new T.CylinderGeometry(0.5, 0.5, 0.05, 20), 0x2f7fd0); top.position.y = 0.72; table.add(top);
  const leg = mt(new T.CylinderGeometry(0.06, 0.2, 0.7, 10), 0x2566a8); leg.position.y = 0.35; table.add(leg);
  for (let i = 0; i < 4; i++) { const gl = glass(K); gl.set(i % 2 ? 0 : 1); gl.g.position.set(Math.cos(i * 1.6) * 0.3, 0.86, Math.sin(i * 1.6) * 0.3); table.add(gl.g); }
  const dish = mt(new T.CylinderGeometry(0.13, 0.09, 0.03, 14), 0xf4f1e6); dish.position.y = 0.765; table.add(dish);
  for (let i = 0; i < 9; i++) { const n = mt(new T.SphereGeometry(0.022, 6, 5), 0xc98a4b); n.position.set(Math.cos(i * 2.4) * 0.03 * (i % 4), 0.79, Math.sin(i * 2.4) * 0.03 * (i % 4)); table.add(n); }
  add(table, 0, -0.1, 0); st.table = table;
  st.ry = Math.atan2(st.f.ux, st.f.uz);
  const man = (col, name, u, c, ry) => { const g = (K.realPerson && K.realPerson(col, name)) || new T.Group(); return add(g, u, c, ry); };
  const back = Math.atan2(cx, cz);
  st.beo = man(0xf2a33a, 'Béo', -0.25, -1.15, back);
  man(0x4fa36b, '', -1.3, -1.1, back + 0.4); man(0x8a6fd1, '', -0.95, -1.95, back + 0.2);
  const lamp = new T.PointLight(0xffe6bd, 16, 10, 1.5); add(lamp, 0.2, 1.7, 0, 2.7);
  st.rv = [0xd8453b, 0x3b6fd8, 0x2b2b33].map((c, i) => man(c, 'Bàn bên', 0.85 + i * 0.85, i ? -0.45 : 0, st.ry + Math.PI));
  st.rb = st.rv.map(bones);
  st.gm = glass(K); st.gr = glass(K); K.ctx.scene.add(st.gm.g, st.gr.g); st.mine.push(st.gm.g, st.gr.g);
  st.stand = at(-0.85, 0);
  const cam = at(0, 3.1), look = at(0.05, 0);
  st.cam = { p: [cam.x, y + 2.15, cam.z], l: [look.x, y + 0.92, look.z], dzo: true };
  K.ctx.freeCam = st.cam;
  K.setBeacon([]);
  st.off = ui(st, K);
  place(st, K);
}
function place(st, K) {
  const s = K.ctx.player && K.ctx.player.state; if (!s || !st.stand) return;
  if (Math.hypot(s.x - st.stand.x, s.z - st.stand.z) > 0.02 || Math.abs(s.vx || 0) + Math.abs(s.vz || 0) > 0.05 || s.heading !== st.ry) { try { K.ctx.player.teleport(st.stand.x, st.stand.z, st.ry); } catch (e) { /* headless */ } }
}
// two big glasses, the breath bar and the keys
function ui(st, K) {
  if (typeof document === 'undefined' || !document.body || !document.body.append) return () => {};
  const box = document.createElement('div'); box.id = 'dzoUI';
  box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:46;pointer-events:none;display:none;gap:22px;align-items:flex-end;font:800 16px system-ui;color:#fff;text-align:center;text-shadow:0 2px 4px #000;background:rgba(8,10,20,.62);border:1px solid rgba(255,255,255,.25);border-radius:14px;padding:12px 20px';
  const cup = (n) => '<div><div style="width:58px;height:92px;border:4px solid #d6efe2;border-top:0;border-radius:4px 4px 12px 12px;position:relative;overflow:hidden;margin:0 auto 5px"><i id="' + n + '" style="position:absolute;left:0;right:0;bottom:0;background:#f0a91c;border-top:9px solid #fffaf0"></i></div>';
  const key = (id, t, w) => '<b id="' + id + '" style="display:inline-block;width:' + w + 'px;height:44px;line-height:40px;border:3px solid #8fa0c8;border-radius:10px;background:#1c2646;box-sizing:border-box;margin:0 4px">' + t + '</b>';
  box.innerHTML = cup('dzM') + 'Minh</div><div style="width:290px"><div id="dzS" style="font-size:20px;margin-bottom:6px"></div><div style="height:18px;border-radius:9px;background:#2a3350;overflow:hidden"><i id="dzB" style="display:block;height:100%"></i></div><div id="dzH" style="margin:4px 0 8px">Hơi</div>' +
    key('dzL', '←', 48) + key('dzK', 'SPACE', 120) + key('dzR', '→', 48) + '</div>' + cup('dzO') + 'Bàn bên</div>';
  document.body.append(box); st.ui = box;
  const E = st.el = {}; for (const n of ['dzM', 'dzO', 'dzS', 'dzB', 'dzH', 'dzL', 'dzK', 'dzR']) E[n] = box.querySelector('#' + n);
  const keys = { l: false, r: false }, live = () => !st.over && !(K.ctx.state && K.ctx.state.paused);
  const dir = () => { st.G.dir = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); };
  const kd = (e) => {
    if (!live() || !['Space', 'ArrowLeft', 'ArrowRight', 'KeyE'].includes(e.code)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Space') press(st.G); else if (e.code === 'ArrowLeft') keys.l = true; else if (e.code === 'ArrowRight') keys.r = true;
    dir();
  };
  const ku = (e) => { if (e.code === 'Space') release(st.G); else if (e.code === 'ArrowLeft') keys.l = false; else if (e.code === 'ArrowRight') keys.r = false; else return; dir(); };
  const bl = () => { keys.l = keys.r = false; release(st.G); dir(); };
  window.addEventListener('keydown', kd, true); window.addEventListener('keyup', ku, true); window.addEventListener('blur', bl);
  return () => { window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); window.removeEventListener('blur', bl); box.remove(); };
}
function drawUi(st) {
  const G = st.G, E = st.el; if (!E) return;
  st.ui.style.display = 'flex';
  E.dzM.style.height = G.me * 78 + 'px'; E.dzO.style.height = G.rv * 78 + 'px';
  E.dzS.textContent = 'Thắng ' + G.wins + '/' + NEED + ' · Thua ' + G.loss + '/' + NEED;
  E.dzB.style.width = G.breath * 100 + '%'; E.dzB.style.background = G.breath > 0.72 ? '#ff4d4d' : G.breath > 0.45 ? '#ffb347' : '#5fd38a';
  const go = G.phase === 'uong';
  E.dzH.textContent = G.phase === 'ho' ? 'Chờ Béo hô DZÔ!' : G.phase === 'xong' ? (G.res === 'an' ? 'Bàn bên gục một đứa!' : 'Bàn bên cạn trước rồi!') : G.wait ? 'Uống sớm! Đợi chút...' : G.cough ? 'SẶC RỒI!' : G.spill ? 'Đổ ra áo rồi! Kéo cốc về miệng' : G.breath > 0.72 ? 'NHẢ RA mà thở!' : 'Giữ Space để tu';
  const lit = (b, on, bad) => { b.style.background = on ? (bad ? '#d8283f' : '#1fae54') : '#1c2646'; b.style.opacity = on ? 1 : 0.45; b.style.transform = on ? 'scale(1.1)' : 'none'; };
  lit(E.dzK, go && !G.cough && !G.wait, G.breath > 0.72); lit(E.dzL, go && G.drift > 0.25); lit(E.dzR, go && G.drift < -0.25);
}
const V = {};
function drink(st, K, B, gl, tilt, level, ry, drift, h) {
  const T = K.THREE; if (!V.a) { V.a = new T.Vector3(); V.b = new T.Vector3(); }
  const k = 0.18 + 0.82 * tilt, mix = (a, b) => a + (b - a) * k;       // angles measured so that the hand ends at the mouth
  if (B.ua) { B.ua.rotation.set(mix(-0.35, -2.9), mix(0, 0.8), mix(-0.1, 1.2)); if (B.la) B.la.rotation.set(mix(-1.1, -1.65), 0, 0); }
  if (B.hd) B.hd.rotation.x = -0.45 * tilt;
  if (B.h) { B.h.updateWorldMatrix(true, false); B.h.getWorldPosition(V.a); gl.g.position.copy(V.a); }
  if (B.hd) { B.hd.getWorldPosition(V.b); V.b.x += Math.sin(ry) * 0.2; V.b.z += Math.cos(ry) * 0.2; V.b.y += 0.02; gl.g.position.lerp(V.b, tilt * 0.8); }
  gl.g.position.x += st.f.cx * drift * 0.13; gl.g.position.z += st.f.cz * drift * 0.13; gl.g.position.y += 0.06;
  gl.g.rotation.order = 'YXZ'; gl.g.rotation.set(-1.75 * tilt, ry, 0); gl.set(level);
}
function spray(st, K) {
  const T = K.THREE, f = st.f, geo = new T.SphereGeometry(0.028, 5, 4), mat = new T.MeshLambertMaterial({ color: 0xf6c34a });
  for (let i = 0; i < 34; i++) {
    const m = new T.Mesh(geo, mat); m.position.set(st.stand.x + f.ux * 0.25, f.y + 1.42, st.stand.z + f.uz * 0.25);
    const a = 2.6 + Math.random() * 2.2, b = (Math.random() - 0.5) * 1.1;
    m.userData.v = [f.ux * a + f.cx * b, 0.4 + Math.random() * 1.3, f.uz * a + f.cz * b]; m.userData.t = 0.9;
    K.ctx.scene.add(m); st.drops.push(m);
  }
}
function onEv(e, st, K) {
  const G = st.G;
  if (Array.isArray(e)) {
    K.cue(e[1], '', e[2] === 2 ? '#8aff6a' : e[2] ? '#ffb347' : '#ffffff', e[2] === 2 ? 0.9 : 0.6, e[2] === 2 ? 0.8 : 0.65);
    snd(K, e[2] === 2 ? 620 : 380, e[2] === 2 ? 880 : 330, 0.18, 0.12, 'triangle');
  } else if (e === 'som') K.toast('Béo: Đã hô đâu mà uống! Bỏ xuống!', 'Beo: Nobody shouted yet! Put it down!', '#ff4d6d');
  else if (e === 'sac') { spray(st, K); K.cue('SẶC!', 'COUGH!', '#ff4d6d', 0.8, 0.8); snd(K, 300, 70, 0.35, 0.25, 'sawtooth'); }
  else if (e === 'an') { K.cue('CẠN!', 'EMPTY!', '#8aff6a', 1, 0.8); snd(K, 500, 1000, 0.3, 0.16, 'triangle'); }
  else if (e === 'thua') { K.cue('CHẬM MẤT RỒI!', 'TOO SLOW!', '#ff4d6d', 1.1, 0.6); snd(K, 300, 120, 0.4, 0.16, 'triangle'); }
  else if (e === 'win' || e === 'lose') { st.over = true; st.off(); st.ui = null; st.el = null; if (e === 'win') K.succeed(); else K.fail(); }
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  step(G, h);
  for (const e of G.ev.splice(0)) { onEv(e, st, K); if (st.over) return; }
  if (G.phase === 'uong' && G.tilt > 0.5 && (st.gulp = (st.gulp || 0) - h) <= 0) { st.gulp = 0.27; snd(K, 210, 95, 0.12, 0.16); }
  place(st, K); pose(st, K, h); drawUi(st);
}
function pose(st, K, h) {
  const G = st.G, f = st.f, cur = G.phase === 'xong' && G.res === 'an' ? G.wins - 1 : G.wins, sway = Math.sin(st.time * 1.7) * 0.05 * (0.2 + G.drunk);
  // the beaten rivals lie on their backs, the next one steps up to the table
  for (let i = 0; i < 3; i++) {
    const g = st.rv[i]; if (!g) continue;
    const down = i < G.wins && !(i === cur && G.t < 0.5); st.fall[i] += ((down ? 1 : 0) - st.fall[i]) * Math.min(1, 5 * h);
    const slot = down ? 0.75 + i * 0.35 : 0.85 + Math.max(0, i - cur) * 0.85, lat = down ? -0.95 - i * 0.62 : i === cur ? 0 : -0.45;
    const tx = f.x + f.ux * slot + f.cx * lat, tz = f.z + f.uz * slot + f.cz * lat;
    g.position.x += (tx - g.position.x) * Math.min(1, 3 * h); g.position.z += (tz - g.position.z) * Math.min(1, 3 * h);
    g.position.y = f.y + 0.12 * st.fall[i]; g.rotation.y = st.ry + Math.PI; g.rotation.x = -1.5 * st.fall[i]; g.rotation.z = i === cur ? sway * 0.6 : 0;
  }
  const rt = G.phase === 'uong' && G.wipe <= 0 ? 0.55 + 0.4 * Math.sin(G.t * 3.1) : 0;
  if (cur < 3) { drink(st, K, st.rb[cur], st.gr, rt, G.rv, st.ry + Math.PI, 0, h); st.gr.g.visible = st.fall[cur] < 0.3; } else st.gr.g.visible = false;
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) {
    if (!st.pb) st.pb = bones(pg);
    st.meFall += ((G.phase === 'xong' && G.loss >= NEED ? 1 : 0) - st.meFall) * Math.min(1, 4 * h);
    pg.rotation.order = 'YXZ'; pg.rotation.x = -1.45 * st.meFall + (G.cough > 0 ? 0.3 + Math.sin(st.time * 30) * 0.06 : 0); pg.rotation.z = sway;
    drink(st, K, st.pb, st.gm, G.tilt, G.me, st.ry, G.drift, h); st.gm.g.visible = st.meFall < 0.3;
  }
  if (st.beo) st.beo.rotation.z = G.phase === 'ho' ? Math.sin(st.time * 9) * 0.05 : 0;
  // the world tips a little more with every glass
  st.cam.l[1] = f.y + 0.92 + Math.sin(st.time * 1.3) * 0.05 * G.drunk; st.cam.p[1] = f.y + 2.15 + Math.sin(st.time * 0.9) * 0.12 * G.drunk;
  for (let i = st.drops.length - 1; i >= 0; i--) {
    const m = st.drops[i], v = m.userData.v; v[1] -= 6 * h; m.userData.t -= h;
    m.position.x += v[0] * h; m.position.y += v[1] * h; m.position.z += v[2] * h;
    if (m.userData.t <= 0 || m.position.y < f.y) { K.ctx.scene.remove(m); st.drops.splice(i, 1); }
  }
}
export function hud(st, def, en) {
  const G = st.G || { wins: 0, loss: 0 };
  return { prog: en ? 'Rivals down ' + G.wins + '/' + NEED + ', glasses lost ' + G.loss + '/' + NEED : 'Bàn bên gục ' + G.wins + '/' + NEED + ' · mình thua ' + G.loss + '/' + NEED, bar: G.wins / NEED };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = () => {};
  if (K.ctx.freeCam && K.ctx.freeCam.dzo) K.ctx.freeCam = null;
  const pg = K.ctx.player && K.ctx.player.group;
  if (pg) { pg.rotation.x = 0; pg.rotation.z = 0; if (st.pb && st.pb.hd) st.pb.hd.rotation.x = 0; }
  for (const m of [...(st.mine || []), ...(st.drops || [])]) if (m.parent) m.parent.remove(m);
  st.mine = []; st.drops = [];
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDzo = { init, tick, hud, key: () => false, end };

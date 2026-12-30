// tro_khobau.js — ch8m36 "Kho báu Hồ Tây": the classic gold miner on a swan boat.
// The view is a slice through the lake: boat on top, junk and treasure below. The hook
// swings; Space sends it straight out along the rope. Heavy things come up slowly.
// 1,000 points in 60 seconds wins; out of time = a fresh lake on the spot.
// The slice stands on open ground by Hoan Kiem lake (same place as tro_dapchuot.js).
// Units are metres: x across the screen, y up from the lake bed.
export const GOAL = 1000, ROUND = 60;
const SURF = 8.2, PIV = { x: 0, y: SURF + 1.0 }, REST = 1.3;      // water level, where the rope hangs from, rope at rest
const AMP = 1.22, PERIOD = 3.0, OUT = 10, BACK = 13, EDGE = 7.8, BED = 0.55, HOOK = 0.28;
export const KINDS = {
  dep: { pts: 10, r: 0.42, v: 8, vi: 'Dép! +10', en: 'Sandal! +10', col: '#ffb347' },
  lot: { pts: 20, r: 0.6, v: 4.6, vi: 'Lốp xe! +20', en: 'Tire! +20', col: '#ffb347' },
  xd: { pts: 100, r: 0.8, v: 3.6, vi: 'Xe đạp! +100', en: 'Bicycle! +100', col: '#8ad2ff' },
  dt: { pts: 150, r: 0.4, v: 7, vi: 'Điện thoại! Vẫn đổ chuông! +150', en: 'Phone! Still ringing! +150', col: '#8ad2ff' },
  vang: { pts: 200, r: 0.55, v: 3.2, vi: 'Vàng! +200', en: 'Gold! +200', col: '#ffe14a' },
  ket: { pts: 400, r: 0.8, v: 2.0, vi: 'KÉT SẮT! +400', en: 'SAFE! +400', col: '#ffe14a' },
};
// what lies in the lake: [kind, how many, lowest y, highest y]
const STOCK = [['ket', 2, 1.3, 1.7], ['vang', 3, 1.0, 2.6], ['xd', 3, 2.2, 4.6], ['dt', 3, 2.0, 4.8], ['lot', 4, 2.6, 5.8], ['dep', 4, 3.6, 6.2]];

// ---------------------------------------------------------------- rules (no three.js, testable)
function layout(rnd) {
  const it = [];
  for (const [k, n, lo, hi] of STOCK) for (let c = 0; c < n; c++) {
    for (let t = 0; t < 200; t++) {
      const x = (rnd() * 2 - 1) * 6.7, y = lo + rnd() * (hi - lo), r = KINDS[k].r;
      if (Math.atan2(Math.abs(x), PIV.y - y) > AMP - 0.06) continue;                      // the hook must be able to point at it
      if (x < -5 && y > 3.6) continue;                                                      // that corner is behind the mission panel
      if (it.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 0.2)) continue;
      it.push({ k, x, y, r, got: false }); break;
    }
  }
  return it;
}
export function newGame(rnd) {
  const G = { rnd: rnd || Math.random, over: '', ev: [] }; resetRound(G); return G;
}
export function resetRound(G) { Object.assign(G, { score: 0, left: ROUND, t: 0, th: 0, len: REST, phase: 'swing', hold: null, items: layout(G.rnd) }); }
export const hookAt = (G) => ({ x: PIV.x + Math.sin(G.th) * G.len, y: PIV.y - Math.cos(G.th) * G.len });
export function press(G) { if (!G.over && G.phase === 'swing') { G.phase = 'out'; G.ev.push('tho'); } }
export function step(G, h) {
  if (G.over) return;
  G.left = Math.max(0, G.left - h);
  if (G.phase === 'swing') {
    if (G.left <= 0) { G.ev.push('het'); return; }
    G.t += h; G.th = AMP * Math.sin(2 * Math.PI * G.t / PERIOD); return;
  }
  if (G.phase === 'out') {
    G.len += OUT * h; const p = hookAt(G);
    const hit = G.items.find((o) => !o.got && Math.hypot(o.x - p.x, o.y - p.y) < o.r + HOOK);
    if (hit) { G.hold = hit; G.phase = 'back'; G.ev.push(['chap', hit.k]); }
    else if (p.y < BED || Math.abs(p.x) > EDGE) { G.phase = 'back'; G.ev.push('hut'); }
    return;
  }
  G.len -= (G.hold ? KINDS[G.hold.k].v : BACK) * h;
  if (G.hold) { const p = hookAt(G); G.hold.x = p.x + Math.sin(G.th) * G.hold.r * 0.8; G.hold.y = p.y - Math.cos(G.th) * G.hold.r * 0.8; }
  if (G.len <= REST) {
    G.len = REST; G.phase = 'swing';
    if (G.hold) {
      const k = G.hold.k; G.hold.got = true; G.hold = null; G.score += KINDS[k].pts; G.ev.push(['len', k]);
      if (G.score >= GOAL) { G.over = 'win'; G.ev.push('win'); }
    }
  }
}
// what the hook would meet if fired at angle th
export function aim(G, th) {
  const s = Math.sin(th), c = Math.cos(th); let best = null, bl = 1e9;
  for (const o of G.items) {
    if (o.got) continue;
    const dx = o.x - PIV.x, dy = PIV.y - o.y, along = dx * s + dy * c, off = Math.abs(dx * c - dy * s);
    if (off < o.r + HOOK * 0.8 && along > REST && along < bl) { bl = along; best = o; }
  }
  return best;
}

// ---------------------------------------------------------------- sound
let AC = null;
function snd(K, f0, f1, t, v, type, at) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime + (at || 0);
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(f1, n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}

// ---------------------------------------------------------------- scene
const mt = (T, geo, col, glow) => new T.Mesh(geo, new T.MeshLambertMaterial({ color: col, emissive: glow === undefined ? col : glow, emissiveIntensity: 0.35 }));
function itemMesh(T, k) {
  const g = new T.Group(), add = (geo, col, x, y, z, glow) => { const m = mt(T, geo, col, glow); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m; };
  if (k === 'dep') {
    const s = add(new T.SphereGeometry(0.5, 14, 8), 0xe8801f); s.scale.set(1, 0.42, 0.3); s.rotation.z = 0.3;
    const b = add(new T.TorusGeometry(0.2, 0.06, 6, 12, Math.PI), 0xffc07a, 0.14, 0.16, 0.1); b.rotation.z = 0.3;
  } else if (k === 'lot') {
    add(new T.TorusGeometry(0.45, 0.17, 10, 22), 0x2a2a30); add(new T.TorusGeometry(0.28, 0.035, 6, 18), 0x9aa0a8);
  } else if (k === 'xd') {
    for (const s of [-1, 1]) { add(new T.TorusGeometry(0.42, 0.045, 6, 22), 0x16161a, s * 0.62, -0.2); add(new T.CylinderGeometry(0.05, 0.05, 0.1, 8), 0xc8ccd2, s * 0.62, -0.2).rotation.x = Math.PI / 2; }
    const bar = (x0, y0, x1, y1) => { const l = Math.hypot(x1 - x0, y1 - y0), m = add(new T.CylinderGeometry(0.045, 0.045, l, 6), 0xd8342f, (x0 + x1) / 2, (y0 + y1) / 2); m.rotation.z = Math.atan2(x0 - x1, y1 - y0); };
    bar(-0.62, -0.2, -0.22, 0.35); bar(-0.22, 0.35, 0.42, 0.38); bar(0.42, 0.38, 0, -0.2); bar(0, -0.2, -0.62, -0.2); bar(0, -0.2, -0.22, 0.35); bar(0.42, 0.55, 0.62, -0.2);
    add(new T.SphereGeometry(0.14, 8, 6), 0x222226, -0.26, 0.46).scale.set(1.4, 0.5, 0.8); add(new T.CylinderGeometry(0.035, 0.035, 0.36, 6), 0xc8ccd2, 0.4, 0.58).rotation.z = 1.2;
  } else if (k === 'dt') {
    add(new T.BoxGeometry(0.5, 0.92, 0.1), 0x15151b); const s = add(new T.BoxGeometry(0.42, 0.74, 0.02), 0xbfe9ff, 0, 0.02, 0.06); s.material.emissiveIntensity = 0.9; g.userData.ring = s;
    g.rotation.z = 0.25;
  } else if (k === 'vang') {
    for (const [x, y] of [[-0.3, -0.18], [0.3, -0.18], [0, 0.12]]) { const b = add(new T.CylinderGeometry(0.2, 0.3, 0.27, 4, 1), 0xffc62e, x, y, 0, 0xb07a08); b.rotation.y = Math.PI / 4; b.scale.set(1.25, 1, 0.9); b.material.emissiveIntensity = 0.7; }
  } else {
    add(new T.BoxGeometry(1.3, 1.25, 0.8), 0x5d6b7c); add(new T.BoxGeometry(1.08, 1.02, 0.06), 0x748396, 0, 0, 0.41);
    add(new T.CylinderGeometry(0.22, 0.22, 0.08, 18), 0xe3b23c, 0.12, 0, 0.46).rotation.x = Math.PI / 2; add(new T.BoxGeometry(0.1, 0.42, 0.08), 0xc8ccd2, -0.32, 0, 0.46);
  }
  return g;
}
function waterTexture(T) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas'); c.width = 16; c.height = 256; const x = c.getContext && c.getContext('2d'); if (!x || !x.createLinearGradient) return null;
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5fc4d6'); g.addColorStop(0.35, '#2f8fae'); g.addColorStop(1, '#134a63'); x.fillStyle = g; x.fillRect(0, 0, 16, 256);
  const t = new T.CanvasTexture(c); if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; return t;
}
function fillItems(st, K) {
  for (const o of st.itemM || []) st.root.remove(o.m);
  st.itemM = st.G.items.map((it) => { const m = itemMesh(K.THREE, it.k); m.position.set(it.x, it.y, 0); st.root.add(m); return { it, m }; });
}
export function init(st, def, spot, K) {
  const T = K.THREE, pl = K.ctx.player, s = pl && pl.state;
  st.G = newGame(); st.time = 0; st.hop = 0; st.tilt = 0; st.shake = 0; st.drops = []; st.over = false;
  if (s && !s.onFoot && s.vehicle && pl.detachVehicle) { try { pl.detachVehicle(); } catch (e) { /* fine */ } }
  st.back = { x: s ? s.x : spot.x, z: s ? s.z : spot.z, h: s ? s.heading || 0 : 0 };
  const L = (K.LAYOUT && K.LAYOUT.lake) || { x: 0, z: 0 }, cx = Math.cos(0.25), cz = Math.sin(0.25);
  const p0 = { x: L.x + cx * 318, z: L.z + cz * 318 };
  let y = 0; try { y = K.ctx.city.groundY(p0.x, p0.z) || 0; } catch (e) { y = 0; }
  st.p0 = p0; st.y = y; st.ry = Math.atan2(cx, cz);
  const root = st.root = new T.Group(); root.position.set(p0.x, y, p0.z); root.rotation.y = st.ry; K.ctx.scene.add(root);
  const put = (m, x, yy, z) => { m.position.set(x, yy, z || 0); root.add(m); return m; };
  // the slice of lake: water sheet at the back, sand and weeds along the bottom
  const tex = waterTexture(T);
  put(new T.Mesh(new T.PlaneGeometry(34, SURF), new T.MeshBasicMaterial(tex ? { map: tex } : { color: 0x2f8fae })), 0, SURF / 2, -1.3);
  put(mt(T, new T.BoxGeometry(34, 0.7, 3), 0xb79a62), 0, 0.2, -0.2);
  put(mt(T, new T.BoxGeometry(40, 0.5, 9), 0xa88a55), 0, 0.02, 5.6);
  const shine = put(new T.Mesh(new T.BoxGeometry(34, 0.12, 2.6), new T.MeshBasicMaterial({ color: 0xbdeef5, transparent: true, opacity: 0.75 })), 0, SURF, -0.1); shine.renderOrder = 2;
  const weed = new T.InstancedMesh(new T.ConeGeometry(0.1, 1, 5), new T.MeshLambertMaterial({ color: 0x2f8a4d, emissive: 0x1c5a30, emissiveIntensity: 0.5 }), 40), m4 = new T.Matrix4();
  for (let i = 0; i < 40; i++) { const hh = 0.5 + (i * 37 % 10) / 9; m4.makeScale(1, hh, 1); m4.setPosition(-16 + i * 0.82 + (i % 3) * 0.2, 0.5 + hh / 2, -0.9); weed.setMatrixAt(i, m4); }
  root.add(weed);
  st.fish = [0xffa94d, 0xe8edf4, 0xff7f7f, 0xffd43b].map((c, i) => {
    const f = new T.Group(), b = mt(T, new T.SphereGeometry(0.24, 10, 8), c); b.scale.set(1.5, 0.8, 0.5); f.add(b);
    const tl = mt(T, new T.ConeGeometry(0.18, 0.3, 4), c); tl.rotation.z = -Math.PI / 2; tl.position.x = -0.45; f.add(tl);
    put(f, -9 + i * 5, 2.2 + i * 1.35, -0.8); return { f, v: (i % 2 ? -1 : 1) * (0.8 + i * 0.3) };
  });
  // swan boat
  const boat = st.boat = new T.Group(); put(boat, 0, SURF, 0);
  const bp = (geo, col, x, yy, z) => { const m = mt(T, geo, col); m.position.set(x, yy, z || 0); boat.add(m); return m; };
  bp(new T.SphereGeometry(1, 18, 12), 0xf7f3e8, 0, 0.12).scale.set(2.5, 0.62, 0.95);
  bp(new T.BoxGeometry(3.5, 0.08, 1.2), 0xd9c9a0, 0, 0.55);
  for (const [x, yy, r] of [[2.25, 0.7, 0.26], [2.5, 1.1, 0.22], [2.52, 1.5, 0.2], [2.35, 1.85, 0.2], [2.5, 2.08, 0.27]]) bp(new T.SphereGeometry(r, 10, 8), 0xffffff, x, yy);
  const bk = bp(new T.ConeGeometry(0.12, 0.36, 8), 0xf59f00, 2.86, 2.04); bk.rotation.z = -Math.PI / 2; bp(new T.SphereGeometry(0.045, 6, 6), 0x111111, 2.58, 2.16, 0.24);
  const wing = bp(new T.ConeGeometry(0.42, 1.0, 8), 0xffffff, -2.35, 0.75); wing.rotation.z = 0.8;
  bp(new T.CylinderGeometry(0.06, 0.07, 1.5, 8), 0x7b8794, 0, 1.2, -0.25); bp(new T.CylinderGeometry(0.24, 0.24, 0.3, 14), 0xd9480f, 0, PIV.y - SURF, 0.1).rotation.x = Math.PI / 2;
  // rope and hook
  st.rope = put(mt(T, new T.CylinderGeometry(0.035, 0.035, 1, 5), 0x3b2f22), 0, 0, 0.35);
  const hook = st.hook = new T.Group(); put(hook, 0, 0, 0.35);
  hook.add(mt(T, new T.SphereGeometry(0.12, 8, 6), 0xced4da));
  const claw = mt(T, new T.TorusGeometry(0.24, 0.06, 8, 16, Math.PI * 1.35), 0xced4da); claw.position.y = -0.3; claw.rotation.z = Math.PI * 0.82; hook.add(claw);
  fillItems(st, K);
  const qx = st.qx = (K.realPerson && K.realPerson(0x3ad5a0, 'Quang Xích')) || new T.Group(); qx.position.set(1.15, SURF + 0.6, 0.1); root.add(qx); st.qa = qx.getObjectByName && qx.getObjectByName('UpperArmR');
  const lamp = new T.PointLight(0xffffff, 40, 30, 1.2); put(lamp, 0, 6, 9);
  const eye = 13.2, at = (d) => [p0.x + cx * d, p0.z + cz * d], a = at(eye), b = at(0);
  st.cam = { p: [a[0], y + 6.0, a[1]], l: [b[0], y + 5.3, b[1]], khobau: true }; st.camY = y + 6.0;
  K.ctx.freeCam = st.cam; K.setBeacon([]);
  st.api = { press, aim, KINDS, AMP, PERIOD };
  st.off = keys(st, K); stand(st, K);
}
function keys(st, K) {
  if (typeof window === 'undefined' || !window.addEventListener) return () => {};
  const kd = (e) => {
    if (st.over || (K.ctx.state && K.ctx.state.paused) || !/^(Space|Arrow(Up|Down|Left|Right))$/.test(e.code)) return;
    e.preventDefault(); e.stopPropagation(); if (e.code === 'Space' && !e.repeat) press(st.G);
  };
  window.addEventListener('keydown', kd, true); return () => window.removeEventListener('keydown', kd, true);
}
// Minh is on the boat: his body is lifted to the deck, the player itself waits on the ground behind the slice
function stand(st, K) {
  const pl = K.ctx.player, s = pl && pl.state; if (!s) return;
  const rx = Math.cos(st.ry), rz = -Math.sin(st.ry), x = st.p0.x - rx * 1.05, z = st.p0.z - rz * 1.05;
  if (Math.hypot(s.x - x, s.z - z) > 0.05 || s.heading !== st.ry) { try { pl.teleport(x, z, st.ry); } catch (e) { /* headless */ } }
  if (pl.group) { pl.group.position.y = st.y + SURF + 0.6 + st.boat.position.y - SURF; pl.group.rotation.y = st.ry; }
}
function onEv(st, K, e) {
  if (e === 'tho') snd(K, 700, 260, 0.2, 0.1, 'triangle');
  else if (e === 'hut') snd(K, 170, 80, 0.2, 0.14, 'sine');
  else if (e === 'het') {
    K.toast('Quang Xích: Hết giờ thuê thuyền rồi! Làm lại, lần này em ngắm cho kỹ vào.', 'Quang Xich: Boat time is up! Again, and aim properly this time.', '#ff9d5c');
    snd(K, 300, 110, 0.5, 0.16, 'triangle'); resetRound(st.G); fillItems(st, K);
  } else if (e === 'win') { st.over = true; if (st.off) st.off(); st.off = null; K.succeed(); }
  else if (e[0] === 'chap') { snd(K, 260, 130, 0.12, 0.16, 'square'); st.tilt = KINDS[e[1]].v < 4 ? 0.16 : 0.07; }
  else if (e[0] === 'len') {
    const q = KINDS[e[1]]; K.cue(q.vi, q.en, q.col, 0.9, 0.55); st.hop = 0.7;
    snd(K, 620, 990, 0.28, 0.15, 'triangle'); if (q.pts >= 200) snd(K, 990, 1480, 0.35, 0.13, 'triangle', 0.15);
    if (e[1] === 'dt') for (let i = 0; i < 4; i++) snd(K, i % 2 ? 1320 : 1050, i % 2 ? 1310 : 1040, 0.12, 0.08, 'square', 0.3 + i * 0.13);
    if (e[1] === 'ket') { st.shake = 0.5; snd(K, 90, 40, 0.4, 0.2, 'sawtooth'); }
    const T = K.THREE;
    for (let i = 0; i < 12; i++) {
      const m = new T.Mesh(st.dropG || (st.dropG = new T.SphereGeometry(0.09, 6, 5)), st.dropM || (st.dropM = new T.MeshBasicMaterial({ color: 0xd6f5ff })));
      m.position.set((Math.random() - 0.5) * 1.2, SURF, 0.6); st.root.add(m); st.drops.push({ m, v: [(Math.random() - 0.5) * 4, 2.5 + Math.random() * 3], t: 0.8 });
    }
  }
}
export function tick(h, st, def, K) {
  if (st.over || K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const G = st.G; st.time += h;
  if (K.ctx.freeCam !== st.cam) K.ctx.freeCam = st.cam;
  step(G, h);
  for (const e of G.ev.splice(0)) { onEv(st, K, e); if (st.over) return; }
  const heavy = G.hold && KINDS[G.hold.k].v < 4;
  st.tilt *= Math.max(0, 1 - 1.5 * h); st.hop = Math.max(0, st.hop - h); st.shake = Math.max(0, st.shake - h);
  st.boat.position.y = SURF + Math.sin(st.time * 1.6) * 0.06 - (heavy ? 0.14 : 0);
  st.boat.rotation.z = Math.sin(st.time * 1.1) * 0.02 - Math.sign(G.th) * (st.tilt + (heavy ? 0.05 + Math.sin(st.time * 24) * 0.012 : 0));
  const p = hookAt(G), mx = (p.x + PIV.x) / 2, my = (p.y + PIV.y) / 2;
  st.rope.position.set(mx, my, 0.35); st.rope.scale.y = G.len; st.rope.rotation.z = G.th;
  st.hook.position.set(p.x, p.y, 0.35); st.hook.rotation.z = G.th;
  for (const o of st.itemM) {
    o.m.visible = !o.it.got; o.m.position.set(o.it.x, o.it.y, o.it === G.hold ? 0.3 : 0);
    if (o.m.userData.ring) { o.m.userData.ring.material.emissiveIntensity = 0.6 + 0.4 * Math.sin(st.time * 14); }
  }
  for (const q of st.fish) { q.f.position.x += q.v * h; if (Math.abs(q.f.position.x) > 12) q.f.position.x = -Math.sign(q.v) * 12; q.f.rotation.y = q.v > 0 ? 0 : Math.PI; }
  for (const d of st.drops) { d.t -= h; d.v[1] -= 9 * h; d.m.position.x += d.v[0] * h; d.m.position.y += d.v[1] * h; if (d.t <= 0) st.root.remove(d.m); }
  st.drops = st.drops.filter((d) => d.t > 0);
  st.qx.position.y = st.boat.position.y + 0.6 + (st.hop > 0 ? Math.abs(Math.sin(st.time * 9)) * 0.35 : 0);
  if (st.qa) st.qa.rotation.x = st.hop > 0 ? -2.8 : heavy ? -1.4 + Math.sin(st.time * 12) * 0.2 : -0.2;
  st.cam.p[1] = st.camY + (st.shake > 0 ? (Math.random() - 0.5) * st.shake * 0.3 : 0);
  stand(st, K);
}
export function hud(st, def, en) {
  const G = st.G || { score: 0, left: ROUND }, n = G.score.toLocaleString(en ? 'en-US' : 'de-DE');
  return { prog: en ? n + '/1,000 points · ' + Math.ceil(G.left) + ' s' : n + '/1.000 điểm · ' + Math.ceil(G.left) + ' giây', bar: Math.min(1, G.score / GOAL) };
}
export function end(st, def, K) {
  st.over = true; if (st.off) st.off(); st.off = null;
  if (K.ctx.freeCam && K.ctx.freeCam.khobau) K.ctx.freeCam = null;
  if (st.root && st.root.parent) st.root.parent.remove(st.root);
  const pl = K.ctx.player, s = pl && pl.state;
  if (s && !s.dead && st.p0 && Math.hypot(s.x - st.p0.x, s.z - st.p0.z) < 6) { try { pl.teleport(st.back.x, st.back.z, st.back.h); } catch (e) { /* headless */ } }
  if (pl && pl.camera) pl.camera.snap = true;
}
export const troKhobau = { init, tick, hud, key: () => false, end };

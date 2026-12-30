// tro_dibao.js — ch5m22 "Đi bão": Bác Xa vô địch, dẫn đầu hội fan chạy bão quanh Phố Cổ.
// 8 nhóm fan (4 xe/nhóm) rải quanh góc Phố Cổ, vẫy cờ gõ nồi. Chạy gần (<16m) bấm Space
// bấm còi rủ → nhóm nổ máy chạy vây quanh Minh. Đâm mạnh rớt 2 xe,
// xe rớt thành nhóm đứng tại chỗ, rủ lại được. Đủ 20 xe thì về góc Phố Cổ. Rules thuần ở đầu, test được bằng node.
export const GOAL = 20;
export const PICK_R = 16;                 // mét — dưới này bấm Space rủ được
export const MILES = [5, 10, 15, 20];
export const SHOUTS = ['BÁC XA!', 'VÔ ĐỊCH!', 'BÃO THÔI!'];
export const SIZES = [4, 4, 4, 4, 4, 4, 4, 4];   // 8 nhóm, 32 xe — pool dư dả để rơi vài xe còn gom lại được
const SCOOT = [0xc0392b, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0x37474f];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- rules (no three.js, testable)
export function newGame() {
  return { convoy: 0, had: false, zeroed: false, mile: 0, ev: [], over: '' };
}
export function join(G, n) {
  if (G.over) return 0;
  const k = Math.max(0, Math.min(n, GOAL - G.convoy));
  if (k > 0) { G.convoy += k; G.had = true; G.zeroed = false; G.ev.push('join'); }
  return k;
}
function dropN(G, n, why) {
  const k = Math.min(n, G.convoy);
  if (k <= 0) return;
  G.convoy -= k; G.had = true;
  for (let i = 0; i < k; i++) G.ev.push(['drop', why]);
}
// h = dt; info: {crashed (bool 1 lần)}
export function step(G, h, info) {
  if (G.over) return;
  if (info.crashed) dropN(G, 2, 'crash');
  while (G.mile < MILES.length && G.convoy >= MILES[G.mile]) { G.ev.push('mile'); G.mile++; }
  if (G.convoy === 0 && G.had && !G.zeroed) { G.zeroed = true; G.ev.push('zero'); }
}

// ---------------------------------------------------------------- sound
let AC = null;
function snd(K, f0, f1, t, v, type) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), n + t);
    g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(0.001, n + t);
    o.connect(g); g.connect(AC.destination); o.start(n); o.stop(n + t);
  } catch (e) { /* no audio */ }
}
// còi xe máy "pim pim" — hai tiếng vuông ngắn
function horn(K) {
  if (typeof AudioContext === 'undefined' || (K.ctx.audio && K.ctx.audio.muted)) return;
  snd(K, 660, 640, 0.1, 0.2, 'square');
  setTimeout(() => snd(K, 660, 620, 0.12, 0.2, 'square'), 150);
}
// tiếng nồi gõ "clang" — to dần theo mỗi mốc xe
function clang(K, v) { snd(K, 1250, 320, 0.22, v, 'triangle'); snd(K, 2100, 700, 0.14, v * 0.5, 'triangle'); }

// ---------------------------------------------------------------- scene bits
// Cờ to của Minh: nửa xanh 0x0a4595, nửa đỏ đô 0xa0123c — không logo không huy hiệu.
function bigFlag(K) {
  const T = K.THREE, g = new T.Group();
  const pole = new T.Mesh(new T.CylinderGeometry(0.022, 0.03, 2.7, 6), new T.MeshLambertMaterial({ color: 0x9a7a4a }));
  pole.position.y = 1.35; g.add(pole);
  const halves = [];
  const mk = (col, cx, off) => {
    const geo = new T.PlaneGeometry(0.6, 0.75, 6, 2);
    const m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: col, side: T.DoubleSide }));
    m.position.set(cx, 2.25, 0); g.add(m);
    halves.push({ geo, base: geo.attributes.position.array.slice(), off });
  };
  mk(0x0a4595, 0.3, 0.3); mk(0xa0123c, 0.9, 0.9);
  return { g, halves };
}
// cờ nhỏ cầm tay cho fan / xe trong đoàn
function smallFlag(K, col) {
  const T = K.THREE, g = new T.Group();
  const pole = new T.Mesh(new T.CylinderGeometry(0.015, 0.018, 1.5, 5), new T.MeshLambertMaterial({ color: 0xb08a5a }));
  pole.position.y = 0.75; g.add(pole);
  const cloth = new T.Mesh(new T.PlaneGeometry(0.42, 0.28), new T.MeshLambertMaterial({ color: col, side: T.DoubleSide }));
  cloth.position.set(0.21, 1.32, 0); g.add(cloth);
  g.userData.cloth = cloth;
  return g;
}
// nồi nhôm gõ inh ỏi
function pot(K) {
  const T = K.THREE, g = new T.Group();
  const body = new T.Mesh(new T.CylinderGeometry(0.26, 0.21, 0.24, 10), new T.MeshLambertMaterial({ color: 0x9498a0 }));
  body.position.y = 0.12; g.add(body);
  const rim = new T.Mesh(new T.TorusGeometry(0.26, 0.025, 6, 14), new T.MeshLambertMaterial({ color: 0x6f737a }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.24; g.add(rim);
  return g;
}
// giấy màu bắn lên — InstancedMesh dùng chung geometry, 90 tờ
function confetti(K, n) {
  const T = K.THREE;
  const im = new T.InstancedMesh(new T.PlaneGeometry(0.13, 0.2), new T.MeshBasicMaterial({ side: T.DoubleSide }), n);
  im.instanceMatrix.setUsage(T.DynamicDrawUsage);
  im.frustumCulled = false;
  const cols = [0x0a4595, 0xa0123c, 0xffd166, 0x2e7d32, 0xf9a825, 0xffffff];
  const c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v3 = new T.Vector3(), one = new T.Vector3(1, 1, 1), zero = new T.Vector3(0, 0, 0);
  const data = [];
  for (let i = 0; i < n; i++) {
    c.setHex(cols[i % cols.length]); im.setColorAt(i, c);
    data.push({ p: new T.Vector3(), v: new T.Vector3(), t: 0, rx: Math.random() * 6, rz: Math.random() * 6, w: 3 + Math.random() * 5 });
    m4.compose(v3.set(0, -999, 0), q.identity(), zero); im.setMatrixAt(i, m4);
  }
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return {
    im,
    burst(x, y, z, k) {
      let put = 0;
      for (let i = 0; i < n && put < k; i++) {
        const d = data[i]; if (d.t > 0) continue;
        put++;
        d.p.set(x + (Math.random() - 0.5) * 1.5, y, z + (Math.random() - 0.5) * 1.5);
        d.v.set((Math.random() - 0.5) * 5, 3.5 + Math.random() * 4.5, (Math.random() - 0.5) * 5);
        d.t = 2.2 + Math.random() * 1.2;
      }
    },
    update(h) {
      let any = false;
      for (let i = 0; i < n; i++) {
        const d = data[i]; if (d.t <= 0) continue;
        any = true; d.t -= h;
        d.v.y -= 5.5 * h; d.p.addScaledVector(d.v, h);
        if (d.p.y < 0.05) { d.p.y = 0.05; d.v.set(0, 0, 0); }
        d.rx += d.w * h; d.rz += d.w * 0.7 * h;
        q.setFromEuler(e.set(d.rx, d.rx * 0.6, d.rz));
        const s = d.t <= 0 ? 0 : 1;
        m4.compose(d.p, q, s ? one : zero); im.setMatrixAt(i, m4);
        if (d.t <= 0) { m4.compose(v3.set(0, -999, 0), q.identity(), zero); im.setMatrixAt(i, m4); }
      }
      if (any) im.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- groups & convoy
function groundAt(K, x, z) { let y = 0; try { y = K.ctx.city.groundY(x, z) || 0; } catch (e) { /* headless */ } return y; }

// one fan group: 1–2 real people, a banging pot, hand flags, parked scooters as stand-ins
function makeGroup(K, st, x, z, n) {
  const T = K.THREE, y = groundAt(K, x, z);
  const grp = new T.Group(); grp.position.set(x, y, z);
  K.ctx.scene.add(grp); st.mine.push(grp);
  const g = { id: ++st.gid, x, z, y, n, wait: true, t: Math.random() * 6, clang: 1 + Math.random() * 3, grp, flags: [] };
  const np = n > 2 ? 2 : 1;
  for (let k = 0; k < np; k++) {
    const p = (K.realPerson && K.realPerson(0xd9342b, 'Hội fan')) || null;
    if (!p) continue;
    const a = Math.random() * 6.28;
    p.position.set(Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2);
    grp.add(p);
  }
  const pt = pot(K); pt.position.set(0.35, 0, 0.5); grp.add(pt);
  for (let k = 0; k < Math.min(n, 3); k++) {
    const f = smallFlag(K, k % 2 ? 0xd9342b : 0xf6d32d);
    const a = Math.random() * 6.28;
    f.position.set(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0);
    grp.add(f); g.flags.push(f);
  }
  // clone shares geometry/material with the templates — cheap stand-ins
  for (let k = 0; k < n; k++) {
    const s = st.protos[(g.id + k) % st.protos.length].clone();
    const a = Math.random() * 6.28, r = 1.9 + Math.random() * 1.2;
    s.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    s.rotation.y = Math.random() * 6.28;
    grp.add(s);
  }
  return g;
}
function removeGroup(K, st, gr) {
  const i = st.groups.indexOf(gr); if (i >= 0) st.groups.splice(i, 1);
  if (gr.grp && gr.grp.parent) gr.grp.parent.remove(gr.grp);
  const mi = st.mine.indexOf(gr.grp); if (mi >= 0) st.mine.splice(mi, 1);
}
// a convoy member that drops out becomes a wait-group right where it stood
function dropMember(K, st) {
  const f = st.foll.pop(); if (!f) return;
  const g = f.g, x = g.position.x, z = g.position.z;
  if (g.parent) g.parent.remove(g);
  const mi = st.mine.indexOf(g); if (mi >= 0) st.mine.splice(mi, 1);
  disposeDeep(K, st, g);
  st.groups.push(makeGroup(K, st, x, z, 1));
}
// dispose everything EXCEPT geometry/material shared with the scooter templates
function disposeDeep(K, st, g) {
  g.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    if (st.protoSet && (st.protoSet.has(o.geometry) || st.protoSet.has(o.material))) return;
    if (o.geometry) o.geometry.dispose();
    if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    if (o.skeleton && o.skeleton.dispose) { try { o.skeleton.dispose(); } catch (e) { /* fine */ } }
  });
}
// every member is a real rider with a flag: no empty scooters driving themselves
function addFollower(K, st, px, pz, py) {
  const i = st.foll.length;
  let g = null;
  if (K.biker) g = K.biker({ color: SCOOT[i % SCOOT.length], shirt: SCOOT[i % SCOOT.length], tpl: i % 3 });
  if (!g) g = st.protos[i % st.protos.length].clone();
  const f = smallFlag(K, i % 2 ? 0xa0123c : 0x0a4595);
  f.scale.setScalar(0.85); f.position.set(0.32, 0.55, -0.75); g.add(f);
  g.position.set(px, py, pz);
  K.ctx.scene.add(g); st.mine.push(g);
  st.foll.push({ g, flag: f, ...seat(i) });
}
// a storm, not a queue: bikes 0-5 ride beside and ahead of Minh where the camera
// sees them, the others fill rows of three close behind. back < 0 = ahead of him.
export function seat(i) {
  if (i < 6) return { back: -[1.5, 1.5, 5, 5, 8.5, 8.5][i], lat: (i % 2 ? 1 : -1) * [2.1, 2.1, 1.5, 1.5, 2.2, 2.2][i] };
  const k = i - 6, row = Math.floor(k / 3);
  return { back: 3.2 + row * 2.9 + (k % 3 === 1 ? 0.9 : 0), lat: (k % 3 - 1) * 1.7 };
}
// point on the trail `lat` metres to the side, at cumulative arc a0
function slotAt(st, a0, lat) {
  const P = st.pts, n = P.length;
  if (!n) return { x: 0, z: 0, h: 0 };
  let i;
  if (a0 <= P[0].a) i = 0;
  else {
    let lo = 0, hi = n - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (P[mid].a < a0) lo = mid + 1; else hi = mid; }
    i = lo;
  }
  const b = P[i], a2 = P[Math.max(0, i - 1)];
  let x = b.x, z = b.z;
  const dx = b.x - a2.x, dz = b.z - a2.z;
  if (i > 0 && b.a > a2.a) {
    const t = clamp((a0 - a2.a) / (b.a - a2.a), 0, 1);
    x = a2.x + dx * t; z = a2.z + dz * t;
  }
  const L = Math.hypot(dx, dz) || 1;
  return { x: x + (-dz / L) * lat, z: z + (dx / L) * lat, h: Math.atan2(dx, dz) };
}
function moveFollowers(K, st, h, s) {
  // the escort ahead turns a little later than Minh, so it sweeps instead of snapping
  let dh = (s.heading || 0) - (st.hd ?? (s.heading || 0)); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  st.hd = (st.hd ?? (s.heading || 0)) + dh * Math.min(1, 4 * h);
  const n = st.foll.length; if (!n) return;
  const win = st.winning;
  for (let i = 0; i < n; i++) {
    const f = st.foll[i], g = f.g;
    let tx, tz, th;
    if (win) {                                        // victory: ring around Minh at the corner
      const a = i * 2.399963, r = 5.5 + (i % 3) * 1.8;
      tx = st.homeP.x + Math.cos(a) * r; tz = st.homeP.z + Math.sin(a) * r; th = a + Math.PI / 2;
    } else {
      if (f.back < 0) {
        const fx = Math.sin(st.hd), fz = Math.cos(st.hd);
        tx = s.x - fx * f.back + fz * f.lat; tz = s.z - fz * f.back - fx * f.lat; th = st.hd;
      } else { const p = slotAt(st, st.arc - f.back, f.lat); tx = p.x; tz = p.z; th = p.h; }
    }
    const dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz);
    const v = win ? clamp(1 + d * 1.7, 1, 7) : clamp(d * 4, 1, 30);   // must outrun Minh at 80 km/h
    if (!win && d > 60) { g.position.x = tx; g.position.z = tz; }   // left far behind (a lift, a jump): catch up at once
    else if (d > 0.2) { const k2 = Math.min(1, (v * h) / d); g.position.x += dx * k2; g.position.z += dz * k2; }
    const want = d > 0.35 ? Math.atan2(dx, dz) : th;
    let da = want - g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da));
    g.rotation.y += da * Math.min(1, 5 * h);
    const y = groundAt(K, g.position.x, g.position.z);
    g.position.y += (y - g.position.y) * Math.min(1, 8 * h);
    if (f.flag && f.flag.userData.cloth) f.flag.userData.cloth.rotation.y = Math.sin(st.time * 7 + i) * 0.55;
  }
}
function groupsTick(K, st, h, s) {
  for (const gr of st.groups) {
    gr.t += h;
    for (let k = 0; k < gr.flags.length; k++) {
      const c = gr.flags[k].userData.cloth; if (c) c.rotation.y = Math.sin(gr.t * 6.5 + k * 2.1) * 0.6;
    }
    const d = Math.hypot(gr.x - s.x, gr.z - s.z);
    gr.clang -= h;
    if (gr.clang <= 0) { gr.clang = 2.5 + Math.random() * 4; if (d < 55) clang(K, 0.14 * clamp(1 - d / 55, 0.15, 1)); }
  }
}
// Minh's big flag rides the scooter (or his hand on foot); cloth waves vertex by vertex
function flagTick(K, st, h, s) {
  const g = st.flagG; if (!g) return;
  const onV = !s.onFoot && s.vehicle;
  const hd = s.heading || 0, fx = Math.sin(hd), fz = Math.cos(hd);
  const y = groundAt(K, s.x, s.z);
  if (onV) { g.position.set(s.x - fx * 1.05, y + 0.25, s.z - fz * 1.05); g.scale.setScalar(1); }
  else { g.position.set(s.x + fz * 0.55, y + 0.8, s.z - fx * 0.55); g.scale.setScalar(0.72); }
  g.rotation.y = hd + Math.sin(st.time * 2.2) * 0.06;
  const t = st.time;
  for (const half of st.flagH) {
    const pos = half.geo.attributes.position, base = half.base;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3];
      pos.array[i * 3 + 2] = Math.sin(x * 6 + t * 9) * 0.11 * clamp((x + half.off) / 1.2, 0, 1);
    }
    pos.needsUpdate = true;
  }
}
// floating shout circling the point it was raised at, rising, gone after ~3s
function shout(st, K, text, cx, cz) {
  const spr = K.tag && K.tag(text); if (!spr) return;
  const y = groundAt(K, cx, cz) + 2.3;
  spr.position.set(cx, y, cz);
  K.ctx.scene.add(spr); st.mine.push(spr);
  st.tags.push({ spr, cx, cz, y, t: 0, a: Math.random() * 6.28 });
}
function tagsTick(st, h) {
  for (let i = st.tags.length - 1; i >= 0; i--) {
    const g = st.tags[i]; g.t += h; g.a += h * 1.7; g.y += h * 0.5;
    g.spr.position.set(g.cx + Math.cos(g.a) * 2.1, g.y, g.cz + Math.sin(g.a) * 2.1);
    if (g.t > 3.2) {
      if (g.spr.parent) g.spr.parent.remove(g.spr);
      const mi = st.mine.indexOf(g.spr); if (mi >= 0) st.mine.splice(mi, 1);
      st.tags.splice(i, 1);
    }
  }
}
// map flag: nearest fan group; once the convoy is full — home to the Old Quarter corner
function beaconTick(K, st, s) {
  let target = null, bd = 1e9;
  for (const gr of st.groups) { const d = Math.hypot(gr.x - s.x, gr.z - s.z); if (d < bd) { bd = d; target = gr; } }
  let key, info;
  // full convoy: home beats any leftover fan group (the pool has spare bikes,
  // so `target` would otherwise never go null and the home beacon never show)
  if (st.G.convoy >= GOAL) { key = 'home'; info = [{ x: st.homeP.x, z: st.homeP.z, h: 14, label: 'Về Phố Cổ' }]; }
  else if (target) { key = 'g' + target.id; info = [{ x: target.x, z: target.z, h: 10, label: 'Nhóm fan' }]; }
  else { key = ''; info = []; }
  if (key !== st.bkey) { st.bkey = key; K.setBeacon(info); }
}
function onEv(e, st, K, s) {
  if (e === 'zero') {
    K.toast('Hội fan: Chạy gì mà rơi hết cả đoàn! Quay lại gom tiếp!', 'Fan club: Lost the whole convoy! Round back up!', '#ffb347');
    clang(K, 0.1);
  } else if (e === 'mile') {
    const m = st.G.mile;
    st.conf.burst(s.x, groundAt(K, s.x, s.z) + 2.2, s.z, 24 + m * 6);
    clang(K, 0.1 + m * 0.05);
  } else if (e[0] === 'drop') {
    dropMember(K, st);
    st.lastDrop = e[1];   // debug: why the tail left (stretch/crash/idle)
    clang(K, 0.16);
  }
}

// ---------------------------------------------------------------- hooks
export function init(st, def, spot, K) {
  st.mine = []; st.G = newGame(); st.over = false; st.time = 0;
  st.groups = []; st.foll = []; st.pts = []; st.arc = 0; st.tags = []; st.gid = 0;
  st.winning = false; st.winT = 0; st.lastImpT = -1; st.bkey = ''; st.shoutT = 0; st.burstT = 0;
  st.homeP = { x: spot.x, z: spot.z };
  // công an không phạt — đi bão là lễ hội (cleanupMission tự trả heatCap về 3)
  const pol = K.ctx && K.ctx.police;
  if (pol) { pol.heatCap = 0; if (pol.clear) pol.clear(); }
  // scooter templates (shared geometry) + the do-not-dispose set
  st.protos = SCOOT.slice(0, 4).map((c) => K.makeParkedScooter(c));
  st.protoSet = new Set();
  for (const p of st.protos) p.traverse((o) => { if (o.isMesh) { st.protoSet.add(o.geometry); st.protoSet.add(o.material); } });
  const bf = bigFlag(K); st.flagG = bf.g; st.flagH = bf.halves;
  K.ctx.scene.add(bf.g); st.mine.push(bf.g);
  st.conf = confetti(K, 90); K.ctx.scene.add(st.conf.im); st.mine.push(st.conf.im);
  // fan groups: #0 near the corner, the rest scattered 40–180m around it
  const sizes = (def.params && def.params.sizes) || SIZES;
  const a0 = Math.random() * 6.28;
  // snap a point to the nearest road edge: a group tucked inside a city block
  // can be walled off from the street — fans always gather kerbside instead
  const roadSnap = (x, z) => {
    const R = K.ctx.city && K.ctx.city.roads;
    if (!R || !R.edges || !R.nodes) return null;
    let bx = x, bz = z, bd = 1e9;
    for (const e of R.edges) {
      const A = R.nodes[e.a], B = R.nodes[e.b];
      const dx = B.x - A.x, dz = B.z - A.z;
      const t = Math.max(0, Math.min(1, ((x - A.x) * dx + (z - A.z) * dz) / (dx * dx + dz * dz || 1)));
      const qx = A.x + dx * t, qz = A.z + dz * t;
      const d = Math.hypot(qx - x, qz - z);
      if (d < bd) { bd = d; bx = qx; bz = qz; }
    }
    return { x: bx, z: bz, d: bd };
  };
  for (let i = 0; i < sizes.length; i++) {
    let x, z;
    if (i === 0) { x = spot.x + Math.cos(a0) * 20; z = spot.z + Math.sin(a0) * 20; }
    else { const a = Math.random() * 6.28, r = 40 + Math.random() * 140; x = spot.x + Math.cos(a) * r; z = spot.z + Math.sin(a) * r; }
    if (i > 0) { const rs = roadSnap(x, z); if (rs) { x = rs.x; z = rs.z; } }   // always: a walled-off group is an unwinnable pickup
    const cs = K.clearSpot && K.clearSpot(x, z, 3, 30);
    if (cs) { x = cs.x; z = cs.z; }
    else { const dp = K.dryPoint && K.dryPoint(x, z); if (dp) { x = dp.x; z = dp.z; } else continue; }
    st.groups.push(makeGroup(K, st, x, z, sizes[i]));
  }
  st.bkey = st.groups.length ? 'g' + st.groups[0].id : '';
  K.setBeacon(st.groups.length ? [{ x: st.groups[0].x, z: st.groups[0].z, h: 10, label: 'Nhóm fan' }] : []);
}
export function tick(h, st, def, K) {
  if (st.over) return;
  if (K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const s = K.ctx.player && K.ctx.player.state; if (!s) return;
  st.time += h;
  // hard crash: ctx.state.impact (gig.js pattern), dedupe by t
  let crashed = false;
  const gs = K.ctx.state, imp = gs && gs.impact;
  if (imp && imp.t !== st.lastImpT) {
    st.lastImpT = imp.t;
    if (imp.speed > 7) {   // "hard crash" only (>=25km/h): light scrapes keep the tail
      crashed = true;
      // debug: what did we hit, how hard, and how far from the nearest fan group
      let bd = 1e9;
      for (const g of st.groups) { const d = Math.hypot(g.x - imp.x, g.z - imp.z); if (d < bd) bd = d; }
      st.lastImp = [imp.kind || '?', +imp.speed.toFixed(1), Math.round(bd)];
    }
  }
  // trail: a point every 0.7m ridden — the convoy snakes along it
  const lp = st.pts[st.pts.length - 1];
  if (!lp) st.pts.push({ x: s.x, z: s.z, a: 0 });
  else {
    const d = Math.hypot(s.x - lp.x, s.z - lp.z);
    if (d > 0.7) { st.arc += d; st.pts.push({ x: s.x, z: s.z, a: st.arc }); if (st.pts.length > 900) st.pts.shift(); }
  }
  step(st.G, h, { crashed });
  for (const e of st.G.ev.splice(0)) onEv(e, st, K, s);
  if (st.over) return;
  moveFollowers(K, st, h, s);
  groupsTick(K, st, h, s);
  flagTick(K, st, h, s);
  st.conf.update(h);
  tagsTick(st, h);
  beaconTick(K, st, s);
  // win: 20 bikes AND back at the Old Quarter corner — the convoy rings round Minh
  if (!st.winning && st.G.convoy >= GOAL && Math.hypot(s.x - st.homeP.x, s.z - st.homeP.z) < 24) {
    st.winning = true; st.winT = 0; st.G.over = 'goal';
    horn(K); clang(K, 0.3);
    st.conf.burst(s.x, groundAt(K, s.x, s.z) + 2.5, s.z, 60);
  }
  if (st.winning) {
    st.winT += h;
    st.shoutT -= h; st.burstT -= h;
    if (st.shoutT <= 0) { st.shoutT = 0.9; shout(st, K, SHOUTS[(Math.random() * SHOUTS.length) | 0], st.homeP.x, st.homeP.z); }
    if (st.burstT <= 0) { st.burstT = 0.7; st.conf.burst(st.homeP.x + (Math.random() - 0.5) * 8, groundAt(K, st.homeP.x, st.homeP.z) + 3, st.homeP.z + (Math.random() - 0.5) * 8, 26); }
    if (st.winT > 4.6) { st.over = true; K.succeed(); }
  }
}
export function key(e, st, def, K) {
  if (!e || e.repeat || e.code !== 'Space') return false;
  if (st.over || st.winning) return false;
  const s = K.ctx.player && K.ctx.player.state; if (!s) return false;
  let best = null, bd = PICK_R;
  for (const gr of st.groups) { const d = Math.hypot(gr.x - s.x, gr.z - s.z); if (d < bd) { bd = d; best = gr; } }
  if (!best) return false;                       // xa nhóm fan: Space vẫn là phanh như thường
  horn(K);
  const k = join(st.G, best.n);
  const gy = groundAt(K, best.x, best.z);
  if (k > 0) {
    for (let i = 0; i < k; i++) addFollower(K, st, best.x, best.z, gy);
    if (k >= best.n) removeGroup(K, st, best); else best.n -= k;
    for (const t of SHOUTS) shout(st, K, t, best.x, best.z);
    st.conf.burst(best.x, gy + 1.6, best.z, 22);
    snd(K, 70, 190, 0.5, 0.16, 'sawtooth');      // nhóm nổ máy nối đuôi
  } else {
    // đoàn đủ 20 rồi: hội fan cổ vũ rồi tự vui tiếp
    st.conf.burst(best.x, gy + 1.6, best.z, 16);
    removeGroup(K, st, best);
  }
  return true;
}
export function hud(st, def, en) {
  const G = st.G || { convoy: 0 };
  return en
    ? { prog: 'Convoy ' + G.convoy + '/' + GOAL + ' bikes', bar: G.convoy / GOAL }
    : { prog: 'Đoàn ' + G.convoy + '/' + GOAL + ' xe', bar: G.convoy / GOAL };
}
export function end(st, def, K) {
  st.over = true;
  K.setBeacon([]);   // like the other tro_* addons: no stray flag left on the map after the mission
  for (const m of st.mine || []) if (m && m.parent) m.parent.remove(m);
  st.mine = []; st.foll = []; st.groups = []; st.tags = []; st.protos = []; st.protoSet = null;
  st.flagG = null; st.flagH = null; st.conf = null;
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDibao = { init, tick, hud, key, end };
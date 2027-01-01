// tro_dibao.js — ch5m22 "Đi bão": Việt Nam thắng Thái Lan 2-1, cả phố đi bão.
// Ba chặng: (0) gom 20 xe — Space bấm còi rủ nhóm fan, đâm mạnh rớt 2 xe;
// (1) một vòng Hồ Gươm theo checkpoint đường thật; (2) chuyển hướng + một vòng
// Hồ Tây; (3) màn kết tại điểm cuối: màn hình lớn, pháo hoa, vòng quanh máy quay.
// Rules thuần ở đầu, test được bằng node.
import { cam, tha } from './cam_do.js';
import { garlands, banners, tayDecor, streetLights, startDecor, manChieuFrame } from './hinh_m22.js';
export const GOAL = 20;
export const PICK_R = 16;                 // mét — dưới này bấm Space rủ được
export const MILES = [5, 10, 15, 20];
export const SHOUTS = ['VIỆT NAM', 'VÔ ĐỊCH', 'HAI MỘT', 'ĐI BÃO THÔI'];   // đúng danh sách tiếng hô VIEC
export const SIZES = [4, 4, 4, 4, 4, 4, 4, 4];   // 8 nhóm, 32 xe — pool dư dả để rơi vài xe còn gom lại được
export const OBJ0 = 'Chạy gần nhóm fan thì bấm Space để bấm còi rủ họ theo. Gom đủ 20 xe.';
export const OBJ1 = 'Dẫn đoàn đi bão một vòng Hồ Gươm, theo lá cờ trên bản đồ.';
export const OBJ2 = 'Lên Hồ Tây, bão thêm một vòng nữa!';
const OBJ0E = 'Roll up near a fan group and press Space to honk them in. Gather 20 bikes.';
const OBJ1E = 'Parade one lap of Hoan Kiem Lake — follow the flag on the map.';
const OBJ2E = 'To West Lake — one more victory lap!';
const CP_R = 30;                          // bán kính checkpoint (m) — rộng ("đi chệch chút vẫn tính"), không đồng hồ, không thất bại
const RED = 0xda251d;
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
// h = dt; info: {crashed (bool 1 lần)} — chỉ chặng 0 mới rớt xe khi đâm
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
// tiếng nồi gõ "clang"
function clang(K, v) { snd(K, 1250, 320, 0.22, v, 'triangle'); snd(K, 2100, 700, 0.14, v * 0.5, 'triangle'); }
// trống đội hình "bum — bhum"
function drum(K) {
  snd(K, 120, 55, 0.16, 0.28, 'sine');
  setTimeout(() => snd(K, 95, 48, 0.15, 0.2, 'sine'), 170);
}

// ---------------------------------------------------------------- cờ Việt Nam (dùng chung một texture)
// Nền đỏ #da251d, sao vàng 5 cánh chính giữa, một cánh hướng lên. Tỷ lệ 3:2.
// Mặt sau soi gương nhưng sao đối xứng nên nhìn vẫn đúng — không chữ, không logo.
let VNTEX = null, STARTX = null;
const SHARED = new Set();   // texture dùng chung giữa các lượt chơi — không dispose
function vnTex(T) {
  if (VNTEX || typeof document === 'undefined') return VNTEX;
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 171;
  const q = cv.getContext('2d');
  q.fillStyle = '#da251d'; q.fillRect(0, 0, 256, 171);
  q.fillStyle = '#ffff00'; q.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 20 : 52;
    const x = 128 + Math.cos(a) * r, y = 85.5 + Math.sin(a) * r;
    i ? q.lineTo(x, y) : q.moveTo(x, y);
  }
  q.closePath(); q.fill();
  VNTEX = new T.CanvasTexture(cv); VNTEX.colorSpace = T.SRGBColorSpace;
  SHARED.add(VNTEX);
  return VNTEX;
}
// sao vàng dán má — texture chung cho band + facestar
function starTex(T) {
  if (STARTX || typeof document === 'undefined') return STARTX;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const q = cv.getContext('2d');
  q.fillStyle = '#ffff00'; q.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 11 : 29;
    const x = 32 + Math.cos(a) * r, y = 32 + Math.sin(a) * r;
    i ? q.lineTo(x, y) : q.moveTo(x, y);
  }
  q.closePath(); q.fill();
  STARTX = new T.CanvasTexture(cv); STARTX.colorSpace = T.SRGBColorSpace;
  SHARED.add(STARTX);
  return STARTX;
}
// băng đô đỏ + sao vàng dán má cho người cưỡi xe trong đoàn (xương Head, scale 100)
function attachFan(T, g) {
  const head = g.getObjectByName ? g.getObjectByName('Head') : null;
  if (!head) return;
  const gear = new T.Group(); gear.scale.setScalar(0.01);
  const band = new T.Mesh(new T.TorusGeometry(0.165, 0.026, 6, 18), new T.MeshLambertMaterial({ color: RED }));
  band.rotation.x = Math.PI / 2; band.position.y = 0.115; gear.add(band);
  const tex = starTex(T);
  if (tex) for (const sx of [-1, 1]) {
    const st = new T.Mesh(new T.PlaneGeometry(0.05, 0.05),
      new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false }));
    st.position.set(sx * 0.07, 0.045, 0.135); st.rotation.y = -sx * 0.4;
    gear.add(st);
  }
  head.add(gear);
}

// ---------------------------------------------------------------- scene bits
// Cờ to của Minh: cán dài, một lá cờ VN vẫy theo đỉnh
function bigFlag(K) {
  const T = K.THREE, g = new T.Group();
  const pole = new T.Mesh(new T.CylinderGeometry(0.022, 0.03, 2.7, 6), new T.MeshLambertMaterial({ color: 0x9a7a4a }));
  pole.position.y = 1.35; g.add(pole);
  const geo = new T.PlaneGeometry(1.2, 0.8, 8, 3);
  geo.translate(0.6, 0, 0);   // gốc đặt ở mép cán
  const cloth = new T.Mesh(geo, new T.MeshLambertMaterial({ map: vnTex(T), side: T.DoubleSide }));
  cloth.position.set(0.03, 2.25, 0); g.add(cloth);
  return { g, cloths: [{ geo, base: geo.attributes.position.array.slice(), off: 0 }] };
}
// cờ nhỏ cầm tay cho fan / xe trong đoàn — luôn treo cao, không kéo dưới đất
function smallFlag(K) {
  const T = K.THREE, g = new T.Group();
  const pole = new T.Mesh(new T.CylinderGeometry(0.015, 0.018, 1.5, 5), new T.MeshLambertMaterial({ color: 0xb08a5a }));
  pole.position.y = 0.75; g.add(pole);
  const geo = new T.PlaneGeometry(0.45, 0.3);
  geo.translate(0.225, 0, 0);
  const cloth = new T.Mesh(geo, new T.MeshLambertMaterial({ map: vnTex(T), side: T.DoubleSide }));
  cloth.position.set(0.02, 1.32, 0); g.add(cloth);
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
// hệ hạt InstancedMesh dùng chung: giấy màu rơi (confetti) hay pháo hoa tự sáng (additive)
function partSys(K, n, o) {
  const T = K.THREE;
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  if (o.add) { mat.blending = T.AdditiveBlending; mat.depthWrite = false; }
  const im = new T.InstancedMesh(new T.PlaneGeometry(o.w, o.h), mat, n);
  im.instanceMatrix.setUsage(T.DynamicDrawUsage);
  im.frustumCulled = false;
  const c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v3 = new T.Vector3(), one = new T.Vector3(1, 1, 1), zero = new T.Vector3(0, 0, 0);
  const data = [];
  for (let i = 0; i < n; i++) {
    c.setHex(o.cols[i % o.cols.length]); im.setColorAt(i, c);
    data.push({ p: new T.Vector3(), v: new T.Vector3(), t: 0, rx: Math.random() * 6, rz: Math.random() * 6, w: 3 + Math.random() * 5, life: 1 });
    m4.compose(v3.set(0, -999, 0), q.identity(), zero); im.setMatrixAt(i, m4);
  }
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  return {
    im,
    burst(x, y, z, k, spd) {
      let put = 0;
      for (let i = 0; i < n && put < k; i++) {
        const d = data[i]; if (d.t > 0) continue;
        put++;
        d.p.set(x + (Math.random() - 0.5) * 1.5, y, z + (Math.random() - 0.5) * 1.5);
        if (o.add) {   // pháo hoa: văng đều mọi hướng, chậm lại rồi rơi
          const a = Math.random() * 6.28, b = Math.acos(2 * Math.random() - 1), s = (spd || 10) * (0.55 + Math.random() * 0.6);
          d.v.set(Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s * 0.7 + 3, Math.sin(b) * Math.sin(a) * s);
        } else d.v.set((Math.random() - 0.5) * 5, 3.5 + Math.random() * 4.5, (Math.random() - 0.5) * 5);
        d.life = o.life[0] + Math.random() * (o.life[1] - o.life[0]);
        d.t = d.life;
      }
    },
    update(h) {
      let any = false;
      for (let i = 0; i < n; i++) {
        const d = data[i]; if (d.t <= 0) continue;
        any = true; d.t -= h;
        d.v.y -= o.grav * h;
        if (o.add) d.v.multiplyScalar(1 - 0.9 * h);
        d.p.addScaledVector(d.v, h);
        if (o.floor && d.p.y < 0.05) { d.p.y = 0.05; d.v.set(0, 0, 0); }
        d.rx += d.w * h; d.rz += d.w * 0.7 * h;
        q.setFromEuler(e.set(d.rx, d.rx * 0.6, d.rz));
        const s = d.t <= 0 ? 0 : (o.add ? clamp(d.t / d.life, 0.2, 1) : 1);
        m4.compose(d.p, q, s ? one : zero); im.setMatrixAt(i, m4);
        if (d.t <= 0) { m4.compose(v3.set(0, -999, 0), q.identity(), zero); im.setMatrixAt(i, m4); }
      }
      if (any) im.instanceMatrix.needsUpdate = true;
    },
  };
}
// ---------------------------------------------------------------- vòng hồ theo đường thật
// Vòng = các nút đường thuộc ring gần hồ nhất, sắp theo góc quanh tâm hồ,
// điểm đầu gần anchor nhất (người chơi tới từ phía đó). Không arcs tự vẽ.
function circuit(K, lake, anchor) {
  const city = K.ctx.city || {}, R = city.roads || null;
  let ring = null, bd = 1e9;
  for (const r of (R && R.rings) || []) {
    if (!r || r.x == null || r.r == null) continue;
    const d = Math.hypot(r.x - lake.x, r.z - lake.z);
    if (d < bd) { bd = d; ring = r; }
  }
  let pts = [];
  if (ring && R && R.nodes) for (const n of R.nodes) {
    if (!n || typeof n.x !== 'number') continue;
    const d = Math.hypot(n.x - ring.x, n.z - ring.z);
    if (Math.abs(d - ring.r) <= 40) pts.push({ x: n.x, z: n.z });
  }
  pts.sort((p, q) => Math.atan2(p.z - lake.z, p.x - lake.x) - Math.atan2(q.z - lake.z, q.x - lake.x));
  const out = [];
  for (const p of pts) {
    let ok = true;
    for (const q of out) if (Math.hypot(p.x - q.x, p.z - q.z) < 45) { ok = false; break; }
    if (ok) out.push(p);
  }
  if (out.length < 8) {   // dự phòng: ellipse quanh hồ (hiếm khi cần — đường thật luôn có ring)
    out.length = 0;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      out.push({ x: lake.x + Math.cos(a) * (lake.rx + 60), z: lake.z + Math.sin(a) * (lake.rz + 60) });
    }
  }
  let bi = 0, best = 1e9;
  for (let i = 0; i < out.length; i++) {
    const d = anchor ? Math.hypot(anchor.x - out[i].x, anchor.z - out[i].z) : i;
    if (d < best) { best = d; bi = i; }
  }
  return out.slice(bi).concat(out.slice(0, bi));
}
// Thu bớt cung vòng hồ: giữ đoạn liên tục từ cp[0] phủ tối đa `max` radian quanh tâm hồ.
// Vòng đủ Hồ Gươm ~1.6km — kể cả chạy 70km/h vẫn quá mục tiêu 40–70s (VIEC §3), nên
// thu còn ~2/3 vòng; vẫn nhìn ra là một vòng hồ, và ghi rõ trong báo cáo.
function trimArc(pts, lake, max) {
  if (!pts || pts.length < 10) return pts;
  const ang = (p) => Math.atan2(p.z - lake.z, p.x - lake.x);
  const a0 = ang(pts[0]);
  let d1 = ang(pts[1]) - a0;
  while (d1 > Math.PI) d1 -= 2 * Math.PI;
  while (d1 < -Math.PI) d1 += 2 * Math.PI;
  const dir = d1 >= 0 ? 1 : -1;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    let d = ang(pts[i]) - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const along = dir * d;
    if (along < -0.05 || along > max) break;
    out.push(pts[i]);
  }
  return out.length >= 10 ? out : pts;
}

// ---------------------------------------------------------------- cờ trang trí (InstancedMesh — 2 draw call cho cả trăm lá)
// Gắn lên tường phố Cổ, cột đèn bờ hồ Gươm, cột điện; ruy cờ vắt ngang phố;
// cột cờ tự dựng quanh Hồ Tây + dọc tuyến chuyển từ Phố Cổ ra hồ.
function flagDecor(K, st, spot, tayP) {
  const T = K.THREE, city = K.ctx.city || {};
  const pts = [];    // {x,y,z,ry,s} — cloth
  const poles = [];  // {x,z} — cột tự dựng
  const faces = city.oqFaces || [];
  // cờ treo tường: mỗi face một lá, lệch ngẫu nhiên theo chiều rộng
  for (let i = 0; i < faces.length && pts.length < 130; i += 2) {
    const f = faces[i]; if (!f || f.x == null) continue;
    pts.push({ x: f.x + (Math.random() - 0.5) * (f.w || 8) * 0.5, y: Math.min(5.5, (f.h || 6) * 0.62), z: f.z + (f.fs || 1) * 0.25, ry: (f.fs || 1) > 0 ? 0 : Math.PI, s: 1 });
  }
  // ruy cờ vắt ngang phố: cặp mặt tiền đối diện nhau, khoảng cách 7–18m
  let strings = 0;
  for (let i = 0; i < faces.length && strings < 18; i++) {
    const A = faces[i]; if (!A || A.fs !== 1) continue;
    for (let j = 0; j < faces.length; j++) {
      const B = faces[j]; if (!B || B.fs !== -1) continue;
      const dz = B.z - A.z;
      if (Math.abs(B.x - A.x) < 5 && dz > 7 && dz < 18) {
        strings++;
        const z0 = A.z + 0.4, z1 = B.z - 0.4;
        for (let k = 1; k < 5; k++) {
          const t = k / 5;
          pts.push({ x: A.x, y: 5.6 - Math.sin(t * Math.PI) * 0.9, z: z0 + (z1 - z0) * t, ry: 0, s: 0.55 });
        }
        break;
      }
    }
  }
  // cột đèn bờ hồ Gươm + cột điện trong phố
  let wpN = 0;
  for (const p of city.lightsPoles || []) {
    if (!p || p.x == null) continue;
    if (Math.hypot(p.x, p.z) < 300) pts.push({ x: p.x, y: 4.1, z: p.z, ry: Math.atan2(p.x, p.z), s: 0.9 });
    else if (p.wp && wpN++ % 3 === 0) pts.push({ x: p.x, y: 4.6, z: p.z, ry: Math.random() * 6.28, s: 0.85 });
  }
  // cột cờ quanh Hồ Tây (bờ hồ không có sẵn cột đèn đủ dày)
  const ring = (lx, lz, rx, rz, n, a0) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + a0;
      let x = lx + Math.cos(a) * (rx + 15), z = lz + Math.sin(a) * (rz + 15);
      const dp = K.dryPoint && K.dryPoint(x, z); if (dp) { x = dp.x; z = dp.z; }
      poles.push({ x, z });
      pts.push({ x, y: 4.35, z, ry: a + Math.PI / 2, s: 1 });
    }
  };
  if (tayP) ring(tayP.x, tayP.z, tayP.rx || 400, tayP.rz || 330, 24, 0.13);
  // dọc tuyến chuyển Phố Cổ → Hồ Gươm: cột cờ mỗi ~60m
  if (st.circ0) {
    const c0 = st.circ0[0];
    for (let k = 1; k <= 8; k++) {
      const t = k / 9;
      let x = spot.x + (c0.x - spot.x) * t, z = spot.z + (c0.z - spot.z) * t;
      const dp = K.dryPoint && K.dryPoint(x, z); if (dp) { x = dp.x; z = dp.z; }
      poles.push({ x, z });
      pts.push({ x, y: 4.35, z, ry: Math.random() * 6.28, s: 0.95 });
    }
  }
  if (!pts.length) return;
  const cloth = new T.InstancedMesh(new T.PlaneGeometry(0.9, 0.6), new T.MeshLambertMaterial({ map: vnTex(T), side: T.DoubleSide }), pts.length);
  cloth.geometry.translate(0.45, 0, 0);   // treo từ mép trái
  cloth.frustumCulled = false;
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3();
  pts.forEach((p, i) => {
    q.setFromEuler(e.set(0, p.ry, (Math.random() - 0.5) * 0.3));
    m4.compose(v.set(p.x, p.y, p.z), q, one.setScalar(p.s || 1));
    cloth.setMatrixAt(i, m4);
  });
  cloth.instanceMatrix.needsUpdate = true;
  K.ctx.scene.add(cloth); st.mine.push(cloth); st.decor = [cloth];
  if (poles.length) {
    const pim = new T.InstancedMesh(new T.CylinderGeometry(0.05, 0.07, 5, 6), new T.MeshLambertMaterial({ color: 0x8a8f98 }), poles.length);
    pim.frustumCulled = false;
    poles.forEach((p, i) => {
      q.identity();
      m4.compose(v.set(p.x, groundAt(K, p.x, p.z) + 2.5, p.z), q, one.set(1, 1, 1));
      pim.setMatrixAt(i, m4);
    });
    pim.instanceMatrix.needsUpdate = true;
    K.ctx.scene.add(pim); st.mine.push(pim); st.decor.push(pim);
  }
}

// ---------------------------------------------------------------- đám đông (~30 người thật, tối đa)
function groundAt(K, x, z) { let y = 0; try { y = K.ctx.city.groundY(x, z) || 0; } catch (e) { /* headless */ } return y; }
function crowdPerson(K, st, x, z, shirt, flag) {
  const p = (K.realPerson && K.realPerson(shirt, 'Dân đỏ')) || null;
  if (!p) return null;
  const y = groundAt(K, x, z);
  p.position.set(x, y, z);
  K.ctx.scene.add(p); st.mine.push(p); st.noDisp.add(p);
  const c = { g: p, ph: Math.random() * 6.28, base: y, flag: null };
  if (flag) {
    const f = smallFlag(K); f.scale.setScalar(0.9);
    if (!cam(p, f, { tay: 'P', diem: [0, 0.25, 0] })) { f.position.set(0.32, 0, 0.15); p.add(f); }   // fist on the pole
    c.flag = f;
  }
  st.crowd.push(c);
  return c;
}
// cluster 3–5 người sát lề, có người vẫy cờ
function placeCluster(K, st, cx, cz, n, withFlag) {
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.28, r = 1.2 + Math.random() * 2.4;
    let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    const dp = K.dryPoint && K.dryPoint(x, z); if (dp) { x = dp.x; z = dp.z; }
    const cs = K.clearSpot && K.clearSpot(x, z, 0.8, 8); if (cs) { x = cs.x; z = cs.z; }
    crowdPerson(K, st, x, z, k % 4 === 3 ? 0xe9e9ea : 0xd9342b, withFlag && k % 2 === 0);
  }
}
function makeCrowd(K, st, spot) {
  // Phố Cổ: 3 cluster ngay gần điểm xuất phát
  for (let k = 0; k < 3; k++) {
    const a = Math.random() * 6.28, r = 28 + k * 20;
    placeCluster(K, st, spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r, 3, k === 0);
  }
  // VIEC: 2 cluster sát điểm xuất phát (12–17m) — khung hình lúc mới vào không còn trống
  for (let k = 0; k < 2; k++) {
    const a = Math.random() * 6.28, r = 12 + k * 5;
    placeCluster(K, st, spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r, 4, true);
  }
  // Hồ Gươm: 6 cluster trên bờ hồ — đông nhất (VIEC r2 §1: ≥12 người sát hai lề đường)
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.7;
    placeCluster(K, st, Math.cos(a) * 258, Math.sin(a) * 218, 3, true);
  }
  // Hồ Tây: 5 cluster trên dải bờ hồ — tổng 42 người thật
  const TK = (K.ctx.city && K.ctx.city.pois && K.ctx.city.pois.tayLake) || { x: -560, z: -620, rx: 400, rz: 330 };
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 2.1;
    placeCluster(K, st, TK.x + Math.cos(a) * ((TK.rx || 400) + 15), TK.z + Math.sin(a) * ((TK.rz || 330) + 15), 3, false);
  }
  // 6 cái nồi gắn với 6 người trong đám đông — dời cùng nhau khi đám đông dịch ra trước
  st.pots = [];
  for (let k = 0; k < 6; k++) {
    const ci = (k * 7) % st.crowd.length;
    const c = st.crowd[ci]; if (!c) continue;
    const pt = pot(K); pt.position.set(c.g.position.x + 0.8, c.base, c.g.position.z + 0.4);
    K.ctx.scene.add(pt); st.mine.push(pt); st.pots.push({ pt, ci });
  }
}
// VIEC r2 §1: trải đám đông dọc tuyến phía trước — so le hai lề, cách tim đường
// 5.5–8m (đoàn xe rộng nhất 2.2m nên không ai đứng vào làn xe chạy).
function curtainPlace(K, st, c, ci, ahead) {
  const P = st.circ; if (!P || !P.length) return;
  const m = P.length;
  const i0 = (st.ci + ahead) % m;
  const node = P[i0], nxt = P[(i0 + 1) % m];
  let dx = nxt.x - node.x, dz = nxt.z - node.z;
  const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  const side = c.side || 1;
  const lat = 5.5 + Math.random() * 2.5;
  const along = (Math.random() - 0.5) * 7;
  let x = node.x - dz * side * lat + dx * along;
  let z = node.z + dx * side * lat + dz * along;
  const dp = K.dryPoint && K.dryPoint(x, z); if (dp) { x = dp.x; z = dp.z; }
  const cs = K.clearSpot && K.clearSpot(x, z, 0.8, 12); if (cs) { x = cs.x; z = cs.z; }
  c.g.position.x = x; c.g.position.z = z;
  c.base = groundAt(K, x, z); c.g.position.y = c.base;
  c.g.rotation.y = Math.atan2(node.x - x, node.z - z);   // nhìn ra đường — cast tự đánh dấu own
  for (const p of st.pots || []) if (p.ci === ci) p.pt.position.set(x + 0.7, c.base, z + 0.35);
}
function curtainCrowd(K, st) {
  st.crowd.forEach((c, i) => { c.side = i % 2 ? 1 : -1; curtainPlace(K, st, c, i, i % 7); });
}
// nhảy tại chỗ + vẫy cờ; biên độ theo chặng; người bị bỏ xa >75m dịch ra trước (VIEC r2 §1)
function crowdTick(K, st, h, s) {
  const amp = st.stage === 3 ? 0.24 : st.stage >= 1 ? 0.14 : 0.05;
  const spd = st.stage === 3 ? 7 : 4.5;
  for (const c of st.crowd) {
    c.ph += h * spd;
    c.g.position.y = c.base + Math.abs(Math.sin(c.ph)) * amp;
    if (c.flag && c.flag.userData.cloth) c.flag.userData.cloth.rotation.y = Math.sin(c.ph * 1.7) * 0.7;
  }
  if (st.stage === 1 || st.stage === 2) {
    st.recT = (st.recT || 0) - h;
    if (st.recT <= 0 && st.circ && st.circ.length) {
      st.recT = 0.45;
      let moved = 0;
      st.crowd.forEach((c, ci) => {
        if (moved >= 3) return;
        if (Math.hypot(c.g.position.x - s.x, c.g.position.z - s.z) < 75) return;
        curtainPlace(K, st, c, ci, (Math.random() * 6) | 0);
        moved++;
      });
    }
  }
  // còi + trống + nồi + khẩu hiệu — mật độ tăng theo chặng
  st.sndT -= h;
  if (st.sndT <= 0) {
    st.sndT = st.stage === 3 ? 0.55 + Math.random() * 0.3 : st.stage === 2 ? 1.6 + Math.random() : st.stage === 1 ? 2.4 + Math.random() * 1.4 : 1e9;
    if (st.stage >= 1) {
      const r = Math.random();
      if (r < 0.34) drum(K); else if (r < 0.67) clang(K, 0.12); else horn(K);
      if (st.stage === 3 || Math.random() < 0.5) shout(st, K, SHOUTS[(Math.random() * SHOUTS.length) | 0], s.x + (Math.random() - 0.5) * 24, s.z + (Math.random() - 0.5) * 24);
    }
  }
}

// ---------------------------------------------------------------- groups & convoy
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
    grp.add(p); st.noDisp.add(p);   // char tự dispose sau 30s không parent — đừng dispose tay
  }
  const pt = pot(K); pt.position.set(0.35, 0, 0.5); grp.add(pt);
  for (let k = 0; k < Math.min(n, 3); k++) {
    const f = smallFlag(K);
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
  detachPeople(st, gr.grp);   // người bay ra khỏi nhóm → cast.tick dispose sau 30s
  if (gr.grp && gr.grp.parent) gr.grp.parent.remove(gr.grp);
  const mi = st.mine.indexOf(gr.grp); if (mi >= 0) st.mine.splice(mi, 1);
  disposeDeep(K, st, gr.grp);   // pot + cờ nhỏ trong nhóm dispose tay (người & proto đã được bỏ qua)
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
// người (cast.make) có geometry/material dùng chung — char.dispose tự lo sau 30s, đừng đụng vào
function isPerson(st, o) {
  if (!st.noDisp) return false;
  for (let a = o; a; a = a.parent) if (st.noDisp.has(a)) return true;
  return false;
}
// gỡ người khỏi root để cast.tick tự dispose sau 30s không parent
function detachPeople(st, root) {
  if (!root || !st.noDisp) return;
  for (const c of root.children.slice()) if (st.noDisp.has(c)) root.remove(c);
}
// dispose everything EXCEPT geometry/material/texture shared with templates or other runs
function disposeDeep(K, st, g) {
  g.traverse((o) => {
    if (!o.isMesh && !o.isSkinnedMesh) return;
    if (isPerson(st, o)) return;
    if (st.protoSet && (st.protoSet.has(o.geometry) || st.protoSet.has(o.material))) return;
    if (o.geometry) o.geometry.dispose();
    if (o.material) { if (o.material.map && !SHARED.has(o.material.map)) o.material.map.dispose(); o.material.dispose(); }
    if (o.skeleton && o.skeleton.dispose) { try { o.skeleton.dispose(); } catch (e) { /* fine */ } }
  });
}
// every member is a real rider: áo đỏ (thi thoảng trắng), băng đô, sao má, cờ VN
function addFollower(K, st, px, pz, py) {
  const i = st.foll.length;
  let g = null;
  if (K.biker) g = K.biker({ color: SCOOT[i % SCOOT.length], shirt: i % 4 === 3 ? 0xe9e9ea : RED, tpl: i % 3 });
  if (!g) g = st.protos[i % st.protos.length].clone();
  if (g && K.THREE) attachFan(K.THREE, g);
  const f = smallFlag(K);
  f.scale.setScalar(0.85); f.position.set(0.32, 0.55, -0.75); g.add(f);
  g.position.set(px, py, pz);
  K.ctx.scene.add(g); st.mine.push(g);
  st.foll.push({ g, flag: f, ...seat(i) });
}
// a storm, not a queue: bikes 0-5 ride beside and ahead of Minh where the camera
// sees them, the others fill rows of three close behind. back < 0 = ahead of him.
export function seat(i) {
  if (i < 6) return { back: -[1.5, 1.5, 5, 5, 8.5, 8.5][i], lat: (i % 2 ? 1 : -1) * [2.1, 2.1, 1.5, 1.5, 2.2, 2.2][i] };
  // VIEC r2 §6: đoàn sau đi hai hàng so le (±1.7m hai bên tim, hàng sau lệch 1.2m) —
  // không ai đè lên ai, không cắt ngang nhau
  const k = i - 6, col = k % 2, row = (k / 2) | 0;
  return { back: 3.0 + row * 2.4 + (col ? 1.2 : 0), lat: (col ? 1 : -1) * 1.7 };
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
    if (win) {                                        // victory: ring around the finish point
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
    if (win) g.position.y += Math.abs(Math.sin(st.time * 6 + i)) * 0.09;   // đoàn nhảy chân sáo tại màn kết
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
  if (onV) {
    if (st.flagHeld) { tha(g); st.flagHeld = false; }        // on the scooter: flag rides the rack
    g.position.set(s.x - fx * 1.05, y + 0.25, s.z - fz * 1.05); g.scale.setScalar(1);
  } else {
    if (!st.flagHeld) st.flagHeld = !!cam(K.ctx.player, g, { tay: 'P', diem: [0, 0.3, 0] });   // fist grips the pole
    if (!st.flagHeld) g.position.set(s.x + fz * 0.55, y + 0.8, s.z - fx * 0.55);   // headless fallback
    g.scale.setScalar(0.72);
  }
  g.rotation.y = hd + Math.sin(st.time * 2.2) * 0.06;
  const t = st.time;
  for (const half of st.flagC) {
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
// ---------------------------------------------------------------- beacon theo chặng
function beaconTick(K, st, s) {
  let key, info;
  if (st.stage === 0) {
    let target = null, bd = 1e9;
    for (const gr of st.groups) { const d = Math.hypot(gr.x - s.x, gr.z - s.z); if (d < bd) { bd = d; target = gr; } }
    key = target ? 'g' + target.id : '';
    info = target ? [{ x: target.x, z: target.z, color: K.KIT.uiGold, h: 10, label: 'Nhóm fan' }] : [];
  } else if (st.stage === 1 || st.stage === 2) {
    const cp = st.circ[st.ci];
    key = st.stage + ':' + st.ci;
    info = cp ? [{ x: cp.x, z: cp.z, color: K.KIT.uiGold, h: 16, label: st.stage === 1 ? 'Vòng Hồ Gươm' : 'Vòng Hồ Tây' }] : [];
  } else { key = 'fin'; info = []; }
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
    st.lastDrop = e[1];   // debug: why the tail left (crash only, stage 0)
    clang(K, 0.16);
  }
}

// ---------------------------------------------------------------- chuyển chặng
// đủ 20 xe → vòng Hồ Gươm theo đường thật
function startGiom(K, st, s) {
  st.stage = 1; st.ci = 0;
  const LK = { x: 0, z: 0, rx: 250, rz: 210 };
  st.circ = trimArc(circuit(K, LK, { x: s.x, z: s.z }), LK, 4.2);
  // VIEC r2 §2: dây cờ + dây đèn + băng rôn vắt ngang đường; §1: trải dân hai lề
  garlands(K, st, st.circ, { gap: 27 });
  banners(K, st, st.circ, [0.28, 0.52, 0.78]);
  streetLights(K, st, st.circ, { gap: 34, off: 6.5, y: 3.3, max: 8 });   // VIEC: dây đèn kho dọc Hồ Gươm
  st.lakeP = LK;
  curtainCrowd(K, st);
  K.cue('ĐỦ 20 XE! RA HỒ GƯƠM!', '20 bikes aboard — to Hoan Kiem Lake!', '#ffd166', 3.2, 1.3);
  horn(K); clang(K, 0.25);
  st.conf.burst(s.x, groundAt(K, s.x, s.z) + 2.5, s.z, 50);
}
// hết vòng Hồ Gươm → chuyển ra Hồ Tây
function startTay(K, st, s) {
  st.stage = 2; st.ci = 0;
  const TK = st.tayP;
  // moi neo dat bo tang Tay-Bac (~108 deg): probe l9 cho thay duong on Pho Co -> Ho Tay
  // luon di qua noi noi phia Tay (vach 500m khong duong o ~60 deg giua hanh trinh;
  // duong thuc te: -503,-70 -> -735,-70 -> -711,-141 -> vach ho). Neo huong Pho Co
  // (Dong-Bac) buoc vong 230m ve tay, ton ~60s — doan chuyen 134s o l9.
  // Cung cat con 3.2 rad (~1.3km, ~52% vong) de tong doan <= 3 phut (VIEC §3 cho
  // thu cung du khi van la mot vong ho — ghi ro trong bao cao).
  st.circ = trimArc(circuit(K, TK, { x: TK.x - 130, z: TK.z + 385 }), TK, 3.2);
  // VIEC r2 §2+§3: dây cờ/dây đèn trên tuyến Hồ Tây + quán nước, xe máy, nhà có cửa sổ sáng
  garlands(K, st, st.circ, { gap: 28 });
  tayDecor(K, st, st.circ, TK);
  streetLights(K, st, st.circ, { gap: 40, off: 6.5, y: 3.3, max: 6 });   // VIEC: dây đèn kho dọc Hồ Tây
  st.lakeP = TK;
  curtainCrowd(K, st);
  K.cue('LÊN HỒ TÂY!', 'To West Lake!', '#ffd166', 3, 1.3);
  horn(K); clang(K, 0.25);
  st.conf.burst(s.x, groundAt(K, s.x, s.z) + 2.5, s.z, 50);
}
// màn hình lớn "VIỆT NAM 2 – 1 THÁI LAN" — tự sáng (MeshBasic), không phụ thuộc đèn
function bigScreen(K) {
  const T = K.THREE;
  if (typeof document === 'undefined') return null;
  const g = new T.Group();
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 300;
  const q = cv.getContext('2d');
  q.fillStyle = '#8f1210'; q.fillRect(0, 0, 1024, 300);
  q.strokeStyle = '#ffd400'; q.lineWidth = 10; q.strokeRect(8, 8, 1008, 284);
  q.fillStyle = '#ffd400'; q.textAlign = 'center'; q.textBaseline = 'middle';
  let fs = 96; q.font = '900 ' + fs + 'px system-ui, sans-serif';
  const txt = 'VIỆT NAM 2 – 1 THÁI LAN';
  while (q.measureText(txt).width > 940 && fs > 40) { fs -= 4; q.font = '900 ' + fs + 'px system-ui, sans-serif'; }
  q.fillText(txt, 512, 155);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const scr = new T.Mesh(new T.PlaneGeometry(11, 3.2), new T.MeshBasicMaterial({ map: tex }));
  scr.position.y = 9.2; g.add(scr);   // cao hơn tán cây phố: l12 cho thấy màn ở 5.4 bị lá che
  const pm = new T.MeshLambertMaterial({ color: 0x555a63 });
  const poles = [];
  for (const sx of [-4.6, 4.6]) { const p = new T.Mesh(new T.CylinderGeometry(0.12, 0.15, 9.2, 8), pm); p.position.set(sx, 4.6, 0); poles.push(p); g.add(p); }
  g.userData.scr = scr; g.userData.poles = poles;   // VIEC: màn kho thay cột + màn trôi
  return g;
}
// hết vòng Hồ Tây → finale tại điểm cuối: màn hình lớn, pháo hoa, máy quay vòng quanh
function startFinale(K, st, s) {
  st.stage = 3; st.winning = true; st.winT = 0; st.G.over = 'goal';
  K.setBeacon([]); st.bkey = 'fin';
  K.cue('VIỆT NAM VÔ ĐỊCH!', 'VIETNAM CHAMPION!', '#ffd166', 4, 1.5);
  horn(K); drum(K); clang(K, 0.3);
  // điểm kết = vị trí người chơi lúc chạm cp cuối, KHÔNG phải neo đầu vòng: cung Hồ Tây
  // chỉ 3.2 rad nên hai điểm cách nhau ~1.3km — đặt màn hình ở neo sẽ để lại khoảng trống
  const fp = { x: s.x, z: s.z };
  st.homeP = fp;
  const TK = st.tayP;
  const dx = fp.x - TK.x, dz = fp.z - TK.z, L = Math.hypot(dx, dz) || 1;
  // VIEC r2 §4: tìm chỗ MỞ — màn hình đặt nơi không tán cây che, máy quay đứng được
  // phía đối diện; thử 16 hướng quanh điểm cuối, không đạt thì dùng phương án cũ (ra hồ 15m)
  let sc = null;
  for (let k = 0; k < 16 && !sc; k++) {
    const a = (k / 16) * 6.2832 + 0.21, r = 17 + (k % 3) * 4;
    let x = fp.x + Math.cos(a) * r, z = fp.z + Math.sin(a) * r;
    const dp = K.dryPoint && K.dryPoint(x, z); if (dp) { x = dp.x; z = dp.z; }
    if (Math.hypot(x - fp.x, z - fp.z) > r + 6) continue;          // dryPoint kéo ra quá xa → bỏ
    if (K.clearSpot && !K.clearSpot(x, z, 9, 34)) continue;        // rộng 9m không cây/collider
    const cx = fp.x - Math.cos(a) * 17, cz = fp.z - Math.sin(a) * 17;   // chỗ máy quay
    const cd = K.dryPoint && K.dryPoint(cx, cz);
    if (cd && Math.hypot(cd.x - cx, cd.z - cz) > 6) continue;
    if (K.clearSpot && !K.clearSpot(cx, cz, 3, 12)) continue;
    sc = { x, z, a };
  }
  if (!sc) sc = { x: fp.x + (dx / L) * 15, z: fp.z + (dz / L) * 15, a: Math.atan2(dz, dx) };
  // orbit 0.45 rad/s trong 7.5s = 3.4 rad: finA bắt đầu phía đối diện màn (sau 1.7 rad)
  // camera nhìn ra -> màn hình + đoàn + người dân cùng một khung, không tán cây che
  st.finA = sc.a + Math.PI - 1.7;
  st.screen = bigScreen(K);
  if (st.screen) {
    st.screen.scale.setScalar(1.5);   // VIEC r2 §4: to hơn 1.5 lần
    st.screen.position.set(sc.x, groundAt(K, sc.x, sc.z), sc.z);
    st.screen.rotation.y = Math.atan2(fp.x - sc.x, fp.z - sc.z);       // hướng về điểm cuối
    K.ctx.scene.add(st.screen); st.mine.push(st.screen);
    // VIEC: màn chiếu kho (kho/man_chieu) thay 2 cột sắt + màn trôi nổi — chữ
    // tỉ số giữ nguyên văn, dán lên mặt trước màn kho; load lỗi → giữ màn cũ.
    manChieuFrame(K, st.screen, 15, (c2, bb) => {
      if (!c2 || !st.screen || !st.screen.parent) return;
      const TT = K.THREE;
      for (const p of st.screen.userData.poles || []) p.visible = false;
      const scr = st.screen.userData.scr; if (!scr) return;
      scr.geometry.dispose();
      const w = (bb.max.x - bb.min.x) * 0.88, hh = bb.max.y - bb.min.y;
      scr.geometry = new TT.PlaneGeometry(w, w / 3.44);
      scr.position.set(0, hh * 0.55, bb.max.z + 0.06);
    });
    // máy quay nhìn vào điểm giữa người chơi và màn hình: cả hai nằm trong khung suốt cú lượn
    const mx = (fp.x + sc.x) / 2, mz = (fp.z + sc.z) / 2;
    st.finM = { x: mx, y: groundAt(K, mx, mz) + 7, z: mz };   // giữa người (~1m) và tâm màn (13.8m)
  }
  st.fw = partSys(K, 150, { w: 0.5, h: 0.5, cols: [0xffff00, 0xff6a3a, 0xffffff, RED, 0xffd166], grav: 2.4, life: [1.0, 1.7], add: true });
  K.ctx.scene.add(st.fw.im); st.mine.push(st.fw.im);
  st.conf.burst(fp.x, groundAt(K, fp.x, fp.z) + 3, fp.z, 70);
  // VIEC r2 §4: xếp TOÀN BỘ đám đông (42 người) thành 5 hàng trước màn hình,
  // quay lưng về máy quay nhìn vào màn — khung kết không còn lề đường trống
  const sa = Math.atan2(sc.x - fp.x, sc.z - fp.z);
  st.crowd.forEach((c, i) => {
    const row = (i / 10) | 0, k2 = i % 10, dS = 6 + row * 3.2;
    let x = sc.x - Math.sin(sa) * dS + Math.cos(sa) * (k2 - 4.5) * 2.3 + (Math.random() - 0.5) * 1.2;
    let z = sc.z - Math.cos(sa) * dS - Math.sin(sa) * (k2 - 4.5) * 2.3 + (Math.random() - 0.5) * 1.2;
    const dp = K.dryPoint && K.dryPoint(x, z); if (dp) { x = dp.x; z = dp.z; }
    c.g.position.x = x; c.g.position.z = z;
    c.base = groundAt(K, x, z); c.g.position.y = c.base;
    c.g.rotation.y = sa;   // nhìn vào màn hình
  });
  for (const p of st.pots || []) {
    const c = st.crowd[p.ci];
    if (c) p.pt.position.set(c.g.position.x + 0.7, c.base, c.g.position.z + 0.35);
  }
}

// ---------------------------------------------------------------- hooks
export function init(st, def, spot, K) {
  st.mine = []; st.G = newGame(); st.over = false; st.time = 0;
  st.groups = []; st.foll = []; st.pts = []; st.arc = 0; st.tags = []; st.gid = 0;
  st.winning = false; st.winT = 0; st.lastImpT = -1; st.bkey = ''; st.shoutT = 0; st.burstT = 0;
  st.stage = 0; st.ci = 0; st.circ = null; st.crowd = []; st.noDisp = new Set(); st.decor = [];
  st.recT = 0; st.sndT = 2; st.finA = 0; st.finM = null; st.lx = spot.x; st.lz = spot.z;
  st.homeP = { x: spot.x, z: spot.z };
  st.tayP = (K.ctx.city && K.ctx.city.pois && K.ctx.city.pois.tayLake) || { x: -560, z: -620, rx: 400, rz: 330 };
  // công an không phạt — đi bão là lễ hội (cleanupMission tự trả heatCap về 3); đâm người vẫn xử như thường
  const pol = K.ctx && K.ctx.police;
  if (pol) { pol.heatCap = 0; if (pol.clear) pol.clear(); }
  // scooter templates (shared geometry) + the do-not-dispose set
  st.protos = SCOOT.slice(0, 4).map((c) => K.makeParkedScooter(c));
  st.protoSet = new Set();
  for (const p of st.protos) p.traverse((o) => { if (o.isMesh) { st.protoSet.add(o.geometry); st.protoSet.add(o.material); } });
  const bf = bigFlag(K); st.flagG = bf.g; st.flagC = bf.cloths;
  K.ctx.scene.add(bf.g); st.mine.push(bf.g);
  st.conf = partSys(K, 90, { w: 0.13, h: 0.2, cols: [RED, 0xffff00, 0xffd166, 0xffffff], grav: 5.5, life: [2.2, 3.4], floor: true });
  K.ctx.scene.add(st.conf.im); st.mine.push(st.conf.im);
  // VIEC r2 §2: pháo hoa nổ trên mặt hồ trong các chặng vòng hồ (tự sáng, additive)
  st.fwLake = partSys(K, 110, { w: 0.55, h: 0.55, cols: [0xffff00, 0xff6a3a, 0xffffff, RED, 0xffd166], grav: 2.2, life: [1.1, 1.9], add: true });
  K.ctx.scene.add(st.fwLake.im); st.mine.push(st.fwLake.im);
  st.fwT = 1.2; st.paperT = 1.0; st.lakeP = null;
  // VIEC r2 §5: toàn màn hình đỏ là lớp gfx (#gfx-hurt CSS + post uHurt) khi máu hụt
  // do va chạm xe trong phố. Đi bão không đổ máu: ẩn lớp CSS + ghim uHurt = 0.
  try {
    st.hurtEl = document.getElementById('gfx-hurt');
    if (st.hurtEl) st.hurtEl.style.display = 'none';
  } catch (e) { /* headless */ }
  try {
    const u = K.ctx.post && K.ctx.post.grade && K.ctx.post.grade.material.uniforms.uHurt;
    if (u) {
      st.uHurt = u; st.uHurt0 = u.value;
      Object.defineProperty(u, 'value', { get: () => 0, set: () => { }, configurable: true });
    }
  } catch (e) { /* headless */ }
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
  K.setBeacon(st.groups.length ? [{ x: st.groups[0].x, z: st.groups[0].z, color: K.KIT.uiGold, h: 10, label: 'Nhóm fan' }] : []);
  // đám đông + cờ trang trí (cần circ0 để biết tuyến chuyển ra Hồ Gươm)
  makeCrowd(K, st, spot);
  st.circ0 = circuit(K, { x: 0, z: 0, rx: 250, rz: 210 }, { x: spot.x, z: spot.z });
  flagDecor(K, st, spot, st.tayP);
  startDecor(K, st, spot);   // VIEC: cổng cờ + quán sáng đèn + trống/xoong nồi ngay điểm xuất phát
}
export function tick(h, st, def, K) {
  if (st.over) return;
  if (K.dead() || (K.ctx.state && K.ctx.state.paused)) return;
  const s = K.ctx.player && K.ctx.player.state; if (!s) return;
  st.time += h; st.lx = s.x; st.lz = s.z;
  // camera đủ xa để thấy 2–3 hàng xe sau lưng Minh
  try { const cam = K.ctx.player.camera; if (cam && cam.dist && st.foll.length) cam.dist = Math.max(cam.dist, 9); } catch (e) { /* headless */ }
  // hard crash: ctx.state.impact (gig.js pattern), dedupe by t — chỉ chặng gom xe mới rớt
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
  step(st.G, h, { crashed: st.stage === 0 && crashed });
  for (const e of st.G.ev.splice(0)) onEv(e, st, K, s);
  if (st.over) return;
  // đủ 20 xe là chuyển chặng — kiểm tra ở đây vì mile counter đã qua 20,
  // rớt rồi gom lại không phát sự kiện 'mile' lần nữa
  if (st.stage === 0 && st.G.convoy >= GOAL) startGiom(K, st, s);
  moveFollowers(K, st, h, s);
  groupsTick(K, st, h, s);
  crowdTick(K, st, h, s);
  flagTick(K, st, h, s);
  st.conf.update(h);
  // VIEC r2 §2: pháo hoa trên mặt hồ + giấy đỏ vàng bay quanh đoàn ở chặng vòng hồ
  if (st.stage === 1 || st.stage === 2) {
    st.fwT -= h;
    if (st.fwT <= 0 && st.lakeP && st.fwLake) {
      st.fwT = 1.8 + Math.random() * 1.6;
      const LP = st.lakeP, a = Math.random() * 6.28, r = Math.random() * 0.6;
      const fx = LP.x + Math.cos(a) * (LP.rx || 200) * r, fz = LP.z + Math.sin(a) * (LP.rz || 160) * r;
      st.fwLake.burst(fx, groundAt(K, fx, fz) + 22 + Math.random() * 14, fz, 40, 10);
    }
    st.paperT -= h;
    if (st.paperT <= 0) {
      st.paperT = 1.6 + Math.random() * 1.4;
      st.conf.burst(s.x + (Math.random() - 0.5) * 26, groundAt(K, s.x, s.z) + 4.5 + Math.random() * 3, s.z + (Math.random() - 0.5) * 26, 16);
    }
    if (st.fwLake) st.fwLake.update(h);
  }
  // VIEC r2 §5: đoàn đi bão không đổ máu — hồi máu ngay, chặn lớp đỏ gfx
  if (st.stage >= 1 && s.health < 100) s.health = Math.min(100, s.health + 9 * h);
  if (!st.hurtEl) {   // gfx có thể tạo div sau init — thử lại đến khi thấy
    try { st.hurtEl = document.getElementById('gfx-hurt'); if (st.hurtEl) st.hurtEl.style.display = 'none'; } catch (e) { /* headless */ }
  }
  tagsTick(st, h);
  beaconTick(K, st, s);
  // vòng hồ: chạm checkpoint (bán kính rộng 22m) thì tiến; hết danh sách → chuyển chặng
  if ((st.stage === 1 || st.stage === 2) && st.circ) {
    const cp = st.circ[st.ci];
    if (cp && Math.hypot(s.x - cp.x, s.z - cp.z) < CP_R) {
      st.ci++;
      horn(K);
      if (st.ci >= st.circ.length) { if (st.stage === 1) startTay(K, st, s); else startFinale(K, st, s); }
    }
  }
  // finale: máy quay orbit, pháo hoa, hô hiệu — 7.5s rồi kết nhiệm vụ (Enter/Space bỏ qua)
  if (st.stage === 3) {
    st.winT += h;
    const fp = st.homeP, fy = groundAt(K, fp.x, fp.z);
    st.finA += h * 0.45;
    const py = groundAt(K, s.x, s.z) + 1.6;
    const fm = st.finM;   // null khi headless (khong co screen): nhìn thẳng vào người chơi
    K.ctx.freeCam = { p: [fp.x + Math.cos(st.finA) * 17, fy + 7.5, fp.z + Math.sin(st.finA) * 17], l: fm ? [fm.x, fm.y, fm.z] : [s.x, py, s.z] };
    st.burstT -= h;
    if (st.burstT <= 0) {
      st.burstT = 0.55 + Math.random() * 0.3;
      if (st.fw) st.fw.burst(fp.x + (Math.random() - 0.5) * 80, fy + 15 + Math.random() * 12, fp.z + (Math.random() - 0.5) * 80, 45, 11);
      st.conf.burst(fp.x + (Math.random() - 0.5) * 10, fy + 3, fp.z + (Math.random() - 0.5) * 10, 24);
    }
    if (st.fw) st.fw.update(h);
    if (st.winT > 7.5) { st.over = true; K.ctx.freeCam = null; K.succeed(); }
  }
}
export function key(e, st, def, K) {
  if (!e || e.repeat) return false;
  if (st.over) return false;
  if (st.stage === 3) {   // màn kết: Enter/Space bỏ qua
    if (e.code === 'Space' || e.code === 'Enter') { st.winT = 99; return true; }
    return false;
  }
  if (st.stage !== 0 || e.code !== 'Space') return false;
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
    shout(st, K, SHOUTS[0], best.x, best.z);
    shout(st, K, SHOUTS[3], best.x + 3, best.z + 3);   // 2 khẩu hiệu/lần còi: 4 chữ chồng lên nhau thành nhiễu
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
  if (st.stage === 1 || st.stage === 2) {
    const n = (st.circ && st.circ.length) || 1, frac = clamp(st.ci / n, 0, 1);
    const name = st.stage === 1 ? (en ? 'Hoan Kiem ' : 'Hồ Gươm ') : (en ? 'West Lake ' : 'Hồ Tây ');
    return { obj: st.stage === 1 ? (en ? OBJ1E : OBJ1) : (en ? OBJ2E : OBJ2), prog: name + Math.round(frac * 100) + '%', bar: frac };
  }
  if (st.stage === 3) return { obj: en ? OBJ2E : OBJ2, prog: en ? 'VIETNAM CHAMPION!' : 'VIỆT NAM VÔ ĐỊCH!', bar: 1 };
  let near = -1;
  for (const gr of st.groups || []) {
    const d = Math.hypot(gr.x - st.lx, gr.z - st.lz);
    if (near < 0 || d < near) near = d;
  }
  const base = en ? 'Convoy ' + G.convoy + '/' + GOAL + ' bikes' : 'Đoàn ' + G.convoy + '/' + GOAL + ' xe';
  const suf = near >= 0 ? (en ? ' · nearest ' + Math.round(near) + ' m' : ' · nhóm gần nhất ' + Math.round(near) + ' m') : '';
  return { obj: en ? OBJ0E : OBJ0, prog: base + suf, bar: G.convoy / GOAL };
}
// dọn sạch: gỡ hết khỏi scene, dispose phần tự tạo (giữ geometry/material dùng chung)
function disposeMine(K, st) {
  for (const m of st.mine || []) {
    if (!m) continue;
    if (st.noDisp && st.noDisp.has(m)) continue;   // người: char.dispose tự lo sau 30s
    m.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      if (isPerson(st, o)) return;
      if (st.protoSet && (st.protoSet.has(o.geometry) || st.protoSet.has(o.material))) return;
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (o.material.map && !SHARED.has(o.material.map)) o.material.map.dispose(); o.material.dispose(); }
      if (o.skeleton && o.skeleton.dispose) { try { o.skeleton.dispose(); } catch (e) { /* fine */ } }
    });
  }
}
export function end(st, def, K) {
  st.over = true;
  K.setBeacon([]);   // like the other tro_* addons: no stray flag left on the map after the mission
  try { K.ctx.freeCam = null; } catch (e) { /* headless */ }
  if (st.flagG && st.flagHeld) { tha(st.flagG); st.flagHeld = false; }   // big flag off Minh's fist
  for (const c of st.crowd || []) {   // cờ của người: dispose tay, người để char.dispose tự lo
    if (c.flag) { tha(c.flag); disposeDeep(K, st, c.flag); }
    if (c.g && c.g.parent) c.g.parent.remove(c.g);
  }
  for (const gr of st.groups || []) detachPeople(st, gr.grp);   // gỡ người nhóm fan khỏi scene graph
  disposeMine(K, st);
  for (const m of st.mine || []) if (m && m.parent) m.parent.remove(m);
  st.mine = []; st.foll = []; st.groups = []; st.tags = []; st.protos = []; st.protoSet = null;
  st.crowd = []; st.noDisp = new Set(); st.decor = []; st.circ = null; st.circ0 = null;
  st.flagG = null; st.flagC = null; st.conf = null; st.fw = null; st.screen = null; st.winning = false; st.stage = 0;
  st.fwLake = null; st.lakeP = null; st.pots = []; st.fwT = 1.2; st.paperT = 1.0;
  // VIEC r2 §5: trả lại lớp đỏ cho các nhiệm vụ khác — hết mission thì gfx tự lo lại
  try {
    if (st.hurtEl) { st.hurtEl.style.display = ''; st.hurtEl = null; }
    if (st.uHurt) {
      const u = st.uHurt, v0 = st.uHurt0;
      Object.defineProperty(u, 'value', { value: v0, writable: true, configurable: true });
      st.uHurt = null; st.uHurt0 = null;
    }
  } catch (e) { /* headless */ }
  try { K.ctx.player.camera.snap = true; } catch (e) { /* headless */ }
}
export const troDibao = { init, tick, hud, key, end };
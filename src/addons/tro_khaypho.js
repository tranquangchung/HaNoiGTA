// src/addons/tro_khaypho.js — khay gỗ + vật lý bát phở trượt cho ch2m6 "Hai bát phở".
// KHÔNG import gì: mọi thứ lấy từ K (THREE, clamp) như các addon khác. story_ch2.js
// nạp động (kiểu LUx): headless không có file này thì KYx giữ null, nhiệm vụ chạy
// không khay. Âm "choang" tự tổng hợp bằng WebAudio (try/catch — headless bỏ qua).
//
// Vật lý bát (toạ độ khay: x phải, z trước, gốc = vị trí home của bát):
//   a = F_quán tính − k·offset − c·vel        (lò xo + ma sát, bán ẩn Euler)
// F_quán tính do story_ch2 tính từ gia tốc xe: rẽ → ngang, ga/phanh → dọc,
// va chạm → cú jolt (kick). offset > SLIP_R → bát rơi khỏi khay.
// Substep ≤ 1/40 s: ổn định cả khi 20 lẫn 60 khung/giây.

// VIEC vòng 2: nhạy hơn 1,6 lần (k/1,6) nhưng trượt từ từ — ω thấp hơn, ζ≈0,65
// giữ nguyên nên lái êm lại là bát trôi về giữa trong ~1 s (đúng "1 giây để chữa").
const K_SPRING = 62.5;   // s^-2 — offset ổn định = F/k (lớn hơn 1,6 lần)
const K_DAMP = 10.3;     // s^-1 — ζ≈0,65: trệch xong tự trôi về giữa trong ~1 s
export const HOME = [[-0.17, 0], [0.17, 0]];   // home hai bát trên khay (m)
export const SLIP_R = 0.30;    // rơi khi cách home quá mức này (kinh khay 0.42 → tim bát ra tới mép)
export const TRAY_R = 0.42;

// Trạng thái chạy: hai bát còn sống, offset/vận tốc so với home, nảy dọc (y).
export function trayRun() {
  return { t: 0, bowls: HOME.map(() => ({ ox: 0, oz: 0, vx: 0, vz: 0, y: 0, vy: 0, alive: true })) };
}

// Một bước vật lý. fx/fz: gia tốc quán tính toạ độ khay (m/s²); kick: cú jolt va
// chạm (m/s, 0 = không va). Trả về chỉ mục bát rơi khỏi khay trong bước này.
export function step(h, run, fx, fz, kick) {
  if (kick > 0) {
    for (const b of run.bowls) {
      if (!b.alive) continue;
      const a = Math.random() * Math.PI * 2, m = kick * (0.7 + Math.random() * 0.6);
      b.vx += Math.cos(a) * m; b.vz += Math.sin(a) * m;
      b.vy = Math.max(b.vy, 1.0 + kick * 0.22);
    }
  }
  const fell = [];
  let n = Math.ceil(h / 0.025); if (n < 1) n = 1; if (n > 8) n = 8;
  const dt = h / n;
  for (let s = 0; s < n; s++) {
    run.t += dt;
    for (let i = 0; i < run.bowls.length; i++) {
      const b = run.bowls[i];
      if (!b.alive) continue;
      b.vx += (fx - K_SPRING * b.ox - K_DAMP * b.vx) * dt;
      b.vz += (fz - K_SPRING * b.oz - K_DAMP * b.vz) * dt;
      b.ox += b.vx * dt; b.oz += b.vz * dt;
      if (b.y > 0 || b.vy > 0) {          // nảy trên khay: trọng lực + rebound tắt dần
        b.vy -= 14 * dt; b.y += b.vy * dt;
        if (b.y <= 0) { b.y = 0; b.vy = b.vy < -1.2 ? -b.vy * 0.35 : 0; }
      }
      if (Math.hypot(b.ox, b.oz) > SLIP_R) { b.alive = false; fell.push(i); }
    }
  }
  return fell;
}

// Khay gỗ tròn: đĩa + vành.
export function makeTray(K) {
  const T = K.THREE;
  const g = new T.Group();
  const disc = new T.Mesh(new T.CylinderGeometry(TRAY_R, TRAY_R - 0.02, 0.03, 20),
    new T.MeshLambertMaterial({ color: 0x8a5a33 }));
  disc.position.y = 0.015;
  const rim = new T.Mesh(new T.TorusGeometry(TRAY_R, 0.022, 8, 24),
    new T.MeshLambertMaterial({ color: 0x6e4526 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.03;
  g.add(disc); g.add(rim);
  g.userData.pho = 'tray';   // đánh dấu để scenario kiểm tra dọn dẹp sau khi bỏ nhiệm vụ
  return g;
}

// Một bát phở ~0.3 m: sứ trắng viền xanh, nước dùng, bún, bò, hành + 2 khói khói.
export function makeBowl(K) {
  const T = K.THREE;
  const g = new T.Group();
  const body = new T.Mesh(new T.CylinderGeometry(0.15, 0.10, 0.10, 16),
    new T.MeshLambertMaterial({ color: 0xf7f2e7 }));
  body.position.y = 0.05;
  const rim = new T.Mesh(new T.TorusGeometry(0.147, 0.012, 8, 20),
    new T.MeshLambertMaterial({ color: 0x3a6ea8 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.10;
  const broth = new T.Mesh(new T.CylinderGeometry(0.132, 0.132, 0.012, 16),
    new T.MeshLambertMaterial({ color: 0x9a6230 }));
  broth.position.y = 0.093;
  g.add(body, rim, broth);
  const scatter = (mat, n, size, y) => {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(new T.BoxGeometry(size[0], size[1], size[2]), mat);
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.08;
      m.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      m.rotation.y = Math.random() * Math.PI;
      g.add(m);
    }
  };
  scatter(new T.MeshLambertMaterial({ color: 0xf2e8cf }), 3, [0.17, 0.012, 0.028], 0.104);  // bún
  scatter(new T.MeshLambertMaterial({ color: 0x7a4526 }), 3, [0.05, 0.014, 0.04], 0.107);   // bò
  scatter(new T.MeshLambertMaterial({ color: 0x63a844 }), 4, [0.022, 0.01, 0.022], 0.108);  // hành
  const puffs = [];
  for (let i = 0; i < 2; i++) {
    const p = new T.Mesh(new T.SphereGeometry(0.03, 8, 6),
      new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }));
    p.position.set(i ? 0.04 : -0.04, 0.18, 0);
    p.userData.ph = i * 0.5;
    g.add(p); puffs.push(p);
  }
  g.userData.puffs = puffs;
  g.userData.pho = 'bowl';   // đánh dấu để scenario kiểm tra dọn dẹp sau khi bỏ nhiệm vụ
  return g;
}

// Khói bốc nhẹ: chu kỳ 1 → ~3.3 s, mờ dần + to dần theo chiều cao.
export function steam(meshes, t) {
  for (const m of meshes) {
    if (!m || !m.userData.puffs) continue;
    for (const p of m.userData.puffs) {
      const u = (t * 0.3 + p.userData.ph) % 1;
      p.position.y = 0.16 + u * 0.3;
      p.position.x = Math.sin(t * 2 + p.userData.ph * 9) * 0.03;
      p.material.opacity = 0.3 * (1 - u);
      const s = 0.7 + u * 0.8; p.scale.set(s, s, s);
    }
  }
}

// Bát vỡ dưới đất: vũng nước dùng + mảnh sứ + bún bò hành rải quanh.
export function makeBroken(K) {
  const T = K.THREE;
  const g = new T.Group();
  const pool = new T.Mesh(new T.CylinderGeometry(0.26, 0.30, 0.012, 14),
    new T.MeshLambertMaterial({ color: 0x8a5a2b }));
  pool.position.y = 0.006;
  g.add(pool);
  const scatter = (mat, n, size) => {
    for (let i = 0; i < n; i++) {
      const m = new T.Mesh(new T.BoxGeometry(size[0], size[1], size[2]), mat);
      const a = Math.random() * Math.PI * 2, r = 0.08 + Math.random() * 0.2;
      m.position.set(Math.cos(a) * r, 0.02 + Math.random() * 0.03, Math.sin(a) * r);
      m.rotation.set(Math.random(), Math.random() * 3, Math.random());
      g.add(m);
    }
  };
  scatter(new T.MeshLambertMaterial({ color: 0xf7f2e7 }), 5, [0.07, 0.015, 0.05]);   // mảnh sứ
  scatter(new T.MeshLambertMaterial({ color: 0xf2e8cf }), 3, [0.15, 0.012, 0.026]);  // bún
  scatter(new T.MeshLambertMaterial({ color: 0x7a4526 }), 2, [0.05, 0.014, 0.04]);   // bò
  scatter(new T.MeshLambertMaterial({ color: 0x63a844 }), 2, [0.022, 0.01, 0.022]);  // hành
  g.userData.pho = 'broken';   // prop addProp lo khi hết nhiệm vụ; tag để scenario chụp được
  return g;
}

// "Choang" — kim khí va + "bịch" trầm khi đổ. Tự cấp AudioContext, headless catch.
let actx = null;
export function clang(K) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = actx || new AC();
    const t0 = actx.currentTime;
    for (const f of [1250, 1870]) {
      const o = actx.createOscillator(), gn = actx.createGain();
      o.type = 'square'; o.frequency.value = f;
      gn.gain.setValueAtTime(f > 1500 ? 0.05 : 0.09, t0);
      gn.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      o.connect(gn); gn.connect(actx.destination);
      o.start(t0); o.stop(t0 + 0.3);
    }
    const o2 = actx.createOscillator(), g2 = actx.createGain();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(180, t0);
    o2.frequency.exponentialRampToValueAtTime(55, t0 + 0.15);
    g2.gain.setValueAtTime(0.16, t0);
    g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
    o2.connect(g2); g2.connect(actx.destination);
    o2.start(t0); o2.stop(t0 + 0.2);
  } catch (e) { /* headless / chưa có âm */ }
}
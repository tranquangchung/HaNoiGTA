// hinh_m22.js — trang trí vòng 2 cho nhiệm vụ "Đi bão" (tro_dibao.js):
// dây cờ đỏ sao vàng + chuỗi bóng vàng tự sáng vắt ngang đường mỗi ~27m,
// băng rôn "VIỆT NAM VÔ ĐỊCH", và ven hồ Tây: quán nước, hàng xe máy xếp,
// người bán cờ / bong bóng, dãy nhà ống cửa hàng có cửa sổ sáng.
// Không đèn thật: vật liệu tự sáng (MeshBasic, Points additive) + InstancedMesh
// cho vật lặp. Geometry/material/texture cache ở module — tái dùng qua các
// lượt chơi, không bao giờ dispose nên bộ đếm tài nguyên phẳng giữa các lượt.
import { cam } from './cam_do.js';
const CACHE = new Map();
function cached(key, make) {
  let v = CACHE.get(key);
  if (v === undefined) { v = make(); CACHE.set(key, v); }
  return v;
}
function groundAt(K, x, z) { let y = 0; try { y = K.ctx.city.groundY(x, z) || 0; } catch (e) { /* headless */ } return y; }
function star(q, cx, cy, r, col) {
  q.fillStyle = col; q.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.42 : r;
    if (i) q.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    else q.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  q.closePath(); q.fill();
}
function cvTex(T, key, w, h, draw) {
  return cached(key, () => {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return t;
  });
}
// lá cờ VN nhỏ (đỏ / nền vàng) — texture dùng chung
function flagTex(T, gold) {
  return cvTex(T, 'flag' + (gold ? 'G' : 'R'), 64, 44, (q) => {
    q.fillStyle = gold ? '#ffd400' : '#da251d'; q.fillRect(0, 0, 64, 44);
    star(q, 32, 22, 13, gold ? '#da251d' : '#ffde00');
  });
}
// quầng sáng tròn cho chuỗi bóng đèn
function glowTex(T) {
  return cvTex(T, 'glow', 64, 64, (q) => {
    const g = q.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,244,200,1)');
    g.addColorStop(0.35, 'rgba(255,208,90,0.85)');
    g.addColorStop(1, 'rgba(255,170,40,0)');
    q.fillStyle = g; q.fillRect(0, 0, 64, 64);
  });
}
// băng rôn "VIỆT NAM VÔ ĐỊCH"
function bannerTex(T) {
  return cvTex(T, 'banner', 512, 128, (q) => {
    q.fillStyle = '#c1121f'; q.fillRect(0, 0, 512, 128);
    q.strokeStyle = '#ffd400'; q.lineWidth = 6; q.strokeRect(6, 6, 500, 116);
    star(q, 54, 64, 30, '#ffd400');
    q.fillStyle = '#ffd400'; q.textAlign = 'center'; q.textBaseline = 'middle';
    let fs = 54; q.font = '900 ' + fs + 'px system-ui, sans-serif';
    const txt = 'VIỆT NAM VÔ ĐỊCH';
    while (q.measureText(txt).width > 384 && fs > 22) { fs -= 2; q.font = '900 ' + fs + 'px system-ui, sans-serif'; }
    q.fillText(txt, 292, 67);
  });
}
// --------------------------------------------------------------- cổng dây cờ
// Mỗi `gap` mét một cổng: hai cột + dây cờ vắt ngang + chuỗi bóng vàng bên dưới.
// Cả tuyến chỉ 4 draw call: cột (IM), cờ đỏ (IM), cờ vàng (IM), bóng (Points).
export function garlands(K, st, circ, o) {
  const T = K.THREE;
  if (!T || !circ || circ.length < 4 || typeof document === 'undefined') return;
  const gap = (o && o.gap) || 27, hw = (o && o.halfW) || 7.5;
  const gates = [];
  // tuyến là cung MỞ (trimArc): đi một lượt từ đầu đến cuối, nội suy vị trí cổng
  // theo mét — điểm circ thưa (~45m) nên không được đặt cổng ngay tại đỉnh
  let acc = 0;
  let px = circ[0].x, pz = circ[0].z;
  for (let i = 1; i < circ.length; i++) {
    const p = circ[i];
    let dx = p.x - px, dz = p.z - pz;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) continue;
    dx /= d; dz /= d;
    let t = 0;
    while (acc + d - t >= gap) {
      t += gap - acc; acc = 0;
      gates.push({ x: px + dx * t, z: pz + dz * t, nx: dx, nz: dz });
    }
    acc += d - t;
    px = p.x; pz = p.z;
  }
  if (!gates.length) return;
  const poles = [], fr = [], fg = [], bulbs = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  for (const g of gates) {
    const gy = groundAt(K, g.x, g.z);
    const lx = -g.nz, lz = g.nx;                       // pháp tuyến ngang đường
    const topY = gy + 5.2;
    for (const s of [1, -1]) poles.push({ x: g.x + lx * hw * s, z: g.z + lz * hw * s, y: gy + 2.75 });
    const ax = g.x + lx * hw, az = g.z + lz * hw, bx = g.x - lx * hw, bz = g.z - lz * hw;
    const yaw = Math.atan2(g.nx, g.nz);
    for (let k = 1; k < 17; k++) {                     // dây cờ: 16 lá, xệo 1.4m
      const t = k / 17, sag = 1.4 * 4 * t * (1 - t);
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = topY - sag - 0.24;
      (k % 2 ? fr : fg).push({ x, y, z, yaw: yaw + (Math.random() - 0.5) * 0.5 });
    }
    for (let k = 1; k < 20; k++) {                     // dây bóng vàng: xệo sâu hơn
      const t = k / 20, sag = 2.0 * 4 * t * (1 - t);
      bulbs.push(g.x + (bx - ax) * t, topY - sag, g.z + (bz - az) * t);
    }
  }
  const grp = new T.Group();
  const pim = new T.InstancedMesh(cached('poleGeo', () => new T.CylinderGeometry(0.06, 0.09, 5.5, 5)),
    cached('poleMat', () => new T.MeshLambertMaterial({ color: 0x71767f })), poles.length);
  poles.forEach((p, i) => { q.identity(); m4.compose(v.set(p.x, p.y, p.z), q, one); pim.setMatrixAt(i, m4); });
  pim.instanceMatrix.needsUpdate = true; pim.frustumCulled = false; grp.add(pim);
  const flagGeo = cached('flagGeo', () => { const g2 = new T.PlaneGeometry(0.62, 0.42); g2.translate(0, -0.21, 0); return g2; });
  const putFlags = (arr, texKey, matKey) => {
    if (!arr.length) return;
    const tex = flagTex(T, texKey === 'flagG');
    const im = new T.InstancedMesh(flagGeo,
      cached(matKey, () => new T.MeshLambertMaterial({ map: flagTex(T, matKey === 'flagG'), side: T.DoubleSide })), arr.length);
    arr.forEach((f, i) => {
      q.setFromEuler(e.set(0, f.yaw, (Math.random() - 0.5) * 0.24));
      m4.compose(v.set(f.x, f.y, f.z), q, one); im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; grp.add(im);
  };
  putFlags(fr, 'flagR', 'flagMatR');
  putFlags(fg, 'flagG', 'flagMatG');
  if (bulbs.length) {
    const bg = new T.BufferGeometry();
    bg.setAttribute('position', new T.Float32BufferAttribute(bulbs, 3));
    const pm = new T.PointsMaterial({
      size: 0.5, map: glowTex(T), color: 0xffd75e, transparent: true,
      depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true,
    });
    const pts = new T.Points(bg, pm); pts.frustumCulled = false; grp.add(pts);
  }
  K.ctx.scene.add(grp); st.mine.push(grp); st.noDisp.add(grp);
}
// --------------------------------------------------------------- băng rôn
// 3 băng rôn "VIỆT NAM VÔ ĐỊCH" vắt ngang đường — cột lớn + thanh ngang + panel tự sáng.
export function banners(K, st, circ, fracs) {
  const T = K.THREE;
  if (!T || !circ || circ.length < 8 || typeof document === 'undefined') return;
  const tex = bannerTex(T); if (!tex) return;
  const poles = [], bars = [], panels = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  const n = circ.length;
  for (const frac of fracs || [0.28, 0.52, 0.78]) {
    const i = Math.min(n - 1, Math.max(0, Math.round(frac * n)));
    const p = circ[i], p2 = circ[(i + 1) % n], p0 = circ[(i - 1 + n) % n];
    let dx = p2.x - p0.x, dz = p2.z - p0.z;
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const lx = -dz, lz = dx, gy = groundAt(K, p.x, p.z), yaw = Math.atan2(dx, dz);
    for (const s of [1, -1]) poles.push({ x: p.x + lx * 6.4 * s, z: p.z + lz * 6.4 * s, y: gy + 3.5 });
    bars.push({ x: p.x, y: gy + 6.9, z: p.z, yaw });
    panels.push({ x: p.x, y: gy + 5.6, z: p.z, yaw });
  }
  const grp = new T.Group();
  const pim = new T.InstancedMesh(cached('bigPoleGeo', () => new T.CylinderGeometry(0.1, 0.13, 7, 6)),
    cached('poleMat', () => new T.MeshLambertMaterial({ color: 0x71767f })), poles.length);
  poles.forEach((p, i) => { q.identity(); m4.compose(v.set(p.x, p.y, p.z), q, one); pim.setMatrixAt(i, m4); });
  pim.instanceMatrix.needsUpdate = true; pim.frustumCulled = false; grp.add(pim);
  const bim = new T.InstancedMesh(cached('barGeo', () => { const g2 = new T.CylinderGeometry(0.07, 0.07, 13, 6); g2.rotateZ(Math.PI / 2); return g2; }),
    cached('poleMat', () => new T.MeshLambertMaterial({ color: 0x71767f })), bars.length);
  bars.forEach((b, i) => { q.setFromEuler(e.set(0, b.yaw, 0)); m4.compose(v.set(b.x, b.y, b.z), q, one); bim.setMatrixAt(i, m4); });
  bim.instanceMatrix.needsUpdate = true; bim.frustumCulled = false; grp.add(bim);
  const pam = cached('bannerMat', () => new T.MeshBasicMaterial({ map: bannerTex(T), side: T.DoubleSide }));
  const pim2 = new T.InstancedMesh(cached('bannerGeo', () => new T.PlaneGeometry(9.6, 2.4)), pam, panels.length);
  panels.forEach((p, i) => { q.setFromEuler(e.set(0, p.yaw, 0)); m4.compose(v.set(p.x, p.y, p.z), q, one); pim2.setMatrixAt(i, m4); });
  pim2.instanceMatrix.needsUpdate = true; pim2.frustumCulled = false; grp.add(pim2);
  K.ctx.scene.add(grp); st.mine.push(grp); st.noDisp.add(grp);
}
// --------------------------------------------------------------- ven hồ Tây
// các khoang ~110m quanh vòng Hồ Tây, xen kẽ:
//   - quán nước (mái che sọc, biển tự sáng, bàn ghế nhựa, dù) phía hồ
//   - hàng 8 xe máy xếp + người bán cờ / bán bong bóng (realPerson) phía hồ
//   - dãy nhà ống 5 căn cửa sổ sáng phía phố (xa đường ~50m, nhìn ra đường)
// Quán 8 IM + xe 4 IM + bong bóng 2 IM + nhà 1 IM = 15 draw call cho cả tuyến.
function awningTex(T) {
  return cvTex(T, 'awning', 128, 64, (q) => {
    for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#f2ede2' : '#c1272d'; q.fillRect(i * 16, 0, 16, 64); }
  });
}
function stallSignTex(T) {
  return cvTex(T, 'stallSign', 256, 64, (q) => {
    q.fillStyle = '#123a5e'; q.fillRect(0, 0, 256, 64);
    q.strokeStyle = '#ffd400'; q.lineWidth = 3; q.strokeRect(3, 3, 250, 58);
    q.fillStyle = '#ffd400'; q.textAlign = 'center'; q.textBaseline = 'middle';
    q.font = '900 30px system-ui, sans-serif'; q.fillText('QUÁN NƯỚC', 128, 24);
    q.font = '700 17px system-ui, sans-serif'; q.fillStyle = '#fff3d0';
    q.fillText('NƯỚC MÍA · TRÀ ĐÁ', 128, 49);
  });
}
function houseTex(T) {
  return cvTex(T, 'house', 512, 256, (q, w, h) => {
    // nhà ống HN: tầng tum + 3 tầng + tầng tum hiên; dưới cùng là hàng phố
    q.fillStyle = '#6a6150'; q.fillRect(0, 0, w, h);
    q.fillStyle = '#4a443a'; q.fillRect(0, 0, w, 14);            // mép tôn
    const shops = ['PHỞ', 'NEM', 'TẠP HÓA', 'GARAGE', 'CÀ PHÊ'];
    for (let s = 0; s < 2; s++) {                                 // 2 cửa hàng tầng 1
      const x0 = s * 256;
      q.fillStyle = ['#264653', '#6a2c2c'][s]; q.fillRect(x0 + 8, 196, 240, 60);
      q.fillStyle = ['#e9c46a', '#e76f51'][s];                    // mái hiên
      q.beginPath(); q.moveTo(x0 + 4, 196); q.lineTo(x0 + 252, 196); q.lineTo(x0 + 244, 178); q.lineTo(x0 + 12, 178); q.closePath(); q.fill();
      q.fillStyle = '#ffd400'; q.font = '900 26px system-ui, sans-serif'; q.textAlign = 'center';
      q.fillText(shops[(s * 2 + Math.floor(Math.random() * 5)) % shops.length], x0 + 128, 232);
      q.fillStyle = 'rgba(255,240,190,0.9)'; q.fillRect(x0 + 24, 200, 88, 40);   // cửa sáng
      q.fillRect(x0 + 148, 200, 88, 40);
    }
    for (let fl = 0; fl < 3; fl++) {                              // 3 tầng trên
      const y = 40 + fl * 52;
      q.fillStyle = '#57503f'; q.fillRect(0, y + 38, w, 4);       // gờ sàn
      for (let wd = 0; wd < 5; wd++) {
        const x = 24 + wd * 98, lit = Math.random() < 0.62;
        q.fillStyle = lit ? '#ffcf6e' : '#3a4a5a'; q.fillRect(x, y, 54, 34);
        q.strokeStyle = '#7a6a4a'; q.lineWidth = 2; q.strokeRect(x, y, 54, 34);
        q.beginPath(); q.moveTo(x + 27, y); q.lineTo(x + 27, y + 34); q.stroke();
        if (!lit && Math.random() < 0.5) {                        // cửa chớp
          q.fillStyle = '#4a6741'; q.fillRect(x - 12, y, 10, 34); q.fillRect(x + 56, y, 10, 34);
        }
        if (wd % 2 === 0) {                                       // lan can + cây / phơi đồ
          q.strokeStyle = '#5d5340'; q.lineWidth = 2;
          q.beginPath(); q.moveTo(x - 6, y + 34); q.lineTo(x + 60, y + 34); q.stroke();
          for (let b = 0; b < 7; b++) { q.beginPath(); q.moveTo(x - 4 + b * 10, y + 34); q.lineTo(x - 4 + b * 10, y + 22); q.stroke(); }
          if (Math.random() < 0.6) { q.fillStyle = '#3e7d3a'; q.beginPath(); q.arc(x + 8, y + 26, 7, 0, 7); q.fill(); }
          else { q.fillStyle = ['#d94f4f', '#4f7fd9', '#e8e2d2'][(wd + fl) % 3]; q.fillRect(x + 26, y + 18, 22, 12); }
        }
        if (fl === 1 && wd === 4) { q.fillStyle = '#9aa0a6'; q.fillRect(x + 58, y + 6, 16, 12); }  // máy lạnh
      }
    }
  });
}
export function tayDecor(K, st, circ, TK) {
  const T = K.THREE;
  if (!T || !circ || circ.length < 8 || typeof document === 'undefined') return;
  const n = circ.length;
  const grp = new T.Group();
  const m4 = new T.Matrix4(), qq = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1), col = new T.Color();
  const imOf = (geo, mat, n2) => { const im = new T.InstancedMesh(geo, mat, n2); im.frustumCulled = false; grp.add(im); return im; };
  const setM = (im, i, x, y, z, yaw, sc) => {
    qq.setFromEuler(e.set(0, yaw || 0, 0));
    m4.compose(v.set(x, y, z), qq, sc ? new T.Vector3(sc, sc, sc) : one); im.setMatrixAt(i, m4);
  };
  // toạ độ tại frac: điểm đường + tiếp tuyến + pháp tuyến hướng ra khỏi hồ
  const at = (frac) => {
    const i = Math.min(n - 1, Math.round(frac * n)) % n;
    const p = circ[i], p2 = circ[(i + 1) % n], p0 = circ[(i - 1 + n) % n];
    let dx = p2.x - p0.x, dz = p2.z - p0.z;
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    let ox = p.x - TK.x, oz = p.z - TK.z;
    const OL = Math.hypot(ox, oz) || 1; ox /= OL; oz /= OL;
    return { x: p.x, z: p.z, dx, dz, ox, oz, yaw: Math.atan2(dx, dz) };
  };
  const SCOOTC = [0xc0392b, 0x1565c0, 0x2e7d32, 0xf9a825, 0x6a1b9a, 0x37474f];
  // ---- dữ liệu gom trước, dựng IM sau ----
  const stall = [], awn = [], sign = [], tTop = [], tLeg = [], stool = [], uPole = [], uCan = [];
  const bike = [], wheel = [], seat = [], bar = [];
  const balloon = [], stick = [], house = [];
  const sellers = [];
  // mật độ theo độ dài vòng: một khoang ~110m để hết bãi cỏ trống
  let Ltot = 0;
  for (let i = 1; i < n; i++) Ltot += Math.hypot(circ[i].x - circ[i - 1].x, circ[i].z - circ[i - 1].z);
  const Z = Math.max(8, Math.min(26, Math.round(Ltot / 110)));
  for (let z = 0; z < Z; z++) {
    const a = at((z + 0.5) / Z);
    const inX = -a.ox, inZ = -a.oz;                     // hướng vào hồ
    const side = (K.dryPoint && K.dryPoint(a.x + inX * 12, a.z + inZ * 12)) ? 1 : -1;
    const sgn = side > 0 ? 1 : -1;
    const bx = a.x + inX * 12 * sgn, bz = a.z + inZ * 12 * sgn;   // tâm khoang phía hồ (hoặc phố nếu ướt)
    const faceYaw = Math.atan2(-inX * sgn, -inZ * sgn);           // quay ra đường
    if (z % 2 === 0) {
      // quán nước: thân + mái + biển + 2 bàn 4 ghế + 2 dù
      stall.push({ x: bx, y: groundAt(K, bx, bz) + 1.25, z: bz, yaw: faceYaw });
      awn.push({ x: bx, y: groundAt(K, bx, bz) + 2.75, z: bz, yaw: faceYaw });
      sign.push({ x: bx + Math.sin(faceYaw) * 1.25, y: groundAt(K, bx, bz) + 2.15, z: bz + Math.cos(faceYaw) * 1.25, yaw: faceYaw });
      for (let t = 0; t < 2; t++) {
        const tx = bx + Math.cos(faceYaw) * (t ? 3.4 : -3.4) + inX * sgn * 3.2;
        const tz = bz - Math.sin(faceYaw) * (t ? 3.4 : -3.4) + inZ * sgn * 3.2;
        const ty = groundAt(K, tx, tz);
        tTop.push({ x: tx, y: ty + 0.72, z: tz }); tLeg.push({ x: tx, y: ty + 0.36, z: tz });
        for (let s2 = 0; s2 < 2; s2++) stool.push({ x: tx + (s2 ? 0.9 : -0.9), y: ty + 0.22, z: tz + 0.5, c: (t + s2) % 2 });
      }
      for (let u = 0; u < 2; u++) {
        const ux = bx + Math.cos(faceYaw) * (u ? 4.6 : -4.6), uz = bz - Math.sin(faceYaw) * (u ? 4.6 : -4.6);
        const uy = groundAt(K, ux, uz);
        uPole.push({ x: ux, y: uy + 1.3, z: uz }); uCan.push({ x: ux, y: uy + 2.75, z: uz, c: (z + u) % 3 });
      }
    } else {
      // hàng 8 xe máy xếp sát lề hồ + người bán
      for (let b = 0; b < 8; b++) {
        const t2 = (b - 3.5) * 1.7;
        const kx = bx + a.dx * t2 + inX * sgn * 2.0, kz = bz + a.dz * t2 + inZ * sgn * 2.0;
        const ky = groundAt(K, kx, kz), yaw = a.yaw + (Math.random() - 0.5) * 0.3;
        const fx = Math.sin(yaw), fz = Math.cos(yaw);
        bike.push({ x: kx, y: ky + 0.55, z: kz, yaw, c: (b + z) % SCOOTC.length });
        seat.push({ x: kx - fx * 0.18, y: ky + 0.86, z: kz - fz * 0.18, yaw });
        bar.push({ x: kx + fx * 0.62, y: ky + 1.02, z: kz + fz * 0.62, yaw });
        wheel.push({ x: kx + fx * 0.78, y: ky + 0.28, z: kz + fz * 0.78, yaw });
        wheel.push({ x: kx - fx * 0.8, y: ky + 0.28, z: kz - fz * 0.8, yaw });
      }
      // người bán: cờ (phía đường) + bong bóng (cạnh hàng xe)
      const px = a.x + a.ox * 7.5, pz = a.z + a.oz * 7.5;
      if (z % 4 === 1) sellers.push({ x: px, z: pz, yaw: Math.atan2(a.x - px, a.z - pz), kind: 'flag' });
      const qx = bx + inX * sgn * 4.5, qz = bz + inZ * sgn * 4.5, qy = groundAt(K, qx, qz);
      for (let b2 = 0; b2 < 9; b2++) {
        const ang = b2 * 2.4, r = 0.25 + (b2 % 3) * 0.22;
        balloon.push({ x: qx + Math.cos(ang) * r, y: qy + 1.9 + (b2 % 4) * 0.28, z: qz + Math.sin(ang) * r, c: b2 % 4 });
        stick.push({ x0: qx, y0: qy + 1.0, z0: qz, x1: qx + Math.cos(ang) * r, y1: qy + 1.85 + (b2 % 4) * 0.28, z1: qz + Math.sin(ang) * r });
      }
      if (z % 4 === 3) {                                  // người bán bong bóng đứng cạnh cụm bóng
        const sx2 = qx + inX * sgn * 2.2, sz2 = qz + inZ * sgn * 2.2;
        sellers.push({ x: sx2, z: sz2, yaw: Math.atan2(a.x - sx2, a.z - sz2), kind: 'balloon' });
      }
    }
    // dãy nhà ống phía phố, xa ~50m, 5 căn nhìn ra đường
    const hx = a.x + a.ox * 52, hz = a.z + a.oz * 52;
    const hYaw = Math.atan2(-a.ox, -a.oz);
    for (let hh = 0; hh < 5; hh++) {
      const t3 = (hh - 2) * 4.8;
      const x = hx + a.dx * t3, z = hz + a.dz * t3;
      house.push({ x, y: groundAt(K, x, z) + 5.6, z, yaw: hYaw + (Math.random() - 0.5) * 0.06, c: 0.82 + Math.random() * 0.22 });
    }
  }
  // ---- dựng InstancedMesh ----
  const put = (list, geo, mat, fn) => {
    if (!list.length) return null;
    const im = imOf(geo, mat, list.length);
    list.forEach((it, i) => fn(im, i, it));
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    return im;
  };
  const lam = (o) => new T.MeshLambertMaterial(o);
  put(stall, cached('stallBody', () => new T.BoxGeometry(3.6, 2.5, 2.4)), cached('stallMat', () => lam({ color: 0x8a5a33 })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z, it.yaw));
  put(awn, cached('awnGeo', () => new T.BoxGeometry(4.4, 0.12, 3.2)), cached('awnMat', () => lam({ map: awningTex(T) })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z, it.yaw));
  put(sign, cached('signGeo', () => new T.PlaneGeometry(3.0, 0.75)), cached('signMat', () => new T.MeshBasicMaterial({ map: stallSignTex(T), side: T.DoubleSide })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z, it.yaw));
  put(tTop, cached('ttGeo', () => new T.CylinderGeometry(0.55, 0.55, 0.06, 10)), cached('ttMat', () => lam({ color: 0xe8e4da })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z));
  put(tLeg, cached('tlGeo', () => new T.CylinderGeometry(0.05, 0.07, 0.72, 6)), cached('tlMat', () => lam({ color: 0x9a958a })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z));
  put(stool, cached('stGeo', () => new T.CylinderGeometry(0.18, 0.18, 0.44, 8)), cached('stMat', () => lam({ color: 0xffffff })),
    (im, i, it) => { setM(im, i, it.x, it.y, it.z); im.setColorAt(i, col.setHex(it.c ? 0x2456a8 : 0xc1272d)); });
  put(uPole, cached('upGeo', () => new T.CylinderGeometry(0.04, 0.05, 2.6, 6)), cached('upMat', () => lam({ color: 0x8a8f98 })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z));
  put(uCan, cached('ucGeo', () => new T.ConeGeometry(1.7, 0.75, 8)), cached('ucMat', () => lam({ color: 0xffffff })),
    (im, i, it) => { setM(im, i, it.x, it.y, it.z); im.setColorAt(i, col.setHex([0xc1272d, 0xffd400, 0x2e7d32][it.c])); });
  put(bike, cached('bkBody', () => new T.BoxGeometry(0.6, 0.5, 1.7)), cached('bkMat', () => lam({ color: 0xffffff })),
    (im, i, it) => { setM(im, i, it.x, it.y, it.z, it.yaw); im.setColorAt(i, col.setHex(SCOOTC[it.c])); });
  put(seat, cached('bkSeat', () => new T.BoxGeometry(0.42, 0.12, 0.72)), cached('bkSeatMat', () => lam({ color: 0x23252b })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z, it.yaw));
  put(bar, cached('bkBar', () => new T.BoxGeometry(0.66, 0.07, 0.07)), cached('bkBarMat', () => lam({ color: 0x8a8f99 })),
    (im, i, it) => setM(im, i, it.x, it.y, it.z, it.yaw));
  put(wheel, cached('bkWhl', () => { const g2 = new T.CylinderGeometry(0.28, 0.28, 0.12, 10); g2.rotateZ(Math.PI / 2); return g2; }),
    cached('bkWhlMat', () => lam({ color: 0x17181c })), (im, i, it) => setM(im, i, it.x, it.y, it.z, it.yaw));
  const BALC = [0xc1272d, 0xffd400, 0x2e7d32, 0x2456a8];
  put(balloon, cached('balGeo', () => new T.SphereGeometry(0.17, 8, 6)), cached('balMat', () => lam({ color: 0xffffff })),
    (im, i, it) => { setM(im, i, it.x, it.y, it.z); im.setColorAt(i, col.setHex(BALC[it.c])); });
  put(house, cached('houseGeo', () => new T.PlaneGeometry(4.4, 11.2)), cached('houseMat', () => new T.MeshBasicMaterial({ map: houseTex(T), side: T.DoubleSide })),
    (im, i, it) => { setM(im, i, it.x, it.y, it.z, it.yaw); im.setColorAt(i, col.setRGB(it.c, it.c, it.c * 0.98)); });
  // que Bong bóng: 1 LineSegments duy nhất
  if (stick.length) {
    const pos = new Float32Array(stick.length * 6);
    stick.forEach((s2, i) => { pos.set([s2.x0, s2.y0, s2.z0, s2.x1, s2.y1, s2.z1], i * 6); });
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    const ln = new T.LineSegments(lg, new T.LineBasicMaterial({ color: 0xd8d2c2 }));
    ln.frustumCulled = false; grp.add(ln);
  }
  K.ctx.scene.add(grp); st.mine.push(grp); st.noDisp.add(grp);
  // người bán hàng thật (realPerson) — cờ hoặc bong bóng trong tay
  for (const s2 of sellers) {
    const isFlag = s2.kind === 'flag';
    const p = (K.realPerson && K.realPerson(isFlag ? 0xd9342b : 0x1565c0, isFlag ? 'Bán cờ' : 'Bán bóng')) || null;
    if (!p) continue;
    const y = groundAt(K, s2.x, s2.z);
    p.position.set(s2.x, y, s2.z);
    p.rotation.y = s2.yaw;
    K.ctx.scene.add(p); st.mine.push(p); st.noDisp.add(p);
    if (isFlag) {
      const f = new T.Group();
      const pole = new T.Mesh(cached('sfPole', () => new T.CylinderGeometry(0.015, 0.02, 1.8, 5)), cached('sfPoleMat', () => lam({ color: 0xb08a5a })));
      pole.position.y = 0.9; f.add(pole);
      const geo = cached('sfCloth', () => { const g2 = new T.PlaneGeometry(0.55, 0.36); g2.translate(0.275, 0, 0); return g2; });
      const cloth = new T.Mesh(geo, cached('sfClothMat', () => new T.MeshLambertMaterial({ map: flagTex(T, false), side: T.DoubleSide })));
      cloth.position.set(0.02, 1.6, 0); f.add(cloth);
      if (!cam(p, f, { tay: 'P', diem: [0, 0.3, 0] })) {   // fist grips the pole; headless fallback:
        f.position.set(0.3, 0.9, 0.12); f.rotation.z = -0.12;   // float beside the seller
        p.add(f);
      }
    }
  }
}
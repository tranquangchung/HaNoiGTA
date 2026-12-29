// waymark.js — vật dẫn đường có THẬT thay cho cột sáng/vòng sáng trên trời (VIEC
// 2026-12-26). Mọi nhà dùng chung MỘT bộ hàm này; nhận THREE tường minh (addons
// lấy từ ctx). Quy tắc cứng: không AdditiveBlending, không hình trụ hở, không
// va chạm — quét cảnh (tools/studio/nobeam_test.py) phải ra 0.
//   makeFlag  — cờ cắm mép đường ~4,5 m, phất nhẹ (tự chạy, không cần nối vòng lặp)
//   makeGate  — hai lá cờ hai bên thành cổng, đi giữa (đường đua/chạy theo chặng)
//   makePaint — vạch sơn SAT ĐẤT đổi màu được (chờ đèn XANH: ch9 chụp ảnh, ch10 dzô)
//   makeTag   — tên + "!" trên đầu người (chỉ hiện khi gần ≤ 30 m)
//   kerbSpot  — tìm điểm mép đường gần (x,z) để cắm cờ, không cắm giữa đường/nước
import { KIT } from '../core/00_const.js';

// cờ đang dựng: phase riêng từng lá để không đồng loạt phất một kiểu
let flagN = 0;

export function makeFlag(THREE, color, opt) {
  opt = opt || {};
  const g = new THREE.Group();
  g.userData.waymark = 'flag';
  // VIEC round 2: cột 3 m, lá 1,1 x 0,7 m, viền trắng, tự sáng nhẹ (emissive —
  // KHÔNG additive/quầng) để thấy rõ từ 45 m, cả ban đêm.
  const poleMat = new THREE.MeshLambertMaterial({ color: 0xd8d8d8 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 4.6, 6), poleMat);
  pole.position.y = 2.3;
  const col = color != null ? color : KIT.uiGold;
  // unlit and saturated: a lit + emissive cloth burned out to cream in daylight
  const deep = (c) => { const k = new THREE.Color(c), h = {}; k.getHSL(h); return k.setHSL(h.h, Math.max(0.95, h.s), Math.min(0.42, h.l)); };
  const clothMat = new THREE.MeshBasicMaterial({ color: deep(col), side: THREE.DoubleSide });
  // viền trắng: 4 vạch biên quanh lá cờ (KHÔNG phải tấm trắng đặc sau lưng —
  // tấm đặc che mất màu lá cờ khi nhìn từ sau; VIEC round 2: cờ phải đọc được
  // màu từ cả hai phía, ban ngày lẫn ban đêm)
  const rimMat = new THREE.MeshLambertMaterial({
    color: 0xf5f5f5, emissive: 0xf5f5f5, emissiveIntensity: 0.15, side: THREE.DoubleSide,
  });
  // lá cờ: bản lề ở cột, vải lệch sang +x để xoay phất quanh cột
  const pivot = new THREE.Group();
  pivot.position.y = 4.55;
  pivot.scale.setScalar(1.75);   // cloth 1.9 x 1.2 m, above helmets and parked bikes
  const geo = new THREE.PlaneGeometry(1.1, 0.7, 6, 1);
  geo.translate(0.58, -0.39, 0);
  const cloth = new THREE.Mesh(geo, clothMat);
  const rim = new THREE.Group();
  const bar = (w, h, x, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), rimMat);
    m.position.set(x, y, -0.01);
    rim.add(m);
  };
  bar(1.16, 0.06, 0.58, -0.05);  // trên
  bar(1.16, 0.06, 0.58, -0.76);  // dưới
  bar(0.06, 0.74, 0.04, -0.39);  // trái (sát cột)
  bar(0.06, 0.74, 1.15, -0.39);  // phải
  pivot.add(rim, cloth);
  g.add(pole, pivot);
  // phất nhẹ: tự quay trong onBeforeRender — không cần ai tick, headless an toàn
  const ph = (flagN++) * 1.7;
  const wp = new THREE.Vector3();
  cloth.onBeforeRender = (rn, sc, cam) => {
    // far away the flag grows (x1 at 18 m .. x2 at 60 m) so it stays readable
    wp.setFromMatrixPosition(g.matrixWorld);
    const d = cam ? Math.hypot(cam.matrixWorld.elements[12] - wp.x, cam.matrixWorld.elements[14] - wp.z) : 0;
    g.scale.setScalar(1 + Math.min(1, Math.max(0, (d - 18) / 42)));
    const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
    pivot.rotation.y = Math.sin(t * 2.6 + ph) * 0.3;
    cloth.rotation.y = Math.sin(t * 3.4 + ph) * 0.12;
  };
  g.userData.setColor = (c) => clothMat.color.copy(deep(c));
  return g;
}

// cổng 2 cờ: đặt ở gốc nhóm, hai lá nằm hai bên trục X local (xoay group để
// vuông góc với đường). passed giữa hai lá = qua cổng.
export function makeGate(THREE, color, halfW) {
  const w = halfW || 3.2;
  const g = new THREE.Group();
  g.userData.waymark = 'gate';
  const a = makeFlag(THREE, color);
  const b = makeFlag(THREE, color);
  a.position.x = -w; b.position.x = w;
  g.add(a, b);
  g.userData.setColor = (c) => { a.userData.setColor(c); b.userData.setColor(c); };
  return g;
}

// Vạch sơn chữ nhật 2,5 x 4 m như ô dừng xe (VIEC round 2: không còn vòng tròn),
// sát đất, đổi màu được, không phát sáng. Dài 4 m theo trục Z local — xoay group
// nếu cần vuông góc với tim đường.
export function makePaint(THREE, color) {
  const g = new THREE.Group();
  g.userData.waymark = 'paint';
  const mat = new THREE.MeshBasicMaterial({
    color: color != null ? color : KIT.uiGreen, transparent: true, opacity: 0.9,
    depthWrite: false,
  });
  const W = 2.5, L = 4, t = 0.18;
  const strip = (w, l, x, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    g.add(m);
  };
  strip(W, t, 0, -(L / 2 - t / 2));       // đầu ngắn
  strip(W, t, 0, (L / 2 - t / 2));        // đuôi ngắn
  strip(t, L - 2 * t, -(W / 2 - t / 2), 0);
  strip(t, L - 2 * t, (W / 2 - t / 2), 0);
  g.userData.setColor = (c) => mat.color.set(c);
  return g;
}

// tên + "!" trên đầu người: sprite canvas, chỉ hiện khi gần (gọi setVisible)
export function makeTag(THREE, text, plain) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 72;
  const c2 = cv.getContext('2d');
  c2.font = 'bold 40px sans-serif';
  c2.textAlign = 'center'; c2.textBaseline = 'middle';
  c2.lineWidth = 6; c2.strokeStyle = 'rgba(0,0,0,0.85)';
  const s = String(text || '') + (plain ? '' : ' !');
  c2.strokeText(s, 128, 36, 246);
  c2.fillStyle = '#ffd166';
  c2.fillText(s, 128, 36, 246);
  const tex = new THREE.CanvasTexture(cv);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.2, 0.62, 1);
  sp.position.y = 2.55;
  sp.userData.waymark = 'tag';
  return sp;
}

// Tìm chỗ mép đường để cắm cờ quanh (x,z): cùng phép với kerb() của story.js —
// bám điểm cách tim đường >= 1.6 m, không nước, không dính collider. Trả null khi
// không tìm thấy (giữa cầu, trong nhà...) — người gọi rơi về vạch sơn hoặc bỏ cờ.
export function kerbSpot(city, x, z, fromX, fromZ) {
  const c = city || {};
  if (typeof c.offRoad !== 'function') return null;
  let onRoad = true;
  try { onRoad = c.offRoad(x, z) <= 0.8; } catch (e) { return null; }
  if (!onRoad) return { x, z };                       // đã ở mép/lòng lề rồi
  // VIEC round 2: ưu tiên mép đường PHÍA người chơi tới (fromX,fromZ) — cắm cờ
  // cùng bên với hướng đến, trong cùng phía thì chọn điểm gần đích nhất.
  let fx = 0, fz = 0;
  if (fromX != null && fromZ != null) {
    const dx = fromX - x, dz = fromZ - z, dl = Math.hypot(dx, dz) || 1;
    fx = dx / dl; fz = dz / dl;
  }
  let best = null, bestScore = 1e9;
  // VIEC round 2: ring widened 11 -> 16 m — around the lake (ch9) the kerb can be
  // farther than 11 m; early break below still picks the nearest same-side point.
  for (let r = 3; r <= 16; r += 0.5) {
    for (let k = 0; k < 16; k++) {
      const px = x + Math.cos((k + 0.5) * Math.PI / 8) * r;
      const pz = z + Math.sin((k + 0.5) * Math.PI / 8) * r;
      let ok = true;
      try {
        if (c.offRoad(px, pz) < 1.6) ok = false;
        else if (c.waterAt && c.waterAt(px, pz)) ok = false;
        else {
          const near = c.colliders && c.colliders.query ? c.colliders.query(px, pz, 0.8) : null;
          if (near && near.length) ok = false;
        }
      } catch (e) { ok = false; }
      if (!ok) continue;
      const ox = (px - x) / r, oz = (pz - z) / r;
      const side = (fx || fz) && (ox * fx + oz * fz) <= 0 ? 1000 : 0;   // phía ngược hướng tới: kém ưu tiên
      const score = side + r;
      if (score < bestScore) { bestScore = score; best = { x: px, z: pz }; }
    }
    if (best && bestScore <= 3.5) break;               // đã có điểm gần nhất cùng phía
  }
  return best;
}

// VIEC 2026-12-29 (đồ đạc giữa lòng đường): clearSpot — tìm khoảng đất trống gần
// (x,z) đủ chỗ cho một vật bán kính `radius`: nguyên vật phải ngoài tim đường
// (offRoad >= radius+0.4), không nước, không dính collider, không bịt ghế dân
// buôn (seats: mảng {x,z} từ ctx.sidejobs.seats()). Quét vòng tròn lan ra tới
// maxDist; trả {x, z, fx, fz} — (fx,fz) là vector đơn vị hướng về tim đường gần
// nhất để xoay vật hướng ra đường; null khi không tìm thấy (gọi tự rơi về điểm cũ).
export function clearSpot(city, x, z, radius, maxDist, seats) {
  const c = city || {};
  if (typeof c.offRoad !== 'function') return null;
  const R = radius || 1;
  const maxD = maxDist || 20;
  const need = R + 0.4;
  const sk = (seats || []).filter((s) => s && s.x != null);
  const faceRoad = (px, pz) => {                     // unit vector towards nearest road centre
    let fx = 0, fz = 1;
    try {
      const nr = c.roads && c.roads.nearest ? c.roads.nearest(px, pz) : null;
      const e = nr && nr.edge, na = e && c.roads.nodes[e.a], nb = e && c.roads.nodes[e.b];
      let tx, tz;
      if (na && nb) {
        const dx = nb.x - na.x, dz = nb.z - na.z, L2 = dx * dx + dz * dz || 1;
        let t = ((px - na.x) * dx + (pz - na.z) * dz) / L2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        tx = na.x + dx * t; tz = na.z + dz * t;
      } else if (nr && nr.node) { tx = nr.node.x; tz = nr.node.z; }
      if (tx != null) {
        const dx = tx - px, dz = tz - pz, dl = Math.hypot(dx, dz);
        if (dl > 0.01) { fx = dx / dl; fz = dz / dl; }
      }
    } catch (e) { /* keep default */ }
    return { fx, fz };
  };
  const good = (px, pz) => {
    try {
      if (c.offRoad(px, pz) < need) return false;
      if (c.waterAt && c.waterAt(px, pz)) return false;
      const near = c.colliders && c.colliders.query ? c.colliders.query(px, pz, need + 0.3) : null;
      if (near && near.length) return false;
      for (const s of sk) if (Math.hypot(s.x - px, s.z - pz) < 2.6) return false;
      return true;
    } catch (e) { return false; }
  };
  if (good(x, z)) { const f = faceRoad(x, z); return { x, z, fx: f.fx, fz: f.fz }; }
  for (let r = 1.5; r <= maxD; r += (r < 14 ? 1 : 2)) {
    const steps = Math.max(12, Math.round(r * 2.2));
    for (let k = 0; k < steps; k++) {
      const a = (k / steps) * Math.PI * 2 + r * 0.37;   // rotate each ring — no grid alignment
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (!good(px, pz)) continue;
      const f = faceRoad(px, pz);
      return { x: px, z: pz, fx: f.fx, fz: f.fz };
    }
  }
  return null;
}
// gj01_opera_plaza.js — GJ01 (WAVE 50 "GÓC GIỐNG THẬT"): Tràng Tiền – Nhà hát
// Lớn corner, mục (a) HÌNH KHỐI. Coverage scan 12/12/2026, đối chiếu 10 dòng
// SAI của các lần tham vấn PU07 (Plaza 2/10) + PV05 (Nhà hát 4/10):
//   S1-S7, S10 (massing, mái vòm + cột, cửa hàng + biển hiệu, tỉ lệ, vật liệu
//   đá/kính, Tân cổ điển, hai mái đốc ngói, độ cao bề thế) = COVERED by
//   PU07 + PV05 (đã merge int/v10). S8 cây vuông low-poly = COVERED
//   (scenery.js streetTrees: sấu/lăng/hoa sữa/xà cừ, hash pool quận 'french').
//   S9 quảng trường rộng + vạch kẻ = MỘT PHẦN: street.js kẻ làn/zebra toàn
//   map, PV05 đảo giao thông, Y10 apron trước nhà hát (W+10 × ~13.7 m,
//   landmarks_y10.js y10Forecourt). Còn thiếu đúng một chỗ: độ "rộng lớn"
//   của quảng trường — hai cánh nền đá nối dài apron ra hai đầu.
// Module này chỉ bổ sung đúng phần đó (NGUYEN_TAC_CODE: SỬA ĐÚNG CHỖ):
//   2 cánh nền đá hai tone + gờ đá + bồn cây + ghế đá + 2 cây tán lớn
//   (icosahedron chồng lớp — KHÔNG khối vuông, theo NGUOI_HN_SOI "thật =
//   chặt/dày/chật"), đặt KỀ bên apron Y10 (|lx| >= 45.4 > 44.85 = mép apron)
//   -> không chồng lấn geometry, không z-fight.
//   - Toạ độ từ opera frame (fitRect landmarks.json items.opera.ring,
//     hint [0,-1]): centre (554.6,511.1) W 79.7 D 40.7 ry 2.866 (gj03 probe).
//   - Draw budget: +1 mesh/tile -> tối đa +2 draw CẢ GÓC (cánh tây-xa thuộc
//     tile "1,0", cánh đông-near thuộc "1,0"+"1,1" — split theo centroid từng
//     part). Ngân sách GJ01 <= 8 (GH chia GJ01<=8, GJ02<=7, cả góc <=15).
//   - Không collider (lối đi + bồn cây thấp — decor precedent hf04/at12).
//   - Guards: tile gate {"1,0","1,1"}, service-road drift anchor (gj03
//     pattern, t_1_0), building-ring pip reject, fail-safe [].
const OP = { x: 554.6, z: 511.1, W: 79.7, D: 40.7, ry: 2.866 };
// drift guard: con hẻm dịch vụ mà apron ôm quanh (đã kiểm OSM 12/12/2026,
// gj03 dùng đúng anchor này — cùng một vùng lõi)
const AN = { a: [529, 480], b: [511, 476], cls: 'service', w: 4.0 };
// palette — khớp FC của landmarks_y10.js (cùng quảng trường, cùng vật liệu)
const C = {
  pave: 0xb0aa9c, paveB: 0x9f998c, curb: 0x77726a,
  hedge: 0x4f8a3c, hedgeDk: 0x3f7a35, flower: 0xb02a1e, flowerB: 0xd9a441,
  trunk: 0x5a4330, leaf: 0x4f8a3c, leafDk: 0x3f7a35,
  wood: 0x5a4330, metal: 0x4a4d52,
};
// cánh nền: local lx từ ±45.4 đến ±62.4 (rộng 17), lz 21.3..33.4 (sâu 12.1)
const WING = { x0: 45.4, x1: 62.4, z0: 21.3, z1: 33.4 };

// ---------- geometry helpers (gj03 convention) ----------
function box(T, w, h, d, x, y, z) {
  const g = new T.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  return g;
}
function cyl(T, rt, rb, h, x, y, z, seg) {
  const g = new T.CylinderGeometry(rt, rb, h, seg || 10);
  g.translate(x, y + h / 2, z);
  return g;
}
function blob(T, r, x, y, z, sx, sy, sz) {
  const g = new T.IcosahedronGeometry(r, 1);
  g.scale(sx || 1.15, sy || 0.85, sz || 1.15);
  g.translate(x, y, z);
  return g;
}
function pt(g, col, lx, lz) { return { g, col, lx, lz }; }

// ---------- spatial helpers (gj03 verbatim) ----------
function segD2(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
  const t = L2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / L2));
  const cx = ax + vx * t, cz = az + vz * t;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}
function polyD(pts, x, z) {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const d2 = segD2(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (d2 < best) best = d2;
  }
  return Math.sqrt(best);
}
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
// opera-local -> world (landmarks.js frame() maths)
function toWorld(lx, lz) {
  const s = Math.sin(OP.ry), c = Math.cos(OP.ry);
  return { x: OP.x + lx * c + lz * s, z: OP.z - lx * s + lz * c };
}

// ---------- một cánh quảng trường (local space; sgn = +1 / -1 hai bên) ----------
function wingParts(T, sgn) {
  const out = [];
  const xc = sgn * (WING.x0 + WING.x1) / 2;          // tâm cánh (±53.9)
  const w = WING.x1 - WING.x0;                        // 17
  const zc = (WING.z0 + WING.z1) / 2;                 // 27.35
  const d = WING.z1 - WING.z0;                        // 12.1
  // nền đá hai tone + 3 đường joint đá tối (nhô 1.5 cm — mạch đá thật, không
  // z-fight vì cao hơn mặt nền)
  out.push(pt(box(T, w, 0.10, d, xc, 0, zc), C.pave, xc, zc));
  for (const jx of [sgn * (WING.x0 + 3.5), sgn * (WING.x0 + 8.5), sgn * (WING.x0 + 13.5)]) {
    out.push(pt(box(T, 0.2, 0.115, d, jx, 0, zc), C.paveB, jx, zc));
  }
  // gờ đá mép đường (nối dài gờ apron Y10 tại lz 34.05) + gờ đầu cánh
  out.push(pt(box(T, w, 0.18, 0.65, xc, 0, WING.z1 + 0.325), C.curb, xc, WING.z1 + 0.3));
  out.push(pt(box(T, 0.6, 0.16, d + 1.3, sgn * (WING.x1 + 0.3), 0, zc + 0.3), C.curb, sgn * (WING.x1 + 0.3), zc));
  // 2 bồn cây + hoa (mép đường, kiểu bồn đá quảng trường Hà Nội)
  for (const px of [sgn * (WING.x0 + 3.1), sgn * (WING.x1 - 3.1)]) {
    out.push(pt(box(T, 1.5, 0.45, 1.5, px, 0, 31.6), C.curb, px, 31.6));
    out.push(pt(box(T, 1.3, 0.35, 1.3, px, 0.45, 31.6), C.hedgeDk, px, 31.6));
    out.push(pt(blob(T, 0.12, px - 0.4, 0.92, 31.3, 1, 0.8, 1), C.flower, px, 31.6));
    out.push(pt(blob(T, 0.12, px + 0.35, 0.92, 31.9, 1, 0.8, 1), C.flowerB, px, 31.6));
  }
  // 2 ghế đá hướng về nhà hát (backrest phía +lz — quay ra phía đường)
  for (const bx of [sgn * (WING.x0 + 6.1), sgn * (WING.x0 + 11.1)]) {
    out.push(pt(box(T, 1.7, 0.07, 0.42, bx, 0.44, 24.5), C.wood, bx, 24.5));
    out.push(pt(box(T, 1.7, 0.34, 0.06, bx, 0.62, 24.72), C.wood, bx, 24.7));
    out.push(pt(box(T, 0.08, 0.44, 0.38, bx - 0.7, 0, 24.5), C.metal, bx, 24.5));
    out.push(pt(box(T, 0.08, 0.44, 0.38, bx + 0.7, 0, 24.5), C.metal, bx, 24.5));
  }
  // cây tán lớn đầu cánh (thân + 4 khối icosahedron chồng lớp — sấu/xà cừ
  // tán rộng ~4.5 m, cao ~6.3 m; KHÔNG phải khối vuông low-poly)
  const tx = sgn * (WING.x1 - 2.9), tz = 24.0;
  out.push(pt(cyl(T, 0.16, 0.3, 3.4, tx, 0, tz, 8), C.trunk, tx, tz));
  out.push(pt(blob(T, 2.0, tx, 3.9, tz, 1.2, 0.8, 1.2), C.leaf, tx, tz));
  out.push(pt(blob(T, 1.55, tx + sgn * 0.9, 4.9, tz + 0.4, 1.1, 0.8, 1.1), C.leafDk, tx, tz));
  out.push(pt(blob(T, 1.45, tx - sgn * 0.7, 4.7, tz - 0.55, 1.1, 0.8, 1.1), C.leaf, tx, tz));
  out.push(pt(blob(T, 1.15, tx + sgn * 0.15, 5.7, tz + 0.05, 1.05, 0.85, 1.05), C.leafDk, tx, tz));
  return out;
}

// ---------- bake (QR03/gj03 convention, verbatim shape) ----------
let MAT = null;
function bake(THREE, parts, name) {
  if (!parts.length) return null;
  let n = 0;
  for (const p of parts) { const g = p.g.index ? p.g.toNonIndexed() : p.g; n += g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    const cnt = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    const cr = Math.pow(((p.col >> 16) & 255) / 255, 2.2); // sRGB -> linear (in-tree census)
    const cg = Math.pow(((p.col >> 8) & 255) / 255, 2.2);
    const cb = Math.pow((p.col & 255) / 255, 2.2);
    for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = cr; col[(o + i) * 3 + 1] = cg; col[(o + i) * 3 + 2] = cb; }
    o += cnt;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const na = geo.attributes.normal.array; // renormalise after transforms
  for (let i = 0; i < na.length; i += 3) {
    const l = Math.hypot(na[i], na[i + 1], na[i + 2]) || 1;
    na[i] /= l; na[i + 1] /= l; na[i + 2] /= l;
  }
  geo.computeBoundingSphere();
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- export ----------
const TILES = [[1, 0], [1, 1]]; // hai tile chứa đôi cánh (z 461..508, x 504..624)
export function gj01OperaPlaza(THREE, data, key) {
  const out = [];
  const K = String(key || '');
  const pr = K.split(',').map(Number);
  if (pr.length !== 2 || !TILES.some((t) => t[0] === pr[0] && t[1] === pr[1])) return out;
  if (!data || !Array.isArray(data.roads)) return out;
  const roads = data.roads;
  // drift guard: hẻm dịch vụ cạnh apron phải còn nguyên vị trí (gj03 pattern)
  let road = false;
  for (const r of roads) {
    if (r.cls !== AN.cls) continue;
    if (Math.abs((r.width || 0) - AN.w) > 0.6) continue;
    if (polyD(r.pts, AN.a[0], AN.a[1]) <= 6 && polyD(r.pts, AN.b[0], AN.b[1]) <= 6) { road = true; break; }
  }
  if (!road) return out; // data drifted: fail safe
  // pip reject: tâm hai cánh không nằm trong building nào
  for (const sgn of [1, -1]) {
    const w = toWorld(sgn * (WING.x0 + WING.x1) / 2, (WING.z0 + WING.z1) / 2);
    for (const b of (data.buildings || [])) {
      if (b.ring && b.ring.length > 2 && pip(w.x, w.z, b.ring)) return out;
    }
  }
  // build: mọi part world-transform ngay; gom theo tile của anchor (lx,lz)
  const groups = { '1,0': [], '1,1': [] };
  for (const sgn of [1, -1]) {
    for (const p of wingParts(THREE, sgn)) {
      const w = toWorld(p.lx, p.lz);
      const t = [Math.floor(w.x / 500), Math.floor(w.z / 500)].join(',');
      if (!groups[t]) continue; // ngoài đôi cánh -> bỏ (chỉ 2 tile này)
      p.g.rotateY(OP.ry);
      p.g.translate(OP.x, 0, OP.z);
      groups[t].push(p);
    }
  }
  // chỉ bake group của tile đang build (mỗi tile 1 mesh -> cả góc tối đa 2 draw)
  const t = pr[0] + ',' + pr[1];
  const m = bake(THREE, groups[t], 'gj01-opera-plaza-' + t.replace(',', '_'));
  if (m) out.push(m);
  if (typeof window !== 'undefined') {
    window.__gj01 = window.__gj01 || { draws: 0 };
    window.__gj01.draws += out.length;
  }
  return out;
}
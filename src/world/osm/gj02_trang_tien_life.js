// gj02_trang_tien_life.js — GJ02 (WAVE 50 "GÓC GIỐNG THẬT"): Tràng Tiền – Nhà
// hát Lớn corner, mục (b) ĐỜI SỐNG PHỐ. Coverage scan 12/12/2026:
//   - Buildings + biển hiệu trên facade = COVERED (PU07 sign bands Tràng Tiền
//     Plaza, WL03/metropole chi tiết, houses.js buildShopfronts trên OSM
//     buildings, shopfront.js atlas biển hiệu tiếng Việt).
//   - Cây đúng loài = COVERED (scenery.js streetTrees, pool 'french'
//     lag/xc/su dọc Tràng Tiền).
//   - ĐÈN ĐƯỜNG = COVERED (lamps_main theo tuyến phố).
//   - CÒN THIẾU (đã kiểm profiles.js: KHÔNG có profile riêng cho phố Tràng
//     Tiền -> AP.real=false -> street.js rơi nhánh thưa w>=8: 28% scooter /
//     8% cây / 6% biển, KHÔNG ghế nhựa, KHÔNG hàng rong, xe đỗ thưa):
//     mật độ đời sống vỉa hè + quảng trường trước nhà hát đúng NGUOI_HN_SOI
//     "thật = bừa/chật/dày": xe máy đỗ kín mép đường, ghế nhựa + bàn café,
//     xe hàng rong, cụm biển hiệu dọc phố, cột điện + dây điện chằng chịt,
//     biển tên phố "PHỐ TRÀNG TIỀN" (tên thật — streets.json/OSM).
//   - Toạ độ kiểm OSM 12/12/2026 (an offline script osm5a): tim phố Tràng Tiền
//     (536,469)->(595,456); hẻm dịch vụ (529,480)->(511,476); kem Tràng
//     Tiền 35 (GJ03) tại (535.0,477.2) — mọi đồ đặt cách kiosk >= 5 m,
//     KHÔNG trùng footprint.
//   - Draw budget: +4 mesh CẢ GÓC (scooter row / cụm đời sống / cột + dây /
//     biển tên phố). Ngân sách GJ02 <= 7 (GH chia GJ01<=8, GJ02<=7, cả góc
//     <=15; GJ01 chiếm <=2 -> dư chỗ).
//   - Không collider (đồ decor lối đi — precedent hf04/at12 decor pool).
//   - Guards: tile gate "1,0", service-road drift anchor (gj03 pattern),
//     building-ring pip reject tại 5 anchor, fail-safe [].
import { registerGlobe } from './night.js';
import { parkedScooter } from './parked.js';

const KEY_I = 1, KEY_J = 0; // tile gate "1,0" (toàn bộ góc z 456..494 < 500)
const AN = { a: [529, 480], b: [511, 476], cls: 'service', w: 4.0 };
// tim phố Tràng Tiền (OSM osm5a 12/12/2026) + vector dọc/vuông
const F = { a: [536, 469], b: [595, 456] };
const FD = [F.b[0] - F.a[0], F.b[1] - F.a[1]];             // [59,-13]
const FLEN = Math.hypot(FD[0], FD[1]);                     // 60.41
const DU = [FD[0] / FLEN, FD[1] / FLEN];                   // unit dọc phố
const NU = [DU[1] * -1, DU[0]];                            // vuông phố, phía
                                                            // nhà hát (+z)
const TH = Math.atan2(NU[0], NU[1]);                       // ~0.216 rad
// điểm trên vỉa hè: t theo tim phố (0..1), off mét về phía nhà hát
function ptF(t, off) {
  return [F.a[0] + FD[0] * t + NU[0] * off, F.a[1] + FD[1] * t + NU[1] * off];
}
// palette (khớp in-tree: FC landmarks_y10 + hf04 props)
const C = {
  poleC: 0x8f8a80, wire: 0x17181a, traf: 0x6a6f74, metal: 0x4a4d52,
  wood: 0x5a4330, steel: 0xcfd4d8, canopyR: 0xb02a1e, canopyB: 0x1e4b8f,
  signRed: 0xb02a1e, signBlue: 0x1e4b8f, signYel: 0xd9a441,
  signWhite: 0xe8e4da, signGreen: 0x2f6b46, glyph: 0x1a1a1a,
  stoolR: 0xb02a1e, stoolB: 0x2456a8, stoolG: 0x2f7a46, stoolY: 0xd9a441,
  tableTop: 0x8c1f2f, board: 0xf2efe4,
};
const BODY_TINT = [0x2b2f36, 0x8c1f2f, 0x27418c, 0x3a3f45, 0x7a1f1f, 0x1f4a3a, 0x555a61];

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
// bánh xe: rotateX TRƯỚC khi translate (đúc tại gốc rồi mới đặt — tránh lật)
function wheel(T, r, w, x, y, z, seg) {
  const g = new T.CylinderGeometry(r, r, w, seg || 10);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  return g;
}
function pt(g, col) { return { g, col }; }
// dây điện: segment tròn giữa 2 điểm (parked.js tube pattern, radial 3)
function wireSeg(T, a, b, r) {
  const av = new T.Vector3(a[0], a[1], a[2]);
  const dv = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = new T.CylinderGeometry(r, r, dv.length(), 3, 1, true);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dv.clone().normalize()));
  const m = av.addScaledVector(dv, 0.5);
  return g.translate(m.x, m.y, m.z);
}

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
// jitter tất định (mulberry32 rút gọn — không cần seed ổn định giữa các lần
// build vì danh sách đặt tay, jitter chỉ làm méo tự nhiên)
function jit(i, amp) { return (((i * 2654435761) >>> 0) % 1000) / 1000 * amp * 2 - amp; }

// ---------- xe máy đỗ (parkedScooter geometry, tint panel trắng) ----------
// danh sách đặt tay: [x, z, yaw] — 3 hàng, 17 xe, cách kiosk GJ03 >= 5 m
const SCOOT_ROWS = [
  // hàng A: mép nam tim phố Tràng Tiền (vỉa hè phía nhà hát), đỗ kín 8 xe
  ...[0.10, 0.189, 0.277, 0.366, 0.454, 0.543, 0.631, 0.720].map((t, i) => {
    const p = ptF(t, 2.9);
    return [p[0], p[1], TH + jit(i, 0.14)];
  }),
  // hàng B: hẻm dịch vụ cạnh apron, 5 xe đỗ nghiêng (vỉa hè thật đỗ lệch)
  ...[0.15, 0.325, 0.50, 0.675, 0.85].map((t, i) => {
    const x = AN.a[0] + (AN.b[0] - AN.a[0]) * t + 0.2169 * 2.3;
    const z = AN.a[1] + (AN.b[1] - AN.a[1]) * t - 0.9762 * 2.3;
    return [x, z, 2.924 + jit(i + 31, 0.22)];
  }),
  // hàng C: apron phía đông kiosk kem (535.0,477.2) — đỗ nghiêng 4 xe
  ...[[545.0, 473.0], [549.3, 472.0], [553.6, 471.0], [557.9, 470.0]].map((p, i) => [p[0], p[1], TH + jit(i + 57, 0.3)]),
];
function scooterParts(T) {
  const out = [];
  const base = parkedScooter(T); // geometry merge sẵn, có color attr (non-indexed)
  SCOOT_ROWS.forEach((s, i) => {
    const g = base.clone();
    // panel thân trắng (r=g=b>0.9) -> màu xe tint; chi tiết tối giữ nguyên
    const ca = g.attributes.color.array;
    const tint = BODY_TINT[i % BODY_TINT.length];
    const cr = Math.pow(((tint >> 16) & 255) / 255, 2.2);
    const cg = Math.pow(((tint >> 8) & 255) / 255, 2.2);
    const cb = Math.pow((tint & 255) / 255, 2.2);
    for (let k = 0; k < ca.length; k += 3) {
      if (ca[k] > 0.9 && ca[k + 1] > 0.9 && ca[k + 2] > 0.9) { ca[k] = cr; ca[k + 1] = cg; ca[k + 2] = cb; }
    }
    g.rotateY(s[2]);
    g.translate(s[0], 0, s[1]);
    out.push({ g, col: null }); // col null = giữ color attr sẵn
  });
  return out;
}

// ---------- cụm đời sống: ghế nhựa + bàn + xe hàng + biển hiệu ----------
function lifeParts(T) {
  const out = [];
  // 3 cụm cafe ghế nhựa trên apron (sát mép đường, kiểu quán trước nhà hát)
  const CLUSTERS = [[549.0, 481.5], [556.0, 479.8], [563.0, 478.0]];
  const STOOL = [C.stoolR, C.stoolB, C.stoolG, C.stoolY];
  CLUSTERS.forEach((c, ci) => {
    out.push(pt(cyl(T, 0.05, 0.06, 0.72, c[0], 0, c[1], 6), C.metal));           // chân bàn
    out.push(pt(cyl(T, 0.45, 0.45, 0.05, c[0], 0.72, c[1], 12), C.tableTop));    // mặt bàn
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + ci * 0.7 + 0.4;
      const sx = c[0] + Math.cos(a) * 0.95, sz = c[1] + Math.sin(a) * 0.95;
      out.push(pt(cyl(T, 0.17, 0.14, 0.45, sx, 0, sz, 8), STOOL[(ci + k) % 4])); // ghế nhựa
    }
    // 2 biển A-frame dựng nghiêng gần cụm (menu/qr — không vẽ chữ giả)
    out.push(pt(box(T, 0.5, 0.7, 0.04, c[0] + 1.5, 0, c[1] + 0.6), C.board));
    out.push(pt(box(T, 0.34, 0.2, 0.02, c[0] + 1.5, 0.42, c[1] + 0.57), C.glyph));
  });
  // 2 xe hàng rong trên vỉa hè tim phố (off 3.4 m — trong lề w>=8)
  const CARTS = [[0.55, 1], [0.85, -1]]; // [t, hướng mui]
  CARTS.forEach((ct, ci) => {
    const p = ptF(ct[0], 3.4);
    const x = p[0], z = p[1], yaw = TH + jit(ci + 11, 0.1);
    const add = (g, col) => { g.rotateY(yaw); g.translate(x, 0, z); out.push(pt(g, col)); };
    add(box(T, 1.7, 0.85, 0.95, 0, 0.35, 0), ci ? C.steel : C.wood);             // thân xe
    add(wheel(T, 0.32, 0.06, -0.55, 0.32, 0.5), C.wire);                         // bánh
    add(wheel(T, 0.32, 0.06, 0.55, 0.32, 0.5), C.wire);
    for (const lx of [-0.75, 0.75]) for (const lz of [-0.38, 0.38]) {
      add(cyl(T, 0.025, 0.025, 1.85, lx, 0, lz, 4), C.metal);                    // chân chống mui
    }
    add(box(T, 1.95, 0.06, 1.25, 0, 1.85, 0), ci ? C.canopyB : C.canopyR);       // mui
    add(box(T, 0.4, 0.25, 0.35, -0.4, 1.2, 0.1), C.signYel);                     // hàng
    add(box(T, 0.35, 0.2, 0.3, 0.15, 1.2, -0.15), C.stoolG);
    add(box(T, 0.3, 0.3, 0.28, 0.5, 1.2, 0.2), C.signRed);
  });
  // 7 biển hiệu dựng dọc vỉa hè (off 4.3 m — mép building), bảng màu + 3 vạch
  // chữ tối TƯƠNG TRƯNG (quy tắc at12: không vẽ chữ giả)
  const SIGNS = [
    [0.08, C.signRed], [0.20, C.signBlue], [0.33, C.signYel], [0.46, C.signWhite],
    [0.60, C.signGreen], [0.74, C.signRed], [0.88, C.signBlue],
  ];
  SIGNS.forEach((s, i) => {
    const p = ptF(s[0], 4.3);
    const x = p[0], z = p[1], yaw = TH + jit(i + 71, 0.08);
    const add = (g, col) => { g.rotateY(yaw); g.translate(x, 0, z); out.push(pt(g, col)); };
    add(box(T, 0.09, 2.4, 0.09, 0, 0, 0), C.metal);                              // cột biển
    add(box(T, 0.6, 1.15, 0.08, 0, 2.45, 0), s[1]);                              // bảng
    for (let k = 0; k < 3; k++) {
      add(box(T, 0.42, 0.07, 0.02, 0, 3.30 + k * -0.28, -0.05), C.glyph);        // vạch chữ
    }
  });
  return out;
}

// ---------- cột điện + dây chằng chịt (5 cột, 4 nhịp, 3 dây/nhịp) ----------
const POLE_TS = [0.06, 0.28, 0.50, 0.72, 0.94];
function poleTop(t, lat) { // điểm gắn dây trên đỉnh cột i (lat = mép ngang, mét)
  const p = ptF(t, 3.8);
  return [p[0] + NU[0] * lat, 6.95, p[1] + NU[1] * lat];
}
function wireParts(T) {
  const out = [];
  const tops = POLE_TS.map((t) => ptF(t, 3.8));
  tops.forEach((p, i) => {
    out.push(pt(cyl(T, 0.11, 0.13, 7.6, p[0], 0, p[1], 8), C.poleC));           // thân cột
    const arm = box(T, 0.08, 0.08, 1.2, 0, 6.95, 0); arm.rotateY(TH); arm.translate(p[0], 0, p[1]);
    out.push(pt(arm, C.poleC));                                                 // xà ngang
    out.push(pt(cyl(T, 0.03, 0.03, 0.14, p[0] - 0.5 * NU[0], 7.03, p[1] - 0.5 * NU[1], 4), C.board));
    out.push(pt(cyl(T, 0.03, 0.03, 0.14, p[0] + 0.5 * NU[0], 7.03, p[1] + 0.5 * NU[1], 4), C.board));
    if (i === 1 || i === 3) {                                                   // máy biến áp
      out.push(pt(cyl(T, 0.2, 0.2, 0.55, p[0] + 0.42 * NU[0], 5.6, p[1] + 0.42 * NU[1], 8), C.traf));
    }
    if (i === 0 || i === 2 || i === 4) {                                        // dây xuống phố
      const a = [p[0], 7.2, p[1]];
      const b = [p[0] + 2.4 * NU[0], 5.6, p[1] + 2.4 * NU[1]];
      out.push(pt(wireSeg(T, a, b, 0.02), C.wire));
    }
  });
  for (let i = 0; i + 1 < tops.length; i++) {                                   // dây span có võng
    for (const lat of [-0.5, 0, 0.5]) {
      const a = poleTop(POLE_TS[i], lat), b = poleTop(POLE_TS[i + 1], lat);
      const m = [(a[0] + b[0]) / 2, a[1] - 0.45, (a[2] + b[2]) / 2];
      out.push(pt(wireSeg(T, a, m, 0.022), C.wire));
      out.push(pt(wireSeg(T, m, b, 0.022), C.wire));
    }
  }
  return out;
}

// ---------- biển tên phố "PHỐ TRÀNG TIỀN" (tên thật; canvas node-safe) ----------
let __nameTex = null, __nameTried = false;
function getNameTex(T) {
  if (__nameTried) return __nameTex;
  __nameTried = true;
  if (typeof document === 'undefined') return null; // offline tools: bảng trơn
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#f2efe4'; g.fillRect(0, 0, 512, 128);             // nền trắng ngà
  g.strokeStyle = '#b02a1e'; g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 116);                                    // viền đỏ
  g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const font = (px) => 'bold ' + px + 'px "DejaVu Sans", sans-serif';
  g.font = font(46); g.fillText('PHỐ TRÀNG TIỀN', 256, 50);
  g.font = font(26); g.fillText('Quận Hoàn Kiếm', 256, 98);
  __nameTex = new T.CanvasTexture(cv);
  __nameTex.colorSpace = T.SRGBColorSpace;
  __nameTex.anisotropy = 4;
  return __nameTex;
}

// ---------- bake (gj03 convention; p.col === null -> giữ color attr sẵn) ----------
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
    if (p.col === null && g.attributes.color) {
      col.set(g.attributes.color.array.subarray(0, cnt * 3), o * 3); // scooter tint sẵn
    } else {
      const cr = Math.pow(((p.col >> 16) & 255) / 255, 2.2); // sRGB -> linear
      const cg = Math.pow(((p.col >> 8) & 255) / 255, 2.2);
      const cb = Math.pow((p.col & 255) / 255, 2.2);
      for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = cr; col[(o + i) * 3 + 1] = cg; col[(o + i) * 3 + 2] = cb; }
    }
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

let SMAT = null;
function nameSign(T) {
  const tex = getNameTex(T);
  const p = ptF(POLE_TS[0], 3.8); // gắn mặt trước cột điện số 0
  const sg = new T.PlaneGeometry(1.7, 0.42);
  // mặt biển hướng ra lòng đường (-NU), gắn mặt trước cột số 0, cao 3.1 m
  sg.rotateY(TH + Math.PI);
  sg.translate(p[0] - 0.14 * NU[0], 3.1, p[1] - 0.14 * NU[1]);
  if (!SMAT) {
    SMAT = tex
      ? new T.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.85, metalness: 0 })
      : new T.MeshStandardMaterial({ color: C.board, roughness: 0.85, metalness: 0 });
    SMAT.name = 'gj02-trang-tien-name';
    registerGlobe(SMAT); // night.js drives emissiveIntensity — no real-time lights
  }
  const m = new T.Mesh(sg, SMAT);
  m.name = 'gj02-trang-tien-name';
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------- export ----------
const ANCHORS = [ptF(0.45, 2.9), ptF(0.85, 3.4), ptF(0.5, 3.8), ptF(0.06, 3.8), [556.0, 479.8]];
export function gj02TrangTienLife(THREE, data, key) {
  const out = [];
  const K = String(key || '');
  const pr = K.split(',').map(Number);
  if (pr.length !== 2 || pr[0] !== KEY_I || pr[1] !== KEY_J) return out;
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
  // pip reject: 5 anchor (dàn xe A, xe hàng, cột, cột biển, cụm ghế) không
  // nằm trong building nào
  for (const a of ANCHORS) {
    for (const b of (data.buildings || [])) {
      if (b.ring && b.ring.length > 2 && pip(a[0], a[1], b.ring)) return out;
    }
  }
  const s1 = bake(THREE, scooterParts(THREE), 'gj02-scooter-rows');
  if (s1) out.push(s1);
  const s2 = bake(THREE, lifeParts(THREE), 'gj02-street-life');
  if (s2) out.push(s2);
  const s3 = bake(THREE, wireParts(THREE), 'gj02-poles-wires');
  if (s3) out.push(s3);
  out.push(nameSign(THREE));
  if (typeof window !== 'undefined') {
    window.__gj02 = { built: out.length, draws: out.length };
  }
  return out;
}
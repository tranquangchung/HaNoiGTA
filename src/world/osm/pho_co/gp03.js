// gp03.js — GP03 WAVE 65 (fp1): street-life band for Hang Gai.
//   (1) giàn phơi: laundry poles + hung cloth on 2nd-3rd floor facades
//   (2) dense band of UPPERCASE VN-diabetic shop signs + blue house-number
//       plates: own canvas atlas (DejaVu Sans bold, auto-shrink), placed at the
//       19 real OSM shop anchors of px01_signs.js slug "hanggai" (same x,z,nx,nz)
//   (3) 3 cây sấu on the sidewalk (profile street.trees 0.05 — OQ has few trees)
//   (4) cờ đỏ sao vàng: flags.js buildFlags on the corridor fronts (<=5 IM draws)
// Sources: stock/thamkhao photos (hang-bac/1.jpg, hang-bac/2.jpg, hang-buom/1.jpg,
//   hang-ma/1.jpg, hang-ma/2.jpg, san-van-dong-hang-day/1.jpg — see PHIẾU in done.txt)
//   + street_profiles/hang-gai.js palette/heights. No colliders, deterministic,
//   merged vertex-colour meshes: faces 1 + frames 1 + racks 1 + trees 1 + flags <=5.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../core/00_const.js';
import { buildFlags } from '../flags.js';

// [x, z, nx, nz] — px01_signs.js slug "hanggai" rows (OSM shop fronts on the route)
const ANCH = [
  [-129.89, -376.47, 0.766, -0.643], [-138.59, -379.14, 0.012, -1.0],
  [-148.69, -382.39, 0.043, -0.999], [-163.03, -379.24, 0.209, -0.978],
  [-168.26, -402.81, -0.08, 0.997], [-197.09, -398.21, 0.924, 0.382],
  [-198.76, -394.06, 0.97, 0.242], [-200.63, -392.7, 0.0, 1.0],
  [-233.87, -373.78, 0.548, 0.837], [-224.84, -354.44, -0.586, -0.811],
  [-244.11, -343.88, -0.59, -0.808], [-255.32, -354.03, 0.547, 0.837],
  [-267.05, -324.97, -0.527, -0.85], [-283.65, -334.58, 0.583, 0.812],
  [-300.89, -305.58, -0.984, -0.177], [-313.59, -295.84, -0.555, -0.832],
  [-326.79, -309.59, 0.651, 0.759], [-340.44, -295.75, 0.399, 0.917],
  [-344.42, -292.88, 0.581, 0.814],
];
// UPPERCASE sign text with diacritics (photos: hang-buom/1.jpg stacked bands,
// hang-ma/2.jpg shop signs, san-van-dong-hang-day/1.jpg white-on-blue)
const TXT = [
  'PHỞ HÀNG GAI', 'GÀ MỘC', 'CÀ PHÊ NGON', 'QUẦN ÁO LỤA', 'ĐÈN LỒNG',
  'NƯỚC MẮM', 'GỖ MỸ NGHỆ', 'ÁO DÀI', 'SỬA CHỮA', 'IN ẤN',
  'BÁNH CHÈ', 'QUÀ TẶNG', 'HOME SHOP', 'ĐIỆN LẠNH', 'MỸ PHẨM',
  'GIÀY DÉP', 'PHỤ KIỆN', 'TRÀ SỮA', 'SỮA CHẢY',
];
const TXT2 = [
  'NHÀ THUỐC', 'TƯ VẤN', 'KHÁCH SẠN', 'VÁY TÚT', 'ĐÔI DÉP',
  'KHO LỤA', 'QUẦN BÔNG', 'PHỐ CU',
];
const BG = ['#a83232', '#e0c060', '#2e5f8a', '#7a1f1f', '#1d5c3a']; // photo 2.jpg bands
const NUMBG = '#1d4e8a'; // san-van-dong-hang-day/1.jpg blue number plate
const CLOTH = ['#7a86c9', '#c9c2b0', '#8a4f3d', '#4f6e8a', '#b04a3a'];
const COLS = 8, CW = 256, CH = 64, ROWS = 8, CELL_N = COLS * ROWS;
const FRAME_CELL = ANCH.length * 3; // last cell = blank white (frames, tinted dark)

let T = null;
function paint(geo, r, g, b) {
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; }
  geo.setAttribute('color', new T.BufferAttribute(col, 3));
  return geo;
}
let __tex = null;
function getAtlas() {
  if (typeof document === 'undefined') return null; // node guard
  if (__tex) return __tex;
  const cv = document.createElement('canvas');
  cv.width = COLS * CW; cv.height = ROWS * CH;
  const g = cv.getContext('2d');
  g.fillStyle = '#101418'; g.fillRect(0, 0, cv.width, cv.height);
  for (let c = 0; c < FRAME_CELL; c++) {
    const i = Math.floor(c / 3), slot = c % 3;
    const x0 = (c % COLS) * CW, y0 = Math.floor(c / COLS) * CH;
    if (slot === 1) { // house-number plate: blue bg, white digits
      g.fillStyle = NUMBG; g.fillRect(x0, y0, CW, CH);
      g.fillStyle = '#ffffff'; g.font = 'bold 40px "DejaVu Sans", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(12 + i * 3), x0 + CW / 2, y0 + CH / 2 + 2);
      continue;
    }
    const txt = slot === 0 ? TXT[i] : TXT2[i % TXT2.length];
    const hex = BG[(i + slot) % BG.length];
    g.fillStyle = hex; g.fillRect(x0, y0, CW, CH);
    g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 3;
    g.strokeRect(x0 + 4, y0 + 4, CW - 8, CH - 8);
    let fs = 34; g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif';
    const w = g.measureText(txt).width;
    if (w > 236) { fs = Math.max(13, Math.floor(fs * 236 / w)); g.font = 'bold ' + fs + 'px "DejaVu Sans", sans-serif'; }
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(txt, x0 + CW / 2, y0 + CH / 2 + 2);
  }
  { // blank white frame cell
    const c = FRAME_CELL, x0 = (c % COLS) * CW, y0 = Math.floor(c / COLS) * CH;
    g.fillStyle = '#ffffff'; g.fillRect(x0, y0, CW, CH);
  }
  __tex = new T.CanvasTexture(cv);
  __tex.colorSpace = T.SRGBColorSpace;
  __tex.anisotropy = 4;
  return __tex;
}
let __mat = null;
function getMat(tex) {
  if (__mat) return __mat; // shared, never disposed (tiny; survives unload)
  __mat = new T.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.9, metalness: 0 });
  return __mat;
}
function cellUV(geo, cell) {
  const cx = cell % COLS, cy = Math.floor(cy0(cell));
  const u0 = cx / COLS, uw = 1 / COLS;
  const vTop = 1 - cy / ROWS, vh = 1 / ROWS; // CanvasTexture flipY: canvas row 0 = v 1
  const uv = geo.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * uw, vTop - vh + uv.getY(k) * vh);
  uv.needsUpdate = true;
  return geo;
}
function cy0(cell) { return Math.floor(cell / COLS); }

export function buildGp03(THREE, ctx) {
  T = THREE;
  const group = new T.Group();
  group.name = 'gp03';
  const gy = ctx && Number.isFinite(ctx.groundY && ctx.groundY(-235, -334)) ? ctx.groundY(-235, -334) : 0;
  const rng = mulberry32(20261212);
  const tex = getAtlas();
  if (!tex) return { group, draws: 0 };
  const mat = getMat(tex);
  const faces = [], frames = [], racks = [], wood = [];
  const hex = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
  for (let i = 0; i < ANCH.length; i++) {
    const [x, z, nx, nz] = ANCH[i];
    const nl = Math.hypot(nx, nz) || 1;
    const ux = nx / nl, uz = nz / nl; // outward normal toward the street
    const tx = -uz, tz = ux; // facade tangent
    const ry = Math.atan2(ux, uz);
    const off = (d, s) => [x + ux * d + tx * s, z + uz * d + tz * s];
    // main sign + frame (hang-buom/1.jpg: band overlapping floors 1-2)
    const w1 = 1.5 + rng() * 0.9;
    let [px, pz] = off(0.09, 0);
    let fg = cellUV(new T.PlaneGeometry(w1, 0.6), i * 3);
    paint(fg, 1, 1, 1); fg.rotateY(ry); fg.translate(px, gy + 2.9 + (i % 3) * 0.35, pz);
    faces.push(fg);
    let bg = cellUV(new T.BoxGeometry(w1 + 0.12, 0.72, 0.06), FRAME_CELL);
    paint(bg, ...hex('#2a2622')); bg.rotateY(ry); bg.translate(px, gy + 2.9 + (i % 3) * 0.35, pz);
    frames.push(bg);
    // house-number plate (san-van-dong-hang-day/1.jpg: small blue plate by the door)
    [px, pz] = off(0.09, 0.8);
    const pg = cellUV(new T.PlaneGeometry(0.34, 0.26), i * 3 + 1);
    paint(pg, 1, 1, 1); pg.rotateY(ry); pg.translate(px, gy + 2.25, pz);
    faces.push(pg);
    // second-tier sign, offset along the facade (photo 2.jpg: stacked bands)
    const w2 = 1.1 + rng() * 0.5;
    [px, pz] = off(0.09, -0.6 - rng() * 0.5);
    const sg = cellUV(new T.PlaneGeometry(w2, 0.5), i * 3 + 2);
    paint(sg, 1, 1, 1); sg.rotateY(ry); sg.translate(px, gy + 4.4 + (i % 2) * 0.3, pz);
    faces.push(sg);
    bg = cellUV(new T.BoxGeometry(w2 + 0.12, 0.62, 0.06), FRAME_CELL);
    paint(bg, ...hex('#2a2622')); bg.rotateY(ry); bg.translate(px, gy + 4.4 + (i % 2) * 0.3, pz);
    frames.push(bg);
    // giàn phơi on every other front: two poles + hung cloth (2nd-3rd floor)
    if (i % 2 === 0) {
      for (const y of [6.5, 7.7]) {
        [px, pz] = off(0.45, 0);
        const pole = new T.BoxGeometry(1.8, 0.06, 0.06);
        paint(pole, ...hex('#8b8f94'));
        pole.rotateY(ry + Math.PI / 2); pole.translate(px, gy + y, pz);
        racks.push(pole);
        for (let k = 0; k < 3; k++) {
          [px, pz] = off(0.42, -0.6 + k * 0.6);
          const cl = new T.PlaneGeometry(0.55, 0.75);
          paint(cl, ...hex(CLOTH[(i + k) % CLOTH.length]));
          cl.rotateY(ry); cl.translate(px, gy + y - 0.45, pz);
          racks.push(cl);
        }
      }
    }
  }
  // 3 cây sấu on the sidewalk (hang-ma/1.jpg: canopy over the road edge)
  for (const i of [3, 9, 15]) {
    const [x, z, nx, nz] = ANCH[i];
    const nl = Math.hypot(nx, nz) || 1;
    const tx = -(nz / nl), tz = nx / nl;
    const px = x - (nx / nl) * 0.7, pz = z - (nz / nl) * 0.7;
    const trunk = new T.CylinderGeometry(0.11, 0.15, 2.8, 6);
    paint(trunk, ...hex('#6b4a33')); trunk.translate(px, gy + 1.4, pz);
    wood.push(trunk);
    const c1 = new T.IcosahedronGeometry(1.5, 1);
    paint(c1, ...hex('#4f7a3a')); c1.translate(px, gy + 3.6, pz);
    wood.push(c1);
    const c2 = new T.IcosahedronGeometry(1.1, 1);
    paint(c2, ...hex('#5d8a46')); c2.translate(px + tx * 0.7, gy + 4.6, pz + tz * 0.7);
    wood.push(c2);
  }
  // GX84 BUG9601: 2 đa cổ thụ giữa/trước nhà (ảnh 002/011: thân > 0.8 m,
  // rễ khí sinh buông xuống đất, tán che tầng 2) — mesh wood sẵn = +0 draws.
  for (const i of [5, 13]) {
    const [x, z, nx, nz] = ANCH[i];
    const nl = Math.hypot(nx, nz) || 1;
    const bx = x + (nx / nl) * 0.35, bz = z + (nz / nl) * 0.35;
    const trunk = new T.CylinderGeometry(0.42, 0.62, 4.6, 8);
    paint(trunk, ...hex('#7a5a3a')); trunk.translate(bx, gy + 2.3, bz);
    wood.push(trunk);
    for (let k = 0; k < 5; k++) {                        // bệ rễ khí sinh
      const a = (k / 5) * 6.283 + 0.4;
      const rt = new T.BoxGeometry(0.16, 2.6, 0.16);
      paint(rt, ...hex('#6b4a33'));
      rt.rotateZ(0.16 * Math.cos(a)); rt.rotateX(0.16 * Math.sin(a));
      rt.translate(bx + Math.cos(a) * 0.55, gy + 1.2, bz + Math.sin(a) * 0.55);
      wood.push(rt);
    }
    const c1 = new T.IcosahedronGeometry(2.7, 1);
    paint(c1, ...hex('#4f7a3a')); c1.translate(bx, gy + 6.4, bz);
    wood.push(c1);
    const c2 = new T.IcosahedronGeometry(2.0, 1);
    paint(c2, ...hex('#5d8a46')); c2.translate(bx + 1.2, gy + 7.6, bz + 0.8);
    wood.push(c2);
  }
  // GX84 BUG9602: tường kem bong tróc + graffiti/bích họa (ảnh 012: chữ
  // bubble trắng + vệt sơn xanh tung tóe), cửa gỗ xanh rêu (012 phải,
  // cửa sổ 001 #2F4F4F) — mesh frames sẵn = +0 draws.
  for (const i of [1, 6, 11, 16]) {
    const [x, z, nx, nz] = ANCH[i];
    const nl = Math.hypot(nx, nz) || 1;
    const ux = nx / nl, uz = nz / nl, tx = -uz, tz = ux;
    const ry = Math.atan2(ux, uz);
    const off = (d, s) => [x + ux * d + tx * s, z + uz * d + tz * s];
    let [px, pz] = off(0.06, 0);
    const mur = new T.PlaneGeometry(2.2, 1.1);
    paint(mur, ...hex('#dfe3e6')); mur.rotateY(ry); mur.translate(px, gy + 1.5, pz);
    frames.push(mur);
    for (const [s, dy] of [[-0.9, 0.75], [0.8, 0.8], [-0.5, -0.7], [0.9, -0.6]]) {
      [px, pz] = off(0.05, s);
      const st = new T.BoxGeometry(0.5, 0.28, 0.03);
      paint(st, ...hex('#3f8fc9')); st.rotateY(ry); st.translate(px, gy + 1.5 + dy, pz);
      frames.push(st);
    }
    [px, pz] = off(0.07, 1.6);
    const dr = new T.BoxGeometry(0.9, 2.0, 0.07);
    paint(dr, ...hex('#2e5b4f')); dr.rotateY(ry); dr.translate(px, gy + 1.0, pz);
    frames.push(dr);
  }
  // GX84 BUG9603: 2 xe đẩy hàng tĩnh dừng mép lòng đường (ảnh 008: thúng
  // nhựa neon, nón lá) — KHÔNG collider (gp03 rule; precedents pc16:
  // vendors = pedestrians); vendor DI CHUYỂN thuộc GX61/25_traffic.js.
  for (const i of [4, 12]) {
    const [x, z, nx, nz] = ANCH[i];
    const nl = Math.hypot(nx, nz) || 1;
    const ux = nx / nl, uz = nz / nl, tx = -uz, tz = ux;
    const ry = Math.atan2(ux, uz);
    const cx = x + ux * 2.3, cz = z + uz * 2.3;
    const body = new T.BoxGeometry(1.5, 0.5, 0.9);
    paint(body, ...hex('#8a6a42')); body.rotateY(ry); body.translate(cx, gy + 0.55, cz);
    frames.push(body);
    for (const s of [-0.5, 0.5]) {                       // 2 bánh, trục dọc đường
      const wh = new T.CylinderGeometry(0.28, 0.28, 0.06, 10);
      paint(wh, ...hex('#2a2622'));
      wh.rotateX(Math.PI / 2); wh.rotateY(ry + Math.PI / 2);
      wh.translate(cx + ux * s, gy + 0.28, cz + uz * s);
      frames.push(wh);
    }
    const loads = [['#d23f6e', 0.5, 0.95, -0.25], ['#2f6fd0', 0.45, 0.9, 0.2],
      ['#35a04a', 0.4, 0.85, 0.05]];
    for (const [col, w, y, s] of loads) {
      const b = new T.BoxGeometry(w, 0.35, w * 0.8);
      paint(b, ...hex(col)); b.rotateY(ry + 0.2);
      b.translate(cx + tx * s, gy + y, cz + tz * s);
      frames.push(b);
    }
    const hat = new T.ConeGeometry(0.35, 0.22, 10);
    paint(hat, ...hex('#d8c07a')); hat.translate(cx + tx * 0.1, gy + 1.25, cz + tz * 0.1);
    frames.push(hat);
  }
  const mf = new T.MeshLambertMaterial({ vertexColors: true });
  // IcosahedronGeometry is non-indexed, Plane/Box/Cylinder are indexed:
  // mergeGeometries requires all-or-none indexed -> normalise to non-indexed.
  const ni = (arr) => mergeGeometries(arr.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  if (faces.length) {
    const m = new T.Mesh(ni(faces), mat);
    m.name = 'gp03_faces'; m.userData.detail = true; group.add(m);
  }
  if (frames.length) {
    const m = new T.Mesh(ni(frames), mf);
    m.name = 'gp03_frames'; m.userData.detail = true; group.add(m);
  }
  if (racks.length) {
    const m = new T.Mesh(ni(racks), mf);
    m.name = 'gp03_racks'; m.userData.detail = true; group.add(m);
  }
  if (wood.length) {
    const m = new T.Mesh(ni(wood), mf);
    m.name = 'gp03_trees'; m.userData.detail = true; group.add(m);
  }
  // national flags on the corridor fronts (same-side consecutive anchors)
  const segs = [];
  for (let i = 0; i + 1 < ANCH.length; i++) {
    const a = ANCH[i], b = ANCH[i + 1];
    if (a[2] * b[2] + a[3] * b[3] < 0.7) continue; // facade turns: skip
    segs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], floors: 3 + (i % 3), nx: (a[2] + b[2]) / 2, nz: (a[3] + b[3]) / 2 });
  }
  let draws = group.children.length;
  try {
    const fg = buildFlags(THREE, segs, 650065);
    for (const m of fg.children.slice()) {
      m.userData.detail = true; m.userData.noCast = true;
      group.add(m);
    }
  } catch (e) { /* flags optional */ }
  draws = group.children.length;
  return { group, draws };
}
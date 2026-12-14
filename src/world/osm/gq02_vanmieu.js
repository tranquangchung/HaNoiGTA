// gq02_vanmieu.js — GQ02 (WAVE 65, P3): sign pass + power wires for the Văn Miếu –
// Quốc Tử Giám temple district (BACKLOG.md:1149). Zone-scoped, static:
//   (a) SIGNS — thick trade-word boards (canvas atlas, same technique as
//       street_signs/shopfront/pr12: ONE 1024² CanvasTexture + per-instance UV
//       cell offsets via onBeforeCompile). Temple-district palette: muted
//       ochre/green/oxblood backgrounds with cream/gold caps, NO neon — the
//       district is quiet scholarly streets (q20 profile: sparse shops, 2-4
//       floors). Words are generic trade terms only (no real brands/people).
//   (b) WIRES — reuses pr11_cables.buildPr11Cables (Z24 pole rules verbatim:
//       6.5 m column, cross-arm 6.1 m, kerb offset w/2+0.35, 3-strand sag
//       bundles) restricted to the 13 temple-district streets, which are NOT
//       in pr11's BUSIEST-20 list, so no overlap with the map-wide pass.
// Draws: boards 1 + brackets 1 + pr11 group 4 = 6 InstancedMesh draws <= +15.
// Placement guard: board centre never on a carriageway — roadAt returns
// [distance m, drawn width m]; slots with distance < width/2 are skipped and
// counted in C.onRoad (rare: junction/curve geometry puts the kerb offset back
// inside the drawn carriageway). Deterministic: all skips/jitter from hash01
// of (street, distance).
import { buildPr11Cables } from './pr11_cables.js';
import { roadAt, roadWidthAt, streetNames, streetLines } from './profiles.js';

const ATLAS = 1024;
const V_COLS = 4, V_W = 128, V_H = 384;
const H_COLS = 4, H_W = 256, H_H = 64;
// Temple-district palette: muted, weathered (phiếu đối chiếu: tường trắng-xám-vàng
// ngả màu, mái ngói tối; ảnh van-mieu-mon/2, van-mieu-quoc-tu-giam/3).
const V_WORDS = [
  ['SÁCH', '#1f3a5c', '#ffe9b0'], ['NHÀ THUỐC', '#2c4a3a', '#f3e9c8'],
  ['QUẦN ÁO', '#7a2e2e', '#ffe9b0'], ['CÀ PHÊ', '#3a2a1a', '#e8c07a'],
  ['TẠP HÓA', '#5b4632', '#f7ead2'], ['PHOTO', '#37474f', '#eceff1'],
];
const H_WORDS = [
  ['NHÀ THUỐC', '#2c4a3a', '#f3e9c8'], ['TẠP HÓA', '#5b4632', '#f7ead2'],
  ['QUẦN ÁO', '#7a2e2e', '#ffe9b0'], ['CÀ PHÊ', '#3a2a1a', '#e8c07a'],
  ['SÁCH - VĂN PHÒNG PHẨM', '#233c5c', '#eaf2ff'], ['TIỆC CƯỠI', '#6b1f2a', '#ffd9a0'],
  ['IN ẤN - CHO THUÊ', '#37474f', '#eceff1'], ['KEM - NƯỚC DỊP', '#00566b', '#e0f7fa'],
];
// 13 streets of the q20 temple profile (street_profiles/q20_kham_thien_van_mieu.js)
const VM_STREETS = [
  'Phố Quốc Tử Giám', 'Phố Văn Miếu', 'Phố Ngô Tất Tố', 'Phố Ngô Sỹ Liên',
  'Phố Cao Bá Quát', 'Phố Nguyễn Khuyến', 'Phố Trần Quý Cáp', 'Phố Yên Thế',
  'Phố Nguyễn Như Đổ', 'Phố Bích Câu', 'Phố Đặng Trần Côn', 'Phố Hồ Giám',
  'Phố Phan Phu Tiên',
];
const STEP = 18;        // m between sign slots
const KEEP = 0.72;      // keep-probability (q20: 'shop thưa' — sparse shops)
const BRACKET_COL = 0x2f3438;

function hash01(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function polyLen(pts) { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; }
function atDist(pts, d) {
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1];
    const L = Math.hypot(dx, dz);
    if (acc + L >= d && L > 0) {
      const t = (d - acc) / L;
      return { x: pts[i - 1][0] + dx * t, z: pts[i - 1][1] + dz * t, dx: dx / L, dz: dz / L };
    }
    acc += L;
  }
  return null;
}

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const names = streetNames();
  if (!names || !names.length) return null;
  const maxB = 260;
  const C = { signs: 0, streets: 0, missing: [], onRoad: 0, errs: 0, poles: 0, spans: 0 };
  if (typeof window !== 'undefined') window.__gq02 = C;

  // ---------- atlas ----------
  let tex = null;
  try {
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = cv.height = ATLAS;
      const g = cv.getContext('2d');
      g.fillStyle = '#101010'; g.fillRect(0, 0, ATLAS, ATLAS);
      const cell = (x, y, w, h, bg, fg) => {
        g.fillStyle = bg; g.fillRect(x, y, w, h);
        const gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.26)');
        g.fillStyle = gr; g.fillRect(x, y, w, h);
        g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, w - 12, h - 12);
      };
      for (let i = 0; i < V_WORDS.length; i++) {           // vertical: stacked chars
        const [t, bg, fg] = V_WORDS[i];
        const x = (i % V_COLS) * V_W, y = ((i / V_COLS) | 0) * V_H;
        cell(x, y, V_W, V_H, bg, fg);
        const chars = t.replace(/\s+/g, ''), pad = 24, lh = (V_H - pad * 2) / chars.length;
        const fs = Math.min(lh * 0.8, V_W * 0.72);
        g.font = '800 ' + fs.toFixed(0) + 'px "DejaVu Sans", sans-serif';
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (let k = 0; k < chars.length; k++) g.fillText(chars[k], x + V_W / 2, y + pad + lh * (k + 0.5));
      }
      for (let i = 0; i < H_WORDS.length; i++) {           // horizontal: condensed line
        const [t, bg, fg] = H_WORDS[i];
        const x = 512 + (i % H_COLS) * H_W, y = ((i / H_COLS) | 0) * H_H;
        cell(x, y, H_W, H_H, bg, fg);
        const s = t.toLocaleUpperCase('vi');
        g.font = '800 30px "DejaVu Sans", sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        const w = g.measureText(s).width, mx = H_W - 26;
        g.save(); g.translate(x + H_W / 2, y + H_H / 2 + 1);
        if (w > mx) g.scale(mx / w, 1);
        g.fillStyle = fg; g.fillText(s, 0, 0); g.restore();
      }
      tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
  } catch (e) { C.errs++; tex = null; }
  const cellRect = (vert, idx) => vert
    ? [(idx % V_COLS) * V_W / ATLAS, 1 - (((idx / V_COLS) | 0) + 1) * V_H / ATLAS, V_W / ATLAS, V_H / ATLAS]
    : [512 / ATLAS + (idx % H_COLS) * H_W / ATLAS, 1 - (((idx / H_COLS) | 0) + 1) * H_H / ATLAS, H_W / ATLAS, H_H / ATLAS];

  // ---------- board geometry (pr12 double-sided quad pattern) ----------
  const bg = new THREE.BufferGeometry();
  const e = 0.012;
  bg.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.5, -0.5, e, 0.5, -0.5, e, 0.5, 0.5, e, -0.5, 0.5, e,
    0.5, -0.5, -e, -0.5, -0.5, -e, -0.5, 0.5, -e, 0.5, 0.5, -e], 3));
  bg.setAttribute('normal', new THREE.Float32BufferAttribute([
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
  bg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
  bg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const aCell = new THREE.InstancedBufferAttribute(new Float32Array(maxB * 4), 4);
  bg.setAttribute('aCell', aCell);
  const bm = tex
    ? new THREE.MeshLambertMaterial({ map: tex })
    : new THREE.MeshLambertMaterial({ color: 0x6a5a3a });
  if (tex) {
    bm.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aCell;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = aCell.xy + uv * aCell.zw;\n#endif');
    };
    bm.customProgramCacheKey = () => 'gq02-sign-boards';
  }
  const boards = new THREE.InstancedMesh(bg, bm, maxB);
  boards.count = 0; boards.frustumCulled = false; boards.name = 'gq02-boards';
  const kg = new THREE.BoxGeometry(1, 1, 1);
  const brackets = new THREE.InstancedMesh(kg, new THREE.MeshLambertMaterial({ color: BRACKET_COL }), maxB);
  brackets.count = 0; brackets.frustumCulled = false; brackets.name = 'gq02-brackets';
  boards.castShadow = brackets.castShadow = false;
  const group = new THREE.Group(); group.name = 'gq02-vanmieu';
  group.add(boards, brackets);
  ctx.scene.add(group);

  // ---------- placement pass (static, deterministic) ----------
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const place = (px, py, pz, yaw, sx, sy, sz, vert, idx) => {
    Q.setFromAxisAngle(UP, yaw);
    M.compose(V.set(px, py, pz), Q, S.set(sx, sy, sz));
    boards.setMatrixAt(C.signs, M);
    aCell.setXYZW(C.signs, cellRect(vert, idx)[0], cellRect(vert, idx)[1], cellRect(vert, idx)[2], cellRect(vert, idx)[3]);
    // bracket: short arm from the facade side to the board back (front = +z local)
    const bx = px - Math.sin(yaw) * 0.3, bz = pz - Math.cos(yaw) * 0.3;
    Q.setFromAxisAngle(UP, yaw);
    M.compose(V.set(bx, py, bz), Q, S.set(0.07, 0.07, 0.55));
    brackets.setMatrixAt(C.signs, M);
    C.signs++;
  };
  for (let si = 0; si < VM_STREETS.length; si++) {
    const ni = names.indexOf(VM_STREETS[si]);
    if (ni < 0) { C.missing.push(VM_STREETS[si]); continue; }
    C.streets++;
    for (const pts of streetLines(ni)) {
      if (!pts || pts.length < 2) continue;
      const total = polyLen(pts);
      if (total < 60) continue;
      let slot = 0;
      for (let d = 14; d < total - 14; d += STEP, slot++) {
        const p = atDist(pts, d);
        if (!p) continue;
        const mid = atDist(pts, total / 2) || p;
        const w = roadWidthAt(mid.x, mid.z) || 7;
        const side = (slot % 2 === 0) ? 1 : -1;
        const off = w / 2 + 0.9;                 // kerb + 0.9: board over the shopfront, off roadway
        const px = p.x + (-p.dz) * off * side, pz = p.z + (p.dx) * off * side;
        const ra = roadAt(px, pz);                      // [distance m, drawn width m]
        if (ra[0] < ra[1] / 2) { C.onRoad++; continue; } // guard: never on carriageway
        if (hash01(si * 997 + d) > KEEP) continue;      // sparse shops (q20 temple profile)
        if (C.signs >= maxB) break;
        const vert = hash01(si * 31 + d * 7) < 0.3;
        const yaw = Math.atan2(mid.x - px, mid.z - pz); // front (+z) faces the roadway
        const h = 2.7 + hash01(si * 13 + d * 3) * 0.7;  // 2.7-3.4 m above kerb
        if (vert) place(px, h + 0.48, pz, yaw, 0.34, 0.96, 1, true, (si + slot) % V_WORDS.length);
        else place(px, h, pz, yaw, 1.35, 0.34, 1, false, (si + slot) % H_WORDS.length);
      }
    }
  }
  boards.count = C.signs; brackets.count = C.signs;
  boards.instanceMatrix.needsUpdate = true; brackets.instanceMatrix.needsUpdate = true;
  aCell.needsUpdate = true;

  // ---------- wires: pr11 Z24 pass restricted to the 13 temple streets ----------
  const wire = buildPr11Cables(THREE, {
    isWater: city.waterAt || (() => false),
    groundY: city.groundY || (() => 0),
    colliders: null,                 // airborne/kerb items only; no collider pass here
    streets: VM_STREETS,
  });
  ctx.scene.add(wire.group);
  C.poles = wire.stats.poles; C.spans = wire.stats.spans;
  C.draws = 2 + 4;                   // boards + brackets + pr11(poles/cables/xfmr/cab)

  return { id: 'gq02vm', update() { }, group, stats: () => C };
}
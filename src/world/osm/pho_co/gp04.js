// gp04.js — GP04 (WAVE 65): P1 Phố cổ — GÓC HÀNG QUẠT (dispatcher 12/12/2026).
// Nhà ống theo OSM building centers (249 way trong 40 m polyline Hàng Quạt;
// OSM KHÔNG có building:levels/height — 0/398 tag census → số tầng từ PHIẾU
// ảnh thật GC05/GC09/HB1/MA1/BUOM1: 4-6 tầng nhà ống, xen 1-2 tầng mái ngói,
// mặt tiền 3.6-5.0 m; xem backlog_claims/GP04/PROGRESS.md GIẢ ĐỊNH G1/G2).
// Đời sống phố: giàn phơi, bồn nước inox, mái tôn, ghế nhựa, awning sọc, cờ đỏ
// sao vàng, lồng đèn, dây điện chằng chịt (ảnh HB1/HB2/GD05/MA2/BUOM1/GC08).
// Biển hiệu: 18 tên shop/cafe OSM thật trong 45 m + số nhà tuần tự (G5/G6);
// chữ IN HOA có dấu trên canvas atlas 512x128/cell, auto-shrink.
// Draws: 4 (statics vertex-colour / signs atlas / flags / wires LineSegments).
// Data: assets/osm/pho_co/GP04.json — sinh từ OSM maps.mail.ru 12/12/2026.
import { registerPhoCo } from './index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const FLOOR = 3.3, SHOP_H = 3.2;
const AREA = { x: -323.0, z: -435.5, r: 130 };
const WALL_DARK = 0x8a8478, STEEL = 0x8a8a8a, TANK = 0xb8bcc0, POLE = 0x9a968c;
const TILE = 0x5a4034, TRUNK = [0.353, 0.275, 0.196];
const LEAF = [[0.184, 0.365, 0.165], [0.247, 0.478, 0.2], [0.333, 0.573, 0.235]];
const SIGN_BG = [0xc02020, 0xe8c020, 0x2060c0, 0x208040, 0xf0ece0, 0xd87820];
const GENERIC = ['PHỞ', 'BÚN CHẢ', 'CÀ PHÊ', 'BIA HƠI', 'CHÈ', 'BÁNH MÌ',
  'QUẦN ÁO', 'GIÀY DÉP', 'MỸ PHẨM', 'TÀI LIỄN', 'NHA THUỐC', 'SỬA CHỮA'];
const DBG = (typeof window !== 'undefined')
  ? (window.__gp04 = { state: 'init', err: null, houses: 0, signs: 0, flags: 0, draws: 0 }) : null;

function nrm(a, b, c) {
  const L = Math.hypot(a, b, c) || 1; return [a / L, b / L, c / L];
}
function vquad(P, N, C, a, b, c, d, col) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = nrm(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
  const r = Math.pow(((col >> 16) & 255) / 255, 2.2);
  const g = Math.pow(((col >> 8) & 255) / 255, 2.2);
  const bl = Math.pow((col & 255) / 255, 2.2);
  for (const p of [a, b, c, d]) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(r, g, bl); }
}
function uquad(SP, UV, a, b, c, d, cell) {
  const u = (cell % 4) / 4, v = 1 - (((cell / 4) | 0) + 1) / 16;
  const uw = 1 / 4, vh = 1 / 16;
  for (const [p, q] of [[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [d, [0, 1]]]) {
    SP.push(p[0], p[1], p[2]); UV.push(u + q[0] * uw, v + q[1] * vh);
  }
}

function build(ctx) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'gp04-hangquat';
  const geos = [], cols = [];
  ctx.load('pho_co/GP04.json').then((D) => {
    if (!group.parent) return; // unloaded before data landed
    try { fill(ctx, group, geos, cols, D); } catch (e) {
      if (DBG) { DBG.err = String((e && e.message) || e).slice(0, 120); DBG.state = 'err'; }
      console.warn('gp04', e);
    }
  });
  return { group, cols, geos, draws: 0 };
}

function fill(ctx, group, geos, cols, D) {
  const THREE = ctx.THREE;
  const st = D.street;
  const sx = st.bx - st.ax, sz = st.bz - st.az, SL = Math.hypot(sx, sz) || 1;
  const ux = sx / SL, uz = sz / SL;
  const P = [], N = [], C = [], SP = [], UV = [], cells = [];
  const gy = (x, z) => (typeof ctx.groundY === 'function') ? ctx.groundY(x, z) : 0;
  const seed = (i, m) => ((i * 2654435761) >>> 0) % m;
  // houses
  D.houses.forEach((h, i) => {
    const H = h.fl * FLOOR;
    // normal: from house toward its projection on the street line
    const t = Math.max(0, Math.min(1, ((h.x - st.ax) * sx + (h.z - st.az) * sz) / (SL * SL)));
    const px = st.ax + t * sx, pz = st.az + t * sz;
    let nx = px - h.x, nz = pz - h.z;
    const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const th = Math.atan2(nx, nz); // rotateY mapping +Z -> n
    const y0 = gy(h.x, h.z);
    const front = [h.x + nx * h.dep / 2, h.z + nz * h.dep / 2];
    const wall = h.wall;
    const box = (w, hh, dp, ox, oy, oz, col, rot) => {
      const g = new THREE.BoxGeometry(w, hh, dp);
      if (rot !== false) g.rotateY(th);
      g.translate(h.x + ox, y0 + oy, h.z + oz);
      paint(g, THREE, col); geos.push(g); return g;
    };
    box(h.w, H, h.dep, 0, H / 2, 0, wall);                       // thân nhà
    box(h.w + 0.16, 0.5, h.dep + 0.16, 0, H + 0.25, 0, shade(wall)); // dư thủ mái (parapet)
    if (h.roof) { // mái ngói nghiêng: prism 3 cạnh
      const rg = new THREE.CylinderGeometry(h.w * 0.36, h.w * 0.36, h.dep + 0.3, 3, 1);
      rg.rotateZ(Math.PI / 2); rg.rotateY(th); rg.translate(h.x, y0 + H + h.w * 0.16, h.z);
      paint(rg, THREE, TILE); geos.push(rg);
    } else if (seed(i, 3) === 0) { // bồn nước inox trên mái
      const tg = new THREE.CylinderGeometry(0.45, 0.45, 0.9, 8);
      tg.translate(h.x + nx * 0.8, y0 + H + 0.95, h.z + nz * 0.8);
      paint(tg, THREE, TANK); geos.push(tg);
    }
    // giàn phơi: 2 thanh + tấm cloth
    if (h.fl >= 3 && seed(i, 2) === 0) {
      for (const fy of [0.62, 0.78]) {
        const bg = new THREE.BoxGeometry(h.w * 0.8, 0.06, 1.6);
        bg.rotateY(th); bg.translate(h.x + nx * (h.dep / 2 + 0.8), y0 + H * fy, h.z + nz * (h.dep / 2 + 0.8));
        paint(bg, THREE, STEEL); geos.push(bg);
      }
      vquad(P, N, C, [front[0] - ux * 1.2, y0 + H * 0.78, front[1] - uz * 1.2],
        [front[0] + ux * 1.2, y0 + H * 0.78, front[1] + uz * 1.2],
        [front[0] + ux * 1.2, y0 + H * 0.66, front[1] + uz * 1.2],
        [front[0] - ux * 1.2, y0 + H * 0.66, front[1] - uz * 1.2], 0xd8e0e8);
    }
    // awning sọc trước hàng
    const hasShop = D.shops.some((s) => Math.hypot(s.x - h.x, s.z - h.z) < 12);
    if (hasShop) {
      const aw = seed(i, 5);
      const cA = aw === 0 ? 0x2a6fd0 : aw === 1 ? 0x2a7a4a : 0xe8e4d8;
      const cB = aw === 0 ? 0xf0f0f0 : aw === 1 ? 0xf0f0f0 : 0xc02020;
      const w = h.w + 0.3, ns = 6;
      for (let s = 0; s < ns; s++) {
        const o0 = -w / 2 + (w / ns) * s, o1 = o0 + w / ns;
        const col = s % 2 ? cB : cA;
        const a = [front[0] + ux * o0, y0 + SHOP_H + 0.55, front[1] + uz * o0];
        const b = [front[0] + ux * o1, y0 + SHOP_H + 0.55, front[1] + uz * o1];
        const c = [front[0] + ux * o1 + nx * 1.0, y0 + SHOP_H + 0.2, front[1] + uz * o1 + nz * 1.0];
        const d = [front[0] + ux * o0 + nx * 1.0, y0 + SHOP_H + 0.2, front[1] + uz * o0 + nz * 1.0];
        vquad(P, N, C, a, b, c, d, col);
      }
    }
    // cửa + cửa sổ mỗi tầng (ảnh GC09/HB2/MA1/BUOM1: cửa gỗ sẫm, ô cửa tối,
    // một số ô sáng đèn vàng ấm buổi tối)
    const fq = (o, yb, yt, half, col) => {
      const p = (oo, yy) => [front[0] + ux * oo + nx * 0.05, y0 + yy, front[1] + uz * oo + nz * 0.05];
      vquad(P, N, C, p(o - half, yb), p(o + half, yb), p(o + half, yt), p(o - half, yt), col);
    };
    fq(0, 0.02, 2.2, 0.6, 0x3a2a1a); // cửa chính
    for (let f = 1; f < h.fl; f++) {
      for (let k = 0; k < 2; k++) {
        const o = (k ? 1 : -1) * h.w * 0.22;
        const lit = seed(i * 7 + f * 3 + k, 4) === 0; // ~25% ô sáng đèn ấm
        fq(o, f * FLOOR + 0.9, f * FLOOR + 2.1, 0.45, lit ? 0xd8b060 : 0x24303c);
      }
    }
    // biển hiệu + số nhà (atlas cell)
    const shop = D.shops.find((s) => Math.hypot(s.x - h.x, s.z - h.z) < 12);
    const name = shop ? shop.n : GENERIC[seed(i, GENERIC.length)];
    const cell = cells.length;
    cells.push({ name: name.toUpperCase(), num: String(2 + (h.side ? 1 : 0) + i * 2), bg: SIGN_BG[seed(i, SIGN_BG.length)] });
    const bw = Math.min(h.w * 0.92, 3.4), bh = 0.55, by = y0 + SHOP_H + 0.75;
    uquad(SP, UV, [front[0] - ux * bw / 2 + nx * 0.06, by, front[1] - uz * bw / 2 + nz * 0.06],
      [front[0] + ux * bw / 2 + nx * 0.06, by, front[1] + uz * bw / 2 + nz * 0.06],
      [front[0] + ux * bw / 2 + nx * 0.06, by + bh, front[1] + uz * bw / 2 + nz * 0.06],
      [front[0] - ux * bw / 2 + nx * 0.06, by + bh, front[1] - uz * bw / 2 + nz * 0.06], cell);
    if (DBG) DBG.signs++;
    // cờ đỏ sao vàng + lồng đèn
    if (seed(i, 3) === 0) {
      const fy = y0 + H - 1.1;
      cells.flags = cells.flags || [];
      cells.flags.push({ x: front[0] + nx * 0.25 - ux * 0.45, z: front[1] + nz * 0.25 - uz * 0.45, y: fy, w: 0.9, h: 0.6 });
      if (DBG) DBG.flags++;
    }
    if (hasShop && seed(i, 5) === 1) {
      const lg = new THREE.SphereGeometry(0.18, 6, 5);
      lg.scale(1, 0.8, 1);
      lg.translate(front[0] + ux * h.w * 0.3 + nx * 0.5, y0 + SHOP_H + 0.35, front[1] + uz * h.w * 0.3 + nz * 0.5);
      paint(lg, THREE, 0xd02020); geos.push(lg);
    }
    // ghế nhựa + thùng trước hàng
    if (hasShop) {
      for (let k = 0; k < 3; k++) {
        const o = (k - 1) * 0.5;
        const g = new THREE.CylinderGeometry(0.16, 0.13, 0.42, 6);
        g.translate(front[0] + ux * o + nx * (1.1 + 0.2 * k), y0 + 0.21, front[1] + uz * o + nz * (1.1 + 0.2 * k));
        paint(g, THREE, k % 2 ? 0x2868c8 : 0xd03018); geos.push(g);
      }
    }
    // collider AABB footprint
    const hw = h.w / 2 + 0.2, hd = h.dep / 2 + 0.2;
    const ex = Math.abs(Math.cos(th)) * hw + Math.abs(Math.sin(th)) * hd;
    const ez = Math.abs(Math.sin(th)) * hw + Math.abs(Math.cos(th)) * hd;
    cols.push(ctx.colliders.add([h.x - ex, y0, h.z - ez], [h.x + ex, y0 + H, h.z + ez]));
    if (DBG) DBG.houses++;
  });
  // trees (phố cổ ÍT cây — 6 cây bàng/sấu tán rộng, ảnh MA1/MA2)
  for (const tr of D.trees) {
    const y0 = gy(tr.x, tr.z);
    const tg = new THREE.CylinderGeometry(tr.r * 0.08, tr.r * 0.12, tr.h, 5, 1);
    tg.translate(tr.x, y0 + tr.h / 2, tr.z); paint(tg, THREE, TRUNK); geos.push(tg);
    for (let k = 0; k < 2; k++) {
      const cg = new THREE.SphereGeometry(tr.r * (k ? 0.7 : 1), 7, 4);
      cg.scale(1.15, 0.6, 1.15);
      cg.translate(tr.x + (k ? 0.6 : 0), y0 + tr.h + tr.r * (k ? 0.5 : 0.75), tr.z + (k ? 0.4 : 0));
      paint(cg, THREE, LEAF[k]); geos.push(cg);
    }
  }
  // poles + wires chằng chịt
  const wire = [];
  let prev = null;
  for (let t = 0.04; t <= 0.97; t += 0.07) {
    const side = (t * 100 | 0) % 2 ? 1 : -1;
    const px = st.ax + t * sx + side * 3.2 * uz, pz = st.az + t * sz - side * 3.2 * ux;
    const y0 = gy(px, pz);
    const pg = new THREE.CylinderGeometry(0.09, 0.11, 6.5, 6);
    pg.translate(px, y0 + 3.25, pz); paint(pg, THREE, POLE); geos.push(pg);
    const top = [px, y0 + 6.2, pz];
    if (prev) for (let s = 0; s < 8; s++) {
      const t0 = s / 8, t1 = (s + 1) / 8;
      for (const tt of [t0, t1]) {
        const sag = -Math.sin(tt * Math.PI) * 0.9;
        wire.push(prev[0] + (top[0] - prev[0]) * tt, prev[1] + (top[1] - prev[1]) * tt + sag, prev[2] + (top[2] - prev[2]) * tt);
      }
    }
    prev = top;
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(wire), 3));
  const wm = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x201c18 }));
  wm.name = 'gp04-wires'; group.add(wm);
  // vquad soup (cloth + awnings) -> geometry with zero uvs so merge attributes match
  const qg = new THREE.BufferGeometry();
  qg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
  qg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3));
  qg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
  qg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
  geos.push(qg);
  // statics merged — GX90/BUG9623: normalize index state first (the qg vquad
  // soup is non-indexed; a mixed index flip makes mergeGeometries return null,
  // leaving Mesh(null) in the scene). Same idiom as decor.js/decor_gom.js.
  const src = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const sg = mergeGeometries(src, false);
  src.forEach((g, i) => { if (g !== geos[i]) g.dispose(); });
  geos.forEach((g) => { if (g !== sg) g.dispose(); });
  const sm = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  sm.name = 'gp04-statics'; group.add(sm);
  // signs atlas
  const tex = makeAtlas(THREE, cells);
  const sg2 = new THREE.BufferGeometry();
  sg2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SP), 3));
  sg2.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2));
  sg2.computeVertexNormals();
  const sm2 = new THREE.Mesh(sg2, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  sm2.name = 'gp04-signs'; group.add(sm2);
  // flags
  const ft = makeFlag(THREE);
  const fp = [], fu = [], fn = [], fc = [];
  for (const f of (cells.flags || [])) {
    const y1 = f.y + f.h;
    vquad(fp, fn, fc, [f.x, f.y, f.z], [f.x + nx0(f, ux, uz, 1), f.y, f.z + nz0(f, ux, uz, 1)],
      [f.x + nx0(f, ux, uz, 1), y1, f.z + nz0(f, ux, uz, 1)], [f.x, y1, f.z], 0xffffff);
    fu.push(0, 0, 1, 0, 1, 1, 0, 1);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fp), 3));
  fg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(fu), 2));
  fg.computeVertexNormals();
  const fm = new THREE.Mesh(fg, new THREE.MeshLambertMaterial({ map: ft, side: THREE.DoubleSide }));
  fm.name = 'gp04-flags'; group.add(fm);
  if (DBG) { DBG.state = 'ok'; DBG.draws = 4; }
}
function nx0(f, ux, uz, s) { return uz * s * f.w; }
function nz0(f, ux, uz, s) { return -ux * s * f.w; }
function shade(col) { return ((col >> 1 & 0x7f7f7f) + 0x202020) & 0xffffff; }
function paint(g, THREE, col) {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const r = Math.pow(((col >> 16) & 255) / 255, 2.2);
  const gr = Math.pow(((col >> 8) & 255) / 255, 2.2);
  const b = Math.pow((col & 255) / 255, 2.2);
  for (let v = 0; v < n; v++) { arr[v * 3] = r; arr[v * 3 + 1] = gr; arr[v * 3 + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
function makeAtlas(THREE, cells) {
  const cv = document.createElement('canvas');
  cv.width = 2048; cv.height = 2048;
  const c = cv.getContext('2d');
  const hex = (v) => '#' + v.toString(16).padStart(6, '0');
  cells.forEach((cl, i) => {
    const x = (i % 4) * 512, y = ((i / 4) | 0) * 128;
    c.fillStyle = hex(cl.bg); c.fillRect(x, y, 512, 128);
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 6; c.strokeRect(x + 3, y + 3, 506, 122);
    c.fillStyle = cl.bg === 0xe8c020 || cl.bg === 0xf0ece0 ? '#8a1010' : '#f8f4e8';
    let fs = 72;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    do { c.font = 'bold ' + fs + 'px Georgia, serif'; fs -= 4; } while (c.measureText(cl.name).width > 470 && fs > 20);
    c.fillText(cl.name, x + 256, y + 64);
    c.font = 'bold 30px Georgia, serif'; c.textAlign = 'left';
    c.fillText(cl.num, x + 14, y + 24);
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
function makeFlag(THREE) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#da251d'; c.fillRect(0, 0, 256, 256);
  c.fillStyle = '#ffff00';
  c.beginPath();
  const cx = 128, cy = 128, R = 78, r = 31;
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R;
    c[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  c.closePath(); c.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

registerPhoCo({ id: 'gp04', area: AREA, build });
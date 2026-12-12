// night_lights.js — HF06 (WAVE 15): night lighting for the modelled
// landmarks (Nhà hát Lớn, Tháp Rùa, Cột cờ, Cầu Long Biên) + PK08 (WAVE 31):
// cầu Thê Húc lanterns + Đắc Nguyệt lâu gate windows. Emissive-only:
// NO real-time lights are added. All glow primitives merge into ONE warm mesh
// + ONE cool mesh = +2 draw calls total. Both materials register with night.js
// driveNight (0.04 day -> 1.69 night), the same mechanism as the street-lamp
// globes (lamps.js) and the shopfront signs (shopfront.js, E05 build-time
// registration). Street lamps + tube-zone signs are already night-driven in
// play-v6 and are NOT rebuilt here.
import { registerGlobe } from './night.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WARM = 0xffe2a0;   // same warm tone as the street-lamp globes
const COOL = 0xcfe2ff;   // white-blue kerb / truss light for the bridge

// box with base-anchored y (Parts.box convention: spans y .. y+h)
function bx(T, w, h, d, x, y, z, ry = 0) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  return g;
}
// local space (front = +z) -> world frame (Parts.place math)
function fput(list, g, fr) {
  g.rotateY(fr.ry || 0);
  g.translate(fr.x, fr.y || 0, fr.z);
  list.push(g);
}
// member-style box a->b (longBien truss convention: lookAt + midpoint)
function seg(T, list, ax, ay, az, cx, cy, cz, th) {
  const dx = cx - ax, dy = cy - ay, dz = cz - az, L = Math.hypot(dx, dy, dz);
  if (L < 0.05) return;
  const g = new T.BoxGeometry(th, th, L);
  g.lookAt(new T.Vector3(dx, dy, dz));
  g.translate((ax + cx) / 2, (ay + cy) / 2, (az + cz) / 2);
  list.push(g);
}

// Nhà hát Lớn: lit street arcade + loggia doors, side-window rows (two
// floors, mirrors the body's i>2 layout), gold frieze trims + the name-band
// sign, cornice/parapet line lights, dome lanterns + spire tips.
function glowOpera(L, T, fr) {
  const W = fr.W, D = fr.D, H = Math.min(W, D) * 0.45, zf = D / 2;
  const gh = H * 0.36, colH = H * 0.46, eY = gh + colH, pw = W * 0.23, lw = W - 2 * pw, bd = 11;
  const put = (g) => fput(L, g, fr);
  for (let i = 0; i < 5; i++) {                       // five-bay street arcade + loggia doors
    const x = (i - 2) * lw / 5;
    put(bx(T, lw / 5 * 0.46, gh * 0.64, 0.08, x, 0.12, zf + 0.1));
    put(bx(T, lw / 5 * 0.4, colH * 0.46, 0.08, x, gh + 0.7, zf - 3.52));
  }
  for (const s of [-1, 1]) for (let i = 3; i < 12; i++) {   // side windows, two floors
    const z = -D * 0.46 + i * D * 0.07, wx = i > 4 && i < 8 ? W / 2 : W * 0.4;
    put(bx(T, 0.18, 3.4, 1.3, s * (wx + 0.08), gh + 1.3, z));
    put(bx(T, 0.18, 2.6, 1.3, s * (wx + 0.08), 1.3, z));
  }
  for (let i = 0; i < 6; i++) {                       // red-gold frieze trims
    const x = -lw / 2 + (i + 0.5) * lw / 6;
    put(bx(T, lw / 6 * 0.62, 0.14, 0.2, x, eY + 1.1, zf + 0.44));
    put(bx(T, lw / 6 * 0.62, 0.14, 0.2, x, eY + 0.42, zf + 0.44));
  }
  put(bx(T, lw * 0.56, 0.75, 0.18, 0, eY + (H - eY) * 0.28, zf + 0.48));   // NHÀ HÁT LỚN HÀ NỘI
  put(bx(T, W + 2.3, 0.2, 0.24, 0, H - 0.68, zf + 1.5));                   // cornice line
  put(bx(T, 0.24, 0.2, bd + 1, (W + 2.2) / 2, H - 0.68, zf - 4.5));
  put(bx(T, 0.24, 0.2, bd + 1, -(W + 2.2) / 2, H - 0.68, zf - 4.5));
  put(bx(T, W, 0.14, 0.44, 0, H + 1.16, zf - 0.3));                        // parapet rail cap
  const px = W / 2 - pw / 2, dw = Math.min(pw * 0.92, D * 0.22), dh = Math.min(pw * 0.62, D * 0.15);
  for (const s of [-1, 1]) {                                               // corner domes
    put(bx(T, 0.3, 0.6, 0.3, s * px, H + 1.6 + dh * 1.75, zf - pw / 2 - 0.2));
    put(bx(T, 0.5, 0.5, 0.3, s * px, H + 1.6 + dh * 0.38 - 0.25, zf - pw / 2 - 0.2 + dw * 0.48));
  }
  const cw = Math.min(lw * 0.34, D * 0.2), ch = Math.min(lw * 0.22, D * 0.13);
  put(bx(T, 0.34, 0.7, 0.34, 0, H + 0.6 + ch * 1.75, zf - bd * 0.9));      // central dome
  put(bx(T, 0.55, 0.55, 0.32, 0, H + 0.6 + ch * 0.38 - 0.25, zf - bd * 0.9 + cw * 0.48));
  put(bx(T, 0.26, 0.5, 0.26, 0, H + 10.6, zf - 4));                        // flagpole tip
}

// Tháp Rùa: warm glow inside every arch of the three tiers (decal style, just
// proud of the face like the body's dark arches), lit terrace handrails on the
// two lower balustrades, roof ridge beam + statue tip.
function glowThapRua(L, T, fr) {
  const K = 1.35, W = fr.W * K, D = fr.D * K;   // same scale as the body
  const tiers = [[W, D, W * 0.72], [W * 0.88, D * 0.86, W * 0.55], [W * 0.60, D * 0.58, W * 0.36]];
  let y = 0;
  tiers.forEach(([w, d, h], i) => {
    const aw = w * 0.30, as = w * 0.16;
    for (const s of [-1, 1]) {
      fput(L, bx(T, aw * 0.78, h * 0.6, 0.08, 0, y + 0.28, s * (d / 2 + 0.05)), fr);
      for (const k of [-1, 1]) fput(L, bx(T, as * 0.78, h * 0.46, 0.08, k * w * 0.33, y + 0.33, s * (d / 2 + 0.05)), fr);
    }
    for (const k of [-1, 1]) fput(L, bx(T, 0.08, h * 0.46, as * 0.78, k * (w / 2 + 0.05), y + 0.33, 0), fr);
    if (i < 2) {                                        // terrace balustrade handrails
      const yb = y + h + 0.85;
      fput(L, bx(T, w + 0.04, 0.16, 0.24, 0, yb + 0.47, d / 2), fr);
      fput(L, bx(T, w + 0.04, 0.16, 0.24, 0, yb + 0.47, -d / 2), fr);
      fput(L, bx(T, 0.24, 0.16, d + 0.04, w / 2, yb + 0.47, 0), fr);
      fput(L, bx(T, 0.24, 0.16, d + 0.04, -w / 2, yb + 0.47, 0), fr);
    }
    y += h + 0.35;
  });
  const rw = tiers[2][0] + 1.1;
  fput(L, bx(T, rw * 0.75 + 0.04, 0.32, 0.36, 0, y + 1.29, 0), fr);   // ridge beam
  fput(L, bx(T, 0.34, 0.5, 0.34, 0, y + 1.95, 0), fr);                // statue tip
}

// Cột cờ Hà Nội: warm niche glows in the four tier-1 blind arches, corner
// uplight strips, lit reveals under the three cornices, kiosk rim + pole
// beacon, ground spots around the base.
function glowCotCo(L, T, fr) {
  const W = fr.W;
  const put = (g) => fput(L, g, fr);
  for (let k = 0; k < 4; k++) {                         // blind-arch niches
    const a = k * Math.PI / 2, d = W * 0.5 + 0.07;
    put(bx(T, 1.9, 3.0, 0.08, Math.sin(a) * d, 0.85, Math.cos(a) * d, a));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // corner uplights, tier 1
    put(bx(T, 0.3, 4.4, 0.3, sx * (W / 2 - 0.18), 0.1, sz * (W / 2 - 0.18)));
    put(bx(T, 0.55, 0.22, 0.55, sx * (W / 2 + 0.9), 0, sz * (W / 2 + 0.9)));   // ground spots
  }
  put(bx(T, W * 0.78 - 0.3, 0.2, W * 0.78 - 0.3, 0, 4.4, 0));   // cornice reveals
  put(bx(T, W * 0.56 - 0.3, 0.2, W * 0.56 - 0.3, 0, 9.0, 0));
  put(bx(T, W * 0.37 - 0.3, 0.2, W * 0.37 - 0.3, 0, 13.6, 0));
  put(bx(T, 3.5, 0.16, 3.5, 0, 21.72, 0));              // kiosk rim under the disc
  put(bx(T, 0.3, 0.34, 0.3, 0, 29.5, 0));               // pole beacon
}

// Cầu Long Biên: warm lamp-head glows on the existing L07 masts (same
// wet && i%8===0 placement), cool kerb ribbons along the lifted deck, cool
// top-chord node lights on the truss. Sampling + span math mirror the body.
function glowLongBien(warmL, coolL, T, pts, deckY, isWater) {
  const smp = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.5) continue;
    const n = Math.max(1, Math.round(l / 7.5)), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
    for (let k = 0; k < n; k++) {
      const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n;
      smp.push({ x, z, ux, uz, y: deckY(x, z) || 0, wet: isWater(x, z) });
    }
  }
  if (smp.length < 3) return;
  const SPAN = 120;
  let s = 0;
  for (let i = 0; i < smp.length - 1; i++) {
    const p = smp[i], q = smp[i + 1];
    const sl = Math.hypot(q.x - p.x, q.z - p.z);
    const y0 = p.y, y1 = q.y;
    const nx = -p.uz, nz = p.ux;
    if (y0 > 0.5 || y1 > 0.5) {                        // deck up: kerb ribbons
      for (const side of [-1, 1]) {
        const ox = nx * side * 5.9, oz = nz * side * 5.9;
        seg(T, coolL, p.x + ox, y0 + 0.1, p.z + oz, q.x + ox, y1 + 0.1, q.z + oz, 0.16);
      }
    }
    if (y0 < 6 || y1 < 6) { s += sl; continue; }       // land viaduct: no truss lights
    const sp = Math.floor(s / SPAN), t0 = (s % SPAN) / SPAN;
    const big = sp % 2 === 0;
    const top = (t, y) => y + 5.2 + (big ? 6.5 : 2.5) * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
    if (i % 2 === 0) {                                 // top-chord node lights
      for (const side of [-1, 1]) {
        const ox = nx * side * 6.3, oz = nz * side * 6.3;
        coolL.push(bx(T, 0.26, 0.26, 0.26, p.x + ox, top(t0, y0) + 0.3, p.z + oz));
      }
    }
    if (p.wet && i % 8 === 0) {                        // warm head on each L07 lamp mast
      const mx = p.x - nx * 5.9, mz = p.z - nz * 5.9;
      const g = bx(T, 0.56, 0.24, 0.34, 0, 0, 0, Math.atan2(p.ux, p.uz));
      g.translate(mx + nx * 1.25, y0 + 3.05, mz + nz * 1.25);
      warmL.push(g);
    }
    s += sl;
  }
}

// PK08 (WAVE 31) — cầu Thê Húc + Đắc Nguyệt lâu (Hồ Gươm). Geometry mirrors
// landmarks.js so the glow lands on the real build: theHuc() span curve
// (n=18, rise=2.4, y0=0.55, bow=L*0.03, rl=w/2-0.1=1.2, post tops py+1.12)
// and stoneGate(P, 0.8) placed at the island end (w=5.76 d=4.16, dark arches
// 2.5x2.9 at local y0.5 on +-z faces, upper-storey arch windows 0.85x1.55 at
// x=+-1.15 y4.6 on +-z faces). Lantern heads sit on every 3rd railing post,
// ends skipped (Đài Nghiên gate / stoneGate occupy the bridge ends). Warm
// only, merged into the existing warm mesh => +0 draw calls. Fixture detail
// (which posts carry lanterns) is an artistic read of the task, not
// photo-verified offline -- flagged in done.txt per chairman rule.
function glowHuc(L, T, A, B) {
  const dx = B[0] - A[0], dz = B[1] - A[1], Len = Math.hypot(dx, dz);
  if (Len < 1) return;
  const ux = dx / Len, uz = dz / Len, nx = -uz, nz = ux;
  const rise = 2.4, y0 = 0.55, bow = Len * 0.03, rl = 1.2, n = 18;
  const yAt = (t) => y0 + rise * Math.sin(Math.PI * t);
  const pt = (t) => { const o = bow * Math.sin(Math.PI * t); return [A[0] + dx * t + nx * o, A[1] + dz * t + nz * o]; };
  for (let i = 3; i < n; i += 3) {                           // railing-post lantern heads
    const t = i / n, [px, pz] = pt(t), py = yAt(t);
    for (const s of [-1, 1])
      L.push(bx(T, 0.2, 0.24, 0.2, px + nx * s * rl, py + 1.12, pz + nz * s * rl));
  }
  // Đắc Nguyệt lâu frame — same math as the landmarks.js call site: gate +z
  // faces the shore end; B is the island end, 1.2 m back along B->A.
  const qux = -ux, quz = -uz;
  const fr = { x: B[0] - qux * 1.2, y: 0.6, z: B[1] - quz * 1.2, ry: Math.atan2(qux, quz) };
  for (const zf of [2.14, -2.14])                            // lower-arch doorway glow
    fput(L, bx(T, 1.9, 2.4, 0.06, 0, 0.65, zf), fr);
  for (const zf of [1.3, -1.3]) for (const x of [-1.15, 1.15])   // upper arch windows
    fput(L, bx(T, 0.6, 1.15, 0.06, x, 4.72, zf), fr);
}

// Build the glow group: <=2 merged meshes (+2 draw calls). fr = { opera,
// thapRua, cotCo } landmark frames (or null); opt = { deckY, isWater } for
// the bridge. Materials join night.js driveNight (E05: registered at build).
export function buildNightGlow(THREE, LM, opt, fr) {
  fr = fr || {};
  const warm = [], cool = [];
  if (fr.opera) glowOpera(warm, THREE, fr.opera);
  if (fr.thapRua) glowThapRua(warm, THREE, fr.thapRua);
  if (fr.cotCo) glowCotCo(warm, THREE, fr.cotCo);
  if (LM && LM.theHuc && LM.theHuc.length > 1)               // PK08: Thê Húc + Đắc Nguyệt lâu
    glowHuc(warm, THREE, LM.theHuc[0], LM.theHuc[LM.theHuc.length - 1]);
  if (LM && LM.longBien && LM.longBien.length > 1 && opt && opt.deckY && opt.isWater)
    glowLongBien(warm, cool, THREE, LM.longBien, opt.deckY, opt.isWater);
  const g = new THREE.Group();
  g.name = 'osm-night-glow';
  const mw = new THREE.MeshStandardMaterial({ color: 0xf3ead6, emissive: WARM, emissiveIntensity: 0.04, roughness: 0.4, metalness: 0 });
  mw.name = 'lm-night-warm';
  const mc = new THREE.MeshStandardMaterial({ color: 0xdfe8ee, emissive: COOL, emissiveIntensity: 0.04, roughness: 0.4, metalness: 0 });
  mc.name = 'lm-night-cool';
  registerGlobe(mw); registerGlobe(mc);
  if (warm.length) {
    const m = new THREE.Mesh(mergeGeometries(warm, false), mw);
    m.name = 'lm-night-warm';
    g.add(m);
  }
  if (cool.length) {
    const m = new THREE.Mesh(mergeGeometries(cool, false), mc);
    m.name = 'lm-night-cool';
    g.add(m);
  }
  for (const geo of warm) geo.dispose();
  for (const geo of cool) geo.dispose();
  return g;
}
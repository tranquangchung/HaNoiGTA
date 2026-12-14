// ps08_citadel.js — PS08 (WAVE 21): Thang Long Citadel detail pass.
// SPEC: "Doan Mon gate, flag tower, Kinh Thien foundation, real coords."
// Scope ruling (lead, 2026-12-12): improve-not-rebuild — the base doanMon
// gate (L05, QA 21/21), cotCo and kinhThien landmarks are NOT touched.
// This module only ADDS complementary detail inside the existing OSM rings:
//   doanMon   - one flush info plaque, south (S) face, in the wall band
//               between the central arch top (y4.7) and the cornice (y5.4).
//               (The N face has an OSM road along it — the base wall already
//               sits at -0.92 m clearance to the carriageway there — so the
//               plaque goes on the road-clear S face, +7.12 m.)
//   cotCo     - flush plaque on the tier-1 face + two low kerb segments on
//               the tier-1 roof walkway (flag-terrace suggestion). The real
//               tower is ~40.6 m; the base model is ~28.6 m — documented,
//               NOT rebuilt (improve-not-rebuild).
//   kinhThien - palace ruin pass on the cap (top y3.0): inset parapet edge
//               course, five brick pier stubs (the hall burned in 1830),
//               a taller brick parapet on the south edge, flush plaque on
//               the south face.
// Real facts (sources: standard Vietnamese historical references — Đại Việt
// sử ký toàn thư / UNESCO nomination record; anchors from in-repo OSM data:
// assets/osm/landmarks.json rings + tiles/t_-3_-2.json POIs):
//   - 1010: Lý Thái Tổ moved the capital to Thăng Long.
//   - 2010: Trung tâm Hoàng thành Thăng Long inscribed on the UNESCO World
//     Heritage list.
//   - Cột Cờ (flag tower): built 1805–1812 under Gia Long, the imperial
//     flagpole ("Cấm môn kỳ đài"), ~40.6 m high.
//   - Điện Kính Thiên: main throne hall of the imperial palace, burned 1830
//     (Minh Mạng era); the brick platform (nền) survives; excavations are
//     documented — see the OSM POIs 'Nền Điện Kính Thiên' (-1274,-853.1)
//     and 'Khu Vực Di Tích Điện Kính Thiên' (-1229.5,-814) in tile t_-3_-2.
//   - Đoan Môn: main gate of the imperial city, built 1805.
// No real people, no brands, no text geometry (plaques = plain colored boxes,
// landmarks.js:800 name-plaque precedent). No colliders — visual only, so no
// collision regression is possible.
// Draw budget: three merged vertex-color meshes (one per site), one shared
// material, castShadow=false (shadow pass adds nothing) => at most +3 draws
// when in frustum (WAVE 21 cap is +6; expected +1..3 per citadel spot).
// Anchors are computed at RUNTIME from the landmarks.json rings (real OSM
// coords); the footprint maths mirrors landmarks.js:134-161 (fitRect/frame
// are internal there, so they are copied here verbatim) and P.place's
// transform (landmarks.js:123-130: rotateY then translate, y=0).
// Idioms copied from decor_stall.js:14-22 (B/t/m helpers, mergeGeometries).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PLAQUE = 0x3a3226;   // dark info plaque (landmarks.js:800 precedent)
const STONE = 0x9a927f;    // kinhThien cap stone family (landmarks.js:1388)
const STONE2 = 0x847c6a;   // stub stone
const BRICK = 0xa8957a;    // cotCo brick family (landmarks.js:803)
const BRICK2 = 0xb09e82;   // cotCo brick light

// ---------- footprint maths (verbatim copy of landmarks.js:134-161) ----------
function fitRect(r) {
  let best = null;
  for (let i = 0; i < r.length - 1; i++) {
    const dx = r[i + 1][0] - r[i][0], dz = r[i + 1][1] - r[i][1], L = Math.hypot(dx, dz);
    if (L < 0.5) continue;
    const ux = dx / L, uz = dz / L;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const p of r) {
      const a = p[0] * ux + p[1] * uz, b = -p[0] * uz + p[1] * ux;
      if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b;
    }
    const area = (a1 - a0) * (b1 - b0);
    if (best && area >= best.area) continue;
    let la = a1 - a0, lb = b1 - b0, lux = ux, luz = uz;
    if (lb > la) { const t = la; la = lb; lb = t; lux = -uz; luz = ux; }
    const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2;
    best = { area, x: ca * ux - cb * uz, z: ca * uz + cb * ux, len: la, wid: lb, ux: lux, uz: luz };
  }
  return best;
}
// frame: local +z = front. frontLong: facade on a long side (W = len) else on a short side.
function frame(F, frontLong, hint) {
  let fx, fz, W, D;
  if (frontLong) { fx = -F.uz; fz = F.ux; W = F.len; D = F.wid; }
  else { fx = F.ux; fz = F.uz; W = F.wid; D = F.len; }
  if (fx * hint[0] + fz * hint[1] < 0) { fx = -fx; fz = -fz; }
  return { x: F.x, z: F.z, ry: Math.atan2(fx, fz), W, D, fx, fz };
}

// ---------- site part lists (local axes: +z = front, ly = box BASE) ----------
// Each part: [w, h, d, lx, lyBase, lz, hex]. Parts stay inside their site
// footprint: cotCo inside the OSM ring polygon (flush plaque <=0.12 m
// protrusion, landmarks.js:800 precedent); doanMon and kinhThien rings are
// NOTCHED annex polygons the base wall (W x D) / cap (W+1 x D+1) already
// overhang, so those parts stay inside the base rectangle instead (parapet
// inset ~1.2 m; doanMon plaque flush on the wall face, S side — see above).
function doanMonParts(W, D) {
  return [
    // info plaque: wall band y4.775..5.325 (arch top 4.7, cornice base 5.4)
    [2.4, 0.55, 0.08, 0, 4.775, -(D / 2 + 0.03), PLAQUE],
  ];
}
function cotCoParts(W) {
  const kx = 9.0; // kerb length
  return [
    // flush plaque on the tier-1 face (tier1 y0..4.6, face at z=W/2)
    [2.6, 0.8, 0.1, 0, 1.9, W / 2 + 0.04, PLAQUE],
    // two low kerbs on the tier-1 roof walkway (tier2 half-width 0.37W)
    [kx, 0.45, 0.5, -0.233 * W, 4.6, 0.446 * W, BRICK2],
    [kx, 0.45, 0.5, 0.233 * W, 4.6, -0.446 * W, BRICK2],
  ];
}
function kinhThienParts(W, D) {
  const rx = W / 2 - 0.7, rz = D / 2 - 0.7; // parapet centre lines (inset ~1.2 from cap edge)
  const stubs = [[-16, 1.5], [-8, 1.1], [0, 1.7], [8, 0.9], [16, 1.3]]; // burned-hall piers
  const parts = [
    // parapet edge course on the cap (cap top y3.0, cap = W+1 x D+1)
    [W - 0.6, 0.5, 0.6, 0, 3.0, rz, STONE],       // north rail
    [W - 0.6, 0.7, 0.6, 0, 3.0, -rz, BRICK],      // south rail, taller = enclosure course
    [0.6, 0.5, D - 1.4, -rx, 3.0, 0, STONE],      // west rail (overlaps N/S rails at corners)
    [0.6, 0.5, D - 1.4, rx, 3.0, 0, STONE],       // east rail
    // flush info plaque on the south face (platform y0..2.6)
    [2.6, 0.8, 0.1, 0, 1.2, -(D / 2 + 0.04), PLAQUE],
  ];
  for (const [sx, sh] of stubs) parts.push([0.9, sh, 0.9, sx, 3.0, 4.5, STONE2]);
  return parts;
}

// ---------- public ----------
export function buildPs08Citadel(THREE, lmData) {
  const out = new THREE.Group();
  out.name = 'ps08Citadel';
  const items = (lmData && lmData.items) || {};
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  mat.name = 'ps08Mat';

  const sites = [
    // key, frame selector: cotCo uses the raw fitRect (square tower, ry=atan2(ux,uz)),
    // kinhThien/doanMon use frame(f, true, [0,1]) exactly like their base call sites.
    ['doanMon', (f) => frame(f, true, [0, 1]), doanMonParts],
    ['cotCo', (f) => ({ x: f.x, z: f.z, ry: Math.atan2(f.ux, f.uz), W: Math.min(f.len, f.wid), D: Math.min(f.len, f.wid) }), cotCoParts],
    ['kinhThien', (f) => frame(f, true, [0, 1]), kinhThienParts],
  ];
  for (const [key, sel, partsFn] of sites) {
    const it = items[key];
    if (!it || !it.ring) continue;
    const f = fitRect(it.ring);
    if (!f) continue;
    const fr = sel(f);
    const parts = partsFn(fr.W, fr.D).map(([w, h, d, lx, ly, lz, hex]) => t(B(w, h, d, lx, ly + h / 2, lz), hex));
    if (!parts.length) continue;
    const merged = m(parts);
    parts.forEach((g) => g.dispose());
    merged.rotateY(fr.ry);          // P.place convention (landmarks.js:123-130)
    merged.translate(fr.x, 0, fr.z);
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'ps08_' + key;
    mesh.castShadow = false;        // keep the shadow pass at +0 draws
    mesh.receiveShadow = true;
    out.add(mesh);
  }
  return out; // always a Group (empty when landmarks.json is absent)
}
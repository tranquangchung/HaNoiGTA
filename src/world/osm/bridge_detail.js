// [n08] bridge_detail.js — Chương Dương crossing detail (WAVE 10 N08).
// Identity from street_profiles/cau-chuong-duong.js (owner data): cable-stay
// ("cầu dây văng"), deck ~14 m = 4 lanes (main w6.6 + two side w3.3 ways),
// concrete railings both sides, grey 1-storey equipment blocks at the ends,
// no shops on deck. Photo refs unreachable (wikimedia blocked, cn.bing junk)
// -> pylon/cable scheme is the profile-consistent diamond-A cable fan.
// Draw-call budget: everything concrete merges into the EXISTING pier mesh
// (pierGeos, mats.concrete) -> +0 calls; cables merge into ONE mats.rail
// mesh -> +1 call total.
// Junction fix: the short non-lifted connector ways at the roundabout end
// (Trần Nhật Duật approach, nav.bridges ways 82/91/92/98/99) carry raw OSM
// ele (up to 1.8 m steps) -> snapped to primary road level (0.09, the
// ROAD_Y.primary the tile ribbons use); deck-way ends snapped 0 -> 0.09 so
// the ramp lands flush instead of 9 cm below the approach.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nightGlobes } from './night.js'; // [py06] deck lamp globes light at night

const WEST_END = [279.3, -745.8];      // shared convergence node of the 3 CD ways
const JUNC = [180, -770, 320, -570];   // west-junction bbox (roundabout + TND approach)
const ROAD_Y = 0.09;                   // index.js ROAD_Y.primary (tile road deck level)
const DECK_Y0 = 0.5;                   // "elevated" threshold for detail placement

function wayLen(P) {
  let L = 0;
  for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  return L;
}
function isCD(br) {
  return (br.pts || []).some((p) => Math.hypot(p[0] - WEST_END[0], p[1] - WEST_END[1]) < 40);
}

// snap raw-ele connector ways + deck-way ends to road level (runs BEFORE the
// ribbon render loop so the flattened pts are what gets drawn/collided)
export function flattenBridgeJunctions(nav) {
  for (const br of nav.bridges || []) {
    const P = br.pts || [];
    if (P.length < 2) continue;
    if (wayLen(P) >= 600) continue;  // lifted deck ways: end-snap below instead
    if (!P.every((p) => p[0] >= JUNC[0] && p[0] <= JUNC[2] && p[1] >= JUNC[1] && p[1] <= JUNC[3])) continue;
    for (const p of P) p[2] = ROAD_Y;
  }
  for (const br of nav.bridges || []) {
    const P = br.pts || [];
    if (P.length < 2 || !isCD(br) || wayLen(P) < 600) continue;
    if (Math.abs(P[0][2]) < 0.2) P[0][2] = ROAD_Y;
    if (Math.abs(P[P.length - 1][2]) < 0.2) P[P.length - 1][2] = ROAD_Y;
  }
}

// resample [x,z,y] polyline at <=step; keeps y (post-lift deck pts carry it)
function resample(pts, step) {
  const D = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.ceil(l / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      D.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t]);
    }
  }
  const q = pts[pts.length - 1];
  D.push([q[0], q[1], q[2] || 0]);
  const cum = [0];
  for (let i = 1; i < D.length; i++) cum.push(cum[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
  return { D, cum };
}

// local frame at sample i: perp = (dz,-dx)/len  == box local +X after rotateY(atan2(dx,dz))
function frameAt(D, i) {
  const a = D[Math.max(0, i - 1)], b = D[Math.min(D.length - 1, i + 1)];
  let dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  dx /= l; dz /= l;
  return { dx, dz, px: dz, pz: -dx };
}

// square-section bar from a to b (pylon legs, cross-ties, cables)
function barBetween(THREE, a, b, t) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.05) return null;
  const g = new THREE.BoxGeometry(t, len, t);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
    q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
function boxAt(THREE, w, h, d, cx, cy, cz, rotY) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

export function addBridgeDetail(THREE, nav, mats, isWater, pierGeos, group, colliders = null) {
  const all = (nav.bridges || []).filter((b) => isCD(b) && wayLen(b.pts || []) >= 600);
  if (!all.length) return;
  all.sort((a, b) => (b.w || 6) - (a.w || 6));
  const main = all[0], sides = all.slice(1);
  const { D, cum } = resample(main.pts, 12);
  if (D.length < 8) return;
  const L = cum[cum.length - 1];
  const wet = D.map((p) => isWater(p[0], p[1]));
  let w0 = -1, w1 = -1;
  for (let i = 0; i < wet.length; i++) if (wet[i]) { if (w0 < 0) w0 = i; w1 = i; }
  if (w0 < 0 || w1 - w0 < 4) return; // no real water span -> nothing to detail
  const fr = D.map((_, i) => frameAt(D, i));
  const sideS = sides.map((s) => ({ pts: resample(s.pts || [], 12).D, w: s.w || 3.3 }));
  const hw = (main.w || 6) / 2;
  // deck envelope per sample: union of main +-hw and every side way's lateral +-w/2;
  // eYL/eYR = deck y of the structure forming each edge (parapet/cable anchor seats)
  const lo = [], hi = [], eYL = [], eYR = [];
  for (let i = 0; i < D.length; i++) {
    const p = D[i], f = fr[i];
    let a = -hw, b = hw, ay = p[2], by = p[2];
    for (const s of sideS) {
      let bj = -1, bd = 400;
      for (let j = 0; j < s.pts.length; j++) {
        const q = s.pts[j], d2 = (q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1]);
        if (d2 < bd) { bd = d2; bj = j; }
      }
      if (bj < 0) continue;
      const q = s.pts[bj];
      const lat = (q[0] - p[0]) * f.px + (q[1] - p[1]) * f.pz;
      if (lat - s.w / 2 < a) { a = lat - s.w / 2; ay = q[2]; }
      if (lat + s.w / 2 > b) { b = lat + s.w / 2; by = q[2]; }
    }
    lo.push(a); hi.push(b); eYL.push(ay); eYR.push(by);
  }
  const idxAtS = (s) => {
    const v = Math.min(Math.max(s, 0), L);
    for (let i = 0; i < cum.length; i++) if (cum[i] >= v) return i;
    return cum.length - 1;
  };
  // deck slab under the elevated span (fills the median holes between the 3
  // ribbons) + concrete parapets just outside both edges. Top follows the LOWEST
  // deck of the station so it can never protrude through a side deck on ramps.
  for (let i = 0; i < D.length - 1; i++) {
    if (D[i][2] < DECK_Y0) continue;
    const y0 = Math.min(D[i][2], eYL[i], eYR[i], D[i + 1][2], eYL[i + 1], eYR[i + 1]);
    const seg = Math.hypot(D[i + 1][0] - D[i][0], D[i + 1][1] - D[i][1]) + 0.1;
    const th = Math.atan2(fr[i].dx, fr[i].dz);
    const mx = (D[i][0] + D[i + 1][0]) / 2, mz = (D[i][1] + D[i + 1][1]) / 2;
    const wid = Math.max(hi[i], hi[i + 1]) - Math.min(lo[i], lo[i + 1]) + 0.6;
    pierGeos.push(boxAt(THREE, wid, 0.8, seg, mx, y0 - 0.45, mz, th));
    const wl = (lo[i] + lo[i + 1]) / 2 - 0.11, wr = (hi[i] + hi[i + 1]) / 2 + 0.11;
    pierGeos.push(boxAt(THREE, 0.22, 0.95, seg,
      mx + fr[i].px * wl, (eYL[i] + eYL[i + 1]) / 2 + 0.455, mz + fr[i].pz * wl, th));
    pierGeos.push(boxAt(THREE, 0.22, 0.95, seg,
      mx + fr[i].px * wr, (eYR[i] + eYR[i + 1]) / 2 + 0.455, mz + fr[i].pz * wr, th));
    if (colliders) { // [mp05] parapet AABBs — same y-band as the procedural rails
      const yl = (eYL[i] + eYL[i + 1]) / 2, yr = (eYR[i] + eYR[i + 1]) / 2; // (20_city.js)
      for (const [lat, ey] of [[wl, yl], [wr, yr]]) {
        const ax = D[i][0] + fr[i].px * lat, az = D[i][1] + fr[i].pz * lat;
        const bx = D[i + 1][0] + fr[i + 1].px * lat, bz = D[i + 1][1] + fr[i + 1].pz * lat;
        colliders.add([Math.min(ax, bx) - 0.5, ey - 0.5, Math.min(az, bz) - 0.5],
          [Math.max(ax, bx) + 0.5, ey + 1.5, Math.max(az, bz) + 0.5]);
      }
    }
  }
  // abutment walls at both water-boundary stations (under the girder, sunk)
  for (const wi of [w0, w1]) {
    const y0 = Math.min(D[wi][2], eYL[wi], eYR[wi]);
    const top = y0 - 0.85, bot = -1.5;
    pierGeos.push(boxAt(THREE, hi[wi] - lo[wi] + 0.6, top - bot, 2.5,
      D[wi][0], (top + bot) / 2, D[wi][1], Math.atan2(fr[wi].dx, fr[wi].dz)));
  }
  // bank piers: the v5 lift leaves the deck floating over the banks (piers only
  // in the water gap) — carry it down where y >= 6.5 on dry land, every >= 40 m
  let lastP = -1e9;
  for (let i = 0; i < D.length; i++) {
    if (wet[i] || D[i][2] < 6.5 || cum[i] - lastP < 40) continue;
    lastP = cum[i];
    const y = D[i][2];
    for (const lat of [lo[i] + 2.2, hi[i] - 2.2]) {
      const g = new THREE.BoxGeometry(1.8, y + 0.5, 1.8);
      g.translate(D[i][0] + fr[i].px * lat, (y + 0.5) / 2 - 0.5, D[i][1] + fr[i].pz * lat);
      pierGeos.push(g);
    }
  }
  // A-frame cable-stay pylons at the water-boundary stations, legs standing in
  // the median gaps (lateral +-4.0), converging to +-0.9 at deck+26
  const tops = [];
  for (const wi of [w0, w1]) {
    const p = D[wi], y = p[2], f = fr[wi];
    tops.push([p[0], y + 26, p[1]]);
    const legB = Math.min(y, eYL[wi], eYR[wi]) - 0.05;
    for (const s of [-1, 1]) {
      const g = barBetween(THREE,
        [p[0] + f.px * 4.0 * s, legB, p[1] + f.pz * 4.0 * s],
        [p[0] + f.px * 0.9 * s, y + 26, p[1] + f.pz * 0.9 * s], 0.85);
      if (g) pierGeos.push(g);
    }
    for (const h of [9, 18, 26]) {
      const lat = 4.0 - 3.1 * (h / 26);
      const g = barBetween(THREE,
        [p[0] - f.px * lat, y + h, p[1] - f.pz * lat],
        [p[0] + f.px * lat, y + h, p[1] + f.pz * lat], h >= 26 ? 0.85 : 0.55);
      if (g) pierGeos.push(g);
    }
  }
  // cable fans: backstays behind each pylon + main-span anchors toward mid-span,
  // seated on both deck edges -> 2 pylons x 5 stations x 2 = 20 bars, ONE mesh
  const cableGeos = [];
  for (const fan of [{ w: w0, ds: [-45, -23, 45, 90, 135] }, { w: w1, ds: [-135, -90, -45, 23, 45] }]) {
    const T = tops[fan.w === w0 ? 0 : 1];
    for (const ds of fan.ds) {
      const j = idxAtS(cum[fan.w] + ds);
      if (D[j][2] < 4) continue;
      for (const [lat, ey] of [[lo[j] + 0.35, eYL[j]], [hi[j] - 0.35, eYR[j]]]) {
        const g = barBetween(THREE, T,
          [D[j][0] + fr[j].px * lat, ey + 0.25, D[j][1] + fr[j].pz * lat], 0.14);
        if (g) cableGeos.push(g);
      }
    }
  }
  if (cableGeos.length) {
    const cm = mergeGeometries(cableGeos, false);
    if (cm) group.add(new THREE.Mesh(cm, mats.rail));
    for (const g of cableGeos) g.dispose();
  }
  // grey 1-storey equipment blocks beside each deck end (profile: "trụ/tòa
  // thiết bị"; no shops on deck) — parked clear of the apron ways
  for (const s of [8, L - 8]) {
    const j = idxAtS(s);
    const lat = hi[j] + 11;
    pierGeos.push(boxAt(THREE, 3.5, 3, 5.5,
      D[j][0] + fr[j].px * lat, 1.5, D[j][1] + fr[j].pz * lat, Math.atan2(fr[j].dx, fr[j].dz)));
  }
  // ---- [py06] WAVE 28: lane markings + deck lamps on the lifted span ----
  // Census py06cen2 (SLOT 112): the deck carries 0 lamps and 0 lane markings.
  // Cause: buildMainStreetLights (lamps_main.js) is dead code — imported at
  // index.js:61 but never called map-wide — and the tile street system skips
  // bridge ways, so street.js markings never reach the deck. Parapets/cables
  // already render over the water span (mp05 lift, deck y 8.5), so only these
  // two are added here, spanning exactly the parapet/slab span
  // (D[i][2] >= DECK_Y0) — the at-grade mouths stay open. Palette + offsets
  // follow street.js (solid yellow centre 0xccb85f w0.15, white edge lines
  // 0xd3d4c9 w0.12 at +(w/2-0.6)); lamp kit copied from lamps_main.js dims
  // (post/arm/globe, 0x3a4045, 45 m alternate sides), globes registered in
  // night.js nightGlobes for the night glow. +3 draw calls (markings / posts /
  // globes), all inside subgroup 'py06-cd'. Visual only: no colliders.
  const linC = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]
    .map((v) => Math.pow(v / 255, 2.2)); // gate-standard sRGB->linear (landmarks Bkt.add)
  const colG = (geo, hex) => {
    if (geo.index) geo = geo.toNonIndexed();
    const c = linC(hex);
    const n = geo.attributes.position.count;
    const at = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { at[i * 3] = c[0]; at[i * 3 + 1] = c[1]; at[i * 3 + 2] = c[2]; }
    geo.setAttribute('color', new THREE.BufferAttribute(at, 3));
    return geo;
  };
  const mGeos = [], lGeos = [], gGeos = [];
  // lane markings: 3 solid lines per segment along the elevated span
  for (let i = 0; i < D.length - 1; i++) {
    if (D[i][2] < DECK_Y0 || D[i + 1][2] < DECK_Y0) continue;
    const a = D[i], b = D[i + 1], fa = fr[i], fb = fr[i + 1];
    for (const [lat, wdt, hex] of [[0, 0.15, 0xccb85f], [hw - 0.6, 0.12, 0xd3d4c9], [0.6 - hw, 0.12, 0xd3d4c9]]) {
      const h = wdt / 2, ya = a[2] + 0.02, yb = b[2] + 0.02;
      const pt = (q, f, o, y) => [q[0] + f.px * (lat + o), y, q[1] + f.pz * (lat + o)];
      const v1 = pt(a, fa, -h, ya), v2 = pt(a, fa, h, ya), v3 = pt(b, fb, h, yb), v4 = pt(b, fb, -h, yb);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(
        [...v1, ...v2, ...v3, ...v1, ...v3, ...v4], 3));
      const c = linC(hex);
      const ca = new Float32Array(18);
      for (let k = 0; k < 6; k++) { ca[k * 3] = c[0]; ca[k * 3 + 1] = c[1]; ca[k * 3 + 2] = c[2]; }
      g.setAttribute('color', new THREE.BufferAttribute(ca, 3));
      const na = new Float32Array(18);
      for (let k = 0; k < 6; k++) na[k * 3 + 1] = 1; // up normals (street.js pushQuadV)
      g.setAttribute('normal', new THREE.BufferAttribute(na, 3));
      mGeos.push(g);
    }
  }
  // deck lamps: every 45 m alternating sides on the parapet line (top of the
  // 0.95 m parapet box), arm facing the carriageway
  const LH = 4.0, LARM = 0.6;
  let lastL = -1e9, side = 1;
  for (let i = 0; i < D.length - 1; i++) {
    if (D[i][2] < DECK_Y0 || cum[i] - lastL < 45) continue;
    lastL = cum[i];
    const s = side; side = -side;
    const lat = s > 0 ? hi[i] + 0.11 : lo[i] - 0.11;
    const by = (s > 0 ? eYR[i] : eYL[i]) + 0.93; // parapet top
    const m = new THREE.Matrix4().makeRotationY(Math.atan2(fr[i].pz * s, -fr[i].px * s));
    m.setPosition(D[i][0] + fr[i].px * lat, by, D[i][1] + fr[i].pz * lat);
    const post = new THREE.CylinderGeometry(0.055, 0.09, LH, 5);
    post.translate(0, LH / 2, 0); post.applyMatrix4(m);
    const arm = new THREE.BoxGeometry(LARM, 0.05, 0.05);
    arm.translate(LARM / 2, LH - 0.08, 0); arm.applyMatrix4(m);
    lGeos.push(colG(post, 0x3a4045), colG(arm, 0x3a4045));
    const gl = new THREE.IcosahedronGeometry(0.17, 0);
    gl.translate(LARM - 0.07, LH - 0.26, 0); gl.applyMatrix4(m);
    gGeos.push(gl);
  }
  const py = new THREE.Group(); py.name = 'py06-cd';
  const addMerged = (geos, name, mat) => {
    if (!geos.length) return;
    const g = mergeGeometries(geos, false);
    for (const q of geos) q.dispose();
    if (!g) return;
    const me = new THREE.Mesh(g, mat);
    me.name = name;
    py.add(me);
  };
  addMerged(mGeos, 'py06-markings', new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide }));
  addMerged(lGeos, 'py06-lamps', new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.5, metalness: 0.45 }));
  if (gGeos.length) {
    const gm = new THREE.MeshStandardMaterial({
      color: 0xf3ead6, emissive: 0xffe2a0, emissiveIntensity: 0.04, roughness: 0.4, metalness: 0 });
    nightGlobes.push(gm); // [py06] S24-style night glow (lamps_main.js:78 pattern)
    addMerged(gGeos, 'py06-globes', gm);
  }
  group.add(py);
}
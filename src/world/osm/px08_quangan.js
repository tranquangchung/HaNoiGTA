// px08_quangan.js — PX08 (WAVE 27): Hồ Tây / Quảng An lakeside lamp rows.
//
// Gap this fills: the west-lake loop had NO street lighting at all. lakeside.js
// is the Hoàn Kiếm promenade only, lamps.js's Q01 ring pass is fed the Hoàn
// Kiếm ring (index.js), and lamps_main.js buildMainStreetLights is imported but
// never called (dead code). The scenery.js westShore bands (kè / walk / Ve Ho
// road / outer walk) and hf07 benches + railing cover paths and shade, so the
// missing "matched to OSM" piece on the Quảng An shore is the lamp row.
//
// Band: the water[0] (Hồ Tây) ring vertices within 400 m of the zones.js
// west_lake ("Quang An - Tay Ho") polygon — the three shore runs a resident
// recognises (Quảng Bá / Nhật Chiêu south-west, the Quán Thánh notch, and the
// Xuân Diệu / Tô Ngọc Vân north-east arc). Lamp rows step 30 m alternating
// sides, exactly the lamps_main recipe (post+arm merged dark IM, glowing-globe
// IM registered with night.js) so the lake lamps read as the same fixture
// family as the rest of the map. +2 draw calls total.
//
// Bands already drawn by westShore (offsets from the water edge, metres):
//   kè wall 2.0 · coping 2.6 · hf07 willows 4.9 · shore trees 6.5 · hf07
//   lộc vừng 7.8 · hf07 railing 9.05 · inner walk 9.0-11.4 (benches 10.1) ·
//   Ve Ho road 10.5-19.5 · outer walk 19.2-21.6 · big trees 25.
// Lamp offsets pick the carriageway shoulders clear of every fixed object:
//   water side 11.0 (between walk edge 11.4 and benches, arm over the road)
//   land  side 19.9 (outer walk, road edge 19.5, arm back over the road).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roadAt } from './profiles.js';
import { registerGlobe } from './night.js';
import { ZONES } from './zones.js';

const SPACING = 30;      // m between lamps (alternating sides -> 60 m per row)
const OFF_W = 11.0;      // water-side shoulder (walk ends 11.4, benches 10.1)
const OFF_L = 19.9;      // land-side shoulder (road ends 19.5, outer walk 19.2-21.6)
const EDGE = 6;          // trim at band-run ends (normal direction is unstable there)
const ROAD_M = 1.2;      // keep post bases off drawn carriageways (hf07 uses 0.9-1.0)
const BAND_R = 400;      // task scope: within 400 m of the west_lake zone poly

// point-in-polygon (ray cast) — hf07_shores.js copy
function inPoly(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(a) / 2;
}
// scenery.js westRing() copy: biggest non-river water far to the west = Hồ Tây
function westRing(nav) {
  let best = null, ba = 0;
  for (const w of nav.water || []) {
    const r = w.ring;
    if (!r || r.length < 8) continue;
    const a = ringArea(r);
    if (a < 200000 || a <= ba) continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0;
    for (const p of r) {
      x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
      z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]);
      cx += p[0]; cz += p[1];
    }
    if (x1 - x0 > 6000 || z1 - z0 > 6000) continue;
    cx /= r.length; cz /= r.length;
    if (cx > -1200 || cz > -1000) continue;
    ba = a; best = r;
  }
  return best;
}
// hf07_shores.js ringWalker: arc-length position + INLAND normal per segment
// (dry-side probe at the midpoint, centroid fallback on concave stretches)
function ringWalker(ring) {
  const segs = [];
  let P = 0, cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    let nx = -dz / L, nz = dx / L;
    const mx = a[0] + dx * 0.5, mz = a[1] + dz * 0.5, D = 2.5;
    const wp = inPoly(ring, mx + nx * D, mz + nz * D);
    const wm = inPoly(ring, mx - nx * D, mz - nz * D);
    if (wp !== wm) { if (wp) { nx = -nx; nz = -nz; } }
    else if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }
    segs.push({ ax: a[0], az: a[1], ux: dx / L, uz: dz / L, L, s0: P, nx, nz });
    P += L;
  }
  return {
    P,
    at(s) {
      s = ((s % P) + P) % P;
      let sg = segs[0];
      for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
      const d = s - sg.s0;
      return { x: sg.ax + sg.ux * d, z: sg.az + sg.uz * d, nx: sg.nx, nz: sg.nz };
    },
  };
}
// distance from (x,z) to a polygon: 0 inside, else min point-to-segment
function dPoly(x, z, poly) {
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = poly[i][0], az = poly[i][1], bx = poly[j][0], bz = poly[j][1];
    if ((az > z) !== (bz > z)) {
      const xi = ax + (z - az) * (bx - ax) / (bz - az);
      if (x < xi) inside = !inside;
    }
  }
  if (inside) return 0;
  let dmin = 1e9;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = poly[j][0], az = poly[j][1], bx = poly[i][0], bz = poly[i][1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    dmin = Math.min(dmin, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return dmin;
}

export function buildPX08Quangan({ THREE: T, nav }) {
  const zone = (ZONES || []).find((z) => z && z.id === 'west_lake');
  const ring = westRing(nav || {});
  if (!zone || !zone.poly || !ring) return null;

  // band = ring vertices within BAND_R of the zone poly, as contiguous circular
  // runs mapped to arc length on the walker (wrap-around run splits in two)
  const n = ring.length;
  const cum = new Array(n + 1); cum[0] = 0;
  for (let i = 0; i < n; i++) {
    const p = ring[i], q = ring[(i + 1) % n];
    cum[i + 1] = cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  const band = [];
  for (let i = 0; i < n; i++) band.push(dPoly(ring[i][0], ring[i][1], zone.poly) <= BAND_R);
  const runs = [];
  let cur = -1;
  for (let i = 0; i < n; i++) {
    if (band[i]) { if (cur < 0) cur = i; }
    else if (cur >= 0) { runs.push([cur, i - 1]); cur = -1; }
  }
  if (cur >= 0) {
    if (runs.length && runs[0][0] === 0) runs[0][1] = n - 1; // wrap: merge head into first run
    else runs.push([cur, n - 1]);
  }
  const arcs = [];
  for (const [i0, i1] of runs) {
    if (cum[i1] - cum[i0] < 2 * EDGE) continue;
    arcs.push([cum[i0] + EDGE, cum[i1] - EDGE]);
  }

  // candidate lamps: step SPACING, alternate water/land shoulder
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), ONE = new T.Vector3(1, 1, 1), V = new T.Vector3();
  const walker = ringWalker(ring);
  const lamps = [];
  for (const [sa, sb] of arcs) {
    let k = 0;
    for (let s = sa; s <= sb; s += SPACING, k++) {
      const p = walker.at(s);
      const waterSide = (k % 2) === 0;
      const off = waterSide ? OFF_W : OFF_L;
      const x = p.x + p.nx * off, z = p.z + p.nz * off;
      if (inPoly(ring, x, z)) continue;                                  // inside a bay
      const [dd, ww] = roadAt(x, z);
      if (dd < Math.max(ww, 5) / 2 + ROAD_M) continue;                   // street crossing
      if (dPoly(x, z, zone.poly) > BAND_R) continue;                     // 400 m scope
      // rotation.y = a maps local +x to (cos a, -sin a): aim the arm at the road
      const yaw = waterSide ? Math.atan2(-p.nz, p.nx) : Math.atan2(p.nz, -p.nx);
      lamps.push({ x, z, yaw });
    }
  }
  if (!lamps.length) return null;

  // lamps_main.js fixture: 4 m post + 0.6 m arm, dark metal; warm globe glows at night
  const LH = 4.0, LARM = 0.6;
  const post = new T.CylinderGeometry(0.055, 0.09, LH, 5); post.translate(0, LH / 2, 0);
  const arm = new T.BoxGeometry(LARM, 0.05, 0.05); arm.translate(LARM / 2, LH - 0.08, 0);
  const poleGeo = mergeGeometries([post, arm]); post.dispose(); arm.dispose();
  const globeGeo = new T.IcosahedronGeometry(0.17, 0); globeGeo.translate(LARM - 0.07, LH - 0.26, 0);
  const poleMat = new T.MeshStandardMaterial({ color: 0x3a4045, roughness: 0.5, metalness: 0.45 });
  const globeMat = new T.MeshStandardMaterial({ color: 0xf3ead6, emissive: 0xffe2a0, emissiveIntensity: 0.04, roughness: 0.4 });
  registerGlobe(globeMat);

  const poleIM = new T.InstancedMesh(poleGeo, poleMat, lamps.length);
  const globeIM = new T.InstancedMesh(globeGeo, globeMat, lamps.length);
  poleIM.name = 'px08-lamp-poles'; globeIM.name = 'px08-lamp-globes';
  for (let i = 0; i < lamps.length; i++) {
    const l = lamps[i];
    E.set(0, l.yaw, 0); Q.setFromEuler(E);
    M4.compose(V.set(l.x, 0, l.z), Q, ONE);
    poleIM.setMatrixAt(i, M4); globeIM.setMatrixAt(i, M4);
  }
  poleIM.instanceMatrix.needsUpdate = true; globeIM.instanceMatrix.needsUpdate = true;
  if (poleIM.computeBoundingSphere) { poleIM.computeBoundingSphere(); globeIM.computeBoundingSphere(); }
  const g = new T.Group();
  g.name = 'px08-quangan-lamps';
  g.add(poleIM, globeIM);
  g.userData.px08 = { lamps: lamps.length };
  return g;
}
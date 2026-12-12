// rf02_dong_xuan.js — RF02 (WAVE 53): Chợ Đồng Xuân market SURROUNDINGS.
// Stalls (sạp), overhead tarps (tấm bạt) and organized motorbike parking
// rows around the wholesale market — the photo-true layer between the
// facade/forecourt (landmarks.js dongXuan + Y11) and the shopfront kits.
// OSM basis (maps.mail.ru overpass, 2 queries, 2026-12-12, bbox around
// lat 21.0382 lon 105.8497): way 1212230635 Chợ Đồng Xuân (marketplace);
// way 700627459 Chợ Cầu Đông ~82 m; motorcycle_parking ways 1511147507
// (-336,-983 game coords, 7 pts), 1511147495 (-244,-1090, 10 pts),
// 1511147494 (-223,-1039, 8 pts) + node 7176674452 (-241,-1115) -> the 4
// parking rows below, aligned to the nearest street tangent; parking
// surface way 1511147485 (-298,-1083) and multi-storey 1511147488
// (-262,-1103) and Ki-ốt way 1511147493 (-233,-1076) are BUILDINGS = tile
// data, deliberately NOT duplicated here.
// Coverage check (chairman principle): landmarks.js dongXuan owns facade +
// Y11 forecourt (12 booths, lamps, signs, trees) -> keep-out below;
// street.js gan/cart/scooter = random vendor instances from profiles
// (Phố Đồng Xuân vendors 0.3, parkedScooters 0.5); hf04_life = random tea
// stalls + BICYCLE rows; ps05_market = corner flower stalls (dynamic, near
// player); nav derived marketSpots: 0 within 400 m of the market. True gap
// = dedicated market-surrounds dressing -> built here, coexistence with the
// random layers is expected and harmless (different bands + cadence).
// Budget: one merged BufferGeometry + one vertexColors material = +1 draw
// call (limit 6). NO colliders (walk-over sidewalk furniture, RC03/HF04
// precedent). Determinism: hash01-only seed stream, no Math.random.
import { streetNames, streetLines, normName, roadWidthAt } from './profiles.js';

const MC = [-319, -1028]; // market ring centre (landmarks.json dongXuan bbox)
// verbatim dongXuan ring from assets/osm/landmarks.json (keep-out source)
const RING = [[-295.3,-1072.5],[-290,-1060.6],[-287.9,-1055.7],[-278,-1033.6],[-275.5,-1028.1],[-269.8,-1015.2],[-268.5,-1012.5],[-266.6,-1008.1],[-323.7,-983.1],[-336.1,-977.7],[-338,-981.8],[-339.9,-985.8],[-348,-982.1],[-352.2,-991.6],[-359.8,-1008.8],[-368.1,-1027.8],[-372,-1036.7],[-364.9,-1039.9],[-366.9,-1044.3],[-368.3,-1047.2],[-297.9,-1078.2],[-296.6,-1075.4],[-295.3,-1072.5]];
const FORE = [-404, -1079, -364, -976]; // Y11 forecourt zone (facade normal -x per landmarks.js frame hint [-1,0])
const TARGETS = ['Phố Cầu Đông', 'Phố Nguyễn Thiện Thuật', 'Phố Hàng Khoai', 'Phố Đồng Xuân'];
// arc-length windows [d0,d1] per raw name (default 3..len-3); market-side parts only
const WIN = {
  'Phố Nguyễn Thiện Thuật': [143, 224], // (-201,-1060)->(-255,-1120) market-side leg
  'Phố Hàng Khoai': [106, 253],         // (-391,-1053)->(-255,-1120) north leg
  'Phố Đồng Xuân': [2, 80],             // NE leg only; the rest faces the forecourt
};
// OSM motorcycle_parking anchors -> organized rows (n = way point count)
const PARK = [
  { x: -336, z: -983, n: 7 },  // south face, way 1511147507
  { x: -244, z: -1090, n: 9 }, // east side, way 1511147495 (Nguyễn Thiện Thuật)
  { x: -223, z: -1039, n: 7 }, // east, way 1511147494
  { x: -241, z: -1115, n: 6 }, // NE corner, node 7176674452
];
const EDGE = 7.0;   // keep-out ring margin (m)
const JUNC = 9.0;   // stall reject distance to NON-target streets (junction mouths)
const TSTEP = 10.5; // tarp pole spacing along the street
const TARP_COLS = [0x2f6ea5, 0x27865a, 0x7a8288, 0x9ab8d2, 0x3a6ea5];
const GOOD = [0x4a8a3c, 0xc8453a, 0xd9a23e, 0x6aa84f, 0xb98d4f, 0xd9453a];
const CLOTH = [0x2f6ea5, 0xc8453a, 0xd9b23e, 0x4a8a58, 0x8a5aa8, 0xe0e0d8];
const BODY = [0x2f6ea5, 0xb02a1e, 0x26262a, 0x8a8f94, 0x3a6e4a, 0xd9b23e];
const WOOD = 0x8a6a3c, WOOD2 = 0x9a7a48, METAL = 0x8a8f94, DARK = 0x262626, TYRE = 0x1a1a1a;
const STRIPE = [0xc8453a, 0xe9e4d6];

function atDist(pts, d) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const ax = pts[i][0], az = pts[i][1];
    const dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
    const L = Math.hypot(dx, dz);
    if (d <= L || i === pts.length - 2) {
      const t = L > 0.001 ? Math.min(1, d / L) : 0;
      return [ax + dx * t, az + dz * t, (L ? dx / L : 1), (L ? dz / L : 0)];
    }
    d -= L;
  }
  return null;
}
function polyLen(pts) {
  let t = 0;
  for (let i = 0; i + 1 < pts.length; i++)
    t += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return t;
}
function hash01(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// distance from point p to segment a-b -> [dist, t]
function segD(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L = dx * dx + dz * dz;
  let t = L > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return [Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz)), t];
}
function pip(x, z, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins;
  }
  return ins;
}
// minimal geometry merge with vertex colour (PS04/RC03 mergeSimple + vc pattern)
function vc(THREE, geo, hex) {
  const n = geo.attributes.position.count;
  const c = new Float32Array(n * 3);
  const r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, b = (hex & 255) / 255;
  for (let i = 0; i < n; i++) { c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return geo;
}
function mergeSimple(THREE, list) {
  const gs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const col = new Float32Array(n * 3);
  let o = 0;
  for (const g of gs) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + c) * 3);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
// place a local-space geometry: rotateY(yaw) then translate to world (x,y,z)
function put(THREE, geo, yaw, x, y, z) {
  if (yaw) geo.rotateY(yaw);
  geo.translate(x, y, z);
  return geo;
}
function cyl(THREE, rt, rb, h, seg, y, hex) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(0, y, 0);
  return vc(THREE, g, hex);
}
function box(THREE, w, h, d, x, y, z, hex) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return vc(THREE, g, hex);
}

// ---- stall (sạp) builders: local +z = facing direction (toward road) ----
// kind 0: produce table + goods mounds; kind 1: fabric-roll stall (cloth
// bolts); kind 2: dry-goods table with striped awning (Hằng Mành style).
function mkStall(THREE, list, x, y, z, yaw, kind, H) {
  const L = 2.4, Dp = 1.1; // table footprint
  for (const [lx, lz] of [[-L / 2 + 0.08, -Dp / 2 + 0.08], [L / 2 - 0.08, -Dp / 2 + 0.08], [-L / 2 + 0.08, Dp / 2 - 0.08], [L / 2 - 0.08, Dp / 2 - 0.08]])
    list.push(put(THREE, box(THREE, 0.1, 0.78, 0.1, lx, 0.39, lz, WOOD), yaw, x, y, z));
  list.push(put(THREE, box(THREE, L, 0.09, Dp, 0, 0.82, 0, WOOD2), yaw, x, y, z));
  if (kind === 0) {
    for (let i = 0; i < 3; i++) {
      const r = 0.2 + H() * 0.08;
      const g = new THREE.IcosahedronGeometry(r, 0);
      g.scale(1.25, 0.62, 1);
      g.translate((i - 1) * 0.72, 0.9 + r * 0.4, (H() - 0.5) * 0.3);
      list.push(put(THREE, vc(THREE, g, GOOD[(i + (H() * 6 | 0)) % GOOD.length]), yaw, x, y, z));
    }
  } else if (kind === 1) {
    for (let i = 0; i < 4; i++) {
      const g = new THREE.CylinderGeometry(0.09, 0.09, 1.5, 8);
      g.rotateX(Math.PI / 2 - 0.35);
      g.translate(-0.85 + i * 0.55, 1.02 + (i % 2) * 0.1, 0);
      list.push(put(THREE, vc(THREE, g, CLOTH[(i * 2 + 1) % CLOTH.length]), yaw, x, y, z));
    }
  } else {
    for (const sx of [-1.05, 1.05])
      list.push(put(THREE, cyl(THREE, 0.045, 0.045, 2.5, 6, 1.25, DARK), yaw, x + Math.cos(yaw) * sx, y, z - Math.sin(yaw) * sx));
    const cw = L + 0.5, cd = Dp + 0.9;
    for (let i = 0; i < 4; i++) {
      const g = new THREE.BoxGeometry(cw / 4, 0.05, cd);
      g.rotateX(0.16);
      g.translate(-cw / 2 + cw / 8 + i * (cw / 4), 2.52, 0.18);
      list.push(put(THREE, vc(THREE, g, STRIPE[i % 2]), yaw, x, y, z));
    }
    for (let i = 0; i < 3; i++)
      list.push(put(THREE, box(THREE, 0.5, 0.34, 0.42, (i - 1) * 0.66, 1.03, 0, [0xb98d4f, 0xc8b07a, 0x8a6a3c][i]), yaw, x, y, z));
  }
}
// ---- tarp span (tấm bạt): sagging quad between two poles across the street ----
function mkTarpSpan(THREE, list, x0, z0, x1, z1, yBase, sag, hex) {
  const L = Math.hypot(x1 - x0, z1 - z0);
  if (L < 2) return;
  const g = new THREE.PlaneGeometry(L, 3.0, 6, 1);
  g.rotateX(-Math.PI / 2); // horizontal: x = along span, z = across (width)
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / L + 0.5;
    p.setY(i, -sag * Math.sin(Math.PI * Math.max(0, Math.min(1, t))));
  }
  g.computeVertexNormals();
  vc(THREE, g, hex);
  put(THREE, g, Math.atan2(-(z1 - z0), x1 - x0), (x0 + x1) / 2, yBase, (z0 + z1) / 2);
  list.push(g);
}
function mkTarpPole(THREE, list, x, y, z) {
  list.push(put(THREE, cyl(THREE, 0.07, 0.09, 3.1, 6, 1.55, DARK), 0, x, y, z));
}
// ---- motorbike (xe máy): ~12 parts, local +z = facing direction ----
function mkMotorbike(THREE, list, x, y, z, yaw, H) {
  const body = BODY[(H() * BODY.length) | 0];
  const wheel = () => { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.09, 10); g.rotateZ(Math.PI / 2); return g; };
  for (const wz of [0.62, -0.62]) {
    const g = wheel(); g.translate(0, 0.3, wz);
    list.push(put(THREE, vc(THREE, g, TYRE), yaw, x, y, z));
  }
  list.push(put(THREE, box(THREE, 0.15, 0.16, 1.15, 0, 0.55, 0, DARK), yaw, x, y, z)); // frame spine
  list.push(put(THREE, box(THREE, 0.26, 0.2, 0.5, 0, 0.72, 0.12, body), yaw, x, y, z)); // tank/cowl
  list.push(put(THREE, box(THREE, 0.24, 0.1, 0.58, 0, 0.8, -0.38, 0x3a2e26), yaw, x, y, z)); // saddle
  list.push(put(THREE, box(THREE, 0.5, 0.05, 0.05, 0, 1.02, 0.55, METAL), yaw, x, y, z)); // bars
  for (const sx of [-0.09, 0.09])
    list.push(put(THREE, box(THREE, 0.04, 0.55, 0.04, sx, 0.62, 0.6, METAL), yaw, x, y, z)); // forks
  list.push(put(THREE, box(THREE, 0.14, 0.1, 0.1, 0, 0.95, 0.62, 0xe8e2c8), yaw, x, y, z)); // headlight
  const ex = new THREE.CylinderGeometry(0.045, 0.055, 0.75, 6);
  ex.rotateX(Math.PI / 2); ex.translate(0.14, 0.34, -0.35);
  list.push(put(THREE, vc(THREE, ex, METAL), yaw, x, y, z)); // exhaust
  list.push(put(THREE, box(THREE, 0.22, 0.05, 0.3, 0, 0.86, -0.72, DARK), yaw, x, y, z)); // rear rack
}

export function buildRF02DongXuan(THREE, opts = {}) {
  const isWater = opts.isWater || (() => false);
  const groundY = opts.groundY || (() => 0);
  const group = new THREE.Group();
  group.name = 'rf02_dong_xuan';
  const names = streetNames();
  const tset = new Set(TARGETS.map(normName));
  const streets = [];
  for (let ni = 0; ni < names.length; ni++) {
    for (const pts of streetLines(ni)) {
      if (!pts || pts.length < 2) continue;
      streets.push({ nm: names[ni], pts, len: polyLen(pts), target: tset.has(normName(names[ni])) });
    }
  }
  // keep-out: market ring (pip + EDGE margin), Y11 forecourt rect, water
  const dRing = (x, z) => {
    let d = 1e9;
    for (let i = 0; i + 1 < RING.length; i++) d = Math.min(d, segD([x, z], RING[i], RING[i + 1])[0]);
    return d;
  };
  const keepOut = (x, z) =>
    isWater(x, z) || pip(x, z, RING) || dRing(x, z) < EDGE ||
    (x >= FORE[0] && x <= FORE[2] && z >= FORE[1] && z <= FORE[3]);
  // non-target street segments -> junction-mouth mask
  const otherSegs = [];
  for (const s of streets) if (!s.target)
    for (let i = 1; i < s.pts.length; i++) otherSegs.push([s.pts[i - 1], s.pts[i]]);
  const nearOther = (x, z, d) => {
    for (const [a, b] of otherSegs) if (segD([x, z], a, b)[0] < d) return true;
    return false;
  };
  const DC = (x, z) => Math.hypot(x - MC[0], z - MC[1]);
  let seed = 7300;
  const H = () => hash01(seed++);
  const list = [];
  let nStall = 0, nTarp = 0, nPole = 0, nBike = 0, maxDc = 0;
  // ---- stall rows along the target-street kerb bands ----
  for (const s of streets) {
    if (!s.target) continue;
    const w0 = (WIN[s.nm] || [3, s.len - 3])[0], w1 = (WIN[s.nm] || [3, s.len - 3])[1];
    for (let d = w0; d <= w1; d += 8.5) {
      const a = atDist(s.pts, d);
      if (!a) continue;
      const [px, pz, tx, tz] = a;
      const rw = roadWidthAt(px, pz);
      const half = (rw > 0 ? rw : 5) / 2;
      for (const side of [-1, 1]) {
        const nx = -tz * side, nz = tx * side;
        const lat = half + 1.35 + H() * 0.85;
        const x = px + nx * lat, z = pz + nz * lat;
        if (keepOut(x, z) || nearOther(x, z, JUNC) || DC(x, z) > 380) continue;
        if (H() < 0.18) continue; // hashed gaps (market breathing room)
        mkStall(THREE, list, x, groundY(x, z), z, Math.atan2(-nx, -nz), (H() * 3) | 0, H);
        nStall++;
        maxDc = Math.max(maxDc, DC(x, z));
      }
    }
  }
  // ---- tarp spans: pole pairs every TSTEP m, sagging quad between ----
  const poleKeys = new Set();
  const addPole = (x, z) => {
    const k = Math.round(x * 2) + ',' + Math.round(z * 2);
    if (poleKeys.has(k)) return;
    poleKeys.add(k);
    mkTarpPole(THREE, list, x, groundY(x, z), z);
    nPole++;
  };
  for (const s of streets) {
    if (!s.target || s.nm !== 'Phố Cầu Đông' && s.nm !== 'Phố Nguyễn Thiện Thuật' && s.nm !== 'Phố Hàng Khoai') continue;
    const w0 = (WIN[s.nm] || [3, s.len - 3])[0], w1 = (WIN[s.nm] || [3, s.len - 3])[1];
    for (const side of [-1, 1]) {
      let prev = null;
      for (let d = w0; d <= w1; d += TSTEP) {
        const a = atDist(s.pts, d);
        if (!a) continue;
        const [px, pz, tx, tz] = a;
        const rw = roadWidthAt(px, pz);
        const half = (rw > 0 ? rw : 5) / 2;
        const nx = -tz * side, nz = tx * side;
        const lat = half + 2.45;
        const x = px + nx * lat, z = pz + nz * lat;
        if (keepOut(x, z) || DC(x, z) > 380) { prev = null; continue; }
        const cur = [x, z];
        if (prev && H() < 0.55) {
          const dx = cur[0] - prev[0], dz = cur[1] - prev[1];
          const L = Math.hypot(dx, dz);
          const ux = dx / L, uz = dz / L;
          mkTarpSpan(THREE, list, prev[0] + ux * 0.7, prev[1] + uz * 0.7, cur[0] - ux * 0.7, cur[1] - uz * 0.7,
            2.75 + H() * 0.25, 0.2 + H() * 0.22, TARP_COLS[(H() * TARP_COLS.length) | 0]);
          nTarp++;
        }
        addPole(x, z);
        prev = cur;
      }
    }
  }
  // ---- organized motorbike rows at the 4 OSM motorcycle_parking anchors ----
  const nearestTangent = (x, z) => {
    let bd = 1e9, bt = [1, 0];
    for (const s of streets)
      for (let i = 1; i < s.pts.length; i++) {
        const [d] = segD([x, z], s.pts[i - 1], s.pts[i]);
        if (d < bd) {
          bd = d;
          const dx = s.pts[i][0] - s.pts[i - 1][0], dz = s.pts[i][1] - s.pts[i - 1][1];
          const L = Math.hypot(dx, dz) || 1;
          bt = [dx / L, dz / L];
        }
      }
    return bt;
  };
  const bikeRow = (ax, az, n) => {
    let x = ax, z = az;
    let dir = nearestTangent(x, z);
    // anchor inside the market keep-out -> step away from centre until clear
    for (let i = 0; i < 9 && keepOut(x, z); i++) {
      const ox = x - MC[0], oz = z - MC[1];
      const L = Math.hypot(ox, oz) || 1;
      x += (ox / L) * 2; z += (oz / L) * 2;
    }
    if (keepOut(x, z)) return;
    const yaw = Math.atan2(dir[0], dir[1]);
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 0.74;
      const bx = x + dir[0] * off, bz = z + dir[1] * off;
      if (keepOut(bx, bz) || isWater(bx, bz)) continue;
      mkMotorbike(THREE, list, bx, groundY(bx, bz), bz, yaw + (H() - 0.5) * 0.12, H);
      nBike++;
      maxDc = Math.max(maxDc, DC(bx, bz));
    }
  };
  for (const p of PARK) bikeRow(p.x, p.z, p.n);
  // 2 kerb-side organized rows on Cầu Đông (market-gate character, half+0.7
  // = between kerb and stall band, no stall overlap)
  for (const s of streets) {
    if (!s.target || s.nm !== 'Phố Cầu Đông') continue;
    for (const d of [30, 125]) {
      const a = atDist(s.pts, d);
      if (!a) continue;
      const [px, pz, tx, tz] = a;
      const rw = roadWidthAt(px, pz);
      const half = (rw > 0 ? rw : 6) / 2;
      const nx = -tz, nz = tx;
      const x = px + nx * (half + 0.7), z = pz + nz * (half + 0.7);
      if (keepOut(x, z) || nearOther(x, z, 5)) continue;
      const yaw = Math.atan2(tx, tz);
      for (let k = 0; k < 6; k++) {
        const off = (k - 2.5) * 0.74;
        const bx = x + tx * off, bz = z + tz * off;
        if (keepOut(bx, bz)) continue;
        mkMotorbike(THREE, list, bx, groundY(bx, bz), bz, yaw + (H() - 0.5) * 0.12, H);
        nBike++;
      }
    }
  }
  // ---- merge -> ONE mesh (+1 draw call) ----
  const merged = mergeSimple(THREE, list);
  const pos = merged.attributes.position.array;
  let nan = 0;
  for (let i = 0; i < pos.length; i++) if (!isFinite(pos[i])) { pos[i] = 0; nan++; }
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.04 }));
  mesh.name = 'rf02_mesh';
  mesh.castShadow = false; mesh.receiveShadow = false;
  group.add(mesh);
  const tris = merged.attributes.position.count / 3;
  const stats = { stalls: nStall, tarps: nTarp, poles: nPole, bikes: nBike, tris: Math.round(tris), maxDist: Math.round(maxDc), nanZeroed: nan };
  if (typeof window !== 'undefined') window.__rf02 = stats;
  return { group, stats, count: nStall + nTarp + nPole + nBike };
}
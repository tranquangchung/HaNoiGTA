// N09 — Red River bank + Bãi Giữa islet (WAVE 10): sand rim, dyke slope,
// banana/corn plots, houseboats. Everything merges into ONE vertex-coloured
// bucket -> ONE extra draw call; the mesh is named 'n09isle'.
// Placement is data-driven at build time from nav.json water rings (same
// projection as tools/osm/build.mjs). The only frozen data are the 43 OSM
// building=houseboat footprints (BOATS, derived offline from tiles i -2..3,
// j -9..-2) and the R05 road-corridor polyline (field setback; same coords
// as riverbank.js). R05's urban embankment (kè/walk/willow on the picked
// ring) is NOT duplicated: waterline cells within 13 m of one of its bank
// segments are skipped, and the dyke keeps clear of the road corridor.
import { mulberry32 } from '../../core/00_const.js';

let T = null; // THREE, assigned in buildRiverIsle

const Z = { x0: -1200, x1: 1400, z0: -3600, z1: -800 }; // analysis zone
const CELL = 30;
const ISLE = { x0: -760, x1: 920, z0: -3100, z1: -1220 }; // Bãi Giữa islet bbox
const ANCHOR = [0, -125]; // Hồ Gươm centre — same anchor as R05
const R05_R = 2300; // R05 urban bank reach (riverbank.js BANK_R)
// R05 corridor polyline (đê Bãi Giữa road), frozen in riverbank.js
const CORRIDOR = [
  [-406, -2746.5], [-401, -2731.5], [-375, -2690], [-300.5, -2543], [-295.5, -2513.5],
  [-272.5, -2450.5], [-222.5, -2374], [-164.5, -2316.5], [-110, -2226.5], [-55.5, -2116.5],
  [1, -2015], [4.5, -2012], [9, -2012.5], [160.5, -2071.5], [245.5, -2108],
  [260.5, -2108.5], [268.5, -2102.5], [419.5, -1757.5], [506.5, -1570], [514.5, -1567.5], [567, -1591.5],
];

// palette: wet sand, dry sand, dyke earth/grass, soil, corn, banana, boat woods
const C = {
  sand: 0xcfc09a, sandWet: 0xb9a87f, dykeGrass: 0x7d9455, dykeEarth: 0x8a7452,
  dirt: 0x9c8a62, cornA: 0xb3a44e, cornB: 0xc4b45e, banana: 0x4f7c36, bananaDk: 0x3f6a2e,
  hull: 0x5c4630, wood: 0x6e5836, cabin: 0x9a8455, thatch: 0x7c6a40, shedWall: 0x8d7d5f,
};

// ---------- vertex-coloured bucket -> one merged mesh (same as scenery.js) ----------
const _rgb = {};
function rgb(hex) {
  return _rgb[hex] || (_rgb[hex] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)));
}
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index, c = rgb(hex);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c[0], c[1], c[2]);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    return this;
  }
  get empty() { return !this.v; }
  mesh(mat, noCast) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat);
    m.userData.noCast = !!noCast;
    return m;
  }
}

// ---------- small geometry helpers ----------
// pip / bbox: point-in-ring and ring bounds (world x,z metres)
function pip(r, x, z) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function bboxOf(r) {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const p of r) { x0 = Math.min(x0, p[0]); z0 = Math.min(z0, p[1]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
  return [x0, z0, x1, z1];
}
function distSeg(px, pz, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - a[0]) * dx + (pz - a[1]) * dz) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t));
}
function dCorr(x, z) {
  let m = 1e9;
  for (let i = 0; i < CORRIDOR.length - 1; i++) m = Math.min(m, distSeg(x, z, CORRIDOR[i], CORRIDOR[i + 1]));
  return m;
}
// arbitrary quad from 4 corners [[x,y,z] x4]; winding auto-fixed to face up
function quadQ(b, P, hex) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([].concat(...P), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; }
    g.computeVertexNormals();
  }
  b.add(g, hex);
  g.dispose();
}
// axis-aligned flat quad y = const
function flat(b, x0, z0, x1, z1, y, hex) {
  quadQ(b, [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], hex);
}
// rotated box (yaw around Y); w = local X, h = Y, d = local Z
function boxQ(b, cx, cy, cz, w, h, d, yaw, hex) {
  const g = new T.BoxGeometry(w, h, d);
  if (yaw) g.rotateY(yaw);
  g.translate(cx, cy, cz);
  b.add(g, hex);
  g.dispose();
}
// flattened icosahedron clump (banana pseudo / shrub), base sits at y
function clump(b, x, z, y, s, hex) {
  const g = new T.IcosahedronGeometry(s, 0);
  g.scale(1, 0.62, 1);
  g.translate(x, y + s * 0.62, z); // base sits exactly at y (never below ground)
  b.add(g, hex);
  g.dispose();
}

// ---------- frozen houseboat table (OSM building=houseboat, offline-derived) ----------
// entries: [x, z, yaw, inWater, hullLen, hullWid]; yaw rad, hull long axis = local Z
const BOATS = [
[153.9,-2194.4,1.323,1,9.3,3.2],
[144.5,-2197.3,1.283,1,10.9,3.2],
[130.9,-2197.4,-1.765,1,11.6,3.2],
[120.3,-2199.4,1.377,1,11.4,3.2],
[109.1,-2201.5,1.389,1,8,3.2],
[82.7,-2206.7,-1.727,1,7.8,3.2],
[74.8,-2207.9,1.415,1,7.9,3.2],
[62.8,-2214.0,1.1,1,8.6,3.2],
[49.8,-2219.1,1.198,1,11.5,3.2],
[297.1,-2182.1,0.457,1,8.2,3.2],
[301.7,-2172.8,-2.684,1,10.1,3.2],
[288.2,-2166.9,-0.671,1,12,3.2],
[269.1,-2161.7,-1.851,1,7.7,3.2],
[258.9,-2164.6,1.291,1,12,3.2],
[247.4,-2169.6,-1.852,1,12,3.2],
[235.6,-2173.0,1.289,1,10.1,3.2],
[222.9,-2176.6,-2.024,1,10,3.2],
[212.9,-2181.4,-1.935,1,9.9,3.2],
[205.6,-2184.3,1.207,1,6.6,2.7],
[195.4,-2185.8,2.828,1,12,3.2],
[197.9,-2193.6,-0.314,1,8.6,3.2],
[184.3,-2187.2,1.455,1,7.9,3],
[173.2,-2190.7,1.265,1,12,3],
[161.6,-2192.5,-1.819,1,9.1,3.2],
[182.8,-2233.1,0.364,1,9.2,3.2],
[280.1,-2156.8,-1.992,1,9,3.2],
[386.4,-2139.4,0,0,12,3.2],
[390.1,-2132.4,0,0,7.7,3.2],
[417.6,-2110.1,0,0,10.3,3.2],
[445.6,-2066.5,0,0,11.5,3.2],
[456.5,-2039.8,0,0,12,3.2],
[463.6,-2020.0,0,0,12,3.2],
[484.9,-1985.7,0,0,12,3.2],
[500.3,-1929.8,0,0,12,3.2],
[502.7,-1919.0,0,0,12,3.2],
[536.3,-1827.6,0,0,12,3.2],
[540.5,-1820.3,0,0,10.8,3.2],
[599.8,-1658.8,0,0,12,3.2],
[568.6,-1739.9,0.785,1,11,3.2],
[1055.3,-2510.6,1.571,1,12,3.2],
[1739.8,-2244.9,0,0,6.6,2.8],
[1742.5,-2253.3,0,0,8.3,3],
[1739.3,-2271.6,0,0,12,3.2],
];

// ---------- entry ----------
export function buildRiverIsle({ THREE, mats, nav }) {
  T = THREE;
  try {
    const rnd = mulberry32(909);
    const b = new Bkt();
    const dykeCells = []; // BUG#3 longbien-sunk: dyke footprints for the groundY height query
    // --- water rings intersecting the zone ---
    const rings = [];
    for (const w of nav.water || []) {
      if ((w.kind !== 'river' && w.kind !== 'oxbow') || !w.ring) continue;
      const bb = bboxOf(w.ring);
      if (bb[2] > Z.x0 - 100 && bb[0] < Z.x1 + 100 && bb[3] > Z.z0 - 100 && bb[1] < Z.z1 + 100) rings.push(w.ring);
    }
    if (!rings.length) return null;
    const NX = Math.round((Z.x1 - Z.x0) / CELL), NZ = Math.round((Z.z1 - Z.z0) / CELL);
    const wat = new Uint8Array(NX * NZ);
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      const x = Z.x0 + (ix + 0.5) * CELL, z = Z.z0 + (iz + 0.5) * CELL;
      for (const r of rings) if (pip(r, x, z)) { wat[iz * NX + ix] = 1; break; }
    }
    // --- R05 bank-segment skip zone: same ring pick as riverbank.js (bbox
    //     distance to the anchor); segment midpoints within R05_R ---
    let pick = null;
    for (const w of nav.water || []) {
      if (w.kind !== 'river' || !w.ring) continue;
      const bb = bboxOf(w.ring);
      const dx = Math.max(bb[0] - ANCHOR[0], 0, ANCHOR[0] - bb[2]);
      const dz = Math.max(bb[1] - ANCHOR[1], 0, ANCHOR[1] - bb[3]);
      const s = Math.hypot(dx, dz);
      if (!pick || s < pick.s) pick = { r: w.ring, s };
    }
    const segMid = [];
    if (pick) for (let i = 0; i < pick.r.length - 1; i++) {
      const a = pick.r[i], q = pick.r[i + 1];
      const L = Math.hypot(q[0] - a[0], q[1] - a[1]);
      if (L < 1 || L > 400) continue;
      const mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2;
      if (Math.hypot(mx - ANCHOR[0], mz - ANCHOR[1]) <= R05_R) segMid.push([mx, mz]);
    }
    // --- field-ok mask: islet interior, >=60 m from any water, off the road
    //     corridor, beyond the R05 urban reach (village side excluded) ---
    const F = new Uint8Array(NX * NZ);
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      if (wat[iz * NX + ix]) continue;
      const x = Z.x0 + (ix + 0.5) * CELL, z = Z.z0 + (iz + 0.5) * CELL;
      if (!(x > ISLE.x0 && x < ISLE.x1 && z > ISLE.z0 && z < ISLE.z1)) continue;
      if (Math.hypot(x - ANCHOR[0], z - ANCHOR[1]) <= R05_R + 100) continue;
      if (dCorr(x, z) < 14) continue;
      let ok = 1;
      for (let dz = -2; dz <= 2 && ok; dz++) for (let dx = -2; dx <= 2; dx++) {
        const jx = ix + dx, jz = iz + dz;
        if (jx < 0 || jz < 0 || jx >= NX || jz >= NZ) continue;
        if (wat[jz * NX + jx]) { ok = 0; break; }
      }
      F[iz * NX + ix] = ok;
    }
    // --- sand rim + wet band + islet dyke on eligible waterline cells ---
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      if (wat[iz * NX + ix]) continue;
      const x = Z.x0 + (ix + 0.5) * CELL, z = Z.z0 + (iz + 0.5) * CELL;
      let nw = 0, ox = 0, oz = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const jx = ix + dx, jz = iz + dz;
        if (jx < 0 || jz < 0 || jx >= NX || jz >= NZ) continue;
        if (wat[jz * NX + jx]) { nw++; ox += dx; oz += dz; }
      }
      if (!nw) continue;
      let nearR05 = false;
      for (const m of segMid) if (Math.hypot(m[0] - x, m[1] - z) < 13) { nearR05 = true; break; }
      if (nearR05) continue;
      const inIsle = x > ISLE.x0 && x < ISLE.x1 && z > ISLE.z0 && z < ISLE.z1;
      const ol = Math.hypot(ox, oz) || 1, ux = ox / ol, uz = oz / ol; // outward (toward water)
      const px = -uz, pz = ux; // along-shore
      const hw = (CELL + 8) / 2, e = CELL / 2;
      const sx = x + ux * e, sz = z + uz * e; // waterline point at the cell edge
      // sand: 2 m under the water sheet -> 14 m inland
      quadQ(b, [
        [sx + ux * 2 + px * hw, 0.048, sz + uz * 2 + pz * hw],
        [sx - ux * 14 + px * hw, 0.048, sz - uz * 14 + pz * hw],
        [sx - ux * 14 - px * hw, 0.048, sz - uz * 14 - pz * hw],
        [sx + ux * 2 - px * hw, 0.048, sz + uz * 2 - pz * hw],
      ], C.sand);
      // wet band along the water end
      quadQ(b, [
        [sx + ux * 2 + px * hw, 0.058, sz + uz * 2 + pz * hw],
        [sx - ux * 6 + px * hw, 0.058, sz - uz * 6 + pz * hw],
        [sx - ux * 6 - px * hw, 0.058, sz - uz * 6 - pz * hw],
        [sx + ux * 2 - px * hw, 0.058, sz + uz * 2 - pz * hw],
      ], C.sandWet);
      // dyke on the islet, clear of the road corridor (R05 walk/willow zone)
      if (inIsle && dCorr(x, z) >= 16) {
        dykeCells.push({ x: sx, z: sz, ux, uz, hw });
        quadQ(b, [ // front slope: y 0.07 at 4 m inland -> crest 1.2 at 15 m
          [sx - ux * 4 + px * hw, 0.07, sz - uz * 4 + pz * hw],
          [sx - ux * 15 + px * hw, 1.2, sz - uz * 15 + pz * hw],
          [sx - ux * 15 - px * hw, 1.2, sz - uz * 15 - pz * hw],
          [sx - ux * 4 - px * hw, 0.07, sz - uz * 4 - pz * hw],
        ], C.dykeEarth);
        quadQ(b, [ // crest cap 15 -> 20 m
          [sx - ux * 15 + px * hw, 1.22, sz - uz * 15 + pz * hw],
          [sx - ux * 20 + px * hw, 1.22, sz - uz * 20 + pz * hw],
          [sx - ux * 20 - px * hw, 1.22, sz - uz * 20 - pz * hw],
          [sx - ux * 15 - px * hw, 1.22, sz - uz * 15 - pz * hw],
        ], C.dykeGrass);
        quadQ(b, [ // back slope: crest -> ground at 27 m
          [sx - ux * 20 + px * hw, 1.22, sz - uz * 20 + pz * hw],
          [sx - ux * 27 + px * hw, 0.05, sz - uz * 27 + pz * hw],
          [sx - ux * 27 - px * hw, 0.05, sz - uz * 27 - pz * hw],
          [sx - ux * 20 - px * hw, 1.22, sz - uz * 20 - pz * hw],
        ], C.dykeGrass);
      }
    }
    // --- field plots on clean 2x2 blocks (corn stripes / banana + clumps) ---
    for (let iz = 0; iz < NZ - 1; iz++) for (let ix = 0; ix < NX - 1; ix++) {
      if (!(F[iz * NX + ix] && F[iz * NX + ix + 1] && F[(iz + 1) * NX + ix] && F[(iz + 1) * NX + ix + 1])) continue;
      if (rnd() > 0.8) continue;
      const cx = Z.x0 + (ix + 1) * CELL, cz = Z.z0 + (iz + 1) * CELL;
      const half = 13, corn = rnd() < 0.55;
      flat(b, cx - half, cz - half, cx + half, cz + half, 0.062, corn ? C.dirt : C.bananaDk);
      for (let k = 0; k < 4; k++) {
        const x0 = cx - half + 1 + k * 6.2, x1 = x0 + 5.2;
        flat(b, x0, cz - half + 1, x1, cz + half - 1, 0.075, corn ? (k % 2 ? C.cornA : C.cornB) : (k % 2 ? C.banana : C.bananaDk));
      }
      if (!corn && rnd() < 0.85) {
        const nCl = 2 + ((rnd() * 2) | 0);
        for (let k = 0; k < nCl; k++) {
          const qx = cx + (rnd() < 0.5 ? -1 : 1) * (half - 2 - rnd() * 3);
          const qz = cz + (rnd() < 0.5 ? -1 : 1) * (half - 2 - rnd() * 3);
          clump(b, qx, qz, 0.06, 1.4 + rnd() * 0.6, rnd() < 0.5 ? C.banana : C.bananaDk);
        }
      }
    }
    // --- houseboats: in-water hull + cabin + thatch at the OSM mooring
    //     footprints; beached ones become low stilt sheds ---
    for (const t of BOATS) {
      const x = t[0], z = t[1], yaw = t[2], len = t[4], wid = t[5];
      if (t[3]) {
        boxQ(b, x, 0.44, z, wid, 0.84, len, yaw, C.hull); // bottom 0.02, deck 0.86
        boxQ(b, x, 0.9, z, wid * 0.86, 0.12, len * 0.9, yaw, C.wood);
        const off = len * 0.2;
        const ax = x - Math.sin(yaw) * off, az = z - Math.cos(yaw) * off;
        boxQ(b, ax, 1.61, az, wid * 0.72, 1.3, len * 0.44, yaw, C.cabin);
        boxQ(b, ax, 2.34, az, wid * 0.92, 0.16, len * 0.56, yaw, C.thatch);
      } else {
        for (const q of [-1, 1]) for (const r of [-1, 1])
          boxQ(b, x + q * len * 0.3, 0.3, z + r * wid * 0.3, 0.24, 0.6, 0.24, 0, C.wood);
        boxQ(b, x, 1.7, z, len * 0.78, 2.2, wid * 0.78, 0, C.shedWall);
        boxQ(b, x, 2.9, z, len * 0.95, 0.18, wid * 0.98, 0, C.thatch);
      }
    }
    // BUG#3 longbien-sunk: walkable height of the dyke as DRAWN (front slope
    // 0.07@4m -> 1.2@15m, crest cap 1.22@15-20m, back slope -> 0.05@27m).
    // The mesh is merged with no collider, so groundY had to know this profile
    // or the player sank into it at Cau Long Bien (611,-1611).
    const isleY = (x, z) => {
      let best = 0;
      for (const c of dykeCells) {
        const dx = x - c.x, dz = z - c.z;
        if (dx < -34 || dx > 34 || dz < -34 || dz > 34) continue;
        const d = -(dx * c.ux + dz * c.uz);   // inland from the waterline
        if (d < 4 || d > 27) continue;
        const lat = dx * -c.uz + dz * c.ux;   // along-shore
        if (lat < -c.hw || lat > c.hw) continue;
        const y = d < 15 ? 0.07 + 1.13 * (d - 4) / 11 : d <= 20 ? 1.22 : 1.22 - 1.17 * (d - 20) / 7;
        if (y > best) best = y;
      }
      return best;
    };
    if (nav) nav.isleY = isleY;
    if (b.empty) return null;
    const m = b.mesh(mats.solid, true);
    m.name = 'n09isle';
    return m;
  } catch (e) {
    console.warn('n09isle: build skipped:', e && e.message);
    return null;
  }
}
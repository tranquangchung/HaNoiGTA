// rf07.js — RF07 (WAVE 53): Long Biên bridge EAST bridgehead kè.
// The east bank where the Long Biên deck lands in Long Biên town (world
// x ~1203..1240, z -1643..-1829, Red River right bank) belongs to a water
// ring that R05's pickRedRiver never selects (its ring bbox stops at
// x=1013), while both the west water-foot bank and the Chương Dương
// riverbank strip got R05's kè. This module closes that asymmetry in the
// same visual language: stone kè + coping + narrow walk, willows at the
// water edge, scrub on the crest, big trees behind the walk (the exact
// riverbank.js constants and cadences).
// Geometry is FROZEN offline (streets/nav ring probes, half-metre decode):
// every segment and planting position validated — not in any water ring,
// >= hw+0.5 m from every decoded road centreline (hw = 3 + w*1.2), >= 3 m
// from tile buildings, and clear of the live carriageway test (graph.json:
// 0 of the 17 trunks / 24 shrubs would be rejected by trunk_guard TR01).
// The run stops ~21 m short of the Ngõ 219 lane and
// the bridge approach embankment (segment trimmed at t=0.7).
// One merged vertex-coloured bucket -> exactly ONE extra draw call, named
// 'rf07eastbank' (N09 pattern, noCast). Trees join the shared trees
// instancer (+0 draws). No colliders — exact R05 kè precedent.
// API: buildRF07EastBank(THREE, mats, trees) -> Mesh | null
let T = null;

const C = {
  stoneDark: 0x7d776b, stone: 0xa9a294, walk: 0xb8ad98, walkAlt: 0xaca18c,
  leafA: 0x6f9c4c, leafB: 0x5c8a42, leafC: 0x86aa58,
};

const SEGS = [
  [1204.6, -1642.7, 1203.0, -1692.7, 0.999, -0.032, 0],
  [1203.0, -1692.7, 1228.4, -1779.2, 0.959, 0.282, 1],
  [1228.4, -1779.2, 1226.0, -1828.5, 0.999, -0.05, 1],
];
const WILL = [
  [1208.84, -1642.84, 0.99],
  [1208.42, -1661.33, 1.08],
  [1207.85, -1680.32, 1.03],
  [1207.2, -1693.52, 1.19],
  [1212.98, -1712.15, 1.04],
  [1219.28, -1731.14, 1.17],
  [1224.32, -1748.42, 1.0],
  [1229.38, -1765.18, 1.05],
  [1233.15, -1782.76, 1.15],
  [1230.81, -1799.67, 1.1],
  [1230.26, -1815.16, 1.01],
];
const SHRUB = [
  [1209.46, -1642.94, 0.94, 1, 0.02],
  [1210.88, -1653.0, 0.81, 0, 0.025],
  [1210.46, -1660.33, 1.18, 0, 0.017],
  [1210.71, -1667.79, 1.2, 0, 0.017],
  [1209.96, -1674.02, 1.19, 1, 0.051],
  [1208.38, -1683.07, 1.17, 0, 0.003],
  [1209.24, -1690.3, 0.84, 0, 0.026],
  [1210.0, -1698.45, 0.85, 1, 0.06],
  [1212.05, -1705.26, 1.09, 0, 0.042],
  [1216.25, -1713.6, 0.85, 0, 0.029],
  [1218.22, -1720.31, 1.04, 0, 0.056],
  [1219.19, -1728.36, 0.84, 0, 0.033],
  [1221.93, -1736.65, 0.96, 1, 0.026],
  [1225.45, -1744.99, 0.86, 1, 0.005],
  [1226.74, -1752.92, 0.87, 1, 0.001],
  [1230.54, -1760.91, 0.8, 0, 0.051],
  [1232.06, -1768.25, 1.07, 1, 0.027],
  [1234.81, -1776.35, 1.06, 1, 0.023],
  [1234.41, -1786.1, 0.87, 1, 0.023],
  [1232.84, -1794.33, 0.96, 1, 0.056],
  [1232.51, -1803.51, 1.13, 1, 0.006],
  [1232.58, -1811.67, 1.2, 1, 0.056],
  [1232.68, -1819.84, 1.11, 1, 0.003],
  [1231.72, -1827.9, 0.8, 0, 0.059],
];
const BIG = [
  [1218.62, -1643.15, 1.74, 1],
  [1216.43, -1676.6, 1.46, 0],
  [1221.97, -1704.82, 1.52, 1],
  [1226.5, -1732.15, 1.58, 1],
  [1237.96, -1764.74, 1.71, 2],
  [1242.42, -1797.25, 1.35, 2],
];

// ---- vertex-coloured bucket -> one merged mesh (same as river_isle.js) ----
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

// one shrub blob: icosahedron, flattened, sunk a little (riverbank.js
// shrubAt; the y jitter is frozen into the data so shrubs consume no rng —
// the tree jitter rides the shared stream at the call site, which scenery.js
// places after streetTrees so no baseline tree moves)
function shrubAt(B, x, z, sc, hex, yj) {
  const g = new T.IcosahedronGeometry(0.55 * sc, 0);
  g.scale(1, 0.72, 1);
  g.translate(x, 0.3 * sc + yj, z);
  B.add(g, hex); g.dispose();
}
// walk slab across a kè segment: quad from offset o0 to o1 on the land side
function slabSeg(B, a, b, nx, nz, o0, o1, hex) {
  const ax = a[0] + nx * o0, az = a[1] + nz * o0;
  const bx2 = a[0] + nx * o1, bz2 = a[1] + nz * o1;
  const cx = b[0] + nx * o1, cz = b[1] + nz * o1;
  const dx = b[0] + nx * o0, dz = b[1] + nz * o0;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(
    [ax, 0.07, az, bx2, 0.07, bz2, cx, 0.07, cz, dx, 0.07, dz], 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(
    [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  B.add(g, hex); g.dispose();
}

export function buildRF07EastBank(THREE, mats, trees) {
  try {
    T = THREE;
    const B = new Bkt();
    const leafMix = [C.leafA, C.leafB, C.leafC];
    for (const sg of SEGS) {
      const [ax, az, bx, bz, nx, nz, wc] = sg;
      const L = Math.hypot(bx - ax, bz - az);
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const rot = Math.atan2(-(bz - az), bx - ax);
      const wall = new T.BoxGeometry(L + 0.6, 1.0, 0.7);
      wall.rotateY(rot);
      wall.translate(mx + nx * 0.35, 0.5, mz + nz * 0.35);
      B.add(wall, C.stoneDark); wall.dispose();
      const cop = new T.BoxGeometry(L + 0.6, 0.28, 1.3);
      cop.rotateY(rot);
      cop.translate(mx + nx * 0.85, 1.12, mz + nz * 0.85);
      B.add(cop, C.stone); cop.dispose();
      slabSeg(B, [ax, az], [bx, bz], nx, nz, 2.2, 6.4, wc ? C.walk : C.walkAlt);
    }
    for (const w of WILL) trees.addWil(w[0], w[1], w[2]);
    for (const s of SHRUB) shrubAt(B, s[0], s[1], s[2], s[3] ? C.leafB : C.leafA, s[4]);
    for (const g of BIG) trees.addBig(g[0], g[1], g[2], leafMix[g[3]]);
    if (B.empty) return null;
    const m = B.mesh(mats.solid, true);
    m.name = 'rf07eastbank';
    return m;
  } catch (e) {
    console.warn('rf07eastbank: build skipped:', e && e.message);
    return null;
  }
}
// pr11_cables.js — PR11 (WAVE 20): tangled power cables along the 20 busiest
// streets. Task (BACKLOG.md:447): "Tangled power cables: catenary bundles
// between poles along the 20 busiest streets, instanced, sag curve,
// transformer boxes."
//
// Base = play-v8 (read-only). NOTE: Z24's lamps_main.js (map-wide poles +
// cables) is imported by osm/index.js:59 but never called — dead code — so no
// live poles exist map-wide. This module therefore installs its own concrete
// poles using the Z24 rules verbatim (tapered column PH 6.5 m, cross-arm at
// 6.1 m, kerb offset width/2 + 0.35, never in the carriageway, HF08 state-zone
// exclusion, rows split into contiguous runs so cables never dangle) and hangs
// 3-strand catenary bundles (parabolic sag chords) between consecutive poles.
// Transformer boxes follow the PC04 precedent ("ground MV cabinets only,
// everything else is overhead"): pole-mounted cabinets are airborne (no
// collider) and ground MV cabinets are the only collider'd items.
//
// BUSIEST = the 20 street names with the highest OSM-importance-weighted
// carriageway length (claim-dir gen_rank.py; sources: assets/osm/streets.json
// roads[] = [cls, nameIdx, half-metre deltas] + tools/osm/names.mjs:37-44
// class map 0 trunk/motorway … 5 service, 6 pedestrian, 7 alley; classes 6/7
// carry no power infrastructure; bridges "Cầu *" excluded — deck is
// carriageway and the landmark decks belong to MP05/bridge_detail). Ranking
// output: Võ Chí Công 43834 … Láng 8712 (81.6 km vehicular total).
//
// Draws: 4 InstancedMeshes (poles / cable segments / overhead xfmr / ground
// cabinets) = 4 of the +6 budget. Deterministic: all jitter from hash01 of
// the span index — no Math.random, rebuilds are identical.
import { inStatePoly } from './statezone.js';
import { streetNames, streetLines, roadWidthAt } from './profiles.js';

const BUSIEST = [
  'Đường Võ Chí Công', // score 43834, vehicular 7209 m
  'Đường Âu Cơ', // score 23351, vehicular 9169 m
  'Đường Vành đai 2', // score 19938, vehicular 2492 m
  'Đường Ngọc Thụy', // score 18849, vehicular 9770 m
  'Đê Phương Trạch', // score 16758, vehicular 4189 m
  'Phố Kim Mã', // score 15467, vehicular 4528 m
  'Đường Nguyễn Chí Thanh', // score 14871, vehicular 3718 m
  'Đường Bưởi', // score 13959, vehicular 3599 m
  'Đường Lạc Long Quân', // score 13616, vehicular 6808 m
  'Đường Yên Phụ', // score 13414, vehicular 3354 m
  'Phố Láng Hạ', // score 13313, vehicular 3328 m
  'Phố Xã Đàn', // score 10652, vehicular 2663 m
  'Đường Vành đai 1', // score 10496, vehicular 2624 m
  'Phố Đào Tấn', // score 9829, vehicular 2457 m
  'Đường Lê Duẩn', // score 9448, vehicular 2362 m
  'Đường Trần Quang Khải', // score 9211, vehicular 2303 m
  'Phố Giảng Võ', // score 9199, vehicular 2504 m
  'Đường Nghi Tàm', // score 8817, vehicular 3035 m
  'Đường La Thành', // score 8749, vehicular 3350 m
  'Đường Láng', // score 8712, vehicular 2178 m
];

const EDGE = 6;        // skip first/last metres of a way (junctions) — Z24
const POLE_STEP = 30;  // m between poles — Z24 POLE_STEP
const PH = 6.5;        // pole height — Z24
const ARM_Y = 6.1;     // cross-arm centre height — Z24 (PH - 0.4)
const STRANDS = [
  { off: -0.30, sag: 0.34, r: 0.030 }, // LV bundle on the arm tip, tight
  { off: 0.00, sag: 0.58, r: 0.024 },  // middle line, mid sag
  { off: 0.30, sag: 0.88, r: 0.017 },  // old comms line on the other tip, deep sag
];
const SEGS = 4;         // chord instances per strand per span (parabola)
const XFMR_EVERY = 10;  // overhead transformer every 10th pole (~300 m)
const CAB_EVERY = 12;   // ground MV cabinet every 12th pole (~360 m)
const CAB_H = 0.95;     // ground cabinet height — PC04 precedent
const XFMR_Y = 4.30;    // overhead cabinet centre (spans 3.94..4.72, below the
                       // 6.1 arm, above head height — airborne, no collider)

// point + unit direction at arc length d along a polyline (Z24 lamps_main.js)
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
// deterministic jitter in [0,1) from an integer-ish seed
function hash01(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
// minimal geometry merge (position/normal/uv, non-indexed) — avoids the
// three/addons dependency so the offline stub harness runs unmodified
function mergeSimple(THREE, list) {
  const gs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  for (const g of gs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of gs) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += c;
    const j = list.indexOf(g);
    if (j < 0) g.dispose(); // toNonIndexed copy — caller keeps owning the original
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

export function buildPr11Cables(THREE, opts) {
  opts = opts || {};
  const isWater = opts.isWater || (() => false);
  const groundY = opts.groundY || (() => 0);
  const colliders = opts.colliders || null;
  const group = new THREE.Group();
  group.name = 'pr11-root';
  const stats = { streets: 0, missing: [], poles: 0, spans: 0, xfmr: 0, cab: 0, inst: 0, cols: 0 };
  const names = streetNames();
  if (!names || !names.length) { group.userData.stats = stats; return { group, stats }; }

  // ---- geometries (Z24 pole look; unit cable cylinder scaled per instance) --
  const col = new THREE.CylinderGeometry(0.09, 0.13, PH, 5);
  col.translate(0, PH / 2, 0);
  const bar = new THREE.BoxGeometry(0.9, 0.07, 0.07);
  bar.translate(0, ARM_Y, 0);
  const poleGeo = mergeSimple(THREE, [col, bar]);
  col.dispose(); bar.dispose();
  const segGeo = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true); // open tube
  const body = new THREE.BoxGeometry(0.52, 0.72, 0.30);
  const lid = new THREE.BoxGeometry(0.58, 0.06, 0.36);
  lid.translate(0, 0.39, 0);
  const xfmrGeo = mergeSimple(THREE, [body, lid]);
  body.dispose(); lid.dispose();
  const cabGeo = new THREE.BoxGeometry(0.5, CAB_H, 0.4);
  cabGeo.translate(0, CAB_H / 2, 0);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x9a968c, roughness: 0.9, metalness: 0 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.55, metalness: 0.1 });
  const xfmrMat = new THREE.MeshStandardMaterial({ color: 0x6f7a63, roughness: 0.75, metalness: 0.25 });
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x77807a, roughness: 0.8, metalness: 0.2 });

  // ---- placement pass -------------------------------------------------------
  const poles = []; // { x, y(base), z, yaw, ax, az } — arm unit vector (cos yaw, -sin yaw)
  const spans = []; // [ poleIdxA, poleIdxB, spanGlobalIdx ]
  const xfmrAt = [], cabAt = [];
  let gi = 0; // global pole counter (transformer phase is map-wide, per street)
  for (const nm of (opts.streets || BUSIEST)) { // GQ02: zone-scoped reuse (temple district)
    const ni = names.indexOf(nm);
    if (ni < 0) { stats.missing.push(nm); continue; }
    stats.streets++;
    for (const pts of streetLines(ni)) {
      if (!pts || pts.length < 2) continue;
      const mid = pts[pts.length >> 1];
      const w = roadWidthAt(mid[0], mid[1]);
      if (!w) continue; // unprofiled way: no carriageway width — Z24 rule
      const total = polyLen(pts);
      if (total < 2 * EDGE + 20) continue;
      const off = w / 2 + 0.35; // kerb side, never in the carriageway — Z24
      let run = [];
      const flush = () => {
        if (run.length >= 2) {
          const base = poles.length;
          for (let i = 0; i < run.length; i++) {
            const p = run[i];
            poles.push({ x: p.x, y: p.gy, z: p.z, yaw: p.yaw, ax: Math.cos(p.yaw), az: -Math.sin(p.yaw) });
            if ((gi + i) % XFMR_EVERY === 4) xfmrAt.push(poles.length - 1);
            if ((gi + i) % CAB_EVERY === 9) cabAt.push(poles.length - 1);
          }
          for (let i = 0; i + 1 < run.length; i++) spans.push([base + i, base + i + 1, gi + i]);
          gi += run.length;
        }
        run = [];
      };
      for (let d = EDGE; d <= total - EDGE; d += POLE_STEP) {
        const p = atDist(pts, d);
        if (!p) continue;
        const x = p[0] - p[3] * off, z = p[1] + p[2] * off; // normal (-dz, dx), Z24 side=1
        const yaw = Math.atan2(-p[2], -p[3]);
        if (inStatePoly(x, z) || isWater(x, z)) { flush(); continue; } // HF08 + water
        run.push({ x, z, yaw, gy: groundY(x, z) });
      }
      flush();
    }
  }
  stats.poles = poles.length;
  stats.spans = spans.length;
  stats.xfmr = xfmrAt.length;
  stats.cab = cabAt.length;

  // ---- instanced meshes -----------------------------------------------------
  const nCab = Math.max(1, spans.length * STRANDS.length * SEGS);
  const poleIM = new THREE.InstancedMesh(poleGeo, poleMat, Math.max(1, poles.length));
  poleIM.name = 'pr11-poles'; poleIM.count = poles.length;
  const cableIM = new THREE.InstancedMesh(segGeo, cableMat, nCab);
  cableIM.name = 'pr11-cables'; cableIM.count = spans.length * STRANDS.length * SEGS;
  const xfmrIM = new THREE.InstancedMesh(xfmrGeo, xfmrMat, Math.max(1, xfmrAt.length));
  xfmrIM.name = 'pr11-xfmr'; xfmrIM.count = xfmrAt.length;
  const cabIM = new THREE.InstancedMesh(cabGeo, cabMat, Math.max(1, cabAt.length));
  cabIM.name = 'pr11-cabs'; cabIM.count = cabAt.length;
  group.add(poleIM, cableIM, xfmrIM, cabIM);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), Dv = new THREE.Vector3(), MID = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  poles.forEach((p, i) => {
    M.makeRotationY(p.yaw);
    M.setPosition(p.x, p.y, p.z);
    poleIM.setMatrixAt(i, M);
  });

  let ci = 0;
  for (const [ia, ib, sg] of spans) {
    const pa = poles[ia], pb = poles[ib];
    for (let k = 0; k < STRANDS.length; k++) {
      const st = STRANDS[k];
      const sag = st.sag * (0.85 + 0.30 * hash01(sg * 7.13 + k * 131.7));
      const ax = pa.x + pa.ax * st.off, ay = pa.y + ARM_Y, az = pa.z + pa.az * st.off;
      const bx = pb.x + pb.ax * st.off, by = pb.y + ARM_Y, bz = pb.z + pb.az * st.off;
      const fx = (t) => ax + (bx - ax) * t;
      const fy = (t) => ay + (by - ay) * t - 4 * sag * t * (1 - t);
      const fz = (t) => az + (bz - az) * t;
      for (let g = 1; g <= SEGS; g++) {
        const t0 = (g - 1) / SEGS, t1 = g / SEGS;
        A.set(fx(t0), fy(t0), fz(t0));
        B.set(fx(t1), fy(t1), fz(t1));
        Dv.subVectors(B, A);
        const len = Dv.length() || 0.001;
        Q.setFromUnitVectors(UP, Dv.multiplyScalar(1 / len));
        MID.addVectors(A, B).multiplyScalar(0.5);
        cableIM.setMatrixAt(ci++, M.compose(MID, Q, S.set(st.r, len, st.r)));
      }
    }
  }
  stats.inst = ci;

  xfmrAt.forEach((pi, i) => {
    const p = poles[pi];
    // can hugging the pole on the KERB side (+arm 0.24 -> centre w/2+0.59 from
    // the road centreline): airborne at 3.94..4.72 m, so nothing over the
    // carriageway and head height is never blocked.
    M.makeRotationY(p.yaw);
    M.setPosition(p.x + p.ax * 0.24, p.y + XFMR_Y, p.z + p.az * 0.24);
    xfmrIM.setMatrixAt(i, M);
  });

  cabAt.forEach((pi, i) => {
    const p = poles[pi];
    // ground MV cabinet BEHIND the pole (away from the road, +arm = kerb side
    // beyond the pole line) so the 1 m pavement rule keeps a walk-by lane.
    const x = p.x + p.ax * 0.55, z = p.z + p.az * 0.55;
    M.makeRotationY(p.yaw);
    M.setPosition(x, p.y, z);
    cabIM.setMatrixAt(i, M);
    if (colliders && colliders.add) {
      const c = Math.abs(Math.cos(p.yaw)), s = Math.abs(Math.sin(p.yaw));
      const ex = 0.25 * c + 0.20 * s, ez = 0.25 * s + 0.20 * c; // rotated AABB
      colliders.add([x - ex, p.y, z - ez], [x + ex, p.y + CAB_H, z + ez]);
      stats.cols++;
    }
  });

  poleIM.instanceMatrix.needsUpdate = true;
  cableIM.instanceMatrix.needsUpdate = true;
  xfmrIM.instanceMatrix.needsUpdate = true;
  cabIM.instanceMatrix.needsUpdate = true;

  group.userData.stats = stats;
  if (typeof window !== 'undefined') window.__pr11 = { state: 'built', counts: stats, group };
  return { group, stats };
}
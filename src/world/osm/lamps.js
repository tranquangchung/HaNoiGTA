// lamps.js — Old Quarter street lighting (MAP_QA top #1, core area only).
// Two InstancedMeshes for the whole map: dark post + arm, warm glass globe.
// Posts stand on the curb of every profiled OQ street (profiles.js
// districtLines), alternating sides every ~18 m, skipping the first/last few
// metres of a way so junctions stay clear. The globe material registers in
// night.js so osm update() lights it with the house windows (nightU.winNight
// is driven from dayT by gfx.js). Ground is flat (y = 0) across the OQ box,
// the same assumption houses.js and street.js make.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { districtLines, streetNames, streetLines, roadWidthAt } from './profiles.js';
import { nightGlobes } from './night.js';
import ROAD_WIDTH_GRID from './ring_widths.js';

const SPACING = 18; // m between lamps along a street
const EDGE = 5;     // skip the first/last metres of a way (junctions)
const H = 3.6;      // post height (m)
const ARM = 0.55;   // arm reach over the carriageway (m)
const MAX = 1800;   // instance cap (stride-sample if a district overflows);
                    // 1400 -> 1800 for GG03: the temple pass alone needs ~408
                    // spots (13 streets x both sides) and the earlier passes
                    // already fill 1346 — 1400 would starve it after ~54.
const R_WAY = 75;   // Q01: a named way joins the ring pass if it comes within this of the shore
const R_SPOT = 55;  // Q01: ring-pass spots farther than this from the ring are dropped
const PROM = 6.5;   // Q01: ...and so are spots hugging the shore closer than this

// point + unit direction at arc length d along a polyline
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

// baked nearest-drivable-road width grid around the lake (GENERATED DATA, see
// ring_widths.js); 0 = no drivable way within 15 m of the cell centre
function gridW(x, z) {
  const G = ROAD_WIDTH_GRID;
  const ii = Math.floor((x - G.x0) / G.cell), jj = Math.floor((z - G.z0) / G.cell);
  if (ii < 0 || jj < 0 || ii >= G.nx || jj >= G.nz) return 0;
  const v = G.w[jj * G.nx + ii];
  if (v) return v;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const i2 = ii + di, j2 = jj + dj;
    if (i2 < 0 || j2 < 0 || i2 >= G.nx || j2 >= G.nz) continue;
    const v2 = G.w[j2 * G.nx + i2];
    if (v2) return v2;
  }
  return 0;
}

// point-in-polygon + distance-to-polygon for the lake ring (Q01)
function inRing(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], zi = ring[i][1], xj = ring[j][0], zj = ring[j][1];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
  }
  return c;
}
function distRing(ring, x, z) {
  let b = 1e9;
  for (let i = 0; i < ring.length; i++) {
    const ax = ring[i][0], az = ring[i][1];
    const bx = ring[(i + 1) % ring.length][0], bz = ring[(i + 1) % ring.length][1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / L2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (ax + dx * t), z - (az + dz * t));
    if (d < b) b = d;
  }
  return b;
}

export function buildStreetLamps(THREE, ring) {
  const group = new THREE.Group();
  group.name = 'osm-oq-lamps';
  const lines = districtLines('oq');
  if (!lines.length) return { group, globeMat: null, count: 0 };

  // post + arm in one geometry; the arm runs along local +x so the instance
  // yaw aims it at the road (same convention as lakeside.js angX)
  const post = new THREE.CylinderGeometry(0.05, 0.085, H, 6);
  post.translate(0, H / 2, 0);
  const arm = new THREE.BoxGeometry(ARM, 0.05, 0.05);
  arm.translate(ARM / 2, H - 0.08, 0);
  const postGeo = mergeGeometries([post, arm], false);
  post.dispose(); arm.dispose();
  const globeGeo = new THREE.SphereGeometry(0.15, 8, 6);
  globeGeo.translate(ARM - 0.06, H - 0.24, 0);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x33383a, roughness: 0.5, metalness: 0.45 });
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xf3ead6, emissive: 0xffe2a0, emissiveIntensity: 0.04, roughness: 0.4, metalness: 0,
  });
  nightGlobes.push(globeMat);

  // ---- placements: walk each polyline, alternate sides, offset to the curb
  const spots = [];
  const oqPts = new Set(lines.map((l) => l.pts)); // identity set: ring pass skips OQ ways
  for (const { pts, width } of lines) {
    let total = 0;
    for (let i = 0; i + 1 < pts.length; i++)
      total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    const off = width / 2 + 0.45;
    let d = EDGE, side = 1;
    while (d <= total - EDGE && spots.length < MAX) {
      const p = atDist(pts, d);
      if (p) {
        const nx = -p[3] * side, nz = p[2] * side; // curb normal, away from centre
        // yaw so local +x (the arm) faces back over the carriageway:
        // rotation.y = a maps +x to (cos a, -sin a), target direction (-nx, -nz)
        const yaw = Math.atan2(nz, -nx);
        // Q01: p[1] is the anchor z (p[2] is the unit tangent x — the old code
        // used it as z, stranding every lamp in a band at z~0); skip lake spots
        const x = p[0] + nx * off, z = p[1] + nz * off;
        if (!ring || !(inRing(ring, x, z) || distRing(ring, x, z) < PROM))
          spots.push([x, z, yaw]);
      }
      d += SPACING;
      side = -side;
    }
  }

  // ---- Q01 ring pass: named ways around the lake get lamps on BOTH sides.
  // Width priority: profiled road width, else baked grid, else 7 m default.
  if (ring) {
    const names = streetNames();
    for (let ni = 0; ni < names.length && spots.length < MAX; ni++) {
      for (const pts of streetLines(ni)) {
        if (oqPts.has(pts) || spots.length >= MAX) continue;
        let total = 0;
        for (let i = 0; i + 1 < pts.length; i++)
          total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        let near = false; // qualify: some 15 m sample within R_WAY of the ring
        for (let i = 0; i + 1 < pts.length && !near; i++) {
          const a = pts[i], b = pts[i + 1];
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const k = Math.max(1, Math.ceil(L / 15));
          for (let s = 0; s <= k; s++)
            if (distRing(ring, a[0] + (b[0] - a[0]) * s / k, a[1] + (b[1] - a[1]) * s / k) <= R_WAY) { near = true; break; }
        }
        if (!near) continue;
        let d = EDGE;
        while (d <= total - EDGE && spots.length < MAX) {
          const p = atDist(pts, d);
          if (p) {
            const w = roadWidthAt(p[0], p[1]) || gridW(p[0], p[1]) || 7;
            const off = w / 2 + 0.45;
            for (const sd of [1, -1]) {
              const nx = -p[3] * sd, nz = p[2] * sd;
              const x = p[0] + nx * off, z = p[1] + nz * off;
              const dr = distRing(ring, x, z);
              if (inRing(ring, x, z) || dr < PROM || dr > R_SPOT) continue;
              spots.push([x, z, Math.atan2(nz, -nx)]);
            }
          }
          d += SPACING;
        }
      }
    }
  }

  // ---- RD08 (WAVE 51) Đống Đa / Ba Đình arterial pass: Phố Khâm Thiên +
  // Phố Giảng Võ. Names verified on OSM 2026-12-12 (maps.mail.ru census:
  // Khâm Thiên highway=secondary x42 ways, Giảng Võ primary/secondary x16);
  // both streets had ZERO lamps before (passes above cover districtLines('oq')
  // + the lake ring only). Both sides at every step like the ring pass: these
  // are 13-16 m carriageways. Spots join the same two instanced meshes
  // (+0 draw calls). The OSM tree census for both streets came back EMPTY
  // (0 natural=tree nodes within 50 m of the real geometry, 0 species tags),
  // so no street-tree change rides along here.
  {
    const rdNames = streetNames();
    for (const nm of ['Phố Khâm Thiên', 'Phố Giảng Võ']) {
      const ni = rdNames.indexOf(nm);
      if (ni < 0) continue; // street absent from data -> never invent
      for (const pts of streetLines(ni)) {
        if (spots.length >= MAX) continue;
        let total = 0;
        for (let i = 0; i + 1 < pts.length; i++)
          total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        let d = EDGE;
        while (d <= total - EDGE && spots.length < MAX) {
          const p = atDist(pts, d);
          if (p) {
            const w = roadWidthAt(p[0], p[1]) || gridW(p[0], p[1]) || 7;
            const off = w / 2 + 0.45;
            for (const sd of [1, -1]) {
              const nx = -p[3] * sd, nz = p[2] * sd;
              const x = p[0] + nx * off, z = p[1] + nz * off;
              if (ring && inRing(ring, x, z)) continue; // no lamps in water
              spots.push([x, z, Math.atan2(nz, -nx)]);
            }
          }
          d += SPACING;
        }
      }
    }
  }

  // ---- GG03 (WAVE 50) Văn Miếu – Quốc Tử Giám corner: the temple-district
  // streets had ZERO lamps (passes above = districtLines('oq') + lake ring +
  // RD08 only; the q20 profiles state no explicit `district`, so districtLines
  // misses them too). Names + geometry in-tree: street_profiles/
  // q20_kham_thien_van_mieu.js (13 temple streets) and streets.json (all 13
  // present, exact-name census 2026-12-12). Both sides at every step like the
  // ring pass; spots join the same two instanced meshes (+0 draw calls).
  {
    const ggNames = streetNames();
    for (const nm of ['Phố Quốc Tử Giám', 'Phố Văn Miếu', 'Phố Ngô Tất Tố', 'Phố Ngô Sỹ Liên',
      'Phố Cao Bá Quát', 'Phố Nguyễn Khuyến', 'Phố Trần Quý Cáp', 'Phố Yên Thế',
      'Phố Nguyễn Như Đổ', 'Phố Bích Câu', 'Phố Đặng Trần Côn', 'Phố Hồ Giám', 'Phố Phan Phu Tiên']) {
      const ni = ggNames.indexOf(nm);
      if (ni < 0) continue; // street absent from data -> never invent
      for (const pts of streetLines(ni)) {
        if (spots.length >= MAX) continue;
        let total = 0;
        for (let i = 0; i + 1 < pts.length; i++)
          total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
        let d = EDGE;
        while (d <= total - EDGE && spots.length < MAX) {
          const p = atDist(pts, d);
          if (p) {
            const w = roadWidthAt(p[0], p[1]) || gridW(p[0], p[1]) || 7;
            const off = w / 2 + 0.45;
            for (const sd of [1, -1]) {
              const nx = -p[3] * sd, nz = p[2] * sd;
              const x = p[0] + nx * off, z = p[1] + nz * off;
              if (ring && inRing(ring, x, z)) continue; // no lamps in water
              spots.push([x, z, Math.atan2(nz, -nx)]);
            }
          }
          d += SPACING;
        }
      }
    }
  }

  const n = spots.length;
  const postIM = new THREE.InstancedMesh(postGeo, postMat, n);
  const globeIM = new THREE.InstancedMesh(globeGeo, globeMat, n);
  postIM.name = 'osm-lamp-post'; globeIM.name = 'osm-lamp-globe';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) {
    e.set(0, spots[i][2], 0); q.setFromEuler(e);
    v.set(spots[i][0], 0, spots[i][1]);
    m4.compose(v, q, one);
    postIM.setMatrixAt(i, m4);
    globeIM.setMatrixAt(i, m4);
  }
  postIM.instanceMatrix.needsUpdate = true;
  globeIM.instanceMatrix.needsUpdate = true;
  group.add(postIM, globeIM);
  return { group, globeMat, count: n };
}
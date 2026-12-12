// lamps_main.js — S24: map-wide street lighting + electric poles with cables.
// lamps.js covers the Old Quarter core only (districtLines('oq')). This file
// adds, for the WHOLE map, from the same runtime street index (profiles.js):
//   1) main-street lamp rows: every named polyline whose rendered carriageway
//      width (roadWidthAt) is >= 8 m gets a lamp row, spacing 45 m, alternating
//      sides, post base at width/2 + 0.45 — fully outside the carriageway; the
//      arm reaches over the road at 4 m height (same convention as lamps.js).
//      OQ-district rows already built by lamps.js are skipped (pts reference set).
//   2) electric poles + cables on secondary profiled streets (0 < width < 8):
//      concrete pole every 30 m on the kerb (width/2 + 0.35, never in the road),
//      cables = ONE LineSegments mesh through consecutive pole tops with sag.
// Draw calls added: 4 (lamp post IM, lamp globe IM, pole IM, cable lines).
// Globe material registers in night.js nightGlobes so S24 lamps light at night.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { streetNames, streetLines, roadWidthAt, districtLines } from './profiles.js';
import { nightGlobes } from './night.js';
import { inStatePoly } from './statezone.js'; // HF08: state-zone mask

const LAMP_STEP = 45;   // m between main-street lamps (alternate sides)
const POLE_STEP = 30;   // m between electric poles on secondary streets
const EDGE = 6;         // skip first/last metres of a way (junctions)
const LH = 4.0;         // main lamp post height
const LARM = 0.6;       // main lamp arm reach
const PH = 6.5;         // pole height
const MAX_LAMPS = 4200; // stride-sample if the map overflows
const MAX_POLES = 2600; // whole-row stride-sample if the map overflows

// point + unit direction at arc length d along a polyline (same as lamps.js)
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

export function buildMainStreetLights(THREE) {
  const group = new THREE.Group();
  group.name = 'osm-main-lights';
  const names = streetNames();
  if (!names || !names.length) return { group, globeMat: null, count: 0 };

  // rows lamps.js already built (Old Quarter) — identical pts array references
  const oqPts = new Set();
  for (const l of districtLines('oq')) oqPts.add(l.pts);

  // ---- geometries -----------------------------------------------------------
  // main lamp: slim post + arm, merged; globe = low-poly icosahedron
  const post = new THREE.CylinderGeometry(0.055, 0.09, LH, 5);
  post.translate(0, LH / 2, 0);
  const arm = new THREE.BoxGeometry(LARM, 0.05, 0.05);
  arm.translate(LARM / 2, LH - 0.08, 0);
  const lampGeo = mergeGeometries([post, arm], false);
  post.dispose(); arm.dispose();
  const globeGeo = new THREE.IcosahedronGeometry(0.17, 0);
  globeGeo.translate(LARM - 0.07, LH - 0.26, 0);
  // pole: tapered concrete column + cross-arm, merged
  const col = new THREE.CylinderGeometry(0.09, 0.13, PH, 5);
  col.translate(0, PH / 2, 0);
  const bar = new THREE.BoxGeometry(0.9, 0.07, 0.07);
  bar.translate(0, PH - 0.4, 0);
  const poleGeo = mergeGeometries([col, bar], false);
  col.dispose(); bar.dispose();

  const lampMat = new THREE.MeshStandardMaterial({ color: 0x3a4045, roughness: 0.5, metalness: 0.45 });
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xf3ead6, emissive: 0xffe2a0, emissiveIntensity: 0.04, roughness: 0.4, metalness: 0,
  });
  nightGlobes.push(globeMat);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x9a968c, roughness: 0.9, metalness: 0 });
  const cableMat = new THREE.LineBasicMaterial({ color: 0x1c1c1c });

  // ---- placement pass -------------------------------------------------------
  const lampSpots = [];   // [x, z, yaw]
  const poleRows = [];    // { spots: [x,z,yaw][], chain: [x,y,z][] } per polyline
  let poleTotal = 0;
  for (let ni = 0; ni < names.length; ni++) {
    for (const pts of streetLines(ni)) {
      if (!pts || pts.length < 2) continue;
      const mid = pts[pts.length >> 1];
      const w = roadWidthAt(mid[0], mid[1]);
      if (!w) continue; // unprofiled way: no carriageway width, leave alone
      const total = polyLen(pts);
      if (total < 2 * EDGE + 20) continue;
      if (w >= 8) {
        if (oqPts.has(pts)) continue; // lamps.js row already here
        const off = w / 2 + 0.45;
        let d = EDGE, side = 1;
        while (d <= total - EDGE) {
          const p = atDist(pts, d);
          if (p) {
            const nx = -p[3] * side, nz = p[2] * side;
            const yaw = Math.atan2(nz, -nx); // local +x (arm) faces the road
            lampSpots.push([p[0] + nx * off, p[1] + nz * off, yaw]);
          }
          d += LAMP_STEP;
          side = -side;
        }
      } else {
        // secondary street: pole row on one kerb + cable chain. Rows are kept
        // WHOLE — the cap below skips entire rows so cables never dangle.
        const off = w / 2 + 0.35;
        const side = 1;
        // HF08: spots inside the state zone are dropped; a row splits into
        // contiguous kept runs so cables never dangle across a gap.
        const runs = [];
        let run = null;
        let d = EDGE;
        while (d <= total - EDGE) {
          const p = atDist(pts, d);
          if (p) {
            const nx = -p[3] * side, nz = p[2] * side;
            const x = p[0] + nx * off, z = p[1] + nz * off;
            if (!inStatePoly(x, z)) { // HF08: none in the state zone
              // rotation.y = a maps local +x to (cos a, -sin a); want +x across
              // the road: (−dz, dx) -> a = atan2(−dx, −dz)
              const yaw = Math.atan2(-p[2], -p[3]);
              if (!run) { run = { spots: [], chain: [] }; runs.push(run); }
              run.spots.push([x, z, yaw]);
              run.chain.push([x, PH - 0.4, z]);
            } else run = null;
          }
          d += POLE_STEP;
        }
        for (const r of runs) { poleRows.push(r); poleTotal += r.spots.length; }
      }
    }
  }

  // stride-sample the lamp rows if the map overflowed the cap
  let lamps = lampSpots;
  if (lamps.length > MAX_LAMPS) {
    const k = lamps.length / MAX_LAMPS;
    const thinned = [];
    for (let i = 0; i < lamps.length; i += Math.ceil(k)) thinned.push(lamps[i]);
    lamps = thinned;
  }

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const fill = (im, spots) => {
    for (let i = 0; i < spots.length; i++) {
      e.set(0, spots[i][2], 0); q.setFromEuler(e);
      v.set(spots[i][0], 0, spots[i][1]);
      m4.compose(v, q, one);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  if (lamps.length) {
    const lampIM = new THREE.InstancedMesh(lampGeo, lampMat, lamps.length);
    const globeIM = new THREE.InstancedMesh(globeGeo, globeMat, lamps.length);
    lampIM.name = 'osm-main-lamp-post'; globeIM.name = 'osm-main-lamp-globe';
    fill(lampIM, lamps); fill(globeIM, lamps);
    group.add(lampIM, globeIM);
  }
  // stride-sample whole rows if the map overflowed the cap (cables stay intact)
  let rows = poleRows;
  if (poleTotal > MAX_POLES) {
    const k = Math.ceil(poleTotal / MAX_POLES);
    rows = poleRows.filter((_, i) => i % k === 0);
  }
  const poles = [], cablePts = []; // cablePts: flat x,y,z vertex pairs
  for (const r of rows) {
    for (const s of r.spots) poles.push(s);
    // cables: consecutive pole tops with a 0.5 m sag midpoint
    for (let i = 0; i + 1 < r.chain.length; i++) {
      const a = r.chain[i], b = r.chain[i + 1];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - 0.5, mz = (a[2] + b[2]) / 2;
      cablePts.push(a[0], a[1], a[2], mx, my, mz, mx, my, mz, b[0], b[1], b[2]);
    }
  }
  if (poles.length) {
    const poleIM = new THREE.InstancedMesh(poleGeo, poleMat, poles.length);
    poleIM.name = 'osm-elec-pole';
    fill(poleIM, poles);
    group.add(poleIM);
  }
  if (cablePts.length) {
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(cablePts, 3));
    const cables = new THREE.LineSegments(cg, cableMat);
    cables.name = 'osm-elec-cables';
    group.add(cables);
  }
  return { group, globeMat, count: lamps.length + poles.length };
}
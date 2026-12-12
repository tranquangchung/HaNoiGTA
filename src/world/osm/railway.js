// railway.js — Z23: real rail look for OSM tiles (replaces the flat 4.5 m ribbon).
// data.rail entries are short 2-8 pt pieces; chained head-to-tail (0.1 m) into
// polylines so junction gaps disappear. Parallel double track (t_-3_1, entries
// ~3.5 m apart) is never merged — chaining only joins near-coincident endpoints.
// Renders: ballast bed ribbon (w 5.6), twin running rails offset +-0.72 m (gauge
// 1435 mm, merged into ONE geometry), sleepers as one InstancedMesh (~1.4 m
// spacing), level-crossing props (post + board + 2 booms) as InstancedMeshes.
// Water points/midpoints flush runs (same policy as the old ribbon; Long Bien
// deck stays landmarks.js). No colliders — gameplay unchanged. ~4-5 draw calls
// per rail tile; only tiles with data.rail pay.
const GAUGE_OFF = 0.72, RAIL_W = 0.16, BALLAST_W = 5.6, SLEEP_EVERY = 1.4;
let MATS = null;
function mats(THREE) {
  if (MATS) return MATS;
  MATS = {
    ballast: new THREE.MeshStandardMaterial({ color: 0x4a453d, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.38, metalness: 0.62, side: THREE.DoubleSide }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.92, metalness: 0 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc23b2e, roughness: 0.6, metalness: 0.1 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.7, metalness: 0.05 }),
  };
  return MATS;
}
const near = (a, b) => Math.abs(a[0] - b[0]) < 0.1 && Math.abs(a[1] - b[1]) < 0.1;

// chain segments head-to-tail into polylines
function chain(segs) {
  const used = segs.map(() => false), lines = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    let line = segs[i], grew = true;
    while (grew) {
      grew = false;
      for (let j = 0; j < segs.length; j++) {
        if (used[j]) continue;
        const s = segs[j], a = line[0], b = line[line.length - 1];
        let add = null;
        if (near(a, s[0])) add = s.slice().reverse().concat(line);
        else if (near(a, s[s.length - 1])) add = s.slice().concat(line);
        else if (near(b, s[0])) add = line.concat(s.slice());
        else if (near(b, s[s.length - 1])) add = line.concat(s.slice().reverse());
        if (!add) continue;
        line = add; used[j] = true; grew = true; break;
      }
    }
    lines.push(line);
  }
  return lines;
}

// flat ribbon arrays (same winding/normal convention as index.js pushRibbon)
function rib(A, pts, off, width, y) {
  const n = pts.length;
  if (n < 2) return;
  const hw = width / 2, base = A.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const q = pts[i > 0 ? i - 1 : 0], r = pts[i < n - 1 ? i + 1 : n - 1];
    let dx = r[0] - q[0], dz = r[1] - q[1];
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    // centre offset by `off` along the normal, half-width hw either side
    const cx = p[0] + (-dz) * off, cz = p[1] + dx * off;
    const ax = -dz * hw, az = dx * hw;
    A.pos.push(cx + ax, y, cz + az, cx - ax, y, cz - az);
    A.nrm.push(0, 1, 0, 0, 1, 0);
  }
  for (let i = 0; i < n - 1; i++) {
    const a = base + i * 2;
    A.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
}
function mesh(THREE, A, mat) {
  if (!A.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.setIndex(A.idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.userData.noCast = true;
  return m;
}
const arr = () => ({ pos: [], nrm: [], idx: [] });

// rail x road segment intersections (dedup within 2.5 m)
function crossings(runs, roads) {
  const pts = [];
  const seg = (p, q, r, s) => {
    const d1x = q[0] - p[0], d1z = q[1] - p[1], d2x = s[0] - r[0], d2z = s[1] - r[1];
    const den = d1x * d2z - d1z * d2x;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((r[0] - p[0]) * d2z - (r[1] - p[1]) * d2x) / den;
    const u = ((r[0] - p[0]) * d1z - (r[1] - p[1]) * d1x) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return [p[0] + d1x * t, p[1] + d1z * t];
  };
  for (const run of runs) for (let i = 0; i + 1 < run.length; i++)
    for (const rd of roads) {
      const rp = rd.pts || [];
      for (let j = 0; j + 1 < rp.length; j++) {
        const hit = seg(run[i], run[i + 1], rp[j], rp[j + 1]);
        if (!hit) continue;
        if (!pts.some((p) => Math.hypot(p[0] - hit[0], p[1] - hit[1]) < 2.5)) pts.push(hit);
      }
    }
  return pts;
}

export function buildRailway(THREE, data, ctx) {
  const out = [];
  const M = mats(THREE);
  const segs = (data.rail || []).map((e) => (e.pts || []).slice()).filter((p) => p.length > 1);
  if (!segs.length) return out;
  const isW = (p) => !!(ctx && ctx.isWater && ctx.isWater(p[0], p[1]));
  // water-avoid: split chained lines into land runs (old ribbon semantics)
  const runs = [];
  for (const line of chain(segs)) {
    let run = [];
    const flush = () => { if (run.length > 1) runs.push(run); run = []; };
    for (let i = 0; i < line.length; i++) {
      const p = line[i], q = run.length ? run[run.length - 1] : null;
      if (isW(p) || (q && isW([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]))) {
        flush();
        if (!isW(p)) run.push(p);
        continue;
      }
      run.push(p);
    }
    flush();
  }
  if (!runs.length) return out;
  // ballast + twin rails merged per material -> 2 meshes
  const B = arr(), S = arr();
  for (const run of runs) { rib(B, run, 0, BALLAST_W, 0.03); rib(S, run, -GAUGE_OFF, RAIL_W, 0.13); rib(S, run, GAUGE_OFF, RAIL_W, 0.13); }
  for (const m of [mesh(THREE, B, M.ballast), mesh(THREE, S, M.steel)]) if (m) out.push(m);
  // sleepers: one InstancedMesh along all runs
  const mats4 = [];
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  for (const run of runs) {
    let acc = SLEEP_EVERY * 0.5;
    for (let i = 0; i + 1 < run.length; i++) {
      const a = run[i], b = run[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-6) continue;
      const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); // box long axis = x; yaw about y
      let d = acc;
      while (d <= L) {
        const t = d / L;
        pos.set(a[0] + (b[0] - a[0]) * t, 0.07, a[1] + (b[1] - a[1]) * t);
        q.setFromAxisAngle(up, yaw);
        mats4.push(mtx.compose(pos, q, scl).clone());
        d += SLEEP_EVERY;
      }
      acc = d - L;
    }
  }
  if (mats4.length) {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.1, 0.26), M.wood, mats4.length);
    mats4.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.userData.noCast = true;
    out.push(im);
  }
  // level crossings: post + board + 2 booms, instanced
  const cross = crossings(runs, data.roads || []);
  if (cross.length) {
    const posts = [], boards = [], booms = [];
    for (const [x, z] of cross) {
      // perpendicular = rail direction at the hit; find owning run segment
      let rx = 1, rz = 0;
      for (const run of runs) for (let i = 0; i + 1 < run.length; i++) {
        const a = run[i], b = run[i + 1];
        if (Math.min(Math.hypot(a[0] - x, a[1] - z), Math.hypot(b[0] - x, b[1] - z)) < 3) {
          const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          rx = (b[0] - a[0]) / L; rz = (b[1] - a[1]) / L; break;
        }
      }
      const px = -rz, pz = rx; // perpendicular (along the road)
      const yaw = Math.atan2(rx, rz);
      posts.push([x + px * 3.2, z + pz * 3.2, yaw]);
      boards.push([x + px * 3.2, z + pz * 3.2, yaw]);
      for (const s of [-1, 1]) booms.push([x + px * s * 4.6, z + pz * s * 4.6, yaw + Math.PI / 2]);
    }
    const inst = (geo, mat, list, dy) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => {
        pos.set(p[0], dy, p[1]); q.setFromAxisAngle(up, p[2]);
        im.setMatrixAt(i, mtx.compose(pos, q, scl));
      });
      im.instanceMatrix.needsUpdate = true;
      im.userData.noCast = true;
      out.push(im);
    };
    inst(new THREE.CylinderGeometry(0.06, 0.07, 2.4, 6), M.white, posts, 1.2);
    inst(new THREE.BoxGeometry(0.06, 0.34, 1.15), M.red, boards, 2.25);
    inst(new THREE.BoxGeometry(0.09, 0.09, 4.2), M.white, booms, 0.95);
  }
  return out;
}
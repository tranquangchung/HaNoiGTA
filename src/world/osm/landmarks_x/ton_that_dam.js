// ton_that_dam.js — BACKLOG WAVE 7 K17: "1 Ton That Dam", hand-built for
// ?map=osm. ANCHORS: the task line gives the ADDRESS only; the position comes
// from local OSM data. streets.json 'Phố Tôn Thất Đàm' (names idx 86, road
// rec id 5) is ONE 161.3 m segment (-1497.0,-798.5)->(-1503.5,-765.5)->
// (-1509.5,-757.0)->(-1612.0,-700.0); tile t_-4_-2 roads carry it as service
// w4..w6.6. House number "1" has no direct data (0 address points in nav.json;
// landmarks.json 'Đản'/'Tôn' hits are false positives 'Đảng uỷ'/'Tôn giáo';
// landmarks_x has no ton/tong module) — placement follows the road-start
// convention: walking from the way's start end, the FIRST blk with street
// frontage (any ring vertex <=20 m of the polyline) is the t_-4_-2 building
// #48, bbox x[-1520.5,-1490.8] z[-751.9,-725.1] (~410 m2, h9.6, levels 3,
// kind blk): nearest vertex 62.1 m along, front edge 24.9 m at 9.7 m from the
// centreline near the seg2/seg3 corner. The only other frontage building along
// the whole street is #53 (h12.8, lv4) at 73.6 m. Quiet residential street:
// 0 POIs on it (one artwork plaque near the E end) — the ground-floor
// shopfront is kept as the Hanoi tube-house norm (K04/K05/K09 pattern). The
// landmark is extruded on the REAL OSM ring (local coords in RING below), so
// it fits the parcel exactly and does not fight the tile stand-in (K03/K08
// stylization precedent).
// SUPERSEDES v1 (2026-12-11, same id/patch slot): v1 was anchored to
// 'Phố Tông Đản' — the diacritic filter ('ản') cannot match 'Đạm'/'Đàm'; the
// BATCH-43 second pass (fold + raw census, plan.txt) found the real street.
// CAVEAT: the house-number identity rests on the road-start convention +
// this frontage; if a different building is meant, only META x/z/ry + RING
// change.
// Local space: origin = META centre = ring BBOX centre (world -1505.54,
// -738.45), so the buildAllLandmarkX AABB collider (META width/depth x ry)
// matches the footprint (bbox-centre rule); ground y=0, FRONT = +Z (world
// (-0.495,-0.869), toward the roadway), Y up, metres.
// ry = -2.6239 (outward normal of front edge). One vertex-coloured
// BufferGeometry, never throws. Structure: 3-storey ochre tube house —
// shopfront ground floor with awning, door and No.1 plate, 2 window floors,
// two French balconies on the front, cornice band, flat roof on the real ring.
export const META = {
  id: 'ton_that_dam',
  name: '1 Tôn Thất Đàm (nhà ống 3 tầng)',
  x: -1505.54, z: -738.45, ry: -2.6239,
  width: 24.87, depth: 16.81, height: 9.6,
};

// ---------------- palette + geometry writer (K08 house_kit conventions) ----
const C = {
  wall: [0.70, 0.61, 0.42], plinth: [0.44, 0.41, 0.37], slab: [0.60, 0.57, 0.51],
  glass: [0.15, 0.23, 0.27], frame: [0.15, 0.12, 0.09], wood: [0.31, 0.19, 0.11],
  metal: [0.21, 0.21, 0.23], awn: [0.40, 0.15, 0.12], cornice: [0.78, 0.74, 0.64],
  roof: [0.30, 0.30, 0.31], white: [0.85, 0.84, 0.79], ink: [0.10, 0.10, 0.10],
};
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}
function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.u, 2));
  g.computeBoundingSphere();
  return g;
}

// real OSM ring (tile t_-4_-2 building #48), local metres [x_l, z_l]; edge 0 = FRONT (world SSW, toward the road)
const RING = [[12.434, 8.403], [-12.422, 8.403], [-12.434, -7.945], [12.223, -8.403]];
const H = 9.6, FLOOR = 3.2;              // 3 storeys @ 3.2 m; ring h9.6 matches tile
const WROWS = [[4.0, 5.6], [7.2, 8.8]];  // window y bands (F2..F3)

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.Group || !THREE.BufferGeometry) return null;
    const A = acc();
    // per-edge frames: unit dir + outward normal (away from local origin)
    const N = RING.length, E = [];
    for (let i = 0; i < N; i++) {
      const a = RING[i], b = RING[(i + 1) % N];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
      if (len < 1e-6) { E.push(null); continue; }
      let nx = dz / len, nz = -dx / len;
      const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
      if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
      E.push({ a, dx: dx / len, dz: dz / len, nx, nz, len });
    }
    const P = (e, t, off, y) => [e.a[0] + e.dx * t + e.nx * off, y, e.a[1] + e.dz * t + e.nz * off];
    // vertical quad spanning t0..t1 at outward offset off, y0..y1
    function spanQ(e, t0, t1, y0, y1, off, c) {
      q(A, P(e, t0, off, y0), P(e, t1, off, y0), P(e, t1, off, y1), P(e, t0, off, y1), e.nx, 0, e.nz, c);
    }
    // wall shell: full-height band + plinth + cornice on every edge
    for (const e of E) {
      if (!e) continue;
      spanQ(e, 0, e.len, 0, H, 0, C.wall);
      spanQ(e, 0, e.len, 0, 0.45, 0.02, C.plinth);
      spanQ(e, 0, e.len, H - 0.45, H, 0.14, C.cornice);
    }
    // window rows on every edge (convex ring, no notch)
    for (let i = 0; i < RING.length; i += 1) {
      const e = E[i];
      if (!e || e.len < 2.6) continue;
      const cnt = Math.max(1, Math.floor((e.len - 2.2) / 2.7));
      for (let k = 0; k < cnt; k++) {
        const t = 1.1 + (k + 0.5) * (e.len - 2.2) / cnt;
        for (const [y0, y1] of WROWS) {
          spanQ(e, t - 0.55, t + 0.55, y0, y1, 0.03, C.frame);
          spanQ(e, t - 0.42, t + 0.42, y0 + 0.12, y1 - 0.12, 0.055, C.glass);
        }
      }
    }
    // ---- FRONT edge (E[0], world (-0.49,-0.87), toward Tôn Thất Đàm): shopfront ----
    const f = E[0];
    if (f) {
      spanQ(f, 0.6, f.len - 0.6, 0.25, 2.65, 0.05, C.glass); // shopfront glazing
      for (const u of [0.2, 0.4, 0.6, 0.8]) { const t = u * f.len; spanQ(f, t - 0.05, t + 0.05, 0.25, 2.65, 0.075, C.frame); }
      // entrance door (wood) + frame, near the south end of the frontage
      spanQ(f, 0.9, 2.3, 0, 2.45, 0.04, C.frame);
      spanQ(f, 1.02, 2.18, 0.06, 2.3, 0.065, C.wood);
      // No.1 plate beside the door: white ground, dark strokes
      spanQ(f, 2.62, 3.06, 1.42, 2.02, 0.05, C.white);
      spanQ(f, 2.80, 2.88, 1.52, 1.92, 0.075, C.ink); // "1" stem
      spanQ(f, 2.70, 2.86, 1.84, 1.92, 0.075, C.ink); // "1" flag
      spanQ(f, 2.72, 2.96, 1.52, 1.58, 0.075, C.ink); // "1" foot
      // awning over the shopfront: tilted quad, dark red
      {
        const t0 = 0.5, t1 = f.len - 0.5;
        q(A, P(f, t0, 0.06, 2.95), P(f, t1, 0.06, 2.95), P(f, t1, 0.85, 2.62), P(f, t0, 0.85, 2.62), f.nx, 0.42, f.nz, C.awn);
      }
      // two French balconies (F2, F3) across the front
      for (const yb of [FLOOR, FLOOR * 2]) {
        const t0 = 1.2, t1 = f.len - 1.2;
        q(A, P(f, t0, 0.02, yb), P(f, t1, 0.02, yb), P(f, t1, 0.65, yb), P(f, t0, 0.65, yb), 0, 1, 0, C.slab);
        spanQ(f, t0, t1, yb - 0.16, yb, 0.65, C.slab); // fascia
        for (const [tt, sgn] of [[t0, -1], [t1, 1]]) { // end caps
          const c0 = P(f, tt, 0.02, yb), c1 = P(f, tt, 0.65, yb);
          q(A, c0, c1, [c1[0], yb + 1.02, c1[2]], [c0[0], yb + 1.02, c0[2]], f.dx * sgn, 0, f.dz * sgn, C.metal);
        }
        spanQ(f, t0, t1, yb + 0.02, yb + 0.14, 0.62, C.metal); // kick
        spanQ(f, t0, t1, yb + 0.92, yb + 1.02, 0.62, C.metal); // top rail
        const nb = 7;
        for (let k = 0; k < nb; k++) {
          const t = t0 + 0.5 + k * (t1 - t0 - 1.0) / (nb - 1);
          spanQ(f, t - 0.03, t + 0.03, yb + 0.14, yb + 0.92, 0.62, C.metal);
        }
      }
    }
    // ---- flat roof on the real (concave) ring; optional, never throws ----
    let roofMesh = null, roofTris = 0;
    try {
      if (THREE.ShapeUtils && THREE.Shape && THREE.Vector2) {
        const vs = RING.map((p) => new THREE.Vector2(p[0], p[1]));
        const faces = THREE.ShapeUtils.triangulateShape(vs, []);
        const rp = [];
        for (const p of RING) rp.push(p[0], H - 0.18, p[1]);
        let flip = false;
        if (faces.length) { // orient the first face up, flip all if needed
          const i0 = faces[0][0], i1 = faces[0][1], i2 = faces[0][2];
          const ax = vs[i1].x - vs[i0].x, az = vs[i1].y - vs[i0].y;
          const bx = vs[i2].x - vs[i0].x, bz = vs[i2].y - vs[i0].y;
          flip = (az * bx - ax * bz) < 0; // (a x b).y in XZ
        }
        const ri = [];
        for (const fc of faces) { if (flip) ri.push(fc[0], fc[2], fc[1]); else ri.push(fc[0], fc[1], fc[2]); }
        if (ri.length >= 3) {
          const rg = new THREE.BufferGeometry();
          rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
          rg.setIndex(ri);
          rg.computeVertexNormals();
          rg.computeBoundingSphere();
          roofTris = ri.length / 3;
          if (THREE.Mesh) roofMesh = new THREE.Mesh(rg, roofMat(THREE));
        }
      }
    } catch (e) { roofMesh = null; roofTris = 0; }
    // ---- assemble (K08 pattern) ----
    const geo = finish(THREE, A);
    let tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = META.id;
      group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
      if (roofMesh) { tris += roofTris; group.add(roofMesh); }
    }
    return { group, tris };
  } catch (e) { return null; }
}

let _rm = null;
function roofMat(THREE) {
  if (!_rm) _rm = new THREE.MeshStandardMaterial({ color: 0x4e4e51, roughness: 0.95, metalness: 0.02, side: THREE.DoubleSide });
  return _rm;
}
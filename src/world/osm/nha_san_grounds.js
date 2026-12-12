// nha_san_grounds.js — PW03 (WAVE 26, tho33): the missing grounds of the
// Nhà sàn Bác Hồ (President Ho's stilt house), per stock/THAM_VAN.md
// section 'Nhà sàn Bác Hồ' — SỬA lines 1-2 (the house body itself, SỬA 3-4,
// is repaired in landmarks.js nhaSan(): brighter timber/roof + footprint
// already equals the real OSM ring 11.45 x 5.37 m, verified offline).
// Real photo stock/thamkhao/nha-san-bac-ho/1.jpg shows: a large calm lake
// with a STONE REVETMENT (kè đá) directly in front of the facade, the house
// on a raised grass terrace above the water, and rows of VERY tall feathery
// palms (areca/coconut type, ~2x the roof ridge) around the plot.
// This module adds exactly that, in the house local frame (+Z = facade front,
// origin = house centre, metres, Y up):
//   S1 lake: organic 16-pt water fan (y=0.12, above engine water 0.085 so no
//      z-fight; overlaps the existing streets.json water ring in front of the
//      house so the two read as one lake) + stone kè rim (outer wall + cap).
//   S2 terrace: raised grass podium under the house (photo: house stands on a
//      bank above the water edge).
//   S3 palms: 21 tall palms in 4 rows (west/east flanks, behind, far shore),
//      trunks 13-19 m with a slight lean, 8-frond crowns.
// Draws: structures (kè+terrace+palms, vertexColors) + water fan = +2 vs base
// (budget +6). No collider (grounds are walkable scenery; recorded in
// done.txt). Never throws; offline-safe (no document/ShapeUtils use).
// Sources: S1 photo 1.jpg (lake + kè + terrace + palm rows + proportions);
// S2 assets/osm/streets.json water ring bbox (-2042,-1050)-(-1939,-974)
// decoded offline (/tmp/pw03/probe_hood.py) -> lake overlaps engine water;
// S3 assets/osm/landmarks.json nhaSan ring 11.45 x 5.37 m, front (0.447,0.894)
// (/tmp/pw03/probe_rect.py) -> local frame and lake placement.
export function buildNhaSanGrounds(THREE) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = { p: [], n: [], c: [] };
    const q = (p0, p1, p2, p3, nx, ny, nz, c) => {
      { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
        const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
        if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
      const t = [p0, p1, p2, p0, p2, p3];
      for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
    };
    const C = {
      stone: [0.72, 0.70, 0.66], stoneCap: [0.80, 0.78, 0.74],
      soil: [0.42, 0.33, 0.22], grass: [0.30, 0.44, 0.20],
      trunk: [0.56, 0.45, 0.33], frondA: [0.27, 0.45, 0.19], frondB: [0.36, 0.53, 0.23],
    };
    // ---- S1 lake ring (local, +Z front) + S2 terrace ----------------------
    const R = [[-38, 14], [-30, 8], [-16, 6], [0, 7], [14, 6], [26, 9], [32, 17], [30, 28],
      [34, 40], [26, 51], [10, 55], [-6, 53], [-20, 55], [-32, 45], [-38, 32], [-40, 22]];
    const cx = -4, cz = 30; // fan centre
    for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length];
      // kè: outer vertical wall + cap course inward (water fan = separate mesh)
      const ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez) || 1;
      const ox = ez / L, oz = -ex / L; // outward normal (ring is CCW-ish in x,z)
      const sgn = (ox * (a[0] - cx) + oz * (a[1] - cz)) >= 0 ? 1 : -1;
      const nx = ox * sgn, nz = oz * sgn;
      q([a[0], -0.4, a[1]], [b[0], -0.4, b[1]], [b[0], 0.55, b[1]], [a[0], 0.55, a[1]], nx, 0, nz, C.stone);
      q([a[0], 0.55, a[1]], [b[0], 0.55, b[1]],
        [b[0] - nx * 0.9, 0.55, b[1] - nz * 0.9], [a[0] - nx * 0.9, 0.55, a[1] - nz * 0.9], 0, 1, 0, C.stoneCap);
    }
    // terrace podium under the house (grass top, soil sides)
    const tx0 = -10, tx1 = 10, tz0 = -8, tz1 = 6, ty = 0.55;
    q([tx0, ty, tz0], [tx1, ty, tz0], [tx1, ty, tz1], [tx0, ty, tz1], 0, 1, 0, C.grass);
    q([tx0, 0, tz1], [tx1, 0, tz1], [tx1, ty, tz1], [tx0, ty, tz1], 0, 0, 1, C.soil);
    q([tx1, 0, tz0], [tx0, 0, tz0], [tx0, ty, tz0], [tx1, ty, tz0], 0, 0, -1, C.soil);
    q([tx1, 0, tz1], [tx1, 0, tz0], [tx0, ty, tz0], [tx1, ty, tz1], 1, 0, 0, C.soil);
    q([tx0, 0, tz0], [tx0, 0, tz1], [tx0, ty, tz1], [tx0, ty, tz0], -1, 0, 0, C.soil);
    // ---- S3 palm rows ------------------------------------------------------
    const palm = (px, pz, h, lean, i) => {
      const lx = lean * 0.6, lz = lean * 0.4;
      const bx = 0.14, tp = 0.09;
      const c0 = [[px - bx, 0, pz - bx], [px + bx, 0, pz - bx], [px + bx, 0, pz + bx], [px - bx, 0, pz + bx]];
      const c1 = [[px + lx - tp, h, pz + lz - tp], [px + lx + tp, h, pz + lz - tp],
        [px + lx + tp, h, pz + lz + tp], [px + lx - tp, h, pz + lz + tp]];
      for (let k = 0; k < 4; k++) {
        const m = (k + 1) % 4;
        q(c0[k], c0[m], c1[m], c1[k], (c0[k][0] + c0[m][0]) / 2 - px, 0, (c0[k][2] + c0[m][2]) / 2 - pz, C.trunk);
      }
      const fr = i % 2 ? C.frondA : C.frondB;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + i * 0.7;
        const dx = Math.cos(a), dz = Math.sin(a);
        const L = 2.6 + ((i * 3 + k) % 3) * 0.4, drop = 1.3 + ((i + k) % 2) * 0.5;
        const ox = px + lx, oz = pz + lz, oy = h;
        const wx = -dz * 0.28, wz = dx * 0.28;
        q([ox - wx * 0.4, oy, oz - wz * 0.4], [ox + wx * 0.4, oy, oz + wz * 0.4],
          [ox + dx * L + wx, oy - drop, oz + dz * L + wz], [ox + dx * L - wx, oy - drop, oz + dz * L - wz],
          -dz, 0.35, dx, fr);
      }
    };
    let i = 0;
    for (const z of [6, 0, -6, -12, -18]) { palm(-15, z, 13 + (i * 7) % 6, 0.5, i++); palm(15, z, 14 + (i * 5) % 6, 0.4, i++); }
    for (const x of [-12, -6, 0, 6, 12]) palm(x, -24, 15 + (i * 7) % 5, 0.6, i++);
    for (const x of [-24, -16, -8, 0, 8, 16]) palm(x, 60, 14 + (i * 3) % 6, 0.5, i++);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
    geo.computeBoundingSphere();
    const tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = 'nha_san_grounds';
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
      group.add(new THREE.Mesh(geo, mat));
      // water fan as its own mesh: shinier still-water look (photo: mirror calm)
      const W = { p: [], n: [], c: [] };
      const wq = (p0, p1, p2) => {
        W.p.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
        W.n.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
        for (let k = 0; k < 3; k++) W.c.push(0.16, 0.40, 0.38);
      };
      for (let k = 0; k < R.length; k++) {
        const a = R[k], b = R[(k + 1) % R.length];
        wq([cx, 0.12, cz], [b[0], 0.12, b[1]], [a[0], 0.12, a[1]]);
      }
      const wg = new THREE.BufferGeometry();
      wg.setAttribute('position', new THREE.Float32BufferAttribute(W.p, 3));
      wg.setAttribute('normal', new THREE.Float32BufferAttribute(W.n, 3));
      wg.computeBoundingSphere();
      const wmat = new THREE.MeshStandardMaterial({ color: 0x2a6660, roughness: 0.14, metalness: 0.05, side: THREE.DoubleSide });
      group.add(new THREE.Mesh(wg, wmat));
    }
    return { group, tris };
  } catch (e) { return null; }
}
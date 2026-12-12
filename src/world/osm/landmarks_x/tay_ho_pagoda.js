// tay_ho_pagoda.js — PU09 (WAVE 23) rebuild of Chùa Trấn Quốc from the Hanoi
// consultation (score 2/10). Reference photos: stock/thamkhao/chua-tran-quoc/
// 1-3.jpg (night shot: 7-tier lit tower, ochre gate hall, palms, lake mirror;
// day shot: terracotta-red tier bodies, dark swept eaves, white balustrades per
// tier, spire, big-canopy shade trees, palm row, lotus bay in front) + the real
// site: 1 đê Thanh Niên, peninsula off the EAST shore of Hồ Tây (PS10 done.txt
// FACTS). The old build was a 5-storey cream box + a full-footprint grey slab
// that buried the front bay (the lake never showed) — hence 2/10.
// PU09 fixes, item by item:
//  1 "đầy đủ các tầng, tỉ lệ và mái ngói"  -> 7-tier tower, terracotta bodies,
//     flared dark-tile eave skirt + white balustrade per tier, corner horns on
//     the lower tiers, tapered spire with gold finial (top ~24 m).
//  2 "hồ nước phía trước + sen"            -> grey slab CUT BACK to the land
//     part (local z <= +22) so the base lake/jadeOverlay bay shows in front;
//     lotus pads+blossoms are PS10's delivered content (bay zone x -1645..-1555)
//     -> NOT duplicated here (WAVE 23 header: check against PS10 to avoid overlap).
//  3 "cổng tam quan, tường bao, điện tự nâu/đỏ" -> 3-bay tam quan (red columns,
//     ochre panels, swept tile roof + horns), ochre enclosing wall with tile
//     coping and a gate gap, red main hall + 2 ochre side halls.
//  4 "cây cổ thụ tán lá chi tiết"          -> 4 big-canopy shade trees (tapered
//     trunk + 3 squashed leaf blobs each) + 5-palm row on the lake edge.
//  5 "vật liệu ngói, gỗ, nước"             -> dark grey-green tile 0x3a4038,
//     terracotta/wood 0xa8563c/0x9c3323/0x6b4a32, water = base lake left visible.
// Displacement of the landmarks.js tranQuoc stand-in (13-tier double render):
// one-line `false &&` at landmarks.js:1739, the oqc precedent at :1729.
// Point lon 105.8368375 lat 21.0478837 -> world (-1627.6, -2110.2); ry=1.57
// puts the gate (+Z front) toward the đê Thanh Niên causeway to the east.
// Local space: origin = compound centre, ground y=0, FRONT=+Z, Y up, metres.
// One vertex-coloured BufferGeometry = ONE draw call, never throws.
export const META = {
  id: 'tay_ho_pagoda',
  name: 'Chùa Trấn Quốc',
  x: -1627.6, z: -2110.2, ry: 1.57,
  width: 90, depth: 130, height: 26,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const hx = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const C = {
  plaza: hx(0xb9b2a2), lawn: hx(0x3f6d33), wall: hx(0xc8a04a), wallCap: hx(0x3a4038),
  tile: hx(0x3a4038), tileDk: hx(0x2b302b), red: hx(0x9c3323), wood: hx(0x6b4a32),
  terra: hx(0xa8563c), terraDk: hx(0x8c4430), stone: hx(0x9a958a), stoneDk: hx(0x7c776c),
  cream: hx(0xe2ded2), gold: hx(0xd9b64a), bronze: hx(0x453620), dark: hx(0x241a12),
  trunk: hx(0x9a8a68), leafA: hx(0x4f7a3a), leafB: hx(0x3f6d33), leafC: hx(0x5c8a42),
};
const PAL = [0xa8563c, 0xc8a04a, 0x3a4038, 0x9c3323];
function acc() { return { p: [], n: [], c: [], u: [] }; }
function q(A, p0, p1, p2, p3, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p3; p3 = t; } }
  const t = [p0, p1, p2, p0, p2, p3];
  const uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  for (let i = 0; i < 6; i++) { A.p.push(t[i][0], t[i][1], t[i][2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); A.u.push(uv[i][0], uv[i][1]); }
}
function tri(A, p0, p1, p2, nx, ny, nz, c) {
  { const ax = p1[0] - p0[0], ay = p1[1] - p0[1], az = p1[2] - p0[2];
    const bx = p2[0] - p0[0], by = p2[1] - p0[1], bz = p2[2] - p0[2];
    if ((ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz < 0) { const t = p1; p1 = p2; p2 = t; } }
  for (const p of [p0, p1, p2]) { A.p.push(p[0], p[1], p[2]); A.n.push(nx, ny, nz); A.c.push(c[0], c[1], c[2]); }
  A.u.push(0, 0, 1, 0, 0.5, 1);
}
// axis-aligned solid: centred at (cx,cz), from y0 up h; top + 4 sides
function boxT(A, cx, y0, cz, w, h, d, c) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
  q(A, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], 0, 1, 0, c);
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);
}
// hipped roof: eave rect w x d at y0 (+ov overhang); ridge along X of
// half-length rx=(w/2+ov)*rf at y0+rh; 2 trapezoid slopes + 2 end triangles
function hip(A, cx, y0, cz, w, d, rh, rf, ov, cT) {
  const x0 = cx - w / 2 - ov, x1 = cx + w / 2 + ov, z0 = cz - d / 2 - ov, z1 = cz + d / 2 + ov;
  const yr = y0 + rh, rx = (w / 2 + ov) * rf;
  const Lz = Math.hypot(z1 - cz, rh) || 1, nyz = (z1 - cz) / Lz, nzz = rh / Lz;
  const Lx = Math.hypot(x1 - cx - rx, rh) || 1, nx = (x1 - cx - rx) / Lx, nyx = rh / Lx;
  q(A, [x0, y0, z1], [x1, y0, z1], [cx + rx, yr, cz], [cx - rx, yr, cz], 0, nyz, nzz, cT);
  q(A, [x1, y0, z0], [x0, y0, z0], [cx - rx, yr, cz], [cx + rx, yr, cz], 0, nyz, -nzz, cT);
  tri(A, [x1, y0, z1], [x1, y0, z0], [cx + rx, yr, cz], nx, nyx, 0, cT);
  tri(A, [x0, y0, z0], [x0, y0, z1], [cx - rx, yr, cz], -nx, nyx, 0, cT);
}
// upturned corner horn (the swept eave tip): small tapered wedge
function horn(A, x, y, z, c) {
  tri(A, [x, y, z], [x + 0.5, y + 0.15, z], [x + 0.22, y + 0.85, z], 0, 0, 1, c);
  tri(A, [x, y, z], [x + 0.22, y + 0.85, z], [x - 0.05, y + 0.3, z + 0.4], 0, 0, -1, c);
}
// tapered cone (trunks, spire): seg side triangles + no bottom cap
function cone(A, cx, y0, cz, r, h, seg, c) {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * r, z0 = cz + Math.sin(a0) * r;
    const x1 = cx + Math.cos(a1) * r, z1 = cz + Math.sin(a1) * r;
    const mx = (x0 + x1) / 2 - cx, mz = (z0 + z1) / 2 - cz;
    const L = Math.hypot(mx, mz, h / 2) || 1;
    tri(A, [x0, y0, z0], [x1, y0, z1], [cx, y0 + h, cz], mx / L, (h / 2) / L, mz / L, c);
  }
}
// squashed leaf blob: lat/long quads, per-quad outward normal
function blob(A, cx, cy, cz, r, sy, c, seg, ring) {
  seg = seg || 8; ring = ring || 5;
  const pt = (la, lo) => {
    const y = Math.sin(la) * sy, rr = Math.cos(la);
    return [cx + Math.cos(lo) * rr * r, cy + y * r, cz + Math.sin(lo) * rr * r];
  };
  for (let i = 0; i < ring; i++) {
    const la0 = -Math.PI / 2 + (i / ring) * Math.PI, la1 = -Math.PI / 2 + ((i + 1) / ring) * Math.PI;
    for (let j = 0; j < seg; j++) {
      const lo0 = (j / seg) * Math.PI * 2, lo1 = ((j + 1) / seg) * Math.PI * 2;
      const p0 = pt(la0, lo0), p1 = pt(la0, lo1), p2 = pt(la1, lo1), p3 = pt(la1, lo0);
      const mx = (p0[0] + p2[0]) / 2 - cx, my = (p0[1] + p2[1]) / 2 - cy, mz = (p0[2] + p2[2]) / 2 - cz;
      const L = Math.hypot(mx, my, mz) || 1;
      q(A, p0, p1, p2, p3, mx / L, my / L, mz / L, c);
    }
  }
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.02, side: THREE.DoubleSide });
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

export function build(THREE, o) {
  try {
    const A = acc();
    let parts = 0;
    const put = (fn) => { fn(); parts++; };
    // ---- land terrace, L-shaped: front strip (lx 2.5..44, full depth) + back
    // strip (lx -44..2.5, lz -64..-17.9). The front-left bay (lx -44..2.5 x
    // lz -17.9..22 = world lotus zone x -1645..-1605 / z -2112..-2070) is left
    // OPEN so the base lake + PS10 lotus pads (y 0.075) show.
    put(() => {
      boxT(A, 23.25, 0, -21, 41.5, 0.35, 86, C.plaza);
      boxT(A, -20.75, 0, -40.95, 46.5, 0.35, 46.1, C.plaza);
      boxT(A, -20.75, 0.35, -18.15, 46.5, 0.5, 0.5, C.stone); // quay at bay edge
    });
    put(() => { boxT(A, 23, 0.35, -8, 12, 0.05, 10, C.lawn); boxT(A, -33, 0.35, -44, 12, 0.05, 10, C.lawn); });
    // ---- stone walks: gate->hall axis (lx 10) + cross axis in front of the hall
    put(() => { boxT(A, 10, 0.35, 1, 3, 0.07, 42, C.stone); boxT(A, 6, 0.35, -20, 56, 0.07, 3, C.stone); });
    // ---- enclosing wall (ochre) with tile coping; front wall only on the front
    // strip (lx >= 2.5), gate gap lx 7.6..12.4 at lz 22
    put(() => {
      const seg = (cx, cz, w, d) => { boxT(A, cx, 0.35, cz, w, 2.4, d, C.wall); boxT(A, cx, 2.75, cz, w + 0.2, 0.22, d + 0.2, C.wallCap); };
      seg(0, -64, 88, 0.5);
      seg(-44, -21, 0.5, 86); seg(44, -21, 0.5, 86);
      seg(5.05, 22, 5.1, 0.5); seg(28.2, 22, 31.6, 0.5);
    });
    // ---- tam quan (3-bay gate) at lx 10: red columns, ochre panels, swept tile
    // roof + horns; all geometry lx >= 2.0 (clear of the lotus bay)
    put(() => {
      for (const dx of [-7.0, -4.6, -2.2, 2.2, 4.6, 7.0]) boxT(A, 10 + dx, 0.35, 22, 0.55, 4.4, 0.55, C.red);
      boxT(A, 3.9, 2.6, 22, 2.0, 1.5, 0.4, C.wall); boxT(A, 16.1, 2.6, 22, 2.0, 1.5, 0.4, C.wall);
      boxT(A, 10, 3.5, 22.35, 3.2, 1.0, 0.14, C.dark); // plaque
      hip(A, 10, 4.75, 22, 10.5, 3.4, 1.5, 0.22, 0.85, C.tile);
      boxT(A, 10, 6.2, 22, 4.6, 0.26, 0.5, C.tileDk);
      boxT(A, 10, 4.5, 22, 10.9, 0.28, 3.7, C.wood); // timber eave fascia
      hip(A, 3.9, 4.35, 22, 3.0, 2.6, 0.9, 0.2, 0.4, C.tile);
      hip(A, 16.1, 4.35, 22, 3.0, 2.6, 0.9, 0.2, 0.4, C.tile);
      for (const hx2 of [4.35, 15.65]) for (const hz of [20.5, 23.5]) horn(A, hx2, 4.9, hz, C.tileDk);
    });
    // ---- bronze incense burner in the fore court
    put(() => {
      boxT(A, 10, 0.42, 4, 3.4, 0.7, 3.4, C.stone);
      boxT(A, 10, 1.12, 4, 2.2, 1.0, 2.2, C.bronze);
      blob(A, 10, 2.35, 4, 1.15, 0.55, C.bronze);
    });
    // ---- main hall (Đại Hùng Bảo) at (6,-28): stone platform, red body, dark
    // door bays, hipped tile roof with corner horns
    put(() => {
      boxT(A, 6, 0.35, -28, 26, 1.0, 18, C.stone);
      boxT(A, 6, 0.35, -19.6, 6, 0.5, 1.4, C.stoneDk); // step
      boxT(A, 6, 1.35, -28, 22, 4.2, 14, C.red);
      for (const dx of [-6.5, 0, 6.5]) boxT(A, 6 + dx, 1.35, -20.95, 2.6, 3.0, 0.12, C.dark);
      boxT(A, 6, 4.35, -20.98, 20, 0.3, 0.3, C.wood); // door lintel
      for (const px of [-4.6, 16.6]) boxT(A, px, 1.35, -21.2, 0.6, 4.2, 0.6, C.red);
      hip(A, 6, 5.55, -28, 22, 14, 3.0, 0.35, 1.8, C.tile);
      boxT(A, 6, 8.5, -28, 8.0, 0.3, 0.5, C.tileDk);
      for (const hx2 of [-6.6, 18.6]) for (const hz of [-36.6, -19.4]) horn(A, hx2, 5.7, hz, C.tileDk);
    });
    // ---- two ochre side halls at (+-33,-28)
    put(() => {
      for (const sx of [-33, 33]) {
        boxT(A, sx, 0.35, -28, 10, 3.2, 9, C.wall);
        boxT(A, sx, 0.35, -23.4, 2.2, 2.4, 0.12, C.dark);
        hip(A, sx, 3.55, -28, 10, 9, 1.8, 0.3, 1.2, C.tile);
        boxT(A, sx, 5.3, -28, 3.6, 0.24, 0.4, C.tileDk);
        boxT(A, sx - 4.6, 0.35, -23.7, 0.4, 3.2, 0.4, C.wood); // timber front posts
        boxT(A, sx + 4.6, 0.35, -23.7, 0.4, 3.2, 0.4, C.wood);
      }
    });
    // ---- Tháp Trấn Quốc at (0,-46): 7-tier terracotta tower, white balustrade
    // band + flared dark-tile eave per tier, niches on the lower tiers, tapered
    // spire + gold finial (top ~25.6 m)
    let top = 0;
    put(() => {
      boxT(A, 0, 0.35, -46, 9.5, 0.9, 9.5, C.stone);
      boxT(A, 0, 1.25, -46, 8.5, 0.5, 8.5, C.stoneDk);
      let y = 1.75;
      for (let i = 0; i < 7; i++) {
        const w = 6.4 * Math.pow(0.88, i);
        boxT(A, 0, y, -46, w, 2.0, w, C.terra);                       // tier body
        if (i < 3) {                                                  // niche doors
          boxT(A, 0, y + 0.5, -46 + w / 2 + 0.03, 1.1, 1.2, 0.08, C.dark);
          boxT(A, 0, y + 0.5, -46 - w / 2 - 0.03, 1.1, 1.2, 0.08, C.dark);
        }
        boxT(A, 0, y + 2.0, -46, w + 1.0, 0.42, w + 1.0, C.cream);    // balustrade band
        hip(A, 0, y + 2.42, -46, w + 0.6, w + 0.6, 0.55, 0.06, 1.05, C.tileDk); // eave skirt
        if (i < 3) for (const sx of [-1, 1]) for (const sz of [-1, 1]) // eave-corner horns
          horn(A, sx * (w / 2 + 1.4), y + 2.4, -46 + sz * (w / 2 + 1.4), C.tileDk);
        y += 2.97;
      }
      cone(A, 0, y - 0.18, -46, 0.55, 1.1, 8, C.terraDk);
      cone(A, 0, y + 0.8, -46, 0.3, 1.7, 6, C.terraDk);
      blob(A, 0, y + 2.75, -46, 0.36, 1.0, C.gold);
      top = y + 3.1;
    });
    // ---- four big-canopy ancient trees; the (−37,−20) one leans over the bay
    put(() => {
      for (const [tx, tz] of [[-37, -36], [37, -36], [-37, -20], [37, 6]]) {
        cone(A, tx, 0.35, tz, 0.65, 5.2, 7, C.trunk);
        blob(A, tx, 6.4, tz, 3.6, 0.62, C.leafB);
        blob(A, tx - 1.6, 5.6, tz + 1.2, 2.5, 0.6, C.leafA);
        blob(A, tx + 1.8, 5.9, tz - 1.4, 2.3, 0.6, C.leafC);
      }
    });
    // ---- palm row on the lake edge (back/west side, lz -61)
    put(() => {
      for (let i = 0; i < 5; i++) {
        const px = -32 + i * 16, pz = -61, ph = 8.6 + (i % 2) * 0.9;
        cone(A, px, 0.35, pz, 0.22, ph, 6, C.trunk);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
          const tx = px + dx * 1.5, tz = pz + dz * 1.5, ty = 0.35 + ph + 0.35;
          q(A, [tx - dz * 0.35, ty, tz + dx * 0.35], [tx + dz * 0.35, ty, tz - dx * 0.35],
            [px + dx * 3.4, 0.35 + ph - 1.6, pz + dz * 3.4],
            [tx, ty, tz], 0, 1, 0, i % 2 ? C.leafA : C.leafC);
        }
      }
    });
    // ---- single merged mesh (index.js mergeByMaterial keeps it at ONE draw)
    if (!A.p.length) return null;
    const tris = A.p.length / 3;
    const group = new THREE.Group();
    group.add(new THREE.Mesh(finish(THREE, A), (o && o.mats && o.mats.body) || kitMat(THREE)));
    if (typeof window !== 'undefined') window.__pu09 = { tiers: 7, top, parts, tris, pal: PAL };
    return { group, tris };
  } catch (e) { return null; }
}
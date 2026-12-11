// K20 - "Số 31 Phố Tràng Thi" — National Library of Vietnam (Thư viện Quốc gia)
// ANCHOR CHAIN (all from decoded data, WAVE 7 - nothing invented):
//   * streets.json nameIdx 1617 'Phố Tràng Thi': single line n=5,
//     (-85.5,315.5) -> (-919.5,58); site lies on tiles t_-1_0 / t_-2_0 (in limit).
//   * streets.json nameIdx 1878 'Lối vào Thư viện Quốc gia Phố Tràng Thi':
//     access lane (-320,245) -> (-340,310.5); the lane NAME itself names the
//     institution -> real-world 31 Tràng Thi = National Library of Vietnam.
//   * tile t_-1_0 buildings: largest ring near the lane end =
//     {cx:-351.6, cz:325, w:78.5, dp:39.3, a:3085 m2, h:9.6, lv:3, kind:'blk'}
//     (d=8.1 m from lane end) -> mass is a 3-storey institutional block.
//   * site check: 0 landmarks.json items/places within 90 m, 0 water, parks >=100 m,
//     no 'trang thi'/'thu vien' hits in landmarks.json/js/landmarks2.js/landmarks_x
//     -> not EXISTS; no collision.
//   * disambiguation: K21 '40 Tràng Thi' is a different address on the same street;
//     'Tràng Tiền Plaza' (landmarks.json) is a different street - untouched here.
// SITE: origin = block centre at ring centroid; ground y=0; FRONT=+Z local;
//   ry = PI maps local +Z to world -Z, i.e. the facade faces the lane end
//   (-340,310.5) on the ring's south edge. Entrance pavilion offset local x=-12
//   (ry=PI flips X) so it lands at world x=-340, square against the lane end.
//   Mass 70 x 32 stays inside the 78.5 x 39.3 ring; 3 storeys per data (h 9.6).
//   Modernist reading-room character: horizontal ribbon glazing + stone base +
//   flat roof with parapet (data kind 'blk', NOT colonial like K08/K09).
export const META = {
  id: 'trang_thi_31',
  name: 'Số 31 Phố Tràng Thi',
  x: -352, z: 325, ry: 3.1416,
  width: 70, depth: 32, height: 12.5
};

const C = {
  plaza: 0xbdb6a8, lawn: 0x5d7a43, stone: 0x9b948a, cream: 0xe7e0d0,
  glass: 0x2c3a42, frame: 0x6f6a62, cap: 0xd8d2c4, dark: 0x4a463f,
  roof: 0x8f8a80
};

function acc() { return { pos: [], nor: [], col: [], uv: [], n: 0 }; }

function q(A, a, b, c, d, nx, ny, nz, col) {
  // two tris a-b-c, a-c-d ; col = [r,g,b] 0..1
  const P = A.pos, N = A.nor, K = A.col, U = A.uv;
  const push = (p) => { P.push(p[0], p[1], p[2]); N.push(nx, ny, nz); K.push(col[0], col[1], col[2]); U.push(0, 0); };
  push(a); push(b); push(c); push(a); push(c); push(d);
  A.n += 6;
}

function tri(A, a, b, c, nx, ny, nz, col) {
  const P = A.pos, N = A.nor, K = A.col, U = A.uv;
  const push = (p) => { P.push(p[0], p[1], p[2]); N.push(nx, ny, nz); K.push(col[0], col[1], col[2]); U.push(0, 0); };
  push(a); push(b); push(c);
  A.n += 3;
}

function hex(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }

function boxT(A, cx, y0, cz, w, h, d, colHex) {
  const c = hex(colHex);
  const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y0 + h, z0 = cz - d / 2, z1 = cz + d / 2;
  const top = [c[0] * 1.06, Math.min(1, c[1] * 1.06), Math.min(1, c[2] * 1.06)];
  q(A, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, top);          // top
  q(A, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, c);           // bottom
  q(A, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, c);            // +Z
  q(A, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, c);           // -Z
  q(A, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, c);            // +X
  q(A, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, c);           // -X
}

// ribbon glazing band on a facade: inset panel + thin mullions
function ribbon(A, cx, y0, cz, w, h, axis, face, colHex, mull) {
  const c = hex(colHex);
  const e = 0.06; // inset from facade plane
  if (axis === 'x') {
    const zf = cz + face * e;
    const x0 = cx - w / 2, x1 = cx + w / 2, y1 = y0 + h;
    if (face > 0) q(A, [x0, y0, zf], [x1, y0, zf], [x1, y1, zf], [x0, y1, zf], 0, 0, 1, c);
    else q(A, [x1, y0, zf], [x0, y0, zf], [x0, y1, zf], [x1, y1, zf], 0, 0, -1, c);
    if (mull) for (let mx = x0 + mull; mx < x1 - 0.5; mx += mull)
      boxT(A, mx, y0, zf + face * 0.03, 0.22, h, 0.12, C.frame);
  } else {
    const xf = cx + face * e;
    const z0 = cz - w / 2, z1 = cz + w / 2, y1 = y0 + h;
    if (face > 0) q(A, [xf, y0, z1], [xf, y0, z0], [xf, y1, z0], [xf, y1, z1], 1, 0, 0, c);
    else q(A, [xf, y0, z0], [xf, y0, z1], [xf, y1, z1], [xf, y1, z0], -1, 0, 0, c);
    if (mull) for (let mz = z0 + mull; mz < z1 - 0.5; mz += mull)
      boxT(A, xf + face * 0.03, y0, mz, 0.12, h, 0.22, C.frame);
  }
}

let _mat = null;
function kitMat(THREE) {
  if (!_mat) _mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.02, side: THREE.DoubleSide });
  return _mat;
}

function finish(THREE, A) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
  g.computeBoundingSphere();
  return g;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();
    const W = META.width, D = META.depth;          // 70 x 32
    const HX = W / 2, HZ = D / 2;                  // 35 x 16
    // ---- forecourt: plaza slab + lawns flanking the entrance walk ----
    boxT(A, 0, 0, 0, W + 4, 0.25, D + 4, C.plaza);
    boxT(A, -24, 0.25, HZ + 0.6, 18, 0.5, 1.6, C.lawn);   // lawn strips along front edge
    boxT(A, 24, 0.25, HZ + 0.6, 18, 0.5, 1.6, C.lawn);
    // ---- main mass: stone base + 2 cream storeys (lv3 per tile data) ----
    boxT(A, 0, 0.25, 0, W, 3.4, D, C.stone);              // base 0.25..3.65
    boxT(A, 0, 3.65, 0, W, 3.1, D, C.cream);              // storey 2  3.65..6.75
    boxT(A, 0, 6.75, 0, W, 3.1, D, C.cream);              // storey 3  6.75..9.85
    boxT(A, 0, 9.85, 0, W + 0.8, 0.55, D + 0.8, C.cap);   // cornice
    boxT(A, 0, 10.4, 0, W + 0.8, 0.7, D + 0.8, C.cap);    // parapet  ..11.1
    boxT(A, 0, 10.4, 0, W - 6, 0.5, D - 6, C.roof);       // flat roof deck (below parapet rim)
    boxT(A, 12, 10.9, -4, 10, 1.6, 6, C.roof);            // roof stair/mech box
    // ---- ribbon glazing: reading-room bands, storeys 2+3, all four facades ----
    for (const y0 of [4.35, 7.45]) {
      ribbon(A, 0, y0, HZ, W - 4, 1.7, 'x', 1, C.glass, 6);   // front +Z
      ribbon(A, 0, y0, -HZ, W - 4, 1.7, 'x', -1, C.glass, 6); // back -Z
      ribbon(A, HX, y0, 0, D - 4, 1.7, 'z', 1, C.glass, 6);   // +X
      ribbon(A, -HX, y0, 0, D - 4, 1.7, 'z', -1, C.glass, 6); // -X
    }
    // ---- entrance pavilion at local x=-12 (world x=-340, against lane end) ----
    const px = -12, pz = HZ + 2.2;
    boxT(A, px, 0, pz, 15, 0.6, 6.4, C.stone);                  // step platform (base on ground)
    boxT(A, px, 0.6, pz, 13, 4.6, 5.2, C.dark);                 // recess shadow block
    boxT(A, px, 0.6, pz + 1.2, 9, 3.4, 0.3, C.glass);           // glass doors
    boxT(A, px - 5.4, 0.6, pz, 1.4, 5.4, 5.2, C.cream);         // pier L
    boxT(A, px + 5.4, 0.6, pz, 1.4, 5.4, 5.2, C.cream);         // pier R
    boxT(A, px, 6.0, pz, 15, 0.7, 6.6, C.cap);                  // canopy slab
    boxT(A, px, 6.7, pz, 13.4, 0.5, 5.6, C.cream);              // canopy fascia
    // entrance steps down to plaza (front)
    boxT(A, px, 0, pz + 3.6, 11, 0.25, 1.2, C.stone);
    // ---- plaza furniture: low hedge rows + lamp posts ----
    for (const lx of [-30, -18, 18, 30]) {
      boxT(A, lx, 0.25, HZ + 1.2, 0.3, 3.2, 0.3, C.dark);       // post (on plaza slab)
      boxT(A, lx, 3.45, HZ + 1.2, 0.7, 0.5, 0.7, C.cap);        // lamp head
    }
    boxT(A, -HX + 3, 0.25, -HZ - 1.2, 5, 0.8, 1.2, C.lawn);     // back-side planters
    boxT(A, HX - 3, 0.25, -HZ - 1.2, 5, 0.8, 1.2, C.lawn);
    const geo = finish(THREE, A);
    const group = new THREE.Group();
    group.name = META.id;
    const mat = (o && o.mats && o.mats.body) || kitMat(THREE);
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
    return { group, tris: A.n / 3 };
  } catch (e) {
    return null;
  }
}

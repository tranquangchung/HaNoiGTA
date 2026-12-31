// hinh_dendo.js — ch5m23 "Đèn xanh đèn đỏ" visuals only (VIEC 2026-12-31): the old-quarter
// backdrop across the road, the zebra crossing paint, anh Phong's podium/gloves/whistle,
// the nine distinct western tourists, the red-light stream cargo (chickens, flowers, water
// jugs, a cyclo, a bus), dust/confetti/camera-flash and the occluder scan for the mission
// camera. Everything here is static geometry merged into as few meshes as possible:
// the whole budget is +60 draw calls and +60k triangles, no lights, no external files.
// Rules, timings, dialogue and keys live in tro_dendo.js and are NOT touched here.

// ---------------------------------------------------------------- merge helper
// parts: [{ g: BufferGeometry, c: hex color, m: Matrix4 }] -> one vertex-colored mesh
export function mergeMesh(THREE, parts, basic) {
  const pos = [], nrm = [], col = [];
  const c = new THREE.Color();
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    if (p.m) g.applyMatrix4(p.m);
    const pa = g.attributes.position.array, na = g.attributes.normal ? g.attributes.normal.array : null;
    for (let i = 0; i < pa.length; i += 3) pos.push(pa[i], pa[i + 1], pa[i + 2]);
    if (na) for (let i = 0; i < na.length; i += 3) nrm.push(na[i], na[i + 1], na[i + 2]);
    else for (let i = 0; i < pa.length; i += 3) nrm.push(0, 1, 0);
    c.set(p.c);
    const n = pa.length / 3;
    for (let i = 0; i < n; i++) col.push(c.r, c.g, c.b);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = basic
    ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })
    : new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(out, mat);
  mesh.frustumCulled = false;                 // merged world span; the cull sphere lied before
  return mesh;
}
const box = (THREE, w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (THREE, r1, r2, h, s) => new THREE.CylinderGeometry(r1, r2, h, s || 8);
const sph = (THREE, r, a, b) => new THREE.SphereGeometry(r, a || 8, b || 6);
const M = (THREE, x, y, z, ry, sx, sy, sz, rx) => {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, 0));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx || 1, sy || 1, sz || 1));
  return m;
};

// ---------------------------------------------------------------- backdrop
// The low old-quarter row across the road: tube houses with balconies, the hotel sign,
// a pavement café, lộc vừng/phượng trees, stone benches and the promenade railing.
// The lake itself sits behind the start line, so the row goes on the far side of the
// road (what the mission camera actually looks at); a second railing runs behind the
// start line for free-roam. Tháp Rùa is in the lake behind the camera: wrong direction.
export function backdrop(st, K) {
  const T = K.THREE, at = st.at;
  const parts = [];
  const yawW = Math.atan2(-st.W.z, st.W.x);      // local +x along the road (W)
  const yawF = st.ry + Math.PI;                  // house fronts face the crossing
  const HOUSE = [0xd98e3a, 0xc9563c, 0x3f8f8a, 0xd9c25a, 0x7a4a8f, 0x4a6fb5, 0x8f3a4a, 0x5a8f3a, 0xc97a9b, 0x3a7ab5];
  const t0 = 296;                                // far side of the grass band
  const Y = (p) => st.gy(p.x, p.z);              // terrain height at each footprint
  for (let i = 0; i < 10; i++) {
    const lat = -34 + i * 7.4, h = 4.6 + ((i * 37) % 5) * 0.9;
    const p = at(t0, lat), y = Y(p);
    const put = (g, c, lx, ly, lz) => parts.push({ g, c, m: M(T, p.x, y, p.z, yawF).multiply(M(T, lx, ly, lz)) });
    // all detail lives on local +z: with yawF that is the face the mission camera
    // looks at (the old -z detail stood on the far side and read as plain boxes)
    put(box(T, 6.6, h, 7), HOUSE[i], 0, h / 2, 0);                       // body
    put(box(T, 7.0, 0.35, 7.4), 0x6a4a3a, 0, h + 0.17, 0);               // roof slab
    for (let rb = 0; rb < 5; rb++) put(box(T, 7.0, 0.07, 0.5), rb % 2 ? 0x8a8a8a : 0x6f6f6f, 0, h + 0.38, -2.8 + rb * 1.4);  // tin roof ribs
    put(box(T, 6.7, 0.16, 7.1), 0xe8e2d2, 0, h * 0.3, 0);                // plaster band, wall texture
    put(box(T, 6.7, 0.1, 7.1), 0xb9b0a9, 0, h * 0.86, 0);
    put(box(T, 6.6, 0.25, 1.1), 0xe8e2d2, 0, h * 0.52, 3.9);             // balcony slab
    for (let b = 0; b < 4; b++) put(box(T, 0.08, 0.5, 0.08), 0x3a3a3a, -2.4 + b * 1.6, h * 0.52 + 0.35, 4.3);
    put(box(T, 6.6, 0.06, 0.06), 0x3a3a3a, 0, h * 0.52 + 0.6, 4.3);      // balcony rail
    put(box(T, 6.6, 0.05, 0.05), 0x3a3a3a, 0, h * 0.52 + 0.32, 4.3);     // mid rail
    put(box(T, 1.1, 1.9, 0.12), 0x4a3a2a, -1.8, 0.95, 3.55);             // door
    put(box(T, 1.2, 1.1, 0.1), 0x9ad2e8, 1.4, h * 0.62, 3.55);           // upper window
    put(box(T, 1.2, 1.1, 0.1), 0x9ad2e8, -1.2, h * 0.62, 3.55);
    for (const wx of [1.4, -1.2]) for (const s2 of [-1, 1])              // cửa chớp, folded open
      put(box(T, 0.55, 1.1, 0.06), 0x2e6e4e, wx + s2 * 0.92, h * 0.62, 3.62);
    for (const px of [-2.2, 0.2, 2.4]) {                                 // plant pots on the rail
      put(cyl(T, 0.16, 0.12, 0.22, 7), 0xa5502e, px, h * 0.52 + 0.24, 4.15);
      put(sph(T, 0.2, 6, 5), 0x3f7a34, px, h * 0.52 + 0.47, 4.15);
    }
    if (i % 2 === 0) for (const [lx, lc] of [[-1.5, 0xe8e2d2], [-0.6, 0x4a90d9], [1.2, 0xd95a7a]])
      put(box(T, 0.5, 0.7, 0.03), lc, lx, h * 0.52 + 0.25, 4.32);        // laundry on the rail
    if (i % 3 !== 1) put(box(T, 0.5, 0.35, 0.3), 0xbfbfbf, 1.4, h * 0.62 - 0.85, 3.75);   // AC unit
    put(box(T, 3.4, 0.1, 1.3), i % 2 ? 0xc94f3a : 0x2a6a9a, 0.6, 2.15, 4.1);   // shop awning
    put(box(T, 1.2, 0.5, 0.08), i % 2 ? 0xf2c94c : 0xe8e2d2, 0.1, 2.75, 3.56);  // shop sign board
  }
  // café with plastic chairs in front of house 3
  {
    const p = at(t0 - 6, -12), y = Y(p);
    const put = (g, c, lx, ly, lz, rx) => parts.push({ g, c, m: M(T, p.x, y, p.z, yawF).multiply(M(T, lx, ly, lz, 0, 1, 1, 1, rx)) });
    for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) put(box(T, 0.09, 2.3, 0.09), 0x8a8a8a, lx, 1.15, lz);
    put(box(T, 4.2, 0.14, 4.2), 0x2a9d8f, 0, 2.36, 0);                   // canopy
    for (const tz of [-1.1, 1.1]) {
      put(cyl(T, 0.55, 0.55, 0.06, 10), 0xe8e2d2, 0, 0.72, tz);          // table top
      put(cyl(T, 0.05, 0.05, 0.7, 6), 0x8a8a8a, 0, 0.35, tz);
      for (const s of [-1, 1]) {                                         // plastic chairs
        put(box(T, 0.42, 0.05, 0.42), 0x4a90d9, s * 0.95, 0.45, tz);
        put(box(T, 0.42, 0.5, 0.05), 0x4a90d9, s * 0.95, 0.7, tz + 0.2);
        put(box(T, 0.05, 0.45, 0.05), 0xd8d8d8, s * 0.95, 0.22, tz);
      }
    }
  }
  // trees: green phượng plus two red-flowering lộc vừng
  const TREE = [[-30, 289, 0x4a7a3a], [-19, 292, 0xc94f6a], [-7, 289, 0x4a7a3a], [6, 292, 0x5a8f4a], [18, 289, 0xc94f6a], [30, 292, 0x4a7a3a]];
  for (const [lat, t, c] of TREE) {
    const p = at(t, lat), y = Y(p);
    parts.push({ g: cyl(T, 0.16, 0.22, 2.4, 7), c: 0x6a4a32, m: M(T, p.x, y, p.z, 0, 1, 1, 1).multiply(M(T, 0, 1.2, 0)) });
    parts.push({ g: sph(T, 1.7, 8, 6), c, m: M(T, p.x, y, p.z, 0, 1, 0.75, 1).multiply(M(T, 0, 3.1, 0)) });
    parts.push({ g: sph(T, 1.2, 8, 6), c, m: M(T, p.x, y, p.z, 0, 1, 0.8, 1).multiply(M(T, 0.9, 3.8, 0.4)) });
  }
  // stone benches + the promenade railings (far edge of the grass, and behind the start)
  for (const lat of [-16, -2, 12]) {
    const p = at(286, lat), y = Y(p);
    parts.push({ g: box(T, 1.7, 0.12, 0.45), c: 0x9a9a92, m: M(T, p.x, y, p.z, yawW).multiply(M(T, 0, 0.45, 0)) });
    parts.push({ g: box(T, 0.3, 0.45, 0.4), c: 0x8a8a82, m: M(T, p.x, y, p.z, yawW).multiply(M(T, -0.6, 0.22, 0)) });
    parts.push({ g: box(T, 0.3, 0.45, 0.4), c: 0x8a8a82, m: M(T, p.x, y, p.z, yawW).multiply(M(T, 0.6, 0.22, 0)) });
  }
  // stone plaza paving over the city grass band, so the row stands on old-quarter ground
  {
    const p = at(286.5, 0), y = Y(p);
    parts.push({ g: box(T, 84, 0.06, 21), c: 0x8f877c, m: M(T, p.x, y, p.z, yawW).multiply(M(T, 0, 0.22, 0)) });
  }
  for (const t of [284, 252]) {
    for (let lat = -36; lat <= 36; lat += 2) {
      const p = at(t, lat), y = Y(p);
      parts.push({ g: box(T, 0.07, 0.95, 0.07), c: 0x7a7a72, m: M(T, p.x, y, p.z, yawW).multiply(M(T, 0, 0.47, 0)) });
    }
    for (const hy of [0.95, 0.55]) {
      const p = at(t, 0), y = Y(p);
      parts.push({ g: box(T, 72, 0.06, 0.06), c: 0x8a8a82, m: M(T, p.x, y, p.z, yawW).multiply(M(T, 0, hy, 0)) });
    }
  }
  const mesh = mergeMesh(T, parts);
  K.ctx.scene.add(mesh); st.mine.push(mesh);
  // the hotel sign: canvas texture, the only text in the mission
  if (typeof document !== 'undefined') {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const q = cv.getContext('2d');
    q.fillStyle = '#8f1f1f'; q.fillRect(0, 0, 512, 128);
    q.strokeStyle = '#f2c94c'; q.lineWidth = 8; q.strokeRect(6, 6, 500, 116);
    q.fillStyle = '#ffd23e'; q.textAlign = 'center'; q.textBaseline = 'middle';
    // shrink the text until it fits inside the frame (VIEC r2 item 3: it was cut)
    const txt = 'KHÁCH SẠN PHỐ CỔ';
    let fs = 52; q.font = '900 ' + fs + 'px system-ui,sans-serif';
    while (q.measureText(txt).width > 468 && fs > 22) { fs -= 2; q.font = '900 ' + fs + 'px system-ui,sans-serif'; }
    q.fillText(txt, 256, 68);
    const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
    const p = at(t0 - 3.6, -34 + 4 * 7.4), y = Y(p);
    const sm = new T.Mesh(new T.PlaneGeometry(6.2, 1.55), new T.MeshBasicMaterial({ map, side: T.DoubleSide }));
    sm.position.set(p.x, y + 6.4, p.z); sm.rotation.y = yawF;   // front faces the player, text not mirrored
    K.ctx.scene.add(sm); st.mine.push(sm);
  }
  return mesh;
}

// ---------------------------------------------------------------- crossing paint
// Zebra stripes edge-to-edge across the road (long axis along W = traffic direction,
// repeated along the walking axis D), start/finish lines already exist in tro_dendo,
// plus lane arrows, manhole covers and wet asphalt patches. One merged mesh + one
// transparent patch mesh.
export function crossing(st, K) {
  const T = K.THREE, at = st.at, y = st.y;
  const yawW = Math.atan2(-st.W.z, st.W.x);
  const parts = [];
  // asphalt surface patch over the city grass median inside the crossing band,
  // so the paint never sits on green; below every stripe (y+0.10 vs y+0.13)
  {
    const p = at(270.6, 0);
    parts.push({ g: box(T, 21, 0.04, 14.5), c: 0x474a4e, m: M(T, p.x, y + 0.08, p.z, yawW) });
  }
  // bars run edge-to-edge (lat +-9.5) and stop before the grass corner at t~276;
  // the solid finish line already sits at t=277 (tro_dendo init)
  for (let t = 263.8; t <= 274.3; t += 1.05) {           // bars start at the asphalt edge
    const p = at(t, 0);
    parts.push({ g: box(T, 19, 0.02, 0.5), c: 0xf2efe6, m: M(T, p.x, y + 0.13, p.z, yawW) });
  }
  // lane arrows: shaft + flattened cone head, pointing along the traffic direction
  for (const [t, lat, dir] of [[263.2, -6.2, 1], [263.2, 6.2, 1], [272.2, -6.2, -1], [272.2, 6.2, -1]]) {
    const p = at(t, lat);
    parts.push({ g: box(T, 1.5, 0.02, 0.26), c: 0xf2efe6, m: M(T, p.x, y + 0.13, p.z, yawW) });
    parts.push({
      g: cyl(T, 0.42, 0, 0.6, 3), c: 0xf2efe6,
      m: M(T, p.x, y + 0.13, p.z, yawW).multiply(M(T, dir * 1.05, 0, 0, 0, 1, 0.06, 1, dir * Math.PI / 2)),
    });
  }
  for (const [t, lat] of [[265, 5.2], [269.5, -4.8], [272.6, 2.6]]) { // manhole covers
    const p = at(t, lat);
    parts.push({ g: cyl(T, 0.42, 0.42, 0.03, 12), c: 0x4a453e, m: M(T, p.x, y + 0.135, p.z, 0) });
  }
  const mesh = mergeMesh(T, parts, true);
  K.ctx.scene.add(mesh); st.mine.push(mesh);
  // wet asphalt: a few dark transparent patches, slightly above the paint
  const wparts = [];
  // all patches stay on the asphalt (t <= 272, lat within +-8)
  for (const [t, lat, s] of [[262.4, -3.4, 1], [268.2, 4.6, 1.3], [271.6, -2.2, 0.9], [266, 0.6, 0.7]]) {
    const p = at(t, lat);
    wparts.push({ g: new T.CircleGeometry(1.5 * s, 10), c: 0x2c3a44, m: M(T, p.x, y + 0.15, p.z, 0, 1, 1, 1, -Math.PI / 2) });
  }
  const wet = mergeMesh(T, wparts, true);
  wet.material.transparent = true; wet.material.opacity = 0.28; wet.material.depthWrite = false;
  K.ctx.scene.add(wet); st.mine.push(wet);
  return mesh;
}

// ---------------------------------------------------------------- anh Phong's gear
// Round red/white podium (child of the character, he stands on top), white gloves on
// both hands, whistle + puffed cheeks on the head bone. Bone space is 100x, so every
// prop lives in a group scaled 0.01, same as story_cast's piece().
export function phongGear(st, K, ph) {
  const T = K.THREE;
  const bone = (n) => ph.getObjectByName(n) || ph.children[0]?.userData?.char?.group?.getObjectByName(n);
  // bone space is 100x like story_cast's piece(): a 0.01 group cancels it, so every
  // dimension below is in WORLD METRES (a 0.06 glove = 6 cm)
  const attach = (parentNode, parts, sx) => {
    const mesh = mergeMesh(T, parts);
    const g = new T.Group();
    g.scale.setScalar(0.01 * (sx || 1));
    g.add(mesh);
    (parentNode || ph).add(g);
    st.mine.push(mesh);
    return mesh;
  };
  // podium: red base + white top ring. Built in metres and parented straight to ph
  // (no 0.01 group): he stands on it, it is not bone gear
  const pod = mergeMesh(T, [
    { g: cyl(T, 1.15, 1.25, 0.18, 16), c: 0xb3282d, m: M(T, 0, 0.09, 0) },
    { g: cyl(T, 1.05, 1.05, 0.14, 16), c: 0xf2efe6, m: M(T, 0, 0.25, 0) },
    { g: cyl(T, 1.05, 1.05, 0.02, 16), c: 0xb3282d, m: M(T, 0, 0.33, 0) },
  ]);
  const podG = new T.Group(); podG.add(pod); podG.position.y = -0.33;
  ph.add(podG); st.mine.push(pod);
  st.phY = 0.33;
  // white gloves
  const glove = { g: sph(T, 0.06, 8, 6), c: 0xf5f2ea };
  const hr = bone('HandR'), hl = bone('HandL');
  if (hr) attach(hr, [glove]);
  if (hl) attach(hl, [glove]);
  // whistle at the mouth + lanyard
  const hd = bone('Head');
  if (hd) attach(hd, [
    { g: cyl(T, 0.016, 0.016, 0.07, 8), c: 0xc9c9cf, m: M(T, 0.025, -0.03, 0.1, 0, 1, 1, 1, Math.PI / 2) },
    { g: box(T, 0.008, 0.008, 0.05), c: 0x30302f, m: M(T, 0.025, -0.01, 0.06) },
  ]);
  // puffed cheeks: two spheres, scaled by stepGear while the whistle blows
  const cheeks = hd ? attach(hd, [
    { g: sph(T, 0.045, 8, 6), c: 0xe8b48c, m: M(T, -0.05, -0.035, 0.09) },
    { g: sph(T, 0.045, 8, 6), c: 0xe8b48c, m: M(T, 0.05, -0.035, 0.09) },
  ]) : null;
  st.cheeks = cheeks;
  st.cheekBase = cheeks ? cheeks.scale.x : 1;
  return pod;
}

// ---------------------------------------------------------------- the nine tourists
// Foreign first names on purpose: 'Khách Tây N' matched the CAST entry 'Khách Tây' and
// handed all nine the same white cap + brown bag (the "identical white helmets" of
// HIEN_NAY.jpg). None of these names exists in CAST, so every body varies and the
// gear below is what tells them apart.
export const TOUR_NAME = ['Hans', 'Greta', 'Kenji', 'Marco', 'Astrid', 'Diego', 'Ingrid', 'Takeshi', 'Nils'];
// world metres, anchored on story_cast's proven head landmarks (eye line ~0.07,
// cap dome centre ~0.12, crown ~0.23 above the Head bone)
const SHADES = (T, c) => ([
  { g: box(T, 0.068, 0.042, 0.014), c: c || 0x14141a, m: M(T, -0.042, 0.065, 0.135) },
  { g: box(T, 0.068, 0.042, 0.014), c: c || 0x14141a, m: M(T, 0.042, 0.065, 0.135) },
  { g: box(T, 0.02, 0.008, 0.01), c: c || 0x14141a, m: M(T, 0, 0.075, 0.135) },
]);
const SUNHAT = (T, c, band) => ([
  { g: cyl(T, 0.135, 0.135, 0.01, 14), c, m: M(T, 0, 0.145, 0) },
  { g: cyl(T, 0.07, 0.082, 0.07, 12), c, m: M(T, 0, 0.18, 0) },
  { g: cyl(T, 0.084, 0.084, 0.016, 12), c: band, m: M(T, 0, 0.155, 0) },
]);

export function dressTour(st, K) {
  const T = K.THREE;
  st.tourB = [];
  st.tour.forEach((p, i) => {
    p.g.scale.y = 0.88 + ((i * 37) % 5) * 0.06;         // varied heights 0.88..1.12
    const char = p.g.children[0] && p.g.children[0].userData.char;
    const root = char ? char.group : p.g;
    const bone = (n) => root.getObjectByName(n);
    const put = (parentNode, parts) => {
      if (!parentNode) return null;
      const mesh = mergeMesh(T, parts);
      const g = new T.Group(); g.scale.setScalar(0.01); g.add(mesh);
      parentNode.add(g); st.mine.push(mesh);
      return mesh;
    };
    const hd = bone('Head');
    // head gear, one distinct look per tourist
    if (i === 0) put(hd, SHADES(T));                                   // Hans: sunglasses
    if (i === 1) put(hd, SUNHAT(T, 0xe8d9b0, 0xc94f6a));               // Greta: beige sun hat
    if (i === 2) put(hd, [                                             // Kenji: blue cap
      { g: cyl(T, 0.075, 0.079, 0.05, 12), c: 0x3a6fd9, m: M(T, 0, 0.16, 0) },
      { g: box(T, 0.09, 0.01, 0.07), c: 0x3a6fd9, m: M(T, 0, 0.135, 0.075) },
    ]);
    if (i === 3) put(hd, [                                             // Marco: red bandana
      { g: cyl(T, 0.078, 0.078, 0.035, 12), c: 0xc93a3a, m: M(T, 0, 0.13, 0) },
      { g: sph(T, 0.016, 6, 5), c: 0xc93a3a, m: M(T, 0, 0.125, -0.08) },
    ]);
    if (i === 4) put(hd, SUNHAT(T, 0x7ab35a, 0xf2efe6));               // Astrid: green sun hat
    if (i === 5) put(hd, [                                             // Diego: nón lá
      { g: cyl(T, 0.006, 0.155, 0.08, 14), c: 0xd9c27a, m: M(T, 0, 0.17, 0) },
      { g: sph(T, 0.012, 6, 5), c: 0x8a6a3a, m: M(T, 0, 0.215, 0) },
    ]);
    if (i === 6) put(hd, SUNHAT(T, 0xf2efe6, 0x3a6fd9).concat(SHADES(T)));  // Ingrid: white hat + shades
    if (i === 7) put(hd, [                                             // Takeshi: grey cap
      { g: cyl(T, 0.075, 0.079, 0.05, 12), c: 0x6a7078, m: M(T, 0, 0.16, 0) },
      { g: box(T, 0.09, 0.01, 0.07), c: 0x6a7078, m: M(T, 0, 0.135, 0.075) },
    ]);
    if (i === 8) put(hd, [                                             // Nils: bucket hat
      { g: cyl(T, 0.1, 0.11, 0.012, 14), c: 0x8a8f96, m: M(T, 0, 0.14, 0) },
      { g: cyl(T, 0.072, 0.078, 0.05, 12), c: 0x8a8f96, m: M(T, 0, 0.165, 0) },
    ]);
    // carry gear: small backpacks on the chest, camera / map in the hands
    const chest = bone('Chest');
    if (i === 1 || i === 4 || i === 8) put(chest, [
      { g: box(T, 0.16, 0.2, 0.09), c: [0xc9722f, 0x2f6fc9, 0x59a83a][i === 1 ? 0 : i === 4 ? 1 : 2], m: M(T, 0, 0, -0.1) },
      { g: box(T, 0.16, 0.05, 0.1), c: 0x3a3a42, m: M(T, 0, 0.085, -0.1) },
    ]);
    if (i === 2 || i === 7) put(bone('HandR'), [                        // camera raised to shoot
      { g: box(T, 0.085, 0.06, 0.04), c: 0x1c1c22, m: M(T, 0, 0.01, 0.02) },
      { g: cyl(T, 0.018, 0.018, 0.03, 10), c: 0x30303a, m: M(T, 0, 0.01, 0.045, 0, 1, 1, 1, Math.PI / 2) },
      { g: box(T, 0.025, 0.018, 0.022), c: 0xd8d8d8, m: M(T, -0.028, 0.038, 0.02) },
    ]);
    if (i === 5) put(bone('HandL'), [                                   // unfolded map
      { g: box(T, 0.22, 0.15, 0.005), c: 0xf2ead8, m: M(T, 0, 0, 0.025, 0.3) },
      { g: box(T, 0.007, 0.15, 0.007), c: 0xb59a7a, m: M(T, 0, 0, 0.027, 0.3) },
    ]);
    if (i === 3) put(bone('HandR'), [                                   // Marco: water jug
      { g: cyl(T, 0.026, 0.026, 0.07, 10), c: 0x3a7ab5, m: M(T, 0, 0, 0.015) },
    ]);
    st.tourB.push({ p, char, b: {
      uaR: bone('UpperArmR'), laR: bone('LowerArmR'), uaL: bone('UpperArmL'), laL: bone('LowerArmL'),
      ulR: bone('UpperLegR'), llR: bone('LowerLegR'), ulL: bone('UpperLegL'), llL: bone('LowerLegL'),
      head: bone('Head'), chest,
    } });
  });
}

// ---------------------------------------------------------------- tourist poses
// Red light: each tourist freezes in an individual pose with a light shake (mixer
// frozen at timeScale 0, manual bone writes survive because the mission tick runs
// after the cast tick). Whistled (fault): every other tourist puts hands on head and
// runs backwards in place. Celebration: arms up in a V and little hops.
const R = (b, n, x, y, z) => { const o = b[n]; if (o) o.rotation.set(x, y || 0, z || 0); };
export function poseTour(st, K, h) {
  if (!st.tourB) return;
  const red = st.G.light === 'red' && !st.G.over;
  if (st.whistleT > 0) st.whistleT = Math.max(0, st.whistleT - h);
  const wh = st.whistleT > 0;
  st.trem = (st.trem || 0) + h;
  const t = st.trem;
  for (let i = 0; i < st.tourB.length; i++) {
    const tb = st.tourB[i], ch = tb.char, b = tb.b;
    if (!ch || !ch.mixer) continue;
    const hop = (f) => { tb.p.g.position.y = st.y + Math.abs(Math.sin(t * 9 + i)) * f; };
    if (red && !wh && !st.celeb) {
      if (ch.mixer.timeScale !== 0) ch.mixer.timeScale = 0;
      const sh = Math.sin(t * 13 + i * 2.1) * 0.05;                    // light shake
      if (i % 3 === 0) {                                               // one knee drawn up, camera hand raised (VIEC item 4)
        R(b, 'ulR', -0.85 + sh); R(b, 'llR', 1.45); R(b, 'uaR', -2.4 + sh); R(b, 'laR', -1.3);
        R(b, 'uaL', -0.45); R(b, 'laL', -0.55); R(b, 'head', -0.2);
      } else if (i % 3 === 1) {                                        // camera raised, shooting the flag
        R(b, 'uaR', -2.7); R(b, 'laR', -1.15 + sh); R(b, 'uaL', -0.55); R(b, 'laL', -1.6);
        R(b, 'head', -0.3); R(b, 'ulR', -0.2); R(b, 'ulL', 0.25);
      } else {                                                         // arms crossed over the face
        R(b, 'uaR', -1.25 + sh); R(b, 'laR', -2.3); R(b, 'uaL', -1.25); R(b, 'laL', -2.3);
        R(b, 'head', 0.16); R(b, 'ulR', 0.1); R(b, 'ulL', -0.12);
      }
      if (b.chest) b.chest.rotation.x = 0.06 + sh * 0.5;
    } else if (wh && i % 2 === 0) {
      if (ch.mixer.timeScale !== 0) ch.mixer.timeScale = 0;
      const s2 = Math.sin(t * 15 + i);
      R(b, 'uaR', -2.85, 0, -0.5); R(b, 'laR', -2.05);                 // hands on head
      R(b, 'uaL', -2.85, 0, 0.5); R(b, 'laL', -2.05);
      R(b, 'ulR', s2 * 0.85); R(b, 'llR', 0.5 + Math.max(0, -s2) * 0.9);   // run backwards in place
      R(b, 'ulL', -s2 * 0.85); R(b, 'llL', 0.5 + Math.max(0, s2) * 0.9);
      R(b, 'head', 0.1);
      hop(0.14);
    } else {
      if (ch.mixer.timeScale !== 1) ch.mixer.timeScale = 1;
      if (st.celeb) {                                                  // jump + hug on the far side
        R(b, 'uaR', -2.9, 0, -0.35); R(b, 'laR', -0.25);
        R(b, 'uaL', -2.9, 0, 0.35); R(b, 'laL', -0.25);
        R(b, 'head', -0.18);
        hop(0.22);
      } else if (tb.p.g.position.y !== st.y) tb.p.g.position.y = st.y;
    }
  }
}

// ---------------------------------------------------------------- red-light stream cargo
// Six of the fourteen pool bikes carry a load: chickens on the floorboard, a flower
// bouquet on the rear rack, or two water jugs. One merged mesh per bike (6 draws).
export function cargoFor(st, K, g, i) {
  const T = K.THREE, kind = i % 3, parts = [];
  if (kind === 0) {                                                    // two chickens
    for (const sx of [-0.09, 0.1]) {
      parts.push({ g: sph(T, 0.13, 7, 5), c: sx < 0 ? 0xf2ead8 : 0xb5763a, m: M(T, sx, 0.32, 0.18, 0, 1, 0.85, 1.25) });
      parts.push({ g: sph(T, 0.055, 6, 5), c: sx < 0 ? 0xf2ead8 : 0xb5763a, m: M(T, sx, 0.47, 0.3) });
      parts.push({ g: box(T, 0.03, 0.05, 0.05), c: 0xd93a3a, m: M(T, sx, 0.53, 0.3) });
      parts.push({ g: cyl(T, 0.001, 0.025, 0.06, 5), c: 0xe8a33a, m: M(T, sx, 0.47, 0.37, 0, 1, 1, 1, Math.PI / 2) });
    }
  } else if (kind === 1) {                                             // flower bouquet
    for (let k = 0; k < 5; k++) {
      const a = k * 1.256;
      parts.push({ g: sph(T, 0.05, 6, 5), c: [0xf072b6, 0xf01f30, 0xffd23e, 0xf072b6, 0xe85ad9][k], m: M(T, Math.cos(a) * 0.07, 0.66, -0.44 + Math.sin(a) * 0.07) });
    }
    parts.push({ g: cyl(T, 0.05, 0.02, 0.16, 6), c: 0x4a7a3a, m: M(T, 0, 0.55, -0.44) });
    parts.push({ g: cyl(T, 0.001, 0.06, 0.14, 7), c: 0xd9c27a, m: M(T, 0, 0.6, -0.44) });
  } else {                                                             // two water jugs
    for (const sx of [-0.15, 0.15]) {
      parts.push({ g: cyl(T, 0.1, 0.11, 0.26, 9), c: 0x3a7ab5, m: M(T, sx, 0.5, -0.42) });
      parts.push({ g: cyl(T, 0.045, 0.045, 0.06, 7), c: 0xf2efe6, m: M(T, sx, 0.65, -0.42) });
    }
  }
  const mesh = mergeMesh(T, parts);
  g.add(mesh); st.mine.push(mesh);
  return mesh;
}

// one cyclo and one bus join the red-light stream; both are single merged meshes
export function extraVehicles(st, K) {
  const T = K.THREE;
  const mk = (parts, y) => {
    const g = new T.Group();
    const mesh = mergeMesh(T, parts);
    g.add(mesh); g.visible = false;
    K.ctx.scene.add(g); st.mine.push(g);
    return g;
  };
  const wheel = (T, x, y, z, r) => ({ g: cyl(T, r, r, 0.07, 12), c: 0x1c1c1c, m: M(T, x, y, z, 0, 1, 1, 1, 0).multiply(new T.Matrix4().makeRotationZ(Math.PI / 2)) });
  // cyclo: driver in front, hooded passenger box behind, facing local +z
  const cyc = mk([
    wheel(T, 0, 0.34, 0.85, 0.34),
    { g: box(T, 0.08, 0.08, 1.5), c: 0x8a5a33, m: M(T, 0, 0.5, 0.2) },
    { g: box(T, 0.5, 0.3, 0.5), c: 0xc9a23a, m: M(T, 0, 0.62, -0.7) },      // passenger bench
    { g: box(T, 0.95, 0.5, 1.05), c: 0x2e7d8f, m: M(T, 0, 0.5, -0.75) },    // cabin
    { g: box(T, 1.0, 0.07, 0.95), c: 0xd95a3a, m: M(T, 0, 1.42, -0.75) },   // hood
    { g: box(T, 0.06, 0.75, 0.06), c: 0x5a5a5a, m: M(T, -0.44, 1.05, -0.32) },
    { g: box(T, 0.06, 0.75, 0.06), c: 0x5a5a5a, m: M(T, 0.44, 1.05, -0.32) },
    { g: cyl(T, 0.15, 0.19, 0.55, 8), c: 0x4361ee, m: M(T, 0, 1.0, 0.42) }, // driver torso
    { g: sph(T, 0.11, 7, 6), c: 0xe8b48c, m: M(T, 0, 1.4, 0.42) },
    { g: sph(T, 0.13, 7, 5), c: 0x3a3a42, m: M(T, 0, 1.47, 0.4, 0, 1, 0.7, 1) },  // hair
    { g: box(T, 0.5, 0.05, 0.05), c: 0x8a8a8a, m: M(T, 0, 1.02, 0.68) },    // handlebar
  ]);
  // bus: green body, yellow stripe, dark window band, four wheels
  const bus = mk([
    { g: box(T, 2.35, 2.3, 7.6), c: 0x3a8a5a, m: M(T, 0, 1.6, 0) },
    { g: box(T, 2.41, 0.45, 7.62), c: 0xf2c94c, m: M(T, 0, 1.15, 0) },
    { g: box(T, 2.43, 0.8, 6.2), c: 0x2a3a4a, m: M(T, 0, 2.15, -0.2) },
    { g: box(T, 2.2, 0.22, 7.2), c: 0xd8d8d0, m: M(T, 0, 2.85, 0) },
    { g: box(T, 2.3, 0.9, 0.1), c: 0x2a3a4a, m: M(T, 0, 2.1, 3.78) },       // windscreen
    { g: box(T, 0.5, 0.25, 0.1), c: 0xffe9a8, m: M(T, -0.7, 0.85, 3.82) },
    { g: box(T, 0.5, 0.25, 0.1), c: 0xffe9a8, m: M(T, 0.7, 0.85, 3.82) },
    wheel(T, -1.1, 0.45, 2.3, 0.45), wheel(T, 1.1, 0.45, 2.3, 0.45),
    wheel(T, -1.1, 0.45, -2.3, 0.45), wheel(T, 1.1, 0.45, -2.3, 0.45),
  ]);
  st.extra = [{ g: cyc, spd: 6.5, dir: 1 }, { g: bus, spd: 8.5, dir: -1 }];
  return st.extra;
}

// ---------------------------------------------------------------- dust / confetti / flashes
export function makeFx(st, K) {
  const T = K.THREE, scene = K.ctx.scene;
  const mk = (n, mat, colors) => {
    const geo = new T.BufferGeometry();
    const pos = new Float32Array(n * 3).fill(-999);
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    if (colors) {
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const c = new T.Color(colors[i % colors.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
    }
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts); st.mine.push(pts);
    return { pts, pos, vel: new Float32Array(n * 3), life: new Float32Array(n), n, cursor: 0 };
  };
  st.dust = mk(96, new T.PointsMaterial({ color: 0xb59a7a, size: 0.5, transparent: true, opacity: 0.4, depthWrite: false }));
  st.conf = mk(150, new T.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }),
    [0xf01f30, 0x18c94a, 0xffd23e, 0x4361ee, 0xf072b6, 0xffffff]);
  st.flashFx = mk(10, new T.PointsMaterial({ color: 0xffffff, size: 1.3, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
}
function spawn(fx, x, y, z, vx, vy, vz, life) {
  const i = fx.cursor; fx.cursor = (fx.cursor + 1) % fx.n;
  fx.pos[i * 3] = x; fx.pos[i * 3 + 1] = y; fx.pos[i * 3 + 2] = z;
  fx.vel[i * 3] = vx; fx.vel[i * 3 + 1] = vy; fx.vel[i * 3 + 2] = vz;
  fx.life[i] = life;
}
function drift(fx, h, grav, flutter) {
  let any = false;
  for (let i = 0; i < fx.n; i++) {
    if (fx.life[i] <= 0) continue;
    any = true;
    fx.life[i] -= h;
    fx.vel[i * 3 + 1] += grav * h;
    fx.pos[i * 3] += (fx.vel[i * 3] + (flutter ? Math.sin(fx.life[i] * 9 + i) * 0.5 : 0)) * h;
    fx.pos[i * 3 + 1] += fx.vel[i * 3 + 1] * h;
    fx.pos[i * 3 + 2] += fx.vel[i * 3 + 2] * h;
    if (fx.life[i] <= 0) { fx.pos[i * 3 + 1] = -999; }
  }
  if (any) fx.pts.geometry.attributes.position.needsUpdate = true;
}
export function stepFx(st, K, h) {
  if (!st.dust) return;
  st.time += 0; // (time is advanced by tro_dendo)
  // dust kicked up behind every live stream bike
  for (const q of st.live || []) {
    if (Math.random() > h * 9) continue;
    const g = q.g, ry = g.rotation.y;
    spawn(st.dust,
      g.position.x - Math.sin(ry) * 0.9 + (Math.random() - 0.5) * 0.5, g.position.y + 0.12,
      g.position.z - Math.cos(ry) * 0.9 + (Math.random() - 0.5) * 0.5,
      -Math.sin(ry) * 1.2, 0.5 + Math.random() * 0.5, -Math.cos(ry) * 1.2, 0.8 + Math.random() * 0.4);
  }
  drift(st.dust, h, -0.4, false);
  drift(st.conf, h, -2.1, true);
  // camera flashes keep popping while the celebration runs
  if (st.celeb && st.tourB && st.tourB.length) {
    st.flashT = (st.flashT || 0) - h;
    if (st.flashT <= 0) {
      st.flashT = 0.25 + Math.random() * 0.4;
      const tb = st.tourB[(Math.random() * st.tourB.length) | 0];
      const v = st.v3 || (st.v3 = new K.THREE.Vector3());
      tb.p.g.getWorldPosition(v);
      spawn(st.flashFx, v.x + (Math.random() - 0.5), st.y + 1.5 + Math.random() * 0.4, v.z + (Math.random() - 0.5), 0, 0, 0, 0.11);
    }
  }
  drift(st.flashFx, h, 0, false);
}
export function celebrate(st, K) {
  if (st.celeb) return;
  st.celeb = true;
  const T = K.THREE, s = K.ctx.player.state;
  for (let i = 0; i < st.conf.n; i++) {
    const a = Math.random() * 6.28, r = Math.random() * 3.2;
    spawn(st.conf,
      s.x + Math.cos(a) * r, st.y + 0.8 + Math.random() * 2.2, s.z + Math.sin(a) * r,
      (Math.random() - 0.5) * 1.6, 1.2 + Math.random() * 2.2, (Math.random() - 0.5) * 1.6,
      2.6 + Math.random() * 1.2);
  }
  st.conf.pts.geometry.attributes.position.needsUpdate = true;
  st.flashT = 0;
}

// ---------------------------------------------------------------- camera-corridor occluders
// The mission camera looks down the crossing; tall instanced props (tree trunks, lamp
// poles) standing in the corridor get zero-scaled, together with their canopies/heads
// (same x,z). end() puts every saved matrix back.
export function occludeScan(st, K) {
  const T = K.THREE, saved = [], hooks = new Map();
  const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
  const Z = new T.Matrix4().makeScale(0, 0, 0);
  const hide = (mesh, i) => {
    mesh.getMatrixAt(i, m);
    saved.push({ mesh, i, m: m.clone() });
    m.makeScale(0, 0, 0);
    mesh.setMatrixAt(i, m);
    mesh.instanceMatrix.needsUpdate = true;
    if (!hooks.has(mesh)) {
      // city LOD/trim passes rewrite instance matrices between the mission tick and the
      // render, undoing the zero above; re-zero every hidden slot at render time instead
      const prev = mesh.onBeforeRender;
      hooks.set(mesh, prev);
      mesh.onBeforeRender = function (r, sc, cam, geo, mat, grp) {
        for (const sv of saved) if (sv.i >= 0 && sv.mesh === this) { sv.mesh.setMatrixAt(sv.i, Z); sv.mesh.instanceMatrix.needsUpdate = true; }
        if (prev) prev.call(this, r, sc, cam, geo, mat, grp);
      };
    }
  };
  const inCor = (p) => {
    const dx = p.x - st.L.x, dz = p.z - st.L.z;
    const t = dx * st.D.x + dz * st.D.z, lat = dx * st.W.x + dz * st.W.z;
    // stop before the café/benches at t>284: those are backdrop, not blockers (VIEC r2 item 2)
    return t > 246 && t < 284 && Math.abs(lat) < 13 && p.y > st.y - 3 && p.y < st.y + 20;
  };
  // pass 1: tall thin instanced props (tree trunks, lamp poles) inside the corridor.
  // Heights live in the geometry (makeInst scales uniformly), so measure the bbox.
  const cand = [], meshes = [];
  K.ctx.scene.traverse((o) => { if (o.isInstancedMesh) meshes.push(o); });
  for (const o of meshes) {
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox;
    const hgt = bb.max.y - bb.min.y, wid = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    // named dressing props (trees carry their canopy in the same geometry, so the
    // bbox is wide) are candidates by name; unnamed ones still need the thin-slab test
    const isProp = /tree|lamp/.test(o.name || '');
    if (!isProp && (hgt < 2.5 || wid > 1.6)) continue;
    // instance matrices are LOCAL to the mesh; cell-split dressing (LI.treeT#…) sits
    // at its cell origin, so compare world positions against the corridor
    o.updateWorldMatrix(true, false);
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); m.decompose(p, q, s);
      // named props (tree, lamp head, pole) count at any height: the lamp head alone
      // is short but still blocks the view; unnamed ones still need the thin-slab test
      if (inCor(p) && (isProp || (hgt * s.y > 2.5 && wid * s.x < 1.6))) cand.push({ x: p.x, z: p.z });
    }
  }
  // pass 2: hide the candidates plus anything sharing their footprint (canopies, lamp heads)
  for (const o of meshes) {
    o.updateWorldMatrix(true, false);
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); m.decompose(p, q, s);
      if (!inCor(p)) continue;
      for (const c of cand) if (Math.hypot(p.x - c.x, p.z - c.z) < 2.6) { hide(o, i); break; }
    }
  }
  // plain (non-instanced) dressing meshes in the corridor: city trunks and poles carry
  // no name, so judge by footprint — tall, narrow or bushy, rooted at ground level
  const w = new T.Vector3(), wb = new T.Box3();
  K.ctx.scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;  // people never pop
    // the mission keeps its groups in st.mine but the bodies/flag are their children,
    // so walk up: anything mission-owned stays visible
    for (let a = o; a; a = a.parent) if (st.mine.indexOf(a) >= 0) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    o.updateWorldMatrix(true, false);
    wb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    const wide = Math.max(wb.max.x - wb.min.x, wb.max.z - wb.min.z);
    if (wide > 4) return;                                       // buildings stay
    wb.getCenter(w);
    if (!inCor(w)) return;
    // trunks and poles are thin; lamp heads and canopies sit high even when short
    const thin = wide <= 1.6, tall = wb.max.y - wb.min.y >= 2.5, high = wb.max.y > st.y + 2;
    if (!thin && !tall && !high) return;                        // low clutter stays
    saved.push({ mesh: o, i: -1, m: null, vis: o.visible });
    o.visible = false;
  });
  st.occluded = saved; st.occlHooks = hooks;
}
export function restoreOccluders(st) {
  for (const [mesh, prev] of st.occlHooks || []) mesh.onBeforeRender = prev;
  for (const sv of st.occluded || []) {
    if (sv.i < 0) { sv.mesh.visible = sv.vis; continue; }
    sv.mesh.setMatrixAt(sv.i, sv.m); sv.mesh.instanceMatrix.needsUpdate = true;
  }
  st.occluded = []; st.occlHooks = null;
}
// qr03_stalls.js — QR03 (WAVE 45): Đồng Xuân market wholesale frontage.
// Real facts (in-tree OSM-derived data, decoded 2026-12-12 from the task tree):
//  * landmarks.json items.dongXuan ring (23 pts, rounded here) = the market
//    footprint x[-372,-267] z[-1078,-978]. Its south sliver (z>-1000) lies in
//    tile "-1,-2"; this module gates on "-1,-3" only and leaves that sliver
//    prop-free on purpose (no geometry crosses the tile boundary).
//  * tile t_-1_-3 roads (nameless in tile JSON, matched by anchors below):
//    - the north frontage SERVICE lane w 4.0 (-390,-1042)->(-242,-1104)
//      hugging the ring (min dist 4.5 m) — the wholesale stall row lives here;
//    - Phố Hàng Khoai = residential w 6.6 (-255,-1121)->(-400,-1048)
//      (streets.json decode: (-476,-994)->(-391,-1053.5)->(-255.5,-1120.5)
//      ->(-140.5,-1181.5), 385 m; the tile road is its 135 m middle segment);
//    - Ngõ Hàng Khoai 1/2 service w 4.0 mouths on the street at
//      (-353.5,-1072.5) and (-336,-1081), running AWAY from the market side;
//    - entrance steps w 1.2: east (-267,-1032)->(-260,-1016),
//      south (-287,-1079)->(-281,-1065).
//  * Real Đồng Xuân is Hanoi's big wholesale market: low wooden sạp (stall
//    tables) in rows with crates/baskets/sacks of dry goods, tarpaulin
//    awnings (blue/green/tan), two-wheeled push carts (xe đẩy) on the
//    pavement and sack stacks (bao tải) at entrances and alley mouths.
//    Generic Vietnamese words only — no brands, no real people.
// Budget: 4 merged vertex-coloured meshes (qr03-sap tables / qr03-hang goods /
// qr03-che tarps / qr03-xe carts) = 4 draw calls <= 6. NO colliders (ps09 /
// pw02 / pu06 tile-module precedent: additive meshes only). All prop footprints
// are guarded: tile bounds, every tile-road carriageway, every building ring,
// the market ring, prop-prop spacing; rejected candidates are SKIPPED and
// counted (window.__qr03.rej). Placement comes from the tile JSON matched
// against the documented anchors — if the data drifts, anchors miss and the
// module returns [] (fail-safe; the node unit test catches that).
// Deterministic: FNV-1a seed of the tile key drives every jitter.
const TILE = 500;
const KEY_I = -1, KEY_J = -3; // tile "-1,-3" = x[-500,0] z[-1500,-1000]

// market ring: landmarks.json items.dongXuan.ring, integer-rounded (guards only)
const RING = [[-295, -1072], [-290, -1061], [-288, -1056], [-278, -1034],
  [-276, -1028], [-270, -1015], [-268, -1012], [-267, -1008], [-324, -983],
  [-336, -978], [-338, -982], [-340, -986], [-348, -982], [-352, -992],
  [-360, -1009], [-368, -1028], [-372, -1037], [-365, -1040], [-367, -1044],
  [-368, -1047], [-298, -1078], [-297, -1075], [-295, -1072]];

// anchor endpoints (see header) used to find the real roads inside data.roads
const AN = {
  lane: { a: [-390, -1042], b: [-242, -1104], w: 4.0, cls: 'service' },
  street: { a: [-255, -1121], b: [-400, -1048], w: 6.6, cls: 'residential' },
  alley1: { a: [-368, -1143], b: [-354, -1072], w: 4.0, cls: 'service' },
  alley2: { a: [-336, -1081], b: [-350, -1187], w: 4.0, cls: 'service' },
  stepE: { a: [-267, -1032], b: [-260, -1016], w: 1.2, cls: 'steps' },
  stepS: { a: [-287, -1079], b: [-281, -1065], w: 1.2, cls: 'steps' },
};

// half-width ACROSS the nearest road per kind (stall tables are yawed along
// the lane, so only their 1.1 m depth faces the carriageway; carts get their
// worst-case half-diagonal because their yaw is randomised)
const R_PROP = { stall: 0.62, cart: 0.9, stack: 0.45, tarp: 0.35 };
const RING_C = [RING.reduce((s, p) => s + p[0], 0) / RING.length,
  RING.reduce((s, p) => s + p[1], 0) / RING.length];

// ---------- small geometry helpers (pure, no THREE) ----------
function segD2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2));
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  return qx * qx + qz * qz;
}
function polyD(p, pts) {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++)
    best = Math.min(best, segD2(p[0], p[1], pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]));
  if (pts.length === 1) best = segD2(p[0], p[1], pts[0][0], pts[0][1], pts[0][0], pts[0][1]);
  return Math.sqrt(best);
}
function pip(p, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function seedOf(key) {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
function rngOf(seed) {
  let s = seed || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
// point at arc-length s along a polyline
function pointAt(pts, s) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    if (s <= L || i === pts.length - 2) {
      const t = L ? Math.min(1, s / L) : 0;
      return { p: [ax + (bx - ax) * t, az + (bz - az) * t], d: [(bx - ax) / (L || 1), (bz - az) / (L || 1)] };
    }
    s -= L;
  }
  return { p: pts[0], d: [1, 0] };
}
function polyLen(pts) {
  let L = 0;
  for (let i = 0; i + 1 < pts.length; i++) L += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  return L;
}
// closest point on a polyline + its direction (for "street direction at a mouth")
function dirAt(pts, p) {
  let best = null, bd = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / L2));
    const d2 = segD2(p[0], p[1], ax, az, bx, bz);
    if (d2 < bd) { bd = d2; best = { p: [ax + dx * t, az + dz * t], d: [dx / Math.sqrt(L2), dz / Math.sqrt(L2)] }; }
  }
  return best;
}
// find the tile road matching an anchor (endpoint proximity + width + class)
function matchRoad(roads, an) {
  let best = null, bs = 6; // 6 m anchor tolerance
  for (const rd of roads || []) {
    if (!rd.pts || rd.pts.length < 2) continue;
    if (an.cls && rd.cls && rd.cls !== an.cls) continue;
    if (an.w && rd.width && Math.abs(rd.width - an.w) > 0.6) continue;
    const s = Math.max(polyD(an.a, rd.pts), polyD(an.b, rd.pts));
    if (s < bs) { bs = s; best = rd; }
  }
  return best;
}

// ---------- placement plan (pure data; unit-tested) ----------
// items: {k:'stall'|'cart'|'stack'|'tarp', x, z, yaw, z:zone}
export function qr03Plan(roads, buildings, key) {
  const rng = rngOf(seedOf(String(key)));
  const items = [];
  const rej = { road: 0, bld: 0, ring: 0, bound: 0, space: 0 };
  const lane = matchRoad(roads, AN.lane);
  const street = matchRoad(roads, AN.street);
  const al1 = matchRoad(roads, AN.alley1);
  const al2 = matchRoad(roads, AN.alley2);
  const stE = matchRoad(roads, AN.stepE);
  const stS = matchRoad(roads, AN.stepS);

  function ok(k, x, z) {
    const r = R_PROP[k];
    if (x < KEY_I * TILE + 1.5 || x > (KEY_I + 1) * TILE - 1.5 ||
      z < KEY_J * TILE + 1.5 || z > (KEY_J + 1) * TILE - 1.5) { rej.bound++; return false; }
    for (const rd of roads || []) {
      const w = (rd.width || 5) / 2;
      if (polyD([x, z], rd.pts) < w + r + 0.15) { rej.road++; return false; }
    }
    if (pip([x, z], RING) || polyD([x, z], RING) < r + 0.3) { rej.ring++; return false; }
    for (const b of buildings || []) {
      const ring = b.ring;
      if (!ring || ring.length < 3) continue;
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const p of ring) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
      if (x < x0 - 3 || x > x1 + 3 || z < z0 - 3 || z > z1 + 3) continue;
      if (pip([x, z], ring) || polyD([x, z], ring) < 0.35) { rej.bld++; return false; }
    }
    if (k !== 'tarp') for (const it of items) {
      if (it.k === 'tarp') continue;
      if (Math.hypot(it.x - x, it.z - z) < 1.7) { rej.space++; return false; }
    }
    return true;
  }
  function add(k, x, z, yaw, zone) {
    if (!ok(k, x, z)) return false;
    items.push({ k, x, z, yaw, zone });
    return true;
  }

  // Z1: stall row along the north frontage lane, ring side, 6.5 m pitch,
  // every 4th slot left empty (shop doorways); tarps over ~half the stalls.
  if (lane) {
    const pts = lane.pts, L = polyLen(pts);
    const mid = pointAt(pts, L / 2);
    const nx = -mid.d[1], nz = mid.d[0];
    const side = (RING_C[0] - mid.p[0]) * nx + (RING_C[1] - mid.p[1]) * nz > 0 ? 1 : -1;
    let i = 0;
    for (let s = 9; s <= L - 9; s += 6.5, i++) {
      const { p, d } = pointAt(pts, s);
      const x = p[0] + nx * side * 2.95, z = p[1] + nz * side * 2.95;
      const yaw = Math.atan2(d[1], d[0]);
      if (i % 4 === 2) continue; // doorway gap
      if (add('stall', x, z, yaw, 'lane')) {
        if (rng() < 0.55) add('tarp', x, z, yaw, 'lane');
      }
    }
    // a couple of push carts parked between street and lane (wide pavement)
    for (const s of [L * 0.18, L * 0.55, L * 0.86]) {
      const { p, d } = pointAt(pts, s);
      add('cart', p[0] - nx * side * 5.6 + (rng() - 0.5), p[1] - nz * side * 5.6 + (rng() - 0.5),
        Math.atan2(d[1], d[0]) + (rng() - 0.5) * 0.5, 'lane');
    }
    // sack stacks: both ends of the stall row plus two on the far side (goods
    // waiting); several attempts because ends sit near junction buildings
    for (const [s, off, along] of [[L * 0.04, 2.7, 1.2], [L * 0.13, 2.7, -1.0],
      [L * 0.5, -3.4, 0], [L * 0.87, -3.4, 0.8], [L * 0.96, 2.7, -1.2]]) {
      const { p, d } = pointAt(pts, s);
      add('stack', p[0] + nx * side * off + d[0] * along, p[1] + nz * side * off + d[1] * along,
        0.4 * Math.sign(along || 1), 'lane');
    }
  }
  // Z2: cart row on the street pavement, market side, 13 m pitch (deterministic
  // alternating offset/jitter so the row never collapses on bad luck)
  if (street) {
    const pts = street.pts, L = polyLen(pts);
    const mid = pointAt(pts, L / 2);
    const nx = -mid.d[1], nz = mid.d[0];
    const side = (RING_C[0] - mid.p[0]) * nx + (RING_C[1] - mid.p[1]) * nz > 0 ? 1 : -1;
    for (let s = 10, i = 0; s <= L - 10; s += 13, i++) {
      const { p, d } = pointAt(pts, s);
      const off = 6.3 + (i % 2) * 1.1, jit = ((i % 3) - 1) * 0.8;
      add('cart', p[0] + nx * side * off + d[0] * jit, p[1] + nz * side * off + d[1] * jit,
        Math.atan2(d[1], d[0]) + ((i % 3) - 1) * 0.25, 'street');
    }
  }
  // Z3: east entrance — deterministic fan around the step midpoint, yawed
  // tangentially (facing the entrance); guards keep the clear pavement slots
  if (stE) {
    const m = [(stE.pts[0][0] + stE.pts[stE.pts.length - 1][0]) / 2,
      (stE.pts[0][1] + stE.pts[stE.pts.length - 1][1]) / 2];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.35, r = 3.0 + (i % 3) * 1.6;
      const k = i < 3 ? 'stall' : i < 5 ? 'cart' : i < 7 ? 'stack' : 'tarp';
      add(k, m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r, a + Math.PI / 2 + (i % 2) * 0.4, 'east');
    }
  }
  // Z4: south gate cluster (steps + footway corner), same fan scheme
  if (stS) {
    const m = [(stS.pts[0][0] + stS.pts[stS.pts.length - 1][0]) / 2,
      (stS.pts[0][1] + stS.pts[stS.pts.length - 1][1]) / 2];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.8, r = 2.8 + (i % 3) * 1.5;
      const k = i < 3 ? 'stall' : i < 5 ? 'stack' : i < 7 ? 'cart' : 'tarp';
      add(k, m[0] + Math.cos(a) * r, m[1] + Math.sin(a) * r, a + Math.PI / 2 + (i % 2) * 0.4, 'south');
    }
  }
  // Z5: alley mouths (Ngõ Hàng Khoai 1/2). Mouth = the end nearer the market
  // centroid. The alley axis runs ~75° to the street, so the street NORMAL is
  // nearly parallel to the alley — offsetting along it stays inside the alley
  // corridor. Candidates therefore step ALONG THE STREET TANGENT away from the
  // mouth and out onto the pavement (t·a + n·b); guards have the final say.
  for (const al of [al1, al2]) {
    if (!al) continue;
    const p0 = al.pts[0], p1 = al.pts[al.pts.length - 1];
    const d0 = Math.hypot(p0[0] - RING_C[0], p0[1] - RING_C[1]);
    const d1 = Math.hypot(p1[0] - RING_C[0], p1[1] - RING_C[1]);
    const mouth = d0 < d1 ? p0 : p1, other = d0 < d1 ? p1 : p0;
    const q = street ? dirAt(street.pts, mouth) : null;
    const tx = q ? q.d[0] : 1, tz = q ? q.d[1] : 0;                          // street dir at mouth
    const nx = -tz, nz = tx;                                                 // street normal
    const kinds = ['stall', 'cart', 'stack'];
    let ci = 0;
    for (const sa of [1, -1]) for (const a of [3.5, 5.5]) for (const sb of [1, -1]) for (const b of [5.2, 7.0]) {
      const k = kinds[ci % 3]; ci++;
      add(k, mouth[0] + tx * sa * a + nx * sb * b, mouth[1] + tz * sa * a + nz * sb * b,
        Math.atan2(tz, tx) + (ci % 2 ? 0.3 : -0.3), 'alley');
    }
  }
  return { items, rej, matched: { lane: !!lane, street: !!street, al1: !!al1, al2: !!al2, stE: !!stE, stS: !!stS } };
}

// ---------- geometry builders (vertex-colour parts, ps09 bake convention) ----------
const W1 = 0x8a6a3c, W2 = 0x6b4a2f;               // stall wood
const DARK = 0x2f3438, METAL = 0x3a3f44, TYRE = 0x26292c;
const CRATE = 0xa8873c, BASKET = 0xc2a05a;
const SACKS = [0xb9a888, 0xa99878, 0x8e99a8];      // bao tải: tan / dust / grey-blue
const TARPS = [0x2a5fa8, 0x2e7d5b, 0xb39a6a, 0x8f3b2e]; // tarpaulin: blue/green/tan/rust
const ROLLS = [0xc0392b, 0x2a5fa8, 0xe8b23a, 0x2e7d5b, 0x9a6ab8]; // fabric rolls

let MAT = null; // module-cached (ps09 convention)

function bake(THREE, parts, name) {
  if (!parts.length) return null;
  let n = 0;
  for (const p of parts) { const g = p.g.index ? p.g.toNonIndexed() : p.g; n += g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    const cnt = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    const cr = Math.pow(((p.col >> 16) & 255) / 255, 2.2); // sRGB -> linear (in-tree census)
    const cg = Math.pow(((p.col >> 8) & 255) / 255, 2.2);
    const cb = Math.pow((p.col & 255) / 255, 2.2);
    for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = cr; col[(o + i) * 3 + 1] = cg; col[(o + i) * 3 + 2] = cb; }
    o += cnt;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const na = geo.attributes.normal.array; // renormalise scaled sacks
  for (let i = 0; i < na.length; i += 3) {
    const l = Math.hypot(na[i], na[i + 1], na[i + 2]) || 1;
    na[i] /= l; na[i + 1] /= l; na[i + 2] /= l;
  }
  geo.computeBoundingSphere();
  if (!MAT) MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// place a part: local translate already baked in; yaw about Y, then world move
function P(g, x, z, yaw, col) {
  if (yaw) g.rotateY(yaw);
  g.translate(x, 0, z);
  return { g, col };
}
function goodsParts(THREE, rnd, it, out, lx0, lx1, ly) {
  // 2-3 items of dry goods on a table top (or on a cart bed)
  const n = 2 + ((rnd() * 2) | 0);
  for (let i = 0; i < n; i++) {
    const lx = lx0 + rnd() * (lx1 - lx0), lz = (rnd() - 0.5) * 0.5;
    const t = rnd();
    if (t < 0.4) { // crate
      const g = new THREE.BoxGeometry(0.42, 0.3, 0.32);
      g.translate(lx, ly + 0.15, lz);
      out.push(P(g, it.x, it.z, it.yaw, CRATE));
    } else if (t < 0.7) { // basket
      const g = new THREE.CylinderGeometry(0.2, 0.16, 0.24, 8);
      g.translate(lx, ly + 0.12, lz);
      out.push(P(g, it.x, it.z, it.yaw, BASKET));
    } else { // sack
      const g = new THREE.IcosahedronGeometry(0.26, 0);
      g.scale(1.3, 0.8, 1.05);
      g.rotateY(rnd() * Math.PI);
      g.translate(lx, ly + 0.2, lz);
      out.push(P(g, it.x, it.z, it.yaw, SACKS[(rnd() * SACKS.length) | 0]));
    }
  }
}

function buildStall(THREE, it, rnd, sap, hang) {
  const add = (g, lx, ly, lz, col) => { g.translate(lx, ly, lz); sap.push(P(g, it.x, it.z, it.yaw, col)); };
  add(new THREE.BoxGeometry(2.2, 0.06, 1.1), 0, 0.76, 0, W1);            // top
  for (const sx of [-1.0, 1.0]) for (const sz of [-0.45, 0.45])
    add(new THREE.BoxGeometry(0.07, 0.73, 0.07), sx, 0.365, sz, W2);     // legs
  add(new THREE.BoxGeometry(2.2, 0.32, 0.04), 0, 0.56, 0.53, W2);        // front skirt
  add(new THREE.BoxGeometry(0.04, 0.3, 1.0), -1.08, 0.57, 0, W2);        // ends
  add(new THREE.BoxGeometry(0.04, 0.3, 1.0), 1.08, 0.57, 0, W2);
  goodsParts(THREE, rnd, it, hang, -0.75, 0.75, 0.79);
}

function buildTarp(THREE, it, rnd, che) {
  const col = TARPS[(rnd() * TARPS.length) | 0];
  for (const sx of [-1.25, 1.25]) {
    const g = new THREE.CylinderGeometry(0.035, 0.045, 2.45, 5);
    g.translate(sx, 1.225, -0.55);
    che.push(P(g, it.x, it.z, it.yaw, DARK));
  }
  const sh = new THREE.BoxGeometry(2.8, 0.03, 1.9);
  sh.rotateX(0.18);
  sh.translate(0, 2.3, 0.05);
  che.push(P(sh, it.x, it.z, it.yaw, col));
  const v = new THREE.BoxGeometry(2.8, 0.22, 0.03);
  v.translate(0, 2.14, 0.98);
  che.push(P(v, it.x, it.z, it.yaw, col));
}

function buildCart(THREE, it, rnd, xe) {
  const add = (g, lx, ly, lz, col) => { g.translate(lx, ly, lz); xe.push(P(g, it.x, it.z, it.yaw, col)); };
  add(new THREE.BoxGeometry(1.55, 0.07, 0.85), 0, 0.62, 0, W1);           // bed
  add(new THREE.BoxGeometry(1.55, 0.18, 0.04), 0, 0.74, 0.42, W2);        // bed sides
  add(new THREE.BoxGeometry(1.55, 0.18, 0.04), 0, 0.74, -0.42, W2);
  const ax = new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5);
  ax.rotateX(Math.PI / 2);
  add(ax, 0, 0.33, 0, DARK);                                              // axle
  for (const sz of [-0.48, 0.48]) {
    const w = new THREE.CylinderGeometry(0.33, 0.33, 0.05, 10);
    w.rotateX(Math.PI / 2);
    add(w, 0, 0.33, sz, TYRE);                                             // wheels
  }
  for (const sz of [-0.33, 0.33]) {
    const h = new THREE.BoxGeometry(1.0, 0.05, 0.05);
    h.rotateZ(0.45);
    add(h, -0.95, 0.85, sz, W2);                                           // handles
  }
  goodsParts(THREE, rnd, it, xe, -0.5, 0.5, 0.66);                         // load on bed
}

function buildStack(THREE, it, rnd, hang) {
  const n = 4 + ((rnd() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const up = i >= n - 2; // top layer
    const a = rnd() * Math.PI * 2, r = up ? 0.18 : 0.34;
    const g = new THREE.IcosahedronGeometry(0.3, 0);
    g.scale(1.35, 0.8, 1.05);
    g.rotateY(rnd() * Math.PI);
    g.translate(Math.cos(a) * r, up ? 0.62 : 0.24, Math.sin(a) * r);
    hang.push(P(g, it.x, it.z, it.yaw, SACKS[(rnd() * SACKS.length) | 0]));
  }
  if (rnd() < 0.4) { // one crate on top
    const g = new THREE.BoxGeometry(0.42, 0.3, 0.32);
    g.rotateY(rnd());
    g.translate(0, 0.86, 0);
    hang.push(P(g, it.x, it.z, it.yaw, CRATE));
  }
}

// ---------- entry point (tile-gated, ps09 pattern) ----------
export function qr03Dongxuan(THREE, data, key) {
  const K = String(key || '');
  const pr = K.split(',').map(Number);
  if (pr.length !== 2 || pr[0] !== KEY_I || pr[1] !== KEY_J) return [];
  if (!data || !Array.isArray(data.roads)) return [];
  const plan = qr03Plan(data.roads, data.buildings, K);
  if (!plan.matched.lane && !plan.matched.street) return []; // data drifted: fail safe
  const rnd = rngOf((seedOf(K) ^ 0x9e3779b9) >>> 0);
  const sap = [], hang = [], che = [], xe = [];
  let stalls = 0, carts = 0, tarps = 0, stacks = 0;
  for (const it of plan.items) {
    if (it.k === 'stall') { stalls++; buildStall(THREE, it, rnd, sap, hang); }
    else if (it.k === 'tarp') { tarps++; buildTarp(THREE, it, rnd, che); }
    else if (it.k === 'cart') { carts++; buildCart(THREE, it, rnd, xe); }
    else { stacks++; buildStack(THREE, it, rnd, hang); }
  }
  const meshes = [];
  for (const [arr, name] of [[sap, 'qr03-sap'], [hang, 'qr03-hang'], [che, 'qr03-che'], [xe, 'qr03-xe']]) {
    const m = bake(THREE, arr, name);
    if (m) meshes.push(m);
  }
  let tris = 0;
  for (const m of meshes) tris += m.geometry.attributes.position.count / 3;
  try {
    if (typeof window !== 'undefined')
      window.__qr03 = { built: true, key: K, stalls, carts, tarps, stacks, rej: plan.rej, matched: plan.matched, tris, draws: meshes.length };
  } catch (e) { /* non-browser */ }
  return meshes;
}
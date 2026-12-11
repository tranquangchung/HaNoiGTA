// my_dinh_stadium.js — BACKLOG STRONG S03: Sân vận động Quốc gia Mỹ Đình
// (My Dinh National Stadium), hand-built for ?map=osm.
// Real OSM way W533838254 ("Sân vận động Quốc gia Mỹ Đình", 1 Đ. Lê Đức Thọ):
// extent 257.6 m (E-W) x 253.5 m (N-S), centre lon 105.7639272 lat 21.0204982
// -> world x=-9203.3 z=918.0 in the tools/osm/build.mjs equirectangular
// projection (origin Hoan Kiem 21.0288/105.8525, x=east, z=south+).
// ry=1.67 turns the local +Z front (main gate + flag plaza) back toward the
// city centre. Local space: origin = footprint centre, ground y=0, FRONT=+Z,
// Y up, metres. One vertex-coloured BufferGeometry, never throws.
// Structure: plaza plinth with front steps, 28-segment elliptical bowl
// (solid wall + glass concourse band + cornice), inward-sloping seat tiers
// over pitch + running track, white ring roof canopy, 4 corner floodlight
// masts, main gate with 3 arch openings, 3 flag poles, side entrance blocks.
export const META = {
  id: 'my_dinh_stadium',
  name: 'Sân vận động Quốc gia Mỹ Đình',
  x: -9203.3, z: 918.0, ry: 1.67,
  width: 257.6, depth: 253.5, height: 46,
};

// ---------------- palette + geometry writer (house_kit conventions) --------
const C = {
  conc: [0.62, 0.60, 0.56], concLt: [0.74, 0.72, 0.67], wall: [0.80, 0.78, 0.73],
  white: [0.87, 0.86, 0.82], trim: [0.91, 0.90, 0.86], glass: [0.16, 0.22, 0.28],
  seatB: [0.20, 0.38, 0.55], seatG: [0.22, 0.42, 0.28], pitch: [0.25, 0.48, 0.24],
  track: [0.60, 0.32, 0.22], iron: [0.55, 0.56, 0.58], dark: [0.12, 0.11, 0.10],
  red: [0.68, 0.16, 0.12], yellow: [0.85, 0.65, 0.13], lamp: [0.95, 0.93, 0.80],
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
const SEG = 28;
function ep(a, b, i) { const t = (i / SEG) * Math.PI * 2; return [a * Math.cos(t), b * Math.sin(t)]; }
// elliptical band between ring r1@y1 (lower) and r2@y2 (upper);
// mode: 'wall' radial normal, 'flat' up normal, 'seat' up+inward sloped normal
function ring(A, r1, y1, r2, y2, c, mode) {
  for (let i = 0; i < SEG; i++) {
    const tm = ((i + 0.5) / SEG) * Math.PI * 2, ct = Math.cos(tm), st = Math.sin(tm);
    const p1 = ep(r1[0], r1[1], i), p2 = ep(r1[0], r1[1], i + 1);
    const p3 = ep(r2[0], r2[1], i + 1), p4 = ep(r2[0], r2[1], i);
    const P1 = [p1[0], y1, p1[1]], P2 = [p2[0], y1, p2[1]], P3 = [p3[0], y2, p3[1]], P4 = [p4[0], y2, p4[1]];
    if (mode === 'flat') q(A, P1, P2, P3, P4, 0, 1, 0, c);
    else if (mode === 'seat') { const inv = 1 / Math.hypot(ct * 0.485, 0.874); q(A, P1, P2, P3, P4, -ct * 0.485 * inv, 0.874 * inv, -st * 0.485 * inv, c); }
    else q(A, P1, P2, P3, P4, ct, 0, st, c);
  }
}
function fan(A, a, b, y, c) {
  for (let i = 0; i < SEG; i++) {
    const p1 = ep(a, b, i), p2 = ep(a, b, i + 1);
    tri(A, [0, y, 0], [p1[0], y, p1[1]], [p2[0], y, p2[1]], 0, 1, 0, c);
  }
}
let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness:0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const A = acc();

    // plaza plinth + front steps (down to ground on +Z side)
    boxT(A, 0, 0, 0, 256, 1.1, 250, C.concLt);
    boxT(A, 0, 0, 127.0, 72, 0.36, 2.6, C.conc);
    boxT(A, 0, 0.36, 126.2, 72, 0.37, 2.6, C.conc);
    boxT(A, 0, 0.73, 125.4, 72, 0.37, 2.6, C.conc);

    // elliptical outer wall: solid base, glass concourse band, frieze, cornice
    ring(A, [104, 99], 1.1, [102.8, 97.8], 13.5, C.wall, 'wall');
    ring(A, [102.8, 97.8], 13.5, [102.4, 97.4], 18.5, C.glass, 'wall');
    ring(A, [102.4, 97.4], 18.5, [101.6, 96.6], 23.5, C.wall, 'wall');
    ring(A, [101.6, 96.6], 23.5, [101.2, 96.2], 25.0, C.trim, 'wall');
    ring(A, [101.2, 96.2], 25.0, [103.6, 98.6], 26.4, C.trim, 'wall');

    // white ring roof canopy: inner edge high, outer edge on the cornice
    ring(A, [74, 70], 31.0, [103.4, 98.7], 26.4, C.white, 'flat');
    ring(A, [74, 70], 29.8, [74, 70], 31.0, C.white, 'wall');       // inner fascia
    ring(A, [103.4, 98.7], 25.6, [103.4, 98.7], 26.4, C.white, 'wall'); // edge band

    // bowl interior: pitch, running track, three seat tiers + walkways
    fan(A, 52.5, 34, 1.18, C.pitch);
    ring(A, [58, 40], 1.15, [68, 50], 1.15, C.track, 'flat');
    ring(A, [68, 50], 1.5, [86, 68], 11.5, C.seatB, 'seat');
    ring(A, [86, 68], 11.5, [88.5, 70.5], 13.0, C.conc, 'flat');
    ring(A, [88.5, 70.5], 13.0, [96, 90], 18.5, C.seatB, 'seat');
    ring(A, [96, 90], 18.5, [97.5, 91.5], 19.8, C.conc, 'flat');
    ring(A, [97.5, 91.5], 19.8, [101, 95], 24.5, C.seatG, 'seat');
    ring(A, [101, 95], 24.5, [101.4, 95.4], 26.4, C.conc, 'wall');

    // 4 corner floodlight masts
    for (const [mx, mz] of [[86, 82], [-86, 82], [86, -82], [-86, -82]]) {
      const s = mx > 0 ? -1 : 1;
      boxT(A, mx, 1.1, mz, 2.4, 42.0, 2.4, C.iron);
      boxT(A, mx, 43.1, mz, 6.5, 1.6, 3.2, C.dark);
      q(A, [mx + s * 3.25, 43.3, mz - 1.4], [mx + s * 3.25, 43.3, mz + 1.4],
        [mx + s * 3.25, 44.5, mz + 1.4], [mx + s * 3.25, 44.5, mz - 1.4], -s, 0, 0, C.lamp);
    }

    // main gate on +Z: white body, roof band, 3 dark arches, red sign band
    boxT(A, 0, 1.1, 112, 34, 7.0, 5.0, C.white);
    boxT(A, 0, 8.1, 112, 36.5, 0.9, 6.4, C.trim);
    for (const gx of [-11, 0, 11])
      q(A, [gx - 3.2, 1.1, 114.55], [gx + 3.2, 1.1, 114.55], [gx + 3.2, 5.6, 114.55], [gx - 3.2, 5.6, 114.55], 0, 0, 1, C.dark);
    q(A, [-14, 6.2, 114.55], [14, 6.2, 114.55], [14, 7.4, 114.55], [-14, 7.4, 114.55], 0, 0, 1, C.red);

    // 3 flag poles with red flags + yellow star block, in front of the gate
    for (const fx of [-9, 0, 9]) {
      boxT(A, fx, 1.1, 121, 0.35, 12.5, 0.35, C.iron);
      q(A, [fx + 0.17, 13.4, 121.2], [fx + 2.9, 12.95, 121.2], [fx + 2.9, 11.65, 121.2], [fx + 0.17, 12.1, 121.2], 0, 0, 1, C.red);
      q(A, [fx + 0.7, 12.8, 121.26], [fx + 1.4, 12.65, 121.26], [fx + 1.4, 12.05, 121.26], [fx + 0.7, 12.2, 121.26], 0, 0, 1, C.yellow);
    }

    // side entrance blocks on the +/-X flanks
    for (const sx of [-1, 1]) {
      boxT(A, sx * 110, 1.1, 0, 8, 5.5, 16, C.wall);
      q(A, [sx * 114.05, 1.1, -3], [sx * 114.05, 1.1, 3], [sx * 114.05, 4.2, 3], [sx * 114.05, 4.2, -3], sx, 0, 0, C.dark);
    }

    const geo = finish(THREE, A);
    const tris = geo.attributes.position.count / 3;
    let group = null;
    if (THREE.Mesh && THREE.Group) {
      group = new THREE.Group();
      group.name = META.id;
      group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
    }
    return { group, tris };
  } catch (e) { return null; }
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
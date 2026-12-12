// lakeside.js — Hoan Kiem (ho Guom) lakeside promenade along the real shore ring.
// Red-brick walk, stone benches, old-French 3-globe lamps, bins, low water-edge
// fence, a few sitting / jogging people (charlib when loaded, instanced figures
// otherwise). Everything Instanced or merged: ~8 draw calls total, no shadows
// except the lamp posts. API: buildLakeside(THREE, shoreRing) -> { group }.
// shoreRing: closed ring of [x, z] world metres (same shape as nav.water rings,
// water on the inside). Built via scenery.js into the osm global group.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/00_const.js';
import { getLib } from '../35_chars.js';
import { nightGlobes } from './night.js';

let T = null; // THREE, assigned in buildLakeside

// ---------- palette ----------
const C = {
  brick: 0x6e3423, brickAlt: 0x632e1f, curb: 0x8f8a7e, iron: 0x2f343a,
  lampBlack: 0x24272b, globe: 0xfff0c8, stone: 0x9d968a, stoneDk: 0x7d776b,
  binGreen: 0x33463a, skin: 0xd9a066, pants: 0x33404f, shirt: 0xffffff,
  // MP09: no-car zone signs — prohibition red + sign white (VN traffic-sign hues)
  signRed: 0xc8102e, signWhite: 0xf0ede2,
};

// ---------- vertex-coloured bucket -> one merged mesh ----------
const _rgb = {};
function rgb(hex) {
  return _rgb[hex] || (_rgb[hex] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2)));
}
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, ix = geo.index, c = rgb(hex);
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c[0], c[1], c[2]);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    return this;
  }
  get empty() { return !this.v; }
  mesh(mat, noCast) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new T.Mesh(g, mat);
    m.userData.noCast = !!noCast;
    return m;
  }
}
function bx(b, w, h, d, x, y, z, hex, ry = 0) {
  const g = new T.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  b.add(g, hex); g.dispose();
}
function cyl(b, rt, rb, h, seg, x, y, z, hex) {
  const g = new T.CylinderGeometry(rt, rb, h, seg);
  g.translate(x, y + h / 2, z);
  b.add(g, hex); g.dispose();
}
// slight per-instance brightness jitter so long brick runs do not read flat
function shade(hex, f) {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((hex >> 8) & 255) * f));
  const b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
}

// ---------- ring walker: arc-length position + outward normal ----------
function ringWalker(ring) {
  const segs = [];
  let P = 0, cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    if (L < 0.01) continue;
    segs.push({ ax: a[0], az: a[1], ux: dx / L, uz: dz / L, L, s0: P });
    P += L;
  }
  return {
    P, segs,
    at(s) {
      s = ((s % P) + P) % P;
      let sg = segs[0];
      for (const t of segs) if (s >= t.s0 && s < t.s0 + t.L) { sg = t; break; }
      const d = s - sg.s0;
      const x = sg.ax + sg.ux * d, z = sg.az + sg.uz * d;
      let nx = -sg.uz, nz = sg.ux;                       // perpendicular
      if (nx * (x - cx) + nz * (z - cz) < 0) { nx = -nx; nz = -nz; } // outward
      return { x, z, nx, nz, tx: sg.ux, tz: sg.uz };
    },
  };
}
// rotate so local +x lies along (ux, uz)  — box-length convention
const angX = (ux, uz) => Math.atan2(-uz, ux);
// rotate so local +z faces (dx, dz)
const angZ = (dx, dz) => Math.atan2(dx, dz);

// ---------- the promenade itself ----------
function makeMats() {
  return {
    vc: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }),
    lamp: new T.MeshStandardMaterial({ color: C.lampBlack, roughness: 0.45, metalness: 0.5 }),
    // globes were lit at a fixed 0.55 day and night; night.js now drives the
    // emissive from the city's nightU.winNight (off by day, warm after dark)
    globe: new T.MeshStandardMaterial({
      color: C.globe, emissive: 0xffe2a0, emissiveIntensity: 0.04, roughness: 0.4, metalness: 0,
    }),
    stone: new T.MeshStandardMaterial({ color: C.stone, roughness: 0.95, metalness: 0 }),
    bin: new T.MeshStandardMaterial({ color: C.binGreen, roughness: 0.7, metalness: 0.2 }),
    fig: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 }),
  };
}

// red-brick walk ribbon (off 2.6 .. 7.0 from the water) + granite curbs,
// low iron fence right at the water edge — all merged into 2 static meshes
function buildGround(ring, mats, rng) {
  const walk = new Bkt(), fence = new Bkt();
  const w = ringWalker(ring);
  let cx = 0, cz = 0;
  for (const p of ring) { cx += p[0]; cz += p[1]; }
  cx /= ring.length; cz /= ring.length;
  for (const sg of w.segs) {
    const mx = sg.ax + sg.ux * sg.L / 2, mz = sg.az + sg.uz * sg.L / 2;
    let nx = -sg.uz, nz = sg.ux;
    if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; } // outward
    const a = angX(sg.ux, sg.uz);
    // brick slab, per-segment tint jitter; narrow band 2.5..5.3 m off the water
    const g = new T.BoxGeometry(sg.L + 0.7, 0.12, 2.8);
    g.rotateY(a);
    g.translate(mx + nx * 3.9, 0.06, mz + nz * 3.9);
    walk.add(g, rng() < 0.5 ? shade(C.brick, 0.94 + rng() * 0.12) : shade(C.brickAlt, 0.96 + rng() * 0.08));
    g.dispose();
    // granite curb at the water edge (low, 0.15 m) + outer edge curb
    for (const [off, h] of [[2.35, 0.15], [5.45, 0.2]]) {
      const cg = new T.BoxGeometry(sg.L + 0.7, h, 0.3);
      cg.rotateY(a);
      cg.translate(mx + nx * off, h / 2, mz + nz * off);
      walk.add(cg, C.curb);
      cg.dispose();
    }
    // low stone revetment at the water edge (replaces most of the iron fence)
    const rev = new T.BoxGeometry(sg.L + 0.7, 0.35, 0.5);
    rev.rotateY(a);
    rev.translate(mx + nx * 1.15, 0.175, mz + nz * 1.15);
    walk.add(rev, C.stoneDk);
    rev.dispose();
    // iron fence only on gated scenic segments, 0.7 m over the revetment
    if (rng() < 0.3) {
      for (const [y, th] of [[0.5, 0.05], [0.62, 0.05]]) {
        const rg = new T.BoxGeometry(sg.L + 0.06, th, th);
        rg.rotateY(a);
        rg.translate(mx + nx * 1.15, y, mz + nz * 1.15);
        fence.add(rg, C.iron);
        rg.dispose();
      }
      for (let d = 1; d < sg.L; d += 2.7) {
        const px = sg.ax + sg.ux * d + nx * 1.15, pz = sg.az + sg.uz * d + nz * 1.15;
        const pg = new T.BoxGeometry(0.08, 0.35, 0.08);
        pg.translate(px, 0.525, pz);
        fence.add(pg, C.iron);
        pg.dispose();
      }
    }
  }
  const group = new T.Group();
  if (!walk.empty) group.add(walk.mesh(mats.vc, true));
  if (!fence.empty) group.add(fence.mesh(mats.vc, true));
  return group;
}

// ---------- instanced props ----------
// one InstancedMesh per prop kind; list entries are {x, z, r} (r = rotation.y)
function instProps(geo, mat, list, noCast, parent) {
  if (!list.length) return;
  const im = new T.InstancedMesh(geo, mat, list.length);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const pv = new T.Vector3(), sv = new T.Vector3(1, 1, 1), col = new T.Color();
  list.forEach((t, i) => {
    q.setFromAxisAngle(up, t.r);
    pv.set(t.x, t.y || 0, t.z);
    m4.compose(pv, q, sv);
    im.setMatrixAt(i, m4);
    if (t.hex !== undefined) im.setColorAt(i, col.setHex(t.hex));
  });
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.userData.noCast = !!noCast;
  // instance-aware bounds, else far-away rings get frustum-culled wrongly
  if (im.computeBoundingSphere) im.computeBoundingSphere();
  else im.frustumCulled = false;
  parent.add(im);
}

// lakeside lamp (ref: Hoan Kiem night photos): slim black post ~3.2 m with a
// single warm globe on top — not the old-French 3-globe crossbar
function lampGeos() {
  const b = new Bkt();
  cyl(b, 0.24, 0.32, 0.35, 8, 0, 0, 0, 0xffffff);        // base
  cyl(b, 0.12, 0.2, 0.5, 8, 0, 0.35, 0, 0xffffff);       // plinth
  cyl(b, 0.06, 0.1, 2.35, 8, 0, 0.85, 0, 0xffffff);      // shaft, top ~3.2
  cyl(b, 0.11, 0.11, 0.07, 8, 0, 3.16, 0, 0xffffff);     // collar
  const cone = new T.ConeGeometry(0.06, 0.28, 6);
  cone.translate(0, 3.66, 0);
  b.add(cone, 0xffffff); cone.dispose();                 // finial spike
  const gb = new Bkt();
  const s = new T.SphereGeometry(0.19, 10, 8);
  s.translate(0, 3.38, 0);
  gb.add(s, 0xffffff); s.dispose();                      // single warm globe
  return { body: b, globes: gb };
}

// stone bench, local +z faces the lake, backrest behind (outward)
function benchGeo() {
  const b = new Bkt();
  bx(b, 0.16, 0.36, 0.5, -0.72, 0, 0, C.stoneDk);        // legs
  bx(b, 0.16, 0.36, 0.5, 0.72, 0, 0, C.stoneDk);
  bx(b, 1.9, 0.09, 0.56, 0, 0.36, 0, C.stone);           // seat slab, top 0.45
  bx(b, 1.9, 0.4, 0.09, 0, 0.45, -0.26, C.stone);        // low backrest
  bx(b, 0.1, 0.34, 0.1, -0.85, 0.45, -0.26, C.stoneDk);  // back posts
  bx(b, 0.1, 0.34, 0.1, 0.85, 0.45, -0.26, C.stoneDk);
  return bMeshGeo(b);
}
// Bkt -> BufferGeometry without a material (for merge / single-colour meshes)
function bMeshGeo(b) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(b.nrm, 3));
  if (b.col.length) g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}

// litter bin: dark-green body + rim
function binGeo() {
  const b = new Bkt();
  cyl(b, 0.26, 0.22, 0.72, 8, 0, 0, 0, C.binGreen);
  cyl(b, 0.3, 0.3, 0.07, 8, 0, 0.72, 0, 0x26362b);
  return bMeshGeo(b);
}

function buildProps(ring, mats, parent) {
  const w = ringWalker(ring);
  const lamps = [], globes = [], benches = [], bins = [];
  // lamps every 30 m just outside the outer curb
  for (let s = 9; s < w.P; s += 30) {
    const p = w.at(s);
    const x = p.x + p.nx * 5.75, z = p.z + p.nz * 5.75;
    lamps.push({ x, z, r: angX(p.nx, p.nz) });
    globes.push({ x, z, r: angX(p.nx, p.nz) });
  }
  // benches every 46 m, ~1.5 m off the water-edge curb, facing the lake
  for (let s = 20; s < w.P; s += 46) {
    const p = w.at(s);
    benches.push({ x: p.x + p.nx * 3.9, z: p.z + p.nz * 3.9, r: angZ(-p.nx, -p.nz) });
  }
  // bins every 62 m, midway between lamps, outer edge
  for (let s = 38; s < w.P; s += 62) {
    const p = w.at(s);
    bins.push({ x: p.x + p.nx * 6.9, z: p.z + p.nz * 6.9, r: 0 });
  }
  const G = lampGeos();
  const bodyGeo = bMeshGeo(G.body), globeGeo = bMeshGeo(G.globes);
  const bGeo = benchGeo();
  const nGeo = binGeo();
  instProps(bodyGeo, mats.lamp, lamps, false, parent);   // posts cast shadows
  instProps(globeGeo, mats.globe, globes, true, parent);
  instProps(bGeo, mats.vc, benches, true, parent);
  instProps(nGeo, mats.bin, bins, true, parent);
  return { benches };
}

// ---------- people: sitting pairs on some benches + joggers on the walk ----------
const SHIRTS = [0xc0392b, 0x2980b9, 0x27ae60, 0xe67e22, 0x8e44ad, 0x16a085];

function placeCharlib(lib, sitters, jogs, parent) {
  const ok = (pose, tpl) => {
    try {
      const cn = lib.clipFor(pose, tpl);
      return !!(lib.clips && lib.clips[cn] && lib.bake(tpl, pose));
    } catch (e) { return false; }
  };
  const geos = [];
  const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const pv = new T.Vector3(), sv = new T.Vector3(1, 1, 1);
  const add = (tpl, pose, p, y) => {
    if (!ok(pose, tpl % lib.count)) return;
    const g = lib.bake(tpl % lib.count, pose);
    if (!g) return;
    const c = g.clone();
    q.setFromAxisAngle(up, p.r); pv.set(p.x, y, p.z);
    m4.compose(pv, q, sv);
    c.applyMatrix4(m4);
    geos.push(c);
  };
  sitters.forEach((p, i) => add(i * 2 + 1, 'sit', p, 0.02));
  jogs.forEach((p, i) => add(p.tpl, 'jog', p, 0));
  if (!geos.length) return false;
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) return false;
  merged.computeBoundingSphere();
  const m = new T.Mesh(merged, lib.material);
  m.userData.noCast = true;
  parent.add(m);
  return true;
}

// fallback (charlib not loaded): blocky sit / jog figures, shirt tint per instance
function figGeo(sit) {
  const b = new Bkt();
  const ball = (r, x, y, z, hex) => {
    const g = new T.SphereGeometry(r, 6, 5);
    g.translate(x, y, z);
    b.add(g, hex); g.dispose();
  };
  if (sit) {
    bx(b, 0.34, 0.5, 0.2, 0, 0.5, -0.04, C.shirt);       // torso
    ball(0.11, 0, 1.1, -0.04, C.skin);
    bx(b, 0.3, 0.14, 0.4, 0, 0.42, 0.16, C.pants);       // thighs
    bx(b, 0.12, 0.4, 0.13, -0.09, 0.02, 0.32, C.pants);  // shins
    bx(b, 0.12, 0.4, 0.13, 0.09, 0.02, 0.32, C.pants);
    bx(b, 0.09, 0.38, 0.09, -0.21, 0.54, 0.02, C.shirt); // arms
    bx(b, 0.09, 0.38, 0.09, 0.21, 0.54, 0.02, C.shirt);
  } else {
    const tor = new T.BoxGeometry(0.32, 0.5, 0.2);       // leaning torso
    tor.rotateX(-0.28);
    tor.translate(0, 0.88, 0.06);
    b.add(tor, C.shirt); tor.dispose();
    ball(0.11, 0, 1.24, 0.14, C.skin);
    bx(b, 0.12, 0.14, 0.4, -0.09, 0.56, 0.2, C.pants);   // front leg up
    bx(b, 0.1, 0.36, 0.1, -0.09, 0.2, 0.34, C.pants);
    bx(b, 0.12, 0.14, 0.36, 0.09, 0.5, -0.16, C.pants);  // back leg trail
    bx(b, 0.1, 0.34, 0.1, 0.09, 0.16, -0.3, C.pants);
    bx(b, 0.09, 0.34, 0.09, -0.22, 0.72, -0.1, C.shirt); // arms pumping
    bx(b, 0.09, 0.34, 0.09, 0.22, 0.72, 0.16, C.shirt);
  }
  return bMeshGeo(b);
}

function buildPeople(ring, benches, mats, rng, parent) {
  const w = ringWalker(ring);
  const sitters = [], jogs = [];
  let bi = 0;
  for (const b of benches) {
    if (bi++ % 3 !== 1) continue;                        // ~1/3 of benches, 2 sitters
    const ox = Math.cos(b.r) * 0.45, oz = -Math.sin(b.r) * 0.45;
    sitters.push({ x: b.x + ox, z: b.z + oz, r: b.r, hex: SHIRTS[bi % SHIRTS.length] });
    sitters.push({ x: b.x - ox, z: b.z - oz, r: b.r, hex: SHIRTS[(bi + 2) % SHIRTS.length] });
  }
  for (let k = 0; k < 4; k++) {
    const p = w.at(rng() * w.P);
    const off = 3.4 + rng() * 2.8;
    const dir = rng() < 0.5 ? 1 : -1;
    jogs.push({
      x: p.x + p.nx * off, z: p.z + p.nz * off,
      r: angZ(p.tx * dir, p.tz * dir), hex: SHIRTS[(k * 2 + 3) % SHIRTS.length],
      tpl: k * 2 + 1,
    });
  }
  const lib = getLib();
  if (lib && lib.count && placeCharlib(lib, sitters, jogs, parent)) return;
  const sGeo = figGeo(true), jGeo = figGeo(false);
  instProps(sGeo, mats.fig, sitters.map((p) => ({ ...p, y: 0.02 })), true, parent);
  instProps(jGeo, mats.fig, jogs, true, parent);
}

// tree line: osm_landmarks shoreTrees() already plants the shore-side row
// (offW 8 / offB 16); a second row here doubled the trunks on the walk.

// ---------- MP09: no-car zone signs ----------
// The Hồ Gươm lakeside walk is a pedestrian zone: round prohibition signs
// (red disc, white inner disc, red slash — no-vehicles pictogram geometry)
// stand at 6 evenly spaced points plus 2 flanking The Húc's shore entrance
// (52.3, -215.5 — landmarks.js LM.theHuc[0]). Deterministic placement (no
// rng draws, so the buildScenery stream is untouched); all merged into ONE
// vertex-coloured mesh = +1 draw call. No colliders — same policy as the
// lamps/benches/bins they sit among.
function buildSigns(ring, mats, parent) {
  const w = ringWalker(ring);
  const b = new Bkt();
  let sHuc = 0, bd = Infinity;
  for (let s = 0; s < w.P; s += 1) {
    const p = w.at(s);
    const d = (p.x - 52.3) ** 2 + (p.z + 215.5) ** 2;
    if (d < bd) { bd = d; sHuc = s; }
  }
  const spots = [sHuc - 3.5, sHuc + 3.5];
  for (let k = 0; k < 6; k++) spots.push(w.P * k / 6 + 31);
  let n = 0;
  for (let s0 of spots) {
    let s = ((s0 % w.P) + w.P) % w.P;
    // keep clear of the bins (every 62 m from s=38, same 6.9 m outer offset)
    const binS = 38 + 62 * Math.round((s - 38) / 62);
    const dm = Math.min(Math.abs(s - binS), w.P - Math.abs(s - binS));
    if (dm < 2.5) s = (s + 4) % w.P;
    const p = w.at(s);
    const x = p.x + p.nx * 6.9, z = p.z + p.nz * 6.9;
    const ry = angZ(p.tx, p.tz);                    // disc faces the walk tangent
    cyl(b, 0.05, 0.065, 1.8, 8, x, 0, z, C.iron);   // post, base at 0
    const disc = (r, th, hex, fwd) => {
      const g = new T.CylinderGeometry(r, r, th, 20);
      g.rotateX(Math.PI / 2); g.rotateY(ry);
      g.translate(x + Math.sin(ry) * fwd, 2.05, z + Math.cos(ry) * fwd);
      b.add(g, hex); g.dispose();
    };
    disc(0.34, 0.045, C.signRed, 0);                // red backing
    disc(0.27, 0.05, C.signWhite, 0.006);           // white inner (front)
    const sl = new T.BoxGeometry(0.075, 0.46, 0.1); // slash, through both faces
    sl.rotateZ(Math.PI / 4); sl.rotateY(ry);
    sl.translate(x, 2.05, z);
    b.add(sl, C.signRed); sl.dispose();
    n++;
  }
  const m = b.mesh(mats.vc, true);
  if (m) { m.name = 'osm-lakeside-signs'; parent.add(m); }
  return n;
}

export function buildLakeside(THREE, shoreRing) {
  T = THREE;
  const group = new T.Group();
  group.name = 'osm-lakeside';
  if (!shoreRing || shoreRing.length < 8) return { group };
  const rng = mulberry32(20261210);
  const mats = makeMats();
  nightGlobes.push(mats.globe); // osm update() lights the globes at night
  group.add(buildGround(shoreRing, mats, rng));
  const { benches } = buildProps(shoreRing, mats, group);
  buildSigns(shoreRing, mats, group); // MP09: no-car zone signs (+1 merged mesh)
  buildPeople(shoreRing, benches, mats, rng, group);
  return { group };
}
// pc04.js — PC04 (WAVE 18 OLD QUARTER): cables and poles.
// Thick black cable bundles on the EXISTING street.js pole network (R04 poles
// every 24 m in the OQ + N12 drops), pole-mounted transformer boxes, ground MV
// cabinets on the pavement (verified >=1.2 m off every roadway at generation
// time), loa-phường loudspeakers and facade wall lamps with night globes.
// Adds NO poles of its own — it attaches to street.js section F, whose pole
// loop this module's data generator (gen/pc04_gen.mjs, offline) replays 1:1.
// Data: assets/osm/pho_co/PC04.json (all spatial decisions precomputed).
// Draws: 5 (ribbon mesh + 4 InstancedMeshes) — budget 6.
// Contract: PC01/CONTRACT.md — one registerPhoCo call, one import line.
import { registerPhoCo } from './index.js';
import { registerGlobe } from '../night.js';

// vertex tints: 0 cable black, 1 steel box, 2 MV cabinet grey-green (street.js
// P.cab 0x8d9296), 3 speaker charcoal, 4 lamp shade.
const PAL = [0x101014, 0x70767c, 0x8d9296, 0x26292d, 0x33373d];

// ---- tiny geometry helpers (no BufferGeometryUtils in the bake tree) ----
function bakeColor(THREE, g, hex) {
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
}
function remapUV(g, cell) { // geometry UVs -> atlas cell rect
  const uv = g.attributes.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, cell.u0 + uv.getX(i) * (cell.u1 - cell.u0),
      cell.v0 + uv.getY(i) * (cell.v1 - cell.v0));
  }
  uv.needsUpdate = true;
}
// merge parts [{g, x, y, z}] (translation only) into one geometry, UVs remapped
function mergeParts(THREE, parts, cell) {
  let n = 0;
  for (const p of parts) n += p.g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    const g = p.g, gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv;
    for (let i = 0; i < gp.count; i++) {
      const k = o + i;
      pos[k * 3] = gp.getX(i) + p.x; pos[k * 3 + 1] = gp.getY(i) + p.y; pos[k * 3 + 2] = gp.getZ(i) + p.z;
      nor[k * 3] = gn.getX(i); nor[k * 3 + 1] = gn.getY(i); nor[k * 3 + 2] = gn.getZ(i);
      if (gu) {
        uvs[k * 2] = cell.u0 + gu.getX(i) * (cell.u1 - cell.u0);
        uvs[k * 2 + 1] = cell.v0 + gu.getY(i) * (cell.v1 - cell.v0);
      }
      col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = 1;
    }
    o += gp.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
// sagging cable strands -> one merged mesh. entry = [x1,y1,z1,x2,y2,z2,sag,w];
// each strand is a 4-segment V-fold ribbon (top+bottom quads per segment) so
// the plain FrontSide atlas material shows it from below AND above.
function ribbonGeo(THREE, ribbons, cell) {
  const N = 4;
  const nV = ribbons.length * N * 12; // per segment: 4 tris (top+bottom V-fold) x 3 verts
  const pos = new Float32Array(nV * 3), uv = new Float32Array(nV * 2), col = new Float32Array(nV * 3);
  const c = new THREE.Color(PAL[0]);
  const uc = (cell.u0 + cell.u1) / 2, vc = (cell.v0 + cell.v1) / 2;
  let o = 0;
  const put = (x, y, z) => {
    pos[o * 3] = x; pos[o * 3 + 1] = y; pos[o * 3 + 2] = z;
    uv[o * 2] = uc; uv[o * 2 + 1] = vc;
    col[o * 3] = c.r; col[o * 3 + 1] = c.g; col[o * 3 + 2] = c.b;
    o++;
  };
  for (const rb of ribbons) {
    let dx = rb[3] - rb[0], dz = rb[5] - rb[2];
    const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
    const ox = -dz * rb[7] * 0.5, oz = dx * rb[7] * 0.5, sag = rb[6];
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      pts.push([rb[0] + dx * L * t, rb[1] + (rb[4] - rb[1]) * t - sag * 4 * t * (1 - t),
        rb[2] + dz * L * t]);
    }
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[i + 1];
      // bottom face (normal -y): A+p, B+p, B-p / A+p, B-p, A-p
      put(a[0] + ox, a[1], a[2] + oz); put(b[0] + ox, b[1], b[2] + oz); put(b[0] - ox, b[1], b[2] - oz);
      put(a[0] + ox, a[1], a[2] + oz); put(b[0] - ox, b[1], b[2] - oz); put(a[0] - ox, a[1], a[2] - oz);
      // top face (normal +y): reversed winding
      put(a[0] - ox, a[1], a[2] - oz); put(b[0] - ox, b[1], b[2] - oz); put(b[0] + ox, b[1], b[2] + oz);
      put(a[0] - ox, a[1], a[2] - oz); put(b[0] + ox, b[1], b[2] + oz); put(a[0] + ox, a[1], a[2] + oz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// CYCLIC-IMPORT TRAP: the registry's bottom line `import './pc04.js'` makes
// THIS module evaluate BEFORE the registry body runs, so `const MODS` is still
// in its TDZ when a top-level registerPhoCo() would fire (ReferenceError).
// Deferring one microtask fixes it: the whole module graph has evaluated by
// then, and initPhoCo() runs much later (async world build). PC05+ beware.
queueMicrotask(() => registerPhoCo({
  id: 'PC04',
  // must match D.area in PC04.json (generator: min circle over all content)
  area: { x: -376.1, z: -391.6, r: 525 },
  build(ctx) {
    const THREE = ctx.THREE;
    const group = new THREE.Group();
    group.name = 'PC04';
    const h = { group, cols: [], geos: [], draws: 5 };
    // populate is async (fetch); guard against post-unload races in populate()
    ctx.load('pho_co/PC04.json').then((D) => populate(ctx, D, h))
      .catch((e) => {
        console.error('PC04: data load failed', e);
        const P = (typeof window !== 'undefined') && window.__phoco;
        if (P && P.errors.length < 20) P.errors.push('PC04: ' + String((e && e.message) || e).slice(0, 100));
      });
    return h;
  },
}));

// ---- populate: 5 draws from the precomputed JSON ----
function populate(ctx, D, h) {
  const { THREE, atlas, colliders } = ctx;
  if (!h.group.parent) return; // unloaded before the fetch resolved: drop it
  const cell = atlas.alloc((g, c) => { // mottled grey metal, deterministic LCG
    g.fillStyle = '#8f8f8f'; g.fillRect(0, 0, c, c);
    let s = 1234567;
    for (let i = 0; i < 700; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const v = 110 + (s % 80);
      g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      g.fillRect((s >>> 8) % c, (s >>> 16) % c, 2 + (s % 3), 2 + (s % 3));
    }
  });
  if (!cell) { console.error('PC04: atlas full'); return; }
  const mat = atlas.material();
  const group = h.group;

  // 1. cable bundles (trunk + diagonals + drops + crossings), one merged mesh
  const rg = ribbonGeo(THREE, D.ribbons, cell);
  const rm = new THREE.Mesh(rg, mat);
  rm.name = 'PC04-cables'; rm.userData.noCast = true;
  group.add(rm); h.geos.push(rg);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const pv = new THREE.Vector3(), sv = new THREE.Vector3(), col = new THREE.Color();
  const inst = (name, geo, list, tint) => { // list entries [x,y,z,yaw(,sx,sy,sz)]
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.name = name;
    list.forEach((e, i) => {
      q.setFromAxisAngle(up, e[3] || 0);
      pv.set(e[0], e[1], e[2]);
      if (e.length > 6) sv.set(e[4], e[5], e[6]); else sv.set(1, 1, 1);
      m4.compose(pv, q, sv);
      im.setMatrixAt(i, m4);
      im.setColorAt(i, col.setHex(PAL[tint(e)]));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    if (im.computeBoundingSphere) im.computeBoundingSphere();
    im.userData.noCast = true;
    group.add(im); h.geos.push(geo);
  };

  // 2. transformer boxes on poles (c1) + MV cabinets on the pavement (c2)
  const bg = new THREE.BoxGeometry(1, 1, 1);
  bakeColor(THREE, bg, 0xffffff); remapUV(bg, cell);
  inst('PC04-boxes', bg, D.boxes, (e) => e[7]);

  // 3. loudspeakers: arm reaches +x back to the pole, horn flares downward
  const sg = mergeParts(THREE, [
    { g: new THREE.BoxGeometry(0.36, 0.03, 0.03), x: 0.19, y: 0.07, z: 0 },
    { g: new THREE.BoxGeometry(0.07, 0.13, 0.07), x: 0, y: 0, z: 0 },
    { g: new THREE.CylinderGeometry(0.035, 0.105, 0.17, 8), x: 0, y: -0.1, z: 0 },
  ], cell);
  inst('PC04-speakers', sg, D.speakers, () => 3);

  // 4. wall lamps: bracket arm +x (out of the facade) + shade at the tip
  const lg = mergeParts(THREE, [
    { g: new THREE.BoxGeometry(0.2, 0.025, 0.025), x: 0.09, y: 0.03, z: 0 },
    { g: new THREE.CylinderGeometry(0.02, 0.075, 0.075, 8), x: 0.18, y: -0.03, z: 0 },
  ], cell);
  inst('PC04-lamps', lg, D.lamps, () => 4);

  // 5. globes: warm emissive (night.js driveNight pushes emissiveIntensity)
  const gm = new THREE.MeshStandardMaterial({
    color: 0xffe2ae, emissive: 0xffc46b, emissiveIntensity: 0.04,
    roughness: 0.55, metalness: 0, name: 'osm-pc04-globe',
  });
  registerGlobe(gm);
  const gg = new THREE.SphereGeometry(0.055, 7, 5);
  const gim = new THREE.InstancedMesh(gg, gm, D.globes.length);
  gim.name = 'PC04-globes';
  D.globes.forEach((e, i) => {
    m4.identity().setPosition(e[0], e[1], e[2]);
    gim.setMatrixAt(i, m4);
  });
  gim.instanceMatrix.needsUpdate = true;
  if (gim.computeBoundingSphere) gim.computeBoundingSphere();
  gim.userData.noCast = true;
  group.add(gim); h.geos.push(gg);

  // colliders: ground MV cabinets only (everything else is overhead)
  for (const c of D.cols) h.cols.push(colliders.add([c[0], 0, c[1]], [c[2], 0.95, c[3]]));
}
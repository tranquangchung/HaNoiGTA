// 41_muon.js — Old Quarter street dressing with the ORIGINAL CC-BY models
// (code120, VIEC round 3). Loads only assets/muon/*.glb lightened by
// tools/release/lighten_muon.py — no procedural stand-ins, no box figures.
//   • loads NOTHING at boot: a kind downloads only after the player entered
//     the game AND came within 120 m of one of its spots (one file per frame,
//     load failure = silent, kind stays off, no invisible colliders)
//   • meshes -> InstancedMesh per material (shared materials, 1 draw each);
//     Old Quarter worst case: banhmi 1 + saigon 3 + bonsai 4 + 3 vendors = 11
//   • colliders are added ONLY after the meshes are visible, matching the
//     baked shape (clustered 0.8 m cells like the old cu pass) and removed
//     again when the prop hides beyond 90 m (city.colliders.remove exists)
//   • every banhmi cart gets a REAL vendor from 35_chars.js standing behind it
//   • visuals only: positions, names, mission/B spots untouched
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYOUT } from '../core/00_const.js';
import { getLib } from './35_chars.js';

const LOAD_R = 120;   // m — start downloading a kind this close to a spot
const SHOW_R = 90;    // m — hide (and drop colliders) beyond this
const VIS_T = 0.25;   // s — visibility pass throttle

// cluster baked geometry into stall-sized collider boxes; returns items added
function clusterCols(THREE, city, geo, ox, oz, ry) {
  const p = geo.attributes.position;
  const cs = Math.cos(ry), sn = Math.sin(ry);
  const cell = 0.8, map = new Map(), items = [];
  const key = (i, j) => i + ',' + j;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * cs + p.getZ(i) * sn + ox;
    const z = -p.getX(i) * sn + p.getZ(i) * cs + oz;
    const ci = Math.floor(x / cell), cj = Math.floor(z / cell);
    let b = map.get(key(ci, cj));
    if (!b) map.set(key(ci, cj), b = { i: ci, j: cj, x0: x, x1: x, z0: z, z1: z, y1: p.getY(i) });
    b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x);
    b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z);
    b.y1 = Math.max(b.y1, p.getY(i));
  }
  const seen = new Set();
  for (const k0 of map.keys()) {
    if (seen.has(k0)) continue;
    const stack = [k0], cl = [];
    seen.add(k0);
    while (stack.length) {
      const k = stack.pop(); const b = map.get(k); cl.push(b);
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const nk = key(b.i + di, b.j + dj);
        if (map.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push(nk); }
      }
    }
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = 0;
    for (const b of cl) { x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1); y1 = Math.max(y1, b.y1); }
    if (x1 - x0 < 0.45 || z1 - z0 < 0.45 || y1 < 0.5) continue;   // thin bits: no box
    items.push(city.colliders.add([x0, 0, z0], [x1, Math.min(y1, 1.6), z1]));
  }
  if (!items.length) {
    // small prop (the 0.44 m bonsai_a pot falls entirely under the thin cut):
    // one box over the whole footprint so it is never a walk-through
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y1 = 0;
    for (const b of map.values()) {
      x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1);
      z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1); y1 = Math.max(y1, b.y1);
    }
    if (y1 >= 0.3) items.push(city.colliders.add([x0, 0, z0], [x1, Math.min(y1, 1.6), z1]));
  }
  return items;
}

export function createMuon(ctx) {
  const THREE = ctx.THREE;
  const city = ctx.city;
  // osm mode has no oqFaces -> no Old Quarter -> the whole addon stays off
  if (!city || !city.oqFaces || !city.oqFaces.length || !LAYOUT.lake) return null;

  const group = new THREE.Group();
  group.name = 'muon';
  city.group.add(group);

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _v = new THREE.Vector3(), _s1 = new THREE.Vector3(1, 1, 1), _s0 = new THREE.Vector3(0, 0, 0);
  const _seat = new THREE.Matrix4();   // ground-seating translations (see bake)
  const put = (im, i, x, y, z, ry, s) => {
    _e.set(0, ry, 0); _q.setFromEuler(_e); _v.set(x, y, z);
    _m.compose(_v, _q, s || _s1); im.setMatrixAt(i, _m);
  };
  const gy = (x, z) => (city.groundY ? city.groundY(x, z) : 0);

  // ---------------- placement list (validated like goc/41_muon_cu.js) -------
  const keepOut = [];
  for (const m of (city.pois && city.pois.marketSpots) || []) keepOut.push([m.x, m.z, 12]);
  keepOut.push([380, -75, 10]);                      // garage B-spot
  const farEnough = (x, z) => {
    for (const k of keepOut) if ((x - k[0]) ** 2 + (z - k[1]) ** 2 < k[2] * k[2]) return false;
    return true;
  };
  const localFree = (x, z, r) => {
    for (const o of city.colliders.query(x, z, r))
      if (o.maxy > 0.6 && (o.maxx - o.minx) < 6 && (o.maxz - o.minz) < 6) return false;
    return true;
  };
  const faceNear = (z0, x) => {
    let b = null, bd = 1e9;
    for (const f of city.oqFaces) {
      if (f.floors < 2 || Math.abs(f.row - z0) > 0.6) continue;
      const d = Math.abs(f.x - x);
      if (d < bd) { bd = d; b = f; }
    }
    return b;
  };
  const PL = [];   // {kind, x, z, ry, file, vendor, on, colItems}
  const add = (kind, x, z, ry, opt) => {
    if (kind !== 'banhmi') return false;   // carts only: pots, drum and extra carts cost 4 % more draws downtown
    if (!farEnough(x, z) || !localFree(x, z, 1.6)) return false;
    PL.push(Object.assign({ kind, x, z, ry, on: false, colItems: null }, opt || {}));
    return true;
  };
  const PI = Math.PI;
  // bánh mì carts against the walls, 1.6 m lane kept clear (Hàng Bồ x=506,
  // Đồng Xuân lane x=382); each one gets a real vendor behind it
  add('banhmi', 500.6, -128, PI / 2, { file: 'banhmi', vendor: true });
  add('banhmi', 511.4, -244, -PI / 2, { file: 'banhmi', vendor: true });
  add('banhmi', 376.2, -92, PI / 2, { file: 'banhmi', vendor: true });
  // saigon carts on the old stall spots (whole cart = both halves merged)
  add('saigon', 511.4, -170, -PI / 2, { file: 'saigon' });
  add('saigon', 387.7, -106, -PI / 2, { file: 'saigon' });
  // bonsai: 4 Old Quarter doors + 2 along the Hồ Gươm promenade
  add('bonsai', 500.6, -188, PI / 2, { file: 'bonsai_a' });
  for (const [z0, x] of [[-60, 516], [-60, 496]]) {
    const f = faceNear(z0, x);
    if (f) add('bonsai', f.x + (f.x > 506 ? 1.6 : -1.6), f.z + f.fs * 1.1, f.fs > 0 ? 0 : PI, { file: 'bonsai_a' });
  }
  add('bonsai', 387.7, -138, -PI / 2, { file: 'bonsai_b' });
  {
    const lk = LAYOUT.lake;
    for (const a of [1.9 - 0.14, 1.9 + 0.14]) {     // promenade, near the drum
      const px = lk.x + Math.cos(a) * (lk.rx + 7), pz = lk.z + Math.sin(a) * (lk.rz + 7);
      if (farEnough(px, pz) && localFree(px, pz, 2.0))
        add('bonsai', px, pz, Math.atan2(lk.x - px, lk.z - pz), { file: 'bonsai_b' });
    }
  }
  // bronze drum on a low stone plinth, facing the water (a = 1.9 rad)
  {
    const lk = LAYOUT.lake;
    const px = lk.x + Math.cos(1.9) * (lk.rx + 10), pz = lk.z + Math.sin(1.9) * (lk.rz + 10);
    if (farEnough(px, pz) && localFree(px, pz, 2.5))
      add('drum', px, pz, Math.atan2(lk.x - px, lk.z - pz), { file: 'trong', yOff: 0.16 });
  }

  // ---------------- kind state ----------------------------------------------
  const loader = new GLTFLoader();
  const KINDS = {};
  for (const p of PL) {
    const k = (KINDS[p.kind] = KINDS[p.kind] || { status: 'idle', ims: [], places: [] });
    k.places.push(p);
  }
  // file groups inside a kind: 'saigon' merges both halves into whole carts,
  // 'bonsai' keeps the two pot designs apart (3 instances each)
  const fileGroup = (kind, p) => (kind === 'saigon' ? 'saigon' : p.file);

  // bake every mesh of a gltf scene into world-space geometry per material
  function bake(gltf) {
    gltf.scene.updateMatrixWorld(true);
    const byMat = new Map();
    gltf.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.material) return;
      const g = o.geometry.clone();
      // the glTF keeps positions as normalized int16 spanning [-1,1]: any
      // geometry-space move would wrap the raw ints — dequantize to float32
      const pa = g.attributes.position;
      if (pa.normalized && !(pa.array instanceof Float32Array)) {
        const n = pa.count, sz = pa.itemSize, f = new Float32Array(n * sz);
        for (let i = 0; i < n; i++)
          for (let c = 0; c < sz; c++) f[i * sz + c] = pa.getComponent(i, c);
        g.setAttribute('position', new THREE.BufferAttribute(f, sz));
      }
      g.applyMatrix4(o.matrixWorld);          // root node scale S baked in here
      for (const name of Object.keys(g.attributes))
        if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
      if (!g.attributes.uv) {                 // uniform uv so merging never fails
        const n = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      }
      const k = o.material.uuid;
      let e = byMat.get(k);
      if (!e) byMat.set(k, e = { mat: o.material, geos: [] });
      e.geos.push(g);
    });
    return [...byMat.values()].map((e) => ({ mat: e.mat, geo: e.geos.length > 1 ? BGU.mergeGeometries(e.geos, false) : e.geos[0] }));
  }

  // the exported models keep their origin mid-height: seat a whole prop (all
  // its material parts, and for saigon BOTH halves) on y=0 with one offset
  function seat(entries) {
    let y0 = 1e9;
    for (const e of entries) { e.geo.computeBoundingBox(); y0 = Math.min(y0, e.geo.boundingBox.min.y); }
    if (y0 < 1e8 && Math.abs(y0) > 1e-4) {
      _seat.makeTranslation(0, -y0, 0);
      for (const e of entries) e.geo.applyMatrix4(_seat);
    }
  }

  async function loadFiles(kind, files) {
    const outs = [];
    for (const f of files) outs.push(bake(await loader.loadAsync('assets/muon/' + f + '.glb')));
    return outs;
  }

  async function loadKind(kind) {
    const k = KINDS[kind];
    k.status = 'loading';
    try {
      let parts;                                  // [{mat, geo}] per material
      if (kind === 'saigon') {
        const [a, b] = await loadFiles(kind, ['saigon_a', 'saigon_b']);
        seat(a.concat(b));                        // one offset for the whole cart
        const byMat = new Map();                  // merge halves per material;
        // the builder leaves names empty, so match the two files by a
        // parameter signature (identical params => visually identical)
        const sig = (m) => [m.type, m.color && m.color.getHex(), m.roughness, m.metalness,
          m.emissive && m.emissive.getHex(), m.transparent, m.opacity, m.alphaTest,
          m.side, !!m.map, !!m.normalMap, !!m.alphaMap].join('|');
        for (const set of [a, b]) for (const e of set) {
          const key = sig(e.mat);
          let m = byMat.get(key);
          if (!m) byMat.set(key, m = { mat: e.mat, geos: [] });
          m.geos.push(e.geo);
        }
        parts = [...byMat.values()].map((e, i) => ({ mat: e.mat, geo: BGU.mergeGeometries(e.geos, false), key: 'sg' + i }));
      } else {
        const file = kind === 'bonsai' ? null : PL.find((p) => p.kind === kind).file;
        if (file) { const set = (await loadFiles(kind, [file]))[0]; seat(set); parts = set.map((e, i) => Object.assign(e, { key: 'f' + i })); }
        else {                                    // bonsai: two pots, own IMs
          const [a, b] = await loadFiles(kind, ['bonsai_a', 'bonsai_b']);
          seat(a); seat(b);                       // pots stand alone: own seats
          parts = [];
          for (const [tag, set] of [['a', a], ['b', b]])
            for (const e of set) parts.push(Object.assign(e, { key: tag + parts.filter((q) => q.key[0] === tag).length }));
        }
      }
      // one InstancedMesh per material group, count = placements of that file
      // (keys are unique per part: material names are empty in these files,
      // so name-based grouping would merge unrelated meshes)
      const byName = new Map();
      for (const e of parts) {
        const nm = e.key || e.mat.name || 'm';
        let im = byName.get(nm);
        if (!im) byName.set(nm, im = { mat: e.mat, geo: e.geo });
        else im.geo = BGU.mergeGeometries([im.geo, e.geo], false);
      }
      const fgOf = (nm) => (kind === 'bonsai' ? (nm[0] === 'b' ? 'bonsai_b' : 'bonsai_a') : kind);
      // collider source per file group: ALL materials merged (whole prop shape)
      const colGeo = new Map();
      for (const [nm, im] of byName) {
        const fg = fgOf(nm);
        let g = colGeo.get(fg);
        if (!g) colGeo.set(fg, g = []);
        g.push(im.geo);
      }
      for (const [fg, gs] of colGeo)
        for (const p of kind === 'bonsai' ? PL.filter((q) => q.kind === kind && q.file === fg) : k.places)
          p.cgeo = gs.length > 1 ? BGU.mergeGeometries(gs, false) : gs[0];
      for (const [nm, im] of byName) {
        const list = kind === 'bonsai'
          ? PL.filter((p) => p.kind === kind && p.file === fgOf(nm))
          : k.places;
        const mesh = new THREE.InstancedMesh(im.geo, im.mat, list.length);
        list.forEach((p, i) => put(mesh, i, p.x, gy(p.x, p.z), p.z, p.ry, _s0));  // start hidden
        mesh.instanceMatrix.needsUpdate = true;
        mesh.castShadow = false;
        mesh.frustumCulled = false;
        mesh.userData.noCast = true;
        mesh.name = 'muon.' + kind + '.' + nm;
        group.add(mesh);
        k.ims.push({ mesh, list });
      }
      k.status = 'ok';
      if (kind === 'banhmi') spawnVendors();
      if (kind === 'drum') makePlinths();
    } catch (e) {
      k.status = 'failed';                        // silent: no mesh, no colliders
      console.warn('[muon]', kind, 'off -:', e && e.message);
    }
  }
  // ---------------- real vendors behind the bánh mì carts -------------------
  const VEND_SHIRT = [0x3a5f8a, 0x7a4a2a, 0x4a6a3a];
  function spawnVendors() {
    const lib = getLib && getLib();
    if (!lib || !lib.spawn) return;               // lib down -> carts stay alone
    const tpls = [2, 5, 7];                       // Farmer / Worker / woman Worker
    let i = 0;
    for (const p of PL) {
      if (p.kind !== 'banhmi' || !p.vendor) continue;
      try {
        const c = lib.spawn(tpls[i % tpls.length], {
          pose: 'stand', shadow: false, hat: null,
          palette: lib.randomColors(Math.random, { shirt: VEND_SHIRT[i % VEND_SHIRT.length] }),
        });
        const dx = -Math.sin(p.ry) * 1.05, dz = -Math.cos(p.ry) * 1.05;  // behind cart
        const vx = p.x + dx, vz = p.z + dz;
        const grp = new THREE.Group();
        grp.add(c.group);
        grp.position.set(vx, gy(vx, vz), vz);
        grp.rotation.y = p.ry;
        group.add(grp);
        // warm-up: matrix world + xương sẵn trước frame vẽ đầu tiên
        grp.updateMatrixWorld(true);
        c.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) { try { o.skeleton.update(); } catch (e) { /* warm only */ } } });
        p.vendorGrp = grp;
        p.char = c;
        i++;
      } catch (e) { /* vendor failed: cart stays alone, never a box figure */ }
    }
  }

  // ---------------- low stone plinth under the bronze drum ------------------
  function makePlinths() {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8d8a80, roughness: 0.95, metalness:0 });
    const geo = new THREE.CylinderGeometry(0.42, 0.48, 0.16, 16);
    for (const p of PL) {
      if (p.kind !== 'drum') continue;
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      m.userData.noCast = true;
      m.name = 'muon.plinth';
      m.scale.setScalar(0);                       // starts hidden
      group.add(m);
      p.plinth = m;
    }
  }

  // ---------------- gating + visibility --------------------------------------
  let armed = false, visT = 0;
  function start() { armed = true; visT = VIS_T; }  // player entered the game

  function frame(dt) {
    if (!armed) return;
    const pg = ctx.player && ctx.player.group;
    if (!pg) return;
    const plx = pg.position.x, plz = pg.position.z;
    // start at most ONE download per frame: parsing stays off the hot frames
    for (const kind in KINDS) {
      const k = KINDS[kind];
      if (k.status !== 'idle') continue;
      for (const p of k.places) {
        const dx = p.x - plx, dz = p.z - plz;
        if (dx * dx + dz * dz < LOAD_R * LOAD_R) { loadKind(kind); break; }
      }
      if (KINDS[kind].status !== 'idle') break;
    }
    // vendor mixers: advance the pose clip only while the cart is on screen
    // (same pattern as danfolk_loco / grab — otherwise they freeze in bind pose)
    for (const p of PL) if (p.char && p.on) { try { p.char.update(dt); } catch (e) { /* lib down */ } }
    visT += dt;
    if (visT < VIS_T) return;
    visT = 0;
    for (const kind in KINDS) {
      const k = KINDS[kind];
      if (k.status !== 'ok') continue;
      for (const e of k.ims) {
        let ch = false;
        e.list.forEach((p) => {
          const dx = p.x - plx, dz = p.z - plz;
          const near = dx * dx + dz * dz <= SHOW_R * SHOW_R;
          // on-state per IM: sibling material groups share placements, so a
          // single p.on flag would skip their state changes
          if (!p.onBy) p.onBy = new Map();
          const prev = p.onBy.get(e.mesh.uuid);
          if (near === prev) return;
          ch = true; p.on = near; p.onBy.set(e.mesh.uuid, near);
          if (p.plinth) { p.plinth.position.set(p.x, gy(p.x, p.z) + 0.08, p.z); p.plinth.scale.setScalar(near ? 1 : 0); }
          if (near) {
            if (!p.colItems && p.cgeo) p.colItems = clusterCols(THREE, city, p.cgeo, p.x, p.z, p.ry);
          } else if (p.colItems) {
            for (const it of p.colItems) city.colliders.remove(it);
            p.colItems = null;
          }
          if (p.vendorGrp) p.vendorGrp.visible = near;   // vendor follows its cart
        });
        // code145: compact near instances into the prefix and count() the rest
        // away — degenerate scale-0 instances would still be drawn and counted;
        // frustumCulled=false above, so hiding the whole mesh matters too
        if (ch || !e.comp) {
          e.comp = true;
          let w = 0;
          for (const p of e.list) {
            if (!p.onBy.get(e.mesh.uuid)) continue;
            put(e.mesh, w++, p.x, gy(p.x, p.z) + (p.yOff || 0), p.z, p.ry, _s1);
          }
          e.mesh.count = w;
          e.mesh.instanceMatrix.needsUpdate = true;
          e.mesh.visible = w > 0;
        }
      }
    }
  }

  // live count of colliders this addon added (tests; harmless in game)
  const colN = () => PL.reduce((s, p) => s + (p.colItems ? p.colItems.length : 0), 0);
  return { id: 'muon', start, frame, places: PL, kinds: KINDS, group, colN };
}

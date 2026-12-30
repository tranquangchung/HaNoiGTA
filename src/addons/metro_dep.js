// metro_dep.js — deferred dressing for the metro line, loaded by metro.js AFTER
// boot (dynamic import). Models stream in from assets/muon when the player is
// within 150 m of a station and are dropped again past 300 m; every piece is
// optional — a missing file or a load error leaves the procedural look intact.
//   • station: entrance kiosk + turnstiles + big "GA …" sign + waiting pax
//   • ride:    sitting/standing passengers (the car itself is procedural — metro.js)
//   • route:   sparse mid-rise buildings, 2 InstancedMesh draws total
// VIEC code140: the borrowed car models (tau_dau/tau_giua) and toa.glb are gone —
// the train and its cabin are built procedurally in metro.js; only the kiosk,
// turnstiles and station sign still come from glb here.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// resolve against this module's URL, not the document: a relative 'assets/...'
// here would point into src/addons/ and 404
const MUON = 'assets/muon/';
const FILES = ['so_ve', 'cua_ga'];
const LOAD_R = 150, UNLOAD_R = 300;      // metres: stream in / out
const SIT_DROP = 0.83;                   // origin -> seat offset (same as SEAT_DROP in 33_crowd.js)

export function create(ctx, api) {
  const THREE = ctx.THREE, scene = ctx.scene, city = ctx.city;
  const { at, stations, RAIL_Y, PLAT_OFF, CARS } = api;
  let disposed = false, loaded = null, loading = null;
  const inst = {};                       // instanced/mesh parts currently live
  const owned = [];                      // geometries/materials to dispose
  const mountOwned = [];                 // resources rebuilt on every mount()
  const pax = [];                        // pooled crowd entries (parked far away)
  let cr = null;                         // crowd renderer api (35_chars)
  let lastDist = Infinity;

  // ---------------- glb templates (cached; instances rebuilt on demand) ----------------
  function extract(gltf) {               // one merged vertex-coloured geometry
    const geos = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes))
        if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
      if (!g.attributes.normal) g.computeVertexNormals();   // trimesh exports no NORMAL
      // colour: always convert to plain Float32 RGB — byte/normalised COLOR_0
      // from the glb exports never reaches the shader reliably in this build
      const ca = g.attributes.color, cn = g.attributes.position.count;
      if (!ca) {
        const c = new Float32Array(cn * 3).fill(0.7);
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      } else {
        const c = new Float32Array(cn * 3);
        const sc = ca.normalized ? 1 : (ca.array instanceof Uint8Array ? 1 / 255 : (ca.array instanceof Uint16Array ? 1 / 65535 : 1));
        for (let i = 0; i < cn; i++) { c[i * 3] = ca.getX(i) * sc; c[i * 3 + 1] = ca.getY(i) * sc; c[i * 3 + 2] = ca.getZ(i) * sc; }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      }
      geos.push(g.index ? g.toNonIndexed() : g);
    });
    if (!geos.length) return null;
    const m = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (geos.length > 1) for (const g of geos) g.dispose();
    return m;
  }
  function vcMat(opts) {
    return new THREE.MeshStandardMaterial(Object.assign(
      { vertexColors: true, roughness: 0.6, metalness: 0.1 }, opts || {}));
  }
  async function getBuf(url, left) {     // plain fetch (code130: XHR tripped
    try {                                // undef_check whitelist); one retry in
      const r = await fetch(url, { cache: 'no-store' });   // case the first stalls
      if (!r.ok) throw new Error('http' + r.status);
      return await r.arrayBuffer();
    } catch (e) {
      if (left > 0) return getBuf(url, left - 1);
      throw e;
    }
  }
  async function loadTemplates() {
    const loader = new GLTFLoader(), out = {};
    for (const f of FILES) {             // sequential: no load spike
      try {
        const buf = await getBuf(MUON + f + '.glb', 1);
        const gltf = await new Promise((res, rej) => loader.parse(buf, '', res, rej));
        const g = extract(gltf);
        if (g) out[f] = g;
      } catch (e) { /* missing file or stalled download: skip this piece */ }
      await new Promise((r) => setTimeout(r, 0));   // yield a frame between files
    }
    return out;
  }

  // ---------------- station dressing ----------------
  function signAtlas() {                 // one canvas, one row per station
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 128 * stations.length;
    const g = c.getContext('2d');
    stations.forEach((st, i) => {
      g.fillStyle = '#0d6e3f'; g.fillRect(0, i * 128, 1024, 128);
      g.strokeStyle = '#ffffff'; g.lineWidth = 6;
      g.strokeRect(10, i * 128 + 10, 1004, 108);
      g.fillStyle = '#ffffff'; g.font = 'bold 72px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('GA ' + st.vi.toUpperCase(), 512, i * 128 + 68);
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    owned.push(t);
    return t;
  }
  function buildStationParts() {
    // entrance kiosk (1 draw) beside each street entrance (st.kx/kz, 8 m along
    // the line — VIEC code140 moved it OFF the entrance point so the door, the
    // ticket-menu camera and the arrival teleport all stay in the open), facing
    // the street; it gets a collider so nobody walks through it
    if (loaded.cua_ga) {
      // canopy sat at 1.5 m, below a rider's head: lift everything above the stairs once
      const kg = loaded.cua_ga, kp = kg.attributes.position;
      if (!kg.userData.lifted) {
        kg.userData.lifted = true;
        for (let i = 0; i < kp.count; i++) if (kp.getY(i) > 1.45) kp.setY(i, kp.getY(i) + 1.0);
        kp.needsUpdate = true; kg.computeBoundingSphere(); kg.computeBoundingBox();
      }
      const im = new THREE.InstancedMesh(loaded.cua_ga, vcMat({ roughness: 0.8 }), stations.length);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      stations.forEach((st, i) => {
        e.set(0, st.exitH + Math.PI, 0); q.setFromEuler(e);
        v.set(st.kx, 0, st.kz); mtx.compose(v, q, one);
        im.setMatrixAt(i, mtx);
        // only the stair core is solid (local x ±0.9, z -4…1.5); the canopy is a
        // roof to ride under — a 9 x 9 m box here read as an invisible wall
        const cs = Math.cos(e.y), sn = Math.sin(e.y), xs = [], zs = [];
        for (const lx of [-0.95, 0.95]) for (const lz of [-4.05, 1.55]) { xs.push(st.kx + lx * cs + lz * sn); zs.push(st.kz - lx * sn + lz * cs); }
        if (city && city.colliders) st.kcol = city.colliders.add([Math.min(...xs), 0, Math.min(...zs)], [Math.max(...xs), 3.6, Math.max(...zs)], 'cửa ga');
      });
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true; im.userData.noCast = true; im.name = 'dep-kiosk';
      scene.add(im); inst.kiosk = im;   // shares the cached template geometry
    }
    // turnstiles: two per station flanking the entrance light pole (1 draw)
    if (loaded.so_ve) {
      const im = new THREE.InstancedMesh(loaded.so_ve, vcMat({ metalness: 0.4, roughness: 0.4 }), stations.length * 2);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      let k = 0;
      for (const st of stations) {
        const tb = api.at(st.s + st.so + 3.2, st.side * (PLAT_OFF + 13));   // beside the light pole
        const rx = Math.cos(st.exitH), rz = -Math.sin(st.exitH);      // along the line
        for (const sd of [-1, 1]) {
          e.set(0, st.exitH + Math.PI, 0); q.setFromEuler(e);
          v.set(tb.x + rx * sd * 1.3, 0, tb.z + rz * sd * 1.3);
          mtx.compose(v, q, one); im.setMatrixAt(k++, mtx);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      im.name = 'dep-turnstiles';
      scene.add(im); inst.turns = im;
    }
    // big station-name signs on the kiosk roofs (merged, 1 draw, atlas UVs) —
    // 11×2 m at 4.4 m high so the station reads from ~40 m down the street
    if (loaded.cua_ga) {
      const tex = signAtlas(), gs = [];
      stations.forEach((st, i) => {
        const g = new THREE.PlaneGeometry(11, 2.0);
        const uv = g.attributes.uv, n = stations.length;
        const v1 = 1 - i / n, v0 = 1 - (i + 1) / n;
        for (let k2 = 0; k2 < uv.count; k2++) uv.setY(k2, uv.getY(k2) > 0.5 ? v1 : v0);
        g.rotateY(st.exitH);                       // front face toward the street…
        g.translate(st.kx, 5.4, st.kz);            // …sitting on the kiosk roof (4.4 m)
        gs.push(g);
      });
      const m = new THREE.Mesh(mergeGeometries(gs, false),
        new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.6, side: THREE.DoubleSide }));
      for (const g of gs) g.dispose();
      m.name = 'dep-signs'; m.userData.noCast = true;
      scene.add(m); inst.signs = m;
      mountOwned.push(m.geometry, m.material);
    }
    buildWaitPax();
  }

  function crowd() {
    if (!cr && ctx.crowd && ctx.crowd.cr) cr = ctx.crowd.cr;
    return cr;
  }
  function buildWaitPax() {              // 4–6 waiting per station, pooled forever
    const c = crowd();
    if (!c || pax.length) return;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const st of stations) {
      const n = 4 + ((rnd() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const e = c.add({ tpl: (rnd() * 12) | 0, pose: 'stand', scale: 0.9 + rnd() * 0.2 });
        const sd = i < n - 2 ? st.side : -st.side;
        const p = at(st.s + (rnd() * 44 - 22), sd * (PLAT_OFF + (rnd() * 1.2 - 0.6)));
        c.set(e, p.x, RAIL_Y + 0.9, p.z, rnd() * 6.28, 0);
        pax.push({ e, st: st.i, kind: 'wait' });
      }
    }
    // in-car passenger pool (parked far away until a ride starts)
    for (let i = 0; i < 10; i++) {
      const e = c.add({ tpl: (rnd() * 12) | 0, pose: i < 6 ? 'sit' : 'stand', scale: 0.9 + rnd() * 0.2 });
      c.set(e, 1e6, 0, 1e6, 0, 0);
      pax.push({ e, kind: 'car' });
    }
  }

  // ---------------- shared matrix scratch (buildings) ----------------
  const mtx = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), vv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

  // ---------------- ride passengers (the cabin itself is procedural, metro.js) ----------------
  // VIEC code140: 6 sitters on the two benches + 2 standers, all clear of the
  // ride camera seat (right bench at local z −2.6) and of the head-car cab view.
  // code140: −x sitter at −0.4 (was −1.6) keeps ≥2 m from the ride cam seat at −2.6
  const SITZ = [[-1.0, -4.6], [-1.0, -0.4], [-1.0, 1.4], [1.0, 1.4], [1.0, 4.4], [1.0, -4.6]];
  let inPax = [];
  function rideOn(cars, carIdx) {
    const c = cars[carIdx] || cars[1];
    const cc = crowd();
    if (!cc || !api.cab || !inPax.length) return;
    const ch = Math.cos(c.h), sh = Math.sin(c.h);
    const seatY = api.cab.seat - SIT_DROP, floorY = api.cab.floor;
    let k = 0;
    for (const p of inPax) {
      if (p.kind !== 'car') continue;
      const i = k++;
      let lx, lz, y, hh;
      if (i < SITZ.length) {
        [lx, lz] = SITZ[i];
        y = seatY;                             // origin sits SIT_DROP below the bench top
        hh = c.h + (lx < 0 ? Math.PI / 2 : -Math.PI / 2);   // face the aisle
        cc.setPose(p.e, 'sit');
      } else if (i === SITZ.length) {          // stander near the far door
        lx = 0.85; lz = 5.8; y = floorY; hh = c.h + Math.PI;
        cc.setPose(p.e, 'stand');
      } else {                                 // stander near the near door, clear of a pole
        lx = -0.55; lz = -6.0; y = floorY; hh = c.h;
        cc.setPose(p.e, 'stand');
      }
      // car local (x lateral, z along) -> world: right = (cos h, −sin h), fwd = (sin h, cos h)
      cc.set(p.e, c.x + ch * lx + sh * lz, y, c.z - sh * lx + ch * lz, hh, 0);
    }
  }
  function rideOff() {
    const cc = crowd();
    if (cc) for (const p of pax) if (p.kind === 'car') cc.set(p.e, 1e6, 0, 1e6, 0, 0);
    inPax = [];
  }
  function poolCarPax() { inPax = pax.filter((p) => p.kind === 'car'); }

  // ---------------- roadside mid-rise buildings (2 instanced draws) ----------------
  function buildBuildings() {
    if (inst.bld || !api.onRoad) return;
    let seed = 31;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const spots = [];
    for (let s = 20; s < api.LEN - 20; s += 34) {
      for (const sd of [-1, 1]) {
        if (rnd() < 0.45) continue;                       // sparse
        const off = sd * (22 + rnd() * 30);
        const p = at(s + rnd() * 10, off);
        if (api.onRoad(p.x, p.z, 5)) continue;
        if (api.blocked(p.x, p.z, 7)) continue;
        if (stations.some((st) => Math.abs(s - st.s) < 55)) continue;
        spots.push({ p, h: 8 + rnd() * 9, w: 8 + rnd() * 5, d: 8 + rnd() * 4, r: rnd() * 0.6 - 0.3 });
      }
    }
    if (!spots.length) return;
    // window grid texture in the Old Quarter palette (mustard/cream/sage/grey)
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 256;
    const g2 = cv.getContext('2d');
    const PAL = ['#c8b06a', '#d8cfb4', '#a8b39a', '#b8b4ac', '#c2a582'];
    g2.fillStyle = PAL[(rnd() * PAL.length) | 0]; g2.fillRect(0, 0, 128, 256);
    g2.fillStyle = '#2c3540';
    for (let yy = 12; yy < 244; yy += 30) for (let xx = 10; xx < 118; xx += 26)
      if (rnd() < 0.8) g2.fillRect(xx, yy, 14, 18);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const bg = new THREE.BoxGeometry(1, 1, 1);
    bg.translate(0, 0.5, 0);
    const body = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), spots.length);
    const rg = new THREE.BoxGeometry(1.06, 0.3, 1.06);
    rg.translate(0, 1, 0);
    const roof = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: 0x5a5f66, roughness: 0.8 }), spots.length);
    spots.forEach((sp, i) => {
      ee.set(0, sp.p.h + sp.r, 0); qq.setFromEuler(ee);
      vv.set(sp.p.x, 0, sp.p.z);
      mtx.compose(vv, qq, new THREE.Vector3(sp.w, sp.h, sp.d));
      body.setMatrixAt(i, mtx); roof.setMatrixAt(i, mtx);
    });
    body.instanceMatrix.needsUpdate = true; roof.instanceMatrix.needsUpdate = true;
    body.name = 'dep-bld'; roof.name = 'dep-bld';
    body.castShadow = true;
    scene.add(body, roof);
    inst.bld = body; inst.bldRoof = roof;
    mountOwned.push(bg, rg, body.material, roof.material, tex);
  }

  // ---------------- lifecycle: stream in near stations, drop past 300 m ----------------
  function distToLine(p) {               // min distance to any station entrance
    let d = Infinity;
    for (const st of stations) d = Math.min(d, Math.hypot(p.x - st.ex, p.z - st.ez));
    return d;
  }
  function mount() {
    if (inst.mounted || !loaded) return;
    inst.mounted = true;
    buildStationParts();
    buildBuildings();
    poolCarPax();
  }
  function drop() {
    if (!inst.mounted) return;
    inst.mounted = false;
    rideOff();
    for (const st of stations) {         // kiosk colliders go away with the kiosk
      if (st.kcol && city && city.colliders) { city.colliders.remove(st.kcol); st.kcol = null; }
    }
    for (const k of ['kiosk', 'turns', 'signs', 'bld', 'bldRoof']) {
      const m = inst[k];
      if (m) scene.remove(m);
      inst[k] = null;
    }
    // signs + buildings are rebuilt on every mount: dispose their own resources
    for (const o of mountOwned) { try { o.dispose(); } catch (e) { /* ok */ } }
    mountOwned.length = 0;
  }
  async function ensure() {
    if (disposed || loaded || loading) return;
    loading = loadTemplates().then((t) => {
      loading = null;
      if (disposed) return null;
      loaded = t;
      if (Object.keys(t).length) mount();   // offline/missing files: stay procedural
      return t;
    }).catch(() => { loading = null; });
  }

  function update(h) {
    if (disposed) return;
    const p = ctx.player && ctx.player.state;
    if (!p) return;
    const riding = !!(api.getRide && api.getRide());
    if (!loaded && !loading) {
      // first load: only once the player is near the line (post-boot, never at boot)
      if (distToLine(p) < LOAD_R * 2) ensure();
      return;
    }
    if (!inst.mounted) {
      if (riding || distToLine(p) < LOAD_R) mount();
    } else if (!riding && distToLine(p) > UNLOAD_R) {
      drop();
    }
    if (riding) {
      const r = api.getRide();
      if (r && r.phase === 'run') {
        const cars = api.getCarXforms ? api.getCarXforms() : null;
        // pax always ride car `r.car` — view 1 (head-car front) looks through an empty car
        if (cars) rideOn(cars, r.car | 0);
      }
    }
  }
  function frame(dt) {
    if (disposed) return;
    // night: sign glow follows the street lights
    if (inst.signs) {
      const n = ctx.night || 0;
      inst.signs.material.emissiveIntensity = 0.25 + 0.65 * n;
    }
  }

  return {
    update, frame,
    rideOff,
    get ready() { return !!loaded; },
    info() { return { loaded: loaded ? Object.keys(loaded) : null, mounted: !!inst.mounted }; },
    dispose() {
      disposed = true;
      drop();
      for (const o of owned) { try { o.dispose(); } catch (e) { /* ok */ } }
      const cc = crowd();
      if (cc) for (const p of pax) { try { cc.set(p.e, 1e6, 0, 1e6, 0, 0); } catch (e2) { /* ok */ } }
    },
  };
}
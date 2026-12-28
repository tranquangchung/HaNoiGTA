// metro_dep.js — deferred dressing for the metro line, loaded by metro.js AFTER
// boot (dynamic import). Models stream in from assets/muon when the player is
// within 150 m of a station and are dropped again past 300 m; every piece is
// optional — a missing file or a load error leaves the procedural look intact.
//   • station: entrance kiosk + turnstiles + big "GA …" sign + waiting pax
//   • train:   green/white model cars (head + middle) replacing the box train
//   • ride:    interior car + sitting/standing passengers + cab console
//   • route:   sparse mid-rise buildings, 2 InstancedMesh draws total
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// resolve against this module's URL, not the document: a relative 'assets/...'
// here would point into src/addons/ and 404
const MUON = new URL('../../assets/muon/', import.meta.url).href;
const FILES = ['tau_dau', 'tau_giua', 'so_ve', 'cua_ga'];
const LOAD_R = 150, UNLOAD_R = 300;      // metres: stream in / out
const SIT_DROP = 0.42;                   // origin -> seat offset (35_chars.js)

export function create(ctx, api) {
  const THREE = ctx.THREE, scene = ctx.scene;
  const { at, stations, RAIL_Y, PLAT_OFF, CARS } = api;
  let disposed = false, loaded = null, loading = null;
  const inst = {};                       // instanced/mesh parts currently live
  const owned = [];                      // geometries/materials to dispose
  const mountOwned = [];                 // resources rebuilt on every mount()
  const pax = [];                        // pooled crowd entries (parked far away)
  let cr = null;                         // crowd renderer api (35_chars)
  let lastDist = Infinity;

  // ---------------- glb templates (cached; instances rebuilt on demand) ----------------
  function livery(g) {                   // car sides ship blank white AND are
    const bands = [                      // one giant quad per side, so per-vertex
      [1.11, 0.78, 0.10, 0.62, 0.35],    // yMid, h, rgb — painting corners just
      [1.78, 0.56, 0.95, 0.96, 0.96],    // blends; add crisp box strips instead
      [2.34, 0.58, 0.05, 0.06, 0.08],
    ];                                   // (green skirt / white belt / windows)
    const parts = [g.index ? g.toNonIndexed() : g];
    for (const s of [-1, 1]) for (const bd of bands) {
      // one-sided planes just outside the blank side: crisp bands from the street,
      // backface-culled from the ride camera so the interior windows stay clear
      const q = new THREE.PlaneGeometry(15.8, bd[1]).toNonIndexed();
      q.deleteAttribute('uv');
      q.rotateY(s * Math.PI / 2);
      q.translate(s * 1.54, bd[0], 0);   // shell half-width is 1.51 — sit just proud of it
      const n = q.attributes.position.count;
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = bd[2]; c[i * 3 + 1] = bd[3]; c[i * 3 + 2] = bd[4]; }
      q.setAttribute('color', new THREE.BufferAttribute(c, 3));
      parts.push(q);
    }
    const m = mergeGeometries(parts, false);
    if (!m) return g;
    for (let i = 0; i < parts.length; i++) parts[i].dispose();
    return m;
  }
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
    // entrance kiosk (1 draw) at each street entrance, facing the street
    if (loaded.cua_ga) {
      const im = new THREE.InstancedMesh(loaded.cua_ga, vcMat({ roughness: 0.8 }), stations.length);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      stations.forEach((st, i) => {
        e.set(0, st.exitH + Math.PI, 0); q.setFromEuler(e);
        v.set(st.ex, 0, st.ez); mtx.compose(v, q, one);
        im.setMatrixAt(i, mtx);
      });
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = true; im.userData.noCast = true; im.name = 'dep-kiosk';
      scene.add(im); inst.kiosk = im;   // shares the cached template geometry
    }
    // turnstiles: two per station in front of the kiosk (1 draw)
    if (loaded.so_ve) {
      const im = new THREE.InstancedMesh(loaded.so_ve, vcMat({ metalness: 0.4, roughness: 0.4 }), stations.length * 2);
      const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
      let k = 0;
      for (const st of stations) {
        const hx = Math.sin(st.exitH), hz = Math.cos(st.exitH);       // street dir
        const rx = Math.cos(st.exitH), rz = -Math.sin(st.exitH);      // right dir
        for (const sd of [-1, 1]) {
          e.set(0, st.exitH + Math.PI, 0); q.setFromEuler(e);
          v.set(st.ex + rx * sd * 0.9 + hx * 2.2, 0, st.ez + rz * sd * 0.9 + hz * 2.2);
          mtx.compose(v, q, one); im.setMatrixAt(k++, mtx);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      im.name = 'dep-turnstiles';
      scene.add(im); inst.turns = im;
    }
    // big station-name signs above the kiosks (merged, 1 draw, atlas UVs)
    if (loaded.cua_ga) {
      const tex = signAtlas(), gs = [];
      stations.forEach((st, i) => {
        const g = new THREE.PlaneGeometry(7, 1.1);
        const uv = g.attributes.uv, n = stations.length;
        const v1 = 1 - i / n, v0 = 1 - (i + 1) / n;
        for (let k2 = 0; k2 < uv.count; k2++) uv.setY(k2, uv.getY(k2) > 0.5 ? v1 : v0);
        const hx = Math.sin(st.exitH), hz = Math.cos(st.exitH);
        g.rotateY(st.exitH);                       // front face toward the street…
        g.translate(st.ex + hx * 1.2, 3.9, st.ez + hz * 1.2);   // …on the street side of the kiosk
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

  // ---------------- model train (replaces the procedural boxes on success) ----------------
  const mtx = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(), vv = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function centered(g, lift) {           // recentre x/z on the origin; lift puts y min at `lift`
    g.computeBoundingBox();
    const b = g.boundingBox, c = new THREE.Vector3();
    b.getCenter(c);
    g.translate(-c.x, lift - b.min.y, -c.z);
    g.boundingBox = null;
    return g;
  }
  function buildTrain() {
    if (!loaded.tau_dau || !loaded.tau_giua || inst.head) return;
    // source front faces −X; rotateY(π/2) puts it on +Z (the travel heading);
    // the exported slabs are off-centre, so recentre and lift to the box-train floor
    const gd = livery(centered(loaded.tau_dau.clone().rotateY(Math.PI / 2), 0.7));
    const gm = livery(centered(loaded.tau_giua.clone().rotateY(Math.PI / 2), 0.7));
    // FrontSide: from the ride camera the blank outer shell culls away, so the
    // interior window openings look straight out at the city
    const head = new THREE.InstancedMesh(gd, vcMat({ roughness: 0.35, metalness: 0.25 }), 1);
    const mid = new THREE.InstancedMesh(gm, vcMat({ roughness: 0.35, metalness: 0.25 }), CARS - 1);
    for (const im of [head, mid]) {
      im.frustumCulled = false;          // instances travel the whole 1.7 km line
      im.name = 'dep-train';
      scene.add(im); owned.push(im.geometry);
    }
    inst.head = head; inst.mid = mid;
    api.setTrainVisible(false);          // swap: old shapes leave the frame at once
  }
  function train(cars) {                 // cars: [{x,z,h}] centres, per frame
    if (!inst.head) return;
    const c0 = cars[0];
    ee.set(0, c0.h, 0); qq.setFromEuler(ee); vv.set(c0.x, RAIL_Y, c0.z);
    mtx.compose(vv, qq, one); inst.head.setMatrixAt(0, mtx);
    for (let i = 1; i < CARS; i++) {
      const c = cars[i];
      ee.set(0, c.h, 0); qq.setFromEuler(ee); vv.set(c.x, RAIL_Y, c.z);
      mtx.compose(vv, qq, one); inst.mid.setMatrixAt(i - 1, mtx);
    }
    inst.head.instanceMatrix.needsUpdate = true;
    inst.mid.instanceMatrix.needsUpdate = true;
  }

  // ---------------- ride interior ----------------
  const carG = new THREE.Group();        // interior + cab fittings, moved per frame
  carG.name = 'dep-car'; carG.visible = false;
  const IN_S = 0.85, IN_Y = RAIL_Y + 0.55 + 0.76 * IN_S;   // floor at RAIL_Y+0.55
  let inPax = [];
  function buildInterior() {
    if (!loaded || !loaded.toa || carG.children.length) return;
    const tg = loaded.toa.clone();
    tg.computeBoundingBox();
    const tb = tg.boundingBox, tc = new THREE.Vector3();
    tb.getCenter(tc);
    tg.translate(-tc.x, 0, -tc.z);          // recentre laterally; y origin stays the floor
    tg.boundingBox = null;
    const shell = new THREE.Mesh(tg, vcMat({ roughness: 0.7, side: THREE.DoubleSide }));
    carG.add(shell); owned.push(shell.geometry);
    // cab console + thin windscreen glass at the head car's front end
    const cons = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x30343a, roughness: 0.5 }));
    cons.position.set(0, 0.35, 7.2); carG.add(cons); owned.push(cons.geometry, cons.material);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.18, roughness: 0.05, side: THREE.DoubleSide }));
    glass.position.set(0, 1.05, 7.45); carG.add(glass); owned.push(glass.geometry, glass.material);
    scene.add(carG);
  }
  function rideOn(cars, carIdx) {
    buildInterior();
    const c = cars[carIdx] || cars[1];
    carG.visible = true;
    carG.position.set(c.x, IN_Y, c.z);
    carG.rotation.set(0, c.h, 0);
    carG.scale.setScalar(IN_S);
    // seat the pooled passengers: 6 sit along the sides, up to 4 stand mid-car
    const cc = crowd();
    if (!cc || !inPax.length) return;
    const sh = Math.sin(c.h), ch = Math.cos(c.h);
    const floorY = IN_Y;                       // toa local y 0 = interior floor
    let k = 0;
    for (const p of inPax) {
      if (p.kind !== 'car') continue;
      const i = k++;
      let lx, lz, y;
      if (i < 6) { lx = (i % 2 ? 0.78 : -0.78); lz = -4.4 + ((i / 2) | 0) * 2.9; y = floorY + 0.36 - SIT_DROP; cc.setPose(p.e, 'sit'); }
      else { lx = (i % 2 ? 0.5 : -0.5); lz = -2 + (i - 6) * 2.4; y = floorY + 0.02; cc.setPose(p.e, 'stand'); }
      // car local (x lateral, z along) -> world: right = (cos h, −sin h), fwd = (sin h, cos h)
      cc.set(p.e, c.x + ch * lx + sh * lz, y, c.z - sh * lx + ch * lz, c.h + (i % 2 ? 0 : Math.PI), 0);
    }
  }
  function rideOff() {
    carG.visible = false;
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
    buildTrain();
    buildBuildings();
    poolCarPax();
    if (inst.head) api.setTrainVisible(false);
  }
  function drop() {
    if (!inst.mounted) return;
    inst.mounted = false;
    rideOff();
    for (const k of ['kiosk', 'turns', 'signs', 'head', 'mid', 'bld', 'bldRoof']) {
      const m = inst[k];
      if (m) scene.remove(m);
      inst[k] = null;
    }
    // signs + buildings are rebuilt on every mount: dispose their own resources
    for (const o of mountOwned) { try { o.dispose(); } catch (e) { /* ok */ } }
    mountOwned.length = 0;
    api.setTrainVisible(true);           // fallback back to the procedural train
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
    if (inst.head) {                 // cab view looks through the open nose: hide
      const r0 = api.getRide ? api.getRide() : null;   // the head shell so the cab
      inst.head.visible = !(r0 && r0.view === 1);      // console frames the track
    }
    if (riding) {
      const r = api.getRide();
      if (r && r.phase === 'run') {
        const cars = api.getCarXforms ? api.getCarXforms() : null;
        if (cars) rideOn(cars, r.view === 1 ? 0 : (r.car | 0));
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
    train,                                   // per-frame car placement from metro.js
    update, frame,
    rideOff,
    get ready() { return !!loaded; },
    get inY() { return IN_Y; },          // interior floor height (metro.js ride camera)
    info() { return { loaded: loaded ? Object.keys(loaded) : null, mounted: !!inst.mounted, hasHead: !!inst.head }; },
    dispose() {
      disposed = true;
      drop();
      scene.remove(carG);
      for (const o of owned) { try { o.dispose(); } catch (e) { /* ok */ } }
      const cc = crowd();
      if (cc) for (const p of pax) { try { cc.set(p.e, 1e6, 0, 1e6, 0, 0); } catch (e2) { /* ok */ } }
    },
  };
}
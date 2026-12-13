// main.js — bootstrap, input, fixed-step loop, save, capture hooks.
// Missing modules degrade gracefully (console.warn) so integration is incremental.
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { KIT, LAYOUT, TUN, mulberry32, clamp } from './core/00_const.js';

const canvas = document.getElementById('game');
const uiRoot = document.getElementById('ui');
const qs = new URLSearchParams(location.search);
// ?map=osm — real-Hanoi city streamed from OpenStreetMap tiles (see world/osm/index.js).
// Coordinate-bound addons/missions are skipped in this mode (listed in QWEN_DONE_osm.txt).
const osmMode = qs.get('map') === 'osm';

// low-FX mode: explicit ?lowfx=1, or coarse pointer / small screen / weak device
const lowfx = qs.has('lowfx')
  || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  || Math.min(window.innerWidth, window.innerHeight) < 500
  || (navigator.deviceMemory !== undefined && navigator.deviceMemory < 4);

// pauseMenu: true ONLY when the Escape pause menu owns the keys. state.paused
// is also set by the story dialog and by external harnesses (capture/step
// mode) — key handlers must not mistake those for the pause menu (F1 v11fix:
// the pz11 harness runs paused, so a `paused` guard in story.js swallowed the
// Q talk + bread-E keys → TALK_FAIL).
const state = { started: false, paused: false, pauseMenu: false, lang: 'vi', t: 0, dayT: 0.1, muted: false };
const input = { f: 0, b: 0, left: 0, right: 0, run: 0, brake: 0, jump: 0, enter: 0,
  mouseDx: 0, mouseDy: 0 };
// F1 (v11fix pz11): quick-tap latch. A key pressed AND released between two
// sim steps (paused capture harness, frame hitch, sub-frame tap) never reached
// edge-triggered consumers (E mount/dismount, boats): keyup had already zeroed
// the flag before any step() ran, so `enter && !prevEnter` stayed false forever
// (player stuck on the story scooter, dismount dead). pressBuf remembers every
// keydown until the next step() ORs it into that step's view, then clears it.
const pressBuf = Object.create(null);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(KIT.fogDay, 0.0013);
// PZ01 (B-CT1): near 0.1 -> 0.5 = 5x depth precision at distance (house
// flicker/see-through). FPV restores near 0.1 per frame in core/30_player.js.
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 2600);
camera.position.set(0, 3, 10);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (ctx.post) ctx.post.setSize(w, h);
}

// ---- Environment: HDRI (Poly Haven CC0) through PMREM. The sky dome stays the VISIBLE
// background (day/night cycle, sun disc, stars); dome-PMREM kept only as offline fallback. ----
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
function applyEnvIntensity() {
  const nk = ctx.night || 0;   // getter over weather.night() (defined below)
  scene.environmentIntensity = 0.55 - 0.44 * nk;
  // wet-road hook: rain-soaked (and night-lit) asphalt gets glossy -> neon/sodium reflections
  if (ctx.city && ctx.city.roadMat && ctx.weather)
    ctx.city.roadMat.roughness = 1.0 - 0.6 * Math.min(1, ctx.weather.wetness() + 0.3 * nk);
  // open shopfronts: the emissiveMap carries shelf/goods structure, so keep the
  // intensity moderate — a hot emissive would wash the texture back to a slab
  if (ctx.city && ctx.city.shopMat)
    ctx.city.shopMat.emissiveIntensity = 0.06 + 0.75 * nk;
}
function domeEnvFallback() {
  if (!ctx.weather || !ctx.weather.sky) return;
  const envScene = new THREE.Scene();
  const dome = ctx.weather.sky.clone();   // shares geometry+material: bakes the current sky
  dome.position.set(0, 0, 0);
  envScene.add(dome);
  const rt = pmrem.fromScene(envScene, 0, 1, 3000);   // far must exceed the 1500 m dome radius
  if (envRT) envRT.dispose();
  envRT = rt;
  scene.environment = rt.texture;
}
function loadEnv() {
  new RGBELoader().load('assets/hdri/kloofendal_48d_partly_cloudy_1k.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const rt = pmrem.fromEquirectangular(hdr);
    if (envRT) envRT.dispose();
    envRT = rt;
    hdr.dispose();
    scene.environment = rt.texture;
    applyEnvIntensity();
  }, undefined, () => domeEnvFallback());
}

// shadow flags: everything casts/receives except things tagged userData.noCast (water, props, FX)
function shadowize(root) {
  if (!root) return;
  root.traverse((o) => {
    if (o.isMesh || o.isPoints || o.isInstancedMesh) {
      o.castShadow = !(o.userData && o.userData.noCast);
      o.receiveShadow = true;
    }
  });
}

async function mod(path, tag) {
  try { return await import(path); }
  catch (e) { console.warn('[main] module missing:', tag, '-', e.message); return null; }
}

// ---------------- input ----------------
const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'run', ShiftRight: 'run', Space: 'brake',
  KeyE: 'enter', KeyJ: 'jump', KeyF: 'punch', KeyG: 'kick' };
window.addEventListener('keydown', (e) => {
  // addons get first look; returning true consumes the key
  for (const a of addons) if (a.key && a.key(e) === true) { e.preventDefault(); return; }
  if (KEY[e.code]) { input[KEY[e.code]] = 1; pressBuf[KEY[e.code]] = 1; e.preventDefault(); }
  if (e.code === 'KeyK') { input.jump = 1; pressBuf.jump = 1; }
  if (e.code === 'KeyT') { toggleShop(); e.preventDefault(); }
  if (e.code === 'Escape') {
    if (ctx.hud && ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) { ctx.hud.shopClose(); return; }
    camHalt(); if (ctx.hud) ctx.hud.pause(!state.paused), state.paused = !state.paused;
    state.pauseMenu = state.paused;   // F1: menu only here — not for dialog/harness pauses
  }
  if (e.code === 'KeyM' && ctx.hud && ctx.hud.toggleBigMap) ctx.hud.toggleBigMap();
  if (e.code === 'KeyN' && ctx.audio) { state.muted = !state.muted; ctx.audio.setMuted(state.muted); }
  // batch 2026-12-09: H = horn (riding), V = first-person, P = photo mode
  if (e.code === 'KeyH' && !e.repeat && ctx.player && ctx.player.state.vehicle &&
      !ctx.player.state.dead) {
    const vs = ctx.player.state.vehicle.state;
    if (ctx.traffic && ctx.traffic.honkAt) ctx.traffic.honkAt(vs.x, vs.z, 14);
    if (ctx.crowd && ctx.crowd.honkAt) ctx.crowd.honkAt(vs.x, vs.z, 14);   // walkers flinch / shout
    if (ctx.audio && ctx.audio.honk) ctx.audio.honk();
    e.preventDefault();
  }
  if (e.code === 'KeyV' && !e.repeat && ctx.player) {
    const c = ctx.player.camera; c.fpv = !c.fpv; c.snap = true;
    if (ctx.hud && ctx.hud.toast) ctx.hud.toast(c.fpv ? 'GÓC NHÌN THỨ NHẤT' : 'GÓC NHÌN THỨ BA',
      c.fpv ? 'First-person view' : 'Third-person view', '#9ad0ff');
    e.preventDefault();
  }
  if (e.code === 'KeyP' && !e.repeat && ctx.hud && ctx.hud.photoToggle) {
    ctx.hud.photoToggle();   // hides the whole HUD for screenshots; P again restores
    e.preventDefault();
  }
  // batch 2026-12-09 (race): R = start lake-ring race / dismiss results.
  // GATED (user 2026-12-09, 2 rounds: "đáng nhẽ phải theo thứ tự" + "phải thực
  // hiện từng nhiệm vụ 1 thì mới được vào... cốt chuyện không hợp lý"): free
  // race is a STORY REWARD — unlocks only after mission 5 "Đua xe hồ Tây",
  // the first race IN the story. Fresh game + R = lock toast, never a surprise
  // race; R still cancels a running race / dismisses results at any time.
  if (e.code === 'KeyR' && !e.repeat && ctx.race) {
    const ph = ctx.race.state.phase;
    if (ph === 'idle') {
      const done = (ctx.missions && ctx.missions.doneIds) || [];
      const raceStory = typeof done.indexOf === 'function' && done.indexOf(5) >= 0;
      if (!raceStory) {
        if (ctx.hud && ctx.hud.toast)
          ctx.hud.toast('Đua tự do đang khóa — hoàn thành NV5 "Đua xe hồ Tây" trước (nhấn L xem nhiệm vụ)',
            'Free race locked — finish mission 5 "West Lake scooter race" first (press L)', '#ff9d5c');
      } else if (ctx.player && !ctx.player.state.dead) {
        ctx.race.start();
        if (ctx.hud && ctx.hud.toast)
          ctx.hud.toast('CUỘC ĐUA BẮT ĐẦU', 'Race — 2 vòng quanh hồ Gươm', '#ffd54a');
      }
    } else if (ph === 'done') ctx.race.cancel();
    else if (ph === 'race' || ph === 'count') {
      // FIX S-12: comment above promised "R still cancels a running race at any
      // time" but running/count phases fell through silently — an abandoned race
      // ran forever with reload as the only recovery. cancel() is any->idle safe.
      ctx.race.cancel();
      if (ctx.hud && ctx.hud.toast)
        ctx.hud.toast('Đã hủy cuộc đua (nhấn R lại để đua tiếp)', 'Race canceled (R to start again)', '#ff9d5c');
    }
    e.preventDefault();
  }
  // story batch 2026-12-09: L = mission menu (4 chapters, 15 missions, player picks)
  if (e.code === 'KeyL' && !e.repeat && ctx.mmenu) { ctx.mmenu.toggle(); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => { if (KEY[e.code]) input[KEY[e.code]] = 0; if (e.code === 'KeyK') input.jump = 0; });
// ---- mouse/camera input: pointer lock (FPS-style) + drag-orbit fallback ----
const noLock = qs.has('nolock');   // test/dev hook: force drag-orbit only
let drag = null;
const camLocked = () => document.pointerLockElement === canvas;
function camHalt() {               // camera stops dead: no drag, no queued deltas
  drag = null; input.mouseDx = 0; input.mouseDy = 0;
}
canvas.addEventListener('pointerdown', (e) => {
  if (state.paused) return;
  drag = { x: e.clientX, y: e.clientY };
  // gate 1: clicking the canvas during play grabs the pointer, so orbiting
  // needs NO held button. Drag-orbit stays as the fallback when lock is denied.
  if (state.started && !noLock && !camLocked() && canvas.requestPointerLock) {
    try {
      const r = canvas.requestPointerLock();
      if (r && typeof r.catch === 'function') r.catch(() => { /* denied: fallback */ });
    } catch (e2) { /* denied: fallback */ }
  }
});
window.addEventListener('pointermove', (e) => {
  if (state.paused) { camHalt(); return; }
  if (camLocked()) {
    // locked: raw movement deltas orbit WITHOUT a held button (pointer lock)
    input.mouseDx += e.movementX || 0;
    input.mouseDy += e.movementY || 0;
    drag = { x: e.clientX, y: e.clientY };  // keep in sync; clientX is frozen while locked
    return;
  }
  if (!drag) return;                       // no button held -> camera stays put
  input.mouseDx += e.clientX - drag.x; input.mouseDy += e.clientY - drag.y;
  drag = { x: e.clientX, y: e.clientY };
});
window.addEventListener('pointerup', () => { drag = null; });
window.addEventListener('pointercancel', () => { drag = null; });
// unlock (Escape / programmatic / lost) -> camera stops: clear drag AND deltas
document.addEventListener('pointerlockchange', () => { if (!camLocked()) camHalt(); });
document.addEventListener('pointerlockerror', () => { drag = null; });
window.addEventListener('blur', camHalt);   // window lost focus -> camera stops
canvas.addEventListener('wheel', (e) => { ctx.zoom = clamp((ctx.zoom || 1) * (e.deltaY > 0 ? 1.1 : 0.9), 0.6, 2.2); }, { passive: true });

// ---------------- world modules ----------------
const ctx = { THREE, scene, camera, renderer, state, input, zoom: 1,
  city: null, traffic: null, weather: null, player: null, police: null,
  missions: null, hud: null, audio: null, demo: null, props: null, post: null,
  race: null, mmenu: null, addons: null };
// addons (src/addons/): self-contained features with a small hook API —
//   create(ctx) -> { key(e)?, start()?, update(h)?, frame(dt)? }
const addons = [];
ctx.addons = addons;
// night factor 0..1 for missions/HUD (lantern beacons etc.); fallback 1 = night-ish
Object.defineProperty(ctx, 'night', {
  get() { return ctx.weather && ctx.weather.night ? ctx.weather.night() : 1; },
});
ctx.lowfx = lowfx;
ctx.resize = () => resize();
window.addEventListener('resize', resize);
resize();

async function boot() {
  const [mCity, mWeather, mTraffic, mPlayer, mVeh, mPolice, mMis, mHud, mAudio,
    mDemo, mProps, mCrowd] =
    await Promise.all([
      mod('./world/20_city.js', 'city'), mod('./world/26_weather.js', 'weather'),
      mod('./world/25_traffic.js', 'traffic'), mod('./core/30_player.js', 'player'),
      mod('./core/32_vehicles.js', 'vehicles'), mod('./core/34_police.js', 'police'),
      mod('./core/40_missions.js', 'missions'), mod('./ui/50_hud.js', 'hud'),
      mod('./audio/60_audio.js', 'audio'),
      qs.has('demo') ? mod('./core/70_demo.js', 'demo') : Promise.resolve(null),
      mod('./world/27_props.js', 'props'), mod('./world/33_crowd.js', 'crowd'),
    ]);
  // F7: start the character library (11M GLB + retarget) concurrently with the OSM
  // build — its fetch/parse overlap buildOsmCity CPU time. Awaited at its original
  // spot (before createPlayer, which spawns riders via getLib()).
  const charLibP = (async () => {
    const m = await mod('./world/35_chars.js', 'chars');
    if (m) { try { await m.loadCharLib(THREE); } catch (e) { console.warn('charlib load failed', e); } }
    return m;
  })();
  // F7: kick post-processing, mission-menu and the whole addon import chain
  // concurrently with the OSM build. Fetch+eval overlap buildOsmCity CPU time,
  // so each await below resolves as a microtask instead of opening a
  // multi-second window in which rAF frames let tile streaming steal the boot
  // critical path. Creates still run at the original spots, in the same order.
  const postP = !lowfx
    ? import('./fx/28_post.js').catch((e) => { console.warn('[main] post-processing off:', e.message); return null; })
    : Promise.resolve(null);
  const mmP = import('./ui/51_mmenu.js').catch((e) => { console.warn('[main] mission menu off:', e.message); return null; });
  const osmOff = new Set(['boats', 'pursuit', 'metro', 'dressing', 'festival', 'life']);
  const addP = import('./addons/index.js').then(async (mA) => {
    const names = mA.ADDONS.filter((n) => !(osmMode && osmOff.has(n)));
    const mods = await Promise.all(names.map((n) => import(`./addons/${n}.js`)
      .catch((e) => { console.warn('[main] addon off:', n, '-', e.message); return null; })));
    return { names, mods };
  }).catch((e) => { console.warn('[main] addons off:', e.message); return null; });
  if (osmMode) {
    try {
      const mOsm = await import('./world/osm/index.js');
      ctx.city = await mOsm.buildOsmCity(THREE, { rng: mulberry32(7) });
      scene.add(ctx.city.group);
      ctx.osm = ctx.city.osm; // GH.osm.place(id) / GH.osm.street(name)
    } catch (e) { console.warn('[main] OSM city off:', e.message); }
  }
  if (!ctx.city && mCity) { ctx.city = mCity.buildCity(THREE, { rng: mulberry32(7) }); scene.add(ctx.city.group); }
  if (mWeather) ctx.weather = mWeather.buildWeather(THREE, scene, { camera });
  if (mProps && ctx.city && !osmMode) {
    ctx.props = mProps.buildProps(THREE, ctx.city, {});
    scene.add(ctx.props.group);
  }
  // round 4: CC0 character library (Quaternius GLB + UAL retargeted anims).
  // Must load BEFORE crowd/player so they can spawn real characters via getLib().
  // F7: kicked off with the OSM build above; await here (order unchanged).
  const mChars = await charLibP;
  // pedestrians + motorbike swarm + sidewalk clutter (round-3 BỔ SUNG)
  if (mCrowd && ctx.city && !osmMode) {
    ctx.crowd = mCrowd.buildCrowd(THREE, ctx.city, {});
    scene.add(ctx.crowd.group);
  }
  // round 4 §2: near-detail scooters with real CC0 riders around the lake
  if (!osmMode) try {
    const mFleet = await import('./world/37_scootfleet.js');
    ctx.fleet = mFleet.buildScootFleet(THREE, {});
    scene.add(ctx.fleet.group);
  } catch (e) { console.warn('[main] scooter fleet off:', e.message); }
  // post-processing (skipped on lowfx); failure degrades to direct rendering
  if (!lowfx) {
    try {
      const mPost = await postP;
      if (mPost) ctx.post = mPost.buildPost(THREE, renderer, scene, camera);
    } catch (e) { console.warn('[main] post-processing off:', e.message); }
  }
  // traffic + player groups are world-space: without scene.add they never render
  if (mTraffic && ctx.city) {
    ctx.traffic = mTraffic.buildTraffic(THREE, ctx.city, {});
    scene.add(ctx.traffic.group);
  }
  if (mPlayer && ctx.city) {
    ctx.player = mPlayer.createPlayer(THREE, ctx.city, {});
    scene.add(ctx.player.group);
  }
  if (mVeh) {
    ctx.vehicleTypes = mVeh.buildVehicleTypes(THREE);
    if (ctx.city && mVeh.setVehicleWorld) mVeh.setVehicleWorld(ctx.city);
  }
  if (mPolice && ctx.city) ctx.police = mPolice.createPolice(THREE, ctx.city, {});
  if (mHud) { ctx.hud = mHud.createHUD(ctx); ctx.hud.mount(uiRoot);
    ctx.hud.showTitle(() => startGame()); }
  // missions run under ?map=osm too: they read city.pois (oq/turtle/tayLake/
  // longBien/baDinh/trainSt/lanterns/marketSpots + roads.rings), all derived
  // from real OSM places in build.mjs — see QWEN_DONE_osm.txt for the rest
  if (mMis) ctx.missions = mMis.createMissions(ctx);
  if (mAudio) ctx.audio = mAudio.createAudio();
  if (mDemo) ctx.demo = mDemo.createDemo(ctx);
  if (ctx.missions && ctx.missions.load) ctx.missions.load();
  // race mode (batch 2026-12-09): created last so player/hud/audio ctx are live
  if (!osmMode) try {
    const mRace = await import('./core/38_race.js');
    if (mRace && mRace.createRace) ctx.race = mRace.createRace(ctx);
  } catch (e) { console.warn('[main] race mode off:', e.message); }
  // mission menu (story batch 2026-12-09): DOM overlay, self-pausing; needs ctx.missions + hud
  // (pure DOM, no coordinates — also runs under ?map=osm)
  try {
    const mMM = await mmP;
    if (mMM && mMM.createMissionMenu) ctx.mmenu = mMM.createMissionMenu(ctx);
  } catch (e) { console.warn('[main] mission menu off:', e.message); }
  try {
    // F7: the import chain (addons/index.js + every addon module) was kicked
    // off with the OSM build above; create() still runs here in ADDONS order,
    // and per-addon failures degrade exactly as before.
    const mA = await addP;
    if (mA) {
      mA.mods.forEach((m, i) => {
        const name = mA.names[i];
        if (!m) return;
        try {
          const a = m.create(ctx);
          if (a) { a.id = a.id || name; addons.push(a); }
        } catch (e) { console.warn('[main] addon off:', name, '-', e.message); }
      });
    }
  } catch (e) { console.warn('[main] addons off:', e.message); }
  // ?map=osm: the map's own UI addons (street minimap, street-name plates)
  if (ctx.city && ctx.city.createAddons) for (const a of ctx.city.createAddons(ctx)) addons.push(a);
  // shadows + sky-based environment map
  shadowize(ctx.city && ctx.city.group);
  shadowize(ctx.traffic && ctx.traffic.group);
  shadowize(ctx.player && ctx.player.group);
  shadowize(ctx.police && ctx.police.group);
  shadowize(ctx.props && ctx.props.group);
  loadEnv();
  loadSave();
  window.GH = ctx;
  window.ghStart = startGame;
  window.ready = true;
}

function startGame() {
  if (state.started) return;
  state.started = true;
  if (ctx.audio) ctx.audio.start();
  if (ctx.hud) ctx.hud.visible(true);
  // ghStart()/programmatic start must also dismiss the title overlay
  // (the BẮT ĐẦU button hides it in hud.js, but headless tests call ghStart).
  if (ctx.hud && ctx.hud.hideTitle) ctx.hud.hideTitle();
  const p = ctx.city && ctx.city.pois ? ctx.city.pois.start : { x: 340, z: -120, heading: 0 };
  if (ctx.player) {
    ctx.player.teleport(p.x, p.z, p.heading);
    if (ctx.vehicleTypes) {
      const v = ctx.vehicleTypes.scooter({ x: p.x + 1.2, z: p.z, heading: p.heading });
      ctx.player.attachVehicle(v);
      ctx.startVehicle = v;   // the player's own scooter (addons may dismount before start())
    }
  }
  if (qs.has('demo') && ctx.demo) ctx.demo.reset();
  for (const a of addons) if (a.start) a.start();
  // menu-only missions (user 2026-12-09): tell the player once that the L
  // board is the ONLY way to start a mission (beacons are hints now).
  if (ctx.hud && ctx.hud.toast) ctx.hud.toast(
    'Nhấn L — BẢNG NHIỆM VỤ: chọn nhiệm vụ để bắt đầu',
    'Press L — mission board: pick a mission to start it', '#ffd54a');
}

// ---------------- street shop (user 2026-12-09: "có tiền thì mua được gì") ----
const SHOP_ITEMS = [
  { id: 'rice', vi: 'Cơm tấm', en: 'Rice plate (+40 HP)', cost: 25000 },
  { id: 'nuoc', vi: 'Nước dừa', en: 'Coconut water (+12 HP)', cost: 10000 },
  { id: 'gay', vi: 'Gậy tre', en: 'Bamboo stick — melee reach ×2, loot ×2', cost: 120000, once: 'weapon' },
  { id: 'mu', vi: 'Mũ bảo hiểm', en: 'Helmet — crash damage −40%', cost: 80000, once: 'helmet' },
];
function toggleShop() {
  if (!ctx.hud) return;
  if (ctx.hud.shopIsOpen && ctx.hud.shopIsOpen()) { ctx.hud.shopClose(); return; }
  const ps = ctx.player ? ctx.player.state : null;
  const vend = (ctx.traffic && ctx.traffic.vendors) || [];
  let near = false;
  if (ps) for (const v of vend) {
    const dx = v.x - ps.x, dz = v.z - ps.z;
    if (dx * dx + dz * dz < 16) { near = true; break; }        // within 4 m
  }
  if (!near) {
    if (ctx.hud.toast) ctx.hud.toast('Không có hàng gần đây', 'No vendor nearby — walk up to a street stall');
    return;
  }
  ctx.hud.shopOpen(SHOP_ITEMS, buyItem);
}
function buyItem(item) {
  const ps = ctx.player ? ctx.player.state : null;
  if (!ps || !ctx.hud) return;
  if (item.once === 'weapon' && ps.weapon) { ctx.hud.toast('Đã có gậy rồi', 'You already carry the stick'); return; }
  if (item.once === 'helmet' && ps.helmet) { ctx.hud.toast('Đã đội mũ rồi', 'You already wear a helmet'); return; }
  if ((ps.money || 0) < item.cost) { ctx.hud.toast('Không đủ tiền!', 'Not enough money!', '#ff5544'); return; }
  ps.money -= item.cost;
  if (item.id === 'rice') ps.health = Math.min(100, ps.health + 40);
  else if (item.id === 'nuoc') ps.health = Math.min(100, ps.health + 12);
  else if (item.id === 'gay') ps.weapon = 'stick';
  else if (item.id === 'mu') ps.helmet = true;
  ctx.hud.toast('Đã mua: ' + item.vi, 'Bought: ' + item.en, '#8f8');
}

// ---------------- save ----------------
const SAVE_KEY = 'hanoi36_save';
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && ctx.player) {
      ctx.player.state.money = s.money || 0; state.lang = s.lang || 'vi';
      ctx.player.state.weapon = s.weapon || null;      // shop items persist
      ctx.player.state.helmet = !!s.helmet;
    }
    if (s && state.lang !== 'vi' && ctx.hud) ctx.hud.setLang(state.lang);
  } catch { /* fresh start */ }
}
function saveGame() {
  try {
    const money = ctx.player ? ctx.player.state.money : 0;
    const psv = ctx.player ? ctx.player.state : null;
    const m = ctx.missions;
    let done = [];
    if (m) done = typeof m.doneIds === 'function' ? m.doneIds() : (m.doneIds || m.completed || []);
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      money, done, lang: state.lang, muted: state.muted,
      weapon: psv ? (psv.weapon || null) : null, helmet: !!(psv && psv.helmet),
    }));
  } catch { /* private mode */ }
}
setInterval(() => { if (state.started) saveGame(); }, 10000);
window.addEventListener('visibilitychange', () => { if (state.started) saveGame(); });

// ---------------- loop ----------------
const H = 1 / 60;
let acc = 0, last = performance.now();
function step(h) {
  state.t += h;
  state.dayT += h / TUN.dayLen * (state.dayT >= 0.5 ? TUN.nightSpeed : 1);
  // count whole days so the weather gets a running clock (its rain schedule
  // is rolled per day; a clock that wraps daily replays the same day forever)
  if (state.dayT >= 1) { state.dayT -= 1; state.dayN = (state.dayN || 0) + 1; }
  const tTouch = ctx.hud && ctx.hud.touchState;
  // touch buttons override ONLY the keys actually held: tState is always an
  // all-zero object, so a plain {...input, ...tState} spread killed keyboard
  // input on desktop (found by playtest 2026-12-09)
  let i = input;
  if (tTouch) {
    i = { ...input };
    for (const k in tTouch) if (tTouch[k]) i[k] = tTouch[k];
  }
  // F1: surface quick taps that landed since the previous step (see pressBuf).
  // Copied so real input flags stay truthful for level consumers (f/b/run).
  let tap = false;
  for (const k in pressBuf) if (pressBuf[k]) { tap = true; break; }
  if (tap) {
    if (i === input) i = { ...input };
    for (const k in pressBuf) if (pressBuf[k]) i[k] = 1;
  }
  // weather phase is driven by dayT (0 sunrise .25 noon .5 sunset .75 midnight)
  if (ctx.weather) ctx.weather.update(h, ((state.dayN || 0) + state.dayT) * TUN.dayLen, state.dayT);
  if (ctx.traffic) ctx.traffic.update(h, ctx, ctx.player ? ctx.player.state : null);
  if (ctx.player) ctx.player.update(h, i, ctx);
  // player.update CONSUMES (zeroes) mouseDx/mouseDy on the object it receives.
  // When the touch UI forces a copy (tState exists on desktop too!), the real
  // input kept its deltas forever and every substep re-applied the whole
  // history -> camera spun round and round ("di chuột bị quay vòng vòng",
  // user report 2026-12-09). Write the consumption back to the real input.
  if (i !== input) { input.mouseDx = i.mouseDx; input.mouseDy = i.mouseDy; }
  if (ctx.police) ctx.police.update(h, ctx, ctx.player ? ctx.player.state : null);
  if (ctx.missions) ctx.missions.update(h);
  if (ctx.city) ctx.city.update(h, state.t, camera.position);
  if (ctx.crowd) ctx.crowd.update(h, ctx);
  if (ctx.fleet) ctx.fleet.update(h, camera.position);   // camPos: fleet distance cull
  if (ctx.race) ctx.race.update(h);
  if (ctx.props) ctx.props.update(h, ctx);
  if (ctx.demo) ctx.demo.update(h, ctx.player, ctx);
  for (const a of addons) if (a.update) a.update(h);
  if (ctx.player && ctx.player.state.onFoot === false) {
    const v = ctx.player.state.vehicle;
    if (v && ctx.audio) ctx.audio.engine(v.type, v.state ? v.state.speed : 0, i.f || 0);
  } else if (ctx.audio) ctx.audio.stopEngine();
  if (tap) for (const k in pressBuf) pressBuf[k] = 0;   // F1: latch consumed
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    acc += dt;
    let n = 0;
    while (acc >= H && n < 4) { step(H); acc -= H; n++; }
    if (n === 4) acc = 0;
  }
  if (ctx.freeCam && ctx.freeCam.p && ctx.freeCam.l) { // cinematic override for shots/capture
    camera.position.set(ctx.freeCam.p[0], ctx.freeCam.p[1], ctx.freeCam.p[2]);
    camera.lookAt(ctx.freeCam.l[0], ctx.freeCam.l[1], ctx.freeCam.l[2]);
  } else if (ctx.player) {
    const c = ctx.player.camera;
    if (c && typeof c.update === 'function') c.update(camera, dt);
    else if (typeof c === 'function') c(camera, dt);
  }
  // dt=0 refresh: re-aim sun/sky at the CURRENT camera even while paused
  // (shots freeze the sim; without this the shadow box lags one camera behind)
  if (ctx.weather) ctx.weather.update(0, ((state.dayN || 0) + state.dayT) * TUN.dayLen, state.dayT);
  applyEnvIntensity();
  for (const a of addons) if (a.frame) a.frame(dt);
  if (ctx.post && ctx.post.enabled) ctx.post.render();
  else renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// ---------------- capture hook (gameplay.mp4) ----------------
window.__captureRaw = () => {
  if (ctx.post && ctx.post.enabled) ctx.post.render();
  else renderer.render(scene, camera);
  const gl = renderer.getContext();
  const w = renderer.domElement.width, h = renderer.domElement.height;
  const buf = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  // readPixels fills rows bottom-to-top; flip Y here or the video comes out
  // upside down (page.screenshot() in shots.py does not have this problem).
  const rgb = new Uint8Array(w * h * 3);
  const rowBytes = w * 4;
  for (let y = 0; y < h; y++) {
    let s = (h - 1 - y) * rowBytes, d = y * w * 3;
    for (let x = 0; x < w; x++) {
      rgb[d] = buf[s]; rgb[d + 1] = buf[s + 1]; rgb[d + 2] = buf[s + 2];
      s += 4; d += 3;
    }
  }
  let s = '';
  const CH = 0x8000;
  for (let i = 0; i < rgb.length; i += CH) s += String.fromCharCode.apply(null, rgb.subarray(i, i + CH));
  return { w, h, b64: btoa(s) };
};
window.__demoStep = (dt) => { // advance demo sim without rAF (capture mode)
  let n = Math.max(1, Math.round(dt / H));
  while (n-- > 0) step(H);
};

boot();
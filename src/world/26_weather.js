// 26_weather.js — day/night cycle, sky dome, night neon/lanterns/smoke, rain showers.
// Exports buildWeather(THREE, scene, opts). No top-level side effects.
// update(dt, t) allocates nothing per frame.
import { KIT, LAYOUT, TUN, mulberry32, clamp, lerp, damp } from '../core/00_const.js';

const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;

export function buildWeather(THREE, scene, opts = {}) {
  const seed = opts.seed ?? 777;
  const rng = mulberry32(seed);
  const dayLen = TUN.dayLen;
  const oq = LAYOUT.oq;

  // scratch (no per-frame allocation)
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _v = new THREE.Vector3(), _s = new THREE.Vector3();
  function setS(mesh, i, x, y, z, h, sx, sy, sz) {
    _e.set(0, h, 0); _q.setFromEuler(_e); _v.set(x, y, z); _s.set(sx, sy, sz);
    _m.compose(_v, _q, _s); mesh.setMatrixAt(i, _m);
  }

  // ---- sun + hemisphere (sun casts a 2048 shadow box that follows the camera) ----
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.0);
  sun.position.set(400, 500, 120);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  {
    const sc = sun.shadow.camera;
    sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80;
    sc.near = 10; sc.far = 460;
    sc.updateProjectionMatrix();
  }
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  const hemi = new THREE.HemisphereLight(0xbfd8e8, 0x6b5335, 0.5);
  scene.add(sun, sun.target, hemi);
  // place the sun at focus + dir * DIST so the ±60 m shadow box hugs the player
  const SUN_DIST = 220;
  // half = half the box size, ahead = how far the box centre sits in front of the
  // camera (what is behind the camera needs no crisp shadows). perf.js sets both.
  const box = { half: 80, ahead: 0 };
  const sunDir = new THREE.Vector3(0.5, 0.8, 0.3);
  const _lx = new THREE.Vector3(), _ly = new THREE.Vector3();
  function setShadowBox(half, ahead) {
    box.half = half; box.ahead = ahead;
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -half; sc.right = sc.top = half;
    sc.updateProjectionMatrix();
  }
  function placeSun(fx, fz, dx, dy, dz) {
    sunDir.set(dx, dy, dz).normalize();
    let fy = 0;
    if (box.ahead && opts.camera) {
      const e = opts.camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1;
      fx -= e[8] / l * box.ahead; fz -= e[10] / l * box.ahead;
      // move the box in whole shadow texels, or shadow edges crawl while driving
      const tx = 2 * box.half / sun.shadow.mapSize.x;
      _lx.set(sunDir.z, 0, -sunDir.x).normalize(); _ly.crossVectors(sunDir, _lx);
      const a = fx * _lx.x + fz * _lx.z, b = fx * _ly.x + fz * _ly.z;
      const da = Math.round(a / tx) * tx - a, db = Math.round(b / tx) * tx - b;
      fx += _lx.x * da + _ly.x * db; fy = _ly.y * db; fz += _lx.z * da + _ly.z * db;
    }
    sun.target.position.set(fx, fy, fz);
    sun.position.set(fx + sunDir.x * SUN_DIST, fy + sunDir.y * SUN_DIST, fz + sunDir.z * SUN_DIST);
  }

  // ---- sky dome (gradient shader) ----
  const skyGeo = new THREE.SphereGeometry(1500, 24, 12);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(KIT.skyDay) },
      uBot: { value: new THREE.Color(KIT.fogDay) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.3) },
      uNight: { value: 0 },
      uTime: { value: 0 },
      uDusk: { value: 0 },
      uRain: { value: 0 },    // my1: rain cover — hides stars, greys the clouds
    },
    vertexShader: `varying vec3 vP;
      void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w; }`,   // exactly on the far plane, see renderOrder below
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBot; uniform vec3 uSunDir;
      uniform float uNight; uniform float uTime; uniform float uDusk; uniform float uRain; varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                   mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++){ v += a * vnoise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      void main(){
        vec3 d = normalize(vP);
        float h = clamp(d.y, -1.0, 1.0);
        float k = pow(clamp(h, 0.0, 1.0), 0.55);
        vec3 c = mix(uBot, uTop, k);
        if (h < 0.0) c = mix(uBot, uBot * 0.55, clamp(-h * 3.0, 0.0, 1.0));
        // sun / moon disc + halo (direction synced to the DirectionalLight)
        float sd = clamp(dot(d, uSunDir), 0.0, 1.0);
        float disc = smoothstep(0.99935, 0.99965, sd);
        float halo = pow(sd, 260.0) * 0.55 + pow(sd, 22.0) * 0.16;
        vec3 sc = mix(vec3(1.0, 0.96, 0.86), vec3(0.72, 0.78, 1.0), uNight);
        c += sc * (disc * 2.4 + halo) * (1.0 - uNight * 0.4);
        // golden-hour horizon glow on the sun side
        vec3 duskC = vec3(1.0, 0.45, 0.18);
        float sideK = pow(clamp(dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4)) * 0.5 + 0.5, 0.0, 1.0), 3.0);
        c += duskC * uDusk * (0.25 + sideK) * exp(-max(h, 0.0) * 4.5) * 0.7;
        c *= 1.0 - 0.3 * uDusk * smoothstep(0.0, 0.45, h);
        c = mix(c, vec3(0.24, 0.22, 0.46), uDusk * 0.65 * smoothstep(0.06, 0.55, h));   // violet zenith
        // moon: soft blue halo + faint mare blotches on the disc
        if (uNight > 0.5) {
          float md = smoothstep(0.99880, 0.99920, sd);
          float mare = 0.75 + 0.25 * vnoise(d.xy * 900.0);
          c += vec3(0.80, 0.86, 1.0) * (md * 1.6 * mare + pow(sd, 90.0) * 0.12) * uNight;
        }
        // stars (night only, gentle twinkle)
        if (uNight > 0.03 && h > 0.02) {
          vec2 sp = d.xz / (d.y + 0.55) * 42.0;
          vec2 cell = floor(sp), fp = fract(sp) - 0.5;
          float st = hash(cell + 7.31);
          vec2 off = (vec2(hash(cell + 1.7), hash(cell + 3.13)) - 0.5) * 0.7;
          float tw = 0.55 + 0.45 * sin(uTime * (1.5 + st * 4.0) + st * 40.0);
          float star = step(0.90, st) * smoothstep(0.10, 0.0, length(fp - off)) * tw;
          c += vec3(0.9, 0.93, 1.0) * star * uNight * (1.0 - uRain * 0.95) * smoothstep(0.02, 0.25, h);
        }
        // drifting clouds (fade out at night)
        if (h > 0.015) {
          vec2 cuv = d.xz / (d.y + 0.14) * 0.85 + vec2(uTime * 0.0042, uTime * 0.0016);
          float cl = fbm(cuv * 1.35);
          float cm = smoothstep(0.54, 0.80, cl) * smoothstep(0.015, 0.14, h) * (1.0 - uNight * 0.88 * (1.0 - uRain));
          vec3 cc = mix(uBot, vec3(1.02), 0.72) * (1.0 - uNight * 0.8);
          // my1: overcast = flat grey lid, keeps clouds readable at night in rain
          cc = mix(cc, vec3(0.30, 0.33, 0.36), uRain * 0.85);
          // sunset: clouds lit pink-orange from below, brightest toward the sun
          cc = mix(cc, vec3(1.0, 0.52, 0.36) * (0.8 + 0.6 * sideK), uDusk * (0.45 + 0.4 * sideK));
          c = mix(c, cc, cm * (0.5 + 0.2 * uDusk));
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  // drawn after the other solid objects: the cloud/star shader then only runs on
  // pixels where the sky is really visible, not behind every house
  sky.frustumCulled = false; sky.renderOrder = 1000;
  scene.add(sky);

  // ---- fog (colour + density follow the cycle / rain) ----
  if (!scene.fog) scene.fog = new THREE.FogExp2(KIT.fogDay, 0.0013);

  const _ct = new THREE.Color(), _cb = new THREE.Color(), _cf = new THREE.Color();
  // night is purple-black (local override; KIT stays untouched for other modules)
  // code122 loi 8: night floor lifted (was 0x160b24/0x120a1c/0x3a3550 = pitch
  // black, road unreadable past ~15 m) — still reads as night, road visible at 40 m
  // code144 loi 2: night = deep blue (xanh đậm), not purple-brown; ground
  // bounce cool blue-grey so the road never reads brown at night
  const cDay = new THREE.Color(KIT.skyDay), cDusk = new THREE.Color(0xe89a5a), cNight = new THREE.Color(0x16233f); // my1: amber dusk, not violet; night lifted warm
  const fDay = new THREE.Color(KIT.fogDay), fNight = new THREE.Color(0x0a1730);
  const gDay = new THREE.Color(0x6b5335), gNight = new THREE.Color(0x4a3b2e); // code141 loi 8: night ground bounce up; my1: warm brown, not cool blue
  const wDay = new THREE.Color(0xffdcb4), wDusk = new THREE.Color(0xff9a4a), wMoon = new THREE.Color(0x9fb4ff);
  const _cRain = new THREE.Color(0x39424a);   // my1: overcast grey — rain sky/fog must not stay star-black blue
  const white = new THREE.Color(0xffffff);

  let forcedNight = null;   // setNight(k) override
  let nightK = 0;
  let lastT = 0;
  let audio = opts.audio || null;

  // ---- rain schedule (deterministic per day cycle) ----
  const rain = { cycle: -1, showers: [], intensity: 0, wet: 0, forceUntil: 0 };
  function rollShowers(ci) {
    const out = [];
    const r = mulberry32(seed + ci * 977 + 13);
    if (r() < TUN.rainChance) {
      const n = r() < 0.25 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        out.push({ s: r() * (dayLen - 100), d: 40 + r() * 30 });
      }
    }
    return out;
  }
  function rollCycle(ci) { rain.showers = rollShowers(ci); }
  // rain target (0..1) the schedule gives at sim time t — same rule as update();
  // pure read, used by the phone forecast (does not touch the live state)
  function rainAt(t) {
    const ci = Math.floor(t / dayLen);
    const list = ci === rain.cycle ? rain.showers : rollShowers(ci);
    const local = mod(t, dayLen);
    let v = 0;
    for (const sh of list) {
      if (local >= sh.s && local <= sh.s + sh.d) {
        v = Math.max(v, clamp(Math.min((local - sh.s) / 6, (sh.s + sh.d - local) / 10, 1), 0, 1));
      }
    }
    if (rain.forceUntil > lastT && mod(t - lastT, dayLen) < rain.forceUntil - lastT) v = 1;
    return v;
  }

  // ---- rain streaks (instanced) ----
  const RAIN_N = 700, RAIN_R = 55, RAIN_H = 42;
  const rainGeo = new THREE.BoxGeometry(0.022, 1.9, 0.022);
  rainGeo.rotateZ(0.08); rainGeo.rotateX(0.05);   // light wind slant
  const rainAlpha = new THREE.DataTexture(new Uint8Array([40, 40, 40, 255, 255, 255, 255, 255,
    150, 150, 150, 255, 0, 0, 0, 255]), 1, 4);   // fades at both ends, brightest near the head
  rainAlpha.needsUpdate = true; rainAlpha.magFilter = THREE.LinearFilter;
  const rainMat = new THREE.MeshBasicMaterial({ color: 0xdfeef8, transparent: true, opacity: 0,
    depthWrite: false, alphaMap: rainAlpha });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_N);
  rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rainMesh.frustumCulled = false; rainMesh.visible = false;
  scene.add(rainMesh);
  const rainPos = new Float32Array(RAIN_N * 3);
  const rainSpd = new Float32Array(RAIN_N);
  for (let i = 0; i < RAIN_N; i++) {
    rainPos[i * 3] = (rng() - 0.5) * 2 * RAIN_R;
    rainPos[i * 3 + 1] = rng() * RAIN_H;
    rainPos[i * 3 + 2] = (rng() - 0.5) * 2 * RAIN_R;
    rainSpd[i] = 20 + rng() * 8;
  }
  const _center = { x: 0, z: 0 };
  function rainCenter() {
    const cam = opts.camera;
    if (cam && cam.position) { _center.x = cam.position.x; _center.z = cam.position.z; }
    else if (typeof opts.playerPos === 'function') {
      const p = opts.playerPos();
      if (p) { _center.x = p.x; _center.z = p.z; }
    }
  }

  // ---- night: neon strips in the Old Quarter ----
  const NEON_N = 380;
  const neonGeo = new THREE.BoxGeometry(1, 1, 1);
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  neonMat.color.multiplyScalar(1.7);   // >1 so neon survives into the HDR buffer and blooms
  const neonTime = { value: 0 };
  // VIEC: late night (23:00-05:00) most shop signs sleep — uLate ramps 0..1
  // and each tube decides by its own hash whether it switched off
  const uLate = { value: 0 };
  neonMat.onBeforeCompile = (sh) => {
    sh.uniforms.uNTime = neonTime;
    sh.uniforms.uLate = uLate;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uNTime; uniform float uLate; varying float vNFlick;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float id = float(gl_InstanceID);
          float hh = fract(sin(id * 12.9898) * 43758.5453);
          float buzz = 0.9 + 0.1 * sin(uNTime * (5.0 + hh * 9.0) + hh * 60.0);
          // ~7% broken tubes: stutter off/on in bursts
          float br = step(0.93, hh) * step(0.55, fract(sin(floor(uNTime * 9.0 + hh * 40.0) * 7.13 + hh) * 9187.3));
          float burst = step(0.6, sin(uNTime * 0.7 + hh * 20.0));
          vNFlick = buzz * (1.0 - 0.85 * br * burst);
          // deep night: ~62% of the signs go dark (the rest keep buzzing)
          float slept = step(hh, uLate * 0.62);
          vNFlick = mix(vNFlick, vNFlick * 0.03 + 0.01, slept);
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vNFlick;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vNFlick;');
  };
  const neonMesh = new THREE.InstancedMesh(neonGeo, neonMat, NEON_N);
  neonMesh.frustumCulled = false; neonMesh.visible = false;
  scene.add(neonMesh);
  {
    let n = 0;
    const put = (x, y, z, h, sx, sy, sz) => {
      if (n >= NEON_N) return;
      setS(neonMesh, n, x, y, z, h, sx, sy, sz);
      _ct.setHex(KIT.neon[(rng() * KIT.neon.length) | 0]);
      neonMesh.setColorAt(n, _ct);
      n++;
    };
    // every sign hangs on a real house front: a tube over the shop, or a short
    // blade sign beside the first-floor windows. Free-standing bars used to float
    // in the street and looked just like the light columns that mark a mission.
    const F = (opts.city && opts.city.oqFaces) || [];
    for (let i = 0; i < NEON_N && F.length; i++) {
      const f = F[(i * 7919) % F.length], side = rng() < 0.5 ? -1 : 1;
      if (i % 5 < 3) put(f.x, 3.5 + rng() * 0.25, f.z + f.fs * 0.14, 0, Math.max(1.2, f.w * (0.55 + rng() * 0.3)), 0.16, 0.1);
      else put(f.x + side * (f.w / 2 - 0.35), 5.3 + rng() * 0.7, f.z + f.fs * 0.5, 0, 0.12, 1.3 + rng() * 0.8, 0.7);
    }
    neonMesh.count = n;
    neonMesh.instanceColor.needsUpdate = true;
  }

  // ---- night: red lantern strings over streets ----
  // code144 loi 1: big flat x1.6 spheres read as orange blobs in night shots;
  // smaller + dimmer + denser so strings read as lanterns, not floating discs
  const lanGeo = new THREE.SphereGeometry(0.16, 8, 6); lanGeo.scale(1, 1.12, 1);
  const lanMat = new THREE.MeshBasicMaterial({ color: KIT.lantern, transparent: true, opacity: 0 });
  lanMat.color.multiplyScalar(0.95);
  const lanList = [];
  const addString = (cx, cz, horiz) => {
    const span = 15, nL = 12;
    for (let i = 0; i < nL; i++) {
      const u = i / (nL - 1), along = (u - 0.5) * span;
      lanList.push(horiz ? cx + along : cx, 6.4 - Math.sin(Math.PI * u) * 0.8, horiz ? cz : cz + along);
    }
  };
  for (let k = 0; k < 14; k++) {
    addString(oq.x0 + 30 + rng() * (oq.x1 - oq.x0 - 60), oq.z0 + 30 + rng() * (oq.z1 - oq.z0 - 60), rng() < 0.5);
  }
  // guaranteed strings over the camera rows used by tools/shots.py
  for (const [fx, fz] of [[470, -184], [560, -184], [650, -184], [440, -122], [620, -246], [506, -60]])
    addString(fx, fz, true);
  for (const fx of [360, 390, 450, 510, 570]) addString(fx, -184, false);  // cross the shot-05 sight line
  for (let k = 0; k < 5; k++) {                                 // a few over the lake shore road
    const ang = rng() * Math.PI * 2;
    addString(Math.cos(ang) * 285, Math.sin(ang) * 245, rng() < 0.5);
  }
  const LAN_N = lanList.length / 3;
  const lanMesh = new THREE.InstancedMesh(lanGeo, lanMat, LAN_N);
  lanMesh.frustumCulled = false; lanMesh.visible = false;
  for (let i = 0; i < LAN_N; i++) setS(lanMesh, i, lanList[i * 3], lanList[i * 3 + 1], lanList[i * 3 + 2], 0, 1, 1, 1);
  lanMesh.instanceMatrix.needsUpdate = true;
  scene.add(lanMesh);

  // ---- night: street-food smoke (additive billboards, shader-animated) ----
  const SMOKE_N = 46;
  const smokeGeo = new THREE.PlaneGeometry(1, 1);
  smokeGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(SMOKE_N), 1));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `attribute float aPhase;
      uniform float uTime;
      varying float vA; varying vec2 vUv;
      void main(){
        vUv = uv;
        float pr = fract(uTime * 0.07 + aPhase);
        vec4 wp = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 c = wp.xyz + vec3(sin(uTime * 0.5 + aPhase * 40.0) * 0.7, pr * 7.0, cos(uTime * 0.4 + aPhase * 31.0) * 0.6);
        float sc = mix(0.7, 2.8, pr);
        vA = (1.0 - pr) * pr * 4.0;
        vec4 mv = viewMatrix * vec4(c, 1.0);
        mv.xy += position.xy * sc;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uOpacity; varying float vA; varying vec2 vUv;
      void main(){
        float d = length(vUv - 0.5);
        float a = smoothstep(0.5, 0.06, d) * vA * uOpacity;
        gl_FragColor = vec4(0.62, 0.6, 0.57, a);
      }`,
  });
  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, SMOKE_N);
  smokeMesh.frustumCulled = false; smokeMesh.visible = false;
  {
    const pois = opts.pois || (opts.city && opts.city.pois) || {};
    const spots = (pois.stoolSpots && pois.stoolSpots.length) ? pois.stoolSpots : null;
    const mkt = (pois.marketSpots && pois.marketSpots.length) ? pois.marketSpots : null;
    const all = (spots && mkt) ? spots.concat(mkt) : (spots || mkt || null);
    for (let i = 0; i < SMOKE_N; i++) {
      let x, z;
      if (all) { const s = all[i % all.length]; x = s.x + (rng() - 0.5) * 12; z = s.z + (rng() - 0.5) * 12; }
      else { x = oq.x0 + rng() * (oq.x1 - oq.x0); z = oq.z0 + rng() * (oq.z1 - oq.z0); }
      setS(smokeMesh, i, x, 0.6, z, 0, 1, 1, 1);
      smokeGeo.attributes.aPhase.array[i] = rng();
    }
    smokeGeo.attributes.aPhase.needsUpdate = true;
    smokeMesh.instanceMatrix.needsUpdate = true;
  }
  scene.add(smokeMesh);
  // ---- per-frame update (zero allocation) ----
  // dayTArg: optional state.dayT (0 = 06:00) so late-night sign sleep can key
  // off wall-clock hour; main.js already passes it
  function update(dt, t, dayTArg) {
    lastT = t;
    dt = clamp(dt, 0, 0.1);
    const p = mod(t, dayLen) / dayLen;
    const a = p * Math.PI * 2;
    const elev = Math.sin(a);                                  // 0 sunrise, .25 noon, .5 sunset, .75 midnight
    const day = smoothstep(-0.08, 0.22, elev);
    nightK = forcedNight !== null ? forcedNight : 1 - day;
    const dusk = clamp(1 - Math.abs(elev) / 0.28, 0, 1);

    // sky + fog colours
    _ct.copy(cNight).lerp(cDay, day).lerp(cDusk, dusk * 0.85);
    _cb.copy(_ct).lerp(white, 0.10 + 0.06 * day);
    if (rain.intensity > 0.01) {
      const k = 1 - 0.4 * rain.intensity;
      _ct.lerp(_cRain, rain.intensity * 0.85).multiplyScalar(k);
      _cb.lerp(_cRain, rain.intensity * 0.85).multiplyScalar(k);
    }
    skyMat.uniforms.uRain.value = rain.intensity;
    skyMat.uniforms.uTop.value.copy(_ct);
    skyMat.uniforms.uBot.value.copy(_cb);
    skyMat.uniforms.uNight.value = nightK;
    skyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uDusk.value = dusk * (1 - 0.7 * rain.intensity);
    if (opts.camera && opts.camera.position) sky.position.copy(opts.camera.position);

    // fog colour blended toward the horizon band so distance melts into the sky
    _cf.copy(fNight).lerp(fDay, day).lerp(cDusk, dusk * 0.3).lerp(_cb, 0.32).lerp(_cRain, rain.intensity * 0.45);
    if (scene.fog) {
      scene.fog.color.copy(_cf);
      if (scene.fog.isFogExp2) {
        // humid haze: denser when raining / at night, thin golden-air by day
        scene.fog.density = damp(scene.fog.density,
          lerp(0.0013, 0.0026, rain.intensity) * lerp(1, 0.9, nightK), 0.8, dt);
      }
    }

    // sun / moon — shadow box follows the camera focus
    const sx = Math.cos(a) * 500, sy = Math.sin(a) * 500;
    const cam = (opts.camera && opts.camera.position) ? opts.camera.position : null;
    const fx = cam ? cam.x : 0, fz = cam ? cam.z : 0;
    if (elev > -0.02) {
      placeSun(fx, fz, sx, Math.max(sy, 8), 120);
      sun.intensity = clamp(elev, 0, 1) * 0.92 + 0.30;    // my1: softer noon sun (was 1.38 peak — washed the road pale)
      sun.color.copy(wDusk).lerp(wDay, clamp(elev / 0.22, 0, 1));   // my1: warm well past the horizon
    } else {
      placeSun(fx, fz, -sx, Math.max(-sy, 60), -120);
      sun.intensity = 0.34;                                  // my1: moon a touch stronger so faces/road read at night
      sun.color.copy(wMoon).lerp(wDusk, 0.18);               // my1: sodium-warm moonlight, not pure blue
    }
    skyMat.uniforms.uSunDir.value.copy(sunDir);
    hemi.intensity = lerp(0.80, 0.9, day) + dusk * 0.7;      // code141 loi 8: suburb/lake night also lifts      // code141 loi 8: night 0.42 -> 0.68 so road reads 5-40 m out
    hemi.color.copy(_ct).lerp(wDay, day * 0.40).lerp(wMoon, nightK * 0.9); // my1: warm sky fill by day (faces out of black), moon only half-strength
    hemi.groundColor.copy(gDay).lerp(gNight, nightK);         // code141 loi 8: night ground bounce up; my1: warm brown, not cool blue

    // night decor
    const nightOn = nightK > 0.02;
    neonMesh.visible = nightOn;
    neonMat.opacity = nightK * 0.95;
    neonTime.value = t;
    // VIEC: late-night sign sleep — ramp in over 23:00-01:00, hold till 04:00,
    // ramp out till 05:00 (h = local wall-clock hour, 0 = 06:00 in dayT terms)
    if (dayTArg !== undefined) {
      const hw = (6 + (dayTArg || 0) * 24) % 24;
      const late = hw < 4 ? 1 : hw < 5 ? 5 - hw : hw >= 23 ? hw - 23 : 0;
      uLate.value += (late - uLate.value) * Math.min(1, dt * 2);
    }
    lanMesh.visible = nightOn;
    lanMat.opacity = nightK;
    smokeMesh.visible = nightOn;
    smokeMat.uniforms.uTime.value = t;
    smokeMat.uniforms.uOpacity.value = nightK * 0.45;

    // rain schedule
    const ci = Math.floor(t / dayLen);
    if (ci !== rain.cycle) { rain.cycle = ci; rollCycle(ci); }
    const local = mod(t, dayLen);
    let rTarget = 0;
    for (let i = 0; i < rain.showers.length; i++) {
      const sh = rain.showers[i];
      if (local >= sh.s && local <= sh.s + sh.d) {
        const v = clamp(Math.min((local - sh.s) / 6, (sh.s + sh.d - local) / 10, 1), 0, 1);
        if (v > rTarget) rTarget = v;
      }
    }
    if (rain.forceUntil > t) rTarget = 1;
    rain.intensity = damp(rain.intensity, rTarget, 1.2, dt);
    rain.wet = damp(rain.wet, rTarget > 0.05 ? 1 : 0, rTarget > 0.05 ? 0.12 : 0.04, dt);

    // rain streaks follow the camera / player
    if (rain.intensity > 0.01) {
      rainCenter();
      rainMat.opacity = 0.42 * rain.intensity;
      rainMat.color.setRGB(0.80 + 0.07 * nightK, 0.88, 0.96).multiplyScalar(1 - 0.35 * nightK);
      rainMesh.visible = true;
      for (let i = 0; i < RAIN_N; i++) {
        let y = rainPos[i * 3 + 1] - rainSpd[i] * dt;
        if (y < 0) y += RAIN_H;
        rainPos[i * 3 + 1] = y;
        _m.makeTranslation(_center.x + rainPos[i * 3], y, _center.z + rainPos[i * 3 + 2]);
        rainMesh.setMatrixAt(i, _m);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    } else if (rainMesh.visible) {
      rainMesh.visible = false;
    }

    // ambience level (throttled by delta)
    if (audio && audio.ambience) {
      const lvl = 0.1 + rain.intensity * 0.55 + nightK * 0.08;
      if (Math.abs(lvl - (update._lastLvl ?? -9)) > 0.05) {
        update._lastLvl = lvl;
        audio.ambience(lvl);
      }
    }
  }

  return {
    update,
    night() { return nightK; },
    isRaining() { return rain.intensity > 0.05; },
    wetness() { return rain.wet; },
    setNight(k) { forcedNight = k; },
    setAudio(a) { audio = a; },
    forceRain(sec = 60) { rain.forceUntil = lastT + sec; },
    rainAt,
    get dayLen() { return dayLen; },
    sun, sunDir, setShadowBox, hemi, sky, neon: neonMesh, lanterns: lanMesh,
    get dusk() { return skyMat.uniforms.uDusk.value; },
    get intensity() { return rain.intensity; },
    get wet() { return rain.wet; },
    get rainDbg() {
      return { vis: rainMesh.visible, op: rainMat.opacity, inten: rain.intensity, cx: _center.x, cz: _center.z };
    },
  };
}
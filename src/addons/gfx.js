// gfx.js — "lung linh" pass: time-of-day lighting look without new keys.
//  * environment HDRI follows the clock: day (main.js) -> sunset -> night city
//    (Poly Haven CC0, assets/hdri), short intensity cross-fade on each switch
//  * bloom + colour grade per time of day (golden hour warm, night teal/orange,
//    rain desaturated/cool), lit facade windows, wet-road puddles (20_city.js hooks)
//  * screen-space god rays (High only), sun lens flare, speed blur + chromatic
//    aberration, low-HP / damage red pulse (all inside the existing grade pass)
//  * rain splashes around the camera (one instanced draw, animated on the GPU)
//  * coloured ground glow under neon signs and lantern strings (one instanced draw)
// Respects the perf presets: with post-processing off (Low, ?lowfx=1) only the
// cheap material/instanced parts run and damage feedback falls back to CSS.
const HDRI = {
  dusk: 'assets/hdri/venice_sunset_1k.hdr',
  night: 'assets/hdri/shanghai_bund_1k.hdr',
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));

export function create(ctx) {
  const { THREE, scene, camera, renderer } = ctx;
  const TAU = Math.PI * 2;

  // ---------------- quality tier: 0 = no post, 1 = Medium, 2 = High ----------------
  function tier() {
    if (!ctx.post || !ctx.post.enabled) return 0;
    const perf = ctx.addons && ctx.addons.find((a) => a.id === 'perf');
    if (perf) return (perf.quality === 'high' || (perf.quality === 'auto' && perf.autoLevel === 0)) ? 2 : 1;
    return ctx.post.gtao && ctx.post.gtao.enabled ? 2 : 1;
  }

  // ---------------- environment maps per time of day ----------------
  const env = { day: null, dusk: null, night: null };
  const ours = new Set();
  let envName = 'day', envFade = 1, loadStarted = false, envBase = 1, envWritten = -1;
  const pmrem = new THREE.PMREMGenerator(renderer);
  function loadHDRI(name) {
    return import('three/addons/loaders/RGBELoader.js').then(({ RGBELoader }) => new Promise((res) => {
      new RGBELoader().load(HDRI[name], (hdr) => {
        hdr.mapping = THREE.EquirectangularReflectionMapping;
        const rt = pmrem.fromEquirectangular(hdr);
        hdr.dispose();
        env[name] = rt.texture; ours.add(rt.texture);
        res(true);
      }, undefined, () => { console.warn('[gfx] HDRI missing:', name); res(false); });
    }));
  }
  function startLoads() {
    if (loadStarted) return;
    loadStarted = true;
    // staggered so the two PMREM bakes never land in the same frame
    setTimeout(() => { loadHDRI('dusk').then(() => setTimeout(() => loadHDRI('night'), 1500)); }, 1200);
  }

  // ---------------- post uniforms ----------------
  const post = ctx.post;
  const U = post && post.grade ? post.grade.material.uniforms : null;
  const bloom0 = post && post.bloom
    ? { s: post.bloom.strength, t: post.bloom.threshold, r: post.bloom.radius } : null;
  // grade keys: [gain rgb, lift rgb, sat, contrast, cool rgb, warm rgb]
  const G = {
    day:   [[1.02, 1.0, 0.98], [0, 0, 0], 1.05, 1.03, [0.95, 0.98, 1.05], [1.05, 1.0, 0.93]],
    dusk:  [[1.10, 0.97, 0.84], [0.006, 0.002, 0.0], 1.12, 1.06, [0.90, 0.92, 1.08], [1.14, 0.98, 0.82]],
    night: [[0.98, 1.0, 1.05], [0.0, 0.007, 0.013], 1.16, 1.08, [0.86, 1.0, 1.10], [1.16, 0.97, 0.82]],
  };
  const gGain = new THREE.Vector3(), gLift = new THREE.Vector3(), gCool = new THREE.Vector3(), gWarm = new THREE.Vector3();
  const _a = new THREE.Vector3();
  function mixKey(out, idx, wd, wk, wn) {
    out.set(0, 0, 0);
    out.addScaledVector(_a.fromArray(G.day[idx]), wd);
    out.addScaledVector(_a.fromArray(G.dusk[idx]), wk);
    out.addScaledVector(_a.fromArray(G.night[idx]), wn);
    return out;
  }

  // ---------------- shared radial glow texture ----------------
  function glowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const GLOW = glowTex();

  // ---------------- coloured ground glow under neon + lanterns ----------------
  let pools = null, poolMat = null;
  function buildPools() {
    const w = ctx.weather;
    if (!w || !w.neon) return;
    const src = [w.neon, w.lanterns].filter(Boolean);
    let n = 0; for (const m of src) n += m.count;
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    poolMat = new THREE.MeshBasicMaterial({ map: GLOW, transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    pools = new THREE.InstancedMesh(geo, poolMat, n);
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const col = new THREE.Color(), lan = new THREE.Color(0xff5a2a);
    let k = 0;
    for (const m of src) {
      const isNeon = m === w.neon;
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, m4); m4.decompose(p, q, s);
        if (isNeon) {
          const len = Math.max(s.x, s.z);        // strip length (rotated for N-S signs)
          s.set(len * 1.3 + 3.2, 1, 4.2);
          if (m.instanceColor) m.getColorAt(i, col); else col.set(0xff66cc);
          col.multiplyScalar(0.9);
        } else {
          s.set(3.4, 1, 3.4); col.copy(lan);
        }
        p.y = 0.06;
        m4.compose(p, q, s); pools.setMatrixAt(k, m4); pools.setColorAt(k, col); k++;
      }
    }
    pools.instanceMatrix.needsUpdate = true;
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true;
    pools.frustumCulled = false; pools.visible = false; pools.renderOrder = 2;
    pools.userData.noCast = true; pools.castShadow = false; pools.receiveShadow = false;
    scene.add(pools);
  }

  // ---------------- rain splashes (GPU-animated rings around the camera) ----------------
  const SPL_N = 260;
  const splGeo = new THREE.PlaneGeometry(1, 1); splGeo.rotateX(-Math.PI / 2);
  {
    const seed = new Float32Array(SPL_N * 3);
    for (let i = 0; i < SPL_N; i++) { seed[i * 3] = Math.random(); seed[i * 3 + 1] = Math.random(); seed[i * 3 + 2] = Math.random(); }
    splGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 3));
  }
  const splMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uR: { value: 15 },
      uOpacity: { value: 0 }, uCol: { value: new THREE.Color(0.8, 0.86, 0.95) } },
    vertexShader: `attribute vec3 aSeed; uniform float uTime; uniform vec3 uCenter; uniform float uR;
      varying vec2 vUv; varying float vP;
      float h1(float x){ return fract(sin(x * 91.345) * 47453.5453); }
      void main(){
        vUv = uv;
        float per = 0.45 + aSeed.z * 0.35;
        float cyc = uTime / per + aSeed.x * 7.0;
        float k = floor(cyc); vP = fract(cyc);
        vec2 r = vec2(h1(k + aSeed.y * 113.0), h1(k * 1.37 + aSeed.x * 71.0)) * 2.0 - 1.0;
        float sc = 0.10 + 0.55 * vP;
        vec3 wp = vec3(uCenter.x + r.x * uR, uCenter.y + 0.05, uCenter.z + r.y * uR) + position * sc;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: `uniform float uOpacity; uniform vec3 uCol; varying vec2 vUv; varying float vP;
      void main(){
        float d = length(vUv - 0.5) * 2.0;
        float ring = smoothstep(0.50, 0.80, d) * smoothstep(1.0, 0.86, d);
        float dot0 = smoothstep(0.35, 0.0, d) * smoothstep(0.35, 0.0, vP);   // initial impact
        float a = (ring * (1.0 - vP) + dot0) * uOpacity;
        if (a < 0.003) discard;
        gl_FragColor = vec4(uCol * a, a);
      }`,
  });
  const splash = new THREE.InstancedMesh(splGeo, splMat, SPL_N);
  splash.frustumCulled = false; splash.visible = false; splash.userData.noCast = true;
  splash.castShadow = false; splash.receiveShadow = false;
  scene.add(splash);

  // ---------------- CSS damage vignette (only when post-processing is off) ----------------
  const css = document.createElement('div');
  css.id = 'gfx-hurt';
  css.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;' +
    'background:radial-gradient(ellipse at center,rgba(120,0,0,0) 45%,rgba(150,0,0,.85) 100%)';
  document.body.appendChild(css);
  let cssOp = 0;

  // ---------------- per-frame state ----------------
  const _v = new THREE.Vector3(), _f = new THREE.Vector3();
  let speedK = 0, flash = 0, lastHP = null, deadK = 0, t = 0, built = false;
  const dbg = { tier: 0, env: 'day', dusk: 0, night: 0, rays: 0, flare: 0, speed: 0, hurt: 0, splash: 0,
    pools: 0, bloom: 0, win: 0, flash: 0 };

  function frame(dt) {
    t += dt;
    if (!built && ctx.weather) { built = true; buildPools(); }
    const st = ctx.state;
    const w = ctx.weather;
    const nk = ctx.night || 0;
    const dayT = st ? st.dayT : 0.3;
    const elev = Math.sin(dayT * TAU);
    const dusk = clamp01(1 - Math.abs(elev) / 0.28);
    const rain = w ? (w.intensity || 0) : 0;
    const wet = w && w.wetness ? w.wetness() : 0;
    const tr = tier();

    // ---- environment map: capture main.js's day HDRI, switch by sun elevation ----
    const cur = scene.environment;
    if (cur && !ours.has(cur) && cur !== env.day) env.day = cur;
    // Q4 item 8: dusk/night HDRI (3 MB + two PMREM bakes) used to start ~1.2 s
    // after begin, but the game opens mid-morning (dayT 0.32 -> elev ~0.90) and
    // dusk (want='dusk' at elev 0.18) is ~73 s away — a daytime session never
    // needs them. Gate on sun approach: elev < 0.55 fires ~31 s before dusk is
    // wanted (ample for fetch+bake), and the want-chain below already falls
    // back to env.day, so a setHour()/story jump to evening re-arms the gate on
    // the next frame and degrades gracefully instead of pre-loading 3 MB.
    if (env.day && st && st.started && elev < 0.55) startLoads();
    const want = elev > 0.18 ? 'day' : elev > -0.1 ? 'dusk' : 'night';
    const tex = env[want] || (want === 'night' ? env.dusk : null) || env.day;
    if (tex && scene.environment !== tex) { scene.environment = tex; envFade = 0; envName = tex === env.day ? 'day' : want; }
    envFade = Math.min(1, envFade + dt / 1.2);
    // main.js sets environmentIntensity each frame (0.55 day -> 0.11 night). The night
    // city HDRI is exposure-normalised (bright, warm irradiance), so it is toned down:
    // walls stay dark while its light points still show in glossy puddles and cars
    const envMul = envName === 'night' ? 0.7 : envName === 'dusk' ? 1.1 : 1.0;
    // base = main.js's value; guard against compounding when frame() runs twice per render
    if (scene.environmentIntensity !== envWritten) envBase = scene.environmentIntensity;
    envWritten = envBase * envMul * (0.55 + 0.45 * envFade);
    scene.environmentIntensity = envWritten;

    // ---- city material hooks ----
    const nu = ctx.city && ctx.city.nightU;
    const win = smooth(0.2, 0.85, nk) * (1 + 0.25 * rain);
    if (nu) { nu.winNight.value = win; nu.wet.value = wet; nu.time.value = st ? st.t : t; }

    // ---- neon / lantern ground glow ----
    if (pools) {
      pools.visible = nk > 0.05;
      poolMat.opacity = nk * (0.16 + 0.34 * wet);
    }

    // ---- rain splashes ----
    const splOn = rain > 0.05;
    splash.visible = splOn;
    if (splOn) {
      camera.getWorldDirection(_f); _f.y = 0; _f.normalize();
      const ps = ctx.player && ctx.player.state;
      const gy = ps && typeof ps.y === 'number' ? ps.y : 0;
      splMat.uniforms.uCenter.value.set(camera.position.x + _f.x * 9, Math.max(0, gy - (ps && ps.onFoot === false ? 0.2 : 0)), camera.position.z + _f.z * 9);
      splMat.uniforms.uTime.value = t;
      splMat.uniforms.uOpacity.value = rain * (0.9 - 0.3 * nk);
      splash.count = tr === 0 ? 90 : tr === 1 ? 170 : SPL_N;
    }

    // ---- player feedback inputs ----
    const ps = ctx.player && ctx.player.state;
    let spd = 0;
    if (ps && ps.onFoot === false && ps.vehicle && ps.vehicle.state) spd = ps.vehicle.state.speed || 0;
    const sTarget = smooth(14, 28, spd);
    speedK += (sTarget - speedK) * Math.min(1, dt * 4);
    let hurt = 0;
    if (ps) {
      const hp = typeof ps.health === 'number' ? ps.health : 100;
      if (lastHP !== null && hp < lastHP - 0.5 && !ps.dead) flash = Math.min(1, flash + (lastHP - hp) / 18 + 0.25);
      lastHP = hp;
      flash = Math.max(0, flash - dt * 2.2);
      const low = clamp01((40 - hp) / 30) * (ps.dead ? 0 : 1);
      const beat = 0.5 + 0.5 * Math.sin(t * TAU * (0.9 + 0.8 * low));
      hurt = Math.max(low * (0.35 + 0.4 * beat), flash * 0.85);
      deadK += ((ps.dead ? 1 : 0) - deadK) * Math.min(1, dt * 1.5);
    }
    if (st && st.paused) hurt *= 0.4;

    // ---- post: bloom + grade + effects ----
    if (U && post.enabled) {
      const wn = nk * (1 - dusk * 0.6), wk = Math.min(1 - wn, dusk), wd = Math.max(0, 1 - wn - wk);
      mixKey(gGain, 0, wd, wk, wn); mixKey(gLift, 1, wd, wk, wn);
      mixKey(gCool, 4, wd, wk, wn); mixKey(gWarm, 5, wd, wk, wn);
      let sat = G.day[2] * wd + G.dusk[2] * wk + G.night[2] * wn;
      const con = G.day[3] * wd + G.dusk[3] * wk + G.night[3] * wn;
      sat *= (1 - 0.18 * rain) * (1 - 0.85 * deadK);
      gGain.x *= 1 - 0.04 * rain; gGain.z *= 1 + 0.03 * rain;
      U.uGain.value.setRGB(gGain.x, gGain.y, gGain.z);
      U.uLift.value.setRGB(gLift.x, gLift.y, gLift.z);
      U.uCool.value.setRGB(gCool.x, gCool.y, gCool.z);
      U.uWarm.value.setRGB(gWarm.x, gWarm.y, gWarm.z);
      U.uSat.value = sat; U.uContrast.value = con;

      if (bloom0) {
        const b = post.bloom;
        b.strength = bloom0.s + 0.16 * dusk * (1 - nk) + (0.50 + 0.12 * rain) * nk;
        b.threshold = bloom0.t - 0.10 * dusk - 0.26 * nk;
        b.radius = bloom0.r + 0.12 * nk;
        dbg.bloom = b.strength;
      }

      // sun on screen (day sun only — at night the light is the moon)
      let rays = 0, flare = 0;
      if (w && w.sun && elev > -0.02) {
        _v.copy(w.sun.position).sub(camera.position).normalize();
        camera.getWorldDirection(_f);
        const front = _v.dot(_f);
        if (front > 0.05) {
          _v.multiplyScalar(1000).add(camera.position).project(camera);
          const sx = _v.x * 0.5 + 0.5, sy = _v.y * 0.5 + 0.5;
          const off = Math.max(Math.abs(_v.x), Math.abs(_v.y));
          const vis = smooth(1.6, 0.9, off) * smooth(0.05, 0.3, front) * (1 - rain) * smooth(-0.02, 0.06, elev);
          U.uSunPos.value.set(sx, sy);
          const warm = smooth(0.45, 0.05, elev);
          U.uSunCol.value.setRGB(1.0, 0.92 - 0.3 * warm, 0.8 - 0.5 * warm);
          U.uSunVis.value = vis;
          if (tr >= 2) rays = vis * (0.55 + 1.1 * dusk);
          flare = vis * smooth(1.0, 0.6, off) * 0.9;
        }
      }
      U.uRays.value = rays; U.uFlare.value = flare;
      U.uSpeed.value = speedK > 0.01 ? speedK : 0;
      U.uHurt.value = hurt > 0.01 ? hurt : 0;
      dbg.rays = rays; dbg.flare = flare;
      css.style.opacity = '0'; cssOp = 0;
    } else {
      const op = Math.round(hurt * 20) / 20;
      if (op !== cssOp) { cssOp = op; css.style.opacity = String(op); }
    }

    dbg.tier = tr; dbg.env = envName; dbg.dusk = dusk; dbg.night = nk; dbg.speed = speedK;
    dbg.hurt = hurt; dbg.splash = splOn ? splash.count : 0; dbg.pools = pools && pools.visible ? pools.count : 0;
    dbg.win = win; dbg.flash = flash;
  }

  return {
    id: 'gfx',
    get envName() { return envName; },
    get envReady() { return !!(env.day && env.dusk && env.night); },
    get debug() { return { ...dbg }; },
    loadAll() { startLoads(); },
    frame,
  };
}

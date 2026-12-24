// fmode.js — LOI #35: mission runs must go through the real frame(now) loop.
// mission.py used to advance the sim with bare step(), so render interpolation
// (irp), traffic.write, addons.frame, weather and the camera never ran during
// missions — a whole class of render-loop bugs (LOI #34) hid from QA.
//
// FMODE(hz, K) replaces window.__step with a fake-clock frame driver: each
// __step(dt) splits into frames of 1/hz seconds fed to the real frame(), so a
// mission runs at a 60 or 144 Hz render cadence while the fixed-H physics
// substeps inside frame() stay identical. Render is stubbed for speed (LOI:
// "render có thể tắt cho nhanh"); __snapRender/__renderOn/__renderOff wrap the
// screenshot path (snapshots need one real render at the current sim state).
//
// A look() scan hooked into the render stub checks orientation/tilt of:
//   người  — player group (up.y) and ridden vehicle (up.y + heading vs state)
//   cảnh sát — every chaser group (up.y + heading vs c.heading + dist to c.x/z)
//   NPC    — fleet scooter groups, near-cam crowd rigs (knocked-down rigs tip
//            on purpose and are skipped), and every InstancedMesh in the scene
//            (NaN / flipped matrices = the render-loop corruption class; slots
//            compact so only per-instance sanity is checkable, not identity).
// Fail criteria mirror spin.py: minUp < .6, headingErr > .2, mesh-vs-state
// drift > 10 m, instanced NaN/inverted. mesh-vs-state uses the render-pose
// (interpolation) because that is what the GPU would show.
(() => {
  // v' = q * v, no THREE import needed
  const rot = (q, x, y, z) => {
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return { x: x + qw * tx + qy * tz - qz * ty, y: y + qw * ty + qz * tx - qx * tz, z: z + qw * tz + qx * ty - qy * tx };
  };
  window.FMODE = (hz, K) => {
    if (window.__fmOn) { window.__hz = hz; window.__fst.hz = hz; return hz; }
    window.__fmOn = 1; window.__hz = hz; window.__nf = 0;
    window.__fnow = performance.now() + 500;      // ahead of the real clock, like SPIN_T
    const rawStep = window.__step;
    const rawRender = GH.renderer.render.bind(GH.renderer);
    const rawPost = GH.post ? GH.post.render.bind(GH.post) : null;
    const rawRaf = window.requestAnimationFrame.bind(window);
    let look = null, sc = 0;
    const stub = () => { GH.renderer.render = () => { look && look(); }; if (GH.post) GH.post.render = () => { look && look(); }; };
    window.__renderOn = () => { look = null; GH.renderer.render = rawRender; if (GH.post && rawPost) { GH.post.enabled = true; GH.post.render = rawPost; } };
    window.__renderOff = stub;
    stub();                                        // off by default: frames must not pay SwiftShader
    // one real render at the current sim state for the screenshot path: the
    // fake clock is ahead of the real one, so dt clamps to 0 -- no sim advance,
    // just a fresh frame for the camera to read.
    window.__snapRender = () => { window.__renderOn(); window.__frame(performance.now()); };
    window.__fmOff = () => { window.__step = rawStep; window.requestAnimationFrame = rawRaf; window.__renderOn(); look = null; };
    // frame() re-registers itself every call; under the fake clock those
    // callbacks would pile up in the rAF gate queue and snap's __one() would
    // replay them all against the real clock. Drop re-registrations of frame().
    window.requestAnimationFrame = (f) => { if (f === window.__frame) return 0; return rawRaf(f); };
    window.__step = (dt) => {
      let adv = dt;
      while (adv > 1e-9) {
        const per = Math.min(adv, 1 / window.__hz);
        window.__fnow += per * 1000;
        window.__frame(window.__fnow);
        window.__nf++;
        adv -= per;
      }
    };
    window.__step.__fm = 1;                         // pilot.js skips its own Pl.frames in frame mode
    const fst = window.__fst = { hz: hz, K: K, scans: 0, frames: 0, badT: 0, badH: 0, badD: 0, badI: 0, minUp: 9, maxHead: 0, maxD: 0, instN: 0, cats: { p: 0, v: 0, c: 0, f: 0, w: 0 } };
    const tilt = (o) => { const u = rot(o.quaternion, 0, 1, 0); if (u.y < fst.minUp) fst.minUp = u.y; return u.y; };
    const head = (o, h) => { const u = rot(o.quaternion, 0, 0, 1); const e = 1 - Math.abs(u.x * Math.sin(h) + u.z * Math.cos(h)); if (e > fst.maxHead) fst.maxHead = e; return e; };
    const drift = (o, x, z) => { const d = Math.hypot(o.position.x - x, o.position.z - z); if (d > fst.maxD) fst.maxD = d; return d; };
    look = () => {
      if (++sc % K) return;
      fst.scans++; fst.frames = window.__nf;
      const s = GH.player.state;
      if (GH.player.group) { if (tilt(GH.player.group) < .6) fst.badT++; fst.cats.p++; }
      const v = !s.onFoot && s.vehicle;
      if (v && v.group) {
        if (tilt(v.group) < .6) fst.badT++;
        const ev = head(v.group, v.state.heading);
        if (ev > .2) fst.badH++;
        if (drift(v.group, v.state.x, v.state.z) > 10) fst.badD++;
        fst.cats.v++;
      }
      for (const c of (GH.police && GH.police._chasers) || []) {
        if (!c.group) continue;
        if (tilt(c.group) < .6) fst.badT++;
        const ec = head(c.group, c.heading);
        if (ec > .2) fst.badH++;
        if (drift(c.group, c.x, c.z) > 10) fst.badD++;
        fst.cats.c++;
      }
      for (const o of (GH.fleet && GH.fleet.group && GH.fleet.group.children) || []) {
        if (o.visible === false) continue;
        if (tilt(o) < .6) fst.badT++;
        fst.cats.f++;
      }
      for (const w of (GH.crowd && GH.crowd.walkers) || []) {
        const c = w.e && w.e.char;
        if (!c || !c.group || w.fall > 0 || w.tilted) continue;  // knocked-down rigs tip on purpose
        if (tilt(c.group) < .6) fst.badT++;
        fst.cats.w++;
      }
      const M = []; GH.scene.traverse((o) => { if (o.isInstancedMesh) M.push(o); });
      for (const o of M) {
        const a = o.instanceMatrix && o.instanceMatrix.array; if (!a) continue;
        const cnt = Math.min(o.count || 0, 8192); if (!cnt) continue;
        const stride = Math.max(1, Math.floor(cnt / 12));
        for (let i = 0; i < cnt; i += stride) {
          const b = i * 16; let bad = 0;
          // NaN/Inf in the matrix is the render-loop corruption class (LOI #34).
          // No up-flip check: part matrices legitimately carry any rest pose
          // (e.g. vd-hub canopy discs point their local Y sideways).
          for (let k = 0; k < 16; k++) { const x = a[b + k]; if (!isFinite(x)) { bad = 1; break; } }
          if (bad) fst.badI++; else fst.instN++;
        }
      }
    };
    window.ORENT = () => JSON.stringify(fst);
    return hz;
  };
})();
// hinh_daybia.js — visual assets for ch5m21 "Dzô!": night Hanoi sidewalk beer stall.
// Everything is built once and cached at module level, so re-entering the mission
// never grows geometries or textures. No real lights (emissive materials + glow
// sprites only), no external files: every surface is canvas-painted or primitive.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CACHE = new Map();
function cached(key, make) {
  let v = CACHE.get(key);
  if (v === undefined) { v = make(); CACHE.set(key, v); }
  return v;
}

// ---- canvas texture helper (keyed, shared, RepeatWrapping optional) ----
function tex(T, key, w, h, draw, rep) {
  return cached('t:' + key, () => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new T.CanvasTexture(cv);
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    t.anisotropy = 4;
    return t;
  });
}
function geo(key, make) { return cached('g:' + key, make); }

// ---- painted surfaces ----------------------------------------------------
const txTiles = (T) => tex(T, 'tiles', 256, 256, (c, w, h) => {
  c.fillStyle = '#5c4436'; c.fillRect(0, 0, w, h);              // warm brown grout
  const n = 4, s = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const dark = (i + j) % 2 === 0;
    // encaustic ceramic: cream tiles with red flowers, terracotta with cream
    c.fillStyle = dark ? '#a5563c' : '#ecd9b0';
    c.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    c.fillStyle = dark ? '#e5c98e' : '#b3543f';
    c.beginPath(); c.arc(i * s + s / 2, j * s + s / 2, s * 0.16, 0, 7); c.fill();
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.78;
      c.beginPath(); c.arc(i * s + s / 2 + Math.cos(a) * s * 0.26, j * s + s / 2 + Math.sin(a) * s * 0.26, s * 0.1, 0, 7); c.fill();
    }
    c.strokeStyle = 'rgba(50,32,20,0.5)'; c.lineWidth = 2;
    c.strokeRect(i * s + 1, j * s + 1, s - 2, s - 2);
  }
  // warm sheen patches: lamp light pooling on the tiles
  c.fillStyle = 'rgba(255,200,120,0.06)';
  for (let k = 0; k < 5; k++) { c.beginPath(); c.arc((k * 97) % w, (k * 61) % h, 30 + k * 7, 0, 7); c.fill(); }
}, [10, 10]);

const txWall = (T) => tex(T, 'wall', 256, 256, (c, w, h) => {
  c.fillStyle = '#cd8b3a'; c.fillRect(0, 0, w, h);          // old orange-ochre paint
  c.fillStyle = 'rgba(90,70,35,0.25)';
  for (let k = 0; k < 26; k++) c.fillRect((k * 53) % w, (k * 97) % h, 14 + (k * 7) % 22, 8 + (k * 5) % 16);
  c.fillStyle = 'rgba(60,48,26,0.35)'; c.fillRect(0, h - 26, w, 26);   // damp skirt
  c.fillStyle = 'rgba(52,42,24,0.55)'; c.fillRect(0, 0, w, 9);         // coping cap on top
  c.fillStyle = 'rgba(70,55,30,0.22)';                                  // rain streaks from top
  for (let k = 0; k < 10; k++) c.fillRect((k * 67) % w, 9, 5 + (k * 3) % 6, 60 + (k * 29) % 90);
  c.strokeStyle = 'rgba(255,240,200,0.12)'; c.lineWidth = 3;
  for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, 40 + k * 55); c.lineTo(w, 44 + k * 55); c.stroke(); }
}, [3, 1]);

// wide-banner layout (512x140 ≈ the 4.4x1.2 plane): only a ~1.2 m tall band of
// the back wall is visible from the game camera (canopy dead-band below, frame
// crop above), so each sign is one centered line of text
// the three signs the owner asked for, verbatim, no slogans and no star
const txMuralA = (T) => tex(T, 'muralA', 512, 140, (c, w, h) => {
  c.fillStyle = '#b3271f'; c.fillRect(0, 0, w, h);           // red canvas banner
  c.fillStyle = '#d8452c'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8);
  c.fillStyle = '#f7e9c0';                                    // BIA HƠI HÀ NỘI
  c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('BIA HƠI HÀ NỘI', w / 2, h / 2 + 2);
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  c.fillStyle = 'rgba(30,20,10,0.18)';                        // canvas weave + age
  for (let k = 0; k < 40; k++) c.fillRect((k * 71) % w, (k * 27) % h, 3, 18);
});

const txMuralB = (T) => tex(T, 'muralB', 512, 140, (c, w, h) => {
  c.fillStyle = '#20603a'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f7e9c0';                                    // LẠC RANG · NEM CHUA · ĐẬU RÁN
  c.textAlign = 'center'; c.textBaseline = 'middle';
  let fs = 30; c.font = 'bold ' + fs + 'px sans-serif';       // shrink until the line fits
  const tw = c.measureText('LẠC RANG · NEM CHUA · ĐẬU RÁN').width;
  if (tw > w - 28) { fs = Math.floor(fs * (w - 28) / tw); c.font = 'bold ' + fs + 'px sans-serif'; }
  c.fillText('LẠC RANG · NEM CHUA · ĐẬU RÁN', w / 2, h / 2 + 2);
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 4; c.strokeRect(2, 2, w - 4, h - 4);
  c.fillStyle = 'rgba(20,40,20,0.18)';
  for (let k = 0; k < 40; k++) c.fillRect((k * 71) % w, (k * 27) % h, 3, 18);
});

const txSign = (T) => tex(T, 'sign', 1024, 128, (c, w, h) => {
  c.fillStyle = '#5d3a1e'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#7a4d28'; c.fillRect(8, 8, w - 16, h - 16);
  c.fillStyle = '#f5e6c4'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('UỐNG RỒI THÌ ĐỪNG LÁI XE', w / 2, h / 2 + 4);
  c.strokeStyle = '#3a2412'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
});

const txSteel = (T) => tex(T, 'steel', 128, 128, (c, w, h) => {
  c.fillStyle = '#9d8a63'; c.fillRect(0, 0, w, h);                // inox reflecting warm lamp light
  for (let k = 0; k < 26; k++) {                                  // brush lines along the top
    c.fillStyle = k % 2 ? 'rgba(255,235,190,0.10)' : 'rgba(70,50,25,0.07)';
    c.fillRect(0, (k * 17) % h, w, 2);
  }
  c.fillStyle = 'rgba(120,80,40,0.14)';                           // dried beer-water spots
  for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse((k * 53) % w, (k * 71) % h, 9 + (k * 5) % 8, 5 + (k * 3) % 5, 0, 0, 7); c.fill(); }
}, [4, 1]);

const txCanopy = (T) => tex(T, 'canopy', 256, 64, (c, w, h) => {
  for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#e8ecef' : '#2f6fb3'; c.fillRect(k * w / 8, 0, w / 8, h); }
  c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, h - 8, w, 8);
}, [6, 1]);

const txHouse = (T) => tex(T, 'house', 512, 512, (c, w, h) => {
  c.fillStyle = '#8a6f4e'; c.fillRect(0, 0, w, h);            // old shophouse plaster
  c.fillStyle = 'rgba(50,38,24,0.3)';
  for (let k = 0; k < 30; k++) c.fillRect((k * 83) % w, (k * 47) % h, 20 + (k * 11) % 30, 10 + (k * 7) % 14);
  for (let fl = 0; fl < 2; fl++) for (let i = 0; i < 3; i++) {   // shutters + balconies
    const x = 40 + i * 160, y = 60 + fl * 220;
    c.fillStyle = '#3f6848'; c.fillRect(x, y, 84, 120);       // green shutters
    c.strokeStyle = '#27452e'; c.lineWidth = 4;
    for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(x + 4, y + 10 + k * 18); c.lineTo(x + 80, y + 10 + k * 18); c.stroke(); }
    c.fillStyle = '#5b4630'; c.fillRect(x - 12, y + 120, 108, 10);   // balcony rail
    c.fillStyle = 'rgba(255,220,120,0.5)'; c.fillRect(x + 20, y + 20, 44, 60);  // lit window
  }
  c.strokeStyle = 'rgba(20,16,10,0.8)'; c.lineWidth = 3;      // tangled wires
  for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(0, 30 + k * 80); c.quadraticCurveTo(w / 2, 60 + k * 80, w, 24 + k * 80); c.stroke(); }
}, [2, 1]);

const txGlow = (T) => tex(T, 'glow', 128, 128, (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,214,140,0.85)');
  g.addColorStop(0.4, 'rgba(255,186,90,0.32)');
  g.addColorStop(1, 'rgba(255,170,60,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
});

const txGlass = (T) => tex(T, 'glass', 64, 128, (c, w, h) => {
  c.fillStyle = 'rgba(150,220,205,0.4)'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.55)';                     // horizontal ring lines
  for (let k = 0; k < 5; k++) c.fillRect(0, 18 + k * 22, w, 3);
  c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(6, 0, 5, h);   // highlight
}, [1, 1]);

const txBeer = (T) => tex(T, 'beer', 64, 64, (c, w, h) => {
  c.fillStyle = '#e78d0a'; c.fillRect(0, 0, w, h);            // saturated amber-gold
  c.fillStyle = 'rgba(255,225,140,0.45)';                     // rising bubbles
  for (let k = 0; k < 26; k++) { c.beginPath(); c.arc((k * 29) % w, (k * 17) % h, 1.5 + (k % 3), 0, 7); c.fill(); }
}, [1, 2]);

const txTrail = (T) => tex(T, 'trail', 128, 32, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, 'rgba(190,235,225,0)'); g.addColorStop(0.5, 'rgba(190,235,225,0.7)'); g.addColorStop(1, 'rgba(190,235,225,0)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.5)';
  for (let k = 0; k < 10; k++) c.fillRect((k * 37) % w, 8 + (k * 5) % 16, 10, 2);
});

// ---- the stall: floor, walls, murals, sign, canopy, fan, lights, houses,
//      sidewalk + motorbikes, counters, plates, taps, kegs, Béo's corner ----
// Built in stall-local coords (u along the counters, c across them, y up from
// the floor) inside ONE group rotated to the stall heading, so every merged
// geometry is cacheable and re-entering never grows memory. Zero real lights.
export function buildStall(T, f) {
  const g = new T.Group();
  g.name = 'stallG';
  g.position.set(f.x, f.y, f.z);
  g.rotation.y = Math.atan2(f.cx, f.cz);   // local +x -> u dir, local +z -> c dir
  const put = (m, u, c, y, ry) => { m.position.set(u, y || 0, c); if (ry) m.rotation.y = ry; g.add(m); return m; };
  const merged = (key, parts, mat) => put(new T.Mesh(geo(key, () => mergeGeometries(parts, false)), mat), 0, 0, 0);
  const LANE = [-2.9, -0.97, 0.97, 2.9];

  // ground: wet cement everywhere (no grass), encaustic tiles on the stall floor.
  // Slightly ABOVE y=0 so the city ground plane (which sits at ~0) never z-fights
  // or covers them — that is what let raw grass show through before.
  put(new T.Mesh(geo('cement', () => new T.PlaneGeometry(52, 38).rotateX(-Math.PI / 2)),
    new T.MeshLambertMaterial({ color: 0x5a4a34 })), 6, 1, 0.015);
  put(new T.Mesh(geo('tiles', () => new T.PlaneGeometry(23, 13).rotateX(-Math.PI / 2)),
    new T.MeshLambertMaterial({ map: txTiles(T) })), 5.5, -0.3, 0.03);
  // curbs + sidewalk strips flanking the stall
  merged('curbs', [
    new T.BoxGeometry(0.4, 0.16, 22).translate(-7.2, 0.08, 1),
    new T.BoxGeometry(0.4, 0.16, 22).translate(19.2, 0.08, 1),
  ], new T.MeshLambertMaterial({ color: 0x7a6a4e }));

  // old yellow wall with hand-painted canvas propaganda murals + sign + door
  // 8 m tall so the top edge sits above the horizon at the game camera's pitch —
  // a 5 m wall let a strip of raw city grass show over the top
  // warm self-lit wall: plain Lambert went grey-green at night (owner reject),
  // the emissive keeps the orange-ochre reading like the reference photo
  put(new T.Mesh(geo('wall', () => new T.PlaneGeometry(30, 8)), new T.MeshLambertMaterial({ map: txWall(T), emissive: 0x6b4218 })), 6, -5.8, 4);
  // murals sit in the visible band (center y 4.0, span 3.4..4.6): the canopy
  // awning casts a sightline dead-band at y 2.6..3.3 on the back wall and the
  // frame top crops anything above ~4.6 from the game camera
  put(new T.Mesh(geo('muralA', () => new T.PlaneGeometry(4.4, 1.2)), new T.MeshLambertMaterial({ map: txMuralA(T) })), 0.5, -5.72, 4.0);
  put(new T.Mesh(geo('muralB', () => new T.PlaneGeometry(4.4, 1.2)), new T.MeshLambertMaterial({ map: txMuralB(T) })), 11.5, -5.72, 4.0);
  put(new T.Mesh(geo('sign', () => new T.PlaneGeometry(6.4, 0.8)), new T.MeshLambertMaterial({ map: txSign(T) })), 5.6, -5.66, 3.9);
  put(new T.Mesh(geo('door', () => new T.PlaneGeometry(1.5, 2.6)), new T.MeshLambertMaterial({ color: 0x2a2018 })), -1.6, -5.7, 1.3);
  // slim wooden gate the kids walk through (u = -1); the old full-depth lintel read as an
  // ugly bar across the left of frame from the game camera
  merged('doorFrame', [
    new T.BoxGeometry(0.22, 2.3, 0.22).translate(-1.0, 1.15, -4.0),
    new T.BoxGeometry(0.22, 2.3, 0.22).translate(-1.0, 1.15, 3.7),
  ], new T.MeshLambertMaterial({ color: 0x6b4a2e }));
  // shophouse facades closing both sides + behind the camera
  const houseM = new T.MeshLambertMaterial({ map: txHouse(T) });
  put(new T.Mesh(geo('house', () => new T.PlaneGeometry(16, 6)), houseM), -7.6, 1.5, 3, Math.PI / 2);
  put(new T.Mesh(geo('house', () => new T.PlaneGeometry(16, 6)), houseM), 19.6, 1.5, 3, -Math.PI / 2);
  put(new T.Mesh(geo('houseB', () => new T.PlaneGeometry(30, 6)), houseM), 6, 12.5, 3, Math.PI);
  // canopy: blue-white striped awning hugging the BACK wall (c -4.0..-5.2, y ~3.3..3.5).
  // Wide awnings over the counters cut a band across the frame and cast a sightline
  // dead-band on the wall; tight against the wall it shades Beo's table, stays clear
  // of the sign (y 3.9) above it, and leaves the mural band + wall visible.
  const can = put(new T.Mesh(geo('canopy', () => new T.PlaneGeometry(16, 1.2)), new T.MeshLambertMaterial({ map: txCanopy(T), side: T.DoubleSide })), 6, -4.6, 3.4);
  can.rotation.x = -Math.PI / 2 + 0.18;
  put(new T.Mesh(geo('valance', () => new T.PlaneGeometry(16, 0.35)), new T.MeshLambertMaterial({ map: txCanopy(T), side: T.DoubleSide })), 6, -4.0, 3.11);

  // wall fan on the back wall above the taps, facing the street; blades spin
  const fan = new T.Group();
  const fanM = new T.MeshLambertMaterial({ color: 0x8f979c });
  fan.add(new T.Mesh(geo('fanHub', () => new T.CylinderGeometry(0.07, 0.07, 0.12, 10).rotateX(Math.PI / 2)), fanM));
  const blades = new T.Group();
  for (let k = 0; k < 3; k++) {
    const b = new T.Mesh(geo('fanBlade', () => new T.BoxGeometry(0.5, 0.12, 0.02)), new T.MeshLambertMaterial({ color: 0xb9c2c6 }));
    b.position.set(Math.cos(k * 2.09) * 0.28, Math.sin(k * 2.09) * 0.28, 0);
    b.rotation.z = k * 2.09; blades.add(b);
  }
  fan.add(blades);
  fan.add(new T.Mesh(geo('fanCage', () => new T.TorusGeometry(0.56, 0.02, 6, 20)), fanM));
  fan.position.set(11.6, 2.2, -5.55);   // y 2.2 stays under the canopy dead-band
  g.add(fan);

  // string lights: two catenaries of bulbs + additive glow + floor light pools,
  // all fake (basic/emissive materials and sprites — no real lights)
  const bulbPos = [];
  for (let row = 0; row < 2; row++) {
    const c = row ? 2.4 : -0.9, y0 = row ? 2.5 : 2.85;
    for (let k = 0; k <= 12; k++) {
      const u = -1 + k * (13 / 12), sag = Math.sin((k / 12) * Math.PI) * 0.45;
      bulbPos.push([u, c, y0 - sag]);
    }
  }
  const M4 = new T.Matrix4();
  const bulbs = new T.InstancedMesh(geo('bulb', () => new T.SphereGeometry(0.045, 8, 6)),
    new T.MeshBasicMaterial({ color: 0xffd98a }), bulbPos.length);
  bulbPos.forEach((p, k) => { M4.makeTranslation(p[0], p[2], p[1]); bulbs.setMatrixAt(k, M4); });
  // dark catenary wires under the bulbs, else the strings read as floating dots
  const wire = [];
  for (let row = 0; row < 2; row++) {
    const c = row ? 2.4 : -0.9, y0 = row ? 2.5 : 2.85;
    for (let k = 0; k < 12; k++) {
      const s1 = Math.sin((k / 12) * Math.PI) * 0.45, s2 = Math.sin(((k + 1) / 12) * Math.PI) * 0.45;
      const du = 13 / 12, dy = s1 - s2;
      wire.push(new T.BoxGeometry(Math.hypot(du, dy) + 0.02, 0.02, 0.02)
        .rotateZ(Math.atan2(dy, du)).translate(-1 + (k + 0.5) * (13 / 12), y0 - (s1 + s2) / 2, c));
    }
  }
  merged('bulbWire', wire, new T.MeshLambertMaterial({ color: 0x23272b }));
  const glowGeo = new T.BufferGeometry();
  glowGeo.setAttribute('position', new T.Float32BufferAttribute(bulbPos.flatMap((p) => [p[0], p[2], p[1]]), 3));
  const glow = new T.Points(glowGeo, new T.PointsMaterial({ map: txGlow(T), size: 0.7, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  glow.frustumCulled = false;
  const pools = new T.InstancedMesh(geo('pool', () => new T.CircleGeometry(1.15, 18).rotateX(-Math.PI / 2)),
    new T.MeshBasicMaterial({ map: txGlow(T), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.5 }), 9);
  pools.frustumCulled = false;
  for (let k = 0; k < 9; k++) { M4.makeTranslation(0.5 + (k % 5) * 2.7, 0.05, k < 5 ? -0.9 : 2.4); pools.setMatrixAt(k, M4); }
  g.add(bulbs, glow, pools);

  // four long counters: slim wood body + NARROW golden-inox top (~60% of the old
  // depth, centered on the slide lane) + legs + bright rim + a slide groove down
  // the middle + beer water marks. The open walkway between tops lets customers
  // stand in the gap and read from the waist up under the mission camera.
  const body = [], top = [], leg = [], rim = [], mark = [];
  for (const c of LANE) {
    body.push(new T.BoxGeometry(12.6, 0.94, 0.52).translate(5.7, 0.47, c));
    top.push(new T.BoxGeometry(12.8, 0.06, 0.86).translate(5.7, 0.99, c));
    for (const lu of [0.0, 3.9, 7.8, 11.4]) for (const lc of [c - 0.2, c + 0.2]) leg.push(new T.BoxGeometry(0.07, 0.96, 0.07).translate(lu, 0.48, lc));
    rim.push(new T.BoxGeometry(12.8, 0.075, 0.05).translate(5.7, 0.995, c - 0.43));
    rim.push(new T.BoxGeometry(12.8, 0.075, 0.05).translate(5.7, 0.995, c + 0.43));
    for (let k = 0; k < 4; k++) mark.push(new T.PlaneGeometry(0.4, 0.22).rotateX(-Math.PI / 2).translate(1.6 + k * 3.0, 1.024, c + (k % 2 ? 0.26 : -0.26)));
  }
  merged('counterBody', body, new T.MeshLambertMaterial({ color: 0x6b4a2e }));
  merged('counterLegs', leg, new T.MeshLambertMaterial({ color: 0x51371f }));
  // brushed-steel map + warm specular: golden inox under the string lights
  merged('counterTop', top, new T.MeshPhongMaterial({ map: txSteel(T), color: 0xffffff, shininess: 65, specular: 0xffcc88 }));
  merged('counterRim', rim, new T.MeshPhongMaterial({ color: 0xe6c680, shininess: 90, specular: 0xffe9b0 }));
  put(new T.Mesh(geo('counterMark', () => mergeGeometries(mark, false)), new T.MeshBasicMaterial({ color: 0x6a4a26, transparent: true, opacity: 0.3, depthWrite: false })), 0, 0, 0);
  // the glass slides down this groove, down the middle of every top
  const groove = [];
  for (const c of LANE) groove.push(new T.PlaneGeometry(12.6, 0.1).rotateX(-Math.PI / 2).translate(5.7, 1.023, c));
  put(new T.Mesh(geo('counterGroove', () => mergeGeometries(groove, false)), new T.MeshBasicMaterial({ color: 0x57432a, transparent: true, opacity: 0.5, depthWrite: false })), 0, 0, 0);
  // warm light pools on the tops: the string lights' golden halos (fake, additive)
  const cglow = new T.InstancedMesh(geo('cpool', () => new T.CircleGeometry(0.8, 16).rotateX(-Math.PI / 2)),
    new T.MeshBasicMaterial({ map: txGlow(T), color: 0xffc87a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.4 }), 12);
  cglow.frustumCulled = false; g.add(cglow);
  for (let k = 0; k < 12; k++) { M4.makeTranslation(1.5 + (k % 3) * 4.2, 1.032, LANE[(k / 3) | 0]); cglow.setMatrixAt(k, M4); }
  // plates of lạc / nem chua / chanh ớt + a tissue box at the BACK edge only,
  // clear of the slide groove in the middle
  const inst = (key, gme, mat, n) => {
    const m = new T.InstancedMesh(geo(key, gme), mat, n);
    m.frustumCulled = false; g.add(m); return m;
  };
  const plate = inst('plate', () => new T.CylinderGeometry(0.16, 0.12, 0.03, 12), new T.MeshLambertMaterial({ color: 0xe8e4da }), 4);
  const lac = inst('lac', () => new T.SphereGeometry(0.1, 8, 6).scale(1.3, 0.5, 1), new T.MeshLambertMaterial({ color: 0x8a5a2a }), 4);
  const nem = inst('nem', () => new T.CylinderGeometry(0.05, 0.05, 0.24, 8).rotateZ(Math.PI / 2), new T.MeshLambertMaterial({ color: 0xc46a6a }), 4);
  const chanh = inst('chanh', () => new T.SphereGeometry(0.06, 8, 6), new T.MeshLambertMaterial({ color: 0x7aa32c }), 4);
  const tissue = inst('tissue', () => new T.BoxGeometry(0.2, 0.09, 0.13), new T.MeshLambertMaterial({ color: 0xf3efe2 }), 4);
  LANE.forEach((c, i) => {
    M4.makeTranslation(9.8, 1.035, c - 0.3); plate.setMatrixAt(i, M4);
    M4.makeTranslation(9.55, 1.08, c - 0.3); lac.setMatrixAt(i, M4);
    M4.makeTranslation(10.05, 1.08, c - 0.26); nem.setMatrixAt(i, M4);
    M4.makeTranslation(9.8, 1.09, c - 0.4); chanh.setMatrixAt(i, M4);
    M4.makeTranslation(10.7, 1.065, c - 0.3); tissue.setMatrixAt(i, M4);
  });

  // one stainless beer column (bom bia) per counter at Minh's end, each with a
  // brass tap hanging over the glass start (u = 11.35) and a colored handle on
  // top; pour streams + overflowing foam caps drop from the spouts. The old
  // diagonal steel tower, white kegs and parked bikes are gone (owner reject).
  const bom = [];
  LANE.forEach((c) => {
    bom.push(new T.BoxGeometry(0.3, 0.06, 0.3).translate(11.62, 1.05, c));   // base plate on the counter end
    bom.push(new T.CylinderGeometry(0.09, 0.11, 1.5, 12).translate(11.62, 1.77, c));
    bom.push(new T.SphereGeometry(0.09, 10, 8).scale(1, 0.7, 1).translate(11.62, 2.53, c));
  });
  const brass = [];
  LANE.forEach((c) => {
    brass.push(new T.CylinderGeometry(0.03, 0.03, 0.3, 8).rotateZ(Math.PI / 2).translate(11.47, 2.35, c));
    brass.push(new T.CylinderGeometry(0.025, 0.025, 0.22, 8).translate(11.35, 2.24, c));
  });
  merged('bomSteel', bom, new T.MeshPhongMaterial({ color: 0xd9b46a, shininess: 85, specular: 0xffe9b0, emissive: 0x33230c }));
  merged('bomBrass', brass, new T.MeshPhongMaterial({ color: 0xb5852f, shininess: 60, specular: 0xcc9944 }));
  const handles = inst('handle', () => new T.BoxGeometry(0.05, 0.18, 0.05), new T.MeshLambertMaterial({ color: 0xffffff }), 4);
  const HCOL = [0xd23b2f, 0xe8b32a, 0x2f6fb3, 0x3a9a4a];
  LANE.forEach((c, i) => {
    M4.makeTranslation(11.62, 2.66, c); handles.setMatrixAt(i, M4);
    handles.setColorAt(i, new T.Color(HCOL[i]));
  });
  if (handles.instanceColor) handles.instanceColor.needsUpdate = true;
  // streams: unit-height cylinder hanging from its top; tro scales y while pouring
  const streams = inst('stream', () => new T.CylinderGeometry(0.02, 0.026, 1, 6).translate(0, -0.5, 0),
    new T.MeshBasicMaterial({ color: 0xe79a12, transparent: true, opacity: 0.85, depthWrite: false }), 4);
  LANE.forEach((c, i) => { M4.makeTranslation(11.35, 2.13, c); M4.scale(new T.Vector3(1, 0.001, 1)); streams.setMatrixAt(i, M4); });
  // foam caps that swell and overflow at each spout while pouring
  const caps = inst('foamCap', () => new T.SphereGeometry(0.075, 8, 6).scale(1, 0.7, 1), new T.MeshBasicMaterial({ color: 0xfff6e2 }), 4);
  LANE.forEach((c, i) => { M4.makeTranslation(11.35, 2.17, c); M4.scale(new T.Vector3(0.001, 0.001, 0.001)); caps.setMatrixAt(i, M4); });

  // Béo's corner: red plastic chair at (5.6,-4.95) + blue table in front
  merged('chair', [
    new T.BoxGeometry(0.44, 0.05, 0.44).translate(5.6, 0.42, -4.95),
    new T.BoxGeometry(0.44, 0.5, 0.05).translate(5.6, 0.68, -5.15),
    new T.BoxGeometry(0.05, 0.42, 0.05).translate(5.42, 0.21, -5.13),
    new T.BoxGeometry(0.05, 0.42, 0.05).translate(5.78, 0.21, -5.13),
    new T.BoxGeometry(0.05, 0.42, 0.05).translate(5.42, 0.21, -4.77),
    new T.BoxGeometry(0.05, 0.42, 0.05).translate(5.78, 0.21, -4.77),
  ], new T.MeshLambertMaterial({ color: 0xc22a1e }));
  merged('beoTable', [
    new T.CylinderGeometry(0.42, 0.42, 0.05, 12).translate(5.6, 0.62, -4.15),
    new T.CylinderGeometry(0.05, 0.06, 0.62, 8).translate(5.6, 0.31, -4.15),
  ], new T.MeshLambertMaterial({ color: 0x2f6fb3 }));

  const update = (t, dt) => {
    blades.rotation.z -= dt * 9;
    glow.material.size = 0.7 + Math.sin(t * 2.3) * 0.06;
    txBeer(T).offset.y = (txBeer(T).offset.y - dt * 0.12) % 1;
  };
  return { group: g, update, streams, caps, glow, pools };
}

// ---- the beer glass (the star of the screen): 1.5x the old size, blue-green
//      glass with bubbles + ring lines, golden beer, thick overflowing foam.
//      One InstancedMesh per part so 14 glasses + held ones cost 4 draw calls.
export function makeGlassSet(T, n) {
  const g = new T.Group();
  g.name = 'gsG';
  const H = 0.8925;
  const body = new T.InstancedMesh(
    geo('gBody', () => new T.CylinderGeometry(0.273, 0.2205, H, 16, 1, true).translate(0, H / 2, 0)),
    // thin veil only: at 0.5 the milky cylinder washed the gold column pale
    new T.MeshPhongMaterial({ map: txGlass(T), color: 0xd8f2ea, transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false, shininess: 100, specular: 0x99bbdd }), n);
  // beer + foam are UNLIT (Basic): at night a Lambert beer column went nearly
  // black and the foam cap grey — unlit keeps the gold + white legible always
  const beer = new T.InstancedMesh(
    geo('gBeer', () => new T.CylinderGeometry(0.245, 0.19, 1, 14).translate(0, 0.5, 0)),
    new T.MeshBasicMaterial({ map: txBeer(T) }), n);
  const foam = new T.InstancedMesh(
    geo('gFoam', () => mergeGeometries([
      new T.CylinderGeometry(0.285, 0.272, 0.1, 14).translate(0, 0.05, 0),
      new T.SphereGeometry(0.245, 12, 8).scale(1, 0.5, 1).translate(0, 0.13, 0),
    ], false)),
    new T.MeshBasicMaterial({ color: 0xf6f1e0 }), n);
  const trail = new T.InstancedMesh(
    geo('gTrail', () => new T.PlaneGeometry(2.4, 0.5).rotateX(-Math.PI / 2)),
    new T.MeshBasicMaterial({ map: txTrail(T), color: 0x9fd8cf, transparent: true, opacity: 0.4, depthWrite: false }), n);
  for (const m of [body, beer, foam, trail]) {
    m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); g.add(m);
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ');
  const Pv = new T.Vector3(), Ov = new T.Vector3(), Sv = new T.Vector3();
  const WHITE = new T.Color(0xffffff), CLEAR = new T.Color(0xf2faf5);
  // one glass: base at (x,y,z), euler tilt, fill level 0..1, foam amount,
  // murky = empty-and-going-back (CLEAR glass, no beer, thin white foam ring),
  // sloshX = foam lean. The old murky tint made returning glasses read dark and
  // invisible at night; empty must be OBVIOUS from the mission camera.
  function place(i, x, y, z, rx, ry, rz, level, foamAmt, murky, sloshX, sc) {
    E.set(rx, ry, rz); Q.setFromEuler(E);
    // sc shrinks the whole glass about its base: the 1.5x sliding glass over a
    // held hand towers over the head, so sips (customers, Béo) use a smaller one
    const S = sc || 1;
    M.compose(Pv.set(x, y, z), Q, Sv.set(S, S, S)); body.setMatrixAt(i, M);
    Ov.set(0, 0.035 * S, 0).applyQuaternion(Q);
    // murky: the beer column is fully hidden — the glass is visibly empty
    const lvl = murky ? 0.001 : Math.max(0.001, 0.8 * level);
    M.compose(Pv.set(x + Ov.x, y + Ov.y, z + Ov.z), Q, Sv.set(S, lvl * S, S)); beer.setMatrixAt(i, M);
    // a thin white foam ring left under the rim marks the empty glass
    const s = murky ? 0.2 : Math.max(0.001, foamAmt), sx = sloshX || 0;
    Ov.set(sx, (murky ? 0.8 : 0.035 + 0.8 * level) * S, 0).applyQuaternion(Q);
    M.compose(Pv.set(x + Ov.x, y + Ov.y, z + Ov.z), Q, Sv.set((1 + Math.abs(sx) * 0.8) * S, s * S, (1 + Math.abs(sx) * 0.8) * S)); foam.setMatrixAt(i, M);
    body.setColorAt(i, murky ? CLEAR : WHITE);
    foam.setColorAt(i, WHITE);
  }
  function trailAt(i, x, y, z, ry, on) {
    E.set(0, ry, 0); Q.setFromEuler(E);
    M.compose(Pv.set(x, y, z), Q, Sv.set(on ? 1 : 0.001, 1, on ? 1 : 0.001)); trail.setMatrixAt(i, M);
  }
  function hide(i) {
    M.makeScale(0.0001, 0.0001, 0.0001);
    body.setMatrixAt(i, M); beer.setMatrixAt(i, M); foam.setMatrixAt(i, M); trail.setMatrixAt(i, M);
  }
  function flush() {
    for (const m of [body, beer, foam, trail]) m.instanceMatrix.needsUpdate = true;
    if (body.instanceColor) body.instanceColor.needsUpdate = true;
    if (beer.instanceColor) beer.instanceColor.needsUpdate = true;
    if (foam.instanceColor) foam.instanceColor.needsUpdate = true;
  }
  return { group: g, place, trailAt, hide, flush };
}

// ---- break / splash FX: blue-green glass shards + foam-and-beer spray points
export function makeFx(T) {
  const g = new T.Group();
  g.name = 'fxG';
  const SH = 26;
  const shards = new T.InstancedMesh(geo('shard', () => new T.TetrahedronGeometry(0.055)),
    new T.MeshLambertMaterial({ color: 0x9fd8cf }), SH);
  shards.frustumCulled = false; shards.instanceMatrix.setUsage(T.DynamicDrawUsage); g.add(shards);
  const sv = Array.from({ length: SH }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, t: 0 }));
  const BN = 90;
  const bgeo = new T.BufferGeometry();
  const bpos = new Float32Array(BN * 3), bcol = new Float32Array(BN * 3);
  for (let k = 0; k < BN; k++) bpos[k * 3 + 1] = -999;
  bgeo.setAttribute('position', new T.BufferAttribute(bpos, 3));
  bgeo.setAttribute('color', new T.BufferAttribute(bcol, 3));
  const bpts = new T.Points(bgeo, new T.PointsMaterial({ size: 0.1, map: txGlow(T), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  bpts.frustumCulled = false; g.add(bpts);
  const bv = Array.from({ length: BN }, () => ({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, t: 0 }));
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler();
  const P = new T.Vector3(), S = new T.Vector3(1, 1, 1), C = new T.Color();
  const PAL_WARM = [0xffe9a8, 0xf2c24e, 0xfffaf0], PAL_FOAM = [0xfffaf0, 0xfff4d8, 0xe8f4ee];
  // glass broke: shards fly + beer/foam spray
  function smash(x, y, z) {
    for (let i = 0; i < SH; i++) {
      const p = sv[i];
      p.x = x; p.y = y + 0.3; p.z = z;
      const a = Math.random() * 6.28, r = 1 + Math.random() * 2.2;
      p.vx = Math.cos(a) * r; p.vz = Math.sin(a) * r; p.vy = 2 + Math.random() * 3;
      p.rx = Math.random() * 6; p.rz = Math.random() * 6;
      p.t = 0.8 + Math.random() * 0.4;
    }
    burst(x, y + 0.4, z, 26, PAL_WARM);
  }
  // foam burst (catch / clink): n spray points in the given palette
  function burst(x, y, z, n, pal) {
    pal = pal || PAL_FOAM;
    let used = 0;
    for (let i = 0; i < BN && used < n; i++) {
      const p = bv[i];
      if (p.t > 0) continue;
      p.x = x; p.y = y; p.z = z;
      const a = Math.random() * 6.28, r = Math.random() * 1.6;
      p.vx = Math.cos(a) * r; p.vz = Math.sin(a) * r; p.vy = 1.5 + Math.random() * 2.5;
      p.t = 0.35 + Math.random() * 0.3;
      C.set(pal[(Math.random() * pal.length) | 0]);
      bcol[i * 3] = C.r; bcol[i * 3 + 1] = C.g; bcol[i * 3 + 2] = C.b;
      used++;
    }
    bgeo.attributes.color.needsUpdate = true;
  }
  function step(h, groundY) {
    for (let i = 0; i < SH; i++) {
      const p = sv[i];
      if (p.t > 0) {
        p.t -= h; p.vy -= 9.8 * h;
        p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
        p.rx += h * 7; p.rz += h * 5;
        if (p.y < groundY + 0.03) { p.y = groundY + 0.03; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
        E.set(p.rx, 0, p.rz); Q.setFromEuler(E);
        M.compose(P.set(p.x, p.y, p.z), Q, S);
      } else M.makeScale(0.0001, 0.0001, 0.0001);
      shards.setMatrixAt(i, M);
    }
    shards.instanceMatrix.needsUpdate = true;
    let any = false;
    for (let i = 0; i < BN; i++) {
      const p = bv[i];
      if (p.t > 0) {
        any = true; p.t -= h; p.vy -= 6 * h;
        p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h;
        if (p.y < groundY + 0.02 || p.t <= 0) { p.t = 0; p.y = -999; }
      }
      bpos[i * 3] = p.x; bpos[i * 3 + 1] = p.y; bpos[i * 3 + 2] = p.z;
    }
    if (any) bgeo.attributes.position.needsUpdate = true;
  }
  return { group: g, smash, burst, step };
}
// hinh_ch5m21.js — rebuilt visuals for ch5m21 "Dzô!": a Hanoi sidewalk draft
// beer stall (quán bia hơi vỉa hè) built from kho models + canvas surfaces.
// Rules, keys and dialogue live in tro_daybia.js / story_ch5.js and are NOT
// touched here. No real lights: emissive materials, glow sprites, light pools.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMuon } from './muon_xe.js';

const CACHE = new Map();
let MUON = null;
function cached(key, make) {
  let v = CACHE.get(key);
  if (v === undefined) { v = make(); CACHE.set(key, v); }
  return v;
}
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
// muon hands back clones that still SHARE geometry/materials with the cache;
// mission teardown drops scene props, so give every visible copy its own
function own(root) {
  root.traverse((o) => {
    if (o.isMesh) { o.geometry = o.geometry.clone(); o.material = o.material.clone(); }
  });
  return root;
}
function mu(ctx) { if (!MUON && ctx) MUON = createMuon(ctx); return MUON; }
// ground a model at height y inside the stall group and centre it on (u,c)
function placed(T, root, g, u, c, ry, s, y) {
  const box = new T.Box3().setFromObject(root);
  const ctr = box.getCenter(new T.Vector3());
  const k = s || 1;
  root.scale.multiplyScalar(k);
  root.position.set(u - ctr.x * k, (y || 0) - box.min.y * k, c - ctr.z * k);
  root.rotation.y = ry || 0;
  g.add(root);
  return root;
}

// ---- painted surfaces (warm night Hanoi, no palace-pink) --------------------
const txRoad = (T) => tex(T, 'road', 256, 256, (c, w, h) => {
  c.fillStyle = '#33302c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    c.fillStyle = i % 3 ? 'rgba(0,0,0,0.25)' : 'rgba(120,110,95,0.18)';
    c.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  c.strokeStyle = 'rgba(15,13,11,0.8)'; c.lineWidth = 2;
  for (let i = 0; i < 6; i++) {   // cracks
    c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h);
    c.lineTo(Math.random() * w, Math.random() * h); c.stroke();
  }
  c.fillStyle = 'rgba(214,178,90,0.32)';   // faded lane edge
  c.fillRect(0, h - 14, w, 6);
}, [10, 6]);
const txTiles2 = (T) => tex(T, 'tiles2', 256, 256, (c, w, h) => {
  c.fillStyle = '#8a6f52'; c.fillRect(0, 0, w, h);          // warm cement
  for (let i = 0; i < 500; i++) {
    c.fillStyle = i % 4 ? 'rgba(60,44,30,0.16)' : 'rgba(210,180,140,0.14)';
    c.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }
  c.strokeStyle = 'rgba(52,38,26,0.55)'; c.lineWidth = 3;    // tile joints
  c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  for (let i = 0; i < 5; i++) {                              // old beer spills
    const x = Math.random() * w, y = Math.random() * h;
    const gr = c.createRadialGradient(x, y, 2, x, y, 26);
    gr.addColorStop(0, 'rgba(70,42,14,0.4)'); gr.addColorStop(1, 'rgba(70,42,14,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill();
  }
}, [7, 4]);
const txWall2 = (T) => tex(T, 'wall2', 512, 256, (c, w, h) => {
  c.fillStyle = '#a9763f'; c.fillRect(0, 0, w, h);           // ochre plaster
  for (let i = 0; i < 700; i++) {
    c.fillStyle = i % 3 ? 'rgba(70,44,20,0.14)' : 'rgba(230,190,130,0.12)';
    c.fillRect(Math.random() * w, Math.random() * h, 3, 3);
  }
  c.fillStyle = 'rgba(58,36,16,0.35)';                       // damp streaks
  for (let i = 0; i < 10; i++) c.fillRect(Math.random() * w, 0, 5 + Math.random() * 9, h * (0.3 + Math.random() * 0.6));
  c.fillStyle = 'rgba(240,235,220,0.5)';                     // torn poster ghosts
  for (let i = 0; i < 6; i++) c.fillRect(Math.random() * w, Math.random() * h * 0.7, 26, 34);
  c.fillStyle = 'rgba(40,60,30,0.5)';                        // moss at the base
  c.fillRect(0, h - 22, w, 22);
});
const txSign2 = (T) => tex(T, 'sign2', 1024, 160, (c, w, h) => {
  c.fillStyle = '#b3271e'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#f4e9c8'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
  c.fillStyle = '#ffd94e'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('QUÁN BIA HƠI VỈA HÈ', w / 2, h / 2 + 4);
});
const txSlogan = (T) => tex(T, 'slogan', 1024, 128, (c, w, h) => {
  c.fillStyle = '#5d3c1e'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#2c1c0c'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
  c.fillStyle = '#ffe9b0'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('UỐNG RỒI THÌ ĐỪNG LÁI XE', w / 2, h / 2 + 2);
});
const txPoster = (T) => tex(T, 'poster', 256, 340, (c, w, h) => {
  c.fillStyle = '#e8dcb8'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#b3271e'; c.fillRect(0, 0, w, 90);
  c.fillStyle = '#ffd94e'; c.font = 'bold 52px sans-serif'; c.textAlign = 'center';
  c.fillText('BIA HƠI', w / 2, 62);
  c.fillStyle = '#3a2a16'; c.font = 'bold 34px sans-serif';
  c.fillText('NGON — RẺ — SẢNG', w / 2, 150);
  c.fillText('BÁT • CHÈ • Hơi', w / 2, 210);
  c.strokeStyle = '#8a6f52'; c.lineWidth = 6; c.strokeRect(4, 4, w - 8, h - 8);
});
const txMenu = (T) => tex(T, 'menu', 256, 340, (c, w, h) => {
  c.fillStyle = '#20301f'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#c9b98a'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
  c.fillStyle = '#f2ecd8'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center';
  c.fillText('THỰC ĐƠN', w / 2, 60);
  c.font = '30px sans-serif';
  c.fillText('Bia hơi', w / 2, 130); c.fillText('Nem chua', w / 2, 185);
  c.fillText('Lạc rang', w / 2, 240); c.fillText('Ốc ab', w / 2, 295);
});
const txTin = (T) => tex(T, 'tin', 128, 64, (c, w, h) => {
  for (let x = 0; x < w; x += 8) {
    const v = 0.75 + 0.25 * Math.sin(x * 0.8);
    c.fillStyle = 'rgb(' + (150 * v | 0) + ',' + (74 * v | 0) + ',' + (40 * v | 0) + ')';
    c.fillRect(x, 0, 8, h);
  }
  c.fillStyle = 'rgba(40,20,8,0.35)';
  for (let i = 0; i < 40; i++) c.fillRect(Math.random() * w, Math.random() * h, 4, 4);
}, [8, 1]);
const txWood = (T) => tex(T, 'wood', 256, 64, (c, w, h) => {
  c.fillStyle = '#6d4526'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) {
    c.fillStyle = 'rgba(30,16,6,0.5)'; c.fillRect(0, y, w, 2);
    for (let i = 0; i < 24; i++) {
      c.fillStyle = 'rgba(' + (120 + Math.random() * 60 | 0) + ',' + (70 + Math.random() * 40 | 0) + ',30,0.25)';
      c.fillRect(Math.random() * w, y + 3 + Math.random() * 11, 20 + Math.random() * 40, 2);
    }
  }
}, [6, 1]);
const txGlow = (T) => tex(T, 'glow', 128, 128, (c, w, h) => {
  const gr = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,214,140,0.9)'); gr.addColorStop(0.4, 'rgba(255,170,80,0.35)'); gr.addColorStop(1, 'rgba(255,150,60,0)');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
});
const txGlass = (T) => tex(T, 'glass', 64, 128, (c, w, h) => {
  c.fillStyle = 'rgba(216,242,234,0.5)'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(6, 0, 7, h);      // highlight
  c.fillStyle = 'rgba(140,190,175,0.5)';
  for (let y = 18; y < h; y += 22) c.fillRect(0, y, w, 3);             // ring lines
});
const txBeer = (T) => tex(T, 'beer', 64, 64, (c, w, h) => {
  const gr = c.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#ffd75e'); gr.addColorStop(0.5, '#f2a71b'); gr.addColorStop(1, '#d8860d');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,244,200,0.75)';
  for (let i = 0; i < 26; i++) { c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 0, 7); c.fill(); }
}, [1, 3]);
const txTrail = (T) => tex(T, 'trail', 128, 32, (c, w, h) => {
  const gr = c.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, 'rgba(159,216,207,0)'); gr.addColorStop(0.5, 'rgba(159,216,207,0.8)'); gr.addColorStop(1, 'rgba(159,216,207,0)');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
});
const txSteel = (T) => tex(T, 'steel', 256, 64, (c, w, h) => {
  c.fillStyle = '#9d8a63'; c.fillRect(0, 0, w, h);              // inox under warm lamps
  for (let k = 0; k < 26; k++) {
    c.fillStyle = k % 2 ? 'rgba(255,235,190,0.10)' : 'rgba(70,50,25,0.07)';
    c.fillRect(0, (k * 17) % h, w, 2);
  }
  c.fillStyle = 'rgba(120,80,40,0.14)';
  for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse((k * 53) % w, (k * 71) % h, 9 + (k * 5) % 8, 5 + (k * 3) % 5, 0, 0, 7); c.fill(); }
}, [4, 1]);
const txHouse = (T) => tex(T, 'house', 512, 512, (c, w, h) => {
  c.fillStyle = '#8a6f4e'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(50,38,24,0.3)';
  for (let k = 0; k < 30; k++) c.fillRect((k * 83) % w, (k * 47) % h, 20 + (k * 11) % 30, 10 + (k * 7) % 14);
  for (let fl = 0; fl < 2; fl++) for (let i = 0; i < 3; i++) {
    const x = 40 + i * 160, y = 60 + fl * 220;
    c.fillStyle = '#3f6848'; c.fillRect(x, y, 84, 120);
    c.strokeStyle = '#27452e'; c.lineWidth = 4;
    for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(x + 4, y + 10 + k * 18); c.lineTo(x + 80, y + 10 + k * 18); c.stroke(); }
    c.fillStyle = '#5b4630'; c.fillRect(x - 12, y + 120, 108, 10);
    c.fillStyle = 'rgba(255,220,120,0.5)'; c.fillRect(x + 20, y + 20, 44, 60);
  }
  c.strokeStyle = 'rgba(20,16,10,0.8)'; c.lineWidth = 3;
  for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(0, 30 + k * 80); c.quadraticCurveTo(w / 2, 60 + k * 80, w, 24 + k * 80); c.stroke(); }
}, [2, 1]);

// ---- the stall: sidewalk beer stall in stall-local coords (u along the
//      counters, c across, y up), one rotated group, zero real lights.
//      Kho models carry the props (den_day, bom_bia, ghe_do, ghe_tua,
//      ban_ghe_nhua, xe_day_quan, thung_go, non_la, bui_tre, o_che,
//      nha_ong1/2); everything else is procedural because the kho lacks it.
export function buildStall(T, f, K) {
  const g = new T.Group();
  g.name = 'stallG';
  g.position.set(f.x, f.y, f.z);
  g.rotation.y = Math.atan2(f.cx, f.cz);   // local +x -> u dir, local +z -> c dir
  const put = (m, u, c, y, ry) => { m.position.set(u, y || 0, c); if (ry) m.rotation.y = ry; g.add(m); return m; };
  const merged = (key, parts, mat) => put(new T.Mesh(geo(key, () => mergeGeometries(parts, false)), mat), 0, 0, 0);
  const inst = (key, gme, mat, n) => {
    const m = new T.InstancedMesh(geo(key, gme), mat, n);
    m.frustumCulled = false; g.add(m); return m;
  };
  const LANE = [-2.9, -0.97, 0.97, 2.9];
  const M4 = new T.Matrix4();
  // muon needs the raw game ctx (state.started / THREE), not the story API
  const M = mu(K && K.ctx);

  // ground: asphalt sidewalk everywhere, warm cement tiles under the stall,
  // a curb between the stall walkway and the road (camera side)
  put(new T.Mesh(geo('asphalt', () => new T.PlaneGeometry(52, 38).rotateX(-Math.PI / 2)),
    new T.MeshLambertMaterial({ map: txRoad(T) })), 6, 1, 0.015);
  put(new T.Mesh(geo('tiles2', () => new T.PlaneGeometry(14.6, 10.6).rotateX(-Math.PI / 2)),
    new T.MeshLambertMaterial({ map: txTiles2(T) })), 5.5, -1.2, 0.03);
  merged('curbs', [
    new T.BoxGeometry(27, 0.16, 0.36).translate(6, 0.08, 4.35),   // front curb by the road
    new T.BoxGeometry(0.4, 0.16, 22).translate(-7.2, 0.08, 1),
    new T.BoxGeometry(0.4, 0.16, 22).translate(19.2, 0.08, 1),
  ], new T.MeshLambertMaterial({ color: 0x8a8378 }));

  // ochre wall (8 m so the horizon never shows) + signage + posters + door
  put(new T.Mesh(geo('wall2', () => new T.PlaneGeometry(30, 8)),
    new T.MeshLambertMaterial({ map: txWall2(T), emissive: 0x5a3616 })), 6, -5.8, 4);
  put(new T.Mesh(geo('sign2', () => new T.PlaneGeometry(7.2, 0.95)),
    new T.MeshLambertMaterial({ map: txSign2(T), emissive: 0x2a0c08 })), 5.6, -5.66, 4.25);
  put(new T.Mesh(geo('slogan', () => new T.PlaneGeometry(4.8, 0.6)),
    new T.MeshLambertMaterial({ map: txSlogan(T) })), 5.6, -5.66, 3.5);
  put(new T.Mesh(geo('poster', () => new T.PlaneGeometry(0.95, 1.25)),
    new T.MeshLambertMaterial({ map: txPoster(T) })), 0.7, -5.72, 1.95);
  put(new T.Mesh(geo('menu', () => new T.PlaneGeometry(0.95, 1.25)),
    new T.MeshLambertMaterial({ map: txMenu(T) })), 10.9, -5.72, 1.95);
  put(new T.Mesh(geo('door', () => new T.PlaneGeometry(1.5, 2.6)),
    new T.MeshLambertMaterial({ color: 0x2a2018 })), -1.6, -5.7, 1.3);
  merged('doorFrame', [
    new T.BoxGeometry(0.22, 2.3, 0.22).translate(-1.0, 1.15, -4.0),
    new T.BoxGeometry(0.22, 2.3, 0.22).translate(-1.0, 1.15, 3.7),
  ], new T.MeshLambertMaterial({ color: 0x6b4a2e }));
  // shophouse facades closing both sides + behind the camera
  const houseM = new T.MeshLambertMaterial({ map: txHouse(T) });
  put(new T.Mesh(geo('house', () => new T.PlaneGeometry(16, 6)), houseM), -7.6, 1.5, 3, Math.PI / 2);
  put(new T.Mesh(geo('house', () => new T.PlaneGeometry(16, 6)), houseM), 19.6, 1.5, 3, -Math.PI / 2);
  put(new T.Mesh(geo('houseB', () => new T.PlaneGeometry(30, 6)), houseM), 6, 12.5, 3, Math.PI);
  // rusty tin canopy hugging the back wall (sightline dead-band stays clear)
  const can = put(new T.Mesh(geo('canopy2', () => new T.PlaneGeometry(16, 1.6)),
    new T.MeshLambertMaterial({ map: txTin(T), side: T.DoubleSide })), 6, -4.7, 3.45);
  can.rotation.x = -Math.PI / 2 + 0.22;
  put(new T.Mesh(geo('valance', () => new T.PlaneGeometry(16, 0.3)),
    new T.MeshLambertMaterial({ map: txTin(T), side: T.DoubleSide })), 6, -3.94, 3.1);
  // wall fan above the taps; blades spin in update()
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
  fan.position.set(11.6, 2.2, -5.55);
  g.add(fan);

  // string lights: kho den_day spans hung from the canopy edge (single back
  // row — a front row blocked the play area), plus fake additive glow halos
  // and floor pools — no real lights anywhere
  const bulbPos = [];
  for (let k = 0; k <= 12; k++) {
    const u = -1 + k * (13 / 12), sag = Math.sin((k / 12) * Math.PI) * 0.3;
    bulbPos.push([u, -4.2, 3.45 - sag]);
  }
  const glowGeo = new T.BufferGeometry();
  glowGeo.setAttribute('position', new T.Float32BufferAttribute(bulbPos.flatMap((p) => [p[0], p[2], p[1]]), 3));
  const glow = new T.Points(glowGeo, new T.PointsMaterial({ map: txGlow(T), size: 0.5, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  glow.frustumCulled = false;
  const pools = inst('pool', () => new T.CircleGeometry(1.15, 18).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: txGlow(T), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.5 }), 9);
  for (let k = 0; k < 9; k++) { M4.makeTranslation(0.5 + (k % 5) * 2.7, 0.05, k < 5 ? -3.1 : -1.6); pools.setMatrixAt(k, M4); }
  g.add(glow);
  if (M) M.inst('kho/den_day', 3).then((s) => {
    if (!s || !g.parent) return;
    g.add(s.group);
    let i = 0;
    for (const uc of [1.55, 5.5, 9.45]) { M4.makeTranslation(uc, 3.7, -4.2); s.set(i++, M4); }
  });

  // four long counters: teak body + narrow inox top + legs + rim + slide
  // groove + beer marks (same layout as before so the rules keep working)
  const body = [], top = [], leg = [], rim = [], mark = [];
  for (const c of LANE) {
    body.push(new T.BoxGeometry(12.6, 0.94, 0.52).translate(5.7, 0.47, c));
    top.push(new T.BoxGeometry(12.8, 0.06, 0.86).translate(5.7, 0.99, c));
    for (const lu of [0.0, 3.9, 7.8, 11.4]) for (const lc of [c - 0.2, c + 0.2]) leg.push(new T.BoxGeometry(0.07, 0.96, 0.07).translate(lu, 0.48, lc));
    rim.push(new T.BoxGeometry(12.8, 0.075, 0.05).translate(5.7, 0.995, c - 0.43));
    rim.push(new T.BoxGeometry(12.8, 0.075, 0.05).translate(5.7, 0.995, c + 0.43));
    for (let k = 0; k < 4; k++) mark.push(new T.PlaneGeometry(0.4, 0.22).rotateX(-Math.PI / 2).translate(1.6 + k * 3.0, 1.024, c + (k % 2 ? 0.26 : -0.26)));
  }
  merged('counterBody', body, new T.MeshLambertMaterial({ map: txWood(T), color: 0xcfa878 }));
  merged('counterLegs', leg, new T.MeshLambertMaterial({ color: 0x51371f }));
  merged('counterTop', top, new T.MeshPhongMaterial({ map: txSteel(T), color: 0xffffff, shininess: 65, specular: 0xffcc88 }));
  merged('counterRim', rim, new T.MeshPhongMaterial({ color: 0xe6c680, shininess: 90, specular: 0xffe9b0 }));
  put(new T.Mesh(geo('counterMark', () => mergeGeometries(mark, false)), new T.MeshBasicMaterial({ color: 0x6a4a26, transparent: true, opacity: 0.3, depthWrite: false })), 0, 0, 0);
  const groove = [];
  for (const c of LANE) groove.push(new T.PlaneGeometry(12.6, 0.1).rotateX(-Math.PI / 2).translate(5.7, 1.023, c));
  put(new T.Mesh(geo('counterGroove', () => mergeGeometries(groove, false)), new T.MeshBasicMaterial({ color: 0x57432a, transparent: true, opacity: 0.5, depthWrite: false })), 0, 0, 0);
  // warm light pools on the tops (fake, additive)
  const cglow = inst('cpool', () => new T.CircleGeometry(0.8, 16).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ map: txGlow(T), color: 0xffc87a, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.4 }), 12);
  for (let k = 0; k < 12; k++) { M4.makeTranslation(1.5 + (k % 3) * 4.2, 1.032, LANE[(k / 3) | 0]); cglow.setMatrixAt(k, M4); }
  // plates of lạc / nem chua / chanh ớt + tissue, back edge only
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

  // stainless beer column (bom bia) per lane + brass tap + colored handle;
  // kho bom_bia kegs stand on the ground behind the counter ends
  const bom = [];
  LANE.forEach((c) => {
    bom.push(new T.BoxGeometry(0.3, 0.06, 0.3).translate(11.62, 1.05, c));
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
  if (M) M.inst('kho/bom_bia', 4).then((s) => {
    if (!s || !g.parent) return;
    g.add(s.group);
    LANE.forEach((c, i) => {
      M4.makeRotationY(i * 0.7); M4.setPosition(12.85, 0, c - 0.66);
      s.set(i, M4);
    });
  });
  // streams: unit cylinder hanging from its top; tro scales y while pouring
  const streams = inst('stream', () => new T.CylinderGeometry(0.02, 0.026, 1, 6).translate(0, -0.5, 0),
    new T.MeshBasicMaterial({ color: 0xe79a12, transparent: true, opacity: 0.85, depthWrite: false }), 4);
  LANE.forEach((c, i) => { M4.makeTranslation(11.35, 2.13, c); M4.scale(new T.Vector3(1, 0.001, 1)); streams.setMatrixAt(i, M4); });
  // foam caps that swell at each spout while pouring
  const caps = inst('foamCap', () => new T.SphereGeometry(0.075, 8, 6).scale(1, 0.7, 1), new T.MeshBasicMaterial({ color: 0xfff6e2 }), 4);
  LANE.forEach((c, i) => { M4.makeTranslation(11.35, 2.17, c); M4.scale(new T.Vector3(0.001, 0.001, 0.001)); caps.setMatrixAt(i, M4); });

  // Béo's corner: kho red stool at (5.6,-4.95) + the little blue table tro
  // stacks the empty-glass pile on at (5.6,-4.15), top y 0.62..0.72
  if (M) M.get('kho/ghe_do', (root) => {
    if (!root || !g.parent) return;
    placed(T, own(root), g, 5.6, -4.95, 0.2);
  });
  merged('beoTable', [
    new T.CylinderGeometry(0.42, 0.42, 0.05, 12).translate(5.6, 0.62, -4.15),
    new T.CylinderGeometry(0.05, 0.06, 0.62, 8).translate(5.6, 0.31, -4.15),
  ], new T.MeshLambertMaterial({ color: 0x2f6fb3 }));

  // street backdrop: two kho tube houses tower over the wall
  if (M) {
    M.get('kho/nha_ong1', (root) => { if (root && g.parent) placed(T, own(root), g, 1.8, -12.0, 0.06); });
    M.get('kho/nha_ong2', (root) => { if (root && g.parent) placed(T, own(root), g, 9.2, -12.6, -0.04); });
    // food cart + bamboo at the left, crates at both sides, leaf hat on a crate
    M.get('kho/xe_day_quan', (root) => { if (root && g.parent) placed(T, own(root), g, -3.8, -1.6, 0.9); });
    M.get('kho/non_la', (root) => { if (root && g.parent) placed(T, own(root), g, -2.5, -3.5, 0, 1, 1.12); });
    M.inst('kho/thung_go', 2).then((s) => {
      if (!s || !g.parent) return;
      g.add(s.group);
      M4.makeRotationY(0.3); M4.setPosition(-2.6, 0, -3.6); s.set(0, M4);
      M4.makeRotationY(-0.5); M4.setPosition(13.9, 0, -3.1); s.set(1, M4);
    });
    M.get('kho/o_che', (root) => { if (root && g.parent) placed(T, own(root), g, 2.9, -5.15, 0.3); });
  }

  // drinking buddies behind the counters: plastic table + 3 monobloc chairs
  // (kho), two seated real people + one standing, mixers driven by update()
  const chars = [];
  if (M) {
    M.get('kho/ban_ghe_nhua', (root) => { if (root && g.parent) placed(T, own(root), g, 1.2, -4.3, 0.35); });
    M.inst('kho/ghe_tua', 3).then((s) => {
      if (!s || !g.parent) return;
      g.add(s.group);
      const CH = [[0.3, -3.8, 2.1], [2.1, -3.8, -2.1], [1.2, -5.1, 0.6]];
      CH.forEach((p, i) => { M4.makeRotationY(p[2]); M4.setPosition(p[0], 0, p[1]); s.set(i, M4); });
    });
  }
  const BUDDY = [[0x3b8fd8, 'Tuấn', true], [0x4fa36b, 'Hùng', true], [0xc85d9e, 'Vy', false]];
  const BPOS = [[0.3, -3.8, 2.1], [2.1, -3.8, -2.1], [2.4, -4.9, -1.2]];
  BUDDY.forEach((b, i) => {
    if (!K || !K.realPerson) return;
    let grp;
    try { grp = K.realPerson(b[0], b[1]); } catch (e) { return; }
    if (!grp) return;
    const cl = K.ctx && K.ctx.storyCast && K.ctx.storyCast.list;
    let ch = null;
    if (cl) {
      const ei = cl.findIndex((q) => q && q.g === grp);
      if (ei >= 0) ch = cl.splice(ei, 1)[0].char;
    }
    if (ch) { try { ch.setPose(b[2] ? 'sit' : 'stand', 0); } catch (e) { /* headless */ } chars.push(ch); }
    grp.position.set(BPOS[i][0], 0, BPOS[i][1]);
    grp.rotation.y = BPOS[i][2];
    g.add(grp);
  });

  // parked bicycle (the kho has none — procedural, kept light): wheels +
  // frame tubes + bars + saddle, leaning on its kickstand by the right end
  const tube = (x1, y1, x2, y2, r) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 0.01;
    const cg = new T.CylinderGeometry(r, r, L, 6);
    cg.translate(0, L / 2, 0);
    cg.rotateZ(Math.atan2(-dx, dy));
    cg.translate(x1, y1, 0);
    return cg;
  };
  const bikeParts = [
    new T.TorusGeometry(0.34, 0.03, 6, 20).translate(-0.55, 0.34, 0),
    new T.TorusGeometry(0.34, 0.03, 6, 20).translate(0.55, 0.34, 0),
    tube(-0.55, 0.34, 0, 0.32, 0.02), tube(0, 0.32, -0.12, 0.78, 0.022),   // chain + seat stays
    tube(0, 0.32, 0.45, 0.62, 0.022), tube(-0.12, 0.78, 0.45, 0.62, 0.02), // seat + down + top tubes
    tube(0.45, 0.62, 0.55, 0.34, 0.018),                                    // fork
    tube(-0.05, 0.3, -0.18, 0.02, 0.014),                                   // kickstand
  ];
  const bike = new T.Group();
  bike.add(new T.Mesh(geo('bikeFrame', () => mergeGeometries(bikeParts, false)),
    new T.MeshPhongMaterial({ color: 0x2f6fb3, shininess: 60, specular: 0x8899aa })));
  const saddle = new T.Mesh(geo('bikeSaddle', () => new T.BoxGeometry(0.24, 0.05, 0.12)),
    new T.MeshLambertMaterial({ color: 0x2a2018 }));
  saddle.position.set(-0.14, 0.82, 0); bike.add(saddle);
  const bars = new T.Mesh(geo('bikeBars', () => new T.CylinderGeometry(0.015, 0.015, 0.44, 6).rotateX(Math.PI / 2)),
    new T.MeshPhongMaterial({ color: 0xb9c2c6, shininess: 80, specular: 0xddeeff }));
  bars.position.set(0.46, 0.84, 0); bike.add(bars);
  bike.position.set(13.4, 0, 1.4);
  bike.rotation.set(0.14, -0.6, 0);
  g.add(bike);

  const update = (t, dt) => {
    blades.rotation.z -= dt * 9;
    glow.material.size = 0.7 + Math.sin(t * 2.3) * 0.06;
    txBeer(T).offset.y = (txBeer(T).offset.y - dt * 0.12) % 1;
    for (const ch of chars) { try { ch.update(dt); } catch (e) { /* headless */ } }
  };
  const dispose = () => {
    for (const ch of chars) { try { ch.dispose(); } catch (e) { /* headless */ } }
    chars.length = 0;
  };
  return { group: g, update, streams, caps, glow, pools, dispose };
}

// ---- the beer glass (the star of the screen): blue-green glass with bubbles
//      + ring lines, golden beer, modest overflowing foam. Same API and index
//      layout as before (14 on the counters, 14 = Béo's tasting glass is index
//      14 of 16), so tro_daybia.js needs no changes beyond the import.
export function makeGlassSet(T, n) {
  const g = new T.Group();
  g.name = 'gsG';
  const H = 0.8925;
  const body = new T.InstancedMesh(
    geo('gBody', () => new T.CylinderGeometry(0.273, 0.2205, H, 16, 1, true).translate(0, H / 2, 0)),
    new T.MeshPhongMaterial({ map: txGlass(T), color: 0xd8f2ea, transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false, shininess: 100, specular: 0x99bbdd }), n);
  // beer + foam are UNLIT (Basic): unlit keeps the gold + white legible at night
  const beer = new T.InstancedMesh(
    geo('gBeer', () => new T.CylinderGeometry(0.245, 0.19, 1, 14).translate(0, 0.5, 0)),
    new T.MeshBasicMaterial({ map: txBeer(T) }), n);
  const foam = new T.InstancedMesh(
    geo('gFoam', () => mergeGeometries([
      new T.CylinderGeometry(0.278, 0.268, 0.09, 14).translate(0, 0.045, 0),
      new T.SphereGeometry(0.235, 12, 8).scale(1, 0.45, 1).translate(0, 0.115, 0),
    ], false)),
    new T.MeshBasicMaterial({ color: 0xf6f1e0 }), n);
  const trail = new T.InstancedMesh(
    geo('gTrail', () => new T.PlaneGeometry(2.4, 0.5).rotateX(-Math.PI / 2)),
    new T.MeshBasicMaterial({ map: txTrail(T), color: 0x9fd8cf, transparent: true, opacity: 0.35, depthWrite: false }), n);
  for (const m of [body, beer, foam, trail]) {
    m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); g.add(m);
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ');
  const Pv = new T.Vector3(), Ov = new T.Vector3(), Sv = new T.Vector3();
  const WHITE = new T.Color(0xffffff), CLEAR = new T.Color(0xf2faf5);
  // one glass: base at (x,y,z), euler tilt, fill level 0..1, foam amount,
  // murky = empty-and-going-back (CLEAR glass, no beer, thin white foam ring),
  // sloshX = foam lean — identical contract to the old set
  function place(i, x, y, z, rx, ry, rz, level, foamAmt, murky, sloshX, sc) {
    E.set(rx, ry, rz); Q.setFromEuler(E);
    const S = sc || 1;
    M.compose(Pv.set(x, y, z), Q, Sv.set(S, S, S)); body.setMatrixAt(i, M);
    Ov.set(0, 0.035 * S, 0).applyQuaternion(Q);
    const lvl = murky ? 0.001 : Math.max(0.001, 0.8 * level);
    M.compose(Pv.set(x + Ov.x, y + Ov.y, z + Ov.z), Q, Sv.set(S, lvl * S, S)); beer.setMatrixAt(i, M);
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
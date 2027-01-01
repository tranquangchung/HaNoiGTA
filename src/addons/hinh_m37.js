// hinh_m37.js — ch8m37 "Flycam dây điện": props for the new story (a bird stole the wig).
// The fat wig-thief bird, the glossy black gel wig, the drone's grab hook, Phế Lu's
// headgear (nón/rổ/mũ bảo hiểm), win-scene hearts, birds perched on the wires, district
// loudspeakers, balcony laundry and the tangled diagonal wires. Shared caches, one
// InstancedMesh per repeated prop, canvas texture 64px, no new lights.

const GC = {};                                    // geometry cache (module-level, reused across runs)
function sg(K) {
  if (!GC.b) {
    const t = K.THREE;
    GC.b = new t.BoxGeometry(1, 1, 1);
    GC.s = new t.SphereGeometry(1, 10, 8);
    GC.sh = new t.SphereGeometry(1, 6, 5);
    GC.c = new t.CylinderGeometry(1, 1, 1, 8);
    GC.cone = new t.ConeGeometry(1, 1, 14);                  // apex +y
    GC.horn = new t.ConeGeometry(1, 1, 10); GC.horn.rotateX(Math.PI / 2);   // cone axis -> +z
    GC.beak = new t.ConeGeometry(1, 1, 8); GC.beak.rotateZ(-Math.PI / 2);   // cone axis -> +x
    GC.dome = new t.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    GC.t = new t.TorusGeometry(1, 0.16, 6, 14);
    GC.plane = new t.PlaneGeometry(0.24, 0.24);
  }
  return GC;
}
const MC = {};
// VIEC 37: mission reads bright at ANY hour — self-lit Basic materials (DEP
// allows unlit), no sun/hemi dependence, no dark vignette at night.
function sm(K, col, phong) {
  const key = col + (phong ? 'p' : '');
  if (!MC[key]) MC[key] = new K.THREE.MeshBasicMaterial({ color: col });
  return MC[key];
}
function lam(K, col, opt) {
  const key = 'l' + col + JSON.stringify(opt || {});
  if (!MC[key]) MC[key] = new K.THREE.MeshBasicMaterial(Object.assign({ color: col }, opt || {}));
  return MC[key];
}
function bas(K, col, opt) {
  const key = 'b' + col + JSON.stringify(opt || {});
  if (!MC[key]) MC[key] = new K.THREE.MeshBasicMaterial(Object.assign({ color: col }, opt || {}));
  return MC[key];
}

// ---------------------------------------------------------------- canvas textures (module-cached, small, shared)
const TX = {};
let SEED = 7;
const rnd = () => (SEED = (SEED * 1664525 + 1013904223) >>> 0) / 4294967296;
function cvTex(K, key, w, h, draw, rep) {
  if (TX[key]) return TX[key];
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new K.THREE.CanvasTexture(cv);
  if (K.THREE.SRGBColorSpace) t.colorSpace = K.THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = K.THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return TX[key] = t;
}
function wallTex(K) {
  return cvTex(K, 'wall', 256, 256, (x, w, h) => {
    x.fillStyle = '#c6b99f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {                                   // damp stains and patched plaster
      x.fillStyle = i % 3 ? 'rgba(120,105,84,0.16)' : 'rgba(160,150,130,0.20)';
      x.beginPath(); x.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 26, 4 + rnd() * 16, rnd() * 3, 0, 7); x.fill();
    }
    for (let i = 0; i < 26; i++) {                                   // peeling patches, darker undercoat showing
      x.fillStyle = 'rgba(96,84,66,0.35)';
      x.fillRect(rnd() * w, rnd() * h, 8 + rnd() * 30, 5 + rnd() * 22);
    }
    x.strokeStyle = 'rgba(70,60,48,0.5)'; x.lineWidth = 1;            // cracks
    for (let i = 0; i < 7; i++) {
      x.beginPath(); let cx = rnd() * w, cy = 0;
      x.moveTo(cx, cy);
      for (let s = 0; s < 8; s++) { cx += (rnd() - 0.5) * 14; cy += h / 8; x.lineTo(cx, cy); }
      x.stroke();
    }
    x.fillStyle = 'rgba(90,110,70,0.25)';                             // moss at the damp bottom
    x.fillRect(0, h - 26, w, 26);
    x.fillStyle = 'rgba(60,52,42,0.30)';
    x.fillRect(0, 0, w, 3); x.fillRect(0, h / 2 - 1, w, 2);           // floor lines
  });
}
function winTex(K) {
  return cvTex(K, 'win', 128, 128, (x, w, h) => {
    x.fillStyle = '#3f7a52'; x.fillRect(0, 0, w, h);                   // green shutters
    x.fillStyle = '#2f5f40';
    for (let y = 6; y < h - 6; y += 8) { x.fillRect(4, y, 26, 3); x.fillRect(w - 30, y, 26, 3); }
    x.fillStyle = '#8fb0c0'; x.fillRect(32, 8, w - 64, h - 16);        // glass
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.beginPath(); x.moveTo(36, h - 12); x.lineTo(70, 12); x.lineTo(86, 12); x.lineTo(52, h - 12); x.fill();
    x.strokeStyle = '#26343c'; x.lineWidth = 4; x.strokeRect(32, 8, w - 64, h - 16);
    x.beginPath(); x.moveTo(w / 2, 8); x.lineTo(w / 2, h - 8); x.stroke();
    x.fillStyle = '#d8d2c4'; x.fillRect(28, h - 10, w - 56, 6);        // sill
  });
}
function barsTex(K) {
  return cvTex(K, 'bars', 64, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#2b2e34';
    for (let px = 2; px < w; px += 8) x.fillRect(px, 0, 3, h);         // iron bars
    x.fillRect(0, 6, w, 5); x.fillRect(0, h - 12, w, 5);               // rails
  });
}
function signTex(K, key, text, bg, fg) {
  return cvTex(K, 'sign' + key, 256, 64, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = fg; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6);
    x.fillStyle = fg; x.font = 'bold 30px system-ui,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, w / 2, h / 2 + 2);
  });
}
function tileTex(K) {
  return cvTex(K, 'tile', 128, 128, (x, w, h) => {
    x.fillStyle = '#8f8b81'; x.fillRect(0, 0, w, h);
    for (let ty = 0; ty < 4; ty++) for (let tx = 0; tx < 4; tx++) {
      x.fillStyle = (tx + ty) % 2 ? '#b6b1a5' : '#ada89c';
      x.fillRect(tx * 32 + 2, ty * 32 + 2, 28, 28);
      if ((tx * 7 + ty * 13) % 5 === 0) { x.fillStyle = 'rgba(90,86,76,0.5)'; x.fillRect(tx * 32 + 6, ty * 32 + 6, 10, 8); }
    }
  }, [1, 1]);
}
function tinTex(K) {
  return cvTex(K, 'tin', 64, 64, (x, w, h) => {
    for (let px = 0; px < w; px += 8) { x.fillStyle = (px / 8) % 2 ? '#8a4a3a' : '#7c4132'; x.fillRect(px, 0, 8, h); }
    x.fillStyle = 'rgba(150,90,50,0.4)';
    for (let i = 0; i < 14; i++) x.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 6, 2 + rnd() * 5);
  });
}
function roadTex(K) {
  return cvTex(K, 'road', 128, 128, (x, w, h) => {
    x.fillStyle = '#9b968c'; x.fillRect(0, 0, w, h);   // VIEC 37: bright asphalt, play region >=110/255
    for (let i = 0; i < 130; i++) { x.fillStyle = i % 2 ? 'rgba(120,114,104,0.25)' : 'rgba(210,204,190,0.20)'; x.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 4, 2 + rnd() * 3); }
    x.strokeStyle = 'rgba(110,104,94,0.5)'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(10, 20); x.lineTo(60, 52); x.lineTo(110, 44); x.stroke();
    x.fillStyle = 'rgba(200,190,160,0.20)'; x.fillRect(0, h / 2 - 2, 34, 4); x.fillRect(64, h / 2 - 2, 34, 4);   // worn centre dashes
  });
}
function screenTex(K) {
  return cvTex(K, 'screen', 64, 128, (x, w, h) => {
    x.fillStyle = '#141a20'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e84a3a'; x.beginPath(); x.arc(12, 14, 6, 0, 7); x.fill();
    x.fillStyle = '#f5efe0'; x.font = 'bold 16px system-ui,sans-serif'; x.textAlign = 'left';
    x.fillText('LIVE', 22, 20);
    x.fillStyle = '#7dff9a'; x.font = '14px system-ui,sans-serif';
    x.fillText('12k', 10, h - 12);
    x.fillStyle = '#ff5d7e'; x.beginPath(); x.arc(w - 14, h - 18, 5, 0, 7); x.fill();
    x.strokeStyle = '#3a444e'; x.lineWidth = 3; x.strokeRect(1, 1, w - 2, h - 2);
  });
}
// instance helper: list of [x,y,z,sx,sy,sz,rx,ry,rz] (+ optional per-instance hex colour)
function putI(K, geo, mat, list, cols) {
  const m = new K.THREE.InstancedMesh(geo, mat, list.length);
  const d = new K.THREE.Object3D(), c = new K.THREE.Color();
  list.forEach((q, i) => {
    d.position.set(q[0], q[1], q[2]);
    d.rotation.set(q[6] || 0, q[7] || 0, q[8] || 0);
    d.scale.set(q[3], q[4], q[5]);
    d.updateMatrix(); m.setMatrixAt(i, d.matrix);
    if (cols) m.setColorAt(i, c.setHex(cols[i]));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}

// ---------------------------------------------------------------- near row of tube houses: peeling wall, iron balcony
// with flower pots and laundry, AC units, green shutters, stainless tank, tin roof,
// cage bars, ground-floor shops with awnings and signs. One InstancedMesh per part.
const SHOP = [
  ['PHỞ GÀ', '#d8483c', '#f8e8b0'], ['CẮT TÓC NAM', '#2f6fd0', '#f5efe0'],
  ['SỬA XE', '#3f7a52', '#f2d24a'], ['TẠP HOÁ', '#e0a63c', '#402c14'],
  ['TRÀ ĐÁ', '#7a4fa0', '#d8f0e0'],
];
const HC = [0xd9b26a, 0xb9c4a0, 0xd08a6a, 0xa9bccb, 0xe0cf9a, 0xc79a9a];
export function nhaGan37(K) {
  const t = K.THREE, G = sg(K), g = new t.Group(), inst = [];
  const body = [], roof = [], win = [], rail = [], pot = [], plant = [], ac = [], tank = [], awn = [], front = [];
  const awnCol = [], signs = SHOP.map(() => []), potCol = [];
  for (let x = -35, i = 0; x < 192; i++, x += 4.3) {
    const hh = [5.8, 6.9, 6.2, 7.6, 6.5][i % 5] + (i % 2 ? 0.35 : 0), cx = x + 2.15;
    body.push([cx, hh / 2, 0, 4.18, hh, 3.6]);
    roof.push([cx, hh + 0.11, 0, 4.4, 0.22, 4.0]);
    tank.push([x + 3.3, hh + 0.62, -0.6, 0.55, 1.05, 0.55]);
    front.push([cx, 1.25, 2.02, 3.5, 2.3, 0.06]);
    awn.push([cx, 2.42, 2.55, 3.6, 0.07, 1.15, -0.42]); awnCol.push([0xd8483c, 0x2f6fd0, 0x3f7a52, 0xe0a63c, 0x7a4fa0][i % 5]);
    signs[i % 5].push([cx, 3.02, 2.07, 2.9, 0.62, 0.06]);
    for (let q = 0, wy = 3.1; wy < hh - 0.7; q++, wy += 2.5) {
      for (const dx of [-1.0, 1.0]) win.push([cx + dx, wy, 2.02, 0.95, 1.3, 0.05]);
      if (i % 3 === 0 && q < 3) rail.push([cx, wy - 0.1, 2.14, 3.5, 1.5, 0.05]);        // chuồng cọp cage
      if (q && (i + q) % 2 === 0) {                                                     // balcony + pots
        rail.push([cx, wy - 0.35, 2.9, 2.7, 0.75, 0.05]);
        awn.push([cx, wy - 0.75, 2.45, 2.7, 0.12, 0.9, 0]); awnCol.push(0xb9b2a4);
        for (const dx of [-0.85, 0.85]) {
          pot.push([cx + dx, wy - 0.6, 2.72, 0.15, 0.18, 0.15]); potCol.push(0xb0704f);
          plant.push([cx + dx, wy - 0.4, 2.72, 0.17, 0.15, 0.17]);
        }
      }
      if (q % 2) ac.push([cx + 1.0, wy - 0.95, 2.2, 0.5, 0.36, 0.26]);
    }
  }
  const bodyCol = [], roofCol = [], plantC = [], tankC = [];
  body.forEach((q, i) => bodyCol.push(HC[i % 6]));
  roof.forEach((q, i) => roofCol.push(i % 3 ? 0x9c4a3a : 0x8a4a3a));
  plant.forEach(() => plantC.push(0x4f8a3c));
  tank.forEach(() => tankC.push(0xb9c4cc));
  const add = (m) => { inst.push(m); g.add(m); return m; };
  add(putI(K, G.b, lam(K, 0xffffff, { map: wallTex(K) }), body, bodyCol));
  add(putI(K, G.b, lam(K, 0xffffff, { map: tinTex(K) }), roof, roofCol));
  add(putI(K, G.b, lam(K, 0x2e2620), front));
  add(putI(K, G.b, lam(K, 0xffffff, { map: tinTex(K) }), awn, awnCol));
  add(putI(K, G.plane, lam(K, 0xffffff, { map: winTex(K) }), win));
  add(putI(K, G.plane, lam(K, 0xffffff, { map: barsTex(K), transparent: true, alphaTest: 0.35, side: t.DoubleSide }), rail));
  add(putI(K, G.c, lam(K, 0xffffff), pot, potCol));
  add(putI(K, G.sh, lam(K, 0xffffff), plant, plantC));
  add(putI(K, G.b, lam(K, 0xffffff), ac, ac.map((q, i) => i % 2 ? 0x9aa0a6 : 0xb9bec4)));
  add(putI(K, G.c, lam(K, 0xffffff), tank, tankC));
  SHOP.forEach((s, i) => add(putI(K, G.b, bas(K, 0xffffff, { map: signTex(K, i, s[0], s[1], s[2]) }), signs[i])));
  return { g, inst };
}
// ---------------------------------------------------------------- far row: hazy, drifts slower (parallax layer)
export function nhaXa37(K) {
  const t = K.THREE, G = sg(K), g = new t.Group(), inst = [];
  const body = [], roof = [], win = [], col = new t.Color(), cols = [];
  for (let x = -30, i = 0; x < 262; i++, x += 5.2) {
    const hh = 5.2 + (i * 53 % 6) * 0.65, cx = x + 2.6;
    body.push([cx, (hh + 2.0) / 2, 0, 5.1, hh + 2.0, 3.0]);
    roof.push([cx, hh + 2.1, 0, 5.3, 0.24, 3.4]);
    for (let q = 0, wy = 3.6; wy < hh + 1.6; q++, wy += 2.6) win.push([cx - 1.1 + (q % 2) * 2.2, wy, 1.52, 0.9, 1.1, 0.05]);
    cols.push(col.setHex(HC[i % 6]).lerp(new t.Color(0xa9bccb), 0.68).getHex());
  }
  const add = (m) => { inst.push(m); g.add(m); return m; };
  add(putI(K, G.b, lam(K, 0xffffff), body, cols));
  add(putI(K, G.b, lam(K, 0x8a6a5a), roof));
  add(putI(K, G.plane, bas(K, 0x51606e), win));
  return { g, inst };
}

// ---------------------------------------------------------------- gate hardware: pole + crossarm + insulators (3 calls)
export function cot37(K, gaps) {
  const G = sg(K), g = new K.THREE.Group(), inst = [];
  const pole = [], arm = [], ins = [];
  for (const q of gaps) {
    pole.push([q.u, 5.75, -3.2, 0.17, 11.5, 0.17]);
    arm.push([q.u, 10.75, -2.5, 0.14, 0.14, 3.4]);
    ins.push([q.u, 11.0, -3.2, 0.07, 0.4, 0.07], [q.u, 11.0, -1.6, 0.07, 0.4, 0.07]);
  }
  const add = (m) => { inst.push(m); g.add(m); return m; };
  add(putI(K, G.c, lam(K, 0x7d766c), pole));
  add(putI(K, G.b, lam(K, 0x5d564e), arm));
  add(putI(K, G.c, lam(K, 0x8a9099), ins));
  return { g, inst };
}
// ---------------------------------------------------------------- wire bundles: sagging catenary lines pole to pole
// plus curved strands hanging down to each gap top — wire, not a black blob (1 call)
export function boDay37(K, gaps) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  if (!GC.wire) GC.wire = new t.CylinderGeometry(1, 1, 1, 5);
  const segs = [];
  const seg = (ax, ay, az, bx, by, bz, r) => segs.push({ ax, ay, az, bx, by, bz, r });
  const line = (c, y, sag, r) => {                                   // catenary between the poles
    for (let i = 0; i < gaps.length - 1; i++) {
      const u0 = gaps[i].u, u1 = gaps[i + 1].u;
      for (let j = 0; j < 6; j++) {
        const t0 = j / 6, t1 = (j + 1) / 6;
        const y0 = y - 4 * sag * t0 * (1 - t0), y1 = y - 4 * sag * t1 * (1 - t1);
        seg(u0 + (u1 - u0) * t0, y0, c, u0 + (u1 - u0) * t1, y1, c, r);
      }
    }
  };
  line(-3.2, 11.2, 0.45, 0.045);
  line(-1.6, 10.8, 0.35, 0.045);
  for (const q of gaps) {                                            // the bundle hanging over the gap
    const top = q.y + q.h / 2;
    const dz = [-0.4, -0.2, 0, 0.2, 0.4];
    for (const o of dz) {
      const p0 = [q.u + o * 0.3, 10.65, -2.4 + o * 0.5], p1 = [q.u + o * 1.4, (10.65 + top) / 2 - 0.35, -1.2 + o * 0.5], p2 = [q.u + o * 0.5, top + 0.02, o * 0.3];
      for (let j = 0; j < 6; j++) {                                  // quadratic bezier, 6 straight bits
        const q0 = bez(p0, p1, p2, j / 6), q1 = bez(p0, p1, p2, (j + 1) / 6);
        seg(q0[0], q0[1], q0[2], q1[0], q1[1], q1[2], 0.032);
      }
    }
  }
  const mesh = new t.InstancedMesh(GC.wire, lam(K, 0x24262b), segs.length);
  const d = new t.Object3D(), up = new t.Vector3(0, 1, 0), qq = new t.Quaternion(),
    a = new t.Vector3(), b = new t.Vector3(), dir = new t.Vector3(), mid = new t.Vector3();
  segs.forEach((s, i) => {
    a.set(s.ax, s.ay, s.az); b.set(s.bx, s.by, s.bz);
    dir.subVectors(b, a); const len = dir.length(); dir.normalize();
    qq.setFromUnitVectors(up, dir); mid.addVectors(a, b).multiplyScalar(0.5);
    d.position.copy(mid); d.quaternion.copy(qq); d.scale.set(s.r, len * 1.02, s.r);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  g.add(mesh);
  return { g, inst: [mesh] };
}
const bez = (p0, p1, p2, t) => {
  const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
  return [p0[0] * a + p1[0] * b + p2[0] * c, p0[1] * a + p1[1] * b + p2[1] * c, p0[2] * a + p1[2] * b + p2[2] * c];
};
// ---------------------------------------------------------------- hanging coils of spare wire on the lines (1 call)
export function cuon37(K, gaps) {
  const G = sg(K), g = new K.THREE.Group();
  const list = [];
  for (let i = 0; i < gaps.length; i += 2) list.push([gaps[i].u + 1.2, 10.3, -3.2 + (i % 4 ? 0.5 : -0.4), 0.5, 0.5, 0.5, 1.9, 0, 0.25]);
  const m = putI(K, G.t, lam(K, 0x2b2e36), list);
  g.add(m); return { g, inst: [m] };
}
// ---------------------------------------------------------------- grey electric boxes + street lamps on the poles (2 calls)
export function hopDen37(K, gaps) {
  const G = sg(K), g = new K.THREE.Group(), inst = [];
  const box = [], arm = [], head = [];
  gaps.forEach((q, i) => {
    if (i % 3 === 1) box.push([q.u + 0.3, 3.1, -2.88, 0.52, 0.78, 0.34]);
    if (i % 2 === 0) {
      arm.push([q.u, 10.35, -2.4, 0.1, 0.1, 1.9]);
      head.push([q.u, 10.2, -1.5, 0.5, 0.16, 0.36]);
    }
  });
  const add = (m) => { inst.push(m); g.add(m); return m; };
  add(putI(K, G.b, lam(K, 0x9aa0a8), box));
  add(putI(K, G.b, lam(K, 0x5d646e), arm));
  add(putI(K, G.b, bas(K, 0xf5e6b0), head));
  return { g, inst };
}
// ---------------------------------------------------------------- thin hit edges: pale-red under the wire bundle,
// yellow on top of the street junk — replaces the old thick red slab (2 calls)
export function vien37(K, gaps, HW) {
  const G = sg(K), g = new K.THREE.Group(), inst = [];
  const red = [], yel = [];
  for (const q of gaps) {
    const top = q.y + q.h / 2, bot = q.y - q.h / 2;
    // VIEC 37: thicker, higher-contrast edges so a gap reads from >=2s away
    red.push([q.u, top + 0.06, 0, HW * 2, 0.15, 0.12]);
    yel.push([q.u, bot - 0.06, 0.2, HW * 2, 0.15, 0.14]);
  }
  const add = (m) => { inst.push(m); g.add(m); return m; };
  add(putI(K, G.b, lam(K, 0xff6a5a), red));    // hot red top edge vs bright sky and dark wires
  add(putI(K, G.b, lam(K, 0xffd23e), yel));    // bright yellow bottom edge vs houses and road
  return { g, inst };
}
// ---------------------------------------------------------------- street obstacles below the gaps, collision sizes
// unchanged: phở cart with roof, cây bàng, lamp post, NHÀ TRỌ board, drink umbrella (7 calls)
export function vatCan37(K, gaps) {
  const t = K.THREE, G = sg(K), g = new t.Group(), inst = [];
  const board = cvTex(K, 'nhotro', 256, 96, (x, w, h) => {
    x.fillStyle = '#2457a8'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#f5d24a'; x.lineWidth = 5; x.strokeRect(4, 4, w - 8, h - 8);
    x.fillStyle = '#f5d24a'; x.font = 'bold 34px system-ui,sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('NHÀ TRỌ', w / 2, 32); x.fillText('GIÁ RẺ', w / 2, 70);
  });
  const cyl = [], cylC = [], bx = [], bxCol = [], sph = [], sphCol = [], cone = [], tor = [], brd = [], glow = [];
  const CP = (q, c) => { cyl.push(q); cylC.push(c); };
  const BP = (q, c) => { bx.push(q); bxCol.push(c); };
  const SP = (q, c) => { sph.push(q); sphCol.push(c); };
  const CC = [0xb58d5e, 0xc9a877, 0xa67c4f];
  const stack = (u, nat, bot, wid) => {                                // a few separated crates, never a monolith
    const n = Math.min(4, Math.floor((bot - 0.3 - nat) / 0.52));
    for (let c = 0; c < n; c++) {
      BP([u + (c % 2 ? 0.06 : -0.05), nat + 0.26 + c * 0.52, 0, wid, 0.5, 0.58, 0, c % 2 ? 0.07 : -0.06, 0], CC[c % 3]);
    }
  };
  gaps.forEach((q, i) => {
    const u = q.u, bot = q.y - q.h / 2, k = i % 5;
    if (k === 0) {                                                    // xe phở: cart, roof on posts, wheel, steam pot
      const ch = clamp2(bot, 1.7, 2.5), top = 0.35 + ch;
      BP([u, 0.35 + ch * 0.34, 0, 1.3, ch * 0.55, 0.85], 0x8a6248);
      BP([u, top - 0.05, 0, 1.75, 0.09, 1.2], 0xd8483c);
      CP([u - 0.7, 0.35 + ch * 0.75, 0.4, 0.05, ch * 0.55, 0.05], 0x8a9099);
      CP([u + 0.7, 0.35 + ch * 0.75, -0.4, 0.05, ch * 0.55, 0.05], 0x8a9099);
      CP([u - 0.25, top + 0.12, 0, 0.26, 0.24, 0.26], 0xb9bec4);
      tor.push([u, 0.62, 0.44, 0.3, 0.3, 0.3]);
      stack(u + 1.15, 0.35, bot - 0.1, 0.95);                          // crates beside the cart, not on its roof
    } else if (k === 1) {                                             // cây bàng: trunk + layered canopy up to the gap
      CP([u, 0.35 + bot * 0.3, 0, 0.17, bot * 0.6, 0.17], 0x6b4a2f);
      SP([u, bot - 0.95, 0, 1.05, 0.85, 0.95], 0x4f8a3c);
      SP([u - 0.8, bot - 1.85, 0.3, 0.7, 0.55, 0.6], 0x5c9c44);
      SP([u + 0.75, bot - 1.7, -0.3, 0.65, 0.5, 0.6], 0x3f7a34);
    } else if (k === 2) {                                             // đèn đường: post, arm over the road, glowing head
      CP([u, 0.35 + (bot - 0.9) / 2, 0, 0.11, bot - 0.9, 0.11], 0x555b63);
      CP([u, 0.6, 0, 0.2, 0.5, 0.2], 0x3a3f49);
      BP([u, bot - 1.0, 0.62, 0.1, 0.1, 1.5], 0x555b63);
      BP([u, bot - 1.12, 1.3, 0.44, 0.15, 0.7], 0x5d646e);
      glow.push([u, bot - 1.26, 1.3, 0.36, 0.1, 0.55]);                // glowing lamp head
    } else if (k === 3) {                                             // biển NHÀ TRỌ GIÁ RẺ on two posts
      CP([u - 0.55, 0.35 + (bot - 0.5) / 2, 0, 0.09, bot - 0.5, 0.09], 0x555b63);
      CP([u + 0.55, 0.35 + (bot - 0.5) / 2, 0, 0.09, bot - 0.5, 0.09], 0x555b63);
      brd.push([u, bot - 0.55, 0, 1.75, 1.0, 0.14]);
    } else {                                                          // ô dù: drink stall with umbrella, table, stools
      CP([u, 1.7, 0, 0.05, 2.7, 0.05], 0x8a9099);
      cone.push([u, 3.15, 0, 1.4, 0.55, 1.4]);
      CP([u, 1.08, 0, 0.55, 0.07, 0.55], 0xb0704f);
      for (let s = 0; s < 3; s++) CP([u + Math.cos(s * 2.1) * 0.85, 0.52, Math.sin(s * 2.1) * 0.85, 0.15, 0.34, 0.15], [0xd2483c, 0x2f6fd0, 0x3f9a5c][s]);
      stack(u + 1.2, 0.35, bot - 0.1, 0.9);                            // crates beside the stall, umbrella stays clear
    }
  });
  const add = (m) => { inst.push(m); g.add(m); return m; };
  add(putI(K, G.c, lam(K, 0xffffff), cyl, cylC));
  add(putI(K, G.b, lam(K, 0xffffff), bx, bxCol));
  add(putI(K, G.s, lam(K, 0xffffff), sph, sphCol));
  add(putI(K, G.cone, lam(K, 0xd2483c), cone));
  add(putI(K, G.t, lam(K, 0x2b2e36), tor));
  add(putI(K, G.b, bas(K, 0xffffff, { map: board }), brd));
  add(putI(K, G.b, bas(K, 0xf5e6b0), glow));
  return { g, inst };
}
const clamp2 = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- ground + street life: tiled sidewalks, curb,
// asphalt road, parked motorbikes, plastic stools, ice-tea tables, vendor carts, bins (~13 calls)
export function mat37(K) {
  const G = sg(K), g = new K.THREE.Group(), inst = [];
  const U0 = -25, U1 = 195, UC = (U0 + U1) / 2, UL = U1 - U0;
  roadTex(K).repeat.set(42, 3);
  tileTex(K).repeat.set(54, 1);
  const one = (geo, mat, q, col) => { const m = putI(K, geo, mat, [q], col ? [col] : null); inst.push(m); g.add(m); return m; };
  one(G.b, lam(K, 0xffffff, { map: roadTex(K) }), [UC, 0.1, -1.75, UL, 0.5, 13]);           // road, top at 0.35
  one(G.b, lam(K, 0xffffff, { map: tileTex(K) }), [UC, 0.15, -9.75, UL, 0.7, 3.5]);         // far sidewalk, top 0.5
  one(G.b, lam(K, 0xb9b2a4), [UC, 0.4, -7.95, UL, 0.24, 0.3]);                              // curb
  one(G.b, lam(K, 0xffffff, { map: tileTex(K) }), [UC, 0.15, 6.6, UL, 0.7, 4.2]);           // near sidewalk
  one(G.b, lam(K, 0xb9b2a4), [UC, 0.4, 4.55, UL, 0.24, 0.3]);
  const wb = [], wc = [], wt = [], st = [], sc = [], tb = [], tg = [], cn = [], bn = [];
  let seed = 11;
  const rr = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let u = U0 + 4, i = 0; u < U1 - 2; u += 1.9 + rr() * 2.4, i++) {                     // motorbike row along the far curb
    if (i % 7 === 3) continue;                                                              // a gap now and then
    const c = -8.6 - (i % 2) * 0.9, col = [0x2f4a8a, 0x8a2f2f, 0x2f6a4a, 0x555b63, 0x8a6a2f][i % 5];
    wb.push([u, 0.95, c, 1.5, 0.34, 0.4]); wc.push(col);
    wb.push([u - 0.1, 1.16, c, 0.55, 0.14, 0.36]); wc.push(0x22242a);
    wt.push([u - 0.52, 0.78, c, 0.28, 0.28, 0.28], [u + 0.52, 0.78, c, 0.28, 0.28, 0.28]);
    wb.push([u + 0.62, 1.25, c, 0.09, 0.42, 0.75]); wc.push(0x3a3f49);
  }
  for (let u = U0 + 6, i = 0; u < U1 - 2; u += 7.5 + rr() * 9, i++) {                       // stools + ice-tea tables
    const c = i % 2 ? -9.3 : 5.6;
    for (let s = 0; s < 3; s++) { st.push([u + Math.cos(s * 2.1) * 0.7, 0.68, c + Math.sin(s * 2.1) * 0.5, 0.16, 0.36, 0.16]); sc.push([0xd2483c, 0x2f6fd0, 0x3f9a5c][s]); }
    tb.push([u, 1.1, c, 0.9, 0.08, 0.65]); tg.push(0x8a6248);
    tg.push([u, 0.81, c, 0.07, 0.62, 0.07]);
    cn.push([u, 1.22, c, 0.14, 0.16, 0.14]); bn.push(0x9fd4e8);                             // water jug on the table
  }
  for (const u of [18, 96, 158]) {                                                          // vendor carts on the far sidewalk
    cn.push([u, 1.35, -9.6, 1.5, 0.85, 0.8]); bn.push(0x8a6248);
    cn.push([u, 1.95, -9.6, 1.75, 0.07, 1.05]); bn.push(u === 96 ? 0x2f6fd0 : 0xd8483c);
    cn.push([u - 0.55, 0.95, -9.2, 0.05, 0.85, 0.05]); bn.push(0x555b63);
    cn.push([u + 0.55, 0.95, -10.0, 0.05, 0.85, 0.05]); bn.push(0x555b63);
    wt.push([u - 0.4, 0.76, -9.6, 0.26, 0.26, 0.26], [u + 0.4, 0.76, -9.6, 0.26, 0.26, 0.26]);
  }
  for (let u = U0 + 14, i = 0; u < U1 - 2; u += 26 + rr() * 12, i++) {                       // trash bins
    cn.push([u, 0.85, i % 2 ? -8.9 : 5.4, 0.3, 0.7, 0.3]); bn.push(i % 2 ? 0x3f7a52 : 0x2f6fd0);
  }
  const add = (m) => { inst.push(m); g.add(m); return m; };
  add(putI(K, G.b, lam(K, 0xffffff), wb, wc));
  add(putI(K, G.t, lam(K, 0x1a1c20), wt));
  add(putI(K, G.c, lam(K, 0xffffff), st, sc));
  add(putI(K, G.b, lam(K, 0xffffff), tb, tg));
  add(putI(K, G.c, lam(K, 0xffffff), cn, bn));
  return { g, inst };
}
// floral vest + big gold chain for Phế Lu (metres; hang under a 0.01-scale wrapper on the Chest bone)
export function vest37(K) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const tex = cvTex(K, 'vest', 128, 128, (x, w, h) => {
    x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const fx = 8 + (i * 47 % (w - 16)), fy = 8 + (i * 71 % (h - 16));
      x.fillStyle = i % 3 ? '#d8486a' : '#e0784f';
      for (let p = 0; p < 5; p++) { x.beginPath(); x.arc(fx + Math.cos(p * 1.256) * 4, fy + Math.sin(p * 1.256) * 4, 3, 0, 7); x.fill(); }
      x.fillStyle = '#f2d24a'; x.beginPath(); x.arc(fx, fy, 2.4, 0, 7); x.fill();
      x.strokeStyle = '#4f8a3c'; x.lineWidth = 1.6;
      x.beginPath(); x.moveTo(fx, fy + 5); x.quadraticCurveTo(fx + 4, fy + 11, fx + 1, fy + 15); x.stroke();
    }
  });
  const mat = lam(K, 0xffffff, { map: tex });
  const body = new t.Mesh(G.b, mat); body.scale.set(0.37, 0.52, 0.29); body.position.y = -0.04; g.add(body);
  const strip = new t.Mesh(G.b, sm(K, 0x3ad5a0)); strip.scale.set(0.1, 0.52, 0.03); strip.position.set(0, -0.04, 0.14); g.add(strip);
  const chain = new t.Mesh(G.t, sm(K, 0xe8b923, true)); chain.scale.setScalar(0.17); chain.rotation.x = Math.PI / 2.4; chain.position.set(0, 0.2, 0.05); g.add(chain);
  const pend = new t.Mesh(G.b, sm(K, 0xf2c94c, true)); pend.scale.set(0.075, 0.095, 0.022); pend.position.set(0, 0.09, 0.17); g.add(pend);
  return g;
}
// phone livestreaming on a selfie stick (metres; screen faces the camera by copying its quaternion)
export function dienThoai(K) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const stick = new t.Mesh(G.c, sm(K, 0x3a3f49)); stick.scale.set(0.018, 0.45, 0.018); stick.position.y = -0.28; g.add(stick);
  const body = new t.Mesh(G.b, sm(K, 0x1a1d22)); body.scale.set(0.09, 0.18, 0.015); g.add(body);
  const scr = new t.Mesh(G.plane, bas(K, 0xffffff, { map: screenTex(K) })); scr.scale.set(0.3, 0.62, 1); scr.position.z = 0.009; g.add(scr);
  g.visible = false;
  return g;
}

// ---------------------------------------------------------------- the wig-thief bird, round 2: twice as big,
// white-grey feathers, yellow beak, big shiny eyes; the glossy black wig is as big as
// its body and swings under its feet. Faces +x, origin at body centre.
export function chim(K) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const put = (geo, col, x, y, z, sx, sy, sz) => {
    const m = new t.Mesh(geo, sm(K, col));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m;
  };
  put(G.s, 0xd8d6cc, 0, 0, 0, 0.72, 0.60, 0.60);                       // fat round white-grey body
  put(G.s, 0xe8e5da, 0.26, -0.06, 0, 0.42, 0.40, 0.44);                // pale breast
  const head = new t.Group(); head.position.set(0.56, 0.50, 0); g.add(head);
  const hp = (geo, col, x, y, z, sx, sy, sz) => {
    const m = new t.Mesh(geo, sm(K, col)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); head.add(m); return m;
  };
  hp(G.s, 0xe8e5da, 0, 0, 0, 0.31, 0.29, 0.28);                        // big head
  for (const sd of [1, -1]) {                                          // huge shiny eyes
    hp(G.s, 0xf5f2e8, 0.17, 0.11, sd * 0.155, 0.105, 0.115, 0.085);
    hp(G.sh, 0x101014, 0.235, 0.11, sd * 0.165, 0.062, 0.068, 0.055);
    hp(G.sh, 0xffffff, 0.275, 0.155, sd * 0.145, 0.022, 0.022, 0.022);
  }
  hp(G.beak, 0xf2c23c, 0.36, -0.03, 0, 0.10, 0.28, 0.10);              // yellow beak
  hp(G.beak, 0x14141c, 0.0, 0.32, 0, 0.05, 0.17, 0.05);                // stubborn little tuft
  const wing = (sd) => {                                               // sd: +1 left, -1 right
    const w = new t.Group(); w.position.set(-0.06, 0.24, sd * 0.52);
    const m = new t.Mesh(G.b, sm(K, 0xc9c6ba));
    m.scale.set(0.62, 0.09, 0.40); m.position.set(-0.08, 0, sd * 0.20); w.add(m);
    const tip = new t.Mesh(G.b, sm(K, 0x9d9a8e));
    tip.scale.set(0.30, 0.07, 0.26); tip.position.set(-0.42, -0.01, sd * 0.30); w.add(tip);
    g.add(w); return w;
  };
  const wingL = wing(1), wingR = wing(-1);
  put(G.b, 0xbdb9ac, -0.66, 0.18, 0, 0.42, 0.07, 0.28).rotation.z = 0.35;   // tail
  put(G.c, 0xf2a23c, 0.04, -0.60, 0.14, 0.045, 0.26, 0.045);           // legs gripping the wig
  put(G.c, 0xf2a23c, 0.04, -0.60, -0.14, 0.045, 0.26, 0.045);
  put(G.c, 0xf2a23c, 0.10, -0.72, 0.14, 0.075, 0.03, 0.05);            // feet
  put(G.c, 0xf2a23c, 0.10, -0.72, -0.14, 0.075, 0.03, 0.05);
  // the stolen wig: glossy black, gel-shined, as big as the bird's body, swinging under its feet
  const wig = new t.Group(); wig.position.set(0.04, -0.94, 0); g.add(wig);
  const wp = (geo, col, x, y, z, sx, sy, sz) => {
    const m = new t.Mesh(geo, sm(K, col, true)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); wig.add(m); return m;
  };
  wp(G.s, 0x14141c, 0, 0, 0, 0.46, 0.30, 0.40);                        // glossy dome, body-sized
  wp(G.s, 0x101014, 0.30, 0.14, 0, 0.26, 0.13, 0.32);                  // swept fringe
  wp(G.s, 0x14141c, 0.36, -0.07, 0, 0.19, 0.23, 0.19);                 // sideburn locks
  wp(G.s, 0x14141c, -0.36, -0.07, 0, 0.19, 0.23, 0.19);
  const shine = new t.Mesh(G.b, new t.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }));
  shine.scale.set(0.30, 0.035, 0.10); shine.position.set(0.08, 0.21, 0.17); shine.rotation.z = -0.3;
  wig.add(shine);
  return { g, head, wingL, wingR, wig };
}

// ---------------------------------------------------------------- drone grab hook (drone-local units, drone scale is 1.7)
export function moc(K) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const m1 = new t.Mesh(G.c, sm(K, 0x9aa2ab)); m1.scale.set(0.026, 0.34, 0.026); m1.position.set(0, -0.17, 0.16);
  const m2 = new t.Mesh(G.t, sm(K, 0x6a7078)); m2.scale.setScalar(0.24); m2.position.set(0, -0.36, 0.16); m2.rotation.y = Math.PI / 2;
  g.add(m1, m2);
  for (let i = 0; i < 3; i++) {                                            // three claw fingers, small enough not to hide the gaps
    const f = new t.Mesh(G.c, sm(K, 0x8a9099));
    f.scale.set(0.018, 0.15, 0.018);
    f.position.set(Math.cos(i * 2.094) * 0.06, -0.45, 0.16 + Math.sin(i * 2.094) * 0.06);
    f.rotation.z = -Math.cos(i * 2.094) * 0.45; f.rotation.x = Math.sin(i * 2.094) * 0.45;
    g.add(f);
  }
  g.visible = false; return g;
}

// ---------------------------------------------------------------- headgear for Phế Lu (metres, origin at the skull top)
export function mut(K, kind) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const put = (geo, col, x, y, z, sx, sy, sz) => {
    const m = new t.Mesh(geo, sm(K, col)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m;
  };
  if (kind === 'non') {                                                  // nón lá: wide straw cone
    put(G.cone, 0xd9c08a, 0, 0.06, 0, 0.22, 0.13, 0.22);
    put(G.sh, 0x8a6a3a, 0, 0.13, 0, 0.024, 0.024, 0.024);                // top knob
  }
  if (kind === 'ro') {                                                    // cái rổ: upturned basket
    put(G.c, 0xb0704f, 0, 0.05, 0, 0.155, 0.11, 0.155);
    const r = new t.Mesh(G.t, sm(K, 0x8a5a3a)); r.scale.setScalar(0.17); r.position.set(0, 0.10, 0); r.rotation.x = Math.PI / 2; g.add(r);
  }
  if (kind === 'mu') {                                                    // mũ bảo hiểm: red helmet
    put(G.dome, 0xd23b2f, 0, 0.0, 0, 0.145, 0.155, 0.155);
    put(G.b, 0x2a2a30, 0, 0.035, 0.14, 0.15, 0.028, 0.07);                // visor
    put(G.sh, 0xf5efe0, 0, 0.10, 0.10, 0.02, 0.02, 0.02);                 // rivet shine
  }
  if (kind === 'noi') {                                                   // cái nồi nhôm presses down on his head
    put(G.c, 0xb9bec4, 0, 0.08, 0, 0.165, 0.145, 0.165);                  // aluminium pot body
    const r = new t.Mesh(G.t, sm(K, 0x9aa0a6)); r.scale.setScalar(0.18); r.position.set(0, 0.15, 0); r.rotation.x = Math.PI / 2; g.add(r); // rim
    put(G.b, 0x3a3f49, 0.20, 0.09, 0, 0.06, 0.03, 0.035);                 // handles
    put(G.b, 0x3a3f49, -0.20, 0.09, 0, 0.06, 0.03, 0.035);
    const shine = new t.Mesh(G.b, new t.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    shine.scale.set(0.05, 0.10, 0.02); shine.position.set(0.10, 0.10, 0.13); shine.rotation.z = 0.25; g.add(shine);
  }
  return g;
}

// ---------------------------------------------------------------- win-scene hearts (1 InstancedMesh, billboarded each frame)
let HT = null, HM = null;
export function tim(K, n) {
  const t = K.THREE;
  if (!HT && typeof document !== 'undefined') {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d');
    x.fillStyle = '#ff5d7e';
    x.beginPath(); x.moveTo(32, 56);
    x.bezierCurveTo(8, 38, 6, 17, 20, 12); x.bezierCurveTo(28, 9, 32, 16, 32, 21);
    x.bezierCurveTo(32, 16, 36, 9, 44, 12); x.bezierCurveTo(58, 17, 56, 38, 32, 56);
    x.fill();
    HT = new t.CanvasTexture(cv);
  }
  if (!HM) HM = new t.MeshBasicMaterial({ map: HT, transparent: true, depthWrite: false, side: t.DoubleSide });
  const mesh = new t.InstancedMesh(sg(K).plane, HM, n || 16);
  mesh.frustumCulled = false; mesh.visible = false; mesh.count = n || 16;
  return mesh;
}

// ---------------------------------------------------------------- birds perched on the wires (2 InstancedMeshes)
export function chimDong(K, list) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const body = new t.InstancedMesh(G.s, sm(K, 0xffffff), list.length);
  const head = new t.InstancedMesh(G.sh, sm(K, 0xffffff), list.length);
  const d = new t.Object3D(), col = new t.Color();
  list.forEach((b, i) => {
    d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.ry, 0); d.scale.set(0.14, 0.11, 0.17);
    d.updateMatrix(); body.setMatrixAt(i, d.matrix);
    col.setHex(b.col || (i % 2 ? 0x8a8272 : 0x7a6a52)); body.setColorAt(i, col);
    const hx = b.x + Math.cos(b.ry) * 0.10, hz = b.z - Math.sin(b.ry) * 0.10;
    d.position.set(hx, b.y + 0.12, hz); d.rotation.set(0, b.ry, 0); d.scale.setScalar(0.062);
    d.updateMatrix(); head.setMatrixAt(i, d.matrix);
    col.setHex(i % 3 ? 0x6e675c : 0x5d564c); head.setColorAt(i, col);
  });
  body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true;
  if (body.instanceColor) body.instanceColor.needsUpdate = true;
  if (head.instanceColor) head.instanceColor.needsUpdate = true;
  g.add(body, head);
  return g;
}

// ---------------------------------------------------------------- district loudspeakers on poles (2 InstancedMeshes)
export function loa(K, list) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const horn = new t.InstancedMesh(G.horn, sm(K, 0x5d646e), list.length);
  const pole = new t.InstancedMesh(G.c, sm(K, 0x4a4f57), list.length);
  const d = new t.Object3D();
  list.forEach((s, i) => {
    d.position.set(s.x, s.y + 0.5, s.z); d.rotation.set(0, s.ry, 0); d.scale.set(0.30, 0.30, 0.55);
    d.updateMatrix(); horn.setMatrixAt(i, d.matrix);
    d.position.set(s.x, s.y, s.z); d.rotation.set(0, 0, 0); d.scale.set(0.07, 1.9, 0.07);
    d.updateMatrix(); pole.setMatrixAt(i, d.matrix);
  });
  horn.instanceMatrix.needsUpdate = true; pole.instanceMatrix.needsUpdate = true;
  g.add(horn, pole);
  return g;
}

// ---------------------------------------------------------------- balcony laundry (1 InstancedMesh, per-instance colour)
export function phoi(K, list) {
  const t = K.THREE, G = sg(K);
  const n = Math.min(list.length, 24);
  const mesh = new t.InstancedMesh(G.b, sm(K, 0xffffff), n);
  const d = new t.Object3D(), col = new t.Color();
  for (let i = 0; i < n; i++) {
    const q = list[i];
    d.position.set(q.x, q.y, q.z); d.rotation.set(0, q.ry, 0.06 * (i % 3) - 0.06);
    d.scale.set(q.w || 0.34, q.h || 0.52, 0.05);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
    col.setHex(q.col); mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  const g = new t.Group(); g.add(mesh);
  return g;
}

// ---------------------------------------------------------------- tangled diagonal wires between the poles (1 InstancedMesh)
export function dayChat(K, segs) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const mesh = new t.InstancedMesh(G.c, sm(K, 0x24262b), segs.length);
  const d = new t.Object3D(), up = new t.Vector3(0, 1, 0), q = new t.Quaternion(),
    a = new t.Vector3(), b = new t.Vector3(), dir = new t.Vector3(), mid = new t.Vector3();
  segs.forEach((s, i) => {
    a.set(s.a[0], s.a[1], s.a[2]); b.set(s.b[0], s.b[1], s.b[2]);
    dir.subVectors(b, a); const len = dir.length(); dir.normalize();
    q.setFromUnitVectors(up, dir);
    mid.addVectors(a, b).multiplyScalar(0.5);
    d.position.copy(mid); d.quaternion.copy(q); d.scale.set(0.022, len, 0.022);
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  g.add(mesh);
  return g;
}
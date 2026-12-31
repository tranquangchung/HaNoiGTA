// hinh_m20.js — visual layer of mission ch4m20 "Mật phục trong chợ" (VIEC dep20).
// Dong Xuan market yard: wet concrete floor, cloth/fish/vegetable stalls with striped
// awnings and goods, house fronts ringing the alley, string flags and bulbs,
// vendors in nón lá, a cat, steam off the fish stall, footprint + chalk-number floor paint.
// tro_matphuc.js imports this statically. Nothing here touches rules, speed, dialog or keys.
// All lengths in metres, yard-local: x east, z south (board centre = 0,0).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---- shared canvas textures / geometry (module cache, so replaying never grows) ----
const TEX = {}, GEO = {};
function tex(T, key, w, h, paint) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
  t.userData.shared = true;
  return (TEX[key] = t);
}
function geo(T, key, make) {
  if (GEO[key]) return GEO[key];
  const g = make(); g.userData.shared = true;
  return (GEO[key] = g);
}
const rnd = (a, b) => a + Math.random() * (b - a);
function speck(g, w, h, n, col, r0, r1) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = rnd(0.04, 0.16);
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(r0, r1), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}

// wet market concrete: tiles, stains, fish scales, leaf litter, chalk dust
function paintGround(g, w, h) {
  g.fillStyle = '#9b9488'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(60,55,48,.55)'; g.lineWidth = 3;
  for (let i = 0; i <= 8; i++) {
    g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke();
  }
  speck(g, w, h, 260, '#6f695e', 3, 26);
  speck(g, w, h, 90, '#c8c0b0', 2, 12);
  for (let i = 0; i < 26; i++) {                              // wet patches
    g.globalAlpha = rnd(0.08, 0.2); g.fillStyle = i % 3 ? '#5d584e' : '#7d8a8c';
    g.beginPath(); g.ellipse(rnd(0, w), rnd(0, h), rnd(14, 60), rnd(8, 30), rnd(0, 3), 0, 6.283); g.fill();
  }
  for (let i = 0; i < 40; i++) {                              // round scraps of leaves + veg, never fish-like
    g.globalAlpha = rnd(0.25, 0.6); g.fillStyle = ['#5d7a3a', '#7a9a4a', '#a8632f', '#c9b458'][i % 4];
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(2, 4.5), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}
// awning stripes: grayscale so instanceColor tints each stall its own colour
function paintStripe(g, w, h) {
  g.fillStyle = '#f2ede2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8f8878';
  for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, h);
  g.fillStyle = 'rgba(70,60,45,.25)'; g.fillRect(0, h - 10, w, 10);
  speck(g, w, h, 60, '#6b6355', 2, 9);
}
// bamboo weave for thúng and sọt
function paintWeave(g, w, h) {
  g.fillStyle = '#b98d4f'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
    g.fillStyle = ((x + y) / 16) % 2 ? '#a17838' : '#c99d5e';
    g.fillRect(x, y, 15, 15);
    g.fillStyle = 'rgba(80,55,25,.35)'; g.fillRect(x, y + 13, 15, 2);
  }
  speck(g, w, h, 40, '#5f4520', 1, 4);
}
// hessian sack
function paintSack(g, w, h) {
  g.fillStyle = '#cbbfa2'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,105,75,.5)'; g.lineWidth = 2;
  for (let i = 0; i < w; i += 7) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
  for (let i = 0; i < h; i += 7) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  speck(g, w, h, 70, '#8a7a58', 2, 10);
}
// blue plastic basin, water inside
function paintPlastic(g, w, h) {
  g.fillStyle = '#4f7d9c'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7fb0c9'; g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.36, h * 0.36, 0, 0, 6.283); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3;
  g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.24, h * 0.1, 0.4, 0, 3.5); g.stroke();
  speck(g, w, h, 50, '#2f5570', 1, 5);
}
// wooden planks for stall tables
function paintWood(g, w, h) {
  g.fillStyle = '#8a6238'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(50,32,15,.6)'; g.lineWidth = 3;
  for (let y = 0; y < h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = 'rgba(210,180,130,.25)'; g.lineWidth = 1;
  for (let i = 0; i < 40; i++) {
    g.beginPath(); const y = rnd(0, h); g.moveTo(rnd(0, w * 0.5), y); g.lineTo(rnd(w * 0.5, w), y + rnd(-4, 4)); g.stroke();
  }
  speck(g, w, h, 50, '#4a3010', 2, 8);
}
// tarp roof: patched blue-green tarp with rope ties
function paintTarp(g, w, h) {
  g.fillStyle = '#3f6f8f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#4a7a5a';
  for (let i = 0; i < 5; i++) g.fillRect(rnd(0, w - 90), rnd(0, h - 70), rnd(50, 90), rnd(35, 70));
  g.strokeStyle = 'rgba(20,35,50,.5)'; g.lineWidth = 4;
  for (let i = 0; i < w; i += 86) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 20, h); g.stroke(); }
  speck(g, w, h, 80, '#20344a', 2, 9);
}
// house front: plaster, shutters, balcony with plants and laundry, shop floor with sign
function paintFacade(g, w, h, sign) {
  g.fillStyle = '#c9b48a'; g.fillRect(0, 0, w, h);
  speck(g, w, h, 120, '#8f7c58', 2, 12);
  g.fillStyle = 'rgba(90,75,50,.35)'; g.fillRect(0, h - 40, w, 40);           // damp base
  const win = (x, y, ww, wh) => {
    g.fillStyle = '#2e3a44'; g.fillRect(x, y, ww, wh);
    g.fillStyle = '#7a9a8a';                                                    // shutters
    g.fillRect(x - 10, y, 10, wh); g.fillRect(x + ww, y, 10, wh);
    g.fillStyle = 'rgba(20,30,35,.6)';
    for (let i = 0; i < wh; i += 6) g.fillRect(x - 10, y + i, 10, 2), g.fillRect(x + ww, y + i, 10, 2);
  };
  win(w * 0.12, h * 0.10, w * 0.16, h * 0.16); win(w * 0.42, h * 0.10, w * 0.16, h * 0.16); win(w * 0.72, h * 0.10, w * 0.16, h * 0.16);
  win(w * 0.12, h * 0.36, w * 0.16, h * 0.16); win(w * 0.42, h * 0.36, w * 0.16, h * 0.16); win(w * 0.72, h * 0.36, w * 0.16, h * 0.16);
  g.fillStyle = '#5d5348'; g.fillRect(w * 0.05, h * 0.30, w * 0.9, 8);          // balcony slab
  g.strokeStyle = '#3d382f'; g.lineWidth = 3;
  for (let x = w * 0.05; x < w * 0.95; x += 14) { g.beginPath(); g.moveTo(x, h * 0.30); g.lineTo(x, h * 0.24); g.stroke(); }
  g.fillRect(w * 0.05, h * 0.24, w * 0.9, 4);
  for (let i = 0; i < 4; i++) {                                                 // laundry + plants
    g.fillStyle = ['#c05a5a', '#5a8ac0', '#d8cfae', '#7aa86a'][i];
    g.fillRect(w * (0.14 + i * 0.2), h * 0.245, w * 0.07, h * 0.05);
  }
  g.fillStyle = '#3f6f3a';
  g.beginPath(); g.ellipse(w * 0.9, h * 0.285, w * 0.045, h * 0.03, 0, 0, 6.283); g.fill();
  g.fillStyle = '#8a5a33'; g.fillRect(w * 0.875, h * 0.30, w * 0.05, h * 0.02);
  g.fillStyle = '#2c3138'; g.fillRect(w * 0.30, h * 0.62, w * 0.40, h * 0.30);  // shop opening
  g.fillStyle = '#e8e2d2'; g.fillRect(w * 0.08, h * 0.56, w * 0.84, h * 0.075); // sign board
  g.fillStyle = '#20242c'; g.font = 'bold 44px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(sign, w * 0.5, h * 0.60);
  g.fillStyle = '#a8433a'; g.fillRect(w * 0.06, h * 0.655, w * 0.88, h * 0.035); // shop awning
  g.fillStyle = 'rgba(255,255,255,.85)';
  for (let x = w * 0.06; x < w * 0.94; x += 40) g.fillRect(x, h * 0.655, 20, h * 0.035);
}
// chalk floor number: rough strokes + grain, big and readable from the high camera
function paintChalk(g, w, h, k, col) {
  g.clearRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 104px system-ui, sans-serif';
  g.lineWidth = 16; g.strokeStyle = 'rgba(24,28,36,.9)';
  g.strokeText(k, w / 2, h / 2 + 4);
  g.fillStyle = col;
  for (let i = 0; i < 5; i++) g.fillText(k, w / 2 + rnd(-1.6, 1.6), h / 2 + 4 + rnd(-1.6, 1.6));
  g.globalCompositeOperation = 'destination-out';              // chalk grain
  for (let i = 0; i < 260; i++) {
    g.globalAlpha = rnd(0.15, 0.7);
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(0.6, 2.2), 0, 6.283); g.fill();
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}
// two footprints, sole prints, alpha
function paintFoot(g, w, h) {
  g.clearRect(0, 0, w, h);
  // one connected shoe-sole shape (ball + toe bump + heel) so it never reads as a fish
  const sole = (x, y, r) => {
    g.save(); g.translate(x, y); g.rotate(r);
    g.beginPath(); g.ellipse(0, 4, 14, 19, 0, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(-4, -15, 6.5, 5.5, 0, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(5, -14, 5, 4.5, 0, 0, 6.283); g.fill();
    g.beginPath(); g.ellipse(0, 23, 8, 7, 0, 0, 6.283); g.fill();
    g.restore();
  };
  g.fillStyle = 'rgba(64,54,40,.62)';
  sole(w * 0.3, h * 0.3, -0.25); sole(w * 0.68, h * 0.72, 0.2);
}
// swept-worn floor patch for opened cells
function paintWorn(g, w, h) {
  g.fillStyle = '#a89a80'; g.fillRect(0, 0, w, h);
  speck(g, w, h, 160, '#7c7059', 2, 12);
  speck(g, w, h, 60, '#cfc4a8', 1, 6);
  g.strokeStyle = 'rgba(240,238,226,.35)'; g.lineWidth = 5;     // old chalk arcs
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(20, 60), rnd(0, 3), rnd(3, 6)); g.stroke(); }
  g.strokeStyle = 'rgba(60,50,38,.4)'; g.lineWidth = 3;
  g.strokeRect(2, 2, w - 4, h - 4);
}
// soft round blob shadow
function paintBlob(g, w, h) {
  const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(20,16,10,.42)'); gr.addColorStop(1, 'rgba(20,16,10,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
// steam puff
function paintSteam(g, w, h) {
  const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(240,240,235,.55)'); gr.addColorStop(1, 'rgba(240,240,235,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}

// ---- shared materials (cached, marked shared so dispose never touches them) ----
const MAT = {};
function mat(T, key, make) {
  if (MAT[key]) return MAT[key];
  const m = make(); m.userData.shared = true;
  return (MAT[key] = m);
}
// static person pose: cast.tick never runs inside missions, so pose once and settle
function stand0(g) {
  const c0 = g && g.children && g.children[0];
  const ch = c0 && c0.userData && c0.userData.char;
  if (ch && ch.update) { ch.setPose('stand', 0); for (let i = 0; i < 3; i++) ch.update(1 / 60); }
}
const CHALKC = { 1: '#8ce8a8', 2: '#ffd97a', 3: '#ff8a7a' };
function chalkMat(T, n) {
  const k = String(n);
  return mat(T, 'chalk' + k, () => {
    const t = tex(T, 'chalk' + k, 128, 128, (g, w, h) => paintChalk(g, w, h, k, CHALKC[n] || CHALKC[3]));
    return new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  });
}
function signMat(T, text) {
  return mat(T, 'sign:' + text, () => {
    const t = tex(T, 'sign:' + text, 512, 112, (g, w, h) => {
      g.fillStyle = 'rgba(26,30,40,.92)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d8cfae'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.font = 'bold 62px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 + 4);
    });
    return new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide });
  });
}
// cover materials: woven thúng, plastic sọt, hessian sack, blue basin
function coverMat(T, t) {
  const defs = [
    ['cover0', paintWeave, 0xd8b070], ['cover1', paintPlastic, 0x9fc46a],
    ['cover2', paintSack, 0xe8dcc0], ['cover3', paintPlastic, 0x8fb4cc],
  ];
  const d = defs[t];
  return mat(T, d[0], () => new T.MeshLambertMaterial({ map: tex(T, d[0], 256, 256, d[1]), color: d[2] }));
}
function wornMat(T) {
  return mat(T, 'worn', () => new T.MeshLambertMaterial({
    map: tex(T, 'worn', 256, 256, paintWorn), transparent: true, opacity: 0.94, depthWrite: false,
  }));
}
function blobMat(T) {
  return mat(T, 'blob', () => new T.MeshBasicMaterial({
    map: tex(T, 'blob', 128, 128, paintBlob), transparent: true, depthWrite: false,
  }));
}
// unit geometries reused by every InstancedMesh here
const unitBox = (T) => geo(T, 'box', () => new T.BoxGeometry(1, 1, 1));
const unitCyl = (T) => geo(T, 'cyl', () => new T.CylinderGeometry(0.5, 0.5, 1, 10));
const unitSph = (T) => geo(T, 'sph', () => new T.SphereGeometry(0.5, 10, 8));
const unitPlane = (T) => geo(T, 'plane', () => { const g = new T.PlaneGeometry(1, 1); return g; });
const flatPlane = (T) => geo(T, 'fplane', () => { const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; });

const AWN = [0xc0392b, 0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad, 0x16a085];
const GOODC = [0xd84a6a, 0x4aa8d8, 0xe8c84a, 0x6ac84a, 0xe87a3a, 0xb06ad8, 0xf2f2ea, 0x8a5a33];
// matrix helper: compose(x,y,z, rx,ry,rz, sx,sy,sz) into instanced mesh slot
function put(T, mesh, slot, x, y, z, rx, ry, rz, sx, sy, sz) {
  const e = new T.Euler(rx, ry, rz, 'YXZ'), q = new T.Quaternion().setFromEuler(e);
  mesh.setMatrixAt(slot, new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(sx, sy, sz)));
}

// the whole market around the board: ground, stalls + goods, tarps, house fronts,
// flags, bulbs, crates, a cat, vendors and two policemen dozing behind the stalls.
function ring(st, K, add, spot, y, W, D, T, rnd) {
  const sx = spot.x, sz = spot.z, M4 = new T.Matrix4();
  // wet concrete floor covering slab, board and margins
  const gt = tex(T, 'ground', 1024, 1024, paintGround);
  gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(3, 3);
  const ground = new T.Mesh(new T.PlaneGeometry(46, 48), new T.MeshLambertMaterial({ map: gt, color: 0xd8d2c2 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(sx, y + 0.03, sz); add(ground);
  // 12 stalls in the same ring as before, now with wood, striped awnings and goods
  const stalls = [];
  for (let i = 0; i < 4; i++) {
    stalls.push([-(W / 2 + 2.3), -5.1 + i * 3.4, i]);
    stalls.push([W / 2 + 2.3, -5.1 + i * 3.4, i + 2]);
  }
  for (const dx of [-5.4, -1.8, 1.8, 5.4]) stalls.push([dx, -(D / 2 + 2.3), dx > 0 ? 1 : 4]);
  const NS = stalls.length;
  const bases = new T.InstancedMesh(unitBox(T), new T.MeshLambertMaterial({ map: tex(T, 'wood', 256, 256, paintWood) }), NS);
  const awns = new T.InstancedMesh(unitBox(T), new T.MeshLambertMaterial({ map: tex(T, 'stripe', 256, 256, paintStripe) }), NS);
  const poles = new T.InstancedMesh(unitCyl(T), new T.MeshLambertMaterial({ color: 0x6b4a2a }), NS * 4 + 8);
  const goods = new T.InstancedMesh(unitSph(T), new T.MeshLambertMaterial({ color: 0xffffff }), NS * 9);
  bases.position.set(sx, y, sz); awns.position.set(sx, y, sz); poles.position.set(sx, y, sz); goods.position.set(sx, y, sz);
  add(bases); add(awns); add(poles); add(goods);
  const col = new T.Color();
  let pi = 0, gi = 0;
  stalls.forEach(([ox, oz, ci], i) => {
    const x = ox, z = oz, ry = Math.atan2(-ox, -oz), cy = Math.cos(ry), sy2 = Math.sin(ry);
    put(T, bases, i, x, 0.425, z, 0, ry, 0, 2.6, 0.85, 1.3);
    put(T, awns, i, x, 2.0, z, -0.3, ry, 0, 3.0, 0.08, 2.0);
    awns.setColorAt(i, col.setHex(AWN[ci % 6]));
    for (const [lx, lz] of [[-1.25, -0.6], [1.25, -0.6], [-1.25, 0.6], [1.25, 0.6]])
      put(T, poles, pi++, x + lx * cy + lz * sy2, 1.0, z - lx * sy2 + lz * cy, 0, 0, 0, 0.09, 2.0, 0.09);
    const kind = ci % 3;                                   // 0 cloth, 1 fish, 2 vegetables
    for (let k = 0; k < 9; k++) {
      const lx = (k % 3 - 1) * 0.72 + rnd(-0.1, 0.1), lz = ((k / 3) | 0) * 0.42 - 0.42 + rnd(-0.08, 0.08);
      const px = x + lx * cy + lz * sy2, pz = z - lx * sy2 + lz * cy;
      if (kind === 0) put(T, goods, gi, px, 0.95, pz, 0, ry + rnd(-0.3, 0.3), 0, 0.55, 0.2, 0.2);
      else if (kind === 1) put(T, goods, gi, px, 0.9, pz, 0, rnd(0, 3), 0, 0.34, 0.1, 0.5);
      else put(T, goods, gi, px, 0.98, pz, 0, 0, 0, 0.24, 0.22, 0.24);
      goods.setColorAt(gi++, col.setHex(kind === 1 ? 0xaebfcc : GOODC[(k + ci) % 8]));
    }
  });
  // house fronts ringing the far sides: plaster bodies + facade planes + roofs
  const houses = [];
  for (const hx of [-10.4, -5.2, 0, 5.2, 10.4]) houses.push([hx, -14.2, 0]);
  for (const hz of [-6.5, 0, 6.5]) { houses.push([-14.2, hz, Math.PI / 2]); houses.push([14.2, hz, -Math.PI / 2]); }
  const bodies = new T.InstancedMesh(unitBox(T), new T.MeshLambertMaterial({ color: 0xc9b48a }), houses.length);
  const roofs = new T.InstancedMesh(unitBox(T), new T.MeshLambertMaterial({ color: 0x4a4238 }), houses.length);
  const facA = new T.InstancedMesh(unitPlane(T), new T.MeshLambertMaterial({ map: tex(T, 'facA', 512, 512, (g, w, h) => paintFacade(g, w, h, 'CÁ TƯƠI')) }), 6);
  const facB = new T.InstancedMesh(unitPlane(T), new T.MeshLambertMaterial({ map: tex(T, 'facB', 512, 512, (g, w, h) => paintFacade(g, w, h, 'RAU CỦ QUẢ')) }), 5);
  bodies.position.set(sx, y, sz); roofs.position.set(sx, y, sz); facA.position.set(sx, y, sz); facB.position.set(sx, y, sz);
  add(bodies); add(roofs); add(facA); add(facB);
  let fa = 0, fb = 0;
  houses.forEach(([ox, oz, ry], i) => {
    put(T, bodies, i, ox, 3.5, oz, 0, ry, 0, 5.0, 7.0, 3.6);
    bodies.setColorAt(i, col.setHex([0xc9b48a, 0xb8a888, 0xd2c098, 0xa89878][i % 4]));
    put(T, roofs, i, ox, 7.15, oz, 0, ry, 0, 5.5, 0.35, 4.2);
    const fm = i % 2 ? facB : facA, fi = i % 2 ? fb++ : fa++;
    const fx = ox + Math.sin(ry) * 1.85, fz = oz + Math.cos(ry) * 1.85;
    put(T, fm, fi, fx, 3.5, fz, 0, ry, 0, 5.0, 7.0, 1);
  });
  // string flags + warm bulbs in the two side alleys (never over the board; emissive, no lights)
  const NF = 44;
  const flags = new T.InstancedMesh(unitPlane(T), new T.MeshBasicMaterial({ side: T.DoubleSide }), NF);
  const bulbs = new T.InstancedMesh(unitSph(T), new T.MeshBasicMaterial({ color: 0xffe9a8 }), 12);
  flags.position.set(sx, y, sz); bulbs.position.set(sx, y, sz); add(flags); add(bulbs);
  let bi = 0;
  for (let i = 0; i < NF; i++) {
    const row = i % 2, t = ((i / 2) | 0) / (NF / 2 - 1), sag = Math.sin(Math.PI * t) * 0.4;
    // row 0: back alley across; row 1: left alley along
    const x = row ? -11.6 : -11 + t * 22, z = row ? -8 + t * 16 : -12.0;
    put(T, flags, i, x, 3.4 - sag, z, 0, row ? Math.PI / 2 : rnd(-0.4, 0.4), 0, 0.24, 0.32, 1);
    flags.setColorAt(i, col.setHex(GOODC[i % 8]));
    if (i % 8 === 0 && bi < 12) put(T, bulbs, bi++, x, 3.28 - sag, z, 0, 0, 0, 0.12, 0.12, 0.12);
  }
  // crates, sacks and basket stacks along the margins
  const crates = new T.InstancedMesh(unitBox(T), new T.MeshLambertMaterial({ map: tex(T, 'wood', 256, 256, paintWood) }), 16);
  const sacks = new T.InstancedMesh(unitBox(T), new T.MeshLambertMaterial({ map: tex(T, 'sack', 256, 256, paintSack), color: 0xd8ccae }), 10);
  const bskts = new T.InstancedMesh(unitCyl(T), new T.MeshLambertMaterial({ map: tex(T, 'weave2', 256, 256, paintWeave), color: 0xc8a060 }), 8);
  crates.position.set(sx, y, sz); sacks.position.set(sx, y, sz); bskts.position.set(sx, y, sz);
  add(crates); add(sacks); add(bskts);
  const crateAt = [[-11.6, -8.5], [11.6, -8.5], [-11.8, 4.5], [11.8, 4.5], [-8.5, -11.6], [8.5, -11.6], [-12.2, -2], [12.2, -2], [-6, 8.8], [6, 8.8], [-11.4, 8.6], [11.4, 8.6], [-9.5, -11.8], [9.5, -11.8], [0, -11.9], [-12.4, 1.5]];
  crateAt.forEach(([ox, oz], i) => {
    const s = 0.55 + rnd(0, 0.25);
    put(T, crates, i, ox, s / 2, oz, 0, rnd(0, 3), 0, s, s * 0.8, s);
    if (i % 2 === 0) put(T, sacks, i / 2, ox + rnd(-0.8, 0.8), 0.3, oz + rnd(-0.8, 0.8), 0, rnd(0, 3), 0, 0.7, 0.55, 0.55);
  });
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, ox = side * (10.8 + rnd(-0.6, 0.6)), oz = -7 + (i % 4) * 4.4 + rnd(-0.5, 0.5);
    put(T, bskts, i, ox, 0.25, oz, 0, rnd(0, 3), 0, 1.1, 0.5, 1.1);
  }
  // one cat loafing by the right-front stall (merged -> single mesh = 1 draw call)
  const cm = new T.MeshLambertMaterial({ color: 0x5a4632 });
  const cb = new T.SphereGeometry(0.25, 10, 8); cb.scale(1, 0.56, 0.52); cb.translate(0, 0.22, 0);
  const chd = new T.SphereGeometry(0.1, 8, 6); chd.translate(0.26, 0.34, 0.08);
  const cti = new T.CylinderGeometry(0.025, 0.025, 0.4, 6); cti.rotateZ(1.1); cti.translate(-0.28, 0.24, 0.1);
  const cat = new T.Mesh(mergeGeometries([cb, chd, cti], false), cm);
  cb.dispose(); chd.dispose(); cti.dispose();
  cat.position.set(sx + W / 2 + 1.2, y, sz + 6.4); cat.rotation.y = -0.7; add(cat);
  // soft round shadows under stalls, crates, cat (cheap, no real lights)
  const NB = NS + crateAt.length + 1;
  const blobs = new T.InstancedMesh(flatPlane(T), blobMat(T), NB);
  blobs.position.set(sx, y + 0.035, sz); blobs.renderOrder = 1; add(blobs);
  stalls.forEach(([ox, oz], i) => put(T, blobs, i, ox, 0, oz, 0, 0, 0, 3.6, 1, 2.4));
  crateAt.forEach(([ox, oz], i) => put(T, blobs, NS + i, ox, 0, oz, 0, 0, 0, 1.4, 1, 1.4));
  put(T, blobs, NB - 1, sx + W / 2 + 1.2, 0, sz + 6.4, 0, 0, 0, 1.0, 1, 1.0);
  // vendors behind their stalls (named cast, nón lá where the cast has one) + stand0
  const VNN = ['Bà bán quà', 'Cô đồng nát', 'Thương lái', 'Chú mua tủ'];
  // 4 vendors (draw-call budget) in the clear margin between board and stalls
  const vpos = [[-(W / 2 + 0.8), -3.4], [-(W / 2 + 0.8), 1.0], [W / 2 + 0.8, -3.4], [W / 2 + 0.8, 1.0]];
  vpos.forEach((v, i) => {
    const g = (K.realPerson && K.realPerson(0, VNN[i])) || new T.Group();
    g.position.set(sx + v[0], y, sz + v[1]); g.rotation.y = Math.atan2(-v[0], -v[1]); add(g); stand0(g);
  });
  // two more policemen hide in the gaps between back stalls, caps peeking over the goods
  for (const [px, pz] of [[0, -(D / 2 + 2.3)], [-(W / 2 + 2.3), 0]]) {
    const g = (K.realPerson && K.realPerson(0xc9a227, 'anh Phong')) || new T.Group();
    g.position.set(sx + px, y, sz + pz); g.rotation.y = Math.atan2(-px, -pz); add(g); stand0(g);
  }
  // steam puffs rising off the fish stall and a phở pot by the back gate
  st.steamM = new T.InstancedMesh(flatPlane(T), mat(T, 'steam', () => new T.MeshBasicMaterial({ map: tex(T, 'steam', 128, 128, paintSteam), transparent: true, depthWrite: false, opacity: 0.22 })), 4);
  st.steamM.position.set(sx, y, sz); st.steamM.renderOrder = 4; add(st.steamM);
  st.steamAt = [[-1.8, 2.3, -(D / 2 + 2.3)], [-5.4, 2.3, -(D / 2 + 2.3)], [W / 2 + 2.3, 2.2, -5.1], [1.8, 1.2, D / 2 + 1.2]];
  ambient(st, K, 0);
}
// gates: sturdy posts, cross beam, hanging sign, tarp roof, thúng beside each post
function gates(st, K, add, spot, y, D, T) {
  const sx = spot.x, sz = spot.z;
  const posts = new T.InstancedMesh(unitCyl(T), new T.MeshLambertMaterial({ map: tex(T, 'wood', 256, 256, paintWood), color: 0xb08850 }), 4);
  const beams = new T.InstancedMesh(unitBox(T), new T.MeshLambertMaterial({ color: 0x6b4a2a }), 2);
  const thung = new T.InstancedMesh(unitCyl(T), coverMat(T, 0), 4);
  posts.position.set(sx, y, sz); beams.position.set(sx, y, sz); thung.position.set(sx, y, sz);
  add(posts); add(beams); add(thung);
  let ti = 0;
  // front gate sits outside the bottom of the high camera's frame; back gate stays in view
  [[-D / 2 - 0.55, 'CỔNG SAU'], [D / 2 + 1.6, 'CỔNG TRƯỚC']].forEach(([gz, text], gi) => {
    for (const px of [-1.6, 1.6]) put(T, posts, gi * 2 + (px > 0 ? 1 : 0), px, 1.05, gz, 0, 0, 0, 0.2, 2.1, 0.2);
    put(T, beams, gi, 0, 2.14, gz, 0, 0, 0, 3.7, 0.14, 0.16);
    const sm = signMat(T, text);
    // tilt the sign up toward the high camera so the text reads from above
    if (sm) { const sg = new T.Mesh(new T.PlaneGeometry(3.3, 0.75), sm); sg.position.set(sx, y + 1.5, sz + gz + 0.12); sg.rotation.x = -0.62; add(sg); }
    for (const px of [-2.5, 2.5]) put(T, thung, ti++, px, 0.12, gz + 0.3, 0, rnd(0, 3), 0, 1.25, 0.24, 1.25);
  });
}
// goods heaped on sọt/chậu cells so they read as market produce, not cookies
function contents(st, K, add, spot, y, T, rnd) {
  const list = [];
  st.cov.forEach((c, j) => { if (c.t === 1 || c.t === 3) list.push(j); });
  if (!list.length) return;
  const mesh = new T.InstancedMesh(unitSph(T), new T.MeshLambertMaterial({ color: 0xffffff }), list.length * 3);
  mesh.position.set(spot.x, y, spot.z); add(mesh);
  const col = new T.Color(); let n = 0;
  st.covg = {};
  list.forEach((j) => {
    const c = st.cov[j], kind = c.t;
    const slot0 = n;
    for (let k = 0; k < 3; k++) {
      if (kind === 1) put(T, mesh, n++, c.x + rnd(-0.16, 0.16), c.h + 0.1, c.z + rnd(-0.16, 0.16), 0, rnd(0, 3), 0, 0.2, 0.18, 0.2);
      else put(T, mesh, n++, c.x + rnd(-0.2, 0.2), c.h + 0.04, c.z + rnd(-0.2, 0.2), 0, rnd(0, 3), 0, 0.3, 0.08, 0.42);
      mesh.setColorAt(n - 1, col.setHex(kind === 1 ? GOODC[(k + j) % 5 + 3] : 0xaebfcc));
    }
    st.covg[j] = { m: mesh, s: slot0 };
  });
  mesh.instanceColor.needsUpdate = true;
}
// hide a cover and its produce when the cell opens
function coverOpen(st, j) {
  const c = st.cov[j];
  if (c && c.m) st.setI(c.m, c.s, c.x, c.h, c.z, c.ry, 0);
  const g = st.covg && st.covg[j];
  if (g) for (let k = 0; k < 3; k++) st.setI(g.m, g.s + k, 0, -1, 0, 0, 0);
}
// footprints painted on opened cells
function footInit(st, K, add, T) {
  const geoF = new T.PlaneGeometry(1.5, 1.5); geoF.rotateX(-Math.PI / 2);
  st.foot = new T.InstancedMesh(geoF, new T.MeshBasicMaterial({ map: tex(T, 'foot', 128, 128, paintFoot), transparent: true, depthWrite: false }), COLS20 * ROWS20);
  st.foot.position.set(st.sx, st.y + 0.062, st.sz); st.foot.renderOrder = 2; add(st.foot);
  for (let i = 0; i < COLS20 * ROWS20; i++) st.setI(st.foot, i, 0, 0, 0, 0, 0);
}
function footSet(st, j, x, z) {
  if (!st.foot) return;
  st.setI(st.foot, j, x - st.sx, 0, z - st.sz, rnd(0, 6.28), 1);
}
// steam loop: puffs rise and swell, cheap life in the scene
function ambient(st, K, h) {
  if (!st.steamM || !st.steamAt) return;
  st.steamT = (st.steamT || 0) + h;
  const T = K.THREE;
  st.steamAt.forEach((p, i) => {
    const ph = ((st.steamT * 0.3 + i * 0.27) % 1);
    put(T, st.steamM, i, p[0] + Math.sin(i * 2.1) * 0.25, p[1] + ph * 1.5, p[2] + Math.cos(i * 1.7) * 0.25, -Math.PI / 2, 0, 0, 0.45 + ph * 0.8, 0.45 + ph * 0.8, 1);
  });
  st.steamM.instanceMatrix.needsUpdate = true;
}
// drop per-run geometry/materials; shared canvas textures and unit geometries stay cached
function dispose(st, K) {
  const T = K.THREE;
  for (const m of st.mine || []) {
    m.traverse && m.traverse((o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const mm of ms) if (!mm.userData.shared) mm.dispose();
    });
    if (m.dispose && m.isInstancedMesh) m.dispose();
  }
  st.mine = [];
}
const COLS20 = 8, ROWS20 = 9;

export const HINH20 = {
  tex, geo, stand0, chalkMat, signMat, coverMat, wornMat, blobMat,
  ring, gates, contents, coverOpen, footInit, footSet, ambient, dispose,
};
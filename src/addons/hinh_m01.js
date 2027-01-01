// hinh_m01.js — visual layer of mission ch1m1 "Cái bánh mì đầu tiên" (VIEC dep01).
// Cô Lụa's bánh mì cart (wood body, striped canopy, "BÁNH MÌ" sign, glass case full
// of fresh loaves, steam), newspaper + weave textures for the basket loaves, heat-scaled
// basket steam, the crumb burst of a deep bite, and kerb dressing (stool, flower pot,
// street-name sign) at each delivery stop. tro_banhmi.js and story.js import this
// statically. Nothing here touches rules, speed, dialog or keys.
// All lengths in metres. Geometry/materials here are per-instance (story.js dropProp
// disposes them); only the canvas textures are module-cached and shared.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMuon } from './muon_xe.js';

// ---- kho models (KHO.md): every prop the catalog has comes from assets/muon/kho ----
// muon caches the GLB root and hands out clone(true) — which SHARES geometry and
// materials. story.js dropProp disposes both, so every prop we place is deep-owned
// first; without that, finishing the mission would break the model for the next one.
let MUON = null;
function own(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
  return root;
}
// ctx is the game ctx (has THREE + state); cb(root) fires only when the model landed
function kho(ctx, name, cb) {
  try {
    if (!MUON && ctx) MUON = createMuon(ctx);
    if (!MUON) return;
    MUON.get('kho/' + name, (root) => { if (root) cb(own(root)); });
  } catch (e) { /* no loader: the hand-built stand-in stays */ }
}
// put a model on the ground at (x,z), scaled by s, centred on that spot
function place(root, T, s, x, y, z) {
  const b = meshBox(T, root), k = s || 1;
  root.scale.setScalar(k);
  root.position.set((x || 0) - ((b.min.x + b.max.x) / 2) * k, (y || 0) - b.min.y * k, (z || 0) - ((b.min.z + b.max.z) / 2) * k);
  return root;
}
function ground(root, T, s) { return place(root, T, s, 0, 0, 0); }
// Box3.setFromObject on kho/xe_do_nuong reported a 242 m deep box: the source GLB
// carries a stray far node, which threw the scale and the sign placement off. Measure
// meshes only and drop any part bigger than LIM metres.
const LIM = 60;
function meshBox(T, root) {
  const b = new T.Box3(), t = new T.Box3(), sz = new T.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    t.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (Math.max(sz.x, sz.y, sz.z) > LIM) return;   // Vector3 has no zero-arg max()
    b.union(t);
  });
  return b;
}

// ---- shared canvas textures (module cache; textures survive prop disposal) ----
const TEX = {};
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
const rnd = (a, b) => a + Math.random() * (b - a);
function speck(g, w, h, n, col, r0, r1) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) {
    g.globalAlpha = rnd(0.05, 0.18);
    g.beginPath(); g.arc(rnd(0, w), rnd(0, h), rnd(r0, r1), 0, 6.283); g.fill();
  }
  g.globalAlpha = 1;
}
// light neutral weave so a material color tint shows through (basket, thúng)
function paintWeave(g, w, h) {
  g.fillStyle = '#e8d8b8'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
    g.fillStyle = ((x + y) / 16) % 2 ? '#d8c49c' : '#f0e2c4';
    g.fillRect(x, y, 15, 15);
    g.fillStyle = 'rgba(120,90,45,.3)'; g.fillRect(x, y + 13, 15, 2);
  }
  speck(g, w, h, 40, '#a8895a', 1, 4);
}
// old wood for the cart body
function paintWood(g, w, h) {
  g.fillStyle = '#a87840'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(70,45,20,.55)'; g.lineWidth = 3;
  for (let y = 0; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = 'rgba(225,190,140,.22)'; g.lineWidth = 1;
  for (let i = 0; i < 34; i++) {
    const y = rnd(0, h); g.beginPath(); g.moveTo(rnd(0, w * 0.5), y); g.lineTo(rnd(w * 0.5, w), y + rnd(-4, 4)); g.stroke();
  }
  speck(g, w, h, 50, '#6b4a22', 2, 8);
}
// red/white awning stripe for the cart canopy
function paintStripe(g, w, h) {
  g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c8402f';
  for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, h);
  g.fillStyle = 'rgba(90,40,30,.22)'; g.fillRect(0, h - 8, w, 8);
  speck(g, w, h, 40, '#9a8a70', 2, 8);
}
// newspaper wrap: grey text columns on newsprint, one dark headline bar
function paintPaper(g, w, h) {
  g.fillStyle = '#ece5d0'; g.fillRect(0, 0, w, h);
  speck(g, w, h, 90, '#d8d0b8', 2, 9);
  g.fillStyle = '#3a382f'; g.fillRect(w * 0.08, h * 0.1, w * 0.84, h * 0.09);   // headline bar
  g.fillStyle = '#6b675a';
  for (let col = 0; col < 4; col++) {
    const x0 = w * (0.06 + col * 0.235);
    for (let y = h * 0.26; y < h * 0.94; y += 7) {
      g.globalAlpha = rnd(0.4, 0.8);
      g.fillRect(x0, y, w * 0.2 * rnd(0.55, 1), 2.4);
    }
  }
  g.globalAlpha = 1;
}
// the cart sign: "BÁNH MÌ" — food name from the mission brief, nothing else
function paintSign(g, w, h) {
  g.fillStyle = '#f6efdc'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c8402f'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = '#c8402f';
  g.font = '900 74px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('BÁNH MÌ', w / 2, h / 2 + 4);
  speck(g, w, h, 40, '#cbbfa0', 2, 7);
}
// small blue street-name plate for the kerb dressing (street names from the brief)
function paintStreet(g, w, h, street) {
  g.fillStyle = '#1f4e8f'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e8eef8'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // shrink the name until it fits inside the plate — "HÀNG THIẾC" at a fixed size
  // ran off both edges of the board (anh/k7 probe)
  let fs = Math.round(h * 0.58);
  const room = w - 34;
  g.font = 'bold ' + fs + 'px system-ui, sans-serif';
  while (fs > 9 && g.measureText(street || '').width > room) {
    fs -= 2; g.font = 'bold ' + fs + 'px system-ui, sans-serif';
  }
  g.fillText(street || '', w / 2, h / 2 + 2);
  speck(g, w, h, 30, '#163a6b', 2, 6);
}

// bánh mì crust: golden gradient, flour dust, bake blisters, three lengthwise scores
function paintCrust(g, w, h) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, '#e9ae59'); gr.addColorStop(0.45, '#d9903a'); gr.addColorStop(1, '#b06821');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  speck(g, w, h, 220, '#f4dcaa', 1, 4);
  speck(g, w, h, 70, '#9c5a17', 2, 7);
  g.strokeStyle = '#8d4d13'; g.lineWidth = 6; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const x = w * (0.28 + i * 0.22);
    g.beginPath(); g.moveTo(x, h * 0.18); g.lineTo(x + 8, h * 0.82); g.stroke();
  }
}

// ---- tiny matrix helper for the instanced puffs ----
function putM(T, mesh, slot, x, y, z, s, ry) {
  const q = new T.Quaternion().setFromEuler(new T.Euler(0, ry || 0, 0));
  mesh.setMatrixAt(slot, new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(s, s, s)));
}
// steam / heat puffs: soft pale blobs that rise, swell and shrink away.
// heat01 (0..1) scales count, height and size — cold bread stops steaming.
function puffs(T, n, mat) {
  const mesh = new T.InstancedMesh(new T.SphereGeometry(0.5, 8, 6), mat, n);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, n, t: Math.random() * 6, heat: 1 };
}
// unlit + a high opacity made five overlapping spheres read as one solid white ball over
// the cart (anh/k9). Warm, faint, and small: steam is a hint, not an object.
function puffMat(T) {
  return new T.MeshBasicMaterial({ color: 0xf7f0e0, transparent: true, opacity: 0.14, depthWrite: false });
}
function puffTick(P, h, heat01, rise, size, spread) {
  if (heat01 == null) heat01 = 1;
  P.heat = heat01; P.t += h;
  for (let i = 0; i < P.n; i++) {
    const ph = (P.t * 0.45 + i / P.n) % 1;
    const on = heat01 > 0.04 ? Math.min(1, heat01 * 1.6) : 0;
    const s = (0.1 + ph * size) * on * (0.7 + 0.3 * Math.sin(i * 2.4));
    putM(P.mesh.__T, P.mesh, i,
      Math.sin(i * 2.1 + P.t * 0.8) * spread, 0.05 + ph * rise * (0.5 + heat01 * 0.5), Math.cos(i * 1.7 + P.t * 0.6) * spread,
      s, i * 1.3);
  }
  P.mesh.instanceMatrix.needsUpdate = true;
}

// ---- Cô Lụa's cart ----
// The real cart is kho/xe_do_nuong (street food cart: awning, glass case, trays,
// grill, bulbs). Everything below is the hand-built stand-in: it is what the frame
// shows while the GLB is still fetching, and for good if the fetch fails.
function cartStand(T) {
  const g = new T.Group();
  const woodT = tex(T, 'm01wood', 256, 256, paintWood);
  const at = (geo, x, y, z) => { geo.translate(x, y, z); return geo; };
  // wood: body, skirt panels, legs, canopy posts, handle rail — one merged mesh
  const body = at(new T.BoxGeometry(1.5, 0.42, 0.78), 0, 0.62, 0);
  const skirt = at(new T.BoxGeometry(1.56, 0.1, 0.84), 0, 0.4, 0);
  const parts = [body, skirt];
  for (const x of [-0.62, 0.62]) for (const z of [-0.3, 0.3]) parts.push(at(new T.BoxGeometry(0.07, 0.4, 0.07), x, 0.2, z));
  for (const x of [-0.7, 0.7]) for (const z of [-0.34, 0.34]) parts.push(at(new T.BoxGeometry(0.05, 1.05, 0.05), x, 1.35, z));
  parts.push(at(new T.BoxGeometry(1.62, 0.06, 0.06), 0, 1.86, 0));
  const wood = new T.Mesh(mergeGeometries(parts, false), new T.MeshLambertMaterial({ map: woodT }));
  for (const p of parts) p.dispose();
  wood.castShadow = true; g.add(wood);
  // wheels: two dark wood discs on an axle
  const wl = [];
  for (const x of [-0.8, 0.8]) {
    const wg = new T.CylinderGeometry(0.34, 0.34, 0.07, 14); wg.rotateZ(Math.PI / 2); wg.translate(x, 0.34, 0);
    wl.push(wg);
  }
  wl.push(at(new T.CylinderGeometry(0.035, 0.035, 1.66, 8).rotateZ(Math.PI / 2), 0, 0.34, 0));
  const wheels = new T.Mesh(mergeGeometries(wl, false), new T.MeshLambertMaterial({ color: 0x5f4222 }));
  for (const w of wl) w.dispose();
  wheels.castShadow = true; g.add(wheels);
  // canopy: striped cloth slab
  const canopy = new T.Mesh(new T.BoxGeometry(1.86, 0.07, 1.14), new T.MeshLambertMaterial({ map: tex(T, 'm01stripe', 256, 128, paintStripe) }));
  canopy.position.set(0, 1.92, 0); canopy.rotation.x = 0.08; canopy.castShadow = true; g.add(canopy);
  // sign board under the canopy front, facing the street (+z)
  const sign = new T.Mesh(new T.PlaneGeometry(1.3, 0.3), new T.MeshBasicMaterial({ map: tex(T, 'm01sign', 512, 128, paintSign), side: T.DoubleSide }));
  sign.position.set(0, 1.66, 0.44); sign.rotation.x = -0.12; g.add(sign);
  // glass case on the body top
  const glass = new T.Mesh(new T.BoxGeometry(1.24, 0.46, 0.66), new T.MeshLambertMaterial({ color: 0xd8ecf2, transparent: true, opacity: 0.16, depthWrite: false }));
  glass.position.set(0, 1.07, 0); glass.renderOrder = 2; g.add(glass);
  // fresh loaves inside the case (crust blobs, one merged mesh)
  const lo = [];
  for (let i = 0; i < 5; i++) {
    const lg = new T.SphereGeometry(0.11, 10, 8); lg.scale(1, 0.8, 1.9);
    lg.rotateY(rnd(-0.3, 0.3)); lg.translate(-0.44 + (i % 3) * 0.44, 0.92 + (i > 2 ? 0.14 : 0), i > 2 ? -0.1 : 0.12);
    lo.push(lg);
  }
  const bread = new T.Mesh(mergeGeometries(lo, false), new T.MeshLambertMaterial({ color: 0xd9973f }));
  for (const l of lo) l.dispose();
  bread.castShadow = true; g.add(bread);
  // steam rising off the case loaves — the cart is always fresh from the oven
  const st = puffs(T, 5, puffMat(T));
  st.mesh.__T = T;
  st.mesh.position.set(0, 1.3, 0);
  g.add(st.mesh);
  return {
    group: g,
    tick(h) { puffTick(st, h, 1, 0.9, 0.5, 0.16); },
  };
}

// A tray of fresh loaves for the cart counter, plus two newspaper-wrapped ones at the
// front edge. The kho has no loaf/basket model (listed under "THIẾU"), so this is the
// one thing on the cart still hand-built — crust texture does the work.
// The loaves lie ACROSS the cart (long axis = x) in a two-tier stack: seen from the street
// you get the full profile of a bánh mì, not the round end of a sausage (anh/k14/d2).
function loafTray(T) {
  const g = new T.Group();
  const lo = [];
  const loaf = (x, y, z, ry) => {
    const lg = new T.SphereGeometry(0.055, 12, 9);
    lg.scale(2.9, 1, 1);                          // 0.32 x 0.11 x 0.11 m loaf
    lg.rotateY(ry || 0);
    lg.translate(x, y, z);
    lo.push(lg);
  };
  for (const z of [-0.115, 0, 0.115]) loaf(rnd(-0.01, 0.01), 0.055, z, rnd(-0.05, 0.05));
  for (const z of [-0.058, 0.058]) loaf(rnd(-0.01, 0.01), 0.163, z, rnd(-0.05, 0.05));
  const m = new T.Mesh(mergeGeometries(lo, false), new T.MeshLambertMaterial({ map: tex(T, 'm01crust', 256, 256, paintCrust) }));
  for (const l of lo) l.dispose();
  m.castShadow = true; g.add(m);
  // two loaves wrapped in yesterday's newspaper, lying at the front edge
  const wr = [];
  for (let i = 0; i < 2; i++) {
    const wg = new T.CylinderGeometry(0.062, 0.062, 0.26, 12, 1, true);
    wg.rotateZ(Math.PI / 2); wg.rotateY(rnd(-0.12, 0.12));
    wg.translate(-0.05 + i * 0.11, 0.062, 0.24);
    wr.push(wg);
  }
  const wm = new T.Mesh(mergeGeometries(wr, false), new T.MeshLambertMaterial({ map: tex(T, 'm01paper', 256, 256, paintPaper), side: T.DoubleSide }));
  for (const w of wr) w.dispose();
  wm.castShadow = true; g.add(wm);
  return g;
}

// Cô Lụa's cart: the kho street-food cart is the real body; the stand-in above is
// only on screen for the frame or two the GLB takes, or forever if it fails to load.
// The iced-tea stool beside it is what makes the spot read as a trà đá stall.
export function cart(T, ctx) {
  const g = new T.Group();
  const st = cartStand(T);
  g.add(st.group);
  // the cart body and the bread box are two async kho loads; both just move these numbers
  // and call sync(), so the bread never sits in the air waiting for the other one
  const spot = { deck: 0.62, box: 0, boxR: null };
  const sync = () => {
    const y = spot.deck + spot.box;
    if (spot.boxR) spot.boxR.position.y = spot.deck + (spot.boxDy || 0);   // the box lands on the deck whenever it arrives
    bread.position.set(0, y, 0);
    board.position.set(0, spot.deck + 0.42, 0.3);
    p.mesh.position.set(0, y + 0.2, 0);
  };
  // steam over the loaves — kept whatever body is showing
  const p = puffs(T, 3, puffMat(T));
  p.mesh.__T = T;
  p.mesh.position.set(0, 1.24, 0);
  g.add(p.mesh);
  // the kho cart sells skewers, not bread: the tray, the wrapped pair and the
  // "BÁNH MÌ" board are what make it Cô Lụa's stall
  const bread = loafTray(T);
  g.add(bread);
  // two single-sided planes, back to back: one DoubleSide plane showed the word
  // mirrored from the street side (anh/k9/c1_xe_1)
  const board = new T.Group();
  const bm = new T.MeshBasicMaterial({ map: tex(T, 'm01sign', 512, 128, paintSign) });
  for (const s of [1, -1]) {
    const f = new T.Mesh(new T.PlaneGeometry(0.92, 0.24), bm);
    f.position.z = s * 0.006; f.rotation.y = s > 0 ? 0 : Math.PI;
    board.add(f);
  }
  g.add(board);
  kho(ctx, 'xe_do_nuong', (root) => {
    const W = 2.2;                                  // 3.5 m market stall -> 2.2 m hand cart
    const b = meshBox(T, root);
    const k = Math.min(1.1, Math.max(0.3, W / Math.max(0.1, b.max.x - b.min.x)));
    g.remove(st.group);
    // dep01: the kho model is an American grill cart — "GRILL SAUSAGES & PORK-BALLS
    // STICK / JUST $1" is painted on the front panel (anh/k11/d2_front_low). KHO.md wants
    // Vietnamese lettering only and Cô Lụa sells bread, so the cart is turned to show its
    // plain steel back to the street and the sausage trays come off the deck.
    // The turn happens BEFORE place(): the GLB origin is not its bbox centre, so turning
    // afterwards would slide the cart half a metre off the spot (anh/k14).
    root.rotation.y = Math.PI;
    root.traverse((o) => { if (o.isMesh && /^tray/i.test(o.name || '')) o.visible = false; });
    place(root, T, k, 0, 0, 0);
    g.add(root);
    // deck top 0.79 m (measured, anh/k13); the bread and the board are parked on it by
    // sync(), whichever model lands last
    spot.deck = 0.79;
    sync();
  });
  // dep01: the loaves stand in a real styrofoam bread box — what a bánh mì cart actually
  // uses, and the kho has one (268 triangles). Listed under "THIẾU" only as a loaf model.
  // squashed to 0.17 m tall: at its real 0.28 m the rim swallowed the two-tier loaf stack
  // completely (anh/k15) and the mission's own object disappeared into the box
  kho(ctx, 'thung_xop_ho', (r) => {
    const by = meshBox(T, r).min.y;                    // the GLB origin is 0.30 m above the box floor
    spot.boxR = place(r, T, 0.8, 0, spot.deck, 0);
    spot.boxR.scale.y *= 0.62;                          // squat box: at 0.28 m the rim ate the bread
    spot.boxDy = -spot.boxR.scale.y * by;               // squash about the floor, not the origin
    g.add(spot.boxR); spot.box = 0.02; sync();
  });
  // trà đá set: red plastic stool clear of the cart wheel, flask, two glasses
  const tea = (nm, x, y, z, s) => kho(ctx, nm, (r) => { g.add(place(r, T, s, x, y, z)); });
  tea('ghe_do', 1.75, 0, 0.75, 1);
  tea('am_tra', 1.62, 0.4, 0.66, 1);
  tea('coc_tra', 1.92, 0.4, 0.86, 1);
  tea('coc_tra', 1.88, 0.4, 0.54, 1);
  return {
    group: g,
    tick(h) { puffTick(p, h, 1, 0.75, 0.3, 0.13); },
  };
}

// ---- basket steam for the rider (child of the basket group) ----
export function basketSteam(T) {
  const p = puffs(T, 4, puffMat(T));
  p.mesh.__T = T;
  return {
    mesh: p.mesh,
    tick(h, heat01) { puffTick(p, h, heat01 == null ? 1 : heat01, 0.55, 0.34, 0.1); },
  };
}

// ---- crumb burst: the deep bite throws crust crumbs ----
export function crumbs(T) {
  const N = 12;
  const mesh = new T.InstancedMesh(new T.BoxGeometry(0.03, 0.024, 0.03), new T.MeshLambertMaterial({ color: 0xc9863a }), N);
  mesh.frustumCulled = false;
  const P = { life: 0, o: { x: 0, y: 0, z: 0 }, v: [] };
  for (let i = 0; i < N; i++) P.v.push({ x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, rx: 0 });
  const hide = () => { for (let i = 0; i < N; i++) putM(T, mesh, i, 0, -999, 0, 0.001, 0); mesh.instanceMatrix.needsUpdate = true; };
  hide();
  return {
    mesh,
    spawn(x, y, z) {
      P.life = 0.9; P.o.x = x; P.o.y = y; P.o.z = z;
      for (let i = 0; i < N; i++) {
        const a = rnd(0, 6.283), r = rnd(0.4, 1.5), v = P.v[i];
        v.x = Math.cos(a) * r * 0.5; v.y = rnd(0.8, 2.1); v.z = Math.sin(a) * r * 0.5;
        v.px = v.py = v.pz = 0; v.rx = rnd(0, 6.28);
        putM(T, mesh, i, x, y, z, 1, v.rx);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    tick(h) {
      if (P.life <= 0) return;
      P.life -= h;
      for (let i = 0; i < N; i++) {
        const v = P.v[i];
        v.y -= 4.2 * h; v.x *= 1 - h; v.z *= 1 - h;
        v.px += v.x * h; v.py += v.y * h; v.pz += v.z * h;
        putM(T, mesh, i, P.o.x + v.px, P.o.y + v.py, P.o.z + v.pz, Math.max(0.001, P.life), v.rx + P.life * 5);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (P.life <= 0) hide();
    },
  };
}

// ---- kerb dressing: real stool + vase + fruit crate from the kho, plus the street
// name plate (the kho has no street sign — listed under "THIẾU" in BAO_CAO.md) ----
export function dressing(T, ctx, street) {
  const g = new T.Group();
  kho(ctx, 'ghe_do', (r) => { g.add(place(r, T, 1, -0.45, 0, 0.1)); });
  kho(ctx, 'binh_vn', (r) => { g.add(place(r, T, 1, 0.5, 0, -0.1)); });
  kho(ctx, 'thung_trai_cay', (r) => { g.add(place(r, T, 0.55, 1.25, 0, 0.35)); });
  const col = (geo, hex) => {
    const c = new T.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new T.BufferAttribute(a, 3));
    return geo;
  };
  const at = (geo, x, y, z) => { geo.translate(x, y, z); return geo; };
  const parts = [];
  // sign post only — the kho has no street sign, everything else here came from the kho
  parts.push(col(at(new T.CylinderGeometry(0.025, 0.025, 0.9, 6), -0.05, 0.45, -0.3), 0x77777f));
  const base = new T.Mesh(mergeGeometries(parts, false), new T.MeshLambertMaterial({ vertexColors: true }));
  for (const p of parts) p.dispose();
  base.castShadow = true; g.add(base);
  if (street) {
    const key = 'm01street:' + street;
    const plate = new T.Mesh(new T.PlaneGeometry(0.52, 0.17), new T.MeshBasicMaterial({ map: tex(T, key, 256, 84, (gg, w, h) => paintStreet(gg, w, h, street)), side: T.DoubleSide }));
    plate.position.set(-0.05, 0.86, -0.3);
    g.add(plate);
  }
  return g;
}

// newspaper texture for the loaf wrap (shared, cached)
export function paperTex(T) {
  return tex(T, 'm01paper', 256, 256, paintPaper);
}
// light bamboo weave for the basket (shared, cached) — tinted by the material color
export function weaveTex(T) {
  return tex(T, 'm01weave', 256, 256, paintWeave);
}

export const HINH01 = { cart, basketSteam, crumbs, dressing, paperTex, weaveTex, tex };
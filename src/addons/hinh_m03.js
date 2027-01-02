// hinh_m03.js — the visual layer of ch1m3 "Gà sổng chuồng" (VIEC step 2).
// A coop corner behind ông Tài: bamboo coop with straw, feed trough, empty cage,
// vegetable crates, mossy garden wall, stone well, pennant string, pot smoke and
// scattered grain — plus a richer chicken and cheap blob shadows. tro_batga.js
// imports this statically; rules, speeds, keys and dialog stay untouched.
// Local frame of the set: +z points from the cluster toward the player, +x right.

// ---- shared canvas textures (created once per page load, <=512) ----
function tex(THREE, w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rnd = (a, b) => a + Math.random() * (b - a);
let _straw = null, _wall = null, _grain = null, _smoke = null, _sign = null;
function strawTex(T) {
  if (_straw) return _straw;
  _straw = tex(T, 256, 256, (g, w, h) => {
    g.fillStyle = '#c9a24a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = ['rgba(232,192,92,0.5)', 'rgba(148,108,40,0.5)', 'rgba(255,226,142,0.45)'][i % 3];
      g.lineWidth = rnd(0.6, 1.6);
      const x = Math.random() * w, y = Math.random() * h, a = rnd(-0.5, 0.5);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * rnd(6, 22), y + Math.sin(a) * rnd(6, 22)); g.stroke();
    }
  });
  _straw.wrapS = _straw.wrapT = T.RepeatWrapping;
  return _straw;
}
function wallTex(T) {                       // mossy stucco: stains, damp streaks, moss at the base
  if (_wall) return _wall;
  _wall = tex(T, 512, 256, (g, w, h) => {
    g.fillStyle = '#b7ae97'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const v = rnd(-22, 22) | 0;
      g.fillStyle = 'rgba(' + (183 + v) + ',' + (174 + v) + ',' + (151 + v) + ',0.5)';
      g.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3));
    }
    for (let i = 0; i < 10; i++) {
      g.fillStyle = 'rgba(118,104,80,' + rnd(0.08, 0.2) + ')';
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h * 0.8, rnd(10, 40), rnd(8, 26), 0, 0, 7); g.fill();
    }
    for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(88,78,58,0.12)'; g.fillRect(Math.random() * w, 0, rnd(3, 9), h); }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = 'rgba(88,118,58,' + rnd(0.25, 0.55) + ')';
      g.beginPath(); g.ellipse(Math.random() * w, h - rnd(0, 74), rnd(6, 26), rnd(4, 14), 0, 0, 7); g.fill();
    }
  });
  return _wall;
}
function grainTex(T) {                      // scattered grain + straw bits, transparent ground decal
  if (_grain) return _grain;
  _grain = tex(T, 256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 620; i++) {
      g.fillStyle = ['rgba(214,178,94,0.9)', 'rgba(158,118,50,0.8)', 'rgba(240,214,140,0.85)'][i % 3];
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rnd(1, 2.6), rnd(0.8, 1.8), rnd(0, 3), 0, 7); g.fill();
    }
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = 'rgba(196,160,80,0.7)'; g.lineWidth = 1;
      const x = Math.random() * w, y = Math.random() * h, a = rnd(0, 3);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); g.stroke();
    }
  });
  return _grain;
}
function smokeTex(T) {
  if (_smoke) return _smoke;
  _smoke = tex(T, 128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(226,222,214,0.85)'); r.addColorStop(0.6, 'rgba(210,206,198,0.35)'); r.addColorStop(1, 'rgba(200,196,190,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
  return _smoke;
}
function signTex(T) {                       // coop board: "GÀ ÔNG TÀI"
  if (_sign) return _sign;
  _sign = tex(T, 256, 96, (g, w, h) => {
    g.fillStyle = '#a8322a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8c66a'; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#f4e3b2'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('GÀ ÔNG TÀI', w / 2, h / 2 + 2);
  });
  return _sign;
}

// ---- cheap blob shadow: flat dark circle glued under a prop ----
export function shadowUnder(K, g, r) {
  const T = K.THREE;
  const sh = new T.Mesh(new T.CircleGeometry(r || 0.45, 12),
    new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02;
  g.add(sh);
  return sh;
}

// ---- the chicken: layered feathers, jagged comb, wattle pair, feathered wings ----
export function chickenProp(K, col, tailCol) {
  const T = K.THREE, g = new T.Group();
  const M = (c) => new T.MeshLambertMaterial({ color: c });
  const mesh = (geo, c, x, y, z, parent) => { const m = new T.Mesh(geo, M(c)); m.position.set(x, y, z); parent.add(m); return m; };
  const body = mesh(new T.SphereGeometry(0.22, 10, 8), col, 0, 0.3, 0, g);
  body.scale.set(1, 1.0, 1.3);
  const saddle = mesh(new T.SphereGeometry(0.17, 8, 6), tailCol, 0, 0.38, -0.09, g);   // back patch, second colour
  saddle.scale.set(0.85, 0.62, 0.95);
  const head = new T.Group(); head.position.set(0, 0.46, 0.17); g.add(head);
  mesh(new T.SphereGeometry(0.11, 9, 7), col, 0, 0, 0, head);
  mesh(new T.SphereGeometry(0.07, 8, 6), col, 0, -0.09, -0.09, g);                     // neck reads at distance
  const beak = mesh(new T.ConeGeometry(0.035, 0.11, 5), 0xf2b632, 0, -0.01, 0.13, head);
  beak.rotation.x = Math.PI / 2;
  for (let i = 0; i < 3; i++) mesh(new T.SphereGeometry(0.042 - i * 0.005, 7, 6), 0xd23b3b, 0, 0.1, -0.05 + i * 0.05, head);  // jagged comb
  mesh(new T.SphereGeometry(0.026, 6, 5), 0xd23b3b, 0, -0.085, 0.075, head);            // wattle
  mesh(new T.SphereGeometry(0.017, 6, 5), 0x1a1614, 0.072, 0.02, 0.062, head);
  mesh(new T.SphereGeometry(0.017, 6, 5), 0x1a1614, -0.072, 0.02, 0.062, head);
  const tail = new T.Group(); tail.position.set(0, 0.42, -0.22); g.add(tail);
  for (let i = -2; i <= 2; i++) {                                                        // five sweep feathers
    const len = 0.36 - Math.abs(i) * 0.06;
    const f = mesh(new T.ConeGeometry(0.04, len, 5), i % 2 ? tailCol : col, i * 0.05, 0.02 + Math.abs(i) * 0.012, -0.05, tail);
    f.rotation.x = -0.95; f.rotation.z = i * 0.3;
  }
  const wings = [];
  for (const sx of [-1, 1]) {
    const w = new T.Group(); w.position.set(sx * 0.17, 0.36, 0); g.add(w);
    const m = mesh(new T.SphereGeometry(0.12, 8, 6), col, 0, 0, 0, w);
    m.scale.set(0.3, 0.7, 1.15);
    wings.push(w);
  }
  const legs = [];
  for (const sx of [-1, 1]) {
    const l = new T.Group(); l.position.set(sx * 0.07, 0.2, 0); g.add(l);
    mesh(new T.CylinderGeometry(0.014, 0.014, 0.18, 5), 0xd9a03c, 0, -0.09, 0, l);
    mesh(new T.BoxGeometry(0.05, 0.015, 0.07), 0xd9a03c, 0, -0.185, 0.02, l);
    legs.push(l);
  }
  const shadow = shadowUnder(K, g, 0.26);
  return { g, body, head, tail, wings, legs, shadow };
}

// ---- the coop corner set ----
// Cells are 1 m, grid half-extent 30 — same numbers tro_batga.js uses for its
// occupancy grid, so the blocking below lines up cell for cell.
const CELL = 1, HALF = 30;
export function buildSet(st, K, px, pz) {
  const T = K.THREE;
  const tStraw = strawTex(T), tWall = wallTex(T), tGrain = grainTex(T), tSmoke = smokeTex(T), tSign = signTex(T);
  // cluster centre: behind ông Tài, on the far side from where the player stands
  const dx = px - st.cx, dz = pz - st.cz, dl = Math.hypot(dx, dz) || 1;
  const ux = dx / dl, uz = dz / dl;
  const CX = st.cx - ux * 6.5, CZ = st.cz - uz * 6.5;
  const root = new T.Group();
  root.name = 'hinh-m03-set';
  root.position.set(CX, 0, CZ);
  root.rotation.y = Math.atan2(ux, uz);            // local +z -> toward the player
  const cols = [];
  const M = (c) => new T.MeshLambertMaterial({ color: c });
  const box = (w, h, d, c, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); root.add(m); return m; };
  // solid prop: world AABB collider + blocked cells so chickens route around it
  const solid = (hu, hv, y0, y1, cu, cv) => {
    const wx = CX + ux * cu + uz * cv, wz = CZ + uz * cu - ux * cv;
    const ca = Math.abs(Math.cos(root.rotation.y)), sa = Math.abs(Math.sin(root.rotation.y));
    const ex = ca * hv + sa * hu, ez = sa * hv + ca * hu;
    if (K.ctx.city && K.ctx.city.colliders) cols.push(K.ctx.city.colliders.add([wx - ex, y0, wz - ez], [wx + ex, y1, wz + ez], 'hinh_m03'));
    if (st.grid) for (let iz = Math.round(wz - ez - 0.45 - st.cz) + HALF; iz <= Math.round(wz + ez + 0.45 - st.cz) + HALF; iz++)
      for (let ix = Math.round(wx - ex - 0.45 - st.cx) + HALF; ix <= Math.round(wx + ex + 0.45 - st.cx) + HALF; ix++)
        if (ix >= 0 && iz >= 0 && ix < st.grid.n && iz < st.grid.n) st.grid.blocked[iz * st.grid.n + ix] = 1;
  };
  const decal = (w, d, t, x, z, y) => {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y || 0.015, z); root.add(m); return m;
  };
  // mossy garden wall closing the back of the frame
  box(5.6, 2.1, 0.3, 0xb7ae97, 0, 1.05, -2.6);
  const face = new T.Mesh(new T.PlaneGeometry(5.6, 2.1), new T.MeshLambertMaterial({ map: tWall }));
  face.position.set(0, 1.05, -2.44); root.add(face);
  box(5.8, 0.14, 0.44, 0x6d675f, 0, 2.17, -2.6);
  solid(0.15, 2.8, 0, 2.2, -2.6, 0);
  // bamboo coop with straw bed, slanted tin roof, dark doorway and the sign
  box(1.7, 0.45, 1.3, 0x8a5a33, -1.5, 0.22, -1.0);
  box(1.5, 0.18, 1.1, 0xd8b055, -1.5, 0.5, -1.0).material.map = tStraw;
  for (const [cx2, cz2] of [[-2.25, -1.6], [-0.75, -1.6], [-2.25, -0.4], [-0.75, -0.4]])
    box(0.09, 1.2, 0.09, 0xc89558, cx2, 0.6, cz2);
  const roof = box(1.95, 0.07, 1.55, 0x767d84, -1.5, 1.32, -1.0); roof.rotation.x = 0.12;
  const door = new T.Mesh(new T.PlaneGeometry(0.5, 0.62), M(0x241a12)); door.position.set(-1.5, 0.76, -0.34); root.add(door);
  const sign = new T.Mesh(new T.PlaneGeometry(0.86, 0.32), new T.MeshBasicMaterial({ map: tSign }));
  sign.position.set(-1.5, 1.16, -0.33); root.add(sign);
  const ramp = box(0.5, 0.06, 0.9, 0xa8713f, -1.5, 0.16, 0.05); ramp.rotation.x = 0.42;
  solid(0.9, 0.7, 0, 1.4, -1.0, -1.5);
  // straw heaps + the patch they sit on
  decal(2.8, 2.3, tStraw, -2.3, -0.1, 0.012).material.transparent = false;
  for (const [hx, hz, s] of [[-2.5, -0.2, 1], [-1.9, 0.5, 0.7]]) {
    const p = new T.Mesh(new T.SphereGeometry(0.7 * s, 8, 6), M(0xd8b055)); p.material.map = tStraw;
    p.scale.set(1, 0.55, 1); p.position.set(hx, 0.14, hz); root.add(p);
  }
  // feed trough with grain in it
  box(0.95, 0.22, 0.4, 0x7a4a26, -0.4, 0.11, 0.4);
  decal(0.85, 0.32, tGrain, -0.4, 0.4, 0.235);
  // empty bamboo cage (wireframe dome reads as woven bamboo)
  const cage = new T.Mesh(new T.SphereGeometry(0.5, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
    new T.MeshLambertMaterial({ color: 0xc89558, wireframe: true }));
  cage.position.set(1.6, 0.12, -1.6); root.add(cage);
  box(1.0, 0.12, 1.0, 0x8a5a33, 1.6, 0.06, -1.6);
  // two vegetable crates
  for (const [bx, bz] of [[2.0, 1.4], [2.6, 2.1]]) {
    box(1.1, 0.4, 0.75, 0x8a5a33, bx, 0.2, bz);
    for (const ox of [-0.25, 0.25]) {
      const leaf = new T.Mesh(new T.ConeGeometry(0.16, 0.34, 6), M(0x4a7a3a));
      leaf.position.set(bx + ox, 0.52, bz); root.add(leaf);
    }
  }
  // stone well: ring, water, two posts, beam, bucket
  const ring = new T.Mesh(new T.CylinderGeometry(0.55, 0.62, 0.5, 10), M(0x8f8a80));
  ring.position.set(-2.6, 0.25, 1.0); root.add(ring);
  const water = new T.Mesh(new T.CircleGeometry(0.45, 10), M(0x1d2a26));
  water.rotation.x = -Math.PI / 2; water.position.set(-2.6, 0.44, 1.0); root.add(water);
  for (const oz of [-0.55, 0.55]) box(0.09, 1.1, 0.09, 0x6b4526, -2.6, 0.8, 1.0 + oz);
  box(0.08, 0.08, 1.3, 0x6b4526, -2.6, 1.35, 1.0);
  solid(0.62, 0.62, 0, 1.4, 1.0, -2.6);
  // pennant string from the wall top to the coop roof — the set's moving part
  const flags = [];
  const FLAGC = [0xd23b3b, 0xf2b632, 0x3f7fbf, 0x4a7a3a, 0xe8e4d8];
  for (let i = 0; i < 3; i++) {
    const t = 0.2 + i * 0.3;
    const ax = -2.2 + 0.7 * t, az = -2.6 + 1.6 * t;
    const ay = 2.15 + (1.42 - 2.15) * t - Math.sin(t * Math.PI) * 0.18;
    const pivot = new T.Group(); pivot.position.set(ax, ay, az); pivot.userData.ph = i * 1.3;
    const fl = new T.Mesh(new T.PlaneGeometry(0.22, 0.3), new T.MeshLambertMaterial({ color: FLAGC[i % 5], side: T.DoubleSide }));
    fl.position.y = -0.16; pivot.add(fl); root.add(pivot); flags.push(pivot);
  }
  // smoking pot by the wall: three looping puffs (sprites, no real light)
  const pot = new T.Mesh(new T.CylinderGeometry(0.18, 0.22, 0.3, 8), M(0x555a5e));
  pot.position.set(2.4, 0.15, -2.2); root.add(pot);
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const sm = new T.Sprite(new T.SpriteMaterial({ map: tSmoke, transparent: true, opacity: 0.4, depthWrite: false }));
    sm.position.set(2.4, 0.6, -2.2); sm.userData.y = i / 3; root.add(sm); puffs.push(sm);
  }
  // grain scattered around the feeding corner
  decal(4.6, 3.4, tGrain, -0.6, -0.4, 0.015);
  st.setx = CX; st.setz = CZ;                               // studio cams frame the set with this
  K.addProp(root, CX, CZ);
  let t = 0;
  return {
    tick(h) {
      t += h;
      for (const f of flags) f.rotation.x = Math.sin(t * 2.2 + f.userData.ph) * 0.22;
      for (const p of puffs) {
        p.userData.y += h * 0.22;
        if (p.userData.y > 1) { p.userData.y = 0; }
        p.position.y = 0.5 + p.userData.y * 1.7;
        p.material.opacity = 0.42 * (1 - p.userData.y);
        const s = 0.45 + p.userData.y * 0.9; p.scale.set(s, s, 1);
      }
    },
    dispose() { if (K.ctx.city && K.ctx.city.colliders) for (const it of cols) K.ctx.city.colliders.remove(it); },
  };
}
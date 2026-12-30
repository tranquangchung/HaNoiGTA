// roi_nuoc.js: the water puppet stage on the lake (events.js decides when it plays).
// Everything is merged vertex-colour geometry with the light painted in, so the
// show reads at night without a single real lamp: about 14 draws, only while it plays.
const TAU = Math.PI * 2;

export function buildPuppetShow(THREE) {
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const ball = new THREE.SphereGeometry(1, 14, 10), cone = new THREE.ConeGeometry(1, 1, 16), rod = new THREE.CylinderGeometry(1, 1, 1, 10), box = new THREE.BoxGeometry(1, 1, 1), ring = new THREE.TorusGeometry(1, 0.18, 6, 18);
  const RED = 0xc8231a, GOLD = 0xf4bf2a, SKIN = 0xf0b48c, BLACK = 0x1b1512, WHITE = 0xfff6e6, GREEN = 0x2aa35a, BLUE = 0x2f74d0, PINK = 0xf07a9a, WOOD = 0x7a3b1c, STRAW = 0xe6c26a;
  function mesh(list) {                         // [geometry, colour, position, scale, rotation]
    const P = [], C = [];
    for (const [g0, c, p, s, r] of list) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone();
      m4.compose(new THREE.Vector3(...p), q.setFromEuler(eu.set(...(r || [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...(s || [1, 1, 1])));
      g.applyMatrix4(m4); col.setHex(c);
      const a = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < a.length; i += 3) {
        const l = Math.min(1.12, 0.62 + 0.24 * n[i + 1] + 0.3 * Math.max(0, n[i + 2]) + 0.08 * n[i]);
        P.push(a[i], a[i + 1], a[i + 2]); C.push(col.r * l, col.g * l, col.b * l);
      }
      g.dispose();
    }
    const o = new THREE.BufferGeometry();
    o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return new THREE.Mesh(o, mat);
  }
  const canvas = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  const stage = new THREE.Group(); stage.name = 'water-puppets';

  // ---------------- the water pavilion ----------------
  const roof = (w, d, h, y, z) => {             // four curved slopes with lifted corners
    const g = new THREE.BufferGeometry(), v = [], ix = [], N = 8;
    for (let i = 0; i <= N; i++) for (let k = 0; k < 16; k++) {
      const t = i / N, a = k / 16 * TAU, c = Math.cos(a), s = Math.sin(a), e = 1 / Math.max(Math.abs(c), Math.abs(s));
      const corner = Math.max(0, (e - 1) / 0.414) ** 3, r = 0.12 + 0.88 * t;
      v.push(c * e * r * w / 2, h * (1 - t) ** 1.7 + corner * t ** 4 * 0.75, s * e * r * d / 2);
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < 16; k++) { const a = i * 16 + k, b = i * 16 + (k + 1) % 16; ix.push(a, b, a + 16, b, b + 16, a + 16); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal; if (n.getY(20) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return [g, 0xa8401f, [0, y, z]];
  };
  const S = [[box, WOOD, [0, 0.12, -3], [10, 0.34, 5]], [box, GOLD, [0, 0.31, -0.48], [10, 0.08, 0.06]], roof(11.6, 7.4, 1.5, 3.75, -3), roof(6.6, 4.2, 1.5, 5.35, -3),
    [box, 0x8a2a18, [0, 5.0, -3], [5, 0.8, 2.8]], [box, RED, [0, 3.62, -0.7], [10, 0.32, 0.16]], [box, GOLD, [0, 3.44, -0.68], [10, 0.06, 0.18]], [ball, GOLD, [0, 7.0, -3], [0.2, 0.32, 0.2]]];
  for (const x of [-4.6, -1.7, 1.7, 4.6]) {
    S.push([rod, RED, [x, 1.95, -0.75], [0.15, 3.3, 0.15]], [rod, GOLD, [x, 0.5, -0.75], [0.19, 0.16, 0.19]], [rod, GOLD, [x, 3.3, -0.75], [0.19, 0.16, 0.19]], [rod, WOOD, [x, -0.6, -0.9], [0.12, 1.4, 0.12]]);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) S.push([box, i % 2 ? RED : GOLD, [s * 5.35, 1.2 + i * 0.55, -1.4], [0.05, 0.5, 0.7 - i * 0.12]], [rod, WOOD, [s * 5.35, 2, -1.76], [0.03, 4.2, 0.03]]);
  stage.add(mesh(S));
  // red blind the puppets come out of, painted clouds and a sun, and the sign above
  const blind = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.9), new THREE.MeshBasicMaterial({ map: canvas(1024, 330, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 330); gr.addColorStop(0, '#8e1410'); gr.addColorStop(1, '#d2391f'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 330);
    g.strokeStyle = 'rgba(60,4,4,.35)'; g.lineWidth = 2; for (let y = 5; y < 330; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
    g.fillStyle = '#f7c531'; g.beginPath(); g.arc(512, 130, 62, 0, TAU); g.fill(); g.fillStyle = '#d2391f'; g.beginPath(); g.arc(512, 130, 48, 0, TAU); g.fill(); g.fillStyle = '#f7c531'; g.beginPath(); g.arc(512, 130, 34, 0, TAU); g.fill();
    g.strokeStyle = '#f7c531'; g.lineWidth = 6; for (const x of [130, 300, 724, 894]) for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + k * 26 - 26, 180 + (k % 2) * -16, 24, Math.PI, TAU); g.stroke(); }
    g.fillStyle = '#f7c531'; for (let x = 8; x < 1024; x += 22) { g.beginPath(); g.moveTo(x, 306); g.lineTo(x + 14, 306); g.lineTo(x + 7, 330); g.fill(); }
  }) }));
  blind.position.set(0, 1.95, -0.95); stage.add(blind);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.72), new THREE.MeshBasicMaterial({ map: canvas(700, 114, (g) => {
    g.fillStyle = '#7c120e'; g.fillRect(0, 0, 700, 114); g.strokeStyle = '#f7c531'; g.lineWidth = 8; g.strokeRect(6, 6, 688, 102);
    g.fillStyle = '#ffd94f'; g.font = 'bold 66px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MÚA RỐI NƯỚC', 350, 60);
  }) }));
  sign.position.set(0, 4.12, 0.62); sign.rotation.x = -0.12; stage.add(sign);
  // lanterns along the eave
  const LN = []; for (let i = 0; i < 7; i++) { const x = -4.5 + i * 1.5; LN.push([ball, 0xff5a2a, [x, 3.1, -0.2], [0.2, 0.24, 0.2]], [rod, 0xffdc6a, [x, 3.34, -0.2], [0.1, 0.05, 0.1]], [rod, 0xffdc6a, [x, 2.86, -0.2], [0.1, 0.05, 0.1]], [cone, GOLD, [x, 2.7, -0.2], [0.05, 0.24, 0.05], [Math.PI, 0, 0]]); }
  const lanterns = mesh(LN); stage.add(lanterns);
  // lit pool in front of the stage: warm light on green water
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(17, 10), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvas(256, 160, (g) => {
    const gr = g.createRadialGradient(128, 45, 6, 128, 60, 128); gr.addColorStop(0, 'rgba(255,196,96,.85)'); gr.addColorStop(0.4, 'rgba(70,170,110,.6)'); gr.addColorStop(1, 'rgba(30,110,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 160); g.strokeStyle = 'rgba(255,240,190,.32)'; g.lineWidth = 1.5;
    for (let i = 0; i < 34; i++) { const x = (i * 71) % 230 + 8, y = (i * 37) % 130 + 10; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 9, y - 3, x + 18, y); g.stroke(); }
  }) }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.06, 3.6); pool.renderOrder = 3; stage.add(pool);

  // ---------------- the cast ----------------
  const face = (y, s) => [[ball, SKIN, [0, y, 0], 0.3 * s], [ball, BLACK, [-0.1 * s, y + 0.04, 0.27 * s], [0.03 * s, 0.045 * s, 0.03 * s]], [ball, BLACK, [0.1 * s, y + 0.04, 0.27 * s], [0.03 * s, 0.045 * s, 0.03 * s]],
    [ball, 0xe88a72, [-0.17 * s, y - 0.05, 0.22 * s], 0.055 * s], [ball, 0xe88a72, [0.17 * s, y - 0.05, 0.22 * s], 0.055 * s], [new THREE.TorusGeometry(0.1 * s, 0.022 * s, 5, 10, Math.PI), RED, [0, y - 0.06, 0.26 * s], 1, [0.2, 0, Math.PI]]];
  const teu = mesh([...face(1.42, 1.25), [ball, BLACK, [0, 1.78, -0.02], [0.13, 0.12, 0.13]], [ball, BLACK, [-0.33, 1.6, 0], 0.09], [ball, BLACK, [0.33, 1.6, 0], 0.09],
    [ball, SKIN, [0, 0.72, 0], [0.4, 0.46, 0.34]], [ball, BLACK, [0, 0.68, 0.335], 0.025], [box, RED, [0, 0.34, 0], [0.7, 0.3, 0.5]], [box, RED, [-0.29, 0.86, 0.1], [0.22, 0.52, 0.52], [0, 0, 0.12]], [box, RED, [0.29, 0.86, 0.1], [0.22, 0.52, 0.52], [0, 0, -0.12]], [rod, GOLD, [0, 0.5, 0], [0.4, 0.06, 0.34]],
    [rod, SKIN, [-0.52, 1.12, 0.08], [0.075, 0.5, 0.075], [0, 0, 0.9]], [ball, SKIN, [-0.74, 1.3, 0.08], 0.1], [rod, SKIN, [0.5, 0.86, 0.2], [0.075, 0.44, 0.075], [-0.9, 0, -0.7]], [ball, SKIN, [0.66, 0.96, 0.38], 0.1], [box, STRAW, [0.7, 1.12, 0.42], [0.3, 0.34, 0.03], [0, 0, 0.3]]]);
  const fairy = (robe) => mesh([...face(1.3, 0.85), [ball, BLACK, [0, 1.42, -0.06], [0.26, 0.24, 0.24]], [ring, GOLD, [0, 1.5, 0.02], [0.24, 0.24, 0.3], [1.35, 0, 0]], [cone, GOLD, [0, 1.7, 0.02], [0.06, 0.2, 0.06]],
    [cone, robe, [0, 0.45, 0], [0.42, 1.25, 0.36]], [rod, GOLD, [0, 0.78, 0], [0.17, 0.05, 0.15]], [cone, robe, [-0.36, 0.86, 0.08], [0.13, 0.56, 0.1], [0, 0, -1.9]], [cone, robe, [0.36, 0.86, 0.08], [0.13, 0.56, 0.1], [0, 0, 1.9]],
    [new THREE.CircleGeometry(0.3, 10, 0, Math.PI), PINK, [-0.66, 0.92, 0.12], 1, [0, 0, 0.5]], [new THREE.CircleGeometry(0.3, 10, 0, Math.PI), PINK, [0.66, 0.92, 0.12], 1, [0, 0, -0.5]]]);
  const farmer = mesh([[ball, 0x5a5350, [0, 0.42, 0.1], [0.42, 0.42, 0.85]], [ball, 0x5a5350, [0, 0.72, 0.98], [0.26, 0.26, 0.36]], [ball, 0x3a3432, [0, 0.64, 1.28], [0.16, 0.13, 0.1]], [ball, WHITE, [-0.15, 0.82, 1.2], 0.05], [ball, WHITE, [0.15, 0.82, 1.2], 0.05],
    [new THREE.TorusGeometry(0.34, 0.055, 6, 14, Math.PI * 0.9), 0xd8cbb0, [0, 1.0, 0.88], 1, [-0.5, 0, 0.16]], ...face(1.75, 0.8).map((a) => [a[0], a[1], [a[2][0], a[2][1], a[2][2] - 0.1], a[3], a[4]]), [cone, STRAW, [0, 2.03, -0.1], [0.42, 0.3, 0.42]], [ball, BLUE, [0, 1.2, -0.1], [0.26, 0.36, 0.22]], [rod, BLUE, [0.24, 1.32, 0.12], [0.06, 0.46, 0.06], [-1.1, 0, 0]], [rod, 0xb89a50, [0.24, 1.7, 0.4], [0.014, 1.0, 0.014], [0.5, 0, 0]]]);
  const cast = [{ g: teu, kind: 'teu' }, { g: fairy(PINK), kind: 'tien', i: 0 }, { g: fairy(0x3fb6c9), kind: 'tien', i: 1 }, { g: fairy(GOLD), kind: 'tien', i: 2 }, { g: farmer, kind: 'trau' }];
  for (const c of cast) stage.add(c.g);
  // golden dragon: a head and one instanced string of scaly links
  const dHead = mesh([[ball, GOLD, [0, 0, 0], [0.34, 0.3, 0.42]], [ball, GOLD, [0, -0.02, 0.4], [0.25, 0.15, 0.32]], [ball, RED, [0, -0.13, 0.38], [0.2, 0.07, 0.28]], [ball, WHITE, [-0.17, 0.17, 0.27], 0.1], [ball, WHITE, [0.17, 0.17, 0.27], 0.1], [ball, BLACK, [-0.18, 0.18, 0.36], 0.05], [ball, BLACK, [0.18, 0.18, 0.36], 0.05],
    [cone, WHITE, [-0.16, 0.42, -0.08], [0.05, 0.5, 0.05], [-0.7, 0, 0.3]], [cone, WHITE, [0.16, 0.42, -0.08], [0.05, 0.5, 0.05], [-0.7, 0, -0.3]], [ball, GREEN, [-0.12, 0.08, 0.68], 0.05], [ball, GREEN, [0.12, 0.08, 0.68], 0.05],
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => [cone, i % 2 ? RED : GREEN, [Math.sin((i - 3) * 0.5) * 0.36, Math.cos((i - 3) * 0.5) * 0.32, -0.26], [0.09, 0.42, 0.06], [-1.0, 0, -(i - 3) * 0.5]])]);
  const link = mesh([[ball, GOLD, [0, 0, 0], [0.27, 0.25, 0.36]], [ball, 0xe0661c, [0, -0.1, 0], [0.22, 0.17, 0.27]], [cone, GREEN, [0, 0.3, -0.05], [0.07, 0.3, 0.17], [-0.35, 0, 0]]]);
  const NB = 24, body = new THREE.InstancedMesh(link.geometry, mat, NB); body.frustumCulled = false; stage.add(dHead, body);
  // spray from the dragon's mouth, and rings spreading round every puppet
  const NS = 44, spray = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 5, 4), new THREE.MeshBasicMaterial({ color: 0xd8f6ff }), NS); spray.frustumCulled = false; stage.add(spray);
  const rg = new THREE.RingGeometry(0.86, 1, 28); rg.rotateX(-Math.PI / 2);
  const rings = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({ color: 0xe8fff0, transparent: true, opacity: 0.32, depthWrite: false }), 12); rings.frustumCulled = false; rings.renderOrder = 4; stage.add(rings);

  const v = new THREE.Vector3(), sc = new THREE.Vector3(), a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: 0 };
  const path = (t, o) => { o.x = Math.sin(t * 0.55) * 4.6; o.z = 4.5 + Math.sin(t * 1.1) * 1.7; o.y = 0.2 + 0.34 * Math.sin(t * 2.7); return o; };
  function anim(t) {
    lanterns.position.x = 0.04 * Math.sin(t * 1.4);
    let ri = 0;
    const ripple = (x, z, r) => { for (let k = 0; k < 2; k++) { const f = (t * 0.6 + k * 0.5 + x) % 1; const e = f < 0 ? f + 1 : f; rings.setMatrixAt(ri++, m4.compose(v.set(x, 0.09, z), q.identity(), sc.setScalar(r * (0.5 + e * 1.1)))); } };
    for (const c of cast) {
      const g = c.g;
      if (c.kind === 'teu') { g.position.set(3.1 + 0.35 * Math.sin(t * 0.7), -0.12 + 0.08 * Math.abs(Math.sin(t * 5)), 1.5); g.rotation.set(0.12 * Math.sin(t * 2.5), -0.35 + 0.5 * Math.sin(t * 1.2), 0.16 * Math.sin(t * 5)); }
      else if (c.kind === 'tien') { const k = t * 0.5 + c.i * TAU / 3; g.position.set(-0.4 + Math.cos(k) * 1.35, -0.1 + 0.05 * Math.sin(t * 3 + c.i), 1.75 + Math.sin(k) * 0.75); g.rotation.set(0, 0.5 * Math.sin(t * 1.3 + c.i), 0.14 * Math.sin(t * 2.2 + c.i)); }
      else { const k = Math.sin(t * 0.32); g.position.set(-3.7 + k * 0.9, -0.16 + 0.05 * Math.sin(t * 2.4), 1.9 + 0.3 * Math.cos(t * 0.64)); g.rotation.set(0.06 * Math.sin(t * 2.4), 0.7 + 0.3 * k, 0); }
      ripple(g.position.x, g.position.z, 0.62);
    }
    const at = (o) => path(t - o, a);
    at(0); path(t - 0.12, b); const hy = Math.atan2(a.x - b.x, a.z - b.z);
    dHead.position.set(a.x, a.y + 0.22, a.z); dHead.rotation.set(-0.35 * Math.cos(t * 2.7), hy, 0, 'YXZ'); ripple(a.x, a.z, 0.7);
    const hx = a.x + Math.sin(hy) * 0.75, hz = a.z + Math.cos(hy) * 0.75, h0 = a.y + 0.18;
    for (let i = 0; i < NB; i++) {
      at(0.1 + i * 0.085); path(t - 0.2 - i * 0.085, b); const s = 1 - (i / NB) ** 2 * 0.72;
      body.setMatrixAt(i, m4.compose(v.set(a.x, a.y, a.z), q.setFromEuler(eu.set(0, Math.atan2(a.x - b.x, a.z - b.z), 0)), sc.setScalar(s)));
    }
    body.instanceMatrix.needsUpdate = true;
    const on = Math.sin(t * 0.9) > -0.1;
    for (let i = 0; i < NS; i++) {
      const f = (t * 1.25 + i / NS) % 1, w = ((i * 7) % 11 / 11 - 0.5) * 0.5, d = f * 2.6;
      spray.setMatrixAt(i, m4.compose(v.set(hx + Math.sin(hy + w) * d, h0 + f * 1.9 - f * f * 2.5, hz + Math.cos(hy + w) * d), q.identity(), sc.setScalar(on ? 1.2 - f * 0.6 : 0)));
    }
    spray.instanceMatrix.needsUpdate = true; rings.instanceMatrix.needsUpdate = true;
  }
  return { stage, anim };
}

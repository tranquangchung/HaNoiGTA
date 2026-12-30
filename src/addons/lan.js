// lan.js: the lion of the Mid-Autumn parade, plus Ong Dia and the drum.
// Everything is generated here. The head, jaw, legs, Ong Dia and drum are merged
// vertex-colour meshes (one draw each); the body is one cloth that follows the
// path of the head, so it bends round corners and ripples while the two dancers run.
const TAU = Math.PI * 2;

export function buildLion(THREE, bag) {
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
  const RED = 0xd8281c, GOLD = 0xf6c324, WHITE = 0xfffaf0, BLACK = 0x14100e, GREEN = 0x1f9d57, PINK = 0xf3b094, MOUTH = 0x7a1010, ORANGE = 0xff7a1a;

  // merge a list of [geometry, colour, position, rotation, scale] into one mesh
  function merge(list) {
    const P = [], N = [], C = [];
    for (const [g0, c, p, r, s] of list) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone();
      const k = s === undefined ? [1, 1, 1] : typeof s === 'number' ? [s, s, s] : s;
      m4.compose(new THREE.Vector3(...(p || [0, 0, 0])), q.setFromEuler(eu.set(...(r || [0, 0, 0]))), new THREE.Vector3(...k));
      g.applyMatrix4(m4);
      col.setHex(c);
      const n = g.attributes.position.count;
      for (let i = 0; i < n * 3; i++) { P.push(g.attributes.position.array[i]); N.push(g.attributes.normal.array[i]); }
      for (let i = 0; i < n; i++) C.push(col.r, col.g, col.b);
      g.dispose();
    }
    const o = bag.geo(new THREE.BufferGeometry());
    o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return o;
  }
  const paint = bag.mat(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a0a04, side: THREE.DoubleSide }));
  const ball = new THREE.SphereGeometry(1, 18, 12), small = new THREE.SphereGeometry(1, 9, 7), tuft = new THREE.ConeGeometry(1, 1, 5);
  const ring = new THREE.TorusGeometry(1, 0.2, 6, 18), rod = new THREE.CylinderGeometry(1, 1, 1, 8);
  tuft.translate(0, 0.5, 0);

  // ---------------- head (looks along +z, about 1.2 m wide) ----------------
  const H = [];
  const skull = new THREE.SphereGeometry(1, 22, 14, 0, TAU, 0, Math.PI * 0.6);
  H.push([skull, RED, [0, 0, 0], [0.12, 0, 0], [0.62, 0.62, 0.58]]);
  H.push([ball, RED, [0, -0.08, 0.42], [0, 0, 0], [0.46, 0.2, 0.32]]);                      // upper lip
  H.push([ball, MOUTH, [0, -0.2, 0.3], [0, 0, 0], [0.42, 0.14, 0.34]]);
  H.push([ring, GOLD, [0, -0.13, 0.42], [Math.PI / 2, 0, 0], [0.45, 0.31, 0.22]]);
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.1; H.push([small, WHITE, [Math.sin(a) * 0.4, -0.23, 0.42 + Math.cos(a) * 0.28], [0, 0, 0], [0.045, 0.06, 0.04]]); }
  H.push([small, GREEN, [0, 0.07, 0.74], [0, 0, 0], [0.13, 0.09, 0.1]]);                       // nose
  for (const s of [-1, 1]) {
    H.push([small, GREEN, [s * 0.11, 0.04, 0.72], [0, 0, 0], 0.065]);
    H.push([ball, GOLD, [s * 0.27, 0.23, 0.42], [0, 0, 0], [0.19, 0.19, 0.12]]);
    H.push([ball, WHITE, [s * 0.27, 0.23, 0.46], [0, 0, 0], [0.155, 0.155, 0.12]]);
    H.push([small, BLACK, [s * 0.26, 0.21, 0.565], [0, 0, 0], [0.075, 0.085, 0.035]]);
    H.push([small, WHITE, [s * 0.235, 0.25, 0.595], [0, 0, 0], 0.022]);
    for (let i = 0; i < 6; i++) H.push([tuft, WHITE, [s * (0.1 + i * 0.065), 0.4 + Math.sin(i / 5 * Math.PI) * 0.06, 0.43 - i * 0.015], [0.9, 0, -s * (0.1 + i * 0.16)], [0.05, 0.2, 0.05]]);
    H.push([ball, GOLD, [s * 0.47, -0.02, 0.3], [0, s * 0.8, 0], [0.13, 0.13, 0.05]]);          // cheek swirl
    H.push([ball, RED, [s * 0.485, -0.02, 0.325], [0, s * 0.8, 0], [0.08, 0.08, 0.05]]);
    H.push([small, GOLD, [s * 0.5, -0.02, 0.345], [0, 0, 0], 0.04]);
    H.push([tuft, GOLD, [s * 0.48, 0.32, -0.02], [-0.25, 0, -s * 1.0], [0.15, 0.36, 0.07]]);     // ears
    H.push([tuft, PINK, [s * 0.5, 0.33, 0.03], [-0.25, 0, -s * 1.0], [0.09, 0.27, 0.05]]);
    H.push([rod, GOLD, [s * 0.2, 0.68, 0.22], [0.3, 0, -s * 0.35], [0.012, 0.22, 0.012]]);       // pompoms on wires
    H.push([small, ORANGE, [s * 0.24, 0.8, 0.26], [0, 0, 0], 0.07]);
  }
  H.push([tuft, GOLD, [0, 0.52, 0.12], [-0.35, 0, 0], [0.1, 0.34, 0.1]], [small, RED, [0, 0.83, 0.01], [0, 0, 0], 0.055]);   // horn
  H.push([rod, GOLD, [0, 0.46, 0.4], [0.95, 0, 0], [0.11, 0.03, 0.11]], [rod, 0xbfe6ff, [0, 0.475, 0.41], [0.95, 0, 0], [0.08, 0.03, 0.08]]);   // mirror
  for (let i = 0; i < 26; i++) {                                                             // white mane round the back of the face
    const a = -0.5 + (i / 25) * (Math.PI + 1);
    H.push([tuft, i % 3 ? WHITE : GOLD, [Math.cos(a) * 0.58, Math.sin(a) * 0.56, -0.02 - (i % 2) * 0.09], [-0.9, 0, a - Math.PI / 2], [0.075, 0.27, 0.075]]);
  }
  for (let i = 0; i < 5; i++) H.push([tuft, i % 2 ? GOLD : GREEN, [0, 0.56 - i * 0.07, -0.12 - i * 0.12], [-0.7 - i * 0.12, 0, 0], [0.07, 0.24, 0.12]]);
  const head = new THREE.Group();
  head.add(new THREE.Mesh(merge(H), paint));

  // jaw: swings on a hinge at the back of the mouth, with the beard on it
  const J = [[ball, RED, [0, -0.02, 0.3], [0, 0, 0], [0.42, 0.11, 0.34]], [ball, MOUTH, [0, 0.03, 0.3], [0, 0, 0], [0.37, 0.09, 0.3]],
    [ball, 0xff6a6a, [0, 0.09, 0.36], [0.1, 0, 0], [0.17, 0.05, 0.26]]];
  for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 2.6; J.push([tuft, i % 3 === 1 ? GOLD : WHITE, [Math.sin(a) * 0.4, -0.04, 0.3 + Math.cos(a) * 0.32], [Math.PI - 0.35 * Math.cos(a), 0, 0.3 * Math.sin(a)], [0.06, 0.24 + 0.12 * Math.cos(a), 0.05]]); }
  const jaw = new THREE.Mesh(merge(J), paint);
  jaw.position.set(0, -0.3, 0.05); head.add(jaw);

  // ---------------- body: a cloth over two dancers ----------------
  const NL = 26, NC = 12, LEN = 3.1;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#d42a1c'; g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 9; y++) for (let x = -1; x < 5; x++) {                                   // gold-edged scales
    const X = x * 32 + (y % 2) * 16, Y = y * 30;
    g.beginPath(); g.arc(X + 16, Y, 17, 0, Math.PI); g.fillStyle = y % 3 === 1 ? '#f08a1e' : '#c81f16'; g.fill();
    g.strokeStyle = '#f7cf3a'; g.lineWidth = 3; g.stroke();
  }
  const tex = bag.tex ? bag.tex(new THREE.CanvasTexture(cv)) : new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  // columns 0 and NC are the fringe, coloured by vertex; the scales sit in between
  const V = (NL + 1) * (NC + 1), pos = new Float32Array(V * 3), uv = new Float32Array(V * 2), vc = new Float32Array(V * 3), ix = [];
  for (let i = 0; i <= NL; i++) for (let j = 0; j <= NC; j++) {
    const n = i * (NC + 1) + j;
    uv[n * 2] = i / NL * 6; uv[n * 2 + 1] = j / NC * 1.5;
    const edge = j === 0 || j === NC, spine = j === NC / 2;
    col.setHex(edge ? 0xffffff : spine ? 0xffe9a0 : 0xffffff); vc.set([col.r, col.g, col.b], n * 3);
    if (i < NL && j < NC) ix.push(n, n + 1, n + NC + 1, n + 1, n + NC + 2, n + NC + 1);
  }
  const bodyG = bag.geo(new THREE.BufferGeometry());
  bodyG.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  bodyG.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  bodyG.setAttribute('color', new THREE.BufferAttribute(vc, 3));
  bodyG.setIndex(ix);
  const body = new THREE.Mesh(bodyG, bag.mat(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, emissive: 0x220600 })));
  body.frustumCulled = false;
  // tufts: white fringe down both hems, a gold and green crest along the spine, a tail
  const NT = NL * 2 + NL + 7;
  const tg = tuft.clone(); bag.geo(tg);
  const fr = new THREE.InstancedMesh(tg, bag.mat(new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x181410 })), NT);
  fr.frustumCulled = false;
  for (let i = 0; i < NT; i++) fr.setColorAt(i, col.setHex(i < NL * 2 ? (i % 4 < 2 ? WHITE : GOLD) : i < NL * 3 ? (i % 2 ? GOLD : GREEN) : i % 2 ? WHITE : GOLD));

  // ---------------- legs: fluffy trousers, white cuffs, shoes ----------------
  const L = [[new THREE.CylinderGeometry(0.15, 0.13, 0.62, 10), RED, [0, -0.36, 0]], [ball, GOLD, [0, -0.3, 0], [0, 0, 0], [0.17, 0.06, 0.17]],
    [ball, WHITE, [0, -0.62, 0], [0, 0, 0], [0.18, 0.09, 0.18]], [ball, BLACK, [0, -0.77, 0.06], [0, 0, 0], [0.09, 0.07, 0.17]]];
  for (let i = 0; i < 9; i++) L.push([tuft, WHITE, [Math.cos(i / 9 * TAU) * 0.13, -0.58, Math.sin(i / 9 * TAU) * 0.13], [Math.PI, 0, 0], [0.045, 0.19, 0.045]]);
  const legs = new THREE.InstancedMesh(merge(L), paint, 4); legs.frustumCulled = false;

  const lion = new THREE.Group(); lion.name = 'lan'; lion.add(head, body, fr, legs);

  // ---------------- Ong Dia: laughing mask, round belly, palm-leaf fan ----------------
  const O = [[new THREE.LatheGeometry([[0.02, 0.1], [0.3, 0.12], [0.36, 0.45], [0.4, 0.72], [0.33, 1.02], [0.17, 1.25], [0.02, 1.28]].map((p) => new THREE.Vector2(p[0], p[1])), 16), GOLD],
    [ring, RED, [0, 0.8, 0], [Math.PI / 2, 0, 0], [0.35, 0.35, 0.3]], [ball, PINK, [0, 1.55, 0], [0, 0, 0], [0.34, 0.33, 0.31]],
    [ball, 0xf08a72, [-0.17, 1.47, 0.22], [0, 0, 0], [0.08, 0.06, 0.05]], [ball, 0xf08a72, [0.17, 1.47, 0.22], [0, 0, 0], [0.08, 0.06, 0.05]],
    [small, PINK, [0, 1.53, 0.31], [0, 0, 0], [0.055, 0.045, 0.05]], [small, BLACK, [0, 1.86, -0.02], [0, 0, 0], 0.075],
    [new THREE.TorusGeometry(0.15, 0.028, 6, 14, Math.PI * 0.8), 0xb01818, [0, 1.48, 0.27], [0.25, 0, Math.PI * 1.1]]];
  for (const s of [-1, 1]) {
    O.push([new THREE.TorusGeometry(0.055, 0.014, 5, 10, Math.PI), BLACK, [s * 0.12, 1.59, 0.29], [0, s * 0.35, 0]]);
    O.push([small, PINK, [s * 0.34, 1.55, 0], [0, 0, 0], [0.05, 0.1, 0.07]], [ball, 0x2b2b33, [s * 0.14, 0.07, 0.05], [0, 0, 0], [0.09, 0.07, 0.15]]);
    O.push([rod, GOLD, [s * 0.42, 1.02, 0.1], [-0.5, 0, s * 0.9], [0.075, 0.42, 0.075]], [small, PINK, [s * 0.6, 0.92, 0.22], [0, 0, 0], 0.075]);
  }
  const ongDia = new THREE.Group(); ongDia.add(new THREE.Mesh(merge(O), paint));
  const fan = new THREE.Mesh(merge([[ball, 0xe8d29a, [0, 0.3, 0], [0, 0, 0], [0.22, 0.2, 0.015]], [rod, 0x8a5a2c, [0, 0.03, 0], [0, 0, 0], [0.016, 0.3, 0.016]], [ring, RED, [0, 0.3, 0], [0, 0, 0], [0.2, 0.18, 0.1]]]), paint);
  fan.position.set(0.62, 0.95, 0.26); ongDia.add(fan);

  // ---------------- drum on its cart ----------------
  const D = [[new THREE.LatheGeometry([[0.36, -0.3], [0.45, -0.12], [0.47, 0], [0.45, 0.12], [0.36, 0.3]].map((p) => new THREE.Vector2(p[0], p[1])), 20), RED, [0, 1.05, 0]],
    [rod, 0xf3e3bd, [0, 1.35, 0], [0, 0, 0], [0.355, 0.02, 0.355]], [ring, GOLD, [0, 1.33, 0], [Math.PI / 2, 0, 0], [0.36, 0.36, 0.16]], [ring, GOLD, [0, 0.77, 0], [Math.PI / 2, 0, 0], [0.36, 0.36, 0.16]],
    [new THREE.BoxGeometry(0.8, 0.07, 0.95), 0x7a4522, [0, 0.62, 0]], [rod, 0x7a4522, [-0.32, 0.75, -0.78], [1.15, 0, 0], [0.025, 0.8, 0.025]], [rod, 0x7a4522, [0.32, 0.75, -0.78], [1.15, 0, 0], [0.025, 0.8, 0.025]]];
  for (let i = 0; i < 16; i++) D.push([small, GOLD, [Math.cos(i / 16 * TAU) * 0.4, 1.27, Math.sin(i / 16 * TAU) * 0.4], [0, 0, 0], 0.025]);
  for (const s of [-1, 1]) D.push([new THREE.TorusGeometry(0.27, 0.035, 6, 18), 0x26262c, [s * 0.45, 0.3, 0], [0, Math.PI / 2, 0]], [rod, 0x9a9aa2, [s * 0.45, 0.3, 0], [0, 0, 0], [0.015, 0.52, 0.015]], [rod, 0x9a9aa2, [s * 0.45, 0.3, 0], [Math.PI / 2, 0, 0], [0.015, 0.52, 0.015]]);
  const drum = new THREE.Group(); drum.add(new THREE.Mesh(merge(D), paint));
  for (const x of [ball, small, tuft, ring, rod, skull]) x.dispose();

  const a0 = { x: 0, z: 0, h: 0 }, v3 = new THREE.Vector3(), sc = new THREE.Vector3(), W = 0.46;
  // t = clock, s = metres walked, at(s, out) = the route
  function pose(t, s, at) {
    const cyc = t % 9, rear = cyc > 6.6 && cyc < 8.4 ? Math.sin((cyc - 6.6) / 1.8 * Math.PI) : 0;      // stands up every 9 s
    const step = t * 6.2, sway = Math.sin(t * 1.9) * (1 - rear);
    at(s, a0);
    const hx = Math.cos(a0.h), hz = -Math.sin(a0.h);
    const hy = 1.28 + 0.07 * Math.sin(step) + rear * 0.85 - 0.22 * Math.max(0, Math.sin(t * 0.7)) * (1 - rear);
    head.position.set(a0.x + hx * sway * 0.22, hy, a0.z + hz * sway * 0.22);
    head.rotation.set(0.1 + 0.14 * Math.sin(t * 3.1) - rear * 0.35, a0.h + 0.42 * sway, 0.2 * Math.sin(t * 2.6), 'YXZ');
    jaw.rotation.x = 0.12 + 0.4 * Math.max(0, Math.sin(t * 7.5)) * (Math.sin(t * 0.9) > -0.2 ? 1 : 0.2);
    let f = 0;
    for (let i = 0; i <= NL; i++) {
      const k = i / NL, near = Math.max(0, 1 - k * 2.2);
      at(s - 0.18 - k * LEN, a0);
      const cx = Math.cos(a0.h), cz = -Math.sin(a0.h), fx = Math.sin(a0.h), fz = Math.cos(a0.h);
      const side = sway * 0.22 * near + 0.13 * Math.sin(t * 3 - k * 5) * k;
      const top = 1.36 + 0.06 * Math.sin(step - k * 6) - 0.1 * Math.sin(k * Math.PI) + rear * 0.75 * near + (k > 0.9 ? -(k - 0.9) * 2.5 : 0);
      const wide = W * (k < 0.08 ? 0.8 + k * 2.5 : k > 0.9 ? 1 - (k - 0.9) * 4 : 1);
      for (let j = 0; j <= NC; j++) {
        const u = j / NC * 2 - 1, a = u * 1.5, n = (i * (NC + 1) + j) * 3;
        const drop = 1 - Math.cos(a), rip = Math.abs(u) > 0.6 ? 0.045 * Math.sin(step + i * 1.3 + (u > 0 ? 2 : 0)) : 0;
        const w = Math.sin(a) * wide + side + Math.sign(u) * rip;
        pos[n] = a0.x + cx * w; pos[n + 1] = top - drop * 0.68; pos[n + 2] = a0.z + cz * w;
        if (i < NL && (j === 0 || j === NC || j === NC / 2)) {
          const spine = j === NC / 2;
          v3.set(pos[n] - fx * 0.04, pos[n + 1] + (spine ? -0.03 : 0.05), pos[n + 2] - fz * 0.04);
          if (spine) q.setFromEuler(eu.set(-0.75, a0.h, 0, 'YXZ')); else q.setFromEuler(eu.set(Math.PI + 0.12 * Math.sin(step + i), a0.h, 0, 'YXZ'));
          fr.setMatrixAt(spine ? NL * 2 + i : f++, m4.compose(v3, q, spine ? sc.set(0.05, 0.2, 0.09) : sc.set(0.075, 0.24, 0.05)));
        }
      }
      if (i === NL) for (let j = 0; j < 7; j++) {                                              // tail
        v3.set(a0.x + cx * side, top - 0.12, a0.z + cz * side);
        q.setFromEuler(eu.set(-1.0 - (j % 3) * 0.25 + 0.2 * Math.sin(step), a0.h + (j - 3) * 0.16 + 0.4 * Math.sin(t * 8), 0, 'YXZ'));
        fr.setMatrixAt(NL * 3 + j, m4.compose(v3, q, sc.set(0.07, 0.5, 0.07)));
      }
    }
    bodyG.attributes.position.needsUpdate = true; bodyG.computeVertexNormals();
    fr.instanceMatrix.needsUpdate = true;
    for (let k = 0; k < 4; k++) {
      const front = k < 2, sd = k % 2 ? 1 : -1, ph = step + (k % 2) * Math.PI + (front ? 0 : 1.1);
      at(s - (front ? 0.3 + rear * 0.9 : 2.5), a0);
      const lift = Math.max(0, Math.sin(ph)) * 0.16, up = front ? rear * 0.5 : 0;
      v3.set(a0.x + Math.cos(a0.h) * sd * 0.2 + Math.sin(a0.h) * Math.cos(ph) * 0.12, 0.84 + lift + up, a0.z - Math.sin(a0.h) * sd * 0.2 + Math.cos(a0.h) * Math.cos(ph) * 0.12);
      q.setFromEuler(eu.set(-0.35 * Math.cos(ph) - up * 0.8, a0.h, 0, 'YXZ'));
      legs.setMatrixAt(k, m4.compose(v3, q, sc.set(1, 1, 1)));
    }
    legs.instanceMatrix.needsUpdate = true;
    ongDia.rotation.z = 0.12 * Math.sin(t * 4);
    fan.rotation.z = -0.3 + 0.55 * Math.sin(t * 6);
  }
  return { lion, ongDia, drum, pose, head };
}

// hinh_m37.js — ch8m37 "Flycam dây điện": props for the new story (a bird stole the wig).
// The fat wig-thief bird, the glossy black gel wig, the drone's grab hook, Phú Đào's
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
function sm(K, col, phong) {
  const key = col + (phong ? 'p' : '');
  if (!MC[key]) MC[key] = phong
    ? new K.THREE.MeshPhongMaterial({ color: col, shininess: 90, specular: 0x9a9ab8 })
    : new K.THREE.MeshLambertMaterial({ color: col });
  return MC[key];
}

// ---------------------------------------------------------------- the wig-thief bird (faces +x, origin at body centre)
export function chim(K) {
  const t = K.THREE, G = sg(K), g = new t.Group();
  const put = (geo, col, x, y, z, sx, sy, sz) => {
    const m = new t.Mesh(geo, sm(K, col));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m;
  };
  put(G.s, 0xa8845c, 0, 0, 0, 0.36, 0.30, 0.30);                       // fat round body
  const head = new t.Group(); head.position.set(0.30, 0.26, 0); g.add(head);
  const hp = (geo, col, x, y, z, sx, sy, sz) => {
    const m = new t.Mesh(geo, sm(K, col)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); head.add(m); return m;
  };
  hp(G.s, 0xb5926a, 0, 0, 0, 0.155, 0.15, 0.145);                      // head
  hp(G.sh, 0x101014, 0.095, 0.045, 0.075, 0.03, 0.03, 0.03);           // eyes
  hp(G.sh, 0x101014, 0.095, 0.045, -0.075, 0.03, 0.03, 0.03);
  hp(G.beak, 0xe8a33c, 0.175, -0.01, 0, 0.05, 0.14, 0.05);             // beak
  hp(G.beak, 0x14141c, 0.01, 0.17, 0, 0.028, 0.085, 0.028);            // stubborn black tuft
  const wing = (sd) => {                                               // sd: +1 left, -1 right
    const w = new t.Group(); w.position.set(-0.02, 0.12, sd * 0.26);
    const m = new t.Mesh(G.b, sm(K, 0x8f7048));
    m.scale.set(0.30, 0.045, 0.19); m.position.set(-0.04, 0, sd * 0.09); w.add(m);
    g.add(w); return w;
  };
  const wingL = wing(1), wingR = wing(-1);
  put(G.b, 0x8f7048, -0.34, 0.10, 0, 0.20, 0.035, 0.14).rotation.z = 0.35;   // tail
  put(G.c, 0xe8a33c, 0.02, -0.31, 0.07, 0.022, 0.12, 0.022);           // legs gripping the wig
  put(G.c, 0xe8a33c, 0.02, -0.31, -0.07, 0.022, 0.12, 0.022);
  // the stolen wig: glossy black, gel-shined, clamped under the bird
  const wig = new t.Group(); wig.position.set(0.02, -0.44, 0); g.add(wig);
  const wp = (geo, col, x, y, z, sx, sy, sz) => {
    const m = new t.Mesh(geo, sm(K, col, true)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); wig.add(m); return m;
  };
  wp(G.s, 0x14141c, 0, 0, 0, 0.23, 0.155, 0.20);                       // glossy dome
  wp(G.s, 0x14141c, 0.17, -0.03, 0, 0.095, 0.115, 0.095);              // sideburn locks
  wp(G.s, 0x14141c, -0.17, -0.03, 0, 0.095, 0.115, 0.095);
  const shine = new t.Mesh(G.b, new t.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4 }));
  shine.scale.set(0.15, 0.018, 0.05); shine.position.set(0.04, 0.10, 0.09); shine.rotation.z = -0.3;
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

// ---------------------------------------------------------------- headgear for Phú Đào (metres, origin at the skull top)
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
// src/addons/biker.js — seat a spawned 'drive' rider on a scooter GLB.
import { spokeWheelGeo } from '../core/32_vehicles.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Copy of the seatRider / aimArmsAtBars pair used by world/37_scootfleet.js
// (not exported there), shared by addons/nails.js and addons/dogthief.js so
// their scatterer/thief riders sit on the saddle with hands on the grips
// instead of floating over the old box scooter (code155 VIEC #3).
// Rider arms: frozen clip + two-bone IK onto the grips (see 37_scootfleet).
const GRIP_X = 0.27, GRIP_Y = 0.06, GRIP_Z = -0.07;   // the grip ends sit wide of, above and behind the bar centre
function aimArmsAtBars(THREE, g, c) {
  const bars = g.userData.bars;
  if (!bars) return;
  // code155 r2: AnimationAction has .time but NO .duration — the old
  // 0.3*action.duration was NaN, poisoning mixer time and the arm IK below.
  if (c.action) { c.update(0.3 * c.action.getClip().duration); c.action.paused = true; }
  g.updateMatrixWorld(true);
  const wpos = (o) => o.getWorldPosition(new THREE.Vector3());
  // rotate a bone in its parent frame so its world aim maps from -> to
  const rotWorld = (bone, from, to) => {
    bone.updateWorldMatrix(true, false);
    const Pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    const rd = new THREE.Quaternion().setFromUnitVectors(from, to);
    bone.quaternion.premultiply(Pw.clone().invert().multiply(rd).multiply(Pw));
    bone.updateWorldMatrix(true, false);
  };
  for (const s of ['L', 'R']) {
    const ua = c.group.getObjectByName('UpperArm' + s);
    const la = c.group.getObjectByName('LowerArm' + s);
    const hd = c.group.getObjectByName('Hand' + s);
    if (!ua || !la || !hd) continue;
    const S = wpos(ua), E0 = wpos(la), H0 = wpos(hd);
    // the rig faces +z, so its LEFT arm is at +x: take the side from the shoulder
    // itself (fixed signs sent each hand to the far grip = crossed arms)
    const side = g.worldToLocal(S.clone()).x >= 0 ? 1 : -1;
    const T = g.localToWorld(new THREE.Vector3(
      side * GRIP_X, bars.y + GRIP_Y, bars.z + GRIP_Z));
    // a police bike pops in at scale 0.01: fixed 1 mm margins then ate a fifth of
    // the arm, so the elbows folded and both hands met in the middle
    const L1 = S.distanceTo(E0), L2 = E0.distanceTo(H0);
    const d = Math.min(Math.max(S.distanceTo(T), Math.abs(L1 - L2) * 1.005),
      (L1 + L2) * 0.995);
    const dir = T.clone().sub(S).normalize();
    // elbow pole: out to the side and slightly back so elbows read natural
    const pole = g.localToWorld(new THREE.Vector3(
      side * 0.8, -0.25, -0.75))
      .sub(g.getWorldPosition(new THREE.Vector3())).normalize();
    const perp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
    if (perp.lengthSq() < 1e-6) perp.set(0, 0, 1).sub(dir.clone().multiplyScalar(dir.z));
    perp.normalize();
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
    const E = S.clone().addScaledVector(dir, a).addScaledVector(perp, h);
    rotWorld(ua, E0.clone().sub(S).normalize(), E.clone().sub(S).normalize());
    rotWorld(la, wpos(hd).sub(wpos(la)).normalize(), T.clone().sub(wpos(la)).normalize());
    c.group.userData.aimErr = +wpos(hd).distanceTo(T).toFixed(3);
  }
  c.group.updateMatrixWorld(true);
}

// Seat a spawned rider on g's current seat/bars; call again after a GLB swap
// moves seat/bars (frozen clip FIRST — the mixer rewrites bone positions).
export function seatRider(THREE, g, c) {
  if (!c || !c.group) return false;
  const seat = g.userData && g.userData.seat;
  if (!seat) return false;
  if (c.action) { c.update(0.3 * c.action.getClip().duration); c.action.paused = true; }
  c.group.rotation.x = 0.15;
  // code155 r2: the frozen car-clip torso sits bolt upright, which put the
  // grips ~0.28 m out of arm reach (aimErr). Pitch the spine chain forward so
  // the hands can actually wrap the bars.
  for (const [n, a] of [['Abdomen', 0.30], ['Torso', 0.24], ['Chest', 0.14]]) {
    const b = c.group.getObjectByName(n);
    if (b) b.rotateX(a);
  }
  // Put the HIPS on the saddle, measured in the bike's own frame: a chaser is
  // spawned at scale 0.01 and pops in, so world heights are ~0 at that moment
  // and the rider ended up a metre above the bike (owner report 29/12).
  const at = (n) => { const o = c.group.getObjectByName(n); return o && g.worldToLocal(o.getWorldPosition(new THREE.Vector3())); };
  const bars = g.userData.bars, tilt = 0.15;
  let lean = tilt;
  // lean from the hips until the arms reach the grips
  for (; ; lean += 0.05) {
    c.group.rotation.x = lean;
    c.group.position.set(0, 0, 0);
    g.updateMatrixWorld(true);
    const h = at('Hips') || new THREE.Vector3(0, 0.9, 0);
    c.group.position.set(0, seat.y + 0.03 - h.y, seat.z + 0.06 - h.z);
    c.group.updateMatrixWorld(true);
    const u = at('UpperArmL'), e = at('LowerArmL'), w = at('HandL');
    if (!bars || !u || !e || !w || lean >= 0.5) break;
    const need = Math.hypot(Math.abs(u.x) - GRIP_X, u.y - bars.y - GRIP_Y, u.z - bars.z - GRIP_Z);
    if (need <= (u.distanceTo(e) + e.distanceTo(w)) * 0.985) break;
  }
  // eyes stay on the road however far the back bends
  const head = c.group.getObjectByName('Head');
  if (head && lean > tilt) { head.rotateX(tilt - lean); c.group.updateMatrixWorld(true); }
  aimArmsAtBars(THREE, g, c);
  return true;
}

export { aimArmsAtBars };

// code155 r2 (#3): the de-glared GLB tyres (36_scooter bikeTpl wheelTex ->
// flat 0x26282b) read as angular black blobs; put the old spoked wheels back.
// Replaces each tagged wheel node's meshes with a dark tyre torus + the thin
// spoked geo from 32_vehicles (axle = local x, same spin axis as the node).
// Tyre torus + spokes are merged into ONE vertex-coloured geometry (dark
// rubber, steel spokes) so each wheel costs a single draw call (code155 r2
// gpucost budget); the colour attribute is inert for other spokeWheelGeo
// users whose materials do not read vertexColors.
let _wheelGeo = null, _wheelMat = null;
export function spokeBikeWheels(THREE, g) {
  const R = (g.userData && g.userData.wheelR) || 0.25;
  if (!_wheelGeo) _wheelGeo = {};
  if (!_wheelGeo[R]) {
    const t = new THREE.TorusGeometry(R - 0.012, 0.032, 8, 22).toNonIndexed();
    t.deleteAttribute('uv');                   // spokeWheelGeo is non-indexed, no uv
    t.rotateY(Math.PI / 2);                    // axle along x, like the spokes
    const sp = spokeWheelGeo(R);
    const col = (geo, r, gc, b) => {
      const a = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) { a[i] = r; a[i + 1] = gc; a[i + 2] = b; }
      geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    };
    col(t, 0.137, 0.145, 0.153);
    col(sp, 0.463, 0.486, 0.514);
    _wheelGeo[R] = mergeGeometries([t, sp]);
  }
  if (!_wheelMat) _wheelMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const wgeo = _wheelGeo[R];
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4();
  const box = new THREE.Box3(), bb = new THREE.Box3();
  for (const w of (g.userData.wheels || [])) {
    if (!w || w.userData.__spoked) continue;
    w.userData.__spoked = true;
    if (w.isMesh) { w.geometry = wgeo; w.material = _wheelMat; continue; }
    // node is a Group: measure the tyre bbox in node space, hide, re-mesh
    inv.copy(w.matrixWorld).invert();
    box.makeEmpty();
    const kill = [];
    w.traverse((o) => { if (o.isMesh && o.geometry) kill.push(o); });
    for (const o of kill) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      m4.multiplyMatrices(inv, o.matrixWorld);
      bb.copy(o.geometry.boundingBox).applyMatrix4(m4);
      box.union(bb);
      o.visible = false;
    }
    const c = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
    const m = new THREE.Mesh(wgeo, _wheelMat);
    m.position.copy(c);
    w.add(m);
  }
}
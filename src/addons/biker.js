// src/addons/biker.js — seat a spawned 'drive' rider on a scooter GLB.
// Copy of the seatRider / aimArmsAtBars pair used by world/37_scootfleet.js
// (not exported there), shared by addons/nails.js and addons/dogthief.js so
// their scatterer/thief riders sit on the saddle with hands on the grips
// instead of floating over the old box scooter (code155 VIEC #3).
// Rider arms: frozen clip + two-bone IK onto the grips (see 37_scootfleet).
function aimArmsAtBars(THREE, g, c) {
  const bars = g.userData.bars;
  if (!bars) return;
  if (c.action) { c.update(0.3 * c.action.duration); c.action.paused = true; }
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
    const T = g.localToWorld(new THREE.Vector3(
      s === 'L' ? -0.16 : 0.16, bars.y, bars.z + 0.02));
    const L1 = S.distanceTo(E0), L2 = E0.distanceTo(H0);
    const d = Math.min(Math.max(S.distanceTo(T), Math.abs(L1 - L2) + 1e-3),
      L1 + L2 - 1e-3);
    const dir = T.clone().sub(S).normalize();
    // elbow pole: out to the side and slightly back so elbows read natural
    const pole = g.localToWorld(new THREE.Vector3(
      s === 'L' ? -0.8 : 0.8, -0.25, -0.75))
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
  if (c.action) { c.update(0.3 * c.action.duration); c.action.paused = true; }
  c.group.updateMatrixWorld(true);
  const hips = c.group.getObjectByName('Hips');
  const hipsY = hips ? hips.getWorldPosition(new THREE.Vector3()).y : 0.9;
  c.group.position.set(0, seat.y - hipsY + 0.02, seat.z + 0.24);
  c.group.rotation.x = 0.15;
  c.group.updateMatrixWorld(true);
  aimArmsAtBars(THREE, g, c);
  return true;
}

export { aimArmsAtBars };
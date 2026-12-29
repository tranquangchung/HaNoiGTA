// 35_chars.js — round 4: real CC0 characters (Quaternius Ultimate Modular
// Men/Women + Universal Animation Library clips), loaded from GLB/glTF, with:
//  - original skinned meshes kept per template (proven render path); each
//    primitive gets a clothing role (skin/shirt/pants/shoes/keep) and a
//    vertex-color buffer, so per-character recolor = clone + repaint buffers;
//  - UAL clips retargeted by bone-name map (fingers/toes/root tracks dropped);
//  - baked-pose impostors (InstancedMesh) for far humans, skinned clones for
//    the ~40 nearest (see CharRenderer below).
// Assets: assets/characters/** — CC0 1.0, see assets/CREDITS.md. The game loads
// the stripped copies in assets/lite/characters (tools/release/lite_assets.py).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skelClone } from 'three/addons/utils/SkeletonUtils.js';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { decimate, decimateSkinned } from './39_trim.js';

const MEN = ['Casual', 'Casual2', 'Farmer', 'Punk', 'Suit', 'Worker'];
const WOMEN = ['Casual', 'Formal', 'Worker'];
// VIEC: at most 3500 near triangles per template; the muon pack arrives at
// 5-12k, so loadTemplate clusters it down until it fits.
const BUDGET_TRIS = 3500;
// muon VN pack (tools/release/muon_chars.py -> assets/muon/*.glb). Loaded
// AFTER the 9 base templates and appended to the live list, so the crowd can
// spawn while it downloads. The converter already normalises heights in the
// file (adults 1.85 m like the base templates, kids 1.28 m — VIEC item 4);
// the scene root scale stays 1 because spawnChar overwrites it per instance.
// DROPPED (VIEC fallback "tay chan meo ... thi BO"): the muon candidates were
// converted, loaded and inspected in-game (tools/studio/vn_test6/7) — kid1..4
// render as exploded geometry (hair blob + stretched triangles, metres wide)
// and polo renders with an untextured white head that ignores the palette.
// The Vietnamese flavour therefore ships as vnDress() styling on the 9 base
// skeletons only; the loader below stays for a future, verified pack.
const VN_PACK = [];
// Vietnamese skin tones + the near-black hair most VN templates get (VIEC 3)
const VN_SKIN = [0xE8C39E, 0xDDB08A, 0xCF9E74, 0xC08F63];
const VN_HAIR = 0x171310;

// UAL (DEF-*) -> Modular rig bone names. Unmapped tracks (root, DEF-f_*,
// DEF-thumb.*, DEF-toe.*) are dropped: fingers/toes barely read at game scale.
const BONE_MAP = (() => {
  // NOTE: three's GLTFLoader strips dots from node names, so UAL bones load as
  // DEF-spine001 / DEF-shoulderL (not DEF-spine.001 / DEF-shoulder.L); our own
  // rig uses dot-less names (FootL, UpperArmR, ...).
  const m = {
    'DEF-hips': 'Hips', 'DEF-spine001': 'Abdomen', 'DEF-spine002': 'Torso',
    'DEF-spine003': 'Chest', 'DEF-neck': 'Neck', 'DEF-head': 'Head',
  };
  for (const s of ['L', 'R']) {
    m['DEF-shoulder' + s] = 'Shoulder' + s;
    m['DEF-upper_arm' + s] = 'UpperArm' + s;
    m['DEF-forearm' + s] = 'LowerArm' + s;
    m['DEF-hand' + s] = 'Hand' + s;
    m['DEF-thigh' + s] = 'UpperLeg' + s;
    m['DEF-shin' + s] = 'LowerLeg' + s;
    m['DEF-foot' + s] = 'Foot' + s;
  }
  return m;
})();

const CLIPS_WANT = ['Idle_Loop', 'Walk_Loop', 'Walk_Formal_Loop', 'Jog_Fwd_Loop',
  'Sprint_Loop', 'Sitting_Idle_Loop', 'Crouch_Idle_Loop', 'Driving_Loop', 'Push_Loop'];

// pose -> clip preference list (first existing wins)
const POSE_CLIP = {
  stand: ['Idle_Loop'], walk: ['Walk_Loop'], walkF: ['Walk_Formal_Loop'],
  jog: ['Jog_Fwd_Loop'], run: ['Sprint_Loop'], sit: ['Sitting_Idle_Loop'],
  crouch: ['Crouch_Idle_Loop'], drive: ['Driving_Loop'], push: ['Push_Loop', 'Idle_Loop'],
  pushbike: ['Walk_Push', 'Walk_Loop'],   // walking a motorbike beside you (33_crowd)
  tai: ['TaiChi', 'Idle_Loop'],           // dưỡng sinh: slow arm practice, no run (33_crowd)
  umb: ['Walk_Umb', 'Walk_Loop'],         // rain: right hand on the umbrella shaft (33_crowd)
  raise: ['RaiseArm', 'Idle_Loop'],       // balloon seller: right arm up, strings in hand
};
// clip base speeds (m/s) — playbackRate = actualSpeed / base, kills foot-slide
export const SPEED_BASE = {
  walk: 1.25, walkF: 1.05, jog: 2.3, run: 4.2,
  stand: 1, sit: 1, crouch: 1, drive: 1, push: 1, pushbike: 1.25, tai: 1,
  umb: 1.25, raise: 1,
};

export const SKIN_TONES = [0xE8B07E, 0xD99A5B, 0xC68642, 0xB5763A, 0x9C5F2E];
export const SHIRT_COLORS = [0xC0392B, 0xE74C3C, 0x2980B9, 0x3498DB, 0x27AE60,
  0xF39C12, 0xECF0F1, 0x2C3E50, 0xE91E63, 0x9B59B6, 0x16A085, 0xFAFAFA,
  0xD35400, 0x7F8C8D, 0x00897B, 0x5D4037];
export const PANTS_COLORS = [0x2C3E50, 0x34495E, 0x7F8C8D, 0x212F3D, 0x6E4B2A,
  0x1B2631, 0x5D6D7E, 0x37474F];
export const SHOE_COLORS = [0x1C1C1C, 0x3E2723, 0x212121, 0x4E342E, 0x263238];
export const HELMET_COLORS = [0xC0392B, 0x1565C0, 0x212121, 0xECEFF1, 0xF9A825, 0x2E7D32];
export const CONE_COLOR = 0xC9A227;       // nón lá straw
const KEEP_WHITE = 0xF5F5F5;

let _lib = null, libUid = 0;
export function setLib(l) { _lib = l; }
export function getLib() { return _lib; }

// ---- swing-transfer retarget (round 4c) ------------------------------------
// The old per-bone q'=A*q*B correction froze each bone's PARENT world at rest,
// so bones whose parent animates (LowerLeg, LowerArm, Foot, Hand, Head, ...)
// composed their swing in the wrong frame: the error grew with the parent's
// excursion -> idle (small swings) rendered clean while walk/run folded limbs
// into the shard tangles on near pedestrians. New pass, per sample time t:
//   wU(b,t) = UAL world orientation (uses ALL UAL rot tracks, mapped or not)
//   dW(b,t) = wU(b,t) * restU(b)^-1          (UAL's true world swing)
//   wO(b,t) = dW(b,t) * restO(b)             (that swing on our rest world)
//   q'(b,t) = wO(parentO(b),t)^-1 * wO(b,t)  (back into our local frame)
// Rest maps exactly to rest (dW = I at rest keys) and parent animation is
// exact. Source keys are resampled on a uniform grid (sign-corrected slerp);
// degenerate/NaN source keys hold the last valid value. Position/root-motion
// tracks stay dropped (crowd movement handles translation itself).
function retargetSwing(THREE, ualScene, ourScene, srcClip, revMap) {
  // -- sanitized source rotation tracks, keyed by UAL node name
  const src = new Map();
  const q = new THREE.Quaternion();
  for (const t0 of srcClip.tracks) {
    const dot = t0.name.lastIndexOf('.');
    if (dot < 0 || t0.name.slice(dot + 1) !== 'quaternion') continue;
    if (!(t0 instanceof THREE.QuaternionKeyframeTrack)) continue;
    const vals = new Float32Array(t0.values.length);
    let lx = 0, ly = 0, lz = 0, lw = 1;
    for (let i = 0; i < t0.values.length; i += 4) {
      q.set(t0.values[i], t0.values[i + 1], t0.values[i + 2], t0.values[i + 3]);
      if (!(q.lengthSq() > 1e-8)) q.set(lx, ly, lz, lw);
      else q.normalize();
      lx = q.x; ly = q.y; lz = q.z; lw = q.w;
      vals[i] = lx; vals[i + 1] = ly; vals[i + 2] = lz; vals[i + 3] = lw;
    }
    src.set(t0.name.slice(0, dot), { times: t0.times, values: vals });
  }
  if (!src.size) return null;
  // -- preorder node list, name map (bones win ties), rest world quaternions
  function collect(scene) {
    const list = [], byName = new Map();
    scene.traverse((o) => {
      list.push(o);
      const cur = byName.get(o.name);
      if (!cur || (o.isBone && !cur.isBone)) byName.set(o.name, o);
    });
    const restW = new Map();
    for (const o of list) {
      const pw = o.parent ? restW.get(o.parent) : null;
      const w = new THREE.Quaternion();
      if (pw) w.multiplyQuaternions(pw, o.quaternion);
      else w.copy(o.quaternion);
      restW.set(o, w);
    }
    return { list, byName, restW };
  }
  const U = collect(ualScene), O = collect(ourScene);
  // -- mapped bone pairs (our bone <- UAL bone); bones only, no name clashes
  const pairOf = new Map(), outVals = new Map(), outNodes = [];
  for (const o of O.list) {
    if (!o.isBone) continue;
    const un = revMap[o.name];
    if (!un) continue;
    const u = U.byName.get(un);
    if (!u || !src.get(un)) continue;
    pairOf.set(o, u);
    outNodes.push(o);
  }
  if (!outNodes.length) return null;
  // -- uniform sample grid covering the clip
  let maxKeys = 2;
  for (const s of src.values()) maxKeys = Math.max(maxKeys, s.times.length);
  const N = Math.min(192, Math.max(48, maxKeys));
  const dur = srcClip.duration || 1;
  const times = new Float32Array(N);
  for (let i = 0; i < N; i++) times[i] = dur * i / (N - 1);
  for (const o of outNodes) outVals.set(o, new Float32Array(N * 4));
  // -- scratch
  const wqU = new Map(), wqO = new Map();
  for (const o of U.list) wqU.set(o, new THREE.Quaternion());
  for (const o of O.list) wqO.set(o, new THREE.Quaternion());
  const qt = new THREE.Quaternion(), qa = new THREE.Quaternion(),
    qb = new THREE.Quaternion(), dW = new THREE.Quaternion(),
    wOt = new THREE.Quaternion(), tmp = new THREE.Quaternion();
  function sample(s, t, out) {  // sign-corrected slerp between source keys
    const ts = s.times, vs = s.values, n = ts.length;
    if (t <= ts[0]) return out.fromArray(vs, 0);
    if (t >= ts[n - 1]) return out.fromArray(vs, (n -1) * 4);
    let i = 0;
    while (i < n - 2 && ts[i + 1] < t) i++;
    const f = ts[i + 1] > ts[i] ? (t - ts[i]) / (ts[i + 1] - ts[i]) : 0;
    qa.fromArray(vs, i * 4); qb.fromArray(vs, (i + 1) * 4);
    if (qa.dot(qb) < 0) qb.set(-qb.x, -qb.y, -qb.z, -qb.w);
    return out.copy(qa).slerp(qb, f);
  }
  for (let gi = 0; gi < N; gi++) {
    const t = times[gi];
    for (const o of U.list) {            // UAL worlds, preorder
      const s = src.get(o.name);
      if (s) sample(s, t, qt); else qt.copy(o.quaternion);
      const pw = o.parent ? wqU.get(o.parent) : null;
      const w = wqU.get(o);
      if (pw) w.multiplyQuaternions(pw, qt); else w.copy(qt);
    }
    for (const o of O.list) {            // our worlds + mapped q', preorder
      const u = pairOf.get(o);
      const pw = o.parent ? wqO.get(o.parent) : null;
      const w = wqO.get(o);
      if (u) {
        tmp.copy(U.restW.get(u)).invert();
        dW.multiplyQuaternions(wqU.get(u), tmp);
        wOt.multiplyQuaternions(dW, O.restW.get(o));
        if (pw) qt.copy(pw).invert().multiply(wOt);
        else qt.copy(wOt);
        if (!(isFinite(qt.x + qt.y + qt.z + qt.w) && qt.lengthSq() > 1e-8))
          qt.copy(o.quaternion);         // numerical fallback: our rest local
        qt.normalize();
        const arr = outVals.get(o), g4 = gi * 4;
        arr[g4] = qt.x; arr[g4 + 1] = qt.y;
        arr[g4 + 2] = qt.z; arr[g4 + 3] = qt.w;
        w.copy(wOt);
      } else if (pw) w.multiplyQuaternions(pw, o.quaternion);
      else w.copy(o.quaternion);
    }
  }
  // The idle clip is a wide fighting stance that reads as a frozen stride: draw
  // the legs most of the way back to the straight rest pose.
  if (srcClip.name === 'Idle_Loop') for (const o of outNodes) {
    if (!/^(UpperLeg|LowerLeg|Foot)/.test(o.name)) continue;
    const arr = outVals.get(o);
    for (let i = 0; i < arr.length; i += 4) qt.fromArray(arr, i).slerp(o.quaternion, 0.8).toArray(arr, i);
  }
  const tracks = [];
  for (const o of outNodes) {
    tracks.push(new THREE.QuaternionKeyframeTrack(
      o.name + '.quaternion', times, outVals.get(o)));
  }
  return new THREE.AnimationClip(srcClip.name, dur, tracks);
}
// clothing-role of a primitive, from mesh name + material name
// (Quaternius materials are flat-color: Skin / Hair / Eye / Eyebrows / <hue>)
function roleFor(meshName, matName) {
  const vn = /^vn:(\w+)$/.exec(meshName || '');       // muon pack names its meshes
  if (vn) return vn[1] === 'keep' ? 'keep' : vn[1];
  const m = (meshName || '').toLowerCase();
  const skinPrim = /skin/i.test(matName || '');
  if (m.includes('head')) return skinPrim ? 'skin' : /^hair/i.test(matName || '') ? 'hair' : 'keep';   // eyes keep
  if (m.includes('body')) return skinPrim ? 'skin' : 'shirt';
  if (m.includes('leg') || m.includes('pant')) return skinPrim ? 'skin' : 'pants';
  if (m.includes('feet') || m.includes('foot')) return skinPrim ? 'skin' : 'shoes';
  return 'keep';
}

function colorOf(role, palette) {
  // hair: only the story cast and the VN pack name one; everything else falls
  // back to the baked original (null / undefined both mean "keep").
  const v = palette[role];
  return v === undefined || v === null ? null : v;
}

// one GLB template -> keep the ORIGINAL skinned meshes (proven render path:
// armature/mesh-node transforms cancel through the bind matrices), strip
// unused attributes, and tag each primitive with a clothing role + vertex
// colors painted from its flat material color. Recolor happens per instance
// in spawnChar (clone geometry + repaint).
// LOI #39(a): fetch có retry + timeout mỗi attempt (GLB blocking lúc boot,
// 1 file 522 không được sập luôn loadCharLib).
// LOI #46: 20 s quá ngắn — wrapper 01_net tự cần tới 4 attempt × 6 s ≈ 24.6 s
// và lệnh fetch .bin của UAL chỉ được phát sau khi main thread dừng chặn vì
// parse 9 GLB template (đo được: trễ 7-15 s lúc máy bận) ⇒ timer 20 s giết
// wrapper giữa chừng retry. Nâng lên 30 s cho wrapper chạy hết lượt của nó.
function retryLoad(fn, tag) {
  return (async () => {
    var last;
    for (var i = 0; i < 4; i++) {
      try {
        return await Promise.race([fn(), new Promise((_, rej) =>
          setTimeout(() => rej(new Error('timeout 30s ' + tag)), 30000))]);
      } catch (e) {
        last = e;
        if (i < 3) { console.warn('[chars] load fail, retry', i + 1, '-:', tag, '-', e && e.message);
          await new Promise((r) => setTimeout(r, 300 * Math.pow(3, i))); }
      }
    }
    throw last;
  })();
}

async function loadTemplate(THREE, loader, base, fam, name, material) {
  const url = fam ? `${base}${fam}/${name}.glb` : `${base}${name}.glb`;
  const gltf = await retryLoad(() => loader.loadAsync(url), fam ? fam + '/' + name : name);
  const scene = gltf.scene;
  const meshes = [];
  scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  if (!meshes.length) throw new Error('no skin in ' + name);
  const parts = [];
  const col = new THREE.Color();
  for (const sm of meshes) {
    const g = sm.geometry;
    // the stripped files carry normals as 4 signed bytes
    if (g.attributes._normal8) { g.setAttribute('normal', g.attributes._normal8); g.deleteAttribute('_normal8'); }
    for (const k of Object.keys(g.attributes))
      if (!['position', 'normal', 'skinIndex', 'skinWeight', 'color'].includes(k))
        g.deleteAttribute(k);
    const role = roleFor(sm.name, sm.material && sm.material.name);
    const n = g.attributes.position.count;
    if (!g.attributes.color) {                        // muon pack bakes COLOR_0
      const arr = new Float32Array(n * 3);
      col.copy(sm.material ? sm.material.color : new THREE.Color(0xffffff));
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
    }
    parts.push({ mesh: sm, role });
    sm.material = material;                 // shared vertex-color Lambert
    sm.castShadow = true;
  }
  let merged = mergeParts(meshes, parts, material);
  let outParts = parts;
  scene.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(scene);
  let full = null, unit = 1, smMesh = null;
  if (!merged && meshes.length === 1) {
    // single-mesh VN template (the split kids): fake the merged shape so the
    // budget decimation and the merged spawn path below both work
    merged = true;
    smMesh = meshes[0];
    full = smMesh.geometry;
    outParts = parts.map((p) => ({ role: p.role, start: 0, count: full.attributes.position.count, mesh: null }));
  }
  if (merged) {
    if (!full) scene.traverse((o) => { if (o.isSkinnedMesh) { full = o.geometry; smMesh = o; } });
    full.computeBoundingBox();
    const s = full.boundingBox.getSize(new THREE.Vector3());
    unit = Math.max(s.x, s.y, s.z) / 1.75;          // geometry units per metre
    // budget (VIEC): at most 3500 near triangles per template — the muon pack
    // arrives dense (5-12k), so cluster it down until it fits
    let cell = unit * 0.05;
    while (full.index && full.index.count / 3 > BUDGET_TRIS && cell < unit * 0.8) {
      const r = decimateSkinned(full, outParts, cell);
      full = r.geo; outParts = r.parts; smMesh.geometry = full; cell *= 1.4;
    }
  }
  // world scale of a head bone: 100 on the Quaternius armature chain, ~1 on the
  // muon pack — accessories inside bone space divide it out (see buildHat)
  const hb = scene.getObjectByName('Head');
  const armScale = hb ? hb.getWorldScale(new THREE.Vector3()).x : 100;
  return { name, fam, scene, parts: outParts, merged, full, unit, armScale, height: bb.max.y - bb.min.y };
}

// The source clip drives a car: hands in the air, fingers spread. Rewrite its arms,
// hands and fingers once, so that every rider made from it (player, police, street
// riders, far figures) holds a motorbike bar. BAR is in the rider's own frame
// (origin at the feet of the standing figure, +z forward); bike models put their
// bar there. Returns the two hand orientations in that frame, for the player's IK.
// code122 loi 18: wrists on the GLB bar grip ENDS (x +-0.29, tube y 1.06, z 0.42),
// not inboard-and-high (old 0.24/1.13), which read as crossed arms in front view
export const BAR = { x: 0.29, y: 1.06, z: 0.42, wristUp: 0.045, wristBack: 0.07 };
function gripBars(THREE, scene, clip) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inst = skelClone(scene), mixer = new THREE.AnimationMixer(inst);
  mixer.clipAction(clip).play(); mixer.update(0.5 * clip.duration);
  inst.updateMatrixWorld(true);
  const B = (n) => inst.getObjectByName(n), P = (o) => o.getWorldPosition(V());
  const turn = (bone, dq) => {          // rotate a bone by a world-space delta
    const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(pw.clone().invert().multiply(dq).multiply(pw));
    bone.updateWorldMatrix(false, true);
  };
  const aim = (bone, child, to) => turn(bone, new THREE.Quaternion()
    .setFromUnitVectors(P(child).sub(P(bone)).normalize(), to.clone().sub(P(bone)).normalize()));
  const done = [], hands = {};
  for (const s of ['L', 'R']) {
    const ua = B('UpperArm' + s), la = B('LowerArm' + s), hd = B('Hand' + s), k = B('Index1' + s) ? 1 : 2,
      mid = B('Middle' + k + s), ix = B('Index' + k + s), pk = B('Pinky' + k + s);   // first knuckles: 1 (women) or 2 (men)
    if (!ua || !la || !hd || !mid || !ix || !pk) return null;
    const side = P(ua).x >= 0 ? 1 : -1;
    const W = V(side * BAR.x, BAR.y + BAR.wristUp, BAR.z - BAR.wristBack), S = P(ua);
    const L1 = S.distanceTo(P(la)), L2 = P(la).distanceTo(P(hd));
    const dir = W.clone().sub(S), d = Math.min(dir.length(), L1 + L2 - 0.012); dir.normalize();
    // code122 loi 18: elbow down + barely out (old 0.75/-0.6 flared the elbows
    // outward so the forearms crossed in front of the chest)
    const pole = V(0.45 * side, -0.7, -0.15); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const c = Math.min(1, Math.max(-1, (d * d + L1 * L1 - L2 * L2) / (2 * d * L1)));
    aim(ua, la, S.clone().addScaledVector(dir, L1 * c).addScaledVector(pole, L1 * Math.sqrt(1 - c * c)));
    aim(la, hd, W);
    // palm down over the bar, knuckles forward, thumbs towards the middle
    const basis = (f, a) => { f.normalize(); a.addScaledVector(f, -a.dot(f)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, f, a.clone().cross(f))); };
    const now = basis(P(mid).sub(P(hd)), P(ix).sub(P(pk)));
    const want = basis(V(0, -0.3, 1), V(-side, 0, 0));
    turn(hd, want.multiply(now.invert()));
    done.push(ua, la, hd);
    hands[s] = hd.getWorldQuaternion(new THREE.Quaternion());
    const curl = (n, a) => { const b = B(n + s); if (b) { turn(b, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a)); done.push(b); } };
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { curl(f + k, 0.75); curl(f + (k + 1), 1.15); curl(f + (k + 2), 0.9); }
    curl('Thumb1', 0.35); curl('Thumb2', 0.5); curl('Thumb3', 0.4);
  }
  const names = new Set(done.map((b) => b.name));
  clip.tracks = clip.tracks.filter((t) => !names.has(t.name.slice(0, t.name.lastIndexOf('.'))));
  for (const b of done) { const q = b.quaternion.toArray(); clip.tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', [0, clip.duration], [...q, ...q])); }
  return hands;
}

// Walking-a-motorbike pose (33_crowd 'push'): the pusher stands on the bike's
// LEFT, so the bike centreline sits PUSH_D to the pusher's right (local -x) and
// the bar (bike-local y 1.06, z 0.42, half-width 0.31) lands at local x
// 0.31-PUSH_D .. -0.31-PUSH_D. Keeps the Walk_Loop legs, freezes a leaning
// torso and both arms on the bar with the same 2-bone IK as gripBars. The far
// grip is beyond arm reach from the side, so the left hand takes the bar
// centre instead (documented compromise).
const PUSH_D = 0.42;      // bike centreline offset to the pusher's right (m)
const PUSH_LEAN = 0.26;   // torso roll towards the bike (rad)
function pushGrip(THREE, scene, clip) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inst = skelClone(scene), mixer = new THREE.AnimationMixer(inst);
  mixer.clipAction(clip).play(); mixer.update(0.5 * clip.duration);
  inst.updateMatrixWorld(true);
  const B = (n) => inst.getObjectByName(n), P = (o) => o.getWorldPosition(V());
  const turn = (bone, dq) => {          // rotate a bone by a world-space delta
    const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(pw.clone().invert().multiply(dq).multiply(pw));
    bone.updateWorldMatrix(false, true);
  };
  const aim = (bone, child, to) => turn(bone, new THREE.Quaternion()
    .setFromUnitVectors(P(child).sub(P(bone)).normalize(), to.clone().sub(P(bone)).normalize()));
  // lean over the bar: a little forward pitch + roll right towards the bike;
  // the neck counter-turns so the head stays near upright
  const ab = B('Abdomen'), nk = B('Neck');
  const done = [];
  if (ab) {
    turn(ab, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.13)
      .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), PUSH_LEAN)));
    done.push(ab);
  }
  if (nk) {
    turn(nk, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.07)
      .multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -PUSH_LEAN * 0.7)));
    done.push(nk);
  }
  inst.updateMatrixWorld(true);
  const hands = {};
  for (const s of ['L', 'R']) {
    const ua = B('UpperArm' + s), la = B('LowerArm' + s), hd = B('Hand' + s), k = B('Index1' + s) ? 1 : 2,
      mid = B('Middle' + k + s), ix = B('Index' + k + s), pk = B('Pinky' + k + s);
    if (!ua || !la || !hd || !mid || !ix || !pk) return null;
    const side = P(ua).x >= 0 ? 1 : -1;
    // left hand on the near grip end, right hand across the bar to its mid-
    // right: the two ends of the bar are 0.62 m apart and an arm from the side
    // only reaches ~0.56 m, so the far end stays free (documented compromise)
    const gx = side < 0 ? -0.10 - PUSH_D : 0.31 - PUSH_D;
    const W = V(gx, 1.06 + 0.05, 0.42 - 0.08), S = P(ua);
    const L1 = S.distanceTo(P(la)), L2 = P(la).distanceTo(P(hd));
    const dir = W.clone().sub(S), d = Math.min(dir.length(), L1 + L2 - 0.012); dir.normalize();
    const pole = V(0.75 * side, -0.6, -0.25); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const c = Math.min(1, Math.max(-1, (d * d + L1 * L1 - L2 * L2) / (2 * d * L1)));
    aim(ua, la, S.clone().addScaledVector(dir, L1 * c).addScaledVector(pole, L1 * Math.sqrt(1 - c * c)));
    aim(la, hd, W);
    // palm down over the bar, knuckles forward, thumbs towards the middle
    const basis = (f, a) => { f.normalize(); a.addScaledVector(f, -a.dot(f)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, f, a.clone().cross(f))); };
    const now = basis(P(mid).sub(P(hd)), P(ix).sub(P(pk)));
    const want = basis(V(0, -0.3, 1), V(-side, 0, 0));
    turn(hd, want.multiply(now.invert()));
    done.push(ua, la, hd);
    hands[s] = hd.getWorldQuaternion(new THREE.Quaternion());
    const curl = (n, a) => { const b = B(n + s); if (b) { turn(b, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a)); done.push(b); } };
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { curl(f + k, 0.75); curl(f + (k + 1), 1.15); curl(f + (k + 2), 0.9); }
    curl('Thumb1', 0.35); curl('Thumb2', 0.5); curl('Thumb3', 0.4);
  }
  const names = new Set(done.map((b) => b.name));
  clip.tracks = clip.tracks.filter((t) => !names.has(t.name.slice(0, t.name.lastIndexOf('.'))));
  for (const b of done) { const q = b.quaternion.toArray(); clip.tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', [0, clip.duration], [...q, ...q])); }
  return hands;
}

// Umbrella-hold pose for 33_crowd rain walkers (VIEC round 3): Walk_Loop legs
// keep walking, ONLY the right arm is frozen — elbow bent, fist wrapped on a
// vertical shaft in front of the shoulder. The wrist lands on local
// (side*0.20, 1.30, 0.26); 33_crowd puts the umbrella instance shaft through
// that same point, so canopy + shaft read as held, not hovering.
function umbGrip(THREE, scene, clip) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inst = skelClone(scene), mixer = new THREE.AnimationMixer(inst);
  mixer.clipAction(clip).play(); mixer.update(0.5 * clip.duration);
  inst.updateMatrixWorld(true);
  const B = (n) => inst.getObjectByName(n), P = (o) => o.getWorldPosition(V());
  const turn = (bone, dq) => {          // rotate a bone by a world-space delta
    const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(pw.clone().invert().multiply(dq).multiply(pw));
    bone.updateWorldMatrix(false, true);
  };
  const aim = (bone, child, to) => turn(bone, new THREE.Quaternion()
    .setFromUnitVectors(P(child).sub(P(bone)).normalize(), to.clone().sub(P(bone)).normalize()));
  const s = 'R';
  const ua = B('UpperArm' + s), la = B('LowerArm' + s), hd = B('Hand' + s),
    k = B('Index1' + s) ? 1 : 2, mid = B('Middle' + k + s), ix = B('Index' + k + s),
    pk = B('Pinky' + k + s);   // first knuckles: 1 (women) or 2 (men)
  if (!ua || !la || !hd || !mid || !ix || !pk) return null;
  const side = P(ua).x >= 0 ? 1 : -1;
  const done = [];
  const W = V(side * 0.20, 1.30, 0.26), S = P(ua);
  const L1 = S.distanceTo(P(la)), L2 = P(la).distanceTo(P(hd));
  const dir = W.clone().sub(S), d = Math.min(dir.length(), L1 + L2 - 0.012); dir.normalize();
  // elbow pole: down, out and a little back — the natural bent-elbow carry
  const pole = V(0.55 * side, -0.75, -0.30); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const c = Math.min(1, Math.max(-1, (d * d + L1 * L1 - L2 * L2) / (2 * d * L1)));
  aim(ua, la, S.clone().addScaledVector(dir, L1 * c).addScaledVector(pole, L1 * Math.sqrt(1 - c * c)));
  aim(la, hd, W);
  // fist on a VERTICAL shaft: knuckles forward, thumbs towards the body
  const basis = (f, a) => { f.normalize(); a.addScaledVector(f, -a.dot(f)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, f, a.clone().cross(f))); };
  const now = basis(P(mid).sub(P(hd)), P(ix).sub(P(pk)));
  const want = basis(V(0, 0.2, 1), V(-side, 0, 0));
  turn(hd, want.multiply(now.invert()));
  done.push(ua, la, hd);
  const curl = (n, a) => { const b = B(n + s); if (b) { turn(b, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a)); done.push(b); } };
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { curl(f + k, 0.85); curl(f + (k + 1), 1.2); curl(f + (k + 2), 0.95); }
  curl('Thumb1', 0.4); curl('Thumb2', 0.55); curl('Thumb3', 0.4);
  const names = new Set(done.map((b) => b.name));
  clip.tracks = clip.tracks.filter((t) => !names.has(t.name.slice(0, t.name.lastIndexOf('.'))));
  for (const b of done) { const q = b.quaternion.toArray(); clip.tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', [0, clip.duration], [...q, ...q])); }
}

// Balloon-seller pose for 33_crowd (VIEC round 3): Idle_Loop with ONLY the
// right arm frozen raised overhead — the balloon strings converge on that
// hand at local (side*0.30, 1.95, 0.10) = BAL_HAND in 33_crowd. Legs and the
// left arm keep the idle breathing; no walk cycle (the seller stands).
function raiseArm(THREE, scene, clip) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inst = skelClone(scene), mixer = new THREE.AnimationMixer(inst);
  mixer.clipAction(clip).play(); mixer.update(0.25 * clip.duration);
  inst.updateMatrixWorld(true);
  const B = (n) => inst.getObjectByName(n), P = (o) => o.getWorldPosition(V());
  const turn = (bone, dq) => {
    const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    bone.quaternion.premultiply(pw.clone().invert().multiply(dq).multiply(pw));
    bone.updateWorldMatrix(false, true);
  };
  const aim = (bone, child, to) => turn(bone, new THREE.Quaternion()
    .setFromUnitVectors(P(child).sub(P(bone)).normalize(), to.clone().sub(P(bone)).normalize()));
  const s = 'R';
  const ua = B('UpperArm' + s), la = B('LowerArm' + s), hd = B('Hand' + s),
    k = B('Index1' + s) ? 1 : 2, mid = B('Middle' + k + s), ix = B('Index' + k + s),
    pk = B('Pinky' + k + s);
  if (!ua || !la || !hd || !mid || !ix || !pk) return null;
  const side = P(ua).x >= 0 ? 1 : -1;
  const done = [];
  const W = V(side * 0.30, 1.95, 0.10), S = P(ua);
  const L1 = S.distanceTo(P(la)), L2 = P(la).distanceTo(P(hd));
  const dir = W.clone().sub(S), d = Math.min(dir.length(), L1 + L2 - 0.012); dir.normalize();
  // elbow pole: out to the side and slightly down/back keeps the raise natural
  const pole = V(0.8 * side, -0.3, -0.25); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const c = Math.min(1, Math.max(-1, (d * d + L1 * L1 - L2 * L2) / (2 * d * L1)));
  aim(ua, la, S.clone().addScaledVector(dir, L1 * c).addScaledVector(pole, L1 * Math.sqrt(1 - c * c)));
  aim(la, hd, W);
  done.push(ua, la, hd);
  // loose fist around the string knot: light curl, no bar-grip crush
  const curl = (n, a) => { const b = B(n + s); if (b) { turn(b, new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), a)); done.push(b); } };
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { curl(f + k, 0.5); curl(f + (k + 1), 0.7); curl(f + (k + 2), 0.5); }
  curl('Thumb1', 0.25); curl('Thumb2', 0.35); curl('Thumb3', 0.25);
  const names = new Set(done.map((b) => b.name));
  clip.tracks = clip.tracks.filter((t) => !names.has(t.name.slice(0, t.name.lastIndexOf('.'))));
  for (const b of done) { const q = b.quaternion.toArray(); clip.tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', [0, clip.duration], [...q, ...q])); }
}

// Dưỡng sinh (tai-chi) pose for the 33_crowd 'tai' walkers (VIEC round 2):
// built ON TOP of Idle_Loop — the torso/head keep the idle breathing, only the
// leg and arm tracks are replaced. Legs freeze in a wide stance with knees
// slightly bent; both arms raise slowly to horizontal in front and lower again
// over exactly one clip cycle (seamless loop, no jog stride anywhere).
function taiChi(THREE, scene, clip) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const inst = skelClone(scene), mixer = new THREE.AnimationMixer(inst);
  mixer.clipAction(clip).play();
  const B = (n) => inst.getObjectByName(n);
  const AX = V(1, 0, 0), AZ = V(0, 0, 1);
  const qt = (a, t) => new THREE.Quaternion().setFromAxisAngle(a, t);
  const _pw = new THREE.Quaternion(), _d = new THREE.Quaternion();
  // apply a WORLD-space delta dq on top of the bone's current local pose
  const local = (b, dq) => {
    b.parent.getWorldQuaternion(_pw);
    return _d.copy(_pw).invert().multiply(dq).multiply(_pw).multiply(b.quaternion);
  };
  const T = clip.duration, N = 17, dtS = T / (N - 1);
  const times = [];
  for (let i = 0; i < N; i++) times.push(i * dtS);
  const armU = { L: [], R: [] }, armLo = { L: [], R: [] };
  let legQ = null;
  for (let i = 0; i < N; i++) {
    if (i) mixer.update(dtS);
    inst.updateMatrixWorld(true);
    if (!legQ) {
      // wide stance + soft knees, sampled once (legs never move)
      legQ = {};
      for (const sd of ['L', 'R']) {
        const ul = B('UpperLeg' + sd), kn = B('LowerLeg' + sd);
        if (!ul) continue;
        const side = ul.getWorldPosition(V()).x >= 0 ? 1 : -1;
        legQ[ul.name] = local(ul, qt(AZ, 0.13 * side).multiply(qt(AX, -0.08))).toArray();
        if (kn) legQ[kn.name] = local(kn, qt(AX, 0.16)).toArray();
      }
    }
    // arms: s eases 0 -> 1 -> 0 across the cycle; -pitch about X lifts the
    // arm forward, small +Z roll opens it away from the body
    const u = i / (N - 1), s = 0.5 - 0.5 * Math.cos(Math.PI * 2 * u);
    for (const sd of ['L', 'R']) {
      const ua = B('UpperArm' + sd), la = B('LowerArm' + sd);
      if (!ua) continue;
      const side = ua.getWorldPosition(V()).x >= 0 ? 1 : -1;
      armU[sd].push(local(ua, qt(AX, -(0.15 + 1.35 * s)).multiply(qt(AZ, 0.10 * side))).toArray());
      if (la) armLo[sd].push(local(la, qt(AX, -(0.10 + 0.25 * s))).toArray());
    }
  }
  const keep = new Set(['UpperArmL', 'LowerArmL', 'UpperArmR', 'LowerArmR',
    'UpperLegL', 'LowerLegL', 'UpperLegR', 'LowerLegR']);
  clip.tracks = clip.tracks.filter((t) => !keep.has(t.name.slice(0, t.name.lastIndexOf('.'))));
  for (const n of Object.keys(legQ))
    clip.tracks.push(new THREE.QuaternionKeyframeTrack(n + '.quaternion', [0, T], [...legQ[n], ...legQ[n]]));
  for (const sd of ['L', 'R']) {
    if (armU[sd].length) clip.tracks.push(new THREE.QuaternionKeyframeTrack('UpperArm' + sd + '.quaternion', times, armU[sd].flat()));
    if (armLo[sd].length) clip.tracks.push(new THREE.QuaternionKeyframeTrack('LowerArm' + sd + '.quaternion', times, armLo[sd].flat()));
  }
}

export async function loadCharLib(THREE, base = 'assets/lite/characters/') {
  const loader = new GLTFLoader();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const ualP = retryLoad(() => loader.loadAsync(`${base}anims.glb`), 'ual');
  const tplPs = [];
  for (const n of MEN) tplPs.push(loadTemplate(THREE, loader, base, 'men', n, material));
  for (const n of WOMEN) tplPs.push(loadTemplate(THREE, loader, base, 'women', n, material));
  const [ual, ...tpls] = await Promise.all([ualP, ...tplPs]);
  // Round 4c: exact swing-transfer retarget (retargetSwing above). The old
  // q'=A*q*B per-bone constants froze parent worlds at rest and folded limbs
  // on large-excursion clips (walk/run); no fix constants are needed now.
  const clips = {};
  const ourScene = tpls[0] && tpls[0].scene;
  if (ual.scene && ourScene) {
    const rev = {};
    for (const k of Object.keys(BONE_MAP)) rev[BONE_MAP[k]] = k;
    for (const c of ual.animations) {
      if (!CLIPS_WANT.includes(c.name)) continue;
      const rc = retargetSwing(THREE, ual.scene, ourScene, c, rev);
      if (rc) clips[c.name] = rc;
    }
  }
  // men and women have different finger bones: one riding clip per family
  const driveHand = {};
  if (clips.Driving_Loop) {
    const w = tpls.find((t) => t.fam === 'women');
    if (w) { clips.Driving_W = clips.Driving_Loop.clone(); clips.Driving_W.name = 'Driving_W'; driveHand.women = gripBars(THREE, w.scene, clips.Driving_W); }
    driveHand.men = gripBars(THREE, ourScene, clips.Driving_Loop);
  }
  // bike-push pose: Walk_Loop legs + frozen leaning grip (pushGrip above),
  // one clip per family (finger bones differ, same as the riding clips)
  if (clips.Walk_Loop) {
    const w = tpls.find((t) => t.fam === 'women');
    if (w) { clips.Walk_Push_W = clips.Walk_Loop.clone(); clips.Walk_Push_W.name = 'Walk_Push_W'; pushGrip(THREE, w.scene, clips.Walk_Push_W); }
    clips.Walk_Push = clips.Walk_Loop.clone(); pushGrip(THREE, ourScene, clips.Walk_Push);
    // VIEC r3: umbrella-hold clip — legs keep the walk, right arm frozen on
    // the shaft (same per-family pattern as the push clips)
    if (w) { clips.Walk_Umb_W = clips.Walk_Loop.clone(); clips.Walk_Umb_W.name = 'Walk_Umb_W'; umbGrip(THREE, w.scene, clips.Walk_Umb_W); }
    clips.Walk_Umb = clips.Walk_Loop.clone(); clips.Walk_Umb.name = 'Walk_Umb'; umbGrip(THREE, ourScene, clips.Walk_Umb);
  }
  // VIEC round 2: dưỡng sinh (tai-chi) pose for 33_crowd 'tai' — Idle_Loop
  // based, one clip per family (same pattern as the driving/push clips)
  if (clips.Idle_Loop) {
    const w = tpls.find((t) => t.fam === 'women');
    if (w) { clips.TaiChi_W = clips.Idle_Loop.clone(); clips.TaiChi_W.name = 'TaiChi_W'; taiChi(THREE, w.scene, clips.TaiChi_W); }
    clips.TaiChi = clips.Idle_Loop.clone(); clips.TaiChi.name = 'TaiChi'; taiChi(THREE, ourScene, clips.TaiChi);
    // VIEC r3: balloon seller — idle with the right arm raised over the head
    if (w) { clips.RaiseArm_W = clips.Idle_Loop.clone(); clips.RaiseArm_W.name = 'RaiseArm_W'; raiseArm(THREE, w.scene, clips.RaiseArm_W); }
    clips.RaiseArm = clips.Idle_Loop.clone(); clips.RaiseArm.name = 'RaiseArm'; raiseArm(THREE, ourScene, clips.RaiseArm);
  }
  const lib = {
    driveHand,
    uid: ++libUid, THREE, base, material, templates: tpls, clips,
    count: tpls.length,
  };
  lib.spawn = (tplIdx, opts) => spawnChar(lib, tplIdx, opts);
  lib.bake = (tplIdx, pose, hat, dress) => bakePose(lib, tplIdx, pose, hat, dress);
  lib.renderer = (parent) => new CharRenderer(lib, parent);
  lib.clipFor = (pose, tplIdx) => {
    const t = tpls[tplIdx] || tpls[0];
    const formal = t && t.name === 'Suit';
    if (pose === 'drive' && t && t.vn) return clips.Driving_VN ? 'Driving_VN' : 'Driving_Loop';
    if (pose === 'pushbike' && t && t.vn) return clips.Walk_Push_VN ? 'Walk_Push_VN' : 'Walk_Push';
    if (pose === 'drive' && t && t.fam === 'women' && clips.Driving_W) return 'Driving_W';
    if (pose === 'pushbike' && t && t.fam === 'women' && clips.Walk_Push_W) return 'Walk_Push_W';
    if (pose === 'tai' && t && t.fam === 'women' && clips.TaiChi_W) return 'TaiChi_W';
    if (pose === 'umb' && t && t.fam === 'women' && clips.Walk_Umb_W) return 'Walk_Umb_W';
    if (pose === 'raise' && t && t.fam === 'women' && clips.RaiseArm_W) return 'RaiseArm_W';
    const list = POSE_CLIP[pose] || POSE_CLIP.stand;
    for (const cn of list) if (clips[cn]) return cn;
    if (formal && clips.Walk_Formal_Loop) return 'Walk_Formal_Loop';
    return 'Idle_Loop';
  };
  lib.randomColors = (rnd, over) => {
    const p = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
    return Object.assign({
      skin: p(SKIN_TONES), shirt: p(SHIRT_COLORS), pants: p(PANTS_COLORS),
      shoes: p(SHOE_COLORS),
    }, over || {});
  };
  // VN street archetypes (VIEC item 3): dress a passer-by in the clothes you
  // actually see on Hanoi streets. Returns {palette, acc?, hat?, mask?} or
  // null (~40% stay plain so the mix keeps its variety). palette roles left
  // out keep the model's baked colours (see colorOf).
  lib.vnDress = (tplIdx, rnd) => {
    const t = lib.templates[tplIdx];
    if (!t || rnd() < 0.4) return null;
    const p = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
    const skin = p(VN_SKIN);
    const base = { skin, hair: VN_HAIR };
    if (t.vn) {
      if (t.name.indexOf('kid') === 0)         // học sinh: white shirt, red scarf, book bag
        return { palette: Object.assign(base, { shirt: 0xF4F1E8, pants: p([0x263238, 0x1A237E, 0x37474F]), shoes: 0x212121 }),
          acc: { hs: 0xC62828, bag: p([0x4E342E, 0x1565C0, 0x37474F]) } };
      return rnd() < 0.5                        // xe ôm driver: jacket + helmet
        ? { palette: Object.assign(base, { shirt: p([0x1565C0, 0x37474F, 0x455A64]), pants: 0x263238, shoes: 0x212121 }), hat: 2 }
        : { palette: Object.assign(base, { shirt: p([0xECEFF1, 0xB0BEC5, 0x78909C]), pants: p([0x5D4037, 0x455A64]), shoes: 0x3E2723 }) };  // ông già: áo ba lỗ + short + dép
    }
    if (t.fam === 'women') {
      const r = rnd();
      if (r < 0.45) {                           // áo dài + nón lá
        const c = p([0xECEFF1, 0xF8BBD0, 0x80DEEA, 0xFFF59D, 0xB39DDB]);
        return { palette: Object.assign(base, { shirt: c, pants: 0xFAFAFA, shoes: 0x4E342E }), acc: { aodai: c }, hat: 1 };
      }
      if (r < 0.8)                              // street grandma: áo bà ba + khăn vấn
        return { palette: Object.assign(base, { shirt: p([0x4E342E, 0x212121, 0x37474F]), pants: 0x212121, shoes: 0x212121 }),
          acc: { khan: p([0x6D4C41, 0x8D6E63, 0x5D4037]) } };
      return { palette: Object.assign(base, { shirt: 0xECEFF1, pants: 0x37474F, shoes: 0x212121 }), mask: true };  // office lady
    }
    if (t.fam === 'men' && rnd() < 0.5)         // old man: tank top + shorts + flip-flops
      return { palette: Object.assign(base, { shirt: p([0xECEFF1, 0x90A4AE, 0xFFCC80]), pants: p([0x5D4037, 0x455A64, 0x263238]), shoes: 0x3E2723 }) };
    return null;
  };
  setLib(lib);
  // muon VN pack: appended to the LIVE template list once it loads (the crowd
  // reads lib.count on every spawn), so new faces appear without a restart.
  // Fire-and-forget: any failure only logs — the 9 base templates stay (VIEC).
  (async () => {
    try {
      for (const name of VN_PACK) {
        const t = await loadTemplate(THREE, loader, 'assets/muon/', '', name, material);
        t.fam = 'vn';
        t.vn = true;
        lib.templates.push(t);
        lib.count++;
      }
      // ride/push clips: the VN rigs have their own finger bones, so re-grip a
      // copy on the first VN scene (same trick as the women clips above)
      const v0 = lib.templates[MEN.length + WOMEN.length];
      if (v0 && clips.Driving_Loop) {
        clips.Driving_VN = clips.Driving_Loop.clone();
        clips.Driving_VN.name = 'Driving_VN';
        driveHand.vn = gripBars(THREE, v0.scene, clips.Driving_VN);
      }
      if (v0 && clips.Walk_Loop) {
        clips.Walk_Push_VN = clips.Walk_Loop.clone();
        clips.Walk_Push_VN.name = 'Walk_Push_VN';
        pushGrip(THREE, v0.scene, clips.Walk_Push_VN);
      }
      console.log('[chars] vn pack ready,', lib.count, 'templates');
    } catch (e) {
      console.warn('[chars] vn pack failed, keeping base templates -:', e && e.message);
    }
  })();
  return lib;
}
// ---- spawn a skinned character instance -----------------------------------
const FACE_Z = 1;          // +1: template faces +Z (verified in tools harness)
const SIT_DROP = 0.48;     // origin -> seat offset when sitting (tuned)
const DRIVE_DROP = 0.42;   // origin -> bike-seat offset (tuned)

// perf/drawcalls: a UAL character is ~11 skinned sub-meshes (body/feet/head/
// legs pieces) that already share ONE vertex-colour material and one skeleton,
// so every rig cost ~11 draws in the main, shadow and lake-mirror passes.
// Merge them into a single SkinnedMesh per template at load time; each part
// keeps its colour role as a vertex range ({start, count} on the part), which
// spawnChar / bakePose paint per range. Templates whose parts do not share a
// skeleton + bind matrix (or have mismatched attributes) stay unmerged.
function mergeParts(meshes, parts, material) {
  if (meshes.length < 2) return false;
  const m0 = meshes[0], bones = m0.skeleton && m0.skeleton.bones;
  if (!bones) return false;
  // The exporter gives every body part its own parent node and its own skin, so
  // "same parent / same bone order" never held and every rig stayed at ~10
  // draws. Attached skinning cancels the mesh node transform, so what must match is, per bone, the inverse
  // bind matrix; a different bone order is only an index remap.
  const eq = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a.elements[i] - b.elements[i]) > 2e-3) return false; return true; };
  const slotOf = new Map(bones.map((b, i) => [b, i]));
  const inv0 = m0.skeleton.boneInverses, remaps = [];
  for (const m of meshes) {
    if (!m.skeleton || !eq(m.bindMatrix, m0.bindMatrix)) return false;
    if (!!m.geometry.index !== !!m0.geometry.index) return false;
    const map = m.skeleton.bones.map((b) => slotOf.get(b));
    for (let i = 0; i < map.length; i++)
      if (map[i] === undefined || !eq(m.skeleton.boneInverses[i], inv0[map[i]])) return false;
    remaps.push(map.every((v, i) => v === i) ? null : map);
  }
  meshes.forEach((m, k) => {
    const map = remaps[k], a = m.geometry.attributes.skinIndex;
    if (!map) return;
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) a.setComponent(i, c, map[a.getComponent(i, c)] || 0);
  });
  const geo = BGU.mergeGeometries(meshes.map((m) => m.geometry), false);
  if (!geo) return false;
  let start = 0;
  for (let i = 0; i < meshes.length; i++) {
    const n = meshes[i].geometry.attributes.position.count;
    parts[i].start = start; parts[i].count = n; parts[i].mesh = null;
    start += n;
  }
  const sm = new THREE.SkinnedMesh(geo, material);
  sm.name = m0.name;
  sm.position.copy(m0.position); sm.quaternion.copy(m0.quaternion); sm.scale.copy(m0.scale);
  sm.castShadow = true;
  m0.parent.add(sm);
  sm.bind(m0.skeleton, m0.bindMatrix);
  for (const m of meshes) { m.parent.remove(m); m.geometry.dispose(); }
  return true;
}
function paintRange(attr, hex, start, count) {
  const c = new THREE.Color(hex);
  for (let i = start; i < start + count; i++) attr.setXYZ(i, c.r, c.g, c.b);
  attr.needsUpdate = true;
}

function paintGeo(geo, hex) {
  const attr = geo.attributes.color;
  if (!attr) return;
  const c = new THREE.Color(hex);
  for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b);
  attr.needsUpdate = true;
}

// Head-bone children live in bone space whose world scale is 100 (the
// CharacterArmature node carries S=100), so accessories are modeled in
// meters inside a 0.01-scaled wrapper group.
function buildHat(THREE, lib, kind, colorHex, s) {
  const wrap = new THREE.Group();
  wrap.scale.setScalar(s === undefined ? 0.01 : s);
  if (kind === 'cone') {
    const mat = lib._coneMat || (lib._coneMat =
      new THREE.MeshLambertMaterial({ color: CONE_COLOR }));
    // taller cone (base unchanged at 0.085): the hair crown poked through the
    // old 0.17/0.21 apexes (player report, top + close views); H=0.30 keeps the
    // cone wall outside the crown at every hair height
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.30, 14), mat);
    m.position.set(0, 0.235, 0);
    m.castShadow = true;
    wrap.add(m);
    return wrap;
  }
  if (kind === 'helmet') {
    const mat = new THREE.MeshLambertMaterial({ color: colorHex || 0xC62828 });
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.53), mat);
    m.scale.set(1.06, 1.12, 1.2);           // big enough to cover the hair
    m.position.set(0, 0.118, -0.014);
    m.rotation.x = -0.32;                   // open at the face, low at the back of the neck
    m.castShadow = true;
    wrap.add(m);
    return wrap;
  }
  return null;
}

function buildMask(THREE, s) {
  const wrap = new THREE.Group();
  wrap.scale.setScalar(s === undefined ? 0.01 : s);
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.03),
    new THREE.MeshLambertMaterial({ color: 0xF2F2F2 }));
  m.position.set(0, 0.015, FACE_Z * 0.115);
  wrap.add(m);
  return wrap;
}

// VN street accessories, modeled in METERS with the origin at the bone they
// hang from, so the same geometry works on the 100x Quaternius armature chain
// and the ~1x muon rigs (the wrapper divides the bone world scale out):
//   aodai — áo dài skirt over the pants (Hips), khan — khăn vấn head scarf
//   (Head), hs — red scarf + chest flap (Chest), bag — school book bag (Chest).
const _accGeo = new Map(), _accMats = new Map();
function accGeo(THREE, kind) {
  let g = _accGeo.get(kind);
  if (g !== undefined) return g;
  g = null;
  if (kind === 'aodai') {
    const c = new THREE.CylinderGeometry(0.155, 0.235, 0.74, 10);
    c.translate(0, -0.37, 0);
    g = { geo: c, bone: 'Hips' };
  } else if (kind === 'khan') {
    const t = new THREE.TorusGeometry(0.1, 0.04, 8, 14);
    t.rotateX(Math.PI / 2); t.translate(0, 0.125, 0);
    const k = new THREE.SphereGeometry(0.035, 8, 6);
    k.translate(0, 0.165, 0.05);
    g = { geo: BGU.mergeGeometries([t, k], false), bone: 'Head' };
  } else if (kind === 'hs') {
    const t = new THREE.TorusGeometry(0.07, 0.021, 6, 12);
    t.rotateX(Math.PI / 2); t.translate(0, 0.075, 0.01);
    const f = new THREE.BoxGeometry(0.14, 0.17, 0.012);
    f.translate(0, -0.045, 0.088);
    g = { geo: BGU.mergeGeometries([t, f], false), bone: 'Chest' };
  } else if (kind === 'bag') {
    const b = new THREE.BoxGeometry(0.23, 0.26, 0.1);
    b.translate(0, -0.02, -0.125);
    g = { geo: b, bone: 'Chest' };
  }
  _accGeo.set(kind, g);
  return g;
}
function buildAcc(THREE, kind, colorHex, armScale) {
  const a = colorHex === null || colorHex === undefined ? null : accGeo(THREE, kind);
  if (!a) return null;
  const key = kind + '|' + colorHex;
  let mat = _accMats.get(key);
  if (!mat) _accMats.set(key, mat = new THREE.MeshLambertMaterial({ color: colorHex }));
  const wrap = new THREE.Group();
  wrap.scale.setScalar(1 / (armScale || 100));
  const m = new THREE.Mesh(a.geo, mat);
  m.castShadow = true;
  wrap.add(m);
  wrap.userData.accBone = a.bone;
  return wrap;
}

const LOCO = { walk: 1, walkF: 1, jog: 1, run: 1, pushbike: 1, umb: 1 };
function spawnChar(lib, tplIdx, opts) {
  opts = opts || {};
  const THREE = lib.THREE;
  const idx = ((tplIdx % lib.count) + lib.count) % lib.count;
  const tpl = lib.templates[idx];
  const palette = opts.palette || lib.randomColors(Math.random);
  const inst = skelClone(tpl.scene);
  let pi = 0, sm = null;
  const unpainted = [];                 // unmerged rigs: [geo, role] per mesh
  // per-character buffers for the full (0) and the distant (1) body, painted
  // with this character's colours the first time that level is shown
  const lodGeo = [null, null];
  function paintedGeo(lod) {
    if (lodGeo[lod]) return lodGeo[lod];
    if (lod && !tpl.low) tpl.low = decimateSkinned(tpl.full, tpl.parts, tpl.unit * 0.042);
    const src = lod ? tpl.low : { geo: tpl.full, parts: tpl.parts };
    // positions, normals and weights are shared; only the colours are private
    const geo = new THREE.BufferGeometry();
    for (const k of Object.keys(src.geo.attributes)) geo.setAttribute(k, k === 'color' ? src.geo.attributes[k].clone() : src.geo.attributes[k]);
    if (src.geo.index) geo.setIndex(src.geo.index);
    for (const q of src.parts) {
      const hx = colorOf(q.role, palette);
      if (hx !== null && geo.attributes.color) paintRange(geo.attributes.color, hx, q.start, q.count);
    }
    return (lodGeo[lod] = geo);
  }
  inst.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    if (!sm) sm = o;
    if (tpl.merged) {                             // one mesh, per-part vertex ranges
      o.geometry = paintedGeo(opts.lod ? 1 : 0);
      o.castShadow = opts.shadow !== false;
      return;
    }
    const geo = o.geometry.clone();               // per-character buffers
    {
      const p = tpl.parts[pi++] || { role: 'keep' };
      const hex = colorOf(p.role, palette);
      if (hex !== null) paintGeo(geo, hex);
      unpainted.push({ geo, role: p.role });      // VIEC r2: dress() repaints
    }
    o.geometry = geo;
    o.castShadow = opts.shadow !== false;
  });
  const mixer = new THREE.AnimationMixer(inst);
  const char = {
    tplIdx: idx, group: inst, mixer, sm, palette,
    actions: {}, action: null, pose: null, speed: 0, rate: 1,
    headBone: inst.getObjectByName('Head') || null,
  };
  if (unpainted.length) char._unp = unpainted;
  // accessories: wrapper scale undoes the rig's bone-space world scale
  const accS = 1 / (tpl.armScale || 100);
  if (opts.hat) {
    const h = buildHat(THREE, lib, opts.hat, opts.hatColor, accS);
    if (h) ((char.headBone || inst).add(h), char.hat = h);
  }
  if (opts.mask) {
    const mk = buildMask(THREE, accS);
    (char.headBone || inst).add(mk);
    char.mask = mk;
  }
  if (opts.acc) {
    char.accs = [];
    for (const kind of Object.keys(opts.acc)) {
      const a = buildAcc(THREE, kind, opts.acc[kind], tpl.armScale);
      if (!a) continue;
      (inst.getObjectByName(a.userData.accBone) || inst).add(a);
      char.accs.push(a);
    }
  }
  inst.scale.setScalar(opts.scale || 1);

  function applyRate() {
    const base = SPEED_BASE[char.pose] || 1;
    char.rate = base > 1
      ? Math.min(2.2, Math.max(0.25, char.speed / base)) : 1;
    if (char.action) char.action.setEffectiveTimeScale(char.rate);
  }
  char.setPose = function (pose, fade) {
    if (char.pose === pose && char.action) return;
    const cn = lib.clipFor(pose, idx);
    const clip = lib.clips[cn];
    if (!clip) return;
    let a = char.actions[cn];
    if (!a) { a = char.mixer.clipAction(clip); char.actions[cn] = a; }
    const prev = char.action, prevPose = char.pose;
    char.pose = pose;
    char.action = a;
    applyRate();
    a.reset();
    // locomotion -> locomotion (walk/jog/run): start the new clip at the same
    // normalised gait phase so the feet do not pop/restart on the switch
    // (natural-movement; assumes the UAL loops share their cycle start).
    if (prev && prev !== a && LOCO[pose] && LOCO[prevPose] && prev.getClip().duration > 0)
      a.time = (prev.time / prev.getClip().duration) * a.getClip().duration;
    a.play();
    a.setEffectiveWeight(1);
    if (prev && prev !== a) prev.crossFadeTo(a, fade === undefined ? 0.25 : fade, false);
  };
  char.setSpeed = function (speed) { char.speed = speed || 0; applyRate(); };
  char.update = function (dt) { mixer.update(dt); };
  // distance detail (39_trim.js / CharRenderer): 0 = full body, 1 = low polygon
  char.lod = tpl.merged && opts.lod ? 1 : 0;
  char.setLod = function (lod) {
    if (!tpl.merged || lod === char.lod) return;
    char.lod = lod; sm.geometry = paintedGeo(lod);
  };
  // change clothes on the spot: repaints this character's own colour buffers
  char.dress = function (over) {
    Object.assign(palette, over);
    // VIEC r2: unmerged rigs paint per-mesh at spawn — repaint those buffers
    // too, or setPoncho() left them in their original colours for ever
    if (char._unp) for (const u of char._unp) {
      const hx = colorOf(u.role, palette);
      if (hx !== null) paintGeo(u.geo, hx);
    }
    if (!tpl.merged) return;
    for (let l = 0; l < 2; l++) {
      if (!lodGeo[l] || !lodGeo[l].attributes.color) continue;
      const parts = (l ? tpl.low : tpl).parts;
      for (const q of parts) { const hx = colorOf(q.role, palette); if (hx !== null) paintRange(lodGeo[l].attributes.color, hx, q.start, q.count); }
    }
  };
  char.cast = true;
  const casters = [];
  inst.traverse((o) => { if (o.isMesh && o.castShadow) casters.push(o); });
  char.setCast = function (on) {
    if (on === char.cast) return;
    char.cast = on; for (const o of casters) o.castShadow = on;
  };
  inst.userData.char = char;
  char.dispose = function () {
    for (const g of lodGeo) if (g) g.dispose();
    inst.traverse((o) => { if (o.isSkinnedMesh) o.geometry.dispose(); });
  };
  if (opts.pose) char.setPose(opts.pose, 0);
  else char.setPose('stand', 0);
  return char;
}

// ---- baked impostors for far humans ----------------------------------------
const _bakeCache = new Map();
const BAKE_T = {
  stand: 0.3, walk: 0.42, walkF: 0.42, jog: 0.35, run: 0.3,
  sit: 0.5, crouch: 0.5, drive: 0.5, push: 0.5, pushbike: 0.42, tai: 0.3,
  umb: 0.42, raise: 0.3,
};

function hatGeometry(THREE, hat) {
  if (hat === 1) {
    const g = new THREE.ConeGeometry(0.34, 0.30, 12);   // matches buildHat cone
    g.translate(0, 0.235, 0);
    return g;
  }
  if (hat === 2) {
    const g = new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    g.scale(1, 0.96, 1.1);
    g.translate(0, 0.085, -0.005);
    return g;
  }
  return null;
}

function seeded(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

// bake one (template, pose, hat) into a static vertex-colored geometry:
// CPU-apply skinning per primitive (same math as the GPU path), then merge
// all primitives into one static BufferGeometry for InstancedMesh impostors.
const _bv4 = new THREE.Vector4();
// dress: {shirt, pants, hat} colours for a uniform, else the template's own mix
function bakePose(lib, tplIdx, pose, hat, dress) {
  const key = tplIdx + '|' + pose + '|' + (hat || 0) + (dress ? '|' + JSON.stringify(dress) : '');
  const hit = _bakeCache.get(key);
  if (hit) return hit;
  const THREE = lib.THREE;
  const idx = ((tplIdx % lib.count) + lib.count) % lib.count;
  const tpl = lib.templates[idx];
  const inst = skelClone(tpl.scene);
  const clip = lib.clips[lib.clipFor(pose, idx)];
  if (clip) {
    const mixer = new THREE.AnimationMixer(inst);
    const a = mixer.clipAction(clip);
    a.play();
    mixer.update((BAKE_T[pose] || 0.4) * clip.duration);
  }
  inst.updateMatrixWorld(true);
  // probe_4j: one template can carry SEVERAL skeletons (tpl7: 10 skinned
  // meshes, sameSkel=false). Skinning every primitive with sm0's bone
  // matrices shreds the other skeletons' meshes — the GPU near path skins
  // each SkinnedMesh with its OWN skeleton. Build the matrix palette per
  // skinned mesh instead.
  const matPalette = (sm) => {
    const sk = sm.skeleton, ms = [];
    for (let i = 0; i < sk.bones.length; i++)
      ms[i] = new THREE.Matrix4().multiplyMatrices(sk.bones[i].matrixWorld,
        sk.boneInverses[i]);
    return ms;
  };
  // VN templates bake their source colours (uniforms, textures): a far figure
  // keeps them unless the caller dressed it with an explicit shirt colour.
  const palette = tpl.vn && !(dress && dress.shirt)
    ? { skin: null, shirt: null, pants: null, shoes: null, hair: null }
    : lib.randomColors(seeded(idx * 2654435761 + 7919), dress);
  const accS = 1 / (tpl.armScale || 100);
  const p4 = new THREE.Vector4(), acc = new THREE.Vector4();
  const baked = [];
  let pi = 0;
  inst.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const mats = matPalette(o);
    const p = tpl.merged ? null : (tpl.parts[pi++] || { role: 'keep' });
    const src = o.geometry;
    const pos = src.attributes.position;
    const sia = src.attributes.skinIndex.array;
    const sw = src.attributes.skinWeight;       // may be normalized bytes
    const out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      p4.set(pos.getX(i), pos.getY(i), pos.getZ(i), 1);
      acc.set(0, 0, 0, 0);
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k);
        if (w <= 0) continue;
        acc.add(_bv4.copy(p4).applyMatrix4(mats[sia[i * 4 + k]]).multiplyScalar(w));
      }
      out[i * 3] = acc.x; out[i * 3 + 1] = acc.y; out[i * 3 + 2] = acc.z;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(out, 3));
    // colour per part range (merged template) or per mesh (unmerged)
    const carr = new Float32Array(pos.count * 3);
    const srcC = src.attributes.color;
    const ranges = tpl.merged ? tpl.parts : [{ role: p.role, start: 0, count: pos.count }];
    for (const q of ranges) {
      const hex = colorOf(q.role, palette);
      if (hex === null && srcC) {                                // keep original
        for (let i = q.start; i < q.start + q.count; i++) { carr[i * 3] = srcC.getX(i); carr[i * 3 + 1] = srcC.getY(i); carr[i * 3 + 2] = srcC.getZ(i); }
      } else {
        const c = new THREE.Color(hex !== null ? hex : 0xffffff);
        for (let i = q.start; i < q.start + q.count; i++) { carr[i * 3] = c.r; carr[i * 3 + 1] = c.g; carr[i * 3 + 2] = c.b; }
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(carr, 3));
    // the triangles come from the index: without it consecutive vertices were
    // drawn as faces and every baked figure looked torn to shreds
    if (src.index) g.setIndex(src.index.clone());
    baked.push(g);
  });
  if (hat) {
    const hb = inst.getObjectByName('Head');
    let hg = hatGeometry(THREE, hat);
    if (hg && hb) {
      hg = hg.toNonIndexed();
      hg.deleteAttribute('uv');
      hg.deleteAttribute('normal');
      // hatGeometry is metric and hb.matrixWorld carries the armature scale
      // (100 on Quaternius, ~1 on the muon pack), so undo it like buildHat's
      // wrapper does (near path)
      hg.applyMatrix4(new THREE.Matrix4()
        .multiplyMatrices(hb.matrixWorld, new THREE.Matrix4().makeScale(accS, accS, accS)));
      const n = hg.attributes.position.count;
      const carr = new Float32Array(n * 3);
      const c = new THREE.Color(dress && dress.hat ? dress.hat : hat === 1 ? CONE_COLOR : 0xC62828);
      for (let i = 0; i < n; i++) { carr[i * 3] = c.r; carr[i * 3 + 1] = c.g; carr[i * 3 + 2] = c.b; }
      hg.setAttribute('color', new THREE.BufferAttribute(carr, 3));
      if (baked.length && baked[0].index) hg.setIndex([...Array(n).keys()]);   // merge wants all indexed or none
      baked.push(hg);
    }
  }
  // VN street accessories (dress.acc: {kind: colorHex}), same metric->bone
  // transform as the hat above
  if (dress && dress.acc) {
    for (const kind of Object.keys(dress.acc)) {
      const hx = dress.acc[kind];
      const a = hx === null || hx === undefined ? null : accGeo(THREE, kind);
      if (!a) continue;
      const bn = inst.getObjectByName(a.bone);
      if (!bn) continue;
      let g = a.geo.toNonIndexed();
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      g.applyMatrix4(new THREE.Matrix4()
        .multiplyMatrices(bn.matrixWorld, new THREE.Matrix4().makeScale(accS, accS, accS)));
      const n = g.attributes.position.count;
      const carr = new Float32Array(n * 3);
      const c = new THREE.Color(hx);
      for (let i = 0; i < n; i++) { carr[i * 3] = c.r; carr[i * 3 + 1] = c.g; carr[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(carr, 3));
      if (baked.length && baked[0].index) g.setIndex([...Array(n).keys()]);
      baked.push(g);
    }
  }
  let outGeo = baked.length === 1 ? baked[0] : BGU.mergeGeometries(baked, false);
  if (!outGeo) throw new Error('bake merge failed ' + key);
  outGeo.computeVertexNormals();
  _bakeCache.set(key, outGeo);
  return outGeo;
}

// ---- distance renderer: ≤maxNear skinned clones, rest = baked impostors ------
// Impostors beyond this distance are not drawn at all: a 1.7 m figure is a
// pixel or two there and mostly lost in the fog.
const FAR = 240, FAR2 = FAR * FAR;
// Skinned rigs past RIG_SH stop casting (a few shadow texels); hysteresis on
// the way back so pacing walkers do not flicker the flag.
const RIG_SH = 45, RIG_SH2 = RIG_SH * RIG_SH;
// Low-polygon rig past this distance (4 cm features = 2 px there).
const RIG_LOD = 14, RIG_LOD2 = RIG_LOD * RIG_LOD;
// Impostor detail: grid size of the vertex clustering per level, and where the
// coarser level takes over.
const IMP_CELL = [0.045, 0.085], IMP_LOD2 = 55 * 55;

const _impCache = new Map();
function impostorGeo(lib, e, lod) {
  const dk = e.dress ? '|' + JSON.stringify(e.dress) : '';
  const key = lib.uid + '|' + e.tpl + '|' + e.pose + '|' + (e.hat || 0) + dk + '|' + lod;
  let g = _impCache.get(key);
  if (!g) _impCache.set(key, g = decimate(bakePose(lib, e.tpl, e.pose, e.hat, e.dress), IMP_CELL[lod]));
  return g;
}

function CharRenderer(lib, parent) {
  const THREE = lib.THREE;
  const entries = [];
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(),
    _v = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  let selTimer = 0, tick = 0;

  // Impostors live in TWO BatchedMeshes (one per detail level): every baked
  // figure is a geometry in it, every distant person an instance. One draw call
  // instead of one per (template, pose, hat), culled per person against the
  // camera and the sun box. Only the nearer level casts shadows, like the rigs.
  const batches = [null, null];
  const geoIds = new Map();
  function geoId(e, lod) {
    const key = e.tpl + '|' + e.pose + '|' + (e.hat || 0) +
      (e.dress ? '|' + JSON.stringify(e.dress) : '') + '|' + lod;
    let id = geoIds.get(key);
    if (id !== undefined) return id;
    const g = impostorGeo(lib, e, lod), n = g.attributes.position.count;
    let batch = batches[lod];
    if (!batch) {
      // 256 geometry slots: the VN dress variants add baked-combination keys
      batch = batches[lod] = new THREE.BatchedMesh(256, 65536, 0, new THREE.MeshLambertMaterial({ vertexColors: true }));
      batch.name = 'crowd_far' + lod; batch.frustumCulled = false; batch.sortObjects = false;
      batch.castShadow = lod === 0; batch.receiveShadow = false;
      parent.add(batch);
    }
    if (batch.unusedVertexCount < n) batch.setGeometrySize(batch._maxVertexCount * 2 + n, 0);
    id = batch.addGeometry(g);
    geoIds.set(key, id);
    return id;
  }
  function showImpostor(e) {
    const lod = e.d2 > IMP_LOD2 * (e.lod === 1 ? 0.8 : 1) ? 1 : 0;
    if (e.slot !== null && e.lod !== lod) { batches[e.lod].deleteInstance(e.slot); e.slot = null; }
    if (e.slot === null || e.kPose !== e.pose || e.kHat !== e.hat || e.kDress !== e.dress) {
      const id = geoId(e, lod), batch = batches[lod];
      if (e.slot === null) {
        if (batch.instanceCount >= batch.maxInstanceCount) batch.setInstanceCount(batch.maxInstanceCount * 2);
        e.slot = batch.addInstance(id); e.mx = NaN; e.shown = true;
      } else batch.setGeometryIdAt(e.slot, id);
      e.lod = lod; e.kPose = e.pose; e.kHat = e.hat; e.kDress = e.dress;
    }
    const batch = batches[lod];
    if (!e.shown) { batch.setVisibleAt(e.slot, true); e.shown = true; }
    if (e.mx === e.x && e.my === e.y && e.mz === e.z && e.mh === e.heading) return;
    e.mx = e.x; e.my = e.y; e.mz = e.z; e.mh = e.heading;
    _e.set(0, e.heading, 0);
    _q.setFromEuler(_e);
    _m4.compose(_v.set(e.x, e.y, e.z), _q, _s.setScalar(e.scale));
    batch.setMatrixAt(e.slot, _m4);
  }
  function hideImpostor(e) { if (e.shown) { batches[e.lod].setVisibleAt(e.slot, false); e.shown = false; } }

  // Q4 item 7: hoisted comparator + in-place sort — select() ran every 0.2 s
  // and the old slice().sort(closure) allocated a full array copy + a new
  // closure each time. Nothing outside CharRenderer reads `entries` order
  // (all loops are order-independent; walkers hold direct entry refs).
  const byD2 = (a, b) => a.d2 - b.d2;
  function select(maxNear) {
    entries.sort(byD2);
    if (!entries.length) return;
    const thresh = entries[Math.min(maxNear, entries.length) - 1].d2;
    let nearCount = 0;
    for (const e of entries) {
      // full skinned rigs only within FAR: the "nearest 40" may be 700 m away
      const stay = e.near && e.d2 <= thresh * 1.4 && e.d2 <= FAR2 && nearCount < maxNear + 6;
      const enter = !e.near && e.d2 <= thresh && e.d2 <= FAR2;
      e.near = stay || enter;
      if (e.near) nearCount++;
    }
  }

  const api = {
    entries,
    add(spec) {
      const e = Object.assign({
        x: 0, y: 0, z: 0, heading: 0, speed: 0, pose: 'stand', scale: 1,
        d2: 1e18, near: false, char: null, slot: null, hat: 0, hatColor: 0,
        mask: false, palette: null, dress: null,
      }, spec);
      entries.push(e);
      return e;
    },
    set(e, x, y, z, heading, speed) {
      e.x = x; e.y = y; e.z = z;
      if (heading !== undefined) e.heading = heading;
      if (speed !== undefined) e.speed = speed;
    },
    setPose(e, pose) { if (e.pose !== pose) e.pose = pose; },
    // cam (optional): people behind it are animated at a third of the rate
    update(dt, camX, camZ, maxNear, cam) {
      maxNear = maxNear || 40;
      tick++;
      const ce = cam ? cam.matrixWorld.elements : null;
      for (const e of entries) {
        const dx = e.x - camX, dz = e.z - camZ;
        e.d2 = dx * dx + dz * dz;
      }
      selTimer -= dt;
      if (selTimer <= 0) { select(maxNear); selTimer = 0.2; }
      for (const e of entries) {
        if (e.near) {
          if (!e.char) {
            e.char = lib.spawn(e.tpl, {
              palette: e.palette,
              hat: e.hat === 1 ? 'cone' : e.hat === 2 ? 'helmet' : null,
              hatColor: e.hatColor, mask: e.mask, scale: e.scale, pose: e.pose,
              acc: e.dress ? e.dress.acc : null,
              lod: e.d2 > RIG_LOD2,
            });
            e.char.managed = true;
            parent.add(e.char.group);
          } else if (e.char.group.parent !== parent) {
            parent.add(e.char.group);
          }
          e.char.group.visible = true;
          e.char.group.position.set(e.x, e.y, e.z);
          e.char.group.rotation.y = e.heading;
          if (e.char.pose !== e.pose) e.char.setPose(e.pose, 0.3);
          e.char.setSpeed(e.speed);
          e.lag = (e.lag || 0) + dt;
          // behind the camera and not next to it: every third step is enough
          const back = ce !== null && e.d2 > 36 && (e.x - camX) * ce[8] + (e.z - camZ) * ce[10] > 2;
          const run = !back || (tick + e.char.tplIdx) % 3 === 0;
          if (run) { e.char.update(e.lag); e.lag = 0; }
          if (e.d2 > RIG_LOD2 * (e.char.lod ? 1 : 1.3)) e.char.setLod(1);
          else if (e.d2 < RIG_LOD2) e.char.setLod(0);
          const wasCast = e.shCast !== false;
          const cast = e.d2 <= RIG_SH2 * (wasCast ? 1.44 : 1.0);
          if (cast !== wasCast) { e.shCast = cast; e.char.setCast(cast); }
          hideImpostor(e);
        } else {
          if (e.char) { e.char.group.visible = false; parent.remove(e.char.group); }
          if (e.d2 > FAR2) { hideImpostor(e); continue; }
          showImpostor(e);
        }
      }
    },
    stats() {
      let near = 0, built = 0, imp = 0, drawn = 0;
      for (const e of entries) { if (e.near) near++; if (e.char) built++; if (e.shown) imp++; }
      drawn = imp;
      return { total: entries.length, near, built, impostors: imp, drawn };
    },
  };
  return api;
}

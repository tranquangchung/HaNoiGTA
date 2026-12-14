// 30_player.js — third-person player: original courier character, procedural
// walk/run/jump, spring orbit camera, on-foot collision, enter/exit vehicles,
// autopilot hook for demo mode.
import { KIT, TUN, clamp, lerp, damp, angLerp } from './00_const.js';
import { setVehicleWorld, setKnockables, vehiclesNear, createKnockables, collideCircle, applyImpact, collideVehicleBodies } from './32_vehicles.js';
import { getLib } from '../world/35_chars.js';

const EMPTY_INPUT = { f: 0, b: 0, left: 0, right: 0, run: 0, brake: 0, jump: 0,
  enter: 0, mouseDx: 0, mouseDy: 0 };

function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ---- original character: "Minh", young food courier -----------------------
// Helmet slung on the back (not worn), red scarf, gold delivery backpack.
// Rig: hips -> torso -> (head, armL/R); legs hang from hips. Faces +z.
function buildCharacter(THREE) {
  const lam = (c) => new THREE.MeshLambertMaterial({ color: c });
  const mShirt = lam(KIT.shirt[1]), mPants = lam(KIT.denim), mSkin = lam(KIT.skin);
  const mHair = lam(KIT.hair), mShoe = lam(KIT.steelDark), mScarf = lam(KIT.uiRed);
  const mPack = lam(KIT.uiGold), mHelmet = lam(KIT.line), mStripe = lam(KIT.uiRed);
  const mEye = lam(0x201612), mBag = lam(KIT.shutter);
  const B = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);

  const rig = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  rig.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);
  const chest = B(0.34, 0.50, 0.22, mShirt); chest.position.y = 0.27; torso.add(chest);
  const shoulders = B(0.40, 0.12, 0.24, mShirt); shoulders.position.y = 0.50; torso.add(shoulders);
  const belt = B(0.35, 0.08, 0.23, mPants); belt.position.y = 0.02; torso.add(belt);

  const headG = new THREE.Group(); headG.position.y = 0.60; torso.add(headG);
  const neck = B(0.10, 0.08, 0.10, mSkin); neck.position.y = 0.02; headG.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), mSkin);
  head.position.y = 0.15; head.scale.set(0.92, 1.05, 0.98); headG.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mHair);
  hair.position.y = 0.165; hair.scale.set(0.95, 1.0, 1.0); headG.add(hair);
  const fringe = B(0.16, 0.03, 0.05, mHair); fringe.position.set(0, 0.21, 0.09); headG.add(fringe);
  const eyeL = B(0.025, 0.035, 0.02, mEye); eyeL.position.set(0.045, 0.15, 0.105); headG.add(eyeL);
  const eyeR = B(0.025, 0.035, 0.02, mEye); eyeR.position.set(-0.045, 0.15, 0.105); headG.add(eyeR);

  // delivery backpack + helmet slung on the back
  const pack = B(0.26, 0.30, 0.13, mPack); pack.position.set(0, 0.30, -0.19); torso.add(pack);
  const packFlap = B(0.27, 0.10, 0.14, mBag); packFlap.position.set(0, 0.40, -0.19); torso.add(packFlap);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), mHelmet);
  // helmet hooked on the pack's left side (courier carry); keeps the neck
  // area free so the scarf trail never tangles in it
  helmet.position.set(-0.20, 0.30, -0.26); helmet.scale.set(1, 0.82, 1); torso.add(helmet);
  const hStripe = B(0.05, 0.20, 0.26, mStripe); hStripe.position.set(-0.20, 0.31, -0.26); torso.add(hStripe);

  // worn on the head while riding (rider helmet must read in close-ups);
  // slung on the pack when on foot
  function wearHelmet() {
    helmet.position.set(0, 0.83, 0.01);          // torso-local: headG(0.60) + 0.23
    helmet.scale.set(1.12, 0.78, 1.1);
    hStripe.position.set(0, 0.835, 0.01);
  }
  function carryHelmet() {
    helmet.position.set(-0.20, 0.30, -0.26);
    helmet.scale.set(1, 0.82, 1);
    hStripe.position.set(-0.20, 0.31, -0.26);
  }

  // scarf: neck ring + 3 trailing segments (simulated in update)
  const scarfRing = B(0.16, 0.07, 0.16, mScarf); scarfRing.position.y = 0.56; torso.add(scarfRing);
  const scarfSegs = [];
  for (let i = 0; i < 3; i++) {
    const s = B(0.11 - i * 0.02, 0.05, 0.16, mScarf);
    s.position.set(0, 0.48 - i * 0.05, -0.16 - i * 0.09);
    torso.add(s);
    scarfSegs.push({ mesh: s, px: 0, py: 0.48 - i * 0.05, pz: -0.16 - i * 0.09 });
  }

  function makeArm(side) {
    const sh = new THREE.Group(); sh.position.set(0.21 * side, 0.47, 0); torso.add(sh);
    const up = B(0.09, 0.28, 0.09, mShirt); up.position.y = -0.14; sh.add(up);
    const el = new THREE.Group(); el.position.y = -0.28; sh.add(el);
    const fo = B(0.08, 0.26, 0.08, mSkin); fo.position.y = -0.13; el.add(fo);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mSkin);
    hand.position.y = -0.28; el.add(hand);
    return { sh, el, hand };   // hand ref for rider arm IK (batch 2026-12-09)
  }
  function makeLeg(side) {
    const hip = new THREE.Group(); hip.position.set(0.10 * side, 0, 0); hips.add(hip);
    const th = B(0.12, 0.40, 0.12, mPants); th.position.y = -0.20; hip.add(th);
    const kn = new THREE.Group(); kn.position.y = -0.40; hip.add(kn);
    const sn = B(0.10, 0.38, 0.10, mPants); sn.position.y = -0.19; kn.add(sn);
    const ft = B(0.10, 0.07, 0.24, mShoe); ft.position.set(0, -0.40, 0.06); kn.add(ft);
    return { hip, kn };
  }
  const armL = makeArm(1), armR = makeArm(-1);
  const legL = makeLeg(1), legR = makeLeg(-1);

  return { rig, hips, torso, headG, armL, armR, legL, legR, scarfSegs, mScarf,
           helmet, hStripe, wearHelmet, carryHelmet };
}

// Procedural pose: walk/run cycle from `phase`, run blend, jump tuck, idle breath.
function poseCharacter(ch, o) {
  // o = { phase, amp, runF, air, breath, t, rider }
  const { phase, amp, runF, air, t } = o;
  if (o.rider) {
    ch.legL.hip.rotation.x = -1.15; ch.legR.hip.rotation.x = -1.15;
    ch.legL.kn.rotation.x = 1.25; ch.legR.kn.rotation.x = 1.25;
    ch.armL.sh.rotation.x = -0.95; ch.armR.sh.rotation.x = -0.95;
    ch.armL.el.rotation.x = -0.25; ch.armR.el.rotation.x = -0.25;
    ch.torso.rotation.x = 0.12;
    ch.hips.rotation.x = 0;
    return;
  }
  const swing = Math.sin(phase), swing2 = Math.sin(phase + Math.PI);
  if (air) {
    ch.legL.hip.rotation.x = -0.85; ch.legR.hip.rotation.x = -0.35;
    ch.legL.kn.rotation.x = 1.35; ch.legR.kn.rotation.x = 0.55;
    ch.armL.sh.rotation.x = -0.5; ch.armR.sh.rotation.x = 0.4;
    ch.torso.rotation.x = 0.1;
  } else {
    ch.legL.hip.rotation.x = -swing * amp;
    ch.legR.hip.rotation.x = -swing2 * amp;
    ch.legL.kn.rotation.x = clamp(Math.sin(phase + 2.1), 0, 1) * amp * 1.35 + 0.06;
    ch.legR.kn.rotation.x = clamp(Math.sin(phase + Math.PI + 2.1), 0, 1) * amp * 1.35 + 0.06;
    ch.armL.sh.rotation.x = swing * amp * 0.75;
    ch.armR.sh.rotation.x = swing2 * amp * 0.75;
    ch.armL.el.rotation.x = -0.35 - amp * 0.3;
    ch.armR.el.rotation.x = -0.35 - amp * 0.3;
    ch.torso.rotation.x = runF * 0.24;
    ch.torso.rotation.z = swing * 0.04;
  }
  // idle breath + head bob
  const br = o.rider ? 0 : Math.sin(t * 1.9) * 0.012;
  ch.torso.scale.y = 1 + br;
  ch.headG.rotation.y = o.rider ? 0 : Math.sin(t * 0.6) * 0.06;
  ch.headG.rotation.x = o.rider ? 0.05 : -runF * 0.1;
}

// ---- camera occlusion helpers (GX78 BUG9301/BUG9311) ------------------------
// Normalise any collider box shape ({min/max} Vector3, {x0..}, {minX..},
// lowercase {minx..} as SpatialHash.add() builds) to one flat record; y left
// undefined => always blocks (same back-compat rule as normAABB in
// 32_vehicles.js). city.colliders.query() only ever returns the lowercase
// shape, so the other branches are defensive.
function camBoxNorm(a) {
  if (!a) return null;
  if (a.min && a.max) return { x0: a.min.x, z0: a.min.z, x1: a.max.x, z1: a.max.z, y0: a.min.y, y1: a.max.y };
  if (a.x0 !== undefined) return { x0: a.x0, z0: a.z0, x1: a.x1, z1: a.z1 };
  if (a.minX !== undefined) return { x0: a.minX, z0: a.minZ, x1: a.maxX, z1: a.maxZ, y0: a.miny, y1: a.maxy };
  if (a.minx !== undefined) return { x0: a.minx, z0: a.minz, x1: a.maxx, z1: a.maxz, y0: a.miny, y1: a.maxy };
  return null;
}
// Crossing-number point-in-ring test — same inside rule as ringNearest().
function camPtInRing(ring, x, z) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0], az = ring[j][1];
    if ((ring[i][1] > z) !== (az > z) &&
        x < (ax - ring[i][0]) * (z - ring[i][1]) / (az - ring[i][1]) + ring[i][0]) inside = !inside;
  }
  return inside;
}

// ---- createPlayer(THREE, city, opts) --------------------------------------

// REL11: fraction (0.25..1) of the head->camera offset that stays clear of collider
// boxes (AABB, or footprint polygon when given). Boxes containing the head itself
// (arcades, eaves) are ignored so the camera never collapses under an awning.
function inRing(ring, x, z) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
// pz13/F2 r4 (DP 11:16Z): no-respawn / no-bounce-decay zones. Zone B was a
// collision-pinball trap (respawn (81.8,385.9) sat INSIDE it -> died x4 in r3)
// and the NE sidewalk is a repeated zn02-villa wall-crash strip (3 deaths in
// r3). Teleport fans (respawn safe-spot, stuck-breaker) must not land inside.
const BAD_ZONES = [
  [53, 341, 99, 388],     // zone B  (56-96, 344-385) + 3 m margin
  [208, 418, 406, 515],   // NE sidewalk (211-403, 421-512) + 3 m margin
  // r5 (F1 for F2, DP 12:16Z): TAY wall-grind corridor from the r4 map —
  // all 4 r4 stucks were scooter KeyW/KeyA here ((58,387),(78,404),(65,467),
  // (60,492)); respawn/breaker must not drop the rider back in. Rings + hitC
  // stay as-is (DP caveat); the breaker fan got a badZone-free fallback below
  // so wider zones cannot hard-fail the escape (new STUCK).
  [-3, 328, 63, 470],     // TAY strip A WIDENED (r5 gate: drains (58.5,330.1)
                          // z<339 + (58.2,458.6) z>399 sat outside the old
                          // rect; T2 13:57Z (d): x>=-3, z 328-470)
  [52, 447, 68, 470],     // TAY strip B (55-65, 450-467) + 3 m margin
  [55, 384, 81, 495],     // TAY stuck corridor (58-78, 387-492) + 3 m margin
  // r6 (T2 13:57Z (2)(d)): DONG BAC death cluster — respawn kept landing IN
  // it (deaths (241.5,587.1),(241.3,587.8),(246.4,583.1),(207.7,571.7),
  // (156.9,527.4)); CLIP zn02-villa x3 + unnamed MeshStandardMaterial x12
  // sit inside. The r5 breaker fallback (badZone-free pass) keeps the
  // escape alive despite this wide rect.
  [156, 526, 253, 601],   // DB cluster (156-253, 526-601)
];
function badZone(x, z) {
  for (const [x0, z0, x1, z1] of BAD_ZONES)
    if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return true;
  return false;
}
function boxHas(it, x, y, z, m) {
  if (y > it.maxy + 1.6 || y < it.miny - 0.5) return false;
  if (x < it.minx - m || x > it.maxx + m || z < it.minz - m || z > it.maxz + m) return false;
  return it.poly ? inRing(it.poly, x, z) : true;
}
// [F8/F3 v11fix 14:57Z] Co che CHUNG camera-vs-mesh tren luoi tam giac
// solidRay (khong loc ten/loai mesh — ruling CLAUDE 14:02Z). Buoc R: ray tu
// head ve camera, cham mat dat can nhat -> keo camera truoc no (margin 0.45 >
// nguong ENCL 0.3 cua detector pz14_long.cjs:92-104). Buoc C: lai detector
// 6 truc far 0.65 (Fix 3e - margin probe cam_nhanh) tai vi tri camera cuoi — con mat gan thi keo ve sat head
// (huong F5 14:12Z muc (1),(3): head trong solid -> bo qua, khong teleport).
// Box REL11 (city.colliders) giu nguyen, lam bu cho InstancedMesh (F5 muc (4)).
const SR_MARGIN = 0.45;
// [F8 v11fix 15:45Z] San ca cua nhan gioi han: camera phai cach diem head >= 0.65 m.
// Ly do: mesh than player (buildCharacter) KHONG ten ma detector chinh thuc
// (pz14_long.cjs:99) chi loai tru tiep h.object.name nen THAN BI TINH; hang
// noi 0.33 m (helmet -0.20,0.30,-0.26 -> 0.33) + nguong ENCL 0.3 -> floor 0.65.
// f8_camdbg1 15:35Z: 5 diem ENCL Lambert 0.284 = tu va vong co (camera keo ve 0.33).
const SR_PERSONAL = 0.65;
// [F8 v11fix 17:1xZ Fix 3e] Nguong far cua buoc C: 0.3 (giong he so detector
// chinh thuc) -> 0.65 = margin ENCL cua probe cam_nhanh (F5 muc (d); DP 15:05Z
// "2 bang nay tieu chi encl=0"). Ly do: rest3 (32 diem tinh, stage 3c) con
// 1 ENCL tai villa 19.1,363.1 - hit truc a=0 dist 0.309 (vuot far 0.3 dung
// 9mm) + a=23/45 dist 0.279/0.295 (duong cheo ma 6 truc khong thay). Keo
// camera den khi 6 truc >= 0.65 thi probe sach, detector chinh thuc (far 0.3)
// cang chac chan sach. Chi phi khung: 0 ray moi (van 6 tia, far dai hon).
const SR_FAR = 0.65;
const SR_DIRS = new Float64Array([1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1]);
let srHitOut = null;
function srRayClear(sr, x, y, z) {
  for (let i = 0; i < 6; i++) {
    const o = srHitOut || (srHitOut = {});
    if (sr.rayHit(x, y, z, SR_DIRS[i * 3], SR_DIRS[i * 3 + 1], SR_DIRS[i * 3 + 2], SR_FAR, o)) return false;
  }
  return true;
}
// [F8] Ket qua clearance cho mot phuong huong (rx,ry,rz) tu head: buoc R
// (ray head->cam, margin 0.45) + buoc C (replica detector 6 truc far 0.65 (Fix 3e), keo
// toi 3 lan ve kMin). Tra ve k neu sach, null neu con bi chan o moi k.
function srClearAt(sr, hx, hy, hz, rx, ry, rz, len, kMin) {
  const o = srHitOut || (srHitOut = {});
  let k = 1;
  // head -> camera = (-rx, +ry, -rz)/len (camera O HAM sau dau: py=headY+dy*k);
  // code cu dung -dy/len (tia chi xuong) = bug bo sot che ngai tren duong ray
  if (sr.rayHit(hx, hy, hz, -rx / len, ry / len, -rz / len, len + 0.1, o) && o.t > 0.6) {
    // solid qua gan (o.t < SR_MARGIN + SR_PERSONAL = 1.1 m): keo ve margin 0.45
    // se dat camera < 0.65 -> floor day camera xuyen qua solid -> bao null, orbit
    if ((o.t - SR_MARGIN) / len < kMin) return null;
    k = Math.min(k, (o.t - SR_MARGIN) / len);
  }
  for (let i = 0; i < 3 && k > kMin; i++) {
    if (srRayClear(sr, hx - rx * k, hy + ry * k, hz - rz * k)) break;
    k = Math.max(kMin, k * 0.5);
  }
  return srRayClear(sr, hx - rx * k, hy + ry * k, hz - rz * k) ? k : null;
}
// [F8 sm45 fix] Last resort khi orbit (srClearAt, SR_FAR 0.65) khong tim ra
// huong nao: sm45 DANG LAI XE 508.7,289.2 dir 00-1 (F3 17:48Z msg/F8.txt:129-136):
// kep player-tuong 0.58 < SR_PERSONAL 0.65, tuong phang chan MOI azimuth giu
// camera trong vong 0.65 mat tuong -> orbit null -> fallback cu giu kMin theo
// huong bi chan = camera NAM TRONG kep (ray nam hit tuong 0.13 < 0.3 = ENCL,
// chuoi 4 commit khong xoa). Per F3: dung giu kMin theo huong bi chan - flip
// sang nua thoang (o day = Bac; s=0 = 180 do) roi azimuth gan nhat theo vong
// 22.5 do. Tieu chi nhe hon (0.65 qua chat cho kep nay): corridor head->cam
// sach (chan neu solid cat truoc camera) + box 6 truc tai camera far SR_MARGIN
// 0.45 (nguong ENCL cua detector va probe la 0.3 -> margin 0.15). Ket qua cache
// cung orbit trong orbCache nen chi phi khung khi bi ket gan 0.
function srLastResort(sr, hx, hy, hz, dx, dy, dz, len, kMin) {
  const o = srHitOut || (srHitOut = {});
  for (let s = 0; s <= 8; s++) {
    for (const sg of (s === 0 ? [1] : [1, -1])) {
      const a = Math.PI + sg * s * Math.PI / 8, ca = Math.cos(a), sa = Math.sin(a);
      const rx = dx * ca + dz * sa, rz = dz * ca - dx * sa;
      for (let kk = 1, i = 0; i < 4; i++, kk *= 0.5) {
        const kj = Math.max(kMin, kk);
        // corridor head->camera: solid cat duong truoc camera -> bo qua k nay
        if (sr.rayHit(hx, hy, hz, -rx / len, dy / len, -rz / len, kj * len, o) &&
            o.t < kj * len - 0.05) continue;
        let ok = true;
        for (let d = 0; d < 6; d++) {
          if (sr.rayHit(hx - rx * kj, hy + dy * kj, hz - rz * kj,
              SR_DIRS[d * 3], SR_DIRS[d * 3 + 1], SR_DIRS[d * 3 + 2], SR_MARGIN, o)) { ok = false; break; }
        }
        if (ok) return { k: kj, dx: rx, dz: rz };
      }
    }
  }
  return null;
}
// [F8] Orbit fallback: khi khong k nao trong phuong huong goc sach (vi du
// nguoi sat tuong 0.6 m - kep than vs tuong, f8_camdbg1 309.6,713.4 yaw=0),
// xoay phuong huong quanh truc Y buoc +-22.5 do (toi da 180 do), k=1 truoc roi
// kMin. Cache 1 s theo o 0.5 m + yaw 22.5 do de chi phi khung hinh gan 0 khi bi ket.
let orbCache = null;
// [F1 camsnap] Sticky solution cho vung orbit: key orbCache (o 0.5 m + yaw
// 22.5 do) flip duoc khi jitter sat tuong -> orbit/lastResort tim lai va flip
// azimuth toi da 180 do -> camera nhay 1.6-8.07 m moi frame (f9_chuoi1 q2/q3
// snapDet, stuckBreaks 2->5). Giu lai nghiem sach gan nhat khi: con <1.5 s,
// azimuth muon lech <45 do, van trong (srClearAt ray recheck + lay mau box
// theo huong do). adopt=false tai cho clamp: offset cua no la k_prev*len (da
// rut gon) -> adopt se nhan ket co lap va hut camera vao player.
let stickSol = null;
// [F1 camsnap v2] Tim huong sach gan nghiem cu (stickSol): xoay xz theo tung
// buoc +-11.25 do (i=1..steps, sg=+1 truoc -1), moi ung vien xac thuc bang
// srClearAt + lay mau box doc huong do (giam k neu can). Tra ve nghiem gan
// nhat truoc tien hoac null. Muc dich: khi orbit/lastResort flip azimuth lon
// (toi da 180 do -> camera nhay 1.5-8.07 m moi frame, f9 q2/q3 snapDet), uu
// tien huong gan nghiem cu de camera di lien tuc thay vi teleport.
function nearClean(sr, cols, hx, hy, hz, s, kMin, steps) {
  for (let i = 1; i <= steps; i++) {
    for (const sg of [1, -1]) {
      const a = sg * i * Math.PI / 16, ca = Math.cos(a), sa = Math.sin(a);
      const rx = s.dx * ca + s.dz * sa, rz = s.dz * ca - s.dx * sa;
      const kj = srClearAt(sr, hx, hy, hz, rx, s.dy, rz, s.len, kMin);
      if (kj === null) continue;
      let ks = Math.min(s.k, kj);
      if (cols && typeof cols.query === 'function') {
        const bx = cols.query(hx - rx * ks / 2, hz - rz * ks / 2, (s.len * ks) / 2 + 1) || [];
        const live = bx.filter((it) => !boxHas(it, hx, hy, hz, 0.05));
        let hit = false;
        for (let j = 1; j <= 14 && live.length && !hit; j++) {
          const tt = (j / 14) * ks;
          const qx = hx - rx * tt, qy = hy + s.dy * tt, qz = hz - rz * tt;
          for (const it of live) if (boxHas(it, qx, qy, qz, 0.35)) {
            ks = Math.min(ks, Math.max(0.25, ((j - 1) / 14) * ks));
            hit = true;
            break;
          }
        }
      }
      return { k: Math.max(ks, kMin), dx: rx, dy: s.dy, dz: rz };
    }
  }
  return null;
}
// [F4 fix v2] Kiem 4 diem head->cam (endpoint + 3 mid tai t=0.25/0.5/0.75)
// bang contains() — dung metric srIn cua probe cam_nhanh. Chi dung cho nhanh
// sticky family (sticky return / nearClean alt / alt2); duong baseline
// (kk!==null, orbit, lastResort, kMin floor) khong cham -> khong doi hanh vi
// cac diem ENCL co-san A-G.
function segClean(sr, hx, hy, hz, dx, dy, dz, k) {
  if (!sr || typeof sr.contains !== 'function') return true;
  for (let i = 4; i >= 1; i--) {
    const t = i / 4;
    if (sr.contains(hx - dx * k * t, hy + dy * k * t, hz - dz * k * t)) return false;
  }
  return true;
}
function camClearance(cols, sr, hx, hy, hz, dx, dy, dz, t, adopt) {
  const len = Math.hypot(dx, dy, dz);
  const azWant = Math.atan2(dx, dz);
  if (len < 0.5) return { k: 1, dx, dz };
  const kMin = Math.min(1, SR_PERSONAL / len);
  let k = 1;
  if (cols && typeof cols.query === 'function') {
    const boxes = cols.query(hx - dx / 2, hz - dz / 2, len / 2 + 1) || [];
    if (boxes.length) {
      const live = boxes.filter((it) => !boxHas(it, hx, hy, hz, 0.05));
      const N = 14;
      for (let i = 1; i <= N; i++) {
        const tt = i / N, x = hx - dx * tt, y = hy + dy * tt, z = hz - dz * tt;
        for (const it of live) if (boxHas(it, x, y, z, 0.35)) { k = Math.max(0.25, (i - 1) / N); break; }
      }
    }
  }
  if (sr && typeof sr.rayHit === 'function') {
    const kk = srClearAt(sr, hx, hy, hz, dx, dy, dz, len, kMin);
    if (kk !== null) k = Math.min(k, kk);
    else {
      // [F1 camsnap] Sticky truoc: neu nghiem sach gan nhat con hop le va
      // azimuth muon chua lech >75 do thi dung no thay vi tim lai orbit
      // (v2: nong 45->75 do de vuot qua dao dong pinball cham sat tuong).
      if (stickSol && t - stickSol.t < 1.5 && Math.abs(angDiff(azWant, stickSol.az)) < 1.3) {
        const s = stickSol;
        const vs = srClearAt(sr, hx, hy, hz, s.dx, s.dy, s.dz, s.len, kMin);
        if (vs !== null) {
          let ks = Math.min(s.k, vs);
          if (cols && typeof cols.query === 'function') {
            const bx = cols.query(hx - s.dx * ks / 2, hz - s.dz * ks / 2, (s.len * ks) / 2 + 1) || [];
            const live = bx.filter((it) => !boxHas(it, hx, hy, hz, 0.05));
            let hit = false;
            for (let i = 1; i <= 14 && live.length && !hit; i++) {
              const tt = (i / 14) * ks;
              const qx = hx - s.dx * tt, qy = hy + s.dy * tt, qz = hz - s.dz * tt;
              for (const it of live) if (boxHas(it, qx, qy, qz, 0.35)) {
                ks = Math.min(ks, Math.max(0.25, ((i - 1) / 14) * ks));
                hit = true;
                break;
              }
            }
          }
          // [F4 fix v2 cam-encl] Recheck segment 4 diem giong dung metric srIn
          // cua probe: endpoint + 3 mid head->cam (t=0.25/0.5/0.75) bang
          // contains(). v1 (3b9bda11) chi kiem endpoint -> sot diem giua: D
          // 77.7,612.7 van ENCL srIn=1 boxes=170 giong het muot2 (f4fix_ag2
          // 13:17Z) mac du endpoint thoat ngoai solid. Reject -> khong refresh
          // TTL, roi thang vao orbit (baseline o day CLEAN).
          const kS = Math.max(ks, kMin);
          if (segClean(sr, hx, hy, hz, s.dx, dy, s.dz, kS)) {
            // [F1 note DUYET 07:18Z] Refresh t o day xay ca khi duoc goi tu clamp
            // (:567, adopt=false): chua phai bug (guard 1.5s + recheck ray/box van
            // chan) nhung TTL song moi khi clamp lien tuc dung chung nghiem nay.
            s.t = t;
            return { k: kS, dx: s.dx, dz: s.dz };
          }
        }
        // [F1 camsnap v2] Huong sticky bi chan het (vs=null) -> tim huong sach
        // gan no (<=33.75 do) thay vi roi thang vao orbit tu desired (flip toi
        // da 180 do). Chi nhan ung vien da xac thuc trong -> khong Loi CLIP.
        if (vs === null) {
          const alt = nearClean(sr, cols, hx, hy, hz, s, kMin, 3);
          // [F4 fix v2] alt cung phai sach segment 4 diem (dy hien tai = dy
          // caller that su dung) -> reject thi roi thang vao orbit baseline.
          if (alt && segClean(sr, hx, hy, hz, alt.dx, dy, alt.dz, alt.k)) {
            if (adopt !== false) stickSol = { k: alt.k, dx: alt.dx, dy: alt.dy, dz: alt.dz, az: azWant, len: s.len, t };
            return { k: alt.k, dx: alt.dx, dz: alt.dz };
          }
        }
      }
      // phuong huong goc bi grid chan o moi k -> orbit tim huong sach
      const key = Math.round(hx * 2) + '|' + Math.round(hz * 2) +
        '|' + Math.round(Math.atan2(dx, dz) / (Math.PI / 8));
      let val;
      if (orbCache && orbCache.key === key && t - orbCache.t < 1.0) val = orbCache.val;
      else {
        val = null;
        for (let s = 1; s <= 8 && val === null; s++) {
          for (const sg of [1, -1]) {
            const a = sg * s * Math.PI / 8, ca = Math.cos(a), sa = Math.sin(a);
            const rx = dx * ca + dz * sa, rz = dz * ca - dx * sa;
            const kj = srClearAt(sr, hx, hy, hz, rx, dy, rz, len, kMin);
            if (kj !== null) { val = { k: kj, dx: rx, dz: rz }; break; }
          }
        }
        // [F8 sm45 fix] orbit null (tuong phang) -> srLastResort: flip nua
        // thoang truoc, roi azimuth gan nhat (chi tiet o tren srLastResort).
        if (val === null) val = srLastResort(sr, hx, hy, hz, dx, dy, dz, len, kMin);
        orbCache = { key, t, val };
      }
      if (val) {
        k = val.k; dx = val.dx; dz = val.dz;
        // [F1 camsnap v2] Ket qua orbit/lastResort nhay >0.5 rad khoi nghiem cu
        // (con tuoi <2 s) -> tim huong gan nghiem cu truoc; chi nhan neu no gat
        // hon ve desired (don dieu, hoi tu, khong dao) -> camera di lien tuc.
        const azV = Math.atan2(dz, dx);
        if (stickSol && t - stickSol.t < 2.0 &&
            Math.abs(angDiff(Math.atan2(stickSol.dz, stickSol.dx), azV)) > 0.5) {
          const alt2 = nearClean(sr, cols, hx, hy, hz, stickSol, kMin, 4);
          // [F4 fix v2] alt2 (nhay >0.5 rad khoi nghiem cu) cung phai sach
          // segment 4 diem -> reject thi giu nguyen ket qua orbit baseline.
          if (alt2 && segClean(sr, hx, hy, hz, alt2.dx, dy, alt2.dz, alt2.k) &&
              Math.abs(angDiff(Math.atan2(alt2.dz, alt2.dx), azV)) <
              Math.abs(angDiff(Math.atan2(stickSol.dz, stickSol.dx), azV))) {
            if (adopt !== false) stickSol = { k: alt2.k, dx: alt2.dx, dy: alt2.dy, dz: alt2.dz, az: azWant, len: stickSol.len, t };
            k = alt2.k; dx = alt2.dx; dz = alt2.dz;
          }
        }
      }
      else k = kMin; // bat tai tuyet doi: san nhan 0.65 (than player khong trong grid)
    }
  }
  if (k < kMin) k = kMin;
  if (adopt !== false) stickSol = { k, dx, dy, dz, az: azWant, len, t };
  return { k, dx, dz };
}

export function createPlayer(THREE, city, opts) {
  opts = opts || {};
  const ch = buildCharacter(THREE);
  const group = new THREE.Group();
  // YXZ: heading first, then local pitch/roll — body lean and landing squash
  // stay in the character's own frame (natural-movement)
  group.rotation.order = 'YXZ';
  group.add(ch.rig);
  // round 4: real rigged courier through 35_chars.js when the lib is loaded;
  // the boxy "Minh" above stays as the fallback rig (ch.rig hidden while used)
  const lib = opts.lib || getLib();
  let pchar = null;
  if (lib) {
    pchar = lib.spawn(5, {                    // Worker template = courier-ish build
      pose: 'stand',
      palette: { skin: KIT.skin, shirt: KIT.shirt[1], pants: KIT.denim,
        shoes: KIT.steelDark },
      hat: 'helmet', hatColor: KIT.line,
    });
    if (pchar.hat) pchar.hat.visible = false;  // helmet slung on the back on foot
    ch.rig.visible = false;
    group.add(pchar.group);
  }
  if (opts.start) {
    // pois.start = {x,z,heading}
  }

  const state = {
    x: 0, z: 0, y: 0, heading: 0, speed: 0,
    onFoot: true, vehicle: null,
    heat: 0, money: 0,
    health: 100,                     // HUD (gate 2) displays it; collision/water systems subtract, clamp 0..100
    dead: false, deadT: 0,           // death sequence: 0 HP -> frozen 2.5 s -> respawn (user 2026-12-09)
    weapon: null, helmet: false,     // shop items: 'stick' = melee x2 reach; helmet = crash dmg -40%
    stamina: 100, staminaLock: false, // sprint battery (batch 2026-12-09): lockout at ~0, unlock at 30
    combo: 0, comboT: -99,           // melee combo chain (batch 2026-12-09): 2.5 s window, +15%/hit
    lastHurtT: -99, _prevHp: 100,    // damage watchdog -> slow HP regen after 12 s calm
    vx: 0, vz: 0, vy: 0, onGround: true,
    radius: 0.35,
    aabb: { minX: -0.35, minZ: -0.35, maxX: 0.35, maxZ: 0.35 },
  };

  // world for vehicle/on-foot collision (city.colliders via SpatialHash)
  setVehicleWorld(city || {});

  // knockables from city POIs (stools + fruit carts)
  let knock = opts.knockables || null;
  if (!knock && city && city.pois &&
      ((city.pois.stoolSpots || []).length || (city.pois.marketSpots || []).length)) {
    knock = createKnockables(THREE, city, {
      seed: opts.seed,
      onKnock(it) {
        state.knockHit = (state.knockHit || 0) + 1;
        if (player.knockablesHit.length < 60)
          player.knockablesHit.push({ x: it.x, z: it.z, kind: it.kind });
      },
    });
    setKnockables(knock);
    if (city.group) city.group.add(knock.group); // world-space, rides with city
  }

  const player = {
    group, state, ch, pchar,
    knockablesHit: [],
    knockables: knock,
    // autopilot for main's demo mode: player.autopilot.set({throttle,steer,brake})
    autopilot: {
      on: false,
      cmd: { throttle: 0, steer: 0, brake: 0 },
      set(cmd) { this.on = true; if (cmd) Object.assign(this.cmd, cmd); },
      stop() { this.on = false; this.cmd.throttle = 0; this.cmd.steer = 0; this.cmd.brake = 0; },
    },
    camera: {
      yaw: state.heading, pitch: 0.32, dist: 4.4,
      lookCur: new THREE.Vector3(0, 1.4, 0),
      snap: true, lastMouseT: -99, t: 0,
      fpv: false,                    // first-person view (V key, batch 2026-12-09)
      // gate-1 impact shake: transient offsets armed from state.impact, decay
      // to EXACTLY zero; this.yaw/this.pitch are never written by the shake,
      // so angles return to their deterministic values when it ends.
      shakeT: 0, shakeDur: 0, shakeAmp: 0, shakeSeed: 0, lastImpactT: -99,
      baseFov: 0, fovCur: 0, followY: null,
      update(cam, dt) {
        this.t += dt;
        // natural-movement: follow height is smoothed (soft on jumps, filters
        // vehicle suspension bob) but never lags a deck/ramp by much; the
        // look-at target keeps the exact xz so mouse orbit stays exact.
        const headTrue = state.y + (state.onFoot ? 1.45 : 1.02);
        if (this.followY === null || this.snap) this.followY = headTrue;
        else this.followY += (headTrue - this.followY) *
          (1 - Math.exp(-((state.onFoot && !state.onGround) ? 4.5 : 10) * dt));
        if (Math.abs(headTrue - this.followY) > 1.5) this.followY = headTrue;
        const headY = this.fpv ? headTrue : this.followY;
        // speed FOV: +5 deg sprinting on foot, up to +10 deg at vehicle top speed
        if (!this.baseFov) this.baseFov = this.fovCur = cam.fov;
        const fovT = this.baseFov + (state.onFoot
          ? clamp((state.speed - TUN.walk) / (TUN.run - TUN.walk), 0, 1) * 5
          : clamp((state.speed - 4) / 24, 0, 1) * 10) * (this.fpv ? 0.6 : 1);
        this.fovCur += (fovT - this.fovCur) * (1 - Math.exp(-3 * dt));
        if (Math.abs(this.fovCur - cam.fov) > 1e-3) { cam.fov = this.fovCur; cam.updateProjectionMatrix(); }
        // auto-follow vehicle heading while driving, unless mouse used recently
        if (!state.onFoot && state.speed > 2.5 && this.t - this.lastMouseT > 2.0)
          this.yaw += angDiff(this.yaw, state.heading) * (1 - Math.exp(-1.7 * dt));
        // PZ01 (B-CT1): near plane per mode. Chase/free camera never gets
        // closer than 2.4 m to geometry (dist damps to 4.4/5.4 m), so near
        // 0.5 buys 5x depth precision at distance (z-fight safe range grows
        // 183 -> 409 m at epsilon 0.02). FPV keeps 0.1: the camera sits 42 cm
        // ahead of the head and body radius is 0.35 m, so 0.5 would clip walls
        // the player faces within ~0.9 m — a new see-through bug in alleys.
        const wantNear = this.fpv ? 0.1 : 0.5;
        if (cam.near !== wantNear) { cam.near = wantNear; cam.updateProjectionMatrix(); }
        if (this.fpv) {
          // first-person (batch 2026-12-09): camera at head + 42 cm forward,
          // look along yaw; pitch clamped to a sane eye range (orbit pitch
          // runs to 1.25 rad — way too steep for a POV). Shared shake/lookAt
          // below still applies.
          const p = clamp(this.pitch, 0.06, 0.55);
          const cpx = Math.cos(p), spx = Math.sin(p);
          const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
          cam.position.set(state.x + fx * 0.42, headY + 0.05, state.z + fz * 0.42);
          this.lookCur.set(cam.position.x + fx * cpx * 8, cam.position.y - spx * 8,
            cam.position.z + fz * cpx * 8);
        } else {
        const distT = (state.onFoot ? 4.4 : 5.4) + clamp(state.speed / 22, 0, 1) * 1.9;
        this.dist = damp(this.dist, distT, 3, dt);
        const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
        const dx = Math.sin(this.yaw) * cp * this.dist;
        const dy = sp * this.dist;
        const dz = Math.cos(this.yaw) * cp * this.dist;
        // REL11 camera collision: pull the chase camera in front of walls / roofs
        // (roof clutter such as water tanks sits up to ~1.6 m above a collider top).
        // Before this the camera sat inside houses and roof tanks (choi_thu CLIP_IN_MESH).
        const cc = camClearance(city && city.colliders, city && city.solidRay, state.x, headY, state.z, dx, dy, dz, this.t);
        const px = state.x - cc.dx * cc.k, py = headY + dy * cc.k, pz = state.z - cc.dz * cc.k;
        if (this.snap) {
          cam.position.set(px, py, pz);
          this.lookCur.set(state.x, headY - 0.1, state.z);
          this.snap = false;
        } else {
          const k = 1 - Math.exp(-7 * dt);
          cam.position.x += (px - cam.position.x) * k;
          cam.position.y += (py - cam.position.y) * k;
          cam.position.z += (pz - cam.position.z) * k;
          // [F8 Fix 3c->3d] post-smoothing clamp moved below the impact-shake
          // block: shake applies up to 0.3 m of jitter AFTER this point, so
          // clearing here left the detector (which samples the real camera)
          // seeing walls again - walkvilla4 residual 5/14, mind 0.044-0.226.
          const k2 = 1 - Math.exp(-12 * dt);
          this.lookCur.x += (state.x - this.lookCur.x) * k2;
          this.lookCur.y += (headY - 0.1 - this.lookCur.y) * k2;
          this.lookCur.z += (state.z - this.lookCur.z) * k2;
        }
        }   // end of fpv/else branch (batch 2026-12-09)
        if (this.shakeT > 0 && this.shakeDur > 0) {
          // impact shake: additive jitter, envelope k^2 over shakeDur (<=0.5 s),
          // hits exactly 0 when shakeT runs out. lookCur itself is NOT modified.
          const k = this.shakeT / this.shakeDur;              // 1 -> 0
          const env = k * k;
          const w = this.shakeSeed + (this.shakeDur - this.shakeT) * 55;
          cam.position.x += Math.sin(w * 1.31) * this.shakeAmp * env;
          cam.position.y += Math.sin(w * 1.73 + 2.1) * this.shakeAmp * 0.6 * env;
          cam.position.z += Math.cos(w * 1.13 + 0.7) * this.shakeAmp * env;
          const jx = Math.sin(w * 2.17 + 0.4) * this.shakeAmp * 1.6 * env;
          const jy = Math.cos(w * 1.91 + 1.1) * this.shakeAmp * 1.2 * env;
          cam.lookAt(this.lookCur.x + jx, this.lookCur.y + jy, this.lookCur.z);
        } else {
          cam.lookAt(this.lookCur);
        }
        // [F8 Fix 3d] Post-shake clamp (Fix 3c moved here): impact shake adds
        // up to shakeAmp (0.03-0.3 m) of jitter to cam.position AFTER the old
        // clamp ran, pushing a cleared camera back into walls (walkvilla4
        // residual 5/14 ENCL, all zn02-villa, mind 0.044-0.226 <= shakeAmp).
        // The detector samples the real post-shake position, so clear THAT.
        // Cost unchanged: still 2x camClearance per on-foot frame; the guard
        // skips FPV/rest (offset <= 0.5 m from head); orbCache (0.5 m cell,
        // 22.5 deg, TTL 1 s) keeps the orbit search cheap.
        {
          const vx = cam.position.x - state.x, vy = cam.position.y - headY, vz = cam.position.z - state.z;
          if (vx * vx + vy * vy + vz * vz > 0.25) {
            const cc2 = camClearance(city && city.colliders, city && city.solidRay,
              state.x, headY, state.z, -vx, vy, -vz, this.t, false);
            cam.position.set(state.x - cc2.dx * cc2.k, headY + vy * cc2.k, state.z - cc2.dz * cc2.k);
          }
        }
        if (cam.position.y < 0.35) cam.position.y = 0.35;
      },
    },
  };

  let phase = 0, prevEnter = 0, prevJump = 0, jumpQueued = false;
  // natural-movement locomotion state: yaw rate (rad/s) for eased, rate-
  // limited turning; smoothed forward accel + roll for body lean; landing
  // squash timer; visual step-up offset (y snaps, the mesh eases after it)
  const loco = { yawRate: 0, accF: 0, prevSpd: 0, lean: 0, pitch: 0,
    landT: 0, landAmp: 0, yOff: 0, prevY: 0 };
  const LAND_DUR = 0.24;
  const boxed = { x: 0, z: 0, t: 0, f: 0, b: 0, next: 0 };
  const boxProbe = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
  // no way out: less than 0.8 m of free movement in every direction
  function isBoxedIn() {
    const onBike = !state.onFoot && state.vehicle;
    const n = onBike ? 2 : 12, r = onBike ? 0.55 : 0.35;
    for (let i = 0; i < n; i++) {
      const a = onBike ? state.heading + i * Math.PI : i / n * Math.PI * 2;
      boxProbe.x = state.x; boxProbe.z = state.z; boxProbe.y = state.y;
      for (let k = 0; k < 24; k++) {
        boxProbe.vx = boxProbe.vz = 0;
        boxProbe.x += Math.sin(a) * 0.08; boxProbe.z += Math.cos(a) * 0.08;
        collideCircle(boxProbe, r);
      }
      if (Math.hypot(boxProbe.x - state.x, boxProbe.z - state.z) > 0.8) return false;
    }
    return true;
  }
  function resetMotion() {   // teleports / mount / dismount / respawn
    loco.yawRate = 0; loco.accF = 0; loco.prevSpd = 0; loco.lean = 0; loco.pitch = 0;
    loco.landT = 0; loco.yOff = 0; loco.prevY = state.y;
    riding.acc = 0; riding.pitch = 0; riding.roll = 0; leanOut.ok = false;
    riding.prevSpd = state.vehicle ? (state.vehicle.state.speed || 0) : 0;
    group.scale.set(1, 1, 1);
  }
  let prevPunch = 0, prevKick = 0;   // F/G edge triggers (melee, 2026-12-09)

  // deck-follow (bridge fix, 2026-12-09): surface height under a point — 0
  // everywhere except the bridge corridors (city.groundY). Worlds without
  // groundY fall back to flat, so behaviour is unchanged there.
  const groundAt = (x, z, y0) => (city && typeof city.groundY === 'function') ? city.groundY(x, z, y0) : 0; // DR13: forwards caller height (y-gate)

  function attachVehicle(v) {
    state.vehicle = v;
    v.state.occupied = true;
    state.onFoot = false;
    if (pchar) { if (pchar.hat) pchar.hat.visible = true; }
    else ch.wearHelmet();
    state.vx = state.vz = state.vy = 0;
    state.y = groundAt(state.x, state.z, state.y);   // DR13: mount forwards player height - no snap onto a deck above a grade crossing
    state.radius = v.dims.r;
    player.camera.dist = Math.max(player.camera.dist, 5.0);
    resetMotion();
  }
  function detachVehicle() {
    const v = state.vehicle;
    if (!v) return;
    const h = v.state.heading;
    const lx = -Math.cos(h), lz = Math.sin(h);       // left of vehicle
    state.x = v.state.x + lx * (v.dims.r + 0.55);
    state.z = v.state.z + lz * (v.dims.r + 0.55);
    state.heading = h;
    state.onFoot = true;
    state.vehicle = null;
    if (pchar) { if (pchar.hat) pchar.hat.visible = false; }
    else ch.carryHelmet();
    state.radius = 0.35;
    v.state.occupied = false;
    state.vx = state.vz = state.vy = 0;
    state.y = groundAt(state.x, state.z, state.y);   // DR13: dismount forwards player height - same defect family as mount
    resetMotion();
    player.camera.snap = true;
  }

  // ---- riding visuals (natural-movement) ------------------------------------
  // The vehicle's model lives in group.children[0] ("body", 32_vehicles.js),
  // which rolls (turn lean), pitches (accel) and bobs (suspension).
  const _seatP = new THREE.Vector3();
  const riding = { acc: 0, prevSpd: 0, pitch: 0, roll: 0 };
  const vehicleBody = (v) => (v.group.children[0] && v.group.children[0].isObject3D) ? v.group.children[0] : v.group;
  const _lq = new THREE.Quaternion(), _lp = new THREE.Quaternion(), _lax = new THREE.Vector3();
  let leanBone = null;
  // Rotate `bone` by a world-space rotation (axis in vehicle frame), applied
  // in its parent's space so it works whatever the bone's local axes are.
  function rotBoneWorld(bone, axisLocalToVeh, ang, vq) {
    if (!bone || !bone.parent || Math.abs(ang) < 1e-5) return;
    _lax.copy(axisLocalToVeh).applyQuaternion(vq);
    _lq.setFromAxisAngle(_lax, ang);
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_lp);
    const inv = _qA.copy(_lp).invert();
    inv.multiply(_lq).multiply(_lp);
    bone.quaternion.premultiply(inv);
  }
  const AX_X = new THREE.Vector3(1, 0, 0), AX_Z = new THREE.Vector3(0, 0, 1);
  function riderLeanPose(v) {
    // upper body only (legs stay on the pegs): forward/back from accel,
    // extra roll into the turn. Runs after the mixer, before the arm IK.
    if (!pchar) {                       // boxy rig: torso Euler is ours
      ch.torso.rotation.set(0.12 + riding.pitch, 0, riding.roll);
      return;
    }
    if (!leanBone) leanBone = pchar.group.getObjectByName('Torso') ||
      pchar.group.getObjectByName('Spine') || pchar.group.getObjectByName('Chest');
    if (!leanBone) return;
    // a bone the clip does not key keeps our last write: restore its base
    // first so the overlay never accumulates frame over frame
    if (leanOut.ok && leanBone.quaternion.equals(leanOut.q)) leanBone.quaternion.copy(leanOut.base);
    leanOut.base.copy(leanBone.quaternion);
    const vb = vehicleBody(v);
    vb.getWorldQuaternion(_vq);
    // +X axis: +Y tips toward +Z (forward); +Z axis: + tips toward -X (rider's right)
    rotBoneWorld(leanBone, AX_X, riding.pitch, _vq);
    rotBoneWorld(leanBone, AX_Z, riding.roll, _vq);
    leanOut.q.copy(leanBone.quaternion); leanOut.ok = true;
  }
  const leanOut = { ok: false, q: new THREE.Quaternion(), base: new THREE.Quaternion() };

  player.attachVehicle = attachVehicle;
  player.detachVehicle = detachVehicle;
  player.teleport = function (x, z, heading) {
    state.x = x; state.z = z; state.y = groundAt(x, z);   // deck-follow
    if (heading !== undefined) state.heading = heading;
    state.vx = state.vz = state.vy = 0;
    state.onGround = true;
    const v = state.vehicle;
    if (v) {
      v.state.x = x; v.state.z = z;
      v.state.y = state.y;   // DR13: placed height - a stale y would close the deck's y-gate after teleport
      if (heading !== undefined) v.state.heading = state.heading;
      v.state.vx = v.state.vz = 0;
      v.state.speed = 0;
    }
    resetMotion();
    player.camera.snap = true;
  };

  // ---- rider arm IK (user 2026-12-09: "tay không chạm vào tay lái xe") ------
  // The drive clip / boxy rider pose leaves the hands ~25-40 cm off the grip
  // tubes (measured: shoulder->grip 0.525 m vs arm reach 0.418 m). After the
  // mixer/pose writes arm rotations each frame, re-aim both arms with a
  // minimal-twist two-bone solve so the wrists land ON the grips (vehicle-
  // local ±0.225, 1.00, 0.31 — the 36_scooter.js TUBE() grip loop). Targets
  // beyond reach clamp to full extension: fingers still wrap the tube.
  const GRIPS = [new THREE.Vector3(-0.225, 1.00, 0.31), new THREE.Vector3(0.225, 1.00, 0.31)];
  const _iw = [new THREE.Vector3(), new THREE.Vector3()];        // grips in world
  const _aS = new THREE.Vector3(), _aC = new THREE.Vector3(), _aH = new THREE.Vector3();
  const _aE = new THREE.Vector3(), _aD = new THREE.Vector3(), _aP = new THREE.Vector3();
  const _qA = new THREE.Quaternion(), _qB = new THREE.Quaternion(), _qC = new THREE.Quaternion();
  const _vq = new THREE.Quaternion();
  let ikBones = null;   // cached rig refs {up:[L,R], mid:[L,R], hand:[L,R]}

  function aimBone(bone, childObj, dirW) {
    // Rotate `bone` so its (bone -> childObj) world axis points along dirW,
    // keeping the current twist: world-space delta conjugated into parent
    // space, premultiplied onto the local quaternion.
    bone.updateWorldMatrix(true, true);
    bone.getWorldPosition(_aS); childObj.getWorldPosition(_aC);
    _aC.sub(_aS);
    if (_aC.lengthSq() < 1e-10) return;
    _aC.normalize();
    _qB.setFromUnitVectors(_aC, dirW);                 // delta, world space
    bone.parent.getWorldQuaternion(_qC);               // Qp
    _qA.copy(_qC).invert();
    _qA.multiply(_qB).multiply(_qC);                   // Qp^-1 * delta * Qp
    bone.quaternion.premultiply(_qA);
  }

  function ikArm(upper, mid, handObj, gripW, side, vq) {
    // two-bone solve: shoulder S, elbow E, wrist H. Elbow on the pole side
    // (outward + down + back in vehicle space) so the arms bow like real
    // rider arms instead of folding backwards.
    upper.updateWorldMatrix(true, true);
    upper.getWorldPosition(_aS);
    mid.getWorldPosition(_aC);
    if (handObj) handObj.getWorldPosition(_aH);
    else { _aH.set(0, -0.28, 0); mid.localToWorld(_aH); }
    const L1 = _aS.distanceTo(_aC), L2 = _aC.distanceTo(_aH);
    if (L1 < 1e-4 || L2 < 1e-4) return;
    _aD.copy(gripW).sub(_aS);                          // shoulder -> grip
    const d = clamp(_aD.length(), Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.02);
    _aD.normalize();
    _aP.set(0.8 * side, -0.45, -0.35).applyQuaternion(vq);   // pole direction
    _aP.addScaledVector(_aD, -_aP.dot(_aD));                  // make it ⟂ to dir
    if (_aP.lengthSq() < 1e-8) { _aP.set(0, 1, 0).cross(_aD); }  // degenerate
    _aP.normalize();
    const cosA = clamp((d * d + L1 * L1 - L2 * L2) / (2 * d * L1), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _aE.copy(_aS).addScaledVector(_aD, L1 * cosA).addScaledVector(_aP, L1 * sinA);
    _aE.sub(_aS);
    if (_aE.lengthSq() < 1e-10) return;
    _aE.normalize();
    aimBone(upper, mid, _aE);                          // upper arm -> elbow
    // forearm -> grip, from the elbow's POST-aim world position
    mid.getWorldPosition(_aC);
    _aD.copy(gripW).sub(_aC);
    if (_aD.lengthSq() < 1e-10) return;
    _aD.normalize();
    aimBone(mid, handObj, _aD);
  }

  function riderArmIK(v) {
    if (!v || !v.group) return;
    const g = vehicleBody(v);         // body frame: grips lean with the bike
    v.group.updateMatrixWorld(true);  // stale-matrixWorld trap: refresh first
    group.updateMatrixWorld(true);    // rider pose was written earlier this frame
    g.getWorldQuaternion(_vq);
    for (let i = 0; i < 2; i++) { _iw[i].copy(GRIPS[i]); g.localToWorld(_iw[i]); }
    let up, mid, hand;
    if (pchar) {
      if (!ikBones) {
        const gb = (n) => pchar.group.getObjectByName(n);
        ikBones = { up: [gb('UpperArmL'), gb('UpperArmR')],
          mid: [gb('LowerArmL'), gb('LowerArmR')],
          hand: [gb('HandL'), gb('HandR')] };
      }
      up = ikBones.up; mid = ikBones.mid; hand = ikBones.hand;
    } else {
      if (!ikBones) ikBones = { up: [ch.armL.sh, ch.armR.sh],
        mid: [ch.armL.el, ch.armR.el], hand: [ch.armL.hand, ch.armR.hand] };
      up = ikBones.up; mid = ikBones.mid; hand = ikBones.hand;
    }
    if (!up[0] || !up[1] || !mid[0] || !mid[1]) return;
    for (let i = 0; i < 2; i++) {
      // nearest-grip assignment by the elbow's vehicle-local x sign: the
      // rig faces +Z (left = +X), but assignment-by-name broke when probes
      // mirrored sides — sign comparison is robust to either convention.
      mid[i].getWorldPosition(_aH); g.worldToLocal(_aH);
      const side = _aH.x >= 0 ? 1 : -1;
      ikArm(up[i], mid[i], hand[i], _iw[side > 0 ? 1 : 0], side, _vq);
    }
  }

  // ---- F/G visible swing overlay (user 2026-12-09 "bấm F/G → ko có hiện
  // tượng gì"): runs AFTER the mixer/pose writes so it wins the frame. Right
  // arm jab (punch) or right-leg kick with envelope k = sin(pi*progress) plus
  // a small forward lunge. pchar bones first, boxy rig fallback.
  let atkBones = null;
  function attackPose() {
    const kick = state.attackKind === 'kick';
    const dur = kick ? 0.38 : 0.26;
    const k = Math.sin(Math.PI * clamp(1 - state.attackT / dur, 0, 1));
    if (k <= 0.01) return;
    if (pchar) {
      if (!atkBones) {
        const gb = (n) => pchar.group.getObjectByName(n);
        atkBones = { ua: gb('UpperArmR'), la: gb('LowerArmR'), ua2: gb('UpperArmL'),
          torso: gb('Torso'), ul: gb('UpperLegR'), ll: gb('LowerLegR'), hips: gb('Hips') };
      }
      const b = atkBones;
      if (kick) {
        if (b.ul) b.ul.rotation.x = -1.15 * k;       // leg up + out front
        if (b.ll) b.ll.rotation.x = 0.30 * k;        // knee extends
        if (b.hips) b.hips.rotation.x = -0.18 * k;   // lean back a touch
        if (b.ua) { b.ua.rotation.x = 0.35 * k; }    // arms out for balance
        if (b.ua2) { b.ua2.rotation.x = 0.35 * k; }
      } else {
        if (b.ua) b.ua.rotation.x = -1.50 * k;       // right arm punches fwd
        if (b.la) b.la.rotation.x = -0.10 * k;       // elbow extends
        if (b.ua2) b.ua2.rotation.x = 0.45 * k;      // guard arm pulls back
        if (b.torso) b.torso.rotation.y = 0.30 * k;  // shoulder twirl
      }
    } else {
      if (kick) {
        ch.legR.hip.rotation.x = -1.15 * k;
        ch.legR.kn.rotation.x = 0.30 * k;
        ch.torso.rotation.x = -0.18 * k;
      } else {
        ch.armR.sh.rotation.x = -1.50 * k;
        ch.armR.el.rotation.x = -0.10 * k;
        ch.armL.sh.rotation.x = 0.45 * k;
        ch.torso.rotation.z = 0.30 * k;
      }
    }
    group.translateZ(0.10 * k);                      // small forward lunge
  }

  // ---- appearance swap (dual protagonists) ---------------------------------
  // player.setLook({ tpl, palette, hatColor }) replaces the rigged character
  // (35_chars template index + colours). Cached bone refs are dropped so IK,
  // attack and lean overlays re-resolve on the new skeleton. No-op without
  // the char lib (boxy fallback rig keeps its look). Returns true on success.
  player.setLook = function (look) {
    const lb = opts.lib || getLib();
    if (!lb || !look) return false;
    const nc = lb.spawn(look.tpl, { pose: 'stand', palette: look.palette,
      hat: 'helmet', hatColor: look.hatColor });
    if (pchar) { group.remove(pchar.group); pchar.mixer.stopAllAction(); pchar.dispose(); }
    pchar = nc;
    player.pchar = nc;
    nc.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
    if (nc.hat) nc.hat.visible = !state.onFoot;
    ch.rig.visible = false;
    group.add(nc.group);
    ikBones = null; atkBones = null; leanBone = null; leanOut.ok = false;
    return true;
  };

  // ---- main update ---------------------------------------------------------
  player.update = function (dt, input, ctx) {
    input = input || EMPTY_INPUT;
    const cam = player.camera;
    const t = (cam.t += 0);
    // ---- death & respawn (user 2026-12-09: "Máu về 0 vẫn sống" was the bug) ----
    if (state.health <= 0 && !state.dead) {
      state.dead = true; state.deadT = 0;
      state.vx = state.vz = state.vy = 0;
      const v0 = state.vehicle;
      if (v0 && v0.state) { v0.state.speed = 0; v0.state.vx = v0.state.vz = 0; }
      const m0 = state.money || 0;
      const fee = Math.min(m0, 20000 + Math.round(m0 * 0.1));   // hospital fee
      state.money = m0 - fee;
      if (ctx && ctx.state) ctx.state.deaths = (ctx.state.deaths || 0) + 1;
      if (ctx && ctx.hud && ctx.hud.toast)
        ctx.hud.toast('BẠN ĐÃ GỤC!' + (fee > 0 ? ' Phí cấp cứu −' + fee.toLocaleString('en-US') + '₫' : ''),
          'You went down!' + (fee > 0 ? ' Hospital fee −' + fee.toLocaleString('en-US') + 'đ' : ''), '#ff5544');
      console.log('[death] health<=0 -> dead, fee', fee);
    }
    if (state.dead) {
      input.mouseDx = 0; input.mouseDy = 0;   // consume even while down
      state.deadT += dt;
      if (state.deadT > 2.5) {
        state.dead = false; state.health = 100;
        state.stamina = 100; state.staminaLock = false;   // full battery on respawn
        // respawn: died in water -> nearest shore; else where you fell (v1)
        if (city && typeof city.waterAt === 'function' &&
            city.waterAt(state.x, state.z, Math.max(state.y, 0.2))) {
          const sh = typeof city.shoreNear === 'function' ? city.shoreNear(state.x, state.z) : null;
          if (sh) { state.x = sh.x; state.z = sh.z; }
        }
        if (city && typeof city.groundY === 'function') state.y = city.groundY(state.x, state.z);
        // pz13/F2 round 3 (2026-12-13): respawn-where-you-fell put the rider
        // back INSIDE the same trap that killed them (zone-B corner pinball:
        // 5 deaths t=542-749, each respawn re-entered the wedge; while riding,
        // the per-frame state.x=vs.x sync would yank the rider back to the
        // vehicle even after a shore move). Fan to the nearest dry,
        // collider-clear point (<= 10 m) and carry the vehicle along.
        {
          const hitC = (x, z) => !!(city && city.colliders &&
            typeof city.colliders.query === 'function' && city.colliders.query(x, z, 1.5).length);
          const wetC = (x, z) => !!(city && typeof city.waterAt === 'function' &&
            city.waterAt(x, z, Math.max(state.y, 0.2)));
          if (hitC(state.x, state.z) || wetC(state.x, state.z)) {
            // r4: longer rings (a 3-10 m hop stayed inside zone B) and a
            // zone-avoiding pass first; the any-dry fallback only fires when
            // every candidate sits in a BAD_ZONES rect.
            let fx = null, fz = null, ax = null, az = null;
            for (const r of [6, 12, 18, 26]) {
              for (let a = 0; a < 16; a++) {
                const ang = (a * Math.PI) / 8;
                const cx = state.x + Math.cos(ang) * r, cz = state.z + Math.sin(ang) * r;
                if (hitC(cx, cz) || wetC(cx, cz)) continue;
                if (ax === null) { ax = cx; az = cz; }
                if (!badZone(cx, cz) && fx === null) { fx = cx; fz = cz; }
              }
              if (fx !== null) break;
            }
            if (fx === null && ax !== null) { fx = ax; fz = az; }
            if (fx !== null) {
              state.x = fx; state.z = fz;
              if (city && typeof city.groundY === 'function') state.y = city.groundY(fx, fz);
            }
          }
          const vR = state.vehicle;
          if (vR && vR.state) {
            vR.state.x = state.x; vR.state.z = state.z; vR.state.y = state.y;
            vR.state.vx = vR.state.vz = 0; vR.state.speed = 0;
            if (vR.group) vR.group.position.set(state.x, state.y, state.z);
          }
        }
        state.onGround = true; state.vy = 0;
        if (ctx && ctx.hud && ctx.hud.toast) ctx.hud.toast('HỒI SINH', 'Respawned — full health', '#8f8');
        resetMotion();
        player.camera.snap = true;
      }
      return;   // frozen while down: no movement, no melee, no water net
    }
    // damage watchdog + slow regen (batch 2026-12-09): ANY hp drop stamps
    // lastHurtT — works for impacts/water/trains without touching those
    // modules; 12 s of calm then +2.5 HP/s back to full.
    // r6 (F1 for F2, chairman 13:53Z + T2 13:57Z (a)): damage-source
    // telemetry. r4/r5 gates left "who writes HP" open: bridge foot
    // (45.5,1.8,-214.8) drains ~8hp/s at spd 0.2-0.5 with ray=0 (NOT
    // collider grind — vs._hit false), DB cluster drains 15-20hp/5s at
    // spd 11-17. Every drop is stamped with the freshest attribution:
    // water-net (tagged at the -10 write below) and/or the applyImpact
    // stamp ctx.state.impact {t,kind,speed} (32_vehicles.js:387 — core
    // UNTOUCHED, read-only here). Ring capped at 300; harness reads
    // ctx.state.hurtLog.
    const impW = ctx && ctx.state ? ctx.state.impact : null;
    if (impW && impW.t !== state._impSeenT) { state._impSeenT = impW.t; state._impLast = impW; }
    if (state.health !== state._prevHp) {
      if (state.health < state._prevHp) {
        state.lastHurtT = cam.t;
        const gsL = (ctx && ctx.state) ||
          (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
        let src = 'unknown-drop';
        if (state._waterT !== undefined && cam.t - state._waterT < 0.6) src = 'water-net';
        if (state._impLast && cam.t - (state._impLast.t || 0) < 0.5)
          src += (src === 'unknown-drop' ? '' : '+') + 'impact:' +
            (state._impLast.kind || '?') + ':spd' + Math.round(state._impLast.speed || 0);
        if (gsL) {
          if (!gsL.hurtLog) gsL.hurtLog = [];
          gsL.hurtLog.push({
            t: +cam.t.toFixed(1), src,
            x: Math.round(state.x), z: Math.round(state.z),
            y: +(state.y || 0).toFixed(1), spd: +(state.speed || 0).toFixed(1),
            d: +(state._prevHp - state.health).toFixed(1),
          });
          if (gsL.hurtLog.length > 300) gsL.hurtLog.shift();
        }
      }
      state._prevHp = state.health;
    }
    if (state.health > 0 && state.health < 100 && cam.t - state.lastHurtT > 12)
      state.health = clamp(state.health + 2.5 * dt, 0, 100);
    // mouse orbit (consume deltas so main can pass raw movementX/Y — from
    // pointer lock OR drag-orbit). lastMouseT makes the vehicle auto-follow
    // below yield to the user IMMEDIATELY and never fight it.
    if (input.mouseDx !== 0 || input.mouseDy !== 0) {
      // sens / invertY: player settings (addons/settings.js), default 1 / false
      const sens = cam.sens > 0 ? cam.sens : 1;
      cam.yaw += input.mouseDx * 0.0026 * sens;
      cam.pitch = clamp(cam.pitch + input.mouseDy * 0.0022 * sens * (cam.invertY ? -1 : 1), 0.06, 1.25);
      cam.lastMouseT = cam.t;
      input.mouseDx = 0; input.mouseDy = 0;
    }
    if (input.zoom) cam.dist = clamp(cam.dist + input.zoom * 0.004, 2.4, 12);

    // gate-1 camera shake: collision code drops {t,speed,x,z,kind} into
    // state.impact on significant hits. A NEW t = a new impact (event-like);
    // arm a short damped shake, amplitude proportional to impact speed.
    // Decay runs on the fixed step, so it is deterministic under __demoStep.
    const imp = ctx && ctx.state ? ctx.state.impact : null;
    if (imp && imp.t !== cam.lastImpactT) {
      cam.lastImpactT = imp.t;
      const sp = Math.abs(imp.speed || 0);
      if (sp > 0.5) {
        cam.shakeDur = clamp(0.22 + sp * 0.012, 0.25, 0.5);    // <= 0.5 s
        cam.shakeT = cam.shakeDur;
        cam.shakeAmp = clamp(0.03 + sp * 0.016, 0.03, 0.3);    // metres
        cam.shakeSeed = Math.random() * 100;
      }
    }
    if (cam.shakeT > 0) cam.shakeT = Math.max(0, cam.shakeT - dt);

    const ap = player.autopilot;
    const apCmd = ap && ap.on ? ap.cmd : null;

    if (state.onFoot) {
      // --- movement relative to camera yaw ---
      let F, S, run;
      if (apCmd) {
        F = clamp(apCmd.throttle, -1, 1);
        S = clamp(apCmd.steer, -1, 1);
        run = apCmd.throttle > 0.7;
      } else {
        F = (input.f ? 1 : 0) - (input.b ? 1 : 0);
        S = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        run = !!input.run;
      }
      const cfx = Math.sin(cam.yaw), cfz = Math.cos(cam.yaw);
      // screen-RIGHT vector = (−cfz, cfx). (cfz,−cfx) pointed screen-LEFT —
      // that mirrored A/D strafe vs the camera (user report 2026-12-09).
      const rtx = -cfz, rtz = cfx;
      let mx = cfx * F + rtx * S, mz = cfz * F + rtz * S;
      const ml = Math.hypot(mx, mz);
      if (ml > 0.01) { mx /= ml; mz /= ml; }
      // stamina (batch 2026-12-09): sprinting drains, resting refills; an
      // empty battery locks the sprint out until 30 so the bar can't strobe
      // at the edge. Drain uses the PRE-lock intent, so holding Shift with an
      // empty bar keeps it pinned at 0 (no regen oscillation) — release to
      // recover. Autopilot (demo recordings) ignores stamina.
      if (!apCmd) {
        const wantRun = run;
        if (wantRun && ml > 0.01 && state.onGround) state.stamina = clamp(state.stamina - 22 * dt, 0, 100);
        else state.stamina = clamp(state.stamina + 14 * dt, 0, 100);
        if (state.stamina <= 0.5) state.staminaLock = true;
        else if (state.stamina >= 30) state.staminaLock = false;
        if (state.staminaLock) run = false;
      }
      const spd = ml > 0.01 ? (run ? TUN.run : TUN.walk) : 0;
      // natural-movement: acceleration-limited velocity (start/stop inertia)
      // instead of a near-instant exponential. Ground accel 16 m/s^2 (sprint
      // in ~0.3 s), braking 18 m/s^2, weak air control; the accel eases out
      // over the last ~1 m/s so arrival at cruise speed has no jerk.
      {
        const tvx = mx * spd, tvz = mz * spd;
        const dvx = tvx - state.vx, dvz = tvz - state.vz;
        const dl = Math.hypot(dvx, dvz);
        if (dl > 1e-6) {
          const gaining = spd > 0 && (tvx * state.vx + tvz * state.vz) >= -0.01;
          let A = !state.onGround ? 4 : gaining ? 16 : 18;
          A *= clamp(dl / 1.2 + 0.25, 0.25, 1);
          const k = Math.min(1, A * dt / dl);
          state.vx += dvx * k; state.vz += dvz * k;
        }
      }
      // rate-limited, eased turning: yaw rate chases a proportional target
      // (ease-in) and is capped (pivot fast at rest, wider arcs at a sprint)
      {
        let wantRate = 0;
        if (ml > 0.01) wantRate = angDiff(state.heading, Math.atan2(mx, mz)) * 7;   // critically damped w/ k=28
        const sp0 = Math.hypot(state.vx, state.vz);
        const maxRate = lerp(11.5, 7.5, clamp(sp0 / TUN.run, 0, 1));
        wantRate = clamp(wantRate, -maxRate, maxRate);
        loco.yawRate += (wantRate - loco.yawRate) * (1 - Math.exp(-28 * dt));
        state.heading += loco.yawRate * dt;
      }
      state.speed = Math.hypot(state.vx, state.vz);

      // jump
      const jumpNow = apCmd ? false : !!input.jump;
      if (jumpNow && !prevJump && state.onGround) { state.vy = TUN.jump; state.onGround = false; }
      prevJump = jumpNow;
      if (!state.onGround) {
        state.vy -= 16 * dt;
        state.y += state.vy * dt;
        // deck-follow: land on the surface underfoot (bridge decks), not 0
        const gyl = groundAt(state.x, state.z, state.y); // DR13: y-gate (falls >2.5 m above a deck pass through it - documented trade)
        if (state.y <= gyl) {
          // landing squash amplitude from impact speed (natural-movement)
          loco.landAmp = clamp(-state.vy / 9, 0.25, 1); loco.landT = LAND_DUR;
          state.y = gyl; state.vy = 0; state.onGround = true;
        }
      }

      state.x += state.vx * dt;
      state.z += state.vz * dt;
      const hitInfo = { kind: 'wall', speed: 0, x: state.x, z: state.z };
      const hit = collideCircle(state, 0.35, hitInfo);
      if (hit > 1.2) {
        state.vx *= 0.4; state.vz *= 0.4;
        applyImpact(ctx, state, hitInfo);   // bump: sound + camera contract
      }
      if (knock && state.speed > 3) knock.checkCircle(state.x, state.z, 0.5, state.speed);

      // ---- melee: F = punch, G = kick (user 2026-12-09 "đấm, đá... ra tiền") ----
      // Edge-triggered like E. Cone hit-test against traffic peds, aimed by
      // CAMERA forward (standing still: heading is stale, camera is truth).
      if ((input.punch && !prevPunch) || (input.kick && !prevKick)) {
        const kick = !!(input.kick && !prevKick);
        const mult = kick ? 1.6 : 1;
        const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw);
        // face the swing (user 2026-12-09 "F/G → không có hiện tượng gì"):
        // heading snaps to camera-forward so a whiff still SHOWS the aim
        state.heading = Math.atan2(fx, fz);
        loco.yawRate = 0;
        // arm the visible swing overlay (attackPose, end of update)
        state.attackT = kick ? 0.38 : 0.26;
        state.attackKind = kick ? 'kick' : 'punch';
        const reach = (state.weapon === 'stick' ? 3.0 : 2.1) * (kick ? 1.15 : 1);
        const pl = (ctx && ctx.traffic && ctx.traffic.peds) || null;
        let best = -1, bestD = 1e9;
        if (pl) for (let i = 0; i < pl.length; i++) {
          const q = pl[i];
          if (q.down > 0) continue;
          const dx = q.x - state.x, dz = q.z - state.z;
          const d = Math.hypot(dx, dz);
          if (d > reach || d >= bestD) continue;
          if (d > 0.01 && (dx * fx + dz * fz) / d < 0.15) continue;  // in front only
          best = i; bestD = d;
        }
        if (best >= 0 && ctx.traffic.hitPed(best, state.x, state.z, mult)) {
          // combo chain (batch 2026-12-09): hits within 2.5 s stack +15% each
          if (cam.t - state.comboT > 2.5) state.combo = 0;
          state.combo++; state.comboT = cam.t;
          const cmb = 1 + 0.15 * (state.combo - 1);
          let amt = 4000 + Math.floor(Math.random() * 12000);
          amt = Math.round(amt * mult * (state.weapon === 'stick' ? 2 : 1) * cmb / 1000) * 1000;
          state.money = (state.money || 0) + amt;
          if (ctx.police && ctx.police.addHeat) ctx.police.addHeat(0.08);  // assault!
          if (ctx.audio && ctx.audio.impact) ctx.audio.impact('ped', 9);
          if (ctx.hud && ctx.hud.toast) {
            const ctag = state.combo >= 2 ? 'COMBO ×' + state.combo + ' — ' : '';
            ctx.hud.toast(ctag + (kick ? 'Đá' : 'Đấm') + ' một người: +' + amt.toLocaleString('en-US') + '₫',
              ctag + (kick ? 'Kicked' : 'Punched') + ' a pedestrian: +' + amt.toLocaleString('en-US') + 'đ', '#ffd24a');
          }
        } else {
          // whiff feedback (user 2026-12-09 "bấm F/G → ko có hiện tượng gì"):
          // whoosh + tiny cam shake; the heading snap above is the visible cue.
          if (ctx.audio && ctx.audio.impact) ctx.audio.impact('prop', 5);
          cam.shakeAmp = Math.max(cam.shakeAmp || 0, 0.015);
          cam.shakeDur = 0.12; cam.shakeT = 0.12;
        }
      }
      prevPunch = !!input.punch; prevKick = !!input.kick;

      // deck-follow (bridge fix): stay glued to the surface underfoot — walk
      // up ramps/decks, and step off edges (drop > 0.35 m) into a real fall
      if (state.onGround) {
        const gy = groundAt(state.x, state.z, state.y); // DR13: y-gate walk-glue
        if (gy >= state.y) state.y = gy;
        else if (state.y - gy > 0.35) state.onGround = false;
        else state.y = gy;
      }

      // walk cycle: real rig clips keyed by speed (playbackRate = mps/base
      // kills foot-slide); boxy rig keeps the procedural pose + bob
      const runF = clamp((state.speed - TUN.walk) / (TUN.run - TUN.walk), 0, 1);
      // body lean (natural-movement): roll into turns ~ yawRate*speed, pitch
      // forward when accelerating / back when braking; landing squash.
      loco.accF += ((state.speed - loco.prevSpd) / Math.max(dt, 1e-4) - loco.accF) * (1 - Math.exp(-10 * dt));
      loco.prevSpd = state.speed;
      const onG = state.onGround;
      loco.lean = damp(loco.lean, onG ? clamp(-loco.yawRate * state.speed * 0.022, -0.16, 0.16) : 0, 9, dt);
      loco.pitch = damp(loco.pitch, onG ? clamp(loco.accF * 0.011, -0.09, 0.11) + runF * 0.04 : 0, 8, dt);
      let sq = 0;
      if (loco.landT > 0) {
        loco.landT = Math.max(0, loco.landT - dt);
        const u = 1 - loco.landT / LAND_DUR;              // 0 -> 1
        sq = Math.sin(Math.PI * u) * 0.11 * loco.landAmp;  // exactly 0 at end
      }
      // step-up/down smoothing: y snaps (collision truth), mesh eases after
      if (onG && Math.abs(state.y - loco.prevY) > 0.04 && Math.abs(state.y - loco.prevY) < 0.6)
        loco.yOff -= state.y - loco.prevY;
      loco.prevY = state.y;
      loco.yOff = Math.abs(loco.yOff) < 1e-4 ? 0 : loco.yOff * Math.exp(-14 * dt);
      group.scale.set(1 + sq * 0.45, 1 - sq, 1 + sq * 0.45);
      group.rotation.set(loco.pitch, state.heading, loco.lean);
      if (pchar) {
        // hysteresis on clip choice so a speed hovering at a threshold does
        // not flicker between clips; 35_chars keeps foot phase on the switch
        const s0 = state.speed, cp = pchar.pose;
        let pose;
        if (s0 < (cp === 'stand' ? 0.3 : 0.15)) pose = 'stand';
        else if (s0 < (cp === 'jog' || cp === 'run' ? TUN.walk + 0.2 : TUN.walk + 0.5)) pose = 'walk';
        else if (s0 < (cp === 'run' ? TUN.run - 0.9 : TUN.run - 0.6)) pose = 'jog';
        else pose = 'run';
        pchar.setPose(pose);
        pchar.setSpeed(state.speed);
        group.position.set(state.x, state.y + loco.yOff, state.z);
      } else {
      const stride = lerp(0.85, 1.45, runF);
      phase += (state.speed / stride) * Math.PI * 2 * dt;
      const amp = state.speed > 0.05 ? lerp(0.5, 0.95, runF) : 0;
      poseCharacter(ch, {
        phase, amp, runF, air: !state.onGround, t: cam.t, rider: false,
      });
      // body bob + ground placement
      const bob = state.onGround ? Math.abs(Math.sin(phase)) * 0.045 * (amp / 0.95) : 0;
      group.position.set(state.x, state.y + bob + loco.yOff, state.z);
      }

      // enter vehicle (edge-triggered)
      const enterNow = !!input.enter;
      if (enterNow && !prevEnter) {
        const near = vehiclesNear(state.x, state.z, 2.5);
        if (near.length) attachVehicle(near[0]);
      }
      prevEnter = enterNow;
    } else {
      // --- in vehicle ---
      const v = state.vehicle;
      if (!v) {
        state.onFoot = true; state.vehicle = null;
        if (pchar) { if (pchar.hat) pchar.hat.visible = false; }
        else ch.carryHelmet();
      }
      else {
        let cmd;
        if (apCmd) cmd = { throttle: apCmd.throttle, steer: apCmd.steer, brake: apCmd.brake };
        else cmd = {
          throttle: input.f ? 1 : 0,
          brake: (input.b || input.brake) ? 1 : 0,
          // heading+ = screen-LEFT (forward=(sin h,cos h), cam behind looks
          // +Z, screen-right = −X). So input.left must drive steer +1 — the
          // old mapping mirrored the wheel (user report 2026-12-09).
          steer: (input.left ? 1 : 0) - (input.right ? 1 : 0),
          boost: !!input.run,   // nitro (batch 2026-12-09): Shift while riding
        };
        v.update(dt, cmd);
        const vs = v.state;
        // vehicle-vs-vehicle (other REAL bodies): resolve before syncing to state
        const vhit = collideVehicleBodies(vs, v.dims.r);
        state.x = vs.x; state.z = vs.z; state.y = vs.y;
        state.heading = vs.heading; state.speed = vs.speed;
        state.radius = v.dims.r;
        state.aabb.minX = vs.aabb.minX; state.aabb.maxX = vs.aabb.maxX;
        state.aabb.minZ = vs.aabb.minZ; state.aabb.maxZ = vs.aabb.maxZ;
        // gate-1 consequences: static crash (vs._hit surfaced by vehicle.update)
        // + ramming another real vehicle. applyImpact throttles + writes the
        // GH.state.impact camera contract, health loss, police heat and sound.
        // r5 (F1 for F2, DP 12:16Z): grind-damage suppression, CALLER-SIDE
        // only — applyImpact core (32_vehicles.js) is shared with F4/F7, do
        // NOT touch it. r4 evidence: push-out bounces report 11-17 m/s while
        // the scooter sits at ~0 m/s against a wall (thrust = friction), so
        // the 0.12 s throttle let repeated hits drain riders to 0 HP (7 r4
        // deaths; bridge-end at spd 0.5 lost 42.9 HP; north cluster -22 HP).
        // DP: suppress once the vehicle is slow (<2 m/s) AND contact has been
        // continuous >0.5 s (grindT decays 1:1 between contact frames so a
        // 1-frame bounce gap does not reset the clock). Real crashes (spd>=2)
        // keep full damage; trains stay lethal; core applyImpact unchanged.
        if (vs._hit) {
          const h = vs._hit;
          riding.grindT = (vs.speed || 0) < 2 ? (riding.grindT || 0) + dt : 0;
          if (riding.grindT <= 0.5 || h.kind === 'train') applyImpact(ctx, state, h);
          else {
            const gsG = (ctx && ctx.state) ||
              (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
            if (gsG) gsG.grindSuppressed = (gsG.grindSuppressed || 0) + 1;
          }
          vs._hit = null;
        } else {
          riding.grindT = Math.max(0, (riding.grindT || 0) - dt);
        }
        if (vhit) applyImpact(ctx, state, vhit);
        // pz13/F2 round 3 (2026-12-13): corner-pinball escape. The harness
        // steers straight at waypoints so it corner-cuts through building
        // blocks; the SpatialHash query is AABB-only and over-blocks rotated
        // rings, so the scooter wedges between box corners: throttle held,
        // ~0 m/s, repeated -10..-20 impacts at 11-17 m/s, and the judge sees
        // frozen 5 s windows as STUCK (zone B: 5 deaths; b726: pinball).
        // Safety net: throttle + <0.5 m/s + static geometry contact for
        // 2.5 s -> teleport to the nearest dry, collider-clear spot (<= 16 m),
        // rider stays mounted. Never fires on open ground (a red-light stop
        // has no collider within 1 m), never touches boats (onWater) and
        // never fires in water (the water net below owns that case).
        {
          const inWaterB = !!(city && typeof city.waterAt === 'function' &&
            city.waterAt(state.x, state.z, state.y));
          // f2 r4: gate 1.5 m/s — probe6b/T2 show wall-grind crawls at 0.7 m/s
          // (thrust balances friction), a <0.5 gate misses them forever; the
          // bounce no longer hard-resets the timer (decay instead) so a scooter
          // micro-bouncing off a wall still accumulates toward the break.
          const stuckNow = cmd.throttle > 0 && !v.onWater && !inWaterB &&
            (vs.speed || 0) < 1.5 &&
            city && city.colliders && typeof city.colliders.query === 'function' &&
            city.colliders.query(state.x, state.z, 1.5).length > 0;
          if (riding.bsx === undefined) { riding.bsx = state.x; riding.bsz = state.z; riding.bsT = 0; }
          if (Math.hypot(state.x - riding.bsx, state.z - riding.bsz) > 2) {
            riding.bsx = state.x; riding.bsz = state.z; riding.bsT = 0;   // making progress
          } else if (stuckNow) {
            riding.bsT += dt;
          } else {
            riding.bsT = Math.max(0, riding.bsT - dt * 0.5);              // brief bounces decay
          }
          if (riding.bsT > 2.5) {
              riding.bsT = 0; riding.bsx = state.x; riding.bsz = state.z;
              // r4: dryB/clearB ride at the SCOOTER's y so bridge-deck points
              // stay dry (waterAt deck exemption needs y>deckY-0.4; y=0 made
              // the whole huc deck "water" -> fan failed -> pinned on deck).
              // Query radius 1.5 matches the physics probe (scooter r 0.55 +
              // 0.8 margin = 1.35; 1.0 missed colliders that block movement).
              const dryB = (x, z) => !(city && typeof city.waterAt === 'function' &&
                city.waterAt(x, z, Math.max(state.y, 0.2)));
              const clearB = (x, z) => dryB(x, z) && !badZone(x, z) &&
                (!city.colliders || city.colliders.query(x, z, 1.5).length === 0);
              const ha = Math.atan2(Math.cos(state.heading || 0), Math.sin(state.heading || 0));
              let tx = null, tz = null;
              // r4 (DP 11:16Z): bounce BACK toward where we came from, not
              // onward NE — start each ring at ha+PI.
              for (const r of [4, 8, 12, 16]) {
                for (let a = 0; a < 32 && tx === null; a++) {
                  const ang = ha + Math.PI + (a * Math.PI) / 16;
                  const cx = state.x + Math.cos(ang) * r, cz = state.z + Math.sin(ang) * r;
                  if (clearB(cx, cz)) { tx = cx; tz = cz; }
                }
                if (tx !== null) break;
              }
              if (tx === null) {
                // r5: zone-aware pass failed (BAD_ZONES grew in r5) — retry
                // ignoring badZone so a dry, collider-clear spot within 16 m
                // always beats no escape at all (DP caveat: wider zones must
                // not create new STUCK). Rings/hitC radii unchanged.
                const dryC = (x, z) => dryB(x, z) &&
                  (!city.colliders || city.colliders.query(x, z, 1.5).length === 0);
                for (const r of [4, 8, 12, 16]) {
                  for (let a = 0; a < 32 && tx === null; a++) {
                    const ang = ha + Math.PI + (a * Math.PI) / 16;
                    const cx = state.x + Math.cos(ang) * r, cz = state.z + Math.sin(ang) * r;
                    if (dryC(cx, cz)) { tx = cx; tz = cz; }
                  }
                  if (tx !== null) break;
                }
              }
              if (tx === null) {
                const gsF = (ctx && ctx.state) ||
                  (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
                if (gsF) gsF.stuckFails = (gsF.stuckFails || 0) + 1;
                console.log('[stucknet] fan FAILED at', state.x.toFixed(1), state.z.toFixed(1),
                  'fails', gsF ? gsF.stuckFails : '?');
              }
              if (tx !== null) {
                vs.x = tx; vs.z = tz; vs.vx = vs.vz = 0; vs.speed = 0;
                if (v.group) v.group.position.set(tx, vs.y, tz);
                state.x = tx; state.z = tz; state.speed = 0;
                const gsB = (ctx && ctx.state) ||
                  (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
                if (gsB) gsB.stuckBreaks = (gsB.stuckBreaks || 0) + 1;
                console.log('[stucknet] escaped wedge ->', tx.toFixed(1), tz.toFixed(1),
                  'breaks', gsB ? gsB.stuckBreaks : '?');
                player.camera.snap = true;
              }
          }
        }
        // Rider sits on the seat anchor. 35_chars.js retargets clips to
        // quaternion-only, so the drive clip's hips do NOT drop toward the
        // seat — compensate 0.81 below the seat anchor (hips land ~8cm on it).
        // If the lib restores root motion / applies DRIVE_DROP internally,
        // change back to 0.42.
        // Rider rides the vehicle BODY frame (natural-movement): the body
        // group carries the turn lean, accel pitch and suspension bob, so the
        // rider now leans/bobs with the bike instead of staying bolt upright.
        // Rider origin = seat anchor, 10 cm toward the bars (batch 2026-12-09:
        // the drive clip's arms are ~10 cm short; arm IK closes the rest) and
        // 0.81 below the seat (35_chars retargets quaternion-only, so the
        // drive clip's hips do not drop; boxy rig uses 0.78).
        const vb = vehicleBody(v);
        vb.updateWorldMatrix(true, false);
        _seatP.set(v.seatLocal.x, v.seatLocal.y - (pchar ? 0.81 : 0.78), v.seatLocal.z + 0.10);
        vb.localToWorld(_seatP);
        if (pchar) {
          pchar.setPose('drive');
          pchar.setSpeed(vs.speed);
        } else {
          poseCharacter(ch, { phase: 0, amp: 0, runF: 0, air: false, t: cam.t, rider: true });
        }
        group.position.copy(_seatP);
        vb.getWorldQuaternion(group.quaternion);
        group.scale.set(1, 1, 1);
        // torso lean drivers: smoothed longitudinal accel (forward on gas,
        // back on brake) and extra roll into the turn on top of the bike's
        riding.acc += ((vs.speed - riding.prevSpd) / Math.max(dt, 1e-4) - riding.acc) * (1 - Math.exp(-6 * dt));
        riding.prevSpd = vs.speed;
        riding.pitch = damp(riding.pitch, clamp(riding.acc * 0.028, -0.2, 0.16), 7, dt);
        riding.roll = damp(riding.roll, (vs.lean || 0) * 0.6, 8, dt);
        player.riderLean = riding.pitch;

        // engine audio hook (every frame while driving)
        if (ctx && ctx.audio && ctx.audio.engine)
          ctx.audio.engine(v.type, vs.speed, Math.max(vs.throttle, vs.brake ? -0.4 : 0));

        // exit vehicle (edge-triggered)
        const enterNow = !!input.enter;
        if (enterNow && !prevEnter) detachVehicle();
        prevEnter = enterNow;
      }
    }

    // ---- water safety net (water-fix, gate 1) ------------------------------
    // The player must NEVER stand on water. Shore colliders in 20_city.js
    // block normal movement; this net covers teleports/spawns/collision bugs
    // (and works even while the normAABB lowercase-key bug keeps colliders
    // dead). Teleport to the nearest shore (city.shoreNear), bail out on foot
    // — the vehicle is pushed ashore too so it is not left in the water —
    // and take drown damage. waterRespawns counts events for tests/HUD.
    { // waterRespawns starts at 0 (mandate); the net below increments it
      const gs0 = (ctx && ctx.state) ||
        (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
      if (gs0 && gs0.waterRespawns === undefined) gs0.waterRespawns = 0;
    }
    // boats (addons/boats.js) are vehicles with onWater = true: riding one on
    // the water is not "falling in", so the net skips them.
    // pz13/F2 (2026-12-13): an entity MOVING through water is crossing it,
    // not drowning. The net used to fire every frame on a scooter entering
    // the lake at 28 m/s: shoreNear handed back a waterline point ~0.03 m
    // from the input, the bail never moved it, -10 hp/frame -> death ->
    // respawn in place -> softlock (BUGS.md test31 family; 177x STUCK in
    // pz13). Bail out only for slow/stuck entities (< 1.5 m/s, under the
    // 2.4 m/s walk speed so a player wading across is never caught); fast
    // entities keep their momentum and cross. state.speed is synced from the
    // vehicle each frame while riding (see the v.update block above).
    const wSpd = state.speed || 0;
    // r7/F1 (2026-12-13): effective-y. MP09 exempts "on deck" only when
    // y > deckY - 0.4; a scooter teleported/rescued at y = 0 UNDER the
    // footbridge deck fails that check, isWater() stays true, and the net
    // re-fires every ~0.4 s with no cooldown (f1_hurt: 3x -10 water-net +
    // 3x wall-slam = -94.8 hp -> DEAD ~20 s at the bridge foot). city.groundY
    // without y0 returns the deck height anywhere on a bridge footprint and 0
    // elsewhere, so the deck underfoot counts as dry ground regardless of the
    // current y; open-water rescues are unchanged (deckY = 0 there).
    const deckY = (city && typeof city.groundY === 'function')
      ? (city.groundY(state.x, state.z) || 0) : 0;
    const effY = Math.max(state.y || 0, deckY);
    // r7/F1: 1 s cooldown via the r6 _waterT tag — insurance against any
    // sub-second re-fire chain the effY fix does not model (r5's spd<2
    // suppression failed because impact stamps rode 6-9.5 m/s; this gates
    // the WATER-NET stamp only, not 32_vehicles impacts).
    if (city && typeof city.waterAt === 'function' &&
        !(state.vehicle && state.vehicle.onWater) &&
        wSpd < 1.5 &&
        cam.t - (state._waterT === undefined ? -99 : state._waterT) > 1.0 &&
        !(city.roads && city.roads.onRoad && city.roads.onRoad(state.x, state.z)) &&
        city.waterAt(state.x, state.z, effY)) {
      const sh = typeof city.shoreNear === 'function'
        ? city.shoreNear(state.x, state.z) : null;
      let nx = sh ? sh.x : state.x, nz = sh ? sh.z : state.z;
      // pz13/F2 (2026-12-13): the shore point can still be a bad drop —
      // embedded in a pier/landmark collider (pz13: 4x -10 hp in one sample,
      // CLIP_IN_MESH on a tree trunk at 0.07 m). Nudge to the nearest dry,
      // collider-clear spot; keep the old point if nothing better exists.
      {
        const cq = (city.colliders && typeof city.colliders.query === 'function')
          ? city.colliders.query.bind(city.colliders) : null;
        // pz13/F2 (2026-12-13): tree trunks are decor InstancedMeshes
        // (lm-tree-* / hf07-*) that are NOT in city.colliders (hf07_shores
        // header: "No colliders"), so the collider check above dropped the
        // rider straight into the lakeside willow row (CLIP_IN_MESH 0.03-0.3 m
        // for 10 s -> STUCK). Read trunk positions from the instance matrices
        // on every rescue (no cache: LOD re-parents the global group) and
        // keep a 1.8 m margin.
        const TRUNK_R2 = 1.8 * 1.8;
        let tp = null;
        try {
          if (city.group && typeof city.group.traverse === 'function') {
            const list = [];
            city.group.traverse((o) => {
              if (o.isInstancedMesh && o.instanceMatrix && o.instanceMatrix.array &&
                  // r6: zn02-villa kit instances too — T2 13:57Z (4): the
                  // same kit appears on both routes; its DB instances sit
                  // exactly in the death cluster (237.6,585.1)/(253.6,585.2)/
                  // (238.6,581.9). Water-rescue drop keeps a 1.8 m margin.
                  (/^lm-tree-/.test(o.name || '') || /^hf07-/.test(o.name || '') ||
                    /^zn02-/.test(o.name || ''))) {
                o.updateWorldMatrix(true, false);
                const e = o.matrixWorld.elements, arr = o.instanceMatrix.array;
                for (let i = 0; i < o.count; i++) {
                  const k = i * 16, lx = arr[k + 12], ly = arr[k + 13], lz = arr[k + 14];
                  list.push(e[0] * lx + e[4] * ly + e[8] * lz + e[12],
                    e[2] * lx + e[6] * ly + e[10] * lz + e[14]);
                }
              }
            });
            if (list.length) tp = list;
          }
        } catch (e) { tp = null; }
        const trunkD2 = (x, z) => {
          if (!tp) return 1e9;
          let best = 1e9;
          for (let i = 0; i < tp.length; i += 2) {
            const dx = tp[i] - x, dz = tp[i + 1] - z, d = dx * dx + dz * dz;
            if (d < best) best = d;
          }
          return best;
        };
        // r7/F1: deck-aware dryness — a fan candidate on the bridge deck is
        // dry (MP09 exemption at deck height), so rescue can place the rider
        // back ON the deck (T2 14:35Z (a): "dat xe tren deck y~1.8 hoac gan
        // ramp") instead of the waterline sliver UNDER the deck that the
        // harness immediately re-enters (T2 v1: 60 s throttle, spd 0 = STUCK).
        const dry = (x, z) => !city.waterAt(x, z,
          Math.max(0, (typeof city.groundY === 'function' ? city.groundY(x, z) : 0) || 0));
        const noCol = (x, z) => (!cq || cq(x, z, 0.8).length === 0);
        const clear = (x, z) => dry(x, z) && noCol(x, z) && trunkD2(x, z) >= TRUNK_R2;
        if (!clear(nx, nz)) {
          // pz13/F2 round 3 (2026-12-13): the old fan took the FIRST clear
          // spot from r=2 out — a sliver right at the waterline. The harness
          // steers straight back at its waypoint, so a sliver landing gets
          // re-entered within a second: fire -10, sliver, re-enter (7 zone-A
          // deaths, t=320-391). Prefer >= 5 m of dry runway (radii 5/8/12
          // first, 2/3 only as fallback) and among same-radius picks prefer
          // the heading direction (forward = (sin h, cos h)).
          const hdx = Math.sin(state.heading || 0), hdz = Math.cos(state.heading || 0);
          let px = nx, pz = nz, pBest = -1;
          outer: for (const r of [5, 8, 12, 2, 3]) {
            let bestA = -2;
            for (let a = 0; a < 16; a++) {
              const ang = (a * Math.PI) / 8;
              const cx = nx + Math.cos(ang) * r, cz = nz + Math.sin(ang) * r;
              if (!clear(cx, cz)) {
                if (dry(cx, cz)) {
                  const s = (noCol(cx, cz) ? 1e6 : 0) + trunkD2(cx, cz);
                  if (s > pBest) { pBest = s; px = cx; pz = cz; }
                }
                continue;
              }
              const al = ((cx - nx) * hdx + (cz - nz) * hdz) / r;
              if (al > bestA) { bestA = al; px = cx; pz = cz; }
            }
            if (bestA > -2) break outer;
          }
          nx = px; nz = pz;
        }
      }
      // r7/F1: rescue writes the ground height under the landing point
      // (deck height on a bridge footprint, 0 on open shore) instead of a
      // hard 0 — keeps the MP09 exemption satisfied AT the rescue spot
      // itself, so a deck landing never re-triggers the net next frame.
      const rgy = Math.max(0, (typeof city.groundY === 'function' ? city.groundY(nx, nz) : 0) || 0);
      const v = state.vehicle;
      if (v) {
        // pz13/F2 (2026-12-13): keep the rider MOUNTED on the vehicle. The
        // old bail dropped the player on foot at the shore point: the test
        // harness can only steer while riding (on foot A/D = strafe, heading
        // is mouse-driven), so the player walked blind away from the
        // abandoned vehicle, remount taps (5 s cadence vs 2.4 m/s walk)
        // never re-caught it, and the run ended 700 m away jammed in
        // scenery — 130x STUCK in pz13. Riding on = steerable = recoverable.
        v.state.x = nx; v.state.z = nz; v.state.y = rgy;
        v.state.vx = v.state.vz = 0; v.state.speed = 0;
        v.state.occupied = true;
        if (v.group) v.group.position.set(nx, rgy, nz);
        state.x = nx; state.z = nz; state.y = rgy;
        state.vx = state.vz = state.vy = 0;
        state.speed = 0;
      } else {
        state.vehicle = null;
        state.onFoot = true;
        if (pchar) { if (pchar.hat) pchar.hat.visible = false; }
        else ch.carryHelmet();
        state.x = nx; state.z = nz; state.y = rgy;
        state.vx = state.vz = state.vy = 0;
        state.onGround = true;
        state.radius = 0.35;
        state.aabb.minX = nx - 0.35; state.aabb.maxX = nx + 0.35;
        state.aabb.minZ = nz - 0.35; state.aabb.maxZ = nz + 0.35;
      }
      state.health = clamp((state.health === undefined ? 100 : state.health) - 10, 0, 100);
      state._waterT = cam.t;   // r6: damage-source tag for the watchdog hurtLog
      const gs = (ctx && ctx.state) ||
        (typeof window !== 'undefined' && window.GH ? window.GH.state : null);
      if (gs) {
        if (gs.waterRespawns === undefined) gs.waterRespawns = 0;
        gs.waterRespawns++;
        // toast throttled to one per 3 s of cam time (a stuck respawn chain
        // must not spam the HUD); the console log fires on every event.
        if (!cam.waterToastT || cam.t - cam.waterToastT > 3) {
          cam.waterToastT = cam.t;
          if (ctx && ctx.hud && ctx.hud.toast)
            ctx.hud.toast('Rơi xuống nước! −10 máu', 'Fell into the water! −10 HP');
        }
      }
      console.log('[water] respawn -> shore', nx.toFixed(1), nz.toFixed(1),
        'health', state.health, 'waterRespawns', gs ? gs.waterRespawns : '?');
      resetMotion();
      group.position.set(state.x, state.y, state.z);
      group.rotation.set(0, state.heading, 0);
      player.camera.snap = true;
    }

    // scarf trail simulation (local space of torso; boxy rig only)
    if (!pchar) {
    const wind = clamp(state.speed / TUN.run, 0, 1);
    let prevX = 0, prevY = 0.52, prevZ = -0.12;
    for (let i = 0; i < ch.scarfSegs.length; i++) {
      const s = ch.scarfSegs[i];
      const tx = prevX + Math.sin(cam.t * 7 + i * 1.4) * 0.045 * (0.3 + wind);
      const ty = prevY - 0.045 - wind * 0.02;
      const tz = prevZ - 0.09 - wind * 0.22;   // hug the back; fly back when moving
      const k = 1 - Math.exp(-13 * dt);
      s.px += (tx - s.px) * k; s.py += (ty - s.py) * k; s.pz += (tz - s.pz) * k;
      s.mesh.position.set(s.px, s.py, s.pz);
      prevX = s.px; prevY = s.py; prevZ = s.pz;
    }
    }

    if (pchar) pchar.update(dt);   // step the player's AnimationMixer
    // hands ON the grips (batch 2026-12-09): runs after the mixer/pose so it
    // overrides the clip's arm rotations; both rigs (pchar bones, boxy sh/el).
    if (state.vehicle && !state.dead) {
      group.updateMatrixWorld(true);
      riderLeanPose(state.vehicle);
      riderArmIK(state.vehicle);
    }
    // F/G swing overlay: decays with dt, applied after mixer so it wins
    if (state.attackT > 0) {
      state.attackT = Math.max(0, state.attackT - dt);
      if (state.onFoot && !state.dead) attackPose();
    }
    if (knock) knock.update(dt);

    // boxed in by walls: pushing a key for a second without getting anywhere
    // puts the player back on the nearest street
    if (!apCmd && !state.dead && !(state.vehicle && state.vehicle.onWater)) {
      const fwd = input.f, back = input.b;
      const held = fwd || back || (state.onFoot && (input.left || input.right));
      if (held && Math.hypot(state.x - boxed.x, state.z - boxed.z) < 0.4) {
        boxed.t += dt; boxed.next -= dt;
        if (fwd) boxed.f += dt;
        if (back) boxed.b += dt;
        if (boxed.t > 1 && boxed.next <= 0) {
          boxed.next = 0.5;
          if ((!state.onFoot && boxed.f > 0.8 && boxed.b > 0.8) || isBoxedIn()) {
            const rp = city && city.roads && city.roads.nearest ? city.roads.nearest(state.x, state.z) : null;
            if (rp && rp.d < 150) player.teleport(rp.x, rp.z);
          }
        }
      } else if (held) { boxed.x = state.x; boxed.z = state.z; boxed.t = boxed.f = boxed.b = boxed.next = 0; }
    }

    // first-person: hide the rider rig so the POV camera sits "in" the head
    group.visible = !player.camera.fpv;

    // on-foot AABB for traffic-agent collisions
    if (state.onFoot) {
      state.aabb.minX = state.x - 0.35; state.aabb.maxX = state.x + 0.35;
      state.aabb.minZ = state.z - 0.35; state.aabb.maxZ = state.z + 0.35;
    }
  };

  // place at start (pois.start or origin)
  const st0 = (city && city.pois && city.pois.start) || null;
  if (st0) player.teleport(st0.x, st0.z, st0.heading || 0);
  return player;
}
// 27_props.js — urban detail props: Vietnamese shop signs, wall AC units,
// day-visible lanterns, street-lamp heads + additive night glow.
// Everything is instanced (12 draw calls total) and shadow-free (tiny props).
// buildProps(THREE, city, opts) -> { group, update(dt, ctx) }, no per-frame allocation.
import { mulberry32 } from '../core/00_const.js';
import { makeTextures } from './21_textures.js';

const TAU = Math.PI * 2;

export function buildProps(THREE, city, opts = {}) {
  const rng = mulberry32(opts.seed ?? 31337);
  const TX = makeTextures(THREE);
  const group = new THREE.Group();
  group.name = 'props';

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
  function put(mesh, i, x, y, z, ry = 0) {
    _e.set(0, ry, 0); _q.setFromEuler(_e); _v.set(x, y, z);
    _m.compose(_v, _q, _s); mesh.setMatrixAt(i, _m);
  }
  const noCast = (o) => { o.userData.noCast = true; o.frustumCulled = false; return o; };

  // ---- Old Quarter grid (must match 20_city.js) ----
  const OQX = [], OQZ = [];
  for (let i = 0; i <= 9; i++) OQX.push(320 + 62 * i);
  for (let j = 0; j <= 9; j++) OQZ.push(-60 - 62 * j);

  // real facade planes exported by the city: houses vary 11-13.5 m deep, so a fixed
  // offset leaves signs floating in mid-air on deep ones. Snap onto the nearest wall.
  const facesByRow = new Map();
  for (const f of (city && city.oqFaces) || []) {
    const k = f.row + '|' + f.fs;
    let a = facesByRow.get(k);
    if (!a) { a = []; facesByRow.set(k, a); }
    a.push(f);
  }
  function faceAt(zs, fs, x) {
    const a = facesByRow.get(zs + '|' + fs);
    if (!a || !a.length) return null;
    let best = a[0];
    for (const f of a) if (Math.abs(f.x - x) < Math.abs(best.x - x)) best = f;
    return best.z;
  }

  // ================= Vietnamese shop signs (8 variants, instanced) =================
  const signGeo = new THREE.BoxGeometry(2.6, 0.75, 0.12);
  const signMats = [], signLists = [], streakSrc = [];
  const NEON = [0xff5a8a, 0x59f0b0, 0xffb040, 0x6ab0ff, 0xffe080, 0xd080ff, 0x70ffd0, 0xff8060];
  for (let v = 0; v < TX.SIGN_DEFS.length; v++) {
    const t = TX.sign(v);
    const mat = new THREE.MeshStandardMaterial({
      map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12,
      roughness: 0.6, metalness: 0.0,
    });
    signMats.push(mat); signLists.push([]);
  }
  {
    // one sign on ~55% of OQ tube houses, hung at the awning line over the street
    for (let j = 0; j <= 9; j++) {
      const zs = OQZ[j];
      for (let side = 0; side < 2; side++) {
        const faceS = side === 0 ? 1 : -1;              // north row faces +z, south row faces -z
        for (let i = 0; i < 9; i++) {
          for (let x = OQX[i] + 8; x <= OQX[i + 1] - 8; x += 5.3) {
            if (rng() >= 0.55) continue;
            const fz = faceAt(zs, faceS, x);
            const zSign = fz !== null ? fz + faceS * 0.1 : zs - faceS * 6.9;
            const v = (rng() * signMats.length) | 0;
            // BUG_050301: nhà nghỉ An Bình — the PHỞ BÒ shop sign hung over the
            // guesthouse facade (513.9, z≈-176.8) covered its name plate. Drop
            // signs near that point; every rng draw below still happens in the
            // same order, so the rest of the seeded world is byte-identical.
            const skipAnBinh = Math.abs(x - 513.9) < 4.5 && Math.abs(zSign + 176.8) < 2.5;
            // code100: tiệm vàng Hàng Bạc (599,-178) — the random PHỞ BÒ board on
            // the neighbouring facade juts in beside the gold blade; drop it.
            const skipHangBac = Math.abs(x - 599) < 4.5 && Math.abs(zSign + 177.5) < 2.5;
            const bx = x + (rng() - 0.5) * 0.8, by = 3.3 + rng() * 1.3;
            const br = (faceS > 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.12;
            if (!skipAnBinh && !skipHangBac) {
              signLists[v].push([bx, by, zSign, br]);
              streakSrc.push([x, zSign + faceS * 4.2, 4.0, 0.9, NEON[v % NEON.length]]);
            }
            if (rng() < 0.28) {   // second overlapping sign — cluttered old facades
              const v2 = (rng() * signMats.length) | 0;
              const bx2 = x + (rng() - 0.5) * 1.4, by2 = 2.35 + rng() * 0.65;
              const br2 = (faceS > 0 ? 0 : Math.PI) + (rng() - 0.5) * 0.3;
              if (!skipAnBinh && !skipHangBac) {
                signLists[v2].push([bx2, by2, zSign + faceS * 0.1, br2]);
                streakSrc.push([x, zSign + faceS * 3.4, 3.2, 0.8, NEON[v2 % NEON.length]]);
              }
            }
          }
        }
      }
    }
  }
  signLists.forEach((list, v) => {
    const mesh = new THREE.InstancedMesh(signGeo, signMats[v], list.length);
    list.forEach((p, i) => put(mesh, i, p[0], p[1], p[2], p[3]));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.userData.thin = { k: 420 };   // static: 39_trim.js batches and culls it
    group.add(noCast(mesh));
  });

  // ================= wall AC units (bracket-mounted, 1 instanced mesh) =================
  const acGeo = (function () {
    const gs = [];
    const box = (w, h, d, x, y, z) => {
      const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); gs.push(g);
    };
    box(0.72, 0.55, 0.34, 0, 0, 0);                     // unit body
    box(0.05, 0.05, 1.05, -0.28, -0.18, -0.55);         // bracket arms reach the wall
    box(0.05, 0.05, 1.05, 0.28, -0.18, -0.55);
    // merge manually (3 boxes, same attribute layout)
    let vc = 0; for (const g of gs) vc += g.attributes.position.count;
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
    const idx = [];
    let vo = 0;
    for (const g of gs) {
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index;
      pos.set(p.array, vo * 3); nor.set(n.array, vo * 3); uv.set(u.array, vo * 2);
      for (let k = 0; k < ix.count; k++) idx.push(ix.array[k] + vo);
      vo += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(idx);
    return out;
  })();
  const acMat = new THREE.MeshStandardMaterial({ color: 0xd9d9d2, roughness: 0.45, metalness: 0.35 });
  const acList = [];
  for (let j = 0; j <= 9; j++) {
    const zs = OQZ[j];
    for (let side = 0; side < 2; side++) {
      const faceS = side === 0 ? 1 : -1;
      for (let n = 0; n < 7; n++) {
        const x = OQX[(rng() * 10) | 0] + 6 + rng() * 50;
        const fz = faceAt(zs, faceS, x);
        acList.push([x, 5.0 + rng() * 4.2,
          fz !== null ? fz + faceS * 0.5 : zs - faceS * 6.8,
          faceS > 0 ? 0 : Math.PI]);                    // arms (-z local) point at the wall
      }
    }
  }
  const acMesh = new THREE.InstancedMesh(acGeo, acMat, acList.length);
  acList.forEach((p, i) => put(acMesh, i, p[0], p[1], p[2], p[3]));
  acMesh.instanceMatrix.needsUpdate = true;
  acMesh.userData.thin = { k: 420 };
  group.add(noCast(acMesh));

  // ================= lanterns (visible by day, emissive at night) =================
  // code145: 6x3 sphere = 24 tris (was 8x6 = 80) — still reads round at 0.3 m
  const lanGeo = new THREE.SphereGeometry(0.3, 6, 3); lanGeo.scale(1, 0.82, 1);
  const lanMat = new THREE.MeshStandardMaterial({
    color: 0xc8352a, emissive: 0xff4a20, emissiveIntensity: 0.3, roughness: 0.5, metalness: 0,
  });
  const lanList = [];
  for (let k = 0; k < 12; k++) {
    const j = 1 + ((rng() * 8) | 0);
    const zs = OQZ[j] + (rng() < 0.5 ? -3.2 : 3.2);
    const cx = OQX[(rng() * 9) | 0] + 12 + rng() * 38;
    const horiz = rng() < 0.6;
    const nL = 5 + ((rng() * 3) | 0), span = 13;
    for (let i = 0; i < nL; i++) {
      const u = i / (nL - 1), along = (u - 0.5) * span;
      lanList.push(horiz ? cx + along : cx, 5.15 - Math.sin(Math.PI * u) * 0.8,
        horiz ? zs : zs + along);
    }
  }
  // train street: red lantern strings across the tracks (no rng: keeps the
  // downstream deterministic stream untouched)
  for (let z = -715; z > -965; z -= 21)
    for (let i = 0; i < 6; i++) {
      const u = i / 5;
      lanList.push(553.5 + u * 13, 4.7 - Math.sin(Math.PI * u) * 0.7, z);
    }
  // eye-level wall lanterns under the cafe awnings: the city lists the spots
  // where an awning actually got built (a fixed 10.5 m grid left red balls
  // floating in the gaps between houses — code69 saw them "in the sky")
  for (const s of ((city && city.tsLamps) || [])) lanList.push(s.x, s.y, s.z);
  // code144 loi 1: red lanterns flanking some OQ shop doors (every 12th facade,
  // offset from the wall lamps below — no rng: keeps the stream untouched).
  // Drawn at 0.55 scale further down: full-size spheres read as giant orange
  // blobs when the camera passes under them.
  let doorLan0 = 0, doorLanN = 0;
  {
    const oqf = (city && city.oqFaces) || [];
    doorLan0 = lanList.length / 3;
    oqf.forEach((f, k) => {
      if (k % 12 !== 5) return;   // "some" shops only — keeps day tris/scene lean
      const off = Math.max(Math.min(f.w * 0.5 - 0.3, 1.5), 0.8);
      lanList.push(f.x - off, 3.05, f.z + f.fs * 0.35, f.x + off, 3.05, f.z + f.fs * 0.35);
    });
    doorLanN = lanList.length / 3 - doorLan0;
  }
  const lanMesh = new THREE.InstancedMesh(lanGeo, lanMat, lanList.length / 3);
  for (let i = 0; i < lanList.length / 3; i++) {
    put(lanMesh, i, lanList[i * 3], lanList[i * 3 + 1], lanList[i * 3 + 2]);
    streakSrc.push([lanList[i * 3], lanList[i * 3 + 2], 3.5, 0.7, 0xff9040]);
  }
  for (let i = doorLan0; i < doorLan0 + doorLanN; i++) {   // shrink the door lanterns
    _e.set(0, 0, 0); _q.setFromEuler(_e);
    _v.set(lanList[i * 3], lanList[i * 3 + 1], lanList[i * 3 + 2]);
    _s.set(0.55, 0.55, 0.55);
    _m.compose(_v, _q, _s); lanMesh.setMatrixAt(i, _m);
    _s.set(1, 1, 1);
  }
  lanMesh.instanceMatrix.needsUpdate = true;
  group.add(noCast(lanMesh));

  // ================= street-lamp heads + additive night glow =================
  // code144 loi 1: OQ lamps use the EXISTING poles — intersection poles (south
  // side) + block-center north-side poles, alternating ~30 m apart; pools shift
  // toward the roadway so the yellow pool lands on asphalt, not just pavement.
  // Plus wall lamps on OQ shop facades and lamp posts ringing Hoan Kiem lake.
  const lampSpots = [];   // {x, z, pz, y} — pz = pool centre (road side)
  for (const p of ((city && city.lightsPoles) || []).filter((p) => p.wp))
    lampSpots.push({ x: p.x, z: p.z, pz: p.z - 4.6, y: 7.1 });
  for (let j = 0; j <= 9; j++)
    for (let i = 0; i < 9; i++)
      lampSpots.push({ x: OQX[i] + 31, z: OQZ[j] - 5.8, pz: OQZ[j] - 1.2, y: 7.1 });
  // Hoan Kiem: the city lists 18 promenade lamp spots but never built posts;
  // the ring sits at ellipse-unit u≈1, nothing else in lightsPoles does
  const lakeSpots = [];
  for (const p of ((city && city.lightsPoles) || [])) {
    if (p.wp) continue;
    const u = (p.x * p.x) / (263 * 263) + (p.z * p.z) / (223 * 223);
    if (u > 0.85 && u < 1.15) lakeSpots.push(p);
  }
  // OQ wall lamps: every 5th facade (~22 m apart) gets a bracket + spill on the walk
  const wallSpots = [];
  const oqFacesAll = (city && city.oqFaces) || [];
  for (let k = 0; k < oqFacesAll.length; k += 5) {
    const f = oqFacesAll[k];
    wallSpots.push({ x: f.x, z: f.z + f.fs * 0.5, pz: f.z + f.fs * 2.7, y: 3.5 });
  }
  // slim lamp posts for the lake promenade — the only new geometry here
  const lpGeo = new THREE.CylinderGeometry(0.06, 0.09, 4.3, 6);
  lpGeo.translate(0, 2.15, 0);
  const lpMat = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.6, metalness: 0.4 });
  const lpMesh = new THREE.InstancedMesh(lpGeo, lpMat, Math.max(lakeSpots.length, 1));
  lakeSpots.forEach((p, i) => put(lpMesh, i, p.x, 0, p.z));
  lpMesh.count = lakeSpots.length;
  lpMesh.instanceMatrix.needsUpdate = true;
  group.add(noCast(lpMesh));

  // heads: OQ poles + lake posts + wall brackets — one instanced mesh.
  // Halo sprites only for the elevated street/lake lamps: an eye-level wall
  // halo read as a floating orange disc when the camera passed close (code144).
  const headSpots = lampSpots
    .concat(lakeSpots.map((p) => ({ x: p.x, z: p.z, y: 4.42 })))
    .concat(wallSpots);
  const glowSrc = lampSpots.concat(lakeSpots.map((p) => ({ x: p.x, z: p.z, y: 4.27 })));
  const headGeo = new THREE.BoxGeometry(0.36, 0.15, 0.36);
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x8a8f96, emissive: 0xffd9a0, emissiveIntensity: 0.4, roughness: 0.4, metalness: 0.4,
  });
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, Math.max(headSpots.length, 1));
  const glowPos = new Float32Array(Math.max(glowSrc.length, 1) * 3);
  headSpots.forEach((p, i) => put(headMesh, i, p.x, p.y, p.z));
  glowSrc.forEach((p, i) => {
    glowPos[i * 3] = p.x; glowPos[i * 3 + 1] = p.y; glowPos[i * 3 + 2] = p.z;
  });
  headMesh.count = headSpots.length;
  headMesh.instanceMatrix.needsUpdate = true;
  group.add(noCast(headMesh));

  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPos, 3));
  const glowMat = new THREE.PointsMaterial({
    map: TX.glow, color: 0xffd9a0, size: 1.7, sizeAttenuation: true,  // code144: 2.6 read as a solid orange disc when standing under a pole
    transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glowPts = new THREE.Points(glowGeo, glowMat);
  glowPts.frustumCulled = false; glowPts.visible = false;
  glowPts.userData.noCast = true;
  group.add(glowPts);

  // fake light pools on the ground under each lamp (night street-light falloff);
  // unit quad + per-instance scale: OQ street pools, lake promenade pools,
  // and smaller warm spill in front of the wall-lamped OQ shopfronts
  const poolGeo = new THREE.PlaneGeometry(1, 1);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: TX.glow, color: 0xffd9a0, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const poolSrc = [];
  lampSpots.forEach((p) => poolSrc.push([p.x, p.pz, 9.0, 9.0]));
  lakeSpots.forEach((p) => poolSrc.push([p.x, p.z, 6.5, 6.5]));
  wallSpots.forEach((w) => poolSrc.push([w.x, w.pz, 4.6, 4.2]));
  const poolMesh = new THREE.InstancedMesh(poolGeo, poolMat, Math.max(poolSrc.length, 1));
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    const pv = new THREE.Vector3(), sv = new THREE.Vector3();
    poolSrc.forEach((s, i) => {
      pv.set(s[0], 0.07, s[1]); sv.set(s[2], 1, s[3]);
      m4.compose(pv, q, sv);
      poolMesh.setMatrixAt(i, m4);
    });
  }
  poolMesh.count = poolSrc.length;
  poolMesh.instanceMatrix.needsUpdate = true;
  poolMesh.frustumCulled = false; poolMesh.visible = false;
  poolMesh.userData.noCast = true;
  group.add(noCast(poolMesh));

  // ================= wet-road reflection streaks (night + rain) =================
  // Emissive sprites never show up in the PBR road's specular, so the
  // "reflections" of lamps / neon signs / lanterns on wet asphalt are faked
  // with soft additive quads stretched along the street under each light.
  lampSpots.forEach((p) => streakSrc.push([p.x, p.pz, 6.5, 0.8, 0xffd9a0]));
  lakeSpots.forEach((p) => streakSrc.push([p.x, p.z, 5.5, 0.7, 0xffd9a0]));
  const streakGeo = new THREE.PlaneGeometry(1, 1);
  streakGeo.rotateX(-Math.PI / 2);
  const streakMat = new THREE.MeshBasicMaterial({
    map: TX.glow, color: 0xffffff, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const streakMesh = new THREE.InstancedMesh(streakGeo, streakMat, Math.max(streakSrc.length, 1));
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    const pv = new THREE.Vector3(), sv = new THREE.Vector3(), col = new THREE.Color();
    streakSrc.forEach((s, i) => {
      pv.set(s[0], 0.05, s[1]);
      sv.set(s[2], 1, s[3]);
      m4.compose(pv, q, sv);
      streakMesh.setMatrixAt(i, m4);
      streakMesh.setColorAt(i, col.setHex(s[4]));
    });
  }
  streakMesh.count = streakSrc.length;
  streakMesh.instanceMatrix.needsUpdate = true;
  if (streakMesh.instanceColor) streakMesh.instanceColor.needsUpdate = true;
  streakMesh.frustumCulled = false; streakMesh.visible = false;
  group.add(noCast(streakMesh));

  // ================= per-frame update =================
  function update(dt, ctx) {
    const nk = (ctx && ctx.night) || 0;
    for (let i = 0; i < signMats.length; i++) signMats[i].emissiveIntensity = 0.12 + nk * 1.0;
    lanMat.emissiveIntensity = 0.04 + nk * 2.1;   // daylight: unlit red silk, not glowing discs
    headMat.emissiveIntensity = 0.4 + nk * 2.6;
    glowMat.opacity = nk;               // code141 loi 8: full-strength lamp glow sprites
    glowPts.visible = nk > 0.03;
    poolMat.opacity = nk;                // code141 loi 8: pools at full strength (no real lights)
    poolMesh.visible = nk > 0.03;
    const wet = (ctx && ctx.weather && ctx.weather.wetness) ? ctx.weather.wetness() : 0;
    streakMat.opacity = nk * (0.10 + 0.45 * wet);
    streakMesh.visible = nk > 0.03 && wet > 0.12;
  }

  return { group, update };
}
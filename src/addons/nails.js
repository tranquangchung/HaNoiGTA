// src/addons/nails.js — RẢI ĐINH (nail scatterers, flat tyres, vá xe stalls)
// Nail throwers ride through the streets dropping strips of nails. Drive over
// one and your tyre goes flat: the bike slows to a crawl and wobbles until you
// stop at a roadside "VÁ XE" stall and pay 30.000₫. Press X to hunt the nail
// gang, or (cheeky) to run your own patch stall — profits, but the police
// notice. NOTE: traffic vehicles are closed records inside 25_traffic.js, so
// the flat-tyre physics applies to the player's vehicle; passing pedestrians
// trip on the nails instead (traffic.peds is exposed) and honk for the comedy.
// State: localStorage hanoi36_nails {busts, escapes, patches, stallRuns, profit}.
import { getLib } from '../world/35_chars.js';
// VIEC code155 #3: real cub-style bike + seated rider instead of a floating
// box — the swap keeps tagged riders (userData.bikeRider) on the new clone.
import { upgradeScooter } from '../world/36_scooter.js';
import { seatRider, spokeBikeWheels } from './biker.js';
import { streetAt } from '../core/streets.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePolicy, edgeMark } from './streetpolicy.js';
// VIEC code72: shared guide colours + one-route/one-needle arbitration
import { GUIDE_COL, setGuide, clearGuide, isGuide } from './guide.js';
import { drawIcon, addSpots } from './mapicons.js';

const SAVE_KEY = 'hanoi36_nails';
const PATCH_COST = 30000;       // vá xe price
const BUST_REWARD = 60000;      // catching a scatterer
const CUSTOMER_PAY = 40000;     // per customer when you run the stall
const FLAT_V = 6.0;             // m/s cap with a flat tyre
const NAIL_HIT_R = 1.05;        // flat-tyre hit radius — hugs the drawn strip (item 6:
                                // was 1.7, wider than the strip and unavoidable when
                                // tailing; a flanking pass now slips beside it)
const PATCH_LIFE = 75;          // seconds a nail strip stays dangerous
const AMBIENT_MIN = 60, AMBIENT_MAX = 110;   // random scatter cadence
const JOB_TIME = 75;            // scatterer escapes after this
const BIZ_TIME = 45;            // stall business session length

const fmtVND = (n) => Math.round(n).toLocaleString('vi-VN') + '₫';

const FEED_BUST = [
  ['Tóm được thằng rải đinh! Trong túi nó có cả cân đinh, đem bán đồng nát cũng được bữa phở. Cả phố cảm ơn người hùng! Bình luận: "đi đường nhớ nhìn xuống đất nhé"',
    'A nail scatterer caught! He had a whole kilo of nails in his bag. The whole street can breathe again. Comments: "drive carefully out there"'],
];
const FEED_ESCAPE = [
  ['Thằng rải đinh chạy thoát, còn đánh rơi nửa túi đinh dọc đường… Ai đi qua cẩn thận kẻo xịt lốp!',
    'The nail scatterer escaped, dropping half a bag of nails along the way… whoever passes first, watch those tyres!'],
];
const FEED_STALL = (profit) => [
  'Mở tiệm vá xe vỉa hè một buổi: lãi ' + fmtVND(profit) + '. Công an đi ngang lườm một cái rồi bỏ đi… Bình luận: "vá xe mà run hơn đi thi"',
  'Ran a roadside patch stall for one session: profit ' + fmtVND(profit) + '. A policeman walked by, gave me the look and left… Comments: "hustle hard, paperwork soft"',
];

export function create(ctx) {
  const { THREE } = ctx;
  const city = ctx.city, player = ctx.player;
  if (!city || !player || !city.roads) return null;
  const ps = player.state;
  const R = city.roads;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const feed = (vi, en, tag) => {
    try { if (ctx.feed && typeof ctx.feed.post === 'function') ctx.feed.post(vi, en, tag); } catch { /* optional */ }
  };
  const charLib = getLib();

  // ---------------- persistence ----------------
  let save = { busts: 0, escapes: 0, patches: 0, stallRuns: 0, profit: 0 };
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') Object.assign(save, s);
  } catch { /* fresh save */ }
  const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* full */ } };

  const root = new THREE.Group();
  root.name = 'nails';
  ctx.scene.add(root);

  // ---------------- shared geometry / materials ----------------
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const sph = new THREE.SphereGeometry(0.5, 10, 8);
  const lam = (c, e, ei) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0, emissiveIntensity: ei || 0 });
  const M = {
    dark: lam(0x202326), grey: lam(0x80868e), skin: lam(0xd99a5b),
    gang: lam(0x4a2c5e), nail: lam(0xaeb6bf), glint: lam(0xf2f6ff, 0xc8d2e0, 1.2),
    roof: lam(0xb5453c), roof2: lam(0xe8c15a), wood: lam(0x7a5230),
    gold: lam(0xffd54a, 0xffd54a, 0.9), bag: lam(0x2f6db5),
    tarp: lam(0xe9e3d3), water: lam(0x4a90c2, 0x1c4a6e, 0.35),
  };
  function part(parent, geo, mat, sx, sy, sz, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function makeScooter(mat) {
    const g = new THREE.Group();
    part(g, box, mat, 0.32, 0.34, 1.1, 0, 0.48, 0);
    part(g, box, M.dark, 0.28, 0.08, 0.5, 0, 0.7, -0.15);
    part(g, box, mat, 0.24, 0.45, 0.07, 0, 0.66, 0.5);
    const w1 = part(g, cyl, M.dark, 0.5, 0.1, 0.5, 0, 0.25, 0.55); w1.rotation.z = Math.PI / 2;
    const w2 = part(g, cyl, M.dark, 0.5, 0.1, 0.5, 0, 0.25, -0.5); w2.rotation.z = Math.PI / 2;
    return g;
  }
  function makeFigure(shirt) {   // fallback person when the character lib is missing
    const g = new THREE.Group();
    part(g, box, M.dark, 0.3, 0.8, 0.2, 0, 0.4, 0);
    part(g, box, shirt || M.bag, 0.4, 0.55, 0.24, 0, 1.08, 0);
    part(g, sph, M.skin, 0.22, 0.22, 0.22, 0, 1.5, 0);
    return g;
  }
  function spawnPerson(pose, palette, hat) {
    const L = charLib;
    if (L && L.spawn) {
      try {
        const c = L.spawn(Math.floor(Math.random() * L.count), {
          pose, hat: hat || null, palette: L.randomColors(Math.random, palette || {}),
        });
        return { group: c.group, char: c };
      } catch (e) { /* fall through to the box figure */ }
    }
    return { group: makeFigure(), char: null };
  }
  function disposePerson(p) {
    if (!p) return;
    if (p.group.parent) p.group.parent.remove(p.group);
    if (p.char && p.char.dispose) p.char.dispose();
    const h = p.char && p.char.hat;
    if (h) h.traverse((o) => {
      if (o.isMesh && o.geometry) {
        o.geometry.dispose();
        if (o.material && o.material !== (charLib && charLib._coneMat)) o.material.dispose();
      }
    });
  }

  // ---------------- road graph helpers ----------------
  const adj = R.nodes.map(() => []);
  for (const e of R.edges) { if (adj[e.a] && adj[e.b]) { adj[e.a].push(e.b); adj[e.b].push(e.a); } }
  const freeAt = (x, z, r) => !(city.waterAt && city.waterAt(x, z)) &&
    !(city.colliders && city.colliders.query(x, z, r).length);
  function findSpot(minD, maxD, side) {
    const px = ps.x, pz = ps.z;
    const cand = [];
    for (const e of R.edges) {
      const a = R.nodes[e.a], b = R.nodes[e.b];
      if (!a || !b) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 12) continue;
      const d = Math.hypot(mx - px, mz - pz);
      if (d > maxD + L / 2 || d < minD - L / 2) continue;
      cand.push(e);
    }
    for (let k = 0; k < 120 && cand.length; k++) {
      const e = cand[(Math.random() * cand.length) | 0];
      const a = R.nodes[e.a], b = R.nodes[e.b];
      const t = 0.2 + Math.random() * 0.6;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < minD || d > maxD) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
      const off = side === 'kerb' ? (e.w || 5) / 2 + 1.2 : side === 'lane' ? Math.min(1.5, (e.w || 5) / 4) : 0;
      const sx = x - uz * off, sz = z + ux * off;
      if (!freeAt(x, z, 2) || !freeAt(sx, sz, 1.5)) continue;
      if (city.groundY && Math.abs(city.groundY(x, z) || 0) > 0.6) continue;
      return { x, z, sx, sz, heading: Math.atan2(ux, uz), edge: e, ia: e.a, ib: e.b };
    }
    return null;
  }

  // ---------------- nail patches (pooled) ----------------
  const patches = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    // item 6: strip is bigger and bright steel (was dark 1.1 m — nearly
    // invisible from a following car's hood) so it reads as a hazard from afar
    part(g, box, M.nail, 1.6, 0.035, 0.34, 0, 0.025, 0);       // the strip
    part(g, box, M.glint, 0.1, 0.06, 0.1, -0.5, 0.07, 0.07);   // a few glints
    part(g, box, M.glint, 0.1, 0.06, 0.1, 0.05, 0.07, -0.09);
    part(g, box, M.glint, 0.1, 0.06, 0.1, 0.55, 0.07, 0.03);
    g.visible = false; root.add(g);
    patches.push({ g, live: false, x: 0, z: 0, h: 0, t: 0, hitP: 0 });
  }
  function dropPatch(x, z, h) {
    for (const p of patches) {
      if (p.live) continue;
      p.live = true; p.t = 0; p.hitP = 0;
      p.x = x; p.z = z; p.h = h;
      p.g.position.set(x, 0.01, z);
      p.g.rotation.y = h + (Math.random() - 0.5) * 0.6;
      p.g.visible = true;
      save.patches++;
      return true;
    }
    return false;
  }
  function clearPatches() {
    for (const p of patches) { p.live = false; p.g.visible = false; }
  }

  // ---------------- roadside vá-xe stalls ----------------
  // item 3: big high-contrast sign — 512x192 canvas, 104 px yellow-on-red
  // "VÁ XE" with a dark outline so it reads at 40 m AND at night (the sign
  // material is MeshBasic: unlit, unaffected by the night dimming).
  function makeSignTexture() {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 192;
    const g2 = cv.getContext('2d');
    g2.fillStyle = '#c0392b'; g2.fillRect(0, 0, 512, 192);
    g2.strokeStyle = '#f1c40f'; g2.lineWidth = 10; g2.strokeRect(5, 5, 502, 182);
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.font = 'bold 104px sans-serif';
    g2.lineWidth = 10; g2.strokeStyle = '#2a0b06'; g2.strokeText('VÁ XE', 256, 72);
    g2.fillStyle = '#ffd54a'; g2.fillText('VÁ XE', 256, 72);
    g2.font = 'bold 40px sans-serif';
    g2.lineWidth = 6; g2.strokeStyle = '#2a0b06'; g2.strokeText('vá bánh · bơm hơi', 256, 150);
    g2.fillStyle = '#ffe9a8'; g2.fillText('vá bánh · bơm hơi', 256, 150);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const signTex = makeSignTexture();
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  // item 3: TWO-SIDED sign (front + back planes, back rotated π so the text
  // reads correctly from both sides) — merged once; was a single FrontSide
  // plane facing along the street, i.e. edge-on and invisible from the road.
  const signGeo = (() => {
    const p1 = new THREE.PlaneGeometry(4.0, 1.4);
    p1.translate(0, 0, 0.02);
    const p2 = new THREE.PlaneGeometry(4.0, 1.4);
    p2.rotateY(Math.PI); p2.translate(0, 0, -0.02);
    return mergeGeometries([p1, p2], false);
  })();

  // LOI #28: the 9 static parts of a stall (4 poles, roof, roof trim, counter,
  // 2 tyres) are merged ONCE into a single vertex-coloured template geometry,
  // so each stall draws its statics in 1 call instead of 9 (saves up to 24
  // calls with all 3 stalls in frustum). Vertex colour = the old material
  // colour, and applyMatrix4 bakes scale into positions AND normals, so
  // shading is unchanged. Each stall keeps its own Mesh → per-stall frustum
  // culling is preserved. The sign stays separate (it bobs per frame) and so
  // does the owner (charLib animation). NOTE: three's generateUUID draws
  // Math.random per Object3D/Geometry/Material, so ANY change in object count
  // shifts the seeded PRNG stream and moves stall placement — per-seed call
  // counts are only comparable within one code version (frozen 5-seed worst:
  // unmerged 435 → merged 429, budget 450).
  const stallGeo = (() => {
    const gs = [];
    const tor = new THREE.TorusGeometry(0.5, 0.07, 6, 12);
    const add = (geo, mat, sx, sy, sz, x, y, z, rx, ry, rz) => {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
      const gg = geo.clone().applyMatrix4(new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)));
      const n = gg.attributes.position.count, c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { c[i * 3] = mat.color.r; c[i * 3 + 1] = mat.color.g; c[i * 3 + 2] = mat.color.b; }
      gg.setAttribute('color', new THREE.BufferAttribute(c, 3));
      gs.push(gg);
    };
    // local frame: +z FACES THE ROAD (placeStalls sets heading accordingly)
    for (const lx of [-1.5, 1.5]) for (const lz of [-1.0, 1.2]) add(cyl, M.wood, 0.1, 2.4, 0.1, lx, 1.2, lz);
    // item 3: striped canopy tarp (bạt xanh-trắng) + hanging front valance
    for (let i = 0; i < 8; i++) add(box, i % 2 ? M.tarp : M.bag, 0.44, 0.06, 2.6, -1.54 + i * 0.44, 2.44, 0.1);
    add(box, M.bag, 3.5, 0.3, 0.05, 0, 2.28, 1.42);
    add(box, M.wood, 2.0, 0.85, 0.55, 0, 0.425, 0.15);            // counter
    add(box, M.roof, 0.5, 0.22, 0.3, -0.55, 0.96, 0.15);          // toolbox on the counter
    add(cyl, M.grey, 0.42, 0.72, 0.42, -1.2, 0.36, -0.55);        // air compressor tank
    add(box, M.dark, 0.34, 0.3, 0.34, -1.2, 0.87, -0.55);         // compressor motor
    add(cyl, M.dark, 0.66, 0.17, 0.66, 1.25, 0.09, -0.55);        // tyre stack
    add(cyl, M.dark, 0.66, 0.17, 0.66, 1.25, 0.26, -0.55);
    add(cyl, M.dark, 0.66, 0.17, 0.66, 1.25, 0.43, -0.55);
    add(cyl, M.dark, 0.6, 0.14, 0.6, 1.55, 0.3, 0.6, 1.3);        // tyre leaning on a pole
    add(tor, M.dark, 0.42, 0.42, 0.42, -1.05, 1.8, 1.0);          // hanging inner tubes
    add(tor, M.dark, 0.42, 0.42, 0.42, -0.68, 1.74, 1.0);
    add(cyl, M.grey, 0.62, 0.3, 0.62, 1.0, 0.15, 0.9);            // water basin (tube test)
    add(cyl, M.water, 0.54, 0.04, 0.54, 1.0, 0.28, 0.9);
    // the motorcycle being patched, facing the road, front wheel off
    add(box, M.roof, 0.3, 0.32, 1.05, -0.7, 0.62, 0.85);          // body
    add(box, M.dark, 0.26, 0.1, 0.5, -0.7, 0.84, 0.62);           // seat
    add(box, M.dark, 0.52, 0.06, 0.06, -0.7, 1.06, 1.28);         // handlebar
    add(box, M.grey, 0.08, 0.55, 0.08, -0.7, 0.72, 1.3);          // fork (wheel removed)
    add(cyl, M.dark, 0.5, 0.1, 0.5, -0.7, 0.25, 0.4, 0, 0, Math.PI / 2);   // rear wheel
    add(cyl, M.dark, 0.5, 0.1, 0.5, -0.25, 0.06, 1.15);           // spare wheel on the ground
    // item 3: plastic chair for the mechanic (he sits, was standing)
    add(box, M.bag, 0.42, 0.06, 0.42, 0.45, 0.34, -0.5);
    for (const dx of [-0.17, 0.17]) for (const dz of [-0.17, 0.17]) add(box, M.bag, 0.05, 0.34, 0.05, 0.45 + dx, 0.17, -0.5 + dz);
    add(box, M.bag, 0.42, 0.42, 0.06, 0.45, 0.55, -0.7);
    return mergeGeometries(gs, false);
  })();
  const stallMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  // draw budget per stall: statics(1 merged) + sign(1 merged two-sided) +
  // owner(1 merged skinned char) = 3 ≤ 4.
  function makeStall(spot) {
    const g = new THREE.Group();
    g.name = 'nstall';   // raycast visibility checks identify stall hits by this
    g.position.set(spot.sx, 0, spot.sz);
    g.rotation.y = spot.heading;
    g.add(new THREE.Mesh(stallGeo, stallMat));
    const sign = new THREE.Mesh(signGeo, signMat);
    // ROOF-LINE board, turned PARALLEL to the street axis (rot y = pi/2): the
    // two faces then look straight down the road, so traffic approaching from
    // either direction reads it head-on — at y 2.0 facing across the street the
    // board was edge-on (a sliver) from 40 m along the road. y 3.2 clears the
    // canopy slab (2.41-2.47) and the valance (top 2.43).
    sign.rotation.y = Math.PI / 2;
    sign.position.set(0, 3.2, 1.2);
    sign.name = 'nsign';   // tests project/verify this board
    g.add(sign);
    root.add(g);
    const owner = spawnPerson('sit', { shirt: 0x2f6db5 });
    owner.group.position.set(0.45, 0, -0.45);
    g.add(owner.group);   // faces local +z = the road
    return { g, sign, owner, x: spot.sx, z: spot.sz, heading: spot.heading };
  }
  const stalls = [];
  function placeStalls() {
    const cand = [];
    for (const e of R.edges) {
      const a = R.nodes[e.a], b = R.nodes[e.b];
      if (!a || !b) continue;
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      if (L < 14) continue;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      if (Math.hypot(mx, mz) < 250) continue;   // keep off the lake
      cand.push({ e, mx, mz, L });
    }
    for (let i = cand.length - 1; i > 0; i--) {  // one-time shuffle
      const j = (Math.random() * (i + 1)) | 0;
      const t = cand[i]; cand[i] = cand[j]; cand[j] = t;
    }
    // item 3: sight line from a point on the road up to 40 m ALONG the street
    // (both sides) to the sign must stay clear (trees/poles/walls); mirrors
    // the patchshop_test B check so "visible at a glance from 40 m" holds
    const sightBlocked = (sx, sz, fx, fz, ux, uz) => {
      const C = city.colliders;
      if (!C) return false;
      const dl = Math.hypot(fx - sx, fz - sz) || 1;
      const tx = sx + (fx - sx) / dl * 1.3, tz = sz + (fz - sz) / dl * 1.3;
      for (const sg of [1, -1]) {
        const ex = fx + ux * 40 * sg, ez = fz + uz * 40 * sg;
        for (let kk = 0.5; kk < 40; kk += 2) {
          const t = kk / 40;
          const px = ex + (tx - ex) * t, pz = ez + (tz - ez) * t;
          for (const o of C.query(px, pz, 0.4)) {
            if (o.soft) continue;
            if (o.maxy !== undefined && o.maxy < 1.5) continue;   // low kerb: fine
            if (px > Math.min(o.minx, o.maxx) && px < Math.max(o.minx, o.maxx) &&
                pz > Math.min(o.minz, o.maxz) && pz < Math.max(o.minz, o.maxz)) return true;
          }
        }
      }
      return false;
    };
    // item 3: "visible at a glance from 40 m" — tree foliage/awnings have NO
    // collider, so the check above alone does not guarantee it. Cast a real
    // mesh ray from a road point 40 m ALONG the street (both sides): the side
    // counts as visible when nothing but the stall itself is hit first. At
    // least one of the two sides has to be visible.
    const sightVisible = (sx, sz, fx, fz, ux, uz) => {
      const T = (window.GH && GH.THREE) || window.THREE;
      if (!T || !T.Raycaster || !ctx.scene) return true;   // cannot check → allow
      const dl = Math.hypot(fx - sx, fz - sz) || 1;
      const tx = sx + (fx - sx) / dl * 1.3, tz = sz + (fz - sz) / dl * 1.3;
      for (const sg of [1, -1]) {
        const from = new T.Vector3(fx + ux * 40 * sg, 1.6, fz + uz * 40 * sg);
        const to = new T.Vector3(tx, 3.0, tz);
        const dir = to.clone().sub(from); const d = dir.length(); dir.normalize();
        const rc = new T.Raycaster(from, dir, 0.5, d - 0.8);
        if (ctx.camera) rc.camera = ctx.camera;   // sprites need raycaster.camera
        let vis = true;
        try {
          for (const h of rc.intersectObject(ctx.scene, true)) {
            let o = h.object, stall = false;
            while (o) { if (o.name === 'nstall') { stall = true; break; } o = o.parent; }
            if (!stall) vis = false;
            break;   // only the FIRST hit matters
          }
        } catch (e) { vis = true; }   // raycast failure must not break placement
        if (vis) return true;
      }
      return false;
    };
    // two passes: prefer spots with a CLEAR road sight line; fall back to any
    // free spot so 3 stalls always exist
    for (const strict of [true, false]) {
      for (const c of cand) {
        if (stalls.length >= 3) break;
        let ok = true;
        for (const s of stalls) if (Math.hypot(s.x - c.mx, s.z - c.mz) < 80) { ok = false; break; }
        if (!ok) continue;
        const ux = (R.nodes[c.e.b].x - R.nodes[c.e.a].x) / c.L;
        const uz = (R.nodes[c.e.b].z - R.nodes[c.e.a].z) / c.L;
        const off = (c.e.w || 5) / 2 + 2.4;
        const sx = c.mx - uz * off, sz = c.mz + ux * off;
        if (!freeAt(c.mx, c.mz, 2.5) || !freeAt(sx, sz, 2.2)) continue;
        // item 4: keep the road-side approach clear (canopy + sign stick ~1.4 m
        // towards the kerb) so the shop never blocks the roadway or a house
        if (!freeAt(sx + uz * 1.6, sz - ux * 1.6, 1.0)) continue;
        if (city.groundY && Math.abs(city.groundY(sx, sz) || 0) > 0.6) continue;
        if (strict && (sightBlocked(sx, sz, c.mx, c.mz, ux, uz) ||
                       !sightVisible(sx, sz, c.mx, c.mz, ux, uz))) continue;
        // item 3: heading turns local +z TOWARDS the road (was atan2(ux,uz),
        // which pointed the stall ALONG the street — sign edge-on, invisible)
        stalls.push(makeStall({ sx, sz, heading: Math.atan2(uz, -ux) }));
      }
      if (stalls.length >= 3) break;
    }
  }
  // placeStalls() runs from start() — NOT at module init: dressing.start()
  // registers the prop colliders (lamp poles, tree trunks, bikes) and runs
  // BEFORE nails.start() (index.js order), so at module-init time freeAt()
  // and the sight-line check would see an empty collider hash.
  let placed = false;
  function nearestStall(maxD) {
    let best = null, bd = maxD;
    for (const s of stalls) {
      const d = Math.hypot(s.x - ps.x, s.z - ps.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  // ---------------- nail scatterer job ----------------
  let job = null;      // {sc, scooter, driver, bag, t, nextDrop}
  let cdT = 0, ambT = AMBIENT_MIN + Math.random() * (AMBIENT_MAX - AMBIENT_MIN);
  let flat = false, repairT = 0, noMoneyT = 0, pedT = 0, patchRR = 0, wt = 0;
  // LOI: a puncture belongs to ONE wheel. flatV = the vehicle the flat happened
  // to (null = unbound, e.g. re-armed by the borrow hand-off in 30_player.js —
  // that legacy case keeps the old applies-to-whatever-you-ride behaviour).
  // Riding any OTHER vehicle no longer inherits the flat.
  let flatV = null;
  const flatHere = () => flat && (flatV === null || flatV === ps.vehicle);
  let debtN = 0;   // no-money nag counter → owner waives the fee (item 8 unstick)

  // name board over his head, like the dog thief's: without it he is just one more biker
  let board = null;
  function jobBoard() {
    if (board) return board;
    const cv = document.createElement('canvas');
    cv.width = 384; cv.height = 96;
    const g2 = cv.getContext('2d');
    g2.fillStyle = 'rgba(12,14,20,0.82)'; g2.fillRect(0, 0, 384, 96);
    g2.strokeStyle = '#ff7043'; g2.lineWidth = 6; g2.strokeRect(3, 3, 378, 90);
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.font = '800 50px system-ui, sans-serif';
    g2.fillStyle = '#ffe9a8'; g2.fillText('RẢI ĐINH!', 192, 50, 350);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    board = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    board.scale.set(3.2, 0.8, 1);
    return board;
  }

  const pickNext = (sc) => {
    let best = -1, bd = -1;
    const list = adj[sc.to] || [];
    for (const n of list) {
      const nd = R.nodes[n];
      if (!nd) continue;
      const d = Math.hypot(nd.x - ps.x, nd.z - ps.z) + Math.random() * 30;
      if (d > bd) { bd = d; best = n; }
    }
    return best >= 0 ? best : sc.from;
  };
  function moveScatter(sc, dt) {
    const tn = R.nodes[sc.to];
    if (!tn) return;
    let dx = tn.x - sc.x, dz = tn.z - sc.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d < 2.2) { sc.from = sc.to; sc.to = pickNext(sc); return; }
    dx /= d; dz /= d;
    sc.h = Math.atan2(dx, dz);
    sc.x += dx * sc.v * dt; sc.z += dz * sc.v * dt;
  }
  function summonJob(manual) {
    if (job) return false;
    // VIEC #1: 40-160 m on a reachable road; ambient summon also respects the
    // shared 90 s gap (manual X-key hunt may skip the gap, never the mission gate).
    if (!pol.claim('nails', !!manual)) return false;
    const spot = findSpot(40, 160, 'lane');
    if (!spot) {
      pol.unclaim();
      if (manual) toast('Đoạn này toàn đường một chiều — đổi chỗ khác đã!', 'No open road here — try somewhere else!', '#ffb74d');
      return false;
    }
    const scooter = makeScooter(M.gang);
    scooter.position.set(spot.x, 0, spot.z);
    scooter.rotation.y = spot.heading;
    root.add(scooter);
    const bag = part(scooter, box, M.bag, 0.42, 0.4, 0.34, 0, 0.78, -0.78);
    bag.rotation.x = 0.2;
    // VIEC code155 #3: rider rides ON the bike (local child), tagged so
    // upgradeScooter keeps him; world placement below is the box-bike fallback.
    bag.userData.bikeRider = true;
    const driver = spawnPerson('drive', { shirt: 0x263238 });
    driver.group.position.set(0, 0.42, -0.20);
    driver.group.userData.bikeRider = true;
    scooter.add(driver.group);
    upgradeScooter(THREE, scooter, 'cub', {
      color: 0x4a2c5e, lod: '', keepMats: true,
      onSwap: (g) => {
        if (!seatRider(THREE, g, driver.char)) bag.position.set(0, 0.62, -0.85);
        spokeBikeWheels(THREE, g);   // code155 r2 #3: spoked wheels, not black blobs
      },
    }).then((ok) => { if (!ok) { /* model load failed — box bike stays, rider already seated */ } });
    const na = R.nodes[spot.ia], nb = R.nodes[spot.ib];
    const far = Math.hypot(na.x - ps.x, na.z - ps.z) > Math.hypot(nb.x - ps.x, nb.z - ps.z) ? spot.ia : spot.ib;
    const near = far === spot.ia ? spot.ib : spot.ia;
    job = {
      sc: { x: spot.x, z: spot.z, h: spot.heading, v: 7.4, from: near, to: far },
      scooter, driver, bag, t: 0, nextDrop: 1.2, farT: 0,
      glT: 4, glWin: 0,   // VIEC code50 #4: glance-back timers
    };
    root.add(jobBoard());
    board.position.set(spot.x, 2.9, spot.z);
    let sn = '';
    try { sn = streetAt(spot.x, spot.z)[0] || ''; } catch { /* no streets */ }
    const dm = Math.round(Math.hypot(spot.x - ps.x, spot.z - ps.z));   // VIEC #1: metres in the report
    toast('Có thằng đang rải đinh' + (sn ? ' ở phố ' + sn : ' gần đây') + ', cách bạn ' + dm + ' m! Lái xe húc nó là được thưởng ' + fmtVND(BUST_REWARD) + '. Đừng chạy ngay sau đuôi kẻo thủng lốp.',
      'A nail scatterer is at work' + (sn ? ' on ' + sn : ' nearby') + ', ' + dm + ' m away! Ram him for ' + fmtVND(BUST_REWARD) + '. Stay off his tail or you get a flat.', '#ff7043');
    if (manual) {
      if (ctx.audio && ctx.audio.honk) ctx.audio.honk();
    }
    return true;
  }
  function clearJob() {
    if (!job) return;
    root.remove(job.scooter);
    root.remove(board);
    disposePerson(job.driver);
    job = null;
  }
  function endJob(bust) {
    if (!job) return;
    const sc = job.sc;
    if (bust) {
      ps.money += BUST_REWARD;
      save.busts++;
      if (ctx.hoso && ctx.hoso.add) ctx.hoso.add('nails', 'Vụ rải đinh — tóm được thằng rải đinh', 'Nail-scatterer job — scatterer caught');
      const f = FEED_BUST[(Math.random() * FEED_BUST.length) | 0];
      toast('BẮT ĐƯỢC THẰNG RẢI ĐINH! Cả phố khỏi lo thủng lốp, bà con thưởng ' + fmtVND(BUST_REWARD) + '.', 'Nail scatterer caught! The street pays ' + fmtVND(BUST_REWARD), '#8aff6a'); // VIEC code48 #7
      const life = (ctx.addons || []).find((a) => a && a.id === 'life');   // same cheering crowd as the dog thief
      if (life && life.cheer) life.cheer(sc.x, sc.z, true);
      feed(f[0], f[1], 'nails');
      // it drops its remaining nail bag on the spot as a last prank
      dropPatch(sc.x, sc.z, sc.h);
    } else {
      save.escapes++;
      const f = FEED_ESCAPE[(Math.random() * FEED_ESCAPE.length) | 0];
      toast('Thằng rải đinh chạy thoát rồi…', 'The nail scatterer got away…', '#ff8a65');
      feed(f[0], f[1], 'nails');
    }
    clearJob();
    pol.release();   // VIEC #1: stamps the shared 90 s gap
    persist();
    cdT = 90;        // VIEC #1: was 22 — at most one event per 90 s
    ambT = AMBIENT_MIN + Math.random() * (AMBIENT_MAX - AMBIENT_MIN);
  }

  // ---------------- flat tyre: wrap player.update (fuel.js pattern) ----------------
  const origUpdate = player.update;
  player.update = function (dt, input, c) {
    const r = origUpdate.call(this, dt, input, c);
    if (flatHere() && ps.vehicle && ps.vehicle.state && !ps.onFoot) {
      const vs = ps.vehicle.state;
      wt += dt;
      // FLAT_V caps the bike's ACTUAL speed. `state.speed` is derived: 32_vehicles.js:230
      // recomputes hypot(vx,vz) inside update() every frame and :228 integrates x/z from vx/vz,
      // so the old `if (vs.speed > FLAT_V) vs.speed = FLAT_V` never slowed anything - it only
      // made this frame's readers (HUD, main.js:467 engine audio, gfx.js:236) report 6.0 m/s
      // while the scooter kept rolling at full throttle (measured BASE: spdMax 6.00 vs actMax
      // 18.07, devMax 12.07 m/s, 38.51 m covered in 4 s where the cap allows <= 24 m). Scale the
      // velocity instead and keep the derived fields consistent for the rest of the frame; the
      // engine then re-accelerates against the cap every frame, i.e. "slows to a crawl".
      if (vs.speed > FLAT_V) {
        const k = FLAT_V / vs.speed;
        vs.vx *= k; vs.vz *= k;
        vs.speed = FLAT_V;
        ps.speed = FLAT_V;
      }
      if (vs.speed > 0.6) vs.heading += Math.sin(wt * 6.5) * 0.55 * dt;
    }
    return r;
  };

  // ---------------- run-your-own-stall business ----------------
  let biz = null;  // {stall, t, served, money, custs:[], nextCust, heatDone}
  function startBiz(stall) {
    biz = { stall, t: 0, served: 0, money: 0, custs: [], nextCust: 2.5, heatDone: false };
    save.stallRuns++;
    persist();
    toast('Mở tiệm vá xe lén ở mép đường… khách sắp tới!', 'Secret roadside patch stall open… regulars incoming!', '#ffd54a');
    if (ctx.audio && ctx.audio.bell) ctx.audio.bell();
  }
  function spawnCustomer(stall) {
    for (let k = 0; k < 5; k++) {
      const a = Math.random() * Math.PI * 2;
      const x = stall.x + Math.sin(a) * 24, z = stall.z + Math.cos(a) * 24;
      if (!freeAt(x, z, 1) || (city.waterAt && city.waterAt(x, z))) continue;
      const p = spawnPerson('walk', null);
      p.group.position.set(x, 0, z);
      root.add(p.group);
      const slot = biz.custs.length;
      biz.custs.push({
        p, phase: 'walk', t: 0,
        tx: stall.x + Math.sin(a + 1.2) * (2.6 + slot * 0.4),
        tz: stall.z + Math.cos(a + 1.2) * (2.6 + slot * 0.4),
        x, z, h: 0,
      });
      return true;
    }
    return false;
  }
  function endBiz(left) {
    if (!biz) return;
    for (const c of biz.custs) disposePerson(c.p);
    const money = biz.money;   // customers were already credited per payment
    if (money > 0) {
      save.profit += money;
      const f = FEED_STALL(money);
      toast('Đóng tiệm vá xe: lãi ' + fmtVND(money) + '!', 'Closed the patch stall: profit ' + fmtVND(money) + '!', '#ffd54a');
      feed(f[0], f[1], 'nails');
    } else if (left) {
      toast('Bỏ tiệm giữa buổi — khách ngồi chờ dài cổ!', 'Abandoned the stall — customers kept waiting!', '#ff8a65');
    } else {
      // bug153 #9: closed voluntarily with zero customers — feedback is mandatory
      toast('Đóng tiệm vá xe: phiên này không có khách nào cả.', 'Closed the patch stall: no customers showed up this time.', '#ffb74d');
    }
    biz = null;
    persist();
    cdT = 10;
  }

  // ---------------- update ----------------
  let ft = 0, hintT = 0, lastAttack = 0;
  // item 18 (story quiet): while a story mission is active the world-event addons
  // must neither spawn nor make noise — stalls/business freeze; a job that is live
  // at the story-start edge is CANCELLED instead of frozen (LOI #21, see wasStoryOn).
  // ctx.story.isActive() is true from startMission until the mission is cleaned up.
  const storyOn = () => { try { return !!(ctx.story && ctx.story.isActive && ctx.story.isActive()); } catch { return false; } };
  const pol = makePolicy(ctx);   // code57 VIEC #1: mission/Grap/dialog gate + 90 s gap
  const missionBusy = () => {
    try {
      return storyOn() || pol.missionBusy();
    } catch { return false; }
  };
  // LOI #21 (Q2 decision 22/12): a job that is LIVE when a story mission starts is
  // CANCELLED, not frozen — the parked scooter/driver sits mid-race as a physical
  // hazard (R6/R7 evidence: straight-line crashes + rescue fees driving straight
  // through the frozen scatterer). Freeze #15 still applies to jobs that have NOT
  // spawned yet: nothing new summons while a story runs. The cancel is silent: no
  // reward, no toast, no escapes stat. Live nail patches go with it — inert during
  // the story but red ghost dots on the race minimap otherwise.
  let wasStoryOn = false;

  // fuel.js handles the shared debt ledger (one number, one save, auto pay-back)
  let FUEL = null;
  const fuelApi = () => (FUEL && FUEL.addDebt) ? FUEL
    : (FUEL = (ctx.addons || []).find((a) => a && a.id === 'fuel' && a.addDebt) || null);

  // flat-tyre repair at a stall — also runs while a story mission is active
  // (item 8) so a pre-mission flat never crawls forever.
  function repairStep(h) {
    const st = nearestStall(3.5);
    const vs = ps.vehicle && ps.vehicle.state;
    if (st && vs && !ps.onFoot && vs.speed < 1.2) {
      repairT += h;
      if (repairT > 1.4) {
        // debt law: pay what the wallet covers, the SHORTFALL goes on the
        // shared rescue-debt ledger (fuel.js) instead of the old 3-nag free
        // patch — reported clearly, auto-deducted once money comes in, wallet
        // never negative, player never soft-locked.
        const money = Math.max(0, ps.money || 0);
        const paid = Math.min(money, PATCH_COST);
        const owed = PATCH_COST - paid;
        ps.money = money - paid;
        flat = false; repairT = 0; debtN = 0; noMoneyT = 0;
        shopSaid = st;   // "Vá xong" is the word here, no "tyres are fine" on top
        if (owed > 0) {
          const f = fuelApi();
          const total = f && f.addDebt ? f.addDebt(owed) : owed;
          toast('Vá xong! Trả ' + fmtVND(paid) + ', ghi nợ ' + fmtVND(owed) +
            ' (tổng nợ ' + fmtVND(total) + '). Có tiền sẽ tự trừ.',
            'Patched! Paid ' + fmtVND(paid) + ', ' + fmtVND(owed) + ' went on the debt ledger' +
            ' (total ' + fmtVND(total) + ') — auto-deducted from future earnings', '#ffb74d');
        } else {
          toast('Vá xong! Bánh lại căng đét — 30.000₫, đáng đồng tiền!',
            'Patched! Tyre healthy again — 30,000₫ well spent!', '#8bc34a');
        }
      }
    } else repairT = 0;
  }

  // the shop says what to do: repair is automatic, so a rider with a good tyre
  // got no word at all and read the scatterer's distance as the shop's
  let shopSaid = null, shopT = 0;
  const TYRE_OK = ['Lốp còn tốt, chưa cần vá.', 'Your tyres are fine, nothing to fix.'];
  const STOP_HERE = ['Tới tiệm vá xe rồi! Dừng xe lại để vá, 30.000₫.', 'You are at the tyre shop! Stop here to get patched (30,000₫).'];
  function shopWord(h) {
    const vs = !ps.onFoot && ps.vehicle && ps.vehicle.state;
    const eff = flatHere();   // flat belongs to the bike under us, not to us
    const st = vs && !biz ? nearestStall(eff ? 9 : 4) : null;
    if (!st) { shopT = 0; if (shopSaid && Math.hypot(shopSaid.x - ps.x, shopSaid.z - ps.z) > 14) shopSaid = null; return; }
    if (shopSaid === st) return;
    // good tyre: only someone who really stops, not everyone riding past
    if (!eff) { shopT = vs.speed < 1.2 ? shopT + h : 0; if (shopT < 0.6) return; }
    shopSaid = st;
    const w = eff ? STOP_HERE : TYRE_OK;
    toast(w[0], w[1], '#ffd54a');
  }

  function update(h) {
    const on = storyOn();
    if (on && !wasStoryOn) {
      if (job) { clearJob(); pol.release(); }   // VIEC #1: free the shared slot
      if (patches.some((p) => p.live)) clearPatches();
    }
    wasStoryOn = on;
    // VIEC code72: claim the roadside-job / find-nearest slots while active
    if (job) setGuide('nails'); else clearGuide('nails');
    if (flat) setGuide('fix'); else clearGuide('fix');
    if (ctx.state.paused) return;
    ft += h;
    // item 8: a flat tyre taken BEFORE a story mission must stay repairable —
    // the repair block runs even while a story mission holds the world quiet
    // (otherwise the bike crawls at FLAT_V forever, unrepaired).
    shopWord(h);
    if (flatHere()) repairStep(h);
    if (on) return;   // item 18: quiet hold — patches, stalls, business freeze
    cdT -= h;
    hintT -= h;

    // scatterer job
    if (job) {
      job.t += h;
      const sc = job.sc;
      // VIEC code50 #4: now and then the scatterer glances back over his
      // shoulder and eases off (~1/3 slower) so a player chasing from behind
      // gets catch windows inside the 20-60 s band instead of running at a
      // constant speed until JOB_TIME.
      const pd0 = Math.hypot(ps.x - sc.x, ps.z - sc.z);
      if (job.glWin > 0) job.glWin -= h;
      else {
        job.glT -= h;
        if (job.glT <= 0) {
          job.glT = 5 + Math.random() * 4;
          const behind = (-Math.sin(sc.h) * (ps.x - sc.x) - Math.cos(sc.h) * (ps.z - sc.z)) > 6;
          if (behind && pd0 < 45) job.glWin = 1.3;
        }
      }
      const gl = job.glWin > 0 ? Math.sin((1 - job.glWin / 1.3) * Math.PI) : 0;
      sc.v = (7.4 + Math.min(2.0, job.t * 0.04)) * (1 - 0.35 * gl);
      moveScatter(sc, h);
      job.scooter.position.set(sc.x, 0, sc.z);
      job.scooter.rotation.y = sc.h;
      job.scooter.rotation.z = Math.sin(job.t * 4.7) * 0.05;
      // VIEC code155 #3: rider is a local child of the scooter now — only the
      // glance-back twist is left; the scooter transform carries him along.
      if (job.driver.group.parent === job.scooter) job.driver.group.rotation.y = -gl * 1.9;
      if (job.driver.char) job.driver.char.update(h);
      job.nextDrop -= h;
      if (job.nextDrop <= 0) {
        job.nextDrop = 2.2 + Math.random() * 2.2;
        const bx = sc.x - Math.sin(sc.h) * 2.4 + (Math.random() - 0.5) * 1.8;
        const bz = sc.z - Math.cos(sc.h) * 2.4 + (Math.random() - 0.5) * 1.8;
        dropPatch(bx, bz, sc.h);
      }
      const pd = Math.hypot(ps.x - sc.x, ps.z - sc.z);
      const pspd = ps.speed || 0;   // NOTE: ps.vx/vz are NOT synced while riding — speed is
      const swing = (ps.attackT || 0) > lastAttack + 0.05 && ps.onFoot;
      lastAttack = ps.attackT || 0;   // attackT counts down: a running max swallowed every punch after the first
      if (pd < 2.6 && !ps.onFoot && pspd > 4.5) endJob(true);
      else if (pd < 2.3 && ps.onFoot && swing) endJob(true);
      else {
        if (pd > 170) job.farT += h; else job.farT = 0;
        if (job.t > JOB_TIME || job.farT > 6) endJob(false);
        if (hintT <= 0 && pd > 8 && !nearestStall(9)) {
          hintT = 7;
          toast('Thằng rải đinh còn cách ' + Math.round(pd) + ' m, đuổi theo!',
            'The scatterer is ' + Math.round(pd) + 'm away — catch him!', '#ff7043');
        }
      }
    } else if (!biz && cdT <= 0 && ambT <= 0 && !ps.onFoot && !(ps.vehicle && ps.vehicle.onWater) && !missionBusy()) {   // on foot nobody can catch him
      summonJob(false);   // ambient scatterer appears on its own
    } else if (!job && !biz && cdT <= 0) {
      ambT -= h;
    }

    // nail patches: lifetime + player contact
    for (const p of patches) {
      if (!p.live) continue;
      p.t += h;
      if (p.t > PATCH_LIFE) { p.live = false; p.g.visible = false; continue; }
      p.hitP -= h;
      const d = Math.hypot(ps.x - p.x, ps.z - p.z);
      if (!flat && !ps.onFoot && ps.vehicle && d < NAIL_HIT_R) {
        flat = true; flatV = ps.vehicle; repairT = 0; debtN = 0;
        // item 7: the toast names the NEAREST stall's street + distance and
        // reminds the player about the M map label
        const st = nearestStall(1e9);
        if (st) {
          const dm = Math.round(Math.hypot(st.x - ps.x, st.z - ps.z));
          let sn = 'gần đây';
          try { sn = streetAt(st.x, st.z)[0] || sn; } catch { /* no streets */ }
          toast('BỐP! Thủng lốp rồi. Tiệm vá gần nhất ở phố ' + sn +
            ', còn ' + dm + ' m, vá 30.000₫. Ngại đi thì đứng yên 8 giây chờ cứu hộ, 60.000₫.',
            'Flat tyre! Nearest VÁ XE stall: ' + sn + ', ' + dm + ' m (30,000₫) — or stand still 8 s for roadside rescue (60,000₫, debt if short). Press M for the "Vá Xe" label.', '#ff5252');
        } else {
          toast('BỐP! Thủng lốp rồi. Ghé tiệm vá xe, 30.000₫, hoặc đứng yên 8 giây chờ cứu hộ, 60.000₫.',
            'Flat tyre! Stop at a VÁ XE stall (30,000₫) or stand still 8 s for rescue (60,000₫, debt if short)!', '#ff5252');
        }
        if (ctx.audio && ctx.audio.impact) ctx.audio.impact('ped', 4);
      } else if (ps.onFoot && d < 1.1 && p.hitP <= 0) {
        p.hitP = 3;
        ps.speed *= 0.55;
        toast('Giẫm phải đinh! Đau điếng chân…', 'Stepped on a nail! Ouch!', '#ff8a65');
      }
    }

    // pedestrians trip on nails (round-robin one patch per 0.5s — cheap)
    pedT -= h;
    if (pedT <= 0) {
      pedT = 0.5;
      patchRR = (patchRR + 1) % patches.length;
      const p = patches[patchRR];
      if (p.live && ctx.traffic && ctx.traffic.peds) {
        const list = ctx.traffic.peds;
        for (let i = 0; i < list.length; i++) {
          const q = list[i];
          if (q.down > 0) continue;
          if (Math.hypot(q.x - p.x, q.z - p.z) < 2.4) {
            q.down = 2.4;
            if (ctx.traffic.honkAt) ctx.traffic.honkAt(p.x, p.z, 5);
          }
        }
      }
    }

    // your own stall business
    if (biz) {
      biz.t += h;
      const stall = biz.stall;
      if (Math.hypot(ps.x - stall.x, ps.z - stall.z) > 10) {
        endBiz(true);
      } else {
        biz.nextCust -= h;
        if (biz.nextCust <= 0 && biz.custs.length < (ctx.lowfx ? 2 : 4)) {
          biz.nextCust = 6 + Math.random() * 5;
          spawnCustomer(stall);
        }
        for (let i = biz.custs.length - 1; i >= 0; i--) {
          const c = biz.custs[i];
          if (c.p.char) c.p.char.update(h);
          const dx = c.tx - c.x, dz = c.tz - c.z;
          const d = Math.hypot(dx, dz) || 1;
          if (c.phase === 'walk') {
            if (d < 0.5) { c.phase = 'fix'; c.t = 3.5 + Math.random() * 3; }
            else {
              const sp = 1.7;
              c.x += dx / d * sp * h; c.z += dz / d * sp * h;
              c.h = Math.atan2(dx, dz);
              c.p.group.position.set(c.x, 0, c.z);
              c.p.group.rotation.y = c.h;
              if (c.p.char) c.p.char.setSpeed(sp);
            }
          } else if (c.phase === 'fix') {
            c.t -= h;
            if (c.p.char) c.p.char.setSpeed(0);
            if (c.t <= 0) {
              biz.money += CUSTOMER_PAY;
              ps.money += CUSTOMER_PAY;
              biz.served++;
              toast('Khách vá xong, trả ' + fmtVND(CUSTOMER_PAY) + '!',
                'Customer patched up and paid ' + fmtVND(CUSTOMER_PAY) + '!', '#ffd54a');
              c.phase = 'leave';
              c.tx = stall.x + (c.x - stall.x) * 9;
              c.tz = stall.z + (c.z - stall.z) * 9;
            }
          } else {
            const sp = 2.2;
            c.x += dx / d * sp * h; c.z += dz / d * sp * h;
            c.h = Math.atan2(dx, dz);
            c.p.group.position.set(c.x, 0, c.z);
            c.p.group.rotation.y = c.h;
            if (c.p.char) c.p.char.setSpeed(sp);
            if (d < 1 || Math.hypot(c.x - stall.x, c.z - stall.z) > 20) {   // walked off: frees the queue slot
              disposePerson(c.p); biz.custs.splice(i, 1); }
          }
        }
        if (!biz.heatDone && biz.served >= 2) {
          biz.heatDone = true;
          if (ctx.police && ctx.police.addHeat) ctx.police.addHeat(0.9);
          toast('Chú công an đi ngang, liếc tiệm mình một cái rõ dài…',
            'A policeman walked past and gave the stall a long look…', '#ff8a65');
        }
        if (biz.t > BIZ_TIME) endBiz(false);
      }
    }

    // stall owners idle
    for (const s of stalls) if (s.owner.char) s.owner.char.update(h);
  }

  function frame() {
    if (ctx.state.paused) return;
    for (let i = 0; i < stalls.length; i++) {
      stalls[i].sign.position.y = 3.2 + Math.sin(ft * 2.2 + i * 2.1) * 0.025;
    }
    if (job) {
      job.bag.rotation.z = Math.sin(ft * 8.5) * 0.16;
      board.position.set(job.sc.x, 2.9, job.sc.z);
      // fades right next to the camera, where it would cover half the screen
      board.material.opacity = Math.min(1, Math.max(0, (board.position.distanceTo(ctx.camera.position) - 5) / 5));
    }
  }

  // ---------------- map layer ----------------
  if (ctx.hud && typeof ctx.hud.addMapLayer === 'function') {
    addSpots('wrench', stalls.map((s) => ({ x: s.x, z: s.z, name: 'Vá Xe' })));
    ctx.hud.addMapLayer((g, W2M, S, big) => {
      const k = S / 360;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const s of stalls) {
        if (!big && g.miniOK && !g.miniOK('wrench', s.x, s.z)) continue;
        const [x, y] = W2M(s.x, s.z);
        const r = (big ? 7 : 8) * k;
        drawIcon(g, 'wrench', x, y, r);
        if (g.note) g.note(x, y, r, 'Vá Xe');
        if (big) {
          // item 2: readable label. On the BIG map the HUD fillText override
          // queues >=3-char strings into the collision-avoided name placer,
          // so "Vá Xe" never overlaps street/place names.
          // gold, not black: the HUD placer draws queued names with THIS
          // fillStyle — black on the navy map sheet was near-invisible
          g.fillStyle = '#ffd54a'; g.font = 'bold ' + Math.round(12 * k + 5) + 'px sans-serif';
          g.needName = true;   // must survive the placer even at min zoom
          g.fillText('Vá Xe', x, y + 14 * k + 8);
          g.needName = false;
        } else if (!flat || s !== nearestStall(1e9)) {   // the nearest one gets its own label below while flat
          // minimap has no fillText override → draw outlined and clamped
          // inside the canvas so the label never overflows the edge.
          const fs = Math.max(11, Math.round(10 * k + 4));
          g.font = 'bold ' + fs + 'px sans-serif';
          const tw = g.measureText('Vá Xe').width;
          let lx = x + 7 * k + 3;
          if (lx + tw > S - 4) lx = x - 7 * k - 3 - tw;   // flip left near the edge
          lx = Math.min(Math.max(lx, 4), S - 4 - tw);
          const ly = Math.min(Math.max(y, fs), S - fs);
          g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.9)';
          g.strokeText('Vá Xe', lx, ly);
          g.fillStyle = '#ffd54a'; g.fillText('Vá Xe', lx, ly);
          g.textAlign = 'center';
        }
      }
      // item 7: while flat, pulse-ring the NEAREST stall; if it is off the
      // minimap view, pin a red pointer to the canvas edge until repaired.
      if (flat && stalls.length) {
        let best = null, bd = 1e9;
        for (const s of stalls) {
          const d = Math.hypot(s.x - ps.x, s.z - ps.z);
          if (d < bd) { bd = d; best = s; }
        }
        if (best) {
          let [x, y] = W2M(best.x, best.z);
          const m = 16;
          const off = x < m || x > S - m || y < m || y > S - m;
          const win = isGuide('fix');   // VIEC code72: only the winner gets ring/needle
          if (off && win) {
            const cx = S / 2, cy = S / 2, a = Math.atan2(y - cy, x - cx);
            x = Math.min(Math.max(cx + Math.cos(a) * (S / 2 - m), m), S - m);
            y = Math.min(Math.max(cy + Math.sin(a) * (S / 2 - m), m), S - m);
            // VIEC code72: flat-tyre repair guide = "find nearest" category — XANH DƯƠNG
            g.fillStyle = GUIDE_COL.near.css; g.strokeStyle = '#000'; g.lineWidth = 1.5 * k;
            g.beginPath();
            g.moveTo(x + Math.cos(a) * 10 * k, y + Math.sin(a) * 10 * k);
            g.lineTo(x + Math.cos(a + 2.5) * 7 * k, y + Math.sin(a + 2.5) * 7 * k);
            g.lineTo(x + Math.cos(a - 2.5) * 7 * k, y + Math.sin(a - 2.5) * 7 * k);
            g.closePath(); g.fill(); g.stroke();
          }
          if (win) {
            const r = (big ? 10 : 8) * k * (1 + 0.3 * Math.sin(ft * 6));
            g.strokeStyle = GUIDE_COL.near.css; g.lineWidth = 2.5 * k;
            g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
            if (!big) {
              const fs = Math.max(11, Math.round(10 * k + 4));
              g.font = 'bold ' + fs + 'px sans-serif';
              const tw = g.measureText('Vá Xe').width;
              const lx = Math.min(Math.max(x + 10 * k, 4), S - 4 - tw);
              const ly = Math.min(Math.max(y - 10 * k, fs), S - fs);
              g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.9)';
              g.strokeText('Vá Xe', lx, ly);
              g.fillStyle = GUIDE_COL.near.css; g.fillText('Vá Xe', lx, ly);
              g.textAlign = 'center';
            }
          } else {
            // VIEC code72 item 2: repair target loses → faint dot, no ring/label
            g.globalAlpha = 0.4;
            g.fillStyle = GUIDE_COL.near.css;
            g.beginPath(); g.arc(x, y, 2.5 * k, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          }
        }
      }
      for (const p of patches) {
        if (!p.live) continue;
        const [x, y] = W2M(p.x, p.z);
        g.fillStyle = 'rgba(210,70,55,0.85)';
        g.beginPath(); g.arc(x, y, 2.2 * k + 1, 0, Math.PI * 2); g.fill();
      }
      if (job) {
        const [x0, y0] = W2M(job.sc.x, job.sc.z);
        const win = isGuide('nails');
        if (!win) {
          // VIEC code72 item 2: scatter job loses → faint dot only, no arrow/label
          const cx = S / 2, cy = S / 2, pad = 14 * k, rmax = S / 2 - pad;
          const dx = x0 - cx, dy = y0 - cy, rad = Math.hypot(dx, dy);
          const fx = rad > rmax ? cx + dx / rad * rmax : x0;
          const fy = rad > rmax ? cy + dy / rad * rmax : y0;
          g.globalAlpha = 0.4;
          g.fillStyle = GUIDE_COL.side.css;
          g.beginPath(); g.arc(fx, fy, 2.5 * k, 0, Math.PI * 2); g.fill();
          g.globalAlpha = 1;
        } else {
          // VIEC #1: dot clamped to the edge + arrow + metres when it falls off the small map
          // VIEC code72: nail-scatter job = roadside-job CAM ĐỎ
          const em = edgeMark(g, S, x0, y0, GUIDE_COL.side.css, k,
            Math.round(Math.hypot(job.sc.x - ps.x, job.sc.z - ps.z)));
          const x = em.x, y = em.y;
          const r = (big ? 7 : 6) * k * (1 + 0.25 * Math.sin(ft * 6));
          g.fillStyle = GUIDE_COL.side.css;
          g.strokeStyle = '#000'; g.lineWidth = 2 * k;
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
          g.fillStyle = '#000'; g.font = 'bold ' + Math.round(9 * k + 2) + 'px sans-serif';
          g.fillText('!', x, y + 0.5);
          g.font = 'bold ' + Math.max(11, Math.round(10 * k + 4)) + 'px sans-serif';
          g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.9)'; g.fillStyle = GUIDE_COL.side.css;
          if (!big) g.strokeText('Rải đinh', x, y + r + 9 * k);
          g.needName = big;
          g.fillText('Rải đinh', x, y + r + 9 * k);
          g.needName = false;
        }
      }
      if (biz) {
        const [x, y] = W2M(biz.stall.x, biz.stall.z);
        const r = (big ? 8 : 6) * k * (1 + 0.2 * Math.sin(ft * 5));
        g.fillStyle = '#ffd54a';
        g.strokeStyle = '#000'; g.lineWidth = 2 * k;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#000'; g.font = 'bold ' + Math.round(9 * k + 2) + 'px sans-serif';
        g.fillText('$', x, y + 0.5);
      }
    });
  }

  // ---------------- key ----------------
  function key(e) {
    if (e.code !== 'KeyX' || e.repeat) return false;
    if (!ctx.state.started || ctx.state.paused) return false;
    if (biz) { endBiz(false); return true; }
    // item 18: no NEW nail business while a story mission runs (missionBusy/storyOn also
    // blocks the ambient summoner in update). Placed before the job branch so a frozen
    // job cannot spam distance toasts over the story HUD either.
    if (storyOn()) { toast('Đang làm nhiệm vụ cốt truyện — việc bắt đinh/mở tiệm để sau', 'Story mission in progress — nail busts and stalls can wait', '#ffb74d'); return true; }
    if (job && nearestStall(9)) {
      const w = flat ? STOP_HERE : TYRE_OK;
      toast(w[0], w[1], '#ffd54a');
      return true;
    }
    if (job) {
      const pd = Math.hypot(ps.x - job.sc.x, ps.z - job.sc.z);
      toast('Thằng rải đinh còn cách ' + Math.round(pd) + ' m, đuổi theo!',
        'The scatterer is ' + Math.round(pd) + 'm away — catch him!', '#ff7043');
      return true;
    }
    const st = nearestStall(6);
    if (st) {
      if (flat) {
        // bug153 #8: repair only runs for the flat bike itself, stopped — be honest
        if (ps.onFoot || !ps.vehicle) {
          toast('Đang đi bộ — phải ngồi trên xe mới vá được', 'On foot — you must be on the bike to patch it', '#ffb74d');
        } else if (flatV && flatV !== ps.vehicle) {
          toast('Xe này không phải chiếc bị thủng — về lại xe đó rồi dừng để vá', 'Not the flat bike — get back on it and stop to patch', '#ffb74d');
        } else {
          toast('Đang ở tiệm vá xe — dừng xe lại để vá (30.000₫)',
            'You are at the patch stall — stop to get patched (30,000₫)', '#ffd54a');
        }
      } else {
        startBiz(st);
      }
      return true;
    }
    if (cdT > 0) { toast('Bình tĩnh đã… còn ' + Math.ceil(cdT) + 's', 'Hold on… ' + Math.ceil(cdT) + 's left', '#ffb74d'); return true; }
    if (missionBusy()) { toast('Đang có nhiệm vụ khác — xong việc rồi hẵng bắt đinh', 'Finish the current mission first', '#ffb74d'); return true; }
    return summonJob(true);
  }

  // small test/debug handle — GH === ctx
  ctx.nails = {
    get job() { return job ? { x: job.sc.x, z: job.sc.z, h: job.sc.h } : null; },   // code155: +h for shot scripts
    get livePatches() { let n = 0; for (const p of patches) if (p.live) n++; return n; },
    get patchList() { const r = []; for (const p of patches) if (p.live) r.push({ x: p.x, z: p.z }); return r; },
    get stalls() { return stalls.map((s) => ({ x: s.x, z: s.z })); },
    get flat() { return flat; },
    get biz() { return biz ? { served: biz.served, money: biz.money, t: biz.t } : null; },
    get busts() { return save.busts; },
    // test-only hook (patchshop_test / nailchase_test) — plain functions, no
    // THREE objects, so the construction PRNG stream is untouched.
    debug: {
      flat: (v) => { flat = !!v; flatV = v ? (ps.vehicle || null) : null; repairT = 0; debtN = 0; },
      drop: (x, z, h) => dropPatch(x, z, h || 0),
      clear: () => clearPatches(),
      summon: () => summonJob(true),
    },
  };

  return {
    id: 'nails',
    key,
    // exposed so fuel.js roadside rescue can see/fix the flat (one rescue trip
    // covers fuel AND tyre) and skip the call while a stall is in reach
    // on foot the flat is "yours" regardless of which wheel it sits on (the
    // borrow hand-off in 30_player.js reads this to park it); while riding it
    // only counts for the bike that actually has the puncture
    isFlat() { return flat && (!ps.vehicle || flatV === null || flatV === ps.vehicle); },
    fixFlat() { flat = false; flatV = null; repairT = 0; debtN = 0; noMoneyT = 0; },
    // code16: borrowed scooters take the loan on healthy tyres — the player's
    // own flat is parked by 30_player.js and handed back through setFlat(true)
    setFlat(v) { flat = !!v; if (!flat) flatV = null; repairT = 0; debtN = 0; noMoneyT = 0; },
    nearStall(d) { return !!nearestStall(d); },
    // stall spots for nearby.js B dispatch (VIEC code31)
    get stalls() { return stalls.map((s) => ({ x: s.x, z: s.z })); },
    start() {
      if (!placed) { placed = true; placeStalls(); }
      clearJob();
      pol.unclaim();   // VIEC #1: reset must not leave the slot held
      if (biz) { for (const c of biz.custs) disposePerson(c.p); biz = null; }
      flat = false; flatV = null; repairT = 0; noMoneyT = 0; cdT = 0; debtN = 0;
      wasStoryOn = false;
      ambT = AMBIENT_MIN + Math.random() * (AMBIENT_MAX - AMBIENT_MIN);
      clearPatches();
    },
    update,
    frame,
    helpTitle: ['Rải đinh & tiệm vá xe', 'Nail scatterers & patch stalls'],
    help: [
      { key: 'X', vi: 'Gọi tên rải đinh ra để tóm; đứng gần tiệm VÁ XE thì bấm X để MỞ TIỆM vá xe riêng (bị công an để ý)', en: 'Summon a nail scatterer to bust; stand near a VÁ XE stall and X opens YOUR patch stall (police notice)' },
      { key: 'F', vi: 'Đấm / húc xe vào tên rải đinh để tóm (thưởng 60.000₫)', en: 'Punch or ram the scatterer to bust him (60,000₫ reward)' },
      { key: '—', vi: 'Dính đinh thì xe chậm và chao đảo: dừng ở tiệm vá xe, trả 30.000₫ (thiếu thì ghi nợ), hoặc đứng yên 8 giây chờ cứu hộ tới vá, 60.000₫', en: 'Flat tyre? The bike crawls and wobbles — stop 1.5s at a patch stall (30,000₫, debt if short), or stand still 8 s for roadside rescue (60,000₫)' },
    ],
  };
}
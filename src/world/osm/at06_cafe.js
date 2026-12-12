// AT06 (WAVE 25) — Egg coffee in an Old Quarter alley: narrow stairs up to a
// balcony over Hoan Kiem lake. Real shop: CÀ PHÊ GIẢNG (egg coffee), 39
// Nguyễn Hữu Huân — birthplace of Hanoi egg coffee, from 1946.
// Verification status (no web access at build time): name + address confirmed
// via in-game precedent life_data.js 'giang' and OSM street presence in
// streets.json (Phố Nguyễn Hữu Huân, south segment, ~100 m east of the lake's
// east shore). OPEN STATUS and the real logo/slogan could NOT be verified
// offline -> the sign uses plain classic OQ cafe lettering (name + address +
// founding year), no invented logo, no prices. The task's "balcony over the
// lake" is a scene element: the real shop is a street-front tube house; the
// balcony faces west over the rooftops toward the lake.
// Base play-v9-fixed. Additive module: never mutates city data; placements
// guarded (colliders + roadway + water), NaN-audited, deterministic (seeded).
// Draw budget: +5 (static, glow, sign, npc, intro-sprite-when-near) vs the
// spec cap of +2% (~+14).
import { mergeTransformed } from './merge_geo.js';
import { roadAt, normName } from './profiles.js';
import { parkedScooter } from './parked.js';
import { getLib, SKIN_TONES, SHIRT_COLORS, PANTS_COLORS } from '../35_chars.js';

const HALF_W = [5.5, 4.75, 4.25, 3.75, 2.75, 2.25, 2, 1.6];
const MATCH = 'nguyen huu huan';   // normName() folds diacritics + pho/ngo prefix
const SEAT_DROP = 0.83;            // 33_crowd.js: sit origin y = seatTop - SEAT_DROP
const COL = {
  PLASTER: 0xcbb491, PLASTER2: 0xb89f78, WOOD: 0x4a3423, WOOD2: 0x5a4632,
  DARK: 0x241a12, GLASS: 0x1c2730, STEEL: 0x2b2e33, SLAB: 0x9a9184,
  ROOF: 0x6e675e, TOP: 0xcfc8b8, CREAM: 0xf3ead8, AMBER: 0x8a5a2b,
  THERMOS: 0xa3282d, LANT: 0xffc46b, BULB: 0xffe3a0, IWARM: 0xffd9a0,
};
const STOOL = [0x1e63c8, 0xd32f2f, 0x1e63c8, 0x2e7d32];
const SCOOT = [0xb3201c, 0x1565c0, 0x212121];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function strSeed(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function segD2(ax, az, bx, bz, px, pz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + t * dx - px, z = az + t * dz - pz;
  return x * x + z * z;
}

export function create(ctx) {
  const city = ctx.city, THREE = ctx.THREE;
  if (!city || !city.group || city.group.name !== 'city-osm' || !THREE || !ctx.scene) return null;
  const K = {
    built: 0, rebuilds: 0, site: null, tables: 0, stools: 0, bikes: 0,
    sitters: 0, vendor: 0, npcMode: 'none', signOk: false, introOk: false,
    glow: 0, nan: 0, errs: 0, onRoad: 0, tries: 0,
  };
  window.__at06 = K;
  const rng = mulberry32(strSeed('at06-giang-1946'));
  const group = new THREE.Group(); group.name = 'at06-cafe';
  const matStatic = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const mStatic = new THREE.Mesh(new THREE.BufferGeometry(), matStatic);
  const mGlow = new THREE.Mesh(new THREE.BufferGeometry(), matGlow);
  const mSign = new THREE.Mesh(new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const mNpc = new THREE.Mesh(new THREE.BufferGeometry(), matStatic);
  mStatic.name = 'at06-static'; mGlow.name = 'at06-glow';
  mSign.name = 'at06-sign'; mNpc.name = 'at06-npc';
  for (const m of [mStatic, mGlow, mSign, mNpc]) { m.frustumCulled = false; group.add(m); }
  let intro = null, signTex = null, libRetry = false;
  ctx.scene.add(group);
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const cylG = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);
  const sphG = new THREE.SphereGeometry(0.5, 8, 6);
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
    _p = new THREE.Vector3(), _s = new THREE.Vector3();
  // P: part in site-frame coords (a = west/into-building, b = south along the
  // street); transformed to world by W() + the frame yaw at call time.
  function P(L, geo, a, y, b, sx, sy, sz, hex, yaw) {
    const w = W(a, b);
    _e.set(0, S.yaw + (yaw || 0), 0); _q.setFromEuler(_e);
    _p.set(w.x, y, w.z); _s.set(sx, sy, sz);
    _m4.compose(_p, _q, _s); L.push({ geo, m: _m4.clone(), colorHex: hex });
  }
  // PMF: pitched part (stair stringers/rails): T(W) · Ry(S.yaw) · Rz(alpha) · S
  const _qy = new THREE.Quaternion(), _qz = new THREE.Quaternion(),
    _AY = new THREE.Vector3(0, 1, 0), _AZ = new THREE.Vector3(0, 0, 1);
  function PMF(L, geo, a, y, b, alpha, sx, sy, sz, hex) {
    const w = W(a, b);
    _qy.setFromAxisAngle(_AY, S.yaw); _qz.setFromAxisAngle(_AZ, alpha);
    _q.copy(_qy).multiply(_qz);
    _p.set(w.x, y, w.z); _s.set(sx, sy, sz);
    _m4.compose(_p, _q, _s); L.push({ geo, m: _m4.clone(), colorHex: hex });
  }

  // ---------- OSM ingest: Phố Nguyễn Hữu Huân (folded-name match) ----------
  let segs = [];
  function ingest(data) {
    segs = [];
    const roads = data.roads || [], names = data.names || [];
    for (const r of roads) {
      const nm = r[1] >= 0 ? (names[r[1]] || '') : '';
      if (!nm || normName(nm) !== MATCH) continue;
      const e = r[2];
      if (!e || e.length < 4) continue;
      const hw = HALF_W[r[0]] || 2;
      let x = e[0] / 2, z = e[1] / 2;
      for (let i = 2; i + 1 < e.length; i += 2) {
        const nx = x + e[i] / 2, nz = z + e[i + 1] / 2;
        if (Math.hypot(nx - x, nz - z) >= 0.5) segs.push({ ax: x, az: z, bx: nx, bz: nz, hw });
        x = nx; z = nz;
      }
    }
  }
  // Pavement-aware clearance. The strip between the kerb (a=-1.7) and the
  // facade (a=0) is legal ground for cafe stools / parked scooters (real OQ
  // pattern), so footprint samples and item audits use SMALL margins instead
  // of the old roadClear(r+0.3) which failed every pavement sample by design.
  function segHit(x, z, m) {                       // within m of any NHH kerb?
    for (const s of segs) {
      const rr = s.hw + m;
      if (segD2(s.ax, s.az, s.bx, s.bz, x, z) < rr * rr) return true;
    }
    return false;
  }
  function offRoad(x, z) {                         // footprint sample: off ALL drawn roads
    if (segHit(x, z, 0.1)) return false;
    const ra = roadAt(x, z);
    if (ra && ra[0] < ra[1] / 2 + 0.15) return false;
    return true;
  }
  function onRoad(x, z, r) {                       // strict item-overlap audit
    if (segHit(x, z, r)) return true;
    const ra = roadAt(x, z);
    if (ra && ra[0] < ra[1] / 2 + r * 0.5) return true;
    return false;
  }
  function blocked(x, z, r) {
    const cols = city.colliders;
    if (cols && cols.query && cols.query(x, z, r || 0.2).length) return true;
    if (city.waterAt && city.waterAt(x, z)) return true;
    return false;
  }

  // ---------- site: WEST (lake) side of the south NHH segment ----------
  // Local frame at the facade centre: a = west (into the building, toward the
  // lake), b = south along the street, y up. The street runs ~N-S here, so the
  // frame is within ~2 deg of world axes; all parts are placed in-frame and
  // transformed by W()/yaw below.
  const DP = 7.2, FR = 0.7, HB = 2.1, H = 12.6;   // depth / recess / half-width / height
  let S = null;                                   // chosen site frame
  function pickSite() {
    if (!segs.length) { K.diag = { why0: 'nosegs' }; return null; }
    let best = null, bd = 1e9;
    for (const s of segs) {                        // segment nearest (212.5, -334)
      const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2;
      const d = (mx - 212.5) * (mx - 212.5) + (mz + 334) * (mz + 334);
      if (d < bd) { bd = d; best = s; }
    }
    const s = best;
    const dx = s.bx - s.ax, dz = s.bz - s.az, len = Math.hypot(dx, dz);
    if (len < 20 || Math.abs(dx) > Math.abs(dz) * 0.6) {   // need a N-S run
      K.diag = { why0: 'len/orient', len: Math.round(len), dx: Math.round(dx), dz: Math.round(dz) };
      return null;
    }
    const ux = dx / len, uz = dz / len;
    let nx = -uz, nz = ux;                         // west-ish normal
    if (nx > 0) { nx = uz; nz = -ux; }
    // scan z positions from the segment middle outward
    const zA = Math.min(s.az, s.bz), zB = Math.max(s.az, s.bz);
    const z0 = (zA + zB) / 2;
    let lastWhy = null;
    for (let k = 0; k <= 20; k++) {
      K.tries++;
      const tz = z0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 4.5;
      if (tz < zA + 6 || tz > zB - 6) continue;
      const t = (tz - s.az) / (s.bz - s.az);
      const px = s.ax + t * dx, pz = s.az + t * dz;
      const off = s.hw + 1.7;
      const fx = px + nx * off, fz = pz + nz * off;   // facade-plane centre
      // ground-clearance samples: building, balcony+stairs, sidewalk cafe, bikes
      const why = siteClear(fx, fz, nx, nz);
      if (!why) {
        const yaw = Math.atan2(-nz, nx);             // frame yaw: local x -> normal
        return { fx, fz, tz, nx, nz, yaw, hw: s.hw };
      }
      lastWhy = why;
    }
    K.diag = { segHw: s.hw, segLen: Math.round(len), segA: [Math.round(s.ax), Math.round(s.az)],
      segB: [Math.round(s.bx), Math.round(s.bz)], cand: KD.cand, blk: KD.blk, road: KD.road, lastWhy };
    return null;
  }
  // world position of frame point (a = west/into-building, b = south along street)
  function W(a, b) {
    return { x: S.fx + S.nx * a - S.nz * b, z: S.fz + S.nz * a + S.nx * b };
  }
  // ground clearance for every footprint zone of the scene; returns null when
  // clear, else a short reason string (diagnostics for K.diag)
  const KD = { cand: 0, blk: 0, road: 0 };
  function siteClear(fx, fz, nx, nz) {
    KD.cand++;
    const zones = [
      // a0,a1,b0,b1, step
      [-0.15, DP + 0.1, -HB - 0.1, HB + 0.1, 2.2],      // building + front wall
      [DP - 0.2, DP + 1.5, -0.7, 3.5, 1.4],             // balcony + landing
      [-1.3, DP + 0.2, HB + 0.2, HB + 1.1, 1.6],        // stair run (south wall)
      [-1.35, 0.15, -HB - 0.2, HB + 0.2, 1.1],          // sidewalk cafe + door forecourt
      [-1.35, 0.1, -HB - 2.4, -HB + 0.1, 1.2],          // parked scooters (north)
    ];
    for (let zi = 0; zi < zones.length; zi++) {
      const z = zones[zi];
      for (let a = z[0]; a <= z[1] + 1e-6; a += z[4]) {
        for (let b = z[2]; b <= z[3] + 1e-6; b += z[4]) {
          const wx = fx + nx * a - nz * b, wz = fz + nz * a + nx * b;
          if (blocked(wx, wz, 0.25)) { KD.blk++; return 'z' + zi + ':blk@a' + a.toFixed(1) + ',b' + b.toFixed(1); }
          if (!offRoad(wx, wz)) { KD.road++; return 'z' + zi + ':road@a' + a.toFixed(1) + ',b' + b.toFixed(1); }
        }
      }
    }
    return null;
  }

  // ---------- build ----------
  const placed = [];                        // ground items for the onRoad audit
  function audit(x, z, r) { placed.push({ x, z, r }); }
  function rebuild() {
    const SP = [], GP = [], NP = [];        // static / glow / npc parts
    placed.length = 0;
    S = pickSite();
    if (!S) { K.site = null; finish(null, null, null); return; }
    const yaw = S.yaw;
    const doorW = W(0.35, -0.9);
    K.site = { x: doorW.x, z: doorW.z, fx: S.fx, fz: S.fz, tz: S.tz,
      nx: S.nx, nz: S.nz, hw: S.hw };
    // ---- tube house: main block + recessed ground-floor front wall ----
    P(SP, boxG, (FR + DP) / 2, H / 2, 0, DP - FR, H, HB * 2, COL.PLASTER, yaw);
    P(SP, boxG, 0.69, (3.1 + H) / 2, 0, 0.1, H - 3.1, HB * 2, COL.PLASTER2, yaw);
    // front wall around the door opening (b -1.5..-0.3, h 2.3) — real gap:
    // no collider is added, the cafe is enterable through the recess.
    P(SP, boxG, FR / 2, 1.55, -1.8, FR, 3.1, 0.6, COL.WOOD, yaw);
    P(SP, boxG, FR / 2, 1.55, 0.9, FR, 3.1, 2.4, COL.WOOD, yaw);
    P(SP, boxG, FR / 2, 2.7, -0.9, FR, 0.8, 1.2, COL.WOOD, yaw);
    P(SP, boxG, -0.05, 0.03, -0.9, 0.3, 0.06, 1.3, COL.SLAB, yaw);   // doorstep
    P(SP, boxG, -0.025, 1.72, -1.8, 0.05, 0.25, 0.3, COL.CREAM, yaw); // no. plate
    // dim interior + counter seen through the opening
    P(SP, boxG, 1.675, 1.35, -0.9, 1.85, 2.7, 1.6, COL.DARK, yaw);
    P(SP, boxG, 1.35, 0.525, -0.9, 0.7, 1.05, 1.0, COL.WOOD2, yaw);
    P(GP, boxG, 1.35, 1.09, -0.9, 0.5, 0.06, 0.8, COL.IWARM, 0);     // counter light
    K.glow++;
    // cornices + parapet + roof
    P(SP, boxG, 0.31, 3.1, 0, 0.86, 0.16, HB * 2 + 0.2, COL.PLASTER2, yaw);
    for (const cy of [6.3, 9.5]) P(SP, boxG, 0.68, cy, 0, 0.24, 0.16, HB * 2 + 0.2, COL.PLASTER2, yaw);
    P(SP, boxG, 0.725, H + 0.175, 0, 0.25, 0.35, HB * 2 + 0.1, COL.PLASTER, yaw);
    P(SP, boxG, DP - 0.025, H + 0.175, 0, 0.25, 0.35, HB * 2 + 0.1, COL.PLASTER, yaw);
    for (const sb of [-HB + 0.025, HB - 0.025])
      P(SP, boxG, (DP + FR) / 2, H + 0.175, sb, DP - FR + 0.5, 0.35, 0.15, COL.PLASTER, yaw);
    P(SP, boxG, (FR + DP) / 2, H - 0.01, 0, DP - FR, 0.06, HB * 2, COL.ROOF, yaw);
    // windows: 3 floors x 2 (frame + glass + sill), east facade
    for (const yc of [4.7, 7.9, 11.1]) for (const wb of [-0.95, 0.95]) {
      P(SP, boxG, 0.67, yc, wb, 0.1, 1.5, 1.15, COL.WOOD, yaw);
      P(SP, boxG, 0.59, yc, wb, 0.06, 1.3, 0.95, COL.GLASS, yaw);
      P(SP, boxG, 0.62, yc - 0.79, wb, 0.24, 0.08, 1.25, COL.SLAB, yaw);
    }
    audit(doorW.x, doorW.z, 0.6);
    // ---- balcony over the rooftops (west wall), narrow steel stair to it ----
    const B0 = DP;                           // balcony slab starts at the west wall
    P(SP, boxG, B0 + 0.625, 3.35, 1.0, 1.35, 0.2, 3.0, COL.SLAB, yaw);   // slab
    P(SP, boxG, B0 + 0.675, 3.35, 2.925, 1.45, 0.2, 0.85, COL.SLAB, yaw); // landing
    for (let i = 0; i < 5; i++)              // west railing posts + top rail
      P(SP, boxG, B0 + 1.22, 3.925, -0.44 + i * 0.59, 0.06, 0.95, 0.06, COL.STEEL, yaw);
    P(SP, boxG, B0 + 1.22, 4.37, 1.0, 0.06, 0.06, 2.94, COL.STEEL, yaw);
    for (const pa of [0.1, 0.7, 1.22]) {     // south railing (b=2.44)
      P(SP, boxG, B0 + pa, 3.925, 2.44, 0.06, 0.95, 0.06, COL.STEEL, yaw);
    }
    P(SP, boxG, B0 + 0.62, 4.37, 2.44, 1.2, 0.06, 0.06, COL.STEEL, yaw);
    P(SP, boxG, B0 + 1.32, 3.925, 3.31, 0.06, 0.95, 0.06, COL.STEEL, yaw);
    P(SP, boxG, B0 + 0.625, 4.37, 3.31, 1.45, 0.06, 0.06, COL.STEEL, yaw);
    for (const pa of [0.1, 1.1])             // north railing (b=-0.44)
      P(SP, boxG, B0 + pa, 3.925, -0.44, 0.06, 0.95, 0.06, COL.STEEL, yaw);
    P(SP, boxG, B0 + 0.55, 4.37, -0.44, 1.1, 0.06, 0.06, COL.STEEL, yaw);
    // French door on the west wall: frame + glass + warm interior glow
    P(SP, boxG, DP - 0.02, 4.5, 1.0, 0.1, 2.1, 1.0, COL.WOOD, yaw);
    P(SP, boxG, DP - 0.08, 4.5, 1.0, 0.05, 1.9, 0.84, COL.GLASS, yaw);
    P(GP, boxG, DP - 0.04, 4.5, 1.0, 0.04, 1.8, 0.76, COL.IWARM, 0);
    K.glow++;
    P(SP, sphG, B0 + 1.22, 4.52, -0.44, 0.1, 0.1, 0.1, COL.BULB, yaw);   // corner bulbs
    P(SP, sphG, B0 + 1.22, 4.52, 2.44, 0.1, 0.1, 0.1, COL.BULB, yaw);
    K.glow += 2;
    // balcony tables + stools (seat top 3.92 -> sitters at 3.92 - SEAT_DROP)
    for (const tb of [0.15, 1.85]) {
      P(SP, cylG, 7.85, 4.17, tb, 0.68, 0.05, 0.68, COL.TOP, yaw);
      P(SP, cylG, 7.85, 3.82, tb, 0.09, 0.7, 0.09, COL.STEEL, yaw);
      P(SP, cylG, 7.85, 3.48, tb, 0.4, 0.05, 0.4, COL.STEEL, yaw);
    }
    K.tables += 2;
    const BST = [[7.5, 0.15], [7.5, 1.85], [8.2, 1.0]];
    for (let i = 0; i < BST.length; i++) {
      P(SP, boxG, BST[i][0], 3.89, BST[i][1], 0.32, 0.06, 0.32, STOOL[i % 4], yaw);
      P(SP, boxG, BST[i][0], 3.66, BST[i][1], 0.09, 0.4, 0.09, STOOL[i % 4], yaw);
      K.stools++;
      const bw = W(BST[i][0], BST[i][1]);
      audit(bw.x, bw.z, 0.4);
    }
    // narrow steel stair: sidewalk (a=-0.9) up to the landing (a=7.3), b=2.92
    const A0 = -0.9, A1 = 7.3, RISE = 3.45, NT = 14;
    const TR = (A1 - A0) / NT, RI = RISE / NT, AL = Math.atan2(RISE, A1 - A0);
    for (let i = 1; i <= NT; i++)
      P(SP, boxG, A0 + (i - 0.5) * TR, i * RI - 0.03, 2.92, TR, 0.06, 0.95, COL.STEEL, yaw);
    for (const sb of [2.48, 3.36])
      PMF(SP, boxG, (A0 + A1) / 2, RISE / 2 + 0.05, sb, AL, Math.hypot(A1 - A0, RISE) + 0.75, 0.22, 0.07, COL.STEEL);
    PMF(SP, boxG, (A0 + A1) / 2, RISE / 2 + 0.92, 3.36, AL, Math.hypot(A1 - A0, RISE) + 0.75, 0.05, 0.05, COL.STEEL);
    for (const t of [0.1, 0.35, 0.6, 0.85])
      P(SP, boxG, A0 + t * (A1 - A0), t * RISE + 0.46, 3.36, 0.05, 0.92, 0.05, COL.STEEL, yaw);
    for (let i = 0; i < 6; i++) {                 // stair-rail bulbs
      const t = 0.08 + i * 0.168;
      P(GP, sphG, A0 + t * (A1 - A0), 0.87 + t * RISE, 3.36, 0.09, 0.09, 0.09, COL.BULB, 0);
    }
    K.glow += 6;
    const sbW = W(A0, 2.92);
    audit(sbW.x, sbW.z, 0.7);
    // ---- sidewalk cafe (a<0): 2 low tables + 6 plastic stools ----
    for (const tb of [-0.55, 1.05]) {
      P(SP, cylG, -0.85, 0.74, tb, 0.72, 0.05, 0.72, COL.TOP, yaw);
      P(SP, cylG, -0.85, 0.39, tb, 0.1, 0.7, 0.1, COL.STEEL, yaw);
      P(SP, cylG, -0.85, 0.045, tb, 0.44, 0.05, 0.44, COL.STEEL, yaw);
      const tw = W(-0.85, tb);
      audit(tw.x, tw.z, 0.5);
    }
    K.tables += 2;
    const SST = [[-1.15, -0.8], [-0.9, -1.2], [-0.9, 0.15], [-1.15, 0.8], [-1.2, 1.5], [-0.85, 1.75]];
    for (let i = 0; i < SST.length; i++) {        // seat top 0.47 -> sitters at -0.36
      P(SP, boxG, SST[i][0], 0.44, SST[i][1], 0.32, 0.06, 0.32, STOOL[i % 4], yaw);
      P(SP, boxG, SST[i][0], 0.21, SST[i][1], 0.09, 0.38, 0.09, STOOL[i % 4], yaw);
      K.stools++;
      const sw = W(SST[i][0], SST[i][1]);
      audit(sw.x, sw.z, 0.35);
    }
    // table props: egg-coffee glasses + carafe (t1); thermos + glass (t2)
    P(SP, cylG, -0.72, 0.81, -0.42, 0.07, 0.09, 0.07, COL.CREAM, yaw);
    P(SP, cylG, -0.98, 0.81, -0.66, 0.07, 0.09, 0.07, COL.CREAM, yaw);
    P(SP, cylG, -0.85, 0.85, -0.78, 0.1, 0.17, 0.1, COL.AMBER, yaw);
    P(SP, cylG, -0.85, 0.885, 1.05, 0.09, 0.24, 0.09, COL.THERMOS, yaw);
    P(SP, cylG, -0.85, 1.02, 1.05, 0.07, 0.04, 0.07, COL.STEEL, yaw);
    P(SP, cylG, -1.05, 0.81, 1.3, 0.07, 0.09, 0.07, COL.CREAM, yaw);
    // ---- motorbikes parked along the kerb (north of the forecourt) ----
    const scootG = parkedScooter(THREE);
    const SKP = [[-0.6, -2.75], [-0.9, -3.35], [-0.6, -3.95]];
    for (let i = 0; i < SKP.length; i++) {
      P(SP, scootG, SKP[i][0], 0, SKP[i][1], 1, 1, 1, SCOOT[i % 3], Math.PI / 2 + (rng() - 0.5) * 0.16);
      K.bikes++;
      const kw = W(SKP[i][0], SKP[i][1]);
      audit(kw.x, kw.z, 0.6);
    }
    // ---- night light: door lanterns ----
    P(GP, sphG, -0.12, 2.62, -1.62, 0.13, 0.16, 0.13, COL.LANT, 0);
    P(GP, sphG, -0.18, 2.62, -0.18, 0.13, 0.16, 0.13, COL.LANT, 0);
    K.glow += 2;
    // ---- signboard over the door: real name + address + founding year ----
    if (!signTex) {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 128;
      const c2 = cv.getContext('2d');
      c2.fillStyle = '#2e1a12'; c2.fillRect(0, 0, 512, 128);
      c2.strokeStyle = '#c9a24b'; c2.lineWidth = 6; c2.strokeRect(5, 5, 502, 118);
      c2.textAlign = 'center'; c2.textBaseline = 'middle';
      const T1 = 'CÀ PHÊ TRỨNG GIẢNG';
      let fs = 46;
      c2.font = `bold ${fs}px Georgia, serif`;
      while (c2.measureText(T1).width > 468 && fs > 22) {
        fs -= 2; c2.font = `bold ${fs}px Georgia, serif`;
      }
      c2.fillStyle = '#e8c36a'; c2.fillText(T1, 256, 46);
      const T2 = '39 Nguyễn Hữu Huân · Từ 1946';
      let fs2 = 27;
      c2.font = `${fs2}px Georgia, serif`;
      while (c2.measureText(T2).width > 468 && fs2 > 14) {
        fs2 -= 1; c2.font = `${fs2}px Georgia, serif`;
      }
      c2.fillStyle = '#f0e6d2'; c2.fillText(T2, 256, 96);
      signTex = new THREE.CanvasTexture(cv);
      signTex.colorSpace = THREE.SRGBColorSpace;
      mSign.material.map = signTex;
      mSign.material.needsUpdate = true;
    }
    K.signOk = true;
    {
      const sg = new THREE.PlaneGeometry(2.4, 0.6);
      const swp = W(-0.075, -0.85);
      _e.set(0, yaw - Math.PI / 2, 0); _q.setFromEuler(_e);   // normal -> east/road
      _p.set(swp.x, 2.7, swp.z); _s.set(1, 1, 1);
      _m4.compose(_p, _q, _s);
      sg.applyMatrix4(_m4);
      mSign.geometry.dispose();
      mSign.geometry = sg;
    }
    // ---- intro sprite (created once; shown when the player comes near) ----
    if (!intro) {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 160;
      const c2 = cv.getContext('2d');
      c2.fillStyle = 'rgba(24,16,10,0.86)'; c2.fillRect(0, 0, 512, 160);
      c2.strokeStyle = '#c9a24b'; c2.lineWidth = 5; c2.strokeRect(4, 4, 504, 152);
      c2.textAlign = 'center'; c2.textBaseline = 'middle';
      const V1 = 'Cà phê trứng Giảng — nơi khai sinh cà phê trứng Hà Nội';
      let f1 = 27;
      c2.font = `bold ${f1}px Georgia, serif`;
      while (c2.measureText(V1).width > 470 && f1 > 13) {
        f1 -= 1; c2.font = `bold ${f1}px Georgia, serif`;
      }
      c2.fillStyle = '#e8c36a'; c2.fillText(V1, 256, 58);
      const V2 = 'Giang Cafe — birthplace of Hanoi egg coffee, since 1946';
      let f2 = 23;
      c2.font = `${f2}px Georgia, serif`;
      while (c2.measureText(V2).width > 470 && f2 > 12) {
        f2 -= 1; c2.font = `${f2}px Georgia, serif`;
      }
      c2.fillStyle = '#f0e6d2'; c2.fillText(V2, 256, 112);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      intro = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
      intro.name = 'at06-intro';
      intro.scale.set(5.2, 1.63, 1);
      const iw = W(-1.6, -0.85);
      intro.position.set(iw.x, 6.6, iw.z);
      intro.visible = false;
      group.add(intro);
    }
    K.introOk = true;
    // ---- NPCs: 3 sitters + 1 vendor (charlib bake; blocky fallback) ----
    const lib = getLib();
    let npcOk = false;
    if (lib && lib.count > 0) {
      const ok = (pose, tpl) => {
        try {
          const cn = lib.clipFor(pose, tpl);
          return !!(lib.clips && lib.clips[cn] && lib.bake(tpl, pose));
        } catch (e) { return false; }
      };
      const SIT = [
        { a: -1.15, b: -0.8, ta: -0.85, tb: -0.55, y: 0.47 - SEAT_DROP, tpl: 1 },
        { a: -1.15, b: 0.8, ta: -0.85, tb: 1.05, y: 0.47 - SEAT_DROP, tpl: 3 },
        { a: 7.5, b: 0.15, ta: 7.85, tb: 0.15, y: 3.92 - SEAT_DROP, tpl: 5 },
      ];
      for (const s of SIT) {
        const tpl = s.tpl % lib.count;
        if (!ok('sit', tpl)) continue;
        const g = lib.bake(tpl, 'sit');
        if (!g) continue;
        const thf = Math.atan2(s.ta - s.a, s.tb - s.b);   // template faces +Z
        const w = W(s.a, s.b);
        _e.set(0, yaw + thf, 0); _q.setFromEuler(_e);
        _p.set(w.x, s.y, w.z); _s.set(1, 1, 1);
        _m4.compose(_p, _q, _s);
        const c = g.clone(); c.applyMatrix4(_m4);
        NP.push({ geo: c });                              // keep charlib colors
        K.sitters++;
      }
      const vtpl = 7 % lib.count;
      if (ok('stand', vtpl)) {
        const g = lib.bake(vtpl, 'stand');
        if (g) {
          const w = W(0.35, -0.9);
          _e.set(0, yaw - Math.PI / 2, 0); _q.setFromEuler(_e);  // faces the street
          _p.set(w.x, 0.02, w.z); _s.set(1, 1, 1);
          _m4.compose(_p, _q, _s);
          const c = g.clone(); c.applyMatrix4(_m4);
          NP.push({ geo: c });
          K.vendor = 1;
        }
      }
      npcOk = K.sitters > 0;
      if (npcOk) K.npcMode = 'charlib';
    }
    if (!npcOk) {
      // charlib not ready: blocky figures now, retry a bake once it loads
      libRetry = true;
      K.npcMode = 'blocky';
      const fig = (a, y, b, sit, i) => {
        const shirt = SHIRT_COLORS[i % SHIRT_COLORS.length];
        const pants = PANTS_COLORS[i % PANTS_COLORS.length];
        const skin = SKIN_TONES[i % SKIN_TONES.length];
        if (sit) {
          P(SP, boxG, a, y + 0.02, b + 0.18, 0.3, 0.13, 0.4, pants, 0);      // thighs
          P(SP, boxG, a - 0.09, y - 0.24, b + 0.33, 0.11, 0.42, 0.12, pants, 0);
          P(SP, boxG, a + 0.09, y - 0.24, b + 0.33, 0.11, 0.42, 0.12, pants, 0);
          P(SP, boxG, a, y + 0.35, b, 0.34, 0.55, 0.2, shirt, 0);            // torso
          P(SP, sphG, a, y + 0.74, b, 0.22, 0.22, 0.22, skin, 0);            // head
        } else {
          P(SP, boxG, a, 0.42, b, 0.3, 0.8, 0.2, pants, 0);
          P(SP, boxG, a, 1.1, b, 0.36, 0.55, 0.22, shirt, 0);
          P(SP, sphG, a, 1.52, b, 0.22, 0.22, 0.22, skin, 0);
        }
      };
      fig(-1.5, 0.47 - SEAT_DROP, -0.8, true, 0);
      fig(-1.5, 0.47 - SEAT_DROP, 0.8, true, 2);
      fig(7.5, 3.92 - SEAT_DROP, 0.15, true, 4);
      fig(0.35, 0, -0.9, false, 1);
      K.sitters = 3; K.vendor = 1;
    }
    // ---- audits + merge ----
    for (const ca of [0.1, DP]) for (const cb of [-HB, HB]) {
      const cw = W(ca, cb);
      audit(cw.x, cw.z, 0.3);
    }
    for (const p of placed) if (onRoad(p.x, p.z, p.r)) K.onRoad++;
    finish(SP, GP, NP);
    K.built = 1;
    K.rebuilds++;
  }
  function nanScan(g) {
    if (!g) return 0;
    const at = g.getAttribute('position');
    if (!at) return 0;
    let n = 0;
    const a = at.array;
    for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) n++;
    return n;
  }
  function finish(sp, gp, np) {
    const olds = [mStatic.geometry, mGlow.geometry, mNpc.geometry];
    let g1 = null, g2 = null, g3 = null;
    if (sp && sp.length) { g1 = mergeTransformed(THREE, sp); K.nan += nanScan(g1); }
    if (gp && gp.length) { g2 = mergeTransformed(THREE, gp); K.nan += nanScan(g2); }
    if (np && np.length) { g3 = mergeTransformed(THREE, np); K.nan += nanScan(g3); }
    const lib = getLib();
    mNpc.material = (g3 && lib && lib.material) ? lib.material : matStatic;
    mNpc.userData.noCast = true;
    mStatic.geometry = g1 || new THREE.BufferGeometry();
    mGlow.geometry = g2 || new THREE.BufferGeometry();
    mNpc.geometry = g3 || new THREE.BufferGeometry();
    if (!sp) {                       // site lost: clear the sign plane too
      mSign.geometry.dispose();
      mSign.geometry = new THREE.BufferGeometry();
    }
    for (const o of olds) if (o && o.dispose) o.dispose();
  }

  // ---------- update loop (PU12 pattern) ----------
  let ingested = false, acc = 0, wasLoading = false, force = false;
  function update(h) {
    try {
      if (!ingested) {
        const nd = ctx.osmNames;
        if (!(nd && nd.ready && nd.data)) return;
        ingest(nd.data);
        ingested = true; force = true;
      }
      const ts = city.tileStats ? city.tileStats() : null;
      if (ts && ts.loading) { wasLoading = true; return; }
      if (wasLoading) { wasLoading = false; force = true; }
      if (libRetry) {
        const lib = getLib();
        if (lib && lib.count > 0) { libRetry = false; force = true; }
      }
      const ps = ctx.player && ctx.player.state;
      if (intro && K.site && ps) {          // intro fades in within ~30 m
        const d = Math.hypot(ps.x - intro.position.x, ps.z - intro.position.z);
        const o = Math.max(0, Math.min(1, (30 - d) / 4, (d - 2) / 2));
        intro.material.opacity = o;
        intro.visible = o > 0.02;
      }
      acc += h;
      if (acc < 0.5 && !force) return;
      acc = 0;
      if (!K.built || force) { rebuild(); force = false; }
    } catch (e) {
      K.errs++;
      if (K.errs < 4) console.warn('[at06]', (e && e.message) || e);
    }
  }
  return {
    id: 'at06cafe', group,
    count: () => K.tables + K.stools + K.bikes + K.sitters + K.vendor,
    update,
  };
}
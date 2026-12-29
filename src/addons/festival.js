// festival.js — festival calendar on the 24-day game year (2 days per lunar
// month, same convention as the trade addon: a new game starts on day 12 =
// lunar month 7). Day count = dayT wraps since the new game, saved in
// localStorage 'hanoi36_festival'.
//   Tết (months 12 + 1): red lantern strings + peach blossom (đào) on the lake
//     ring and Old Quarter streets, "CHÚC MỪNG NĂM MỚI" banners; Giao thừa
//     (00:00 on the last night of month 12) = big fireworks over Hoàn Kiếm.
//   Every 7th day: a small fireworks show at 21:00.
//   Trung thu (month 8): star lanterns, a lion-dance (múa lân) troupe walking
//     an Old Quarter loop with a drum loop, children carrying lanterns.
//   Quốc khánh (month 7, day 2): flags on poles around the Ba Đình boulevard.
// Nothing is built while no festival is on; everything is disposed when it ends.
// Test hooks: ctx.festival = { today(), setDay(n), fireworksNow(kind), stats() }.
import { getLib } from '../world/35_chars.js';

const SAVE_KEY = 'hanoi36_festival';
const DPM = 2, YEAR = DPM * 12, START_DAY = 12;
const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;

export function monthOf(day) { return Math.floor(mod(day, YEAR) / DPM) + 1; }
export function festivalOf(day) {
  const m = monthOf(day), dom = mod(day, DPM) + 1;
  if (m === 12 || m === 1) return 'tet';
  if (m === 8) return 'trungthu';
  if (m === 7 && dom === 2) return 'quockhanh';
  return null;
}
const NAMES = {
  tet: ['Tết Nguyên Đán — phố phường treo đèn, hoa đào nở!', 'Lunar New Year — lanterns and peach blossom all over town'],
  trungthu: ['Tết Trung thu — đèn ông sao và múa lân phố cổ!', 'Mid-Autumn festival — star lanterns and lion dance in the Old Quarter'],
  quockhanh: ['Quốc khánh 2/9 — cờ đỏ sao vàng quanh Ba Đình', 'National Day — flags along the Ba Đình boulevard'],
};

export function create(ctx) {
  const { THREE, scene } = ctx;

  // ---------------------------------------------------------------- calendar
  const S = { day: START_DAY };
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (d && Number.isFinite(d.day)) S.day = Math.max(0, Math.floor(d.day));
  } catch { /* fresh */ }
  const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, day: S.day })); } catch { /* private */ } };
  const clockH = (dt) => (6 + dt * 24) % 24;
  const dayTAt = (h) => mod(h - 6, 24) / 24;     // clock hour -> dayT
  const isMuted = () => !!(ctx.state.muted || (ctx.audio && ctx.audio.muted));
  // Phây social feed (radio-phone addon): optional, guarded
  const feed = (vi, en, tag) => { try { if (ctx.feed && ctx.feed.post) ctx.feed.post(vi, en, tag); } catch { /* optional */ } };
  const toast = (vi, en, c) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, c || '#ffd54a'); };

  // ---------------------------------------------------------------- resources
  // A Bag owns everything a feature allocates so dispose() frees all of it.
  function Bag() {
    const g = [], m = [], t = [];
    return {
      group: new THREE.Group(),
      geo(x) { g.push(x); return x; }, mat(x) { m.push(x); return x; }, tex(x) { t.push(x); return x; },
      dispose() {
        if (this.group.parent) this.group.parent.remove(this.group);
        for (const x of g) x.dispose();
        for (const x of m) x.dispose();
        for (const x of t) x.dispose();
        g.length = m.length = t.length = 0;
      },
    };
  }
  function canvasTex(bag, w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const tx = bag.tex(new THREE.CanvasTexture(cv));
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    return tx;
  }
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
  function setInst(im, i, x, y, z, ry, sx, sy, sz) {
    _e.set(0, ry || 0, 0); _q.setFromEuler(_e);
    _p.set(x, y, z); _s.set(sx || 1, sy || sx || 1, sz || sx || 1);
    im.setMatrixAt(i, _m4.compose(_p, _q, _s));
  }
  function instanced(bag, geo, mat, list, place) {
    const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    im.count = list.length;
    list.forEach((it, i) => place(im, i, it));
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;      // spread over the whole city: one bound would be huge anyway
    bag.group.add(im);
    return im;
  }
  // catenary points strung between a and b (endpoints excluded)
  function strand(out, ax, az, bx, bz, n, h, sag, extra) {
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1);
      out.push(Object.assign({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, y: h - sag * 4 * t * (1 - t) }, extra || {}));
    }
  }
  const ell = (a, rx, rz) => ({ x: Math.cos(a) * rx, z: Math.sin(a) * rz });
  const OQX = [], OQZ = [];
  for (let i = 0; i <= 9; i++) { OQX.push(320 + 62 * i); OQZ.push(-60 - 62 * i); }
  let rngS = 1234567;
  const rnd = () => { rngS = (Math.imul(rngS, 1664525) + 1013904223) >>> 0; return rngS / 4294967296; };

  // lantern strings: catenary points + the wire as one LineSegments
  function wires(bag, spans, n, h, sag) {
    const pos = [];
    for (const [ax, az, bx, bz] of spans) {
      let px = ax, py = h, pz = az;
      for (let k = 1; k <= n + 1; k++) {
        const t = k / (n + 1);
        const x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = h - sag * 4 * t * (1 - t);
        pos.push(px, py + 0.25, pz, x, y + 0.25, z);
        px = x; py = y; pz = z;
      }
    }
    const g = bag.geo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const l = new THREE.LineSegments(g, bag.mat(new THREE.LineBasicMaterial({ color: 0x2a2018 })));
    l.frustumCulled = false;
    bag.group.add(l);
  }
  // spans: lake-ring poles every ~24 m + zig-zags across each Old Quarter street row
  function lakeSpans(r1, r2, n) {
    const spans = [], poles = [];
    for (let k = 0; k < n; k++) {
      const a = ell((k / n) * TAU, r1, r2), b = ell(((k + 1) / n) * TAU, r1, r2);
      spans.push([a.x, a.z, b.x, b.z]); poles.push(a);
    }
    return { spans, poles };
  }
  function oqSpans() {
    const spans = [];
    for (let j = 0; j <= 9; j++) {
      const z = OQZ[j];
      for (let x = 320, k = 0; x < 878; x += 31, k++) {
        const o = k % 2 ? 1.8 : -1.8;
        spans.push([x, z + o, Math.min(878, x + 31), z - o]);
      }
    }
    return spans;
  }

  // emissive materials glow with the night factor
  const glowMats = new Set();
  function glowMat(bag, color, emissive, day, night) {
    const m = bag.mat(new THREE.MeshLambertMaterial({ color, emissive }));
    m.userData.glow = [day, night];
    glowMats.add(m);
    return m;
  }

  // ---------------------------------------------------------------- Tết
  function buildTet() {
    const bag = Bag();
    bag.group.name = 'festival-tet';
    // red lanterns: lake ring (inner promenade) + Old Quarter rows
    const lake = lakeSpans(262, 222, 64);
    const oq = oqSpans();
    const lan = [];
    for (const [ax, az, bx, bz] of lake.spans) strand(lan, ax, az, bx, bz, 7, 4.7, 0.9);
    for (const [ax, az, bx, bz] of oq) strand(lan, ax, az, bx, bz, 5, 5.6, 0.7);
    wires(bag, lake.spans, 7, 4.7, 0.9);
    wires(bag, oq, 5, 5.6, 0.7);
    const lanGeo = bag.geo(new THREE.SphereGeometry(0.24, 8, 6)); lanGeo.scale(1, 1.25, 1);
    const lanMat = glowMat(bag, 0xc0100c, 0xd01808, 0.2, 1.15);
    instanced(bag, lanGeo, lanMat, lan, (im, i, p) => setInst(im, i, p.x, p.y, p.z, 0, 1));
    const tasGeo = bag.geo(new THREE.CylinderGeometry(0.03, 0.06, 0.28, 5));
    instanced(bag, tasGeo, glowMat(bag, 0xffcc33, 0xffaa00, 0.1, 0.8), lan,
      (im, i, p) => setInst(im, i, p.x, p.y - 0.42, p.z, 0, 1));
    const poleGeo = bag.geo(new THREE.CylinderGeometry(0.07, 0.09, 5, 6)); poleGeo.translate(0, 2.5, 0);
    instanced(bag, poleGeo, bag.mat(new THREE.MeshLambertMaterial({ color: 0x8a1c14 })), lake.poles,
      (im, i, p) => setInst(im, i, p.x, 0, p.z, 0, 1));
    // peach blossom trees: lakeside + potted at Old Quarter corners
    const trees = [];
    for (let k = 0; k < 40; k++) { const a = ell((k + 0.5) / 40 * TAU, 257, 217); trees.push({ x: a.x, z: a.z, s: 1.05 + rnd() * 0.35 }); }
    for (let j = 0; j <= 9; j += 2) for (let i = 0; i <= 9; i += 3) trees.push({ x: OQX[i] + 2.4, z: OQZ[j] + 2.4, s: 0.6 });
    const trunkGeo = bag.geo(new THREE.CylinderGeometry(0.07, 0.13, 1.5, 5)); trunkGeo.translate(0, 0.75, 0);
    instanced(bag, trunkGeo, bag.mat(new THREE.MeshLambertMaterial({ color: 0x4a3020 })), trees,
      (im, i, t) => setInst(im, i, t.x, 0, t.z, t.s * 3, t.s));
    const blobs = [];
    for (const t of trees) for (let b = 0; b < 3; b++) {
      const a = b / 3 * TAU + t.s * 5;
      blobs.push({ x: t.x + Math.cos(a) * 0.45 * t.s, y: (1.55 + (b === 1 ? 0.35 : 0)) * t.s, z: t.z + Math.sin(a) * 0.45 * t.s, s: t.s * (0.8 + 0.25 * b) });
    }
    const blobGeo = bag.geo(new THREE.IcosahedronGeometry(0.62, 0));
    const blob = instanced(bag, blobGeo, glowMat(bag, 0xffffff, 0xb0406a, 0.04, 0.55), blobs,
      (im, i, b) => { setInst(im, i, b.x, b.y, b.z, i, b.s); im.setColorAt(i, _c.setHex([0xf7a8c4, 0xf38fb3, 0xfbc4d6][i % 3])); });
    blob.instanceColor.needsUpdate = true;
    // banners across the lake ring road and at Old Quarter entrances
    const btex = canvasTex(bag, 1024, 128, (g, w, h) => {
      g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffd54a'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#ffe066'; g.font = '900 72px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('CHÚC MỪNG NĂM MỚI', w / 2, h / 2 + 4, w - 60);
    });
    const banGeo = bag.geo(new THREE.PlaneGeometry(9, 1.15));
    const banMat = bag.mat(new THREE.MeshLambertMaterial({ map: btex, side: THREE.DoubleSide, emissive: 0x401010 }));
    const bans = [];
    for (let k = 0; k < 8; k++) {   // across the ring road: centred on it, facing along the road
      const a = (k + 0.25) / 8 * TAU, p = ell(a, 272, 232);
      const tx = -Math.sin(a) * 272, tz = Math.cos(a) * 232;   // road tangent
      bans.push({ x: p.x, z: p.z, ry: Math.atan2(tx, tz) });
    }
    for (const j of [0, 4, 9]) bans.push({ x: 320, z: OQZ[j], ry: Math.PI / 2 }, { x: 878, z: OQZ[j], ry: Math.PI / 2 });
    const banPoleGeo = bag.geo(new THREE.CylinderGeometry(0.08, 0.08, 6.2, 6)); banPoleGeo.translate(0, 3.1, 0);
    const poles2 = [];
    for (const b of bans) {
      const m = new THREE.Mesh(banGeo, banMat);
      m.position.set(b.x, 5.4, b.z);
      m.rotation.y = b.ry + Math.PI / 2;      // plane spans ACROSS the road
      bag.group.add(m);
      const cx = Math.cos(b.ry) * 4.6, cz = -Math.sin(b.ry) * 4.6;
      poles2.push({ x: b.x + cx, z: b.z + cz }, { x: b.x - cx, z: b.z - cz });
    }
    instanced(bag, banPoleGeo, bag.mat(new THREE.MeshLambertMaterial({ color: 0xb08a2a })), poles2,
      (im, i, p) => setInst(im, i, p.x, 0, p.z, 0, 1));
    bag.group.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    scene.add(bag.group);
    return { kind: 'tet', bag, counts: { lanterns: lan.length, trees: trees.length, banners: bans.length }, update() {}, frame() {} };
  }

  // ---------------------------------------------------------------- Trung thu
  function starGeometry(bag) {
    const sh = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.15 : 0.36, a = k / 10 * TAU + Math.PI / 2;
      if (k) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = bag.geo(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }));
    g.translate(0, 0, -0.05);
    return g;
  }
  function buildTrungThu() {
    const bag = Bag();
    bag.group.name = 'festival-trungthu';
    const spans = oqSpans();
    const stars = [];
    for (const [ax, az, bx, bz] of spans) strand(stars, ax, az, bx, bz, 4, 5.4, 0.6);
    // Hàng Mã-style dense row (third street) gets a second, lower strand
    for (const [ax, az, bx, bz] of spans.filter((s) => Math.abs(s[1] - OQZ[3]) < 3)) strand(stars, ax, az + 1, bx, bz - 1, 5, 4.2, 0.4);
    wires(bag, spans, 4, 5.4, 0.6);
    const sm = glowMat(bag, 0xffffff, 0x000000, 0, 0);
    sm.emissive.setHex(0x553300);
    sm.userData.glow = [0.3, 2.2];
    const cols = [0xff3b2f, 0xffd23a, 0xff7ab8, 0x48c9ff, 0xff9a2a];
    const im = instanced(bag, starGeometry(bag), sm, stars, (im2, i, p) => {
      setInst(im2, i, p.x, p.y, p.z, (i * 0.7) % TAU, 1);
      im2.setColorAt(i, _c.setHex(cols[i % cols.length]));
    });
    im.instanceColor.needsUpdate = true;

    // lion-dance troupe: loop around four Old Quarter blocks
    const path = [[OQX[2], OQZ[1]], [OQX[6], OQZ[1]], [OQX[6], OQZ[4]], [OQX[2], OQZ[4]]];
    const segL = [], cum = [0];
    for (let k = 0; k < path.length; k++) {
      const a = path[k], b = path[(k + 1) % path.length];
      segL.push(Math.hypot(b[0] - a[0], b[1] - a[1])); cum.push(cum[k] + segL[k]);
    }
    const total = cum[path.length];
    function at(s, out) {
      s = mod(s, total);
      let k = 0; while (k < path.length - 1 && s > cum[k + 1]) k++;
      const a = path[k], b = path[(k + 1) % path.length], t = (s - cum[k]) / segL[k];
      out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t;
      out.h = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return out;
    }
    const red = bag.mat(new THREE.MeshLambertMaterial({ color: 0xd42a1e, emissive: 0x200400 }));
    const gold = bag.mat(new THREE.MeshLambertMaterial({ color: 0xf2c230, emissive: 0x201400 }));
    const white = bag.mat(new THREE.MeshLambertMaterial({ color: 0xffffff }));
    const dark = bag.mat(new THREE.MeshLambertMaterial({ color: 0x22252b }));
    const pink = bag.mat(new THREE.MeshLambertMaterial({ color: 0xf5b49a }));
    const box = (w, h, d) => bag.geo(new THREE.BoxGeometry(w, h, d));
    const lion = new THREE.Group();
    const head = new THREE.Group();
    head.add(new THREE.Mesh(box(1.0, 0.8, 0.9), red));
    const brow = new THREE.Mesh(box(1.06, 0.18, 0.3), gold); brow.position.set(0, 0.32, 0.35); head.add(brow);
    const eyeG = bag.geo(new THREE.SphereGeometry(0.12, 8, 6));
    for (const sx of [-0.27, 0.27]) { const e = new THREE.Mesh(eyeG, white); e.position.set(sx, 0.18, 0.47); head.add(e); }
    const horn = new THREE.Mesh(bag.geo(new THREE.ConeGeometry(0.1, 0.35, 6)), gold); horn.position.set(0, 0.55, 0.1); head.add(horn);
    const jaw = new THREE.Mesh(box(0.9, 0.16, 0.6), gold); jaw.position.set(0, -0.42, 0.18); head.add(jaw);
    const beard = new THREE.Mesh(box(0.6, 0.3, 0.06), white); beard.position.set(0, -0.62, 0.42); head.add(beard);
    lion.add(head);
    const segGeo = box(0.95, 0.65, 0.62);
    const segs = [];
    for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(segGeo, k % 2 ? gold : red); lion.add(m); segs.push(m); }
    const legGeo = bag.geo(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 6)); legGeo.translate(0, -0.42, 0);
    const legs = [];
    for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(legGeo, dark); lion.add(m); legs.push(m); }
    // Ông Địa: big pink round face, yellow robe
    const ongDia = new THREE.Group();
    const face = new THREE.Mesh(bag.geo(new THREE.SphereGeometry(0.36, 12, 10)), pink); face.position.y = 1.45; ongDia.add(face);
    const robe = new THREE.Mesh(bag.geo(new THREE.CylinderGeometry(0.28, 0.42, 1.2, 8)), gold); robe.position.y = 0.6; ongDia.add(robe);
    const fan = new THREE.Mesh(box(0.5, 0.35, 0.02), white); fan.position.set(0.4, 1.2, 0.1); ongDia.add(fan);
    // drum cart
    const drum = new THREE.Group();
    const dr = new THREE.Mesh(bag.geo(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 14)), red); dr.rotation.x = Math.PI / 2; dr.position.y = 1.0; drum.add(dr);
    const cart = new THREE.Mesh(box(0.9, 0.12, 0.9), dark); cart.position.y = 0.55; drum.add(cart);
    bag.group.add(lion, ongDia, drum);
    // walkers from the char lib (drummer + flag bearers); capsules if the lib is absent
    const lib = getLib();
    const walkers = [];
    for (let k = 0; k < 3; k++) {
      let ch = null;
      if (lib && lib.spawn) {
        ch = lib.spawn(k * 2 + 1, { pose: 'walk', shadow: false,
          palette: lib.randomColors(rnd, { shirt: [0xd42a1e, 0xf2c230, 0xd42a1e][k] }) });
      } else {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(bag.geo(new THREE.CapsuleGeometry(0.25, 1.0, 4, 8)), red));
        g.children[0].position.y = 0.8;
        ch = { group: g, update() {}, setSpeed() {}, fallback: true };
      }
      bag.group.add(ch.group);
      walkers.push(ch);
    }
    // children with lanterns: camera-facing impostors on one InstancedMesh
    const kidTex = canvasTex(bag, 64, 128, (g) => {
      g.clearRect(0, 0, 64, 128);
      g.fillStyle = '#1d2433'; g.beginPath(); g.ellipse(26, 92, 12, 22, 0, 0, TAU); g.fill();   // body
      g.fillStyle = '#e2a77e'; g.beginPath(); g.arc(26, 62, 9, 0, TAU); g.fill();               // head
      g.fillStyle = '#161616'; g.beginPath(); g.arc(26, 59, 9, Math.PI, TAU); g.fill();          // hair
      g.fillStyle = '#1d2433'; g.fillRect(19, 110, 6, 18); g.fillRect(28, 110, 6, 18);          // legs
      g.strokeStyle = '#6b4a2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(34, 84); g.lineTo(50, 40); g.stroke();
      const grd = g.createRadialGradient(50, 34, 2, 50, 34, 16);
      grd.addColorStop(0, '#fff7b0'); grd.addColorStop(0.5, '#ffb43a'); grd.addColorStop(1, 'rgba(255,80,20,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(50, 34, 16, 0, TAU); g.fill();
      g.fillStyle = '#ff3b2f'; g.beginPath();
      for (let k = 0; k < 10; k++) { const r = k % 2 ? 4 : 10, a = k / 10 * TAU - Math.PI / 2; g.lineTo(50 + Math.cos(a) * r, 34 + Math.sin(a) * r); }
      g.fill();
    });
    const kidGeo = bag.geo(new THREE.PlaneGeometry(0.75, 1.5)); kidGeo.translate(0, 0.75, 0);
    const kidMat = bag.mat(new THREE.MeshBasicMaterial({ map: kidTex, alphaTest: 0.4, side: THREE.DoubleSide }));
    const kids = [];
    const nk = ctx.lowfx ? 20 : 36;
    for (let k = 0; k < nk; k++) {
      kids.push({ j: Math.floor(rnd() * 10), x: 330 + rnd() * 540, dir: rnd() < 0.5 ? -1 : 1, v: 0.55 + rnd() * 0.45,
        o: (rnd() - 0.5) * 2.6, ph: rnd() * TAU });
    }
    const kidIM = instanced(bag, kidGeo, kidMat, kids, () => {});
    let kidT = 0;

    const st = { s: 0, t: 0, x: 0, z: 0, h: 0 };
    const tmp = { x: 0, z: 0, h: 0 };
    function place(obj, s, y) { at(s, tmp); obj.position.set(tmp.x, y || 0, tmp.z); obj.rotation.y = tmp.h; return tmp; }
    let drumNext = 0, beat = 0, posted = false;
    const PAT = [2, 0, 1, 0, 1, 1, 0, 1];   // 2 = drum + cymbal, 1 = drum
    bag.group.traverse((o) => { o.castShadow = false; });
    scene.add(bag.group);
    return {
      kind: 'trungthu', bag, counts: { stars: stars.length, kids: kids.length, walkers: walkers.length },
      get troupe() { return { x: st.x, z: st.z, s: st.s }; },
      update(h) {
        st.t += h;
        st.s += 1.15 * h;
        const rear = Math.max(0, Math.sin(st.t * 0.8)) ** 6;      // periodic rear-up
        const hp = place(head, st.s, 1.05 + 0.18 * Math.sin(st.t * 7) + rear * 1.1);
        st.x = hp.x; st.z = hp.z; st.h = hp.h;
        head.rotation.y += 0.35 * Math.sin(st.t * 2.3);
        head.rotation.x = -0.25 * rear;
        for (let k = 0; k < segs.length; k++) {
          place(segs[k], st.s - 0.75 * (k + 1), 0.95 + 0.12 * Math.sin(st.t * 7 - k * 0.9) + rear * (0.6 - k * 0.15));
        }
        for (let k = 0; k < 4; k++) {
          const l = legs[k];
          place(l, st.s - (k < 2 ? 0.2 : 2.6), 0.85);
          l.position.x += Math.cos(tmp.h) * (k % 2 ? 0.25 : -0.25);
          l.position.z -= Math.sin(tmp.h) * (k % 2 ? 0.25 : -0.25);
          l.rotation.x = 0.6 * Math.sin(st.t * 7 + k * Math.PI);
        }
        place(ongDia, st.s + 3.2, 0.05 * Math.abs(Math.sin(st.t * 4)));
        fan.rotation.z = 0.6 * Math.sin(st.t * 5);
        place(drum, st.s - 6.5, 0);
        walkers.forEach((ch, k) => {
          place(ch.group, st.s - 8.2 - k * 1.6, 0);
          ch.group.position.x += Math.cos(tmp.h) * (k - 1) * 0.9;
          if (ch.setSpeed) ch.setSpeed(1.15);
        });
        // kids stroll up and down their street
        for (const k of kids) {
          k.x += k.dir * k.v * h;
          if (k.x > 870) { k.x = 870; k.dir = -1; } else if (k.x < 330) { k.x = 330; k.dir = 1; }
        }
        // drum loop when the camera is near the troupe
        const cam = ctx.camera.position;
        const d = Math.hypot(cam.x - st.x, cam.z - st.z);
        if (d < 35 && !posted) {
          posted = true;   // once per festival build (= per Trung thu)
          feed('Đoàn múa lân vừa đi qua phố cổ, trống "tùng tùng cắc" vang cả khu, trẻ con chạy theo rần rần 🦁🥁',
            'A lion-dance troupe just paraded through the Old Quarter, drums booming, kids running after it 🦁🥁', 'liondance');
        }
        if (d < 90) {
          const out = audio.get();
          if (out && audio.ac.state === 'running') {
            const now = audio.ac.currentTime;
            if (drumNext < now) drumNext = now + 0.05;
            while (drumNext < now + 0.3) {
              const p = PAT[beat % PAT.length];
              if (p) audio.drum(drumNext, Math.max(0, 1 - d / 90), p === 2);
              beat++; drumNext += 0.19;
            }
          }
        }
      },
      frame(dt) {
        for (const ch of walkers) if (!ch.fallback) ch.update(dt);
        kidT += dt;
        if (kidT < 1 / 20) return;
        kidT = 0;
        const cam = ctx.camera.position;
        kids.forEach((k, i) => {
          const z = OQZ[k.j] + k.o;
          const bob = Math.abs(Math.sin(st.t * 5 + k.ph)) * 0.05;
          setInst(kidIM, i, k.x, bob, z, Math.atan2(cam.x - k.x, cam.z - z), 1);
        });
        kidIM.instanceMatrix.needsUpdate = true;
      },
      dispose() {
        for (const ch of walkers) {
          if (ch.fallback) continue;
          if (ch.mixer) { ch.mixer.stopAllAction(); ch.mixer.uncacheRoot(ch.group); }
          const sk = new Set();
          ch.group.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) sk.add(o.skeleton); });
          for (const s of sk) s.dispose();
          ch.dispose();
        }
      },
    };
  }

  // ---------------------------------------------------------------- Quốc khánh
  function buildQuocKhanh() {
    const bag = Bag();
    bag.group.name = 'festival-quockhanh';
    const flagTex = canvasTex(bag, 192, 128, (g, w, h) => {
      g.fillStyle = '#da251d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffde00'; g.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 15 : 38, a = k / 10 * TAU - Math.PI / 2;
        g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + 3 + Math.sin(a) * r);
      }
      g.fill();
    });
    const poles = [];
    // outer side of the perimeter road: the avenue trees 12 m inside would hide them
    const X0 = -810, X1 = -430, Z0 = -70, Z1 = 310, IN = -6;
    for (let x = X0 + 20; x <= X1 - 20; x += 20) { poles.push({ x, z: Z0 + IN, ry: 0 }, { x, z: Z1 - IN, ry: Math.PI }); }
    for (let z = Z0 + 20; z <= Z1 - 20; z += 20) { poles.push({ x: X0 + IN, z, ry: -Math.PI / 2 }, { x: X1 - IN, z, ry: Math.PI / 2 }); }
    const poleGeo = bag.geo(new THREE.CylinderGeometry(0.05, 0.07, 7.2, 6)); poleGeo.translate(0, 3.6, 0);
    instanced(bag, poleGeo, bag.mat(new THREE.MeshLambertMaterial({ color: 0xd8d8d8 })), poles,
      (im, i, p) => setInst(im, i, p.x, 0, p.z, 0, 1));
    const flagGeo = bag.geo(new THREE.PlaneGeometry(1.5, 1.0, 10, 1)); flagGeo.translate(0.8, 6.55, 0);
    const flagMat = bag.mat(new THREE.MeshLambertMaterial({ map: flagTex, side: THREE.DoubleSide }));
    const uTime = { value: 0 };
    flagMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        float fw = max(0.0, position.x - 0.05);
        float fph = 0.0;
        #ifdef USE_INSTANCING
          fph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        #endif
        transformed.z += sin(position.x * 3.2 - uTime * 6.0 + fph) * 0.11 * fw;
        transformed.y += sin(position.x * 2.1 - uTime * 4.0 + fph) * 0.03 * fw;`);
    };
    flagMat.customProgramCacheKey = () => 'festival-flag-wave';
    instanced(bag, flagGeo, flagMat, poles, (im, i, p) => setInst(im, i, p.x, 0, p.z, p.ry, 1));
    // banner at the square's east entrance
    const btex = canvasTex(bag, 1024, 128, (g, w, h) => {
      g.fillStyle = '#da251d'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffde00'; g.font = '900 64px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('MỪNG QUỐC KHÁNH 2 - 9', w / 2, h / 2 + 4, w - 60);
    });
    const ban = new THREE.Mesh(bag.geo(new THREE.PlaneGeometry(10, 1.25)),
      bag.mat(new THREE.MeshLambertMaterial({ map: btex, side: THREE.DoubleSide })));
    ban.position.set(-430, 5.6, 120); ban.rotation.y = Math.PI / 2;
    bag.group.add(ban);
    bag.group.traverse((o) => { o.castShadow = false; });
    scene.add(bag.group);
    return { kind: 'quockhanh', bag, counts: { flags: poles.length }, update(h) { uTime.value += h; }, frame() {} };
  }

  // ---------------------------------------------------------------- audio
  // Uses ctx.audio.context/master when the audio module exposes them, else a
  // private AudioContext created on demand and closed once every voice ended.
  const audio = {
    ac: null, out: null, own: false, live: 0, noise: null, releaseAt: 0,
    get() {
      if (this.out) return this.out;
      const A = ctx.audio;
      if (!A || A.running === false) return null;
      try {
        if (A.context && A.master) { this.ac = A.context; this.own = false; }
        else {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          this.ac = new AC(); this.own = true;
          if (this.ac.state === 'suspended') this.ac.resume().catch(() => {});
        }
        this.out = this.ac.createGain();
        this.out.gain.value = isMuted() ? 0 : 0.8;
        this.out.connect(this.own ? this.ac.destination : A.master);
        const len = Math.floor(this.ac.sampleRate * 1.0);
        this.noise = this.ac.createBuffer(1, len, this.ac.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ac = null; this.out = null; return null; }
      return this.out;
    },
    // only schedule voices on a running context: a suspended one (no user
    // gesture yet) never fires onended, so its nodes could never be cleaned
    ok() { return !!(this.get() && this.ac.state === 'running'); },
    voice(src, nodes, t0, dur) {
      this.live++;
      src.onended = () => { for (const n of nodes) { try { n.disconnect(); } catch { /* ok */ } } this.live--; };
      src.start(t0); src.stop(t0 + dur);
    },
    env(t0, peak, attack, decay) {
      const g = this.ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
      return g;
    },
    noiseSrc() { const s = this.ac.createBufferSource(); s.buffer = this.noise; s.loop = true; return s; },
    boom(dist, big) {
      if (!this.ok()) return;
      const t0 = this.ac.currentTime + Math.min(1.5, dist / 343);   // sound travels
      const v = (big ? 1 : 0.7) / (1 + dist / 160);
      if (v < 0.01) return;
      const n = this.noiseSrc(), f = this.ac.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = 700;
      const g = this.env(t0, 0.9 * v, 0.008, 1.3);
      n.connect(f); f.connect(g); g.connect(this.out);
      this.voice(n, [n, f, g], t0, 1.4);
      const o = this.ac.createOscillator(); o.frequency.setValueAtTime(70, t0); o.frequency.exponentialRampToValueAtTime(32, t0 + 0.6);
      const g2 = this.env(t0, 0.8 * v, 0.006, 0.7);
      o.connect(g2); g2.connect(this.out);
      this.voice(o, [o, g2], t0, 0.8);
    },
    crackle(dist) {
      if (!this.ok()) return;
      const t0 = this.ac.currentTime + Math.min(1.5, dist / 343) + 0.35;
      const v = 0.45 / (1 + dist / 160);
      if (v < 0.01) return;
      const n = this.noiseSrc(), f = this.ac.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = 2500;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(0, t0);
      for (let k = 0; k < 26; k++) {
        const t = t0 + Math.random() * 1.3;
        g.gain.setValueAtTime(v * (0.4 + Math.random() * 0.6), t);
        g.gain.setValueAtTime(0, t + 0.012);
      }
      n.connect(f); f.connect(g); g.connect(this.out);
      this.voice(n, [n, f, g], t0, 1.4);
    },
    whistle(dist) {
      if (!this.ok()) return;
      const t0 = this.ac.currentTime + Math.min(1.5, dist / 343);
      const v = 0.12 / (1 + dist / 120);
      if (v < 0.01) return;
      const o = this.ac.createOscillator();
      o.frequency.setValueAtTime(700, t0); o.frequency.exponentialRampToValueAtTime(2100, t0 + 1.2);
      const g = this.env(t0, v, 0.1, 1.1);
      o.connect(g); g.connect(this.out);
      this.voice(o, [o, g], t0, 1.25);
    },
    cheer() {
      if (!this.ok()) return;
      const t0 = this.ac.currentTime + 0.05;
      const n = this.noiseSrc(), f = this.ac.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 0.7;
      const g = this.ac.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 3.2);
      n.connect(f); f.connect(g); g.connect(this.out);
      this.voice(n, [n, f, g], t0, 3.3);
    },
    drum(t0, vol, cym) {
      if (!this.ok() || vol < 0.02) return;
      const o = this.ac.createOscillator();
      o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(48, t0 + 0.22);
      const g = this.env(t0, 0.55 * vol, 0.004, 0.25);
      o.connect(g); g.connect(this.out);
      this.voice(o, [o, g], t0, 0.3);
      if (cym) {
        const n = this.noiseSrc(), f = this.ac.createBiquadFilter();
        f.type = 'highpass'; f.frequency.value = 5500;
        const g2 = this.env(t0, 0.2 * vol, 0.003, 0.22);
        n.connect(f); f.connect(g2); g2.connect(this.out);
        this.voice(n, [n, f, g2], t0, 0.26);
      }
    },
    tick(busy) {
      if (!this.out) return;
      this.out.gain.value = isMuted() ? 0 : 0.8;
      if (busy || this.live > 0) { this.releaseAt = 0; return; }
      const now = performance.now();
      if (!this.releaseAt) { this.releaseAt = now + 2000; return; }
      if (now < this.releaseAt) return;
      this.release();
    },
    release() {
      if (!this.out) return;
      try { this.out.disconnect(); } catch { /* ok */ }
      if (this.own && this.ac && this.ac.close) this.ac.close().catch(() => {});
      this.ac = null; this.out = null; this.noise = null; this.own = false; this.releaseAt = 0;
    },
  };

  // ---------------------------------------------------------------- fireworks
  const PALETTE = [0xff3b3b, 0xffd23a, 0x3bff8a, 0x3bb8ff, 0xff5ad8, 0xffffff, 0xff9a2a, 0xa06bff];
  function createFireworks() {
    const MAX = ctx.lowfx ? 1500 : 4000;
    const bag = Bag();
    bag.group.name = 'festival-fireworks';
    const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3);
    const vel = new Float32Array(MAX * 3), base = new Float32Array(MAX * 3);
    const life = new Float32Array(MAX), maxL = new Float32Array(MAX), drag = new Float32Array(MAX);
    const kind = new Uint8Array(MAX);   // 0 rocket, 1 spark, 2 trail, 3 glitter spark
    const shellT = new Uint8Array(MAX); // burst type for rockets
    let n = 0;
    const geo = bag.geo(new THREE.BufferGeometry());
    const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    const ca = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pa); geo.setAttribute('color', ca);
    geo.setDrawRange(0, 0);
    const dot = canvasTex(bag, 32, 32, (g) => {
      const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    });
    const mk = (opacity) => bag.mat(new THREE.PointsMaterial({ size: ctx.lowfx ? 5.5 : 4.5, map: dot, toneMapped: false, vertexColors: true,
      transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true }));
    const pts = new THREE.Points(geo, mk(1));
    pts.frustumCulled = false;
    // lake "reflection": the same particles mirrored below the water plane
    const WATER_Y = 0.2;
    const mirror = new THREE.Points(geo, mk(0.28));
    mirror.scale.y = -1; mirror.position.y = 2 * WATER_Y; mirror.frustumCulled = false;
    const light = new THREE.PointLight(0xffffff, 0, 1400, 1);
    light.position.set(0, 80, 0);
    bag.group.add(pts, mirror, light);
    scene.add(bag.group);
    let lightI = 0;
    const lightCol = new THREE.Color();
    const cam = () => ctx.camera.position;
    const distTo = (x, y, z) => Math.hypot(x - cam().x, y - cam().y, z - cam().z);

    function add(x, y, z, vx, vy, vz, r, g, b, L, k, dr) {
      if (n >= MAX) return -1;
      const i = n++, i3 = i * 3;
      pos[i3] = x; pos[i3 + 1] = y; pos[i3 + 2] = z;
      vel[i3] = vx; vel[i3 + 1] = vy; vel[i3 + 2] = vz;
      base[i3] = r; base[i3 + 1] = g; base[i3 + 2] = b;
      col[i3] = r; col[i3 + 1] = g; col[i3 + 2] = b;
      life[i] = L; maxL[i] = L; kind[i] = k; drag[i] = dr;
      return i;
    }
    function kill(i) {
      const j = --n;
      if (i === j) return;
      const i3 = i * 3, j3 = j * 3;
      for (let a = 0; a < 3; a++) { pos[i3 + a] = pos[j3 + a]; vel[i3 + a] = vel[j3 + a]; base[i3 + a] = base[j3 + a]; col[i3 + a] = col[j3 + a]; }
      life[i] = life[j]; maxL[i] = maxL[j]; kind[i] = kind[j]; drag[i] = drag[j]; shellT[i] = shellT[j];
    }
    function launch(big) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random());
      const x = Math.cos(a) * r * 110, z = Math.sin(a) * r * 85;
      const i = add(x, WATER_Y + 0.5, z, (Math.random() - 0.5) * 4, (big ? 52 : 44) + Math.random() * 12, (Math.random() - 0.5) * 4,
        1, 0.75, 0.4, 3.5, 0, 0.02);
      if (i < 0) return;
      shellT[i] = Math.floor(Math.random() * 5);
      if (Math.random() < 0.35) audio.whistle(distTo(x, 0, z));
      stats.launched++;
    }
    const bursts = [];
    function explode(i) {
      const i3 = i * 3, x = pos[i3], y = pos[i3 + 1], z = pos[i3 + 2];
      bursts.push([x, y, z, shellT[i]]);
    }
    function burst(x, y, z, type) {
      const lf = ctx.lowfx ? 0.45 : 1;
      const c1 = _c.setHex(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
      const r = c1.r, g = c1.g, b = c1.b;
      const c2 = new THREE.Color(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
      let count = Math.floor((type === 1 ? 90 : type === 2 ? 140 : 160) * lf);
      const sp = 48 + Math.random() * 22;
      for (let k = 0; k < count; k++) {
        let vx, vy, vz;
        if (type === 1) {            // ring
          const a = k / count * TAU;
          vx = Math.cos(a) * sp; vy = Math.sin(a) * sp * 0.25; vz = Math.sin(a) * sp;
        } else {                     // sphere
          const u = Math.random() * 2 - 1, a = Math.random() * TAU, s = Math.sqrt(1 - u * u);
          const m = sp * (type === 4 ? 0.6 : 0.85 + Math.random() * 0.15);
          vx = Math.cos(a) * s * m; vy = u * m; vz = Math.sin(a) * s * m;
        }
        const alt = (type === 3 && k % 2) ? c2 : null;
        if (type === 2) {            // willow: gold, slow, long falling tails
          add(x, y, z, vx * 0.6, vy * 0.6, vz * 0.6, 1, 0.72, 0.25, 3.4 + Math.random(), 3, 1.1);
        } else if (type === 4) {     // glitter
          add(x, y, z, vx, vy, vz, 1, 1, 0.9, 2.0 + Math.random() * 0.6, 3, 0.9);
        } else {
          add(x, y, z, vx, vy, vz, alt ? alt.r : r, alt ? alt.g : g, alt ? alt.b : b, 2.0 + Math.random() * 0.8, 1, 0.75);
        }
      }
      lightI = Math.max(lightI, type === 2 ? 90 : 140);
      lightCol.setRGB(type === 2 ? 1 : r, type === 2 ? 0.75 : g, type === 2 ? 0.3 : b);
      light.position.set(x, y, z);
      const d = distTo(x, y, z);
      audio.boom(d, true);
      if (type === 2 || type === 4) audio.crackle(d);
      stats.bursts++;
    }
    const stats = { launched: 0, bursts: 0, peak: 0 };
    let dirty = false;
    return {
      bag, stats, MAX,
      get alive() { return n; },
      get lightIntensity() { return light.intensity; },
      launch,
      step(h) {
        const G = 9.8;
        for (let i = 0; i < n; i++) {
          life[i] -= h;
          const k = kind[i], i3 = i * 3;
          if (life[i] <= 0 || (k === 0 && vel[i3 + 1] < 6)) {
            if (k === 0) explode(i);
            kill(i); i--; continue;
          }
          const dd = 1 - drag[i] * h;
          vel[i3] *= dd; vel[i3 + 1] = vel[i3 + 1] * dd - G * (k === 2 ? 0.25 : k === 0 ? 1 : 0.55) * h; vel[i3 + 2] *= dd;
          pos[i3] += vel[i3] * h; pos[i3 + 1] += vel[i3 + 1] * h; pos[i3 + 2] += vel[i3 + 2] * h;
          const f = life[i] / maxL[i];
          let br = k === 2 ? f * 0.6 : Math.min(1, f * 2.2);
          if (k === 3 && Math.random() < 0.3) br *= 0.15;    // glitter flicker
          col[i3] = base[i3] * br; col[i3 + 1] = base[i3 + 1] * br; col[i3 + 2] = base[i3 + 2] * br;
          // trails: rockets always, sparks sometimes (budget permitting)
          if ((k === 0 || (k !== 2 && Math.random() < (k === 3 ? 0.25 : 0.12))) && n < MAX - 200) {
            add(pos[i3], pos[i3 + 1], pos[i3 + 2], vel[i3] * 0.05, vel[i3 + 1] * 0.05, vel[i3 + 2] * 0.05,
              base[i3] * 0.7, base[i3 + 1] * 0.6, base[i3 + 2] * 0.5, k === 0 ? 0.5 : 0.35, 2, 3);
          }
        }
        for (const b of bursts) burst(b[0], b[1], b[2], b[3]);
        bursts.length = 0;
        lightI *= Math.exp(-5 * h);
        if (n > stats.peak) stats.peak = n;
        dirty = true;
      },
      frame() {
        if (!dirty) return;
        dirty = false;
        geo.setDrawRange(0, n);
        pa.needsUpdate = true; ca.needsUpdate = true;
        light.intensity = lightI;
        light.color.copy(lightCol);
      },
      dispose() { bag.dispose(); },
    };
  }

  // shows: 'big' (Giao thừa, ~70 s with a finale) and 'small' (weekend, ~22 s)
  let fw = null, show = null, fwIdle = 0;
  function startShow(kindS) {
    if (!fw) fw = createFireworks();
    const big = kindS !== 'small';
    show = { kind: big ? 'big' : 'small', t: 0, dur: big ? 70 : 22, next: 0.5, cheer: 6 };
    fwIdle = 0;
    api.showsRun++;
    if (big) {
      toast('GIAO THỪA — PHÁO HOA HỒ GƯƠM! Chúc mừng năm mới!', 'Midnight fireworks over Hoan Kiem lake — Happy New Year!', '#ffd54a');
      feed('GIAO THỪA RỒI! Pháo hoa rực trời hồ Gươm, cả Hà Nội đang hò reo. Chúc mừng năm mới cả nhà 🎆🧧',
        'IT\'S MIDNIGHT! Fireworks blazing over Hoan Kiem lake, all of Hanoi cheering. Happy New Year everyone 🎆🧧', 'fireworks');
    } else {
      toast('Pháo hoa cuối tuần ở hồ Gươm', 'Weekend fireworks at Hoan Kiem lake', '#ffb3d1');
      feed('Pháo hoa cuối tuần ở hồ Gươm đẹp quá, ai đang ở Bờ Hồ thì ngước lên ngay 🎇', 'Weekend fireworks over Hoan Kiem lake — look up if you\'re by the lake 🎇', 'fireworks');
    }
    audio.cheer();
  }
  function showStep(h) {
    if (show) {
      show.t += h;
      const fin = show.kind === 'big' && show.t > show.dur - 9;
      while (show.t < show.dur && show.t >= show.next) {
        const salvo = fin ? 3 : 1;
        for (let k = 0; k < salvo; k++) fw.launch(show.kind === 'big');
        show.next += fin ? 0.25 + Math.random() * 0.3 : show.kind === 'big' ? 0.5 + Math.random() * 0.9 : 0.8 + Math.random() * 1.2;
      }
      show.cheer -= h;
      if (show.cheer <= 0 && show.t < show.dur) {
        show.cheer = 16 + Math.random() * 8;
        toast(['Đám đông reo hò: "Chúc mừng năm mới!"', 'Cả phố ngước nhìn — đẹp quá!', 'Tiếng reo hò vang khắp hồ Gươm'][Math.floor(Math.random() * 3)],
          'The crowd cheers!', '#ffe9a8');
        audio.cheer();
      }
      if (show.t >= show.dur && fw.alive === 0) show = null;
    }
    if (fw) {
      fw.step(h);
      if (!show && fw.alive === 0) {
        fwIdle += h;
        if (fwIdle > 3) { fw.dispose(); fw = null; }   // free the pool when the sky is empty
      }
    }
  }

  // ---------------------------------------------------------------- decoration lifecycle
  let deco = null;
  function refresh(announce) {
    const want = festivalOf(S.day);
    if (deco && deco.kind === want) return;
    if (deco) {
      if (deco.dispose) deco.dispose();
      deco.bag.dispose();
      glowMats.clear();
      deco = null;
    }
    if (!want) return;
    rngS = 1234567 + want.length;
    deco = want === 'tet' ? buildTet() : want === 'trungthu' ? buildTrungThu() : buildQuocKhanh();
    if (announce) toast(NAMES[want][0], NAMES[want][1], want === 'quockhanh' ? '#ff5a4a' : '#ffd54a');
  }
  let lastDayT = ctx.state.dayT || 0, lastDayN = ctx.state.dayN || 0;
  let glowT = 0;

  const api = {
    id: 'festival',
    helpTitle: ['Lễ hội', 'Festivals'],
    help: [
      { key: '—', vi: 'Năm game có 24 ngày (2 ngày mỗi tháng âm lịch); lễ hội tự đến theo lịch', en: 'The game year has 24 days (2 per lunar month); festivals arrive on their own' },
      { key: '—', vi: 'Tết (tháng Chạp + tháng Giêng): đèn lồng đỏ, hoa đào; Giao thừa 00:00 bắn pháo hoa hồ Gươm', en: 'Tết (months 12 + 1): red lanterns, peach blossom; Giao thừa fireworks over the lake at 00:00' },
      { key: '—', vi: 'Cứ 7 ngày có pháo hoa nhỏ lúc 21:00 ở hồ Gươm', en: 'Every 7th day: small fireworks over the lake at 21:00' },
      { key: '—', vi: 'Trung thu (tháng 8): đèn ông sao, trẻ em rước đèn, đoàn múa lân quanh phố cổ', en: 'Mid-Autumn (month 8): star lanterns, kids with lanterns, a lion-dance troupe in the Old Quarter' },
      { key: '—', vi: 'Quốc khánh 2/9 (trong game là ngày 2 tháng 7 âm lịch): cờ đỏ sao vàng quanh Ba Đình', en: 'National Day (month 7, day 2): flags around Ba Đình' },
    ],
    showsRun: 0,
    today() {
      const h = clockH(ctx.state.dayT || 0);
      return { day: S.day, month: monthOf(S.day), dayOfMonth: mod(S.day, DPM) + 1, festival: festivalOf(S.day),
        weekend: mod(S.day, 7) === 6, giaoThua: mod(S.day, YEAR) === YEAR - 1, hour: h };
    },
    setDay(d) {
      S.day = Math.max(0, Math.floor(+d || 0));
      save();
      refresh(true);
      return api.today();
    },
    fireworksNow(kindS) { startShow(kindS || 'big'); return true; },
    stats() {
      return {
        deco: deco ? deco.kind : null, counts: deco ? deco.counts : null,
        troupe: deco && deco.troupe ? deco.troupe : null,
        show: show ? { kind: show.kind, t: show.t, dur: show.dur } : null,
        fireworks: fw ? { alive: fw.alive, max: fw.MAX, light: fw.lightIntensity, stats: fw.stats } : null,
        audioLive: audio.live, audioOpen: !!audio.out, audioShared: !!(audio.out && !audio.own),
        objects: scene.children.filter((o) => /^festival-/.test(o.name)).length,
      };
    },
    start() { refresh(true); },
    update(h) {
      const dt = ctx.state.dayT || 0;
      const dn = ctx.state.dayN || 0;            // the game's own day counter: 06:00, or a sleep until morning
      if (dn !== lastDayN) {
        lastDayN = dn; S.day++; save(); refresh(true);
      } else if (ctx.state.started) {
        // scheduled shows: Giao thừa at 00:00, weekend show at 21:00
        const crossed = (hh) => { const x = dayTAt(hh); return lastDayT < x && dt >= x; };
        const t = api.today();
        if (t.giaoThua && crossed(0)) startShow('big');
        else if (t.weekend && !t.giaoThua && crossed(21) && !show) startShow('small');
      }
      lastDayT = dt;
      if (deco) deco.update(h);
      if (show || fw) showStep(h);
    },
    frame(dt) {
      if (deco) deco.frame(dt);
      if (fw) fw.frame();
      audio.tick(!!show || !!(deco && deco.kind === 'trungthu'));
      glowT -= dt;
      if (glowT <= 0 && glowMats.size) {
        glowT = 0.5;
        const nk = ctx.night || 0;
        for (const m of glowMats) { const [d0, d1] = m.userData.glow; m.emissiveIntensity = d0 + (d1 - d0) * nk; }
      }
    },
    dispose() {
      if (deco) { if (deco.dispose) deco.dispose(); deco.bag.dispose(); deco = null; }
      glowMats.clear();
      if (fw) { fw.dispose(); fw = null; }
      show = null;
      audio.release();
    },
  };
  ctx.festival = api;
  return api;
}

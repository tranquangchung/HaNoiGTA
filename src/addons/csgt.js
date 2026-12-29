// csgt.js: traffic police standing at junctions with signals. They are what sees
// a red run or speeding (addons/wanted.js sightHooks); no officer, no stars.
// The same corners are not manned all day: every SHIFT hours another set is, and
// a post only changes while the player is too far away to notice.
// Fine cameras (owner 2026-12-29: fine, but SAY where they are): a few junctions
// only, a big board on every approach, a mark on both maps and a spoken warning.
// A camera costs CAM_FEE and never gives stars.
import { TUN } from '../core/00_const.js';
import { getLib } from '../world/35_chars.js';
import { drawIcon, iconOff } from './mapicons.js';

const SPACING = 95, SEE = 60, SHIFT = 6, SHARE = 0.7, FAR = 170;
const CAMS = 8, CAM_GAP = 260, CAM_FEE = 50000, CAM_R = 28, CAM_CD = 20;

export function create(ctx) {
  const THREE = ctx.THREE, city = ctx.city;
  const posts = [];            // { x, z, ry, on }
  const cams = [];             // { x, z, sig, boards, cd, told }
  let mesh = null, wanted = null, scanT = 0;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);

  const freeAt = (x, z) => !city.colliders.query(x, z, 0.6).some((o) =>
    x > o.minx - 0.5 && x < o.maxx + 0.5 && z > o.minz - 0.5 && z < o.maxz + 0.5 && o.miny < 1.8) &&
    !(city.waterAt && city.waterAt(x, z));

  // on the pavement behind a signal post, facing the middle of the junction
  function choose() {
    const four = (city.lightsPoles || []).filter((p) => p.sig && p.sig.length > 3)
      .sort((a, b) => Math.hypot(a.cx - 560, a.cz + 250) - Math.hypot(b.cx - 560, b.cz + 250));
    for (const p of four) {
      if (cams.length >= CAMS) break;
      if (cams.some((c) => Math.hypot(c.x - p.cx, c.z - p.cz) < CAM_GAP)) continue;
      const boards = [];
      for (const s of p.sig) {                 // s.ry looks down the approach it speaks to
        const ux = Math.sin(s.ry), uz = Math.cos(s.ry);
        const side = (s.x - p.cx) * uz - (s.z - p.cz) * ux + 0.5;     // the driver's right-hand kerb
        for (const d of [38, 32, 26, 20]) {
          const x = p.cx + ux * d + uz * side, z = p.cz + uz * d - ux * side;
          if (freeAt(x, z)) { boards.push({ x, z, ry: s.ry }); break; }
        }
      }
      if (boards.length < p.sig.length) continue;   // no camera that cannot announce itself
      cams.push({ x: p.cx, z: p.cz, sig: p.sig[0], boards, cd: 0, told: false });
    }
    for (const p of city.lightsPoles || []) {
      if (!p.sig || !p.sig.length) continue;
      if (cams.some((c) => Math.hypot(c.x - p.cx, c.z - p.cz) < 40)) continue;
      if (posts.some((q) => Math.hypot(q.x - p.cx, q.z - p.cz) < SPACING)) continue;
      for (const s of p.sig) {
        const dx = s.x - p.cx, dz = s.z - p.cz, l = Math.hypot(dx, dz) || 1;
        // beside the signal post, not behind it
        const at = [1, -1].map((k) => [s.x + dx / l * 0.7 + dz / l * k, s.z + dz / l * 0.7 - dx / l * k]).find((a) => freeAt(a[0], a[1]));
        if (!at) continue;
        const x = at[0], z = at[1];
        posts.push({ x, z, ry: Math.atan2(-dx, -dz), on: false, n: posts.length });
        break;
      }
    }
  }
  const duty = (q) => {
    const st = ctx.state, k = Math.floor((st.dayT || 0) * 24 / SHIFT) + 4 * (st.dayN || 0);
    return ((q.n * 7 + k * 3) % 10) < SHARE * 10;
  };
  // only the officers near enough to be seen are drawn
  function draw() {
    if (!mesh) return;
    const p = ctx.player.state;
    let n = 0;
    for (const q of posts) {
      if (!q.on || Math.hypot(q.x - p.x, q.z - p.z) > 130) continue;
      P.set(q.x, 0, q.z); Q.setFromAxisAngle(UP, q.ry);
      mesh.setMatrixAt(n++, M.compose(P, Q, ONE));
    }
    mesh.count = n; mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }
  function refresh(all) {
    const p = ctx.player.state;
    for (const q of posts) {
      const on = duty(q);
      if (on === q.on || (!all && Math.hypot(q.x - p.x, q.z - p.z) < FAR)) continue;
      q.on = on;
    }
  }
  function sees(x, z, r) {
    const R = r || SEE;
    for (const q of posts) {
      if (!q.on || (q.x - x) ** 2 + (q.z - z) ** 2 > R * R) continue;
      if (!wanted || !wanted.losClear || wanted.losClear(q.x, q.z, x, z)) return true;
    }
    return false;
  }

  const vnd = (n) => Math.round(n).toLocaleString('vi-VN') + 'đ';
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  function buildCams() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 288;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 288);
    g.fillStyle = '#0b4fa8'; g.fillRect(10, 10, 492, 268);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 66px sans-serif'; g.fillText('CAMERA', 256, 58);
    g.fillText('PHẠT NGUỘI', 256, 130);
    g.fillStyle = '#ffe14a'; g.font = 'bold 34px sans-serif';
    g.fillText('Vượt đèn đỏ, quá 70 km/h', 256, 196); g.fillText('mất ' + vnd(CAM_FEE), 256, 240);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const L = [].concat(...cams.map((k) => k.boards)), grp = ctx.scene || city.group;
    const board = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 1.92), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), L.length);
    const grey = new THREE.MeshLambertMaterial({ color: 0x8b9096 });
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 4.4, 6), grey, L.length);
    L.forEach((b, i) => {
      Q.setFromAxisAngle(UP, b.ry);
      board.setMatrixAt(i, M.compose(P.set(b.x + Math.sin(b.ry) * 0.08, 3.9, b.z + Math.cos(b.ry) * 0.08), Q, ONE));
      pole.setMatrixAt(i, M.compose(P.set(b.x, 2.2, b.z), Q, ONE));
    });
    // the camera itself: a white tube with a dark lens on the signal arm
    const eye = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.6, 10).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf2f2f2 }), cams.length);
    const lens = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 10).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x10131a }), cams.length);
    cams.forEach((k, i) => {
      const s = k.sig, x = (s.hx === undefined ? s.x : (s.x + s.hx) / 2), z = (s.hz === undefined ? s.z : (s.z + s.hz) / 2);
      Q.setFromAxisAngle(UP, s.ry);
      eye.setMatrixAt(i, M.compose(P.set(x, 6.5, z), Q, ONE));
      lens.setMatrixAt(i, M.compose(P.set(x + Math.sin(s.ry) * 0.31, 6.5, z + Math.cos(s.ry) * 0.31), Q, ONE));
    });
    for (const m of [board, pole, eye, lens]) { m.name = 'cam'; m.frustumCulled = false; grp.add(m); }
  }
  // the first gentle jobs run with heatCap 0: no fines there either
  const lenient = () => ctx.police && ctx.police.heatCap === 0;
  function snap(c, why, whyEn) {
    if (c.cd > 0 || lenient()) return false;
    c.cd = CAM_CD;
    const p = ctx.player.state, pay = Math.min(Math.max(0, p.money || 0), CAM_FEE);
    p.money = (p.money || 0) - pay;
    toast('Camera phạt nguội chụp được: ' + why + '. Mất ' + vnd(pay) + '.', 'Camera caught you: ' + whyEn + '. ' + vnd(pay) + ' gone.', '#ff5252');
    const ach = (ctx.addons || []).find((a) => a && a.id === 'achieve');
    if (ach && ach.bump) ach.bump('speedcam', 1);
    return true;
  }
  function camTick(h) {
    const p = ctx.player.state, v = p.vehicle;
    for (const c of cams) {
      if (c.cd > 0) c.cd -= h;
      const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz);
      if (d > 120) c.told = false;
      if (d > 85 || p.onFoot || !v || p.dead) continue;
      const vs = v.state, sp = Math.hypot(vs.vx || 0, vs.vz || 0);
      if (!c.told && sp > 4 && (vs.vx * dx + vs.vz * dz) / (sp * (d || 1)) > 0.8 && !lenient()) {
        c.told = true;
        toast('Sắp tới camera phạt nguội. Đèn đỏ thì dừng, đừng chạy quá 70.', 'Fine camera ahead. Stop at red, stay under 70.', '#ffd166');
      }
      if (d < CAM_R && sp > TUN.speedLaw) snap(c, 'chạy quá 70', 'over 70 km/h');
    }
  }

  return {
    id: 'csgt',
    get cams() { return cams; },
    redRun() { const p = ctx.player.state; const c = cams.find((k) => Math.hypot(k.x - p.x, k.z - p.z) < 16); return !!(c && snap(c, 'vượt đèn đỏ', 'red light')); },
    sees,
    get posts() { return posts; },
    start() {
      choose();
      wanted = (ctx.addons || []).find((a) => a && a.id === 'wanted') || null;
      if (wanted && wanted.sightHooks) wanted.sightHooks.push((x, z) => sees(x, z));
      try {
        const lib = getLib();
        const geo = lib.bake(5, 'stand', 2, { shirt: 0xcfa23a, pants: 0xbd922f, shoes: 0x0e0e0e, hat: 0xf4f4f0 });
        mesh = new THREE.InstancedMesh(geo, lib.material, posts.length);
        mesh.name = 'csgt';
        mesh.frustumCulled = false;
        (ctx.scene || city.group).add(mesh);
      } catch (e) { mesh = null; }
      refresh(true); draw();
      if (cams.length) try { buildCams(); } catch (e) { cams.length = 0; }    // no boards, no fines
      if (ctx.hud && ctx.hud.addMapLayer) ctx.hud.addMapLayer((g, W2M, S, big) => {
        if (iconOff('camera')) return;
        const p = ctx.player.state;
        for (const c of cams) {
          if (!big && Math.hypot(c.x - p.x, c.z - p.z) > 260) continue;
          const w = W2M(c.x, c.z), r = big ? S / 90 : 6;
          if (w[0] < r || w[0] > S - r || w[1] < r || w[1] > S - r) continue;
          drawIcon(g, 'camera', w[0], w[1], r, null, true);
          if (big && g.note) g.note(w[0], w[1], r * 1.8, 'Camera phạt nguội, ' + vnd(CAM_FEE));
        }
      });
    },
    update(h) {
      camTick(h);
      scanT -= h;
      if (scanT > 0) return;
      scanT = 0.5;
      refresh(false);
      draw();
    },
  };
}

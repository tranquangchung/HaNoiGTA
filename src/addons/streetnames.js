// streetnames.js — blue street plates at the junctions, the name of the street you are on
// under the minimap, and the Old Quarter names on the big map (M).
import * as THREE from 'three';
import { streetAt, OQ_ROWS, OQ_COLS, OQ_X0, OQ_Z0, OQ_STEP } from '../core/streets.js';

const RING = ['Cầu Gỗ', 'Đinh Tiên Hoàng', 'Hàng Khay', 'Lê Thái Tổ'];
const W = 2.0, H = 0.44;

// VIEC code50 #5: standing off-road (no road within ~25 m) the tag under the
// minimap shows the DISTRICT, not a street name — streetAt() falls back to
// street names that are nowhere near (e.g. "Hàng Bạc" in Ba Dinh grass).
// Pure function of position, so standing still can never make it jump.
function districtAt(x, z) {
  if (Math.hypot(x / 272, z / 232) < 1.6) return 'Ven hồ Hoàn Kiếm';
  if (Math.hypot((x + 560) / 440, (z + 620) / 370) < 1.5) return 'Ven hồ Tây';
  if (x < -380 && x > -950 && z > -150 && z < 400) return 'Bãi cỏ ven Ba Đình';
  if (x > 280 && x < 920 && z > -680 && z < -30) return 'Khu phố cổ';
  if (x > 990 && x < 1330) return 'Bờ sông Hồng';
  if (x >= 1330) return 'Khu Gia Lâm';
  if (z > 400 && x > 350 && x < 1020) return 'Khu đô thị mới';
  if (z > 690 && z < 830 && x > -700 && x < 1200) return 'Ven đường vành đai';
  return x < 0 ? 'Ven đô phía tây' : 'Ven đô phía đông';
}

export function create(ctx) {
  let tag = null, shown = '', T = 0, plates = 0, onRoadMode = true, PINFO = [];
  let cand = '', candN = 0;   // VIEC code61 task 4: pending name + agreement count

  function atlas(names) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024;
    const g = cv.getContext('2d'), at = {};
    g.textAlign = 'center'; g.textBaseline = 'middle';
    names.forEach((n, k) => {
      const x = (k % 2) * 512, y = (k >> 1) * 80;
      g.fillStyle = '#12408f'; g.fillRect(x, y, 512, 80);
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(x + 7, y + 7, 498, 66);
      g.fillStyle = '#fff'; g.font = '700 46px system-ui, sans-serif';
      g.fillText('PHỐ ' + n.toUpperCase(), x + 256, y + 42, 470);
      at[n] = [x / 1024, 1 - (y + 80) / 1024, (x + 512) / 1024, 1 - y / 1024];
    });
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return { t, at };
  }

  function build() {
    const R = ctx.city && ctx.city.roads;
    if (!R || !ctx.scene) return;
    const { t, at } = atlas([...OQ_ROWS, ...OQ_COLS, ...RING]);
    const pos = [], uv = [], nor = [], posts = [];
    // a plate centred on (x, y, z), lying along (ux, uz), readable from both sides
    const info = [];   // code54 VIEC #7: per-plate record so tests can check that no
                       // junction carries two plates of streets that miss each other
    PINFO = info;
    const plate = (n, x, y, z, ux, uz, k) => {
      info.push({ n, x, y, z, ux, uz, k: k || '' });
      const [u0, v0, u1, v1] = at[n];
      for (const s of [1, -1]) {
        const ax = ux * s * W / 2, az = uz * s * W / 2, nx = -uz * s * 0.02, nz = ux * s * 0.02;
        const P = [[-1, 0, u0, v0], [1, 0, u1, v0], [1, 1, u1, v1], [-1, 0, u0, v0], [1, 1, u1, v1], [-1, 1, u0, v1]];
        for (const [k, h, u, v] of P) { pos.push(x + ax * k + nx, y + h * H, z + az * k + nz); uv.push(u, v); nor.push(nx * 50, 0, nz * 50); }
      }
      plates++;
    };
    // the corner power poles of the lattice carry both names, each along its own street
    // (BUG_015701: the -2.6 / -4.7 offsets track the pole PX in 20_city.js)
    for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) {
      const x = OQ_X0 + OQ_STEP * i - (i === 9 && j === 0 ? 4.7 : 2.6), z = OQ_Z0 - OQ_STEP * j + 5.8;
      // GIAO LẠI #3: pull each plate onto the corner pole (edge used to stop
      // 0.2 m short, so both read as floating tilted signs); panels stay upright.
      plate(OQ_ROWS[j], x - W / 2 + 0.1, 3.3, z, 1, 0, 'r' + j);
      plate(OQ_COLS[i], x, 2.8, z + W / 2 - 0.1, 0, 1, 'c' + i);
    }
    // the lake ring: two plates on posts of their own for each of its four streets
    RING.forEach((n, q) => {
      for (const o of [-0.4, 0.4]) {
        const a = (q - 1) * Math.PI / 2 + o, c = Math.cos(a), s = Math.sin(a);
        const x = c * 278, z = s * 238, l = Math.hypot(272 * s, 232 * c);
        plate(n, x, 2.7, z, -272 * s / l, 232 * c / l);
        posts.push([x, z]);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.28, roughness: 0.6 }));
    m.name = 'street-plates'; m.userData.noCast = true; m.castShadow = false;
    m.userData.info = info;   // code54 VIEC #7: read by tools/studio tests
    ctx.scene.add(m);
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6).translate(0, 1.6, 0),
      new THREE.MeshStandardMaterial({ color: 0x8b929a, roughness: 0.6 }), posts.length);
    posts.forEach(([x, z], k) => pm.setMatrixAt(k, new THREE.Matrix4().setPosition(x, 0, z)));
    pm.name = 'street-posts'; pm.computeBoundingSphere();
    ctx.scene.add(pm);
  }

  // big map, zoomed in: every name lies on its own street, in the middle of a block, and
  // comes back every fourth block. g.keep() tells the HUD where no other name may go.
  function layer(g, W2M, S, big, zoom) {
    if (!big || (zoom || 1) < 2.4) return;
    const put = CanvasRenderingContext2D.prototype, f = Math.round(S / 66);
    g.font = '600 ' + f + 'px system-ui'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.lineWidth = S / 200; g.strokeStyle = 'rgba(8,14,28,.95)'; g.fillStyle = '#cfe0ff';
    const placed = [];   // code34 VIEC #5: plates drawn this pass; a new one that
                         // would cover a placed plate is skipped (was: bounds-only)
    const word = (n, x, z, up) => {
      const [px, py] = W2M(x, z), w = g.measureText(n).width / 2 + 2, h = f * 0.62 + 2, a = up ? h : w, b = up ? w : h;
      if (px - a < 0 || px + a > S || py - b < 0 || py + b > S) return false;
      const rc = [px - a, py - b, px + a, py + b];
      if (placed.some((q) => rc[0] < q[2] && rc[2] > q[0] && rc[1] < q[3] && rc[3] > q[1])) return false;
      placed.push(rc);
      g.save(); g.translate(px, py); if (up) g.rotate(-Math.PI / 2);
      put.strokeText.call(g, n, 0, 0); put.fillText.call(g, n, 0, 0); g.restore();
      if (g.keep) g.keep(px - a, py - b, px + a, py + b);
      return true;
    };
    for (let k = 0; k < 10; k++) {
      for (let c = 0; c < 9; c++) if (word(OQ_ROWS[k], OQ_X0 + OQ_STEP * (c + 0.5), OQ_Z0 - OQ_STEP * k)) c += 3;
      for (let c = 8; c >= 0; c--) if (word(OQ_COLS[k], OQ_X0 + OQ_STEP * k, OQ_Z0 - OQ_STEP * (c + 0.5), true)) c -= 3;
    }
  }

  return {
    id: 'streetnames',
    get plates() { return plates; },
    get info() { return PINFO; },   // code54 VIEC #7: plate records for tests
    get street() { return shown; },
    start() {
      build();
      if (ctx.hud && ctx.hud.addMapLayer) ctx.hud.addMapLayer(layer);
      const w = document.getElementById('sh-mapwrap');
      if (w) {
        tag = document.createElement('div'); tag.id = 'sn-tag';
        tag.style.cssText = 'position:absolute;left:5px;right:5px;bottom:5px;padding:2px 4px;text-align:center;font:600 12px system-ui,sans-serif;' +
          'color:#fff;background:rgba(18,64,143,.88);border-radius:0 0 7px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
        w.appendChild(tag);
      }
    },
    update(h) {
      T -= h; if (T > 0) return; T = 0.4;
      const s = ctx.player && ctx.player.state; if (!s) return;
      // VIEC code50 #5: distance to the nearest road edge decides street vs
      // district; 22/28 m hysteresis so the tag cannot flicker at the border.
      let d = 99;
      const R = ctx.city && ctx.city.roads;
      if (R && R.nearest && R.nodes) {
        const nr = R.nearest(s.x, s.z);
        if (nr && nr.edge) {
          const a = R.nodes[nr.edge.a], b = R.nodes[nr.edge.b];
          d = Math.hypot(a.x + (b.x - a.x) * nr.t - s.x, a.z + (b.z - a.z) * nr.t - s.z);
        }
      }
      onRoadMode = d < 22 ? true : d > 28 ? false : onRoadMode;
      const n = onRoadMode ? streetAt(s.x, s.z)[0] : districtAt(s.x, s.z);
      // VIEC code61 task 4: the tag flickered between two street names around
      // (306,-58) — lattice corners / the OQ boundary flip streetAt() every step.
      // Commit a new name only after 3 consecutive 0.4 s ticks agree (1.2 s);
      // placement is untouched.
      if (!shown) shown = n;
      else if (n !== shown) {
        if (n === cand) { if (++candN >= 3) { shown = n; cand = ''; candN = 0; } }
        else { cand = n; candN = 1; }
      } else { cand = ''; candN = 0; }
      // write by dataset, not by shown-history: shown may be set before the tag exists
      if (tag && tag.dataset.n !== shown) { tag.dataset.n = shown; tag.textContent = shown[0].toUpperCase() + shown.slice(1); }
    },
  };
}

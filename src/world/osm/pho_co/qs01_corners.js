// qs01_corners.js — QS01 (WAVE 46): Old quarter round 18 — corner shop signs
// and awnings on Hang Phen / Hang Vai / Hang Dieu, matched to the stock OQ
// photos (hang-ma/2 blue-white striped awnings, hang-manh/1 yellow tarp,
// hang-ma/3 green; hang-bac/1-2 horizontal trade boards + vertical wooden
// hanging signs). Units come from qs01_data.js: junction corners of
// streets.json; names = real OSM shop names where the 2026-12-12 probe found
// one within 45 m, else the street-profile trade words (REF_NOTES_phoco).
// Cheap by design: TWO merged meshes = 2 draw calls (wave budget <= +6):
//   qs01_awnings  vertex-coloured stripe slope + valance + brackets + bodies
//   qs01_signs    one 2048x2048 canvas atlas (horizontal + vertical cells,
//                 Georgia auto-shrink, at06_cafe convention, SRGBColorSpace)
// Static: no player-move rebuild, no colliders (kerbside dressing).
import { QS01_UNITS } from './qs01_data.js';
import { registerPhoCo } from './index.js';

const STRIPE_A = 0x2f6ea5, STRIPE_B = 0xefece2;  // hang-ma/2 blue-white stripes
const SOLAR_Y = 0xd9a441;                        // hang-manh/1 yellow tarp
const SOLAR_G = 0x3f7a52;                        // hang-ma/3 green awning
const BODY = 0x24160c;                           // sign board body (dark wood)
const WOOD = 0x6b4423;                           // hanging-sign wood
const STEEL = 0x3a3d42;                          // brackets

// right-handed local basis [X=street, Y=up, Z=outward]; flips X when the data
// normal is mirrored so quad winding/normals stay outward
function xform(x, z, dx, dz, nx, nz) {
  let fx = dx, fz = dz;
  if (nx !== -dz || nz !== dx) { fx = -dx; fz = -dz; }
  return (px, py, pz) => [x + fx * px + nx * pz, py, z + fz * px + nz * pz];
}

function nrm(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const L = Math.hypot(nx, ny, nz) || 1;
  return [nx / L, ny / L, nz / L];
}

function vquad(P, N, C, a, b, c, d, col) {
  const n = nrm(a, b, c);
  const r = Math.pow(((col >> 16) & 255) / 255, 2.2);
  const g = Math.pow(((col >> 8) & 255) / 255, 2.2);
  const bl = Math.pow((col & 255) / 255, 2.2);
  for (const p of [a, b, c, a, c, d]) { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); C.push(r, g, bl); }
}

// UVs are bound in a second pass (recs) because the atlas cell rectangles only
// exist after makeAtlas; idx = index into the input `cells` list.
// Corner order p1..p4 = BL, BR, TR, TL seen from the OUTSIDE (xform's flip
// guarantees X' x Y = n, so this winding yields the outward normal); UVs map
// BL->(u0,v0) BR->(u1,v0) TR->(u1,v1) TL->(u0,v0->v1 top-left of canvas cell).
function uquad(SP, SN, UV, recs, a, b, c, d, idx) {
  const n = nrm(a, b, c);
  const pts = [a, b, c, a, c, d];
  recs.push([UV.length, idx]);
  for (let k = 0; k < 6; k++) { SP.push(pts[k][0], pts[k][1], pts[k][2]); SN.push(n[0], n[1], n[2]); UV.push(0, 0); }
}

// canvas atlas: horizontal cells 256x64 (6 cols x 32 rows), vertical cells
// 128x384 (4 cols x 5 rows) in the right strip. Returns {tex, cells}.
function makeAtlas(THREE, cells) {
  const cv = document.createElement('canvas');
  cv.width = 2048; cv.height = 2048;
  const c = cv.getContext('2d');
  c.fillStyle = '#101010'; c.fillRect(0, 0, 2048, 2048);
  const hex = (v) => '#' + v.toString(16).padStart(6, '0');
  const out = [];
  for (let i = 0; i < cells.length; i++) {
    const cl = cells[i];
    let x, y, W, H;
    if (cl.vertical) {
      const col = i % 4, row = (i / 4) | 0;
      x = 1536 + col * 128; y = row * 384; W = 128; H = 384;
    } else {
      const col = i % 6, row = (i / 6) | 0;
      x = col * 256; y = row * 64; W = 256; H = 64;
    }
    const bg = cl.vertical ? hex(WOOD) : hex(cl.bg);
    c.fillStyle = bg; c.fillRect(x, y, W, H);
    c.strokeStyle = cl.vertical ? '#3a2410' : 'rgba(0,0,0,0.45)';
    c.lineWidth = 4; c.strokeRect(x + 3, y + 3, W - 6, H - 6);
    const fg = cl.vertical ? '#f5efe0' : (cl.bg === 0xe0b010 ? '#7a1010' : '#f8f4e8');
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const txt = String(cl.name || '').toUpperCase();
    if (cl.vertical) {
      // stacked characters down the board (hang-bac/1 wooden hanging sign)
      const chars = txt.split('');
      let f = 64;
      c.font = 'bold ' + f + 'px Georgia, serif';
      while (c.measureText(chars.join('')).width > W - 24 && f > 24) { f -= 2; c.font = 'bold ' + f + 'px Georgia, serif'; }
      const step = Math.min(f * 1.12, (H - 20) / Math.max(1, chars.length));
      const y0 = y + H / 2 - step * (chars.length - 1) / 2;
      chars.forEach((ch, k) => c.fillText(ch, x + W / 2, y0 + step * k));
    } else {
      let f = 40;
      c.font = 'bold ' + f + 'px Georgia, serif';
      while (c.measureText(txt).width > W - 20 && f > 16) { f -= 1; c.font = 'bold ' + f + 'px Georgia, serif'; }
      c.fillText(txt, x + W / 2, y + H / 2 + 1);
    }
    out.push({ u0: x / 2048, v0: 1 - (y + H) / 2048, u1: (x + W) / 2048, v1: 1 - y / 2048 });
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, cells: out };
}

// area covers all 11 junction corners (span x -684..-442, z -760..-352;
// worst corner ~237 m from centre) — spec "trong 400 m", registry LOAD_R 400
const AREA = { x: -560, z: -560, r: 400 };
const DBG = (typeof window !== 'undefined')
  ? (window.__qs01 = { state: 'init', err: null, units: 0, awns: 0, signsH: 0, signsV: 0, draws: 0 }) : null;

function build(ctx) {
  const THREE = ctx.THREE;
  const st = { err: null, units: 0, awns: 0, signsH: 0, signsV: 0, names: [] };
  const P = [], N = [], C = [], SP = [], SN = [], UV = [], recs = [];
  const cells = [];
  try {
    for (let i = 0; i < QS01_UNITS.length; i++) {
      const u = QS01_UNITS[i];
      const xf = xform(u.x, u.z, u.dx, u.dz, u.nx, u.nz);
      const w = 2.2 + (i % 3) * 0.4, dep = 1.15, ns = 6;
      const cA = u.awn === 0 ? STRIPE_A : u.awn === 1 ? SOLAR_Y : SOLAR_G;
      const cB = u.awn === 0 ? STRIPE_B : cA;
      for (let s = 0; s < ns; s++) {
        const x0 = -w / 2 + (w / ns) * s, x1 = x0 + w / ns;
        const col = s % 2 ? cB : cA;
        // slope: BL=back-left, BR=front-left, TR=front-right, TL=back-right
        // (winding verified: normal = 0.3n + 1.09Y, up-and-street)
        vquad(P, N, C, xf(x0, 3.15, 0.06), xf(x0, 2.85, dep), xf(x1, 2.85, dep), xf(x1, 3.15, 0.06), col);
        // valance: normal +n (street side)
        vquad(P, N, C, xf(x0, 2.85, dep), xf(x0, 2.62, dep), xf(x1, 2.62, dep), xf(x1, 2.85, dep), col);
      }
      for (const bx of [-w * 0.35, w * 0.35]) {
        vquad(P, N, C, xf(bx, 3.1, 0.02), xf(bx, 2.9, 0.02), xf(bx, 2.9, dep * 0.8), xf(bx, 3.1, dep * 0.8), STEEL);
        vquad(P, N, C, xf(bx, 3.1, dep * 0.8), xf(bx, 2.9, dep * 0.8), xf(bx, 2.9, 0.02), xf(bx, 3.1, 0.02), STEEL);
      }
      st.awns++;
      if (u.board === 'h') {
        const bw = Math.min(w + 0.3, 2.9), bh = 0.42, y0 = 3.62;
        const cell = cells.length;
        cells.push({ vertical: false, name: u.name, bg: u.bg });
        // textured front face: BL, BR, TR, TL (normal +n, text not mirrored)
        uquad(SP, SN, UV, recs, xf(-bw / 2, y0, 0.05), xf(bw / 2, y0, 0.05), xf(bw / 2, y0 + bh, 0.05), xf(-bw / 2, y0 + bh, 0.05), cell);
        vquad(P, N, C, xf(-bw / 2, y0, 0), xf(bw / 2, y0, 0), xf(bw / 2, y0 + bh, 0), xf(-bw / 2, y0 + bh, 0), BODY);
        // box top (+Y) and underside (-Y)
        vquad(P, N, C, xf(-bw / 2, y0 + bh, 0), xf(-bw / 2, y0 + bh, 0.09), xf(bw / 2, y0 + bh, 0.09), xf(bw / 2, y0 + bh, 0), BODY);
        vquad(P, N, C, xf(-bw / 2, y0, 0.09), xf(-bw / 2, y0, 0), xf(bw / 2, y0, 0), xf(bw / 2, y0, 0.09), BODY);
        st.signsH++;
      } else {
        const y0 = 3.05, y1 = 4.25, z0 = 0.12, z1 = 0.62;
        const cell = cells.length;
        cells.push({ vertical: true, name: u.name, bg: WOOD });
        // +x face (screen-right = -n): BL=z1-bottom, BR=z0-bottom, TR, TL
        uquad(SP, SN, UV, recs, xf(0.16, y0, z1), xf(0.16, y0, z0), xf(0.16, y1, z0), xf(0.16, y1, z1), cell);
        // -x face (screen-right = +n): BL=z0-bottom, BR=z1-bottom, TR, TL
        uquad(SP, SN, UV, recs, xf(-0.16, y0, z0), xf(-0.16, y0, z1), xf(-0.16, y1, z1), xf(-0.16, y1, z0), cell);
        // board top (+Y)
        vquad(P, N, C, xf(-0.16, y1, z0), xf(-0.16, y1, z1), xf(0.16, y1, z1), xf(0.16, y1, z0), WOOD);
        st.signsV++;
      }
      st.units++;
      st.names.push(u.name);
    }
  } catch (e) {
    st.err = String((e && e.message) || e);
    if (DBG) { DBG.state = 'buildfail'; DBG.err = st.err; }
    return { group: new THREE.Group(), cols: [], geos: [], draws: 0 };
  }
  // registry contract: h.group must be an Object3D (root.add(h.group))
  const group = new THREE.Group();
  group.name = 'qs01_group';
  let geos = [];
  try {
    const { tex, cells: uvc } = makeAtlas(THREE, cells);
    for (const [off, idx] of recs) {
      const q = uvc[idx];
      // vertex order BL, BR, TR, BL, TR, TL (matches uquad pts order)
      const uv = [[q.u0, q.v0], [q.u1, q.v0], [q.u1, q.v1], [q.u0, q.v0], [q.u1, q.v1], [q.u0, q.v1]];
      for (let k = 0; k < 6; k++) { UV[off + 2 * k] = uv[k][0]; UV[off + 2 * k + 1] = uv[k][1]; }
    }
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    ag.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    ag.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const am = new THREE.Mesh(ag, new THREE.MeshLambertMaterial({ vertexColors: true }));
    am.name = 'qs01_awnings'; am.frustumCulled = false;
    am.userData.detail = true; am.userData.noCast = true;
    group.add(am);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(SN, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    const sm = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ map: tex }));
    sm.name = 'qs01_signs'; sm.frustumCulled = false;
    sm.userData.detail = true; sm.userData.noCast = true;
    group.add(sm);
    geos = [ag, sg];
  } catch (e) {
    st.err = String((e && e.message) || e);
  }
  if (DBG) Object.assign(DBG, st, { state: st.err ? 'buildfail' : 'built', draws: group.children.length });
  return { group, cols: [], geos, draws: group.children.length };
}

const MOD = { id: 'QS01', area: AREA, build };

// Deferred registration (PV07/PC05 pattern — ELSE-IF, NOT both: registerPhoCo
// does not dedupe by id). Registry bottom imports are HOISTED, so this body
// runs before the registry body; queueMicrotask keeps both revisions working.
if (typeof queueMicrotask === 'function') {
  queueMicrotask(() => {
    try { registerPhoCo(MOD); if (DBG) DBG.state = 'registered'; }
    catch (e) { if (DBG) { DBG.state = 'regfail'; DBG.err = String((e && e.message) || e); } }
  });
} else if (typeof setTimeout === 'function') {
  setTimeout(() => { try { registerPhoCo(MOD); } catch (e) { /* reported at build */ } }, 0);
}
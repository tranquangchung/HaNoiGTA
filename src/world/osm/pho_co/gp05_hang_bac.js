// gp05_hang_bac.js — GP05 (WAVE 65): P1 goc Hang Bac — bang hieu ten THAT cua 21
// shop node OSM (addr:street da kiem) + bien ten Pho Hang Bac o coc dong
// (133,-551.5) = Hang Bac x Hang Mam x Hang Be x Ngo Phat Loc. Anh: stock/
// anh_goc/RA/01,02,03,04,11 + stock/thamkhao/hang-bac/1,2 (PHIEU DOI CHIEU dau
// done.txt; GAP: kho PHO_HANG_BAC chua co, lead ruling (a) 12/12). Base tiles
// da phu khoi nha (levels 3-5) va profile hang-bac field stools/scooters/
// vendors/lanterns/trees; flags da wire (houses.js:315) — module nay CHI them
// bang hieu mat tien day chu in Hoa co dau (NGUOI_HN_SOI): 2 draw calls.
import { registerPhoCo } from './index.js';

const DBG = (typeof window !== 'undefined')
  ? (window.__gp05 = { state: 'init', err: null, units: 0, draws: 0 }) : null;

// 21 OSM shop nodes (maps.mail.ru) trong 95 m coc dong. x,z nguyen van tu OSM;
// d = tiep tuyen pho, n = huong ra khoi tim duong (mat tien nha nam phia +n).
const UNITS = [
  {x:80.9,z:-564.8,dx:-0.996,dz:-0.086,nx:0.086,nz:-0.996,st:'hb',name:'DUY LINH',hn:'24',shop:'jewelry'},
  {x:97.5,z:-546.8,dx:-0.996,dz:-0.086,nx:-0.086,nz:0.996,st:'hb',name:'Chè Hương Hải',hn:'',shop:'tea'},
  {x:100.4,z:-562.9,dx:-0.996,dz:-0.086,nx:0.086,nz:-0.996,st:'hb',name:'Healing Spa & Nail',hn:'22',shop:'beauty'},
  {x:105.1,z:-545.1,dx:-0.996,dz:-0.086,nx:-0.086,nz:0.996,st:'hb',name:'IQ Travel',hn:'9',shop:'travel_agency'},
  {x:106.8,z:-560.3,dx:-0.996,dz:-0.086,nx:0.086,nz:-0.996,st:'hb',name:'Bạc Thiên Hoa',hn:'22',shop:'jewelry'},
  {x:110.0,z:-559.3,dx:-0.996,dz:-0.086,nx:0.086,nz:-0.996,st:'hb',name:'Bảo Phúc',hn:'18',shop:'jewelry'},
  {x:112.4,z:-562.0,dx:-0.996,dz:-0.086,nx:0.086,nz:-0.996,st:'hb',name:'',hn:'16',shop:'photo'},
  {x:120.5,z:-557.0,dx:-0.996,dz:-0.086,nx:0.086,nz:-0.996,st:'hb',name:'Old Propaganda Posters',hn:'43a',shop:'art'},
  {x:126.1,z:-560.4,dx:-0.996,dz:-0.086,nx:0.086,nz:-0.996,st:'hb',name:'Tired City',hn:'',shop:'gift'},
  {x:116.8,z:-474.8,dx:0.031,dz:1.0,nx:-1.0,nz:0.031,st:'hbe',name:'OH',hn:'',shop:'bakery'},
  {x:126.3,z:-537.7,dx:0.031,dz:1.0,nx:-1.0,nz:0.031,st:'hbe',name:'The Sinh Tours',hn:'',shop:'travel_agency'},
  {x:131.3,z:-463.1,dx:0.031,dz:1.0,nx:-1.0,nz:0.031,st:'hbe',name:'Cửa Hàng Nghệ Thuật Huy Hùng',hn:'36',shop:'art'},
  {x:144.2,z:-535.1,dx:0.031,dz:1.0,nx:1.0,nz:-0.031,st:'hbe',name:'Pure Bliss Spa',hn:'',shop:'massage'},
  {x:145.8,z:-460.1,dx:0.031,dz:1.0,nx:1.0,nz:-0.031,st:'hbe',name:'Bakery Cafe',hn:'',shop:'bakery'},
  {x:147.0,z:-498.0,dx:0.031,dz:1.0,nx:1.0,nz:-0.031,st:'hbe',name:'',hn:'19B',shop:'travel_agency'},
  {x:219.2,z:-547.2,dx:0.995,dz:-0.1,nx:0.1,nz:0.995,st:'hm',name:'La Beauté',hn:'15',shop:'cosmetics'},
  {x:82.1,z:-569.7,dx:0.048,dz:-0.999,nx:-0.999,nz:-0.048,st:'mam',name:'Hue Spa',hn:'108',shop:'massage'},
  {x:99.2,z:-568.5,dx:0.048,dz:-0.999,nx:0.999,nz:0.048,st:'mam',name:'The North Face',hn:'',shop:'clothes'},
  {x:101.2,z:-586.7,dx:0.048,dz:-0.999,nx:0.999,nz:0.048,st:'mam',name:'7-Eleven',hn:'',shop:'convenience'},
  {x:102.7,z:-566.4,dx:0.048,dz:-0.999,nx:0.999,nz:0.048,st:'mam',name:"Du Lịch Mr Linh's Adventures",hn:'83',shop:'travel_agency'},
  {x:137.9,z:-560.1,dx:0.075,dz:-0.997,nx:-0.997,nz:-0.075,st:'ppl',name:'Souvenir shop',hn:'',shop:'gift'},
];

// palette theo loai shop (PHIEU: RA/01 trang-do-burgundy + den-vang; RA/02 do-vang;
// RA/11 xanh-vang-cam; RA/04 den-trang)
const PAL = {
  jewelry: [0xf5efe0, 0x8b1a1a], travel_agency: [0x1e4f9c, 0xffffff],
  convenience: [0x006747, 0xffffff], cosmetics: [0x101010, 0xffd700],
  beauty: [0x2a2a2a, 0xd4af37], massage: [0x2a2a2a, 0xd4af37],
  tea: [0xc8102e, 0xf5c242], bakery: [0xc8102e, 0xf5c242],
  gift: [0xc8102e, 0xf5c242], art: [0xc8102e, 0xf5c242],
  clothes: [0x101010, 0xffffff], photo: [0x1e4f9c, 0xffffff],
};
const BODY = 0x241a10, STEEL = 0x6a6a6a;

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

function uquad(SP, SN, UV, recs, a, b, c, d, idx) {
  const n = nrm(a, b, c);
  const pts = [a, b, c, a, c, d];
  recs.push([UV.length, idx]);
  for (let k = 0; k < 6; k++) { SP.push(pts[k][0], pts[k][1], pts[k][2]); SN.push(n[0], n[1], n[2]); UV.push(0, 0); }
}

// atlas ngang 256x64 (6 cot x 32 hang); chu in Hoa co dau, so nha goc phai
function makeAtlas(THREE, cells) {
  const cv = document.createElement('canvas');
  cv.width = 2048; cv.height = 2048;
  const c = cv.getContext('2d');
  c.fillStyle = '#101010'; c.fillRect(0, 0, 2048, 2048);
  const hex = (v) => '#' + v.toString(16).padStart(6, '0');
  const out = [];
  for (let i = 0; i < cells.length; i++) {
    const cl = cells[i];
    const col = i % 6, row = (i / 6) | 0;
    const x = col * 256, y = row * 64, W = 256, H = 64;
    c.fillStyle = hex(cl.bg); c.fillRect(x, y, W, H);
    c.strokeStyle = 'rgba(0,0,0,0.45)'; c.lineWidth = 4; c.strokeRect(x + 3, y + 3, W - 6, H - 6);
    c.fillStyle = hex(cl.fg); c.textAlign = 'center'; c.textBaseline = 'middle';
    const txt = String(cl.name || '').toUpperCase();
    let f = 38;
    c.font = 'bold ' + f + 'px Georgia, serif';
    if (cl.hn) {
      c.font = 'bold 22px Georgia, serif';
      c.fillText(String(cl.hn), x + W - 24, y + H / 2);
      c.font = 'bold ' + f + 'px Georgia, serif';
      while (c.measureText(txt).width > W - 62 && f > 14) { f -= 1; c.font = 'bold ' + f + 'px Georgia, serif'; }
      c.fillText(txt, x + (W - 44) / 2 + 4, y + H / 2 + 1);
    } else {
      while (c.measureText(txt).width > W - 20 && f > 14) { f -= 1; c.font = 'bold ' + f + 'px Georgia, serif'; }
      c.fillText(txt, x + W / 2, y + H / 2 + 1);
    }
    out.push({ u0: x / 2048, v0: 1 - (y + H) / 2048, u1: (x + W) / 2048, v1: 1 - y / 2048 });
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { tex, cells: out };
}

// trung tam 4 coc pho trong area (x 80..220, z -460..-590); registry LOAD_R 400
const AREA = { x: 120, z: -530, r: 130 };

function build(ctx) {
  const THREE = ctx.THREE;
  const st = { err: null, units: 0, boards: 0 };
  const P = [], N = [], C = [], SP = [], SN = [], UV = [], recs = [];
  const cells = [];
  try {
    for (let i = 0; i < UNITS.length; i++) {
      const u = UNITS[i];
      // +pz = ben duong (doi n): mat bien huong ra pho, than box sau -pz
      const xf = xform(u.x, u.z, u.dx, u.dz, -u.nx, -u.nz);
      const w = 2.2 + (i % 3) * 0.35, bh = 0.55;
      const y0 = (i % 3 === 0) ? 5.9 : 3.35; // bien chong bien tang 1+2 (RA/01)
      const pal = PAL[u.shop] || PAL.jewelry;
      const cell = cells.length;
      cells.push({ name: u.name || ('So ' + u.hn), hn: (u.name && u.hn) ? u.hn : '', bg: pal[0], fg: pal[1] });
      uquad(SP, SN, UV, recs, xf(-w / 2, y0, 0.08), xf(w / 2, y0, 0.08), xf(w / 2, y0 + bh, 0.08), xf(-w / 2, y0 + bh, 0.08), cell);
      vquad(P, N, C, xf(-w / 2, y0, -0.06), xf(w / 2, y0, -0.06), xf(w / 2, y0 + bh, -0.06), xf(-w / 2, y0 + bh, -0.06), BODY);
      vquad(P, N, C, xf(-w / 2, y0 + bh, 0.08), xf(-w / 2, y0 + bh, -0.06), xf(w / 2, y0 + bh, -0.06), xf(w / 2, y0 + bh, 0.08), BODY);
      vquad(P, N, C, xf(-w / 2, y0, -0.06), xf(-w / 2, y0, 0.08), xf(w / 2, y0, 0.08), xf(w / 2, y0, -0.06), BODY);
      st.units++;
    }
    // bien ten pho tren cot o coc dong (RA/04: nen xanh chu trang)
    {
      const xf = xform(131.0, -553.0, 1, 0, 0, -1);
      const cell = cells.length;
      cells.push({ name: 'Phố Hàng Bạc', hn: '', bg: 0x1e4f9c, fg: 0xffffff });
      uquad(SP, SN, UV, recs, xf(-0.55, 2.25, 0.02), xf(0.55, 2.25, 0.02), xf(0.55, 2.62, 0.02), xf(-0.55, 2.62, 0.02), cell);
      vquad(P, N, C, xf(-0.55, 2.25, -0.04), xf(0.55, 2.25, -0.04), xf(0.55, 2.62, -0.04), xf(-0.55, 2.62, -0.04), BODY);
      for (const bx of [-0.4, 0.4]) {
        vquad(P, N, C, xf(bx - 0.03, 0, 0), xf(bx + 0.03, 0, 0), xf(bx + 0.03, 2.25, 0), xf(bx - 0.03, 2.25, 0), STEEL);
        vquad(P, N, C, xf(bx - 0.03, 0, -0.06), xf(bx + 0.03, 0, -0.06), xf(bx + 0.03, 2.25, -0.06), xf(bx - 0.03, 2.25, -0.06), STEEL);
      }
      st.boards++;
    }
    // GX59: bien ten pho tren cot o coc TAY Hang Bac x Hang Ngang (RA/04: nen xanh chu trang)
    {
      const xf = xform(-186.0, -586.5, 1, 0, 0, -1);
      const cell = cells.length;
      cells.push({ name: 'Phố Hàng Bạc', hn: '', bg: 0x1e4f9c, fg: 0xffffff });
      uquad(SP, SN, UV, recs, xf(-0.55, 2.25, 0.02), xf(0.55, 2.25, 0.02), xf(0.55, 2.62, 0.02), xf(-0.55, 2.62, 0.02), cell);
      vquad(P, N, C, xf(-0.55, 2.25, -0.04), xf(0.55, 2.25, -0.04), xf(0.55, 2.62, -0.04), xf(-0.55, 2.62, -0.04), BODY);
      for (const bx of [-0.4, 0.4]) {
        vquad(P, N, C, xf(bx - 0.03, 0, 0), xf(bx + 0.03, 0, 0), xf(bx + 0.03, 2.25, 0), xf(bx - 0.03, 2.25, 0), STEEL);
        vquad(P, N, C, xf(bx - 0.03, 0, -0.06), xf(bx + 0.03, 0, -0.06), xf(bx + 0.03, 2.25, -0.06), xf(bx - 0.03, 2.25, -0.06), STEEL);
      }
      st.boards++;
    }
  } catch (e) {
    st.err = String((e && e.message) || e);
    if (DBG) { DBG.state = 'buildfail'; DBG.err = st.err; }
    return { group: new THREE.Group(), cols: [], geos: [], draws: 0 };
  }
  const group = new THREE.Group();
  group.name = 'gp05_group';
  let geos = [];
  try {
    const { tex, cells: uvc } = makeAtlas(THREE, cells);
    for (const [off, idx] of recs) {
      const q = uvc[idx];
      const uv = [[q.u0, q.v0], [q.u1, q.v0], [q.u1, q.v1], [q.u0, q.v0], [q.u1, q.v1], [q.u0, q.v1]];
      for (let k = 0; k < 6; k++) { UV[off + 2 * k] = uv[k][0]; UV[off + 2 * k + 1] = uv[k][1]; }
    }
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    ag.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    ag.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const am = new THREE.Mesh(ag, new THREE.MeshLambertMaterial({ vertexColors: true }));
    am.name = 'gp05_body'; am.frustumCulled = false;
    am.userData.detail = true; am.userData.noCast = true;
    group.add(am);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(SP, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(SN, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    const sm = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ map: tex }));
    sm.name = 'gp05_signs'; sm.frustumCulled = false;
    sm.userData.detail = true; sm.userData.noCast = true;
    group.add(sm);
    geos = [ag, sg];
  } catch (e) {
    st.err = String((e && e.message) || e);
  }
  if (DBG) Object.assign(DBG, st, { state: st.err ? 'buildfail' : 'built', draws: group.children.length });
  return { group, cols: [], geos, draws: group.children.length };
}

const MOD = { id: 'GP05', area: AREA, build };

// Deferred registration (QS01 pattern — hoisted-import TDZ, see index.js head)
if (typeof queueMicrotask === 'function') {
  queueMicrotask(() => {
    try { registerPhoCo(MOD); if (DBG) DBG.state = 'registered'; }
    catch (e) { if (DBG) { DBG.state = 'regfail'; DBG.err = String((e && e.message) || e); } }
  });
} else if (typeof setTimeout === 'function') {
  setTimeout(() => { try { registerPhoCo(MOD); } catch (e) { /* reported at build */ } }, 0);
}
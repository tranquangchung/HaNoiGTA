// gp12_tqk.js — GP12 (WAVE 65, leaktests): corner Đường Trần Quang Khải /
// Phố Lương Ngọc Quyến. Dense shopfront signage with REAL OSM POI names in
// UPPERCASE + diacritics, drawn on a module-local canvas atlas (houses.js
// signAtlas pattern: gradient sheen, stroke border, grime strip, SRGB canvas
// texture) — the generic 16-cell atlas becomes GP12_SIGNS real-name cells.
// Panel placement/geometry all comes from gp12_data.js, generated from the OSM
// tiles (window x[-130,300] z[-700,-545]): each POI is packed along its
// building's road-facing facade edge, fascia y=3.85 above the 3.2 m shop band,
// food/drink POIs stack a 2nd (and 3rd) plate, and ~25% of long facades carry
// a perpendicular double-sided blade (front+back quads so text never mirrors).
// ONE merged textured mesh => +1 draw call. noCast: signs must not shadow.
// Colours from PHIẾU ĐỐI CHIẾU GP12 (red #C0392B / blue #1F4E9C / cream
// #EFE8D8 / black #1A1A1A, yellow-white text). No stock photos in the repo.
import { GP12_SIGNS, GP12_PANELS } from './gp12_data.js';

const COLS = 4;          // atlas cells per row (houses.js signAtlas grid)
const CW = 256, CH = 64; // cell px
const UPAD = 0.004, VPAD = 0.01; // UV inset (signUV convention)
const FACE = 0.14;       // m: fascia plate stands off the wall
const BLADE_OUT = 0.12;  // m: gap facade -> blade inner edge

// shrink font until the text fits (long names like "KHÁCH SẠN CAMELLIA 4")
function fitFont(g, txt, maxW) {
  let px = 40;
  do {
    g.font = 'bold ' + px + 'px "DejaVu Sans", sans-serif';
    if (g.measureText(txt).width <= maxW) break;
    px -= 2;
  } while (px > 12);
}

function signAtlas(THREE) {
  const rows = Math.max(1, Math.ceil(GP12_SIGNS.length / COLS));
  const c = document.createElement('canvas');
  c.width = COLS * CW; c.height = rows * CH;
  const g = c.getContext('2d');
  g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < GP12_SIGNS.length; i++) {
    const [nm, bg, fg] = GP12_SIGNS[i];
    const x0 = (i % COLS) * CW, y0 = ((i / COLS) | 0) * CH;
    const bgS = '#' + bg.toString(16).padStart(6, '0');
    const fgS = '#' + fg.toString(16).padStart(6, '0');
    g.fillStyle = bgS; g.fillRect(x0, y0, CW, CH);
    const gr = g.createLinearGradient(0, y0, 0, y0 + CH);
    gr.addColorStop(0, 'rgba(255,255,255,0.20)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.30)');
    g.fillStyle = gr; g.fillRect(x0, y0, CW, CH);
    g.strokeStyle = fgS; g.lineWidth = 3;
    g.strokeRect(x0 + 5, y0 + 5, CW - 10, CH - 10);
    const up = nm.toUpperCase(); // keeps Vietnamese diacritics
    g.fillStyle = fgS; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitFont(g, up, CW - 18);
    g.fillText(up, x0 + CW / 2, y0 + CH / 2 + 1);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, y0 + CH - 6, CW, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildGP12TQK({ THREE }) {
  if (!GP12_PANELS.length) return null;
  const rows = Math.max(1, Math.ceil(GP12_SIGNS.length / COLS));
  const ch = CH / (rows * CH);
  const cw = 1 / COLS;
  const pos = [], nrm = [], uv = [], idx = [];
  let v = 0, blades = 0;
  // one quad, corners CCW as seen from its front face, uniform normal, cell UV
  // rect (u0,v0)-(u1,v1); A=BL B=BR C=TR D=TL (same layout as signUV cells).
  const quad = (a, b, cc, d, nx, ny, nz, u0, v0, u1, v1) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], cc[0], cc[1], cc[2], d[0], d[1], d[2]);
    nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
  };
  for (const p of GP12_PANELS) {
    const [mx, mz, nx, nz, tx, tz, toff, y, w, h, cell, blade] = p;
    const col = cell % COLS, row = (cell / COLS) | 0;
    const u0 = col * cw + UPAD, u1 = (col + 1) * cw - UPAD;
    const v1 = 1 - row * ch - VPAD, v0 = 1 - (row + 1) * ch + VPAD;
    const up = h / 2;
    if (blade) {
      // perpendicular blade: width along the outward normal, faces ±tangent
      // (seen by traffic along the street); two quads so text never mirrors.
      blades++;
      const off = BLADE_OUT + w / 2;
      const cx = mx + nx * off + tx * toff, cz = mz + nz * off + tz * toff;
      quad([cx - nx * w / 2, y - up, cz - nz * w / 2], [cx + nx * w / 2, y - up, cz + nz * w / 2],
        [cx + nx * w / 2, y + up, cz + nz * w / 2], [cx - nx * w / 2, y + up, cz - nz * w / 2],
        tx, 0, tz, u0, v0, u1, v1);
      quad([cx + nx * w / 2, y - up, cz + nz * w / 2], [cx - nx * w / 2, y - up, cz - nz * w / 2],
        [cx - nx * w / 2, y + up, cz - nz * w / 2], [cx + nx * w / 2, y + up, cz + nz * w / 2],
        -tx, 0, -tz, u0, v0, u1, v1);
    } else {
      // fascia: plate parallel to the facade, 0.14 m standoff; screen-right
      // for a viewer facing the wall is -t, so the quad runs t -> -t.
      const cx = mx + nx * FACE + tx * toff, cz = mz + nz * FACE + tz * toff;
      quad([cx + tx * w / 2, y - up, cz + tz * w / 2], [cx - tx * w / 2, y - up, cz - tz * w / 2],
        [cx - tx * w / 2, y + up, cz - tz * w / 2], [cx + tx * w / 2, y + up, cz + tz * w / 2],
        nx, 0, nz, u0, v0, u1, v1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  // node smoke (no document): same geometry, plain colour material
  const mat = typeof document !== 'undefined'
    ? new THREE.MeshStandardMaterial({ map: signAtlas(THREE), roughness: 0.5, metalness: 0 })
    : new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.5, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'gp12-signs';
  mesh.userData.noCast = true; // signs never cast shadows (decor.js / far_skyline)
  mesh.frustumCulled = false; // GP12: one merged mesh — stable +1 toggle delta (at06_cafe.js:74 precedent)
  const group = new THREE.Group();
  group.name = 'gp12-tqk';
  group.add(mesh);
  group.userData.gp12 = { panels: GP12_PANELS.length, names: GP12_SIGNS.length, blades, verts: v };
  return group;
}
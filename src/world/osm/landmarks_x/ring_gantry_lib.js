// ring_gantry_lib.js — L18 (fp2, WAVE 5): shared builder for Noi Bai-style
// overhead road-sign gantries on the Vành đai 1 / Vành đai 2 ring roads.
// NOT a landmark id itself (never added to ENTRIES): the six gantry_*.js
// entry files import gantryBuild() and re-export META + build per the
// landmarks_x/index.js contract (one file per placed landmark).
//
// LOCAL FRAME of every entry (origin = NEAR leg base at the kerb side):
//   +X = across the carriageway toward the FAR leg (span metres)
//   +Z = travel direction of the carriageway the gantry serves
//   Y up, ground y = 0. The group is placed by the loader at META.x/z with
//   rotation.y = META.ry, so +Z ends up along the road heading.
//
// COLLIDER NOTE: META footprint = near-leg base only (2.4 x 2.4 m) and
// colH = 0 → the placed world AABB has maxy = 0, which collideCircle
// (src/core/32_vehicles.js) skips for ground-level entities (b.y1 < ey0+0.05).
// The truss, far leg and sign panels are structural overhang beyond META —
// same accepted pattern as keangnam_landmark_72 / national_convention_centre
// canopies (documented in landmarks_x/index.js header). Nothing blocks the
// carriageway; drivers pass under the panels.
//
// SIGN TEXT: canvas texture, same approach as street_signs.js (system-ui
// font stack, Vietnamese diacritics proven in-game). Guarded for node smoke
// (no document → plain green panels, no texture). No real people named.

const C = {
  steel: 0xb9bec6, steelDk: 0x878d96, base: 0x9a958a,
  frame: 0x1c4a33, panelDk: 0x0d5c36, white: 0xf2f4f0,
};

let T = null; // THREE, injected by gantryBuild()

// ---------- vertex-colour bucket (one merged mesh for all steel) ----------
class Bkt {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, ix = geo.index;
    const [r, g, b] = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(r, g, b);
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    geo.dispose();
  }
  mesh(mat) {
    if (!this.v) return null;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return new T.Mesh(g, mat);
  }
}

// box pushed with optional Z-rotation (diagonals); y = base height
function boxB(B, w, h, d, x, y, z, hex, rz = 0) {
  const g = new T.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  g.translate(x, y + h / 2, z);
  B.add(g, hex);
}

// ---------- sign panel canvas ----------
// lines: [{ t, size }] drawn left-aligned; green ground, white inset border.
function panelTexture(lines) {
  if (typeof document === 'undefined' || !T.CanvasTexture) return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 192;
  const g = cv.getContext('2d');
  g.fillStyle = '#00693e'; g.fillRect(0, 0, 512, 192);
  g.strokeStyle = '#f2f4f0'; g.lineWidth = 7;
  g.strokeRect(10, 10, 492, 172);
  g.fillStyle = '#f2f4f0';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    const size = ln.size || (n === 1 ? 64 : 46);
    g.font = `700 ${size}px system-ui,'Segoe UI',Roboto,Arial,sans-serif`;
    const y = n === 1 ? 96 : (i === 0 ? 62 : 132);
    g.fillText(ln.t, 30, y);
  });
  const tex = new T.CanvasTexture(cv);
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * gantryBuild(THREE, opt) -> { group, tris } | null
 * opt = { span: metres between leg centres (default 30),
 *         panels: [ { x, w, h, y, lines:[{t,size}] } ]  (x = along-span pos)
 *         legH: near/far leg height (default 7.0), trussY: chord height (5.9) }
 * Panels face -Z (oncoming traffic in the +Z travel direction).
 */
export function gantryBuild(THREE, opt) {
  T = THREE;
  if (!T || !T.Group || !T.BufferGeometry || !T.BoxGeometry) return null;
  const span = Number.isFinite(opt && opt.span) ? opt.span : 30;
  const legH = Number.isFinite(opt && opt.legH) ? opt.legH : 7.0;
  const trussY = Number.isFinite(opt && opt.trussY) ? opt.trussY : 5.9;
  const panels = (opt && Array.isArray(opt.panels)) ? opt.panels : [];

  const B = new Bkt();
  // legs + base pads (near at origin, far at +span)
  for (const lx of [0, span]) {
    boxB(B, 1.3, 0.35, 1.3, lx, 0, 0, C.base);            // concrete pad
    boxB(B, 0.5, legH, 0.5, lx, 0.35, 0, C.steel);        // column
    boxB(B, 0.7, 0.18, 0.7, lx, legH + 0.35, 0, C.steelDk); // cap
  }
  // truss: two chords + verticals + alternating diagonals over the span
  const topY = trussY + 1.15;
  boxB(B, span + 0.5, 0.22, 0.22, span / 2, trussY, 0, C.steel);
  boxB(B, span + 0.5, 0.22, 0.22, span / 2, topY, 0, C.steel);
  const nSeg = Math.max(4, Math.round(span / 3));
  const segW = span / nSeg;
  const diagL = Math.hypot(segW, 1.15);
  const diagA = Math.atan2(1.15, segW);
  for (let i = 0; i <= nSeg; i++) {
    const px = i * segW;
    boxB(B, 0.1, 1.15, 0.1, px, trussY, 0, C.steelDk);    // vertical
    if (i < nSeg)
      boxB(B, diagL, 0.09, 0.09, px + segW / 2, trussY, 0, C.steelDk,
        i % 2 ? diagA : -diagA);                          // diagonal
  }
  // panel hanger drops go into B FIRST (single merged steel mesh below)
  for (const p of panels) {
    const w = Number.isFinite(p.w) ? p.w : 5.2, h = Number.isFinite(p.h) ? p.h : 1.9;
    const py = Number.isFinite(p.y) ? p.y : 4.35;
    const dropH = Math.max(0.2, trussY - (py + h / 2));
    boxB(B, 0.08, dropH, 0.08, p.x - w / 2 + 0.4, py + h / 2, 0, C.steelDk);
    boxB(B, 0.08, dropH, 0.08, p.x + w / 2 - 0.4, py + h / 2, 0, C.steelDk);
  }
  const grp = new T.Group();
  const steelMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.38 });
  const mSteel = B.mesh(steelMat);
  if (mSteel) { mSteel.name = 'gantry_steel'; grp.add(mSteel); }
  let tris = mSteel ? (mSteel.geometry.index ? mSteel.geometry.index.count : mSteel.geometry.attributes.position.count) / 3 : 0;
  for (const p of panels) {
    const w = Number.isFinite(p.w) ? p.w : 5.2, h = Number.isFinite(p.h) ? p.h : 1.9;
    const py = Number.isFinite(p.y) ? p.y : 4.35;
    const pg = new T.Group();
    pg.position.set(p.x, py, 0);
    pg.rotation.y = Math.PI;                 // face oncoming (-Z world) traffic
    const frame = new T.Mesh(new T.BoxGeometry(w + 0.16, h + 0.16, 0.1),
      new T.MeshStandardMaterial({ color: C.frame, roughness: 0.7, metalness: 0.2 }));
    pg.add(frame);
    tris += 12;
    const tex = panelTexture(p.lines || [{ t: 'TP Hà Nội' }]);
    const faceMat = tex
      ? new T.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25, roughness: 0.8 })
      : new T.MeshStandardMaterial({ color: C.panelDk, roughness: 0.8 });
    const face = new T.Mesh(new T.PlaneGeometry(w, h), faceMat);
    face.position.z = 0.07;                  // group-local +z → world -Z after π
    pg.add(face);
    tris += 2;
    grp.add(pg);
  }
  if (!grp.children.length) return null;
  return { group: grp, tris: Math.round(tris) };
}
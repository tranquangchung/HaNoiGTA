// bot_ca.js — the traffic-police booth (bốt công an giao thông) used by addons/csgt.js.
// Hanoi guard-post shape: octagonal prism ~1.3 m across the flats, 2.7 m tall,
// dark-blue + white lower body with posts at the corners, clear glass on the
// three front faces, a "CẢNH SÁT GIAO THÔNG" sign band wrapping the top under
// the overhanging roof (front + both sides), a door at the back.
// Two merged geometries come back (solid + glass) so csgt can draw every booth
// in the city with exactly two InstancedMeshes = two extra draw calls.
// Local axes: +z is the FRONT (sign + glass, faces the junction), -z the BACK (door).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const BLUE = 0x16386a, BLUE2 = 0x0b4fa8, DEEP = 0x0e2a52, WHITE = 0xe9edf0;
const ROOF = 0x2b3038, ROOF2 = 0x3a4048, BASE = 0x23262b, GLASSC = 0x182430;
const C8 = Math.cos(Math.PI / 8);           // octagon: across-flats / 2 / C8 = circumradius
const D2R = Math.PI / 180;

// the sign is drawn into the bottom-left quadrant of the atlas (the whole
// quadrant is the blue band itself); every other part folds its uvs onto a
// plain white texel so one shared map tints nothing
function signTex(THREE) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#0b4fa8'; g.fillRect(0, 256, 256, 256);
  g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(7, 263, 242, 242);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 38px sans-serif';
  g.fillText('CẢNH SÁT', 128, 322);
  g.fillText('GIAO THÔNG', 128, 442);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildBooth(THREE) {
  const gs = [], gg = [];
  const put = (geo, color, x, y, z, ry, sign) => {
    const g = geo.clone();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const uv = g.attributes.uv, n = g.attributes.position.count;
    const a = new Float32Array(n * 3), k = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      if (sign) uv.setXY(i, 0.004 + uv.getX(i) * 0.492, 0.004 + uv.getY(i) * 0.492);
      else uv.setXY(i, 0.75, 0.75);
      a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const oct = (across, h) => {                       // flat faces on the local axes
    const g = new THREE.CylinderGeometry(across / 2 / C8, across / 2 / C8, h, 8);
    g.rotateY(Math.PI / 8);
    return g;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const R8 = 0.65 / C8;                              // circumradius of the 1.3 m body
  const face = (ry, dist, w, h, d, y, color, list) => // a panel on one octagon face
    list.push(put(box(w, h, d), color, Math.sin(ry) * dist, y, Math.cos(ry) * dist, ry));

  // base slab reads as the shadow at the feet
  gs.push(put(oct(1.52, 0.07), BASE, 0, 0.035, 0));
  // lower body: dark blue, white band, belt under the glass
  gs.push(put(oct(1.30, 0.93), BLUE, 0, 0.535, 0));
  gs.push(put(oct(1.36, 0.14), WHITE, 0, 1.00, 0));
  gs.push(put(oct(1.38, 0.10), BLUE, 0, 1.12, 0));
  // solid rear + side walls (the three front faces at 0°, ±45° stay glass)
  for (const a of [90, 135, 180, 225, 270]) face(a * D2R, 0.615, 0.56, 0.96, 0.07, 1.65, BLUE, gs);
  // corner posts (front, back, left, right) and the two glass-edge mullions;
  // all stop at 2.13 m so no bar ever crosses the sign band above
  for (const a of [22.5, 157.5, 202.5, 337.5])
    gs.push(put(box(0.11, 2.06, 0.11), WHITE, Math.sin(a * D2R) * (R8 - 0.02), 1.10, Math.cos(a * D2R) * (R8 - 0.02), a * D2R));
  for (const a of [67.5, 292.5])
    gs.push(put(box(0.07, 0.90, 0.07), DEEP, Math.sin(a * D2R) * (R8 - 0.02), 1.65, Math.cos(a * D2R) * (R8 - 0.02), a * D2R));
  // glass frames: top/bottom rails only — no centre mullion, so an officer
  // standing inside is seen face-on through the pane (owner round 2)
  for (const a of [0, 45, -45]) {
    const ry = a * D2R;
    face(ry, 0.64, 0.56, 0.06, 0.06, 1.20, DEEP, gs);
    face(ry, 0.64, 0.56, 0.06, 0.06, 2.10, DEEP, gs);
    face(ry, 0.628, 0.50, 0.84, 0.025, 1.65, 0xffffff, gg);   // the pane itself
  }
  // sign band right under the roof (2.13..2.53, 0.40 m tall): blue drum with
  // the sign on the front and both side faces — nothing overlaps the letters
  gs.push(put(oct(1.50, 0.40), BLUE2, 0, 2.33, 0));
  for (const a of [0, 45, -45, 90, -90]) {
    const ry = a * D2R;
    gs.push(put(new THREE.PlaneGeometry(0.56, 0.34), WHITE, Math.sin(ry) * 0.757, 2.33, Math.cos(ry) * 0.757, ry, true));
  }
  // overhanging roof, cap and ridge — 2.70 m total
  gs.push(put(oct(1.66, 0.05), ROOF, 0, 2.555, 0));
  gs.push(put(oct(1.15, 0.08), ROOF2, 0, 2.62, 0));
  gs.push(put(oct(0.55, 0.04), BLUE, 0, 2.68, 0));
  // door at the back: blue frame, white leaf, small window, handle
  face(Math.PI, 0.635, 0.62, 1.98, 0.05, 1.06, BLUE2, gs);
  face(Math.PI, 0.658, 0.52, 1.88, 0.05, 1.05, WHITE, gs);
  face(Math.PI, 0.685, 0.34, 0.46, 0.03, 1.62, GLASSC, gs);
  gs.push(put(box(0.04, 0.14, 0.05), 0x22262b, 0.18, 1.02, -0.688));
  return { solid: mergeGeometries(gs, false), glass: mergeGeometries(gg, false), tex: signTex(THREE) };
}
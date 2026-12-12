// at13_quan_an_ngon.js — AT13 (WAVE 25 FOOD AND DRINK): French-villa restaurant
// "Quan An Ngon", Pho Phan Dinh Phung (Ba Dinh), garden terrace + warm night light.
// Real-name verification: OSM tile t_-3_-3.json POI {kind:restaurant, name:'Quan An
// Ngon', x:-1037.6, z:-1314.9} = 15 m off the decoded 'Phố Phan Đình Phùng'
// centerline (streets.json); inside district_civic BOX_VILLA_A. House number is NOT
// shown (unverifiable offline — chairman rule: never guess). Sign = name text only,
// maroon board + gold letters (public-photo memory; flagged in report).
// Draws: 8 merged/instanced meshes (villa Bkt 1, sign 1, placard 1, trees 1,
// tables 1, stools 1, bikes 1, lanterns 1) => +8 draws <= +2% budget.
// Colliders: back + 2 side walls only — front/door stays OPEN => enterable.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CX = -1040, ZF = -1310.5, ZB = -1321.5, ZC = (ZF + ZB) / 2; // facade / back / mid
const HW = 9, WALL_H = 6.5, PLINTH = 0.5;

// vertex-colour merge bucket (same pattern as landmarks.js Bkt: sRGB hex -> linear)
class VB {
  constructor() { this.pos = []; this.nrm = []; this.col = []; this.uv = []; this.idx = []; this.v = 0; }
  add(geo, hex) {
    const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv, ix = geo.index;
    const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i));
      this.nrm.push(n.getX(i), n.getY(i), n.getZ(i));
      this.col.push(c[0], c[1], c[2]);
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    if (ix) for (let i = 0; i < ix.count; i++) this.idx.push(ix.getX(i) + this.v);
    else for (let i = 0; i < p.count; i++) this.idx.push(i + this.v);
    this.v += p.count;
    geo.dispose();
  }
  mesh(THREE, mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }
}

function vcol(geo, hex) { // color attribute for mergeGeometries (instanced parts)
  const n = geo.attributes.position.count;
  const c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => Math.pow(v / 255, 2.2));
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

// canvas text board (sign / intro placard)
function textBoard(THREE, w, h, px, draw) {
  const c = document.createElement('canvas');
  c.width = px[0]; c.height = px[1];
  const g = c.getContext('2d');
  draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.22, roughness: 0.6 }));
  return m;
}

export function buildAt13(THREE, colliders) {
  const g = new THREE.Group();
  g.name = 'at13';
  const B = new VB();
  const box = (w, h, d, x, y, z, hex, rx, ry) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    B.add(geo, hex);
  };
  const cyl = (rt, rb, h, seg, x, y, z, hex) => {
    const geo = new THREE.CylinderGeometry(rt, rb, h, seg);
    geo.translate(x, y, z);
    B.add(geo, hex);
  };
  const CREAM = 0xf0e8d8, WHITE = 0xf7f4ec, DARK = 0x2a2622, RED = 0xa84a32,
    RED_DK = 0x7c3322, STONE = 0x8f8a80, PAVE = 0x9a958c, GREEN = 0x3f6b35,
    WOOD = 0x4a3628, SKIN = 0xd9a066;

  // ---- plinth + walls ----
  box(HW * 2 + 0.6, PLINTH, 11.6, CX, PLINTH / 2, ZC, STONE);
  box(HW * 2, WALL_H, 11, CX, PLINTH + WALL_H / 2, ZC, CREAM);
  // corner pilasters + floor band + cornice
  for (const sx of [-1, 1]) for (const sz of [ZF, ZB])
    box(0.5, WALL_H, 0.5, CX + sx * (HW - 0.25), PLINTH + WALL_H / 2, sz, WHITE);
  box(HW * 2 + 0.4, 0.25, 11.4, CX, 4.0, ZC, WHITE);
  box(HW * 2 + 0.6, 0.4, 11.6, CX, PLINTH + WALL_H + 0.2, ZC, WHITE);

  // ---- gable roof (ridge along x) ----
  const RISE = 2.3, OVER = 0.7, halfD = 5.5 + OVER, ang = Math.atan2(RISE, halfD);
  const slope = Math.hypot(halfD, RISE);
  for (const s of [1, -1]) {
    const geo = new THREE.BoxGeometry(HW * 2 + 1.4, 0.28, slope);
    geo.rotateX(s * ang);
    geo.translate(CX, PLINTH + WALL_H + RISE / 2, ZC + s * halfD / 2);
    B.add(geo, RED);
  }
  box(HW * 2 + 1.5, 0.3, 0.8, CX, PLINTH + WALL_H + RISE + 0.1, ZC, RED_DK); // ridge
  for (const sx of [-1, 1]) { // gable ends (ivory triangles)
    const sh = new THREE.Shape();
    sh.moveTo(-halfD, 0); sh.lineTo(halfD, 0); sh.lineTo(0, RISE); sh.closePath();
    const geo = new THREE.ShapeGeometry(sh);
    geo.rotateY(Math.PI / 2);
    geo.translate(CX + sx * HW, PLINTH + WALL_H + 0.4, ZC);
    B.add(geo, CREAM);
  }

  // ---- facade: door + windows (front plane z = ZF, relief +z) ----
  box(2.8, 3.9, 0.1, CX, PLINTH + 1.95, ZF + 0.05, WHITE);   // door frame
  box(2.4, 3.6, 0.12, CX, PLINTH + 1.8, ZF + 0.1, DARK);     // open door (recess look)
  box(2.4, 0.7, 0.1, CX, PLINTH + 3.95, ZF + 0.08, DARK);    // transom
  const win = (x, y) => {
    box(1.5, 2.1, 0.08, x, y, ZF + 0.05, WHITE);
    box(1.2, 1.8, 0.1, x, y, ZF + 0.09, DARK);
    box(1.6, 0.12, 0.14, x, y + 1.1, ZF + 0.1, WHITE);       // lintel
  };
  for (const dx of [-3.2, 3.2, -6.4, 6.4]) win(CX + dx, 2.6);          // floor 1
  for (const dx of [-4.6, -7.4, 4.6, 7.4]) win(CX + dx, 5.35);         // floor 2 (clear of sign)

  // ---- porch / loggia (4 columns + roof + steps) ----
  for (const dx of [-6.2, -2.2, 2.2, 6.2]) {
    cyl(0.24, 0.28, 3.4, 10, CX + dx, PLINTH + 1.7, ZF + 1.6, WHITE);
    box(0.6, 0.18, 0.6, CX + dx, PLINTH + 0.09, ZF + 1.6, WHITE);
  }
  box(15, 0.35, 2.8, CX, 4.15, ZF + 1.4, WHITE);              // porch roof
  box(15.2, 0.22, 0.3, CX, 4.0, ZF + 2.75, WHITE);            // fascia
  box(5, 0.25, 1.2, CX, 0.375, ZF + 2.9, STONE);              // steps
  box(5.6, 0.25, 1.8, CX, 0.125, ZF + 3.2, STONE);

  // ---- sign brackets (board itself is a textured plane) ----
  for (const dx of [-3, 3]) box(0.12, 0.5, 0.35, CX + dx, 5.75, ZF + 0.25, WOOD);

  // ---- terrace paving + hedge fence + gate posts + path ----
  box(17, 0.1, 5.4, CX, 0.05, -1307.6, PAVE);
  box(2.6, 0.12, 4.2, CX, 0.06, -1305.6, 0xb0aba0);           // gate path
  for (const s of [-1, 1]) {
    box(5.3, 0.9, 0.5, CX + s * 5.85, 0.45, -1304.5, GREEN);  // hedge (gate gap center)
    box(0.5, 1.3, 0.5, CX + s * 3.2, 0.65, -1304.5, WHITE);   // gate posts
    box(0.62, 0.14, 0.62, CX + s * 3.2, 1.36, -1304.5, RED_DK);
  }

  // ---- placard posts (board is a textured plane) ----
  for (const s of [-1, 1]) {
    const geo = new THREE.CylinderGeometry(0.05, 0.06, 1.0, 6);
    geo.rotateY(-0.3);
    geo.translate(CX + 4.8 + s * 0.7 * Math.cos(0.3), 0.5, -1305.4 - s * 0.7 * Math.sin(0.3));
    B.add(geo, WOOD);
  }

  // ---- seated NPCs (merged; shirts varied) ----
  const shirts = [0x3b6ea5, 0xc2410c, 0x2c6e49, 0x8a5a33];
  const npcs = [[CX - 4.4, -1306.6, 0.4], [CX - 2.8, -1305.3, Math.PI - 0.5],
    [CX + 0.9, -1306.6, 0.3], [CX + 4.4, -1305.3, Math.PI - 0.4]];
  npcs.forEach(([nx, nz, a], i) => {
    const part = (w, h, d, ox, oy, oz, hex) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      geo.rotateY(a);
      geo.translate(nx + ox * Math.cos(a) + oz * Math.sin(a), oy, nz - ox * Math.sin(a) + oz * Math.cos(a));
      B.add(geo, hex);
    };
    part(0.38, 0.5, 0.26, 0, 0.72, 0, shirts[i]);              // torso
    part(0.3, 0.42, 0.16, 0, 0.26, 0.4, 0x33383d);             // shins
    part(0.32, 0.16, 0.46, 0, 0.5, 0.22, 0x33383d);            // thighs
    const head = new THREE.IcosahedronGeometry(0.155, 1);
    head.translate(nx, 1.13, nz);
    B.add(head, SKIN);
  });

  // ---- villa merged mesh (1 draw) ----
  const villaMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const villa = B.mesh(THREE, villaMat);
  villa.name = 'at13-villa';
  g.add(villa);

  // ---- instanced garden trees (1 draw) ----
  const treeGeo = mergeGeometries([
    vcol(new THREE.CylinderGeometry(0.22, 0.3, 2.3, 7).toNonIndexed().translate(0, 1.15, 0), WOOD),
    vcol(new THREE.IcosahedronGeometry(1.9, 1).scale(1, 0.92, 1).translate(0, 3.6, 0), GREEN),
  ]);
  const trees = new THREE.InstancedMesh(treeGeo, villaMat, 4);
  const M4 = new THREE.Matrix4();
  [[-7, -1306.6, 0.3], [7, -1306.6, 1.7], [-10.6, -1314, 2.6], [10.6, -1314, 0.9]]
    .forEach(([dx, dz, ry], i) => trees.setMatrixAt(i, M4.makeRotationY(ry).setPosition(CX + dx, 0, dz)));
  trees.name = 'at13-trees';
  g.add(trees);

  // ---- instanced cafe tables (1 draw) + stools (1 draw) ----
  const tableGeo = mergeGeometries([
    vcol(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 14).translate(0, 0.75, 0), 0xe8e4da),
    vcol(new THREE.CylinderGeometry(0.05, 0.07, 0.72, 8).translate(0, 0.36, 0), 0x6b665e),
    vcol(new THREE.CylinderGeometry(0.3, 0.32, 0.04, 10).translate(0, 0.02, 0), 0x6b665e),
  ]);
  const tables = new THREE.InstancedMesh(tableGeo, villaMat, 3);
  [[-3.6, -1306.0], [0, -1306.2], [3.6, -1306.0]].forEach(([dx, dz], i) =>
    tables.setMatrixAt(i, M4.identity().setPosition(CX + dx, 0.1, dz)));
  tables.name = 'at13-tables';
  g.add(tables);

  const stoolGeo = new THREE.CylinderGeometry(0.19, 0.16, 0.42, 10).translate(0, 0.21, 0);
  const stools = new THREE.InstancedMesh(stoolGeo,
    new THREE.MeshLambertMaterial({ color: 0xc2410c }), 9);
  let si = 0;
  for (const [dx, dz] of [[-3.6, -1306.0], [0, -1306.2], [3.6, -1306.0]])
    for (const [ox, oz] of [[-0.85, 0.1], [0.85, 0.15], [0.1, 0.9]])
      stools.setMatrixAt(si++, M4.identity().setPosition(CX + dx + ox, 0.1, dz + oz));
  stools.name = 'at13-stools';
  g.add(stools);

  // ---- instanced parked motorbikes (1 draw) ----
  const bikeGeo = mergeGeometries([
    vcol(new THREE.BoxGeometry(1.55, 0.4, 0.5).translate(0, 0.62, 0), 0x2f3338),
    vcol(new THREE.BoxGeometry(0.55, 0.14, 0.42).translate(-0.15, 0.9, 0), 0x4a3628),
    vcol(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 12).rotateX(Math.PI / 2).translate(0.55, 0.3, 0), 0x1c1e21),
    vcol(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 12).rotateX(Math.PI / 2).translate(-0.55, 0.3, 0), 0x1c1e21),
    vcol(new THREE.BoxGeometry(0.08, 0.55, 0.5).translate(0.62, 0.85, 0), 0x555a60),
  ]);
  const bikes = new THREE.InstancedMesh(bikeGeo, villaMat, 3);
  [[-6.9, -1309.4, 0.06], [-7.9, -1309.7, -0.05], [-5.9, -1309.7, 0.12]].forEach(([dx, dz, ry], i) =>
    bikes.setMatrixAt(i, M4.makeRotationY(ry).setPosition(CX + dx, 0, dz)));
  bikes.name = 'at13-bikes';
  g.add(bikes);

  // ---- warm night light: lanterns + window glow (1 draw, emissive) ----
  const E = new VB();
  const ebox = (w, h, d, x, y, z) => { const geo = new THREE.BoxGeometry(w, h, d); geo.translate(x, y, z); E.add(geo, 0xffb060); };
  for (const s of [-1, 1]) {
    const cord = new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5);
    cord.translate(CX + s * 4.2, 3.85, ZF + 1.4);
    E.add(cord, 0x332211);
    const bulb = new THREE.IcosahedronGeometry(0.17, 1);
    bulb.translate(CX + s * 4.2, 3.55, ZF + 1.4);
    E.add(bulb, 0xffb060);
  }
  for (const dx of [-3.2, 3.2]) ebox(1.15, 1.75, 0.04, CX + dx, 2.6, ZF + 0.16); // floor-1 window glow
  const lampMat = new THREE.MeshLambertMaterial({ color: 0x2a2622, emissive: 0xffb060, emissiveIntensity: 0.9 });
  const lamps = E.mesh(THREE, lampMat);
  lamps.name = 'at13-lamps';
  g.add(lamps);

  // ---- sign board: real name, maroon + gold (text plane, 1 draw) ----
  const sign = textBoard(THREE, 7, 1.35, [512, 100], (c, w, h) => {
    c.fillStyle = '#6e1420'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f0c040'; c.lineWidth = 5; c.strokeRect(7, 7, w - 14, h - 14);
    c.fillStyle = '#f0c040'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 52px "DejaVu Sans", sans-serif';
    c.fillText('QUÁN ÁN NGON', w / 2, h / 2 - 8);
    c.font = '20px "DejaVu Sans", sans-serif';
    c.fillStyle = '#f5e6c8';
    c.fillText('PHỐ PHAN ĐÌNH PHÙNG · BA ĐÌNH', w / 2, h / 2 + 30);
  });
  sign.position.set(CX, 5.75, ZF + 0.42);
  sign.name = 'at13-sign';
  g.add(sign);

  // ---- intro placard: short EN + VI line near the gate (1 draw) ----
  const placard = textBoard(THREE, 1.7, 1.1, [256, 166], (c, w, h) => {
    c.fillStyle = '#f3ead6'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#4a3628'; c.lineWidth = 6; c.strokeRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#3a2c1c'; c.textAlign = 'center';
    c.font = 'bold 22px "DejaVu Sans", sans-serif';
    c.fillText('QUÁN ĂN NGON', w / 2, 34);
    c.font = '15px "DejaVu Sans", sans-serif';
    c.fillText('Regional Vietnamese dishes in a', w / 2, 66);
    c.fillText('French-villa garden restaurant.', w / 2, 86);
    c.fillText('Nhà hàng món Việt ba miền', w / 2, 112);
    c.fillText('trong biệt thự vườn kiểu Pháp.', w / 2, 132);
    c.font = 'italic 13px "DejaVu Sans", sans-serif';
    c.fillText('Phố Phan Đình Phùng, Ba Đình', w / 2, 154);
  });
  placard.position.set(CX + 4.8, 1.05, -1305.3);
  placard.rotation.y = -0.3; // face the arriving guest (from gate/street, +z side)
  placard.name = 'at13-placard';
  g.add(placard);

  // ---- colliders: back + side walls only; front stays open => enterable ----
  if (colliders && colliders.add) {
    colliders.add([CX - HW, 0, ZB - 0.2], [CX + HW, 7.2, ZB + 0.4]);
    colliders.add([CX - HW - 0.2, 0, ZB], [CX - HW + 0.5, 7.2, ZF]);
    colliders.add([CX + HW - 0.5, 0, ZB], [CX + HW + 0.2, 7.2, ZF]);
  }
  return g;
}
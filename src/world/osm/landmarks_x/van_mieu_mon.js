// van_mieu_mon.js — PW04 (WAVE 26, THAM_VAN 'Văn Miếu Môn' 4/10): the Văn Miếu
// Môn gate, repaired. Supersedes the landmarks.js vanMieuMon block (disabled
// there with the oqc precedent); this module owns the gate + its forecourt.
// Anchor: landmarks.json items.vanMieuMon ring centre (-1765.5, 128.7),
// 10x10 blk, h=0; campus axis north-south (van_mieu.js ry=0) -> ry=0, FRONT=+Z
// (south, street side). All SUA lines of THAM_VAN addressed:
//  S1 roof: ONE curved slab roof (concave extruded profile, upturned eave
//     tips, rounded ridge + end ornaments) replaces the stacked sharp hips.
//  S2 wooden doors + đại tự: lim-wood double leaves in the centre arch, wood
//     lattice in the side arches, canvas plaque faces front "VĂN MIẾU MÔN" /
//     back "THIẾN VINH" (wording verbatim from THAM_VAN; +2 draws, guarded).
//  S3 walls: mouldings + cornice + pilasters with capitals + openwork panels
//     on the side wings + relief band/medallions/weathering (no flat walls).
//  S4 green: broad flat-canopy trees, lawn plots with flower beds, brick ring
//     path + central tile path (garden around the structure).
//  S5 extras: two stylised black lamps, standing stones (đá dựng), potted
//     shrubs (chậu cảnh), stele monuments, brick courtyard paving.
// Draw budget: one merged vertex-colour mesh (+0) + 2 canvas plaque faces
// = +3 draws vs the old single merged block (<= +6). Never throws.
export const META = {
  id: 'van_mieu_mon', name: 'Văn Miếu Môn',
  x: -1765.5, z: 128.7, ry: 0,
  width: 10, depth: 10, height: 10.5, colH: 10,
};

// palette: weathered grey stone + white-grey plaster + dark tile + lim wood
const C = {
  stg: 0xb9b3a4, stgDk: 0x8d877b, pl: 0xd3ccb8, plDk: 0xb5ae9c,
  brick: 0x8a5a40, tile: 0x57504a, tileDk: 0x403a35, wood: 0x6e3b24,
  woodDk: 0x4a2717, dark: 0x1d1a17, gold: 0xd9a441, grass: 0x5f8a43,
  leaf: 0x3f7a35, leafDk: 0x2f6a2e, trunk: 0x5a4330, stone: 0xa59f90,
  pot: 0x9c5038, bulb: 0xffd9a0, iron: 0x2b2b2e, flower: 0xc4486a,
};

function makeP(T) {
  const list = [];
  return {
    list,
    put(g, hex) { list.push([g, hex]); return g; },
    box(w, h, d, x, y, z, hex, ry = 0) {
      const g = new T.BoxGeometry(w, h, d);
      if (ry) g.rotateY(ry);
      g.translate(x, y + h / 2, z);
      return this.put(g, hex);
    },
    cyl(rt, rb, h, seg, x, y, z, hex) {
      const g = new T.CylinderGeometry(rt, rb, h, seg);
      g.translate(x, y + h / 2, z);
      return this.put(g, hex);
    },
    ico(r, x, y, z, hex, sx = 1, sy = 1, sz = 1) {
      const g = new T.IcosahedronGeometry(r, 1);
      g.scale(sx, sy, sz);
      g.translate(x, y, z);
      return this.put(g, hex);
    },
    // dark arched opening on the face z=zf (normal +-z)
    arch(w, h, x, y, zf, hex) {
      const s = new T.Shape();
      s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2);
      s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false);
      s.lineTo(-w / 2, 0);
      const g = new T.ShapeGeometry(s, 5);
      if (zf < 0) g.rotateY(Math.PI);
      g.translate(x, y, zf);
      return this.put(g, hex);
    },
    // curved roof slab: profile in (span z, rise y), extruded along x
    roof(S, H, L, y0, hex, up) {
      const s = new T.Shape();
      const ys = (t) => {
        const a = Math.abs(t) / (S / 2);
        let y = H * Math.pow(a, 1.7);
        if (a > 0.86) y += up * Math.pow((a - 0.86) / 0.14, 2);
        return y;
      };
      s.moveTo(-S / 2, ys(-1));
      for (const t of [-0.86, -0.5, 0, 0.5, 0.86, 1]) s.lineTo(t * S / 2, ys(t));
      s.lineTo(S / 2, -0.18); s.lineTo(-S / 2, -0.18); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: L, bevelEnabled: false });
      g.rotateY(Math.PI / 2);
      g.translate(-L / 2, y0, 0);
      return this.put(g, hex);
    },
  };
}

// broad flat-canopy street tree (S4): trunk + 3 wide flattened crowns
function tree(P, x, z, s) {
  P.cyl(0.2 * s, 0.3 * s, 3.2 * s, 6, x, 0.1, z, C.trunk);
  P.ico(2.0 * s, x, 4.5 * s, z, C.leaf, 1.5, 0.6, 1.5);
  P.ico(1.4 * s, x + 1.2 * s, 3.9 * s, z + 0.5 * s, C.leafDk, 1.4, 0.62, 1.4);
  P.ico(1.3 * s, x - 1.0 * s, 4.1 * s, z - 0.7 * s, C.leaf, 1.4, 0.6, 1.4);
}
// stylised black lamp (S5): pole + double arm + warm bulbs + cap
function lamp(P, x, z) {
  P.cyl(0.07, 0.12, 3.3, 6, x, 0, z, C.iron);
  P.box(1.1, 0.07, 0.07, x, 3.0, z, C.iron);
  for (const s of [-1, 1]) {
    P.ico(0.15, x + s * 0.5, 3.12, z, C.bulb);
    P.cyl(0.02, 0.1, 0.16, 5, x + s * 0.5, 3.2, z, C.iron);
  }
  P.cyl(0.0, 0.14, 0.3, 6, x, 3.3, z, C.iron);
}
// potted shrub (S5)
function pot(P, x, z) {
  P.cyl(0.26, 0.32, 0.46, 8, x, 0, z, C.pot);
  P.ico(0.42, x, 0.72, z, C.leafDk, 1.2, 0.9, 1.2);
}
// lim-wood double leaf door in an arch opening (S2), face normal +s*z
function door(P, cx, cz, s, aw, ah) {
  const zf = cz + s * 0.02;
  for (const d of [-1, 1]) {
    const lx = cx + d * aw / 4;
    P.box(aw / 2 - 0.04, ah - 0.35, 0.09, lx, 0.12, zf, C.wood);
    for (const by of [0.55, 1.15, 1.75])
      P.box(aw / 2 - 0.16, 0.05, 0.11, lx, by, zf, C.woodDk);   // plank bands
    P.cyl(0.05, 0.05, 0.1, 6, cx + d * 0.12, 1.05, zf + s * 0.06, C.gold); // ring
  }
  P.box(aw + 0.24, 0.14, 0.14, cx, ah - 0.28, zf, C.woodDk);    // lintel
}
// wood lattice panel in a side arch (S2)
function lattice(P, cx, cz, s, aw, ah) {
  const zf = cz + s * 0.02;
  P.box(aw, 0.08, 0.08, cx, 0.1, zf, C.woodDk);
  for (const k of [-1, 0, 1]) P.box(0.07, ah - 0.5, 0.07, cx + k * aw / 3, 0.12, zf, C.woodDk);
  for (const k of [0.45, 0.9, 1.35]) P.box(aw - 0.1, 0.06, 0.06, cx, k, zf, C.woodDk);
}
// openwork stone panel on a wing wall (S3)
function openwork(P, cx, cz) {
  P.box(2.2, 1.5, 0.34, cx, 0.75, cz, C.stgDk);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++)
    P.box(0.5, 0.5, 0.42, cx - 0.7 + i * 0.7, 0.85 + j * 0.62, cz, C.dark);
  P.box(2.4, 0.12, 0.44, cx, 2.25, cz, C.stgDk);
}
// canvas plaque face (đại tự, S2); null without a DOM (headless-safe)
function plaqueFace(T, text, wM, hM) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 176;
  const c = cv.getContext('2d');
  c.fillStyle = '#201a16'; c.fillRect(0, 0, 512, 176);
  c.strokeStyle = '#d9a441'; c.lineWidth = 7; c.strokeRect(10, 10, 492, 156);
  c.fillStyle = '#e8c56a'; c.font = 'bold 78px serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text, 256, 92);
  const tx = new T.CanvasTexture(cv);
  return new T.Mesh(new T.PlaneGeometry(wM, hM), new T.MeshBasicMaterial({ map: tx }));
}

let _km = null;
function kitMat(THREE) {
  if (!_km) _km = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide });
  return _km;
}

export function build(THREE, o) {
  try {
    if (!THREE || !THREE.BufferGeometry || !THREE.Float32BufferAttribute) return null;
    const P = makeP(THREE);
    const w = 9, d = 9;                       // gate body footprint (OSM 10x10 blk)
    // ---- courtyard + garden (S4/S5) ----
    P.box(w + 12, 0.12, d + 10, 0, 0, 1.5, 0xcfc8b8);            // brick paving
    for (const s of [-1, 1]) {                                    // brick ring path
      P.box(0.7, 0.07, d + 9.4, s * (w / 2 + 4.6), 0.12, 1.5, C.brick);
      P.box(w + 9.9, 0.07, 0.7, 0, 0.12, 1.5 + s * (d / 2 + 4.4), C.brick);
    }
    P.box(3.0, 0.09, 5.9, 0, 0.13, 7.7, 0xb8b0a0);               // tile path to street
    for (const [lx, lz] of [[-w / 2 - 2.6, -d / 2 - 2.6], [w / 2 + 2.6, -d / 2 - 2.6], [-w / 2 - 2.6, d / 2 + 3.4], [w / 2 + 2.6, d / 2 + 3.4]]) {
      P.box(3.4, 0.14, 3.0, lx, 0.06, lz, C.grass);              // lawn plots
      P.box(3.7, 0.1, 3.3, lx, 0.02, lz, C.brick);               // bed rim
      P.ico(0.3, lx + 0.9, 0.32, lz + 0.7, C.flower);            // flowers
      P.ico(0.26, lx - 0.8, 0.3, lz - 0.6, C.gold);
    }
    for (const s of [-1, 1]) {                                   // rim wall
      P.box(0.5, 1.1, d + 9.6, s * (w / 2 + 5.6), 0, 1.5, C.brick);
      const zw = 1.5 + s * (d / 2 + 4.9);
      if (s < 0) P.box(w + 11.7, 1.1, 0.5, 0, 0, zw, C.brick);
      else for (const t of [-1, 1])                              // front: gap for the path
        P.box((w + 8.1) / 2, 1.1, 0.5, t * (w + 11.7 + 3.6) / 4, 0, zw, C.brick);
    }
    tree(P, -w / 2 - 3.6, -d / 2 - 3.2, 1.1);
    tree(P, w / 2 + 3.6, -d / 2 - 3.2, 1.0);
    tree(P, -w / 2 - 3.8, d / 2 + 3.6, 1.2);
    tree(P, w / 2 + 3.8, d / 2 + 3.6, 1.15);
    lamp(P, -2.6, 9.5); lamp(P, 2.6, 9.5);
    for (const s of [-1, 1]) {                                   // đá dựng: leaning slabs
      const g = new THREE.BoxGeometry(0.62, 2.1, 0.22);
      g.rotateZ(0.1 * s); g.translate(s * (w / 2 + 4.2), 1.15, -d / 2 - 1.6);
      P.put(g, C.stone);
      P.box(1.0, 0.3, 0.7, s * (w / 2 + 4.2), 0.1, -d / 2 - 1.6, C.stone);
    }
    // ---- gate body, lower storey (S3: mouldings, pilasters, weathering) ----
    P.box(w + 2, 0.6, d + 2, 0, 0, 0, C.stgDk);                  // stylobate
    P.box(w, 2.6, d, 0, 0.6, 0, C.stg);
    for (const jy of [1.35, 2.3]) P.box(w + 0.1, 0.09, d + 0.1, 0, jy, 0, C.stgDk);
    P.box(w + 0.5, 0.22, d + 0.5, 0, 2.98, 0, C.plDk);           // string course
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      P.box(0.42, 2.6, 0.42, sx * (w / 2 - 0.2), 0.6, sz * (d / 2 - 0.2), C.stgDk);
      P.box(0.6, 0.18, 0.6, sx * (w / 2 - 0.2), 3.02, sz * (d / 2 - 0.2), C.stgDk); // capital
    }
    // GG01 (THAM VAN line 9): stylised dragon relief on the two FRONT (+Z) stone
    // pilasters — coiled body band + head under the capital. Merged into the same
    // geometry via P.box => +0 draw calls. No reference photo in repo, so the
    // dragon is abstract stone relief, not an invented figurative carving.
    for (const sx of [-1, 1]) {
      const px = sx * (w / 2 - 0.2), pz = d / 2 + 0.02;
      for (let k = 0; k < 7; k++) {                             // coiled body band
        P.box(0.16, 0.3, 0.07, px + (k % 2 ? 0.08 : -0.08) * sx, 0.85 + k * 0.3, pz, C.stgDk);
      }
      P.box(0.26, 0.34, 0.11, px, 2.95, pz, C.stgDk);           // head under capital
      P.box(0.1, 0.1, 0.14, px + sx * 0.1, 2.86, pz, C.stgDk);  // snout
    }
    P.box(1.1, 0.7, 0.08, -w / 2 + 1.4, 1.9, d / 2 + 0.05, C.plDk);  // weathering
    P.box(0.8, 0.5, 0.08, w / 2 - 1.2, 1.1, -d / 2 - 0.05, C.plDk);
    // arched openings + wood doors / lattice on BOTH faces (S2)
    for (const s of [1, -1]) {
      const cz = s * d / 2;
      P.arch(2.6, 2.5, 0, 0.7, cz + s * 0.03, C.dark);           // dark reveal
      P.arch(1.6, 2.2, -w * 0.3, 0.7, cz + s * 0.03, C.dark);
      P.arch(1.6, 2.2, w * 0.3, 0.7, cz + s * 0.03, C.dark);
      door(P, 0, cz, s, 2.6, 2.5);
      lattice(P, -w * 0.3, cz, s, 1.6, 2.2);
      lattice(P, w * 0.3, cz, s, 1.6, 2.2);
    }
    // ---- wings with openwork panels (S3) ----
    for (const s of [-1, 1]) {
      P.box(3.6, 2.6, 0.8, s * (w / 2 + 1.8), 0.6, d / 2 - 0.4, C.stg);
      openwork(P, s * (w / 2 + 1.8), d / 2);
    }
    // ---- upper storey (S3: niches, relief band, medallions) ----
    P.box(w, 2.6, d, 0, 3.2, 0, C.pl);
    for (const s of [1, -1]) for (const ax of [-w * 0.28, 0, w * 0.28])
      P.arch(1.3, 1.7, ax, 3.65, s * (d / 2 + 0.02), 0x6f685c);  // deep niches
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      P.box(0.36, 2.6, 0.36, sx * (w / 2 - 0.2), 3.2, sz * (d / 2 - 0.2), C.plDk);
    P.box(w + 0.2, 0.3, d + 0.2, 0, 4.35, 0, C.plDk);            // relief band
    for (let i = -3; i <= 3; i++)
      P.box(0.5, 0.18, 0.1, i * 1.15, 4.42, d / 2 + 0.16, C.stgDk);
    for (const sx of [-1, 1]) {                                  // medallions
      const g = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10);
      g.rotateX(Math.PI / 2); g.translate(sx * w * 0.28, 5.1, d / 2 + 0.04);
      P.put(g, C.stgDk);
    }
    // ---- plaque boards + canvas faces (S2) ----
    P.box(3.1, 1.15, 0.14, 0, 4.75, d / 2 + 0.05, C.woodDk);
    P.box(3.1, 1.15, 0.14, 0, 4.75, -d / 2 - 0.05, C.woodDk);
    // ---- roof (S1): one curved slab + ridge + ornaments ----
    P.roof(d + 3.0, 1.75, w + 2.6, 5.8, C.tile, 0.42);
    P.box(w + 2.7, 0.24, 0.55, 0, 7.5, 0, C.tileDk);             // ridge cap
    for (const s of [-1, 1]) {                                   // end ornaments
      const g = new THREE.ConeGeometry(0.2, 1.1, 5);
      g.rotateX(-0.9 * s); g.rotateY(Math.PI / 2 * s); g.translate(s * (w / 2 + 1.35), 7.85, 0);
      P.put(g, C.tileDk);
      P.box(0.5, 0.34, 0.3, s * (w / 2 + 1.1), 7.5, 0, C.tileDk);
    }
    P.box(w + 3.0, 0.16, d + 3.0, 0, 5.66, 0, C.tileDk);         // eave fascia
    // ---- steles (kept from WL13, richer caps) ----
    for (const s of [-1, 1]) {
      const x = s * (w / 2 + 2.6), z = d / 2 + 2.6;
      P.box(1.3, 0.7, 1.3, x, 0.1, z, C.stone);
      P.box(0.85, 1.7, 0.3, x, 0.8, z, C.stgDk);
      P.box(1.05, 0.28, 0.45, x, 2.5, z, C.stone);
      P.box(1.2, 0.14, 0.6, x, 2.78, z, C.tileDk);
    }
    pot(P, -1.9, d / 2 + 1.1); pot(P, 1.9, d / 2 + 1.1);
    pot(P, -w / 2 - 1.6, d / 2 + 4.6); pot(P, w / 2 + 1.6, d / 2 + 4.6);

    // ---- merge into ONE vertex-colour mesh (+0 draws) ----
    const pos = [], nrm = [], col = [], uv = [];
    for (const [g, hex] of P.list) {
      const gi = g.index ? g.toNonIndexed() : g;
      const p = gi.attributes.position, n = gi.attributes.normal, u = gi.attributes.uv;
      const r = ((hex >> 16) & 255) / 255, gg = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        if (n) nrm.push(n.getX(i), n.getY(i), n.getZ(i)); else nrm.push(0, 1, 0);
        col.push(r, gg, b);
        if (u) uv.push(u.getX(i), u.getY(i)); else uv.push(0, 0);
      }
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    let tris = pos.length / 9;
    const group = new THREE.Group();
    group.name = META.id;
    group.add(new THREE.Mesh(geo, (o && o.mats && o.mats.body) || kitMat(THREE)));
    const pf = plaqueFace(THREE, 'VĂN MIẾU MÔN', 2.9, 1.0);
    if (pf) { pf.position.set(0, 4.75, d / 2 + 0.14); group.add(pf); tris += 2; }
    const pb = plaqueFace(THREE, 'THIẾN VINH', 2.9, 1.0);
    if (pb) { pb.position.set(0, 4.75, -d / 2 - 0.14); pb.rotation.y = Math.PI; group.add(pb); tris += 2; }
    return { group, tris };
  } catch (e) { return null; }
}
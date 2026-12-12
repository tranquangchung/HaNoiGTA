// pt02.js — PT02 (WAVE 22, fp1): consultation rebuild of Bảo tàng Hồ Chí Minh
// (BACKLOG.md:479, score 2/10). The WL11 model in landmarks.js bthcm() cannot be
// edited from this task (SPEC: only a NEW module + ONE registry line), so this
// module builds a NEW 4-storey shell that fully ENGULFS the old 15.1 m mass
// (old extents x +-29.94, z [-30.45, 7.25], top 15.1 vs shell x +-31.0,
// z [-32.42, 9.18], top 18.0 + roof furniture to 22.4) and dresses the main
// facade per the five SỬA items:
//  [1] colonnade of six large marble/granite columns + entablature on the front;
//  [2] large window bands on all four sides with bronze mullions + a central
//      window framed in bronze with a golden lotus-motif screen (photo 2.jpg);
//  [3] bronze-letter sign "BẢO TÀNG / HỒ CHÍ MINH" (canvas texture, two lines as
//      in photo 2.jpg) on a stone band horizontally BELOW the central window;
//  [4] wall colour = light grey (0xd6d3cb), not the old blue-grey/pink mix;
//  [5] roof furniture (parapet ring, central pediment, golden lotus finial,
//      corner urns) + a ground-floor entrance canopy on four posts.
// Geometry is emitted in the OLD bthcm() local space (origin = landmarks.json
// bthcm ring fitRect/frame centre, local +z = facade) so the shell lands exactly
// on the old massing: META.x/z/ry replicate frame(fitRect(ring), true, [1,0]).
// Sources: stock/thamkhao/bao-tang-ho-chi-minh/2.jpg (facade close-up: granite
// piers, golden lotus lattice, two-line sign band) + 3.jpg (statue hall) and the
// OSM-derived footprint ring of assets/osm/landmarks.json items.bthcm (30 pts).
// Contract: landmarks_x module (META + build), 6 materials = 6 draw calls after
// mergeByMaterial (budget <= 6), all literals (NaN-safe), single landmark group.
import { ENTRIES } from './index.js';
if (ENTRIES.indexOf('pt02') < 0) ENTRIES.push('pt02');

export const META = {
  id: 'pt02',
  name: 'Bảo tàng Hồ Chí Minh',
  x: -2064.858, z: -753.969, ry: 0.594214,
  width: 63.0, depth: 42.0, height: 22.7, colH: 18.0,
};

// ring fitRect/frame replica (landmarks.js:134-161), frontLong=true hint [1,0]
const W = 63.34, D = 63.25, POD = 39.22, ZC = -12.02;
const SW = 62.0, SD = 41.6, SH = 18.0;                 // shell w / d / wall top
const CZ = ZC + 0.4;                                   // shell centre z
const FZ = CZ + SD / 2;                                // shell front z  =  9.18
const BZ = CZ - SD / 2;                                // shell back  z  = -32.42
const HX = SW / 2;                                     // shell half x  = 31.0
const BANDS = [4.6, 9.0, 13.4];                        // 3 window-band levels
const COLX = [-20.9, -12.56, -4.18, 4.18, 12.56, 20.9];// colonnade axes
const CY = 0.42;                                       // column base (step top)

const B = (L, w, h, d, x, y, z) => L.push([w, h, d, x, y, z]);

/** Two-line bronze sign text as a canvas texture (photo 2.jpg layout). */
function signTexture(THREE) {
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 1024; cv.height = 128;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, 1024, 128);
  g.fillStyle = '#6f5430';
  g.textAlign = 'center';
  g.font = '600 40px "DejaVu Sans", sans-serif';
  g.fillText('BẢO TÀNG', 512, 44);
  g.font = '700 74px "DejaVu Sans", sans-serif';
  g.fillText('HỒ CHÍ MINH', 512, 112);
  const t = new THREE.CanvasTexture(cv);
  if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function build(THREE, o) {
  if (!THREE || !THREE.Group) return null;
  const stone = [], gran = [], bronze = [], gold = [], glass = [];

  // ---- shell + roof furniture + sign band + steps + canopy deck (stone) ----
  B(stone, SW, SH, SD, 0, SH / 2, CZ);                              // 4-storey shell
  B(stone, SW + 0.4, 0.9, 0.5, 0, 18.45, FZ);                       // parapet front
  B(stone, SW + 0.4, 0.9, 0.5, 0, 18.45, BZ);                       // parapet back
  B(stone, 0.5, 0.9, SD + 0.4, -HX, 18.45, CZ);                     // parapet sides
  B(stone, 0.5, 0.9, SD + 0.4, HX, 18.45, CZ);
  B(stone, 22.8, 2.2, 18.7, 0, 19.1, CZ);                           // central pediment
  B(stone, 21.5, 2.4, 0.6, 0, 6.75, FZ + 0.3);                      // sign band
  B(stone, 24.0, 0.3, 2.0, 0, 0.27, FZ + 1.12);                     // entry step 1
  B(stone, 22.0, 0.3, 1.6, 0, 0.57, FZ + 0.82);                     // entry step 2
  B(stone, 27.9, 0.35, 7.0, 0, 5.0, FZ + 3.5);                      // canopy deck
  B(stone, 27.9, 0.5, 0.25, 0, 4.72, FZ + 6.9);                     // canopy fascia

  // ---- colonnade + pilasters + canopy posts (granite/marble) ----
  for (const x of COLX) {
    B(gran, 1.7, 15.2, 1.7, x, CY + 7.6, FZ + 0.8);                 // shaft 0.42..15.62
    B(gran, 2.1, 0.7, 2.1, x, 15.97, FZ + 0.8);                     // capital
  }
  B(gran, 44.0, 1.3, 1.9, 0, 16.97, FZ + 0.8);                      // entablature
  for (const sx of [-1, 1]) {
    B(gran, 1.2, 17.0, 1.6, sx * 26.5, 8.62, FZ + 0.8);             // front pilasters
    B(gran, 1.2, 17.0, 1.6, sx * 26.5, 8.62, BZ - 0.8);             // back pilasters
    B(gran, 1.6, 17.0, 1.2, sx * (HX + 0.6), 8.62, CZ);             // side pilasters
  }
  for (const x of [-13.2, -4.4, 4.4, 13.2])
    B(gran, 0.4, 4.7, 0.4, x, 2.47, FZ + 6.4);                      // canopy posts

  // ---- window bands (glass) + central window pane ----
  for (const y of BANDS) B(glass, SW + 0.12, 1.7, SD + 0.12, 0, y, CZ);
  B(glass, 21.0, 7.2, 0.2, 0, 11.8, FZ + 0.24);                     // central pane

  // ---- bronze frames + mullions + sign scrolls ----
  B(bronze, 22.0, 0.5, 0.4, 0, 15.6, FZ + 0.37);                    // window head
  B(bronze, 22.0, 0.5, 0.4, 0, 8.0, FZ + 0.37);                     // window sill
  for (const sx of [-1, 1]) B(bronze, 0.5, 8.1, 0.4, sx * 10.75, 11.8, FZ + 0.37);
  for (let i = 0; i < 9; i++)                                       // vertical mullions
    B(bronze, 0.18, 7.6, 0.3, -9.6 + i * 2.4, 11.8, FZ + 0.37);
  for (const sx of [-1, 1])                                         // sign scroll ends
    B(bronze, 1.7, 2.7, 0.7, sx * 11.9, 6.75, FZ + 0.32);
  for (const y of BANDS) {                                          // band mullion fins
    for (let x = -29.4; x <= 29.5; x += 4.2) {
      B(bronze, 0.14, 1.7, 0.35, x, y, FZ + 0.12);
      B(bronze, 0.14, 1.7, 0.35, x, y, BZ - 0.12);
    }
    for (let z = BZ + 2.1; z <= FZ - 2.0; z += 4.2) {
      B(bronze, 0.35, 1.7, 0.14, -HX - 0.12, y, z);
      B(bronze, 0.35, 1.7, 0.14, HX + 0.12, y, z);
    }
  }

  // ---- golden lotus screen + finial + corner urns ----
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    B(gold, 0.9, 1.0, 0.9, sx * (HX - 0.6), 19.4, CZ + sz * (SD / 2 - 0.6));
  // ---- golden lotus disc + 6 petals (central window) + roof finial ----
  const lotus = [];
  {
    const disc = new THREE.CylinderGeometry(1.6, 1.6, 0.25, 20);
    disc.rotateX(Math.PI / 2);
    disc.translate(0, 11.8, FZ + 0.5);
    lotus.push(disc);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const p = new THREE.ConeGeometry(0.35, 1.2, 6);
      p.translate(0, 0.6, 0);            // base at origin, tip along +y
      p.rotateZ(a - Math.PI / 2);        // axis -> (cos a, sin a, 0)
      p.translate(Math.cos(a) * 1.5, 11.8 + Math.sin(a) * 1.5, FZ + 0.5);
      lotus.push(p);
    }
    const f1 = new THREE.CylinderGeometry(0.5, 0.9, 1.0, 8);
    f1.translate(0, 20.7, CZ);
    lotus.push(f1);
    const f2 = new THREE.ConeGeometry(0.7, 1.5, 6);
    f2.translate(0, 21.95, CZ);
    lotus.push(f2);
  }

  const group = new THREE.Group();
  group.name = 'lmx_pt02';
  const mat = (hex, rough, metal) => new THREE.MeshStandardMaterial({
    color: hex, roughness: rough, metalness: metal || 0,
  });
  const mats = {
    stone: mat(0xd6d3cb, 0.95),          // [4] light grey walls
    gran: mat(0xc9b8ad, 0.7),            // [1] marble/granite columns
    bronze: mat(0x8a6f45, 0.45, 0.55),   // [2] bronze frames
    gold: mat(0xc9a227, 0.35, 0.6),      // lotus gold
    glass: mat(0x2f3a44, 0.25, 0.3),
  };
  let tris = 0;
  const addGeo = (g, material) => {
    const m = new THREE.Mesh(g, material);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  };
  const emit = (list, material) => {
    for (const [w, h, d, x, y, z] of list) {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      addGeo(g, material);
    }
  };
  emit(stone, mats.stone);
  emit(gran, mats.gran);
  emit(bronze, mats.bronze);
  emit(glass, mats.glass);
  emit(gold, mats.gold);
  for (const g of lotus) addGeo(g, mats.gold);
  const tex = signTexture(THREE);
  if (tex) {
    // [3] bronze-letter sign plane on the stone band, below the central window
    const sm = new THREE.MeshStandardMaterial({
      map: tex, transparent: true, alphaTest: 0.1, roughness: 0.5, metalness: 0.3,
    });
    const pg = new THREE.PlaneGeometry(20.5, 2.2);
    pg.translate(0, 6.75, FZ + 0.62);
    addGeo(pg, sm);
  }
  return { group, tris };
}
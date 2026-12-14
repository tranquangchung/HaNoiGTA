// pho_co/pt08.js — WAVE 22 PT08: Hang Gai / Hang Dao silk & clothing strip.
// Provenance: polylines decoded from assets/osm/streets.json (half-metre delta
// encoding, same math as devtools.js dec()): road#9068 'Phố Hàng Gai' (5 pts,
// 263.1 m) and road#9106 'Phố Hàng Đào' (4 pts, 209.2 m), world metres, sharing
// the junction (-121,-387). © OpenStreetMap contributors — the same data the
// game renders. Strip facts per REF_NOTES_phoco.md §3 (pho_12 ref): OQ streets
// 4-8 m wide, continuous 3-5 m shopfronts, dense horizontal sign bands over
// floors 1-2; street_profiles/hang-gai.js + hang-dao.js: shop kinds lụa / vải /
// khăn / quần áo, awning 0.88, lanterns 0.3, dense facade frontage.
// Props (all abstract, no faces, no real-person likeness, no brands):
//   - wall-mounted striped awnings (3 colour segments + 2 diagonal struts)
//   - hanging silk fabric bolts on rods (1-2 per slot)
//   - dress-form mannequins on low plinths (optional skirt cone)
//   - red/gold paper lanterns on cords
// Placement: sampled every ~6.5 m along each centreline, both sides, lateral
// band hw+[0.35,0.85] (hw = profile roadWidth/2: Gai 2.75, Dao 3.0); the TR01
// onCarriageway guard pushes any ground projection back off the carriageway.
// Junction (-121,-387) excluded within 11 m. Deterministic: mulberry32 seeded
// on street name; no runtime data dependency (coords are literals above).
// Everything merged per street into 2 vertex-colour meshes (static + lanterns):
// each mesh bbox < 250 m so chunkMesh leaves it whole -> +4 draw calls total,
// ~13k tris, no colliders (shoulder band + overhead items; noted in done.txt).
// API: buildPt08(THREE) -> { group, tris, items }
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../../core/00_const.js';
import { onCarriageway } from '../trunk_guard.js'; // TR01: keep props off the carriageway

const JUNCTION = [-121, -387];
const STREETS = [
  // Hàng Gai — the silk street; hw = roadWidth/2 from street_profiles/hang-gai.js
  { id: 'gai', name: 'Phố Hàng Gai', hw: 2.75,
    pts: [[-121, -387], [-172, -391], [-187, -388.5], [-198, -383.5], [-349.5, -278]] },
  // Hàng Đào — fabric/clothing street; hw from street_profiles/hang-dao.js
  { id: 'dao', name: 'Phố Hàng Đào', hw: 3.0,
    pts: [[-121, -387], [-122, -402.5], [-138, -464], [-189.5, -583.5]] },
];

const FABRIC = [0xb03a48, 0xd9a441, 0x2e7d74, 0xb0567a, 0xe8dcc0, 0x4a6fa5, 0x7a9a5a];
const CLOTH = [0xefe9dc, 0xb03a48, 0x39506e, 0x6e8f5a, 0xc9b458, 0x8a5a72];
const AWN = [[0xa83232, 0xe0c060], [0x2e5f8a, 0xd8d2c0], [0x7a5a3a, 0xc9a35f]];
const LANT = [0xc0392b, 0xe0a53a, 0xf0e0b0];
const WOOD = 0x5a4632;

function strSeed(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// flat colour attribute so every part merges under one vertex-colour material
function colored(T, g, hex) {
  const gi = g.index ? g.toNonIndexed() : g;
  const c = new T.Color(hex);
  const n = gi.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  gi.setAttribute('color', new T.Float32BufferAttribute(arr, 3));
  return gi;
}

export function buildPt08(T) {
  const group = new T.Group();
  group.name = 'pt08';
  const matStatic = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  const matLant = new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.6, metalness: 0, emissive: 0x241008, emissiveIntensity: 1,
  });
  const M4 = new T.Matrix4();
  let tris = 0, items = 0;

  // local part -> world: yaw (slot facing) then translate; caller pre-tilts in local space
  const put = (arr, g, hex, yaw, x, y, z) => {
    M4.makeRotationY(yaw);
    M4.setPosition(x, y, z);
    g.applyMatrix4(M4);
    arr.push(colored(T, g, hex));
  };
  const box = (T, w, h, d) => new T.BoxGeometry(w, h, d);

  for (const st of STREETS) {
    const rng = mulberry32((strSeed(st.name) ^ 0x5eed2026) >>> 0);
    const rf = () => rng();
    const rr = (a, b) => a + rf() * (b - a);
    const pick = (a) => a[(rf() * a.length) | 0];
    const stat = [], lant = [];
    const STEP = 6.5;

    for (let s = 0; s < st.pts.length - 1; s++) {
      const ax = st.pts[s][0], az = st.pts[s][1];
      const bx = st.pts[s + 1][0], bz = st.pts[s + 1][1];
      const dx = bx - ax, dz = bz - az;
      const L = Math.hypot(dx, dz) || 1;
      const tx = dx / L, tz = dz / L;       // unit tangent (along street)
      const nx = -tz, nz = tx;              // unit lateral normal
      const n = Math.max(1, Math.round(L / STEP));
      for (let k = 0; k < n; k++) {
        const j = rr(-1.2, 1.2);            // along-street jitter
        const px = ax + dx * ((k + 0.5) / n) + tx * j;
        const pz = az + dz * ((k + 0.5) / n) + tz * j;
        if (Math.hypot(px - JUNCTION[0], pz - JUNCTION[1]) < 11) continue; // corner kept clear
        for (const side of [1, -1]) {
          let lat = st.hw + rr(0.35, 0.85);
          let x = px + nx * side * lat, z = pz + nz * side * lat;
          let guard = 0;
          while (onCarriageway(x, z) && guard < 3) {
            lat += 0.5; guard++;
            x = px + nx * side * lat; z = pz + nz * side * lat;
          }
          if (onCarriageway(x, z) || !isFinite(x + z)) continue;
          // slot frame: local +z faces the road centreline, local x runs along the street
          const yaw = Math.atan2(-nx * side, -nz * side);
          const mx = rr(-0.8, 0.8), mz = rr(-0.1, 0.1); // mannequin offset

          // --- awning: striped tilted panel + two diagonal struts (wall-mounted) ---
          if (rf() < 0.8) {
            const w = rr(2.4, 3.2), d = 1.15, tilt = 0.26;
            const [c1, c2] = pick(AWN);
            for (let i = 0; i < 3; i++) {
              const g = box(T, w / 3 - 0.02, 0.07, d);
              g.rotateX(tilt);
              g.translate(-w / 2 + (i + 0.5) * (w / 3), 2.52, 0);
              put(stat, g, i === 1 ? c2 : c1, yaw, x, 0, z);
            }
            for (const sx of [-1, 1]) {
              const g = box(T, 0.05, 0.05, 1.35);
              g.rotateX(0.49);
              g.translate(sx * (w / 2 - 0.3), 2.65, 0.01);
              put(stat, g, WOOD, yaw, x, 0, z);
            }
            items++;
          }

          // --- hanging silk fabric bolts on rods ---
          if (rf() < 0.78) {
            const cnt = rf() < 0.45 ? 2 : 1;
            for (let i = 0; i < cnt; i++) {
              const fx = cnt === 2 ? (i === 0 ? -0.48 : 0.48) : rr(-0.3, 0.3);
              const fw = rr(0.5, 0.85), fh = rr(1.2, 1.75);
              const rod = box(T, fw + 0.25, 0.05, 0.05);
              rod.translate(fx, 2.38, -0.12);
              put(stat, rod, WOOD, yaw, x, 0, z);
              const pan = box(T, fw, fh, 0.05);
              pan.rotateY(rr(-0.14, 0.14));
              pan.rotateX(rr(-0.05, 0.05));
              pan.translate(fx, 2.35 - fh / 2, -0.1);
              put(stat, pan, pick(FABRIC), yaw, x, 0, z);
              items++;
            }
          }

          // --- abstract dress-form mannequin on a low plinth ---
          if (rf() < 0.26) {
            const c1 = pick(CLOTH);
            const pl = box(T, 0.4, 0.12, 0.4);
            pl.translate(mx, 0.06, mz);
            put(stat, pl, 0x8a8478, yaw, x, 0, z);
            const body = new T.CylinderGeometry(0.13, 0.17, 1.25, 7);
            body.translate(mx, 0.12 + 0.625, mz);
            put(stat, body, c1, yaw, x, 0, z);
            if (rf() < 0.5) {
              const skirt = new T.CylinderGeometry(0.17, 0.34, 0.6, 7);
              skirt.translate(mx, 0.42, mz);
              put(stat, skirt, pick(CLOTH), yaw, x, 0, z);
            }
            const head = new T.SphereGeometry(0.1, 7, 5);
            head.translate(mx, 1.37 + 0.09, mz);
            put(stat, head, 0xd8cbb8, yaw, x, 0, z);
            items++;
          }

          // --- paper lantern on a cord (hangs at ~2.0-2.4 m, clear of heads) ---
          if (rf() < 0.3) {
            const lc = pick(LANT);
            const n2 = rf() < 0.3 ? 2 : 1;
            for (let i = 0; i < n2; i++) {
              const lx = rr(-1.1, 1.1), lz = rr(0.15, 0.45);
              const cord = box(T, 0.025, 0.3, 0.025);
              cord.translate(lx, 2.4, lz);
              put(lant, cord, 0x3a2a1a, yaw, x, 0, z);
              const body = new T.CylinderGeometry(0.14, 0.14, 0.2, 6);
              body.translate(lx, 2.1, lz);
              put(lant, body, lc, yaw, x, 0, z);
              for (const cy of [2.215, 1.985]) {
                const cap = new T.CylinderGeometry(0.06, 0.06, 0.035, 6);
                cap.translate(lx, cy, lz);
                put(lant, cap, 0x6a3a20, yaw, x, 0, z);
              }
              items++;
            }
          }
        }
      }
    }

    for (const [arr, mat, nm] of [[stat, matStatic, 'static'], [lant, matLant, 'lanterns']]) {
      if (!arr.length) continue;
      const geo = mergeGeometries(arr, false);
      for (const g of arr) g.dispose();
      const mesh = new T.Mesh(geo, mat);
      mesh.name = 'pt08-' + st.id + '-' + nm;
      group.add(mesh);
      tris += geo.attributes.position.count / 3;
    }
  }
  group.userData.items = items;
  group.userData.tris = tris;
  return { group, tris, items };
}
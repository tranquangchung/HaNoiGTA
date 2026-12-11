// osm/water_surface.js — QA 1.7 item 4: a STATIC water sheet that does not
// depend on tile streaming. Two complaints it answers (generations/MAP_QA.md):
//   #4  "Sông hồ không nhận diện được là nước": mid-Long-Bien the river vanishes
//       because river water lives inside streamed tiles (index.js pushRing waterA,
//       y 0.02) — unload the tile and the river is gone while the minimap still
//       draws it. And the lake seen from the Thanh Niên view (Hồ Tây) reads
//       brighter than the night sky (jadeOverlay has no day/night response).
// Scope: every 'river' ring inside the world bounds + the Hồ Tây ring ONLY.
// Hồ Gươm's surface belongs to W3 (scenery.js jadeOverlay / lakeside.js) — this
// module never emits it, and the jade sheet under Hồ Tây stays untouched; the
// static mesh sits above it (y 0.085 vs 0.06) and hides it with a tinted surface.
//
// Day/night + waves without an update() hook: two uniforms (uTime, uNight) are
// refreshed in mesh.onBeforeRender — uNight is derived from
// scene.environmentIntensity, which main.js writes every frame as
// 0.55 - 0.44 * night (addons/gfx.js may scale it; the clamp absorbs that).
// Shader injection follows the proven wetShader pattern in 20_city.js.
//
// Triangles: ~3.9k flat (8 river rings in bounds ≈ 3.2k + Hồ Tây ≈ 0.7k).

// hex -> linear rgb triple (vertex colours are linear, same as index.js tintCol)
const lin = (hex) => [hex >> 16, hex >> 8, hex].map((x) => Math.pow((x & 255) / 255, 2.2));
const RIVER_COL = lin(0x9a7a58); // silt-brown, matches index.js WATER_COL.river
const LAKE_COL = lin(0x3f5f3c); // Hồ Tây green, matches scenery.js C.water

function ringBB(r) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  return [x0, x1, z0, z1];
}
function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  return Math.abs(a / 2);
}

// rivers touching the playable world (+200 m margin): the whole Sông Hồng
// system, however OSM split it into ways. Far-off fragments stay out (tris).
function riverRings(nav, wb) {
  const m = 200, out = [];
  for (const w of (nav && nav.water) || []) {
    if (w.kind !== 'river' || !w.ring || w.ring.length < 4) continue;
    const [x0, x1, z0, z1] = ringBB(w.ring);
    if (x1 < wb.x0 - m || x0 > wb.x1 + m || z1 < wb.z0 - m || z0 > wb.z1 + m) continue;
    out.push(w.ring);
  }
  return out;
}

// Hồ Tây, same picker as scenery.js westRing(): biggest lake ≥200k m², bbox
// ≤6 km, centroid far west/north — deliberately NOT an import, so W3 can move
// their helper without breaking the static sheet. Hoan Kiem is never picked:
// its ring sits at centroid ≈(-12,-206), inside the cx>-1200 exclusion.
function hoTayRing(nav) {
  let best = null, ba = 0;
  for (const w of (nav && nav.water) || []) {
    const r = w.ring;
    if (!r || r.length < 8) continue;
    const a = ringArea(r);
    if (a < 200000 || a <= ba) continue;
    const [x0, x1, z0, z1] = ringBB(r);
    if (x1 - x0 > 6000 || z1 - z0 > 6000) continue;
    let cx = 0, cz = 0;
    for (const p of r) { cx += p[0]; cz += p[1]; }
    cx /= r.length; cz /= r.length;
    if (cx > -1200 || cz > -1000) continue;
    ba = a; best = r;
  }
  return best;
}

export function buildWaterSurface(THREE, nav, wb) {
  const rings = riverRings(nav, wb).map((r) => ({ r, col: RIVER_COL }));
  const lake = hoTayRing(nav);
  if (lake) rings.push({ r: lake, col: LAKE_COL });
  if (!rings.length) return null;

  // one merged flat geometry; winding flipped like index.js pushRing so the
  // DoubleSide backface flip keeps the sheet lit from above
  const A = { pos: [], nrm: [], col: [], idx: [] };
  for (const { r, col } of rings) {
    let tris;
    try { tris = THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(p[0], p[1])), []); }
    catch (e) { continue; } // self-intersecting ring: skip, tiles still draw it
    const base = A.pos.length / 3;
    for (const p of r) { A.pos.push(p[0], 0, p[1]); A.nrm.push(0, 1, 0); A.col.push(col[0], col[1], col[2]); }
    for (const t of tris) A.idx.push(base + t[0], base + t[2], base + t[1]);
  }
  if (!A.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(A.nrm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.col, 3));
  g.setIndex(A.idx);
  g.computeBoundingSphere();

  const uTime = { value: 0 }, uNight = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.22, metalness: 0.05, side: THREE.DoubleSide,
    envMapIntensity: 0.5,
    // above the jade sheet (0.06, polygonOffset -2): keep the depth race won
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  mat.customProgramCacheKey = () => 'osm-water-static';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.uNight = uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uNight; varying vec3 vWPos;
        // four crossing sine trains: light wave noise, world-space so the
        // sheet is seamless across rings and tiles
        float wvH(vec2 q, float t) {
          return 0.55 * sin(q.x * 0.21 + t * 1.35)
               + 0.40 * sin(q.y * 0.17 - t * 1.05)
               + 0.30 * sin((q.x + q.y) * 0.115 + t * 0.75)
               + 0.18 * sin((q.x - q.y * 1.7) * 0.31 - t * 1.9);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // night: darker than the sky (QA #4) and shifted to moon-blue
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.22, 0.27, 0.38), uNight);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= mix(1.0, 0.55, uNight); // glassier at night: moon/sky glints`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        {
          float t = uTime;
          vec2 q = vWPos.xz;
          float h = wvH(q, t);
          float e = 0.5;
          float hx = wvH(q + vec2(e, 0.0), t);
          float hz = wvH(q + vec2(0.0, e), t);
          vec3 wn = normalize(vec3(-(hx - h) * 0.9, 1.0, -(hz - h) * 0.9));
          normal = normalize(mix(normal, wn, 0.8));
        }`);
  };

  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'osm-water-static';
  mesh.position.y = 0.085; // tile water 0.02 < this < bridge decks; > jade 0.06
  mesh.renderOrder = 2; // after the jade overlay (1): the depth test decides
  mesh.userData.noCast = true;
  mesh.onBeforeRender = (renderer, scene) => {
    uTime.value = performance.now() * 0.001;
    // main.js: environmentIntensity = 0.55 - 0.44 * night (gfx.js may scale it
    // by ≤1.1 and fade it in over ~1.2 s: the clamp keeps that harmless)
    const ei = scene && typeof scene.environmentIntensity === 'number' ? scene.environmentIntensity : 0.55;
    uNight.value = Math.min(1, Math.max(0, (0.55 - ei) / 0.44));
  };
  return mesh;
}
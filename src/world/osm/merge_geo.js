// merge_geo.js — HF05 (WAVE 15): tiny dependency-free geometry merge helper.
// Concatenates per-part geometries with their world transforms baked in
// (non-indexed position/normal/color) so a tile's static dressing costs ONE
// draw call per material instead of one per template group. Manual concat
// follows house_kit_build.js bakeFor's precedent: no BufferGeometryUtils
// import, so node smoke tests stay dependency-free.
//
// Colour fidelity: three.js multiplies a geometry's color attribute by
// instanceColor when both are present (vColor = colorAttr * instanceColor).
// parts[].colorHex reproduces that product exactly — setColorAt stores
// Color.setHex(hex) components, so the same conversion is applied here.
//
// parts: [{ geo: BufferGeometry, m?: Matrix4|null, colorHex?: number|null }]
// Returns a new non-indexed BufferGeometry (position/normal/color) with a
// computed bounding sphere. Inputs are never mutated.
export function mergeTransformed(THREE, parts) {
  const c = new THREE.Color();
  const prepared = [];
  let vc = 0;
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.m) g.applyMatrix4(p.m);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
    }
    prepared.push({ g, colorHex: p.colorHex });
    vc += g.getAttribute('position').count;
  }
  const pos = new Float32Array(vc * 3);
  const nor = new Float32Array(vc * 3);
  const col = new Float32Array(vc * 3);
  let o = 0;
  for (const { g, colorHex } of prepared) {
    const n = g.getAttribute('position').count;
    pos.set(g.getAttribute('position').array.subarray(0, n * 3), o * 3);
    nor.set(g.getAttribute('normal').array.subarray(0, n * 3), o * 3);
    const ca = g.getAttribute('color');
    if (ca && colorHex !== null && colorHex !== undefined) {
      // geometry color × instance color (three's instancing multiply)
      c.setHex(colorHex);
      const cA = ca.array;
      for (let i = 0; i < n; i++) {
        col[(o + i) * 3] = cA[i * 3] * c.r;
        col[(o + i) * 3 + 1] = cA[i * 3 + 1] * c.g;
        col[(o + i) * 3 + 2] = cA[i * 3 + 2] * c.b;
      }
    } else if (ca) {
      col.set(ca.array.subarray(0, n * 3), o * 3);
    } else if (colorHex !== null && colorHex !== undefined) {
      c.setHex(colorHex);
      for (let i = 0; i < n; i++) {
        col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b;
      }
    } else {
      for (let i = 0; i < n * 3; i++) col[o * 3 + i] = 1;
    }
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
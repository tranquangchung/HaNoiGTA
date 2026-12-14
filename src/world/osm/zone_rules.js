// zone_rules.js — connects the per-zone styling modules to the zoning engine.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { registerHandler, makeTileIndex } from './zones.js';
import { stateDecision, buildStateGeometry, inLang } from './zone_state.js';
// REL11: mixed indexed/non-indexed parts made mergeGeometries() fail (choi_thu JS_ERRORS).
const sameIndex = (gs) => (gs.some((q) => q.index) && gs.some((q) => !q.index) ? gs.map((q) => (q.index ? q.toNonIndexed() : q)) : gs);

const GENERIC = { blk: 1, house: 1, yes: 1, detached: 1, terrace: 1, residential: 1 };
const bbox = (r) => {
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const p of r) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
  return [x0, z0, x1, z1];
};
const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };

// State zones: no vacant-lot houses, no alley fills, no shop signs.
registerHandler('state', { skipLot: () => true, skipSeg: () => true });

// Old apartment estates: long footprints become 4-5 storey slabs; small houses stay.
registerHandler('ktt', {
  style(b) {
    if (!GENERIC[b.kind || 'blk']) return null;
    const [x0, z0, x1, z1] = bbox(b.ring);
    if (area(b.ring) < 220 || Math.min(x1 - x0, z1 - z0) < 8) return null;
    b.levels = Math.min(5, Math.max(4, b.levels || 4)); b.h = b.levels * 3.2;
    return 'soviet';
  },
});

// West Lake peninsula: roomy plots become garden villas, dense alleys stay as they are.
registerHandler('lake_villa', {
  style(b) { const a = area(b.ring); return GENERIC[b.kind || 'blk'] && a > 110 && a < 900 ? 'villa' : null; },
});

let mat = null;
/** State zones: replaces tube houses with low yellow offices, villas and lawns (one mesh per tile). */
export function* zoneStatePass(THREE, group, meshes, bData, colliders) { // [F8-slice2] generator: yield per pick
  const list = bData.buildings || [], keep = [], geos = [], picks = [];
  for (const b of list) {
    const d = stateDecision(b);
    if (!d || d.action === 'keep') { keep.push(b); continue; }
    if (d.action === 'drop') continue;
    if (d.action === 'restyle' && area(b.ring) < 90) d.action = 'lawn'; // a tube-house plot: garden instead
    picks.push([b, d]);
  }
  if (!picks.length) return;
  bData.buildings = keep;
  const idx = makeTileIndex(bData);
  const boxes = list.filter((b) => b.ring && b.ring.length > 2).map((b) => [b, bbox(b.ring)]);
  for (const [b, d] of picks) {
    const [x0, z0, x1, z1] = bbox(b.ring), m = 2;
    const clear = !boxes.some(([o, q]) => o !== b && q[0] < x1 + m && q[2] > x0 - m && q[1] < z1 + m && q[3] > z0 - m)
      && ![[x0 - m, z0 - m], [x1 + m, z0 - m], [x0 - m, z1 + m], [x1 + m, z1 + m], [(x0 + x1) / 2, z0 - m], [(x0 + x1) / 2, z1 + m], [x0 - m, (z0 + z1) / 2], [x1 + m, (z0 + z1) / 2]].some(([x, z]) => idx.onRoad(x, z));
    d.bare = !clear; // no garden wall or trees into a neighbour or a street
    const g = buildStateGeometry(THREE, b, d);
    if (!g) continue;
    geos.push(g);
    if (d.action === 'restyle' && colliders && colliders.add) colliders.add([x0 + 0.3, 0, z0 + 0.3], [x1 - 0.3, d.levels * 3.2, z1 - 0.3], b.ring);
    yield 0; // [F8-slice2] sau buildStateGeometry cua moi pick
  }
  const g = geos.length ? mergeGeometries(sameIndex(geos), false) : null;
  geos.forEach((q) => q.dispose());
  if (!g) return;
  if (!mat) mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const me = new THREE.Mesh(g, mat);
  me.name = 'zone-state'; me.castShadow = me.receiveShadow = true;
  group.add(me); meshes.push(me);
}
export { inLang };

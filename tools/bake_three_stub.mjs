// bake_three_stub.mjs — stand-in for 'three/addons/utils/BufferGeometryUtils.js'
// (and bare 'three') while baking offline. The bake path only runs segWays /
// chordsOf / placeItems — geos() is never called, so mergeGeometries just has
// to exist as an importable name. parkedScooter (parked.js) imports the same
// name and is likewise never invoked offline.
export function mergeGeometries() {
  throw new Error('stub: mergeGeometries is not available in the offline bake path');
}
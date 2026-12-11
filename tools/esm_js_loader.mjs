// esm_js_loader.mjs — Node-16 loader hook for the I06 bake tool.
// The game's src/world/osm/*.js modules are ESM but this box's node treats
// .js as CJS (no root package.json type:module). This loader (a) marks every
// .js under src/world/osm/ as ESM and (b) redirects 'three' / 'three/addons/*'
// imports to bake_three_stub.mjs (the bake path never builds geometry).
// Usage:
//   node --experimental-loader ./tools/esm_js_loader.mjs ./tools/bake_decor_tiles.mjs [ROOT]
import fs from 'fs';

const STUB = new URL('./bake_three_stub.mjs', import.meta.url).href;

export function resolve(spec, ctx, next) {
  if (spec === 'three' || spec.startsWith('three/')) return { url: STUB, shortCircuit: true };
  return next(spec, ctx);
}

export async function load(url, ctx, next) {
  if (url.endsWith('.js') && url.includes('/src/world/osm/')) {
    return { format: 'module', source: await fs.promises.readFile(new URL(url), 'utf8'), shortCircuit: true };
  }
  return next(url, ctx);
}
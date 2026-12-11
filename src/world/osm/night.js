// night.js — materials that must glow after dark (lamp globes).
// gfx.js drives the osm layer's nightU.winNight from dayT + rain every frame
// (this layer is ctx.city in main.js); osm/index.js update() feeds the value
// through driveNight(). Keeping the list here means new glowing props only
// have to register their material, wherever they are built (lakeside.js,
// lamps.js, ...).
export const nightGlobes = [];

export function driveNight(winNight) {
  const k = 0.04 + winNight * 1.65;
  for (const m of nightGlobes) if (m.emissiveIntensity !== k) m.emissiveIntensity = k;
}

// E05: register a glowing material. dispose() empties nightGlobes on layer
// unload, while module-cached materials (decor/shopfront/bake) survive — so
// callers must re-register at BUILD time; indexOf keeps re-registration cheap.
export function registerGlobe(m) {
  if (m && nightGlobes.indexOf(m) < 0) nightGlobes.push(m);
}
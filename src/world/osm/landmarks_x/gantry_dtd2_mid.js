// landmarks_x/gantry_dtd2_mid.js — L18 (fp2, WAVE 5): Noi Bai-style overhead road-sign
// gantry on Đường Vành đai 2 đoạn giữa. Placement from assets/osm/streets.json centreline at the
// noted distance along the way, leg offset 13.5 m to the right kerb; ry = road
// heading so the truss spans the carriageway (+X local) and panels face
// oncoming traffic. Shared structure: ring_gantry_lib.js (library, NOT in
// ENTRIES). Collider = near-leg base only, colH 0 (never blocks the road).
import { gantryBuild } from './ring_gantry_lib.js';

export const META = {
  id: 'gantry_dtd2_mid', name: 'Cổng biển báo Vành đai 2 (giữa)',
  x: -4818.8, z: -1531.7, ry: 0.1074,
  width: 2.4, depth: 2.4, height: 7.2, colH: 0,
};

export function build(THREE, o) {
  return gantryBuild(THREE, {
    span: 30,
    panels: [
      { x: 11.5, lines: [{ t: 'Cầu Thăng Long 2 km', size: 38 }] },
      { x: 21.5, lines: [{ t: 'Đường Vành đai 3', size: 38 }] },
    ],
  });
}

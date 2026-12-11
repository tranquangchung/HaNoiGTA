// landmarks_x/gantry_dtd1_east.js — L18 (fp2, WAVE 5): Noi Bai-style overhead road-sign
// gantry on Đường Vành đai 1 phía đông. Placement from assets/osm/streets.json centreline at the
// noted distance along the way, leg offset 13.5 m to the right kerb; ry = road
// heading so the truss spans the carriageway (+X local) and panels face
// oncoming traffic. Shared structure: ring_gantry_lib.js (library, NOT in
// ENTRIES). Collider = near-leg base only, colH 0 (never blocks the road).
import { gantryBuild } from './ring_gantry_lib.js';

export const META = {
  id: 'gantry_dtd1_east', name: 'Cổng biển báo Vành đai 1 (đông)',
  x: -3074.0, z: 746.1, ry: -1.9789,
  width: 2.4, depth: 2.4, height: 7.2, colH: 0,
};

export function build(THREE, o) {
  return gantryBuild(THREE, {
    span: 30,
    panels: [
      { x: 11.5, lines: [{ t: 'TP Hà Nội 7 km', size: 38 }] },
      { x: 21.5, lines: [{ t: 'Cầu Chương Dương 2 km', size: 38 }] },
    ],
  });
}

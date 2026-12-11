// landmarks_x/gantry_buoi_ring.js — L18 (fp2, WAVE 5): Noi Bai-style overhead road-sign
// gantry on vòng Xoay Bưởi - Vành Đai 2. Placement from assets/osm/streets.json centreline at the
// noted distance along the way, leg offset 13.5 m to the right kerb; ry = road
// heading so the truss spans the carriageway (+X local) and panels face
// oncoming traffic. Shared structure: ring_gantry_lib.js (library, NOT in
// ENTRIES). Collider = near-leg base only, colH 0 (never blocks the road).
import { gantryBuild } from './ring_gantry_lib.js';

export const META = {
  id: 'gantry_buoi_ring', name: 'Cổng biển báo vòng xoay Bưởi - Vành đai 2',
  x: -4810.0, z: -1930.0, ry: 3.1416,
  width: 2.4, depth: 2.4, height: 7.2, colH: 0,
};

export function build(THREE, o) {
  return gantryBuild(THREE, {
    span: 30,
    panels: [
      { x: 11.5, lines: [{ t: 'Trung tâm Hà Nội 4 km', size: 38 }] },
      { x: 21.5, lines: [{ t: 'Cầu Thăng Long 2 km', size: 38 }] },
    ],
  });
}

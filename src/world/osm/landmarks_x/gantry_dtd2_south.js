// landmarks_x/gantry_dtd2_south.js — L18 (fp2, WAVE 5): Noi Bai-style overhead road-sign
// gantry on Đường Vành đai 2 đầu phía nam. Placement from assets/osm/streets.json centreline at the
// noted distance along the way, leg offset 13.5 m to the right kerb; ry = road
// heading so the truss spans the carriageway (+X local) and panels face
// oncoming traffic. Shared structure: ring_gantry_lib.js (library, NOT in
// ENTRIES). Collider = near-leg base only, colH 0 (never blocks the road).
import { gantryBuild } from './ring_gantry_lib.js';

export const META = {
  id: 'gantry_dtd2_south', name: 'Cổng biển báo Vành đai 2 (miền Nam)',
  x: -4940.9, z: -2161.9, ry: -2.8284,
  width: 2.4, depth: 2.4, height: 7.2, colH: 0,
};

export function build(THREE, o) {
  return gantryBuild(THREE, {
    span: 30,
    panels: [
      { x: 11.5, lines: [{ t: 'Sân bay Nội Bài 14 km', size: 38 }] },
      { x: 21.5, lines: [{ t: 'Cầu Nhật Tân 3 km', size: 38 }] },
    ],
  });
}

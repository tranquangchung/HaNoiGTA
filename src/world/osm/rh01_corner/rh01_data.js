// rh01_data.js — RH01 [WAVE 55] kite & lacquer corner data, baked by
// gen_rh01.mjs from the game OSM extract (assets/osm tile pois + building
// rings + streets.json roads[] decoded per minimap.js dec()). Names are
// VERBATIM from the extract. Do not hand-edit; regenerate with the script.
// SIGNS: n name, k palette L=lacquer/silk K=kite T=tea A=art, m f=facade
// s=free-standing, x/z pos, ry = atan2(nx,nz) board facing. SHOPS/JPROPS:
// [x, z, ux, uz, nx, nz, cat] cat 0=lacquer 1=silk 2=kite 3=embroidery.
export const SIGNS = [
{ n: "Cửa Hàng Khải Silk", k: 'L', m: 's', x: -329.2, z: -281.1, ry: 0.608 },
{ n: "Cửa Hàng Kenly Silk", k: 'L', m: 'f', x: -326.79, z: -309.59, ry: 0.885 },
{ n: "Sen", k: 'L', m: 's', x: -323, z: -285, ry: 0.608 },
{ n: "Binh Embroidery", k: 'L', m: 'f', x: -231.97, z: -279.27, ry: -2.678 },
{ n: "Tanmy Design", k: 'A', m: 'f', x: -223.4, z: -350.02, ry: 1.39 },
{ n: "Phòng Trưng Bày Green Palm", k: 'A', m: 'f', x: -202.3, z: -396.68, ry: -0.111 },
{ n: "Ha Giang Majestic Tours", k: 'K', m: 'f', x: -526.63, z: -572.77, ry: 0.423 },
{ n: "nhật linh", k: 'K', m: 'f', x: -561.27, z: -532.91, ry: -1.024 },
{ n: "Chè Lộc Tài", k: 'T', m: 'f', x: -596.85, z: -385.72, ry: -1.433 },
];
export const SHOPS = [
[-326.79, -309.59, -0.759, 0.651, 0.774, 0.633, 1], // Cửa Hàng Kenly Silk (gai)
[-231.97, -279.27, 0.877, -0.48, -0.447, -0.895, 3], // Binh Embroidery (gai)
[-223.4, -350.02, 0.587, 0.81, 0.984, 0.18, 1], // Tanmy Design (gai)
[-202.3, -396.68, -0.333, -0.943, -0.111, 0.994, 3], // Phòng Trưng Bày Green Palm (gai)
[-526.63, -572.77, -0.063, -0.998, 0.411, 0.912, 2], // Ha Giang Majestic Tours (dieu)
[-561.27, -532.91, 0.081, 0.997, -0.854, 0.52, 2], // nhật linh (dieu)
[-596.85, -385.72, 0.993, 0.119, -0.991, 0.137, 2], // Chè Lộc Tài (dieu)
];
export const JPROPS = [
[-159.1, -331.4, 0.986, -0.164, -0.957, -0.29, 2], // junction kite stand, no name
[-177.6, -314.25, 0.86, -0.511, -0.487, -0.873, 0], // junction lacquer table, no name
];

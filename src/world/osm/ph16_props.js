// ph16_props.js — PH16 (WAVE 9) props for Phố Đinh Lễ + Phố Nguyễn Xí (bookshops).
// book_stall: low wooden book stall — shelf board + 4 legs + stacks of books on top
// book_pile:  ground stack of books/magazines (two tiers, one book askew on top)
// Both ground kinds, fixed palette — deliberately NOT in decor.js TINT.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WOOD = 0x6b4a2f, WOOD2 = 0x8a6a3c, WOOD3 = 0x5a3d26;   // stall woods
const PAPER = 0xe8e4d8;                                      // page blocks
const BOOK = [0xc0392b, 0x2f6ea5, 0x27ae60, 0xf0b429, 0x8e5a2e, 0xa83246]; // spines

export function buildPh16Props(THREE) {
  const B = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const t = (g, hex) => { // bake a flat vertex colour so material vertexColors shows it
    const c = new THREE.Color(hex), k = g.attributes.position.count, col = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const m = (parts) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  const book = (w, h, d, x, y, z, i, yaw = 0) => {
    const g = B(w, h, d);
    if (yaw) g.rotateY(yaw);
    return t(g.translate(x, y, z), BOOK[i % BOOK.length]);
  };

  // --- book_stall: ~1.15 x 0.62 m top at 0.72 m, lower shelf, 8 books on top ---
  const top = [];
  for (let i = 0; i < 4; i++) top.push(book(0.30, 0.035, 0.22, -0.35 + (i % 2) * 0.02, 0.765 + i * 0.04, 0, i));
  for (let i = 0; i < 3; i++) top.push(book(0.26, 0.035, 0.20, 0.30, 0.765 + i * 0.04, 0.02, i + 2));
  top.push(book(0.34, 0.02, 0.24, 0.0, 0.757, 0.16, 5, 0.12)); // face-out display copy
  const book_stall = m([
    t(B(1.15, 0.05, 0.62, 0, 0.72, 0), WOOD2),               // top
    t(B(1.05, 0.04, 0.55, 0, 0.18, 0), WOOD3),               // lower shelf
    t(B(0.05, 0.70, 0.05, -0.52, 0.35, -0.26), WOOD),        // 4 legs
    t(B(0.05, 0.70, 0.05, 0.52, 0.35, -0.26), WOOD),
    t(B(0.05, 0.70, 0.05, -0.52, 0.35, 0.26), WOOD),
    t(B(0.05, 0.70, 0.05, 0.52, 0.35, 0.26), WOOD),
    ...top,
  ]);

  // --- book_pile: ground stack, 3+3 books, top one askew ---
  const pile = [];
  for (let i = 0; i < 3; i++) pile.push(book(0.42, 0.05, 0.30, 0, 0.03 + i * 0.055, 0, i + 1));
  for (let i = 0; i < 2; i++) pile.push(book(0.38, 0.05, 0.27, 0.03, 0.20 + i * 0.055, -0.01, i + 3));
  pile.push(book(0.36, 0.045, 0.26, 0.02, 0.325, 0.01, 5, 0.3)); // askew top
  const book_pile = m(pile);

  return { book_stall, book_pile };
}
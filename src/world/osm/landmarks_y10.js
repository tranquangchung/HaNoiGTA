// Y10 (WAVE 7): forecourts for the three French-colonial landmarks modelled
// in landmarks.js / landmarks2.js - Nhà hát Lớn (opera), the Metropole and
// Bảo tàng Lịch sử. The cu/ stock shots show bare ground / lawn strips where
// the real places read as paved forecourts: granite apron in two tones, a
// street-side curb, hedge rows with flower beds, a central path and corner
// trees. Geometry is added straight into the caller's vertex-coloured bucket
// S, so the whole patch costs +0 draw calls (~1.2k tris over 3 forecourts).
// Deterministic (no rng) so rebuilds stay bit-identical like the rest of the
// osm icon layer. fr comes from landmarks.js frame(): {x, z, ry, W, D, fx, fz}
// with ry = atan2(fx, fz), i.e. local +z is the facade front direction.

const FC = {
  pave: 0xb0aa9c, paveB: 0x9f998c, curb: 0x77726a, path: 0xcac4b4,
  hedge: 0x4f8a3c, hedgeDk: 0x3f7a35, flower: 0xb02a1e, flowerB: 0xd9a441,
  trunk: 0x5a4330, leaf: 0x4f8a3c,
};

function fbox(T, w, h, d, x, y, z) {
  const g = new T.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  return g;
}

export function y10Forecourt(S, T, fr) {
  const gs = [];
  const put = (g, hex) => gs.push([g, hex]);
  const D2 = fr.D / 2;
  // granite apron in two tones + street curb + central path strip
  put(fbox(T, fr.W + 10, 0.12, 6.5, 0, 0, D2 + 3.75), FC.pave);
  put(fbox(T, fr.W + 10, 0.12, 6.5, 0, 0, D2 + 10.25), FC.paveB);
  put(fbox(T, fr.W + 10.4, 0.18, 0.35, 0, 0, D2 + 13.7), FC.curb);
  put(fbox(T, 4, 0.14, 13.5, 0, 0, D2 + 7), FC.path);
  // hedge rows flanking the path, dark skirt under, flower beds at the ends
  for (const s of [-1, 1]) {
    const hx = s * (fr.W * 0.3);
    put(fbox(T, fr.W * 0.26 + 0.16, 0.25, 1.06, hx, 0, D2 + 4.2), FC.hedgeDk);
    put(fbox(T, fr.W * 0.26, 0.55, 0.9, hx, 0, D2 + 4.2), FC.hedge);
    put(fbox(T, 1.0, 0.24, 1.0, hx + s * (fr.W * 0.13 + 1.1), 0, D2 + 4.2), FC.flower);
    put(fbox(T, 1.0, 0.24, 1.0, hx - s * (fr.W * 0.13 + 1.1), 0, D2 + 9.6), FC.flowerB);
  }
  // corner trees (trunk + three blobs), same recipe as landmarks.js tree()
  for (const sx of [-1, 1]) for (const tz of [D2 + 3.2, D2 + 11.5]) {
    const x = sx * (fr.W / 2 + 3.2);
    const t = new T.CylinderGeometry(0.28, 0.5, 4.4, 6);
    t.translate(x, 2.6, tz); put(t, FC.trunk);
    for (const [dx, dy, dz, r] of [[0, 5.4, 0, 2.6], [1.6, 4.6, 0.9, 1.9], [-1.5, 4.8, -0.9, 2.0]]) {
      const g = new T.IcosahedronGeometry(r, 1);
      g.scale(1.15, 0.85, 1.15);
      g.translate(x + dx, 0.6 + dy, tz + dz); put(g, FC.leaf);
    }
  }
  // local -> world: rotate about Y by fr.ry (local +z -> facade front), drop
  for (const [g, hex] of gs) {
    g.rotateY(fr.ry);
    g.translate(fr.x, 0, fr.z);
    S.add(g, hex);
    g.dispose();
  }
  return gs.length;
}
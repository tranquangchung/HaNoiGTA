// Y12 (WAVE 7): grounds for Tháp nước Hàng Đậu (thapNuoc, landmarks.js).
// The cu/ct-23 shots show the bare brick tower standing straight on the
// sidewalk/asphalt with no plot: no fence, no lawn, no plaza edge. The real
// tower sits on a small walled garden plot. This adds that plot around the
// tower footprint: round granite plaza + inlay band, low brick post-and-rail
// fence with four gate gaps (N/S/E/W), four lawn quadrants split by crossing
// paths, and four corner trees on the diagonals. Geometry merges into the
// caller's vertex-coloured bucket S => +0 draw calls (~1.3k tris).
// Deterministic (no rng). (cx, cz) = tower centre, R = tower radius.

const G12 = {
  pave: 0xb0aa9c, paveB: 0x9f998c, curb: 0x77726a, path: 0xcac4b4,
  brick: 0x94503a, brickDk: 0x7d4433, lawn: 0x4f8a3c, lawnDk: 0x3f7a35,
  trunk: 0x4a3828, leaf: 0x4f8a3c, leafDk: 0x3f7331, leafLt: 0x5d9a46,
};

function y12Grounds(S, T, cx, cz, R) {
  const gs = [];
  const put = (g, hex) => gs.push([g, hex]);
  const disc = (r, h, y, hex, seg) => {
    const g = new T.CylinderGeometry(r, r, h, seg || 28, 1, false);
    g.translate(0, y + h / 2, 0);
    put(g, hex);
  };
  const box = (w, h, d, x, y, z, hex, ry) => {
    const g = new T.BoxGeometry(w, h, d);
    g.translate(x, y + h / 2, z);
    if (ry) g.rotateY(ry);
    put(g, hex);
  };
  // plaza: outer granite disc + lighter inlay band + tower plinth
  disc(R + 7.0, 0.12, 0, G12.pave);
  disc(R + 4.0, 0.16, 0, G12.paveB);
  disc(R + 1.0, 0.45, 0, G12.curb);
  // brick fence: 20 post slots on r=R+6.3, gates at 0/90/180/270 deg (skip k%5==0)
  const rf = R + 6.3, posts = [];
  for (let k = 0; k < 20; k++) {
    if (k % 5 === 0) { posts.push(null); continue; }
    const a = k * Math.PI / 10;
    posts.push([Math.sin(a) * rf, Math.cos(a) * rf]);
    box(0.16, 1.05, 0.16, Math.sin(a) * rf, 0, Math.cos(a) * rf, G12.brick);
    box(0.24, 0.1, 0.24, Math.sin(a) * rf, 1.05, Math.cos(a) * rf, G12.brickDk);
  }
  for (let k = 0; k < 20; k++) {
    const a = posts[k], b = posts[(k + 1) % 20];
    if (!a || !b) continue;
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    box(L, 0.07, 0.05, mx, 0.78, mz, G12.brickDk, Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2);
    box(L, 0.07, 0.05, mx, 0.42, mz, G12.brickDk, Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI / 2);
  }
  // lawn quadrants (solid sectors, N/E/S/W paths left open) + 4 path spokes
  for (let k = 0; k < 4; k++) {
    const g = new T.CylinderGeometry(R + 3.2, R + 3.2, 0.18, 10, 1, false,
      k * Math.PI / 2 + 0.28, Math.PI / 2 - 0.56);
    g.translate(0, 0.09, 0);
    put(g, G12.lawn);
    const a = k * Math.PI / 2 + Math.PI / 4; // diagonal flower box on the lawn
    box(0.9, 0.22, 0.9, Math.sin(a) * (R + 2.2), 0.18, Math.cos(a) * (R + 2.2),
      k % 2 ? 0xb02a1e : 0xd9a441);
  }
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    box(3.0, 0.14, 5.3, Math.sin(a) * (R + 3.85), 0, Math.cos(a) * (R + 3.85), G12.path, a);
  }
  // PW07 SUA4: rope barrier around the tower foot (dây phân cách như thực
  // tế), just outside the plinth and clear of the diagonal flower boxes.
  const rr = R + 1.6, np = 16, tops = [];
  for (let k = 0; k < np; k++) {
    const a = k * 2 * Math.PI / np;
    const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
    const post = new T.CylinderGeometry(0.05, 0.07, 0.9, 6);
    post.translate(x, 0.45, z); put(post, 0x3c3f42);
    const cap = new T.SphereGeometry(0.08, 6, 5);
    cap.translate(x, 0.92, z); put(cap, 0x4a4e52);
    tops.push([x, 0.82, z]);
  }
  for (let k = 0; k < np; k++) {
    const [x1, y1, z1] = tops[k], [x2, , z2] = tops[(k + 1) % np];
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(x1, y1, z1),
      new T.Vector3((x1 + x2) / 2, y1 - 0.22, (z1 + z2) / 2),
      new T.Vector3(x2, y1, z2),
    ]);
    put(new T.TubeGeometry(curve, 8, 0.03, 4), 0x8a8578);
  }
  // corner trees on the diagonals, just inside the fence — PW07 SUA4: fuller,
  // irregular 3-tone canopies (detail-1 icosahedra) instead of 3 stiff blocks
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, rt = R + 5.0;
    const x = Math.sin(a) * rt, z = Math.cos(a) * rt;
    const t = new T.CylinderGeometry(0.22, 0.42, 4.2, 7);
    t.translate(x, 2.5, z); put(t, G12.trunk);
    for (const [dx, dy, dz, r, hex] of [
      [0, 5.1, 0, 2.3, G12.leaf], [1.5, 4.3, 0.9, 1.7, G12.leafDk], [-1.4, 4.5, -0.9, 1.8, G12.leaf],
      [0.7, 5.9, -1.1, 1.4, G12.leafLt], [-0.9, 5.5, 1.2, 1.5, G12.leafDk], [0.1, 4.1, 1.7, 1.2, G12.leafLt],
    ]) {
      const g = new T.IcosahedronGeometry(r, 1);
      g.scale(1.12, 0.82, 1.12);
      g.translate(x + dx, 0.5 + dy, z + dz); put(g, hex);
    }
  }
  for (const [g, hex] of gs) {
    g.translate(cx, 0, cz);
    S.add(g, hex);
    g.dispose();
  }
  return gs.length;
}
export { y12Grounds };
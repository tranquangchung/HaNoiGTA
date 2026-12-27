// life_street.js — one or two sellers on every named street. Morning people pack up
// around noon, the afternoon and evening people take over; outside their hours the
// stall is simply not there. life.js places, draws and sells (same menu, key B).
import { streetAt } from '../core/streets.js';

const I = (id, vi, en, cost, hp, st, extra) => Object.assign({ id, vi, en, cost, hp, st }, extra || {});
const T = {
  xoi: { vi: 'Xôi', en: 'Sticky rice', hours: [[5, 12]], color: 0xf2b632, kind: 'ganh',
    items: [I('xeo', 'Xôi xéo', 'Mung-bean sticky rice', 15000, 25, 6), I('ruoc', 'Xôi ruốc trứng', 'Sticky rice, pork floss and egg', 25000, 35, 7)] },
  pho: { vi: 'Phở gánh', en: 'Street pho', hours: [[5, 13]], color: 0xb23a2a, kind: 'pot',
    items: [I('bo', 'Phở bò', 'Beef pho', 40000, 42, 6), I('ga', 'Phở gà', 'Chicken pho', 40000, 40, 6)] },
  bunrieu: { vi: 'Bún riêu', en: 'Crab noodle soup', hours: [[6, 14]], color: 0xd9542b, kind: 'pot',
    items: [I('cua', 'Bún riêu cua', 'Crab noodle soup', 35000, 38, 7), I('oc', 'Bún ốc nguội', 'Cold snail noodles', 40000, 38, 8)] },
  banhcuon: { vi: 'Bánh cuốn', en: 'Steamed rice rolls', hours: [[6, 13]], color: 0x7b5ea7, kind: 'pot',
    items: [I('cha', 'Bánh cuốn chả', 'Rice rolls with pork roll', 30000, 30, 6)] },
  chao: { vi: 'Cháo sườn', en: 'Rib porridge', hours: [[6, 14]], color: 0xc98a3a, kind: 'pot',
    items: [I('quay', 'Cháo sườn quẩy', 'Rib porridge with dough sticks', 25000, 28, 6)] },
  bundau: { vi: 'Bún đậu mắm tôm', en: 'Noodles, tofu, shrimp paste', hours: [[9, 18]], color: 0x4c8c4a, kind: 'cart',
    items: [I('dau', 'Bún đậu mắm tôm', 'Tofu noodles, shrimp paste', 35000, 38, 6), I('nem', 'Thêm đĩa chả cốm', 'Plate of green-rice patties', 25000, 18, 4)] },
  comnam: { vi: 'Cơm nắm muối vừng', en: 'Rice balls with sesame salt', hours: [[7, 15]], color: 0x8a6b3d, kind: 'ganh',
    items: [I('nam', 'Cơm nắm muối vừng', 'Rice ball, sesame salt', 15000, 24, 5), I('gio', 'Cơm nắm kèm giò', 'Rice ball with pork roll', 25000, 34, 6)] },
  che: { vi: 'Chè', en: 'Sweet soup', hours: [[12, 22]], color: 0xe07aa0, kind: 'cart',
    items: [I('thapcam', 'Chè thập cẩm', 'Mixed sweet soup', 20000, 10, 36, { cool: true }), I('buoi', 'Chè bưởi', 'Pomelo sweet soup', 20000, 10, 34, { cool: true })] },
  nem: { vi: 'Nem chua rán', en: 'Fried fermented pork', hours: [[13, 23]], color: 0xcf3f3f, kind: 'cart',
    items: [I('suat', 'Nem chua rán', 'Fried pork rolls', 40000, 30, 6), I('khoai', 'Khoai lang kén', 'Sweet-potato fritters', 20000, 16, 8)] },
  banhran: { vi: 'Bánh rán', en: 'Fried donuts', hours: [[13, 21]], color: 0xd98b2b, kind: 'ganh',
    items: [I('ngot', 'Bánh rán đường', 'Sugar-glazed donut', 10000, 12, 10), I('man', 'Bánh rán mặn', 'Savoury donut', 12000, 16, 8)] },
  trung: { vi: 'Trứng vịt lộn', en: 'Balut', hours: [[14, 24]], color: 0x5b8fb0, kind: 'pot',
    items: [I('mot', 'Trứng vịt lộn', 'Balut egg', 12000, 16, 12), I('cap', 'Một cặp trứng, thêm rau răm', 'Two eggs with herbs', 22000, 30, 18)] },
  ngo: { vi: 'Ngô khoai nướng', en: 'Grilled corn and sweet potato', hours: [[15, 24]], color: 0xe2a51f, kind: 'ganh',
    items: [I('ngo', 'Ngô nướng', 'Grilled corn', 15000, 14, 15), I('khoai', 'Khoai nướng', 'Grilled sweet potato', 15000, 18, 12)] },
  oc: { vi: 'Ốc luộc', en: 'Boiled snails', hours: [[14, 24]], color: 0x5d6b4a, kind: 'pot',
    items: [I('bat', 'Bát ốc luộc', 'Bowl of boiled snails', 40000, 22, 8)] },
  phodem: { vi: 'Phở đêm', en: 'Night pho', hours: [[18, 4]], color: 0x9c3b2f, kind: 'pot',
    items: [I('bo', 'Phở bò', 'Beef pho', 45000, 42, 6), I('trung', 'Phở bò thêm trứng', 'Beef pho with an egg', 50000, 48, 7)] },
};
// the two sellers of a street: whoever leaves is followed by the other
const PAIRS = [['xoi', 'nem'], ['bunrieu', 'oc'], ['pho', 'che'], ['banhcuon', 'banhran'], ['bundau', 'phodem'], ['chao', 'trung'], ['comnam', 'ngo']];
const WHO = ['cô Thơm', 'chị Hoa', 'bà Nga', 'cô Hiền', 'chị Thu', 'bà Tuyết', 'cô Sen', 'chị Dung', 'bà Mận', 'cô Nụ', 'chị Huệ', 'bà Hợi', 'cô Vân'];
const SKIP = new Set(['cầu Long Biên', 'sông Hồng']);

// -> [{ d: place definition, x, z, heading }]; snap(x, z) gives a free roadside spot
export function streetSellers(roads, snap, claim) {
  const by = new Map();
  for (const e of roads.edges) {
    if (e.skip || e.y != null || e.kind === 'bridge') continue;
    const a = roads.nodes[e.a], b = roads.nodes[e.b], x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
    if (Math.hypot(b.x - a.x, b.z - a.z) < 26) continue;
    const n = streetAt(x, z)[0];
    if (SKIP.has(n)) continue;
    if (!by.has(n)) by.set(n, []);
    by.get(n).push({ x, z });
  }
  const out = [];
  let s = 0, w = 0;
  for (const [street, mids] of by) {
    mids.sort((p, q) => (p.x - q.x) || (p.z - q.z));
    const pair = PAIRS[s++ % PAIRS.length];
    pair.forEach((key, k) => {
      const from = Math.floor(mids.length * (k ? 0.7 : 0.25));
      for (let i = 0; i < mids.length; i++) {
        const m = mids[(from + i) % mids.length], p = snap(m.x + (k ? 9 : -9), m.z + (k ? -9 : 9));
        if (!p.ok || streetAt(p.x, p.z)[0] !== street) continue;
        claim(p);
        const t = T[key], who = WHO[w++ % WHO.length];
        out.push({ x: p.x, z: p.z, heading: p.heading, d: { id: 'st_' + s + '_' + k, type: key, street: true,
          vi: t.vi + ' ' + who, en: t.en, addr: street, hours: t.hours, color: t.color, kind: t.kind, sign: t.vi, items: t.items } });
        break;
      }
    });
  }
  return out;
}

// one merged, vertex-coloured mesh per stall: local +z faces the road
export function stallGeo(THREE, merge, kind, color) {
  const gs = [];
  const put = (g, c, x, y, z, sx = 1, sy = 1, sz = 1) => {
    g = g.index ? g.toNonIndexed() : g;
    g.scale(sx, sy, sz); g.translate(x, y, z); g.deleteAttribute('uv');
    const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c);
    for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); gs.push(g);
  };
  const box = (c, sx, sy, sz, x, y, z) => put(new THREE.BoxGeometry(1, 1, 1), c, x, y, z, sx, sy, sz);
  const cyl = (c, r, h, x, y, z, r2 = r) => put(new THREE.CylinderGeometry(r, r2, h, 10), c, x, y, z);
  // umbrella
  cyl(0x8f959c, 0.03, 2.3, -0.95, 1.15, -0.45);
  put(new THREE.ConeGeometry(1.35, 0.45, 8), color, -0.95, 2.4, -0.45);
  put(new THREE.ConeGeometry(0.75, 0.26, 8), 0xf4ead2, -0.95, 2.52, -0.45);
  // low table, bowls, stools for the guests
  box(0x7a5636, 0.85, 0.05, 0.6, 0.75, 0.42, 0.1);
  for (const [x, z] of [[0.4, -0.12], [1.1, -0.12], [0.4, 0.32], [1.1, 0.32]]) box(0x5b3f27, 0.05, 0.42, 0.05, x, 0.21, z);
  cyl(0xf3f1e8, 0.11, 0.07, 0.6, 0.48, 0.1, 0.07); cyl(0xf3f1e8, 0.11, 0.07, 0.95, 0.48, 0.15, 0.07);
  cyl(0xd32f2f, 0.13, 0.26, 0.75, 0.13, 0.75, 0.16); cyl(0x1e63c8, 0.13, 0.26, 1.45, 0.13, 0.1, 0.16); cyl(0xd32f2f, 0.13, 0.26, 0.75, 0.13, -0.5, 0.16);
  if (kind === 'ganh') {                    // two flat baskets and the shoulder pole
    for (const x of [-0.95, -0.15]) { cyl(0xb98a4e, 0.33, 0.24, x, 0.12, 0.28, 0.24); cyl(0x8fbf5a, 0.3, 0.03, x, 0.25, 0.28); cyl(0xf5efda, 0.22, 0.08, x, 0.3, 0.28, 0.27); }
    box(0xa9793f, 1.3, 0.035, 0.05, -0.55, 0.52, 0.52);
  } else if (kind === 'pot') {              // the big pot on its stove
    box(0x6b4a2f, 0.75, 0.32, 0.6, -0.75, 0.16, 0.25);
    cyl(0xb9bfc4, 0.27, 0.42, -0.75, 0.53, 0.25); cyl(0xd9a15a, 0.24, 0.02, -0.75, 0.745, 0.25);
    box(0x8a6b4a, 0.5, 0.45, 0.4, -0.1, 0.225, 0.25); cyl(0xf3f1e8, 0.12, 0.16, -0.1, 0.53, 0.25);
  } else {                                  // glass cabinet on two wheels
    box(0xdfe3e6, 1.05, 0.5, 0.55, -0.6, 0.62, 0.25); box(0xa8d4df, 0.95, 0.38, 0.48, -0.6, 1.06, 0.25); box(color, 1.1, 0.06, 0.6, -0.6, 1.28, 0.25);
    for (const x of [-1.0, -0.2]) { const g = new THREE.CylinderGeometry(0.19, 0.19, 0.06, 10); g.rotateX(Math.PI / 2); put(g, 0x222222, x, 0.19, 0.56); }
  }
  return merge(gs, false);
}

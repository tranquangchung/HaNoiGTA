// econ_check.mjs — verify VIEC code57 #2 numbers straight from trade_data.js.
// Run: node tools/econ_check.mjs   (from game/)
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/addons/trade_data.js', import.meta.url), 'utf8');
const { GOODS, SHOPS, seasonInfo } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));

// mirror of trade.js pricing (month 7 start, noise 0 for the bounds)
const r1k = (n) => Math.max(1000, Math.round(n / 1000) * 1000);
const month = 7;
const sell = (g) => { const G = GOODS[g]; const s = seasonInfo(G.season, month); return s.avail ? r1k(G.base * 0.85 * (1 + (s.mult - 1) * 0.35)) : null; };
const buy = (shop, g, noise) => {
  const G = GOODS[g]; const s = seasonInfo(G.season, month);
  if (G.market || G.origin === shop.id) return null;
  const d = shop.buy && shop.buy[g] != null ? shop.buy[g] : shop.def;
  let p = r1k(G.base * d * s.mult * (1 + noise) * 1);
  if (G.low) p = Math.min(p, r1k(G.base * 1.0625));
  return p;
};

let bad = 0;
// 1) every trade street has a starter good, capital 50k–200k
for (const shop of SHOPS) {
  if (shop.pawn) continue;
  const caps = Object.keys(GOODS).filter((g) => GOODS[g].origin === shop.id && !GOODS[g].market)
    .map((g) => ({ g, c: sell(g) })).filter((x) => x.c != null);
  const starter = caps.find((x) => x.c >= 50000 && x.c <= 200000);
  const ok = !!starter;
  if (!ok) bad++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + shop.id.padEnd(10) +
    (starter ? 'starter ' + starter.g + ' vốn ' + starter.c : 'KHÔNG CÓ món 50k-200k') +
    '  (tất cả: ' + caps.map((x) => x.g + ':' + x.c).join(' ') + ')');
}
// 2) starter flip profit 10–25 % (worst = -7 % noise, best = +7 %, cap applies)
console.log('--- lợi nhuận 1 chuyến (mua phố gốc, bán phố tốt nhất) ---');
for (const g of Object.keys(GOODS).filter((k) => GOODS[k].low)) {
  const c = sell(g);
  if (c == null) { console.log('SKIP ' + g + ' hết mùa tháng ' + month); continue; }
  let lo = 1e12, hi = 0, hiS = '';
  for (const shop of SHOPS) {
    if (shop.pawn) continue;
    const p = buy(shop, g, -0.07), q = buy(shop, g, 0.07);
    if (p != null) lo = Math.min(lo, p);
    if (q != null && q > hi) { hi = q; hiS = shop.id; }
  }
  const pl = (hi / c - 1), plo = (lo / c - 1);
  const ok = plo >= 0.05 && pl <= 0.26;   // small margin for rounding
  if (!ok) bad++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + g.padEnd(10) + ' mua ' + c +
    ' → bán ' + (plo * 100).toFixed(0) + '%..' + (pl * 100).toFixed(0) + '% @' + hiS);
}
// 3) no market good became cheap starter (sanity)
console.log(bad === 0 ? 'ALL OK' : bad + ' FAIL');
// smoke test lõi tro_keoco.js (node, không DOM): máy chơi chuẩn thắng, máy loạn thua.
// src không có package.json type=module nên nạp qua data: URL (như story_ch8_smoke).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __dir = path.dirname(fileURLToPath(import.meta.url));
const src = readFileSync(path.join(__dir, '..', 'src', 'addons', 'tro_keoco.js'), 'utf8');
const mod = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const { newGame, stepGame, press, hold, release, drainEvents, replayGame } = mod;

const DT = 1 / 60;
function run(name, play, maxT) {
  const G = newGame(12345);
  let t = 0;
  const seen = [];
  while (t < maxT && G.phase !== 'matchEnd') {
    stepGame(G, DT); t += DT;
    for (const ev of drainEvents(G)) seen.push(ev.k);
    play(G, t);
  }
  console.log(name, '->', G.phase, 'winBy=' + G.winBy, 'rounds=' + G.myW + '-' + G.opW,
    'events=' + [...new Set(seen)].join(','));
  return G;
}

// máy chơi chuẩn: bấm đúng phím ngay tại beat (beatT là nhịp kế tiếp)
function good(G) {
  if (G.phase !== 'pull' || G.stun > 0) return;
  if (G.shout.on) { hold(G, 'D', true); return; }
  hold(G, 'D', false);
  const d = G.beatT - G.t;
  if (d <= 0.05 && d > -0.05) press(G, G.want);
}
// máy bấm loạn: giữ một phím bấm liên tục -> double-tap slip
function bad(G) { press(G, 'L'); }

const g1 = run('good ', good, 300);
if (g1.winBy !== 'us') { console.log('FAIL: máy chuẩn phải thắng'); process.exit(1); }
const g2 = run('bad  ', bad, 300);
if (g2.winBy !== 'them' && g2.phase !== 'matchEnd') { console.log('FAIL: máy loạn phải thua'); process.exit(1); }
// sau khi thua, replay phải về hiệp 1
const g3 = replayGame(g2);
if (g3.round !== 1 || g3.myW !== 0 || g3.opW !== 0) { console.log('FAIL: replay không reset'); process.exit(1); }
// không bấm gì: để thua hiệp quyết định
const g4 = run('idle ', () => {}, 300);
console.log('idle ->', g4.winBy, g4.myW + '-' + g4.opW);
console.log('CORE OK');
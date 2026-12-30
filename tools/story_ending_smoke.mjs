// tools/story_ending_smoke.mjs
// Smoke test "KET - Phong giam" (src/addons/story_ending.js, Q1.md muc D) chay
// headless, KHONG can trinh duyet: fake ctx (hoso/phay/hud/addons) + goi thang
// create() trong code that. Bao gom: cong thuc an, cay to so lieu that, ca 4
// nhanh tham nuoi, credits tren tuong Phay, thanh tuu, manual step/skip, guard.
// Chay: node tools/story_ending_smoke.mjs   (node >= 16, khong dependency)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(__dir, '..', 'src', 'addons', 'story_ending.js');
const src = readFileSync(srcPath, 'utf8');

let pass = 0, fail = 0;
function ok(cond, msg) {
  if (cond) { pass++; console.log('  ok - ' + msg); }
  else { fail++; console.log('  FAIL - ' + msg); }
}
function section(name) { console.log('\n[' + name + ']'); }
function eq(actual, expected, msg) {
  ok(actual === expected, msg + (actual === expected ? '' : ' (got: ' + JSON.stringify(actual) + ')'));
}
function has(hay, needle, msg) {
  const h = String(hay == null ? '' : hay);
  ok(h.includes(needle), msg + (h.includes(needle) ? '' : ' | missing: ' + JSON.stringify(needle) + ' in ' + JSON.stringify(h)));
}
function hasNot(hay, needle, msg) {
  const h = String(hay == null ? '' : hay);
  ok(!h.includes(needle), msg + (h.includes(needle) ? '' : ' | should NOT contain: ' + JSON.stringify(needle)));
}

if (/^\s*import\s/m.test(src)) {
  console.error('FAIL: story_ending.js co import — hop dong CHUNG.md yeu cau zero-import');
  process.exit(1);
}
if (/\bTHREE\b/.test(src)) {
  console.error('FAIL: story_ending.js nhac den THREE — addon nay khong dung scene 3D');
  process.exit(1);
}

// .js khong phai module (khong package.json) -> nap qua data: URL, giong ch5/ch6 smoke
const mod = await import('data:text/javascript;base64,' + Buffer.from(src, 'utf8').toString('base64'));
const create = mod.create;

// Bang loai ho so guong theo hoso.js KINDS
const KINDS = [
  ['redlight', '🚦 Vượt đèn đỏ', 'Red-light runs'],
  ['wheelie', '🏍️ Bốc đầu bị bắt gặp', 'Wheelies spotted'],
  ['streetrace', '🏁 Đua xe tốc độ', 'Street races'],
  ['bust', '🚔 Bị công an bắt', 'Busts'],
  ['dog', '🐕 Vụ trộm chó', 'Dog-theft jobs'],
  ['nails', '🔩 Vụ rải đinh', 'Nail-scatterer jobs'],
  ['overload', '📦 Chở hàng quá tải', 'Overloading'],
  ['drunk', '🍺 Nồng độ cồn', 'Drunk riding'],
  ['story', '📒 Cốt chuyện — nhiệm vụ', 'Story missions'],
];

function makeCtx(opts = {}) {
  const ledger = opts.ledger || {};
  const sum = Object.values(ledger).reduce((a, b) => a + b, 0);
  const toasts = [], registered = [], bumped = [];
  const ctx = {
    state: { lang: 'vi', paused: !!opts.paused },
    hud: { toast: (vi, en, col) => toasts.push({ vi, en, col }) },
    addons: opts.noAddon ? [] : [{
      id: 'achieve',
      register: (r) => { if (opts.regThrows) throw new Error('boom'); registered.push(r); return true; },
      bump: (id, n) => bumped.push([id, n]),
    }],
    toasts, registered, bumped,
  };
  if (!opts.noHoso) {
    ctx.hoso = {
      kinds: opts.kinds || KINDS,
      count: (k) => {
        if (opts.countThrows) throw new Error('hoso down');
        if (k === undefined) {
          if (opts.noArgThrows) throw new Error('no total');
          return opts.noArgTotal != null ? opts.noArgTotal : sum;
        }
        return ledger[k] || 0;
      },
      list: () => [],
    };
  }
  if (!opts.noPhay) {
    ctx.phay = { wall: () => { if (opts.wallThrows) throw new Error('phay down'); return opts.wall || []; } };
  }
  if (opts.save !== undefined) ctx.save = opts.save;
  return ctx;
}

function stageOf(log, id) { return log.find((s) => s.id === id) || null; }
function viLines(log, id) { const s = stageOf(log, id); return s && s.lines ? s.lines : []; }

// ------------------------------------------------- 1. module shape
section('1. module shape');
ok(typeof create === 'function', 'create() exported');
{
  const ctx = makeCtx();
  const addon = create(ctx);
  eq(addon.id, 'story_ending', 'addon id');
  ok(typeof addon.key === 'function', 'addon.key exists');
  ok(typeof addon.frame === 'function', 'addon.frame exists');
  ok(typeof addon.start === 'function', 'addon.start exists');
  ok(ctx.storyEnding && typeof ctx.storyEnding.run === 'function', 'ctx.storyEnding.run exposed');
  ok(ctx.storyEnding.debug && typeof ctx.storyEnding.debug.info === 'function', 'debug.info exposed');
  ok(typeof ctx.storyEnding.debug.step === 'function', 'debug.step exposed');
  ok(typeof ctx.storyEnding.debug.skip === 'function', 'debug.skip exposed');
  eq(ctx.storyEnding.active, false, 'active false before run');
  eq(addon.key({ code: 'Enter' }), false, 'key() returns false when idle (game keeps the key)');
  const inf0 = ctx.storyEnding.debug.info();
  eq(inf0.active, false, 'info() idle: active false');
  eq(inf0.ran, false, 'info() idle: ran false');
}

// ------------------------------------------------- 2. headless full run, rich ledger, love branch
section('2. headless full run — ledger that + nhanh "van yeu"');
const BIG_TEXT = 'Đừng khóc vì nó kết thúc. Cười lên nào, vì nó kết thúc rồi.';
{
  const ctx = makeCtx({
    ledger: { redlight: 47, wheelie: 12, dog: 1, nails: 1, story: 3 },   // total 64
    wall: [
      { cap: 'Đi cà phê chiều nay', who: { name: 'lan_shop' }, cmts: [{ user: '@me_Lan', text: 'hihi' }] },
      { cap: 'Bài cũ nhất', who: { name: 'Minh' } },
    ],
    save: { ch3: { love: { who: 0, name: 'Nhi' } } },
  });
  create(ctx);
  const r = ctx.storyEnding.run({ ctx, save: ctx.save, persist: () => {} });
  eq(r, true, 'run() returns true');
  const inf = ctx.storyEnding.debug.info();
  eq(inf.done, true, 'done after headless run');
  eq(inf.skipped, false, 'not skipped');
  eq(inf.years, 3.5, 'total 64 -> 3.5 years (min(5, round((2+3*64/124)*10)/10))');
  eq(inf.total, 64, 'total = 64');
  eq(inf.branch, 'love', 'branch = love');
  eq(inf.loveName, 'Nhi', 'loveName = Nhi');
  eq(inf.ach, 'bumped', 'achievement bumped');
  eq(ctx.bumped.length, 1, 'bump called once');
  eq(ctx.bumped[0][0], 'ending', 'bump id ending');
  eq(ctx.bumped[0][1], 1, 'bump +1');
  ok(ctx.registered.some((x) => x.id === 'ending' && x.vi === 'Luật quả táo không chừa một ai' && x.goal === 1),
    'achievement registered: id ending, "Luật quả táo không chừa một ai", goal 1');
  eq(ctx.state.paused, false, 'state.paused untouched in headless');
  eq(ctx.toasts.length, 1, 'one toast: free play from here');

  const log = inf.headlessLog;
  ok(Array.isArray(log) && log.length === 7, 'headlessLog has 7 stages');
  eq(log.map((s) => s.id).join(','), 'court,cell,visit,screen,credits,later,release', 'stage order');

  const court = viLines(log, 'court');
  eq(court.length, 3, 'court has 3 lines');
  has(court[1], '300 cái túi hiệu giả', 'one fixed court sentence names the main charge');
  ok(!/lần vượt đèn đỏ|bốc đầu|trộm chó|rải đinh/.test(court[1]), 'court no longer reads the fault list (owner point 30)');
  hasNot(court[1], 'đua xe tốc độ', 'zero-count kind excluded: streetrace');
  hasNot(court[1], 'bị công an bắt', 'zero-count kind excluded: bust');
  hasNot(court[1], 'quá tải', 'zero-count kind excluded: overload');
  has(court[2], 'Tòa tuyên: 3.5 năm tù.', 'verdict 3.5 nam');

  const cell = viLines(log, 'cell');
  eq(cell[1], '"Thế cuối cùng mày được gì?"', 'cellmate line verbatim');
  eq(cell[2], '"Được... cái nịt."', 'Minh answer verbatim');

  const visit = viLines(log, 'visit');
  eq(visit.length, 2, 'visit has 2 lines');
  has(visit[0], 'Nhi', 'Nhi shows up');
  eq(visit[1], '"Người ta không cho gửi vào, nên em uống hộ anh nhé. Ra tù em mua cho cốc khác."', 'bubble-tea line verbatim');

  const screen = stageOf(log, 'screen');
  eq(screen.text, BIG_TEXT, 'big screen text verbatim (KICH_BAN_50)');

  const credits = stageOf(log, 'credits').credits;
  eq(credits.length, 3, 'credits = 2 wall posts + final post');
  eq(credits[0], '@Minh: Bài cũ nhất', 'credits run oldest-first');
  eq(credits[1], '@lan_shop: Đi cà phê chiều nay', 'then newer');
  eq(credits[2], '@baTu_nuocche: ra tù về bà vẫn để cho cái ghế.', 'final post @baTu_nuocche last');
  eq(inf.credits[2], '@baTu_nuocche: ra tù về bà vẫn để cho cái ghế.', 'info().credits mirrors it');

  eq(ctx.storyEnding.run({ ctx, save: ctx.save, persist: () => {} }), false, 'second run() refused (run once)');
  eq(ctx.storyEnding.active, false, 'active false after finish');
}

// ------------------------------------------------- 3. sentence formula + ledger edges
section('3. cong thuc an + bien so lo ho so');
{
  // empty ledger -> 2 years, thin-file line
  const ctx = makeCtx({ ledger: {} });
  create(ctx);
  ctx.storyEnding.run({ save: {} });
  const inf = ctx.storyEnding.debug.info();
  eq(inf.total, 0, 'empty ledger: total 0');
  eq(inf.years, 2, 'empty ledger: 2 years (base)');
  const court = viLines(inf.headlessLog, 'court');
  has(court[1], '300 cái túi hiệu giả', 'same fixed sentence with an empty ledger');
  has(court[2], 'Tòa tuyên: 2 năm tù.', 'verdict 2 nam');
}
{
  // huge ledger -> capped at 5
  const big = {};
  for (const k of KINDS) big[k[0]] = 1000;
  const ctx = makeCtx({ ledger: big });
  create(ctx);
  ctx.storyEnding.run({ save: {} });
  const inf = ctx.storyEnding.debug.info();
  eq(inf.total, 9000, 'huge total counted');
  eq(inf.years, 5, 'sentence capped at 5 years');
  has(viLines(inf.headlessLog, 'court')[2], 'Tòa tuyên: 5 năm tù.', 'verdict 5 nam (integer text)');
}
{
  // total 600 -> 4.7
  const ctx = makeCtx({ ledger: { redlight: 600 } });
  create(ctx);
  ctx.storyEnding.run({ save: {} });
  eq(ctx.storyEnding.debug.info().years, 4.7, 'total 600 -> 4.7 years');
}
{
  // count() no-arg throws but per-kind works -> total = sum of readable kinds
  const ctx = makeCtx({ ledger: { redlight: 5 }, noArgThrows: true });
  create(ctx);
  ctx.storyEnding.run({ save: {} });
  const inf = ctx.storyEnding.debug.info();
  eq(inf.total, 5, 'falls back to per-kind sum when total() throws');
  eq(inf.years, 2.2, 'total 5 -> 2.2 years');
}
{
  // kind outside the table: total via count() no-arg still counts it
  const ctx = makeCtx({ ledger: { xyz: 4 }, noArgTotal: 4 });
  create(ctx);
  ctx.storyEnding.run({ save: {} });
  const inf = ctx.storyEnding.debug.info();
  eq(inf.total, 4, 'unknown-kind lines counted via total');
  has(viLines(inf.headlessLog, 'court')[1], '300 cái túi hiệu giả', 'unknown kind not listed per-kind');
}
{
  // every count() throws -> empty ledger, run still fine
  const ctx = makeCtx({ ledger: { redlight: 3 }, countThrows: true });
  create(ctx);
  eq(ctx.storyEnding.run({ save: {} }), true, 'run survives hoso fully down');
  const inf = ctx.storyEnding.debug.info();
  eq(inf.total, 0, 'hoso down -> total 0');
  eq(inf.years, 2, 'hoso down -> 2 years');
}

// ------------------------------------------------- 4. visit branches
section('4. nhanh tham nuoi (STORY_OUTLINE da duyet)');
function runBranch(opts) {
  const ctx = makeCtx(opts);
  create(ctx);
  ctx.storyEnding.run({ save: opts.save || {} });
  const inf = ctx.storyEnding.debug.info();
  return { inf, visit: viLines(inf.headlessLog, 'visit') };
}
{
  const { inf, visit } = runBranch({ save: { ch3: { love: { name: 'Vy' } }, ch9: { saved: 'quan' } } });
  eq(inf.branch, 'quan', 'saved the tea stall: Ba Tu visits');
  has(visit[0], 'Bà Tư', 'saved stall: visitor'); has(visit[1], 'cứu quán cho bà', 'saved stall: she remembers');
  eq(runBranch({ save: { ch3: { love: { name: 'Vy' } }, ch9: { saved: 'xe' } } }).inf.branch, 'love', 'saved the bike: the girlfriend visits');
  eq(runBranch({ save: { ch3: { love: { name: 'Vy' }, breakup: true }, ch9: { saved: 'quan', sulk: 3 } } }).inf.branch, 'sulk', 'after a breakup she never visits');
  eq(runBranch({ save: { ch3: { love: { name: 'Vy' } }, ch9: { sulk: 1 } } }).inf.branch, 'love', 'one sulk is not a breakup');
}
{
  const { inf, visit } = runBranch({ save: { ch3: { love: { name: 'Vy' } }, ch9: { saved: 'lan' } } });
  eq(inf.branch, 'saved', 'saved friendship: branch');
  has(visit[0], 'Lan', 'saved friendship: Lan visits');
  has(visit[1], 'Điều 7', 'saved friendship: clause 7 of the contract');
}
{
  const { inf, visit } = runBranch({ save: { ch3: { breakup: true }, ch9: { saved: 'lan', sulk: 3 } } });
  eq(inf.branch, 'saved', 'priority: Lan > breakup');
}
{
  const { inf, visit } = runBranch({ save: { ch3: { love: { name: 'Vy' }, breakup: true }, ch9: { sulk: 3 } } });
  eq(inf.branch, 'sulk', 'sulk branch');
  has(visit[0], 'Bà Tư', 'sulk: only Ba Tu brings iced tea');
  has(visit[1], 'may mà chia tay sớm 🙏', 'sulk: ex posted on Facebook');
  has(visit[1], 'Vy', 'sulk: ex named');
}
{
  const { inf, visit } = runBranch({ save: { ch3: { breakup: true }, ch9: { sulk: 3 } } });
  eq(inf.branch, 'sulk', 'sulk without love info');
  has(visit[1], 'người cũ', 'sulk: name fallback "người cũ"');
}
{
  const { inf, visit } = runBranch({ save: { ch3: { love: { who: 2 } } } });
  eq(inf.branch, 'love', 'love without ch9');
  eq(inf.loveName, 'Cô ấy', 'love name fallback "Cô ấy"');
  has(visit[0], 'Cô ấy', 'love: fallback name in narration');
}
{
  const { inf, visit } = runBranch({ save: {} });
  eq(inf.branch, 'none', 'no-love branch');
  has(visit[0], 'Béo', 'none: Beo & Goi');
  has(visit[0], 'cái bánh mì', 'none: one loaf of bread');
  has(visit[1], 'tại xếp hàng lâu quá', 'none: verbatim beat');
}

// ------------------------------------------------- 5. manual stepping, keys, skip
section('5. manual step / key / Esc skip');
{
  const ctx = makeCtx({ ledger: {} });
  const addon = create(ctx);
  eq(ctx.storyEnding.run({ manual: true, save: {} }), true, 'manual run() starts and waits');
  eq(ctx.storyEnding.active, true, 'active during manual run');
  let inf = ctx.storyEnding.debug.info();
  eq(inf.stage, 'court', 'starts at court');
  eq(inf.li, 0, 'line 0');
  eq(addon.key({ code: 'Enter' }), true, 'Enter swallowed by the cinematic');
  eq(ctx.storyEnding.debug.info().li, 1, 'Enter advances the line');
  eq(addon.key({ code: 'Enter', repeat: true }), true, 'repeat swallowed');
  eq(ctx.storyEnding.debug.info().li, 1, 'repeat does not advance');
  eq(addon.key({ code: 'ArrowUp' }), true, 'other keys swallowed while cinematic is up');
  eq(ctx.storyEnding.debug.info().li, 1, 'other keys do not advance');
  // court: 3 lines -> cell -> visit (2) -> screen (big) -> credits -> finish
  addon.key({ code: 'Space' });                       // li 2
  eq(ctx.storyEnding.debug.info().li, 2, 'Space advances too');
  addon.key({ code: 'Enter' });
  inf = ctx.storyEnding.debug.info();
  eq(inf.stage, 'cell', 'court -> cell');
  eq(inf.li, 0, 'cell line 0');
  addon.key({ code: 'Enter' }); addon.key({ code: 'Enter' }); addon.key({ code: 'Enter' });
  inf = ctx.storyEnding.debug.info();
  eq(inf.stage, 'visit', 'cell -> visit');
  addon.key({ code: 'Enter' }); addon.key({ code: 'Enter' });
  inf = ctx.storyEnding.debug.info();
  eq(inf.stage, 'screen', 'visit -> screen');
  eq(inf.kind, 'big', 'screen is the big-text stage');
  addon.key({ code: 'Enter' });
  inf = ctx.storyEnding.debug.info();
  eq(inf.stage, 'credits', 'screen -> credits');
  eq(inf.kind, 'credits', 'credits stage');
  addon.key({ code: 'Enter' });
  eq(ctx.storyEnding.debug.info().stage, 'later', 'credits -> a few years later');
  for (let i = 0; i < 6; i++) addon.key({ code: 'Enter' });
  inf = ctx.storyEnding.debug.info();
  eq(inf.done, true, 'release scene + Enter finishes');
  eq(inf.skipped, false, 'watched to the end');
  eq(addon.key({ code: 'Enter' }), false, 'key() false once the cinematic is over');
  eq(ctx.storyEnding.run({ manual: true, save: {} }), false, 'run() refused after a finished run');
}
{
  const ctx = makeCtx({ ledger: {} });
  const addon = create(ctx);
  ctx.storyEnding.run({ manual: true, save: {} });
  eq(addon.key({ code: 'Escape' }), true, 'Esc swallowed');
  eq(ctx.storyEnding.debug.info().stage, 'later', 'first Esc jumps to the release scene');
  addon.key({ code: 'Escape' });
  const inf = ctx.storyEnding.debug.info();
  eq(inf.done, true, 'Esc finishes the cinematic');
  eq(inf.skipped, true, 'marked skipped');
  eq(ctx.toasts.length, 1, 'skip toast shown');
  has(ctx.toasts[0].vi, 'chơi tự do', 'free play toast text');
  eq(inf.ach, 'bumped', 'achievement still granted on skip');
}
{
  const ctx = makeCtx({ ledger: {} });
  create(ctx);
  ctx.storyEnding.run({ manual: true, save: {} });
  ctx.storyEnding.debug.skip();
  const inf = ctx.storyEnding.debug.info();
  eq(inf.done, true, 'debug.skip() finishes');
  eq(inf.skipped, true, 'debug.skip() marked skipped');
}
{
  const ctx = makeCtx({ ledger: {}, paused: true });
  const addon = create(ctx);
  ctx.storyEnding.run({ manual: true, save: {} });
  eq(ctx.state.paused, true, 'headless never touches state.paused (stays true)');
  eq(addon.frame(0.016), undefined, 'frame() no-op without DOM');
}
{
  const ctx = makeCtx({ ledger: {} });
  const addon = create(ctx);
  addon.start();
  ok(ctx.registered.length >= 1 && ctx.registered[0].id === 'ending', 'start() registers the achievement early');
  ctx.storyEnding.run({ save: {} });
  eq(ctx.bumped.length, 1, 'bump once at finish even with early register');
}

// ------------------------------------------------- 6. guards — missing/corrupt addons never block free play
section('6. guard: thieu hoso/phay/achieve khong chan chuoi ket');
{
  const ctx = makeCtx({ noHoso: true, noPhay: true, noAddon: true, save: null });
  create(ctx);
  eq(ctx.storyEnding.run({}), true, 'run with no hoso/phay/achieve still returns true');
  const inf = ctx.storyEnding.debug.info();
  eq(inf.done, true, 'done');
  eq(inf.total, 0, 'no hoso -> total 0');
  eq(inf.years, 2, 'no hoso -> 2 years');
  eq(inf.branch, 'none', 'no save -> none branch');
  eq(inf.ach, 'no-addon', 'ach reported no-addon');
  eq(inf.credits.length, 1, 'no phay -> only the final post');
  eq(inf.credits[0], '@baTu_nuocche: ra tù về bà vẫn để cho cái ghế.', 'final post survives');
  eq(ctx.storyEnding.run(undefined), false, 'run(undefined) refused second time, never threw');
}
{
  const ctx = makeCtx({ wallThrows: true });
  create(ctx);
  eq(ctx.storyEnding.run({ save: {} }), true, 'run survives phay.wall() throwing');
  eq(ctx.storyEnding.debug.info().credits.length, 1, 'phay down -> only final post');
}
{
  const ctx = makeCtx({
    wall: [null, { cap: '' }, { cap: 123 }, {}, { cap: 'ok', who: null, cmts: 'nope' }],
  });
  create(ctx);
  ctx.storyEnding.run({ save: {} });
  const credits = ctx.storyEnding.debug.info().credits;
  eq(credits.length, 2, 'garbage wall entries filtered out');
  eq(credits[0], '@Minh: ok', 'valid entry kept, who falls back to Minh');
}
{
  const ctx = makeCtx({ ledger: {} });
  ctx.addons = [{ id: 'achieve', register: () => {} }];   // register ok, no bump
  create(ctx);
  ctx.storyEnding.run({ save: {} });
  eq(ctx.storyEnding.debug.info().ach, 'registered', 'achievement without bump() reported registered');
}
{
  const ctx = makeCtx({ ledger: {}, regThrows: true });
  create(ctx);
  eq(ctx.storyEnding.run({ save: {} }), true, 'run survives achieve.register() throwing');
  const inf = ctx.storyEnding.debug.info();
  eq(inf.done, true, 'still done');
  eq(inf.ach, 'error', 'ach reported error');
}

// ------------------------------------------------- 7. text hygiene across every emitted line
section('7. ve sinh chu (vi): khong CJK, khong duoi cam');
{
  const ctx = makeCtx({
    ledger: { redlight: 47, wheelie: 12, dog: 1, nails: 1, story: 3, streetrace: 2, bust: 1, overload: 4, drunk: 6 },
    wall: [{ cap: 'Bài có ký hiệu <b>đặc biệt</b> & "dấu"' }, { cap: 'Bài thứ hai' }],
    save: { ch3: { love: { name: 'Trang' }, breakup: true }, ch9: { sulk: 3 } },
  });
  create(ctx);
  ctx.storyEnding.run({ save: ctx.save });
  const inf = ctx.storyEnding.debug.info();
  const strings = [];
  for (const s of inf.headlessLog) {
    if (s.lines) strings.push(...s.lines);
    if (s.text) strings.push(s.text);
    if (s.credits) strings.push(...s.credits);
  }
  const joined = strings.join('\n');
  ok(!/[\u4e00-\u9fff\u3000-\u303f]/.test(src), 'source has no stray CJK');
  ok(!/[\u4e00-\u9fff\u3000-\u303f]/.test(joined), 'emitted lines have no stray CJK');
  const bannedEnd = /(nha|nghen|gi\xf9m|h\xf4ng|\u0111\xf3|nh\xe1)[.!?\u2026\u201d"]*\s*$/;
  const badEnd = strings.filter((s) => bannedEnd.test(String(s)));
  eq(badEnd.length, 0, 'no banned sentence endings (nha/nghen/giùm/hông/đó/nhá)' +
    (badEnd.length ? ' -> ' + JSON.stringify(badEnd) : ''));
  ok(!/U+2212|−/.test(joined), 'no U+2212 minus in emitted text');
  // full-court read-out with every kind > 0
  const court = viLines(inf.headlessLog, 'court')[1];
  hasNot(court, '2 lần đua xe tốc độ', 'streetrace not read out (point 30)');
  hasNot(court, '1 lần bị công an bắt', 'bust not read out (point 30)');
  hasNot(court, '4 lần chở hàng quá tải', 'overload not read out (point 30)');
  hasNot(court, '6 lần uống say vẫn lái xe', 'drunk not read out (point 30)');
}

console.log('\nKET QUA: ' + pass + ' PASS / ' + fail + ' FAIL');
if (fail > 0) { console.log('KET QUOA: FAIL'); process.exit(1); }
console.log('KET QUOA: OK');
process.exit(0);
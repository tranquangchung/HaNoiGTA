#!/usr/bin/env node
// tools/release/test_bundle.mjs — test cho bundler Q1C (mục 2: "không có thì
// viết bộ gộp module nhỏ ... và có test").
// Chạy: node tools/release/test_bundle.mjs [đường-dẫn-repo]  (mặc định: repo 2 cấp)
// Exit 0 = tất cả pass. Cần node >= 16 (không dùng API mới hơn).
'use strict';
import assert from 'node:assert';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolveRepo(process.argv[2]);
const BUNDLER = join(HERE, 'bundle.mjs');

function resolveRepo(arg) {
  if (arg) return arg;
  return join(HERE, '..', '..');
}

let passed = 0, failed = 0;
async function t(name, fn) {
  try { await fn(); console.log('PASS ' + name); passed++; }
  catch (e) {
    const msg = e && e.message ? String(e.message).split('\n').slice(0, 3).join(' | ') : String(e);
    console.log('FAIL ' + name + ' :: ' + msg);
    failed++;
  }
}

function mkRoot(files) {
  const dir = mkdtempSync(join(tmpdir(), 'hn-bundle-test-'));
  for (const [rel, content] of Object.entries(files)) {
    const p = join(dir, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content);
  }
  return dir;
}

function runBundler(root, out) {
  return execFileSync('node', [BUNDLER, root, out], { encoding: 'utf8' });
}

function runBundlerFail(root, out) {
  try {
    execFileSync('node', [BUNDLER, root, out], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    return String(e.stderr || '') + String(e.stdout || '');
  }
  throw new Error('bundler phải exit khác 0 nhưng lại thành công');
}

function countSrcJs(dir) {
  let n = 0;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) n += countSrcJs(p);
    else if (name.endsWith('.js')) n++;
  }
  return n;
}

const FAKE_THREE = 'const inner = 41;\nexport{inner as fakeName};\n';
const FIX = {
  'assets/three/build/three.module.min.js': FAKE_THREE,
  'src/a.js': [
    "globalThis.__order = globalThis.__order || [];",
    "__order.push('a');",
    'export const A = 1;',
    "export function fa() { return 'fa'; }",
    'export class K {}',
    'export async function g() { return A + 1; }',
    '',
  ].join('\n'),
  'src/b.js': [
    "import './a.js';",
    "import { A, fa as f2 } from './a.js';",
    "import * as NS from './a.js';",
    "__order.push('b');",
    'export const B = A + f2().length + NS.A;',
    '',
  ].join('\n'),
  'src/t.js': [
    "import * as T from 'three';",
    'export const V = T.fakeName + 1;',
    '',
  ].join('\n'),
  'src/c.js': [
    "export async function lit() { const m = await import('./a.js'); return m.A; }",
    "export async function tpl(x) { return (await import('./' + x + '.js')).A; }",
    '',
  ].join('\n'),
};

async function main() {
  // ---- 1) bundle fixture + semantics
  const fixDir = mkRoot(FIX);
  const fixOut = join(fixDir, 'out.js');
  const rep = runBundler(fixDir, fixOut);
  await t('fixture: BUNDLE_OK modules=5', () => {
    assert.ok(/BUNDLE_OK modules=5 /.test(rep), 'report: ' + rep.trim());
  });
  globalThis.__HN_DRYRUN = true;
  const fixMod = await import(pathToFileURL(fixOut).href);
  await t('fixture: DRYRUN không chạy entry (import thành công)', () => {
    assert.ok(fixMod, 'module namespace');
    assert.ok(globalThis.__HN_BUNDLE, '__HN_BUNDLE exposed');
  });
  const B = globalThis.__HN_BUNDLE;
  await t('fixture: side-effect order a trước b', () => {
    assert.strictEqual(B.req('src/b.js').B, 4); // 1 + 'fa'.length(2) + NS.A(1)
    assert.deepStrictEqual(globalThis.__order, ['a', 'b']);
  });
  await t('fixture: export function/const/class/async', () => {
    const a = B.req('src/a.js');
    assert.strictEqual(a.A, 1);
    assert.strictEqual(a.fa(), 'fa');
    assert.strictEqual(typeof a.K, 'function');
    return a.g().then((v) => assert.strictEqual(v, 2));
  });
  await t('fixture: three transform export{} -> Object.assign', () => {
    assert.strictEqual(B.req('three').fakeName, 41);
    assert.strictEqual(B.req('src/t.js').V, 42);
  });
  await t('fixture: import() động literal + biểu thức', async () => {
    assert.strictEqual(await B.req('src/c.js').lit(), 1);
    assert.strictEqual(await B.req('src/c.js').tpl('a'), 1);
  });
  await t('fixture: __dyn tới module thiếu -> reject "module missing"', async () => {
    const msg = await B.dyn('./nope.js', 'src/c.js').then(() => 'ok', (e) => e.message);
    assert.ok(msg.indexOf('module missing') >= 0, msg);
  });
  await t('fixture: __dyn bust ?r=N -> cùng key cache', async () => {
    // mod() trong main.js: import(path + '?r=N') với path tương đối -> strip query
    const ns = await B.dyn('./a.js?r=1', 'src/c.js');
    assert.strictEqual(ns, B.req('src/a.js'));
  });
  await t('fixture: __dyn bare addons + resolve tương đối từ jsm', async () => {
    const m2 = await B.dyn('three/addons/loaders/RGBELoader.js', 'src/addons/gfx.js').then(() => 'ok', (e) => e.message);
    assert.ok(m2.indexOf('module missing') >= 0, m2);
    const m3 = await B.dyn('../shaders/X.js', 'assets/three/jsm/postprocessing/Y.js').then(() => 'ok', (e) => e.message);
    assert.ok(m3.indexOf('module missing') >= 0, m3);
  });
  await t('fixture: output tất định (cùng sha khi build lại)', () => {
    const rep2 = runBundler(fixDir, join(fixDir, 'out2.js'));
    const s1 = /sha=([0-9a-f]+)/.exec(rep)[1];
    const s2 = /sha=([0-9a-f]+)/.exec(rep2)[1];
    assert.strictEqual(s1, s2);
  });

  // ---- 2) dạng cú pháp xấu phải fail to rõ
  const bads = [
    ['export default', 'export default 42;\n', /unsupported export|export dạng không hỗ trợ/],
    ['import.meta', 'console.log(import.meta.url);\n', /import\.meta/],
    ['default import', "import d from './a.js';\n", /unsupported import|import dạng không hỗ trợ/],
    ['export rename', "export { A as B };\nimport { A } from './a.js';\n", /không hỗ trợ 'A as B'|unsupported export specifier/],
    ['import sau code', "export const X = 1;\nimport { A } from './a.js';\n", /import sau code/],
  ];
  await t('import tên không export thì fail rõ', () => {
    const root = mkRoot({ 'assets/three/build/three.module.min.js': FAKE_THREE, 'src/x.js': "import { A, C } from './a.js';\nconsole.log(A, C);\n", 'src/a.js': 'export const A = 1, B = [1, 2];\n' });
    assert.ok(/cần 'C'/.test(runBundlerFail(root, join(root, 'o.js'))));
  });
  for (const [name, code, re] of bads) {
    await t('bad form fail rõ: ' + name, () => {
      const root = mkRoot({ 'assets/three/build/three.module.min.js': FAKE_THREE, 'src/x.js': code });
      const err = runBundlerFail(root, join(root, 'o.js'));
      assert.ok(re.test(err), 'stderr không khớp: ' + err.split('\n').slice(0, 2).join(' | '));
    });
  }

  // ---- 3) cây thật: bundle + sweep __req mọi module (trừ main.js cần DOM)
  const realOutDir = mkdtempSync(join(tmpdir(), 'hn-real-'));
  const realOut = join(realOutDir, 'bundle.js');
  const repR = runBundler(REPO, realOut);
  await t('real: BUNDLE_OK src=' + countSrcJs(join(REPO, 'src')) + ' jsm=21 +three', () => {
    const m = /BUNDLE_OK modules=(\d+) src=(\d+) jsm=(\d+) bytes=(\d+)/.exec(repR);
    assert.ok(m, repR.trim());
    assert.strictEqual(+m[2], countSrcJs(join(REPO, 'src')), 'số file src');
    assert.strictEqual(+m[3], 21, 'số module jsm trong closure (cập nhật khi graph đổi)');
    assert.strictEqual(+m[1], +m[2] + +m[3] + 1);
  });
  await import(pathToFileURL(realOut).href);
  const BR = globalThis.__HN_BUNDLE;
  await t('real: sweep __req tất cả module trừ src/main.js', () => {
    assert.strictEqual(BR.keys.length, countSrcJs(join(REPO, 'src')) + 22, 'keys = src + 21 jsm + three');
    const fails = [];
    for (const k of BR.keys) {
      if (k === 'src/main.js') continue;
      try { BR.req(k); } catch (e) { fails.push(k + ': ' + e.message); }
    }
    assert.deepStrictEqual(fails, []);
  });
  await t('real: three namespace + spot-check', () => {
    const T3 = BR.req('three');
    assert.strictEqual(typeof T3.Scene, 'function');
    assert.strictEqual(typeof T3.WebGLRenderer, 'function');
    assert.ok(T3.REVISION, 'REVISION');
    assert.ok(T3.SRGBColorSpace, 'SRGBColorSpace');
    assert.ok(BR.req('src/core/00_const.js').KIT, 'KIT');
    assert.strictEqual(BR.req('src/core/streets.js').OQ_STEP, 62, 'export const A = .., B = .. xuất đủ mọi tên');
    assert.strictEqual(typeof BR.req('src/world/35_chars.js').getLib, 'function');
    assert.strictEqual(typeof BR.req('src/world/35_chars.js').setLib, 'function');
  });

  console.log(failed === 0 ? 'ALL PASS (' + passed + ')' : failed + ' FAIL / ' + (passed + failed) + ' tổng');
  process.exitCode = failed === 0 ? 0 : 1;
}

main().catch((e) => {
  console.error('TEST RUNNER ERROR: ' + ((e && e.stack) || e));
  process.exitCode = 2;
});
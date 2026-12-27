#!/usr/bin/env node
/**
 * tools/release/bundle.mjs — bundler tự viết cho Q1C mục 2 (không cài gói
 * mới từ mạng: máy không có esbuild/rollup nên viết bộ gộp module nhỏ).
 *
 * Gộp toàn bộ JS của game (các file src + các module three addon đang dùng
 * + three.module.min.js) thành MỘT file ES module duy nhất, kiểu registry
 * lười thực thi:
 *   __M[key] = factory từng module (chỉ chạy khi __req lần đầu)
 *   __req(k) = trả namespace của module k, có cache
 *   __dyn(spec, importer) = thay import() động: module không có trong
 *            bundle => Promise reject (src/main.js mod() bắt lại được)
 *
 * Dạng cú pháp được hỗ trợ (đã kiểm đếm thực tế trên repo, xem test):
 *   import:    * as NS | { a, b as c } (1 dòng hoặc nhiều dòng) | side-effect
 *   export:    function | async function | const | let | var | class | { A, B }
 *   import():  chuyển thành __dyn(...) — 4 chỗ trong src
 *   three.module.min.js: một export{A as B,...} cuối file -> Object.assign(__ex,{...})
 * Dạng ngoài các dạng trên => lỗi cứng (build fail to rõ, không âm thầm bỏ code).
 * Named import là destructuring snapshot: an toàn vì graph đã kiểm không có
 * vòng (0 cycle) và không có export let/var bị gán lại.
 *
 * Dùng: node tools/release/bundle.mjs <thư-mục-nguồn> <file-ra.js>
 * Thành công: exit 0, in "BUNDLE_OK modules=N src=N1 jsm=N2 bytes=B sha=<12hex>".
 * globalThis.__HN_DRYRUN=true => không chạy entry (dùng cho test trong node).
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';
import { createHash } from 'node:crypto';

const HN_COMMIT = process.env.HN_COMMIT || 'dev';

// ------------------------------------------------------------------- helpers
function walk(dir) {
  const res = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) res.push(...walk(p));
    else if (name.endsWith('.js')) res.push(p);
  }
  return res;
}

function readSource(p) {
  return readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
}

function normPath(p) {
  const out = [];
  for (const s of p.split('/')) {
    if (s === '' || s === '.') continue;
    if (s === '..') { if (out.length === 0) return null; out.pop(); continue; }
    out.push(s);
  }
  return out.join('/');
}

// Lưu ý: hàm này зерка __resolve trong PRELUDE runtime bên dưới;
// sửa một bên phải sửa bên kia.
function resolveKey(spec, importer) {
  if (typeof spec !== 'string' || spec === '') return null;
  const q = spec.indexOf('?'); if (q >= 0) spec = spec.slice(0, q);
  const h = spec.indexOf('#'); if (h >= 0) spec = spec.slice(0, h);
  if (spec === 'three') return 'three';
  if (spec.lastIndexOf('three/addons/', 0) === 0) return normPath('assets/three/jsm/' + spec.slice(12));
  if (spec.lastIndexOf('./', 0) === 0 || spec.lastIndexOf('../', 0) === 0) {
    if (!importer) return null;
    const dir = importer.lastIndexOf('/') >= 0 ? importer.slice(0, importer.lastIndexOf('/') + 1) : '';
    return normPath(dir + spec);
  }
  return null;
}

// Trích mọi 'spec' từ import/export/import() để đi_closure. Over-collect từ
// string là chấp nhận được: file không tồn tại sẽ được bỏ qua.
function extractSpecs(src) {
  const specs = [];
  let m;
  const res = [
    [/\bfrom\s*['"]([^'"]+)['"]/g, 1],
    [/(^|[^\w$.])import\s*['"]([^'"]+)['"]/g, 2],
    [/(^|[^\w$.])import\(\s*['"]([^'"]+)['"]\s*\)/g, 2],
  ];
  for (const [re, g] of res) while ((m = re.exec(src))) specs.push(m[g]);
  return specs;
}

function isIdChar(c) { return /[A-Za-z0-9_$]/.test(c || ''); }

// ------------------------------------------------- runtime prelude (đưa vào output)
const PRELUDE = `
// --- Registry runtime (bundle.mjs sinh ra — đừng sửa tay) ---
const __M = Object.create(null);
const __C = new Map();
function __req(k) {
  if (__C.has(k)) return __C.get(k);
  const f = __M[k];
  if (!f) throw new Error('module missing: ' + k);
  const ex = {};
  __C.set(k, ex); // cache trước khi chạy factory: an toàn nếu graph có vòng
  try { f(ex); } catch (e) { __C.delete(k); throw e; } // retry sẽ chạy lại factory
  return ex;
}
function __norm(p) {
  const out = [];
  const segs = p.split('/');
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s === '' || s === '.') continue;
    if (s === '..') { if (out.length === 0) return null; out.pop(); continue; }
    out.push(s);
  }
  return out.join('/');
}
function __resolve(spec, importer) {
  if (typeof spec !== 'string' || spec === '') return null;
  const q = spec.indexOf('?'); if (q >= 0) spec = spec.slice(0, q);
  const h = spec.indexOf('#'); if (h >= 0) spec = spec.slice(0, h);
  if (spec === 'three') return 'three';
  if (spec.lastIndexOf('three/addons/', 0) === 0) return __norm('assets/three/jsm/' + spec.slice(12));
  if (spec.lastIndexOf('./', 0) === 0 || spec.lastIndexOf('../', 0) === 0) {
    if (!importer) return null;
    const dir = importer.lastIndexOf('/') >= 0 ? importer.slice(0, importer.lastIndexOf('/') + 1) : '';
    return __norm(dir + spec);
  }
  return null;
}
function __dyn(spec, importer) {
  const k = __resolve(spec, importer);
  if (k === null || !__M[k]) return Promise.reject(new Error('module missing: ' + String(spec)));
  try { return Promise.resolve(__req(k)); } catch (e) { return Promise.reject(e); }
}
`;
// ---------------------------------------------------- chuyển đổi thân module
const files = new Map();

function reqKey(spec, lineNo, key) {
  const rk = resolveKey(spec, key);
  if (rk === null || !files.has(rk)) {
    throw new Error(key + ':' + lineNo + ": không resolve được '" + spec + "' (không có trong bundle)");
  }
  return rk;
}

function checkTokens(key, src) {
  if (/__req\b|__dyn\b|__M\b|__C\b|__ex\b|__norm\b|__resolve\b|__HN_BUNDLE|__HN_DRYRUN/.test(src)) {
    throw new Error(key + ': dùng trùng tên nội bộ runtime (__req/__dyn/__M/__C/__ex/...)');
  }
}

function parseNamed(inner, key, lineNo) {
  const cleaned = inner.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');
  const parts = [];
  for (let seg of cleaned.split(',')) {
    seg = seg.trim();
    if (!seg) continue;
    const mm = /^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/.exec(seg);
    if (mm) { parts.push(mm[1] + ': ' + mm[2]); continue; }
    if (/^[A-Za-z_$][\w$]*$/.test(seg)) { parts.push(seg); continue; }
    throw new Error(key + ':' + lineNo + ": named import không hỗ trợ '" + seg + "'");
  }
  if (!parts.length) throw new Error(key + ':' + lineNo + ': named import rỗng');
  return parts.join(', ');
}

// export const A = 1, B = 2;  -> tên thứ hai trở đi (dấu phẩy ở ngoài cùng, trên cùng dòng)
function moreNames(line) {
  const names = []; let d = 0;
  for (let j = 0; j < line.length; j++) {
    const c = line[j];
    if (c === '"' || c === "'" || c === '`') { try { j = skipStr(line, j) - 1; } catch (e) { break; } continue; }
    if (c === '/' && line[j + 1] === '/') break;
    if (c === '(' || c === '[' || c === '{') d++;
    else if (c === ')' || c === ']' || c === '}') d--;
    else if (c === ';' && d === 0) break;
    else if (c === ',' && d === 0) { const m = /^\s*([A-Za-z_$][\w$]*)\s*(=(?!=|>)|,|;|$)/.exec(line.slice(j + 1)); if (m) names.push(m[1]); }
  }
  return names;
}

// mọi tên được import phải thật sự được export: thiếu thì trong game nó thành undefined mà không báo gì
const EXPORTED = new Map(), WANTED = [];
function checkImports() {
  const bad = WANTED.filter(([rk, n]) => EXPORTED.has(rk) && !EXPORTED.get(rk).includes(n));
  if (bad.length) throw new Error('import tên không được export: ' + bad.map(([rk, n, at]) => at + " cần '" + n + "' từ " + rk).join('; '));
}

function transformModule(key, src) {
  const lines = src.split('\n');
  const out = [];
  const exp = [];
  let codeSeen = false;
  let i = 0;
  const isBlankOrComment = (l) => {
    const t = l.trim();
    return t === '' || t.indexOf('//') === 0 || t.indexOf('/*') === 0 || t.indexOf('*') === 0;
  };
  while (i < lines.length) {
    const line = lines[i];
    // ---- import { ... } from '...' (1 dòng hoặc nhiều dòng)
    if (/^import\s*\{/.test(line)) {
      const one = /^import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?\s*$/.exec(line);
      let names, spec, end = i;
      if (one) {
        names = one[1]; spec = one[2];
      } else {
        let j = i;
        while (j + 1 < lines.length && !/\}\s*from\s*['"][^'"]+['"]\s*;?\s*$/.test(lines[j])) j++;
        const block = lines.slice(i, j + 1).join('\n');
        const fm = /^import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?\s*$/.exec(block);
        if (!fm) throw new Error(key + ':' + (i + 1) + ': import block thiếu đóng/malformed');
        names = fm[1]; spec = fm[2]; end = j;
      }
      if (codeSeen) throw new Error(key + ':' + (i + 1) + ': import sau code (bundler giả định import nằm trên đầu file)');
      const rk = reqKey(spec, i + 1, key);
      const pn = parseNamed(names, key, i + 1);
      for (const s of pn.split(', ')) WANTED.push([rk, s.split(':')[0], key + ':' + (i + 1)]);
      out.push('const { ' + pn + ' } = __req(' + JSON.stringify(rk) + ');');
      i = end + 1;
      continue;
    }
    // ---- import * as NS from '...'
    if (/^import\s+\*/.test(line)) {
      const mm = /^import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s*['"]([^'"]+)['"]\s*;?\s*$/.exec(line);
      if (!mm) throw new Error(key + ':' + (i + 1) + ': namespace import malformed');
      if (codeSeen) throw new Error(key + ':' + (i + 1) + ': import sau code');
      const rk = reqKey(mm[2], i + 1, key);
      out.push('const ' + mm[1] + ' = __req(' + JSON.stringify(rk) + ');');
      i++; continue;
    }
    // ---- import '...' (side-effect)
    if (/^import\s*['"]/.test(line)) {
      const mm = /^import\s*['"]([^'"]+)['"]\s*;?\s*$/.exec(line);
      if (!mm) throw new Error(key + ':' + (i + 1) + ': side-effect import malformed');
      if (codeSeen) throw new Error(key + ':' + (i + 1) + ': import sau code');
      const rk = reqKey(mm[1], i + 1, key);
      out.push('__req(' + JSON.stringify(rk) + ');');
      i++; continue;
    }
    if (/^import\b/.test(line)) throw new Error(key + ':' + (i + 1) + ': import dạng không hỗ trợ: ' + line.trim().slice(0, 90));
    // ---- export function|async function|const|let|var|class NAME
    let m = /^export\s+(async\s+function|function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/.exec(line);
    if (m) {
      exp.push(m[2]);
      if (/^(const|let|var)$/.test(m[1])) exp.push(...moreNames(line));
      out.push(line.replace(/^export\s+/, ''));
      codeSeen = true; // export function/const/... là code: import sau đó phải fail to rõ
      i++; continue;
    }
    // ---- export { A, B }; (1 hoặc nhiều dòng)
    if (/^export\s*\{/.test(line)) {
      let j = i;
      const isEnd = (l) => /;\s*$/.test(l.trim());
      if (!isEnd(lines[j])) { while (j + 1 < lines.length && !isEnd(lines[j])) j++; }
      const block = lines.slice(i, j + 1).join('\n').trim();
      const fm = /^export\s*\{([\s\S]*?)\}\s*;?\s*$/.exec(block);
      if (!fm) throw new Error(key + ':' + (i + 1) + ': export block malformed');
      for (let seg of fm[1].split(',')) {
        seg = seg.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '').trim();
        if (!seg) continue;
        if (!/^[A-Za-z_$][\w$]*$/.test(seg)) throw new Error(key + ':' + (i + 1) + ": export specifier không hỗ trợ '" + seg + "' (re-export/rename)");
        exp.push(seg);
      }
      i = j + 1; continue;
    }
    if (/^export\b/.test(line)) throw new Error(key + ':' + (i + 1) + ': export dạng không hỗ trợ: ' + line.trim().slice(0, 90));
    if (!isBlankOrComment(line)) codeSeen = true;
    out.push(line);
    i++;
  }
  EXPORTED.set(key, exp);
  let body = out.join('\n');
  if (/\bimport\.meta\b/.test(body)) throw new Error(key + ': import.meta không hỗ trợ');
  // import() động -> __dyn: chỉ chạy scanner cho module thật sự có import(
  // (hiện là src/main.js và src/addons/gfx.js) để không đụng body các module khác.
  if (/(^|[^\w$.])import\s*\(/.test(body)) body = transformDyn(body, key).code;
  if (exp.length) body += '\n' + exp.map((nm) => '__ex.' + nm + ' = ' + nm + ';').join('\n') + '\n';
  return body;
}

// ------------------------------------------------- scanner import() -> __dyn
function skipStr(code, i) {
  // code[i] là quote mở; trả về index sau quote đóng
  const q = code[i];
  let j = i + 1;
  while (j < code.length) {
    const c = code[j];
    if (c === '\\') { j += 2; continue; }
    if (c === q) return j + 1;
    if (q === '`' && c === '$' && code[j + 1] === '{') {
      let depth = 1; j += 2;
      while (j < code.length && depth > 0) {
        const d = code[j];
        if (d === '"' || d === "'" || d === '`') { j = skipStr(code, j); continue; }
        if (d === '{') depth++;
        else if (d === '}') depth--;
        j++;
      }
      continue;
    }
    j++;
  }
  throw new Error('string literal chưa đóng trong nguồn');
}

function matchParen(code, open) {
  // code[open] === '('; trả về index của ')' khớp
  let depth = 0, j = open;
  while (j < code.length) {
    const c = code[j];
    if (c === '"' || c === "'" || c === '`') { j = skipStr(code, j); continue; }
    if (c === '/' && code[j + 1] === '/') { const k = code.indexOf('\n', j); if (k < 0) throw new Error('import() thiếu )'); j = k; continue; }
    if (c === '/' && code[j + 1] === '*') { const k = code.indexOf('*/', j + 2); if (k < 0) throw new Error('import() thiếu )'); j = k + 2; continue; }
    if (c === '(') depth++;
    else if (c === ')') { depth--; if (depth === 0) return j; }
    j++;
  }
  throw new Error('import() thiếu )');
}

function transformDyn(code, key) {
  let out = '';
  let i = 0;
  const n = code.length;
  let count = 0;
  while (i < n) {
    const c = code[i];
    if (c === '/' && code[i + 1] === '/') {
      const j = code.indexOf('\n', i); const e = j < 0 ? n : j;
      out += code.slice(i, e); i = e; continue;
    }
    if (c === '/' && code[i + 1] === '*') {
      const j = code.indexOf('*/', i + 2); const e = j < 0 ? n : j + 2;
      out += code.slice(i, e); i = e; continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const j = skipStr(code, i);
      out += code.slice(i, j); i = j; continue;
    }
    if (c === 'i' && (i === 0 || !isIdChar(code[i - 1])) && code.startsWith('import', i) && !isIdChar(code[i + 6])) {
      const after = code.slice(i + 6);
      const wm = /^\s*/.exec(after)[0];
      if (after[wm.length] === '(') {
        const open = i + 6 + wm.length;
        const close = matchParen(code, open);
        const expr = code.slice(open + 1, close);
        out += '__dyn(' + expr + ', ' + JSON.stringify(key) + ')';
        count++;
        i = close + 1; continue;
      }
      if (/^\s*\.\s*meta\b/.test(after)) throw new Error(key + ': import.meta không hỗ trợ');
    }
    out += c; i++;
  }
  return { code: out, count };
}

// --------------------------------------------- three.module.min.js transform
function transformThree(src) {
  const trimmed = src.replace(/\s+$/, '');
  const m = /export\s*\{([^{}]*)\}\s*;?$/.exec(trimmed);
  if (!m) throw new Error('three: không tìm thấy export{...} cuối file');
  const nExp = (trimmed.match(/\bexport\b/g) || []).length;
  if (nExp !== 1) throw new Error('three: mong đợi đúng 1 lệnh export, thấy ' + nExp);
  if (/(^|[^\w$.])import\s*[({'"*]/.test(trimmed) || /(^|[^\w$.])import\(\s*['"]/.test(trimmed)) {
    throw new Error('three: gặp lệnh import trong three.module.min.js');
  }
  if (/\bimport\.meta\b/.test(trimmed)) throw new Error('three: import.meta không hỗ trợ');
  const pairs = [];
  for (let seg of m[1].split(',')) {
    seg = seg.trim();
    if (!seg) continue;
    const mm = /^([A-Za-z_$][\w$]*)\s+as\s+([A-Za-z_$][\w$]*)$/.exec(seg);
    if (mm) { pairs.push(mm[2] + ': ' + mm[1]); continue; }
    if (/^[A-Za-z_$][\w$]*$/.test(seg)) { pairs.push(seg + ': ' + seg); continue; }
    throw new Error('three: export specifier không hỗ trợ ' + seg);
  }
  if (!pairs.length) throw new Error('three: export list rỗng');
  return trimmed.slice(0, m.index) + 'Object.assign(__ex, {' + pairs.join(', ') + '});\n';
}

// --------------------------------------------------------------------- main
function main() {
  const [rootArg, outArg] = process.argv.slice(2);
  if (!rootArg || !outArg) {
    console.error('usage: node tools/release/bundle.mjs <thư-mục-nguồn> <file-ra.js>');
    process.exit(2);
  }
  const root = resolvePath(rootArg);

  // 1) đọc toàn bộ src + three min
  const srcDir = join(root, 'src');
  const srcFiles = walk(srcDir);
  if (!srcFiles.length) throw new Error('không có file .js nào trong ' + srcDir);
  for (const p of srcFiles) files.set(p.slice(root.length + 1), { path: p, src: readSource(p) });
  const threePath = join(root, 'assets', 'three', 'build', 'three.module.min.js');
  files.set('three', { path: threePath, src: readSource(threePath) });

  //parity REVISION: bản min (được gộp) phải cùng version với bản full (repo dùng)
  try {
    const rv = (s) => { const mm = /REVISION\s*=\s*['"]([^'"]+)['"]/.exec(s); return mm ? mm[1] : null; };
    const rMin = rv(files.get('three').src);
    const rFull = rv(readFileSync(join(root, 'assets', 'three', 'build', 'three.module.js'), 'utf8'));
    if (rMin && rFull && rMin !== rFull) throw new Error('three REVISION lệch: min=' + rMin + ' full=' + rFull);
  } catch (e) {
    if (/REVISION lệch|mismatch/.test(String(e && e.message))) throw e;
    // thiếu three.module.js (fixture test): bỏ qua
  }

  // 2) closure đi vào assets/three/jsm/: theo spec tĩnh + động
  let grew = true;
  while (grew) {
    grew = false;
    for (const [key, rec] of Array.from(files)) {
      for (const spec of extractSpecs(rec.src)) {
        const rk = resolveKey(spec, key);
        if (rk === null || files.has(rk)) continue;
        if (rk.lastIndexOf('assets/three/jsm/', 0) !== 0) continue; // src/three đã gồm hết
        let s;
        try { s = readFileSync(join(root, rk), 'utf8'); } catch (e) { continue; } // over-collect: bỏ qua
        files.set(rk, { path: join(root, rk), src: s.replace(/\r\n/g, '\n') });
        grew = true;
      }
    }
  }

  // 3) kiểm định: import('literal') trong src phải có trong bundle;
  //    mod('literal') trong src/main.js cũng vậy
  for (const [key, rec] of files) {
    if (key.lastIndexOf('src/', 0) !== 0) continue;
    let m;
    const re = /(^|[^\w$.])import\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((m = re.exec(rec.src))) {
      const rk = resolveKey(m[2], key);
      if (rk === null || !files.has(rk)) throw new Error(key + ": import() động trỏ ra ngoài bundle: " + m[2]);
    }
    if (key === 'src/main.js') {
      const rem = /\bmod\(\s*'([^']+)'/g;
      while ((m = rem.exec(rec.src))) {
        const rk = resolveKey(m[1], key);
        if (rk === null || !files.has(rk)) throw new Error('src/main.js: tham số mod() không có trong bundle: ' + m[1]);
      }
    }
  }

  // 4) chuyển đổi
  for (const [key, rec] of files) checkTokens(key, rec.src);
  const bodies = new Map();
  for (const [key, rec] of files) {
    if (key === 'three') continue;
    bodies.set(key, transformModule(key, rec.src));
  }
  checkImports();
  const threeBody = transformThree(files.get('three').src);

  // 5) phát hành output: keys sắp alphabet => output tất định => hash ổn định
  const parts = [];
  parts.push(
    '// ============================================================================\n' +
    '// Bundle phát hành "Phố Hà Nội: Ride or Die" — toàn bộ JS game gộp 1 file.\n' +
    '// Sinh tự động bởi tools/release/bundle.mjs từ commit ' + HN_COMMIT + ' — KHÔNG SỬA TAY.\n' +
    "// Registry lười: __req(key) chạy factory module lần đầu rồi cache.\n" +
    "// import() động -> __dyn(spec, importer): thiếu module => reject => mod()\n" +
    "// trong src/main.js warn 'module missing' (giữ hành vi cũ).\n" +
    '// ============================================================================'
  );
  parts.push(PRELUDE);
  const keys = Array.from(files.keys()).sort();
  for (const key of keys) {
    const body = key === 'three' ? threeBody : bodies.get(key);
    const fname = '__hn_mod_' + key.replace(/[^A-Za-z0-9]+/g, '_');
    parts.push('__M[' + JSON.stringify(key) + '] = function ' + fname + '(__ex) {\n' + body + '\n};');
  }
  parts.push('globalThis.__HN_BUNDLE = { req: __req, dyn: __dyn, keys: Object.keys(__M) };');
  parts.push("if (globalThis.__HN_DRYRUN !== true) __req('src/main.js');");
  const outStr = parts.join('\n');
  writeFileSync(outArg, outStr);

  // 6) báo cáo
  let nSrc = 0, nJsm = 0, bSrc = 0, bJsm = 0, bThree = 0;
  for (const [k, rec] of files) {
    const b = Buffer.byteLength(rec.src);
    if (k === 'three') bThree = b;
    else if (k.lastIndexOf('assets/three/jsm/', 0) === 0) { nJsm++; bJsm += b; }
    else { nSrc++; bSrc += b; }
  }
  const sha = createHash('sha256').update(outStr).digest('hex').slice(0, 12);
  const bytes = Buffer.byteLength(outStr);
  console.log('bundle.mjs: ' + nSrc + ' src + ' + nJsm + ' jsm + three(min, inlined) = ' + files.size + ' modules');
  console.log('  src ' + bSrc + ' B | jsm ' + bJsm + ' B | three ' + bThree + ' B -> out ' + bytes + ' B');
  console.log('BUNDLE_OK modules=' + files.size + ' src=' + nSrc + ' jsm=' + nJsm + ' bytes=' + bytes + ' sha=' + sha);
}

try {
  main();
} catch (e) {
  console.error('bundle.mjs FAIL: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
}

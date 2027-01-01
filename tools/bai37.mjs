// tools/bai37.mjs — kiểm tra bộ 37 bài (VIEC 37 bài, mục 5).
// Chạy: node tools/bai37.mjs   (không dependency, không cần trình duyệt)
//
// src/*.js không có package.json type:module nên không import trực tiếp được
// trong node; tool này chép src/ ra thư mục tạm kèm package.json
// {"type":"module"} rồi import story_data.js từ đó (waymark.js cần ../core).
import { readFileSync, readdirSync, cpSync, writeFileSync, mkdtempSync, rmSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';

const __dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dir, '..');
const addons = path.join(root, 'src', 'addons');

// ---- danh sách CHUẨN theo VIEC.md ----
const EXPECT = [
  ['Hàng xóm Phố Cổ', ['ch1m1', 'ch1m3', 'ch4m19', 'ch5m24', 'ch8m40']],
  ['Quán xá', ['ch2m6', 'ch2m9', 'ch5m21', 'ch5m22', 'ch5m25', 'ch11m52']],
  ['Chạy xe kiếm cơm', ['ch1m2', 'ch1m5', 'ch3m11', 'ch3m12', 'ch4m16', 'ch4m17', 'ch4m20']],
  ['Hẹn hò, bán hàng', ['ch3m14', 'ch3m15', 'ch6m26', 'ch6m28']],
  ['Đường đua', ['ch3m13', 'ch7m31', 'ch7m32', 'ch7m33', 'ch7m34', 'ch11m53']],
  ['Chuyện trời ơi', ['ch9m42', 'ch9m44', 'ch8m36', 'ch9m41', 'ch8m39', 'ch8m38', 'ch5m23']],
];
const EXPECT_IDS = EXPECT.flatMap(([, ids]) => ids).sort((a, b) => a.split('m')[1] - b.split('m')[1]);
// ch11m52 joined the game last: it is the last number
EXPECT_IDS.push(...EXPECT_IDS.splice(EXPECT_IDS.indexOf('ch11m52'), 1));
const REMOVED = ['ch2m7', 'ch1m4', 'ch8m37', 'ch2m8', 'ch2m10', 'ch4m18', 'ch6m27', 'ch6m29', 'ch6m30', 'ch7m35',
  'ch9m43', 'ch9m45', 'ch10m46', 'ch10m47', 'ch10m48', 'ch10m49', 'ch10m50'];
const REMOVED_FILES = ['tro_cuopghe.js', 'hinh_m07.js', 'tro_keoco.js', 'tro_flycam.js', 'hinh_m37.js', 'story_ch10.js', 'story_ending.js'];
// type/spot do chính story.js (engine) xử lý, không nằm trong TYPES/SPOTS registry:
// bread/taxi_map/taxi_chain5 — story.js initBread/initTaxiMap/initChain;
// hangbo/hangma/hangda/nguyenhuuhan/holuom/longbien — resolveSpot fallback.
const ENGINE_TYPES = ['bread', 'taxi_map', 'taxi_chain5'];
const ENGINE_SPOTS = ['hangbo', 'hangma', 'hangda', 'nguyenhuuhan', 'holuom', 'longbien'];
// 2 bài có "lời thắng" là thoại trong game chạy trước K.succeed() (data success:[]
// nguyên văn từ trước; VIEC cấm đổi lời thoại nên KHÔNG thêm dòng mới):
//   ch2m9 — thoại cãi Rô/M10 + luân lưu (tro_luanluu) rồi mới succeed
//   ch8m39 — thoại Thắm (thamTalk, story_ch8.js) rồi K.succeed([])
const TALK_WIN = ['ch2m9', 'ch8m39', 'ch11m53'];   // ch11m53: Tùng talks in tro_catuidui before succeed([])

let fails = 0;
const bad = (msg) => { fails++; console.log('FAIL:', msg); };

// ---- 1. import dữ liệu thật từ bản sao tạm ----
const tmp = mkdtempSync(path.join(os.tmpdir(), 'bai37-'));
try {
  cpSync(path.join(root, 'src'), path.join(tmp, 'src'), { recursive: true });
  writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  // art files import 'three' by name: give node the same copy the game uses
  const tm = path.join(tmp, 'node_modules', 'three');
  cpSync(realpathSync(path.join(root, 'assets/three/build')), tm, { recursive: true });
  cpSync(realpathSync(path.join(root, 'assets/three/jsm')), path.join(tm, 'addons'), { recursive: true });
  writeFileSync(path.join(tm, 'package.json'), '{"type":"module","main":"three.module.js"}');
  const D = await import(path.join(tmp, 'src', 'addons', 'story_data.js'));

  // one flat list: every mission once, numbered 1, 2, 3...
  if (D.CHAPTERS.length !== 1) bad('số nhóm = ' + D.CHAPTERS.length + ' (mong đợi 1)');
  const flat = D.CHAPTERS[0].missions.map((m) => m.id);
  if (JSON.stringify(flat) !== JSON.stringify(EXPECT_IDS)) bad('sai thứ tự: ' + flat.join(','));
  D.CHAPTERS[0].missions.forEach((m, i) => { if (m.no !== i + 1) bad(m.id + ': số ' + m.no + ' ≠ ' + (i + 1)); });
  if (flat.length !== 35) bad('tổng số bài = ' + flat.length + ' (mong đợi 35)');
  if (new Set(flat).size !== flat.length) bad('trùng id trong CHAPTERS');
  if (EXPECT_IDS.some((id) => !flat.includes(id))) bad('thiếu id: ' + EXPECT_IDS.filter((id) => !flat.includes(id)).join(','));
  if (flat.some((id) => REMOVED.includes(id))) bad('còn id đã xoá trong CHAPTERS');

  // mỗi bài: type có trong TYPES, spot có trong SPOTS, intro + success
  for (const g of D.CHAPTERS) for (const m of g.missions) {
    if (!m) continue;
    if (!m.type || (!D.TYPES[m.type] && !ENGINE_TYPES.includes(m.type))) bad(`${m.id}: type "${m.type}" không có trong TYPES`);
    if (!m.giver || !m.giver.spot || (!D.SPOTS[m.giver.spot] && !ENGINE_SPOTS.includes(m.giver.spot))) bad(`${m.id}: spot "${m.giver && m.giver.spot}" không có trong SPOTS`);
    const intro = typeof m.intro === 'function' ? m.intro({ done: [] }) : m.intro;
    if (!Array.isArray(intro) || intro.length === 0) bad(`${m.id}: thiếu lời mở (intro)`);
    if ((!Array.isArray(m.success) || m.success.length === 0) && !TALK_WIN.includes(m.id)) bad(`${m.id}: thiếu lời thắng (success)`);
    if (!m.title) bad(`${m.id}: thiếu title`);
    if (typeof m.intro !== 'function' && typeof m.intro === 'object') {
      for (const l of (m.intro || [])) if (!l || !l.vi) bad(`${m.id}: dòng intro thiếu vi`);
    }
  }
  // bài 32: intro hàm — có câu "tại gió" khi đã thắng ch7m31, không khi chưa
  const m32 = D.CHAPTERS.flatMap((g) => g.missions).find((m) => m.id === 'ch7m32');
  if (m32) {
    const withWin = m32.intro({ done: ['ch7m31'] });
    const without = m32.intro({ done: [] });
    if (!String(withWin[0].vi).includes('tại gió')) bad('ch7m32: thiếu câu "tại gió" khi đã thắng 31');
    if (String(without[0].vi).includes('tại gió')) bad('ch7m32: vẫn có câu "tại gió" khi chưa thắng 31');
    if (without.length !== withWin.length - 1) bad('ch7m32: nhánh chưa-thắng-31 phải bỏ đúng 1 câu');
  } else bad('thiếu ch7m32');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// ---- 2. không file src/ nào còn nhắc 13 id đã xoá ----
const srcFiles = [];
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) srcFiles.push(p);
  }
})(path.join(root, 'src'));
for (const f of srcFiles) {
  const txt = readFileSync(f, 'utf8');
  for (const id of REMOVED) {
    const lines = txt.split('\n');
    lines.forEach((ln, i) => { if (ln.includes(id)) bad(`${path.relative(root, f)}:${i + 1} còn nhắc ${id}`); });
  }
}

// ---- 3. import không trỏ vào file đã xoá ----
for (const f of srcFiles) {
  const txt = readFileSync(f, 'utf8');
  for (const rf of REMOVED_FILES) {
    const base = rf.replace(/\.js$/, '');
    txt.split('\n').forEach((ln, i) => {
      if (/^\s*import\b/.test(ln) && ln.includes(base)) bad(`${path.relative(root, f)}:${i + 1} import vào file đã xoá (${rf})`);
    });
    if (readdirSync(addons).includes(rf)) bad(`còn file ${rf} trong src/addons`);
  }
}

console.log(fails === 0 ? 'PASS: 35 bài OK, không còn vết 13 bài đã bỏ' : `CO ${fails} LỖI`);
process.exit(fails === 0 ? 0 : 1);
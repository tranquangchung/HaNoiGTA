// three_loader.mjs — Node 16 ESM loader cho test headless (Q1 TICH HOP).
// Map specifier trần 'three' và 'three/addons/*' về đúng bộ three.js trong
// assets/three/ (giống importmap của index.html), và ép format:'module' cho
// mọi file .js vì project không có package.json "type": "module" (Node sẽ
// hiểu .js là CommonJS → hỏng import ESM của src/ và assets/three/).
// Không thêm thư viện nào — chỉ dùng node:url + node:path.
//
// Cách chạy:
//   node --experimental-loader ./tools/three_loader.mjs tools/story_city_test.mjs
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'three') {
    return {
      url: pathToFileURL(path.join(ROOT, 'assets/three/build/three.module.js')).href,
      format: 'module',
      shortCircuit: true,
    };
  }
  if (specifier.startsWith('three/addons/')) {
    const rel = specifier.slice('three/addons/'.length);
    return {
      url: pathToFileURL(path.join(ROOT, 'assets/three/jsm', rel)).href,
      format: 'module',
      shortCircuit: true,
    };
  }
  // Chu y: tren Node 16, nextResolve() tra ve Promise -> phai await.
  const res = await nextResolve(specifier, context);
  // src/*.js va assets/three/*.js la ESM nhung project khong co
  // package.json "type": "module" -> Node nhan dien nham la CommonJS.
  if (res && res.url && res.url.endsWith('.js')) res.format = 'module';
  return res;
}
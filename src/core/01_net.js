// 01_net.js — LOI #39 / Q1C mục 4: lớp tự tải lại trên fetch.
// Mạng thật làm ~2% request hỏng (522, rớt kết nối, treo >5s). Wrapper GET:
// mỗi lần thử có cửa sổ 6 giây (AbortController); lỗi mạng, abort do treo,
// hoặc 5xx (gồm 522 của Cloudflare) -> thử lại với URL bust ?hnR=N vì Chromium
// nhớ URL lỗi trong suốt tuổi tài liệu. Tối đa 3 lần thử lại. 404/403 KHÔNG
// retry (file thật sự không có — retry chỉ tổ tốn thời gian).
// Giới hạn chấp nhận: chỉ GET (POST không replay được body), và thẻ IMG
// không đi qua fetch nên không được wrapper này phủ.
const HANG_MS = 6000, MAXR = 3;
let bustN = 0;

function netBust(raw) {
  try {
    const u = new URL(raw, location.href);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (u.origin !== location.origin) return null;   // ngoài origin: để nguyên
    const join = u.search ? '&' : '?';
    bustN++;
    return u.pathname + u.search + join + 'hnR=' + bustN;
  } catch (e) { return null; }
}

const W = typeof window !== 'undefined' ? window : null;
if (W && W.fetch) {
  const origFetch = W.fetch.bind(W);
  W.fetch = function (input, init) {
    init = init || {};
    const m = String(init.method || (input && input.method) || 'GET').toUpperCase();
    if (m !== 'GET') return origFetch(input, init);          // không replay được body
    const sig = init.signal || (input && input.signal);
    if (sig) return origFetch(input, init);                  // caller tự abort: không xen vào
    const raw = typeof input === 'string' ? input : (input && input.url) || '';
    if (!raw) return origFetch(input, init);
    let attempt = 0;
    const wait = () => new Promise((r) => setTimeout(r, 120));
    const step = () => {
      const url = attempt === 0 ? raw : netBust(raw);
      if (!url) return origFetch(input, init);               // blob:/data:/khác: để nguyên
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), HANG_MS);
      return origFetch(url, Object.assign({}, init, { signal: ctrl.signal })).then(
        (res) => {
          clearTimeout(timer);
          if (res && res.status >= 500 && res.status < 600 && attempt < MAXR) {
            attempt++;
            return wait().then(step);
          }
          return res;
        },
        (err) => {
          clearTimeout(timer);
          if (attempt < MAXR) { attempt++; return wait().then(step); }
          throw err;
        });
    };
    return step();
  };
}
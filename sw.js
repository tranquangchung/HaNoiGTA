/* LOI #39(a): service worker — "retry proxy" cho mạng chập chờn.
   Vấn đề đã đo thực tế (probe CDP): khi fetch một URL trong graph module
   bị lỗi (522, treo→abort), Chromium ghi nhớ URL đó là LỖI trong suốt tuổi
   tài liệu — import() lại cùng URL không re-fetch, và dependency chung thì
   không cứu nổi bằng cách bust URL (?r=N), chỉ reload tài liệu mới sạch.
   Service worker ngồi giữa mọi request same-origin GET (trừ 2 URL harness
   QA — xem bypass trong fetch handler): lỗi mạng / 5xx được thử lại ngay
   trong worker, nên module map của trang chỉ thấy response cuối cùng —
   không còn taint, không cần reload. Đã kiểm chứng: modulepreload và
   import() đều đi qua fetch handler của SW (kể cả khi CDP bật
   setCacheDisabled).
   KHÔNG lưu cache: response trả thẳng như mạng thật, deploy mới không bao
   giờ bị stale. Trang đầu tiên (SW chưa kịp active) vẫn dùng retry URL bust
   + auto-reload trong index.html/main.js như cũ — SW là lớp phục hồi chính,
   không phải lớp duy nhất. */
'use strict';

var RETRIES = 4;            // sau lần gọi đầu: tối đa 4 thử lại (5 attempt)
var ATTN_TIMEOUT = 30000;   // mỗi attempt: 30s không có response thì abort, thử lại
                            // (file lớn nhất repo 2.5MB — 30s đủ cho mạng ≥0.7Mbps;
                            //  treo vô hạn thật sự cũng được cứu vì abort → retry)

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;                    // chỉ GET; còn lại để nguyên
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;     // cross-origin: không đụng
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;  // blob:/data:/…
  // Bypass 2 URL harness QA: lib.py patched() dùng CDP Fetch interception ở
  // Response stage với pattern *src/main.js* + *addons/story.js* để cài hook
  // (__cur/__step/__frame). Nếu SW trả response thì interception cấp trang
  // không thấy → hook không cài → mọi mission fail (R22 @ 38a80216: 50/50
  // "window.__cur is not a function"). Khớp substring trên URL đầy đủ đúng
  // nghĩa glob *X* — mọi URL harness sẽ chặn đều đi thẳng, không qua proxy.
  // 2 file này lùi về lớp retry URL-bust sẵn có (entry index.html ×3 cho
  // main.js, mod() ×4 cho story.js) + auto-reload; còn lại nguyên bảo vệ SW.
  if (req.url.indexOf('src/main.js') !== -1 || req.url.indexOf('addons/story.js') !== -1) return;
  e.respondWith(proxy(req));
});

async function proxy(req) {
  var lastErr;
  for (var i = 0; i <= RETRIES; i++) {
    if (i > 0) await new Promise(function (r) { setTimeout(r, 150 * i); });  // 150/300/450/600 ms
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, ATTN_TIMEOUT);
    try {
      var res = await fetch(req, { signal: ctl.signal });
      clearTimeout(timer);
      if (res.status >= 500) {
        if (i < RETRIES) { try { res.body && res.body.cancel(); } catch (_) {} continue; }
        return res;                                    // 5xx cuối cùng: trả thẳng để trang xử lý
      }
      return res;                                      // 2xx/3xx/4xx: passthrough
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;                                   // lỗi mạng / abort timeout → thử lại
    }
  }
  throw lastErr;   // hết lượt: để trình duyệt xử lý như không có SW (trang sẽ retry/reload)
}
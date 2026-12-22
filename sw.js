/* LOI #39 (MO LẠI 22/12): service worker "retry proxy" đã bị BỎ HẲN.
   Điều phối đo trên mạng thật (hanoigta.pages.dev), cùng lúc: bản có SW quá
   60 giây chưa vào được game, bản bỏ SW 19 giây, bản cũ (chưa #39) 25 giây
   — SW làm tải chậm gấp 3 lần qua mạng thật. Lớp phục hồi của trang giờ là:
   modulepreload + retry URL bust (?r=N) trong trang + auto-reload (RCAP=3/tab)
   trong index.html — không còn depend vào SW.

   File này CHỈ còn một nhiệm vụ: tự gỡ registration cho các client còn giữ
   SW bản proxy cũ. Trình duyệt cập nhật script SW bằng update check (fetch
   lại sw.js) — stub này thay thế bản proxy ngay lần check đầu tiên; activate
   claim rồi unregister, từ đó client mới không còn SW. index.html cũng chạy
   getRegistrations -> unregister khi tải trang (lớp thứ hai, cho client vào
   thẳng mà chưa kịp update check). Sau khi deploy đủ lâu để mọi client dọn
   xong, file có thể xoá hẳn ở deploy sau. */
'use strict';

self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function () {
  self.clients.claim().then(function () { return self.registration.unregister(); });
});
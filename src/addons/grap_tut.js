// src/addons/grap_tut.js
// code46 VIEC#3: xong ch1m1 LẦN ĐẦU trong phiên này → dẫn chơi thử MỘT đơn Grap
// thật gần (pickup dưới 400 m). Ba câu nguyên văn, Esc bỏ qua được.
// Chỉ một lần (localStorage), save cũ đã qua ch1m1 thì không dẫn.
export function create(ctx) {
  const KEY = 'hn_c46_gaptut';
  const LINES = [
    'Bánh mì thì xong rồi, mà ví thì vẫn mỏng.',
    'Bấm I, mở Grap, bật nhận đơn. Ai gọi gì mình chở nấy.',
    'Có tiền thì ăn no, đổ đầy xăng, rồi hẵng tính chuyện lớn.',
  ];
  let inited = false, fired = false, seeking = false;

  const doneList = () => { try { return ctx.story.debug.info().done || []; } catch (e) { return []; } };

  // ép Gig cho ra đơn có quãng đến chỗ nhận dưới 400 m (make() bật wang/wkh sẵn)
  function seekNearOrder() {
    const g = ctx.gig;
    if (!g || !g.debug || typeof g.debug.make !== 'function') return;
    for (let i = 0; i < 25; i++) {
      try {
        if (!g.debug.make()) continue;
        const o = g.state && g.state.order;
        if (o && o.routeP && o.routeP.len < 400) {
          if (ctx.hud && ctx.hud.toast) ctx.hud.toast('Đơn gần nhất đây — bấm Y nhận.', 'Nearest order is up — press Y to accept.', '#8bc34a');
          return;
        }
      } catch (e) { return; }
    }
    // không tìm được đơn gần trong 25 lần: để nguyên đơn hiện tại, Gig tự lo tiếp
  }

  return {
    update() {
      if (seeking) { seeking = false; seekNearOrder(); return; }   // thoại hết → dẫn đơn gần
      if (fired) return;
      let dl;
      try {
        if (localStorage.getItem(KEY)) { fired = true; return; }   // đã dẫn rồi
      } catch (e) { /* private mode: vẫn dẫn trong phiên này */ }
      try { dl = doneList(); } catch (e) { return; }
      if (!inited) {
        inited = true;
        if (dl.includes('ch1m1')) { fired = true; return; }        // save cũ: không dẫn
      }
      if (!dl.includes('ch1m1')) return;
      try { if (ctx.story.busy()) return; } catch (e) { /* story chưa sẵn */ }
      fired = true;
      try { localStorage.setItem(KEY, '1'); } catch (e) { /* ghi không được thì thôi */ }
      seeking = false;
      ctx.story.talk(LINES.map((vi) => ({ sp: 'Minh', vi })), {
        after: () => { seeking = true; },      // đọc hết 3 câu → dẫn đơn gần
        cancel: () => { seeking = false; },    // Esc: bỏ qua hẳn
      });
      if (seeking) seekNearOrder();            // headless: after chạy ngay trong talk()
    },
  };
}
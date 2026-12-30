// story_ending.js — "KẾT — PHÒNG GIAM" (KICH_BAN_50.md) / Q1.md mục D.
// Game mở đầu và kết thúc ở cùng một chỗ: phòng giam. story.js gọi
// ctx.storyEnding.run({ctx, save, persist}) MỘT LẦN từ maybeEnding() — đúng
// một lần, vì save.ending được ghi ngay trước khi gọi. Kết lỗi không bao giờ
// được chặn chơi tự do: mọi thứ bọc guard, finish() luôn trả game về idle.
//
// Tòa đọc hồ sơ THẬT: ctx.hoso.count(kind) — chỉ đọc loại có > 0. Án tính từ
// độ dày hồ sơ (tổng số dòng sổ), tối đa 5 năm:
//   years = min(5, round((2 + 3·total/(total+60))·10)/10)
// base 2 năm cho tội chính (vận chuyển 300 túi Lui Vuiton), độ dày hồ sơ cộng
// tối đa 3 năm nữa, tiệm cận 5 nhưng không bao giờ vượt.
//
// Cảnh thăm nuôi theo tình trạng người thương (STORY_OUTLINE.md đã duyệt):
//   save.ch9.saved  -> quay lại: hóa đơn đòi tiền quà + hộp cơm
//   save.ch9.sulk   -> chia tay: chỉ Bà Tư mang trà đá; người cũ đăng Phây
//   save.ch3.love   -> vẫn yêu: trà sữa, "lần sau ra tù nhớ đổ xăng nhé"
//   (không có gì)   -> chưa từng yêu: Béo & Còi mang một ổ bánh mì
// Không có cảnh tự tử (luật đã duyệt). Bỏ qua toàn bộ bằng Esc.
//
// Có DOM -> overlay điện ảnh: Enter/talk để xem tiếp, credits tự chạy trên
// tường Phây (ctx.phay.wall()), Esc bỏ qua. Không DOM (smoke headless) ->
// run() đi hết chuỗi đồng bộ, ghi lại mọi thứ để kiểm tra; chạy với
// {manual:true} thì dừng lại để smoke tự bấm debug.step()/skip() từng bước.
// API test: ctx.storyEnding.debug.{info(), step(), skip()}.

const FALLBACK_KINDS = [
  ['redlight', '🚦 Vượt đèn đỏ', 'Red-light runs'],
  ['wheelie', '🏍️ Bốc đầu bị bắt gặp', 'Wheelies spotted'],
  ['streetrace', '🏁 Đua xe tốc độ', 'Street races'],
  ['bust', '🚔 Bị công an bắt', 'Busts'],
  ['dog', '🐕 Vụ trộm chó', 'Dog-theft jobs'],
  ['nails', '🔩 Vụ rải đinh', 'Nail-scatterer jobs'],
  ['overload', '📦 Chở hàng quá tải', 'Overloading'],
  ['drunk', '🍺 Nồng độ cồn', 'Drunk riding'],
  ['story', '📒 Cốt truyện — nhiệm vụ', 'Story missions'],
];

// LOI_CHU_GAME_30 #30: the court reads exactly ONE fixed sentence (see
// courtSentence below) — the per-kind COURT_PHRASE table is gone with it.
// The sentence + the years verdict are the only ledger-linked lines left.

const FINAL_POST = { name: 'baTu_nuocche', cap: 'ra tù về bà vẫn để cho cái ghế.' };
const BIG_TEXT = 'Đừng khóc vì nó kết thúc. Cười lên nào, vì nó kết thúc rồi.';
const BIG_EN = 'Don\u2019t cry that it ended. Smile \u2014 because it has ended.';
const CREDIT_SPEED = 46;       // px/giây khi tường Phây tự chạy
const CREDIT_GAP = 260;        // px đệm giữa các bài

export function create(ctx) {
  const hasDom = typeof document !== 'undefined' && !!document.body;
  const toast = (vi, en, col) => { if (ctx.hud && ctx.hud.toast) ctx.hud.toast(vi, en, col); };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let active = false;          // overlay đang hiện
  let everRan = false;         // run() đã gọi ít nhất một lần
  let S = null;                // trạng thái chuỗi kết hiện tại
  let wasPaused = false;       // paused trước khi vào kết — trả lại khi xong
  let lastInfo = null;         // ảnh chụp sau khi kết thúc (smoke/debug đọc)

  // ---------------- đọc số liệu THẬT ----------------
  function readLedger() {
    const H = ctx.hoso;
    const kinds = (H && Array.isArray(H.kinds) && H.kinds.length) ? H.kinds : FALLBACK_KINDS;
    const counts = [];
    for (const k of kinds) {
      const kind = k && k[0];
      if (!kind) continue;
      let n = 0;
      try { if (H && typeof H.count === 'function') n = +H.count(kind) || 0; } catch { n = 0; }
      if (n > 0) counts.push({ kind, n, vi: (k[1] || kind), en: (k[2] || kind) });
    }
    // Độ dày hồ sơ = TỔNG số dòng sổ (kể cả kind lạ ngoài bảng) — count() không arg.
    let total = 0, have = false;
    try { if (H && typeof H.count === 'function') { total = +H.count() || 0; have = true; } } catch { have = false; }
    if (!have || !total) {   // count() lỗi/thiếu: cộng theo các loại đọc được
      total = 0;
      for (const c of counts) total += c.n;
    }
    const years = Math.min(5, Math.round((2 + 3 * total / (total + 60)) * 10) / 10);
    return { counts, total, years };
  }

  function courtSentence(L, i) {
    // LOI #30: exactly one sentence, ledger-independent; friends + memories
    // follow in the visit and credits stages (unchanged).
    return i === 0
      ? 'Toà: "Bị cáo Minh chở 300 cái túi hiệu giả. Các lỗi khác đọc hết thì trễ giờ cơm, thôi bỏ qua."'
      : 'The court: "Defendant Minh delivered 300 fake designer bags. Reading out the rest would make us late for dinner, so never mind."';
  }

  function yearsText(years) {
    return years % 1 === 0 ? String(years) : years.toFixed(1);
  }

  // ---------------- nhánh thăm nuôi ----------------
  function visitBranch(save) {
    const ch9 = save && save.ch9;
    const ch3 = save && save.ch3;
    const name = (ch3 && ch3.love && ch3.love.name) || 'Cô ấy';
    const mid = name === 'Cô ấy' ? 'cô ấy' : name;
    if (ch9 && ch9.saved === 'lan') {   // điều 7 của hợp đồng ở nhiệm vụ 46
      return {
        branch: 'saved', name: 'Lan',
        vi: [
          { sp: '', vi: 'Buổi thăm nuôi. Lan tới, đặt lên bàn một hộp cơm và tờ hợp đồng hôm trước, rồi ngồi im.' },
          { sp: 'Lan', vi: '"Điều 7: anh phải về an toàn. Anh vi phạm hợp đồng rồi đấy. Ăn cơm đi, ra tù em tính tiền phạt sau."' },
        ],
        en: [
          { sp: '', vi: 'Visiting hour. Lan sets down a rice box and the contract from the other day, then sits quietly.' },
          { sp: 'Lan', vi: '"Clause 7: you come back safe. You broke the contract. Eat now, I will bill you when you are out."' },
        ],
      };
    }
    if (ch3 && ch3.breakup) {   // three sulks: they really broke up
      return {
        branch: 'sulk', name,
        vi: [
          { sp: '', vi: 'Buổi thăm nuôi. Chỉ có Bà Tư tới, mang theo cốc trà đá.' },
          { sp: 'Bà Tư', vi: '"Uống đi con, đá tan hết bây giờ. Trên Facebook ' + (name === 'Cô ấy' ? 'người cũ' : name) + ' nó vừa đăng: ‘may mà chia tay sớm \ud83d\ude4f’."' },
        ],
        en: [
          { sp: '', vi: 'Visiting hour. Only Ba Tu brings iced tea — sits a while, then gets up and leaves first.' },
          { sp: 'Ba Tu nuoc che', vi: '"Drink it while it\u2019s cold. On Facebook, ' + (name === 'Cô ấy' ? 'your ex' : name) + ' already posted: \u201cglad we broke up early \ud83d\ude4f\u201d."' },
        ],
      };
    }
    if (ch9 && ch9.saved === 'quan') {   // mission 45: he ran to save her stall
      return {
        branch: 'quan', name: 'Bà Tư',
        vi: [
          { sp: '', vi: 'Buổi thăm nuôi. Bà Tư đóng quán nửa buổi, mang cốc trà đá tới, đá tan gần hết.' },
          { sp: 'Bà Tư', vi: '"Hôm ấy con chạy tới cứu quán cho bà, bà nhớ chứ. Uống đi. Ghế của con bà vẫn để đấy, không cho ai ngồi."' },
        ],
        en: [
          { sp: '', vi: 'Visiting hour. Ba Tu closed the stall for the morning and brings iced tea, the ice nearly gone.' },
          { sp: 'Ba Tu nuoc che', vi: '"You ran to save my stall that day, I remember. Drink up. I keep your stool, nobody else sits on it."' },
        ],
      };
    }
    if (ch3 && ch3.love) {
      return {
        branch: 'love', name,
        vi: [
          { sp: '', vi: 'Buổi thăm nuôi. ' + name + ' mang trà sữa tới, giơ cốc lên trước song sắt cho Minh nhìn.' },
          { sp: name, vi: '"Người ta không cho gửi vào, nên em uống hộ anh nhé. Ra tù em mua cho cốc khác."' },
        ],
        en: [
          { sp: '', vi: 'Visiting hour. ' + name + ' comes with a bubble tea, holding the cup up in front of the bars.' },
          { sp: name, vi: '"Drink up \u2014 less sugar. And next time you get out, remember to fill the tank, yeah."' },
        ],
      };
    }
    return {
      branch: 'none', name,
      vi: [
        { sp: '', vi: 'Buổi thăm nuôi. Béo với Còi lén đưa qua song sắt nửa cái bánh mì.' },
        { sp: 'Béo & Còi', vi: '"Hai đứa tao góp tiền mua cho mày đấy! Nửa kia thì... tại xếp hàng lâu quá."' },
      ],
      en: [
        { sp: '', vi: 'Visiting hour. Beo and Coy sneak a loaf of bread through the bars.' },
        { sp: 'Beo & Coy', vi: '"Bread — the two of us chipped in. Share it, no fighting."' },
      ],
    };
  }

  // ---------------- tường Phây cho credits ----------------
  function readWall() {
    let entries = [];
    try {
      if (ctx.phay && typeof ctx.phay.wall === 'function') {
        const w = ctx.phay.wall();
        if (Array.isArray(w)) entries = w.filter((e) => e && typeof e.cap === 'string' && e.cap);
      }
    } catch { entries = []; }
    // wall() mới-newest-first; credits chạy theo dòng thời gian (cũ -> mới),
    // lấy tối đa 30 bài gần nhất để không cuộn quá lâu.
    const take = entries.slice(0, 30).reverse();
    return take.map((e) => {
      const w = (e.who && typeof e.who === 'object' && e.who.name) ? e.who : { name: 'Minh' };
      const cmt = (Array.isArray(e.cmts) && e.cmts.length && e.cmts[0] && e.cmts[0].text)
        ? { user: String(e.cmts[0].user || 'netizen'), text: String(e.cmts[0].text) } : null;
      return { name: String(w.name), cap: e.cap, cmt };
    });
  }

  // ---------------- dựng kịch bản ----------------
  function buildScript(save) {
    const L = readLedger();
    const visit = visitBranch(save);
    const yt = yearsText(L.years);
    const stages = [];
    stages.push({
      id: 'court', kind: 'talk',
      lines: [
        { sp: '', vi: 'Phòng xử án. Tòa mở quyển sổ của anh Phong ra. Những gì Minh đã làm từ đầu tới giờ, anh ghi lại hết.', en: 'An empty courtroom. The court opens Brother Phong\u2019s ledger \u2014 the numbers come from how you actually played.' },
        { sp: 'Thư ký tòa', vi: courtSentence(L, 0), en: courtSentence(L, 1) },
        { sp: 'Thư ký tòa', vi: 'Tòa tuyên: ' + yt + ' năm tù. Quyển sổ của anh Phong được mang đi đóng bìa cứng.', en: 'The court: ' + yt + ' years in prison. The thicker the ledger, the heavier the sentence \u2014 the law does not joke.' },
      ],
    });
    stages.push({
      id: 'cell', kind: 'talk',
      lines: [
        { sp: '', vi: 'Phòng giam. Vẫn căn phòng ấy, vẫn người bạn tù ấy. Minh kể xong chuyện của mình.', en: 'The cell. The same room as the day you arrived \u2014 only now, you belong to it.' },
        { sp: 'Bạn tù', vi: '"Thế cuối cùng mày được gì?"', en: '"So in the end, what did you get?"' },
        { sp: 'Minh', vi: '"Được... cái nịt."', en: '"Got... nothing."' },
      ],
    });
    stages.push({ id: 'visit', kind: 'talk', lines: visit.vi, enLines: visit.en });
    stages.push({ id: 'screen', kind: 'big', text: BIG_TEXT, en: BIG_EN });
    stages.push({ id: 'credits', kind: 'credits', posts: readWall().concat([{ name: FINAL_POST.name, cap: FINAL_POST.cap, cmt: null }]) });
    // after the end titles: out of prison, and the player gets the city back
    stages.push({ id: 'later', kind: 'big', text: 'Mấy năm sau…', en: 'A few years later…' });
    stages.push({
      id: 'release', kind: 'talk',
      lines: [
        { sp: '', vi: 'Sáng sớm, cổng trại giam mở. Minh bước ra. Béo với Còi đã đứng chờ sẵn.', en: 'Early morning. The prison gate opens and Minh walks out. Beo and Coy are waiting.' },
        { sp: 'Béo', vi: '"Ra rồi à? Xe bọn tao giữ hộ, xăng thì bọn tao đi hết rồi."', en: '"You are out? We looked after your bike. The petrol, we used up."' },
        { sp: 'Minh', vi: '"Thế tiền của tao đâu?"', en: '"And my money?"' },
        { sp: 'Còi', vi: '"Còn nguyên. Bọn tao tìm mãi có thấy đâu."', en: '"All still there. We searched everywhere and never found it."' },
        { sp: '', vi: 'Hai đứa chở Minh về đúng con phố nơi mọi chuyện bắt đầu.', en: 'They take Minh back to the street where it all began.' },
      ],
    });
    return { ledger: L, visit, stages };
  }

  // ---------------- DOM (chỉ khi có document) ----------------
  let root = null, box = null, spEl = null, txEl = null, enEl = null, hintEl = null;
  let bigEl = null, credWrap = null, creelEl = null;
  function buildDom() {
    if (root || !hasDom) return;
    root = document.createElement('div');
    root.id = 'se-root';
    root.style.cssText = 'position:fixed;inset:0;z-index:80;display:none;background:#07070e;' +
      'color:#e8e4d8;font-family:system-ui,sans-serif;overflow:hidden;cursor:pointer;user-select:none';
    box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:50%;bottom:7%;transform:translateX(-50%);width:min(780px,92vw);' +
      'background:rgba(10,12,22,.94);border:1px solid #3a3f55;border-radius:10px;padding:16px 20px;display:none';
    spEl = document.createElement('div');
    spEl.style.cssText = 'color:#ffd166;font-weight:700;font-size:14px;margin-bottom:6px';
    txEl = document.createElement('div');
    txEl.style.cssText = 'font-size:19px;line-height:1.5;white-space:pre-wrap';
    enEl = document.createElement('div');
    enEl.style.cssText = 'font-size:12px;line-height:1.45;color:#8a90a8;margin-top:8px';
    hintEl = document.createElement('div');
    hintEl.style.cssText = 'font-size:11px;color:#5a6078;margin-top:10px;text-align:right';
    hintEl.textContent = 'Enter ▸ tiếp · Esc: bỏ qua hết';
    box.appendChild(spEl); box.appendChild(txEl); box.appendChild(enEl); box.appendChild(hintEl);
    bigEl = document.createElement('div');
    bigEl.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;' +
      'flex-direction:column;text-align:center;padding:0 8vw';
    const bigTx = document.createElement('div');
    bigTx.id = 'se-bigtx';
    bigTx.style.cssText = 'font-size:clamp(22px,3.4vw,40px);font-weight:800;line-height:1.5;color:#ffe9b0';
    const bigEn = document.createElement('div');
    bigEn.id = 'se-bigen';
    bigEn.style.cssText = 'font-size:14px;color:#8a90a8;margin-top:16px;max-width:70vw';
    const bigHint = document.createElement('div');
    bigHint.style.cssText = 'font-size:11px;color:#5a6078;margin-top:28px';
    bigHint.textContent = 'Enter ▸';
    bigEl.appendChild(bigTx); bigEl.appendChild(bigEn); bigEl.appendChild(bigHint);
    credWrap = document.createElement('div');
    credWrap.style.cssText = 'position:absolute;inset:0;display:none;overflow:hidden';
    creelEl = document.createElement('div');
    creelEl.id = 'se-creel';
    creelEl.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:0;width:min(640px,90vw);will-change:transform';
    credWrap.appendChild(creelEl);
    root.appendChild(box); root.appendChild(bigEl); root.appendChild(credWrap);
    root.addEventListener('click', () => {
      if (!S || !S.active) return;
      const st = S.stages[S.si];
      if (st && st.kind === 'credits') step();
      else step();
    });
    document.body.appendChild(root);
  }

  function renderStage() {
    if (!root || !S || !S.active) return;
    const st = S.stages[S.si];
    box.style.display = 'none';
    bigEl.style.display = 'none';
    credWrap.style.display = 'none';
    if (!st) return;
    if (st.kind !== 'talk' && ctx.voice) ctx.voice.stop();   // leaving a talk: silence before big/credits
    if (st.kind === 'talk') {
      box.style.display = 'block';
      const L = st.lines[S.li] || { sp: '', vi: '' };
      spEl.textContent = L.sp || '';
      spEl.style.display = L.sp ? 'block' : 'none';
      txEl.textContent = L.vi || '';
      txEl.style.fontStyle = L.sp ? 'normal' : 'italic';
      if (ctx.voice) ctx.voice.say(L.sp, L.vi || '');   // ending lines were silent before — read them now
      const e = (st.enLines && st.enLines[S.li] && st.enLines[S.li].vi) || L.en || '';
      enEl.textContent = e;
      enEl.style.display = e ? 'block' : 'none';
      hintEl.textContent = (S.si < S.stages.length - 1 || S.li < st.lines.length - 1)
        ? 'Enter ▸ tiếp · Esc: bỏ qua hết' : 'Enter ▸';
    } else if (st.kind === 'big') {
      bigEl.style.display = 'flex';
      bigEl.querySelector('#se-bigtx').textContent = st.text;
      bigEl.querySelector('#se-bigen').textContent = st.en || '';
    } else if (st.kind === 'credits') {
      credWrap.style.display = 'block';
      S.credY = 0;
      let html = '<div style="text-align:center;color:#4f8cff;font-weight:800;font-size:20px;padding:100vh 0 18px">' +
        'FACEBOOK — trang cá nhân của Minh</div>' +
        '<div style="text-align:center;color:#8a90a8;font-size:12px;padding-bottom:40px">những gì Minh đã khoe trên đường tới đây</div>';
      for (const p of st.posts) {
        html += '<div style="margin:0 0 ' + CREDIT_GAP + 'px;border:1px solid #2a3045;border-radius:10px;' +
          'background:rgba(16,20,34,.9);padding:12px 16px">' +
          '<div style="color:#9ad0ff;font-weight:700;font-size:14px">@' + esc(p.name) + '</div>' +
          '<div style="font-size:16px;line-height:1.45;margin-top:4px">' + esc(p.cap) + '</div>' +
          (p.cmt ? '<div style="font-size:12px;color:#8a90a8;margin-top:6px">↳ @' + esc(p.cmt.user) + ': ' + esc(p.cmt.text) + '</div>' : '') +
          '</div>';
      }
      html += '<div style="text-align:center;padding:60px 0 30px">' +
        '<div style="color:#ffd166;font-weight:800;font-size:26px">— HẾT —</div>' +
        '<div style="color:#e8e4d8;font-size:15px;margin-top:10px">Cảm ơn đã chơi. Giờ bạn được tự do, còn Minh thì chưa.</div>' +
        '<div style="color:#5a6078;font-size:11px;margin-top:22px">Bấm Esc để bỏ qua</div></div>';
      creelEl.innerHTML = html;
      S.credDone = false;
    }
  }

  // ---------------- bước / kết ----------------
  function step() {
    if (!S || !S.active) return;
    const st = S.stages[S.si];
    if (!st) { finish(false); return; }
    if (st.kind === 'talk') {
      if (S.li < st.lines.length - 1) { S.li++; renderStage(); return; }
      S.li = 0;
      if (S.si < S.stages.length - 1) { S.si++; renderStage(); return; }
      finish(false); return;
    }
    if (st.kind === 'big') {
      if (S.si < S.stages.length - 1) { S.si++; S.li = 0; renderStage(); return; }
      finish(false); return;
    }
    if (st.kind === 'credits') {                            // Enter trong credits = qua cảnh sau
      if (S.si < S.stages.length - 1) { S.si++; S.li = 0; renderStage(); } else finish(false);
    }
  }

  function finish(skipped) {
    if (!S) return;
    const s = S;
    S = null;
    active = false;
    if (root) root.style.display = 'none';
    if (ctx.voice) ctx.voice.stop();
    if (ctx.state) ctx.state.paused = wasPaused;
    // Thành tựu "Luật quả táo không chừa một ai" — dù xem hết hay bấm Esc.
    try {
      const ach = (ctx.addons || []).find((a) => a && a.id === 'achieve');
      if (ach) {
        if (typeof ach.register === 'function') {
          ach.register({
            id: 'ending', icon: '\ud83c\udf4e', vi: 'Luật quả táo không chừa một ai', en: 'The apple law spares no one',
            hvi: 'Đi hết cả câu chuyện, từ phòng giam tới phòng giam', hen: 'Finish the whole story — from cell to cell',
            c: 'ending', goal: 1,
          });
        }
        if (typeof ach.bump === 'function') { ach.bump('ending', 1); s.ach = 'bumped'; }
        else s.ach = 'registered';
      } else s.ach = 'no-addon';
    } catch { s.ach = 'error'; }
    try { if (ctx.story && ctx.story.placeAtFirst) ctx.story.placeAtFirst(); } catch { /* stay where we are */ }
    toast('Ra tù rồi! Từ giờ chơi tự do: chạy Grap, buôn bán, đua xe, đi tàu, đi thuyền, lái trực thăng.', 'Out of prison! Free play from here: rides, trading, racing, trains, boats, helicopter.', '#9ad0ff');
    s.done = true;
    s.skipped = !!skipped;
    const cred = (s.stages.find((x) => x.id === 'credits') || {}).posts || null;
    lastInfo = {
      active: false, ran: true, done: true, skipped: !!skipped, dom: hasDom,
      years: s.years, total: s.total, branch: s.branch, loveName: s.loveName,
      headlessLog: s.headlessLog || null,
      credits: cred ? cred.map((p) => '@' + p.name + ': ' + p.cap) : null,
      ach: s.ach,
    };
  }

  function skipAll() {
    if (!S || !S.active) return;
    finish(true);
  }

  // ---------------- chạy ----------------
  function run(arg) {
    if (everRan || active) return false;
    everRan = true;
    const a = (arg && typeof arg === 'object') ? arg : {};
    const save = a.save || (ctx.save) || {};
    let script = null;
    try {
      script = buildScript(save);
      wasPaused = !!(ctx.state && ctx.state.paused);
      S = {
        active: true, si: 0, li: 0, stages: script.stages,
        years: script.ledger.years, total: script.ledger.total,
        branch: script.visit.branch, loveName: script.visit.name,
        done: false, skipped: false, credY: 0,
      };
      active = true;
      lastInfo = info();
      if (hasDom) {
        buildDom();
        // preload every spoken ending line up front (say() re-uses the cache)
        if (ctx.voice && ctx.voice.prepareAll) ctx.voice.prepareAll(script.stages.flatMap((st) => (st.kind === 'talk' ? st.lines : [])));
        if (ctx.state) ctx.state.paused = true;
        root.style.display = 'block';
        renderStage();
        return true;
      }
      if (a.manual === true) return true;   // headless + manual: để smoke tự bấm step
      // headless: đi hết chuỗi đồng bộ, ghi lại từng dòng để smoke đọc
      const log = [];
      for (const st of S.stages) {
        if (st.kind === 'talk') log.push({ id: st.id, lines: st.lines.map((l) => l.vi) });
        else if (st.kind === 'big') log.push({ id: st.id, text: st.text });
        else log.push({ id: st.id, credits: st.posts.map((p) => '@' + p.name + ': ' + p.cap) });
      }
      S.headlessLog = log;
      finish(false);
      return true;
    } catch (e) {
      // kết lỗi không bao giờ chặn chơi tự do
      try { if (root) root.style.display = 'none'; if (ctx.state) ctx.state.paused = wasPaused; } catch { /* fine */ }
      S = null; active = false;
      lastInfo = { error: String((e && e.message) || e) };
      return false;
    }
  }

  function info() {
    if (!S) return lastInfo ? Object.assign({}, lastInfo) : { active: false, ran: everRan };
    const st = S.stages[S.si];
    return {
      active: true, ran: true, stage: st ? st.id : null, kind: st ? st.kind : null,
      si: S.si, li: S.li, years: S.years, total: S.total,
      branch: S.branch, loveName: S.loveName, dom: hasDom,
    };
  }

  function key(e) {
    if (!active || !S) return false;
    if (!e || e.repeat) return true;               // swallow while the cinematic is up
    const c = e.code;
    if (c === 'Escape') {                           // first Esc: straight to "a few years later"
      const k = S.stages.findIndex((x) => x.id === 'later');
      if (k > S.si) { S.si = k; S.li = 0; renderStage(); } else skipAll();
      return true;
    }
    if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { step(); return true; }
    return true;                                    // đừng để tài xế lái xe trong lúc xem kết
  }

  function frame(dt) {
    if (!active || !S || !hasDom) return;
    const st = S.stages[S.si];
    if (!st || st.kind !== 'credits' || !creelEl) return;
    S.credY += Math.max(0, +dt || 0) * CREDIT_SPEED;
    const max = Math.max(0, creelEl.scrollHeight - (root ? root.clientHeight : 0));
    creelEl.style.transform = 'translateX(-50%) translateY(' + (-Math.min(S.credY, max + 200)) + 'px)';
    if (S.credY >= max + 200) step();
  }

  function start() {
    // đăng ký thành tựu từ sớm (theo lệ shipper/wheelie) — bump lúc finish()
    try {
      const ach = (ctx.addons || []).find((a) => a && a.id === 'achieve');
      if (ach && typeof ach.register === 'function') {
        ach.register({
          id: 'ending', icon: '\ud83c\udf4e', vi: 'Luật quả táo không chừa một ai', en: 'The apple law spares no one',
          hvi: 'Đi hết cả câu chuyện, từ phòng giam tới phòng giam', hen: 'Finish the whole story — from cell to cell',
          c: 'ending', goal: 1,
        });
      }
    } catch { /* thiếu achieve thì bỏ qua */ }
  }

  ctx.storyEnding = {
    run,
    get active() { return active; },
    debug: { info, step, skip: skipAll },
  };
  return { id: 'story_ending', key, frame, start };
}
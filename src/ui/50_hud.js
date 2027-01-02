// 50_hud.js — DOM + canvas HUD: minimap, money/heat, speedo, mission panel,
// toasts, pause menu, title screen, touch controls. createHUD(ctx) -> hud.
// No top-level side effects: everything is built in mount(rootEl).

import { KIT, LAYOUT, clamp } from '../core/00_const.js';
import { noEmoji } from '../core/noemoji.js';
// VIEC code72: shared guide colours
import { GUIDE_COL, hasGuide } from '../addons/guide.js';
// VIEC code72 lượt 2: one icon registry feeds the maps AND the legend
import { MAP_ICONS, drawIcon, drawLegendIcon, iconOff, toggleIcon, nearestSpots, spotKinds,
  BIG_ICON_SCALE, bigIconFlush, bigIconClusters, bigIconStats } from '../addons/mapicons.js';

const SAVE_KEY = 'hanoi36_save';
const fmtVND = (n) => Math.round(n || 0).toLocaleString('vi-VN') + '₫';
// accepts a numeric color (0xffd54a) OR a CSS string ('#ffd54a') — string
// callers ('#ff5544' in main.js/shop, '#8f8' respawn) used to hit '>>>0' = 0
// and render BLACK toast text (fixed 2026-12-09).
const hex = (n) => (typeof n === 'string' ? n : '#' + (n >>> 0).toString(16).padStart(6, '0'));
// inline SVG star: headless containers often lack a ★ glyph (tofu boxes in
// screenshots), so the heat stars are drawn as vectors instead of text.
const STAR_SVG = '<svg viewBox="0 0 24 24" width="15" height="15">'
  + '<path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z"/></svg>';
// VIEC re3: pause and legend chevrons as inline SVG (no glyph on this machine)
const PAUSE_SVG = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">'
  + '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
const CHEV_SVG = (open) => '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" '
  + 'stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'
  + (open ? '<path d="M6 9l6 6 6-6"/>' : '<path d="M9 6l6 6-6 6"/>') + '</svg>';

const STR = {
  vi: {
    pauseTitle: 'TẠM DỪNG', resume: 'Tiếp tục', restart: 'Chơi lại nhiệm vụ',
    language: 'Ngôn ngữ', sound: 'Âm thanh', on: 'Bật', off: 'Tắt',
    savedNote: 'Tiến trình và tiền được lưu trên máy này.',
    missions: 'Nhiệm vụ', none: 'Tự do lang thang — tìm lá cờ vàng', over: 'Xong hết nhiệm vụ — chơi tự do',
    start: 'BẮT ĐẦU', tagline: 'Dạo Hà Nội thoải mái — xe máy, cảnh sát, bánh mì nóng.',
    controlsTitle: 'Điều khiển',
    credits: 'Bấm Enter hoặc nút bên trên để vào phố',
    heat: 'Nóng',
  },
  en: {
    pauseTitle: 'PAUSED', resume: 'Resume', restart: 'Restart mission',
    language: 'Language', sound: 'Sound', on: 'On', off: 'Off',
    savedNote: 'Progress & money saved on this device (localStorage).',
    missions: 'Missions', none: 'Free roam — follow the gold flags', over: 'All jobs done — free play',
    start: 'START', tagline: 'An open-world Hanoi ride-\'em-up — scooters, police, hot banh mi.',
    controlsTitle: 'Controls',
    credits: 'three.js · Web Audio · press Enter or the button to ride',
    heat: 'Heat',
  },
};
const CONTROLS = {
  // VIEC code68: WASD is not bound anywhere (main.js KEY map = arrows only);
  // listing it on the title screen sent new players pressing dead keys.
  vi: [['↑ ↓ ← →', 'Đi bộ / lái xe'], ['Chuột', 'Nhìn xung quanh'], ['Shift', 'Chạy nhanh / tăng tốc'], ['Space', 'Phanh xe'],
    ['E', 'Lên / xuống xe'], ['Q', 'Nói chuyện, nhận nhiệm vụ'], ['L', 'Xem nhiệm vụ'], ['M', 'Bản đồ lớn'], ['V', 'Đổi góc nhìn'],
    ['I', 'Điện thoại: mở to / thu gọn'], ['C', 'Mở Facebook trên điện thoại'], ['Esc', 'Tạm dừng'], ['F1', 'Cách chơi và tất cả các phím']],
  en: [['↑ ↓ ← →', 'Walk / drive'], ['Mouse', 'Look around'], ['Shift', 'Sprint / nitro'], ['Space', 'Brake'],
    ['E', 'Get on / off a vehicle'], ['Q', 'Talk, take a mission'], ['L', 'Mission board'], ['M', 'Big map'], ['V', 'Change view'],
    ['I', 'Phone: enlarge / dock'], ['C', 'Open Facebook on the phone'], ['Esc', 'Pause'], ['F1', 'How to play and all keys']],
};

export function createHUD(ctx) {
  // ---- prefs (shared save key with missions) ----
  let lang = 'vi';
  let muted = false;
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (s.lang === 'en' || s.lang === 'vi') lang = s.lang;
    muted = !!s.muted;
  } catch (e) { /* ignore */ }
  function savePrefs() {
    try {
      let prev = {};
      try { prev = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch (e) { /* ignore */ }
      localStorage.setItem(SAVE_KEY, JSON.stringify({ ...prev, lang, muted }));
    } catch (e) { /* ignore */ }
  }

  // ---- element refs (filled in mount) ----
  const el = {};
  let root = null;
  let mounted = false;
  let titleOn = false;
  let onStartCb = null;
  let curMoney = 0;
  let debtAddon = null, curDebt = -1, curDebtLang = ''; // rescue-debt row cache
  let curHp = -1;
  let curSt = -1; // stamina cache (batch 2026-12-09)
  let curFed = -1; // VIEC 2026-12-28 (lỗi 12): NO BỤNG bar cache — reads state.fed
  let curDizzy = null; // VIEC code51 #3: fed-0 red flash cache
  // race HUD caches (batch 2026-12-09)
  let curRacePh = '';  // last race phase
  let curRaceTxt = ''; // last race row text
  let curCd = null;    // last countdown text ('' = hidden)
  let curRcKey = '';   // results card content key
  let curClock = '';
  let curDead = null;
  let curBustId = -1, curBustVis = null, curBustWarn = null, curBustW = -1, bustSkipId = -1;
  // ticket box (1–2 sao "lập biên bản"): same diff-cache idea as the bust screen
  let curTicketId = -1, curTicketVis = null, curBustKind = '';
  let bigOn = false;
  let bigZoom = 1;          // wheel/+- zoom of the big map around the player (1 = whole town)
  let bigHover = null;      // code53: mouse over the big map, canvas px — drives shop hours
  // VIEC code88: kéo chuột để pan cả big map lẫn minimap. Pan lưu theo mét (big
  // map, offset so với player — bất biến với zoom) hoặc px canvas (minimap).
  // Sau khi nhả chuột: player chạy quá 20 m khỏi điểm nhả ⇒ map tự về tâm.
  let bigPanX = 0, bigPanZ = 0, bigPanAnchor = null, bigDragged = false;
  let miniPanX = 0, miniPanY = 0, miniPanAnchor = null;
  let lastRects = [];       // code53: placed big-map name rects (overlap test hook)
  // VIEC code72 lượt 2: icon-dedupe rects, hover notes and drawn-kinds record
  let lastMarkRects = [], hoverHits = [], lastKinds = new Set();
  let toastTimer = [];
  // Phây board caches (LOI #57 / GOPY D 2026-12-22) — the board never rebuilds
  // per frame; these four are the only state it keeps between ticks.
  let curFeedVer = -1;        // feed.version at the last render
  let curFeedNew = 0;         // newest post id rendered (drives the slide-in)
  let curFeedVis = null;      // last board visibility (null = not computed yet)
  let feedLikeT = 0;          // ticks since the last in-place like refresh

  const tState = { f: 0, b: 0, left: 0, right: 0, run: 0, brake: 0, jump: 0, enter: 0 };

  function css() {
    if (document.getElementById('sh-css')) return;
    const st = document.createElement('style');
    st.id = 'sh-css';
    st.textContent = [
      '#sh-root{position:absolute;inset:0;pointer-events:none;font-family:system-ui,"Segoe UI",sans-serif;user-select:none}',
      '#sh-root *{box-sizing:border-box}',
      '.sh-panel{background:rgba(8,14,30,.72);border:1px solid rgba(255,209,102,.28);border-radius:10px;',
      '  box-shadow:0 2px 10px rgba(0,0,0,.45);color:#f4efe4;text-shadow:0 1px 2px rgba(0,0,0,.85)}',
      '.sh-tl{position:absolute;top:12px;left:12px;display:flex;flex-direction:column;gap:6px;align-items:flex-start}',
      '#sh-money{padding:6px 12px;font-size:19px;font-weight:800;color:#ffd166;letter-spacing:.4px}',
      // rescue-debt line (fuel.js ledger): red, right under the money, hidden
      // at 0₫; static flex flow in .sh-tl so it can never overlap other cells
      '#sh-debt{display:none;padding:4px 12px;font-size:14px;font-weight:700;color:#ff6b5e;border-color:rgba(255,107,94,.55)}',
      // narrow (phone portrait) screens: shrink the debt row so it stays left
      // of the 180px minimap instead of sliding under it
      '@media (max-width:520px){#sh-debt{font-size:12px;padding:3px 8px}}',
      '#sh-heat{padding:4px 10px;font-size:17px;letter-spacing:3px;display:flex;gap:2px;align-items:center}',
      '#sh-heat .lab{font-size:10px;letter-spacing:1px;opacity:.75;margin-right:5px;font-weight:700}',
      '.sh-star{color:rgba(255,255,255,.22)}.sh-star.on{color:' + hex(KIT.uiRed) + ';text-shadow:0 0 7px ' + hex(KIT.uiRed) + '}',
      '.sh-star svg{fill:currentColor;display:block}',
      // VIEC my5: the three vitals rows live in ONE panel (#sh-vitals) — three
      // bordered pills read as clutter. Rows are borderless inside the card,
      // labels share a fixed width so the bars line up in a neat column.
      '#sh-vitals{padding:7px 11px 8px;display:flex;flex-direction:column;gap:5px}',
      '#sh-health,#sh-fedrow,#sh-stamina{display:flex;align-items:center;gap:8px}',
      '#sh-health .lab,#sh-fedrow .lab,#sh-stamina .lab{font-size:9.5px;letter-spacing:.8px;opacity:.72;',
      '  margin-right:2px;font-weight:700;width:58px;flex:none}',
      '#sh-hbar,#sh-fedbar,#sh-stbar{width:84px;height:6px;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}',
      '#sh-hfill{height:100%;width:100%;border-radius:3px;background:' + hex(KIT.uiGreen) + '}',
      '#sh-fedfill{height:100%;width:100%;border-radius:3px;background:#ffb35c}',
      '#sh-stfill{height:100%;width:100%;border-radius:3px;background:#39d98a}',
      '#sh-hval,#sh-fval,#sh-sval{font-size:11px;font-weight:800;color:#fff;min-width:26px;text-align:right}',
      '#sh-stbar{position:relative}',
      // VIEC code51 #3: fed 0 — mild red flash on the stamina row (dizziness)
      '#sh-stamina.sh-dizzy{animation:shdizzy 1.3s ease-in-out infinite}',
      '@keyframes shdizzy{0%,100%{background:rgba(255,70,70,0)}50%{background:rgba(255,70,70,.30)}}',
      // race HUD CSS (batch 2026-12-09)
      '#sh-race{padding:4px 10px;font-size:13px;font-weight:800;color:#9ad0ff;letter-spacing:.3px}',
      '#sh-cd{position:absolute;inset:0;display:none;align-items:center;justify-content:center;',
      '  pointer-events:none;font-size:min(26vmin,200px);font-weight:900;color:#ffd166;',
      '  text-shadow:0 6px 30px rgba(0,0,0,.85)}',
      '#sh-cd span{display:inline-block;animation:sh-cd-pop .45s ease-out}',
      '@keyframes sh-cd-pop{from{transform:scale(1.7);opacity:.15}to{transform:scale(1);opacity:1}}',
      // VIEC code61: padding 14->9 / hint 9->7 so the card's top edge clears the
      // centre toast stack at 900x560 (card was 179px tall, toasts reached y194)
      '#sh-rcard{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:9px 26px;',
      '  text-align:center;min-width:260px}',
      '#sh-rcard h2{margin:0 0 8px;font-size:16px;font-weight:900;letter-spacing:2px;color:#ffd166}',
      '#sh-rcard .row{font-size:13px;padding:2.5px 0;color:#f4efe4;white-space:nowrap}',
      '#sh-rcard .hint{margin-top:7px;font-size:11px;opacity:.7;letter-spacing:1px}',
      '#sh-bigmap{position:absolute;inset:0;display:none;align-items:center;justify-content:center;',
      '  background:rgba(4,8,20,.78);pointer-events:auto;backdrop-filter:blur(2px)}',
      '#sh-bigcard{padding:14px 18px 16px;display:flex;flex-direction:column;gap:9px;align-items:center}',
      '#sh-bigcap{font-size:13px;font-weight:800;letter-spacing:3px;color:' + hex(KIT.uiGold) + '}',
      '#sh-bigcanvas{display:block;width:min(76vmin,680px);height:min(76vmin,680px);border-radius:8px;' +
      '  cursor:grab;touch-action:none}',   // VIEC code88: kéo pan được cả bằng chuột lẫn chạm
      // VIEC code97 l2 muc 3: on roomy screens the big map grows to ~88% of the
      // screen height (card ≈ 88vh) and its width stops short of the legend;
      // small screens keep the old 76vmin square. Pointer maths uses the live
      // bounding rect, so drag/zoom/click stay correct at any size.
      '@media (min-width:1000px) and (min-height:600px){#sh-bigcanvas{' +
      '  width:min(calc(88vh - 78px),calc(100vw - 476px),880px);' +
      '  height:min(calc(88vh - 78px),calc(100vw - 476px),880px)}}',
      '#sh-bighint{font-size:11px;opacity:.75;letter-spacing:1px}',
      // big-map legend (bản đồ không viết tắt): side panel on wide screens,
      // collapsible bottom-left sheet on narrow/short ones — never over the map
      '#sh-legend{position:absolute;left:10px;top:50%;transform:translateY(-50%);width:212px;',
      '  max-height:94vh;overflow:auto;box-sizing:border-box;background:rgba(8,14,30,.9);',
      '  border:1px solid rgba(255,209,102,.3);border-radius:10px;padding:5px 9px 6px;',
      '  color:#f4efe4;font:600 11px system-ui,"Segoe UI",sans-serif}',
      '#sh-legend .lg-h{display:flex;justify-content:space-between;gap:8px;cursor:pointer;',
      '  font-weight:800;letter-spacing:1.5px;color:#ffd166;font-size:12px;padding:2px 0 4px}',
      '#sh-legend .lg-r{display:flex;align-items:center;gap:6px;padding:0;cursor:pointer}',
      '#sh-legend .lg-r span{white-space:normal;overflow-wrap:break-word}',
      '#sh-legend .lg-r.off{opacity:.38}',
      '#sh-legend .lg-r.off span{text-decoration:line-through}',
      '#sh-legend .lg-n{flex:0 0 13px;text-align:center;font-size:9.5px;font-weight:800;',
      '  color:#ffd166;border:1px solid rgba(255,209,102,.5);border-radius:3px;line-height:13px}',
      '#sh-legend.closed .lg-b{display:none}',
      // VIEC code72: bottom-sheet only on phones — 900px-wide desktop windows
      // (e.g. 900x560) keep the side panel, which now fits 24 compact rows
      '@media (max-width:760px),(max-height:470px){#sh-legend{left:6px;top:auto;bottom:6px;transform:none;',
      '  width:min(250px,64vw);max-height:46vh}}',
      // VIEC code83 muc 3: on short screens the docked phone (z:60, bottom-left)
      // covers the last rows of the centred legend - anchor it to the top;
      // the mission cluster behind is dimmed by the big-map overlay anyway.
      // 880px: a 24-row legend (~417px) centred only clears the full dock
      // (top = ih-230) while ih >= ~877; below that it would sit behind it.
      '@media (min-width:761px) and (min-height:471px) and (max-height:880px){',
      '  #sh-legend{top:8px;transform:none;max-height:calc(100vh - 186px)}}',
      // extra bottom padding: the street-name tag of streetnames.js sits in this
      // strip, below the canvas, so it can never cover the arrow or the N tick
      '#sh-mapwrap{position:absolute;top:12px;right:12px;padding:5px 5px 26px}',
      // VIEC code88: minimap kéo được — nhận pointer riêng (gốc #sh-root là none)
      '#sh-map{display:block;width:180px;height:180px;border-radius:10px;' +
      '  pointer-events:auto;touch-action:none;cursor:grab}',
      '#sh-spdwrap{position:absolute;right:14px;bottom:14px;padding:4px}',
      '#sh-spd{display:block;width:132px;height:132px}',
      // LOI #57 (GOPY D 2026-12-22): the mission board moves INTO the top-left
      // cluster (flex flow under TIỀN/NÓNG/MÁU/THỂ LỰC/race) — static, so no
      // other element can overlap it at any resolution; the freed bottom-centre
      // slot is reused by the bust-warning meter (#sh-bustwarn, LOI #58).
      '#sh-mission{position:static;min-width:250px;max-width:320px;',
      '  padding:8px 13px 10px;text-align:center}',
      '#sh-m-vi{font-size:16px;font-weight:800;color:#fff}',
      '#sh-m-en{font-size:11.5px;opacity:.82;margin-top:1px}',
      '#sh-m-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.14);margin-top:7px;overflow:hidden}',
      '#sh-m-fill{height:100%;width:0%;border-radius:3px;background:linear-gradient(90deg,' + hex(KIT.uiGold) + ',' + hex(KIT.uiRed) + ')}',
      '#sh-toasts{position:absolute;top:64px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:6px;align-items:center;width:min(560px,92vw)}',
      '.sh-toast{padding:8px 18px;border-radius:10px;text-align:center;pointer-events:none;',
      '  background:rgba(8,14,30,.85);border:1px solid rgba(255,209,102,.35);color:#fff;',
      '  text-shadow:0 1px 2px #000;animation:sh-toast-in .25s ease-out;transition:opacity .5s,transform .5s}',
      '.sh-toast .vi{font-size:15px;font-weight:800}.sh-toast .en{font-size:11px;opacity:.8;margin-top:1px}',
      '.sh-toast.bye{opacity:0;transform:translateY(-14px)}',
      '@keyframes sh-toast-in{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}',
      // item 14 (2026-12-22): corner stack (top-left) for police radio chatter
      // and tight-space hints — small, left-aligned, quick fade.
      // LOI #57 (GOPY D): the cluster grew (mission board moved in), so the
      // stack starts at 330px — below the worst case (money 34 + clock 26 +
      // heat 27 + hp 25 + stam 25 + race 25 + mission 98 + 6×6 gaps + 12
      // top ≈ 308px) and above the Phây board top (~460px at 660px height).
      '#sh-toasts-corner{position:absolute;top:330px;left:12px;display:flex;flex-direction:column;',
      '  gap:5px;align-items:flex-start;width:min(320px,44vw)}',
      '#sh-toasts-corner .sh-toast{text-align:left;padding:6px 12px;animation-name:sh-toast-in-l}',
      '#sh-toasts-corner .sh-toast .vi{font-size:12.5px}#sh-toasts-corner .sh-toast .en{font-size:10px}',
      '#sh-toasts-corner .sh-toast.bye{transform:translateX(-14px)}',
      // Short windows: the stack would land on the Phây board, so it moves beside
      // the mission board (right edge 360px) instead.
      '@media (max-height:650px){#sh-toasts-corner{top:270px;left:372px;width:min(240px,30vw)}}',
      // VIEC code151 #8: at <=600px tall the board shifts right (story.js) into
      // this corner stack's slot — drop it below every cluster instead
      // item 6 (2026-12-31): at 900x560 the stack sat at top:412 and grew past
      // the bottom edge — cap it so extra toasts clip instead of falling off-screen
      '@media (max-height:600px){#sh-toasts-corner{top:412px;max-height:132px;overflow:hidden}}',
      '@keyframes sh-toast-in-l{from{opacity:0;transform:translateX(-12px)}to{opacity:1;transform:none}}',
      // VIEC code71: the old #sh-feed Phây board is removed — the always-visible
      // phone dock (phone.js, bottom-left) took over that exact spot. The
      // coarse-pointer joystick note moved with it: the dock is small (176×216)
      // and sits left of the joystick zone.
      '.sh-tr{position:absolute;top:12px;right:206px;display:flex;gap:6px}',
      '.sh-icbtn{pointer-events:auto;cursor:pointer;padding:7px 11px;font-size:13px;font-weight:800;color:#ffd166;',
      '  background:rgba(8,14,30,.72);border:1px solid rgba(255,209,102,.28);border-radius:10px}',
      '.sh-icbtn:hover{background:rgba(255,209,102,.18)}',
      '.sh-overlay{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;',
      '  background:rgba(4,8,20,.66);pointer-events:auto;backdrop-filter:blur(2px)}',
      '.sh-card{padding:26px 34px;min-width:320px;max-width:560px;text-align:center}',
      '.sh-card h2{margin:0 0 14px;font-size:26px;letter-spacing:2px;color:' + hex(KIT.uiGold) + '}',
      '.sh-btn{display:block;width:100%;margin:7px 0;padding:11px 14px;font-size:15px;font-weight:700;cursor:pointer;',
      '  color:#fff;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:10px}',
      '.sh-btn:hover{background:rgba(255,209,102,.2);border-color:' + hex(KIT.uiGold) + '}',
      '.sh-btn.primary{background:linear-gradient(135deg,' + hex(0xa8322a) + ',' + hex(0xd9a441) + ');border-color:' + hex(KIT.uiGold) + ';font-size:18px;letter-spacing:1px}',
      '.sh-row{display:flex;gap:8px;justify-content:center;margin:7px 0}',
      '.sh-row .sh-btn{margin:0;flex:1}',
      '.sh-note{font-size:11.5px;opacity:.7;margin-top:12px}',
      '#sh-title{background:radial-gradient(120% 100% at 50% 0%,#14264d 0%,#0a1226 55%,#060a18 100%);color:#dfe6f2}',
      '#sh-title .sh-card{background:none;border:none;box-shadow:none;max-width:640px}',
      '#sh-title h1{margin:0;font-size:clamp(38px,7vw,64px);line-height:1.02;color:' + hex(KIT.uiGold) + ';',
      '  text-shadow:0 3px 0 #a8322a,0 6px 22px rgba(255,77,109,.45);letter-spacing:1px}',
      '#sh-title .sub{margin:6px 0 2px;font-size:clamp(17px,2.6vw,24px);font-weight:900;letter-spacing:7px;color:' + hex(KIT.uiRed) + ';text-shadow:0 0 14px rgba(255,77,109,.6)}',
      '#sh-title .tag{font-size:13px;opacity:.85;margin:10px 0 20px}',
      '#sh-title .ctl{display:grid;grid-template-columns:auto auto;gap:4px 16px;justify-content:center;font-size:12.5px;margin:14px 0}',
      '#sh-title .ctl b{color:' + hex(KIT.uiGold) + ';font-weight:800;text-align:right}',
      '#sh-title .ctl span{opacity:.85;text-align:left}',
      '#sh-title .ctl-title{margin:12px 0 2px;font-size:14px;font-weight:800;letter-spacing:2px;color:' + hex(KIT.uiGold) + '}',
      '#sh-title .cr{font-size:11px;color:#93a3bb;margin-top:16px}',
      // VIEC code68: on short viewports (900x560) the title card was taller than
      // the screen and flex centering clipped the logo top + credits line.
      '@media (max-height:500px){#sh-title .sh-card{padding:10px 20px}',
      '  #sh-title h1{font-size:44px}',
      '  #sh-title .tag{margin:4px 0 8px}#sh-title .ctl-title{margin:6px 0 2px}',
      '  #sh-title .ctl{gap:2px 14px;font-size:11.5px;margin:8px 0}',
      '  #sh-title .cr{margin-top:6px}}',
      '#sh-touch{position:absolute;inset:0;pointer-events:none;display:none}',
      '#sh-touch.on{display:block}',
      '#sh-stickbase{position:absolute;left:26px;bottom:30px;width:128px;height:128px;border-radius:50%;',
      '  background:rgba(8,14,30,.4);border:2px solid rgba(255,255,255,.25);pointer-events:auto;touch-action:none}',
      '#sh-stickknob{position:absolute;left:50%;top:50%;width:56px;height:56px;margin:-28px 0 0 -28px;border-radius:50%;',
      '  background:rgba(255,209,102,.55);border:2px solid rgba(255,255,255,.5)}',
      '.sh-tbtn{position:absolute;pointer-events:auto;touch-action:none;border-radius:50%;display:flex;align-items:center;',
      '  justify-content:center;font-weight:900;color:#fff;background:rgba(8,14,30,.5);border:2px solid rgba(255,255,255,.3);',
      '  text-shadow:0 1px 2px #000}',
      '.sh-tbtn.hold{background:rgba(255,209,102,.4)}',
      '#sh-bf{right:24px;bottom:120px;width:86px;height:86px;font-size:15px;border-color:rgba(138,255,106,.6)}',
      '#sh-bb{right:34px;bottom:26px;width:66px;height:66px;font-size:13px;border-color:rgba(255,77,109,.6)}',
      '#sh-be{right:126px;bottom:34px;width:58px;height:58px;font-size:14px}',
      '#sh-bj{right:120px;bottom:112px;width:58px;height:58px;font-size:13px}',
    ].join('\n');
    document.head.appendChild(st);
  }

  function h(tag, cls, parent, html) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    if (parent) parent.appendChild(n);
    return n;
  }

  function mount(rootEl) {
    if (mounted) return;
    mounted = true;
    css();
    root = rootEl || document.getElementById('ui');
    if (!root) return;
    const R = h('div', null, root);
    R.id = 'sh-root';
    el.root = R;

    // top-left: money + heat
    const tl = h('div', 'sh-tl', R);
    el.money = h('div', 'sh-panel', tl, '0₫'); el.money.id = 'sh-money';
    // rescue debt (fuel.js 'hanoi36_fuel' ledger) — red line under the money,
    // shown only while debt > 0 so the player always knows rescue is not free
    el.debt = h('div', 'sh-panel', tl, ''); el.debt.id = 'sh-debt';
    // clock (user 2026-12-09: "hiển thị thời gian... để biết tối sáng")
    // LOI #25: placeholder was '☀ 12:00' — the ☀ rendered as tofu until the
    // first clock update; ASCII day word matches the #19b clock format below.
    el.clock = h('div', 'sh-panel', tl, 'NGÀY 12:00'); el.clock.id = 'sh-clock';
    const heatRow = h('div', 'sh-panel', tl); heatRow.id = 'sh-heat';
    el.heatLab = h('span', 'lab', heatRow, 'HEAT');
    el.stars = [];
    // VIEC lỗi 7: đầy 5 sao — truy nã thật lên tới 5 (pursuit level), bảng cũ chỉ 3
    for (let i = 0; i < 5; i++) el.stars.push(h('span', 'sh-star', heatRow, STAR_SVG));
    // VIEC my5: vitals card — one bordered panel holds the three bar rows
    const vit = h('div', 'sh-panel', tl); vit.id = 'sh-vitals';
    // health bar (gate 2): reads player.state.health
    const hpRow = h('div', null, vit); hpRow.id = 'sh-health';
    el.hpLab = h('span', 'lab', hpRow, 'MÁU');
    const hpBar = h('div', null, hpRow); hpBar.id = 'sh-hbar';
    el.hpFill = h('div', null, hpBar); el.hpFill.id = 'sh-hfill';
    el.hpVal = h('span', null, hpRow, '100'); el.hpVal.id = 'sh-hval';
    // NO BỤNG bar (VIEC 2026-12-28, lỗi 12): right under MÁU — the belly is its
    // own visible bar now, so "đói" can never be a mystery again
    const fedRow = h('div', null, vit); fedRow.id = 'sh-fedrow';
    el.fedLab = h('span', 'lab', fedRow, 'NO BỤNG');
    const fedBar = h('div', null, fedRow); fedBar.id = 'sh-fedbar';
    el.fedFill = h('div', null, fedBar); el.fedFill.id = 'sh-fedfill';
    el.fedVal = h('span', null, fedRow, '100'); el.fedVal.id = 'sh-fval';
    // stamina bar (batch 2026-12-09): mirrors the hp row
    const stRow = h('div', null, vit); stRow.id = 'sh-stamina';
    el.stRow = stRow;
    el.stLab = h('span', 'lab', stRow, 'THỂ LỰC');
    const stBar = h('div', null, stRow); stBar.id = 'sh-stbar';
    el.stFill = h('div', null, stBar); el.stFill.id = 'sh-stfill';
    el.stVal = h('span', null, stRow, '100'); el.stVal.id = 'sh-sval';
    // race HUD (batch 2026-12-09): row under stamina bar, hidden until racing
    el.race = h('div', 'sh-panel', tl, 'Hạng - · Vòng -'); el.race.id = 'sh-race';
    el.race.style.display = 'none';
    // countdown overlay (batch 2026-12-09): giant centered number / GO!
    el.cd = h('div', null, R); el.cd.id = 'sh-cd';
    el.cdTxt = h('span', null, el.cd, '');
    // results card (batch 2026-12-09): centered, shown on phase 'done'
    const rc = h('div', 'sh-panel', R); rc.id = 'sh-rcard'; rc.style.display = 'none';
    el.rcard = rc;
    h('h2', null, rc, 'KẾT THÚC CUỘC ĐUA');
    el.rcRows = h('div', null, rc);
    h('div', 'hint', rc, '[R] đua lại · [Esc] thôi');

    // top-right: minimap
    const mw = h('div', 'sh-panel', R, ''); mw.id = 'sh-mapwrap';
    el.map = h('canvas', null, mw); el.map.id = 'sh-map';
    el.map.width = 360; el.map.height = 360; // 2x for crispness (CSS 180px)
    // VIEC code88: kéo minimap để xem quanh; nhả chuột rồi player chạy là map
    // tự về tâm (kiểm tra trong drawMinimap). Double-click cũng về tâm ngay.
    let miniDrag = null;
    const cap = (t, id) => { try { t.setPointerCapture(id); } catch (e) { /* synthetic pointer */ } };
    el.map.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      miniDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      cap(el.map, e.pointerId);
      e.preventDefault();
    });
    el.map.addEventListener('pointermove', (e) => {
      if (!miniDrag || e.pointerId !== miniDrag.id) return;
      const rc = el.map.getBoundingClientRect();
      const k = el.map.width / (rc.width || 1);          // client px -> canvas px
      miniPanX += (e.clientX - miniDrag.x) * k;
      miniPanY += (e.clientY - miniDrag.y) * k;
      miniPanAnchor = null;                              // đang kéo: chưa xét về tâm
      miniDrag.x = e.clientX; miniDrag.y = e.clientY;
    });
    const miniDragEnd = (e) => {
      if (!miniDrag || e.pointerId !== miniDrag.id) return;
      miniDrag = null;
      const ps = ctx.player && ctx.player.state;
      miniPanAnchor = ps ? { x: ps.x, z: ps.z } : null;  // về tâm khi player chạy xa
    };
    el.map.addEventListener('pointerup', miniDragEnd);
    el.map.addEventListener('pointercancel', miniDragEnd);
    el.map.addEventListener('dblclick', () => { miniPanX = miniPanY = 0; miniPanAnchor = null; });

    // top-right buttons under/next to map
    const tr = h('div', 'sh-tr', R);
    el.langBtn = h('button', 'sh-icbtn', tr, 'VI');
    el.pauseBtn = h('button', 'sh-icbtn', tr, PAUSE_SVG);
    el.langBtn.addEventListener('click', () => setLang(lang === 'vi' ? 'en' : 'vi'));
    el.pauseBtn.addEventListener('click', () => { if (!titleOn) pause(true); });

    // bottom-right: speedometer
    const sw = h('div', 'sh-panel', R, ''); sw.id = 'sh-spdwrap';
    el.spd = h('canvas', null, sw); el.spd.id = 'sh-spd';
    el.spd.width = 264; el.spd.height = 264; // CSS 132px

    // LOI #57 (GOPY D): mission board joins the top-left cluster (below the
    // race row) instead of bottom-centre — flex flow guarantees no overlap.
    const mp = h('div', 'sh-panel', tl); mp.id = 'sh-mission';
    el.mVi = h('div', null, mp, '—'); el.mVi.id = 'sh-m-vi';
    el.mEn = h('div', null, mp, ''); el.mEn.id = 'sh-m-en';
    const bar = h('div', null, mp); bar.id = 'sh-m-bar';
    el.mFill = h('div', null, bar); el.mFill.id = 'sh-m-fill';

    // toasts
    el.toasts = h('div', null, R); el.toasts.id = 'sh-toasts';
    el.mission = mp;
    // item 14 (2026-12-22): corner stack for police radio + tight-space hints
    el.toastsCorner = h('div', null, R); el.toastsCorner.id = 'sh-toasts-corner';
    // VIEC code71: the #sh-feed Phây board is removed — the phone addon's
    // docked mini phone (phone.js) lives in that spot now. el.feed* stay
    // undefined; updateFeedBoard()/feedRender() guard on them and no-op.

    // death overlay (user 2026-12-09: death now exists).
    // VIEC code48 #4: fully dark screen for the 2 s down-time (was a red tint),
    // wake happens at the hospital gate — no "respawning" promise.
    el.dead = h('div', null, R); el.dead.id = 'sh-dead';
    el.dead.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(0,0,0,.97);pointer-events:none;z-index:40';
    const dVi = h('div', null, el.dead, 'BẠN ĐÃ GỤC');
    dVi.style.cssText = 'font:900 44px system-ui,"Segoe UI",sans-serif;color:#ff4433;text-shadow:0 2px 10px #000;letter-spacing:2px';
    const dEn = h('div', null, el.dead, '');   // VIEC code48 #4: darkness only, no subtitle
    dEn.style.cssText = 'display:none';

    // GOPY E (#58): arrest screen — "BỊ BẮT" for ~4 s: the real violations,
    // the star-scaled fine, what is left in the wallet and whether the running
    // mission survives. Enter skips once, auto-hide at 4.2 s; pointer-events
    // none so gameplay keys keep flowing underneath.
    el.bust = h('div', null, R); el.bust.id = 'sh-bust';
    el.bust.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;flex-direction:column;background:rgba(8,8,26,.66);pointer-events:none;z-index:42;text-align:center';
    const bVi = h('div', null, el.bust, 'BỊ BẮT');
    bVi.style.cssText = 'font:900 46px system-ui,"Segoe UI",sans-serif;color:#ff3344;text-shadow:0 2px 12px #000;letter-spacing:3px';
    const bEn = h('div', null, el.bust, 'BUSTED — the police caught up with you');
    bEn.style.cssText = 'font:600 14px system-ui,"Segoe UI",sans-serif;color:#ffd7d7;margin-top:4px;text-shadow:0 1px 4px #000';
    el.bustLines = h('div', null, el.bust, '');
    // VIEC code57 #4: keep long broke-wording lines inside the viewport
    el.bustLines.style.cssText = 'font:600 15px system-ui,"Segoe UI",sans-serif;color:#fff;margin-top:10px;text-shadow:0 1px 4px #000;line-height:1.55;max-width:min(560px,92vw);overflow-wrap:break-word;padding:0 12px';
    // "ĐANG BỊ BẮT" meter — fills while a chaser holds the 2 s arrest window.
    el.bustWarn = h('div', null, R); el.bustWarn.id = 'sh-bustwarn';
    el.bustWarn.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:132px;display:none;flex-direction:column;align-items:center;pointer-events:none;z-index:21';
    const bwT = h('div', null, el.bustWarn, 'ĐANG BỊ BẮT');
    el.bustWarnT = bwT;   // label swaps to "Đang bị lập biên bản..." at 1–2 sao
    bwT.style.cssText = 'font:800 13px system-ui,"Segoe UI",sans-serif;color:#ff6b6b;text-shadow:0 1px 3px #000;letter-spacing:1px';
    const bwTr = h('div', null, el.bustWarn, '');
    bwTr.style.cssText = 'width:220px;height:7px;margin-top:4px;background:rgba(0,0,0,.55);border:1px solid #7a1f1f;border-radius:4px;overflow:hidden';
    el.bustWarnFill = h('div', null, bwTr, '');
    el.bustWarnFill.style.cssText = 'width:0%;height:100%;background:linear-gradient(90deg,#ff9d4d,#ff3344)';
    // Ticket box (1–2 sao "lập biên bản"): a short notice, NOT the full-screen
    // BỊ BẮT overlay — fine, real faults, and the broke warning. ~4 s, then gone.
    el.ticket = h('div', null, R); el.ticket.id = 'sh-ticket';
    el.ticket.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:170px;display:none;flex-direction:column;align-items:center;gap:3px;pointer-events:none;z-index:22;background:rgba(10,12,24,.88);border:1px solid rgba(255,209,102,.35);border-radius:10px;padding:10px 16px;max-width:min(560px,92vw);text-align:center';
    el.ticketLines = h('div', null, el.ticket, '');
    el.ticketLines.style.cssText = 'font:600 14px system-ui,"Segoe UI",sans-serif;color:#ffe9b0;text-shadow:0 1px 3px #000;line-height:1.5';
    // Enter skips the arrest screen once (capture phase: beats dialogue keys
    // that would otherwise swallow the first Enter).
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || el.bust.style.display !== 'flex') return;
      const lb = ctx.police && ctx.police.lastBust;
      bustSkipId = lb ? lb.id : bustSkipId;
      e.preventDefault(); e.stopPropagation();
    }, true);

    // shop panel (user 2026-12-09: "có tiền thì mua được gì")
    el.shop = h('div', null, R); el.shop.id = 'sh-shop';
    el.shop.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:none;background:rgba(12,14,20,.95);border:1px solid rgba(255,209,102,.35);border-radius:10px;padding:14px 16px;min-width:320px;max-width:92vw;z-index:50;color:#eee;font:500 13px system-ui,"Segoe UI",sans-serif;box-shadow:0 8px 40px #000';
    const shT = h('div', null, el.shop, 'CỬA HÀNG — STREET SHOP');
    shT.style.cssText = 'font-weight:900;color:#ffd166;font-size:15px;margin-bottom:8px;letter-spacing:1px';
    el.shopList = h('div', null, el.shop);
    const shH = el.shopFoot = h('div', null, el.shop, '');
    shH.style.cssText = 'opacity:.6;font-size:11px;margin-top:8px;text-align:center';

    buildBigMap(R);
    buildPause(R);
    buildTitle(R);
    buildTouch(R);
    setLang(lang);
    applyMuteUI();
    // gate-2 fix: main.js's fixed-step loop never ticks the HUD, so the
    // minimap/speedo canvases stayed blank all session. Drive update() from
    // our own loop instead (update is cheap and idempotent).
    // LOI #29: the QA harness gates rAF into a ONE-slot queue (lib.py) and
    // steps frames with __one(); a self-re-registering rAF loop here would
    // own that slot forever, starving main.js frame() — camera.update and
    // render then never run during mission runs and QA shots catch a stale
    // or cleared canvas ("player-less" frames). Under the gate (__run===false)
    // schedule with setTimeout so the slot stays reserved for frame();
    // real browsers (no gate, __run undefined) keep the rAF path unchanged.
    const loop = () => {
      if (window.__run === false) setTimeout(tick, 16); else requestAnimationFrame(tick);
    };
    const tick = () => {
      loop();
      if (!mounted) return;
      update(ctx.player ? ctx.player.state : null, ctx.missions, null);
      if (bigOn) drawBigMap();
    };
    loop();
  }

  // ---- pause menu ----
  function buildPause(R) {
    const ov = h('div', 'sh-overlay', R); ov.id = 'sh-pausemenu'; ov.style.display = 'none';
    const card = h('div', 'sh-panel sh-card', ov);
    el.pTitle = h('h2', null, card, 'TẠM DỪNG');
    el.pResume = h('button', 'sh-btn primary', card, 'Tiếp tục');
    el.pRestart = h('button', 'sh-btn', card, 'Chơi lại nhiệm vụ');
    el.pQuit = h('button', 'sh-btn', card, 'Bỏ nhiệm vụ đang làm');
    el.pQuit.addEventListener('click', () => {
      pause(false); if (ctx.setPaused) ctx.setPaused(false);
      if (ctx.story && ctx.story.giveUp) ctx.story.giveUp();
    });
    const rowL = h('div', 'sh-row', card);
    el.pLangVi = h('button', 'sh-btn', rowL, 'Tiếng Việt');
    el.pLangEn = h('button', 'sh-btn', rowL, 'English');
    el.pMute = h('button', 'sh-btn', card, 'Âm thanh: Bật');
    el.pNote = h('div', 'sh-note', card, '');
    // No third-party 3D models ship (the muon VN pack was evaluated and
    // dropped as deformed — see assets/CREDITS.md), so no credit line here.
    el.pResume.addEventListener('click', () => { pause(false); if (ctx.setPaused) ctx.setPaused(false); });
    el.pRestart.addEventListener('click', () => {
      const m = ctx.missions;
      if (m && m.active) m.start(m.active.id);
      pause(false);
      if (ctx.setPaused) ctx.setPaused(false);
    });
    el.pLangVi.addEventListener('click', () => setLang('vi'));
    el.pLangEn.addEventListener('click', () => setLang('en'));
    el.pMute.addEventListener('click', () => {
      muted = !muted;
      if (ctx.audio && ctx.audio.setMuted) ctx.audio.setMuted(muted);
      savePrefs(); applyMuteUI();
    });
    el.pauseOv = ov;
  }
  function applyMuteUI() {
    const S = STR[lang];
    if (el.pMute) el.pMute.textContent = S.sound + ': ' + (muted ? S.off : S.on);
    if (el.pLangVi) el.pLangVi.style.outline = lang === 'vi' ? '2px solid ' + hex(KIT.uiGold) : 'none';
    if (el.pLangEn) el.pLangEn.style.outline = lang === 'en' ? '2px solid ' + hex(KIT.uiGold) : 'none';
  }

  // ---- title screen ----
  function buildTitle(R) {
    const ov = h('div', 'sh-overlay', R); ov.id = 'sh-title'; ov.style.display = 'none';
    const card = h('div', null, ov); card.className = 'sh-card';
    h('h1', null, card, 'PHỐ HÀ NỘI');
    const sub = h('div', 'sub', card, 'RIDE OR DIE');
    el.tTag = h('div', 'tag', card, '');
    el.tStart = h('button', 'sh-btn primary', card, 'BẮT ĐẦU');
    el.tStart.style.maxWidth = '280px'; el.tStart.style.margin = '0 auto';
    el.tCtlTitle = h('div', null, card, ''); el.tCtlTitle.className = 'ctl-title';
    el.tCtl = h('div', 'ctl', card, '');
    el.tCr = h('div', 'cr', card, '');
    el.tStart.addEventListener('click', () => {
      if (ctx.audio && ctx.audio.start) { try { ctx.audio.start(); } catch (e) { /* no audio */ } }
      hideTitle();
      if (onStartCb) { const f = onStartCb; onStartCb = null; f(); }
    });
    window.addEventListener('keydown', (e) => {   // Enter works as well as the mouse
      if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat && onStartCb && ov.style.display !== 'none') { e.preventDefault(); e.stopImmediatePropagation(); el.tStart.click(); }
    }, true);
    el.titleOv = ov;
    fillTexts();
  }
  function fillTexts() {
    const S = STR[lang];
    if (el.tTag) el.tTag.textContent = S.tagline;
    if (el.tStart) el.tStart.textContent = S.start;
    // the release bundle is game.<hash>.js: show its first 4 characters, so a player can tell which build is open
    const b = document.querySelector('link[rel="modulepreload"][href*="game."]'), m = b && /game\.([0-9a-f]{4})/.exec(b.getAttribute('href'));
    if (el.tCr) el.tCr.textContent = S.credits + (m ? ' · ' + (S === STR.en ? 'build ' : 'bản ') + m[1] : '');
    if (el.tCtlTitle) el.tCtlTitle.textContent = S.controlsTitle;
    if (el.tCtl) {
      el.tCtl.innerHTML = '';
      for (const [k, v] of CONTROLS[lang]) {
        h('b', null, el.tCtl, k);
        h('span', null, el.tCtl, v);
      }
    }
    if (el.pTitle) el.pTitle.textContent = S.pauseTitle;
    if (el.pResume) el.pResume.textContent = S.resume;
    if (el.pRestart) el.pRestart.textContent = S.restart;
    if (el.pNote) el.pNote.textContent = S.savedNote;
    if (el.heatLab) el.heatLab.textContent = lang === 'vi' ? 'NÓNG' : 'HEAT';
    if (el.hpLab) el.hpLab.textContent = lang === 'vi' ? 'MÁU/HP' : 'HEALTH/MÁU';
    if (el.bigCap) el.bigCap.textContent = lang === 'vi' ? 'BẢN ĐỒ — PHỐ HÀ NỘI' : 'MAP — HANOI STREETS';
    if (el.bigHint) el.bigHint.textContent = lang === 'vi' ? 'Kéo chuột để xem chỗ khác · Lăn chuột hoặc +- để phóng to · M hoặc bấm chuột để đóng' : 'Drag to look around · Wheel or +- to zoom · Press M or click to close';
    paintLegend();   // keep legend words in the new language
    applyMuteUI();
  }

  // ---- touch controls (only on coarse pointers) ----
  function buildTouch(R) {
    const wrap = h('div', null, R); wrap.id = 'sh-touch';
    el.touchWrap = wrap;
    const coarse = (window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
    if (coarse) wrap.classList.add('on');
    // joystick
    const base = h('div', null, wrap); base.id = 'sh-stickbase';
    const knob = h('div', null, base); knob.id = 'sh-stickknob';
    el.knob = knob;
    let stickId = null;
    const setKnob = (dx, dy) => { knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; };
    const stickMove = (e) => {
      const r = base.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const rad = r.width / 2 - 10;
      const d = Math.hypot(dx, dy);
      if (d > rad) { dx = dx / d * rad; dy = dy / d * rad; }
      setKnob(dx, dy);
      const nx = dx / rad, ny = dy / rad;
      tState.left = nx < -0.28 ? 1 : 0;
      tState.right = nx > 0.28 ? 1 : 0;
      tState.f = ny < -0.35 ? 1 : 0;
      tState.b = ny > 0.45 ? 1 : 0;
      tState.brake = tState.b;
      tState.run = Math.hypot(nx, ny) > 0.88 ? 1 : 0;
    };
    base.addEventListener('pointerdown', (e) => {
      stickId = e.pointerId;
      base.setPointerCapture(e.pointerId);
      stickMove(e);
      e.preventDefault();
    });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickMove(e); });
    const stickEnd = (e) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      setKnob(0, 0);
      tState.left = tState.right = tState.f = tState.b = tState.brake = tState.run = 0;
    };
    base.addEventListener('pointerup', stickEnd);
    base.addEventListener('pointercancel', stickEnd);
    // buttons
    const mkBtn = (id, label, key, hold) => {
      const b = h('button', 'sh-tbtn', wrap, label); b.id = id;
      b.addEventListener('pointerdown', (e) => {
        b.setPointerCapture(e.pointerId);
        tState[key] = 1;
        b.classList.add('hold');
        e.preventDefault();
      });
      const up = (e) => { tState[key] = 0; b.classList.remove('hold'); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      if (!hold) { /* momentary same as hold for enter/jump */ }
      return b;
    };
    mkBtn('sh-bf', 'GAS', 'f', true);
    mkBtn('sh-bb', 'BRAKE', 'b', true);
    mkBtn('sh-be', 'E', 'enter', true);
    mkBtn('sh-bj', 'JUMP', 'jump', true);
    el.touchState = tState;
  }

  // ---- race HUD helpers (batch 2026-12-09) ----
  function raceState() {
    const gh = (typeof window !== 'undefined' && window.GH) || null;
    const fr = (gh && gh.race && gh.race.state) || null;   // free race (38_race.js)
    if (fr && fr.phase && fr.phase !== 'idle') return fr;
    // race fix: story races (NV 5/8/11/15) live inside 40_missions.js and never
    // touch GH.race, so with the old single source the Hạng/Vòng panel and the
    // minimap rival dots stayed dark for the whole story campaign.
    const ms = (gh && gh.missions && typeof gh.missions.raceState === 'function')
      ? gh.missions.raceState() : null;
    return ms || fr;
  }
  // show/hide the countdown overlay; txt '' hides, re-triggers pop animation on change
  function setCd(txt) {
    if (txt === curCd) return;
    curCd = txt;
    if (!txt) { el.cd.style.display = 'none'; return; }
    el.cd.style.display = 'flex';
    el.cdTxt.textContent = txt;
    el.cdTxt.style.animation = 'none';
    void el.cdTxt.offsetWidth; // force reflow so the animation restarts
    el.cdTxt.style.animation = '';
  }

  // ---- minimap ----
  const VIEW = 250; // metres from player to map edge
  // GOPY #54 (LOI #54): minimap xoay kiểu GTA — hướng đi luôn chỉ LÊN trên màn hình,
  // toàn bộ bản đồ xoay quanh người chơi. mapRot = góc nhìn đã làm mượt (rad);
  // lastW2M = ánh xạ world→map của frame gần nhất (hook test mapXY).
  let mapRot = null;
  let lastW2M = null;
  // VIEC code72 lượt 2: objective markers are picture icons now, not bare
  // diamonds — lantern = gold star, start = play triangle, target = flag
  function drawMarker(g, m, mx, my, s2) {
    const key = m.kind === 'lantern' ? 'star' : m.kind === 'start' ? 'start' : 'dest';
    g.save();
    if (m.kind === 'lantern') { g.shadowColor = hex(GUIDE_COL.mission.hex); g.shadowBlur = 8; }
    drawIcon(g, key, mx, my, s2 * 1.45, null, true);
    g.restore();
  }

  function drawMinimap(ps, missions) {
    const cv = el.map;
    if (!cv) return;
    const g = cv.getContext('2d');
    const S = cv.width, c = S / 2;
    const scale = S / (VIEW * 2);
    const px = ps ? ps.x : 0, pz = ps ? ps.z : 0;
    // GOPY #54: góc xoay = hướng nhìn (camera khi lái/đi bộ, heading khi thiếu camera).
    // Nội suy cung ngắn nhất qua ±180° (không giật), snap khi đã khớp ⇒ đứng yên không rung.
    const cam0 = ctx.player && ctx.player.camera;
    const hh = (cam0 && typeof cam0.yaw === 'number') ? cam0.yaw
      : (ps ? (ps.heading || 0) : 0);
    if (mapRot === null) mapRot = hh;
    else {
      const dd = Math.atan2(Math.sin(hh - mapRot), Math.cos(hh - mapRot));
      mapRot = Math.abs(dd) < 2e-3 ? hh : mapRot + dd * 0.22;
    }
    // forward thế giới = (sin h, cos h); sau khi xoay theo th = h + π thì forward
    // chạm (0,−1) = trên màn hình. Bắc thật = world −z ⇒ chữ N chạy quanh viền.
    const th = mapRot + Math.PI, ct = Math.cos(th), sth = Math.sin(th);
    // VIEC code88: sau khi kéo thả, player chạy quá 20 m khỏi điểm nhả ⇒ về tâm
    if (miniPanAnchor && Math.hypot(px - miniPanAnchor.x, pz - miniPanAnchor.z) > 20) {
      miniPanX = miniPanY = 0; miniPanAnchor = null;
    }
    const W2M = (wx, wz) => {
      const dx = (wx - px) * scale, dz = (wz - pz) * scale;
      return [c + dx * ct - dz * sth + miniPanX, c + dx * sth + dz * ct + miniPanY];
    };
    lastW2M = W2M;
    g.clearRect(0, 0, S, S);
    // backdrop
    g.fillStyle = 'rgba(10,17,34,0.92)';
    g.fillRect(0, 0, S, S);
    // water bodies for context (ellipse xoay theo th để hồ không "đứng" khi map xoay)
    const pois = (ctx.city && ctx.city.pois) || {};
    const tay = pois.tayLake || LAYOUT.tayLake;
    const lk = pois.lake || LAYOUT.lake;
    g.fillStyle = 'rgba(46,111,106,0.75)';
    g.beginPath();
    g.ellipse(...W2M(tay.x, tay.z), tay.rx * scale, tay.rz * scale, th, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(...W2M(lk.x, lk.z), lk.rx * scale, lk.rz * scale, th, 0, Math.PI * 2);
    g.fill();
    // code53 VIEC #2: the Red River on the minimap too — water colour, under roads
    if (ctx.city && ctx.city.riverX) {
      const hw = ctx.city.riverHW || 110;
      g.fillStyle = 'rgba(126,78,50,0.85)';   // silt-brown like the world water
      g.beginPath();
      for (let z = -1240; z <= 1240; z += 40) g.lineTo(...W2M(ctx.city.riverX(z) - hw, z));
      for (let z = 1240; z >= -1240; z -= 40) g.lineTo(...W2M(ctx.city.riverX(z) + hw, z));
      g.closePath(); g.fill();
    }
    // roads
    const roads = ctx.city && ctx.city.roads;
    if (roads && roads.nodes && roads.edges) {
      const nodes = roads.nodes;
      g.lineCap = 'round';
      const kinds = {
        arterial: ['rgba(216,222,232,0.95)', 3.4],
        street: ['rgba(150,158,172,0.8)', 2.0],
        lane: ['rgba(96,104,120,0.65)', 1.1],
      };
      for (const kind of ['lane', 'street', 'arterial']) {
        const [col, wdt] = kinds[kind] || kinds.street;
        g.strokeStyle = col;
        g.lineWidth = wdt * (S / 360);
        g.beginPath();
        let any = false;
        for (const e of roads.edges) {
          if ((e.kind || 'street') !== kind) continue;
          const na = nodes[e.a], nb = nodes[e.b];
          if (!na || !nb) continue;
          const [ax, ay] = W2M(na.x, na.z), [bx, by] = W2M(nb.x, nb.z);
          // skip edges fully off-map (cheap cull)
          if ((ax < -60 && bx < -60) || (ax > S + 60 && bx > S + 60) ||
              (ay < -60 && by < -60) || (ay > S + 60 && by > S + 60)) continue;
          g.moveTo(ax, ay); g.lineTo(bx, by);
          any = true;
        }
        if (any) g.stroke();
      }
    }
    // code53 VIEC #2: bridges read as bridges on the minimap (red, like the big
    // map) + the "Sông Hồng" name pinned toward the river (edge when off-view)
    {
      const roads2 = ctx.city && ctx.city.roads;
      if (roads2 && roads2.edges) {
        const nodes2 = roads2.nodes;
        g.strokeStyle = hex(KIT.bridgeRed);
        g.lineWidth = 2.6 * (S / 360);
        g.lineCap = 'round';
        g.beginPath();
        let anyB = false;
        for (const e of roads2.edges) {
          if (!e.y) continue;
          const na = nodes2[e.a], nb = nodes2[e.b];
          if (!na || !nb) continue;
          g.moveTo(...W2M(na.x, na.z)); g.lineTo(...W2M(nb.x, nb.z)); anyB = true;
        }
        const hb = LAYOUT.hucBridge;
        if (hb) { g.moveTo(...W2M(hb.x0, hb.z0)); g.lineTo(...W2M(hb.x1, hb.z1)); anyB = true; }
        if (anyB) g.stroke();
      }
      if (ctx.city && ctx.city.riverX) {
        const lz = clamp(pz, -1150, 1150), mg = S / 9;
        const [lx, ly] = W2M(ctx.city.riverX(lz), lz);
        g.font = '700 ' + Math.round(S / 30) + 'px system-ui,"Segoe UI",sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 3; g.strokeStyle = 'rgba(8,13,28,0.9)';
        if (lx > 4 && lx < S - 4 && ly > 4 && ly < S - 4 && Math.abs(ctx.city.riverX(lz) - px) < 420) {   // the name belongs on the water: no river in view, no name
          const tx = clamp(lx, mg * 1.6, S - mg * 1.6), ty = clamp(ly, mg, S - mg);
          g.strokeText('Sông Hồng', tx, ty);
          g.fillStyle = 'rgba(150,205,225,0.95)';
          g.fillText('Sông Hồng', tx, ty);
        }
      }
    }
    // mission markers: diamonds (gold = start, green = target), lantern stars
    // LOI #40: dim unrelated mission dots on the MINIMAP while a story mission
    // runs so the destination star (story.js map layer) reads clearly; rivals stay bright.
    const mDim = storyActive();
    if (mDim) g.globalAlpha = 0.3;
    if (missions && missions.markers) {
      let nl = null, nd = Infinity;
      for (const m of missions.markers()) {
        let [mx, my] = W2M(m.x, m.z);
        const pad = 12;
        const cl = mx < pad || mx > S - pad || my < pad || my > S - pad;
        mx = clamp(mx, pad, S - pad); my = clamp(my, pad, S - pad);
        drawMarker(g, m, mx, my, cl ? 5 : 7);
        if (m.kind === 'lantern') {
          const d = Math.hypot(m.x - px, m.z - pz);
          if (d < nd) { nd = d; nl = m; }
        }
      }
      // edge arrow + distance to the nearest uncollected lantern
      if (nl) {
        const a = Math.atan2(nl.z - pz, nl.x - px);
        const as = a + th;                 // GOPY #54: hướng trên map đã xoay
        const r = c - 20;
        const ax = c + Math.cos(as) * r, ay = c + Math.sin(as) * r;
        g.save();
        g.translate(ax, ay);
        g.rotate(as);
        g.fillStyle = hex(GUIDE_COL.mission.hex);   // VIEC code72: mission gold
        g.strokeStyle = 'rgba(0,0,0,0.85)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(11, 0); g.lineTo(-7, -8); g.lineTo(-3, 0); g.lineTo(-7, 8); g.closePath();
        g.fill(); g.stroke();
        g.restore();
        const lx = clamp(c + Math.cos(as) * (r - 22), 22, S - 22);
        const ly = clamp(c + Math.sin(as) * (r - 22), 12, S - 12);
        g.font = 'bold ' + Math.round(S / 16) + 'px sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.85)';
        const txt = nd >= 1000 ? (nd / 1000).toFixed(1) + 'km' : Math.round(nd) + 'm';
        g.strokeText(txt, lx, ly);
        g.fillStyle = hex(GUIDE_COL.mission.hex);
        g.fillText(txt, lx, ly);
      }
    }
    if (mDim) g.globalAlpha = 1;
    // VIEC code72 lượt 2: race rivals get the crossed-flags icon (raw: rivals
    // stay visible even when bunched together), under the player arrow
    const rsv = raceState();
    if (rsv && rsv.rivals) {
      for (const r of rsv.rivals) {
        const [rx, ry] = W2M(r.x, r.z);
        if (rx < -8 || rx > S + 8 || ry < -8 || ry > S + 8) continue;
        drawIcon(g, 'rival', rx, ry, 6, null, true);
      }
    }
    drawMapLayers(g, W2M, S, false);
    // player arrow — GOPY #54: trên map đã xoay, hướng đi luôn chỉ LÊN (không rotate)
    // VIEC code88: mũi tên đi theo pan (nằm đúng vị trí player trên map đã kéo)
    g.save();
    g.translate(c + miniPanX, c + miniPanY);
    g.fillStyle = '#ffffff';
    g.strokeStyle = 'rgba(0,0,0,0.9)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -11); g.lineTo(7.5, 9); g.lineTo(0, 4.5); g.lineTo(-7.5, 9);
    g.closePath();
    g.fill(); g.stroke();
    g.restore();
    // north tick — GOPY #54: chữ N chạy quanh viền theo hướng Bắc thật
    // (Bắc = world −z ⇒ góc viền = mapRot + π/2; quay mặt về Bắc thì N ở trên)
    const na = mapRot + Math.PI / 2;
    const ncx = c + Math.cos(na) * (c - 16), ncy = c + Math.sin(na) * (c - 16);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = '700 17px system-ui,"Segoe UI",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', ncx, ncy);
    g.strokeStyle = 'rgba(255,255,255,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(c + Math.cos(na) * (c - 27), c + Math.sin(na) * (c - 27));
    g.lineTo(c + Math.cos(na) * (c - 35), c + Math.sin(na) * (c - 35));
    g.stroke();
    // frame
    g.strokeStyle = 'rgba(255,209,102,0.4)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, S - 2, S - 2);
  }

  // ---- speedometer (only while riding) ----
  let spdOn = true;
  function drawSpeedo(ps) {
    const cv = el.spd;
    if (!cv) return;
    const g = cv.getContext('2d');
    const S = cv.width, c = S / 2;
    g.clearRect(0, 0, S, S);
    const kmh = ps ? Math.abs(ps.speed || 0) * 3.6 : 0;
    const maxK = 120;
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25; // 270° sweep
    const frac = clamp(kmh / maxK, 0, 1);
    // track
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = 13;
    g.beginPath(); g.arc(c, c, S * 0.38, a0, a1); g.stroke();
    // value arc (gold -> red near top speed)
    const grad = g.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, hex(KIT.uiGold));
    grad.addColorStop(1, hex(KIT.uiRed));
    g.strokeStyle = grad;
    g.beginPath(); g.arc(c, c, S * 0.38, a0, a0 + (a1 - a0) * frac); g.stroke();
    // ticks
    g.strokeStyle = 'rgba(255,255,255,0.5)';
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.font = '700 15px system-ui,"Segoe UI",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k <= maxK; k += 20) {
      const a = a0 + (a1 - a0) * (k / maxK);
      const r1 = S * 0.30, r2 = S * 0.335;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
      g.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2);
      g.stroke();
      g.fillText(String(k), c + Math.cos(a) * S * 0.245, c + Math.sin(a) * S * 0.245);
    }
    // needle
    const na = a0 + (a1 - a0) * frac;
    g.strokeStyle = hex(KIT.uiRed);
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(c - Math.cos(na) * S * 0.06, c - Math.sin(na) * S * 0.06);
    g.lineTo(c + Math.cos(na) * S * 0.30, c + Math.sin(na) * S * 0.30);
    g.stroke();
    // digital readout + gear-ish
    g.fillStyle = '#fff';
    g.font = '800 40px system-ui,"Segoe UI",sans-serif';
    g.fillText(String(Math.round(kmh)), c, c + S * 0.10);
    g.fillStyle = 'rgba(255,255,255,0.65)';
    g.font = '700 14px system-ui,"Segoe UI",sans-serif';
    g.fillText('km/h', c, c + S * 0.20);
    const onFoot = ps && ps.onFoot;
    const gear = onFoot ? 'N' : kmh < 2 ? 'N' : kmh < 20 ? '1' : kmh < 40 ? '2' : kmh < 60 ? '3' : '4';
    g.fillStyle = hex(KIT.uiGold);
    g.font = '800 22px system-ui,"Segoe UI",sans-serif';
    g.fillText(gear, c, c - S * 0.13);
  }

  // ---- per-frame update ----
  let mapTick = 0;
  function update(ps, missions, traffic) {
    if (!mounted || !el.root) return;
    // money + heat
    const money = (ps && typeof ps.money === 'number') ? ps.money
      : (missions && missions.money) || 0;
    if (money !== curMoney) { curMoney = money; el.money.textContent = fmtVND(money); }
    // rescue debt row (fuel.js ledger) — red, right under the money; static
    // flow inside .sh-tl so it can never overlap other cells at any size
    if (!debtAddon) debtAddon = (ctx.addons || []).find((a) => a && a.id === 'fuel' && typeof a.debt === 'number') || null;
    const dv = debtAddon && debtAddon.debt > 0 ? Math.round(debtAddon.debt) : 0;
    if (dv !== curDebt || lang !== curDebtLang) {
      curDebt = dv; curDebtLang = lang;
      el.debt.style.display = dv > 0 ? 'block' : 'none';
      if (dv > 0) el.debt.textContent = (lang === 'en' ? 'Rescue debt: ' : 'Nợ cứu hộ: ') + fmtVND(dv);
    }
    // clock: dayT 0=sunrise 06:00, .25=noon, .5=sunset, .75=midnight
    const dayT = (ctx && ctx.state && typeof ctx.state.dayT === 'number') ? ctx.state.dayT : 0.25;
    const hrs = (6 + dayT * 24) % 24;
    // LOI: use the real darkness factor (same source as radio/feed) — the old
    // dayT window said NGÀY through dusk 18:00-19:12 and pre-dawn 05:31-06:00
    const night = ((ctx && ctx.night) || 0) > 0.5;
    // LOI #19b: day/night word — the 🌙/☀ emoji rendered as tofu boxes in every
    // headless shot without an emoji font; LOI #30 restores the diacritics
    // (ĐÊM/NGÀY) — letters are not tofu, only emoji-range codepoints were
    const clk = (night ? 'ĐÊM ' : 'NGÀY ') + String(Math.floor(hrs)).padStart(2, '0') +
      ':' + String(Math.floor((hrs % 1) * 60)).padStart(2, '0');
    if (clk !== curClock) { curClock = clk; el.clock.textContent = clk; }
    // death overlay
    const dead = !!(ps && ps.dead);
    if (dead !== curDead) {
      curDead = dead;
      el.dead.style.display = dead ? 'flex' : 'none';
    }
    // GOPY E (#58): arrest overlay + "ĐANG BỊ BẮT" meter. Diff-cached —
    // lastBust is written once per bust and the meter width only moves when
    // the rounded percent changes, so there is no per-frame DOM rebuild.
    const pol = ctx.police || null;
    const lb = pol ? pol.lastBust : null;
    if (lb && lb.id !== curBustId) {
      curBustId = lb.id;
      el.bustLines.textContent = '';
      for (const s of lb.vi) {
        const d = document.createElement('div');
        d.textContent = s;
        el.bustLines.appendChild(d);
      }
    }
    const bustVis = !!(lb && lb.id !== bustSkipId && Date.now() - lb.at < 4200);
    if (bustVis !== curBustVis) {
      curBustVis = bustVis;
      el.bust.style.display = bustVis ? 'flex' : 'none';
    }
    const prog = (pol && pol.bustProg) ? pol.bustProg : 0;
    const warn = !bustVis && prog > 0.02 && prog < 1;
    if (warn !== curBustWarn) {
      curBustWarn = warn;
      el.bustWarn.style.display = warn ? 'flex' : 'none';
    }
    if (warn) {
      const w = Math.round(prog * 100);
      if (w !== curBustW) { curBustW = w; el.bustWarnFill.style.width = w + '%'; }
      // 1–2 sao: the same meter means a ticket is being written
      const kind = (pol && pol.bustKind) ? pol.bustKind() : 'bust';
      if (kind !== curBustKind) {
        curBustKind = kind;
        el.bustWarnT.textContent = kind === 'ticket' ? 'Đang bị lập biên bản...' : 'ĐANG BỊ BẮT';
      }
    }
    // ticket notice (1–2 sao): short box for ~4.2 s, diff-cached on lastTicket.id
    const lt = pol ? pol.lastTicket : null;
    if (lt && lt.id !== curTicketId) {
      curTicketId = lt.id;
      el.ticketLines.textContent = '';
      for (const s of lt.vi) {
        const d = document.createElement('div');
        d.textContent = s;
        el.ticketLines.appendChild(d);
      }
    }
    const tVis = !!(lt && Date.now() - lt.at < 4200);
    if (tVis !== curTicketVis) {
      curTicketVis = tVis;
      el.ticket.style.display = tVis ? 'flex' : 'none';
    }
    // VIEC lỗi 7: sáng theo mức truy nã THẬT — tier (pursuit level) khi >= 4,
    // không thì stars (heat, cap 3); trước đây kẹp cứng 0..3 nên mất sao 4-5
    const lvlRaw = pol ? (pol.tier >= 4 ? pol.tier : pol.stars) : 0;
    const heat = clamp(Math.round(lvlRaw || 0), 0, 5);
    el.stars.forEach((s, i) => s.classList.toggle('on', i < heat));
    // health bar
    const hp = ps && typeof ps.health === 'number' ? clamp(ps.health, 0, 100) : 100;
    if (hp !== curHp) {
      curHp = hp;
      el.hpFill.style.width = hp + '%';
      el.hpVal.textContent = String(Math.round(hp));
      el.hpFill.style.background = hp < 30 ? hex(KIT.uiRed)
        : 'linear-gradient(90deg,' + hex(KIT.uiGreen) + ',' + hex(KIT.uiGold) + ')';
    }
    // NO BỤNG bar (VIEC 2026-12-28, lỗi 12): reads state.fed DIRECTLY — bar and
    // hunger lines finally tell the same story. undefined = 100 (fresh start)
    const fed = ps && typeof ps.fed === 'number' ? clamp(ps.fed, 0, 100) : 100;
    if (fed !== curFed) {
      curFed = fed;
      el.fedFill.style.width = fed + '%';
      el.fedVal.textContent = String(Math.round(fed));
      el.fedFill.style.background = fed <= 20 ? '#ff6b5e' : '#ffb35c';
    }
    // stamina bar (batch 2026-12-09): player.state.stamina 0..100, undefined = 100.
    // VIEC 2026-12-28 (lỗi 20): stMax ceiling REMOVED — bar shows raw stamina
    const st = ps && typeof ps.stamina === 'number' ? clamp(ps.stamina, 0, 100) : 100;
    if (st !== curSt) {
      curSt = st;
      el.stFill.style.width = st + '%';
      el.stVal.textContent = String(Math.round(st));
      el.stFill.style.background = st < 25 ? '#8a93a5' : '#39d98a';
    }
    // VIEC code51 #3: belly at 0 — the stamina row flashes mild red (out of breath)
    const dizzy = fed <= 0;
    if (dizzy !== curDizzy) {
      curDizzy = dizzy;
      el.stRow.classList.toggle('sh-dizzy', dizzy);
    }
    // ---- race HUD (batch 2026-12-09): everything gated on window.GH.race.state ----
    // VIEC code47: when idle the row also carries the free-race guide line
    // ("Tới vạch xuất phát ... m") or the at-line prompt "[R] Xuất phát".
    const rs = raceState();
    const rph = rs ? rs.phase : 'idle';
    const fr0 = ((typeof window !== 'undefined' && window.GH) || {}).race;
    const frs = (fr0 && fr0.state) || null;
    let idleRow = '';
    if (rph === 'idle' && frs && frs.unlocked) {
      if (frs.nearLine) idleRow = '[R] Xuất phát';
      else if (frs.guide) idleRow = 'Tới vạch xuất phát ở hồ Gươm, ' +
        Math.round(frs.guideD) + ' m. Bấm R lần nữa để thôi.';
    }
    const visKey = rph + '|' + idleRow;
    if (visKey !== curRacePh) {
      curRacePh = visKey;
      el.race.style.display = (rph !== 'idle' || idleRow) ? '' : 'none';
      el.rcard.style.display = rph === 'done' ? '' : 'none';
      if (rph !== 'done') curRcKey = '';
    }
    if (rph === 'done') {
      // VIEC code61: at 900x560 the centred card lands on the docked quest panel
      // #st-panel — centre it in the free band right of the panel instead
      const p = document.getElementById('st-panel');
      const pr = p && getComputedStyle(p).display !== 'none' ? p.getBoundingClientRect() : null;
      if (pr && pr.width > 1) {
        const half = (el.rcard.offsetWidth / 2) || 138;
        const lo = pr.right + 10 + half, hi = window.innerWidth - 10 - half;
        const c = Math.min(Math.max(window.innerWidth / 2, lo), Math.max(lo, hi));
        el.rcard.style.left = Math.round(c) + 'px';
      } else el.rcard.style.left = '50%';
      // ...and below the centre toast stack (VIEC code61 task 3): at 900x560 two
      // wrapped toasts reach y225 while the centred card top sits at y197
      let topPx = window.innerHeight / 2;
      if (el.toasts && el.toasts.children.length) {
        const halfV = (el.rcard.offsetHeight / 2) || 84;
        let b = 0;
        for (const c of el.toasts.children) b = Math.max(b, c.getBoundingClientRect().bottom);
        if (b + 10 + halfV > topPx) topPx = Math.min(b + 10 + halfV, window.innerHeight - 10 - halfV);
      }
      el.rcard.style.top = Math.round(topPx) + 'px';
    }
    const tt = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') +
      '.' + Math.floor((t % 1) * 10);
    if (idleRow) {
      if (idleRow !== curRaceTxt) { curRaceTxt = idleRow; el.race.textContent = idleRow; }
    } else if (rph !== 'idle' && rs) {
      const rTxt = 'Hạng ' + (rs.pos != null ? rs.pos : '-') + '/' + (rs.total != null ? rs.total : '-') +
        ' · Vòng ' + (rs.lap != null ? rs.lap : '-') + '/' + (rs.laps != null ? rs.laps : '-') +
        ' · ' + tt(Math.max(0, rs.time || 0));
      if (rTxt !== curRaceTxt) { curRaceTxt = rTxt; el.race.textContent = rTxt; }
    }
    // countdown / GO! overlay
    if (rph === 'count') setCd(String(Math.max(1, Math.ceil(rs.countdown || 0))));
    else if (rph === 'race' && (rs.time || 0) < 0.9) setCd('GO!');
    else setCd('');
    // results card rows (VIEC code47: no +/- signs, plus time/record/half rows)
    if (rph === 'done' && rs && rs.results && rs.results.length) {
      const key = rs.results.map(r => r.name + '|' + r.pos + '|' + r.money).join(';') +
        '|' + (rs.time || 0).toFixed(1) + '|' + (rs.record || 0) + '|' + (rs.halfPrize ? 1 : 0);
      if (key !== curRcKey) {
        curRcKey = key;
        el.rcRows.textContent = '';
        for (const r of rs.results) {
          h('div', 'row', el.rcRows,
            r.pos + '. ' + r.name +
            (r.money > 0 ? '  ' + r.money.toLocaleString('vi-VN') + '₫' : ''));
        }
        h('div', 'row', el.rcRows, 'Giờ: ' + tt(Math.max(0, rs.time || 0)));
        if (rs.record > 0) {
          h('div', 'row', el.rcRows,
            'Kỷ lục: ' + tt(rs.record) + (rs.newRecord ? ' (mới!)' : ''));
        }
        if (rs.halfPrize) {
          h('div', 'row', el.rcRows, 'Đua lại cùng ngày: nửa thưởng.');
        }
      }
    }
    // mission panel
    // item 14 (2026-12-22): while a story mission runs, hide the free-roam
    // board — the story's own bottom-left panel already carries the objective.
    // item 3 (2026-12-22): also hide it while the story panel shows the idle
    // "find the next giver" hint — one objective panel at a time; at narrow
    // widths (390px) the two boards physically overlap (both bottom:16px).
    el.mission.style.display = storyPanelShown() ? 'none' : '';
    const act = missions && missions.active;
    if (act) {
      const ld = act.data;
      el.mVi.textContent = (ld && ld.beacons && Array.isArray(ld.got))
        ? act.vi + '  ·  Đèn: ' + (ld.count || 0) + '/' + ld.got.length
        : act.vi;
      el.mEn.textContent = act.en + '  ·  ' + fmtVND(act.reward);
      // 2026-12-15 N7D (N7-MIS-8): nhiệm vụ lantern (m4 "Sưu tầm 10 đèn lồng", 250000đ;
      // m12 "Thắp đèn đêm hội", 350000đ) KHÔNG có đồng hồ: nhánh 'lantern' trong start()
      // (40_missions.js:629-636) không gán a.timer/a.timerMax, nên hai trường này đứng yên
      // ở 0 (:563) còn `a.timer -= dt` (:688) lại kéo timer thành ÂM suốt nhiệm vụ.
      // Hai dòng dưới đây thì `total = 0 || 90 = 90` và `frac = clamp(timer/90, 0, 1) = 0`
      // => thanh đồng hồ vẽ rộng 0.0% + MÀU ĐỎ (frac < 0.25) xuyên suốt nhiệm vụ — đúng cái
      // người chơi luôn hiểu là "sắp hết giờ / sắp thua", trên một nhiệm vụ không có giờ và
      // không bao giờ thua vì giờ (updLantern :869-886 không đọc timer, không finish(false)).
      // Đây là hai dòng ĐỌC .timer/.timerMax duy nhất nằm ngoài 40_missions.js.
      // KHÔNG thêm giới hạn giờ: DEFS m4/m12 cũng không khai báo p.timer, và thêm một điều
      // kiện thua là quyết định data/scope của chủ tịch. Ở đây chỉ hết hiện: không có giờ
      // thì thanh đầy + màu thường; tiến độ thật đã có chữ "Đèn: n/N" ở trên (:780-781).
      const hasTimer = act.timerMax > 0;
      const total = hasTimer ? act.timerMax : 90;
      const frac = hasTimer ? clamp((act.timer || 0) / total, 0, 1) : 1;
      el.mFill.style.width = (frac * 100).toFixed(1) + '%';
      el.mFill.style.background = (hasTimer && frac < 0.25)
        ? hex(KIT.uiRed)
        : 'linear-gradient(90deg,' + hex(KIT.uiGold) + ',' + hex(KIT.uiGreen) + ')';
    } else {
      const k = window.GH && window.GH.story && window.GH.story.over ? 'over' : 'none';   // no flags left once the story is done
      el.mVi.textContent = STR[lang][k];
      el.mEn.textContent = STR[lang === 'vi' ? 'en' : 'vi'][k];
      el.mFill.style.width = '0%';
    }
    // LOI #57 (GOPY D): always-visible Phây board bottom-left (diff-cached) +
    // story objective panel docked under the cluster (self-throttled)
    updateFeedBoard();
    dockStoryPanel();
    // speedo + minimap (minimap at ~30 fps is plenty)
    // LOI: was !(ps && ps.onFoot) — true when ps is null, drawing a ghost speedo
    const ride = !!(ps && !ps.onFoot);
    if (ride !== spdOn) { spdOn = ride; el.spd.parentNode.style.visibility = ride ? '' : 'hidden'; }
    if (ride) drawSpeedo(ps);
    mapTick++;
    if (mapTick % 2 === 0) drawMinimap(ps, missions);
  }

  // ---- addon map layers: fn(g, worldToMap, size, isBigMap) drawn under the player arrow ----
  const mapLayers = [];
  function addMapLayer(fn) { if (typeof fn === 'function') mapLayers.push(fn); }
  // where the player's own scooter was left: a red dot with a white rim, while on foot
  function drawOwnRide(g, W2M, S, big) {
    const pl = ctx.player, v = pl && pl.ownRide, ps = pl && pl.state;
    if (!v || !ps || !ps.onFoot || !v.state || v.onWater) return;
    if (Math.hypot(v.state.x - ps.x, v.state.z - ps.z) < 4) return;
    const p = W2M(v.state.x, v.state.z), r = big ? S / 90 : 6;
    if (p[0] < r || p[0] > S - r || p[1] < r || p[1] > S - r) return;
    g.save(); g.globalAlpha = 1;
    drawIcon(g, 'ride', p[0], p[1], r, null, true);   // scooter pictogram, not a bare dot
    if (big) { g.fillStyle = '#ff9a94'; g.textAlign = 'left'; g.mineName = true; g.imp = true; g.fillText(lang === 'en' ? 'Your scooter' : 'Xe của bạn', p[0] + r, p[1]); g.mineName = false; g.imp = false; }
    g.restore();
  }
  // VIEC code47 free race: checkered-flag icon at the start line (big map,
  // once unlocked) + gold dashed guide route to it (minimap while guiding,
  // and the checkpoint route during a race). No storyDest: dims with the rest.
  function drawRaceLineLayer(g, W2M, S, big) {
    const fr = (ctx.race && ctx.race.state) || null;
    if (!fr) return;
    const px = ctx.player && ctx.player.state;
    const flag = (x, y, r) => {                       // pole + checkered flag
      g.strokeStyle = '#fff'; g.lineWidth = big ? 2.4 : 1.8;
      g.beginPath(); g.moveTo(x, y + r); g.lineTo(x, y - r); g.stroke();
      const s = r * 0.5, x0 = x, y0 = y - r;
      for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
        g.fillStyle = (i + j) % 2 ? '#111' : '#fff';
        g.fillRect(x0 + j * s, y0 + i * s, s, s);
      }
    };
    if (fr.unlocked && big) {
      const p = W2M(fr.line.x, fr.line.z), r = S / 60;
      if (p[0] > r && p[0] < S - r && p[1] > r && p[1] < S - r) flag(p[0], p[1], r);
    }
    if (!big && fr.guide && px) {                     // guide route: dashed violet (race = own colour)
      g.save();
      g.strokeStyle = GUIDE_COL.race.css; g.lineWidth = 2.5;
      g.setLineDash([6, 5]);
      g.beginPath();
      g.moveTo(S / 2, S / 2);            // player arrow sits at the canvas centre
      const lp = W2M(fr.line.x, fr.line.z);
      g.lineTo(lp[0], lp[1]);
      g.stroke();
      g.restore();
      const p = W2M(fr.line.x, fr.line.z), r = 6;
      if (p[0] > r && p[0] < S - r && p[1] > r && p[1] < S - r) flag(p[0], p[1], r + 2);
    }
    if (!big && (fr.phase === 'race' || fr.phase === 'count') && px && fr.cps) {
      // in-race route: line to the next checkpoint, then on around the circuit
      const tc = fr.cps[fr.nextCp || 0];
      if (tc) {
        g.save();
        g.strokeStyle = 'rgba(199,125,255,0.9)'; g.lineWidth = 2;   // race violet
        g.setLineDash([5, 5]);
        g.beginPath();
        g.moveTo(S / 2, S / 2);
        const tp = W2M(tc.x, tc.z);
        g.lineTo(tp[0], tp[1]);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = GUIDE_COL.race.css;
        g.beginPath(); g.arc(tp[0], tp[1], 4, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }
  }
  addMapLayer(drawRaceLineLayer);
  function drawMapLayers(g, W2M, S, big, zoom) {
    // LOI #40: during a story mission the minimap dims unrelated layers; the
    // story destination layer (flagged .storyDest) stays full brightness.
    const dim = storyActive() && !big;
    // VIEC code72 lượt 2 (mục 3): the small map shows only what is needed —
    // objectives, givers, police and at most 6 nearest useful places. Layers
    // holding a registered POI kind ask g.miniOK(kind, wx, wz) per marker;
    // unregistered (dynamic) markers always pass. No data is removed.
    let allow = null;
    if (!big) {
      const ps2 = ctx.player && ctx.player.state;
      allow = new Set(nearestSpots(ps2 ? ps2.x : 0, ps2 ? ps2.z : 0, VIEW, 6)
        .map((s) => s.kind + Math.round(s.x) + ':' + Math.round(s.z)));
    }
    const poik = new Set(spotKinds());
    g.miniOK = (kind, wx, wz) => big || !allow || !poik.has(kind) ||
      allow.has(kind + Math.round(wx) + ':' + Math.round(wz));
    // VIEC code97 l2 muc 2: layers flagged .under paint first (red-light
    // diamonds — most numerous, least important — sit under every badge)
    // .over layers (Grap flags, mission goal, Lan's mother) paint after the icon pass, so no badge hides them
    const rank = (f) => (f.under ? 0 : f.over ? 2 : 1);
    const order = mapLayers.slice().sort((a, b) => rank(a) - rank(b));
    let flushed = !big;
    for (const fn of order) {
      if (!flushed && fn.over) { flushed = true; bigIconFlush(g); }
      g.save();
      if (dim && !fn.storyDest) g.globalAlpha = 0.3;
      try { fn(g, W2M, S, big, zoom || 1); } catch (e) { /* a broken layer must not kill the HUD */ }
      g.restore();
    }
    delete g.miniOK;
    drawOwnRide(g, W2M, S, big);
  }

  // ---- big-map legend (VIEC code72 lượt 2, mục 4): GENERATED from the icon
  // registry in mapicons.js — the map and this table can never drift apart.
  // Click a row (or press its number key 1..9,0 while the map is open) to
  // toggle that marker type on both maps; the choice persists in localStorage.
  // VIEC code97 muc 3: legend icons grow with the shared big-map knob so the
  // table matches the map; rows stay 18px tall so 24 rows still fit 1280x660.
  // VIEC code97 l3: rows are built per paint, not from the whole registry —
  // no "Con tem" row (stamps are minimap-only, muc 3), and dynamic rows
  // (doi thu dua, viet dang lam, cong an truy duoi, vung lung suc) appear only
  // while that marker is really on the map. Number keys follow this same row
  // list. The camera row is back (owner 2026-12-29): only signposted ones.
  // VIEC code97 l4 muc 2: mission rows (star/start/dest/giver) join the dynamic
  // set — the row shows ONLY while that mark really exists on the map.
  const DYN_KEYS = { rival: 1, side: 1, heli: 1, search: 1, star: 1, start: 1, dest: 1, giver: 1 };
  const ad = (id) => (ctx.addons || []).find((a) => a && a.id === id);
  let legendShown = [];   // rows of the last paint — number keys index this
  let dynSig = '';        // presence signature; repaint legend only on change
  function dynRowOn(key) {
    if (key === 'rival') { const r = raceState(); return !!(r && r.rivals && r.rivals.length); }
    if (key === 'heli') { const p = ad('pursuit'); return !!(p && p.heli); }
    if (key === 'side') { const e = ad('events'), d = ad('dogthief'); return !!(e && e.active) || !!(d && d.active); }
    if (key === 'search') { const w = ad('wanted'); return !!(w && w.mode === 'search'); }
    if (key === 'star' || key === 'start' || key === 'dest') {
      // l4 muc 2: the marker layer decides — lantern->star, beacon->start, target->dest
      const mk = (ctx.missions && ctx.missions.markers) ? ctx.missions.markers() : [];
      const want = key === 'star' ? 'lantern' : key === 'start' ? 'start' : 'target';
      if (mk.some((m) => m.kind === want)) return true;
      // l4 muc 2 (b): the story dest star is drawn by story.js, not by markers()
      if (key === 'dest' && ctx.story && ctx.story.debug) {
        const i = ctx.story.debug.info(); return !!(i && i.dest && (i.phase === 'active' || ctx.story.flagOn || ctx.story.errandNow));
      }
      return false;
    }
    if (key === 'giver') return false;   // no badge any more: the player asks for a flag
    return false;
  }
  const YOU_ROW = { key: null, vi: 'Bạn ở đây', en: 'You are here', d: (g) => {
    g.save(); g.translate(13, 9); g.scale(BIG_ICON_SCALE, BIG_ICON_SCALE); g.translate(-13, -7);
    g.beginPath(); g.moveTo(13, 1); g.lineTo(18, 13); g.lineTo(13, 10.5); g.lineTo(8, 13); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,.9)'; g.stroke();
    g.restore(); } };
  function legendItems() {
    const out = [YOU_ROW];
    for (const it of MAP_ICONS) {
      if (it.key === 'stamp') continue;                       // l3 muc 3
      if (DYN_KEYS[it.key] && !dynRowOn(it.key)) continue;    // l3: only while present
      out.push({ key: it.key, vi: it.vi, en: it.en,
        d: (g) => drawLegendIcon(g, it.key, 13, 9, 6.5 * BIG_ICON_SCALE) });
    }
    return out;
  }
  function toggleRowKeys(ks) {   // merged row: every key follows key[0]'s flip
    const want = iconOff(ks[0]);
    for (const k of ks) if (iconOff(k) === want) toggleIcon(k);
  }
  // dynamic rows follow the map: repaint only when the signature changes
  // (drawBigMap runs every frame while open — this must stay cheap)
  function syncDynRows() {
    let sig = '';
    for (const k in DYN_KEYS) if (dynRowOn(k)) sig += k;
    if (sig === dynSig) return;
    dynSig = sig;
    if (!legendClosed) paintLegend();
  }
  let legendClosed = true, legendInit = false;
  function buildLegend(ov) {
    const box = h('div', null, ov); box.id = 'sh-legend';
    box.addEventListener('click', (e) => e.stopPropagation());   // overlay click closes the map
    const hd = h('div', 'lg-h', box, '');
    el.legendTtl = h('span', null, hd, '');
    el.legendTg = h('span', null, hd, CHEV_SVG(true));
    el.legendBody = h('div', 'lg-b', box, '');
    hd.addEventListener('click', () => { legendClosed = !legendClosed; paintLegend(); });
    paintLegend();
  }
  function paintLegend() {
    if (!el.legendBody) return;
    el.legendTtl.textContent = lang === 'en' ? 'LEGEND' : 'CHÚ THÍCH';
    el.legendTg.innerHTML = CHEV_SVG(!legendClosed);
    el.legendBox0 = el.legendTtl.parentNode.parentNode;
    el.legendBox0.classList.toggle('closed', legendClosed);
    const body = el.legendBody;
    body.innerHTML = '';
    legendShown = legendClosed ? [] : legendItems();
    if (legendClosed) return;
    let num = 0;
    for (const it of legendShown) {
      const ks = it.keys || (it.key ? [it.key] : []);
      const off = ks.length > 0 && ks.every((k) => iconOff(k));
      const row = h('div', 'lg-r' + (off ? ' off' : ''), body, '');
      if (ks.length) row.dataset.key = ks.join(' ');   // tests: match drawn kinds to rows
      if (ks.length && num < 10) h('span', 'lg-n', row, String(num === 9 ? 0 : num + 1));
      if (ks.length) num++;
      const cv = document.createElement('canvas');
      cv.width = 52; cv.height = 36;
      cv.style.cssText = 'width:26px;height:18px;flex:0 0 26px';
      const g = cv.getContext('2d');
      g.scale(2, 2); g.lineJoin = 'round';
      it.d(g);
      row.appendChild(cv);
      h('span', null, row, lang === 'en' ? it.en : it.vi);
      if (ks.length) row.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleRowKeys(ks);
        paintLegend();
        if (bigOn) drawBigMap();
      });
    }
  }

  // ---- big map (M toggle) ----
  const BIGVIEW = 900; // metres from player to big-map edge
  const BIG_POIS = [['baDinh', 'Ba Đình'], ['tranQuoc', 'Chùa Trấn Quốc'],
    ['longBien', 'Long Biên'], ['modern', 'Khu mới']];
  function buildBigMap(R) {
    const ov = h('div', 'sh-overlay', R); ov.id = 'sh-bigmap';
    const card = h('div', 'sh-panel', ov); card.id = 'sh-bigcard';
    el.bigCap = h('div', null, card, ''); el.bigCap.id = 'sh-bigcap';
    el.bigmap = h('canvas', null, card); el.bigmap.id = 'sh-bigcanvas';
    el.bigHint = h('div', null, card, ''); el.bigHint.id = 'sh-bighint';
    buildLegend(ov);   // side panel — never covers the canvas
    // VIEC code88: click đóng map, nhưng kéo (≥5 px) KHÔNG phải click
    ov.addEventListener('click', (e) => {
      if (bigDragged) { bigDragged = false; return; }
      toggleBigMap(false);
    });
    // wheel / +- zoom around the player; street names only appear once zoomed in
    ov.addEventListener('wheel', (e) => { e.preventDefault(); setBigZoom(bigZoom * Math.exp(-e.deltaY * 0.0025)); }, { passive: false });
    // VIEC code88: kéo chuột pan bản đồ (mét, offset so với player ⇒ hợp zoom).
    // Kéo ≥5 px thì bigDragged=true và click đóng map bị bỏ qua một lần.
    let bigDrag = null;
    const capBig = (id) => { try { ov.setPointerCapture(id); } catch (e) { /* synthetic pointer */ } };
    ov.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (el.legendBox0 && el.legendBox0.contains(e.target)) return;   // legend giữ click riêng
      bigDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      bigDragged = false;
      capBig(e.pointerId);
    });
    ov.addEventListener('pointermove', (e) => {
      if (!bigDrag || e.pointerId !== bigDrag.id) return;
      const dx = e.clientX - bigDrag.x, dy = e.clientY - bigDrag.y;
      if (!bigDragged && Math.hypot(dx, dy) < 5) return;
      bigDragged = true;
      const rc = el.bigmap.getBoundingClientRect();
      if (rc.width) {
        const k = el.bigmap.width / rc.width;                     // client px -> canvas px
        const scale = el.bigmap.width / (BIGVIEW * 2) * bigZoom;  // canvas px / mét
        bigPanX -= dx * k / scale;
        bigPanZ -= dy * k / scale;
        bigPanAnchor = null;
      }
      bigDrag.x = e.clientX; bigDrag.y = e.clientY;
      if (bigOn) drawBigMap();
    });
    const bigDragEnd = (e) => {
      if (!bigDrag || e.pointerId !== bigDrag.id) return;
      bigDrag = null;
      const ps = ctx.player && ctx.player.state;
      bigPanAnchor = ps ? { x: ps.x, z: ps.z } : null;   // player chạy xa ⇒ về tâm
    };
    ov.addEventListener('pointerup', bigDragEnd);
    ov.addEventListener('pointercancel', bigDragEnd);
    // code53: hover a shop dot -> its opening hours appear (drawBigMap runs per frame)
    ov.addEventListener('mousemove', (e) => {
      const rc = el.bigmap.getBoundingClientRect();
      if (!rc.width || !rc.height) { bigHover = null; return; }
      bigHover = [(e.clientX - rc.left) * (el.bigmap.width / rc.width),
        (e.clientY - rc.top) * (el.bigmap.height / rc.height)];
    });
    ov.addEventListener('mouseleave', () => { bigHover = null; });
    window.addEventListener('keydown', (e) => {
      if (!bigOn || e.repeat) return;
      if (e.code === 'Equal' || e.code === 'NumpadAdd') setBigZoom(bigZoom * 1.3);
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract') setBigZoom(bigZoom / 1.3);
      else {
        // VIEC code72 lượt 2: number keys toggle legend rows 1..9,0.
        // VIEC code97 l3: keys follow the VISIBLE row list, so the number
        // printed on a row is always the key that toggles it.
        const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
        if (m) {
          const i = +m[1];
          const rows = legendShown.filter((r) => r.key || r.keys);
          const it = rows[i === 0 ? 9 : i - 1];
          if (it) { toggleRowKeys(it.keys || [it.key]); paintLegend(); drawBigMap(); }
        }
      }
    });
    el.bigOv = ov;
  }
  function setBigZoom(z) {
    const nz = clamp(z, 1, 5);
    if (nz === bigZoom) return;
    bigZoom = nz;
    if (bigOn) drawBigMap();
  }
  function drawBigMap() {
    const cv = el.bigmap;
    if (!cv || !bigOn) return;
    const rect = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.max(64, Math.round(rect.width * dpr));
    const H = Math.max(64, Math.round(rect.height * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d');
    const S = cv.width, c = S / 2;
    const ps = ctx.player ? ctx.player.state : null;
    const px = ps ? ps.x : 0, pz = ps ? ps.z : 0;
    const scale = S / (BIGVIEW * 2) * bigZoom;
    // VIEC code88: sau khi kéo thả, player chạy quá 20 m khỏi điểm nhả ⇒ về tâm
    if (bigPanAnchor && Math.hypot(px - bigPanAnchor.x, pz - bigPanAnchor.z) > 20) {
      bigPanX = bigPanZ = 0; bigPanAnchor = null;
    }
    // the sheet follows the player (plus any drag pan) but stops at the town edges
    const mx0 = clamp(px + bigPanX, -650, 650), mz0 = clamp(pz + bigPanZ, -330, 330);
    const W2M = (wx, wz) => [c + (wx - mx0) * scale, c + (wz - mz0) * scale];
    // names wait until every road, dot and badge is down, then each takes the first
    // free spot around its dot (the story goal chooses first); no room: dropped
    const P2 = CanvasRenderingContext2D.prototype, taken = [], names = [];
    const keeps = [];                            // VIEC code97 l2: label-keep rects only
    lastRects = [];                              // code53: overlap-test hook, fresh per draw
    lastMarkRects = []; hoverHits = []; lastKinds = new Set();   // VIEC code72 lượt 2
    const badge = (x, y, r) => taken.push([x - r, y - r, x + r, y + r]);
    g.strokeText = () => {};                    // the outline comes with the placed name
    g.fillText = function (txt, x, y) {
      const t = String(txt);
      // code53 VIEC #1: below 2x only the important names survive (g.imp /
      // goal / river); shop and POI addon labels wait for the zoom-in
      if (bigZoom < 1.9 && !g.imp && !g.goalName && !g.riverName) return;
      if (t.length < 3) { badge(x, y, S / 48); return P2.fillText.apply(this, arguments); }
      // code53: g.hoursLine rides along with the shop name so the opening hours
      // are ALWAYS glued right below it (one rect, one placement decision)
      const n = { t, x: this.textAlign === 'center' ? x : x - S / 90, y, col: this.fillStyle, goal: !!g.goalName, imp: !!g.imp, pr: g.goalName ? 3 : g.riverName ? 2.4 : g.needName ? 2 : g.eatName ? 1.5 : g.mineName ? 1 : 0 };
      if (g.hoursLine) n.sub = { t: String(g.hoursLine), col: g.hoursCol || 'rgba(159,211,160,0.9)' };
      names.push(n);
    };
    const placeNames = () => {
      names.sort((a, b) => b.pr - a.pr);
      g.save(); g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      for (const n of names) {
        const px1 = Math.max(11 * dpr, S / 52) * (n.goal ? 1.15 : 1), th = px1 * 0.62, gap = S / (n.goal ? 22 : 60);
        g.font = (n.goal ? '800 ' : '700 ') + Math.round(px1) + 'px system-ui,"Segoe UI",sans-serif';
        const tw = g.measureText(n.t).width;
        const at = [];
        for (const k of [1, 2]) for (const dy of [0, th + gap, -th - gap]) at.push([n.x + gap * k, n.y + dy * k], [n.x - gap * k - tw, n.y + dy * k], [n.x - tw / 2, n.y + (dy || th + gap) * k]);
        for (const [ax, ay] of at) {
          // code53: the hours sub-line extends the rect downwards, never apart
          const sh = n.sub ? px1 * 0.62 : 0;
          let sw = 0;
          if (n.sub) {
            g.font = '600 ' + Math.round(px1 * 0.62) + 'px system-ui,"Segoe UI",sans-serif';
            sw = g.measureText(n.sub.t).width;
            g.font = (n.goal ? '800 ' : '700 ') + Math.round(px1) + 'px system-ui,"Segoe UI",sans-serif';
          }
          const r = [ax - 3, ay - th, ax + Math.max(tw, sw) + 3, ay + th + sh];
          if (r[0] < 2 || r[2] > S - 2 || r[1] < 2 || r[3] > S - 2) continue;
          // VIEC code97 l2 muc 4: names never sit on another name, icon or
          // keep-rect (camera labels) - crowded ones are hidden (they come
          // back when the player zooms in), icons are never hidden for them.
          // Exception: n.goal names (pickup, drop-off, mission) always show.
          const hits = (arr) => arr.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
          if ((hits(taken) || hits(keeps)) && !n.goal) continue;
          taken.push(r); lastRects.push(n.goal ? [...r, 1] : r.slice());   // 5th value: goal name, may cover badges
          g.lineWidth = px1 * 0.35; g.strokeStyle = 'rgba(8,13,28,0.95)'; P2.strokeText.call(g, n.t, ax, ay);
          g.fillStyle = n.col; P2.fillText.call(g, n.t, ax, ay);
          if (n.sub) {
            g.font = '600 ' + Math.round(px1 * 0.62) + 'px system-ui,"Segoe UI",sans-serif';
            g.lineWidth = px1 * 0.22; P2.strokeText.call(g, n.sub.t, ax, ay + th + sh * 0.62);
            g.fillStyle = n.sub.col; P2.fillText.call(g, n.sub.t, ax, ay + th + sh * 0.62);
            g.font = (n.goal ? '800 ' : '700 ') + Math.round(px1) + 'px system-ui,"Segoe UI",sans-serif';
          }
          break;
        }
      }
      g.restore();
    };
    g.clearRect(0, 0, S, S);
    g.fillStyle = 'rgba(10,17,34,0.95)';
    g.fillRect(0, 0, S, S);
    // water bodies
    const pois = (ctx.city && ctx.city.pois) || {};
    const tay = pois.tayLake || LAYOUT.tayLake;
    const lk = pois.lake || LAYOUT.lake;
    g.fillStyle = 'rgba(46,111,106,0.8)';
    for (const b of [tay, lk]) {
      g.beginPath();
      g.ellipse(...W2M(b.x, b.z), b.rx * scale, b.rz * scale, 0, 0, Math.PI * 2);
      g.fill();
    }
    // the Red River
    if (ctx.city && ctx.city.riverX) {
      const hw = ctx.city.riverHW || 110;
      g.fillStyle = 'rgba(126,78,50,0.85)';   // silt-brown like the world water
      g.beginPath();
      for (let z = -1240; z <= 1240; z += 40) g.lineTo(...W2M(ctx.city.riverX(z) - hw, z));
      for (let z = 1240; z >= -1240; z -= 40) g.lineTo(...W2M(ctx.city.riverX(z) + hw, z));
      g.closePath(); g.fill();
      // code53: "Sông Hồng" — on the water when in view, else pinned to the
      // canvas edge toward the river so the name is never lost at any zoom
      const lz = clamp(pz - 430 / Math.max(1, bigZoom), -1150, 1150), mrg = S / 14;   // upstream of the bridge names
      const [lx0, ly0] = W2M(ctx.city.riverX(lz), lz);
      g.fillStyle = 'rgba(150,205,225,0.95)';
      g.riverName = true;
      if (lx0 > 0 && lx0 < S) g.fillText('Sông Hồng', clamp(lx0 - S / 16, 4, S - S / 7), clamp(ly0, mrg, S - mrg));
      g.riverName = false;
    }
    // LOI code52 #9: the railway street (Phố đường tàu) at x=560, z -700..-980
    // exists in the world (20_city.js trainStreet) but was never drawn here.
    {
      const rx = 560, rz0 = -700, rz1 = -980;
      const [x0, y0] = W2M(rx, rz0), [x1, y1] = W2M(rx, rz1);
      if (!(y0 < -40 && y1 < -40) && !(y0 > S + 40 && y1 > S + 40)) {
        g.strokeStyle = 'rgba(196,178,140,0.9)';
        g.lineWidth = Math.max(1, S / 240);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        const n = 28;                                    // sleepers across the rails
        g.lineWidth = Math.max(1, S / 360);
        g.beginPath();
        for (let i = 0; i <= n; i++) {
          const [sx, sy] = W2M(rx, rz0 + (rz1 - rz0) * (i / n));
          g.moveTo(sx - S / 180, sy); g.lineTo(sx + S / 180, sy);
        }
        g.stroke();
        g.fillStyle = 'rgba(244,239,228,0.9)';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('Phố đường tàu', x0 + S / 60, (y0 + y1) / 2);
      }
    }
    // roads (same kinds/widths as the minimap, scaled to the big canvas)
    const roads = ctx.city && ctx.city.roads;
    if (roads && roads.nodes && roads.edges) {
      const nodes = roads.nodes;
      g.lineCap = 'round';
      const kinds = {
        arterial: ['rgba(216,222,232,0.95)', 3.0],
        street: ['rgba(150,158,172,0.85)', 1.8],
        lane: ['rgba(96,104,120,0.7)', 1.0],
      };
      for (const kind of ['lane', 'street', 'arterial']) {
        const [col, wdt] = kinds[kind];
        g.strokeStyle = col;
        g.lineWidth = wdt * (S / 720) * 1.6;
        g.beginPath();
        let any = false;
        for (const e of roads.edges) {
          if ((e.kind || 'street') !== kind) continue;
          const na = nodes[e.a], nb = nodes[e.b];
          if (!na || !nb) continue;
          const [ax, ay] = W2M(na.x, na.z), [bx, by] = W2M(nb.x, nb.z);
          if ((ax < -80 && bx < -80) || (ax > S + 80 && bx > S + 80) ||
              (ay < -80 && by < -80) || (ay > S + 80 && by > S + 80)) continue;
          g.moveTo(ax, ay); g.lineTo(bx, by);
          any = true;
        }
        if (any) g.stroke();
      }
      // VIEC code50 #5: bridges read as bridges — elevated decks (e.y, e.g. the
      // Long Bien truss) and the Thê Húc footbridge (geometry only, not in the
      // road graph) get their own red stroke over the plain road pass.
      g.strokeStyle = hex(KIT.bridgeRed);
      g.lineWidth = 3.4 * (S / 720) * 1.6;
      g.beginPath();
      let anyB = false;
      for (const e of roads.edges) {
        if (!e.y) continue;
        const na = nodes[e.a], nb = nodes[e.b];
        if (!na || !nb) continue;
        const [ax, ay] = W2M(na.x, na.z), [bx, by] = W2M(nb.x, nb.z);
        g.moveTo(ax, ay); g.lineTo(bx, by); anyB = true;
      }
      const hb = LAYOUT.hucBridge;
      if (hb) { g.moveTo(...W2M(hb.x0, hb.z0)); g.lineTo(...W2M(hb.x1, hb.z1)); anyB = true; }
      if (anyB) g.stroke();
    }
    // POI dots + names
    g.font = '700 ' + Math.round(S / 46) + 'px system-ui,"Segoe UI",sans-serif';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    for (const [key, name] of BIG_POIS) {
      const p = pois[key];
      if (!p || p.x == null) continue;
      const [x, y] = W2M(p.x, p.z);
      if (x < -40 || x > S + 40 || y < -40 || y > S + 40) continue;
      // VIEC code97 l3 muc 6: bare gold dot next to the name is gone — name only
      g.fillStyle = 'rgba(244,239,228,0.9)';
      g.imp = true;                                   // code53: Ba Đình & co keep their name at 1x
      g.fillText(name, x + S / 90, y);
      g.imp = false;
    }
    // code53 VIEC #1: important places keep dot + name at EVERY zoom level
    // (zoomed out the shop dots stay nameless until 2x)
    const lb = pois.longBien;
    const LM = [['Hồ Gươm', lk.x, lk.z], ['Hồ Tây', tay.x, tay.z],
      lb ? ['Cầu Long Biên', (lb.x0 + lb.x1) / 2, lb.z] : null,
      ['Phố đường tàu', 560, -840]].filter(Boolean);
    for (const [nm, wx, wz] of LM) {
      const [x, y] = W2M(wx, wz);
      if (x < -40 || x > S + 40 || y < -40 || y > S + 40) continue;
      // VIEC code97 l3 muc 6: landmark name only, no gold dot
      g.fillStyle = 'rgba(244,239,228,0.9)';
      g.imp = true;                                   // code53: landmark names live at 1x too
      g.fillText(nm, x + S / 90, y);
      g.imp = false;
    }
    // objective markers (picture icons, same registry as the legend)
    g.__kinds = lastKinds;                       // record every kind drawn (map_icon_test)
    g.__big = true; g.__buf = [];                // VIEC code97: big-map icon pass (mapicons.js)
    // VIEC code97 l2 muc 2: min badge radius 11 px at the 600 px reference map
    // (scales with canvas size); muc 1: nudge budget ~14 px, same scaling.
    g.__minR = 11 * S / 600; g.__jit = 14 * S / 600;
    const missions = ctx.missions;
    if (missions && missions.markers) {
      for (const m of missions.markers()) {
        let [mx, my] = W2M(m.x, m.z);
        const pad = 16;
        mx = clamp(mx, pad, S - pad); my = clamp(my, pad, S - pad);
        drawMarker(g, m, mx, my, S / 90);
      }
    }
    // VIEC code97 l2 muc 1: keep-rects only block NAMES, never icons — in
    // lượt 1 the red-light/camera keep rects fed markOK and made icons vanish.
    g.keep = (x0, y0, x1, y1) => keeps.push([x0, y0, x1, y1]);
    // VIEC code72 lượt 2: two badges never sit on top of each other (dedupe),
    // and layers can g.note(x, y, r, name) so hovering pops the place name
    g.markOK = (x, y, r) => {
      if (taken.some((q) => x - r < q[2] && x + r > q[0] && y - r < q[3] && y + r > q[1])) return false;
      taken.push([x - r, y - r, x + r, y + r]);
      lastMarkRects.push([x - r, y - r, x + r, y + r]);
      return true;
    };
    g.note = (x, y, r, name) => {
      hoverHits.push({ x, y, r, name });
      // VIEC code97 l4 muc 1: the name rides the just-buffered icon so a merged
      // cluster can re-note its painted spot (hover still reads the name)
      const lb = g.__lastBuf;
      if (lb && Math.hypot(lb.x - x, lb.y - y) < 2) lb.name = name;
    };
    g.topFlags = [];
    drawMapLayers(g, W2M, S, true, bigZoom);
    const topFlags = g.topFlags; delete g.topFlags;
    if (g.__buf.length) bigIconFlush(g);   // VIEC code97 l2 muc 1: nudge-or-merge, never drop
    delete g.__big; delete g.__buf; delete g.__minR; delete g.__jit;
    delete g.keep; delete g.markOK; delete g.note; delete g.__kinds;
    const ap = W2M(px, pz); badge(ap[0], ap[1], S / 24);   // the player's arrow
    const an = [c, S / 20 - S / 40]; badge(an[0], an[1], S / 20);   // the corner 'N' tick
    // VIEC code97 l4 muc 4: draw the arrow BEFORE placeNames() — it stays on top
    // of every map icon, but mission/goal name text (drawn by placeNames) can no
    // longer be buried under it at game start.
    {
      const hh = ps ? (ps.heading || 0) : 0;
      g.save();
      g.translate(...W2M(px, pz));
      g.rotate(Math.PI - hh);
      const k = S / 240;
      g.fillStyle = '#ffffff';
      g.strokeStyle = 'rgba(0,0,0,0.9)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(0, -11 * k); g.lineTo(7.5 * k, 9 * k); g.lineTo(0, 4.5 * k); g.lineTo(-7.5 * k, 9 * k);
      g.closePath();
      g.fill(); g.stroke();
      g.restore();
    }
    for (const f of topFlags) f();
    placeNames();
    delete g.fillText; delete g.strokeText;
    // VIEC code72 lượt 2 (mục 4): hover a marker -> its place name pops up
    if (bigHover) {
      let best = null, bd = 1e9;
      for (const hn of hoverHits) {
        const d = Math.hypot(bigHover[0] - hn.x, bigHover[1] - hn.y);
        if (d < hn.r + 6 && d < bd) { bd = d; best = hn; }
      }
      if (best) {
        g.save();
        g.font = '700 ' + Math.round(S / 44) + 'px system-ui,"Segoe UI",sans-serif';
        g.textAlign = 'left'; g.textBaseline = 'middle';
        const tw = g.measureText(best.name).width;
        const tx = clamp(best.x + S / 60, 4, S - tw - 12);
        const ty = clamp(best.y - S / 34, S / 34, S - S / 34);
        g.fillStyle = 'rgba(8,13,28,0.92)';
        g.fillRect(tx - 5, ty - S / 30, tw + 10, S / 15);
        g.lineWidth = 1; g.strokeStyle = 'rgba(255,209,102,0.65)';
        g.strokeRect(tx - 5, ty - S / 30, tw + 10, S / 15);
        g.fillStyle = '#ffd166';
        g.fillText(best.name, tx, ty);
        g.restore();
      }
    }
    // north tick + frame
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.font = '700 ' + Math.round(S / 40) + 'px system-ui,"Segoe UI",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText('N', c, S / 20);
    g.strokeStyle = 'rgba(255,209,102,0.45)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, S - 2, S - 2);
    syncDynRows();   // VIEC code97 l3: legend rows for rival/side/heli/search follow the map
  }
  function toggleBigMap(on) {
    if (!el.bigOv) return;
    bigOn = (on == null) ? !bigOn : !!on;
    el.bigOv.style.display = bigOn ? 'flex' : 'none';
    document.body.classList.toggle('mm-open', bigOn);   // the task panel would lie over the map
    if (bigOn) {
      bigZoom = 1; bigPanX = bigPanZ = 0; bigPanAnchor = null; bigDragged = false; drawBigMap();
      // small screens: legend starts collapsed so it never crowds the map
      if (!legendInit) { legendInit = true; legendClosed = (window.innerWidth < 900 || window.innerHeight < 430); }
      paintLegend();
    }
  }

  // ---- toasts ----
  // item 14 (2026-12-22): toast discipline. During a story mission the center
  // stack holds at most ONE short toast (a new one replaces the old); identical
  // text never stacks (it refreshes in place); police radio chatter and
  // tight-space hints pass {corner:true} and land in a small top-left stack.
  function storyActive() {
    try {
      const s = ctx.story;
      if (s && s.debug && typeof s.debug.info === 'function') {
        const ph = s.debug.info().phase;
        return ph === 'active' || ph === 'post';
      }
    } catch (e) { /* story addon absent */ }
    return false;
  }
  // item 3 (2026-12-22): true whenever the story's own bottom-left panel is on
  // screen — an active/post mission, or the idle "find the next giver" hint
  // (story.js panelTick shows it for idle && giverDef && giverSpot). The
  // free-roam board must yield to it so only ONE objective panel is visible.
  function storyPanelShown() {
    try {
      const s = ctx.story;
      if (s && s.debug && typeof s.debug.info === 'function') {
        const i = s.debug.info();
        const ph = i && i.phase;
        // during a talk or a title card there is no panel at all: the free-roam board must not pop in
        if (ph && ph !== 'idle') return true;
        if (ph === 'idle' && i.giver && i.giverPos) return true;
      }
    } catch (e) { /* story addon absent */ }
    return false;
  }
  // LOI #57 (GOPY D 2026-12-22): story.js owns #st-panel with its own fixed
  // CSS (bottom-left, left:12/bottom:16) — the very corner the Phây board now
  // owns. Dock it under the top-left cluster instead: inline top = measured
  // cluster bottom + 6 px. Re-checked every ~20 ticks and re-measured only
  // when the cluster's visible-row signature changes — never per frame, so no
  // layout thrash ("không làm giật"). story.js itself stays untouched.
  let tlSig = null, stDockT = 0, stDocked = false;
  function dockStoryPanel() {
    const p = document.getElementById('st-panel');
    const tlEl = document.querySelector('.sh-tl');
    if (!p || !tlEl) return;
    if (getComputedStyle(p).display === 'none') { stDocked = false; tlSig = null; fitToasts(); return; }
    // Dock the SAME tick the panel turns visible: story.js reveals #st-panel
    // from its own CSS corner (bottom-left) and a plain throttle would let it
    // flash over the Phây board for up to 20 ticks first (run 2 caught it in
    // feed_idle). The child loop is style-only (no layout read); the rect is
    // measured only when the cluster's visible rows change or every ~20 ticks
    // — no per-frame layout thrash ("không làm giật").
    let sig = '';
    for (const c of tlEl.children) if (c.style.display !== 'none') sig += (c.id || c.className) + ';';
    if (stDocked && sig === tlSig && --stDockT > 0) return;
    stDockT = 20; tlSig = sig; stDocked = true;
    p.style.bottom = 'auto';
    p.style.top = Math.round(tlEl.getBoundingClientRect().bottom + 6) + 'px';
    // VIEC code151 #8: on short windows the lifted docked phone can reach up
    // into this board. When they share vertical space, push the board right of
    // the phone (inline, beats the story.js corner) so both stay readable.
    // Vertical-only test = stable hysteresis: a full rect test un-shifts the
    // board once it clears the phone and re-shifts it 20 ticks later (flicker).
    // Runs on the <=20-tick re-measure below, never per frame.
    const phR = document.getElementById('ph-root');
    const qr = phR && getComputedStyle(phR).display !== 'none' ? phR.getBoundingClientRect() : null;
    const pr = p.getBoundingClientRect();
    // con_lai #2: yield to the phone whenever it shares the corner — docked OR
    // enlarged (I key). The enlarged body is ~304px wide, so the old fixed
    // left:200 (sized for the 190px dock) still sat under it: shift off the
    // phone's measured right edge instead.
    const hit = !!qr && qr.left < 200 && pr.bottom > qr.top && qr.bottom > pr.top &&
      (phR.classList.contains('dock') ? window.innerHeight <= 600 : true);
    if (hit) {
      const L = Math.round(qr.right + 10);
      // cap at the minimap's left edge too, or the shifted board's top-right
      // corner lands under the map tag strip (900x560: board hit "Hàng Bạc")
      const mw = document.getElementById('sh-mapwrap');
      const mr = mw && getComputedStyle(mw).display !== 'none' ? mw.getBoundingClientRect() : null;
      const R = mr && mr.width > 1 ? Math.round(mr.left) - 10 : window.innerWidth - 16;
      p.style.left = L + 'px';
      p.style.maxWidth = Math.max(190, Math.min(window.innerWidth - L - 26, R - L)) + 'px';
    }
    else { p.style.left = ''; p.style.maxWidth = ''; }
    fitToasts();   // code32 LOI: re-fit the centre toast stack around the panel
  }
  // ---- always-visible Phây board (LOI #57 / GOPY D, 2026-12-22) ----
  // The feed addon owns the data (posts, likes); the HUD re-renders ONLY when
  // feed.version changes and refreshes like-counts/followers in place every
  // ~3 s (180 ticks) — never a per-frame DOM rebuild. Hidden while dialogue /
  // story, menus, pause, phone, shop, big map, the mission-photo modal or the
  // title own the screen ("chỉ ẩn khi có hội thoại, menu, tạm dừng").
  function feedBoardHidden() {
    if (titleOn || bigOn || shopOn) return true;
    try {
      if (el.pauseOv && el.pauseOv.style.display === 'flex') return true;   // pause menu (Esc)
      if (ctx.state && ctx.state.paused === true) return true;
      const s = ctx.story;
      if (s && s.debug && typeof s.debug.info === 'function') {
        const i = s.debug.info();
        const phs = i && i.phase;
        // LOI #57 (GOPY D): "chỉ ẩn khi có hội thoại, menu, tạm dừng" — the
        // talk/post dialogs and the intro/card cinematics hide the board, but
        // a RUNNING story mission is gameplay: its objective panel #st-panel
        // docks under the top-left cluster (dockStoryPanel below), so the
        // board stays visible while the mission runs.
        if (phs === 'intro' || phs === 'card' || phs === 'talk' || phs === 'post') return true;
      }
      if (ctx.mmenu && ctx.mmenu.isOpen) return true;
      const pho = (ctx.addons || []).find((a) => a && a.id === 'phone');
      if (pho && pho.isOpen) return true;
      // NOT ctx.phay.busy(): a Phây toast/panel is a notification, not a
      // dialogue/menu/pause, and it lives bottom-RIGHT while the board is
      // bottom-left — no overlap. (Run 1 hid the board here for 3.6 s after
      // the welcome toast; GOPY D says the board is always visible.)
    } catch (e) { /* addon absent */ }
    return false;
  }
  const fmtFeedLikes = (n) => (n >= 1000 ? '+' + (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : '+' + n);
  let folShown = 0;
  function feedFolText(posts) {
    const f = ctx.feed;
    let n = 1200;
    for (const p of posts) n += f.likes(p);
    n = folShown = Math.max(folShown, n);       // old posts drop off the board, followers stay
    return n.toLocaleString('vi-VN') + ' người theo dõi';
  }
  function feedRender() {
    const f = ctx.feed;
    if (!f || !el.feedRows) return;
    const open = el.feed.classList.contains('open');
    if (open && el.feed.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;   // typing a comment
    const keepY = el.feedRows.scrollTop;
    const posts = f.posts.slice(0, open ? 40 : 14);   // newest first (feed.js unshifts)
    el.feedFol.textContent = feedFolText(posts);
    el.feedRows.textContent = '';
    if (!posts.length) {
      const rw = h('div', 'rw', el.feedRows);
      const av = h('span', 'av', rw); av.style.background = '#4f8cff';
      h('span', 'nm', rw, 'Facebook');
      h('span', 'tx', rw, 'Yên ả — ra đường một vòng là có bài mới.');
      return;
    }
    posts.forEach((p, i) => {
      const rw = h('div', 'rw' + (i === 0 && p.id > curFeedNew ? ' new' : ''), el.feedRows);
      const av = h('span', 'av', rw);
      av.style.background = p.col || '#4f8cff';
      const tx = h('span', 'tx', rw);                  // the whole name first, then the post on the same lines
      h('b', 'who', tx, String(p.user || 'Facebook') + ': ');
      tx.appendChild(document.createTextNode(noEmoji(String(p.vi || ''))));
      h('span', 'lk', rw, fmtFeedLikes(f.likes(p)));
      if (open && ctx.feedUi) ctx.feedUi.row(rw, p);
    });
    if (open) el.feedRows.scrollTop = keepY;
    else {                                         // compact: only rows that fit whole
      const lim = el.feed.getBoundingClientRect().bottom - 6;
      while (el.feedRows.children.length > 1 && el.feedRows.lastChild.getBoundingClientRect().bottom > lim) el.feedRows.lastChild.remove();
    }
    curFeedNew = posts[0].id;
  }
  function feedRefresh() {   // in place — likes keep trickling, no DOM rebuild
    const f = ctx.feed;
    if (!f || !el.feedRows) return;
    const rows = el.feedRows.children;
    for (let i = 0; i < rows.length; i++) {
      const p = f.posts[i];
      if (!p) break;
      const lk = rows[i].querySelector('.lk');
      if (lk && lk.classList && lk.classList.contains('lk')) lk.textContent = fmtFeedLikes(f.likes(p));
    }
    el.feedFol.textContent = feedFolText(f.posts.slice(0, rows.length));
  }
  function updateFeedBoard() {
    if (!el.feed || !ctx.feed) return;
    const vis = !feedBoardHidden();
    if (vis !== curFeedVis) {
      curFeedVis = vis;
      el.feed.style.display = vis ? (el.feed.classList.contains('open') ? 'flex' : 'block') : 'none';
      if (vis) curFeedVer = -1;          // force a full render on show
    }
    if (!vis) return;
    if (ctx.feed.version !== curFeedVer) { curFeedVer = ctx.feed.version; feedRender(); feedLikeT = 0; return; }
    if (el.feed.dataset.dirty) { delete el.feed.dataset.dirty; feedRender(); return; }
    if (++feedLikeT >= 180) { feedLikeT = 0; feedRefresh(); }
  }

  // code32 LOI item 3: at most TWO centre lines at once, important news (police,
  // missions, fines) jumps the queue, trivia waits — and anything still queued
  // after 6 s is dropped instead of piling up.
  const TOAST_IMPORTANT_RE = /CSGT|cảnh sát|công an|truy nã|bắt|nhiệm vụ|phạt|camera|THOÁT TRUY NÃ/i;
  let toastQueue = [];   // {vi,en,color,opts,at}
  const toastImportant = (vi, opts) => !!(opts && opts.important === true) || TOAST_IMPORTANT_RE.test(vi || '');
  function toastFlush() {
    const box = el.toasts;
    if (!box) return;
    const now = performance.now();
    while (toastQueue.length && box.children.length < 2) {
      const q = toastQueue.shift();
      if (now - q.at > 6000) continue;           // stale: dropped silently
      toastShow(q.vi, q.en, q.color, q.opts);
    }
    if (toastQueue.length) toastQueue = toastQueue.filter((q) => now - q.at <= 6000);
  }
  // keep the centre stack clear of the docked quest frame #st-panel (which sits
  // under the top-left cluster): shift/narrow the stack into the space right of
  // the panel whenever the panel is up; no-op when there is room anyway.
  function fitToasts() {
    const box = el.toasts;
    if (!box) return;
    const p = document.getElementById('st-panel');
    const pUp = !!(p && getComputedStyle(p).display !== 'none');
    // VIEC code61: the centred 560px stack also lands on the top-right minimap
    // (at 900x560 two toasts covered #sh-mapwrap + street tag) — shift into the
    // free band between the top-left cluster / st-panel and the minimap
    const mw = document.getElementById('sh-mapwrap');
    const mr = mw && getComputedStyle(mw).display !== 'none' ? mw.getBoundingClientRect() : null;
    const w0 = Math.min(560, window.innerWidth * 0.92);
    const left0 = (window.innerWidth - w0) / 2;
    let minLeft = 10;
    let need = false;
    if (pUp) {
      const pr = p.getBoundingClientRect();
      need = pr.right + 10 > left0 && pr.top < 220;   // two rows reach ~y204
      if (need) minLeft = Math.round(pr.right + 10);  // keep clear of the panel
    }
    const tl = document.querySelector('.sh-tl');
    const tlR = tl && getComputedStyle(tl).display !== 'none' ? tl.getBoundingClientRect().right : 0;
    if (tlR + 10 > minLeft) minLeft = Math.round(tlR + 10);
    if (mr && mr.width > 1 && mr.top < 230 && left0 + w0 > mr.left - 10) need = true;
    if (need) {
      // code32 LOI: also keep clear of the top-right minimap, or the shifted
      // stack lands on it (hud57 A5/D5/E/G3)
      const right = mr && mr.width > 1 ? Math.round(mr.left) - 10 : window.innerWidth - 8;
      const w = Math.min(560, right - minLeft);
      if (w >= 260) {
        box.style.width = w + 'px';
        box.style.left = Math.round(minLeft + (right - minLeft) / 2) + 'px';
      } else { box.style.left = ''; box.style.width = ''; }   // no room: stay centred
    } else if (box.style.left) {
      box.style.left = ''; box.style.width = '';
    }
  }
  const rcardUp = () => !!(el.rcard && el.rcard.style.display !== 'none');
  function toast(vi, en, color, opts) {
    if (!mounted || !el.toasts) return;
    // LOI #25: strip emoji at display time — headless QA fonts render them as
    // tofu boxes (wheelie/mission toasts). Data strings keep their emoji.
    if (vi === '') return;                       // emptied in the text sheet
    vi = noEmoji(vi); en = en != null ? noEmoji(en) : '';
    // Phây posts already show on the always-visible bottom-left board
    if (opts && opts.phay) return;
    // VIEC code61 task 3: the race result card owns the screen centre — a corner
    // toast lands right on it (badge box over #sh-rcard at 900x560). While the
    // card is up, route corner toasts into the centre stack instead (toastShow
    // re-derives corner from opts, so clear the flag on the routed copy).
    if (opts && opts.corner && rcardUp()) {
      toastShow(vi, en, color, Object.assign({}, opts, { corner: false }));
      return;
    }
    const corner = !!(opts && opts.corner);
    if (corner) { toastShow(vi, en, color, opts); return; }
    const box = el.toasts;
    if (box.children.length >= 2) {
      if (toastImportant(vi, opts)) {            // news that matters goes first
        box.removeChild(box.firstChild);
        toastShow(vi, en, color, opts);
      } else if (toastQueue.length < 3) {
        toastQueue.push({ vi, en, color, opts, at: performance.now() });
      }
      toastFlush();
      return;
    }
    toastShow(vi, en, color, opts);
    toastFlush();
  }
  function toastShow(vi, en, color, opts) {
    const corner = !!(opts && opts.corner);
    const box = corner ? el.toastsCorner : el.toasts;
    if (!box) return;
    if (!corner) fitToasts();
    for (let i = box.children.length - 1; i >= 0; i--) {
      const c = box.children[i];
      if (c && c.dataset && c.dataset.vi === vi) box.removeChild(c);
    }
    const t = h('div', 'sh-toast', box);
    t.dataset.vi = vi;
    // VIEC code51 #11: '\n' inside vi renders as extra lines in ONE toast
    // (the merged faint/wake notice)
    for (const ln of String(vi).split('\n')) h('div', 'vi', t, ln);
    if (en) h('div', 'en', t, en);
    if (color != null) {
      t.style.borderColor = hex(color);
      const viEl = t.firstChild;
      if (viEl) viEl.style.color = hex(color);
    }
    // long lines stay long enough to be read: ~60 ms a letter, 3.2 s at least, 9 s at most
    const life = corner ? 2400 : Math.min(9000, Math.max(3200, 1400 + vi.length * 60));
    t.dataset.until = String(performance.now() + life * 0.75);
    if (!corner && vi.length >= 40 && storyActive() && ctx.talkLog) ctx.talkLog.add('', vi);
    const id1 = setTimeout(() => t.classList.add('bye'), life);
    const id2 = setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); toastFlush(); }, life + 700);
    toastTimer.push(id1, id2);
    const cap = 2;                               // two lines max, always
    while (box.children.length > cap) box.removeChild(box.firstChild);
  }
  // VIEC code51 #11: wiping the screen on a faint — every visible toast and the
  // whole queue go, and their removal timers are cancelled with them.
  function clearToasts() {
    toastQueue = [];
    for (const box of [el.toasts, el.toastsCorner]) if (box) while (box.firstChild) box.removeChild(box.firstChild);
    for (const id of toastTimer) clearTimeout(id);
    toastTimer = [];
  }

  // ---- language / pause / title / visibility ----
  function setLang(l) {
    lang = (l === 'en') ? 'en' : 'vi';
    if (el.langBtn) el.langBtn.textContent = lang === 'vi' ? 'VI' : 'EN';
    fillTexts();
    if (ctx.state) ctx.state.lang = lang;   // the save reads this one
    savePrefs();
  }
  function pause(open) {
    if (!el.pauseOv) return;
    el.pauseOv.style.display = open ? 'flex' : 'none';
    if (open && el.pQuit) {
      el.pQuit.textContent = lang === 'en' ? 'Give up this mission' : 'Bỏ nhiệm vụ đang làm';
      el.pQuit.style.display = ctx.story && ctx.story.isActive && ctx.story.isActive() ? '' : 'none';
      el.pRestart.style.display = ctx.missions && ctx.missions.active ? '' : 'none';
    }
    if (open) savePrefs();
  }
  function showTitle(onStart) {
    onStartCb = onStart || null;
    titleOn = true;
    toggleBigMap(false);
    if (el.titleOv) el.titleOv.style.display = 'flex';
    if (el.root) el.root.style.visibility = 'visible';
  }
  function hideTitle() {
    titleOn = false;
    if (el.titleOv) el.titleOv.style.display = 'none';
  }
  function visible(on) {
    if (el.root) el.root.style.display = on ? '' : 'none';
  }

  // ---- shop panel (2026-12-09) ----
  let shopOn = false;
  let shopBuy = [];
  function shopOpen(items, onBuy) {
    if (!mounted || !el.shopList) return;
    shopOn = true;
    // while riding the mouse is locked to the camera: without this there is no
    // cursor on screen and no price button can be clicked
    try { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } catch { /* ok */ }
    el.shop.style.pointerEvents = 'auto';
    el.shopList.innerHTML = '';
    const vi = lang === 'vi';
    el.shopFoot.textContent = vi ? 'Bấm số hoặc bấm chuột để mua, Esc để đóng' : 'Press a number or click to buy, Esc to close';
    shopBuy = [];
    for (const it of items) {
      const row = h('div', null, el.shopList);
      row.style.cssText = 'display:flex;align-items:center;gap:8px;padding:7px 4px;border-bottom:1px solid #333;cursor:pointer';
      const lab = h('div', null, row);
      const n = shopBuy.length + 1;
      lab.innerHTML = (n < 10 ? '<span style="display:inline-block;min-width:20px;text-align:center;margin-right:8px;border:1px solid #777;border-radius:5px;font-weight:800">' + n + '</span>' : '') +
        '<b style="color:#ffd166">' + (vi ? it.vi : it.en) + '</b>';
      const btn = h('button', null, row, fmtVND(it.cost));
      btn.style.cssText = 'margin-left:auto;background:#ffd166;border:0;border-radius:10px;padding:5px 12px;font-weight:800;cursor:pointer;color:#14161c;white-space:nowrap';
      const buy = () => { if (onBuy) onBuy(it); };
      row.onclick = buy;                    // the whole line buys, not only the price
      btn.onclick = (e) => { e.stopPropagation(); buy(); };
      shopBuy.push(buy);
    }
    el.shop.style.display = 'block';
  }
  function shopClose() { shopOn = false; if (el.shop) el.shop.style.display = 'none'; }
  function shopIsOpen() { return shopOn; }
  // number keys: buy row n (1-based); false when the shop is shut or has no such row
  function shopPick(n) {
    if (!shopOn || !shopBuy[n - 1]) return false;
    shopBuy[n - 1]();
    return true;
  }

  // ---- photo mode (batch 2026-12-09): hide the whole HUD for screenshots ----
  let photoOn = false;
  function photoToggle(force) {
    if (!el.root) return false;
    photoOn = force === undefined ? !photoOn : !!force;
    el.root.style.visibility = photoOn ? 'hidden' : '';
    return photoOn;
  }
  function photoIsOn() { return photoOn; }

  return {
    mount, update, toast, clearToasts, setLang, pause, showTitle, hideTitle, visible,
    toggleBigMap, addMapLayer,
    shopOpen, shopClose, shopIsOpen, shopPick,
    photoToggle, photoIsOn,
    // GOPY #54: hook test tự động — góc xoay map hiện hành + world→minimap
    mapRotDeg() { return mapRot === null ? null : Math.round((mapRot * 180 / Math.PI) * 10) / 10; },
    mapXY(wx, wz) {
      const p = lastW2M ? lastW2M(wx, wz) : null;
      return p ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10] : null;
    },
    get lang() { return lang; },
    get touchState() { return tState; },
    get muted() { return muted; },
    get bigMapOpen() { return bigOn; },
    // code53: hover point (canvas px) + placed big-map name rects (QA hooks)
    bigHoverPx() { return bigHover; },
    // VIEC code88: drag-pan offsets (QA hook) — [big metres x,z, mini canvas px x,y]
    panOffset() { return [bigPanX, bigPanZ, miniPanX, miniPanY]; },
    // VIEC code88: synchronous redraw (QA) — headless setTimeout ticks throttle
    // to ~1 s, so probes force update + big-map draw after a teleport
    redraw() {
      const ps = ctx.player ? ctx.player.state : null;
      update(ps, ctx.missions, null);
      drawMinimap(ps, ctx.missions);   // update draws it only every 2nd tick
      if (bigOn) drawBigMap();
    },
    bigNameRects() { return lastRects; },
    // VIEC code72 lượt 2: QA hooks for map_icon_test + programmatic legend toggle
    mapIconKinds() { return [...lastKinds]; },
    bigMarkRects() { return lastMarkRects.map((r) => r.slice()); },
    // VIEC code97: shared big-map icon knob + last merge clusters (mapicon_to_test)
    bigIconScale() { return BIG_ICON_SCALE; },
    bigClusters() { return bigIconClusters().map((c) => ({ key: c.key, n: c.n, x: c.x, y: c.y, r: c.r })); },
    // VIEC code97 l2 muc 1: buffered vs drawn point counts of the last big-map
    // frame — drawn must equal in (nothing dropped), merged/jitter for QA
    bigIconStats() { return bigIconStats(); },
    toggleMapIcon(key) { toggleIcon(key); paintLegend(); if (bigOn) drawBigMap(); },
  };
}
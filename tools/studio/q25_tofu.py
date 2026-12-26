"""q25_tofu.py — LOI #25 probe: emoji/symbol codepoints must not reach the
displayed HUD chrome (fuel gauge label, toast text, Facebook modal, help overlay).
The headless QA container has no emoji font: those codepoints render as tofu
boxes in every screenshot (QA rounds R6–R14 flagged the fuel gauge, Facebook
chrome, wheelie toasts/banner and the TRỘM CHÓ chip).

The probe asserts the DESIRED (post-fix) state, so running it pre-fix FAILs
and prints the exact offending characters (= before-evidence); post-fix every
check must PASS (= after-evidence). Screenshots land in $OUT.

Scan ranges = src/core/noemoji.js (arrows U+2190–21FF excluded — they render
fine in QA fonts and are meaningful in help rows/key labels). The
visible-DOM scan (check 5) narrows to the glyphs QA actually saw as tofu
(emoji blocks + ⛽): BMP design marks that render fine in QA fonts (❚ pause,
★, ▸, ♪, ↑↓←→ key labels in <kbd>) are intentional, not tofu.

Run: OUT=/tmp/q25 timeout 90 python3 -u tools/studio/play.py tools/studio/q25_tofu.py
No __step hook needed — every check is DOM text, in real time after ghStart().
NOTE: no `from lib import *` — lib defines its own patched(), which would make
play.py skip auto-nav. js/key/shot/until are Game methods.
"""
import asyncio, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

T0 = time.time()
def el(): return 't=%.0fs ' % (time.time() - T0)
N = [0, 0]
def ck(name, ok, extra=''):
    if ok: N[0] += 1
    else: N[1] += 1
    print(('PASS ' if ok else 'FAIL ') + name + (('  << ' + str(extra)) if extra != '' else ''), flush=True)

# full stripper ranges (same as src/core/noemoji.js — arrows excluded)
RANGES = [(0x2200, 0x2BFF), (0x1F000, 0x1FAFF), (0xFE0F, 0xFE0F), (0x200D, 0x200D), (0x20E3, 0x20E3)]
# QA-observed tofu only (for the whole-visible-DOM scan)
RANGES_VIS = [(0x26FD, 0x26FD)] + RANGES[1:]
def tofu(s, ranges=RANGES):
    return ''.join(sorted({ch for ch in str(s or '') if any(a <= ord(ch) <= b for a, b in ranges)}))

DIAG_JS = ("(()=>{const e=document.getElementById('fu-gauge');const ps=GH.player.state;"
    "const v=ps.vehicle;return JSON.stringify({vis:!!e&&getComputedStyle(e).display!=='none',"
    "txt:e?e.textContent:'',onFoot:!!ps.onFoot,dead:!!ps.dead,started:!!GH.state.started,"
    "veh:v?{type:v.type}:null,vTypes:typeof GH.vehicleTypes,poi:!!(GH.city&&GH.city.pois)});})()")

async def run(g):
    print(el() + 'auto-nav ready', flush=True)
    await g.js('window.ghStart && ghStart(); void 0')
    # fuel.js drawGauge is 5Hz-gated but rAF runs ~0.7fps under swiftshader,
    # so the gauge only appears ~3s after ghStart. Polling first avoids the
    # probe-timing artifact: checking at +2s reads CSS-initial display:none.
    for _ in range(20):
        d0 = await g.js("(()=>{const e=document.getElementById('fu-gauge');"
            "return e?getComputedStyle(e).display:'absent';})()")
        if d0 == 'flex': break
        await asyncio.sleep(1.0)
    # skip the intro dialog ("Enter ▸ tiếp · Esc bỏ qua") so its backdrop does
    # not cover the HUD in the gauge screenshot; mmenu also toggles on Esc, so
    # send a second one to close the pause menu it opens
    await g.key('Escape'); await asyncio.sleep(0.4)
    await g.key('Escape'); await asyncio.sleep(0.4)
    # ---- 1. fuel gauge (R10: tofu in 12/12 gauge shots, ⛽ icon) ----
    diag = json.loads(await g.js(DIAG_JS))
    if diag['veh'] is None:
        print(el() + 'no vehicle attached at spawn — re-attaching like startGame does', flush=True)
        await g.js("(()=>{const p=GH.player.state;"
            "GH.player.attachVehicle(GH.vehicleTypes.scooter({x:p.x+1.2,z:p.z,heading:0}));return 1;})()")
        await asyncio.sleep(1.2)
        diag = json.loads(await g.js(DIAG_JS))
    print(el() + 'gauge diag ' + json.dumps(diag, ensure_ascii=False), flush=True)
    await g.shot('q25_gauge')
    ck('1 fuel gauge visible after ghStart', diag['vis'] is True, diag)
    ck('1 gauge label: no emoji codepoints', tofu(diag['txt']) == '', 'tofu chars: ' + repr(tofu(diag['txt'])))
    ck('1 gauge label: "N.LIỆU" + liters (LOI #41 keeps diacritics)', 'N.LIỆU' in diag['txt'], diag['txt'])
    # ---- 2. toast (R12 ch7m33: "🏍️ BỐC ĐẦU!" banner tofu) ----
    await g.js("GH.hud.toast('🏍️ BỐC ĐẦU 3.2s · 45m · 12°','WHEELIE 3.2s','#ffd54a'); void 0")
    await asyncio.sleep(0.3)
    tt = json.loads(await g.js("(()=>{const c=document.getElementById('sh-toasts');"
        "const t=c&&c.lastElementChild;return JSON.stringify(t?t.textContent:'');})()"))
    print(el() + 'toast: ' + repr(tt), flush=True)
    ck('2 toast rendered', tt != '')
    ck('2 toast: no emoji codepoints', tofu(tt) == '', 'tofu chars: ' + repr(tofu(tt)))
    ck('2 toast: vi text keeps diacritics', 'BỐC ĐẦU' in tt, tt)
    # ---- 3. Facebook post modal (chrome: hero avatar, 📷 placeholder, like row) ----
    r = await g.js("(()=>{try{GH.phay.post({id:'q25probe',title:'Kiểm tra tofu',"
        "captions:[{text:'cap một',comments:[{user:'hàng xóm',text:'ok'}]}],onDone:function(){}});"
        "return 'ok';}catch(e){return 'ERR '+e.message;}})()")
    await asyncio.sleep(0.6)
    card = json.loads(await g.js("(()=>{const e=document.getElementById('ps-card');"
        "return JSON.stringify(e?e.textContent:'');})()"))
    print(el() + 'phay post=' + str(r) + ' card len=' + str(len(card)), flush=True)
    await g.shot('q25_phay')
    ck('3 phay modal opened', r == 'ok' and card != '', (r, card[:60]))
    ck('3 phay choose-phase: no emoji codepoints', tofu(card) == '', 'tofu chars: ' + repr(tofu(card)))
    ck('3 phay choose-phase keeps "đang dùng Facebook"', 'đang dùng Facebook' in card, card[:80])
    await g.key('Digit1'); await asyncio.sleep(0.2); await g.key('Enter'); await asyncio.sleep(0.8)
    lk = json.loads(await g.js("(()=>{const e=document.getElementById('ps-likes');"
        "return JSON.stringify(e?e.textContent:'');})()"))
    card2 = json.loads(await g.js("(()=>{const e=document.getElementById('ps-card');"
        "return JSON.stringify(e?e.textContent:'');})()"))
    print(el() + 'likes: ' + repr(lk), flush=True)
    ck('3 phay posted: like row shape "+1 n  <3 n  :D n", no emoji',
       bool(re.match(r'^\+1 \d+\s+<3 \d+\s+:D \d+$', lk.strip())), repr(lk))
    ck('3 phay posted-phase: no emoji codepoints (incl. Đóng button)', tofu(card2) == '',
       'tofu chars: ' + repr(tofu(card2)))
    await g.key('Escape'); await asyncio.sleep(0.3)
    # ---- 4. help overlay (addon helpTitles carry emoji: wheelie '🏍️ BỐC ĐẦU') ----
    # keys render in <kbd> (↑↓←→ are intentional key glyphs, out of scope) —
    # scan only h3 titles and vi/en cells.
    r = await g.js("(()=>{const a=(GH.addons||[]).find(x=>x&&x.id==='help');"
        "if(a&&a.open){a.open();return 'ok';}return 'nohelp';})()")
    await asyncio.sleep(0.4)
    ht = json.loads(await g.js("(()=>{const p=document.getElementById('hp-p');"
        "if(!p)return JSON.stringify('');"
        "const els=[...p.querySelectorAll('h3,td.vi,td.en')];"
        "return JSON.stringify(els.map(e=>e.textContent).join(' | '));})()"))
    print(el() + 'help open=' + str(r) + ' titles+rows len=' + str(len(ht)), flush=True)
    await g.shot('q25_help')
    ck('4 help overlay opened', r == 'ok', r)
    ck('4 help titles+rows: no emoji codepoints', tofu(ht) == '', 'tofu chars: ' + repr(tofu(ht)))
    ck('4 wheelie helpTitle stripped but word kept', 'BỐC ĐẦU' in ht, ht[:100])
    await g.js("(()=>{const a=(GH.addons||[]).find(x=>x&&x.id==='help');a&&a.close&&a.close();return 1;})()")
    await asyncio.sleep(0.2)
    # ---- 5. whole visible DOM: rendered chrome must be emoji-free ----
    # visibility- AND viewport-filtered (hidden/off-screen panels like the
    # phone app are out of scope); QA-observed tofu ranges only — docstring.
    body = json.loads(await g.js("(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);"
        "let s='',n;while(n=w.nextNode()){const p=n.parentElement;"
        "if(!p)continue;const st=getComputedStyle(p);"
        "if(st.display==='none'||st.visibility==='hidden')continue;"
        "const r=p.getBoundingClientRect();"
        "if(!(r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth))continue;"
        "s+=n.textContent;}return JSON.stringify(s);})()"))
    t5 = tofu(body, RANGES_VIS)
    print(el() + 'visible-DOM scan: len=' + str(len(body)) + ' tofu=' + repr(t5[:60]), flush=True)
    print(el() + 'visible text[:300]: ' + repr(body[:300]), flush=True)
    ck('5 visible-DOM scan: no QA-flagged tofu codepoints', t5 == '', 'tofu chars: ' + repr(t5))
    print(el() + 'RESULT %d PASS / %d FAIL' % (N[0], N[1]), flush=True)
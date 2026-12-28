# LOI #19 proof: the redlight countdown chip (fixed top:64px, centred, body z20)
# and the centre toast stack (#sh-toasts, also top:64px, inside #ui) share the same
# slot — the chip paints OVER the first toast, eating the trading banner text
# ("tìm biển ₫ trên bản đồ" becomes "tìm ▯06 trên bản đồ", R3 shots ch6m28_1,
# ch6m26_1, ch3m13_1 ...). On top of that the chip label glyphs (🔴///📸) have no
# emoji font headless and render as tofu boxes "▯" (ch4m17_1 "▯ 02").
# Desired behaviour: (a) while a centre toast/banner is up the chip parks right
# BELOW the toast stack (never overlapping it) and returns to its 64px slot once
# the stack empties; (b) the chip label carries no emoji codepoints (tofu),
# while Vietnamese diacritics (ĐỎ/VÀNG — LOI #30) render fine in QA fonts.
# Assertions describe the DESIRED behaviour: pre-fix run shows FAILs (bug evidence),
# post-fix run shows all PASS.
# Run: OUT=/tmp/q19 SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q19_chip.py
import asyncio, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else ''))
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
# light the chip the way q2_loi7 does: park at a signal pole and tick rl frames
FIND_POLE = ("(()=>{const rl=window.__rl,N=rl.stats.poles,v=GH.player.state.vehicle;"
             "for(let i=0;i<N;i++){const l=rl.light(i);if(!l)continue;"
             "if(v){v.state.x=l[0]+8;v.state.z=l[1];v.state.speed=0;v.state.vx=v.state.vz=0;}"
             "GH.player.state.x=l[0]+8;GH.player.state.z=l[1];"
             "for(let k=0;k<12;k++)__step(1/60);"
             "for(let k=0;k<6;k++)rl.frame(0.3);"
             "if(rl.hudText)return JSON.stringify({found:i,hud:rl.hudText});}"
             "return JSON.stringify({found:-1});})()")
TICK = "(()=>{for(let k=0;k<6;k++)window.__rl.frame(0.3);return window.__rl.hudText;})()"
CHIP = ("(()=>{const e=document.getElementById('rl-chip');if(!e)return JSON.stringify(null);"
        "const st=getComputedStyle(e);if(st.display==='none')return JSON.stringify(null);"
        "const r=e.getBoundingClientRect();"
        "return JSON.stringify({txt:e.textContent,tofu:/[\\u{2200}-\\u{2BFF}\\u{1F000}-\\u{1FAFF}\\u{FE0F}\\u{200D}\\u{20E3}]/u.test(e.textContent),"
        "top:parseFloat(e.style.top)||64,x:Math.round(r.x),y:Math.round(r.y),"
        "w:Math.round(r.width),h:Math.round(r.height)});})()")
TOASTS = ("(()=>{const b=document.getElementById('sh-toasts');if(!b)return JSON.stringify([]);"
          "return JSON.stringify([...b.children].map(t=>{const r=t.getBoundingClientRect();"
          "return {vi:t.textContent.slice(0,28),x:Math.round(r.x),y:Math.round(r.y),"
          "w:Math.round(r.width),h:Math.round(r.height)};}));})()")
BANNER = ("(()=>{GH.hud.toast('Buôn bán phố nghề: tìm biển ₫ trên bản đồ, B mở tiệm, U xem túi hàng',"
          "'Trading: find ₫ shops on the map, B to trade, U for your bag', '#ffd166');return 'fired';})()")
async def overlap(g):
    c = await J(g, CHIP, 'CHIP')
    ts = await J(g, TOASTS, 'TOASTS') or []
    if not c or not ts: return c, ts, 0
    ov = 0
    for t in ts:
        ix = max(0, min(c['x'] + c['w'], t['x'] + t['w']) - max(c['x'], t['x']))
        iy = max(0, min(c['y'] + c['h'], t['y'] + t['h']) - max(c['y'], t['y']))
        ov += ix * iy
    return c, ts, ov
async def run(g):
    await patched(g, os.environ['GAME'])
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1280,800').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # grap_tut talk would park phase='talk' (chip hidden by design)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("window.__rl=GH.addons.find(a=>a.id==='redlight'); void 0")
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']}); void 0")
    fp = await J(g, FIND_POLE, 'POLE')
    ck('A chip lit at a signal pole (baseline)', bool(fp) and fp['found'] >= 0, fp)
    if not fp: return
    print('A chip text pre-check:', repr(fp.get('hud')))
    await snap(g, 'chip_pole_' + sz)
    # ---- fire the trading banner; the chip must get out of the banner's slot
    print('BANNER', await g.js(BANNER))
    await asyncio.sleep(.4)
    await g.js(TICK)
    c, ts, ov = await overlap(g)
    tbot = max([t['y'] + t['h'] for t in ts], default=0)
    ck('B chip still visible while banner toast up', c is not None, {'chip': c})
    ck('B no pixel overlap chip vs banner', ov == 0, {'ov': ov, 'toasts': len(ts)})
    ck('B chip parked below the toast stack', bool(c) and bool(ts) and c['y'] >= tbot,
       {'chipY': (c or {}).get('y'), 'toastBottom': tbot})
    await snap(g, 'chip_banner_' + sz)
    # ---- once the banner fades the chip must come back to its slot, still ASCII
    await asyncio.sleep(4.2)          # toast life 3.2s + 0.7s fade
    await g.js(TICK)
    c2 = await J(g, CHIP, 'CHIP2')
    ts2 = await J(g, TOASTS, 'TOASTS2') or []
    ck('C chip visible again after banner faded', c2 is not None, {'chip': c2})
    ck('C chip label: no tofu codepoints (diacritics allowed, LOI #30)',
       c2 is not None and not c2['tofu'], {'txt': (c2 or {}).get('txt')})
    # LOI #30: the hue words keep their Vietnamese diacritics (ĐỎ/VÀNG; XANH needs none)
    ck('D chip label uses diacritic hue words', bool(re.match(r'^(ĐỎ|VÀNG|XANH) ', (c2 or {}).get('txt') or '')),
       {'txt': (c2 or {}).get('txt')})
    if not ts2:
        ck('C chip back in the 64px slot', bool(c2) and c2['top'] <= 64, {'top': (c2 or {}).get('top')})
    else:
        print('C note: %d toast(s) still up (hint spam headless); position check skipped' % len(ts2))
    await snap(g, 'chip_back_' + sz)
    print('q19_chip done')
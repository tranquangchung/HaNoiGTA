# LOI #6: the one-shot "Buôn bán phố nghề" tutorial toast in trade.js used to fire
# on a real-time setTimeout 4.5s after start() regardless of story state, landing on
# top of the mission objective panel and story banner (Q6 design question on LOI row 6).
# Verdict: it is intentional teaching text, not a translation artifact — but it must
# not compete with a story mission. Fix: hintT counts down in update(h); while a story
# is active the toast waits, and S.hinted is consumed only when it actually goes out
# (same defer-don't-consume pattern as the gold-at-night warning).
# Assertions: BEFORE (old setTimeout): the banner goes out during an active story -> A
# FAILs. AFTER: quiet during the story (A PASS), fires within 1s after it ends (B PASS).
# Run: OUT=/tmp/q6h SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q6_hint.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else ''))
# record every hud.toast from here on, tagging whether a story was active at the time
HOOK = ("(()=>{window.__toasts=[];const h=GH.hud,o=h.toast.bind(h);"
        "h.toast=function(vi,en,c){window.__toasts.push({vi:String(vi).slice(0,80),"
        "act:!!(window.GH.story&&GH.story.isActive&&GH.story.isActive())});return o(vi,en,c);};return 'hooked';})()")
BANNER = 'Buôn bán phố nghề'
STEPT = "(()=>{for(let k=0;k<%d;k++)window.__step(1/60);return GH.story.debug.info().phase;})()"
SCANN = ("(()=>{const b=document.getElementById('sh-toasts');"
         "const dom=b?[...b.children].map(t=>t.textContent.slice(0,50)):[];"
         "return JSON.stringify({rec:window.__toasts,dom:dom,phase:GH.story.debug.info().phase,"
         "act:!!(GH.story&&GH.story.isActive&&GH.story.isActive())});})()")
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
async def run(g):
    await patched(g, os.environ['GAME'])
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1280,800').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    print('HOOK', await g.js(HOOK))          # installed before ghStart arms anything
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    ok = await g.js("GH.story.debug.start('ch1m1')")
    ck('A0 story mission ch1m1 started', ok is True, ok)
    # 6s of sim ticks (the new hintT expires inside these) plus a real-time wait so
    # the OLD setTimeout also fires while the story is still active
    await g.js(STEPT % 360)
    await asyncio.sleep(4.8)
    r = await J(g, SCANN, 'SCAN') or {}
    hit = [t for t in (r.get('rec') or []) if BANNER in t['vi']]
    domhit = [t for t in (r.get('dom') or []) if BANNER in t]
    ck('A still mid-story at check time', r.get('act') is True and r.get('phase') == 'active',
       {'phase': r.get('phase'), 'act': r.get('act')})
    ck('A trading banner stayed quiet during story', not hit and not domhit,
       {'rec': hit, 'dom': domhit, 'nToasts': len(r.get('rec') or [])})
    await snap(g, 'q6_story_' + sz)
    # end the story; the deferred hint must go out within the next 1s of sim
    await g.js('GH.story.debug.fail(); void 0')
    await g.js(STEPT % 60)
    r2 = await J(g, SCANN, 'SCAN2') or {}
    hit2 = [t for t in (r2.get('rec') or []) if BANNER in t['vi']]
    domhit2 = [t for t in (r2.get('dom') or []) if BANNER in t]
    ck('B banner fires once the story is over', bool(hit2) or bool(domhit2),
       {'rec': hit2[:1], 'dom': domhit2[:1], 'act': r2.get('act')})
    await asyncio.sleep(.4)
    await snap(g, 'q6_after_' + sz)
    print('q6_hint done')
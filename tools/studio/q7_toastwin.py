# LOI #7 (REOPEN) proof: the redlight countdown chip parks below the centre toast
# stack (#sh-toasts) only inside the 0.25s text throttle (redlight.js frame():
# top refreshed when hudT expires). A toast inserted just after a tick — the
# mission-end reminder lands exactly there (R23 smoke ch1m1_1.jpg: chip "ĐỎ 02"
# over "Giao bánh cho chú Bình — phố Hàng Gai") — keeps the stale top painted
# over the fresh line for up to 250ms, so mission-end screenshots catch the
# overlap systematically. Desired behaviour: no window at all — chip top tracks
# the stack in the same task as the insertion. Two checks, both deterministic
# under machine load (the round runner shares this box):
#   W  SYNC window: toast insert + 3 manual frame(0.01) + measure in ONE js
#      call (rAF cannot interleave) — pre-fix the 3 ticks still sit inside the
#      0.25s throttle so the chip top is stale and overlaps; post-fix the
#      per-frame parking corrects it on the first of the 3 ticks.
#   O  observer window: toast insert in one js call, measure in the next — the
#      childList MutationObserver must have re-parked the chip in the insertion
#      task's microtask, before any paint/screenshot could catch the gap.
# Run: OUT=/tmp/q7 SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q7_toastwin.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else ''))
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
# light the chip the way q19_chip does: park at a signal pole and tick rl frames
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
        "return JSON.stringify({txt:e.textContent,top:parseFloat(e.style.top)||64,"
        "x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)});})()")
TOASTS = ("(()=>{const b=document.getElementById('sh-toasts');if(!b)return JSON.stringify([]);"
          "return JSON.stringify([...b.children].map(t=>{const r=t.getBoundingClientRect();"
          "return {vi:t.textContent.slice(0,34),x:Math.round(r.x),y:Math.round(r.y),"
          "w:Math.round(r.width),h:Math.round(r.height)};}));})()")
# mission-reminder-shaped toast: the line the R23 mission-end shot caught under the chip
REMIND_VI = 'Giao bánh cho chú Bình — phố Hàng Bạc'
REMIND = ("(()=>{GH.hud.toast(%r,'Deliver the bread to uncle Binh — Hang Gai street',"
          "'#ffd166');return 'fired';})()" % REMIND_VI)
# insert + 3 simulated 10ms frames + measure, all in one synchronous task
SYNC = ("(()=>{const rl=window.__rl,b=document.getElementById('sh-toasts');"
        "GH.hud.toast(%r,'Deliver the bread to uncle Binh — Hang Gai street','#ffd166');"
        "for(let k=0;k<3;k++)rl.frame(0.01);"
        "const c=document.getElementById('rl-chip'),last=b.children[b.children.length-1];"
        "if(!c||!last)return JSON.stringify(null);"
        "const rc=c.getBoundingClientRect(),rt=last.getBoundingClientRect();"
        "const ix=Math.max(0,Math.min(rc.right,rt.right)-Math.max(rc.left,rt.left));"
        "const iy=Math.max(0,Math.min(rc.bottom,rt.bottom)-Math.max(rc.top,rt.top));"
        "return JSON.stringify({ov:Math.round(ix*iy),top:parseFloat(c.style.top)||64,"
        "chipY:Math.round(rc.top),toastTop:Math.round(rt.top),toastH:Math.round(rt.height),"
        "txt:c.textContent});})()" % REMIND_VI)
# measure chip vs every toast (observer check runs this right after REMIND)
MEAS = ("(()=>{const c=document.getElementById('rl-chip'),b=document.getElementById('sh-toasts');"
        "if(!c||!b)return JSON.stringify(null);"
        "const rc=c.getBoundingClientRect();let ov=0,bot=0;"
        "for(const t of b.children){const rt=t.getBoundingClientRect();bot=Math.max(bot,rt.bottom);"
        "const ix=Math.max(0,Math.min(rc.right,rt.right)-Math.max(rc.left,rt.left));"
        "const iy=Math.max(0,Math.min(rc.bottom,rt.bottom)-Math.max(rc.top,rt.top));ov+=ix*iy;}"
        "return JSON.stringify({ov:Math.round(ov),top:parseFloat(c.style.top)||64,"
        "chipY:Math.round(rc.top),toastBottom:Math.round(bot),txt:c.textContent});})()")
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
    # ---- wait for the centre stack to be empty, then force a fresh full tick so
    # the chip top is provably computed with an EMPTY stack (top = 64px slot)
    ts = []
    for _ in range(12):
        ts = await J(g, TOASTS, 'TOASTS0') or []
        if not ts: break
        await asyncio.sleep(.5)
    ck('A centre toast stack empty before window test', not ts, {'n': len(ts)})
    await g.js(TICK)
    c0 = await J(g, CHIP, 'CHIP0')
    ck('A chip in the 64px slot on an empty stack', bool(c0) and c0['top'] <= 64, {'top': (c0 or {}).get('top')})
    # ---- W: synchronous window (deterministic; see header)
    s = await J(g, SYNC, 'SYNC')
    print('W sample:', s)
    ck('W no overlap inside 30ms of insert (per-frame park)', bool(s) and s['ov'] == 0, s)
    ck('W chip parked below the fresh toast inside 30ms', bool(s) and s['chipY'] >= s['toastTop'] + s['toastH'], s)
    await snap(g, 'win_' + sz)
    # ---- O: observer window — insert in one task, measure in the next
    await asyncio.sleep(4.2)          # let the W toast fade so the stack empties
    await g.js(TICK)
    c1 = await J(g, CHIP, 'CHIP1')
    ck('O stack empty again, chip back in slot', bool(c1) and c1['top'] <= 64, {'top': (c1 or {}).get('top')})
    print('REMIND', await g.js(REMIND))
    m = await J(g, MEAS, 'MEAS')
    print('O sample:', m)
    ck('O no overlap on the task after insert (observer park)', bool(m) and m['ov'] == 0, m)
    ck('O chip parked below stack on the task after insert', bool(m) and m['chipY'] >= m['toastBottom'] - 1, m)
    # ---- regression guards from #19: after a tick the chip stays parked below,
    # and returns to its slot once the stack empties
    await g.js(TICK)
    m2 = await J(g, MEAS, 'MEAS2')
    ck('B after tick: no overlap, chip parked below stack', bool(m2) and m2['ov'] == 0
       and m2['chipY'] >= m2['toastBottom'] - 1, m2)
    await asyncio.sleep(4.2)          # toast life 3.2s + 0.7s fade
    await g.js(TICK)
    c3 = await J(g, CHIP, 'CHIP3')
    ts3 = await J(g, TOASTS, 'TOASTS3') or []
    ck('C chip visible again after toast faded', c3 is not None, {'chip': c3})
    if not ts3:
        ck('C chip back in the 64px slot', bool(c3) and c3['top'] <= 64, {'top': (c3 or {}).get('top')})
    else:
        print('C note: %d toast(s) still up (hint spam headless); slot check skipped' % len(ts3))
    await snap(g, 'back_' + sz)
    print('q7_toastwin done')
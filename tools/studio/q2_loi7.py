# item 2 / LOI#7 proof: the redlight countdown chip (top-centre) must hide over the
# title screen, pause menu and story intro/card overlays instead of painting on top
# of them (ảnh 39: chip over centred toasts). Story dialogs set state.paused
# (story.js:452), so the paused branch covers "hộp thoại" too.
# Run: OUT=/tmp/q2 timeout 90 python3 tools/studio/play.py tools/studio/q2_loi7.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:160] if extra else ''))
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
# teleport near a signal pole, run rl.frame ticks, report the chip text
FIND_POLE = ("(()=>{const rl=window.__rl,N=rl.stats.poles,v=GH.player.state.vehicle;"
             "for(let i=0;i<N;i++){const l=rl.light(i);if(!l)continue;"
             "if(v){v.state.x=l[0]+8;v.state.z=l[1];v.state.speed=0;v.state.vx=v.state.vz=0;}"
             "GH.player.state.x=l[0]+8;GH.player.state.z=l[1];"
             "for(let k=0;k<12;k++)__step(1/60);"
             "for(let k=0;k<6;k++)rl.frame(0.3);"
             "if(rl.hudText)return JSON.stringify({found:i,x:Math.round(l[0]),z:Math.round(l[1]),hud:rl.hudText});}"
             "return JSON.stringify({found:-1});})()")
TICK = ("(()=>{for(let k=0;k<6;k++)window.__rl.frame(0.3);"
        "return JSON.stringify({hud:window.__rl.hudText,"
        "phase:GH.story.debug.info().phase,started:GH.state.started,paused:GH.state.paused});})()")
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # grap_tut talk would park phase='talk' (chip hidden by design)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']}); void 0")
    # ghStart + intro-skip leaves the story on the chapter card — a real overlay, so
    # the chip is (correctly) hidden there. Start a mission to reach phase 'active'
    # for the baseline; debug.start closes the card and skips giver dialogue.
    await g.js("GH.story.debug.start('ch1m1'); void 0")
    await g.js("window.__rl=GH.addons.find(a=>a.id==='redlight'); void 0")
    # P0 — normal play next to a light: chip IS shown (baseline; everything below hides it)
    p0 = await J(g, FIND_POLE, 'P0')
    if not p0: return
    print('P0', json.dumps(p0)[:200])
    ck('P0 chip visible in normal play near a pole', p0['found'] >= 0 and bool(p0['hud']), p0)
    await snap(g, 'chip_visible')
    # P1 — pause menu (state.paused): chip must hide, and come back on resume
    p1 = await J(g, "GH.state.paused=true;" + TICK, 'P1')
    if not p1: return
    print('P1', json.dumps(p1)[:200])
    ck('P1 paused — chip hidden', p1['paused'] and not p1['hud'], p1)
    await snap(g, 'chip_paused')
    p1b = await J(g, "GH.state.paused=false;" + TICK, 'P1b')
    ck('P1 resumed — chip back', p1b and bool(p1b['hud']), p1b)
    # P2 — story intro (phase intro, does NOT pause): chip must hide
    await g.js("GH.story.debug.reset();GH.story.start(); void 0")
    p2 = await J(g, TICK, 'P2')
    if not p2: return
    print('P2', json.dumps(p2)[:200])
    ck('P2 story intro — chip hidden', p2['phase'] == 'intro' and not p2['hud'] and not p2['paused'], p2)
    await snap(g, 'chip_intro')
    # P3 — story chapter card (phase card, does NOT pause): chip must hide
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}"
               "GH.story.debug.load({introSeen:true,done:[],cardSeen:[]});GH.story.start(); void 0")
    p3 = await J(g, TICK, 'P3')
    if not p3: return
    print('P3', json.dumps(p3)[:200])
    ck('P3 story card — chip hidden', p3['phase'] == 'card' and not p3['hud'], p3)
    await snap(g, 'chip_card')
    # P4 — title screen (started=false): chip must hide; back to normal: shown again
    await g.js("GH.story.debug.start('ch1m1'); void 0")
    p4 = await J(g, "GH.state.started=false;" + TICK, 'P4')
    if not p4: return
    print('P4', json.dumps(p4)[:200])
    ck('P4 title screen — chip hidden', not p4['started'] and not p4['hud'], p4)
    await snap(g, 'chip_title')
    p4b = await J(g, "GH.state.started=true;" + TICK, 'P4b')
    ck('P4 back in game — chip visible again', p4b and bool(p4b['hud']), p4b)
    print('q2_loi7 done')
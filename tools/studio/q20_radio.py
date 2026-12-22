# LOI #20 proof: the FM station card (fixed bottom-left, z 45) shares the corner
# with the story objective panel and pops over it on every song change, making the
# panel unreadable (R2 shot ch6m29_1). Desired behaviour: while the story panel is
# up (idle hint / active / post) the card stays hidden; free-roam and post-story it
# works again. Assertions describe the DESIRED behaviour, so the pre-fix run shows
# FAILs (bug evidence) and the post-fix run shows all PASS.
# Run: OUT=/tmp/q20 SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q20_radio.py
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
# the station card is an anonymous div on <body>; find it by its z-index:45 style
CARD = ("(()=>{const rc=[...document.body.children].find(e=>e.tagName==='DIV'&&/z-index:\\s*45/.test(e.getAttribute('style')||''));"
        "if(!rc)return JSON.stringify(null);"
        "const cs=getComputedStyle(rc),r=rc.getBoundingClientRect();"
        "return JSON.stringify({op:+cs.opacity,z:cs.zIndex,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)});})()")
# panel display is only recomputed in story.frame() (rAF-gated headless), so drive
# one frame + hud update before reading, exactly like q3_toasts REFRESH
PANEL = ("(()=>{const st=GH.addons.find(a=>a.id==='story');"
         "if(st&&st.frame)st.frame(0.016);"
         "if(GH.hud&&GH.hud.update)GH.hud.update(GH.player.state,GH.missions,null);"
         "const e=document.querySelector('#st-panel');"
         "let ph='?';try{ph=GH.story.debug.info().phase}catch(err){}"
         "if(!e)return JSON.stringify({shown:false,phase:ph});"
         "const r=e.getBoundingClientRect(),cs=getComputedStyle(e);"
         "if(cs.display==='none'||r.width<2)return JSON.stringify({shown:false,phase:ph,disp:cs.display});"
         "return JSON.stringify({shown:true,z:cs.zIndex,phase:ph});})()")
# the pop-over bug only exists while RIDING (song changes call showCard); ch1m1
# starts on foot, so mount the nearest parked vehicle first (Enter edge < 2.5 m)
RIDE = ("(()=>{const ps=GH.player.state;if(!ps.onFoot)return 'already';"
        "const vs=GH.vehicles.items.filter(v=>v.state==='up');let best=null,bd=1e18;"
        "for(const v of vs){const d=(v.x-ps.x)*(v.x-ps.x)+(v.z-ps.z)*(v.z-ps.z);if(d<bd){bd=d;best=v;}}"
        "if(!best)return 'no vehicle';"
        "ps.x=best.x+1.6;ps.z=best.z;return 'near';})()")
# force a fresh showCard() the way a song change does (station switch while riding);
# radio is not on ctx directly — addons are reached by id
FORCE = ("(()=>{const rd=GH.addons.find(a=>a.id==='radio');"
         "rd.next();rd.next();"
         "for(let k=0;k<30;k++)__step(1/60);return 'forced';})()")
MOUNTED = "(()=>{const rd=GH.addons.find(a=>a.id==='radio');return JSON.stringify({onFoot:GH.player.state.onFoot,riding:rd.debug().riding});})()"
async def card_op(g):
    c = await J(g, CARD, 'CARD')
    return (c or {}).get('op', 0)
async def run(g):
    await patched(g, os.environ['GAME'])
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1280,800').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    # ---- PHASE A: free roam, no story — the card must appear (baseline it works)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    op = 0
    for _ in range(24):
        await asyncio.sleep(.25)
        op = await card_op(g)
        if op > 0.5: break
    ck('A station card visible in free roam (baseline)', op > 0.5, {'op': op})
    await snap(g, 'radio_free_' + sz)
    # ---- PHASE B: story mission active — panel up, card must stay hidden
    b = await J(g, "(()=>{GH.story.debug.start('ch1m1');for(let k=0;k<30;k++)__step(1/60);"
                   "return JSON.stringify({phase:GH.story.debug.info().phase});})()", 'START')
    print('START', b)
    if not b: return
    print('RIDE', await g.js(RIDE))
    await g.key('Enter'); await g.js('for(let k=0;k<10;k++)__step(1/60)')
    print('MOUNTED', await g.js(MOUNTED))
    await g.js(FORCE)
    await asyncio.sleep(1.0)   # card fade is .45s — give any pop-over time to land
    opB = await card_op(g)
    pb = await J(g, PANEL, 'PB')
    ck('B story panel up while card forced', pb and pb['shown'], pb)
    ck('B station card hidden while story panel up', opB < 0.05, {'op': opB})
    await snap(g, 'radio_story_' + sz)
    # ---- PHASE C: story reset — the card must come back in free roam
    await g.js('GH.story.debug.reset(); void 0'); await asyncio.sleep(.6)
    await g.js(FORCE)
    await asyncio.sleep(1.0)
    opC = await card_op(g)
    ck('C station card visible again after story reset', opC > 0.5, {'op': opC})
    await snap(g, 'radio_back_' + sz)
    print('q20_radio done')
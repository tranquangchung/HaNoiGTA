"""dendo.py: mission 23, den xanh den do. LAI=bad never releases Up; ANH=1 pictures;
BO=1 gives up half way; CHET=1 dies mid-crossing; LAP2=2 playthroughs."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
BAD = 'true' if os.environ.get('LAI') == 'bad' else 'false'
LAPS = 2 if os.environ.get('LAP2') else 1

DONE_JS = """JSON.stringify([f.phase,f.done.includes('ch5m23'),GH.player.state.money,!!GH.freeCam,!!document.getElementById('dendoUI')])"""

async def run(g):
    await patched(g, os.environ['GAME'])
    for lap in range(LAPS):
        # IIFE: top-level const in Runtime.evaluate persists across calls — lap 2
        # would re-declare ALL/q and SyntaxError the whole setup (silently: g.js
        # returns JSERR). resolveSpot, not giverPos: after a win the giver is gone.
        print('LAP', lap, 'start', await g.js("""(()=>{window.__run=false;const ALL=window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id));GH.story.debug.load({introSeen:true,done:ALL.slice(0,22),cardSeen:[1,2,3,4,5]});ghStart();GH.state.dayT=10/24;GH.player.state.money=500000;for(let i=0;i<40;i++)__step(1/60);
for(let i=0;i<80;i++){const f=GH.story.debug.info();if(f.phase!=='post'&&f.phase!=='talk')break;PILOT.uiTick();__step(1/60)}
const sp=GH.story.debug.resolveSpot('dendo')||{x:247.1,z:63.1};GH.player.teleport(sp.x+3,sp.z+3,0);const ok=GH.story.debug.start('ch5m23');return JSON.stringify([ok,GH.story.debug.info().phase])})()"""), flush=True)
        seen = set()
        done = False
        for k in range(70):
            r = json.loads(await g.js("""(()=>{const t0=performance.now();for(let n=0;n<%d&&performance.now()-t0<2500;n++){const f=GH.story.debug.info(),c=__cur();if(f.phase==='talk')PILOT.uiTick();else if(c)PILOT.policy[c.def.type](c,{bad:%s});else return %s;__step(1/60)}
const c=__cur(),G=c&&c.st.G,S=c&&c.st;return JSON.stringify(G?[G.light,G.faults,Math.round(G.prog),G.over?1:0,S.over?1:0,S.tour?S.tour.length:0,S.live?S.live.length:0]:['?'])})()""" % (45 if os.environ.get('ANH') else 200, BAD, DONE_JS)))
            key = (r[0], r[1] if len(r) > 5 else '', r[4] if len(r) > 5 else '', (r[2] // 10) if len(r) > 5 else 0)
            if key not in seen:
                seen.add(key); print('KQ', r, flush=True)
                if os.environ.get('ANH') and len(seen) < 12: await g.js("__render();void 0"); await g.shot('%02d_%s_%sm' % (len(seen), r[0], key[3] * 10))
            if os.environ.get('BO') and k == 3:
                print('KQ bo', await g.js("PILOT.hold('ArrowUp',0);GH.story.giveUp&&GH.story.giveUp();for(let i=0;i<90;i++){PILOT.uiTick();__step(1/60)}JSON.stringify([GH.story.debug.info().phase,!!GH.freeCam,!!document.getElementById('dendoUI'),GH.player.state.onFoot,GH.player.state.money])")); break
            if os.environ.get('CHET') and k == 2:
                print('KQ chet', await g.js("GH.player.damage?GH.player.damage(999):0;GH.player.state.health=0;'died'"), flush=True)
            if len(r) == 5: done = True; break
        print('LAP', lap, 'done' if done else 'not-done', flush=True)
        if done and lap == LAPS - 1: break
"""dzo.py: mission 21, the drinking duel. LAI=bad never lets go; ANH=1 pictures; BO=1 gives up half way."""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import patched
BAD = 'true' if os.environ.get('LAI') == 'bad' else 'false'
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("""window.__run=false;const ALL=window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id));GH.story.debug.load({introSeen:true,done:ALL.slice(0,20),cardSeen:[1,2,3,4,5]});ghStart();GH.state.dayT=13/24;GH.player.state.money=500000;for(let i=0;i<40;i++)__step(1/60);
const q=GH.story.debug.info().giverPos;GH.player.teleport(q.x+3,q.z+3,0);GH.story.debug.start('ch5m21');void 0""")
    seen = set()
    for k in range(70):
        r = json.loads(await g.js("""(()=>{const t0=performance.now();for(let n=0;n<%d&&performance.now()-t0<2500;n++){const f=GH.story.debug.info(),c=__cur();if(f.phase==='talk')PILOT.uiTick();else if(c)PILOT.policy[c.def.type](c,{bad:%s});else return JSON.stringify([f.phase,f.done.includes('ch5m21'),GH.player.state.money,!!GH.freeCam,!!document.getElementById('dzoUI')]);__step(1/60)}
const c=__cur(),G=c&&c.st.G;return JSON.stringify(G?[G.phase,G.wins,G.loss,+G.me.toFixed(2),+G.rv.toFixed(2),+G.breath.toFixed(2),+G.drift.toFixed(2),!!G.cough]:['?'])})()""" % (45 if os.environ.get('ANH') else 200, BAD)))
        key = (r[0], r[1] if len(r) > 5 else 0, r[-1] if len(r) > 5 else 0)
        if key not in seen:
            seen.add(key); print('KQ', r, flush=True)
            if os.environ.get('ANH') and len(seen) < 11: await g.js("__render();void 0"); await g.shot('%02d_%s' % (len(seen), r[0]))
        if os.environ.get('BO') and k == 3:
            print('KQ bo', await g.js("GH.story.giveUp&&GH.story.giveUp();for(let i=0;i<90;i++){PILOT.uiTick();__step(1/60)}JSON.stringify([GH.story.debug.info().phase,!!GH.freeCam,!!document.getElementById('dzoUI')])")); break
        if len(r) == 5: break

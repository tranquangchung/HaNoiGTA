# code62 VIEC #2: play story missions like a person would — real keys via
# PILOT, read the on-screen text (story panel + dialog), shot at start/mid/end.
# One mission per run: MID=ch1m1 PBUD=55 python3 tools/studio/play.py tools/studio/human_play.py
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
MID = os.environ['MID']
PBUD = float(os.environ.get('PBUD', '55'))
H = os.path.dirname(os.path.abspath(__file__))
HUD = "JSON.stringify({panel:(document.querySelector('#st-panel')||{}).innerText||'',dlg:PILOT.ui(),hp:GH.player.state.health|0,phase:GH.story.debug.info().phase,cur:(GH.story.debug.info().cur||{}).title||''})"
async def shot(g, nm):
    await g.js('window.__snapRender()')
    await snap(g, nm)
    await g.js('window.__renderOff()')
async def run(g):
    await patched(g, os.environ['GAME'])
    ALL = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id+':'+x.num)))"))
    NUM = dict(a.split(':') for a in ALL)
    prev = [a.split(':')[0] for a in ALL if int(a.split(':')[1]) < int(NUM[MID])]
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0" % json.dumps(prev))
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    gp = json.loads(await g.js("for(let i=0;i<30;i++)__step(1/60); JSON.stringify(GH.story.debug.info())"))
    print(MID, 'giver', gp.get('giver'), gp.get('giverPos'), gp.get('phase'))
    # a person rides from town; skip the boring bus ride: start ~60 m down the road
    await g.js("(()=>{const q=GH.story.debug.info().giverPos;if(!q)return;const R=GH.city.roads,C=GH.city.colliders;const cand=R.nodes.filter(n=>{const d=Math.hypot(n.x-q.x,n.z-q.z);return d>45&&d<140});const clean=cand.filter(n=>!(C.query(n.x,n.z,3)||[]).length);const pool=clean.length?clean:cand;if(!pool.length)return;const n=pool.sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z))[0];const v=GH.player.state.vehicle;v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;GH.player.state.x=n.x;GH.player.state.z=n.z;})()")
    await g.js(open(H + '/fmode.js').read())
    await g.js("FMODE(%s,%s)" % (os.environ.get('HZ', '60'), os.environ.get('SCAN', '0')))
    await g.js("GH.player.state.money=%d;1" % int(os.environ.get('MONEY', '500000')))
    print('START HUD', await g.js(HUD))
    await shot(g, MID + '_1_start')
    await g.js("window.O={id:'%s',T:900,wallMs:9000,max:%s,foot:false,bad:false,chunk:'0'}" % (MID, os.environ.get('MAX', '13')))
    r = '{}'; mid = False; t0 = time.time()
    while time.time() - t0 < PBUD:
        r = await g.js("JSON.stringify(Object.assign(PILOT.play(O),{pos:PILOT.pos(),hp:GH.player.state.health|0}))")
        d = json.loads(r) if r and r[0] == '{' else {'r': r}
        if not mid and d.get('r') == 'MORE' and (d.get('sim') or 0) > 20:
            mid = True
            print('MID HUD', await g.js(HUD))
            await shot(g, MID + '_2_mid')
        if d.get('r') != 'MORE': break
    print('END HUD', await g.js(HUD))
    await shot(g, MID + '_3_end')
    print('VERDICT %s sim=%.1f wall=%.0f' % (d.get('r'), d.get('sim') or 0, time.time() - t0))
    print('LOG', (await g.js("PILOT.log.slice(-10).join('\\n')"))[:1800])
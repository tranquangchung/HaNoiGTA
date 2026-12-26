# LOI code52 #3 visual: stand near the three flagged "bikes block the pavement"
# spots and screenshot the kerb rows after the separation pass.
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
SPOTS=[[508,-255,'Math.PI'],[511,-440,'Math.PI'],[571,-137,'Math.PI']]
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    print('DIS', await g.js("(()=>{if(!GH.player.state.onFoot){PILOT.hold('KeyE',1);for(let i=0;i<10;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<40;i++)__step(1/60)}return GH.player.state.onFoot})()"), flush=True)
    print('SEP', await g.js("JSON.stringify((GH.addons.find(a=>a.id==='dressing')||{}).bikeSep?GH.addons.find(a=>a.id==='dressing').bikeSep():null)"), flush=True)
    for k,(x,z,yaw) in enumerate(SPOTS):
        info = await g.js("(()=>{const c=GH.player.camera,cam=GH.camera;GH.player.teleport(%d,%d,0);for(let i=0;i<30;i++){__step(1/60);c.update(cam,1/60)}c.yaw=%s;c.pitch=0.34;for(let i=0;i<10;i++){__step(1/60);c.update(cam,1/60)}return JSON.stringify({x:+GH.player.state.x.toFixed(1),z:+GH.player.state.z.toFixed(1),foot:GH.player.state.onFoot})})()"%(x,z,yaw))
        print('SPOT',x,z,info,flush=True)
        await g.js("window.__run=true")
        await asyncio.sleep(1.6)
        cp = await g.js("(()=>{const p=GH.camera.position;return JSON.stringify([+p.x.toFixed(1),+p.y.toFixed(1),+p.z.toFixed(1)])})()")
        print('CAM',k,cp,flush=True)
        await g.shot('park_%d'%k)
        await g.js("window.__run=false")
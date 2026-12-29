# code148: near-LOD scooter screenshots. Same scooter, two looks:
#   b_* = old boxes (setNearOff(true)), a_* = new cub kit (setNearOff(false))
# day front/side at 3, 8, 20 m + night front/side. LOW=1 -> 900x560 Low graphics.
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

FIND = """(()=>{const T=GH.traffic,p=GH.player.state;let best=null,bd=1e9;
for(const v of T.scooters){if(v.rig||v.rig2)continue;const d=(v.x-p.x)*(v.x-p.x)+(v.z-p.z)*(v.z-p.z);if(d<bd){bd=d;best=v}}
window.__S=best;return best?('x='+best.x.toFixed(1)+' z='+best.z.toFixed(1)+' h='+best.h.toFixed(2)+' r2='+(!!best.r2)+' d='+Math.sqrt(bd).toFixed(1)):'none'})()"""

# the scooter keeps driving during the settle steps, so re-aim at its final spot;
# fpv camera sits 0.42 m ahead of the player, hence D+0.42 for the asked distance
POSE = """(()=>{const v=window.__S,c=GH.player.camera,a=v.h+(%s),D=(%d)+0.42;
GH.player.teleport(v.x+Math.sin(a)*D, v.z+Math.cos(a)*D, a+Math.PI);
for(let i=0;i<3;i++)__step(1/60);
const b=v.h+(%s),E=(%d)+0.42;
GH.player.teleport(v.x+Math.sin(b)*E, v.z+Math.cos(b)*E, b+Math.PI);
c.fpv=true;c.yaw=b+Math.PI;c.pitch=.08;c.snap=true;__render();return 'ok'})()"""

async def run(g):
    low = os.environ.get('LOW', '0') == '1'
    w, h = (900, 560) if low else (1280, 800)
    if low:
        await g.send('Page.addScriptToEvaluateOnNewDocument', source="localStorage.setItem('hanoi36_gfx','low')")
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.until('!!GH.scene.environment', 60)
    await g.js("GH.player.teleport(470,-184,1.57);GH.state.dayT=.32;for(let i=0;i<60;i++)__step(1/60)")
    print('SCOOT', await g.js(FIND))
    print('NEAR ', await g.js('JSON.stringify(GH.traffic.dbgNear())'))
    for tag, off in (('b', 'true'), ('a', 'false')):
        await g.js('GH.traffic.setNearOff(%s)' % off)
        for d in (3, 8, 20):
            for off, an in (('0', 'front'), ('Math.PI/2', 'side')):
                await g.js(POSE % (off, d, off, d))
                await asyncio.sleep(.3)
                await g.shot('%s_%s%dm' % (tag, an, d))
        # night: front + side at 3 m
        await g.js("GH.state.dayT=.75;GH.addons.find(a=>a.id==='gfx').loadAll()")
        await g.until("GH.addons.find(a=>a.id==='gfx').envReady", 60)
        await g.js(POSE % ('0', 3, '0', 3))
        await asyncio.sleep(.3); await g.shot('%s_nightfront3m' % tag)
        await g.js(POSE % ('Math.PI/2', 3, 'Math.PI/2', 3))
        await asyncio.sleep(.3); await g.shot('%s_nightside3m' % tag)
        await g.js("GH.state.dayT=.32;GH.player.camera.snap=true;__render()")
    print('NEAR2', await g.js('JSON.stringify(GH.traffic.dbgNear())'))
    errs = [l for l in g.logs if l.startswith(('EXC', 'error'))]
    print('ERRS', errs[:5] if errs else 'none')
    print('== nearlod: %s' % ('PASS' if not errs else 'FAIL'))
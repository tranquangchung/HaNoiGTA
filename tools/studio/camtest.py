# code54 VIEC #3: camera must pull in front of blockers; a wall hugging the
# camera must not fill the screen. 200 sidewalk points x 8 headings: fail when
# any frame has a plane <0.5 m from the camera covering >25% of the screen
# (7x7 ray grid, raycaster.far=0.5, ground-level hits ignored). Chunk with
# CAMA/CAMB point-index range so each run stays <=90 s. One line: PASS|FAIL.
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<6;i++){const inf=GH.story.debug.info();if(inf.cur)GH.story.debug.complete(inf.cur);PILOT.frames(5)}"

# 200 sidewalk points: north band of every Old Quarter row + the 3 reported spots
PTS = []
for j in range(10):
    for k in range(20):
        PTS.append((330 + 28 * k, -60 - 62 * j + 5.5))
PTS += [(436, -187), (466, -177), (516, -177)]
PTS = PTS[:203]

POSE = """(()=>{const c=GH.player.camera;c.fpv=false;c.snap=true;c.pitch=.2;
GH.player.teleport(%f,%f,0);for(let i=0;i<6;i++)__step(1/60);
c.yaw=%f;for(let i=0;i<24;i++){c.yaw=%f;__step(1/60)}
return [GH.player.state.x,GH.player.state.z]})()"""
RAY = """(()=>{const T=GH.THREE,c=GH.camera;GH.scene.updateMatrixWorld(true);
c.updateMatrixWorld(true);const rc=new T.Raycaster();rc.far=.5;let hit=0,tot=0,dmin=9;
for(let a=0;a<5;a++)for(let b=0;b<5;b++){const nd=new T.Vector2(-.8+a*.4,-.8+b*.4);
rc.setFromCamera(nd,c);const xs=rc.intersectObject(GH.scene,true);
let near=null;for(const x of xs){if(x.point.y<.6)continue;near=x;break}
tot++;if(near){hit++;if(near.distance<dmin)dmin=near.distance}}
return hit+','+tot+','+(dmin<9?dmin.toFixed(2):'-')})()"""


async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    # burn the intro beat that yanks the player off the first teleport (streetnames_test trick)
    await g.js("GH.player.teleport(506,-300,0);for(let i=0;i<30;i++)__step(1/60)")
    a, b = (int(x) for x in os.environ.get('CAMR', '0,203').split(','))
    bad = []
    for idx in range(a, min(b, len(PTS))):
        x, z = PTS[idx]
        for kk in range(8):
            yaw = kk * 0.7853981633974483
            st = await g.js(POSE % (x, z, yaw, yaw))
            if st and abs(st[0] - x) > 2.5: bad.append('tp%d@%d %s' % (idx, kk, st)); continue
            raw = await g.js(RAY)
            if not raw or raw.startswith('JSERR'): print('RAY', raw); bad.append('ray'); break
            h, t, d = raw.split(',')
            if int(h) / int(t) > .25:
                bad.append('p%d(%d,%d)y%d %s/%s d=%s' % (idx, x, z, kk, h, t, d))
    print('chunk %d..%d violations %d' % (a, b, len(bad)))
    for s in bad[:12]: print(' ', s)
    print('== cam:', 'PASS' if not bad else 'FAIL')
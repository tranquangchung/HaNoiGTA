# Repro: "chạy xe 1 lúc thì player xuất hiện các nét kỳ quặc ở khắp người"
# Drive a while, stop, photograph the player from 4 close angles + chase cam.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  window.__T={steps(n){for(let i=0;i<n;i++)__step(1/60)},
    st(){const s=GH.player.state;return {onFoot:s.onFoot,speed:Math.round(s.speed*10)/10,veh:s.vehicle?s.vehicle.type:null}},
    pos(){const s=GH.player.state;return {x:s.x,z:s.z,y:s.y}}};
  return 'ok';})()"""

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

async def shot(g, name, n=10):
    for _ in range(n):
        await g.js('window.__render()')
        await asyncio.sleep(0.05)
    await g.shot(name)

async def drive(g, seconds, weave=True):
    await g.js("PILOT.hold('KeyW',1)")
    n = int(seconds * 60)
    step = 30
    t = 0
    while t < n:
        await g.js("(()=>{__T.steps(%d);return 1})()" % min(step, n - t))
        t += step
        if weave and t % 300 < step:
            await g.js("(()=>{PILOT.hold('KeyA',1);__T.steps(15);PILOT.hold('KeyA',0);PILOT.hold('KeyD',1);__T.steps(15);PILOT.hold('KeyD',0);return 1})()")
    await g.js("PILOT.relAll();__T.steps(40)")

async def closeups(g, tag):
    # 4 freeCam shots around the player: front, right, back, top-front
    for name, ang, d, h in [('front', 0, 1.5, 1.35), ('right', 1.57, 1.5, 1.35),
                            ('back', 3.14, 1.6, 1.4), ('top', 0.6, 1.9, 2.2)]:
        await g.js("(()=>{const p=GH.player.group.position,h=GH.player.group.rotation.y+%f;"
                   "GH.freeCam={p:[p.x+Math.sin(h)*%f,p.y+%f,p.z+Math.cos(h)*%f],"
                   "l:[p.x,p.y+1.0,p.z]};for(let i=0;i<4;i++)__step(1/60)})()" % (ang, d, h, d))
        await shot(g, 'gl_%s_%s' % (tag, name), n=4)
    await g.js("GH.freeCam=null")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);PILOT.relAll();return 1})()")
    # mount the start scooter
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;"
               "if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);__T.steps(10);}return 1})()")
    for _ in range(6):
        if await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): break
        await g.js("PILOT.mount();(()=>{__T.steps(30);return 1})()")
    print('mounted:', await T(g, "__T.st()"), flush=True)
    await closeups(g, 'a_before')                     # baseline before driving
    await drive(g, 30)
    print('after 30s:', await T(g, "__T.st()"), flush=True)
    await shot(g, 'gl_b_chase', n=14)                 # gameplay chase view after drive
    await closeups(g, 'c_after')                      # closeups right after driving
    await drive(g, 20)
    print('after 50s:', await T(g, "__T.st()"), flush=True)
    await closeups(g, 'd_after2')                     # longer drive -> worse?
    print('done', flush=True)
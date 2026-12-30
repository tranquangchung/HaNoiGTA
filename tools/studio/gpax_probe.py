# Repro: user "chạy xe 1 lúc, player xuất hiện nét kỳ quặc khắp người, màu da"
# Hypothesis: ong pax seats with the DRIVE pose -> skin arms/hands wrap into the
# driver's back. Board a pax, drive, photograph rider+pax from chase + close.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  window.__T={steps(n){for(let i=0;i<n;i++)__step(1/60)},
    st(){const s=GH.gig.state;return JSON.parse(JSON.stringify(s))},
    pos(){const s=GH.player.state;return {x:s.x,z:s.z}},
    mk(k){for(let i=0;i<5;i++){try{this.home();const r=GH.gig.debug.make(k);if(r===true)return true}catch(e){}}return false},
    home(){const v=GH.startVehicle;GH.player.teleport(v.state.x,v.state.z,0);const vv=GH.player.state.vehicle;if(vv){vv.state.vx=0;vv.state.vz=0;vv.state.speed=0}this.steps(10)}};
  return 'ok';})()"""

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

async def shot(g, name, n=8):
    for _ in range(n):
        await g.js('window.__render()')
        await asyncio.sleep(0.05)
    await g.shot(name)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);PILOT.relAll();return 1})()")
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;"
               "if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);__T.steps(10);}return 1})()")
    for _ in range(6):
        if await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): break
        await g.js("PILOT.mount();(()=>{__T.steps(30);return 1})()")
    print('mounted', await T(g, "!GH.player.state.onFoot"), flush=True)
    # ong order -> Y -> drive to pickup
    print('mk ong:', await T(g, "__T.mk('ong')"), flush=True)
    await g.js("PILOT.tap('KeyY');__T.steps(10)")
    st = await T(g, "__T.st()")
    print('phase', st.get('phase'), 'pax', st.get('pax'), flush=True)
    pa = (st.get('ptA') or {})
    await g.js("(()=>{GH.gig.debug.teleportTo({x:%f,z:%f});__T.steps(20);PILOT.relAll();return 1})()" % (pa.get('x', 0), pa.get('z', 0)))
    # wait for pax to walk over + climb on (~3 s)
    for _ in range(10):
        await g.js("(()=>{__T.steps(30);return 1})()")
        s = await T(g, "__T.st()")
        if s.get('pax') == 'seat' or s.get('brd'):
            print('boarded:', s.get('pax'), s.get('phase'), flush=True)
            break
    print('pax st:', (await T(g, "__T.st()")).get('pax'), flush=True)
    await shot(g, 'px_seated_chase', n=12)
    # closeups: behind rider (see pax arms), side
    for name, ang, d, h in [('behind', 3.14, 2.6, 1.5), ('side', 1.57, 2.4, 1.3), ('front', 0, 2.6, 1.4)]:
        await g.js("(()=>{const p=GH.player.group.position,h=GH.player.group.rotation.y+%f;"
                   "GH.freeCam={p:[p.x+Math.sin(h)*%f,p.y+%f,p.z+Math.cos(h)*%f],"
                   "l:[p.x,p.y+1.0,p.z]};for(let i=0;i<4;i++)__step(1/60)})()" % (ang, d, h, d))
        await shot(g, 'px_seated_%s' % name, n=4)
    await g.js("GH.freeCam=null")
    # drive off with pax aboard
    await g.js("PILOT.hold('KeyW',1)")
    for i in range(4):
        await g.js("(()=>{__T.steps(90);return 1})()")
        await g.js("PILOT.relAll();(()=>{__T.steps(40);return 1})()")
    await shot(g, 'px_driving_chase', n=12)
    for name, ang, d, h in [('behind', 3.14, 2.6, 1.5), ('side', 1.57, 2.4, 1.3)]:
        await g.js("(()=>{const p=GH.player.group.position,h=GH.player.group.rotation.y+%f;"
                   "GH.freeCam={p:[p.x+Math.sin(h)*%f,p.y+%f,p.z+Math.cos(h)*%f],"
                   "l:[p.x,p.y+1.0,p.z]};for(let i=0;i<4;i++)__step(1/60)})()" % (ang, d, h, d))
        await shot(g, 'px_drive_%s' % name, n=4)
    print('done', flush=True)
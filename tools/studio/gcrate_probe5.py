# Probe5: TRUE rear views. probe4 proved the "front camera" was an artifact:
# camera.yaw snaps to heading only at mount (:968) and auto-follow (:404) needs
# speed>2.5 — teleport-at-rest left yaw stale. Here we actually ride so the
# chase cam converges behind, then shoot gameplay view + corrected rear freeCams
# (rear = anchor MINUS forward: p = s - f*d, the sign probe1 got backwards).
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gfix_test import PRE, HELP, T, mount, mkoffer, camshot

CHK = """(()=>{
  const cam=GH.camera,v=GH.player.state.vehicle,h=v.state.heading;
  const fx=Math.sin(h),fz=Math.cos(h);
  const dx=cam.position.x-v.state.x,dz=cam.position.z-v.state.z;
  return {speed:+v.state.speed.toFixed(2),heading:+h.toFixed(2),yaw:+GH.player.camera.yaw.toFixed(2),
          camDotF:+(dx*fx+dz*fz).toFixed(2),camY:+cam.position.y.toFixed(2)};
})()"""

# rear offsets: d = metres behind, y = height, w = lateral
OFFS = {'g5_rear_gamecam': [4.2, 2.0, 0], 'g5_rear_low': [2.4, 1.25, 0],
        'g5_rear_q': [1.9, 1.5, 1.9], 'g5_rear_near': [1.1, 0.95, 0]}

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);PILOT.relAll();return 1})()")
    assert await mount(g), 'mount failed'
    assert await mkoffer(g, 'hang'), 'no offer'
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.tp(__T.st().order.ptA)")
    await g.js("(()=>{__T.steps(40);return 1})()")
    # ride: auto-follow kicks in above 2.5 m/s
    await g.js("PILOT.hold('KeyW',1)")
    await g.js("(()=>{for(let i=0;i<150;i++)window.__step(1/60);return 1})()")
    await g.js("PILOT.hold('KeyW',0)")
    # async renders: dt comes from real elapsed time, ~60ms each; 40 frames
    # covers the >2s auto-follow gate + yaw convergence
    for _ in range(40):
        await g.js("window.__render();1")
        await asyncio.sleep(0.06)
    print('RIDE', json.dumps(await T(g, CHK)), flush=True)
    await g.shot('g5_chase_drive')
    for nm, o in OFFS.items():
        js = """(()=>{
          const v=GH.player.state.vehicle,h=v.state.heading;
          const fx=Math.sin(h),fz=Math.cos(h),rx=Math.cos(h),rz=-Math.sin(h);
          const s=v.state,o=%s;
          GH.freeCam={p:[s.x-fx*o[0]+rx*o[2],o[1],s.z-fz*o[0]+rz*o[2]],l:[s.x,0.75,s.z]};
          for(let i=0;i<6;i++)window.__render();
          return 1})()""" % json.dumps(o)
        await g.js(js)
        await asyncio.sleep(0.06)
        await g.shot(nm)
    await g.js("GH.freeCam=null;1")
    print('== probe5 done', flush=True)
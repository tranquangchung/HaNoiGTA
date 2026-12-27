# code49 jam + purple-wall proof. At (-418,491): mount, face 4 headings, hold S
# 4 s each — S must ALWAYS reverse (fix E: after 2 s stuck it shoves toward free
# space). Then dismount, stand 9 m east of the purple wall (-459,120..138) and
# shoot player-view + top so the new window bands / back door are visible.
# Env: Q=low|med. No trailing main call (play.py runs sc.run).
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from ghostdrive_test import SETUP

Q = os.environ.get('Q', 'low')

PRE = ("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};"
       "{const p=GH.addons.find(a=>a.id==='perf');try{p.setQuality('%s')}catch(e){};if('%s'==='low')GH.lowfx=true;1}" % (Q, Q))

# place the bike at (X,Z) nose=H, hold S (brake/reverse) 4 s, report displacement
JAM = """(()=>{const X=%f,Z=%f,H=%f;
  const s=GH.player.state;let v=s.vehicle&&s.vehicle.state;
  if(!v){PILOT.tapE();for(let i=0;i<12;i++)__step(1/60);v=s.vehicle&&s.vehicle.state}
  if(!v)return{err:'noveh'};
  v.x=X;v.z=Z;v.heading=H;v.vx=v.vz=v.speed=0;
  v.y=GH.city.groundY(X,Z)+.2;s.x=X;s.z=Z;s.health=100;s.dead=false;
  const ca=GH.addons.find(a=>a.id==='coords');if(ca&&ca.start)ca.start();
  let maxD=0,sp=0;
  PILOT.hold('ArrowDown',1);
  for(let i=0;i<240;i++){__step(1/60);s.health=100;
    const d=Math.hypot(v.x-X,v.z-Z);if(d>maxD)maxD=d;sp=Math.max(sp,Math.abs(v.speed))}
  PILOT.hold('ArrowDown',0);v.vx=v.vz=v.speed=0;
  return{x:+v.x.toFixed(2),z:+v.z.toFixed(2),maxD:+maxD.toFixed(2),sp:+sp.toFixed(2),
    verdict:(maxD>1&&sp>0.5)?'PASS':'JAM'}})()"""

# place the bike at (X,Z) nose=0 without driving, snap camera (before-shot)
PLACE = """(()=>{const X=%f,Z=%f;
  const s=GH.player.state;let v=s.vehicle&&s.vehicle.state;
  if(!v){PILOT.tapE();for(let i=0;i<12;i++)__step(1/60);v=s.vehicle&&s.vehicle.state}
  if(!v)return{err:'noveh'};
  v.x=X;v.z=Z;v.heading=0;v.vx=v.vz=v.speed=0;v.y=GH.city.groundY(X,Z)+.2;
  s.x=X;s.z=Z;s.health=100;s.dead=false;
  GH.player.camera.snap=true;for(let i=0;i<6;i++)__step(1/60);return{x:v.x,z:v.z}})()"""

# dismount, stand at (PX,PZ) facing heading H, snap camera
STAND = """(()=>{const PX=%f,PZ=%f,H=%f;
  const s=GH.player.state;
  if(s.vehicle){PILOT.tapE();for(let i=0;i<14;i++)__step(1/60)}
  s.x=PX;s.z=PZ;s.heading=H;s.health=100;s.dead=false;
  GH.player.camera.snap=true;
  for(let i=0;i<8;i++)__step(1/60);
  return{x:s.x,z:s.z,veh:!!s.vehicle}})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    print(await g.js(SETUP))          # traffic frozen, heat capped (mount handled by JAM)
    X, Z = -418, 491
    print('PLACE', await g.js(PLACE % (X, Z)))
    # q49: the boom camera clips inside the bike right after a teleport —
    # shoot from a fixed outside camera instead (same trick as wall_top)
    await g.js("(()=>{const c=GH.camera;c.position.set(%f,7,%f);c.lookAt(%f,1.2,%f);GH.renderer.render(GH.scene,c);return 1})()" % (X + 10, Z + 10, X, Z))
    await g.shot('q49_jam_start')
    fails = 0
    for H in [0, math.pi / 2, math.pi, -math.pi / 2]:
        r = await g.js(JAM % (X, Z, H))
        ok = isinstance(r, dict) and r.get('verdict') == 'PASS'
        if not ok: fails += 1
        print('JAM %s heading %.2f -> %s' % (X, Z, H), r, flush=True)
    # q49: fixed outside camera aimed at wherever the bike ended up
    await g.js("(()=>{const v=GH.player.state.vehicle.state;const c=GH.camera;c.position.set(v.x+10,7,v.z+10);c.lookAt(v.x,1.2,v.z);GH.renderer.render(GH.scene,c);return 1})()")
    await g.shot('q49_jam_end')
    print('== jam (-418,491): %d/4 headings FAIL' % fails)
    # purple wall: stand 9 m east of x=-459, wall spans z 120..138, face -x
    r = await g.js(STAND % (-450, 129, -math.pi / 2))
    print('STAND', r)
    await g.js("(()=>{const c=GH.player.camera;c.yaw=-Math.PI/2;c.snap=true;for(let i=0;i<4;i++)window.__frame(performance.now());return 1})()")
    await g.shot('q49_wall_pv')
    await g.js("(()=>{const c=GH.camera;c.position.set(-430,55,129);c.lookAt(-459,4,129);GH.renderer.render(GH.scene,c);return 1})()")
    await g.shot('q49_wall_top')
    print('== q49_jam done Q=%s' % Q)
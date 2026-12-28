# cot_test.py — BUG_015701 task 4: drive a REAL car at 12 m/s through each
# reported corner (the three "tree in the road" spots — actually corner power
# poles + street-name plates) in all 4 directions; nothing may be hit.
# Hit detection: per-frame speed loss > 1.5 m/s (crash multiplies v by .82),
# lateral drift from the straight line > 1.0 m, min distance to any pole point
# (GH.city.polePts) < 1.2 m. Shots: top-down + driver view per corner.
# Run: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/cot_test.py
import os, sys, asyncio, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};window.__steps=n=>{for(let i=0;i<n;i++)__step(1/60)};1"

# reported spots -> nearest junction (OQX[i]=320+62i, OQZ[j]=-60-62j; j=2 -> z=-184)
CORNERS = [(692, -184, '701,-180'), (506, -184, '512,-179'), (320, -184, '325,-177')]
# heading H means travel dir (sin H, cos H): E=+x, W=-x, S=-z, N=+z
DIRS = [('E', math.pi / 2), ('W', -math.pi / 2), ('S', math.pi), ('N', 0)]

DRIVE = """(()=>{
window.__drive=(X,Z,H,secs)=>{
  const s=GH.player.state, v=s.vehicle && s.vehicle.state;
  if(!v) return {err:'no vehicle'};
  v.x=X; v.z=Z; v.heading=H; v.vx=Math.sin(H)*12; v.vz=Math.cos(H)*12; v.speed=12;
  const dx=Math.sin(H), dz=Math.cos(H);
  const poles=(GH.city.polePts||[]).filter(p=>Math.hypot(p.x-X,p.z-Z)<45);
  let maxLat=0, maxProg=0, drop=0, minPole=1e9, minPoleAt=null, prevSp=12, hitAt=null, hitKind0=null;
  const n=Math.round(secs*60);
  for(let i=0;i<n;i++){
    __step(1/60);
    const px=v.x-X, pz=v.z-Z;
    const prog=px*dx+pz*dz, lat=Math.abs(px*dz-pz*dx);
    if(prog>maxProg)maxProg=prog;
    if(lat>maxLat)maxLat=lat;
    const sp=Math.hypot(v.vx,v.vz);
    if(prevSp-sp>1.5){ drop=Math.max(drop, prevSp-sp);
      if(!hitAt){   // classify at the drop frame: traffic keeps moving afterwards
        hitAt=[+v.x.toFixed(1),+v.z.toFixed(1)];
        let best=1e9, bk=null, bent=null;
        for(const key of ['cars','scooters','buses','cyclos'])
          for(const c of ((GH.traffic||{})[key]||[])){const d=Math.hypot(c.x-v.x,c.z-v.z); if(d<best){best=d;bk=key;bent=c}}
        for(const p of ((GH.traffic||{}).peds||[])){const d=Math.hypot(p.x-v.x,p.z-v.z); if(d<best){best=d;bk='ped'}}
        const cols=(GH.city.colliders.query(v.x,v.z,3.5)||[]).filter(b=>b.miny===undefined||b.miny<2.0);
        // v._hitInfo: the STATIC-collision record of this very frame (32_vehicles
        // resets speed=0 each frame, collideCircle fills the worst hit). speed>0
        // means a real box contact; speed==0 means the drop came from the
        // vehicle-vs-vehicle bounce in 25_traffic.js (ambient AI traffic).
        const hi=v._hitInfo||{};
        hitKind0={near:bk, dist:+best.toFixed(2), staticCols:cols.length,
                  nearInfo:(bent?{kind:bent.kind,cur:+(bent.cur===undefined?-1:bent.cur).toFixed(2)}:null),
                  crash:(hi.speed>0?{kind:hi.kind,sp:+hi.speed.toFixed(2),
                    box:hi.box?[hi.box.id,+hi.box.minx.toFixed(1),+hi.box.minz.toFixed(1),+hi.box.maxx.toFixed(1),+hi.box.maxz.toFixed(1)]:null}:null),
                  boxes:cols.slice(0,4).map(b=>[b.id,+b.minx.toFixed(1),+b.minz.toFixed(1),+b.maxx.toFixed(1),+b.maxz.toFixed(1)])};
      } }  // crash frames multiply v by .82
    prevSp=sp;
    for(const p of poles){const d=Math.hypot(p.x-v.x,p.z-v.z);
      if(d<minPole){minPole=d;minPoleAt=[+v.x.toFixed(1),+v.z.toFixed(1)]}}
  }
  return {maxLat:+maxLat.toFixed(2), maxProg:+maxProg.toFixed(1), endSp:+prevSp.toFixed(1),
          drop:+drop.toFixed(2), minPole:+minPole.toFixed(2), minPoleAt, hitAt, hitKind:hitKind0};
};
window.__park=(X,Z,H)=>{const v=GH.player.state.vehicle.state;
  v.x=X;v.z=Z;v.heading=H;v.vx=Math.sin(H)*12;v.vz=Math.cos(H)*12;v.speed=12;
  for(let i=0;i<5;i++){__step(1/60);__frame(performance.now())}return 1};
return 'ok';})()
"""

R = []
FROZEN = [False]  # rAF freeze for the shot phase (see the shot block)
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:560]), flush=True)

def cam(x, y, z, lx, ly, lz):
    return ("(()=>{const c=GH.camera;c.position.set(%s,%s,%s);c.lookAt(%s,%s,%s);"
            "c.updateMatrixWorld(true);GH.renderer.render(GH.scene,GH.camera);return 1})()" % (x, y, z, lx, ly, lz))

async def run(g):
    print('cot: loading...', flush=True)
    await patched(g, os.environ['GAME'])
    print('cot: pre...', flush=True)
    await g.js(PRE)
    print('cot: mounting...', flush=True)
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);__steps(10)}return 1})()")
    for _ in range(6):
        if await g.js("!GH.player.state.onFoot&&!!GH.player.state.vehicle"): break
        await g.js("PILOT.mount();__steps(30);1")
    ck('len xe thuc te (khong bo)', await g.js("!GH.player.state.onFoot&&!!GH.player.state.vehicle"))
    await g.js(DRIVE)
    # warm-up: the frame right after mounting can still snap the car back to its
    # parked state - one short drive absorbs that before the measured runs
    print('warm-up', await g.js("JSON.stringify(__drive(670,-184,1.5707963,0.3))"), flush=True)
    for (cx, cz, spot) in CORNERS:
        for (dn, H) in DIRS:
            # start 22 m before the corner, coast 3.5 s (~32 m at 12 m/s minus drag)
            sx, sz = cx - math.sin(H) * 22, cz - math.cos(H) * 22
            if cx == 320 and dn == 'E':
                # node (320,-184) is the WEST END of the row street: no road
                # exists west of it (the only westbound ribbon is the diagonal
                # to (212.7,-144.6)), so a 22 m start sits off-road where a
                # legally-placed roadside tree stands (dressing prop, >=1.3 m
                # off the asphalt - not a bug). Start AT the corner and drive
                # the row street east instead: same checks, all on-road.
                sx, sz = cx, cz
            d = None
            for attempt in range(6):
                print('drive %s %s %s try%d ...' % (spot, (cx, cz), dn, attempt), flush=True)
                if attempt:
                    # let the ambient stream move on between attempts - a retry
                    # fired immediately sees the same jam at the start box
                    await g.js("__steps(60);1")
                r = await g.js("JSON.stringify(__drive(%f,%f,%f,3.5))" % (sx, sz, H))
                if r is None or str(r).startswith('JSERR'):
                    d = {'err': r}; break
                d = json.loads(r)
                hk = d.get('hitKind') or {}
                # Ambient = no STATIC box contact on the drop frame (crash null):
                # the speed loss came from the AI-traffic bounce (25_traffic.js)
                # or a ped, which happens pre-fix too. Retry those. A real box
                # hit (crash != null) is a geometry bug - keep it, never retry.
                ambient = d['drop'] > 0 and hk.get('crash') is None
                if not ambient: break
                print('  ambient hit (%s @%.1fm, no static contact) - retry' % (hk.get('near'), hk.get('dist') or -1), flush=True)
            ok = ('err' not in d and d['maxLat'] < 1.0 and d['maxProg'] > 30
                  and d['drop'] < 1.5 and d['minPole'] > 1.2)
            ck('tu %s vuong %s huong %s khong dam gi' % (spot, (cx, cz), dn), ok, d)
        # top-down + driver shot at this corner (park 14 m south, heading N).
        # Freeze rAF for the shots: with __run===false main.js's loop() still
        # calls frame() on every real rAF tick (main.js:974), which re-aims the
        # chase camera and re-renders over the top view before
        # Page.captureScreenshot lands (lost that race once at 692 -> a chase
        # view ended up in cot_692_top). Manual __step/__frame still render.
        if not FROZEN[0]:
            await g.js("window.__raf0=window.requestAnimationFrame;window.requestAnimationFrame=function(){return 0};1")
            FROZEN[0] = True
            await asyncio.sleep(0.1)  # let any rAF callback pending at freeze fire
        r = await g.js(cam(cx, 70, cz + 14, cx, 0, cz))
        if str(r).startswith('JSERR'): print('  cam err', str(r)[:120], flush=True)
        await asyncio.sleep(0.3)
        await g.shot('cot_%d_top' % cx)
        r = await g.js("window.__park(%f,%f,%f)" % (cx, cz + 14, 0))
        if str(r).startswith('JSERR'): print('  park err', str(r)[:120], flush=True)
        await asyncio.sleep(0.3)
        await g.shot('cot_%d_drv' % cx)
    if FROZEN[0]:
        await g.js("if(window.__raf0)window.requestAnimationFrame=window.__raf0;1")
    npass = sum(1 for _, ok in R if ok)
    print('== cot: %d/%d PASS' % (npass, len(R)), flush=True)
    if npass < len(R): print('== cot: FAIL', flush=True)
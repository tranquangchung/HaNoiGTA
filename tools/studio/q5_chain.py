# Q5.md item 4 (1m5 Năm khách một giờ), HUD half. The autopilot trace
# (mission.py MID=ch1m5, /tmp/q5_1m5_b1) showed the chain stuck on cuốc 1/5 for
# 476 s: the motion-sick passenger (slowCap 9 m/s) was kicked out mid-leg because
# the autopilot drove at 13 m/s — fixed in pilot.js policy taxi_chain5 (proved with
# mission.py, not this probe). The GAME-side defect this probe pins: the pickup /
# drop / tea gates all require s < 9, and rolling through the zone faster did
# NOTHING silently — item 4: "Đứng ở đích mà không trả được khách thì HUD phải
# nói vì sao". Fix: rate-limited chainNag toast in story.js updChain.
# Assertions:
#   A: parked in the pickup zone at 12 m/s -> stage stays 'pickup' + reason toast
#      (BEFORE: no toast, silent).
#   B: slow to 0 -> pickup succeeds (stage 'drop').
#   C: parked in the drop zone at 12 m/s -> stage stays 'drop' + reason toast
#      (BEFORE: silent — the exact "standing at the destination" complaint).
#   D: slow to 0 -> drop succeeds, chain advances to idx 1.
# Run: OUT=/tmp/q5c SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q5_chain.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else ''))
HOOK = ("(()=>{window.__toasts=[];const h=GH.hud,o=h.toast.bind(h);"
        "h.toast=function(vi,en,c){window.__toasts.push(String(vi).slice(0,90));return o(vi,en,c);};return 'hooked';})()")
# Hold the car at (x,z) at speed S for N frames, then report mission state.
# Speed MUST go in through heading+vx/vz: 32_vehicles.js update() (:230)
# re-derives st.speed = hypot(vx,vz) every frame, so writing st.speed alone is
# wiped to 0 before the story addon reads it (first BEFORE run proved it).
# Rolling drag (0.18/s, :211) keeps 12 m/s at 11.96 across one frame.
PLACE = ("(()=>{window.__place=(x,z,S,N)=>{const v=GH.player.state.vehicle,p=GH.player.state;"
         "for(let k=0;k<N;k++){const dx=x-v.state.x,dz=z-v.state.z;"
         "const h=(dx*dx+dz*dz>0.04)?Math.atan2(dx,dz):v.state.heading;"
         "v.state.x=x;v.state.z=z;v.state.heading=h;"
         "v.state.vx=Math.sin(h)*S;v.state.vz=Math.cos(h)*S;v.state.speed=S;"
         "p.x=x;p.z=z;p.speed=S;window.__step(1/60);}"
         "const c=window.__cur();return JSON.stringify({stage:c.st.stage,idx:c.st.idx,"
         "over:+(c.st.over||0).toFixed(2),spd:+v.state.speed.toFixed(2)});};return 'ready';})()")
GETP = ("(()=>{const c=window.__cur();const f=n=>n.map(p=>({x:+p.x.toFixed(2),z:+p.z.toFixed(2)}));"
        "return JSON.stringify({stage:c.st.stage,idx:c.st.idx,pax:f(c.st.pax),drops:f(c.st.drops)});})()")
SCAN = ("(()=>{const i=GH.story.debug.info();return JSON.stringify({rec:window.__toasts,"
        "phase:i.phase,cur:i.cur});})()")
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
async def run(g):
    await patched(g, os.environ['GAME'])
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    print('HOOK', await g.js(HOOK))
    print('PLACE', await g.js(PLACE))
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    ok = await g.js("GH.story.debug.start('ch1m5')")
    ck('A0 ch1m5 started', ok is True, ok)
    mount = await J(g, ("(()=>{const p=GH.player.state,v=GH.startVehicle;if(!v)return '{}';"
                        "if(p.vehicle&&!p.onFoot)return JSON.stringify({inCar:true,already:true});"
                        "p.x=v.state.x;p.z=v.state.z;PILOT.tapE();"
                        "return JSON.stringify({inCar:!!(p.vehicle&&!p.onFoot)});})()"), 'MOUNT') or {}
    ck('A0b player is in the car', mount.get('inCar') is True, mount)
    geo = await J(g, GETP, 'GEO') or {}
    pax0, drop0 = geo['pax'][0], geo['drops'][0]
    r = await J(g, "window.__place(%s,%s,12,10)" % (pax0['x'], pax0['z']), 'A') or {}
    sc = await J(g, SCAN, 'SCANA') or {}
    nagA = [t for t in sc['rec'] if 'chưa đón được khách' in t]
    pickA = [t for t in sc['rec'] if 'Đón Cô gái say xe' in t]
    ck('A fast pass over pickup zone does not pick up', r.get('stage') == 'pickup' and not pickA, r)
    ck('A HUD says why the passenger cannot board (too fast)', bool(nagA), {'nag': nagA[:1]})
    await snap(g, 'q5_chain_pick_' + sz)
    r = await J(g, "window.__place(%s,%s,0,10)" % (pax0['x'], pax0['z']), 'B') or {}
    sc = await J(g, SCAN, 'SCANB') or {}
    pickB = [t for t in sc['rec'] if 'Đón Cô gái say xe' in t]
    ck('B slowing down picks the passenger up', r.get('stage') == 'drop' and bool(pickB), {'st': r, 't': pickB[:1]})
    r = await J(g, "window.__place(%s,%s,12,10)" % (drop0['x'], drop0['z']), 'C') or {}
    sc = await J(g, SCAN, 'SCANC') or {}
    nagC = [t for t in sc['rec'] if 'chưa trả được khách' in t]
    doneC = [t for t in sc['rec'] if 'Xong cuốc' in t]
    ck('C fast pass over the drop zone does not drop off', r.get('stage') == 'drop' and not doneC, r)
    ck('C HUD says why the passenger cannot get off (too fast)', bool(nagC), {'nag': nagC[:1]})
    await snap(g, 'q5_chain_drop_' + sz)
    r = await J(g, "window.__place(%s,%s,0,10)" % (drop0['x'], drop0['z']), 'D') or {}
    sc = await J(g, SCAN, 'SCAND') or {}
    doneD = [t for t in sc['rec'] if 'Xong cuốc 1/5' in t]
    ck('D slowing down completes the ride, chain advances', r.get('idx', 0) >= 1 and bool(doneD), {'st': r, 't': doneD[:1]})
    print('q5_chain done')
# LOI #45 proof: the edge marker (#st-arrow, story.js arrowTick) clamps the
# giver direction to a screen-edge rectangle with margin m=72 and no knowledge
# of the top-left HUD chip column (.sh-tl: NGÀY / NÓNG / MÁU… — 50_hud.js).
# When the giver projects into the top-left quadrant the clamped marker lands
# ON the chips (R23 @1fc7561a shots ch6m28/ch10m50: arrow + "70m" over the NÓNG
# row). Desired: the marker stays readable (nudged off the column along the
# clamped edge, direction info preserved), never on top of the chips.
# Three poses, each set + stepped + measured in ONE synchronous js task (no
# rAF interleave, load-independent per qa-probe-load-resistance):
#   L  giver left-front so the clamp lands on the LEFT edge inside the column
#      band (th=-1.1 -> Y~111 at 1280x800)          pre-fix: overlap, post: 0
#   T  giver front-left-up so the clamp lands on the TOP edge over the column
#      (th=-1.0 -> X~130)                           pre-fix: overlap, post: 0
#   C  giver behind (th=pi -> bottom edge): control, never overlaps either
# Every case must keep the marker VISIBLE (display block, "60m") — the fix
# nudges, it does not hide.
# Run: OUT=/tmp/q45 SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q45_arrow.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else ''))
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
# park the player so the giver sits at world offset (F,R) in camera frame with
# yaw=0, tick the story addon once, and measure marker bbox vs the chip column
POSE = ("(th)=>{const g=GH.story.debug.info().giverPos;if(!g)return JSON.stringify(null);"
        "const yaw=0,R=60*Math.sin(th),F=60*Math.cos(th);"
        "const fx=Math.sin(yaw),fz=Math.cos(yaw),rx=-Math.cos(yaw),rz=Math.sin(yaw);"
        "const ox=F*fx+R*rx,oz=F*fz+R*rz;"
        "const v=GH.player.state.vehicle,px=g.x-ox,pz=g.z-oz;"
        "if(v){v.state.x=px;v.state.z=pz;v.state.speed=0;v.state.vx=v.state.vz=0;}"
        "GH.player.state.x=px;GH.player.state.z=pz;"
        "const cam=GH.player.camera;if(cam)cam.yaw=yaw;"
        "const st=GH.addons.find(a=>a.id==='story');st.frame(0.01);"
        "const a=document.getElementById('st-arrow');"
        "if(!a||a.style.display==='none')return JSON.stringify({disp:'none'});"
        "const ra=a.querySelector('#st-a-g').getBoundingClientRect(),"
        "rt=a.querySelector('#st-a-t').getBoundingClientRect(),"
        "rc=document.querySelector('.sh-tl').getBoundingClientRect();"
        "const x0=Math.min(ra.left,rt.left),x1=Math.max(ra.right,rt.right);"
        "const y0=Math.min(ra.top,rt.top),y1=Math.max(ra.bottom,rt.bottom);"
        "const ix=Math.max(0,Math.min(x1,rc.right)-Math.max(x0,rc.left));"
        "const iy=Math.max(0,Math.min(y1,rc.bottom)-Math.max(y0,rc.top));"
        "return JSON.stringify({ov:Math.round(ix*iy),disp:a.style.display,"
        "txt:a.querySelector('#st-a-t').textContent,"
        "X:Math.round((x0+x1)/2),Y:Math.round((y0+y1)/2),"
        "col:[Math.round(rc.left),Math.round(rc.top),Math.round(rc.right),Math.round(rc.bottom)]});}")
async def run(g):
    await patched(g, os.environ['GAME'])
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1280,800').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:['ch1m1']}); void 0")
    await g.js("for(let k=0;k<10;k++)__step(1/60); void 0")
    gi = await J(g, "JSON.stringify(GH.story.debug.info())", 'INFO')
    gp = (gi or {}).get('giverPos')
    ck('A giver placed, mission idle (arrow eligible)', bool(gp) and (gi or {}).get('phase') == 'idle',
       {'phase': (gi or {}).get('phase'), 'giver': (gi or {}).get('giver')})
    if not gp: return
    for tag, th, edge in (('L', -1.1, 'left edge in column band'),
                          ('T', -1.0, 'top edge over column'),
                          ('C', 3.14159, 'bottom edge control')):
        s = await J(g, POSE.replace('(th)=>', '(()=>{const th=%f;' % th) + ';})()', tag)
        print(tag, 'sample:', s)
        if not s:
            ck(tag + ' marker visible at pose', False, s); continue
        if tag == 'C':
            ck('C control: marker visible, no column overlap', s['ov'] == 0 and s['disp'] == 'block', s)
        else:
            ck(tag + ' no overlap with chip column (' + edge + ')', s['ov'] == 0, s)
            ck(tag + ' marker still visible with direction info', s['disp'] == 'block' and s['txt'] == '60m', s)
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    await snap(g, 'arrow_' + sz)
    print('q45_arrow done')
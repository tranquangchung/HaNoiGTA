# VIEC code97: chụp bản đồ lớn (M) trước/sau khi to icon — 1440x790 & 1280x660,
# mức xa nhất (zoom 1) và phóng vừa (~2.2x), khu phố cổ đông icon nhất, legend mở.
# TAG=before|after đặt tên ảnh. Chạy:
#   TAG=before OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/m97_shots.py
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

# dense Old Quarter POI at FIXED world coords (617, -471.35) — the exact spot
# the TAG=before run stood on (stall 599,-489.35 + 18,+18). Stall lists are
# randomised per session, so anchor on world coords, not on a stall.
POI = """(()=>{
  GH.player.teleport(617,-471.35,0);
  for(let i=0;i<20;i++)__step(1/60);
  return JSON.stringify({x:617,z:-471.35});})()"""

SETZ = """((n)=>{const ov=document.getElementById('sh-bigmap');
  for(let i=0;i<Math.abs(n);i++)window.dispatchEvent(new KeyboardEvent('keydown',{code:n>0?'Equal':'Minus'}));
  GH.hud.redraw();return 1;})("""

async def run(g):
    await patched(g, os.environ['GAME'])
    tag = os.environ.get('TAG', 'after')
    await g.js(PRE)
    poi = await g.js(POI)
    print('POI', poi, flush=True)
    zoom = 0   # current zoom presses from 1x
    # z1 = 1x (toàn town), z2 = ~2.2x (vừa), z3 = 5x (cực đại, clamp của setBigZoom)
    for (w, h, zname, target) in [(1440, 790, 'z1', 0), (1440, 790, 'z2', 3),
                                  (1440, 790, 'z3', 7),
                                  (1280, 660, 'z1', 0), (1280, 660, 'z2', 3),
                                  (1280, 660, 'z3', 7)]:
        await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h,
                     deviceScaleFactor=1, mobile=False)
        await asyncio.sleep(0.2)
        # mở map + legend trước (mở lại = reset zoom về 1x), rồi mới bấm phím zoom
        await g.js("(()=>{GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);"
                   "const hd=document.querySelector('#sh-legend .lg-h');"
                   "if(hd&&document.querySelector('#sh-legend .lg-r')===null)hd.click();"
                   "return 1;})()")
        zoom = 0
        if target:
            await g.js(SETZ + str(target) + ')')
            zoom = target
        await g.js("GH.hud.redraw();1")
        await asyncio.sleep(0.3)
        await g.shot('m97_%s_%dx%d_%s' % (tag, w, h, zname))
        st = await g.js("(()=>{const s=GH.hud.bigIconStats();"
                        "return JSON.stringify({in:s.in,drawn:s.drawn,merged:s.merged,"
                        "raw:s.raw,jitter:s.jitter,byKey:s.byKey});})()")
        print('shot m97_%s_%dx%d_%s (zoom presses=%d) stats=%s'
              % (tag, w, h, zname, zoom, st), flush=True)
        # perf probe (code97 l3): three.js draw calls once + big-map redraw ms
        dc = await g.js("""(async()=>{const r=GH.renderer;r.info.autoReset=false;
r.info.reset();r.render(GH.scene,GH.camera);const calls=r.info.render.calls;
r.info.autoReset=true;
const t0=performance.now();for(let i=0;i<5;i++)GH.hud.redraw();
return JSON.stringify({calls3d:calls,redrawMs:+((performance.now()-t0)/5).toFixed(2)});})()""")
        print('perf %s %dx%d %s %s' % (tag, w, h, zname, dc), flush=True)
    # minimap ở khu phố cổ (đối chiếu "bản đồ nhỏ không đổi")
    await g.js("(()=>{GH.hud.toggleBigMap(false);for(let i=0;i<6;i++)__step(1/60);GH.hud.redraw();return 1;})()")
    await asyncio.sleep(0.3)
    await g.shot('m97_%s_mini' % tag)
    print('done', tag, flush=True)
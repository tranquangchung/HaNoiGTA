# VIEC code97 l4 muc 1: hover lên một cluster icon đã merge phải hiện TÊN
# (disc đếm trắng đã bỏ — tên phải còn đọc được qua hover).
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/m97_l4_hover.py
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

POI = "GH.player.teleport(617,-471.35,0);for(let i=0;i<20;i++)__step(1/60);1"

SETZ = """((n)=>{for(let i=0;i<Math.abs(n);i++)window.dispatchEvent(new KeyboardEvent('keydown',{code:n>0?'Equal':'Minus'}));
  GH.hud.redraw();return 1;})("""

# pick a painted cluster (prefer a merged one), map canvas px -> client px,
# dispatch mousemove on the #sh-bigmap overlay, redraw so the tooltip paints.
HOVER = """(()=>{
  const cs = GH.hud.bigClusters();
  if (!cs.length) return 'noclusters';
  const c = cs.find(q => q.n > 1) || cs[0];
  const cv = document.getElementById('sh-bigcanvas');
  const rc = cv.getBoundingClientRect();
  const ov = document.getElementById('sh-bigmap');
  const cx = rc.left + c.x * rc.width / cv.width;
  const cy = rc.top + c.y * rc.height / cv.height;
  ov.dispatchEvent(new MouseEvent('mousemove', { clientX: cx, clientY: cy, bubbles: true }));
  GH.hud.redraw();
  return JSON.stringify({ key: c.key, n: c.n, x: Math.round(c.x), y: Math.round(c.y),
    hover: GH.hud.bigHoverPx() });
})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js(POI)
    await g.js("(()=>{GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);return 1;})()")
    await g.js(SETZ + '3)')
    await asyncio.sleep(0.3)
    r = await g.js(HOVER)
    print('hover', r, flush=True)
    await asyncio.sleep(0.3)
    await g.shot('m97_l4hover')
    print('done hover', flush=True)
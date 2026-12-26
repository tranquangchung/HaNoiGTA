# code53 VIEC #1: bản đồ lớn không được đè chữ lên chữ —
# 3 mức zoom (1x/2x/4x) × 4 vị trí × 3 cỡ màn hình (SIZE env).
# Đo bằng GH.hud.bigNameRects(): mọi cặp rect intersect > 1 px là fail.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")
SPOTS = [(-420, 120), (506, -60), (940, -160), (-620, 220)]

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    bad = []
    for zi, wz in [(1, 0), (2, 1), (4, 2)]:
        for si, (px, pz) in enumerate(SPOTS):
            r = await g.js(
                "(()=>{GH.player.teleport(%d,%d,0);"
                "GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);"
                "const bm=document.getElementById('sh-bigmap');"
                "for(let i=0;i<%d;i++)bm.dispatchEvent(new WheelEvent('wheel',{deltaY:-277,bubbles:true,cancelable:true}));"
                "for(let i=0;i<6;i++)__step(1/60);"
                "const rs=GH.hud.bigNameRects()||[];let ov=0,pair='';"
                "for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++){"
                "const a=rs[i],b=rs[j];"
                "const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]);"
                "if(w>1&&h>1){ov++;pair=a.join(',')+' x '+b.join(',');}}"
                "return JSON.stringify({z:%d,n:rs.length,ov,pair});})()" % (px, pz, wz, zi))
            try:
                d = json.loads(r)
            except ValueError:
                print('MAPNAME_RAW z=%d spot=%d: %r' % (zi, si, r))
                raise
            print('MAPNAME zoom=%d spot=%d names=%d overlaps=%d %s' % (d['z'], si, d['n'], d['ov'], d['pair']))
            if d['ov']: bad.append(d)
        await g.shot('mapname_z%d.jpg' % zi)
    # hover: giờ mở chỉ hiện khi trỏ vào dot (zoom 1) — kiểm tra không vỡ gì
    r = await g.js(
        "(()=>{GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);"
        "for(let i=0;i<4;i++)__step(1/60);"
        "const rc=document.getElementById('sh-bigcanvas').getBoundingClientRect();"
        "const ev=new MouseEvent('mousemove',{clientX:rc.left+rc.width/2,clientY:rc.top+rc.height/2,bubbles:true});"
        "document.getElementById('sh-bigmap').dispatchEvent(ev);"
        "for(let i=0;i<4;i++)__step(1/60);"
        "return JSON.stringify({names:GH.hud.bigNameRects().length});})()")
    print('MAPNAME_HOVER', r)
    print('MAPNAME_FAIL', len(bad))
    if bad: raise SystemExit('overlapping name pairs: %r' % bad)
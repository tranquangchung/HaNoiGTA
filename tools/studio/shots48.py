# VIEC code48: chụp ảnh cổng bệnh viện + nhà nghỉ từ hướng thấy toà nhà.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/shots48.py
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__T={
    steps(sec){const n=Math.round(sec*60);for(let i=0;i<n;i++)__step(1/60)},
    tp(x,z){const s=GH.player.state;for(let k=0;k<5;k++){GH.player.teleport(x,z,s.heading||0);this.steps(.3);
      if(Math.hypot(s.x-x,s.z-z)<3)return}
      console.log('TP_FAIL',x,z,Math.round(s.x),Math.round(s.z))},
    look(tx,tz){const s=GH.player.state;GH.player.camera.yaw=Math.atan2(tx-s.x,tz-s.z)},
  };
  return 'ok';})()"""

import json

async def js(g, expr):
    v = await g.js(expr)
    return json.loads(v) if isinstance(v, str) else v

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
    pos = await js(g, "(()=>{const l=GH.addons.find(a=>a.id==='life');const h=l.debug.hosp;"
                      "const s=GH.player.state;if(s.vehicle){try{GH.player.detachVehicle()}catch(e){}}"
                      "window.__T.tp(h.x-16,h.z-16);window.__T.look(h.x,h.z);window.__T.steps(.5);"
                      "return {h:h,at:[Math.round(s.x),Math.round(s.z)]}})()")
    print('hosp', pos, flush=True)
    await g.js("PILOT.frames(1)")
    await snap(g, 'hosp_view')
    # nhà nghỉ An Bình: dùng toạ độ đã snap thực tế, đứng 12m phía trước cửa
    pos = await js(g, "(()=>{const l=GH.addons.find(a=>a.id==='life');const n=l.debug.inns[0];const s=GH.player.state;"
                      "window.__T.tp(n.x+6,n.z-12);window.__T.look(n.x,n.z);window.__T.steps(.5);"
                      "return {n:n,at:[Math.round(s.x),Math.round(s.z)]}})()")
    print('inn', pos, flush=True)
    await g.js("PILOT.frames(1)")
    await snap(g, 'inn_view')
    print('shots48 done')

async def main(g):
    await run(g)

if __name__ == '__main__':
    asyncio.run(main)
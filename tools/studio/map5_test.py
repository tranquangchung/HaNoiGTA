# VIEC code50 #5: bản đồ lớn vẽ đủ đường/cầu (Ba Đình, Hùng Vương, cầu Long Biên);
# nhãn dưới minimap: ngoài 25 m không đường -> tên khu, đứng yên không nhảy.
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("(()=>{GH.player.teleport(-620,120,0); GH.hud.toggleBigMap(true); return 'ba';})()")
    await g.shot('map5_ba.jpg')
    await g.js("(()=>{GH.player.teleport(940,-160,0); GH.hud.toggleBigMap(false); GH.hud.toggleBigMap(true); return 'lb';})()")
    await g.shot('map5_lb.jpg')
    r = await g.js("""(()=>{
      GH.hud.toggleBigMap(false);
      const out={}, tag=document.getElementById('sn-tag'), s=GH.player.state;
      for(let i=0;i<40;i++)__step(1/60);        // cho story placeNearGiver chạy xong một lần
      GH.player.teleport(-620,220,0);            // trong khung Ba Đình, xa mọi đường >25 m
      for(let i=0;i<40;i++)__step(1/60);
      out.p1=[Math.round(s.x),Math.round(s.z)];
      out.off1=tag?tag.textContent:null;
      const sn=(GH.addons||[]).find(a=>a.id==='streetnames');
      out.snStreet=sn?sn.street:null;
      const R=GH.city.roads, nr=R.nearest(s.x,s.z);
      if(nr&&nr.edge){const a=R.nodes[nr.edge.a],b=R.nodes[nr.edge.b];
        const t=nr.t,px=a.x+(b.x-a.x)*t,pz=a.z+(b.z-a.z)*t;
        out.roadD=Math.round(Math.hypot(px-s.x,pz-s.z));}
      for(let i=0;i<40;i++)__step(1/60);      // đứng yên: nhãn phải nguyên
      out.off2=tag?tag.textContent:null;
      out.stable=out.off1===out.off2;
      GH.player.teleport(506,-60,0);             // trên phố cổ (Hàng Bông x Hàng Bè)
      for(let i=0;i<40;i++)__step(1/60);
      out.onRoad=tag?tag.textContent:null;
      return JSON.stringify(out);
    })()""")
    print('MAP5', r)
# heli5tron_test.py: a 5-star chase can still be escaped: ride into an alley, wait, the helicopter goes home, stars drop to 0
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    a = await T(g, """(()=>{GH.state.dayT=9/24;const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();const W=GH.wanted;let p=null;
      for(let r=0;r<400&&!p;r+=4)for(let k=0;k<24;k++){const x=506+Math.cos(k/24*6.283)*r,z=-200+Math.sin(k/24*6.283)*r;if(GH.pursuit.heliCovered(x,z)==='alley'&&!GH.city.colliders.query(x,z,1.2).some(b=>b.maxy>1&&x>b.minx-1&&x<b.maxx+1&&z>b.minz-1&&z<b.maxz+1)){p=[x,z];break}}
      GH.player.teleport(506,-120,0);__T.steps(20);GH.police.chaseGate=null;GH.police.heatCap=100;GH.police.setHeat(3);GH.pursuit.forceLevel=5;for(let i=0;i<8;i++){GH.police.setHeat(3);__T.steps(60);GH.player.state.health=100}
      const h0=!!GH.pursuit.heli;if(p)GH.player.teleport(p[0],p[1],0);
      GH.police.setHeat(3);for(const c of GH.police._chasers||[])c.x+=400;let t=0,gone=null;for(;t<150;t++){__T.steps(60);S.health=100;if(gone===null&&(!GH.pursuit.heli||GH.pursuit.heli.leaving))gone=t;if(GH.police.heat<=.001)break;if(t<3)GH.police.setHeat(3);if(t===2)GH.pursuit.forceLevel=null}
      return {alley:p,h0,t,gone,heat:GH.police.heat,busted:GH.police.bustedCount||0}})()""")
    print('TRON', a); ck('co truc thang luc dau, co ngo de tron', a and a['h0'] and a['alley'], a); ck('tron vao ngo thi thoat duoc trong 150 giay', a and a['heat'] <= .001 and a['t'] > 5 and not a['busted'], a)

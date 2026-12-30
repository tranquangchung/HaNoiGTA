# drink at a beer place, then ride past every breath-test post, at night and by day
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const st=n=>{for(let i=0;i<n;i++)__step(1/60)};st(60);const P=GH.player,L=GH.addons.find(a=>a&&a.id==='life'),D=L.debug||L;const o=[Object.keys(D).join(',').slice(0,400)];P.state.money=1e6;
      const cps=()=>D.checkpoints||L.checkpoints||[];
      const B=GH.addons.find(a=>a&&a.id==='biahoi');const post=()=>[GH.state.dayT,P.state.x|0];
      for(const [n,hh,tip,dr] of [['20h bia Ta Hien',20,0,3],['20h bia quan an',20,120,0],['20h tinh',20,0,0],['12h say',12,0,3]])for(const c of cps().slice(n[0]==='2'?0:2)){D.setHour(hh);for(let i=0;i<30;i++){__step(1/60);__render()}if(P.state.onFoot){}
        P.teleport(c.x+60,c.z+60);st(60);GH.police.clear&&GH.police.clear();B.debug.setDrunk(0);D.setBuff('tipsy',0);st(60*46);D.setHour(hh);__render();for(let i=0;i<20;i++){__step(1/60)}L.frame&&L.frame(1);__render();
        const m=P.state.money;B.debug.setDrunk(dr);if(tip)D.setBuff('tipsy',tip);const veh=!P.state.onFoot;P.teleport(c.x+3,c.z+3);st(90);const v=P.state.vehicle;o.push([n,c.id,cps().find(k=>k.id===c.id).active,'dang lai',veh,'tien',P.state.money-m,'bi xuong xe',P.state.onFoot,'sao',GH.police.stars,'chet',P.state.dead]);if(P.state.onFoot){PILOT.tap('KeyE');st(60)}}
      return JSON.stringify(o)})()"""))

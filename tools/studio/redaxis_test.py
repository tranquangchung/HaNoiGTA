# A rider is told off only for the light of the road they ride along
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    raw=await g.js("""(()=>{try{const s=GH.player.state,T=GH.traffic,st=n=>{for(let i=0;i<n;i++)__step(1/60)};let said=0;const o=GH.hud.toast;GH.hud.toast=function(v){if(/[Đđ]èn đỏ|đèn đỏ/.test(v))said++;return o.apply(this,arguments)};
      const N=GH.city.roads.nodes.filter(n=>n.x>450&&n.x<750&&n.z>-370&&n.z<-70&&T.lightsAt(n.x,n.z,12)),R={nga:N.length,oan:[],dung:0,lot:0,xanh:0,ss:0};
      let k=0;for(const n of N.slice(+'%s',+'%s'))for(const off of [-3,3,7,-7,10])for(const ax of [0,1]){k++;
        const ux=ax?0:1,uz=ax?1:0;GH.police.setHeat(0);s.health=100;if(!s.vehicle)return 'mat xe';
        const x0=n.x-ux*24+uz*off,z0=n.z-uz*24+ux*off;GH.player.teleport(x0,z0,ax?0:1.57);st(8);const v=s.vehicle.state;v.heading=ax?0:1.57;said=0;let first=null,at=null,seen=null;
        for(let i=0;i<360;i++){v.heading=ax?0:1.57;const h=v.heading;v.vx=Math.sin(h)*8;v.vz=Math.cos(h)*8;v.x=x0+ux*i*8/60;v.z=z0+uz*i*8/60;const d=(v.x-n.x)*ux+(v.z-n.z)*uz;if(first===null&&d>-10)first=T.lightsAt(n.x,n.z,12,ux,uz);__step(1/60);if(said&&!at)at=T.lightsAt(n.x,n.z,12,ux,uz);if(d>10)break}
        R.ss++;if(at&&first!=='red')R.oan.push([n.x|0,n.z|0,off,ax,first,at]);else if(at)R.dung++;else if(first==='red')R.lot++;else R.xanh++;st(20+(k%%5)*37)}
      R.soOan=R.oan.length;R.oan=R.oan.slice(0,12);return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()"""%(os.environ.get('A','0'),os.environ.get('B','3')))
    print('REDAXIS',raw)
    r=json.loads(raw) if str(raw).startswith('{') else None
    print('== redaxis: %s'%('PASS' if r and r['soOan']==0 and r['dung']>1 else 'FAIL'))

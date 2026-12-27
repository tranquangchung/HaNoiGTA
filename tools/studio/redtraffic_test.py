# Scooters, cars and the looping swarm stop at red: count who rides into a junction on red
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    raw=await g.js("""(()=>{try{const T=GH.traffic,N=GH.city.roads.nodes.filter(n=>n.x>430&&n.x<770&&n.z>-385&&n.z<-50&&T.lightsAt(n.x,n.z,12));
      const pool=T.scooters.concat(T.cars||[],T.buses||[],T.cyclos||[]),SW=(GH.crowd.debug&&GH.crowd.debug.swarm)||GH.crowd.swarm||[];
      const R={nga:N.length,xe:[0,0],vong:[0,0],dung:0};const track=(L,o)=>{for(const v of L){if(v.x<430||v.x>770||v.z>-50||v.z<-385)continue;const q=v._q||(v._q={x:v.x,z:v.z,n:-1});const ux=v.x-q.x,uz=v.z-q.z,l=Math.hypot(ux,uz);
          let at=-1;for(let i=0;i<N.length;i++)if(Math.abs(N[i].x-v.x)<5.5&&Math.abs(N[i].z-v.z)<5.5){at=i;break}
          if(at>=0&&at!==q.n&&l>.02){o[1]++;if(T.lightsAt(N[at].x,N[at].z,12,ux/l,uz/l)==='red')o[0]++}
          q.n=at;q.x=v.x;q.z=v.z}};
      for(let i=0;i<300;i++)__step(1/60);track(pool,[0,0]);track(SW,[0,0]);
      let low=0,c=0;for(let i=0;i<60*45;i++){__step(1/60);if(i%6===0){track(pool,R.xe);track(SW,R.vong)}if(i%300===0){low+=SW.filter(b=>b.cur===0).length;c+=SW.length}}
      R.dung=+(low/c).toFixed(2);return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('REDTRAFFIC',raw); r=json.loads(raw) if str(raw).startswith('{') else None
    print('== redtraffic: %s'%('PASS' if r and r['xe'][1]>25 and r['xe'][0]<=.05*r['xe'][1] and r['vong'][1]>25 and r['vong'][0]<=.05*r['vong'][1] else 'FAIL'))

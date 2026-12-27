# 4 stars bring patrol cars, 5 stars the helicopter; both outrun the player, both can be
# shaken off by breaking the line of sight. PART=levels | ride | story
import sys,os
sys.path.insert(0,os.path.join(os.getcwd(),'tools/studio'))
from lib import *
P=os.environ.get('PART','levels')
async def run(g):
    await g.js("window.__run=false;1"); await patched(g, os.environ['GAME']); bad=[]
    def ok(n,c,x=''): print(('PASS ' if c else 'FAIL ')+n,x); c or bad.append(n)
    await g.js("window.__run=false;ghStart();localStorage.setItem('hn_c46_gaptut','1');while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.4)};1")
    await g.js("window.__free=%s;1"%('false' if P=='story' else 'true'))
    await g.js("""(()=>{window.W=GH.addons.find(a=>a.id==='wanted');window.P=GH.police;window.S=GH.player.state;window.PU=GH.pursuit;S.money=500000;if(''!=='story'){Object.defineProperty(P,'heatCap',{get:()=>3,set(){}});Object.defineProperty(P,'chaseGate',{get:()=>null,set(){}})}window.T=[];const h=GH.hud,o=h.toast;h.toast=function(a){T.push(String(a));return o.apply(this,arguments)};
      window.R=GH.city.roads;window.cur=R.nodes.indexOf(R.nearest(S.x,S.z).node);window.prv=-1;window.nxt=-1;window.go=(v,dt)=>{ // follow the streets at speed v
        if(!R.nodes[cur])return;let m=v*dt;if(nxt<0){const c=R.edges.filter(e=>e.a===cur||e.b===cur).map(e=>e.a===cur?e.b:e.a),f=c.filter(i=>i!==prv&&Math.abs(R.nodes[i].x)<900&&Math.abs(R.nodes[i].z)<900);const q=f.length?f:c;nxt=q[Math.floor(Math.random()*q.length)]}
        if(!window.gp||Math.hypot(gp.x-S.x,gp.z-S.z)>25){gp={x:S.x,z:S.z};cur=R.nodes.indexOf(R.nearest(S.x,S.z).node);nxt=cur}const n=R.nodes[nxt],vs=S.vehicle&&S.vehicle.state,dx=n.x-gp.x,dz=n.z-gp.z,d=Math.hypot(dx,dz);if(d<m+.5){prv=cur;cur=nxt;nxt=-1;return}gp.x+=dx/d*m;gp.z+=dz/d*m;S.x=gp.x;S.z=gp.z;window.gone=(window.gone||0)+m;S.heading=Math.atan2(dx,dz);if(vs){vs.x=S.x;vs.z=S.z;vs.heading=S.heading;vs.speed=v}S.speed=v}})();1""")
    N="const ch=P._chasers.filter(c=>c.mode==='run'),cars=ch.filter(c=>c.car).length;"
    if P=='story':
        r=await g.js("(()=>{GH.story.debug.start('ch3m12');for(let i=0;i<20;i++){PILOT.tap('Enter');PILOT.frames(.4)}P.heatCap=3;W.forceSeen=true;let car=0,h=0;for(let i=0;i<4500;i++){S.health=100;if(P.stars<3)P.setHeat(3);__step(1/60);car+=P._chasers.some(c=>c.car)?1:0;h+=PU.heli?1:0}return JSON.stringify({car,h,l:PU.level})})()"); d=json.loads(r); ok('missions: no cars, no helicopter',d['car']==0 and d['h']==0,r)
    else:
        for L in (4,5):
            r=await g.js("(()=>{P.setHeat(3);W.forceSeen=true;let vm=0,md=9,mb=0,hel=0,mc=0;const free=()=>{P.setHeat(3)};let k=0;for(let i=0;i<7000&&k<900;i++){S.health=100;go(21,1/60);__step(1/60);if(P.stars<3)P.setHeat(3);if(PU.level>=%d){k++;"%L+N+"mc=Math.max(mc,cars);mb=Math.max(mb,ch.length-cars);hel+=PU.heli?1:0;for(const c of ch){vm=Math.max(vm,c.speed);if(c.car)md=Math.min(md,Math.hypot(c.x-S.x,c.z-S.z))}}}const c=P._chasers.find(c=>c.car&&c.mode==='run');if(c){GH.freeCam={p:[c.x+Math.sin(c.heading)*7,7,c.z+Math.cos(c.heading)*7],l:[c.x,.8,c.z]}}__render();__render();return JSON.stringify({lvl:PU.level,cars:mc,bikes:mb,heli:hel>60,vmax:+vm.toFixed(1),closest:+md.toFixed(1),busts:P.bustedCount})})()"); d=json.loads(r); await asyncio.sleep(.3); await g.shot('l%d'%L); await g.js("GH.freeCam=null;1")
            ok('%d stars'%L,d['cars']==L-3 and d['bikes']>=2 and d['heli']==(L==5) and d['vmax']>22.5 and d['closest']>1.9,r)
            if P=='ride':
                r=await g.js("(()=>{W.forceSeen=null;const g0=window.gone||0,b=P.bustedCount;let t=0;for(;t<10800&&P.heat>0.001&&P.bustedCount===b;t++){S.health=100;go(22,1/60);__step(1/60)}return JSON.stringify({sec:Math.round(t/60),caught:P.bustedCount>b,metres:Math.round(gone-g0)})})()"); print('RIDE straight on, real sight',L,r)
            else:
                r=await g.js("(()=>{W.forceSeen=false;for(let i=0;i<5;i++)__step(1/60);const b=P.bustedCount;let t=0;S.x+=0;P._chasers.forEach(c=>{c.x+=90});for(;t<9000&&P.heat>0.001&&P.bustedCount===b;t++){S.health=100;go(20,1/60);__step(1/60)}return JSON.stringify({sec:Math.round(t/60),caught:P.bustedCount>b,left:P._chasers.filter(c=>c.mode==='run').length})})()"); d=json.loads(r); ok('%d stars can be shaken off out of sight'%L,not d['caught'] and (28 if L==4 else 45)<=d['sec']<=90,r)
            await g.js("(()=>{P.clear();for(let i=0;i<120;i++)__step(1/60)})();1")
    print('== tier:', 'PASS' if not bad else 'FAIL '+str(bad))

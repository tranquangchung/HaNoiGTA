# 5 stars: the stars lock, driving away at full speed never clears them, the arrest
# always comes and ends at the hospital. Story missions keep their own rules.
import sys,os
sys.path.insert(0,os.path.join(os.getcwd(),'tools/studio'))
from lib import *
P=os.environ.get('PART','drive')
async def run(g):
    await g.js("window.__run=false;1"); await patched(g, os.environ['GAME']); bad=[]
    def ok(n,c,x=''): print(('PASS ' if c else 'FAIL ')+n,x); c or bad.append(n)
    await g.js("window.__run=false;ghStart();localStorage.setItem('hn_c46_gaptut','1');while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.4)};1")
    await g.js("window.__free=%s;1"%('false' if P=='story' else 'true'))
    await g.js("""(()=>{window.W=GH.addons.find(a=>a.id==='wanted');window.P=GH.police;window.S=GH.player.state;window.PU=GH.pursuit;S.money=500000;if(''!=='story'){Object.defineProperty(P,'heatCap',{get:()=>3,set(){}});Object.defineProperty(P,'chaseGate',{get:()=>null,set(){}})}window.T=[];const h=GH.hud,o=h.toast;h.toast=function(a){T.push(String(a));return o.apply(this,arguments)};
      window.R=GH.city.roads;window.cur=R.nodes.indexOf(R.nearest(S.x,S.z).node);window.prv=-1;window.nxt=-1;window.go=(v,dt)=>{ // follow the streets at speed v
        if(!R.nodes[cur])return;let m=v*dt;if(nxt<0){const c=R.edges.filter(e=>e.a===cur||e.b===cur).map(e=>e.a===cur?e.b:e.a),f=c.filter(i=>i!==prv&&Math.abs(R.nodes[i].x)<900&&Math.abs(R.nodes[i].z)<900);const q=f.length?f:c;nxt=q[Math.floor(Math.random()*q.length)]}
        const n=R.nodes[nxt],vs=S.vehicle&&S.vehicle.state,dx=n.x-S.x,dz=n.z-S.z,d=Math.hypot(dx,dz);if(d<m+.5){prv=cur;cur=nxt;nxt=-1;return}S.x+=dx/d*m;S.z+=dz/d*m;S.heading=Math.atan2(dx,dz);if(vs){vs.x=S.x;vs.z=S.z;vs.heading=S.heading;vs.speed=v}S.speed=v}})();1""")
    if P=='story':
        r=await g.js("(()=>{GH.story.debug.start('ch3m12');for(let i=0;i<20;i++){PILOT.tap('Enter');PILOT.frames(.4)}P.heatCap=3;W.forceSeen=true;let mx=0,act=0;for(let i=0;i<5400;i++){S.health=100;if(P.stars<3)P.setHeat(3);__step(1/60);if(P.maxed)mx++;if(GH.story.isActive())act++}return JSON.stringify({mx,act})})()"); d=json.loads(r); ok('no 5-star lock in a mission',d['mx']==0 and d['act']>1000,r)
    else:
        r=await g.js("(()=>{P.setHeat(3);W.forceSeen=true;let l=[];for(let i=0;i<4500&&!P.maxed;i++){S.health=100;S.vy=0;go(18,1/60);__step(1/60);if(P.stars<3)P.setHeat(3);if(l[l.length-1]!==PU.level)l.push(PU.level)}W.forceSeen=null;return JSON.stringify({l,max:P.maxed,t:T.filter(x=>/TRUY/.test(x))})})()"); d=json.loads(r); ok('reaches 5 stars',d['max'],r); await g.js("__render();1"); await g.shot('s5')
        v={'drive':22,'hide':0,'slow':8}[P]
        if P=='hide': await g.js("(()=>{const lb=GH.city.pois&&GH.city.pois.longBien;const v=S.vehicle&&S.vehicle.state;S.x=%s;S.z=%s;if(v){v.x=S.x;v.z=S.z;v.speed=0}})();1"%tuple(os.environ.get('AT','452,-246').split(',')))
        r=await g.js("(()=>{let i=0,low=9,near=1e9;for(;i<18000&&!S.dead;i++){if(P.maxed)S.health=Math.max(S.health,60);%s;__step(1/60);if(!S.dead&&P.maxed){low=Math.min(low,PU.level);for(const c of P._chasers||[])near=Math.min(near,Math.hypot(c.x-S.x,c.z-S.z))}}return JSON.stringify({sec:Math.round(i/60),low,near:+near.toFixed(1),dead:S.dead,by:S.hurtBy,money:S.money})})()"%('go(%d,1/60)'%v if v else '')); d=json.loads(r)
        ok('stars never drop, always caught',d['dead'] and d['by']=='police' and d['low']>=5,r)
        r=await g.js("(()=>{T.length=0;for(let i=0;i<900;i++)__step(1/60);return JSON.stringify({dead:S.dead,hp:Math.round(S.health),lvl:PU.level,max:P.maxed,x:Math.round(S.x),z:Math.round(S.z),t:T.filter(x=>/tóm/.test(x))})})()"); d=json.loads(r); ok('wakes at the hospital, clean',not d['dead'] and d['hp']>0 and d['lvl']==0 and not d['max'] and d['t'],r)
    print('== star5:', 'PASS' if not bad else 'FAIL '+str(bad))

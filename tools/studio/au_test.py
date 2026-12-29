# a reckless player: flat out through the town, every red light run. What does it cost?  FAST=1 holds Shift
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
SETUP = """(()=>{window.S_=GH.player.state;window.key=(c,up)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code:c,key:c,bubbles:true}));
  GH.police.heatCap=6;GH.state.dayT=9/24;S_.money=5000000;window.LOG=[];const h=GH.hud.toast.bind(GH.hud);GH.hud.toast=(a,b,c,d)=>{LOG.push(String(a));return h(a,b,c,d)};
  const R=GH.city.roads;window.ADJ=R.nodes.map(()=>[]);R.edges.forEach(e=>{if(e.y)return;ADJ[e.a].push(e.b);ADJ[e.b].push(e.a)});let s=SEED*7919;window.rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  let b=-1,q=1e9;R.nodes.forEach((o,i)=>{const d=Math.hypot(o.x-S_.x,o.z-S_.z);if(ADJ[i].length>2&&d<q){q=d;b=i}});window.CUR=b;window.PREV=-1;if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(R.nodes[b].x,R.nodes[b].z,0);window.STAT={bust0:GH.police.bustedCount||0,sec:0,stars:0,dist:0,stuck:0};return 1})()"""
STEP = """(()=>{const R=GH.city.roads;if(!STAT.go){STAT.go=1;const b=CUR;GH.player.teleport(R.nodes[b].x,R.nodes[b].z,0);__T.steps(30);if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(R.nodes[b].x,R.nodes[b].z,0)}const fuel=GH.addons.find(a=>a.id==='fuel');GH.police.heatCap=6;for(let i=0;i<600;i++){if(!S_.vehicle){if(S_.dead){__T.steps(1);STAT.sec+=1/60;continue}const v=GH.vehicleTypes.scooter({x:R.nodes[CUR].x,z:R.nodes[CUR].z,heading:0});GH.player.teleport(v.state.x,v.state.z,0);GH.player.attachVehicle(v);PREV=-1}
  const v=S_.vehicle.state,n=R.nodes[CUR];if(Math.hypot(n.x-v.x,n.z-v.z)<4){const o=ADJ[CUR].filter(k=>k!==PREV);const c=CUR;CUR=o.length?o[Math.floor(rnd()*o.length)]:ADJ[CUR][0];PREV=c;if(TOUR){const C=GH.addons.find(a=>a.id==='csgt').cams;window.GOAL=(window.GOAL===undefined?0:GOAL);const near=n=>Math.hypot(R.nodes[n].x-C[GOAL%C.length].x,R.nodes[n].z-C[GOAL%C.length].z);if(near(c)<12){GOAL++;STAT.passed=(STAT.passed||0)+1}/* shortest way */const D=new Map([[c,null]]),Q=[c];let hit=-1;while(Q.length&&hit<0){const k=Q.shift();if(near(k)<12&&k!==c){hit=k;break}for(const m of ADJ[k])if(!D.has(m)){D.set(m,k);Q.push(m)}}if(hit>=0){let k=hit;while(D.get(k)!==c)k=D.get(k);CUR=k}}}
  const t=R.nodes[CUR];v.heading=Math.atan2(t.x-v.x,t.z-v.z);if(i%300===0){fuel.setFuel(S_.vehicle,fuel.tankOf(S_.vehicle));S_.health=100;S_.fed=90;key('ArrowUp');if(FAST)key('ShiftLeft')}
  __T.steps(1);STAT.sec+=1/60;STAT.dist+=(v.speed||0)/60;STAT.stars=Math.max(STAT.stars,GH.police.stars||0);if((v.speed||0)<1){STAT.stuck+=1/60;STAT.run=(STAT.run||0)+1;if(STAT.run===180){(STAT.at=STAT.at||[]).push([Math.round(v.x),Math.round(v.z),'>'+Math.round(t.x)+','+Math.round(t.z),'thr'+v.throttle+' br'+v.brake,GH.story.busy()?'thoai':'',[...document.querySelectorAll('body>div,body>div>div')].filter(e=>e.offsetHeight>60&&getComputedStyle(e).display!=='none'&&/sh-|wrap|dlg|ticket|bust/.test(e.id)).map(e=>e.id).join(','),GH.city.colliders.query(v.x,v.z,2).filter(c=>c.maxy>.3&&c.miny<1.5).slice(0,3).map(c=>[c.minx,c.maxx,c.minz,c.maxz,c.maxy].map(q=>+q.toFixed(1)).join(' ')),LOG.slice(-2)])}}else STAT.run=0;const B=document.getElementById('sh-bust');if(B&&getComputedStyle(B).display!=='none'){key('Enter');key('Enter',true)}}
  return Object.assign({},STAT,{sec:Math.round(STAT.sec),dist:Math.round(STAT.dist),stuck:Math.round(STAT.stuck),bust:(GH.police.bustedCount||0)-STAT.bust0,lost:5000000-S_.money,cam:LOG.filter(t=>/chụp được/.test(t)).length,warn:LOG.filter(t=>/Sắp tới camera/.test(t)).length,seen:LOG.filter(t=>/thấy mày vượt/.test(t)).length})})()"""
async def run(g):
    F, seed = os.environ.get('FAST', '0'), os.environ.get('SEED', '1')
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP); await T(g, SETUP.replace('SEED', seed))
    import time; t0 = time.time(); r = {}
    while time.time() - t0 < float(os.environ.get('WALLS', '50')):
        r = await T(g, STEP.replace('FAST', F).replace('TOUR', os.environ.get('TOUR', '0')))
        if '__err' in r: break
    for a in (r.get('at') or [])[:6]: print('KET', a)
    r.pop('at', None)
    print('AU', 'shift' if F == '1' else 'thuong', r, flush=True)
    ck('A1 every camera fine was announced first', r.get('warn', 0) >= r.get('cam', 1), r)

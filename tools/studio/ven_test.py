# roadside jobs, pump, SOS post, free race: small state bugs, each check drives the real addon
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
A = """(()=>{localStorage.setItem('hn_c46_gaptut','1');window.A=(i)=>GH.addons.find(a=>a.id===i);window.P=GH.player;window.S=P.state;
window.foot=()=>{if(S.vehicle)P.detachVehicle();};window.ride=()=>{if(!S.vehicle)P.attachVehicle(GH.startVehicle);S.vehicle.state.vx=S.vehicle.state.vz=S.vehicle.state.speed=0;S.speed=0};
window.free=()=>{if(GH.gig&&GH.gig.cancel&&GH.gig.state.phase!=='idle')GH.gig.cancel('','');GH.events.cancel();if(GH.streetSlot){GH.streetSlot.holder=null;GH.streetSlot.lastEnd=-1e9}};
window.up=(a,n)=>{for(let i=0;i<n;i++)a.update(1/60)};
// one far swing that misses, then one next to the target
window.two=(a,pos)=>{foot();let q=pos();S.x=q.x+12;S.z=q.z;S.attackT=0.38;up(a,1);S.attackT=0;up(a,5);q=pos();if(!q)return 'gone';S.x=q.x+1;S.z=q.z;S.speed=0;S.attackT=0.38;up(a,1);S.attackT=0;return 'swung'};
window.key=(a,c)=>a.key({code:c,repeat:false,preventDefault(){}});return 1})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{__T.steps(60);return 1})()"); print(await T(g, A))
    r = await T(g, "(()=>{GH.state.dayT=4/24;free();ride();const ok=GH.nails.debug.summon(),b=GH.nails.busts;const w=two(A('nails'),()=>GH.nails.job);return{ok,w,d:GH.nails.busts-b}})()")
    ck('V1 nails: second punch counts', r.get('ok') and r.get('d') == 1, r)
    r = await T(g, "(()=>{free();foot();const ok=key(A('dogthief'),'KeyZ');if(!GH.dogthief.active)return{ok,no:__T.toasts().slice(-2)};const w=two(A('dogthief'),()=>GH.dogthief.thief);return{ok,w,ph:GH.dogthief.phase}})()")
    ck('V2 dog thief: second punch counts', r.get('ph') == 'return', r)
    r = await T(g, """(()=>{free();foot();const n=A('nails');n.start&&n.start();GH.nails.debug.flat(false);const s=GH.nails.stalls[0];S.x=s.x+1;S.z=s.z;
const old=new Map();GH.scene.traverse(o=>{if(o.children.length>5)old.set(o,new Set(o.children))});const k=key(n,'KeyX');const seen=new Map();let root=null;
for(let i=0;i<2650&&GH.nails.biz;i++){n.update(1/60);if(!root)for(const [o,c] of old){const x=o.children.find(q=>!c.has(q));if(x&&Math.hypot(x.position.x-s.x,x.position.z-s.z)<26&&x.position.x){root=o;break}}
if(root){const c=old.get(root);for(const q of root.children)if(!c.has(q)){const w=seen.get(q)||{n:0};const d=Math.hypot(q.position.x-s.x,q.position.z-s.z);w.min=Math.min(w.min??99,d);w.still=(w.last!==undefined&&w.min<5&&d>18)?(w.still||0)+1:0;w.last=d;w.gone=0;seen.set(q,w)}
for(const [q,w] of seen)if(q.parent!==root)w.gone=1}}
return{k,served:GH.nails.biz&&GH.nails.biz.served,c:[...seen.values()].map(w=>[+w.min.toFixed(1),+w.last.toFixed(1),w.gone,w.still||0])}})()""")
    print('V3', r)
    gone = [c for c in (r.get('c') or []) if c[2]]
    ck('V3 a served customer walks off and is gone, not vanishing at the stall or walking on the spot', gone and all(c[1] > 15 for c in gone) and all(c[3] < 200 for c in r['c']), r)
    r = await T(g, "(()=>{const e=GH.events;free();foot();S.x=e.view.x;S.z=e.view.z;up(e,2);const d0=e.day;GH.state.dayT=0.4;up(e,2);GH.state.dayN=(GH.state.dayN||0)+1;GH.state.dayT=0;up(e,2);const d1=e.day;GH.state.dayT=0.99;up(e,2);GH.state.dayN++;GH.state.dayT=0.001;up(e,2);return{a:d1-d0,b:e.day-d1}})()")
    ck('V4 street events: afternoon sleep and 06:00 each count one day', r.get('a') == 1 and r.get('b') == 1, r)
    r = await T(g, "(()=>{const e=GH.events;free();foot();GH.state.dayT=((20-6)/24);const o=[];for(const d of [260,150]){free();const a=Math.atan2(e.view.x-e.stage.x,e.view.z-e.stage.z);S.x=e.stage.x+Math.sin(a)*d;S.z=e.stage.z+Math.cos(a)*d;const s=e.stats.spawned;up(e,3);o.push([d,e.stats.spawned-s,!!e.active])}free();return o})()")
    ck('V5 puppet show: announced only where it stays', isinstance(r, list) and r[0][1] == 0 and r[1][2], r)
    r = await T(g, "(()=>{const e=GH.events;GH.state.dayT=4/24;free();foot();P.teleport(0,238,0);let k=null;for(let i=0;i<20&&!k;i++)k=e.debugSpawn('snatch');if(!k)return{no:1};ride();let far=0;for(let i=0;i<60*140&&far<235&&e.active;i++){const t=e.active.thief;S.x=t.x+15;S.z=t.z;S.speed=0;e.update(1/60);if(!e.active)break;const v=e.active.victim;far=Math.hypot(e.active.thief.x-v.x,e.active.thief.z-v.z)}if(!e.active)return{lost:far};let t=e.active.thief;S.x=t.x;S.z=t.z;S.speed=9;up(e,1);const b=e.active.bag;if(!b)return{nobag:far};S.x=b.x;S.z=b.z;S.speed=0;up(e,1);const ph=e.active&&e.active.phase;up(e,5);const live=!!e.active,m=S.money;if(live){const v=e.active.victim;S.x=v.x;S.z=v.z;up(e,1)}return{far:Math.round(far),ph,live,pay:S.money-m,t:__T.toasts().slice(-2)}})()")
    ck('V6 bag snatched far away can still be returned', r.get('live') and r.get('pay') == 60000, r)
    r = await T(g, "(()=>{free();ride();const f=A('fuel'),q=A('fuelsos');S.speed=0;f.setFuel(S.vehicle,0);const o=key(q,'Digit9');const w=['KeyE','KeyM','KeyP','Digit4'].map(c=>key(q,c));key(q,'Escape');f.setFuel(S.vehicle,3);const st=GH.story,h=st.isActive;st.isActive=()=>true;const s9=key(q,'Digit9');st.isActive=h;return{o,w,s9}})()")
    ck('V7 SOS post box swallows only digits', r.get('o') is True and r.get('w') == [False, False, False, True] and r.get('s9') is False, r)
    r = await T(g, "(()=>{free();ride();const f=A('fuel'),v=S.vehicle,s=f.stations[0];P.teleport(s.x,s.z,s.heading);v.state.speed=v.state.vx=v.state.vz=0;S.speed=0;S.money=200000;f.setFuel(v,0.2);const o=f.tryRefuel();up(f,10);S.dead=true;up(f,5);const on=f.refuelling;S.dead=false;foot();S.x+=500;const m=S.money;up(f,60);return{o,on,lost:m-S.money}})()")
    ck('V8 fainting at the pump stops the hose', r.get('o') and r.get('on') is False and r.get('lost') == 0, r)
    r = await T(g, "(()=>{const R=GH.race;ride();R.cancel();const o=R.start();for(let i=0;i<300;i++)R.update(1/60);const a=R.state.phase;S.dead=true;R.update(1/60);S.dead=false;const b=R.state.phase;R.cancel();return{o,a,b}})()")
    ck('V9 fainting ends the race', r.get('a') == 'race' and r.get('b') == 'idle', r)

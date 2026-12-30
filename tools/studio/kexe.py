import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    for x,z in ((505,-240),(630,-300),(880,-240)):
        print('KQ', x,z, await g.js("""(()=>{const X=%d,Z=%d;GH.state.dayT=%s;GH.player.teleport(X,Z,0);const T=GH.traffic,W=new Map();let tot=0,stop=0,wait=0,dung=0;const H={scooter:[.4,1]};
        for(let i=0;i<60*50;i++){const ps0=GH.player.state;__step(1/60);if(i<600||i%%30)continue;const F=T.__folk();for(const v of T.__all){if(Math.hypot(v.x-X,v.z-Z)>100)continue;tot++;if(v.cur<.4)stop++;if(v.waitT>0){wait++;let b=null,bd=9;for(const f of F){const d=Math.hypot(f.x-v.x,f.z-v.z);if(d<bd){bd=d;b=f}}if(b){let r=W.get(b.o);if(!r)W.set(b.o,r={n:0,x:b.x,z:b.z,mv:0,k:Object.keys(b.o).slice(0,5).join()});r.n++;r.mv=Math.max(r.mv,Math.hypot(b.x-r.x,b.z-r.z));r.kv=v.kind;r.ex=+(b.x).toFixed(1);r.ez=+(b.z).toFixed(1)}}}}
        const L=[...W.values()].sort((a,b)=>b.n-a.n);return JSON.stringify([tot,'dung',stop,'cho',wait,'nguoi',L.length,'dungyen',L.filter(r=>r.mv<1).length,'luot cho nguoi dung yen',L.filter(r=>r.mv<1).reduce((a,r)=>a+r.n,0),L.slice(0,5).map(r=>[r.n,+r.mv.toFixed(1),r.ex,r.ez,r.kv,r.k])])})()"""%(x,z,os.environ.get('DAY','.35'))))

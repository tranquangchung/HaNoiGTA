import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    for x,z in ((505,-240),(445,-300),(567,-400),(690,-300),(505,-300),(505,-400),(630,-240),(760,-300),(880,-240)):
        print('KQ', x,z, await g.js("""(()=>{const st=n=>{for(let i=0;i<n;i++)__step(1/60)},out=[];for(let r=0;r<3;r++){GH.player.teleport(%d,%d,0);st(30);PILOT.hold('ArrowUp',1);st(150);PILOT.relAll();const s=GH.player.state.vehicle&&GH.player.state.vehicle.state;if(!s){out.push('khong xe');continue}
        const v0=s.speed;const LG=[];const pv=GH.hud.toast;GH.hud.toast=function(a){LG.push(String(a).slice(0,60));return pv.apply(this,arguments)};GH.wheelie.start();let i=0,v=0;for(;i<900&&GH.wheelie.active;i++){v=s.speed;__step(1/60)}let n=1e9;for(const c of (GH.traffic.vehicles||GH.traffic.cars||[])){const p=c.pos||c.position||(c.group&&c.group.position)||c;const d=Math.hypot(p.x-s.x,p.z-s.z);if(d<n)n=d}
        GH.hud.toast=pv;const near=[];if(s.speed<v-2){const P=new GH.THREE.Vector3();GH.scene.traverse(o=>{if(o.name==='RootNode'||o.isSkinnedMesh||(o.userData&&o.userData.kind)){o.getWorldPosition(P);const d=Math.hypot(P.x-s.x,P.z-s.z);if(d<4&&d>.6&&P.y<3)near.push([(o.name||o.userData.kind),+d.toFixed(1)])}});for(const c of GH.city.colliders.query(s.x,s.z,3)){near.push(['khoi',+((c.minx+c.maxx)/2-s.x).toFixed(1),+((c.minz+c.maxz)/2-s.z).toFixed(1),+(c.maxx-c.minx).toFixed(1),+(c.maxz-c.minz).toFixed(1),c.vis,c.tag||c.kind||''])}}out.push([LG.slice(0,3),near.slice(0,7),+(i/60).toFixed(1),Math.round(v0),Math.round(v),Math.round(s.speed),n<1e8?+n.toFixed(1):'?',Math.round(s.x),Math.round(s.z)])}return JSON.stringify(out)})()"""%(x,z)))

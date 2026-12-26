# LOI code52 #7: scan EVERY pole (OQ wire poles, boulevard lamps, signal posts)
# against the road graph: none may stand in a carriageway (offRoad < 0.15 m)
# or on a zebra crossing rectangle (same maths as 20_city.js painted markings).
# Also reports the nearest pole to the three spots playtesters flagged.
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
JS = r"""(()=>{
  const C=GH.city,R=C.roads,off=C.offRoad;
  const poles=[];
  GH.scene.traverse((o)=>{ if(o.isInstancedMesh&&(o.name==='LI.wpole'||o.name==='LI.lamp')){
    const M=new (GH.THREE.Matrix4)(),P=new GH.THREE.Vector3(),Q=new GH.THREE.Quaternion(),S=new GH.THREE.Vector3();
    for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);M.decompose(P,Q,S);poles.push([o.name.slice(3),+P.x.toFixed(2),+P.z.toFixed(2)]);} }});
  for(const p of (C.lightsPoles||[])) for(const s of (p.sig||[])) poles.push(['sig',+s.x.toFixed(2),+s.z.toFixed(2)]);
  // zebra rectangles, rebuilt exactly like 20_city.js:2779-2790
  const nodes=R.nodes,edges=R.edges;
  const halfW=(e)=>(e.a<100&&e.b<100?(e.kind==='lane'?1.3:3.5):(e.kind==='arterial'&&e.skip?8:e.w/2));
  const arms=nodes.map(()=>[]);
  for(const e of edges){ if(e.y||e.skip)continue; const a=nodes[e.a],b=nodes[e.b];
    const len=Math.hypot(b.x-a.x,b.z-a.z); if(len<6)continue;
    const ux=(b.x-a.x)/len,uz=(b.z-a.z)/len,hw=halfW(e);
    arms[e.a].push({ux,uz,hw,len}); arms[e.b].push({ux:-ux,uz:-uz,hw,len}); }
  const zebras=[];
  for(let i=0;i<nodes.length;i++){ const A=arms[i]; if(A.length<3)continue; const n=nodes[i];
    for(const r of A){ let cross=0;
      for(const o of A) if(o!==r&&Math.abs(o.ux*r.uz-o.uz*r.ux)>0.35) cross=Math.max(cross,o.hw);
      const s0=cross+0.7, zl=r.hw>2?2.4:1.6; if(s0+zl+1.3>r.len*0.45)continue;
      zebras.push({x:n.x+r.ux*(s0+zl/2), z:n.z+r.uz*(s0+zl/2), ux:r.ux, uz:r.uz, hl:zl/2, hw:r.hw-0.5}); } }
  const onZebra=(x,z)=>{ for(const zb of zebras){ const dx=x-zb.x,dz=z-zb.z;
    const a=dx*zb.ux+dz*zb.uz, b=-dx*zb.uz+dz*zb.ux;
    if(Math.abs(a)<zb.hl+0.2&&Math.abs(b)<zb.hw+0.2)return true; } return false; };
  const bad=[];
  for(const [t,x,z] of poles){ const o=off(x,z);
    if(o<0.15||onZebra(x,z)) bad.push([t,x,z,+o.toFixed(2),onZebra(x,z)]); }
  const S=[[517,-164],[524,-142],[510,-181]];
  const near=S.map(([sx,sz])=>{ let b=1e9,bp=null;
    for(const [t,x,z] of poles){ const d=Math.hypot(x-sx,z-sz); if(d<b){b=d;bp=[t,x,z];} }
    return [+b.toFixed(1),bp]; });
  return JSON.stringify({n:poles.length,nZ:zebras.length,bad,near});})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js(JS)
    print('POLES_TEST', r)
# LOI code52 #3: scan EVERY parked bike (dressing bike capsules, from the
# bikeMeta truth via AD.bikes()):
#  - no two bikes closer than 0.25 m surface gap (capsule r 0.30, len 1.6 m)
#  - no bike touching a wall / bench / pole collider (AABB gap >= 5 cm)
#  - the 1.2 m kerb walkway band of every E-W OQ street stays bike-free
#  - no bike overlapping a cart / stool / lamp prop box (gap >= 0.25 m)
#  - reports what remains at the spots playtesters flagged
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
JS = r"""(()=>{
  const AD=GH.addons.find(a=>a.id==='dressing'); if(!AD||!AD.bikes) return 'NO_BIKES_API';
  const C=GH.city;
  const all=AD.bikes(), vis=all.filter(b=>b[4]===1), hid=all.length-vis.length;
  const BW=0.30,BL=0.80,GAP=0.25;
  const segDist=(p0x,p0z,p1x,p1z,p2x,p2z,p3x,p3z)=>{
    const ux=p1x-p0x,uz=p1z-p0z,vx=p3x-p2x,vz=p3z-p2z,wx=p0x-p2x,wz=p0z-p2z;
    const a=ux*ux+uz*uz,e=vx*vx+vz*vz,f=vx*wx+vz*wz;
    if(a<=1e-9&&e<=1e-9)return Math.hypot(wx,wz);
    const c=ux*wx+uz*wz,b=ux*vx+uz*vz;let s=0,t=0;
    if(a>1e-9){ if(e>1e-9){const d=a*e-b*b; s=d>1e-9?Math.min(1,Math.max(0,(b*f-c*e)/d)):Math.min(1,Math.max(0,-c/a));}
      else s=Math.min(1,Math.max(0,-c/a)); }
    if(e>1e-9){ t=(f+s*b)/e;
      if(t<0){t=0; if(a>1e-9)s=Math.min(1,Math.max(0,-c/a));}
      else if(t>1){t=1; if(a>1e-9)s=Math.min(1,Math.max(0,(b-c)/a));} }
    return Math.hypot(wx+s*ux-t*vx,wz+s*uz-t*vz); };
  const caps=vis.map((b,i)=>({i,x:b[0],z:b[1],
    ex:b[2]*0.72,ez:b[3]*0.72,
    hxb:Math.abs(b[2])*BL+Math.abs(b[3])*BW,hzb:Math.abs(b[3])*BL+Math.abs(b[2])*BW}));
  const OC=4,G=new Map(),bk=(x,z)=>Math.floor(x/OC)*100003+Math.floor(z/OC);
  for(const c of caps){const k=bk(c.x,c.z);let a=G.get(k);if(!a)G.set(k,a=[]);a.push(c);}
  const badPair=[],badWall=[],badBand=[],badProp=[];
  // prop boxes (carts/stools/lamps/trees), skip merged bike boxes
  const pb=[];
  for(const b of AD.propBoxes()) if(b[0]!=='bike') pb.push(b);
  const PG=new Map();
  for(const b of pb){const k=bk((b[1]+b[3])/2,(b[2]+b[4])/2);let a=PG.get(k);if(!a)PG.set(k,a=[]);a.push(b);}
  const OQX=[],OQZ=[]; for(let i=0;i<10;i++)OQX.push(320+62*i); for(let j=0;j<10;j++)OQZ.push(-60-62*j);
  for(const c of caps){
    const cx=Math.floor(c.x/OC),cz=Math.floor(c.z/OC);
    for(let ix=-1;ix<=1;ix++)for(let iz=-1;iz<=1;iz++){
      const a=G.get((cx+ix)*100003+(cz+iz)); if(!a)continue;
      for(const o of a){ if(o.i<=c.i)continue;
        const d=segDist(c.x-c.ex,c.z-c.ez,c.x+c.ex,c.z+c.ez,o.x-o.ex,o.z-o.ez,o.x+o.ex,o.z+o.ez);
        const gap=d-2*BW;
        if(gap<GAP-1e-6) badPair.push([c.i,o.i,+gap.toFixed(3),+c.x.toFixed(2),+c.z.toFixed(2)]); }
      const pa=PG.get((cx+ix)*100003+(cz+iz));
      if(pa)for(const b of pa){
        const gx=Math.max(0,b[1]-(c.x-c.hxb),(c.x-c.hxb)-b[3]);
        const gz=Math.max(0,b[2]-(c.z-c.hzb),(c.z-c.hzb)-b[4]);
        if(gx*gx+gz*gz<0.24*0.24){badProp.push([c.i,+c.x.toFixed(2),+c.z.toFixed(2),b[0]]);break;} }
    }
    // wall/bench check once per bike; skip dressing's own prop colliders (it.prop)
    for(const it of C.colliders.query(c.x,c.z,1.15)){
      if(it.prop||!(it.maxy>0.25&&it.miny<2))continue;
      const gx=Math.max(0,it.minx-(c.x-c.hxb),(c.x-c.hxb)-it.maxx);
      const gz=Math.max(0,it.minz-(c.z-c.hzb),(c.z-c.hzb)-it.maxz);
      if(gx*gx+gz*gz<0.0025){badWall.push([c.i,+c.x.toFixed(2),+c.z.toFixed(2),+Math.sqrt(gx*gx+gz*gz).toFixed(3)]);break;} }
    if(c.x>OQX[0]-3&&c.x<OQX[9]+3) for(let j=0;j<10;j++){
      const oc=Math.abs(c.z-OQZ[j]); if(oc>7)continue;
      if(oc-c.hzb<4.7-1e-6&&oc+c.hzb>3.5+1e-6){badBand.push([c.i,+c.x.toFixed(2),+c.z.toFixed(2),+oc.toFixed(2)]);break;} }
  }
  // spots flagged by playtesters: what is there now
  const spot=(sx,sz,r)=>{ let n=0,mg=1e9,near=1e9,nb=null;
    for(const c of caps){ const d=Math.hypot(c.x-sx,c.z-sz);
      if(d<near){near=d;nb=[+c.x.toFixed(2),+c.z.toFixed(2)];}
      if(d<r){ n++; for(const o of caps){ if(o===c)continue;
        const dd=segDist(c.x-c.ex,c.z-c.ez,c.x+c.ex,c.z+c.ez,o.x-o.ex,o.z-o.ez,o.x+o.ex,o.z+o.ez)-2*BW;
        if(dd<mg)mg=dd; } } }
    return {n,minGap:n?+mg.toFixed(3):null,near:+near.toFixed(2),nb}; };
  return JSON.stringify({nAll:all.length,nVis:vis.length,nHid:hid,sep:AD.bikeSep?AD.bikeSep():null,
    badPair:badPair.length,bp0:badPair.slice(0,8),
    badWall:badWall.length,bw0:badWall.slice(0,8),
    badBand:badBand.length,bb0:badBand.slice(0,8),
    badProp:badProp.length,bpr0:badProp.slice(0,8),
    spotA:spot(508,-262,7),spotB:spot(511,-445,3),spotC:spot(571,-142,3)});})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r = await g.js(JS)
    print('PARKED_TEST', r)
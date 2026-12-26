# code54 VIEC #2: no spot where a car that enters cannot get out with S+A/D
# in 5 s. Kinematic pose-graph BFS over the LIVE collider boxes (the same
# ones collideCircle() uses): 0.3 m cells, 24 headings, primitives =
# fwd/rev x straight/turn-15deg (arc radius 1.15 m, tighter than a real
# scooter), 5 s at ~2.5 m/s => 45 steps. Escape target = OPEN space (cells
# with >=20 fits neighbours within 1.2 m: yards, lanes, plazas) so plain
# drive-across-the-yard distance is not counted as a trap; a TRAP cell is
# one whose local pocket cannot be reversed out of within 45 steps.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};"
       "for(let i=0;i<6;i++){const inf=GH.story.debug.info();if(inf.cur)GH.story.debug.complete(inf.cur);PILOT.frames(5)}")

JS_CAR = r"""(()=>{
  const X0=800,X1=890,Z0=-370,Z1=-310,STEP=0.3,NK=24,MAX=45;
  const nx=Math.round((X1-X0)/STEP)+1, nz=Math.round((Z1-Z0)/STEP)+1;
  const C=GH.city.colliders;
  const inBox=(x,z)=>(x>=828&&x<=863&&z>=-350&&z<=-328);
  const run=(R)=>{
    const fits=new Uint8Array(nx*nz);
    for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
      const x=X0+ix*STEP, z=Z0+iz*STEP;
      const hits=C.query(x,z,R+0.5)||[];
      let bad=0;
      for(const o of hits){
        if(o.miny>1.5||o.maxy<0.4) continue;
        const dx=Math.max(o.minx-x,0,x-o.maxx), dz=Math.max(o.minz-z,0,z-o.maxz);
        if(dx*dx+dz*dz<R*R){bad=1;break}
      }
      fits[iz*nx+ix]=bad?0:1;
    }
    // tightness: fits neighbours within 1.2 m (open-space measure)
    const t=new Uint8Array(nx*nz);
    for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
      if(!fits[iz*nx+ix]) continue;
      let n=0;
      for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
        const jx=ix+dx,jz=iz+dz;
        if(jx<0||jz<0||jx>=nx||jz>=nz) continue;
        if(fits[jz*nx+jx]) n++;
      }
      t[iz*nx+ix]=n;
    }
    // BFS escape: seeds = open cells (tight>=20), all headings
    const N=nx*nz*NK;
    const dist=new Int32Array(N).fill(-1);
    const q=new Int32Array(N); let qh=0,qt=0;
    const idx=(ix,iz,k)=>(iz*nx+ix)*NK+k;
    for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
      if(!fits[iz*nx+ix]||t[iz*nx+ix]<20) continue;
      for(let k=0;k<NK;k++){const i=idx(ix,iz,k); if(dist[i]<0){dist[i]=0;q[qt++]=i;}}
    }
    const PR=[[1,0],[1,1],[1,-1],[-1,0],[-1,1],[-1,-1]];
    while(qh<qt){
      const cur=q[qh++], k=cur%NK, cell=(cur-k)/NK;
      const iz=Math.floor(cell/nx), ix=cell-iz*nx, d=dist[cur];
      for(const [ds,tn] of PR){
        const a=(k+tn)*Math.PI/12;
        const jx=ix+Math.round(ds*Math.sin(a)), jz=iz+Math.round(ds*Math.cos(a));
        if(jx<0||jz<0||jx>=nx||jz>=nz) continue;
        if(!fits[jz*nx+jx]) continue;
        const nk=(k+tn+NK)%NK, ni=idx(jx,jz,nk);
        if(dist[ni]<0){dist[ni]=d+1;q[qt++]=ni;}
      }
    }
    const esc=(ix,iz)=>{let b=1e9;for(let k=0;k<NK;k++){const d=dist[idx(ix,iz,k)];if(d>=0&&d<b)b=d;}return b;};
    return {fits,t,esc};
  };
  const A=run(0.9), B=run(0.55);   // VIEC radius + real scooter/motor radius
  const rep=(F)=>{let fit=0,trap=0,boxFit=0,boxTrap=0;
    for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
      if(!F.fits[iz*nx+ix]) continue;
      fit++;
      const x=X0+ix*STEP, z=Z0+iz*STEP, ib=inBox(x,z);
      if(ib) boxFit++;
      const d=F.esc(ix,iz);
      if(d>MAX){trap++; if(ib) boxTrap++;}
    }
    return {fit,trap,boxFit,boxTrap};
  };
  // 30 tightest enterable spots in the reported box
  const cand=[];
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    if(!B.fits[iz*nx+ix]) continue;
    const x=X0+ix*STEP, z=Z0+iz*STEP;
    if(!inBox(x,z)) continue;
    cand.push({x:+x.toFixed(1),z:+z.toFixed(1),t:B.t[iz*nx+ix],
      e55:B.esc(ix,iz),e90:A.esc(ix,iz)});
  }
  cand.sort((a,b)=>a.t-b.t);
  const viol=[];
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    if(!B.fits[iz*nx+ix]) continue;
    const x=X0+ix*STEP, z=Z0+iz*STEP;
    if(!inBox(x,z)) continue;
    if(B.esc(ix,iz)>MAX) viol.push([+x.toFixed(1),+z.toFixed(1),B.esc(ix,iz)]);
  }
  return JSON.stringify({cells:nx*nz,s90:rep(A),s55:rep(B),top:cand.slice(0,30),viol:viol.slice(0,40)});
})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    import json
    d = json.loads(await g.js(JS_CAR))
    print('grid cells %d' % d['cells'])
    for tag, s in (('r=0.90', d['s90']), ('r=0.55', d['s55'])):
        print('%s: fits=%d traps=%d | box fits=%d box-traps=%d'
              % (tag, s['fit'], s['trap'], s['boxFit'], s['boxTrap']))
    print('box trap cells @0.55: %d (list capped 40)' % d['s55']['boxTrap'])
    for v in d['viol']:
        print('  trap (%s,%s) esc=%s steps' % (v[0], v[1], v[2]))
    print('30 tightest spots in box (x, z, tightN, esc steps @0.55 / @0.90):')
    for c in d['top']:
        print('  (%s,%s) t=%s e55=%s e90=%s' % (c['x'], c['z'], c['t'], c['e55'], c['e90']))

import os  # noqa
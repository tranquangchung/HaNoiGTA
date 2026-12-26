# code54 VIEC #1: walkable-grid test over the Old Quarter lattice.
# 0.3 m grid, person radius 0.35 m, flood from the road centrelines.
# Reports: (a) unreachable walkable pockets > 1 m2 (dead ends / blocked
# sidewalk cells), (b) sidewalk lines cut by an obstacle run with walkable
# ground on both sides, (c) walk+reach state at the five reported stuck spots.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

JS_WALK = r"""(()=>{
  const X0=380,X1=560,Z0=-330,Z1=-160,STEP=0.3,R=0.35;
  const nx=Math.round((X1-X0)/STEP)+1, nz=Math.round((Z1-Z0)/STEP)+1;
  const C=GH.city.colliders;
  const cell=(ix,iz)=>[X0+ix*STEP, Z0+iz*STEP];
  // blocked(x,z): circle r=R vs collider boxes (miny<1.6, maxy>0.3)
  const walk=new Uint8Array(nx*nz);
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    const [x,z]=cell(ix,iz);
    const hits=C.query(x,z,1.0)||[];
    let bad=0;
    for(const o of hits){
      if(o.miny>1.6||o.maxy<0.3) continue;
      const dx=Math.max(o.minx-x,0,x-o.maxx), dz=Math.max(o.minz-z,0,z-o.maxz);
      if(dx*dx+dz*dz < R*R){bad=1;break}
    }
    walk[iz*nx+ix]=bad?0:1;
  }
  // seeds: road centrelines (row streets |dz|<=2.0, lane cols |dx|<=1.0)
  const OQ_X0=320,OQ_Z0=-60,OQ_STEP=62;
  const seen=new Uint8Array(nx*nz); const stack=[];
  const push=(ix,iz)=>{const k=iz*nx+ix; if(walk[k]&&!seen[k]){seen[k]=1;stack.push(k);}};
  for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    const [x,z]=cell(ix,iz);
    const dr=Math.abs(z-(OQ_Z0-OQ_STEP*Math.round((OQ_Z0-z)/OQ_STEP)));
    const dc=Math.abs(x-(OQ_X0+OQ_STEP*Math.round((x-OQ_X0)/OQ_STEP)));
    if(dr<=2.0||dc<=1.0) push(ix,iz);
  }
  while(stack.length){
    const k=stack.pop(), ix=k%nx, iz=(k-ix)/nx;
    push(ix+1,iz);push(ix-1,iz);push(ix,iz+1);push(ix,iz-1);
  }
  // pockets: unreachable walkable components
  const comp=new Int32Array(nx*nz).fill(-1); const pockets=[];
  let cid=0;
  for(let k=0;k<nx*nz;k++){
    if(!walk[k]||seen[k]||comp[k]>=0) continue;
    const id=cid++; let n=0,sx=0,sz=0,ix0=1e9,ix1=-1e9,iz0=1e9,iz1=-1e9;
    const st=[k]; comp[k]=id;
    while(st.length){
      const c=st.pop(), ix=c%nx, iz=(c-ix)/nx;
      n++; const [x,z]=cell(ix,iz); sx+=x; sz+=z;
      if(ix<ix0)ix0=ix; if(ix>ix1)ix1=ix; if(iz<iz0)iz0=iz; if(iz>iz1)iz1=iz;
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const jx=ix+dx,jz=iz+dz;
        if(jx<0||jz<0||jx>=nx||jz>=nz) continue;
        const kk=jz*nx+jx;
        if(walk[kk]&&!seen[kk]&&comp[kk]<0){comp[kk]=id;st.push(kk);}
      }
    }
    const area=n*STEP*STEP;
    if(area>1.0) pockets.push({a:+area.toFixed(2),cx:+(sx/n).toFixed(1),cz:+(sz/n).toFixed(1),
      w:+((ix1-ix0+1)*STEP).toFixed(1),h:+((iz1-iz0+1)*STEP).toFixed(1)});
  }
  // sidewalk continuity: along each row street, in the walk band
  // [zr+2.2, zr+8.8] (N) / [zr-8.8, zr-2.2] (S), the longest walkable run
  // across the band at every x must stay >= 1.2 m (VIEC #1: no object may
  // squeeze the walk below 1.2 m). Consecutive x with a run < 1.2 = NARROW.
  const cuts=[], worst={}, tight={};
  for(let j=0;j<10;j++){
    const zr=OQ_Z0-OQ_STEP*j;
    for(const s of [1,-1]){
      const b0=zr+s*2.2, b1=zr+s*8.8;
      // skip bands outside the scanned grid (rows 0,1,5..9 are off-grid)
      const lo=Math.min(b0,b1), hi=Math.max(b0,b1);
      if(hi<Z0||lo>Z1) continue;
      const line='row'+j+(s>0?'N':'S');
      worst[line]=99;
      let bad=null;
      for(let x=X0;x<=X1;x+=STEP){
        let bestRun=0, run=0;
        for(let z=b0; s>0 ? z<=b1 : z>=b1; z+=s*STEP){
          const iz=Math.round((z-Z0)/STEP), ix=Math.round((x-X0)/STEP);
          if(ix<0||iz<0||ix>=nx||iz>=nz||!walk[iz*nx+ix]) run=0;
          else { run++; if(run>bestRun) bestRun=run; }
        }
        const ok=bestRun*STEP>=1.2;
        const m=bestRun*STEP;
        if(m<worst[line]) worst[line]=m;
        if(m<2.0) tight[line]=(tight[line]||0)+1;
        if(!ok){ if(!bad) bad={x0:x,x1:x}; else bad.x1=x; }
        else if(bad){ cuts.push({line,x0:+bad.x0.toFixed(1),x1:+bad.x1.toFixed(1),len:+(bad.x1-bad.x0).toFixed(1)}); bad=null; }
      }
      if(bad) cuts.push({line,x0:+bad.x0.toFixed(1),x1:+bad.x1.toFixed(1),len:+(bad.x1-bad.x0).toFixed(1)});
    }
  }
  const pt=(x,z)=>{
    const ix=Math.round((x-X0)/STEP), iz=Math.round((z-Z0)/STEP);
    const k=iz*nx+ix;
    return [walk[k]?1:0, seen[k]?1:0];
  };
  const spots=[[460,-191],[429,-191],[518,-191],[416,-301],[516,-308]].map(p=>[p[0],p[1]].concat(pt(p[0],p[1])));
  return JSON.stringify({nx,nz,pockets,cuts,spots,worst,tight});
})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    import json
    d = json.loads(await g.js(JS_WALK))
    print('GRID %dx%d = %d cells' % (d['nx'], d['nz'], d['nx'] * d['nz']))
    print('POCKETS %d:' % len(d['pockets']))
    for p in d['pockets'][:40]:
        print('  pocket a=%sm2 c=(%s,%s) %sx%s' % (p['a'], p['cx'], p['cz'], p['w'], p['h']))
    print('CUTS %d:' % len(d['cuts']))
    for c in d['cuts'][:40]:
        print('  cut %s x %s..%s len=%s' % (c['line'], c['x0'], c['x1'], c['len']))
    print('SPOTS (walk,reach):', d['spots'])
    print('worst run per band line (m):', {k: round(v, 2) for k, v in d['worst'].items()})
    print('x-count with run < 2.0 m:', d['tight'])

import os  # noqa
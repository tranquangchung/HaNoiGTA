# coplanar_test.py — geometry scanner for road-surface z-fighting (VIEC code35 step 1+2).
# Collects every near-horizontal triangle (|ny|>0.98, incl. InstancedMesh) with centroid
# y in [-0.5,1.5] inside the walkable bbox, rasters them onto a 1 m grid, and reports
# pairs of DIFFERENT layers overlapping in a cell with height gap < 1.5 cm.
# Also prints, for each gap, how far a 24-bit / 16-bit depth buffer (near/far from the
# live camera) can still separate the two surfaces at 60 m viewing distance.
# env: OUT, GAME. Scan runs in the page; JS time-capped at ~20 s.
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}"

SCAN = r"""(()=>{
const T=GH.THREE, cells=new Map(), skipped={};
const near=GH.camera.near, far=GH.camera.far;
const BX0=-800,BX1=1470,BZ0=-680,BZ1=1010;   // walkable bbox
const T0=performance.now(), TCAP=20000;      // JS time cap
let triTotal=0, kept=0, meshes=0, sampTotal=0, timedOut=false;
const skip=k=>skipped[k]=(skipped[k]||0)+1;
const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),N=new T.Vector3();
const E1=new T.Vector3(),E2=new T.Vector3(),_m4=new T.Matrix4();
const hv=(x,y,z)=>((Math.round(x*512)*73856093)^(Math.round(y*512)*19349663)^(Math.round(z*512)*83492791))>>>0;
function markCell(x,y,z,tag,h){
  const key=Math.floor(x)+','+Math.floor(z);
  let m=cells.get(key); if(!m){m=new Map();cells.set(key,m);}
  const r=m.get(tag);
  if(!r)m.set(tag,{lo:y,hi:y,hs:new Set([h])});
  else{ if(y<r.lo)r.lo=y; if(y>r.hi)r.hi=y; if(r.hs.size<64)r.hs.add(h); }
}
function sampleTri(a,b,c,tag){
  const minx=Math.min(a.x,b.x,c.x),maxx=Math.max(a.x,b.x,c.x);
  const minz=Math.min(a.z,b.z,c.z),maxz=Math.max(a.z,b.z,c.z);
  const den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
  if(Math.abs(den)<1e-9)return;
  const dx=maxx-minx,dz=maxz-minz;
  let s=Math.sqrt(Math.abs(den)/1200); if(s<0.3)s=0.3; if(s>3)s=3;
  let nx=Math.max(1,Math.ceil(dx/s)),nz=Math.max(1,Math.ceil(dz/s));
  if(nx*nz>20000){const f=Math.sqrt(nx*nz/20000);nx=Math.max(1,Math.ceil(nx/f));nz=Math.max(1,Math.ceil(nz/f));}
  sampTotal+=nx*nz;
  for(let i=0;i<nx;i++){const px=minx+(i+0.5)*dx/nx;
    for(let j=0;j<nz;j++){const pz=minz+(j+0.5)*dz/nz;
      const l1=((b.z-c.z)*(px-c.x)+(c.x-b.x)*(pz-c.z))/den;
      const l2=((c.z-a.z)*(px-c.x)+(a.x-c.x)*(pz-c.z))/den;
      const l3=1-l1-l2;
      if(l1<-1e-6||l2<-1e-6||l3<-1e-6)continue;
      const yy=l1*a.y+l2*b.y+l3*c.y;
      markCell(px,yy,pz,tag,hv(px,yy,pz));
    }}}
GH.scene.updateMatrixWorld(true);
function walk(o){
  if(timedOut)return;
  if(o.visible===false)return;   // hidden meshes never render -> cannot z-fight (39_trim.js hides batched sources)
  if(o.isMesh&&o.geometry&&o.material){
    const m0=Array.isArray(o.material)?o.material[0]:o.material;
    if(m0&&(m0.polygonOffset||m0.depthWrite===false)){skip('handled(polygonOffset/depthWrite)');}
    else{
      meshes++;
      const g=o.geometry,pos=g.attributes.position,idx=g.index,nor=g.attributes.normal;
      const cnt=idx?idx.count:pos.count;   // indexed geometry: triangles live in the index
      let inst=o.isInstancedMesh?o.count:1;
      if(inst>3000){skip('instanced>3000');inst=3000;}
      const tagBase=(o.name||(m0&&m0.name))||(o.type+'#'+o.id);   // id fallback: unnamed meshes used to merge into one 'Mesh' layer
      const mm=o.matrixWorld;
      for(let ii=0;ii<inst;ii++){
        if(o.isInstancedMesh){o.getMatrixAt(ii,_m4);_m4.premultiply(mm);}else _m4.copy(mm);
        for(let f=0;f+2<cnt;f+=3){
          triTotal++;
          if((triTotal&4095)===0&&performance.now()-T0>TCAP){timedOut=true;skip('TIME_CAP');break;}
          const i0=idx?idx.getX(f):f,i1=idx?idx.getX(f+1):f+1,i2=idx?idx.getX(f+2):f+2;
          A.fromBufferAttribute(pos,i0).applyMatrix4(_m4);
          B.fromBufferAttribute(pos,i1).applyMatrix4(_m4);
          C.fromBufferAttribute(pos,i2).applyMatrix4(_m4);
          if(nor)N.fromBufferAttribute(nor,i0).transformDirection(_m4);
          else{E1.subVectors(B,A);E2.subVectors(C,A);N.crossVectors(E1,E2).normalize();}
          if(Math.abs(N.y)<0.98){skip('notHorizontal');continue;}
          const cy=(A.y+B.y+C.y)/3;
          if(cy<-0.5||cy>1.5){skip('yOutOfRange');continue;}
          if(N.y<-0.98&&cy<=0.05&&m0.side!==2){skip('backfaceGround');continue;}   // downward normal at ground level, FrontSide: never visible from above
          const gx=(A.x+B.x+C.x)/3,gz=(A.z+B.z+C.z)/3;
          if(gx<BX0||gx>BX1||gz<BZ0||gz>BZ1){skip('outsideWalkable');continue;}
          kept++;
          sampleTri(A,B,C,tagBase+'@'+Math.round(cy*1000));
        }
        if(timedOut)break;
      }
    }
  }
  for(let k=0;k<o.children.length;k++)walk(o.children[k]);
}
walk(GH.scene);
// ---- pair pass: cells with >=2 layers, gap < 1.5 cm ----
const pairs=new Map();
for(const [key,m] of cells){
  if(m.size<2)continue;
  const arr=[];for(const [tag,r] of m)arr.push({tag,y:(r.lo+r.hi)/2,lo:r.lo,hi:r.hi,hs:r.hs});
  arr.sort((p,q)=>p.y-q.y);
  const ci=key.split(','),ex0=+ci[0]+0.5,ex1=+ci[1]+0.5;
  for(let i=0;i<arr.length;i++)for(let j=i+1;j<arr.length;j++){
    // same base tag sharing sample points = one continuous surface (seam of a merged mesh), not a z-fight pair
    if(arr[i].tag.split('@')[0]===arr[j].tag.split('@')[0]&&arr[i].hs.size&&arr[j].hs.size){
      let sh=false;for(const h of arr[i].hs)if(arr[j].hs.has(h)){sh=true;break;}
      if(sh)continue;
    }
    const dy=arr[j].y-arr[i].y;
    if(dy>=0.015)continue;
    let hidden=false;
    for(let k=j+1;k<arr.length;k++)if(arr[k].lo>arr[j].hi+0.002){hidden=true;break;}
    const pk=arr[i].tag+' ~ '+arr[j].tag;
    let p=pairs.get(pk);
    if(!p){p={a:arr[i].tag,b:arr[j].tag,dyMin:dy,dyMax:dy,cells:0,visCells:0,visEx:null,hidEx:null};pairs.set(pk,p);}
    if(dy<p.dyMin)p.dyMin=dy; if(dy>p.dyMax)p.dyMax=dy;
    p.cells++;
    if(!hidden){p.visCells++;if(!p.visEx)p.visEx=[ex0,ex1];}
    else if(!p.hidEx)p.hidEx=[ex0,ex1];
  }
}
const plist=[...pairs.values()].sort((p,q)=>(q.visCells-p.visCells)||(q.cells-p.cells));
// ---- probes: layers seen within 9 m of the three report coords ----
const probes=[];
for(const [px,pz] of [[748,-428],[878,-60],[320,-618]]){
  const lay=new Map();
  for(const [key,m] of cells){
    const cx=+key.split(',')[0]+0.5,cz=+key.split(',')[1]+0.5;
    if((cx-px)**2+(cz-pz)**2>81)continue;
    for(const [tag,r] of m){const e=lay.get(tag)||[0,1e9,-1e9];e[0]++;e[1]=Math.min(e[1],r.lo);e[2]=Math.max(e[2],r.hi);lay.set(tag,e);}
  }
  probes.push({x:px,z:pz,layers:[...lay.entries()].map(([t,e])=>({tag:t,cells:e[0],yMin:+e[1].toFixed(4),yMax:+e[2].toFixed(4)})).sort((a,b)=>a.yMin-b.yMin)});
}
return JSON.stringify({near,far,meshes,trisTotal:triTotal,trisKept:kept,samples:sampTotal,
  occupiedCells:cells.size,timedOut,skipped,pairs:plist,probes});
})()"""

def dz(bits, d, near, far):
    return d * d * (1.0 / near - 1.0 / far) / ((2 ** bits) - 1)

def dmax(dy, bits, near, far):
    v = dy * ((2 ** bits) - 1) / (1.0 / near - 1.0 / far)
    return v ** .5 if v > 0 else 0.0

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    raw = await g.js(SCAN)
    R = json.loads(raw)
    near, far = R['near'], R['far']
    print('scene meshes scanned %d, triangles seen %d kept %d, samples %d, occupied 1m cells %d, timeCap %s'
          % (R['meshes'], R['trisTotal'], R['trisKept'], R['samples'], R['occupiedCells'], R['timedOut']))
    print('skipped:', R['skipped'])
    print('camera near=%s far=%s' % (near, far))
    for bits in (24, 16):
        print('  depth %d-bit: dz(60m)=%.2f mm' % (bits, dz(bits, 60, near, far) * 1000))
    print()
    print('%-8s %-58s %8s %7s %8s  %s' % ('visible', 'pair (layerA ~ layerB)', 'dy mm', 'cells', 'visCell', 'example'))
    for p in R['pairs']:
        vis = p['visCells'] > 0
        ex = p['visEx'] or p['hidEx']
        print('%-8s %-58s %8.1f %7d %8d  (%g,%g)%s'
              % ('YES' if vis else 'hidden', (p['a'] + ' ~ ' + p['b'])[:58],
                 (p['dyMin'] + p['dyMax']) / 2 * 1000,
                 p['cells'], p['visCells'], ex[0], ex[1],
                 '' if vis else ' (covered by higher layer)'))
        # per-pair depth verdict at 60 m
        dy = (p['dyMin'] + p['dyMax']) / 2
        if vis:
            print('         dy=%.1f mm: 24-bit ok<=60m? %s (dz60=%.2f mm, resolvable to %gm); 16-bit dz60=%.0f mm'
                  % (dy * 1000, 'YES' if dy > dz(24, 60, near, far) else 'NO -> flicker risk',
                     dz(24, 60, near, far) * 1000, dmax(dy, 24, near, far), dz(16, 60, near, far) * 1000))
    print()
    for pr in R['probes']:
        print('probe (%g,%g): %d layers within 9m' % (pr['x'], pr['z'], len(pr['layers'])))
        for L in pr['layers']:
            print('   %-40s cells %4d  y %.4f..%.4f' % (L['tag'], L['cells'], L['yMin'], L['yMax']))
    out = os.environ['OUT']
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'coplanar.json'), 'w') as f:
        json.dump(R, f, indent=1)
    def oos(p):   # outside VIEC scope: props (dressing_*) and water / below-grade surfaces (tag y < 0) — report only
        for t in (p['a'], p['b']):
            base, _, ms = t.rpartition('@')
            if base.startswith('dressing_'):
                return True
            if ms.lstrip('-').isdigit() and int(ms) < 0:
                return True
        return False
    vis_pairs = [p for p in R['pairs'] if p['visCells'] > 0]
    road_pairs = [p for p in vis_pairs if not oos(p)]
    caught = any(abs(p['visEx'][0] - 748) < 12 and abs(p['visEx'][1] + 428) < 12 for p in road_pairs)
    print()
    print('visible overlapping pairs: %d  (road-scope %d, props/water out-of-scope %d)'
          % (len(vis_pairs), len(road_pairs), len(vis_pairs) - len(road_pairs)))
    print('probe 748,-428 covered by visible pair: %s' % caught)
    print('PASS (0 road-scope visible pairs)' if not road_pairs else 'FAIL %d road-scope visible pairs' % len(road_pairs))

run = run
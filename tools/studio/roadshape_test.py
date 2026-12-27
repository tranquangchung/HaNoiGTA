"""Road-shape audit: sharp joins, plates poking out, carriageway overlaps, width jumps,
sidewalk over road, dead ends in the open.  python3 tools/studio/play.py tools/studio/roadshape_test.py"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

JS = r"""(()=>{
const R=GH.city.roads,N=R.nodes,E=R.edges;
// drawn half width (mirrors 20_city.js halfW) and drawn flag (skip edges have no ribbon)
const hw=e=>(e.a<100&&e.b<100?(e.kind==='lane'?1.3:3.5):e.kind==='arterial'&&e.skip?8:e.w/2);
const drawn=e=>!e.skip;
const MXS=[420,540,660,780,900],MZS=[460,580,700,820,940];
const gridN=i=>{const n=N[i];return (MXS.includes(n.x)&&MZS.includes(n.z))||(n.x===878&&n.z===460)};
const deg=new Array(N.length).fill(0);
for(const e of E){deg[e.a]++;deg[e.b]++}
const at=i=>E.filter(e=>e.a===i||e.b===i);
const dir=(e,i)=>{const a=N[e.a],b=N[e.b],o=i===e.a?b:a,p=i===e.a?a:b;
  const l=Math.hypot(o.x-p.x,o.z-p.z)||1;return [(o.x-p.x)/l,(o.z-p.z)/l]};
// distance from point to segment minus half width (<0 = inside the carriageway rect)
const dRect=(x,z,e,m)=>{const a=N[e.a],b=N[e.b],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz||1;
  const t=Math.min(1,Math.max(0,((x-a.x)*dx+(z-a.z)*dz)/l2));
  return Math.hypot(a.x+dx*t-x,a.z+dz*t-z)-(hw(e)+(m||0))};
// convex polygon intersection area (Sutherland-Hodgman)
function rectPoly(e,m){const a=N[e.a],b=N[e.b],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;
  const px=-dz/l*(hw(e)+m),pz=dx/l*(hw(e)+m);
  return [[a.x+px,a.z+pz],[b.x+px,b.z+pz],[b.x-px,b.z-pz],[a.x-px,a.z-pz]]}
const sarea=P=>{let s=0;for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const ccw=P=>sarea(P)<0?P.slice().reverse():P;   // Sutherland-Hodgman needs one winding
function interArea(A,B){let p=ccw(A.slice());B=ccw(B);
  for(let i=0;i<B.length;i++){const q=B[i],r=B[(i+1)%B.length];
    const side=c=>(r[0]-q[0])*(c[1]-q[1])-(r[1]-q[1])*(c[0]-q[0]);
    const out=[],n=p.length;
    for(let k=0;k<n;k++){const c=p[k],d=p[(k+1)%n],sc=side(c),sd=side(d);
      if(sc>=0)out.push(c);
      if((sc>=0)!==(sd>=0)){const t=sc/(sc-sd);out.push([c[0]+(d[0]-c[0])*t,c[1]+(d[1]-c[1])*t])}}
    p=out;if(!p.length)return 0}
  let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}
  return Math.abs(s)/2}
const F={sharp:[],plate:[],over:[],width:[],walk:[],dead:[]};
// 1. angle between two edges at a node < 25 deg
for(let i=0;i<N.length;i++){const A=at(i);if(A.length<2)continue;
  const L=A.map(e=>{const d=dir(e,i);return Math.atan2(d[1],d[0])}).sort((a,b)=>a-b);
  for(let k=0;k<L.length;k++){let d=(L[(k+1)%L.length]-L[k]+Math.PI*2)%(Math.PI*2);
    if(L.length===2)d=Math.min(d,Math.PI*2-d);
    const g=d*180/Math.PI;
    if(g<25)F.sharp.push([+N[i].x,+N[i].z,+g.toFixed(1)])}}
// 2. junction plate (axis square, 20_city.js plateAt) pokes outside the arm carriageways
for(let i=0;i<N.length;i++){if(!(deg[i]>=3||i<100))continue;
  let mw=0;for(const e of at(i))mw=Math.max(mw,e.w);
  const h=i<100?3.6:gridN(i)?3:mw/2+3.5;
  const A=at(i);   // every incident edge: skip edges are ribbons drawn elsewhere (ring, causeway, strip)
  let worst=0;
  for(const c of [[N[i].x-h,N[i].z-h],[N[i].x+h,N[i].z-h],[N[i].x+h,N[i].z+h],[N[i].x-h,N[i].z+h]]){
    let m=1e9;for(const e of A)m=Math.min(m,Math.max(0,dRect(c[0],c[1],e)));
    worst=Math.max(worst,m)}
  if(worst>0.5)F.plate.push([+N[i].x,+N[i].z,+h.toFixed(1),+worst.toFixed(2),i<100?'OQ':''])}
// 3. two carriageways overlapping outside a junction
for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){
  const a=interArea(rectPoly(E[i],0),rectPoly(E[j],0));
  if(a<2)continue;
  const sh=E[i].a===E[j].a||E[i].a===E[j].b||E[i].b===E[j].a||E[i].b===E[j].b;
  let ang=90;
  if(sh){
    const node=(E[i].a===E[j].a||E[i].a===E[j].b)?E[i].a:E[i].b;
    const d1=dir(E[i],node),d2=dir(E[j],node);
    ang=Math.abs(Math.atan2(d1[1],d1[0])-Math.atan2(d2[1],d2[0]))*180/Math.PI;
    ang=Math.min(ang,360-ang)}
  if(sh&&ang>=25)continue;                       // plain junction, the plate covers it
  const mid=(p,q)=>[+((N[p].x+N[q].x)/2).toFixed(1),+((N[p].z+N[q].z)/2).toFixed(1)];
  F.over.push([...mid(E[i].a,E[i].b),...mid(E[j].a,E[j].b),+a.toFixed(1),sh?+ang.toFixed(0):'nonode'])}
// 4. abrupt width change > 1 m at a shared node
for(let i=0;i<N.length;i++){const A=at(i).filter(drawn);
  for(let x=0;x<A.length;x++)for(let y=x+1;y<A.length;y++){
    const d=Math.abs(hw(A[x])-hw(A[y]));
    if(d>1)F.width.push([+N[i].x,+N[i].z,A[x].kind,A[y].kind,+d.toFixed(2),i<100?'OQ':''])}}
// 5. sidewalk band (w/2+2.2 where road() had marg) over another carriageway
const marg=e=>['street','arterial'].includes(e.kind)&&!e.skip&&e.w>=5.5&&!(e.a<100&&e.b<100);
for(const e of E){if(!marg(e))continue;
  for(const f of E){if(f===e||!drawn(f))continue;
    const a=interArea(rectPoly(e,2.2),rectPoly(f,0));
    if(a<2)continue;
    const sh=e.a===f.a||e.a===f.b||e.b===f.a||e.b===f.b;
    if(sh){const node=(e.a===f.a||e.a===f.b)?e.a:e.b;
      const d1=dir(e,node),d2=dir(f,node);
      let ang=Math.abs(Math.atan2(d1[1],d1[0])-Math.atan2(d2[1],d2[0]))*180/Math.PI;
      ang=Math.min(ang,360-ang);
      if(ang>=25)continue}
    const mid=(p,q)=>[+((N[p].x+N[q].x)/2).toFixed(1),+((N[p].z+N[q].z)/2).toFixed(1)];
    F.walk.push([...mid(e.a,e.b),...mid(f.a,f.b),+a.toFixed(1)])}}
// 6. dead end in the open: degree-1 node with no collider and no road within 18 m
const C=GH.city.colliders;
for(let i=0;i<N.length;i++){if(deg[i]!==1)continue;
  const n=N[i];let box=0,road=0;
  for(const b of C.query(n.x,n.z,18)||[]){if(b.maxy>0.4&&b.miny<3)box++}
  for(const e of E)if(e!==at(i)[0]&&dRect(n.x,n.z,e,10)<0)road++;
  if(!box&&!road)F.dead.push([+n.x,+n.z])}
return JSON.stringify(F)})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    r = await g.js(JS)
    if not r or not r.startswith('{'):
        print('FAIL js', r); return
    F = json.loads(r)
    names = [('sharp', 'goc than hon 25 do'), ('plate', 'mieng nga tu choi ra ngoai >0.5m'),
             ('over', 'long duong chong nhau ngoai nga tu'), ('width', 'do rong doi dot ngot >1m'),
             ('walk', 'via he de len long duong'), ('dead', 'duong cut giua cho trong')]
    bad = 0
    for k, label in names:
        v = F[k]
        oq = [r for r in v if r[-1] == 'OQ']          # Old Quarter squares: design, kept unchanged
        rest = [r for r in v if r[-1] != 'OQ']
        print(('FAIL' if rest else 'PASS'), k, label, len(rest), 'OQ(thiet ke):', len(oq))
        for row in rest[:40]:
            print('   ', row)
        bad += len(rest)
    print('TONG_LOI', bad)
# Ghostwall: at 16 Old Quarter junctions every collider block must show geometry.
# Hairline slits (<0.25 m) have no wall by design and are skipped; wider slits
# carry a real LI.gapWall and are measured like any other block. The two fake
# blocks installed below must be the ONLY blocks caught without geometry.
# Prints exactly one line: == ghostwall: PASS | FAIL   (GWDEBUG=1 for detail)
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
MEAS = """(()=>{try{const X0=%f,Z0=%f,RR=24;GH.player.teleport(X0,Z0,0);for(let i=0;i<25;i++)__step(1/60);__render();
  if(!window.__fake){__fake=1;const f1=GH.city.colliders.add([505,0,-240],[506.5,1.1,-236]);f1.soft=true;f1.__fake=1;
    const f2=GH.city.colliders.add([500,0,-251],[502,9,-248.5]);f2.__fake=1}
  const B=GH.city.colliders.items.filter(o=>o.maxy>.5&&o.miny<1.6&&o.maxx>X0-RR&&o.minx<X0+RR&&o.maxz>Z0-RR&&o.minz<Z0+RR&&o.maxx-o.minx<70&&o.maxz-o.minz<70);
  const g=new Map(),S=2,key=(a,b)=>a*100003+b,D=RR+75;let root=GH.city.group;while(root.parent)root=root.parent;root.updateMatrixWorld(true);
  const add=(x,y,z)=>{if(y<.25||y>60||x<X0-D||x>X0+D||z<Z0-D||z>Z0+D)return false;const k=key(Math.floor(x/S),Math.floor(z/S));let a=g.get(k);if(!a)g.set(k,a=[]);a.push(x,z);return true};
  const dbg={fm:0,fi:0,fs:0,ft:0,fk:0,samp:[]};let curF=false;
  // traverse (NOT traverseVisible): 39_trim.js hides the source LI.* batches and
  // draws packed copies holding only the instances inside the view wedge, so a
  // visible-only walk misses geometry outside the camera wedge. The hidden
  // sources keep the FULL instance data — geometry presence, not draw state.
  root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||o.isSkinnedMesh)return;curF=/^LI[.]facade/.test(o.name||'');if(curF){dbg.fm++;dbg.fi+=o.isInstancedMesh?o.count:1;if(dbg.samp.length<4)dbg.samp.push(o.name+' vis='+o.visible+' cnt='+o.count+' mw='+o.matrixWorld.elements.slice(12,15).map(v=>v.toFixed(1)).join(','))}const p=o.geometry.attributes.position,e=o.matrixWorld.elements,n=o.isInstancedMesh?o.count:1,M=o.isInstancedMesh?o.instanceMatrix.array:null;
    for(let i=0;i<n;i++){const q=i*16;if(M&&(Math.abs(e[0]*M[q+12]+e[8]*M[q+14]+e[12]-X0)>D||Math.abs(e[2]*M[q+12]+e[10]*M[q+14]+e[14]-Z0)>D)){if(curF)dbg.fs++;continue}for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j);if(M){const X=M[q]*x+M[q+4]*y+M[q+8]*z+M[q+12],Y=M[q+1]*x+M[q+5]*y+M[q+9]*z+M[q+13];z=M[q+2]*x+M[q+6]*y+M[q+10]*z+M[q+14];x=X;y=Y}if(curF)dbg.ft++;const ok=add(e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]);if(curF&&ok){dbg.fk++;if(dbg.samp.length<10)dbg.samp.push('KEEP '+x.toFixed(1)+','+y.toFixed(1)+','+z.toFixed(1))}}}});
  let bad=0;const fk=[],seenBad=[];
  for(const o of B){const lx=o.maxx-o.minx,lz=o.maxz-o.minz;
    if(o.slit&&Math.min(lx,lz)<0.25)continue;   // hairline slit: no wall by design
    const small=o.maxy<2.5,nx=small?Math.max(1,Math.round(lx/1.1)):1,nz=small?Math.max(1,Math.round(lz/1.1)):1;
    let miss=0;
    if(o.prop){ // dressing prop collider: merged boxes (bike rows) span visual gaps; presence inside the box is enough
      const E=.3,x0=o.minx-E,x1=o.maxx+E,z0=o.minz-E,z1=o.maxz+E;let hit=false;
      for(let a=Math.floor(x0/S);a<=Math.floor(x1/S)&&!hit;a++)for(let b=Math.floor(z0/S);b<=Math.floor(z1/S)&&!hit;b++){const L=g.get(key(a,b));if(L)for(let i=0;i<L.length;i+=2)if(L[i]>x0&&L[i]<x1&&L[i+1]>z0&&L[i+1]<z1){hit=true;break}}
      if(!hit)miss=1}else{
    for(let u=0;u<nx;u++)for(let w=0;w<nz;w++){const E=.3,x0=o.minx+lx*u/nx-E,x1=o.minx+lx*(u+1)/nx+E,z0=o.minz+lz*w/nz-E,z1=o.minz+lz*(w+1)/nz+E;let hit=false;
      for(let a=Math.floor(x0/S);a<=Math.floor(x1/S)&&!hit;a++)for(let b=Math.floor(z0/S);b<=Math.floor(z1/S)&&!hit;b++){const L=g.get(key(a,b));if(L)for(let i=0;i<L.length;i+=2)if(L[i]>x0&&L[i]<x1&&L[i+1]>z0&&L[i+1]<z1){hit=true;break}}
      if(!hit){miss++;if(!window.__gwMiss&&o.maxy>=2.5)window.__gwMiss='CELLMISS '+o.minx+' '+o.maxx+' '+o.minz+' '+o.maxz+' h='+o.maxy}}
    if(!small&&lx>1.5&&lz>1.5&&!o.slit){const side=[0,0,0,0],E=.45;for(let a=Math.floor((o.minx-E)/S);a<=Math.floor((o.maxx+E)/S);a++)for(let b=Math.floor((o.minz-E)/S);b<=Math.floor((o.maxz+E)/S);b++){const L=g.get(key(a,b));if(L)for(let i=0;i<L.length;i+=2){const x=L[i],z=L[i+1];if(x<o.minx-E||x>o.maxx+E||z<o.minz-E||z>o.maxz+E)continue;if(x<o.minx+E)side[0]=1;if(x>o.maxx-E)side[1]=1;if(z<o.minz+E)side[2]=1;if(z>o.maxz-E)side[3]=1}}for(const k of side)if(!k){miss++;if(!window.__gwSide)window.__gwSide='SIDEMISS '+o.minx+' side='+side.join('')+' missNow='+miss}}
    }
    if(miss){if(o.__fake){if(!o.__fdone){o.__fdone=1;fk.push(o.minx.toFixed(1)+','+o.minz.toFixed(1))}}
      else{bad++;let nv=0;for(let a=Math.floor((o.minx-1)/S);a<=Math.floor((o.maxx+1)/S);a++)for(let b=Math.floor((o.minz-1)/S);b<=Math.floor((o.maxz+1)/S);b++){const L=g.get(key(a,b));if(L)for(let i=0;i<L.length;i+=2)if(L[i]>=o.minx-1&&L[i]<=o.maxx+1&&L[i+1]>=o.minz-1&&L[i+1]<=o.maxz+1)nv++}
        if(!window.__gwProbe){const x0=o.minx-.3,x1=o.maxx+.3,z0=o.minz-.3,z1=o.maxz+.3;let cells=0,verts=0,xt=0,zt=0,both=0,ex='';
          for(let a=Math.floor(x0/S);a<=Math.floor(x1/S);a++)for(let b=Math.floor(z0/S);b<=Math.floor(z1/S);b++){cells++;const L=g.get(key(a,b));if(!L)continue;verts+=L.length>>1;for(let i=0;i<L.length;i+=2){const px=L[i]>x0&&L[i]<x1,pz=L[i+1]>z0&&L[i+1]<z1;if(px)xt++;if(pz)zt++;if(px&&pz){both++;if(!ex)ex=L[i]+','+L[i+1]}}}
          window.__gwProbe='rect '+o.minx+' '+o.maxx+' '+o.minz+' '+o.maxz+' h='+o.maxy+' box['+x0+','+x1+']x['+z0+','+z1+'] cells='+cells+' verts='+verts+' xt='+xt+' zt='+zt+' both='+both+' ex='+ex}
        seenBad.push([o.minx,o.maxx,o.minz,o.maxz,o.miny,o.maxy,miss,nx*nz,o.slit?1:0,nv].map(v=>typeof v==='number'?+v.toFixed(1):v).join(' '))}}
  }
  window.__gwReal+=bad;window.__gwFake.push(...fk);window.__gwSeen.push(...seenBad);
  return JSON.stringify({bad:bad,fk:fk,dbg:dbg})}catch(e){return 'LOI '+e.stack}})()"""


async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("window.__gwReal=0;window.__gwFake=[];window.__gwSeen=[];0")
    q = os.environ.get('Q')
    for _ in range(8):
        cur = await g.js("(()=>{const p=GH.addons.find(a=>a.id==='perf');return String(localStorage.getItem('hanoi36_gfx'))+' '+(p?Object.keys(p).join(','):'')})()")
        if not q or cur.split(' ')[0].strip('"') == q or ('"' + q + '"') in cur: break
        await g.js("PILOT.tap('F4');for(let i=0;i<5;i++)__step(1/60);0"); await asyncio.sleep(.2)
    J = json.loads(await g.js("JSON.stringify(GH.city.roads.nodes.filter(n=>n.x>400&&n.x<800&&n.z>-420&&n.z<-60).sort((a,b)=>Math.hypot(a.x-506,a.z+246)-Math.hypot(b.x-506,b.z+246)).map(n=>[n.x,n.z]).slice(0,40))"))
    loi = ''
    for x, z in J[:16]:
        r = await g.js(MEAS % (x, z))
        if os.environ.get('GWDEBUG'): print(x, z, r)
        if str(r).startswith('LOI'): loi = r; break
    if os.environ.get('GWDEBUG'):
        print('probe', await g.js("String(window.__gwProbe)"))
        print('missmark', await g.js("String(window.__gwMiss)+' || '+String(window.__gwSide)"))
    real = await g.js("window.__gwReal")
    fake = json.loads(await g.js("JSON.stringify(window.__gwFake)"))
    seen = json.loads(await g.js("JSON.stringify(window.__gwSeen)"))
    if os.environ.get('GWDEBUG'): print('real', real, 'fake', fake, 'seen', seen)
    ok = (not loi) and real == 0 and len(set(fake)) == 2
    print('== ghostwall:', 'PASS' if ok else 'FAIL')
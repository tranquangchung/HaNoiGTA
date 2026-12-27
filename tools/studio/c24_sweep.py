# code24 extended sweep. MODE=drive: every road edge, BOTH directions, 5 lanes (middle,
# both kerbs, both pavement edges). MODE=foot: walk the pavement lane of each edge on
# foot. MODE=spots: walk-ring probe at landmark / mission-spot / dock / station points.
# MODE=pts (q49 fix G): drive each VIEC crash point + auto shore/grass/under-bridge
# samples from 4 directions; Q=low|med covers both graphics levels.
# Every sudden stop reports coords, nearest colliders, whether they have drawn geometry.
# PART=i/N splits the work; each run must stay < 100 s.
import os, json, time
from lib import *

MODE = os.environ.get('MODE', 'drive')
Q = os.environ.get('Q', 'low')          # low|high graphics
NIGHT = os.environ.get('NIGHT', '0')

PRE = ("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};GH.state.dayT=%s;"
       "{const p=GH.addons.find(a=>a.id==='perf');try{(p.setQuality||p.set||(()=>{}))('%s')}catch(e){};if('%s'==='low')GH.lowfx=true;1}"
       % ('.85' if NIGHT == '1' else '.3', Q, Q))

# ---- shared in-page helpers -------------------------------------------------
HELPERS = """(()=>{const W=GH.city;
  window.__near=(X,Z,R,H)=>{const out=[];H=H||0;const S=2,g=new Map(),key=(a,b)=>a*100003+b;
    const add=(x,y,z)=>{if(y<.2||y>40)return;const k=key(Math.floor(x/S),Math.floor(z/S));if(!g.has(k))g.set(k,[x,z])};
    let root=W.group;while(root.parent)root=root.parent;root.updateMatrixWorld(true);
    root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||o.isSkinnedMesh)return;
      let q=o,vis=true;while(q){if(!q.visible){vis=false;break}q=q.parent}if(!vis)return;
      const pa=o.geometry.attributes.position,e=o.matrixWorld.elements,n=o.isInstancedMesh?o.count:1,Mi=o.isInstancedMesh?o.instanceMatrix.array:null;
      for(let i=0;i<n;i++){const k2=i*16;
        if(Mi){const wx=e[0]*Mi[k2+12]+e[8]*Mi[k2+14]+e[12],wz=e[2]*Mi[k2+12]+e[10]*Mi[k2+14]+e[14];if((wx-X)**2+(wz-Z)**2>(R+15)**2)continue}
        for(let j=0;j<pa.count;j++){let x=pa.getX(j),y=pa.getY(j),z=pa.getZ(j);
          if(Mi){const XX=Mi[k2]*x+Mi[k2+4]*y+Mi[k2+8]*z+Mi[k2+12],YY=Mi[k2+1]*x+Mi[k2+5]*y+Mi[k2+9]*z+Mi[k2+13];
            z=Mi[k2+2]*x+Mi[k2+6]*y+Mi[k2+10]*z+Mi[k2+14];x=XX;y=YY}
          const wx=e[0]*x+e[4]*y+e[8]*z+e[12],wz=e[2]*x+e[6]*y+e[10]*z+e[14];
          if((wx-X)**2+(wz-Z)**2<(R+15)**2)add(wx,y,wz)}}});
    const shape=(o)=>{for(let a=Math.floor((o.minx-.5)/S);a<=Math.floor((o.maxx+.5)/S);a++)
      for(let b=Math.floor((o.minz-.5)/S);b<=Math.floor((o.maxz+.5)/S);b++){const L=g.get(key(a,b));
        if(L&&L[0]>=o.minx-.5&&L[0]<=o.maxx+.5&&L[1]>=o.minz-.5&&L[1]<=o.maxz+.5)return true}return false};
    const gap=(v,b)=>{let m=9;const s=Math.sin(v.heading),c=Math.cos(v.heading);
      for(let i=-3;i<=3;i++)for(const k of [-.35,0,.35]){const x=v.x+s*i*.3+c*k,z=v.z+c*i*.3-s*k;
        m=Math.min(m,Math.hypot(x-Math.max(b.minx,Math.min(x,b.maxx)),z-Math.max(b.minz,Math.min(z,b.maxz))))}return m};
    let gpm=null;try{const d=GH.addons.find(a=>a.id==='dressing');if(d&&d.groundPoints){gpm=[];for(const gp of d.groundPoints())if((gp[1]-X)**2+(gp[2]-Z)**2<(R+10)**2)gpm.push(gp)}}catch(e){}
    const propSeen=(o)=>{if(!gpm)return null;for(const gp of gpm)if(gp[1]>=o.minx-.6&&gp[1]<=o.maxx+.6&&gp[2]>=o.minz-.6&&gp[2]<=o.maxz+.6)return gp[0];return false};
    for(const o of W.colliders.query(X,Z,R)){if(o.miny>=1.7)continue;
      const ps=o.prop?propSeen(o):null;
      out.push({b:[o.minx|0,o.maxx|0,o.minz|0,o.maxz|0],y:[+(o.miny||0).toFixed(1),+(o.maxy||0).toFixed(1)],
        k:o.prop||(o.soft?'soft':'plain'),shape:(ps?1:(o.prop?(ps===false?0:shape(o)):shape(o))),low:o.maxy<=.25?1:0,
        gap:+gap({x:X,z:Z,heading:H},o).toFixed(2)})}
    for(const t of ((GH.traffic&&GH.traffic.peds)||[]))if(typeof t.x==='number'&&(t.x-X)**2+(t.z-Z)**2<R*R)out.push({k:'ped',b:[t.x-.3|0,t.x+.3|0,t.z-.3|0,t.z+.3|0],shape:1,gap:0});
    for(const k2 in GH.traffic){const L=GH.traffic[k2];if(!Array.isArray(L))continue;
      for(const t of L)if(t&&typeof t.x==='number'&&(t.x-X)**2+(t.z-Z)**2<R*R)out.push({k:k2,b:[t.x|0,t.x|0,t.z|0,t.z|0],shape:1,gap:0})}
    try{const pu=GH.pursuit;if(pu&&pu.rb&&pu.rb.on)for(const c of pu.rb.circles||[])if((c.x-X)**2+(c.z-Z)**2<R*R)out.push({k:'police',b:[c.x|0,c.x|0,c.z|0,c.z|0],shape:1,gap:0})}catch(e){}
    return out};return 1})()"""

# ---- ride one edge lane (phantom __ride, extended) ---------------------------
RIDE = """(()=>{const e=__E[%d],o=[],h=e.w/2;let m=0;
  for(const [f,r] of LANES){const q=__ride(%d,f,r);if(q.lost)return {lost:1};m+=q.m;o.push(...q.out)}
  return {o,m,l:0}})()"""

SETUP = """(()=>{const R=GH.city.roads,N=R.nodes,E=R.edges;
  window.__E=E.map(e=>({a:N[e.a],b:N[e.b],w:e.w||6})).filter(e=>e.a&&e.b&&Math.hypot(e.a.x-e.b.x,e.a.z-e.b.z)>12);
  const gap=(v,b)=>{let m=9;const s=Math.sin(v.heading),c=Math.cos(v.heading);for(let i=-3;i<=3;i++)for(const k of [-.35,0,.35]){const x=v.x+s*i*.3+c*k,z=v.z+c*i*.3-s*k;m=Math.min(m,Math.hypot(x-Math.max(b.minx,Math.min(x,b.maxx)),z-Math.max(b.minz,Math.min(z,b.maxz))))}return m};
  window.__ride=(k,off,rev)=>{const e=__E[k],p=rev?e.b:e.a,q=rev?e.a:e.b,L=Math.hypot(q.x-p.x,q.z-p.z),ux=(q.x-p.x)/L,uz=(q.z-p.z)/L,s=GH.player.state,v=s.vehicle&&s.vehicle.state;if(!v)return {lost:1};
    s.health=100;v.x=p.x+ux*4-uz*off;v.z=p.z+uz*4+ux*off;v.heading=Math.atan2(ux,uz);v.vx=ux*12;v.vz=uz*12;v.speed=12;s.x=v.x;s.z=v.z;
    if(!v.__trap){v.__trap=1;for(const k3 of ['vx','vz']){let val=v[k3];Object.defineProperty(v,k3,{configurable:true,enumerable:true,get:()=>val,set:(q)=>{if(Math.abs(q)<Math.abs(val)-1.2)(window.__who=window.__who||[]).push(val.toFixed(1)+'>'+q.toFixed(1)+' '+new Error().stack.split(String.fromCharCode(10)).slice(2,4).map(l=>(l.match(/([\w-]+\.js[^)]*?:\d+):\d+/)||[l,l])[1]).join(' < '));val=q}})}}
    let prev=12;const N=Math.min(400,(L-8)/12*60|0),out=[];
    for(let i=0;i<N;i++){window.__who=[];window.__step(1/60);const sp=Math.hypot(v.vx,v.vz);
      if(prev-sp>3){if(i>3){out.push([v.x|0,v.z|0,+prev.toFixed(0),+sp.toFixed(0),(window.__who||[]).slice(0,2).join(' | '),window.__near(v.x,v.z,5,v.heading).sort((a,b)=>a.gap-b.gap).slice(0,8)])}
        return {out,m:Math.hypot(v.x-p.x,v.z-p.z)}}
      prev=sp}
    return {out,m:L}};return __E.length})()"""

# ---- walk one edge lane on foot ----------------------------------------------
WALK = """(()=>{const e=__E[%d],off=%f,rev=%d;
  const p=rev?e.b:e.a,q=rev?e.a:e.b,L=Math.hypot(q.x-p.x,q.z-p.z),ux=(q.x-p.x)/L,uz=(q.z-p.z)/L;
  const s=GH.player.state;if(s.vehicle){GH.player.state.onFoot=true;s.vehicle=null}
  GH.player.teleport(p.x+ux*3-uz*off,p.z+uz*3+ux*off,Math.atan2(ux,uz));
  s.health=100;s.onFoot=true;GH.player.camera.yaw=Math.atan2(ux,uz);
  PILOT.hold('ArrowUp',1);PILOT.hold('ShiftLeft',1);
  let far=0,stuck=0,px=s.x,pz=s.z;
  for(let i=0;i<Math.min(900,L/2.2*60|0);i++){s.health=100;window.__step(1/60);
    const d=Math.hypot(s.x-p.x- -uz*off*0,s.z-p.z);far=Math.max(far,Math.hypot(s.x-(p.x-uz*off),s.z-(p.z+ux*off)));
    if(i>60&&Math.hypot(s.x-px,s.z-pz)<0.015){stuck++;if(stuck>90)break}else stuck=0;
    px=s.x;pz=s.z}
  PILOT.hold('ArrowUp',0);PILOT.hold('ShiftLeft',0);
  const end=[s.x|0,s.z|0];
  if(stuck>90)return {stuck:[+s.x.toFixed(1),+s.z.toFixed(1)],far:+far.toFixed(1),end,near:window.__near(s.x,s.z,5,s.heading).slice(0,4)};
  return {far:+far.toFixed(1),end}})()"""

# ---- MODE=pts (q49 fix G): targeted 4-direction drives ----------------------
MOUNT49 = """(()=>{try{
  const s=GH.player.state;if(s.onFoot)PILOT.tapE();for(let i=0;i<30;i++)__step(1/60);
  GH.police.heatCap=0;GH.police.setHeat?GH.police.setHeat(0):(GH.police.heat=0);
  if(!GH.traffic.__frozen){GH.traffic.update=function(){};GH.traffic.__frozen=1}
  const ca=GH.addons.find(a=>a.id==='coords');if(ca&&ca.start)ca.start();
  return JSON.stringify({veh:!!s.vehicle})}catch(e){return 'LOI '+e.stack}})()"""

DRIVE49 = """(()=>{const X=%f,Z=%f,ux=%f,uz=%f,R0=%f;
  const sx=X+ux*R0,sz=Z+uz*R0;
  const s=GH.player.state;let v=s.vehicle&&s.vehicle.state;
  // shore points sit in water: a drive can end in a splash-death respawn on
  // foot, so re-mount before the next direction instead of failing the point
  if(!v){PILOT.tapE();for(let i=0;i<12;i++)__step(1/60);v=s.vehicle&&s.vehicle.state}
  if(!v)return{t:'skip'};
  if(GH.city.waterAt(sx,sz,GH.city.groundY(sx,sz)+.2))return{t:'skip'};
  v.x=sx;v.z=sz;v.heading=Math.atan2(-ux,-uz);v.vx=v.vz=v.speed=0;
  v.y=GH.city.groundY(sx,sz)+.2;s.x=sx;s.z=sz;s.health=100;s.dead=false;
  const ca=GH.addons.find(a=>a.id==='coords');if(ca&&ca.start)ca.start();
  const na=GH.addons.find(a=>a.id==='nails');if(na&&na.fixFlat)na.fixFlat();
  // townEdge (30_player.js): roads+/-170 m clamp with its own toast — a designed
  // soft boundary, not an invisible wall; flag stops sitting on it as 'edge'
  let EB=null;
  try{const N=(GH.city.roads&&GH.city.roads.nodes)||[];
    if(N.length){EB=[1e9,-1e9,1e9,-1e9];
      for(const n of N){EB[0]=Math.min(EB[0],n.x-170);EB[1]=Math.max(EB[1],n.x+170);EB[2]=Math.min(EB[2],n.z-170);EB[3]=Math.max(EB[3],n.z+170)}}}catch(e){}
  const atEdge=v=>!!EB&&(Math.abs(v.x-EB[0])<.05||Math.abs(v.x-EB[1])<.05||Math.abs(v.z-EB[2])<.05||Math.abs(v.z-EB[3])<.05);
  let steps=0,prev=v.speed,slow=0,minD=1e9,ev=null,px=v.x,pz=v.z;
  PILOT.hold('ArrowUp',1);
  while(steps<360){__step(1/30);steps++;
    s.health=100;
    const d=Math.hypot(v.x-X,v.z-Z);if(d<minD)minD=d;
    // >5 m in one 1/30 s step = respawn teleport, not physics: the drown-death
    // spike at the spawn point used to register as a bump at the point (10,-64)
    const jump=Math.hypot(v.x-px,v.z-pz);const ox=px,oz=pz;px=v.x;pz=v.z;
    if(jump>5){ev={t:'skip',why:'respawn',min:+minD.toFixed(1)};break}
    const dv=prev-v.speed;prev=v.speed;
    // water drag also spikes dv: check the splash FIRST so a bike rolling into
    // the shallows is a skip, never a phantom "bump" (930,-1156 from S)
    if(GH.city.waterAt(v.x,v.z,v.y)){ev={t:'splash',min:+minD.toFixed(1),x:+v.x.toFixed(1),z:+v.z.toFixed(1)};break}
    // only judge the POINT: a spike far from it (minD>=6) is a river death /
    // respawn ghost or an unrelated snag 20 m out — not this point's verdict
    if(dv>3&&!s.dead&&minD<6){
      // the bounce moves the bike ~3 m off the box it hit (930,-1156: stop 3.3 m
      // from the named bank box), so probe the whole pre->post-bounce segment
      let hit=null;
      for(let t=0;t<=5;t++){
        const qx=ox+(v.x-ox)*t/5,qz=oz+(v.z-oz)*t/5;
        for(const o of GH.city.colliders.query(qx,qz,2)||[]){
          const dx=Math.max(o.minx-qx,0,qx-o.maxx),dz=Math.max(o.minz-qz,0,qz-o.maxz);
          const dd=Math.hypot(dx,dz);
          const ok=!!(o.name||o.prop||o.rail||(o.slit&&Math.min(o.maxx-o.minx,o.maxz-o.minz)>0.25))&&o.vis!==0;
          if(ok&&dd<1.2&&(!hit||dd<hit.d))hit={id:o.id,n:o.name||o.prop||'rail',d:+dd.toFixed(2)}}}
      ev={t:'bump',dv:+dv.toFixed(1),min:+minD.toFixed(1),x:+v.x.toFixed(1),z:+v.z.toFixed(1),hit:hit,edge:atEdge(v)?1:0};break}
    if(v.speed<1.5&&steps>90&&minD<6){if(++slow>75){ev={t:'stuck',min:+minD.toFixed(1),x:+v.x.toFixed(1),z:+v.z.toFixed(1)};break}else continue}
    else slow=0;
    if(steps>45&&minD<10&&d>minD+15)break}
  PILOT.hold('ArrowUp',0);v.vx=v.vz=v.speed=0;
  return ev||{t:'through',min:+minD.toFixed(1),x:+v.x.toFixed(1),z:+v.z.toFixed(1)}})()"""

# collider dump near a stop: id/bounds/name/prop/vis — the toast fix reads id+name
COL49 = """(()=>{try{const X=%f,Z=%f,out=[];
  for(const o of GH.city.colliders.query(X,Z,4)){
    const dx=Math.max(o.minx-X,0,X-o.maxx),dz=Math.max(o.minz-Z,0,Z-o.maxz);
    // ok = a collider the player can SEE or that names itself: city name, prop
    // kind (toast map), rail, or a slit wall wide enough to draw a gapWall box
    const ok=!!(o.name||o.prop||o.rail||(o.slit&&Math.min(o.maxx-o.minx,o.maxz-o.minz)>0.25));
    out.push({id:o.id,b:[o.minx,o.maxx,o.minz,o.maxz].map(v=>+v.toFixed(1)),
      y:[+(o.miny||0).toFixed(2),+(o.maxy||0).toFixed(2)],
      name:o.name||null,prop:o.prop||null,soft:!!o.soft,rail:!!o.rail,slit:!!o.slit,
      vis:(o.vis===undefined?'-':o.vis),d:+Math.hypot(dx,dz).toFixed(2),ok:ok?1:0})}
  return JSON.stringify(out)}catch(e){return 'LOI '+e.stack}})()"""

PTS_GEN = """(()=>{try{const C=GH.city,P=[];
  for(const p of [[161,-163],[162,-163],[347,-163],[391,-164],[849,-164],[-420,123],[-438,314],[947,-169],[951,-169],[-418,491]])P.push([p[0],p[1],'viec']);
  const gy=(x,z)=>C.groundY(x,z)+.2,w=(x,z)=>C.waterAt(x,z,gy(x,z));
  const offs=[[7,0],[-7,0],[0,7],[0,-7],[5,5],[-5,5],[5,-5],[-5,-5]];
  let sh=0;
  for(let x=-680;x<=1480&&sh<26;x+=46)for(let z=-1260;z<=1260&&sh<26;z+=52){
    if(w(x,z))continue;let near=0;
    for(const o of offs)if(w(x+o[0],z+o[1])){near=1;break}
    if(near){P.push([x,z,'shore']);sh++}}
  let gr=0;
  for(let x=-680;x<=1480&&gr<12;x+=115)for(let z=-1260;z<=1260&&gr<12;z+=137){
    if(w(x,z))continue;
    if(C.offRoad(x,z)>14){P.push([x,z,'grass']);gr++}}
  try{const lb=C.pois.longBien;if(lb&&lb.x0!==undefined)
    for(let x=lb.x0+20;x<=lb.x1-20;x+=60)P.push([x,lb.z!==undefined?lb.z:-160,'underbridge'])}catch(e){}
  return JSON.stringify(P)}catch(e){return 'LOI '+e.stack}})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js(HELPERS)
    i, n = (int(v) for v in os.environ.get('PART', '0/1').split('/'))
    T = time.time(); SECS = float(os.environ.get('SECS', '70'))
    if MODE == 'spots':
        pts = await g.js("""(async()=>{try{const P=[],po=GH.city.pois;
          for(const k in po){const p=po[k];if(typeof p.x==='number'&&typeof p.z==='number')P.push([k,+p.x,+p.z]);
            else if(p.rx)P.push([k+'shoreE',p.x+p.rx+8,p.z]);else if(p.x0!==undefined)P.push([k+'a',p.x0+10,p.z]),P.push([k+'b',p.x1-10,p.z]);}
          try{const b=GH.addons.find(a=>a.id==='boats');for(const d of b.docks)P.push(['dock',d.land.x,d.land.z])}catch(e){}
          try{const f=GH.addons.find(a=>a.id==='fuel');if(f.stations)for(const s of f.stations)P.push(['fuel',s.x,s.z])}catch(e){}
          try{const m=await import('/src/addons/metro.js');if(m.STATIONS)for(const s of m.STATIONS)P.push(['metro',s.x!==undefined?s.x:s.z,s.z!==undefined?s.z:s.x])}catch(e){}
          try{const sd=await import('/src/addons/story_data.js');for(const k in sd.SPOTS){const r=GH.story.debug.resolveSpot(k);if(r)P.push(['spot:'+k,r.x,r.z])}}catch(e){}
          return JSON.stringify(P)}catch(e){return 'LOI '+e.stack}})()""")
        if str(pts).startswith('LOI'): print(pts); return
        P = json.loads(pts)
        print('spot points:', len(P))
        bad = 0
        for k, (nm, x, z) in enumerate(P):
            if k < i * len(P) // n or k >= (i + 1) * len(P) // n: continue
            if time.time() - T > SECS: print('TIME CUT at', k); break
            r = await g.js("""(()=>{const X=%f,Z=%f;const out=[];
              for(let d=0;d<4;d++){const H=d*1.5708;const s=GH.player.state;
                GH.player.teleport(X,Z,H);s.health=100;s.onFoot=true;if(s.vehicle)s.vehicle=null;
                GH.player.camera.yaw=H;PILOT.hold('ArrowUp',1);
                let px=s.x,pz=s.z,st=0;
                for(let i=0;i<150;i++){s.health=100;window.__step(1/60);
                  if(i>45&&Math.hypot(s.x-px,s.z-pz)<0.015){st++;if(st>60)break}else st=0;px=s.x;pz=s.z}
                PILOT.hold('ArrowUp',0);
                if(st>50)out.push([+s.x.toFixed(1),+s.z.toFixed(1),window.__near(s.x,s.z,4,s.heading).slice(0,3)])}
              return JSON.stringify(out)})()""" % (x, z))
            r = json.loads(r)
            for sx, sz, near in r:
                bad += 1
                print('STUCK spot %s (%.0f,%.0f) at %.1f,%.1f' % (nm, x, z, sx, sz))
                for c in near: print('    ', c)
                await g.js("GH.player.teleport(%f,%f,0);for(let i=0;i<15;i++)__step(1/60);1" % (sx, sz))
                await snap(g, 'spot_%s_%.0f_%.0f' % (nm, sx, sz))
        print('== c24_sweep spots part %d/%d: %d stuck' % (i, n, bad))
        return
    if MODE == 'pts':
        # q49 fix G: drive-through probe at suspicious points. WHY the old modes
        # missed the VIEC crash points: (a) drive mode only COASTS along road-node
        # edges and its invisible() rule ignores any contact with drawn geometry,
        # so a named real obstacle (wall/tree/lamp) was silently accepted; (b) the
        # detector needs a >3 m/s per-frame drop — a corner jam never spikes;
        # (c) spots mode walks on foot and never samples shore/grass/under-bridge;
        # (d) Q defaults to low only. Here: real-key 4-direction drives through
        # each point, bump OR 2.5 s stuck both reported, colliders dumped WITH
        # id/name/prop/vis so the toast fix (32_vehicles.js) can be verified.
        m = await g.js(MOUNT49)
        if str(m).startswith('LOI'): print('MOUNT:', str(m)[:200]); return
        gen = await g.js(PTS_GEN)
        if str(gen).startswith('LOI'): print('GEN:', str(gen)[:300]); return
        P = json.loads(gen)
        print('pts:', len(P), 'Q=%s' % Q)
        bad = 0
        for k, (x, z, tag) in enumerate(P):
            if k < i * len(P) // n or k >= (i + 1) * len(P) // n: continue
            if time.time() - T > SECS: print('TIME CUT at', k, tag); break
            evs = []
            for d, (ux, uz) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
                r = await g.js(DRIVE49 % (x, z, ux, uz, 22.0))
                if not isinstance(r, dict) or 't' not in r: print('SKIP %s %s,%s from %s (%s)' % (tag, x, z, 'NESW'[d], str(r)[:60])); continue
                if r['t'] == 'through': continue
                if r['t'] == 'skip': print('SKIP %s %s,%s from %s (%s)' % (tag, x, z, 'NESW'[d], r.get('why', 'water start'))); continue
                if r['t'] == 'splash': print('SKIP %s %s,%s from %s (drove into water)' % (tag, x, z, 'NESW'[d])); continue
                r['dir'] = d; evs.append(r)
            if not evs: print('PASS %s,%s [%s]' % (x, z, tag)); continue
            r = evs[0]
            dump = json.loads(await g.js(COL49 % (r['x'], r['z'])) or '[]')
            # SEEN = every collider touching the stop is drawn/named (a real
            # obstacle, toast names it); BAD = invisible wall or no collider.
            near = [c for c in dump if c['d'] <= 1.0]
            phantom = [c for c in near if not c['ok'] or c['vis'] == 0]
            # a bump explained by a drawn/named box on the bounce segment, or by
            # the town-edge clamp (its own toast), counts as SEEN
            bumps = [e for e in evs if e['t'] == 'bump']
            hits = [e.get('hit') for e in bumps]
            edges = [e.get('edge') for e in bumps]
            explained = bool(bumps) and all(h or ed for h, ed in zip(hits, edges))
            verdict = 'BAD' if (phantom or (not near and not explained)) else 'SEEN'
            bad += verdict == 'BAD'
            print('%s %s %s,%s [%s] at %s,%s min %s dirs %s hits %s edge %s' % (
                verdict, '+'.join(e['t'] for e in evs).upper(), x, z, tag,
                r['x'], r['z'], r.get('min'),
                ''.join('NESW'[e['dir']] for e in evs), hits, edges))
            for c in dump: print('    COL', c)
            await snap(g, 'q49pts_%s_%d_%d' % (tag.lower(), x, z))
        print('== c24_sweep pts part %d/%d: %d BAD events, Q=%s' % (i, n, bad, Q))
        return
    nedges = await g.js(SETUP)
    rides = dist = 0; stops = []; seen = []
    if MODE == 'drive':
        lanes = '[[-%s+.5,0],[%s+1.2,0],[-%s-1.2,0],[%s+2.6,1],[-%s-2.6,1]]' % ('h', 'h', 'h', 'h', 'h')
        edges = [int(v) for v in os.environ['EDGES'].split(',')] if 'EDGES' in os.environ else range(i, nedges, n)
        for k in edges:
            if time.time() - T > SECS: print('TIME CUT at edge', k); break
            raw = await g.js((RIDE % (k, k)).replace('LANES', lanes))
            if not isinstance(raw, dict): print('JS:', str(raw)[:300]); break
            r = raw
            if r.get('lost'): print('LOST BIKE at edge', k); break
            rides += 5; dist += r['m']; stops += r['o']
        # a stop is "invisible" when the nearest thing is >0.3 m away or has no geometry
        dyn = ('ped', 'scooters', 'cyclos', 'cars', 'buses')
        def invisible(s):
            near = s[5]
            if 'nails.js' in s[4]: return False   # flat-tire zone speed cap: intended gameplay
            if '25_traffic.js' in s[4]: return False   # NPC vehicle bounce (25_traffic.js:837): tangible
            if not near: return True
            for c in near:
                if c.get('gap', 9) <= 0.35 and (c.get('shape') or c['k'] in dyn): return False
            return True
        inv = [s for s in stops if invisible(s)]
        print('drive part %d/%d: %d/%d streets, %d rides, %.1f km, %d stops, %d invisible' % (i, n, rides // 5, nedges, rides, dist / 1000, len(stops), len(inv)))
        for s in inv[:20]: print('   INV', s)
        for s in stops[:8]:
            if s not in inv: print('   seen', s[:4], s[4][:1], [ (c['k'], c.get('gap'), c['shape'], c.get('low')) for c in s[5][:2] ])
        print('== c24_sweep drive:', 'PASS' if not inv and rides > 20 else 'FAIL')
    else:  # foot
        edges = [int(v) for v in os.environ['EDGES'].split(',')] if 'EDGES' in os.environ else range(i, nedges, n)
        for k in edges:
            if time.time() - T > SECS: print('TIME CUT at edge', k); break
            off = 2.2 if k % 2 else -2.2
            r = await g.js(WALK % (k, off, k % 2))
            if not isinstance(r, dict): print('JS:', str(r)[:300]); break
            if 'stuck' in r:
                dyn = ('ped', 'scooters', 'cyclos', 'cars', 'buses')
                if any(c.get('gap', 9) <= 0.35 and (c.get('shape') or c['k'] in dyn) for c in r['near']):
                    seen.append((k, r)); continue   # visible contact: ignore per owner rule
                stops.append((k, r))
                print('FOOT STUCK edge %d at %s far %s' % (k, r['stuck'], r['far']))
                for c in r['near']: print('    ', c)
            rides += 1; dist += r.get('far', 0)
        print('foot part %d/%d: %d/%d pavements walked, %.1f km, %d stuck, %d visible ignored' % (i, n, rides, nedges, dist / 1000, len(stops), len(seen)))
        print('== c24_sweep foot:', 'PASS' if not stops and rides > 10 else 'FAIL')
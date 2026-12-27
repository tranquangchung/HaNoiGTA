# landmark_wall_test.py — Trấn Quốc causeway/pagoda: colliders tight to visuals,
# no invisible blockers, temple geometry off the ring-road carriageway+sidewalk.
# Real-key foot + vehicle walk Thanh Niên lane -> pagoda yard. Fails (<85 s) on
# the unfixed build: pagoda collider overshoot, causeway strip patches on deck,
# curbs/props on the ring road, foot+vehicle stall short of the yard.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

HELP = r"""
window.__tp=function(x,z,h){GH.player.teleport(x,z,h==null?0:h);for(let i=0;i<25;i++)__step(1/60);};
window.__tpv=function(x,z,h){ // teleport with verify+retry: story teleports can race
  for(let k=0;k<4;k++){
    GH.player.teleport(x,z,h==null?0:h);for(let i=0;i<25;i++)__step(1/60);
    const p=PILOT.pos();
    if(Math.hypot(p.x-x,p.z-z)<1.5)return {ok:1,x:+p.x.toFixed(1),z:+p.z.toFixed(1)};
    for(let i=0;i<30;i++)__step(1/60);
  }
  const p=PILOT.pos();return {ok:0,x:+p.x.toFixed(1),z:+p.z.toFixed(1)};
};
window.__onFoot=function(){const s=GH.player.state;if(s.vehicle&&!s.onFoot){PILOT.tapE();for(let i=0;i<10;i++)__step(1/60)}return !!s.onFoot};
window.__walk=function(tx,tz,secs){ // real keys: aim camera, hold W, step sim
  const c=GH.player.camera;
  if(PILOT.st.yawFix==null)PILOT.calibrateFoot();
  let last=PILOT.pos(),stuck=0,out=null;const n=Math.round(secs*60);
  for(let i=0;i<n;i++){
    const p=PILOT.pos();
    c.yaw=Math.atan2(tx-p.x,tz-p.z)+(PILOT.st.yawFix||0);c.pitch=0;
    PILOT.hold('ArrowUp',1);PILOT.hold('ArrowLeft',0);PILOT.hold('ArrowRight',0);
    __step(1/60);
    if(Math.hypot(p.x-last.x,p.z-last.z)>0.4){last={x:p.x,z:p.z};stuck=0}else stuck++;
    if(stuck>110){out={stuck:1};break}
    if(Math.hypot(tx-p.x,tz-p.z)<0.8)break;
  }
  PILOT.relAll();
  const p=PILOT.pos(),s=GH.player.state;
  out=out||{stuck:0};
  out.x=+p.x.toFixed(2);out.z=+p.z.toFixed(2);
  out.dPag=+Math.hypot(p.x+250,p.z+430).toFixed(2);
  return out;
};
window.__vdrive=function(pts,maxS){
  const log=[];
  for(const t of pts){
    let d=1e9,n=0;
    while(d>1.6&&n<700){PILOT.drive(t,maxS,1.4);for(let i=0;i<10;i++)__step(1/60);
      d=Math.hypot(t.x-PILOT.pos().x,t.z-PILOT.pos().z);n+=10}
    const p=PILOT.pos();
    log.push({tgt:[t.x,t.z],reached:+d.toFixed(2),x:+p.x.toFixed(2),z:+p.z.toFixed(2)});
    if(n>=700)break;
  }
  // slow precision phase on the last point: 7 m/s pure-pursuit orbits the
  // target; at 2.5 m/s it converges, so the arrival gap is a real stall signal
  if(log.length){
    const t=pts[pts.length-1];
    let d=1e9,n=0;
    while(d>0.5&&n<240){PILOT.drive(t,2.5,1.4);for(let i=0;i<10;i++)__step(1/60);
      d=Math.hypot(t.x-PILOT.pos().x,t.z-PILOT.pos().z);n+=10}
    const p=PILOT.pos();
    log.push({tgt:[t.x,t.z],precise:1,reached:+d.toFixed(2),x:+p.x.toFixed(2),z:+p.z.toFixed(2)});
  }
  return {log:log,crashes:PILOT.st.crashes|0};
};
window.__verts=function(cx,cz,R,y0,y1,S){ // mesh vertex extents in a box
  const g=new Map(),key=(a,b)=>a*100003+b;let root=GH.city.group;while(root.parent)root=root.parent;root.updateMatrixWorld(true);
  const D=R+5;
  root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||o.isSkinnedMesh)return;
    const p=o.geometry.attributes.position,e=o.matrixWorld.elements,n=o.isInstancedMesh?o.count:1,M=o.isInstancedMesh?o.instanceMatrix.array:null;
    for(let i=0;i<n;i++){const q=i*16;
      if(M&&(Math.abs(e[0]*M[q+12]+e[8]*M[q+14]+e[12]-cx)>D||Math.abs(e[2]*M[q+12]+e[10]*M[q+14]+e[14]-cz)>D))continue;
      for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j);
        if(M){const X=M[q]*x+M[q+4]*y+M[q+8]*z+M[q+12],Y=M[q+1]*x+M[q+5]*y+M[q+9]*z+M[q+13],Z=M[q+2]*x+M[q+6]*y+M[q+10]*z+M[q+14];x=X;y=Y;z=Z}
        x=e[0]*x+e[4]*y+e[8]*z+e[12];y=e[1]*x+e[5]*y+e[9]*z+e[13];z=e[2]*x+e[6]*y+e[10]*z+e[14];
        if(y<y0||y>y1||Math.abs(x-cx)>R||Math.abs(z-cz)>R)continue;
        const k=key(Math.floor(x/S),Math.floor(z/S));let a=g.get(k);if(!a)g.set(k,a=[]);a.push(x,z);
      }}});
  let n=0,mx=0,mz=0;for(const a of g.values()){n+=a.length>>1;for(let i=0;i<a.length;i+=2){mx=Math.max(mx,Math.abs(a[i]-cx));mz=Math.max(mz,Math.abs(a[i+1]-cz))}}
  return {n:n,maxAbs:+Math.max(mx,mz).toFixed(2)};
};
window.__fly=function(p,l){GH.freeCam={p:p,l:l};__step(1/60);};
"""

# ring-road carriageway+sidewalk bands near the mouth: street tr2->tr3 (w6,
# sidewalks +-10.5) and lane tr2->tqS (w4, no sidewalk), from the A3 graph dump.
ROAD_BANDS = [((-178.95, -435), (-248.87, -358.37), 10.5),
              ((-178.95, -435), (-203, -401), 2.0)]


async def snap(g, name):
    # PRE gates rAF (__run=false): the canvas keeps the last painted frame, so
    # run real frames briefly, freeze, render one GL frame, then capture.
    await g.js("window.__run=true;1")
    await asyncio.sleep(.4)
    await g.js("window.__run=false;window.__render();1")
    await g.shot(name)


def band_dist(ax, az, bx, bz, px, pz):
    dx, dz = bx - ax, bz - az
    L = (dx * dx + dz * dz) ** 0.5
    t = max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / (L * L)))
    return ((px - ax - dx * t) ** 2 + (pz - az - dz * t) ** 2) ** 0.5


async def run(g):
    fails = []
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js(HELP)

    # -- 1. static: pagoda collider half vs vertex-sampled visual -------------
    st = json.loads(await g.js("""(()=>{const b=GH.city.colliders.items
        .filter(o=>o.minx<-249&&o.maxx>-251&&o.minz<-429&&o.maxz>-431&&o.maxy>10);
      return JSON.stringify(b.length?[(b[0].maxx-b[0].minx)/2,(b[0].maxz-b[0].minz)/2]:null)})()"""))
    vis = json.loads(await g.js("JSON.stringify(window.__verts(-250,-430,8,1.9,3.6,0.5))"))
    over = (st[0] if st else -1) - vis['maxAbs']
    print('T1 pagoda collider half=%s visual maxAbs=%s overshoot=%.2f' % (st, vis['maxAbs'], over))
    if not st or over > 0.35:
        fails.append('pagoda collider overshoot %.2f m > 0.35 (visual %s, collider %s)' % (over, vis['maxAbs'], st))

    # -- 2. static: no waterCol patch colliders standing on the causeway ------
    patches = json.loads(await g.js("""JSON.stringify(GH.city.colliders.items.filter(o=>{
      const cx=(o.minx+o.maxx)/2,cz=(o.minz+o.maxz)/2;
      if(!(o.miny<-0.5&&o.maxy>0.8&&o.maxy<2))return false;      // water-band boxes
      if(GH.city.waterAt(cx,cz))return false;                    // legit lake waterline
      const al=(cx+250)*0.8550+(cz+430)*0.5166;                  // m from pagoda
      const pp=(cx+250)*0.5251+(cz+430)*-0.8510;
      return al>5&&al<39&&Math.abs(pp)<10}).length)"""))
    print('T2 water-col patches on causeway: %d' % patches)
    if patches:
        fails.append('%d invisible water patches still stand on the causeway deck' % patches)

    # -- 3. static: temple colliders clear of ring carriageway+sidewalk -------
    bad = json.loads(await g.js("""JSON.stringify(GH.city.colliders.items.filter(o=>{
      const cx=(o.minx+o.maxx)/2,cz=(o.minz+o.maxz)/2;
      if(Math.hypot(cx+250,cz+430)>=60)return false;
      if((o.maxx-o.minx)>=10)return true;                        // pagoda box
      const al=(cx+250)*0.8550+(cz+430)*0.5166;
      const pp=(cx+250)*0.5251+(cz+430)*-0.8510;
      return al>5&&al<39&&Math.abs(pp)<10}).map(o=>[(o.minx+o.maxx)/2,(o.minz+o.maxz)/2,
        (o.maxx-o.minx)/2,(o.maxz-o.minz)/2]))"""))
    for cx, cz, hx, hz in bad:
        for (ax, az), (bx, bz), hw in ROAD_BANDS:
            d = min(band_dist(ax, az, bx, bz, cx - hx, cz - hz), band_dist(ax, az, bx, bz, cx + hx, cz + hz),
                    band_dist(ax, az, bx, bz, cx - hx, cz + hz), band_dist(ax, az, bx, bz, cx + hx, cz - hz),
                    band_dist(ax, az, bx, bz, cx, cz))
            if d < hw - 0.35:
                fails.append('collider (%.1f,%.1f) half %.1fx%.1f inside road band (dist %.1f < %.1f)' % (cx, cz, hx, hz, d, hw))
    print('T3 colliders near TQ checked vs road bands: %d' % len(bad))

    # -- 4. fake invisible box must be caught by the detector -----------------
    caught = json.loads(await g.js("""(()=>{const it=GH.city.colliders.items;
      it.push({minx:-231,maxx:-229,miny:0,maxy:3,minz:-399,maxz:-397,soft:0});
      const v=window.__verts(-230,-398,3.0,0.3,2.8,0.5);
      it.pop();
      return JSON.stringify({n:v.n,maxAbs:v.maxAbs})})()"""))
    print('T4 fake invisible box visual sample:', caught)
    if caught['n'] > 0:
        fails.append('detector did not catch the fake invisible box (n=%s)' % caught['n'])

    # -- 4b. no landmark STRUCT collider on a carriageway or sidewalk band -----
    # bands come from GH.city.roads (hw + 3.5 sidewalk). Endpoint-nearest hits are
    # road terminations meeting a yard (junctions), not structures standing on road.
    t8 = json.loads(await g.js("""(()=>{try{
      const C=GH.city,R=C.roads,N=R.nodes;
      const hwOf=e=>{if(e.a<100&&e.b<100)return e.kind==='lane'?1.3:3.5;if(e.kind==='arterial'&&e.skip)return 8;return e.w/2};
      const seg=(ax,az,bx,bz,o)=>{let m=1e9,tt=0;for(let i=0;i<=20;i++){const t=i/20,px=ax+(bx-ax)*t,pz=az+(bz-az)*t;
        const dx=Math.max(o.minx-px,0,px-o.maxx),dz=Math.max(o.minz-pz,0,pz-o.maxz);const d=Math.hypot(dx,dz);if(d<m){m=d;tt=t}}return{d:m,t:tt}};
      const P=C.pois,L=[['huc',P.huc.x,P.huc.z,18],['turtle',P.turtle.x,P.turtle.z,18],
        ['baDinh',P.baDinh.x,P.baDinh.z,45],['tranQuoc',P.tranQuoc.x,P.tranQuoc.z,30],
        ['lbW',P.longBien.x0,P.longBien.z,40],['lbE',P.longBien.x1,P.longBien.z,40],
        ['tayLakeS',-560,-290,15],['tayLakeN',-560,-950,15]];
      const bad=[];
      for(const q of L)for(const o of C.colliders.items){
        if(o.maxy<.5||o.miny>1.6)continue;
        if(Math.min(o.maxx-o.minx,o.maxz-o.minz)<2.5)continue;  // props: street furniture, not landmark structure
        if(Math.hypot((o.minx+o.maxx)/2-q[1],(o.minz+o.maxz)/2-q[2])>=q[3])continue;
        for(const e of R.edges){const a=N[e.a],b=N[e.b],s=seg(a.x,a.z,b.x,b.z,o);
          if(s.d<hwOf(e)-0.35)bad.push(q[0]+' on carriageway '+o.minx.toFixed(1)+','+o.minz.toFixed(1)+' e'+e.a+'-'+e.b);
          else if(s.t>0.02&&s.t<0.98&&s.d<hwOf(e)+3.5-0.35)bad.push(q[0]+' on sidewalk '+o.minx.toFixed(1)+','+o.minz.toFixed(1)+' e'+e.a+'-'+e.b+' d='+s.d.toFixed(2))}}
      return JSON.stringify({bad:bad.slice(0,8),n:bad.length})}catch(e){return 'LOI '+e.stack}})()"""))
    print('T8 landmark structures on road bands:', t8['n'], t8['bad'])
    if t8.get('n'):
        fails.append('landmark structure collider on road band: %s' % t8['bad'])

    # -- 5. real-key foot walk Thanh Niên lane -> pagoda yard -----------------
    tp = json.loads(await g.js("JSON.stringify(window.__tpv(-178.9,-434,Math.atan2(-244.5+178.9,-426.7+434)))"))
    print('T5 tp lane start:', tp)
    if not tp['ok']:
        fails.append('could not teleport to the lane start: %s' % tp)
    foot = json.loads(await g.js("JSON.stringify(window.__onFoot())"))
    if not foot:
        fails.append('could not get on foot at the lane start')
    r = json.loads(await g.js("JSON.stringify(window.__walk(-226,-415.5,24))"))
    print('T5 foot leg1 -> bend:', r)
    if r.get('stuck'):
        fails.append('foot walk stuck before the bend: %s' % r)
    if ((r['x'] + 226) ** 2 + (r['z'] + 415.5) ** 2) ** 0.5 > 3:
        fails.append('foot leg1 never reached the bend: %s' % r)
    r2 = json.loads(await g.js("JSON.stringify(window.__walk(-243.4,-426.0,11))"))
    print('T5 foot leg2 -> yard (dPag):', r2)
    if r2.get('stuck') or r2['dPag'] > 8.6:
        fails.append('foot yard reach dPag=%s stuck=%s (stall ring too fat)' % (r2['dPag'], r2.get('stuck')))
    await snap(g, 'lm_foot_yard')

    # -- 6. real-key vehicle run lane -> yard ---------------------------------
    tp2 = json.loads(await g.js("JSON.stringify(window.__tpv(-178.9,-434,0))"))
    m = json.loads(await g.js("(()=>{PILOT.mount();for(let i=0;i<40;i++)__step(1/60);return JSON.stringify({veh:!!GH.player.state.vehicle,crashes:PILOT.st.crashes|0})})()"))
    print('T6 tp2:', tp2, 'mount:', m)
    if not tp2['ok'] or not m['veh']:
        fails.append('vehicle setup failed tp=%s mount=%s' % (tp2, m))
    v = json.loads(await g.js("JSON.stringify(window.__vdrive([{x:-203,z:-401},{x:-226,z:-415.5},{x:-243.6,z:-426.2}],7))"))
    last = v['log'][-1] if v['log'] else {}
    dPag = ((last.get('x', 0) + 250) ** 2 + (last.get('z', 0) + 430) ** 2) ** 0.5
    print('T6 vehicle legs:', v, 'final dPag=%.2f' % dPag)
    if last.get('reached', 9) > 0.5 or dPag > 8.2:
        fails.append('vehicle yard reach dPag=%.2f reached=%s (stall ring too fat)' % (dPag, last.get('reached')))
    await g.js("(()=>{PILOT.relAll();for(let i=0;i<10;i++)__step(1/60)})()")

    # -- 7. after-images: aerial + mouth eye level -----------------------------
    await g.js("window.__fly([-196,70,-372],[-236,0,-424])")
    await snap(g, 'lm_aerial_after')
    await g.js("GH.freeCam=null;if(GH.player.state.vehicle){PILOT.tapE();for(let i=0;i<20;i++)__step(1/60)}"
               "window.__tpv(-206,-399,0);"
               "GH.player.camera.yaw=Math.atan2(-250+206,-430+399)+(PILOT.st.yawFix||0);GH.player.camera.pitch=0;1")
    await snap(g, 'lm_mouth_after')

    if fails:
        raise RuntimeError('landmark_wall_test FAIL: ' + ' | '.join(fails))
    print('landmark_wall_test PASS')
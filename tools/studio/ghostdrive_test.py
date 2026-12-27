# Ghostdrive: reverse scan by DRIVING (VIEC item 2). Every road segment of
# GH.city.roads.edges (311 segments, both directions) is driven at lateral
# offsets 0 / ±2 m while still on the roadway (|off|+1.2 <= w/2), plus
# approach runs at frequent sidewalk spots (mission giver spots, boat docks,
# metro stations, named pois incl. pagodas/food/fuel). A car losing >3 m/s in
# one step (bump — same threshold the coords addon uses, which we also
# cross-check) or pressing a wall for 2.5 s (stuck) or entering water (splash)
# is recorded with coords + collider hit + geometry presence.
# Partitioned: PART=i/n road slices; SPOTS=1 sidewalk spots.
# Prints BUMP/STUCK/SPLASH lines + "== ghostdrive: PASS | FAIL bad=N"
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

SETUP = """(()=>{try{
  const s=GH.player.state;if(s.onFoot)PILOT.tapE();for(let i=0;i<30;i++)__step(1/60);
  // heatCap=0 clamps EVERY heat rise (34_police.js addHeat/update): the scan
  // ploughs crowds at full throttle and ped run-overs + recklessness would
  // climb to 3 stars, and pursuit.js then spawns chasing police cars that RAM
  // the scan car (pursuit.js:246) — indistinguishable from a wall by physics
  GH.police.heatCap=0;GH.police.setHeat?GH.police.setHeat(0):(GH.police.heat=0);
  // freeze the traffic stream: moveVehicle() re-derives v.x/v.z from v.edge
  // + v.t every frame, so relocating records is undone next frame — and
  // traffic.update() is what bounces the player off stream vehicles
  // (25_traffic.js:794). main.js calls ctx.traffic.update by property lookup,
  // so a no-op swap really disables it for the scan.
  if(!GH.traffic.__frozen){GH.traffic.__orig=GH.traffic.update;GH.traffic.update=function(){};GH.traffic.__frozen=1}
  const ca=GH.addons.find(a=>a.id==='coords');if(ca&&ca.start)ca.start();
  return JSON.stringify({veh:!!s.vehicle,onFoot:s.onFoot})}catch(e){return 'LOI '+e.stack}})()"""

GD = """window.GD=(()=>{try{
  const W=GH.city,C=W.colliders,N=W.roads.nodes,EDGES=W.roads.edges;
  const st=GH.player.state,v=st.vehicle.state;
  // ---- local vertex window: does the hit box contain visible geometry? ----
  const hasGeom=(o)=>{const M=6;let root=W.group;while(root.parent)root=root.parent;
    root.updateMatrixWorld(true);let n=0;
    root.traverse(m=>{if(n>40||!m.isMesh||!m.geometry||!m.geometry.attributes.position||m.isSkinnedMesh)return;
      const p=m.geometry.attributes.position,e=m.matrixWorld.elements,cnt=m.isInstancedMesh?m.count:1,Mi=m.isInstancedMesh?m.instanceMatrix.array:null;
      for(let i=0;i<cnt;i++){const q=i*16;
        if(Mi){const wx=e[0]*Mi[q+12]+e[8]*Mi[q+14]+e[12],wz=e[2]*Mi[q+12]+e[10]*Mi[q+14]+e[14];
          if(wx<o.minx-M||wx>o.maxx+M||wz<o.minz-M||wz>o.maxz+M)continue}
        for(let j=0;j<p.count;j++){let x=p.getX(j),y=p.getY(j),z=p.getZ(j);
          if(Mi){const X=Mi[q]*x+Mi[q+4]*y+Mi[q+8]*z+Mi[q+12],Y=Mi[q+1]*x+Mi[q+5]*y+Mi[q+9]*z+Mi[q+13];
            z=Mi[q+2]*x+Mi[q+6]*y+Mi[q+10]*z+Mi[q+14];x=X;y=Y}
          const X=e[0]*x+e[4]*y+e[8]*z+e[12],Y=e[1]*x+e[5]*y+e[9]*z+e[13],Z=e[2]*x+e[6]*y+e[10]*z+e[14];
          if(Y<.2||Y>60)continue;
          if(X>=o.minx-.5&&X<=o.maxx+.5&&Z>=o.minz-.5&&Z<=o.maxz+.5)n++}}});
    return n};
  // ---- what did we hit? ----
  const classify=(x,z)=>{
    // traffic cars are light records (no physics); the physical _live bodies are
    // mission/race/phone-ride vehicles — a visible one next to us is not a wall
    // (GH.traffic.list does not exist — the old check here was dead code)
    // q49: GH.vehicles does not exist on ctx — the unguarded property read
    // threw TypeError on every bump classify() call and killed the run
    for(const t of ((GH.vehicles&&GH.vehicles.liveVehicles)?GH.vehicles.liveVehicles():[]))
      if(t.state!==v&&Math.hypot(t.state.x-x,t.state.z-z)<3.5)return{k:'traffic'};
    if(W.waterAt(x,z,v.y))return{k:'water'};
    // nails addon: rolling over a nail patch caps speed at FLAT_V=6 in one
    // step — a designed mechanic (drawn patch + toast), not an invisible wall
    const na=GH.addons.find(a=>a.id==='nails');
    if(na&&na.isFlat&&na.isFlat())return{k:'flat'};
    // pursuit: chasing cars / roadblocks / spike strips are visible designed
    // mechanics — with heatCap=0 they should never fire during the scan, but
    // attribute them anyway so a stray one is not read as a wall
    const pu=GH.addons.find(a=>a.id==='pursuit');
    if(pu){
      const rb=pu.roadblock;
      if(rb)for(const c of rb.circles)if(Math.hypot(c.x-x,c.z-z)<4)return{k:'roadblock'};
      if(pu.level>0)return{k:'pursuit'};
      if(pu.flatT>0)return{k:'spikes'};
    }
    // knockables (stools / fruit carts) have no collider box — the player
    // state records what its circle just hit
    const kh=GH.player.knockablesHit||[];let kb=null;
    for(const h of kh){const d=Math.hypot(h.x-x,h.z-z);if(d<3&&(!kb||d<kb[0]))kb=[d,h.kind||'?']}
    if(kb)return{k:'knock',knock:kb[1]};
    let hit=null,ov=1e9;                       // circle-vs-box: collideCircle
    for(const q of C.query(x,z,2.0)){          // pushes out at r≈0.55 + margin
      if(!(q.maxy>.3&&q.miny<2.2))continue;
      const dx=Math.max(q.minx-x,0,x-q.maxx),dz=Math.max(q.minz-z,0,z-q.maxz);
      const d2=dx*dx+dz*dz;if(d2<1.96&&d2<ov){ov=d2;hit=q}}
    if(!hit){const near=[];                       // no hit box: list anything close
      for(const q of C.query(x,z,3.5))if(q.maxy>.1)
        near.push([(q.prop||'solid'),+q.minx.toFixed(1),+q.maxx.toFixed(1),+q.minz.toFixed(1),+q.maxz.toFixed(1),+q.maxy.toFixed(1)]);
      return{k:'none',near:near.slice(0,6),geom:hasGeom({minx:x-2,maxx:x+2,minz:z-2,maxz:z+2})}}
    const kind=hit.prop?('prop:'+hit.prop):hit.slit?'slit':hit.soft?'soft':hit.rail?'rail':'solid';
    return{k:kind,geom:hasGeom(hit),box:[+hit.minx.toFixed(1),+hit.maxx.toFixed(1),+hit.minz.toFixed(1),+hit.maxz.toFixed(1),+hit.miny.toFixed(1),+hit.maxy.toFixed(1)]}};
  // ---- build the lane list from the live road graph ----
  const lanes=()=>{const out=[];
    for(let i=0;i<EDGES.length;i++){const e=EDGES[i],a=N[e.a],b=N[e.b];
      const L=Math.hypot(b.x-a.x,b.z-a.z);if(L<5)continue;
      const offs=[0];
      if(e.w>=7&&L>=20)offs.push(2,-2);
      if(e.w>=12)offs.push(4,-4);
      for(const off of offs)for(const dir of[1,-1])
        out.push([i,off,dir,+L.toFixed(0),e.w,+a.x.toFixed(0),+a.z.toFixed(0),+b.x.toFixed(0),+b.z.toFixed(0)]);}
    return out};
  // ---- one lane run: drive edge `idx` in direction `dir`, offset `off` ----
  const drive=async(idx,off,dir)=>{
    const e=EDGES[idx],a=N[e.a],b=N[e.b];
    const px=dir>0?a.x:b.x,pz=dir>0?a.z:b.z,qx=dir>0?b.x:a.x,qz=dir>0?b.z:a.z;
    const dx=qx-px,dz=qz-pz,L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L;
    v.x=px-dz/L*off;v.z=pz+dx/L*off;v.heading=Math.atan2(ux,uz);v.vx=v.vz=v.speed=0;
    // groundY is bridge-aware (Long Bien deck jumps 0->9 m), so the teleport
    // always starts at the right height; waterAt() then needs v.y to exempt
    // the deck corridor from the Red River band (probe 14: deck lanes splashed)
    v.y=W.groundY(v.x,v.z)+.2;
    // the teleport reads as a 19→0 m/s "bump" to the coords addon — reset it;
    // a flat tyre from the previous lane would crawl this one at 6 m/s — fix it
    const ca=GH.addons.find(a=>a.id==='coords');if(ca&&ca.start)ca.start();
    const na=GH.addons.find(a=>a.id==='nails');if(na&&na.fixFlat)na.fixFlat();
    const ox=v.x,oz=v.z;let steps=0,slow=0,prev=v.speed;
    const cap=Math.ceil(L/.5)+300;
    PILOT.hold('ArrowUp',1);
    while(steps<cap){
      __step(1/30);steps++;
      const dv=prev-v.speed;prev=v.speed;
      if(W.waterAt(v.x,v.z,v.y))return{t:'splash',x:+v.x.toFixed(1),z:+v.z.toFixed(1),trav:+(((v.x-ox)*ux+(v.z-oz)*uz)).toFixed(1)};
      if(dv>3){const c=classify(v.x,v.z);
        return{t:'bump',v0:+prev.toFixed(1),dv:+dv.toFixed(1),x:+v.x.toFixed(1),z:+v.z.toFixed(1),c:c.k,geom:c.geom,box:c.box,near:c.near,knock:c.knock}}
      const trav=(v.x-ox)*ux+(v.z-oz)*uz;
      if(trav>=L-.5)return null;
      if(v.speed<1.5&&steps>90){if(++slow>75){const c=classify(v.x,v.z);
        return{t:'stuck',x:+v.x.toFixed(1),z:+v.z.toFixed(1),trav:+trav.toFixed(1),c:c.k,geom:c.geom,box:c.box}}}
      else slow=0}
    return{t:'timeout',x:+v.x.toFixed(1),z:+v.z.toFixed(1),trav:+(((v.x-ox)*ux+(v.z-oz)*uz)).toFixed(1)}};
  const go=async(list,tMs)=>{const t0=performance.now();const evs=[];let done=0;
    const ca=GH.addons.find(a=>a.id==='coords');let lastBump=null;
    for(const r of list){
      if(tMs&&performance.now()-t0>tMs)return JSON.stringify({lanes:done,of:list.length,evs:evs,partial:1});
      const ev=await drive(r[0],r[1],r[2]);done++;
      if(ev){ev.e=r[0];ev.off=r[1];ev.dir=r[2];ev.L=r[3];ev.w=r[4];ev.ab=[r[5],r[6],r[7],r[8]];evs.push(ev)}
      if(ca&&ca.bump){const bb=ca.bump;
        if(!lastBump||lastBump.x!==bb.x||lastBump.z!==bb.z)lastBump={x:bb.x,z:bb.z}}}
    return JSON.stringify({lanes:done,of:list.length,evs:evs,addonBump:lastBump})};
  return {go:go,classify:classify,lanes:lanes}}catch(e){return {go:()=>Promise.resolve('LOI '+e.stack),classify:()=>({k:'?'}),lanes:()=>[]}}})();"""

SPOTS = """(async()=>{try{
  const W=GH.city,out=[],names=%s;
  const tg=[];
  for(const n of names){const p=GH.story.debug.resolveSpot(n);if(p&&isFinite(p.x))tg.push({n:n,x:p.x,z:p.z})}
  const bo=GH.addons.find(a=>a.id==='boats');
  if(bo)for(const d of (bo.docks||[]))if(d.shore)tg.push({n:'dock:'+d.kind,x:d.shore.x,z:d.shore.z});
  const me=GH.addons.find(a=>a.id==='metro');
  if(me)for(const s of (me.stations||[]))if(s.ex!=null)tg.push({n:'metro:'+s.vi,x:s.ex,z:s.ez});
  for(const k in W.pois){const p=W.pois[k];
    if(p&&isFinite(p.x))tg.push({n:'poi:'+k,x:p.x,z:p.z})}
  const t0=performance.now();
  for(const t of tg){
    if(performance.now()-t0>%d)return JSON.stringify({done:out.length,of:tg.length,partial:1,out:out});
    const rp=W.roads.nearest(t.x,t.z);if(!rp){out.push({n:t.n,t:'norp',x:t.x,z:t.z});continue}
    const dx=t.x-rp.x,dz=t.z-rp.z,D=Math.hypot(dx,dz)||1;
    const sx=rp.x-dx/D*25,sz=rp.z-dz/D*25;
    const v=GH.player.state.vehicle.state;
    v.x=sx;v.z=sz;v.heading=Math.atan2(dx/D,dz/D);v.vx=v.vz=v.speed=0;
    v.y=W.groundY(sx,sz)+.2;
    const ca=GH.addons.find(a=>a.id==='coords');if(ca&&ca.start)ca.start();
    const na=GH.addons.find(a=>a.id==='nails');if(na&&na.fixFlat)na.fixFlat();
    let steps=0,prev=v.speed,ev=null;
    PILOT.hold('ArrowUp',1);
    while(steps<260){__step(1/30);steps++;
      const dv=prev-v.speed;prev=v.speed;
      const dd=Math.hypot(v.x-t.x,v.z-t.z);
      if(dd<6)break;
      if(dv>3){const c=GD.classify?GD.classify(v.x,v.z):{k:'?'};
        ev={t:'bump',dv:+dv.toFixed(1),x:+v.x.toFixed(1),z:+v.z.toFixed(1),c:c.k,geom:c.geom,box:c.box};break}
      if(W.waterAt(v.x,v.z)){ev={t:'splash',x:+v.x.toFixed(1),z:+v.z.toFixed(1)};break}}
    PILOT.hold('ArrowUp',0);v.vx=v.vz=v.speed=0;
    if(ev){ev.n=t.n;ev.tx=t.x;ev.tz=t.z;out.push(ev)}
  }
  return JSON.stringify({done:out.length,of:tg.length,out:out})}catch(e){return 'LOI '+e.stack}})()"""

MISSION_SPOTS = ['bandatsodo','chuabinh','dangphay','dcv','dothi','doxuan','garage','giangvo',
                 'hangbac','hangbai','hangbo','hangbong','hangdao','holuom','hoplop_q1','hoplop_q2',
                 'hoplop_q3','hoplop_q4','hopmat','hoytay','kimma','layhang','lodat','longbien',
                 'nghelo','nhalan','oq','phoco','quatien','sode','tahien','taptrung','thannien',
                 'vongho','hangbuom','hangda','lang']

def _print_ev(e, tag=''):
    print('%s%s [%s,%s] %s%s%s%s%s' % (e['t'].upper(), tag, e['x'], e['z'],
          'dv=%s ' % e.get('dv', ''), 'c=%s ' % e.get('c', ''),
          'geom=%s ' % e.get('geom', '') if 'geom' in e else '',
          'box=%s ' % e.get('box', '') if e.get('box') else '',
          e.get('n') or ''))

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};GH.story.debug.load({introSeen:true,done:['ch1m1']});for(let i=0;i<12;i++){PILOT.tap('Enter');PILOT.frames(.3)};1")
    print(await g.js(SETUP))
    if os.environ.get('SPOTS'):
        await g.js(GD)
        r = await g.js(SPOTS % (json.dumps(MISSION_SPOTS), 52000))
        if str(r).startswith('LOI'):
            print(r); print('== ghostdrive: FAIL'); return
        d = json.loads(r)
        nbad = 0
        for e in d['out']:
            if e['t'] == 'norp':
                print('NORP n=%s [%s,%s]' % (e['n'], e['x'], e['z'])); continue
            bad = e['t'] in ('bump', 'splash') and e.get('c') not in ('traffic', 'water', 'none', 'flat', 'pursuit', 'roadblock', 'spikes') and not e.get('geom', True)
            if bad: nbad += 1
            _print_ev(e, ' n=%s' % e.get('n', ''))
        print('== ghostdrive spots: targets=%d events=%d bad=%d%s' % (d['of'], len(d['out']), nbad, ' PARTIAL' if d.get('partial') else ''))
        print('== ghostdrive:', 'FAIL' if nbad or d.get('partial') else 'PASS', 'bad=%d' % nbad)
        return
    # road mode: install helpers, build the lane list from the live road graph
    await g.js(GD)
    lanes = json.loads(await g.js("JSON.stringify(GD.lanes())"))   # [i,off,dir,L,w,ax,az,bx,bz]
    runs = lanes
    tot = sum(l[3] for l in lanes)                           # both dirs already in the list
    n = max(1, math.ceil(tot / 5000.0))                       # ~5 km/part; measured
                                                              # startup ~14 s + sim is
                                                              # ~70x realtime, fits 90 s
    per = math.ceil(len(runs) / n)
    part = os.environ.get('PART', '1/%d' % n)
    i, nn = (int(x) for x in part.split('/'))
    if nn != n:
        print('LOI PART=%s but plan has n=%d' % (part, n)); return
    lo, hi = (i - 1) * per, min(len(runs), i * per)
    print('part %s of %d: lanes %d..%d of %d (total %.0f km)' % (part, n, lo, hi, len(runs), tot / 1000))
    r = await g.js("GD.go(%s,58000)" % json.dumps(runs[lo:hi]))
    if str(r).startswith('LOI'):
        print(r); print('== ghostdrive: FAIL'); return
    if not isinstance(r, str) or not r.startswith('{'):
        # q49: print the raw result (JSERR desc / None) instead of crashing json.loads
        print('LOI GO r=%r' % (r,)); print('== ghostdrive: FAIL'); return
    d = json.loads(r)
    nbad = 0
    for e in d['evs']:
        bad = (e['t'] == 'bump' and e.get('c') not in ('traffic', 'water', 'none', 'flat', 'pursuit', 'roadblock', 'spikes') and not e.get('geom', True)) or \
              (e['t'] == 'stuck' and (e.get('c') == 'none' or not e.get('geom', True))) or e['t'] == 'splash'
        if bad: nbad += 1
        ab = e.get('ab') or [0, 0, 0, 0]
        _print_ev(e, ' e=%d L=%s w=%s off=%s dir=%s a=(%s,%s)b=(%s,%s)%s%s' % (
            e['e'], e.get('L'), e.get('w'), e['off'], e['dir'], ab[0], ab[1], ab[2], ab[3],
            ' near=%s' % e['near'] if e.get('near') else '',
            ' knock=%s' % e['knock'] if e.get('knock') else ''))
    ab = d.get('addonBump')
    print('== part %s: lanes=%d/%d ev=%d bad=%d coordsAddonBump=%s%s' % (
        part, d['lanes'], d['of'], len(d['evs']), nbad, ab, ' PARTIAL' if d.get('partial') else ''))
    print('== ghostdrive:', 'FAIL' if nbad or d.get('partial') else 'PASS', 'bad=%d' % nbad)
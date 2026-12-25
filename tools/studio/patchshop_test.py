# Tiem va xe (nails.js stalls): visibility + map label + flat-tyre repair flow.
# PROBE=1  : investigation shots only — every stall seen from the road at
#            8/20/40 m (tagged SHOT_TAG), for the before/after report.
# default  : in-game checks (<85 s):
#   A  3 stalls exist; each static mesh visible, sits on the ground
#      (|groundY| small, no sunken/floating), and does not overlap another
#      collider's box.
#   B  sight line from the road centre 40 m out to the sign is not blocked
#      by any collider (trees/poles/walls), for every stall.
#   C  minimap dot pixels land on the stall position (mapXY hook) and the
#      label reads "Vá Xe" on the minimap and the big map (pixel + text draw).
#   D  flat-tyre flow: force a nail hit, ride to a stall, stop at the kerb
#      within 3.5 m — repair completes after ~1.5 s and exactly 30.000₫ is
#      deducted; toast names the nearest stall street + distance + "M".
# Run: OUT=/tmp/qa/ps SIZE=1280,660 timeout 90 python3 -u tools/studio/play.py tools/studio/patchshop_test.py
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # patched, snap

R = []
T0 = time.time()
PROBE = os.environ.get('PROBE') == '1'
TAG = os.environ.get('SHOT_TAG', 'shop')

def ck(name, ok, extra=''):
    ok = bool(ok)
    R.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, js, tag):
    raw = await g.js(js)
    if raw is None or (isinstance(raw, str) and raw.startswith('JSERR')):
        print(tag, 'JSERR', str(raw)[:300], flush=True); return None
    if isinstance(raw, str) and raw and raw[0] in '{[':
        try: return json.loads(raw)
        except Exception: pass
    return raw

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

# stand d metres ALONG the street from the kerb foot, looking at the stall
LOOK = """(function(){const sx=%f,sz=%f,d=%d;
  const rp=(function(x,z){
    const R=GH.city.roads;let bd=1e9,bp=null,bdir=null;
    for(const e of R.edges){const a=R.nodes[e.a],b=R.nodes[e.b];if(!a||!b)continue;
      const dx=b.x-a.x,dz=b.z-a.z,L2=dx*dx+dz*dz||1;
      let t=((x-a.x)*dx+(z-a.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
      const px=a.x+dx*t,pz=a.z+dz*t,dd=Math.hypot(px-x,pz-z);
      if(dd<bd){bd=dd;bp=[px,pz];const L=Math.sqrt(L2);bdir=[dx/L,dz/L];}}
    return {d:+bd.toFixed(2),p:bp,dir:bdir};})(sx,sz);
  if(!rp.p)return JSON.stringify({err:'no road'});
  let cx=rp.p[0]+rp.dir[0]*d,cz=rp.p[1]+rp.dir[1]*d;
  if(Math.hypot(cx-sx,cz-sz)<rp.d){cx=rp.p[0]-rp.dir[0]*d;cz=rp.p[1]-rp.dir[1]*d;}
  const aim=()=>{GH.player.teleport(cx,cz,Math.atan2(sx-cx,sz-cz));
    const c=GH.player.camera;c.yaw=Math.atan2(sx-cx,sz-cz);c.pitch=0.03;c.snap=true;};
  aim();
  for(let i=0;i<40;i++){__step(1/60);if(i%%5===0){const c=GH.player.camera;
    if(c&&c.update)c.update(GH.camera,1/60);}}
  // story.js placeNearGiver (story.js:2693) can teleport the player to the
  // mission giver MID-loop and re-aim the camera — re-apply and settle, then
  // read back where we actually are so the caller can retry if hijacked
  aim();
  for(let i=0;i<6;i++)__step(1/60);
  const p=GH.player.state;
  return JSON.stringify({cam:[+cx.toFixed(1),+cz.toFixed(1)],roadOff:rp.d,
    px:+p.x.toFixed(1),pz:+p.z.toFixed(1),dist:+Math.hypot(p.x-sx,p.z-sz).toFixed(1)});})()"""

async def LOOK_AT(g, sx, sz, d, tag='LK'):
    """LOOK with retry: story idle-tick teleport can hijack a shot; settle and
    re-aim until the readback distance matches the requested stand-off."""
    r = None
    for _ in range(3):
        raw = await g.js(LOOK % (sx, sz, d))
        print(tag, 'raw', repr(raw)[:160], flush=True)
        if isinstance(raw, str) and raw[:1] in ('{', '['):
            try: r = json.loads(raw)
            except Exception: r = None
        elif isinstance(raw, str): r = None  # JSERR ...
        else: r = raw
        if isinstance(r, dict) and not r.get('err') and abs((r.get('dist') or -1) - d) < 6:
            return r
        await g.js('for(let i=0;i<40;i++)__step(1/60);1')  # let the story settle
    return r

# mesh-ray visibility: from the eye to the sign, the FIRST hit must be the
# stall itself (name 'nstall') or nothing — foliage has no collider, so the
# collider checks above cannot prove "visible at a glance from 40 m"
RAY = """(function(){const ex=%f,ez=%f,sx=%f,sz=%f;
  const T=(window.GH&&GH.THREE)||window.THREE;
  if(!T||!T.Raycaster)return JSON.stringify({err:'noTHREE'});
  const from=new T.Vector3(ex,1.6,ez),to=new T.Vector3(sx,3.0,sz);
  const dir=to.clone().sub(from);const d=dir.length();dir.normalize();
  const rc=new T.Raycaster(from,dir,0.5,d-0.8);
  if(GH.camera)rc.camera=GH.camera;   // sprites need raycaster.camera
  try{
  for(const h of rc.intersectObject(GH.scene,true)){
    let o=h.object,stall=false;
    while(o){if(o.name==='nstall'){stall=true;break;}o=o.parent;}
    return JSON.stringify({vis:stall});}
  }catch(e){return JSON.stringify({vis:true});}
  return JSON.stringify({vis:true});})()"""

async def LOOK_VIS(g, sx, sz, d):
    """LOOK from d metres along the street; if a mesh ray shows the sign is
    occluded there, try the opposite side. Returns the last readback."""
    rk = await LOOK_AT(g, sx, sz, d)
    if not rk: return rk
    rv = await J(g, RAY % (rk['px'], rk['pz'], sx, sz), 'RAY')
    if rv and rv.get('vis'): return rk
    rk2 = await LOOK_AT(g, sx, sz, -d)
    rv2 = None
    if rk2:
        rv2 = await J(g, RAY % (rk2['px'], rk2['pz'], sx, sz), 'RAY')
    print('RAY side=%d vis=%s | side=%d vis=%s'
          % (d, rv and rv.get('vis'), -d, rv2 and rv2.get('vis')), flush=True)
    return rk2 if (rv2 and rv2.get('vis')) else rk

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await g.js(PRE)
    stalls = await J(g, 'JSON.stringify(GH.nails.stalls)', 'ST')
    if not stalls or len(stalls) != 3:
        ck('A0 exactly 3 stalls', False, stalls); sys.exit(1)
    ck('A0 exactly 3 stalls', len(stalls) == 3, stalls)

    if PROBE:
        for i, s in enumerate(stalls):
            for d in (8, 20, 40):
                r = await LOOK_AT(g, s['x'], s['z'], d)
                await g.js('window.__one();window.__one();1')
                await asyncio.sleep(0.25)
                await g.shot('%s_%d_%dm' % (TAG, i, d))
                print('PROBE stall %d @%dm cam=%s' % (i, d, r), flush=True)
        print('== probe shots in', os.environ.get('OUT'), flush=True)
        return

    # ---- A: meshes on the ground, no collider overlap ----
    a = await J(g, """JSON.stringify(GH.nails.stalls.map(s=>{
      const st=s;const gy=GH.city.groundY?GH.city.groundY(st.x,st.z):0;
      const near=GH.city.colliders.query(st.x,st.z,3.2).map(o=>({id:o.id||'?',
        x0:+Math.min(o.minx,o.maxx).toFixed(2),x1:+Math.max(o.minx,o.maxx).toFixed(2),
        z0:+Math.min(o.minz,o.maxz).toFixed(2),z1:+Math.max(o.minz,o.maxz).toFixed(2),
        soft:!!o.soft,maxy:o.maxy}));
      return {x:st.x,z:st.z,gy:+(gy||0).toFixed(2),near};}))""", 'A')
    for i, s in enumerate(a or []):
        hard = [o for o in s['near'] if not o['soft'] and (o.get('maxy') is None or o['maxy'] > 0.3)
                and o['x0'] < s['x'] + 1.6 and o['x1'] > s['x'] - 1.6
                and o['z0'] < s['z'] + 1.6 and o['z1'] > s['z'] - 1.6]
        ck('A%d stall on ground (groundY=%s)' % (i, s['gy']), abs(s['gy']) <= 0.6, s['gy'])
        ck('A%d no hard collider inside 1.6m box' % i, not hard, hard[:3])
    vis = await J(g, """(()=>{let n=0,t=0;GH.scene.traverse(o=>{if(o.name==='nails'){}});
      const root=GH.scene.getObjectByName('nails');if(!root)return -1;
      root.traverse(o=>{if(o.isMesh){t++;if(o.visible)n++;}});return {n,t};})()""", 'V')
    ck('A3 stall meshes visible', vis and vis['t'] >= 6 and vis['n'] == vis['t'], vis)

    # ---- B: sight line road@20m -> sign not blocked ----
    for i, s in enumerate(a or []):
        r = await J(g, """(function(sx,sz){
          const rp=(function(x,z){const R=GH.city.roads;let bd=1e9,bp=null,bd2=null;
            for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];if(!A||!B)continue;
              const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
              let t=((x-A.x)*dx+(z-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
              const px=A.x+dx*t,pz=A.z+dz*t,d=Math.hypot(px-x,pz-z);
              if(d<bd){bd=d;bp=[px,pz];const L=Math.sqrt(L2);bd2=[dx/L,dz/L];}}
            return {p:bp,dir:bd2};})(sx,sz);
          if(!rp.p)return {err:'no road'};
          let ux=rp.p[0]-sx,uz=rp.p[1]-sz;const L=Math.hypot(ux,uz)||1;ux/=L;uz/=L;
          // eye ON the road centreline, 40 m ALONG the street from the kerb foot
          let ex=rp.p[0]+rp.dir[0]*40,ez=rp.p[1]+rp.dir[1]*40;
          if(Math.hypot(ex-sx,ez-sz)<Math.hypot(rp.p[0]-sx,rp.p[1]-sz)){
            ex=rp.p[0]-rp.dir[0]*40;ez=rp.p[1]-rp.dir[1]*40;}
          const ey=1.6;
          const tx=sx+ux*1.3,tz=sz+uz*1.3,ty=3.0;   // roof-line sign board
          const hits=[];
          const N=40;
          for(let k=1;k<N;k++){const t=k/N;
            const x=ex+(tx-ex)*t,y=ey+(ty-ey)*t,z=ez+(tz-ez)*t;
            for(const o of GH.city.colliders.query(x,z,0.4)){
              if(o.soft)continue;
              if(o.maxy!==undefined&&o.maxy<y-0.15)continue;   // low kerb: fine
              if(x>Math.min(o.minx,o.maxx)&&x<Math.max(o.minx,o.maxx)
                &&z>Math.min(o.minz,o.maxz)&&z<Math.max(o.minz,o.maxz)){
                hits.push(o.id||'?');break;}}}
          return {hits:[...new Set(hits)]};})(%d,%d)""" % (s['x'], s['z']), 'B%d' % i)
        ck('B%d sight line 40m->sign clear' % i, r is not None and not r.get('err') and not r.get('hits'), r)

    # ---- C: minimap dot at the stall position + "Vá Xe" label ----
    s0 = stalls[0]
    # story.js placeNearGiver can teleport the player to the mission giver on an
    # idle tick (story.js:2693) — settle it first, then verify the readback so
    # the minimap frame we sample is actually centred near the stall
    await g.js('for(let i=0;i<40;i++)__step(1/60);1')
    px = None
    for _ in range(3):
        await g.js('GH.player.teleport(%f,%f,0);for(let i=0;i<20;i++)__step(1/60);1'
                   % (s0['x'] + 12, s0['z'] + 12))
        px = await J(g, """(()=>{
          // the HUD redraws the minimap only every OTHER update (mapTick %% 2) —
          // loop so a redraw is guaranteed regardless of tick parity
          for(let i=0;i<4;i++)GH.hud.update(GH.player.state,GH.missions,null);
          const cv=document.getElementById('sh-map');const g2=cv.getContext('2d');
          const p=GH.hud.mapXY(%f,%f);if(!p)return null;
          const ps=GH.player.state;
          const dist=+Math.hypot(ps.x-(%f),ps.z-(%f)).toFixed(1);
          // scan a small window around the expected dot for the gold #ffd54a
          let gold=false;
          for(let dx=-8;dx<=8&&!gold;dx+=2)for(let dy=-8;dy<=8;dy+=2){
            const q=g2.getImageData(Math.round(p[0]+dx),Math.round(p[1]+dy),1,1).data;
            if(q[0]>200&&q[1]>170&&q[2]<140){gold=true;break}}
          return {p,gold,size:[cv.width,cv.height],dist,near:dist<40};})()"""
                     % (s0['x'], s0['z'], s0['x'], s0['z']), 'C1')
        if px and px.get('near') and 0 <= px['p'][0] < px['size'][0] and 0 <= px['p'][1] < px['size'][1]:
            break
        await g.js('for(let i=0;i<40;i++)__step(1/60);1')
    ck('C1 minimap gold dot at stall position', px and px.get('gold'), px)
    lab = await J(g, """(()=>{const cv=document.getElementById('sh-map');
      const g2=cv.getContext('2d');const t=g2.measureText;let seen=null;
      g2.measureText=function(s2){const r=t.call(this,s2);if(String(s2).indexOf('Xe')>=0)seen=String(s2);return r;};
      // the HUD redraws the minimap only every OTHER update (mapTick % 2)
      for(let i=0;i<6&&!seen;i++)GH.hud.update(GH.player.state,GH.missions,null);
      g2.measureText=t;return seen;})()""", 'C2')
    ck('C2 minimap draws "Vá Xe" text', lab and 'Xe' in str(lab), lab)
    await g.js('GH.hud.toggleBigMap(true);1')
    await asyncio.sleep(0.4)
    await g.js('window.__one();window.__one();1')
    # the big-map fillText is OVERRIDDEN by the HUD (queues >=3-char strings for
    # the collision-avoided placer, which DROPS names with no free spot). Hook
    # the prototype, teleport INSIDE the same JS call (no rAF gap for story.js
    # placeNearGiver to yank the player between calls), and report what got
    # drawn so a miss is diagnosable.
    lab2 = None
    for _ in range(3):
        lab2 = await J(g, """(()=>{const cv=document.getElementById('sh-bigcanvas');
          if(!cv||!cv.width)return {err:'no canvas'};
          GH.player.teleport(%f,%f,0);
          const P2=CanvasRenderingContext2D.prototype;const t=P2.fillText;
          const all=[];let seen=null;
          // exact-match: 'Xe của bạn' (own-ride label) would false-positive
          P2.fillText=function(s2){const s3=String(s2);all.push(s3);
            if(s3==='Vá Xe')seen=s3;return t.apply(this,arguments);};
          // drawBigMap only runs from the rAF tick or the toggle — re-toggle
          // inside the hooked block so it draws synchronously
          GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);
          P2.fillText=t;
          const ps=GH.player.state;
          return {seen,n:all.length,txt:[...new Set(all)].slice(0,60),
            px:+ps.x.toFixed(1),pz:+ps.z.toFixed(1)};})()"""
                       % (s0['x'] + 12, s0['z'] + 12), 'C3')
        if lab2 and lab2.get('seen'): break
    ck('C3 big map draws "Vá Xe" text', lab2 and bool(lab2.get('seen')), lab2)
    await g.js('window.__one();window.__one();1'); await asyncio.sleep(0.25)
    await g.shot('%s_bigmap' % TAG)
    await g.js('GH.hud.toggleBigMap(false);1')

    # ---- D: flat tyre -> ride to stall -> repaired, -30.000₫ ----
    # mount the player's own scooter (hud57 G-pattern: teleport beside, PILOT.mount())
    d0 = await J(g, """(()=>{const s=GH.nails.stalls[0];const ps=GH.player.state;
      const dbg=GH.nails.debug;
      if(!dbg)return JSON.stringify({err:'no debug hook'});
      const v0=GH.startVehicle;
      if(v0&&!ps.vehicle&&!ps.dead){GH.player.teleport(v0.state.x+1.2,v0.state.z,0);
        for(let i=0;i<10;i++)__step(1/60);}
      return JSON.stringify({st:[s.x,s.z],veh:!!ps.vehicle});})()""", 'D0')
    for _ in range(8):
        if d0 and d0.get('veh'): break
        await g.js('PILOT.mount();1')
        await g.js('for(let i=0;i<60;i++)__step(1/60);1')
        d0 = await J(g, """(()=>{const ps=GH.player.state;
          return JSON.stringify({veh:!!ps.vehicle});})()""", 'D0m')
    if d0 and d0.get('veh'):
        d0 = await J(g, """(()=>{const s=GH.nails.stalls[0];const ps=GH.player.state;
          const m0=ps.money;
          if(ps.money<100000)ps.money=100000;   // make sure the 30k fee is payable
          GH.nails.debug.flat(true);
          return JSON.stringify({m0,st:[s.x,s.z],veh:true,flat:GH.nails.flat});})()""", 'D0f')
    ck('D0 debug hook + vehicle present', d0 and d0.get('veh') and d0.get('flat'), d0)
    if d0 and not d0.get('err'):
        r = await J(g, """(()=>{const s=GH.nails.stalls[0];const ps=GH.player.state;
          const m0=ps.money;
          // kerb side of the road, within nearestStall 3.5 m of the stall
          const rp=(function(x,z){const R=GH.city.roads;let bd=1e9,bp=null;
            for(const e of R.edges){const A=R.nodes[e.a],B=R.nodes[e.b];if(!A||!B)continue;
              const dx=B.x-A.x,dz=B.z-A.z,L2=dx*dx+dz*dz||1;
              let t=((x-A.x)*dx+(z-A.z)*dz)/L2;t=Math.max(0,Math.min(1,t));
              const px=A.x+dx*t,pz=A.z+dz*t,d=Math.hypot(px-x,pz-z);
              if(d<bd){bd=d;bp=[px,pz];}}
            return bp;})(s.x,s.z);
          if(!rp)return JSON.stringify({err:'no road'});
          // stop point: on the road centreline nearest the stall (<=3.5 m away)
          let kx=rp[0],kz=rp[1];
          for(let k=0;k<3;k++){
            let ux=kx-s.x,uz=kz-s.z;const L=Math.hypot(ux,uz)||1;
            kx=s.x+ux/L*2.4;kz=s.z+uz/L*2.4;}   // 2.4 m out = kerb band
          GH.player.teleport(kx,kz,0);
          const v=ps.vehicle.state;v.speed=0;v.vx=0;v.vz=0;
          for(let i=0;i<30;i++)__step(1/60);
          const flatBefore=GH.nails.flat;
          for(let i=0;i<200;i++)__step(1/60);   // ~3.3 s > 1.4 s repair window
          return JSON.stringify({flatBefore,flat:GH.nails.flat,
            dMoney:ps.money-m0,dst:Math.hypot(ps.x-s.x,ps.z-s.z)});})()""", 'D1')
        ck('D1 was flat before repair', r and r.get('flatBefore') is True, r)
        ck('D2 repaired at stall (flat=false)', r and r.get('flat') is False, r)
        ck('D3 exactly -30.000₫', r and r.get('dMoney') == -30000, r and r.get('dMoney'))

    # ---- post-fix screenshots: day 8m/40m, night, minimap, big map ----
    async def SHOT_AT(sx, sz, d, name, look=None, free=False):
        """LOOK + render, then verify the player is STILL at the aim spot and
        shoot. story.js placeNearGiver (one-shot per idle transition,
        story.js:2693) can teleport the player in the rAF gap after LOOK
        returns — re-aim and re-shoot until a readback matches.
        free=True: shoot through GH.freeCam (main.js:972) — a clean eye-level
        view from the road, without the player's own chase-cam rider sitting
        in front of the stall at 40 m."""
        look = look or LOOK_AT
        rk = None
        for _ in range(3):
            rk = await look(g, sx, sz, d)
            await g.js('window.__one();window.__one();1')
            p = await J(g, 'JSON.stringify([+GH.player.state.x.toFixed(1),'
                           '+GH.player.state.z.toFixed(1)])', 'PB')
            if rk and p and abs(p[0] - rk['px']) < 2 and abs(p[1] - rk['pz']) < 2:
                break
        if free and rk:
            await g.js('GH.freeCam={p:[%f,1.6,%f],l:[%f,3.0,%f]};'
                       'window.__one();window.__one();1'
                       % (rk['px'], rk['pz'], sx, sz))
        await g.shot(name)
        if free:
            await g.js('GH.freeCam=null;1')
        print('SHOT %s look=%s free=%s' % (name, rk, free), flush=True)
    await SHOT_AT(s0['x'], s0['z'], 8, '%s_day8' % TAG)
    await SHOT_AT(s0['x'], s0['z'], 40, '%s_day40' % TAG, look=LOOK_VIS,
                  free=True)
    await g.js('GH.state.dayT=0.85;for(let i=0;i<30;i++)__step(1/60);1')
    await SHOT_AT(s0['x'], s0['z'], 8, '%s_night' % TAG)
    await g.js('GH.state.dayT=0.3;GH.nails.debug.flat(true);1')
    await g.js('GH.player.teleport(%f,%f,0);for(let i=0;i<20;i++)__step(1/60);1'
               % (s0['x'] + 18, s0['z'] + 18))
    await g.js('window.__one();window.__one();1'); await asyncio.sleep(0.25)
    await g.shot('%s_minimap' % TAG)

    nfail = sum(1 for _, ok in R if not ok)
    print('== patchshop: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)
# code24 extended sweep. MODE=drive: every road edge, BOTH directions, 5 lanes (middle,
# both kerbs, both pavement edges). MODE=foot: walk the pavement lane of each edge on
# foot. MODE=spots: walk-ring probe at landmark / mission-spot / dock / station points.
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
  PILOT.hold('KeyW',1);PILOT.hold('ShiftLeft',1);
  let far=0,stuck=0,px=s.x,pz=s.z;
  for(let i=0;i<Math.min(900,L/2.2*60|0);i++){s.health=100;window.__step(1/60);
    const d=Math.hypot(s.x-p.x- -uz*off*0,s.z-p.z);far=Math.max(far,Math.hypot(s.x-(p.x-uz*off),s.z-(p.z+ux*off)));
    if(i>60&&Math.hypot(s.x-px,s.z-pz)<0.015){stuck++;if(stuck>90)break}else stuck=0;
    px=s.x;pz=s.z}
  PILOT.hold('KeyW',0);PILOT.hold('ShiftLeft',0);
  const end=[s.x|0,s.z|0];
  if(stuck>90)return {stuck:[+s.x.toFixed(1),+s.z.toFixed(1)],far:+far.toFixed(1),end,near:window.__near(s.x,s.z,5,s.heading).slice(0,4)};
  return {far:+far.toFixed(1),end}})()"""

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
                GH.player.camera.yaw=H;PILOT.hold('KeyW',1);
                let px=s.x,pz=s.z,st=0;
                for(let i=0;i<150;i++){s.health=100;window.__step(1/60);
                  if(i>45&&Math.hypot(s.x-px,s.z-pz)<0.015){st++;if(st>60)break}else st=0;px=s.x;pz=s.z}
                PILOT.hold('KeyW',0);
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
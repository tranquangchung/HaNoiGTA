# Ride streets all over the map (middle, both kerbs, pavement). Every sudden stop must have a cause that really
# touches the bike; a stop with a visible gap, or with nothing there, is an "invisible wall". PART=0..3 splits the map.
import os, time
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};GH.state.dayT=.3;1")
    n = await g.js("""(()=>{const R=GH.city.roads,N=R.nodes,E=R.edges;if(GH.police)GH.police.addHeat=()=>{};
      window.__E=E.map(e=>({a:N[e.a],b:N[e.b],w:e.w||6})).filter(e=>e.a&&e.b&&Math.hypot(e.a.x-e.b.x,e.a.z-e.b.z)>12);
      const gap=(v,b)=>{ // distance from the bike's real outline (0.7 x 1.8 m) to a box
        let m=9;const s=Math.sin(v.heading),c=Math.cos(v.heading);for(let i=-3;i<=3;i++)for(const k of [-.35,0,.35]){const x=v.x+s*i*.3+c*k,z=v.z+c*i*.3-s*k;m=Math.min(m,Math.hypot(x-Math.max(b.minx,Math.min(x,b.maxx)),z-Math.max(b.minz,Math.min(z,b.maxz))))}return m};
      const box=(x,z,r)=>({minx:x-r,maxx:x+r,minz:z-r,maxz:z+r});
      window.__ride=(k,off,rev)=>{const e=__E[k],p=rev?e.b:e.a,q=rev?e.a:e.b,L=Math.hypot(q.x-p.x,q.z-p.z),ux=(q.x-p.x)/L,uz=(q.z-p.z)/L,s=GH.player.state,v=s.vehicle&&s.vehicle.state;if(!v)return {lost:1};
        s.health=100;v.x=p.x+ux*4-uz*off;v.z=p.z+uz*4+ux*off;v.heading=Math.atan2(ux,uz);v.vx=ux*12;v.vz=uz*12;v.speed=12;s.x=v.x;s.z=v.z;
        // trap: remember which line of code took the speed away
        if(!v.__trap){v.__trap=1;for(const k3 of ['vx','vz']){let val=v[k3];Object.defineProperty(v,k3,{configurable:true,enumerable:true,get:()=>val,set:(q)=>{if(Math.abs(q)<Math.abs(val)-1.2)(window.__who=window.__who||[]).push(val.toFixed(1)+'>'+q.toFixed(1)+' '+new Error().stack.split('\\n').slice(2,4).map(l=>(l.match(/([\\w-]+\\.js[^)]*?:\\d+):\\d+/)||[l,l])[1]).join(' < '));val=q}})}}
        let prev=12;const N=Math.min(400,(L-8)/12*60|0),out=[];
        for(let i=0;i<N;i++){window.__who=[];__step(1/60);const sp=Math.hypot(v.vx,v.vz);
          if(prev-sp>3){if(i>3){let best=9,what='KHONG CO GI';const see=(w,g)=>{if(g<best){best=g;what=w}};
              for(const o of GH.city.colliders.query(v.x,v.z,4)){if((o.miny||0)>(v.y||0)+1.7||(o.maxy!==undefined&&o.maxy<(v.y||0)+.05))continue;see((o.prop||(o.soft?'soft':'tuong'))+' '+[(o.minx+o.maxx)/2|0,(o.minz+o.maxz)/2|0],gap(v,o))}
              const H={scooters:[.35,.9],cyclos:[.42,1.05],cars:[.85,1.8],buses:[1.2,4.8]};
              for(const k2 in H)for(const t of GH.traffic[k2]||[]){if(Math.hypot(t.x-v.x,t.z-v.z)>9)continue;const s2=Math.sin(t.h),c2=Math.cos(t.h),s=Math.sin(v.heading),c=Math.cos(v.heading);let m=9;
                for(let i=-3;i<=3;i++)for(const q of [-.35,0,.35]){const X=v.x+s*i*.3+c*q-t.x,Z=v.z+c*i*.3-s*q-t.z,la=X*c2-Z*s2,lo=X*s2+Z*c2;m=Math.min(m,Math.hypot(Math.max(0,Math.abs(la)-H[k2][0]),Math.max(0,Math.abs(lo)-H[k2][1])))}see(k2,m)}
              for(const t of GH.traffic.peds||[])if(typeof t.x==='number')see('nguoi',gap(v,box(t.x,t.z,.3)));
              out.push([v.x|0,v.z|0,what,+best.toFixed(2),+prev.toFixed(0),+sp.toFixed(0),(window.__who||[]).slice(0,2).join(' | ')])}
            return {out,m:Math.hypot(v.x-p.x,v.z-p.z)}}
          prev=sp}
        return {out,m:L}};return __E.length})()""")
    k, T = int(os.environ.get('PART', '0')), time.time(); rides = 0; dist = 0; stops = []; lost = 0
    order = [(e * 37) % n for e in range(n)]
    for i in order[k::4]:
        if time.time() - T > float(os.environ.get('SECS', '50')): break
        raw = await g.js("""JSON.stringify((()=>{const e=__E[%d],o=[],h=e.w/2;let m=0,l=0;for(const [f,r] of [[-h+.5,0],[h+1.2,0],[h+2.6,1]]){const q=__ride(%d,f,r);if(q.lost){l=1;break}m+=q.m;o.push(...q.out)}return {o,m,l}})())""" % (i, i))
        if not str(raw).startswith("{"): print("JS:", str(raw)[:300]); break
        r = json.loads(raw)
        rides += 3; dist += r['m']; stops += r['o']; lost += r['l']
        if r['l']: break
    bad = [s for s in stops if s[3] > 0.3]
    print('part %d: %d/%d streets, %d rides, %.1f km, %d stops, %d without contact%s' % (k, rides//3, n, rides, dist/1000, len(stops), len(bad), ' LOST BIKE' if lost else ''))
    for b in bad[:25]: print('   ', b)
    print('== phantom:', 'PASS' if not bad and rides > 20 and not lost else 'FAIL')

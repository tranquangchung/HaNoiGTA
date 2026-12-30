"""di_soi.py: stroll the whole map on foot and photograph it like a tourist. PHAN=i/n share, GIO=hour, CACH=spacing m, LIST=1 only counts."""
import os, json
async def run(g):
    i, n = map(int, os.environ.get('PHAN', '0/1').split('/')); gio = float(os.environ.get('GIO', '10'))
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3'],cardSeen:[1,2]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(60);GH.player.detachVehicle();GH.player.state.money=1e6;
     window.KD=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));1""")
    pts = json.loads(await g.js("""(()=>{const c=GH.city,R=c.roads,N=R.nodes||[],E=R.edges||[],P=[];const D=%s;
      const add=(x,z,h,t)=>{if(P.some(p=>Math.hypot(p.x-x,p.z-z)<D))return;P.push({x:Math.round(x),z:Math.round(z),h:+h.toFixed(2),t})};
      const m=GH.addons.find(a=>a&&a.id==='metro');(m&&m.stations||[]).forEach(s=>add(s.exitX,s.exitZ,s.exitH+Math.PI,'ga '+s.vi));
      E.forEach(e=>{const a=N[e.a],b=N[e.b];if(!a||!b)return;const h=Math.atan2(b.x-a.x,b.z-a.z),L=Math.hypot(b.x-a.x,b.z-a.z),w=(e.w||e.width||10)/2+1.2;
        for(let s=Math.min(25,L/2);s<L;s+=D)add(a.x+(b.x-a.x)*s/L-Math.cos(h)*w,a.z+(b.z-a.z)*s/L+Math.sin(h)*w,h,'pho')});return JSON.stringify(P)})()""" % os.environ.get('CACH', '110')))
    print('KQ so cho', len(pts), pts[:2], flush=True)
    if os.environ.get('LIST'): return
    out = open(os.environ['OUT'] + '/ds.jsonl', 'a')
    print('KQ hud', await g.js("(()=>{let c=(GH.renderer&&GH.renderer.domElement)||[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];window.AN=()=>{let e=c;while(e&&e!==document.body){for(const o of e.parentElement.children)if(o!==e&&!/SCRIPT|STYLE/.test(o.tagName))o.style.opacity='0';e=e.parentElement}};AN();return c.width+'x'+c.height})()"))
    for k, p in enumerate(pts):
        if k % n != i or os.path.exists(os.environ['OUT'] + '/p%03db.jpg' % k): continue
        r = await g.js("""(()=>{const s=GH.player.state;GH.state.dayT=%f;s.health=100;GH.player.teleport(%d,%d,%f);GH.player.camera.yaw=s.heading;GH.player.camera.snap=true;ST(50);
          KD('ArrowUp',1);ST(100);KD('ArrowUp',0);ST(15);for(let i=0;i<3;i++)__render();AN();
          return JSON.stringify([+s.x.toFixed(0),+s.z.toFixed(0),+Math.hypot(s.x-(%d),s.z-(%d)).toFixed(1),s.health,+s.y.toFixed(1)])})()""" % ((gio - 6) % 24 / 24, p['x'], p['z'], p['h'], p['x'], p['z']))
        await g.shot('p%03da' % k)
        await g.js("GH.player.camera.yaw+=%f;GH.player.camera.snap=true;ST(3);for(let i=0;i<2;i++)__render();1" % 1.9); await g.shot('p%03db' % k)
        out.write(json.dumps([k, p['t'], json.loads(r)], ensure_ascii=False) + '\n'); out.flush()
    print('KQ xong', flush=True)

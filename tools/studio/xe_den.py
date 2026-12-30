"""xe_den.py: the nearest moving scooters from 35 m and from 9 m: are the riders painted?"""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;
      let c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0],e=c;while(e&&e!==document.body){for(const o of e.parentElement.children)if(o!==e&&!/SCRIPT|STYLE/.test(o.tagName))o.style.opacity='0';e=e.parentElement};GH.player.teleport(597,-425,0);ST(400);1""")
    print('KQ', await g.js("(()=>{const s=GH.player.state,L=GH.traffic.scooters.map(q=>({q,x:q.x??q.pos?.x,z:q.z??q.pos?.z})).filter(o=>o.x!=null).sort((a,b)=>Math.hypot(a.x-s.x,a.z-s.z)-Math.hypot(b.x-s.x,b.z-s.z));window.Z=L[0];return L.length+' '+JSON.stringify([Z&&Z.x|0,Z&&Z.z|0])+Object.keys(GH.traffic.scooters[0]||{}).slice(0,40)})()"))
    print('KQ loai', await g.js("(()=>{const c={};GH.traffic.scooters.forEach(q=>c[q.kind]=(c[q.kind]||0)+1);return JSON.stringify(c)})()"))
    for i in range(6):
        k = await g.js("(()=>{const L=GH.traffic.scooters.filter(v=>Math.abs(v.x-600)<260&&v.z<0),q=L[%d]||L[0];GH.player.teleport(q.x+3,q.z+3,0);ST(30);const h=q.h||0;GH.freeCam={p:[q.x+Math.cos(h)*2.8,1.4,q.z-Math.sin(h)*2.8],l:[q.x,.85,q.z]};__render();__render();return JSON.stringify([q.rig,q.rig2,q.r2,q.cargo])})()" % (i * 3)); print('KQ', i, k); await g.shot('x%d' % i)

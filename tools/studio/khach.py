"""khach.py: the people on every vehicle from close by: big swan boat, pedal swan, canoe, metro cabin, cyclo, bus."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<3;i++)__render()};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;GH.player.state.money=1e6;
      let c=[...document.querySelectorAll('canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0],e=c;while(e&&e!==document.body){for(const o of e.parentElement.children)if(o!==e&&!/SCRIPT|STYLE/.test(o.tagName))o.style.opacity='0';e=e.parentElement};
      window.KEY=c=>{const e=t=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));e('keydown');ST(3);e('keyup');ST(15)};
      window.CAM=(x,y,z,h,r,up)=>{GH.freeCam={p:[x+Math.cos(h)*r,y+up,z-Math.sin(h)*r],l:[x,y,z]};__render();__render()};1""")
    import asyncio
    print('KQ', await g.js("(()=>{const d=GH.thuyen.dock.land;GH.player.teleport(d.x,d.z,0);ST(120);return GH.nguoi.all.length})()")); await asyncio.sleep(3)
    await g.js("(()=>{ST(30);const s=GH.thuyen.dock.moor;GH.freeCam={p:[s.x+9,5.5,s.z+9],l:[s.x,3,s.z]};ST(20);return 1})()"); await g.shot('thuyen')
    await g.js("(()=>{const D=GH.addons.find(a=>Array.isArray(a.docks)).docks,k=D.find(d=>d.kind==='canoe');window.KD=k;GH.freeCam=null;GH.player.teleport(k.land.x,k.land.z,0);ST(60);const ux=k.moor.x-k.land.x,uz=k.moor.z-k.land.z,l=Math.hypot(ux,uz);GH.freeCam={p:[k.land.x+ux/l*7,3,k.land.z+uz/l*7],l:[k.land.x+ux/l*1.5,1.2,k.land.z+uz/l*1.5]};ST(20);return 1})()"); await g.shot('ben')
    await g.js("(()=>{GH.freeCam=null;const v=GH.traffic.vendors[3];GH.player.teleport(v.x+3,v.z+3,0);ST(30);GH.freeCam={p:[v.x+Math.sin(v.h)*4,1.7,v.z+Math.cos(v.h)*4],l:[v.x,.9,v.z]};ST(10);return 1})()"); await g.shot('rong')
    await g.js("GH.freeCam=null;const T=GH.traffic.cyclos[0];GH.player.teleport(T.x+3,T.z+3,0);ST(40);CAM(T.x,1,T.z,T.h||0,3.2,.7);1"); await g.shot('xichlo')
    print('KQ bong', await g.js("(()=>{GH.freeCam=null;const k=KD,p=GH.player.state;GH.player.teleport(k.land.x,k.land.z,0);ST(40);window.SEE=n=>{GH.freeCam={p:[k.moor.x+7,9,k.moor.z+9],l:[k.moor.x,0,k.moor.z]};ST(12)};SEE();return JSON.stringify([k.land,k.moor])})()")); await g.shot('truoc')
    print('KQ di', await g.js("(()=>{GH.freeCam=null;const K=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true})),p=GH.player.state;p.money=1e6;K('KeyE',1);ST(4);K('KeyE',0);ST(20);K('ArrowUp',1);ST(300);K('ArrowUp',0);SEE();return JSON.stringify([p.vehicle&&p.vehicle.type,p.x|0,p.z|0])})()")); await g.shot('sau')

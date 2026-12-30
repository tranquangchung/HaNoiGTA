async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(60);if(!GH.player.state.onFoot)GH.player.detachVehicle();GH.player.state.money=1e6;const d=GH.thuyen.dock;GH.player.teleport(d.land.x,d.land.z,0);ST(60);
     window.T=[];const t0=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return t0.apply(this,arguments)};
     window.K=(t,n)=>{const f=()=>new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true,cancelable:true});(document.activeElement||document.body).dispatchEvent(f());ST(n)};__render();1""")
    for n in (2, 8, 30):
        print('KQ giu', n, await g.js("(()=>{const p=GH.player.state,m=p.money;K('keydown',%d);K('keyup',20);const v=p.vehicle;const r=JSON.stringify([v?v.type:'khong',m-p.money,T.splice(0)]);if(v){GH.thuyen.end();ST(120)}return r})()" % n))
    for dx, dz in ((1.5, 0), (-1.5, 0), (0, 1.5), (0, -1.5)):
        print('KQ lech', dx, dz, await g.js("(()=>{const p=GH.player.state,d=GH.thuyen.dock;GH.player.teleport(d.land.x+9,d.land.z+9,0);ST(20);GH.player.teleport(d.land.x+(%s),d.land.z+(%s),0);ST(30);K('keydown',8);K('keyup',20);const v=p.vehicle;const r=JSON.stringify([v?v.type:'khong',T.splice(0)]);if(v&&v.type=='cruise'){GH.thuyen.end();ST(120)}else if(v)GH.player.detachVehicle();return r})()" % (dx, dz)))
    await g.js("__render();1"); await g.shot('ben')

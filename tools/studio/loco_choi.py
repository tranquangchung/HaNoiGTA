"""loco_choi.py: play hopscotch with the real keys: a clean win, then the three mistakes."""
import os, asyncio, json
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.tap('Enter');for(let j=0;j<20;j++)__step(1/60)};GH.state.dayT=.2;window.T=[];const t0=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return t0.apply(this,arguments)};window.L=GH.danfolk.loco;window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(30);if(GH.player.state.vehicle&&!GH.player.state.onFoot)GH.player.detachVehicle();ST(10);GH.player.teleport(720,-177,0);ST(60);__render();ST(30);__render();PILOT.tap('KeyB');ST(20);__render();1")
    print('KQ vao', await g.js("JSON.stringify(L.state())"))
    R = "(()=>{const s=L.state(),far=s.pebbles.includes(s.cell+1);if(far)PILOT.hold('ArrowUp',1);PILOT.tap('KeyJ');let top=0,y0=GH.player.state.y,x0=GH.player.state.x,m=0;for(let i=0;i<(far?18:12);i++){__step(1/60);m=Math.max(m,Math.abs(GH.player.state.x-x0));top=Math.max(top,GH.player.state.y-y0)}__render();return JSON.stringify([far,+top.toFixed(2),+m.toFixed(2)])})()"
    for k in range(9):
        r = await g.js(R)
        if k in (0, 2) or 'true' in str(r): print('nhay', r); await g.shot('bay%d' % k)
        await g.js("ST(30);PILOT.hold('ArrowUp',0);ST(6);__render();1")
        if k == 1: print('cho', await g.js("JSON.stringify([GH.player.state.x,GH.player.state.y,GH.player.state.z,GH.city.groundY(GH.player.state.x,GH.player.state.z)].map(v=>+v.toFixed(2)))")); await g.shot('dung')
        if await g.js("T.some(t=>/Vượt hết/.test(t))") in (True, 'true'): break
    print('KQ thang', await g.js("JSON.stringify([T.slice(-3),L.state()])"))
    print('KQ an mung 5 giay', await g.js("(()=>{const x=GH.player.state.x;ST(300);__render();__render();return JSON.stringify([L.state().cell,!!L.state().won,+(GH.player.state.x-x).toFixed(2),[...document.querySelectorAll('div')].map(e=>e.children.length?'':e.textContent).filter(t=>/ván nữa/.test(t))])})()")); await g.shot('mung')
    await asyncio.sleep(.8); print('KQ J van moi', await g.js("PILOT.tap('KeyJ');ST(5);JSON.stringify([L.state().cell,L.state().won,L.state().active])"))
    print('KQ dung lau', await g.js("T.length=0;PILOT.tap('KeyJ');ST(240);JSON.stringify([T,L.state().cell])"))
    print('KQ nhay coc', await g.js("T.length=0;while(L.state().pebbles.includes(1))1;PILOT.hold('ArrowUp',1);PILOT.tap('KeyJ');ST(90);PILOT.hold('ArrowUp',0);JSON.stringify([T,L.state().cell])"))
    print('KQ dam soi', await g.js("T.length=0;for(let i=0;i<9&&!T.length;i++){PILOT.tap('KeyJ');ST(32);if(L.state().slip>0)ST(60)}JSON.stringify([T,L.state().cell])"))
    print('KQ ra', await g.js("PILOT.tap('KeyB');ST(10);const a=L.state().active,x=GH.player.state.x,z=GH.player.state.z;PILOT.hold('ArrowUp',1);ST(60);PILOT.hold('ArrowUp',0);JSON.stringify([a,+Math.hypot(GH.player.state.x-x,GH.player.state.z-z).toFixed(1)])"))

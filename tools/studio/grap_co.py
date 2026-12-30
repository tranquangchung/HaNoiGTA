"""grap_co.py: a Grap order is guided by the two flags on the maps only: nothing floats on the screen."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);__render()};ST(150);GH.player.state.money=1e6;
     window.TAP=c=>{const k=t=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));k('keydown');ST(3);k('keyup');ST(20)};
     window.I=()=>{const e=document.getElementById('st-dest'),s=GH.gig.state;return JSON.stringify([s.phase,'mui ten '+(document.getElementById('st-arrow')?'CON':'het'),'nhan '+getComputedStyle(e).display,(document.getElementById('grapTrack')||{}).innerText])};1""")
    print('KQ don', await g.js("(()=>{const r=GH.gig.debug.make('hang');ST(30);TAP('KeyY');ST(60);for(let i=0;i<5;i++)TAP('Enter');return JSON.stringify(r).slice(0,60)+I()})()"))
    await g.shot('nho'); await g.js("TAP('KeyM');ST(20);1"); await g.shot('to'); await g.js("TAP('KeyM');1")
    print('KQ gan cho don', await g.js("(()=>{const o=GH.gig.state.order;const v=GH.player.state;GH.player.teleport(o.ptA.x+18,o.ptA.z+4,0);ST(60);return I()})()"))

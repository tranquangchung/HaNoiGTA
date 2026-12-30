"""tau_xuong.py: a real metro ride Cat Linh -> Thai Ha with the umbrella: the old man is in front of the camera on the way out."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3','ch1m4','ch1m5'],cardSeen:[1,2]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<4;i++)__render()};ST(60);GH.player.detachVehicle();GH.player.state.money=1e6;
     window.B=GH.bian;window.MT=GH.addons.find(a=>a&&a.id==='metro');window.KEY=c=>{const e=t=>dispatchEvent(new KeyboardEvent(t,{code:c,key:c,bubbles:true}));e('keydown');ST(3);e('keyup');ST(15)};
     B.mature();B.force('tau_dien');B.accept();ST(60);let q=B.step;GH.player.teleport(q.x,q.z,0);ST(60);q=B.step;GH.player.teleport(q.x,q.z,0);ST(60);1""")
    await g.js("KEY('KeyE');1"); await g.shot('ve')
    print('KQ tren tau', await g.js("(()=>{KEY('ArrowDown');KEY('KeyE');ST(60);return JSON.stringify([!!MT.ride,MT.ride&&MT.ride.to])})()"))
    print('KQ xuong', await g.js("(()=>{let s=0;while(MT.ride&&s<150){for(let i=0;i<60;i++)__step(1/60);s++}ST(50);const p=GH.player.state;return JSON.stringify([s,B.sv.cur&&B.sv.cur.data,B.step&&B.step.obj,+p.x.toFixed(1),+p.z.toFixed(1)])})()"))
    await g.shot('xuong')
    print('KQ di bo toi', await g.js("(()=>{const e=t=>dispatchEvent(new KeyboardEvent(t,{code:'ArrowUp',key:'ArrowUp',bubbles:true}));e('keydown');let i=0;for(;i<600&&B.sv.cur;i++)__step(1/60);e('keyup');ST(30);return JSON.stringify([i,B.sv.cur,Object.keys(B.sv.done)])})()"))
    await g.shot('tra')

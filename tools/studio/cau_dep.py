"""cau_dep.py: the sandal errand played with keys: rent the duck boat, pedal out, miss once, hook it, reel it in."""
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1','ch1m2','ch1m3','ch1m4','ch1m5'],cardSeen:[1,2,3]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<3;i++)__render()};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;GH.player.state.money=1e5;
      window.K=(c,d)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,key:c,bubbles:true}));window.FI=()=>GH.addons.find(a=>a.id==='bi_an').fishing;window.TAP=c=>{K(c,1);ST(4);K(c,0);ST(10)};GH.bian.force('dep');GH.bian.accept();ST(40);1""")
    print('KQ viec', await g.js("JSON.stringify([GH.bian.sv.cur,GH.bian.step])"))
    print('KQ len', await g.js("(()=>{const q=GH.bian.step;GH.player.teleport(q.x,q.z,0);ST(30);TAP('KeyE');ST(30);const p=GH.player.state;return JSON.stringify([p.vehicle&&p.vehicle.type,p.onFoot,p.money,GH.bian.step])})()")); await g.shot('len')
    for i in range(14):
        r = await g.js("""(()=>{const F=FI(),p=GH.player.state;for(let i=0;i<150;i++){const q=GH.bian.step;if(!q)break;const d=Math.hypot(q.x-p.x,q.z-p.z),h=p.vehicle.state.heading;let a=Math.atan2(q.x-p.x,q.z-p.z)-h;a=Math.atan2(Math.sin(a),Math.cos(a));
          K('ArrowUp',d>9);K('ArrowLeft',a>.12);K('ArrowRight',a<-.12);if(d<9)K('ArrowDown',p.speed>.6);__step(1/60)}for(const c of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])K(c,0);ST(1);const f=F.state();return JSON.stringify([f.ph,f.why,+f.d.toFixed(1)])})()""")
        if '"ready",""' in r: break
    print('KQ toi', i, r); await g.shot('san')
    W = "(()=>{const F=FI();K('KeyJ',1);for(let i=0;i<200;i++){__step(1/60);const f=F.state(),z=(f.d-2)/13;if(%s)break}ST(0);return JSON.stringify(F.state())})()"
    await g.js(W % "f.pw>z+.3"); await g.shot('vung'); print('KQ truot', await g.js("K('KeyJ',0);ST(70);FI().state().ph+' '+FI().state().miss"))
    await g.js("ST(60)"); await g.js(W % "Math.abs(f.pw-z)<.04"); print('KQ trung', await g.js("K('KeyJ',0);ST(56);FI().state().ph"))
    print('KQ dut', await g.js("(()=>{const F=FI();K('KeyJ',1);let s='';for(let i=0;i<900&&F.state().ph==='reel';i++){__step(1/60);if(F.state().fight&&F.state().ten>.35)break}ST(0);return JSON.stringify(F.state())})()")); await g.shot('keo')
    print('KQ xong', await g.js("""(()=>{const F=FI();K('KeyJ',0);let n=0;for(let i=0;i<4500&&GH.bian.sv.cur;i++){const f=F.state();if(f.ph==='reel')K('KeyJ',!f.fight&&f.ten<.8);else if(f.ph==='ready'||f.ph==='aim'){const z=(f.d-2)/13;if(f.ph==='ready'){K('KeyJ',0);K('KeyJ',1)}else if(Math.abs(f.pw-z)<.04)K('KeyJ',0)}__step(1/60);n=i}K('KeyJ',0);ST(20);return JSON.stringify([n/60,GH.bian.sv.cur,F.state().ph,!!GH.freeCam])})()""")); await g.shot('xong')

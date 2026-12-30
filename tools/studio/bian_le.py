"""bian_le.py: errand odds and ends: reload, short of money, later, drop, death, Grap/mission parking."""
async def run(g):
    J = """window.__run=false;ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};window.P=()=>GH.player.state;window.B=GH.bian;window.PH=GH.addons.find(a=>a&&a.id==='phone');
      window.T=[];const t0=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return t0.apply(this,arguments)};window.S=()=>JSON.stringify([B.sv.cur&&[B.sv.cur.id,B.sv.cur.data],B.sv.parked&&B.sv.parked.id,B.sv.offer,B.step&&B.step.obj,T.splice(0).slice(-2)]);ST(90);if(P().vehicle&&!P().onFoot)GH.player.detachVehicle();1"""
    await g.js("GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});1"); await g.js(J)
    await g.js("P().money=1000;B.mature();B.force('truc_thang');ST(60);1")
    print('KQ loi moi', await g.js("S()"))
    print('KQ thieu tien', await g.js("(()=>{B.accept();ST(60);const s=B.step;GH.player.teleport(s.x,s.z,0);ST(60);const e=t=>dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));e('keydown');ST(3);e('keyup');ST(40);return S()+' '+P().onFoot+' '+P().money})()"))
    print('KQ chet', await g.js("(()=>{P().money=1e6;(GH.player.damage?GH.player.damage(999):0,P().health=0);ST(120);const r=S()+' chet='+P().dead;return r})()"))
    print('KQ sau', await g.js("(()=>{ST(900);return S()+' chet='+P().dead})()"))
    print('KQ don Grap', await g.js("(()=>{B.mature();B.force('oto');B.accept();ST(60);const s=GH.story.debug;const a=S();s.start&&s.start('ch1m1');ST(120);const b=S();s.abort&&s.abort();return a+' >> '+b+' '+Object.keys(s).join(',').slice(0,240)})()"))

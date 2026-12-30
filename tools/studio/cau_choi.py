"""cau_choi.py: shuttlecock with real keys: a good player, one who never steps, one who mashes Space."""
import os
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(30);if(GH.player.state.vehicle&&!GH.player.state.onFoot)GH.player.detachVehicle();GH.state.dayT=.15;GH.player.teleport(-17,-235,0);ST(40);__render();ST(20);__render();PILOT.tap('KeyB');ST(10);__render();window.D=GH.danfolkDacau;1")
    print('KQ vao', await g.js("JSON.stringify(D.thu)"))
    BOT = """(async kind=>{let mx=0,t=0,miss=0,ph='',won=0,cd=0;for(let i=0;i<60*70&&D.thu.active;i++){const s=D.thu;
       if(kind!=='dung'){const e=s.aim-s.off;PILOT.hold('ArrowRight',e>.15?1:0);PILOT.hold('ArrowLeft',e<-.15?1:0)}
       if(cd>0)cd--;if(kind==='loan'?i%8===0:(s.land&&s.phase==='fly'&&s.y<1.2&&s.y>.35&&cd<=0)){PILOT.tap('Space');cd=20}
       __step(1/60);GH.addons.find(a=>a.id==='danfolk_dacau').frame(1/60);if(s.phase==='drop'&&ph!=='drop')miss++;ph=s.phase;mx=Math.max(mx,s.streak);if(s.won&&!won){won=Math.round(i/60);break}GH.state.dayT=.15}
       PILOT.hold('ArrowRight',0);PILOT.hold('ArrowLeft',0);return JSON.stringify({kind,lien:mx,rot:miss,thang:won})})"""
    for k in ('gioi', 'dung', 'loan'):
        print('KQ', await g.js(BOT + "('%s')" % k), flush=True)
        await g.js("__render();1"); await g.shot(k)
        await g.js("PILOT.tap('KeyB');ST(20);PILOT.tap('KeyB');ST(10);1")

"""cau_xem.py: three pictures of a shuttlecock round and two of the kite, at a laptop's window size."""
import os
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(30);if(GH.player.state.vehicle&&!GH.player.state.onFoot)GH.player.detachVehicle();GH.state.dayT=.15;GH.player.teleport(-17,-235,0);ST(40);__render();ST(400);__render();PILOT.tap('KeyB');ST(10);__render();window.D=GH.danfolkDacau;window.FR=GH.addons.find(a=>a.id==='danfolk_dacau');1")
    await g.js("(()=>{let i=0;while(i++<900&&!(D.thu.land&&D.thu.streak>=1&&D.thu.y>1.9&&D.thu.aim)){const s=D.thu,e=s.aim-s.off;PILOT.hold('ArrowRight',e>.15?1:0);PILOT.hold('ArrowLeft',e<-.15?1:0);if(s.land&&s.y<1.2&&s.y>.35)PILOT.tap('Space');__step(1/60);FR.frame(1/60)}__render()})();1"); await g.shot('cau1')
    print('KQ', await g.js("JSON.stringify(D.thu)"))
    await g.js("(()=>{let i=0;const k0=D.thu.streak;while(i++<200&&D.thu.streak===k0){const s=D.thu,e=s.aim-s.off;PILOT.hold('ArrowRight',e>.15?1:0);PILOT.hold('ArrowLeft',e<-.15?1:0);if(s.land&&s.y<1.2&&s.y>.35)PILOT.tap('Space');__step(1/60);FR.frame(1/60)}for(let j=0;j<8;j++){__step(1/60);FR.frame(1/60)}__render()})();1"); await g.shot('cau2')
    print('KQ thoat', await g.js("PILOT.tap('KeyB');ST(10);__render();JSON.stringify([D.thu.active,!!GH.freeCam])"))

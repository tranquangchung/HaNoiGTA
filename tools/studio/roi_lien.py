"""roi_lien.py: the puppet show must stay on from 19h to 22h: with a street event, a mission and stars running."""
import os
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.tap('Enter');for(let j=0;j<20;j++)__step(1/60)};window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};window.E=GH.events;window.H=h=>GH.state.dayT=(h-6)/24;1")
    print('KQ', await g.js("""(()=>{const o=[],c=n=>o.push([n,!!E.puppet,E.active&&E.active.kind]);
      GH.state.paused=false;H(18.5);GH.player.teleport(196,-146,0);ST(60);c('18h30');H(19.05);ST(30);c('19h03');
      E.debugSpawn('stalled');ST(60);c('co su kien khac');E.cancel();ST(20);c('su kien xong');
      GH.police.setHeat(2);ST(60);c('2 sao');GH.police.setHeat(0);
      GH.story.debug.start('ch1m1');ST(60);c('dang nhiem vu');GH.story.debug.reset();GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});GH.player.teleport(196,-146,0);ST(10);
      let off=0;for(let h=19.1;h<21.95;h+=.1){H(h);ST(20);if(!E.puppet)off++}o.push(['quet 19h-22h tat',off]);
      GH.player.teleport(600,-300,0);ST(20);c('di xa');GH.player.teleport(196,-146,0);H(21);ST(20);c('quay lai');H(22.1);ST(20);c('22h06');return JSON.stringify(o)})()"""))

# code153 bug7 evidence: ch3m15 (date) topic dialog + pick toast must carry English.
# Flow: fund wallet (need gate story.js:1644 vs purse :2887) -> start ch3m15 ->
# pickup phase: ride to the lover, she boards -> ride loop until the ~30 s topic
# dlg (choices) fires -> shot b7_talk -> pick a choice -> toast shot b7_toast.
# Toast text is captured from the DOM: line 1 = vi reaction, line 2 = English (fix).
import sys,os,asyncio,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
TAG=os.environ.get('TAG','b7_after')

async def run(g):
    await patched(g, os.environ['GAME']); await g.js("1")
    # toast observer: full innerText (vi line + en line), like b5 but 2 lines
    await g.js("window.__chu=[];new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText),0)}).observe(document.body,{childList:true,subtree:true})")
    r = await g.js("""(()=>{window.__run=false;ghStart();const S=GH.story.debug;
      let ph=S.info().phase;while(ph==='intro'){PILOT.frames(.5);PILOT.tap('Enter');ph=S.info().phase}
      for(let k=0;k<8;k++){PILOT.tap('Enter');PILOT.frames(.5)}
      // purse() (story.js:2887) reads the first of player/state/pstate with numeric money
      let money=null;
      for(const q of [GH.player,GH.state,GH.player.state])
        if(q&&typeof q.money==='number'){q.money=50000;money=50000}
      return JSON.stringify({phase:S.info().phase,money})})()""")
    print('B7boot',r)
    r = await g.js("""(()=>{const S=GH.story.debug;const ok=S.start('ch3m15');const i=S.info();
      const s=S.state()||{};
      const v=GH.startVehicle;
      if(v&&!GH.player.state.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);
        for(let k=0;k<10;k++)__step(1/60)}
      PILOT.mount();for(let k=0;k<90;k++)__step(1/60);
      const p=GH.player.state;
      return JSON.stringify({ok,phase:i.phase,cur:i.cur,on:!!(p.vehicle&&!p.onFoot),
        stPhase:s.phase,pick:s.pick?{x:Math.round(s.pick.x),z:Math.round(s.pick.z)}:null,
        wps:(s.wps||[]).length,nb:PILOT.beacons().length})})()""")
    print('B7start',r)
    # ride loop: Enter through any dlg; drive to nearest beacon; stop on the topic dlg
    r = await g.js("""(()=>{const S=GH.story.debug;let n=0,fired=false,ended=null;const log=[];
      while(n<12000){
        const u=PILOT.ui();
        if(u.dlg){
          if(u.dlg.ch&&u.dlg.ch.length){fired=true;break}
          PILOT.tap('Enter');for(let k=0;k<12;k++)__step(1/60);continue}
        const f=S.info();
        if(f.phase!=='active'){ended=f.phase;break}
        const p=PILOT.pos();const b=PILOT.beacons();
        if(b.length){b.sort((m,q)=>Math.hypot(m.x-p.x,m.z-p.z)-Math.hypot(q.x-p.x,q.z-p.z));
          PILOT.drive(b[0],12,2)}
        if(n%600===0){const s=S.state()||{};
          log.push({n,ev:s.evIdx,i:s.i,ph:s.phase,aff:Math.round(s.hudA||0)})}
        __step(1/60);n++}
      PILOT.relAll();
      const s=S.state()||{};
      return JSON.stringify({fired,ended,n,evIdx:s.evIdx,i:s.i,ph:s.phase,
        aff:Math.round(s.hudA||0),dlg:PILOT.ui().dlg,log,chu:__chu.splice(0)})})()""")
    print('B7drive',r)
    # shot 1: the topic dialog with choices open
    r = await g.js("""(()=>{for(let k=0;k<3;k++)__render();
      return JSON.stringify({dlg:PILOT.ui().dlg})})()""")
    print('B7talk',r)
    await g.shot(TAG+'_talk')
    # shot 2: pick a choice -> toast must show the English line. The observer
    # flushes on setTimeout(0): pick in one call, read __chu after an await gap
    r = await g.js("""(()=>{const u=PILOT.ui();if(!u.dlg||!u.dlg.ch)return JSON.stringify({skip:'no dlg'});
      window.__chu.length=0;
      let idx=1;for(let j=0;j<u.dlg.ch.length;j++)if(u.dlg.ch[j].indexOf('—')<0){idx=j;break}
      PILOT.tap('Digit'+(idx+1));
      for(let k=0;k<100;k++)__step(1/60);
      for(let k=0;k<3;k++)__render();
      return JSON.stringify({idx,dlgNow:!!(PILOT.ui().dlg)})})()""")
    print('B7pick',r)
    await asyncio.sleep(0.4)
    r = await g.js("JSON.stringify({chu:window.__chu.slice()})")
    print('B7toast',r)
    await g.shot(TAG+'_toast')
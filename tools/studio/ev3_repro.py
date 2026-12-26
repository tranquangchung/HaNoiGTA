# code50 VIEC #3: dead-scooter event — model, wave bones, progress bar, completion
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r=await g.js("""(()=>{
      const evA=GH.addons.find(a=>a.id==='events');
      evA.cooldown=1e9;
      GH.player.teleport(960,-169,0);
      const e=evA.debugSpawn('stalled');
      if(!e) return JSON.stringify({err:'spawn failed'});
      GH.player.teleport(e.mx,e.mz,0);
      const tp=[GH.player.state.x,GH.player.state.z];
      for(let i=0;i<30;i++)window.__one();   // real frames: sim+render (rAF is frozen)
      const now=[GH.player.state.x,GH.player.state.z];
      const root=GH.scene.getObjectByName('street-events');
      let waveBone=false, kids=0;
      if(root){root.traverse(o=>{if(o.name==='UpperArmR')waveBone=true});kids=root.children.length;}
      const pw=document.getElementById('ev-prog');
      // cinematic override: the story can teleport the player mid-shot, so aim
      // a free camera at the event instead of relying on the follow cam
      GH.freeCam={p:[e.mx-7,2.3,e.mz+3.2], l:[e.mx,1.0,e.mz]};
      for(let i=0;i<20;i++)window.__one();
      evA.frame(0.016);   // drive the hook by hand in case __one never reaches it
      return JSON.stringify({spot:[e.mx,e.mz], tp, now, waveBone, kids,
        act: !!evA.active, need: evA.active&&evA.active.need,
        bar: pw?pw.style.display:'none', fill: pw?pw.children[1].firstChild.style.width:''});
    })()""")
    print('EV3 SPAWN', r)
    await g.shot('ev3_close')
    await g.js("(()=>{const evA=GH.addons.find(a=>a.id==='events');const a=evA.active;if(a){GH.freeCam={p:[a.mx+1.5,1.8,a.mz-6.5], l:[a.mx,1.0,a.mz]};for(let i=0;i<20;i++)window.__one();}})()")
    await g.shot('ev3_close2')
    r=await g.js("""(()=>{
      const evA=GH.addons.find(a=>a.id==='events');
      GH.player.teleport(evA.active.mx+3,evA.active.mz,0);
      let guard=0;
      while(evA.active&&guard++<20) evA.update(0.25);
      const pw=document.getElementById('ev-prog');
      return JSON.stringify({after:evA.active, stats:evA.stats, bar:pw.style.display});
    })()""")
    print('EV3 HELP', r)
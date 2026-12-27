# Q5 task 1: prompt "[E] Xuống xe để nói chuyện" khi cưỡi xe gần người phát nhiệm vụ.
# A: trên xe, gần giver, dừng  → prompt [E] + screenshot
# B: trên xe, chạy qua 8 m/s   → prompt ẩn, nearGiver=false (Q vẫn cho radio)
# C: đi bộ gần giver           → prompt [Q] như cũ
# D: bấm E xuống xe            → prompt [Q] hiện ngay sau khi xuống
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def prompt(g):
    return json.loads(await g.js("JSON.stringify({txt:(document.getElementById('st-prompt')||{}).innerText||'',vis:(document.getElementById('st-prompt')||{}).style?document.getElementById('st-prompt').style.display:'?',near:GH.story.debug.info().nearGiver,obj:GH.story.debug.info().obj})"))

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:[]}); void 0")
    await g.js("for(let i=0;i<30;i++)__step(1/60); void 0")
    await g.js("for(let k=0;k<60&&GH.story.debug.info().phase==='card';k++){PILOT.tap('Enter');PILOT.frames(.3);__step(1/60)} void 0")
    await g.js("for(let i=0;i<30;i++)__step(1/60); void 0")
    info = json.loads(await g.js("JSON.stringify(GH.story.debug.info())"))
    gp = info['giverPos']; print('giver', info['giver'], gp)
    tp = ("(()=>{const q=%s,n={x:q.x+10,z:q.z};"
          "const v=GH.player.state.vehicle;if(v){v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;}"
          "GH.player.state.x=n.x;GH.player.state.z=n.z;GH.player.state.onFoot=false;"
          "return 'ok d='+Math.hypot(n.x-q.x,n.z-q.z);})()")
    # A: ride slow near giver
    print('tpA', await g.js(tp % json.dumps(gp))); await g.js("for(let i=0;i<20;i++)__step(1/60); PILOT.frames(0.2); void 0")
    a = await prompt(g); print('A ride-slow:', a)
    await snap(g, 'q5t1_A_ride_slow')
    # B: ride past fast — giu W cho vxat li tua toc 8 m/s that
    await g.js("PILOT.hold('ArrowUp',1); PILOT.hold('ArrowLeft',0); PILOT.hold('ArrowRight',0); void 0")
    await g.js("for(let i=0;i<40;i++)__step(1/60); void 0")
    spd = await g.js("String((GH.player.state.vehicle.state.speed||0).toFixed(1))")
    await g.js("PILOT.relAll(); void 0")
    await g.js("for(let i=0;i<5;i++)__step(1/60); PILOT.frames(0.2); void 0")
    b = await prompt(g); print('B ride-fast: spd=', spd, b)
    # C+E: dismount with E, then check [Q] prompt
    print('tpC', await g.js(tp % json.dumps(gp))); await g.js("for(let i=0;i<10;i++)__step(1/60); void 0")
    PILOTE = "PILOT.relAll();window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'E',bubbles:true,cancelable:true}));window.__step(1/60);window.__step(1/60);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',key:'E',bubbles:true,cancelable:true}));window.__step(1/60); void 0"
    await g.js(PILOTE)
    await g.js("for(let i=0;i<30;i++)__step(1/60); PILOT.frames(0.2); void 0")
    c = await prompt(g); print('C after-E onfoot:', c)
    print('onFoot=', await g.js("String(GH.player.state.onFoot)"))
    await snap(g, 'q5t1_C_onfoot_Q')
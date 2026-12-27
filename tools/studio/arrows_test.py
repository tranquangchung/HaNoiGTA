# Arrows only (WASD gone). An arrow held while a panel closes keeps driving; letting go stops.
import json,os,sys,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
bad=[]
def ok(n,c,x=''):
    print('PASS' if c else 'FAIL',n,x); c or bad.append(n)
async def f(g): return json.loads(await g.js("JSON.stringify({f:GH.ctx.input.f,l:GH.ctx.input.left,v:GH.player.state.vehicle?Math.round(Math.hypot(GH.player.state.vehicle.state.vx||0,GH.player.state.vehicle.state.vz||0)*10)/10:0,p:GH.state.paused})"))
async def roll(g,s=1.0):
    await g.js('window.__run=true;1')
    await asyncio.sleep(s+.3)
    await g.js("new Promise(r=>{let k=0;const f=()=>{++k>4?r(1):requestAnimationFrame(f)};f()})")   # real frames, however busy the machine
    await asyncio.sleep(.15)
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("(()=>{ghStart();for(let i=0;i<14;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<300;i++)__step(1/60);return 1})()")
    if not await g.js("!!(GH.ctx&&GH.ctx.input)"): await g.js("GH.ctx=GH.ctx||{};GH.ctx.input=GH.input;1")
    await g.down('KeyW'); a=await f(g); await g.up('KeyW'); ok('W does nothing',not a['f'],a)
    await g.down('KeyA'); a=await f(g); await g.up('KeyA'); ok('A does nothing',not a['l'],a)
    await g.down('ArrowUp'); a=await f(g); ok('arrow up = go',a['f']==1,a)
    # every way the game can drop a held key: a panel, the pause menu, a mission start, a talk
    for n,o,c in (('settings / pause','Escape','Escape'),('mission board','KeyL','KeyL'),('big map','KeyM','KeyM')):
        await g.key(o); await roll(g,.2); b=await f(g); await g.js("GH.ctx.input.f=0;1"); await g.key(c); await roll(g,.5); a=await f(g); ok('still going after '+n,b['p'] and not a['p'] and a['f']==1,[b,a])
    await g.js("GH.story.debug.start('ch1m2');PILOT.frames(.5);GH.ctx.input.f=0;1")
    for i in range(14): await g.key('Enter',.02); await g.js("PILOT.frames(.4)")
    await g.js("GH.ctx.input.f=0;1"); await roll(g,.6); a=await f(g); ok('still going after a mission starts',a['f']==1,a)
    await g.up('ArrowUp'); await roll(g,.4); a=await f(g); ok('letting go stops',a['f']==0,a)
    await g.down('ArrowUp'); await g.js("window.dispatchEvent(new Event('blur'));1"); await roll(g,.4); a=await f(g); ok('leaving the window lets go',a['f']==0,a); await g.up('ArrowUp')
    print('== arrows:','PASS' if not bad else 'FAIL '+str(bad))

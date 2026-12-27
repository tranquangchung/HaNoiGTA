# VIEC code68: UX pass A — title screen, intro, missions 1-3 at 3 window sizes.
# Chay: OUT=../anh SIZE=1280,720 timeout 90 python3 -u tools/studio/play.py tools/studio/ux68_a.py
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = os.environ.get('TAG', 'x')  # shot name prefix, e.g. s1280
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false')
    await asyncio.sleep(1.5)
    await snap(g, P + '_00_title')                       # title screen before ghStart
    await g.js("ghStart();for(let i=0;i<10;i++)__step(1/60)")
    await asyncio.sleep(.3); await snap(g, P + '_01_intro1')   # first intro talk
    for k in range(6):
        await g.js("PILOT.tap('Enter');for(let i=0;i<30;i++)__step(1/60)")
        await asyncio.sleep(.2); await snap(g, P + '_02_intro_%d' % k)
    ph = await g.js("GH.story.debug.info().phase")
    print('phase after intro taps:', ph)
    # skip rest of intro
    for k in range(20):
        r = await g.js("(()=>{if(GH.story.debug.info().phase!=='intro')return 'out';PILOT.tap('Enter');for(let i=0;i<20;i++)__step(1/60);return 'in'})()")
        if r == 'out': break
    print('intro done after', k, 'more taps')
    await g.js("for(let i=0;i<300;i++)__step(1/60)")
    await asyncio.sleep(.5); await snap(g, P + '_03_hud_idle')  # free roam HUD, mission goal visible?
    # mission 1
    await g.js("GH.story.debug.start('ch1m1');for(let i=0;i<20;i++)__step(1/60)")
    await asyncio.sleep(.5); await snap(g, P + '_04_m1_start')
    for k in range(10):
        await g.js("PILOT.tap('Enter');for(let i=0;i<30;i++)__step(1/60)")
    await asyncio.sleep(.5); await snap(g, P + '_05_m1_play')
    info = await g.js("JSON.stringify(GH.story.debug.info())")
    print('m1 info:', info[:300])
    # mission 2 & 3 (skip m1)
    for m, done in (('ch1m2', ['ch1m1']), ('ch1m3', ['ch1m1', 'ch1m2'])):
        await g.js("GH.story.debug.load({introSeen:true,done:%s});" % done)
        await g.js("GH.story.debug.start('%s');for(let i=0;i<20;i++)__step(1/60)" % m)
        for k in range(8):
            await g.js("PILOT.tap('Enter');for(let i=0;i<30;i++)__step(1/60)")
        await asyncio.sleep(.5); await snap(g, P + '_06_%s' % m)
        print(m, (await g.js("JSON.stringify(GH.story.debug.info())"))[:200])
    print('--- console'); [print(l) for l in g.logs[:10]]
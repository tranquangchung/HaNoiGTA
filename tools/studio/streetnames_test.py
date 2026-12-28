# streetnames: plate count, the street tag under the minimap (never over the
# arrow / N), close-up plate shots at 3 junctions (day + night, ~12 m, first
# person), and the big-map whole-town / zoomed shots. One line: PASS | FAIL.
# env: SNDEBUG=1 detail, SNIGHT=0 skips the night pass (speed).
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
# first-person eye, ~12 m from the plate along its normal; pitch .06 = min look-down
SHOT = """(()=>{const c=GH.player.camera;c.fpv=true;c.pitch=.06;c.snap=true;GH.player.teleport(%f,%f,%f);for(let i=0;i<30;i++){c.yaw=%f;__step(1/60)}__render();return 1})()"""


async def shot(g, name, x, z, h):
    await g.js(SHOT % (x, z, 1.7, h)); await asyncio.sleep(.3)
    await g.js("__run=true"); await asyncio.sleep(.4); await g.js("__run=false;__render()")
    await g.shot(name)


async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    bad = []
    n = await g.js("(()=>{const a=GH.addons.find(a=>a.id==='streetnames');return a?a.plates:-1})()")
    if n != 208: bad.append('plates ' + str(n))
    if os.environ.get('SNDEBUG'): print('plates', n)
    # warm-up: the story intro beat pulls the player away from the start spot
    # (506,-60) on the first stepped frames — burn it here, before assertions
    await g.js("GH.player.teleport(506,-300,0);for(let i=0;i<30;i++)__step(1/60)")
    # the tag under the minimap follows the street we stand on; step game time
    # by hand (headless rAF does not tick during sleeps). 100 frames = 1.67 s:
    # passes the 0.4 s throttle AND code61's 3-tick (1.2 s) commit hysteresis.
    for x, z, want in [(506, -60, 'Hàng Bông'), (506, -300, 'Hàng Bồ'), (278, 0, 'Đinh Tiên Hoàng'), (150, 196, 'Hàng Khay')]:
        await g.js("GH.player.teleport(%f,%f,0);for(let i=0;i<100;i++)__step(1/60)" % (x, z))
        t = await g.js("(()=>{const e=document.getElementById('sn-tag');return e?e.textContent:''})()")
        if t != want: bad.append('tag@%d,%d=%r' % (x, z, t))
        if os.environ.get('SNDEBUG'):
            st = await g.js("[GH.player.state.x,GH.player.state.z]")
            print('tag@%d,%d' % (x, z), repr(t), 'want', want, 'state', st)
    # close-ups: 3 junctions x day. 12 m along each plate's normal.
    PL = [('dao', 502.7, -252.2, 0.0), ('bo', 515.9, -239.0, -1.5708), ('ma', 688.7, -438.2, 0.0)]
    for nm, x, z, h in PL: await shot(g, 'sn_%s_day' % nm, x, z, h)
    # minimap: the tag must sit below the canvas, clear of the arrow and the N
    await g.js("(()=>{const c=GH.player.camera;c.fpv=false;c.snap=true;GH.player.teleport(506,-246,0);for(let i=0;i<30;i++){c.yaw=0;__step(1/60)}__run=true})()")
    await asyncio.sleep(.6); await g.js("__run=false;__render()"); await g.shot('sn_mini')
    # big map: opens on the whole town; wheel / +- zoom around the player; M and click close
    await g.js("GH.player.teleport(599,-339,0);PILOT.tap('KeyM')"); await asyncio.sleep(.5); await g.shot('sn_map1')
    await g.js("document.getElementById('sh-bigmap').dispatchEvent(new WheelEvent('wheel',{deltaY:-500,cancelable:true,bubbles:true}))")
    await asyncio.sleep(.3); await g.shot('sn_map2')
    await g.js("PILOT.tap('Equal');PILOT.tap('Equal')"); await asyncio.sleep(.3); await g.shot('sn_map3')
    c1 = await g.js("(()=>{PILOT.tap('KeyM');return getComputedStyle(document.getElementById('sh-bigmap')).display})()")
    if c1 != 'none': bad.append('M-close %s' % c1)
    await g.js("PILOT.tap('KeyM')"); await asyncio.sleep(.2)
    c2 = await g.js("(()=>{document.getElementById('sh-bigmap').dispatchEvent(new MouseEvent('click',{bubbles:true}));return getComputedStyle(document.getElementById('sh-bigmap')).display})()")
    if c2 != 'none': bad.append('click-close %s' % c2)
    if os.environ.get('SNIGHT', '1') == '1':
        await g.js("GH.state.dayT=0.75")
        await g.js("GH.addons.find(a=>a.id==='gfx').loadAll()")
        await g.until("GH.addons.find(a=>a.id==='gfx').envReady", 45)
        await g.js("(()=>{for(let i=0;i<4;i++){__step(1/60);__render()}for(let i=0;i<40;i++)GH.addons.find(a=>a.id==='gfx').frame(1/30)})()")
        for nm, x, z, h in PL: await shot(g, 'sn_%s_night' % nm, x, z, h)
    if os.environ.get('SNDEBUG'): print(bad)
    print('== streetnames:', 'PASS' if not bad else 'FAIL')
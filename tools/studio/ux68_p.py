# VIEC code68: probe — state of phone / places panel / pause after each key, no shots.
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
SKIP = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
ST = ("JSON.stringify({ph:getComputedStyle(document.getElementById('ph-root')).display,"
      "paused:!!(GH.player&&window.__paused),st:(window.GH&&GH.hud&&GH.hud.pause?'?':'?'),"
      "menu:(!!(GH.mmenu&&GH.mmenu.isOpen)),shop:!!(GH.hud.shopIsOpen&&GH.hud.shopIsOpen()),"
      "near:(document.getElementById('sh-nearlist')?getComputedStyle(document.getElementById('sh-nearlist')).display:'noid')})")
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(SKIP)
    await g.js("for(let i=0;i<60;i++)__step(1/60)")
    print('ids', await g.js("JSON.stringify([...document.querySelectorAll('div')].map(d=>d.id).filter(i=>i&&/near|ph-|pause|mmenu/.test(i)).slice(0,12))"))
    print('base', await g.js(ST))
    await g.key('KeyI'); await g.js("for(let i=0;i<10;i++)__step(1/60)")
    print('after I', await g.js(ST))
    await g.key('Escape'); await g.js("for(let i=0;i<10;i++)__step(1/60)")
    print('after Esc (phone open)', await g.js(ST))
    # places panel: teleport properly onto a life place, press B
    r = await g.js("(()=>{const L=GH.addons.find(a=>a.id==='life');const d=L&&L.debug&&L.debug.places;if(!d||!d.length)return 'noplace';const p=d[0];GH.player.teleport(p.x+1.5,p.z,0);for(let i=0;i<20;i++)__step(1/60);return p.vi})()")
    print('place', r)
    await g.key('KeyB'); await g.js("for(let i=0;i<10;i++)__step(1/60)")
    print('after B', await g.js(ST))
    await g.key('Escape'); await g.js("for(let i=0;i<10;i++)__step(1/60)")
    print('after Esc (panel open)', await g.js(ST))
    # mount bike with phone open: does phone close?
    await g.js("PILOT.mount();for(let i=0;i<40;i++)__step(1/60)")
    print('after mount', await g.js(ST))
    print('riding?', await g.js("JSON.stringify({onFoot:GH.player.state.onFoot,veh:!!GH.player.state.vehicle})"))
    # pause overlay element?
    print('pause dom', await g.js("(()=>{const e=document.getElementById('sh-pause')||document.querySelector('.sh-pause,#pause');return e?e.id+'|'+getComputedStyle(e).display:'none'})()"))
    print('--- console'); [print(l) for l in g.logs[:8]]
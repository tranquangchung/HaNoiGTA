# VIEC code68: UX pass B — panels (L M I T B), pause, dead screen, fuel-prompt staleness.
# Chay: OUT=../anh SIZE=1280,720 TAG=s1280 timeout 90 python3 -u tools/studio/play.py tools/studio/ux68_b.py
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = os.environ.get('TAG', 'x')
SKIP = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def shot(g, name, wait=.6):
    await asyncio.sleep(wait); await snap(g, P + '_' + name)
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(SKIP)
    await g.js("for(let i=0;i<120;i++)__step(1/60)")
    # prompt element state helper
    print('prompt fn', await g.js("(()=>{const el=document.querySelector('#sh-near,#sh-prompt,.sh-near');return el?el.id||el.className:'none'})()"))
    # L mission menu
    await g.key('KeyL'); await shot(g, '10_menuL'); await g.key('KeyL')
    # M big map
    await g.key('KeyM'); await shot(g, '11_mapM'); await g.key('KeyM')
    # I phone
    await g.key('KeyI'); await shot(g, '12_phoneI'); await g.key('KeyI')
    # T food stall: teleport next to a vendor
    r = await g.js("(()=>{const v=GH.traffic.vendors&&GH.traffic.vendors[0];if(!v)return 'nov';const s=GH.player.state;s.x=v.x+1.5;s.z=v.z;for(let i=0;i<20;i++)__step(1/60);return 'ok'})()")
    print('vendor', r)
    await g.key('KeyT'); await shot(g, '13_stallT')
    print('stall open?', await g.js("!!(GH.hud.shopIsOpen&&GH.hud.shopIsOpen())"))
    await g.key('KeyT')
    # B eatery: first life place
    r = await g.js("(()=>{const d=GH.life.debug.places;if(!d||!d.length)return 'noplace';const p=d.find(p=>p.open)||d[0];const s=GH.player.state;s.x=p.x+1.5;s.z=p.z;for(let i=0;i<20;i++)__step(1/60);return p.vi})()")
    print('place', r)
    await g.key('KeyB'); await shot(g, '14_eateryB'); await g.key('Escape')
    # B far from any shop: feedback toast?
    await g.js("(()=>{const s=GH.player.state;s.x=500;s.z=-600;for(let i=0;i<20;i++)__step(1/60);return 1})()")
    await g.key('KeyB'); await shot(g, '15_b_far', .3)
    # fuel prompt: ride to a station, then on foot, then walk away
    r = await g.js("(()=>{const f=GH.fuel||GH.addons.find(a=>a.id==='fuel');const st=f&&f.stations?f.stations:null;if(!st||!st.length)return 'nost';const s=st[0];GH.player.teleport(s.x+3,s.z,0);return 1})()")
    print('station', r)
    await g.js("PILOT.mount();for(let i=0;i<40;i++)__step(1/60)")
    await shot(g, '16_fuel_ride')
    await g.js("PILOT.tap('KeyE');for(let i=0;i<40;i++)__step(1/60)")
    await shot(g, '17_fuel_foot')
    await g.js("(()=>{const s=GH.player.state;s.x+=40;for(let i=0;i<40;i++)__step(1/60);return 1})()")
    await shot(g, '18_fuel_away')
    # pause
    await g.key('Escape'); await shot(g, '19_pause')
    await g.key('Escape')
    # dead screen
    await g.js("(()=>{const s=GH.player.state;s.health=0;for(let i=0;i<120;i++)__step(1/60);return s.dead})()")
    await shot(g, '20_dead')
    print('--- console'); [print(l) for l in g.logs[:10]]
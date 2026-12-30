import sys,os,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
# name: x, z, hour, heading, js after arriving
D={'kite':(975,-180,10,0,"PILOT.tap('KeyB')"),'loco':(726,-180,10,0,"PILOT.tap('KeyB')"),'cau':(-17,-235,10,0,"PILOT.tap('KeyB')"),
 'roi':(196,-146,19.5,-2.2,"1"),'cafe':(557.5,-766.5,16,1.57,"PILOT.tap('KeyB')")}
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};GH.player.state.money=500000;1")
    for n in os.environ['CHO'].split(','):
        x,z,h,a,js=D[n]
        await g.js("(()=>{const P=GH.player;if(P.state.vehicle)P.detachVehicle();GH.state.dayT=((%f-6+24)%%24)/24;P.teleport(%f,%f,%f);for(let i=0;i<60;i++)__step(1/60);return 1})()"%(h,x,z,a))
        for _ in range(4): await asyncio.sleep(.5); await g.js("for(let i=0;i<6;i++)__step(1/60);__render();1")
        t=lambda: g.js("[...document.querySelectorAll('body *')].filter(e=>e.children.length===0&&e.offsetParent&&/B |\\[B\\]|bấm|Bấm/.test(e.textContent)).map(e=>e.textContent.trim()).slice(0,6).join(' | ').slice(0,300)")
        print('KQ',n,'truoc:',await t()); await g.shot(n+'_1')
        await g.js(js+";for(let i=0;i<150;i++)__step(1/60);__render();1"); await asyncio.sleep(.4); await g.js("for(let i=0;i<90;i++)__step(1/60);__render();1")
        print('KQ',n,'sau:',await t()); await g.shot(n+'_2')
        await g.js("if(GH.state.paused)PILOT.tap('Escape');for(let i=0;i<30;i++)__step(1/60);1")

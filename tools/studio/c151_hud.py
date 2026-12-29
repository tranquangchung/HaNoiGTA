# code151: HUD repro at small window — loi 8 (phone over mission board), loi 9 (toasts overlap)
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()')
    await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:[]})")
    await g.js("for(let i=0;i<200&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js("GH.story.debug.start('ch1m1')")
    await g.js("for(let i=0;i<120;i++)__step(1/60)")
    st = await g.js("""JSON.stringify((()=>{const p=document.getElementById('st-panel');
      const r=p.getBoundingClientRect();const ph=document.querySelector('#ph-root .ph-frame');
      const q=ph?ph.getBoundingClientRect():null;
      return {panel:getComputedStyle(p).display,pr:[r.left|0,r.top|0,r.right|0,r.bottom|0],
      phone:q?[q.left|0,q.top|0,q.right|0,q.bottom|0]:null,
      ov:q?!(r.right<q.left||q.right<r.left||r.bottom<q.top||q.bottom<r.top):null};})())""")
    print('HUD_IDLE', st)
    await snap(g, 'c151_hud_idle')
    # loi 9: three notices at once — centre stack + corner stack
    await g.js("GH.hud.toast('Thông báo một rất dài để thử xếp chồng','First notice','#8f8');GH.hud.toast('Thông báo hai cùng lúc','Second notice','#f66',{corner:true});GH.hud.toast('Thông báo ba đứng đây','Third','#6cf')")
    await g.js("for(let i=0;i<40;i++)__step(1/60)")
    st9 = await g.js("""JSON.stringify((()=>{const a=document.getElementById('sh-toasts'),b=document.getElementById('sh-toasts-corner');
      const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();
      return {ca:[...a.children].map(c=>{const r=c.getBoundingClientRect();return [r.top|0,r.bottom|0]}),
      cb:[...b.children].map(c=>{const r=c.getBoundingClientRect();return [r.top|0,r.bottom|0]}),
      cross:!(ra.right<rb.left||rb.right<ra.left||ra.bottom<rb.top||rb.bottom<ra.top)};})())""")
    print('HUD_TOAST', st9)
    await snap(g, 'c151_hud_toast')
    # loi 8: enlarge the phone while the mission board is up
    await g.js("PILOT.tap('i')")
    await g.js("for(let i=0;i<90;i++)__step(1/60)")
    st8 = await g.js("""JSON.stringify((()=>{const p=document.getElementById('st-panel');
      const r=p.getBoundingClientRect();const ph=document.querySelector('#ph-root .ph-frame');
      const q=ph.getBoundingClientRect();
      return {bc:document.body.className,rc:document.getElementById('ph-root').className,
      pr:[r.left|0,r.top|0,r.right|0,r.bottom|0],ph:[q.left|0,q.top|0,q.right|0,q.bottom|0],
      ov:!(r.right<q.left||q.right<r.left||r.bottom<q.top||q.bottom<r.top)};})())""")
    print('HUD_PHONE', st8)
    print('HUD_MARK', await g.js("JSON.stringify(window.__c151||null)"))
    await snap(g, 'c151_hud_phone')
    print('HUD_DONE')
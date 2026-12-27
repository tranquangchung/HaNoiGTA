# VIEC code68: title screen after the WASD string fix (before: s1280_00_title.jpg).
# No ghStart: we only look at the title overlay. Chay: OUT=.. SIZE=900,560 TAG=s900 ...
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = os.environ.get('TAG', 'x')
async def run(g):
    await patched(g, os.environ['GAME'])
    await asyncio.sleep(.6)
    txt = await g.js("document.body.innerText")
    print('WASD on title?', 'WASD' in txt)
    print('ctrl lines:', [l for l in txt.split('\n') if '↑' in l][:3])
    print('geom:', await g.js("(()=>{const c=document.querySelector('#sh-title .sh-card');const r=c.getBoundingClientRect();const h1=c.querySelector('h1');return JSON.stringify({vh:innerHeight,cardH:Math.round(r.height),top:Math.round(r.top),h1:getComputedStyle(h1).fontSize})})()"))
    await asyncio.sleep(.4); await snap(g, P + '_00_title_after')
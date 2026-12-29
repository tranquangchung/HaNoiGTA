# probe_bike2.py — mục (3): còn hộp đỏ/xanh nào trong 27 m quanh 510,-181 không?
# Đếm instance hộp (dressing_scooter) chưa bị zero trong 27 m + toạ độ hàng xe.
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

DUMP = ("(()=>{const sc=GH.scene||GH.city.group;let box=null,nb=null;"
        "const walk=(o)=>{if(o.name==='dressing_scooter')box=o;"
        "if(o.name&&o.name.indexOf('dressing_nearbike_wave_p')===0)nb=o;"
        "for(const c of o.children)walk(c)};walk(sc);"
        "const px=GH.player.state.x,pz=GH.player.state.z,R2=27*27;"
        "const near=[];let live=0,zero=0;"
        "if(box){const a=box.instanceMatrix.array;"
        "for(let i=0;i<box.count;i++){const o=i*16,x=a[o+12],z=a[o+14];"
        "const d2=(x-px)*(x-px)+(z-pz)*(z-pz);"
        "const nz=a[o]||a[o+1]||a[o+2];"
        "if(d2<R2){if(nz)live++;else zero++;if(near.length<8)near.push([Math.round(x),Math.round(z),nz?'BOX':'zero']);}}}"
        "const nbp=[];"
        "if(nb){const a=nb.instanceMatrix.array;"
        "for(let i=0;i<nb.count;i++){const o=i*16;nbp.push([Math.round(a[o+12]),Math.round(a[o+14])]);}}"
        "return JSON.stringify({boxCount:box?box.count:-1,liveIn27:live,zeroIn27:zero,near:near,nbpos:nbp})})()")

async def run(g):
    await patched(g, os.environ['GAME'])
    async def ticks(n=3): await g.js("for(let i=0;i<%d;i++){__step(1/60);__one()}1" % n)
    await g.send('Emulation.setDeviceMetricsOverride', width=900, height=560, deviceScaleFactor=1, mobile=False)
    await ticks(2)
    await g.js("window.__run=false; ghStart()")
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.player.teleport(510,-181,Math.PI)")
    await ticks(60)
    print('AT510', await g.js(DUMP), flush=True)
    print('RESULT done', flush=True)
# code155 VIEC r2 mandatory shot suite: police car F/R/S, police bike side/front,
# nails bike, bus both sides — one run per NIGHT setting.
import sys, os, math, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    NIGHT = os.environ.get('NIGHT')
    tag = 'n' if NIGHT else 'd'
    await T(g, "(()=>{GH.state.dayT=%f;window.S_=GH.player.state;if(S_.vehicle)GH.player.detachVehicle();return 1})()" % (21 / 24 if NIGHT else 9 / 24))
    async def snap(name, x, y, z, h=0, d=5.0, up=1.4, ang=0.0):
        b = h + ang
        await g.js("(()=>{document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.hud.visible(false);GH.freeCam={p:[%f,%f,%f],l:[%f,%f,%f]};for(let i=0;i<3;i++)__render();return 1})()" % (x+math.sin(b)*d, y+up, z+math.cos(b)*d, x, y+0.7, z))
        await g.shot(name); print('ANH', name)
    async def at(x, z, n=40):
        for _ in range(3):
            r = await T(g, "(()=>{if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(%f,%f,0);__T.steps(%d);return [S_.x,S_.z]})()" % (x, z, n))
            if math.hypot(r[0]-x, r[1]-z) < 12: return
    # --- summon patrol car + bike, then pause and let GLBs swap ---
    await at(560, -184)
    r = await T(g, "(()=>{const v=GH.vehicleTypes.scooter({x:560,z:-184,heading:0});GH.player.attachVehicle(v);GH.police.heatCap=100;GH.pursuit.forceLevel=5;GH.police.chaseGate=null;let i=0;for(;i<400;i++){GH.police.setHeat(100);S_.health=100;__T.steps(30);GH.police.chaseGate=null;const a=GH.police._chasers.filter(c=>c.mode!=='out');if(a.filter(c=>c.car).length&&a.filter(c=>!c.car).length)break}return [i,GH.police._chasers.length]})()")
    print('SPAWN', r)
    await g.js("(()=>{GH.state.paused=true;return 1})()")
    await asyncio.sleep(6)   # ban_tai.glb + wave.glb load & swap while paused
    ca = await T(g, "(()=>GH.police._chasers.filter(c=>c.mode!=='out').map(c=>[c.x,c.y||0,c.z,c.h||c.heading||0,c.car?'car':'bike']))()")
    print('CA', ca)
    car = next((q for q in ca or [] if q[4] == 'car'), None)
    bike = next((q for q in ca or [] if q[4] == 'bike'), None)
    if car:
        await snap('r2oto_truoc'+tag, *car[:4], d=5.6, up=1.5, ang=0.0)
        await snap('r2oto_sau'+tag, *car[:4], d=5.6, up=1.5, ang=math.pi)
        await snap('r2oto_ben'+tag, *car[:4], d=5.6, up=1.5, ang=math.pi/2)
    if bike:
        await snap('r2xbinh_side'+tag, *bike[:4], d=3.4, up=1.1, ang=math.pi/2)
        await snap('r2xbinh_side2'+tag, *bike[:4], d=3.4, up=1.1, ang=-math.pi/2)
        await snap('r2xbinh_front'+tag, *bike[:4], d=3.4, up=1.1, ang=0.0)
    # --- nails bike (spoked wheels) ---
    await T(g, "(()=>{GH.state.paused=false;GH.police.setHeat(0);__T.steps(60);return 1})()")
    r = await T(g, "(()=>{GH.nails.debug.summon();__T.steps(60);const j=GH.nails.job;return j?[j.x,0,j.z,j.h||j.heading||0]:null})()")
    print('DINH', r)
    if r:
        await asyncio.sleep(3)   # cub.glb load + swap
        await at(r[0]+3, r[2]+3, 3)
        r = await T(g, "(()=>{const j=GH.nails.job;return j?[j.x,0,j.z,j.h||j.heading||0]:null})()")
        if r: await snap('r2dinhtac'+tag, *r, d=3.4, up=1.1, ang=math.pi/2)
    # --- bus both sides ---
    await at(890, -150)
    r = await T(g, "(()=>{const v=GH.vehicleTypes.bus({x:890,z:-157.5,heading:1.57});GH.player.attachVehicle(v);__T.steps(90);return [v.state.x,v.state.z,v.state.heading]})()")
    await asyncio.sleep(4)   # busBakes -> fb wheels removed
    r = await T(g, "(()=>{const v=S_.vehicle;return v?[v.state.x,v.state.z,v.state.heading]:null})()")
    if r:
        await snap('r2xeboong_trai'+tag, r[0], 0, r[1], r[2], d=9.0, up=2.0, ang=math.pi/2)
        await snap('r2xeboong_phai'+tag, r[0], 0, r[1], r[2], d=9.0, up=2.0, ang=-math.pi/2)
        await T(g, "(()=>{const v=S_.vehicle;GH.player.detachVehicle();v.dispose();return 1})()")
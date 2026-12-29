# heli5_test.py: at 5 stars the helicopter is really on the player's screen, stays a while, and can still be shaken off
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=%s;const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();GH.player.teleport(506,-120,0);const v=GH.vehicleTypes.scooter({x:506,z:-120,heading:3.14});GH.player.attachVehicle(v);__T.steps(20);GH.police.chaseGate=null;GH.police.heatCap=100;GH.police.setHeat(3);GH.pursuit.forceLevel=5;return 1})()" % ('.75' if os.environ.get('NIGHT') else '9/24'))
    see = """(()=>{const h=GH.pursuit.heli;if(!h)return null;const V=GH.scene.position.constructor;const c=GH.camera;c.updateMatrixWorld();const p=new V(h.x,h.y,h.z).project(c);return {d:Math.round(Math.hypot(h.x-GH.player.state.x,h.z-GH.player.state.z)),y:Math.round(h.y),sx:+p.x.toFixed(2),sy:+p.y.toFixed(2),in:p.z<1&&Math.abs(p.x)<.95&&Math.abs(p.y)<.95,leave:h.leaving,sees:h.sees}})()"""
    n = ins = 0; first = None; log = []
    PART = os.environ.get('PART', 'a')
    for i in range(18 if PART == 'a' else 0):
        # hold her HP and keep the chasers off: only the helicopter is under test
        await T(g, "(()=>{const P=GH.police;P.setHeat(3);GH.player.state.health=100;for(const c of P._chasers||[]){c.x+=400}const S=GH.player.state;for(let k=0;k<10;k++){%s;__T.steps(6);PILOT.frames(.1)}PILOT.relAll();return 1})()" % ("PILOT.drive({x:506,z:-430},9,3)"))
        await g.js("(()=>{for(let k=0;k<2;k++)__render();return 1})()"); s = await T(g, see); log.append(s)
        if s and not s['leave']:
            n += 1; ins += s['in']
            if s['in'] and first is None: first = i
        if i in (5, 9, 12, 17): await g.shot('g%02d' % i)
    if PART == 'a': print('LOG', [(x and (x['d'], x['y'], x['sx'], x['sy'], x['in'])) for x in log])
    if PART == 'a': ck('truc thang vao man hinh trong 8 giay', first is not None and first <= 8, first); ck('phan lon thoi gian nhin thay duoc', n >= 12 and ins / n > .7, (ins, n))
    if PART != 'b': return
    w = await T(g, "(()=>{for(let i=0;i<1200;i++){if(!(i%20)){GH.police.setHeat(3);GH.player.state.health=100;for(const c of GH.police._chasers||[])c.x+=400}__T.steps(5)}const h=GH.pursuit.heli;return h?h.leaving:'gone'})()"); ck('het xang thi ve, khong duoi mai', w in (True, 'gone'), w)

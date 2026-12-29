# code154: full in-game image set for the new Z1000 rental bike — waits for the
# async GLB swap (bikeKind==='moto_to') before every shot, then: side, front 3/4,
# rear 3/4, player camera, wheelie, passenger, night. Run twice:
#   OUT=tools/moto/shotA SIZE=1280,800        python3 -u tools/studio/play.py tools/studio/moto_shots.py
#   OUT=tools/moto/shotB SIZE=900,560 GFX=low python3 -u tools/studio/play.py tools/studio/moto_shots.py
import sys, os, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T


async def wait_swap(g, tries=40):
    for i in range(tries):
        await g.js("__T.steps(5)")
        k = await T(g, "(()=>{const v=window.V_,b=v.group.children[0]||v.group;return b.userData.bikeKind||'-'})()")
        if k == 'moto_to':
            return True
        time.sleep(0.25)
    return False


async def cam(g, ang, dist=3.2, h=1.3):
    await g.js("(()=>{const s=GH.player.state,v=s.vehicle,c=v.group.position;"
               "const b=v.state.heading+%f;"
               "GH.freeCam={p:[c.x+Math.sin(b)*%f,%f,c.z+Math.cos(b)*%f],l:[c.x,%f,c.z]};"
               "GH.hud.visible(false);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');"
               "for(let i=0;i<3;i++)__render();return 1})()" % (ang, dist, h, dist, h - 0.5))


async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js(HELP)
    r = await T(g, "(()=>{const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();"
                   "GH.state.dayT=9/24;const v=GH.vehicleTypes['motor']({x:890,z:-157.5,heading:Math.PI/2});"
                   "window.V_=v;GH.player.attachVehicle(v);return [v.state.x,v.state.z]})()")
    print('spawn', r)
    print('swap', await wait_swap(g))
    # load race can drop the mount or carry the pair off the spawn: re-mount and
    # teleport player+bike back to the empty plaza, let the sim settle
    await g.js("(()=>{const S=GH.player.state;if(!S.vehicle)GH.player.attachVehicle(window.V_);"
               "GH.player.teleport(890,-157.5,Math.PI/2);for(let i=0;i<30;i++)__step(1/60);return 1})()")
    print('pos', await T(g, "(()=>{const S=GH.player.state,v=S.vehicle;"
                           "return [v?Math.round(v.state.x):null,v?Math.round(v.state.z):null,!!v]})()"))
    # day: side, front 3/4, rear 3/4 (freeCam around the bike)
    for n, a in (('ngang', 1.57), ('truoc34', 0.7), ('sau34', 2.6)):
        await cam(g, a)
        await g.shot('moto_' + n)
    # player camera: normal chase view, HUD back on
    await g.js("(()=>{GH.freeCam=null;GH.player.camera.snap=true;GH.hud.visible(true);"
               "document.querySelectorAll('body>div').forEach(e=>e.style.visibility='');"
               "__T.steps(30);for(let i=0;i<3;i++)__render();return 1})()")
    await g.shot('moto_player')
    # wheelie: start, hold throttle, freeze at ~0.6 rad, side shot
    await g.js("(()=>{GH.wheelie.start();PILOT.hold('ArrowUp',1);return 1})()")
    for i in range(30):
        await g.js("(()=>{for(let k=0;k<10&&!GH.wheelie.active;k++)__step(1/60);return GH.wheelie.active})()")
        if await T(g, "GH.wheelie.active"):
            break
    await g.js("(()=>{if(GH.wheelie.active)GH.wheelie.debugSetAngle(0.6);return 1})()")
    await cam(g, 1.57, 4.5)
    await g.shot('moto_wheelie')
    await g.js("(()=>{GH.wheelie.cancel();PILOT.hold('ArrowUp',0);for(let i=0;i<40;i++)__step(1/60);return 1})()")
    # passenger: spawn pax beside the bike, board, wait for seat, side + rear shots
    await g.js("(()=>{const c=GH.player.state.vehicle.group.position;"
               "window.__P=GH.story.pax({x:c.x+1.6,z:c.z+1.6,tpl:2,name:'khách'});"
               "return window.__P.board()})()")
    for i in range(30):
        await g.js("__T.steps(10)")
        st = await T(g, "(()=>{const p=(window.__pax()||[]).filter(q=>q.name==='khách').pop();return p?p.st:'-'})()")
        if st == 'seat':
            break
        time.sleep(0.15)
    print('pax', st)
    await cam(g, 1.57, 4.0)
    await g.shot('moto_pax_ngang')
    await cam(g, 2.9, 4.0)
    await g.shot('moto_pax_sau')
    await g.js("(()=>{const p=(window.__pax()||[]).filter(q=>q.name==='khách').pop();if(p)p.dispose&&p.dispose();return 1})()")
    # night: head/tail glow + light cone
    await g.js("(()=>{GH.state.dayT=21/24;__T.steps(20);return 1})()")
    await cam(g, 0.7, 3.6)
    await g.shot('moto_den_truoc')
    await cam(g, 2.6, 3.6)
    await g.shot('moto_den_sau')
    # garage recolor check: count paint meshes the garage scanner would find
    r = await T(g, "(()=>{const v=GH.player.state.vehicle,b=v.group.children[0];let n=0;"
                   "for(const c of b.children){if(!c.isMesh)continue;const l=Array.isArray(c.material)?c.material:[c.material];"
                   "if(l.some(m=>m&&m.name&&m.name.indexOf('paint')===0))n++}"
                   "return [n,b.children.length]})()")
    print('paint-direct-children [paint, total]', r)
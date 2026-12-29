# code154 probe: raycast the orange-blob pixels of moto_sau34.jpg (1280,800)
# to name whatever mesh sits behind the bike tail at that camera angle.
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


RC = """(px,py)=>{const T=GH.THREE,rc=new T.Raycaster();
rc.setFromCamera({x:px/1280*2-1,y:-(py/800*2-1)},GH.camera);
const hs=rc.intersectObjects(GH.scene.children,true).filter(h=>h.object.visible);
const chain=(o)=>{const a=[];let p=o;for(let i=0;i<5&&p;i++){a.push(p.name||p.type);p=p.parent}return a.join('<')};
return hs.slice(0,4).map(h=>{const m=h.object.material;
const mm=Array.isArray(m)?m[0]:m;
return [chain(h.object),mm&&mm.name,mm&&mm.color?mm.color.getHexString():'-',
Math.round(h.distance*10)/10,Math.round(h.point.x*10)/10,Math.round(h.point.z*10)/10]})}"""


async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js(HELP)
    r = await T(g, "(()=>{const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();"
               "GH.state.dayT=9/24;const v=GH.vehicleTypes['motor']({x:890,z:-157.5,heading:Math.PI/2});"
               "window.V_=v;GH.player.attachVehicle(v);return [v.state.x,v.state.z]})()")
    print('spawn', r)
    print('swap', await wait_swap(g))
    await g.js("(()=>{const s=GH.player.state.vehicle,c=s.group.position;"
               "const b=s.state.heading+2.6;"
               "GH.freeCam={p:[c.x+Math.sin(b)*3.2,1.3,c.z+Math.cos(b)*3.2],l:[c.x,0.8,c.z]};"
               "GH.hud.visible(false);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');"
               "for(let i=0;i<3;i++)__render();return 1})()")
    await g.shot('blob_base')
    print('pos', await T(g, "(()=>{const v=GH.player.state.vehicle;return [Math.round(v.state.x),Math.round(v.state.z),"
                           "Math.round(GH.player.state.x),Math.round(GH.player.state.z)]})()"))
    print('dbg', await T(g, "(()=>{const c=GH.camera;return [!!GH.scene,GH.scene&&GH.scene.children.length,"
                            "c&&c.position.toArray().map(Math.round),c&&c.type,"
                            "GH.freeCam&&GH.freeCam.p.map(Math.round)]})()"))
    print('down', await T(g, "(%s)(640,400)" % "(px,py)=>{const T=GH.THREE,rc=new T.Raycaster();"
                            "rc.setFromCamera({x:px/1280*2-1,y:-(py/800*2-1)},GH.camera);"
                            "const hs=rc.intersectObject(GH.scene,true);"
                            "return [hs.length,hs.slice(0,3).map(h=>h.object.name||h.object.type)]}"))
    for px, py in ((735, 455), (757, 460), (732, 390), (640, 400)):
        r = await T(g, "(%s)(%d,%d)" % (RC, px, py))
        print('px', px, py, r)
    print('hide rider', await T(g, "(()=>{const o=GH.scene.getObjectByName('Worker_Body');"
                                   "if(o)o.visible=false;return !!o})()"))
    await g.js("(()=>{for(let i=0;i<3;i++)__render();return 1})()")
    await g.shot('blob_norider')
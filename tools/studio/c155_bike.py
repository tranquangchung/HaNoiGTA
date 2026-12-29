# code155 r2: police bike rider diagnostic — pose/clip/IK state + close-up shot
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=9/24;window.S_=GH.player.state;if(S_.vehicle)GH.player.detachVehicle();return 1})()")
    for _ in range(3):
        r = await T(g, "(()=>{if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(560,-184,0);__T.steps(40);return [S_.x,S_.z]})()")
        if math.hypot(r[0]-560, r[1]+184) < 12: break
    r = await T(g, """(()=>{const v=GH.vehicleTypes.scooter({x:560,z:-184,heading:0});GH.player.attachVehicle(v);GH.police.heatCap=100;GH.police.chaseGate=null;let i=0;for(;i<400;i++){GH.police.setHeat(100);S_.health=100;__T.steps(30);GH.police.chaseGate=null;const a=GH.police._chasers.filter(c=>c.mode!=='out'&&!c.car);if(a.length)break}return [i,GH.police._chasers.length]})()""")
    print('SPAWN', r)
    await g.js("(()=>{GH.state.paused=true;return 1})()")
    await g.js("new Promise(r=>setTimeout(r,2500))")   # wait for cub GLB swap + onSwap
    d = await T(g, """(()=>{const c=GH.police._chasers.find(c=>!c.car&&c.mode!=='out');if(!c)return 'NOBIKE';const cc=c.char,b=c.body,u=b.userData||{},o={};o.upgraded=!!u.bikeUpgraded;o.seat=u.seat?u.seat.toArray():null;o.bars=u.bars?u.bars.toArray():null;o.bodyScale=[b.scale.x,b.scale.y,b.scale.z];if(cc){o.pose=cc.pose;o.paused=cc.action?cc.action.paused:null;o.ptime=cc.action?+cc.action.time.toFixed(2):null;o.clip=cc.action?cc.action.getClip().name:null;o.dur=cc.action?+cc.action.getClip().duration.toFixed(2):null;o.aimErr=cc.group.userData.aimErr;o.bones=['Hips','UpperArmL','LowerArmL','HandL','UpperArmR','HandR','LeftUpLeg','LeftFoot'].map(n=>cc.group.getObjectByName(n)?1:0);o.rpos=cc.group.position.toArray().map(v=>+v.toFixed(3));o.rrot=[+cc.group.rotation.x.toFixed(2),+cc.group.rotation.y.toFixed(2),+cc.group.rotation.z.toFixed(2)];const hp=cc.group.getObjectByName('Hips');o.hipsY=hp?+hp.matrixWorld.elements[13].toFixed(3):null;const sc=cc.group.scale;o.rscale=[sc.x,sc.y,sc.z]}const L=[];b.traverse(m=>{if(m.isMesh)L.push([m.name||m.geometry.type,m.visible?1:0,+m.position.y.toFixed(2),+m.position.z.toFixed(2)])});o.meshes=L;return o})()""")
    print('DIAG', d)
    r2 = await T(g, "(()=>{const c=GH.police._chasers.find(c=>!c.car&&c.mode!=='out');return c?[c.x,c.z,c.heading]:null})()")
    if r2:
        x, z, h = r2
        await g.js("(()=>{document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.hud.visible(false);const cx=%f,cz=%f,a=%f;GH.freeCam={p:[cx+Math.sin(a)*3.0,1.5,cz+Math.cos(a)*3.0],l:[cx,0.75,cz]};for(let i=0;i<3;i++)__render();return 1})()" % (x, z, h+1.2))
        await g.shot('cb_diag'); print('ANH cb_diag')
        await g.js("(()=>{const c=GH.police._chasers.find(c=>!c.car&&c.mode!=='out');const cx=c.x,cz=c.z,h=c.heading;GH.freeCam={p:[cx+Math.sin(h)*0.2,1.35,cz+Math.cos(h)*3.4],l:[cx,0.8,cz]};for(let i=0;i<3;i++)__render();return 1})()")
        await g.shot('cb_diag_front'); print('ANH cb_diag_front')
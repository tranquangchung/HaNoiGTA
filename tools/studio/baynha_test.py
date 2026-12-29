# baynha_test.py: fly the ticket helicopter into houses in 16 directions from both pads; it must never wedge.
# PART=quat: only the blades spin (both helicopters), with pictures
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
FIND = "const H=(GH.addonById?GH.addonById('truc_thang'):(GH.addons.list||GH.addons.mods||GH.addons).find(a=>a.id==='truc_thang'));"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{%swindow.__H=H;for(const o of [GH.story,(GH.addons||[]).find(a=>a&&a.id==='story')])if(o)o.isActive=()=>false;const S=GH.player.state;S.money=9e6;GH.state.dayT=9/24;if(S.vehicle)GH.player.detachVehicle();const p=H.debug().pads[1];GH.player.teleport(p.x+4,p.z,0);for(let k=0;k<10;k++){__T.steps(3);PILOT.frames(.05)};return p})()" % FIND)
    for _ in range(30):
        if await g.js("(()=>{for(let k=0;k<4;k++)__T.steps(1);PILOT.frames(.05);return __H.debug().model.glb})()"): break
        await asyncio.sleep(.2)
    await T(g, "(()=>{PILOT.tap('KeyE');__T.steps(20);if(__H.debug().phase==='parked'){PILOT.tap('KeyE');__T.steps(20)}return 1})()")
    ck('hai bai dap tren dat kho', await T(g, "__H.debug().pads.every(p=>!GH.city.waterAt(p.x,p.z)&&!GH.city.waterAt(p.x+12,p.z))"))
    print('TT', await T(g, "({t:__T.toasts().slice(-5),f:GH.player.state.onFoot})"))
    print('BAY', await T(g, "(()=>{const d=__H.debug();return [d.phase,d.x,d.z,d.alt,d.model.glb]})()"))
    ck('phi cong ngoi trong khoang, khong tren noc', await T(g, "(()=>{__T.steps(5);PILOT.frames(.1);return !GH.player.group.visible})()"))
    if os.environ.get('PART') == 'quat':
        await g.shot('lai')
        r = await T(g, """(()=>{const V=GH.scene.position.constructor,root=__H._heli.group||__H._heli.g;const h=__H._heli;const out=[];const all=[];GH.scene.traverse(o=>{if(o.isMesh&&/Cube_Material|Cylinder/.test(o.name))all.push(o)});
          const q=o=>{o.updateWorldMatrix(true,false);return o.getWorldQuaternion(new (GH.camera.quaternion.constructor)())};const a=all.map(q);const yaw=h.state.heading;const m=[0,0,0,0];for(let k=0;k<30;k++){__T.steps(1);PILOT.frames(1/60);all.forEach((o,i)=>{m[i]=Math.max(m[i],q(o).angleTo(a[i]))})}
          return {names:all.map(o=>o.name),turn:m.slice(0,all.length).map(x=>+x.toFixed(2)),r:h.debugRotors?h.debugRotors():null}})()""")
        print('QUAT', r)
        ok = r and len(r['names']) == 3 and all((t < .2) == n.startswith('Cube') for n, t in zip(r['names'], r['turn'])); ck('than may bay dung yen, chi canh quat quay', ok, r)
        for i in range(2):
            await T(g, "(()=>{PILOT.hold('Space',true);for(let k=0;k<%d;k++){__T.steps(3);PILOT.frames(.05)}PILOT.relAll();return 1})()" % (60 if i == 0 else 1))
            await g.js("(()=>{const s=__H._heli.state;GH.freeCam={p:[s.x+8,s.y+4,s.z+9],l:[s.x,s.y,s.z]};for(let k=0;k<3;k++)__render();return 1})()"); await g.shot('ve%d' % i)
        await T(g, "(()=>{const S=GH.player.state;GH.freeCam=null;__H._heli.state;GH.player.detachVehicle();GH.player.teleport(506,-120,0);__T.steps(20);GH.police.setHeat(3);GH.pursuit.forceLevel=5;for(let k=0;k<100;k++){GH.police.setHeat(3);GH.player.state.health=100;__T.steps(6);PILOT.frames(.1)}return 1})()")
        for i in range(2):
            await T(g, "(()=>{__T.steps(2);PILOT.frames(.033);return 1})()")
            await g.js("(()=>{const h=GH.pursuit.heli;GH.freeCam={p:[h.x+6,h.y+3.5,h.z+7],l:[h.x,h.y,h.z]};for(let k=0;k<3;k++)__render();return 1})()"); await g.shot('ca%d' % i)
        return
    bad = []; hit = 0; log = []
    for pad in (0, 1):
        r = await T(g, """(()=>{const p=__H.debug().pads[%d],s=__H._heli.state,out=[];for(let k=0;k<8;k++){s.x=p.x;s.z=p.z;s.y=(p.y||0)+9;s.heading=k*Math.PI/4;__H._heli.debugRide&&0;s.vx=s.vz=s.vy=0;let stuck=0,worst=0,touched=0,lx=s.x,lz=s.z,ly=s.y;
          PILOT.hold('ArrowUp',true);for(let i=0;i<%d;i++){__T.steps(30);const d=Math.hypot(s.x-lx,s.y-ly,s.z-lz);if(i>2&&d<.8){stuck+=.5;touched=1;worst=Math.max(worst,stuck)}else stuck=0;lx=s.x;lz=s.z;ly=s.y}PILOT.relAll();
          out.push({k,worst,dist:Math.round(Math.hypot(s.x-p.x,s.z-p.z)),alt:Math.round(s.y),ph:__H.debug().phase});if(__H.debug().phase!=='fly')break}return out})()""" % (pad, 30))
        log.append(r); bad += [x for x in r or [] if x['worst'] > 2.5]
    print('LOG', log); ck('16 huong bay vao nha: khong ket lan nao qua 2,5 giay', not bad and sum(len(x or []) for x in log) >= 11, bad)

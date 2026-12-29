# coho_test.py: gold flags mean missions only; time-trial gates are cyan and vanish during a mission
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
G = """(()=>{const V=GH.scene.position.constructor,o=[];GH.scene.traverse(m=>{if(!m.userData||m.userData.waymark!=='flag')return;let q=m;while(q){if(!q.visible)return;q=q.parent}let c=null,tag=false;m.traverse(k=>{if(k.isMesh&&k.geometry.type==='PlaneGeometry'&&k.geometry.parameters.width===1.1)c=k.material.color;if(k.isSprite)tag=true});const p=m.getWorldPosition(new V());o.push([Math.round(p.x),Math.round(p.z),c.r>.6&&c.b<.35?'vang':'khac',tag])});return o})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    ride = "(()=>{GH.state.dayT=.2;const S=GH.player.state;S.money=9e6;if(S.vehicle)GH.player.detachVehicle();GH.player.teleport(%d,%d,0);const v=GH.vehicleTypes.scooter({x:%d,z:%d,heading:0});GH.player.attachVehicle(v);__T.steps(20);return 1})()"
    await T(g, ride % (300, -30, 300, -30)); a = await T(g, G); near = [f for f in a if abs(f[0]-272) < 8 and abs(f[1]) < 8]
    ck('choi tu do: cong dua mau xanh, khong vang', len(near) == 2 and all(f[2] == 'khac' for f in near), a)
    await T(g, "(()=>{GH.story.debug.start('ch9m45');return 1})()")
    for i in range(14): await g.js("(()=>{if(PILOT.ui().dlg){PILOT.frames(.6);PILOT.tap('Enter')}__T.steps(5);return 1})()")
    b = await T(g, G); ck('dang nhiem vu 45: khong con cong dua nao', not any(abs(f[0]-272) < 8 and abs(f[1]) < 8 for f in b), b)
    ck('45: dung 3 co vang, co ten rieng', len([f for f in b if f[2] == 'vang' and f[3]]) == 3 and len([f for f in b if f[2] == 'vang']) == 3, b)
    await T(g, ride % (272, 0, 272, 0)); t = await T(g, "__T.toasts().slice(-4)"); ck('chay qua cong khi dang nhiem vu: khong bat dua', not any('ĐUA TÍNH GIỜ' in x for x in t), t)
    f = next((q for q in b if q[3]), None)
    if f:
        await T(g, "(()=>{GH.player.teleport(%d,%d,0);__T.steps(10);const p=GH.player.state;return 1})()" % (f[0]+3, f[1]+24))
        await g.js("(()=>{GH.freeCam={p:[%d,3,%d],l:[%d,4,%d]};for(let k=0;k<3;k++)__render();return 1})()" % (f[0]+3, f[1]+20, f[0], f[1])); await g.shot('co_ten')

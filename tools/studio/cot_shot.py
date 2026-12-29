import sys, os, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("(()=>{__T.steps(30);return 1})()")
    L = await T(g, "(()=>{const o=[];GH.scene.getObjectByName('trade-shops').children.forEach(r=>o.push([r.position.x,r.position.y,r.position.z,r.rotation.y,r.children.length]));return o})()")
    print('SHOPS', L)
    for i in [int(k) for k in os.environ.get('I','0,1,2,3').split(',')]:
        x, y, z, a, n = L[i]
        await T(g, "(()=>{const a=%f,x=%f,z=%f,y=%f;const s=Math.sin(a),c=Math.cos(a);GH.player.teleport(x+s*4+c*9,z+c*4-s*9,0);__T.steps(20);GH.freeCam={p:[x+s*3.5+c*7,y+2.4,z+c*3.5-s*7],l:[x,y+2.6,z]};__T.steps(4);return 1})()" % (a, x, z, y))
        await g.js('GH.hud.visible&&GH.hud.visible(false);for(const e of document.querySelectorAll("#ui,#sh-root"))e.style.visibility="hidden";for(let k=0;k<3;k++)__render();1')
        await g.shot('cot%d' % i)

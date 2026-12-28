import sys, os, base64
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
C=[(589,2.2,-187,596,2.8,-176),(599,2.2,-189,599,3,-176),(565,2.4,-184,599,3.5,-178),(635,2.4,-184,599,3.5,-178)]
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("GH.player.teleport(585,-186,0);for(let i=0;i<8;i++)__step(1/60);PILOT.frames(.1);1")
    for i,c in enumerate(C):
        await g.js("(()=>{const c=GH.camera;c.position.set(%f,%f,%f);c.lookAt(%f,%f,%f);c.updateMatrixWorld();GH.renderer.render(GH.scene,c);window.__a=GH.renderer.domElement.toDataURL('image/jpeg',.85)})()"%c)
        open(os.environ['OUT']+'/%d.jpg'%i,'wb').write(base64.b64decode((await g.js("__a")).split(',')[1]))
    print('XONG')

import sys,os,base64,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
V=[(-211,139,.3,'ban giua duong'),(-551,-71,.3,'cay xang'),(702,-177,.3,'cay'),(-246,41,.3,'dam'),(1415,-136,.3,'vien gach'),(505,-240,.62,'toi pho co'),(-243,-426,.3,'tran quoc'),(30,-19,.3,'ngoc son')]
async def run(g):
    k=int(os.environ['K']); await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};1")
    for i,(x,z,d,n) in list(enumerate(V))[k::4]:
        await g.js("(()=>{GH.state.dayT=%s;GH.player.teleport(%d,%d,0);for(let i=0;i<40;i++)__step(1/60);__render();return 1})()"%(d,x+9,z+9))
        for _ in range(6): await asyncio.sleep(.4); await g.js("for(let i=0;i<8;i++)__step(1/60);__render();1")
        r=await g.js("""(()=>{const T=GH.THREE,C=new T.PerspectiveCamera(50,1.5,26.2,60);C.layers.mask=GH.camera.layers.mask;C.position.set(%d,30,%d+.01);C.lookAt(%d,0,%d);const R=GH.renderer;R.render(GH.scene,C);return R.domElement.toDataURL('image/jpeg',.85)})()"""%(x,z,x,z))
        open(f"{os.environ['P']}/bm_{i}.jpg",'wb').write(base64.b64decode(str(r).split('base64,')[1].strip('"')))
        print('KQ',n,await g.js("JSON.stringify(GH.city.colliders.query(%d,%d,2).filter(c=>c.vis!==0).slice(0,5).map(c=>[+((c.minx+c.maxx)/2).toFixed(1),+((c.minz+c.maxz)/2).toFixed(1),+(c.maxx-c.minx).toFixed(1),+(c.maxz-c.minz).toFixed(1),+c.maxy.toFixed(1)]))"%(x,z)))

# draw the solid boxes over the picture (X, Z, R, P env)
import sys,os,base64,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
X,Z,R=float(os.environ['X']),float(os.environ['Z']),float(os.environ.get('R','14'))
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};GH.state.dayT=.4;GH.player.teleport(%f,%f)})()"%(X+1,Z+4))
    for _ in range(6):
        await asyncio.sleep(1); await g.js("for(let i=0;i<10;i++)__step(1/60);__render();1")
    print('KQ', await g.js("""(()=>{const T=GH.THREE,o=[];for(const c of GH.city.colliders.query(%f,%f,%f)){const w=c.maxx-c.minx,d=c.maxz-c.minz,y0=c.miny===undefined?0:Math.max(c.miny,0),y1=Math.min(c.maxy===undefined?3:c.maxy,4);if(y1<=y0)continue;const m=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(w,y1-y0,d)),new T.LineBasicMaterial({color:c.name==='tòa nhà'?0xff00ff:0x00ffff,depthTest:false}));m.position.set((c.minx+c.maxx)/2,(y0+y1)/2,(c.minz+c.maxz)/2);m.renderOrder=999;GH.scene.add(m);o.push([c.name||c.prop||'',c.minx,c.maxx,c.minz,c.maxz,c.miny,c.maxy].map(v=>typeof v==='number'?+v.toFixed(1):v))}
      const s=new T.Mesh(new T.CylinderGeometry(.15,.15,6),new T.MeshBasicMaterial({color:0xffff00,depthTest:false}));s.renderOrder=999;s.position.set(%f,3,%f);GH.scene.add(s);return JSON.stringify(o)})()"""%(X,Z,R,X,Z)))
    for i,(a,b,c) in enumerate([(12,9,12),(-12,9,12),(.01,26,.5)]):
        d=await g.js("(()=>{const T=GH.THREE;__render();const C=new T.PerspectiveCamera(58,1.2,.1,600);C.layers.mask=GH.camera.layers.mask;C.position.set(%f,%f,%f);C.lookAt(%f,0,%f);C.updateMatrixWorld();GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.85)})()"%(X+a,b,Z+c,X,Z))
        open(f"{os.environ['P']}/kh_{i}.jpg",'wb').write(base64.b64decode(str(d).split('base64,')[1].strip('"')))

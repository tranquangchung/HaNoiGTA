import sys,os,base64,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const F=GH.festival;for(let d=0;d<400;d+=5){F.setDay(d);if(F.stats().deco==='trungthu')break}GH.state.dayT=%s;for(let i=0;i<60;i++)__step(1/60);const t=F.stats().troupe;GH.player.teleport(t.x+14,t.z+6);return JSON.stringify([F.stats().deco,t])})()"""%os.environ.get('DAY','.4')))
    for _ in range(6):
        await asyncio.sleep(.6); await g.js("for(let i=0;i<10;i++)__step(1/60);__render();1")
    for i,(a,b,c,ly,n) in enumerate([(2.4,1.7,3.2,1.2,0),(4.6,2.0,-1.6,1.0,40),(-2.2,1.6,4.6,1.2,420),(-5,3,1,1,30)]):
        d=await g.js("""(()=>{for(let i=0;i<%d;i++)__step(1/60);__render();const T=GH.THREE,t=GH.festival.stats().troupe;const h=GH.scene.getObjectByName('lan').children[0];const y=Math.PI/2;const C=new T.PerspectiveCamera(52,1.3,.1,600);C.layers.mask=GH.camera.layers.mask;const A=GH.festival;let hd=window.__lh||0;const q=[t.x,t.z];for(let i=0;i<6;i++)__step(1/60);const t2=GH.festival.stats().troupe;hd=Math.atan2(t2.x-q[0],t2.z-q[1]);__render();const s=Math.sin(hd),c=Math.cos(hd);C.position.set(t2.x+c*%f+s*%f,%f,t2.z-s*%f+c*%f);C.lookAt(t2.x-s*%f,%f,t2.z-c*%f);C.updateMatrixWorld();GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.88)})()"""%(n,a,c,b,a,c,.4 if i<1 else 1.3,ly,.4 if i<1 else 1.3))
        open(f"{os.environ['P']}/lan_{i}.jpg",'wb').write(base64.b64decode(str(d).split('base64,')[1].strip('"')))

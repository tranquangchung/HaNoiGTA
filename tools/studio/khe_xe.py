import sys,os,base64,asyncio,json; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};GH.state.dayT=.25;GH.player.teleport(975,-150,0);const V=GH.vehicleTypes||GH.vehTypes||GH.types;window.__V=V;return JSON.stringify(Object.keys(V||{}))})()"""))
    ks=os.environ.get("XE","scooter,motor,car,cyclo,bus").split(",")
    await g.js("window.__M={};Object.keys(__V).forEach((k,i)=>{try{const m=__V[k]({x:975+(i%4)*7,z:-190-Math.floor(i/4)*8,heading:.6});if(m&&m.group){GH.scene.add(m.group);__M[k]=m}}catch(e){}});1")
    for _ in range(10): await asyncio.sleep(.7); await g.js("for(let i=0;i<4;i++)__step(1/60);__render();1")
    for k in ks:
        for j,(a,c,h) in enumerate([(1.0,.25,.55),(.75,-.8,.7)]):
            d=await g.js("""(()=>{const m=__M['%s'];if(!m)return '';__render();const T=GH.THREE,b=new T.Box3().setFromObject(m.group),z=b.getSize(new T.Vector3()),q=b.getCenter(new T.Vector3()),L=Math.min(9,Math.max(z.x,z.z)),h=.6,s=Math.sin(h),c=Math.cos(h),C=new T.PerspectiveCamera(42,1.4,.05,600);C.layers.mask=GH.camera.layers.mask;const R=L*1.25+.5,A=%f,B=%f;C.position.set(q.x+(c*A+s*B)*R,b.min.y+L*%f+.1,q.z+(-s*A+c*B)*R);C.lookAt(q.x,b.min.y+Math.min(z.y*.42,1.4),q.z);C.updateMatrixWorld();GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.9)})()"""%(k,a,c,h*.7))
            if d and 'base64,' in str(d): open(f"{os.environ['OUT']}/k_{k}_{j}.jpg",'wb').write(base64.b64decode(str(d).split('base64,')[1].strip('"')))

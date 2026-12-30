import sys,os,base64,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const P=GH.player;GH.state.dayT=.4;P.teleport(506,-120,Math.PI);const F=GH.vehicleTypes||GH.types;const o=[Object.keys(GH).filter(k=>/veh|typ/i.test(k)).join()];return JSON.stringify(o)})()"""))
    print('KQ1', await g.js("""(()=>{const P=GH.player,V=(GH.vehicleTypes||GH.vehTypes||GH.types);const m=(V&&V.motor?V.motor({x:506,z:-125,heading:Math.PI}):null);if(!m)return 'khong co';window.__m=m;GH.scene.add(m.group);if(P.attachVehicle)P.attachVehicle(m);for(let i=0;i<30;i++)__step(1/60);return JSON.stringify([!!m,P.state.vehicle&&P.state.vehicle.type])})()"""))
    for _ in range(8):
        await asyncio.sleep(.6); await g.js("for(let i=0;i<6;i++)__step(1/60);__render();1")
    print('KQ2', await g.js("""(()=>{const T=GH.THREE,v=GH.player.state.vehicle||__m,o=[];v.group.updateMatrixWorld(true);for(const n of ['wheelFront','wheelRear']){const w=v.group.getObjectByName(n);if(!w){o.push([n,'KHONG CO']);continue}const b=new T.Box3().setFromObject(w);const L=[];w.traverse(q=>{if(q.isMesh)L.push([q.name,q.visible,q.geometry.attributes.position.count,(Array.isArray(q.material)?q.material:[q.material]).map(m=>m.name+'/'+m.side+'/'+m.transparent+'/'+m.opacity).join()])});o.push([n,b.min.y.toFixed(2),b.max.y.toFixed(2),b.min.z.toFixed(2),b.max.z.toFixed(2),L])}return JSON.stringify(o)})()"""))
    for i,(a,b,c,spin) in enumerate([(1.9,.7,.3,0),(-1.9,.7,.3,0),(1.9,.7,.3,20),(1.2,.6,1.9,33)]):
        d=await g.js("""(()=>{if(%d){dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp',key:'ArrowUp',bubbles:true}));for(let i=0;i<%d;i++)__step(1/60);}__render();const T=GH.THREE,v=GH.player.state.vehicle||__m,s0=v.state;const h=s0.heading,s=Math.sin(h),c=Math.cos(h);const C=new T.PerspectiveCamera(50,1.3,.05,600);C.layers.mask=GH.camera.layers.mask;C.position.set(s0.x+c*%f+s*%f,%f,s0.z-s*%f+c*%f);C.lookAt(s0.x,.45,s0.z);C.updateMatrixWorld();GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.88)})()"""%(spin,spin,a,c,b,a,c))
        open(f"{os.environ['P']}/bx_{i}.jpg",'wb').write(base64.b64decode(str(d).split('base64,')[1].strip('"')))

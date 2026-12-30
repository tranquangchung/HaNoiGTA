import sys,os,base64; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
import asyncio
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const P=GH.player;P.state.money=1e6;GH.state.dayT=%s;P.teleport(506,-120,Math.PI);for(let i=0;i<60;i++)__step(1/60)})()"%os.environ.get('DAY','.4'))
    print('KQ', await g.js("(()=>{const A=GH.addons.find(a=>a&&a.id==='pursuit');window.__A=A;return Object.keys(A).join()+' | '+Object.keys(A.debug||{}).join()})()"))
    for i in range(24):
        await g.js("(()=>{GH.police.chaseGate=null;GH.police.heatCap=100;GH.police.setHeat(3);GH.pursuit.forceLevel=5;GH.player.state.health=100;for(const c of GH.police._chasers||[])c.x+=60;for(let i=0;i<30;i++)__step(1/60);__frame&&0;__render();1})()"); await asyncio.sleep(.15)
    n=os.environ['N']
    for i,cam in enumerate(['game','near','side']):
        d=await g.js("""(()=>{const T=GH.THREE,A=__A,h=0;__render();let C=GH.camera;const ps=GH.player.state;const q=GH.pursuit.heli;const p=q?new T.Vector3(q.x,q.y,q.z):null;window.__hp=p&&[p.x,p.y,p.z].map(v=>+v.toFixed(1));if('%s'!=='game'&&p){C=new T.PerspectiveCamera(50,1.3,.1,900);C.layers.mask=GH.camera.layers.mask;if('%s'==='near'){C.position.set(p.x+6,p.y+1.5,p.z+6);C.lookAt(p.x,p.y,p.z)}else if(1){C.position.set(p.x-2,p.y+.2,p.z+8);C.lookAt(p.x,p.y-.3,p.z)}else{const mx=(p.x+ps.x)/2,mz=(p.z+ps.z)/2,dx=p.x-ps.x,dz=p.z-ps.z,l=Math.hypot(dx,dz)||1;C.position.set(mx-dz/l*30,p.y*.6+4,mz+dx/l*30);C.lookAt(mx,p.y*.45,mz)}C.updateMatrixWorld()}GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.88)})()"""%(cam,cam))
        open(f"{os.environ['P']}/tt_{n}{i}.jpg",'wb').write(base64.b64decode(str(d).split('base64,')[1].strip('"')))
    print('KQ2', await g.js("JSON.stringify([__hp,GH.police.stars,GH.player.state.x,GH.player.state.z])"))

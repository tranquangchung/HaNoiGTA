import sys,os,base64,asyncio; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('KQ', await g.js("""(()=>{window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};const st=n=>{for(let i=0;i<n;i++)__step(1/60)};GH.state.dayT=14/24;GH.player.teleport(199,-129,-Math.PI/2);const E=GH.addons.find(a=>a&&a.id==='events');let t=0;const on=()=>!!GH.scene.getObjectByName('water-puppets');for(;t<200&&!on();t++)st(60);const S=GH.player.state;S.stamina=30;const r=[on(),'cho '+t+'s',GH.state.dayT*24+6];window.__st=st;return JSON.stringify(r)})()"""))
    for _ in range(5):
        await asyncio.sleep(.6); await g.js("__st(12);__render();1")
    for i in range(3):
        d=await g.js("""(()=>{__render();const T=GH.THREE,s=GH.scene.getObjectByName('water-puppets');let C=GH.camera;if(%d&&s){const p=new T.Vector3();s.getWorldPosition(p);C=new T.PerspectiveCamera(50,1.3,.1,600);C.layers.mask=GH.camera.layers.mask;const k=%d===1?13:6.5;const dx=196-p.x,dz=-146-p.z,l=Math.hypot(dx,dz);C.position.set(p.x+dx/l*k,p.y+(%d===1?4:2.4),p.z+dz/l*k);C.lookAt(p.x,p.y+1,p.z);C.updateMatrixWorld()}GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.88)})()"""%(i,i,i))
        open(f"{os.environ['P']}/roi_{i}.jpg",'wb').write(base64.b64decode(str(d).split('base64,')[1].strip('"')))
    print('KQ2', await g.js("(()=>{const a=GH.player.state.stamina;__st(60*21);return JSON.stringify([a,GH.player.state.stamina,[Math.round(GH.player.state.x),Math.round(GH.player.state.z)],(document.body.innerText.match(/Chú Tễu[^\\n]*/)||[''])[0]])})()"))

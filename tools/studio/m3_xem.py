"""m3_xem.py: the two parked bikes of mission 3, close up."""
import os, asyncio, base64
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js("window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.tap('Enter');for(let j=0;j<20;j++)__step(1/60)};GH.state.dayT=.2;GH.story.debug.start('ch1m3');1")
    await g.js("(()=>{const s=__cur().st.slot;GH.player.teleport(s.x+5,s.z+5,0);for(let i=0;i<60;i++)__step(1/60);__render();return 1})()")
    await asyncio.sleep(6)
    for n, d in (('a', 4.2), ('b', -4.2)):
        r = await g.js("""(()=>{const st=__cur().st,s=st.slot,p=st.scootPos,T=GH.THREE;for(let i=0;i<10;i++)__step(1/60);__render();
          const ux=(p[0].x-p[1].x)/4,uz=(p[0].z-p[1].z)/4,D=%f,C=new T.PerspectiveCamera(50,1.5,.05,400);C.layers.mask=GH.camera.layers.mask;C.position.set(s.x-uz*D+ux,s.y+1.7,s.z+ux*D+uz);C.lookAt(s.x,s.y+.5,s.z);C.updateMatrixWorld();GH.renderer.render(GH.scene,C);return GH.renderer.domElement.toDataURL('image/jpeg',.9)})()""" % d)
        open(f"{os.environ['OUT']}/{n}.jpg", 'wb').write(base64.b64decode(str(r).split('base64,')[1].strip('"')))
    print('KQ calls', await g.js("GH.renderer.info.render.calls"))

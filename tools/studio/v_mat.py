"""v_mat.py: in first person, the folk games' own camera must still show the player."""
import os
async def run(g):
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60);for(let i=0;i<3;i++)__render()};ST(60);GH.player.detachVehicle();GH.state.dayT=.17;1""")
    for n, x, z in [t for t in (('loco', 726, -180), ('dieu', 975, -180), ('daucau', -17, -235)) if t[0] == os.environ.get('G', t[0])]:
        print('KQ', n, await g.js("""(()=>{const K=d=>dispatchEvent(new KeyboardEvent(d,{code:'KeyB',key:'b',bubbles:true})),c=GH.player.camera;c.fpv=false;GH.player.teleport(%d,%d,0);ST(60);K('keydown');ST(4);K('keyup');ST(90);dispatchEvent(new KeyboardEvent('keydown',{code:'KeyV',key:'v',bubbles:true}));ST(20);const r=JSON.stringify(['choi',!!GH.freeCam,'V',c.fpv,'thay nguoi',GH.player.group.visible]);return r})()""" % (x, z)))
        await g.shot(n); await g.js("dispatchEvent(new KeyboardEvent('keydown',{code:'KeyO',key:'o',bubbles:true}));ST(30);GH.freeCam=null;GH.state.paused=false;1")
    print('KQ di bo', await g.js("(()=>{GH.player.camera.fpv=true;GH.player.teleport(560,-300,0);ST(40);return GH.freeCam+' '+GH.player.group.visible})()"))

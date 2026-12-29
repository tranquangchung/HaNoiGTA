# aoca_test.py: mission 45 pond lies off the road, touches nothing, is cleaned up afterwards
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=5/24;window.K0=GH.scene.children.length;GH.story.debug.start('ch9m45');__T.steps(5);return 1})()")
    for i in range(14): await g.js("(()=>{if(PILOT.ui().dlg){PILOT.frames(.6);PILOT.tap('Enter')}__T.steps(5);return 1})()")
    r = await T(g, """(()=>{const c=GH.story.debug.state?GH.story.debug.state():null;const C=GH.city,N=C.roads.nodes;let L=null;GH.scene.traverse(o=>{if(!L&&o.isGroup&&o.children.length>18&&Math.abs(o.position.x-780)<60&&Math.abs(o.position.z-450)<60&&o.children.some(k=>k.material&&k.material.map&&k.material.map.isCanvasTexture))L=o});
      if(!L)return null;const x=L.position.x,z=L.position.z;let b=1e9;for(const e of C.roads.edges){const a=N[e.a],q=N[e.b],dx=q.x-a.x,dz=q.z-a.z,l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l));b=Math.min(b,Math.hypot(a.x+dx*t-x,a.z+dz*t-z)-(e.w||10)/2)}
      const hit=C.colliders.query(x,z,13).filter(o=>Math.hypot(Math.max(o.minx,Math.min(x,o.maxx))-x,Math.max(o.minz,Math.min(z,o.maxz))-z)<13).length;return {x,z,road:+b.toFixed(1),hit,p:[GH.player.state.x,GH.player.state.z]}})()""")
    ck('ao cach mep duong hon 2 m tinh tu bo ao (ban kinh 12.5)', r and r['road'] > 14.5, r); ck('ao khong de len vat can nao', r and r['hit'] == 0, r)
    if r:
        x, z = r['x'], r['z']
        for nm, p, l in (('tu_duong', (x+6, 2.4, z+30), (x, 1.6, z)), ('gan', (x+5, 2.6, z+15), (x, 2.2, z)), ('tren_cao', (x+26, 34, z+34), (x, 0, z+8))):
            await g.js("(()=>{GH.hud.visible(false);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden');GH.freeCam={p:[%f,%f,%f],l:[%f,%f,%f]};for(let k=0;k<3;k++)__render();return 1})()" % (*p, *l)); await g.shot(nm)
    n = await T(g, "(()=>{GH.freeCam=null;GH.story.debug.fail&&GH.story.debug.fail();__T.steps(20);let L=0;GH.scene.children.forEach(o=>{if(o.isGroup&&Math.abs(o.position.x-786)<1&&Math.abs(o.position.z-436)<1)L++});return L})()"); ck('xong nhiem vu thi don ao di', n == 0, n)

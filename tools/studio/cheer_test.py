# The "Hoan hô" shout after a catch must bounce, fade and stay gone.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
V="(()=>{const l=window.__l;return [l.visible,+l.position.y.toFixed(2),+l.material.opacity.toFixed(2)]})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js("localStorage.setItem('hn_c46_gaptut','1');1"); await g.js(HELP)
    await g.js("GH.player.teleport(-707,-142,0);for(let i=0;i<60;i++)__step(1/60);window.__s=new Set();GH.scene.traverse(c=>{if(c.isSprite)__s.add(c)});const c=GH.camera.position,p=GH.player.state,d=Math.hypot(p.x-c.x,p.z-c.z)||1;GH.addons.find(a=>a&&a.id==='life').cheer(p.x+(p.x-c.x)/d*6,p.z+(p.z-c.z)/d*6,true);GH.scene.traverse(c=>{if(c.isSprite&&!__s.has(c))window.__l=c});1")
    go = lambda n: g.js("for(let i=0;i<%d;i++){__step(1/60);if(i%%10===0)PILOT.frames(.02)}1" % n)
    await go(60); a = await T(g, V); await g.shot('cheer'); await go(20); b = await T(g, V)
    ck('shout visible and moving', a[0] and b[0] and a[1] != b[1], [a, b])
    await go(200); c = await T(g, V); ck('gone after 4 s', not c[0], c)
    await go(700); d = await T(g, V); ck('still gone later', not d[0], d)

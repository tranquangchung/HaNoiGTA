"""nguoi_giao.py: for all 50 missions a real person stands where the flag is, on dry open ground."""
async def run(g):
    print('KQ', await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:['ch1m1'],cardSeen:[1,2,3,4,5,6,7,8,9,10]});ghStart();for(let i=0;i<60;i++)__step(1/60);(()=>{const ids=[...new Set(JSON.parse(__IDS))],bad=[],R=[];for(let n=0;n<ids.length;n++){GH.story.debug.load({introSeen:true,done:ids.slice(0,n),paid:ids.slice(0,n),cardSeen:[1,2,3,4,5,6,7,8,9,10]});for(let i=0;i<4;i++)__step(1/60);const f=GH.story.debug.info(),q=f.giverPos;if(!q){bad.push([n+1,ids[n],'khong co cho',f.next,f.phase]);continue}GH.player.teleport(q.x+5,q.z+5,0);for(let i=0;i<25;i++)__step(1/60);__render();const f2=GH.story.debug.info();let k=0,v=0;GH.scene.traverse(o=>{if(o.isSkinnedMesh){const e=o.matrixWorld.elements;let w=o,on=true;while(w){if(!w.visible)on=false;w=w.parent}let r=o;while(r.parent&&r.parent!==GH.scene&&r.parent.parent)r=r.parent;if(Math.hypot(e[12]-q.x,e[14]-q.z)<1.5){k++;if(on)v++}}});GH.story.toggleFlag(true);const fl=GH.story.flagOn;R.push(v);if(!v||!fl||GH.city.waterAt(q.x,q.z))bad.push([n+1,f2.giverName,Math.round(q.x),Math.round(q.z),'thay '+v+'/'+k,'co '+fl])}return JSON.stringify([ids.length,'xau',bad])})()""".replace('__IDS', repr(IDS))))
import re, glob, json
R = {}
for f in glob.glob('src/addons/story*.js'):
    for a, n in re.findall(r"id: '(ch\d+m\d+)', num: (\d+)", open(f).read()): R[int(n)] = a
IDS = json.dumps([R[k] for k in sorted(R)])

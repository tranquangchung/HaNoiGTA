import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
# LOI #26: the perf gate must measure ONE fixed scene, not a random one. Several
# addons place scenery with unseeded Math.random (nails.js shuffles stall spots at
# init, ambT init, scatter drop offsets), so drawn counts swung run to run
# (nails drawn 0/0/20/0/20/44 across rounds R1-R6, calls 416..485 vs budget 450).
# Fix: replace Math.random with a seeded mulberry32 (same generator 33_crowd.js
# already uses) via addScriptToEvaluateOnNewDocument BEFORE lib.py's rAF-gate
# script, so it runs before any page script and the whole build is deterministic.
# Harness-only: game code shipped to players is untouched. Override with SEED=<n>.
SEED = int(os.environ.get('SEED', '20261222'))
async def run(g):
    await g.send('Page.addScriptToEvaluateOnNewDocument', source=(
        '(()=>{let a=%d>>>0;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);'
        't=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();' % SEED))
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    # pin the measurement point: story spawn (pois.start, fixed in code), camera
    # snapped, 30 steps to settle — otherwise intro-skip timing leaves the player
    # at a different heading each run and the frustum contents swing wildly
    await g.js("(()=>{const s=GH.city.pois.start;GH.player.teleport(s.x,s.z,s.heading);for(let i=0;i<30;i++)__step(1/60);__render();})()")
    # cost of each update()/frame() on the CPU, independent of the software renderer
    print(await g.js("""(()=>{const T={};const wrap=(o,k,n)=>{if(!o||typeof o[k]!=='function')return;const f=o[k];o[k]=function(){const t=performance.now();try{return f.apply(this,arguments)}finally{T[n]=(T[n]||0)+performance.now()-t}}};
      for(const k of ['weather','traffic','player','police','missions','city','crowd','fleet','race','props'])wrap(GH[k],'update','core:'+k);
      for(const a of GH.addons){wrap(a,'update','upd:'+a.id);wrap(a,'frame','frm:'+a.id)}
      const N=1200;for(let i=0;i<200;i++)__step(1/60);for(const k in T)T[k]=0;const t=performance.now();for(let i=0;i<N;i++){__step(1/60);for(const a of GH.addons)if(a.frame)a.frame(1/60)}
      const tot=(performance.now()-t)/N;return 'ms/frame total '+tot.toFixed(2)+'\\n'+Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,22).map(e=>(e[1]/N).toFixed(3)+' '+e[0]).join('\\n')})()"""))
    # one render per configuration, subtracted: full pipeline / main only / shadow+main.
    # Plus an analytic per-scene-group draw-call+triangle table (same culling rules as
    # the renderer: frustum, visibility, instancing) — totals are checked against the
    # measured main-pass numbers, so the per-group split can be trusted without rendering.
    rep = await g.js("""(async()=>{const t0=performance.now();
const T=await import('./assets/three/build/three.module.js');
const r=GH.renderer,sc=GH.scene,cam=GH.camera;
r.info.autoReset=false;
const M=()=>({calls:r.info.render.calls,tris:Math.round(r.info.render.triangles)});
const snap=f=>{r.info.reset();const t=performance.now();f();return Object.assign(M(),{ms:+(performance.now()-t).toFixed(0)})};
const post=!!(GH.post&&GH.post.enabled);
const sm=r.shadowMap;
sm.needsUpdate=true;  const A=snap(()=>{if(post)GH.post.render();else r.render(sc,cam)});
sm.needsUpdate=false; const B=snap(()=>r.render(sc,cam));
sm.needsUpdate=true;  const C=snap(()=>r.render(sc,cam));
let m=0,vis=0,mats=new Set(),geo=new Set(),sh=0,li=0;
sc.traverse(o=>{if(o.isLight)li++;if(o.isMesh){m++;if(o.visible)vis++;mats.add(o.material.uuid);geo.add(o.geometry.uuid);if(o.castShadow)sh++}});
const sun=GH.weather&&GH.weather.sun;
cam.updateMatrixWorld(true);
const frus=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
let sfr=null;
if(sun&&sun.castShadow){sun.shadow.updateMatrices(sun);const cm=sun.shadow.camera;cm.updateMatrixWorld(true);
  sfr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cm.projectionMatrix,cm.matrixWorldInverse));}
const sph=new T.Sphere();
const inFr=(f,o)=>{if(!f||!o.frustumCulled)return true;
  if(o.boundingSphere!==undefined){if(o.boundingSphere===null)o.computeBoundingSphere();sph.copy(o.boundingSphere);}
  else{const gg=o.geometry;if(gg.boundingSphere===null)gg.computeBoundingSphere();sph.copy(gg.boundingSphere);}
  sph.applyMatrix4(o.matrixWorld);return f.intersectsSphere(sph);};
const tri=o=>{const gg=o.geometry;if(!gg)return 0;const n=(gg.index?gg.index.count:gg.attributes.position.count)/3;return o.isInstancedMesh?n*o.count:n;};
const own={};for(const k in GH){const v=GH[k];if(v&&v.isObject3D)own[v.uuid]=k;
  if(v&&v.group&&v.group.isObject3D)own[v.group.uuid]=k;if(v&&v.root&&v.root.isObject3D)own[v.root.uuid]=k;}
const groups=[];
for(const c of sc.children){
  let calls=0,tris=0,sc2=0,sct=0,meshes=0,nm=0;
  if(c.visible)(function walk(o){for(const ch of o.children){if(!ch.visible)continue;
    if(ch.isMesh||ch.isInstancedMesh){meshes++;
      const t=tri(ch);
      if(inFr(frus,ch)){calls++;tris+=t;nm++;}
      // the shadow pass culls against the LIGHT frustum only — not the camera's
      if(ch.castShadow&&inFr(sfr,ch)){sc2++;sct+=t;}}
    else if(ch.isPoints||ch.isLine||ch.isSprite){if(inFr(frus,ch))calls++;}
    walk(ch);}})(c);
  groups.push({g:(c.name||'Group')+':'+c.id,own:own[c.uuid]||'',calls,tris,sc_calls:sc2,sc_tris:sct,meshes,drawn:nm,
    hint:c.name?'':c.children.slice(0,3).map(k=>(k.name||k.type)).join('|')});
}
groups.sort((a,b)=>b.tris-a.tris||b.calls-a.calls);
const tot=groups.reduce((a,x)=>({calls:a.calls+x.calls,tris:a.tris+x.tris,sc:a.sc+x.sc_calls,sct:a.sct+x.sc_tris}),{calls:0,tris:0,sc:0,sct:0});
return JSON.stringify({post,A,B,C,shadow:{calls:C.calls-B.calls,tris:C.tris-B.tris},postpass:{calls:A.calls-C.calls,tris:A.tris-C.tris},
  mem:{textures:r.info.memory.textures,geoms:r.info.memory.geometries,programs:r.info.programs.length,meshes:m,vis,mats:mats.size,geo:geo.size,casters:sh,lights:li,pr:r.getPixelRatio(),shadow:sun?[sun.shadow.mapSize.x,sun.shadow.mapSize.y]:[0,0]},tot,groups});})()""")
    d = None
    if rep and not str(rep).startswith('JSERR'): d = json.loads(rep)
    if d:
        f = lambda x: '%d calls / %.2fM tris' % (x['calls'], x['tris'] / 1e6)
        print('pass full   %s (%sms)  post=%s' % (f(d['A']), d['A']['ms'], d['post']))
        print('pass main   %s (%sms)  [no shadow update]' % (f(d['B']), d['B']['ms']))
        print('pass +shadow %s (%sms)' % (f(d['C']), d['C']['ms']))
        print('shadow-only %s   post-only %s' % (f(d['shadow']), f(d['postpass'])))
        mm = d['mem']
        print('mem tex %d geo %d prog %d mats %d meshes %d(vis %d) casters %d lights %d pr %s shadow %sx%s' % (
            mm['textures'], mm['geoms'], mm['programs'], mm['mats'], mm['meshes'], mm['vis'], mm['casters'], mm['lights'], mm['pr'], mm['shadow'][0], mm['shadow'][1]))
        t = d['tot']
        print('group table (analytic, main frustum + sun shadow frustum; tot %d calls / %.2fM tris, shadow %d calls / %.2fM):' % (t['calls'], t['tris'] / 1e6, t['sc'], t['sct'] / 1e6))
        for x in d['groups']:
            if not x['calls'] and not x['meshes']: continue
            print('  %6d calls %7.0fk tris | shadow %4d calls %6.0fk | %4d meshes %4d drawn | %s %s%s' % (
                x['calls'], x['tris'] / 1e3, x['sc_calls'], x['sc_tris'] / 1e3, x['meshes'], x['drawn'],
                x['g'], x['own'], (' [' + x['hint'] + ']') if x['hint'] else ''))
    else:
        print('RENDER REP FAILED', rep)
    print(await g.js("JSON.stringify(performance.getEntriesByType('resource').reduce((a,e)=>{a.n++;a.kb+=e.decodedBodySize/1024|0;return a},{n:0,kb:0}))+' heapMB '+(performance.memory.usedJSHeapSize/1e6|0)"))
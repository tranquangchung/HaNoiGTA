import asyncio, glob, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
# LOI #28 determinism fix: PERF_FREEZE makes lib.py's gate install with
# __run=false so no real rAF frames run while the page loads. The sim is
# stepped from frame(), registered at main.js module top level; the
# load-speed-dependent number of load frames used to shift every unseeded
# Math.random offset, so the same seed built DIFFERENT worlds on a fresh
# boot vs a re-navigation (stall-layout fingerprints diverged). Frozen load
# makes worldgen depend only on the seed — re-navigation is valid and all
# five seeds reproduce run to run. The PERF_WORKER subprocess inherits this.
os.environ['PERF_FREEZE'] = '1'
# LOI #26: the perf gate must measure seeded scenes, not random ones. Several
# addons place scenery with unseeded Math.random (nails.js shuffles stall spots
# at init, ambT init, scatter drop offsets), so drawn counts swung run to run
# (nails drawn 0/0/20/0/20/44 across rounds R1-R6, calls 416..485 vs budget
# 450). Fix: replace Math.random with a seeded mulberry32 (same generator
# 33_crowd.js already uses) via addScriptToEvaluateOnNewDocument BEFORE lib.py's
# rAF-gate script, so it runs before any page script and the whole build is
# deterministic. Harness-only: game code shipped to players is untouched.
# LOI #28: one light seed is not enough — SEED=42 builds the heaviest scenery
# (3 va-xe stalls in the anchor frustum: 460 > 450 calls) and real players meet
# random scenes. The gate now measures FIVE fixed seeds and is judged by the
# HEAVIEST one (per-metric max, so the single 'pass full' line means EVERY seed
# fits the unchanged 450 / 2.0M budget). round.sh's parser and timeout 90 kept:
#   - seeds 20261222, 1, 7 run here on one page: the seed script is swapped and
#     the page re-navigated between seeds (the fetch hooks + rAF gate installed
#     by patched() are session-level and survive navigations);
#   - seeds 42, 99 run in ONE inner `play.py perf.py` subprocess (PERF_WORKER),
#     launched before the outer seeds so the two streams overlap — exactly two
#     Chromium windows, per STUDIO.md. Five serial runs would be ~100s+ > the
#     90s timeout; in parallel the suite finishes well inside it.
# Output contract: one 'seedline' per seed + exactly ONE 'pass full' aggregate
# line. Per-seed diagnostics deliberately avoid the 'pass full' substring so
# round.sh's `grep -m1 'pass full'` can only ever pick up the aggregate.
# SEED=<n> env still overrides everything: single seed, full diagnostics.
HERE = os.path.dirname(os.path.abspath(__file__))
# localStorage.clear() FIRST: story.js + ~35 addons persist hanoi36_* keys and
# main.js autosaves every 10s once started — doc1's saves leaked into the
# re-navigation, so story resumed past the intro (phase 'idle', iters=0) while
# a fresh boot measured at phase 'card' (iters=6): different meshes, 455 vs
# 415 calls. Clearing at document start makes every navigation a true fresh
# profile — the same state every historical number was measured from.
# code111: Q=low|med|high|auto pre-selects the quality preset (default: auto, the normal picture)
_Q = os.environ.get('Q', 'auto')
SEED_JS = ('(()=>{try{localStorage.clear()%s}catch(e){}let a=%%d>>>0;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);'
           't=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();') % (
    (";localStorage.setItem('hanoi36_gfx','%s')" % _Q) if _Q else '',)
SEEDS = [20261222, 1, 7, 42, 99]       # fixed five; 42 = heaviest known scenery
SPLIT = 3                               # seeds on the outer page; the rest to the worker
WORKER = os.environ.get('PERF_WORKER')  # '42,99' — set by the orchestrator's inner run

async def boot(g, seed, ident):
    """(Re)load the page with `seed` installed before any page script, skip the
    intro, and pin the measurement point. ident = [seedScriptId, bootedOnce]."""
    game = os.environ['GAME']
    if ident[0]:
        await g.send('Page.removeScriptToEvaluateOnNewDocument', identifier=ident[0])
    r = await g.send('Page.addScriptToEvaluateOnNewDocument', source=SEED_JS % seed)
    ident[0] = r['identifier']
    if not ident[1]:
        ident[1] = True
        await patched(g, game)   # fetch hooks + rAF gate + navigate + wait ready + pilot
    else:
        await g.send('Page.navigate', url=game)
        await asyncio.sleep(1)
        assert await g.until('window.ready===true', 90)
        for f in [HERE + '/pilot.js'] + sorted(glob.glob(HERE + '/policy/*.js')):
            await g.js(open(f).read())
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    # pin the measurement point: story spawn (pois.start, fixed in code), camera
    # snapped, 30 steps to settle — otherwise intro-skip timing leaves the player
    # at a different heading each run and the frustum contents swing wildly
    await g.js("(()=>{const s=GH.city.pois.start;GH.player.teleport(s.x,s.z,s.heading);for(let i=0;i<30;i++)__step(1/60);__render();})()")

async def measure(g, full):
    """Run the measurement protocol once on the loaded, pinned scene. The
    instrumentation and step counts are IDENTICAL for every seed (200 warmup +
    1200 measured steps before the render snaps), so numbers stay comparable;
    `full` only adds printing — the CPU-wrap table, per-pass lines, the analytic
    group table and the resource/heap line."""
    wrap = await g.js("""(()=>{const T={};const wrap=(o,k,n)=>{if(!o||typeof o[k]!=='function')return;const f=o[k];o[k]=function(){const t=performance.now();try{return f.apply(this,arguments)}finally{T[n]=(T[n]||0)+performance.now()-t}}};
      for(const k of ['weather','traffic','player','police','missions','city','crowd','fleet','race','props'])wrap(GH[k],'update','core:'+k);
      for(const a of GH.addons){wrap(a,'update','upd:'+a.id);wrap(a,'frame','frm:'+a.id)}
      const N=1200;for(let i=0;i<200;i++)__step(1/60);for(const k in T)T[k]=0;const t=performance.now();for(let i=0;i<N;i++){__step(1/60);for(const a of GH.addons)if(a.frame)a.frame(1/60)}
      const tot=(performance.now()-t)/N;return 'ms/frame total '+tot.toFixed(2)+'\\n'+Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,22).map(e=>(e[1]/N).toFixed(3)+' '+e[0]).join('\\n')})()""")
    if full: print(wrap)
    # one render per configuration, subtracted: full pipeline / main only /
    # shadow+main, plus an analytic per-scene-group draw-call+triangle table
    # (same culling rules as the renderer: frustum, visibility, instancing).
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
    if rep and not str(rep).startswith('JSERR'):
        try: d = json.loads(rep)
        except Exception: d = None
    if not d:
        print('RENDER REP FAILED', str(rep)[:300])
        return None
    A = d['A']
    if full:
        f = lambda x: '%d calls / %.2fM tris' % (x['calls'], x['tris'] / 1e6)
        print('full pass    %s (%sms)  post=%s' % (f(A), A['ms'], d['post']))
        print('main pass    %s (%sms)  [no shadow update]' % (f(d['B']), d['B']['ms']))
        print('shadow+main  %s (%sms)' % (f(d['C']), d['C']['ms']))
        print('shadow-only  %s   post-only  %s' % (f(d['shadow']), f(d['postpass'])))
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
        print(await g.js("JSON.stringify(performance.getEntriesByType('resource').reduce((a,e)=>{a.n++;a.kb+=e.decodedBodySize/1024|0;return a},{n:0,kb:0}))+' heapMB '+(performance.memory.usedJSHeapSize/1e6|0)"))
    return {'calls': A['calls'], 'tris': A['tris'], 'ms': A['ms'], 'post': d['post']}

async def run(g):
    if WORKER:
        ident = [None, False]
        for s in [int(x) for x in WORKER.split(',') if x.strip()]:
            await boot(g, s, ident)
            d = await measure(g, full=False)
            if d is None:
                print('WORKER FAIL seed', s, flush=True)
                return
            d['seed'] = s
            print('WORKERLINE ' + json.dumps(d), flush=True)
        return
    if os.environ.get('SEED'):
        ident = [None, False]
        await boot(g, int(os.environ['SEED']), ident)
        d = await measure(g, full=True)
        if d:
            print('pass full   %d calls / %.2fM tris (%sms)  post=%s' % (d['calls'], d['tris'] / 1e6, d['ms'], d['post']))
        return
    # ---- five-seed suite: launch the worker FIRST so both streams overlap ----
    inner = SEEDS[SPLIT:]
    env = dict(os.environ)
    env['PERF_WORKER'] = ','.join(str(s) for s in inner)
    proc = await asyncio.create_subprocess_exec(
        sys.executable, HERE + '/play.py', HERE + '/perf.py',
        env=env, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
    comm = asyncio.ensure_future(proc.communicate())
    ident = [None, False]
    res = []
    for i, s in enumerate(SEEDS[:SPLIT]):
        await boot(g, s, ident)
        d = await measure(g, full=(i == 0))   # seed 20261222 = DONG baseline: full diagnostics
        if d is None:
            print('MEASURE FAILED seed', s)
            return
        d['seed'] = s
        res.append(d)
    try:
        wout, _ = await asyncio.wait_for(comm, 30)
    except asyncio.TimeoutError:
        proc.kill()
        print('WORKER TIMEOUT — no aggregate line; the gate fails loudly')
        return
    txt = wout.decode('utf-8', 'replace')
    wres = []
    for ln in txt.splitlines():
        if ln.startswith('WORKERLINE '):
            try: wres.append(json.loads(ln[len('WORKERLINE '):]))
            except Exception: pass
    if proc.returncode != 0 or len(wres) != len(inner):
        print('WORKER FAILED rc=%s lines=%d want=%d' % (proc.returncode, len(wres), len(inner)))
        print(txt[-1500:])
        return
    res += wres
    for d in sorted(res, key=lambda x: x['seed']):
        print('seedline %d: %d calls / %.2fM tris (%sms) post=%s' % (d['seed'], d['calls'], d['tris'] / 1e6, d['ms'], d['post']))
    wc = max(res, key=lambda x: x['calls'])
    wt = max(res, key=lambda x: x['tris'])
    print('gate = per-metric worst of %d seeds: %d calls (seed %d) / %.2fM tris (seed %d) vs budget 450 / 2.0M' % (
        len(res), wc['calls'], wc['seed'], wt['tris'] / 1e6, wt['seed']))
    print('pass full   %d calls / %.2fM tris (%sms)  post=%s' % (wc['calls'], wt['tris'] / 1e6, wc['ms'], wc['post']))
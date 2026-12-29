# c152_stut.py — VIEC code152 #4: find the stutters. Drive a car for SECS
# seconds of sim from the Old Quarter past Hoan Kiem lake to Long Bien bridge,
# rendering every frame, and record: the slowest frames (wall ms), where they
# happened, and per-subsystem JS time (updates, addons, render, post).
# Env: SECS (default 60), SIZE, Q. Output: STUT line (JSON) + TOP tables.
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

# wrap timing: name -> {n, ms, max}; also per-frame buckets for slow frames
HOOK = r"""(()=>{
const T=window.__T={};const FR=[];window.__FR=FR;
const RN=()=>Date.now();   // game swaps performance.now; Date.now is immune
const wT=(name,f)=>{const e=T[name]||(T[name]={n:0,ms:0,max:0});const t0=RN();const r=f();const dt=RN()-t0;e.n++;e.ms+=dt;if(dt>e.max)e.max=dt;return r};
window.__wT=wT;
const wrapU=(o,k,name)=>{if(!o||typeof o[k]!=='function'||o[k].__w)return;const f=o[k];o[k]=function(){return window.__wT(name,()=>f.apply(this,arguments))};o[k].__w=1};
const C=window.GH;
for(const [o,k,n] of [[C.weather,'update','weather'],[C.traffic,'update','traffic'],[C.player,'update','player'],
  [C.police,'update','police'],[C.missions,'update','missions'],[C.city,'update','city'],[C.crowd,'update','crowd'],
  [C.fleet,'update','fleet'],[C.race,'update','race'],[C.props,'update','props'],[C.demo,'update','demo']]) wrapU(o,k,n);
for(const a of C.addons||[]) if(a&&typeof a.update==='function') wrapU(a,'update','ad:'+a.id);
const rr=C.renderer.render; C.renderer.render=function(){return window.__wT('render',()=>rr.apply(this,arguments))};
if(C.post&&typeof C.post.render==='function') wrapU(C.post,'render','post');
// one measured frame: drive already pressed keys; sim + render + record
window.__one=(hz)=>{const s0=RN();const snap={};for(const k in T)snap[k]=T[k].ms;
  window.__step(1/hz);const t1=RN();window.__render();const t2=RN();
  const p=window.GH.player.state, v=p.vehicle;
  const rec={i:FR.length,ms:+(t2-s0).toFixed(1),sim:+(t1-s0).toFixed(1),x:+(v?v.state.x:p.x).toFixed(0),z:+(v?v.state.z:p.z).toFixed(0),
    progs:window.GH.renderer.info.programs.length,tex:window.GH.renderer.info.memory.textures,geo:window.GH.renderer.info.memory.geometries};
  if(rec.ms>100){const d={};for(const k in T){const dd=T[k].ms-(snap[k]||0);if(dd>0.5)d[k]=+dd.toFixed(1)}rec.who=d}
  FR.push(rec);
  return rec.ms};
})()"""

async def run(g):
    q = os.environ.get('Q', 'auto')
    w, h = [int(x) for x in os.environ.get('SIZE', '640,400').split(',')]
    secs = float(os.environ.get('SECS', '60'))
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
    await g.send('Page.addScriptToEvaluateOnNewDocument',
                  source="(()=>{try{localStorage.clear();localStorage.setItem('hanoi36_gfx','%s')}catch(e){}"
                         "let a=42;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);"
                         "t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};})()" % q)
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)}")
    await g.until('!!GH.scene.environment', 30)
    # steady clock (same trick as gpucost): fake sim clock, real wall clock kept aside
    await g.js("(()=>{const on=performance.now.bind(performance);window.__realNow=on;let t=on();performance.now=()=>t;const R=window.__render;window.__render=()=>{t+=1000/60;R()}})()")
    await g.js(HOOK)
    # start on the start vehicle, then drop the whole rig onto the Old Quarter
    await g.js("""(()=>{const p=GH.player.state; if(p.onFoot){const v=GH.startVehicle; if(v&&Math.hypot(v.state.x-p.x,v.state.z-p.z)<2.5)PILOT.tapE();}
      const s=p.vehicle&&p.vehicle.state; const X=470,Z=-184;
      GH.player.teleport(X,Z,1.57);
      if(s){s.x=X;s.z=Z;s.speed=0;s.vx=s.vz=0;}
      GH.player.state.x=X;GH.player.state.z=Z;GH.player.camera.snap=true;
      for(let i=0;i<30;i++)__step(1/60); return JSON.stringify({onFoot:GH.player.state.onFoot,x:GH.player.state.x|0,z:GH.player.state.z|0})})()""")
    # drive: Old Quarter -> Hoan Kiem lake -> Long Bien bridge, SECS of sim
    r = await g.js("""(()=>{const WPS=[{x:0,z:-262},{x:1160,z:-160}];let wi=0;
      const n=Math.round(%f*60);const slow=[];const RN=()=>Date.now();
      const t0=RN(),deadline=t0+%f*1000;let stop=false;
      for(let i=0;i<n&&!stop;i++){
        if(i%%30===0&&RN()>deadline)stop=true;
        const p=PILOT.pos();const t=WPS[wi];
        if(Math.hypot(t.x-p.x,t.z-p.z)<40&&wi<WPS.length-1)wi++;
        PILOT.drive(t,%s,2);
        const ms=window.__one(60);
        if(ms>120)slow.push(window.__FR[window.__FR.length-1]);
      }
      PILOT.relAll();
      const p=PILOT.pos();
      return JSON.stringify({n:n,stop:stop,frames:window.__FR.length,end:{x:p.x|0,z:p.z|0,s:+p.s.toFixed(1)},slow:slow.slice(0,20),T:window.__T})})()""" % (secs, float(os.environ.get('DL', '42')), os.environ.get('MAX', '16')))
    d = json.loads(r) if r and r[0] == '{' else {}
    FR = json.loads(await g.js("JSON.stringify(window.__FR)"))
    print('END', json.dumps(d.get('end')), 'frames', d.get('frames'), flush=True)
    fr = sorted(FR, key=lambda f: -f['ms'])[:15]
    print('SLOWEST FRAMES (wall ms, pos, programs/tex/geo counts):')
    for f in fr:
        print('  %6.1f ms (sim %5.1f)  at (%5d,%5d)  progs=%d tex=%d geo=%d  %s' %
              (f['ms'], f.get('sim', 0), f['x'], f['z'], f['progs'], f['tex'], f['geo'], json.dumps(f.get('who') or {})))
    T = d.get('T') or {}
    tot = sorted(T.items(), key=lambda kv: -kv[1]['ms'])
    print('SUBSYSTEM TOTALS over the run (ms, calls, max):')
    for k, v in tot[:14]:
        print('  %-18s %8.0f ms  n=%-6d max=%.0f' % (k, v['ms'], v['n'], v['max']))
    # per-slow-frame subsystem snapshot is not stored; report slow positions instead
    if d.get('slow'):
        print('SLOW >120ms:', json.dumps(d['slow'][:10]))
    print('== stut done')

sc = {'run': run}
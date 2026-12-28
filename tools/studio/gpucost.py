"""gpucost.py - how much work the game hands to the graphics card, per second of play.
  SIZE=1920,1080 DPR=1 python3 tools/studio/play.py tools/studio/gpucost.py
Env: DPR (device pixel ratio), Q (auto|low|med|high; empty = first visit), HZS (fake screen rates, default 60,144),
     PLACES (comma list, default all), SHOTS=0 to skip screenshots, MS=0 to skip the software-render timing.

There is no GPU on the test machines, so this is a PROXY, not a frame rate or a temperature:
  px     pixels written per rendered frame. Full-screen passes and the shadow map count their viewport; scene passes
         count viewport x measured overdraw (the scene is redrawn with a flat additive material, same depth test and order).
         Early exits are honoured: ambient occlusion skips sky pixels, SMAA only searches on edges (taken as 10 % of
         the screen), and effects whose strength uniform is 0 (speed blur, god rays, flare) cost nothing.
  fetch  px x texture reads per pixel. Full-screen passes: reads in the shader source, loops unrolled. Scene passes:
         a fixed model (SCENE_FETCH below), so treat it as an estimate.
  calls / tris  counted at the WebGL entry points, all passes, averaged over FRAMES frames (shadow and mirror
         passes do not run in every frame).
  rate   frames really rendered when the real loop is fed a fake 60 / 144 Hz clock.
Per second = per frame x rate. `ms` is SwiftShader time per frame: a second, independent view of the fill cost."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

SEED = ('(()=>{try{localStorage.clear();%s}catch(e){}let a=42;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);'
        't=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};})();')
# name: x, z, yaw, time of day (0 sunrise .25 noon .5 sunset .75 midnight), rain
PLACES = {'street': (None, None, None, .32, 0), 'oldq': (470, -184, 1.57, .32, 0), 'lake': (0, -262, 0, .32, 0),
          'night': (470, -184, 1.57, .75, 0), 'dusk': (0, -262, 0, .485, 0), 'rain': (None, None, None, .32, 1),
          # code111: West Lake shore + Long Bien deck, day and rainy night
          'tay': (-560, -270, 3.14, .32, 0), 'lb': (1160, -160, 1.57, .32, 0),
          'tayrain': (-560, -270, 3.14, .75, 1), 'lbrn': (1160, -160, 1.57, .75, 1),
          'oqrn': (470, -184, 1.57, .75, 1), 'lkrn': (0, -262, 0, .75, 1)}

HOOK = r"""(()=>{
const r=GH.renderer,gl=r.getContext(),C={on:false,tab:{},cur:null};window.__GC=C;
let vp=gl.getParameter(gl.VIEWPORT),fb=null,prog=null;
const oV=gl.viewport.bind(gl);gl.viewport=(x,y,w,h)=>{vp=[x,y,w,h];oV(x,y,w,h)};
const oF=gl.bindFramebuffer.bind(gl);gl.bindFramebuffer=(t,f)=>{if(t!==gl.READ_FRAMEBUFFER)fb=f;oF(t,f)};
const oU=gl.useProgram.bind(gl);gl.useProgram=p=>{prog=p;oU(p)};
const memo=new Map(),OPT=['uSpeed','uRays','uFlare'];
// texture reads in main(), loops unrolled, one level of helper calls; #if branches were resolved by three.js defines
const fetches=p=>{const off=OPT.filter(u=>{const l=gl.getUniformLocation(p,u);return l&&!(gl.getUniform(p,l)>.002)});let mm=memo.get(p);if(!mm)memo.set(p,mm=new Map());const mk=off.join();if(mm.has(mk))return mm.get(mk);let s='';for(const sh of gl.getAttachedShaders(p)||[])if(gl.getShaderParameter(sh,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER)s=gl.getShaderSource(sh);
  const def={};for(const m of s.matchAll(/^\s*#define\s+(\w+)\s+(\d+)\s*$/gm))def[m[1]]=+m[2];
  // resolve #if / #ifdef with the numeric defines
  const have=new Set([...s.matchAll(/^\s*#define\s+(\w+)/gm)].map(m=>m[1])),out=[],st=[];
  for(const l of s.replace(/\/\/.*$/gm,'').split('\n')){let m;
    const ev=e=>{try{return !!Function('return ('+e.replace(/defined\s*\(?\s*(\w+)\s*\)?/g,(q,a)=>have.has(a)?1:0).replace(/[A-Za-z_]\w*/g,a=>def[a]||0)+')')()}catch(e){return false}};
    if(m=l.match(/^\s*#ifdef\s+(\w+)/)){const v=have.has(m[1]);st.push([v,v])}
    else if(m=l.match(/^\s*#ifndef\s+(\w+)/)){const v=!have.has(m[1]);st.push([v,v])}
    else if(m=l.match(/^\s*#if\s+(.*)/)){const v=ev(m[1]);st.push([v,v])}
    else if(m=l.match(/^\s*#elif\s+(.*)/)){const t=st[st.length-1];const v=!t[1]&&ev(m[1]);t[0]=v;t[1]=t[1]||v}
    else if(/^\s*#else/.test(l)){const t=st[st.length-1];t[0]=!t[1];t[1]=true}
    else if(/^\s*#endif/.test(l))st.pop();
    else if(st.every(t=>t[0]))out.push(l)}
  s=out.join('\n').replace(/const int STEPS = [^;]+;/,()=>'const int STEPS = '+Math.floor((def.SAMPLES+(def.SAMPLES<30?3:5)-1)/(def.SAMPLES<30?3:5))+';').replace(/const int DIRECTIONS = [^;]+;/,()=>'const int DIRECTIONS = '+(def.SAMPLES<30?3:5)+';');
  for(const u of off){const i=s.search(new RegExp('if\\s*\\(\\s*'+u+'\\s*>'));if(i<0)continue;let d=0,a=s.indexOf('{',i),b=a;for(;b<s.length;b++){if(s[b]==='{')d++;else if(s[b]==='}'&&--d===0)break}s=s.slice(0,i)+s.slice(b+1).replace(/^\s*else/,'')}
  const body=(i)=>{let d=0,j=s.indexOf('{',i),k=j;for(;k<s.length;k++){if(s[k]==='{')d++;else if(s[k]==='}'&&--d===0)break}return[j,k]};
  const fn={};for(const m of s.matchAll(/\b(?:void|float|vec[234]|bool|mat3)\s+(\w+)\s*\([^)]*\)\s*\{/g)){const[a,b]=body(m.index);fn[m[1]]=s.slice(a+1,b)}
  const cnt=(t,dep)=>{let n=0,i=0;const re=/\bfor\s*\(([^;]*);([^;]*);[^)]*\)\s*(\{?)|\b(texture|texture2D|textureLod|texture2DLodEXT|texelFetch)\s*\(|\b(\w+)\s*\(/g;let m;
    while(m=re.exec(t)){if(m[2]!==undefined){const lim=m[2].match(/<\s*=?\s*(?:int\s*\()?\s*(\w+)/),st0=+((m[1].match(/=\s*(\d+)/)||[0,0])[1]);
        const N=lim?(isNaN(+lim[1])?(def[lim[1]]||+((s.match(new RegExp('\\b'+lim[1]+'\\s*=\\s*(\\d+)'))||[0,8])[1])):+lim[1])-st0:1;
        let a=re.lastIndex,b;if(m[3]){let d=1;b=a;for(;b<t.length&&d;b++){if(t[b]==='{')d++;else if(t[b]==='}')d--}}else b=t.indexOf(';',a)+1;
        n+=N*cnt(t.slice(a,b),dep);re.lastIndex=b}
      else if(m[4])n++;else if(m[5]&&fn[m[5]]&&dep<6&&m[5]!=='main')n+=cnt(fn[m[5]],dep+1)}
    return n};
  const nn=(s.match(/uniform sampler2D/)?cnt(fn.main||'',0):0),nm=(gl.getShaderSource((gl.getAttachedShaders(p)||[]).find(q=>gl.getShaderParameter(q,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER)).match(/#define SHADER_NAME (\S+)/)||[0,''])[1];
  const cls=/SMAASearch/.test(s)?'smaa-weights':/denoiseSample/.test(s)?'ao-denoise':/cosHorizons/.test(s)?'ao':nm;const v=[nn,cls];mm.set(mk,v);return v};
const sun=()=>GH.weather.sun.shadow.map;
const add=(n,mode,ins)=>{if(!C.on)return;const tri=mode===gl.TRIANGLES?n/3*ins:mode===gl.TRIANGLE_STRIP?(n-2)*ins:0;const full=tri<=2&&ins===1&&vp[2]*vp[3]>0;
  const f=fetches(prog);let k;const sm=sun();
  if(sm&&fb&&r.properties.get(sm).__webglFramebuffer===fb)k='shadow';else if(n<=6&&ins===1&&C.quad)k='fs';else k=C.mirror?'mirror':'scene';
  const smp=fb===null?gl.getContextAttributes().antialias?4:1:C.samples;
  const key=k==='fs'?'fs:'+f[1]+':'+vp[2]+'x'+vp[3]:k;const t=C.tab[key]||(C.tab[key]={k,calls:0,tris:0,vp:vp[2]*vp[3],px:0,fetch:0,cls:k==='fs'?f[1]:'',smp});
  t.calls++;t.tris+=tri;if(k==='fs'){t.px+=vp[2]*vp[3];t.fetch+=vp[2]*vp[3]*f[0]}};
for(const[n,a]of[['drawArrays',m=>add(m[2],m[0],1)],['drawElements',m=>add(m[1],m[0],1)],['drawArraysInstanced',m=>add(m[2],m[0],m[3])],['drawElementsInstanced',m=>add(m[1],m[0],m[4])]]){const o=gl[n].bind(gl);gl[n]=function(...x){a(x);return o(...x)}}
// full-screen passes always use a camera of their own; the lake mirror is a nested scene render
C.samples=1;const oR=r.render;r.render=function(s,cam){const q=C.quad,m=C.mirror,sc=s===GH.scene;C.quad=!sc;C.mirror=sc&&cam!==GH.camera;const rt=r.getRenderTarget();C.samples=rt&&rt.samples||1;
  if(C.on&&sc){const k=C.mirror?'nmirror':'nscene';C[k]=(C[k]||0)+1}
  try{return oR.call(this,s,cam)}finally{C.quad=q;C.mirror=m}};
const oC=gl.clear.bind(gl);gl.clear=m=>{const sm=sun();if(C.on&&sm&&fb&&r.properties.get(sm).__webglFramebuffer===fb)C.nshadow++;oC(m)};
C.reset=()=>{C.tab={};C.nscene=C.nmirror=C.nshadow=0};
})()"""

# average number of times each screen pixel is shaded by the main scene pass
OVER = r"""(async()=>{const T=await import('./assets/three/build/three.module.js');const r=GH.renderer,w=480,h=270;
const rt=new T.WebGLRenderTarget(w,h,{type:T.FloatType});const s=GH.scene,ob=[];
const m=new T.MeshBasicMaterial({color:0xffffff,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,fog:false,toneMapped:false,transparent:false});
const mt=new T.MeshBasicMaterial({color:0xffffff,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,fog:false,toneMapped:false,depthWrite:false});
const seen=[];s.traverse(o=>{if((o.isMesh)&&o.material){const nw=Array.isArray(o.material)?false:!o.material.depthWrite;seen.push([o,o.material]);
  const base=nw?mt:m;const k=o.material.side===2?'2':'';if(k){base['d']=base['d']||Object.assign(base.clone(),{side:2});o.material=base['d']}else if(o.material.side===1){base['b']=base['b']||Object.assign(base.clone(),{side:1});o.material=base['b']}else o.material=base}
  else if(o.isPoints||o.isLine||o.isSprite){if(o.visible){ob.push(o);o.visible=false}}});
const water=[];s.traverse(o=>{if(o.isMesh&&o.onBeforeRender&&o.onBeforeRender.length>=3){water.push([o,o.onBeforeRender]);o.onBeforeRender=()=>{}}});
const bg=s.background;s.background=null;const cc=new T.Color();r.getClearColor(cc);const ca=r.getClearAlpha();r.setClearColor(0,0);
const shot=()=>{r.setRenderTarget(rt);r.clear();r.render(s,GH.camera);const b=new Float32Array(w*h*4);r.readRenderTargetPixels(rt,0,0,w,h,b);r.setRenderTarget(null);return b};const b=shot(),sk=GH.weather.sky;sk.visible=false;const b2=shot();sk.visible=true;
for(const[o,q]of seen)o.material=q;for(const o of ob)o.visible=true;for(const[o,f]of water)o.onBeforeRender=f;s.background=bg;r.setClearColor(cc,ca);rt.dispose();
let t=0,e=0;for(let i=0;i<b.length;i+=4){t+=b[i];if(b2[i]<.5)e++}return [t/(w*h),e/(w*h)]})()"""

# Texture reads per shaded scene pixel (model): material maps 2 + image-based light 3 + shadow map.
# three's PCFSoft filter reads the shadow map 16 times. With the early-out filter of src/main.js a pixel reads 5,
# and 21 on a shadow edge; edges measured 1-3 % of the screen, so 6 is on the safe side.
SCENE_FETCH = ("(5 + (GH.weather.sun.castShadow ? (GH.renderer.info.programs.some(p => (GH.renderer.getContext().getShaderSource(p.fragmentShader) || '')"
               ".includes('float probe = texture2DCompare')) ? 6 : 16) : 0))")
FRAMES = 12

async def rate(g, hz, mode):
    """frames that reach the GPU per second when the browser ticks at hz; the clock is fake, the loop is the real one"""
    return await g.js("""(()=>{const hz=%d,r=GH.renderer,p=GH.post,oR=r.render,oP=p&&p.render,on=performance.now;let n=0,busy=0,t=on()+5000;
      const q=[];const raf=window.requestAnimationFrame;window.requestAnimationFrame=f=>{q.push(f);return q.length};
      const run0=window.__run;window.__run=true;performance.now=()=>t;
      r.render=()=>{if(!busy)n++};if(p)p.render=()=>{n++};
      const paused=GH.state.paused;if(%d)GH.state.paused=true;
      const go=k=>{for(let i=0;i<k;i++){t+=1000/hz;const l=q.splice(0);for(const f of l)f(t)}};
      q.push(window.__loop||window.__frame);go(hz);n=0;go(hz*3);const v=n/3;
      GH.state.paused=paused;r.render=oR;if(p)p.render=oP;performance.now=on;window.__run=run0;window.requestAnimationFrame=raf;return v})()""" % (hz, 1 if mode == 'paused' else 0))

async def run(g):
    q, dpr = os.environ.get('Q', 'auto'), float(os.environ.get('DPR', '1'))
    w, h = [int(x) for x in os.environ.get('SIZE', '1280,800').split(',')]
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=dpr, mobile=False)
    await g.send('Page.addScriptToEvaluateOnNewDocument', source=SEED % ("localStorage.setItem('hanoi36_gfx','%s')" % q if q else ''))
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart(); while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)}")
    await g.until('!!GH.scene.environment', 30)
    # every ground texture must have landed, or before/after pictures compare a loading state
    await g.until("(()=>{let n=0;GH.city.group.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial&&o.material.map&&o.material.map.image)n++});const k=window.__txn||[];k.push(n);window.__txn=k;const l=k.length;return l>10&&k[l-1]===k[l-7]&&!!GH.city.roadMat.map})()", 60)
    await g.js(HOOK)
    # steady clock, 1/60 s per rendered frame: the software renderer must not trip the game's slow-machine ladder
    await g.js("(()=>{const on=performance.now.bind(performance);window.__realNow=on;let t=on();performance.now=()=>t;const R=window.__render;window.__render=()=>{t+=1000/60;R()}})()")
    hzs = [int(x) for x in os.environ.get('HZS', '60,144').split(',')]
    rates = {}
    for hz in hzs:
        for mode in ('play', 'paused'): rates['%s@%d' % (mode, hz)] = await rate(g, hz, mode)
    print('RATE', json.dumps(rates), flush=True)
    out = {'dpr': dpr, 'q': q or 'default', 'rates': rates, 'views': {}}
    want = [p for p in os.environ.get('PLACES', ','.join(PLACES)).split(',') if p]
    for name in want:
        x, z, yaw, day, wet = PLACES[name]
        pos = 'const p=GH.city.pois.start;GH.player.teleport(p.x,p.z,p.heading);' if x is None else 'GH.player.teleport(%f,%f,%f);GH.player.camera.yaw=%f;' % (x, z, yaw, yaw)
        await g.js("(()=>{GH.state.dayT=%f;%sGH.player.camera.snap=true;%s for(let i=0;i<%d;i++)__step(1/60);GH.player.camera.snap=true;})()" % (
            day, pos, 'GH.weather.forceRain(60);' if wet else '', 240 if wet else 60))
        if name in ('night', 'dusk'):   # the evening light files are fetched on demand
            await g.js("GH.addons.find(a=>a.id==='gfx').loadAll()"); await g.until("GH.addons.find(a=>a.id==='gfx').envReady", 60)
        await g.js("(()=>{for(let i=0;i<4;i++){__step(1/60);__render()}for(let i=0;i<120;i++)GH.addons.find(a=>a.id==='gfx').frame(1/30);})()")
        if os.environ.get('SHOTS', '1') == '1':
            await g.js('__render()'); await asyncio.sleep(.4); await g.shot('%s_%s_dpr%g' % (name, q or 'default', dpr))
        over = await g.js(OVER)
        r = await g.js("""(async()=>{const C=__GC;C.reset();C.on=true;for(let i=0;i<%d;i++){__step(1/60);__render();}C.on=false;
          const sh=GH.weather.sun.shadow;return JSON.stringify({tab:C.tab,ns:C.nscene,nm:C.nmirror,nsh:C.nshadow,sf:%s,pr:GH.renderer.getPixelRatio()})})()""" % (FRAMES, SCENE_FETCH))
        ms = None
        if os.environ.get('MS', '1') == '1':
            ms = await g.js("""(()=>{const gl=GH.renderer.getContext(),b=new Uint8Array(4);const fin=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b)};
              __render();fin();GH.renderer.resetState();const t=__realNow();for(let i=0;i<4;i++){__render();fin();GH.renderer.resetState()}return (__realNow()-t)/4})()""")
        if str(r).startswith('JSERR') or not isinstance(over, list): print('FAIL', name, r, over); continue
        over, sky = over
        r = json.loads(r); px = fe = calls = tris = 0; rows = []
        for k, t in sorted(r['tab'].items()):
            if t['k'] == 'fs':
                cut = {'ao': 1 - sky, 'ao-denoise': 1 - sky, 'smaa-weights': .1}.get(t['cls'], 1); p, f = t['px'], t['fetch'] * cut
            elif t['k'] == 'scene': p = t['vp'] * over * r['ns']; f = p * r['sf']
            elif t['k'] == 'mirror': p = t['vp'] * over * r['nm']; f = p * r['sf']
            else: p, f = t['vp'] * r['nsh'], 0      # shadow map: its whole area per refresh
            t['px'], t['fetch'] = p / FRAMES, f / FRAMES
            t['calls'] /= FRAMES; t['tris'] /= FRAMES
            rows.append((k, t)); px += t['px']; fe += t['fetch']; calls += t['calls']; tris += t['tris']
        v = {'over': round(over, 2), 'px': px / 1e6, 'fetch': fe / 1e6, 'calls': calls, 'tris': tris / 1e6, 'ms': ms, 'pr': r['pr'],
             'aa': max([t['smp'] for _, t in rows] or [1])}
        out['views'][name] = v
        print('VIEW %-7s pr %.2f overdraw %.2f | per frame: %6.1f Mpx %7.1f Mfetch %4.0f calls %5.2f Mtri | software render %s ms' % (
            name, v['pr'], over, v['px'], v['fetch'], calls, v['tris'], '-' if ms is None else round(ms)), flush=True)
        if name == want[0] or os.environ.get('PASSES'):
            for k, t in sorted(rows, key=lambda a: -a[1]['fetch']):
                print('    %-44s %6.2f Mpx %7.1f Mfetch %5.1f calls %6.0fk tri  %dx' % (k[:44], t['px'] / 1e6, t['fetch'] / 1e6, t['calls'], t['tris'] / 1e3, t['smp']))
    for m, rt in rates.items():
        for name, v in out['views'].items():
            print('PERSEC %-10s %-7s %5.0f fps  %7.0f Mpx/s %8.0f Mfetch/s %7.0f calls/s %6.1f Mtri/s' % (m, name, rt, v['px'] * rt, v['fetch'] * rt, v['calls'] * rt, v['tris'] * rt))
    print('JSON', json.dumps(out))

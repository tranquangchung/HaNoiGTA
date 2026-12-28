"""gpu_test.py - the "cool machine" rules: frame pacing, still pictures while paused, quality switching, auto tuner.
  SIZE=1280,720 python3 tools/studio/play.py tools/studio/gpu_test.py
The browser loop runs on a fake clock and drawing is counted, not timed, so a slow test machine changes nothing."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *
N = [0, 0]
def ck(name, ok, got=''):
    N[0] += 1; N[1] += bool(ok); print('PASS' if ok else 'FAIL', name, got, flush=True)

FAKE = r"""(()=>{const F=window.FK={t:performance.now()+1000,q:[],n:0,at:[]};performance.now=()=>F.t;window.__run=true;
 window.requestAnimationFrame=f=>{F.q.push(f);return F.q.length};
 F.stub=on=>{const r=GH.renderer,p=GH.post;if(on){F.r=r.render;F.p=p.render;const c=()=>{F.n++;F.at.push(F.t)};r.render=c;p.render=c}else{r.render=F.r;p.render=F.p}};
 F.go=(hz,s,jit)=>{F.n=0;F.at=[];const N=Math.round(hz*s);for(let i=0;i<N;i++){F.t+=1000/hz+(jit?Math.sin(i*2.3)*jit:0);const l=F.q.splice(0);for(const f of l)f(F.t)}return F.n/s};
 F.gaps=()=>{const g=F.at.slice(1).map((v,i)=>v-F.at[i]);return [Math.min(...g),Math.max(...g)]};
 F.q.push(window.__loop);F.stub(true)})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(FAKE)
    J = g.js
    await J("FK.go(60,1)")
    v = await J("FK.go(60,4)"); ck('title card covers the city: 2 pictures a second', v <= 2.5, v)
    await J("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<12&&['card','intro','dialog'].includes(GH.story.debug.info().phase);i++){PILOT.tap('Enter');PILOT.frames(.6)};window.__run=true;GH.state.paused=false")
    for hz, lo, hi in ((60, 60, 60), (75, 75, 75), (120, 60, 60), (144, 72, 72), (165, 55, 55), (240, 60, 60), (40, 40, 40)):
        await J("FK.go(%d,1)" % hz); v = await J("FK.go(%d,2)" % hz); gp = await J("FK.gaps()")
        ck('%d Hz screen: even pace' % hz, lo - 1 <= v <= hi + 1 and gp[1] - gp[0] < 1, '%s fps, gap %.1f..%.1f ms' % (v, gp[0], gp[1]))
    await J("FK.go(144,1,1.5)"); v = await J("FK.go(144,2,1.5)"); ck('144 Hz with jittery ticks', 70 <= v <= 74, v)
    r = json.loads(await J("(()=>{FK.go(144,1);const a=GH.state.t;FK.go(144,2);return JSON.stringify(GH.state.t-a)})()")); ck('game clock keeps real time under the cap', abs(r - 2) < .06, r)
    await J("GH.addons.find(a=>a.id==='perf').setFps(30);FK.go(144,1)"); v = await J("FK.go(144,2)"); ck('30 fps option at 144 Hz', 27 <= v <= 31, v)
    v = await J("FK.go(60,1);FK.go(60,2)"); ck('30 fps option at 60 Hz', 29 <= v <= 31, v)
    ck('30 fps is saved', await J("localStorage.getItem('hanoi36_fps')") == '30')
    await J("GH.addons.find(a=>a.id==='perf').setFps(0);FK.go(144,1)"); v = await J("FK.go(144,2)"); ck('match-screen option at 144 Hz', v >= 142, v)
    await J("GH.addons.find(a=>a.id==='perf').setFps(60);dispatchEvent(new Event('blur'));FK.go(60,1)"); v = await J("FK.go(60,2)"); ck('window not focused: 20 fps', 18 <= v <= 21, v)
    await J("dispatchEvent(new Event('focus'));FK.go(60,1)"); v = await J("FK.go(60,2)"); ck('focus again: full rate', v >= 59, v)
    await J("GH.state.paused=true;FK.go(60,2)"); v = await J("FK.go(60,4)"); ck('paused: at most 2 pictures a second', v <= 2.5, v)
    v = await J("FK.go(60,.05);FK.n=0;dispatchEvent(new Event('resize'));FK.go(60,.05)*.05"); ck('paused + resize: redrawn at once', v >= 1, v)
    await J("FK.go(60,1)"); v = await J("dispatchEvent(new Event('pointerdown'));FK.go(60,.4)*.4"); ck('paused + click: pictures follow the menu', v >= 8, v)
    await J("FK.go(60,1);GH.freeCam={p:[0,5,0],l:[1,5,0]}"); v = await J("(()=>{let n=0;for(let i=0;i<30;i++){GH.freeCam.p[0]=i;n+=FK.go(60,1/60)/60}GH.freeCam=null;return n})()"); ck('paused + moving camera (cutscene): keeps drawing', v >= 13, v)
    v = await J("GH.state.paused=false;FK.go(60,.05)*.05"); ck('resume: redrawn at once', v >= 1, v)
    # ---- auto tuner with made-up GPU timings
    P = "GH.addons.find(a=>a.id==='perf')"
    await J("GH.gpuTimer=null;%s.setQuality('auto');FK.go(60,1)" % P)
    top = await J(P + ".pixelRatio")
    feed = lambda ms, s: "(()=>{const P=%s;for(let i=0;i<%d;i++){P.gpu.ok=true;P.gpu.ms=%s;FK.go(60,1/60)}return JSON.stringify([P.pixelRatio,P.autoLevel])})()" % (P, s * 60, ms)
    r = json.loads(await J(feed(6, 20))); ck('auto: 6 ms of 16.7 is fine, nothing changes', r == [top, 0], r)
    r = json.loads(await J(feed(12, 4))); ck('auto: 60 fps but GPU busy 12 ms: steps down', r[0] < top, r)
    r = json.loads(await J(feed(12, 25))); ck('auto: still hot: ladder reaches the bottom (real Low)', r[0] <= .62 and r[1] == 5, r)
    r = json.loads(await J(feed(2, 200))); ck('auto: cool again: climbs back', r[1] == 0 and r[0] > .62, r)
    # ---- presets really draw, no GL error, and the idle chain gives its memory back
    await J("FK.stub(false);window.__run=false")
    for q in ('high', 'auto', 'low', 'med', 'high', 'auto'):
        r = json.loads(await J("""(()=>{const P=%s,r=GH.renderer,gl=r.getContext();P.setQuality('%s');while(gl.getError());for(let i=0;i<3;i++){__step(1/60);__render()}const e=gl.getError();
          __render();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(4*64);let s=0;gl.bindFramebuffer(gl.FRAMEBUFFER,null);for(let k=1;k<5;k++){gl.readPixels(w*k/5|0,h/2|0,8,8,gl.RGBA,gl.UNSIGNED_BYTE,b);for(let i=0;i<b.length;i+=4)s+=b[i]+b[i+1]+b[i+2]}
          r.resetState();return JSON.stringify({e,s,pr:r.getPixelRatio(),mode:GH.post.enabled?GH.post.mode:'off',sh:GH.weather.sun.castShadow?GH.weather.sun.shadow.mapSize.x:0,tex:r.info.memory.textures})})()""" % (P, q)))
        want = {'high': ('full', 4096), 'auto': ('lean', 2048), 'med': ('lean', 2048), 'low': ('off', 0)}[q]
        ck('preset ' + q, r['e'] == 0 and r['s'] > 500 and (r['mode'], r['sh']) == want, r)
    # ---- settings panel
    r = json.loads(await J("(()=>{const S=GH.addons.find(a=>a.id==='settings');S.open();const o=[...document.querySelectorAll('#st-p button')].map(b=>b.textContent);document.querySelector('#st-fps [data-fps=\"30\"]').click();const f=%s.fps;document.querySelector('#st-p [data-q=high]').click();const q=localStorage.getItem('hanoi36_gfx');S.close();return JSON.stringify({o,f,q})})()" % P))
    ck('settings: Vietnamese labels, choices applied and saved', 'Tự động (mát máy)' in r['o'] and r['f'] == 30 and r['q'] == 'high', r['o'][:7])
    await g.send('Page.navigate', url=os.environ['GAME']); await asyncio.sleep(1); await g.until('window.ready===true', 90)
    r = await J("[%s.quality,%s.fps,GH.post.mode].join()" % (P, P)); ck('saved choices survive a reload', r == 'high,30,full', r)
    ck('no exceptions', not [l for l in g.logs if l.startswith('EXC')], g.logs[:2])
    print('== gpu: %d/%d %s' % (N[1], N[0], 'PASS' if N[0] == N[1] else 'FAIL'))

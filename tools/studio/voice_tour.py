"""voice_tour.py — play through story missions and record every TTS event.
Hooks GH.voice.say/prepare/stop, the Audio constructor (playing/ended/pause/
error + latency + cut %), hud.toast and talkLog.add (lines shown WITHOUT voice).
For each mission in this chunk: giver talk (real KeyQ) -> fail talk (debug.fail)
-> success talk (debug.complete). Part 0 also captures the prison intro; the
last part captures the ending. No driving: the player is teleported next to the
giver, so mid-mission lines are NOT covered (see BAO_CAO).
Run: VM_PART=0/5 OUT=... python3 tools/studio/play.py tools/studio/voice_tour.py
Env: VM_PART=i/n (default 0/1), PACE=s per line (default 0.55), WAITAU=1 waits
for the voice to finish before Enter (normal reading pace)."""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.environ.get('OUT', '.')
PART = os.environ.get('VM_PART', '0/1')
PACE = float(os.environ.get('PACE', '0.55'))
WAITAU = os.environ.get('WAITAU', '0') == '1'

HOOKS = r"""
window.__VM='boot'; window.__V=[]; window.__AU=[]; window.__AUA=[]; window.__TO=[];
(()=>{
 window.__vid=(sp,vi)=>{const s=(sp||'')+'|'+(vi||'');let h=0x811c9dc5;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h=Math.imul(h^(c&255),0x01000193)>>>0;h=Math.imul(h^(c>>8),0x01000193)>>>0;}return h.toString(16).padStart(8,'0');};
 window.__AUbusy=()=>window.__AU.concat(window.__AUA).some(r=>r.cur||(r.play<0&&performance.now()-r.t0<6000));
 const OA=window.Audio;
 window.Audio=function(u){const a=new OA(u);u=String(u);
  if(u.indexOf('assets/voice')>=0){const rec={u:u,m:window.__VM,id:(u.split('/').pop()||'').replace('.mp3',''),t0:Math.round(performance.now()),play:-1,end:-1,err:0,cut:null,cur:0};
   window.__AU.push(rec); window.__AUA.push(rec);
   a.addEventListener('playing',()=>{const t=Math.round(performance.now());rec.n=(rec.n||0)+1;rec.lp=t;if(rec.play<0)rec.play=t;rec.cut=null;rec.cur=1;});
   a.addEventListener('ended',()=>{rec.end=Math.round(performance.now());rec.cur=0;});
   a.addEventListener('pause',()=>{rec.cur=0;if(rec.end<0&&!rec.cut)rec.cut={t:Math.round(performance.now()),ct:+a.currentTime.toFixed(2),d:+(a.duration||0).toFixed(2)};});
   a.addEventListener('error',()=>{rec.err=1;rec.cur=0;});}
  return a;};
 window.Audio.prototype=OA.prototype;
 const V=GH.voice,osay=V.say,ostop=V.stop,opre=V.prepare;
 V.say=function(sp,vi){const t=performance.now(),id=window.__vid(sp,vi),n0=window.__AU.length;
  const r=osay.call(V,sp,vi);let au=null;
  for(let i=window.__AU.length-1;i>=n0;i--)if(window.__AU[i].id===id){au=i;break;}
  window.__V.push({k:'say',m:window.__VM,sp:sp||'',vi:vi||'',id:id,has:!!V.has(sp,vi),ret:!!r,t:Math.round(t),au:au});
  return r;};
 V.stop=function(){window.__V.push({k:'stop',m:window.__VM,t:Math.round(performance.now())});return ostop.call(V);};
 V.prepare=function(sp,vi){window.__V.push({k:'prep',m:window.__VM,sp:sp||'',vi:vi||'',id:window.__vid(sp,vi)});return opre.call(V,sp,vi);};
 if(GH.hud&&GH.hud.toast){const ot=GH.hud.toast;GH.hud.toast=function(vi){try{window.__TO.push({m:window.__VM,vi:String(vi==null?'':vi).slice(0,240),t:Math.round(performance.now())});}catch(e){}return ot.apply(this,arguments);};}
 if(GH.talkLog){const oa=GH.talkLog.add;GH.talkLog.add=function(sp,vi){try{window.__V.push({k:'shown',m:window.__VM,sp:sp||'',vi:String(vi==null?'':vi),t:Math.round(performance.now())});}catch(e){}return oa.apply(this,arguments);};}
})();
"""

TELE = r"""
(()=>{const q=GH.story.debug.info();if(!q.giverPos)return 'nogiver';
const R=GH.city.roads,C=GH.city.colliders,g=q.giverPos;
const cand=R.nodes.filter(n=>{const d=Math.hypot(n.x-g.x,n.z-g.z);return d>3&&d<16});
const clean=cand.filter(n=>!(C.query(n.x,n.z,1.5)||[]).length);
const pool=clean.length?clean:cand;if(!pool.length)return 'nonode';
pool.sort((a,b)=>Math.hypot(a.x-g.x,a.z-g.z)-Math.hypot(b.x-g.x,b.z-g.z));
const n=pool[0];
const P=GH.player.state;
if(!P.onFoot){PILOT.tap('KeyE');for(let i=0;i<20;i++)__step(1/60);}
GH.player.teleport(n.x,n.z,0);
const v=P.vehicle;
if(v){v.state.x=n.x;v.state.z=n.z;v.state.speed=0;v.state.vx=v.state.vz=0;}
for(let i=0;i<40;i++)__step(1/60);
return GH.story.debug.info().nearGiver?'near':'far';})()
"""

async def drain(g, maxs=30, waitau=False):
    """Enter through an open talk/phay UI until it closes. Returns lines seen."""
    t0 = time.time()
    while time.time() - t0 < maxs:
        u = json.loads(await g.js("JSON.stringify(PILOT.ui())") or '{}')
        if u.get('phay'):
            await g.js("PILOT.frames(0.4);PILOT.tap('Enter')"); await asyncio.sleep(0.25); continue
        d = u.get('dlg')
        ph = await g.js("GH.story.debug.info().phase")
        if not d:
            if ph in ('talk', 'card'):
                await g.js("PILOT.frames(0.3);PILOT.tap('Enter')"); await asyncio.sleep(0.2); continue
            return
        if d.get('ch'):
            await g.js("PILOT.tap('Digit1')"); await asyncio.sleep(0.3); continue
        if waitau:
            for _ in range(40):
                if not await g.js("window.__AUbusy()"): break
                await asyncio.sleep(0.1)
            await asyncio.sleep(0.15)
        await g.js("PILOT.frames(0.2);PILOT.tap('Enter')"); await asyncio.sleep(0.07)
        await g.js("PILOT.tap('Enter')"); await asyncio.sleep(PACE)

async def run(g):
    await patched(g, os.environ['GAME'])
    i, n = (int(x) for x in PART.split('/'))
    await g.js(HOOKS)
    # trusted CDP keypress: unlocks the autoplay policy so mp3s actually play
    await g.key('KeyQ'); await asyncio.sleep(0.2)
    if i == 0: await g.js("window.__VM='INTRO'")
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(0.3)
    intro = []
    if await g.js("GH.story.debug.info().phase") == 'intro':
        if i == 0:
            await drain(g, 60, waitau=True)
            intro = await g.js("JSON.stringify({V:window.__V,AU:window.__AU,TO:window.__TO})")
            intro = json.loads(intro) if intro else {'V': [], 'AU': [], 'TO': []}
        else:
            await g.js("for(let i=0;i<300&&GH.story.debug.info().phase==='intro';i++){PILOT.tap('Enter');__step(1/60)}")
            await g.js("window.__V=[];window.__AU=[];window.__TO=[]")
    ALL = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"))
    lo, hi = round(i * len(ALL) / n), round((i + 1) * len(ALL) / n)
    mine = ALL[lo:hi]
    res = {'part': PART, 'missions': [], 'intro': intro}
    for j, mid in enumerate(mine):
        prev = ALL[:lo + j]
        t0 = time.time()
        await g.js("GH.player.state.money=500000;GH.story.debug.load({introSeen:true,done:%s});void 0" % json.dumps(prev))
        await g.js("for(let k=0;k<400&&GH.story.debug.info().phase!=='idle';k++){if(k%10===9)PILOT.tap('Enter');__step(1/60)}")
        info = json.loads(await g.js("JSON.stringify(GH.story.debug.info())"))
        await g.js("window.__VM=%s" % json.dumps(mid))
        rec = {'id': mid, 'giver': info.get('giver'), 'talk': None, 'fail': None, 'win': None, 'skipped': None}
        if info.get('giver') == mid and info.get('giverPos'):
            tel = await g.js(TELE)
            if tel == 'near':
                await g.js("PILOT.tap('KeyQ')"); await asyncio.sleep(0.4)
                await drain(g, 40, waitau=WAITAU)
                rec['talk'] = True
            else:
                rec['skipped'] = 'tele:' + str(tel)
        else:
            rec['skipped'] = 'giver:' + str(info.get('giver'))
        # fail talk
        await g.js("window.__VM=%s+'_F';GH.story.debug.start(%s);void 0" % (json.dumps(mid), json.dumps(mid)))
        await asyncio.sleep(0.3)
        await g.js("window.__VM=%s+'_F';GH.story.debug.fail();void 0" % json.dumps(mid))
        await drain(g, 25, waitau=WAITAU)
        rec['fail'] = True
        # success talk
        await g.js("window.__VM=%s+'_W';GH.story.debug.complete(%s);void 0" % (json.dumps(mid), json.dumps(mid)))
        await drain(g, 40, waitau=WAITAU)
        rec['win'] = True
        rec['secs'] = round(time.time() - t0, 1)
        res['missions'].append(rec)
        print(mid, rec, flush=True)
    # ending: last part, after the final mission the ending cinematic may run
    if hi == len(ALL):
        await g.js("window.__VM='ENDING'")
        for _ in range(80):
            act = await g.js("!!(window.GH.storyEnding&&GH.storyEnding.debug&&GH.storyEnding.debug.info&&GH.storyEnding.debug.info().active)")
            if not act: break
            await g.js("PILOT.tap('Enter')"); await asyncio.sleep(0.3)
        res['ending'] = json.loads(await g.js("JSON.stringify(GH.storyEnding&&GH.storyEnding.debug?GH.storyEnding.debug.info():null)") or 'null')
    res['V'] = json.loads(await g.js("JSON.stringify(window.__V)") or '[]')
    res['AU'] = json.loads(await g.js("JSON.stringify(window.__AU)") or '[]')
    res['TO'] = json.loads(await g.js("JSON.stringify(window.__TO)") or '[]')
    p = os.path.join(OUT, 'voice_tour_%s.json' % PART.replace('/', '_'))
    json.dump(res, open(p, 'w'), ensure_ascii=False)
    says = [v for v in res['V'] if v['k'] == 'say']
    print('PART', PART, 'missions', len(res['missions']), 'says', len(says),
          'voiced', sum(1 for v in says if v['has']), '->', p, flush=True)
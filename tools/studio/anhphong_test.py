# ch8m40 'Một ngày làm anh Phong' — restore test: win / lose / replay / abandon / faint / reload.
# The dream is fast-forwarded with __step + synthetic Space through the type's own key
# handler (full real-key win/lose lives in mission.py runs — see BAO_CAO.md). Every exit
# path must restore: clockRate=1, freeCam=null, key listeners gone, player back at pX/pZ/pH.
# Chạy: OUT=../out/at timeout 90 python3 -u tools/studio/play.py tools/studio/anhphong_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__T={
    steps(sec,h){h=h||1/60;const n=Math.max(1,Math.round(sec/h));for(let i=0;i<n;i++)__step(h)},
    info(){return GH.story.debug.info()},
    startM(id){return GH.story.debug.start(id)},
    kill(){GH.player.state.health=0;this.steps(.1)},
    pos(){const s=GH.player.state;return [+s.x.toFixed(2),+s.z.toFixed(2),+(s.heading||0).toFixed(3)]},
  };
  return 'ok';})()"""

# capture the live st/def/K on every tick + record K.hoso calls
HOOK = """(()=>{const TY=window.__HN_STORY__.TYPES.tro_anhphong,ot=TY.tick;
  TY.tick=function(h,st,def,K){window.__ap={st,def,K};
    if(!window.__hosoPatched){window.__hosoPatched=1;window.__hoso=[];const oh=K.hoso;
      K.hoso=function(){window.__hoso.push([].slice.call(arguments).map(String));return oh.apply(K,arguments)};}
    return ot.apply(TY,arguments)};return 1})()"""

SNAP = ("(()=>{const s=GH.player.state,f=GH.freeCam;return JSON.stringify({clock:(GH.state.clockRate===undefined?1:GH.state.clockRate),"
        "free:!!f,fk:f?Object.keys(f).join('|')+(f.goat?'/goat':'')+(f.menu?'/menu':'')+(f.p?'@'+f.p.map(v=>+v.toFixed(1)):''):'', "
        "onDown:!!(window.__ap&&window.__ap.st.onDown),isActive:!!GH.story.isActive(),"
        "phase:GH.story.debug.info().phase,x:+s.x.toFixed(2),z:+s.z.toFixed(2),h:+(s.heading||0).toFixed(3)})})()")

# win: caught=4 jump -> one real catch (5) triggers the envelope -> Digit2 -> jump to 8 -> 2 more -> finale
WIN1 = """(()=>{
  const TY=window.__HN_STORY__.TYPES.tro_anhphong;let g=0,j1=0,j2=0;
  while(g++<9000){
    let a=window.__ap;
    if(!a){ // tick hasn't run yet: the dream-opening talk pauses the mission
      if(GH.story.debug.info().phase==='talk'){GH.story.key({code:'Enter',repeat:false,target:document.body});__step(1/60);continue;}
      return JSON.stringify({err:'no __ap'});}
    const st=a.st,def=a.def,KK=a.K;
    if(st.over)break;
    const ph=GH.story.debug.info().phase;
    if(ph==='talk'){const e=(c)=>GH.story.key({code:c,repeat:false,target:document.body});
      if(st.stage==='env'){e('Digit2');e('Enter');}else e('Enter');__step(1/60);continue;}
    if(ph==='post'||ph==='idle')break;
    if(st.stage==='play'||st.stage==='chase'){
      if(!j1&&st.stage==='play'){st.caught=4;j1=1;}
      if(!j2&&st.envDone&&st.caught===5){st.caught=8;j2=1;}
      let tgt=null,bd=1e9;
      for(const b of st.bikes){
        if(b.caught)continue;
        const ok=st.stage==='chase'?b.kind==='cargo':(b.state==='run'&&b.viol);
        if(!ok)continue;
        const p=b.g.position,d=Math.hypot(p.x-st.j.x,p.z-st.j.z);
        if(d<=50&&d<bd){bd=d;tgt=b;}}
      if(tgt){const p=tgt.g.position;
        st.yaw=Math.atan2(p.x-st.j.x,p.z-st.j.z);__step(1/60);
        if(st.aimed===tgt)TY.key({code:'Space',repeat:false,target:document.body},st,def,KK);
      }else __step(1/20);
    }else __step(1/20);
  }
  const st=window.__ap.st;
  return JSON.stringify({g,stage:st.stage,caught:st.caught,trust:st.trust,over:st.over,
    envDone:st.envDone,envelope:st.envelope,phase:GH.story.debug.info().phase});})()"""

# replay win: jump straight to caught=8, no envelope
WIN2 = WIN1.replace("if(!j1&&st.stage==='play'){st.caught=4;j1=1;}",
                    "if(!j1&&st.stage==='play'){st.caught=8;j1=1;}").replace("e('Digit2');e('Enter');","e('Digit1');e('Enter');")

# lose: whistle ONLY compliant riders; trust forced to 1 so one wrong whistle ends it
LOSE = """(()=>{
  const TY=window.__HN_STORY__.TYPES.tro_anhphong;let g=0;
  while(g++<5000){
    let a=window.__ap;
    if(!a){
      if(GH.story.debug.info().phase==='talk'){GH.story.key({code:'Enter',repeat:false,target:document.body});__step(1/60);continue;}
      return JSON.stringify({err:'no __ap'});}
    const st=a.st,def=a.def,KK=a.K;
    if(st.over)break;
    const ph=GH.story.debug.info().phase;
    if(ph==='talk'){GH.story.key({code:'Enter',repeat:false,target:document.body});__step(1/60);continue;}
    if(ph==='post'||ph==='idle')break;
    if(st.stage==='play'){
      let tgt=null,bd=1e9;
      for(const b of st.bikes){
        if(b.caught||b.viol||b.state!=='run')continue;
        const p=b.g.position,d=Math.hypot(p.x-st.j.x,p.z-st.j.z);
        if(d<=50&&d<bd){bd=d;tgt=b;}}
      if(tgt){const p=tgt.g.position;
        st.yaw=Math.atan2(p.x-st.j.x,p.z-st.j.z);__step(1/60);
        if(st.aimed===tgt){st.trust=1;TY.key({code:'Space',repeat:false,target:document.body},st,def,KK);}
      }else __step(1/20);
    }else __step(1/20);
  }
  const st=window.__ap.st;
  return JSON.stringify({g,trust:st.trust,over:st.over,caught:st.caught,phase:GH.story.debug.info().phase});})()"""

DISPATCH = ("(()=>{const st=window.__ap.st,before=st.phys?st.phys.size:-1;"
            "window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowLeft'}));"
            "const after=st.phys?st.phys.size:-1;"
            "window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowLeft'}));"
            "return JSON.stringify({before,after})})()")

ENTER = "(()=>{for(let i=0;i<10;i++){GH.story.key({code:'Enter',repeat:false,target:document.body});__step(1/60)}return 1})()"
DISMISS = "(()=>{for(let i=0;i<8&&GH.story.debug.info().phase==='talk';i++){GH.story.key({code:'Enter',repeat:false,target:document.body});__step(1/60)}return 1})()"

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    v = await g.js(expr)
    if isinstance(v, str) and v.startswith('JSERR'):
        print('JSERR', v[:300], flush=True); return None
    return json.loads(v) if isinstance(v, str) else v

def near(a, b, tol=0.75):
    return a and b and abs(a[0] - b[0]) < tol and abs(a[1] - b[1]) < tol

async def restore(g, tag, pre, pos_too=True):
    r = await js(g, SNAP)
    ck(tag + ': clockRate=1', r and r['clock'] == 1, r)
    ck(tag + ': freeCam cleared', r and not r['free'], r)
    ck(tag + ': key listeners gone', r and not r['onDown'], r)
    ck(tag + ': mission no longer active', r and not r['isActive'], r)
    if pos_too:
        ck(tag + ': player back at pre-mission spot', near((r['x'], r['z']), (pre['x'], pre['z'])), (r, pre))

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP); await g.js(HOOK)
    pre = await js(g, SNAP)                            # x/z/h before any mission
    # ---------- 1. WIN, envelope choice 2 ----------
    await g.js("window.__ap=null;1")
    ck('start ch8m40', (await g.js("GH.story.debug.start('ch8m40')")) is True)
    r = await js(g, WIN1)
    ck('win: 10 caught, trust kept', r and r['caught'] >= 10 and r['trust'] > 0 and r['over'], r)
    ck('win: envelope taken (choice 2)', r and r['envelope'] is True and r['envDone'], r)
    h = await js(g, "JSON.stringify(window.__hoso)")
    ck('win: hoso story entry written', any('phong bì' in (e[0] if e else '') and e[-1] == 'story' for e in (h or [])), h)
    ck('win: mission ended (post/talk)', r and r['phase'] in ('post', 'talk', 'idle'), r)
    await restore(g, 'win', pre)
    await g.js(ENTER)
    # ---------- 2. LOSE: trust hits 0 ----------
    await g.js("window.__ap=null;1")
    ck('lose: restart m40', (await g.js("GH.story.debug.start('ch8m40')")) is True)
    r = await js(g, LOSE)
    ck('lose: trust 0, over', r and r['trust'] <= 0 and r['over'], r)
    await restore(g, 'lose', pre)
    await g.js(ENTER)
    # ---------- 3. REPLAY: second win, straight to the finale ----------
    await g.js("window.__ap=null;1")
    ck('replay: restart m40', (await g.js("GH.story.debug.start('ch8m40')")) is True)
    r = await js(g, WIN2)
    ck('replay: wins again', r and r['caught'] >= 10 and r['over'], r)
    await restore(g, 'replay', pre)
    await g.js(ENTER)
    # ---------- 4. ABANDON mid-game (giveUp = the hud's bỏ-nhiệm-vụ path) ----------
    await g.js("window.__ap=null;1")
    ck('abandon: restart m40', (await g.js("GH.story.debug.start('ch8m40')")) is True)
    await g.js(DISMISS + ";window.__T.steps(1);1")
    d = await js(g,"(()=>{const a=window.__ap,s=GH.player.state;return JSON.stringify({clock:GH.state.clockRate,free:!!GH.freeCam,onDown:!!a.st.onDown,active:!!GH.story.isActive(),atJ:Math.hypot(s.x-a.st.j.x,s.z-a.st.j.z)<0.5})})()")
    ck('abandon: dream live (clock 0, freeCam, listener, pinned at junction)', d and d['clock'] == 0 and d['free'] and d['onDown'] and d['active'] and d['atJ'], d)
    k = await js(g, DISPATCH)
    ck('abandon: ArrowLeft listener feeds phys', k and k['before'] == 0 and k['after'] == 1, k)
    await g.js("GH.story.giveUp();1")
    await restore(g, 'abandon', pre)
    k = await js(g, DISPATCH)
    ck('abandon: no listener after giveUp', k and k['after'] == 0, k)
    await g.js(ENTER)
    # ---------- 5. FAINT mid-game (death -> giveUp -> fail path) ----------
    await g.js("window.__ap=null;1")
    ck('faint: restart m40', (await g.js("GH.story.debug.start('ch8m40')")) is True)
    await g.js(DISMISS + ";window.__T.steps(1);window.__T.kill();window.__T.steps(3.5);1")
    await restore(g, 'faint', pre, pos_too=False)   # death sequence may move the player after end()
    await g.js(ENTER)
    # ---------- 6. PAGE RELOAD mid-dream ----------
    await g.js("window.__ap=null;1")
    ck('reload: restart m40', (await g.js("GH.story.debug.start('ch8m40')")) is True)
    await g.js(DISMISS + ";window.__T.steps(2);1")
    j = await js(g, "(()=>{const a=window.__ap;return JSON.stringify([Math.round(a.st.j.x),Math.round(a.st.j.z)])})()")
    await g.js("window.__preReload=1;1")
    await g.send('Page.reload')
    # the marker only exists on the OLD document: ready===true alone can win the race
    ready = await g.until('window.__preReload===undefined&&window.ready===true', 60)
    ck('reload: page boots again', ready is True, ready)
    r = await js(g, "(()=>{const i=GH.story.debug.info();return JSON.stringify({clock:(GH.state.clockRate===undefined?1:GH.state.clockRate),free:!!GH.freeCam,active:!!GH.story.isActive(),phase:i.phase,cur:i.cur})})()")
    ck('reload: no dream state left', r and r['clock'] != 0 and not r['free'] and not r['active'] and r['phase'] != 'active', (r, j))
    npass = sum(1 for _, ok in R if ok)
    print('== %d/%d PASS' % (npass, len(R)), flush=True)
    if npass != len(R): print('FAILED:', [n for n, ok in R if not ok], flush=True)
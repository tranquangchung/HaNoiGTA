"""pha_luat.py: a player who follows no rule. Every mission is started, then random
real keys, reckless riding, water, rails, stars, night hours and abandoned vehicles
are thrown at it; afterwards the game must still be sane and playable.
Env: K=0..N-1 N=parts SEED. Prints KQ lines; "HONG" = something broke."""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP
KEYS = ['KeyB','KeyE','KeyQ','KeyR','KeyT','KeyM','KeyL','KeyY','KeyU','KeyO','KeyV','KeyC','KeyF','KeyG','KeyH','KeyP','KeyI','KeyJ','KeyK','KeyN','KeyX','KeyZ','Digit1','Digit2','Digit3','Digit9','Enter','Enter','Escape','Space','Tab','Slash','ArrowLeft','ArrowRight','ArrowUp','ArrowUp','ArrowDown']
CHAOS = """((id,seed,KEYS)=>{let r=seed;const R=()=>{r=(r*16807)%2147483647;return r/2147483647};const s=GH.player.state,bad=[];
 const spots=[[505,-240],[196,-146],[0,-20],[-243,-426],[1100,-300],[1415,-136],[613,-304],[-551,-71],[975,-180],[630,-560],[-307,112],[60,60]];
 const chk=w=>{if(!isFinite(s.x+s.y+s.z))bad.push(w+': vi tri NaN');if(!isFinite(s.money)||s.money<0)bad.push(w+': tien '+s.money);if(s.y<-12)bad.push(w+': roi xuong dat y='+s.y.toFixed(1));if(!isFinite(s.health)||s.health<0||s.health>100.01)bad.push(w+': mau '+s.health)};
 const held=[];let last='';
 for(let i=0;i<150;i++){const a=R();
  if(a<.62){const k=KEYS[(R()*KEYS.length)|0];last=k;PILOT.tap(k)}
  else if(a<.8){const k=['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','ShiftLeft'][(R()*5)|0];PILOT.hold(k,1);held.push(k)}
  else if(a<.88){while(held.length)PILOT.hold(held.pop(),0)}
  else if(a<.91){const p=spots[(R()*spots.length)|0];last='nhay toi '+p;if(!(s.vehicle&&s.vehicle.type==='heli'))GH.player.teleport(p[0],p[1],R()*6)}
  else if(a<.93){last='sao';GH.police.setHeat(1+((R()*5)|0))}
  else if(a<.95){GH.state.dayT=R()}
  else if(a<.97){s.fed=R()*100;s.stamina=R()*100}
  else if(a<.985){s.money=(R()*4)|0?s.money:0}
  for(let j=0;j<18;j++)__step(1/60);if(i%3===0)__render();
  chk(last);if(bad.length>3)break}
 while(held.length)PILOT.hold(held.pop(),0);PILOT.relAll&&PILOT.relAll();return JSON.stringify([...new Set(bad)])})"""
AFTER = """(()=>{const s=GH.player.state,st=n=>{for(let i=0;i<n;i++)__step(1/60)},bad=[];GH.police.setHeat(0);
 for(let i=0;i<14;i++){if(!GH.state.paused&&!(GH.hud.shopIsOpen&&GH.hud.shopIsOpen())&&!GH.hud.bigMapOpen)break;for(let q=0;q<4;q++){PILOT.tap('Enter');st(6)}if(GH.state.paused){PILOT.tap('Digit1');st(6)}if(GH.state.paused)PILOT.tap('Escape');st(10);__render()}
 if(GH.state.paused)bad.push('ket o man hinh tam dung '+GH.story.debug.info().phase+' :: '+document.getElementById('st-dlg').innerHTML.slice(0,900)+' :: '+GH.addons.filter(a=>a&&(a.isOpen||a.menuOpen)).map(a=>a.id));
 for(let i=0;i<40&&s.dead;i++){PILOT.tap('Enter');st(60);__render()}if(s.dead)bad.push('chet khong tinh lai');
 return JSON.stringify([bad,s.onFoot,s.vehicle&&s.vehicle.type,GH.story.debug.info().phase])})()"""
MOVE = """(()=>{const s=GH.player.state,st=n=>{for(let i=0;i<n;i++)__step(1/60)};GH.police.setHeat(0);s.health=100;s.stamina=100;s.fed=100;GH.state.dayT=.2;
 if(s.vehicle&&s.vehicle.type!=='heli'){PILOT.tapE?PILOT.tapE():PILOT.tap('KeyE');st(40)}
 GH.player.teleport(505,-300,0);st(60);__render();const x=s.x,z=s.z;PILOT.hold('ArrowUp',1);st(150);PILOT.hold('ArrowUp',0);st(5);const d=Math.hypot(s.x-x,s.z-z);
 return JSON.stringify([+d.toFixed(1),GH.story.debug.info().phase,!!GH.state.paused,s.onFoot,s.vehicle&&s.vehicle.type,(document.getElementById('st-panel')||{innerText:''}).innerText.slice(0,260),[...document.querySelectorAll('div[id]')].filter(e=>e.offsetWidth>150&&e.offsetHeight>60&&getComputedStyle(e).display!=='none').map(e=>e.id).join(),!!s.frozen,!!s.locked,[Math.round(x),Math.round(z)]])})()"""
async def run(g):
    k, n, seed = int(os.environ.get('K', 0)), int(os.environ.get('N', 1)), int(os.environ.get('SEED', 7))
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("window.__run=false;ghStart();for(let i=0;i<40&&GH.story.debug.info().phase==='intro';i++){PILOT.frames(.5);PILOT.tap('Enter')};1")
    ids = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"))
    hong = 0; t0 = time.time(); ran = 0
    only = os.environ.get('ID')
    for i in ([ids.index(only)] if only else sorted(range(k, len(ids), n), reverse=bool(os.environ.get('REV')))):
        if time.time() - t0 > float(os.environ.get('BUDGET', 95)): break
        m = ids[i]; mark = len(g.logs); note = []
        await g.js("GH.story.debug.reset();GH.story.debug.load({introSeen:true,done:%s});for(let i=0;i<20;i++)__step(1/60);GH.story.debug.start('%s');for(let i=0;i<20;i++)__step(1/60);1" % (json.dumps(ids[:i]), m))
        note += json.loads(await g.js(CHAOS + "('%s',%d,%s)" % (m, seed * 1000 + i * 37 + 1, json.dumps(KEYS))))
        a = json.loads(await g.js(AFTER)); note += a[0]
        if a[2] == 'heli': await g.js("GH.story.debug.reset();1")
        mv = json.loads(await g.js(MOVE))
        if mv[0] < 1.5 and mv[4] != 'heli':   # a panel that owns the arrows: Esc must hand them back
            who = await g.js("(()=>{const o=[];for(const a of GH.addons){if(!a||!a.key)continue;const k=a.key;let r=null;try{r=k.call(a,{code:'ArrowUp',key:'ArrowUp',target:document.body,preventDefault(){},stopPropagation(){}})}catch(e){r='loi '+e.message}if(r){o.push(a.id);break}}for(let i=0;i<3;i++){PILOT.tap('Escape');for(let j=0;j<6;j++)__step(1/60);if(GH.state.paused){PILOT.tap('Escape')}}return JSON.stringify([o,(document.activeElement||{}).id||'',GH.addons.filter(a=>a&&(a.isOpen||a.menuOpen)).map(a=>a.id)])})()")
            mv = json.loads(await g.js(MOVE)); print('  mui ten bi giu boi', who, '-> sau Esc di duoc', mv[0], flush=True)
        if mv[0] < 1.5 and mv[4] != 'heli': note.append('khong di duoc sau khi pha: %s %s' % (mv, a))
        ex = [l for l in g.logs[mark:] if l.startswith('EXC') or 'addon off' in l]
        if ex: note.append(ex[0][:220])
        ran += 1; hong += bool(note)
        print('KQ', m, 'HONG ' + ' | '.join(map(str, note))[:900] if note else 'ok', flush=True)
    print('KQ TONG %d nhiem vu, hong %d' % (ran, hong))

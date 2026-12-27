# item 3 proof: during a story mission the free-roam board must yield to the story
# panel (ONE objective panel — at narrow viewports the two physically overlap at
# the bottom edge), tested at 1280x800, 1920x1080 and emulated 390x844, and
# and interrupter toasts must stay silent: help "Mẹo:" feature-ad tips, the trade
# gold thief (night warning + chase-start + snatched), and the pawn expired-ticket
# morning toast. Player-initiated shop toasts (buy/pawn success) are expected in
# BOTH runs and are not asserted on. Assertions describe the DESIRED behaviour, so
# the pre-fix run shows FAILs (bug evidence) and the post-fix run shows all PASS.
# Run: OUT=/tmp/q3 SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q3_toasts.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:200] if extra else ''))
async def J(g, js, tag):
    raw = await g.js(js)
    if not raw or raw[0] not in '{[':
        print(tag, 'RAW', raw); return None
    return json.loads(raw)
# record every hud.toast call with the story phase at call time
REC = ("(()=>{if(window.__rec)return 'already';const h=GH.hud,_t=h.toast.bind(h);"
       "window.__toasts=[];h.toast=(vi,en,c,o)=>{let ph='?';try{ph=GH.story.debug.info().phase}catch(e){}"
       "window.__toasts.push({t:String(vi).slice(0,64),ph:ph});return _t(vi,en,c,o);};window.__rec=1;return 'ok';})()")
# drive story.frame (panelTick) + hud.update (board display) directly — rAF is gated
REFRESH = ("(()=>{const st=GH.addons.find(a=>a.id==='story');if(st&&st.frame)st.frame(0.016);"
           "if(GH.hud&&GH.hud.update)GH.hud.update(GH.player.state,GH.missions,null);})()")
PANELS = ("(()=>{" + REFRESH + ";"
          "const vis=id=>{const e=document.querySelector(id);if(!e)return null;"
          "const r=e.getBoundingClientRect(),cs=getComputedStyle(e);"
          "if(cs.display==='none'||cs.visibility==='hidden'||r.width<2||r.height<2)return{shown:false};"
          "return{shown:true,z:cs.zIndex,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};};"
          "const p=vis('#st-panel'),b=vis('#sh-mission');let ov=false;"
          "if(p&&p.shown&&b&&b.shown)ov=!(p.x+p.w<=b.x||b.x+b.w<=p.x||p.y+p.h<=b.y||b.y+b.h<=p.y);"
          "const rc=[...document.body.children].find(e=>e.tagName==='DIV'&&/z-index:\\s*45/.test(e.getAttribute('style')||''));"
          "let radio=null;if(rc){const cs=getComputedStyle(rc),r=rc.getBoundingClientRect();"
          "radio={op:+cs.opacity,z:cs.zIndex,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};}"
          "const i=GH.story.debug.info();"
          "return JSON.stringify({phase:i.phase,giver:i.giver,panel:p,board:b,overlap:ov,radio:radio});})()")
TP = ("(()=>{const s=GH.addons.find(a=>a.id==='trade').shops.find(x=>x.id==='%s');"
      "GH.player.state.x=s.px;GH.player.state.z=s.pz;"
      "const v=GH.player.state.vehicle;if(v){v.state.x=s.px;v.state.z=s.pz;v.state.speed=0;v.state.vx=v.state.vz=0;}"
      "for(let k=0;k<8;k++)__step(1/60);%s})()")
BUY_GOLD = TP % ('hangbac', "GH.player.state.money=5e7;const td=GH.addons.find(a=>a.id==='trade');"
                            "td.open('shop');const n=td.buy('vang_sjc',2);td.close();return JSON.stringify({bought:n});")
PAWN1 = TP % ('camdo', "const td=GH.addons.find(a=>a.id==='trade');"
                       "td.open('shop');const ok=td.pawn('vang_sjc',1);td.close();"
                       "return JSON.stringify({loan:ok,tickets:td.tickets.length,due:td.tickets[0]?td.tickets[0].d:null});")
# morning pawn tick: BEFORE the expired ticket is forfeited with a toast; AFTER it is deferred
EXPIRE = ("(()=>{const td=GH.addons.find(a=>a.id==='trade');const t0=td.tickets[0];"
          "if(!t0)return JSON.stringify({err:'no ticket'});"
          "td.setDay(t0.due+1);for(let k=0;k<6;k++)__step(1/60);"
          "return JSON.stringify({ticketsAfter:td.tickets.length});})()")
# night + gold: BEFORE the night warning fires and a thief chance per hour-tick starts a chase
NIGHT = ("(()=>{GH.state.dayT=0.8;for(let k=0;k<300;k++)__step(1/60);"
         "return JSON.stringify({night:+GH.night.toFixed(2)});})()")
async def run(g):
    await patched(g, os.environ['GAME'])
    # --window-size is clamped by Chromium (~500px min width), so force the real
    # viewport through CDP — 390x844 phone checks must lay out at 390 css px.
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1280,800').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    # ---- PHASE A: idle + giver — story hint panel up; the free-roam board must yield
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<240&&!GH.story.debug.info().giver;k++){__step(1/60);"
               "const st=GH.addons.find(a=>a.id==='story');if(st.frame)st.frame(1/60);} void 0")
    pa = await J(g, PANELS, 'PA')
    if not pa: return
    print('PA', json.dumps(pa))
    ck('PA idle+giver — story hint panel shown', pa['phase'] == 'idle' and pa['panel'] and pa['panel']['shown'], pa)
    ck('PA free-roam board hidden while story panel shown (one objective panel)',
       pa['board'] and not pa['board']['shown'], pa['board'])
    ck('PA no panel overlap', not pa['overlap'], pa)
    # the radio station card (fixed bottom-left, z 45) must never bury the panel
    rd = pa.get('radio') or {}
    rovl = False
    if pa['panel'] and pa['panel']['shown'] and rd.get('op', 0) > 0.5:
        rovl = not (rd['x'] + rd['w'] <= pa['panel']['x'] or pa['panel']['x'] + pa['panel']['w'] <= rd['x']
                    or rd['y'] + rd['h'] <= pa['panel']['y'] or pa['panel']['y'] + pa['panel']['h'] <= rd['y'])
    ck('PA story panel readable above the radio card',
       (not rovl) or (pa['panel']['shown'] and int(pa['panel']['z']) > int(rd.get('z', 0))),
       {'panelZ': (pa['panel'] or {}).get('z'), 'radio': rd})
    await snap(g, 'panel_idle_' + sz)
    # ---- PHASE B: mission active — recorder + the three interrupter setups
    await g.js("GH.story.debug.start('ch1m1'); void 0")
    print('REC', await g.js(REC))
    b = await J(g, BUY_GOLD, 'BUY'); print('BUY', b)
    p = await J(g, PAWN1, 'PAWN'); print('PAWN', p)
    e = await J(g, EXPIRE, 'EXP'); print('EXP', e)
    n = await J(g, NIGHT, 'NIGHT'); print('NIGHT', n)
    pb = await J(g, PANELS, 'PB')
    if pb: print('PB', json.dumps(pb))
    ck('PB mission active — board hidden', pb and pb['phase'] == 'active' and pb['board'] and not pb['board']['shown'], pb)
    # radio card is LIVE during a mission (op 1) and its rect overlaps the panel:
    # the panel must win the paint order here (z-number check; screenshots confirm)
    rd2 = pb.get('radio') or {}
    rovl2 = False
    if pb['panel'] and pb['panel']['shown'] and rd2.get('op', 0) > 0.5:
        rovl2 = not (rd2['x'] + rd2['w'] <= pb['panel']['x'] or pb['panel']['x'] + pb['panel']['w'] <= rd2['x']
                     or rd2['y'] + rd2['h'] <= pb['panel']['y'] or pb['panel']['y'] + pb['panel']['h'] <= rd2['y'])
    ck('PB story panel readable above the live radio card',
       (not rovl2) or (pb['panel']['shown'] and int(pb['panel']['z']) > int(rd2.get('z', 0))),
       {'panelZ': (pb['panel'] or {}).get('z'), 'radio': rd2, 'overlap': rovl2})
    await snap(g, 'panel_active_' + sz)
    # ---- 55 s of idle story play: help TIPS (playT 6/45) must not interrupt the mission
    tl = await g.js("for(let i=0;i<3300;i++)__step(1/60);JSON.stringify(window.__toasts)")
    toasts = json.loads(tl) if tl and tl[0] == '[' else []
    print('TOASTS', json.dumps(toasts, ensure_ascii=False))
    storyish = ('active', 'post', 'intro', 'card', 'talk')
    ads = [t for t in toasts if t['t'].startswith('Mẹo:') and t['ph'] in storyish]
    warn = [t for t in toasts if 'Trời tối' in t['t']]
    thief = [t for t in toasts if any(k in t['t'] for k in ('cướp xe máy', 'giật mất', 'cắt đuôi', 'Tên cướp'))]
    expt = [t for t in toasts if 'quá hạn' in t['t']]
    ck('no feature-ad tip toast during story', not ads, ads)
    ck('no night-gold warning during story', not warn, warn)
    ck('no gold-thief chase/snatch toast during story', not thief, thief)
    ck('no pawn expired-ticket toast during story', not expt, expt)
    ck('pawn tick deferred during story (ticket kept)', e and e.get('ticketsAfter') == 1, e)
    print('q3_toasts done')
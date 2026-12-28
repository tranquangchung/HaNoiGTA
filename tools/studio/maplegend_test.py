# Map legend test (VIEC code5 — "ban do khong viet tat, co bang chu thich").
# Checks (<85 s):
#   M1  big map shows a legend (#sh-legend) that is inside the viewport and
#       never covers the map canvas — 1280x660, 1366x768, 1920x1080
#   M2  phone portrait 390x844 / landscape 844x390: legend opens COLLAPSED
#       (first-open rule) and stays inside the viewport either way
#   M3  no lone-letter text on the big map or the minimap (N / ! / ₫ allowed)
#   M4  at MINIMUM zoom, required labels are placed next to their dots:
#       "Thuyền vịt", "Ca nô", "Độ xe", "Vá Xe" (+ soft report for "Ga …",
#       "Cây xăng" which may drop when crowded)
#   M5  placed label boxes never overlap each other
#   M6  legend rows carry the full Vietnamese words (count + spot texts)
# Run: OUT=../anh SIZE=1280,660 timeout 90 python3 -u tools/studio/play.py tools/studio/maplegend_test.py
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # patched, snap

R = []
T0 = time.time()

def ck(name, ok, extra=''):
    ok = bool(ok)
    R.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, js, tag):
    raw = await g.js(js)
    if raw is None or (isinstance(raw, str) and raw.startswith('JSERR')):
        print(tag, 'JSERR', str(raw)[:300], flush=True); return None
    if isinstance(raw, str) and raw and raw[0] in '{[':
        try: return json.loads(raw)
        except Exception: pass
    return raw

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

# capture prototype fillText while the minimap redraws (HUD draws every 2nd tick)
MINI = """(()=>{const P2=CanvasRenderingContext2D.prototype,t=P2.fillText;
  const draws=[];
  P2.fillText=function(s2,x2,y2){const s4=String(s2),id=this.canvas&&this.canvas.id;
    if(id==='sh-map')draws.push(s4);
    return t.apply(this,arguments);};
  for(let i=0;i<6;i++)GH.hud.update(GH.player.state,GH.missions,null);
  P2.fillText=t;
  return JSON.stringify({draws});})()"""

def lone(ts):
    return [t for t in ts if len(t) == 1 and (('A' <= t <= 'Z') or ('a' <= t <= 'z')) and t != 'N']

async def size(g, w, h):
    await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h,
                 deviceScaleFactor=1, mobile=(w < 600))
    await asyncio.sleep(0.2)

async def legend_state(g):
    return await J(g, """(()=>{const lg=document.getElementById('sh-legend');
      if(!lg)return {err:'no legend'};
      const r=lg.getBoundingClientRect();
      return {closed:lg.classList.contains('closed'),
        rows:lg.querySelectorAll('.lg-r').length,
        rect:[r.left,r.top,r.right,r.bottom],
        vw:innerWidth,vh:innerHeight,
        txt:lg.innerText.replace(/\\s+/g,' ').slice(0,900)};})()""", 'LG')

async def no_cover(g, tag):
    r = await J(g, """(()=>{const lg=document.getElementById('sh-legend').getBoundingClientRect();
      const cv=document.getElementById('sh-bigcanvas').getBoundingClientRect();
      const ov=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
      const lg2=document.getElementById('sh-legend').getBoundingClientRect();
      return {cover:ov(lg2,cv),inVp:lg2.left>=0&&lg2.top>=0&&lg2.right<=innerWidth+1&&lg2.bottom<=innerHeight+1,
        vw:innerWidth,vh:innerHeight};})()""", tag)
    ck('%s legend inside viewport' % tag, r and r.get('inVp'), r)
    ck('%s legend does not cover the map' % tag, r is not None and not r.get('cover'), r)

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await g.js(PRE)

    # ---- M2 first: first-open happens on a phone → legend starts collapsed ----
    await size(g, 390, 844)
    await g.js('GH.hud.toggleBigMap(true);1')
    await asyncio.sleep(0.3)
    lg = await legend_state(g)
    ck('M2a phone portrait: legend exists', lg and not lg.get('err'), lg and lg.get('err'))
    ck('M2b phone portrait: collapsed by default', lg and lg.get('closed'), lg and [lg.get('closed'), lg.get('rect')])
    ck('M2c phone portrait: inside viewport', lg and lg.get('rect')[0] >= 0 and lg.get('rect')[1] >= 0
       and lg.get('rect')[2] <= lg.get('vw') + 1 and lg.get('rect')[3] <= lg.get('vh') + 1,
       lg and [lg.get('rect'), lg.get('vw'), lg.get('vh')])
    await g.shot('mapl_phone_portrait')
    await g.js('GH.hud.toggleBigMap(false);1')

    await size(g, 844, 390)
    await g.js('GH.hud.toggleBigMap(true);1')
    await asyncio.sleep(0.3)
    lg = await legend_state(g)
    ck('M2d phone landscape: collapsed by default', lg and lg.get('closed'), lg and lg.get('closed'))
    ck('M2e phone landscape: inside viewport', lg and lg.get('rect')[0] >= 0 and lg.get('rect')[1] >= 0
       and lg.get('rect')[2] <= lg.get('vw') + 1 and lg.get('rect')[3] <= lg.get('vh') + 1,
       lg and [lg.get('rect'), lg.get('vw'), lg.get('vh')])
    await g.shot('mapl_phone_landscape')
    await g.js('GH.hud.toggleBigMap(false);1')

    # ---- M1/M6: wide sizes, legend expanded ----
    await size(g, 1280, 660)
    await g.js('GH.hud.toggleBigMap(true);1')
    await asyncio.sleep(0.25)
    lg = await legend_state(g)
    if lg and lg.get('closed'):   # user expands via the header
        await g.js("document.querySelector('#sh-legend .lg-h').click();1")
        await asyncio.sleep(0.15)
        lg = await legend_state(g)
    # VIEC code97 l4 muc 2: star/start/dest/giver rows joined the dynamic set
    # (row only while the mark exists), so the idle legend is 14 rows, not 15+.
    ck('M1a 1280x660: legend expanded with rows', lg and not lg.get('closed') and lg.get('rows', 0) >= 14,
       lg and [lg.get('closed'), lg.get('rows')])
    await no_cover(g, 'M1b 1280x660')
    # VIEC code97 l3: heli row is now dynamic (only during a chase) — gone from
    # the always-on list; wrench registry wording is "Vá xe"; "Thuyền vịt"/
    # "Ca nô" are map labels (checked in M4), never legend rows.
    need_vi = ['Tiệm độ xe', 'Cây xăng', 'Ga metro',
               'Vá xe', 'Xe của bạn', 'Bạn ở đây', 'Quán bia hơi',
               'Camera phạt nguội']
    txt6 = (lg or {}).get('txt', '')
    missing = [s for s in need_vi if s not in txt6]
    ck('M6  legend rows carry full Vietnamese words', lg is not None and not missing, missing)
    # l3 muc 3 + camera merge: stamp row gone, one merged camera row, no bare
    # camera-kind rows, and dynamic rows (rival/side/heli/search) hidden while idle
    gone_vi = ['Con tem', 'Camera đèn đỏ', 'Camera tốc độ',
               'Đối thủ đua', 'Việc dọc đường', 'Công an truy đuổi', 'Vùng lùng sục']
    still = [s for s in gone_vi if s in txt6]
    ck('M6b l3: removed/dynamic rows absent from legend', lg is not None and not still, still)

    for w, h in ((1366, 768), (1920, 1080)):
        await size(g, w, h)
        await g.js('GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);1')
        await asyncio.sleep(0.2)
        await no_cover(g, 'M1c %dx%d' % (w, h))
    await size(g, 1280, 660)

    # ---- M3/M4/M5: labels around each POI at minimum zoom ----
    pois = await J(g, """(()=>{const A=id=>GH.addons.find(a=>a.id===id)||{};
      const boats=GH.boats||{},sw=(boats.docks||[]).find(d=>d.kind==='swan'),
        ca=(boats.docks||[]).find(d=>d.kind==='canoe'),
        gar=A('garage').bay||{},fuel=(A('fuel').stations||[])[0]||{},
        met=((A('metro').debug?A('metro').debug().stations:[])[0])||{},
        st=(GH.nails.stalls||[])[0]||{};
      return JSON.stringify({swan:sw?sw.land:null,canoe:ca?ca.land:null,
        garage:{x:gar.x,z:gar.z},fuel:{x:fuel.x,z:fuel.z},
        metro:{x:met.ex,z:met.ez,vi:met.vi},nail:{x:st.x,z:st.z}});})()""", 'POI')
    if not pois:
        ck('M4 POI coords found', False, pois); sys.exit(1)

    want = [('swan', 'Thuyền vịt', True), ('canoe', 'Ca nô', True),
            ('garage', 'Độ xe', True), ('nail', 'Vá Xe', True),
            ('metro', 'Ga ', False), ('fuel', 'Cây xăng', False)]
    allbig = []
    t_draw = 0.0
    for key, label, hard in want:
        p = pois.get(key)
        if not p:
            ck('M4 %s: POI coords' % key, False, p); continue
        # teleport + capture in ONE call so nothing moves in between
        cap = await J(g, """(()=>{const P2=CanvasRenderingContext2D.prototype,t=P2.fillText;
          const draws=[];
          P2.fillText=function(s2,x2,y2){const s4=String(s2),id=this.canvas&&this.canvas.id;
            if(id==='sh-bigcanvas'){
              let w=0,fs=12;try{w=this.measureText(s4).width;
                const m=/([0-9.]+)px/.exec(this.font||'');if(m)fs=+m[1];}catch(e){}
              draws.push({t:s4,x:+Number(x2).toFixed(1),y:+Number(y2).toFixed(1),w:+w.toFixed(1),fs});}
            return t.apply(this,arguments);};
          GH.player.teleport(%f+25,%f+25,0);
          for(let i=0;i<12;i++)__step(1/60);
          const tA=performance.now();
          GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);
          const ms=performance.now()-tA;
          P2.fillText=t;
          return JSON.stringify({draws,ms:+ms.toFixed(1)});})()""" % (p['x'], p['z']), 'CAP ' + key)
        if cap is None: continue
        t_draw += cap.get('ms', 0)
        ts = [d['t'] for d in cap['draws']]
        allbig += [(key, d) for d in cap['draws'] if len(d['t']) >= 3]
        lone_bad = lone(ts)
        has = any(label in d['t'] for d in cap['draws'])
        tag = 'M4' if hard else 'M4s'
        ck('%s %s: label "%s" placed at min zoom' % (tag, key, label), has,
           {'lone': lone_bad, 'txt': sorted(set(ts))[:14]})
        if key == 'swan':
            ck('M3a no lone letters on big map (%s)' % key, not lone_bad, lone_bad)
            await g.js('window.__one();window.__one();1'); await asyncio.sleep(0.25)
            await g.shot('mapl_big_min')
            # zoomed shot for readability
            await g.js("for(let i=0;i<3;i++)window.dispatchEvent(new KeyboardEvent('keydown',{code:'Equal'}));1")
            await asyncio.sleep(0.2)
            await g.js('window.__one();window.__one();1'); await asyncio.sleep(0.25)
            await g.shot('mapl_big_zoom')
            await g.js("for(let i=0;i<3;i++)window.dispatchEvent(new KeyboardEvent('keydown',{code:'Minus'}));1")

    ck('M4z drawBigMap cost stays small (avg %.1f ms/toggle)' % (t_draw / 6), t_draw / 6 < 60, round(t_draw / 6, 1))

    # M5: overlap among placed labels (same capture = same frame)
    worst = []
    for key, grp in [(k, [d for kk, d in allbig if kk == k]) for k in
                     {kk for kk, _ in allbig}]:
        for i in range(len(grp)):
            for j in range(i + 1, len(grp)):
                a, b = grp[i], grp[j]
                ta, tb = a['fs'] * 0.62, b['fs'] * 0.62
                ox = a['x'] < b['x'] + b['w'] and b['x'] < a['x'] + a['w']
                oy = a['y'] - ta < b['y'] + tb and b['y'] - tb < a['y'] + ta
                if ox and oy: worst.append((a['t'], b['t']))
    ck('M5 placed labels never overlap', not worst, worst[:4])

    # ---- M3b: minimap near a dock — no lone letters, "Vá Xe" still drawn ----
    await g.js('GH.hud.toggleBigMap(false);1')
    p = pois['swan']
    await g.js('GH.player.teleport(%f+10,%f+10,0);for(let i=0;i<20;i++)__step(1/60);1' % (p['x'], p['z']))
    mini = await J(g, MINI, 'MINI')
    mt = (mini or {}).get('draws', [])
    ck('M3b no lone letters on minimap', not lone(mt), lone(mt))
    await g.js('window.__one();window.__one();1'); await asyncio.sleep(0.25)
    await g.shot('mapl_minimap_dock')
    # nails stall minimap keeps its "Vá Xe"
    p = pois['nail']
    await g.js('GH.player.teleport(%f+14,%f+14,0);for(let i=0;i<20;i++)__step(1/60);1' % (p['x'], p['z']))
    mini = await J(g, MINI, 'MINI2')
    ck('M3c minimap still draws "Vá Xe"', 'Vá Xe' in (mini or {}).get('draws', []),
       (mini or {}).get('draws', [])[:8])

    print('drawn to', os.environ.get('OUT'), flush=True)
    nfail = sum(1 for _, ok in R if not ok)
    print('== maplegend: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)
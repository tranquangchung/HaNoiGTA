# VIEC code97 lượt 2 — icon bản đồ lớn (phím M): KHÔNG mất icon + đủ cỡ + sạch chữ.
# Test lượt 1 báo 8/8 đạt trong khi icon biến mất => bài cũ quá nhẹ. Bản này đo:
#   T1 bảo toàn điểm: ở z1, z2, z3 — stats.in === stats.drawn (gộp cụm vẫn tính
#      đủ số điểm trong cụm), và loại tĩnh chính còn hiện ở z1 (bag/fuel/bowl/bed/wrench)
#   T2 cỡ tối thiểu: mọi badge (không-raw) có bán kính >= ~11 px CSS ở 1440x790
#   T3 chữ tên không đè lên icon, không đè nhau (bigNameRects vs bigMarkRects)
#   T4 loại raw không bao giờ bị gộp
#   T5 khung bản đồ lớn to hơn ở 1440x790 (canvas >= 610px, không đè legend)
#   T6 legend vừa 1280x660
# Run: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/mapicon_to_test.py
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

# dense Old-Quarter POI: a nails stall (vá xe) — shops/bowls/beds all around
POI = """(()=>{const st=(GH.nails&&GH.nails.stalls||[])[0];
  if(!st)return JSON.stringify({err:'no stall'});
  GH.player.teleport(st.x+18,st.z+18,0);
  for(let i=0;i<20;i++)__step(1/60);
  return JSON.stringify({x:st.x,z:st.z});})()"""

SETZ = """((n)=>{for(let i=0;i<Math.abs(n);i++)window.dispatchEvent(
  new KeyboardEvent('keydown',{code:n>0?'Equal':'Minus'}));
  GH.hud.redraw();return 1;})("""

# one frame of stats: per-kind buffer counts vs drawn, clusters, mark rects, names
STATE = """(()=>{const h=GH.hud;
  const s=h.bigIconStats();
  return JSON.stringify({in:s.in,drawn:s.drawn,merged:s.merged,raw:s.raw,jitter:s.jitter,
    byKey:s.byKey||{},clusters:h.bigClusters(),rects:h.bigMarkRects(),
    names:h.bigNameRects?h.bigNameRects():[]});})()"""

RAW_KINDS = ['dest', 'giver', 'star', 'start', 'ride', 'rival', 'heli']
STATIC_KINDS = ['bag', 'fuel', 'bowl', 'bed', 'wrench']   # the tiny kinds of lượt 1

def overlaps(rects, tol=1):
    bad = []
    for i in range(len(rects)):
        for j in range(i + 1, len(rects)):
            a, b = rects[i], rects[j]
            ox = min(a[2], b[2]) - max(a[0], b[0])
            oy = min(a[3], b[3]) - max(a[1], b[1])
            if ox > tol and oy > tol: bad.append((a, b))
    return bad

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.send('Emulation.setDeviceMetricsOverride', width=1440, height=790,
                 deviceScaleFactor=1, mobile=False)
    await g.js(PRE)
    poi = await J(g, POI, 'POI')
    if not poi or poi.get('err'):
        ck('T0 Old-Quarter POI available', False, poi); sys.exit(1)
    await g.js("(()=>{GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);"
               "for(let i=0;i<4;i++)__step(1/60);return 1;})()")

    # ---- T1: point conservation at z1/z2/z3 (no icon may be dropped)
    counts = {}
    for zi, dz in ((1, 0), (2, 3), (3, 4)):
        await g.js(SETZ + str(dz) + ')')          # relative presses from current z
        await g.js("GH.hud.redraw();1")
        s = await J(g, STATE, 'STATE-z%d' % zi)
        if not s:
            ck('T1 z%d stats readable' % zi, False); continue
        ck('T1 z%d: in(%d) === drawn(%d) — khong mat icon' % (zi, s['in'], s['drawn']),
           s['in'] == s['drawn'],
           'merged=%d raw=%d jitter=%d' % (s['merged'], s['raw'], s['jitter']))
        if zi == 1:
            counts = s['byKey']
            have = {k: counts.get(k, 0) for k in STATIC_KINDS}
            ck('T1 z%d: static kinds present %s' % (zi, have),
               all(v >= 1 for v in have.values()),
               'byKey=%s' % json.dumps(counts)[:200])
            print('   info z1 byKey: %s' % json.dumps(counts), flush=True)

    # back to z1 for size/name/frame checks
    await g.js(SETZ + '-7)')
    await g.js("GH.hud.redraw();1")
    s1 = await J(g, STATE, 'STATE-back-z1')

    # ---- T2: minimum badge radius 11px CSS (canvas is dpr=1, rects in device px)
    if s1 and s1.get('clusters'):
        small = [(c['key'], round(c['r'], 1)) for c in s1['clusters'] if c['r'] < 10.8]
        ck('T2 all badge radii >= ~11px (n=%d, min=%s)' % (
            len(s1['clusters']),
            min(c['r'] for c in s1['clusters'])), not small, small[:6])
    else:
        ck('T2 clusters measurable at z1', False, s1)

    # ---- T3: name labels never overlap icons or each other
    if s1:
        nr, mr = s1.get('names', []), s1.get('rects', [])
        plain = [r[:4] for r in nr if len(r) == 4]   # goal names may cover badges on purpose
        nr = [r[:4] for r in nr]
        nm_nn = overlaps(nr)
        nm_ic = []
        for a in plain:
            for b in mr:
                ox = min(a[2], b[2]) - max(a[0], b[0])
                oy = min(a[3], b[3]) - max(a[1], b[1])
                if ox > 1 and oy > 1: nm_ic.append((a, b))
        ck('T3 names never overlap each other (%d names)' % len(plain), not nm_nn, nm_nn[:3])
        ck('T3 names never overlap icons (%d icons)' % len(mr), not nm_ic, nm_ic[:3])
    else:
        ck('T3 name rects measurable', False)

    # ---- T4: raw kinds never merged into clusters
    if s1:
        raw_in = [c for c in s1['clusters'] if c['key'] in RAW_KINDS]
        ck('T4 raw kinds never merged', not raw_in, raw_in[:3])

    # ---- T5: big-map frame enlarged at 1440x790, does not cover the legend
    fr = await J(g, """(()=>{GH.hud.redraw();
      const c=document.getElementById('sh-bigcanvas').getBoundingClientRect();
      const l=document.querySelector('#sh-legend');
      const lb=l?l.getBoundingClientRect():null;
      return JSON.stringify({x:c.x,w:c.width,h:c.height,
        lx:lb?lb.x:0, lr:lb?lb.x+lb.width:0});})()""", 'FRAME')
    if fr:
        ck('T5 canvas >= 610px at 1440x790 (%.0fpx, card ~88vh)' % fr['h'],
           fr['h'] >= 610 and fr['w'] >= 610, fr)
        ck('T5 canvas does not overlap legend',
           fr['x'] >= fr['lr'] or fr['x'] + fr['w'] <= fr['lx'], fr)
    else:
        ck('T5 canvas measurable', False)

    # ---- T6: legend fits 1280x660 without overflowing the window
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await asyncio.sleep(0.2)
    lg = await J(g, """(()=>{GH.hud.redraw();
      const hd=document.querySelector('#sh-legend .lg-h');
      if(!document.querySelector('#sh-legend .lg-r')&&hd)hd.click();
      const b=document.getElementById('sh-legend');
      const r=b.getBoundingClientRect();
      return JSON.stringify({x:r.x,y:r.y,w:r.width,h:r.height,
        sh:b.scrollHeight,ch:b.clientHeight,rows:b.querySelectorAll('.lg-r').length});})()""", 'LEG')
    if lg:
        ck('T6 legend inside 1280x660 window', lg['x'] >= 0 and lg['y'] >= 0
           and lg['x'] + lg['w'] <= 1280 and lg['y'] + lg['h'] <= 660, lg)
        ck('T6b legend not scroll-overflowed', lg['sh'] <= lg['ch'] + 2, lg)
    else:
        ck('T6 legend measurable', False, lg)

    print('drawn to', os.environ.get('OUT'), flush=True)
    nfail = sum(1 for _, ok in R if not ok)
    print('== mapicon_to: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)
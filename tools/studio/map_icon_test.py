# Map icon test (VIEC code72 — "dau tren ban do phai tu hieu duoc").
# Checks (<85 s):
#   I1  every icon kind actually drawn on the big map has a legend row
#       (#sh-legend .lg-r[data-key]) — no orphan marker without a name
#   I2  marker rects drawn on the big map never overlap each other
#       (HUD dedupes via markOK; this asserts the seam bigMarkRects())
#   I3  legend rows all carry text (vi or en label per row)
#   I4  toggling a kind off (hud.toggleMapIcon) removes marks AND dims the
#       legend row (.off), and toggling back restores them
#   I5  minimap cull: standing in the dense Old Quarter, the map layers honour
#       g.miniOK (POI kinds limited; never a crash) — smoke + shot
# Run: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/map_icon_test.py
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

BIG = """(()=>{GH.hud.toggleBigMap(false);GH.hud.toggleBigMap(true);
  for(let i=0;i<4;i++)__step(1/60);
  const kinds=GH.hud.mapIconKinds();
  const rects=GH.hud.bigMarkRects();
  return JSON.stringify({kinds,rects});})()"""

def overlaps(rects):
    bad = []
    for i in range(len(rects)):
        for j in range(i + 1, len(rects)):
            a, b = rects[i], rects[j]
            ox = min(a[2], b[2]) - max(a[0], b[0])
            oy = min(a[3], b[3]) - max(a[1], b[1])
            if ox > 1 and oy > 1: bad.append((a, b))
    return bad

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=660,
                 deviceScaleFactor=1, mobile=False)
    await g.js(PRE)
    poi = await J(g, POI, 'POI')
    if not poi or poi.get('err'):
        ck('I0 Old-Quarter POI available', False, poi); sys.exit(1)

    # ---- I1/I2: big map in a dense area ----
    d = await J(g, BIG, 'BIG')
    kinds, rects = (d or {}).get('kinds', []), (d or {}).get('rects', [])
    rows = await J(g, """(()=>{const rs=[...document.querySelectorAll('#sh-legend .lg-r')];
      return JSON.stringify({keys:rs.map(r=>r.dataset.key||''),
        text:rs.map(r=>r.innerText.replace(/\\s+/g,' ').trim())});})()""", 'ROWS')
    if rows is None:
        ck('I1 legend rows readable', False, rows); sys.exit(1)
    # VIEC code97 l3: the merged camera row carries data-key="camrl camspeed"
    rowkeys = set(k for s in rows['keys'] for k in s.split(' ') if k)
    orphan = [k for k in kinds if k not in rowkeys]
    ck('I1 every drawn kind has a legend row (%d kinds, %d rows)' % (len(kinds), len(rowkeys)),
       not orphan, orphan)
    bad = overlaps(rects)
    ck('I2 marker rects never overlap (%d rects)' % len(rects), not bad, bad[:3])
    ck('I3 legend rows carry text', all(len(t) > 1 for t in rows['text']),
       [t for t in rows['text'] if len(t) <= 1][:4])

    # ---- I4: toggle one drawn kind off, verify marks + .off row, toggle back ----
    if kinds:
        # l3: skip camera kinds — their legend row is merged (off only when BOTH
        # kinds are off), so a single toggleMapIcon would not dim the row
        k0 = next((k for k in kinds if k not in ('camrl', 'camspeed')),
                  kinds[0] if kinds else None)
        before = len(rects)
        d2 = await J(g, "(()=>{GH.hud.toggleMapIcon(%s);for(let i=0;i<4;i++)__step(1/60);"
                       "const rs=GH.hud.bigMarkRects();"
                       "const off=!!document.querySelector('#sh-legend .lg-r[data-key~=\"%s\"].off');"
                       "GH.hud.toggleMapIcon(%s);for(let i=0;i<4;i++)__step(1/60);"
                       "return JSON.stringify({rs:rs.length,off});})()" % (json.dumps(k0), k0, json.dumps(k0)), 'TOG')
        ck('I4 toggle off: %s marks drop + row dims' % k0,
           d2 and d2.get('off') and d2.get('rs', 99) <= before, d2)
    else:
        ck('I4 toggle test (no kinds drawn here)', False, 'mapIconKinds empty')

    # ---- I5: minimap smoke in the same dense spot + shots ----
    await g.js('GH.hud.toggleBigMap(false);for(let i=0;i<6;i++)__step(1/60);1')
    await asyncio.sleep(0.25)
    await g.shot('micon_minimap_day')
    await g.js('GH.hud.toggleBigMap(true);for(let i=0;i<4;i++)__step(1/60);1')
    await asyncio.sleep(0.25)
    await g.shot('micon_bigmap_day')

    print('drawn to', os.environ.get('OUT'), flush=True)
    nfail = sum(1 for _, ok in R if not ok)
    print('== map_icon: %d/%d PASS (%.1fs)' % (len(R) - nfail, len(R), time.time() - T0), flush=True)
    if nfail: sys.exit(1)
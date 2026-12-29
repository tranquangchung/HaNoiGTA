"""voice_bytes.py — D: extra download bytes + network call count for ONE talk.
Same fixed talk as voice_speed.py; counts every assets/voice Audio creation
(= one HTTP request each, cache is off in play.py) and sums file sizes.
Run: OUT=../anh/vs TAG=before python3 tools/studio/play.py tools/studio/voice_bytes.py"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import voice_tour as VT

OUT = os.environ.get('OUT', '.')
TAG = os.environ.get('TAG', 'x')
VOICE_DIR = os.path.join('assets', 'voice')      # cwd = game/ when play.py runs


async def run(g):
    await g.send('Page.navigate', url=os.environ['GAME'])
    assert await g.until('window.ready===true', 90)
    await g.js(open(H + '/pilot.js').read())
    await g.js(VT.HOOKS)
    await g.key('KeyQ'); await asyncio.sleep(0.2)
    await g.js('ghStart()'); await asyncio.sleep(0.3)
    for _ in range(80):
        if await g.js("GH.story.debug.info().phase") != 'intro': break
        await g.js("PILOT.frames(0.5);PILOT.tap('Enter')"); await asyncio.sleep(0.08)
    await g.js("window.__V=[];window.__AU=[];window.__VM='BYTES'")
    talk = json.loads(await g.js("""JSON.stringify((()=>{const S=window.__HN_STORY__;
      const m=((S.CHAPTERS[0]||{}).missions||[])[0];
      const A=x=>Array.isArray(x)?x:[];
      const src=[].concat(A(m&&m.pre),A(m&&m.intro),A(m&&m.fail),A(m&&m.success),A(S.INTRO.lines));
      const ok=src.filter(l=>GH.voice.has((l&&l.sp)||'',(l&&l.vi)!=null?l.vi:String(l)));
      return ok.slice(0,8).map(l=>({sp:(l&&l.sp)||'',vi:(l&&l.vi)!=null?l.vi:String(l)}));})())"""))
    print('TALK', len(talk), 'lines', flush=True)
    await g.js("GH.story.talk(%s)" % json.dumps(talk))
    for _ in range(120):                                   # normal pace until talk closes
        u = json.loads(await g.js("JSON.stringify(PILOT.ui())") or '{}')
        if not u.get('dlg') and await g.js("GH.story.debug.info().phase") not in ('talk', 'card'): break
        for _ in range(80):
            if not await g.js("window.__AUbusy()"): break
            await asyncio.sleep(0.1)
        await g.js("PILOT.tap('Enter')"); await asyncio.sleep(0.25)
    res = json.loads(await g.js("JSON.stringify({V:window.__V,AU:window.__AU})"))
    says = [v for v in res['V'] if v['k'] == 'say']
    preps = [v for v in res['V'] if v['k'] == 'prep']
    ids = sorted({a['id'] for a in res['AU']})
    total = 0
    for i in ids:
        p = os.path.join(VOICE_DIR, i + '.mp3')
        if os.path.exists(p): total += os.path.getsize(p)
    row = {'tag': TAG, 'lines': len(talk), 'says': len(says), 'prepares': len(preps),
           'requests': len(res['AU']), 'uniqueIds': len(ids), 'bytes': total}
    json.dump(row, open(os.path.join(OUT, 'voice_bytes_%s.json' % TAG), 'w'))
    print('BYTES', json.dumps(row), flush=True)
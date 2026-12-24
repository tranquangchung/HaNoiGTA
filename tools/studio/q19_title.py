# LOI #19 R4 proof: mission panel titles render their emoji as tofu boxes —
# "Gặp Tùng ở Hồ Tây ▯" (ch7m31_1/2), ch1m4 "Đúng vạch trắng ▯" on this branch.
# story.js now strips symbol codepoints from DISPLAYED titles (panel title,
# chapter card, mission-start toast); the data strings keep the emoji.
# This probe starts ch1m4 (title 'Đúng vạch trắng 📒' in story_data.js) via the
# debug API and checks the rendered panel title + start toast are emoji-free.
# Assertions describe DESIRED behaviour: pre-fix run FAILs (tofu evidence),
# post-fix run PASSes.
# Run: OUT=/tmp/q19t SIZE=1280,800 timeout 90 python3 tools/studio/play.py tools/studio/q19_title.py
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
EMOJI_JS = "[\\u{1F000}-\\u{1FAFF}\\u{2190}-\\u{2BFF}\\u{FE0F}\\u{200D}]"
PTITLE = ("(()=>{const e=document.getElementById('st-p-title');if(!e)return JSON.stringify(null);"
          "const p=e.closest('div');const vis=e.offsetParent!==null;"
          "return JSON.stringify({txt:e.textContent,emoji:new RegExp('%s','u').test(e.textContent),vis:vis});})()" % EMOJI_JS)
TOASTS = ("(()=>{const b=document.getElementById('sh-toasts');if(!b)return JSON.stringify([]);"
          "return JSON.stringify([...b.children].map(t=>t.textContent.slice(0,60)));})()")
async def run(g):
    await patched(g, os.environ['GAME'])
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1280,800').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    sz = os.environ.get('SIZE', '1280,800').replace(',', 'x')
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    # data side: the emoji is still in the source (strip must be display-only)
    import pathlib
    root = pathlib.Path(__file__).resolve().parents[2]
    data = (root / 'src/addons/story_data.js').read_text(encoding='utf-8')
    ck('A story_data.js still carries the emoji title (strip is display-only)',
       'Đúng vạch trắng \U0001F4D2' in data)
    ok = await g.js("GH.story.debug.start('ch1m4')")
    print('start(ch1m4) ->', ok)
    await g.js("PILOT.frames(.5)"); await asyncio.sleep(.4)
    p = await J(g, PTITLE, 'PTITLE')
    ck('B panel title visible', bool(p) and p['vis'], p)
    ck('C panel title has no emoji codepoints', bool(p) and not p['emoji'], {'txt': (p or {}).get('txt')})
    ck('D panel title text is "Đúng vạch trắng"',
       bool(p) and p['txt'].strip() == 'Đúng vạch trắng', {'txt': (p or {}).get('txt')})
    ts = await J(g, TOASTS, 'TOASTS') or []
    mt = [t for t in ts if t.startswith('Nhiệm vụ:')]
    ck('E mission-start toast present', bool(mt), {'toasts': mt[:2]})
    if mt:
        import re
        bad = re.search('[\U0001F000-\U0001FAFF←-⯿︀‍]', mt[0])
        ck('E2 toast text emoji-free', bad is None, {'txt': mt[0]})
    await snap(g, 'title_' + sz)
    print('q19_title done')
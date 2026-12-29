"""voice_flick.py — A5: 'lúc có lúc không' flicker checks on one voiced line.
PART=1 (default): same-page x5, visibilitychange, mute toggle, music overlap.
PART=2: fresh page loads x3 (first-load behaviour).
Run: PART=1 OUT=... python3 tools/studio/play.py tools/studio/voice_flick.py"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import voice_tour as VT

OUT = os.environ.get('OUT', '.')
PART = os.environ.get('PART', '1')
SP, VI = 'Bạn tù', 'Thế mày vào đây vì tội gì?'      # intro line 1, file exists


async def boot(g, first=False):
    if not first:
        await g.send('Page.navigate', url=os.environ['GAME'])
    assert await g.until('window.ready===true', 90)
    await g.js(open(H + '/pilot.js').read())
    await g.js(VT.HOOKS)
    await g.key('KeyQ'); await asyncio.sleep(0.2)     # trusted gesture: unlock audio
    await g.js('ghStart()'); await asyncio.sleep(0.3)
    for _ in range(80):
        if await g.js("GH.story.debug.info().phase") != 'intro': break
        await g.js("PILOT.frames(0.5);PILOT.tap('Enter')"); await asyncio.sleep(0.08)


async def try_say(g, wait=2.6, sp=None, vi=None):
    """one say() -> {ret, started, whole, ...}; AUA-aware: a cache replay creates
    no new __AU record, so match the AUA rec whose last 'playing' is in window"""
    sp = SP if sp is None else sp
    vi = VI if vi is None else vi
    t0 = await g.js("Math.round(performance.now())")
    await g.js("window.__AU=[]")
    ret = await g.js("GH.voice.say(%s,%s)" % (json.dumps(sp), json.dumps(vi)))
    await asyncio.sleep(wait)
    r = json.loads(await g.js("""JSON.stringify((()=>{
      const vid=window.__vid(%s,%s), lo=%d, hi=%d;
      const c=window.__AUA.filter(a=>a.id===vid&&a.lp>=lo&&a.lp<hi);
      return c.length?c[c.length-1]:(window.__AU[0]||null);})())"""
      % (json.dumps(sp), json.dumps(vi), t0, t0 + wait + 2000)))
    return {'ret': bool(ret), 'started': bool(r and r['play'] >= 0),
            'whole': bool(r and (r['end'] >= 0 or (r['cut'] and r['cut'].get('d') and r['cut']['ct'] / r['cut']['d'] >= 0.95))),
            'end': r and r['end'], 'cut': r and r['cut']}


async def run(g):
    res = {}
    await boot(g)
    await asyncio.sleep(0.4)                  # let queued Enter/talk settle
    if PART == '2':
        res['fresh'] = []
        for i in range(3):
            await boot(g)
            await asyncio.sleep(0.4)                  # let queued Enter/talk settle
            res['fresh'].append(await try_say(g))
            print('FRESH', i, res['fresh'][-1], flush=True)
    else:
        res['same5'] = []
        for i in range(5):
            r = await try_say(g)
            res['same5'].append(r)
            print('SAME', i, r, flush=True)
        # tab switch: synthetic visibilitychange (headless can't really hide the tab)
        await g.js("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))")
        await asyncio.sleep(0.5)
        res['tabHidden'] = await try_say(g)
        print('TABHIDDEN', res['tabHidden'], flush=True)
        await g.js("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))")
        # mute toggle (pause-menu button path = ctx.audio.setMuted; there is NO KeyM mute)
        await g.js("GH.audio.setMuted(true)")
        res['muted'] = await try_say(g, wait=0.6)
        await g.js("GH.audio.setMuted(false)")
        res['unmuted'] = await try_say(g)
        print('MUTE', res['muted'], 'UNMUTE', res['unmuted'], flush=True)
        # overlap: a long mp3 already looping, then say() — duck must not block
        await g.js("window.__bg=new Audio(new URL('assets/voice/'+window.__vid(%s,%s)+'.mp3',document.baseURI).href);__bg.loop=true;__bg.volume=0.3;__bg.play()" % (json.dumps(SP), json.dumps(VI)))
        await asyncio.sleep(1.0)
        res['bgStarted'] = bool(await g.js("window.__bg.currentTime>0&&!window.__bg.paused"))
        SP2, VI2 = 'Minh', 'Chuyện dài lắm...'        # intro line 2
        res['overlap'] = await try_say(g, 2.6, SP2, VI2)
        print('OVERLAP bg', res['bgStarted'], res['overlap'], flush=True)
    json.dump(res, open(os.path.join(OUT, 'voice_flick_%s.json' % PART), 'w'), ensure_ascii=False, indent=1)
    print('FLICK_DONE', json.dumps(res, ensure_ascii=False), flush=True)
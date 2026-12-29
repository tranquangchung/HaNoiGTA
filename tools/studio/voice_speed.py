"""voice_speed.py — A4: Enter speed x network delay -> % lines with voice,
% heard whole. Same fixed talk (ch1m1 giver lines) per cell; mp3 requests are
held DELAY ms via Fetch.requestPaused. Cells: SP=normal|fast|mash x DELAY.
Run: SP=fast DELAY=300 OUT=... python3 tools/studio/play.py tools/studio/voice_speed.py
(no SP/DELAY = all three speeds at that delay; no DELAY = 0)."""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import voice_tour as VT

OUT = os.environ.get('OUT', '.')
DELAY = int(os.environ.get('DELAY', '0'))
SPEEDS = (os.environ.get('SP') or 'normal,fast,mash').split(',')
SPEED_S = {'normal': None, 'fast': 0.8, 'mash': 0.15}

async def fetch_pump(g, delay):
    """serve Fetch.requestPaused: hold assets/voice mp3s `delay` ms, pass the rest"""
    while True:
        d = await g.fq.get(); rid = d['requestId']; url = d['request']['url']
        if 'assets/voice' in url and delay:
            await asyncio.sleep(delay / 1000.0)
        try:
            await g.send('Fetch.continueRequest', requestId=rid)
        except Exception as e:
            print('fetch err', e)

async def one_cell(g, sp, delay):
    await g.send('Page.navigate', url=os.environ['GAME'])
    print('ready', await g.until('window.ready===true', 90), flush=True)
    await g.js(open(H + '/pilot.js').read())
    await g.js(VT.HOOKS)
    await g.key('KeyQ'); await asyncio.sleep(0.2)          # trusted gesture: unlock audio
    await g.js('ghStart()'); await asyncio.sleep(0.3)
    for _ in range(80):                                    # skip the prison intro
        if await g.js("GH.story.debug.info().phase") != 'intro': break
        await g.js("PILOT.frames(0.5);PILOT.tap('Enter')"); await asyncio.sleep(0.08)
    await g.js("window.__V=[];window.__AU=[];window.__TO=[];window.__VM='CELL'")
    # fixed talk: up to 6 VOICED lines from ch1m1 (INTRO fallback if empty)
    talk = json.loads(await g.js("""JSON.stringify((()=>{const S=window.__HN_STORY__;
      const m=((S.CHAPTERS[0]||{}).missions||[])[0];
      const A=x=>Array.isArray(x)?x:[];
      const src=[].concat(A(m&&m.pre),A(m&&m.intro),A(m&&m.fail),A(m&&m.success),A(S.INTRO.lines));
      const ok=src.filter(l=>GH.voice.has((l&&l.sp)||'',(l&&l.vi)!=null?l.vi:String(l)));
      return ok.slice(0,8).map(l=>({sp:(l&&l.sp)||'',vi:(l&&l.vi)!=null?l.vi:String(l)}));})())"""))
    print('TALK', len(talk), 'lines', flush=True)
    await g.js("GH.story.talk(%s)" % json.dumps(talk))
    await asyncio.sleep(0.4)
    gap = SPEED_S[sp]
    t0 = time.time()
    while time.time() - t0 < 60:
        u = json.loads(await g.js("JSON.stringify(PILOT.ui())") or '{}')
        if not u.get('dlg'): break
        if u['dlg'].get('ch'):
            await g.js("PILOT.tap('Digit1')"); await asyncio.sleep(0.2); continue
        if sp == 'normal':
            for _ in range(80):                            # read at listening pace
                if not await g.js("window.__AUbusy()"): break
                await asyncio.sleep(0.1)
            await asyncio.sleep(0.25)
        await g.js("PILOT.tap('Enter')")                   # ONE Enter per line
        if gap:
            await asyncio.sleep(gap)                       # fast: 0.8 s, mash: 0.15 s
        else:
            for _ in range(60):                            # normal: let the line finish
                if not await g.js("window.__AUbusy()"): break
                await asyncio.sleep(0.1)
    res = json.loads(await g.js("JSON.stringify({V:window.__V,AU:window.__AU,AUA:window.__AUA})"))
    json.dump(res, open(os.path.join(OUT, 'voice_raw_%s_%s_%s.json' % (os.environ.get('TAG', 'x'), sp, delay)), 'w'), ensure_ascii=False)
    says = [v for v in res['V'] if v['k'] == 'say' and v['vi']]
    # attribute AUs to says by id with a forward pointer: each line's Audio is
    # created BEFORE its say() (prepare/prepareAll reuse), so the hook's in-call
    # au index misses it. AUs are created in line order.
    au_list = res['AU']
    aua_list = res.get('AUA') or []
    used = [False] * len(au_list)
    used2 = [False] * len(aua_list)
    n = len(says)
    started = 0
    whole = 0
    pairs = []
    for v in says:
        a = None
        for j, rec in enumerate(au_list):
            if not used[j] and rec['id'] == v['id']:
                a = rec; used[j] = True; break
        if a is None:
            # cache replay: element created before the clear (prepareAll/intro);
            # count it only if 'playing' fired right after this say()
            for j, rec in enumerate(aua_list):
                if not used2[j] and rec['id'] == v['id'] and rec.get('lp') and v['t'] <= rec['lp'] < v['t'] + 10000:
                    a = rec; used2[j] = True; break
        pairs.append((v, a))
        if a is None: continue
        if a['play'] >= 0: started += 1
        if a['end'] >= 0: whole += 1
        elif a['cut'] and a['cut']['d'] and a['cut']['ct'] / a['cut']['d'] >= 0.95: whole += 1
    for v, a in pairs:
        print('SAY', v['sp'][:14], '|', v['vi'][:30], 'ret', v['ret'],
              'play', a and a['play'], 'end', a and a['end'], 'err', a and a['err'],
              'cut', a and a['cut'], flush=True)
    row = {'sp': sp, 'delay': delay, 'lines': n, 'withVoice': started,
           'pctVoice': round(100 * started / n) if n else 0,
           'whole': whole, 'pctWhole': round(100 * whole / n) if n else 0}
    print('CELL', json.dumps(row), flush=True)
    return row

async def run(g):
    rows = []
    for sp in SPEEDS:
        await g.send('Fetch.enable', patterns=[{'urlPattern': '*assets/voice/*', 'requestStage': 'Request'}])
        task = asyncio.create_task(fetch_pump(g, DELAY))
        try:
            rows.append(await one_cell(g, sp, DELAY))
        finally:
            task.cancel()
            await g.send('Fetch.disable')
    json.dump(rows, open(os.path.join(OUT, 'voice_speed_%s_%s_%s.json' % (os.environ.get('TAG', 'x'), '-'.join(SPEEDS), DELAY)), 'w'))
    print('SPEEDS_DONE', json.dumps(rows), flush=True)
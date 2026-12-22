# ending.py — playtest the story ending cinematic in the REAL game (CHOI_THAT.md).
# Run via play.py, same as missions:
#   ENDING=watch OUT=/tmp/rend timeout 150 python3 tools/studio/play.py tools/studio/ending.py
#   ENDING=skip  OUT=/tmp/rend_skip timeout 150 python3 tools/studio/ending.py
# watch: seed a fully-done save, let maybeEnding() fire, then press real Enter keys
#        through court -> cell -> visit -> screen -> credits (screenshots per stage).
# skip:  same seed, but press Escape once — the cinematic must bail out cleanly.
# Needs CHAPTERS.length === 10 in story_data.js (temp stub chapters 7-10 for Q1's test).
import asyncio, json, math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

MODE = os.environ.get('ENDING', 'watch')
ALL_IDS = "import(new URL('src/addons/story_data.js',location.href).href).then(m=>JSON.stringify(m.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id))))"

async def info(g):
    return json.loads(await g.js("JSON.stringify(GH.storyEnding.debug.info())"))

async def run(g):
    await patched(g, os.environ['GAME'])
    n = await g.js("import(new URL('src/addons/story_data.js',location.href).href).then(m=>m.CHAPTERS.length)")
    assert n == 10, 'ending gate needs 10 chapters, story_data.js has %s' % n
    ids = json.loads(await g.js(ALL_IDS))
    print('missions:', len(ids), 'mode:', MODE)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    # a player skips the intro with Enter; then the save says "story 100% done"
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0" % json.dumps(ids))
    # a fully-done save opens on the chapter card — a player dismisses it with Enter
    for _ in range(60):
        if await g.js("GH.story.debug.info().phase") != 'card':
            break
        await g.key('Enter'); await g.js("for(let i=0;i<10;i++)__step(1/60); void 0")
    await g.js("for(let i=0;i<30;i++)__step(1/60); void 0")
    sv0 = json.loads(await g.js("JSON.stringify(GH.story.debug.info())"))
    print('story after load:', json.dumps({k: sv0[k] for k in ('phase', 'cur', 'next', 'ending', 'introSeen')}),
          'done:', len(sv0['done']))
    i0 = await info(g)
    assert i0.get('active'), 'ending did not fire: %s' % i0
    print('ending fired:', json.dumps({k: i0[k] for k in ('stage', 'kind', 'years', 'branch') if k in i0}))
    await snap(g, 'end_00_fired')

    # walk the cinematic with real key events, screenshot every stage we reach
    seen, t0 = [], time.time()
    while time.time() - t0 < 100:
        i = await info(g)
        if not i.get('active'):
            break
        if i['stage'] not in seen:
            seen.append(i['stage'])
            print('stage %d/%s (%s)' % (len(seen), i['stage'], i['kind']))
            await snap(g, 'end_%02d_%s' % (len(seen), i['stage']))
            if i['kind'] == 'credits' and MODE == 'watch':
                # let the Phây wall scroll itself for ~8s, then shoot mid-credits
                await g.js("for(let k=0;k<240;k++)PILOT.frames(1/30); void 0")
                await snap(g, 'end_%02d_credits_scrolled' % len(seen))
                continue  # no Enter here — scrolling runs to the end by itself
        if MODE == 'skip':
            await g.key('Escape')
        else:
            await g.key('Enter')
        await asyncio.sleep(0.05)
    print('stages seen:', seen)

    # verify the finish state + clean return to free roam
    fin = await info(g)
    sv = json.loads(await g.js("JSON.stringify(GH.story.debug.info())"))
    dom = json.loads(await g.js("JSON.stringify({root:!!document.querySelector('#se-root'),disp:(document.querySelector('#se-root')||{style:{}}).style.display,paused:GH.state.paused,active:GH.storyEnding.active})"))
    print('finish:', json.dumps(fin)[:600])
    print('save.ending:', sv['ending'], '| overlay:', json.dumps(dom))
    assert fin.get('done') and not fin.get('active'), 'cinematic never finished'
    assert fin.get('skipped') == (MODE == 'skip'), 'skip flag wrong for mode %s' % MODE
    assert sv['ending'] is True, 'save.ending not set'
    assert dom['disp'] == 'none' and not dom['active'], 'overlay still up after finish'
    assert dom['paused'] is False, 'game left paused after cinematic'
    # free roam: the scooter still drives
    p0 = json.loads(await g.js("JSON.stringify(PILOT.pos())"))
    await g.js("PILOT.hold('KeyW',true); for(let i=0;i<120;i++)__step(1/60); PILOT.hold('KeyW',false); void 0")
    p1 = json.loads(await g.js("JSON.stringify(PILOT.pos())"))
    moved = math.hypot(p1['x'] - p0['x'], p1['z'] - p0['z'])
    print('free-roam move: %.1fm' % moved)
    assert moved > 1.0, 'player cannot move after the ending'
    await snap(g, 'end_99_freeroam')
    print('ENDING %s OK' % MODE)
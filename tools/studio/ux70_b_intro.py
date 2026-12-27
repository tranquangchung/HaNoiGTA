# VIEC code70: bug code68 #6 (report-only): B bị nuốt im lặng trong cutscene.
# Trước: pressing B during story intro/chapter card = zero feedback.
# Sau: one-line remindB toast, no rule/dialogue change (reuse existing strings).
# Chay: OUT=../anh SIZE=1280,720 TAG=u70 timeout 90 python3 -u tools/studio/play.py tools/studio/ux70_b_intro.py
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
P = os.environ.get('TAG', 'x')
TOAST = "[...document.querySelectorAll('.sh-toast')].map(t=>t.innerText.replace(/\\n/g,' | '))"
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();for(let i=0;i<30;i++)__step(1/60)")
    ph = await g.js("GH.story.debug.info().phase")
    print('phase after start:', ph)
    # B during intro must answer with a toast (remindB), not silence
    await g.key('KeyB')   # toast may queue BEHIND onboarding tips -> poll for it
    got = []
    for _ in range(12):
        await asyncio.sleep(1)
        ts = await g.js(TOAST)
        got += [t for t in ts if 'Đang bận' in t and t not in got]
    print('toast after B in intro:', got or (await g.js(TOAST)))
    print('intro still playing?', await g.js("GH.story.debug.info().phase"))
    await asyncio.sleep(.3); await snap(g, P + '_01_b_intro')
    # advance to chapter card ('card' phase) and try B there too
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.tap('Enter');for(let i=0;i<20;i++)__step(1/60)}")
    print('phase now:', await g.js("GH.story.debug.info().phase"))
    await g.js("for(let i=0;i<60;i++)__step(1/60)")
    await g.key('KeyB'); await g.js("for(let i=0;i<20;i++)__step(1/60)")
    print('toast after B on card:', await g.js(TOAST))
    await asyncio.sleep(.3); await snap(g, P + '_02_b_card')
    print('--- console'); [print(l) for l in g.logs[:8]]
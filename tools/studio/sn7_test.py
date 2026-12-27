# code54 VIEC #7: (a) no junction carries two plates of streets that miss each
# other — every pair of plates within 12 m must be a row x col pair of the same
# lattice corner or the same ring street; (b) diacritics on "PHỐ HÀNG BỒ" /
# "PHỐ HÀNG BẠC" — close-up shots, judged by eye. One line: PASS | FAIL.
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<6;i++){const inf=GH.story.debug.info();if(inf.cur)GH.story.debug.complete(inf.cur);PILOT.frames(5)}"
SHOT = """(()=>{const c=GH.player.camera;c.fpv=true;c.pitch=.06;c.snap=true;GH.player.teleport(%f,%f,%f);for(let i=0;i<30;i++){c.yaw=%f;__step(1/60)}__render();return 1})()"""


async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    bad = []
    info = await g.js("(()=>{const a=GH.addons.find(a=>a.id==='streetnames');return a?a.info:null})()")
    if not info:
        print('== sn7: FAIL (no plate info)'); return
    n = len(info)
    if n != 208: bad.append('plates %d != 208' % n)
    # cluster plates by centre distance; within a cluster the names must be compatible
    for a in range(n):
        for b in range(a + 1, n):
            pa, pb = info[a], info[b]
            d = ((pa['x'] - pb['x']) ** 2 + (pa['z'] - pb['z']) ** 2) ** .5
            if d > 12: continue
            ka, kb = pa['k'], pb['k']
            ok = (ka == kb) or (ka and kb and ka[0] != kb[0]) or (not ka and not kb and pa['n'] == pb['n'])
            if not ok:
                bad.append('junction(%.1f,%.1f): %s + %s' % (pa['x'], pa['z'], pa['n'], pb['n']))
    # each lattice corner carries exactly one row + one col plate
    from collections import Counter
    cnt = Counter(p['k'] for p in info if p['k'])
    for j in range(10):
        for i in range(10):
            if cnt['r%d' % j] != 10 or cnt['c%d' % i] != 10:
                bad.append('corner coverage r%d=%d c%d=%d' % (j, cnt['r%d' % j], i, cnt['c%d' % i]))
                break
    # close-ups: HÀNG BẠC (row plate, corner 3x2) and HÀNG BỒ (col plate, corner 3x2)
    for nm, x, z, h in [('bac', 502.7, -190.2, 0.0), ('bo', 515.9, -177.0, -1.5708)]:
        await g.js(SHOT % (x, z, 1.7, h)); await asyncio.sleep(.3)
        await g.js("__run=true"); await asyncio.sleep(.4); await g.js("__run=false;__render()")
        await g.shot('sn7_%s' % nm)
    print('plates', n, 'clusters-ok' if not bad else bad[:8])
    print('== sn7:', 'PASS' if not bad else 'FAIL')
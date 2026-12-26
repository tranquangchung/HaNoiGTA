# VIEC code48: save cũ (schema trước thay đổi) nạp không lỗi.
# Chạy: timeout 90 python3 -u tools/studio/play.py tools/studio/save48_test.py
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
# schema cũ: chỉ money/done/lang/muted — không có weapon/helmet
OLD = "localStorage.setItem('hanoi36_save',JSON.stringify({money:12345,done:['ch1m1','ch2m6'],lang:'vi',muted:false}))"

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    mark = len(g.logs)
    # the leaving page's visibilitychange -> saveGame() would overwrite the
    # fixture, so plant it at document-start of the new page instead
    await g.send('Page.addScriptToEvaluateOnNewDocument', source=OLD)
    await g.send('Page.navigate', url=os.environ['GAME'])
    ready = await g.until('window.ready===true', 90)
    ck('reload với save cũ: ready', ready is not None, ready)
    await g.js("window.__run=false")
    money = await g.js("(()=>{for(let i=0;i<120;i++)__step(1/60);return GH.player.state.money})()")
    ck('save cũ: tiền 12.345₫ áp dụng', money == 12345, money)
    newlogs = [l for l in g.logs[mark:] if l.startswith('EXC') or l.startswith('HTTP')]
    ck('save cũ: không exception/HTTP lỗi khi nạp', not newlogs, newlogs[:5])

async def main(g):
    await run(g)
    p = sum(1 for _, ok in R if ok)
    print('== save48: %d/%d PASS' % (p, len(R)), flush=True)

if __name__ == '__main__':
    asyncio.run(main)
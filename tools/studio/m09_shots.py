"""m09_shots.py — dep09: chụp ảnh nhiệm vụ ch2m9 cho vòng làm đẹp hình.
Giống goat_test.win_run/lose_run nhưng phần vào nhiệm vụ bấm Enter liên tục
trong lúc chờ giver (đỡ kẹt thoại sự kiện đường phố mở giữa chừng).
Env: BR=win|lose (mặc định win)."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import goat_test as GT

SCENE_ON = GT.SCENE_ON
CAM_GOAT = GT.CAM_GOAT
GOAT_H = GT.GOAT_H


async def wait_taps(g, expr, t=25):
    """chờ expr True, trong lúc chờ bấm Enter đóng thoại lạ (không assertion)."""
    end = asyncio.get_event_loop().time() + t
    while asyncio.get_event_loop().time() < end:
        v = await g.js(expr)
        if v is True:
            return True
        await g.js("(function(){const i=GH.story.debug.info();"
                   "if(i.phase==='talk')PILOT.tap('Enter');return 1;})()")
        await asyncio.sleep(0.3)
    return False


async def my_start(g):
    await g.js('ghStart()')
    if GT.GFX:
        await g.js("(GH.addons.find(a=>a.id==='perf')||{setQuality:function(){return 'no-perf';}}).setQuality('%s')||'ok'" % GT.GFX)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    ALLT = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"))
    prev = ALLT[:ALLT.index('ch2m9')]
    await g.js("GH.story.debug.load({introSeen:true,done:%s}); void 0" % json.dumps(prev))
    okq = await wait_taps(g, "(function(){const i=GH.story.debug.info();"
                             "return i.giver==='ch2m9'&&i.giverPos!=null;})()", 25)
    assert okq, 'giver ch2m9 không xuất hiện'
    ox, oz = GT.APPOS[GT.AP % 3]
    await g.js("""(()=>{const q=GH.story.debug.info().giverPos;const P=GH.player;
P.state.x=q.x+%d;P.state.z=q.z+%d;P.state.y=0;P.state.speed=0;P.state.vx=P.state.vz=0;
const v=P.state.vehicle;if(v){v.state.x=q.x+%d;v.state.z=q.z+%d;v.state.speed=0;v.state.vx=v.state.vz=0;}})()""" % (ox, oz, ox, oz))
    for _ in range(10):
        if await g.js("GH.story.debug.info().nearGiver") is True:
            break
        await g.js("PILOT.tapE(); for(let i=0;i<30;i++)__step(1/60); void 0")
        await asyncio.sleep(0.2)
    await g.js("PILOT.tap('KeyQ'); void 0")
    assert await GT.wait_js(g, "(async()=>{for(let i=0;i<300;i++){const f=GH.story.debug.info();"
        "const s=GH.story.debug.state()||{};if(f.phase==='active'||s.asking===true)return true;"
        "PILOT.frames(0.2);PILOT.tap('Enter');await new Promise(r=>setTimeout(r,25));}return false})()", 30), 'không bắt đầu được mission'
    assert await GT.wait_js(g, SCENE_ON, 5), 'cảnh không mount'
    assert await GT.wait_js(g, CAM_GOAT, 5), 'freeCam không bật'
    print('START ok (m09_shots)')


GT.to_giver_and_start = my_start


async def run(g):
    await patched(g, os.environ['GAME'])
    if os.environ.get('BR', 'win') == 'lose':
        await GT.lose_run(g)
    else:
        await GT.win_run(g)
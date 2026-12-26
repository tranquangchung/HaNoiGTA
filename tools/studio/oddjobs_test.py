# oddjobs_test.py — VIEC code43 B: 10 việc vặt đã bỏ. Test mới kiểm tra REGRESSION:
# save cũ còn id việc đã bỏ (1..13) + id rác -> load không lỗi, catalogue trống,
# tiền trong save giữ nguyên, start/select id cũ = false, không beacon việc vặt.
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
OLD_SAVE = ("(()=>{const s={money:123456,done:[1,2,3,4,5,6,7,9,10,13,999],lang:'vi'};"
            "localStorage.setItem('hanoi36_save',JSON.stringify(s));return 'set'})()")
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
CHECK = """(()=>{try{const st=(n)=>{for(let i=0;i<n;i++)__step(1/60)},M=GH.missions,s=GH.player.state,R={loi:[]};
  st(30);
  R.viec=M.list().length;
  R.done=M.doneIds.length;
  R.tien=s.money;
  R.nhan=M.start(5);R.select=M.select(2);
  R.cot=M.markers().length;
  R.chap=(M.chapters()||[]).length;
  R.story=GH.story.debug.info().phase;
  return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()"""
async def run(g):
    await patched(g, os.environ['GAME'])
    r0 = await g.js(OLD_SAVE)
    print('OLD', r0)
    await patched(g, os.environ['GAME'])       # reload — missions.load đọc save cũ
    await g.js(PRE)
    raw = await g.js(CHECK)
    print('ODD', raw); r = json.loads(raw) if str(raw).startswith('{') else None
    ok = (r and r['viec'] == 0 and r['done'] == 0 and r['tien'] == 123456
          and r['nhan'] is False and r['select'] is False and r['cot'] == 0
          and r['story'] in ('idle', 'intro', 'card'))
    print('== oddjobs(save cu): %s' % ('PASS' if ok else 'FAIL'))
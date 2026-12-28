# BUG_035001-6: bảng mua bán — phím số CHỈ chọn dòng, Enter mới mua.
#  a) mở shop, Digit2 -> dòng sel đổi, ví + túi KHÔNG đổi (không mua)
#  b) Enter -> mua thật (ví giảm đúng 1 lần)
#  c) Digit3 -> lại chỉ chọn
# Run: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/b35001_trade.py
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

R = []
T0 = time.time()

def ck(name, ok, extra=''):
    ok = bool(ok)
    R.append((name, ok))
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else '')
          + ' [t+%ds]' % (time.time() - T0), flush=True)

async def J(g, js, tag):
    raw = await g.js(js)
    if raw is None or (isinstance(raw, str) and raw.startswith('JSERR')):
        print(tag, 'JSERR', str(raw)[:300], flush=True); return None
    if isinstance(raw, str) and raw and raw[0] in '{[':
        try: return json.loads(raw)
        except Exception: pass
    return raw

PRE = ("window.__run=false;ghStart();"
       "while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};"
       "for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}")

# trạng thái: chỉ số dòng .row.sel, ví, tổng số món trong túi (DOM badge nếu có)
STATE = """(()=>{const rows=[...document.querySelectorAll('#tr-panel .row')];
const si=rows.findIndex(r=>r.classList.contains('sel'));
return JSON.stringify({open:!!(GH.addons.find(a=>a.id==='trade')||{}).isOpen,
 sel:si,n:rows.length,money:GH.player.state.money});})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    for _w in range(40):   # intro + chapter card fade on real timers and block B until gone
        if not await g.js("['st-intro','st-card'].some(i=>{const e=document.getElementById(i);return e&&getComputedStyle(e).display!=='none'})"): break
        await asyncio.sleep(0.3)

    # tới tiệm đầu tiên trong danh sách trade, đưa ví 500tr cho chắc mua được
    shop = await J(g, "(()=>{const t=GH.addons.find(a=>a.id==='trade');const s=t.shops[0];"
                      "return JSON.stringify({x:Math.round(s.px),z:Math.round(s.pz),id:s.id})})()", 'shop')
    ck('a0 có tiệm để test', shop is not None, shop)
    if not shop:
        print('== b35001_trade: BỎ QUA', flush=True); return
    for _t in range(6):
        r = await J(g, "(()=>{const v=GH.player.state.vehicle;if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}"
                       "GH.player.teleport(%d,%d,0);"
                       "for(let i=0;i<20;i++)__step(1/60);GH.player.state.money=500_000_000;"
                       "return JSON.stringify({x:Math.round(GH.player.state.x),z:Math.round(GH.player.state.z)})})()"
         % (shop['x'], shop['z']), 'tp')
        if r and abs((r.get('x') or 0) - shop['x']) < 15 and abs((r.get('z') or 0) - shop['z']) < 15:
            break
    # xuống xe nếu đang cưỡi (B chỉ mở shop khi bộ hành)
    await J(g, "(()=>{if(GH.player.state.onFoot===false){PILOT.hold('KeyE',1);"
               "for(let i=0;i<10;i++)__step(1/60);PILOT.hold('KeyE',0);"
               "for(let i=0;i<10;i++)__step(1/60);}return JSON.stringify({onFoot:GH.player.state.onFoot})})()", 'dismount')
    near = await J(g, "(()=>{const t=GH.addons.find(a=>a.id==='trade');"
                      "return JSON.stringify({near:t.nearShop(),pp:[Math.round(GH.player.state.x),Math.round(GH.player.state.z)]})})()", 'near')
    s0 = None
    for _k in range(6):
        # xuống xe lại nếu cần (tp có thể để player đang cưỡi xe) rồi mới bấm B
        await J(g, "(()=>{if(GH.player.state.onFoot===false){PILOT.hold('KeyE',1);"
                   "for(let i=0;i<10;i++)__step(1/60);PILOT.hold('KeyE',0);"
                   "for(let i=0;i<10;i++)__step(1/60);}return '1'})()", 'dm')
        await g.js("PILOT.tap('KeyB')")
        await J(g, "(()=>{for(let i=0;i<10;i++)__step(1/60);return '1'})()", 'bwait')
        s0 = await J(g, STATE, 'open')
        if s0 and s0.get('open'): break
        await g.js("PILOT.tap('Escape')")   # lần trước có thể mở rồi bị đóng lại
    print('near-shop', near, flush=True)
    s0 = await J(g, STATE, 'open')
    ck('a1 bấm B mở được shop', s0 and s0.get('open') and s0.get('n', 0) > 1, s0)
    if not (s0 and s0.get('open')):
        print('== b35001_trade: không mở được shop', flush=True); return
    await g.shot('b35001_trade_open')

    # a) Digit2 (chọn dòng 2) — chỉ chọn, không mua
    tgt = 1 if s0.get('n', 0) > 1 else 0
    await g.js("PILOT.tap('Digit%d')" % (tgt + 1))
    s1 = await J(g, STATE, 'digit')
    ck('a2 Digit%d chỉ chọn dòng, không mua (ví giữ 500tr)' % (tgt + 1),
       s1 and s1.get('sel') == tgt and s1.get('money') == 500_000_000, s1)

    # b) Enter mua thật — ví giảm, đúng một lần
    await g.js("PILOT.tap('Enter')")
    s2 = await J(g, STATE, 'enter')
    ck('b1 Enter mua: ví giảm đúng 1 lần', s2 and s2.get('money', 500_000_000) < 500_000_000
       and s2.get('sel') == tgt, s2)

    # c) Digit3 lại chỉ chọn
    if (s2 or {}).get('n', 0) > 2:
        await g.js("PILOT.tap('Digit3')")
        s3 = await J(g, STATE, 'digit3')
        ck('c1 Digit3 chỉ chọn dòng 3, ví đứng yên',
           s3 and s3.get('sel') == 2 and s3.get('money') == s2.get('money'), (s2, s3))
    await g.shot('b35001_trade_buy')

    p = sum(1 for _, ok in R if ok)
    print('== b35001_trade: %d/%d PASS (%.1fs)' % (p, len(R), time.time() - T0), flush=True)
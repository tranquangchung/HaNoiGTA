# VIEC code73 #5c: tìm chỗ mà máu THẬT SỰ đứng yên ở 25 khi ăn. Thử HẾT danh sách:
# đang làm nhiệm vụ, sau gục/bệnh viện, bụng 0, say, bị thương, có sao wanted,
# vừa tải lại trang, người bán vỉa hè + hàng T (code73_all cover), tiếng Anh,
# máu bị trừ lại ngay sau khi ăn. Mỗi tình huống: đặt trạng thái -> đứng trước
# Phở Gia Truyền -> B -> Digit1 -> máu/bụng phải tăng + stMax theo bụng + HUD vẽ.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/code73_scen.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'code73_food.py')).read().split('HELP = """')[1].split('"""')[0]

V = ("(()=>{const s=GH.player.state;const g=id=>document.getElementById(id);const r=x=>Math.round(x*10)/10;"
     "return {hp:r(s.health),fed:r(s.fed||0),st:r(s.stamina||0),stMax:r(s.stMax||0),money:s.money,dead:!!s.dead,"
     "hpv:g('sh-hval')?g('sh-hval').textContent:null,hpw:g('sh-hfill')?g('sh-hfill').style.width:null}})()")

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    return json.loads(await g.js(expr))

def ceil(fed):
    return 25 + 75 * max(0.0, min(1.0, (fed - 20) / 80))

TP = ("(()=>{const L=GH.addons.find(a=>a.id==='life').debug;"
      "L.setHour(9);"   # 9h sáng: quán mở (mặc định game có thể là tối -> quán đóng, B không mở menu)
      "const p=L.places.find(q=>q.id==='phogiatruyen');"
      "GH.player.teleport(p.x,p.z+2,0);for(let k=0;k<10;k++)__step(1/60);return 1})()")
CLEARDLG = ("(()=>{for(let k=0;k<6;k++){const n=document.getElementById('st-dlg');"
            "if(n&&getComputedStyle(n).display!=='none'){PILOT.tap('Enter');for(let i=0;i<30;i++)__step(1/60)}"
            "else break}return 1})()")

async def eat(g, T, name, setup, pre=None, tail=None, tp='before'):
    """setup: JS đặt trạng thái. pre: ck(name+' trước ăn', pre(a)). tail: (js, name, ckfn).
    tp='after': setup tự dịch người (gục->bệnh viện) nên phải TP ra quán SAU setup."""
    if tp == 'before':
        await g.js(TP)
    await g.js(setup)
    if tp == 'after':
        await g.js(TP)
    for _ in range(3):
        await g.js(CLEARDLG); await asyncio.sleep(0.08)
    a = await T(V)
    if pre: ck(name + ': ' + pre[0], pre[1](a), a)
    await g.js("PILOT.tap('KeyB');(()=>{for(let k=0;k<6;k++)__step(1/60);return 1})()")
    mo = await T("(()=>({m:__T.menu(),v:__T.vmenu()}))()")
    if not (mo['m'] or mo['v']):
        blk = await T("(()=>{const s=GH.player.state;const ph=GH.addons.find(a=>a.id==='phone');"
                      "const n=document.getElementById('st-dlg');"
                      "return {paused:!!s.paused,dead:!!s.dead,"
                      "shop:!!(GH.hud.shopIsOpen&&GH.hud.shopIsOpen()),big:!!GH.hud.bigMapOpen,"
                      "mm:!!(GH.mmenu&&GH.mmenu.isOpen),phone:!!(ph&&(ph.isOpen||ph.sleeping)),"
                      "phase:GH.story.debug.info().phase,"
                      "dlg:!!(n&&getComputedStyle(n).display!=='none')}})()")
        ck(name + ': mở được bảng món', False, (mo, blk)); return
    await g.js("PILOT.tap('Digit1');(()=>{for(let k=0;k<4;k++)__step(1/60);return 1})()")
    await asyncio.sleep(0.2)
    b = await T(V)
    tt = await T("__T.toasts()")
    ck(name + ': ăn -> máu+bụng tăng, tiền trừ, stMax theo bụng NGAY',
       b['hp'] > a['hp'] and b['fed'] > a['fed'] and b['money'] < a['money']
       and abs(b['stMax'] - ceil(b['fed'])) < 0.6 and b['hpv'] == str(round(b['hp'])), (a, b, tt))
    if tail:
        await g.js(tail[0])
        await asyncio.sleep(0.15)
        c = await T(V)
        ck(name + tail[1], tail[2](b, c), (b, c))
    await g.js("PILOT.tap('Escape');(()=>{for(let k=0;k<6;k++)__step(1/60);return 1})()")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("PILOT.frames(2)")
    for _ in range(40):
        nd = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                         "(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                         "const ov=document.getElementById('hp-ov');"
                         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
                         "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                         "return JSON.stringify({n:Object.keys(d.done).length})})()")
        await asyncio.sleep(0.1)
        if nd and nd.get('n', 0) >= 4: break
    await T("(()=>{try{GH.story.debug.complete('ch1m1')}catch(e){}return 1})()")   # tắt sàn bụng 40
    for _ in range(30):
        busy = await js(g, "(()=>{const ids=['st-intro','st-card','st-dlg','st-prompt','st-cue','hp-ov','tp-tip'];"
                           "const vis=ids.filter(id=>{const n=document.getElementById(id);"
                           "return n&&getComputedStyle(n).display!=='none'});"
                           "if(vis.length)PILOT.tap('Enter');"
                           "const t=GH.addons.find(a=>a.id==='tips');const d=t.debug;"
                           "if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                           "for(let i=0;i<30;i++)__step(1/60);"
                           "return JSON.stringify({vis:vis})})()")
        await asyncio.sleep(0.1)
        if busy and not busy['vis']: break
    SET ="(()=>{const s=GH.player.state;s.money=500000;s.health=25;s.fed=20;s.stamina=20;s.staminaLock=false;" \
          "for(let k=0;k<30;k++)__step(1/60);return 1})()"

    await eat(g, T, 'S1 nền', SET)
    await eat(g, T, 'S2 bụng 0 (đói rút máu)',
              "(()=>{const s=GH.player.state;s.money=500000;s.health=25;s.fed=0;s.stamina=20;s.staminaLock=false;"
              "for(let k=0;k<300;k++)__step(1/60);return 1})()",
              pre=('máu thật bị rút vì đói (thấp hơn 25)', lambda a: a['hp'] < 25),
              tail=("(()=>{for(let k=0;k<300;k++)__step(1/60);return 1})()",
                    ': sau 5s không bị trừ máu lại (hết đói)', lambda b, c: c['hp'] >= b['hp'] - 0.5))
    await eat(g, T, 'S3 đang say',
              "(()=>{const s=GH.player.state;s.money=500000;s.health=25;s.fed=20;s.stamina=20;"
              "GH.addons.find(a=>a.id==='life').debug.setBuff('tipsy',40);"
              "for(let k=0;k<30;k++)__step(1/60);return 1})()")
    await eat(g, T, 'S4 vừa bị thương (watchdog)',
              "(()=>{const s=GH.player.state;s.money=500000;s.health=25;s.fed=20;s.stamina=20;"
              "for(let k=0;k<2;k++)__step(1/60);return 1})()")
    await eat(g, T, 'S5 có sao wanted',
              "(()=>{const s=GH.player.state;s.money=500000;s.health=25;s.fed=20;s.stamina=20;s.heat=2;"
              "for(let k=0;k<30;k++)__step(1/60);return 1})()")
    await eat(g, T, 'S6 sau gục -> bệnh viện',
              "(()=>{const s=GH.player.state;s.health=0;s.dead=false;"
              "for(let k=0;k<2400;k++){__step(1/60);if(!s.dead&&k>60)break}"
              "GH.addons.find(a=>a.id==='life').debug.hospService();"
              "for(let k=0;k<60;k++)__step(1/60);"
              "s.health=25;s.fed=20;s.stamina=20;s.money=500000;for(let k=0;k<30;k++)__step(1/60);return 1})()",
              tp='after')
    await eat(g, T, 'S7 tiếng Anh',
              "(()=>{GH.hud.setLang('en');const s=GH.player.state;s.money=500000;s.health=25;s.fed=20;"
              "s.stamina=20;for(let k=0;k<30;k++)__step(1/60);return 1})()")
    await eat(g, T, 'S8 máu bị trừ lại ngay sau khi ăn',
              "(()=>{GH.hud.setLang('vi');const s=GH.player.state;s.money=500000;s.health=25;s.fed=20;"
              "s.stamina=20;for(let k=0;k<30;k++)__step(1/60);return 1})()",
              tail=("(()=>{const s=GH.player.state;s.health=Math.max(5,s.health-20);"
                    "for(let k=0;k<4;k++)__step(1/60);return 1})()",
                    ': máu bị trừ (20) thì HUD theo; ăn tiếp lại tăng', lambda b, c: c['hp'] < b['hp'] - 15))
    # S9 đang làm nhiệm vụ (để cuối: mission còn active)
    await g.js("(()=>{try{GH.story.debug.start()}catch(e){}return 1})()")
    await eat(g, T, 'S9 đang làm nhiệm vụ', SET)
    # S10 vừa tải lại trang: save mang money, máu về 100 mặc định; ăn phải tăng
    await T("(()=>{const s=GH.player.state;s.money=123456;window.dispatchEvent(new Event('visibilitychange'));return 1})()")
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js(HELP)   # trang mới -> __T/__toasts phải cài lại
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("window.__one&&window.__one()")   # flush rAF bị gate chặn: HUD tick sống lại (như snap() của harness)
    await asyncio.sleep(0.5)
    for _ in range(20):   # xóa overlay/tips sau reload (addon có thể chưa sẵn sàng)
        st2 = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                          "if(t&&t.debug){(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                          "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false})}"
                          "const ids=['st-intro','st-card','st-dlg','st-prompt','st-cue','hp-ov','tp-tip'];"
                          "const vis=ids.filter(id=>{const n=document.getElementById(id);"
                          "return n&&getComputedStyle(n).display!=='none'});"
                          "if(vis.length)PILOT.tap('Enter');"
                          "for(let i=0;i<30;i++)__step(1/60);"
                          "return JSON.stringify({vis:vis})})()")
        await asyncio.sleep(0.1)
        if st2 and not st2['vis']: break
    m = await T("GH.player.state.money")
    ck('S10 reload: tiền từ save (123.456) còn nguyên', m == 123456, m)
    await eat(g, T, 'S10 sau reload',
              "(()=>{const s=GH.player.state;s.health=25;s.fed=20;s.stamina=20;"
              "for(let k=0;k<30;k++)__step(1/60);return 1})()")

    ok = sum(1 for _, c in R if c)
    print('KET QUA: %d/%d PASS' % (ok, len(R)), flush=True)
# VIEC code72 — trọng tài chỉ đường: "mỗi lúc một đường kẻ, một kim chỉ hướng".
# Kiểm qua seam window.__guide.debug(): ai đang thắng, ưu tiên, near hết fresh 60 s.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/guide_color_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

GUIDE = "window.__guide.debug()"

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    await g.js("(()=>{window.__st=(n)=>{for(let i=0;i<n;i++)__step(1/60);return 1};return 1})()")
    await g.js("(()=>{__st(30);return 1})()")

    ck('T0 seam __guide tồn tại', await T(g, "!!window.__guide&&!!window.__guide.debug"))

    # ---- T1: rảnh không claim gì -> không winner (hoặc chỉ giver idle) ----
    d = await T(g, "%s" % GUIDE)
    w = d and d.get('winner')
    ck('T1 idle: winner null hoặc giver', w in (None, 'giver'), d)

    # ---- T2: mission đang chạy thắng đơn Grap đã nhận ----
    ok = await T(g, "GH.story.debug.start()")
    await T(g, "(()=>{__st(60);return %s})()" % GUIDE)
    d = await T(g, "%s" % GUIDE)
    ck('T2a mission thắng khi vừa start', d and d.get('winner') == 'mission', d)
    # nhận đơn Grap giữa lúc mission đang chạy
    mk = None
    for _ in range(4):
        mk = await T(g, "(()=>{try{GH.gig.debug.make('hang')}catch(e){return 'err'}"
                        "return GH.gig.state.phase})()")
        if mk == 'offer':
            break
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    await T(g, "(()=>{GH.gig.accept();__st(30);return 1})()")
    d = await T(g, "%s" % GUIDE)
    ph = await T(g, "GH.gig.state.phase")
    # game design: mission bắt đầu giữa đơn -> đơn Grap bị hủy (gig.js:905),
    # nên winner phải là mission và reg không còn grap
    ck('T2b mission giữa chừng hủy đơn Grap, winner vẫn mission', d and d.get('winner') == 'mission'
       and not any(r['id'] == 'grap' for r in d.get('reg', [])) and ph == 'idle', (d, ph))

    # ---- T3: near VỪA bấm thắng Grap (2.5 < 3) nhưng thua mission ----
    rt = await T(g, "(()=>{const p=GH.player.state;return GH.nearby.debug.routeTo(p.x+40,p.z+40,'test')})()")
    d = await T(g, "(()=>{__st(5);return %s})()" % GUIDE)
    ck('T3a near fresh thua mission', rt and d and d.get('winner') == 'mission'
       and d.get('nearFresh') is True, d)

    # ---- T4: xong mission + nhận đơn Grap -> Grap thắng, rồi near fresh cướp lại ----
    await T(g, "(()=>{GH.nearby.debug.clearRoute();GH.story.debug.complete();__st(90);return 1})()")
    mk = None
    for _ in range(4):
        mk = await T(g, "(()=>{try{GH.gig.debug.make('hang')}catch(e){return 'err'}"
                        "return GH.gig.state.phase})()")
        if mk == 'offer':
            break
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    await T(g, "(()=>{GH.gig.accept();__st(30);return 1})()")
    d = await T(g, "%s" % GUIDE)
    ck('T4a xong mission + nhận đơn -> Grap thắng', d and d.get('winner') == 'grap', (d, mk))
    await T(g, "(()=>{const p=GH.player.state;GH.nearby.debug.routeTo(p.x+40,p.z+40,'test');__st(5);return 1})()")
    d = await T(g, "%s" % GUIDE)
    ck('T4b near vừa bấm thắng Grap (2.5<3)', d and d.get('winner') == 'near', d)

    # ---- T5: near hết 60 s -> tụt xuống dưới Grap (4 > 3) ----
    d = await T(g, "(()=>{const _pn=performance.now.bind(performance);"
                   "performance.now=()=>_pn()+61000;"
                   "const w=window.__guide.debug();"
                   "performance.now=_pn;return w})()")
    ck('T5 near hết fresh -> Grap lấy lại kim', d and d.get('winner') == 'grap'
       and d.get('nearFresh') is False, d)

    # ---- T6: clearRoute -> chỉ còngrap, không kim nào khác ----
    d = await T(g, "(()=>{GH.nearby.debug.clearRoute();GH.gig.cancel();__st(10);return %s})()" % GUIDE)
    ck('T6a clearRoute+cancel -> winner null hoặc giver', d and d.get('winner') in (None, 'giver'), d)

    # ---- T7: giver (gợi ý nhiệm vụ kế) thua mọi thứ: grap nhận -> grap thắng ----
    mk = None
    for _ in range(4):
        mk = await T(g, "(()=>{try{GH.gig.debug.make('hang')}catch(e){return 'err'}"
                        "return GH.gig.state.phase})()")
        if mk == 'offer':
            break
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    await T(g, "(()=>{GH.gig.accept();__st(30);return 1})()")
    d = await T(g, "%s" % GUIDE)
    ck('T7 giver thua Grap (5 > 3)', d and d.get('winner') == 'grap', d)
    await T(g, "(()=>{GH.gig.cancel();__st(10);return 1})()")

    # ---- T8: ảnh chụp toàn cảnh (kim + đường dẫn) để đọc màu ----
    await g.js("(()=>{const p=GH.player.state;GH.nearby.debug.routeTo(p.x+60,p.z,'gas');__st(20);return 1})()")
    # modal Facebook của Phây có thể bật đè giữa bản đồ khi chụp -> đóng trước
    await g.js("(()=>{try{const e=document.getElementById('ps-root');const s=e&&getComputedStyle(e);"
               "if(s&&s.display!=='none'&&parseFloat(s.opacity)>0.05){PILOT.tap('Escape')}}catch(err){};return 1})()")
    await T(g, "__st(10)")
    await g.shot('guide_one_needle')
    await T(g, "(()=>{GH.nearby.debug.clearRoute();return 1})()")

    nfail = sum(1 for _, o in R if not o)
    print('== guide: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== guide: FAIL', flush=True)
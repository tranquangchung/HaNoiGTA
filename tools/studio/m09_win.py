"""m09_win.py — dep09: chụp ảnh ch2m9 theo luồng THẬT hiện nay (goat_test.py
đã cũ: pick/asking không còn trong src). Luồng: thoại row 2 câu (slam,
pointMe) -> nhảy SIUUU (roHop/landAt) -> đá luân lưu 2 thủ môn (st.ll).
Ảnh .jpg có lớp DOM (thoại, chữ SIUUU) qua snap_frozen; ảnh .png framebuffer
qua cap_gl. Env: BR=win|lose, AP=0..2.
Chạy từ game/: env BR=win OUT=../anh/v1win bash ../../chay.sh ../anh/v1win tools/studio/m09_win.py"""
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import goat_test as GT
import m09_shots as MS
from m09_shots import wait_taps
from ll_shot import llx, step, step_until, close_talk, close_dlg, snap_frozen

SCENE_ON = MS.SCENE_ON
CAM_GOAT = MS.CAM_GOAT


async def my_start2(g):
    """như m09_shots.my_start nhưng sau khi bấm Q KHÔNG bấm Enter gì thêm:
    thoại row dừng chờ người bấm nên còn bắt được đúng lúc đập bàn (slam)."""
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
    # Q mở thoại giới thiệu của bà Tư (chưa có st) — bấm Enter đóng nó, nhưng
    # NGừng ngay khi st.part==='row' để còn bắt được câu đập bàn (slam)
    # poll từ PYTHON bằng lệnh sync nhỏ: máy chậm làm vòng lặp in-page (setTimeout
    # 25 ms nối đuôi nhau) vượt trần 90 s của CDP (r18, r19 treo ở đây)
    ok = False
    end = time.time() + 400   # máy đông: mỗi lệnh CDP có thể mất cả phút, đừng suicide sớm
    nerr = 0
    while time.time() < end:
        try:
            v = await g.js("(()=>{try{const s=GH.story.debug.state()||{};"
                "const f=GH.story.debug.info();return [f.phase,s.part||''].join('|');}catch(e){return 'err';}})()")
        except Exception as e:
            nerr += 1
            print('poll err (lần %d):' % nerr, repr(e)[:120])
            if nerr > 4:
                raise
            await asyncio.sleep(2)
            continue
        if isinstance(v, str):
            if v.endswith('|row'):
                ok = True
                break
            if v.startswith('talk'):
                try:
                    await g.js("PILOT.tap('Enter'); void 0")
                except Exception as e:
                    nerr += 1
                    print('tap err (lần %d):' % nerr, repr(e)[:120])
                    if nerr > 4:
                        raise
        await asyncio.sleep(0.4)
    assert ok, 'mission không vào phần row'
    assert await GT.wait_js(g, SCENE_ON, 6), 'cảnh goat_scene không mount'
    assert await GT.wait_js(g, CAM_GOAT, 6), 'freeCam không bật'
    print('START ok (m09_win)')


GT.to_giver_and_start = my_start2


async def cap_gl(g, name):
    """đóng băng + render rồi chụp framebuffer GL (.png, không có lớp DOM)."""
    await g.js("GH.state.paused=true;void 0")
    await g.js("for(let i=0;i<2;i++)window.__render();void 0")
    await GT.glsnap(g, name)
    await g.js("GH.state.paused=false;void 0")


async def tap_until(g, expr, t=20):
    """bấm Enter qua thoại cho tới khi expr đúng — poll từ python, lệnh sync nhỏ."""
    end = time.time() + t
    while time.time() < end:
        v = await g.js("(()=>{try{return !!(%s);}catch(e){return false;}})()" % expr)
        if v is True:
            return True
        f = await g.js("(()=>{try{return GH.story.debug.info().phase;}catch(e){return '';}})()")
        if f == 'talk':
            await g.js("PILOT.tap('Enter'); void 0")
        await asyncio.sleep(0.35)
    return False


async def lstat(g):
    """trạng thái LIVE st.ll: [phase, done, kick, goals, set, leg, goatWin]."""
    v = await g.js("(()=>{const s=(window.__cur&&window.__cur().st)||{};const L=s.ll;"
                   "if(!L)return null;"
                   "return [String(L.phase),String(!!L.done),String(L.kick),String(L.goals),"
                   "String(L.set),String(L.leg),String(!!s.goatWin)].join('|');})()")
    if v is None:
        return None
    parts = v.split('|')
    return parts if len(parts) == 7 else ['?', v]


async def live_ll(g):
    """đọc st.ll sống -> 'NOCUR' | 'NOLL' | 'phase|done|goals|leg|goatWin'."""
    v = await g.js("(()=>{const c=window.__cur&&window.__cur();if(!c)return 'NOCUR';"
                   "const s=c.st,L=s.ll;if(!L)return 'NOLL|'+String(!!s.goatWin);"
                   "return [L.phase,String(!!L.done),String(L.goals),String(L.leg),"
                   "String(!!s.goatWin)].join('|');})()")
    return v if isinstance(v, str) else 'NOCUR'


async def win_lu(g, budget=100):
    """thắng luân lưu tất định: mỗi quả aim NGƯỢC phía thủ môn đổ người -> goal;
    thắng 2 set (2 thủ môn) cho tới khi nhiệm vụ succeed (phase post)."""
    t0 = time.time()
    while time.time() - t0 < budget:
        ph = await g.js("GH.story.debug.info().phase")
        if ph in ('post', 'idle'):
            return True
        v = await live_ll(g)
        if v == 'NOCUR':
            await asyncio.sleep(0.2)
            continue
        parts = v.split('|')
        if parts[0] == 'NOLL':
            await asyncio.sleep(0.2)
            continue
        phase, done, goals, leg, gw = parts[0], parts[1], parts[2], parts[3], parts[4]
        if gw == 'true':
            return True
        if phase == 'aim' and done != 'true':
            await llx(g, "L.lean=L.leanSide;L.leanAt=99;L.aim=-L.leanSide*0.5;"
                         "L.phase='power';L.powT=0.245;L.lastSpaceT=-9;return 1")
        ok = await step_until(g, "L.phase==='result'||L.phase==='done'||L.phase==='aim'", 120, 6)
        if not ok:
            print('LU stuck:', v)
            return False
        await step_until(g, "L.talked===true", 40, 2)
        await close_dlg(g)          # thoại quả + thoại thắng/thua set (after -> begin/succeed)
    print('LU hết thời gian')
    return False


async def cap_outro(g):
    """outro thắng chạy theo đồng hồ THẬT (frame hook goat_scene không phụ thuộc
    __step). Đóng băng frame hook để ghim đúng khoảnh khắc rồi chụp."""
    H = GT.GOAT_H
    ok = await GT.wait_js(g, "(()=>{try{const a=%s;"
        "return !!(a&&a.H&&a.H.outro&&a.H.outro.sat);}catch(e){return false;}})()" % H, 20)
    print('outro ngồi xuống (sat):', ok)
    freeze = "(()=>{const a=%s;if(a){a._of=a.frame;a.frame=function(){};}})()" % H
    unfreeze = "(()=>{const a=%s;if(a&&a._of){a.frame=a._of;a._of=null;}})()" % H
    await g.js(unfreeze)
    await asyncio.sleep(2.0)             # ngồi xuống complete rồi mới đóng băng
    await g.js(freeze)
    await cap_gl(g, 'm9_7_winsit')       # ngồi yên
    await g.js(unfreeze)


async def run(g):
    await patched(g, os.environ['GAME'])
    lose = os.environ.get('BR', 'win') == 'lose'
    # VIEC vòng 5: chu kỳ bỏ dở chạy TRƯỚC phần thắng — r23 ghép sau khi thắng
    # thì giver ch2m9 không xuất hiện lại (nhiệm vụ đã chốt) nên fail() đầu cycle
    import m09_abandon as MA0
    ab0 = None
    if os.environ.get('AB') == '1':
        try:
            for c in range(int(os.environ.get('CYCLES', '1'))):
                ab0 = await MA0.cycle(g, c, ab0)
            print('ABANDON OK pre-win base=', ab0)
        except Exception as e:
            print('AB FAIL pre-win:', repr(e)[:200])
    await GT.to_giver_and_start(g)
    hin = await g.js("(()=>{const a=GH.addons.find(x=>x.id==='hinh_m09');const g2=GH.addons.find(x=>x.id==='goat_scene');"
        "if(!a)return 'NOHOOK';const H=g2&&g2.H;return [!!(H&&H.hinh),H&&H.hinh?String(H.hinh.fans[0].steams[0].material.opacity.toFixed(2)):'-',"
        "String(GH.addons.filter(x=>x.id==='hinh_m09').length)].join('|');})()")
    print('hinh hook:', hin)
    # 1) MỚI VÀO: bàn trà bà Tư, Ri Con đập bàn (câu row 1). Headless thoại
    #    tự chạy nhanh nên poll act thật chặt, thấy slam là đóng băng chụp ngay
    ok, t0 = False, time.time()
    while time.time() - t0 < 15:
        v = await g.js("(()=>{const s=GH.story.debug.state()||{};return [s.act||'',s.part||''];})()")
        if isinstance(v, list) and v[0] == 'slam':
            ok = True
            break
        await asyncio.sleep(0.05)
    print('slam:', ok, v if not ok else '')
    stage = os.environ.get('STAGE', 'full')
    if stage != 'late':
        await snap_frozen(g, 'm9_0_row')
        print('minh moved:', await g.js("(()=>{const g2=GH.addons.find(x=>x.id==='goat_scene');"
            "const h=g2&&g2.H&&g2.H.hinh;const t=h&&h.talk;return t?JSON.stringify({m:!!t.moved,s:t.score,j:t.jScore,f:!!(g2.H.ctx.freeCam),fc:g2.H.ctx.freeCam?g2.H.ctx.freeCam.goat:false}):'none';})()"))
    # 2) GIỮA CHỪNG: Râu Con chỉ lại (câu row 2)
    await g.js("PILOT.tap('Enter'); void 0")
    ok2 = await tap_until(g, "(GH.story.debug.state()||{}).act==='pointMe'", 20)
    print('pointMe:', ok2)
    if stage != 'late':
        await asyncio.sleep(0.4)
        await snap_frozen(g, 'm9_1_row2')
    # 3) thoại hết -> part=jump: chờ giữa không trung (roHop>0.1, chưa landAt)
    ok = await tap_until(g, "(GH.story.debug.state()||{}).part==='jump'", 25)
    assert ok, 'không vào part jump'
    # một round-trip cho 6 bước sim + đọc trạng thái (máy đông, rAF vài fps)
    air = land = airShot = False
    for _ in range(240):
        v = await g.js("(()=>{for(let i=0;i<6;i++)__step(1/60);const s=(window.__cur&&window.__cur().st)||{};"
                       "const g2=GH.addons.find(x=>x.id==='goat_scene');const ro=g2&&g2.H&&g2.H.ro;"
                       "return [(s.roHop||0)>0.1,s.landAt!=null,s.part||'',ro&&ro.root?ro.root.position.y:0];})()")
        if not isinstance(v, list):
            break
        if not air and v[0] and not v[1]:
            air = True
        # CĂNG THẲNG #1: chụp ĐỈNH nhảy (y > 0,55 m) thay vì lúc vừa bay lên
        if air and not airShot and not v[1] and v[3] > 0.55:
            airShot = True
            if stage != 'late':
                await cap_gl(g, 'm9_2_air')
        land = land or v[1]
        if land:
            if air and not airShot and stage != 'late':
                await cap_gl(g, 'm9_2_air')   # dự phòng: không kịp đỉnh, chụp khung cuối
            break
    print('air/land:', air, land)
    if stage == 'early':
        print('EARLY DONE')
        return
    await asyncio.sleep(0.3)
    await snap_frozen(g, 'm9_3_siuu')   # tiếp đất: chữ SIUUU to (mọi stage — rẻ và thiếu là mất bài)
    # 4) luân lưu: thoại intro -> pha ngắm (bước sim tay + Enter, không chờ rAF)
    ok = False
    for _ in range(150):
        v = await g.js("(()=>{const f=GH.story.debug.info();const s=GH.story.debug.state()||{};"
                       "if(s.llOn===true)return true;"
                       "for(let i=0;i<10;i++)__step(1/60);"
                       "if(f.phase==='talk')PILOT.tap('Enter');"
                       "return false})()")
        if v is True:
            ok = True
            break
    if not ok:
        print('DIAG', await g.js("(()=>{const s=(window.__cur&&window.__cur().st)||{};"
              "return JSON.stringify({part:s.part,busy:s.busy,jumpT:s.jumpT,landAt:s.landAt,"
              "llOn:s.llOn,gsDone:s.gsDone,gs:!!s.gs,act:s.act,jumpAt:s.jumpAt||null});})()"))
        print('PHASE', await g.js("GH.story.debug.info().phase"))
    assert ok, 'không vào được luân lưu'
    ok = await close_talk(g, "s.llOn&&L&&L.phase==='aim'")
    assert ok, 'không vào được pha ngắm'
    # CĂNG THẲNG #2: quả 1 aim cùng phía lean -> thủ môn đổ người bắt bóng
    await llx(g, "L.lean=L.leanSide;L.leanAt=99;L.aim=L.leanSide*0.5;"
                 "L.phase='power';L.powT=0.245;L.lastSpaceT=-9;return 1")
    ok = await step_until(g, "L.phase==='fly'&&L.flight&&L.flight.t>0.3", 40, 4)
    assert ok, 'bóng không bay: %s' % await llx(g, "return String(L.phase)")
    await cap_gl(g, 'm9_4_save')
    ok = await step_until(g, "L.phase==='result'&&L.res==='save-dive'", 60, 6)
    print('res quả 1:', await llx(g, "return String(L.res)"))
    ok = await step_until(g, "L.talked===true", 60, 2)
    if ok:
        await close_dlg(g)
    if stage == 'mid':
        print('MID DONE')   # đủ 5 cảnh (0,1,2,3,4) — máy chậm, không chơi hết luân lưu
        return
    if lose:
        # CỐ THUA: 4 quả còn lại đá quá mạnh (power > 2/3 -> 'over', 0 bàn)
        for k in range(2, 6):
            ok = await step_until(g, "L.phase==='done'||(L.kick===%d&&L.phase==='aim')" % k, 150, 10)
            assert ok, 'không tới quả %d (%s)' % (k, await llx(g, "return L.phase+' k'+L.kick"))
            if await llx(g, "return String(L.phase)") == 'done':
                print('set thua chốt sớm ở quả', k, '- vẫn đủ thoại thua')
                break   # r20: set kết thúc sớm khi tỷ số không thể bám — không đá hết 5 quả
            await llx(g, "L.powT=0.45;L.lastSpaceT=-9;L.phase='power';return 1")
            ok = await step_until(g, "L.phase==='result'&&L.res==='over'", 60, 6)
            assert ok, 'quả %d không over (res=%s)' % (k, await llx(g, "return String(L.res)"))
            assert await step_until(g, "L.talked===true", 60, 2), 'quả %d không mở thoại' % k
            assert await close_dlg(g), 'không đóng thoại quả %d' % k
        ok = await GT.wait_js(g, "GH.story.debug.info().phase==='talk'", 20)
        assert ok, 'không có thoại thua sau khi trượt set'
        await asyncio.sleep(0.5)
        await snap_frozen(g, 'm9_5_lose')          # thoại thua của set
        assert await close_dlg(g), 'không đóng thoại thua'
        ok = await step_until(g, "L.phase==='aim'&&L.kick===1", 150, 10)
        print('thua set, đá lại từ quả 1:', ok)
        await snap_frozen(g, 'm9_6_replay')
        # chốt luồng THUA -> đá lại đúng phân đoạn -> THẮNG (DEP.md yêu cầu)
        ok = await win_lu(g)
        assert ok, 'thua xong đá lại không thắng nổi'
        print('LU won after replay, phase=', await g.js("GH.story.debug.info().phase"))
        await cap_outro(g)
    else:
        ok = await win_lu(g)
        assert ok, 'không thắng được luân lưu'
        print('LU won, phase=', await g.js("GH.story.debug.info().phase"))
        await cap_outro(g)
    print('CAPTURE OK', 'lose' if lose else 'win')
    # (khối bỏ dở đã dời lên ĐẦU run() từ vòng 5 — xem comment ở đó)
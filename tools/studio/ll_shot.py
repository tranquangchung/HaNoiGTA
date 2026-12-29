"""ll_shot.py — 6 ảnh kiểm tra mini-game đá luân lưu (VIEC code163 vòng 2 #6).
Chạy từ game/: OUT=../anh GFX=high SIZE=1280,800 timeout 90 python3 -u \
  tools/studio/play.py tools/studio/ll_shot.py
Bỏ qua phần cãi nhau bằng pick(False) rồi điều khiển TRỰC TIẾP st.ll sống qua
window.__cur() (debug.state() chỉ là bản sao!). Sim chạy tay bằng __step(1/60)
(không phụ thuộc rAF chậm của headless). Lưu ý: GH.state.paused=true chặn luôn
__step (story.update → boardStopped) nên chỉ đóng băng quanh cửa sổ render+snap;
hộp thoại bà Tư tự pause lúc mở (openTalk) nên tư thế đổ người được giữ nguyên."""
import asyncio, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import goat_test as GT

async def llx(g, body):
    """chạy body trên st.ll sống; trả giá trị cuối hoặc 'NULL'/'ERR:...'"""
    return await g.js("(()=>{const L=((window.__cur&&window.__cur().st)||{}).ll;"
                      "if(!L)return 'NULL';try{%s}catch(e){return 'ERR:'+e.message;}})()" % body)

async def step(g, n):
    await g.js("for(let i=0;i<%d;i++)__step(1/60);void 0" % n)

async def snap_frozen(g, name):
    """đóng băng + render để ảnh bắt đúng khoảnh khắc, rồi thả ra"""
    await g.js("GH.state.paused=true;void 0")
    await g.js("for(let i=0;i<2;i++)window.__render();void 0")
    await snap(g, name)
    await g.js("GH.state.paused=false;void 0")

async def step_until(g, cond, total=90, batch=6):
    """__step theo lô tới khi cond đúng (đọc trên L sống)"""
    done = 0
    while done < total:
        await step(g, batch)
        if await llx(g, "return !!(%s);" % cond) is True:
            return True
        done += batch
    return False

async def close_dlg(g):
    """bấm Enter qua hộp thoại (openTalk lúc đóng tự thả paused=false)"""
    return await GT.wait_js(g, "(async()=>{for(let i=0;i<60;i++){"
                               "if(GH.story.debug.info().phase!=='talk')return true;"
                               "PILOT.tap('Enter');await new Promise(r=>setTimeout(r,30));}return false})()", 15)

async def close_talk(g, cond, t=30):
    """bấm Enter cho qua thoại cho tới khi cond đúng (chạy trong trang)"""
    return await GT.wait_js(g, "(async()=>{for(let i=0;i<600;i++){const s=GH.story.debug.state();const L=s.ll;"
                               "try{if(%s)return true;}catch(e){}PILOT.tap('Enter');await new Promise(r=>setTimeout(r,30));}return false})()" % cond, t)

async def run(g):
    await patched(g, os.environ['GAME'])
    await GT.to_giver_and_start(g)
    for i in range(5):                     # bỏ qua 5 lượt cãi nhau
        await GT.pick(g, False)
    # đóng 5 câu intro của mini-game (LINES_INTRO) → vào pha ngắm
    ok = await close_talk(g, "s.llOn&&L&&L.phase==='aim'")
    assert ok, 'không vào được pha ngắm'
    # 1) NGẮM: tâm ngắm lệch trái, bà Tư dang tay giữa khung thành
    print("PICK", await llx(g, "return [L.pickMs,L.pickBad,L.lay.M,L.lay.G].join()"))
    await llx(g, "L.aim=-0.5;L.lean=0;L.leanAt=99;return 1")
    await step(g, 2)
    await snap_frozen(g, 'll_v2_1_aim')
    # 2) NẠP LỰC: power ~0.5 (vùng xanh), thanh lực DOM giữa màn, không tự thả
    await llx(g, "L.phase='power';L.powT=0.245;L.lastSpaceT=L.time+50;return 1")
    await step(g, 1)
    await snap_frozen(g, 'll_v2_2_power')
    # 3) BÓNG BAY: aim cùng phía lean → save-dive; chụp lúc bóng giữa không trung
    await llx(g, "L.lean=L.leanSide;L.leanAt=99;L.aim=L.leanSide*0.5;L.powT=0.245;L.lastSpaceT=-9;return 1")
    ok = await step_until(g, "L.phase==='fly'&&L.flight&&L.flight.t>0.3", 40, 4)
    assert ok, 'không vào pha bóng bay: %s' % await llx(g, "return L.phase+' t='+(L.flight?L.flight.t.toFixed(2):'-')")
    await snap_frozen(g, 'll_v2_3_fly')
    # 4) BÀ TƯ ĐỔ NGƯỜI bắt: thoại mở → sim đóng băng, tư thế giữ nguyên
    ok = await step_until(g, "L.phase==='result'&&L.res==='save-dive'", 60, 6)
    assert ok, 'không có cú đổ người bắt bóng: res=%s' % await llx(g, "return String(L.res)")
    ok = await step_until(g, "L.talked===true", 60, 2)
    assert ok, 'không mở thoại bà Tư: talked=%s resT=%s' % (
        await llx(g, "return String(L.talked)"), await llx(g, "return String(L.resT)"))
    await snap_frozen(g, 'll_v2_4_save')     # hộp thoại + tư thế bắt đều冻 băng
    assert await close_dlg(g), 'không đóng được thoại bà Tư'
    ok = await step_until(g, "L.kick===2&&L.phase==='aim'", 150, 10)
    assert ok, 'không sang được quả 2'
    # 5) BÓNG VÀO LƯỚI: aim ngược phía lean → 'goal' (VÀOOOO! thu nhỏ 0.5)
    await llx(g, "L.lean=L.leanSide;L.leanAt=99;L.aim=-L.leanSide*0.5;L.phase='power';L.powT=0.245;L.lastSpaceT=-9;return 1")
    ok = await step_until(g, "L.phase==='result'&&L.res==='goal'", 90, 6)
    assert ok, 'không ghi bàn: res=%s' % await llx(g, "return String(L.res)")
    await snap_frozen(g, 'll_v2_5_goal')
    ok = await step_until(g, "L.talked===true", 60, 2)
    assert ok, 'không mở thoại quả ghi bàn'
    assert await close_dlg(g), 'không đóng được thoại quả ghi bàn'
    ok = await step_until(g, "L.kick===3&&L.phase==='aim'", 150, 10)
    assert ok, 'không sang được quả 3'
    # 6) MÈO: đứng bất động trong miệng gôn phía bên phải màn hình (lat -1.2,
    #    tránh chồng ghế lẫn người Minh che), aim -0.75 → bóng trúng mèo và
    #    bóng nằm trong khung thành chứ không sau chồng ghế
    await llx(g, "L.cat={t0:L.time,from:-1,v:0,lat:-1.2,done:false};L.aim=-0.75;L.lean=L.leanSide;L.leanAt=99;L.phase='power';L.powT=0.245;L.lastSpaceT=-9;return 1")
    ok = await step_until(g, "L.phase==='result'&&L.res==='cat'", 90, 6)
    assert ok, 'không trúng mèo: res=%s' % await llx(g, "return String(L.res)")
    await snap_frozen(g, 'll_v2_6_cat')
    ok = await step_until(g, "L.talked===true", 60, 2)
    assert ok, 'không mở thoại trúng mèo'
    await g.js("GH.state.paused=false;void 0")
    print('LL SHOTS OK')
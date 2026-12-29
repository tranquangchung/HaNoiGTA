"""ll_lose.py — kiểm chứng luân lưu THUA được thật (VIEC vòng 2 #7): đá 5 quả
liên tiếp quá mạnh (power > 2/3 → 'over', 0 quả vào) thì kết thúc set là thua:
câu thua của bà Tư mở trong hộp thoại chuẩn, rồi set đá lại từ quả 1."""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import goat_test as GT
from ll_shot import llx, step, step_until, close_talk, close_dlg


async def run(g):
    await patched(g, os.environ['GAME'])
    await GT.to_giver_and_start(g)
    for i in range(5):
        await GT.pick(g, False)
    ok = await close_talk(g, "s.llOn&&L&&L.phase==='aim'")
    assert ok, 'không vào được pha ngắm'
    for k in range(5):
        # đá đại: powT 0.45/0.5 → power 0.9 > 2/3 → 'over' mọi quả
        await llx(g, "L.powT=0.45;L.lastSpaceT=-9;L.phase='power';return 1")
        ok = await step_until(g, "L.phase==='result'&&L.res==='over'", 60, 6)
        assert ok, 'quả %d không ra over (res=%s)' % (
            k + 1, await llx(g, "return String(L.res)"))
        # thoại kết quả từng quả mở ra là sim đóng băng → phải bấm Enter đóng lại
        ok = await step_until(g, "L.talked===true", 60, 2)
        assert ok, 'quả %d không mở thoại' % (k + 1)
        assert await close_dlg(g), 'không đóng thoại quả %d' % (k + 1)
        if k < 4:
            ok = await step_until(g, "L.kick===%d&&L.phase==='aim'" % (k + 2), 120, 10)
            assert ok, 'không sang được quả %d' % (k + 2)
    print('goals sau 5 quả đá mạnh:', await llx(g, "return L.goals"))
    assert await llx(g, "return L.goals") == 0, 'đá mạnh mà vẫn vào bàn?'
    # thoại thua của cả set (LINE_LOSE) phải mở tiếp sau khi đóng thoại quả cuối
    ok = await GT.wait_js(g, "GH.story.debug.info().phase==='talk'", 20)
    assert ok, 'không mở thoại thua sau 5 quả trượt'
    print('story info:', await g.js("JSON.stringify(GH.story.debug.info()).slice(0,300)"))
    assert await close_dlg(g), 'không đóng thoại thua'
    # thua xong: đá lại set mới từ quả 1, mini-game còn sống
    ok = await step_until(g, "L.phase==='aim'&&L.kick===1&&(window.__cur().st).llOn===true", 120, 10)
    assert ok, 'thua xong không đá lại từ quả 1'
    print('LL LOSE OK')
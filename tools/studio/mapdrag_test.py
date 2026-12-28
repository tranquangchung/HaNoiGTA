# VIEC code88: kéo chuột pan big map + minimap. Kiểm: kéo dịch nội dung map,
# kéo KHÔNG đóng big map, click thường vẫn đóng, player chạy xa sau khi nhả
# chuột => pan tự về 0, mở lại map => pan về 0. Ảnh before/after + crop để xem.
# Headless throttle setTimeout ~1 s nên mọi đọc ảnh/xạ map ép GH.hud.redraw().
# One line: PASS | FAIL.
import sys, os, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"


async def drag(g, sel, dx, dy, steps=6):
    """Kéo chuột thật (CDP) từ tâm phần tử sel"""
    r = await g.js("(()=>{const e=document.querySelector('%s');const b=e.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()" % sel)
    x, y = r
    await g.send('Input.dispatchMouseEvent', type='mousePressed', x=x, y=y, button='left', buttons=1, clickCount=1)
    for i in range(1, steps + 1):
        await g.send('Input.dispatchMouseEvent', type='mouseMoved', x=x + dx * i / steps, y=y + dy * i / steps, buttons=1)
        await asyncio.sleep(0.03)
    await g.send('Input.dispatchMouseEvent', type='mouseReleased', x=x + dx, y=y + dy, button='left', buttons=0, clickCount=1)
    await asyncio.sleep(0.1)


async def click(g, x, y):
    await g.send('Input.dispatchMouseEvent', type='mousePressed', x=x, y=y, button='left', buttons=1, clickCount=1)
    await g.send('Input.dispatchMouseEvent', type='mouseReleased', x=x, y=y, button='left', buttons=0, clickCount=1)
    await asyncio.sleep(0.1)


def crop(g, name, box):
    from PIL import Image
    im = Image.open(os.environ['OUT'] + '/' + name + '.jpg')
    im.crop(box).save(os.environ['OUT'] + '/' + name + '_crop.jpg')


async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    bad = []
    await g.js("GH.player.teleport(506,-300,0);for(let i=0;i<30;i++)__step(1/60)")
    # ---------- minimap ----------
    await g.js("GH.hud.redraw()")
    p0 = await g.js("GH.hud.mapXY(GH.player.state.x,GH.player.state.z)")   # ~[180,180]
    await g.shot('md_mini0')
    crop(g, 'md_mini0', (1280 - 210, 0, 1280, 240))
    await drag(g, '#sh-map', 60, 0)
    await g.js("GH.hud.redraw()")
    p1 = await g.js("GH.hud.mapXY(GH.player.state.x,GH.player.state.z)")
    pan = await g.js("GH.hud.panOffset()")
    await g.shot('md_mini1')
    crop(g, 'md_mini1', (1280 - 210, 0, 1280, 240))
    if not (p1[0] - p0[0] > 90 and abs(p1[1] - p0[1]) < 8): bad.append('mini-pan %s->%s' % (p0, p1))
    if not (pan[2] > 90 and abs(pan[3]) < 8): bad.append('miniPanOffset %s' % pan)
    # player chạy 40 m => pan phải tự về 0
    await g.js("GH.player.teleport(546,-300,0);GH.hud.redraw()")
    pan = await g.js("GH.hud.panOffset()")
    if not (abs(pan[2]) < 1 and abs(pan[3]) < 1): bad.append('mini-recenter %s' % pan)
    await g.shot('md_mini2')
    crop(g, 'md_mini2', (1280 - 210, 0, 1280, 240))
    # ---------- big map ----------
    await g.js("PILOT.tap('KeyM')"); await asyncio.sleep(0.3)
    op = await g.js("GH.hud.bigMapOpen")
    if not op: bad.append('bigmap-open')
    await g.shot('md_big0')
    await drag(g, '#sh-bigcanvas', 150, 100)
    op = await g.js("GH.hud.bigMapOpen")
    if not op: bad.append('drag-closed-map')          # kéo không được đóng map
    pan = await g.js("GH.hud.panOffset()")
    await g.shot('md_big1')
    if not (pan[0] < -50 and pan[1] < -50): bad.append('bigPan %s' % pan)   # kéo phải+xuống => tâm lùi trái+lên (cả 2 âm)
    # click thường (phải màn hình, ngoài canvas lẫn legend) vẫn đóng map
    await click(g, 1250, 400)
    disp = await g.js("getComputedStyle(document.getElementById('sh-bigmap')).display")
    if disp != 'none': bad.append('click-close %s' % disp)
    # mở lại => pan về 0
    await g.js("PILOT.tap('KeyM')"); await asyncio.sleep(0.3)
    pan = await g.js("GH.hud.panOffset()")
    if not (abs(pan[0]) < 1 and abs(pan[1]) < 1): bad.append('reopen-pan %s' % pan)
    # kéo rồi player chạy xa => big map tự về tâm
    await drag(g, '#sh-bigcanvas', -120, 0)
    pan = await g.js("GH.hud.panOffset()")
    if not (pan[0] > 50): bad.append('bigPan2 %s' % pan)
    await g.js("GH.player.teleport(586,-300,0);GH.hud.redraw()")
    pan = await g.js("GH.hud.panOffset()")
    if not (abs(pan[0]) < 1 and abs(pan[1]) < 1): bad.append('big-recenter %s' % pan)
    await g.shot('md_big2')
    await g.js("GH.hud.toggleBigMap(false)")
    print('== mapdrag:', 'PASS' if not bad else 'FAIL', bad if bad else '')
# VIEC code70 bug 9 (phần 2) — các loại 'cham', 'doi', 'khuya': tài xế xuống xe rồi lên lại giữa đường.
# cham/khuya: khách xuống đứng chờ lúc tài xế xuống xe, trèo lại khi lên xe; giao xong vẫn trả tiền.
# doi (đơn hàng, không khách): xuống xe lên lại không làm mất hàng, giao 2 nhà đủ tiền.
# Ghi chú: GH.gig.state là snapshot — order.pax ở đó là chuỗi st ('seat'/null).
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/doicho70c_test.py
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, mount
EX = """(()=>{
  window.__T.mkSp=sp=>{for(let i=0;i<5;i++){window.__T.home();const r=GH.gig.debug.forceSp(sp);if(r===true)return true}return false};
  window.__T.chain0=()=>{GH.gig.state.chain=0;return 1};
  window.__T.reg=()=>{const q=window.__pax().filter(p=>p.name==='Khách'&&!p.gone).pop();return q?q.st:null};
  window.__Q=()=>{const o=GH.gig.state.order;return o?{ph:GH.gig.state.phase,st:o.pax,leg:o.leg||0,sp:o.sp}:null};
  return 1})()"""
async def ride(g, n): await g.js("for(let i=0;i<%d;i++)__step(1/60);1" % n)
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP); await g.js(EX)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');__T.steps(60);1"); ck('on the bike', await mount(g))
    for sp, hasp in (('cham', True), ('doi', False), ('khuya', True)):
        tag = '[' + sp + ']'
        ck(tag + ' offer', await T(g, "__T.mkSp('%s')" % sp))
        await g.js("PILOT.tap('KeyY')")
        await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptA);const v=GH.player.state.vehicle;v.state.speed=0;return 1})()")
        await ride(g, 420)
        a = await T(g, "__Q()")
        ck(tag + ' picked up / aboard', a and a['ph'] == 'toDrop' and (a['st'] == 'seat' if hasp else a['st'] in (None,)), a)
        await g.js("PILOT.tap('KeyE')"); await ride(g, 240)
        b = await T(g, "__Q()")
        ck(tag + ' rider off: pax stands (hang: no pax)', b and b['ph'] == 'toDrop' and (b['st'] != 'seat' if hasp else True), b)
        await g.js("PILOT.tap('KeyE')"); await ride(g, 420)
        c = await T(g, "__Q()")
        ck(tag + ' rider back on: order continues', c and c['ph'] == 'toDrop' and (c['st'] == 'seat' if hasp else True), c)
        await T(g, "__T.chain0()"); m0 = await T(g, "GH.player.state.money")
        await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptB);return 1})()"); await ride(g, 200)
        d = await T(g, "__Q()")
        if sp == 'doi':
            ck(tag + ' house 1 done -> leg 2', d and d['ph'] == 'toDrop' and d['leg'] == 2, d)
            await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptB);return 1})()"); await ride(g, 200)
        e = await T(g, "GH.gig.state.phase"); money = await T(g, "GH.player.state.money")
        ck(tag + ' delivered and paid', e != 'toDrop' and money > m0, (e, money - m0))
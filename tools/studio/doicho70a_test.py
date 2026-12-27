# VIEC code70 bug 9 — 'doicho': khách VẪN NGỒI TRÊN XE khi đổi điểm (không alight + spawnPerson mới).
# A: đổi ý giữa đường -> pax vẫn 'seat', tới điểm mới mới xuống, trả đúng tiền mới.
# B: tài xế xuống xe -> khách đứng chờ, lên xe -> khách trèo lại + đổ xăng TRƯỚC khi khách đổi ý.
# Ghi chú: GH.gig.state là snapshot — order.pax ở đó là chuỗi st ('seat'/null).
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/doicho70a_test.py
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, mount
EX = """(()=>{
  window.__T.A=id=>GH.addons.find(a=>a.id===id);
  window.__T.setF=f=>{const v=GH.player.state.vehicle;if(v){const F=window.__T.A('fuel');F.setFuel(v,F.tankOf(v)*f)}};
  window.__T.fuelOf=()=>{const v=GH.player.state.vehicle;const F=window.__T.A('fuel');return v?F.fuelOf(v):-1};
  window.__T.mkSp=sp=>{for(let i=0;i<5;i++){window.__T.home();const r=GH.gig.debug.forceSp(sp);if(r===true)return true}return false};
  window.__T.chain0=()=>{GH.gig.state.chain=0;return 1};
  window.__T.half=()=>GH.gig.debug.halfNow();
  window.__T.reg=()=>{const q=window.__pax().filter(p=>p.name==='Khách'&&!p.gone).pop();return q?q.st:null};
  window.__Q=()=>{const o=GH.gig.state.order;return o?{ph:GH.gig.state.phase,st:o.pax,sw:!!o.switched,
    pay:o.pay,ptB:[Math.round(o.ptB.x),Math.round(o.ptB.z)],leg:o.leg||0}:null};
  return 1})()"""
async def ride(g, n): await g.js("for(let i=0;i<%d;i++)__step(1/60);1" % n)
async def board(g, st):
    await g.js("PILOT.tap('KeyY')")
    await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptA);const v=GH.player.state.vehicle;v.state.speed=0;return 1})()")
    await ride(g, 420)
    return await T(g, "__Q()")
async def deliver(g, st, payWant):
    await T(g, "__T.chain0()"); m0 = await T(g, "GH.player.state.money")
    await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptB);return 1})()")
    await ride(g, 200)
    done = await T(g, "GH.gig.state.phase"); money = await T(g, "GH.player.state.money"); seat = await T(g, "__T.reg()")
    ck('new drop: pax off the seat', seat != 'seat', seat)
    ck('delivered, paid the new pay', done != 'toDrop' and money - m0 == payWant, (done, money - m0, payWant))
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP); await g.js(EX)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');__T.steps(60);1"); ck('on the bike', await mount(g))
    # ---- A: reroute with the passenger still seated ----
    ck('doicho offer', await T(g, "__T.mkSp('doicho')") and await T(g, "GH.gig.state.phase") == 'offer')
    a = await board(g, None); ck('customer seated before reroute', a and a['ph'] == 'toDrop' and a['st'] == 'seat', a)
    await T(g, "__T.half()"); await ride(g, 6)
    b = await T(g, "__Q()"); ck('rerouted: pax STILL seated', b and b['sw'] and b['ph'] == 'toDrop' and b['st'] == 'seat', b)
    ck('rerouted: new spot + higher pay', b and a and b['ptB'] != a['ptB'] and b['pay'] > a['pay'], (a, b))
    await g.shot('doicho_seat')
    await deliver(g, None, b['pay'])
    # ---- B: off/on the bike + fuel stop BEFORE the reroute ----
    ck('doicho offer 2', await T(g, "__T.mkSp('doicho')"))
    a2 = await board(g, None); ck('pax seated (2)', a2 and a2['ph'] == 'toDrop' and a2['st'] == 'seat', a2)
    await g.js("PILOT.tap('KeyE')"); await ride(g, 240)
    b2 = await T(g, "__Q()"); ck('rider off mid-ride: pax stands', b2 and b2['st'] != 'seat', b2)
    await g.js("PILOT.tap('KeyE')"); await ride(g, 420)
    c2 = await T(g, "__Q()"); ck('rider back on: pax climbs on again', c2 and c2['st'] == 'seat', c2)
    await T(g, "__T.setF(0)")
    await g.js("(()=>{const s=__T.A('fuel').stations[0];GH.gig.debug.teleportTo({x:s.x,z:s.z});return 1})()"); await ride(g, 30)
    await g.js("PILOT.tap('KeyB')"); await ride(g, 60)
    f = await T(g, "__T.fuelOf()"); ck('refuelled mid-route', f > 0, f)
    await g.js("PILOT.tap('KeyB')"); await ride(g, 5)
    await T(g, "__T.half()"); await ride(g, 6)
    d2 = await T(g, "__Q()"); ck('reroute after fuel stop: pax STILL seated', d2 and d2['sw'] and d2['st'] == 'seat', d2)
    await deliver(g, None, d2['pay'])
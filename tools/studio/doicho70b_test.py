# VIEC code70 bug 9 — 'doicho': đổ xăng giữa đường + tài xế xuống xe rồi lên xe SAU KHI khách đổi ý.
# Khách đổi ý trước (vẫn ngồi yên), rồi dừng đổ xăng (khách xuống đứng chờ, trèo lại), rồi giao điểm mới.
# Ghi chú: GH.gig.state là snapshot — order.pax ở đó là chuỗi st ('seat'/null).
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/doicho70b_test.py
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
  window.__Q=()=>{const o=GH.gig.state.order;return o?{ph:GH.gig.state.phase,st:o.pax,sw:!!o.switched,pay:o.pay}:null};
  return 1})()"""
async def ride(g, n): await g.js("for(let i=0;i<%d;i++)__step(1/60);1" % n)
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP); await g.js(EX)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');__T.steps(60);1"); ck('on the bike', await mount(g))
    ck('doicho offer', await T(g, "__T.mkSp('doicho')"))
    await g.js("PILOT.tap('KeyY')")
    await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptA);const v=GH.player.state.vehicle;v.state.speed=0;return 1})()")
    await ride(g, 420)
    a = await T(g, "__Q()"); ck('customer seated', a and a['ph'] == 'toDrop' and a['st'] == 'seat', a)
    # khách đổi ý trước — vẫn ngồi yên
    await T(g, "__T.half()"); await ride(g, 6)
    b = await T(g, "__Q()"); ck('rerouted, pax STILL seated', b and b['sw'] and b['st'] == 'seat', b)
    # dừng đổ xăng giữa đường: xuống xe -> khách đứng chờ; lên xe -> trèo lại
    # (test cấp tiền — đầu trận người chơi chưa kiếm được đồng nào, không đủ 1 giọt xăng)
    await g.js("GH.player.state.money += 500000;1")
    await T(g, "__T.setF(0)")
    await g.js("(()=>{const s=__T.A('fuel').stations[0];GH.gig.debug.teleportTo({x:s.x,z:s.z});return 1})()"); await ride(g, 30)
    await g.js("PILOT.tap('KeyE')"); await ride(g, 240)
    c = await T(g, "__Q()"); ck('rider off at pump: pax stands', c and c['st'] != 'seat', c)
    await g.js("PILOT.tap('KeyE')"); await ride(g, 300)
    await g.js("PILOT.tap('KeyB')"); await ride(g, 60)
    f = await T(g, "__T.fuelOf()"); ck('refuelled after reroute', f > 0, f)
    await g.js("PILOT.tap('KeyB')"); await ride(g, 5)
    d = await T(g, "__Q()"); ck('after fuel stop: pax back on seat', d and d['st'] == 'seat' and d['sw'], d)
    # giao điểm mới, trả đúng tiền mới
    q = await T(g, "__Q()")
    await T(g, "__T.chain0()"); m0 = await T(g, "GH.player.state.money")
    await g.js("(()=>{const o=GH.gig.state.order;GH.gig.debug.teleportTo(o.ptB);return 1})()"); await ride(g, 200)
    done = await T(g, "GH.gig.state.phase"); money = await T(g, "GH.player.state.money"); seat = await T(g, "__T.reg()")
    ck('new drop: pax off the seat', seat != 'seat', seat)
    ck('delivered, paid the new pay', done != 'toDrop' and money - m0 == b['pay'], (done, money - m0, b['pay'], q and q['pay']))
    await g.shot('doicho_fuel_after')
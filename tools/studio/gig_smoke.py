# gig smoke: game loads with gig.js, ctx.gig exists, offer box appears, Y accepts, phone shows Grap.
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    return json.loads(r) if r else None

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("(()=>{for(let i=0;i<60;i++)__step(1/60);return 1})()")
    ck('S0 ctx.gig tồn tại', await T(g, "typeof GH.gig==='object'"))
    # mount scooter
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;"
               "if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}return 1})()")
    for _ in range(6):
        if await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): break
        await g.js('PILOT.mount();(()=>{for(let i=0;i<30;i++)__step(1/60);return 1})()')
    ck('S1 lên được xe máy', await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"))
    # make an order
    ok = await T(g, "GH.gig.debug.make('hang')")
    st = await T(g, "GH.gig.state")
    ck('S2 tạo đơn được', ok, ok)
    ck('S3 phase=offer', st and st['phase'] == 'offer', st and st['phase'])
    ck('S4 lenD 250..1800', st and st['order'] and 250 <= st['order']['lenD'] <= 1800, st and st['order'] and st['order']['lenD'])
    await asyncio.sleep(0.4)
    vis = await T(g, "(()=>{const el=document.getElementById('grapOffer');return el?getComputedStyle(el).display:null})()")
    ck('S5 hộp đơn hiện góc màn hình', vis == 'block', vis)
    await g.shot('gigsmoke_offer')
    await g.js("PILOT.tap('KeyY')")
    st = await T(g, "GH.gig.state")
    ck('S6 phím Y nhận đơn -> toPickup', st['phase'] == 'toPickup', st['phase'])
    # phone: open with I, check Grap app is registered
    await g.js("PILOT.tap('KeyI')")
    await asyncio.sleep(0.3)
    apps = await T(g, "(()=>{const p=GH.addons.find(a=>a.id==='phone');const d=p.debug&&p.debug();"
                      "return d?Object.keys(d):null})()")
    txt = await g.js("document.body.innerText.includes('Grap')")
    ck('S7 điện thoại có chữ Grap', txt, txt)
    await g.shot('gigsmoke_phone')
    nfail = sum(1 for _, o in R if not o)
    print('== gig_smoke: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== gig_smoke: FAIL', flush=True)
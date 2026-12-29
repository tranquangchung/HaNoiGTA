# phimy_test.py: Y answers Grap only; a 1-star rider keeps the offer; an offer never vanishes silently
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
RL = "(()=>{const a=GH.addons.find(a=>a.id==='redlight');return !!(a.challenge&&a.challenge.on)||!!a.startChallenge})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=9/24;const S=GH.player.state;if(S.vehicle)GH.player.detachVehicle();GH.player.teleport(560,-184,0);const v=GH.vehicleTypes.scooter({x:560,z:-184,heading:0});GH.player.attachVehicle(v);__T.steps(30);S.money=5e6;return 1})()")
    async def st(): return await T(g, "[GH.gig.state.phase,__T.toasts().slice(-3)]")
    async def y(n=5): await g.js("PILOT.tap('KeyY')"); await T(g, "__T.steps(%d)" % n)
    await T(g, "GH.gig.debug.make('hang')"); await y(); a = await st(); await y(); b = await st(); await y(); c = await st()
    print('NHAN', a, b, c, await T(g, RL))
    ck('bam Y 3 lan: don van con', a[0] == b[0] == c[0] == 'toPickup', (a, b, c)); ck('khong mo thu thach', not await T(g, RL))
    await T(g, "GH.gig.cancel()"); await T(g, "GH.gig.debug.make('hang')")
    await T(g, "(()=>{GH.police.chaseGate=null;GH.police.heatCap=100;GH.police.setHeat(1);__T.steps(20);return 1})()"); d = await st(); s1 = await T(g, "GH.police.stars")
    ck('1 sao: hop moi don van con', s1 >= 1 and d[0] == 'offer', (s1, d))
    await T(g, "(()=>{GH.police.setHeat(0);__T.steps(60);return 1})()"); await T(g, "GH.gig.debug.make('hang')")
    await T(g, "(()=>{for(let i=0;i<760;i++)__T.steps(1);return 1})()"); e = await st(); await y(); f = await st()
    ck('het 12 s roi moi bam Y: bao het gio, khong mo thu thach', e[0] == 'idle' and any('hết giờ nhận' in t for t in f[1]) and not await T(g, RL), (e, f))
    await T(g, "GH.gig.debug.make('hang')"); await y(); h = await st(); ck('don moi no ngay sau do: Y van nhan duoc', h[0] == 'toPickup', h)
    app = await T(g, "(()=>{PILOT.tap('KeyI');__T.steps(5);PILOT.frames(.3);return document.getElementById('ph-root').textContent})()"); ck('dien thoai khong con app Vuot den', 'Vượt đèn' not in app, app[:200])

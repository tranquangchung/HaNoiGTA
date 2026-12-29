# at the pedal-boat dock: no cruise ad; renting + pedalling costs no health
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    a = await T(g, """(()=>{window.__L=[];const o=GH.hud.toast;GH.hud.toast=function(m){__L.push(String(m));return o.apply(this,arguments)};
      const p=GH.player,s=p.state;if(s.vehicle)p.detachVehicle();s.money=500000;s.health=100;
      const d=GH.addons.find(a=>a.id==='boats').docks.find(d=>d.kind==='swan');p.teleport(d.land.x,d.land.z,0);__T.steps(120);
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',bubbles:true}));__T.steps(10);window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyE',bubbles:true}));__T.steps(60);
      return {on:!!s.vehicle&&!!s.vehicle.onWater,hp:s.health,m:s.money,L:__L.slice()}})()""")
    b = await T(g, "(()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp',bubbles:true}));__T.steps(900);const s=GH.player.state;return {on:!!s.vehicle,hp:s.health,L:__L.slice()}})()")
    print('LEN', a, 'DAP', b)
    ck('V1 on the pedal boat', a['on'], a); ck('V2 no cruise ad here', not any('du lịch' in x for x in b['L']), b['L']); ck('V3 no health lost', b['hp'] >= 99, b)

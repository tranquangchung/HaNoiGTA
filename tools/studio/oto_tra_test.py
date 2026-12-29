# rented car: stays where it was left, comes back only at a depot, costs money when late
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, """(()=>{window.S_=GH.player.state;window.O=GH.addons.find(a=>a.id==='oto').debug;window.st=n=>{__T.steps(n);GH.addons.find(a=>a.id==='oto').frame(.016)};window.TS=[];const h=GH.hud.toast.bind(GH.hud);GH.hud.toast=(a,b,c)=>{TS.push(String(a));return h(a,b,c)};
      window.E=()=>{for(const t of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(t,{code:'KeyE',key:'e',bubbles:true}));st(40)};
      window.put=(x,z)=>{const v=O.loan.v;v.state.x=x;v.state.z=z;v.state.speed=v.state.vx=v.state.vz=0;if(S_.vehicle!==v)GH.player.teleport(x+1.6,z,0);st(5)};
      if(S_.vehicle)GH.player.detachVehicle();const d=O.spots[0];GH.player.teleport(d.ix+1,d.iz,0);st(60);S_.money=1000000;return 1})()""")
    r = await T(g, "(()=>{const own=GH.player.ownRide;window.OWN=own;O.rentAt(0);st(30);const c=document.getElementById('oto-chip');return {in:!!(S_.vehicle&&S_.vehicle._vf),m:S_.money,left:O.loan&&O.loan.left,chip:c&&c.textContent,T:TS.slice(-2)}})()")
    ck('O1 rent: 150k, clock starts, countdown shown', r['in'] and r['m'] == 850000 and 470 < r['left'] <= 480 and r['chip'], r)
    r = await T(g, "(()=>{put(890,-157);st(30);E();const v=O.loan&&O.loan.v;const a={foot:S_.onFoot,kept:!!v};GH.player.teleport(S_.x+6,S_.z,0);st(5);a.shown=!!(v&&v.group.parent&&v.group.visible);GH.player.teleport(509,-180,0);st(300);a.far=!!(O.loan&&v.group.parent&&v.group.visible);a.hid=v._hid;GH.player.teleport(v.state.x+1.6,v.state.z,0);st(60);E();a.back=S_.vehicle===v;a.m=S_.money;a.T=TS.slice(-2);return a})()")
    ck('O2 E stops far away: car stays, still there after 380 m, E gets back in, no money lost', r['foot'] and r['kept'] and r['shown'] and r['far'] and r['back'] and r['m'] == 850000, r)
    r = await T(g, "(()=>{const v=O.loan.v;E();GH.player.teleport(O.spots[1].ix+1,O.spots[1].iz,0);st(60);const had=S_.money;O.rentAt(1);st(5);const a={one:S_.money===had&&S_.onFoot,T:TS.slice(-1)};GH.player.teleport(v.state.x+1.6,v.state.z,0);st(60);E();a.in=S_.vehicle===v;return a})()")
    ck('O3 no second car while one is out', r['one'] and r['in'], r)
    r = await T(g, "(()=>{O.loan.left=1;const m=S_.money,L=[];for(const s of [2,60,60]){st(s*60);L.push(m-S_.money)}return {L,loan:!!O.loan,chip:document.getElementById('oto-chip').textContent}})()")
    ck('O4 late: 50k a minute, 150k at most', r['L'] == [50000, 100000, 150000] and r['loan'], r)
    r = await T(g, "(()=>{O.loan.left=60;O.loan.late=0;const v=O.loan.v,m=S_.money,d=O.spots[1];put(d.x,d.z);st(30);E();st(60);return {foot:S_.onFoot,loan:!!O.loan,gone:!v.group.parent,same:m===S_.money,own:GH.player.ownRide===OWN,T:TS.slice(-1),chip:getComputedStyle(document.getElementById('oto-chip')).display}})()")
    ck('O5 back at the other depot in time: returned, no fine, map shows own bike again', r['foot'] and not r['loan'] and r['gone'] and r['same'] and r['own'] and r['chip'] == 'none', r)
    r = await T(g, "(()=>{GH.player.teleport(O.spots[0].ix+1,O.spots[0].iz,0);st(120);S_.money=170000;O.rentAt(0);put(890,-157);E();O.loan.left=-179.5;O.loan.late=2;st(120);return {loan:!!O.loan,m:S_.money,T:TS.slice(-2)}})()")
    ck('O6 far too late: shop takes the car, money never below zero', not r['loan'] and r['m'] == 0, r)
    await T(g, "(()=>{GH.player.teleport(O.spots[0].ix+1,O.spots[0].iz,0);st(120);S_.money=1000000;O.rentAt(0);put(560,-184);st(200);E();GH.player.teleport(S_.x+3,S_.z+3,S_.heading+2.4);st(60);return 1})()")
    await g.js("(()=>{for(let i=0;i<3;i++)__render();return 1})()"); await g.shot('xe_do')

# sleeping in the afternoon must bring a new day to the shops and the festival calendar
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
INFO = "(()=>{const A=(i)=>GH.addons.find(a=>a.id===i);const d=(k)=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};const o={n:GH.state.dayN||0,t:+(GH.state.dayT||0).toFixed(2)};for(const k of Object.keys(localStorage)){const v=d(k);if(v&&typeof v==='object'&&typeof v.day==='number')o[k]=v.day}return o})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{GH.state.dayT=8/24;__T.steps(120);window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('beforeunload'));return 1})()")
    a = await T(g, INFO)
    r = await T(g, "(()=>{const p=GH.player,s=p.state;if(s.vehicle)p.detachVehicle();const ph=GH.addons.find(a=>a.id==='phone'),h=ph.minhHouse();p.teleport(h.x,h.z,0);__T.steps(20);const k=ph.sleep();__T.steps(400);window.dispatchEvent(new Event('pagehide'));window.dispatchEvent(new Event('beforeunload'));return {k,n:GH.state.dayN,t:GH.state.dayT}})()")
    for _ in range(3): await T(g, "(()=>{__T.steps(300);return 1})()")
    b = await T(g, INFO)
    print('TRUOC', a, 'NGU', r, 'SAU', b)
    ks = [k for k in b if k not in ('n', 't', 'hn_c46_fin')]
    ck('D1 slept', r and r.get('k'), r)
    ck('D2 shops and calendar moved on exactly one day', ks and all(b[k] == a[k] + 1 for k in ks if k in a), (a, b))
    # natural 06:00 wrap still counts once
    await T(g, "(()=>{GH.state.dayT=0.9995;__T.steps(1500);return 1})()"); c = await T(g, INFO)
    print('QUA 6H', c)
    ck('D3 06:00 wrap counts once', c['n'] == b['n'] + 1 and all(c[k] == b[k] + 1 for k in ks), (b, c))

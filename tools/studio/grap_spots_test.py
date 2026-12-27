# Grap: at every pickup/drop place, can a new order still be made?
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R, mount
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    ck('P0 lên được xe máy', await mount(g))
    sp = await T(g, "GH.gig.debug.spotList()")
    for s in sp:
        r = await T(g, "(()=>{GH.gig.debug.teleportTo({x:%f,z:%f});const o={};for(const k of ['hang','ong']){let n=0;for(let i=0;i<20;i++){GH.gig.reject&&GH.gig.reject();if(GH.gig.debug.make(k)===true)n++;}o[k]=n}GH.gig.reject&&GH.gig.reject();return o})()" % (s['x'], s['z']))
        ck('D %-10s (%d,%d)' % (s['id'], s['x'], s['z']), r.get('hang', 0) >= 10 and r.get('ong', 0) >= 10, r)
        print('   ', r, flush=True)

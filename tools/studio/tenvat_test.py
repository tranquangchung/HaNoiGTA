# tenvat_test.py: every solid thing in the city has a name, so the crash message never says just "vat can"
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    r = await T(g, "(()=>{const b=GH.city.colliders.items.filter(b=>!b.name&&!b.prop);return {n:GH.city.colliders.items.length,bad:b.length,vd:b.slice(0,6).map(b=>[b.id,b.minx,b.minz])}})()")
    ck('moi vat can deu co ten', r and r['n'] > 5000 and not r['bad'], r); print(r)

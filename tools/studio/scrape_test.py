# Riding into a parked bike hurts far less than riding into a house at the same speed
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    r=await g.js("""(async()=>{const m=await import(new URL('src/core/32_vehicles.js',document.baseURI).href);const o={};for(const [k,v] of [['wall',12],['prop',12],['prop',7]]){const p={health:100};m.applyImpact({state:{t:o.n=(o.n||0)+1}},p,{speed:v,kind:k,x:0,z:0});o[k+v]=+(100-p.health).toFixed(1)}return JSON.stringify(o)})()""")
    print('SCRAPE', r)

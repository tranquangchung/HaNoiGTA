# Cmd/Ctrl shortcuts must reach the browser untouched; plain keys still play the game.
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, mount
F="(()=>{const n=window.__T.toasts().length;const e=new KeyboardEvent('keydown',{code:'%s',key:'%s',bubbles:true,cancelable:true%s});document.body.dispatchEvent(e);__step(1/60);return {stopped:e.defaultPrevented,said:window.__T.toasts().slice(n)}})()"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js("localStorage.setItem('hn_c46_gaptut','1');1"); await g.js(HELP); await mount(g)
    for m in ('metaKey','ctrlKey'):
        for c,k in (('KeyR','r'),('KeyL','l'),('KeyT','t'),('KeyF','f'),('KeyM','m')):
            r = await T(g, F % (c, k, ',shiftKey:true,%s:true' % m)); ck(m+'+'+c+' left to the browser', not r['stopped'] and not [x for x in r['said'] if not x.startswith('Facebook')], r)
    r = await T(g, F % ('KeyR','r','')); ck('plain R still answers', r['stopped'] or r['said'], r)
    r = await T(g, "(()=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowUp',key:'ArrowUp',bubbles:true,cancelable:true,ctrlKey:true}));for(let i=0;i<90;i++)__step(1/60);return GH.player.state.vehicle.state.speed})()"); ck('arrow drives even with Ctrl down', r > 1, r)

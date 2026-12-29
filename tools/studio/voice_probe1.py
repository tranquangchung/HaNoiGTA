"""voice_probe1.py — why does no mp3 reach 'playing' in headless? Try: plain,
after a trusted CDP keypress, and report play() rejection names."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

async def run(g):
    await patched(g, os.environ['GAME'])
    probe = """(async()=>{
      const u=new URL('assets/voice/462e73d6.mp3',document.baseURI).href;
      const a=new Audio(u); a.preload='auto';
      const ev=[]; ['playing','error','stalled','canplay','canplaythrough','loadeddata','loadedmetadata','pause','ended','waiting'].forEach(n=>a.addEventListener(n,()=>ev.push(n+':'+a.currentTime.toFixed(2))));
      let pn='resolved';
      try{ await a.play(); }catch(e){ pn=e.name+':'+e.message; }
      await new Promise(r=>setTimeout(r,2500));
      return JSON.stringify({ua:navigator.userAgent.slice(-30),act:navigator.userActivation?navigator.userActivation.isActive:null,pn:pn,ev:ev,rs:a.readyState,ns:a.networkState,ct:a.currentTime,dur:a.duration,muted:a.muted,vol:a.volume});
    })()"""
    print('plain   ', await g.js(probe))
    await g.key('KeyQ')          # trusted gesture via CDP
    await asyncio.sleep(0.3)
    print('afterkey', await g.js(probe))
    r = await g.js("(()=>{const a=new Audio();return JSON.stringify({ap:typeof a.play})})()")
    print(r)

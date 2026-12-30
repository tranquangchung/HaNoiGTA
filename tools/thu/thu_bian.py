import asyncio, json, os
"""every mystery errand from the picker with real time and real clicks: does the player land next to it, and does F3 go on?"""
async def run(g):
    await g.js("localStorage.clear();sessionStorage.setItem('thu','9');location.reload();1")
    for i in range(60):
        await asyncio.sleep(.5)
        try:
            if str(await g.js("window.__thu||0")) == '9': break
        except Exception: pass
    await asyncio.sleep(3)
    I = "(()=>{const s=GH.player.state,t=GH.bian.step,c=GH.bian.sv.cur;return JSON.stringify([c&&c.id,t&&t.obj,t&&+Math.hypot(t.x-s.x,t.z-s.z).toFixed(1),[s.x|0,s.z|0,+s.y.toFixed(1)],s.health])})()"
    for t in os.environ.get('TEN', 'ô đỏ,dép,thùng xốp,Bà cụ,Cụ Rùa,Gặp Số').split(','):
        print('BAM', t, await g.js("(()=>{document.getElementById('thuB').click();const b=[...document.querySelectorAll('#thuP button')].find(x=>x.textContent.includes('%s')&&/[^0-9.]/.test(x.textContent[0]));b.click();return b.textContent})()" % t), flush=True)
        await asyncio.sleep(3.5); print('KQ', await g.js(I), flush=True); await g.shot('b_' + str(abs(hash(t)) % 1000))
        if 'ô đỏ' in t:
            await g.js("(()=>{const q=GH.bian.step;GH.player.teleport(q.x,q.z,0);return 1})()"); await asyncio.sleep(2.5); print('KQ nhat', await g.js(I))
            await g.js("dispatchEvent(new KeyboardEvent('keydown',{code:'F3',key:'F3',bubbles:true}));1"); await asyncio.sleep(1.5); print('KQ F3', await g.js(I), await g.js("GH.bian.sv.cur.data.rode=true;1"))
            await asyncio.sleep(.5); await g.js("dispatchEvent(new KeyboardEvent('keydown',{code:'F3',key:'F3',bubbles:true}));1"); await asyncio.sleep(1.5); print('KQ F3 lan 2', await g.js(I), flush=True); await g.shot('f3')

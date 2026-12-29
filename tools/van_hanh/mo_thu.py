import asyncio,json
async def run(g):
    await g.js("window.__e=[];addEventListener('error',e=>__e.push(String(e.message)));1")
    print('BTN', await g.js("[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>b.id+':'+b.textContent.trim().slice(0,20)).join('|')"))
    await g.shot('0'); await g.key('Enter'); await asyncio.sleep(1); await g.js("(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.offsetParent&&/chơi|bắt đầu|start|play|tiếp/i.test(b.textContent));b&&b.click()})();1"); await asyncio.sleep(5); await g.shot('1')
    for i in range(9): await g.key('Enter'); await asyncio.sleep(.7)
    await g.shot('2'); await g.key('KeyL'); await asyncio.sleep(1.5); await g.shot('3'); await g.key('KeyL')
    print('NET', await g.js("(()=>{const r=performance.getEntriesByType('resource');return JSON.stringify({n:r.length,voice:r.filter(x=>/voice/.test(x.name)).map(x=>x.name.split('/').pop()+' '+x.responseStatus),bad:r.filter(x=>x.responseStatus>=400).map(x=>x.name),err:__e,said:window.GH&&GH.voice?GH.voice.last:'nogh'})})()"))

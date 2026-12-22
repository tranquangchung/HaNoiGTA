import asyncio, base64, json, os
H=os.path.dirname(os.path.abspath(__file__))
async def patched(g, url):
    """reload with main.js/story.js exposing test hooks; rAF gated"""
    await g.send('Fetch.enable', patterns=[{'urlPattern':'*src/main.js*','requestStage':'Response'},{'urlPattern':'*addons/story.js*','requestStage':'Response'}])
    async def pump():
        while True:
            d = await g.fq.get(); rid=d['requestId']
            b = await g.send('Fetch.getResponseBody', requestId=rid); t = base64.b64decode(b['body']).decode() if b.get('base64Encoded') else b['body']
            if 'main.js' in d['request']['url']: t += '\nwindow.__step=step;window.__render=()=>{ctx.zoom=ctx.zoom;frame(performance.now());};'
            else:
                assert 'ctx.story = api;' in t; t = t.replace('ctx.story = api;','ctx.story = api; window.__cur=()=>cur;',1)
            await g.send('Fetch.fulfillRequest', requestId=rid, responseCode=200, responseHeaders=[{'name':'Content-Type','value':'text/javascript'}], body=base64.b64encode(t.encode()).decode())
    asyncio.create_task(pump())
    await g.send('Page.addScriptToEvaluateOnNewDocument', source='(()=>{const r=window.requestAnimationFrame.bind(window);window.__run=true;const q=[];window.requestAnimationFrame=(f)=>{if(window.__run)return r(f);q.length=0;q.push(f);return 0;};window.__one=()=>{const f=q.pop();if(f)f(performance.now());};})();')
    await g.send('Page.navigate', url=url)
    await asyncio.sleep(1)
    assert await g.until('window.ready===true',90)
    import glob
    for f in [H+'/pilot.js']+sorted(glob.glob(H+'/policy/*.js')): await g.js(open(f).read())
async def snap(g, name):
    await g.js('window.__one()'); await g.js('window.__one()'); await asyncio.sleep(0.3); await g.shot(name)

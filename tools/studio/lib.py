import asyncio, base64, json, os
H=os.path.dirname(os.path.abspath(__file__))
async def patched(g, url):
    """reload with main.js/story.js exposing test hooks; rAF gated"""
    # LOI #39: bypass any registered service worker at the network level so the
    # Fetch interception below always sees the real network response. A sw.js
    # retry proxy otherwise answers before CDP Fetch (Response stage) and the
    # hooks never install ("window.__cur is not a function"). No-op when no SW
    # is registered; complements (does not conflict with) sw.js-side URL
    # pass-through. Network.enable must precede setBypassServiceWorker: on
    # Chromium 136.0.7103.25 (ms-playwright chromium-1169) the command is
    # accepted but silently inert without the domain enabled — verified A/B
    # (bypass on: origin body + ctrl=0; off/inert: SW-rewritten body + ctrl=1).
    await g.send('Network.enable')
    await g.send('Network.setBypassServiceWorker', bypass=True)
    await g.send('Fetch.enable', patterns=[{'urlPattern':'*src/main.js*','requestStage':'Response'},{'urlPattern':'*addons/story.js*','requestStage':'Response'}])
    async def pump():
        while True:
            d = await g.fq.get(); rid=d['requestId']
            b = await g.send('Fetch.getResponseBody', requestId=rid); t = base64.b64decode(b['body']).decode() if b.get('base64Encoded') else b['body']
            if 'main.js' in d['request']['url']: t += '\nwindow.__step=step;window.__frame=frame;window.__render=()=>{ctx.zoom=ctx.zoom;frame(performance.now());};'
            else:
                assert 'ctx.story = api;' in t; t = t.replace('ctx.story = api;','ctx.story = api; window.__cur=()=>cur;',1)
            await g.send('Fetch.fulfillRequest', requestId=rid, responseCode=200, responseHeaders=[{'name':'Content-Type','value':'text/javascript'}], body=base64.b64encode(t.encode()).decode())
    asyncio.create_task(pump())
    # PERF_FREEZE=1 installs the gate with __run=false: no real rAF frames run
    # while the page loads. frame() is registered at main.js module top level
    # and steps the whole sim per frame, so the load-speed-dependent number of
    # load frames shifted every unseeded Math.random offset — the same seed
    # built different worlds on a fresh boot vs a re-navigation. Opt-in; every
    # other scenario keeps the byte-identical old behaviour.
    gate = '(()=>{const r=window.requestAnimationFrame.bind(window);window.__run=%s;const q=[];window.requestAnimationFrame=(f)=>{if(window.__run)return r(f);q.push(f);return q.length;};window.__one=()=>{for(const f of q.splice(0))f(performance.now());};})();' % ('false' if os.environ.get('PERF_FREEZE') else 'true')
    await g.send('Page.addScriptToEvaluateOnNewDocument', source=gate)
    await g.send('Page.navigate', url=url)
    await asyncio.sleep(1)
    assert await g.until('window.ready===true',90)
    import glob
    for f in [H+'/pilot.js']+sorted(glob.glob(H+'/policy/*.js')): await g.js(open(f).read())
async def snap(g, name):
    await g.js('window.__one()'); await g.js('window.__one()'); await asyncio.sleep(0.3); await g.shot(name)
    from PIL import Image
    import statistics
    im = Image.open(os.environ.get('OUT', '.') + '/' + name + '.jpg').convert('L'); w, h = im.size
    if statistics.pstdev(im.crop((int(w*.36), int(h*.48), int(w*.66), int(h*.85))).resize((38, 24)).getdata()) < 2: print('BLANK VIEW', name)

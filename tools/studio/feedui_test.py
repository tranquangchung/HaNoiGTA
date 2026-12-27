# feedui_test.py — the Facebook board can be opened, resized, scrolled, liked and commented with a real mouse and keyboard.
import sys, os, json, asyncio
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
bad = []
def ck(n, ok, info=''):
    print('PASS' if ok else 'FAIL', n, str(info)[:200], flush=True)
    if not ok: bad.append(n)
G = "(()=>{const b=document.getElementById('sh-feed'),r=b.getBoundingClientRect(),t=b.querySelector('.tx');return JSON.stringify({l:r.left,t:r.top,w:r.width,h:r.height,b:r.bottom,open:b.classList.contains('open'),rows:b.querySelectorAll('.rw').length,fs:t?parseFloat(getComputedStyle(t).fontSize):0,cut:[...b.querySelectorAll('.rw')].filter(e=>!b.classList.contains('open')&&e.getBoundingClientRect().bottom>r.bottom).length})})()"
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false; ghStart()")
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<60;i++)__step(1/60);GH.feed.markRead();for(let i=0;i<10;i++)GH.feed.postForce('Bài số '+i+': '+'kẹt xe ở phố cổ, mọi người đi chậm thôi nhé. '.repeat(1+i%3),'post','t'+i);1")
    async def ticks(n=3): await g.js("for(let i=0;i<%d;i++){__step(1/60);__one()}1" % n)
    async def geo(): return json.loads(await g.js(G))
    async def mouse(t, x, y, **k): await g.send('Input.dispatchMouseEvent', type=t, x=x, y=y, **k)
    async def click(x, y):
        await mouse('mousePressed', x, y, button='left', clickCount=1); await mouse('mouseReleased', x, y, button='left', clickCount=1); await ticks(6)
    async def at(q): return json.loads(await g.js("(()=>{const r=document.querySelector(%s).getBoundingClientRect();return JSON.stringify([r.left+r.width/2,r.top+r.height/2])})()" % json.dumps(q)))
    async def drag(dx, dy):
        x, y = await at('#sh-feed .grip')
        await mouse('mousePressed', x, y, button='left', clickCount=1)
        await mouse('mouseMoved', x + dx, y + dy, button='left', buttons=1); await mouse('mouseReleased', x + dx, y + dy, button='left', clickCount=1); await ticks(6)
    for _ in range(40):                    # addons land after boot
        await ticks(2)
        if (await geo())['rows']: break
        await asyncio.sleep(.5)
    part = os.environ.get('PART', 'ab')
    a = await geo(); ck('compact: readable text, no cut rows', a['fs'] >= 13 and a['cut'] == 0 and a['rows'] >= 2, a)
    await snap(g, 'feed_compact')
    if 'a' in part:
        await drag(120, -70); b = await geo()
        ck('compact board follows the corner grip', b['w'] > a['w'] + 100 and b['h'] > a['h'] + 20 and not b['open'] and b['cut'] == 0, b)
        await drag(-120, 70)
    await g.key('KeyC'); await ticks(); c = await geo()
    ck('C opens the big view', c['open'] and c['rows'] >= 10 and c['h'] > 240 and c['fs'] >= 15, c)
    if 'a' in part:
        await drag(150, 0); d = await geo(); ck('big view resizes', d['w'] > c['w'] + 130, d['w'])
        x, y = await at('#sh-feed .hd .fb:nth-of-type(2)'); await click(x, y); e = await geo(); ck('A+ enlarges the text', e['fs'] == d['fs'] + 1, e['fs'])
        await mouse('mouseWheel', d['l'] + 80, d['t'] + 200, deltaX=0, deltaY=300); await asyncio.sleep(.5)
        sc = await g.js("document.querySelector('#sh-feed .rows').scrollTop"); ck('wheel scrolls the posts', sc > 100, sc)
    if 'b' in part:
        await g.js("document.querySelector('#sh-feed .rows').scrollTop=0;1")
        x, y = await at('#sh-feed .rw .act .fb'); await click(x, y)
        ck('like button works', await g.js("GH.feed.posts[0].liked===true&&/Đã thích/.test(document.querySelector('#sh-feed .rw .act .fb').textContent)"))
        x, y = await at('#sh-feed .rw .act .fb:nth-child(2)'); await click(x, y); await asyncio.sleep(.2)
        p0 = await g.js("JSON.stringify([GH.player.state.x,GH.player.state.z])")
        await g.send('Input.insertText', text='Đường này kẹt lắm'); await g.key('KeyM'); await ticks(3)
        await snap(g, 'feed_open')
        await g.send('Input.dispatchKeyEvent', type='keyDown', key='Enter', code='Enter', windowsVirtualKeyCode=13)
        await g.send('Input.dispatchKeyEvent', type='keyUp', key='Enter', code='Enter', windowsVirtualKeyCode=13); await ticks()
        ck('comment is posted and shown', await g.js("/Đường này kẹt lắm/.test((document.querySelector('#sh-feed .cm')||{}).textContent||'')"))
        n = [0, 0]
        for _ in range(12):                # the answer comes 2.5-6 s later, by the browser's clock
            await asyncio.sleep(1); await ticks(4)
            n = json.loads(await g.js("JSON.stringify([(GH.feed.posts.find(p=>p.cm)||{cm:[]}).cm.length,document.querySelectorAll('#sh-feed .cm').length])"))
            if n[1] >= 2: break
        ck('a resident answers', n[1] >= 2, 'data/shown %s' % n)
        await snap(g, 'feed_comment')
    await g.js("window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));1"); await ticks()
    f = await geo(); ck('Esc closes it without pausing', not f['open'] and not await g.js("!!GH.state.paused") and abs(f['w'] - a['w']) < 12, f)
    print('== feedui: %s' % ('PASS' if not bad else 'FAIL ' + ', '.join(bad)))

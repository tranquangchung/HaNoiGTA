"""chuot.py: look speed and direction, glitch jumps, drag fallback, and whether every panel gives the cursor back and returns it.
Headless Chrome refuses pointer lock, so the lock itself is played by a stand-in; clicks and keys are real."""
import asyncio, json, os
PART = os.environ.get('PART', 'A')
async def run(g):
    async def m(t, x, y, **k): await g.send('Input.dispatchMouseEvent', type=t, x=x, y=y, **k)
    async def key(c, k, vk):
        for t in ('rawKeyDown', 'keyUp'): await g.send('Input.dispatchKeyEvent', type=t, code=c, key=k, windowsVirtualKeyCode=vk)
        await g.js("ST(20);1"); await asyncio.sleep(1.2)
    await g.js("""window.__run=false;GH.story.debug.load({introSeen:true,done:[],cardSeen:[1]});ghStart();window.ST=n=>{for(let i=0;i<n;i++)__step(1/60)};ST(120);const p=GH.player;if(!p.state.onFoot)p.detachVehicle();ST(20);
      window.C=()=>p.camera;window.LK=()=>!!document.pointerLockElement;const cv=document.getElementById('game');
      window.F=()=>{__render();const e=GH.camera.matrixWorld.elements;return [-e[8],-e[10],e[0],e[2]]};window.MV=(x,y)=>dispatchEvent(new PointerEvent('pointermove',{movementX:x,movementY:y,bubbles:true}));1""")
    if PART == 'A':
        await m('mouseMoved', 500, 300); y0 = await g.js("C().yaw")
        await m('mousePressed', 500, 300, button='left', buttons=1, clickCount=1); await asyncio.sleep(.4)
        for i in range(10): await m('mouseMoved', 510 + 10 * i, 300, button='left', buttons=1)
        await asyncio.sleep(.1); y1 = await g.js("(()=>{ST(1);return C().yaw})()"); await m('mouseReleased', 600, 300, button='left', clickCount=1)
        print('KQ bi tu choi khoa: giu chuot keo 100px quay %.1f do' % ((y1 - y0) * 57.3))
    await g.js("""{let L=null;const cv=document.getElementById('game');Object.defineProperty(document,'pointerLockElement',{get:()=>L,configurable:true});const ch=()=>document.dispatchEvent(new Event('pointerlockchange'));
      cv.requestPointerLock=()=>{L=cv;ch();return Promise.resolve()};document.exitPointerLock=()=>{L=null;ch()}};1""")
    await m('mousePressed', 640, 300, button='left', clickCount=1); await m('mouseReleased', 640, 300, button='left', clickCount=1); await asyncio.sleep(.2)
    if PART == 'A':
        print('KQ bam vao game: khoa', await g.js("LK()"))
        print('KQ', await g.js("""(()=>{const a=F(),y=C().yaw,q=C().pitch;for(let i=0;i<10;i++)MV(10,0);ST(1);ST(20);const b=F(),t=b[0]*a[2]+b[1]*a[3];const dy=(C().yaw-y)*57.3;
          const q1=C().pitch;for(let i=0;i<10;i++)MV(0,8);ST(1);const dp=(C().pitch-q1)*57.3;const y2=C().yaw;MV(1500,0);ST(1);const glitch=(C().yaw-y2)*57.3;
          const y3=C().yaw;for(let i=0;i<40;i++)MV(50,0);ST(1);const flick=(C().yaw-y3)*57.3;const y4=C().yaw;ST(60);const drift=(C().yaw-y4)*57.3;
          C().sens=2;const y5=C().yaw;MV(100,0);ST(1);const s2=(C().yaw-y5)*57.3;C().sens=1;
          return 'lia phai 100px = '+dy.toFixed(1)+' do, nhin sang '+(t>0?'PHAI':'TRAI')+' | xuong 80px = '+dp.toFixed(1)+' do | nhay loi 1500px = '+glitch.toFixed(1)+' | vay nhanh 2000px = '+flick.toFixed(0)+' | tu troi sau khi dung = '+drift.toFixed(2)+' | nhay x2: '+s2.toFixed(1)})()"""))
        P = (('L nhiem vu','KeyL','l',76),('M ban do','KeyM','m',77))
    else:
        P = (('I dien thoai','KeyI','i',73),('U tui','KeyU','u',85),('F1 huong dan','F1','F1',112),('Esc tam dung','Escape','Escape',27))
    for name, code, k, vk in P:
        if not await g.js("LK()"): await g.js("document.getElementById('game').requestPointerLock();1")
        await key(code, k, vk); a = await g.js("JSON.stringify([LK(),GH.state.paused])"); await key(code, k, vk); b = await g.js("JSON.stringify([LK(),GH.state.paused])")
        print('KQ', name, '| mo: [khoa, dung hinh]', a, '| dong:', b)
        if await g.js("GH.state.paused"): await key('Escape', 'Escape', 27)

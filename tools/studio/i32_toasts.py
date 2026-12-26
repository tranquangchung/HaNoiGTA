# code32 item 3: max 2 toast lines, important-first, trivia queued, >6s queued dropped,
# never covering #st-panel at 1100x620 / 1280x660 / 1920x1080
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
SETUP="""(()=>{
  // isolate: swallow every game-originated toast, pass only our T32 ones through
  const ot=GH.hud.toast.bind(GH.hud);
  GH.hud.toast=(v,e,c,o)=>String(v).startsWith('T32:')?ot(v,e,c,o):null;
  const p=document.getElementById('st-panel');
  p.innerHTML='<div id="st-p-title">Nhiệm vụ cầu</div><div id="st-p-obj">Đến điểm giao hàng ở gợi ý trên bản đồ</div>';
  p.style.display='block';
  window.__rec={max:0,shown:[],ovl:[]};
  const box=document.getElementById('sh-toasts');
  new MutationObserver(()=>{window.__rec.max=Math.max(window.__rec.max,box.children.length);
    for(const c of box.children){const t=c.dataset.vi||'';if(t.startsWith('T32:')&&!window.__rec.shown.includes(t))window.__rec.shown.push(t)}
  }).observe(box,{childList:true,subtree:true});
  window.__samp=setInterval(()=>{const pr=p.getBoundingClientRect();
    for(const c of box.children){const r=c.getBoundingClientRect();
      if(r.left<pr.right&&r.right>pr.left&&r.top<pr.bottom&&r.bottom>pr.top)window.__rec.ovl.push('s:'+(c.dataset.vi||'?').slice(0,18))}},100);
  return 'set';})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    print('SETUP', await g.js(SETUP))
    await asyncio.sleep(7)                              # let PRE-era queued trivia go stale
    import json as J
    allck=[]
    for i,(w,h) in enumerate([(1100,620),(1280,660),(1920,1080)]):
        await g.send('Emulation.setDeviceMetricsOverride', width=w, height=h, deviceScaleFactor=1, mobile=False)
        for _ in range(10):                             # innerWidth must follow the emulation
            iw=await g.js("window.innerWidth")
            if iw==w: break
            await asyncio.sleep(0.3)
        # wait for dockStoryPanel to dock the panel under the top-left cluster
        docked=''
        for _ in range(16):
            docked=await g.js("document.getElementById('st-panel').style.top||''")
            if docked and not str(docked).startswith('JSERR'): break
            await asyncio.sleep(0.5)
        r=await g.js("""(()=>{
          document.getElementById('sh-toasts').innerHTML='';   // clear stale PRE toasts
          window.__rec={max:0,shown:[],ovl:[]};
          const T=(v)=>GH.hud.toast(v,'','#ffca28');
          T('T32: vụn alpha');T('T32: vụn beta');       // fill both slots with trivia
          T('T32: vụn gamma');T('T32: vụn delta');T('T32: vụn epsilon');  // 3 queued (>cap)
          T('T32: CSGT truy nã bạn');                    // important jumps the queue
          T('T32: Nhiệm vụ mới');                        // important #2
          const box=document.getElementById('sh-toasts');
          const now=[...box.children].map(c=>c.dataset.vi);
          const p=document.getElementById('st-panel'),pr=p.getBoundingClientRect();
          const br=box.getBoundingClientRect();
          return JSON.stringify({shown:now,pR:Math.round(pr.right),pT:Math.round(pr.top),bL:Math.round(br.left),shifted:!!box.style.left,docked:document.getElementById('st-panel').style.top,iw:window.innerWidth});
        })()""")
        d=J.loads(r) if r and not str(r).startswith('JSERR') else {}
        await g.shot('i32_toasts_%dx%d' % (w,h))
        # wait for the queue to flush (a queued trivia shows), then past the 6s stale line
        for _ in range(28 if i==0 else 16):
            s=await g.js("JSON.stringify(window.__rec.shown)")
            if ('gamma' in s or 'delta' in s): break
            await asyncio.sleep(0.5)
        await asyncio.sleep(5)                          # epsilon must cross 6 s old here
        r2=await g.js("clearInterval(window.__samp);JSON.stringify(window.__rec)")
        rec=J.loads(r2) if r2 and not str(r2).startswith('JSERR') else {'max':9,'shown':[],'ovl':['JSERR']}
        ck=lambda name,ok: (allck.append((name,ok)),print(('OK  ' if ok else 'FAIL')+' [%dx%d] '%(w,h)+name))
        ck('panel docked under cluster', d.get('docked') not in ('',None))
        ck('<=2 lines at once', rec['max']<=2)
        ck('important shown first', set(d.get('shown',[]))>= {'T32: CSGT truy nã bạn','T32: Nhiệm vụ mới'})
        ck('queued trivia shown', 'T32: vụn gamma' in rec['shown'] or 'T32: vụn delta' in rec['shown'])
        ck('stale (>6s) dropped', 'T32: vụn epsilon' not in rec['shown'])
        ck('no overlap with #st-panel', len(rec['ovl'])==0)
        if w==1100: ck('panel docks low, stack clear without shift', d['pT']>=220 or (d.get('shifted') and d['bL']>=d['pR']))
        if w==1920: ck('no shift needed at 1920', not d.get('shifted'))
    # narrow screen where the centred stack WOULD touch the docked panel: fitToasts must shift it
    await g.send('Emulation.setDeviceMetricsOverride', width=1000, height=700, deviceScaleFactor=1, mobile=False)
    for _ in range(10):
        iw=await g.js("window.innerWidth")
        if iw==1000: break
        await asyncio.sleep(0.3)
    await asyncio.sleep(0.6)
    r=await g.js("""(()=>{for(let i=0;i<30;i++)__render();
      GH.hud.toast('T32: kiểm dịch 1000','','#ffca28');
      const p=document.getElementById('st-panel'),pr=p.getBoundingClientRect();
      const b=document.getElementById('sh-toasts'),br=b.getBoundingClientRect();
      const ovl=[...b.children].some(c=>{const r=c.getBoundingClientRect();return r.left<pr.right&&r.right>pr.left&&r.top<pr.bottom&&r.bottom>pr.top});
      return JSON.stringify({shifted:!!b.style.left,pT:Math.round(pr.top),pR:Math.round(pr.right),bL:Math.round(br.left),ovl})})()""")
    d2=J.loads(r) if r and not str(r).startswith('JSERR') else {}
    ck('[1000x700] fitToasts shifts stack clear of panel', d2.get('shifted') and not d2.get('ovl'))
    if not (d2.get('shifted') and not d2.get('ovl')): print('  diag', d2)
    await g.shot('i32_toasts_1000x700')
    print('TOASTS', 'ALL OK' if all(ok for _,ok in allck) else 'FAILURES: '+str([n for n,ok in allck if not ok]))
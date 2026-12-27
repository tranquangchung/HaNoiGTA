# Xem lại thoại: câu dài ở lại đủ lâu, ← về câu trước, nhật ký mở từ bảng tạm dừng và điện thoại.
import os,sys,asyncio,json,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
R=[]
def ck(n,ok,x=''):
    R.append(ok); print('%s %s %s'%('ok  ' if ok else 'FAIL',n,'' if ok else x),flush=True)
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("localStorage.removeItem('hanoigta_talklog');window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<4;i++){PILOT.frames(.3);PILOT.tap('Enter')};1")
    J=lambda s: g.js("JSON.stringify(%s)"%s)
    gp=None
    for _ in range(50):
        i=json.loads(await g.js("(()=>{const st=GH.addons.find(a=>a.id==='story');for(let k=0;k<10;k++){__step(1/60);st.frame(1/60)}return JSON.stringify(GH.story.debug.info())})()"))
        if i.get('phase')=='card': await g.js("PILOT.tap('Enter')")
        gp=i.get('giverPos')
        if gp and i.get('phase')=='idle': break
    await g.js("(()=>{const p=GH.player.state;if(!p.onFoot)PILOT.tapE();PILOT.frames(.5);p.x=%f;p.z=%f;for(let k=0;k<30;k++)__step(1/60);PILOT.tap('KeyQ')})()"%(gp['x']+2.5,gp['z']+2.5))
    TX="((PILOT.ui().dlg||{}).tx||'')"
    async def full():
        p=None
        for _ in range(40):
            await g.js("PILOT.frames(.4)"); t=await g.js(TX)
            if t and t==p: return t
            p=t
        return p
    a=await full(); ck('thoại mở',bool(a),a)
    await g.js("PILOT.tap('Enter')"); b=await full(); ck('Enter sang câu sau',b and b!=a,(a,b))
    ck('có chỉ dẫn câu trước','câu trước' in (await g.js("document.body.innerText")) )
    await g.shot('tl_dlg')
    await g.js("PILOT.tap('ArrowLeft')"); c=await g.js(TX); ck('← về câu trước, hiện đủ ngay',c==a,(c,a))
    for _ in range(14):
        await g.js("PILOT.tap('Enter');PILOT.frames(.2)")
    ck('vào nhiệm vụ',json.loads(await J("GH.story.debug.info()"))['phase']=='active')
    L='Đây là một câu dài để người chơi kịp đọc hết, có cả đoạn hài ở cuối câu nên không được mất sớm.'
    t0=time.time(); await g.js("GH.hud.toast(%s,'');1"%json.dumps(L))
    await asyncio.sleep(1); await g.js("GH.hud.toast('Câu ngắn','');1")
    v=await g.js("document.getElementById('sh-toasts').innerText"); ck('câu mới không xóa câu dài chưa đọc',L in v and 'Câu ngắn' in v,v)
    await g.shot('tl_toast')
    await asyncio.sleep(max(0,5.2-(time.time()-t0))); v=await g.js("document.getElementById('sh-toasts').innerText"); ck('câu dài còn sau 5 giây',L in v,v)
    await asyncio.sleep(3.5); v=await g.js("document.getElementById('sh-toasts').innerText"); ck('rồi tự hết',L not in v,v)
    await g.js("PILOT.tap('Escape')"); await asyncio.sleep(.4)
    ck('nút trong bảng tạm dừng',await g.js("(()=>{const b=document.getElementById('tlog-pausebtn');if(!b||!b.offsetParent)return false;b.click();return true})()"))
    t=await g.js("document.getElementById('tlog').innerText"); ck('nhật ký có thoại, tên nhiệm vụ, câu dài',a in t and b in t and L in t and 'bánh mì đầu tiên' in t,t[:300])
    ck('không ghi trùng',t.count(a)==1,t.count(a))
    await asyncio.sleep(.4); await g.shot('tl_log')
    await g.js("PILOT.tap('Escape')"); ck('Esc đóng',await g.js("document.getElementById('tlog').style.display")=='none')
    ck('bảng tạm dừng còn đó',await g.js("GH.state.paused")==True)
    ck('có trong điện thoại',await g.js("(()=>{const p=GH.addons.find(a=>a.id==='phone');return JSON.stringify(p.apps||p.list||Object.keys(p)).includes('talklog')||document.body.innerHTML.includes('Xem lại thoại')})()"))
    print('== talklog: %d/%d %s'%(sum(map(bool,R)),len(R),'PASS' if all(R) else 'FAIL'))

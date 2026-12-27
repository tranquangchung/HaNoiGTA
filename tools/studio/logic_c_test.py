import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};window.__chu=[];new MutationObserver(L=>{for(const m of L)for(const e of m.addedNodes)if(e.classList&&e.classList.contains('sh-toast'))setTimeout(()=>__chu.push(e.innerText.split('\\n')[0]),0)}).observe(document.body,{childList:true,subtree:true})"
KE="if(GH.player.state.vehicle){PILOT.hold('KeyE',1);for(let i=0;i<4;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<10;i++)__step(1/60);}"
# code66 VIEC logic-C: tiền phải khớp lời nói — ăn uống chặn khi thiếu, bệnh viện trừ đúng 50k,
# phạt nồng độ cồn không âm ví + phần thiếu vào sổ nợ, bảng L hiện "Gần nhất" (fix ctx.addons)
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js(KE)
    # A. mua quà vỉa hè: thiếu tiền -> 'money', ví KHÔNG đổi; đủ tiền -> trừ đúng giá
    r=await g.js("""(()=>{const L=GH.addons.find(a=>a&&a.id==='life');const s=GH.player.state;
    L.debug.setHour(8);
    const sn=L.debug.snacks.find(i=>i.id==='v_che');
    s.money=sn.cost-5000;s.fed=40;s.health=40;
    const r1=L.debug.buySnack(sn.id);const m1=s.money;
    s.money=sn.cost*3;
    const r2=L.debug.buySnack(sn.id);const m2=s.money;
    return JSON.stringify({id:sn.id,cost:sn.cost,r1,m1,r2,m2,kỳVong_m1:sn.cost-5000,kỳVong_m2:sn.cost*3-sn.cost,fed:s.fed})})()""")
    await asyncio.sleep(.15); print('A an-uong', r, '|', await g.js("__chu.splice(0).join(' | ')"))
    # B. bệnh viện: thiếu 50k -> chặn, ví giữ nguyên; đủ -> trừ đúng 50.000, máu 100
    r=await g.js("""(()=>{const L=GH.addons.find(a=>a&&a.id==='life');const s=GH.player.state;const h=L.debug.hosp;
    if(!h)return 'khong co ctx.hosp';
    s.x=h.x;s.z=h.z;s.health=50;s.money=40000;
    const r1=L.debug.hospService();const m1=s.money;
    s.money=60000;
    const r2=L.debug.hospService();
    return JSON.stringify({r1,m1,r2,m2:s.money,health:s.health})})()""")
    await asyncio.sleep(.15); print('B benh-vien', r, '|', await g.js("__chu.splice(0).join(' | ')"))
    # C. chốt nồng độ cồn ban đêm: ví 500k bị phạt 2tr -> ví về 0 (không âm), thiếu 1.5tr ghi nợ (trần 100k)
    r=await g.js("""(()=>{const L=GH.addons.find(a=>a&&a.id==='life');const s=GH.player.state;
    const F=(GH.addons||[]).find(a=>a&&a.id==='fuel');
    L.debug.setHour(22);
    for(let i=0;i<900&&GH.biahoi.cpCount===0;i++)__step(1/60);
    if(GH.biahoi.cpCount===0)return 'khong co chot nao spawn';
    const d0=F.debt;s.money=500000;
    const ok=GH.biahoi.debug.catchTest();
    return JSON.stringify({ok,cp:GH.biahoi.cpCount,money:s.money,d0,d1:F.debt,drunk:GH.biahoi.drunk})})()""")
    await asyncio.sleep(.2); print('C chot-bia-hoi', r, '|', await g.js("__chu.splice(0).join(' | ')"))
    # D. bảng L mục Tài chính: ví khớp số, dòng Buôn bán có "Gần nhất" (fix tìm trade qua ctx.addons)
    r=await g.js("""(()=>{const s=GH.player.state;s.money=1234567;
    GH.mmenu.toggle();
    const el=document.getElementById('mm-root');const t=el?el.innerText:'';
    const digits=t.replace(/[^\\d]/g,'');
    return JSON.stringify({mo:!!el&&getComputedStyle(el).display!=='none',coTaiChinh:t.includes('TÀI CHÍNH'),coVi:t.includes('Ví:'),coGanNhat:t.includes('Gần nhất'),viKhop:digits.includes('1234567'),head:t.slice(0,220)})})()""")
    await asyncio.sleep(.15); print('D bang-L', r)
    await snap(g, 'logic_c_mmenu')
    await g.js("GH.mmenu.toggle()")
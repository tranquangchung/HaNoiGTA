# VIEC code61 — chữ và khung đè nhau: đo hình chữ nhật của MỌI khung HUD khi hiện
# đồng thời ở 3 cỡ cửa sổ (900x560, 1280x720, 1920x1080); không cặp nào được cắt nhau.
# Trạng thái thật: đơn Grap đang chạy (tracker + bubble "Người gửi" + toast "Đã lấy hàng"),
# offer box (nội dung thật giữ lại trước khi bấm Y), thẻ KẾT QUẢ ĐUA (race done giả),
# hint onboarding #tp-tip, toast góc, TEM pill, toạ độ, tên phố, speedo, feed.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/overlap_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
SIZES = [(900, 560), (1280, 720), (1920, 1080)]
TOL = 2          # px: chồng lấn <= 2px ở cả hai trục = chỉ chạm ranh giới, không tính
PAIR_OK = {('sh-mapwrap', 'sn-tag')}   # tag tên phố nằm TRONG mapwrap — không phải lỗi

SETUP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__steps=n=>{for(let i=0;i<n;i++)__step(1/60)};
  window.__vis=id=>{const el=document.getElementById(id);return !!el&&getComputedStyle(el).display!=='none'&&el.getBoundingClientRect().width>1};
  window.__rects=()=>{
    const ids=['sh-mapwrap','sn-tag','collect-pill','coords','sh-spdwrap','grapOffer','grapTrack','grapBubble','tp-tip','sh-rcard','sh-feed','sh-tl'];
    const out=[];
    for(const id of ids){const el=document.getElementById(id);if(window.__vis(id)){const r=el.getBoundingClientRect();
      out.push({id,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)})}}
    for(const bid of ['sh-toasts','sh-toasts-corner']){const box=document.getElementById(bid);
      if(box)for(const c of box.children){const r=c.getBoundingClientRect();
        out.push({id:bid+'['+String(c.dataset.vi||'').slice(0,14)+']',x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)})}}
    for(const sel of ['.sh-tl','#st-panel','#ph-root']){const el=document.querySelector(sel);
      if(el&&getComputedStyle(el).display!=='none'){const r=el.getBoundingClientRect();
        if(r.width>1)out.push({id:sel,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)})}}
    return out};
  window.__showAll=(mode)=>{   // giữ mọi khung hiện cùng lúc khi đo (thời lượng thật đã qua)
    for(const bid of ['sh-toasts','sh-toasts-corner']){const b=document.getElementById(bid);
      if(b)while(b.firstChild)b.removeChild(b.firstChild)}   // giải phóng slot (setTimeout thật chưa hết hạn)
    // offer và tracker không bao giờ hiện cùng nhau trong game thật -> đo 3 chế độ:
    // track/offer = thẻ KQ đua đang hiện (bubble + hint phải nhường); play = không thẻ
    const o=document.getElementById('grapOffer'),t=document.getElementById('grapTrack');
    if(mode==='offer'){if(o&&window.__offerHtml){o.innerHTML=window.__offerHtml;o.style.display='block'}if(t)t.style.display='none'}
    else{if(o)o.style.display='none';if(t&&window.__trackHtml){t.innerHTML=window.__trackHtml;t.style.display='block'}}
    const st=GH.race.state;
    if(mode==='play'){   // giờ thật: vừa lấy hàng, chưa có thẻ đua -> bubble hiện, rcard tắt
      if(window.__rcOrig)Object.assign(st,window.__rcOrig);
      const b=document.getElementById('grapBubble');
      if(b&&window.__bubbleHtml){b.innerHTML=window.__bubbleHtml;b.style.display='block'}
    }else{
      if(window.__rcFake&&st.phase!=='done')Object.assign(st,window.__rcFake);
    }
    GH.hud.update(GH.player.state,GH.missions,null);   // tick HUD đồng bộ -> rcard hiện TRƯỚC để toast góc đổi tuyến
    GH.hud.toast('Đã lấy hàng — giao đến CỜ VÀNG: Chợ Đồng Xuân · cách 1.2 km','Picked up — deliver to the yellow flag','',undefined);
    GH.hud.toast('Huy hiệu mới: Tay grapi Everywhere','New medal','#ffd166',{corner:true});
  };
  window.__diag=()=>{const r=document.getElementById('sh-rcard'),t=document.getElementById('grapTrack');
    return 'rcPh='+GH.race.state.phase+' rc='+(r?r.style.display+'/'+Math.round(r.getBoundingClientRect().width):'-')
      +' tk='+(t?t.style.display:'-')+' ph='+GH.gig.debug.info().phase};
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:500]), flush=True)

def inter(a, b):
    x = min(a['x'] + a['w'], b['x'] + b['w']) - max(a['x'], b['x'])
    y = min(a['y'] + a['h'], b['y'] + b['h']) - max(a['y'], b['y'])
    return (x, y) if x > TOL and y > TOL else None

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(SETUP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    # lên xe, nhận đơn hàng, tới điểm đón -> bubble + toast + tracker thật
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);__steps(10)}return 1})()")
    for _ in range(6):
        if await g.js("!GH.player.state.onFoot&&!!GH.player.state.vehicle"): break
        await g.js("PILOT.mount();__steps(30);1")
    await g.js("GH.gig.debug.make('hang');(()=>{const o=document.getElementById('grapOffer');window.__offerHtml=o?o.innerHTML:'';return 1})()")
    await g.js("PILOT.tap('KeyY');__steps(5);1")
    diag = await g.js("(()=>{const o=GH.gig.state.order;GH.player.teleport(o.ptA.x,o.ptA.z,0);__steps(8);"
               "const b=document.getElementById('grapBubble');window.__bubbleHtml=b?b.innerHTML:'';"
               "const t=document.getElementById('grapTrack');const d0=t?t.style.display:'?';"
               "GH.gig.frame(1/60);"
               "window.__trackHtml=(t&&t.innerHTML)?t.innerHTML:'';"
               "return 'phase='+GH.gig.debug.info().phase+' track0='+d0+' track1='+(t?t.style.display:'?')+' th='+window.__trackHtml.length+' bubble='+(window.__bubbleHtml?'y':'n')})()")
    print('GIG', diag, flush=True)
    # thẻ kết quả đua: đổi state THẬT của race module (thay object sẽ sập ctx.race.update)
    rc = await g.js("(()=>{window.__rcFake={phase:'done',"
               "results:[{name:'Minh',pos:1,money:60000},{name:'Hùng',pos:2,money:20000}],"
               "time:214.6,record:230.2,newRecord:true,halfPrize:true};"
               "window.__rcOrig={};for(const k of ['phase','results','time','record','newRecord','halfPrize'])"
               "window.__rcOrig[k]=GH.race.state[k];"
               "Object.assign(GH.race.state,window.__rcFake);"
               "__steps(5);return window.__vis('sh-rcard')})()")
    print('RCARD', rc, flush=True)
    # thẻ intro + thẻ chương của story có thể còn mở (tips coi đó là busy và
    # pause đồng hồ; thẻ chương tự đóng sau 6.5s sim — lâu hơn cả vòng chờ hint)
    # -> bấm Enter đóng ngay, bơm frame tới khi cả hai biến mất
    await g.js("""(()=>{const vis=(id)=>{const n=document.getElementById(id);
      return n&&getComputedStyle(n).display!=='none'};
      for(let i=0;i<40;i++){
        if(vis('st-intro')||vis('st-card'))PILOT.tap('Enter');
        else if(i>4&&!vis('st-intro')&&!vis('st-card'))break;
        else PILOT.frames(.3)}
      for(const id of ['st-intro','st-card']){const n=document.getElementById(id);
      if(n&&getComputedStyle(n).display!=='none')n.style.display='none'}return 1})()""")
    # hint onboarding thật: bubble mới hiện che hint (tips nhường) nên phải chờ thêm
    # vài giây sim nữa tới khi #tp-tip thật sự hiện; không được thì bơm thay (báo cáo)
    hint = await g.js("(()=>{const t=(GH.addons||[]).find(a=>a.id==='tips');const p0=t?t.debug.playT:-1;"
                      "window.__c0=t?t.debug.calls:-1;"
                      "for(let i=0;i<300&&!window.__vis('tp-tip');i++)__step(1/60);"
                      "window.__pAdv=(t?t.debug.playT:-1)-p0;"
                      "window.__cAdv=t?(t.debug.calls-window.__c0):-1;"
                      "return window.__vis('tp-tip')?'real':'no'})()")
    if hint != 'real':
        print('TIPS probe playT advanced %.2fs in 300 steps' % float(await g.js("window.__pAdv")), flush=True)
        print('TIPS diag', await g.js("(()=>{const t=(GH.addons||[]).find(a=>a.id==='tips');"
              "return 'callsAdv='+window.__cAdv+' playT='+t.debug.playT.toFixed(2)"
              "+' retBusy='+t.debug.retBusy+' retBlocked='+t.debug.retBlocked"
              "+' busyFlag='+t.debug.busyFlag+' why='+t.debug.busyWhy+' cur='+t.debug.cur})()"), flush=True)
        print('TIPS direct', await g.js("(()=>{const t=(GH.addons||[]).find(a=>a.id==='tips');if(!t)return 'none';"
              "const p0=t.debug.playT;for(let i=0;i<100;i++)t.update(1/60);"
              "const v=GH.player.state.vehicle;"
              "return 'direct='+(t.debug.playT-p0).toFixed(2)+' boat='+!!(v&&v.isBoat)"
              "+' order='+GH.addons.map(a=>a.id).join(',')})()"), flush=True)
    if hint != 'real':
        print('TIPS', await g.js("(()=>{const all=(GH.addons||[]).filter(a=>a.id==='tips');"
              "const t=all[0];if(!t)return 'no-tips-addon ids='+(GH.addons||[]).map(a=>a.id).join(',');"
              "const d=t.debug;const el=document.getElementById('tp-tip');"
              "return 'nTips='+all.length+' upd='+(typeof t.update)+' keys='+Object.keys(t).join('|')"
              "+' playT='+d.playT.toFixed(2)+' cur='+(d.cur?d.cur.id:'-')"
              "+' done='+JSON.stringify(d.done)+' el='+(el?el.style.display:'null')"
              "+' paused='+GH.state.paused+' started='+GH.state.started"
              "+' vis='+['st-intro','st-card','st-dlg','st-prompt','st-cue','mm-root','hp-ov','sh-bigmap','sh-bust']"
              ".filter(i=>{const n=document.getElementById(i);return n&&getComputedStyle(n).display!=='none'}).join(',')})()"), flush=True)
        await g.js("""(()=>{let el=document.getElementById('tp-tip');
          if(!el){const s=document.createElement('style');
            s.textContent='#tp-tip{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);z-index:25;display:none;pointer-events:none;background:rgba(10,16,32,.88);border:1px solid rgba(154,208,255,.55);border-radius:10px;padding:8px 14px;color:#eaf4ff;font:600 14px system-ui;max-width:min(440px,92vw);text-align:center;box-shadow:0 4px 18px rgba(0,0,0,.45)}#tp-tip .en{opacity:.6;font-size:12px;margin-top:3px}@media (max-width:1180px){#tp-tip{bottom:210px}}@media (pointer:coarse){#tp-tip{bottom:330px}}';
            document.head.appendChild(s);
            el=document.createElement('div');el.id='tp-tip';(document.getElementById('ui')||document.body).appendChild(el);
            el.innerHTML='<div class="vi">Nhấn W A S D để lái xe · Shift nitro · Space phanh.</div><div class="en">Press W A S D to drive — Shift nitro, Space to brake.</div>'}
          el.style.display='block';return 1})()""")
        hint = 'injected'
    print('HINT', hint, flush=True)
    # VIEC code83 mục 1: điện thoại dock + bảng nhiệm vụ phải cùng hiện mà không
    # che nhau — bật ch1m5 (objective 5 dòng + progress bar) để #st-panel hiện
    # kèm #ph-root trong mọi lần đo bên dưới.
    mst = await g.js("(()=>{GH.story.debug.start('ch1m5');GH.hud.update(GH.player.state,GH.missions,null);"
                     "return GH.story.debug.info().phase})()")
    print('MST', mst, flush=True)
    nbad = 0
    for (w, hgt) in SIZES:
        await g.send('Emulation.setDeviceMetricsOverride', width=w, height=hgt, deviceScaleFactor=1, mobile=False)
        await asyncio.sleep(0.4)
        await g.js("window.__one()")
        print('DIAG %dx%d trước: %s' % (w, hgt, await g.js("window.__diag()")), flush=True)
        for mode in ('track', 'offer', 'play'):
            # không gọi __one() ở đây: frame() -> gig.frame -> syncTrack sẽ re-show
            # tracker; __steps() chỉ chạy step (update), giữ đúng trạng thái __showAll chốt
            await g.js("window.__showAll(%r);window.__steps(2);1" % mode)
            await asyncio.sleep(0.3)   # chờ animation toast/thẻ chạy xong (rect ổn định)
            # VIEC: blocked() của tips đánh giá rect LUẬN THƯỜNG ngay sau __showAll khi
            # animation chưa chạy -> cho tips.update chạy thêm chút để nó thật sự nhường
            await g.js("window.__steps(12);1")
            await asyncio.sleep(0.1)
            rects = await g.js("JSON.stringify(window.__rects())")
            try: rects = json.loads(rects)
            except Exception: rects = []
            print('--- %dx%d/%s: %d khung | %s' % (w, hgt, mode, len(rects), await g.js("window.__diag()")), flush=True)
            for r in rects: print('    %-38s x%d y%d %dx%d' % (r['id'], r['x'], r['y'], r['w'], r['h']), flush=True)
            bad = []
            for i in range(len(rects)):
                for j in range(i + 1, len(rects)):
                    a, b = rects[i], rects[j]
                    key = tuple(sorted((a['id'], b['id'])))
                    if key in PAIR_OK or (a['id'], b['id']) in PAIR_OK: continue
                    ov = inter(a, b)
                    if ov: bad.append((a['id'], b['id'], ov))
            ck('%dx%d/%s không cặp nào đè nhau (%d khung)' % (w, hgt, mode, len(rects)), not bad, bad)
            for x in bad: nbad += 1
            await g.shot('overlap_%s_%dx%d' % (mode, w, hgt))
    print('TIPSFIN', await g.js("(()=>{const t=(GH.addons||[]).find(a=>a.id==='tips');"
          "const d=t?t.debug:{};const el=document.getElementById('tp-tip');"
          "return 'retBusy='+d.retBusy+' retBlocked='+d.retBlocked+' busyFlag='+d.busyFlag"
          "+' why='+d.busyWhy+' playT='+(d.playT||0).toFixed(2)+' cur='+(d.cur?d.cur.id:'-')"
          "+' elDisp='+(el?el.style.display:'null')})()"), flush=True)
    # VIEC task 4: quanh (306,-58) tên đường không được nhấp nháy khi đứng ranh giới;
    # chỉ đổi sau khi ở đường mới đủ lâu (3 tick 0.4s = 1.2s liên tục)
    sn = await g.js("""(()=>{const tag=document.getElementById('sn-tag');if(!tag)return 'notag';
      const tp=(x)=>{GH.player.teleport(x,-58,0);__steps(1)};
      tp(306);__steps(90);const a=tag.textContent;      // ở yên 1.5s -> chốt tên phía này
      // đứng đúng ranh giới 6s (neo vị trí để loại trừ trôi xe): tên không được đổi
      let flips=0;
      for(let i=0;i<40;i++){GH.player.teleport(306,-58,0);__steps(8);if(tag.textContent!==a)flips++}
      const mid=tag.textContent;
      tp(294);__steps(150);const b=tag.textContent;      // ở yên 2.5s phía bên kia -> phải đổi
      tp(306);__steps(150);const c=tag.textContent;      // quay lại -> phải đổi về lại
      return JSON.stringify({a,flips,mid,b,c})})()""")
    print('STREET', sn, flush=True)
    try:
        d = json.loads(sn)
        ck('task4 tên đường không nhấp nháy khi đứng ranh giới (neo 6s, 40 lần kiểm)', d['flips'] == 0, d)
        ck('task4 tên đường đổi sau khi ở yên đường mới', d['b'] != d['a'], d)
        ck('task4 tên đường quay lại đúng khi về bên cũ', d['c'] == d['a'], d)
    except Exception:
        ck('task4 đọc được #sn-tag', False, sn)
    npass = sum(1 for _, ok in R if ok)
    print('== overlap: %d/%d PASS, %d cặp đè' % (npass, len(R), nbad), flush=True)
    if npass < len(R): print('== overlap: FAIL', flush=True)
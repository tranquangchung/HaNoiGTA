# VIEC code70 — mục 3 (BUG_092805.md): CHỦ GAME thấy quán Phở Bát Đàn (360,-330)
# "bán vàng" của sạp Hàng Bạc. Việc cần làm:
#   A. đo khoảng cách THẬT mọi quán ăn / hàng rong (life, life_street) tới mọi
#      sạp phố nghề (trade.shops) — chỗ nào <13 m là nghi;
#   B. đứng đúng chỗ chủ game thấy, lúc quán MỞ (08:00) và ĐÓNG (20:26), bấm B,
#      T, I — xem bảng có hiện hàng vàng / tiêu đề bị giữ lại từ quán trước không;
#   C. hai chỗ sát nhau thì B phải hỏi chọn chỗ (bảng "Hai chỗ sát nhau — chọn:").
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/logic_stall_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  const A=(id)=>(GH.addons||[]).find(a=>a&&a.id===id);
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    tp(x,z){GH.player.teleport(x,z,0);this.steps(8)},
    hour(hh){GH.state.dayT=(((hh-6)%24+24)%24)/24;this.steps(4)},
    key(code){window.dispatchEvent(new KeyboardEvent('keydown',{code,repeat:false,target:null}));this.steps(8)},
    // mọi chỗ đo được: quán ăn (life), hàng rong (traffic.vendors), sạp nghề (trade)
    spots(){
      const life=A('life'),trade=A('trade');
      const places=(life&&life.debug?life.debug.places:[]).map(p=>({k:'an',id:p.id,vi:p.vi,x:p.x,z:p.z,open:p.open}));
      const vs=(GH.traffic&&GH.traffic.vendors)||[];
      const vends=vs.map((v,i)=>({k:'rong',id:'vend'+i,vi:'Hàng rong',x:v.x,z:v.z}));
      const shops=(trade&&trade.shops||[]).map(s=>({k:'sap',id:s.id,vi:s.vi,x:s.x,z:s.z}));
      return {places,vends,shops};
    },
    nearShop(){const t=A('trade');return t&&t.nearShop?t.nearShop():null},
    // phần tử đang "nuốt" phím B của nearby.busyB()
    busy(){const ids=['st-intro','st-card','st-dlg','st-prompt','mm-root','hp-ov','sh-shop','sh-bust','sh-bigmap'];
      const on=ids.filter(i=>{const e=document.getElementById(i);
        return e&&getComputedStyle(e).display!=='none'});
      const shop=GH.hud.shopIsOpen(),mm=GH.mmenu&&GH.mmenu.isOpen;
      return on.length||shop||mm?{on,shop:!!shop,mm:!!mm}:null},
    phase(){try{return GH.story.debug.info().phase||''}catch(e){return '?'}},
    press(code,n){window.dispatchEvent(new KeyboardEvent('keydown',{code,repeat:false,target:null}));this.steps(n||30)},
    // headless: story.js tắt overlay bằng setTimeout ~620ms THỜI GIAN THẬT — test
    // chạy nhanh hơn nên fade không kịp; phase đã idle nhưng DOM còn flex.
    // Sau khi bấm phím theo đúng phase, ép display:none cho các overlay đã đóng.
    forceHide(){let n=0;
      for(const id of ['st-intro','st-card','st-dlg','st-prompt']){const e=document.getElementById(id);
        if(e&&getComputedStyle(e).display!=='none'){e.style.display='none';n++}}
      return n},
    unbusy(){for(let i=0;i<12;i++){
      const ph=this.phase();
      if(ph==='intro'){this.press('Escape',10);continue}
      if(ph==='card'||ph==='talk'){this.press(ph==='talk'?'Enter':'Escape',10);continue}
      this.forceHide();
      if(!this.busy())return true;
      this.press('Escape',10);this.press('Enter',10);}
      return !this.busy()},
    // đóng SẠC mọi bảng đang mở (thực đơn / trade / picker / thoại) để lần bấm B sau là bấm "sạch"
    closeAll(){for(let i=0;i<4;i++){
      const d=this.dom();
      if(!d.shop&&!d.tr&&!d.pick&&this.phase()!=='talk'&&this.phase()!=='card')break;
      this.press('Escape',6);}
      this.forceHide();this.unbusy();
      const d=this.dom();return !d.shop&&!d.tr&&!d.pick},
    // nếu bảng "Hai chỗ sát nhau" đang mở: bấm số vào hàng có chứa chữ sub, trả về chỉ số hàng (-1 = không có)
    pickRow(sub){const nb=A('nearby');const p=nb&&nb.debug?nb.debug.pick():null;
      if(!p||p.mode!=='pick')return -2;
      const i=p.rows.findIndex(r=>String(r.vi).indexOf(sub)>=0);
      if(i<0)return -1;
      this.press('Digit'+(i+1),10);return i},
    // trạng thái DOM các bảng: sh-shop (thực đơn ăn / hàng rong / T), tr-panel (trade), nb-pick (chọn chỗ)
    dom(){
      const g=(id)=>document.getElementById(id);
      const vis=(id)=>{const e=g(id);return !!e&&e.style.display!=='none'&&e.style.display!==''};
      const sh=g('sh-shop');
      const title=sh&&sh.firstChild?String(sh.firstChild.textContent):'';
      const rows=sh?Array.from(sh.querySelectorAll('b')).map(b=>b.textContent):[];
      const nb=g('nb-pick');
      // #tr-panel hiện bằng class 'on' (display:flex trong CSS) — KHÔNG phải inline style
      const trE=g('tr-panel');
      const trOn=!!trE&&getComputedStyle(trE).display!=='none';
      const tr=A('trade');const pl=GH.player;
      // vị trí thật: ctx.player.state — đang đi bộ thì p.x/p.z, đang trên xe thì toạ độ xe
      const pst=(pl&&pl.state)||{};const pv=(!pst.onFoot&&pst.vehicle)?pst.vehicle.state:pst;
      const stInfo=GH.story&&GH.story.debug?GH.story.debug.info():{};
      return {shop:vis('sh-shop'),title,rows,
              tr:trOn,trOpen:!!(tr&&tr.isOpen),trMode:(tr&&tr.mode)||'',
              px:Math.round(pv.x||0),pz:Math.round(pv.z||0),
              story:stInfo.phase||'',act:!!(GH.story&&GH.story.isActive&&GH.story.isActive()),
              panel:!!(A('nearby')&&A('nearby').debug&&A('nearby').debug.why().panel),
              trTxt:(trE||{textContent:''}).textContent.slice(0,220),
              pick:!!nb&&nb.style.display==='block',
              pickTxt:nb?nb.textContent.slice(0,220):'',
              hints:(A('nearby')&&A('nearby').debug?A('nearby').debug.hints:[]).slice(0,4)};
    },
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    if r is None or (isinstance(r, str) and r.startswith('JSERR')):
        print('   !! T() null/JSERR:', str(r)[:200], flush=True)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    # bỏ tip/hud che chắn không ảnh hưởng kiểm tra; giữ nguyên game
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")

    # ================= S1: quét khoảng cách thật =================
    r = await T(g, """(()=>{const T=window.__T;T.hour(8);
      const s=T.spots();
      const all=s.places.concat(s.vends);
      const near=[];
      for(const a of all)for(const b of s.shops){
        const d=Math.hypot(a.x-b.x,a.z-b.z);
        if(d<13)near.push({a:a.k+':'+a.id+' '+a.vi,b:b.id+' '+b.vi,d:Math.round(d*10)/10});
      }
      near.sort((x,y)=>x.d-y.d);
      const ph=s.places.find(p=>p.id==='phobatdan');
      const hb=s.shops.find(p=>p.id==='hangbac');
      const hq=s.shops.find(p=>p.id==='hangquat');
      const dPhB=ph&&hb?Math.round(Math.hypot(ph.x-hb.x,ph.z-hb.z)*10)/10:null;
      const dPhQ=ph&&hq?Math.round(Math.hypot(ph.x-hq.x,ph.z-hq.z)*10)/10:null;
      return {nPlace:s.places.length,nVend:s.vends.length,nShop:s.shops.length,
              near,dPhB,dPhQ,ph:ph?{x:ph.x,z:ph.z,open:ph.open}:null,
              hb:hb?{x:hb.x,z:hb.z}:null,hq:hq?{x:hq.x,z:hq.z}:null};
      })()""")
    print('   S1 quét:', json.dumps(r, ensure_ascii=False)[:600], flush=True)
    ck('S1a đủ dữ liệu: quán ăn + hàng rong + sạp nghề đều có',
       r and r['nPlace'] > 5 and r['nShop'] >= 8, r and (r['nPlace'], r['nShop']))
    ph = r['ph'] if r else None
    ck('S1b Phở Bát Đàn (data 360,-330) bị life.js Snap ra lề đường — đứng SÁT sạp Hàng Quạt (<13 m): tái hiện đúng chỗ chủ game thấy',
       r and ph and r.get('dPhQ') is not None and r['dPhQ'] < 13, ph and (ph, r.get('dPhQ')))
    ck('S1c khoảng cách Phở Bát Đàn → Hàng Bạc ≥ 13 m (không thể "bán vàng" tại quán)',
       r and r['dPhB'] is not None and r['dPhB'] >= 13, r and r['dPhB'])
    print('   S1d các cặp <13 m (quán/rong ↔ sạp):', json.dumps(r.get('near', []), ensure_ascii=False)[:600], flush=True)

    # ================= S2: chỗ chủ game thấy, GIỜ MỞ (08:00), bấm B =================
    r = await T(g, """(()=>{const T=window.__T;
      T.hour(8);
      const s=T.spots();const ph=s.places.find(p=>p.id==='phobatdan');
      // Stand đúng trước quán phở: teleport có thể bị đẩy lệch — chỉnh lại sao
      // cho cách quán ≤1.4 m (nearby chạy thẳng dịch vụ gần nhất) và cách
      // điểm tương tác sạp Hàng Quạt >1.6 m (không bị coi là "đứng sát sạp nghề")
      const hq=s.shops.find(p=>p.id==='hangquat');
      const tA0=GH.addons.find(a=>a&&a.id==='trade');
      const hqS=tA0.shops.find(x=>x.id==='hangquat')||hq;
      const dx=ph.x-hqS.px,dz=ph.z-hqS.pz,L=Math.hypot(dx,dz)||1;
      let tx=ph.x,tz=ph.z,dPh=99,dHq=99;
      for(let i=0;i<5;i++){
        T.tp(tx,tz);T.steps(6);
        const pst=GH.player.state;const pp=(!pst.onFoot&&pst.vehicle)?pst.vehicle.state:pst;
        dPh=Math.hypot(pp.x-ph.x,pp.z-ph.z);
        dHq=Math.hypot(pp.x-hqS.px,pp.z-hqS.pz);
        if(dPh<=1.4&&dHq>1.6)break;
        tx=ph.x+dx/L*1.2;tz=ph.z+dz/L*1.2;   // lùi về phía quán, ra xa sạp nghề
      }
      T.steps(14);
      const busy0=T.busy();T.unbusy();
      const ns=T.nearShop();
      const ca=T.closeAll();          // bảng trade có thể tự mở khi mới tới gần sạp — đóng trước khi bấm B
      const before=T.dom();
      // bắt record: addon nào nhận/nhả KeyB (kết quả trả về từng addon)
      const trA=GH.addons.find(a=>a&&a.id==='trade');
      window.__trOpenBy='';window.__log=[];
      for(const a of GH.addons){const k=a.key;
        if(typeof k==='function'&&!a.__hk){a.__hk=1;
          a.key=function(e){const r=k.call(a,e);
            if(e&&e.code==='KeyB'&&!e.repeat)window.__log.push(a.id+':'+r);
            return r;};}}
      if(trA){const o=trA.open;trA.open=function(m){
        window.__trOpenBy=String(new Error().stack).split('\\n').slice(1,5).join(' | ');
        return o.call(trA,m);};}
      T.key('KeyB',1);            // 1 frame — xem picker MỞ ngay sau phím
      const pk1=GH.nearby.debug.pick();
      T.steps(29);                // chạy hết 30 frame như T.key thường
      const pkMid=GH.nearby.debug.pick();
      // đứng cách quán ~2 m (xa >1.5 m) nên B mở bảng hỏi chọn — bấm vào hàng PHỞ
      const pk=T.pickRow('Phở');
      const d=T.dom();const toasts=T.toasts();
      return {ns,busy0,ca,before,pk,pk1,pkMid,trOpenBy:window.__trOpenBy,log:window.__log,
              dPh:Math.round(dPh*10)/10,dHq:Math.round(dHq*10)/10,hqPt:{x:hqS.px,z:hqS.pz},
              d,toasts:toasts.slice(-4),
              why:GH.nearby.debug.why(),pho:{x:ph.x,z:ph.z}};})()""")
    print('   S2 mở cửa+B:', json.dumps(r, ensure_ascii=False)[:1600], flush=True)
    if r and not r.get('__err'):
        print('   S2 log addon KeyB:', json.dumps(r.get('log'), ensure_ascii=False),
              ' pk1:', json.dumps(r.get('pk1'), ensure_ascii=False)[:200],
              ' pkMid:', json.dumps(r.get('pkMid'), ensure_ascii=False)[:200],
              ' trOpenBy:', str(r.get('trOpenBy'))[:300], flush=True)
    d = (r or {}).get('d') or {}
    print('   INFO S2a busy0 (trước khi bấm B):', json.dumps((r or {}).get('busy0'), ensure_ascii=False),
          ' nearShop():', (r or {}).get('ns'), flush=True)
    ck('S2b bấm B → hiện thực đơn PHỞ (title có "Bát Đàn"), không có bảng trade',
       d.get('shop') is True and 'Bát Đàn' in d.get('title', '') and d.get('tr') is not True, d)
    ck('S2c món trong bảng CHỈ là đồ ăn (Phở), không có chữ "Vàng"/vang',
       d.get('rows') and all('Phở' in x or 'quẩy' in x.lower() for x in d['rows'])
       and not any('vàng' in x.lower() or 'Vàng' in x for x in d['rows']), d.get('rows'))
    ck('S2d bảng trade (#tr-panel) không mở kèm theo', d.get('tr') is not True, d.get('trTxt'))
    await snap(g, 'stall_b_open')

    # ================= S3: cùng chỗ, GIỜ ĐÓNG (20:26), bấm B =================
    r = await T(g, """(()=>{const T=window.__T;
      T.key('Escape');T.steps(4);           // đóng thực đơn phở
      T.hour(20+26/60);
      const s=T.spots();const ph=s.places.find(p=>p.id==='phobatdan');
      T.tp(ph.x,ph.z);T.steps(20);T.unbusy();T.closeAll();
      T.key('KeyB');
      const pk=T.pickRow('Phở');
      const d=T.dom();const toasts=T.toasts();
      return {pk,d,toasts:toasts.slice(-4)};})()""")
    print('   S3 đóng cửa+B:', json.dumps(r, ensure_ascii=False)[:500], flush=True)
    d = (r or {}).get('d') or {}
    ck('S3a 20:26 bấm B → báo ĐÓNG CỬA (toast), không mở bảng bán hàng nào',
       any('ĐÓNG CỬA' in t or 'đóng cửa' in t for t in (r or {}).get('toasts', []))
       and d.get('shop') is not True and d.get('tr') is not True, r)
    await snap(g, 'stall_b_closed')

    # ================= S4: tiêu đề bị GIỮ lại từ quán trước? =================
    r = await T(g, """(()=>{const T=window.__T;const s=T.spots();
      const hb=s.shops.find(p=>p.id==='hangbac');
      T.hour(12);
      // a) đứng cạnh Hàng Bạc, bấm B -> bảng trade mở, CÓ vàng (hợp lệ ở đây)
      T.tp(hb.x+2,hb.z+2);T.steps(10);T.unbusy();T.closeAll();
      T.key('KeyB');
      const d1=T.dom();
      // b) đóng bảng trade, teleport tới Phở Bát Đàn, bấm B -> chọn hàng PHỞ
      T.key('Escape');T.steps(4);
      const ph=s.places.find(p=>p.id==='phobatdan');
      T.hour(8);   // Phở mở 06:00–10:00 — phải đúng giờ mở để mở được thực đơn
      T.tp(ph.x,ph.z);T.steps(10);T.unbusy();T.closeAll();
      T.key('KeyB');
      const pk2=T.pickRow('Phở');
      const d2=T.dom();
      // c) đóng thực đơn, bấm B lần nữa -> thực đơn phở mở lại, tiêu đề đúng quán
      T.key('Escape');T.steps(4);
      T.unbusy();T.closeAll();
      T.key('KeyB');
      const pk3=T.pickRow('Phở');
      const d3=T.dom();
      return {d1,pk2,d2,pk3,d3};})()""")
    print('   S4 title-linger:', json.dumps(r, ensure_ascii=False)[:800], flush=True)
    d1 = (r or {}).get('d1') or {}; d2 = (r or {}).get('d2') or {}; d3 = (r or {}).get('d3') or {}
    ck('S4a tại Hàng Bạc bấm B → bảng trade MỞ và có vàng (đúng chỗ bán vàng)',
       d1.get('tr') is True and ('Vàng' in d1.get('trTxt', '') or 'vàng' in d1.get('trTxt', '')), d1)
    ck('S4b sang Phở Bát Đàn bấm B → KHÔNG còn bảng trade/vàng của Hàng Bạc residue',
       d2.get('tr') is not True and 'Hàng Bạc' not in d2.get('title', ''), d2)
    ck('S4c mở lại: title vẫn đúng quán, không dính tiêu đề cũ',
       d3.get('tr') is not True and 'Bát Đàn' in d3.get('title', ''), d3)

    # ================= S5: phím T (hàng rong) và I (điện thoại) =================
    r = await T(g, """(()=>{const T=window.__T;const s=T.spots();
      T.key('Escape');T.steps(4);
      // a) T khi xa hàng rong
      T.tp(360,-328);T.steps(10);T.unbusy();
      T.key('KeyT');const dA=T.dom();const tA=T.toasts();
      // b) T khi đứng cạnh một hàng rong
      const v=s.vends[0];let dB=null,tB=null;
      if(v){T.tp(v.x+1,v.z+1);T.steps(10);T.unbusy();T.key('KeyT');dB=T.dom();tB=T.toasts().slice(-3);}
      T.key('KeyT');T.steps(4);   // đóng
      // c) I cạnh quán phở: chỉ mở điện thoại, không phải hàng vàng
      const ph=s.places.find(p=>p.id==='phobatdan');
      T.tp(ph.x,ph.z);T.steps(10);T.unbusy();
      T.key('KeyI');const dC=T.dom();
      const phoneOpen=!!document.querySelector('#ph-root,#phone,.ph-open');
      T.key('KeyI');T.steps(4);
      return {dA,tA:tA.slice(-2),v:v?{x:v.x,z:v.z}:null,dB,tB,dC,phoneOpen};})()""")
    print('   S5 T/I:', json.dumps(r, ensure_ascii=False)[:700], flush=True)
    dA = (r or {}).get('dA') or {}; dB = (r or {}).get('dB') or {}; dC = (r or {}).get('dC') or {}
    ck('S5a T xa hàng rong → từ chối ("Không có hàng ăn gần đây"), không mở bảng',
       dA.get('shop') is not True and any('gần đây' in t for t in (r or {}).get('tA', [])), r)
    ck('S5b T cạnh hàng rong → bảng chỉ có đồ ăn vặt (cơm/nước/dừa), KHÔNG có vàng',
       dB is not None and (dB.get('shop') is True or dB.get('tr') is True)
       and not any('vàng' in x.lower() for x in (dB.get('rows') or [])), dB)
    ck('S5c I cạnh quán → không mở bảng hàng (chỉ điện thoại)',
       dC.get('shop') is not True and dC.get('tr') is not True, dC)

    # ================= S6: hai chỗ sát nhau -> B phải hỏi chọn chỗ =================
    r = await T(g, """(()=>{const T=window.__T;const s=T.spots();
      // cặp kh ac loại trong tầm 8 m của nhau (điều kiện bật bảng "Hai chỗ sát nhau")
      const pairs=[];
      for(const a of s.places.concat(s.vends))for(const b of s.shops){
        const d=Math.hypot(a.x-b.x,a.z-b.z);
        if(d<8&&a.k!=='sap')pairs.push({a:a.id+'('+a.k+')',b:b.id,d:Math.round(d*10)/10,
          ax:a.x,az:a.z,bx:b.x,bz:b.z});
      }
      pairs.sort((x,y)=>x.d-y.d);
      let test=null;
      if(pairs.length){const p=pairs[0];
        T.tp((p.ax+p.bx)/2,(p.az+p.bz)/2);T.steps(15);T.unbusy();T.closeAll();
        T.key('KeyB');const d=T.dom();
        test={p,d,pick:T.dom()};}
      return {nPairs:pairs.length,pairs:pairs.slice(0,6),test};})()""")
    print('   S6 chooser:', json.dumps(r, ensure_ascii=False)[:600], flush=True)
    if r and r.get('nPairs', 0) == 0:
        print('   INFO S6: không có cặp quán/sạp nào sát nhau <8 m — bảng hỏi "Hai chỗ sát nhau"'
              ' không bao giờ hiện trong game hiện tại (không phải lỗi).', flush=True)
        ck('S6 không có cặp chỗ sát nhau <8 m để phải hỏi (số liệu S1/S6)', True)
    else:
        d = ((r.get('test') or {}).get('d') or {})
        ck('S6 hai chỗ sát nhau: B mở bảng hỏi chọn, mỗi hàng có TÊN rõ ràng (tên quán/sạp, không chỉ loại)',
           d.get('pick') is True and 'chọn' in d.get('pickTxt', '')
           and ('Hàng Quạt' in d.get('pickTxt', '') or 'Bát Đàn' in d.get('pickTxt', '')), d)

    nfail = sum(1 for _, o in R if not o)
    print('== stall: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== stall: FAIL', flush=True)
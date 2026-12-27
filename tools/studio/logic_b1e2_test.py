# VIEC code70 — bài test THEO CHỐT CỦA CHỦ GAME (BUG_092805.md):
#   B1 ngủ khi đang có đơn Grap (toPickup/toDrop): vẫn cho ngủ, NHƯNG mất đơn,
#      không được tiền (ví chỉ −20k phòng ngủ); sau đó nhận đơn mới được.
#   E2 phím R khi đang có đơn: vẫn cho đua, NHƯNG mất đơn, không được tiền.
#   Bị từ chối (đang ngồi xe / thiếu 20k / bị truy nã / không gần giường /
#   không có xe hai bánh khi đua) -> đơn GIỮ NGUYÊN, không tính hủy.
#   Đơn đang chờ bấm Y (offer): cho trôi, KHÔNG tính hủy.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/logic_b1e2_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    st(){return JSON.parse(JSON.stringify(GH.gig.state))},
    money(){return GH.player.state.money},
    cancels(){return GH.gig.stats().cancels},
    tp(pt){GH.gig.debug.teleportTo(pt);this.steps(6)},
    onFoot(){if(!(GH.player.state.onFoot&&!GH.player.state.vehicle)){
      try{GH.player.detachVehicle()}catch(e){} this.steps(20)}
      return !!(GH.player.state.onFoot&&!GH.player.state.vehicle)},
    needMount(){if(!GH.player.state.onFoot&&GH.player.state.vehicle)return true;
      for(let i=0;i<6;i++){const v=GH.startVehicle;
        if(v&&GH.player.state.onFoot){GH.player.teleport(v.state.x+1.2,v.state.z,0);this.steps(10)}
        PILOT.mount();this.steps(30);
        if(!GH.player.state.onFoot&&GH.player.state.vehicle)return true}
      return false},
    atInn(){const n=(GH.inns||[])[0];if(!n)return false;this.tp({x:n.x+3,z:n.z+3});return true},
    // tao don that: make() -> accept() -> (toDrop: cho chạy tới điểm đón ptA)
    newOrder(kind,want){
      for(let i=0;i<40;i++){
        if(GH.gig.debug.make(kind)!==true){this.steps(60);continue}
        if(want==='offer')return 'offer';
        GH.gig.accept();this.steps(6);
        let ph=GH.gig.state.phase;
        if(ph!=='toPickup'){GH.gig.reject();continue}
        if(want==='toPickup')return ph;
        const o=GH.gig.state.order;
        this.tp(o.ptA);this.steps(240);
        ph=GH.gig.state.phase;
        if(ph==='toDrop')return ph;
        GH.gig.reject();
      }
      return null;
    },
    drop(){try{GH.gig.cancel()}catch(e){} this.steps(6)},
    raceAtLine(){const L=GH.race.state.line;this.tp({x:L.x,z:L.z});this.steps(40);
      return !!GH.race.state.nearLine},
    keyR(){window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'}));this.steps(10)},
    raceOff(){try{GH.race.cancel()}catch(e){} this.steps(6)},
    sleep(){const p=(GH.addons||[]).find(a=>a&&a.id==='phone');p.act('sleep');
      return p.debug().lastResult},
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

async def mount(g):
    await g.js("(()=>{const v=GH.startVehicle,s=GH.player.state;"
               "if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);__T.steps(10);}return 1})()")
    for _ in range(6):
        if await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): return True
        await g.js("PILOT.mount();(()=>{__T.steps(30);return 1})()")
    return await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    # mở khóa đua tự do (pattern mix2): story done 41 nhiệm vụ đầu
    unl = await T(g, """(()=>{const ids=[];
      for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));
      GH.story.debug.load({done:ids.slice(0,41),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});
      __T.steps(60);return GH.race.state.unlocked})()""")
    ck('S0 mở khóa đua tự do', unl is True, unl)
    ck('S0b lên được xe máy', await mount(g))

    # ================= S1: NGỦ khi đơn HÀNG toPickup =================
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);GH.player.state.money=500000;
      if(!T.onFoot())return {err:'khong xuong xe'};
      if(!T.atInn())return {err:'khong thay nha nghi'};
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don hang that bai',ph:ph0};
      const m0=T.money(),c0=T.cancels(),d0=GH.state.dayN;
      const res=T.sleep();T.steps(30);
      const toasts=T.toasts();
      return {res,ph:T.st().phase,m0,m1:T.money(),c0,c1:T.cancels(),d0,d1:GH.state.dayN,
              toast:toasts.find(t=>t.includes('Ngủ quên'))||null};})()""")
    print('   S1 ngủ+hang/toPickup:', json.dumps(r, ensure_ascii=False)[:300], flush=True)
    ck('S1a ngủ thành công khi đang có đơn (chủ game: CHO NGỦ)',
       r and r.get('res') and r['res'].get('ok') is True and r.get('d1') == (r.get('d0') or 0) + 1, r)
    ck('S1b đơn HÀNG bị MẤT (phase idle), tính 1 lần hủy',
       r and r.get('ph') == 'idle' and r.get('c1') == r.get('c0') + 1, r)
    ck('S1c ví CHỈ trừ 20k phòng, không cộng tiền đơn',
       r and r.get('m1') == r.get('m0') - 20000, r)
    ck('S1d đúng chữ chốt: "Ngủ quên mất khách — mất đơn Grap, không có tiền."',
       r and r.get('toast') and 'Ngủ quên mất khách' in r['toast'] and 'mất đơn Grap' in r['toast'], r)
    await snap(g, 'b1e2_sleep_hang')
    # sau đó vẫn nhận được đơn mới (đơn thật, không dùng make): chờ hết cool 20s
    await mount(g)
    nat = await T(g, """(()=>{const T=window.__T;T.steps(1500);
      let ph=T.st().phase,natOffer=(ph==='offer');
      if(!natOffer&&T.newOrder('hang','toPickup')!=='toPickup')return {err:'don moi khong nhan duoc',ph};
      T.drop();return {natOffer,ph:T.st().phase}})()""")
    ck('S1e sau khi mất đơn: vẫn nhận được đơn mới (tự nhiên hoặc qua make)',
       nat and not nat.get('err'), nat)

    # ================= S2: NGỦ khi đơn KHÁCH toDrop =================
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);GH.player.state.money=500000;
      // khách chỉ lên xe khi đang ngồi trên xe (gig.js:686) -> nhận đơn +
      // chạy tới điểm đón TRÊN XE, rồi xuống xe bộ để ngủ (đúng tình huống
      // "đang chở khách rồi ngủ quên")
      if(!T.needMount())return {err:'khong len xe'};
      const ph0=T.newOrder('ong','toDrop');
      if(ph0!=='toDrop')return {err:'tao don ong toDrop that bai',ph:ph0};
      if(!T.onFoot())return {err:'khong xuong xe'};
      if(!T.atInn())return {err:'khong thay nha nghi'};
      const m0=T.money(),c0=T.cancels();
      const res=T.sleep();T.steps(30);
      const toasts=T.toasts();
      return {res,ph:T.st().phase,m0,m1:T.money(),c0,c1:T.cancels(),
              toast:toasts.find(t=>t.includes('Ngủ quên'))||null};})()""")
    print('   S2 ngủ+ong/toDrop:', json.dumps(r, ensure_ascii=False)[:300], flush=True)
    ck('S2a ngủ khi đang chở KHÁCH (toDrop): ngủ được, đơn mất, không tiền',
       r and r.get('res') and r['res'].get('ok') is True and r.get('ph') == 'idle'
       and r.get('c1') == r.get('c0') + 1 and r.get('m1') == r.get('m0') - 20000
       and r.get('toast') is not None, r)

    # ================= S3: ĐUA (R) khi đơn HÀNG toPickup =================
    ck('S3a0 còn trên xe cho đợt đua', await mount(g))
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don that bai',ph:ph0};
      if(!T.needMount())return {err:'khong len xe'};
      const nl=T.raceAtLine();
      const m0=T.money(),c0=T.cancels();
      T.keyR();
      const toasts=T.toasts();
      return {nl,rph:GH.race.state.phase,gph:T.st().phase,m0,m1:T.money(),c0,c1:T.cancels(),
              toast:toasts.find(t=>t.includes('Bỏ khách'))||null};})()""")
    print('   S3 đua+hang/toPickup:', json.dumps(r, ensure_ascii=False)[:300], flush=True)
    ck('S3a R khi đang có đơn HÀNG: đua KHỞI ĐỘNG (chủ game: CHO ĐUA)',
       r and r.get('nl') is True and r.get('rph') in ('count', 'race'), r)
    ck('S3b đơn HÀNG bị MẤT khi đua bắt đầu, tính 1 lần hủy',
       r and r.get('gph') == 'idle' and r.get('c1') == r.get('c0') + 1, r)
    ck('S3c ví không đổi (đua không mất tiền, không cộng tiền đơn)',
       r and r.get('m1') == r.get('m0'), r)
    ck('S3d đúng chữ chốt: "Bỏ khách đi đua — mất đơn Grap, không có tiền."',
       r and r.get('toast') and 'Bỏ khách đi đua' in r['toast'], r)
    await snap(g, 'b1e2_race_hang')
    await T(g, "(()=>{window.__T.raceOff();window.__T.drop();return 1})()")

    # ================= S4: ĐUA (R) khi đơn KHÁCH toDrop =================
    ck('S4a lên xe cho đợt đua khách', await mount(g))
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);
      const ph0=T.newOrder('ong','toDrop');
      if(ph0!=='toDrop')return {err:'tao don ong toDrop that bai',ph:ph0};
      if(!T.needMount())return {err:'khong len xe lai'};
      const nl=T.raceAtLine();
      const m0=T.money(),c0=T.cancels();
      T.keyR();
      const toasts=T.toasts();
      return {nl,rph:GH.race.state.phase,gph:T.st().phase,m0,m1:T.money(),c0,c1:T.cancels(),
              toast:toasts.find(t=>t.includes('Bỏ khách'))||null};})()""")
    print('   S4 đua+ong/toDrop:', json.dumps(r, ensure_ascii=False)[:300], flush=True)
    ck('S4b R khi đang chở KHÁCH: đua khởi động, đơn MẤT (idle), không tiền, ví không đổi',
       r and r.get('nl') is True and r.get('rph') in ('count', 'race') and r.get('gph') == 'idle'
       and r.get('c1') == r.get('c0') + 1 and r.get('m1') == r.get('m0') and r.get('toast') is not None, r)
    await T(g, "(()=>{window.__T.raceOff();window.__T.drop();return 1})()")

    # ================= các TRƯỜNG HỢP BỊ TỪ CHỐI: đơn phải còn nguyên =================
    # S5 ngủ khi đang NGỒI TRÊN XE
    ck('S5a lên xe', await mount(g))
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);GH.player.state.money=500000;
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don that bai',ph:ph0};
      const onVeh=!GH.player.state.onFoot&&!!GH.player.state.vehicle;
      const m0=T.money(),c0=T.cancels();
      const res=T.sleep();T.steps(10);
      return {onVeh,res,ph:T.st().phase,m0,m1:T.money(),c0,c1:T.cancels()};})()""")
    ck('S5b ngủ khi đang ngồi xe: BỊ TỪ CHỐI, đơn hàng toPickup còn nguyên, ví/cancels không đổi',
       r and r.get('onVeh') and r.get('res') and r['res'].get('ok') is False
       and r.get('ph') == 'toPickup' and r.get('m1') == r.get('m0') and r.get('c1') == r.get('c0'), r)
    await T(g, "(()=>{window.__T.drop();return 1})()")

    # S6 ngủ khi đang BỊ TRUY NÃ
    r = await T(g, """(()=>{const T=window.__T;
      if(!T.onFoot())return {err:'khong xuong xe'};
      GH.police.setHeat(2);T.steps(6);
      if(!T.atInn())return {err:'khong thay nha nghi'};
      GH.player.state.money=500000;
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don that bai',ph:ph0};
      const st=GH.police.stars,c0=T.cancels();
      const res=T.sleep();T.steps(10);
      GH.police.setHeat(0);
      return {st,res,ph:T.st().phase,c0,c1:T.cancels()};})()""")
    ck('S6 ngủ khi bị truy nã (2 sao): BỊ TỪ CHỐI, đơn còn nguyên',
       r and r.get('st', 0) >= 1 and r.get('res') and r['res'].get('ok') is False
       and r.get('ph') == 'toPickup' and r.get('c1') == r.get('c0'), r)
    await T(g, "(()=>{window.__T.drop();return 1})()")

    # S7 ngủ khi THIỆU 20k
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);
      if(!T.atInn())return {err:'khong thay nha nghi'};
      GH.player.state.money=5000;
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don that bai',ph:ph0};
      const res=T.sleep();T.steps(10);
      return {res,ph:T.st().phase,m:GH.player.state.money,c:T.cancels()};})()""")
    ck('S7 ngủ khi thiếu tiền phòng: BỊ TỪ CHỐI, không trừ tiền, đơn còn nguyên',
       r and r.get('res') and r['res'].get('ok') is False and r.get('ph') == 'toPickup'
       and r.get('m') == 5000, r)
    await T(g, "(()=>{window.__T.drop();return 1})()")

    # S8 ngủ khi KHÔNG GẦN giường
    r = await T(g, """(()=>{const T=window.__T;
      GH.player.state.money=500000;
      T.tp({x:60,z:-60});
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don that bai',ph:ph0};
      const c0=T.cancels();
      const res=T.sleep();T.steps(10);
      return {res,ph:T.st().phase,c0,c1:T.cancels(),m:GH.player.state.money};})()""")
    ck('S8 ngủ xa nhà nghỉ: BỊ TỪ CHỐI, không mất 20k, đơn còn nguyên',
       r and r.get('res') and r['res'].get('ok') is False and r.get('ph') == 'toPickup'
       and r.get('c1') == r.get('c0') and r.get('m') == 500000, r)
    await T(g, "(()=>{window.__T.drop();return 1})()")

    # S9 đua khi đang BỊ TRUY NÃ
    ck('S9a lên xe', await mount(g))
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(2);T.steps(6);
      const nl=T.raceAtLine();
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don that bai',ph:ph0};
      const st=GH.police.stars,c0=T.cancels();
      T.keyR();
      const toasts=T.toasts();
      GH.police.setHeat(0);
      return {nl,st,rph:GH.race.state.phase,gph:T.st().phase,c0,c1:T.cancels(),
              toast:toasts.find(t=>t.includes('truy nã'))||null};})()""")
    ck('S9 đua khi bị truy nã: BỊ TỪ CHỐI (race idle), đơn còn nguyên, không tính hủy',
       r and r.get('st', 0) >= 1 and r.get('rph') == 'idle' and r.get('gph') == 'toPickup'
       and r.get('c1') == r.get('c0'), r)
    await T(g, "(()=>{window.__T.drop();return 1})()")

    # S10 đua khi KHÔNG CÓ XE HAI BÁNH
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);
      if(!T.onFoot())return {err:'khong xuong xe'};
      const nl=T.raceAtLine();
      const ph0=T.newOrder('hang','toPickup');
      if(ph0!=='toPickup')return {err:'tao don that bai',ph:ph0};
      const c0=T.cancels();
      T.keyR();
      const toasts=T.toasts();
      return {nl,rph:GH.race.state.phase,gph:T.st().phase,c0,c1:T.cancels(),
              toast:toasts.find(t=>t.includes('Phải có xe'))||null};})()""")
    ck('S10 đua khi đi bộ: BỊ TỪ CHỐI (race idle), đơn còn nguyên',
       r and r.get('rph') == 'idle' and r.get('gph') == 'toPickup' and r.get('c1') == r.get('c0')
       and r.get('toast') is not None, r)
    await T(g, "(()=>{window.__T.drop();return 1})()")

    # ================= S11: OFFER chờ bấm Y — cho trôi, KHÔNG tính hủy =================
    r = await T(g, """(()=>{const T=window.__T;
      GH.police.setHeat(0);GH.player.state.money=500000;
      if(!T.onFoot())return {err:'khong xuong xe'};
      if(!T.atInn())return {err:'khong thay nha nghi'};
      const ph0=T.newOrder('hang','offer');
      if(ph0!=='offer')return {err:'tao offer that bai',ph:ph0};
      const c0=T.cancels(),m0=T.money();
      const res=T.sleep();T.steps(30);
      const phAfter=T.st().phase;
      T.steps(900);   // 15s: offer hết hạn tự trôi (OFFER_T=12s)
      return {res,phAfter,phEnd:T.st().phase,c0,c1:T.cancels(),m0,m1:T.money()};})()""")
    print('   S11 offer+ngủ:', json.dumps(r, ensure_ascii=False)[:300], flush=True)
    ck('S11a ngủ khi offer đang chờ: ngủ được, KHÔNG tính hủy (cancels không đổi)',
       r and r.get('res') and r['res'].get('ok') is True and r.get('c1') == r.get('c0'), r)
    ck('S11b offer cho TRÔI (sau <=15s về idle), ví không cộng tiền',
       r and r.get('phEnd') == 'idle' and r.get('m1') == r.get('m0') - 20000, r)

    nfail = sum(1 for _, o in R if not o)
    print('== b1e2: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== b1e2: FAIL', flush=True)
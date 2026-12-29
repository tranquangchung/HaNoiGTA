# VIEC code70 — quét phím khi đang có đơn Grap (báo cáo code67 mục 5: chưa quét E/F/Y/B/L/I/R).
# Mỗi phím: dispatch 1 lần khi đơn toPickup (và khi offer), đọc lại phase/đơn/tiền/ngày + toast.
# Kỳ vọng: KHÔNG phím nào (trừ N hủy đơn chủ đích) làm đổi phase/đơn/tiền/ngày của gig.
# KeyR để cuối: tái hiện E2 đã báo (đua chen vào đơn) — chỉ ghi, không ck.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/logic_keyscan_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  // diagnostic: record which addon consumes each dispatched key
  window.__wrap=[];
  // guard: addons WITHOUT key() must stay untouched — wrapping them with an
  // undefined o makes main.js's addon loop throw and swallow later addons (code70)
  for(const a of GH.addons){const o=a.key;if(!o)continue;a.key=function(e){const r=o.call(a,e);if(r===true)window.__wrap.push(a.id+':'+e.code);return r};}
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    tp(pt){GH.gig.debug.teleportTo(pt);this.steps(6)},
    st(){const S=GH.gig.state;return [S.phase,S.order?S.order.pay:0,Math.round(S.cool)]},
    money(){return GH.player.state.money},
    day(){return GH.state.dayN},
    ui(){const ph=GH.addons.find(a=>a.id==='phone');const tr=GH.addons.find(a=>a.id==='trade');
      return [!!(ph&&ph.debug().open),!!(GH.mmenu&&GH.mmenu.isOpen),
        !!(GH.hud&&GH.hud.shopIsOpen&&GH.hud.shopIsOpen()),!!(tr&&tr.isOpen)]},
    // same shape as PILOT.tap (key + bubbles + cancelable); code70 earlier
    // failures were a harness syntax error in T(), not the game swallowing keys
    key(k){window.dispatchEvent(new KeyboardEvent('keydown',{code:k,key:k,bubbles:true,cancelable:true}));
      window.dispatchEvent(new KeyboardEvent('keyup',{code:k,key:k,bubbles:true,cancelable:true}));this.steps(4)},
    // đóng mọi toggle bật bởi phím vừa nhấn, để phím sau chạy trong trạng thái sạch
    // big map PAUSES the sim and only the Escape path in main.js unpauses
    // (toggleBigMap(false) alone leaves state.paused true — probe code70),
    // so reset must send Escape while the map overlay is open
    // close every panel the scanned keys can open, in consume-order:
    // main.js eats Escape while the big map is open (and unpauses there),
    // phone and trade each eat Escape themselves when they are on top
    // each step guarded: phone has NO close() (only setOpen) — an unguarded
    // ph.close() threw here and aborted the rest of reset (probe code70)
    reset(){const ph=GH.addons.find(a=>a.id==='phone');const tr=GH.addons.find(a=>a.id==='trade');
      const s=(f)=>{try{f()}catch(e){}};
      s(()=>{if(GH.hud&&GH.hud.bigMapOpen)this.key('Escape');
        else if(GH.hud&&GH.hud.toggleBigMap)GH.hud.toggleBigMap(false)});
      s(()=>{if(ph&&ph.debug().open)ph.setOpen(false)});
      s(()=>{if(GH.mmenu&&GH.mmenu.isOpen)GH.mmenu.toggle()});
      s(()=>{if(tr&&tr.isOpen)this.key('Escape')});
      s(()=>{if(GH.hud&&GH.hud.shopIsOpen&&GH.hud.shopIsOpen())this.key('KeyT')});
      s(()=>{if(GH.hud&&GH.hud.photoToggle)GH.hud.photoToggle(false)});
      this.steps(3)},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    if r is None:
        # null = JS error/syntax error inside the page — never let it pass silently
        print('   !! T() returned null for: %s' % str(e)[:120], flush=True)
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

async def state(g):
    return {'st': await T(g, "__T.st()"), 'money': await T(g, "__T.money()"),
            'day': await T(g, "__T.day()"), 'ui': await T(g, "__T.ui()"),
            'paused': await T(g, "GH.state.paused")}

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await T(g, "(()=>{__T.steps(60);return 1})()")
    ck('K0 lên được xe máy', await mount(g))
    await T(g, "(()=>{GH.police.setHeat(0);GH.gig.reject();__T.tp({x:690,z:700});return 1})()")

    # ---- quét phím khi đơn đang toPickup ----
    # gig có thể còn 'off' vài giây đầu (chờ addon đăng ký) — chờ hết off rồi
    # mới make; make cũng có thể hụt (cool) nên thử lại (run code70 #3 base='off')
    await T(g, "(()=>{for(let i=0;i<600&&GH.gig.state.phase==='off';i++)__step(1/60);return GH.gig.state.phase})()")
    made = await T(g, "(()=>{for(let i=0;i<10;i++){const r=GH.gig.debug.make('hang');"
                      "if(r===true){GH.gig.accept();return [r,GH.gig.state.phase]}__T.steps(60)}"
                      "return [false,GH.gig.state.phase]})()")
    ck('K1 tạo được đơn hang toPickup', made and made[1] == 'toPickup', made)
    base = await state(g)
    print('   base: %s' % json.dumps(base), flush=True)
    KEYS = ['KeyE', 'KeyF', 'KeyY', 'KeyB', 'KeyL', 'KeyI', 'KeyU', 'KeyM', 'KeyT', 'KeyP', 'KeyV', 'KeyH', 'KeyQ']
    bad = []
    for k in KEYS:
        await T(g, "(()=>{__T.toasts();window.__wrap=[];return 1})()")
        await T(g, "__T.key('%s')" % k)
        a = await state(g)
        ts = await T(g, "__T.toasts()")
        wk = await T(g, "window.__wrap.slice()")
        same = a['st'][0] == base['st'][0] and a['st'][1] == base['st'][1] and a['money'] == base['money'] and a['day'] == base['day']
        print('   %s -> st=%s money=%s day=%s paused=%s ui=%s wrap=%s toasts=%s' % (k, a['st'], a['money'], a['day'], a['paused'], a['ui'], wk, json.dumps(ts, ensure_ascii=False)[:100]), flush=True)
        if not same: bad.append((k, base, a, ts))
        await T(g, "__T.reset()")
    ck('K2 không phím nào đổi phase/đơn/tiền/ngày khi toPickup (trừ R)', not bad, bad)
    await snap(g, 'keyscan_topickup')

    # ---- KeyN: hủy đơn chủ đích phải hoạt động ----
    await T(g, "__T.reset()")
    await T(g, "(()=>{if(GH.gig.state.phase!=='toPickup'){GH.gig.debug.make('hang');GH.gig.accept();}return 1})()")
    await T(g, "(()=>{window.__wrap=[];return 1})()")
    await T(g, "__T.key('KeyN')")
    await T(g, "__T.key('KeyN')")
    n = await T(g, "__T.st()")
    print('   wrap(N)=%s paused=%s' % (await T(g, "window.__wrap.slice()"), await T(g, "GH.state.paused")), flush=True)
    ck('K3 N khi toPickup hủy đơn (idle, cool>0)', n and n[0] == 'idle' and n[2] > 0, n)

    # ---- quét phím khi đang OFFER: offer phải sống, Y vẫn nhận được sau đó ----
    # K3 vừa hủy đơn -> cool>0: make có thể trả false, thử lại chờ cool hết
    await T(g, "(()=>{for(let i=0;i<10;i++){if(GH.gig.debug.make('hang')===true)break;__T.steps(60)}return 1})()")
    o0 = await T(g, "__T.st()")
    obad = []
    for k in ['KeyI', 'KeyU', 'KeyB', 'KeyM']:
        await T(g, "(()=>{window.__wrap=[];return 1})()")
        await T(g, "__T.key('%s')" % k)
        a = await T(g, "__T.st()")
        ui = await T(g, "__T.ui()")
        wk = await T(g, "window.__wrap.slice()")
        print('   offer+%s -> st=%s ui=%s wrap=%s' % (k, a, ui, wk), flush=True)
        if a[0] != 'offer': obad.append((k, a))
        await T(g, "__T.reset()")
    ck('K4 phím mở panel không giết offer', not obad and o0 and o0[0] == 'offer', (o0, obad))
    await snap(g, 'keyscan_offer')
    # Y phải nhận được offer khi không panel nào chặn; KeyI ở đây chỉ ghi nhận
    # (thực tế phone KHÔNG mở khi đang có đơn — ui vẫn false, ghi vào báo cáo)
    await T(g, "(()=>{if(GH.gig.state.phase!=='offer'){GH.gig.debug.make('hang');}return 1})()")
    await T(g, "(()=>{window.__wrap=[];return 1})()")
    await T(g, "__T.key('KeyY')")            # Y nhận offer
    y1 = await T(g, "__T.st()")
    w1 = await T(g, "window.__wrap.slice()")
    await T(g, "__T.reset()")
    print('   Y nhận offer: st=%s wrap=%s | KeyI mở phone khi có đơn: %s' % (y1, w1, await T(g, "__T.ui()[0]")), flush=True)
    ck('K5 Y nhận được offer (gig ăn phím Y)', y1 and y1[0] in ('toPickup', 'toDrop') and any(x.startswith('gig:') for x in w1), (y1, w1))

    # ---- KeyR CUỐI (race chạy được sẽ nuốt phím): E2 đã báo — chỉ ghi nhận ----
    unl = await T(g, """(()=>{const ids=[];
      for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));
      GH.story.debug.load({done:ids.slice(0,41),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});
      __T.steps(60);return GH.race.state.unlocked})()""")
    if not await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): await mount(g)
    await T(g, "(()=>{for(let i=0;i<6;i++){if(GH.gig.debug.make('hang')===true){GH.gig.accept();__T.steps(6);"
               "if(GH.gig.state.phase==='toPickup')break;GH.gig.cancel()}}return 1})()")
    g0 = await T(g, "__T.st()")
    await T(g, "(()=>{const L=GH.race.state.line;GH.gig.debug.teleportTo({x:L.x,z:L.z});__T.steps(40);return 1})()")
    await T(g, "__T.key('KeyR')")
    r1 = await T(g, "[GH.race.state.phase,GH.gig.state.phase]")
    print('   unlock=%s gigTruoc=%s -> KeyR: race=%s gig=%s (E2 đã báo code67, chờ chủ game)' % (unl, g0, r1[0], r1[1]), flush=True)
    await snap(g, 'keyscan_race_vs_gig')

    nfail = sum(1 for _, o in R if not o)
    print('== keyscan: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== keyscan: FAIL', flush=True)
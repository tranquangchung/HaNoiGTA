# trang_thai_test.py — VIEC code170: BẢNG TRẠNG THÁI × HÀNH ĐỘNG.
# Chạy thật từng ô: đặt trạng thái (bay/thuyền/tàu/xe ôm/ô tô thuê/say/truy đuổi/
# gục ngã/hết xăng/dính đinh/đơn hàng/bốc đầu/lò cò/diều) rồi bấm phím hành động,
# soi toast + tiền + panel. Ô vô lý = FAIL kèm cách làm lại.
#   SCEN=smoke,bay,boat OUT=/duong/dan/anh timeout 90 python3 -u tools/studio/trang_thai_test.py
# SCEN mặc định: tất cả batch. Mỗi batch dùng __step giả lập, chạy < 90s.
import sys, os, asyncio, json, random, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
    try:
        return json.loads(r) if r else None
    except Exception:
        return {'__raw': r}

TT = """(()=>{
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  const A=(id)=>(GH.addons||[]).find(a=>a&&a.id===id)||null;
  const X=(id)=>GH[id]||A(id);
  window.__TT={
    A,A,X,
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    stepsDt(n,dt){for(let i=0;i<n;i++)__step(dt)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    money(){return GH.player.state.money},
    give(n){GH.player.state.money=n==null?2000000:n;return this.money()},
    tp(x,z){GH.player.teleport(x,z,0);this.steps(20);return 1},
    foot(){const s=GH.player.state;
      for(let i=0;i<3&&!s.onFoot;i++){PILOT.tap('KeyE');this.steps(30)}
      if(s.vehicle){s.vehicle.state.x+=80;s.vehicle.state.z+=80;s.vehicle.state.speed=0}
      this.steps(10);return s.onFoot},
    mount(){const v=GH.startVehicle,s=GH.player.state;
      if(v&&!s.vehicle){GH.player.teleport(v.state.x+1.2,v.state.z,0);this.steps(10)}
      for(let i=0;i<6&&!(!s.onFoot&&s.vehicle);i++){PILOT.mount();this.steps(30)}
      return !s.onFoot&&!!s.vehicle},
    st(){const p=GH.player.state,v=(p.vehicle&&!p.onFoot)?p.vehicle:null;
      const tr=X('trade'),ga=X('garage'),me=X('metro'),tt=X('truc_thang'),bo=X('boats'),gr=X('grab'),gi=X('gig'),wh=X('wheelie'),fu=X('fuel');
      let heli=null,boat=null,metroRide=null;
      try{heli=tt&&tt.debug?tt.debug().phase:null}catch(e){}
      try{boat=bo?bo.riding:null}catch(e){}
      try{metroRide=me&&me.ride?true:false}catch(e){}
      return {x:+(v?v.state.x:p.x).toFixed(1),z:+(v?v.state.z:p.z).toFixed(1),y:+(p.y||0).toFixed(1),
        money:p.money,health:Math.round(p.health||0),dead:!!p.dead,onFoot:!!p.onFoot,
        veh:v?v.type:null,speed:v?+(v.state.speed||0).toFixed(1):0,
        fuel:(v&&fu)?+fu.fuelOf(v).toFixed(2):null,
        stars:GH.police?GH.police.stars:0,lvl:GH.pursuit?GH.pursuit.level:0,
        tradeOpen:!!(tr&&tr.isOpen),tradeMode:tr?tr.mode:null,garageOpen:!!(ga&&ga.isOpen),
        heli,boat,metroRide,
        grab:gr?gr.state.phase:null,gig:gi?gi.state.phase:null,
        wheelie:wh?!!wh.active:null,
        thuoc:X('thuoclao')?X('thuoclao').phase:null}}
  };
  return 'ok';})()"""

async def boot(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js(TT)
    await T(g, "__TT.steps(30)")

# ---------------------------------------------------------------- batches
async def sc_smoke(g):
    """Ô gốc: đi bộ, khoẻ, đủ tiền — cơ bản phải CHẠY được (test không siết quá)."""
    await T(g, "__TT.give()")
    pl = await T(g, "(()=>{const d=__TT.X('life').debug,p=GH.player.state;let b=null,bd=1e9;"
                    "for(const q of d.places){const dd=(q.x-p.x)**2+(q.z-p.z)**2;if(dd<bd){bd=dd;b=q}}return b?{x:b.x,z:b.z,vi:b.vi}:null})()")
    if not pl or '__err' in pl:
        ck('SMOKE0 có quán ăn', False, pl); return
    ck('SMOKE0 có quán ăn: %s' % pl.get('vi'), True)
    await T(g, f"__TT.tp({pl['x']},{pl['z']})")
    await g.js("PILOT.tap('KeyB')"); await T(g, "__TT.steps(5)")
    op = await T(g, "__TT.X('life').debug.menuOpen||!!(GH.hud.shopIsOpen&&GH.hud.shopIsOpen())")
    ck('SMOKE1 B gần quán -> menu ăn mở', op, {'tt': await T(g, "__TT.toasts()"), 'st': await T(g, "__TT.st()")})
    await g.js("PILOT.tap('Escape')"); await T(g, "__TT.steps(5)")
    ck('SMOKE2 cây xăng', (await T(g, "__TT.X('fuel').stations.length")) > 0)
    ck('SMOKE4 ga tàu điện', (await T(g, "__TT.X('metro').debug().stations.length")) > 0)
    ck('SMOKE5 bãi trực thăng', (await T(g, "__TT.X('truc_thang').debug().pads.length")) > 0)
    ck('SMOKE5b bến thuyền', (await T(g, "__TT.X('boats').docks.length")) > 0)
    ck('SMOKE6 tiệm buôn', (await T(g, "__TT.X('trade').shops.length")) > 0)
    ck('SMOKE7 tiệm vá xe', (await T(g, "GH.nails.stalls.length")) > 0)
    ck('SMOKE8 depot ô tô', (await T(g, "__TT.X('oto').debug.spots.length")) > 0)

async def sc_bay(g):
    """ĐANG BAY: mua bán/đổ xăng/vá/gọi xe... phải bị chặn KÈM lý do, không mất tiền."""
    await T(g, "__TT.give()")
    ck('BAY-pre xuống xe, để xe xa', await T(g, "__TT.foot()"), await T(g, "__TT.st()"))
    pad = (await T(g, "__TT.X('truc_thang').debug().pads"))[0]
    await T(g, f"__TT.tp({pad['x']},{pad['z']})")
    await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(90)")
    st = await T(g, "__TT.st()")
    ck('BAY0 E ở bãi -> lên bay, trừ 200k', st['heli'] == 'fly' and st['money'] == 1800000, (st, await T(g, "__TT.toasts()")))
    if st['heli'] != 'fly': return
    shop = (await T(g, "__TT.X('trade').shops"))[0]
    await T(g, f"(()=>{{const s=__TT.X('truc_thang')._heli.state;s.x={shop['px']};s.z={shop['pz']};s.y=Math.max(s.y,30);return 1}})()")
    await T(g, "__TT.steps(60)")
    st = await T(g, "__TT.st()")
    ck('BAY1 bay trên đầu tiệm buôn', st['y'] > 15, st)
    # KeyOremoved from the loop: O is the land key (BAY4 tests it); thuoclao never sees it
    for key, why in [('KeyB', 'mua bán'), ('KeyU', 'túi hàng'), ('KeyX', 'vá xe'), ('KeyZ', 'trộm chó'),
                     ('Slash', 'bốc đầu'), ('Digit9', 'Phây SOS'), ('KeyY', 'gig')]:
        m0 = await T(g, "__TT.money()")
        await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
        st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
        bad = st2['tradeOpen'] or st2['garageOpen'] or st2['money'] != m0 or st2['wheelie'] or st2['thuoc'] not in ('idle', None)
        ck(f'BAY2 {key} ({why}) khi đang bay: không hành động', not bad, {'st': st2, 'toasts': tt})
        if key == 'KeyB':
            ck('BAY2b B khi bay -> có lời "không mua bán"', any('bay' in t.lower() or 'mua bán' in t for t in tt), tt)
    await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(5)")
    tt = await T(g, "__TT.toasts()")
    ck('BAY3 E khi đang bay -> nhắc nhấn O', any('O' in t for t in tt), tt)
    await g.js("PILOT.tap('KeyO')")
    for _ in range(60):
        await T(g, "__TT.steps(30)")
        if (await T(g, "__TT.st()"))['heli'] in ('parked', 'idle'): break
    st = await T(g, "__TT.st()")
    ck('BAY4 O -> về bãi đáp xuống', st['heli'] in ('parked', 'idle'), st)

async def sc_boat(g):
    """TRÊN THUYỀN VỊT / CA NÔ: hành động đường phố phải bị chặn có lý do."""
    await T(g, "__TT.give()")
    ck('BOAT-pre xuống xe (thu thuê thuyền cần đi bộ)', await T(g, "__TT.foot()"))
    for kind, fee in [('swan', 20000), ('canoe', 100000)]:
        m0 = await T(g, "__TT.money()")
        ok = await T(g, f"__TT.X('boats').board('{kind}')")
        await T(g, "__TT.steps(30)")
        st = await T(g, "__TT.st()")
        ck(f'BOAT0 thuê {kind} -> lên thuyền, trừ tiền', ok and st['boat'] == kind and m0 - st['money'] == fee, (ok, st))
        if not ok: continue
        # NOTE: đừng dịch thuyền vào đất liền — boats.js có guard "thuyền trên cạn
        # -> đưa về bến", test thế là test guard chứ không test phím.
        for key in ['KeyB', 'KeyX', 'KeyZ', 'Slash', 'Digit9']:
            m1 = await T(g, "__TT.money()")
            await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
            st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
            ck(f'BOAT1 {key} trên {kind}: không panel/không mất tiền, vẫn đang chạy thuyền',
               not st2['tradeOpen'] and not st2['garageOpen'] and st2['money'] == m1
               and not st2['wheelie'] and st2['boat'] == kind, {'st': st2, 'tt': tt})
        await T(g, "__TT.steps(20)")
        await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(30)")
        ck(f'BOAT2 E gần bến -> xuống {kind}', (await T(g, "__TT.st()"))['boat'] is None, await T(g, "__TT.st()"))
    th = await T(g, "(()=>{const t=GH.thuyen;return t?{riding:t.riding,board:typeof t.board}:'no'})()")
    ck('BOAT3 thuyen_dep có API', bool(th) and '__err' not in th, th)

async def sc_metro(g):
    """TÀU ĐIỆN: mua vé, đang chạy trong tàu — bấm loạn không được phá."""
    await T(g, "__TT.give()")
    ck('METRO-pre xuống xe (ga chỉ mở menu khi đi bộ)', await T(g, "__TT.foot()"))
    stn = (await T(g, "__TT.X('metro').debug().stations"))[0]
    await T(g, f"__TT.tp({stn['ex']},{stn['ez']})")
    m0 = await T(g, "__TT.money()")
    await g.js("PILOT.tap('KeyO')"); await T(g, "__TT.steps(10)")
    menu = await T(g, "__TT.X('metro').menuOpen")
    ck('METRO0 O ở ga -> menu vé mở', menu, await T(g, "__TT.toasts()"))
    if not menu: return
    await g.js("PILOT.tap('ArrowDown')"); await T(g, "__TT.steps(5)")
    await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(30)")
    st = await T(g, "__TT.st()")
    ck('METRO1 chọn ga -> lên tàu, trừ 8k', st['metroRide'] and m0 - st['money'] == 8000, (st, m0))
    for key in ['KeyB', 'KeyX', 'KeyZ', 'Slash', 'Digit9']:
        m1 = await T(g, "__TT.money()")
        await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
        st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
        ck(f'METRO2 {key} khi đang chạy tàu: không mất tiền/không panel',
           st2['money'] == m1 and not st2['tradeOpen'] and not st2['garageOpen'] and not st2['wheelie'], {'st': st2, 'tt': tt})
    await T(g, "(()=>{__TT.X('metro').skipRide();__TT.steps(30);return 1})()")
    st = await T(g, "__TT.st()")
    ck('METRO3 bỏ qua hành trình -> xuống tàu, không kẹt', not st['metroRide'] and not st['dead'], st)

async def sc_xeom(g):
    """NGỒI SAU XE ÔM (Grap): hành động khi đang được chở."""
    await T(g, "__TT.give()")
    dests = await T(g, "(()=>{const d=__TT.X('grab').dests();return Array.isArray(d)?d.slice(0,2):Object.keys(d).slice(0,2)})()")
    if not dests:
        ck('XEOM0 có điểm đến', False, dests); return
    d = dests[0]['id'] if isinstance(dests[0], dict) else dests[0]
    ck('XEOM-pre xuống xe (xe ôm chỉ gọi khi đi bộ)', await T(g, "__TT.foot()"))
    await T(g, f"__TT.X('grab').book('{d}')")
    for _ in range(40):
        st = await T(g, "__TT.st()")
        if st['grab'] in ('waiting', 'riding'): break   # tài xế dừng sát -> tự động lên (grab.js:358)
        await T(g, "__TT.steps(60)")
    st = await T(g, "__TT.st()")
    ck('XEOM0a tài xế tới (waiting/riding)', st['grab'] in ('waiting', 'riding'), st)
    if st['grab'] not in ('waiting', 'riding'): return
    if st['grab'] == 'waiting':
        gp = await T(g, "(()=>{const s=__TT.X('grab').state;return {x:s.x,z:s.z}})()")
        await T(g, f"__TT.tp({gp['x']},{gp['z']})")
        await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(30)")
    st = await T(g, "__TT.st()")
    ck('XEOM1 tài xế tới -> lên xe (riding)', st['grab'] == 'riding', st)
    if st['grab'] == 'riding':
        m0 = await T(g, "__TT.money()")
        for key in ['KeyB', 'KeyX', 'Slash', 'Digit9']:
            await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
            st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
            ck(f'XEOM2 {key} khi đang chở khách: không panel/không mất tiền',
               not st2['tradeOpen'] and not st2['garageOpen'] and st2['money'] <= m0, {'st': st2, 'tt': tt})
    for _ in range(90):
        st = await T(g, "__TT.st()")
        if st['grab'] in ('idle', None): break
        if st['grab'] == 'riding': await T(g, "__TT.steps(60)")
        else: await g.js("PILOT.tap('KeyF')"); await T(g, "__TT.steps(60)")
    ck('XEOM3 tới nơi, xuống xe, không kẹt', (await T(g, "__TT.st()"))['grab'] in ('idle', None), await T(g, "__TT.st()"))

async def sc_oto(g):
    """LÁI Ô TÔ THUÊ: phím xe máy / dịch vụ khi đang lái."""
    await T(g, "__TT.give()")
    ck('OTO-pre xuống xe (thuê ô tô cần đi bộ)', await T(g, "__TT.foot()"))
    ok = await T(g, "__TT.X('oto').debug.rentAt(0)")
    await T(g, "__TT.steps(30)")
    st = await T(g, "__TT.st()")
    ck('OTO0 thuê ô tô -> đang lái xe hơi', ok and st['veh'] == 'car', (ok, st))
    if st['veh'] != 'car': return
    for key in ['Slash', 'KeyX', 'KeyZ', 'Digit9']:
        m0 = await T(g, "__TT.money()")
        await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
        st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
        ck(f'OTO1 {key} khi lái ô tô: không mất tiền/không bốc đầu', st2['money'] == m0 and not st2['wheelie'], {'tt': tt, 'st': st2})
    spots = await T(g, "__TT.X('oto').debug.spots")
    if spots:
        await T(g, f"(()=>{{const v=GH.player.state.vehicle;if(v){{v.state.x={spots[0]['x']};v.state.z={spots[0]['z']};v.state.speed=0}}return 1}})()")
        await T(g, "__TT.steps(30)")
        await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(30)")
        ck('OTO2 E ở depot -> trả xe, không mất xe', (await T(g, "__TT.st()"))['veh'] != 'car', await T(g, "__TT.st()"))

async def sc_wanted(g):
    """BỊ TRUY DUỔI: bay phải chặn có lý do, không im lặng."""
    for lv in (1, 5):
        await T(g, "__TT.give()")
        # Early game story.js ép heatCap=0 mỗi frame (chỉ khi cap===3 && chưa
        # xong nhiệm vụ nào) -> stars luôn 0, addHeat bị kẹp. Đặt cap=2 (story
        # không đụng) + setHeat để có đúng trạng thái "bị truy nã" giữa game.
        await T(g, f"(()=>{{GH.pursuit.forceLevel={lv};GH.police.heatCap=2;GH.police.setHeat({lv});return 1}})()")
        await T(g, "__TT.steps(30)")
        r = await T(g, "(()=>({lvl:GH.pursuit.level,stars:GH.police.stars}))()")
        ck(f'WANT{lv}0 đặt truy đuổi -> có level', r and r.get('lvl', 0) >= 1, r)
        await T(g, "__TT.foot()")
        pads = await T(g, "__TT.X('truc_thang').debug().pads")
        await T(g, f"__TT.tp({pads[0]['x']},{pads[0]['z']})")
        m0 = await T(g, "__TT.money()")
        await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(20)")
        st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
        ck(f'WANT{lv}1 E ở bãi khi bị truy nã -> từ chối KÈM lý do',
           st2['heli'] != 'fly' and st2['money'] == m0 and len(tt) > 0,
           {'tt': tt[:2], 'stars': st2['stars'], 'lvl': st2['lvl'], 'money': st2['money'] - m0})
        await T(g, "(()=>{GH.pursuit.forceLevel=null;GH.police.setHeat(0);return 1})()")
        await T(g, "__TT.steps(10)")
        # đáp trực thăng (nếu ô trước đã cho bay) để không dính sang vòng sau
        for _ in range(15):
            ph = await T(g, "(()=>{const t=__TT.X('truc_thang');const p=t.debug().phase;if(p==='fly')PILOT.tap('KeyO');return t.debug().phase})()")
            if ph == 'parked': break
            await T(g, "__TT.stepsDt(60,0.1)")
        await T(g, "__TT.foot()")

async def sc_dead(g):
    """GỤC NGÃ (0 máu): bấm gì cũng không được, không mất tiền, tự tỉnh."""
    await T(g, "__TT.give()")
    await T(g, "GH.player.state.health=0")
    for _ in range(30):   # death check chạy trong update — tua vài frame
        await T(g, "__TT.steps(1)")
        if (await T(g, "__TT.st()"))['dead']: break
    st = await T(g, "__TT.st()")
    ck('DEAD0 máu 0 -> gục (phí viện 45k trừ 1 lần)', st['dead'] and st['money'] == 1955000, st)
    m0 = await T(g, "__TT.money()")   # chốt tiền SAU khi gục — phí đã trừ
    for key in ['KeyB', 'KeyO', 'KeyX', 'KeyZ', 'KeyE', 'Slash', 'Digit9', 'KeyU']:
        await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(3)")
    st2 = await T(g, "__TT.st()")
    ck('DEAD1 bấm loạn khi gục: không mất tiền, không panel',
       st2['money'] == m0 and not st2['tradeOpen'] and not st2['garageOpen'], {'st': st2, 'tt': await T(g, "__TT.toasts()")})
    await T(g, "__TT.steps(180)")
    st3 = await T(g, "__TT.st()")
    ck('DEAD2 tự tỉnh lại, không kẹt', not st3['dead'], st3)

async def sc_fuel(g):
    """HẾT XĂNG: đổ được, Phây SOS có phản hồi, không mất tiền oan."""
    await T(g, "__TT.give()")
    ck('FUEL0 lên xe máy', await T(g, "__TT.mount()"), await T(g, "__TT.st()"))
    fst = (await T(g, "__TT.X('fuel').stations"))[0]
    await T(g, f"(()=>{{const v=GH.player.state.vehicle;v.state.x={fst['x']};v.state.z={fst['z']+3};v.state.speed=0;__TT.X('fuel').setFuel(v,0);return 1}})()")
    await T(g, "__TT.steps(30)")
    st = await T(g, "__TT.st()")
    ck('FUEL1 đặt hết xăng tại trạm', st['fuel'] == 0, st)
    m0 = await T(g, "__TT.money()")
    await g.js("PILOT.tap('KeyB')"); await T(g, "__TT.steps(180)")
    st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
    ck('FUEL2 B tại trạm -> đang đổ, xăng tăng, tiền giảm', st2['fuel'] > 0 and st2['money'] < m0, {'st': st2, 'tt': tt})
    await g.js("PILOT.tap('KeyB')"); await T(g, "__TT.steps(10)")
    await T(g, "(()=>{const v=GH.player.state.vehicle;__TT.X('fuel').setFuel(v,0);v.state.speed=0;return 1})()")
    await T(g, "__TT.steps(10)")
    await g.js("PILOT.tap('Digit9')"); await T(g, "__TT.steps(20)")
    tt = await T(g, "__TT.toasts()")
    ck('FUEL3 phím 9 khi hết xăng -> có phản hồi', len(tt) > 0, tt)
    await g.js("PILOT.tap('Escape')"); await T(g, "__TT.steps(10)")

async def sc_flat(g):
    """XE DÍNH ĐINH: vá ở tiệm, bốc đầu khi dính đinh phải bị chặn."""
    await T(g, "__TT.give()")
    ck('FLAT0 lên xe máy', await T(g, "__TT.mount()"), await T(g, "__TT.st()"))
    flat0 = await T(g, "(()=>{GH.nails.debug.flat(true);__TT.steps(5);return __TT.A('nails').isFlat()})()")
    ck('FLAT0b gắn đinh (flat=true)', flat0 is True, flat0)
    stalls = await T(g, "GH.nails.stalls")
    if not stalls:
        ck('FLAT0c có tiệm vá xe', False, stalls); return
    s0 = stalls[0]
    m0 = await T(g, "__TT.money()")
    await T(g, f"(()=>{{const v=GH.player.state.vehicle;v.state.x={s0['x']};v.state.z={s0['z']};v.state.speed=0;return 1}})()")
    await T(g, "__TT.steps(240)")   # dừng ~4s tại tiệm
    st = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
    fixed = not (await T(g, "__TT.A('nails').isFlat()"))
    ck('FLAT1 dừng tại tiệm vá -> hết đinh, trừ tiền', fixed and st['money'] < m0, {'st': st, 'tt': tt})
    await T(g, "(()=>{GH.nails.debug.flat(true);__TT.steps(5);return __TT.A('nails').isFlat()})()")
    await g.js("PILOT.tap('Slash')"); await T(g, "__TT.steps(10)")
    st2 = await T(g, "__TT.st()"); tt2 = await T(g, "__TT.toasts()")
    ck('FLAT2 / khi dính đinh: không bốc đầu', not st2['wheelie'], {'st': st2, 'tt': tt2})
    await T(g, "(()=>{__TT.A('nails').fixFlat();return 1})()")

async def sc_grap(g):
    """ĐANG GIỮ ĐƠN GIG: bay phải chặn kèm lý do."""
    await T(g, "__TT.give()")
    ck('GRAP0 lên xe máy', await T(g, "__TT.mount()"))
    got = False
    for _ in range(4):
        ok = await T(g, "(()=>{const v=GH.startVehicle;__TT.tp(v.state.x,v.state.z);return !!__TT.X('gig').debug.make('hang')})()")
        await T(g, "__TT.steps(5)")
        if ok and (await T(g, "__TT.st()"))['gig'] == 'offer':
            got = True; break
        await T(g, "(()=>{__TT.X('gig').reject();__TT.steps(5);return 1})()")
    await g.js("PILOT.tap('KeyY')"); await T(g, "__TT.steps(20)")
    st = await T(g, "__TT.st()")
    ck('GRAP1 Y nhận đơn -> toPickup', st['gig'] == 'toPickup', (got, st, await T(g, "__TT.toasts()")))
    await T(g, "__TT.foot()")
    pads = await T(g, "__TT.X('truc_thang').debug().pads")
    await T(g, f"__TT.tp({pads[0]['x']},{pads[0]['z']})")
    m0 = await T(g, "__TT.money()")
    await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(20)")
    st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
    ck('GRAP2 E bãi trực thăng khi giữ đơn -> từ chối kèm lý do',
       st2['heli'] != 'fly' and st2['money'] == m0 and len(tt) > 0, {'tt': tt})
    await T(g, "(()=>{__TT.X('gig').cancel('test');return 1})()")

async def sc_wheelie(g):
    """ĐANG BỐC ĐẦU: phím khác không phá, kết thúc gọn."""
    await T(g, "__TT.give()")
    ck('WH0 lên xe máy', await T(g, "__TT.mount()"))
    # ra chỗ trống (726,-180): chỗ spawn có xe máyparked -> đâm phải là
    # endRun('hit') kết thúc wheelie giữa chừng (đúng design, nhưng nhiễu test)
    await T(g, "(()=>{const v=GH.player.state.vehicle;if(v){v.state.x=726;v.state.z=-180;v.state.speed=0}return 1})()")
    await T(g, "__TT.steps(20)")
    # hold(c, on) là boolean — phải relAll() trước khi bấm Slash, kẻo giữ ga
    # làm wheelie lift tới lật ngay (inp.f += LIFT_T mỗi frame)
    await g.js("PILOT.hold('ArrowUp',1)")
    await T(g, "__TT.steps(120)")
    await g.js("PILOT.relAll()")
    await g.js("PILOT.tap('Slash')"); await T(g, "__TT.steps(30)")
    st = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
    ck('WH1 / -> đang bốc đầu', st['wheelie'], {'tt': tt, 'st': {k: st[k] for k in ('speed', 'health', 'veh', 'onFoot')}})
    if not st['wheelie']: return
    m0 = await T(g, "__TT.money()")
    for key in ['KeyX', 'KeyZ']:
        await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
        st2 = await T(g, "__TT.st()")
        ck(f'WH2 {key} khi đang bốc đầu: không mất tiền', st2['money'] == m0, st2)
    await g.js("PILOT.tap('Slash');PILOT.relAll();(()=>{__TT.steps(60);return 1})()")
    ck('WH3 / lần nữa -> hạ xuống, không kẹt', not (await T(g, "__TT.st()"))['wheelie'], await T(g, "__TT.st()"))

async def sc_folk(g):
    """LÒ CÒ / THẢ DIỀU: chơi rồi bấm phím lạ phải an toàn, không mất tiền."""
    for name, (x, z) in {'loco': (726, -180), 'kite': (975, -180)}.items():
        await T(g, "__TT.give()")
        await T(g, f"__TT.tp({x},{z})")
        m0 = await T(g, "__TT.money()")
        await g.js("PILOT.tap('Space')"); await T(g, "__TT.steps(30)")
        for key in ['KeyB', 'KeyZ', 'KeyX']:
            await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
            st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
            ck(f'FOLK-{name} {key} khi đang chơi: không panel/không mất tiền',
               not st2['tradeOpen'] and not st2['garageOpen'] and st2['money'] == m0, {'st': st2, 'tt': tt})
        await g.js("PILOT.tap('Escape')"); await T(g, "__TT.steps(20)")

async def sc_bia(g):
    """NGỒI QUÁN BIA + SAY: bấm phím không mất tiền oan, không mở panel."""
    await T(g, "__TT.give()")
    r = await T(g, "(()=>{const b=GH.biahoi;if(!b)return 'no';b.debug.sit();return 1})()")
    ck('BIA0 ngồi quán được', r == 1, r)
    d = await T(g, "GH.biahoi.debug.setDrunk(2)")
    ck('BIA0b set say = 2', d == 2, d)
    m0 = await T(g, "__TT.money()")
    for key in ['KeyB', 'KeyZ', 'Slash']:
        await g.js(f"PILOT.tap('{key}')"); await T(g, "__TT.steps(10)")
        st2 = await T(g, "__TT.st()"); tt = await T(g, "__TT.toasts()")
        ck(f'BIA1 {key} khi say/đang ngồi: không mất tiền, không panel',
           st2['money'] == m0 and not st2['tradeOpen'] and not st2['garageOpen'], {'st': st2, 'tt': tt})
    await T(g, "(()=>{GH.biahoi.debug.stand();GH.biahoi.debug.setDrunk(0);return 1})()")

async def sc_chains(g):
    """30 CHUỖI HÀNH ĐỘNG NGẪU NHIÊN × 2 phút (VIEC code170 #3).
    Mỗi chuỗi: đặt 1 trạng thái ngẫu nhiên -> bấm phím loạn trong 120s game
    (dt=0.1 cho nhanh) -> dọn dẹp -> SOI tiền/xe/đơn hàng trước và sau.
    CHAINS=a-b chọn dải chuỗi (mặc định 0-29); seed cố định => chạy lại y như cũ."""
    spec = os.environ.get('CHAINS', '0-29')
    a, b = (int(x) for x in spec.split('-'))
    KEYS = ['KeyB', 'KeyU', 'KeyX', 'KeyZ', 'KeyY', 'KeyN', 'Slash', 'Digit9',
            'KeyE', 'KeyC', 'KeyH', 'Space', 'ArrowUp', 'ArrowLeft', 'ArrowRight']
    CLEAN = ("(()=>{try{GH.pursuit.forceLevel=null}catch(e){}"
             "try{GH.police.setHeat(0)}catch(e){}"
             "try{GH.biahoi.debug.stand();GH.biahoi.debug.setDrunk(0)}catch(e){}"
             "try{if(__TT.A('nails').isFlat())__TT.A('nails').fixFlat()}catch(e){}"
             "try{if(GH.wheelie&&GH.wheelie.active)GH.wheelie.cancel()}catch(e){}"
             "try{const t=__TT.X('truc_thang');if(t.debug().phase==='fly')PILOT.tap('KeyO')}catch(e){}"
             "try{if(GH.boats&&GH.boats.riding)PILOT.tap('KeyE')}catch(e){}"
             "try{const m=__TT.X('metro');if(m.ride)m.skipRide()}catch(e){}"
             "try{const gr=GH.grab;if(gr&&gr.state.phase!=='idle')gr.cancel('cleanup')}catch(e){}"
             "try{const gi=__TT.X('gig');const p=gi.state.phase;"
             "if(['offer','toPickup','toDrop'].includes(p))gi.cancel('cleanup')}catch(e){}"
             "try{__TT.X('garage').close()}catch(e){}"
             "try{const tr=__TT.X('trade');if(tr.isOpen)tr.key({code:'Escape',preventDefault(){},stopPropagation(){}})}catch(e){}"
             "try{const ph=__TT.X('phone');if(ph.isOpen)ph.setOpen(false)}catch(e){}"
             "try{PILOT.relAll()}catch(e){}return 1})()")

    async def setup(i, st_name):
        if st_name == 'walk':
            await T(g, "__TT.foot()")
        elif st_name == 'scooter':
            await T(g, "__TT.mount()")
        elif st_name == 'drunk':
            await T(g, "(()=>{GH.biahoi.debug.sit();GH.biahoi.debug.setDrunk(2);return 1})()")
        elif st_name == 'flat':
            await T(g, "__TT.mount()")
            await T(g, "(()=>{GH.nails.debug.flat(true);__TT.steps(5);return 1})()")
        elif st_name == 'fuel0':
            await T(g, "__TT.mount()")
            await T(g, "(()=>{const v=GH.player.state.vehicle;if(v)__TT.X('fuel').setFuel(v,0);return 1})()")
        elif st_name == 'wanted':
            await T(g, "__TT.foot()")
            await T(g, "(()=>{GH.police.heatCap=2;GH.police.setHeat(1);GH.pursuit.forceLevel=1;__TT.steps(10);return 1})()")
        elif st_name == 'gig':
            await T(g, "__TT.mount()")
            await T(g, "(()=>{const v=GH.startVehicle;__TT.tp(v.state.x,v.state.z);"
                       "__TT.X('gig').debug.make('hang');return 1})()")
            await g.js("PILOT.tap('KeyY')"); await T(g, "__TT.steps(10)")
        elif st_name == 'heli':
            await T(g, "__TT.foot()")
            pads = await T(g, "__TT.X('truc_thang').debug().pads")
            await T(g, f"__TT.tp({pads[0]['x']},{pads[0]['z']})")
            await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.steps(20)")
        elif st_name == 'boat':
            await T(g, "__TT.foot()")
            await T(g, "__TT.X('boats').board('swan')"); await T(g, "__TT.steps(20)")

    STATES = ['walk', 'scooter', 'drunk', 'flat', 'fuel0', 'wanted', 'gig', 'heli', 'boat', 'wheelie']
    for i in range(a, b + 1):
        t_ch = time.time()
        rng = random.Random(1000 + i)
        st_name = rng.choice(STATES)
        if st_name == 'wheelie':
            await T(g, "__TT.mount()")
            await T(g, "(()=>{__TT.steps(30);if(GH.wheelie&&!GH.wheelie.active)GH.wheelie.start();return 1})()")
        await T(g, "__TT.give()")
        await setup(i, st_name)
        await T(g, "__TT.steps(30)")
        before = await T(g, "__TT.st()")
        # 24 nhịp × 5s game = 120s; mỗi nhịp có thể bấm 1-2 phím ngẫu nhiên
        for _ in range(24):
            for _ in range(rng.choice([0, 1, 1, 2])):
                await g.js(f"PILOT.tap('{rng.choice(KEYS)}')")
            await T(g, "__TT.stepsDt(50,0.1)")   # 5s game @ dt=0.1
        after_mid = await T(g, "__TT.st()")
        await T(g, CLEAN)
        for _ in range(10):   # chờ dọn xong (trực thăng đáp, thuyền cập bến...)
            await T(g, "__TT.stepsDt(30,0.1)")
            s = await T(g, "__TT.st()")
            if s['heli'] != 'fly' and s['boat'] is None and not s['metroRide'] and s['grab'] in ('idle', 'leaving') \
               and s['gig'] not in ('offer', 'toPickup', 'toDrop'):
                break
            await T(g, CLEAN)
        after = await T(g, "__TT.st()")
        dM = after['money'] - before['money']
        print(f'CHAIN{i} state={st_name} dM={dM} veh={before["veh"]}->{after["veh"]} '
              f'gig={before["gig"]}->{after["gig"]} grab={before["grab"]}->{after["grab"]} '
              f'boat={before["boat"]}->{after["boat"]} heli={before["heli"]}->{after["heli"]} '
              f'hp={before["health"]}->{after["health"]} {time.time()-t_ch:.1f}s', flush=True)
        ck(f'CH{i}a tiền lành: 0 <= money, không NaN, không kẹt gục',
           after['money'] is not None and after['money'] >= 0 and after['money'] == after['money']
           and not after['dead'], {'before': before, 'after': after})
        ck(f'CH{i}b dọn sạch: không bay/thuyền/tàu/panel/đơn hàng kẹt',
           after['heli'] != 'fly' and after['boat'] is None and not after['metroRide']
           and not after['tradeOpen'] and not after['garageOpen']
           and after['grab'] in ('idle', 'leaving') and after['gig'] not in ('offer', 'toPickup', 'toDrop'),
           {'after': {k: after[k] for k in ('heli', 'boat', 'metroRide', 'tradeOpen', 'garageOpen', 'grab', 'gig', 'dead')}})
        # swan/heli are legit mid-chain rides (random E can board them; they are
        # also the setup for the 'boat'/'heli' chain states) — only broken types fail
        ck(f'CH{i}c xe hợp lệ giữa chuỗi (veh type hoặc None)',
           after_mid['veh'] in (None, 'scooter', 'car', 'motor', 'bike', 'swan', 'heli'),
           after_mid['veh'])

async def sc_shots(g):
    """Chụp màn hình 5 trạng thái chính cho báo cáo (VIEC/CODE.md: phải xem ảnh)."""
    await T(g, "__TT.give()")
    # 1 — bay trực thăng
    await T(g, "__TT.foot()")
    pads = await T(g, "__TT.X('truc_thang').debug().pads")
    await T(g, f"__TT.tp({pads[0]['x']},{pads[0]['z']})")
    await g.js("PILOT.tap('KeyE')"); await T(g, "__TT.stepsDt(60,0.1)")
    await snap(g, 'tt01_bay')
    for _ in range(10):   # đáp xuống trước khi chụp cảnh kế
        ph = await T(g, "(()=>{const t=__TT.X('truc_thang');const p=t.debug().phase;if(p==='fly')PILOT.tap('KeyO');return t.debug().phase})()")
        if ph == 'parked': break
        await T(g, "__TT.stepsDt(60,0.1)")
    # 2 — thuyền vịt
    await T(g, "__TT.foot()")
    await T(g, "__TT.X('boats').board('swan')"); await T(g, "__TT.steps(30)")
    await snap(g, 'tt02_thuyen')
    await T(g, "(()=>{if(GH.boats&&GH.boats.riding)PILOT.tap('KeyE');return 1})()")
    await T(g, "__TT.steps(60)")
    # 3 — gục ngã
    await T(g, "GH.player.state.health=0")
    for _ in range(30):
        await T(g, "__TT.steps(1)")
        if (await T(g, "__TT.st()"))['dead']: break
    await snap(g, 'tt03_guc')
    await T(g, "__TT.steps(180)")   # tự tỉnh như sc_dead — chụp sau khi hồi sinh
    # 4 — bị truy nã 2 sao: heatCap=2 vì story.js reset 3→0 mỗi frame early-game
    await T(g, "(()=>{GH.police.heatCap=2;GH.police.setHeat(2);return 1})()")
    await T(g, "__TT.stepsDt(10,0.1)")
    await snap(g, 'tt04_truycna')
    await T(g, "(()=>{GH.police.setHeat(0);return 1})()")
    # 5 — bốc đầu
    await T(g, "__TT.mount()")
    await T(g, "(()=>{__TT.steps(30);if(GH.wheelie&&!GH.wheelie.active)GH.wheelie.start();return 1})()")
    await T(g, "__TT.stepsDt(2,0.1)")
    await snap(g, 'tt05_bocdau')
    print('SHOTS done', flush=True)

SCEN = {
    'smoke': sc_smoke, 'bay': sc_bay, 'boat': sc_boat, 'metro': sc_metro,
    'xeom': sc_xeom, 'oto': sc_oto, 'wanted': sc_wanted, 'dead': sc_dead,
    'fuel': sc_fuel, 'flat': sc_flat, 'grap': sc_grap, 'wheelie': sc_wheelie,
    'folk': sc_folk, 'bia': sc_bia, 'chains': sc_chains, 'shots': sc_shots,
}

async def run(g):
    await boot(g)
    want = os.environ.get('SCEN')
    names = [s for s in (want.split(',') if want else SCEN.keys()) if s in SCEN]
    for n in names:
        print('=== ' + n, flush=True)
        try:
            await SCEN[n](g)
        except Exception as e:
            ck(n + ' crash', False, repr(e)[:300])
    bad = [n for n, ok in R if not ok]
    print('SUMMARY %d/%d pass; fail: %s' % (len(R) - len(bad), len(R), bad), flush=True)
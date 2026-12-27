# VIEC code67 — logic INTERACTION mix test #2:
#   C) reload trang: ví / xăng / vị trí / sao / đơn Grap còn đúng không?
#   E) một phím nhiều việc: N (gig vs mute), R (race vs đơn Grap đang chạy)
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/logic_mix2_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    st(){return JSON.parse(JSON.stringify(GH.gig.state))},
    money(){return GH.player.state.money},
    snap(){const p=GH.player.state,v=p.vehicle;
      const F=(GH.addons||[]).find(a=>a&&a.id==='fuel');
      return {money:p.money,x:Math.round(p.x),z:Math.round(p.z),
        stars:GH.police.stars,fuel:v&&F&&F.fuelOf?F.fuelOf(v):(v&&v.state?v.state.fuel:null),
        gig:GH.gig.state.phase,onFoot:p.onFoot}},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:400]), flush=True)

async def T(g, e):
    r = await g.js("(()=>{try{const r=(()=>%s)();return JSON.stringify(r===undefined?null:r)}"
                   "catch(err){return JSON.stringify({__err:String(err&&err.message||err)})}})()" % e)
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
    await T(g, "(()=>{__T.steps(60);return 1})()")
    ck('C0 lên được xe máy', await mount(g))

    # ---- C1: đặt ví khác biệt + dịch vị trí + hạ xăng + 1 sao, rồi ép save ----
    pre = await T(g, """(()=>{
      GH.player.state.money=123457;
      GH.gig.debug.teleportTo({x:300,z:300});__T.steps(6);
      const v=GH.player.state.vehicle,F=(GH.addons||[]).find(a=>a&&a.id==='fuel');
      if(v&&F&&F.setFuel)F.setFuel(v,0.7);
      GH.police.addHeat(1.2,{steal:true,witnessed:true});
      // đơn Grap đang chạy (toPickup) trước khi reload
      for(let i=0;i<6;i++){if(GH.gig.debug.make('hang')===true){GH.gig.accept();__T.steps(6);
        if(GH.gig.state.phase==='toPickup')break;GH.gig.cancel()}}
      window.dispatchEvent(new Event('visibilitychange'));     // saveGame()+fuel save NGAY (listener ở window)
      return [__T.snap(), localStorage.getItem('hanoi36_save'), localStorage.getItem('hanoi36_fuel')];})()""")
    print('   C1 trước reload:', json.dumps(pre[0]), 'fuelSave:', pre[2], flush=True)
    sv = json.loads(pre[1]) if pre[1] else {}
    ck('C2 save ghi ví 123457', sv.get('money') == 123457, sv)
    ck('C2b đơn Grap toPickup trước reload', pre[0]['gig'] == 'toPickup', pre[0])

    # ---- C3: reload trang, vào lại game, đối chiếu ----
    await patched(g, os.environ['GAME'])       # navigate lại = reload trang
    await g.js(PRE); await g.js(HELP)
    await T(g, "(()=>{__T.steps(60);return 1})()")
    await mount(g)                             # lên xe để đọc xăng (snap cần vehicle)
    post = await T(g, "__T.snap()")
    print('   C3 sau reload:', json.dumps(post), flush=True)
    ck('C4 ví 123457 sống sót qua reload', post['money'] == 123457, post)
    ck('C5 vị trí reset về điểm xuất phát (save không giữ vị trí — thiết kế?)',
       abs(post['x'] - 300) > 50 or abs(post['z'] - 300) > 50, post)
    # fuel.js TỰ lưu ('hanoi36_fuel': own + debt) nên xăng xe của mình SỐNG qua reload
    fs = json.loads(pre[2]) if pre[2] else {}
    ck('C6 xăng xe mình giữ nguyên qua reload (fuel.js tự save hanoi36_fuel)',
       fs.get('own') is not None and post['fuel'] is not None
       and abs(float(post['fuel']) - float(pre[0]['fuel'])) < 0.35
       and abs(float(post['fuel']) - float(fs.get('own', 0))) < 0.05,
       (pre[0]['fuel'], post['fuel'], fs))
    ck('C7 sao về 0 sau reload', post['stars'] == 0, post)
    ck('C8 đơn Grap đang chạy KHÔNG sống sót qua reload (mất đơn, không hoàn tiền)',
       pre[0]['gig'] == 'toPickup' and post['gig'] in ('off', 'idle'),
       (pre[0]['gig'], post['gig']))
    await snap(g, 'mix2_after_reload')

    # ---- E1: N khi offer đang hiện -> chỉ gig ăn phím, mute KHÔNG đổi ----
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await mount(g)
    m0 = await T(g, "GH.state.muted")
    ok = await T(g, "GH.gig.debug.make('hang')")
    await g.js("PILOT.tap('KeyN')")
    e1 = await T(g, "[GH.state.muted,GH.gig.state.phase,GH.gig.stats().rejected]")
    ck('E1a N khi offer: bỏ đơn, KHÔNG bật/tắt tiếng cùng lúc',
       ok and e1[0] == m0 and e1[1] == 'idle' and e1[2] == 1, (m0, e1))
    # không có đơn -> N vẫn là mute (đúng như main.js:371)
    await g.js("PILOT.tap('KeyN')")
    e1b = await T(g, "[GH.state.muted,GH.gig.state.phase]")
    ck('E1b N khi không có đơn: chỉ mute đổi, gig im lặng', e1b[0] != m0 and e1b[1] == 'idle', (m0, e1b))
    await T(g, "(()=>{GH.state.muted=%s;return 1})()" % ('true' if m0 else 'false'))

    # ---- E2: R khi ĐANG có đơn Grap chạy (toPickup/toDrop) ----
    # VIEC code70 — CHỦ GAME CHỐT (BUG_092805): R khi có đơn -> vẫn cho đua,
    # nhưng MẤT đơn (cancel đường cũ như bấm N). Bài này từng kỳ vọng cũ
    # "đơn sống khi race chạy" — đổi theo chốt.
    # Mở khóa race = story ch7m31 done (pattern land_test), rồi teleport về vạch hồ Gươm
    unl = await T(g, """(()=>{const ids=[];
      for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)ids.push('ch'+c+'m'+((c-1)*5+m));
      GH.story.debug.load({done:ids.slice(0,41),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});
      __T.steps(60);
      return [GH.race.state.unlocked,GH.story.debug.info().phase]})()""")
    await mount(g)
    e2 = await T(g, """(()=>{
      for(let i=0;i<6;i++){if(GH.gig.debug.make('hang')===true){GH.gig.accept();__T.steps(6);
        if(GH.gig.state.phase==='toPickup')break;GH.gig.cancel()}}
      const L=GH.race.state.line;
      GH.gig.debug.teleportTo({x:L.x,z:L.z});__T.steps(40);
      const ph0=GH.race.state.phase,nl=GH.race.state.nearLine,g0=GH.gig.state.phase;
      window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'}));
      __T.steps(10);
      return [ph0,nl,GH.race.state.phase,g0,GH.gig.state.phase]})()""")
    print('   E2 unlock=%s -> phase0,nearLine,phaseR,gigTruoc,gigSau: %s' % (unl, e2), flush=True)
    # kỳ vọng THEO CHỐT CHỦ GAME: race CHẠY được (phase->count) VÀ đơn Grap bị hủy (idle)
    ck('E2 R giữa đơn Grap: race khởi động, đơn Grap bị MẤT theo chốt chủ game (gigSau=idle)',
       e2 and unl and unl[0] is True and e2[1] is True
       and e2[0] == 'idle' and e2[2] in ('count', 'race')
       and e2[3] == 'toPickup' and e2[4] == 'idle', (unl, e2))

    nfail = sum(1 for _, o in R if not o)
    print('== mix2: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== mix2: FAIL', flush=True)
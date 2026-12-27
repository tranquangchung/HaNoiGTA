# VIEC code67 — logic INTERACTION mix test #1:
#   A) sample bug: "giao Grap xong ở khu nhà mới phía Nam thì không bao giờ có đơn mới"
#      -> count debug.make() successes + end-to-end offer pops at modern district vs control.
#   B) sleep (phone.js) while a Grap order is live — sleepBusy() ignores gig/grab.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/logic_mix_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
HELP = """(()=>{
  const col=(GH.addons||[]).find(a=>a&&a.id==='collect');
  if(col&&col.stamps)for(const st of col.stamps){st.x=99999;st.z=99999}
  window.__toasts=[];
  const h=GH.hud,t0=h.toast;h.toast=function(vi){window.__toasts.push(String(vi));return t0.apply(h,arguments)};
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    toasts(){const t=window.__toasts.slice();window.__toasts=[];return t},
    st(){return JSON.parse(JSON.stringify(GH.gig.state))},
    money(){return GH.player.state.money},
    tp(pt){GH.gig.debug.teleportTo(pt);this.steps(6)},
    home(){const v=GH.startVehicle;GH.player.teleport(v.state.x,v.state.z,0);const vv=GH.player.state.vehicle;if(vv){vv.state.vx=0;vv.state.vz=0;vv.state.speed=0}this.steps(10)},
    // n back-to-back make() calls WITHOUT re-homing: counts real generation odds
    mkMany(k,n){let ok=0;for(let i=0;i<n;i++){try{if(GH.gig.debug.make(k)===true)ok++}catch(e){}}return ok},
  };
  return 'ok';})()"""
# road-distance diagnostic: replicate gig.js snap()+route() against GH.city.roads
ROAD = """(()=>{
  const R=GH.city.roads;if(!R||!R.nodes)return 'NO ROADS';
  const N=R.nodes,adj=N.map(()=>[]);
  for(const e of R.edges){const a=N[e.a],b=N[e.b];const L=Math.hypot(b.x-a.x,b.z-a.z);
    adj[e.a].push([e.b,L]);adj[e.b].push([e.a,L]);}
  const near=R.nearest(window.__PX,window.__PZ);
  // multi-source dijkstra from the snap point's graph ends
  const dist=new Float64Array(N.length).fill(Infinity);
  const srcs=[];
  if(near&&near.edge){const e=near.edge,a=N[e.a],b=N[e.b];
    const px=a.x+(b.x-a.x)*near.t,pz=a.z+(b.z-a.z)*near.t;
    srcs.push([e.a,Math.hypot(px-a.x,pz-a.z)],[e.b,Math.hypot(px-b.x,pz-b.z)]);}
  else if(near&&near.node)srcs.push([N.indexOf(near.node),0]);
  for(const[i,d]of srcs)if(d<dist[i])dist[i]=d;
  const done=new Uint8Array(N.length);
  for(;;){let u=-1,best=Infinity;
    for(let i=0;i<N.length;i++)if(!done[i]&&dist[i]<best){best=dist[i];u=i}
    if(u<0)break;done[u]=1;
    for(const[v,L]of adj[u]){const nd=best+L;if(nd<dist[v])dist[v]=nd;}}
  const out=[];
  for(const s of GH.gig.debug.spotList()){
    // straight node-to-spot hop approximates the spot's own snap ends
    let d=Infinity;
    for(let i=0;i<N.length;i++){if(!isFinite(dist[i]))continue;
      const dd=dist[i]+Math.hypot(N[i].x-s.x,N[i].z-s.z);if(dd<d)d=dd;}
    out.push({id:s.id,d:Math.round(d),straight:Math.round(Math.hypot(s.x-window.__PX,s.z-window.__PZ))});}
  out.sort((a,b)=>a.d-b.d);
  return {px:window.__PX,pz:window.__PZ,nodes:N.length,nearest:out.slice(0,6)};})()"""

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

async def at(g, pt):
    """teleport + ensure still on the scooter (teleport drags it, but be sure)"""
    await T(g, "__T.tp(%s)" % json.dumps(pt))
    if not await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"):
        await mount(g)
    return await T(g, "[Math.round(GH.player.state.x),Math.round(GH.player.state.z),"
                      "!GH.player.state.onFoot&&!!GH.player.state.vehicle]")

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await T(g, "(()=>{__T.steps(60);return 1})()")
    ck('A0 lên được xe máy', await mount(g))

    # ---- A1: control — old quarter (start position) ----
    pos = await at(g, {'x': 60, 'z': -60})          # near old quarter / start
    c_h = await T(g, "__T.mkMany('hang',15)")
    c_o = await T(g, "__T.mkMany('ong',15)")
    print('   control pos=%s hang=%s/15 ong=%s/15' % (pos, c_h, c_o), flush=True)
    # end-to-end: does the real idle->offer loop pop an order at control?
    await T(g, "(()=>{GH.gig.reject();return 1})()")
    e0 = await T(g, "GH.gig.stats().offers")
    await g.js("(()=>{__T.steps(1500);return 1})()")   # 25 s of sim
    e1 = await T(g, "[GH.gig.stats().offers,GH.gig.state.phase]")
    ck('A1 control: đơn tự nổi sau <=25 s', e1[0] > e0 or e1[1] == 'offer', (e0, e1))

    # ---- A2: modern district (khu đô thị mới, pois.modern = 690,700) ----
    await T(g, "((window.__PX=690,window.__PZ=700),1)")
    dmodern = await T(g, ROAD)
    print('   modern roads diag:', json.dumps(dmodern), flush=True)
    pos = await at(g, {'x': 690, 'z': 700})
    m_h = await T(g, "__T.mkMany('hang',15)")
    m_o = await T(g, "__T.mkMany('ong',15)")
    print('   modern pos=%s hang=%s/15 ong=%s/15' % (pos, m_h, m_o), flush=True)
    # end-to-end at modern: idle -> offer within 25 s?
    await T(g, "(()=>{GH.gig.reject();return 1})()")
    e0 = await T(g, "GH.gig.stats().offers")
    await g.js("(()=>{__T.steps(1500);return 1})()")
    e1 = await T(g, "[GH.gig.stats().offers,GH.gig.state.phase]")
    ck('A2 khu mới: đơn tự nổi sau <=25 s (mẫu: KHÔNG BAO GIỜ có)', e1[0] > e0 or e1[1] == 'offer', (e0, e1, dmodern))
    await snap(g, 'mix_modern_drought')

    # second modern spot (deep inside, near A1 arterial) to check it's not point-specific
    await T(g, "((window.__PX=860,window.__PZ=760),1)")
    d2 = await T(g, ROAD)
    print('   modern-2 roads diag:', json.dumps(d2), flush=True)
    await at(g, {'x': 860, 'z': 760})
    m2 = await T(g, "__T.mkMany('hang',15)")
    print('   modern-2 hang=%s/15' % m2, flush=True)

    # ---- A3: reproduce the FULL report: complete an order that ends in modern,
    # then look for the next one. Only meaningful if A2 made orders at all. ----
    # đếm tỉ lệ đơn có điểm đến/đi trong khu mới (380..1000, 410..990)
    got = None; inMod = 0; nTry = 20
    for _ in range(nTry):
        if not await T(g, "__T.mk('hang')"): continue
        st = await T(g, "__T.st()")
        if st['phase'] != 'offer': continue
        o = st['order']
        mod = lambda p: 380 <= p['x'] <= 1000 and 410 <= p['z'] <= 990
        if mod(o['ptB']) or mod(o['ptA']):
            inMod += 1
            if mod(o['ptB']) and not got: got = o
        await T(g, "(()=>{GH.gig.reject();return 1})()")
    print('   A3 đơn chạm khu mới: %d/%s' % (inMod, nTry), flush=True)
    if got:
        await g.js("PILOT.tap('KeyY')")
        await T(g, "__T.tp(__T.st().order.ptA)")
        await T(g, "__T.tp(__T.st().order.ptB)")   # player now stands at the modern drop
        await g.js("(()=>{__T.steps(60);return 1})()")
        st = await T(g, "__T.st()")
        e0 = await T(g, "GH.gig.stats().offers")
        await g.js("(()=>{__T.steps(1500);return 1})()")
        e1 = await T(g, "[GH.gig.stats().offers,GH.gig.state.phase]")
        print('   A3 delivered at %s -> phase=%s offers %s->%s' %
              (got['spotBvi'], st['phase'], e0, e1), flush=True)
        ck('A3 giao xong trong khu mới -> vẫn có đơn mới', e1[0] > e0 or e1[1] in ('offer', 'toPickup'), (e0, e1, st['phase']))
    else:
        print('   A3 SKIP: không tạo được đơn nào có ĐIỂM GIAO trong khu mới (chỉ đếm chạm khu)', flush=True)

    # ---- B: ngủ khi đang có đơn Grap đang chạy (sleepBusy bỏ qua gig/grab) ----
    await T(g, "(()=>{GH.police.setHeat(0);GH.gig.reject();return 1})()")
    if not await T(g, "!GH.player.state.onFoot&&!!GH.player.state.vehicle"): await mount(g)
    # nhà nghỉ: toạ độ thật từ ctx.inns (life.js), không phải PLACES at:
    b0 = await T(g, "(()=>{const n=(GH.inns||[])[0];if(!n)return null;"
                    "__T.tp({x:n.x+3,z:n.z+3});return [n.vi,Math.round(n.x),Math.round(n.z),GH.player.state.money]})()")
    print('   B0 inn:', b0, flush=True)
    # KeyE = xuống xe (i32_tips); nearby.js có thể nuốt E gần cửa nhà nghỉ ->
    # gọi thẳng detachVehicle cho chắc, rồi mới kiểm tra phím E separately
    await g.js("(()=>{GH.player.detachVehicle();__T.steps(20);return 1})()")
    onFoot = await T(g, "GH.player.state.onFoot&&!GH.player.state.vehicle")
    made = await T(g, "(()=>{const r=GH.gig.debug.make('hang');if(r===true)GH.gig.accept();"
                      "return [r,GH.gig.state.phase]})()")
    m1 = await T(g, "(()=>{GH.player.state.money=500000;return GH.player.state.money})()")
    dayN0 = await T(g, "GH.state.dayN")
    slp = await T(g, "(()=>{const ph=GH.addons.find(a=>a.id==='phone');"
                     "const r=ph.act('sleep');return [r,ph.debug().lastResult]})()")
    await g.js("(()=>{__T.steps(30);return 1})()")
    after = await T(g, "[GH.gig.state.phase,GH.state.dayN,GH.player.state.money,"
                       "!!(GH.addons.find(a=>a.id==='phone').debug().lastResult||{}).vi]")
    # lưu ý: phone.act() không trả về kết quả của sleep() (void) — đọc lastResult
    # VIEC code70 — CHỦ GAME CHỐT (BUG_092805): ngủ khi có đơn Grap -> vẫn cho
    # ngủ nhưng MẤT đơn, không tiền (ví chỉ trừ 20k phòng). Bài này từng kỳ vọng
    # cũ "đơn sống qua đêm" — đổi theo chốt.
    ck('B1 ngủ khi đang toPickup: ngủ được (ngày +1) nhưng đơn Grap bị MẤT, ví chỉ −20k (chốt chủ game)',
       onFoot and made and made[1] == 'toPickup' and slp and slp[1] and slp[1].get('ok') is True
       and after[0] == 'idle' and after[1] == (dayN0 or 0) + 1 and after[2] == m1 - 20000,
       (onFoot, made, slp, after))
    print('   B2 sau ngủ: phase=%s dayN %s->%s money %s->%s msg=%s' %
          (after[0], dayN0, after[1], m1, after[2], after[3]), flush=True)
    await snap(g, 'mix_sleep_while_order')

    nfail = sum(1 for _, o in R if not o)
    print('== mix1: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== mix1: FAIL', flush=True)
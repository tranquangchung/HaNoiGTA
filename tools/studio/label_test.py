# VIEC code41: chữ phím bấm trên biển nổi chỉ hiện khi tới gần.
#  - quán ăn (life.js): đi từ 50m vào rồi ra: >32m không chữ nổi; <=30m chỉ
#    TÊN (mờ dần vào); <=6m (menuR) thêm dòng "[B] gọi món"; ra khỏi 8m mới
#    mất dòng phím (hysteresis 2m, không nhấp nháy ở ngưỡng)
#  - đóng cửa: ghi thêm "ĐÓNG CỬA" (xem ảnh), không có dòng phím
#  - tiệm buôn (trade.js): mốc tương tự, tầm bấm 6.5m đọc từ nearby regTrade
#  - mục tiêu nhiệm vụ (Bánh mì 25): vẫn thấy từ 60m như cũ
#  - tối đa 2 biển nổi cùng lúc (labelsShown <= 2)
#  - thấy chữ là bấm được: tier2 <=> nb-hint "mua đồ ăn" / nearShop
#  - số lần vẽ (renderer draw calls) in ra để đối chiếu bản gốc
#  - LABEL_SHOTS=1 + LPRE=trước|sau: chỉ chụp 4 phố đông quán (tầm mắt)
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/label_test.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__T={
    steps(n){for(let i=0;i<n;i++)__step(1/60)},
    // addon frame() (label coordinator) only runs inside the render frame():
    // tick camera + life.frame directly — a full __render() is too slow here
    fr(n){const c=GH.player.camera,cc=GH.camera;
      const L=GH.addons.find(a=>a.id==='life'),Tr=GH.addons.find(a=>a.id==='trade');
      for(let i=0;i<n;i++){c.snap=true;c.update(cc,1/60);if(Tr&&Tr.frame)Tr.frame(1/60);L.frame(1/60)}},
    tp(x,z,h){const v=GH.player.state.vehicle;if(v){v.state.vx=0;v.state.vz=0;v.state.speed=0}
      GH.player.teleport(x,z,h===undefined?(GH.player.state.heading||0):h);this.steps(16);
      const st=GH.player.state;st.rx=undefined;st.rz=undefined;   // drop stale render anchor
      this.fr(4);
      const e=document.getElementById('tp-tip');if(e)e.style.display='none'},
    A(id){return GH.addons.find(a=>a.id===id)},
    lab(id){const p=this.A('life').debug.places.find(q=>q.id===id);
      return p?{vis:p.labVis,tier:p.labTier,op:p.labOp,open:p.open,job:p.job,x:p.x,z:p.z}:null},
    shown(){return this.A('life').debug.labelsShown},
    slab(id){const s=this.A('trade').labelStates.find(q=>q.id===id);return s||null},
    hint(){const el=document.getElementById('nb-hint');
      if(!el||el.style.display!=='block')return '';   // hidden: stale text stays in DOM
      return Array.from(el.children).map(c=>c.textContent).join('|')},
    // mẫu n frame liên tiếp, trả về các giá trị khác nhau (1 = ổn định)
    sample(n,f){const s=new Set();for(let i=0;i<n;i++){this.fr(1);s.add(JSON.stringify(f()))}
      return Array.from(s)},
    onFoot(){if(GH.player.state.vehicle&&!GH.player.state.onFoot)PILOT.tapE();this.steps(8)},
  };
  return 'ok';})()"""

R = []
def ck(name, cond, info=None):
    R.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else '  << ' + str(info)[:300]), flush=True)

async def js(g, expr):
    s = await g.js(expr)
    if not isinstance(s, str):
        return s
    if s.startswith('JSERR'):
        print('JSERR: ' + s[:400], flush=True)
        return {}
    try:
        return json.loads(s)
    except Exception as ex:
        print('BADJSON(%s): %s' % (ex, s[:400]), flush=True)
        return {}

SHOT = """(()=>{const c=GH.player.camera;c.fpv=true;c.pitch=.06;c.snap=true;
  GH.player.teleport(%f,%f,0);for(let i=0;i<30;i++){c.yaw=%f;__step(1/60)}__render();return 1})()"""

async def run(g):
    if os.environ.get('LABEL_SHOTS') == '1':
        return await run_shots(g)   # play.py calls run(); shots mode must work on the base build too
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
    for _ in range(20):   # clear the tips overlay
        nd = await js(g, "(()=>{const t=GH.addons.find(a=>a.id==='tips');"
                         "(()=>{for(let i=0;i<240;i++)__step(1/60)})();"
                         "const ov=document.getElementById('hp-ov');"
                         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
                         "const d=t.debug;if(d.cur)t.key({code:d.cur.codes[0],repeat:false});"
                         "return JSON.stringify({n:Object.keys(d.done).length})})()")
        await asyncio.sleep(0.1)
        if nd and nd.get('n', 0) >= 4: break
    T = lambda e: js(g, "(()=>{const r=%s;return JSON.stringify(r===undefined?null:r)})()" % e)
    await T("(()=>{__T.onFoot();__T.A('life').debug.setHour(9);return 1})()")

    pre = os.environ.get('LPRE', 'label')

    # ---- 1. quán ăn mở: các mốc tầm xa / tên / phím ----
    # pick the OPEN non-job place whose nearest neighbour is farthest away, so the
    # distance milestones are not disturbed by a neighbouring shop's own label
    pl = await T("(()=>{const ps=__T.A('life').debug.places.filter(q=>q.open&&!q.job);let b=null,bd=-1;"
                 "for(const p of ps){let nd=1e9;for(const q of ps)if(q!==p){const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<nd)nd=d}if(nd>bd){bd=nd;b=p}}"
                 "return b?{id:b.id,x:b.x,z:b.z,near:bd}:null})()")
    ck('l0 lấy một quán đang mở, cách quán khác xa nhất', bool(pl) and pl.get('near', 0) > 40, pl)
    if pl:
        pid, px, pz = pl['id'], pl['x'], pl['z']
        for d, want_tier, want_vis in [(50, 0, False), (33, 0, False), (31, 0, False),
                                        (29, 1, True), (20, 1, True), (10, 1, True), (7, 1, True)]:
            r = await T("(()=>{__T.tp(%f,%f+%f);const l=__T.lab('%s');return {l:l,s:__T.shown()}})()" % (px, pz, d, pid))
            l = r['l'] or {}
            ck('l1a %s ở %dm: tier %d, hiện=%s' % (pid, d, want_tier, want_vis),
               l.get('tier') == want_tier and l.get('vis') == want_vis, r)
        # mờ dần vào: opacity < 1 ở 28m, == 1 khi vào sâu
        r = await T("(()=>{__T.tp(%f,%f+28);const a=__T.lab('%s').op;__T.tp(%f,%f+20);const b=__T.lab('%s').op;return {a:a,b:b}})()" % (px, pz, pid, px, pz, pid))
        ck('l1b biển tên mờ dần vào (28m mờ, 20m rõ)', r.get('a', 1) < 1 and r.get('b') == 1, r)
        # vào tầm bấm: dòng phím + hint khớp
        r = await T("(()=>{__T.tp(%f,%f+5);const l=__T.lab('%s');return {l:l,h:__T.hint()}})()" % (px, pz, pid))
        ck('l1c trong 6m: tier2 (dòng [B]) và nb-hint cùng nói', r['l']['tier'] == 2 and 'mua đồ ăn' in r['h'], r)
        # đi ra: 7.5m vẫn còn dòng phím (hysteresis tới 8m), 9m mất
        r = await T("(()=>{__T.tp(%f,%f+7.5);const a=__T.lab('%s').tier;__T.tp(%f,%f+9);const b=__T.lab('%s').tier;return {a:a,b:b}})()" % (px, pz, pid, px, pz, pid))
        ck('l1d ra 7.5m còn dòng phím, 9m chỉ còn tên', r.get('a') == 2 and r.get('b') == 1, r)
        # ra xa: >32m mất hẳn; vào lại phải <=30m (hysteresis 2m)
        r = await T("(()=>{__T.tp(%f,%f+35);const a=__T.lab('%s');__T.tp(%f,%f+31);const b=__T.lab('%s');return {a:a,b:b}})()" % (px, pz, pid, px, pz, pid))
        ck('l1e 35m ẩn; 31m vẫn ẩn (chưa tới 30m)', r['a']['tier'] == 0 and r['b']['tier'] == 0, r)
        # không nhấp nháy: đứng yên 40 frame ở các mốc -> 1 giá trị
        s1 = await T("(()=>{__T.tp(%f,%f+29);return __T.sample(40,()=>__T.lab('%s'))})()" % (px, pz, pid))
        ck('l1f đứng 29m: 40 frame không nhấp nháy', isinstance(s1, list) and len(s1) == 1, s1)
        s2 = await T("(()=>{__T.tp(%f,%f+5);return __T.sample(40,()=>__T.lab('%s').tier)})()" % (px, pz, pid))
        ck('l1g đứng 5m: tier không nhấp nháy', isinstance(s2, list) and s2 == ['2'], s2)
        await g.js(SHOT % (px, pz + 18, 3.14159)); await asyncio.sleep(.3)
        await g.js("__run=true"); await asyncio.sleep(.4); await g.js("__run=false;__render()")
        await g.shot(pre + '_gan_quan')

    # ---- 2. quán đóng cửa ----
    cl = await T("(()=>{const p=__T.A('life').debug.places.find(q=>!q.open&&!q.job);return p?{id:p.id,x:p.x,z:p.z}:null})()")
    if cl:
        r = await T("(()=>{__T.tp(%f,%f+20);const l=__T.lab('%s');return {l:l,h:__T.hint()}})()" % (cl['x'], cl['z'], cl['id']))
        ck('l2a đóng cửa 20m: chỉ tên + "ĐÓNG CỬA", không hint', r['l']['tier'] == 1 and r['l']['vis'] and 'mua đồ ăn' not in r['h'], r)
        await g.js(SHOT % (cl['x'], cl['z'] + 16, 3.14159)); await asyncio.sleep(.3)
        await g.js("__run=true"); await asyncio.sleep(.4); await g.js("__run=false;__render()")
        await g.shot(pre + '_dong_cua')
        r = await T("(()=>{__T.tp(%f,%f+5);const l=__T.lab('%s');return l})()" % (cl['x'], cl['z'], cl['id']))
        ck('l2b đóng cửa 5m: tier2 (dòng giờ mở), không phải [B]', r['tier'] == 2, r)
    else:
        ck('l2 quán đóng cửa (SKIP)', True, 'none closed at 09:00')

    # ---- 3. tiệm buôn: mốc tầm + tầm bấm 6.5m ==== nearShop ----
    ts = await T("(()=>{const s=__T.A('trade').shops[0];return {id:s.id,x:s.x,z:s.z}})()")
    if ts:
        sid, sx, sz = ts['id'], ts['x'], ts['z']
        for d, want in [(50, {'vis': False}), (25, {'vis': True, 'key': False}), (6, {'vis': True, 'key': True})]:
            r = await T("(()=>{__T.tp(%f,%f+%f);const s=__T.slab('%s');return {s:s,n:__T.A('trade').nearShop(),sh:__T.shown()}})()" % (sx, sz, d, sid))
            s = r['s'] or {}
            okk = all(s.get(k) == v for k, v in want.items())
            if want.get('key'):
                okk = okk and r['n'] == sid          # bấm được <=> thấy chữ phím
            if want.get('vis') is False:
                okk = okk and r['n'] is None
            ck('l3 tiệm %s ở %dm' % (sid, d), okk, r)
        r = await T("(()=>{__T.tp(%f,%f+8);const a=__T.slab('%s');__T.tp(%f,%f+9.5);const b=__T.slab('%s');__T.tp(%f,%f+12);const c=__T.slab('%s');return {a:a,b:b,c:c}})()" % (sx, sz, sid, sx, sz, sid, sx, sz, sid))
        ck('l3b ra 8m còn chữ phím (hysteresis), 9.5m hết phím, 12m vẫn còn tên',
           r['a']['key'] and (not r['b']['key']) and r['c']['vis'], r)
        s = await T("(()=>{__T.tp(%f,%f+25);return __T.sample(40,()=>__T.slab('%s'))})()" % (sx, sz, sid))
        ck('l3c đứng 25m: 40 frame không nhấp nháy', isinstance(s, list) and len(s) == 1, s)

    # ---- 4. mục tiêu nhiệm vụ: Bánh mì 25 thấy từ xa như cũ ----
    jb = await T("(()=>{const p=__T.A('life').debug.places.find(q=>q.job);return p?{id:p.id,x:p.x,z:p.z}:null})()")
    if jb:
        r = await T("(()=>{__T.tp(%f,%f+60);const a=__T.lab('%s');__T.tp(%f,%f+120);const b=__T.lab('%s');return {a:a,b:b}})()" % (jb['x'], jb['z'], jb['id'], jb['x'], jb['z'], jb['id']))
        ck('l4 nhiệm vụ: 60m vẫn hiện tier2, 120m ẩn', r['a']['vis'] and r['a']['tier'] == 2 and not r['b']['vis'], r)

    # ---- 5. tối đa 2 biển: điểm Meetings Hàng Ngò + tiệm Hàng Đào ----
    du = await T("(()=>{const p=__T.A('life').debug.places.find(q=>q.id==='oc');"
                 "const s=__T.A('trade').shops.find(q=>q.id==='hangdao');"
                 "if(!p||!s)return null;"
                 "return {px:p.x,pz:p.z,sx:s.x,sz:s.z,mx:(p.x+s.x)/2,mz:(p.z+s.z)/2}})()")
    if du:
        import math
        yaw = math.atan2(du['sx'] - du['mx'], du['sz'] - du['mz'])
        r = await T("(()=>{__T.tp(%f,%f,%f);return {sh:__T.shown(),o:__T.lab('oc'),s:__T.slab('hangdao')}})()" % (du['mx'], du['mz'], yaw))
        ck('l5 điểm đông: tối đa 2 biển nổi', r.get('sh', 9) <= 2, r)
        await g.js("__run=true"); await asyncio.sleep(.4); await g.js("__run=false;__render()")
        await g.shot(pre + '_2bien')
    else:
        ck('l5 (SKIP)', True, 'no oc/hangdao pair')

    # ---- 6. số lần vẽ ----
    calls = await js(g, "(()=>{__render();return GH.renderer.info.render.calls})()")
    print('DRAWCALLS at dense spot: %s' % calls, flush=True)

    nfail = sum(1 for _, ok in R if not ok)
    print('== label: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail:
        print('== label: FAIL', flush=True)
        sys.exit(1)

# ---- chế độ chụp ảnh trước/sau (chạy được trên cả bản gốc) ----
# 4 phố đông quán: đứng ~10-14m về phía mặt đường của quán (heading) rồi quay
# vào quán -> biển tên nổi hiện rõ. Toạ độ chọn tay để tránh trụ cây/tường chắn
# giữa camera và biển (snap xác định, cả hai bản giống nhau).
SHOTPTS = [('p1_phogiatruyen', -253.25, -64.07, 4.5476),
           ('p2_dinhliet', 466.0, -184.0, 5.0712),      # phố Hàng Bạc, quán oc
           ('p3_tahien', 664.0, -300.95, 3.1416),
           ('p4_nguyenhuuhan', 638.0, -110.0, 4.7124)]

CLEAR = ("(()=>{for(let i=0;i<240;i++)__step(1/60);"
         "const ov=document.getElementById('hp-ov');"
         "if(ov&&getComputedStyle(ov).display!=='none')PILOT.tap('Enter');"
         "const t=GH.addons.find(a=>a.id==='tips');"
         "const d=t&&t.debug;if(d&&d.cur)t.key({code:d.cur.codes[0],repeat:false});return 1})()")

async def run_shots(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    for _ in range(6):
        await g.js(CLEAR); await asyncio.sleep(0.1)
    pre = os.environ.get('LPRE', 'label')
    for nm, x, z, yaw in SHOTPTS:
        await g.js(SHOT % (x, z, yaw)); await asyncio.sleep(.3)
        await g.js("__run=true"); await asyncio.sleep(.4); await g.js("__run=false")
        # re-teleport right before the shot: NPC/collision pushes can nudge the
        # player during the live frames above, and the photo must show the spot
        await g.js(SHOT % (x, z, yaw))
        # with rAF gated the canvas can lag the teleport by a frame: render twice
        # more so the photo shows the settled label state (verified via pr_rep)
        await g.js("__render()"); await asyncio.sleep(.15)
        await g.js("__render()")
        await g.shot('%s_%s' % (pre, nm))
    print('== shots done', flush=True)

async def main(g):
    if os.environ.get('LABEL_SHOTS') == '1':
        await run_shots(g)
    else:
        await run(g)
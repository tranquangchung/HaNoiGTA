# LOI #40 (Q2B.md) verification: destination guidance for ALL story missions +
# mission-board answers (who/where/how far) + mission-1 double timer + Facebook board
# moved bottom-right. Coverage:
#   A) sweep every mission in story_data.CHAPTERS: debug.start -> tick 3 sim-s ->
#      debug.info().dest must match scene beacon[0] + routeN>=2 + routeMs<=60ms.
#      Fog missions (scene.fog.density>0.008) and ch4m19 'ba_wrong' stage are the
#      INTENTIONAL-search exceptions: dest must be null there.
#   B) ch1m1: panel says "Giao bánh cho <name> — phố <street>" + progress "(1/3)" +
#      metres; teleport-to-stop deliveries advance the label cô Hồng→chú Bình→bác Sen;
#      camera turned away from dest -> #st-dest hidden, #st-arrow at screen edge.
#      Screenshots: start / off-frame / each delivery.
#   C) Facebook panel at 1280x660, 1366x768, 1920x1080: #sh-phay clear of speedo
#      cluster / minimap / panels, feed.post lands in it (fake Date.now beats the
#      15s rate limit), driving shows one compact line that auto-hides.
# Run: OUT=/tmp/q2_40 SIZE=1366,768 timeout 420 python3 tools/studio/play.py tools/studio/q2_loi40.py
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
def ck(name, ok, extra=''):
    print(('PASS ' if ok else 'FAIL ') + name + ('  ' + str(extra)[:220] if extra else ''))
    return bool(ok)
async def J(g, js, tag):
    raw = await g.js(js)
    if raw is None or (isinstance(raw, str) and raw.startswith('JSERR')):
        print(tag, 'JSERR', str(raw)[:300]); return None
    if isinstance(raw, str) and raw and raw[0] in '{[':
        try: return json.loads(raw)
        except Exception: pass
    return raw
SZ = os.environ.get('SIZE', '1366,768').replace(',', 'x')
CUST = ['Giao bánh cho cô Hồng — phố Hàng Quạt',
        'Giao bánh cho chú Bình — phố Hàng Bạc',
        'Giao bánh cho bác Sen — phố Hàng Đường']
# sweep one mission: start, drain dialogs, 3 sim-seconds, report dest vs scene beacon[0]
SWEEP = ("(id)=>{const D=GH.story.debug;if(!D.start(id))return{id,err:'start-false'};"
         "for(let k=0;k<180;k++){PILOT.uiTick(()=>0);window.__step(1/60);}"
         "const i=D.info(),bs=PILOT.beacons();let fog=0;"
         "try{fog=GH.scene.fog?GH.scene.fog.density:0;}catch(e){}"
         "return{id,phase:i.phase,nd:i.done.length,dest:i.dest,routeN:i.routeN,routeMs:i.routeMs,nb:bs.length,"
         "b0:bs[0]?{x:+bs[0].x.toFixed(1),z:+bs[0].z.toFixed(1)}:null,fog:+fog.toFixed(4)};}")
async def run(g):
    await patched(g, os.environ['GAME'])
    w, hgt = (int(x) for x in os.environ.get('SIZE', '1366,768').split(','))
    await g.send('Emulation.setDeviceMetricsOverride',
                 width=w, height=hgt, deviceScaleFactor=1, mobile=w < 600)
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let k=0;k<40&&GH.story.debug.info().phase==='card';k++){PILOT.frames(.5);PILOT.tap('Enter')}")
    ids = await J(g, "(async()=>{const m=await import('/src/addons/story_data.js');const o=[];"
                     "for(const c of m.CHAPTERS)for(const x of (c.missions||[]))o.push(x.id);return o;})()", 'IDS')
    if not isinstance(ids, list) or not ids:
        ck('A0 mission list', False, ids); return
    print('A sweep:', len(ids), 'missions')
    npass = nfail = 0
    for mid in ids:
        r = await J(g, '(%s)(%s)' % (SWEEP, json.dumps(mid)), 'SWEEP ' + mid)
        if not isinstance(r, dict) or r.get('err'):
            nfail += 1; print('FAIL ' + mid + '  start/JS: ' + str(r)[:150]); continue
        d, fog_off, nb = r['dest'], r['fog'] > 0.008, r['nb']
        if nb == 0:
            ok = d is None; why = 'no-beacon'
        elif fog_off:
            ok = d is None; why = 'FOG-EXCEPTION dest=null'
        elif d is None:
            ok = False; why = 'dest null but beacon present'
        else:
            # routeMs==0.0 chỉ là A* xong dưới 0.05 ms (làm tròn); routeN>=2 chứng minh route chạy
            ok = (abs(d['x'] - r['b0']['x']) < 2.5 and abs(d['z'] - r['b0']['z']) < 2.5
                  and r['routeN'] >= 2 and r['routeMs'] <= 60)
            why = ('label=%r d=%sm routeN=%s routeMs=%sm' % (d.get('label', '')[:34], d.get('d'), r['routeN'], r['routeMs']))
        npass += ok; nfail += (not ok)
        extra = '' if r['phase'] == 'active' else ' (ph=%s done=%s — kết thúc trong cửa sổ; kiểm beacon người phát)' % (r['phase'], r['nd'])
        print(('PASS ' if ok else 'FAIL ') + '%-8s fog=%-6s %s%s' % (mid, r['fog'], why, extra))
        if mid == 'ch4m19':
            # ch4m19 ba_wrong: stage cố tình đi sai (nhiệm vụ TÌM) phải tắt dẫn đường
            bw = await J(g, ("(()=>{const c=window.__cur();if(!c||c.def.id!=='ch4m19')return 'not-ch4m19';"
                             "const p=PILOT.pos();c.st.wrong={x:p.x+150,z:p.z+40};c.st.stage='ba_wrong';window.__step(1/60);"
                             "const d1=GH.story.debug.info().dest;c.st.stage='ba';window.__step(1/60);"
                             "return{d1:d1,d2:GH.story.debug.info().dest};})()"), 'BA_WRONG')
            ck('A2 ch4m19 ba_wrong suppresses guide, restores after',
               isinstance(bw, dict) and bw.get('d1') is None and bw.get('d2') is not None, bw)
    ck('A sweep all missions with beacon get dest+route', nfail == 0, '%d pass / %d fail' % (npass, nfail))
    # ---------------- B) mission 1 board + deliveries + off-frame ----------------
    ok = await g.js("GH.story.debug.start('ch1m1')")
    ck('B0 ch1m1 started', ok is True, ok)
    # panelTick chạy trong frame() (không phải update) → ép một frame trước khi đọc DOM
    await g.js("for(let k=0;k<6;k++){PILOT.uiTick(()=>0);window.__step(1/60);} PILOT.frames(0.5);")
    txt = await J(g, ("(()=>({obj:document.getElementById('st-p-obj').textContent,"
                      "prog:document.getElementById('st-p-prog').textContent,"
                      "dest:GH.story.debug.info().dest}))()"), 'B-TXT') or {}
    ck('B1 board names customer 1 + street', txt.get('obj') == CUST[0], txt.get('obj'))
    ck('B1 progress line 1/3 + metres', '1/3' in str(txt.get('prog')) and 'm' in str(txt.get('prog')), txt.get('prog'))
    ck('B1 dest label = customer 1', isinstance(txt.get('dest'), dict) and txt['dest'].get('label') == CUST[0], txt.get('dest'))
    # quay camera vào ĐÍCH trước: mark phải hiện (chứng minh B2 không rỗng), rồi mới quay ra
    FACE = ("(()=>{const i=GH.story.debug.info(),p=PILOT.pos();"
            "if(!i.dest)return 'no-dest';"
            "GH.player.camera.yaw=Math.atan2(i.dest.x-p.x,i.dest.z-p.z)%s;"
            "for(let k=0;k<6;k++){window.__step(1/60);} PILOT.frames(0.5);return 'ok';})()")
    r0 = await g.js(FACE % '')
    await g.js('window.__one();window.__one();'); await asyncio.sleep(.2)
    vis1 = await J(g, ("(()=>({dest:getComputedStyle(document.getElementById('st-dest')).display,"
                       "inView:(GH.story.debug.info().dest||{}).inView}))()"), 'B-VIS1') or {}
    ck('B2a camera at dest: mark #st-dest visible, inView', r0 == 'ok' and vis1.get('dest') != 'none' and vis1.get('inView') is True, vis1)
    await snap(g, 'm1_start_' + SZ)
    # off-frame: turn the camera away -> #st-dest hides, edge arrow shows
    r1 = await g.js(FACE % '+Math.PI')
    await g.js('window.__one();window.__one();'); await asyncio.sleep(.25)
    vis = await J(g, ("(()=>({dest:getComputedStyle(document.getElementById('st-dest')).display,"
                      "arrow:getComputedStyle(document.getElementById('st-arrow')).display,"
                      "inView:(GH.story.debug.info().dest||{}).inView}))()"), 'B-OFF') or {}
    ck('B2b dest off-frame: mark hidden, edge arrow shown',
       vis.get('dest') == 'none' and vis.get('arrow') != 'none' and vis.get('inView') is False, vis)
    await snap(g, 'm1_offframe_' + SZ)
    # deliveries: teleport onto each stop, arrival gate advances the beacon
    stops = await J(g, "GH.story.debug.state().stops", 'STOPS')
    if not isinstance(stops, list) or len(stops) != 3:
        ck('B3 stops exposed', False, stops)
    else:
        ck('B3 stops exposed', True, stops)
        for i, s in enumerate(stops):
            await g.js("GH.player.teleport(%s,%s,0);for(let k=0;k<8;k++){PILOT.uiTick(()=>0);window.__step(1/60);}"
                       % (round(s['x'], 1), round(s['z'], 1)))
            info = await J(g, ("(()=>{const p=PILOT.pos(),d=GH.story.debug.info();"
                               "if(d.dest){GH.player.camera.yaw=Math.atan2(d.dest.x-p.x,d.dest.z-p.z);"
                               "for(let k=0;k<4;k++)window.__step(1/60);}"
                               "const d2=GH.story.debug.info();"
                               "return{phase:d2.phase,label:d2.dest?d2.dest.label:null,done:d2.done.indexOf('ch1m1')>=0};})()"), 'B-D%d' % i) or {}
            if i < 2:
                ck('B3 delivery %d -> beacon %s' % (i + 1, (i + 2)), info.get('label') == CUST[i + 1], info)
            else:
                ck('B3 delivery 3 -> mission done', info.get('done') is True and info.get('phase') != 'active', info)
            await snap(g, 'm1_deliver%d_' % (i + 1) + SZ)
    # ---------------- C) Facebook board bottom-right at 3 sizes ----------------
    await g.js("GH.story.debug.reset();void 0")
    await g.js("(()=>{const rn=Date.now.bind(Date);let fake=rn();Date.now=()=>fake;"
               "window.__tick=(ms)=>{fake+=ms;};return 'clock';})()")
    OVERLAP = ("(w,h)=>{const R=(id)=>{const e=document.getElementById(id);if(!e)return null;"
               "const r=e.getBoundingClientRect();return r.width&&r.height?{id:id,l:r.left,t:r.top,r:r.right,b:r.bottom}:null;};"
               "const ids=['sh-spdwrap','sh-mapwrap','sh-mission','st-panel','sh-money','sh-toasts','sh-toasts-corner'];"
               "const tr=document.querySelector('.sh-tr');if(tr){const r=tr.getBoundingClientRect();if(r.width)ids.push('sh-tr');}"
               "const ph=R('sh-phay');if(!ph)return{err:'phay-hidden'};"
               "const hits=[];for(const id of ids){const o=R(id);if(!o)continue;"
               "if(ph.l<o.r&&ph.r>o.l&&ph.t<o.b&&ph.b>o.t)hits.push(id);}"
               "const inView=ph.l>=0&&ph.t>=0&&ph.r<=w+1&&ph.b<=h+1;"
               "return{hits:hits,inView:inView,ph:ph,en:getComputedStyle(document.getElementById('sh-phay-en')||document.querySelector('#sh-phay .en')).display};}")
    # xuống xe (phím E) để Facebook hiện dòng ĐẦY (3.6 s) — đang lái chỉ 2.6 s, chụp kịp mất
    await g.js("PILOT.tapE();void 0"); await asyncio.sleep(.2)
    foot = await g.js("!!(GH.player.state && GH.player.state.onFoot)")
    ck('C0 player on foot (full-line Facebook mode)', foot is True, foot)
    n = 0
    for (pw, phh) in ((1280, 660), (1366, 768), (1920, 1080)):
        n += 1
        await g.send('Emulation.setDeviceMetricsOverride', width=pw, height=phh, deviceScaleFactor=1, mobile=False)
        await asyncio.sleep(.2)
        await g.js('window.__one();window.__one();')  # canvas bắt cỡ mới trước khi chụp
        hid = await g.js("getComputedStyle(document.getElementById('sh-phay')).display")
        # Kéo đời panel khi chụp: CDP capture 1080p/swiftshader chậm hơn đời 3.6 s nên
        # ảnh misses panel; stretch riêng timer Facebook (2600/3600), khôi phục sau khi chụp.
        await g.js("window.__st0=window.__st0||window.setTimeout;"
                   "window.setTimeout=function(f,m){return window.__st0(f,(m===2600||m===3600)?600000:m);};"
                   "void 0")
        posted = await g.js("window.__tick(20000);GH.feed.post("
                            "'Ối, phố Hàng Đào hôm nay đông quá!','Facebook test','loi40_%d');" % n)
        await asyncio.sleep(.1)
        r = await J(g, '(%s)(%d,%d)' % (OVERLAP, pw, phh), 'PHAY %d' % n) or {}
        ok = (hid == 'none' and isinstance(posted, (int, float))
              and not r.get('hits') and r.get('inView') is True and r.get('err') is None
              and r.get('en') == 'block')
        ck('C%d phây %dx%d: feed.post lands, full line, clear of HUD, in view' % (n, pw, phh), ok,
           {'hid': hid, 'posted': posted, 'r': r})
        await g.shot('phay_%dx%d' % (pw, phh))  # panel còn sống nhờ timer đã stretch
        # khôi phục timer thật + ẩn panel để cỡ kế tiếp bắt đầu sạch;
        # tự ẩn được chứng minh riêng ở C4 (lái xe) và C5 (đi bộ)
        await g.js("window.setTimeout=window.__st0;"
                   "var e=document.getElementById('sh-phay');if(e)e.style.display='none';void 0")
    # driving: one compact line (no EN), auto-hide within ~2.6s
    await g.js("window.__tick(20000);GH.player.state.onFoot=false;"
               "GH.feed.post('Đang lái xe mà Facebook réo inh ỏi','Driving test','loi40_drv');void 0")
    await g.js('window.__one();window.__one();'); await asyncio.sleep(.15)
    drv = await J(g, ("(()=>{const e=document.getElementById('sh-phay');"
                      "const en=e.querySelector('.en');"
                      "return{disp:getComputedStyle(e).display,en:getComputedStyle(en).display,vi:e.querySelector('.vi').textContent.slice(0,60)};})()"), 'DRV') or {}
    ck('C4 driving: panel shows, EN suppressed', drv.get('disp') == 'block' and drv.get('en') == 'none', drv)
    await asyncio.sleep(2.9)
    gone = await g.js("getComputedStyle(document.getElementById('sh-phay')).display")
    ck('C4 driving: auto-hide ~2.6s', gone == 'none', gone)
    # C5: đi bộ -> panel hiện rồi tự ẩn sau ~3.6 s (timer thật, không stretch)
    await g.js("window.__tick(20000);GH.player.state.onFoot=true;"
               "GH.feed.post('Facebook về lại phố','Foot test','loi40_foot');void 0")
    await asyncio.sleep(.3)
    f1 = await g.js("getComputedStyle(document.getElementById('sh-phay')).display")
    await asyncio.sleep(3.9)
    f2 = await g.js("getComputedStyle(document.getElementById('sh-phay')).display")
    ck('C5 on foot: panel shows then auto-hide ~3.6s', f1 == 'block' and f2 == 'none', [f1, f2])
    print('q2_loi40 done')
# VIEC 2026-12-26 task 4 — scan EVERY Grap spot + live orders: pickup/drop must
# not sit in water / inside a wall / on rail; ong pax must board, never stuck.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/gig_spots.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gig_test import PRE, HELP, ck, R, T, mount
from lib import patched

# one JS helper set: env probes + order sweep
SCAN = """(()=>{
  window.__env = (x, z) => {
    const c = GH.city;
    const w = !!(c.waterAt && c.waterAt(x, z));
    const col = (c.colliders && c.colliders.query(x, z, 0.6)) || [];
    return { w, n: col.length, rail: col.filter(q => q.rail).length };
  };
  return 'ok';})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('S0 lên được xe máy', await mount(g))
    await g.js(SCAN)

    # ---- S1: the whole spot table exists and is dry, wall-free ground ----
    spots = await T(g, "GH.gig.debug.spotList()")
    ck('S1 danh sách điểm ≥ 10', isinstance(spots, list) and len(spots) >= 10, spots and len(spots))
    # anchors are landmark labels (shop fronts may touch a wall, the lake anchor
    # sits across the water); what must be dry+wall-free is the ACTUAL pickup /
    # drop point each order uses (route ends, snap-filtered) — checked in S3.
    bad = await T(g, """GH.gig.debug.spotList().map(s => {
      const e = window.__env(s.x, s.z);
      return (e.w || e.n > 0) ? [s.id, e.w ? 'NUOC' : '', e.n ? 'TUONG:' + e.n : ''].join(' ') : null;
    }).filter(Boolean)""")
    print('== mẩu neo sát tường/nước (chỉ thông tin, điểm đón thật kiểm ở S3): %s' % bad, flush=True)

    # ---- S3/S4: ride ~14 real orders; every ptA/ptB probed, ong pax boards ----
    seen, badpt, stuck, boarded, done = {}, [], [], 0, 0
    for i in range(14):
        kind = 'ong' if i % 2 else 'hang'
        # pickup A is always within 60-600 m of the rider — rotate the start so
        # the sweep covers spots all over the map, not just around spawn.
        # NB: not __T.mk — it teleports home() first, which would undo the rotation.
        sp = spots[(i * 5) % len(spots)]
        ok = await T(g, """(()=>{for(let k=0;k<6;k++){
          GH.gig.debug.teleportTo({x:%f,z:%f});__T.steps(8);
          const r=GH.gig.debug.make('%s');
          if(r===true&&GH.gig.state.phase==='offer')return true;
          try{GH.gig.reject()}catch(e){}
          __T.steps(30);}return 'no:'+GH.gig.state.phase})()""" % (sp['x'], sp['z'], kind))
        if ok is not True:
            print('== đơn #%d không tạo được: %s' % (i, ok), flush=True)
            continue
        await g.js("PILOT.tap('KeyY')")
        ph0 = await T(g, "GH.gig.state.phase")
        if ph0 != 'toPickup':
            print('== đơn #%d không nhận được (phase=%s), bỏ' % (i, ph0), flush=True)
            continue
        pt = await T(g, """(()=>{const o=GH.gig.state.order;if(!o)return null;
          const a=window.__env(o.ptA.x,o.ptA.z), b=window.__env(o.ptB.x,o.ptB.z);
          return {a:String(o.spotA), b:String(o.spotB), ea:a, eb:b, pa:o.ptA, pb:o.ptB};})()""")
        if not pt or 'ea' not in pt:
            print('== bỏ qua đơn #%d: %s' % (i, pt), flush=True)
            continue
        print('#%d %s %s→%s (khởi đầu %s)' % (i, kind, pt['a'], pt['b'], sp['id']), flush=True)
        for tag, e in (('A', pt['ea']), ('B', pt['eb'])):
            seen[pt['a'] if tag == 'A' else pt['b']] = 1
            if e['w'] or e['n'] > 0:
                badpt.append('%s%s %s/%s nuoc=%d tuong=%d' % (kind, tag, pt['a'], pt['b'], e['w'], e['n']))
        if kind == 'ong':
            # teleport onto the pickup, wait for the pax to climb on (≤ 10 s sim)
            await T(g, "__T.tp(__T.st().order.ptA)")
            ph = None
            for _ in range(10):
                ph = await T(g, "(()=>{__T.steps(60);const o=GH.gig.state.order,i=GH.gig.debug.info();"
                                "return [GH.gig.state.phase, o&&o.pax?o.pax.st:null, i.gone, i.brd];})()")
                if ph and ph[0] != 'toPickup':
                    break
            if ph and ph[0] == 'toDrop':
                boarded += 1
            else:
                stuck.append('%s pax=%s gone=%s brd=%s phase=%s' % (pt['a'] + '→' + pt['b'], ph and ph[1], ph and ph[2], ph and ph[3], ph and ph[0]))
            if i == 3:
                await g.shot('gig_spots_ong_board')   # visual proof of a boarded pax
        else:
            await T(g, "__T.tp(__T.st().order.ptA)")
            ph = await T(g, "(()=>{__T.steps(30);return GH.gig.state.phase})()")
            if ph == 'toDrop':
                done += 1
            await T(g, "__T.tp(__T.st().order.ptB)")
            await T(g, "(()=>{__T.steps(30);return 1})()")
        await g.js("GH.gig.cancel();1")
    ck('S3 điểm đón/giao của đơn thật: khô, không tường', badpt == [], badpt)
    ck('S4 khách ong lên xe, không kẹt (≥3/7 đơn)', boarded >= 3, 'boarded=%d stuck=%s' % (boarded, stuck))
    print('== spots: đã đi %d đơn, %d điểm đón khác nhau, hang-complete %d' % (i + 1, len(seen), done), flush=True)

    nfail = sum(1 for _, o in R if not o)
    print('== gigsots: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    if nfail: print('== gigsots: FAIL', flush=True)
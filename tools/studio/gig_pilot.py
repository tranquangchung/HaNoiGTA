# VIEC code43 — PILOT tự chạy đơn giao hàng + xe ôm hết hành trình thật
# (lái tới điểm đón, chờ khách lên, lái tới điểm giao). Kèm số liệu tiền/phút
# cho bảng trong BAO_CAO. Mỗi đơn thử lại tối đa 2 lần (đơn có thể bị sự kiện
# đường phố/HUD khác chen). Chạy:
# OUT=../anh GIG_KINDS=hang,hang,hang timeout 90 python3 -u tools/studio/play.py tools/studio/gig_pilot.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck, R, mount

CLR = ("if(n%30===0&&GH.story.busy()){(window.__talks=window.__talks||[]).push(((GH.story.debug.info().lastTalk||[])[0]||{}).vi);for(let q=0;q<12&&GH.story.busy();q++){PILOT.tap('Enter');PILOT.frames(.5)}}")   # a street talk pops: Enter, like a player

def leg(cap, maxv, stopR, pt):
    # drive to pt: fast phase, then a slow approach that stops AT the point
    # (pax boards only a stopped bike; relAll so no key is held afterwards)
    # returns [remaining d, steps]
    return ("(()=>{const t=%s;let n=0;const d=()=>{const p=PILOT.pos();return Math.hypot(p.x-t.x,p.z-t.z)};"
            "while(n<%d){PILOT.drive(t,%d,%d);window.__step(1/60);n++;@CLR@if(n>90&&d()<%d)break;}"
            "let m=0;const c2=Math.max(900,(%d-n)>>2);"
            "while(m<c2){PILOT.drive(t,6,1);window.__step(1/60);m++;if(m>60&&d()<1.5)break;}"
            "PILOT.relAll();for(let i=0;i<150;i++)window.__step(1/60);"
            "return [Math.round(d()),n+m]})()"
            % (json.dumps(pt), cap, maxv, stopR, stopR + 2, cap))

def dock(ptA):
    # ong: khách chỉ lên khi xe ĐÃ DỪNG gần điểm đón (<8 m, tốc độ ≤3).
    # leg() kết thúc bằng relAll + trôi 150 frame → xe có thể ra xa 8 m và
    # khách bỏ về. Vòng này tiếp tục lái chậm tới khi tốc độ ~0 thì nhả tay,
    # lặp lại tới hết frames hoặc tới khi phase rời toPickup.
    return ("(()=>{const t=%s;let n=0;let d=99;"
            "while(n<1200&&GH.gig.state.phase==='toPickup'){"
            "const p=PILOT.pos();d=Math.hypot(p.x-t.x,p.z-t.z);"
            "if(d<5&&p.s<1.2)PILOT.relAll();else PILOT.drive(t,d<8?3:6,d<3?0.5:1.5);"
            "window.__step(1/60);n++;}"
            "return [GH.gig.state.phase,Math.round(d),n]})()" % json.dumps(ptA))

async def one(g, kind, rows, avoid):
    """Chạy 1 đơn hết hành trình; trả True nếu xong + tiền vào."""
    await g.js("(()=>{const ph=GH.gig.state.phase;if(ph==='toPickup'||ph==='toDrop')GH.gig.cancel();return 1})()")
    av = json.dumps(avoid) if avoid else "null"
    await g.js("(()=>{let n=0;"+CLR+"return 1})()")
    if not await T(g, "__T.mk('%s',%s)" % (kind, av)):
        print('  [%s] mk fail: %s' % (kind, await T(g, "window.__mkErr")), flush=True)
        return False
    await g.js("PILOT.tap('KeyY')")
    st = await T(g, "__T.st()")
    o = st and st['order']
    if not o:
        print('  [%s] không nhận được đơn (phase=%s)' % (kind, st and st['phase']), flush=True)
        print('     thoại:', await T(g,'window.__talks'), 'vì:', await T(g, "(()=>{const p=GH.player.state,v=p.vehicle;return {stars:(GH.police&&GH.police.stars)||0,busy:GH.story.busy(),mis:!!GH.missions.active,paused:GH.state?GH.state.paused:null,dead:!!p.dead,veh:v&&v.type,hp:p.health,pos:[Math.round(p.x),Math.round(p.z)],dbg:GH.gig.debug.info(),toast:window.__T.toasts().slice(-3)}})()"), flush=True)
        return False
    m0 = await T(g, "GH.gig.stats().money")   # chỉ tính tiền đơn Grap
    r1 = await g.js(leg(5400, 12, 5, o['ptA']).replace('@CLR@', CLR))
    if kind == 'ong':
        rk = await g.js(dock(o['ptA']))       # [phase, còn d, frames] — giữ r1=[d,steps]
        r1 = [r1[0], r1[1] + rk[2]]
    st = await T(g, "__T.st()")
    if not st or st['phase'] != 'toDrop':
        dg = await T(g, "(()=>{const p=PILOT.pos(),o=GH.gig.state.order,i=GH.gig.debug.info();"
                        "if(!o)return ['no-order','phase='+i.phase,"
                        "'mis='+!!(GH.missions&&GH.missions.active),"
                        "'sbusy='+!!(GH.story&&GH.story.busy&&GH.story.busy()),"
                        "'sact='+!!(GH.story&&GH.story.isActive&&GH.story.isActive()),"
                        "'stars='+((GH.police&&GH.police.stars)||0),"
                        "'dead='+!!(GH.player.state&&GH.player.state.dead),"
                        "'paused='+!!(GH.game&&GH.game.state&&GH.game.state.paused),"
                        "'cancels='+GH.gig.stats().cancels,"
                        "'tt='+window.__T.toasts().slice(-2).join('|')];"
                        "return [Math.round(Math.hypot(p.x-o.ptA.x,p.z-o.ptA.z)),Math.round(p.s*10)/10,"
                        "o.pax,i.gone,i.brd,i.tw,i.vw,Math.round(i.vs*10)/10]})()")
        print('  [%s] đón xong phase=%s pax=%s (d,s,paxSt,gone,brd,tw,vw,spd)=%s' % (kind, st and st['phase'], st and st['order'] and st['order']['pax'], dg), flush=True)
        return False
    o2 = st['order']
    if not o2:
        print('  [%s] mất đơn sau khi đón' % kind, flush=True)
        return False
    r2 = [0, 0]
    for _ in range(2):                          # vài điểm xa khó tới lại lần 2
        rr = await g.js(leg(5400, 12, 4, o2['ptB']).replace('@CLR@', CLR))
        r2 = [r2[0] + rr[0], r2[1] + rr[1]]
        await g.js("(()=>{let n=0;while(n<600&&GH.gig.state.phase!=='idle'){window.__step(1/60);n++;"+CLR+"}return 1})()")
        st = await T(g, "__T.st()")
        if st and st['phase'] == 'idle':
            break
    m1 = await T(g, "GH.gig.stats().money")
    mins = (r1[1] + r2[1]) / 3600.0
    sid = '%s→%s' % (o['spotA'], o2['spotB'])   # state.order.spotA/B đã là id; phối hợp 12 điểm khác nhau
    rows.append((kind, sid, o['lenP'], o2['lenD'], m1 - m0, round(mins, 2), (m1 - m0) / max(mins, 1e-6)))
    print('  %-4s %-22s đón %4dm giao %4dm  +%6d₫  %5.2f ph  %6.0f₫/ph' % rows[-1], flush=True)
    return st['phase'] == 'idle' and m1 > m0

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")   # first-Grap lesson would hold the story busy
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('P0 lên được xe máy', await mount(g))
    rows = []
    kinds = (os.environ.get('GIG_KINDS') or 'hang,hang,hang,ong,ong,ong').split(',')
    avoid = [s for s in (os.environ.get('GIG_AVOID') or '').split(',') if s]
    for kind in kinds:
        ok = False
        for _ in range(3):                      # thử lại: sự kiện đường phố có thể chen
            if await one(g, kind, rows, avoid):
                ok = True
                break
        ck('P-%s chạy hết hành trình, tiền vào' % kind, ok)
    if rows:
        av = sum(r[6] for r in rows) / len(rows)
        print('== pilot: trung bình %.0f₫/phút lái (mốc: 40.000–70.000)' % av, flush=True)
    nfail = sum(1 for _, o in R if not o)
    print('== gigpilot: %d/%d PASS' % (len(R) - nfail, len(R)), flush=True)
    print('thoại đã gặp:', await T(g,'window.__talks'), flush=True)
    if nfail: print('== gigpilot: FAIL', flush=True)
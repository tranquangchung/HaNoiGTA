# VIEC 2026-12-26 task 4 — Grap UI at one screen size (env SIZE=1280,660 etc):
# offer box + ride bubble must not cover any other HUD text; an active story
# mission and a live Grap order must never show at the same time (gig.js:563/577).
# Chạy: SIZE=1280,660 OUT=../anh timeout 90 python3 -u tools/studio/play.py tools/studio/gig_ui.py
import sys, os, asyncio, json, itertools
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gig_test import PRE, HELP, ck, R, T, mount
from lib import patched

RECTS = """(()=>{
  const ids=['grapOffer','grapBubble','st-dlg','st-panel','st-prompt','st-dest',
    'sh-money','sh-clock','sh-heat','sh-health','sh-stamina','sh-race','sh-mission',
    'sh-mapwrap','sh-spdwrap','sh-toasts','sh-toasts-corner','sh-rcard'];
  const out={};
  for(const id of ids){const el=document.getElementById(id);if(!el)continue;
    const cs=getComputedStyle(el);
    if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)continue;
    const r=el.getBoundingClientRect();
    if(r.width<2||r.height<2)continue;
    out[id]=[Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)];}
  return out;})()"""

def overlaps(rects):
    bad = []
    for a, b in itertools.combinations(rects, 2):
        A, B = rects[a], rects[b]
        w = min(A[2], B[2]) - max(A[0], B[0]); h = min(A[3], B[3]) - max(A[1], B[1])
        if w > 4 and h > 4:
            bad.append('%s×%s %dx%d' % (a, b, w, h))
    return bad

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("localStorage.setItem('hn_c46_gaptut','1');1")
    await g.js("(()=>{__T.steps(60);return 1})()")
    ck('U0 lên được xe máy', await mount(g))
    tag = str(await g.js("innerWidth+'x'+innerHeight"))

    # ---- U1: hộp offer hiện — không đè chữ nào ----
    ok = False
    for _ in range(4):
        if await T(g, "__T.mk('hang')") and await T(g, "GH.gig.state.phase") == 'offer':
            ok = True; break
        await g.js("(()=>{try{GH.gig.reject()}catch(e){}return 1})()")
    ck('U1a tạo được offer', ok)
    rects = await T(g, RECTS) or {}
    bad = overlaps(rects)
    ck('U1b offer không đè HUD khác', 'grapOffer' in rects and bad == [], (list(rects), bad))
    await g.shot('gig_offer_' + tag)

    # ---- U2: bóng nói khi chạy đơn — không đè chữ nào ----
    await g.js("PILOT.tap('KeyY')")
    await T(g, "__T.tp(__T.st().order.ptA)")     # tới điểm đón -> bubble người gửi
    await g.js("(()=>{__T.steps(20);return 1})()")
    bb = await T(g, "__T.bubble()")
    rects = await T(g, RECTS) or {}
    bad = overlaps(rects)
    ck('U2a bubble hiện khi đón hàng', bb is not None, bb)
    ck('U2b bubble không đè HUD khác', bad == [], (list(rects), bad))
    await g.shot('gig_bubble_' + tag)
    await g.js("GH.gig.cancel();1")

    # ---- U3: nhiệm vụ cốt truyện và đơn Grap không cùng lúc ----
    # a) đơn đang chạy + bắt đầu mission -> đơn bị hủy, chỉ còn UI mission
    ok = False
    for _ in range(4):
        if await T(g, "__T.mk('hang')") and await T(g, "GH.gig.state.phase") == 'offer':
            ok = True; break
    if ok:
        await g.js("PILOT.tap('KeyY')")
        st = await T(g, "(()=>{GH.story.debug.start();__T.steps(30);"
                      "return [GH.gig.state.phase, !!document.getElementById('st-panel')&&getComputedStyle(document.getElementById('st-panel')).display]})()")
        ck('U3a mission bắt đầu -> đơn Grap hủy, không còn offer', st and st[0] == 'idle', st)
        # b) đang trong mission -> offer mới bị nuốt (gig.js:563)
        st = await T(g, "(()=>{const r=GH.gig.debug.make('hang');__T.steps(30);"
                      "return [r, GH.gig.state.phase, getComputedStyle(document.getElementById('grapOffer')).display]})()")
        ck('U3b offer mới bị nuốt khi đang làm mission', st and st[1] == 'idle' and st[2] == 'none', st)
        rects = await T(g, RECTS) or {}
        bad = overlaps(rects)
        ck('U3c UI mission không đè chữ khác', bad == [], (list(rects), bad))
        await g.shot('gig_story_' + tag)

    nfail = sum(1 for _, o in R if not o)
    print('== gui: %s %d/%d PASS' % (tag, len(R) - nfail, len(R)), flush=True)
    if nfail: print('== gui: FAIL', flush=True)
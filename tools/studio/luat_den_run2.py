"""luat_den_run2.py - VIEC code157 muc 3: R6-R9 (creep/stop, once-per-crossing, on foot, amber).
Run: OUT=... timeout 90 python3 -u tools/studio/play.py tools/studio/luat_den_run2.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
from luat_den_run import SETUP

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js(SETUP)
    f = await T(g, "drive({want:'red',speed:2,stopAt:8.5})")
    print('R6', f)
    ck('3f Bò qua vạch rồi dừng / chậm hơn 8 km/h: KHÔNG tính', f.get('dRun') == 0 and f.get('crossed'), f)
    r = await T(g, "drive({want:'red',reverse:true})")
    print('R7', r)
    ck('3g Một lần qua nút = tối đa 1 vi phạm (lùi về rồi qua lại vẫn chỉ 1)', r.get('dRun') == 1 and r.get('crossed'), r)
    w = await T(g, "drive({want:'red',onFoot:true})")
    print('R8', w)
    ck('3h Đi bộ / qua nút khi đỏ: KHÔNG tính', w.get('dRun') == 0 and w.get('crossed'), w)
    m = await T(g, "drive({want:'amber',startDist:14})")
    print('R9', m)
    ck('3i Vượt khi VÀNG: không phạt', m.get('dRun') == 0 and m.get('crossed') and m.get('crossSt') == 'amber' and not m.get('hit'), m)
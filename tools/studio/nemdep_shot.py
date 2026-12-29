"""nemdep_shot.py — ảnh cho anh/tong.jpg VÒNG 2: 6 khung 1280x800 + 1 khung 900x560.

Chuỗi deterministic (boot dừng ngay sau khi mount, chưa có lượt nào của Minh):
  nd_1_aim    lượt Minh đầu tiên, chưa giữ Space: chỉ dẫn + gió + tim + chấm quỹ đạo
  nd_2_power  giữ Space tới ~sol.power: thanh lực lớn cạnh Minh
  nd_3_minhfly dép lào của Minh đang bay giữa sân (xoay + vệt mờ)
  nd_4_throw  lượt dân làng (vòng sau), dép tổ ong bay ~1,0 s (có thể kèm cue cúi)
  nd_5_tray   twist: còn 2 dân, trưởng làng giơ mâm đồng
  nd_6_win    thắng (nemwin)
  nd_7_900x560 khung nhỏ 900x560 ở lượt Minh kế tiếp
Render thật chỉ bật trong __snapRender rồi tắt ngay (__renderOff).

Chạy:  OUT=<dir> timeout 90 python3 -u tools/studio/play.py tools/studio/nemdep_shot.py
Rồi:   python3 tools/studio/make_tong_nd.py <OUT> <code164>/anh/tong.jpg
"""
import asyncio, os, sys
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
import nemdep_test as NT

SHOTS = []

async def snap(g, name):
    await g.js("window.__snapRender()")
    await asyncio.sleep(0.8)
    await g.shot(name)
    await g.js("window.__renderOff()")
    SHOTS.append(name)
    print('SHOT ' + name, flush=True)

async def adv(g, expr, chunk=0.1, tries=900):
    """Nhảy theo lượt đến khi expr (biến c=st, G) đúng; hết tries thì bỏ cuộc."""
    for _ in range(tries):
        r = await g.js("(function(){var c=window.NDH.st();if(!c)return 'null';"
                       "var G=c.nd&&c.nd.G;if(!G)return 'phase:'+c.phase;"
                       "return (" + expr + ")===true;})()")
        if r is True: return True
        if isinstance(r, str):
            print('  adv stop:', r, flush=True); return False
        await g.js("window.NDH.play(%g,false)" % chunk)
    return False

# Giữ Space, chỉnh góc về nghiệm solveThrow rồi tích lực tới min(sol.power, .95).
POWER_JS = """(function(){var s=window.NDH.st(),G=s.nd.G,mod=s.nd.mod;
  var tgt=Infinity; for (const v of G.vill) if(!v.down&&v.s<tgt) tgt=v.s;
  var sol=mod.solveThrow(G, tgt===Infinity?6.4:tgt)||{angle:0.96,power:0.8};
  PILOT.hold('ArrowUp',0); PILOT.hold('ArrowDown',0);
  G.angle=sol.angle;
  PILOT.hold('Space',1);
  var want=Math.min(sol.power,0.95);
  for(var i=0;i<220;i++){__step(1/60); if(G.power>=want) break;}
  return G.phase+' p='+G.power.toFixed(2)+' want='+want.toFixed(2);})()"""

async def run(g):
    if not await NT.boot(g): sys.exit(1)
    # 1) lượt Minh đầu tiên, chưa nạp lực
    if not await adv(g, "G.phase==='minhAim'"): print('MISS minhAim1', flush=True)
    await snap(g, 'nd_1_aim')
    # 2) giữ Space: thanh lực + chấm quỹ đạo + mũi tên gió
    print('  power:', await g.js(POWER_JS), flush=True)
    await snap(g, 'nd_2_power')
    # 3) thả Space → dép Minh bay giữa sân
    await g.js("PILOT.hold('Space',0)")
    r = await g.js("""(function(){var G=window.NDH.st().nd.G;
      for(var i=0;i<300;i++){__step(1/60);var p=G.proj;
      if(!p||p.s>=1.2)break;}
      return G.phase+' s='+(G.proj?G.proj.s.toFixed(2):'-');})()""")
    print('  fly:', r, flush=True)
    await snap(g, 'nd_3_minhfly')
    # 4) lượt dân làng kế tiếp: chụp khi dép bay được ~1,0 s
    if not await adv(g, "G.phase==='villFly'"): print('MISS villFly', flush=True)
    await g.js("for(let i=0;i<60;i++)__step(1/60)")
    await snap(g, 'nd_4_throw')
    # 5) twist: còn 2 dân → trưởng làng giơ mâm đồng (chờ mâm nâng xong)
    if not await adv(g, "G.down===2"): print('MISS down2', flush=True)
    await g.js("for(let i=0;i<36;i++)__step(1/60)")
    await snap(g, 'nd_5_tray')
    # 6) khung 900x560 ở lượt Minh kế tiếp (HUD không che người/bảng mục tiêu)
    await g.send('Emulation.setDeviceMetricsOverride', width=900, height=560, deviceScaleFactor=1, mobile=False)
    if not await adv(g, "G.phase==='minhAim'", chunk=0.1): print('MISS minhAim2', flush=True)
    await asyncio.sleep(0.4)
    await snap(g, 'nd_7_900x560')
    await g.send('Emulation.setDeviceMetricsOverride', width=1280, height=800, deviceScaleFactor=1, mobile=False)
    # 7) thắng: sạp mở, dân làng cười, trưởng làng giao nhận
    # thắng: chạy từng frame tới đúng lúc story đặt phase 'nemwin' (trước hộp thoại chạy hết)
    r = await g.js("""(function(){for(var i=0;i<6000;i++){var c=window.NDH.st();
      if(!c)return 'gone';
      if(c.phase==='nemwin')return 'win@'+i;
      window.NDH.play(1/60,false);} return 'timeout';})()""")
    print('  win:', r, flush=True)
    await asyncio.sleep(0.4)
    await snap(g, 'nd_6_win')
    print('SHOTS ' + ','.join(SHOTS), flush=True)
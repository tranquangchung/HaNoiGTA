"""nemdep_gpu.py — đo số draw calls của MỘT khung hình thật: lúc minigame NÉM DÉP
đang mount so với ngay sau khi dọn xong (cùng vị trí, cùng pipeline render).
Yêu cầu CHUNG_TRO: thêm ≤ 25 draw calls.

Chạy:  env OUT=<dir> timeout 200 python3 tools/studio/play.py tools/studio/nemdep_gpu.py
Cách đo: hook 4 lệnh draw của WebGL (kiểu HOOK của gpucost.py, rút gọn), mỗi lần
đếm = reset 0 → __snapRender() (một khung thật, camera hiện tại) → đọc số.
"""
import asyncio, os, sys
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
import nemdep_test as NT

HOOK = r"""(()=>{const gl=GH.renderer.getContext();window.__DC={n:0};
for(const nm of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
  const o=gl[nm].bind(gl);gl[nm]=function(...x){window.__DC.n++;return o(...x)}}})()"""

async def calls(g):
    await g.js("window.__DC.n=0")
    await g.js("window.__snapRender()")
    await asyncio.sleep(0.8)
    return await g.js("window.__DC.n")

async def run(g):
    if not await NT.boot(g): sys.exit(1)   # boot đổi trang → hook phải gắn sau
    await g.js(HOOK)
    n_obj = await g.js("""(()=>{const h=window.__cur().st.nd.handle;let n=0,pts=0;
      h.root.traverse(o=>{if(!o.visible)return;if(o.isPoints)pts++;else if(o.isMesh||o.isLine||o.isSprite)n++});
      return JSON.stringify({mesh:n,points:pts});})()""")
    m = await calls(g)
    # dọn xong: giveUp → cleanupMission → endDog → nemdep.dispose, cùng vị trí
    await g.js("GH.story.giveUp(); window.NDH.tick(60)")
    b = await calls(g)
    print('DRAW mounted=%s after=%s delta=%s addon-objects=%s' % (m, b, m - b, n_obj), flush=True)
    ok = (m - b) <= 25
    print('GPUCOST %s (delta %d, yêu cầu <= 25)' % ('PASS' if ok else 'FAIL', m - b), flush=True)
    if not ok: sys.exit(1)
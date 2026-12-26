# VIEC code51 #13: ảnh bệnh viện + nhà nghỉ — ngang tầm mắt, ngày/đêm,
# đồ hoạ low/high, đứng 15 m và 40 m. Ghép toàn bộ vào anh/tong.jpg.
# Chạy: OUT=../anh timeout 90 python3 -u tools/studio/shots51.py
import sys, os, asyncio, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"

HELP = """(()=>{
  window.__T={
    steps(sec){const n=Math.round(sec*60);for(let i=0;i<n;i++)__step(1/60)},
    tp(x,z){const s=GH.player.state;for(let k=0;k<6;k++){GH.player.teleport(x,z,s.heading||0);this.steps(.25);
      if(Math.hypot(s.x-x,s.z-z)<2)return}
      console.log('TP_FAIL',x,z,Math.round(s.x),Math.round(s.z))},
    look(tx,tz){const s=GH.player.state;GH.player.camera.yaw=Math.atan2(tx-s.x,tz-s.z)},
  };
  return 'ok';})()"""

async def js(g, expr):
    v = await g.js(expr)
    return json.loads(v) if isinstance(v, str) else v

GRID = [  # (nhãn, toạ độ đứng, điểm nhìn, giờ, chất lượng)
    ('hosp_day_low_15',  'h', 15, 10, 'low'),
    ('hosp_day_low_40',  'h', 40, 10, 'low'),
    ('hosp_day_high_15', 'h', 15, 10, 'high'),
    ('hosp_day_high_40', 'h', 40, 10, 'high'),
    ('hosp_night_low_15',  'h', 15, 22, 'low'),
    ('hosp_night_low_40',  'h', 40, 22, 'low'),
    ('hosp_night_high_15', 'h', 15, 22, 'high'),
    ('hosp_night_high_40', 'h', 40, 22, 'high'),
    ('inn_day_low_15',  'i', 15, 10, 'low'),
    ('inn_day_low_40',  'i', 40, 10, 'low'),
    ('inn_day_high_15', 'i', 15, 10, 'high'),
    ('inn_day_high_40', 'i', 40, 10, 'high'),
    ('inn_night_low_15',  'i', 15, 22, 'low'),
    ('inn_night_low_40',  'i', 40, 22, 'low'),
    ('inn_night_high_15', 'i', 15, 22, 'high'),
    ('inn_night_high_40', 'i', 40, 22, 'high'),
]
ALLN = [r[0] for r in GRID]          # tên đủ 16 ảnh, dùng khi ghép
_part = os.environ.get('PART')       # PART=a/b: chạy 8 ảnh/lần cho kịp 90 s
if _part: GRID = [r for i, r in enumerate(GRID) if (i < 8) == (_part == 'a')]

async def shot(g, name, tgt, d, hour, q):
    await js(g, "(()=>{const t=%s,l=GH.addons.find(a=>a.id==='life'),lf=l.debug;"
                "const p=GH.addons.find(a=>a.id==='perf');if(p)p.setQuality('%s');"
                "lf.setHour(%s);const s=GH.player.state;if(s.vehicle){try{GH.player.detachVehicle()}catch(e){}}"
                "s.health=100;"
                "const o=(t==='h')?lf.hosp:lf.inns[0],sn=Math.sin(o.h),cs=Math.cos(o.h);"
                "const bz=(t==='h')?-9:-1.8;"          # toạ độ toà nhà theo local z
                "const bx=o.x-sn*bz,bz2=o.z-cs*bz;"
                "const D=%d,WC=GH.city||{},W=WC.waterAt;"
                "const solid=(X,Z)=>{try{const q=WC.colliders&&WC.colliders.query(X,Z,0.8);"
                "return !!(q&&q.some(c=>c.miny<1.7&&c.maxy>0.3))}catch(e){return false}};"
                "const good=(X,Z)=>!(W&&W(X,Z))&&!solid(X,Z);"   # không đứng trong nước / trong tường
                "let px=o.x+sn*D,pz=o.z+cs*D;"
                "if(t==='i'){const L=(D<=20)?[[10.5,10.5],[0,15],[6,14],[13,7]]:[[-10,38],[-14,34],[-8,40],[30,30]];"
                "for(const [a,b] of L){const X=o.x+Math.cos(o.h)*a+sn*b,Z=o.z-Math.sin(o.h)*a+cs*b;"
                "if(!good(X,Z))continue;px=X;pz=Z;break}"
                "}else{"
                "const C=(D<=20)?[-16,16,-28,28,0,45,-45]:[0,18,-18,36,-36,55,-55,75,-75];"
                "for(const a of C){const r=a*Math.PI/180;"
                "const ux=sn*Math.cos(r)-cs*Math.sin(r),uz=sn*Math.sin(r)+cs*Math.cos(r);"
                "const X=o.x+ux*D,Z=o.z+uz*D;if(!good(X,Z))continue;px=X;pz=Z;break}}"
                "window.__T.tp(px,pz);window.__T.look(bx,bz2);"
                "GH.player.camera.pitch=(D<=20?-0.16:-0.08);"   # hất nhẹ để vừa cả tấm biển
                "window.__T.steps(.6);return [Math.round(px),Math.round(pz)]})()"
                % (json.dumps(tgt), q, hour, d))
    await g.js("PILOT.frames(2)")
    await snap(g, name)

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js("PILOT.frames(2)")
    done = []
    for (nm, tgt, d, hour, q) in GRID:
        await shot(g, nm, tgt, d, hour, q)
        done.append(nm)
        print('SHOT', nm, flush=True)
    # ghép 16 ảnh thành lưới 4x4
    from PIL import Image, ImageDraw
    out = os.environ['OUT']
    ims = []
    for nm in ALLN:
        p = os.path.join(out, nm + '.jpg')
        try:
            ims.append((nm, Image.open(p).convert('RGB')))
        except Exception as e:
            print('MISS', nm, e)
    if ims:
        w, h = ims[0][1].size
        sw, sh = w // 3, h // 3
        cols, rows = 4, (len(ims) + 3) // 4
        grid = Image.new('RGB', (cols * sw, rows * (sh + 16)), (20, 20, 20))
        dr = ImageDraw.Draw(grid)
        for i, (nm, im) in enumerate(ims):
            r, c = divmod(i, cols)
            grid.paste(im.resize((sw, sh)), (c * sw, r * (sh + 16)))
            dr.text((c * sw + 4, r * (sh + 16) + sh + 2), nm, fill=(255, 255, 255))
        grid.save(os.path.join(out, 'tong.jpg'), quality=88)
        print('TONG saved', len(ims), 'tiles', flush=True)

async def main(g):
    await run(g)

if __name__ == '__main__':
    asyncio.run(main)
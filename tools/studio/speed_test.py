# Tốc độ: thường <=70, Shift <=80, độ xe cũng <=80; camera chỉ phạt trên 70; công an không để ý khi chạy thường.
# Có một người đi bộ đứng nhìn: công an chỉ biết việc có người thấy (wanted.js).
import os,sys,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
R=[]
def ck(n,ok,x=''): R.append(bool(ok)); print('ok  ' if ok else 'FAIL',n,x,flush=True)
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};GH.story.debug.load({introSeen:true,done:['ch1m1']});for(let i=0;i<12;i++){PILOT.tap('Enter');PILOT.frames(.3)};1")
    # xe trên mặt phẳng trống: giữ phím thật, mỗi bước đặt lại chỗ cũ để không đâm nhà
    await g.js("""window.RUN=(keys,secs,k)=>{const s=GH.player.state;if(s.onFoot)PILOT.tapE();for(let i=0;i<30;i++)__step(1/60);const v=s.vehicle.state;s.vehicle._g=Object.assign(s.vehicle._g||{},{perfK:k||1});
const C=GH.city,Rn=C.roads.nodes;let best=null;for(const e of C.roads.edges){const p=Rn[e.a!=null?e.a:e[0]],q=Rn[e.b!=null?e.b:e[1]];if(!p||!q)continue;const l=Math.hypot(p.x-q.x,p.z-q.z);if(!best||l>best.l)best={p,q,l}}
const h=Math.atan2(best.q.x-best.p.x,best.q.z-best.p.z),X=(best.p.x+best.q.x)/2,Z=(best.p.z+best.q.z)/2;let m=0,hits=0;v.x=X;v.z=Z;v.heading=h;v.vx=v.vz=0;GH.police.heatCap=3;for(const w of (GH.traffic.list||[]))w.x=9e3;GH.police.setHeat?GH.police.setHeat(0):(GH.police.heat=0);for(const q of keys)PILOT.hold(q,1);
for(let i=0;i<secs*60;i++){if(Math.hypot(v.x-X,v.z-Z)>25){v.x=X-Math.sin(h)*20;v.z=Z-Math.cos(h)*20;v.heading=h}{const w=GH.traffic.peds[0];w.x=v.x+Math.sin(h)*6+Math.cos(h)*5;w.z=v.z+Math.cos(h)*6-Math.sin(h)*5;w.down=0}__step(1/60);m=Math.max(m,Math.abs(v.speed)*3.6)}const out={len:best.l|0,max:+m.toFixed(1),heat:+(s.heat||0).toFixed(2)};for(const q of keys)PILOT.hold(q,0);v.vx=v.vz=v.speed=0;for(let i=0;i<60;i++)__step(1/60);return JSON.stringify(out)}""")
    a=json.loads(await g.js("RUN(['ArrowUp'],9)")); ck('chạy thường tối đa 65-70',65<=a['max']<=70.5,a); ck('chạy thường công an không để ý',a['heat']<.05,a)
    b=json.loads(await g.js("RUN(['ArrowUp','ShiftLeft'],9)")); ck('Shift tối đa 80',78<=b['max']<=80.5,b); ck('Shift lâu thì công an để ý',b['heat']>.2,b)
    c=json.loads(await g.js("RUN(['ArrowUp','ShiftLeft'],9,1.5)")); ck('độ xe vẫn không quá 80',c['max']<=80.5,c)
    print('== speed: %d/%d %s'%(sum(R),len(R),'PASS' if all(R) else 'FAIL'))

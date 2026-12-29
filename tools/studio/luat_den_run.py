"""luat_den_run.py - VIEC code157 muc 3: player red-run judging, driving scenarios R1-R5.
Phases are forced with TR.setTime (simT persists: ctx.t is never set in main.js).
Run: OUT=... timeout 90 python3 -u tools/studio/play.py tools/studio/luat_den_run.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck

SETUP = """(()=>{window.TR=GH.traffic;window.C=GH.addons.find(a=>a.id==='csgt');window.RL=GH.addons.find(a=>a.id==='redlight');
window.S_=GH.player.state;GH.police.heatCap=6;GH.state.dayT=9/24;window.HL=[];
{const a=GH.police.addHeat;GH.police.addHeat=function(n,o){const b=GH.police.heat;const r=a.call(this,n,o);if(GH.police.heat>b)HL.push([n,(new Error().stack.split('\\n')[2]||'').trim().slice(0,80)]);return r}};
window.poles=(seen)=>{const out=[];for(const p of GH.city.lightsPoles){if(!p.sig)continue;
  if(C.cams.some(q=>Math.hypot(q.x-p.cx,q.z-p.cz)<150))continue;
  const c=C.sees(p.cx,p.cz,60);const far=!C.posts.some(q=>q.on&&Math.hypot(q.x-p.cx,q.z-p.cz)<130);
  if(seen?c:far)out.push(p)}return out};
window.force=(p,ux,uz,want)=>{const base=TR.time;const at=(tt)=>{TR.setTime(base+tt);TR.update(0,GH,{x:9e3,z:9e3});return TR.lightsAt(p.x,p.z,.6,ux,uz)};
  for(let tt=0;tt<26;tt+=0.25){const c0=at(tt);if(c0!==want)continue;
    if(want==='amber'){if(at(tt+1)===want&&at(tt+2)===want)return tt;}
    else if(at(tt+4)===want)return tt;}
  TR.update(0,GH,{x:9e3,z:9e3});return -1};
window.drive=(o)=>{const cand=poles(!!o.seen);if(!cand.length)return{err:'no pole'};
  let res=null;const atts=[];const SD=o.startDist||34;
  for(let att=0;att<cand.length&&att<5;att++){
    const p=cand[att];
    const s=p.sig[0],ux=-Math.sin(s.ry),uz=-Math.cos(s.ry),h0=Math.atan2(ux,uz);
    if(S_.vehicle)GH.player.detachVehicle();
    GH.player.teleport(p.cx-ux*SD,p.cz-uz*SD,0);
    let v=null;if(!o.onFoot){v=GH.vehicleTypes.scooter({x:p.cx-ux*SD,z:p.cz-uz*SD,heading:h0});GH.player.attachVehicle(v);}
    GH.police.setHeat(0);S_.health=100;HL.length=0;
    const found=force(p,ux,uz,o.want);if(found<0)continue;
    const r0=RL.stats.runs;let m=0,crossed=false,jmp=false,rev=false,crossSt=null;
    const N=o.onFoot?600:((o.speed||12)<4?1300:420);
    for(let i=0;i<N;i++){
      const d=Math.hypot(S_.x-p.cx,S_.z-p.cz);
      if(d<12&&!crossed){crossed=true;crossSt=TR.lightsAt(p.x,p.z,.6,ux,uz);}
      if(v){let h=h0;
        if(o.turn&&d<11){const k=Math.min((11-d)/7,1)*1.57;h=h0+(o.turn==='R'?k:-k);}
        const sp=o.speed||12;v.state.heading=h;v.state.vx=Math.sin(h)*sp;v.state.vz=Math.cos(h)*sp;
        __T.steps(1);
        if(o.midRed&&crossed&&!jmp){jmp=true;TR.setTime(TR.time+11);}
        if(o.stopAt&&d<o.stopAt)break;
      } else {S_.vx=ux*1.6;S_.vz=uz*1.6;S_.x+=ux*0.22;S_.z+=uz*0.22;__T.steps(1);}
      if(o.reverse&&crossed&&d<5&&!rev){rev=true;
        for(let k=0;k<160;k++){v.state.heading=h0;v.state.vx=-ux*7;v.state.vz=-uz*7;__T.steps(1);
          if(Math.hypot(S_.x-p.cx,S_.z-p.cz)>18)break}}
      m=Math.max(m,GH.police.stars||0);
      const pd=(S_.x-p.cx)*ux+(S_.z-p.cz)*uz;
      if(!o.reverse&&pd>18)break;
      if(o.reverse&&rev&&pd>16)break;
    }
    if(v&&S_.vehicle===v)GH.player.detachVehicle();
    const hit=HL.some(x=>String(x[1]).includes('applyImpact'));
    res={att,at:[Math.round(p.cx),Math.round(p.cz)],found,dRun:RL.stats.runs-r0,stars:m,heat:+(GH.police.heat||0).toFixed(2),HL:HL.slice(0,5),crossed,crossSt,hit};
    atts.push({att,x:res.at[0],found:res.found,dRun:res.dRun,crossSt:res.crossSt,hit:res.hit});
    if(crossed&&!hit&&crossSt===o.want)break;
  }
  if(!res)return{err:'no clean run'};
  res.atts=atts;return res;
};1})()"""

async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    await g.js(SETUP)
    a = await T(g, "drive({want:'red'})")
    print('R1', a)
    ck('3a Vượt đèn đỏ chạy thẳng, không ai thấy: tính 1 vi phạm nhưng không sao/không heat',
       a.get('dRun') == 1 and a.get('stars', 9) == 0 and a.get('heat', 9) < 0.05, a)
    b = await T(g, "drive({want:'red',seen:true})")
    print('R2 baseline', b)
    ck('3b Vượt đèn đỏ trước mặt CSGT: tính vi phạm và CÓ sao (giữ đúng mức sao hiện tại)',
       b.get('dRun') == 1 and b.get('stars', 0) >= 1, b)
    c = await T(g, "drive({want:'red',turn:'L'})")
    print('R3', c)
    ck('3c Rẽ TRÁI khi đỏ = vượt đèn đỏ: tính vi phạm', c.get('dRun') == 1, c)
    d = await T(g, "drive({want:'red',turn:'R'})")
    print('R4', d)
    ck('3d Rẽ PHẢI khi đỏ = không tính vi phạm', d.get('dRun') == 0 and d.get('heat', 9) < 0.05, d)
    e = await T(g, "drive({want:'green',midRed:true})")
    print('R5', e)
    ck('3e Qua vạch khi xanh, giữa nút đổi sang đỏ: KHÔNG tính', e.get('dRun') == 0, e)
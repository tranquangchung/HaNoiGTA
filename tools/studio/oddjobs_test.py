# Ten odd jobs, each paid below the cheapest ordinary story mission; none can pay more than it says
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    raw=await g.js("""(()=>{try{const st=n=>{for(let i=0;i<n;i++)__step(1/60)},M=GH.missions,s=GH.player.state,L=M.list(),main=__HN_STORY__.CHAPTERS.flatMap(c=>c.missions).filter(m=>m.type!=='ch9_ruin').map(m=>m.pay),R={viec:L.length,cao:Math.max(...L.map(m=>m.reward)),chinhThap:Math.min(...main),nhom:M.chapters().map(c=>c.vi+':'+L.filter(m=>m.ch===c.n).length+'/can'+c.need),tra:{},loi:[]};
      const T=[],o=GH.hud.toast;GH.hud.toast=function(v){T.push(v);return o.apply(this,arguments)};R.tem=0;st(30);for(const m of L){const before=s.money||0;if(M.list().find(q=>q.id===m.id).status==='locked'){R.loi.push('khoa '+m.id);continue}
        if(!M.start(m.id)){R.loi.push('ko nhan '+m.id);continue}st(5);
        for(let q=0;q<16&&M.active;q++){const k=M.markers()[0];if(!k||m.id===10||m.id===5)break;GH.player.teleport(k.x,k.z,0);st(12)}
        if(M.active){M.active.timer=0;for(let q=0;q<30&&M.active;q++)st(20)}
        const h=T.map(t=>/hoàn thành! \\+([\\d.]+)/.exec(t)).filter(Boolean).pop();R.tra[m.id]=h?+h[1].replace(/\\./g,''):0;R.tem+=T.filter(t=>/^Tem /.test(t)).length;T.length=0;s.health=100}
      // a finished job can be taken again, by its own rules, and pays the same
      const J=L.find(q=>q.id===1),b0=s.money;R.lai={xong:M.list().find(q=>q.id===1).done,nhan:M.select(1)};st(5);R.lai.chay=M.list().find(q=>q.id===1).status;
      for(let q=0;q<16&&M.active;q++){const k=M.markers()[0];if(!k)break;GH.player.teleport(k.x,k.z,0);st(12)}st(5);R.lai.tien=s.money-b0;R.lai.cot=M.markers().some(k=>k.id===1&&k.kind==='start');R.lai.du=J.reward;
      return JSON.stringify(R)}catch(e){return 'LOI '+e.stack}})()""")
    print('ODD',raw); r=json.loads(raw) if str(raw).startswith('{') else None
    print('== oddjobs: %s'%('PASS' if r and r['viec']==10 and r['cao']<r['chinhThap'] and all(isinstance(v,int) and v<=r['cao'] for v in r['tra'].values()) and r['lai']['nhan'] and r['lai']['chay']=='active' and r['lai']['tien']==r['tra']['1']>0 and r['lai']['cot'] else 'FAIL'))

# code32 item 7: 3-4 stars escapable in 60-120s, decay faster when far, still-bust
import sys,os,asyncio
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
PRE="window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)}"
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE)
    await asyncio.sleep(2.5)   # story overlays hide via setTimeout after the fade
    # mount the parked bike next to the player
    await g.js("""(()=>{const v=GH.startVehicle;if(v&&!GH.player.state.vehicle){
      GH.player.teleport(v.state.x+1.2,v.state.z,0);for(let i=0;i<10;i++)__step(1/60);}return 1})()""")
    await g.js('PILOT.mount();1')
    mounted = await g.js("(()=>!!(GH.player.state.vehicle&&!GH.player.state.onFoot))()")
    print('MOUNTED', mounted)
    cal = await g.js("(()=>{const t0=performance.now();for(let i=0;i<300;i++)__step(1/60);return Math.round(performance.now()-t0)})()")
    print('CAL 300 steps ms:', cal)
    # Phase A: 4 stars, skilled autopilot getaway -> must shake the stars in <=120 s sim
    esc = await g.js("""(()=>{
      const police=GH.police, ps=GH.player.state, w=GH.addons.find(a=>a.id==='wanted');
      const toasts=[]; const ht=GH.hud.toast;
      GH.hud.toast=function(v,e,c){toasts.push(String(v));return ht.call(GH.hud,v,e,c)};
      police.heatCap=4; police.chaseGate=null;   // story intro may leave the ped-gate on
      police.addHeat(4,{witnessed:true});
      const b0=police.bustedCount, t0=performance.now();
      let t=0, fr=0, tgt=null, repick=0, escaped=false, busted=false, trace=[], sSum=0;
      while(t<115){
        if(performance.now()-t0>38000)break;                 // wall-clock guard
        let dnNear=1e9;
        for(const c of police._chasers||[]) if(c.mode!=='out')dnNear=Math.min(dnNear,Math.hypot(c.x-ps.x,c.z-ps.z));
        if(--repick<=0){
          repick=150;                                         // commit to a target for 2.5 s
          const h0=PILOT.pos().h, sh=Math.sin(h0), ch=Math.cos(h0);
          // score road nodes: far from every unit, but not a pointless detour
          const N=GH.city.roads.nodes;
          const cs=(police._chasers||[]).filter(c=>c.mode!=='out');
          let best=null,bestScore=-1e9;
          for(let i=0;i<N.length;i+=2){
            const n=N[i];
            const dx2=n.x-ps.x, dz2=n.z-ps.z, dp=Math.hypot(dx2,dz2);
            if(dp<120||dp>450)continue;
            let dn=300;
            for(const c of cs){const d=Math.hypot(c.x-n.x,c.z-n.z);if(d<dn)dn=d}
            let score=Math.min(dn,240)-dp*0.2;
            if((dx2*sh+dz2*ch)/dp < 0.2)score-=150;          // avoid U-turns
            if(score>bestScore){bestScore=score;best=n}
          }
          if(best)tgt={x:best.x,z:best.z};
        }
        PILOT.drive(tgt,19,0);
        __step(1/60); t+=1/60; fr++; sSum+=PILOT.pos().s;
        if(fr%300===0){                                       // trace every 5 s
          let dn=1e9; for(const c of police._chasers||[]) if(c.mode!=='out')dn=Math.min(dn,Math.hypot(c.x-ps.x,c.z-ps.z));
          const pp=PILOT.pos();
          trace.push([Math.round(t),police.stars,Math.round(dn),Math.round(pp.s),w?w.mode:'-',Math.round(pp.x),Math.round(pp.z),tgt?Math.round(tgt.x):0,tgt?Math.round(tgt.z):0]);
        }
        if(police.bustedCount>b0){busted=true;break}
        if(police.stars===0&&police.heat<=0.001){escaped=true;break}
      }
      const wall=Math.round(performance.now()-t0);
      GH.hud.toast=ht;
      return JSON.stringify({escaped,busted,t:Math.round(t*10)/10,stars:police.stars,
        heat:Math.round(police.heat*1000)/1000,wall,trace,crashes:PILOT.st.crashes,
        avgS:Math.round(sSum/(fr||1)*10)/10,
        escToast:toasts.filter(x=>x.indexOf('THOÁT TRUY NÃ')>=0).length});
    })()""")
    print('ESCAPE', esc)
    await g.shot('i32_escape')
    # Phase B: stand still at 4 stars -> police must still bust
    bust = await g.js("""(()=>{
      const police=GH.police, ps=GH.player.state, w=GH.addons.find(a=>a.id==='wanted');
      for(const k of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'])PILOT.hold(k,false);
      police.heatCap=4; police.chaseGate=null; police.setHeat(4); ps.heat=4;
      w.forceSeen=true;   // police keep watching: no search-decay before the bust
      const b1=police.bustedCount, t1=performance.now();
      let t=0, busted=false;
      while(t<50){
        if(performance.now()-t1>22000)break;
        __step(1/60); t+=1/60;
        if(police.bustedCount>b1){busted=true;break}
      }
      w.forceSeen=false;
      return JSON.stringify({busted,t:Math.round(t*10)/10,stars:police.stars,
        heat:Math.round(police.heat*100)/100,dBust:police.bustedCount-b1,lastBust:!!police.lastBust});
    })()""")
    print('BUST', bust)
    await g.shot('i32_bust')
    # Phase C: deterministic decay probe - hidden, chaser far vs near
    dec = await g.js("""(()=>{
      const police=GH.police, ps=GH.player.state, w=GH.addons.find(a=>a.id==='wanted');
      const ch=police._chasers||[], save=ch.slice();
      ch.length=0; w.forceSeen=false;
      police.setHeat(4); ps.heat=4;
      for(let i=0;i<40;i++)w.update(0.1);        // unseen -> search mode (3 s + margin)
      const mode=w.mode;
      ch.push({x:ps.x+250,z:ps.z,mode:'run'});   // far unit: farK ~2.45
      let h0=police.heat; for(let i=0;i<30;i++)w.update(0.1);
      const farRate=(h0-police.heat)/3;
      ch[0].x=ps.x+30; ch[0].z=ps.z;             // near unit: farK = 1
      h0=police.heat; for(let i=0;i<30;i++)w.update(0.1);
      const nearRate=(h0-police.heat)/3;
      ch.length=0; for(const c of save)ch.push(c);
      w.forceSeen=null;
      return JSON.stringify({mode,farRate:Math.round(farRate*1000)/1000,nearRate:Math.round(nearRate*1000)/1000,
        ratio:Math.round(farRate/(nearRate||1e-9)*100)/100,heat:police.heat});
    })()""")
    print('DECAY', dec)
    try:
        import json as J
        e=J.loads(esc) if esc and not str(esc).startswith('JSERR') else {}
        b=J.loads(bust) if bust and not str(bust).startswith('JSERR') else {}
        d=J.loads(dec) if dec and not str(dec).startswith('JSERR') else {}
        ck=lambda name,ok: print(('OK  ' if ok else 'FAIL')+' '+name)
        ck('mounted', mounted is True)
        ck('escaped 4 stars, not busted', e.get('escaped') is True and e.get('busted') is False)
        ck('escape within 120 s sim', 0 < (e.get('t') or 999) <= 120)
        ck('escape toast THOÁT TRUY NÃ', (e.get('escToast') or 0) >= 1)
        ck('far-away decay much faster', (d.get('ratio') or 0) > 1.8 and (d.get('farRate') or 0) > 0.08)
        ck('search mode reached in probe', d.get('mode') == 'search')
        ck('standing still gets busted', b.get('busted') is True and b.get('lastBust') is True)
    except Exception as ex: print('PARSE FAIL', ex)
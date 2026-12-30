"""m34_ket.py: mission 34 played badly. LAI=trai|phai|khong: hold one arrow (or none) until it ends.
Prints the longest time the bike stood still and how the run ended."""
import os
from matphanh_test import PRE, HELP, js
LAI = {'trai': 'ArrowLeft', 'phai': 'ArrowRight'}.get(os.environ.get('LAI', 'phai'), '')
async def run(g):
    H = os.path.dirname(os.path.abspath(__file__)); await g.js(open(H + '/pilot.js').read() + ';1')
    await g.js(PRE + ';1'); await js(g, HELP + ';1')
    print('KQ noi', await g.js("JSON.stringify(['garage','hangbac','hangbo'].map(k=>{const p=GH.story.debug.resolveSpot(k);return [k,p&&Math.round(p.x),p&&Math.round(p.z)]}))"))
    print('start', await js(g, "GH.story.debug.start('ch7m34');1"), await js(g, "__T.uiTickPick(0)"), 'mount', await js(g, "__T.mount()"))
    await js(g, "__T.tp(55,0);1")
    await g.js("""window.__r={still:0,max:0,t:0,ph:'',hud:''};PILOT.hold('ArrowUp',1);1""")
    for k in range(60):
        r = await g.js("""(()=>{const c=__cur(),st=c&&c.st,r=__r;const K='%s';if(!st||st.phase==='idle'){return JSON.stringify(['HET',r,GH.story.debug.info().phase])}
          for(let i=0;i<300;i++){const c2=__cur();if(!c2||!c2.st)break;const p=c2.st.phase;if(p==='auto'){PILOT.hold('ArrowUp',0);if(K)PILOT.hold(K,1);r.t+=1/60;if(c2.st.real<.5){r.still+=1/60;r.max=Math.max(r.max,r.still)}else r.still=0;r.hits=c2.st.hits;r.spd=+c2.st.spd.toFixed(1);r.e=+c2.st.e.toFixed(1);r.tim=c2.st.hearts}r.ph=p;if(GH.state.paused)PILOT.tap('Enter');__step(1/60)}
          return JSON.stringify([r.ph,r])})()""" % LAI)
        if k % 4 == 3: print('..', r, flush=True)
        if k == 2: await g.shot('giua')
        if 'HET' in str(r) or '"won"' in str(r) or 'lostDone' in str(r): break
    print('KQ', LAI or 'khong bam', r); print('KQ cuoi', await g.js("JSON.stringify([GH.story.debug.info().phase,__toasts.slice(-4)])")); await g.shot('cuoi')

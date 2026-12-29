# phone home: ride-hailing and money-making Grap must have different names, and each opens its own page
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    r = await T(g, """(()=>{const ph=GH.addons.find(a=>a.id==='phone');const o={};
      const key=(c)=>window.dispatchEvent(new KeyboardEvent('keydown',{code:c,key:c,bubbles:true}));
      for(const id of ['grab','grap']){ if(!ph.isOpen){ if(ph.open) ph.open(); else key('KeyI'); } __T.steps(5);
        const b=document.querySelector('[data-act="app:'+id+'"]'); if(!b){o[id]='no button '+[...document.querySelectorAll('[data-act]')].map(e=>e.dataset.act).join(',');continue}
        o[id]={name:b.textContent.trim()}; b.click(); __T.steps(5); const root=document.querySelector('#ph-root,.ph-body,.ph-screen'); o[id].page=(root?root.textContent:'').replace(/\\s+/g,' ').slice(0,160);
        if(ph.close) ph.close(); else key('Escape'); __T.steps(5);} return o})()""")
    print('HAI', r); await g.js("(()=>{const ph=GH.addons.find(a=>a.id==='phone');if(!ph.isOpen){if(ph.open)ph.open();else window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyI',key:'i',bubbles:true}))}__T.steps(5);return 1})()"); await g.shot('dt')
    a, b = r.get('grab'), r.get('grap')
    ck('G1 both buttons there, different names', isinstance(a, dict) and isinstance(b, dict) and a['name'] != b['name'], r)
    ck('G2 different pages', isinstance(a, dict) and isinstance(b, dict) and a['page'] != b['page'], r)

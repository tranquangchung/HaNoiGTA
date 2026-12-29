# sosnut_test.py: after the Facebook SOS is posted, no post button/hint may stay on screen
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from gig_test import PRE, HELP, T, ck
VIS = r"""(()=>{const o=[];document.querySelectorAll('body *').forEach(e=>{if(e.children.length>3)return;const t=(e.textContent||'').trim();if(!/Facebook|\[9\]|Hết xăng|hết xăng|cứu hộ|Hiệp sĩ/i.test(t)||t.length>160)return;const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return;let q=e,op=1;while(q&&q!==document.body){const c=getComputedStyle(q);if(c.display==='none'||c.visibility==='hidden')return;op*=+c.opacity;q=q.parentElement}if(op<.05)return;o.push([e.id||e.className||e.tagName,Math.round(r.left),Math.round(r.top),t.slice(0,70)])});return o})()"""
async def run(g):
    await patched(g, os.environ['GAME']); await g.js(PRE); await g.js(HELP)
    print('SETUP', await T(g, """(()=>{GH.state.dayT=9/24;window.S_=GH.player.state;if(S_.vehicle)GH.player.detachVehicle();GH.player.teleport(560,-184,0);__T.steps(30);
      const v=GH.vehicleTypes.scooter({x:560,z:-184,heading:0});GH.player.attachVehicle(v);const F=GH.fuel||GH.addons.find(a=>a.id==='fuel');window.F_=F;__T.steps(30);
      const t=F.tankOf(v);const was=JSON.stringify(t);if(F.setFuel)F.setFuel(v,0);else if(t&&typeof t==='object'){for(const k of ['fuel','f','l','v'])if(k in t)t[k]=0}__T.steps(60);return [Object.keys(F).join(),was,F.fuelOf(v)]})()"""))
    async def look(tag, n):
        await T(g, "(()=>{for(let i=0;i<%d;i++){__T.steps(1);PILOT.frames(1/60)}return 1})()" % n)
        d = await T(g, "(()=>{const a=GH.addons.find(a=>a.id==='fuelsos'||a.id==='fuelSos'||a.id==='sos');return a&&a.debug&&a.debug.info?a.debug.info():(a?a.id:null)})()")
        print(tag, d, await g.js(VIS)); await g.shot(tag)
    SH = "(()=>{const v=(i)=>{const e=document.getElementById(i);return !!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>5};const c=[...document.querySelectorAll('#fs-root .fs-ch')].filter(e=>e.getBoundingClientRect().height>5).length;return {nut:v('fs-prompt'),bang:v('fs-root'),cau:c}})()"
    async def see(): return await g.js(SH)
    await look('0_het_xang', 30); r = await see(); ck('het xang: hien nut dang', r['nut'] and not r['bang'], r)
    await g.js("PILOT.tap('Digit9')"); await look('1_chon', 30); r = await see(); ck('bam 9: bang hien du 3 cau', r['bang'] and r['cau'] == 3 and not r['nut'], r)
    await g.js("PILOT.tap('Digit1')"); await look('2_vua_dang', 30); r = await see(); ck('dang xong: an ca nut lan bang', not r['nut'] and not r['bang'], r)
    await look('3_sau12s', 720); r = await see(); ck('hiep si dang toi: van an', not r['nut'] and not r['bang'], r)
    for nm, act in (('do xang cach khac', 'F_.setFuel(S_.vehicle,2)'), ('xuong xe', 'GH.player.detachVehicle()')):
        await T(g, "(()=>{F_.setFuel(S_.vehicle,2);__T.steps(1500);F_.setFuel(S_.vehicle,0);__T.steps(40);PILOT.frames(.3);return 1})()")
        await g.js("PILOT.tap('Digit9')"); await look('4_mo', 10); a = await see()
        await T(g, "(()=>{%s;__T.steps(20);PILOT.frames(.3);return 1})()" % act); r = await see()
        ck(nm + ': bang tu dong dong', a['bang'] and not r['bang'] and not r['nut'], (a, r))

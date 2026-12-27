# Bác Xa 24/25 kit: front / back / sides / running / lod / undress shots + bone probe
import os
from lib import *
PRE = "window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};GH.state.dayT=.25;(()=>{const s=GH.player.state;if(s.vehicle){PILOT.hold('KeyE',1);for(let i=0;i<4;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<40;i++)__step(1/60)}})();GH.hud.visible(false);document.querySelectorAll('body>div').forEach(e=>e.style.visibility='hidden')"
CAM = "(()=>{const p=GH.player.group.position,h=GH.player.group.rotation.y+%f;GH.freeCam={p:[p.x+Math.sin(h)*%f,p.y+1.35,p.z+Math.cos(h)*%f],l:[p.x,p.y+1.05,p.z]};for(let i=0;i<6;i++)__step(1/60)})()"
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js(PRE)
    print('was', await g.js("window.__was=[GH.player.pchar.palette.shirt,GH.player.pchar.palette.pants];JSON.stringify(window.__was)"))
    print('dress', await g.js("window.__un=GH.storyCast.dressPlayer(0x0a4595,10,0xa0123c,0x111a3a);typeof __un"))
    # where are the trim rings in world space, and are they drawn?
    print('rings', await g.js("""(()=>{const o=[];GH.player.pchar.group.traverse((n)=>{if(n.isMesh&&n.geometry&&n.geometry.type==='TorusGeometry'){const e=n.matrixWorld.elements;o.push((n.parent?n.parent.name:'?')+' w='+e[12].toFixed(2)+','+e[13].toFixed(2)+','+e[14].toFixed(2)+' sx='+e[0].toFixed(3)+' vis='+n.visible)}});return o.join(' | ')||'none'})()"""))
    # probe the rest-space position attribute the shader reads
    print('pa', await g.js("""(()=>{const g=GH.player.pchar.sm.geometry,a=g.getAttribute('position'),s=a.array;let xn=1e9,xx=-1e9,yn=1e9,yx=-1e9;
      for(let i=0;i<s.length;i+=a.itemSize){const x=s[i],y=s[i+1];if(x<xn)xn=x;if(x>xx)xx=x;if(y<yn)yn=y;if(y>yx)yx=y}
      return 'n='+a.count+' item='+a.itemSize+' x['+xn.toFixed(4)+','+xx.toFixed(4)+'] y['+yn.toFixed(4)+','+yx.toFixed(4)+']'})()"""))
    # bone probe: offsets of arm/neck bones from the Chest, in cm
    print(await g.js("""(()=>{const G=GH.player.pchar.group,C=G.getObjectByName('Chest');const e=C.matrixWorld.elements,cx=e[12],cy=e[13],cz=e[14];const o=[];
      for(const n of ['Chest','Neck','Head','UpperArmL','UpperArmR','LowerArmL','LowerArmR','HandL','HandR']){const b=G.getObjectByName(n);if(!b){o.push(n+':none');continue}const m=b.matrixWorld.elements;o.push(n+':'+Math.round((m[12]-cx)*100)+','+Math.round((m[13]-cy)*100)+','+Math.round((m[14]-cz)*100))}
      const g2=G.getObjectByName('Chest');return o.join(' | ')+' | smkids='+((GH.player.pchar.sm.children||[]).length)})()"""))
    # bone-local probe: where the sleeve end / neck sit in each bone's own frame (cm)
    print(await g.js("""(()=>{const G=GH.player.pchar.group,V3=GH.player.group.position.constructor;
      const wp=n=>{const v=new V3();G.getObjectByName(n).getWorldPosition(v);return v};
      const sh=wp('UpperArmR'),el=wp('LowerArmR'),ck=wp('Chest'),nk=wp('Neck');
      const bu=G.getObjectByName('UpperArmR'),bc=G.getObjectByName('Chest');
      const P=new V3().copy(sh).lerp(el,0.65).applyMatrix4(bu.matrixWorld.clone().invert());
      const N=nk.clone().applyMatrix4(bc.matrixWorld.clone().invert());
      const y1=new V3(0,1,0).transformDirection(bu.matrixWorld),y2=new V3(0,1,0).transformDirection(bc.matrixWorld);
      const d=new V3().copy(el).sub(sh).normalize();
      return 'sleeve65inUpperArmR='+[P.x*100|0,P.y*100|0,P.z*100|0]+' neckInChest='+[N.x*100|0,N.y*100|0,N.z*100|0]+' armY·dir='+(y1.x*d.x+y1.y*d.y+y1.z*d.z).toFixed(2)+' chestY='+y2.y.toFixed(2)})()"""))
    import math
    for n, a, d in (('b_front', 0, 2.2), ('b_back', math.pi, 2.2), ('b_left', math.pi / 2, 2.2), ('b_right', -math.pi / 2, 2.2)):
        await g.js(CAM % (a, d, d)); await snap(g, n)
    await g.js(CAM % (0, 0.9, 0.9)); await snap(g, 'b_front2')
    # running: hold W, shoot mid-stride
    await g.js("PILOT.hold('ArrowUp',1);for(let i=0;i<50;i++)__step(1/60)"); await g.js(CAM % (0.4, 2.4, 2.4)); await snap(g, 'b_run'); await g.js("PILOT.hold('ArrowUp',0)")
    # lod swap must keep the kit colours
    await g.js("GH.player.pchar.setLod(1)"); await g.js(CAM % (0, 2.2, 2.2)); await snap(g, 'b_lod1')
    await g.js("GH.player.pchar.setLod(0)")
    # undress restores the old shirt and pants
    print('undress', await g.js("(()=>{const c=GH.player.pchar;__un();return JSON.stringify({was:window.__was,now:[c.palette.shirt,c.palette.pants],mat:c.sm.material.type,key:typeof c.sm.material.customProgramCacheKey=='function'?c.sm.material.customProgramCacheKey():'nofn'})})()"))
    await g.js(CAM % (0, 2.2, 2.2)); await snap(g, 'b_off')
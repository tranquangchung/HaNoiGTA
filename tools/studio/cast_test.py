# Every mission giver is a real animated person: shoot each one beside the player.
import os
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};for(let i=0;i<30;i++)__step(1/60);(()=>{const s=GH.player.state;if(s.vehicle){PILOT.hold('KeyE',1);for(let i=0;i<4;i++)__step(1/60);PILOT.hold('KeyE',0);for(let i=0;i<40;i++)__step(1/60)}})()")
    ok = 0; ids = os.environ.get('IDS', 'ch1m1,ch1m4,ch2m7,ch2m8,ch3m15,ch4m17,ch4m18,ch4m19,ch5m22,ch5m24,ch6m26,ch6m30,ch7m32,ch8m36,ch8m38,ch1m2').split(',')
    for k in ids:
        r = await g.js("""((id)=>{const D=GH.story.debug,P=GH.player,all=[];for(let c=1;c<=10;c++)for(let m=1;m<=5;m++)all.push('ch'+c+'m'+((c-1)*5+m));
          D.reset();D.load({done:all.slice(0,all.indexOf(id)),paid:[],introSeen:true,cardSeen:[1,2,3,4,5,6,7,8,9,10]});GH.state.dayT=.25;
          const st=n=>{for(let i=0;i<n;i++)__step(1/60)};st(20);const def=__HN_STORY__.CHAPTERS.flatMap(c=>c.missions).find(m=>m.id===id);const q=D.resolveSpot(def.giver.spot);P.teleport(q.x+3,q.z+7,0);st(30);PILOT.frames(.6);
          const it=GH.storyCast.list.filter(q=>q.wave&&q.g.parent).pop(),who=it&&it.g;
          if(!who)return 'none';const p=who.position;who.rotation.y=0;GH.freeCam={p:[p.x+.5,p.y+1.45,p.z+2.6],l:[p.x,p.y+1.0,p.z]};GH.hud.visible&&GH.hud.visible(false);st(2);
          let sk=0;who.traverse(o=>{if(o.isSkinnedMesh)sk++});return it.char.pose+' skinned='+sk+' '+(def.giver.short||def.giver.name)})('%s')""" % k)
        good = isinstance(r, str) and 'skinned=' in r and 'skinned=0' not in r; ok += good
        print(('PASS ' if good else 'FAIL ') + k, r, flush=True)
        await snap(g, k)
    print('== cast: %d/%d %s' % (ok, len(ids), 'PASS' if ok == len(ids) else 'FAIL'))

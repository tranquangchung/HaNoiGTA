# Ride through the old town and check that everything solid ahead is really being drawn at that moment.
import os
from lib import *
async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')};for(let i=0;i<8;i++){PILOT.tap('Enter');PILOT.frames(.5)};GH.state.dayT=.3;for(let i=0;i<30;i++)__step(1/60);1")
    q = os.environ.get('Q', 'low')
    print(await g.js("""((q)=>{const p=GH.addons.find(a=>a.id==='perf');try{(p.setQuality||p.set||(()=>{}))(q)}catch(e){};if(q==='low')GH.lowfx=true;
      window.__see=(X,Z,H)=>{const s=GH.player.state,v=s.vehicle&&s.vehicle.state;if(v){v.x=X;v.z=Z;v.heading=H;v.vx=Math.sin(H)*18;v.vz=Math.cos(H)*18;v.speed=18}else GH.player.teleport(X,Z,H);
        for(let i=0;i<3;i++)__step(1/60);__frame(performance.now());
        const cam=GH.camera.position,L=[];GH.scene.traverse(o=>{if(/^dressing_/.test(o.name)&&o.isInstancedMesh&&o.visible&&o.count){const a=o.instanceMatrix.array;for(let i=0;i<o.count;i++){const x=a[i*16+12],z=a[i*16+14];if((x-X)**2+(z-Z)**2<50*50)L.push(x,z)}}});
        const bad=[];let n=0;const seen=new Set();for(const o of GH.city.colliders.query(X,Z,42)){if(!o.prop||seen.has(o))continue;seen.add(o);const cx=(o.minx+o.maxx)/2,cz=(o.minz+o.maxz)/2,d=Math.hypot(cx-X,cz-Z);if(d>40)continue;if(((cx-X)*Math.sin(H)+(cz-Z)*Math.cos(H))<d*.55)continue;n++;let ok=false;for(let i=0;i<L.length;i+=2)if(L[i]>o.minx-.4&&L[i]<o.maxx+.4&&L[i+1]>o.minz-.4&&L[i+1]<o.maxz+.4){ok=true;break}
          if(!ok)bad.push(o.prop+'@'+cx.toFixed(0)+','+cz.toFixed(0)+' d'+d.toFixed(0))}
        return [n,bad]};return (p&&p.quality)+' xe='+!!GH.player.state.vehicle})('%s')""" % q))
    lines = [(504,-430,0),(629,-560,0),(568,-430,0),(690,-560,0),(440,-430,0),(480,-370,1.5708),(480,-308,1.5708),(480,-432,1.5708)]
    k = int(os.environ.get('PART', '0')); tot = 0; bad = {}
    for x, z, h in lines[k::4]:
        for i in range(0, 34):
            r = await g.js("JSON.stringify(__see(%f,%f,%f))" % (x + (i*6 if h else 0), z + (0 if h else i*6), h))
            n, b = json.loads(r); tot += n
            for t in b: bad[t.split(' ')[0]] = t
    print('%s part %d: %d obstacles looked at, %d not drawn %s' % (q, k, tot, len(bad), list(bad.values())[:12]))
    print('== drivesee:', 'PASS' if tot > 30 and not bad else 'FAIL')

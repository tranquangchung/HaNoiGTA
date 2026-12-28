"""den85.py - code85: one post shows ONE colour from every viewpoint (VIEC 85).
  Sample junction near (878,-184): 2 along-road + 2 diagonal (45 deg) views at 12 m;
  2 more junctions (spawn (510,-181) and one near (540,-420)) x 2 along-road views;
  then +120 s time warp & night (dayT .85) re-shoot of the sample junction.
  Every shot scans the lit lamp instances (instanceMatrix/instanceColor) near the
  junction: each post cluster must hold exactly ONE lit lamp, coloured with the
  phase of the road that post faces. Verdict printed per shot + overall.
  GAME=... python3 tools/studio/play.py tools/studio/den85.py"""
import json, os, sys, asyncio, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['PERF_FREEZE'] = '1'
from lib import *

FIND = """(tx,tz)=>{let b=null,bd=1e18;for(const p of GH.city.lightsPoles){if(!p.sig||p.dx===undefined)continue;
  const d=(p.cx-tx)**2+(p.cz-tz)**2;if(d<bd){bd=d;b=p}}if(!b)return null;
  return {cx:b.cx,cz:b.cz,dx:b.dx,dz:b.dz,
    sig:b.sig.map(s=>[+s.x.toFixed(1),+s.z.toFixed(1),+s.ry.toFixed(2)]),
    us:b.sig.map(s=>[+Math.sin(s.ry).toFixed(3),+Math.cos(s.ry).toFixed(3)])}}"""

def scan(name, cx, cz, px, pz, dx, dz):
    """render 3 frames at the shot pose, then scan lit lamps within 15 m of (cx,cz)."""
    return f"""(()=>{{const CX={cx:.2f},CZ={cz:.2f},DX={dx:.3f},DZ={dz:.3f};
      for(let i=0;i<3;i++)__one();
      const s=GH.player.state,pl=[+s.x.toFixed(1),+s.z.toFixed(1)];
      const m=GH.traffic.group.children.find(o=>o.isInstancedMesh&&o.geometry.type!=='CylinderGeometry'&&o.material.isMeshBasicMaterial&&o.instanceMatrix.count%6===0);
      if(!m)return 'NOMESH';
      const M=m.instanceMatrix.array,C=m.instanceColor.array,lit=[];
      for(let i=0;i<m.count;i++){{const o=i*16,x=M[o+12],z=M[o+14];
        if((x-CX)**2+(z-CZ)**2>225)continue;
        const c=[C[i*3],C[i*3+1],C[i*3+2]];if(Math.max(c[0],c[1],c[2])<=.5)continue;
        lit.push([+x.toFixed(1),+z.toFixed(1),+M[o+13].toFixed(2),c[0]>.5&&c[1]<.3?'red':c[0]>.5?'amber':'green',+M[o+8].toFixed(2),+M[o+10].toFixed(2)]);}}
      const lp=GH.traffic.lightPair(CX,CZ,25);
      // st is a LIVE reference into the junction (mutated on every switch): copy it,
      // or the final dump of window.__den85 reads each shot's st at dump time.
      const rec={{name:'{name}',cam:[{px:.1f},{pz:.1f}],player:pl,fc:!!GH.freeCam,dx:DX,dz:DZ,st:lp?[lp.st[0],lp.st[1]]:null,t:+GH.traffic.time.toFixed(2),lit:lit,drawn:m.count}};
      window.__den85.push(rec);return JSON.stringify(rec)}})()"""

async def shoot(g, name, j, px, pz):
    """teleport twice (story pulls the player once to the giver), settle, scan, screenshot."""
    h = math.atan2(j['cx'] - px, j['cz'] - pz)
    tp = (f"GH.player.teleport({px:.2f},{pz:.2f},{h:.4f});GH.player.camera.yaw={h:.4f};GH.player.camera.snap=true;")
    await g.js(tp)
    await g.js('for(let i=0;i<8;i++)__step(1/60)')
    # s=0: the bike keeps coasting after the teleport and walks the pose 2 m+ off
    await g.js(tp + 'GH.player.state.health=100;GH.player.state.dead=false;GH.player.state.s=0;')
    await g.js('for(let i=0;i<20;i++)__step(1/60)')
    r = await g.js(scan(name, j['cx'], j['cz'], px, pz, j['dx'], j['dz']))
    await asyncio.sleep(.3)
    await g.shot(name)
    print('shot', name, '->', r if isinstance(r, str) and r.startswith('JSERR') else 'ok', flush=True)

async def shoot_fc(g, name, j, px, pz):
    """diagonal/night viewpoint via the engine's cinematic camera override:
    the chase cam follows the bike heading, and a teleport onto the sidewalk
    stall row gets the bike shoved sideways, so teleports cannot hold a 45 deg
    pose. freeCam pins the lens exactly where VIEC asks for it."""
    await g.js(f"GH.freeCam={{p:[{px:.2f},2.2,{pz:.2f}],l:[{j['cx']:.2f},4.9,{j['cz']:.2f}]}};")
    r = await g.js(scan(name, j['cx'], j['cz'], px, pz, j['dx'], j['dz']))
    await asyncio.sleep(.3)
    await g.shot(name)
    await g.js('GH.freeCam=null;')
    print('shot', name, '->', r if isinstance(r, str) and r.startswith('JSERR') else 'ok', flush=True)

def arms(j):
    """two road directions from the post facing angles, plus the two diagonals between them."""
    us = j['us']
    u1 = us[0]
    u2 = max(us[1:], key=lambda u: abs(u1[0] * u[1] - u1[1] * u[0]), default=(-j['dz'], j['dx']))
    def n(u):
        l = math.hypot(*u) or 1
        return (u[0] / l, u[1] / l)
    u1, u2 = n(u1), n(u2)
    return [u1, u2, n((u1[0] + u2[0], u1[1] + u2[1])), n((u1[0] - u2[0], u1[1] - u2[1]))]

def verdict(rec):
    """one lit lamp per post cluster, colour = phase of that post's own road."""
    dx, dz, bad = rec['dx'], rec['dz'], []
    cl = {}
    for x, z, y, c, ox, oz in rec['lit']:
        cl.setdefault((x, z), []).append((c, ox, oz))
    for (x, z), v in cl.items():
        if len(v) > 1:
            bad.append(f'post ({x},{z}) shows {len(v)} colours {v}')
        for c, ox, oz in v:
            along = 0 if abs(ox * dx + oz * dz) >= abs(ox * dz - oz * dx) else 1
            if rec['st'] and c != rec['st'][along]:
                bad.append(f'post ({x},{z}) {c} but road {along} is {rec["st"][along]}')
    # drift guard for teleported shots only; freeCam shots pin the lens, the
    # player may stand anywhere
    if not rec.get('fc') and math.hypot(rec['player'][0] - rec['cam'][0], rec['player'][1] - rec['cam'][1]) > 3.5:
        bad.append(f"player drifted {rec['cam']} -> {rec['player']}")
    if not rec['lit']:
        bad.append('no lit lamp near the junction')
    return bad

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js("window.__run=false;ghStart();window.__den85=[];")
    # ghStart raises the intro asynchronously: poll the phase from Python and tap
    # Enter until the chapter card/talk is gone, or every shot carries the dim card.
    for _ in range(50):
        ph = await g.js("GH.story.debug.info().phase")
        if not isinstance(ph, str) or ph not in ('intro', 'card', 'talk'):
            break
        await g.js("PILOT.tap('Enter');for(let i=0;i<6;i++)__step(1/60);window.__one();window.__one();")
        await asyncio.sleep(0.05)
    print('story phase after skip:', ph, flush=True)
    async def find(tag, tx, tz, r, along_only=False):
        j = await g.js(f'({FIND})({tx},{tz})')
        if isinstance(j, str):
            j = json.loads(j)
        if not j:
            print(tag, 'NO SIGNAL JUNCTION NEAR', tx, tz, flush=True)
            return None
        print(tag, 'junction cx,cz,dx,dz', round(j['cx'], 1), round(j['cz'], 1), round(j['dx'], 2), round(j['dz'], 2), 'posts', j['sig'], flush=True)
        a = arms(j)
        for i, (u, nm) in enumerate(zip(a, ('a1', 'a2', 'd1', 'd2'))):
            if along_only and i > 1:
                break
            rr = r if i < 2 else r + 4
            if i < 2:
                await shoot(g, f'd85_{tag}_{nm}', j, j['cx'] + u[0] * rr, j['cz'] + u[1] * rr)
            else:
                await shoot_fc(g, f'd85_{tag}_{nm}', j, j['cx'] + u[0] * rr, j['cz'] + u[1] * rr)
        return j
    sample = await find('s', 878, -184, 12)
    await find('j1', 510, -181, 14, along_only=True)
    await find('j2', 540, -420, 14, along_only=True)
    if sample:                                        # +120 s warp & night, from the d1 pose
        u = arms(sample)[2]
        px, pz = sample['cx'] + u[0] * 16, sample['cz'] + u[1] * 16
        await g.js('GH.traffic.setTime(GH.traffic.time+120);GH.state.dayT=.85;')
        await shoot_fc(g, 'd85_s_night', sample, px, pz)
    recs = json.loads(await g.js('JSON.stringify(window.__den85)'))
    bad = 0
    for rec in recs:
        v = verdict(rec)
        bad += bool(v)
        print(('PASS' if not v else 'FAIL'), rec['name'], 't', rec.get('t'), 'st', rec['st'], 'lit', len(rec['lit']),
              'clusters', len(set((x, z) for x, z, *_ in rec['lit'])), ('; '.join(v)), flush=True)
    print('== den85:', 'PASS' if not bad else f'FAIL {bad}', f'({len(recs)} shots)', flush=True)
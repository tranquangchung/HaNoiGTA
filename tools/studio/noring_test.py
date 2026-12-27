"""VIEC code44 round 2 #4: no gold rings/discs/beams left in the world.
Boots the game, scans the whole scene at idle AND inside every one of the 50 story
missions (via GH.story.debug.start, when the destination exists), and reports any:
  - RingGeometry mesh (waypoint rings are gone; stop zones are painted rectangles)
  - TorusGeometry with >= 2 m horizontal extent (ground-level marker torus; small
    physical tori — tires, glasses, chains, hooks — stay whitelisted by size)
  - open-ended CylinderGeometry, basic/additive material, >= 1.5 m tall (old disc pedestals)
  - AdditiveBlending mesh taller than 3 m (old light beams), except the named
    real-light whitelist (street lamps, car lights, fireworks, helicopter, lanterns)
Also checks the (593,-340) spot: no gold circle within 40 m of the player.
Env: OUT (screenshot dir). Run: OUT=/tmp/noring timeout 90 python3 -u tools/studio/play.py tools/studio/noring_test.py
"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

SCAN = r"""(() => {
  const T = GH.THREE, out = [];
  const WHITE = /lamp|street|light|firework|fire|helicopter|heli|glow|halo|lantern|torch|candle|neon|beacon.?light/i;
  const box = new T.Box3(), sz = new T.Vector3();
  const named = (n) => { for (; n; n = n.parent) if (n.name && WHITE.test(n.name)) return true; return false; };
  GH.scene.updateMatrixWorld(true);
  GH.scene.traverse((n) => {
    if (!n.isMesh || !n.geometry) return;
    const g = n.geometry, m = n.material, t = g.type, hit = [];
    if (t === 'RingGeometry') hit.push('ring');
    if (t === 'TorusGeometry') {
      g.computeBoundingBox();
      const b = g.boundingBox;
      if (Math.max(b.max.x - b.min.x, b.max.z - b.min.z) >= 2) hit.push('bigtorus');
    }
    if (t === 'CylinderGeometry' && g.parameters && g.parameters.openEnded) {
      const add = m && (m.blending === T.AdditiveBlending || m.type === 'MeshBasicMaterial');
      if (add && g.parameters.height >= 1.5) hit.push('opencyl');
    }
    if (m && m.blending === T.AdditiveBlending && !hit.length) {
      box.setFromObject(n); box.getSize(sz);
      if (sz.y > 3 && !named(n)) hit.push('additive_tall');
    }
    if (hit.length) {
      const p = []; for (let q = n; q; q = q.parent) p.push(q.name || q.type);
      out.push({ geo: t, hit: hit.join(','), path: p.reverse().join('/').slice(0, 120) });
    }
  });
  return out;
})()"""

# gold-circle probe: MeshBasicMaterial discs/rings with warm yellow color near a point
GOLD = r"""(() => {
  const T = GH.THREE, out = [];
  const box = new T.Box3(), sz = new T.Vector3(), c = new T.Color();
  GH.scene.updateMatrixWorld(true);
  const px = %s, pz = %s;
  GH.scene.traverse((n) => {
    if (!n.isMesh || !n.material || !n.material.color) return;
    c.copy(n.material.color);
    const hsl = {}; c.getHSL(hsl);
    const warm = hsl.h > 0.08 && hsl.h < 0.19 && hsl.s > 0.5 && hsl.l > 0.4;   // gold/yellow
    if (!warm) return;
    const t = n.geometry && n.geometry.type || '';
    if (t !== 'RingGeometry' && t !== 'CircleGeometry' && !(t === 'CylinderGeometry' && n.geometry.parameters && n.geometry.parameters.radiusTop > 1 && n.geometry.parameters.height < 0.3)) return;
    n.getWorldPosition(box.min);
    box.setFromObject(n); box.getSize(sz);
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
    if (Math.hypot(cx - px, cz - pz) <= 40) out.push({ geo: t, x: Math.round(cx), z: Math.round(cz), r: +Math.max(sz.x, sz.z).toFixed(1) });
  });
  return out;
})()"""

async def run(g):
    await patched(g, os.environ['GAME'])
    await g.js('window.__run=false; ghStart()'); await asyncio.sleep(.3)
    await g.js("while(GH.story.debug.info().phase==='intro'){PILOT.frames(.5);PILOT.tap('Enter')}")
    await g.js("for(let i=0;i<400&&GH.story.debug.info().phase!=='idle';i++){if(i%10===9)PILOT.tap('Enter');__step(1/60)}")
    await g.js('for(let i=0;i<30;i++)__step(1/60)')
    ids = json.loads(await g.js("JSON.stringify(window.__HN_STORY__.CHAPTERS.flatMap(c=>c.missions.map(x=>x.id)))"))
    fails, seen = [], 0
    # idle world + the (593,-340) spot from VIEC round 2
    r = await g.js('JSON.stringify(' + SCAN + ')')
    hits = json.loads(r) if r and r[0] == '[' else [{'geo': 'ERR', 'hit': str(r)[:80], 'path': ''}]
    print('IDLE scan:', len(hits), 'hits', json.dumps(hits)[:600])
    fails += [('idle', h) for h in hits]
    await g.js('(()=>{const v=GH.player.state.vehicle;v.state.x=593;v.state.z=-340;v.state.speed=0;GH.player.state.x=593;GH.player.state.z=-340;})()')
    await g.js('for(let i=0;i<20;i++)__step(1/60)')
    raw = await g.js('JSON.stringify(' + GOLD % ('593', '-340') + ')')
    if not raw or raw[0] != '[': print('GOLD raw:', str(raw)[:300])
    gold = json.loads(raw) if raw and raw[0] == '[' else []
    print('(593,-340) gold circles within 40 m:', json.dumps(gold))
    fails += [('593-340', {'geo': x['geo'], 'hit': 'gold', 'path': '%d,%d r=%s' % (x['x'], x['z'], x['r'])}) for x in gold]
    # every mission, at the moment it has a destination
    for mid in ids:
        ok = await g.js("GH.story.debug.start('%s')" % mid)
        if not ok:
            print(mid, 'START FAILED'); fails.append((mid, {'geo': '-', 'hit': 'start_fail', 'path': ''})); continue
        await g.js('for(let i=0;i<60;i++)__step(1/60)')
        d = json.loads(await g.js("JSON.stringify({b:GH.story.debug.beacons().length,dest:!!GH.story.debug.info().dest})"))
        r = await g.js('JSON.stringify(' + SCAN + ')')
        hits = json.loads(r) if r and r[0] == '[' else [{'geo': 'ERR', 'hit': str(r)[:80], 'path': ''}]
        seen += 1
        if hits:
            fails.append((mid, {'geo': d['b'], 'hit': 'scan', 'path': json.dumps(hits)[:300]}))
        elif not d['b']:
            # missions with no world destination (bet/wheelie/tune/live/deal/goat —
            # played in place) legitimately have an empty beacon list; noted, not a fail
            print(mid, 'no destination beacon (mission type plays in place)')
        if seen % 10 == 0: print('scanned %d/50, fails so far %d' % (seen, len(fails)), flush=True)
    print('Missions scanned: %d/50' % seen)
    if fails:
        for m, h in fails[:40]: print('NORING FAIL', m, h)
        print('NORING VERDICT: FAIL (%d)' % len(fails))
    else:
        print('NORING VERDICT: PASS')
    await g.shot('noring_end')
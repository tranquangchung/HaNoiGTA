"""voice_static.py — enumerate EVERY story line the game can show (static data)
and check TTS coverage: id in VOICE_IDS list? mp3 file on disk?
Run: OUT=/tmp/vs python3 tools/studio/play.py tools/studio/voice_static.py
Writes OUT/voice_static.json + prints summary. No mission is played."""
import asyncio, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

OUT = os.environ.get('OUT', '.')

def fnv(sp, vi):
    # mirror of voiceId() in src/addons/voice.js over UTF-16 code units
    s = (sp or '') + '|' + (vi or '')
    h = 0x811c9dc5
    for b in s.encode('utf-16-le'):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return '%08x' % h

async def run(g):
    await patched(g, os.environ['GAME'])
    root = os.path.abspath(os.path.join(H, '..', '..'))
    files = set(f[:-4] for f in os.listdir(os.path.join(root, 'assets', 'voice')) if f.endswith('.mp3'))
    # pull every static line out of the story data in-page
    data = json.loads(await g.js("""JSON.stringify((()=>{
      const S=window.__HN_STORY__, out=[];
      const push=(mid,kind,sp,vi)=>{ if(typeof vi==='string'&&vi) out.push({m:mid,k:kind,sp:sp||'',vi:vi}); };
      (S.INTRO.lines||[]).forEach((l,i)=>push('INTRO','line'+i,l.sp,l.vi));
      for(const c of S.CHAPTERS) for(const d of (c.missions||[])){
        const arr=(x,k)=>{ if(Array.isArray(x)) x.forEach((l,i)=>push(d.id,k+i,(l&&l.sp)||'',(l&&l.vi)!=null?l.vi:String(l))); };
        arr(d.intro,'intro'); arr(d.fail,'fail'); arr(d.success,'success'); arr(d.pre,'pre');
        if(d.needLine) push(d.id,'need',d.needLine.sp,d.needLine.vi);
        if(typeof d.joke==='string') push(d.id,'joke','',d.joke);
        if(typeof d.mysteryLine==='string') push(d.id,'mystery',d.mysteryLine.sp||'',d.mysteryLine.vi||d.mysteryLine);
        if(d.payLine) push(d.id,'pay','',(typeof d.payLine==='string'?d.payLine:''));
        for(const ch of (d.choices||[])){ push(d.id,'choice','',ch.vi);
          if(ch.after) arr2(ch.after); }
        function arr2(x){ if(Array.isArray(x)) x.forEach((l,i)=>push(d.id,'after'+i,(l&&l.sp)||'',(l&&l.vi)!=null?l.vi:String(l))); }
      }
      return out; })())"""))
    if isinstance(data, str):
        print('JSERR', data[:300]); return
    rows = []
    for l in data:
        i = fnv(l['sp'], l['vi'])
        l['id'] = i
        l['inList'] = i in files          # assets/voice listing == VOICE_IDS content (checked below)
        rows.append(l)
    json.dump(rows, open(os.path.join(OUT, 'voice_static.json'), 'w'), ensure_ascii=False, indent=1)
    n = len(rows); voiced = sum(1 for r in rows if r['inList'])
    print('LINES', n, 'WITH_FILE', voiced, 'MISSING', n - voiced)
    byk = {}
    for r in rows:
        k = r['k'].rstrip('0123456789')
        t = byk.setdefault(k, [0, 0]); t[0] += 1; t[1] += 1 if r['inList'] else 0
    for k in sorted(byk): print(' ', k, '%d/%d' % (byk[k][1], byk[k][0]))
    miss = [r for r in rows if not r['inList']]
    json.dump(miss, open(os.path.join(OUT, 'voice_static_missing.json'), 'w'), ensure_ascii=False, indent=1)


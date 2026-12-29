"""voice_analyze.py — merge the 10 tour parts + static data into the A1/A2/A3
tables: per-line voiced? latency? cut? silent-line reasons (a)-(g).
Run: python3 -I tools/studio/voice_analyze.py [datadir]  (default ../anh/vs)"""
import json, os, re, sys, glob

D = sys.argv[1] if len(sys.argv) > 1 else '../anh/vs'

def fnv(sp, vi):
    s = (sp or '') + '|' + (vi or '')
    h = 0x811c9dc5
    for b in s.encode('utf-16-le'):
        h = ((h ^ b) * 0x01000193) & 0xFFFFFFFF
    return '%08x' % h

static = json.load(open(os.path.join(D, 'voice_static.json')))
files = set(fnv(r['sp'], r['vi']) for r in static if r['inList'])
bytext = {}
for r in static:
    bytext.setdefault((r['sp'], r['vi']), r['id'])

# ---- collect tour records -------------------------------------------------
says, shown, aus, toasts, missions = [], [], [], [], {}
for f in sorted(glob.glob(os.path.join(D, 'voice_tour_*_*.json'))):
    d = json.load(open(f))
    for v in d.get('V', []):
        if v['k'] == 'say' and v.get('vi'): says.append(v)
        elif v['k'] == 'shown': shown.append(v)
    for iv in (d.get('intro') or {}).get('V', []):
        if iv['k'] == 'say' and iv.get('vi'): says.append(iv)
    for iu in (d.get('intro') or {}).get('AU', []): aus.append(iu)
    aus += d.get('AU', []); toasts += d.get('TO', [])
    for m in d.get('missions', []): missions[m['id']] = m

au_by_key = {}
for a in aus:
    au_by_key.setdefault(a['id'], []).append(a)

# ---- A1/A2: per say record -------------------------------------------------
rows = []
for v in says:
    a = None
    if v.get('au') is not None:
        cand = [x for x in aus if x.get('t0') and v['t'] and abs(x['t0'] - v['t']) < 400 and x['id'] == v['id']]
        a = cand[0] if cand else (au_by_key.get(v['id'], [None])[-1] if au_by_key.get(v['id']) else None)
    started = bool(a and a['play'] >= 0)
    lat = (a['play'] - a['t0']) if started else None
    whole = False; cutr = None
    if a:
        if a['end'] >= 0: whole = True
        if a['cut'] and a['cut'].get('d'):
            cutr = a['cut']['ct'] / a['cut']['d']
            if cutr >= 0.95 and not whole: whole = True
    rows.append({'m': v['m'], 'sp': v['sp'], 'vi': v['vi'], 'id': v['id'],
                 'has': v['has'], 'ret': v['ret'], 'started': started,
                 'lat': lat, 'whole': whole, 'cutr': round(cutr, 2) if cutr is not None else None})

n = len(rows)
voiced = [r for r in rows if r['has']]
started = [r for r in voiced if r['started']]
whole = [r for r in started if r['whole']]
lats = sorted(r['lat'] for r in started if r['lat'] is not None)
print('TOUR SAYS', n, '| has-file', len(voiced), '| started', len(started),
      '| whole', len(whole))
if lats:
    p = lambda q: lats[min(len(lats) - 1, int(q * len(lats)))]
    print('latency ms p10/p50/p90/max:', p(.1), p(.5), p(.9), lats[-1])
cutmid = [r for r in started if not r['whole'] and r['cutr'] is not None and r['cutr'] < 0.95]
print('cut short (<95%):', len(cutmid))

# ---- silent lines: say called but no file ---------------------------------
silent_has = [r for r in rows if not r['has']]
print('SAYS WITHOUT FILE:', len(silent_has))
seen = set()
for r in silent_has:
    k = (r['sp'], r['vi'])
    if k in seen: continue
    seen.add(k)
    print('  miss', r['m'], '|', r['sp'], '|', r['vi'][:70])

# ---- shown but never said (voice.say never reached) ------------------------
said = set((r['sp'], r['vi']) for r in rows)
nosay = {}
for v in shown:
    k = (v['sp'], v['vi'])
    if k not in said and k[1]:
        nosay.setdefault(k, v['m'])
print('SHOWN-BUT-NEVER-SAID (unique):', len(nosay))
for k, m in list(nosay.items())[:40]:
    print('  nosay', m, '|', k[0], '|', k[1][:70])

# ---- reason (c) probe: text/speaker variants of missing lines match a file?
def variants(sp, vi):
    t = vi.strip()
    out = set()
    for tt in {t, re.sub(r'[.!?…]+$', '', t).strip(), re.sub(r'\s+', ' ', t)}:
        for ssp in {sp, '', sp.replace('ông ', '').replace('bà ', ''), (sp or '').title()}:
            out.add((ssp, tt))
    return out

stat_miss = [r for r in static if not r['inList']]
c_hits = []
for r in stat_miss:
    for (ssp, tt) in variants(r['sp'], r['vi']):
        i = fnv(ssp, tt)
        if i in files and (ssp, tt) != (r['sp'], r['vi']):
            c_hits.append((r['m'], r['k'], r['sp'], r['vi'], ssp, tt))
            break
print('STATIC MISSING:', len(stat_miss), '| variant-match (reason c):', len(c_hits))
for h in c_hits[:30]:
    print('  c?', h[0], h[1], '|', h[2], '|', h[3][:60], '=>', h[4], '|', h[5][:60])

# ---- reason (b): placeholders ---------------------------------------------
b = [r for r in stat_miss if re.search(r'\{[A-Z]\}', r['vi'])]
print('STATIC MISSING with {X} placeholders (reason b):', len(b))
for r in b: print('  b', r['m'], r['k'], '|', r['sp'], '|', r['vi'][:70])

# ---- reason (a): the rest --------------------------------------------------
kinds = {}
for r in stat_miss:
    k = re.sub(r'\d+$', '', r['k'])
    kinds.setdefault(k, []).append(r)
for k in sorted(kinds): print('  missing kind', k, len(kinds[k]))

json.dump({'rows': rows, 'silent_has': len(silent_has),
           'nosay': {'|'.join(k): m for k, m in nosay.items()},
           'c_hits': c_hits, 'stat_miss': len(stat_miss)},
          open(os.path.join(D, 'voice_analysis.json'), 'w'), ensure_ascii=False, indent=1)
print('WROTE', os.path.join(D, 'voice_analysis.json'))
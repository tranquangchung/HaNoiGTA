"""voice_thieu.py — export thieu_tieng.json (VIEC mục C): every line WITHOUT
voice, reason (a) never recorded or (b) text varies at runtime, with speaker,
verbatim text, source file:line and mission. Run: python3 -I tools/studio/voice_thieu.py"""
import json, os, re, glob

D = os.environ.get('OUT', '../anh/vs')
SRC = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src'))

static = json.load(open(os.path.join(D, 'voice_static.json')))
an = json.load(open(os.path.join(D, 'voice_analysis.json')))

texts = {}
for f in glob.glob(os.path.join(SRC, '**', '*.js'), recursive=True):
    try: texts[os.path.relpath(f, SRC)] = open(f, encoding='utf-8').read()
    except Exception: pass

def locate(vi):
    """file:line of a verbatim line in src; probe head and tail (money varies)"""
    probe = re.sub(r'\s+', ' ', vi).strip()
    cands = [probe[:n] for n in (40, 30, 22, 14)] + [probe[-n:] for n in (40, 30, 22, 14) if len(probe) > n]
    for chunk in cands:
        if len(chunk) < 12: continue
        for f, t in texts.items():
            i = t.find(chunk)
            if i >= 0:
                return f, t.count('\n', 0, i) + 1
    return None, None

# story_pay.js: mission -> {P} template (the runtime money lines)
PAY = {}
pay_src = texts.get('addons/story_pay.js', '')
for i, ln in enumerate(pay_src.split('\n'), 1):
    m = re.match(r"\s*(ch\w+):\s*'(.*)',\s*$", ln)
    if m: PAY[m.group(1)] = (m.group(2), i)

def pay_match(mid, vi):
    t = PAY.get(mid)
    if not t: return None
    tpl, ln = t
    if '{P}' not in tpl: return None
    head, tail = tpl.split('{P}')
    if vi.startswith(head) and vi.endswith(tail) and len(vi) >= len(head) + len(tail):
        return ('{P} = dong(pay||cost) — số tiền thay đổi', ln, tpl)
    return None

def classify(sp, vi, kind='', mid=None):
    """(a) never recorded, (b) runtime-varying text (money/{X} placeholders)"""
    if re.search(r'\{[A-Z]\}', vi):
        return 'b', re.findall(r'\{[A-Z]\}', vi), None
    pm = pay_match(mid, vi) if mid else None
    if pm: return 'b', [pm[0]], (pm[2], pm[1])
    f, ln = locate(vi)
    if f:  # the exact text sits in src as a literal -> static, just not recorded
        return 'a', [], (f, ln)
    if '₫' in vi or re.search(r'\d', vi):
        return 'b', sorted(set(re.findall(r'\d[\d.,]*\s?(?:₫|nghìn|k\b|triệu)?', vi))), None
    return 'a', [], None

out = {}
for r in static:
    if r['inList']: continue
    reason, chg, loc = classify(r['sp'], r['vi'], r['k'], r['m'])
    f, ln = loc if loc else locate(r['vi'])
    out['%s|%s' % (r['sp'], r['vi'])] = {'reason': reason, 'changing': chg, 'speaker': r['sp'],
        'text': r['vi'], 'file': f, 'line': ln, 'mission': r['m'], 'kind': r['k'], 'src': 'static'}
for r in an['rows']:
    if r['has'] or not r['vi'].strip(): continue
    key = '%s|%s' % (r['sp'], r['vi'])
    if key in out: continue
    mid = re.sub(r'_[WF]$', '', r['m'])
    reason, chg, loc = classify(r['sp'], r['vi'], 'runtime', mid)
    f, ln = loc if loc else locate(r['vi'])
    if not f and 'đã trả' in r['vi']:
        f, ln = 'addons/story.js', 2450   # generic 'Minh đã trả {P}.' fallback
    out[key] = {'reason': reason, 'changing': chg, 'speaker': r['sp'], 'text': r['vi'],
        'file': f, 'line': ln, 'mission': mid, 'kind': 'runtime', 'src': 'tour'}
rows = list(out.values())
json.dump(rows, open(os.path.join(D, 'thieu_tieng.json'), 'w'), ensure_ascii=False, indent=1)
na = sum(1 for r in rows if r['reason'] == 'a')
nb = sum(1 for r in rows if r['reason'] == 'b')
nf = sum(1 for r in rows if not r['file'])
print('THIEU lines', len(rows), '| reason a', na, '| reason b', nb, '| not located', nf)
for r in rows:
    if not r['file']: print('  NOLOC', r['reason'], r['mission'], r['kind'], '|', r['text'][:70])
print('WROTE', os.path.join(D, 'thieu_tieng.json'))
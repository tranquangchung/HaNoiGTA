"""ban_thu.py <built release dir> <src dir>: add the mission picker to a TEST build."""
import glob, json, re, sys
D, SRC = sys.argv[1:3]
rows = {}
for f in glob.glob(SRC + '/addons/story*.js'):
    for a, n, t in re.findall(r"id: '(ch\d+m\d+)', num: (\d+), title: '([^']+)'", open(f).read()): rows[int(n)] = [a, t]
hrs = {a: float(h) for a, h in re.findall(r"(ch\d+m\d+): \[[\d.]+, [\d.]+, ([\d.]+)\]", open(SRC + '/addons/story_pay.js').read())}
assert sorted(rows) == list(range(1, 51)), sorted(rows)
M = [[n, a, t.replace('📒', '').strip(), hrs.get(a, 9)] for n, (a, t) in sorted(rows.items())]
js = open(__file__.replace('.py', '.js')).read().replace('/*M*/[]', json.dumps(M, ensure_ascii=False))
open(D + '/ban_thu.js', 'w').write(js)
h = open(D + '/index.html').read(); assert h.count('</body>') == 1
if 'ban_thu.js' not in h: open(D + '/index.html', 'w').write(h.replace('</body>', '<script src="./ban_thu.js"></script>\n</body>'))
print('OK', len(M), 'nhiem vu;', len(hrs), 'co gio')

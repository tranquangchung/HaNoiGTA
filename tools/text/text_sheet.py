#!/usr/bin/env python3
"""All Vietnamese text of the game in one Excel file, and back.
  text_sheet.py export OUT.xlsx     left column = text now, right column = your version (blank = keep)
  text_sheet.py apply  FILE.xlsx    write the filled right cells into src/  (add --dry to only list them)
A line glued together from pieces in the code shows the changing parts as {1} {2}: keep them."""
import re, sys, glob, hashlib, os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
VN = re.compile('[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]', re.I)
TAG = re.compile(r'\{(\d+)\}')

def tokens(t):
    """(kind, start, end) of strings 's', templates 't'; comments go to 'c'."""
    i, n, out, last = 0, len(t), [], ''
    while i < n:
        c = t[i]
        if t.startswith('//', i):
            j = t.find('\n', i); j = n if j < 0 else j; out.append(('c', i, j)); i = j; continue
        if t.startswith('/*', i):
            j = t.find('*/', i) + 2; out.append(('c', i, j)); i = j; continue
        if c in '\'"':
            j = i + 1
            while t[j] != c: j += 2 if t[j] == '\\' else 1
            out.append(('s', i, j + 1)); i = j + 1; last = c; continue
        if c == '`':
            j, d = i + 1, 0
            while d or t[j] != '`':
                if t[j] == '\\': j += 2; continue
                if t.startswith('${', j): d += 1; j += 2; continue
                if d and t[j] == '{': d += 1
                if d and t[j] == '}': d -= 1
                j += 1
            out.append(('t', i, j + 1)); i = j + 1; last = c; continue
        if c == '/' and (last in '(,=:[!&|?{};+' or t[max(0, i - 7):i].strip().endswith('return')):
            j, cl = i + 1, False
            while t[j] != '/' or cl:
                if t[j] == '\\': j += 1
                elif t[j] == '[': cl = True
                elif t[j] == ']': cl = False
                j += 1
            i = j + 1; last = '/'; continue
        if not c.isspace(): last = c
        i += 1
    return out

def unesc(s): return (re.sub(r'\\(u[0-9a-fA-F]{4}|.)', lambda m: '\n' if m[1] == 'n' else chr(int(m[1][1:], 16)) if m[1][0] == 'u' and len(m[1]) == 5 else m[1], s, flags=re.S)).encode('utf-16', 'surrogatepass').decode('utf-16')
def esc(s, q): return s.replace('\\', '\\\\').replace(q, '\\' + q).replace('\n', '\\n').replace('${', '\\${' if q == '`' else '${')

EXPR = re.compile(r'[\w.$\s()\[\]*/%|&?:<>=!,\-]*')
def glue(t, a, b):
    """is t[a:b] just `+ expr +` (or `+`) between two strings of one text?"""
    g = t[a:b].strip()
    if not g.startswith('+') or not g.endswith('+'): return False
    depth = 0
    for ch in g:
        if ch in '([': depth += 1
        elif ch in ')]':
            depth -= 1
            if depth < 0: return False
        elif ch in ',;{}' and depth == 0: return False
    return depth == 0 and len(g) < 160

def texts(path):
    """[{start, parts:[(quote, s, e, literal)], shown}] in file order"""
    t = open(path, encoding='utf-8').read()
    tk = tokens(t); toks = [x for x in tk if x[0] != 'c']; com = [(a, t[a:b]) for k, a, b in tk if k == 'c']
    out, i = [], 0
    while i < len(toks):
        j = i
        while j + 1 < len(toks) and glue(t, toks[j][2], toks[j + 1][1]): j += 1
        segs, shown, k = [], '', 0           # seg: (a, b, quote) of plain text in the source
        for q in range(i, j + 1):
            kind, a, b = toks[q]
            if q > i and t[toks[q - 1][2]:a].strip() != '+': k += 1; shown += '{%d}' % k; segs.append(None)
            if kind == 's': segs.append((a + 1, b - 1, t[a])); shown += unesc(t[a + 1:b - 1])
            else:
                p = a + 1
                while True:
                    m = t.find('${', p, b - 1)
                    e = b - 1 if m < 0 else m
                    segs.append((p, e, '`')); shown += unesc(t[p:e])
                    if m < 0: break
                    d, p = 1, m + 2
                    while d: d += {'{': 1, '}': -1}.get(t[p], 0); p += 1
                    k += 1; shown += '{%d}' % k; segs.append(None)
        before = t[max(0, toks[i][1] - 90):toks[i][1]]
        if VN.search(shown) and not re.search(r'console\.\w+\([^;]*$', before) and not re.search(r'\ben: *$', before) and '{display' not in shown and 'position:' not in shown and not re.search(r'</?\w+[ >]', shown):
            out.append({'start': toks[i][1], 'segs': segs, 'shown': shown})
        i = j + 1
    return t, out, com

def rid(path, shown): return os.path.basename(path)[:-3] + '#' + hashlib.sha1(shown.encode()).hexdigest()[:10]

KEYS = {'intro': 'Mở đầu', 'objective': 'Mục tiêu', 'success': 'Khi thắng', 'fail': 'Khi thua', 'joke': 'Câu hài cuối', 'captions': 'Bài đăng Facebook',
        'choices': 'Lựa chọn', 'giver': 'Người giao việc', 'title': 'Tên nhiệm vụ', 'params': 'Lúc chơi', 'quote': 'Câu mở chương', 'hosoVi': 'Sổ phạt', 'oneLeft': 'Khi thắng'}
def label(t, start):
    pre = t[max(0, start - 220):start]
    m = re.search(r"sp: *(?:'([^']*)'|\"([^\"]*)\"|(\w+)\([^)]*\)|(\w+)), *vi: *$", pre)
    if m: return (m[1] if m[1] is not None else m[2] or 'Người nói') or '(dẫn truyện)'
    if re.search(r"(\bsp|speaker): *$", pre): return 'Tên người nói'
    if re.search(r'toast\([^;]*$', pre): return 'Thông báo'
    if re.search(r"\b(q|c): *$", pre): return 'Câu hỏi'
    if re.search(r"rep: *$", pre): return 'Câu đáp'
    if re.search(r"CAP\([^;]*$|text: *$", pre): return 'Bài đăng Facebook'
    return ''
def mission_defs(t):
    ms = [(m.start(), m[1], int(m[2]), unesc(m[3])) for m in re.finditer(r"id: '(ch\d+m(\d+))', num: \d+, title: '((?:[^'\\]|\\.)*)'", t)]
    return ms
def missions():
    """num -> (title, type)"""
    r = {}
    for p in glob.glob(ROOT + '/src/addons/story*.js'):
        t = open(p, encoding='utf-8').read()
        for a, i, n, ti in mission_defs(t):
            ty = re.search(r"type: '(\w+)'", t[a:a + 400]); r[n] = (ti, ty and ty[1])
    return r

def rows():
    M = missions(); files = sorted(glob.glob(ROOT + '/src/**/*.js', recursive=True)); res = []
    for p in files:
        t, tx, com = texts(p); name = os.path.basename(p)[:-3]
        story = name.startswith('story') and name != 'story'
        ch = 1 if name == 'story_data' else int(name[8:]) if re.match(r'story_ch\d+$', name) else 11 if name == 'story_ending' else None
        defs = mission_defs(t); seen = set()
        for x in tx:
            i = rid(p, x['shown'])
            if i in seen: continue
            seen.add(i); num = None; kind = label(t, x['start'])
            d = [m for m in defs if m[0] <= x['start']]
            if d:
                num = d[-1][2]
                body = t[d[-1][0]:x['start']]
                k = re.findall(r'\n {6}(\w+):', '\n' + body); k = [q for q in k if q in KEYS]
                part = KEYS[k[-1]] if k else 'Tên nhiệm vụ'
            elif ch and ch < 11:
                nums = [n for n in M if (n - 1) // 5 + 1 == ch]
                for a, c in reversed([c for c in com if c[0] < x['start']]):
                    m = [int(v) for v in re.findall(r'(?:^// (?:-+ )?|\bm)(\d{1,2})(?=[.: ]|$)', c.strip()) if int(v) in nums]
                    if m: num = m[0]; break
                part = 'Lúc chơi'
            else: part = ''
            res.append(dict(id=i, file=name, ch=ch, num=num, title=M[num][0] if num in M else '', part=part, who=kind, text=x['shown'], start=x['start']))
    return res

AREA = {'50_hud': 'Màn hình, bảng, menu', '51_mmenu': 'Màn hình, bảng, menu', 'help': 'Hướng dẫn', 'tips': 'Hướng dẫn', 'settings': 'Hướng dẫn', 'talklog': 'Hướng dẫn',
        'feed': 'Facebook (mạng xã hội)', 'feedui': 'Facebook (mạng xã hội)', 'phay': 'Facebook (mạng xã hội)', 'phone': 'Điện thoại', 'radio': 'Đài', 'life': 'Quán ăn, mua bán', 'life_data': 'Quán ăn, mua bán',
        'trade': 'Quán ăn, mua bán', 'trade_data': 'Quán ăn, mua bán', '40_missions': 'Nhiệm vụ phụ', 'achieve': 'Thành tựu', 'garage': 'Tiệm độ xe'}

def export(out):
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.worksheet.datavalidation import DataValidation
    R = rows(); wb = Workbook(); F = 'Arial'; thin = Side(style='thin', color='D9D9D9')
    hd = PatternFill('solid', fgColor='1F3A5F'); inp = PatternFill('solid', fgColor='FFF9DB'); band = PatternFill('solid', fgColor='E8EEF6')
    g = wb.active; g.title = 'Cách dùng'; g.column_dimensions['A'].width = 46; g.column_dimensions['B'].width = 60; g.sheet_view.showGridLines = False
    for k, line in enumerate(['Chữ trong game HaNoiGTA', 'Cột bên trái là câu đang có trong game. Cột vàng bên phải là chỗ để sửa.', 'Để trống cột vàng = giữ nguyên câu cũ.',
        'Chỗ có {1}, {2} là số hoặc tên game tự điền vào (tiền, số mét, tên người). Khi sửa, giữ lại các dấu này.', 'Muốn xóa hẳn một câu thì ghi: XOA',
        'Không sửa cột "Mã" và đừng đổi cột "Câu trong game": máy dựa vào đó để tìm đúng câu.', 'Mỗi chương một trang. Chữ ngoài nhiệm vụ nằm ở các trang cuối.'], 1):
        g.cell(k, 1, line).font = Font(name=F, size=16 if k == 1 else 11, bold=k == 1)
    g.cell(9, 1, 'Ví dụ: câu trong game').font = g.cell(9, 2, 'Câu mày sửa').font = Font(name=F, bold=True)
    g.cell(10, 1, 'Nhanh lên con nhé, bánh nguội là khách trả lại hết đấy!').font = Font(name=F); g.cell(10, 2, 'Nhanh chân lên con, bánh nguội là khách chê ỉu đấy!').font = Font(name=F); g.cell(10, 2).fill = inp
    for c in (g.cell(10, 1), g.cell(10, 2)): c.alignment = Alignment(wrap_text=True, vertical='top')
    pages = {}
    for r in R:
        if r['ch'] == 11: n = 'Kết'
        elif r['ch']: n = 'Chương %d' % r['ch']
        elif r['file'] == 'story': n = 'Nhiệm vụ (chung)'
        else: n = AREA.get(r['file'], 'Việc vặt và thành phố')
        pages.setdefault(n, []).append(r)
    order = ['Chương %d' % i for i in range(1, 11)] + ['Kết', 'Nhiệm vụ (chung)']; order += sorted(k for k in pages if k not in order)
    PO = list(KEYS.values()); rank = {'Tên nhiệm vụ': 0, 'Người giao việc': 1, 'Mở đầu': 2, 'Mục tiêu': 3, 'Lựa chọn': 4, 'Lúc chơi': 5, 'Khi thắng': 6, 'Câu hài cuối': 7, 'Khi thua': 8, 'Bài đăng Facebook': 9}
    for n in order:
        rs = pages.get(n)
        if not rs: continue
        rs.sort(key=lambda r: (r['num'] or 0, rank.get(r['part'], 5), r['file'], r['start']) if r['ch'] else (0, 0, r['file'], r['start']))
        w = wb.create_sheet(n); w.append(['Nhiệm vụ' if rs[0]['ch'] else 'Thuộc phần', 'Lúc nào', 'Ai nói', 'Câu trong game', 'Câu mày sửa (trống = giữ nguyên)', 'Mã'])
        for c in w[1]: c.font = Font(name=F, bold=True, color='FFFFFF'); c.fill = hd; c.alignment = Alignment(vertical='center', wrap_text=True)
        prev, shade = None, False
        for r in rs:
            head = '%d. %s' % (r['num'], r['title']) if r['num'] else ('Cả chương' if r['ch'] else r['file'])
            if head != prev: shade = not shade; prev = head
            w.append([head, r['part'], r['who'], None, None, r['id']]); row = w.max_row
            c = w.cell(row, 4); c.value = r['text']; c.data_type = 's'
            for k in range(1, 7):
                c = w.cell(row, k); c.font = Font(name=F, size=9 if k == 6 else 11, color='999999' if k == 6 else '000000')
                c.alignment = Alignment(wrap_text=k in (1, 3, 4, 5), vertical='top'); c.border = Border(bottom=thin)
                if k == 5: c.fill = inp; c.number_format = '@'
                elif shade and k < 4: c.fill = band
            ln = max(-(-len(r['text']) // 62) + r['text'].count('\n'), -(-len(head) // 22), 1); w.row_dimensions[row].height = 15 * ln + 4
        for k, v in zip('ABCDEF', (24, 17, 20, 64, 64, 24)): w.column_dimensions[k].width = v
        w.freeze_panes = 'E2'; w.auto_filter.ref = 'A1:F%d' % w.max_row; w.row_dimensions[1].height = 24
        w.page_setup.orientation = 'landscape'; w.page_setup.fitToWidth = 1; w.page_setup.fitToHeight = 0; w.sheet_properties.pageSetUpPr.fitToPage = True
    wb.save(out); print(len(R), 'câu,', len(wb.sheetnames) - 1, 'trang:', {n: len(pages[n]) for n in order if n in pages})

def apply(xl, dry):
    from openpyxl import load_workbook
    want, bad = {}, []
    for w in load_workbook(xl):
        if w.cell(1, 6).value != 'Mã': continue
        for r in w.iter_rows(min_row=2, values_only=True):
            new = r[4]
            if new is None or not str(new).strip() or not r[5]: continue
            new = str(new).strip('\n')
            if new != r[3]: want[r[5]] = ('' if new.strip() == 'XOA' else new, r[3])
    done = set()
    for p in sorted(glob.glob(ROOT + '/src/**/*.js', recursive=True)):
        t, tx, _ = texts(p); ed = []
        for x in tx:
            i = rid(p, x['shown'])
            if i not in want: continue
            new, old = want[i]
            if new: new = re.match(r'\s*', x['shown'])[0] + new.strip() + re.search(r'\s*$', x['shown'])[0]      # spaces at the ends are easy to lose in Excel
            pieces = TAG.split(new); segs = x['segs']; holes = [k for k, s in enumerate(segs) if s is None]
            if new == '': pieces = [''] if not holes else pieces
            if (new or holes) and [int(v) for v in pieces[1::2]] != list(range(1, len(holes) + 1)):
                bad.append((i, 'thiếu hoặc đảo chỗ {1}, {2}', old, new)); done.add(i); continue
            groups, cur = [], []
            for s in segs:
                if s is None: groups.append(cur); cur = []
                else: cur.append(s)
            groups.append(cur); ok = True
            for gr, txt in zip(groups, pieces[0::2]):
                if not gr:
                    if txt: ok = False
                    continue
                for k, (a, b, q) in enumerate(gr): ed.append((a, b, esc(txt, q) if k == 0 else ''))
            if not ok: bad.append((i, 'không chèn chữ được vào chỗ này', old, new)); 
            else: print('SỬA', i, '\n   cũ:', x['shown'], '\n   mới:', new or '(xóa)')
            done.add(i)
        if ed and not dry:
            for a, b, s in sorted(ed, reverse=True): t = t[:a] + s + t[b:]
            open(p, 'w', encoding='utf-8').write(t)
    for i in want.keys() - done: bad.append((i, 'câu này không còn trong game', want[i][1], want[i][0]))
    for b in bad: print('CHƯA SỬA ĐƯỢC', *b, sep=' | ')
    print(len(done) - sum(b[0] in done for b in bad), 'câu đã sửa,', len(bad), 'câu chưa sửa được')

if __name__ == '__main__':
    if len(sys.argv) < 3: sys.exit(__doc__)
    export(sys.argv[2]) if sys.argv[1] == 'export' else apply(sys.argv[2], '--dry' in sys.argv)

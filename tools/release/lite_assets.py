#!/usr/bin/env python3
"""Builds assets/lite/: the smaller files the game really downloads.

  python3 tools/release/lite_assets.py            (needs Pillow and numpy)

Sources stay untouched in assets/pbr, assets/characters and assets/hdri; the
release (build.sh) ships assets/lite and leaves the replaced sources out.
  pbr/<id>_diff.webp, _nor.webp   colour and normal map, WebP
  pbr/<id>_orm.webp               AO in red, roughness in green: one texture
  characters/<fam>/<name>.glb     no texture coordinates or vertex colours
                                  (the loader drops them), byte weights/normals
  characters/anims.glb            the 9 clips the game plays out of 46
  hdri/<name>.hdr                 half size: feeds only a blurred reflection map
"""
import json, os, struct
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'assets'))
OUT = os.path.join(ROOT, 'lite')

# ---- textures: id -> (colour size or 0 when unused, normal size, orm size) ----
PBR = {
    'asphalt_proc': (1024, 1024, 512), 'brick_pavement_02': (1024, 1024, 512),
    'wood_planks_dirt': (512, 512, 256), 'rusty_corrugated_iron': (512, 512, 256),
    'rusty_metal_sheet': (0, 512, 256), 'worn_plaster_wall': (512, 512, 256),
}

def tex():
    os.makedirs(OUT + '/pbr', exist_ok=True)
    for pid, (d, n, o) in PBR.items():
        src = lambda k: Image.open(f'{ROOT}/pbr/{pid}/{pid}_{k}_1k.jpg')
        def put(im, size, name, q):
            if im.size[0] != size: im = im.resize((size, size), Image.LANCZOS)
            im.save(f'{OUT}/pbr/{pid}_{name}.webp', quality=q, method=6)
        if d: put(src('diff').convert('RGB'), d, 'diff', 82)
        put(src('nor_gl').convert('RGB'), n, 'nor', 92)
        ao, ro = src('ao').convert('L'), src('rough').convert('L')
        put(Image.merge('RGB', (ao, ro, ro)), o, 'orm', 84)

# ---- glTF ----
COMP = {5120: 'i1', 5121: 'u1', 5122: 'i2', 5123: 'u2', 5125: 'u4', 5126: 'f4'}
NUM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def load(path):
    b = open(path, 'rb').read()
    if path.endswith('.glb'):
        n = struct.unpack('<I', b[12:16])[0]
        return json.loads(b[20:20 + n]), b[28 + n:]
    j = json.loads(b)
    return j, open(os.path.join(os.path.dirname(path), j['buffers'][0]['uri']), 'rb').read()

def read(j, buf, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    t, k = np.dtype('<' + COMP[a['componentType']]), NUM[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or t.itemsize * k
    raw = np.frombuffer(buf, 'u1')
    idx = o + np.arange(a['count'])[:, None] * st + np.arange(t.itemsize * k)[None]
    return raw[idx].tobytes(), np.frombuffer(raw[idx].tobytes(), t).reshape(a['count'], k)

class Writer:
    def __init__(s, j): s.j = j; s.buf = bytearray(); s.acc = []; s.views = []; s.seen = {}
    def add(s, arr, typ, ct, norm=False, extra=None, target=None):
        data = arr.tobytes(); key = (data, typ, ct, norm)
        if key in s.seen: return s.seen[key]
        while len(s.buf) % 4: s.buf.append(0)
        v = {'buffer': 0, 'byteOffset': len(s.buf), 'byteLength': len(data)}
        if target: v['target'] = target
        s.buf += data; s.views.append(v)
        a = {'bufferView': len(s.views) - 1, 'componentType': ct, 'count': len(arr), 'type': typ}
        if norm: a['normalized'] = True
        a.update(extra or {}); s.acc.append(a)
        s.seen[key] = len(s.acc) - 1
        return s.seen[key]
    def save(s, path):
        while len(s.buf) % 4: s.buf.append(0)
        s.j['accessors'] = s.acc; s.j['bufferViews'] = s.views; s.j['buffers'] = [{'byteLength': len(s.buf)}]
        t = json.dumps(s.j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(t) + len(s.buf)) + struct.pack('<I4s', len(t), b'JSON') + t
                               + struct.pack('<I4s', len(s.buf), b'BIN\0') + bytes(s.buf))

def minmax(a): return {'min': a.min(0).tolist(), 'max': a.max(0).tolist()}

def body(src, dst):
    j, buf = load(src); w = Writer(j)
    for m in j['meshes']:
        for p in m['primitives']:
            at, new = p['attributes'], {}
            pos = read(j, buf, at['POSITION'])[1].astype('<f4')
            new['POSITION'] = w.add(pos, 'VEC3', 5126, extra=minmax(pos), target=34962)
            # normals as 4 bytes: x y z + padding, read back as VEC4 by the loader fix in 35_chars.js
            nor = read(j, buf, at['NORMAL'])[1]
            q = np.zeros((len(nor), 4), 'i1'); q[:, :3] = np.clip(np.round(nor * 127), -127, 127)
            new['_NORMAL8'] = w.add(q, 'VEC4', 5120, True, target=34962)
            a = j['accessors'][at['WEIGHTS_0']]; wt = read(j, buf, at['WEIGHTS_0'])[1].astype('f8')
            if a['componentType'] != 5126: wt /= np.iinfo(COMP[a['componentType']]).max
            wt /= np.maximum(wt.sum(1, keepdims=True), 1e-9)
            u = np.floor(wt * 255).astype(int); rest = 255 - u.sum(1)
            u[np.arange(len(u)), wt.argmax(1)] += rest
            new['WEIGHTS_0'] = w.add(u.astype('u1'), 'VEC4', 5121, True, target=34962)
            jt = read(j, buf, at['JOINTS_0'])[1]; assert jt.max() < 256
            new['JOINTS_0'] = w.add(jt.astype('u1'), 'VEC4', 5121, target=34962)
            p['attributes'] = new
            if 'indices' in p:
                ix = read(j, buf, p['indices'])[1]; big = ix.max() > 65535
                p['indices'] = w.add(ix.astype('<u4' if big else '<u2'), 'SCALAR', 5125 if big else 5123, target=34963)
    for s in j.get('skins', []):
        s['inverseBindMatrices'] = w.add(read(j, buf, s['inverseBindMatrices'])[1].astype('<f4'), 'MAT4', 5126)
    j.pop('animations', None)
    w.save(dst)

CLIPS = ['Idle_Loop', 'Walk_Loop', 'Walk_Formal_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop',
         'Sitting_Idle_Loop', 'Crouch_Idle_Loop', 'Driving_Loop', 'Push_Loop']

def anims(src, dst):
    """Skeleton nodes + rotation tracks only: 35_chars.js ignores the rest."""
    j, buf = load(src); keep = []
    out = {'asset': j['asset'], 'scene': j.get('scene', 0), 'scenes': j['scenes'], 'nodes': j['nodes'], 'animations': keep}
    if 'skins' in j: out['skins'] = [{k: v for k, v in s.items() if k != 'inverseBindMatrices'} for s in j['skins']]
    w = Writer(out)
    # a mesh node must stay a valid node; its mesh is dropped
    for n in out['nodes']: n.pop('mesh', None); n.pop('skin', None)
    for a in j['animations']:
        if a['name'] not in CLIPS: continue
        sm, ch = [], []
        for c in a['channels']:
            if c['target']['path'] != 'rotation': continue
            s = a['samplers'][c['sampler']]
            t = read(j, buf, s['input'])[1].astype('<f4'); q = read(j, buf, s['output'])[1].astype('<f4')
            if len(t) > 1 and np.abs(q - q[0]).max() < 1e-6: t, q = t[[0, -1]], q[[0, -1]]    # constant track
            sm.append({'input': w.add(t, 'SCALAR', 5126, extra=minmax(t)), 'interpolation': s.get('interpolation', 'LINEAR'),
                       'output': w.add(np.round(q * 32767).astype('<i2'), 'VEC4', 5122, True)})
            ch.append({'sampler': len(sm) - 1, 'target': c['target']})
        keep.append({'name': a['name'], 'channels': ch, 'samplers': sm})
    w.save(dst)

# ---- Radiance HDR: read, halve, write (new-style RLE) ----
def hdr_read(path):
    f = open(path, 'rb')
    while f.readline().strip(): pass
    s = f.readline().split(); h, wd = int(s[1]), int(s[3]); d = f.read(); p = 0
    out = np.zeros((h, wd, 4), 'u1')
    for y in range(h):
        assert d[p] == 2 and d[p + 1] == 2; p += 4
        for c in range(4):
            x = 0
            while x < wd:
                n = d[p]; p += 1
                if n > 128: out[y, x:x + n - 128, c] = d[p]; p += 1; x += n - 128
                else: out[y, x:x + n, c] = np.frombuffer(d, 'u1', n, p); p += n; x += n
    e = out[..., 3].astype(int)
    return np.where(e[..., None] > 0, (out[..., :3] + 0.0) * np.exp2(e[..., None] - 136.0), 0)

def hdr_write(path, im):
    h, w, _ = im.shape; m = im.max(2); e = np.where(m > 1e-32, np.floor(np.log2(np.maximum(m, 1e-32))) + 1, -128)
    px = np.zeros((h, w, 4), 'u1')
    px[..., :3] = np.clip(im * np.exp2(8 - e)[..., None], 0, 255); px[..., 3] = np.where(m > 1e-32, e + 128, 0)
    o = bytearray(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + b'-Y %d +X %d\n' % (h, w))
    for y in range(h):
        o += bytes((2, 2, w >> 8, w & 255))
        for c in range(4):
            r = px[y, :, c].tolist(); x = 0; lit = []
            while x < w:
                n = 1
                while x + n < w and n < 127 and r[x + n] == r[x]: n += 1
                if n >= 4:
                    while lit: o += bytes((len(lit[:128]),)) + bytes(lit[:128]); lit = lit[128:]
                    o += bytes((128 + n, r[x])); x += n
                else: lit += r[x:x + n]; x += n
            while lit: o += bytes((len(lit[:128]),)) + bytes(lit[:128]); lit = lit[128:]
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'wb').write(o)

def hdris():
    for n in sorted(os.listdir(ROOT + '/hdri')):
        if not n.endswith('.hdr'): continue
        a = hdr_read(f'{ROOT}/hdri/{n}')
        a = (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4      # energy preserving
        hdr_write(f'{OUT}/hdri/{n}', a)

if __name__ == '__main__':
    tex()
    for fam in ('men', 'women'):
        for n in sorted(os.listdir(f'{ROOT}/characters/{fam}')):
            if n.endswith('.glb'): body(f'{ROOT}/characters/{fam}/{n}', f'{OUT}/characters/{fam}/{n}')
    anims(ROOT + '/characters/ual/AnimationLibrary_Godot_Standard.gltf', OUT + '/characters/anims.glb')
    hdris()
    tot = 0
    for d, _, fs in os.walk(OUT):
        for f in fs: s = os.path.getsize(os.path.join(d, f)); tot += s; print('%8d %s' % (s, os.path.relpath(os.path.join(d, f), OUT)))
    print('total', tot)

#!/usr/bin/env python3
"""build_moto.py <src.glb> <out.glb> — turn the Sketchfab Z1000 into the
game-ready assets/muon/moto_to.glb (wave.glb layout):

  node 'moto'
   |- 'body'       static: paint / dark / metal primitives
   |- 'steer'      t=[0,0,+zFront]; forks+bars+headlight; child 'wheelFront'
   `- 'wheelRear'  t=[0,yR,-zRear]
  wheels spin about local X (node origin = axle), steer turns about Y.

Source axes: Y up, front = -Z, ~884 units long. Output: Y up, front = +Z,
2.05 m long, ground at y=0, origin at mid wheelbase. No textures (flat
materials, wave style): every Sketchfab logo dies with the image maps.
Triangles kept 100% (owner: do not over-decimate).
  python3 -I tools/moto/build_moto.py tools/moto/z1000.glb assets/muon/moto_to.glb
"""
import sys, json, struct
import numpy as np

COMP = {5120: '<i1', 5121: '<u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
NT = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
LEN = {'moto': 2.05}          # target length, metres

def load(path):
    d = open(path, 'rb').read()
    off, js, buf = 12, None, None
    while off < len(d):
        ln, ty = struct.unpack_from('<II', d, off)
        c = d[off + 8:off + 8 + ln]
        if ty == 0x4E4F534A: js = json.loads(c.decode())
        elif ty == 0x004E4942: buf = c
        off += 8 + ln
    return js, buf

def read_acc(j, buf, i):
    a = j['accessors'][i]
    dt = np.dtype(COMP[a['componentType']])
    n, cnt = NT[a['type']], a['count']
    bv = j['bufferViews'][a['bufferView']]
    o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    st = bv.get('byteStride')
    if st:
        b = np.frombuffer(buf, np.uint8, cnt * st, o).reshape(cnt, st)
        return b[:, :n * dt.itemsize].copy().view(dt).reshape(cnt, n)
    return np.frombuffer(buf, dt, cnt * n, o).reshape(cnt, n)

def world_mats(j):
    wm = {}
    def q2m(r, s, t):
        x, y, z, w = r
        R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                      [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                      [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
        M = np.eye(4); M[:3, :3] = R @ np.diag(s); M[:3, 3] = t
        return M
    def walk(i, parent):
        n = j['nodes'][i]
        M = (np.array(n['matrix'], float).reshape(4, 4).T if 'matrix' in n
             else q2m(n.get('rotation', [0, 0, 0, 1]), n.get('scale', [1]*3),
                      n.get('translation', [0, 0, 0])))
        wm[i] = parent @ M if parent is not None else M
        for c in n.get('children', []): walk(c, wm[i])
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, None)
    return wm

def weld(P, N, I, eps=2e-4):
    key, remap, op, on = {}, np.empty(len(P), np.int32), [], []
    for i, p in enumerate(P):
        k = (round(p[0]/eps), round(p[1]/eps), round(p[2]/eps))
        if k in key: remap[i] = key[k]
        else:
            remap[i] = len(op); key[k] = len(op); op.append(p); on.append(N[i])
    return np.array(op), np.array(on), remap[I]

def wheel_fit(Vs, side):
    """Bike stands on both wheels: ground contact patch gives cz (median z of
    verts within 12u of that half's lowest point), cy = ground + R exactly.
    R from the tire-vert radius histogram (tire mesh is dense -> wins over
    fender)."""
    sgn = -1.0 if side == 'F' else 1.0
    half = Vs[np.sign(Vs[:, 2]) == sgn]
    y0 = half[:, 1].min()
    patch = half[half[:, 1] < y0 + 12]
    cz = float(np.median(patch[:, 2]))
    cy, R = y0 + 136.0, 136.0
    for _ in range(4):
        d = np.hypot(Vs[:, 1] - cy, Vs[:, 2] - cz)
        reg = (np.abs(Vs[:, 0]) < 45) & (d > 90) & (d < 200)
        h, e = np.histogram(d[reg], bins=np.arange(110, 180, 2))
        R = (e[h.argmax()] + e[h.argmax() + 1]) / 2
        cy = y0 + R
    return cy, cz, R

def main(src, dst):
    j, buf = load(src)
    wm = world_mats(j)
    prims = []
    for ni, n in enumerate(j['nodes']):
        if 'mesh' not in n: continue
        for p in j['meshes'][n['mesh']]['primitives']:
            M = wm[ni]
            P = read_acc(j, buf, p['attributes']['POSITION']).astype(np.float64)
            N = read_acc(j, buf, p['attributes']['NORMAL']).astype(np.float64)
            I = read_acc(j, buf, p['indices']).ravel().astype(np.int64)
            P = P @ M[:3, :3].T + M[:3, 3]
            N = N @ np.linalg.inv(M[:3, :3]).T
            N /= np.linalg.norm(N, axis=1, keepdims=True)
            P, N, I = weld(P, N, I, eps=0.25)
            prims.append(dict(P=P, N=N, I=I, mat=p.get('material', 0)))
    print('welded verts', sum(len(p['P']) for p in prims),
          'tris', sum(len(p['I']) // 3 for p in prims))
    V = np.concatenate([p['P'] for p in prims])
    Vs = V[np.abs(V[:, 0]) < 70]
    cF = wheel_fit(Vs, 'F')
    cR = wheel_fit(Vs, 'R')
    print('wheelF native cy,cz,R =', [round(v, 1) for v in cF])
    print('wheelR native cy,cz,R =', [round(v, 1) for v in cR])

    # ---- classify every triangle ----
    cls = []
    for pi, p in enumerate(prims):
        T = p['I'].reshape(-1, 3)
        A, B, C = p['P'][T[:, 0]], p['P'][T[:, 1]], p['P'][T[:, 2]]
        ctr = (A + B + C) / 3
        dF = np.maximum.reduce([np.hypot(A[:, 1]-cF[0], A[:, 2]-cF[1]),
                                np.hypot(B[:, 1]-cF[0], B[:, 2]-cF[1]),
                                np.hypot(C[:, 1]-cF[0], C[:, 2]-cF[1])])
        dR = np.maximum.reduce([np.hypot(A[:, 1]-cR[0], A[:, 2]-cR[1]),
                                np.hypot(B[:, 1]-cR[0], B[:, 2]-cR[1]),
                                np.hypot(C[:, 1]-cR[0], C[:, 2]-cR[1])])
        ax = np.maximum.reduce([np.abs(A[:, 0]), np.abs(B[:, 0]), np.abs(C[:, 0])])
        k = np.full(len(T), 'body', '<U6')
        # wheel disc: tyre + rim + disc + hub, |x| <= 44 (fork lives outside)
        wF = (dF <= cF[2] + 8) & (ax <= 44)
        wR = (dR <= cR[2] + 8) & (ax <= 44)
        k[wF] = 'wheelF'; k[wR] = 'wheelR'
        # swingarm wedge at the rear axle must NOT spin
        k[wR & (ctr[:, 2] < cR[1] - 18) & (ctr[:, 1] > cR[0] - 60)] = 'body'
        # fork legs / fender sides: the |x| >= 44 column axle -> triple clamp
        fork = ((np.abs(ctr[:, 0]) >= 44) & (ctr[:, 1] > cF[0] - 40) &
                (ctr[:, 1] < cF[0] + 300) & (ctr[:, 2] > cF[1] - 80) &
                (ctr[:, 2] < cF[1] + 180))
        k[(k == 'body') & fork] = 'steer'
        # fender arch over the tyre
        fend = ((dF > cF[2] + 4) & (dF <= cF[2] + 75) &
                (ctr[:, 1] > cF[0] + 0.55 * cF[2]) & (ctr[:, 2] < cF[1] + 150))
        k[(k == 'body') & fend] = 'steer'
        # bar cluster / mirrors / instruments: high + front zone
        k[(k == 'body') & (ctr[:, 2] < cF[1] + 260) & (ctr[:, 1] > cF[0] + 135)] = 'steer'
        if p['mat'] == 5: k[:] = 'steer'          # vidrio = headlight lens
        cls.append(k)
    cnt = {}
    for k in cls:
        for c in k: cnt[c] = cnt.get(c, 0) + 1
    print('tris per class', cnt)

    # ---- game transform ----
    zmin, zmax = V[:, 2].min(), V[:, 2].max()
    s = LEN['moto'] / (zmax - zmin)
    y0 = V[:, 1].min()
    zc = (cF[1] + cR[1]) / 2
    def G(P):                            # native -> game metres
        q = P.copy()
        q[:, 0] *= -s; q[:, 1] = (q[:, 1] - y0) * s; q[:, 2] = -(q[:, 2] - zc) * s
        return q
    cFg = np.array([0.0, (cF[0] - y0) * s, -(cF[1] - zc) * s])
    cRg = np.array([0.0, (cR[0] - y0) * s, -(cR[1] - zc) * s])
    print('wheel game: F', np.round(cFg, 3), 'R', np.round(cRg, 3), 'R_rad', round(cF[2]*s, 3))

    # ---- group triangles into (node, material) buckets ----
    OUTMAT = {0: 'paint', 1: 'dark', 3: 'metal', 4: 'metal', 5: 'dark'}
    buckets = {}
    for pi, p in enumerate(prims):
        T = p['I'].reshape(-1, 3)
        for ti, c in enumerate(cls[pi]):
            node = 'wheelF' if c == 'wheelF' else 'wheelR' if c == 'wheelR' else \
                   'steer' if c == 'steer' else 'body'
            m = OUTMAT.get(p['mat'], 'metal')
            if node in ('wheelF', 'wheelR'): m = 'dark'   # tires/rims: never paint
            buckets.setdefault((node, m), []).append((pi, ti))
    mats = ['paint', 'dark', 'metal']
    MIDX = {m: i for i, m in enumerate(mats)}
    built, seat, bar, head, tail, exh = {}, [], [], [], [], []
    for (node, m), items in sorted(buckets.items()):
        P, N, I = [], [], []
        off = 0
        bypi = {}
        for pi, ti in items: bypi.setdefault(pi, []).append(ti)
        for pi in sorted(bypip := bypi):
            p = prims[pi]
            t = p['I'][np.array(bypip[pi])[:, None] * 3 + np.arange(3)[None, :]]
            uniq = np.unique(t)
            remap = np.full(len(p['P']), -1, np.int64)
            remap[uniq] = np.arange(len(uniq)) + off
            P.append(p['P'][uniq]); N.append(p['N'][uniq])
            I.append(remap[t.ravel()]); off += len(uniq)
        Pg = G(np.concatenate(P)); N = np.concatenate(N)
        I = np.concatenate(I)
        tri = I.reshape(-1, 3)
        badv = (~np.isfinite(Pg).all(1)) | (np.abs(Pg) > 10).any(1)  # garbage verts + tris
        if badv.any():
            keep = tri[~badv[tri].any(1)]
            used = np.unique(keep)
            rem = np.full(len(Pg), -1, np.int64)
            rem[used] = np.arange(len(used))
            I = rem[keep.ravel()]
            Pg, N, tri = Pg[used], N[used], keep
        C = (Pg[tri[:, 0]] + Pg[tri[:, 1]] + Pg[tri[:, 2]]) / 3  # abs game coords
        if node == 'body':
            if m == 'dark':
                sel = (C[:, 1] > 0.58) & (C[:, 1] < 0.95) & (C[:, 2] > -0.72) & (C[:, 2] < 0.08)
                seat.extend(C[sel])
                tail.extend(C[C[:, 2] < -0.80])
            elif m == 'metal':
                exh.extend(C[(C[:, 1] < 0.40) & (C[:, 2] > 0.05)])
        if node == 'steer':
            sel = np.abs(C[:, 0]) > 0.26
            bar.extend(C[sel & (C[:, 1] > 0.75)])
            if m == 'dark': head.extend(C[(C[:, 2] > 0.55) & (C[:, 1] > 0.55)])
        if node == 'wheelF': Pg = Pg - cFg
        elif node == 'wheelR': Pg = Pg - cRg
        elif node == 'steer': Pg = Pg - np.array([0, 0, float(cFg[2])])
        built[(node, m)] = (Pg, N, I.astype(np.uint16))
    def avg(L, d=3):
        return [round(float(v), d) for v in np.mean(L, axis=0)] if len(L) else None
    print('measure seat', avg(seat), 'bars', avg(bar), 'head', avg(head),
          'tail', avg(tail), 'exh', avg(exh), 'wheelR_rad', round(cF[2] * s, 3))

    # ---- assemble GLB ----
    jn, jmesh, jmat, jacc, jbv, chunks = [], [], [], [], [], []
    boff = [0]
    def view(data, target=None):
        pad = (-len(data)) % 4
        bv = dict(buffer=0, byteOffset=boff[0], byteLength=len(data))
        if target: bv['target'] = target
        jbv.append(bv); chunks.append(data); chunks.append(b'\0' * pad)
        boff[0] += len(data) + pad
        return len(jbv) - 1
    def acc(v, comp, ctype, count, norm=False, mn=None, mx=None):
        a = dict(bufferView=v, componentType=comp, count=count, type=ctype)
        if norm: a['normalized'] = True
        if mn is not None: a['min'] = mn; a['max'] = mx
        jacc.append(a); return len(jacc) - 1
    MFAC = {'paint': [1, 1, 1, 1], 'dark': [0.085, 0.09, 0.095, 1],
            'metal': [0.58, 0.60, 0.63, 1]}
    MROUGH = {'paint': 0.5, 'dark': 0.8, 'metal': 0.32}
    MMET = {'paint': 0.2, 'dark': 0.1, 'metal': 0.9}
    for m in mats:
        jmat.append(dict(name=m, pbrMetallicRoughness=dict(
            baseColorFactor=MFAC[m], metallicFactor=MMET[m], roughnessFactor=MROUGH[m])))
    def mesh_for(key):
        P, N, I = built[key]
        ap = acc(view(P.astype('<f4').tobytes(), 34962), 5126, 'VEC3', len(P),
                 mn=P.min(0).tolist(), mx=P.max(0).tolist())
        nq = np.clip(np.round(N * 127), -127, 127).astype(np.int8)
        an = acc(view(nq.tobytes(), 34962), 5120, 'VEC3', len(N), norm=True)
        ai = acc(view(I.astype('<u2').tobytes(), 34963), 5123, 'SCALAR', len(I))
        jmesh.append(dict(name='%s_%s' % key, primitives=[dict(
            attributes=dict(POSITION=ap, NORMAL=an), indices=ai, material=MIDX[key[1]])]))
        return len(jmesh) - 1
    def node_for(name, t=None, kids=(), mesh=None):
        nd = dict(name=name)
        if t: nd['translation'] = t
        if kids: nd['children'] = list(kids)
        if mesh is not None: nd['mesh'] = mesh
        jn.append(nd); return len(jn) - 1
    zF = round(float(cFg[2]), 5)
    grp = {'body': [], 'steer': [], 'wheelF': [], 'wheelR': []}
    for key in sorted(built):
        mi = mesh_for(key)
        grp[key[0]].append(node_for('%s_%s' % key, None, (), mesh=mi))
    wFr = node_for('wheelFront', [0, round(float(cFg[1]), 5), 0], grp['wheelF'])
    st = node_for('steer', [0, 0, zF], grp['steer'] + [wFr])
    wr = node_for('wheelRear', [0, round(float(cRg[1]), 5), round(float(cRg[2]), 5)], grp['wheelR'])
    bd = node_for('body', None, grp['body'])
    root = node_for('moto', None, [bd, st, wr])
    js = json.dumps(dict(asset=dict(version='2.0', generator='build_moto.py'),
                         scene=0, scenes=[dict(nodes=[root])], nodes=jn, meshes=jmesh,
                         materials=jmat, accessors=jacc, bufferViews=jbv,
                         buffers=[dict(byteLength=boff[0])]),
                    separators=(',', ':')).encode()
    js += b' ' * ((-len(js)) % 4)
    bd_ = b''.join(chunks)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(bd_))
    out += struct.pack('<II', len(js), 0x4E4F534A) + js
    out += struct.pack('<II', len(bd_), 0x004E4942) + bd_
    open(dst, 'wb').write(out)
    ntri = sum(len(v[2]) // 3 for v in built.values())
    print('WROTE %s  %d bytes (%.2f MB)  tris %d (%.0f%% of src)  draws %d'
          % (dst, len(out), len(out) / 1e6, ntri, 100.0 * ntri / sum(
              len(p['I']) // 3 for p in prims), len(built)))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
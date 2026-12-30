#!/usr/bin/env python3
"""build_wave.py <src.glb> <out.glb> — the player's step-through bike, rebuilt from the
Sketchfab source with every triangle kept (the old file was cut to a third and had holes).
Same layout as build_moto.py: moto > body, steer(wheelFront), wheelRear. No textures:
each triangle takes one of four flat materials from the colour of the source photo."""
import sys, json, struct, io, os
import numpy as np
from PIL import Image
sys.path.insert(0, os.environ.get('MOTO') or os.path.dirname(os.path.abspath(__file__)))
from build_moto import load, read_acc, world_mats
MF = {'paint': ([1,1,1,1],.1,.55), 'dark': ([.05,.052,.058,1],.05,.7), 'metal': ([.42,.44,.47,1],.35,.45), 'tail': ([.45,.02,.02,1],0,.5)}
j, buf = load(sys.argv[1]); wm = world_mats(j)
def tex(mat):
    t = j['materials'][mat]['pbrMetallicRoughness'].get('baseColorTexture')
    if not t: return None
    v = j['bufferViews'][j['images'][j['textures'][t['index']]['source']]['bufferView']]; o = v.get('byteOffset', 0)
    return np.asarray(Image.open(io.BytesIO(bytes(buf[o:o+v['byteLength']]))).convert('RGB').resize((256, 256), Image.BOX)).astype(float)
parts = []
for ni, n in enumerate(j['nodes']):
    if 'mesh' not in n: continue
    for p in j['meshes'][n['mesh']]['primitives']:
        M = wm[ni]; name = j['meshes'][n['mesh']]['name']
        P = read_acc(j, buf, p['attributes']['POSITION']).astype(float) @ M[:3,:3].T + M[:3,3]
        N = read_acc(j, buf, p['attributes']['NORMAL']).astype(float) @ np.linalg.inv(M[:3,:3])
        N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        parts.append(dict(name=name, P=P, N=N, U=read_acc(j, buf, p['attributes']['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in p['attributes'] else None,
                          T=read_acc(j, buf, p['indices']).ravel().astype(int).reshape(-1,3), mat=p['material']))
def ctr(k):
    V = np.concatenate([q['P'] for q in parts if q['name'].startswith(k) and 'generic.001' in q['name']]); return (V.min(0)+V.max(0))/2, (V.max(0)-V.min(0))
(cF, sF), (cR, sR) = ctr('wheel_front'), ctr('wheel_rear')
print('axles', cF, cR, sF)
up = 1; ax = 2 if abs(cF[2]-cR[2]) > abs(cF[0]-cR[0]) else 0
sc = 1.22735 / np.linalg.norm(cF - cR); f = np.sign(cF[ax]-cR[ax]); y0 = min(cF[1]-sF[1]/2, cR[1]-sR[1]/2); mid = (cF[ax]+cR[ax])/2; oth = 2-ax; xc = (cF[oth]+cR[oth])/2
def G(P, d=False):
    q = np.empty_like(P); q[:,1] = P[:,1] - (0 if d else y0); q[:,2] = f*(P[:,ax]-(0 if d else mid)); q[:,0] = (P[:,oth]-(0 if d else xc)) * (f if ax == 2 else -f)
    return q if d else q*sc
out = {}
for q in parts:
    nm, m = q['name'], q['mat']; node = 'wheelFront' if nm.startswith('wheel_front') else 'wheelRear' if nm.startswith('wheel_rear') else 'steer' if nm.startswith(('handlebars','forks_front','mudguard')) else 'body'
    P, N, T = G(q['P']), G(q['N'], True), q['T']; C = P[T].mean(1); k = np.full(len(T), 'dark', '<U6')
    if m == 2: k[:] = 'tail'
    elif m in (7, 5, 6, 8, 9): k[:] = 'metal'
    elif m == 10: k[:] = 'paint'
    elif m == 1:
        X = tex(1); uv = q['U'][T]; col = np.zeros((len(T), 3))
        for w in ((1/3,1/3,1/3),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6)):
            e = (uv*np.array(w)[None,:,None]).sum(1); col += X[(np.floor((e[:,1]%1)*255.9)).astype(int), (np.floor((e[:,0]%1)*255.9)).astype(int)]/4
        lum = col.mean(1); red = col[:,0]-col[:,1:].max(1)
        k[lum > 95] = 'metal'; k[(red > 45)] = 'paint'
        if nm.startswith('chassis'):
            nx = np.abs(np.cross(P[T[:,1]]-P[T[:,0]], P[T[:,2]]-P[T[:,0]])); nx = nx[:,0]/(np.linalg.norm(nx, axis=1)+1e-12)
            k[(k == 'metal') & (C[:,1] > .36)] = 'dark'
            k[(C[:,2] > .12) & (C[:,1] > .36) & (nx > .3) & (lum > 45)] = 'paint'                      # leg shield
            k[(C[:,2] < -.18) & (C[:,2] > -.9) & (C[:,1] > .5 - .12*C[:,2]) & (C[:,1] < .60 - .16*C[:,2]) & (nx > .5)] = 'paint'   # side panels under the seat
        if nm.startswith('mudguard'): k[:] = 'paint'
        # panels read as one piece: a triangle follows the majority of its neighbours
        key = {}; V = np.round(P*400).astype(int); vid = np.array([key.setdefault(tuple(v), len(key)) for v in V])
        for _ in range(3):
            cnt = {c: np.zeros(len(key)) for c in MF}
            for c in MF:
                for a in range(3): np.add.at(cnt[c], vid[T[:,a]], k == c)
            S = np.stack([sum(cnt[c][vid[T[:,a]]] for a in range(3)) for c in MF]); k = np.array(list(MF))[S.argmax(0)]
    for c in np.unique(k): out.setdefault((node, c), []).append((P, N, T[k == c]))
    print(nm, node, {c: int((k == c).sum()) for c in np.unique(k)})
cFg, cRg = G(cF[None])[0], G(cR[None])[0]; org = {'body': np.zeros(3), 'steer': np.array([0,0,cFg[2]]), 'wheelFront': np.array([0,cFg[1],cFg[2]]), 'wheelRear': np.array([0,cRg[1],cRg[2]])}
chunks, bv, acc, meshes = [], [], [], {}; off = 0
def view(d, tg):
    global off; d += b'\0'*((-len(d)) % 4); bv.append(dict(buffer=0, byteOffset=off, byteLength=len(d), target=tg)); chunks.append(d); off += len(d); return len(bv)-1
MI = {c: i for i, c in enumerate(MF)}
for (node, c), L in sorted(out.items()):
    P, N, I, o = [], [], [], 0
    for p, n, t in L:
        u, inv = np.unique(t, return_inverse=True); P.append(p[u]-org[node]); N.append(n[u]); I.append(inv.ravel()+o); o += len(u)
    P, N, I = np.concatenate(P).astype('<f4'), np.concatenate(N), np.concatenate(I)
    acc.append(dict(bufferView=view(P.tobytes(), 34962), componentType=5126, count=len(P), type='VEC3', min=P.min(0).tolist(), max=P.max(0).tolist()))
    acc.append(dict(bufferView=view(np.c_[np.clip(np.round(N*127), -127, 127), np.zeros(len(N))].astype(np.int8).tobytes(), 34962), componentType=5120, count=len(N), type='VEC3', normalized=True)); bv[-1]['byteStride'] = 4
    acc.append(dict(bufferView=view(I.astype('<u2').tobytes(), 34963), componentType=5123, count=len(I), type='SCALAR'))
    meshes.setdefault(node, []).append(dict(attributes=dict(POSITION=len(acc)-3, NORMAL=len(acc)-2), indices=len(acc)-1, material=MI[c]))
O = ['body', 'steer', 'wheelFront', 'wheelRear']; v3 = lambda a: [round(float(x), 5) for x in a]
nodes = [dict(name='moto', children=[1,2,4]), dict(name='body', mesh=0), dict(name='steer', mesh=1, translation=v3(org['steer']), children=[3]),
         dict(name='wheelFront', mesh=2, translation=v3([0,cFg[1],0])), dict(name='wheelRear', mesh=3, translation=v3(org['wheelRear']))]
J = json.dumps(dict(asset=dict(version='2.0', generator='build_wave.py'), scene=0, scenes=[dict(nodes=[0])], nodes=nodes, meshes=[dict(name=o, primitives=meshes[o]) for o in O],
    materials=[dict(name=c, doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=a, metallicFactor=b, roughnessFactor=r)) for c, (a, b, r) in MF.items()], accessors=acc, bufferViews=bv, buffers=[dict(byteLength=off)]), separators=(',',':')).encode()
J += b' '*((-len(J)) % 4); B = b''.join(chunks)
open(sys.argv[2], 'wb').write(struct.pack('<III', 0x46546C67, 2, 28+len(J)+len(B)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(B), 0x004E4942) + B)
allP = np.concatenate([p for L in out.values() for p, _, _ in L]); print('size', allP.min(0), allP.max(0), 'nodes', nodes[2:], 'bytes', 28+len(J)+len(B))

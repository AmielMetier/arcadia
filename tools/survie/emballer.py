# tools/survie/emballer.py — du modèle brut (.glb de Blender) au fichier du jeu : python tools/survie/emballer.py [noms…] (rien = tous)
# survival/models/<nom>.bin : en-tête JSON + tableaux serrés (positions 16 bits, normales 8 bits…), le tout en gzip ; lu par survival/view/modele.js
# survival/models/<nom>_c.webp, <nom>_n.webp : couleur et pente
import json, struct, gzip, sys, os, numpy as np
from PIL import Image
ICI = os.path.dirname(os.path.abspath(__file__)); D = os.path.normpath(os.path.join(ICI, '..', '..', 'survival', 'models')); BR = os.path.join(D, 'brut'); FMT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NB = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
def lire(p):
    b = open(p, 'rb').read(); l = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + l]); d = b[28 + l:]
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = FMT[a['componentType']]; n = NB[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride'); 
        if st and st != n * np.dtype(t).itemsize: r = np.stack([np.frombuffer(d, t, n, o + k * st) for k in range(a['count'])])
        else: r = np.frombuffer(d, t, a['count'] * n, o).reshape(a['count'], n)
        if a.get('normalized') and t != np.float32: r = r.astype(np.float32) / np.iinfo(t).max
        return r
    return g, acc
def emballe(nom):
    g, acc = lire(os.path.join(BR, nom + '.glb')); H = {'v': 1, 'pieces': []}; buf = []; pos = 0
    def met(a):
        nonlocal pos
        b = a.tobytes(); b += b'\0' * (-len(b) % 4); buf.append(b); o = pos; pos += len(b); return o
    def plan(a): return a
    if g.get('skins'):
        sk = g['skins'][0]; J = sk['joints']; par = {c: i for i, n in enumerate(g['nodes']) for c in n.get('children', [])}; inv = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); M = np.linalg.inv(inv); H['os'] = [{'n': g['nodes'][j]['name'], 'p': J.index(par[j]) if par.get(j) in J else -1, 'x': [round(float(v), 4) for v in M[i][:3, 3]]} for i, j in enumerate(J)]  # os droits : la pose de repos n'a que des positions
    for nd in g['nodes']:
        if 'mesh' not in nd: continue
        nm = nd['name']; ps = g['meshes'][nd['mesh']]['primitives']; A = {}; I = []; n0 = 0
        for p in ps:
            at = p['attributes']; P = acc(at['POSITION']).astype(np.float32); 
            if not g.get('skins'):
                t = np.array(nd.get('translation', [0, 0, 0])); P = P * np.array(nd.get('scale', [1, 1, 1])) + t
            for k, v in (('POSITION', P), ('NORMAL', acc(at['NORMAL']))) + tuple((k, acc(at[k])) for k in ('TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0', 'COLOR_0') if k in at): A.setdefault(k, []).append(v.astype(np.float32))
            i = acc(p['indices']).ravel().astype(np.int64); I.append(i + n0); n0 += len(P)
        I = np.concatenate(I); A = {k: np.concatenate(v) for k, v in A.items() if sum(map(len, v)) == n0}
        if nm == 'plumes':  # ordre tiré au sort : en dessiner une partie suffit de loin
            T = I.reshape(-1, 3); 
            R = np.random.default_rng(1); pl = T.reshape(-1, 12) if len(T) % 4 == 0 else T.reshape(-1, 3); R.shuffle(pl); I = pl.ravel()
        P = A['POSITION']; lo, hi = P.min(0), P.max(0); e = np.maximum(hi - lo, 1e-6); q = {'n': nm, 'nb': n0, 'ni': len(I), 'lo': lo.round(5).tolist(), 'e': e.round(5).tolist(), 'mat': ps[0].get('material', 0) if not g.get('skins') else 0}
        if g.get('materials') and (not g.get('skins') or nom in ('homme', 'femme')): q['mat'] = g['materials'][ps[0]['material']]['name']
        q['P'] = met(np.pad(np.round((P - lo) / e * 65535).astype(np.uint16), ((0, 0), (0, 1)))); N = A['NORMAL']; N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9); q['N'] = met(np.pad(np.round(N * 127).astype(np.int8), ((0, 0), (0, 1))))
        if 'TEXCOORD_0' in A: u = A['TEXCOORD_0']; q['ue'] = float(max(1, np.ceil(np.abs(u).max()))); q['U'] = met(np.round(np.clip(u / q['ue'], 0, 1) * 65535).astype(np.uint16)) if u.min() > -1e-3 else met(np.round(u / q['ue'] * 32767).astype(np.int16)); q['us'] = int(u.min() <= -1e-3)
        if 'JOINTS_0' in A: w = np.round(A['WEIGHTS_0'] * 255); w[:, 0] += 255 - w.sum(1); q['J'] = met(A['JOINTS_0'].astype(np.uint8)); q['W'] = met(w.astype(np.uint8))
        if 'COLOR_0' in A and (nm in ('plumes', 'voile', 'yeux') or not nm.startswith('lod')): q['C'] = met(np.round(np.clip(np.pad(A['COLOR_0'][:, :3], ((0, 0), (0, 1)), constant_values=1), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
        q['i32'] = int(n0 > 65535); q['I'] = met(I.astype(np.uint32 if q['i32'] else np.uint16)); H['pieces'].append(q)
    h = json.dumps(H, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); z = gzip.compress(struct.pack('<I', len(h)) + h + b''.join(buf), 9, mtime=0); open(os.path.join(D, nom + '.bin'), 'wb').write(z); t = len(z); s = ''
    for k, q_ in (('c', 82), ('n', 84)):
        f = os.path.join(BR, f'{nom}_{k}.png')
        if os.path.exists(f): im = Image.open(f).convert('RGB'); o = os.path.join(D, f'{nom}_{k}.webp'); im.save(o, quality=q_, method=6); s += f' {k} {os.path.getsize(o) // 1024}'; t += os.path.getsize(o)
    print(nom, 'bin', len(z) // 1024, s, '=', t // 1024, 'Ko', [(p['n'], p['ni'] // 3) for p in H['pieces']])
if __name__ == '__main__':
    for n in sys.argv[1:] or sorted(f[:-4] for f in os.listdir(BR) if f.endswith('.glb')): emballe(n)

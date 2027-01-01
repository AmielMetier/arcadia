"""Sons d'Arcadia Survival : python tools/survie/sons.py <dossier des sons libres (c1, c2, eau, amb)>
  -> survival/sons/sons.mp3 + reperes.json {nom: [[début, durée], …]} ; survival/sons/a-<lieu>.mp3 : ambiances qui tournent en boucle
     (0,3 s de la fin recopiées devant et du début derrière : le jeu boucle entre les deux, sans trou).
Les cris des bêtes sont des cris libres ralentis, filtrés et superposés (table CRIS). Prérequis : numpy scipy soundfile imageio-ffmpeg."""
import json, os, subprocess, sys
import numpy as np, soundfile as sf, imageio_ffmpeg
from scipy.signal import butter, fftconvolve, sosfilt
SR, rng = 44100, np.random.default_rng(3); SRC = sys.argv[1]; RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); DEST = os.path.join(RAC, 'survival', 'sons'); os.makedirs(DEST, exist_ok=True)
T = lambda s: np.arange(int(SR * s)) / SR
def lit(n):
    for p in (*(os.path.join(SRC, d, n + '.ogg') for d in ('c1', 'c2', 'eau', 'amb')), os.path.join(SRC, 'amb', n + '.mp3'), os.path.join(RAC, 'royale/sounds', n + '.mp3'), os.path.join(RAC, 'golf/sounds', n + '.mp3')):
        if os.path.exists(p):
            x, r = sf.read(p); x = x.mean(1) if x.ndim > 1 else x; x = np.interp(np.arange(int(len(x) * SR / r)) * r / SR, np.arange(len(x)), x) if r != SR else x; m = np.abs(x).max(); i = np.nonzero(np.abs(x) > m * .012)[0]; return x[i[0]:i[-1] + 1] / m
    raise SystemExit('son absent : ' + n)
def vit(x, k): return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)  # k < 1 : plus lent et plus grave
def fil(x, lo=0, hi=0):
    if lo: x = sosfilt(butter(2, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(2, hi, 'low', fs=SR, output='sos'), x)
    return x
def pose(*e):  # (instant, son, force)
    o = np.zeros(int(max(t * SR + len(x) for t, x, _ in e)) + 1)
    for t, x, v in e: i = int(t * SR); o[i:i + len(x)] += x * v
    return o
def bords(x, a=.004, b=.03): a, b = int(a * SR), min(len(x) // 3, int(b * SR)); x = x.copy(); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b); return x
def air(x, s=.9, part=.3, hi=3200): ir = fil(rng.standard_normal(int(SR * s)), 150, hi) * np.exp(-T(s) * 6 / s); ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(x, ir); return np.concatenate([x, np.zeros(len(w) - len(x))]) + w * part
def arr(x, k=.0): x = np.tanh(x * (1 + k)); return x / max(np.abs(x).max(), 1e-6)
L = lambda n, k=1, lo=0, hi=0: fil(vit(lit(n), k), lo, hi)
P = {}
def son(nom, *v): P[nom] = [bords(arr(x)) for x in v]
# ---- bêtes : cri, vie (bruit de tous les jours), mord, mort
son('petit-cri', L('cute_04', 1.15), pose((0, L('cute_07', 1.2), 1), (.24, L('cute_07', 1.35), .8)), L('cute_01', 1.3)); son('petit-vie', L('cute_07', 1.1), L('cute_05', 1.25), L('misc_21', 1.3)); son('petit-mord', L('attack_01', 1.1), L('cute_06', 1.5)); son('petit-mort', L('hurt_02', 1.1))
son('grave-cri', air(pose((0, L('howl', .42), 1), (.05, L('ooh', .5), .6), (0, L('monster_06', .6), .35))), air(pose((0, L('ooh', .36), 1), (.1, L('howl', .36), .7)))); son('grave-vie', L('grunt_07', .72), L('grunt_06', .66), L('snore_02', .6, 0, 1800), L('grunt_08', .7)); son('grave-mord', pose((0, L('grunt_03', .7), 1), (.08, L('impact-corps-1', .7), .6)), L('grunt_01', .75)); son('grave-mort', air(pose((0, L('die_03', .5), 1), (.15, L('grunt_07', .5), .8))))
son('aigu-cri', air(pose((0, L('scream_02', .72), 1), (.05, L('monster_18', .7), .6))), air(pose((0, L('monster_17', .8), .9), (0, L('grunt_04', .8), .5))), air(L('monster_13', .7))); son('aigu-vie', L('burble_01', .85), L('burble_02', .8), L('monster_11', .75), L('misc_19', .7)); son('aigu-mord', L('attack_02', .85), L('monster_10', .9), L('barking_02', .8)); son('aigu-mort', air(L('die_02', .68)))
son('rugit-cri', air(pose((0, L('roar_05', .36), 1), (.06, L('monster_01', .42, 0, 4200), .42), (.1, L('roar_02', .5), .8), (.35, L('scream_02', .36, 0, 3200), .3)), 1.6, .4), air(pose((0, L('roar_06', .34), 1), (.04, L('monster_16', .4, 0, 3800), .4), (0, L('monster_07', .55), .8)), 1.6, .4)); son('rugit-vie', L('snore_02', .45, 0, 1500), L('grunt_09', .5), L('monster_09', .5)); son('rugit-mord', pose((0, L('roar_03', .6), .8), (.1, L('monster_15', .5), 1), (.22, L('impact-bois-2', .5), .5)), pose((0, L('roar_04', .7), 1), (.2, L('impact-bois-1', .5), .5))); son('rugit-mort', air(pose((0, L('roar_04', .3), 1), (.3, L('monster_20', .5), .6)), 1.8, .4))
son('geant-cri', air(pose((0, L('howl', .24), 1), (.2, L('ooh', .23), .8), (.1, L('monster_06', .3), .5)), 2, .5), air(pose((0, L('ooh', .2), 1), (.4, L('howl', .3), .5)), 2, .5)); son('geant-vie', L('grunt_07', .42), L('snore_02', .36, 0, 1100)); son('geant-mord', L('grunt_01', .5)); son('geant-mort', air(L('roar_04', .25), 2, .5))
son('cri-cri', air(pose((0, L('scream_01', 1.05), 1), (.1, L('monster_19', 1.2), .5))), air(L('scream_01', 1.25)), air(L('monster_19', 1.35))); son('cri-vie', L('alien_03', .9), L('bug_10', .7)); son('cri-mord', L('attack_02', 1.3)); son('cri-mort', air(L('die_01', .8)))
son('eau-cri', air(pose((0, L('monster_20', .5), 1), (.1, L('loop_bubbles_1', 1)[:SR], .25))), air(L('howl', .33))); son('eau-vie', L('bubble_01', .6), L('bubble_02', .5)); son('eau-mord', pose((0, L('splash_04', .7), .8), (.1, L('monster_15', .5), .8))); son('eau-mort', air(L('roar_04', .33)))
son('lourd', *[fil(pose((0, L('stomp_01', k), 1), (.01, L(f'impact-sol-{i}', .55), .5)), 0, 900) for k, i in ((.6, 1), (.54, 2), (.66, 3))])
# ---- gestes et chocs
B = [L(f'impact-bois-{i}') for i in (1, 2, 3)]; son('bois', *[pose((0, b, 1), (.01, L('tree', 1.1 + i * .08)[:int(SR * .3)], .5)) for i, b in enumerate(B)]); son('pierre', *[pose((0, L(f'impact-pierre-{i}'), 1), (.005, L(f'impact-metal-{i}', 1.3), .16), (.09, L(f'pas-gravier-{i}'), .25)) for i in (1, 2, 3)]); son('corps', *[L(f'impact-corps-{i}') for i in (1, 2, 3)]); son('chair', *[pose((0, L(f'impact-corps-{i}', 1.1), .7), (.02, L(s), .6)) for i, s in ((1, 'slime_04'), (2, 'slime_09'), (3, 'slime_15'))])
son('ramasse', L('ramasse-cuir', 1.15), L('tissu-2', 1.2), L('tissu-3', 1.2)); son('cueille', pose((0, L('pas-herbe-1', 1.2), 1), (.06, L('tissu-4', 1.3), .5)), pose((0, L('pas-herbe-3', 1.3), 1), (.05, L('tissu-2', 1.4), .5)), L('pas-herbe-4', 1.15)); son('tissu', L('tissu-1'), L('tissu-3')); son('mange', pose((0, L('eat_02'), 1), (.34, L('eat_02', 1.12), .8)), pose((0, L('eat_01'), .8), (.4, L('eat_02', .9), .8))); son('boit', pose((0, L('bubble_02', 1.1), 1), (.3, L('bubble_02', .95), .9), (.62, L('bubble_01', 1.1), .6)))
son('pose', pose((0, B[0], 1), (.11, L('impact-sol-1'), .7)), pose((0, B[2], 1), (.09, L('impact-sol-2'), .7))); son('ouvre', L('porte-ouvre-1'), L('porte-ouvre-2')); son('ferme', *[L(f'porte-ferme-{i}') for i in (1, 2, 3)]); son('brise', pose((0, B[1], 1), (.05, vit(B[2], .8), .8), (.14, vit(B[0], 1.2), .5), (.2, L('grince-3', 1.3)[:int(SR * .4)], .2)))
cr = [(t, vit(B[int(rng.integers(3))], rng.uniform(.9, 1.9)), rng.uniform(.3, .9)) for t in sorted(.05 + 1.5 * rng.random(13) ** .6)]; son('craque', pose((0, L('grince-2', .55), .55), *cr)); son('chute', air(pose((0, L('impact-sol-1', .45), 1), (.02, L('stomp_01', .7), 1), (.03, L('tree', .7), .7), (.1, L('pas-herbe-2', .6), .5), (.25, L('pas-herbe-5', .7), .4)), 1, .25))
son('fend', L('swoosh', 1.5), L('swoosh', 1.7), L('swoosh', 1.35)); son('bande', fil(L('grince-1', 1.5)[:int(SR * .6)], 300)); son('tir', pose((0, L('swoosh', 2.2), .8), (0, vit(B[2], 1.8), .7)), pose((0, L('swoosh', 2), .8), (0, vit(B[1], 1.9), .7))); son('fabrique', pose((0, B[0], .8), (.2, B[1], .9), (.42, vit(B[2], 1.1), 1), (.5, L('tissu-2'), .4)))
son('saut', L('tissu-4')); son('plouf', L('splash_07'), L('splash_01')); son('nage', L('splash_04', 1.1), L('splash_12', .9), L('splash_02', .9)); son('aie', L('human_03', 1), L('hurt_03', .95), L('human_05')); son('ko', pose((0, L('grunt_09', .7), 1), (.35, L('impact-sol-1', .6), .9)))
t = T(.62); f = np.where(t < .2, 1500 + 3200 * t, np.where(t < .3, 2140 - 5200 * (t - .2), 1620 + 1900 * (t - .3))); e = np.minimum(1, t / .03) * np.minimum(1, (.62 - t) / .08) * np.clip(np.abs(t - .25) / .025, .12, 1); son('siffle', air((np.sin(2 * np.pi * np.cumsum(f) / SR) + fil(rng.standard_normal(len(t)), 1400, 3200) * .12) * e, .7, .18))
son('appris', L('jingle-neutral')); son('guide', L('ui-confirm')); son('niveau', L('jingle-great')); son('dompte', L('jingle-birdie')); son('mort', L('jingle-bad')); son('page', L('ui-open', .9)); son('case', L('ui-tick'))
for m, n in (('sable', 'neige'), ('herbe', 'herbe'), ('bois', 'bois'), ('pierre', 'beton'), ('neige', 'neige'), ('gravier', 'gravier'), ('eau', 'eau')): son('pas-' + m, *[L(f'pas-{n}-{i}', .88 if m == 'sable' else 1, 0, 2600 if m == 'sable' else 0) for i in range(1, 6)])
son('pas-boue', *[pose((0, L(f'pas-eau-{i}', .8), .6), (.02, L(s, .9), .5)) for i, s in ((1, 'slime_10'), (2, 'slime_16'), (3, 'slime_15'), (4, 'slime_04'))])
# ---- une planche
O, rep, pos = [np.zeros(int(SR * .1))], {}, .1
for n, v in P.items():
    rep[n] = []
    for x in v: O += [x * .85, np.zeros(int(SR * .07))]; rep[n].append([round(pos, 4), round(len(x) / SR, 4)]); pos += len(x) / SR + int(SR * .07) / SR
ff = imageio_ffmpeg.get_ffmpeg_exe(); enc = lambda x, n, q='72k': subprocess.run([ff, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', q, os.path.join(DEST, n)], input=x.astype('<f4').tobytes(), check=True)
enc(np.concatenate(O), 'sons.mp3', '80k'); json.dump(rep, open(os.path.join(DEST, 'reperes.json'), 'w'), separators=(',', ':'))
# ---- ambiances en boucle (fondu de la fin sur le début)
def boucle(x, n, s=0, f=1.2, rms=.09):
    x = x[:int(s * SR)] if s else x; k = int(f * SR); a = np.sqrt(np.linspace(0, 1, k)); y = x[k:].copy(); y[-k:] = y[-k:] * a[::-1] + x[:k] * a; y *= rms / np.sqrt((y ** 2).mean()); y = np.tanh(y * 1.1) / 1.1; w = int(.3 * SR); enc(np.concatenate([y[-w:], y, y[:w]]), f'a-{n}.mp3', '56k'); return round(len(y) / SR, 4)
A = {'foret': boucle(lit('Forest_Ambience'), 'foret', 36), 'nuit': boucle(np.tile(lit('crickets_1'), 2), 'nuit'), 'mer': boucle(fil(lit('amb-mer'), 0, 5200), 'mer'), 'oiseaux': boucle(lit('birds-isaiah658'), 'oiseaux'), 'desert': boucle(lit('amb-desert'), 'desert', 40), 'vent': boucle(pose(*[(i * 4.3, bords(vit(lit('wind_20woosh_20loop'), k), .9, .9), v) for i, (k, v) in enumerate(((1, 1), (.8, .8), (1.15, 1), (.9, .7), (1.05, .9)))]), 'vent'), 'pluie': boucle(lit('1_7'), 'pluie', 22), 'feu': boucle(np.tile(lit('fire-1'), 3) + np.convolve(rng.standard_normal(1), [0])[:1].sum(), 'feu', 0, .5), 'sous': boucle(fil(np.tile(lit('loop_bubbles_02'), 2), 0, 700), 'sous', 0, .8)}
json.dump({'s': rep, 'a': A}, open(os.path.join(DEST, 'reperes.json'), 'w'), separators=(',', ':'))
print(len(P), 'sons,', round(pos), 's ;', ', '.join(f'{f} {os.path.getsize(os.path.join(DEST, f)) // 1024} Ko' for f in sorted(os.listdir(DEST))))

"""Sons du casino : python tools/casino-sons.py <dossier Audio du pack Kenney « Casino Audio »> [<atelier des voix>]
  -> casino/sons/sons.mp3 + reperes.json {nom: [[début, durée], …]} (plusieurs prises : le jeu en tire une)
  -> casino/sons/salle.mp3 (brouhaha de la salle : les voix de <atelier>/dit mêlées et réverbérées), si l'atelier est donné
Cartes et jetons : échantillons de Kenney (CC0). Le reste est calculé ici : cloches, bois, bille, souffle.
Prérequis : numpy scipy soundfile imageio-ffmpeg."""
import glob, json, os, subprocess, sys
import numpy as np
import soundfile as sf
import imageio_ffmpeg
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR, rng = 44100, np.random.default_rng(7)
SORTIE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'casino', 'sons')
T = lambda s: np.arange(int(SR * s)) / SR
bruit = lambda s: rng.standard_normal(int(SR * s))


def filtre(x, lo=None, hi=None):
    if lo: x = sosfilt(butter(2, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(2, hi, 'low', fs=SR, output='sos'), x)
    return x


def pose(*evs, fin=0.1):  # evs : (instant, son, volume)
    out = np.zeros(int(SR * (max(t + len(x) / SR for t, x, _ in evs) + fin)))
    for t, x, v in evs:
        i = int(t * SR); out[i:i + len(x)] += x * v
    return out


def salle(x, s=1.4, part=0.25, hi=5000):  # réverbération d'une pièce feutrée
    ir = filtre(bruit(s), 200, hi) * np.exp(-T(s) * 5 / s); ir /= np.sqrt((ir ** 2).sum())
    w = fftconvolve(x, ir)
    return np.concatenate([x, np.zeros(len(w) - len(x))]) + w * part


def cloche(f, s=1.1, dur=1.0):  # lame de métal frappée : attaque douce, partiels qui s'éteignent vite
    t = T(s); x = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d / dur) for r, a, d in ((1, 1, 4.5), (2.0, .28, 7), (3.93, .22, 13), (6.8, .07, 24)))
    return x * np.minimum(1, t / 0.003)


def bois(f, s=0.09, q=60, clic=0.35):  # petit choc de bois
    t = T(s); x = (np.sin(2 * np.pi * f * t) + .5 * np.sin(2 * np.pi * f * 2.7 * t)) * np.exp(-t * q)
    return (x + clic * filtre(bruit(s), 1500, 7000) * np.exp(-t * q * 4)) * np.minimum(1, t / 0.0008)


def piece(f):
    t = T(0.35); return sum(a * np.sin(2 * np.pi * f * r * t) for r, a in ((1, 1), (1.47, .6), (2.09, .4), (2.56, .25))) * np.exp(-t * 16) * np.minimum(1, t / 0.001)


def pluie(n, s):
    return pose(*[(s * (k / n) ** .8 + rng.random() * .03, piece(2300 + rng.random() * 1700), .10 + rng.random() * .10) for k in range(n)])


N = lambda n: 440 * 2 ** ((n - 69) / 12)
air = lambda notes, pas, s=1.1, v=.4: [(i * pas, cloche(N(n), s), v) for i, n in enumerate(notes)]


def calcules():
    t = T(0.8); souffle = filtre(bruit(0.95), 250, 2600); tt = T(0.95)
    # la bille : elle roule sur le bord du cylindre et ralentit (5,6 s), puis saute de case en case
    d = 5.6; tb = T(d); u = tb / d; tour = np.cumsum((2.3 - 1.5 * u)) / SR
    roule = filtre(bruit(d), 500, 3200) * (.55 + .45 * np.sin(2 * np.pi * tour) ** 2) * np.minimum(1, tb / .25) * (1 - .55 * u) * np.minimum(1, (d - tb) / .5)
    sauts, at = [], 5.35
    for k in range(15):
        sauts.append((at, bois(1500 + rng.random() * 900, .06, 95, .6), .55 * (1 - k / 19))); at += .07 + .016 * k + rng.random() * .05
    return {
        'ui': [filtre(bois(1150, .05, 120, .15), None, 4000) * .5],
        'deny': [pose((0, bois(210, .14, 38, .1), .7), (.13, bois(175, .16, 34, .1), .7))],
        'tick': [filtre(bois(f, .035, 170, .5), None, 5000) * .4 for f in (720, 800, 880)],
        'stop': [salle(pose((0, bois(f, .16, 34, .5), .8), (.012, bois(f * 4.1, .05, 110, .4), .3)), .4, .12) for f in (118, 126, 134)],
        'lever': [salle(pose((0, bois(300, .08, 60, .7), .5), (.09, filtre(bruit(.32), 300, 1800) * np.sin(np.pi * T(.32) / .32) ** 2, .22), (.13, bois(160, .16, 30, .4), .6)), .5, .12)],
        'peg': [bois(f, .05, 100, .5) * .7 for f in (980, 1040, 1110)],
        'petit': [salle(pose(*air([79, 84], .08, .7, .28)), 1, .2)],
        'win': [salle(pose(*air([72, 76, 79, 84], .085)), 1.6, .3), salle(pose(*air([74, 77, 81, 86], .085)), 1.6, .3)],
        'big': [salle(pose(*air([67, 72, 76, 79, 84, 79, 84, 88, 91], .1, 1.3), (.75, pluie(26, 1.5), .8)), 1.8, .3)],
        'bigwin': [salle(pose(*air([60, 67, 72, 76, 79, 84, 88, 91, 88, 91, 96], .13, 1.6), (1.1, pluie(70, 3.4), .9), *[(1.6 + i * .42, cloche(N(n), 1.6), .3) for i, n in enumerate([84, 88, 91, 96, 91, 96])]), 2, .3)],
        'chime': [salle(pose(*air([79, 86, 91], .14, 1.6, .32)), 2, .35)],
        'egal': [salle(pose(*air([72, 72], .13, .6, .25)), .9, .18)],
        'perdu': [salle(pose((0, filtre(cloche(N(63), .7, 1.4), None, 1400), .33), (.17, filtre(cloche(N(58), .9, 1.5), None, 1200), .33)), 1.1, .2)],
        'tease': [salle(pose(*[(i * .125, cloche(N(60 + i), .35, .5), .1 + i * .016) for i in range(11)]), 1, .25)],
        'huff': [pose((0, souffle * np.sin(np.pi * tt / .95) ** 1.5, .5), (.1, filtre(bruit(.7), 60, 260) * np.sin(np.pi * T(.7) / .7) ** 2, .9))],
        'bille': [pose((0, roule, .2), *sauts)],
        'verre': [salle(pose((0, cloche(2350, .8, .8), .18), (.32, filtre(bruit(.7), 900, 5000) * np.sin(np.pi * T(.7) / .7) ** 2 * (.6 + .4 * np.sin(2 * np.pi * 17 * T(.7))), .07)), .6, .15)],
    }


KENNEY = {'carte': ['card-slide-1', 'card-slide-2', 'card-slide-4', 'card-slide-6', 'card-slide-8'], 'retourne': ['card-place-1', 'card-place-2', 'card-place-4'],
          'melange': ['card-shuffle'], 'jetons': ['chip-lay-1', 'chip-lay-2', 'chip-lay-3', 'chips-stack-1', 'chips-stack-4'],
          'gain': ['chips-handle-1', 'chips-handle-3', 'chips-handle-6'], 'ramasse': ['chips-collide-1', 'chips-collide-3', 'chips-collide-4']}
CRETE = {'ui': .22, 'tick': .16, 'peg': .4, 'deny': .4, 'stop': .5, 'lever': .45, 'petit': .35, 'egal': .33, 'perdu': .42, 'tease': .4, 'huff': .6, 'bille': .5, 'verre': .35, 'bigwin': .75, 'big': .7}


def lire(f):
    x, sr = sf.read(f, dtype='float64', always_2d=True); x = x.mean(1)
    return resample_poly(x, SR, sr) if sr != SR else x


def coupe(x):  # ôte le vide de tête : un son doit partir quand on le demande
    k = np.flatnonzero(np.abs(x) > np.abs(x).max() * .02); return x[max(0, k[0] - 60):k[-1] + 400]


def ecrire(x, nom, debit):
    os.makedirs(SORTIE, exist_ok=True)
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', debit, os.path.join(SORTIE, nom)], input=x.astype(np.float32).tobytes(), check=True)


def main(kenney, atelier=None):
    sons = calcules(); sons.update({n: [lire(os.path.join(kenney, f + '.ogg')) for f in fs] for n, fs in KENNEY.items()})
    out, at, rep = [np.zeros(SR // 10)], SR // 10, {}
    for n, prises in sons.items():
        rep[n] = []
        for x in prises:
            x = coupe(x); x = x / np.abs(x).max() * CRETE.get(n, .6)
            k = min(len(x) // 4, SR // 50); x[-k:] *= np.linspace(1, 0, k)
            rep[n].append([round(at / SR, 3), round(len(x) / SR, 3)])
            x = np.concatenate([x, np.zeros(SR // 5)]); out.append(x); at += len(x)
    ecrire(np.concatenate(out), 'sons.mp3', '96k')
    json.dump(rep, open(os.path.join(SORTIE, 'reperes.json'), 'w', newline='\n'), separators=(',', ':'))
    print('sons.mp3', round(at / SR), 's,', len(rep), 'sons')
    if atelier:
        d = 48; n = d * SR; mix = np.zeros(n)
        voix = sorted(glob.glob(os.path.join(atelier, 'dit', '*.wav')))
        for i in range(min(260, len(voix) * 2)):
            x = lire(voix[rng.integers(len(voix))]); x = x / (np.sqrt((x ** 2).mean()) + 1e-6) * (.25 + .75 * rng.random() ** 2)
            j = rng.integers(n); mix[(np.arange(len(x)) + j) % n] += x  # la fin recouvre le début : la boucle est sans raccord
        for _ in range(26):
            x = lire(os.path.join(kenney, KENNEY[('jetons', 'gain', 'carte')[rng.integers(3)]][0] + '.ogg')); j = rng.integers(n); mix[(np.arange(len(x)) + j) % n] += x * 3
        ir = filtre(bruit(1.8), 150, 2200) * np.exp(-T(1.8) * 3); ir /= np.sqrt((ir ** 2).sum())
        w = np.fft.irfft(np.fft.rfft(filtre(np.tile(mix, 2), 120, 1700)[n:]) * np.fft.rfft(ir, n), n) + filtre(np.tile(mix, 2), 150, 1100)[n:] * .12
        w /= np.abs(w).max() / .7
        ecrire(np.concatenate([w, w[:SR * 3]]), 'salle.mp3', '56k')  # 3 s de plus : le jeu y enchaîne les deux bouts en fondu
        print('salle.mp3', d, 's')


if __name__ == '__main__':
    main(*sys.argv[1:])

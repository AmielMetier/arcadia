"""Voix des gens du casino : chaque phrase de casino/voix/textes.json dite par la voix de son personnage.
  python tools/casino-voix.py court <atelier>               -> <atelier>/court/french_24l (à faire une fois)
  python tools/casino-voix.py dire <atelier> [part/parts]   -> <atelier>/dit/<id>.<clé>.wav (reprend où il en était)
  python tools/casino-voix.py ranger <atelier>              -> casino/voix/<id>.mp3 et casino/voix/reperes.json
Synthèse : Pocket TTS de Kyutai (french_24l, export ONNX de vlapky/pocket-tts-onnx), échantillons de Common Voice, CC0 (champ « voix » de textes.json, 8,5 s au plus ; casino/voix/LICENSE.txt).
Un dernier mot « vip » : le salon VIP (casino/voix/vip/, phrases dans <atelier>/dit_vip) au lieu de la grande salle.
L'atelier contient pocket_tts_onnx.py, onnx/french_24l/ (modèles) et ref/ (échantillons de voix .wav).
Chaque phrase est relue par Whisper : si les mots n'y sont pas, on la refait et on garde la meilleure.
Une voix qui finit par +n ou -n est décalée de n demi-tons : une autre personne à partir du même échantillon.
Le modèle garde 1000 pas de mémoire, recopiés à chaque image : `court` en fait une version à 340 (10 fois plus rapide).
Prérequis : onnxruntime numpy scipy soundfile sentencepiece faster-whisper num2words onnx imageio-ffmpeg safetensors"""
import difflib, glob, json, os, re, subprocess, sys, unicodedata
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
SOUS_SOL = sys.argv[-1] == 'vip' and bool(sys.argv.pop())
VOIX = os.path.join(ICI, '..', 'casino', 'voix', *(['vip'] if SOUS_SOL else []))
DIT = 'dit_vip' if SOUS_SOL else 'dit'
SR = 24000


def phrases():
    d = json.load(open(os.path.join(VOIX, 'textes.json'), encoding='utf8'))
    out = [(q, k, t) for q, g in d['gens'].items() for k, t in g['l'].items()]
    out += [(q, f'd{i}.{j}', t) for i, s in enumerate(d['dialogues']) for j, (q, t) in enumerate(s['l'])]
    return d, out


def mots(t):
    t = unicodedata.normalize('NFD', t.lower().replace('œ', 'oe'))
    return re.sub(r'[^a-z0-9]+', '', ''.join(c for c in t if not unicodedata.combining(c)))


def tailler(x):
    """silences du début et de la fin ôtés, bords adoucis, niveau de la parole ramené à -20 dB"""
    n = SR // 100
    e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same'))
    on = np.where(e > max(0.006, e.max() * 0.03))[0]
    if not len(on):
        return x[:0]
    x = x[max(0, on[0] - SR // 40): on[-1] + SR // 12].copy()
    e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same'))
    x *= 0.1 / np.sqrt((x[e > e.max() * 0.1] ** 2).mean())
    k = SR // 100
    x[:k] *= np.linspace(0, 1, k); x[-3 * k:] *= np.linspace(1, 0, 3 * k)
    p = np.abs(x).max()
    return x * (0.89 / p) if p > 0.89 else x


def court(atelier, n=340):
    import onnx, shutil
    src, dst = (os.path.join(atelier, d, 'french_24l') for d in ('onnx', 'court'))
    os.makedirs(dst, exist_ok=True)
    for f in os.listdir(src):
        if not f.startswith('flow_lm_main'):
            shutil.copy(os.path.join(src, f), dst)
    m = onnx.load(os.path.join(src, 'flow_lm_main_int8.onnx'))
    for v in [*m.graph.input, *m.graph.output, *m.graph.value_info]:
        for d in v.type.tensor_type.shape.dim:
            if d.dim_value == 1000:
                d.dim_value = n
    onnx.save(m, os.path.join(dst, 'flow_lm_main_int8.onnx'))
    f = os.path.join(dst, 'bundle.json'); b = json.load(open(f, encoding='utf8'))
    for e in b['flow_lm_state_manifest']:
        if len(e['shape']) == 5:
            e['shape'][2] = n
    json.dump(b, open(f, 'w', encoding='utf8'))


def dire(atelier, part=0, parts=1):
    import soundfile as sf
    from faster_whisper import WhisperModel
    from num2words import num2words
    en_lettres = lambda s: re.sub(r'\d+', lambda m: num2words(int(m.group()), lang='fr'), s)
    sys.path.insert(0, atelier)
    from pocket_tts_onnx import PocketTTSOnnx
    d, todo = phrases()
    gens = list(d['gens'])
    tts = PocketTTSOnnx(models_dir=os.path.join(atelier, 'court'), language='french_24l', precision='int8', device='cpu', temperature=0.6, lsd_steps=2)
    ouir = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=2)
    os.makedirs(os.path.join(atelier, DIT), exist_ok=True)
    for q, k, t in todo:
        if gens.index(q) % parts != part:
            continue
        f = os.path.join(atelier, DIT, f'{q}.{k}.wav')
        if os.path.exists(f):
            continue
        ref = re.match(r'(.*?)([+-]\d+)?$', d['gens'][q]['voix']).group(1)
        ref = [r for r in glob.glob(os.path.join(atelier, 'ref', ref + '*.wav')) if not r.endswith('.16k.wav')][0]
        best = None
        for _ in range(5):
            x = tailler(np.asarray(tts.generate(t, ref), np.float32))
            if len(x) < SR // 5:
                continue
            y = np.interp(np.arange(0, len(x), SR / 16000), np.arange(len(x)), x).astype(np.float32)
            dit = ''.join(s.text for s in ouir.transcribe(np.pad(y, 4000), language='fr', beam_size=1)[0])
            s = difflib.SequenceMatcher(None, mots(en_lettres(t)), mots(en_lettres(dit))).ratio()
            s -= max(0, len(x) / SR - 1.2 - len(t) * 0.11) * 0.3  # une phrase qui traîne ou bégaie
            if best is None or s > best[0]:
                best = (s, x, dit)
            if s > 0.88:
                break
        sf.write(f, best[1], SR)
        print(f'{best[0]:.2f} {q}.{k} {len(best[1]) / SR:.1f}s | {t} | {best[2].strip() if best[0] < 0.93 else ""}', flush=True)


BANDES = (0, 300, 1000, 3000, 6000, 12000)
NATUREL = (36, 44, 14, 4, 2)  # part de l'énergie d'une voix parlée, prise de près, dans chaque bande (%)


def timbre(xs):
    """correction propre à une personne (dB, au centre de chaque bande) : la synthèse sort étouffée, on rend la clarté d'une vraie voix"""
    x = np.concatenate(xs); S = np.abs(np.fft.rfft(x)) ** 2; f = np.fft.rfftfreq(len(x), 1 / SR)
    e = np.array([S[(f >= a) & (f < b)].sum() for a, b in zip(BANDES, BANDES[1:])])
    db = 10 * np.log10(np.array(NATUREL) / (100 * e / e.sum()))
    return np.clip(db - db[:2].mean(), -4, 9) * 0.8


def finir(x, db5):
    """finition d'une phrase : grondement et sifflantes ôtés, un peu de corps, niveaux resserrés (les fins de phrase restent audibles)"""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    X = np.fft.rfft(np.pad(x, (0, SR // 2))); f = np.maximum(np.fft.rfftfreq(len(x) + SR // 2, 1 / SR), 1)
    db = np.interp(np.log2(f), np.log2([170, 550, 1800, 4200, 8000]), db5) - 10 * np.log10(1 + (70 / f) ** 6)
    y = np.fft.irfft(X * 10 ** (db / 20))[:len(x)]
    S = np.fft.rfft(y); fs = np.fft.rfftfreq(len(y), 1 / SR); aigu = np.fft.irfft(S * (1 / (1 + (5200 / np.maximum(fs, 1)) ** 8)), len(y))
    env = lambda q, ms: np.sqrt(uniform_filter1d(q ** 2, int(SR * ms / 1000)) + 1e-10)
    e, a = env(y, 12), env(aigu, 6)
    y = y - aigu * (1 - np.minimum(1, 0.42 * e / a) ** 0.6)  # sifflantes
    e = maximum_filter1d(env(y, 25), SR // 50); ref = np.sqrt((y[e > e.max() * 0.15] ** 2).mean())
    g = np.clip((np.maximum(e, ref * 0.12) / ref) ** -0.4, 0.5, 1.8); g[e < ref * 0.06] = 1  # souffle non remonté
    y = y * uniform_filter1d(g, SR // 50); e = env(y, 25); y *= 0.115 / np.sqrt((y[e > e.max() * 0.15] ** 2).mean())
    return (np.tanh(y / 0.9) * 0.9).astype(np.float32)


def ranger(atelier):
    import imageio_ffmpeg, soundfile as sf
    from scipy.signal import resample_poly
    d, todo = phrases()
    rep = {}
    for q, g in d['gens'].items():
        m = re.search(r'([+-]\d+)$', g['voix']); k = 2 ** (int(m.group(1)) / 12) if m else 1
        out, at, rep[q] = [], 0, {}
        dits = [sf.read(f, dtype='float32')[0] for f in glob.glob(os.path.join(glob.escape(atelier), DIT, q + '.*.wav'))]
        db5 = timbre(dits) if dits else np.zeros(5)
        for _, c, _ in [p for p in todo if p[0] == q]:
            f = os.path.join(atelier, DIT, f'{q}.{c}.wav')
            if not os.path.exists(f):
                print('manque', q, c); continue  # le jeu montre alors le sous-titre sans la voix
            x, _ = sf.read(f, dtype='float32')
            if k != 1:
                x = resample_poly(x, 1000, round(1000 * k)).astype(np.float32)
            x = finir(x, db5)
            rep[q][c] = [round(at / SR, 3), round(len(x) / SR, 3)]
            x = np.concatenate([x, np.zeros(SR * 3 // 10, np.float32)])  # du vide entre deux phrases : le mp3 décale un peu
            out.append(x); at += len(x)
        subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '80k', os.path.join(VOIX, q + '.mp3')], input=np.concatenate(out or [np.zeros(SR, np.float32)]).tobytes(), check=True)
    with open(os.path.join(VOIX, 'reperes.json'), 'w', encoding='utf8', newline='\n') as f:
        json.dump(rep, f, separators=(',', ':'))
    print(len(rep), 'personnes', round(sum(v[1] for r in rep.values() for v in r.values())), 's')


if __name__ == '__main__':
    if sys.argv[1] == 'court':
        court(sys.argv[2])
    elif sys.argv[1] == 'dire':
        dire(sys.argv[2], *map(int, sys.argv[3].split('/')) if len(sys.argv) > 3 else ())
    else:
        ranger(sys.argv[2])

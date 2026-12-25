"""Compose et enregistre la musique du jeu : un coupé décalé doux, original, qui boucle sans coupure.
Usage : python3 tools/musique.py  (demande numpy, scipy et ffmpeg)"""
import subprocess, numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR, BPM, BARS = 44100, 122, 24
S = 60 / BPM / 4                       # une double croche
LOOP = int(round(BARS * 16 * S * SR))  # la boucle, en échantillons
rng = np.random.default_rng(225)
N = LOOP * 3                            # trois tours : on garde celui du milieu, le raccord est parfait
buses = {k: np.zeros((N, 2)) for k in ('drums', 'bass', 'gtr', 'mel', 'pad')}
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(bus, y, step, vol=1., pan=0., late=0.):
    for lap in (0, 1, 2):
        i = int((step * S + late) * SR) + lap * LOOP
        y2 = y[:N - i]; buses[bus][i:i + len(y2), 0] += y2 * vol * np.cos((pan + 1) * np.pi / 4); buses[bus][i:i + len(y2), 1] += y2 * vol * np.sin((pan + 1) * np.pi / 4)
def T(d): return np.arange(int(d * SR)) / SR
def filt(y, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), y)
cache = {}
def memo(f):
    def g(*a):
        k = (f.__name__,) + a
        if k not in cache: cache[k] = f(*a)
        return cache[k]
    return g
@memo
def guitar(m, d, bright):              # corde pincée (Karplus-Strong), son clair et étouffé
    f = hz(m); n = int(SR / f); L = int(d * SR); x = np.zeros(L); x[:n] = filt(rng.uniform(-1, 1, n), 'lowpass', bright); a = np.zeros(n + 2); a[0] = 1; g = .5 * .9945 ** (f / 220 + .4); a[n] = -g; a[n + 1] = -g
    y = lfilter([1], a, x); t = T(d); y = y[:len(t)] * np.exp(-t * 3.2) * np.minimum(1, (d - t) * 60); y = filt(y, 'highpass', 180); return y / (np.abs(y).max() + 1e-9)
@memo
def balafon(m):
    f, t = hz(m), T(.7); y = np.sin(2 * np.pi * f * t) * np.exp(-t * 7.5) + .28 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 22) + .1 * np.sin(2 * np.pi * f * 9.2 * t) * np.exp(-t * 50) + .1 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t * 11); return y * np.minimum(1, t * 900)
@memo
def bass(m, d):
    f, t = hz(m), T(d); y = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) * np.exp(-t * 6) + .12 * np.sin(6 * np.pi * f * t) * np.exp(-t * 10); return np.tanh(y * 1.3) * np.minimum(1, t * 250) * np.exp(-t * 1.6) * np.minimum(1, (d - t) * 45)
@memo
def flute(m, d):                       # mélodie douce, un peu sifflée
    f, t = hz(m), T(d); v = 1 + .006 * np.sin(2 * np.pi * 5.4 * t) * np.minimum(1, t * 4); p = 2 * np.pi * np.cumsum(f * v) / SR; y = np.sin(p) + .22 * np.sin(2 * p) + .07 * np.sin(3 * p) + .03 * filt(rng.normal(size=len(t)), 'bandpass', [f * .9, min(f * 2.2, 15000)]); return y * np.minimum(1, t * 28) * np.minimum(1, (d - t) * 14)
@memo
def pad(m, d):
    t = T(d); y = sum(((hz(m) * c * t) % 1) * 2 - 1 for c in (.996, 1, 1.0045)); y = filt(y, 'lowpass', 900, 2); return y / 3 * np.minimum(1, t * 3) * np.minimum(1, (d - t) * 3)
t = T(.32); KICK = np.sin(2 * np.pi * (46 * t + 9.5 * (1 - np.exp(-t * 26)) / 2.6)) * np.exp(-t * 11) + .12 * filt(rng.normal(size=len(t)), 'lowpass', 3000) * np.exp(-t * 180)
t = T(.18); SNARE = (.55 * np.sin(2 * np.pi * 205 * t) * np.exp(-t * 30) + .5 * filt(rng.normal(size=len(t)), 'bandpass', [1400, 7000]) * np.exp(-t * 26))
t = T(.06); RIM = (np.sin(2 * np.pi * 1720 * t) + .6 * np.sin(2 * np.pi * 2450 * t)) * np.exp(-t * 95)
t = T(.07); SHAKE = filt(rng.normal(size=len(t)), 'highpass', 6200) * np.exp(-t * 62) * np.minimum(1, t * 260)
t = T(.2); CLAP = filt(rng.normal(size=len(t)), 'bandpass', [900, 4200]) * (np.exp(-t * 24) * .8 + sum(np.where((t > a) & (t < a + .009), 1, 0) for a in (0, .011, .022)))
def conga(f, d=.26):
    t = T(d); return np.sin(2 * np.pi * (f * t + 1.1 * (1 - np.exp(-t * 40)))) * np.exp(-t * 17) + .12 * filt(rng.normal(size=len(t)), 'bandpass', [800, 3500]) * np.exp(-t * 90)
CO, CL, CS = conga(232), conga(176), conga(345, .12)
# — harmonie : do, fa, sol, fa, toujours lumineuse —
ROOT = [48, 53, 55, 53]; CH = {48: [60, 64, 67, 72, 76], 53: [60, 65, 69, 72, 77], 55: [59, 62, 67, 71, 74]}
RIFF1 = [0, None, 2, 3, None, 2, 4, None, 3, None, 2, 3, 1, None, 2, None]   # deux guitares qui se répondent
RIFF2 = [None, 3, None, None, 4, None, None, 3, None, 4, None, None, 3, None, None, 2]
MEL_A = [[(0, 76, 3), (3, 79, 3), (6, 76, 2), (10, 74, 2), (12, 72, 4)], [(0, 77, 3), (3, 81, 3), (6, 77, 2), (10, 76, 2), (12, 74, 4)], [(0, 74, 3), (3, 79, 3), (6, 74, 2), (8, 76, 2), (10, 77, 2), (12, 79, 4)], [(0, 81, 3), (3, 79, 3), (6, 77, 2), (10, 76, 2), (12, 74, 3)]]
MEL_B = [[(2, 72, 1), (3, 74, 1), (4, 76, 2), (8, 76, 1), (10, 79, 2), (14, 76, 2)], [(2, 72, 1), (3, 74, 1), (4, 77, 2), (8, 77, 1), (10, 81, 2), (14, 77, 2)], [(2, 71, 1), (3, 74, 1), (4, 79, 2), (8, 79, 1), (10, 83, 2), (14, 79, 2)], [(0, 84, 3), (4, 81, 2), (7, 79, 2), (10, 77, 2), (13, 74, 2)]]
hum = lambda a=.004: float(rng.uniform(0, a))
for bar in range(BARS):
    sec, k = bar // 8, bar * 16; r = ROOT[bar % 4]; c = CH[r]; fill = bar % 8 == 7
    for q in (0, 4, 8, 12):
        if not (sec == 2 and bar % 8 < 2 and q in (4, 12)): put('drums', KICK, k + q, .6)
    for q, v in ((3, .46), (6, .6), (10, .42), (12, .66), (15, .24)): put('drums', SNARE, k + q, v * (.55 if sec == 0 else .72), .08, hum())  # la caisse claire « coupé décalé », 3-3-4
    if fill:
        for q, v in ((13, .4), (14, .5), (15, .62)): put('drums', SNARE, k + q, v * .7, .08)
    for q in range(16): put('drums', SHAKE, k + q, (.3 if q % 4 == 2 else .19 if q % 2 == 0 else .12) * rng.uniform(.85, 1.1), .35, hum() + (.008 if q % 2 else 0))
    for q, s, v in ((2, CS, .2), (4, CL, .3), (7, CO, .34), (8, CO, .24), (11, CS, .2), (14, CO, .34), (15, CO, .26)): put('drums', s, k + q, v, -.4, hum())
    for q in (0, 3, 6, 10, 12): put('drums', RIM, k + q, .07 if sec else .1, -.2, hum(.003))
    if sec:
        for q in (4, 12): put('drums', CLAP, k + q, .17, 0, .004)
    for q, o, d, v in ((0, 0, 2.6, .9), (3, 0, 2, .7), (6, 7, 1.8, .72), (8, 12, 1.4, .5), (10, 7, 1.8, .68), (12, 0, 2, .82), (14, -5 if r > 50 else 4, 1.8, .6)): put('bass', bass(r - 12 + o if r - 12 + o > 34 else r + o, round(d * S, 3)), k + q, v)
    for q in range(16):
        if RIFF1[q] is not None: put('gtr', guitar(c[RIFF1[q]] + 12, .42, 4200), k + q, .27 * (1.15 if q % 4 == 0 else .9) * rng.uniform(.9, 1.05), -.5, hum())
        if RIFF2[q] is not None and sec: put('gtr', guitar(c[RIFF2[q]] + 12, .36, 5200), k + q, .22 * rng.uniform(.9, 1.05), .5, hum())
    if sec == 0:
        for q, m, d in MEL_A[bar % 4]: put('mel', balafon(m), k + q, .3, .18, hum()); put('mel', balafon(m - 12), k + q, .12, .18)
    elif sec == 1:
        for q, m, d in MEL_B[bar % 4]: put('mel', flute(m, round(d * S * 1.12, 3)), k + q, .15, .1, hum(.006)); put('mel', balafon(m), k + q, .13, -.15)
    else:
        for q, m, d in MEL_A[bar % 4]: put('mel', flute(m, round(d * S * 1.1, 3)), k + q, .12, -.1, hum(.006))
        for q, m, d in MEL_A[bar % 4]: put('mel', balafon(m + (3 if m in (72, 74) else 4) if m != 77 else 81), k + q, .15, .25, hum())
        for q in (6, 14): put('gtr', sum(guitar(n, .3, 3000) for n in c[1:4]), k + q, .08, .15)
    for n in c[:3]: put('pad', pad(n, round(16 * S + .25, 3)), k, .055 if sec == 0 else .045, {0: -.6, 1: 0, 2: .6}[c.index(n)])
# — mixage : un peu d'espace, la basse respire avec la grosse caisse, niveau doux —
t = T(1.1); IR = np.stack([filt(rng.normal(size=len(t)), 'bandpass', [350, 6000]) * np.exp(-t * 5.2) for _ in '12'], 1); IR /= np.sqrt((IR ** 2).sum(0))
send = buses['gtr'] * .16 + buses['mel'] * .24 + buses['pad'] * .1 + buses['drums'] * .035
wet = np.stack([fftconvolve(send[:, i], IR[:, i])[:N] for i in (0, 1)], 1)
duck = np.ones(N); beat = 4 * S * SR
ph = (np.arange(N) % beat) / SR; duck = 1 - .34 * np.exp(-ph * 13)
mix = buses['drums'] * .8 + buses['bass'] * .33 * duck[:, None] + buses['gtr'] * 1.25 + buses['mel'] * 1.3 + buses['pad'] * duck[:, None] + wet * 1.
mix = np.stack([filt(filt(mix[:, i], 'highpass', 32), 'lowpass', 13500, 1) for i in (0, 1)], 1); mix = np.tanh(mix / np.percentile(np.abs(mix), 99.8) * .62)
PRE = int(.12 * SR); out = mix[LOOP - PRE:LOOP * 2 + int(.25 * SR)]; out = out / np.abs(out).max() * .8
p = subprocess.Popen(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k', 'src/client/assets/musique.mp3'], stdin=subprocess.PIPE); p.communicate(out.astype('<f4').tobytes())
print(f'boucle : {LOOP / SR:.4f} s'); np.save('/tmp/mix.npy', out)

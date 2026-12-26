"""Compose et enregistre la musique du jeu : un coupé décalé posé, original, qui boucle sans coupure.
Guitare en boucle, kora, balafon, percussions à la main. Calme : on doit pouvoir jouer une heure sans y penser.
Usage : python3 tools/musique.py  (demande numpy, scipy et ffmpeg)"""
import subprocess, numpy as np
from scipy.signal import lfilter, butter, sosfilt, fftconvolve
SR, BPM, BARS = 44100, 100, 24
S = 60 / BPM / 4                       # une double croche
LOOP = int(round(BARS * 16 * S * SR))  # la boucle, en échantillons
rng = np.random.default_rng(225)
N = LOOP * 3                            # trois tours : on garde celui du milieu, le raccord est parfait
buses = {k: np.zeros((N, 2)) for k in ('perc', 'bass', 'gtr', 'kora', 'bala', 'pad')}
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
def corde(m, d, bright, sus, pluck):    # corde pincée (Karplus-Strong), accordée au centième de ton près
    f = hz(m); per = SR / f - .5; n = int(per); fr = per - n; L = int(d * SR); x = np.zeros(L); e = filt(rng.uniform(-1, 1, n), 'lowpass', bright); k = max(1, int(n * pluck)); e = e - np.roll(e, k); x[:n] = e
    a = np.zeros(n + 3); a[0] = 1; g = sus ** (220 / f); a[n] = -g * .5 * (1 - fr); a[n + 1] = -g * .5; a[n + 2] = -g * .5 * fr
    t = T(d); y = lfilter([1], a, x)[:len(t)]; y = y * np.minimum(1, t * 700) * np.minimum(1, (d - t) * 22); return y / (np.abs(y).max() + 1e-9)
@memo
def guitare(m, d): return filt(filt(corde(m, d, 2600, .985, .16), 'highpass', 150), 'lowpass', 4200) * np.exp(-T(d) * 1.9)
@memo
def kora(m): d = 1.7; y = corde(m, d, 5200, .994, .09); return filt(y, 'highpass', 220) * np.exp(-T(d) * 1.7)
@memo
def balafon(m):
    f, t = hz(m), T(.8); y = np.sin(2 * np.pi * f * t) * np.exp(-t * 6.5) + .2 * np.sin(2 * np.pi * f * 3.93 * t) * np.exp(-t * 24) + .1 * np.sin(2 * np.pi * f * 2.01 * t) * np.exp(-t * 10); return y * np.minimum(1, t * 500)
@memo
def bass(m, d):
    f, t = hz(m), T(d); y = np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t) * np.exp(-t * 5) + .08 * np.sin(6 * np.pi * f * t) * np.exp(-t * 9); return y * np.minimum(1, t * 140) * np.exp(-t * 1.5) * np.minimum(1, (d - t) * 30)
@memo
def pad(m, d):
    t = T(d); y = sum(np.sin(2 * np.pi * hz(m) * c * t) + .25 * np.sin(4 * np.pi * hz(m) * c * t) for c in (.997, 1, 1.003)); return y / 3 * np.minimum(1, t * 1.6) * np.minimum(1, (d - t) * 1.6)
t = T(.3); KICK = np.sin(2 * np.pi * (52 * t + 2.2 * (1 - np.exp(-t * 26)))) * np.exp(-t * 11) * np.minimum(1, t * 500)
t = T(.16); BALAI = filt(rng.normal(size=len(t)), 'bandpass', [1100, 4600]) * np.exp(-t * 30) * np.minimum(1, t * 260) + .35 * np.sin(2 * np.pi * 195 * t) * np.exp(-t * 34)   # la caisse claire, aux balais
t = T(.08); SHAKE = filt(rng.normal(size=len(t)), 'bandpass', [4200, 9500]) * np.exp(-t * 48) * np.minimum(1, t * 120)
t = T(.05); BOIS = np.sin(2 * np.pi * 1180 * t) * np.exp(-t * 95)
def conga(f, d=.3): t = T(d); return np.sin(2 * np.pi * (f * t + .8 * (1 - np.exp(-t * 36)))) * np.exp(-t * 14) * np.minimum(1, t * 600) + .06 * filt(rng.normal(size=len(t)), 'bandpass', [700, 2600]) * np.exp(-t * 90)
CO, CL, CS = conga(220), conga(165), conga(330, .14)
# — harmonie : sol majeur, ouverte et douce. Deux tournes de quatre mesures —
TOURNES = [[(43, (59, 62, 67, 71)), (48, (60, 64, 67, 71)), (40, (59, 62, 66, 71)), (50, (57, 62, 66, 69))], [(48, (60, 64, 67, 74)), (50, (62, 66, 69, 74)), (43, (59, 62, 67, 74)), (40, (59, 64, 67, 71))]]
GUIT = [(0, 0), (3, 2), (4, 1), (6, 3), (8, 2), (11, 1), (12, 3), (14, 2)]     # l'arpège, en 3-3-2, toujours le même geste
KORA = [[(0, 86), (2, 83), (3, 81), (6, 79), (10, 83)], [(1, 79), (3, 81), (4, 83), (7, 86), (10, 84), (12, 83)], [(0, 83), (3, 79), (4, 78), (6, 79), (10, 74)], [(2, 81), (3, 78), (4, 74), (8, 76), (10, 78)]]
KORB = [[(0, 79), (3, 84), (6, 83), (10, 79)], [(0, 81), (3, 86), (6, 84), (8, 83), (10, 81)], [(0, 83), (3, 79), (6, 74), (8, 76), (10, 79)], [(2, 76), (3, 79), (6, 83), (10, 79)]]
BALA = [[(0, 71), (3, 74), (6, 79), (10, 74)], [(0, 72), (3, 76), (6, 79), (12, 76)], [(0, 71), (3, 74), (6, 78), (10, 74)], [(0, 69), (3, 74), (6, 78), (11, 74)]]
hum = lambda a=.006: float(rng.uniform(0, a))
for bar in range(BARS):
    sec, k = bar // 8, bar * 16; r, c = TOURNES[(bar // 4) % 2 if sec in (1, 3) else 0][bar % 4]; leger = sec == 2
    put('perc', KICK, k, .55); put('perc', KICK, k + 8, .42)
    if not leger: put('perc', KICK, k + 4, .22); put('perc', KICK, k + 12, .22)
    for q, v in ((3, .3), (6, .42), (10, .26), (12, .46)): put('perc', BALAI, k + q, v * (.5 if leger else .8), .1, hum())   # le 3-3-4 du coupé décalé, tout doux
    for q in range(16): put('perc', SHAKE, k + q, (.13 if q % 4 == 2 else .07 if q % 2 == 0 else .045) * rng.uniform(.8, 1.1), .35, hum() + (.012 if q % 2 else 0))
    for q, s, v in ((2, CS, .1), (4, CL, .2), (7, CO, .22), (11, CS, .1), (14, CO, .22), (15, CO, .13)): put('perc', s, k + q, v, -.4, hum())
    if sec in (1, 3):
        for q in (0, 3, 6, 10, 12): put('perc', BOIS, k + q, .05, -.25, hum(.003))
    for q, o, d, v in ((0, 0, 5, .9), (6, 7 if r < 45 else -5, 3, .55), (8, 0, 3, .6), (12, 12 if r < 45 else 7, 3, .5)): put('bass', bass(r + o - (12 if r + o > 55 else 0), round(d * S, 3)), k + q, v)
    for q, i in GUIT: put('gtr', guitare(c[i], .9), k + q, (.34 if q in (0, 6, 12) else .26) * rng.uniform(.88, 1.05), -.35, hum())
    for i, n in enumerate(c[:3]): put('pad', pad(n, round(16 * S + .5, 3)), k, .07, (-.5, 0, .5)[i])
    if sec in (0, 2) and bar % 8 < 6 or sec == 3:
        for q, m in KORA[bar % 4] if TOURNES[(bar // 4) % 2 if sec in (1, 3) else 0] is TOURNES[0] else KORB[bar % 4]: put('kora', kora(m), k + q, .2 * rng.uniform(.8, 1.05), .3, hum(.01))
    if sec in (1, 2):
        for q, m in (BALA[bar % 4] if TOURNES[(bar // 4) % 2 if sec == 1 else 0] is TOURNES[0] else [(q, m - 12) for q, m in KORB[bar % 4]]): put('bala', balafon(m), k + q, .2 * rng.uniform(.85, 1.05), -.1, hum(.008))
# — mixage : rond, aucun aigu qui pique, un peu de salle —
t = T(1.2); IR = np.stack([filt(rng.normal(size=len(t)), 'bandpass', [300, 4200]) * np.exp(-t * 5) for _ in '12'], 1); IR /= np.sqrt((IR ** 2).sum(0))
for k, v in {'perc': .72, 'bass': .27, 'gtr': 1.9, 'kora': 4.2, 'bala': 1.7, 'pad': .8}.items(): buses[k] *= v   # l'équilibre : les cordes devant, la basse en dessous
send = buses['kora'] * .4 + buses['bala'] * .32 + buses['gtr'] * .22 + buses['perc'] * .05; wet = np.stack([fftconvolve(send[:, i], IR[:, i])[:N] for i in (0, 1)], 1)
d = int(3 * S * SR); echo = np.zeros((N, 2)); echo[d:] = buses['kora'][:-d, ::-1] * .22
mix = buses['perc'] + buses['bass'] + buses['gtr'] + buses['kora'] + buses['bala'] + buses['pad'] + wet + echo
mix = np.stack([filt(filt(mix[:, i], 'highpass', 38), 'lowpass', 9500, 1) for i in (0, 1)], 1); mix = mix / np.abs(mix).max() * .82
rms = lambda x: 20 * np.log10(np.sqrt((x[LOOP:2 * LOOP] ** 2).mean()) + 1e-9); print({k: round(rms(v), 1) for k, v in buses.items()})
marge = int(.12 * SR); out = mix[LOOP - marge:2 * LOOP + marge].astype('<f4')
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-af', 'alimiter=limit=0.7:level=false', '-c:a', 'libmp3lame', '-b:a', '64k', '-joint_stereo', '1', 'src/client/assets/musique.mp3'], input=out.tobytes(), check=True)
print('boucle', LOOP / SR, 's')

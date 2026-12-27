"""Спокойный метал для меню: чистая гитара перебором, потом тяжёлые аккорды и соло. 75 ударов в минуту, ре минор, 24 такта.
Нужны numpy и scipy:  python3 tools/metal_menu.py ПАПКА  -> menu.wav (петля, края как в metal.py)
В игру:  ffmpeg -i ПАПКА/menu.wav -c:a libmp3lame -b:a 80k -map_metadata -1 src/assets/menu.mp3"""
import sys
import numpy as np
from scipy.signal import fftconvolve, lfilter
from synth import *

E8 = 60 / 75 / 2              # восьмая, секунды
BAR = 8 * E8
BARS = 24
LOOP = int(round(BARS * BAR * SR))
N = LOOP + 6 * SR
zeros = lambda: np.zeros(N)
T = lambda bar, e=0: bar * BAR + e * E8

# такт: корень тяжёлого аккорда, перебор восьмыми, аккорд подклада
CHORDS = [
 (38, (50,57,62,65,69,65,62,57), (62,65,69)),      # Dm
 (46, (46,53,58,62,65,62,58,53), (62,65,70)),      # Bb
 (41, (41,53,57,60,65,60,57,53), (60,65,69)),      # F
 (48, (48,55,60,64,67,64,60,55), (60,64,67)),      # C
 (43, (43,50,58,62,67,62,58,50), (62,67,70)),      # Gm
 (38, (50,57,62,65,69,65,62,57), (62,65,69)),      # Dm
 (46, (46,53,58,62,65,62,58,53), (62,65,70)),      # Bb
 (45, (45,52,57,61,64,61,57,52), (61,64,69))]      # A
# соло: (нота, сколько восьмых)
SOLO = [
 [(74,3),(76,1),(77,4)], [(77,3),(76,1),(74,4)], [(72,3),(74,1),(77,2),(81,2)], [(79,6),(76,2)],
 [(82,3),(81,1),(79,4)], [(81,3),(79,1),(77,4)], [(74,2),(77,2),(82,2),(81,2)], [(76,3),(77,1),(73,4)]]
UNDER = {72:69, 74:69, 76:72, 77:74, 79:76, 81:77, 82:79}      # второй голос ниже; где он спорит с аккордом, своя нота
UNDER_AT = {1: {74:70}, 6: {74:70, 82:77}, 4: {79:74}, 7: {76:73, 73:69}}

# ---------- чистая гитара ----------
def clean_note(m, d, seed):
    x = ks(m, d, 0, seed); x = .75 * filt(x, 'low', 1800, 1) + .35 * filt(x, 'low', 5200)
    return fade(x, .001, .35)
clean = zeros()
for b in range(BARS):
    v = (1, .85, .8)[b // 8]
    for e, m in enumerate(CHORDS[b % 8][1]):
        put(clean, clean_note(m, 2.6 if e else 3.4, 300 + b * 8 + e), T(b, e) + (e % 3) * .003, v * (1 if e == 0 else .72 if e % 2 else .82))
def chorus(x, depth, rate, ph):
    """плавающая задержка: одна гитара звучит как две"""
    i = np.arange(N); d = (.011 + depth * np.sin(2 * np.pi * rate * i / SR + ph)) * SR
    return np.interp(i - d, i, x, left=0)
cl = [.7 * clean + .6 * chorus(clean, .0022, .45, p) for p in (0, 2.4)]

# ---------- подклад ----------
pad = [zeros(), zeros()]
for b in range(BARS):
    v = (.7, 1, 1)[b // 8]
    for m in CHORDS[b % 8][2]:
        for c in (0, 1):
            d = BAR + .9; x = saw(hz(m - 12) * (1.004 if c else .996), d, .2 + c * .3) + saw(hz(m) * (.997 if c else 1.003), d, .6) * .5
            put(pad[c], fade(x, .8, .9), T(b), v)
pad = [filt(filt(x, 'low', 1100), 'high', 180) for x in pad]

# ---------- тяжёлые гитары, бас, соло: со второго круга ----------
def heavy(seed, det):
    out = zeros()
    for b in range(8, BARS):
        r = CHORDS[b % 8][0]; hits = [(0, 8)] if b % 4 != 3 else [(0, 6), (6, 2)]
        for e, l in hits:
            x = sum(g * ks(r + iv, l * E8 + .05, 0, seed * 100 + b * 5 + iv, det) for iv, g in ((0, 1), (7, .8), (12, .5)))
            put(out, fade(x, .004, .06), T(b, e))
    return filt(amp(out, 5, seed), 'low', 5200)
hv = [heavy(31, -5), heavy(47, 6)]
bs = zeros()
for b in range(8, BARS):
    for e, l in ((0, 5), (5, 3)):
        put(bs, bass_note(CHORDS[b % 8][0], l * E8 * .97, 0), T(b, e), 1 if e == 0 else .7)
bs = bass_fx(bs)
def solo_note(m, d):
    t = tvec(d); vib = .22 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - .25) * 2.5, 0, 1)
    slide = -.6 * np.exp(-t * 45); f = hz(m + vib + slide)
    return fade((saw(f, d) + .5 * square(f, d, .2)) * (.7 + .3 * np.exp(-t * 3)), .012, .07)
solo, second = zeros(), zeros()
for b in range(8, BARS):
    p = 0
    for m, l in SOLO[b % 8]:
        put(solo, solo_note(m, l * E8 * .98), T(b, p))
        if b >= 16: put(second, solo_note({**UNDER, **UNDER_AT.get(b % 8, {})}[m], l * E8 * .98), T(b, p))
        p += l
voice = lambda x, s: filt(filt(amp(x * .35, 2.2, s), 'high', 250), 'low', 4200)
solo, second = voice(solo, 5), voice(second, 6)

# ---------- барабаны ----------
KICK, SNARE, HAT, RIDE = mk_kick(), mk_snare(), mk_hat(0), mk_hat(1)
CR = [mk_crash(8), mk_crash(9)]; TOM = [mk_tom(0), mk_tom(1)]; IRON = mk_clank(4); TICK = mk_clank(1)
dr = {k: zeros() for k in ('kick', 'sn', 'hl', 'hr', 'ir')}
for b in range(BARS):
    if b % 2: put(dr['ir'], IRON, T(b, 6), .6)                         # далёкая наковальня
    if b % 4 == 2: put(dr['ir'], TICK, T(b, 3), .35)
    if b < 8:
        if b >= 4:
            for e in range(0, 8, 2): put(dr['hl'], HAT, T(b, e), .35); put(dr['hr'], HAT, T(b, e), .2)
        if b == 7:
            for k, e in enumerate((5, 6, 6.5, 7, 7.5)): put(dr['sn'], TOM[k > 2], T(b, e), .45 + .08 * k)
        continue
    for e in (0, 4, 5) if b % 2 else (0, 3, 4): put(dr['kick'], KICK, T(b, e), 1 if e in (0, 4) else .6)
    for e in (2, 6): put(dr['sn'], SNARE, T(b, e), .8)
    for e in range(8): put(dr['hl'], HAT, T(b, e), .5 if e % 2 == 0 else .3); put(dr['hr'], HAT, T(b, e), .3)
    if b >= 16:
        for e in (0, 2, 4, 6): put(dr['hr'], RIDE, T(b, e), .4)
    if b == 15:
        for k, e in enumerate((6.5, 7, 7.5)): put(dr['sn'], TOM[k > 0], T(b, e), .7)
    if b in (8, 16):
        put(dr['hl'], CR[0], T(b), .7); put(dr['hr'], CR[1], T(b), .7)
    if b == 12: put(dr['hr'], CR[1], T(b), .4)

# ---------- сведение ----------
k = lambda x, level: level / rms(x)
def echo(x, sec, g): d = int(sec * SR); y = zeros(); y[d:] = x[:-d] * g; return y
out = []
send = [.8 * k(cl[c], .07) * cl[c] + .7 * k(solo, .075) * solo + .5 * k(second, .05) * second + .35 * dr['sn'] + .5 * dr['ir'] for c in (0, 1)]
wet = stereo_verb(send[0], send[1], 2.4, 250, 5500)
for c in (0, 1):
    x = k(cl[c], .085) * cl[c] + k(pad[c], .028) * pad[c] + k(hv[c], .062) * hv[c] + .15 * k(hv[1 - c], .062) * hv[1 - c] + k(bs, .062) * bs
    x = x + k(solo, .078) * (solo + echo(solo, E8 * (1.5 if c else 1), .22)) + k(second, .046) * second * (1.25 if c else .75)
    x = x + .24 * dr['kick'] + .24 * dr['sn'] + .10 * dr['hl' if c == 0 else 'hr'] + .05 * dr['ir'] + .30 * wet[c]
    out.append(x)
x = np.array(out); y = x[:, :LOOP].copy(); tail = x[:, LOOP:]; y[:, :tail.shape[1]] += tail
r = int(ROLL * SR); y = np.concatenate([y[:, -SR:], y, y[:, :SR]], 1); y = np.array([filt(c, 'high', 35) for c in y])
y = np.tanh(1.25 * y) * .9
save(sys.argv[1] + '/menu.wav', y[:, SR - r:SR + LOOP + r])
if len(sys.argv) > 2:         # уровни дорожек, если что-то надо подвинуть
    print({n: round(float(v), 4) for n, v in dict(clean=rms(cl[0]), pad=rms(pad[0]), heavy=rms(hv[0]), bass=rms(bs), solo=rms(solo)).items()})

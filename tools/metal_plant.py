"""Индастриал для заезда на Заводе: прямая бочка, наковальня, поршни, пар, гудок и тяжёлые гитары, без сэмплов. 125 ударов в минуту, до минор, 48 тактов.
Нужны numpy и scipy:  python3 tools/metal_plant.py ПАПКА
  plant.wav       петля, края как в metal.py
  plant-full.wav  целиком, с концовкой
В игру:  ffmpeg -i ПАПКА/plant.wav -c:a libmp3lame -b:a 96k -map_metadata -1 src/assets/metal-plant.mp3"""
import sys
import numpy as np
from scipy.signal import lfilter
from synth import *

S16 = 60 / 125 / 4            # шестнадцатая, секунды
BAR = 16 * S16
FORM = [('intro', 4), ('riff', 4), ('verse', 8), ('chorus', 8), ('riff', 4), ('press', 8), ('build', 4), ('final', 8)]
BARS = sum(n for _, n in FORM)
LOOP = int(round(BARS * BAR * SR)); N = LOOP + 5 * SR
END = BARS * BAR
T = lambda bar, s=0: bar * BAR + s * S16
zeros = lambda: np.zeros(N)

# ---------- ноты ----------
CH = {'Cm': (36, (0, 3, 7)), 'Ab': (44, (8, 0, 3)), 'Fm': (41, (5, 8, 0)), 'G': (43, (7, 11, 2)), 'Eb': (39, (3, 7, 10))}
PROG = [('Cm', 'Cm'), ('Ab', 'Ab'), ('Fm', 'Fm'), ('G', 'G'), ('Cm', 'Cm'), ('Eb', 'Eb'), ('Ab', 'G'), ('Cm', 'Cm')]
SONG = [                      # марш: нота, сколько восьмых
 [(72,3),(75,1),(74,2),(72,2)], [(72,3),(68,1),(70,2),(72,2)], [(77,3),(75,1),(74,2),(72,2)], [(74,4),(71,4)],
 [(72,3),(75,1),(79,2),(77,2)], [(75,3),(74,1),(72,2),(70,2)], [(68,2),(72,2),(71,2),(74,2)], [(72,6),(0,2)]]
for row in SONG: assert sum(l for _, l in row) == 8
# риффы: (шаг, длина, полутонов от до, глушёная?)
HEAD = [(0, 2, 0, 1), (3, 1, 0, 1), (4, 2, 0, 1), (6, 2, 3, 0), (8, 2, 0, 1), (11, 1, 0, 1)]
RIFF = [HEAD + [(12, 2, 1, 0), (14, 2, 0, 0)], HEAD[:4] + [(8, 2, 0, 1), (10, 2, 6, 0), (12, 4, 5, 0)]]
VERSE = [[(0, 2, 0, 1), (3, 2, 0, 1), (6, 1, 0, 1), (8, 2, 0, 1), (11, 2, 0, 1), (14, 2, 1, 0)], [(0, 2, 0, 1), (3, 2, 0, 1), (6, 1, 0, 1), (8, 4, 3, 0), (12, 3, -1, 0)]]
PRESS = [[(0, 7, 0, 0), (8, 5, 1, 0), (14, 1, 0, 1), (15, 1, 0, 1)], [(0, 7, 0, 0), (8, 4, 6, 0), (12, 4, 5, 0)]]
LINE = (0, 0, 12, 0, 0, 10, 0, 12, 0, 0, 13, 0, 12, 0, 7, 0)                          # секвенсор-конвейер
CALL = [[(60, 3), (63, 3), (62, 2)], [(60, 3), (58, 3), (59, 2)]]                       # куплет, восьмыми

def triad(chord, low=58): return [low + (pc - low) % 12 for pc in CH[chord][1]]
def under(m, chord):
    n = m - 3
    while n % 12 not in CH[chord][1]: n -= 1
    return n

gtr, kicks, snares, hats, crashes, toms, clanks, hammers, pistons, steam, horns = [], [], [], [], [], [], [], [], [], [], []
lead, second, chords, seq, heys = [], [], [], [], []
def riff(bar, pat):
    for s, l, o, mu in pat: gtr.append((T(bar, s), l * S16 * (.8 if mu else .96), 36 + o, mu))
def tune(bar, two):
    for i, row in enumerate(SONG):
        p = 0
        for m, l in row:
            if m:
                lead.append((T(bar + i, p * 2), l * 2 * S16 * .93, m, 1))
                if two: second.append((T(bar + i, p * 2), l * 2 * S16 * .93, under(m, PROG[i][p >= 4]), 1))
            p += l

b0 = 0
for name, n in FORM:
    for i in range(n):
        b = b0 + i; last = i == n - 1
        for s in range(0, 16, 4): kicks.append((T(b, s), .85 if name == 'intro' else 1))     # пресс не останавливается
        if name in ('intro', 'verse', 'press', 'build'):
            for s in range(0, 16, 2): pistons.append((T(b, s), .9 if s % 4 else .55, s // 2 % 2))
            for s in range(16): seq.append((T(b, s), 48 + LINE[s] + ((0, 1, 3, 7)[i] if name == 'build' else 0), (i * 16 + s) / (n * 16)))
        if name == 'intro':
            hammers += [(T(b, 4), .8), (T(b, 12), .8)]
            for s in (3, 6, 11, 14): clanks.append((T(b, s), .5, s % 4))
            if i >= 2: riff(b, VERSE[i % 2])
        if name == 'riff':
            riff(b, RIFF[i % 2])
            for s in (3, 11): kicks.append((T(b, s), .7))
            for s in range(2, 16, 4): hats.append((T(b, s), .85, True))
            hammers.append((T(b, 0), .7))
            if i % 2: heys.append((T(b, 12), 1))
        if name == 'verse':
            riff(b, VERSE[i % 2])
            for s in range(16): hats.append((T(b, s), (.6, .25, .7, .25)[s % 4], False))
            for s in (3, 6, 14): clanks.append((T(b, s), .5, (s + i) % 4))
            if i >= 2:
                p = 0
                for m, l in CALL[i % 2]: lead.append((T(b, p * 2), l * 2 * S16 * .85, m + (12 if i >= 6 else 0), .7)); p += l
            if i in (3, 7): heys.append((T(b, 12), 1))
        if name in ('chorus', 'final'):
            for h in (0, 8):
                c = PROG[i][h > 0]
                for s, l in ((0, 3), (3, 3), (6, 2)): gtr.append((T(b, h + s), l * S16 * .95, CH[c][0], 0))
                for s in (2, 6): chords.append((T(b, h + s), S16 * 1.4, triad(c), .8))
            for s in range(2, 16, 4): hats.append((T(b, s), .9, True))
            if name == 'final':
                for s in range(2, 16, 4): kicks.append((T(b, s), .7))
                hammers.append((T(b, 8), .6))
            heys.append((T(b, 12 if last else 14), i % 2)) if i % 2 else None
        if name == 'press':                                  # половинный темп: удар молота на третью долю
            riff(b, PRESS[i % 2]); hammers += [(T(b, 8), 1.1)] + ([(T(b, 14), .6)] if i % 2 else [])
            snares.append((T(b, 8), 1.1)); steam.append((T(b, 10), .8))
            for s in (3, 5, 11, 13): clanks.append((T(b, s), .5, (s + i) % 4))
            heys.append((T(b, 4), 1))
        if name == 'build':
            for s in range(16): gtr.append((T(b, s), S16 * .8, 36 + (0, 1, 3, 7)[i], 1))
            for s in range(0, 16, (4, 2, 2, 1)[i]):
                if not (last and s >= 14): snares.append((T(b, s), .45 + .5 * (i * 16 + s) / 64))
        if name in ('riff', 'verse', 'chorus', 'final'):
            snares.append((T(b, 4), 1))
            if last:
                for s in (10, 11): snares.append((T(b, s), .85))
                for k, s in enumerate((12, 13, 14, 15)): toms.append((T(b, s), .9, k // 2))
            else: snares.append((T(b, 12), 1))
        if name in ('intro', 'verse') and i % 2: steam.append((T(b, 14), .7))
    if name not in ('intro', 'build'):
        crashes.append((T(b0), 1))
        if n == 8: crashes.append((T(b0 + 4), .7))
    if name == 'intro': horns.append((T(b0), 2 * BAR * .95, 1))
    if name == 'press': horns += [(T(b0), BAR * .9, .8), (T(b0 + 4), BAR * .9, .8)]
    if name == 'build': horns.append((T(b0 + 2), 2 * BAR * .85, .9))
    if name in ('chorus', 'final'): tune(b0, name == 'final')
    b0 += n

# ---------- завод ----------
def mk_hammer():
    """паровой молот: низкий удар в землю и звон наковальни"""
    t = tvec(1.1); f = 38 + 90 * np.exp(-t * 30); r = np.random.default_rng(7)
    y = 1.3 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6)
    for j, q in enumerate((1, 1.47, 2.09, 2.56, 3.39, 4.61, 6.2)): y += .5 * np.sin(2 * np.pi * 415 * q * r.uniform(.98, 1.02) * t) * np.exp(-t * (4.5 + 3 * j)) / (1 + .2 * j)
    return fade(np.tanh(1.5 * (y + filt(noise(1.1, 71), 'high', 1200) * np.exp(-t * 55))), .0004, .2)
def mk_piston(k):
    t = tvec(.16); return fade(filt(noise(.16, 80 + k), 'band', [(260, 900), (420, 1500)][k], 2) * np.exp(-t * (24 + 8 * k)) * np.minimum(1, t / .008), .002, .03)
def mk_steam():
    t = tvec(.6); return fade(filt(filt(noise(.6, 90), 'high', 2600), 'low', 10000) * np.minimum(1, t / .02) * np.exp(-t * 5), .003, .1)
def horn(d, c):
    """заводской гудок: три трубы набирают давление, с сипом"""
    t = tvec(d); slide = 1 - .16 * np.exp(-t * 5) - .1 * np.clip((t - d + .35) / .35, 0, 1) ** 2; y = np.zeros(len(t))
    for k, f in enumerate((155.6, 196, 261.6, 311.1)):
        w = f * slide * (1 + (.004 if c else -.004) * (k - 1.5)) * (1 + .003 * np.sin(2 * np.pi * (4.3 + k * .4) * t)); y += saw(w, d, k * .23) * (1, .9, .9, .5)[k]
    y = filt(y, 'low', 1500) + .35 * filt(noise(d, 95 + c), 'band', [900, 3200])
    return fade(np.tanh(.8 * y) * np.minimum(1, t / .22), .01, .3)

# ---------- гитары и бас ----------
def guitar(seed, det, full):
    r = np.random.default_rng(seed); out = zeros(); cache = {}
    def power(m, d, mu, k): return sum(g * ks(m + iv, d, mu, k + iv, det + r.normal(0, 2)) for iv, g in ((0, 1), (7, .8), (12, .55)))
    for t, d, m, mu in gtr:
        key = (m, round(d, 3), mu, int(r.integers(3)))
        if key not in cache: cache[key] = fade(power(m, d + .02, mu, seed * 1000 + m * 7 + key[3] * 91), .0005, .02)
        put(out, cache[key], max(0, t + r.normal(0, .002)))
    if full: put(out, fade(power(36, 3.6, 0, seed), .0005, 2.5), END)
    return filt(amp(out, 9, seed), 'high', 80)
def bass(full):
    out = zeros()
    for t, d, m, mu in gtr: put(out, bass_note(m, d, mu), t)
    if full: put(out, fade(bass_note(36, 3.4, 0), .002, 2.2), END)
    return bass_fx(out)

KICK, SNARE, HAT = mk_kick(), mk_snare(), (mk_hat(0), mk_hat(1))
CRASH = [mk_crash(8), mk_crash(9)]; TOM = [mk_tom(0), mk_tom(1)]; CLANK = [mk_clank(k) for k in range(5)]; HAMMER, PISTON, STEAM = mk_hammer(), [mk_piston(0), mk_piston(1)], mk_steam()
def drums(full):
    d = {k: zeros() for k in ('kick', 'sn', 'ham', 'h0', 'h1', 'c0', 'c1', 'm0', 'm1')}; end = [(END, 1)] if full else []
    for t, v in kicks + end: put(d['kick'], KICK, t, v)
    for t, v in snares + end: put(d['sn'], SNARE, t, v)
    for t, v in hammers + end: put(d['ham'], HAMMER, t, v)
    for t, v, k in toms: put(d['sn'], TOM[k], t, v)
    for t, v, o in hats: put(d['h0'], HAT[o], t, v); put(d['h1'], HAT[o], t + .0004, v * .7)
    for t, v in crashes + end: put(d['h0'], CRASH[0], t, v * .8); put(d['h1'], CRASH[1], t, v * .8)
    for t, v, k in clanks: p = (.25, .8, .35, .7, .5)[k]; put(d['c0'], CLANK[k], t, v * (1 - p)); put(d['c1'], CLANK[k], t, v * p)
    for t, v, k in pistons: put(d['m0'], PISTON[k], t, v * (.8, .35)[k]); put(d['m1'], PISTON[k], t, v * (.35, .8)[k])
    for t, v in steam + end: put(d['m0'], STEAM, t, v * .5); put(d['m1'], STEAM, t + .004, v * .8)
    return d

# ---------- медь, секвенсор, крики ----------
def reeds(notes, g=1):
    out = [zeros(), zeros()]
    for t, d, m, v in notes:
        for shift, k in ((0, 1), (-12, .7)):                 # в октаву: звучит как духовой оркестр у проходной
            for c, x in enumerate(lead_note(m + shift, d)): put(out[c], x, t, .4 * v * g * k)
    return out
t1, t2 = reeds(lead), reeds(second)
ld = [reed_fx(t1[c] + .75 * t2[1 - c]) for c in (0, 1)]
ch = [reed_fx(x) for x in reeds([(t, d, m, v) for t, d, ms, v in chords for m in ms], .45)]
sq = zeros()
for t, m, u in seq:
    d = S16 * .85; put(sq, fade(filt(saw(hz(m), d) + .6 * square(hz(m) * 1.006, d), 'low', 600 + 2800 * u) * np.exp(-tvec(d) * 8), .001, .01), t)
sq = np.tanh(1.8 * filt(sq, 'high', 150))
HEY = [[hey(low, 70 + low * 3 + c) for c in (0, 1)] for low in (0, 1)]
hr = [zeros(), zeros()]
for t, d, v in horns:
    for c in (0, 1): put(hr[c], horn(d, c), t, v)
rise = zeros(); b0 = 0
for name, n in FORM:
    if name in ('riff', 'chorus', 'final') and b0:
        d = 2 * BAR; u = tvec(d) / d; nz = noise(d, b0); put(rise, fade((filt(nz, 'band', [700, 1800]) * (1 - u) + filt(nz, 'band', [2500, 7000]) * u) * u ** 2.5, .01, .01), T(b0 - 2))
    b0 += n

# ---------- сведение ----------
def mix(full):
    dr = drums(full); g = [guitar(33, -4, full), guitar(44, 5, full)]; bs = bass(full); hy = [zeros(), zeros()]; hn = [x.copy() for x in hr]
    for t, low in heys + ([(END, 1)] if full else []):
        for c in (0, 1): put(hy[c], HEY[int(low)][c], t)
    if full:
        for c in (0, 1): put(hn[c], horn(2.6, c), END, .9)
    a = np.exp(-1 / (.05 * SR)); env = lfilter([1 - a], [1, -a], np.convolve(np.abs(dr['kick']), np.ones(400) / 400)[:N]); duck = 1 - .4 * env / env.max()
    on = zeros()
    for t, d, m, v in lead: on[int(t * SR):int((t + d + .05) * SR)] = v
    for t, d, v in horns: on[int(t * SR):int((t + d) * SR)] = v
    w = int(.03 * SR); room = duck * (1 - .24 * np.convolve(on, np.ones(w) / w, 'same'))
    lv = dict(g=.20 / rms(g[0]), b=.12 / rms(bs), l=.215 / rms(ld[0]), c=.085 / rms(ch[0]), s=.075 / rms(sq), h=.16 / rms(hy[0]), n=.12 / rms(hr[0]))
    out, send = [], []
    for c in (0, 1):
        x = lv['g'] * (g[c] + .12 * g[1 - c]) * room + lv['b'] * bs * duck
        x = x + .54 * dr['kick'] + .66 * dr['sn'] + .50 * dr['ham'] + .20 * dr[f'h{c}'] + .30 * dr[f'c{c}'] + .30 * dr[f'm{c}']
        x = x + lv['l'] * ld[c] + lv['c'] * ch[c] * duck + lv['s'] * sq * duck + lv['h'] * (hy[c] + .3 * hy[1 - c]) + lv['n'] * hn[c] * duck + .10 * rise
        out.append(x); send.append(.5 * dr['sn'] + .5 * dr['ham'] + .5 * dr[f'c{c}'] + lv['h'] * hy[c] + .4 * lv['l'] * ld[c] + .9 * lv['n'] * hn[c])
    return np.array(out) + .2 * np.array(stereo_verb(*send, 1.5, 280, 6500))          # цех гулкий

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    od = sys.argv[1]
    with ProcessPoolExecutor(2) as ex: a, b = ex.map(mix, (False, True))
    save(od + '/plant.wav', master(a, LOOP)); save(od + '/plant-full.wav', master(b))

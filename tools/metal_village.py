"""Метал для заезда в Селе: гармошка поверх тяжёлых гитар, без сэмплов. 160 ударов в минуту, ми минор, 64 такта.
Нужны numpy и scipy:  python3 tools/metal_village.py ПАПКА
  village.wav       петля, края как в metal.py
  village-full.wav  целиком, с концовкой
В игру:  ffmpeg -i ПАПКА/village.wav -c:a libmp3lame -b:a 96k -map_metadata -1 src/assets/metal-village.mp3"""
import sys
import numpy as np
from scipy.signal import lfilter
from synth import *

S16 = 60 / 160 / 4            # шестнадцатая, секунды
BAR = 16 * S16
FORM = [('intro', 4), ('riff', 4), ('verse', 8), ('chorus', 8), ('riff', 4), ('dance', 8),
        ('break', 8), ('build', 4), ('chorus', 8), ('final', 8)]
BARS = sum(n for _, n in FORM)
LOOP = int(round(BARS * BAR * SR)); N = LOOP + 4 * SR
END = BARS * BAR
T = lambda bar, s=0: bar * BAR + s * S16
zeros = lambda: np.zeros(N)

# ---------- ноты ----------
# аккорд: корень гитары, ступени для голосов (классы высот)
CH = {'Em': (40, (4, 7, 11)), 'G': (43, (7, 11, 2)), 'D': (38, (2, 6, 9)), 'C': (36, (0, 4, 7)),
      'Am': (45, (9, 0, 4)), 'B': (47, (11, 3, 6, 9))}
# припев: аккорды по полтакта, мелодия (нота, сколько восьмых), 0 - пауза
CHORUS = [('Em', 'Em'), ('G', 'D'), ('C', 'C'), ('B', 'B'), ('Em', 'Em'), ('Am', 'C'), ('Am', 'B'), ('Em', 'Em')]
SONG = [
 [(76,2),(71,1),(76,1),(79,2),(78,1),(76,1)], [(83,3),(79,1),(78,2),(74,2)],
 [(76,2),(79,1),(76,1),(84,2),(83,1),(79,1)], [(78,3),(81,1),(75,2),(78,2)],
 [(76,2),(71,1),(76,1),(79,2),(81,1),(83,1)], [(84,3),(81,1),(79,2),(76,2)],
 [(81,1),(84,1),(83,1),(81,1),(78,1),(75,1),(78,1),(81,1)], [(79,1),(78,1),(76,1),(71,1),(76,2),(0,2)]]
# пляска: то же, но шестнадцатыми
DANCE = [('Em', 'Em'), ('Em', 'Em'), ('Am', 'Am'), ('B', 'B'), ('Em', 'Em'), ('Em', 'Em'), ('Am', 'B'), ('Em', 'Em')]
STEPS = [
 [(76,2),(71,2),(67,1),(71,1),(76,1),(79,1),(78,2),(76,2),(71,2),(71,2)],
 [(79,2),(78,1),(79,1),(81,2),(79,2),(78,1),(76,1),(74,1),(76,1),(71,4)],
 [(72,1),(76,1),(81,1),(76,1),(84,2),(81,2),(83,1),(81,1),(79,1),(81,1),(76,4)],
 [(75,1),(78,1),(83,1),(78,1),(81,2),(78,2),(79,1),(78,1),(76,1),(75,1),(71,4)],
 [(76,2),(71,2),(67,1),(71,1),(76,1),(79,1),(78,2),(76,2),(71,2),(71,2)],
 [(79,2),(81,1),(79,1),(83,2),(79,2),(81,1),(79,1),(78,1),(79,1),(76,4)],
 [(81,1),(84,1),(83,1),(81,1),(76,2),(81,2),(78,1),(81,1),(78,1),(75,1),(71,2),(75,2)],
 [(76,1),(79,1),(78,1),(75,1),(76,2),(71,2),(76,2),(0,2),(76,2),(0,2)]]
for row, whole in [(r, 8) for r in SONG] + [(r, 16) for r in STEPS]: assert sum(l for _, l in row) == whole
# риффы: (шаг, длина, полутонов от ми, глушёная?). Скачка: восьмая и две шестнадцатых
gallop = lambda s: [(s, 2, 0, 1), (s + 2, 1, 0, 1), (s + 3, 1, 0, 1)]
RIFF = [gallop(0) + gallop(4) + [(8, 2, 7, 0), (10, 2, 6, 0), (12, 2, 3, 0), (14, 2, 2, 0)],
        gallop(0) + gallop(4) + [(8, 2, 3, 0), (10, 2, 5, 0), (12, 4, -2, 0)]]
VERSE = [gallop(0) + gallop(4) + gallop(8) + [(12, 2, 3, 0), (14, 2, 2, 0)],
         gallop(0) + gallop(4) + [(8, 2, 0, 1), (10, 2, -2, 0), (12, 4, -4, 0)]]
BREAK = [[(0, 5, 0, 0), (6, 1, 0, 1), (7, 1, 0, 1), (8, 4, 1, 0), (12, 1, 0, 1), (13, 1, 0, 1), (14, 2, 0, 1)],
         [(0, 5, 0, 0), (6, 1, 0, 1), (7, 1, 0, 1), (8, 4, 6, 0), (12, 4, 5, 0)]]
CALL = [(71, 3), (74, 1), (76, 4)], [(78, 1), (76, 1), (74, 2), (71, 2), (72, 2)]       # гармошка в куплете, восьмыми

def under(m, chord):
    """второй голос: ближайший звук аккорда хотя бы на малую терцию ниже"""
    n = m - 3
    while n % 12 not in CH[chord][1]: n -= 1
    return n
def triad(chord, low=59):
    return [low + (pc - low) % 12 for pc in CH[chord][1][:3]]

gtr, kicks, snares, hats, crashes, toms, clanks = [], [], [], [], [], [], []
lead, second, chords, seq, heys, basses = [], [], [], [], [], []

def tune(bar, rows, prog, unit, two, loud=1):
    for i, row in enumerate(rows):
        p = 0
        for m, l in row:
            if m:
                lead.append((T(bar + i, p * unit), l * unit * S16 * .9, m, loud))
                if two: second.append((T(bar + i, p * unit), l * unit * S16 * .9, under(m, prog[i][p * unit >= 8]), loud))
            p += l
def riff(bar, pat):
    for s, l, o, mu in pat: gtr.append((T(bar, s), l * S16 * (.8 if mu else .96), 40 + o, mu))
def fill(b):
    for s in (10, 11): snares.append((T(b, s), .85))
    for k, s in enumerate((12, 13, 14, 15)): toms.append((T(b, s), .9, k // 2))

b0 = 0
for name, n in FORM:
    for i in range(n):
        b = b0 + i; last = i == n - 1; pr = (DANCE if name in ('intro', 'dance') else CHORUS)[i]
        if name in ('intro', 'dance'):                       # «ум-ца»: бас на долю, аккорд гармошки между
            for s in range(0, 16, 4):
                c = pr[s >= 8]; root = CH[c][0]
                if name == 'intro': basses.append((T(b, s), S16 * 1.8, root - (5 if s % 8 and root > 40 else 0)))
                chords.append((T(b, s + 2), S16 * 1.3, triad(c), .8 if name == 'intro' else 1))
        if name == 'intro':
            clanks.append((T(b, 0), .5, 4))
            for s in (4, 12): clanks.append((T(b, s), .6, i % 4))
            if i >= 2:
                for s in range(0, 16, 4): kicks.append((T(b, s), .8))
                for s in range(2, 16, 4): hats.append((T(b, s), .7, False))
            if last:
                for k, s in enumerate((8, 10, 12, 13, 14, 15)): snares.append((T(b, s), .5 + .09 * k))
            if i % 2: heys.append((T(b, 12), 0))
        if name == 'riff':
            riff(b, RIFF[i % 2])
            for s in (0, 2, 3, 6, 7, 8, 10, 14): kicks.append((T(b, s), .95))
            for s in range(0, 16, 2): hats.append((T(b, s), .8 if s % 4 == 0 else .5, False))
            if i % 2: heys.append((T(b, 12), i == 3))
        if name == 'verse':
            riff(b, VERSE[i % 2])
            for s in (0, 2, 3, 6, 7, 8, 10, 11): kicks.append((T(b, s), .9))
            for s in range(0, 16, 2): hats.append((T(b, s), .7 if s % 4 == 0 else .4, False))
            clanks.append((T(b, 14), .6, i % 4))
            if i >= 2:
                p = 0
                for m, l in CALL[i % 2]:
                    lead.append((T(b, p * 2), l * 2 * S16 * .85, m - (12 if i < 4 else 0), .7)); p += l
            if i in (3, 7): heys.append((T(b, 12), 0))
        if name in ('chorus', 'final'):
            for h in (0, 8):
                c = pr[h > 0]; root = CH[c][0]
                for s, l in ((0, 3), (3, 3), (6, 2)): gtr.append((T(b, h + s), l * S16 * .95, root, 0))
                for s in (2, 6): chords.append((T(b, h + s), S16 * 1.3, triad(c), .8))
            for s in range(16) if name == 'final' else (0, 2, 3, 6, 8, 10, 11, 14): kicks.append((T(b, s), 1 if s % 4 == 0 else .72))
            for s in range(2, 16, 4): hats.append((T(b, s), .9, True))
            if i % 2: heys.append((T(b, 14 if not last else 12), i % 4 == 1))
            if name == 'final': heys.append((T(b, 6), 0))
        if name == 'dance':
            for s in range(0, 16, 4):
                root = CH[pr[s >= 8]][0]
                for q, l, mu in ((0, 2, 0), (2, 1, 1), (3, 1, 1)):
                    if not (last and s >= 8 and q): gtr.append((T(b, s + q), l * S16 * .85, root, mu))
                kicks.append((T(b, s), 1))
                if not last or s < 8: snares.append((T(b, s + 2), .85)); hats.append((T(b, s), .7, False))
            if last:
                for s in (8, 12): snares.append((T(b, s), 1)); heys.append((T(b, s), s == 12))
            elif i % 2: heys.append((T(b, 12), 0))
        if name == 'break':
            riff(b, BREAK[i % 2])
            for s in (0, 6, 7, 12, 13): kicks.append((T(b, s), 1))
            snares.append((T(b, 8), 1.1)); clanks.append((T(b, 8), .9, 4))
            for s in range(0, 16, 4): hats.append((T(b, s), .7, True))
            for s in (3, 5, 11): clanks.append((T(b, s), .5, (s + i) % 4))
            heys.append((T(b, 4), i % 2))
            if i >= 4:                                       # гармошка тянет ноту над гитарами
                for q, l, m in ((0, 8, 79 if i == 6 else 76), *(((8, 4, 82), (12, 4, 81)) if i % 2 else ((8, 4, 77), (12, 4, 76)))): lead.append((T(b, q), l * S16 * .96, m, .75))
        if name == 'build':
            for s in range(16): gtr.append((T(b, s), S16 * .8, 40 + (0, 3, 5, 7)[i], 1))
            for s in range(0, 16, 4): kicks.append((T(b, s), 1))
            for s in range(0, 16, (4, 2, 2, 1)[i]):
                if not (last and s >= 14): snares.append((T(b, s), .45 + .5 * (i * 16 + s) / 64))
            c = ('Em', 'G', 'Am', 'B')[i]
            for s in range(0, 16, 2): lead.append((T(b, s), S16 * 1.6, triad(c, 71)[(0, 1, 2, 1)[s // 2 % 4]], .55 + .1 * i))
        if name in ('riff', 'verse', 'chorus', 'final'):
            snares.append((T(b, 4), 1))
            if last: fill(b)
            else: snares.append((T(b, 12), 1))
        if name in ('verse', 'break', 'build'):
            for s in range(16): seq.append((T(b, s), 52 + (0, 0, 7, 0, 12, 0, 7, 0, 0, 10, 0, 7, 12, 0, 3, 0)[s] + ((0, 3, 5, 7)[i] if name == 'build' else 0), (i * 16 + s) / (n * 16)))
    if name not in ('intro', 'build'):
        crashes.append((T(b0), 1))
        if n == 8: crashes.append((T(b0 + 4), .7))
    if name == 'intro': tune(b0, STEPS[:4], DANCE, 1, False, .9)
    if name == 'dance': tune(b0, STEPS, DANCE, 1, True)
    if name == 'chorus': tune(b0, SONG, CHORUS, 2, False)
    if name == 'final': tune(b0, SONG, CHORUS, 2, True)
    b0 += n

# ---------- гитары и бас ----------
def guitar(seed, det, full):
    r = np.random.default_rng(seed); out = zeros(); cache = {}
    def power(m, d, mu, k): return sum(g * ks(m + iv, d, mu, k + iv, det + r.normal(0, 2)) for iv, g in ((0, 1), (7, .8), (12, .55)))
    for t, d, m, mu in gtr:
        key = (m, round(d, 3), mu, int(r.integers(3)))
        if key not in cache: cache[key] = fade(power(m, d + .02, mu, seed * 1000 + m * 7 + key[3] * 91), .0005, .02)
        put(out, cache[key], max(0, t + r.normal(0, .0025)))
    if full: put(out, fade(power(40, 3.6, 0, seed), .0005, 2.5), END)
    return filt(amp(out, 9, seed), 'high', 85)
def bass(full):
    out = zeros()
    for t, d, m, mu in gtr: put(out, bass_note(m, d, mu), t)
    for t, d, m in basses: put(out, bass_note(m, d, 0), t, .8)
    if full: put(out, fade(bass_note(40, 3.4, 0), .002, 2.2), END)
    return bass_fx(out)

# ---------- барабаны и железо ----------
KICK, SNARE, HAT = mk_kick(), mk_snare(), (mk_hat(0), mk_hat(1))
CRASH = [mk_crash(8), mk_crash(9)]; TOM = [mk_tom(0), mk_tom(1)]; CLANK = [mk_clank(k) for k in range(5)]
def drums(full):
    d = {k: zeros() for k in ('kick', 'sn', 'h0', 'h1', 'c0', 'c1')}; end = [(END, 1)] if full else []
    for t, v in kicks + end: put(d['kick'], KICK, t, v)
    for t, v in snares + end: put(d['sn'], SNARE, t, v)
    for t, v, k in toms: put(d['sn'], TOM[k], t, v)
    for t, v, o in hats: put(d['h0'], HAT[o], t, v); put(d['h1'], HAT[o], t + .0004, v * .7)
    for t, v in crashes + end: put(d['h0'], CRASH[0], t, v * .8); put(d['h1'], CRASH[1], t, v * .8)
    for t, v, k in clanks + [(t, .8, 4) for t, _ in end]:
        p = (.25, .8, .35, .7, .5)[k]; put(d['c0'], CLANK[k], t, v * (1 - p)); put(d['c1'], CLANK[k], t, v * p)
    return d

# ---------- гармошка, крики, секвенсор ----------
def reeds(notes, g=1):
    out = [zeros(), zeros()]
    for t, d, m, v in notes:
        for c, x in enumerate(lead_note(m, d)): put(out[c], x, t, .5 * v * g)
    return out
tune1, tune2 = reeds(lead), reeds(second)
ld = [reed_fx(tune1[c] + .75 * tune2[1 - c]) for c in (0, 1)]
ch = [reed_fx(x) for x in reeds([(t, d, m, v) for t, d, ms, v in chords for m in ms], .45)]
sq = zeros()
for t, m, u in seq:
    d = S16 * .85; y = filt(saw(hz(m), d) + .6 * square(hz(m) * 1.006, d), 'low', 700 + 2600 * u) * np.exp(-tvec(d) * 9)
    put(sq, fade(y, .001, .01), t)
sq = np.tanh(1.6 * filt(sq, 'high', 180))
HEY = [[hey(low, 70 + low * 3 + c) for c in (0, 1)] for low in (0, 1)]
rise = zeros(); b0 = 0
for name, n in FORM:                                         # шум нарастает перед сильными местами
    if name in ('riff', 'chorus', 'dance', 'final') and b0:
        d = 2 * BAR; u = tvec(d) / d; nz = noise(d, b0)
        put(rise, fade((filt(nz, 'band', [700, 1800]) * (1 - u) + filt(nz, 'band', [2500, 7000]) * u) * u ** 2.5, .01, .01), T(b0 - 2))
    b0 += n

# ---------- сведение ----------
def mix(full):
    dr = drums(full); g = [guitar(33, -4, full), guitar(44, 5, full)]; bs = bass(full)
    hy = [zeros(), zeros()]
    for t, low in heys + ([(END, 1)] if full else []):
        for c in (0, 1): put(hy[c], HEY[int(low)][c], t)
    a = np.exp(-1 / (.05 * SR)); env = lfilter([1 - a], [1, -a], np.convolve(np.abs(dr['kick']), np.ones(400) / 400)[:N])
    duck = 1 - .35 * env / env.max()                         # бочка чуть прижимает гитары и бас
    on = zeros()
    for t, d, m, v in lead: on[int(t * SR):int((t + d + .05) * SR)] = v
    w = int(.03 * SR); room = duck * (1 - .24 * np.convolve(on, np.ones(w) / w, 'same'))
    lv = dict(g=.20 / rms(g[0]), b=.115 / rms(bs), l=.235 / rms(ld[0]), c=.085 / rms(ch[0]), s=.05 / rms(sq), h=.16 / rms(hy[0]))
    out, send = [], []
    for c in (0, 1):
        x = lv['g'] * (g[c] + .12 * g[1 - c]) * room + lv['b'] * bs * duck
        x = x + .50 * dr['kick'] + .70 * dr['sn'] + .21 * dr[f'h{c}'] + .28 * dr[f'c{c}']
        x = x + lv['l'] * ld[c] + lv['c'] * ch[c] * duck + lv['s'] * sq * duck + lv['h'] * (hy[c] + .3 * hy[1 - c]) + .10 * rise
        out.append(x); send.append(.5 * dr['sn'] + .5 * dr[f'c{c}'] + lv['h'] * hy[c] + .4 * lv['l'] * ld[c])
    return np.array(out) + .16 * np.array(stereo_verb(*send, 1.1, 300, 7000))

if __name__ == '__main__':
    from concurrent.futures import ProcessPoolExecutor
    od = sys.argv[1]
    with ProcessPoolExecutor(2) as ex:
        a, b = ex.map(mix, (False, True))
    save(od + '/village.wav', master(a, LOOP)); save(od + '/village-full.wav', master(b))

"""Метал для заезда: гитары, барабаны и крики считаются с нуля, без сэмплов. 150 ударов в минуту, ре минор, 64 такта.
Нужны numpy и scipy:  python3 tools/metal.py ПАПКА
  loop.wav  петля; ROLL секунд с каждого края повторены, чтобы mp3 крутился без щелчка (см. MUSIC в src/config.js)
  full.wav  целиком, с концовкой
В игру:  ffmpeg -i ПАПКА/loop.wav -c:a libmp3lame -b:a 96k -map_metadata -1 src/assets/metal.mp3"""
import sys
import numpy as np
from scipy.signal import lfilter, resample_poly
from synth import *

BPM = 150
S16 = 60 / BPM / 4            # one sixteenth, seconds
BAR = 16 * S16
BARS = 64
TAIL = 4.0
N = int((BARS * BAR + TAIL) * SR)
LOOP = int(round(BARS * BAR * SR))

# ---------- the song, bar by bar ----------
# sections: name, first bar, length
FORM = [('intro', 4), ('riff', 4), ('verse', 8), ('chorus', 8), ('riff', 4),
        ('bridge', 8), ('build', 4), ('chorus', 8), ('chorus2', 8), ('outro', 8)]
sections, b = [], 0
for name, n in FORM:
    sections.append((name, b, n)); b += n
assert b == BARS

# guitar notes: (step, length in 16ths, semitones above D2, muted?)
RIFF_A = [(0,1,0,1),(1,1,0,1),(2,2,0,1),(4,2,3,0),(6,1,0,1),(7,1,0,1),(8,2,0,1),(10,2,5,0),(12,2,6,0),(14,2,5,0)]
RIFF_B = [(0,1,0,1),(1,1,0,1),(2,2,0,1),(4,2,3,0),(6,1,0,1),(7,1,0,1),(8,2,8,0),(10,2,7,0),(12,2,3,0),(14,2,1,0)]
VERSE_A = [(0,1,0,1),(2,1,0,1),(3,1,0,1),(6,1,0,1),(8,1,0,1),(10,1,0,1),(11,1,0,1),(14,2,1,0)]
VERSE_B = [(0,1,0,1),(2,1,0,1),(3,1,0,1),(6,1,0,1),(8,2,3,0),(10,2,1,0),(12,3,0,0)]
BR_A = [(0,6,0,0),(6,2,0,1),(8,1,0,1),(10,1,0,1),(12,4,1,0)]
BR_B = [(0,6,0,0),(6,2,0,1),(8,4,6,0),(12,4,5,0)]
# chorus: root per half bar
CH = [(0,0),(0,0),(5,5),(7,7),(0,0),(8,8),(5,7),(0,0)]
MINOR = {0:(62,65,69), 5:(62,67,70), 7:(61,64,69), 8:(62,65,70), 1:(63,67,70), 3:(60,65,69)}

# chorus tune, (midi, eighths); 0 = rest
TUNE = [
 [(74,1),(74,1),(77,1),(76,1),(74,2),(69,2)],
 [(74,1),(76,1),(77,1),(79,1),(81,3),(0,1)],
 [(82,1),(82,1),(81,1),(79,1),(74,2),(79,2)],
 [(81,1),(79,1),(77,1),(76,1),(73,2),(76,2)],
 [(74,1),(74,1),(77,1),(76,1),(74,2),(81,2)],
 [(82,1),(81,1),(79,1),(77,1),(74,2),(77,2)],
 [(79,1),(82,1),(81,1),(79,1),(76,1),(73,1),(76,1),(79,1)],
 [(77,1),(76,1),(73,1),(76,1),(74,2),(0,2)]]
SCALE = [2,4,5,7,9,10,1]      # D harmonic minor pitch classes
def third_below(m, chord7):
    n, k = m, 0
    while k < 2:
        n -= 1
        pc = n % 12
        if pc in (2,4,5,7,9,10) and not (chord7 and pc == 0) or pc == 1 and chord7:
            k += 1
    return n

gtr, kicks, snares, hats, crashes, toms, clanks = [], [], [], [], [], [], []
lead, harm, pah, seq, heys, stabs = [], [], [], [], [], []

def T(bar, step): return bar * BAR + step * S16

def add_riff(bar, pat, up=0):
    for s, l, o, m in pat: gtr.append((T(bar, s), l * S16 * (0.8 if m else .96), 38 + o + up, m))

def tune(bar0, octave=0, harmony=False):
    for i, row in enumerate(TUNE):
        p = 0
        for m, l in row:
            if m:
                lead.append((T(bar0 + i, p * 2), l * 2 * S16 * .9, m + octave))
                if harmony:
                    a7 = i == 3 or (i == 6 and p >= 4) or (i == 7 and p < 4)
                    harm.append((T(bar0 + i, p * 2), l * 2 * S16 * .9, third_below(m, a7) + octave))
            p += l

for name, b0, n in sections:
    for i in range(n):
        b = b0 + i
        last = i == n - 1
        if name == 'intro':
            for s in (0, 4, 8, 12): kicks.append((T(b, s), .9))
            for s in (3, 6, 11, 14): clanks.append((T(b, s), .55, int(s) % 4))
            clanks.append((T(b, 4), 1, 4)); clanks.append((T(b, 12), 1, 4))
            if i >= 2:
                for s, l, o, m in (VERSE_A if i % 2 == 0 else VERSE_B): gtr.append((T(b, s), l*S16*.8, 38+o, m))
        if name in ('riff', 'outro'):
            add_riff(b, RIFF_B if i % 2 else RIFF_A)
            for s in (0, 1, 2, 6, 7, 8, 10): kicks.append((T(b, s), .8 if s in (1, 7) else 1))
            if name == 'outro' and i >= 4:
                for s in (11, 14, 15): kicks.append((T(b, s), .8))
            for s in range(0, 16, 2): hats.append((T(b, s), .8 if s % 4 == 0 else .5, False))
            if i % 4 == 3: heys.append((T(b, 12), 0))
        if name == 'verse':
            add_riff(b, VERSE_B if i % 2 else VERSE_A)
            for s in (0, 2, 3, 6, 8, 10, 11): kicks.append((T(b, s), .95))
            for s in range(16): hats.append((T(b, s), (.7, .25, .45, .25)[s % 4], False))
            clanks.append((T(b, 14), .7, i % 4)); clanks.append((T(b, 7), .45, (i + 2) % 4))
            if i % 2: heys.append((T(b, 12), 0))
            if i >= 4:
                for s, m in ((0, 74), (3, 74), (6, 75), (8, 74)) if i % 2 == 0 else ((0, 74), (3, 77), (6, 75), (8, 74)):
                    stabs.append((T(b, s), S16 * 1.6, m))
        if name in ('chorus', 'chorus2'):
            r1, r2 = CH[i]
            for h, r in ((0, r1), (8, r2)):
                up = r if r < 8 else r - 12
                for s, l in ((0, 3), (3, 3), (6, 2)): gtr.append((T(b, h + s), l * S16 * .95, 38 + (r if r < 8 else 8), 0))
                for s in (2, 6): pah.append((T(b, h + s), S16 * 1.3, MINOR[r]))
            for s in ((0, 3, 6, 8, 11, 14) if name == 'chorus' else range(0, 16)):
                kicks.append((T(b, s), 1 if s % 4 == 0 else .75))
            for s in range(0, 16, 4): hats.append((T(b, s + 2), .9, True))
            if i % 2 == 1: heys.append((T(b, 14 if i != 7 else 12), i % 4 == 1))
            if name == 'chorus2': heys.append((T(b, 6), 0))
        if name == 'bridge':
            add_riff(b, BR_B if i % 2 else BR_A)
            for s in (0, 6, 10): kicks.append((T(b, s), 1))
            snares.append((T(b, 8), 1.1)); clanks.append((T(b, 8), 1, 4))
            for s in range(0, 16, 4): hats.append((T(b, s), .7, True))
            for s in (3, 5, 11, 14, 15): clanks.append((T(b, s), .6, (s + i) % 4))
            heys.append((T(b, 4), 0)); 
            if i % 2: heys.append((T(b, 12), 1))
        if name == 'build':
            for s in range(16): gtr.append((T(b, s), S16 * .8, 38 + (0, 1, 3, 7)[i], 1))
            for s in range(0, 16, 4): kicks.append((T(b, s), 1))
            div = (4, 2, 2, 1)[i]
            for s in range(0, 16, div):
                if not (last and s >= 14): snares.append((T(b, s), .45 + .5 * (i * 16 + s) / 64))
        # backbeat
        if name in ('riff', 'verse', 'outro', 'chorus', 'chorus2'):
            fill = last and name != 'intro'
            snares.append((T(b, 4), 1))
            if not fill: snares.append((T(b, 12), 1))
            else:
                for k, s in enumerate((10, 11, 12, 13, 14, 15)):
                    (snares if k < 2 else toms).append((T(b, s), .85) if k < 2 else (T(b, s), .9, (k - 2) // 2))
        # sequencer
        if name in ('intro', 'verse', 'bridge', 'build', 'outro'):
            root = 50 if name != 'build' else 50 + (0, 1, 3, 7)[i]
            pat = (0, 0, 12, 0, 0, 13, 0, 12, 0, 0, 15, 0, 12, 0, 13, 0)
            for s in range(16): seq.append((T(b, s), root + pat[s], ((b - b0) * 16 + s) / (n * 16)))
    if name in ('riff', 'chorus', 'chorus2', 'bridge', 'outro', 'verse'):
        crashes.append((T(b0, 0), 1))
        if n == 8: crashes.append((T(b0 + 4, 0), .7))
    if name == 'chorus': tune(b0)
    if name == 'chorus2': tune(b0, 0, True)
END = BARS * BAR              # start of the ending hit in the full version

# ---------- guitar ----------


def guitar(seed, det):
    r = np.random.default_rng(seed)
    out = np.zeros(N); cache = {}
    for t, d, m, mu in gtr:
        t += r.normal(0, .0025); var = int(r.integers(3))
        key = (m, round(d, 3), mu, var)
        if key not in cache:
            s = sum(g * ks(m + iv, d + .02, mu, seed * 1000 + m * 7 + iv + var * 91, det + r.normal(0, 2))
                    for iv, g in ((0, 1), (7, .8), (12, .55)))
            cache[key] = fade(s, .0005, .02)
        put(out, cache[key], max(t, 0))
    s = sum(g * ks(38 + iv, 3.6, 0, seed + iv, det) for iv, g in ((0, 1), (7, .8), (12, .55)))
    put(end_g, fade(s, .0005, 2.5), 0)
    return out

print('guitars', flush=True)
gt = []
for seed, det in ((11, -4), (22, 5)):
    end_g = np.zeros(int(TAIL * SR))
    raw = guitar(seed, det)
    raw_full = raw.copy(); put(raw_full, end_g, END)
    gt.append((amp(raw, 9, seed), amp(raw_full, 9, seed)))
end_t = int(END * SR)

# ---------- bass ----------


bass = np.zeros(N)
for t, d, m, mu in gtr: put(bass, bass_note(m, d, mu), t)
bass_end = np.zeros(N); put(bass_end, fade(bass_note(38, 3.4, 0), .002, 2.2), END)
bassL = bass_fx(bass); bassE = bass_fx(bass_end)

# ---------- drums ----------
KICK, SNARE, HATC, HATO = mk_kick(), mk_snare(), mk_hat(0), mk_hat(1)
CRASH = [mk_crash(8), mk_crash(9)]; TOM = [mk_tom(0), mk_tom(1)]; CLANK = [mk_clank(k) for k in range(5)]

def drums(ending):
    dr = {k: np.zeros(N) for k in ('kick', 'sn', 'hl', 'hr', 'cl', 'cr')}
    for t, v in kicks: put(dr['kick'], KICK, t, v)
    for t, v in snares: put(dr['sn'], SNARE, t, v)
    for t, v, k in toms: put(dr['sn'], TOM[k], t, v)
    for t, v, o in hats: put(dr['hl'], HATO if o else HATC, t, v); put(dr['hr'], HATO if o else HATC, t + .0004, v * .7)
    for t, v in crashes: put(dr['hl'], CRASH[0], t, v * .8); put(dr['hr'], CRASH[1], t, v * .8)
    for t, v, k in clanks:
        p = (.25, .8, .35, .7, .5)[k]; put(dr['cl'], CLANK[k], t, v * (1 - p)); put(dr['cr'], CLANK[k], t, v * p)
    if ending:
        put(dr['kick'], KICK, END); put(dr['sn'], SNARE, END); put(dr['hl'], CRASH[0], END); put(dr['hr'], CRASH[1], END)
        put(dr['cl'], CLANK[4], END, .6); put(dr['cr'], CLANK[4], END, .6)
    return dr

# ---------- synths ----------
def lead_note(m, d):
    """buzzy accordion-ish reed: three detuned reeds, a little vibrato"""
    t = tvec(d); f = hz(m) * 2 ** (.10 * np.sin(2 * np.pi * 6 * t) * np.minimum(1, t * 5) / 12)
    l = saw(f * .9945, d, .1) + .8 * square(f, d, .3) + .5 * saw(f * 2, d, .7)
    r = saw(f * 1.0055, d, .6) + .8 * square(f, d, .3) + .5 * saw(f * 2.003, d, .2)
    env = .75 + .25 * np.exp(-t * 10)
    return fade(l * env, .006, .03), fade(r * env, .006, .03)
def reed_fx(x):
    x = np.tanh(.9 * filt(x, 'high', 250)); x = x + .8 * filt(x, 'band', [1200, 2600], 1)
    return filt(x, 'low', 6500)
def hey(low, seed):
    """a crowd shouting 'hey!' : detuned glottal saws through moving formants"""
    r = np.random.default_rng(seed); d = .34; t = tvec(d); u = t / d
    out = np.zeros(len(t))
    for v in range(9):
        f0 = r.choice([105, 125, 150, 175]) * r.uniform(.94, 1.06) * (.85 if low else 1)
        f = f0 * (1.18 - .35 * u + .1 * np.exp(-t * 30))
        src = saw(f, d, r.uniform()) + .25 * r.standard_normal(len(t)) + .9 * r.standard_normal(len(t)) * np.exp(-t * 45)
        q = r.uniform(.94, 1.08)
        a = sum(g * filt(src, 'band', [c * q * .88, c * q * 1.12], 1) for c, g in ((560, 1), (1800, .8), (2600, .5), (3500, .25)))
        c2 = sum(g * filt(src, 'band', [c * q * .88, c * q * 1.12], 1) for c, g in ((360, 1), (2150, .8), (2900, .5), (3600, .25)))
        mix = np.clip((u - .35) * 2.5, 0, 1)
        y = (a * (1 - mix) + c2 * mix) * np.minimum(1, t / .025) * np.exp(-np.maximum(0, t - .16) * 14)
        k = int(r.uniform(0, .018) * SR); out[k:] += y[:len(y) - k]
    return fade(np.tanh(.9 * out), .001, .04)

print('synths', flush=True)
ld = [np.zeros(N), np.zeros(N)]
for t, d, m in lead:
    a, c = lead_note(m, d); put(ld[0], a, t, .5); put(ld[1], c, t, .5)
for t, d, m in harm:
    a, c = lead_note(m, d); put(ld[0], c, t, .3); put(ld[1], a, t, .42)
ld = [reed_fx(x) for x in ld]
ph = [np.zeros(N), np.zeros(N)]
for t, d, ch in pah:
    for j, m in enumerate(ch):
        a, c = lead_note(m, d); put(ph[0], a, t, .22); put(ph[1], c, t, .22)
for t, d, m in stabs:
    for mm in (m, m - 12):
        a, c = lead_note(mm, d); put(ph[0], a, t, .32); put(ph[1], c, t, .32)
ph = [reed_fx(x) for x in ph]
sq = np.zeros(N)
for t, m, u in seq:
    d = S16 * .85; tt = tvec(d); y = saw(hz(m), d) + .6 * square(hz(m) * 1.006, d)
    y = filt(y, 'low', 700 + 2600 * u) * np.exp(-tt * 9)
    put(sq, fade(y, .001, .01), t)
sq = np.tanh(1.6 * filt(sq, 'high', 180))
dly = int(3 * S16 * SR); sq2 = np.zeros(N); sq2[dly:] = sq[:-dly] * .5
hy = [np.zeros(N), np.zeros(N)]
H = [[hey(l, 40 + l * 3 + s) for s in range(2)] for l in range(2)]
for t, l in heys: put(hy[0], H[int(l)][0], t); put(hy[1], H[int(l)][1], t)
hy_full = [x.copy() for x in hy]
put(hy_full[0], H[1][0], END); put(hy_full[1], H[1][1], END)
# risers: noise sweeps into the big sections
rs = np.zeros(N)
for name, b0, n in sections:
    if name in ('riff', 'chorus', 'chorus2') and b0:
        d = 2 * BAR; t = tvec(d); u = t / d; nz = noise(d, b0)
        y = filt(nz, 'band', [700, 1800]) * (1 - u) + filt(nz, 'band', [2500, 7000]) * u
        put(rs, fade(y * u ** 2.5, .01, .01), T(b0 - 2, 0))

# ---------- mix ----------
def mix(full):
    dr = drums(full)
    g = [filt(gt[i][1 if full else 0], 'high', 85) for i in (0, 1)]
    k = np.convolve(np.abs(dr['kick']), np.ones(400) / 400)[:N]
    env = lfilter([1 - np.exp(-1 / (.05 * SR))], [1, -np.exp(-1 / (.05 * SR))], k); env /= env.max()
    duck = 1 - .35 * env
    has_lead = np.zeros(N)
    for t, d, m in lead: has_lead[int(t * SR):int((t + d + .05) * SR)] = 1
    w = int(.03 * SR); has_lead = np.convolve(has_lead, np.ones(w) / w, 'same')
    gd = duck * (1 - .22 * has_lead)
    G = .20 / rms(g[0]); B = .115 / rms(bassL)
    bs = (bassL + (bassE if full else 0)) * B * duck
    hh = hy_full if full else hy
    out = []
    for c in (0, 1):
        o = 1 - c
        x = G * (g[c] + .12 * g[o]) * gd + bs
        x = x + .50 * dr['kick'] + .70 * dr['sn'] + .21 * dr['hl' if c == 0 else 'hr'] + .30 * dr['cl' if c == 0 else 'cr']
        x = x + (.235 / rms(ld[c])) * ld[c] + (.10 / rms(ph[c])) * ph[c] * duck
        x = x + (.062 / rms(sq)) * (sq + (sq2 if c else 0)) * duck
        x = x + (.17 / rms(hh[c])) * (hh[c] + .3 * hh[o]) + .10 * rs
        out.append(x)
    # sends
    sl = .5 * dr['sn'] + .5 * dr['cl'] + 1.0 * hh[0] * (.17 / rms(hh[0])) + .45 * ld[0] * (.2 / rms(ld[0]))
    sr = .5 * dr['sn'] + .5 * dr['cr'] + 1.0 * hh[1] * (.17 / rms(hh[1])) + .45 * ld[1] * (.2 / rms(ld[1]))
    vl, vr = stereo_verb(sl, sr, 1.1, 300, 7000)
    out[0] += .16 * vl; out[1] += .16 * vr
    return np.array(out)

def master(x, wrap):
    if wrap:                  # fold the tail back so the loop has no seam
        y = x[:, :LOOP].copy(); tl = x[:, LOOP:]; y[:, :tl.shape[1]] += tl; x = y
        pad = SR; x = np.concatenate([x[:, -pad:], x, x[:, :pad]], 1)
    x = np.array([filt(c, 'high', 32) for c in x])
    lvl = np.sqrt(lfilter([1 - np.exp(-1 / (.08 * SR))], [1, -np.exp(-1 / (.08 * SR))], (x ** 2).mean(0)) + 1e-9)
    th = .28; gr = np.minimum(1, (lvl / th) ** (-.3)); x = x * gr
    u = resample_poly(x * DRIVE, 4, 1, axis=1); u = np.tanh(u) * .89
    x = resample_poly(u, 1, 4, axis=1)
    if wrap: r = int(ROLL * SR); x = x[:, SR - r:SR + LOOP + r]
    return x
DRIVE = 1.15


if __name__ == '__main__':
    od = sys.argv[1]
    print('mix', flush=True)
    save(od + '/loop.wav', master(mix(False), True))
    save(od + '/full.wav', master(mix(True), False))

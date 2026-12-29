"""Инструменты для музыки игры: струны, усилитель, бас, барабаны, железо. Ими пользуются metal.py, metal_village.py, metal_plant.py и metal_menu.py"""
import numpy as np
from scipy.signal import lfilter, butter, sosfilt, firwin2, fftconvolve, resample_poly

SR = 44100
ROLL = 0.1                    # столько секунд петли повторено с каждого края
hz = lambda m: 440 * 2 ** ((m - 69) / 12)

def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)

def put(buf, x, t, g=1.0):
    i = int(round(t * SR))
    if i < 0:
        x = x[-i:]; i = 0
    n = min(len(x), len(buf) - i)
    if n > 0:
        buf[i:i + n] += g * x[:n]

def tvec(d):
    return np.arange(int(d * SR)) / SR

def fade(x, a=0.002, r=0.01):
    a, r = max(1, int(a * SR)), max(1, int(r * SR))
    x = x.copy(); a = min(a, len(x)); r = min(r, len(x))
    x[:a] *= np.linspace(0, 1, a); x[-r:] *= np.linspace(1, 0, r)
    return x

def reverb_ir(sec, lo, hi, seed):
    r = np.random.default_rng(seed)
    t = tvec(sec)
    ir = r.standard_normal(len(t)) * np.exp(-6.9 * t / sec)
    ir = filt(filt(ir, 'high', lo), 'low', hi)
    ir[:int(.008 * SR)] *= .2
    return ir / np.sqrt((ir ** 2).sum())

def stereo_verb(L, R, sec, lo, hi):
    m = (L + R) / 2
    return (fftconvolve(m, reverb_ir(sec, lo, hi, 1))[:len(L)],
            fftconvolve(m, reverb_ir(sec, lo, hi, 2))[:len(L)])

def ks(m, dur, muted, seed, det=0.0):
    """Karplus-Strong string"""
    r = np.random.default_rng(seed)
    f = hz(m + det / 100); n = int(dur * SR) + 1
    d = .16 if muted else .035
    period = SR / f - 1       # the 3-tap damper delays by one sample
    k = int(period); fr = period - k
    g = 10 ** (-3 * (1 / f) / (.28 if muted else 3.2))
    x = np.zeros(n)
    e = r.uniform(-1, 1, int(SR / f)); e = lfilter([.6], [1, -.4], e)
    pick = int(len(e) * .13); e = e - np.roll(e, pick)
    x[:min(n, len(e))] = e[:n]
    a = np.zeros(k + 4); a[0] = 1
    tap = np.convolve([1 - fr, fr], [d, 1 - 2 * d, d]) * g
    a[k:k + 4] -= tap
    return lfilter([1], a, x)

def amp(x, gain, seed):
    x = filt(x, 'high', 110, 1)
    x = x + 1.1 * filt(x, 'band', [500, 1400], 1)
    u = resample_poly(x, 4, 1)
    u = np.tanh(gain * u + .15) - np.tanh(.15)
    u = np.tanh(2.2 * u)
    x = resample_poly(u, 1, 4)[:len(x)]
    fr = [0, 55, 95, 130, 260, 450, 750, 1300, 2300, 3100, 4300, 6000, 8000, SR / 2]
    r = np.random.default_rng(seed)
    gn = np.array([0, .1, .8, 1.05, .95, .6, .55, .8, 1.15, 1.25, .8, .16, .02, 0]) * r.uniform(.9, 1.1, 14)
    gn[-1] = 0
    return fftconvolve(x, firwin2(1023, fr, gn, fs=SR))[511:511 + len(x)]

def saw(f, d, ph=0.):
    """band-limited saw (polyBLEP), f scalar or array"""
    n = int(d * SR); dt = np.broadcast_to(np.asarray(f, float) / SR, (n,))
    p = (ph + np.cumsum(dt)) % 1
    y = 2 * p - 1
    a = p < dt; q = p[a] / dt[a]; y[a] -= q + q - q * q - 1
    a = p > 1 - dt; q = (p[a] - 1) / dt[a]; y[a] -= q * q + q + q + 1
    return y

def square(f, d, ph=0.): return (saw(f, d, ph) - saw(f, d, ph + .5)) * .7

def bass_note(m, d, mu):
    f = hz(m - 12); t = tvec(d)
    y = np.sin(2 * np.pi * f * t) * .9 + .5 * saw(f, d) + .35 * saw(2 * f * 1.003, d)
    y *= np.exp(-t * (7 if mu else 1.2))
    return fade(y, .002, .012)

def bass_fx(x):
    low = filt(x, 'low', 160); grit = np.tanh(6 * filt(x, 'high', 160))
    return .9 * low + .30 * filt(grit, 'low', 2600)

def noise(d, s): return np.random.default_rng(s).standard_normal(int(d * SR))

def mk_kick():
    t = tvec(.32); f = 48 + 150 * np.exp(-t * 55) + 40 * np.exp(-t * 14)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
    click = filt(noise(.32, 3), 'band', [2500, 6500]) * np.exp(-t * 260)
    return fade(np.tanh(2.2 * y) + 1.1 * click, .0005, .03)

def mk_snare():
    t = tvec(.38)
    body = np.sin(2 * np.pi * (185 * t + 1.4 * (1 - np.exp(-t * 60)))) * np.exp(-t * 20) + .5 * np.sin(2 * np.pi * 331 * t) * np.exp(-t * 28)
    nz = filt(filt(noise(.38, 4), 'high', 1100), 'low', 9500) * np.exp(-t * 15)
    clank = sum(np.sin(2 * np.pi * f * t) for f in (812, 1277, 1931)) * np.exp(-t * 35) * .12
    return fade(np.tanh(1.8 * (body + .55 * nz + clank)), .0004, .05)

def mk_hat(op):
    d = .30 if op else .06; t = tvec(d)
    y = sum(np.sign(np.sin(2 * np.pi * f * t + f)) for f in (2417, 3203, 3871, 4523, 5437, 6151)) / 6
    y = filt(y + .8 * noise(d, 5), 'high', 7000, 4)
    return fade(filt(y, 'low', 14000) * np.exp(-t * (9 if op else 60)), .0005, .01)

def mk_crash(s):
    t = tvec(2.2); r = np.random.default_rng(s)
    y = sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) for f in r.uniform(900, 9000, 40)) / 12
    y = filt(y * np.exp(-t * 3) + .8 * noise(2.2, s) * np.exp(-t * 2.6), 'high', 2200)
    return fade(filt(y, 'low', 13000), .001, .4)

def mk_tom(k):
    f0 = (150, 98)[k]; t = tvec(.35); f = f0 * (1 + .7 * np.exp(-t * 28))
    return fade(np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 10) + .15 * noise(.35, 6) * np.exp(-t * 40)), .0005, .04)

def mk_clank(k):
    """struck sheet metal / pipe / anvil"""
    r = np.random.default_rng(100 + k); base = (520, 690, 870, 1130, 340)[k]
    d = .9 if k == 4 else .35; t = tvec(d)
    y = np.zeros(len(t))
    for j, q in enumerate((1, 1.51, 2.27, 2.76, 3.91, 5.40, 7.1)):
        y += np.sin(2 * np.pi * base * q * r.uniform(.97, 1.03) * t) * np.exp(-t * (5 if k == 4 else 13) * (1 + .5 * j)) / (1 + .25 * j)
    y += .8 * filt(noise(d, 60 + k), 'high', 1500) * np.exp(-t * 70)
    return fade(np.tanh(1.3 * y), .0004, .05)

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

def rms(x): return np.sqrt((x[np.abs(x) > 1e-4] ** 2).mean())

def master(x, loop=0, drive=1.15):
    """сжатие и громкость; loop - длина петли в сэмплах, 0 - обычный трек с концовкой"""
    if loop:                  # fold the tail back so the loop has no seam
        y = x[:, :loop].copy(); tl = x[:, loop:]; y[:, :tl.shape[1]] += tl; x = y
        pad = SR; x = np.concatenate([x[:, -pad:], x, x[:, :pad]], 1)
    x = np.array([filt(c, 'high', 32) for c in x])
    lvl = np.sqrt(lfilter([1 - np.exp(-1 / (.08 * SR))], [1, -np.exp(-1 / (.08 * SR))], (x ** 2).mean(0)) + 1e-9)
    th = .28; gr = np.minimum(1, (lvl / th) ** (-.3)); x = x * gr
    u = resample_poly(x * drive, 4, 1, axis=1); u = np.tanh(u) * .89
    x = resample_poly(u, 1, 4, axis=1)
    if loop: r = int(ROLL * SR); x = x[:, SR - r:SR + loop + r]
    return x

def save(p, x):
    from scipy.io import wavfile
    x = np.clip(x, -.985, .985); d = np.random.default_rng(0).uniform(-.5, .5, x.shape) / 32768
    wavfile.write(p, SR, np.round((x + d).T * 32767).astype(np.int16))

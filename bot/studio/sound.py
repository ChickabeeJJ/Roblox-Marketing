"""Every sound in the videos, made from scratch with numpy: effects plus brainrot-style beats.
Nothing is sampled, so there is no music licence and nothing to mute.

    python bot/studio/sound.py film.json out.wav
film.json: {"length": s, "sounds": [[name, at, duration or end]], "music": [[style, seed, from, to, gain]]}
Styles: funk (hard Brazilian-style funk phonk), phonk (cowbell), goofy (tuba and kazoo), sad (piano).
"""
import functools, json, sys, wave
import numpy as np
SR = 48000
TAU = 2 * np.pi
rng = np.random.default_rng(11)

GAIN = dict(choir=.5, choirlow=.6, pop=.32, crickets=.16, patter=.3, boop=.5, boom=.95, whoosh=.45, thud=.8, fall=.3, ding=.5, stomp=.8, ting=.34,
            tiptoe=.4, strain=.3, scratch=.42, rise=.35, womp=.5, windup=.36, squeak=.4, cut=.42, plop=.6, beeps=.26, vine=.95,
            gallop=.6, splat=.65, squeegee=.3, charge=.6, pfft=.55, rumble=.62, scream=.34, sad=.5, ring=.1, bonk=.7, steps=.3, epic=.5)

def T(d): return np.arange(int(d * SR)) / SR
def noise(n): return rng.normal(size=n)
def band(x, lo=0, hi=1e9, k=4):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-3
    return np.fft.irfft(F / (1 + (f / hi) ** k) * ((1 / (1 + (lo / f) ** k)) if lo else 1), len(x))
def osc(f, t, kind='sin'):
    ph = np.cumsum(np.broadcast_to(f, t.shape)) / SR
    if kind == 'sin': return np.sin(TAU * ph)
    if kind == 'saw': return 2 * (ph % 1) - 1
    if kind == 'sq': return np.tanh(np.sin(TAU * ph) * 5)
    return 2 * np.abs(2 * (ph % 1) - 1) - 1
def ends(x, a=.004, b=.02):
    x = x.copy(); a, b = max(1, int(a * SR)), min(len(x), max(1, int(b * SR)))
    x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b); return x
def verb(x, d=1.6, mix=.35):
    t = T(d); ir = band(noise(len(t)) * np.exp(-t * 4.6 / d), 150, 5200); ir /= np.sqrt((ir ** 2).sum())
    n = len(x) + len(ir); w = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)
    y = np.zeros(n); y[:len(x)] = x; return y * (1 - mix * .5) + w * mix
def unit(x): return x / (np.abs(x).max() + 1e-9)
def put(b, x, t, g=1.):
    i = int(t * SR)
    if i < len(b): n = min(len(x), len(b) - i); b[i:i + n] += x[:n] * g
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


# ---- one-shots
def pop():
    t = T(.09); return osc(420 + 900 * t / .09, t) * np.exp(-t * 38)
def boop():
    t = T(.16); return osc(300 + 500 * np.exp(-t * 30), t) * np.exp(-t * 20)
def boom(d=1.7):
    t = T(d); x = osc(44 + 90 * np.exp(-t * 20), t) * np.exp(-t * 3) + band(noise(len(t)), 0, 1100) * np.exp(-t * 6) * 2.2 + band(noise(len(t)), 1500, 7000) * np.exp(-t * 45) * .8
    return np.tanh(x * 1.6)
def thud():
    t = T(.4); return np.tanh((osc(55 + 110 * np.exp(-t * 35), t) * np.exp(-t * 12) + band(noise(len(t)), 0, 900) * np.exp(-t * 28) * 2) * 1.5)
def stomp(): return np.concatenate([thud() * .9, thud() * .7])
def whoosh():
    t = T(.7); k = t / .7; e = np.where(k < .25, k / .25, ((1 - k) / .75) ** 2); return (band(noise(len(t)), 300, 2600)) * e * 2
def fall(d):                                                     # slide whistle down
    t = T(d); f = 1650 * (420 / 1650) ** (t / d) * (1 + .015 * np.sin(TAU * 7 * t)); return ends(osc(f, t) + .2 * osc(2 * f, t) + band(noise(len(t)), 1500, 5000) * .05, .02, .04)
def rise(d):
    t = T(d); f = 260 * (1500 / 260) ** (t / d); return ends((osc(f, t) + .3 * osc(2 * f, t)) * (.3 + .7 * t / d), .02, .02)
def ding():
    t = T(1.4); return sum(a * osc(f, t) * np.exp(-t * k) for f, a, k in ((1568, 1, 4), (2093, .8, 4.5), (4186, .3, 9), (3136, .4, 7)))
def ting():
    t = T(1.2); x = sum(a * osc(f, t) * np.exp(-t * k) for f, a, k in ((2637, 1, 5), (3951, .7, 6), (5274, .5, 8))); return x
def crickets(d):
    t = T(d); x = np.zeros(len(t)); c = T(.035); a = 0.05
    while a < d - .2:
        for i in range(3): put(x, osc(4300, c) * np.sin(np.pi * c / .035), a + i * .05)
        a += .52
    return x
def step(f=900):
    t = T(.05); return band(noise(len(t)), 200, f) * np.exp(-t * 80) * 3 + osc(170, t) * np.exp(-t * 60)
def patter(d, gap=.085, f=1500):
    x = np.zeros(int((d + .1) * SR)); a = 0; i = 0
    while a < d: put(x, step(f if i % 2 else f * .7), a); a += gap; i += 1
    return x
def gallop(d):
    x = np.zeros(int((d + .5) * SR)); a = 0; k = 0
    while a < d: put(x, thud(), a, .25 + .75 * a / d); a += (.12, .12, .2)[k % 3]; k += 1
    return x
def pluck(m, d=.4, br=8):
    t = T(d); f = hz(m); return ends(sum(osc(f * h, t) * np.exp(-t * (br + 5 * h)) / h for h in range(1, 7)), .002, .03)
def tiptoe(d):
    x = np.zeros(int((d + .4) * SR));
    for i in range(int(d / .19)): put(x, pluck((64, 67, 66, 69)[i % 4] + 12, .25, 12), i * .19)
    return x
def strain(d):                                                   # creaking rubber, pitch climbing
    t = T(d); f = 90 + 160 * (t / d) ** 2 + 14 * np.sin(TAU * 5.3 * t); return ends(band(osc(f, t, 'saw') * (.5 + .5 * np.sin(TAU * (18 + 14 * t / d) * t)), 250, 1700) * (.4 + .6 * t / d), .05, .04)
def scratch():                                                   # record scratch
    t = T(.34); f = 500 + 1500 * np.abs(np.sin(TAU * 4.2 * t)); return ends((band(noise(len(t)), 500, 4500) * .7 + osc(f, t, 'saw') * .5) * np.abs(np.sin(TAU * 4.2 * t)) ** .6, .003, .05)
def brass(f, t): return band(sum(osc(f * h * (1 + .002 * h), t) / h ** .8 for h in range(1, 10)), 60, 1500)
def womp():
    x = np.zeros(int(2.3 * SR))
    for i, (m, d) in enumerate(((58, .32), (57, .32), (56, .32), (55, 1.1))):
        t = T(d); f = hz(m) * (1 + (.03 * np.sin(TAU * 5.5 * t) * (i == 3))) * (1 - (.06 * t / d if i == 3 else 0)); w = .55 + .45 * np.sin(TAU * 5.5 * t - 1) if i == 3 else 1
        put(x, ends(brass(f, t) * w, .03, .08), i * .36)
    return x
def windup(d):
    t = T(d); r = 5 + 17 * (t / d) ** 2; ph = np.cumsum(r) / SR; e = np.abs(np.sin(np.pi * ph)); return ends(band(noise(len(t)), 250, 1500) * e * (.3 + .7 * t / d) * 1.5 + osc(180 + 300 * t / d, t) * e * .4, .05, .02)
def squeak():
    t = T(.2); f = 950 + 700 * np.sin(np.pi * t / .2); return ends(osc(f, t) + .4 * osc(2 * f, t), .01, .05)
def plop():
    t = T(.35); return osc(180 + 700 * (t / .35) ** 1.6, t) * np.exp(-t * 14) + band(noise(len(t)), 400, 2500) * np.exp(-t * 14) * .7
def beeps(d):
    x = np.zeros(int(d * SR)); a = 0; g = .3
    while a < d - .06: t = T(.05); put(x, ends(osc(1850, t, 'sq'), .002, .01), a); a += g; g = max(.07, g * .8)
    return x
def splat():
    t = T(.45); return np.tanh(band(noise(len(t)), 100, 1800) * np.exp(-t * 16) * 3 + osc(140 + 200 * np.exp(-t * 25), t) * np.exp(-t * 12))
def squeegee(d):                                                 # sliding down glass
    t = T(d); f = 1250 - 650 * t / d + 90 * np.sin(TAU * 9 * t) + 60 * band(noise(len(t)), 0, 25) * 8; g = .6 + .4 * np.sin(TAU * 13 * t); return ends((osc(f, t) + .5 * osc(2 * f, t) + .25 * osc(3 * f, t)) * g * (1 - .5 * t / d), .03, .12)
def charge(d):
    t = T(d); k = t / d; f = 70 * 2 ** (2.4 * k); return ends((band(osc(f, t, 'saw') + osc(f * 1.505, t, 'saw') * .7 + osc(f * 2.01, t, 'saw') * .5, 50, 2600) * (.7 + .3 * np.sin(TAU * (8 + 14 * k) * t)) + band(noise(len(t)), 0, 220) * 2.5) * (.2 + .8 * k ** 1.3), .05, .01)
def pfft():
    t = T(.42); return ends(band(noise(len(t)), 700, 4200) * np.exp(-t * 7) * 1.2 + osc(120 + 50 * np.sin(TAU * 31 * t), t, 'saw') * np.exp(-t * 9) * .35, .005, .08)
def rumble(d):
    t = T(d); x = band(noise(len(t)), 25, 130) * 5 * (.75 + .25 * np.sin(TAU * 3.1 * t)); x = x * (.35 + .65 * np.clip(t / 2.2, 0, 1)); a = .5
    while a < d - .3: put(x, thud(), a, .9); a += .92
    return ends(np.tanh(x), .5, .02)
def formant(x, peaks):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(F * (.04 + sum(a * np.exp(-((f - c) / w) ** 2) for c, w, a in peaks)), len(x))
AH, OO = ((750, 160, 1), (1150, 200, .7), (2700, 350, .25)), ((330, 110, 1), (800, 170, .35), (2300, 300, .06))
def scream():                                                    # three tiny cartoon voices running off
    x = np.zeros(int(1.5 * SR))
    for a, f0 in ((0, 620), (.07, 780), (.16, 520)):
        t = T(1.25); f = f0 * (1 + .12 * np.sin(np.pi * t / 1.25) + .035 * np.sin(TAU * 8 * t)); put(x, ends(formant(osc(f, t, 'saw'), ((900, 220, 1), (1500, 300, .8), (2900, 400, .4))) * np.exp(-t * 1.6), .03, .3), a)
    return x
def ring(d):
    t = T(d); return ends(osc(3400, t) * np.exp(-t * 1.1), .05, .3)
def choir(d, notes=(50, 57, 62, 66, 69, 74), peaks=AH):
    t = T(d); x = np.zeros(len(t))
    for m in notes:
        for _ in range(3): x += osc(hz(m) * (1 + rng.uniform(-.005, .005)) * (1 + .005 * np.sin(TAU * rng.uniform(4.6, 5.8) * t + rng.uniform(0, 6))), t, 'saw')
    return verb(ends(formant(x, peaks), min(.25, d / 4), .12), 1.4, .5)
def choirlow(d): return choir(d, (38, 45, 50, 53, 56), OO)
def violin():                                                       # tiny violin sort of thing
    x = np.zeros(int(2.4 * SR))
    for m, a, d in ((69, 0, .5), (68, .48, .5), (64, .96, 1.2)):
        t = T(d); f = hz(m) * (1 + .009 * np.sin(TAU * 6 * t) * np.clip(t * 5, 0, 1)); put(x, ends(band(osc(f, t, 'saw'), 300, 3200), .06, .12), a)
    return verb(x, 1, .3)


def vine(d=1.6):                                                 # the big meme "boom": deep hit with a long room behind it
    t = T(d); x = np.tanh((osc(52 + 60 * np.exp(-t * 18), t) + .5 * osc(104 + 60 * np.exp(-t * 18), t)) * np.exp(-t * 3.4) * 3) + band(noise(len(t)), 100, 1400) * np.exp(-t * 26) * 2
    return verb(x, 1.8, .4)
def bonk():
    t = T(.3); return osc(620 + 260 * np.exp(-t * 60), t) * np.exp(-t * 22) + osc(1240, t) * np.exp(-t * 34) * .5 + thud()[:len(t)] * .7


# ---- instruments
def once(f): return functools.lru_cache(None)(f)
@once
def kick(): t = T(.34); return np.tanh(osc(50 + 170 * np.exp(-t * 34), t) * np.exp(-t * 9) * 3.2)
@once
def snap(): t = T(.12); return band(noise(len(t)), 1300, 4200) * np.exp(-t * 45) * 2.4
@once
def hat(k=90): t = T(.07); return band(noise(len(t)), 7000) * np.exp(-t * k)
@once
def clap():
    t = T(.2); n = band(noise(len(t)), 900, 6500); return n * (np.exp(-t * 22) + .7 * np.exp(-((t - .012) / .004) ** 2) + .7 * np.exp(-((t - .024) / .004) ** 2)) * 1.5
@once
def snare(): t = T(.22); return band(noise(len(t)), 900, 7500) * np.exp(-t * 20) + osc(190, t) * np.exp(-t * 28) * .8
@once
def bassn(m, d, dr=3.):                                          # blown-out slide bass
    t = T(d); f = hz(m) * (1 + .5 * np.exp(-t * 40)); return ends(band(np.tanh((osc(f, t) + .35 * osc(f, t, 'saw')) * dr) * np.exp(-t * 1.8), 0, 1500), .003, .02)
@once
def cowbell(m, d=.26):
    t = T(d); f = hz(m); return band(osc(f, t, 'sq') + osc(f * 1.483, t, 'sq') * .8, 400, 6500) * np.exp(-t * 11)
@once
def shout(m, vowel='eh', d=.17):                                 # chopped crowd shout, sung by nobody
    t = T(d); f = hz(m) * (1 + .1 * np.exp(-t * 30)); pk = dict(ah=((760, 150, 1), (1180, 190, .8), (2700, 350, .4)), eh=((560, 130, 1), (1850, 260, .8), (2550, 350, .5)), oh=((480, 120, 1), (850, 160, .8), (2500, 350, .2)))[vowel]
    x = sum(osc(f * q, t, 'saw') for q in (.992, 1, 1.009)); return ends(np.tanh(formant(x, pk) * 2.2) * np.exp(-t * 5), .006, .03)
@once
def lead(m, d=.2):                                               # sour detuned synth
    t = T(d); f = hz(m) * (1 + .012 * np.sin(TAU * 9 * t)); return ends(np.tanh(band(osc(f, t, 'saw') + osc(f * 1.013, t, 'saw'), 300, 5200) * 1.6) * np.exp(-t * 5), .003, .03)
@once
def tuba(m, d=.22): t = T(d); return ends(brass(hz(m), t) * np.exp(-t * 6), .012, .04)
@once
def kazoo(m, d=.2):
    t = T(d); f = hz(m) * (1 + .02 * np.sin(TAU * 7 * t)); return ends(band(np.tanh(osc(f, t, 'saw') * 3) + noise(len(t)) * .12, 500, 3600), .015, .03)
@once
def pnote(m, d=2.6):
    t = T(d); f = hz(m); return ends(sum(osc(f * h * (1 + .0004 * h * h), t) * np.exp(-t * (1.1 + .55 * h)) / h ** 1.5 for h in range(1, 8)), .003, .3)


# ---- beats. The seed picks key, tempo, rhythm and melody, so no two videos share a track.
SCALE = dict(phryg=(0, 1, 3, 5, 7, 8, 10), harm=(0, 2, 3, 5, 7, 8, 11), major=(0, 2, 4, 5, 7, 9, 11), minor=(0, 2, 3, 5, 7, 8, 10))
def deg(scale, n): return 12 * (n // 7) + SCALE[scale][n % 7]
def riff(r, slots, lo=-1, hi=6):                                 # a hook that walks, leaps back and repeats with a changed ending
    p = int(r.integers(0, 4)); out = []
    for _ in slots: out.append(p); p = int(np.clip(p + r.choice((-2, -1, -1, 0, 1, 1, 2, -3)), lo, hi))
    out[0] = out[-1] = 0; return out
def seq(b, x, i, step, g):
    put(b, x, i * step, g)


def funk(d, seed=0):
    r = np.random.default_rng(1000 + seed); step = 60 / r.integers(126, 142) / 4; root = int(r.integers(28, 35)); sc = r.choice(('phryg', 'harm')); x = np.zeros(int(d * SR)); dr = np.zeros_like(x)
    drum = [(0, 3, 6, 10, 12), (0, 3, 6, 8, 11, 14), (0, 4, 7, 10, 14), (0, 3, 8, 11, 14)][r.integers(4)]; cl = [(4, 12), (3, 7, 12), (4, 7, 12, 15)][r.integers(3)]
    ls = [(0, 3, 6, 8, 11, 14), (0, 2, 3, 6, 8, 10, 14), (0, 3, 4, 7, 10, 12, 15)][r.integers(3)]; mel, alt = riff(r, ls), riff(r, ls); vo = [(2, 6, 10), (3, 11), (6, 7, 14), (2, 5, 13)][r.integers(4)]; vw = [r.choice(('eh', 'ah', 'oh')) for _ in vo]; inst = [lead, cowbell][r.integers(2)]; bw = (0, 0, 1, 0, 0, 0, 3, 1)
    for i in range(int(d / step) + 1):
        k, bar = i % 16, i // 16; m = root + deg(sc, bw[bar % 8])
        if k in drum: seq(dr, kick(), i, step, 1.); seq(x, bassn(m, round(step * 2.4, 4), 4.), i, step, .72)
        if k in cl: seq(dr, clap(), i, step, .62)
        seq(dr, hat(), i, step, .22 if i % 2 else .13)
        if k in ls: seq(x, inst(root + 36 + deg(sc, (alt if bar % 4 == 3 else mel)[ls.index(k)])), i, step, .34)
        if k in vo: seq(x, shout(root + 24, vw[vo.index(k)]), i, step, .55)
        if bar % 4 == 3 and k >= 12: seq(dr, snare(), i, step, .35 + .1 * (k - 12))
    return ends(np.tanh((x + dr) * 1.5), .002, .012)
def phonk(d, seed=0):
    r = np.random.default_rng(2000 + seed); step = 60 / r.integers(122, 136) / 4; root = int(r.integers(31, 38)); sc = r.choice(('harm', 'minor', 'phryg')); x = np.zeros(int(d * SR))
    ls = [(0, 3, 6, 8, 11, 14), (0, 3, 6, 9, 12, 14), (0, 2, 6, 8, 10, 14)][r.integers(3)]; mel, alt = riff(r, ls), riff(r, ls); prog = [(0, 0, 5, 4), (0, 5, 3, 4), (0, 0, 1, 0), (0, 3, 5, 4)][r.integers(4)]
    for i in range(int(d / step) + 1):
        k, bar = i % 16, i // 16; m = root + deg(sc, prog[bar % 4]) - (12 if prog[bar % 4] > 4 else 0)
        if k in ls: seq(x, cowbell(root + 36 + deg(sc, (alt if bar % 2 else mel)[ls.index(k)])), i, step, .42)
        if k in (0, 6, 11): seq(x, bassn(m, round(step * 4.5, 4), 4.), i, step, .62)
        if k in (0, 6, 10): seq(x, kick(), i, step, .9)
        if k == 8: seq(x, snare(), i, step, .7); seq(x, clap(), i, step, .4)
        seq(x, hat(), i, step, .22 if i % 2 == 0 else .12)
        if k == 14 and bar % 2: seq(x, shout(root + 24, 'ah'), i, step, .4)
    return ends(np.tanh(x * 1.4), .004, .012)
def goofy(d, seed=0):
    r = np.random.default_rng(3000 + seed); step = 60 / r.integers(104, 122) / 4; root = int(r.integers(36, 43)); x = np.zeros(int(d * SR)); prog = [(0, 4, 0, 4), (0, 3, 4, 0), (0, 5, 3, 4)][r.integers(3)]
    ls = [(0, 2, 4, 7, 8, 10, 12), (0, 3, 4, 6, 8, 11, 12), (2, 4, 6, 10, 12, 14)][r.integers(3)]; mel, alt = riff(r, ls, 0, 7), riff(r, ls, 0, 7); inst = [kazoo, lambda m: pluck(m, .3, 10)][r.integers(2)]
    for i in range(int(d / step) + 1):
        k, bar = i % 16, i // 16; c = prog[bar % 4]; m = root + deg('major', c)
        if k % 8 == 0: seq(x, tuba(m), i, step, .8); seq(x, kick(), i, step, .5)
        if k % 8 == 4: seq(x, tuba(m + 7 - 12), i, step, .7); seq(x, snap(), i, step, .5)
        if k % 4 == 2: [seq(x, pluck(root + 24 + deg('major', c + j), .16, 18), i, step, .22) for j in (0, 2, 4)]
        if k in ls: seq(x, inst(root + 24 + deg('major', (alt if bar % 2 else mel)[ls.index(k)])), i, step, .36)
        seq(x, hat(), i, step, .12 if i % 2 == 0 else .05)
    return ends(np.tanh(x * 1.1), .004, .012)
def sad(d=None, seed=0):
    if d is None: return violin()
    r = np.random.default_rng(4000 + seed); b = 60 / r.integers(66, 78) / 2; root = int(r.integers(43, 48)); prog = [(0, 5, 2, 6), (0, 3, 5, 4), (0, 5, 3, 4)][r.integers(3)]; x = np.zeros(int((d + 3) * SR)); mel = riff(r, range(8), 2, 9)
    for i in range(int(d / b) + 1):
        c = prog[i // 6 % 4]; k = i % 6; n = [root + deg('minor', c + j) for j in (0, 2, 4)]; low = -12 if c > 3 else 0
        if k == 0: put(x, pnote(n[0] - 12 + (0 if low else 0), 3), i * b, .8)
        put(x, pnote(n[(1, 2, 0, 2, 1, 2)[k]] + 12 + low), i * b, .36)
        if k in (0, 3): put(x, pnote(root + 24 + deg('minor', mel[(i // 3) % 8])), i * b, .7)
    return ends(verb(x, 1.8, .35)[:int(d * SR)], .003, .01)


MUSIC = dict(funk=funk, phonk=phonk, goofy=goofy, sad=sad)
FX = dict(pop=pop, boop=boop, boom=boom, vine=vine, thud=thud, stomp=stomp, whoosh=whoosh, ding=ding, ting=ting, scratch=scratch, cut=scratch, womp=womp, squeak=squeak, plop=plop, splat=splat, pfft=pfft, scream=scream, sad=violin, bonk=bonk)
FD = dict(choir=choir, epic=choir, choirlow=choirlow, crickets=crickets, patter=patter, steps=patter, fall=fall, tiptoe=tiptoe, strain=strain, rise=rise, windup=windup, beeps=beeps, gallop=gallop, squeegee=squeegee, charge=charge, rumble=rumble, ring=ring)


def render(length, sounds, music, out):
    n = int(length * SR); fx, mu = np.zeros(n), np.zeros(n)
    for name, at, *d in sounds: put(fx, unit(FD[name](d[0]) if name in FD else FX[name]()), at, GAIN[name])
    for style, seed, a, b, g in music:
        x = MUSIC[style](min(b, length) - a, seed); x *= .16 / (np.sqrt((x ** 2).mean()) + 1e-9); put(mu, x, a, g)
    w = int(.03 * SR); e = np.sqrt(np.convolve(fx ** 2, np.ones(w) / w, 'same') + 1e-12); mu *= 1 - .55 * np.clip(e / .12, 0, 1)      # beats step back for the jokes
    b = fx * .9 + mu + band(noise(n), 90, 500) * .004
    d = int(.012 * SR); wide = band(b, 500); L, R = b.copy(), b.copy(); L[d:] += wide[:-d] * .1; R[d:] -= wide[:-d] * .1
    x = np.stack([L, R], 1); m = n // 4800 * 4800; act = np.sqrt((b[:m] ** 2).reshape(-1, 4800).mean(1)); loud = np.sqrt((act[act > .02] ** 2).mean())
    x = np.tanh(x * (.24 / loud)) * .93; f = int(.05 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None]
    with wave.open(out, 'wb') as o:
        o.setnchannels(2); o.setsampwidth(2); o.setframerate(SR); o.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    return x


if __name__ == "__main__":
    f = json.load(open(sys.argv[1], encoding="utf-8")); render(f["length"], f.get("sounds", []), f.get("music", []), sys.argv[2])
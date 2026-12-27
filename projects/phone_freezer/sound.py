#!/usr/bin/env python3
"""Procedural comedy SFX for the freezer short. Beat times come from build/lines_final.json
(written by retime.py after narration). Cut whooshes from CUTS (paste scene.js SHOTS starts);
gag SFX at story beats; bouncy ~124 BPM comedy underscore bed, ~7 dB under the voice in the
300-3400 Hz band; bed stops ~1.1 s before the end for the quiet tail. -> build/sfx.wav"""
import json, os
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
L = json.load(open('build/lines_final.json'))            # [[start, end, "text"], ...]
LINES = [l[0] for l in L]
DUR = float(os.environ.get('DUR') or (L[-1][1] + 1.1))
n = int(SR * DUR); t = np.arange(n) / SR; rng = np.random.default_rng(3)
bp = lambda x, a, b: sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
lp = lambda x, f, o=4: sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
hp = lambda x, f: sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)

CUTS = json.load(open('build/cuts.json'))
mix = np.zeros(n)

def seg(i, L2): return slice(int(i * SR), min(n, int((i + L2) * SR)))

def add(sig, at, gain=1.0):
    s = seg(at, len(sig) / SR)
    mix[s] += sig[:s.stop - s.start] * gain

# whoosh on every cut
for c in CUTS:
    if c < .25: continue
    i0 = int((c - .22) * SR); L2 = int(.36 * SR); u = np.linspace(0, 1, L2)
    add(bp(rng.standard_normal(L2), 400, 4000) * np.sin(np.pi * u) ** 2, c - .22, .22)

def blip(f0=880, f1=1320, d=.16):
    m = int(d * SR); tt = np.arange(m) / SR; f = f0 + (f1 - f0) * tt / d
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sign(np.sin(ph)) * .5 + .5) * np.exp(-tt / (d * .5)) * .25

def thud(f0=90, d=.28, noise=.4):
    m = int(d * SR); tt = np.arange(m) / SR
    return np.sin(2 * np.pi * (f0 * tt - f0 * tt * tt)) * np.exp(-tt / .09) * .9 \
        + lp(rng.standard_normal(m), 400) * np.exp(-tt / .03) * noise

def boing(d=.5):
    m = int(d * SR); tt = np.arange(m) / SR; f = 340 * np.exp(-tt * 2.2) * (1 + .12 * np.sin(2 * np.pi * 22 * tt)) + 90
    ph = 2 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-tt / .16) * .5

def squeak(d=.3):
    m = int(d * SR); tt = np.arange(m) / SR
    f = 1500 + 900 * np.sin(tt / d * 2.6) * (tt / d) * 2.2
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * tt / d) ** 2 * .2

def cold(d=.7):
    m = int(d * SR); tt = np.arange(m) / SR
    f = 5200 * np.exp(-tt * 4) + 700
    return bp(rng.standard_normal(m), 300, 6000) * (0.4 + 0.6 * (f / 5200)[::-1][::-1]) * np.exp(-tt / .3) * .3

def snap(d=.12):
    m = int(d * SR)
    return hp(rng.standard_normal(m), 1500) * np.exp(-np.arange(m) / (m / 8)) * .5

def bloop(f0=400, f1=800, d=.18):
    m = int(d * SR); tt = np.arange(m) / SR; f = f0 + (f1 - f0) * (tt / d) ** .6
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / (d * .7)) * .35

def hum(d, f0=55):
    m = int(d * SR); tt = np.arange(m) / SR
    w = (np.sin(2 * np.pi * f0 * tt) + .5 * np.sin(2 * np.pi * 2 * f0 * tt + .5) + .25 * np.sin(2 * np.pi * 3 * f0 * tt))
    e = np.minimum(1, np.arange(m) / (SR * .15)) * np.minimum(1, np.arange(m)[::-1] / (SR * .2))
    return w * e * .05

# ---- story beats ----
add(thud(70, .35), LINES[0] + .1, .5)                       # phone lands at 1%
for k in (2, 3): add(blip(600 + k * 120, 900 + k * 150, .12), LINES[1] + .4 + (k - 2) * .55, .35)
add(thud(120, .2, .6), LINES[2] + .05, .45)                 # still dropping
add(boing(), LINES[4] + .35, .5)                            # the freezer idea
add(squeak(), LINES[4] + 1.6, .8); add(cold(), LINES[4] + 1.9, .7)
add(squeak(), LINES[6] + 1.0, .7); add(cold(), LINES[6] + 1.2, .6)   # wrap + nuggets
fw0, fw1 = LINES[6] + 1.4, LINES[11]                        # freezer hum while door open / inside
add(hum(max(0.1, min(fw1, DUR) - fw0)), fw0, 1.6)
add(blip(1100, 1100, .22), LINES[9] + .05, .8)              # LOW BATTERY notification
add(blip(1100, 1100, .12), LINES[9] + .35, .5)
add(thud(150, .25, .7), LINES[11] + .2, .6)                 # grabs the phone
mw0, mw1 = LINES[11] + 1.0, LINES[16]                       # microwave running
add(hum(max(0.1, min(mw1, DUR) - mw0), 60), mw0, 1.3)
add(snap(), LINES[16] + 1.0, .8); add(bloop(300, 900, .25), LINES[17] + .05, .8)   # plug in + charging
add(bloop(500, 1000, .15), LINES[17] + .5, .6)
add(boing(), LINES[19] + .05, .4)                           # smoothbrain

# ---- comedy underscore: bass-forward bouncy bed, ~124 BPM, stops ~1.1 s before end ----
BPM = 124.0; BEAT = 60 / BPM
bars = [0, 3, 5, 7]; roots = [65.41, 103.83, 87.31, 116.54]  # C, Ab, F, Bb
bed = np.zeros(n)
def addto(buf, sig, at):
    sl = seg(at, len(sig) / SR); buf[sl] += sig[:sl.stop - sl.start]

def pluck(f, at, d=.16, g=.5, oct2=True):
    m = int(d * SR); tt = np.arange(m) / SR
    return (np.sin(2 * np.pi * f * tt) + (.45 * np.sin(2 * np.pi * 2 * f * tt) if oct2 else 0)) * np.exp(-tt / (d * .35)) * g
for b8 in range(int(DUR / (BEAT / 2)) + 1):
    at = b8 * BEAT / 2
    if at > DUR - 1.1: break
    bar = (b8 // 8) % 4; root = roots[bar]
    if b8 % 2 == 0: addto(bed, pluck(root, at, .20, .42), at)
    else: addto(bed, pluck(root * 2, at, .12, .28), at)
    if b8 % 2 == 1: addto(bed, pluck(roots[bar] * 4 * (1.0 if (b8 % 8) in (3, 5) else 1.5), at, .09, .12), at)  # offbeat stab
bed = np.tanh(bed * 1.2) * .8
bed_hp = lp(bed, 3400)                                       # keep the bed out of the voice band top
bed_band = bp(bed, 300, 3400)
target = 10 ** (-29 / 20) / max(1e-9, np.sqrt(np.mean(bed_band ** 2)))  # band RMS ~7 dB under speech (-22 dB)
bed = bed * target * .9 + bed_hp * .12
fade = np.clip(t / .3, 0, 1) * np.clip((DUR - 1.1 - t) / .25, 0, 1)
mix += bed * np.clip(fade, 0, 1)

mix = np.tanh(mix * 1.1) * .9
os.makedirs('build', exist_ok=True); sf.write('build/sfx.wav', np.stack([mix, mix], 1).astype(np.float32), SR)
print('peak', round(float(np.abs(mix).max()), 3), 'dur', round(DUR, 2))

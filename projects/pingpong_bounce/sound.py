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
    L = min(s.stop - s.start, len(sig))
    mix[s.start:s.start + L] += sig[:L] * gain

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
def splash(d=.6):
    m = int(d * SR); tt = np.arange(m) / SR
    body = bp(rng.standard_normal(m), 500, 3200) * np.exp(-tt / .09) * 1.1
    drop = np.sin(2 * np.pi * (900 * tt + 400 * tt * tt)) * np.exp(-tt / .12) * .3
    return body + drop

def growl(d=.9):
    m = int(d * SR); tt = np.arange(m) / SR
    f = 82 + 14 * np.sin(2 * np.pi * 11 * tt)
    w = np.sign(np.sin(2 * np.pi * f * tt)) * .4 + np.sin(2 * np.pi * f * tt) * .6
    return lp(w, 500) * np.sin(np.pi * tt / d) ** .7 * .5

add(boing(), LINES[0] + .5, .4)                              # it will not stay still
add(boing(.35), LINES[0] + 1.4, .3)
add(thud(120, .3, .7), LINES[1] + .75, .7)                   # slammed into the floor
add(boing(.7), LINES[1] + .95, .8)                           # BOING
add(thud(200, .2, .3), LINES[1] + 1.7, .4)                   # hits the ceiling
add(squeak(), LINES[2] + .6, .7)                             # bounces off your hand
add(boing(.4), LINES[3] + .4, .45); add(boing(.35), LINES[3] + 1.3, .4)   # chase
add(bloop(300, 700, .3), LINES[4] + .8, .7)                  # shoebrain idea
add(snap(), LINES[5] + .15, .6)
add(thud(95, .4, .8), LINES[5] + .3, .9)                     # box drop
add(blip(660, 990, .15), LINES[8] + .45, .6)                 # wait, fuck
add(bloop(500, 220, .4), LINES[9] + .7, .6)                  # ...hole in the bottom
add(boing(.9), LINES[10] + .25, .9)                          # it shoots out
add(boing(.5), LINES[10] + 1.3, .6)                          # down the hallway
add(boing(.55), LINES[10] + 2.0, .6)                         # hits the stairs
add(splash(), LINES[10] + 2.9, 1.0)                          # water bowl
add(blip(700, 500, .2), LINES[10] + 3.3, .5)                 # dog alert
add(squeak(.25), LINES[11] + .3, .8)                         # finally caught it
add(growl(1.1), LINES[12] + .5, .8)                          # mine now
add(boing(.3), LINES[13] + .05, .35)                         # smoothbrain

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

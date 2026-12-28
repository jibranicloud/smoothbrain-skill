#!/usr/bin/env python3
"""Procedural SFX for the 48.64 s mosquito short (times match scene.js T): night room tone,
mosquito whine that approaches and retreats, pillow whiffs, wall punch, slap, spray hiss, tape rip,
coughs, vacuum roar, bag pop, egg ticks, swarm chorus -> build/sfx.wav"""
import os, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
SR, DUR = 48000, 48.64
n = int(SR * DUR); t = np.arange(n) / SR; rng = np.random.default_rng(7)
lp = lambda x, f, o=4: sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
hp = lambda x, f: sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)
bp = lambda x, a, b: sosfilt(butter(2, [a, b], 'band', fs=SR, output='sos'), x)
env = lambda a, b: np.clip((t - a) / (b - a), 0, 1)
fade = np.clip(t / .5, 0, 1) * np.clip((DUR - t) / 1.2, 0, 1)
mix = np.zeros(n)

def burst(at, L, gen):                      # one-shot into the mix
    i = int(at * SR); seg = gen(int(SR * L)); m = mix[i:i + len(seg)]
    mix[i:i + len(seg)] = m + seg[:len(m)]

def buzz(t0, t1, f0=560, f1=620, amp=.10, vib=6, wob=.35):
    """mosquito whine between t0..t1 with slow wandering pitch and vibrato"""
    on = (t >= t0) & (t < t1); tt = t[on]
    wander = f0 + (f1 - f0) * (tt - t0) / max(1e-9, t1 - t0)
    ph = 2 * np.pi * np.cumsum(wander + np.sin(tt * 2 * np.pi * vib) * wob * wander * .06) / SR
    a = amp[on] if isinstance(amp, np.ndarray) else amp
    w = np.sin(ph) * a
    wob2 = 1 + .3 * np.sin(tt * 1.7)        # approach/retreat wobble
    mix[on] += w * wob2

# night room tone: soft low air + faint clock tick
mix += lp(rng.standard_normal(n), 400) * .012 * fade
for k in np.arange(1.0, DUR - 1, 1.0):
    burst(k, .012, lambda L: np.sin(2 * np.pi * 2100 * np.arange(L) / SR) * np.exp(-np.arange(L) / (L / 3)) * .01)

# L1 0.0-3.04 mosquito owns the night (mid-room, wandering)
buzz(0.4, 3.1, 540, 600, .07)
# L2 3.04-5.73 pillow swats (air whiffs) + hole in the wall at 5.35
for at in (3.35, 4.25, 5.05):
    burst(at, .22, lambda L: bp(rng.standard_normal(L), 300, 900) * np.exp(-np.arange(L) / (L / 3.2)) * 1.5)
burst(5.38, .5, lambda L: (lp(rng.standard_normal(L), 220) * 4.5 * np.exp(-np.arange(L) / (L / 5))
                           + np.sin(2 * np.pi * (38 * np.arange(L) / SR + 1) * 60 * (1 - np.exp(-np.arange(L) / SR * 40))) * .5
                           * np.exp(-np.arange(L) / (L / 8))))
burst(5.38, 1.2, lambda L: bp(rng.standard_normal(L), 1500, 6000) * np.exp(-np.arange(L) / (L / 2.5)) * .35)  # plaster debris
# L3 6.13 lights click on, mosquito vanishes
burst(6.2, .06, lambda L: bp(rng.standard_normal(L), 1800, 4500) * np.exp(-np.arange(L) / (L / 2)) * .5)
# L4 8.62-11.85 dark: BZZZZ closes in on the ear (crescendo)
buzz(8.7, 11.8, 520, 700, .02 + .13 * env(8.7, 11.75) ** 2, vib=7)
# L5 12.25 self-slap: huge smack + ring, faint buzz at the face after
burst(12.28, .35, lambda L: (bp(rng.standard_normal(L), 90, 700) * 6.0 * np.exp(-np.arange(L) / (L / 4))
                             + bp(rng.standard_normal(L), 2000, 7000) * 1.2 * np.exp(-np.arange(L) / (L / 6))))
burst(12.65, 1.6, lambda L: np.sin(2 * np.pi * 3400 * np.arange(L) / SR) * np.exp(-np.arange(L) / (L / 2.2)) * .02)  # ear ring
buzz(13.7, 15.4, 600, 590, .05)
# L6 15.76-20.60 bug spray blasts + duct tape rip
for at in (15.95, 16.75, 17.9):
    burst(at, 1.1, lambda L: hp(rng.standard_normal(L), 3500) * np.exp(-np.arange(L) / (L / 1.4)) * 1.1)
burst(17.45, .55, lambda L: bp(rng.standard_normal(L), 700, 4000) * (1 + np.sin(np.arange(L) / SR * 90) * .5) * np.exp(-np.arange(L) / (L / 1.8)) * 1.3)  # tape rip
# L7 20.99-24.39 coughing fit, body-drop nap in the hallway
for at, f in ((21.35, 320), (22.15, 290), (23.0, 340)):
    burst(at, .3, lambda L: bp(rng.standard_normal(L), 150, f) * np.exp(-np.arange(L) / (L / 2.5)) * 1.7)
burst(23.75, .45, lambda L: lp(rng.standard_normal(L), 160) * 3.4 * np.exp(-np.arange(L) / (L / 4.5)))
# L8 24.80 door opens under the shirt, gas hiss leaks
burst(24.95, 1.3, lambda L: hp(rng.standard_normal(L), 2800) * np.clip(np.arange(L) / (L / 6), 0, 1) * .3)
# L9 27.53-30.11 smug laps around the lava lamp
buzz(27.6, 30.2, 610, 570, .09, vib=5)
# L10 30.50-34.04 vacuum roar ramps in, gurgle as the mosquito goes in
roar_env = env(30.6, 31.4) * (t < 34.35)
mix += (lp(rng.standard_normal(n), 300) * 2.2 + np.sin(2 * np.pi * 88 * t) * .22 + np.sin(2 * np.pi * 176.5 * t) * .1) * roar_env * .30 * fade
burst(33.62, .5, lambda L: bp(rng.standard_normal(L), 400, 2400) * np.exp(-np.arange(L) / (L / 2)) * 1.1)  # suck-in
burst(34.38, .25, lambda L: bp(rng.standard_normal(L), 1200, 3800) * np.exp(-np.arange(L) / (L / 2)) * .6)  # click off
# L12 36.52 record-scratch tick for "Smooth. Wait, fuck."
burst(36.6, .1, lambda L: bp(rng.standard_normal(L), 900, 5000) * np.exp(-np.arange(L) / (L / 1.5)) * .5)
# L13 37.96 the bag splits: big pop + burst + buzz escape
tb = np.arange(int(SR * .8)) / SR
burst(38.0, .8, lambda L: (np.sin(2 * np.pi * (30 * tb + 120 * np.exp(-tb * 12))) * 3.2 * np.exp(-tb / .18)
                           + lp(rng.standard_normal(L), 900) * 5.0 * np.exp(-tb / .12)
                           + bp(rng.standard_normal(L), 2000, 8000) * 1.4 * np.exp(-tb / .2)))
buzz(38.3, 40.9, 590, 640, .10)
# L14 41.5-43.83 two hundred eggs spill onto the keyboard: plastic ticks
for c in np.sort(rng.uniform(41.65, 42.9, 26)):
    burst(c, .02, lambda L: bp(rng.standard_normal(L), 2500, 9000) * np.exp(-np.arange(L) / (L / 2.5)) * rng.uniform(.3, .8))
# L15-L16 swarm chorus builds, one final big whine and cut
for i, (fa, fb, aa) in enumerate(((570, 600, .05), (615, 585, .045), (660, 690, .04))):
    buzz(44.3, 47.55, fa, fb, aa, vib=5 + i)
buzz(47.55, 47.9, 640, 900, .12)            # last dive at the freeze

mix = np.tanh(mix * 1.1) * .88
os.makedirs('build', exist_ok=True); sf.write('build/sfx.wav', np.stack([mix, mix], 1).astype(np.float32), SR)
print('peak', round(float(np.abs(mix).max()), 3), 'dur', round(DUR, 2))

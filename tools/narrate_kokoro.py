#!/usr/bin/env python3
"""Fallback narrator (fast, CPU, no cloning): Kokoro am_liam, each line placed at its start time.
  <venv python> tools/narrate_kokoro.py lines.json build/voice.wav [--length S] [--gap 0.55]
      [--voice am_liam] [--speed 0.85] [--wpm W] [--f0-target HZ]
lines.json: [[start_seconds, "text"], ...]. A line starts later if the previous one runs long.
--wpm normalizes each line's pace to W words/minute (measured per line, then resynthesized;
overrides --speed). --f0-target shifts each clip's median pitch to HZ (librosa pyin + yin
fallback + rubberband --formant, length-preserving; needs rubberband-cli, skipped with a
warning if missing).
Models: tools/models/kokoro-v1.0.onnx + voices-v1.0.bin (`python kit.py setup` downloads them; KOKORO_DIR overrides)."""
import argparse, json, os, shutil, subprocess, sys, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

def _shift_f0(w, sr, target, rb, label=''):
    import librosa
    f0, _, _ = librosa.pyin(w.astype(np.float32), fmin=60, fmax=400, sr=sr)
    med = np.nanmedian(f0)
    if not np.isfinite(med) or med <= 0:
        # fast/glidey lines can defeat pyin (it returns all-NaN and the shift used to be
        # silently skipped -> an audible pitch jump between lines). Fall back to yin.
        yin = librosa.yin(w.astype(np.float32), fmin=60, fmax=400, sr=sr, frame_length=1024)
        med = np.nanmedian(yin)
        if np.isfinite(med) and med > 0:
            print(f'  note: pyin unvoiced on "{label[:40]}", yin fallback {med:.0f} Hz', file=sys.stderr)
    if not np.isfinite(med) or med <= 0: return w
    st = 12 * np.log2(target / med)
    if abs(st) < .05: return w
    with tempfile.TemporaryDirectory() as td:
        src, dst = os.path.join(td, 'in.wav'), os.path.join(td, 'out.wav')
        sf.write(src, w, sr)
        r = subprocess.run([rb, '--formant', '-p', f'{st:.3f}', src, dst], capture_output=True)
        if r.returncode:
            print(f'  warning: rubberband failed on "{label[:40]}": {r.stderr.decode(errors="replace")[-120:]}', file=sys.stderr)
            return w
        y, sr2 = sf.read(dst, dtype='float32')
        if sr2 != sr or abs(len(y) - len(w)) > sr * .02:
            print(f'  warning: rubberband changed length on "{label[:40]}", clip skipped', file=sys.stderr)
            return w
        return y.astype(np.float32)

def main():
    p = argparse.ArgumentParser(); p.add_argument('lines'); p.add_argument('out')
    p.add_argument('--length', type=float); p.add_argument('--gap', type=float, default=.25)
    p.add_argument('--voice', default='am_fenrir'); p.add_argument('--speed', type=float, default=.85)
    p.add_argument('--wpm', type=float); p.add_argument('--f0-target', type=float, dest='f0_target')
    a = p.parse_args()
    d = os.environ.get('KOKORO_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), 'models')
    k = Kokoro(f'{d}/kokoro-v1.0.onnx', f'{d}/voices-v1.0.bin')
    rb = shutil.which('rubberband')
    if a.f0_target and not rb: print('  warning: rubberband not found, --f0-target skipped', file=sys.stderr)
    clips, t_free, sr = [], 0.0, 24000
    for start, text in json.load(open(a.lines)):
        if a.wpm:
            w1, sr = k.create(text, voice=a.voice, speed=1.0, lang='en-us')
            wpm1 = max(1, len(text.split())) / (len(w1) / sr) * 60
            speed = min(2.0, max(.5, a.wpm / wpm1))
            w, sr = (k.create(text, voice=a.voice, speed=speed, lang='en-us') if abs(speed - 1) > .02 else w1)
            if abs(speed - 1) > .02: print(f'  pace: "{text[:30]}" {wpm1:.0f} wpm -> {a.wpm:.0f} (speed {speed:.2f})', file=sys.stderr)
        else:
            w, sr = k.create(text, voice=a.voice, speed=a.speed, lang='en-us')
        if a.f0_target and rb:
            w = _shift_f0(w, sr, a.f0_target, rb, text)
        s = max(start, t_free)
        if start > 0 and s > start: print(f'  note: "{text[:40]}" pushed {s - start:.2f}s later', file=sys.stderr)
        clips.append((s, w)); t_free = s + len(w) / sr + a.gap; print(f'{s:6.2f}s  {len(w) / sr:5.2f}s  {text}')
    end = max(s + len(w) / sr for s, w in clips)
    if a.length and end > a.length: sys.exit(f'narration ends at {end:.2f}s, past --length {a.length}s')
    out = np.zeros(int((a.length or end + .3) * sr), np.float32)
    for s, w in clips: i = int(s * sr); out[i:i + len(w)] += w
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True); sf.write(a.out, out, sr)

main()

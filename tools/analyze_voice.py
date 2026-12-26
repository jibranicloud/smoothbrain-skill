#!/usr/bin/env python3
"""Voice fingerprint: measure a narration's delivery the same way every time, so the skill's
voice targets are numbers, not adjectives. Run it on the reference VO and on your render and
compare line by line.

  $PY ../../tools/analyze_voice.py audio.wav [more.wav ...] [--model small.en] [--json out.json]

Per file it prints:
  duration, words, effective wpm (over the whole span incl. pauses) and articulation wpm
  (speech only), pause count/median/max, F0 median + p10/p90 + semitone spread + voiced %,
  median per-word pitch swing (the "punch" of the delivery), speech RMS level + dB spread,
  spectral centroid (brightness), and - if the transcript contains "quoted" spans - the pitch
  delta of quoted lines vs narration (the "character voice" move).

Music/SFX under the voice inflates energy/brightness a little; F0 and pause stats stay usable.
"""
import argparse, json, os, sys
import numpy as np, soundfile as sf


def st(a, b):
    return 12 * np.log2(np.maximum(b, 1e-6) / np.maximum(a, 1e-6))


def fingerprint(path, model_size):
    from faster_whisper import WhisperModel
    import librosa
    v, sr = sf.read(path)
    if v.ndim > 1: v = v.mean(1)
    v = v.astype(np.float32)
    if sr != 24000: v = librosa.resample(v, orig_sr=sr, target_sr=24000); sr = 24000
    r = {'file': os.path.basename(path), 'dur': round(len(v) / sr, 2)}

    m = WhisperModel(model_size, device='cpu', compute_type='int8')
    a16 = librosa.resample(v, orig_sr=sr, target_sr=16000)
    segs, info = m.transcribe(a16, word_timestamps=True, vad_filter=True, language='en')
    words = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
    if not words: sys.exit(f'no speech found in {path}')
    r['words'] = len(words)
    span = words[-1][2] - words[0][1]
    spoken = sum(e - s for _, s, e in words)
    r['wpm_effective'] = round(r['words'] / span * 60)
    r['wpm_articulation'] = round(r['words'] / spoken * 60)

    gaps = [(words[i + 1][1] - words[i][2]) * 1000 for i in range(len(words) - 1)]
    big = [g for g in gaps if g > 120]
    r['pauses'] = {'n_per10s': round(len(big) / span * 10, 1),
                   'median_ms': int(np.median(gaps)), 'max_ms': int(np.max(gaps)) if big else 0}

    yin = librosa.yin(v, fmin=60, fmax=320, sr=sr, frame_length=1024, hop_length=256)
    yv = yin[np.isfinite(yin)]
    r['f0'] = {'median': round(float(np.median(yv)), 1),
               'p10': round(float(np.percentile(yv, 10)), 1),
               'p90': round(float(np.percentile(yv, 90)), 1),
               'spread_st': round(float(st(np.percentile(yv, 10), np.percentile(yv, 90))), 1),
               'voiced_pct': round(float(np.mean(np.isfinite(yin)) * 100))}

    swing = []
    for _, s, e in words:
        w = yin[int(s * sr / 256):int(e * sr / 256) + 1]
        w = w[np.isfinite(w)]
        if len(w) >= 4: swing.append(st(np.percentile(w, 10), np.percentile(w, 90)))
    r['word_pitch_swing_st'] = round(float(np.median(swing)), 1) if swing else None

    fr = librosa.feature.rms(y=v, frame_length=1024, hop_length=256)[0]
    fr_db = 20 * np.log10(fr + 1e-9)
    sp = fr_db[fr_db > np.percentile(fr_db, 30)]
    r['speech_db'] = {'median': round(float(np.median(sp)), 1),
                      'spread': round(float(np.percentile(sp, 90) - np.percentile(sp, 10)), 1),
                      'crest_db': round(float(20 * np.log10(np.max(np.abs(v)) / (np.sqrt(np.mean(v ** 2)) + 1e-9))), 1)}

    cen = librosa.feature.spectral_centroid(y=v, sr=sr, hop_length=256)[0]
    r['centroid_hz'] = round(float(np.median(cen)))

    text = ' '.join(w for w, _, _ in words)
    if '"' in text or '\u201c' in text or '\u201d' in text:
        import re
        qs = re.findall(r'[\u201c"]([^\u201d"]+)[\u201d"]', text)
        if qs:
            qf, nf = [], []
            for _, s, e in words:
                inq = any(q.lower() in text[max(0, text.find(q) - 20):text.find(q) + len(q) + 20].lower() for q in qs)
                (qf if inq else nf).append((s, e))
            def med_f0(spans):
                ys = []
                for s, e in spans:
                    w = yin[int(s * sr / 256):int(e * sr / 256) + 1]
                    ys += list(w[np.isfinite(w)])
                return float(np.median(ys)) if ys else float('nan')
            if qf and nf:
                r['quotes'] = {'n': len(qs), 'f0_delta_st': round(st(med_f0(nf), med_f0(qf)), 1)}
    return r


def main():
    p = argparse.ArgumentParser()
    p.add_argument('audio', nargs='+'); p.add_argument('--model', default='small.en')
    p.add_argument('--json'); a = p.parse_args()
    rows = [fingerprint(f, a.model) for f in a.audio]
    for r in rows:
        print(f"\n== {r['file']} ({r['dur']}s)")
        print(f"  words {r['words']}  wpm {r['wpm_effective']} effective / {r['wpm_articulation']} articulation")
        pa = r['pauses']
        print(f"  pauses >120ms: {pa['n_per10s']}/10s  median {pa['median_ms']}ms  max {pa['max_ms']}ms")
        f = r['f0']
        print(f"  F0 median {f['median']}Hz  p10-p90 {f['p10']}-{f['p90']}Hz  spread {f['spread_st']}st  voiced {f['voiced_pct']}%")
        print(f"  per-word pitch swing median {r['word_pitch_swing_st']}st")
        s = r['speech_db']
        print(f"  speech {s['median']}dB RMS  dyn spread {s['spread']}dB  crest {s['crest_db']}dB")
        print(f"  spectral centroid {r['centroid_hz']}Hz")
        if 'quotes' in r: print(f"  quoted lines: {r['quotes']['n']}  pitch delta {r['quotes']['f0_delta_st']}st vs narration")
    if a.json: json.dump(rows, open(a.json, 'w'), indent=1)


main()

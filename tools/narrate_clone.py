#!/usr/bin/env python3
"""Narrator: zero-shot clone of the reference narrator's actual voice (Chatterbox, CPU).
Run with the .venv-voice Python (created by `python kit.py setup --voice`).
Reference clip: voices/refvo_ref.wav (cut from the re-uploaded reference short's audio; see
voices/refvo_ref.txt). This is the skill's default narrator; narrate_kokoro.py is the fallback.

  narrate_clone.py "One line of text." out.wav
  narrate_clone.py --timeline lines.json out.wav --length 15   # lines.json: [[start_s, "text"], ...];
                                                               # places each line, pushes one that runs long
Options:
  --wpm W            normalize pace per line to W words/min (rubberband tempo, pitch/formants kept)
  --f0-target HZ     optional median-pitch shift (rubberband --formant). The clone already sits at the
                     reference's ~162 Hz median - leave this off unless QC says otherwise.
  --exaggeration 0.9 --cfg 0.3   Chatterbox expressiveness (L3 settings; 0.9 matches the reference's
                     measured per-word punch)
  --seed 7           same input + same seed -> same take
  --gap 0.10         minimum silence between placed lines (s)
QC: after narrating, run analyze_voice.py on the result and compare against the reference
fingerprint (SKILL.md 'Voice delivery spec'). Targets: wpm within 5% of the reference's, per-word
pitch swing >= 8 st (reference ~12), F0 median 150-175 Hz."""
import argparse, json, os, shutil, subprocess, sys, tempfile
os.environ.setdefault("TQDM_DISABLE", "1")  # hide per-line sampling progress bars
import numpy as np
import torch, torchaudio
from chatterbox.tts import ChatterboxTTS

TOOLS = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REF = os.path.join(TOOLS, 'voices', 'refvo_ref.wav')


def trim(w, sr, top_db=35):
    import librosa
    w, _ = librosa.effects.trim(w, top_db=top_db)
    return w


def tempo(w, sr, factor, rb, label=''):
    if abs(factor - 1) < .01: return w
    with tempfile.TemporaryDirectory() as td:
        src, dst = os.path.join(td, 'in.wav'), os.path.join(td, 'out.wav')
        torchaudio.save(src, w[None], sr)
        r = subprocess.run([rb, '-t', f'{factor:.4f}', src, dst], capture_output=True)
        if r.returncode:
            print(f'  warning: rubberband tempo failed on "{label[:40]}": {r.stderr.decode(errors="replace")[-120:]}', file=sys.stderr)
            return w
        y, sr2 = torchaudio.load(dst)
        if sr2 != sr:
            print(f'  warning: rubberband sr mismatch on "{label[:40]}", clip skipped', file=sys.stderr)
            return w
        return y[0]


def shift_f0(w, sr, target, rb, label=''):
    import librosa
    yin = librosa.yin(w.numpy().astype(np.float32), fmin=60, fmax=320, sr=sr, frame_length=1024)
    med = np.nanmedian(yin[np.isfinite(yin)])
    if not np.isfinite(med) or med <= 0: return w
    st_ = 12 * np.log2(target / med)
    if abs(st_) < .3: return w
    with tempfile.TemporaryDirectory() as td:
        src, dst = os.path.join(td, 'in.wav'), os.path.join(td, 'out.wav')
        torchaudio.save(src, w[None], sr)
        r = subprocess.run([rb, '--formant', '-p', f'{st_:.3f}', src, dst], capture_output=True)
        if r.returncode:
            print(f'  warning: rubberband pitch failed on "{label[:40]}"', file=sys.stderr)
            return w
        y, sr2 = torchaudio.load(dst)
        return y[0] if sr2 == sr else w


def main():
    p = argparse.ArgumentParser()
    p.add_argument('text'); p.add_argument('out')
    p.add_argument('--timeline', action='store_true'); p.add_argument('--length', type=float)
    p.add_argument('--ref', default=DEFAULT_REF)
    p.add_argument('--wpm', type=float); p.add_argument('--f0-target', type=float, dest='f0_target')
    p.add_argument('--exaggeration', type=float, default=.9); p.add_argument('--cfg', type=float, default=.3)
    p.add_argument('--seed', type=int, default=7); p.add_argument('--gap', type=float, default=.10)
    a = p.parse_args()
    # The first arg is either the line text or a lines.json path. Auto-detect a json file so
    # a missing --timeline can never silently speak the filename (2026-12-26 incident).
    if os.path.isfile(a.text) and a.text.lower().endswith('.json') and not a.timeline:
        a.timeline = True
        print(f'  note: {a.text} looks like a lines file, using timeline mode', file=sys.stderr)
    if a.timeline and not os.path.isfile(a.text):
        sys.exit(f'lines file not found: {a.text}')
    if not os.path.exists(a.ref): sys.exit(f'no reference clip: {a.ref} (run kit.py setup --voice, see voices/refvo_ref.txt)')
    rb = shutil.which('rubberband')
    if (a.wpm or a.f0_target) and not rb:
        sys.exit('rubberband CLI not found — pace/pitch normalization would be silently skipped.\n'
                 'Install it first:  sudo apt-get install rubberband-cli   (or your OS equivalent).\n'
                 'Run without --wpm/--f0-target only if you really want the raw take.')
    print(f'  preflight ok: ref={os.path.basename(a.ref)} wpm={a.wpm or "-"} f0={a.f0_target or "-"} '
          f'extag={a.exaggeration} cfg={a.cfg} seed={a.seed}', file=sys.stderr)
    torch.set_num_threads(os.cpu_count() or 4)
    m = ChatterboxTTS.from_pretrained(device='cpu')
    sr = m.sr

    def say(text):
        torch.manual_seed(a.seed)
        w = m.generate(text, audio_prompt_path=a.ref, exaggeration=a.exaggeration, cfg_weight=a.cfg)[0]
        w = trim(w, sr)
        if a.wpm and rb:
            nw = len(text.split()); dw = w.shape[-1] / sr
            factor = min(1.35, max(.75, (nw / dw * 60) / a.wpm))
            print(f'  pace: "{text[:30]}" {nw / dw * 60:.0f} wpm -> {a.wpm:.0f} (tempo x{factor:.2f})', file=sys.stderr)
            w = tempo(w, sr, factor, rb, text)
        if a.f0_target and rb:
            w = shift_f0(w, sr, a.f0_target, rb, text)
        return w

    if not a.timeline:
        torchaudio.save(a.out, say(a.text)[None], sr); return
    lines = json.load(open(a.text)); clips, t_free = [], 0.0
    for start, text in lines:
        w = say(text); s = max(start, t_free)
        if start > 0 and s > start: print(f'  note: "{text[:40]}" pushed {s - start:.2f}s later (previous line ran long)', file=sys.stderr)
        clips.append((s, w)); t_free = s + w.shape[-1] / sr + a.gap
        print(f'{s:6.2f}s  {w.shape[-1] / sr:5.2f}s  {text}')
    end = max(s + w.shape[-1] / sr for s, w in clips)
    if a.length and end > a.length: sys.exit(f'narration ends at {end:.2f}s, past --length {a.length}s')
    out = torch.zeros(int((a.length or end + .3) * sr))
    for s, w in clips: i = int(s * sr); out[i:i + w.shape[-1]] += w
    torchaudio.save(a.out, out[None], sr)

main()

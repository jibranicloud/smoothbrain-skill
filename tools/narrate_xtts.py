#!/usr/bin/env python3
"""Narrator: XTTS-v2 zero-shot clone of the reference narrator (accent + timbre transfer).
EXPERIMENTAL — scored well on speaker-identity embeddings but the owner rejected its takes
by ear twice (2026-12-26); the default narrator is tools/narrate_turbo.py (Chatterbox-Turbo).
Run with the .venv-xtts Python (Python 3.12; see env pins below).
Reference clip: voices/refvo_ref.wav.

  narrate_xtts.py lines.json out.wav --length S        # lines.json: [[start_s, "text"], ...]
  narrate_xtts.py "One line." out.wav

Options: --ref voices/refvo_ref.wav --wpm 335 (rubberband tempo, formants preserved)
         --tempo-min 0.75 --f0-target HZ (median pitch pin) --temperature 0.65
         --top-k 50 --top-p 0.85 --speed 1.0 --seed 7 --gap 0.10
Preflight: missing rubberband exits with the install line before the model loads; a lines.json
path auto-selects timeline mode. ALWAYS smoke-test one line before a full run.

Environment pins that make XTTS-v2 work on CPU (2026-12-26, after six tries):
  python3.12 -m venv .venv-xtts  (bootstrap pip via get-pip.py if ensurepip is missing)
  pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu
  pip install coqui-tts transformers resemblyzer      # NO torchcodec on torch < 2.9
  XTTS-v2 checkpoints are legacy pickles -> torch.load needs weights_only=False (set below).
"""
import argparse, json, os, shutil, subprocess, sys, tempfile
os.environ.setdefault("TQDM_DISABLE", "1")
os.environ.setdefault("COQUI_TOS_AGREED", "1")
import numpy as np
import soundfile as sf
import torch, torchaudio
import functools
_orig_load = torch.load
def _load(*a, **k):
    k.setdefault('weights_only', False)
    return _orig_load(*a, **k)
torch.load = _load  # XTTS-v2 checkpoints are legacy pickles; torch>=2.6 default would reject them

TOOLS = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REF = os.path.join(TOOLS, 'voices', 'refvo_ref.wav')
SR = 24000


def trim(w, sr, top_db=35):
    import librosa
    w, _ = librosa.effects.trim(w, top_db=top_db)
    return w


def tempo(w, sr, factor, rb, label=''):
    if abs(factor - 1) < .01: return w
    with tempfile.TemporaryDirectory() as td:
        src, dst = os.path.join(td, 'in.wav'), os.path.join(td, 'out.wav')
        torchaudio.save(src, torch.from_numpy(w)[None].float(), sr)
        r = subprocess.run([rb, '-t', f'{factor:.4f}', src, dst], capture_output=True)
        if r.returncode:
            print(f'  warning: rubberband tempo failed on "{label[:40]}"', file=sys.stderr)
            return w
        y, sr2 = sf.read(dst, dtype='float32')
        if sr2 != sr:
            print(f'  warning: rubberband sr mismatch on "{label[:40]}", clip skipped', file=sys.stderr)
            return w
        return y


def shift_f0(w, sr, target, rb, label=''):
    import librosa
    yin = librosa.yin(w.astype(np.float32), fmin=60, fmax=320, sr=sr, frame_length=1024)
    med = np.nanmedian(yin[np.isfinite(yin)])
    if not np.isfinite(med) or med <= 0: return w
    st_ = 12 * np.log2(target / med)
    if abs(st_) < .3: return w
    with tempfile.TemporaryDirectory() as td:
        src, dst = os.path.join(td, 'in.wav'), os.path.join(td, 'out.wav')
        torchaudio.save(src, torch.from_numpy(w)[None].float(), sr)
        r = subprocess.run([rb, '--formant', '-p', f'{st_:.3f}', src, dst], capture_output=True)
        if r.returncode:
            print(f'  warning: rubberband pitch failed on "{label[:40]}"', file=sys.stderr)
            return w
        y, sr2 = sf.read(dst, dtype='float32')
        return y if sr2 == sr else w


def main():
    p = argparse.ArgumentParser()
    p.add_argument('text'); p.add_argument('out')
    p.add_argument('--timeline', action='store_true'); p.add_argument('--length', type=float)
    p.add_argument('--ref', default=DEFAULT_REF)
    p.add_argument('--wpm', type=float); p.add_argument('--tempo-min', type=float, default=.75)
    p.add_argument('--f0-target', type=float, dest='f0_target')
    p.add_argument('--temperature', type=float, default=.65)
    p.add_argument('--top-k', type=int, default=50); p.add_argument('--top-p', type=float, default=.85)
    p.add_argument('--speed', type=float, default=1.0)
    p.add_argument('--seed', type=int, default=7); p.add_argument('--gap', type=float, default=.10)
    a = p.parse_args()
    # The first arg is either the line text or a lines.json path. Auto-detect a json file so
    # a missing --timeline can never silently speak the filename.
    if os.path.isfile(a.text) and a.text.lower().endswith('.json') and not a.timeline:
        a.timeline = True
        print(f'  note: {a.text} looks like a lines file, using timeline mode', file=sys.stderr)
    if a.timeline and not os.path.isfile(a.text):
        sys.exit(f'lines file not found: {a.text}')
    if not os.path.exists(a.ref):
        sys.exit(f'no reference clip: {a.ref} (see voices/refvo_ref.txt)')
    rb = shutil.which('rubberband')
    if (a.wpm or a.f0_target) and not rb:
        sys.exit('rubberband CLI not found - pace/pitch normalization would be silently skipped.\n'
                 'Install it first:  sudo apt-get install rubberband-cli   (or your OS equivalent).')
    print(f'  preflight ok: ref={os.path.basename(a.ref)} wpm={a.wpm or "-"} f0={a.f0_target or "-"} '
          f'temp={a.temperature} speed={a.speed} seed={a.seed}', file=sys.stderr)
    torch.set_num_threads(os.cpu_count() or 4)
    from TTS.api import TTS
    tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to("cpu")
    model = tts.synthesizer.tts_model
    gpt_cond, speaker_emb = model.get_conditioning_latents(audio_path=a.ref, max_ref_length=30,
                                                           gpt_cond_len=6, gpt_cond_chunk_len=6)

    def say(text):
        torch.manual_seed(a.seed)
        w = model.inference(text, "en", gpt_cond_latent=gpt_cond, speaker_embedding=speaker_emb,
                            temperature=a.temperature, top_k=a.top_k, top_p=a.top_p,
                            length_penalty=1.0, repetition_penalty=5.0, speed=a.speed)["wav"]
        w = np.nan_to_num(np.asarray(w, dtype=np.float32))
        w = trim(w, SR)
        if a.wpm and rb:
            nw = len(text.split()); dw = len(w) / SR
            factor = min(1.35, max(a.tempo_min, (nw / dw * 60) / a.wpm))
            print(f'  pace: "{text[:30]}" {nw / dw * 60:.0f} wpm -> {a.wpm:.0f} (tempo x{factor:.2f})', file=sys.stderr)
            w = tempo(w, SR, factor, rb, text)
        if a.f0_target and rb:
            w = shift_f0(w, SR, a.f0_target, rb, text)
        return w

    if not a.timeline:
        sf.write(a.out, say(a.text), SR); return
    lines = json.load(open(a.text)); clips, t_free = [], 0.0
    for start, text in lines:
        w = say(text); s = max(start, t_free)
        if start > 0 and s > start: print(f'  note: "{text[:40]}" pushed {s - start:.2f}s later', file=sys.stderr)
        clips.append((s, w)); t_free = s + len(w) / SR + a.gap
        print(f'{s:6.2f}s  {len(w) / SR:5.2f}s  {text}', flush=True)
    end = max(s + len(w) / SR for s, w in clips)
    if a.length and end > a.length: sys.exit(f'narration ends at {end:.2f}s, past --length {a.length}s')
    out = np.zeros(int((a.length or end + .3) * SR), np.float32)
    for s, w in clips: i = int(s * SR); out[i:i + len(w)] += w
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    sf.write(a.out, out, SR)

main()

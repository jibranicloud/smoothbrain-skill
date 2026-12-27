#!/usr/bin/env python3
"""Narrator: Chatterbox-Turbo zero-shot clone (owner directive 2026-12-27: replaces Kokoro).
Run with the .venv-voice Python (chatterbox-tts >= 0.1.7). device='cpu', float32, 4 threads.
Reference clip: voices/turbo_ref.wav (clean 10-15 s cut of the owner's reference VO upload).

  narrate_turbo.py lines.json out.wav --length S      # lines.json: [[start_s, "text"], ...]
  narrate_turbo.py "One line." out.wav

Delivery spec built in:
  - line-by-line generation (short beats keep punchline energy)
  - pause schedule targeting --active-target of active speech (default 0.62): base silences
    between lines with extra micro-pauses around punchlines
  - per-line pace normalization to --wpm (rubberband tempo, formants preserved)
  - master to 48 kHz stereo 16-bit: light compression + gentle HF smoothing, RMS normalized
    to --rms-target (default -22 dBFS) with a --peak-ceiling (default -5 dBFS) limiter
Preflight: missing rubberband exits with the install line; a lines.json path auto-selects
timeline mode. QC after: analyze_voice.py + compare duration/active%/RMS/peak/F0 vs reference.

CPU dtype patches (applied by this file at import, idempotent, REQUIRED): Turbo's CPU path
loads float64 mel buffers (librosa loads refs as float64) and crashes with 'expected scalar
type Double' / float64-LSTM-input errors on torch >= 2.6. The patches cast the s3tokenizer
mel/stft/window path, the voice-encoder LSTM input, and the tts_turbo reference load to
float32. If chatterbox-tts is upgraded, re-run this tool once and let it re-patch.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile
os.environ.setdefault("TQDM_DISABLE", "1")


def _patch_dtypes():
    """Chatterbox-Turbo CPU path: checkpoints restore float64 mel buffers while the CPU
    pipeline runs float32 -> 'expected scalar type Double' / float64-LSTM-input crashes.
    Patch the installed files to cast to float32 (idempotent)."""
    try:
        import chatterbox, pathlib
        base = pathlib.Path(chatterbox.__file__).parent / 'models'
        fixes = [
            (base.parent / 'tts_turbo.py', [
                ("s3gen_ref_wav, _sr = librosa.load(wav_fpath, sr=S3GEN_SR)",
                 "s3gen_ref_wav, _sr = librosa.load(wav_fpath, sr=S3GEN_SR); s3gen_ref_wav = s3gen_ref_wav.astype('float32')"),
            ]),
            (base / 's3tokenizer' / 's3tokenizer.py', [
                ('self._mel_filters.to(self.device) @ magnitudes',
                 'self._mel_filters.to(self.device).float() @ magnitudes.float()'),
                ('audio = audio.to(self.device)\n        if padding > 0:',
                 'audio = audio.to(self.device).float()\n        if padding > 0:'),
                ('window=self.window.to(self.device),', 'window=self.window.to(self.device).float(),'),
            ]),
            (base / 'voice_encoder' / 'voice_encoder.py', [
                ('_, (hidden, _) = self.lstm(mels)', '_, (hidden, _) = self.lstm(mels.float())'),
            ]),
        ]
        for p, pairs in fixes:
            src = p.read_text(); orig_src = src
            for old, new in pairs:
                if old in src:
                    src = src.replace(old, new)
            if src != orig_src:
                p.write_text(src)
                print(f'  dtype-patched {p.name}', file=sys.stderr)
    except Exception as e:
        print(f'  note: dtype patch skipped ({e})', file=sys.stderr)


_patch_dtypes()
import numpy as np
import soundfile as sf
import torch
import librosa

TOOLS = os.path.dirname(os.path.abspath(__file__))
DEFAULT_REF = os.path.join(TOOLS, 'voices', 'turbo_ref.wav')
OUT_SR = 48000


def preflight(a):
    if os.path.isfile(a.text) and a.text.lower().endswith('.json') and not a.timeline:
        a.timeline = True
        print(f'  note: {a.text} looks like a lines file, using timeline mode', file=sys.stderr)
    if a.timeline and not os.path.isfile(a.text):
        sys.exit(f'lines file not found: {a.text}')
    if not os.path.exists(a.ref):
        sys.exit(f'no reference clip: {a.ref} (cut one with the recipe in voices/turbo_ref.txt)')
    rb = shutil.which('rubberband')
    if a.wpm and not rb:
        sys.exit('rubberband CLI not found - pace normalization would be silently skipped.\n'
                 'Install it first:  sudo apt-get install rubberband-cli   (or your OS equivalent).')
    print(f'  preflight ok: ref={os.path.basename(a.ref)} wpm={a.wpm or "-"} active={a.active_target} '
          f'exag={a.exaggeration} seed={a.seed}', file=sys.stderr)
    return rb


def trim(w, sr, top_db=35):
    w, _ = librosa.effects.trim(w, top_db=top_db)
    return w


def tempo(w, sr, factor, rb, label=''):
    if abs(factor - 1) < .01: return w
    with tempfile.TemporaryDirectory() as td:
        src, dst = os.path.join(td, 'in.wav'), os.path.join(td, 'out.wav')
        sf.write(src, w, sr)
        r = subprocess.run([rb, '-t', f'{factor:.4f}', src, dst], capture_output=True)
        if r.returncode:
            print(f'  warning: rubberband tempo failed on "{label[:40]}"', file=sys.stderr)
            return w
        y, sr2 = sf.read(dst, dtype='float32')
        if sr2 != sr:
            print(f'  warning: rubberband sr mismatch on "{label[:40]}", clip skipped', file=sys.stderr)
            return w
        return y


def is_punchy(text):
    t = text.strip()
    return t.endswith(('!', '?')) or len(t.split()) <= 3


def schedule_gaps(durs, texts, base, punch_bonus, cap, active_target):
    """Inter-line silences hitting the active-speech target, extra around punchlines."""
    n = len(durs) - 1
    speech = sum(durs)
    gaps = [base + (punch_bonus if is_punchy(texts[i]) else 0.0) for i in range(n)]
    if active_target > 0:
        want = speech * (1 - active_target) / active_target
        have = sum(gaps)
        if have > 0:
            gaps = [min(cap, g * want / have) for g in gaps]
    return gaps


def dbfs_rms(w):
    return 20 * np.log10(np.sqrt(np.mean(w ** 2)) + 1e-9)


def master(w, sr, rms_target, peak_ceiling, out):
    """Compress lightly, smooth HF, normalize RMS, limit peaks, write 48k stereo s16."""
    with tempfile.TemporaryDirectory() as td:
        src = os.path.join(td, 'in.wav')
        sf.write(src, w, sr)
        gain = rms_target - dbfs_rms(w)
        lim = 10 ** (peak_ceiling / 20)
        r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-af',
                            f'highpass=f=70,acompressor=threshold=0.5:ratio=2.5:attack=10:release=150,'
                            f'lowpass=f=10500,volume={gain:.2f}dB,'
                            f'alimiter=limit={lim:.4f}:level=disabled,aresample={OUT_SR}',
                            '-ac', '2', '-c:a', 'pcm_s16le', out], capture_output=True)
        if r.returncode:
            sys.exit('mastering ffmpeg failed: ' + r.stderr.decode()[-300:])
    y, sr2 = sf.read(out, dtype='float32')
    mono = y.mean(1)
    peak = 20 * np.log10(np.max(np.abs(y)) + 1e-9)
    print(f'  master: {len(y)/sr2:.2f}s  rms {dbfs_rms(mono):.1f}dB  peak {peak:.1f}dB  {sr2}Hz stereo', file=sys.stderr)
    return mono


def main():
    p = argparse.ArgumentParser()
    p.add_argument('text'); p.add_argument('out')
    p.add_argument('--timeline', action='store_true'); p.add_argument('--length', type=float)
    p.add_argument('--ref', default=DEFAULT_REF)
    p.add_argument('--wpm', type=float, default=335); p.add_argument('--tempo-min', type=float, default=.75)
    p.add_argument('--active-target', type=float, default=.62)
    p.add_argument('--gap', type=float, default=.5); p.add_argument('--punch-gap', type=float, default=.35)
    p.add_argument('--exaggeration', type=float, default=.8); p.add_argument('--temperature', type=float, default=.8)
    p.add_argument('--seed', type=int, default=7)
    p.add_argument('--rms-target', type=float, default=-22.0); p.add_argument('--peak-ceiling', type=float, default=-5.0)
    a = p.parse_args()
    rb = preflight(a)
    torch.set_num_threads(4)
    from chatterbox.tts_turbo import ChatterboxTurboTTS
    m = ChatterboxTurboTTS.from_pretrained(device='cpu')
    import torch.nn as nn
    for obj in list(vars(m).values()):  # turbo wrapper holds plain attrs; cast buffers to float32
        if isinstance(obj, nn.Module):
            for mod in obj.modules():
                if hasattr(mod, '_mel_filters') and isinstance(mod._mel_filters, torch.Tensor) and mod._mel_filters.dtype != torch.float32:
                    mod._mel_filters = mod._mel_filters.float()
                if hasattr(mod, 'window') and isinstance(getattr(mod, 'window', None), torch.Tensor) and mod.window.dtype != torch.float32:
                    mod.window = mod.window.float()
    sr = m.sr

    def say(text):
        torch.manual_seed(a.seed)
        w = m.generate(text, audio_prompt_path=a.ref, exaggeration=a.exaggeration,
                       temperature=a.temperature)[0].numpy().astype(np.float32)
        w = trim(w, sr)
        if a.wpm and rb:
            nw = len(text.split()); dw = len(w) / sr
            factor = min(1.35, max(a.tempo_min, (nw / dw * 60) / a.wpm))
            print(f'  pace: "{text[:30]}" {nw / dw * 60:.0f} wpm -> {a.wpm:.0f} (tempo x{factor:.2f})', file=sys.stderr)
            w = tempo(w, sr, factor, rb, text)
        return w

    if not a.timeline:
        sf.write(a.out, say(a.text), sr); return
    lines = json.load(open(a.text))
    texts = [t for _, t in lines]
    clips, durs = [], []
    for _, text in lines:
        w = say(text)
        clips.append(w)
        durs.append(len(w) / sr)
    gaps = schedule_gaps(durs, texts, a.gap, a.punch_gap, 1.0, a.active_target)
    placed, t = [], 0.0
    for w, text, g in zip(clips, texts, [0.0] + gaps):
        placed.append((t, w))
        print(f'{t:6.2f}s  {len(w)/sr:5.2f}s  {text}', flush=True)
        t += len(w) / sr + g
    end = placed[-1][0] + len(placed[-1][1]) / sr
    if a.length and end > a.length: sys.exit(f'narration ends at {end:.2f}s, past --length {a.length}s')
    mix = np.zeros(int((end + .3) * sr), np.float32)
    for s, w in placed: i = int(s * sr); mix[i:i + len(w)] += w
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    mono = master(mix, sr, a.rms_target, a.peak_ceiling, a.out)
    hop = int(.02 * OUT_SR)
    fr = np.array([np.sqrt(np.mean(mono[i*hop:(i+1)*hop]**2)) for i in range(len(mono)//hop)])
    active = float(np.mean(20*np.log10(fr + 1e-9) > -45))
    print(f'  active speech: {active*100:.0f}%  (target {a.active_target*100:.0f}%)', file=sys.stderr)

main()

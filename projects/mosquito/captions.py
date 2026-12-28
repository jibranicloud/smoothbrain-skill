#!/usr/bin/env python3
"""Karaoke captions burned to build/captions.ass — spec re-measured 2026-12-26/27 off the reference:
Poppins Black (fallback Inter Black), ALL CAPS, cap height 62 px (libass Fontsize 153/102), stroke
black ~12 px, shadow 4, no punctuation on screen, censored spelling (FUCKING -> F***ING, ASS -> A**),
chunks of 3-5 words switching at speech, karaoke \\k (white -> yellow #F9DC2D exactly when spoken),
per-row \\pos (single line y=1231, two lines y=1185/1278), per-chunk pop-in. No title/fact cards."""
import json, os, re, difflib
import librosa
from faster_whisper import WhisperModel

script = [w for _, line in json.load(open('lines.json')) for w in line.split()]
segs, _ = WhisperModel(os.environ.get('WHISPER_MODEL', 'small.en'), device='cpu', compute_type='int8').transcribe(
    librosa.load('build/voice.wav', sr=16000)[0], word_timestamps=True, beam_size=5)
heard = [w for s in segs for w in s.words]
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
hn, sn = [norm(w.word) for w in heard], [norm(w) for w in script]
words = [None] * len(script)
for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, sn, hn, autojunk=False).get_opcodes():
    if tag == 'equal':
        for k in range(i2 - i1): words[i1 + k] = (script[i1 + k], heard[j1 + k].start, heard[j1 + k].end)
    elif i2 > i1:
        a0 = heard[j1].start if j2 > j1 else (heard[j1 - 1].end if j1 else 0); a1 = heard[j2 - 1].end if j2 > j1 else a0 + .3
        print(f'  timing "{" ".join(script[i1:i2])}" from heard "{" ".join(w.word.strip() for w in heard[j1:j2])}"')
        for k in range(i2 - i1): words[i1 + k] = (script[i1 + k], a0 + (a1 - a0) * k / (i2 - i1), a0 + (a1 - a0) * (k + 1) / (i2 - i1))
assert all(words), 'unmatched script words in whisper alignment'

# chunk: 3-5 words, break at punctuation or a pause >= .35 s, forced at 5
chunks, cur = [], []
for i, w in enumerate(words):
    cur.append(w)
    gap = words[i + 1][1] - w[2] if i + 1 < len(words) else 9
    punct = re.search(r"[.,!?…]$", w[0])
    if (len(cur) >= 3 and (punct or gap > .35)) or len(cur) == 5:
        chunks.append(cur); cur = []
if cur: chunks.append(cur)

def onscreen(w):
    w = re.sub(r"[.,!?…]+$", "", w)
    for a, b in (("FUCKING", "F***ING"), ("FUCK", "F***"), ("ASS", "A**")):
        if w.upper() == a: return b
    return w.upper()

ts = lambda x: f"{int(x // 3600)}:{int(x % 3600 // 60):02d}:{x % 60:05.2f}"
cs = lambda x: max(1, round(x * 100))
FONT = 'Poppins Black' if os.path.exists('../../fonts/Poppins-Black.ttf') else 'Inter Black'
FS = 153 if FONT == 'Poppins Black' else 102
out = ["[Script Info]", "ScriptType: v4.00+", "PlayResX: 1080", "PlayResY: 1920", "",
       "[V4+ Styles]", "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
       f"Style: Cap,{FONT},{FS},&H002DDCF9&,&H00FFFFFF&,&H00000000&,&H64000000,0,0,0,0,100,100,0,0,1,12,4,5,60,60,0,1", "",
       "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
POP = r"{\fscx116\fscy116\t(0,90,\fscx100\fscy100)}"

def karaoke_syms(ws, t0):
    # [(delay_s, text)] flips white -> yellow exactly when each word is spoken
    return [((ws[0][1] - t0) if i == 0 else (ws[i][1] - ws[i - 1][2]), onscreen(w)) for i, (w, _, _) in enumerate(ws)]

def row(start, end, y, syms, offset_cs=0):
    txt = ''.join(f'{{\\k{cs(o)}}}' + t + ' ' for o, t in syms).rstrip()
    out.append(f"Dialogue: 0,{ts(start)},{ts(end)},Cap,,0,0,0,,{{\\pos(540,{y})}}{POP}{txt}")

for ci, ch in enumerate(chunks):
    t0 = ch[0][1]
    t_end = min(ch[-1][2] + 1.0, chunks[ci + 1][0][1] if ci + 1 < len(chunks) else ch[-1][2] + 1.0)
    text = ''.join(onscreen(w) for w, _, _ in ch)
    if len(text) <= 16:
        row(t0, t_end, 1231, karaoke_syms(ch, t0))
    else:
        gaps = [ch[i + 1][1] - ch[i][2] for i in range(len(ch) - 1)]
        cut = (gaps.index(max(gaps)) + 1 if len(ch) >= 4 and max(gaps) > .12 else len(ch) // 2)
        if cut < 2 or cut > len(ch) - 2: cut = max(2, min(len(ch) - 2, len(ch) // 2))
        r1, r2 = ch[:cut], ch[cut:]
        if not r2: r1, r2, cut = ch[:-1], ch[-1:], len(ch) - 1
        row(t0, t_end, 1185, karaoke_syms(r1, t0))
        row(t0, t_end, 1278, karaoke_syms(r2, t0))
open('build/captions.ass', 'w').write('\n'.join(out) + '\n')
print(len(chunks), 'caption chunks,', FONT, FS)

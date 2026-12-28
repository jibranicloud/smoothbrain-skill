#!/usr/bin/env python3
"""Re-block scene.js SHOTS to the fresh narration times.
Reads the FINAL narration line times from build/narration.log (narrate_turbo stdout lines
'<start>s  <dur>s  text'), maps every old shot anchor through the old->new line-span
piecewise-linear map, rewrites the [a, 'stage', act] anchors in scene.js, updates DUR and the
// lineN comments, and rewrites absolute 't - X' refs whose X is an old shot anchor.
Writes build/cuts.json (new shot starts) and build/lines_final.json (new line spans)."""
import json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
src = open(f'{HERE}/scene.js').read()

# old line spans from the scene.js comments
spans = []
for m in re.finditer(r"// line(\d+) ([0-9.]+)-([0-9.]+)", src):
    spans.append((int(m.group(1)), float(m.group(2)), float(m.group(3))))
spans.sort()

# new narration times
nlines = []
for ln in open(f'{HERE}/build/narration.log'):
    m = re.match(r"^\s*(\d+\.\d\d)s\s+(\d+\.\d\d)s\s+(\S.*)$", ln)
    if m: nlines.append((float(m.group(1)), float(m.group(1)) + float(m.group(2))))
assert len(nlines) == len(spans), f'{len(nlines)} new lines vs {len(spans)} old line comments'

old = []; new = []
for i, (no, oa, ob) in enumerate(sorted(spans)):
    na, nb = nlines[i]
    old += [oa, ob]; new += [na, nb]

def mp(x):
    if x <= old[0]: return 0.0 if x == 0.0 else new[0] + (x - old[0])
    for i in range(len(old) - 1):
        if old[i] <= x <= old[i + 1]:
            f = (x - old[i]) / (old[i + 1] - old[i]) if old[i + 1] > old[i] else 0
            return new[i] + f * (new[i + 1] - new[i])
    return new[-1] + (x - old[-1])

# shot anchors
anchor_re = re.compile(r"^(\s*)\[([0-9.]+), '([a-z]+)', ")
lines_out = []
anchors_old = []
prev_new = -9.0
for ln in src.split('\n'):
    m = anchor_re.match(ln)
    if m:
        a = float(m.group(2)); anchors_old.append(a)
        na = round(mp(a), 2)
        na = max(na, round(prev_new + .6, 2)) if prev_new > -9 else 0.0
        prev_new = na
        ln = f"{m.group(1)}[{na:.2f}, '{m.group(3)}', (u, t) => {{"
    lines_out.append(ln)
out = '\n'.join(lines_out)

# absolute t - X refs
def sub_tminus(m):
    x = float(m.group(1))
    if any(abs(x - a) < 1e-6 for a in anchors_old):
        nx = round(mp(x), 2)
        return f"t - {nx:.2f}"
    return m.group(0)
out = re.sub(r"t - ([0-9.]+)", sub_tminus, out)

# line comments: update the a-b numbers
def sub_comment(m):
    i = int(m.group(1)) - 1
    na, nb = nlines[i]
    return f"// line{m.group(1)} {na:.2f}-{nb:.2f}"
out = re.sub(r"// line(\d+) ([0-9.]+)-([0-9.]+)", sub_comment, out)

# DUR + LAST_END
end_v = nlines[-1][1]
DUR = round(end_v + 1.1, 2)
out = re.sub(r"const DUR = [0-9.]+;", f"const DUR = {DUR};", out)
out = re.sub(r"const LAST_END = [0-9.]+;", f"const LAST_END = {DUR - 0.05:.2f};", out)
out = out.replace("Beat times come from build/voice.wav (narrate_kokoro --gap 0.10 --wpm 335 --f0-target 131, lines.json).",
                  "Beat times come from build/voice_turbo.wav (narrate_turbo --wpm 335, re-timed by retime.py).")
open(f'{HERE}/scene.js', 'w').write(out)

# verify monotonic + >= 0.6 s apart
anchors_new = [float(m.group(2)) for m in (anchor_re.match(x) for x in out.split('\n')) if m]
bad = [i for i in range(1, len(anchors_new)) if anchors_new[i] - anchors_new[i - 1] < .6]
if bad: print('WARNING short shots at', [i for i in bad], file=sys.stderr)
cuts = [round(a, 2) for a in anchors_new]
json.dump(cuts, open(f'{HERE}/build/cuts.json', 'w'))
json.dump([[nlines[i][0], nlines[i][1]] for i in range(len(nlines))], open(f'{HERE}/build/lines_final.json', 'w'))
print(f'{len(cuts)} shots; voice ends {end_v:.2f}s; DUR {DUR}s')
print('anchors:', cuts)

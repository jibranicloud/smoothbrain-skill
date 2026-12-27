---
name: lowpoly-whatif-short
description: Make a 9:16 low-poly street-skit YouTube Short in the exact style of the reference video (fast-paced second-person comedy: a low-poly guy, a tiny mishap, an escalating absurd misunderstanding, karaoke captions, comedy underscore). Use when the user asks for a short, a skit video, or a video "like the spiderweb one".
---

# Low-poly street skit

The style target is the narrator's reference video, re-uploaded 2026-12-25 and byte-identical to the
first upload: `~/.capy/files/file_01MANJSDSZM0Z07M0DBPMDMTGB/download.mp4`
(md5 `c85f280654a2f41b017bbfaf91cfe42e`, 43.627 s). Read the stills in `reference/` before building
any scene; they are ground truth for look, framing and colour. (`examples/volcano_short_9x16.mp4`
is a git-lfs pointer stub on this machine — don't rely on it.) The reference's measured numbers now
live inline in this file (Format, Voice); the separate `reference/spec.md` and `reference/stills/`
layout were lost in the 2026-12-26 device reset — don't look for them. The narrator's VO itself was
re-uploaded 2026-12-26 ("Why do boomerangs come back #shorts.mp3", 48.8 s) and is the cloning
reference for the voice: `tools/voices/refvo_ref.wav`. The template (`template/short/`)
implements the style; a new video re-blocks the shot list and swaps the script, not the style.

The first project built after the 2026-12-25 re-measurement (`projects/gps_smoothbrain/`) hit the
pace and caption spec but missed the reference on FOUR axes — do not repeat these:
1. **Voice** used the Kokoro fallback pitched to a wrong 198 Hz target (reference voice ≈ 176 Hz in
   the mix; 198 read bright and robotic — now fixed to --f0-target 176).
2. **Mix** landed at -17 LUFS; the reference is -14.3 LUFS with the voice ~2 dB hotter in the mix.
3. **Sets** were sparse and several car-interior shots were dominated by near-camera dark geometry
   (unreadable black blobs). The reference is dense, bright and always readable.
4. One 50 ms hole between two shots (shot `b` 27.28, next `a` 27.33) — shot `b` must equal next `a`.

## Format (measured, see reference/spec.md)
- 1080x1920, **30 fps** (`const FPS = 30` in scene.js; the reference measures 60 fps but 30 reads near-identical for this style and halves render time), H.264 High @L4.2, ~19 Mb/s, yuv420p, bt709; AAC LC 48 kHz stereo ~253 kb/s.
- Length is whatever the script needs — there is NO duration target (the reference happens to be 43.63 s; ~220 words at ~310 wpm lands in that neighbourhood). Integrated loudness **-14.3 LUFS**, true peak ≈ -2 dBFS, LRA ≈ 2.3.
- The last ~1.1 s is a quiet hold on the final shot after the punchline (music/voice stop ~1.1 s early).
- Reference: 43 cuts in 43.6 s, shot length **0.68-1.60 s, median 0.97 s** (~1 cut/s). This pace is non-negotiable,
  and no shot may be shorter than ~0.6 s: shot `b` values must equal the next shot's `a` exactly.

## Story formula (the reference's spine)
Second person ("You walk through a spider web..."), one tiny mishap escalating into an absurd
national misunderstanding, told deadpan-fast. **~200-230 words** at **~310-330 wpm effective**
(measured across the speech span on two reference shorts; the narrator tools speed the take with
`--wpm 335`). Spoken swears stay
spoken; on screen they are censored (FUCKING -> F***ING, ASS -> A**). A few one-line quips come
from side characters. **The first word lands at 0.00 s** — no lead-in. Keep the 8-beat skeleton in
`template/short/script_final.md` (mishap -> witnesses -> first consequence -> the lie spreads ->
investigation -> it escapes -> main event -> twist), and escalate the SET SCALE every beat
(street -> shop interior -> crowd -> police -> jail -> night-city aerial -> rooftop + live-TV ->
finale in the reference): each act should land somewhere visually bigger than the last.

## Voice
- **The default narrator is Chatterbox-Turbo** (`tools/narrate_turbo.py`, owner directive
  2026-12-27, replacing Kokoro). Narrate:
  `$VV ../../tools/narrate_turbo.py lines.json build/voice_turbo.wav` (`$VV` = repo-root
  `.venv-voice/bin/python`, chatterbox-tts ≥ 0.1.7, CPU, float32, 4 threads). The tool builds
  the owner's delivery spec in: line-by-line generation from `voices/turbo_ref.wav` (a clean
  10-15 s cut of the reference VO upload, see its .txt for the measured recipe), a pause
  schedule targeting ~62% active speech with micro-pauses around punchlines, per-line pace
  normalization (`--wpm 335`, rubberband tempo), and mastering to 48 kHz stereo 16-bit
  (light compression + 10.5 kHz HF smoothing, ≈ -22 dBFS RMS, -5 dBFS peak ceiling).
  Turbo ignores `exaggeration`/`cfg` (they're no-ops on this model) — expressiveness comes
  from the reference clip and the script's punctuation.
- **CPU dtype patches are applied by the tool at import time and are required**: Turbo's CPU
  path loads float64 mel buffers (librosa loads refs as float64) and crashes with
  'expected scalar type Double' / float64-LSTM errors on torch ≥ 2.6. The tool patches the
  installed s3tokenizer.py, voice_encoder.py and tts_turbo.py in place (idempotent) — if
  chatterbox-tts is upgraded, re-run the tool once and let it re-patch.
- **Voice delivery spec (measured on the reference VO uploads, `tools/analyze_voice.py`):**
  the style-target spiderweb VO measures **260 wpm effective / 334 articulation**, pauses
  median 0 ms with beats capped ~420 ms, **F0 median ~131 Hz** (p10-p90 62-239), total pitch
  span ~23.5 st, **median per-word pitch swing ~11.7 st**, speech crest ~17 dB, RMS -22 dB,
  peak -5.1 dB, active speech 69%. The owner's delivery spec for takes cites ~160 Hz median
  with wide variation and 60-65% active speech — the Turbo take measures 171 Hz median,
  10.9 st swing, 57% active, and scored 0.95 on speaker-identity vs the reference (highest
  of any engine tested: Kokoro fenrir 0.83, original Chatterbox 0.87, XTTS-v2 0.91).
- **QC loop (no matter what):** after narrating, run
  `$PY ../../tools/analyze_voice.py build/voice.wav` and check duration, active speech %,
  RMS/peak dBFS, F0 median and spread against the reference and the spec above; adjust
  pause lengths (`--active-target`) or the reference cut if pacing reads rushed or flat.
- **Kokoro fallback** (`tools/narrate_kokoro.py`, voice `am_fenrir`, `--gap 0.10 --wpm 335
  --f0-target 131 --voice am_fenrir`): the fast path (~1-2 min vs ~10 for Turbo). Measured
  ceiling: per-word punch ~6-7 st vs the reference's ~11.7; register 131 Hz pinned.
  am_fenrir was the best of all nine Kokoro male voices scored against the reference
  (0.83 identity with the pin; the old am_liam default scored 0.66 — do not go back).
- **Experimental clone engines — failed the owner's ear (2026-12-26), keep for explicit
  request only:** `tools/narrate_clone.py` (original Chatterbox) and `tools/narrate_xtts.py`
  (XTTS-v2; needs the pinned py3.12/torch2.8 env in its docstring and a smoke-test line
  first). Both scored high on speaker-identity embeddings yet were rejected twice as
  "sounds nothing like the reference" — embeddings do not capture what the ear does.
- The narrator tools print FINAL (fast-timeline) line times; those drive scene.js.

## Picture
- Flat-shaded low-poly, bright saturated daylight; night = deep blue sky + WARM lit windows,
  streetlights, moon — night scenes stay bright and colorful, never near-black.
- **Backgrounds are DENSE**: stocked shelves (8-12 product rows), striped awnings, sign boards,
  crowds of 12-20 varied bystanders, layered skylines, rooftop props. If a frame reads as
  "subject + empty flat color", add props until it reads as a place.
- **No near-camera dark geometry filling the frame** as an unreadable silhouette (car roofs/pillars
  hugging the lens): keep occluders < ~15% of frame, hero and gag prop fully readable every shot.
- Reusable **hero character** (see `scene.js guy()`): faceted tan head, black rectangle eyes with
  thick angry brows, small mouth (shouts scale up), brown hair with a top bun, blue tee, navy
  pants, white shoes. Variants recolour cloth/hair or add cap/helmet/vest/dress/mustache/glasses.
- **Recurring gag prop** tied to the mishap (demo: a googly-eyed spider riding the hero's head).
- **Physical comedy**: at least a third of shots carry dynamic poses (arm raised mid-run, kick,
  prone, punch, reach, yell) — standing/driving talking-heads read as a different show.
- Face **ECUs at punchlines** fill the frame with extreme brow/mouth emotion (fov ~30-40).
- Camera grammar: full-body wides for action (mix in low-angle wides for swagger moments),
  extreme close-ups on the face at punchlines, behind-the-shoulder walk shots, dolly/punch-in moves
  inside a shot, small handheld drift, a shake decaying over ~0.5 s on impact shots.
- Sets are independent mini-stages (one visible per shot); the template ships street/storefronts,
  crowd, porch, courtroom, living-room raid, jail cell, night SWAT lineup, night city with live-TV
  billboard + protest crowd, rooftop ledge, supermarket as `stage()` builders — reuse, restage,
  escalate, or add one when the story needs it.

## Scene pitfalls (measured on the freezer short, 2026-12-27 — reread before writing scene.js)
- `cam()` must accept BOTH call shapes: `cam([x,y,z],[lx,ly,lz],fov,u,drift)` and the flat
  `cam(px,py,pz,lx,ly,lz,fov,u,drift)`. A flat-only signature silently NaNs every array-form
  call and the whole video renders black.
- Face features must sit ON the head surface (head is an icosahedron r=.30, scaled y 1.15):
  eyes y .015, brows y .125, mouth y -.145, nose y -.03, all at z .27-.30 — feature boxes at
  z .50 float 0.2 in front of the face and read as broken at ECU.
- Hair must end ABOVE the brows: hairTop icosahedron r .31, scale (1.05,.55,.98) at y .34,
  z -.04 (bun y .56). A low/big hair sphere covers the brows and reads as a helmet.
- Brow HELPER rest heights must match the face layout (browSad/browHigh/browFurrow move brows
  back to hardcoded y values — re-derive them whenever face geometry changes).
- Camera distance is measured TO THE SUBJECT (the hero, from `place()` in the act), not to the
  look target — a look target behind the hero puts the camera in his chest. Framing bands that
  matched the reference stills: full body fh ~= 2.4-3.2 (hero ~70-85% of frame height),
  waist-up fh ~= 1.5, ECU `camFaceECU` distance 2.6 (face + hair ~65-75% of frame). Head+hair
  assembly is ~1.0 m tall, not the 0.69 m head sphere.
- Never place a rig on the line between the camera and its look target, and never put mom's
  entrance position behind the camera plane of the shot that needs her.
- Set props oversized is fine, but check every prop-facing shot with a still: doors that swing
  open can cross the sightline (freezer door vs the ECU), closed microwave doors hide the
  phone (keep mwDoorOpen=1 while the phone spins inside).

## Captions (burned, ASS) — verified identical to the reference
- Font **Poppins Black** (`fonts/Poppins-Black.ttf`, OFL in the repo). Fallback Inter Black if missing.
- ALL CAPS, **cap height 62 px** (libass Fontsize 153 for Poppins / 102 for Inter — libass sizes by
  ascent+descent), stroke black ~12 px, shadow 4, no punctuation on screen, censored spelling.
- Full transcript in **chunks of 3-5 words**, shown at once, switching every ~1-2.5 s at speech.
  One line when it fits ~16 chars, else two lines split at the biggest pause (fallback: balanced).
- **Karaoke highlight**: words flip white -> yellow exactly when spoken — ASS `\k` tags, Primary
  yellow `&H002DDCF9&` (#F9DC2D), Secondary white. Block centred at x=540: single line y=1231,
  two lines y=1185/1278 (per-row `\pos` events — libass line spacing is wrong for this look).
- Per-chunk pop-in: `\fscx116\fscy116\t(0,90,\fscx100\fscy100)`.
- Words are separated by SPACES on screen (build the text as `\k<cs>WORD ` per syllable —
  concatenating syllables without spaces renders "YOU'RENOWHERE").
- `\k` delays are CENTISECONDS from the row's event start; convert once. Row 2's first word
  carries the delay from the chunk start (its event shares row 1's start time). Two-word rows
  after a gap-split read as a typo — balance 4-5-word chunks 2/3, not 1/4.
- NO title card, NO fact cards, NO watermark (the reference has a tiny channel mark; ours ships clean).

## Sound
- **Continuous comedy-tension underscore** (bass-forward, bouncy ~124 BPM) from 0 to ~1.1 s before
  the end, then stops for the quiet tail. Built procedurally in `sound.py`. Balance: the bed sits
  **≈ 7 dB under the voice** in the 300-3400 Hz band (measured gaps-vs-speech) — if the bed is
  louder it muddies the pauses; if much quieter the video feels naked.
- **A whoosh on every cut** (paste `CUTS` from scene.js) + gag SFX at story beats: thud, crash,
  zap, boing, punches, pop, big whoosh, crowd murmur under witness scenes, siren blip when cops appear.
- SFX duck under the voice (sidechain in encode.py). Mix to **-14 LUFS / TP -2.0 / LRA 3** —
  template encode.py already does this (voice volume 2.4). YouTube normalizes to -14; matching the
  reference exactly means sitting there, not at a "safe" -17.

## Workflow
Paths are relative to the new project folder `projects/<name>/`; `PY=../../.venv/bin/python`
(Windows: `..\..\.venv\Scripts\python.exe`).
0. `python kit.py doctor` from the repo root; run `python kit.py setup` if anything is missing.
   (The narrator-voice venv is optional — `setup --voice` adds Chatterbox for the cloned
   reference voice; a 4-core CPU box handles a full take in minutes, never required on a Pi.)
1. `python kit.py new short <name>` (from the repo root).
1.5. **Verify the base renders BEFORE building anything on it** (30 s, saved an hour on the
   freezer short 2026-12-27): when starting from any inherited or copied project, run
   `$PY render.py stills 1 10` and READ the stills — they must not be black, and
   `window.debug().nan` must be false. A broken base (unverified sibling work, stale camera
   code) fails here in seconds, not after an hour of scene work.

2. **Script** -> `script_final.md` and `lines.json` (`[[start_s, "line"], ...]`; first line starts
   ~0.3, the rest 0 = right after the previous; **~220 words**, 8-10 s beats, hook first, 3-6 quips).
   Follow the 8-beat escalation skeleton; every line must land a joke.
3. **Narrate**: `$VV ../../tools/narrate_turbo.py lines.json build/voice_turbo.wav --gap 0.40
   --punch-gap 0.28 --active-target 0` (PINNED 2026-12-27 on the freezer short: the default
   0.62 active-target produced 2x the reference's beat gaps and a flat first take that had to
   be redone — with these flags a ~230-word script lands at ~55 s, gaps <=420 ms, effective
   ~253 wpm. Keep them unless a take measurably misses the fingerprint. ~10 min on a 4-core
   CPU; fast fallback `$PY ../../tools/narrate_kokoro.py lines.json build/voice.wav --gap 0.10
   --wpm 335 --f0-target 131 --voice am_fenrir`). Then fingerprint
   it: `$PY ../../tools/analyze_voice.py build/voice_turbo.wav` and check it against the Voice
   delivery spec above BEFORE building scenes — the printed line start/length times are the
   beat times for everything downstream.
4. **Scene**: edit `scene.js` — write the SHOTS list from those times (a cut every 0.7-1.6 s, one
   `act` per shot, reuse the stage builders; add a stage only if the story needs one), update `DUR`
   at the top, and copy the `CUTS` list into `sound.py`. Verify `b` of every shot equals the next
   `a` exactly. Keep the `window.ready`/`window.render(t)` API. When reusing an existing scene's
   SHOTS with fresh narration times, use `tools/retime.py` (piecewise-linear map of shot anchors
   through the old->new line spans; also rewrites `t - X` refs, DUR, and the `// lineN` comments,
   and writes `build/cuts.json` + `build/lines_final.json` for sound.py). It needs the narrator's
   stdout saved as `build/narration.log`.
5. **Stills**: `$PY render.py stills 0.5 2 4 6 ...` at every shot midpoint -> read the PNGs in
   `stills/` -> fix (framing, density, dark blobs, unreadable action, wrong palette, missing face
   emotion) -> repeat. (`window.state()` in the page prints the active shot, camera and hero
   transform when debugging.)
5.5. **Smoke test the pipeline (2 min, mandatory)**: `$PY render.py frames build/smoke.mp4 0 30
   --jobs 2` must produce a 1 s video that spans a chunk boundary and the `--jobs` child-process
   path, then delete it. This catches renderer/merge breakage before a 20-minute full render —
   on 2026-12-27 two full passes were lost to (a) Playwright's sync API being non-thread-safe
   (jobs MUST be subprocesses, never threads) and (b) ffmpeg concat lists resolving paths
   relative to the LIST file, not the project (list entries must be bare filenames).
6. **Frames**: `$PY render.py frames build/video_silent.mp4 [f0 n] [--jobs N] [--fps F] [--dur D]`
   (FPS/DUR default to `const FPS = 30`/`const DUR` in scene.js; `--jobs N` splits [f0, n) across one
   Chromium + one ffmpeg pipe per worker and stream-copy joins the parts in build/.parts). Frames
   are captured with a raw CDP Page.captureScreenshot call — measured ~2.8x cheaper per frame than
   the old Playwright page.screenshot() path (0.98 vs 2.72 s/frame, 4-CPU box, 2026-12-26). At 30 fps a ~45 s short is ~1,350 frames (~25 min on a 4-core box). One
   browser already saturates a CPU-quota-capped machine (~4 core-s/frame), so extra workers add
   little there (4 workers: 1.18 vs 1.02 frames/s; per-worker core pinning measured WORSE, don't
   bother); --jobs pays off only on machines with more real cores. Expect ~1-3 s/frame per 4 CPUs
   (4 workers measured 1,692 frames in ~29 min on the freezer short); render shot ranges and
   splice with ffmpeg when iterating. The renderer recycles the Chromium page every 240 frames
   with one auto-retry per chunk — SwiftShader/WebGL state grows until the tab dies (~300 frames
   without recycling; a full pass crashed 2/3 through on 2026-12-27 before this fix).
7. **SFX**: check the `CUTS` + `BEATS` dicts in `sound.py` match the story -> `$PY sound.py 43.6`
   -> `build/sfx.wav`.
8. **Captions**: `$PY captions.py` (reads build/voice.wav + lines.json, writes build/captions.ass).
   Set `WHISPER_MODEL=base.en` if small.en is too slow on this machine. (If transcribe crashes with
   a PyAV `metadata_errors` TypeError, decode the wav with soundfile and pass the numpy array —
   captions.py already does this.)
9. **Encode**: `$PY encode.py <DUR>` -> `short_9x16.mp4` (30 fps, ~19 Mb/s, -14 LUFS).
10. **QC against the reference** — pull 8-10 frames and compare against `reference/stills/`
    (framing, density, palette, captions); then run the measured check:
    `ffmpeg -i short_9x16.mp4 -af ebur128=framelog=quiet -f null -` → I ≈ **-14.3 ± 0.5 LUFS**, LRA ≈ 2-3;
    cut count ≈ number of SHOTS with no shot < 0.6 s; last ~1.1 s nearly silent; captions match the
    audio word-for-word. For the voice, run
    `$PY ../../tools/analyze_voice.py short_9x16.mp4` and check the fingerprint against the
    Voice delivery spec (300-340 wpm effective, swing ≥ 8 st, F0 median 150-175 Hz, max gap
    ~400 ms). Fix whichever target is missed before shipping.
11. **Post copy** -> `post_copy.md`: 5 title options, a 2-3 line description, 10-12 hashtags.

## Verification shortcuts used when this skill was rewritten
- Burning `build/captions.ass` over the reference video (fontsdir pointed at a folder with
  Poppins-Black.ttf) must overlay the original captions almost exactly.
- `ffprobe` on `short_9x16.mp4` must read: h264 High / L4.2, 30 fps, ~18-19 Mb/s, bt709, aac ~253k.
- 2026-12-25 re-measurement (projects/gps_smoothbrain vs the reference): pace matched (310 vs 314
  wpm, identical pause profile, ~220 words both) — the misses were voice character, mix level,
  set density and the two structural nits listed at the top. Those four are what the sections above
  now pin down with numbers.

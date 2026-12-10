# Motion pieces (EffectCraft)

Every file in `public/motion/` is authored and rendered by EffectCraft 0.26.0 (`effectcraft-cli`, headless,
CPU) from the generators in this folder. Nothing is hand-edited after export.

## Rebuild

From `E:\Ai\ainxt-research\omniflow-deck` in Git Bash:

```sh
export TEMP='E:\Ai\ainxt-research\omniflow-deck\.tmp' TMP='E:\Ai\ainxt-research\omniflow-deck\.tmp'
node art/motion/build.mjs              # all nine pieces, about 6 min (VP9 alpha encoding is the cost)
node art/motion/build.mjs m03 m06      # only these; manifest entries of the others are kept
node art/motion/verify/verify.mjs      # look: frames, contact sheets, lottie-web and Chrome checks
```

Do not run two `build.mjs` at once: the manifest is read at the start and written at the end.

## How it works

- `lib/tokens.mjs`: the identity colours (nothing else is used), Plus Jakarta Sans weights, type sizes,
  easing curves (`out` = cubic-bezier(0.22, 1, 0.36, 1)), move lengths, fps 30.
- `lib/piece.mjs`: `Piece` turns frame-based authoring (text, shapes, paths, keys with cubic-bezier ease,
  eased "clock" nulls read by expressions, markers) into an EffectCraft steps list. Ease is written with
  `keys.setEase` so the engine and the Lottie export carry the exact curve.
- `lib/parts.mjs`: qualifier pill (sized to its text in the engine), clear and building badges, pending mark.
- `lib/ec.mjs`: runs the CLI with temp, settings and fonts inside the deck folder
  (`EFFECTCRAFT_FONT_DIRS` = `tools/effectcraft-work/fonts`, the variable Plus Jakarta Sans TTF).
  `run()` gives every other tool a plain environment (see the warning below).
- `pieces/mNN-*.mjs`: one generator per piece. Each returns a `Piece` with its steps, named moments and the
  exact words visible on its last frame.
- `build.mjs`: generator -> `build/<id>.steps.json` -> `effectcraft-cli run --empty --save-as build/<id>.ecproj`
  -> export:
  - Lottie pieces: `file.exportLottie` with `textAsShapes: true` (text becomes outlines, so no font is
    needed in the player), then `lib/patch-lottie-fonts.mjs` -> `public/motion/<id>.json`.
  - WebM pieces: `render --format webm --channels rgba` (VP9 with alpha) -> `public/motion/<id>.webm`;
    `render-frame --frame <last> --transparent` -> `public/motion/<id>.png` (the poster, RGBA).
  - writes `public/motion/manifest.json`.
- `verify/verify.mjs` + `verify/player.html` + `verify/sheet.py`: renders EffectCraft frames, plays every
  Lottie in lottie-web 5.12.2 (SVG renderer, deck woff2 loaded) and every WebM in headless Chrome over a
  magenta page, decodes the WebM with ffmpeg (libvpx-vp9, alpha kept), and writes contact sheets and pixel
  checks to `build/verify/`.

## Pieces

| File | Kind | Size | Frames | Moments (frame where the state is settled) |
|---|---|---|---|---|
| `m01-wordmark.json` | Lottie | 720 x 200 | 48 | mark 18, settled 26 |
| `m02-journey-rail.json` | Lottie | 1680 x 120 | 192 | start 0, route 30, station-1 60 ... station-5 180 |
| `m03-entrance-forecast.webm` + `.png` | VP9 alpha | 720 x 520 | 120 | counted 36, projected 70, settled 86 |
| `m04-sign.webm` + `.png` | VP9 alpha | 720 x 520 | 90 | headline 19, settled 53 |
| `m05-fitting-display.webm` + `.png` | VP9 alpha | 720 x 520 | 90 | available 32, settled 58 |
| `m06-walkway-bars.webm` + `.png` | VP9 alpha | 720 x 520 | 120 | reorganised 23, settled 80 |
| `m07-task-steps.json` | Lottie | 600 x 120 | 102 | start 0, sent 30, accepted 60, ready 90 |
| `m08-loop-pulse.json` | Lottie | 900 x 900 | 150 | node-2 49, node-3 61, node-4 71, node-5 83, node-1 = lap 132 (loopable) |
| `m09-rm96.webm` + `.png` | VP9 alpha | 720 x 520 | 120 | total 58, settled 82 |

The manifest has the exact numbers, and `lastFrameWords` for each piece.

## Notes for the deck

- Lottie: `lottie.loadAnimation({ renderer: 'svg', loop: false, autoplay: false, animationData })`. Text is
  outlined, so the canvas renderer would also work, but SVG is what was checked.
- Segments (m02, m07): play `anim.playSegments([moments[prev], moments[next]], true)`; every segment end is
  a settled frame (the motion finishes at least 6 frames before it). Step 0 of slide 2 is `route`; step 6
  stays on `station-5`.
- m02 stops are the centres of five equal columns over the 1680 px width: x = 168, 504, 840, 1176, 1512,
  line at y = 60. Lay the five station columns out the same way.
- m08 carries only the pulse and the node pings. The ring and nodes are `public/art/loop.svg`; the pulse
  assumes ring centre (450, 450), radius 360 in a 900 box, node-1 at 12 o'clock and the others every 72
  degrees clockwise. Loop it with `loop: true`: frame 0 and the last frame are the same picture.
- WebM: `<video muted playsinline preload="auto">`, no `loop`, so it holds the last frame; the PNG is the
  poster and the still-mode / reduced-motion picture. VP9 alpha is a Chromium feature.
- Each piece has no background of its own: it sits in a white card (checked over white and over paper).

## Warning

Do not pass EffectCraft's redirected `LOCALAPPDATA` to `python`: the Windows launcher then finds no runtime
and silently installs one (it happened once on 2026-12-09 and was undone; see docs/progress/motion.md).

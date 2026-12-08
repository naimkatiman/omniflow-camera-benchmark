# Progress: sites wave 1, trial builder

Brief: `cook/briefs/sites1.md`. Shell contract: `cook/briefs/sites-shell-contract.md`. Status: in progress, 2026-12-08.

## Needs from the lead
- New files in `live/site/` beside the two I own: `trial.css` (page stylesheet), `scene.js` (the bench), `qr.js` (QR encoder for the sender link), `charts.js` (the two strips). `live.js` is now an ES module that imports them. No dependency, no build step.
- Shell gap, built in `trial.css` in the same language: a tooltip that opens above and start-aligned (`data-tip-pos="start"`) for controls at the left edge. Worth moving into `omniflow.css`.
- The QR code shows the private sender link on the supervisor's screen as soon as a session exists (it folds away when the first sample arrives, and the toggle hides it at any time). The old page kept the links behind a disclosure. Say so if it should start hidden.

## Done
- Structure and shell: `index.html` rewritten on the shell classes; own `<style>` block gone; policy is `style-src 'self'` (no `unsafe-inline`, no `style=""`).
- Centrepiece: `scene.js`, an orthographic SVG bench (phone, relay mast, supervisor screen on the twin's white base) with drag and arrow-key orbit. Dashed and hatched means not observed, solid means measured; one pulse per real sample.
- Every state wired and walked with two Playwright contexts: idle, pairing, sender ready, sending, receiving, alert, decided, complete, clear, exported, copied, stale, offline, session unavailable, invalid link, sender unavailable.
- QR encoder checked against zxing-cpp: 40 codes across versions 1 to 25 decode to their source text.
- Timing check: the new page adds no delay to the round trip it reports (page minus browser network timing: median 1.8 ms new, 2.0 ms old, 48 samples each).

## How to continue
- Preview: `wrangler dev --port 5316 --ip 127.0.0.1 --persist-to E:/Ai/ainxt-research/omniflow/.tmp/scratch/sites/trial/wrangler-state` in `live/` (set `TEMP`, `TMP` first). It leaves a `workerd.exe` on the port after it is stopped.
- Full walk: `node .tmp/scratch/sites/trial/flow.mjs <outDir> desktop|phone` from the twin repo (supervisor at that size, sender at the other). Prints word counts per state, the decision, both CSV row counts, and any console error or failed request.
- QR check: `node .tmp/scratch/sites/trial/qr-matrix.mjs && python -I .tmp/scratch/sites/trial/qr-decode.py` (decoder lives in `.tmp/scratch/sites/trial/pytools`, scratch only).
- Timing check: `node .tmp/scratch/sites/trial/ab-timing.mjs` needs the committed page served on 5317 from `.tmp/scratch/sites/trial/before-app`.

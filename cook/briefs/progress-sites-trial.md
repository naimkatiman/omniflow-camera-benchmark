# Progress: sites wave 1, trial builder

Brief: `cook/briefs/sites1.md`. Shell contract: `cook/briefs/sites-shell-contract.md`. Status: done, 2026-12-08. Nothing committed, nothing published. Preview server stopped.

## Needs from the lead
- New files in `live/site/` beside the two I own: `trial.css` (page stylesheet), `scene.js` (the bench), `qr.js` (QR encoder for the sender link), `charts.js` (the two strips). `live.js` is now an ES module that imports them. No dependency, no build step. They need adding to the commit with `index.html` and `live.js`.
- Shell gap, built in `trial.css` in the same language: a tooltip that opens above and start-aligned (`data-tip-pos="start"`) for controls at the left edge. Worth moving into `omniflow.css`.
- Decision to confirm: the QR code shows the private sender link on the supervisor's screen as soon as a session exists (it folds away when the first sample arrives, and the toggle hides it at any time). The old page kept the links behind a disclosure. Say so if it should start hidden.
- Decision to confirm: the top bar carries the solid Measured pill from first load, before any sample exists, because the contract gives the trial page that pill. The dock's own Measured pill and the reading tiles appear only once a real sample arrives.
- The footer link to the Lisbon benchmark is gone (the switcher covers it). Instructions and Scoring links are kept as a chip and an icon button.

## Done
- Structure and shell: `index.html` rewritten on the shell classes; own `<style>` block gone; policy is `style-src 'self'` (no `unsafe-inline`, no `style=""`).
- Centrepiece: `scene.js`, an orthographic SVG bench (phone, relay mast, supervisor screen on the twin's white base) with drag and arrow-key orbit. Dashed and hatched means not observed, solid means measured; one pulse per real sample.
- Every state wired and walked with two Playwright contexts at both sizes: idle, pairing, sender ready, sending, receiving, spilling, alert, decided, complete, clear, exported, copied, stale, offline, session unavailable, invalid link, sender unavailable.
- QR encoder checked against zxing-cpp: 40 codes across versions 1 to 25 decode to their source text; the code read back from desktop and phone screenshots is the sender link.
- Timing check: the page adds no delay to the round trip it reports (page minus browser network timing, 48 samples: median 2.1 ms, max 4.7 ms, no long tasks; the committed page measured 2.0 ms median the same way).
- Fix pass after the strict review: card shadows no longer cut by the side column's scroll box; one slow request no longer flattens the sender chart (scale stops at four medians, the slow bar is drawn broken, every bar carries its value as a tip); the export confirmation floats above its button instead of truncating the source pills, and sits inside the card at phone width.

## Gates, last run
- `node --test live/relay.test.mjs`: tests 7, pass 7, fail 0.
- `node scripts/check-shell.mjs`: PASS, 4 files identical in 3 places.
- Words: 22 at first load at every size (limit 70); later states 30 to 83 (limit 90).
- Both walks and the extras run end with "no console errors, no failed requests"; no horizontal overflow at 360, 390, 768, 1024, 1280, 1440, 1920.
- Contrast: one hit, "/ 30:00" in `of-faint` (2.58:1), the second half of a number pair, which the shell contract allows.

## Not done
- No real phone on a mobile network was used: the sender was a browser context at 390 px on the same machine, so the QR scan was checked by decoding screenshots, not by a camera.
- When an alert and its decision land on the same sample, the supervisor strip shows the decision mark only.

## How to continue
- Preview: `wrangler dev --port 5316 --ip 127.0.0.1 --persist-to E:/Ai/ainxt-research/omniflow/.tmp/scratch/sites/trial/wrangler-state` in `live/` (set `TEMP`, `TMP` first). It leaves a `workerd.exe` on the port after it is stopped.
- Full walk, both sizes: `sh .tmp/scratch/sites/trial/final.sh` from the twin repo. Closing gates: `sh .tmp/scratch/sites/trial/gates.sh`.
- Other checks in the same folder: `extras.mjs` (keyboard, contrast, sizes, reduced motion, no JavaScript), `outlier.mjs` (slow request), `export-note.mjs`, `ab-timing.mjs 3 new` (timing), `qr-matrix.mjs` with `qr-decode.py` (decoder in `pytools`, scratch only).
- Screenshots: before in `.tmp/scratch/sites/trial/before/` and `.tmp/scratch/sites-before/uplink-*.png`; after in `.tmp/scratch/sites/trial/final-desktop/`, `final-phone/`, `final-extras/`, `v8/`.

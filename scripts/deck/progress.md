# Deck v2 progress

Owner of this file: the deck builder. Brief: picture-led rebuild of the ten-slide submission deck, same story, product identity from the twin.

State on 2026-12-08, end of the builder's pass: the deck builds, all checks pass, the render was reviewed slide by slide. All 17 pictures are still placeholders. Nothing is committed.

## Where things are

| What | Path |
|---|---|
| Builder | `scripts/deck/build_deck.py` |
| Numbers and claims | `scripts/deck/facts.json` |
| Pictures, one per slot | `scripts/deck/shots/` (`manifest.json` says where each placeholder came from) |
| Placeholder filler | `scripts/deck/make_placeholder_shots.py` |
| PNG render through PowerPoint | `scripts/deck/render_png.ps1` |
| How to use all of it | `scripts/deck/README.md` |
| Deck | `.tmp/scratch/proof/out/OmniFlow_Festive_Retail_Submission_v2.pptx` |
| Build report | `.tmp/scratch/proof/out/build-report.json` |
| Rendered slides | `.tmp/scratch/proof/out/png/Slide1.PNG` to `Slide10.PNG` |
| Proof index | `.tmp/scratch/proof/out/00-proof-index.md` |

## Gates

| # | Gate | Status | Evidence |
|---|---|---|---|
| G1 | `build_deck.py` builds the whole deck from `facts.json` and `shots/` and exits 0 | met | build prints "checks passed", exit 0 |
| G2 | Ten slides, 16:9, same ten-step story | met | build table, 13.333 x 7.5 in, ten PNGs |
| G3 | Pictures cover at least 60 percent of every slide | met | 100, then 61.4 on slides 2 to 9, 60.8 on slide 10 (build fails under 60) |
| G4 | Headline at most 8 words; at most 3 labels or 1 big number; at most 35 words, 20 on the title | met | words 11, 30, 29, 33, 32, 24, 27, 32, 32, 30 |
| G5 | No number on a slide that is not in `facts.json` | met | build check on digits and number words |
| G6 | Speaker notes on every slide; every line of the old deck's notes and slide text present | met | build check against `carried`; notes are 1279 to 3374 characters a slide |
| G7 | Identity: paper, ink, soft ink, system blue only; no serif, monospace, uppercase eyebrow, counters, gradients, beige, em dashes | met | palette and character checks in the build; eyes on the render |
| G8 | Simulation pill on every picture of simulated numbers; Measured pill on the network-run number | met | slides 1 to 9 carry the dashed pill, slide 10 the solid one |
| G9 | Text fits with Arial as the fallback | met | build check with Arial Bold and Plus Jakarta Sans metrics plus 6 percent, wrap off, explicit line breaks |
| G10 | Last slide: real CodeBuddy screenshots, honest crops, clickable links to the live pages | met with placeholders | crop boxes in `shots/manifest.json`; six link addresses read back from the file |
| G11 | Rendered to PNG through PowerPoint COM and looked at, slide by slide | met | five render rounds, notes below |
| G12 | Proof index written from the files themselves | met | `.tmp/scratch/proof/out/00-proof-index.md` |

## Log

- 2026-12-08 21:10 Read the old deck (10 slides, 70 to 139 words, one picture), the original pitch notes, DECK_COVERAGE, ART_DIRECTION, tokens, the sites brief, all eight r03 stills, the sites-before screenshots and every file in the proof folder.
- Plus Jakarta Sans is not installed on this machine (checked `InstalledFontCollection`, both font folders and both registry keys). Nothing installed. The deck names the face and is sized for Arial Bold as the fallback. PowerPoint here renders it in Aptos.
- All six live URLs answer 200 (curl, 2026-12-08).
- Gates written, then placeholder shots, `facts.json` and `build_deck.py`.
- Render round 1: PowerPoint was not running, so `GetActiveObject` failed. `render_png.ps1` now falls back to `New-Object -ComObject` with no window. Second attempt worked.
- One render was piped through `Select-Object -First 3`, which killed the script mid-run and left a hidden PowerPoint process (PID 32136, started 21:14:41, no window, no presentations). Quit was never called, as instructed. Rounds 2 to 5 attached to it. It was gone before the final render, which started its own instance (PID 73760); that one exited by itself after the script released it. Checked afterwards: no POWERPNT process running.
- Round 1 review, fixed: the provenance pill touched the still's own chips (moved up to straddle the frame edge); label cards left orphan words (blue tick moved above the text, full-width text, balanced wrap, one label size for the deck chosen so no line is under 45 percent of the widest); the big-number caption wrapped badly (caption entries are separate lines).
- Rounds 2 to 4: brand row height, margins, label size settled at 13 pt, headline at 26 pt.
- Round 5: slide 6 caption broke as "walkway / blocked if the / queue is re-laid". Added the `head:N` and `tail:N` filters so one fact can carry a chosen line break; it now reads "walkway blocked / if the queue / is re-laid". All ten slides looked at again at 1920 x 1080.
- Wrote `README.md` and the proof index. For the index, re-opened crops of proof images 05 and 07: both show the same panel tabs (CodeBuddy, Claude Code, Codex) and the Gemini Code Assist editor tab as 04.

## Known and not fixed here

- Every picture is a placeholder. The six link thumbnails on slide 10 are the pages before the restyle (beige, serif), so slide 10 does not match the identity until they are replaced.
- Slide 6 prints 0:53 from the old deck (`checkout_reorganise_s`, carried, lead re-measures). The r03 still agrees on 0:53 and shows 5:00 and 5:00 where the old notes say 4 min 53 and 4 min 59. The notes say so.
- Slide 9 pairs the compare view (simulated, -92, -44, -24 percent in the r03 still) with RM96, which is a hypothetical example and not a simulation result. The card says "Not a simulation result" and the notes carry the caveats. Proof images 06 and 09 show different percentages.
- Slide 3: the still reads "Clear" at the entrance with no early warning on screen. The notes say so.
- Slide 7: the still shows "Open counter 3" because the shot script overrides the engine's recommendation (`src/harness/shots.ts:133`). The notes say so.

## Needs from the lead

1. Final captures for all 17 slots, same file names (sizes and content in `README.md`). Most urgent: the six `link-*.png` thumbnails after the restyle; `09-compare.png` with "More measures" open; `02-journey.png` at a different moment from `01-title-store.png`.
2. The three checkout figures re-measured: `checkout_reorganise_s` (53), `checkout_counter3_s` (293), `checkout_no_action_s` (299) in `facts.json`.
3. After replacing a picture, re-read the numbers the slide prints from it (115, 81 and 120 on slide 3; 7, 0 and 8 on slide 5; 1.1 and 923 on slide 8), fix `facts.json` if they moved, then run `--stamp-shots` and build.
4. A decision on the typeface: install Plus Jakarta Sans on the presenting machine, or build with `--font Arial`.
5. Confirmation of the nine `carried` items (event line, tagline, the no-cameras claim, the two slide 6 captions, RM96, 8 hours, RM12, the "hypothetical gross saving" wording).

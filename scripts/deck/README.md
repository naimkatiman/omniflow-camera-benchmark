# Submission deck builder

Builds the ten-slide OmniFlow submission deck from two inputs:

- `facts.json`: every number and claim that may appear on a slide, each with `value`, `source` and `status`.
- `shots/`: one named picture per slot. The slide layout never changes when a picture is replaced.

Nothing else feeds the slides. Headlines and the layout live in `build_deck.py`.

## Commands

Run Python with `-I`. Set `TEMP` and `TMP` to `E:/Ai/ainxt-research/omniflow/.tmp` first.

```
python -I scripts/deck/build_deck.py                 build, check, write the deck and build-report.json
python -I scripts/deck/build_deck.py --check-only    run the checks, write nothing
python -I scripts/deck/build_deck.py --stamp-shots   record the current picture hashes on the facts read off them
python -I scripts/deck/build_deck.py --allow-stale   build even when a stamped picture has changed (prints a warning)
python -I scripts/deck/make_placeholder_shots.py     refill shots/ from the r03 stills, the sites-before screenshots and the proof folder
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/deck/render_png.ps1 -Deck <deck.pptx> -Out <folder>
```

Output: `.tmp/scratch/proof/out/OmniFlow_Festive_Retail_Submission_v2.pptx` and `build-report.json` beside it. `--out` changes the path.

`render_png.ps1` exports one 1920 x 1080 PNG per slide through PowerPoint over COM. It opens the deck read-only with no window, closes only that presentation, never calls Quit and never activates a window. Do not pipe its output through `Select-Object -First`: that kills it mid-run and leaves a hidden PowerPoint process behind.

## What the build refuses

The build exits 1 and writes nothing when any of these is true:

- a slide has more than 35 words (20 on the title), a headline over 8 words, more than three labels, or more than one big number
- the pictures cover less than 60 percent of a slide
- a digit or a number word in slide text does not come from a fact that the slide references
- a text box would overflow or wrap differently in Arial Bold or in Plus Jakarta Sans (the widest of the two, plus 6 percent, must fit)
- a slide has no speaker notes, or a line of the old deck's notes is missing from the new notes
- a colour outside the identity is used, slide text or notes contain an em dash, or a line of slide text is all capitals
- a picture is missing, or its aspect is more than 3 percent away from its slot (smaller differences are cover-cropped from the centre)
- a fact that was read off a picture is used after that picture changed (see "Replacing a picture")
- a template names a fact that is not in `facts.json` (this is also what guarantees every link tile an address)

## Picture slots

Standard slides show the picture at 10.45 x 5.88 in (16:9, 61.4 percent of the slide) with a soft radius. Deliver the aspect named in the table: more than 3 percent off fails the build.

The provenance pill straddles the top right edge of the picture frame and covers roughly the top 1.5 percent of the picture's right fifth. Keep content out of that strip.

| File | Slide | Deliver | What it should show | Placeholder today |
|---|---|---|---|---|
| `01-title-store.png` | 1 Title | 1920 x 1080, 16:9, full bleed | The whole store from above, busy, the product chrome visible. Keep the lower left quiet: the title card covers x 2 to 38 percent, y 67 to 88 percent of the frame. | r03 `S01.png`, whole frame |
| `02-journey.png` | 2 Problem | 16:9, at least 1500 px wide | The whole store with the journey rail (Enter, Browse, Fit, Pay, Staff) and a state gauge on every zone. Ideally a different moment from slide 1. | r03 `S01.png` cropped to (0, 90, 1500, 934) |
| `03-entrance.png` | 3 Entrance | 1920 x 1080 | The entrance with the Entrance card: inside count, limit, forecast in five minutes. The slide prints the forecast, the inside count and the limit. | r03 `S08.png` |
| `04-sale-floor.png` | 4 Sale floor | 1920 x 1080 | Zone A crowded with heat, the sign card and the chevrons to zone B. | r03 `S03.png` |
| `05-fitting-rooms.png` | 5 Fitting rooms | 1920 x 1080 | The fitting rooms with the Fitting card: free rooms, queue, wait. The slide prints queue, free rooms and room count. | r03 `S04.png` |
| `06-checkout.png` | 6 Checkout | 1920 x 1080 | The queue in the walkway and the incident card with the three scored options. The slide prints the time for Reorganise queue. | r03 `S02.png` |
| `07-staff-task.png` | 7 Staff | 1920 x 1080 | The staff phone with a task, the skill line and the Accept button, and the route on the floor. | r03 `S05.png` |
| `08-link.png` | 8 How it works | 1920 x 1080 | The link panel (delay table, counts against video) with the link lost and the gauges reading Uncertain. The slide prints the two megabyte figures. | r03 `S07.png` |
| `09-compare.png` | 9 Business value | 1920 x 1080 | The compare view, both arms. Better with "More measures" open so staff-hours are visible. | r03 `S06.png` |
| `10-codebuddy-fix.png` | 10 Built and tested | portrait, 1302 x 1479 (aspect 0.88) | The CodeBuddy panel for the scoped test fix: the prompt, the file changed, the usage row. A straight crop of a real screenshot, no retouching. | proof `04-CodeBuddy-test-fix.png` cropped to (1796, 14, 3098, 1493) |
| `10-codebuddy-measures.png` | 10 Built and tested | portrait, 1302 x 1479 (aspect 0.88) | The CodeBuddy panel for the "More measures" change. Same rule. | proof `05-CodeBuddy-comparison.png`, same box |
| `link-twin.png` | 10 link tile | 16:10, at least 640 px wide | The store twin page | r03 `S01.png` cropped |
| `link-concourse.png` | 10 link tile | 16:10 | The Concourse landing page | sites-before `landing-desktop.png` cropped, the page before the restyle |
| `link-console.png` | 10 link tile | 16:10 | The console page | sites-before `console-desktop.png` cropped, before the restyle |
| `link-evidence.png` | 10 link tile | 16:10 | The camera evidence (benchmark) page | sites-before `benchmark-desktop.png` cropped, before the restyle |
| `link-analysis.png` | 10 link tile | 16:10 | The checkout analysis page | sites-before `analysis-desktop.png` cropped, before the restyle |
| `link-trial.png` | 10 link tile | 16:10 | The mobile uplink trial page | sites-before `uplink-desktop.png` cropped, before the restyle |

`shots/manifest.json` records, for every placeholder, the source file, the crop box in source pixels and the SHA-256 of the result. The build prints how many placeholders are still in use.

## Replacing a picture

1. Save the final capture over the file in `shots/`, same name.
2. Run the build. If a fact was read off that picture, the build stops and names the facts.
3. Open the new picture, read each named number off it, correct `value` in `facts.json` where it changed.
4. Run `python -I scripts/deck/build_deck.py --stamp-shots`, then build again.

Facts read off a picture today:

| Picture | Facts |
|---|---|
| `02-journey.png` | `stages`, `stage_names` |
| `03-entrance.png` | `entrance_forecast`, `entrance_inside`, `store_capacity`, `entrance_in_per_min`, `entrance_out_per_min`, `entrance_band` |
| `04-sale-floor.png` | `zone_a_now`, `sign_forecast_with`, `sign_forecast_without` |
| `05-fitting-rooms.png` | `fit_queue`, `fit_free` |
| `08-link.png` | `counts_mb`, `video_mb` |

The slide 6 number is not tied to its picture on purpose: see below.

## Facts and their status

- `verified`: checked against the named source (a still, a source line, a README, a live URL). The `source` field says where.
- `carried`: taken from the previous deck or its notes and not re-checked by the builder.
- `carried, lead re-measures`: the three checkout forecast figures (`checkout_reorganise_s` 53, `checkout_counter3_s` 293, `checkout_no_action_s` 299, group `checkout_forecast`). They live only in `facts.json`. Slide 6 prints the first as 0:53; the other two appear in the notes. The r03 still shows 0:53, 5:00 and 5:00, so the last two no longer match what the product shows. Re-measure all three and edit the three values; nothing else needs to change.

In a slide template `{fact_id}` prints the value. Filters: `{id|clock}` 53 becomes 0:53, `{id|minsec}` 293 becomes 4 min 53 sec, `{id|rm}` 96 becomes RM96, `{id|head:2}` and `{id|tail:2}` split a sentence after its second word for a chosen line break. `{carried:6:notes:0}` prints line 0 of the old slide 6 notes.

`carried` in `facts.json` holds the old deck's slide text and notes, slide by slide. Every line of it is printed in the new speaker notes; the build fails when one is missing. Em dashes in the old text are written as commas.

## Layout

- Slide 1: full-bleed picture, one white card with the mark, the name, the provenance pill, the tagline and the event line.
- Slides 2 to 9: brand row, one headline, one picture, and on the right either up to three label cards or one big-number card. A dashed blue line under a big number means a forecast, as in the product.
- Slide 10: two CodeBuddy screenshots side by side, six link tiles (each tile is a clickable shape), one Measured card.
- Footer: the event line and the slide number, soft ink.

Pills follow the product: "Simulation" is a dashed outline in soft ink, "Measured" is solid ink with white text.

## Typeface

The file names Plus Jakarta Sans. It is not installed on the build machine, so PowerPoint there substitutes its default face (Aptos in the render). Every box is sized for the wider of Arial Bold and Plus Jakarta Sans, wrap is off and line breaks are explicit, so the layout holds with either. Install the face on the presenting machine, or pass `--font Arial`, to control what the judges see.

# Progress: dashboard round 3 (brief: cook/briefs/dashboard3.md)

Word budget (coordinator, 9 Dec): sites-check counts every token incl. numbers and chart ticks; dashboard limit raised to 320; first screen at most 195, band at most 125. Action times and every card's 30-run count line stay.

## Increments 2 to 4: chips, button, evidence band, four sizes (done, being polished)

- Chips in the place of the "same in both runs" line, each a link to its card: `AI` (solid ink tag = tested on real footage) "Camera counts: 2 of 2 crossings matched"; `5G` (dashed tag = simulated, as the Simulation pill) "Supervisor's counts at most 0.75 s old on 5G, 2.75 s on poor 4G"; `Benefit` (dashed) "Same shoppers, same 6 staff". One line at 1280, 1440, 1920; three stacked rows at 390.
- Button: `https://omniflow.m-naim.workers.dev/?autopilot=1&autostart=1&at=1037`, "Watch this run from minute 17" (from `run.openAtS`).
- Band "Evidence" under the first screen; its heading shows at the bottom edge at every desktop size (858..900 of 900, 682..720 of 720, 1028..1080 of 1080).
- Round 2 check failures fixed: action-mark numbers in Plus Jakarta Sans (`.db-mark` takes `font-family: var(--font)`); "This run" in sentence case, no transform, no letter spacing.
- First-screen trims for the budget: middle y tick label dropped (gridline kept).
- Words (innerText tokens): 320 at desktop (first screen 195, band 125), 319 at 390.

## Increment 5: every state, strict look, fix pass (done)

Band content: AI card (RF-DETR Nano 1.13.0, ByteTrack 2.7.0; "2 of 2 crossings matched", the caveat in its tooltip; bars of frames counted exactly of 383: quiet 335, busy 39 hatched as uncertain with "mean error 1.27"; "Marked uncertain: check by eye before sending staff."; credit; "Camera evidence"). Link card (table: 5G, 4G, Poor 4G, Busy Wi-Fi, each with the engine's provenance printed, a bar of the worst count age with its value, the walkway figure, red triangle where worse; outage row "5G, 10 s outage / alert 4 s later, back-fill 1 s", 9.75, 1:42; "Walkway within 1 s on every link."; "Mobile trial" the real two-device test). Benefit card (paired bars: staff-hours 3 and 3, served 140 and 121; two squares with area to scale, 2.88 MB counts sent against 2.25 GB video, estimated). Every row has a tooltip by pointer and focus with the figures it does not print.

Fixes in this pass: actions card overflowed at 1440x900 and overlapped the button at 1280x720 after the band took 42 px (act gap and short-screen paddings tightened; last action now 10 px and 14 px inside its card); card meanings wrapped at 1280 (change pill 15 px on short screens); the uncertain mark read as a checkbox (now a stub of the hatched bar).

Checks (`.tmp/scratch/sites/dashboard3/shoot.mjs`): load at four sizes errors 0, min text 13 px, no page overflow; states (chips to cards, tooltips, measures, crosshair, actions) errors 0; keyboard 29 stops, all with a focus ring; failed load: one message and Retry, retry ready; reduced motion: 0 running animations. `node scripts/sites-check.mjs`: `sites check passed: 1 pages at 2 sizes, shell identical in 3 places`.

Still under the bar: the band's three cards end at different content heights (white space under the AI and benefit cards at 1440 and 1920); the counts square is 3 px (honest at 1/781 of the area, but a judge reads the label, not the square); a 1 s walkway difference on busy Wi-Fi is drawn with the same red triangle as a real loss; the link card's bars carry no axis (values at the tips, scale 0 to 10 s unstated); keyboard order goes card by card, so it steps back up the page between band columns.

Preview server on 5351 stopped.

## Increment 1: the recorder records links, outage, camera (done)

`scripts/record-surge.mjs` now also writes:

- `run.walkwayRule` (`queue_in_walkway_10s`, read from `src/sim/rules.ts` `RULE_INFO.pay.name`) and `run.openAtS` = that action's `raisedS` minus 30 = 1037.
- `links.profiles[]`: the OmniFlow arm of seed 7 on every profile in `src/sim/layout.ts` `LINK_PROFILES`, with the engine's own label, rttMs, jitterMs, lossPct, upMbps and provenance; the four measures; `ageS.typical` (median) and `ageS.worst` (max) of `snapshot().link.ageS` read at every fixed step (0.25 s; a 10 s reading always lands on the same phase of the 1 s report cycle and misses the worst); the walkway alert's raised and actioned times; messages sent and lost; bytes sent and the video equivalent. The 5G run is compared with `runComparison(7).omniflow` (metrics and series); the recorder throws if they differ.
- `links.outage`: the 5G run again with one outage of 10 s from 1037 s (the second the dashboard button opens the twin). 10 s is the twin's own "drop link" button (`src/ui/panels/LinkPanel.tsx` `DROP_S`); the recorder reads that file and throws if it no longer says 10. Back-fill is timed from the step the link is up to the step `backfilling` goes false.
- `camera`: copied from `public/analysis/results.json` key `camera` (throws if the file or a key is missing); detector and tracker class names read from the import lines of `scripts/retail_analysis/camera.py`.
- Forecast per action: left out. `Incident` carries no spill probability or lead time (only `onsetToAlertS`, `evidence`, `options[].predicted` and the receipt). The walkway alert is raised 10 s after the queue reached the walkway (`onsetToAlertS` 10): it is a reactive rule, so the page cannot show "the alert came before the block" for it.

Commands:
- `node scripts/record-surge.mjs --out public/dashboard/surge.json` -> `wrote public/dashboard/surge.json: 21713 bytes in 83.1s`
- `node scripts/record-surge.mjs --check public/dashboard/surge.json`, exit 0:
  `check: public/dashboard/surge.json matches the engine (21713 bytes, 86.0s)`
  `seed 7: walkway blocked 7:03 -> 1:38, checkout wait 1:03 -> 0:38, fitting wait 2:56 -> 1:35, served 121 -> 140; actions 3; 30 runs better walkwayBlockedS 28/30, avgPayWaitS 29/30, avgFitWaitS 30/30, served 30/30`
  `links (typical/worst age): 5G age 0.375/0.75 s walkway 1:38 lost 0/14400; 4G age 0.5/1.75 s walkway 1:38 lost 96/14400; Poor 4G age 0.5/2.75 s walkway 1:38 lost 294/14400; Busy Wi-Fi age 0.75/3 s walkway 1:39 lost 446/14400; outage 10 s from 17:17: age worst 9.75 s, back-fill 1 s, walkway alert 17:51, walkway 1:42; counts 2880000 B against video 2250000000 B; camera RFDETRNano 1.13.0 + ByteTrackTracker 2.7.0: crossings 2/2 matched, left 39/383 exact, mean error 1.27, right 335/383 exact, mean error 0.13; button at 1037 s`

### The recorded figures, unflattering ones included

| Figure | Value | Path |
|---|---|---|
| 5G oldest count, typical / worst | 0.375 s / 0.75 s | `links.profiles[0].ageS` |
| 4G | 0.5 / 1.75 s, 96 of 14,400 lost | `links.profiles[1]` |
| Poor 4G | 0.5 / 2.75 s, 294 lost | `links.profiles[2]` |
| Busy Wi-Fi | 0.75 / 3 s, 446 lost | `links.profiles[3]` |
| Walkway blocked per link | 1:38, 1:38, 1:38, 1:39 | `links.profiles[i].metrics.walkwayBlockedS` |
| 10 s outage from 17m 17s | counts 9.75 s old at worst, back-fill 1 s, walkway alert 17m 51s (4 s later than 17m 47s), walkway 1:42 | `links.outage` |
| Counts sent / video equivalent | 2.88 MB / 2.25 GB (video is the engine's synthetic 2 Mbps a camera, 5 cameras) | `links.profiles[0].bytesSent`, `.bytesVideoEquivalent`, `links.videoMbpsPerCamera` |
| Staff-hours | 3 in both runs | `run.baseline.staffHours`, `run.omniflow.staffHours` |
| Crossings | 2 labelled, 2 predicted, 2 matched (within 5 frames) | `camera.matchedCrossings` |
| Quiet zone (right) | 335 of 383 frames exact, mean error 0.13 | `camera.zones.right` |
| Busy zone (left) | 39 of 383 frames exact, mean error 1.27; counted 1,665 person-frames against 1,183 labelled (41% over) | `camera.zones.left` |
| Caveat | "One tracker ID covered crossings by different labelled people." | `camera.caveat` |

Unflattering, and the page says so:
1. **The link profile makes no difference to this run's result.** 5G, 4G and poor 4G give identical figures to the bit; busy Wi-Fi is 1 s worse on the walkway (its walkway alert even comes 32 s earlier, at 1035 s). A faster link only makes counts fresher.
2. **The camera model is weak where it matters.** In the busy zone it counts the exact number of people in 1 frame in 10 and over-counts by 41%. The "2 of 2 crossings" rests on two events, and one tracker ID covered both people.
3. **The walkway alert is reactive**: raised 10 s after the queue reached the walkway. No forecast is attached to any action.

Found by probing, not on the page (`.tmp/scratch/sites/dashboard3/probe.mjs`), for the lead:
- **A longer outage costs a lot.** 30 s from 1037 s: no walkway alert, a `queue_spill_forecast` alert at 1059 s withheld (uncertain), answered with "Verify on floor", dismissed at 1364 s, never actioned; walkway blocked 4:42. 60 s from 1007 s: walkway alert at 1014 s withheld, dismissed at 1321 s, never actioned; walkway blocked 5:05. The alert stays withheld after the link is back (it came back at 1067 s), so the queue is never reorganised. That may be an engine defect (the withheld flag not re-evaluated once data is fresh) rather than a property to show. The page records the twin's own 10 s outage; changing `OUTAGE_S` and re-recording would put the 30 or 60 s figure on the card.

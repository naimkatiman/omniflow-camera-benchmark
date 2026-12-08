cameras final at 21:50

# Interface and camera builder progress (wave 4)

Brief: cook/briefs/wave4.md, findings in cook/critics-r03.md (row "ui" and every shot). Owns src/ui/**, src/scene/camera.ts, src/scene/CameraRig.tsx. Keep this file current, not a log. Nothing is committed.

## Camera poses (1920x1080, seed 7, each shot's own state, read from `window.__camera`)
| Shot | position | target | fov |
|---|---|---|---|
| S01 | 19.998, 30.048, 47.145 | 0.439, 0, 3.215 | 24 |
| S02 | -1.874, 30.573, 30.257 | 10.134, 0, 3.285 | 22 |
| S03 | -11.35, 59.382, 46.723 | -1.705, 0, 1.343 | 22 |
| S04 | -3.806, 21.902, 14.975 | -9.293, 0, -7.032 | 22 |
| S05 | 10.232, 55.521, 53.641 | -2.739, 0, 1.618 | 22 |
| S06 | 0.069, 81.218, 48.795 | 0.069, 0, 5.61 | 24 |
| S07 | 28.031, 37.968, 56.505 | 3.317, 0, 0.996 | 24 |
| S08 | -4.843, 20.171, 26.234 | -10.6, 0, 6.156 | 22 |

The pose is solved from the panel boxes on screen, so it moves if a card changes height (S02, S03, S05 and S08 depend on the alert card and the device card). Read it from the page in the shot's state, do not copy the table into a render at another size. Checked at 1920x1080, 1440x900 and 1366x768.

## Needs from others
- Not mine, in my folder: `src/ui/chrome/SiteSwitch.tsx` (untracked) and its mounts in `TopRight.tsx` and `Landing.tsx` appeared between 22:09 and 22:40 from another session (the six-tile page switcher, a new chip right of 5G). I left it alone. It does not change the `links` panel box, the poses or the word counts (re-checked at 22:45, all eight poses equal to the table).
- engine4, S08 heading: the capacity alert is listed by `compare = 'blockedS'`, so its options are headed "Walkway blocked min:sec". engine4 confirms this is as designed: "Prepare for peak" opens a counter and posts the fitting attendant, it holds nobody at the door, so the peak inside is the same with or without it and the true gain is walkway time. No change on either side.
- perf4: (1) the top and bottom rows stand on paper veils published as `data-panel="veil"` in `panelRects()` (top 0,0 to 1920,78; bottom 0,958 to 1920,1080; in the comparison 0,752 to 1920,1080). Pills must keep out of them like any other panel. (2) `window.__camera.free` is gone; the pose fields are unchanged. (3) Word budgets are shared: S08 is at 39 of 40, S03 at 39 of 40, S07 at 43 of 45 with the pill words in frame. Two more pill words in S08 or S03 fail the gate.
- Lead, gate capture: four runs of `capture-stills.mjs --round dev-ui` between 21:25 and 21:58 came back with blank frames, a missing 3D scene or "30 seed comparison did not finish in time" in different shots each time (page errors `calledToRoom is not defined`, `COUNTER_SIZE is not defined` while src/sim was being edited, and several captures running at once). The round in cook/stills/dev-ui is clean as of 22:09 (full run at 22:06, S03 and S02 retaken with `--only`). Run the gate capture with builders idle.

## State of each item (brief list order)
1. Framing and chrome: per-box solver (each subject box whole inside the window, clear of every panel), paper veils behind the top and bottom rows, all eight framings retuned, the rail not shown in the comparison. Done at the three sizes.
2. One state: `stageLook` reads `snap.stages[stage].state` only (src/ui/lib/derive.ts). Done.
3. Words and units: done, with three exceptions listed under "Not done".
4. Compare bars: thick bar is this run, thin line under it is the other 30 runs (middle half, dot at the median), never on the same line; key "This run / 30 runs". Done.
5. Camera move: timed ease in and out over 1.1 s (src/scene/CameraRig.tsx); cards that open with a change of view wait 850 ms (`useArriving` in src/ui/Hud.tsx, `.of--arriving` in base.css). Done, see cook/motion/dev-ui/fly-to-pay.jpg.
6. Phone: blank gap removed. Second action done at 22:49: Decline beside Accept (`staffReply(id, 'decline')`), reading the engine's public `Incident.declined`. After the tap the phone shows the task as "Declined" with "With the manager" where the answers were, and the manager's staff alert reads "Declined, waiting m:ss" in place of "No reply m:ss" (`chasesDeclined` in src/ui/lib/derive.ts). Checked on the real engine with `.tmp/scratch/ui4/decline.mjs`; fixture state `ui=declined`. S05 is 47 of 50 words; the phone box and the pose are unchanged.

## Words
- Headline: "Walkway blocked", "Checkout wait", "Served"; dotted mark removed (also from the link chip); in a lost link greyed, dashed, stamped "Last known". Below 1500 px wide or 900 px high the three small icons are dropped so the names fit.
- Checkout card: "Walkway width 0.0 / 3 m" in ink with no state shape; "Alert at 2 people".
- Entrance card: ring is one arc with one forecast tick, no "inside" chip; "/min" is the heading over both rates.
- Fitting card: "Attendant" / "No attendant" chip in place of the round disc; "Wait 0:24 min".
- Alert card: title on one line with the clock under it; the clock is "Decision" running and stopped (stopped: grey, stopped-timer icon); option heading is the measure the engine lists the alert by (`incident.compare`) with its unit, flush over the figures; an option that gains nothing shows the engine's reason (`option.noGain`) in two words where the saving would be; "Long checkout wait" for `checkout_lanes_short`.
- Receipt: "people" once over the end values; band drawn from `receipt.lo/hi`; step names on hover.
- Link panel in a lost link: the profile in use is hatched with a dash for its delay, not selected.
- Timeline: markers closer than 14 px step down a row (three rows).
- Compare: "30 runs"; below 820 px high the "More measures" table is hidden.

## Not done
- Step names under the four step icons: hover only. Four more words do not fit S03 (39 of 40).
- A unit on the timeline axis: skipped for the same budget.
- The decision clock keeps running in a lost link (not in the list, noted for the lead).

## Commands
- `npx tsc --noEmit`, `node scripts/gate.mjs slop`
- Own review captures: `PANELS=1 WORDS=1 SHEET=sheet.jpg node .tmp/scratch/ui4/cam.mjs 1920 1080 .tmp/scratch/ui4/<dir> "S01=shot=S01&seed=7" ...` (one browser, prints pose, panel boxes and the counted words). Fixture states for the alert card: `shot=S02&seed=7&fixture=1&ui=nogain|bywait|bypeak|verified`.
- Gate captures: `node scripts/capture-stills.mjs --round dev-ui`, then `node scripts/gate.mjs words`; `node scripts/capture-motion.mjs --round dev-ui --only fly-to-pay`

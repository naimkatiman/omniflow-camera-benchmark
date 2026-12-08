# Interface and composition builder progress (wave 2)

Brief: cook/briefs/wave2-ui.md. Owns src/ui/**, src/scene/camera.ts, src/scene/CameraRig.tsx. Keep this file current, not a log.

## Cameras
- **Cameras final at 15:52.** Changed since the 15:09 version: enter (S08: azimuth -8, elevation 29, subject is now the doorway, the walkway behind it and zone A) and browse (S03: azimuth -10). Overview, pay, fit, staff and compare are unchanged since 15:09. No further changes this wave.
- A framing is a subject (boxes in metres), azimuth, elevation and fov. The camera position is solved per window so the subject fills the rectangle the panels leave free. No lens shift or view offset: a render needs only position, target and fov.
- For offline renders read the solved pose from the running page with the interface mounted: `window.__camera` = `{ position, target, fov, tiltShift, preset, width, height, free }`. It depends on the window size, so read it at the render's size (for example `?shot=S02&seed=7&fixture=1` at 1920x1080).
- Shots map to framings: S01 and S07 overview, S02 pay, S03 browse, S04 fit, S05 staff, S06 compare, S08 enter.

## Panel rectangles (for the zone pills)
- src/ui/lib/layout.ts: `freeRect(aspect?, viewport?)` returns the largest rectangle no panel touches (CSS px, margin and gap already removed). `panelRects()` returns every panel box by name. `layoutVersion()` bumps when either changes, `onLayoutChange(fn)` subscribes. Constants `SAFE_MARGIN_PX`, `SAFE_GAP_PX`.
- Every piece of chrome carries `data-panel="<name>"`.

## Finished and verified (fixture captures at 1920x1080 and 1440x900, live engine for everything but incidents)
- Layout module, camera solver, CameraRig re-solve on layout or window change.
- Right column and bottom row on one grid; link panel no longer pushes the alert down.
- Staff phone: device frame, owner chip, eligibility, task, metres to walk, Accept, then walk progress with a disabled Ready, then Ready enabled on arrival with a countdown ring, then the in-effect state; idle state drawn. Fixture S05 defaults to the sent state (src/ui/dev/preview.ts).
- Ready step: arrival is read as `taskState 'working'` with the incident still on the person (src/ui/lib/arrival.ts). The tap sends `staffReply(id, 'ready')`. The ring counts engine seconds from the first snapshot that shows the arrival to the engine's own fallback (set-up for that post plus `STAFF.readyGraceS`, read from src/sim/params.ts); set-up is jittered by the engine, so the ring can be a few seconds out. Preview: `&ui=arrived`.
- Staff incident (a task nobody accepted): the card is titled "Task not accepted", shows how long the phone has gone unanswered, lists the options without forecast figures (the engine scores none) and its button reads "Send to next". The phone ignores staff incidents and keeps showing the task itself.
- Comparison card: signed delta as hero, tick on the better arm, "=" when arms are level, never 0%. Fixture S06 gets a differing baseline and the 30-seed strip.
- Link panel: delay bars on one scale with the unit in the head, counts against video on one bar.
- Labels: checkout card (Queue, Lanes, Walkway, Spill risk), incident evidence (Queue, Walkway, duplicate timer removed), sign card (full contrast, moved, Stock), fitting key (Free, Busy, Reset).
- Live engine (`node .tmp/scratch/live.mjs <outdir>`): rail stages, speed, pause, seek, reset, link panel, profile, drop link, privacy, landing, compare, 30 seeds all pass.

- Incidents against the live engine (`node .tmp/scratch/live.mjs <outdir> incidents`, 19 of 19): watch, dispatch, accept, Ready disabled while walking, a ready before arrival ignored, Ready enabled on arrival with the ring counting down, the tap putting the task into effect at once, the no-tap fallback, dismiss, escalation of an unaccepted task, send to next, acceptance closing the staff incident.

## Framing notes (stills in cook/stills/dev-ui)
- S08: doorway, people counter and privacy notice in front, walkway behind, zone A beyond; the device card lies over the table outside the west wall. Zone B's corner and its outline are under the incident pill and the link chip in the top right.
- S03: zones A and B with their neighbours C and D. Under the timeline and headline there is only walkway floor, lanterns and people walking. The sale banner on the back wall is partly behind the incident pill.
- S04: only zone C and its neighbour zone A are in frame. Zone A is 1 m in front of the waiting lane, so from any shopfront-side view its racks, people, heat patches and the side lines of its outline run under the timeline and headline. Its pill and every pin are clear of the panels.
- S02 (unchanged): zone B's corner and outline are under the brand card in the top left.

- Incident titles follow the engine's rule key (src/ui/lib/copy.ts, `RULE_TITLES`), with the stage as fallback: the early checkout warning (queue_spill_forecast, stage pay, area D) reads "Queue will reach walkway" and becomes "Queue blocks walkway" when the engine turns the same incident into queue_in_walkway_10s. Blocker `not_in_walkway` reads "Not in walkway".
- With two open pay incidents (one in flight, one new) the card shows the one waiting for the manager: `openIncidents` sorts by status before age.

## Not done
- The full live.mjs run (rail, speed, seek, link, privacy, compare, 30 seeds) was last run before the follow-ups; only its incident section was rerun after them.

## Commands (set the temp folder first, drive C: is off limits)
- `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp`
- Type check: `cd E:/Ai/ainxt-research/omniflow && npx tsc --noEmit`
- Slop gate: `node scripts/gate.mjs slop`
- Stills: `node scripts/capture-stills.mjs --round dev-ui --fixture`
- One page with camera and panel boxes printed: `node .tmp/scratch/look.mjs "shot=S05&seed=7&fixture=1" E:/Ai/ainxt-research/omniflow/.tmp/scratch/s05.png 1920 1080`
- Several pages at another size: `node .tmp/scratch/many.mjs 1440 900 E:/Ai/ainxt-research/omniflow/.tmp/scratch/w1440 "S05=shot=S05&seed=7&fixture=1"`
- Fixture states: add `&ui=sent|accepted|arrived|effect|verified|withheld|verify|signon` and `&stage=staff`, `&panel=link`, `&compare=1`

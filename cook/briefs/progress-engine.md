# Engine progress (sensing, uplink, forecast, incidents, optimiser, policies, movement, entrance)

## Wave 4 (engine4, brief cook/briefs/wave4.md, findings cook/critics-r03.md)

Needs from others: lead to apply the item 7 recipe change in src/harness/shots.ts (below). Nothing else open.

Lead's order after the first four: 4, 5, 7, staff route, attendant post, zone A to B movers, `decline` (droppable).

- [x] 1 single stage state. `Snapshot.stages: Record<StageId, StageView>` (`{ id, state, alertId }`), src/sim/stages.ts, wired in
  snapshot.ts; `store.state` and `zones[id].state` carry the same alert floor (open alert = at least building). Tests
  stages.test.ts (12). src/dev/fixture.ts got `stages`, `noGain: null`, `compare`, `declined: false` (the lead assigned it).
- [x] 2 no untrustworthy alerts. Cause: rules.ts lane clause `short && payQueue >= queueAt` raised `queue_spill_forecast`
  in the serpentine (pSpill5 0 by construction) and the card printed blockedS, 0 for every option, although the gain was on
  the wait. Built: `Incident.compare: Measure` ('blockedS' | 'waitS' | 'peak', rollout.ts `compareBy`: where the
  recommended action gains most, weighted as the cost is); nothing is raised when the scoring recommends nothing or the
  recommendation is no longer feasible (raise.ts `maybeRaise`); second name for the early checkout alert,
  `checkout_lanes_short` (rules.ts `LANES_SHORT_RULE`, `ruleNameOf`): only when lanes open < lanes needed, pSpill5 < clearAt
  and the do-nothing roll-out predicts 0 s of walkway; once given it stays until a spill is forecast again (no renaming
  back and forth: seed 104 renamed four times in 26 s before). testKit `assumeGain` gives unit-test worlds an assumed gain
  so alerts still go out there; `asScored(w)` opts out. Tests trust.test.ts.
- [x] 3 no-gain reason. `ActionOption.noGain?: string | null` (incidentStore.ts `noGainOf`): `line_stays_in_walkway`,
  `zone_stays_over_limit`, `queue_stays_long`, `wait_no_shorter`, `peak_no_lower`, `none_expected`. Null on the recommended
  option, on no_action, and on anything not feasible.
- [x] 6 band. `receipt.lo?`, `receipt.hi?` (outcome.ts `bandAround`): Poisson spread at the observed rates plus rate
  uncertainty, wider on old data, same formula as every forecast band. Tests in outcome.test.ts.
- [x] 4 queue after re-laying. True and left alone: the two layouts share their first 7 places, so a line of 12 keeps 7 and
  sends 5 round to the mouth (6.2, -1.95); demand keeps rising (arrivals 6.1 to 6.7 a minute against 2 lanes at 2.7,
  3 lanes needed), so the queue goes on from 12 to 15 or 16 and the wait from 57 to 130 s until counter 3 opens.
  Fixed: (a) the queue count dipped 13, 8, 16 because people sent round were not counted: `payQueueCount` (checkout.ts)
  counts them, in the camera reading, the roll-out curve and the floor check; (b) they walked 28 m by the centre aisle:
  nav edge walkMidE to dWest (layout.ts), now 16 m by the near side, last one back in after 19 s, not 30. Posts: the engine's
  belts are tested equal to `planStanchions` (rails.test.ts); nobody stands inside a belt (probe relay.mjs: inBelt 0, offLane 0).
  Queue pitch: nothing overlapped at the 0.75 m pitch or across the 1.4 m lanes. What overlapped was people standing
  0.44 m beside the line and walkers 0.30 m from members standing in the walkway (item 5).
- [x] 5 bodies. `MOVE.keepApartM` 0.44 to 0.50 (figures4's floor). Walkers keep that from queue members too and only
  shoulder between two of them after being held 3 s (crowd.ts: queue members no longer have a 0.30 reach). A trip never
  ends inside a body width of someone standing (movement.ts last step: `apart` to walkers, `spotTaken` for standers;
  `standClear` steps back on arrival; `stopped` marks an arrival for the rest of the step). Queue: someone beside the
  person ahead goes round at the distance they are (was a standstill at 0.44 beside the line); two people entering a
  lane together walk in the order they stand (`keepLaneOrder`, was a pair 0.25 m apart for 24 m); the new head keeps the
  gap to the person just called (`calledToCounter`, `calledToRoom` passed to `stepQueue` as `lead`).
  Caught on the way: the first version of the last step asked a full body width to walkers as well, and leavers aimed at
  the same end of the exit held each other there (seed 103 without OmniFlow: 3897 pair-seconds, up to 20 people 0.30 m
  apart for two minutes). Test "lets people who all leave by the same part of the door go out one after the other".
  Pair-seconds of two stopped people under 0.5 m, 1500 s, before wave 4 to now (`node runbodies.mjs`): seed 7 none 454 to
  68, OmniFlow 280 to 112; 101 300 to 134, 193 to 67; 102 628 to 195, 442 to 199; 103 274 to 116, 242 to 130; 104 262 to
  79, 460 to 55. Left: see Known limits (people asked to make room beside a staff post).
- [x] staff route. staff.ts `wayToCounter`: corridor z -2.75 north of the checkout, past the head of the queue, lane x 14.3
  behind the counters. staffRoute.test.ts: 0.5 m clear of every queue place and post, both layouts, 9 starts, 3 counters,
  and of the people in line at seed 7's dispatch.
- [x] attendant post. layout.ts `FITTING_ATTENDANT_POST` (-13.9, -7.0): 1.36 m from the queue head, over 1 m from every
  queue place and door (was 0.67 m from the head).
- [ ] zone A to B movers: built, measured, taken back out (the lead's rule: out if any acceptance measure gets worse).
  As built: one parameter `SHOPPER.signMoveShare` 0.3, a shopper in A with the sign lit takes the remaining stops in B.
  Same engine with and without (11 seeds, OmniFlow arm, means): walkway blocked 48 to 56 s, pay wait 32 to 33, zone B
  over its limit 44 to 77 s, zone D 187 to 201, served 135.0 to 134.7 (worse); zone A over 491 to 445, zone C 581 to
  560, total over the limits 1304 to 1282, fitting wait 72 to 68 (better). At 0.15 (before the door fix): total 1306 and
  fitting wait 72, worse than without. Nothing of it is left in src/sim. Tables: .tmp/scratch/probe/zones-fix.txt (with),
  zones-final.txt (without).
- [x] 7 capture moment. Seed 7, manual: the walkway alert is first new at 972 s with 2 people past the checkout edge and
  10 in the queue; 2 to 3 until 994 s, 5 at 996 s, 7 from 1002 s (queue 15), alert still new, S02 check ok. Recipe
  change for src/harness/shots.ts (the lead's file): S02 `steps: [{ kind: 'run', seconds: 30 }]` (frame at 1002 s);
  S05 first step `{ kind: 'run', seconds: 30 }` in place of 6, then decide, then run 3 (frame at 1005 s: 7 in the
  walkway, queue 15, S4 on the route, S05 check ok). Probe capture.mjs.
- [x] `decline`. `StaffReply` gained 'decline': only from 'dispatched'; the task stays dispatched to the same person,
  `Incident.declined` (public) is true, the staff alert `task_not_accepted_60s` is raised at once, event 'declined';
  accept and the stand-in phones are ignored until the manager resends (declined false, next person) or dismisses the
  staff alert (task back to 'new', nobody reserved). Tests incidents.test.ts "a task that is declined on the phone" (7).

Verified 22:52 on the final engine (src/sim frozen for this wave from then): `npx vitest run` "Test Files 24 passed (24),
Tests 390 passed (390)"; `npx tsc --noEmit` exit 0; `node scripts/gate.mjs slop` passed; `node shots.mjs 7` all eight
REACHED (S01 and S02 at 972 s, S03 676, S04 841 frame 901, S05 972 frame 981, S06 1500, S07 723 frame 753, S08 865).
Not committed.

Probes (in .tmp/scratch/probe, bundle built with `npx rolldown ./entry.ts --file ./sim.mjs --format esm`): disp.mjs
(dispatch replay), relay.mjs (re-lay facts), bodies.mjs and runbodies.mjs (pairs closer than a limit, standing or walking),
qpairs.mjs (queue members too close), knot.mjs (who is held near the exit), near.mjs (who stands near a point),
flips.mjs (renames and measure changes on open alerts), capture.mjs (item 7), zones.mjs (11-seed table), shots.mjs.

## Status
- [x] wave 2, increments 1 to 4 and the lead's three corrections (stage 'pay', entrance story, no walking through
  ropes or people)
- [x] wave 3 item 1: zones over their limits. Zone D counts its own queue; acceptance todo is now a test (11 seeds)
- [x] wave 3 item 2: the entrance warning is early and its action starts at the door
- [x] wave 3 item 3: "verified" compares the rule's own measure before and after and records `improved`
- [x] wave 3 item 4: "Open counter 3" at the walkway alert checked: the roll-out is right (numbers below)
- [x] wave 3 item 5: doorway spacing, the fitting card count (correct as is), floor coverage (stays 1, measured)

Last runs (2026-12-08): `npx vitest run` 303 of 303, 0 todo; `npx tsc --noEmit` clean; slop gate passed. A repeat
run under load from other builds failed one test, the wall-clock one ("well under three seconds", 3351 ms); the
acceptance file alone then passed 29 of 29, and the same full run timed 633 to 4263 ms depending on load.

## Design as built (so a successor does not redo it)
- All console state lives under `world.control` (controlState.ts), plain data. `stepStore` (engine.ts) is the store
  alone and is what roll-out copies run; `stepWorld` (control.ts) adds sensing, uplink, observed picture, forecasts,
  then `tickIncidents` once per second and `stepJobs` every step. Baseline senses and forecasts but never acts.
- Rules (rules.ts): pay `queue_in_walkway_10s` (area W), lane `queue_spill_forecast` (pay stage, area D), browse
  `zone_a_over_capacity_20s`, fit `fitting_queue_4_for_30s`, enter `store_may_reach_capacity_5min` (action
  prepare_peak), staff `task_not_accepted_60s`. A waiting forecast incident is converted in place when the line
  reaches the walkway. reorganise_queue is only possible once the line is in the walkway (`not_in_walkway`).
- Roll-outs (rollout.ts): one job at a time, time-sliced: 56 store steps per live step while an alert waits, 24 for
  routine re-scoring. Changing the slice size moves decision times and with them every seed-7 number.
- 'ready': on arrival a posted person is in duty 'setup' (taskState 'working', incidentId still set, route empty).

## Wave 3 as built
- Zone D count (zones.ts measureZones): anyone in the checkout queue is counted in zone D wherever they stand, so
  the tail in the walkway is over the checkout's limit and no longer missing from every zone. `ShopperView.zone`
  is D for them. Camera W no longer counts queue members; passers-by in the walkway are still counted there.
- Entrance rule (rules.ts, RULES.enter): on when the store limit lies inside the 10 to 90 percent band of the
  5 minute forecast (top of band at or over 120, held 15 s); with a stale door count only the forecast itself
  counts. Clear when the top is back under 0.92 of the limit.
- prepare_peak (actions.ts peakParts): door host first, then counter 3, then the attendant; whichever part is
  possible. The host is an errand (`Errand` 'door', then duty 'host'), keeps the floor task, stands at
  `ENTRANCE_HOST` (layout.ts), and is not picked for postings, errands or room rounds while there.
- Holding the door (engine.ts admitArrivals, ENTRY in params.ts): with a host on the door and the store at its
  limit of 120, newcomers wait in `world.outside` in arrival order and come in one for each person who leaves.
  Shoppers are drawn at arrival whether or not they get in, so the random streams do not depend on the door.
  At demand scale 1 the store never reaches 120, so nobody is held; `entry.test.ts` uses demand scale 2.
- The door is the first job given up (actions.ts doorComesFirst, stepReleases): nobody holds it as the last person
  on the floor unless the store itself is at 0.9 of its limit. The host goes back when the warning has stayed
  clear 90 s, or at once when every other floor member has been posted.
- Doorway (engine.ts placeInDoorway): newcomers step in a pace (0.75 m) from everyone already in the opening, and
  only with the whole opening busy come in closer, never closer than a body width (0.46 m).
- Verdict (outcome.ts): the history keeps one symptom column and one measure column per rule (pay and lane:
  seconds in the walkway and queue length; browse: seconds over the limit and zone A count; fit: seconds with
  the symptom and the queue; enter: seconds with the symptom and people inside). `outcomeOf` compares the window
  before the action with the one after; `verdictOf` says improved when the symptom seconds fell, or on a tie when
  the peak fell. `Incident.outcome.improved` and the `verified` event carry it.

## Movement
- rails.ts: stanchion posts and belts per layout, same rules as src/scene/live/stanchions.ts (rails.test.ts compares
  them post by post). nav.ts builds one walkable map per layout (`navFor(layout)`) with the belts as thin fixtures.
- crowd.ts: neighbour grid and the no-overlap rule. Normal distance 0.50 m; 0.30 m while shouldering past (after 3 s
  held up); after 10 s held up, browsers and floor staff standing in the way step aside 0.1 m at a time. Queue
  members keep their place whoever comes and are kept off at the same distances; people in rooms are not on the
  floor. movement.ts is the steering on top of it.
- Joining: the straight line from behind its tail on the line itself; the serpentine at its mouth (open end of the
  last lane), then along the lanes (queues.ts laneStep). A member is called out of a queue only when nobody on the
  floor is within a body width (crowd.ts floorClearAt).
- Re-lay (checkout.ts setQueueLayout): the first seven places are shared and stay; everyone behind is outside the
  new ropes, leaves the queue, walks round as an ordinary walker and joins again at the join point, keeping the wait
  already served (`Shopper.rejoining`). Anyone standing where a belt goes up is moved clear of it.
- Marshal stands at (8.4, 5.9), on the walkway's inner edge. The zone corner (5.0, 5.0) blocks the way north to B.

## Measured (2026-12-08, seeds 7 and 101 to 110, means; `node zones.mjs`)
| | walkway blocked s | pay wait s | fit wait s | over limit A / B / C / D / total s | served |
|---|---|---|---|---|---|
| no OmniFlow | 539 | 69 | 134 | 622 / 0 / 719 / 429 / 1770 | 122.8 |
| OmniFlow | 48 | 32 | 72 | 491 / 44 / 581 / 187 / 1304 | 135.0 |

Total time over the limits is lower with OmniFlow at all 11 seeds (smallest margin 15 percent, seed 7). Without
zone D it is lower at 10 of 11. Zone means from 900 to 1100 s with OmniFlow: A 31.1 of 24, B 15.9 of 20,
C 10.0 of 8, D 10.2 of 12, 72.7 inside. Before wave 4 the same table read 558 / 71 / 123 / 1766 / 122.1 without
OmniFlow and 54 / 33 / 66 / 1303 / 134.8 with it. Fitting wait is up in both arms (123 to 134, 66 to 72); putting the
attendant back at the old post gives 71 and the old 0.44 m distance gives 72 (128 without OmniFlow), so neither
explains it: every movement change reshuffles each seed, and 11 seeds move this mean by several seconds.

## Known limits (measured)
- Zone A stays over its limit at the peak with OmniFlow. 80 percent of the head count there is people standing at
  racks (seed 7: 126 s standing and 29 s walking per person), which is the browse time the scenario feeds in, not
  a movement fault. Zones A and B have 44 places for 47 (mean) to 56 (seed 7) browsers at the peak, and the sign
  already fills B to its pause level of 17. The sign cannot bring A to 24 in this scenario.
- Zone C is at its limit by construction at the plateau: fitting demand is 8.1 rooms for 8.
- The entrance warning is raised in 7 of 11 seeds; in the other 4 the store peaks at 69 to 79 of 120. Its verdict
  is "no change" at seeds 7, 105 and 108: nothing in prepare_peak lowers the number of people in the store.
- Counter 3 at the walkway alert (seed 7, manual, alert at 998 s): predicted 293 s blocked, actual 296; re-laying
  the queue 53 against 48; nothing 299 against 300. Counter 3 serves 41 in 5 minutes against 29, but people stop
  turning away as the line shortens, so it stays at 9 to 14 and keeps crossing the walkway.
- Floor coverage stays at one. With two, the marshal cannot be posted while counter 3 and the attendant are out:
  seed 7 walkway 308 s against 435 s without OmniFlow (not halved), mean 91 s against 54 s.
- People asked to make room can end 0.30 m from another person who is standing and stay there: a browser at the
  rack beside the staff posts at (3.4, -6.8) and (-5.0, -0.4) (crowd.ts `stepAside` only refuses below 0.30 m).
  It is most of what is left under 0.5 m (seed 102 with OmniFlow: 130 of 199 pair-seconds). Not reproduced in a
  unit test yet, so not changed.
- Speed: a full 30 minute run takes about 1.0 s without OmniFlow and 2.9 s with it on this machine when idle.
  The "well under three seconds" test and the two long acceptance tests time out when other builds load the CPU.

## Commands
- `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp` before anything that runs node
- `cd E:/Ai/ainxt-research/omniflow && npx tsc --noEmit && npx vitest run`, then `node scripts/gate.mjs slop`
- Probe bundle (scratch, not in repo), from `.tmp/scratch/probe/`:
  `npx rolldown ./entry.ts --file ./sim.mjs --format esm`
  then `node shots.mjs 7` (the eight recipes), `node zones.mjs` (11-seed table per zone and peak means),
  `node enter.mjs` (entrance warning per seed and mode), `node early.mjs` (when each warning could first fire),
  `node counter3.mjs` (predicted against actual per option), `node stay.mjs` (time in zone A by activity),
  `node door.mjs` (spacing in the doorway), `node fitcount.mjs` (fitting card count against people in the lane),
  `node timeline.mjs 7 omniflow 30`, `node measure.mjs table|deck|s08|step|mc`, `node find.mjs 7 omniflow 1800`

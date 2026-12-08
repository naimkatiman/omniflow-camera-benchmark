# Engine progress (sensing, uplink, forecast, incidents, optimiser, policies, movement, entrance)

Briefs: cook/briefs/wave2-engine.md, then the wave 3 list from the round 2 findings. Owner paths: src/sim/**.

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
- crowd.ts: neighbour grid and the no-overlap rule. Normal distance 0.44 m; 0.30 m while shouldering past (after 3 s
  held up); after 10 s held up, browsers and floor staff standing in the way step aside 0.1 m at a time. Queue
  members and people in rooms are not solid. movement.ts is the steering on top of it.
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
| no OmniFlow | 558 | 71 | 123 | 641 / 0 / 684 / 441 / 1766 | 122.1 |
| OmniFlow | 54 | 33 | 66 | 503 / 66 / 560 / 173 / 1303 | 134.8 |

Total time over the limits is lower with OmniFlow at all 11 seeds (smallest margin 13 percent, seed 108). Without
zone D it is lower at 9 of 11 (not at 102 and 108). Zone means from 900 to 1100 s with OmniFlow: A 31.1 of 24,
B 16.2 of 20, C 10.0 of 8, D 9.8 of 12, 72.8 inside.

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

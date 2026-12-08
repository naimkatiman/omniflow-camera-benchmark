# Engine wave 2 progress (sensing, uplink, forecast, incidents, optimiser, policies, movement)

Brief: cook/briefs/wave2-engine.md. Owner paths: src/sim/** except types.ts, layout.ts, acceptance.test.ts.

## Status
- [x] increment 1: sensing + link + observed state + events
- [x] increment 2: estimators + forecast + state ladder
- [x] increment 3: rules + incidents + actions + roll-outs + policies, and the 'ready' reply
- [x] increment 4: unit tests (link, estimate, forecast, rules, actions, incidents, cloneStore, queues, rails, movement)
- [x] lead's correction 1: checkout incidents are stage 'pay'; forecast and walkway spill are one incident
- [x] lead's correction 2: entrance story tuned (see limits below)
- [x] lead's correction 3: nobody walks through a rope or through another person (see Movement)

Last full run: `npx vitest run` 270 of 270 (acceptance 28 of 28), `npx tsc --noEmit` clean, slop gate passed.
`node scripts/gate.mjs tests` fails with "no vitest json report": vitest 5.1.2 writes the json report to
`.vitest/json/output.json`, the gate script reads stdout. The report file itself says 270 of 270.

## Design as built (so a successor does not redo it)
- All console state lives under `world.control` (controlState.ts), plain data. `stepStore` (engine.ts) is the store
  alone and is what roll-out copies run; `stepWorld` (control.ts) adds sensing, uplink, observed picture, forecasts,
  then `tickIncidents` once per second and `stepJobs` every step. Baseline senses and forecasts but never acts.
- Rules (rules.ts): pay `queue_in_walkway_10s` (area W), lane `queue_spill_forecast` (pay stage, area D), browse
  `zone_a_over_capacity_20s`, fit `fitting_queue_4_for_30s`, enter `store_forecast_over_capacity_5min` (action
  prepare_peak), staff `task_not_accepted_60s`. A waiting forecast incident is converted in place when the line
  reaches the walkway. reorganise_queue is only possible once the line is in the walkway (`not_in_walkway`).
- Roll-outs (rollout.ts): one job at a time, time-sliced: 56 store steps per live step while an alert waits, 24 for
  routine re-scoring. Changing the slice size moves decision times and with them every seed-7 number.
- 'ready': on arrival a posted person is in duty 'setup' (taskState 'working', incidentId still set, route empty).

## Movement (correction 3)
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
- movement.test.ts runs seed 7 with OmniFlow to 1200 s, every step: closest floor pair 0.300 m, nobody within
  0.25 m of a post (closest 0.280), no step longer than 0.5 m.

## Known limits (measured, seed 7 unless said)
- Entrance story: baseline peaks at 88 inside (927 s); at 85 inside net inflow is 6.9 per minute; the 5 minute
  forecast peaks at 122 and is at or over 120 for about 10 s. The enter incident is raised in the omniflow arm
  (942 s, prepare_peak) and not in the manual arm. S08's state holds from 865 s for 264 s.
- "Over capacity strictly lower with OmniFlow" passes by 1 s at seed 7 (1620 against 1621). The serpentine keeps
  the queue inside zone D (capacity 12), which costs about 255 s there and cancels the gain in A and C. Across
  seeds 7 and 101 to 110 it is worse in 6 of 11. Every neighbouring parameter set tried fails that assertion.
  Any change to src/sim that moves a decision by a second can flip it.
- Speed: a store step costs about twice what it did before the no-overlap rule. Worst single step 15 to 20 ms on
  this loaded machine (6 to 9 steps of 7200 over 8 ms). runMonteCarlo over 30 seeds: 38 to 50 s.

## Commands
- `export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp` before anything that runs node
- `cd E:/Ai/ainxt-research/omniflow && npx tsc --noEmit && npx vitest run`, then `node scripts/gate.mjs slop`
- Probe bundle (scratch, not in repo; absolute paths are required):
  `npx rolldown E:/Ai/ainxt-research/omniflow/.tmp/scratch/probe/entry.ts --file E:/Ai/ainxt-research/omniflow/.tmp/scratch/probe/sim.mjs --format esm`
  then in `.tmp/scratch/probe/`: `node shots.mjs 7` (the eight recipes), `node measure.mjs table|deck|s08|step|mc`,
  `node sweep.mjs '[{}]'` (seed 7, three arms), `node find.mjs 7 omniflow 1800` (motion offences),
  `node motion.mjs 7 baseline`, `node latency.mjs`

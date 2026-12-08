# progress: motion5 (people and the engine), wave 5

## Needs from others

- **scene5 or lead, `src/scene/dims.ts` `FESTIVE`**: the lantern post at (6.6, 5.28) stands on the serpentine's south rope (rope at z = 5.3, posts at x = 5.5 and 6.9). The rope cannot move north: `stanchions.test.ts` keeps every rope 0.6 m from where queue members stand, and I tried it (0.45 m, test fails). Move the two north lantern posts off the rope, for example `x0: -4.4, x1: 4.4` (west of the checkout zone, x < 5) or `zNorth: 5.75`.
- **overlay5 or scene5 (Fitting rooms drawing)**: S06 baseline. The engine has 6 of 8 rooms in state `reset` (vacated, nobody has checked them), 1 free, 1 occupied, with 11 waiting. That is the "hidden capacity" story, not a drawing bug, but a `reset` room is drawn like an empty one. Draw `snap.fitting.rooms[i].state === 'reset'` so it reads as "not ready" (curtain half drawn, clothes left on the hook, an amber door mark). Occupied rooms: the occupant is in `snap.shoppers` with `phase === 4` (fitting) at the room centre; if the cubicle wall hides them from the camera side, the room needs a visible head or a closed curtain on the open side too.
- **ui5 / overlay5 (labels)**: new snapshot names, all set by the engine on every snapshot (typed optional only so `src/dev/fixture.ts` still compiles):
  - `snap.zones[id].waiting`: of the zone count, the people in that zone's queue (C: fitting lane, D: checkout line, A and B: 0). Equal to `snap.fitting.queue` and `snap.checkout.queue`.
  - `snap.zones[id].basis`: `'fill' | 'queue' | 'spill'`, what the state colour is read from. Fitting is `'queue'`: 11/8 with 4 waiting is amber, 12/8 with 11 waiting is red. Show "4 waiting" / "11 waiting" beside the count and the colours explain themselves.
  - `snap.fitting.inRooms`, `snap.checkout.atCounters`: the served part of the count. "13/12 in zone, 10 waiting, 2 at counters".
- **lead (`src/dev/fixture.ts`)**: add `waiting`, `basis`, `inRooms`, `atCounters` to the hand-built snapshot, then the four fields can lose their `?` in `src/sim/types.ts`.
- **lead (`src/harness/shots.ts`, `scripts/capture-motion.mjs`)**: see "For the lead" below (S05 recipe, walk-pay start, 10x stepping).

## Done

1. **S04, two men in one footprint** (`src/sim/fitting.ts`, test `src/sim/fittingWalk.test.ts`). Cause: the person called from the head of the fitting queue to a far room walked down the south side of the line, 0.49 m from each person in it. Now they step out onto the row of doors and walk along it. Closest pass is a full queue pitch (0.75 m).
2. **Re-lay clump** (`src/sim/checkout.ts`, `engine.ts`, `journey.ts`, `movement.ts`, `layout.ts`, `params.ts`, test `src/sim/relayWalk.test.ts`). Cause: everyone outside the new ropes set off in the same step, converged on one corner and wedged between the south rope and the marshal standing at (8.4, 5.9). Now they set off 1.5 s apart, front of the line first (`QUEUE.relayStaggerS`), keep one pace (`walk(..., paceMps)`), pass on the walkway side of the marshal (`walkRound`), and take their places in the order they stood in. Seed 7: last one back in line after 26.8 s (was 18 s, in reverse order, with a 4 s jam).
3. **Snapshot names** (`src/sim/types.ts`, `snapshot.ts`, test `src/sim/snapshotNames.test.ts`): see needs above. The same test file pins that an alert's age (`timeS - raisedAtS`) keeps running through a lost link and that the decision time is measured from the alert. That already held; nothing in the engine stops the age.

## Facts for whoever continues

- Probe kit: `.tmp/scratch/m5/` (`sh build.sh` rebuilds `sim.mjs`; `relay.mjs`, `relaypair.mjs`, `relaywho.mjs`, `events.mjs`, `state.mjs`, `s04.mjs`).
- `MARSHAL_POINT` moved from `staff.ts` to `layout.ts` (same value).
- Service time at the checkout is lognormal, mean 21 s, two counters: a customer leaves about every 10.5 s. "Somebody is served within any 5 s" is not true of the scenario and cannot be made true without changing its numbers. Life in a 5 s window has to come from the drawing.

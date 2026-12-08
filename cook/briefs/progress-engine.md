# Engine wave 2 progress (sensing, uplink, forecast, incidents, optimiser, policies)

Brief: cook/briefs/wave2-engine.md. Owner paths: src/sim/** except types.ts, layout.ts, acceptance.test.ts.

## State at start (verified)
- `npx tsc --noEmit` clean. `npx vitest run`: 70 of 84 pass, acceptance 14 of 28 (determinism + baseline groups).
- No partial wave 2 files from the earlier builder were found in src/sim (newest file there is 13:08, first-half tests).
- Seed 7 baseline: walkway blocked 502 s, pay wait 73 s, fit wait 161 s, over capacity 1332 s, served 119, peak inside about 75.
- Cost: one fixed step about 0.05 ms at peak crowd, a 300 s roll-out about 65 ms, full baseline run about 190 ms warm.

## Design decisions (so a successor does not redo them)
- All new state lives under `world.control` (plain data, clone safe). Roll-out clones run with `control.mode = 'rollout'` and skip the control layer.
- Sensors tick once per simulated second at the end of the fixed step; link arrival is quantised to the nearest fixed step.
- Series is the observed history; an outage freezes it and the backfill rewrites those samples with `backfilled = 1`.
- Scoring is time-sliced: a fixed number of clone steps per world step, started when a symptom first appears so options are ready when the on-delay ends.
- Baseline policy senses and forecasts but raises no incidents.

## Module plan
params (extend), rng (policy stream, Poisson), world (control state), events, sense, link, observe, estimate, forecast,
rules, actions, rollout, incidents, policy, control (per-step orchestration), snapshot (read from control), sim (decide, staffReply).

## Status
- [ ] increment 1: sensing + link + observed state + events (acceptance: uplink group, privacy)
- [ ] increment 2: estimators + forecast + state ladder (acceptance: forecast group)
- [ ] increment 3: rules + incidents + actions + roll-outs + policies (acceptance: manager loop, with OmniFlow)
- [ ] increment 4: unit tests, tuning (deck check, shot recipes), measurements

## Commands
- `cd E:/Ai/ainxt-research/omniflow && npx tsc --noEmit`
- `npx vitest run` and `node scripts/gate.mjs tests`
- Probe bundle (scratch, not in repo): `npx rolldown <scratch>/probe/entry.ts --file <scratch>/probe/sim.mjs --format esm` then `node <scratch>/probe/baseline.mjs 7 omniflow`

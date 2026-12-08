# Gates: OmniFlow AI festive store twin

OWNS: src/**, scripts/**, cook/**, docs/**, index.html, package.json, vite.config.ts, tsconfig.json

Scope: a working, visual-first 3D store twin for the OmniFlow pitch deck, with a tested deterministic engine, rendered stills for eight screen states, and independent critic scores at the bar.

- [ ] G0: this ledger states outcomes that can fail
  CHECK: node C:/Users/thinkpad/.claude/skills/unlazy/scripts/gate-lint.mjs GATES.md
  EXPECT: LINT OK
  EVIDENCE: pending

- [ ] G1: the whole project compiles with zero type errors
  CHECK: node scripts/gate.mjs typecheck
  EXPECT: typecheck gate passed
  EVIDENCE: pending

- [ ] G2: the engine meets its acceptance suite (determinism, surge, same-seed improvement, alert loop, forecast, simulated uplink, privacy)
  CHECK: node scripts/gate.mjs tests
  EXPECT: tests gate passed
  EVIDENCE: pending

- [ ] G3: the production bundle builds
  CHECK: node scripts/gate.mjs build
  EXPECT: build gate passed
  EVIDENCE: pending

- [ ] G4: shipped source is free of the banned patterns (em dash, uppercase transform, monospace, purple, console.log)
  CHECK: node scripts/gate.mjs slop
  EXPECT: slop gate passed
  EVIDENCE: pending

- [ ] G5: all eight shots render at 1920x1080 in a headless browser with no page errors and a non-blank frame
  CHECK: node scripts/gate.mjs stills
  EXPECT: stills gate passed
  EVIDENCE: pending

- [ ] G6: every shot stays inside its visible word budget
  CHECK: node scripts/gate.mjs words
  EXPECT: word budget gate passed
  EVIDENCE: pending

- [ ] G7: the peak-crowd scene holds 30 frames per second on the integrated GPU
  CHECK: node scripts/gate.mjs perf
  EXPECT: perf gate passed
  EVIDENCE: pending

- [ ] G8: fresh-context critics score every dimension of every shot at 9.9 or above (median, after calibration), logged in cook/ROUNDS.md
  EVIDENCE: pending

- [ ] G9: every stage and claim of the pitch deck is represented in the product or listed as left out, recorded in docs/DECK_COVERAGE.md and checked by a reviewer who did not build it
  EVIDENCE: pending

- [ ] G10: the user has seen the stills and approved them
  EVIDENCE: pending

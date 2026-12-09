# Gates: OmniFlow AI festive store twin

OWNS: src/**, scripts/**, cook/**, docs/**, index.html, package.json, vite.config.ts, tsconfig.json

Scope: a working, visual-first 3D store twin for the OmniFlow pitch deck, with a tested deterministic engine, rendered stills for eight screen states, and independent critic scores at the bar.

- [x] G0: this ledger states outcomes that can fail
  CHECK: node C:/Users/thinkpad/.claude/skills/unlazy/scripts/gate-lint.mjs GATES.md
  EXPECT: LINT OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=089b0e1d9fe918bd65679a95549d957b2d12ae9e972e26c3e57099fcc826743c; exit=0; EXPECT=matched; output-sha256=d3902e30851aadf0527f2fe599c6bed55963818bde29369c2e9c61cccce0f613; output-bytes=595; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G1: the whole project compiles with zero type errors
  CHECK: node scripts/gate.mjs typecheck
  EXPECT: typecheck gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=93483d7549d80b21843efabd6abd95fd6c98bddf8cacd4c4e8aa8ddbd232865c; exit=0; EXPECT=matched; output-sha256=d852ca0bdbf6cbff342091445fa4326655ccce6147f0bc125872ce9d15f328c9; output-bytes=40; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G2: the engine meets its acceptance suite (determinism, surge, same-seed improvement, alert loop, forecast, simulated uplink, privacy)
  CHECK: node scripts/gate.mjs tests
  EXPECT: tests gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=6d73f6681631989fdb1d21c16d835d21b12eb1fb3157497f1bc27ec1edf06d8b; exit=0; EXPECT=matched; output-sha256=cb57c0a7d642e4b5178f871907243d1b4e61e931e9a5395fc10332da506576bb; output-bytes=57; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G3: the production bundle builds
  CHECK: node scripts/gate.mjs build
  EXPECT: build gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=b18d791cd55cc3c14ca427e666dd8de1c3d06b793b2c9e1278d34a649cc1142f; exit=0; EXPECT=matched; output-sha256=e9e3c079e954d40a4dc7adcf1bd3d451a6045f7c4b097f8342e82fb714e33dc3; output-bytes=38; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G4: shipped source is free of the banned patterns (em dash, uppercase transform, monospace, purple, console.log)
  CHECK: node scripts/gate.mjs slop
  EXPECT: slop gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=efe3635164bcda113d1bbce35d3a4db4097a7be0b763968192f346421c1322b6; exit=0; EXPECT=matched; output-sha256=b113b85467bcc20988e13ed4f1ce15804167a01db0a20ddc3bee2e575c7a0437; output-bytes=61; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G5: all eight shots render at 1920x1080 in a headless browser with no page errors and a non-blank frame
  CHECK: node scripts/gate.mjs stills
  EXPECT: stills gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=6bb1f6656e0db6c0d10da866b389b7b70801ca6bf66e03da9ea844a5390081f3; exit=0; EXPECT=matched; output-sha256=5c5e2bc419df43e8389f14150aef11e0048f41ca30f46bbeb192812cd5f47ff5; output-bytes=70; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G6: every shot stays inside its visible word budget
  CHECK: node scripts/gate.mjs words
  EXPECT: word budget gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=9a8b1993bf7930939d18ec60ee335dc0b9d0571bbfdd55ab1dc1d5d91aa4500f; exit=0; EXPECT=matched; output-sha256=cf46916957bee01435336e541e08aedec426ed3cebdbec1b84843c16046c4684; output-bytes=68; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G7: the peak-crowd scene holds 30 frames per second on the integrated GPU
  CHECK: node scripts/gate.mjs perf
  EXPECT: perf gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=3ef2e8f5464cb14013876e5fce1f86e54286216991f2503a9ca0e2d7a483d6f2; exit=0; EXPECT=matched; output-sha256=5bb9a9e8ea6b76a4553168fba00175bbd6084bd12e7522b5ed1f68b9659ee70f; output-bytes=162; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [x] G7b: the baked sky light on disk matches the geometry the scene builds now
  CHECK: node scripts/blender-bake.mjs --check
  EXPECT: bake gate passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=9bcd22da3f060d952ab10334b6cc9d7c3a7c2b70731ee382cca99590a9975931; exit=0; EXPECT=matched; output-sha256=2dfca28b53fd483f640c4b1d843360fc290e01f961c091019290138a6db39d87; output-bytes=17; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow; path=d5214049183f/53 entries

- [ ] G8: fresh-context critics score every dimension of every shot at 9.9 or above (median, after calibration), logged in cook/ROUNDS.md
  EVIDENCE: pending

- [ ] G9: every stage and claim of the pitch deck is represented in the product or listed as left out, recorded in docs/DECK_COVERAGE.md and checked by a reviewer who did not build it
  EVIDENCE: pending

- [ ] G10: the user has seen the stills and approved them
  EVIDENCE: pending. 2026-12-09: the user asked for fixes to the dashboard and for the handset run (cook/ROUNDS.md, User feedback); that is direction, not approval of stills.

- [ ] G11: the five rebuilt pages share one shell, typeface and action colour, stay inside their word limits, fit a phone and load with zero errors (from the files, before publishing)
  CHECK: node scripts/sites-check.mjs
  EXPECT: sites check passed
  EVIDENCE: pending

- [ ] G12: the six published pages pass the same check, with the shell byte-identical in all three deployments
  CHECK: node scripts/sites-check.mjs --live
  EXPECT: sites check passed
  EVIDENCE: pending. Positive control 2026-12-08 21:20 against the pages as published before the rebuild: SITES CHECK FAILED: 49 problems.

- [ ] G13: fresh-context critics score every dimension of each rebuilt page and the consistency of the set at 9.9 or above (median), logged in cook/ROUNDS.md
  EVIDENCE: pending. Not met. 2026-12-09, dashboard round 9, three fresh judges on screenshots: investor 7.3, engineer 6.8, criteria judge 6.90 weighted (design: layout 8.0, colour 8.5, surfaces 8.0, charts 8.0, text 7.0, consistency 7.0). The scope since 2026-12-09 is two displays (the twin and the dashboard), not six pages. What holds the score down is evidence the page cannot make by itself: a phone on a 5G network, footage from a real store, a real store to validate against.

- [ ] G14: the rebuilt deck has at most 35 words a slide, every number on it is marked verified in scripts/deck/facts.json, and it is saved beside the original in the proof folder with refreshed product screenshots and an index
  EVIDENCE: pending

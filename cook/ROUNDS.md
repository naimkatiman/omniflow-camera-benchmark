# Cook ledger: OmniFlow AI festive store twin

Copy this to `cook/ROUNDS.md` at the start of a run. Keep the header current. Add one round entry per round, newest at the bottom. Label every number as measured or eyeballed.

Started: 2026-12-08 12:08 MPST
Time: floor 8h | cap none
Bar: layout 9.9 | light 9.9 | colour 9.9 | type, components, surfaces 9.9 | detail 9.9 | motion 9.9 | text economy 9.9 (scale 1 to 10, references 8.5)
Calibration offset: none (three critics agree within 1.0 on every dimension; no user estimate yet)
Usage: not readable from this session
Gate: stills approved no | final deliverable (dist build) not started
Best so far: none yet

## Decisions

Made without asking, one line each.
- 12:05 Stack is Vite, React, TypeScript, react-three-fiber, because JEV chose it at confidence 1.00 and the lead developer knows React.
- 12:05 Look is a bright architectural scale model with festive accents, because JEV chose it at 0.91 and the Mobbin references are light, full-bleed map products.
- 12:06 No Blender: it is not installed here and a system-wide install needs a yes. All geometry is made in code.
- 12:06 No paid image generation for 3D targets. Mobbin sets the interface bar, the art direction rubric sets the 3D bar.
- 12:08 Built in E:/Ai/ainxt-research/omniflow with a local git repo, nothing pushed.
- 12:10 The deck wins over the older research where they disagree on scope: five journey stages in one store, with the checkout spill into the walkway as the hero incident.
- 12:40 Blender is in after the user said to install it (supersedes the 12:06 line). Use: baked soft sky light on the static store, bevelled hero props, and Cycles target renders of each shot that give critics a 3D reference. Assets stay script-made (bpy), no downloaded models.
- 12:15 Compare mode shows two physical models side by side on the same table instead of a split screen, because it suits the scale-model idea and needs one camera.

## User feedback inbox

Exact words. Close an item only when a still or clip proves it.
- 12:00 "focusing on the ui/ 3d interactive ... instead of too many readeable text" | all rounds | open, proof: word budget gate
- 12:00 "your benchmark of 9/10 is to low compare to the reference. please proceed with loop until you hit 9.9/10" | all rounds | open
- 12:38 "install blender and keep looping until 9.9" | round 2 onward | open, proof: a still lit by the Blender bake plus a Cycles target render per shot

---

## Round 1 (13:47, 1.6h in, floor 8h)

Stills: cook/stills/r01/ | Side by side: cook/compare/r01/ | Commit: 7dbcfb8
State: first full picture. Model, live layers, interface and harness exist. Stills are from the hand-made fixture snapshot, not the engine: the engine's second half (sensing, uplink, forecast, incidents, optimiser) is not built, 14 of 28 acceptance tests pass.
Interrupted: a session restart at 13:08 cut off four of six wave 1 builders mid-polish (engine world, scene model, live layers, interface). Their code type-checks and was committed as is.
Measured: words per shot 29/30, 43/60, 37/40, 27/40, 33/50, 35/50, 41/45, 28/40 (all inside budget). Luminance std dev 46 to 65. Frame time mean 74.5 ms, p95 100.0 ms over 81 frames on the Arc 140T in headless capture: fails the 33.4 ms gate.
Own look (eyeballed, not decisive): figures are identical capsules; S05 phone is nearly empty; S06 compare shows 0% three times because both arms are the same engine; lanterns hide the queue in S02; device cards cover their own subject in S02 and S08.
Critic scores: pending, three fresh-context critics running in wave 2 (run wf_793f9dc8-998).
Wave 2 (launched 13:52, same run): engine second half; Blender static export, baked sky light and Cycles targets T01 to T08; frame rate and live-layer finish; interface fixes fed by the critics.
Resume if the session restarts again: Workflow with scriptPath .../workflows/scripts/omniflow-wave-2-wf_793f9dc8-998.js and resumeFromRunId wf_793f9dc8-998; otherwise read the newest files and tests as in this entry.
Next: integrate wave 2, real-engine capture as r02 with T references beside the stills, second critic round.
First critic back (critic 3, raw, range across shots): layout 6.4 to 7.8, light 6.7 to 7.0, colour 7.2 to 7.4, surfaces 6.8 to 7.6, detail 6.6 to 7.2, text 7.0 to 8.0. Would ship: no. Weakest: the 3D figures and light; interface is close to the R references.
Figures wave (launched 14:05, run wf_08ad0168-113, script .../workflows/scripts/omniflow-figures-wf_08ad0168-113.js): Blender-generated scale-model figures (public/models/figures.glb), instanced walk shader and contact shadows in src/scene/figures/, preview at /figures-preview.html, two critic and fix rounds. Not yet wired into src/scene/live: that is wave 3.
Round 1 critic medians (three fresh-context critics, raw, eyeballed by critics, median across shots): layout 7.0 | light 6.8 | colour 7.3 | type, components, surfaces 7.3 | detail 7.0 | text economy 7.7 | motion not judged. Per shot table and every gap: cook/critics-r01.md. All three: would not ship. Agreed causes: light on the model (smudged, striped, detached shadows, no contact shading, white on white), composition of close shots (S03, S04, S05, S08 crop the subject or waste a third of the frame, pills clipped or ghosted), capsule figures, empty staff phone (S05), comparison showing 0% (S06).
Second restart at 13:56 stopped wave 2 and the figures wave about four minutes in; only the critics had finished. Ultracode was switched off, so the relaunch at 14:30 uses five plain background builders with briefs in cook/briefs/wave2-*.md and progress files cook/briefs/progress-*.md: engine, blender (also owns light, shadow, floor, shell), perf (frame rate, live layers, pill safe area, adopts figures), ui (interface plus shot cameras), figures.
Not ours: public/analysis/, scripts/retail_analysis/, docs/plans/ and a link in src/ui/chrome/Landing.tsx appeared between 13:51 and 13:59 from another session. Left untouched and uncommitted.
Resume after another restart: read cook/briefs/progress-*.md, relaunch any builder whose brief is not finished with its brief file.
Third restart at about 14:40 stopped the five builders after 18 minutes. Their work was copied to E as it stood and checkpointed (c2eefba). At 15:00 all five were resumed with their own context through messages, not restarted. Perf builder's finding before the stop: the post chain is the cost (17 to 19 ms uncapped as found, 3.9 ms with occlusion and composer multisampling off; the scene itself is 129 draw calls and cheap), so it is writing a single-pass chain.
Wave 2 closed at 17:50: all five builders reported, every part committed (figures e6c678d, post chain 83ae834, cameras and phone 1a08890, bake and targets 54c07ce, engine e490001).

---

## Round 2 (18:05, 5.9h in, floor 8h)

Stills: cook/stills/r02/ | Side by side: cook/compare/r02/ (T Cycles target and R Mobbin references per shot) | Motion sheets: cook/motion/r02/ | Commit: 31956ce
State: first round from the real engine. All eight shot states reached at seed 7 (frames at 998, 998, 692, 976, 1007, 1500, 743, 865 s). Blender-made figures, baked sky light, hand-written post chain, cameras solved from the panel rectangles, staff phone with Accept and Ready, same-seed comparison with real numbers.
Measured (commands run by the lead, output quoted in the gate ledger): type check clean; 270 of 270 tests, acceptance suite 28; build passes; slop gate passes; 8 stills at 1920x1080 with no page errors; words per shot 26/30, 47/60, 40/40, 32/40, 43/50, 30/50, 44/45, 29/40; frame time mean 17.1 ms, p95 17.2 ms over 351 frames on the Arc 140T (round 1: 74.5 and 100.0); bake gate passes. Unlazy ledger: 9 of 12 gates met, unmet G8 critics, G9 deck review, G10 user approval.
Measured by the engine builder, not re-run by the lead (seeds 7 and 101 to 110, baseline against OmniFlow, means): walkway blocked 550 s against 65 s; checkout wait 71 s against 39 s; fitting wait 128 s against 81 s; served 122 against 132; total time over capacity 1337 s against 1341 s (worse in 6 of 11 seeds). Worst single engine step 15 to 20 ms against an 8 ms target; 30-seed comparison 38 to 50 s on one thread against a 20 s target.
Critic medians (three fresh-context critics, one on another model; their judgment, not measurement; median across shots): layout 7.30 | light 7.45 | colour 7.35 | type, components, surfaces 7.55 | detail 7.40 | text economy 7.60 | motion 6.5 across five sequences (walk-pay 6.6, walk-browse 6.9, store-10x 7.0, fly-to-pay 4.0, dispatch 5.1). Round 1 was 7.0, 6.8, 7.3, 7.3, 7.0, 7.7, motion not judged. Lowest shot medians: layout 6.8 (S04), light 7.0 (S06), detail 7.0 (S06). Table and every finding: cook/critics-r02.md.
Would ship: no from all three. Deciding reasons: Dispatch shows no effect in the store for 64 simulated seconds; "Walkway 0.0 m" beside a visible spill reads as a contradiction; the camera (no visible fly, close shots framed so the interface hides the subject).
Own look (eyeballed, not decisive): agreed with the critics on S04 and S08 framing, the receipt end values printing over each other (fixed before scoring), lanterns at head height.
Capture fault found afterwards: the fly-to-pay sequence left the shot preset on, which pins the camera, so that 4.0 scores the capture and not the camera. Recapture in round 3.
Next (round 3, weakest first): motion and the dispatch loop (stand-in phone accepts in manual mode, staff walks, stepper advances, sequence runs to the outcome; idle and eased queue motion; count hysteresis), then framing of S04, S08, S03, then one walkway figure with a label, festive red separated from state red, garland above head height, one marker per zone placed beside it, S07 outage picture.

## Round 3 (20:15, 8.1h in, floor 8h reached)

Stills: cook/stills/r03/ | Side by side: cook/compare/r03/ | Motion sheets: cook/motion/r03/ | Commit: 6c98619 (live at https://omniflow.m-naim.workers.dev/)
State: five builders worked the round 2 findings (a network drop killed all five mid-task; resumed, all finished). On screen: one marker per zone beside it, a drawn dispatch route with the staff walking it, held grey figures in an outage, one labelled walkway figure, per-rule words, a measured "Worked" or "No change" verdict, festive maroon apart from state red, garland above head height, contact shadows, figures that idle and step forward one at a time. Engine: OmniFlow now lowers time over capacity at all 11 seeds (queue members count in zone D wherever they stand; with zone D left out it is lower at 9 of 11); the entrance warning fires about two minutes before the peak with a host sent to the door.
Measured (commands run by the lead): type check clean; 307 of 307 tests, acceptance suite 29; build passes; slop gate passes; bake gate passes; 8 stills at 1920x1080 with no page errors; words per shot 23/30, 43/60, 38/40, 23/40, 43/50, 25/50, 37/45, 40/40; frame time p95 17.1 ms, mean 16.8 ms over 359 frames on a quiet re-sample (the sample taken straight after the Blender renders read p95 33.4 ms and failed the gate). Same commit re-verified in the clean checkout before publishing: type check clean, 307 of 307, build.
Critic medians (three fresh-context critics, one on another model; judgment, not measurement): layout 7.60 | light 8.05 | colour 8.00 | type, components, surfaces 8.05 | detail 7.90 | text economy 7.90 | motion 7.5 across five sequences (walk-pay 7.6, walk-browse 7.2, store-10x 7.5, fly-to-pay 7.9, dispatch 7.4 with a range of 4.8 to 7.9). Round 2 was 7.30, 7.45, 7.35, 7.55, 7.40, 7.60, 6.5. Lowest shot medians: layout 6.9 (S04), light 7.7 (S06), surfaces 7.5 (S06), detail 7.5 (S02), text 7.5 (S03, S07, S08). Table and every finding: cook/critics-r03.md.
Would ship: no from all three. Deciding reasons: what the store does after an action cannot be trusted (a follow-up alert with every option at 0:00, posts the queue does not visibly use); surfaces disagree about the state of the same zone; interface pieces cover their own subject and the model shows around the bottom bars.
Own look (eyeballed, not decisive): agree on S04 and on the pill over the sign in S03. The spill in S02 and S05 shows one person where the target shows five because the targets came from the fixture and the stills from the engine; the targets move to the live moment in round 4.
Next (round 4, in the critics' order): trust after an action; one stage state for every surface; framing and a canvas inset; the spill evidence; close-range figures and thin geometry. Brief: cook/briefs/wave4.md.

## Decisions (continued)

- 17:55 Total time over capacity is not a headline: over 11 seeds it is level, because the serpentine holds the line in zone D instead of the walkway. The comparison shows fitting wait in its place and the acceptance test asserts "not materially worse" (within 5 percent) instead of "lower", which had passed by one second.
- 17:55 The 30-seed comparison runs on up to four background threads, because on the page's own thread it held the interface still for about 40 s.
- 18:00 The deck's after-action dashboard (A 22/24, B 16/20, C 7/8, D 9/12) is not reproduced by the engine (measured means with OmniFlow acting: 30.9, 17.6, 14.4, 13.5). Not tuned to fit: reported as a gap in docs/DECK_COVERAGE.md.
- 19:40 User, verbatim: "other agent (codex) already build the landing page and deploy too cloudflare integrate with that...and make sure the tools we implement also go live with current development". Done: the store twin is the Worker omniflow (https://omniflow.m-naim.workers.dev/), which the Codex session first published at 14:29 from an older build. Commit 27f313e went live from a clean checkout (E:/Ai/ainxt-research/omniflow-live): tsc clean, 273 tests pass and 1 todo (two wall-clock tests failed in the full run on a loaded machine and passed when the file ran alone), build, then a browser check of the live site: start card, four links answering 200, analysis page rendering, app starting. Known flaw live: /favicon.ico answers 404.
- 19:40 The start card links to the checkout analysis (/analysis/), the camera benchmark, the mobile trial and the public landing page. The Codex files for the analysis (public/analysis, scripts/retail_analysis, its plan) are committed here unchanged on that instruction. The landing page itself belongs to a running Codex session: asked it by message to link to the store twin, did not edit its checkout.
- 19:40 Publishing rule from here: only a verified commit, only from the clean checkout, after each round that passes its gates. Wave 3 work in the tree is not live until then.
- 20:40 User, verbatim: "keep looping until 9.9 https://omniflow.m-naim.workers.dev/", "make all sync with each other", "imrpove the C:/Users/thinkpad/Desktop/OmniFlow Hackathon Proof 2026-12-08/", "improve the" landing, console and mobile trial URLs, "focusing on the ui/ 3d interactive ... instead of too many readeable text". The scope now covers six pages and the submission deck.
- 20:55 Found: the six pages use three looks (cream, green and serif with monospace eyebrows on the landing; green text pages for console, evidence and trial at 321, 271 and 111 words; blue sans on the twin). The landing's cream, eyebrow labels and monospace capitals are on this run's banned list. Decision: the twin's design system is the master. The other five pages are rebuilt onto it with one shared stylesheet and one page switcher element, byte-identical in all three deployments. Brief: cook/briefs/sites1.md.
- 20:55 The pages built by the Codex sessions live in the repo omniflow-camera-benchmark. All Codex sessions are idle and its landing work is merged (origin/benchmark bba5792). Work happens on a new branch feat/one-omniflow in a separate worktree (E:/Ai/ainxt-research/omniflow-sites); the Codex checkouts on D are not edited. Publishing to the Pages project and the uplink Worker follows the same rule as the twin: verified commit, clean tree. No push to GitHub without the user's go-ahead.
- 20:55 Proof folder: the deck there is 70 to 139 words a slide with one picture, and it is open in PowerPoint. Decision: build a second deck from a script (pictures of the product, at most 35 words a slide, caveats kept in the notes, every number traced in a facts file), save it beside the original under a new name, add refreshed product screenshots and an index. Nothing in the folder is overwritten or deleted. The CodeBuddy screenshots are original evidence and stay as they are.

## Round 4 (9 Dec 00:15, 12.1h in)

Stills: cook/stills/r04/ | Side by side: cook/compare/r04/ | Motion sheets: cook/motion/r04/ (re-captured at 00:05 on a quiet machine: walk-pay 5.5 s real) | Commit: 6a96cb6 (live at https://omniflow.m-naim.workers.dev/, version 40d945f0)
State: five builders worked the round 3 findings. On screen: one state per stage read by every surface, alerts only when an action beats doing nothing, a spill of seven people with three options that differ (4:32, 0:54, 5:00), receipts with ranges, staff routes that go round the counters, the page switcher in the top bar and on the start card.
Measured (commands run by the lead): type check clean; 390 of 390 tests, acceptance suite 29; build passes; slop gate passes; bake gate passes; 8 stills at 1920x1080, all reached, no page errors; words per shot 27/30, 47/60, 39/40, 27/40, 47/50, 26/50, 43/45, 39/40. Frame time: not measured on a quiet machine this round (the sample taken under load is void).
Measured by the engine builder over 11 seeds, means with OmniFlow acting, round 3 to round 4: walkway blocked 54 to 48 s; checkout wait 33 to 32 s; fitting wait 66 to 72 s; total over limits 1303 to 1304 s; served 134.8 to 135.0. Without OmniFlow: 539 s blocked, 1770 s over limits. Lower total with OmniFlow at all 11 seeds, smallest margin 15 percent.
Critic medians (three fresh-context critics, one on another model; judgment, not measurement): layout 7.90 | light 8.20 | colour 8.20 | type, components, surfaces 8.20 | detail 8.30 | text economy 8.25 | motion 7.4 across five sequences (walk-pay 6.6, walk-browse 7.4, store-10x 7.4, fly-to-pay 8.0, dispatch 7.7). Round 3: 7.60, 8.05, 8.00, 8.05, 7.90, 7.90, motion 7.5. Lowest still dimension 7.6 (S04 layout). Table and every finding: cook/critics-r04.md.
Would ship: no from all three. Deciding reasons: markers and cards cover the thing they report (staff tag under the Pay marker in S05, markers on walkers in S01, S03, S08, a card over the Sale sign in S02) and one marker hops; time is ambiguous ("Decision 6:07" counts up but reads as a deadline, "0:21 min", no units on the totals); at normal speed the checkout line is a still image while the hatch under it changes shape.
Own look (eyeballed, not decisive): agree with all three. The render itself is within half a point of the targets; the layer on top of it and the motion at 1x are where the points are.
Next (round 5): marker placement that never covers a person, a route or a tag, and never jumps; one time language; framing of S04, S08, S01; life in the queue at 1x; lamp spheres, thin lines, warm shade, heat strength. Brief: cook/briefs/wave5.md.

## Sites round 1 (9 Dec 00:15)

Screens: cook/sites/s01/ (79 shots, 6 sheets) | Sites commits: b67586a, 915a36a, f1e96a4, 48086dd, da4dc55 on feat/one-omniflow (local, not pushed) | Twin commit for the analysis page: a29e0d0
Live: Pages deployment 5e12737f on the production branch, trial Worker version 6a4d8033, twin 40d945f0. `node scripts/sites-check.mjs --live`: "sites check passed: 6 pages at 2 sizes, shell identical in 3 places (published)". The first run after the trial deploy read two shell files from the trial Worker as empty; nine fetches a minute later all returned 200 with full bodies and the re-run passed. Not reproduced, cause not established. The check now names a failed or empty response instead of hashing it.
State: one builder made the shared top bar, typeface and six-tile switcher; five builders rebuilt concourse, console, camera evidence, checkout analysis and mobile trial on the twin's tokens. Words at first load: 50, 95, 79, 102, 22 (limits 60, 110, 110, 110, 70).
Measured by the verifier: zero console errors and failed requests in every state, no overflow at 390, zero unnamed controls, a visible focus ring on every tab stop, relay tests 7 of 7, a real two-device trial session with 16 samples. check-landing failed on one line (the evidence page no longer shows the word Lisbon on screen); the line now checks the visible footage credit and that the filming place is still in the page: VERSION 22 PASS.
Critic medians (three fresh-context critics, one on another model): concourse 6 to 8, console 6 to 7.5, evidence 6.5 to 7.5, analysis 6 to 7.5, trial 6 to 7.5; consistency of the set 6.5 (6.5, 6.5, 5). Lowest 6. Table and findings: cook/critics-sites-s01.md.
Would ship: no from all three, for one reason: the chrome is one product (they put it at 9) but each page draws its own world. Five stages, five looks; five ways of drawing a person; four state icon sets; three rail vocabularies; five clocks; two different forecasts for the same lane decision.
Next (sites round 2): one world. The twin's store, figures, light and markers become a module every page loads, and one set of interface parts (state marks, marker pill, play bar, totals, rail, clock) replaces the per-page ones. Brief: cook/briefs/sites2.md.

## Decisions (9 December)

- 00:20 Published the first rebuild even though it scores 6 to 8: it passes the sync check, replaces three different looks, and the deadline is 10 December noon. Later rounds replace it.
- 00:20 One world, built from the twin's own source: a second build of the twin's scene code (store geometry, materials, light, figure crowd) as a plain three.js module with no React, copied into the shared shell beside the switcher. Reason: three critics independently named the five different 3D looks as the cap on every page, and a copy of the look drawn by hand per page would drift again.
- 00:20 The concourse keeps its own layout (stalls, two tills, walkway, entrance), as the user approved, but is rebuilt from the twin's parts and figures so it reads as the same mall. The console shows that same concourse scene in plan, not its own board. The analysis and the trial stand in the twin's checkout bay. The evidence page puts the tracked people on a floor board in the same style, with the camera frame as an inset.
- 00:20 One vocabulary for every page: state words Clear, Building, Spilling, Blocked, Uncertain with the twin's ring mark; markers read count, limit, state; simulated time is elapsed minutes and seconds over the total, measured data keeps its real timestamp; totals read Blocked, Wait, then one page-specific figure; the lane decision uses one model and one default on both pages that show it.
- 00:20 shell-demo.html stays out of the commits and is not published: it is a builder's sample sheet with sample values.

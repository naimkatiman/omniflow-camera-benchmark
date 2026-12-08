# Cook ledger: OmniFlow AI festive store twin

Copy this to `cook/ROUNDS.md` at the start of a run. Keep the header current. Add one round entry per round, newest at the bottom. Label every number as measured or eyeballed.

Started: 2026-12-08 12:08 MPST
Time: floor 8h | cap none
Bar: layout 9.9 | light 9.9 | colour 9.9 | type, components, surfaces 9.9 | detail 9.9 | motion 9.9 | text economy 9.9 (scale 1 to 10, references 8.5)
Calibration offset: none yet
Usage: not readable from this session
Gate: stills approved no | final deliverable (dist build) not started
Best so far: none yet

## Decisions

Made without asking, one line each.
- 12:05 Stack is Vite, React, TypeScript, react-three-fiber, because JEV chose it at confidence 1.00 and the lead developer knows React.
- 12:05 Look is a bright architectural scale model with festive accents, because JEV chose it at 0.91 and the Mobbin references are light, full-bleed map products.
- 12:06 No Blender: it is not installed here and a system-wide install needs a yes. All geometry is made in code.
- 12:06 No paid image generation for 3D targets. Mobbin sets the interface bar, the art direction rubric sets the 3D bar.
- 12:08 Built in d:/Ai/ainxt-research/omniflow with a local git repo, nothing pushed.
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

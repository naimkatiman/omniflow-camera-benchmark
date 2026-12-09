# Brief: dashboard round 3, evidence for every judging criterion (9 December, 15:30)

Round 2 is committed (6563768) and is the page you start from: `public/dashboard/`, notes in `cook/briefs/progress-dashboard2.md`, brief `cook/briefs/dashboard2.md` (everything there still holds unless this brief changes it).

## The owner's words

"cover all these: Judges will review submissions and shortlist the top 10 teams to pitch live on 10 December at EIP Hub. Four winning teams will be selected after the pitches. Judging covers problem-solution fit (20%), AI use (15%), 5G integration (15%), the working prototype and demo (35%), practical benefit and sustainability (10%), and presentation (5%)."

The owner also passed on an audit of the live site. Its points for this page:
1. "Watch this run" must reproduce the dashboard result, ideally opening just before the 17:53 walkway alert.
2. A judge can visit both displays and still miss the strongest AI and connectivity evidence. Put the camera evidence and the mobile trial beside the result. The camera benchmark is an honest AI demonstration: say when a supervisor should verify a count.
3. The twin labels its 31 ms link setting as illustrative, and a handset 5G trial has not been run. Show what the link does (how fresh a count is when it reaches the supervisor, what happens when updates stop) without claiming a measurement that does not exist.

## What each criterion gets on this page

| Criterion | Weight | On the dashboard |
|---|---|---|
| Problem-solution fit | 20% | already there: the sentence and "What OmniFlow did" |
| Working prototype and demo | 35% | already there: the recorded run; the button now opens the twin just before the walkway alert |
| AI use | 15% | new: what the camera model counted, tested on public footage, with its weak spot |
| 5G integration | 15% | new: the same run on each link the engine models, and how old a count is on each |
| Practical benefit and sustainability | 10% | new: same staff-hours in both runs, and counts sent instead of video |
| Presentation | 5% | the page itself: a judge finds each of these without help |

## Data: recorded, never typed

Extend `scripts/record-surge.mjs` and write the file again. Read the engine before settling the shape (`src/sim/types.ts` `LinkProfile`, `LinkView`, `Metrics`, `Incident`; `src/sim/params.ts` `LINK`, `FORECAST`; wherever the link profiles are defined). Do not edit `src/`.

- `links`: the OmniFlow arm of seed 7 once per link profile the engine has (`createSim({ seed, policy: 'omniflow', link })`), sampled as the other arms are. Per profile: its own label, round-trip time, jitter, loss and provenance text from the engine; the final walkway blocked time, waits and served; the age of the oldest count the supervisor sees (`snapshot().link.ageS`: typical and worst over the run); messages sent and lost; bytes sent and what video would have sent. The 5G profile must reproduce the main run's figures exactly; the recorder fails if it does not.
- If the engine can simulate an outage (`dropLink`), one extra run on 5G with one outage just before the walkway alert: how old the counts got, how long the back-fill took, and whether the alert still came in time. Leave it out if it cannot be read cleanly from snapshots, and say so.
- `camera`: copied by the recorder from `public/analysis/results.json` (key `camera`; that file is the output of the camera test in `scripts/retail_analysis/`): clip, credit, frames, labelled, predicted and matched crossings, the per-zone exact-frame counts and mean error, the caveat, the model and tracker versions. The recorder names the source file in the output and fails if the file is missing.
- If incidents carry the forecast that raised them (a spill probability, a lead time), record it per action. If not, leave it out.
- `--check` must still pass, and print one more line with the link and camera figures.

## The page

1. **Three proof chips on the first screen**, in the place of the "Same in both runs" line, each a link to its card below: AI ("Cameras count people: 2 of 2 crossings matched"), 5G ("Counts reach the supervisor N s old on 5G, M s on poor 4G", or whatever the recorded figures say most plainly), Same staff ("Same shoppers, same 6 staff"). One line at 1280 and wider. The numbers come from the file.
2. **An evidence band under the first screen** (the page now scrolls to it; the first screen keeps its layout, and at every desktop size the band's heading shows at the bottom edge so a judge sees there is more). Three cards:
   - **AI: the camera model.** What it is (the detector and tracker by name and version, from the file), what it was tested on (public footage, credited), what it got right (crossings matched, exact frames in the quiet zone) and where it is weak (exact frames and mean error in the busy zone), drawn, not written: two bars or a small chart. One line on what that means for the supervisor: a count from a crowded zone is marked uncertain and should be checked by eye before staff are sent. If actions carry their forecast, show that the alert came before the block. One link: "Camera evidence", `https://omniflow.m-naim.workers.dev/concourse/benchmark`.
   - **5G: the link.** A small table or chart of the link profiles: how old a count is on each and what the run's walkway figure became on each. The provenance of the link numbers is printed in the engine's own words, visibly ("illustrative", if that is what it says). No sentence may claim a measured 5G result. If the outage run was recorded, show it as one row. One link: "Mobile trial", `https://omniflow.m-naim.workers.dev/trial/`, described as the real two-device test.
   - **Benefit: same staff, less data.** Staff-hours in both runs (equal), shoppers served, and counts sent against the video they replace.
   If the data shows the link makes no difference to the result, or the camera is weak, the card says so. Honest numbers beat a clean story.
3. **The button** opens the twin just before the walkway alert: `https://omniflow.m-naim.workers.dev/?autopilot=1&autostart=1&at=<seconds>`, where the seconds are 30 before the `raisedS` of the action whose alert is the walkway one (computed from the file; without it, no `at`). The lead is adding `?at=` to the twin now. The label says where it opens ("Watch this run from minute 17", computed).
4. 390 px: chips stack or scroll sideways inside their own row without the page overflowing; the band's cards in one column after the button.

## Limits

- At most 260 visible words on the whole page. The first screen should not gain words: the chips replace a line.
- Links to other pages: the button, the two evidence links, the switcher. Nothing else.
- Same colour roles, type, cards and 13 px minimum as round 2. Charts need the dataviz skill; layout the frontend-design skill.
- Files: `public/dashboard/**` and `scripts/record-surge.mjs`. Do not edit `src/`, `public/shell/`, `public/analysis/` or any other page. Do not run the full test suite (the lead is working in `src/state`). Do not commit, push or publish.
- Progress file `cook/briefs/progress-dashboard3.md`. Scratch `.tmp/scratch/sites/dashboard3/`, screenshots of the first screen and of the band at 1440x900, 1280x720, 1920x1080, 390x844, plus a full-page capture at 1440 and 390.

## Before you report

Quote `--check` in full. Give every figure the new cards show beside the path in `surge.json` it comes from. Answer from your own first-screen screenshot alone: where is the AI, where is the 5G, and is anything claimed as measured that is simulated. List what is still weaker than a shipped analytics page at 8.5.

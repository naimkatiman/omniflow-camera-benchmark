# Brief: dashboard round 2, a judge gets it in 15 seconds (9 December, 13:20)

Round 1 is live at `https://omniflow.m-naim.workers.dev/dashboard/` (commit ba23ec0). Its data is right and its checks are green. Its judges were not convinced. Read `cook/briefs/dashboard.md` first for the owner's words, the data file, the shell and the rules: everything there still holds unless this brief changes it. Then read the round 1 verdicts in full: `cook/sites/s03/judges-round1.txt` (three critics, two first-look judges), `cook/sites/s03/duplicates-round1.txt`, `cook/sites/s03/verify-round1.txt`, and look at `cook/sites/s03/dashboard-firstload-desktop.png`, `-phone.png`, `-1280x720.png`, `-1920x1080.png` at full size.

## Round 1 scores

- First-look judges (they see only the first screen, desktop and phone): investor 6, engineer 5. Seconds to the main point: 25 and 40. The target is 15.
- Critics: layout 7.0 to 7.4, colour 7.6 to 8, surfaces 7.4 to 7.8, charts 6.3 to 6.6, text 7 to 7.4. None would show it to judges.

## What both first-look judges could not tell

1. What OmniFlow is or does. Nothing on the page says it.
2. What each number means: the unit (min:sec), whether it is per shopper or a total, per run or an average.
3. Whether the big numbers are one run or the 30 runs.
4. What the dot strips are. No scale, no key, dots overlap into chains.
5. What the chart shows: axis title "blocked", lines not labelled on the chart, action marks not tied to the list, action times that look like clock times.
6. "seed 7", "Counters 2/3", "Walkway limit 1.5 m": jargon.

## The page after this round

One screen at 1440x900 and also at 1280x720 (a projector), nothing below the fold at either. Reading order:

1. **Top bar.** Brand, "Dashboard", the Simulation pill, then Data and the switcher at the right. "30 min, seed 7" goes.
2. **The answer as one sentence**, the largest text on the page, written from the data at load time. It says what OmniFlow does, that this is simulated, and the result. Shape: "OmniFlow alerts staff before queues block the store. In a simulated 30-minute sale surge the walkway was blocked 77% less and 16% more shoppers were served." The percentages are the cards' own figures. If a figure is not better in the data, the sentence says what the data says.
3. **One line of what was held the same**, in plain words, replacing the Inputs card: same shoppers, 6 staff, 2 of 3 counters open at the start, 8 fitting rooms, arrivals peaking at 15 a minute. Read from `surge.json`.
4. **Four figure cards, and they are the measure switch.** Choosing a card shows its measure in the chart (radio group, arrow keys, visible selected state). Each card:
   - the measure with its meaning in words: "Walkway blocked", "Checkout wait, average per shopper", "Fitting-room wait, average per shopper", "Shoppers served in 30 minutes"; durations carry "min:sec" once per card;
   - the pair in words, not symbols: the OmniFlow value large with "with OmniFlow", the other value beside it with "without";
   - the change in words: "77% less", "16% more";
   - the 30 other runs as **30 pips, one per run**, sorted: OmniFlow better (filled blue), level (neutral), worse (a different shape, so colour is not the only carrier), with the count in words ("Better in 28 of 30 other runs", "29 of 30, 1 worse"). Pointing at or focusing a pip shows that run's two values. The dot strips go.
   The cards and the chart above them are marked as "this run"; the pips as "30 other runs". A judge must be able to say which numbers are one run and which are thirty without touching anything.
5. **The chart of the chosen measure over the 30 minutes, ending at the card's own number.** Walkway blocked so far, average checkout wait so far, average fitting-room wait so far, shoppers served so far. The recorder already steps each arm in 10-second samples (`recordArm` in `scripts/record-surge.mjs`): record `snapshot().metrics` values for these at each sample, and have the recorder fail if the last sample differs from the final metric. The queue-length and people-in-store series leave the page (the twin's timeline already draws people in store).
   - Both lines labelled at their right ends with name and end value ("Without OmniFlow 7:03", "With OmniFlow 1:38"). No separate legend.
   - The gap between the lines is shaded: that area is the saving.
   - A real axis title with the unit ("Walkway blocked so far, min:sec"). Time axis 0, 10, 20, 30 with "minutes into the run".
   - Action marks numbered 1, 2, 3 on the OmniFlow line, at the same moment the twin's timeline marks them (`actionedS`, see `src/ui/chrome/Timeline.tsx`), in step with the list.
   - Crosshair reading both lines; keyboard as before.
6. **What OmniFlow did**, beside the chart: the three actions, numbered as on the chart, alert then action in plain words ("Zone A blocked: sent shoppers to Zone B"; use the twin's own words from `surge.json` for alert and action names), time as minutes into the run in a form that cannot be read as a clock time.
7. **One button to the simulation**: "Watch this run", `https://omniflow.m-naim.workers.dev/?autopilot=1&autostart=1`. A second builder is adding `?autopilot=1` to the twin in this round so the button plays the recorded run, not the manual mode. It stays the only link to another page besides the switcher.

At 390 px: the sentence, the same-in-both line, cards two by two (pips in two rows of 15), the chart, the actions, the button. Nothing off either edge.

## Defects from round 1 to close

- 1280x720: chart and button below the fold. 1920x1080: 160 px hole above the button, type stays small. The layout fills the viewport at 1280x720, 1440x900 and 1920x1080.
- Action marks vanish after a resize: every resize re-creates them under `is-late` and replays the delayed pop (`dashboard.css:405`, `dashboard.js:291,313`).
- A mark's focus ring covers a time-axis label.
- Phone tab order differs from the order on screen.
- Failed load: two Data controls and no way forward. One message in plain words, one Retry button, nothing else pretending to work.
- Smallest text on the page is 13 px on desktop and phone. Tooltips included.
- Names agree with the twin: "Checkout queue", "Fitting queue" where a queue is named at all; the arms are "Without OmniFlow" and "With OmniFlow" (the twin's labels are being changed to match).

## Limits

- At most 150 visible words at first load (was 110). Labels, numbers and the one sentence. No paragraph.
- Every number still has one home. The sentence may repeat two of the cards' percentages; nothing else repeats.
- Files: `public/dashboard/**` and `scripts/record-surge.mjs`. After the recorder changes, write the file again with `--out` and quote `--check`.
- Colour roles unchanged: blue is OmniFlow and the primary action, neutral is the other arm, red only for blocked or worse.
- Progress file `cook/briefs/progress-dashboard2.md`. Scratch `.tmp/scratch/sites/dashboard2/`, with screenshots of every state at 1440x900, 1280x720, 1920x1080 and 390x844.

## Before you report

Open your own first-load screenshots at 1440x900 and 390x844 and answer the five first-look questions from the picture alone: what was simulated, what the product changes, by how much, one run or many, real or simulated. If any answer needs a second look, the page is not done. Then list what is still weaker than a shipped analytics overview page at 8.5.

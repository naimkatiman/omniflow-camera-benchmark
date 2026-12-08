# Research requirements for the OmniFlow build

Distilled from the 44 research files one folder up. Each line names its source file.

## ops-ux

### Requirements
- [verified] Alert on a sustained symptom with a recommended action attached (e.g. queue spilling into the through-route for N seconds), never on raw counts. Counts stay on the console only.
  - Why: Frequent non-actionable alerts make operators skim or ignore real ones; every alert must be actionable and urgent (Google SRE, confirmed by both verifiers).
  - Source: research__ops-ux-alerting.json (finding 7); verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json
- [reported] One open incident per zone, updated in place as it evolves. Never emit a new alert per frame or per count change.
  - Why: A stream of per-change alerts is itself alert fatigue. The files derive this from the Telegram group limit, but state it as the correct design regardless of transport.
  - Source: research__ops-ux-alerting.json (finding 3, recommendations); brief__ops-ux-alerting.json
- [reported] Use one alert object with one state machine: NEW -> DECIDED (DISPATCHED | WATCHING | DISMISSED) -> ACCEPTED (first staff member to tap owns it, name shown) -> VERIFIED (QUEUE_CONFIRMED | NOT_A_QUEUE | CANT_TELL) -> ACTIONED -> CLEARED.
  - Why: Gives acknowledge, escalate and close-out a single visible lifecycle that the 3D twin, alert card and timeline can all render from the same state.
  - Source: research__ops-ux-alerting.json (recommendations); brief__ops-ux-alerting.json
- [weak] Escalation is timeout-driven: no decision -> re-notify and escalate to duty manager; no accept -> re-broadcast to the staff group; WATCHING auto-returns to the supervisor. All timeout values must be labelled tunable.
  - Why: The files give 45 s / 60 s / 60 s as unsourced starting points, not evidence. Both the brief and the reality verifier call them made-up starting values.
  - Source: research__ops-ux-alerting.json (recommendations, openQuestions); brief__ops-ux-alerting.json; verify__ops-ux-alerting__reality.json
- [reported] Alert card carries six fields in fixed order: what + where, evidence (snapshot plus highlighted zone on a mini floor plan), numbers, confidence stage, recommended action, running stopwatch. Three buttons: Dispatch, Watch 60 s, Not a problem.
  - Why: This is the evidence package that goes with a recommendation. The UI must also show which rule fired.
  - Source: research__ops-ux-alerting.json (recommendations); brief__ops-ux-alerting.json
- [verified] Show confidence as three named stages (High / Likely / Uncertain), never a raw percentage, and let a conservative binary trigger decide whether the alert fires. Present the stages as a UX label only.
  - Why: Zirk et al. 2020: a 3-stage alarm did not beat a liberal binary alarm; only the 4-stage and the conservative binary alarm did, and conservative binary had the fewest joint misses. A raw percentage invites a calibration argument.
  - Source: verify__ops-ux-alerting__corroborate.json (verdict 11, extraFindings); verify__ops-ux-alerting__reality.json; brief__ops-ux-alerting.json
- [verified] Each zone carries a separate data-quality state GOOD | UNCERTAIN | BAD. In UNCERTAIN (blocked view), render hatch pattern + '?' + state word, withhold the dispatch recommendation, and ask for a camera check instead of guessing.
  - Why: OPC UA defines Good / Uncertain / Bad and requires clients to check status before using a value; Bad results must never be used. Confirmed by both verifiers.
  - Source: research__ops-ux-alerting.json (finding 12); verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json; brief__ops-ux-alerting.json
- [verified] Make floor-staff verification a first-class step with three verdicts (confirmed queue, not a queue, can't tell), framed as 'verified response'.
  - Why: US cities requiring verification before dispatch saw about 90% fewer alarm calls. Both verifiers confirm the figure but require it be shown as a dated cross-domain analogy.
  - Source: research__ops-ux-alerting.json (finding 9); verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json
- [reported] Enforce and display a live alerts-per-hour count against a budget, with dedupe per zone.
  - Why: Volume cap is the direct alert-fatigue control. The brief sets a target of about 6/h and says 12/h may only be cited as a process-industry long-term average ceiling.
  - Source: brief__ops-ux-alerting.json; verify__ops-ux-alerting__corroborate.json (verdict 8); verify__ops-ux-alerting__reality.json
- [weak] Trigger uses on-delay, off-delay and hysteresis (raise on sustained overlap, clear only after a longer period below a lower threshold), with the thresholds labelled tunable.
  - Why: Stops chattering alerts. The 25% / 10 s raise and 10% / 30 s clear values are unsourced design starting points.
  - Source: research__ops-ux-alerting.json (recommendations, openQuestions); brief__ops-ux-alerting.json
- [reported] Stamp every event from one clock into an append-only log {incident_id, type, actor, server_ts_ms, capture_ts_ms, payload}. Types: obstruction_onset, detected, alert_raised, delivered, seen, decided, accepted, verified, actioned, cleared. Derive all KPIs from it.
  - Why: Mixed client clocks give negative or absurd decision times. In the demo the simulation clock plays this role, and capture_ts_ms versus server_ts_ms is what makes the simulated 5G delay a number on screen.
  - Source: research__ops-ux-alerting.json (recommendations, pitfalls); brief__ops-ux-alerting.json; verify__ops-ux-alerting__reality.json
- [verified] Decision time counts only an explicit decision tap (Dispatch / Watch / Dismiss). Timeouts and auto-escalations are excluded from the median and reported as a separate count; 'accepted' stays its own event.
  - Why: PagerDuty's MTTA definition: only explicit acknowledgement counts; reassign, resolve and escalation do not. Confirmed by both verifiers.
  - Source: research__ops-ux-alerting.json (finding 13); verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json
- [reported] After an intervention is actioned, render a before/after panel (overlap seconds and peak queue length), and mark the intervention as a vertical marker on the trend with the alert window shaded.
  - Why: This is the outcome evidence for a recommendation and maps directly onto the demo's same-seed baseline versus optimised comparison.
  - Source: research__ops-ux-alerting.json (recommendations)
- [reported] Every floor verdict is a label: show per-zone precision = confirmed / (confirmed + not-a-queue) and a threshold-change suggestion card with Approve / Keep. A human approves every threshold change and the change is logged.
  - Why: Auto-tuning thresholds from dismissals without approval can suppress true alerts.
  - Source: research__ops-ux-alerting.json (recommendations, pitfalls); brief__ops-ux-alerting.json

### Numbers

| Name | Value | Unit | Status | Source |
|---|---|---|---|---|
| Alert budget target per supervisor (design target; reality verifier says this figure has no source in the track, research attributes it to an unopened Yokogawa summary) | 6 | alerts per hour | hypothetical | brief__ops-ux-alerting.json; research__ops-ux-alerting.json; verify__ops-ux-alerting__reality.json |
| Maximum manageable alarm rate per operator, long-term average in process plants (not an instantaneous hard cap, not a retail standard) | 12 | alarms per hour | verified | verify__ops-ux-alerting__reality.json; verify__ops-ux-alerting__corroborate.json; research__ops-ux-alerting.json |
| Alarm flood start, EEMUA 191 only | >10 new alarms in 10 | minutes | verified | verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json |
| Alarm flood end, EEMUA 191 only | <5 alarms in a 10 | minute interval | verified | verify__ops-ux-alerting__corroborate.json |
| Drop in alarm calls after verified response (US burglar alarms, 2007 guide, data about 1999-2005; measures dispatches, not false triggers) | about 90 | percent | verified | verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json; research__ops-ux-alerting.json |
| Share of US police burglar-alarm calls that are false (same source and caveats) | 94 to 98 | percent | verified | verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json |
| No-decision timeout before re-notify and escalation to duty manager (unsourced starting value) | 45 | seconds | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |
| No-accept timeout before re-broadcast to staff group (unsourced starting value) | 60 | seconds | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |
| WATCHING state auto-return (unsourced starting value) | 60 | seconds | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |
| Raise threshold: queue overlap of passage width (unsourced starting value) | >=25 | percent of passage width | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |
| Raise on-delay (unsourced starting value) | >=10 | seconds | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |
| Clear threshold: queue overlap of passage width (unsourced starting value) | <=10 | percent of passage width | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |
| Clear off-delay (unsourced starting value) | >=30 | seconds | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |
| Confidence stages on the alert card (High / Likely / Uncertain; UX choice, not proven better) | 3 | stages | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json; verify__ops-ux-alerting__corroborate.json |
| Alert card fields in fixed order, with three action buttons | 6 | fields | hypothetical | research__ops-ux-alerting.json |
| KPI strip tiles (time to alert, decision time, dispatch-to-verify, obstruction duration), plus false and missed alert counts | 4 | KPIs | hypothetical | research__ops-ux-alerting.json |
| Before/after comparison window around the intervention | 2 | minutes each side | hypothetical | research__ops-ux-alerting.json |
| Floor plan share of a single 16:9 no-scroll supervisor screen | 55 | percent of screen width | hypothetical | research__ops-ux-alerting.json |
| Wall-mode legibility test distance on a real TV | 3 | metres | hypothetical | research__ops-ux-alerting.json |
| Feedback-loop example: suggested persistence change after 3 of 5 alerts were standing groups | 10 to 15 | seconds | hypothetical | research__ops-ux-alerting.json; brief__ops-ux-alerting.json |

### Interface implications
- Zone state in the 3D twin must never be colour-only: pair colour with icon, pattern or shape and a state word (WCAG 1.4.1). Reserve colour for abnormal zones on a neutral gray scene. (research__ops-ux-alerting.json, brief__ops-ux-alerting.json)
- UNCERTAIN gets its own visual: hatch pattern plus '?' on the zone, no recommendation shown, a prompt to check the camera. It is a data-quality state, separate from the alert state. (research__ops-ux-alerting.json, brief__ops-ux-alerting.json)
- At most one alert card per zone, mutated in place through its states. With four zones the console never shows more than four open incidents. (research__ops-ux-alerting.json)
- The alert card shows a running stopwatch from delivery that freezes on the decision tap and prints the result (e.g. 'Decided in 6.2 s'); the KPI strip shows session medians. (research__ops-ux-alerting.json, brief__ops-ux-alerting.json)
- Evidence on the card is visual first: highlighted zone, three numbers (waiting count, percent blocked, seconds sustained), a stage word, one recommended-action line, and which rule fired. This fits the low-text brief. (research__ops-ux-alerting.json)
- Layout from the files: single 16:9 screen, no scrolling, spatial view about 55% left; right column is active alert card, then trend with shaded alert window and intervention marker, then event timeline (time, event, actor); KPI strip on top. (research__ops-ux-alerting.json)
- Show a live alerts-per-hour counter against the budget on the console, and an alert-quality scorecard: precision from staff verdicts, missed alerts, alerts per hour, median decision time. (research__ops-ux-alerting.json, brief__ops-ux-alerting.json)
- Show capture-to-server latency beside time-to-alert so the 5G delay is a number on screen, labelled simulated. (research__ops-ux-alerting.json, brief__ops-ux-alerting.json)
- Threshold suggestions appear as a card with Approve / Keep, and the approval is written to the visible event history. No silent auto-tuning. (research__ops-ux-alerting.json)
- Demo sequence the files prescribe: calm state with zero alerts; spill with stopwatch and Dispatch; staff accept and verify, then before/after panel; false-alarm case with precision counter and threshold suggestion; blocked camera to UNCERTAIN. (research__ops-ux-alerting.json, brief__ops-ux-alerting.json)

### Claims that must not be made
- Do not present 12 alarms per hour as a hard cap or as mandated by standards. It is a long-term per-operator average from process-plant control rooms, usable only as an analogy. (brief__ops-ux-alerting.json killedClaims; verify__ops-ux-alerting__corroborate.json)
- Do not present the 6 per hour target as sourced. The reality verifier says it has no source in this track. (verify__ops-ux-alerting__reality.json)
- Do not present the trigger thresholds (25% / 10 s, 10% / 30 s) or the timeouts (45 s, 60 s, 60 s) as sourced or validated. They are design starting points and must be labelled tunable. (research__ops-ux-alerting.json openQuestions; brief__ops-ux-alerting.json; verify__ops-ux-alerting__reality.json)
- Do not claim the three-stage confidence label is proven to work better. In Zirk et al. 2020 the 3-stage alarm did not beat a liberal binary alarm. Present it as a design choice. (verify__ops-ux-alerting__corroborate.json; brief__ops-ux-alerting.json)
- Do not show a raw confidence percentage (e.g. 73%). (research__ops-ux-alerting.json pitfalls; brief__ops-ux-alerting.json)
- Do not cite the 90% verified-response figure without year and context, or as a mall or retail statistic. It is US burglar alarms, 2007 guide, and measures fewer dispatches, not fewer false triggers. (brief__ops-ux-alerting.json; verify__ops-ux-alerting__reality.json)
- Do not quote any false-alarm rate for retail or mall video analytics, and do not quote vendor 95 to 97 percent false-alarm reduction claims as fact. No peer-reviewed figure was found. (research__ops-ux-alerting.json pitfalls and openQuestions; brief__ops-ux-alerting.json)
- Do not attribute '27-520 cameras per operator' or the monitor-count accuracy drop (83% at 4 monitors, 64% at 16) to Stainer et al. 2013, and do not present the 1973 accuracy data as current. Sources are Gill and Spriggs 2005 and Tickner and Poulton 1973. (brief__ops-ux-alerting.json killedClaims; both verify__ files)
- Do not present the 'operators shut analytics off entirely' statement as a study. It is a vendor anecdote with no data. (verify__ops-ux-alerting__corroborate.json; verify__ops-ux-alerting__reality.json)
- Do not claim a button press or acknowledgement carries its own trustworthy timestamp from the client or the messaging platform. All times come from the receiving clock. (brief__ops-ux-alerting.json killedClaims; both verify__ files)
- Do not claim thresholds tune themselves automatically from staff dismissals. Every change needs a logged human approval. (research__ops-ux-alerting.json pitfalls; brief__ops-ux-alerting.json)
- Do not show simulated latency without the 'simulated' label. (research__ops-ux-alerting.json ideas; brief__ops-ux-alerting.json ideas)

## playbook

### Requirements
- [verified] Build one centre only: one scenario, one alert type, one operator action, one failure case, and a one-sentence identity a judge can repeat. No multi-page analytics dashboard, login, settings, multi-site view or chatbot add-on.
  - Why: Projects with 'three features and no center' lose at panel deliberation because judges recall entries by a one-line identity (claim winning-playbook-5, confirmed by both verifiers; the 'even when technically stronger' part is single-source).
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__corroborate.json
- [reported] Script the demo as the organiser's sequence and build nothing outside it: normal flow, queue spill, operator action with before/after numbers, one failure case, then a statement of what data is retained and why.
  - Why: The research maps this sequence to the 35% prototype criterion wording ('working core task, clear user flow, how the prototype responds when conditions change'). Neither verify file checked the organiser sequence itself.
  - Source: d:/Ai/ainxt-research/research__winning-playbook.json
- [verified] The core logic (detection, queue-spill logic, alerting) must compute live in the deployed app on seeded input. Only the LLM recommendation text and the 5G layer may be cached or simulated, behind visible labels. A fully precomputed replay is fallback only.
  - Why: Both verifiers flag the fully precomputed replay as the biggest risk: AngelHack says judges detect and penalise a mocked core feature, which puts prototype 35% plus AI 15% at risk. JetBrains judges endorse mocking only slow or external calls.
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__source.json
- [reported] Show a persistent per-component LIVE / REPLAY / SIMULATED 5G badge on screen, placed where each component appears. Never show unlabelled synthetic data.
  - Why: The research states the AI NXT rules require simulations to be labelled. The Zukki precedent (label each part where it appears) is confirmed as real, but verifiers note there is no evidence it affected scores.
  - Source: d:/Ai/ainxt-research/brief__winning-playbook.json
- [reported] Expose one live parameter (queue-length threshold or lane count) that visibly changes outputs on stage.
  - Why: The Zukki team admits its replay supports only the recorded scenario. The source verifier says to expect a judge asking 'what if I change X' and to have one parameter that changes live outputs.
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__source.json
- [weak] Provide a one-click 'Reset demo' control that returns the app to its start state, and hardcode the golden demo path.
  - Why: Needed for repeated rehearsal runs and recovery on stage. Hardcoding the demo path is an AngelHack tip (unquantified vendor content); the Reset button is the team's own recommendation.
  - Source: d:/Ai/ainxt-research/brief__winning-playbook.json
- [verified] Working software must be visible early: the pitch plan puts a 10-second clip of the real prototype on the Problem slide so it is on screen by about 0:30. The app's first view must show the product working, not explanation.
  - Why: One JetBrains x Codex judge (Jono Bacon) uses a rule of about 90 seconds. Both verifiers confirm the quote but mark it as a single judge's heuristic. Microsoft tip 5 corroborates only 'dive right in and show your app'.
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__corroborate.json
- [weak] The public URL must stand alone for shortlist judges: no sign-in, a landing panel of three lines (what it is, what to click, what is real versus simulated), a 'Play queue-spill scenario' button, the embedded video, and the real-versus-simulated table. Test in incognito on mobile data from a fresh phone.
  - Why: The research says the Top 10 are picked from the submission before anyone pitches, and that no sign-in is a submission rule. Verifiers could not check AI NXT's shortlist details; the sister Tencent event did pick its Top 8 from online submissions.
  - Source: d:/Ai/ainxt-research/research__winning-playbook.json
- [verified] Show the one failure case as the system adapting to changed conditions (an 'uncertain, staff please verify' state), not as a confession. Keep limitations to one line on screen; detail goes in Q&A and the deck.
  - Why: Microsoft tip 12 says not to spend pitch time on what failed, while JetBrains judges say talking around a missing feature is detected. The corroborating verifier resolves it as one-line honesty plus a designed failure response. It also serves the rubric line on responding when conditions change.
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__corroborate.json
- [weak] End the demo on one large before-versus-after scoreboard number from the seeded run (the files name walkway-overlap seconds and queue length before versus after the second lane opens).
  - Why: Research idea: a single number as the takeaway. With every team expected to have a working dashboard, the measured before/after and the failure case are what most teams skip. No verifier evidence that it affects scores.
  - Source: d:/Ai/ainxt-research/research__winning-playbook.json
- [reported] Show four evaluation numbers on the demo screen with the sample size stated: accuracy, missed alerts, false alerts, and seconds from obstruction to alert. State that the sample is small and not a field result.
  - Why: The research says the organiser's brief names these measures, and an enterprise rubric asks whether a demo relies on cherry-picked examples. Verifiers corrected the 'eval-first wins' framing: it is one winner's hindsight, not a proven winning factor.
  - Source: d:/Ai/ainxt-research/brief__winning-playbook.json
- [reported] Make the 5G and AI points score inside the demo: show the information flow (what travels over the mobile uplink, what specifically fails on the alternative), mark the link as simulated, and point to the AI step and 5G data path on screen as they happen. State sponsor technology use explicitly.
  - Why: 5G is 15% and AI is 15% of the score. A 'low latency, high bandwidth' slide with no information flow is a named pitfall. Microsoft's tip, quoted by the corroborating verifier, says presenters often forget to state how they used the sponsor's technology.
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__corroborate.json
- [verified] No live model or API calls over venue wifi without a cached local fallback. Never show a terminal, code editor or half-built feature. Keep a captioned backup video that makes sense with sound off.
  - Why: 'Live API call with no fallback' is a named common failure with the fix 'cache a real response' (Masai, confirmed by both verifiers). The wifi-failure claim rests on one judge at three events, so it is a reason for a backup, not evidence.
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__corroborate.json
- [reported] Required proof artifacts: public no-login prototype URL, deck readable with no narrator (organiser's eight section titles verbatim, rubric tag in each footer), captioned backup video, real-versus-simulated table, eval table, and CodeBuddy / WorkBuddy usage proof captured during the build (timestamped screenshot or clip every 2 to 3 hours).
  - Why: At the sister Tencent Singapore event, projects without CodeBuddy / WorkBuddy proof 'will not proceed to scoring' and late submissions were rejected (confirmed by both verifiers). Whether AI NXT applies the same gate is an open question to confirm with the organiser.
  - Source: d:/Ai/ainxt-research/verify__winning-playbook__source.json

### Numbers

| Name | Value | Unit | Status | Source |
|---|---|---|---|---|
| Rubric weight: Prototype (restated by the source verifier as AI NXT's weight, not checked against an organiser document) | 35 | percent of score | reported | d:/Ai/ainxt-research/verify__winning-playbook__source.json |
| Rubric weight: Meaningful AI use (restated by the source verifier, not checked against an organiser document) | 15 | percent of score | reported | d:/Ai/ainxt-research/verify__winning-playbook__source.json |
| Rubric weight: Purposeful 5G (restated by the source verifier, not checked against an organiser document) | 15 | percent of score | reported | d:/Ai/ainxt-research/verify__winning-playbook__source.json |
| Rubric weight: Problem fit (research file only, no source URL cited) | 20 | percent of score | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Rubric weight: Benefit (research file only, no source URL cited) | 10 | percent of score | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Rubric weight: Story (research file only, no source URL cited) | 5 | percent of score | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Score share at risk if the core is read as mocked (prototype 35 + AI 15) | 50 | percent of score | reported | d:/Ai/ainxt-research/brief__winning-playbook.json |
| Pitch length (confirmed for the sister Tencent Singapore event; AI NXT's own format unconfirmed by verifiers) | 300 | seconds | reported | d:/Ai/ainxt-research/verify__winning-playbook__source.json |
| Q&A length (confirmed for the sister Tencent Singapore event; AI NXT's own format unconfirmed by verifiers) | 3 | minutes | reported | d:/Ai/ainxt-research/verify__winning-playbook__source.json |
| Rehearsal target for the full pitch (4:40, team recommendation) | 280 | seconds | hypothetical | d:/Ai/ainxt-research/brief__winning-playbook.json |
| Live demo segment length (team recommendation; brief places it at 1:15 to 3:15, research at 2:00 to 4:00) | 120 | seconds | hypothetical | d:/Ai/ainxt-research/brief__winning-playbook.json |
| Demo sub-segment timings: normal flow / queue spill and alert / operator action with before-after / failure case / data retained | 15 / 35 / 30 / 25 / 15 | seconds | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Working software visible by, using a 10-second prototype clip on the Problem slide (team plan) | 30 | seconds from pitch start | hypothetical | d:/Ai/ainxt-research/brief__winning-playbook.json |
| One judge's rule for showing something working (quote confirmed; single judge's heuristic, not a panel norm) | 90 | seconds | verified | d:/Ai/ainxt-research/verify__winning-playbook__corroborate.json |
| Shortlist: teams picked from the submission before pitching, out of 20 to 25 teams (research file only; verifiers could not check) | 10 | teams | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Landing panel length on the prototype URL (what it is, what to click, what is real versus simulated) | 3 | lines | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Consecutive clean golden-path runs before a feature counts as done; also minimum timed rehearsal runs | 5 | runs | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Backup video length, exported at 1080p with burned-in captions (research tooling recommendation) | 2 to 3 | minutes | hypothetical | d:/Ai/ainxt-research/research__winning-playbook.json |
| Code lock before submission per AngelHack (quote confirmed; single-source vendor number). Team plan: lock 10 Dec 08:00 for a 12:00 cut-off, feature freeze 9 Dec 18:00 | 4 | hours before submission | verified | d:/Ai/ainxt-research/verify__winning-playbook__corroborate.json |
| Submit early margin per Masai (confirmed by source verifier). Team plan: upload finished by 11:00 to 11:30 on 10 Dec | 30 | minutes before deadline (minimum) | verified | d:/Ai/ainxt-research/verify__winning-playbook__source.json |

### Interface implications
- Scope caveat: the files were written for a camera-based concept with three zones (entry, queue, passage) and a queue spilling into a walkway. They contain nothing specific to a 3D digital twin with four zones or a shared staff pool, so the mapping of 'queue spill', 'operator action' and 'failure case' onto the twin is a build decision, not a research finding.
- First screen is a three-line landing panel (what it is, what to click, what is real versus simulated) with one 'Play scenario' button and the embedded backup video, reachable with no sign-in.
- A permanent 'honesty ribbon' shows LIVE / REPLAY / SIMULATED per component or data source, with the 5G delay explicitly marked SIMULATED. The same element carries the 'uncertain' state in the failure case.
- One always-visible 'Reset demo' button returns the scene to the start state in one click.
- One on-screen control for a single live parameter (queue-length threshold or lane count) whose change visibly alters outputs, to answer 'what if I change X'.
- The run follows five beats in order: normal flow, queue spill with alert, operator action, one failure case shown as 'uncertain, staff please verify', then a short data-retention statement (counts, zone events and timestamps only; no faces).
- The comparison ends on one large before-versus-after scoreboard number rather than a multi-chart dashboard.
- A compact eval panel shows four numbers with sample size: accuracy, missed alerts, false alerts, seconds from obstruction to alert. Synthetic or small-sample data is labelled as such.
- The 5G element is drawn as an information-flow path on screen (what travels over the mobile uplink, what fails on the alternative), highlighted at the moment it matters, along with the AI step as it happens.
- Single-screen product only: no login, settings, multi-site view, chatbot or extra analytics pages, and no terminal or code editor ever visible. Recommendation text is served from a local cache so the demo runs with wifi off.

### Claims that must not be made
- Do not claim 100% accuracy or that nothing breaks.
- Do not imply a real 5G link that does not exist; the simulated 5G layer must be labelled as simulated.
- Do not say '5G enables low latency' (or 'low latency, high bandwidth') without showing the information flow and what specifically fails on the alternative.
- Do not present synthetic or simulated data unlabelled, or as real data.
- Do not present cherry-picked scenario results as general accuracy, or eval numbers as field results; state the sample size and that it is not a field result.
- Do not claim anything in the deck, README or landing panel that the prototype does not actually do (AI-assisted judging and repo audits exist).
- Do not present a fully precomputed replay as the working core; the brief marks that recommendation as superseded because it reads as a mocked core feature.
- Do not say 'the AI wrote it' or 'we ran out of time' in answers about the build.
- Do not cite the Kurbaitaev source as 'a year of hackathon judging'; it covers three events over about ten days in July 2026.
- Do not say 'repeat winners freeze code four hours early'; it is unquantified AngelHack marketing tied to teams that 'submit clean'.
- Do not say Claude Code hackathon winners 'credit eval-first for winning'; one winner said it in hindsight only.
- Do not say 'judges expect working software within 90 seconds'; it is one judge's personal rule.
- Do not say the Tencent Singapore event used 'the same format as AI NXT', and do not import its rubric weights (AI innovation 30%, UX/demo 25%, business value 25%, technical 20%); AI NXT's 5+3 format and proof gate are unconfirmed.
- Do not say the 'every team shipped a working demo' finding applies to competitive hackathons; it comes from two internal employee hackathons.
- Do not cite 'admitting a limitation raises scores' or 'wifi fails at most events' as evidence; both are uncorroborated single-judge anecdotes.
- Do not state that labelling live/simulated/replayed segments improved another team's score; the Zukki source shows no scoring result.

## queue-sim

### Requirements
- [weak] Drive each zone queue with Poisson arrivals at a time-varying rate lambda(t), c servers, and exponential (or empirically resampled) service times with mean 1/mu. Step 1 s over a 10-15 minute horizon, run about 200 Monte Carlo replications per action, and report the median with a 10-90% band.
  - Why: This is the core engine both files converge on; it is small enough (about 200-300 lines of TypeScript, no backend) to run in the browser and produces the banded forecast the demo shows.
  - Source: research__crowd-sim.json
- [reported] When lambda > c*mu, grow the queue at rate (lambda - c*mu) per the fluid model: N(t+h) = max(0, N + (lambda - c*mu)*h), time-to-spill = (N_spill - N)/(lambda - c*mu), wait now ~ N/(c*mu). Never show the fluid time alone; show a Monte Carlo spill probability for 5 and 10 minutes with a 10-90% band.
  - Why: The fluid estimate under-warns near saturation: the file's own simulation gave a 15 min fluid time while the chance of spill within 5 min was 42%.
  - Source: research__queue-science.json
- [reported] Use Erlang C (M/M/c) only for the post-intervention steady state when rho = lambda/(c*mu) < 1: mean wait in queue = C/(c*mu - lambda), mean time in system = C/(c*mu - lambda) + 1/mu. If service times are more regular than exponential, scale the wait by (1 + CV^2)/2.
  - Why: Erlang C is undefined at rho >= 1 and misleading for a peak lasting a few minutes, so it must be gated off during the developing-queue phase of the demo.
  - Source: research__queue-science.json
- [weak] Estimate lambda and mu online from the simulated counts: Gamma-Poisson posteriors (lambda ~ Gamma(a0 + arrivals, b0 + minutes), mu ~ Gamma(a1 + completions, b1 + busy server-minutes)), with shape and rate multiplied by 0.9 every 30 s, and a smoothing window of at least 3 minutes. Optionally add a one-sided CUSUM on arrivals per 10 s to flag a surge early.
  - Why: This is the forecasting method the files specify; rates from a handful of events are noisy, so the forecast needs a posterior to draw the band from.
  - Source: research__queue-science.json
- [reported] Grade crowding inside waiting zones (fitting-room and checkout queues) as zone area / head count in m2 per person against the Fruin/HCM queuing level-of-service bands, and flag below 0.65 m2/person (LOS D).
  - Why: Gives the density heat colours a published, unit-bearing scale instead of an invented score.
  - Source: research__queue-science.json
- [reported] Grade aisle congestion as passers per minute divided by clear width in metres (ped/min/m), read against HCM bands and the TfL Pedestrian Comfort scale (ppmm). State the averaging window (the file uses a 60 s rolling flow; HCM platoon criteria are 5-6 minute averages).
  - Why: This is the second engineering dial: it converts a queue's footprint into a measurable effect on people walking past.
  - Source: research__queue-science.json
- [reported] Compute clear width as aisle width W minus 0.4 m (0.2 m buffer at each wall) minus the queue's intrusion, treating each stationary person as a 0.3 m radius disc, adding a 0.5 m lateral buffer around the queue, and discarding leftover gaps under 0.6 m. Place queued shoppers along a configurable queue polyline at a set spacing.
  - Why: This is the geometry rule that links queue length to blocked aisle width, which is what the 3D scene and the obstruction metric both depend on.
  - Source: research__crowd-sim.json
- [weak] Define an 'obstructed minute' explicitly: any minute where the queue footprint intersects the through-route AND (clear width < 1.5 m OR flow > 26 ppmm, i.e. worse than TfL level C). Report predicted obstruction minutes over the next 15 minutes per action.
  - Why: Gives baseline and optimised runs one comparable headline metric with a stated definition.
  - Source: research__crowd-sim.json
- [weak] Model each intervention as a parameter change applied after a staff arrival delay (60-120 s, or 2 min): add a server (c+1), swap the queue polyline, or move the service anchor. Rank actions by obstruction minutes avoided per staff-minute, and score each option's predicted queue footprint against the aisle and entrance polygons before recommending it.
  - Why: With one shared staff pool, an action has a cost and a delay; a second queue that blocks the entrance route should score worse than doing nothing.
  - Source: research__crowd-sim.json
- [weak] Neither file prescribes a same-seed paired comparison. What they do say: a single-seed, uncalibrated run is illustration only; compare actions across many replications with a band; and results are sensitive to the time step (keep it fixed across runs).
  - Why: The same-seed baseline versus optimised comparison in the demo is therefore a design choice not backed by these files, and its result must be presented as one illustrative run or backed by a multi-replication band.
  - Source: research__crowd-sim.json
- [reported] Use heads for footprint and obstruction, and parties ('units') for service demand and wait. A pair is one party if they stay under 1.5 m apart for at least 85% and under 1 m for at least 40% of their shared time.
  - Why: Festive shoppers arrive in groups; counting heads as separate checkout customers overstates service demand and wait.
  - Source: research__queue-science.json
- [reported] Classify a synthetic shopper as stationary when speed is below 0.4 m/s over a 5 s window; use 1.2-1.34 m/s as free walking speed; optionally slow walkers with density using the Weidmann/Kladek curve v(rho) = v_f*[1 - exp(-gamma*(1/rho - 1/rho_max))].
  - Why: Sets agent movement and the stationary/moving state on published values, so slow-downs in crowded aisles follow a recognised model.
  - Source: research__queue-science.json
- [weak] Validate the forecast by rolling backtest: every 30 s, forecast queue length and obstruction state 5 minutes ahead using only data up to that moment; report mean absolute error in people, obstruction-onset timing error in seconds, Nash-Sutcliffe coefficient, and the same scores for a naive 'queue stays as it is' baseline. For alerts, report false alerts per hour and median and P90 time-to-alert with Wilson 95% intervals.
  - Why: These are the metrics the files say to report; a forecast with no score on screen invites the question 'validated how?'.
  - Source: research__crowd-sim.json
- [weak] Treat all level-of-service and comfort thresholds as configurable defaults labelled as borrowed (US/UK footway studies, London street guidance), and widen the forecast band and show 'inputs stale for N s' when input data is delayed or missing.
  - Why: Bangkok bands sit well above US ones, so thresholds are culture-dependent; the stale-inputs rule is how the simulated 5G delay should visibly affect the forecast.
  - Source: research__crowd-sim.json

### Numbers

| Name | Value | Unit | Status | Source |
|---|---|---|---|---|
| Stationary (waiting) speed threshold | below 0.4, computed over a 5 s window | m/s | reported | research__queue-science.json |
| Free walking speed | 1.34 (Weidmann v_f); reference range 1.2-1.34 | m/s | reported | research__queue-science.json |
| Weidmann speed-density parameters | gamma 1.913 per m2; rho_max 5.4 per m2; computed peak flow about 73 ped/min/m near 1.75 ped/m2 (peak is the file's own calculation) | per m2; ped/m2; ped/min/m | reported | research__queue-science.json |
| Queuing-area level of service by space | A >=1.21; B 0.93-1.21; C 0.65-0.93; D 0.27-0.65; E 0.19-0.27; F <0.19 | m2 per person | reported | research__queue-science.json |
| Walkway level of service by flow (HCM) | A <=16; B 16-23; C 23-33; D 33-49; E 49-75; capacity about 75 | ped/min/m of clear width | reported | research__queue-science.json |
| Walkway level of service by space (HCM) | A >=5.6; B 3.7-5.6; C 2.2-3.7; D 1.4-2.2; E 0.75-1.4 | m2 per person | reported | research__queue-science.json |
| TfL pedestrian comfort bands | A+ <3; A 3-5; A- 6-8; B+ 9-11 (recommended minimum); B 12-14; B- 15-17; C 18-26; D 27-35; E >35 | ppmm (ped per metre of clear width per minute) | reported | research__queue-science.json |
| Clear-width traffic-light thresholds | green >=2.0; amber 1.5-2.0; red <1.5 (two people can no longer pass); critical <1.0 | m | reported | research__queue-science.json |
| Clear-width buffers | 0.2 per wall (0.4 total); gaps under 0.6 unusable; 0.5 lateral buffer around a queue or stall; a queue can remove 1.5-3.0 of width | m | reported | research__crowd-sim.json |
| Person footprint disc radius | 0.3 (half of the 0.5 x 0.6 m design body ellipse) | m | reported | research__queue-science.json |
| Queue spacing per person | 0.6-0.8 starting value, default 0.8 (files call this an assumption; Fruin LOS C spacing is 0.7-0.9) | m | hypothetical | research__crowd-sim.json |
| Party (group) co-presence rule | under 1.5 m for 85% and under 1 m for 40% of shared time; unreliable above 0.5-1.0 ped/m2 | m; % of shared time; ped/m2 | reported | research__queue-science.json |
| Monte Carlo configuration | 1 s step; 10-15 min horizon; 200 replications per action (the other file uses 2,000 paths over 5 and 10 min); 10-90% band | s; min; runs | hypothetical | research__crowd-sim.json |
| Spill-probability worked example | lambda 1.6/min, 45 s service, 3 in system, spill at 7: fluid estimate 15 min; P(spill) 42% within 5 min and 67% within 10 min; with a second lane 11% and 19% | per min; s; % | hypothetical | research__queue-science.json |
| Erlang C worked example | lambda 1.2/min, 45 s service: one lane rho 0.90, 8.1 waiting, 405 s wait; two lanes rho 0.45, 0.23 waiting, 11 s wait | people; s | hypothetical | research__queue-science.json |
| Pooled line versus two separate lines | 25 (one pooled line feeding two tills) versus 68 (two separate lines) at lambda 1.6/min | s mean wait | hypothetical | research__queue-science.json |
| Staff arrival delay before an action takes effect | 60-120 (queue-science); 120 (crowd-sim) | s | hypothetical | research__queue-science.json |
| Rate-estimate memory and noise | multiply Gamma shape and rate by 0.9 every 30 s (about a 5 min memory); relative error about 1/sqrt(events): +/-32% at 10 arrivals, +/-20% at 25 | s; % | hypothetical | research__queue-science.json |
| Alert triggers | 'queue present' at N >= 3 for 10 s (Axis documented example); 'spill likely' at P(spill in 5 min) >= 0.5; lanes needed = smallest c with P(spill) < 10% | people; s; probability | hypothetical | research__queue-science.json |
| Walkway obstruction worked example | 4.0 m aisle, 60 passers/min: 3.6 m clear gives 16.7 (LOS B); queue taking 2.0 m leaves 1.6 m gives 37.5 (LOS D); taking 2.6 m leaves 1.0 m gives 60 (LOS E) | ped/min/m | hypothetical | research__queue-science.json |

### Interface implications
- Every predicted curve needs a persistent 'simulated forecast, not a measurement' label, with dashed lines and a shaded 10-90% band for predictions and solid lines for observed values (research__crowd-sim.json).
- Colour waiting zones by m2 per person on the Fruin A-F scale and aisles on the TfL A-E comfort scale, so the heat map uses a published scale rather than an arbitrary one (research__queue-science.json, research__crowd-sim.json).
- Show clear aisle width as a traffic light: green >= 2.0 m, amber 1.5-2.0 m, red < 1.5 m, critical < 1.0 m (research__queue-science.json).
- Primary supervisor widget is three numbers, not a chart: lanes open / needed now / needed in 10 min (research__queue-science.json).
- Hero chart option: cumulative arrivals versus departures, where the vertical gap is people in queue and the horizontal gap is wait, with the what-if departure curve overlaid (research__queue-science.json).
- Show spill risk as a probability over 5 and 10 minutes, not a single time-to-spill (research__queue-science.json).
- Baseline versus optimised should headline one number per action: predicted obstruction minutes in the next 15 min, alongside its staff cost (research__crowd-sim.json).
- 'Forecast receipt': freeze the predicted before/after curve when an intervention is triggered, then overlay the actual curve as the run continues (research__crowd-sim.json).
- During the simulated 5G delay, widen the forecast band and show 'inputs stale for N s' instead of forecasting with unchanged confidence (research__crowd-sim.json).
- A small 'model inputs' panel showing fitted lambda, mu, spacing and passer flow, plus the on-screen definition of an obstructed minute (research__crowd-sim.json).

### Claims that must not be made
- 'We reduced obstruction (or wait) by X%' from simulation alone; say 'predicted', because a counterfactual cannot be verified (research__crowd-sim.json).
- Quoting micro-simulation outputs as benefit figures, e.g. the JuPedSim transit time of 36.2 s versus 23.1 s: one seed, invented geometry, uncalibrated, and step-size sensitive (research__crowd-sim.json).
- Calling it a 'digital twin' without a backtest score on screen; the file calls the term a liability and suggests 'calibrated what-if model' (research__crowd-sim.json).
- Showing an Erlang-C 'average wait' while the queue is overloaded or still building; it is steady-state only and undefined at lambda >= c*mu (research__queue-science.json).
- Showing a fluid time-to-spill or any point forecast without a band (research__queue-science.json, research__crowd-sim.json).
- Presenting TfL, HCM or Fruin thresholds as a compliance rule or a Malaysian standard; they come from US/UK footway studies and London street guidance, and Malaysian UBBL / MS 1184 figures were not verified (research__queue-science.json, research__crowd-sim.json).
- '95% accurate' from a few clips or replays: 20 of 20 supports only 'at least 84%', and replays of the same clip are not independent samples (research__queue-science.json).
- Showing an unlabelled animated crowd in a way that could be read as real detection rather than simulation (research__crowd-sim.json).
- Citing a quantified benefit for JFK Terminal 4, Disney or other live-forecast deployments; the sources give no figures. Kroger's 'four minutes to under 30 seconds' was seen only via Wikipedia (research__crowd-sim.json, research__queue-science.json).
- Promising perfect queue-versus-group classification; two human labellers agreed only 90.7% (research__queue-science.json).

## 5g

### Requirements
- [reported] Badge the 5G delay, every link profile and any priority/QoD call as SIMULATED (watermark such as "SIMULATED LINK") at all times, and label before/after results as "simulated" or "in replay". State plainly which parts are real and which are simulated. No hidden throttle.
  - Why: The research says the rules require simulations to be labelled, and that a hidden throttle or fake QoD call found in Q&A would cost the 15% purposeful-5G score and credibility.
  - Source: research__5g-demo.json; research__5g-roles.json; research__umobile-eip.json
- [reported] Do not present millisecond latency as the 5G benefit. Show the network segment as tens of milliseconds next to a multi-second rule-persistence window, and frame 5G as uplink capacity, cable-free deployment, mobility and independence from venue Wi-Fi.
  - Why: Ookla median U Mobile 5G latency is 31 ms and a queue-confirmation rule takes seconds; an operator judge will see through an ultra-low-latency pitch.
  - Source: research__5g-demo.json
- [reported] Implement the simulated delay as an application-level link conditioner (delay, jitter, random drop, token-bucket rate cap) switched by a visible profile control, run against a recorded/repeatable sequence so it is deterministic.
  - Why: Deterministic, OS-independent and survives a recorded backup; Chrome DevTools throttling is not documented to affect WebSocket traffic. Determinism also fits the same-seed baseline versus optimised comparison.
  - Source: research__5g-demo.json
- [reported] Each link profile must carry its provenance: 5G = Ookla H1 2026 U Mobile median; 4G = sitespeed throttle tool convention; poor 4G = Lighthouse mobile preset; congested venue Wi-Fi = illustrative assumption unless the team measures it.
  - Why: The 4G and Wi-Fi values are tool conventions or assumptions, not Malaysian measurements, and must be labelled as such. No sourced Malaysian Wi-Fi or 4G baseline was found.
  - Source: research__5g-demo.json
- [weak] Give every observation a sequence number, capture timestamp and node id, and show observation age (now minus capture timestamp) on screen. Old data must never be presented as live.
  - Why: Message age is the honest freshness metric; a data-freshness and link-quality tag on each alert makes the network a first-class input to confidence.
  - Source: research__5g-demo.json
- [weak] Stale handling ladder: no message for more than 3 s turns zone tiles grey with "STALE <age> s"; more than 15 s shows "camera link lost - uncertain" with alerts suppressed or flagged. Thresholds are design choices and should be shown as such.
  - Why: Visibly demonstrates how the system responds when conditions change, which the research ties to the judging rubric.
  - Source: research__5g-demo.json
- [weak] Connectivity drop and recovery: a "pull the plug" drop of about 10 s greys the zone to STALE, then on reconnect buffered counts (node-side ring buffer) backfill the trend chart in a different colour with a backfilled flag.
  - Why: Store-and-forward with a backfill flag keeps recovered data from being mistaken for live data and gives a striking visual moment.
  - Source: research__5g-demo.json
- [weak] A stale or lossy link must downgrade recommendations and alerts to "uncertain - verify on floor", using the same uncertain state as a blocked camera view.
  - Why: One UI concept covers both sensor and network failure and ties the organiser's blocked-camera failure case to 5G.
  - Source: research__5g-demo.json; research__5g-roles.json
- [verified] Represent edge versus cloud as metadata-first, video-on-alert: inference at the camera node, only timestamped zone counts (about 1 message per second) travel over the link to cloud rules/AI, and a short evidence clip is sent only when an alert fires. Never depict many raw HD/4K streams going to cloud or MEC.
  - Why: Uplink is the structural bottleneck of mid-band TDD 5G under crowd load (two stadium measurement papers, confirmed by the verifier), and the median uplink carries only two or three raw 1080p feeds.
  - Source: research__5g-roles.json; verify__5g-roles__source.json; research__5g-demo.json
- [verified] The evidence clip must have queue, retry and defer behaviour with counts-first priority, degrading by link quality (clip, then single blurred snapshot, then counts only marked "unverified - floor check needed"). Do not show or promise the clip arriving promptly.
  - Why: The clip upload fires exactly when the cell is busiest; the stadium study shows uploads failing 44-46% of the time under load on some operators.
  - Source: verify__5g-roles__source.json; research__5g-demo.json
- [weak] Show the "obstruction to alert" latency as a stacked budget with each segment tagged measured or assumed (capture, inference, rule persistence window, uplink, relay, render, operator acknowledgement). Under degraded profiles the bar visibly grows.
  - Why: Makes explicit that the persistence window dominates and the network segment is small on 5G, which is the honest representation of latency.
  - Source: research__5g-demo.json
- [verified] Never show a "5G detected" or "connected via 5G" badge derived from the browser. Label link figures as "measured link" (if actually measured) or "simulated".
  - Why: The Network Information API effectiveType only returns slow-2g, 2g, 3g or 4g and no browser API reports 5G; the verifier confirmed this.
  - Source: research__browser-edge.json; verify__browser-edge__reality.json; research__5g-demo.json
- [verified] If a "priority on alert" intervention is shown, implement it as a mock shaped like CAMARA quality-on-demand 1.2.0 (create session on spill, delete on recovery), badged SIMULATED, with ULTRA5G Priority Pass named only as the real-world analogue, worded as "priority access (reported as slicing-based)", and no implied SLA.
  - Why: No source shows U Mobile or any Malaysian operator exposing QoD; U Mobile's own pages say "prioritised network access", only secondary press calls Priority Pass slicing, and Reserve disclaims guaranteed speed or bandwidth.
  - Source: research__5g-roles.json; verify__5g-roles__source.json
- [verified] Do not let the comparison or profile switcher imply "5G beats Wi-Fi". If a Wi-Fi profile appears, mark it illustrative and justify 5G by independence from tenant Wi-Fi/cabling, mobility, operator-managed priority and kilobit payloads.
  - Why: Measured stadium evidence (confirmed by the verifier) shows dense venue Wi-Fi more resilient than cellular on uplink and latency under crowd load.
  - Source: research__5g-roles.json; verify__5g-roles__source.json

### Numbers

| Name | Value | Unit | Status | Source |
|---|---|---|---|---|
| U Mobile 5G median latency (Ookla H1 2026), value for the simulated 5G profile RTT | 31 | ms | reported | research__5g-demo.json |
| U Mobile 5G median upload (Ookla H1 2026); profile rounds to 34 | 34.38 | Mbps | reported | research__5g-demo.json |
| U Mobile 5G median download (Ookla H1 2026); profile rounds to 349 | 348.73 | Mbps | reported | research__5g-demo.json |
| Simulated 4G profile (sitespeed throttle '4g' convention, not a Malaysian measurement) | 85 ms RTT; 9 up / 9 down | ms; Mbps | reported | research__5g-demo.json |
| Simulated poor-4G profile (Lighthouse mobile preset) | 150 ms latency; 0.75 up / 1.6 down | ms; Mbps | reported | research__5g-demo.json |
| Congested venue Wi-Fi profile (illustrative assumption, no sourced figure) | 250 ms +/- 150 ms jitter; 3% loss; 1 Mbps up | ms; %; Mbps | hypothetical | research__5g-demo.json |
| Stale threshold: no message for longer than this greys the zone tile and shows STALE with age (design choice) | 3 | s | hypothetical | research__5g-demo.json |
| Link-lost threshold: "camera link lost - uncertain", alerts suppressed or flagged (design choice) | 15 | s | hypothetical | research__5g-demo.json |
| Adaptive evidence ladder by measured uplink (design choice): clip at >= 8; single blurred snapshot at 1-8; counts only below 1 | 8 / 1 | Mbps | hypothetical | research__5g-demo.json |
| Zone-count telemetry: 1 message per second, 150-300 bytes, about 1-2.5 kbps (researcher's arithmetic); inference capped at about 5 per second | 1 Hz; 150-300 bytes; 1-2.5 kbps | Hz; bytes; kbps | hypothetical | research__5g-demo.json; research__browser-edge.json |
| 1080p30 live video bitrate (YouTube encoder guidance), so median uplink carries only 2-3 raw feeds | 10-14 | Mbps | reported | research__5g-demo.json |
| Link-health ping/pong interval for RTT, jitter and message-age measurement | 1 | s | hypothetical | research__5g-demo.json |
| Node store-and-forward ring buffer depth (example) | 10 | minutes | hypothetical | research__5g-demo.json |
| "Pull the plug" connectivity drop duration for the demo moment | 10 | s | hypothetical | research__5g-demo.json |
| Evidence clip length attached on alert | 5-10 | s | hypothetical | research__5g-demo.json; research__5g-roles.json |
| Stadium study under crowd load: image-upload failure rate on two operators; 1 MB upload slowed 11.7x (1.44 s to 16.91 s) on one | 44-46% failures; 11.7x slower | %; ratio | verified | verify__5g-roles__source.json |
| ULTRA5G Priority Pass price (real analogue for simulated priority-on-alert) | RM2 per 1 hour; RM5 per 3 hours | MYR | verified | research__5g-roles.json; verify__5g-roles__source.json |
| CAMARA Quality on Demand spec version to shape the mock on (release r4.3) | 1.2.0 | version | verified | research__5g-roles.json; verify__5g-roles__source.json |
| In-browser YOLO26n 640 px inference on Apple M4 laptop, inference only (WebGPU LiteRT / WebGPU ONNX). Laptop figure, not a phone figure; no phone-browser measurement exists | 9.3 / 14.0 | ms | verified | research__browser-edge.json; verify__browser-edge__reality.json |
| Highest value the browser Network Information API effectiveType can report (cannot report 5G) | 4g | effectiveType | verified | research__browser-edge.json; verify__browser-edge__reality.json |

### Interface implications
- Persistent SIMULATED LINK watermark on the 3D scene plus a visible profile switcher (5G / 4G / poor 4G / illustrative Wi-Fi), each profile showing its provenance tag (research__5g-demo.json).
- Per-zone observation-age chip (seconds since capture) so freshness is read at a glance without text (research__5g-demo.json).
- Zone tiles and 3D zone volumes turn grey with "STALE n s" after 3 s without data, and switch to a "link lost - uncertain" state after 15 s with recommendations suppressed or flagged (research__5g-demo.json).
- A one-tap drop control (about 10 s) that greys the twin, then on recovery backfills the trend line in a different colour so backfilled data is visibly not live (research__5g-demo.json).
- One shared "uncertain - verify on floor" visual state for both blocked camera and stale/lossy link, applied to forecasts and recommended interventions (research__5g-demo.json; research__5g-roles.json).
- Edge versus cloud drawn as a simple flow: node icon doing inference, thin counts stream to cloud, and a thicker evidence burst only on alert; an uplink-budget or byte counter contrasts kilobits sent against what continuous video would cost, marked as estimate (research__5g-roles.json; research__5g-demo.json).
- Stacked "obstruction to alert" latency bar with segments tagged measured or assumed, where the persistence window dominates and the network slice is thin on 5G and grows under degraded profiles (research__5g-demo.json).
- Evidence attachment degrades visibly with link quality: clip, then blurred snapshot, then counts-only marked "unverified", with a deferred/retry indicator instead of an instant clip (research__5g-demo.json; verify__5g-roles__source.json).
- Any priority-on-alert intervention carries a SIMULATED badge and an optional cost-of-priority-per-incident figure based on the Priority Pass rate (research__5g-roles.json; verify__5g-roles__source.json).
- No 5G icon or "5G detected" badge generated by the page; link health shown as labelled simulated (or measured) RTT, jitter and message age only (research__browser-edge.json; verify__browser-edge__reality.json).

### Claims that must not be made
- "Ultra-low latency" or millisecond latency as the 5G benefit (research__5g-demo.json).
- That the prototype runs on a live network slice, uses slicing now, or uses 5G-Advanced features; no commercial slicing launch details were confirmed (research__5g-demo.json; research__umobile-eip.json).
- Presenting any simulated profile, throttle or QoD call without a visible label, or calling a simulated profile a "5G slice" or "5G-Advanced" as if live (research__5g-demo.json; research__5g-roles.json).
- A "5G detected" or "connected via 5G" badge from browser JavaScript (research__browser-edge.json; verify__browser-edge__reality.json; research__5g-demo.json).
- "5G is faster or more reliable than Wi-Fi in crowded venues" without qualification (research__5g-roles.json; verify__5g-roles__source.json).
- Streaming many raw 4K/HD feeds to cloud or MEC over public 5G as the architecture (research__5g-roles.json).
- That CAMARA QoD, Device Location, Population Density or Region Device Count APIs are live from U Mobile or any Malaysian operator (research__5g-roles.json; verify__5g-roles__source.json).
- That the camera node can ride ULTRA5G Reserve, or that Reserve or Priority Pass guarantees speed, bandwidth or an SLA; do not state as U Mobile's own wording that Priority Pass is network slicing (verify__5g-roles__source.json).
- That the evidence clip arrives promptly under crowd load (verify__5g-roles__source.json).
- Telco population-density data as a queue-zone sensor or as a fallback when the camera is blocked; it is hourly, k-anonymised and precinct-scale (research__5g-roles.json; verify__5g-roles__source.json).
- ISAC people sensing or precise 5G positioning as available capabilities; 1-3 m is a vendor claim from sponsored content (research__5g-roles.json; verify__5g-roles__source.json; research__umobile-eip.json).
- Vendor or company figures (up to 4x better performance, 1-3 m accuracy, U Mobile speed and coverage numbers) quoted as measured or independent facts (research__5g-roles.json; research__umobile-eip.json).
- Tool-convention or assumed 4G and Wi-Fi profile values presented as Malaysian measurements (research__5g-demo.json).
- Quoted phone-browser inference speeds such as "30 FPS on any phone"; no phone-browser measurement exists and native flagship numbers must not be used as an estimate (research__browser-edge.json; verify__browser-edge__reality.json).
- Cell broadcast (MySiren) as a visitor-guidance channel (research__5g-roles.json).

## value

### Requirements
- [reported] Run baseline and optimised arms on the same random seed and the same arrival stream (common random numbers), then repeat over about 30 seeds and report median and interquartile range, not one before/after pair.
  - Why: A single pair is an anecdote, and different arrival rates between arms swamp the intervention effect. This is the files' prescribed proof method and matches the demo's same-seed comparison.
  - Source: research__sustainability-benefit.json (recommendations, pitfalls); brief__sustainability-benefit.json (Proof method, blueprintImplications)
- [reported] Put the word 'Simulated' on the comparison panel, the replay chart and any simulated widget itself, and tag every displayed number as measured, simulated or cited.
  - Why: The hackathon rules require simulations to be labelled, and the benefit criterion asks for 'one way to check it'. Mixing simulated and observed numbers without labels is listed as a pitfall. In this demo every shopper is synthetic, so all outcome numbers are 'simulated'.
  - Source: research__sustainability-benefit.json (pitfalls); brief__analogies.json (blueprintImplications); research__analogies.json (pitfalls)
- [reported] Show at most three headline benefit numbers. The files' chosen pair is one measured improvement (blocked/congestion seconds before versus after the intervention) and one measured resource saving (uplink bytes), with cooling as a labelled hypothesis in a footer.
  - Why: The benefit criterion is worth 10% and asks for one improvement and one check. Overloading is a named pitfall. JEV picked this pairing at 0.92 confidence in the brief.
  - Source: brief__sustainability-benefit.json (headline, Decision, Avoid); research__sustainability-benefit.json (pitfalls)
- [reported] Define the congestion metric precisely: seconds in which the queue polygon overlaps the passage zone above a fixed threshold, computed live in 10-second bins, plus 'obstruction-to-alert seconds' as the supporting metric. Expose both in the UI and in an export.
  - Why: This is the organiser's own 'passage overlap' before/after measure. The demo's 'congestion minutes' needs this definition to be checkable.
  - Source: brief__sustainability-benefit.json (blueprintImplications); research__sustainability-benefit.json (recommendations)
- [verified] Draw the before/after chart as a time series with a vertical marker at the intervention and a dashed projection of the pre-intervention trend. Treat it as illustration only and state the expected level change before the run.
  - Why: Interrupted time series is a recognised evaluation design (verified citation), but one episode is underpowered and a linear pre-trend on a growing queue inflates the effect. The seeded simulation is the primary proof.
  - Source: brief__sustainability-benefit.json (Proof method); research__sustainability-benefit.json (finding 11); verify__sustainability-benefit__source.json (id 11 confirmed)
- [reported] Forecast output is one sentence and one number, not a chart wall: a countdown ('queue reaches walkway in ~4 min, open lane 2 now') plus a lanes/staff-needed number, at horizons of 2, 5 and 10 minutes. Forecast formula: L(t+h) = max(0, L + (lambda - c*mu)*h); ETA = (L_spill - L)/(lambda - c*mu) when lambda > c*mu; lanes needed c* = ceil(R + beta*sqrt(R)), R = lambda/mu, beta about 1.
  - Why: Kroger QueVision's core output is a single 'registers needed' number with a horizon. Kroger's 15/30-minute horizon must not be copied because a queue beside an entrance has no lead time. The square-root rule assumes steady arrivals and must be stated as such.
  - Source: research__analogies.json (recommendations 2 and 6, pitfalls); brief__analogies.json (What to build)
- [reported] Each zone gets one tile coloured green/yellow/red carrying exactly one recommended action and one owner. Offer three response types per alert: add capacity, shape the queue ('turn the tail'), divert demand. Log the operator's choice and timestamp to yield 'operator decision time'.
  - Why: Disney and GE command-centre pattern. Fits the demo's four zones and shared staff pool, and gives a decision-time metric for free. Build one zone end to end before the multi-zone view.
  - Source: research__analogies.json (recommendation 4, pitfalls); brief__analogies.json (What to build 4)
- [reported] Use a five-state ladder: clear, building, spilling, blocked, and a grey 'uncertain: view obstructed' state. Before declaring an obstruction, cross-check exit counts, because a count dropping to zero cannot distinguish a blocked camera from a queue that drained fast.
  - Why: Seoul and SpaceOut precedent for tiered bands with an explicit no-data state. Pre-agreed actions per tier cut operator decision time.
  - Source: research__analogies.json (recommendation 5); brief__analogies.json (What to build 5, blueprintImplications)
- [verified] Staff confirm loop: alert opens 'unconfirmed'; staff phone has two buttons, 'Still there' and 'Not there'. One 'Still there' confirms, two 'Not there' dismiss and log a false alert, no tap within N seconds turns it grey 'unverified' and escalates. This tap is the designated 5G moment (phone on floor to supervisor screen).
  - Why: Copied from Waze's documented rule (verified). It is where the simulated 5G delay becomes visible. 'One Still there confirms' is the team's own rule and must be presented that way. Taps are confirmation, not ground truth.
  - Source: research__analogies.json (recommendation 1, pitfalls); brief__analogies.json (Waze, keyFacts); verify__analogies__source.json (id 3 confirmed)
- [weak] Convert staff-hours to ringgit with RM12-14 per staff-hour, labelled as an estimate, and phrase the labour benefit as redeploying scarce staff, never as cutting jobs.
  - Why: The rate is the researcher's own arithmetic from one anonymous retailer's RM2,500-3,000 monthly true cost at 208 paid hours. A job-cutting message can backfire with judges.
  - Source: research__business-case-my.json (recommendations: Fact bank for the Benefit slide, Benefit measure; pitfalls)
- [verified] If a revenue hook is shown next to queue length, use Lu et al.: queues of 15 or more cut purchase incidence from 30% to 27% (a 10% sales drop). Tie the alert threshold to it, mark the threshold as configurable per site, and have the AI recommend a second visible lane instead of one longer pooled line.
  - Why: It is the only peer-reviewed revenue number in the files and all three verifiers confirmed the quote. Customers react to visible queue length, not expected wait. Scope caveat: one supermarket deli category, not a fashion checkout.
  - Source: research__sustainability-benefit.json (finding 8, recommendations); brief__sustainability-benefit.json (Commercial hook); verify__sustainability-benefit__source.json, __corroborate.json, __reality.json (id 8 confirmed)
- [reported] Sustainability shown in the demo is a live 'data diet' byte counter: bytes actually sent as zone counts beside the bytes a continuous video stream would have sent over the same elapsed time, with the assumed bitrate printed on the widget. Present it as bandwidth, cost and privacy, not kWh or CO2.
  - Why: It is the only sustainability number a prototype can measure live, and one widget covers sustainability, privacy and the 5G story. Converting bytes to energy is a killed claim.
  - Source: research__sustainability-benefit.json (recommendations, ideas); brief__sustainability-benefit.json (Sustainability metric, blueprintImplications)
- [verified] Cooling/energy appears only as a labelled hypothesis ('enables', 'first pilot test: one ACMV zone, alternating weeks control on/off'). No ringgit or CO2 saving figure appears anywhere.
  - Why: The prototype controls no ACMV equipment, no measured mall or tropical field study exists, and all three verifiers said to drop the illustrative RM/CO2 line.
  - Source: brief__sustainability-benefit.json (Avoid, killedClaims, blueprintImplications); research__sustainability-benefit.json (pitfalls, openQuestions)
- [verified] Gap to design around: the five files contain no festive-peak uplift figure, no fitting-room or fashion-store wait benchmark, no service-completion benchmark and no Malaysian queue-abandonment survey. Any festive multiplier, baseline wait time, service-completion rate or in-store arrival rate used by the demo is a synthetic assumption and must be labelled as such. The research scenario was a mall pop-up queue spilling onto a walkway, not a four-zone fashion store.
  - Why: A text search of all five files finds no mention of 'festive', 'Raya' or 'fitting room'. The only festive references are the Chinese New Year 2027 fortnight as a proposed pilot window and Christmas/CNY atrium events. research__business-case-my.json states no Malaysian queue survey was found.
  - Source: research__business-case-my.json (summary, openQuestions, ideas); all five files (absence checked by search)

### Numbers

| Name | Value | Unit | Status | Source |
|---|---|---|---|---|
| Malaysia minimum wage (current) | 1700 | RM per month | reported | research__business-case-my.json |
| Proposed minimum wage from June 2027 (single outlet, NST; must be called 'proposed'; exemptions below RM50 million sales) | 2000 | RM per month | reported | research__business-case-my.json |
| True monthly cost of a minimum-wage frontline worker after overtime and statutory contributions (one anonymous retailer's estimate, NST Nov 2026) | 2500-3000 | RM per month | reported | research__business-case-my.json |
| Staff-hour cost for converting staff-hours to ringgit (researcher's arithmetic at 208 paid hours a month; label as estimate) | 12-14 | RM per staff-hour | hypothetical | research__business-case-my.json |
| Purchase incidence drop when queue is 15 or more customers (Lu et al., supermarket deli; equals a 10% sales drop) | 30 to 27 | percent purchase incidence | verified | research__sustainability-benefit.json; verify__sustainability-benefit__source.json, __corroborate.json, __reality.json |
| Queue growing from 10 to 15 customers, equivalent price increase (Lu et al.) | 8.26 | percent price increase | verified | brief__sustainability-benefit.json; verify__sustainability-benefit__source.json, __corroborate.json, __reality.json |
| Tenant queue cap in Malaysia (Swatch, May 2026), usable as a queue-length alert threshold | 50 | people in queue | reported | research__business-case-my.json |
| Singapore 2018 queue survey, n=251, vendor-commissioned: would leave store if queue too long / abandon purchase completely (never present as Malaysian) | 89 / 34 | percent of respondents | reported | research__business-case-my.json |
| Kroger QueVision average checkout wait, before to after (company-reported 2014; quote confirmed, result not independently audited) | more than 4 minutes to less than 30 seconds | wait time | verified | research__analogies.json; verify__analogies__source.json, verify__analogies__corroborate.json |
| Minnesota ramp-meter shutdown (430 meters off about six weeks): freeway travel time increase; travel-time reliability fell 91% (only independently evaluated number in the analogy set) | 22 | percent longer travel time | verified | research__analogies.json; brief__analogies.json; verify__analogies__source.json, verify__analogies__corroborate.json |
| Waze rule: 'Not There' reports that remove an alert (basis for the two-tap dismiss) | 2 | reports | verified | research__analogies.json; brief__analogies.json; verify__analogies__source.json |
| Forecast horizons recommended for the countdown (design choice; not Kroger's 15 and 30) | 2, 5, 10 | minutes ahead | hypothetical | research__analogies.json |
| Simulation seeds per arm for the baseline versus optimised comparison, reported as median and IQR; chart bins of 10 seconds (design choice) | about 30 | seeds | hypothetical | research__sustainability-benefit.json; brief__sustainability-benefit.json |
| Uplink bytes: continuous video at an assumed 2 Mbps versus one 200-500 byte count message per second (over 99.8% fewer bytes; arithmetic on an assumed bitrate, typical 1.5-4 Mbps unverified) | 21.6 GB versus 17-43 MB | per camera per day | hypothetical | research__sustainability-benefit.json; brief__sustainability-benefit.json |
| Space cooling share of commercial electricity, all 12 categories / wholesale and retail trade sector (Peninsular Malaysia, 2016 survey of about 5,000 premises; 'retail' is the whole trade sector, not malls) | 42 / 46.7 | percent of electricity | verified | research__sustainability-benefit.json; brief__sustainability-benefit.json; verify__sustainability-benefit__source.json, __corroborate.json, __reality.json |
| Cooling demand fall when occupancy drops: centralised operation versus occupancy-driven control (Singapore campus simulation of absenteeism, not a mall field result) | 4-12 versus 21-68 | percent cooling demand reduction | verified | research__sustainability-benefit.json; verify__sustainability-benefit__source.json, __corroborate.json, __reality.json |
| Peninsular Malaysia grid emission factor 2024 (provisional, location-based; only if any carbon conversion is shown) | 0.740 | kg CO2e per kWh | verified | research__sustainability-benefit.json; verify__sustainability-benefit__source.json, __corroborate.json, __reality.json |
| Crowd density bands, Seocho/Gangnam district system: green / yellow / red (one verifier saw these only in search snippets) | 2 or fewer / 3-4 / 5 or more | people per square metre | reported | brief__analogies.json; verify__analogies__corroborate.json |
| UBBL Seventh Schedule design values: shop street-floor occupant load / standing space / exit-width unit (borrowed design values, not legal limits for a walkway) | 3 sq m gross per person / 0.3 sq m net per person / 550 mm | area per person; width unit | reported | research__business-case-my.json |
| Minnesota post-study maximum ramp wait (2 minutes on freeway-to-freeway ramps); precedent for a hard cap on a displaced queue | 4 | minutes | reported | brief__analogies.json |

### Interface implications
- Comparison panel: baseline and optimised side by side from the same seed, with the word 'Simulated' printed on the panel itself, and a median plus IQR strip from about 30 seeds behind the single run on screen. (research__sustainability-benefit.json, brief__sustainability-benefit.json)
- Three headline numbers maximum in the value strip. Each carries a small tag: measured, simulated or cited. In this synthetic-shopper demo, wait time, congestion minutes, staff-hours and service completion are all 'simulated'. (brief__sustainability-benefit.json)
- Forecast is a countdown sentence plus one staff/lanes-needed number per zone at 2, 5 and 10 minute horizons, not a chart. Open the demo on the countdown and close on the baseline versus optimised replay. (research__analogies.json, brief__analogies.json)
- Zone tiles in green/yellow/red with one recommended action and one owner each, plus a grey 'uncertain' state. Action menu has three types: add capacity, shape the queue (draw the proposed queue line on the floor as an overlay), divert demand. (research__analogies.json, brief__analogies.json)
- Time-series chart in 10-second bins with a vertical marker at the moment the intervention is applied and a dashed pre-trend projection, shown as illustration next to the seeded result. (research__sustainability-benefit.json, brief__sustainability-benefit.json)
- Staff-hours tile may show a ringgit conversion at RM12-14 per staff-hour only with an 'estimate' label, worded as staff redeployed. A wage tooltip can cite RM1,700 minimum wage and 'RM2,000 proposed for June 2027'. (research__business-case-my.json)
- Persistent 'data diet' byte counter: bytes sent as counts versus bytes a video stream would have sent, with the assumed bitrate printed on it. No kWh or CO2 on this widget. A verifier warned that '99.8% fewer bytes' also argues the system barely needs 5G, so the 5G delay feature needs a latency-dependent use such as the staff confirm tap. (brief__sustainability-benefit.json; verify__sustainability-benefit__corroborate.json)
- The simulated 5G delay belongs on the staff confirm loop: alert shows 'unconfirmed', a phone tap ('Still there' / 'Not there') flips it on the supervisor view, two 'Not there' taps dismiss and log a false alert, no tap turns it grey 'unverified' and escalates. (research__analogies.json, brief__analogies.json)
- Optional people-centred metric: person-minutes of blockage avoided (blocked seconds x people passing per second). Optional second benefit metric: variability of wait beside mean wait. (research__sustainability-benefit.json, brief__analogies.json)
- Festive-peak arrival curve, fitting-room and checkout service rates, and any baseline wait are not in these files. Show them as scenario inputs labelled 'synthetic assumption', and use a fictional store name to avoid implying affiliation. Analogy references, if shown at all, cap at three (supermarket, Waze, highway) and sit outside the main view. (research__business-case-my.json, research__analogies.json)

### Claims that must not be made
- Any 'saves X% energy' claim. The prototype controls no ACMV equipment; say 'enables' and 'first pilot test'. (research__sustainability-benefit.json, brief__sustainability-benefit.json)
- The illustrative '10 GWh mall x 6.1% = 610 MWh, about 451 t CO2e and RM278,000 a year' line, or any ringgit or CO2 saving built on the LBNL 6.1% office figure. All three verifiers said drop it. (brief__sustainability-benefit.json killedClaims)
- '20-50% HVAC savings from occupancy control' as a field result. (brief__sustainability-benefit.json, research__sustainability-benefit.json)
- 'HVAC is 60% of a mall's electricity'. National data give 42% commercial and 46.7% trade sector. (research__sustainability-benefit.json, brief__sustainability-benefit.json)
- 'Space cooling is 42% of Malaysian commercial electricity' without the scope label. It is Peninsular Malaysia, 2016 survey. (brief__sustainability-benefit.json killedClaims)
- 'Every 10 minutes in the security queue means 30% less retail spend'. No traceable source. (research__sustainability-benefit.json, brief__sustainability-benefit.json)
- Converting avoided uplink bytes to kWh or CO2 using GSMA's 0.15 kWh/GB. (brief__sustainability-benefit.json killedClaims)
- 'Malls must display BEI labels under EECA', or NEEAP 2.0's 13.2% as an absolute cut (it is against business-as-usual). Do not claim GBI or GreenRE green-building points. (brief__sustainability-benefit.json)
- Cleaning or security rostering savings as established or in the headline (Tork 91% is vendor data). (research__sustainability-benefit.json, brief__sustainability-benefit.json)
- Presenting the Singapore 2018 (n=251) 89%/34% figures, Hong Kong studies or the 56% Adyen payment-speed figure as Malaysian queue-abandonment statistics. No Malaysian queue survey was found. (research__business-case-my.json)
- That a queue across a walkway is illegal or that malls face large fines (21 overcrowding notices in 2024; s.10 fine tops out at RM5,000). Do not quote UBBL design values as legal limits. (research__business-case-my.json)
- The RM2,000 minimum wage as fact (it is a single-outlet proposal for June 2027), or a job-cutting benefit message. (research__business-case-my.json)
- That KLIA achieved under-10-minute waits or is a solved case. It is a stated aim; use KLIA only as 'sensing without an action loop'. (brief__analogies.json, research__analogies.json)
- Vendor or company numbers stated as independent fact (Kroger 4 min to under 30 s, Tampa General 25% / USD 40M, Cincinnati one third, Berlin 10%). Say 'the company reports'. (research__analogies.json, brief__analogies.json)
- Kroger's 15 and 30 minute forecast horizon as the demo's warning time. Claim minutes of warning and measure it. (research__analogies.json, brief__analogies.json)
- Robot or agentic-operations claims in the live demo (Athens n=10 with no wait result; Tampa airport published no figures), and any claim that virtual queues shorten physical retail queues. (research__analogies.json, brief__analogies.json)
- Waze 'confidence 5/10' (that is the reliability score), Disney's command centre being 'underground', Texas I-35 'up to 45%' as the headline (cite about 44%), and staff taps as ground truth. (brief__analogies.json killedClaims)
- A perceived-wait benefit from occupying or entertaining the queue, or a measured benefit from haptic alerts or floor light cues. (research__analogies.json, brief__analogies.json)
- 'Nobody does video analytics in Malaysian malls'. AI CCTV already exists (1 Utama vendor case). (research__business-case-my.json)
- A single before/after pair, or a quiet 'before' against a busy 'after', presented as proof; and any simulated number shown without a 'simulated' label. (research__sustainability-benefit.json)

## privacy-competitors

### Requirements
- [reported] Render shoppers as anonymous dots or a heat layer on the 3D floor plan. No 'Person #17' labels, no per-person trails, no live-video view anywhere in the supervisor UI.
  - Why: The file says ID labels or trails look like individual tracking even if nothing is stored, and that the supervisor needs to see the queue, not the people. ADMP guidance defines profiling as evaluating behaviour, location or movements, so per-person movement profiles must never be built.
  - Source: research__privacy-regulation.json
- [reported] No faces, face templates, age/gender/emotion attributes, Wi-Fi/Bluetooth MAC, audio or appearance (ReID) signatures in the simulated pipeline or on screen. Show these as a 'never collected' list.
  - Why: Malaysia's amended PDPA defines biometric data broadly with no unique-identification qualifier and treats it as sensitive (explicit consent, impossible to collect from walk-in shoppers). The DPIA Guideline's own cautionary examples are a retail chain using facial recognition and a retail app tracking movement paths and dwell time.
  - Source: research__privacy-regulation.json
- [weak] Fitting-room zone: the files contain no rule specific to fitting rooms. The nearest content is a sensor-agnostic zone-count schema fed by camera-free sensors (thermal, radar, LiDAR) for places where cameras are inappropriate (washrooms, prayer rooms, clinics). If the demo shows 'no camera in fitting rooms', present it as a count-only, camera-free zone and do not cite a legal source for it.
  - Why: The task asks for a visible no-fitting-room-camera constraint, but the research only supports it by analogy. Flagged so nobody invents a citation.
  - Source: research__privacy-regulation.json
- [reported] Label the whole scene as simulation on screen. Shoppers are synthetic; never use footage of real shoppers, including in a backup video.
  - Why: Real shopper footage would be personal data needing notice and consent. The file says to use synthetic or consented clips and label them 'simulation' on screen.
  - Source: research__privacy-regulation.json
- [reported] Add a 'Data footprint' panel per incident plus a 'show payload' button revealing the actual JSON sent over the simulated 5G link. Whitelisted fields only: zone_id, timestamp, count, arrivals, queue_len, overlap_pct, confidence, uncertain.
  - Why: Vendors already market count-only, on-device privacy as standard, so the file says differentiation must come from making it visible and testable in the demo. The panel answers 'what data is retained and why' in about 20 seconds.
  - Source: research__privacy-regulation.json
- [reported] Store and display zone aggregates only. No per-track rows (entry time, exit time, path). Suppress or round small counts in any export view.
  - Why: Aggregates that cannot be linked to an individual fall outside the PDPA personal-data definition (the file marks this as an inference, the regulator has not ruled on video-derived counts). Per-track rows could be re-linked to the venue's own CCTV and collapse that argument.
  - Source: research__privacy-regulation.json
- [reported] Any evidence snapshot attached to an alert must be privacy-rendered (dots on the floor plan, or boxes/stick figures on a blank background), with a visible self-delete countdown. No blurred or pixelated imagery.
  - Why: Singapore's PDPC says blurred or pixelated people can remain identifiable, so a blurred screenshot is not anonymous. A countdown shows retention by construction.
  - Source: research__privacy-regulation.json
- [reported] Interventions are recommendations that a human confirms. Show confidence on each alert, a live 'uncertain' state, and an explicit confirm/dismiss step. No action is ever taken about an individual shopper.
  - Why: ADMP Guideline: AI must not be the sole factor in decisions concerning a data subject, and controllers should acknowledge the limitations of AI. Recommending an action about a space keeps the demo below the ADMP threshold.
  - Source: research__privacy-regulation.json
- [reported] Show the shared staff pool as role IDs (for example 'Supervisor-1'), never named people. Report response time per alert or per shift, never as an individual staff score or staff location trace. Staff verification input is fixed labels only (confirmed / false alarm / reason code), no free text or photo.
  - Why: Measuring named floor staff is employee monitoring, which the DPIA Guideline uses as an example of high-risk AI. Free text would let staff type descriptions of people.
  - Source: research__privacy-regulation.json
- [reported] Place a bilingual (Bahasa Melayu and English) notice object at the store entrance and before the monitored zone in the 3D scene, stating purpose, 'does not recognise faces and stores no images', a QR code and a DPO contact placeholder.
  - Why: PDPA s.7 requires written notice in the national and English languages, and flow analytics is a new purpose beyond 'CCTV for safety' that needs notice before use. A QR transparency page can double as visitor guidance.
  - Source: research__privacy-regulation.json
- [verified] Lead the comparison view with a packaged obstruction/overlap KPI (overlap percentage and overlap duration, separate from queue length) and a before/after card attached to every intervention. Word the gap as 'we found no public product that reports this'.
  - Why: Both verification passes say this differentiator survives only in that narrowed form: no reviewed vendor page publishes a walkway-overlap metric, but Axis and Verkada can approximate spill detection with a second occupancy zone or crowd alert, so the edge is the packaged KPI plus before/after proof, not detection.
  - Source: verify__competitors__corroborate.json
- [verified] Do not present queue forecasting, threshold alerts or an 'open another till' recommendation as novel. Treat them as table stakes and differentiate on before/after evidence, per-detection uncertainty and the 'possible group, not a queue, please confirm' prompt.
  - Why: FootfallCam's 15-minute queue forecast with staff actions is confirmed on its page. Tapway (Malaysian, U Mobile EIP partner, ITMAX subsidiary) sells queue length per lane with an open-another-till alert on existing CCTV. Verkada has crowd-threshold and occlusion alerts, so 'incumbents hide occlusion from the operator UI' must be dropped.
  - Source: verify__competitors__reality.json
- [reported] Do not build a generic footfall dashboard look (zone counts, heatmaps, wait-time charts as the hero). Position the product as a response layer that could ingest incumbents' zone counts, with a live confirmed/false-alert ledger in place of a single accuracy percentage.
  - Why: Zone counting is the most commoditised layer (free on Axis and Meraki cameras) and would read as a clone. Incumbents publish one accuracy percentage; a visible missed/false-alert ledger is argued to be more credible.
  - Source: research__competitors.json
- [reported] Any LLM/agent recommendation step receives aggregate JSON and alert history only, never frames or identifiers. Separate 'demo assets we store' from 'what the pipeline stores' wherever the UI says nothing is stored.
  - Why: Sending frames to a cloud model discloses personal data and may be a cross-border transfer. The file warns against saying 'no frames are stored' when the prototype itself keeps clips, screenshots or logs.
  - Source: research__privacy-regulation.json

### Numbers

| Name | Value | Unit | Status | Source |
|---|---|---|---|---|
| PDPA penalty for breaching a Personal Data Protection Principle (controller or processor), fine and/or imprisonment | up to 1,000,000 and/or up to 3 | RM / years | reported | research__privacy-regulation.json |
| Breach notification deadlines: to Commissioner / to data subjects after that | 72 / 7 | hours / days | reported | research__privacy-regulation.json |
| DPIA and DPO trigger: personal data subjects / sensitive data subjects | more than 20,000 / more than 10,000 | data subjects | reported | research__privacy-regulation.json |
| Raw video frames retention (design choice, RAM only, never written or uplinked) | less than 1 | seconds | hypothetical | research__privacy-regulation.json |
| Per-frame detections rolling buffer (design choice, RAM only) | about 2 | seconds | hypothetical | research__privacy-regulation.json |
| Ephemeral track ID hard cap (random per-camera integer, never transmitted or stored) | 10 | minutes | hypothetical | research__privacy-regulation.json |
| Zone aggregate payload cadence / retention (one JSON message per zone; design choice) | 1 / 30 | seconds per message / days retained | hypothetical | research__privacy-regulation.json |
| 15-minute roll-up retention (design choice; minimum 13 for year-on-year festive comparison) | 24 (minimum 13) | months | hypothetical | research__privacy-regulation.json |
| Alert events, operator actions and staff verification labels retention (design choice) | 12 | months | hypothetical | research__privacy-regulation.json |
| Evidence snapshot auto-purge: default / maximum (design choice; 72 h is the EDPB benchmark the file cites) | 24 / 72 | hours | hypothetical | research__privacy-regulation.json |
| Small-count suppression threshold in exports (round or hide cells below this) | 5 | people per cell | hypothetical | research__privacy-regulation.json |
| FootfallCam queue forecast horizon (vendor claim for supermarket checkouts, quote confirmed on page, no validation data) | 15 | minutes | verified | verify__competitors__corroborate.json |
| FootfallCam case-study wait time before / after (anonymous vendor case study, figure confirmed on page only) | 6.5 / 3.2 | minutes | verified | verify__competitors__corroborate.json |
| V-Count queue report refresh: real-time mode / default | 1 / 10 | minutes | verified | verify__competitors__reality.json |
| V-Count queue sensor ceiling mount height | 2.2 to 7 | metres | verified | verify__competitors__reality.json |
| Legacy Axis Queue Monitor example trigger (manual example for a discontinued product, not a benchmark; handles up to 3 queue areas) | 3 or more people for more than 10 | people / seconds | verified | verify__competitors__corroborate.json |
| Verkada Queue Trends queue regions per camera | 1 | region per camera | verified | verify__competitors__reality.json |
| Xovis claimed registration rate of people in covered area (current vendor page, real-time monitoring) | up to 98 | percent | verified | verify__competitors__reality.json |
| Demo target for obstruction-to-alert time (team target; verifier says this matches incumbents, does not beat them) | under 10 | seconds | hypothetical | research__competitors.json |
| Before/after card window around an intervention (overlap seconds and queue length before vs after) | 5 / 5 | minutes before / minutes after | hypothetical | research__competitors.json |

### Interface implications
- Shoppers are identical anonymous dots (or a heat layer) with no IDs, no trails and no avatar faces. There is no live-video or camera-feed panel anywhere. (research__privacy-regulation.json)
- Permanent footer chip with live counters: 'Frames stored: 0 | Faces recognised: 0 | Sent over 5G last minute: x KB'. It doubles as the 5G argument (kilobytes of counts, not video). (research__privacy-regulation.json)
- A persistent 'SIMULATION' label on the scene, since all shoppers are synthetic. (research__privacy-regulation.json)
- 'Data footprint' drawer for the incident just replayed: N count samples, 1 alert record, 2 operator actions, 1 stick-figure snapshot with a self-delete countdown, 0 frames, 0 faces, plus a 'show payload' button exposing the whitelisted JSON (zone_id, timestamp, count, arrivals, queue_len, overlap_pct, confidence, uncertain). (research__privacy-regulation.json)
- Each zone can enter a visible 'uncertain' state (view blocked) and a 'possible group, not a queue, please confirm' prompt, with one-tap confirmed / false alarm / action-taken replies. The uncertain state must be per detection, not just a camera-blocked alert, because Verkada already has occlusion alerts. (research__competitors.json, verify__competitors__corroborate.json)
- Every recommended intervention shows confidence and needs a human confirm before it applies. Staff appear as role IDs from the shared pool, with timing shown per alert or shift, never per named person. (research__privacy-regulation.json)
- Hero visual of the same-seed baseline versus optimised comparison is a before/after card per intervention (overlap or obstruction percentage, overlap duration, queue length, 5 minutes before vs after), not a generic footfall chart. (research__competitors.json, verify__competitors__reality.json)
- A live ledger such as '7 of 8 alerts confirmed today, 1 group mistaken for a queue' replaces a single accuracy percentage. (research__competitors.json)
- A bilingual BM/EN notice object with QR code at the store entrance in the 3D scene. The fitting-room zone is drawn as count-only with no camera icon (camera-free sensing is supported by the files only by analogy to washrooms and prayer rooms). (research__privacy-regulation.json)
- Forecast and 'open another till' style recommendations are shown as supporting elements, not the headline, since FootfallCam and Tapway already claim them. Display alert latency as a measured value without a 'faster than incumbents' badge. (verify__competitors__reality.json, verify__competitors__corroborate.json)

### Claims that must not be made
- 'PDPA-compliant' or 'certified' (no certification scheme exists; say 'designed for'). (research__privacy-regulation.json)
- '100% anonymous', 'fully anonymous', 'no personal data is processed', or 'exempt from the PDPA' / 'the PDPA does not apply' (a real camera still captures people; the venue still owes notice, a DPO and a DPIA). (research__privacy-regulation.json)
- 'GDPR-compliant' (wrong jurisdiction), 'data user' (now 'data controller'), 'Malaysia's AI Act' (the AI Governance Bill is not tabled). (research__privacy-regulation.json)
- Calling blurred or pixelated imagery anonymous. (research__privacy-regulation.json)
- 'No frames are stored' without separating demo assets the prototype keeps from what the pipeline stores. (research__privacy-regulation.json)
- Quoting the old RM300,000 / 2-year figure for principle breaches, or saying Malaysia has no breach notification or that biometric data is undefined. (research__privacy-regulation.json)
- 'No one can tell a queue from a crowd' or 'no one predicts queues' (Xovis and FootfallCam publicly claim both), or any 'nobody does X' sentence; say 'we found no public product that reports X'. (research__competitors.json, verify__competitors__corroborate.json)
- That incumbents cannot detect queue spill into a walkway (Axis and Verkada can approximate it with a second occupancy zone or crowd alert; Veovo and Xovis claim unstructured-queue handling). (verify__competitors__reality.json, verify__competitors__corroborate.json)
- That incumbents keep occlusion out of the operator UI (Verkada has Occlusion Alerts). (verify__competitors__corroborate.json)
- That 'under 10 seconds' alerting beats incumbents, or that the Axis '3 people for 10 seconds' example or V-Count's 1-minute refresh is the industry benchmark (Xovis and Axis claim real-time triggers). (verify__competitors__reality.json, verify__competitors__corroborate.json)
- Citing AXIS Queue Monitor (support expired 2026-11-30) or Azure Spatial Analysis as live competitors. (research__competitors.json, verify__competitors__reality.json)
- 'Meraki requires top-down 2.5-4 m' (it is best-results guidance for MV33/MV93 fisheye models only), or using Density's expired 2024 install prices ($350-2,200) as current. (verify__competitors__reality.json, verify__competitors__corroborate.json)
- That Tapway has no people-counting or queue offer, or quoting its USD 25/month price as current (2024 figure, no longer published). (verify__competitors__reality.json, verify__competitors__corroborate.json)
- Vendor accuracy figures (95-99%) as independent facts, or comparable accuracy from an eye-level phone camera. (research__competitors.json)
- Invented competitor prices, or a single FootfallCam mall price (its own pages conflict: $3,300-9,970 versus $1,100-2,000). (research__competitors.json, verify__competitors__corroborate.json)
- Calling the Sunway smart-mall programme or CelcomDigi PoC a failure or rival product, or presenting Sunway as an open adopter (it already names Huawei and CelcomDigi as partners). (research__competitors.json, verify__competitors__corroborate.json)

## stack

### Requirements
- [reported] Sensor layer emits one event envelope for every message: {seq, ts, source, type, zone_id, payload, simulated}. The log is append-only JSONL, seq is the event id, and each demo act (baseline, optimised, failure cases) is its own recorded log so it plays identically every time. Scrub bar, reconnect and before/after comparison all read the same log.
  - Why: One contract drives the 3D scene, the charts and the comparison. Same-seed baseline vs optimised becomes two logs keyed by seq, not two code paths.
  - Source: research__oss-accelerators.json (shortlist 5, ideas); brief__oss-accelerators.json (shortlist 5, blueprintImplications)
- [reported] Per-zone sensor payload, one small JSON message per second per zone: timestamp, zone count, queue length, walkway-overlap flag, mean (or median) dwell, and a confidence / 'uncertain' flag. Presence is decided by the foot point (bottom centre), and a queue member needs dwell above about 3 s plus low speed, so a zone count is not treated as a queue.
  - Why: This is exactly what the simulated sensor in the twin must fake for each of the four zones. A shopper walking through the fitting-room or checkout zone must not inflate the queue number.
  - Source: research__cv-stack.json (processing loop steps 5-7, pitfalls)
- [verified] Expose three flow measures per zone: arriving, waiting, passing through. Topic shape to mirror: site/{site}/zone/{zone_id}/count (total, active, waiting) and site/{site}/event/region/{zone_id}/{event_type}. Deriving 'waiting' as total minus active is the team's own mapping, not a Frigate feature.
  - Why: Maps one to one onto the organiser's 'observe flow' step and the stationary-group failure case; gives the simulated shoppers three states the UI can colour.
  - Source: research__oss-accelerators.json (shortlist 4, finding 5); verify__oss-accelerators__source.json and verify__oss-accelerators__reality.json (claim 5 confirmed, mapping caveat)
- [reported] Every event carries simulated: true and the UI renders it as a permanent visible badge (SIMULATION / REPLAY (recorded) / LIVE). The simulated 5G delay must be labelled as simulated network emulation. Use provenance prefixes (SIM_, SYNTH_, AIGEN_, STAGED_, STOCK_) if any non-simulated asset is shown.
  - Why: The organiser rule 'simulations must be labelled' is cited across files; an unlabelled twin or fake latency number fails in Q&A.
  - Source: research__oss-accelerators.json (working rules); brief__oss-accelerators.json; research__demo-data.json (provenance); research__tencent-cloud-deploy.json (latency chip idea, replay badge)
- [reported] Division of labour for AI: the simulation/sensor layer produces every number (counts, dwell, overlap seconds); a forecaster predicts; the LLM only words the alert and picks one action from an enumerated SOP list; a human approves dispatch. No agent framework: a status column (proposed, approved, dispatched, verified) is the human-in-the-loop.
  - Why: Cheap fast LLMs hallucinate in roughly 4-14% of summaries and VLMs cannot count dense scenes, so any LLM-originated number or free-form action is a liability in a judged demo.
  - Source: research__llm-vlm-agent.json (design rule, function 3, pitfalls)
- [reported] Recommendation card schema (code-validated): headline_en (max 90 characters), headline_bm, action_id from {open_second_lane, redirect_queue_inside, send_marshal, check_camera, monitor}, reason (max 25 words), sop_ref. Reject any number not present in the input facts; on timeout over 3 s or invalid JSON fall back to a pre-translated template. Operator controls: Approve and dispatch / Edit / Dismiss; floor staff answer Confirmed / False alarm / Camera blocked.
  - Why: Defines the exact shape of the 'recommended interventions' element. The enumerated list must be remapped to this store's interventions (shared staff pool moves between main sale, same-sale stock, fitting rooms, checkout), but the pattern of enumerated ids plus template fallback stands.
  - Source: research__llm-vlm-agent.json (AI function 3)
- [reported] Forecast = fluid queue model, always on: L(t+h) = max(0, L(t) + (lambda - c*mu)*h); time-to-spill = (Lstar - L)/(lambda - c*mu); what-if is the same formula with a different server count c. Headline output is one number, P(spill within 5 minutes), paired with the counterfactual, then predicted versus actual is compared after the action. Chronos-3-tiny is an optional second model, CPU Python only, 2 days old.
  - Why: The fluid model is plain arithmetic that runs in the browser with no backend, and its what-if (c staff) is the same lever the optimised run pulls from the shared staff pool.
  - Source: research__llm-vlm-agent.json (AI function 2, ideas)
- [reported] Include an explicit UNCERTAIN / 'verifying' / 'unverified' state per zone. When the view-health signal trips (blocked camera), the zone goes 'uncertain' and stops reporting counts rather than showing a wrong number. Verdict vocabulary to reuse: confirmed / rejected / verification-failed, plus 'uncertain - verify on site'.
  - Why: Turns the organiser's failure cases (stationary group, blocked camera) into a visible product feature of the twin instead of a hidden weakness.
  - Source: research__cv-stack.json (view-health recommendation); research__llm-vlm-agent.json (decision policy, ideas)
- [reported] The judged URL is a static deterministic replay that makes zero API calls: precompute zone counts, alerts and LLM-written briefs into static JSON shipped with the site. Host on EdgeOne Makers created in the overseas area (edgeone makers deploy ./dist -n <name> --site global -a overseas), submit the plain project domain (never a tokenised preview link or Cloud Studio preview), mirror the same dist on a second host, and test in incognito on mobile data. Add a seeded scenario selector in the URL (e.g. ?scenario=spill).
  - Why: A no-sign-in URL that works with the laptop closed is a submission rule; quotas, cold starts and expired keys cannot break a static page. Area cannot be changed after project creation.
  - Source: research__tencent-cloud-deploy.json (recommendations, pitfalls, ideas); research__tencent-tools.json (Cloud Studio links temporary)
- [reported] Keep the whole twin (simulation, sensors, forecast, 3D) in the browser. Do not design around Makers functions holding WebSockets or streaming SSE (undocumented), do not use Makers KV for live state, and do not plan a hosted Python backend (Hugging Face Gradio/Docker Spaces need a paid plan, hosted PartyKit shut down 23 Oct 2026, Cloudflare Quick Tunnels do not support SSE and change hostname on restart).
  - Why: Every server-side realtime path researched is either undocumented, stale by up to a minute, paid or dead. A client-side simulation sidesteps all of them.
  - Source: research__tencent-cloud-deploy.json (findings, pitfalls)
- [reported] If any live LLM call is kept, it goes through a Makers function proxy (edge-functions/api/brief.js) with the key in a console environment variable, an origin check, hard max_tokens, a per-IP rate limit and a canned fallback. Endpoints: https://ai-gateway.edgeone.link/v1 with a @makers/... built-in model, or https://tokenhub-intl.tencentcloudmaas.com/v1 with hy4-flash (send thinking disabled). No model key in client JavaScript; rotate any key that appears in a CodeBuddy recording.
  - Why: Sponsor-native model path without leaking a key from a public static page; TokenHub needs identity verification (2-4 business days) so the canned/pre-recorded path must be good enough alone.
  - Source: research__tencent-cloud-deploy.json (LLM proxy recommendation, pitfalls); research__llm-vlm-agent.json (text LLM choice, TokenHub findings)
- [reported] CodeBuddy/WorkBuddy usage proof is captured during the build, not after: open Session Trace before the first prompt (tracing starts from the next prompt, no export), start each feature in Plan mode and keep the plan file from ~/.codebuddy/plans/, save CLI /export and /cost per session, keep docs/ai-usage/PROMPTLOG.md (time, tool, mode, model, prompt summary, artefact, human correction), about 8 full-window screenshots, one 30-45 s CodeBuddy clip and one 20-30 s WorkBuddy clip, plus a 60-word 'how we used the tools' paragraph. Caption every screenshot because the UI mixes 'CodeBuddy' and 'WorkBuddy Code'. Deploying once from the CodeBuddy IDE Deploy button to EdgeOne Makers, screen-recorded, adds sponsor proof.
  - Why: In the closest precedent (a different Tencent hackathon) missing usage proof stopped scoring entirely and 'mastery of AI tools' sat under a 20% criterion. AI NXT's exact proof format is not confirmed.
  - Source: research__tencent-tools.json (proof protocol parts 1-3, findings); research__tencent-cloud-deploy.json (CodeBuddy deploy button)
- [verified] One AGENTS.md at the repo root drives CodeBuddy and other agents; never create a CODEBUDDY.md, because CodeBuddy then stops reading AGENTS.md. Write contracts/ (zone.schema.json, event.schema.json) first and freeze it by midday on day 1; give each agent session one folder plus the contract; commit recorded scenarios early so the UI is built against replay.
  - Why: The rules file doubles as CodeBuddy proof, and a frozen event contract lets the 3D view, forecast and comparison be built in parallel agent sessions.
  - Source: research__oss-accelerators.json (finding 9, repo layout, working rules); brief__oss-accelerators.json; verify__oss-accelerators__source.json and verify__oss-accelerators__reality.json (claim 9 confirmed)
- [reported] Open-source parts worth reusing in the web twin: Vite scaffold via 'pnpm dlx shadcn@latest init -t vite' for UI chrome (dashboard-01 block optional); mourner/simpleheat (BSD-2-Clause) for heatmaps instead of stale heatmap.js; Kenney 'Mini Characters' (CC0, animated) as three.js shopper models; JuPedSim's queue-stage pattern (head-of-queue release at a set service time, least-targeted lane choice) as the model for synthetic shoppers; rendering people as anonymous dots/low-poly figures. Do not adopt tldraw (custom licence), Tremor (stale), Refine, any repo without a licence file, or anything importing ultralytics unless the repo is published under AGPL-3.0. Do not build a Unity/3D crowd pipeline.
  - Why: No turnkey queue-analytics app exists to fork; licence and dependency traps cost more time than missing code. No research file names a 3D engine or 3D digital-twin library, so the three.js choice rests only on one untested idea in the demo-data file.
  - Source: research__oss-accelerators.json; brief__oss-accelerators.json; verify__oss-accelerators__reality.json (shadcn Vite scaffold, simpleheat version/licence); research__demo-data.json (Kenney idea, JuPedSim, Unity pitfall); research__cv-stack.json (anonymous dots idea)

### Numbers

| Name | Value | Unit | Status | Source |
|---|---|---|---|---|
| Sensor message rate per camera node (recommended) | 1 | JSON message per second | hypothetical | research__cv-stack.json |
| Uplink data volume of zone-count JSON leaving the camera node (author estimate) | about 1 | KB per second | hypothetical | research__cv-stack.json |
| Size of one zone-count uplink message for the 5G story (author estimate) | about 200 | bytes | hypothetical | research__tencent-cloud-deploy.json |
| Dwell threshold before a person in the queue zone counts as queuing (starting value) | about 3 | seconds | hypothetical | research__cv-stack.json |
| Zone inertia default in Frigate (consecutive frames before presence counts) | 3 | frames | verified | brief__oss-accelerators.json; verify__oss-accelerators__source.json; verify__oss-accelerators__reality.json |
| Rule-based narrator window in Intel smart-building-digital-twin (rolling event text window) | 300 entries, 5 s snapshots, described as a 10-minute window | entries / seconds / minutes | verified | brief__oss-accelerators.json; verify__oss-accelerators__reality.json; verify__oss-accelerators__source.json |
| FastAPI built-in SSE keep-alive ping interval (only relevant if a hub is added) | 15 | seconds | verified | research__oss-accelerators.json; verify__oss-accelerators__source.json; verify__oss-accelerators__reality.json |
| Spill forecast horizon for the headline probability | 5 | minutes | hypothetical | research__llm-vlm-agent.json |
| Queue log / forecast sampling interval | 10 | seconds | hypothetical | research__llm-vlm-agent.json |
| Adjudicator starting thresholds: confirmed at or above / rejected at or below (to be tuned on labels) | 0.8 / 0.3 | probability | hypothetical | research__llm-vlm-agent.json |
| Timeouts: LLM copilot fallback to template / verification timeout (NVIDIA VSS default) | 3 / 5 | seconds | reported | research__llm-vlm-agent.json |
| Hallucination rate of cheap fast LLMs on Vectara summarisation leaderboard (30 Nov 2026) | roughly 4-14 (DeepSeek-V4.1-Flash 4.2, gpt-oss-120b 14.2) | percent of summaries | reported | research__llm-vlm-agent.json |
| Dense-scene counting accuracy of multimodal LLMs on HoloCount (best model / Gemini-3-Flash-Preview / most open models) | 49.0 / 12 / below 10 | percent accuracy | reported | research__llm-vlm-agent.json |
| Scripted spill-and-response timeline (T2): total length, queue grows 2 to 7, crosses walkway, second lane opens, walkway clear | 180 s total; 2 to 7 people; about 60 s; about 120 s; about 150 s | seconds / people | hypothetical | research__demo-data.json |
| EdgeOne Makers Free plan static limits: max file size / files per project / Edge Function invocations | 25 MB / 20,000 files / 3,000,000 per month | MB / files / invocations per month | reported | research__tencent-cloud-deploy.json |
| Makers function limits: Edge Function CPU per execution / Cloud Function default max duration / free package size | 200 ms / 30 s (configurable to 120 s) / 128 MB | ms / s / MB | reported | research__tencent-cloud-deploy.json |
| Makers access and staleness traps: mainland-area preview link validity then HTTP 401 / KV edge caching staleness | 3 hours / up to 60 seconds | hours / seconds | reported | research__tencent-cloud-deploy.json |
| Sponsor LLM cost and quota: hy4-flash on TokenHub Singapore input/output price; Makers Models free built-in quota; TokenHub balance freeze for Hunyuan models | US$0.07 / US$0.281 per 1M tokens; 500,000 tokens per month; US$30 | USD per 1M tokens / tokens per month / USD | reported | research__llm-vlm-agent.json; research__tencent-cloud-deploy.json |
| Tencent Cloud international identity verification review time | 2-4 | business days | reported | research__tencent-cloud-deploy.json; research__llm-vlm-agent.json |
| CodeBuddy/WorkBuddy credits: Free plan / first-login bonus (valid 14 days) / Pro plan / hackathon grant | 100 per month / 250 / 2,000 per month for US$10 / 2,000 | credits | reported | research__tencent-tools.json |

### Interface implications
- A permanent mode badge on the 3D scene: SIMULATION, plus REPLAY (recorded) or LIVE; the 5G delay control carries its own 'simulated' label (research__oss-accelerators.json, research__tencent-cloud-deploy.json, research__demo-data.json).
- Zones are coloured by state on the floor, including a distinct UNCERTAIN / 'verifying' state that greys out the count instead of showing a number (research__cv-stack.json, research__llm-vlm-agent.json).
- Shoppers render as anonymous dots or low-poly figures, never video; visually distinguish arriving, waiting and passing-through, e.g. by colour (research__cv-stack.json, research__oss-accelerators.json, research__demo-data.json).
- One headline forecast number per zone, P(spill within 5 min), shown with its counterfactual for the recommended move, then predicted versus actual after the action (research__llm-vlm-agent.json).
- Recommendation appears as one compact card: short headline (max 90 characters), one enumerated action, a 'why' line built deterministically from the numbers, and Approve / Edit / Dismiss buttons; status moves proposed, approved, dispatched, verified (research__llm-vlm-agent.json).
- A latency chip (capture timestamp to render timestamp, p50/p95) makes the simulated 5G delay visible, and a counter of bytes sent versus an equivalent video stream makes the uplink/privacy point without text (research__tencent-cloud-deploy.json).
- A scrub bar and side-by-side or toggle 'before and after' comparison driven from the same event log by sequence number; scenarios selectable from the URL (?scenario=spill, ?scenario=stationary-group, ?scenario=occluded) so judges can reproduce each case (research__oss-accelerators.json, brief__oss-accelerators.json, research__tencent-cloud-deploy.json).
- An 'interruptions avoided' counter (candidate alerts rejected before reaching the supervisor) and, optionally, an evaluation view rendered from metrics.json: missed and false alerts, seconds from obstruction to alert (research__llm-vlm-agent.json, research__oss-accelerators.json).
- Heatmap layer on the floor can use mourner/simpleheat; avoid heatmap.js (research__oss-accelerators.json, verify__oss-accelerators__reality.json).
- A data-retention line is literal and short: only timestamped counts and alert events are kept, never frames; the event log is both the replay source and the retention answer (research__oss-accelerators.json, research__cv-stack.json).

### Claims that must not be made
- Do not say FastAPI resumes SSE streams from Last-Event-ID 'built in'; only SSE and the 15 s keep-alive are built in, replay is hand-written (brief__oss-accelerators.json killedClaims; both verify__oss-accelerators files).
- Do not say Intel's smart-building-digital-twin sample has an LLM narrator or that the LLM narrator was copied from Intel; its narrator is rule-based. An LLM over a rolling event window is the team's own addition (brief__oss-accelerators.json killedClaims; verify__oss-accelerators__reality.json).
- Do not say python-telegram-bot is GPL-3.0; it is LGPL-3.0 (brief__oss-accelerators.json killedClaims; verify__oss-accelerators__source.json).
- Do not say code written for pre-0.32 supervision is 'stale or broken'; it is redundant, not broken (brief__oss-accelerators.json killedClaims).
- Do not present 'waiting = total minus active' as a Frigate feature; it is the team's own mapping (brief__oss-accelerators.json; verify__oss-accelerators__source.json).
- Do not tell judges the stack is 'fully permissive' if anything imports ultralytics (AGPL-3.0) (research__cv-stack.json).
- Do not present simulated, synthetic or AI-generated material as real, and do not present the simulated 5G delay as a measured network result; never pool staged, synthetic and simulated results into one metric; AI-generated video is never counted in accuracy (research__demo-data.json; research__tencent-cloud-deploy.json).
- Do not claim an LLM or VLM counts people, measures overlap duration or originates any number or free-form action in the product (research__llm-vlm-agent.json).
- Do not quote vendor false-alarm reductions (30%, 45%, 62%, 89-90%) as independent results; they are vendor claims, none audited and none VLM-only (research__llm-vlm-agent.json).
- Do not present decision-model probabilities as guarantees, and do not present thresholds picked by eye as validated (research__llm-vlm-agent.json).
- Do not quote vendor model-only FPS or latency figures as end-to-end performance of the system (research__cv-stack.json).
- Do not claim EdgeOne Makers functions support WebSocket or SSE; the docs are silent (research__tencent-cloud-deploy.json).
- Do not state as fact how AI NXT issues its 2,000 credits or what proof format its judges require; both are inferred from a different Tencent hackathon (research__tencent-tools.json).
- Do not claim YOLO27 or any unreleased model is used; YOLO27 has no weights (research__cv-stack.json).

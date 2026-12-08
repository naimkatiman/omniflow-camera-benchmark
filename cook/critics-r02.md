# Round 2 critics

Three fresh-context critics (A general, B with an eye for 3D and composition, C on a different model with an eye for interface and honesty). They saw only cook/RUBRIC.md, cook/compare/r02, cook/stills/r02 and cook/motion/r02. Scores 1 to 10, R references are 8.5, bar is 9.9. Median, with min to max in brackets. All numbers are the critics' judgment, not measurements.

| Shot | layout | light | colour | surfaces | detail | text |
|---|---|---|---|---|---|---|
| S01 | 7.6 (7.6 to 7.8) | 7.6 (7.3 to 7.8) | 7.4 (7.1 to 7.7) | 7.8 (7.5 to 7.9) | 7.6 (7.3 to 7.8) | 8.0 (7.6 to 8.3) |
| S02 | 7.3 (7.0 to 7.3) | 7.4 (7.2 to 7.7) | 7.3 (6.9 to 7.6) | 7.6 (7.5 to 7.7) | 7.2 (7.0 to 7.2) | 7.4 (6.6 to 7.5) |
| S03 | 7.1 (7.0 to 7.4) | 7.5 (7.2 to 7.6) | 7.3 (7.2 to 7.5) | 7.6 (7.3 to 7.6) | 7.5 (7.4 to 7.8) | 7.2 (7.0 to 7.4) |
| S04 | 6.8 (6.5 to 6.9) | 7.5 (7.2 to 7.8) | 7.2 (7.1 to 7.5) | 7.3 (7.1 to 7.5) | 7.6 (7.4 to 7.7) | 7.5 (7.2 to 8.0) |
| S05 | 7.6 (7.1 to 7.6) | 7.5 (7.3 to 7.7) | 7.4 (7.3 to 7.6) | 7.9 (7.5 to 8.0) | 7.5 (7.3 to 7.7) | 7.8 (7.3 to 8.0) |
| S06 | 7.5 (7.3 to 7.5) | 7.0 (6.9 to 7.3) | 7.6 (7.3 to 7.6) | 7.4 (7.1 to 7.6) | 7.0 (6.8 to 7.3) | 8.0 (7.8 to 8.0) |
| S07 | 7.7 (7.2 to 7.7) | 7.2 (7.0 to 7.4) | 7.4 (7.3 to 7.8) | 7.4 (7.2 to 7.6) | 7.1 (7.0 to 7.2) | 7.6 (6.8 to 7.7) |
| S08 | 6.9 (6.7 to 6.9) | 7.6 (7.5 to 7.8) | 7.2 (7.2 to 7.6) | 7.6 (7.0 to 7.6) | 7.8 (7.6 to 8.0) | 8.0 (7.3 to 8.2) |
| all | 7.30 | 7.45 | 7.35 | 7.55 | 7.40 | 7.60 |
| round 1 | 7.0 | 6.8 | 7.3 | 7.3 | 7.0 | 7.7 |

| Motion sequence | median (range) |
|---|---|
| walk-pay | 6.6 (6.3 to 7.3) |
| walk-browse | 6.9 (6.5 to 7.2) |
| store-10x | 7.0 (6.7 to 7.5) |
| fly-to-pay | 4.0 (3.0 to 4.4) |
| dispatch | 5.1 (5.0 to 6.0) |

Would ship: no, no, no. What decided it: after Dispatch nothing visibly happens in the store for 64 simulated seconds (A, B); "Walkway 0.0 m" beside a visible spill and "Spill risk 100%" makes the product contradict itself (C). Weakest area: the camera (no fly, close shots badly framed) and the checkout story.

Lead's notes on two findings: the fly-to-pay capture was wrong, not the camera (the capture left the shot preset on, which pins the camera; the sequence is recaptured in round 3). "0.0 m" is the clear width left in the walkway, which is correct but unlabelled, so all three read it as a spill length.

## Findings, grouped by who fixes them

Region numbers are pixels in the 1920x1080 stills. (A), (B), (C) name the critic; two or three letters mean they agree.

### Engine and interaction (lead)
- (ABC) Dispatch in manual mode: the stepper stays on "Sent" for 64 s, no staff member walks the route, the queue grows from 10 to 15. The action must visibly start within seconds and the sequence must run through to the queue changing.
- (AB) Walk-pay: a customer joins the line through the stanchion row (frames 9 to 12); a passer-by walks through the hatched tail of the queue and the last person in it (frames 6 to 8).
- (ABC) Counts flicker at 2 Hz (35, 34, 36, 35 on zone A; checkout 10, 11, 9, 11); the walkway tag flips 0.0 m, 1.1 m, 0.0 m within a second. Needs hysteresis or a short hold.
- (AB) S08: three entering figures stand inside each other in the gate; two merge behind its back rail.
- (BC) S04: card says 7 waiting, the picture shows 8 to 11 standing in line.
- (B) S06 is captured at 25:00 when both stores are calm, so the pictures do not show the difference the numbers claim.

### Camera and framing (interface builder owns camera.ts)
- (ABC) S04: cubicles and queue fill only the band y 290 to 600; zone A crowd takes the lower 45 percent and is cut by the timeline; top third empty. Move in and up.
- (ABC) S08: the gate is a 400 by 250 px patch at bottom centre; zone A fills the middle; the header, alert card and zone B pill stack over zone B with model parts poking out between them; fitting pill pressed against the top edge.
- (ABC) S03: right card covers counter 1 and staff; the zone D pill touches the card corner; the model shows under and below the timeline (privacy board cut at 740-810, 920-960; strip at y 1055 to 1070); left wall is a 25 px black bar edge-on; zone D is a large bare floor.
- (ABC) S02: zone B pill jammed under the header with rack tops above the bar; bottom third is black wall slab and bare plinth; blue staff figure cut by the left screen edge behind the rail; lantern half under the Checkout card.
- (AB) S01: 800 px empty right column between the alert card and the numbers card; model held to 70 percent of the width; empty band y 860 to 960.
- (ABC) S05: model pushed right, empty band y 800 to 960, right card touches the back wall corner (1500-1530, 430-460).
- (ABC) S06: empty block bottom right (1510-1900, 780-1060); result panel ends at x 1498 and the right store at 1875; models are small.
- Fly-to-pay must be a visible eased move of about 1 s ending on the S02 framing.

### Interface (interface builder)
- (ABC) Walkway figures: "Walkway 0.0 m", "Spill risk 100%", "Walkway 100%" and the floor tag say one thing three ways and "0.0 m" reads as a spill length. One walkway figure, with its meaning in the label.
- (ABC) Unlabelled numbers: "65.0 s", "7.0 s", "71.0 s", "6:11" on alert cards; "4" over the arrow on the Sign card; option times 4:53, 0:53, 4:59 with tick bars that have no scale; "15" and "8" sharing one "/min"; S1 to S6 chips and icon-only row heads on the phone; "S4".
- (AB) Option rows: "Open counter 3 4:53" against "Do nothing 4:59" look the same. Show the saving against doing nothing.
- (B) Option times are predictions set in the same solid numerals as measured values.
- (ABC) A sliver of a second card shows under the alert card (y 540 to 548 in S02, y 458 in S05) and reads as a clipping error.
- (ABC) Receipt chart: no axis or time scale, end values unlabelled, third legend item is an icon with no word. (B) In S05 it plots a predicted and actual line with a tick and a time while the task is only "Sent".
- (ABC) State words: one zone is "Blocked" on the pill, "over limit" on the alert, "Spilling" on the card and "building" on another card at the same moment. Fitting pill shows an amber ring with a red "Blocked". One word and one colour per state everywhere.
- (ABC) Fitting pill "0 ⧖10" is two glyphs to decode. In S07 "⛋— ⧖–" reads as minus values.
- (BC) Fitting card: eight oversized black dots repeat "0 / 8 free"; legend shows states that are not present.
- (AB) Numbers card (Blocked, Wait, Served) is missing in S03, S04, S05, S07, so the footer changes width. "simulated" chip straddles its top border (1800-1880, 957-973).
- (ABC) S07 Delay panel: 5G selected at 31 ms while the header says "Stale 30 s"; "Counts 1.1 MB / Video 929 MB" and "Drop 10 s" are demo controls in the alert slot. "Link lost 30 s" is repeated on four pills, the header and the alert.
- (C) S08 Store card: forecast "115" is larger and bluer than the measured "81". (A) Label In and Out. (C) "15 /min" appears on the gate and in the card. Store reads "Clear" while zone A is over limit.
- (AC) S06: whiskers sit on a different baseline from their bars and do not centre on the bar ends (they are the 30-seed quartiles, the bar is this seed: say so in the picture or anchor them); blue check discs beside predicted values read as "verified"; warning icon beside "Verified"; orange ring on a red-filled zone; rail badges do not say which store they are about.
- (BC) Timeline: the future part of the curve is drawn like the past. Draw the forecast dashed or hatched, and fade it during an outage.
- (C) Phone: 60 px dead gap under "Open counter 3"; put reason and time there.
- (A) "Recommended" chip overlaps the option border.

### Scene, overlays and festive (scene builder)
- (ABC) Festive red is the state red: lanterns, SALE banner, curtain hems, hatch, pins and blocked fill are one hue, so lanterns read as alerts. Festive goes to deep crimson and gold; pure red is for state only. (C) Blue is used for the walkway outline, staff, selection and the recommended action.
- (ABC) Lanterns hang at head height: they pass through staff heads in S08 (1690, 420 and 1820, 460), the string crosses figures and the dispatch route tangles with it. Hang the garland above head height.
- (ABC) Zone pills and pins sit on the thing they describe (fitting pill on the cubicles in S01, S03, S05, S06, S08; zone A pill in the racks in S04). Every zone carries a pill and a pin for the same fact. One marker per zone, beside it with a leader.
- (AB) Zone outline: red and blue outlines run 6 px apart around zones A and D and read as misregistration.
- (ABC) S07: four blank white discs (562,330; 1082,307; 1148,505; 1098,640) are pins without a glyph; ghosted customers are so faint the store reads as empty; staff stay solid blue; hatch is the loudest texture and may shimmer.
- (ABC) Dispatch route: thin dashed line, no direction, ends at a ring behind counter 3 on the wall side, passes through the rope barrier; the dispatched staff member is found only by a 12 px tag.
- (ABC) Customer sign in S03 is 45 px wide and turned away; floor chevrons are pale ticks.
- (AB) Heat: flat blobs with a hard orange outline over pink floor; zone A reads as one noisy patch at overview scale.
- (ABC) "Entrance" floor lettering is hidden by the gate and figures. (C) The fitting alert pin pierces the cubicle roof edge. (AC) Unexplained blue crosshair ring on the fitting floor (555-630, 500-545). (C) Tall stanchion pole at (730-745, 590-815) in S02 has no visible base.
- (ABC) Cubicles: heavy uniform black top frames, eight identical curtains, occupants show as black balls on the rail. Vary curtain state, add an occupied lamp, thin the caps.
- (AB) Walls: black caps are the heaviest thing on screen, worst edge-on and in compare view. Inner walls blank white. Far right wall and the middle walkway are bare.
- (B) Light against the T renders: cooler and flatter, weak contact darkening under racks, counters and wall bases; figure shadows faint and short; stanchion shadows hairlines. S06 loses shadows altogether at its scale.
- (AB) S06: "Baseline" plate has a slanted grey flap, "OmniFlow" has none, and they align to opposite edges.
- (B) S02 back wall: a row of identical white boxes on a black cabinet.

### Figures and motion (figures builder)
- (ABC) Queue members are pixel-identical for 4.5 s, then several shift at once. Idle weight shifts and head turns; advance the line one person at a time with an eased step.
- (ABC) Browsers in zone A barely move: add small turns, steps and reaching gestures at racks.
- (A) Strides are over-long (lunge poses). (AB) At 10x figures jump between frames with nothing connecting positions.
- (B) Close to the camera (S04, S08) figures are visibly faceted, faceless and grey-skinned, and share two or three body shapes; garments on racks are flat slabs in five repeated colours.
- (B) State changes on pills have no transition: a short pulse when a zone changes state.

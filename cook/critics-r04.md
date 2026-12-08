| Shot | layout | light | colour | surfaces | detail | text |
|---|---|---|---|---|---|---|
| S01 | 8.0 (8.0 to 8.3) | 8.2 (8.2 to 8.4) | 8.2 (8.2 to 8.3) | 8.2 (8.0 to 8.3) | 8.4 (8.2 to 8.4) | 8.5 (8.4 to 8.8) |
| S02 | 7.9 (7.8 to 8.2) | 8.4 (8.1 to 8.4) | 8.2 (8.0 to 8.4) | 8.3 (8.2 to 8.3) | 8.5 (8.0 to 8.5) | 8.0 (8.0 to 8.3) |
| S03 | 8.0 (7.9 to 8.0) | 8.2 (8.1 to 8.3) | 8.3 (8.2 to 8.4) | 8.2 (8.1 to 8.2) | 8.3 (8.0 to 8.3) | 8.2 (7.9 to 8.4) |
| S04 | 7.6 (7.4 to 7.8) | 8.2 (7.8 to 8.3) | 8.2 (8.0 to 8.3) | 8.0 (7.9 to 8.1) | 8.1 (7.8 to 8.2) | 8.3 (7.8 to 8.6) |
| S05 | 7.8 (7.4 to 7.9) | 8.2 (8.1 to 8.3) | 8.1 (8.0 to 8.2) | 8.4 (8.1 to 8.5) | 8.4 (8.1 to 8.5) | 8.3 (7.9 to 8.5) |
| S06 | 8.0 (7.9 to 8.1) | 7.9 (7.9 to 8.0) | 8.2 (8.1 to 8.2) | 7.7 (7.6 to 7.7) | 7.8 (7.6 to 8.2) | 8.4 (8.3 to 8.4) |
| S07 | 7.9 (7.8 to 8.2) | 8.2 (8.0 to 8.2) | 8.3 (8.0 to 8.4) | 8.2 (8.2 to 8.2) | 8.2 (7.9 to 8.3) | 8.2 (7.9 to 8.2) |
| S08 | 7.7 (7.7 to 7.8) | 8.3 (8.2 to 8.5) | 8.2 (8.1 to 8.4) | 8.2 (8.0 to 8.3) | 8.3 (8.3 to 8.5) | 8.1 (7.9 to 8.5) |
| all | 7.90 | 8.20 | 8.20 | 8.20 | 8.30 | 8.25 |
| lowest shot | 7.6 (S04) | 7.9 (S06) | 8.1 (S05) | 7.7 (S06) | 7.8 (S06) | 8.0 (S02) |

| Motion sequence | median (range) |
|---|---|
| walk-pay | 6.6 (6.3 to 7.0) |
| walk-browse | 7.4 (6.8 to 7.4) |
| store-10x | 7.4 (7.3 to 7.4) |
| fly-to-pay | 8.0 (7.9 to 8.0) |
| dispatch | 7.7 (7.6 to 8.2) |
| all | 7.4 |

Would ship: A no, B no, C no.

- A decides on: The rendering and component finish are at or near the reference level. What decides it is that the timing language misleads: the 'Decision' timer counts up while reading as a deadline, and over-capacity zones are drawn grey. Operations software that misstates urgency should not ship until the timer becomes a real countdown (or is relabelled as age) and alarm states survive focus dimming.
- A weakest: Time and unit semantics across the UI. 'Decision 6:07' is a count-up age drawn with a stopwatch. '0:21 min' is ambiguous. The elapsed sim clock is shown as a wall clock on the phone. KPI times carry no units. 'Walkway blocked' is used as the metric for an entrance alert. Grey and dimmed pins sit on over-capacity zones. A manager cannot tell how long they have or how bad a zone is without reading closely.
- B decides on: No. The deciding issue is that on-map labels hide or contradict the state they report. A store manager is asked to trust a three-second read, and in the screens that matter most that read is compromised: the label for the dispatched staff member is buried under the Pay pill (S05), the floor label says 0.0 m while the card says 2.6 m during the fix (dispatch), and three equally loud red zones in the overview give no order of priority (S01). Fix pill and card collision handling (never cover the subject, never hop), bind every on-floor value to the same source as the card, and rank simultaneous alerts. With that done the stills would sit at about the reference level; the remaining items (comparison plaques, close-up crops in S04 and S08, the link-lost panel content, 1x idle motion) are polish.
- B weakest: The annotation layer over the 3D model: pills, cards and on-floor labels are placed without regard to what they cover or to each other, and they are the part that carries the three-second read. Evidence across the set: the Pay pill covers the staff tag and route in S05, the decision card and Zone A pill cover the crowd and a walking figure in S08, the Checkout card covers the Sale sign in S02, pills cover figures in S01 and S03, the Pay pill hops position four times in 5.6 s in walk-browse, and during dispatch the on-floor '0.0 m' label and 'Blocked' chip stay stale beside a card reading 2.6/3 m. The model itself (light, surfaces, detail) is at or near reference level; the layer on top of it is a full point below. Second weakest is 1x figure motion (walk-pay, walk-browse), which shows almost no believable movement.
- C decides on: No. The render is not the blocker: the real-time model is within about half a point of the T renders on light, colour and surfaces, short mainly on warm occlusion, heat-glow strength and hairline antialiasing. What decides it is overlay placement: in four of eight stills a pill or card covers the thing it reports on (S05 hides the dispatched staff member's 'S4' chip and part of the route, S08 puts the Zone A pill over a walker, S01 and S03 park pills on walkers in the walkway), which is a listed defect and undermines an operations view at a glance. Fix collision avoidance for pills first, then the two coherence breaks (S04 merged queue pair, S06 blocked queue at empty cubicles) and the frozen 1x queue.
- C weakest: Life at real-time speed at the checkout (walk-pay, 6.3): the product's hero subject, the queue that blocks the walkway, is effectively a statue at 1x while its hatch overlay changes shape underneath it. Runner-up in the stills: state pills and chips placed on top of the figures, staff label and route they describe (S01, S03, S05, S08), and S04's framing with an empty floor at the centre of the screen.

## Motion notes

- walk-pay (A, 7): Over 5.6 s at 1x the checkout queue is almost frozen. Pose changes between frames are minimal, the head of the line never advances and the red spill figures stand static. It is believable for a slow till but has no idle life (weight shifts, head turns). The B pin and the lantern string do not move. Little reads as 'live'.
- walk-pay (B, 6.6): Twelve frames over 5.6 s at 1x and the queue is close to a still image: no visible shuffle, weight shift or head turn, and nobody reaches or leaves a counter. Standing still is right for a queue, but nothing here proves the figures move believably. The red hatch changes size between frames 4 and 5 (small patch to full width) with no intermediate step visible, which reads as a pop. No state change is shown as it happens. Needs idle motion in the line, one served customer leaving in the window, and an eased hatch growth.
- walk-pay (C, 6.3): At 1x over 5.6 s the checkout line does not progress. A pixel difference between the first and tenth frame shows only 1 to 2 px outline changes on the queue figures (an idle sway), so at sheet scale the line reads as a still image: nobody steps forward, no customer leaves a counter, staff do not move. Meanwhile the red hatched walkway patch changes shape three times (narrow strip in frames 1-4, wider rectangle from frame 5, trapezoid from frame 9) with no visible change in the people causing it, so the overlay appears to pop on its own. Needs visible service events, a step-forward ripple down the line, and the hatch growing in step with a person arriving.
- walk-browse (A, 7.4): Shoppers walk in through the entrance and the entrance pin updates 57 to 58 to 60 as they cross, which is a good visible state change. Defect: the checkout '2/12' pin jumps position between frames 5 and 6 (and stays moved), a label snap rather than an eased move. Walk cycles in the walkway look plausible.
- walk-browse (B, 6.8): Walkers in the right corridor progress steadily and the entrance count ticks 57, 58, 60 as people come in, which is good. Two flaws. First, new arrivals at the gate appear as miniature figures in frame 6 and grow to full size by frame 8: people scaling up is not believable, fade them in at full size outside the door. Second, the Pay pill jumps position four times in 5.6 s (frames 1-5, 6-8, 9, 10-12), by several hundred pixels each time: a label that hops is harder to read than one that overlaps. Zone A browsers are nearly frozen across all frames.
- walk-browse (C, 7.4): Walkers on the right walkway advance at a believable pace frame to frame and arrivals come through the gate with the entrance count stepping 57, 58, 60, so state change is visible as it happens. Browsers in Zone A shift a little (confirmed by frame difference) but mostly hold one stance. Walkers arrive in clumps of three or four in the same gait phase. The checkout pill 2/12 relocates once between frames 5 and 6 (about 35 px right, 85 px down at full size) and then sits over walkers; whether that move is eased cannot be judged at 0.5 s sampling.
- store-10x (A, 7.3): Sim stepping is uneven. The clock stalls (16:12.0 at both 0.08 s and 0.20 s), then advances 2.7 s of store time in 0.14 s real (about 19x) against a 10x setting, which produces visible hitching. State changes are visible: Walkway blocked 0:30 to 0:45, fitting 16 to 14 to 12, Served 49 to 50. 'Decision 6:07 to 6:23' counting up confirms the label is an age, not a countdown.
- store-10x (B, 7.4): At 10x the store clock, KPI (walkway blocked 0:30 to 0:45) and counts (entrance 84 to 87, fitting 16 to 12) advance consistently and figures progress along sensible paths without teleporting at 0.1 s sampling. Nothing breaks. But no state transition occurs in the window: fitting falls from 16 to 12 against a capacity of 8 and the pill stays a static red 'Blocked', so there is no evidence of how a state change looks. Camera is static. Competent, not demonstrative.
- store-10x (C, 7.4): The whole store reads as alive at 10x: walkers cross the walkway, the clock runs 16:12 to 16:27.8, entrance goes 84 to 87, fitting 16 to 12, walkway-blocked climbs 0:30 to 0:45 and the timeline cursor advances. The first two frames share clock 16:12.0, a start-up hitch of about 0.2 s. Queues at fitting and checkout stay visually rigid while the numbers above them change, so the counts move more than the people do. Pills stay parked on the walkway through the whole run and walkers pass under them.
- fly-to-pay (A, 8): Camera move is eased in and out over about 1.1 s with intent (overview to checkout). Pins hide during the flight and return afterwards, which is correct. The Checkout and decision cards pop in fully between two frames with no visible transition. The confidence badge reads 'Likely' here but 'Confident' in the S02 still of the same alert.
- fly-to-pay (B, 8): Best sheet. Frame-to-frame deltas are small, then large, then small: the move is eased in and out and lands on a well-composed checkout framing in about 1.1 s. Pills fade out before the move and cards fade in after it. Flaws: the path yaws wide in frames 4-5 (fitting rooms swing through the left of frame) before settling, which is more rotation than a 1 s move needs; the left rail sits over the model throughout; the Checkout card fades in over the still visible Sale sign (frame 6); cards arrive only after the camera stops, so about 0.3 s of the move ends on an empty stage. Also a number mismatch on arrival: the map pill said Pay 13/12 and the card says Queue 10 at the same paused clock, with no label explaining zone count versus waiting count.
- fly-to-pay (C, 7.9): Camera move is eased: small steps in frames 1-3, large in 4-5, settling by frame 7 at about 1.1 s, with clear intent toward checkout. Old pills cross-fade out in frame 1. The Checkout card and decision panel are fully present at frame 7 with no intermediate state visible, so they may pop rather than ease in; the Zone B pill appears two frames later at frame 9. Mid-flight (frames 4-6) the nav rail sits over moving figures and the SALE banner is cut by the top edge, an untidy middle of the move.
- dispatch (A, 8.2): The clearest causal chain. Dispatch draws a dashed route, the staffer walks it, the stepper goes Sent to Accepted to Active, the queue re-forms into a serpentine, walkway width goes 0.0 to 2.6 m, Walkway blocked freezes at 1:41, and the zone goes red to orange. The checkout wait honestly rises 0:26 to 0:40, which triggers a follow-up alert. Minor: the stanchion layout appears in one step, and the zone outline stays red for a frame after the card already says 'Building'.
- dispatch (B, 7.6): The strongest storytelling: route drawn from the staff member, stepper moves Sent, Accepted, Active, staff walks over, the spill clears, walkway width goes 0.0 to 2.6 m, the 'Walkway blocked' KPI stops at 1:41, the zone goes red to amber, and a new honest alert ('Long checkout wait') appears with 'Reorganise queue' marked 'Already on'. State changes are visible as they happen. Flaws: at 17:27 the card shows width 2.6/3 m and spill 0 percent while its chip still says 'Blocked' and the on-floor label still reads '0.0 m' with a green arrow, a stale value that contradicts the card; the serpentine stanchion grid goes from a handful of posts (frame 6) to the full four-lane layout (frame 7) with no visible build; the new lanes run past the amber zone outline on the lower left, and a lantern post stands inside a queue lane with figures passing through its base; blue dashed target circles remain under people after they have arrived. Camera is static throughout.
- dispatch (C, 7.7): The strongest sequence: route drawn from staff to queue, staff walks it, the tracker steps Sent, Accepted, Active, the line reforms into serpentine lanes, the zone turns from red to amber, walkway width goes 0.0 to 2.6 m, the blocked timer freezes at 1:41 and a follow-up alert (Long checkout wait) surfaces with 'Reorganise queue: Already on' disabled. Flaws: at 17:27 the card says walkway 2.6 / 3 m while the floor tag still says 0.0 m and status still says Blocked; figures pile into an overlapping clump at the hatch during the reshuffle; a miniature stanchion is visible mid-scale-in and a stale red blob lingers on the walkway; several figures stand on rope lines after settling.

## Every finding, by shot

### S01

- (A) Top-right alert card 'Zone A blocked / Decision 6:07': the stopwatch number counts UP (6:07 to 6:23 across the store-10x frames). It is the alert's age, but the stopwatch icon and the word 'Decision' make it read as time left to decide. Rename it to 'Open 6:07' or show a real deadline countdown.
- (A) Zone pins: the format is '16 /8', '39 /24', '13 /12', with the over-capacity value large and the limit small. Nothing says what the unit is (people in zone against a limit). The fitting pin's '16/8' is the worst case, because eight cubicles holding 16 reads as a typo. Add a unit glyph or show the excess as '+8'.
- (A) Bottom-right KPI strip: 'Checkout wait 0:24' has no unit. Elsewhere the product writes '0:21 min' and 'min:sec'. Pick one time format, use it everywhere, and put the unit in the label.
- (A) Header '16:12 / 30:00' has no label saying whether it is elapsed sim time or a clock. The phone in S05 shows the same number as a time-of-day status bar. Mark it as elapsed, for example 'T+16:12'.
- (A) Lantern strings and their tall wooden poles run across the walkway, right in the area the alert is about (the 0.0 m walkway). They compete with the red walkway marking. Lower their opacity or move them off the critical aisle.
- (A, defect) Misleading: 'Decision 6:07' is a count-up age drawn with a stopwatch, so it looks like a deadline countdown
- (B) Hierarchy, whole screen: three zones are red 'Blocked' at once (Fitting 16/8 at 800-940,100-155; A 39/24 at 970-1120,437-500; Pay 13/12 at 962-1107,572-632) and all three pills, three rail badges and three pink floors are equally loud. The alert card says Zone A is the one to act on, but nothing on the map ranks it. Give the zone that owns the top alert one stronger treatment (heavier pill, pulse or outline weight) and step the other two down.
- (B) Framing: the model fills roughly 180-1760 x 150-930 on a diagonal, leaving dead background in the bottom-left (0-600,760-940) and top-right under the alert card (1500-1900,160-330). Rotate or push in about 8 percent so the store uses the canvas, or dock the alert chip nearer the model.
- (B) Walkway label at 1392-1456,787-806: '0.0 m' in about 11 px red is the single most important measurement on the screen (the blocked walkway) and it is the smallest text on the map with no noun. Make it a proper pill ('Walkway 0.0 / 3 m') in the same family as the zone pills.
- (B) Alert chip 1513-1895,85-147 and KPI strip 1513-1895,965-1055: 'Decision 6:07' does not say whether it is a countdown or an elapsed time, and 'Walkway blocked 0:30' has no unit hint. Add a countdown glyph or 'in 6:07', and a min:sec unit as already used inside the decision card.
- (B) Timeline 300-1300,968-1040: four markers (orange diamond, two red stops, orange diamond) carry no labels and the axis 0/10/20/30 has no unit. Add 'min' and make markers self-identifying on hover or with a tiny icon matching the rail.
- (B) Model against background: floor (about #ECECEC) and page (about #F3F3F3) are nearly the same value, so the slab edge and far-side lockers (1560-1740,330-420) dissolve. Darken the page 3-4 percent or strengthen the slab drop shadow.
- (B, defect) Pill A's left edge (about 968-985,450-505) sits on top of a figure standing at the Zone A corner, hiding part of the crowd it counts.
- (C) Walkway centre (962-1120, 437-632): the Zone A pill 39/24 and the checkout pill 13/12 are parked on the walkway itself, covering a capped figure beside the Sale sign and two lanterns. Move pills outside their zone outline on the empty side (A to the upper-left of its corner, checkout below the red outline) and add figure-aware collision avoidance.
- (C) Back wall and cubicle tops (650-1740, 155-355): the thin black top-edge hairline breaks into dashes at this angle, where the T render holds a continuous soft edge. Render the edge line at 1.5 px with proper antialiasing or drop it and let the wall-top shading carry the edge.
- (C) Whole model versus T: whites are cooler and flatter. T has warm bounce under tables and racks and a deeper contact shadow where figures cluster in Zone A (480-900, 330-520); the product shows neutral grey shadows about a third lighter. Warm the ambient term and raise contact-shadow strength under crowds.
- (C) Counter lamps (1538, 466 and the stanchion top beside counter 1): spheres are pure unshaded white discs, T shows shaded grey balls. Give them the same lit material or a deliberate emissive glow with a halo.
- (C) Lower-left background (100-700, 650-940) and upper-right (1150-1500, 80-200) are two large dead triangles because of the diagonal plinth. Rotate the camera 8 to 10 degrees or pull in so the model fills about 75% of the free area.
- (C) Colour load: three red zone outlines, three red pills, red hatch and maroon lanterns all at once. The lanterns sit in the same hue family as the blocked state along the walkway. Shift lantern bodies toward a deeper burgundy-gold or cut their saturation 20% so alert red stays the only pure red.
- (C, defect) Interface hides the thing it is about: pills 39/24 and 13/12 cover a figure and lanterns on the walkway (962-1120, 437-632).
- (C, defect) Rendering artefact: dashed, broken hairline along the back wall top and cubicle tops (aliasing).
- (C, defect) Unlit white lamp spheres at the counters read as flat UI dots, not model geometry.

### S02

- (A) Checkout card (left) sits on top of the store floor and covers Zone A racks and a floor sign, which shows only a clipped 'Zone A' fragment under the card. Dock the card over empty margin or give it a backdrop.
- (A) Decision card bars: every option row has a vertical tick just before 'saves', which reads as a target marker on the bar. It is only a separator. The 'Open counter 3' bar is also visibly short for its value (about 80% of the 'Do nothing' length for 4:32 against 5:00, which should be about 91%). Drop the tick and draw the bars to scale.
- (A) 'Alert at 2 people' sits directly under 'Walkway width 0.0 / 3 m', so a person-count threshold is attached to a metres metric. 'Watch 1:00' as a secondary button has no meaning without a sentence. Label it 'Remind in 1 min' or use a clock icon.
- (A) The 'Confident' badge is a solid black pill on a simulated prediction. In the fly-to-pay frames the same card says 'Likely'. Show the confidence basis (n runs) or a range instead of a bare adjective.
- (A) B pin at the top shows only '11/20' with a check icon. In S01 the same pin also says 'Clear'. Use one label convention across views.
- (A, defect) UI piece hides scene: the Checkout card covers the floor sign and Zone A racks
- (A, defect) Misleading: option bars are not to scale (Open counter 3 is drawn about 10% short)
- (B) Decision card 1513-1895,85-525: three options each carry a time, a 'saves' time, a segmented bar and a loose tick mark at about x=1795. The tick is never explained and the bars for 'Open counter 3' and 'Do nothing' look almost identical (4:32 vs 5:00), so the eye has to read numbers to find the winner. Drop the tick or label it once ('now'), and let the recommended row show its saving as the large number (saves 4:06) with the remaining time secondary.
- (B) Spill cluster 1030-1190,590-830: nine red-tinted figures, overlapping red foot rings, red hatch and a large ring at 1125-1185,790-835 merge into one red blob. Individual people cannot be counted and the hatch is hidden by the people standing on it. Tint only the outline or feet, drop the per-person rings, keep the hatch visible beneath.
- (B) Overlay vocabulary in the lower half: red zone fill, red hatch, red rings, thin blue walkway rectangle (1000-1380,550-880), blue dashed circles (705-1005,840-945), pink heat, lantern strings, lantern posts. Seven annotation languages in one view. The blue dashed circles in particular are unexplained and half cut by the bottom fade. Either label them ('new queue') or show them only on hover of 'Reorganise queue'.
- (B) Lantern posts at 775-805,505-705 and 870-900,680-885 stand in the foreground straight across the checkout zone and the walkway, the two things this view exists to show. Fade props that intersect the focus zone in close-ups.
- (B) Checkout card 113-415,368-668: counter 3 is shown as closed only by a grey '3 —' tile, and in the 3D model counter 3 looks identical to an open counter minus a staff figure. Mark the closed counter in the model (dimmed top or a closed plate).
- (B) Zone B pill at 700-828,150-212 is dimmed with no status word and only a 10 px green dot. Dimmed pills still need the word or should shrink to a consistent compact form.
- (B) Small type: 'saves 0:28', 'min:sec', '/3 m', 'people' are about 10-11 px mid-grey on white, below the reference products' smallest body size. Raise to 12 px and darken one step.
- (B, defect) Checkout card covers the Zone A 'Sale' sign stand; the sign frame and the text 'Zone A' poke out under the card's bottom edge at about 150-245,665-692.
- (B, defect) Rail and card sit over cropped figures at the left edge (0-35,560-800), leaving half-bodies visible beside the rail.
- (B, defect) Lantern post stands in front of the queue it is supposed to decorate around (interface/prop hides the subject).
- (C) Checkout card (113-415, 368-668): it covers the Zone A sale sign and leaves an orphan stub of the sign foot with 'Zone A' poking out under the card at (150-245, 668-690), plus the pole and base below. Either move the card up 40 px or hide props whose head is under a card.
- (C) Counter lamps at (950, 213) and (1006, 296): two of three are blown-out white discs with no shading, the third is grey. In T all three are shaded grey spheres. If white means 'open', make it an emissive lamp with a soft glow so it reads as light, not as a missing material.
- (C) Under-table and under-rack shading in Zone B (180-520, 150-380): T has warm, darker occlusion under the tables and between hanging garments; the product is neutral and lighter, so racks sit less firmly on the floor. Add warm AO or a baked contact term.
- (C) Lantern pole (780-885, 510-880) stands inside the checkout zone and its string crosses the queue line of sight; at this zoom the festive prop competes with the blocked hatch. Move the pole base out of the red outline.
- (C) Left edge (0-110, 100-960): the model runs under the nav rail and figures are cut by the screen edge (0-30, 730-870). Shift the camera target 60 px right so nothing human is sliced by the frame.
- (C) Decision panel (1513-1895, 85-525): 'Confident', 'Walkway blocked min:sec', three options, 'saves', 'Recommended', Dispatch, Watch 1:00, Dismiss. No sentences, but nine labels to parse; the 'saves' captions are about 11 px. Raise 'saves' to 12-13 px and drop the unit caption into the header once.
- (C, defect) Interface piece hides a prop and leaves a fragment: sale sign cut by the Checkout card (150-245, 668-690).
- (C, defect) Unshaded white lamp spheres on counter poles (950, 213) and (1006, 296).

### S03

- (A) Right card stepper: four icons (send, person, lightning, check) with only the active one labelled 'Active'. The other three steps cannot be read. Label all four or show a compact 'Sent > Accepted > Active > Done' text row.
- (A) Right card chart: the y-axis has no scale and the window runs '10:12 to 14:52' while the header says 11:16 of 30:00, so the time base is unexplained. The 'Predicted' line (40) sits entirely inside the 'Do nothing' (43) band, so the chart shows a difference that is not significant while the card implies the sign is working. State 'no clear effect' or show the delta with its range.
- (A) Left Sign card: 'Stock 51' has no subject (stock of what, in Zone B?). The promo tile 'More styles. Same sale.' is a full sentence and the only marketing copy in the operator UI. Shrink it to a thumbnail.
- (A) Zone A is the blocked subject of the alert, yet it has no pin on the model in this view. Its numbers appear only in the left card as '31/24'. Keep the subject zone's pin visible.
- (A) Pins for clear zones ('4/8', '2/12', '57/120') use grey numerals at about 50% opacity, which read as disabled rather than OK.
- (A, defect) Chart axis time base (10:12 to 14:52) does not match the header's elapsed clock format, so the time is ambiguous
- (B) Zone A, the subject of the alert, has a red outline at 490-990,420-710 but no pill on the map; its count (31/24) exists only inside the left card. Every other zone has a pill. A manager scanning the map sees four calm pills and one unlabelled red box. Keep the A pill on the map, highlighted.
- (B) Progress stepper in the right card 1530-1880,215-270: four circular icons with only the active one labelled ('Active'). The first, second and fourth steps are unreadable without prior knowledge. Label all four in 10-11 px or collapse to 'Step 3 of 4: Active'.
- (B) Chart 1530-1880,290-420: about 75 px tall, no y scale, end labels '43' and '40' stacked 14 px apart in different colours, and three line styles that are hard to tell apart at 1 px. Either give it 40 px more height and a single y tick, or reduce it to the two end numbers with a delta.
- (B) Floor watermark letters: a giant 'D' at 1310-1410,440-540 and 'C' at 660-730,365-420. The UI never calls checkout 'D' or fitting 'C' (it says Pay and Fit), so the letters are a second naming system, and at this contrast they read as stains. Remove them or match names across rail, pills and floor.
- (B) Dimmed pills (Fitting 4/8, Pay 2/12, Entrance 57/120) drop the status word and keep a tiny green tick; B keeps 'Clear'. Inconsistent compact state within one screen.
- (B) Sign card preview 130-398,416-507: the maroon panel with a gold arrow button is the only skeuomorphic piece in the UI and its 'Zone B' caption is about 10 px gold on maroon, low contrast.
- (B, defect) Pay pill 2/12 (1055-1168,455-512) covers walking figures; a figure is half visible under its lower right edge at about 1150-1180,490-530.
- (B, defect) Right decision card overlaps the store's right wall and shelving strip at about 1513-1565,330-437.
- (C) Checkout pill 2/12 (1053-1170, 452-512): sits on the walkway over a pair of walkers at (1150-1180, 480-530); only their legs show. Anchor it inside the empty checkout zone D or left of its outline.
- (C) Right panel (1513-1895, 85-437): its left edge clips the model's far-right wall and shelving between y 330 and 437. Pull the camera target 50 px left or narrow the panel so the store's full outline stays visible.
- (C) Perimeter (480-1680, 690-900): the near wall reads as two parallel black hairlines with a white strip between, where T shows a soft wall with visible thickness and a faint edge. Thicken the wall cap shading and lighten the line to dark grey.
- (C) Lantern strings (800-1350, 520-700): drawn as bright orange dotted lines, more visible than the lanterns' cords in T, where they are a faint continuous thread. Use a 1 px continuous line at 40% opacity.
- (C) Forecast chart (1529-1880, 300-420): 80 px tall with three line styles and a band; the two end values 43 and 40 are 3 px apart and the legend is 11 px. Give the chart 40 px more height and label the gap directly ('-3').
- (C) Bottom band (480-1500, 880-960): empty background below the plinth because the model is tilted up; the model could sit 40 px lower and 8% larger.
- (C, defect) Interface hides figures: checkout pill 2/12 over two walkers (1150-1180, 480-530).
- (C, defect) Panel overlaps the model's right wall (1513-1560, 330-437).

### S04

- (A) Fitting card: '0 /8 free' puts the denominator above the word 'free' and is hard to parse. Then the 'Busy' legend uses mid-grey dots, and grey conventionally means idle or empty, so it looks like eight free rooms. Use a filled state colour for busy and write '0 of 8 free'.
- (A) Wait '0:21 min' combines an m:ss format with a 'min' unit, so it is unclear whether it means 21 seconds or 21 minutes. The bottom strip shows 'Checkout wait 0:18' with no unit at all. Pick 'm:ss' or '21 s'.
- (A) Zone A pin '43/24' at left is about 2x over capacity but drawn in dim grey with only a tiny red minus, while the zone outline beside it is solid red. Pin emphasis contradicts the floor state.
- (A) Bottom edge: the model runs under the timeline bar. A figure's head and the rack tops are cut at y of about 940, and a blue chevron is cut at the right edge. Pull the camera up so the fitting zone sits clear of the dock.
- (A) 'Nearing capacity / Active' alert card (top right) names no zone. In this view it is Fitting-focused, but the icon is the entrance door. Name the zone.
- (A, defect) Misleading: grey 'Busy' dots read as empty rooms
- (A, defect) Ambiguous unit: '0:21 min'
- (B) Booth strip in the card 130-398,513-570: all eight booths are 'Busy' and are drawn as eight pale grey dots with a pale grey legend dot. Grey reads as empty or disabled, the opposite of the state. Fill busy booths in the state colour (orange here) and leave free ones hollow.
- (B) Bottom and right crop: racks and heads are sliced by the timeline fade at 360-1500,900-960, a blue chevron is cut at 1800-1890,900-960, and a thin dark outline fragment sits at 1845-1920,545-830. The close-up looks like an accidental crop. Reframe so the fitting zone is centred with a clean margin, or fade neighbours out.
- (B) Top-left void 0-600,80-300 is empty background while the subject is pushed against the right and bottom. The camera should centre the orange zone.
- (B) 'Wait 0:21 min' at 280-360,618-644: the value is formatted min:sec and then labelled 'min'. Use 'min:sec' as elsewhere or write '21 s'.
- (B) Alert chip top-right says 'Nearing capacity / Active', which belongs to the entrance, while the screen is about fitting spilling. In a focused view the top chip should be the alert for that zone, or be clearly marked as elsewhere.
- (B) Floor letter 'C' at 950-1130,600-770 is a pink-grey smudge in the middle of the zone, and competes with the queue's pink heat blobs at 640-1090,470-590. Pink heat on pink floor inside an orange outline is three warm tints with little separation.
- (B) Wall-display garments at 1630-1830,350-480 (grey tee, mustard dress, maroon hoodie) read as flat cut-outs with no thickness next to the well-modelled curtains.
- (B, defect) White cylinder prop is half hidden behind the Fitting card's lower right corner at about 395-440,615-675.
- (B, defect) Zone A pill (270-392,700-760) is jammed under the card with about 30 px of gap and overlaps the shelving it sits on.
- (C) Frame centre (620-1550, 560-860): the middle of the screen is an empty pink floor with a ghosted 'C', and the subject (queue and cubicles) is pushed into the upper third with a blank band above it (560-1580, 70-200). Tilt the camera down and move in so the queue sits on the centre third and the cubicle tops meet the top bar.
- (C) Cubicle interiors (620-1580, 200-430): flat mid-grey fills. T shows a clear gradient in each box (bright front wall, shadowed back corner) that gives depth. Add a baked AO or vertical gradient per cubicle.
- (C) Queue floor (660-1090, 520-600): figure shadows are pale grey-violet and the heat glow is faint; in T the shadows are long, warm and saturated and the glow clearly marks the crowd. Raise glow intensity about 40% and tint shadows inside a spilling zone.
- (C) Queue pair at (700-760, 430-580): the man in black and the man in grey occupy the same footprint, the grey torso merges into the black one. Enforce a minimum separation radius in the queue slots.
- (C) Bottom edge (420-1920, 880-960): Zone A figures dissolve into the white fade above the timeline and a lone ghost head shows at (745, 935); at the right a cut chevron (1800-1885, 900-960) and a zone outline stub (1850-1920, 550-830) hang at the frame edge. Either frame them fully or crop them out.
- (C) Cubicles are eight identical boxes; only a hook or mirror differs, and the curtains are flat striped cards with a maroon hem. At this zoom add fold depth to the curtains and vary cubicle state (open curtain, bench, bag).
- (C, defect) Figure clipping: two queue figures interpenetrate at (700-760, 430-580).
- (C, defect) Fragmented figures: heads and shoulders cut by the bottom fade, ghost head at (745, 935).
- (C, defect) Pill A 43/24 (270-395, 700-760) sits on top of the left wall shelving.

### S05

- (A) Staff route chip 'S4' (centre, x about 1050, y about 593) is clipped by the '17/12 Blocked' Pay pin, so only 'S' shows. Add collision avoidance between pins and moving staff tags.
- (A) Phone status bar shows '16:45' as a time of day and the body says 'Sent 16:42', but 16:45 is the elapsed sim clock ('16:45 / 30:00'). The phone presents simulated time as a real clock. Show 'T+16:45' or a fake wall clock consistently.
- (A) Pins over capacity are rendered dim grey ('12/8' fitting, '41/24' Zone A) next to a bold red '17/12 Blocked'. Two blocked zones read as fine. Focus dimming must not erase the alarm state.
- (A) Phone footer 'Floor 3 | Counters 3' is unexplained: staff counts? Counter number? The '26 m' distance bar has no label. Use 'Staff on floor 3', 'Staff at tills 3' and 'Walk 26 m'.
- (A) Right card chart legend lists 'Predicted' and 'Do nothing' while a solid black 'actual' dot appears at the start with no legend entry. The '15' and '11' end labels touch the card edge.
- (A, defect) Text overlap: the staff 'S4' tag is hidden under the Pay pin
- (A, defect) Misleading: sim elapsed time shown as a phone clock time
- (B) Pill pile-up at the centre of the map 730-1210,480-660: A 41/24, B 11/20, Pay 17/12 and the staff tag all crowd the Zone A corner where the dispatched staff member (990-1010,590-640) starts walking. This is the one spot the screen is about. Move pills to the outer edge of their zones in this mode.
- (B) Route 1010-1590,470-700: the dashed blue path leaves the staff member, passes under two pills, loops round the back of the counters and returns down the right side, so its start is hidden and its shape is hard to follow. Draw the route above pills, and put the '26 m' label on it so the phone and the map share one number.
- (B) Phone 113-380,278-760 is about 480 px tall and takes the whole left column, yet its content repeats the right card (Open counter 3, Queue blocks walkway, Sent). Shrink it about 20 percent or drop the duplicate lines from the right card.
- (B) Right card chart 1530-1880,295-420: band, dashed line and dotted line in three blues and greys within 60 px of height, end labels '15' and '11' with no explanation of which is which except colour. Label the ends ('do nothing 15', 'predicted 11').
- (B) Counter 3 highlight: thin blue rectangle at 1475-1562,670-727 is the destination and is barely visible beside the saturated red zone outline. Thicken it or pulse it.
- (B) Story consistency: the checkout decision elsewhere recommends 'Reorganise queue', and this screen shows the non-recommended 'Open counter 3' being dispatched without saying it was a manual override.
- (B, defect) Pay pill 17/12 (1055-1205,590-655) covers the staff tag chip; only its left end with an icon and a clipped 'S' is visible at about 1040-1092,583-605. Text is cut off by another interface piece.
- (B, defect) Zone B pill (1062-1190,482-542) sits on top of the route line it should leave clear.
- (C) Staff chip at (1040-1090, 585-605): the 'S4' label on the dispatched staff member is covered by the checkout pill 17/12 (1055-1205, 590-655); only the icon and half an 'S' show. Give the staff chip priority and push the pill right of the zone corner.
- (C) Zone B pill 11/20 (1063-1190, 482-542): parked on the dispatch route, hiding one or two dashes of the blue path at its lower right. Move it to the upper side of the Zone B outline.
- (C) Entrance cluster (470-860, 525-670): pills 84/120 and 41/24 crowd the entrance and the walkway; A's pill covers lanterns and the pole base. With five pills, a route, a phone and a panel the store's middle is over-annotated. Dim or collapse non-relevant pills to dots while a dispatch is in flight.
- (C) Crowd shading in Zone A (600-1030, 370-610): glow and contact shadows are weaker than T, so 41 people read as a grey mass rather than a hot spot. Raise the heat term to match T.
- (C) Phone (113-380, 277-760): well made, but it has no cast shadow relationship with the rail next to it and its bottom tabs ('Floor 3', 'Counters 3') use the same number for two different things. Add a short caption or icon difference so 3 and 3 are not read as a duplicate.
- (C) Route arrows around the counters (1500-1600, 520-700): the dashed path wraps behind counter 3 and overlaps the cashier figures and the blue target box; the last three arrowheads stack on the staff figures. End the route with one arrowhead at the target box.
- (C, defect) Text hidden by another component: staff chip 'S4' under the 17/12 Blocked pill (1040-1090, 585-605).
- (C, defect) Interface hides what it is about: Zone B pill over the dispatch route (1063-1190, 482-542).
- (C, defect) Unshaded white lamp sphere above counter 1 (1518, 497).

### S06

- (A) 'Baseline' and 'OmniFlow' captions are 3D boxes with a paper-thin bent tab and a grey wedge on the right edge. They look like a broken billboard render. Replace them with flat 2D UI labels.
- (A) Comparison strip: each metric's bars use their own scale with no axis, so grey bars of near-identical length stand for 7:02, 1:12 and 2:08. The values '7:02' and '1:38' align with the whisker rows rather than the bars they belong to. Align each value to its bar and note 'scaled per metric'.
- (A) '↓ −77%' doubles the direction (arrow plus minus sign). Drop one.
- (A) At this scale the figures and props are 10 to 15 px and the two models read as texture, so detail is lost. The baseline model also shows a darker vertical seam along its right outer wall (x about 940). Either enlarge the models (cut the empty band at y 680 to 750) or crop both to the zones that differ.
- (A) The timeline red blocks at 17 to 19 have no legend, and three marker types (orange diamond, red minus, blue plus) sit above them unlabelled.
- (A, defect) Rendering artifact: the 'Baseline' and 'OmniFlow' 3D label boxes have a bent paper-thin tab and a stray wedge shadow
- (B) 'Baseline' and 'OmniFlow' plaques at 424-582,690-727 and 1343-1493,690-727: wider geometric typeface than the rest of the UI, a hard 1 px black box, and a slanted sliver sticking out of one side. They are the two most important labels on the screen and they are the least finished component. Replace with the product's own chip or segmented label.
- (B) The two stores at 25:00 look nearly alike: both calm, one amber zone each plus one red fitting zone on the left. The headline (-77 percent walkway blocked) is not visible in the models at all. Scrub the comparison to the worst baseline moment, or show a small ghost of the baseline spill.
- (B) Metric rows 40-1880,815-900: each metric has a bar (this run) and a whisker with dot (30 runs) on different extents; on 'Walkway blocked' the baseline bar ends at x=372 while its whisker runs 332-578 with the mean at 473. Two encodings that disagree make the eye doubt the big number. Show the 30-run mean as the bar and this run as a tick, or the reverse, not both at equal weight.
- (B) Whiskers are 1 px with 4 px caps and a 5 px hollow dot, far lighter than the 8 px bars; at arm's length they vanish. Thicken to 2 px.
- (B) Gap between the models is about 30 px (945-975) while the outer margins are 60 px and more; the stores read as one wide building. Add a clear gutter or a divider.
- (B) Compact pills in the models (for example '9/12' at 548-640,430-465) use a different pill anatomy from the full view: status as a 10 px glyph only. Acceptable for size, but amber triangle versus green tick at 10 px is the only state signal.
- (B, defect) Slanted sliver artefact on the right side of the 'Baseline' plaque (about 570-584,690-727) and left side of the 'OmniFlow' plaque (about 1340-1348,690-727); looks like a rendering leftover.
- (C) Baseline fitting area (180-465, 160-265): eleven figures queue in front of cubicles that are visibly empty (seven of eight show only a hook or mirror), under a pill reading 12/8 Blocked. On the OmniFlow side every cubicle shows a head. Show occupants in the baseline cubicles or the comparison contradicts itself.
- (C) Right perimeter walls (1770-1845, 180-640 and 920-945, 170-640): the black hairline breaks into dashes and stair-steps. Antialias or thicken the line; at this near-top-down angle it is the most visible edge on screen.
- (C) Plaques 'Baseline' and 'OmniFlow' (425-580, 690-727 and 1345-1492, 690-727): 3D boxes with grey slivers of their side faces showing at the ends, set in a wide typeface that matches nothing in the interface. Replace with flat interface labels or model them as clean tabs with a visible thickness on one side only.
- (C) Baseline queue (195-410, 235-265): eleven figures at identical spacing in the same mid-stride pose read as one figure copied eleven times. Randomise spacing, facing and idle pose.
- (C) Zone floor letters (280-360, 390-440 'A', 730-800, 400-480 'D'): the grey glyphs show through between racks as blotches that look like stains at this scale. Fade them out when racks or queue cover more than half the letter.
- (C) State colour: fitting at 11/8 is amber on the right while 12/8 is red on the left, both over capacity. If the difference is queue spill, show it; otherwise a manager reads two different colours for the same condition.
- (C, defect) Misleading: baseline shows a blocked queue of eleven at cubicles drawn empty (180-465, 160-265).
- (C, defect) Rendering artefact: dashed, aliased hairlines on both models' right walls.
- (C, defect) Geometry slivers on the 3D label plaques (570-585, 690-727; 1340-1350 and 1488-1495, 690-727).

### S07

- (A) Delay panel: no radio is selected although the header says 5G is the active link. The '5G' row is hatched with '−' but the radio stays empty. Select the current link or mark it 'lost'.
- (A) 'Counts 1.2 MB / Video 941 MB' has no time base (per minute? per session?). Add '/min' or the window.
- (A) Figures are still drawn at precise positions in grey during 'Link lost 0:30'. That is a last-known or extrapolated state presented as a scene. Add a single 'last known 0:30 ago' marker on the model, or blur and dim the positions further. The bottom strip already does this with 'Last known'.
- (A) The 'Last known' tag straddles the KPI card's top border and sits above 'Served' only, so it reads as applying only to Served. Move it to the card header.
- (A) The '?' badges repeat on every rail icon and every pin (about 10 instances). One global 'uncertain' banner would cut that noise.
- (A, defect) Possibly misleading: people positions drawn during link loss without a per-scene staleness marker
- (B) 'Link lost 0:30' at 1682-1835,25-71 is the state of the whole screen and is a corner chip the same size as the '5G' button it replaces. The grey model carries the message, but the cause and age of the data should sit where the eye lands: a centred banner or a strip on the timeline ('Last known 12:03').
- (B) Delay panel 1513-1895,162-464 answers a different question (latency by network type, data volume of counts versus video) while the link is down. In a failure state the panel should say what is known, since when, and what to do. The comparison belongs behind the 5G button in the normal state.
- (B) Lanterns, the SALE banner and maroon garments stay fully saturated while people and zones go grey, so the festive props (for example 570-1010,450-580) become the loudest thing on the screen. Desaturate props about 40 percent in this state.
- (B) Alert card 1513-1895,85-147 still shows 'Zone A blocked / Decision 2:28' under hatching. A countdown to a decision on data that is no longer arriving needs to stop or be marked 'paused'.
- (B) Five identical pills reading '— /N Uncertain' (fitting, entrance, A, B, pay) repeat the same word five times. Keep the last known number greyed with its age ('39 · 30 s ago'); that is more useful than a dash.
- (B) Bottom-left 0-700,620-940 is empty while the model and pills are packed into the top; the Fitting pill at 476-630,153-215 nearly touches the top bar zone.
- (B) Delay rows use radio-style circles (1530-1546,231-345) with none selected, so it is unclear whether they are choices or a legend.
- (B, defect) Staff rail badge stays a green tick (72-88,650-665) while every other source shows '?'. If staff positions also depend on the lost link this is a stale value presented as live.
- (B, defect) Possible misleading value: the 'Decision 2:28' countdown is presented normally (only hatched) during link loss.
- (C) Festive props (570-1010, 460-580 lanterns; 1065-1235, 270-335 banner): everything else is greyed and hatched to say 'uncertain', but lanterns, banner and maroon stock stay fully saturated, so decoration becomes the loudest thing on screen. Desaturate props 40% in the uncertain state.
- (C) Pills (232-388, 398-460; 475-632, 153-215; 738-898, 573-637; 932-1088, 683-746; 1275-1430, 407-470): five pills each repeat the word 'Uncertain' and a dash, with long leader lines; A's pill sits over the lantern string and crowds the figure at (925, 600). One 'Link lost 0:30' chip already says it. Reduce pills to icon plus dashed ring and drop the repeated word.
- (C) Right and lower-right (1300-1900, 480-940): large empty area while the model is pushed up-left and the top-right is stacked with alert card plus Delay panel. Centre the model in the free area or move the Delay panel lower.
- (C) Delay panel (1513-1895, 160-465): a network comparison (5G, 4G 85, Poor 4G 150, Busy Wi-Fi 250, Counts 1.2 MB, Video 941 MB) takes the prime position during an outage and says nothing about the store. The selected 5G row shows only a dash. State what the row means during link loss or collapse the panel.
- (C) Figure rings (460-1340, 520-700): the dashed ground rings under greyed figures are about 1 px and vanish at this scale; in T they are just as faint. Thicken to 1.5 px or drop them, they add noise without reading.
- (C) Cubicle row (600-930, 230-340): curtains and interiors flatten to almost one tone in the grey state; T keeps a little more contrast between curtain and wall. Keep 10% more value separation.
- (C, defect) Unshaded white lamp spheres at the counters (1290, 497 and 1265, 540).
- (C, defect) Selected 5G row shows no value, only a dash, inside a hatched bar (1521-1887, 213-249).

### S08

- (A) Decision card (right) covers the Zone A crowd and the 'Sale' stand, and an 'S...' sign is cut by both the card and the viewport edge (x about 1905, y about 360). Reframe the camera or dock the card over empty floor.
- (A) 'Nearing capacity' (an entrance alert) is evaluated on 'Walkway blocked min:sec'. The metric does not match the alert. Use occupancy or minutes over capacity.
- (A) Zone A pin '40/24' (x about 1340, y about 555) is drawn in dim grey, contradicting the red zone it marks, and it sits on top of a figure's head.
- (A) Entrance ring: an unlabelled blue tick at about 11 o'clock (threshold?). The '/min' header floats above the In/Out labels and is detached from the numbers. The '+5 min 113 (93–132)' forecast is good, but the dotted-underlined numerals look like links.
- (A) The bars in the decision options carry the same misleading vertical tick as in S02.
- (A, defect) UI piece hides scene: the decision card covers the Zone A crowd and a sign
- (A, defect) Pin overlaps a figure (Zone A pin over a shopper)
- (B) Decision card 1513-1895,85-457 sits on top of the densest part of Zone A; figures and lanterns are cut by its bottom edge at 1470-1900,420-520. The camera should shift the scene left by about 200 px when the right card is open, or the card should dock lower.
- (B) The lantern post at 1285-1395,250-815 runs through the middle of the frame, in front of the Zone A pill and a walking figure. In an entrance close-up it is the tallest object and it is decoration. Fade or cull it.
- (B) Top-left 100-600,80-350 is blank background and bottom-right 1200-1900,620-940 is blank floor, with the gate at 600-1040,545-860 between them. The gate, the thing being measured, occupies about 12 percent of the screen. Push in.
- (B) Decision card header 'Walkway blocked min:sec' on an alert called 'Nearing capacity': the outcome metric does not match the alert's own measure (people in store, 80/120, forecast 113). Show the option's effect on peak occupancy, or say why walkway time is the consequence.
- (B) Entrance card 129-398,440-540: 'In' and 'Out' labels are about 9-10 px grey and '/min' floats above only the first value. Set 'In 15/min' and 'Out 8/min' as two matching rows.
- (B) Forecast sparkline 129-310,595-650 has no axis or capacity line. A single horizontal line at 120 would make '113 (93-132)' readable at a glance, since the top of the range exceeds capacity.
- (B) In-scene chip '→ 15' at 946-1000,645-667 duplicates the card's 'In 15' with no unit.
- (B, defect) Zone A pill 40/24 (1280-1405,527-588) sits on a walking figure whose head and torso are hidden at about 1300-1360,585-640.
- (B, defect) Decision card hides part of the Zone A crowd it relates to (figures cut at the card's bottom edge).
- (B, defect) Cut-off sign at the right screen edge (1895-1920,345-395): a clipped 'S' and partial second line. Text runs off the frame.
- (B, defect) Half a blue staff figure is cut by the right screen edge at about 1895-1920,520-630.
- (C) Zone A pill 40/24 (1280-1405, 527-590): sits directly on a walking figure; head and torso are hidden and only the legs and one hand stick out below at (1300-1360, 590-660). Anchor the pill above the zone outline or offset it off any figure.
- (C) Right edge (1900-1920, 345-395 and 1905-1920, 520-630): a fragment of the sale sign ('S', 'Z') and half a staff figure peek out between the decision panel and the screen edge. Extend the panel shadow margin or shift the camera so nothing is sliced there.
- (C) Decision panel (1513-1895, 85-457): covers the densest third of Zone A, the crowd this alert is about. Slide the camera target 120 px right for the entrance view or dock the panel lower.
- (C) Crowd lighting (880-1500, 100-500): shadows are lighter and the red heat glow is less saturated than T, where the crowd floor is clearly hot; here Zone A at 40/24 looks only mildly pink. Match T's glow intensity.
- (C) Figures at this zoom (720-900, 520-780 and the crowd): blank faces, mitten hands and the same feet-together, arms-15-degrees stance repeated across the browsing crowd. T has the same assets, so it matches, but the close-up exposes them. Add two or three more idle poses and a hand silhouette.
- (C) Lower-left (0-600, 700-960): about a quarter of the frame is blank background and plinth side. Rotate the camera slightly so the entrance gate sits lower-left and the floor fills the corner. Top fade (700-1520, 80-115) also ghosts the back row of figures.
- (C, defect) Interface hides a figure: pill 40/24 over a walker, legs showing beneath (1280-1405, 527-660).
- (C, defect) Prop and figure fragments at the right screen edge beside the panel (1900-1920, 345-630).
- (C, defect) Figures washed out by the top fade under the header (700-1520, 80-115).

# Round 1 critics

3 fresh-context critics. Scores 1 to 10, references are 8.5, bar is 9.9. Median, with min to max in brackets.

| Shot | layout | light | colour | surfaces | detail | text |
|---|---|---|---|---|---|---|
| S01 | 7.8 (7.8 to 8) | 6.8 (6.7 to 7) | 7.3 (7.3 to 7.3) | 7.5 (7.3 to 7.6) | 7.0 (6.6 to 7.7) | 8.6 (8 to 8.6) |
| S02 | 7.4 (7.1 to 7.4) | 6.9 (6.7 to 6.9) | 7.2 (7.1 to 7.3) | 7.5 (7.4 to 7.6) | 7.1 (6.8 to 7.4) | 7.7 (7.7 to 8) |
| S03 | 6.8 (6.5 to 6.9) | 6.8 (6.8 to 7) | 7.2 (7.2 to 7.2) | 7.3 (7.3 to 7.4) | 7.2 (6.9 to 7.6) | 7.5 (7.3 to 7.8) |
| S04 | 6.8 (6.4 to 6.9) | 7.0 (6.8 to 7.1) | 7.4 (7.3 to 7.5) | 7.2 (7 to 7.3) | 7.0 (6.8 to 7) | 8.3 (7.6 to 8.5) |
| S05 | 6.5 (6.4 to 6.9) | 6.8 (6.8 to 7) | 7.3 (7.2 to 7.3) | 7.1 (6.8 to 7.3) | 6.7 (6.7 to 6.8) | 7.3 (6.8 to 7.5) |
| S06 | 7.5 (7 to 7.6) | 6.7 (6.5 to 6.9) | 7.3 (7.2 to 7.4) | 7.2 (7.1 to 7.6) | 6.8 (6.7 to 7.3) | 7.0 (6.4 to 7) |
| S07 | 7.6 (7.6 to 7.8) | 6.8 (6.7 to 7) | 7.4 (7.3 to 7.4) | 7.7 (7.6 to 7.7) | 7.0 (6.7 to 7.6) | 7.7 (7.5 to 7.9) |
| S08 | 6.7 (6.7 to 7) | 7.0 (7 to 7.1) | 7.3 (7 to 7.4) | 7.4 (7.2 to 7.4) | 7.3 (7.2 to 7.7) | 8.2 (7.4 to 8.4) |
| all | 7.0 | 6.8 | 7.3 | 7.3 | 7.0 | 7.7 |

- critic:3: would ship no. No. The 3D layer decides it. Capsule figures, flat light, a ghost label (S08), pills clipped at screen edges (S03, S05, S08) and panels covering their own subject put every shot at prototype level, even where the cards and type are near R quality. The S06 compare view showing 0% and identical values on both arms is a second blocker.
  Weakest: The 3D figures and light. Every shopper is an identical featureless capsule pawn with blurry offset shadow blobs and no contact shadow, on a flat, washed-out white floor. The interface layer is close to the R references, and the model under it reads as a blockout prototype.
- critic:2: would ship no. No. The deciding issue is that interface pieces are not managed against the camera: in S03, S05 and S08 pills are cut by the screen edge, hidden under the nav rail or top bar, or left as a ghost, and in S03 the KPI card hides the queue the standing alert is about. The cards themselves are close to reference quality (about 8 on finish), but a shipped product does not show clipped or ghosted components. Two shots also fail their own purpose with the current content: S05 shows an empty phone and S06 shows a comparison with identical numbers and 0% three times. Close-up crops used for inspection are in C:\Users\thinkpad\AppData\Local\Temp\claude\s\316202784112\scratchpad\crops (files named S0N-a.png, S0N-b.png, S0N-c.png).
  Weakest: Light on the 3D model, in every shot: shadows are low resolution smudges that sit away from the objects casting them, with diagonal striping next to the checkout queue and almost no contact shading, so figures and fixtures do not sit on the floor. Scores for light run 6.5 to 7.0 against 8.5 for the references. The second weakest area is the composition of the close shots (S03, S05, S08), where pills are clipped by screen edges or tucked under bars.
- critic:1: would ship no. No. The deciding issue is that the focused views are not composed: in S03, S05 and S08 zone pills are cut by the screen edge or buried under the header, rail or a card (including a ghost pill in S08), and the cameras leave a quarter to a third of the frame empty. A customer sees that in the first minute. Next in line: the S05 phone shows nothing, S06 compares two identical results at 0%, and the model lighting sits about 1.5 points under the interface finish. The interface components and typography on their own are close to the reference level (about 8.3); the 3D model and the camera work are at about 7.
  Weakest: Light on the 3D model, the lowest dimension in every shot (6.9 to 7.1): grainy dithered shadows, detached lantern shadow smudges on the walkway, no contact shadows or ambient occlusion, and white floor, white walls and white background with almost no tonal separation. The weakest single shot is S05, where the staff phone is empty and a pill is cut off under the header.

## Gaps: 3d

### S01
- (critic:3) All figures, centre and checkout queue: Every shopper is the same featureless capsule pawn in four greys, so the model reads as a blockout. Their shadows are soft smudges thrown off to the right with no tight contact shadow at the feet, so figures look like they hover over orange rings. Change: Give figures a silhouette (head/shoulder break, a few body types, a clothing accent colour) and add a tight ambient-occlusion contact shadow under each, then shorten and sharpen the directional shadow.
- (critic:3) Floor plane, right half and front aisle between lanterns and walls: A near-white floor under even, flat light. Large empty grey-white areas (right of the checkout, front aisle) have no tonal falloff, so depth separation comes only from black wall caps. Change: Add a gentle key/fill difference and a vignette or falloff toward the far wall, warm the floor slightly, and break up dead floor with fixtures, mats or a light gradient.
- (critic:2) Floor around every figure, stanchion and lantern, worst in the central walkway and beside the checkout queue: Shadows are blurred grey smudges offset far from the objects that cast them, and the queue area shows diagonal striping in the shadow. Figures read as resting on orange rings, not on the floor. No visible contact darkening at wall bases, rack feet or counter bases. Change: Raise shadow resolution and tighten the penumbra near the contact point, add ambient occlusion under figures, fixtures and along wall bases, remove the striping (bias or cascade fix).
- (critic:2) Central walkway and the left two thirds of the checkout zone: Large flat empty floor with only a grid. The checkout zone is a big pink rectangle that is 70 percent empty, with a faint purple L-shaped patch that reads as an artefact. All figures are the same pawn in three greys. Change: Shrink the zone to its real footprint or fill it with queue lane markings that read as intended, add a few floor props (mats, bins, mannequins, seating) and vary figure build and height more.
- (critic:1) Whole floor, most visible in the central walkway and beside the checkout counters: Shadows are grainy and dithered, with a row of grey smudges on the walkway that belong to the lanterns overhead and read as dirt. Floor, walls and page background are all near-white, so the model has little depth and figures have no contact shadow beyond the coloured ring. Change: Add ambient occlusion and a tight contact shadow under every figure and fixture, raise shadow resolution and filtering until no dither shows at 1x, remove or heavily soften lantern shadows, and give floor, wall and background three distinct tones.
- (critic:1) Lantern strings across the walkway between sale zone and checkout: Lanterns use the same saturated red as the Blocked state and sit at figure height in the walkway. At overview scale they read as a field of alert dots and compete with the red zone outlines and queue markers. Change: Shift lanterns away from the state red (deeper crimson with more gold, lower saturation) or lift them clearly above head height and shrink them, so red on the floor plane means blocked only.

### S02
- (critic:3) Foreground figures and lanterns (bottom-left quadrant): At this closer zoom the capsule pawns are huge, smooth and identical, and lanterns appear to float with no visible string. The near field looks emptier and cruder than the far field. Change: Add a near LOD for figures (form, accent colour), draw lantern strings at a readable weight, and pull the camera so foreground props do not crop at the frame edge.
- (critic:2) Checkout queue and zone outline: Queue figures overlap into each other, the last two share one body. The zone has a red outline and a blue outline a few pixels apart plus a second blue rectangle over the walkway, which looks like misregistration. White discs and spheres on thin poles near the counters read as floating dots. Change: Enforce a minimum spacing between figures, use one outline per zone with the walkway drawn in a clearly different style, and give the counter lights a readable fixture shape.
- (critic:1) Camera framing: top-left corner, bottom-left corner, right third: The SALE banner is cut by the frame and sits under the header bar, cropped giant figures fill the bottom-left, and the right third is empty plinth and background. The queue, the subject, takes about a fifth of the frame. Change: Reframe so the queue and three counters sit centre with the walkway gap visible, keep the banner out of the header zone, and lose the cropped foreground figures.
- (critic:1) Queue tail near the exit and the stanchion line: Two figures at the tail interpenetrate into a two-headed shape, and all figures are the same pawn in three greys with no height or build variety, so the queue reads as a row of chess pieces. Change: Enforce minimum spacing in the queue, and vary figure height, width and tone so individuals separate.

### S03

### S04
- (critic:3) Top third of the frame: About 30% of the screen is empty grey void above the fitting rooms, so the subject is pushed down into the timeline and foreground racks are cut by the bottom bar. Change: Tilt or raise the camera so the booths sit in the vertical centre and the void becomes floor.
- (critic:3) Fitting booth walls and interiors: The booth partitions read paper-thin, with no bevel or top cap thickness. The booth interiors are empty and flatly lit, and there is almost no shadow from the booth row onto the floor. Change: Give the partitions real thickness with a lit top edge, add a bench or mirror inside, and cast a soft shadow from the booth block.
- (critic:2) Whole frame, camera: The top 28 percent of the frame is empty grey and the bottom fifth is under the timeline, so the subject occupies a narrow band. The SALE banner and a rack are sliced by the right edge. Change: Tilt and raise the camera so the cabins sit in the upper third and the waiting line in the centre, and clear the right edge.
- (critic:2) Waiting line in front of the cabins and the foreground racks: Ten figures stand in a perfectly even row with identical spacing and pose, which reads as copy and paste. At this distance garments are stepped slabs with no hangers or folds and the near table items are flat tiles. Change: Jitter spacing, facing and height in the line, and add a closer level of detail for garments (hanger, shoulder curve, hem) when the camera is this near.
- (critic:1) Camera framing: top quarter and bottom third: The top 28% of the frame is empty background, the fitting rooms sit in a band across the middle, and the foreground is sale-zone racks that are cropped and then covered by the timeline. Change: Lower and push in the camera so the cubicles and the waiting line fill the frame, with the rack foreground removed or reduced to a sliver.
- (critic:1) Garments on the foreground racks, cubicle walls and curtain hems: At this distance the garments are stepped flat slabs, the cubicle walls are flat white with no edge bevel or thickness cue, and the red band at the bottom of every curtain reads as a stray shape. Change: Give garments a rounded shoulder and slight drape, bevel the cubicle wall edges and add a visible wall thickness, and remove or explain the red hem.
- (critic:1) Figure at the right edge and the sign post shadow: The figure at the right edge leans about 15 degrees from perspective distortion, and the sign post shadow is a dotted streak. Change: Narrow the field of view for close shots so verticals stay vertical, and filter shadows so thin casters do not dither.

### S05
- (critic:3) Centre floor between the zones: A broad empty floor carries only a few pawns and floating lanterns. The figure shadows are blurry offset blobs. Change: Fill the aisle with circulation detail and tighten contact shadows.
- (critic:2) Phone over zone A, and the lantern lines across the centre: The phone covers the most crowded zone, and the lantern wires cross the walkway as thin black lines that look like stray geometry. Lantern red matches the Blocked red directly beside the blocked zone outline. Change: Dock the phone on the right or shift the camera so zone A stays visible, and give lantern lines a lighter, thinner material and a distinct warm red or gold.

### S06
- (critic:3) Both store models: At this scale the two stores are visually identical apart from one red pin. Figures become aliased black ticks, and the light is flat, so nothing tells the eye which store is better. Change: Tint the problem zones differently per arm, or ghost the baseline, so the difference reads at a glance. Add MSAA or FXAA for the small figures and thin lines.
- (critic:2) Both store models: The two stores are visually the same down to figure positions, apart from one alert pin on the right. At this scale shadows turn grainy and the floor text is illegible. The '1.1 m' tag sits on opposite sides of the queue in the two models. Change: Let the right model show the resolved state (counter 3 open, shorter queue, no hatch), simplify shadows at small scale, mirror label placement exactly.
- (critic:1) The two store models: The two stores look the same at a glance. The only visible difference is the alert pin and a slightly angled queue on the right, and both are small. Change: Make the difference readable in the models: tint or outline the changed zone, show the opened counter, and mark the cleared walkway on the right store.

### S07
- (critic:3) Store model (same issues as S01): Flat white floor, capsule pawns, and blurred offset shadows. Nothing in the model reflects the simulated link state. Change: Improve contact shadows and figure form. Optionally show the link degradation in the model, for example a delayed pin.
- (critic:2) Whole model under the same overview camera: Same shadow smudges, striping at the queue and empty central floor as the overview. The panel covers the staff lockers and the antenna that the link panel is about, so the dashed link line vanishes behind it. Change: Fix shadows as in S01 and keep the antenna and its link line visible, with the line reacting to the selected link quality.
- (critic:1) Floor and walls across the model: Same lighting weaknesses as the overview: dithered soft shadows, lantern smudges on the walkway, white walls with almost no shading. Change: Contact shadows, ambient occlusion and a tonal step between floor, wall and background.

### S08
- (critic:3) Behind the Store card, x560-780 y390-440: A faded, semi-transparent duplicate of the '86/120 Building' pill floats in the model behind the Store card. It is a ghost label that reads as a rendering bug. Change: Hide the anchored pill when its detail card is open, instead of fading it.
- (critic:3) Bottom quarter: plinth and empty white base: About 25% of the frame is an empty white plinth edge and grey void below the entrance. The top edge clips the Spilling pill and the right edge clips racks and figures. Change: Lower the camera target so the entrance sits lower-centre and the plinth crops out, and keep pills inside the safe area.
- (critic:2) Camera framing, bottom third and top edge: The bottom 30 percent of the frame is plinth and empty grey, and the top edge cuts the fitting pill and the cabins. The top right panels cover the SALE banner corner and the far racks. Change: Lower the camera target so the entrance sits in the lower centre and the model fills the frame, and keep the top 150 px free of anchored pills.
- (critic:2) Lanterns over the right half of the sale zone: Eight or more saturated red lanterns hang directly over a zone that is outlined and filled in the Blocked red, so the festive accent competes with the state colour. Lantern wires cross figures as hard black lines. Change: Shift lanterns to a warmer or gold tone, cut their count in close shots, and soften the wires.
- (critic:1) Camera framing: bottom third and right edge: The bottom 35% of the frame is empty plinth and background, the entrance sits left of centre against the card, and the right edge is a crowd of cropped racks and leaning figures under the top-right cards. Change: Tilt and push in so the entrance gate, arrow and the first few metres of floor fill the lower half, and crop the checkout side out.
- (critic:1) Sale zone crowd and figures at the right: Three figures interpenetrate into one blob near the display table, and figures toward the right lean strongly from the wide field of view. Change: Enforce figure spacing, and use a longer lens for close shots.

## Gaps: interface

### S01
- (critic:3) Top right: alert card dashed line to the antenna, and the zone pills: A blue dashed line runs from the alert card to a pole on the far wall and does not clearly mean anything. Spilling (fitting) and Building (entrance) both use yellow-orange, so two different states look alike at a glance. Change: Remove the dashed link line or anchor it to the subject of the alert. Give Spilling and Building clearly separate hues.
- (critic:2) Fitting room pill at top centre, and the dashed blue curve at top right: The fitting pill sits on top of the cabins it describes and hides three of them. The dashed blue curve from the wall antenna ends in mid air near the alert card with no label, so its meaning is a guess. Change: Anchor the pill above the back wall with a leader line, and either terminate the dashed curve visibly on the 5G pill or remove it from the overview.
- (critic:1) Zone pills at 30/24 and the fitting pill, plus the dashed arc at top right: Pills sit on top of the racks and cubicles they describe, and the dashed blue link arc from the wall antenna ends at the alert card instead of the 5G pill, which suggests the alert is the network link. Change: Anchor each pill outside its zone edge on a short leader, and terminate the link arc at the 5G pill.

### S02
- (critic:3) Top left, header bar over the SALE banner: The camera puts the SALE banner directly under the OmniFlow header, so the word is sliced. The Checkout card also sits on top of figures and lanterns at left, and the foreground figures are cut by the frame edges. Change: Reframe so the checkout zone sits centre-right with clear margin, keep the SALE banner fully in or fully out of frame, and let the left card sit over empty floor.
- (critic:3) Checkout card and Queue card number rows: Rows such as '14 / 62% / 14s' and '↔ 1.1m / 94%' carry several unlabelled numbers behind small icons. A manager has to decode the icons to know which is wait, utilisation or queue length. Change: Give each number a one-word label or unit, and show one headline number per card.
- (critic:2) Alert card top right and Checkout card left: Three different '14' values sit within 300 px (14 people, 14 s, 14.0 s) and two unexplained percentages compete (62% in the alert card, 94% in the checkout card). Icon-only labels do not separate them. 'Predicted blocked' is the smallest text on the card yet it defines what the option times mean. Change: Keep one timer, label the percentage once, and make the column header for the option times as legible as the option names.
- (critic:2) Top bar over the SALE banner, nav rail and Checkout card over zone B, timeline over the foreground: Four panels cover roughly 40 percent of the frame. The top bar slices the SALE lettering in half and a blue staff figure is cut by the left screen edge and half hidden by the rail. Change: Reframe the camera so the banner clears the top bar or drops out entirely, and collapse the timeline while an alert card is open.
- (critic:1) Decision card top rows and Checkout card lower rows: Unlabelled numbers: '14.0 s' in the title row and '14 s' one row below, '62%' and '94%' with only an icon, and a red battery glyph. A manager cannot tell what each measures without learning the icons. Change: Drop the duplicate timer, and give each figure a one-word label (Queue, Walkway, Wait) in the same style as the bottom stats card.

### S03
- (critic:3) Left edge, entrance pill at x0-200 y690-730: The 86/120 Building pill is cut off by the screen edge and partly sits under the left rail and the Sign card, leaving an orphaned '121 5min' chip next to the Staff button. Change: Clamp anchored pills inside the safe area, or hide them when their anchor is off-screen or under a panel.
- (critic:3) Sign card over zone A, and bottom-right KPI card over the checkout: The Sign card covers the left part of the sale zone it describes. The KPI card hides the checkout counters and the red queue pin at the bottom edge. Change: Pan the camera so the subject zone sits clear of both side panels, or dock the card on the side away from the zone.
- (critic:3) Sign card body: '30/24 → 0 → 8/20' and the cube '46': The '0' over the arrow and the '46' with a cube icon have no meaning without explanation. The transfer the sign is meant to cause is not legible. Change: Label the arrow with the expected move ('+6 to B') and the 46 with its unit, or drop it.
- (critic:2) Left edge below the nav rail, around x 0 to 200, y 680 to 740: The store occupancy pill is pushed off screen and tucked behind the nav rail. Only a sliver of its ring and the '121 5 min' chip remain, which looks broken. Change: Clamp pills inside the safe area and hide or re-anchor any pill whose anchor leaves the frame.
- (critic:2) Bottom right, KPI card and timeline over the checkout: The checkout queue, the subject of the standing 'Queue blocks walkway' alert, is hidden under the KPI card, and the red alert pin is wedged between the timeline and the KPI card. Change: Reframe so the checkout is either fully in view or fully out, and suppress map pins that fall under panels.
- (critic:2) Sign card, left: The sign copy 'More styles. Same sale.' is set in pale grey on grey so the main content of the card looks disabled. '0' with an arrow and '46' with a box icon have no label, so the effect of the sign cannot be read. Change: Show the sign copy at full contrast as a preview of the physical sign, label the moved count and the stock count with one word each.
- (critic:1) Bottom-left, under the rail and the Sign card: The store pill (86/120) is buried under the left rail and the Sign card. Only a slice of its ring and the '121 5 min' chip show, so it looks like a broken element. Change: Hide the store pill when a zone card is open, or reposition anchored pills so they never pass under the rail or a card.
- (critic:1) Bottom-right stats card and timeline over the checkout: The stats card covers counter 3 and the queue tail, and the red alert pin is wedged between the timeline and the stats card and cut by the bottom edge. Change: Frame the camera so the sale zone and its redirect target sit clear of the bottom bar, and clamp the alert pin inside the visible area or collapse it to an edge indicator.
- (critic:1) Sign card body: The customer sign text is pale grey on grey and looks disabled, and the '0' with an arrow and the '46' with a box icon have no label. The card is the subject of the shot and it is the least legible piece on screen. Change: Show the sign as a small rendered sign with full-contrast text and a clear on/off state, and label the two counts (Redirected, Stock or whatever they mean) in one word each.

### S04
- (critic:3) Fitting card dot row: The row of black dots, orange diamonds and one green ring has no legend, so its meaning (occupied, waiting, free) has to be guessed. Change: Use the same glyphs as the booth markers in the model, and label the free count next to the green ring.
- (critic:2) Fitting card dot row and the fitting pill: The row of eight dots uses black circle, amber diamond and green ring with no key, so 'amber' is a guess. The pill again sits on the cabin fronts and covers the giant floor letter that identifies the zone. Change: Add a three item key or cabin numbers under the dots, and move the pill above the back wall.

### S05
- (critic:3) Staff phone, left: The phone's main content area is an empty inbox placeholder. The only content is S1-S6 chips, so the staff/dispatch moment shows nothing being dispatched, and the phone covers the left third of the store. Change: Show the actual dispatched task on the phone (who, where, ETA) and move or shrink it so it does not cover the zones.
- (critic:3) Top edge: Spilling pill and SALE banner: The camera crops the fitting 'Spilling' pill and the SALE banner at the top edge, behind the header. Change: Reframe so anchored pills stay inside the safe area, or suppress pills whose anchor is off-screen.
- (critic:2) Staff phone, left: The phone is an empty state: a blank grey box with an inbox icon and two rows of codes S1 to S6. Nothing shows a task, a recipient or a dispatch, so the shot does not show the feature it is named for. Change: Show a dispatched task on the phone (action, counter, countdown, accept control) and mark which staff member received it, linked to the blue figure in the model.
- (critic:2) Top edge, x 300 to 480: The fitting room pill is cut by the top of the screen and its lower half pokes out from under the top bar, with 'Spilling' touching the bar. Change: Clamp or hide pills that fall under the top bar.
- (critic:1) Phone screen: The phone shows an empty tray icon and two rows of chips (S1 to S6). The shot is about dispatch to staff and the phone carries no task, no state and no action. Change: Show the dispatched task on the phone: one line of label, the zone, a timer and an accept control, with the same state colour as the alert.
- (critic:1) Top-left header and the fitting pill above it: The fitting pill is cut by the top screen edge and tucked behind the header bar, so 'Spilling' touches the header and the numbers are sliced off. Change: Clamp anchored pills inside a safe area below the header, or fade them out fully before they reach it.
- (critic:1) Phone placement at left: The phone is jammed against the left rail with no gap rhythm, and it covers the blocked sale zone that a dispatch would send staff to. Change: Give the phone the same gutter as the cards and move the camera so the target zone and the staff figure stay visible beside it, ideally with a leader from phone to staff figure.

### S06
- (critic:3) Compare results panel: Every metric shows 0% and identical Baseline and OmniFlow values (1:36/1:36, 3:32/3:32, 2:20/2:20). The comparison shows no difference and reads as broken. It also undercuts the 'Predicted, not measured' framing. Change: Show the delta as the hero number with a sign and colour, and visibly mark when two arms are identical, rather than showing two equal bars and a 0%.
- (critic:3) Top area, dashed lines and Baseline/OmniFlow tabs: Two blue dashed lines drop from the top of the frame to each store with no source. The large empty band above the stores is wasted. Change: Remove the dangling link lines in compare mode and scale the stores up into the empty band.
- (critic:2) Comparison panel, centre bottom: All three headline numbers are 0% and both bars in every pair are identical (1:36 and 1:36, 3:32 and 3:32, 2:20 and 2:20). The screen exists to show a difference and shows none. Full length bars for both rows remove any visual comparison. Change: Capture the comparison at a moment where the two runs differ, scale bars to the larger value, and colour the delta by direction.
- (critic:2) Upper third and the Baseline and OmniFlow placards: A 150 px empty band sits above the models with dashed lines trailing off into it, the alert card floats alone at top right, and the two name placards are slanted 3D slabs hanging off the plinth in different positions (left under the left corner, right under the right corner). Change: Raise and enlarge the models into the empty band, replace the placards with flat labels aligned to the same corner of each model.
- (critic:1) Comparison panel under the two stores: All three headline figures read 0% and every pair of bars is identical (1:36 and 1:36, 3:32 and 3:32, 2:20 and 2:20). The largest type on screen says the product changes nothing. Change: Show the comparison at a moment where the runs have diverged, or show a neutral 'no difference yet' state in small type instead of three large 0% figures.
- (critic:1) Top fifth of the frame and the name plaques: The top fifth is empty apart from two dashed arcs that end in space, and the Baseline and OmniFlow plaques sit at opposite outer corners instead of centred under each store. Change: Scale the stores up into the empty band, drop the arcs in compare mode, and centre each plaque under its model.

### S07
- (critic:3) Link panel header and rows: The header shows '0.4 s' next to a stray 'ms' label. The rows list 31/85/150/250 with no unit beside them, so units are mixed and implied. Change: Pick one unit and put it on every value, and remove the orphan 'ms' label.
- (critic:3) Link panel payload rows: The '{ } 151 KB' and video '189 MB' bars, plus the 'assumes 2 Mbps video' note, are hard to read and add a sentence. The link panel also pushes the alert card down the right column. Change: Reduce to one line ('Video 189 MB · data 151 KB') and keep the alert card pinned in a fixed position.
- (critic:2) Link panel header and list, top right: The header reads '0.4 s' and the rows read 31, 85, 150, 250 under a tiny 'ms' label at the far right. The relation between 0.4 s and 31 ms is not shown, and the unit header is the faintest text in the panel. Change: Label the header value (for example alert delay) and put the unit next to each number or in a clear column head.
- (critic:2) Payload rows at the bottom of the link panel: The '{ }' 151 KB row has a bar of one tick and the video row has a hatched bar, with the phrase 'assumes 2 Mbps video' under it. The point of the pair (data sent versus video not sent) needs a sentence in the viewer's head to decode. Change: Draw both on one scale with two word labels such as 'events' and 'video, not sent', and keep the assumption in a tooltip.
- (critic:1) Link panel header and the option rows: The header says 0.4 s, the selected 5G row says 31, and the column of 31, 85, 150, 250 has no unit header. The small 'ms' at the far right looks like a toggle, not a unit. Change: Put the unit on the column (ms) and state in one label what 0.4 s is (alert to phone), so the two numbers do not look contradictory.
- (critic:1) Link panel over the far-right corner of the store: The panel covers the wall antenna and the dashed link arc, which are the 3D pieces this panel is about. Change: Shift the camera left or dock the panel so the antenna and arc stay visible and the arc lands on the panel.

### S08
- (critic:3) Entrance forecast and privacy sign: The forecast block (121, +5 min, 112-130) is good, but the privacy sign's small Malay lines are unreadable mush at 1080p. The '12 /min' chip floats over the glass with no clear anchor. Change: Make the sign's text larger and fewer lines, or render it as a texture with a readable headline only, and anchor the rate chip to the doorway line.
- (critic:2) Over the wall shelves at x 560 to 780, y 390 to 450: A faded ghost of the store pill ('86/120 Building 121 5 min') floats half transparent over the shelving, duplicating the card beside it. It looks like a leftover from a transition. Change: Remove the pill fully while its card is open.
- (critic:1) Faded store pill over the wall shelves, and the fitting pill at the top edge: A translucent copy of the 86/120 pill hangs over the shelves and looks like a rendering bug. The fitting pill is cut by the top edge with a faded ring. Change: Remove the store pill entirely when the Store card is open, and clamp or hide pills that reach the screen edge.

## Defects

### S01
- 'Exit' floor text is partly hidden under the queue figures ('xit')
- Entrance privacy sign text is illegible at this distance
- Lanterns read as floating because their strings are hairline and alias
- Fitting room pill hides part of the fitting rooms it is about
- Floor text 'Exit' is covered by the queue heat blob and figures, only 'xit' fragments show
- Diagonal striped shadow banding beside the checkout queue
- Queue figures interpenetrate each other at the tail of the line
- Red lanterns use the same red as the Blocked state and scatter red dots across a walkway that is not blocked
- Floor label 'Exit' is covered by the last queue figure and reads 'xit'
- Dashed link arc from the antenna terminates at the 'Queue blocks walkway' card, not the 5G link pill (misleading association)
- Lantern shadows appear as detached grey smudges on the walkway with no visible caster nearby
- Visible dither and stair-stepping in soft shadows at 1x
- 30/24 pill covers racks and figures inside its own zone

### S02
- SALE banner text clipped by the top-left header bar
- A stanchion pole visually passes through a queue figure near counter 1
- Top bar overlaps and cuts the 3D SALE banner text
- Queue figures clip through each other
- Double red and blue zone outline reads as a sorting or registration error
- Figure cut by the left screen edge under the nav rail
- Striped shadow artefacts under the queue barriers
- Two queue figures clip into each other at the tail of the queue
- Header bar covers the SALE banner; banner text is cut off
- A lantern pokes out from under the bottom edge of the Checkout card
- '14.0 s' and '14 s' appear together in the alert card with no distinction
- 'Exit' floor label partly hidden, reads 'xit'
- Red and blue zone outlines run as a misregistered double line around the checkout zone

### S03
- 86/120 pill clipped by the screen edge and overlapped by the left rail
- Red queue pin cut off behind the bottom timeline and KPI card
- The Sign card hides part of the zone it is about
- Store pill clipped by the screen edge and overlapped by the nav rail
- KPI card and timeline hide the checkout queue the alert is about
- Alert pin collides with the KPI card edge
- Queue figures merge into one dark column from this angle (interpenetration)
- Double blue and red outline on zone A, blue and green on zone B
- Store pill overlapped by the left rail and the Sign card; its value is hidden
- Stats card hides counter 3 and part of the queue
- Alert pin clipped by the bottom screen edge between two panels
- Queue figures merge into a single dark column from this angle
- Sign copy is two sentences rendered in a disabled-looking grey
- Entrance gate and privacy sign cropped at the bottom-left edge

### S04
- Foreground figures and racks cut by the bottom timeline panel
- Fitting pill covers the cabins and the zone letter on the floor
- Blue staff figure and customers cut by the timeline and bottom edge
- Banner and rack clipped at the right screen edge
- Orange and blue double outline on the fitting zone
- Dithered dotted shadow streak to the right of the fitting-room sign post
- Timeline panel covers the foreground racks and figures
- Figure at the right edge leans visibly from perspective distortion
- Cropped figures at the bottom-left edge
- Large empty region across the top of the frame

### S05
- Spilling pill clipped at the top edge
- Empty placeholder state on the phone in a dispatch shot
- Phone panel hides the zones on the left
- Fitting pill clipped by the screen edge and overlapped by the top bar
- Phone hides the blocked sale zone
- Phone screen is blank where the dispatch should be
- Dashed blue link line cut off at the top right edge
- Queue figures interpenetrate
- Fitting pill clipped by the top screen edge and overlapped by the header bar
- Phone screen is an empty state in the shot meant to show dispatch
- Phone hides most of the blocked sale zone
- SALE banner cut off at the top edge
- 'Exit' floor label partly hidden under the queue

### S06
- Comparison shows identical values and 0% on every metric (could mislead or look broken)
- Dashed link lines start from empty space
- Aliasing on the small figures and the rope lines
- Comparison presents identical values with a 0% headline three times, which reads as either a broken comparison or no benefit
- Dashed link lines end in empty space above both models
- Alert pin appears only on the OmniFlow model although both show the same blocked queue
- Zone pills overlap racks and cabins at this scale
- Comparison shows 0% on all three measures with identical bars, which reads as no effect
- Dashed link arcs from both antennas end in empty space
- Zone pills lose their state word in this view, so state depends on ring colour alone
- Grainy shadows and lantern shadow smudges repeated in both models

### S07
- Unit mismatch: '0.4 s' header with an 'ms' label and unitless latency rows
- Link panel hides the antenna and link line it describes
- Striped shadow banding beside the checkout queue
- Fitting pill covers the cabins
- Floor text 'Exit' hidden under the queue heat blob
- Link panel hides the antenna and link arc it describes
- '0.4 s' and '31' shown for the same link with no explanation
- Latency column has no unit header
- 'Exit' floor label partly hidden under the queue

### S08
- Ghosted duplicate 86/120 label visible in the model behind the Store card
- Spilling pill clipped at the top edge
- Privacy sign text illegible
- Ghost duplicate of the store pill rendered semi transparent over the shelves
- Fitting pill clipped by the top screen edge with its ring faded out
- Top right panels cover part of the SALE banner
- Floor text 'Entrance' partly occluded by the gate glass lines and the wall edge
- Lantern red is the same as the Blocked state red
- Ghost translucent store pill overlapping the wall shelves
- Fitting pill clipped by the top screen edge
- Three figures clip into each other in the sale zone
- Top-right cards cover the SALE banner and racks
- Figures at the right lean from perspective distortion
- Large empty region across the bottom of the frame

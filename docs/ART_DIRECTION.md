# Art direction: the festive maquette

One idea: the store is an architect's scale model sitting on a studio table, alive with small figures. The model is calm and nearly colourless. Colour appears only where something needs a human.

## Rules of colour

| Role | Token | Hex | Used for |
|---|---|---|---|
| Paper | `paper` | `#F4F5F7` | studio backdrop, page |
| Model white | `model` | `#FBFBFC` | walls, counters, room shells |
| Floor | `floor` | `#E9EBEE` | store floor, with fine 1.2 m tile joints |
| Ink | `ink` | `#14171C` | text, rack frames, wall caps, figures |
| Ink soft | `inkSoft` | `#5B6472` | secondary text, idle figures |
| Line | `line` | `#DDE1E6` | hairlines, card borders |
| System blue | `system` | `#2F5BEA` | OmniFlow itself: staff, dispatch routes, buttons, forecasts, selected things |
| Clear | `clear` | `#1E9E6A` | healthy state |
| Building | `building` | `#F2A900` | filling up |
| Spilling | `spilling` | `#F26A1B` | queue leaving its zone |
| Blocked | `blocked` | `#E5352B` | through-route obstructed, over limit |
| Uncertain | `uncertain` | `#8A93A0` | stale or lost data, always with hatch and a question mark |
| Festive gold | `gold` | `#D9A441` | lanterns, sale tags, trims |
| Festive maroon | `maroon` | `#6B1329` | lantern bodies, banners (CNY theme) |
| Festive green | `raya` | `#1F6F5C` | ketupat, banners (Raya theme) |

- Blue means "the system is doing or proposing something". Green, amber, orange and red mean crowd state. Gold with maroon or green is decoration. Nothing else is coloured.
- State is never colour alone: each state has an icon shape and a single word (Clear, Building, Spilling, Blocked, Uncertain).
- Uncertain is grey with a diagonal hatch and a question mark, and the number is replaced by a dash.
- Garments on racks use quiet tones (ink, stone grey `#C9CED6`, off-white, maroon, gold). They must never be mistaken for state colour, so keep them low in saturation except small sale tags.
- Banned: purple, beige, gradients as decoration, glow orbs, shockwave rings, decorative particles, neon.

## The 3D model

- Cut-away maquette: walls 1.3 m high, 0.18 m thick, matte white, with a thin ink line inlaid in the white wall top. The shopfront wall is lower (0.5 m) so the camera sees in. Door openings at the entrance and exit, with a gold threshold strip.
- The model sits on a thick white base slab (0.4 m lip, rounded corners) on a large matte studio table that fades into the backdrop. No horizon line.
- Floor: pale polished concrete with fine tile joints. Zones are flush inlays one tone off the floor with a 4 cm ink hairline border, and a large painted floor letter (A, B, C, D) in `#D3D7DD`, like bay markings in a car park. The main walkway is a slightly lighter band with small direction chevrons.
- Racks: slender ink powder-coated frames, garments as soft rounded slabs on hangers with slight random tilt, width and length. Tables have folded stacks. Every rack differs a little: nothing may look copy-pasted.
- Fitting rooms: eight white cubicles with a curtain each (fabric curve, maroon or gold trim). Curtain open means free, closed means occupied, half with a small tag means reset needed. A lamp above each door: green free, ink occupied, amber reset. There is no camera icon here, ever.
- Checkout: three white counters with an ink top, a small till, a lane light pole above each (off when closed, blue while opening, white when open). Stanchion posts with belts mark the queue.
- Festive layer (theme switch): CNY gives rows of maroon lanterns with gold caps and tassels over the walkway and a "SALE" banner; Raya gives green and gold ketupat and crescent ornaments. They sway very slightly.
- Sensors are visible objects: a slim overhead counter bar at the entrance, small ceiling camera pucks on thin stems over zones A, B, D and the walkway (none in C), a small 5G node mast on the roof edge with a thin blue uplink line.
- Figures: anonymous pawns about 1.7 m tall (rounded body, sphere head, no face, no limbs), in ink tones with slight height and tone variation. Staff are system blue with a white collar band. A figure that is waiting gets an amber disc under its feet. A figure standing in the walkway gets a red disc. Nobody gets a label, id or trail.
- Light: one large soft key from the upper left front (warm white), a cool sky fill, soft shadows with visible contact darkening under every object, ambient occlusion in corners. Exposure bright and clean, never grey or washed out, never dark. Neutral tone mapping so whites stay white.
- Lens: a long lens (22 to 30 degrees) from a three-quarter view above. Overview shots use a light tilt-shift blur at the far and near edges to read as a miniature. Close shots drop the blur.

## The interface

- Full-bleed 3D. No sidebar, no top navigation bar, no page chrome. Everything floats over the scene in white cards with a 1 px `line` border, 16 px radius and a soft two-layer shadow.
- Type: Plus Jakarta Sans. Numbers are tabular. Three sizes do nearly all the work: 12 px labels at weight 600, 15 px body at 500, and large numerals (28 to 64 px, weight 700, tight tracking). Sentence case everywhere. No all-caps blocks, no monospace.
- Words are scarce. A number sits on the thing it measures. A card says what happened in at most six words and offers the action as a button. Explanations live behind a tap, not on the surface.
- The count over capacity motif from the pitch deck (`30/24`) is the signature: a large count, a small capacity, and a ring that fills and changes state colour.
- Buttons: primary is a solid system-blue pill with white text; secondary is a white pill with a hairline; destructive or dismiss is text only.
- Icons: lucide, 1.75 px stroke, 18 or 20 px. One icon per idea, used consistently.
- Honesty marks are part of the design, not footnotes: a small "Simulation" pill near the brand, "Simulated link" on the link chip, dashed lines and a soft band for anything predicted, solid for observed.
- Motion: things ease in over 240 to 420 ms with a soft spring, no bounce. The camera glides between stages in about 1.2 s. Numbers tick, they do not jump. Nothing moves without a cause.

## Screen layout at 1920 by 1080

- Top left: brand mark, "OmniFlow", the Simulation pill, scenario clock.
- Left edge, vertically centred: the journey rail, five round stage buttons (Enter, Browse, Try on, Pay, Staff), each with a state dot. Selecting one glides the camera to that part of the store and opens that stage's device.
- Top right: the link chip (profile, observation age, Simulated link) and the compare toggle.
- Right side: at most one incident card at a time for the selected or most urgent zone, with options, a recommended action and the decision buttons.
- Bottom centre: the timeline. Arrival curve as a soft area, playhead, markers where actions happened, play and speed controls, reset.
- Bottom right: three headline numbers at most.
- The centre of the screen always belongs to the store.

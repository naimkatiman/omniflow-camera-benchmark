# Progress: sites wave 1, console builder

Brief: `cook/briefs/sites1.md`. Shell contract: `cook/briefs/sites-shell-contract.md`. Status: in progress, 2026-12-08.

## Needs from the lead
- (filled in as they come up)

## Plan
The page becomes the twin's layout: a full-bleed scale model of the concourse drawn in SVG (orthographic camera, drag to turn, plan and tilt views), with floating cards on the twin's grid.

1. Structure and shell: `console.html` rewritten on the shell, own styles in `console.css` (new file), `flow.js` becomes an ES module, the model renderer in `console-plan.js` (new file).
2. Centrepiece: the maquette (floor, zones, tills, stanchions, pawns, hatch), zone badges and the lane 2 decision anchored on the plan.
3. States: ordinary flow, rush replay, spill, lane 2 open, uplink interrupted, compare one lane or two.
4. Phone width.
5. Review against `cook/stills/r03/S01.png` and `S02.png`, fix pass.

## Kept from the old page (ids the landing check uses)
`#observe`, `#rush`, `#respond`, `#lanes-count` (text is the bare number), `#demand`, `#link-toggle`.

## Log
- 21:20 read the brief, the contract, the shell, the twin's art direction and chrome styles. Design decided, see Plan.

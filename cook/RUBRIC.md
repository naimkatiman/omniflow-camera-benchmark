# Critic rubric

Given to every critic together with the images. Critics get nothing else: no code, no brief, no builder notes, no earlier scores.

## What you are looking at

A product screen at 1920x1080: an interactive 3D scale model of a fashion store during a festive sale, with a thin interface floating over it. It is operations software for a store manager.

Each comparison image has a reference on the left and the product still on the right.

- References named R are shipped products from other companies. They are not the same screen. They set the quality level for layout, typography, components and finish. Score quality against them, not likeness.
- References named T are offline path-traced renders of the same store from the same camera. For light, colour, surfaces and detail of the 3D model, score how close the right side gets to the T render.

## Scale

1 to 10, one decimal. The R references are 8.5 by definition. Score what you see at full size, including corners and the far distance.

| Score | Meaning |
|---|---|
| 6 | Works, but reads as a prototype. Several visible flaws per screen. |
| 7.5 | Competent. A designer finds five things to fix in a minute. |
| 8.5 | Equal to the R references. A designer finds one or two small things. |
| 9.3 | Better than every R reference on this dimension. Flaws only show in a zoomed crop. |
| 9.9 | You searched zoomed crops of every region and found nothing you would change. Use it only then. |

Do not round up. If you can name a flaw, the score for that dimension is below 9.9. If you cannot judge a dimension from the image, write "not judged" and do not guess.

## Dimensions

1. Layout and spacing: placement and alignment of interface pieces, breathing room, how much of the model stays visible, framing of the model in the camera, hierarchy at a glance.
2. Light: direction and softness of light on the model, shadow quality, contact shadows, depth separation, no flat or blown-out regions, no banding or shimmer.
3. Colour: palette discipline, state colours readable and distinct (clear, building, spilling, blocked, uncertain), nothing grey and washed out, nothing oversaturated, festive accents that support and do not compete.
4. Type, components and 3D surfaces: typography quality and consistency, component finish (cards, pills, buttons, gauges, phone), edge quality and material feel of the model (bevels, thickness, no paper-thin or z-fighting faces, no aliasing).
5. Detail near and far: richness in the foreground and at the far side of the store, variety in racks, figures and props, nothing copy-pasted, no empty dead zones.
6. Motion and interaction (only from frame sequences, otherwise "not judged"): figures move believably, transitions are eased, the camera moves with intent, state changes are visible as they happen.
7. Text economy: could a manager understand the state of the store in three seconds without reading a sentence? Count sentences. Words should be labels and numbers, never explanations.

## Also check, and report as defects

- Any place where text overlaps other text or runs off its container.
- Any figure, prop or label floating, clipping through geometry or standing inside a wall.
- Any interface piece that hides the thing it is about.
- Anything that looks like a rendering bug (black faces, missing shadows, sorting errors, moire).
- Anything that would mislead: a prediction drawn like a measurement, a simulated value presented as real.

## Answer format

```
S01: layout N.N, light N.N, colour N.N, surfaces N.N, detail N.N, motion N.N or not judged, text N.N
S01 gaps: 1) region, what is wrong, what to change  2) ...  3) ...
S01 defects: ... or none
...
Weakest: the single weakest area across all images
Would ship: yes or no, and the one thing that decides it
```

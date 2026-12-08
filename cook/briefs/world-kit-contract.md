STATUS: READY

# World kit contract (`omniflow-world.js`)

The twin's own scene as one plain three.js ES module: its store geometry, slab, floor, light, materials, figure crowd, props, zone frames and hatch, camera views, and the placer that seats interface elements beside places. No React. Built from the twin's source by `npm run build:kit`, so a rebuild picks up whatever the twin draws that day.

Runnable example of every call below: `E:/Ai/ainxt-research/omniflow-sites/public/world-demo.html` (with `world-demo.js` and `world-demo.css` beside it). Serve the sites `public/` folder and open `world-demo.html`, `world-demo.html?scene=slab`, `world-demo.html?scene=parts`. Add `&ui=0` to hide the control card, `&view=checkout` to start on another view. The page carries the strictest policy the kit runs under, as a meta tag.

Proof captures (1440x900, zero console errors): `cook/sites/s02-kit/01-store-overview-60.png` beside `cook/stills/r04/S01.png`, and `cook/sites/s02-kit/02-slab-parts-pins.png`. Behaviour checks (22, all passing on the build of 2026-12-08T16:51Z): `node .tmp/scratch/sites/world/verify.mjs` from the twin repo with the sites `public/` folder served on port 5331.

## 1. Files and loading

Thirteen shell files are byte-identical in three places (sites `public/`, sites `live/site/`, twin `public/shell/`). The world kit is eight of them, and they must stay together in one folder:

| File | What |
|---|---|
| `omniflow-world.js` | the module (289 kB, 88 kB gzipped). Imports `./vendor/three.module.js` and nothing else |
| `vendor/three.module.js`, `vendor/three.core.js`, `vendor/LICENSE` | three.js r187, the twin's version |
| `figures.glb`, `figures.json` | the figure meshes, fetched when the first crowd is made |
| `sky.png`, `sky.json` | the store's baked sky light and its manifest (see section 11) |

```html
<link rel="stylesheet" href="omniflow.css">
<div class="stage">            <!-- any element; the kit makes it position: relative if it is static -->
  <canvas id="world"></canvas> <!-- sized by your CSS: display:block; width:100%; height:100% -->
  <aside data-panel="summary">...</aside>   <!-- your cards over the canvas: mark each one data-panel -->
</div>
<script type="module" src="page.js"></script>
```

```js
import { createWorld, WorldUnavailable } from './omniflow-world.js'
// Your own three.js objects: import three from the same copy, never a second one.
import { Mesh } from './vendor/three.module.js'
```

Content security policy. The kit needs exactly: `script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'`. `connect-src 'self'` is for `figures.glb`, `figures.json` and `sky.json` (fetch); `img-src 'self'` is for `sky.png`. No `blob:` anywhere: `figures.glb` holds no images or textures, the figures are coloured per vertex. No eval, no style element, no inline style attribute in markup, no worker. Pins are styled through the CSS object model (`element.style.x = ...`), which `style-src 'self'` allows.

Rules:
- The canvas must be in the document, inside a parent element, before `createWorld` is called. The kit never sets the canvas size; it follows your CSS and resizes itself.
- One world per page. The pin placer and the camera-motion clock are the twin's module-level state and are shared by every world on a page.
- Coordinates are the model's metres. x runs west to east, z from the back wall (negative) to the shopfront (positive), y up, floor at y 0. A heading of 0 faces +z; `Math.PI / 2` faces +x.

## 2. `createWorld(canvas, options)`

```js
let world
try {
  world = createWorld(document.getElementById('world'), { store: true })
} catch (error) {
  if (!(error instanceof WorldUnavailable)) throw error
  showYourFallback()   // no WebGL 2, or the renderer could not start: error.message says which
}
await world.ready      // the first frame is on the canvas
```

| Option | Default | Meaning |
|---|---|---|
| `store` | `false` | `true`: the whole twin store. `false`: a bare slab and tiled floor to build on |
| `ground` | `{ x0: -8, z0: -5, x1: 8, z1: 5 }` | bare slab only: the floor rectangle. The slab runs 0.58 m past it on every side |
| `bands` | `[]` | bare slab only: up to four lighter bands inlaid in the floor (a walkway, a lane), as rects |
| `height` | `2.4` | bare slab only: the tallest thing you will stand on it (views and shadow are fitted to it; use 4 with lantern strings) |
| `view` | `'overview'` | the view the first frame is drawn from (section 3) |
| `orbit` | `true` | drag to orbit, wheel or pinch to zoom, inside the twin's limits |
| `shadows` | `true` | the key light's shadow, 2048 map, as the twin |
| `post` | `true` | the twin's pass: 4x multisampling, miniature blur on wide views, neutral tone curve. `false` draws straight to the canvas with the same tone curve and no blur |
| `ambient` | `true` | lanterns sway, standing people shift their weight. Reduced motion always stills them |
| `pixelRatio` | adaptive | a fixed ratio. Default is the twin's governor: device ratio capped at 1.5, stepping down while frames run late |
| `avoid` | `'[data-panel]'` | your pieces that lie over the canvas, as a selector or a list of elements. Named views are composed in the space they leave, and no pin lands on one |
| `skyLight` | `true` | store only. `false` for the plain hemisphere (section 11) |
| `figures` | beside the module | folder `figures.glb` and `figures.json` are fetched from, with its closing slash |

The returned world:

```js
world.canvas, world.renderer, world.scene, world.camera   // three.js objects
world.root                 // a Group in the model's space: add your own meshes here, then world.invalidate()
world.slab                 // the slab's outer footprint, a rect
world.ready                // Promise: first frame drawn
world.view                 // the camera (section 3)
world.store                // the twin store, or null on a bare slab (section 8)
world.parts                // fixtures (section 7)
world.crowd(options)       // people (section 4)
world.zone(options)        // floor frames (section 5)
world.pin(el, at, options) // your HTML beside a place (section 6)
world.onFrame(fn)          // fn(dt, t) before every frame; return true to keep frames coming; returns an unsubscribe
world.invalidate()         // ask for one frame after changing something the world cannot see
world.relayout()           // measure your data-panel pieces again and recompose (resizes do this by themselves)
world.settled()            // Promise: figures, sky light and typeface have arrived and a frame was drawn with them
world.project([x, y, z])   // -> { x, y, visible } in CSS pixels from the canvas's top left
world.floorAt(clientX, clientY)   // -> [x, z] under a pointer event, or null above the horizon
world.check()              // section 9
world.dispose()            // frees everything, removes listeners and the pin layer; the canvas is yours again
```

```js
// A pointer on the floor
canvas.addEventListener('pointermove', (e) => {
  const at = world.floorAt(e.clientX, e.clientY)
  if (at) label.textContent = `${at[0].toFixed(1)}, ${at[1].toFixed(1)} m`
})
// Your own animation: return true while it runs, nothing when it is done, and the loop sleeps again
const off = world.onFrame((dt, t) => { door.rotation.y = Math.sin(t) * 0.4; return true })
```

The loop sleeps. It draws at the display's rate while the camera moves, a zone eases, a pin glides or an `onFrame` callback returns true; at half rate while only lanterns sway and people shift their weight; and not at all when nothing moves, when the canvas is off screen, or (for the ambient motion) under reduced motion or `ambient: false`. Under reduced motion `flyTo` cuts and zone states change at once.

## 3. Camera: `world.view`

```js
world.view.names()                 // store: overview, checkout, entrance, browse, fitting, staff, walkway, plan
                                   // bare slab: overview, plan
await world.view.flyTo('checkout')                  // eased glide, 1.1 s, the twin's; resolves at rest
world.view.flyTo('plan', { seconds: 0.6 })
world.view.flyTo('overview', { immediate: true })   // cut
// A free view: look at a point from a distance and two angles
world.view.flyTo({ target: [9.6, 0.8, 1.6], distance: 26, azimuthDeg: -24, elevationDeg: 40, fov: 22 })
// A view by what must be seen: the solver keeps every box whole and clear of your data-panel cards
world.view.define('tills', { subject: [{ min: [5, 0, -2], max: [14.3, 2, 5.2] }], azimuthDeg: -24, elevationDeg: 46, fov: 22 })
world.view.flyTo('tills')
world.view.orbit = false           // switch drag and pinch off or on
world.view.flying                  // true during a glide
world.view.userMoved               // true once the visitor has taken the camera since the last flyTo
world.view.pose()                  // { position, target, fov }
const off = world.view.onMove((what) => {})   // 'fly' | 'user' | 'rest'
```

- `azimuthDeg` is degrees east of due south (the shopfront side); `elevationDeg` is degrees above the floor. The twin's overview is 24 and 32 at fov 24. `tiltShift` (0 to 1) is the miniature blur; give it to wide views only.
- A subject view also takes `fill` (share of the largest clear fit, default 0.95) and `anchor` (`[0.5, 0.5]` middle; where the subject rests when there is room to spare).
- `tiles(rect, y0, y1, nx, nz)` (exported) cuts a floor area into boxes for `subject`, so a card may sit in a corner the model leaves empty.
- Named and subject views are composed again when the window or your cards change size, unless the visitor has taken the camera.
- Orbit limits are the twin's: distance 9 to 220 m, never below about 12 degrees above the floor, never past straight down, the look-at point held over the slab. `plan` sits just inside the steepest angle (84 degrees), so a drag starts from where the view is.

## 4. People: `world.crowd(options)`

The twin's instanced figure crowd as it is. Shoppers and staff share one crowd.

```js
const crowd = world.crowd({ capacity: 96 })     // default 256; also look: 'ghost', castShadow, contactShadow
// A still crowd: hand the list over once. The world keeps it drawn and lets it breathe.
crowd.place([
  { x: 10.4, z: 0.2, heading: Math.PI, variant: 0, person: 101, walk: 0, activity: -1 },          // waiting in a line
  { x: -7.8, z: -0.7, heading: Math.PI, variant: 3, person: 102, walk: 0, activity: 1, bag: true }, // browsing at a rack
  { x: 13.5, z: -0.8, heading: -Math.PI / 2, variant: 1, person: 103, walk: 0, staff: true },      // staff, in system blue
])
// A moving crowd: begin, write every person, commit, on every frame
let walked = 0
world.onFrame((dt) => {
  walked += dt * 1.15
  crowd.begin()
  crowd.write(0, { x: -8 + (walked % 16), z: 3.4, heading: Math.PI / 2, variant: 2, person: 7, walk: 1, speed: 1.15 })
  crowd.commit()
  return true
})
crowd.clear()      // everybody off the floor
crowd.remove()     // the crowd itself
await crowd.whenReady   // meshes loaded (nothing needs to wait for it; frames before it draw no figures)
```

A figure: `x`, `z`, `heading`, `variant` (0 to 7, the body), `walk` (0 standing, 1 walking; ease it), and optionally `person` (any stable integer: clothes, skin, hair, size and rhythm follow it), `staff`, `speed` (m/s, sets the step), `activity` (-1 waiting in a queue, 0 nothing, 1 browsing), `outfit`, `bag`, `emphasis` (0 to 1, shifts the clothes to the blocked tone for someone standing in a walkway), `scale` (0 to 1, for easing in and out), `walkedM`. The slot number passed to `write` must stay the same for the same person from frame to frame.

## 5. Floor frames: `world.zone(options)`

```js
const zone = world.zone({ rect: { x0: 5, z0: -2, x1: 14.3, z1: 5.2 }, state: 'building' })
zone.set({ state: 'blocked' })                    // eases: border and wash in the state colour
zone.set({ state: 'clear' })                      // a clear zone shows nothing...
zone.set({ state: 'clear', frame: true })         // ...unless you ask for its frame
const spill = world.zone({ rect: { x0: 9.8, z0: 5.5, x1: 11, z1: 8.2 }, state: 'blocked', hatch: true })  // hatched footprint
spill.set({ rect: { x0: 9.8, z0: 5.5, x1: 11, z1: 7 } })   // follows a growing queue
spill.set({ state: 'uncertain' })                 // grey hatch: the store cannot see
zone.set({ state: 'spilling', now: true })        // cut, no ease
zone.remove()
```

States are the one vocabulary: `STATES` = `clear`, `building`, `spilling`, `blocked`, `uncertain`. Colours come from the twin's tokens (`stateColor`, `color` are exported as hex strings for your own DOM).

## 6. Pins: `world.pin(element, [x, y, z], options)`

Keeps an element of your page beside a place in the model, on every frame, with the twin's own placer: beside the place and never on it, on the side with the most room, clear of your `data-panel` cards, of the canvas edge (20 px) and of the other pins, with nobody under it as long as any such seat exists, joined to the edge of the place by a thin line that therefore runs round the model. Pins fade out while the camera glides and take their seats again when it rests; they stay put while the visitor drags.

```js
import { marker } from './omniflow-ui.js'
const pill = marker({ count: 13, limit: 12, state: 'blocked', label: 'Checkout', icon: 'credit-card' })
// Beside a floor area: give its rect. The line ends on the area's edge.
const pin = world.pin(pill, [9.6, 0, 1.6], { rect: { x0: 5, z0: -2, x1: 14.3, z1: 5.2 } })
// Beside an object: a point, how much floor it takes and how tall it is, so the pin clears all of it
const note = document.createElement('div'); note.className = 'my-note'; note.textContent = 'Card reader down'
world.pin(note, [12.6, 1.0, 1.4], { radius: 0.9, height: 1.4 })
pin.set({ at: [x, 0, z] })            // follow something that moves
pin.set({ rect: nextRect })
pin.shown                             // false while it has no seat, its place is off screen, or the camera glides
pin.remove()                          // hands the element back
```

| Option | Default | Meaning |
|---|---|---|
| `rect` | a square of `radius` about the point | floor outline of what the element describes |
| `radius` | `0.45` | half side of that square, metres |
| `height` | the point's y | height of what stands there and must not be covered |
| `sides` | no preference | eight costs for the seats right, upper right, above, upper left, left, lower left, below, lower right; 0 is the favourite, 80 is as bad as lying on another place |
| `lead` | `22` | length of the line, pixels |
| `leader` | `true` | `false` draws no line |
| `state` | the element's own `--state` | colour of the dot at the end of the line. Left out, the dot follows the CSS custom property `--state` on your element (the shell's `marker()` sets it), so `pill.update({ state })` recolours the dot with no second call |
| `priority` | order made | lower places first; a pin gives way to every pin with a lower number |
| `stay` | `true` | when every seat has somebody under it: `true` keeps the pin in the least crowded seat, `false` takes it off the page until one is free |

The kit puts your element inside a layer it lays exactly over the canvas (`pointer-events: none` on the layer, `auto` on your element). Style the element yourself; do not position it. A pin whose place is mostly off screen is hidden, as in the twin.

## 7. Parts: `world.parts`

For layouts that are not the store. Each call returns a three.js `Group` already on the slab; `x`, `z` in metres, `ry` a turn about the vertical in radians.

```js
const { parts } = world
parts.counter({ x: 5.6, z: -1.3, number: 1 })     // the twin's counter: till, card reader, ledge, lane light pole.
                                                  // ry 0: cashier on the +x side, customer on the -x side
parts.stanchions([[3.1, -1.6], [3.1, 2.8], [-2.6, 2.8]])   // posts and belts through the points, a post at least every 1.6 m
parts.wall({ from: [-10, -6], to: [10, -6] })     // cut wall in the twin's white, ink line on top; height 1.3, thickness 0.18
parts.wall({ from: [-10, -6], to: [-10, 2.4], height: 0.9 })
parts.rack({ x: -6.4, z: -3.6 })                  // one of the store's racks; like: 'A1'..'A6', 'B1'..'B4' rails, 'A7', 'A8', 'B5' tables
parts.rack({ x: -2.4, z: -2.4, like: 'A7' })
parts.stand({ x: 1.4, z: 1.6 })                   // the free-standing display post, 1.42 m
parts.lanterns({ from: [-8.6, 2.6], to: [8.6, 2.6] })      // a string of lanterns between two brass posts, sagging cord, swaying
parts.lanterns({ from: [-8.6, 4.6], to: [8.6, 4.6], kind: 'ketupat', count: 6, height: 3.95, posts: true })  // kind: lantern | ketupat | crescent
parts.banner({ x: 0, z: -5.75, text: 'SALE' })    // maroon cloth, gold trim and lettering, on its own frame; width 5.4, height 1.12, y 2.62, posts: false to hang it
parts.lettering('Tills', { x: 8, z: 1.5 }, { size: 0.9, paint: paintFor(color.ink, 'top'), flat: true })   // a word on the floor
parts.lettering('Open', { x: 0, y: 1.6, z: -5.8 }, { size: 0.3, paint: paintFor(color.ink) })              // upright, facing +z
// Anything else, with the twin's batch builder and calibrated paint (here, a bench)
parts.build((b, tone) => {
  b.satin.rbox(2.2, 0.08, 0.5, 0.02, 0, 0.44, 0, tone.inkTop)   // rbox(w, h, d, radius, x, y, z, paint)
  b.satin.box(0.08, 0.4, 0.44, -0.95, 0.2, 0, tone.ink)         // box(w, h, d, x, y, z, paint)
  b.satin.box(0.08, 0.4, 0.44, 0.95, 0.2, 0, tone.ink)
}, { x: -7.6, z: 1.4 })
parts.remove(group)                                // takes a part off and frees it
```

- `b.matte` is card, plaster and fabric; `b.satin` powder coat and lacquer. Each has `box`, `rbox`, `cyl(rTop, rBottom, h, x, y, z, paint)`, `rod(ax, ay, az, bx, by, bz, radius, paint)`, `ball(radius, x, y, z, paint)`. `b.lines.flat(...)` and `b.lines.thread(points, width, colour)` draw the twin's hairlines.
- `tone` holds the calibrated paints (white, whiteTop, ink, inkTop, gold, goldTop, maroon, raya, system, stone, line, mirror). `paintFor(hex, 'side' | 'top')` (exported) calibrates any other token; never hand a raw hex to a lit material, it comes out the wrong value under the twin's light.
- The twin has no planter, so the kit has none.
- Counters, racks and the stand are cut out of the twin's own builders at run time, so they change when the twin's do.

## 8. The store: `world.store` (with `store: true`)

```js
const { store } = world
store.zones.D.set({ state: 'blocked' })           // a frame for each zone of the plan: A, B, C, D; clear until set
store.zones.B.set({ state: 'clear', frame: true })
store.checkout.setCounters(['open', 'open', 'opening'])   // lane lamps, the screen that calls counters, the barrier of a shut counter
store.checkout.setQueue('serpentine')             // or 'line': the old stanchions are taken up, the new set out
const spots = store.checkout.queueSpots(13)       // [[x, z], ...] head first, 0.75 m apart, for the current layout (or pass one)
const rect = store.checkout.spillRect(13)         // the part of that line standing in the walkway, or null
if (rect) world.zone({ rect, state: 'blocked', hatch: true })
store.group                                       // the store's Group
```

The plan is exported for placing people and pins: `STORE`, `ZONES` (id, name, rect, capacity, anchor), `ZONE_ORDER`, `COUNTERS` (x, z, cashier, serve), `RACKS`, `WALKWAY`, `ENTRANCE`, `EXIT`, `QUEUE_PATH_LINE`, `QUEUE_PATH_SERPENTINE`, `QUEUE_SPACING_M`.

Drawn: the merged store model with its three shared materials, wall-top ink lines and ornament cords as hairlines, the tiled floor with its inlays, door words on the slab lip (lettered only when close enough to read, as in the twin), counter numbers, the privacy notice as its far layout (bars), the two goal frames (they step back to a ghost when the camera is close), lanterns, the sale banner, queue stanchions, lane lamps, closed-lane barriers and till covers, the checkout screen, the fitting display, the sale sign's quiet card.

Not drawn (only the running simulation draws these): fitting-room curtains and room lamps, the heat layer, dispatch routes and staff tags, forecast marks, the sale sign's redirect state, the privacy notice's readable print, the Raya theme.

Lettering is drawn in the interface typeface on a 2D canvas (the twin's text meshes need a worker from a blob, which the policy forbids). Load `omniflow.css` on the page so the typeface is there; the kit redraws when it arrives.

## 9. Checks for tests

```js
import { webglAvailable } from './omniflow-world.js'
webglAvailable()            // true when the browser gives a WebGL 2 context (one throwaway canvas)
await world.settled()       // everything loaded and one frame drawn with it: take the screenshot now
world.check()
// { webgl: true, frames: 9, calls: 77, triangles: 432249, figures: 60, pinsShown: 4, pins: 4,
//   skyLight: true, pixelRatio: 1, asleep: false, lost: false }
```

`frames > 0` means the first frame drew. `figures` is how many people the last frame placed (0 until `figures.glb` has loaded and a crowd holds somebody). In an automated browser (`navigator.webdriver`) the pixel ratio is pinned at the top level so captures repeat. Playwright: launch Chrome with `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist`; a software renderer draws the full store at about three frames a second at 1440x900, so wait on `world.settled()` and not on a fixed delay. Its only console output is the driver's own performance warning (`GPU stall due to ReadPixels`); there are no errors.

Without WebGL 2, or when the renderer cannot start, `createWorld` throws `WorldUnavailable` (an `Error` with `name === 'WorldUnavailable'`) before it touches the page: catch it and show your fallback. A lost context stops the loop and `check().lost` is true until the browser restores it.

## 10. What a page builder most often gets wrong

- Raw hex on a lit material. Use `tone` or `paintFor`.
- Importing three from a CDN or a second copy. Import `./vendor/three.module.js`.
- Positioning a pinned element with CSS. The kit positions it; you style it.
- A fixed delay before a screenshot. Await `world.settled()`.
- Returning `true` from `onFrame` forever when nothing moves: the loop never sleeps. Return nothing when done.
- Forgetting `data-panel` on a card that lies over the canvas: the model is composed under it and pins land on it.
- Full-size markers on a phone. At 390 px wide the store leaves little free space and the leaders grow long: pin `marker({ compact: true, ... })` there.
- Expecting an outline on a clear zone. Clear draws no colour, as in the twin; pass `frame: true` if the page needs the green one.

## 11. The baked sky light: decision

The module needs it for the store to match the twin, ships it, and decides at run time whether to use it. `sky.png` (3.4 MB) is the store's baked sky occlusion; `sky.json` is the bake's manifest. With `store: true` the kit fetches `sky.json` (a few hundred bytes) and loads `sky.png` only when the manifest's triangle count and lightmap density match the geometry the module was built with. A bake made from older geometry addresses the wrong charts and stains the model, so on a mismatch the kit lights the store by the plain hemisphere, exactly as the twin does without a bake.

Today the bake fits: the manifest (baked 2026-12-08T16:41:20Z, 138788 triangles, 81.54 texels per metre) matches the geometry in the module, and `check().skyLight` is `true` in the store. Round 5 is still moving geometry in the twin: a kit rebuilt after a geometry change and before a re-bake turns the sky light off by itself (`skyLight: false`, hemisphere light, no stain) and turns it on again after the next bake and rebuild, with no change to any page. A bare slab never fetches either file. Pass `skyLight: false` to skip the 3.4 MB download on a page where the store is small or secondary.

The image is loaded with `TextureLoader` from beside the module, so `img-src 'self'` covers it. `img-src blob:` is not needed: the figure file carries no embedded images, lettering is drawn on a 2D canvas, and the kit creates no object URL at run time.

## 12. Rebuilding

```
cd E:/Ai/ainxt-research/omniflow        && npm run build:kit                      # builds public/shell/omniflow-world.js, copies figures, sky, three
cd E:/Ai/ainxt-research/omniflow-sites  && node scripts/check-shell.mjs --write   # copies to public/ and live/site/, compares all three places
```

`build:kit` fails if the module imports anything but `./vendor/three.module.js`, has a dynamic import, or carries React. `check-shell.mjs` now knows where each file is made: page shell files in sites `public/`, world files in twin `public/shell/`. Build only when the twin type-checks and draws: the kit is the twin's source of that minute.

Source: `src/kit/` in the twin repo (`world.ts` the loop, `rig.ts` camera, `crowd.ts`, `zones.ts`, `pin.ts`, `parts.ts`, `store.ts`, `studio.ts` light and table, `text.ts` lettering). Types for every call are in those files.

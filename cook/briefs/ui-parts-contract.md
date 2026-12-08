STATUS: READY

# OmniFlow interface parts: contract for page builders

The twin's interface parts as plain DOM: `omniflow-ui.js`, styled by the block "Interface parts" at the end of `omniflow.css`. Every function returns an ordinary element; the ones that change carry `update()`. Open `E:/Ai/ainxt-research/omniflow-sites/public/shell-demo.html` to see every part in every state beside a crop of the twin; its script `public/shell-demo/demo.js` is the longest worked example.

## Load

```html
<link rel="stylesheet" href="./omniflow.css">            <!-- already on your page -->
<script type="module" src="./your-page.js"></script>
```

```js
import { STATES, STATE_WORD, DASH, mmss, ICON_NAMES, icon, stateMark, marker, clock, playBar, totals, rail, stepper, optionRow, optionList, laneModel } from './omniflow-ui.js'
```

The analysis page uses `../shell/omniflow-ui.js`. The file is the same bytes in `omniflow-sites/public/`, `omniflow-sites/live/site/` and `omniflow/public/shell/`. Never edit a copy: a change goes in `omniflow-sites/public/` and `node scripts/check-shell.mjs --write` copies and compares. Nothing else to load: no three.js, no stylesheet of its own, no images.

## Rules

- **Content security policy.** The parts never write a style attribute as text, never add a `<style>` element and never use `innerHTML`. Sizes and positions are set through `element.style` (the CSSOM), which `style-src 'self'` allows. Proven under the trial's exact policy (see Checks). Do the same in your page code: `el.style.left = '40%'`, never `el.setAttribute('style', ...)` or a template string with `style="..."`.
- **You place the parts, the parts draw themselves.** A part has no margin and no position of its own. Put the play bar and the totals in your bottom row, the rail on the left, the marker where the world's `pin()` puts it.
- **Grid sizes** are custom properties on `:root`, the twin's: `--col` (right column, 384 px, 324 at the tight grid), `--rail` (76, 66), `--timeline-h` (92, 84). The tight grid applies at 1500 px wide or less, or 900 px high or less, as on the twin. Give the totals card `width: var(--col)`.
- **Words.** `STATE_WORD` is the one set: Clear, Building, Spilling, Blocked, Uncertain. `public/model.js` still says "Link lost" for uncertain; drop that map and use this one.
- **A number that is not known** is `DASH`. Durations are `mmss(seconds)`, so no unit word is needed.

## The state mark: what the twin really draws

The brief asks for "the thin ring with its centre glyph". On the twin that ring is the marker pill and nothing else. Everywhere else (rail badges, card headers, timeline pins) the twin draws its small solid shape: ticked circle, triangle, diamond, barred octagon, hatched circle (`src/ui/widgets/glyphs.tsx`). Those five shapes are the twin's own, so they are the shared mark; a page must not draw a state shape of its own. `stateMark` gives both forms.

```js
stateMark('blocked')                          // 16 px shape, an image named "Blocked"
stateMark('spilling', 14, { word: true })     // shape and word, as in a card header: <span class="of-state is-spilling">
stateMark('building', 52, { ring: true })     // the marker's ring in the state colour, shape in the middle
stateMark('clear', 12, { decorative: true })  // aria-hidden, where the word is already beside it
stateMark('active', 12)  stateMark('idle', 12)   // the two timeline pin shapes (action taken, note); unnamed, label them yourself
```

## marker(options)

One pill for every place on every page: a ring that fills with the count and carries the place's icon or letter, the count over its limit, the state shape and word.

```js
const tills = marker({ count: 5, limit: 5, state: 'spilling', label: 'Tills', icon: 'credit-card' })
world.pin(tills, /* the place, as the world contract says */)
tills.update({ count: 3, state: 'building' })          // any option again; the count ticks to its new value

marker({ count: 0.6, limit: 3, unit: 'm', digits: 1, state: 'blocked', label: 'Walkway width', icon: 'footprints' })
marker({ count: 83, limit: 120, state: 'building', label: 'Entrance', icon: 'door-open', forecast: 110 })   // dashed blue arc and tick
marker({ ...place, compact: true })                    // 390 px: 32 px ring, count over limit, word kept
marker({ ...place, compact: true, word: false })       // the twin's pill for two stores side by side
marker({ ...place, onSelect: (m) => focusPlace(m) })   // a <button>; m is the current options
laneModel.places(9).map((place) => marker(place))      // Tills 5 /5 Spilling, Walkway 3 /3 Blocked, Entrance 1 /3 Blocked
```

| Option | Meaning |
|---|---|
| `count`, `limit`, `unit`, `digits` | The reading. `unit` follows the limit ("/3 m"). `digits: 1` for a measure. |
| `state` | One of `STATES`. `uncertain` draws the hatched ring, a dash for the count and a dashed edge, whatever `count` is. |
| `label` | The place, for the accessible name: "Tills: 5 of 5, Spilling". |
| `icon` or `letter` | Middle of the ring: an `ICON_NAMES` name, or one letter. |
| `compact`, `word` | See above. |
| `forecast` | A predicted count. |
| `alert` | The place the open alert is about: red edge and tint. |
| `dim`, `hide` | Faded with the word dropped; not shown. |
| `onSelect` | Makes the pill a button. |

For the world builder: the element is `div.of-marker` (or `button.of-marker`), `width: max-content`, no position of its own. It exposes the state colour as the custom property `--state` (read it for the leader's end). Set `data-travel="1"` on it during a camera glide and remove it at rest: it fades out fast and back gently, as the twin's markers do. The other attributes (`data-compact`, `data-word`, `data-blind`, `data-alert`, `data-dim`, `data-hide`, `data-pulse`) are written by the marker; do not set them.

## clock(elapsedS, totalS)

The scenario clock of the brand card, `m:ss / m:ss`.

```js
const time = clock(95, 180)                                    // 1:35 / 3:00
const rule = document.createElement('span'); rule.className = 'of-divider'
document.querySelector('.of-brand').append(rule, time)         // after the Simulation pill
time.update(elapsedSeconds)                                    // every frame is fine: it writes only when the text changes
```

At 600 px or less the clock moves to the brand card's second line, beside the page name.

## playBar(options)

The bottom left card: play or pause, speed chips where there is more than one speed, reset, and the track.

```js
const record = laneModel.track(6, 1)                 // three minutes, people waiting at each second
const decision = laneModel.forecast(6)
const bar = playBar({
  label: 'Rush timeline', duration: 180, time: 120, unit: 'm:ss', stepped: true,
  series: record.series.slice(0, 121),                                   // the record: solid up to the playhead
  forecast: [decision.one.series.map((v, i) => [120 + i, v]),            // one line or several: always grey dashes
             decision.two.series.map((v, i) => [120 + i, v])],
  bands: [[85, 120]],                                                    // blocked spans, in seconds
  events: [{ t: 85, kind: 'blocked', label: 'Walkway blocked' }, { t: 120, kind: 'active', label: 'Lane 2 opened' }],
  speeds: [1, 2, 4], speed: 1,
  onPlay: (playing) => {}, onSeek: (t) => {}, onSpeed: (v) => {}, onReset: () => {},
})
bar.update({ time: t })                              // from your own clock, every frame
bar.update({ playing: false })                       // when your clock reaches the end
```

- The bar owns no clock. It keeps `playing`, `speed` and `time` for display, reports presses through the callbacks, and you move it with `update({ time })`. See `clockFor()` in `public/shell-demo/demo.js` for a 20-line clock.
- `series` is values one per second, or `[t, value]` pairs. `unit` is `'s'`, `'min'` or `'m:ss'`; the last axis label carries the unit word for `'s'` and `'min'`. `ticks: [0, 60, 120, 180]` overrides the default (four steps at most). `max` fixes the top of the scale. `stepped: true` draws counts as steps. `keyStep` is the arrow-key step in seconds (default duration / 60).
- `events[].kind` is a state, `'active'` (an action, blue) or `'idle'` (a note). Pins closer than their own width drop a row.
- Speed chips appear only with more than one speed; reset only with `onReset`. `playLabel` names the play button ("Play the rush").
- The axis label under the playhead fades out until the playhead has moved on, so the knob never sits on a number.
- The track is a slider: arrows, Page Up and Down, Home, End. At 600 px or less the track drops under the transport when it would be narrower than 180 px.

## totals(cells, options)

The bottom right card, the height of the play bar. Order on every page: Blocked, Wait, then one figure of the page's own.

```js
const sum = totals([
  { id: 'blocked', icon: 'footprints', label: 'Blocked', value: '0:35', info: 'Walkway blocked so far, min:sec', mark: 'sim' },
  { id: 'wait', icon: 'hourglass', label: 'Wait', value: '0:24', info: 'Average checkout wait, min:sec', mark: 'sim' },
  { id: 'lanes', icon: 'credit-card', label: 'Lanes', value: 1, unit: '/2', info: 'Lanes open', mark: 'sim' },
], { label: 'Totals' })
sum.update({ blocked: '1:15', lanes: { value: 2, unit: '/2' } })   // by id
sum.update(null, { stale: true })                                  // greyed, dashed, stamped "Last known"
```

`info` is the tooltip on the cell. `mark` is `'sim'` or `'measured'`, the provenance dot after the label. At the tight grid the leading icons are hidden, as the twin hides them ("the narrow column fits the three names or their icons, not both").

## rail(options)

The left rail: places with their state badge, then, under a divider, the view and layer switches.

```js
const nav = rail({
  label: 'Places',
  places: [
    { id: 'checkout', icon: 'credit-card', label: 'Tills', state: 'spilling' },
    { id: 'passage', icon: 'footprints', label: 'Walkway', state: 'blocked' },
    { id: 'entrance', icon: 'door-open', label: 'Entrance', state: 'blocked', tip: 'Entrance doors' },
  ],
  tools: [
    { id: 'plan', icon: 'map', label: 'Plan', pressed: false },      // a switch (aria-pressed)
    { id: 'layers', icon: 'layers', label: 'Layers', pressed: true },
    { id: 'zoom', icon: 'zoom-in', label: 'Zoom' },                  // no pressed: a plain action
  ],
  selected: null,
  onSelect: (id) => { /* id, or null when the selected place is pressed again */ },
  onTool: (id, pressed) => {},
})
nav.update({ states: { checkout: 'clear' }, selected: 'checkout', tools: { plan: true } })
```

`laneModel.places(waiting)` returns `id`, `icon`, `label` and `state` in this shape. At 600 px or less the rail is 52 px wide and its words are hidden from sight (still read out).

## stepper(options)

One live number with a button either side, as on the twin's checkout card.

```js
stepper({ label: 'Alert at', icon: 'bell-ring', value: 2, min: 1, max: 8, unit: 'people', tip: 'People in the walkway before an alert', onChange: (v) => {} })
stepper({ label: 'Arrivals', icon: 'users', value: laneModel.DEFAULT_ARRIVALS, values: laneModel.ARRIVAL_CHOICES, unit: 'next minute', inline: true, onChange: (v) => list.update({ options: laneOptions(v) }) })
```

As the twin has it, the stepper is the footer of a padded card (it bleeds to the card's edges under a rule). `inline: true` drops the bleed and the rule for use anywhere else. `values` steps through a fixed list in place of `min`, `max` and `step`. `update({ value })`.

## optionList(options) and optionRow(options)

The option comparison of the twin's decision card: a heading over the figures, then one row per option with a bar drawn to scale, a tick where the baseline ends, the saving, and "Recommended" inside the row.

```js
const laneOptions = (arrivals) => {
  const f = laneModel.forecast(arrivals)
  return [
    { id: 'two', icon: 'square-plus', name: 'Open lane 2', value: f.two.passageSeconds, recommended: f.saves.passageSeconds > 0, note: f.saves.passageSeconds > 0 ? null : 'Line stays' },
    { id: 'one', icon: 'circle-slash', name: 'Keep one lane', value: f.one.passageSeconds, baseline: true },
  ]
}
const list = optionList({ label: 'Lanes for the next minute', head: 'Walkway blocked', unit: 'min:sec', scale: 60, options: laneOptions(6), selected: 'two', onSelect: (id) => {} })
list.update({ options: laneOptions(12) })        // rows rewritten in place
```

- `value` is a number. The list prints it (`m:ss` by default) and works out each bar and the saving against the option marked `baseline` ("saves 0:20", "adds 0:10").
- `scale` is the value the full track stands for (default: a little past the largest value). Use the same scale wherever the same decision is shown.
- `count: true` is for people or things: the figure prints whole and the saving as "3 fewer". `format` overrides the printing.
- An option takes `recommended`, `disabled` with `reason` ("No cashier", printed in place of the figure), and `note` (words in place of the saving).
- `lead` is an element for the start of the heading row (the twin puts its "Confident" pill there).
- The list is a radio group of buttons. On the twin it sits in a card under a rule; in a card of your own with nothing above it, add `.your-card .of-opts { padding-top: 0; border-top: 0; }`.

`optionRow` is one row on its own, for a page that computes its own bar: `optionRow({ id: 'two', icon: 'square-plus', name: 'Open lane 2', value: '0:40', share: 0.67, ref: 1, saved: ['saves', '0:20'], recommended: true, selected: true, onSelect: (id) => {} })`. `share` and `ref` are fractions of the track.

## icon(name, size = 18)

The Lucide shapes the twin uses, as an `svg.of-ico` with `aria-hidden`. `ICON_NAMES` (45): play, pause, rotate-ccw, minus, plus, check, x, info, chevron-left, chevron-right, download, footprints, hourglass, shopping-bag, users, timer, door-open, tag, shirt, credit-card, store, landmark, camera, smartphone, monitor, chart-column, box, map, layers, zoom-in, maximize, eye, scan-line, route, user-round, square-plus, circle-slash, send, bell-ring, trending-up, signpost, radio-tower, columns-2, code, database. Need another: ask the lead; it is read from the twin's own `lucide-react`.

## laneModel

The one lane decision model, for the concourse and the console. A single waiting line feeds the staffed tills; people join through the minute and each open lane calls one person every 10 seconds. The story starts with 3 waiting; a calm minute (6 arrive, one lane) ends with 3 waiting and nothing blocked; the rush minute (12 arrive, one lane) ends with 9 waiting, the walkway blocked for 0:35, 6 served. Then the decision: one lane or two for the next minute.

The numbers are the ones `public/model.js` and `public/flow.js` held: `laneModel: 12257 comparisons against model.js and flow.js at HEAD, all equal` (every minute from 0 to 16 waiting with 0 to 20 arrivals and one to three lanes, and every second of the three-minute tracks for 3, 6, 8 and 12 arrivals with one and two lanes, people included). Default arrivals: `laneModel.DEFAULT_ARRIVALS` is 6. Choices: `laneModel.ARRIVAL_CHOICES` is `[3, 6, 12]`.

### The minute after the rush, `laneModel.forecast(arrivals)`

| Arrivals | Lanes | Waiting after | Walkway blocked | Entrance reached | Served | Floor after | Two lanes save |
|---|---|---|---|---|---|---|---|
| 3 | 1 | 6 | 1:00 | 0:10 | 6 | blocked | |
| 3 | 2 | 0 | 0:30 | 0:10 | 12 | clear | 0:30, 6 fewer waiting |
| **6** | 1 | 9 | 1:00 | 1:00 | 6 | blocked | |
| **6** | 2 | 3 | 0:40 | 0:10 | 12 | clear | 0:20, 6 fewer waiting |
| 12 | 1 | 15 | 1:00 | 1:00 | 6 | blocked | |
| 12 | 2 | 9 | 1:00 | 1:00 | 12 | blocked | 0:00, 6 fewer waiting |

Both pages must show these figures for the same choice. At 12 arrivals the second lane saves no blocked time: do not print "Recommended" on it for that reason alone (the example above prints "Line stays").

Other fixed readings to check a screen against:

- At the spill (9 waiting): Tills 5 /5 Spilling, Walkway 3 /3 Blocked, Entrance 1 /3 Blocked.
- The whole track with 6 arrivals: at 2:00 (the decision) 9 waiting, blocked 0:35 in total, 12 served. At 3:00 with two lanes: 3 waiting, blocked 1:15 in total, 24 served. At 3:00 with one lane: 9 waiting, blocked 1:35 in total, 18 served. 27 people stand in the line over the three minutes.
- "Blocked" in the totals is a running total over the scenario. It keeps growing during the response minute until the line is back inside its zone (0:40 more with two lanes); label it as a total.

### Functions

```js
laneModel.forecast(6)
// { arrivals: 6, start: 9,
//   one: { waiting: 9, arrivals: 6, served: 6, lanes: 1, passageSeconds: 60, entranceSeconds: 60, state: 'blocked', series: [9, ... 61 values] },
//   two: { waiting: 3, arrivals: 6, served: 12, lanes: 2, passageSeconds: 40, entranceSeconds: 10, state: 'clear', series: [...] },
//   saves: { passageSeconds: 20, waiting: 6 } }

laneModel.story()                 // { calm, rush }: the two minutes before the decision, each a simulateMinute() result
laneModel.places(9)               // [{ id: 'checkout', label: 'Tills', icon: 'credit-card', count: 5, limit: 5, state: 'spilling' }, passage, entrance]
laneModel.places(9, false)        // the same with state 'uncertain' (link lost)

const record = laneModel.track(6, 2)     // the three minutes as one record: calm, rush, response
record.series                            // people waiting at each second, 0 to 180
record.people                            // [{ id, joinS, calledS, till, ahead }]: joinS -1 is waiting at the start, calledS Infinity is still waiting
laneModel.readAt(record, 137)            // { second, chapter, waiting, lanes, state, places, passageSeconds, entranceSeconds, blockedTotalS, served }

laneModel.simulateMinute(startWaiting, arrivals, lanes)   // what model.js exported: { waiting, arrivals, served, lanes, passageSeconds, entranceSeconds }
laneModel.runMinute(startWaiting, arrivals, lanes)        // the same with steps[]: { waiting, joined, called, passageSeconds, entranceSeconds } per second
laneModel.floorState(waiting)                             // 'clear' | 'building' | 'blocked' for the floor as a whole
laneModel.zoneReadings(waiting)                           // { checkout, passage, entrance }: { count, capacity, state }
```

Constants: `QUEUE_ZONE` 5, `PASSAGE_ZONE` 3, `START_WAITING` 3, `CALM_ARRIVALS` 6, `RUSH_ARRIVALS` 12, `CALL_EVERY_S` 10, `MINUTE_S` 60.

### Switching over (concourse and console builders)

The old files are yours; I have not edited them. In the same pass that mounts the parts:

| Old | New |
|---|---|
| `import { simulateMinute, QUEUE_ZONE, PASSAGE_ZONE, floorState, zoneReadings } from './model.js'` | `import { laneModel } from './omniflow-ui.js'`, then `laneModel.simulateMinute` and the rest, same arguments and results |
| `STATE_WORD` from `model.js` | `STATE_WORD` from `omniflow-ui.js` (uncertain reads "Uncertain") |
| `runMinute`, `simulateMinute` in `flow.js` | `laneModel.runMinute`, `laneModel.simulateMinute` |
| `buildTrack(demand, lanes)` in `flow.js` | `laneModel.track(arrivals, lanes)`. People fields: `a` is `joinS`, `s` is `calledS`, `target` is `ahead`, `till` is `till`. `tone` and `tall` were drawing choices; the world's figures replace them. |
| `readAt(track, t)` in `flow.js` | `laneModel.readAt(record, t)`. `inQueue`, `inPassage`, `atEntrance` are `places[0].count`, `places[1].count`, `places[2].count`; `blockedTotalS` and `served` are new, for the totals. |
| the page's own glyphs, pills, play bar, totals | the parts above; delete the old code and its CSS |

Then `public/model.js` can go, and the model half of `flow.js`.

## Where the parts differ from the twin, on purpose

1. **Marker word colours.** Clear and blocked use the twin's tints (82 % and 90 % of the state colour over ink: 4.55 and 5.03 to 1 on white). Building and spilling are one step deeper than the twin's 62 % and 80 % (which measure 4.32 and 4.33 to 1): 60 % and 77 %, the least that reads at 4.5 to 1 (4.53 and 4.57).
2. **The unit on the axis.** The last axis label carries its unit ("30 min"); the twin prints bare numbers. The vocabulary asks for the axis with its unit.
3. **Compact marker keeps its word**, stacked under the count, because a marker must keep count, limit and state at 390 px. `word: false` gives the twin's exact pill.
4. **No Manual or Autopilot switch** in the play bar: that is the twin's own control.
5. **Phone layouts** (600 px or less) are new: the twin has none.

Nothing wave 1 pages already use in `omniflow.css` was changed; the parts are one appended block.

## Checks

Run from `E:/Ai/ainxt-research/omniflow` with the preview on port 5332 (`sh .tmp/scratch/sites/parts/run.sh node .tmp/scratch/sites/parts/<script>`):

- `check-model.mjs`: `laneModel: 12257 comparisons against model.js and flow.js at HEAD, all equal`
- `check-parts.mjs`, content security policy: a page served with the trial's policy as a header and as its meta tag (`default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'`) mounts every part, calls every `update()`, then plays, drags, steps and selects: `csp: 76 parts mounted, updated and used; seeks reported 12; violations 0; console errors 0; <style> elements 0`
- `check-parts.mjs`, keyboard: `keyboard 1440: 46 of 46 enabled part controls reached by Tab (2 disabled, skipped as they should be); without a focus ring 0; without a name 0`, the same at 390; slider `start 120 (2:00), ArrowLeft 117 (1:57), ArrowRight 120 (2:00), PageDown 90 (1:30), Home 0 (0:00), End 180 (3:00)`
- `shoot-demo.mjs`: `demo 1440: scroll 1440x5443 errors=0`, `demo 390: scroll 390x10277 errors=0`, `demo 1920: scroll 1920x5648 errors=0`
- `node scripts/check-shell.mjs` in the sites worktree: `omniflow-ui.js` and `omniflow.css` identical in three places.

Screenshots: `cook/sites/s02-kit/demo-{1440,390,1920}*.png` (whole page and one per part), `cmp-*.png` (each part at 1920 beside its crop of the round 4 stills), `parts-under-trial-policy.png`. The twin crops the demo shows are `omniflow-sites/public/shell-demo/twin-*.png`, cut from `cook/stills/r04/`.

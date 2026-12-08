# The OmniFlow shell: contract for page builders

Read this, then open `E:/Ai/ainxt-research/omniflow-sites/public/shell-demo.html` (preview: `http://127.0.0.1:<port>/shell-demo.html`). The demo shows every component, and its source is the place to copy markup from.

## Files

| File | Sites repo | Trial | Twin repo |
|---|---|---|---|
| `omniflow.css` | `public/` | `live/site/` | `public/shell/` |
| `omniflow-switch.js` | same | same | same |
| `favicon.svg` | same | same | same |
| `plus-jakarta-sans-latin-wght-normal.woff2` | same | same | same |

The four files are the same bytes in all three places. Never edit a copy. To change the shell, tell the lead; the edit goes in `public/` and `node scripts/check-shell.mjs --write` copies and compares.

## What is already on your page

The head links and the top bar are in place on all five pages. Leave them as they are; everything else in the page is yours.

```html
<meta name="theme-color" content="#F4F5F7">
<title>Console | OmniFlow</title>
<link rel="icon" type="image/svg+xml" href="./favicon.svg">
<link rel="stylesheet" href="./omniflow.css">        <!-- first; your own stylesheet after it -->
<script type="module" src="./omniflow-switch.js"></script>
```

The analysis page uses `../shell/` in place of `./`.

```html
<header class="of-topbar">
  <div class="of-brand of-card">
    <svg class="of-brand__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="10" fill="#2F5BEA"/><g transform="rotate(-76 16 16)" fill="none" stroke="#FFFFFF" stroke-width="3.6"><circle cx="16" cy="16" r="8.5" stroke-dasharray="8.2 2.48" opacity="0.42"/><circle cx="16" cy="16" r="8.5" stroke-dasharray="8.2 2.48 8.2 2.48 8.2 2.48 8.2 100"/></g></svg>
    <span class="of-brand__name">OmniFlow</span>
    <span class="of-divider"></span>
    <span class="of-brand__page">Console</span>
    <span class="of-pill of-pill--sim"><svg class="of-simmark" viewBox="0 0 10 10" aria-hidden="true" focusable="false"><circle cx="5" cy="5" r="3.6"/></svg>Simulation</span>
  </div>
  <omniflow-switch current="console"></omniflow-switch>
</header>
```

- Page name and pill per page: Concourse, Simulation. Console, Simulation. Camera evidence, Measured. Checkout analysis, Simulation. Mobile trial, Measured.
- The bar sits on the outer margin (`--m`) and is `--bar` high. Full-bleed scene: add `of-topbar--float` and the bar is fixed over the scene, with only its cards taking the pointer.
- If you remove your page's own `h1`, make the page name the heading: `<h1 class="of-brand__page">`.
- One extra link may sit in the bar, as a chip, inside `<div class="of-topbar__end">` before the switcher (see the evidence and analysis pages). Its label hides under 760 px, so give it an `aria-label` that contains the label. One chip is the limit at 390 px; further source and dataset links go in your page as `of-iconbtn of-iconbtn--label`.
- No other navigation in a header or a footer. The switcher is the navigation. Old footer links to other OmniFlow pages are yours to remove.

## The switcher

`<omniflow-switch current="concourse|twin|console|evidence|analysis|trial">`. No other attribute, no slot, no event to handle. It is a square of `--bar` (48 px, 44 px on the tight grid) that opens six tiles; on a screen up to 600 px wide they rise as a bottom sheet. Enter, Space or Arrow Down opens; arrows, Home and End move; Escape closes and returns focus to the button. The tiles link to the production URLs, so a click in a local preview leaves the preview. Its styles are inside its shadow root as a constructed stylesheet: it needs `script-src 'self'` and nothing else.

## Tokens (custom properties on `:root`)

| Use | Token |
|---|---|
| Page, card, hairline | `--paper` `#F4F5F7`, `--card` `#FFFFFF`, `--line` `#DDE1E6` |
| Text | `--ink` `#14171C`, `--ink-soft` `#5B6472`, `--ink-faint` `#9AA2AE` (faint fails 4.5 to 1: decoration and the second half of a number pair only) |
| Action, the only one | `--system` `#2F5BEA`, `--system-soft` `#E8EDFD` |
| State fills and strokes | `--clear` `#1E9E6A`, `--building` `#F2A900`, `--spilling` `#F26A1B`, `--blocked` `#E5352B`, `--uncertain` `#8A93A0` |
| State words (4.5 to 1) | `--clear-ink`, `--building-ink`, `--spilling-ink`, `--blocked-ink`, `--uncertain-ink` |
| Scene and festive | `--model` `#FBFBFC`, `--floor` `#E9EBEE`, `--gold` `#D9A441` |
| Shape | `--r-card` 16 px, `--r-chip` 10 px, `--shadow-card`, `--shadow-lift`, `--hatch` |
| Grid | `--m` 24 px outer margin, `--gap` 12 px between cards, `--pad` 16 px inside, `--bar` 48 px. At 1500 px wide or 900 px high and below they become 16, 10, 14 and 44, exactly as in the twin |
| Type and motion | `--font`, `--ease-out`, `--ease-in-out` |

The names `--paper`, `--ink` and `--line` belong to the shell. Delete any definition of them in your own CSS (`landing.css` still has one), or your page keeps its old colours. `body` already gets paper, ink, the font, 15 px at weight 500 and tabular numerals at zero specificity, so any rule of yours wins.

## Classes

| Class | What it is |
|---|---|
| `of-card`, `of-card--pad` | white card, hairline, 16 px radius, soft shadow; `--pad` adds the inside padding |
| `of-btn` with `of-btn--primary`, `--secondary`, `--text`, `--lg`, `--block` | pill buttons, 40 px high (48 for `--lg`); works on `button` and `a` |
| `of-iconbtn`, `of-iconbtn--label` | 36 px round icon button; with `--label` the icon has a 12 px label beside it. `aria-pressed` or `aria-expanded` true turns it soft blue |
| `of-chip` (with `of-card`) | a `--bar` high card for one link in the top bar |
| `of-pill` with `of-pill--sim`, `--measured`, `--system`, `--ink`, `--line`, `--uncertain`, `--state` | 24 px pills. Dashed ring means simulated, solid ink means measured |
| `of-simmark`, `of-measuredmark` | the 10 px marks: `<svg class="of-simmark" viewBox="0 0 10 10"><circle cx="5" cy="5" r="3.6"/></svg>`. In a pill give it `aria-hidden="true"`; after a tile label give it `role="img" aria-label="simulated"` (or `measured`) |
| `of-label`, `of-body`, `of-title`, `of-num`, `of-strong`, `of-soft`, `of-faint`, `of-pred` | 12 px at 600, 15 px at 500, 17 px at 700, numerals at 700 with tight tracking (you set the size, 28 to 64 px), and a dashed underline for a predicted figure |
| `of-tiles`, `of-tile`, `of-tile__label`, `of-tile__num`, `of-tile__unit` | number tiles: label with icon and mark over a 34 px numeral. Use `dl`, `div`, `dt`, `dd` |
| `is-clear`, `is-building`, `is-spilling`, `is-blocked`, `is-uncertain` | set `--state` and `--state-ink` on the element. Draw with `var(--state)`, write with `var(--state-ink)` |
| `of-state`, `of-glyph` | a state shape and its word, 12 px at 600. The five shapes are in the demo under "Crowd state"; state is never colour alone |
| `of-ico`, `of-ico--sm`, `of-ico--lg` | Lucide icon, inline: `<svg class="of-ico" viewBox="0 0 24 24" aria-hidden="true"> paths </svg>`. 18, 14 and 20 px. The class sets the stroke; do not set stroke attributes |
| `of-seg` | segmented control: `role="radiogroup"` holding buttons with `role="radio"` and `aria-checked` |
| `of-pop` (with `of-card`) | the info sheet for an explanation that left the page. Native popover, no script: `<button class="of-iconbtn" popovertarget="x" aria-label="...">` and `<div id="x" popover class="of-pop of-card">`. Centred card, bottom sheet on a phone |
| `data-tip="..."` | tooltip on an icon-only control, CSS only, adds no page words. `data-tip-pos="above"` or `"end"` |
| `of-divider`, `of-rule`, `of-in` | 1 px vertical divider, 1 px rule that bleeds to the card edge, 340 ms entrance |

## Rules that will bite

- Icon stroke is 1.75, the twin's value. The wave brief says 2; the twin is the master and `of-ico` sets it for you.
- Lucide paths come from `E:/Ai/ainxt-research/omniflow/node_modules/lucide-react/dist/esm/icons/<name>.mjs`. The six page icons are landmark, store, monitor, camera, chart-column, smartphone.
- `[hidden]` is forced to `display: none` by the shell.
- Concourse builder: `scene-tools.js` line 5 finds the bar as `header.topbar` to make it inert in the expanded view, so the header carries both classes and `index.html` has a one-line transitional `<style>` in its head. Change that selector to `header.of-topbar`, then drop the `topbar` class and that `<style>`.
- Trial builder: the policy is now `style-src 'self' 'unsafe-inline'`. Once your own styles move to a file, drop `'unsafe-inline'`; the shell does not need it. Write no `style=""` attribute. `font-src` and `img-src` already fall under `'self'`.
- Analysis builder: the "Results" chip replaced the old navigation row; the `noscript` line still says "the results JSON above".
- The store twin itself should load only `omniflow-switch.js`. `omniflow.css` carries page-level base rules that the twin's own stylesheet already covers.

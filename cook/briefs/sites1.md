# Sites wave 1: one OmniFlow across six pages, from the lead, 2026-12-08 21:00

The user's words: "make all sync with each other", "improve" the landing, the console and the mobile trial, "focusing on the ui/ 3d interactive ... for user experience instead of too many readeable text", bar 9.9 out of 10.

Six public pages tell one product story and today look like three different products.

| Key | Page | Live URL | Source |
|---|---|---|---|
| concourse | Raya concourse, the front door (3D concourse, 66 words) | https://omniflow-camera-benchmark.pages.dev/ | sites repo `public/index.html`, `landing.*`, `world.js`, `plan.js`, `incident.js`, `scene-tools.*`, `shoppers.js`, `model.js`, `controls.css` |
| twin | 3D store twin, the product | https://omniflow.m-naim.workers.dev/ | twin repo `src/**` (not in this wave) |
| console | Supervisor console (321 words) | https://omniflow-camera-benchmark.pages.dev/console | sites repo `public/console.html`, `flow.js` |
| evidence | Camera evidence (271 words) | https://omniflow-camera-benchmark.pages.dev/benchmark | sites repo `public/benchmark.html` and its data files |
| analysis | Checkout analysis (197 words) | https://omniflow.m-naim.workers.dev/analysis/ | twin repo `public/analysis/**` |
| trial | Mobile trial (111 words, more after a session starts) | https://omniflow-live-uplink.m-naim.workers.dev/ | sites repo `live/site/**` |

Repos: sites repo worktree `E:/Ai/ainxt-research/omniflow-sites` (branch `feat/one-omniflow`), twin repo `E:/Ai/ainxt-research/omniflow` (branch `master`). Screenshots of every page as it is today: `E:/Ai/ainxt-research/omniflow/.tmp/scratch/sites-before/`. Look at them at full size first.

## The decision: the twin's design system is the master

The twin is the product and has been through three scored rounds. Every other page moves onto its system. Read `E:/Ai/ainxt-research/omniflow/docs/ART_DIRECTION.md`, `src/theme/tokens.ts`, `src/ui/styles/base.css` and `chrome.css`, and look at `cook/stills/r03/S01.png` to `S08.png`.

- Colour: paper `#F4F5F7`, ink `#14171C`, soft ink `#5B6472`, faint ink `#9AA2AE`, system blue `#2F5BEA` with soft `#E8EDFD`; status colours and the rest from `tokens.ts`. Blue is the only action colour. Green, amber and red are states only (clear, building, blocked) and mean the same thing on every page. No beige, no cream, no gradients as decoration.
- Type: Plus Jakarta Sans Variable only, self-hosted (the woff2 is in the twin repo under `node_modules/@fontsource-variable/plus-jakarta-sans/files/`; SIL Open Font Licence). Three working sizes as in `base.css`. Tabular numerals. No serif display type, no monospace, no uppercase labels, no eyebrow line above a heading.
- Surfaces: white cards on paper with the twin's radius and shadow, 24 px outer margin, 12 px between cards, 16 px inside. The twin's buttons, pills and icon buttons.
- Icons: the Lucide set the twin uses, as inline SVG (stroke 2, round caps). No emoji, no arrows typed as characters.
- Provenance pills, one grammar everywhere: a dashed ring pill "Simulation" for simulated values (as in the twin), a solid pill "Measured" for values from recorded footage or a real network run. Every number on every page sits under one of the two.
- Words are labels and numbers. Explanations move behind an info button or go. A page's visible word count at first load is a hard limit: concourse 60, console 110, evidence 110, analysis 110, trial 70 (each later state of the trial 90).
- The slop list is banned: eyebrow labels, monospace uppercase text, serif fonts for effect, purple gradients, beige, 01/02/03 counters, glowing orbs, decorative particles, em dashes.

## The shared shell (owner: the shell builder)

1. `omniflow.css`: tokens as custom properties on `:root`, the font face, and the components (`.of-card`, `.of-btn`, `.of-btn--primary`, `.of-btn--text`, `.of-iconbtn`, `.of-pill`, `.of-pill--sim`, `.of-pill--measured`, `.of-label`, `.of-num`, `.of-topbar`, `.of-brand`, state colours as `.is-clear`, `.is-building`, `.is-blocked`). Values copied from the twin, not reinvented.
2. `omniflow-switch.js`: one custom element, `<omniflow-switch current="concourse|twin|console|evidence|analysis|trial">`, with its styles inside its shadow root. A 48 px button (grid icon) that opens a popover of six tiles, icon over label, the current page marked, in this order and with these labels: Concourse, Store twin, Console, Camera evidence, Checkout analysis, Mobile trial. Absolute URLs from the table above. Keyboard: Enter or Space opens, arrow keys move, Escape closes, focus returns to the button. On a phone it opens as a bottom sheet. It must work inside the twin's React app and under the trial page's content security policy (no network font, no remote script, no inline script).
3. `favicon.svg`: the twin's mark (`E:/Ai/ainxt-research/omniflow/public/favicon.svg`), and the same mark beside the word OmniFlow in every top bar.
4. Byte-identical copies of the three files in `public/`, in `live/site/` and in `E:/Ai/ainxt-research/omniflow/public/shell/`, plus `scripts/check-shell.mjs` in the sites repo that prints the SHA-256 of each copy and exits 1 when they differ. The copy in the twin repo is for the analysis page now and the twin's top bar later (the lead wires the twin).
5. A top bar every page uses: mark, OmniFlow, the page's name, its provenance pill, and the switcher at the right. No other navigation links in headers or footers; the switcher is the navigation. Source code and dataset links stay, as icon buttons with a label.

## Page owners

| Builder | Owns | What must be true afterwards |
|---|---|---|
| shell | the shared files above, `scripts/check-shell.mjs`, and a first pass putting the top bar on all five pages | one look at any two pages side by side says same product |
| concourse | `public/index.html`, `landing.css`, `landing.js`, `scene-tools.*`, `controls.css`, `incident.js`, `plan.js`, `world.js`, `shoppers.js`, `model.js`, `scripts/check-landing.cjs` | the 3D concourse fills the viewport like the twin's store does, with floating cards on the twin's grid (brand card top left, switcher top right, the decision card, readings at the bottom); the scene keeps its scenery colours but its state colours, floor hatch, pills and call-outs use the twin's grammar; the primary action leads into the store twin after the lane decision; every existing interaction still works (replay, open lane 2, keep one lane, plan view, close-up, theatre, shift card, scenario controls, the no-WebGL fallback) |
| console | `public/console.html`, `flow.js` | the floor plan is the page: large, live, clickable, with the queue drawn as people, the spill hatched, the lane decision on the plan; the 5G link and the shift log are compact cards; the two prose blocks at the bottom are gone or behind an info button; all existing behaviour kept (observe, replay, arrivals slider, confirm and open lane 2, interrupt uplink, queue assumptions, compare one lane or two) |
| evidence | `public/benchmark.html` (data files unchanged) | the annotated camera frame is the hero with switchable layers (people, zones, tracks) drawn from the CSV data on a canvas or SVG over the image, the tracker count against the reviewed count as a chart over the clip, the headline numbers as tiles under a Measured pill, the miss in frame 100 shown on the picture, downloads as one row of icon buttons, methods behind an info button; every number still comes from `results.json` and the CSV files at load time |
| analysis | `E:/Ai/ainxt-research/omniflow/public/analysis/**` (`results.json` unchanged) | same shell, same tiles and charts grammar as the evidence page, a chart for each result instead of a paragraph, sources as icon buttons |
| trial | `live/site/index.html`, `live.js` (`worker.mjs`, `wrangler.jsonc` and the API unchanged) | pairing shown as two devices with a link between them, each later state (pairing links, sender, supervisor, alert review, export) restyled and checked, readings as tiles with a Measured pill once real samples arrive; the content security policy stays as strict as it is, widened only by `style-src 'self'` if the stylesheet needs it; `node --test live/relay.test.mjs` still passes |

A file you do not own: message nobody, write what you need at the top of your progress file under "Needs from the lead" and carry on.

## Rules
- Nothing on drive C. Set `TEMP` and `TMP` to `E:/Ai/ainxt-research/omniflow/.tmp` for anything that runs node, Chrome, python or wrangler. Scratch files go in `E:/Ai/ainxt-research/omniflow/.tmp/scratch/sites/<you>/`.
- Do not commit, push or publish. Do not touch `D:/Ai/ainxt-research/omniflow-camera-benchmark`, `D:/Ai/omniflow-landing-21` or `E:/Ai/ainxt-research/omniflow-live`. In the twin repo touch only `public/analysis/**` and `public/shell/**`; five other builders are working in `src/`.
- No new dependency, no build step: these pages are plain HTML, CSS and ES modules served as files. The Three.js copy in `public/vendor/` stays as it is.
- No facts invented. A number on a page comes from the data files or the running model. Text you remove is removed, not paraphrased into new claims.
- Preview: `python -I -m http.server <port> --directory public` from the sites worktree (ports: shell 5311, concourse 5312, console 5313, evidence 5314, analysis 5315 with `--directory E:/Ai/ainxt-research/omniflow/public`); trial: `wrangler dev --port 5316` in `live/` (global wrangler, no login needed locally). Stop your server before you report.
- Screenshots: `node E:/Ai/ainxt-research/omniflow/.tmp/scratch/shoot-sites.mjs <outDir> name=url ...` (run from `E:/Ai/ainxt-research/omniflow` so Playwright resolves) takes 1440x900 and 390x844 shots, prints the visible word count, links and console errors. Zero console errors and zero failed requests is a gate. Look at your own screenshots at full size as a strict critic would before you report: alignment to the grid, nothing clipped at 390 px, nothing overlapping, focus rings visible, contrast at least 4.5 to 1 for text.
- Reduced motion respected. Every control reachable by keyboard with a visible focus ring and an accessible name.
- Keep `cook/briefs/progress-sites-<you>.md` in the twin repo up to date after each increment so a successor could continue.

## Report (your final message)
What changed for someone looking at the page, the commands you ran with their output lines (word counts, errors, tests), paths of your before and after screenshots, what is not done and why, and anything you need from the lead.

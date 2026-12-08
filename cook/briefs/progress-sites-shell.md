# Progress: sites wave 1, shell builder

Brief: `cook/briefs/sites1.md`. Contract for page builders: `cook/briefs/sites-shell-contract.md`. Status: done, 2026-12-08.

## Needs from the lead
- Wire the twin: load `/shell/omniflow-switch.js` as a module and render `<omniflow-switch current="twin">` as the last child of `.of-tr`. Checked against the existing build by adding both to the running page (`.tmp/scratch/sites/shell/twin-check.mjs`, screenshot `final/twin-switch-open-1440.png`): same top and height as the Compare and 5G chips, Space and Escape do not reach the twin's hotkeys. Do not link `omniflow.css` in the twin.
- Icon stroke: the brief says 2, the twin draws 1.75. The shell follows the twin (`of-ico` sets 1.75). Say so if 2 was intended.
- The twin repo has `core.autocrlf=true`, so I added `public/shell/.gitattributes` (`* -text`) to keep the copies byte-identical after a checkout. Vite will copy that dotfile into `dist/shell/`. Move the rule to a root `.gitattributes` if you prefer.
- `public/shell-demo.html` sits in the published folder (it has `noindex`, and its numbers are labelled "Sample values, not data"). Decide whether it ships.
- Trial top bar says Measured before any sample exists. The page only ever shows values from a real network run, so I kept it; the trial builder may prefer to show the pill once samples arrive.

## Beyond "link and header", all inside the head
- Titles are now `<Page name> | OmniFlow` on all five pages, matching the switcher labels.
- `theme-color` is paper on all five.
- Console, evidence, trial: the page's own `--paper`, `--ink`, `--line` definitions and the dead header rules are deleted, so the shell's values apply. Console and trial: `--panel` is `var(--card)` in place of cream. Evidence: body font family is `var(--font)`.
- Concourse: `landing.css` is not mine, so its tokens still win there; the top bar is immune because the shell declares its tokens on `.of-topbar` too. The header keeps the old `topbar` class beside `of-topbar` with a one-line transitional `<style>`, because `scene-tools.js` finds it as `header.topbar`.

## Not done, on purpose
- Footers still hold links to other OmniFlow pages (concourse, console, trial). Footers belong to the page builders.
- Analysis `noscript` line still says "open the results JSON above".
- Visible word counts are unchanged apart from the header (three words, four with a chip): the limits are the page builders' work.

## How to continue
- Edit the shell only in `omniflow-sites/public/`, then `node scripts/check-shell.mjs --write` from the sites worktree.
- Preview: `python -I -m http.server 5311 --bind 127.0.0.1 --directory public` (sites worktree), `--directory E:/Ai/ainxt-research/omniflow/public` on 5315 for analysis, `wrangler dev --port 5316 --ip 127.0.0.1` in `live/` for the trial. `wrangler dev` leaves a `workerd.exe` listening after it is stopped: check the port.
- Checks, all in `E:/Ai/ainxt-research/omniflow/.tmp/scratch/sites/shell/`: `shots.mjs` (bar geometry, clipping, errors at any size), `switch-check.mjs` (keyboard, phone sheet, strict policy, then each page), `demo-check.mjs` (info sheet, focus rings, tooltip), `theatre-check.mjs` (concourse expanded view), `twin-check.mjs` (inside the built twin). Screenshots: `final/`.

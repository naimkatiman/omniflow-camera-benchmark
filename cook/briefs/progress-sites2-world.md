# Progress: sites wave 2, world builder

Brief: `cook/briefs/sites2.md`, section "world". Contract: `cook/briefs/world-kit-contract.md` (first line `STATUS: READY`).

State: done. All nine steps of the order are built, run and looked at.

## Files
- twin repo: `vite.kit.config.ts`, `scripts/build-kit.mjs`, `package.json` script `build:kit`, `src/kit/**` (base, studio, text, zones, crowd, rig, pin, parts, store, world, index), `src/scene/figures/manifest.ts` (the one allowed edit: `loadFigureAssets(base?)`)
- built into `public/shell/`: `omniflow-world.js`, `figures.glb`, `figures.json`, `sky.png`, `sky.json`, `vendor/three.module.js`, `vendor/three.core.js`, `vendor/LICENSE`
- sites repo: `scripts/check-shell.mjs` (per-file source, 13 files), copies in `public/` and `live/site/`, `public/world-demo.html` + `world-demo.css` + `world-demo.js`
- proof: `cook/sites/s02-kit/01-store-overview-60.png`, `cook/sites/s02-kit/02-slab-parts-pins.png`
- checks: `.tmp/scratch/sites/world/verify.mjs` (22 behaviour checks), `shoot.mjs` (captures), `final.sh` (the whole closing run)

## Log
- read the briefs, critics, twin scene source. Edited `manifest.ts` (optional base address).
- wrote `src/kit/**`; `npm run build:kit` PASS (imports only `./vendor/three.module.js`, no React, no dynamic import); `npx tsc --noEmit` clean.
- `check-shell.mjs` extended: shell files come from sites `public/`, world files from twin `public/shell/`; `--write` PASS 13 files in 3 places.
- demo page renders store, bare slab, parts under the strict CSP with zero console errors; pins use the parts builder's `marker()`.
- twin changed under me while building (round 5): `StoreModel.tsx` gained hairlines, closed-lane barriers, frame ghosting; `FloorMarkings.tsx` lost the zone letters; the placer's sink and obstacle types changed. `src/kit/store.ts` and `src/kit/pin.ts` follow all of it.
- baked sky light: the kit ships `sky.png` + `sky.json` and applies the bake only when the manifest's triangle count and lightmap density match the geometry it was built with. A fresh bake landed at 2026-12-08T16:41:20Z (138788 triangles, 81.54 texels per metre); it matches, so `check().skyLight` is `true` in the store.
- 00:40 `figureShader.ts` gained an `aFade` attribute before `crowd.ts` wrote it (figures builder mid-edit): a kit built in that minute drew no figures. `crowd.ts` followed at 00:43; rebuilt, figures back.
- other builders' type errors seen for minutes at a time and left alone: `src/scene/build/fitting.ts` (capLine), `src/ui/devices/StaffPhone.tsx` (nowS), `src/scene/build/props.ts` (unused WALL). All clean at the last run.
- closing run (module built 2026-12-08T16:51:34Z, 289039 bytes, sha256 5dcf8a49f06b6dd6): tsc clean, `build:kit: PASS`, `check-shell: PASS, 13 files identical in 3 places`, `verify: ALL PASS` (22 checks: first frame, figures, pins clear of card and people, glide, free view, orbit, project/floorAt, resize, dispose, sleep under reduced motion, store views, sixty figures, queue layout, no-WebGL fallback), both proof captures zero errors.

## Not covered
- no real-GPU run and no frame-rate figure: every check ran on SwiftShader (software), which draws the full store at about three frames a second.
- context loss and restore are written but were not forced in a test.
- one world per page (the twin's placer and camera-motion state are module singletons).

## Needs from the lead
- After round 5 lands, and after any re-bake, run `npm run build:kit` in the twin repo and `node scripts/check-shell.mjs --write` in the sites repo, so the pages ship the final geometry, figures and sky light. The kit is the twin's source of the minute it was built. A geometry change without a re-bake turns the sky light off by itself (no stain); no page changes are needed either way.
- `sky.png` is 3.4 MB and now sits in three places. Pages where the store is small can pass `skyLight: false`.
- `world-demo.html`, `world-demo.css`, `world-demo.js` in sites `public/` are the runnable example the contract points at, not page content: keep them out of the deploy or ship them, your call.
- Nothing is committed in either repo.

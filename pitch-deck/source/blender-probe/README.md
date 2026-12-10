# blender-probe

Feasibility probe for the OmniFlow web deck: what the product store gives a plain three.js page, and a headless Blender animation route. Full findings: `E:\Ai\ainxt-research\omniflow-deck\research\three-blender.md`.

Before any command: `export TEMP='E:\Ai\ainxt-research\omniflow-deck\.tmp' TMP='E:\Ai\ainxt-research\omniflow-deck\.tmp'` (Git Bash).

| Path | What |
|---|---|
| `assets/product/` | copies from the product: `static.glb`, `static.json`, `sky.png`, `manifest.json`, `figures.glb`, `figures.json` |
| `assets/shots/S01`, `S02` | copies of the product's per-shot export: `scene.glb`, `shot.json` |
| `scripts/inspect-glb.mjs` | GLB JSON chunk parser, no dependencies |
| `scripts/compare-uv.mjs` | proves the lightmap uv set survives Blender |
| `scripts/camera-poses.mjs` | product shot cameras S01 to S08 into `out/camera-poses.json` |
| `scripts/serve.mjs`, `scripts/shoot.mjs` | throwaway static server and the 1920x1080 screenshot run (server stops itself) |
| `scripts/bl_probe.py` | prints what Blender 5.3 offers (glTF options, attribute import) |
| `scripts/build_deck.py` | Blender: assemble store, cut queue figures out, key camera and queue, export GLB, save `.blend` |
| `scripts/render_clip.py` | Blender: render frames with EEVEE or Cycles and time each one |
| `web/index.html`, `web/main.js` | the plain three.js test page (`?mode=static`, `?mode=shot`, `?mode=deck`) |
| `web/vendor/three/` | copy of three 0.187.0 `build/` and the needed `examples/jsm` folders (MIT, licence file beside it) |
| `out/` | everything generated: `web/*.png` screenshots, `deck/*.glb`, `deck/deck.blend`, `render/*`, logs |

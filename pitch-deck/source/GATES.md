# Gates: OmniFlow presentation deck

OWNS: src/**, public/**, blender/**, art/**, scripts/**, docs/**, index.html, stage.html, export/**

Scope: an interactive web presentation that updates the ten-slide OmniFlow_Festive_Retail_Submission.pptx, made with Three.js, Blender animation, EffectCraft and VectorCraft, with the source deck's story, figures and caveats intact.

- [x] G1: the deck type-checks and builds to dist
  CHECK: npm run build
  EXPECT: /built in \d/
  EVIDENCE: automatic-evidence=v1; definition-sha256=2666d2fcddf08153c599b140bfa7d01f52352191d211bd4851a6f461f7d2a313; exit=0; EXPECT=matched; output-sha256=b794d6fed42318ff0a6e2052ba31f4d7e74fa9b127919d1ca73bb3d16cffd7ae; output-bytes=1279; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G2: every headline, sub line, chip, beat, panel text, closing line and caveat of the ten slides in slides.ts is readable on screen
  CHECK: node scripts/gates/check.mjs content
  EXPECT: content verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=e1badc20310487c5d49c96da93f2a112f0bffa04d50311cedac8deb8b9f02c34; exit=0; EXPECT=matched; output-sha256=dba9abc912b164a6181b3b0efa5cc82d0b90d3ded27e8d813867c5c88d4e36bb; output-bytes=88; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G3: every caveat is on screen on every step of its slide, at body size, at 1920x1080 and 1366x768
  CHECK: node scripts/gates/check.mjs caveats
  EXPECT: caveat verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=34a2d9447a0e1ee9c26679da4b4a218cf7a7f3c53fc3f73692b3b33ceab6028b; exit=0; EXPECT=matched; output-sha256=4ae6efbfb1b02d63d0b01ddd905ed1e6544892839a236fb49bd734f60106923f; output-bytes=84; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G4: no numeral appears on any step that does not come from slides.ts (checker rejects a planted 122)
  CHECK: node scripts/gates/check.mjs numbers
  EXPECT: number verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=20f8c2a54182bfeb6a76a77d9f6640a271547e20cc68458560ee2db01f82fbe8; exit=0; EXPECT=matched; output-sha256=9624c6136c89d87dfbf9306752bea6aa5aede2925d1dd582f1d9481e734e6b45; output-bytes=100; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G5: all 34 steps render at both sizes with no overflow, clipped text, text under the size floor, console error or failed request
  CHECK: node scripts/gates/check.mjs layout
  EXPECT: layout verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=11da25921d522467f6a1daf69d9d9f69d685b0ae07fab4a79923bc607ae5549f; exit=0; EXPECT=matched; output-sha256=a47f16c565535a2c2dcf4a017f6db4a7061ceb24d73fc9674b31d8ed2df7128b; output-bytes=165; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G6: the Three.js store is drawn on slides 1 to 8, cues change the picture, and live playback holds 30 frames a second
  CHECK: node scripts/gates/check.mjs stage
  EXPECT: stage verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=b835fe71dd46e5a72ce890093a59ec51440a09e0ed6b45b0ba1f61fa62ab4408; exit=0; EXPECT=matched; output-sha256=478969a6f8393b03288cf4b5a6a67685b2df84a0fb09908f9b8753df683efe23; output-bytes=470; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G7: keyboard walk through all steps, hash and reload, presenter notes, slide 10 links and print mode behave as specified
  CHECK: node scripts/gates/check.mjs nav
  EXPECT: navigation verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=0421f4f3c115195e097565b80969dd1c29cccc4e5eda688d491eccb62ce1d8f9; exit=0; EXPECT=matched; output-sha256=c09e1cdf4fac67a34d8ed8810954be1e8547fd931aef996335f4cf5420d94e2c; output-bytes=110; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G8: every named asset is in the build and valid: SVG parts, Lottie files, alpha WebM pieces, title clip, Blender store model with all six choreography segments, honest evidence crop
  CHECK: node scripts/gates/check.mjs assets
  EXPECT: asset verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=df7858d51c72281f4ba9731bb6358c5f1b67515eef1ec6325aaec2550e9f8c02; exit=0; EXPECT=matched; output-sha256=4c4fb7af834ab9ae2cbfb5d8b353a66fd2e57f2058405a8037a0185754030eef; output-bytes=736; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G9: source files show each of the four requested tools made its part (Blender scripts and .blend, EffectCraft projects, VectorCraft scripts, a real Three.js stage)
  CHECK: node scripts/gates/check.mjs provenance
  EXPECT: provenance verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=233329efa1006c62f509f2062070427f592911ba92e4bd0615ac5b48b3d36bf2; exit=0; EXPECT=matched; output-sha256=8c20657c6269ebc0bc11b9d85c1b98e02cfb68e8a8b8a6268399c125d176766e; output-bytes=213; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G10: with WebGL off the ten slides still present with a still of the store, and reduced motion lands on end states
  CHECK: node scripts/gates/check.mjs fallback
  EXPECT: fallback verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=7faa5cf89fcad41bbd7168ee4267d3580fdf9c68b393f6836071b353dc4f383c; exit=0; EXPECT=matched; output-sha256=01b1441b4dae95271f2848e0659f42dc446cbcc4c2e6adc6145b5a2f409ce22f; output-bytes=182; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G11: the Blender title clip ends on the live stage's overview framing closely enough to cross-fade
  CHECK: node scripts/gates/check.mjs title
  EXPECT: title handoff verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=e7bbc52ce46ee344746a4746ec5fb02c786ee661eb8275ba088b8d36e07d11b3; exit=0; EXPECT=matched; output-sha256=429223a5ee6a71901181d5b05547b5f9876474df2732923885bc2a8a54733200; output-bytes=235; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G12: a handout exists for people who cannot open the live deck: ten slide PNGs and a PDF with the notes
  CHECK: node scripts/gates/check.mjs export
  EXPECT: export verification passed
  EVIDENCE: automatic-evidence=v1; definition-sha256=927adef00d3bdfec745abeaf348f284e5fbae1fe2cf15f55a993a7f777a3b0dd; exit=0; EXPECT=matched; output-sha256=00e9bd6ee28b07bcbe98f2cb1c3def46cc8d30806addb99a071c5be2e13ec67d; output-bytes=114; shell=C:\WINDOWS\system32\cmd.exe; cwd=E:\Ai\ainxt-research\omniflow-deck; path=4f154237e8ba/54 entries

- [x] G13: the lead has looked at every one of the 34 steps at 1920x1080 and found no overlap, crowding, off-identity colour or type, or generic-looking slide
  EVIDENCE: 2026-12-09 lead look at .tmp/shots/gates/NN-K-1920.png, all 34 steps. First pass found 6 defects (slide 3 "/ 120" touching the ring, slide 6 sub line over the store, slide 7 empty phone on steps 0 and 1, slide 8 pulse parked between nodes, slide 8 gauges crowded, slide 9 ghost store sliver); all fixed in layout.css, panels.css, phone.ts, gauges.ts, loop.ts, slides.ts. Second pass on the 11:58 rebuild re-viewed 02-4, 04-2, 05-2, 06-0, 06-1, 06-2, 07-0, 07-1, 07-2, 07-3, 08-2, 08-5 and 09-2: no defect left.

- [x] G14: an independent review against research/old-deck.md section 4 finds every on-slide caveat of the source deck on screen and no picture or motion that claims more than the source (no zone shown dropping under its limit as a result, zone A not emptying, no camera in a fitting room)
  EVIDENCE: 2026-12-09, three independent Opus review rounds on fresh 1920 screenshots. Round 1 (two reviewers, 34 steps): caveats pass (36 rows, 0 missing); over-claims fail on slide 5 step 2, slide 6 step 2, slide 8 step 5; fixed in slides.ts (zones C and D stay red, no calmer colour after an action). Round 2 (34 steps): those three confirmed clean, zone A still 30/24 red on slide 4, no camera inside a fitting room, every on-slide source caveat present; one over-claim left (slide 8 dashboard appearing only after "Act + verify"). Fixed: counts on from step 0 plus an on-slide "Not an after picture" label. Round 3 (slide 8, 7 images): VERDICT pass. Two round 2 should-fix items were not picture over-claims and are dispositioned, not fixed on screen: (a) slide 6 wait figures 4 min 53 sec and 4 min 59 sec are carried from the submitted deck by the owner's decision; a presenter note now states they were not re-measured and the live demo shows 5:00 (superseded 2026-12-10: by the owner's decision slide 6 now shows the live dashboard's 30-run medians, 1:04, 3:07 and 9:28, labelled "Simulated result"); (b) the slide 10 store screenshot shows the live product's own counts, kept as real evidence.

- [x] G15: every EffectCraft piece's last frame and every Blender choreography segment has been looked at and matches the content word for word and number for number
  EVIDENCE: 2026-12-09 lead look. EffectCraft: art/motion/build/verify/lastframes_paper.png, nine last frames (m01 to m09), words and numbers match slides.ts (86 / 120, forecast 121, 53 seconds, 4 min 53 sec, 4 min 59 sec, 8 staff-hours x RM12, RM96 / day). Blender: blender/work/proof/sheet-{queue_spill,queue_fold,peel_to_b,peel_to_b_close,staff_dispatch_close,staff_return_close,arrivals}.png, six segments; the queue folds inside zone D, zone A stays crowded during peel_to_b, one staff member walks to counter 3 and back. Deck uses m01, m02, m04, m08 and the title clip; m03, m05, m06, m07, m09 ship in public/motion but their panels are drawn in DOM for legibility. 2026-12-10: slide 6 no longer names m06, whose baked figures (53 seconds, 4 min 53 sec, 4 min 59 sec) are the old ones; the slide's bars are DOM text from slides.ts.

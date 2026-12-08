# Brief: OmniFlow AI festive store twin

Target: a working product for the OmniFlow pitch deck: one virtual fashion store with four zones and a shared staff pool, shown as an interactive 3D scale model that senses a festive-sale surge, forecasts it, recommends and carries out interventions, verifies the result, and compares against a same-seed baseline. Stack: Vite, React, TypeScript, react-three-fiber, zustand. Engine is plain TypeScript.
Source deck: C:\Users\thinkpad\Downloads\OmniFlow_Festive_Retail_Pitch.pptx (10 slides, five-stage journey).
References: cook/refs/R01 to R07 (Mobbin). Same quality, own style: they set the bar for layout, typography, components and density. Mobbin has no 3D digital twins, so the 3D bar is the rubric in docs/ART_DIRECTION.md.
  R01 Felt ops map | R02 Nextdoor alerts over map | R03 Navan live map with time scrubber | R04 Origin forecast and scenarios | R05 SeatGeek seat map | R06 Zillow 3D home with plan | R07 Airwallex approve (iOS)
Where the references are weak and this build must beat them: flat 2D maps, sidebars eating the canvas, states explained in sentences.
Bar (critic median, 1 to 10, references count as 8.5): layout and spacing 9.9, light 9.9, colour 9.9, typography and components and 3D surfaces 9.9, detail near and far 9.9, motion and interaction 9.9, text economy 9.9.
Calibration offset: none yet.
Rules: every mesh, texture and effect made in code, either TypeScript or Blender Python (no downloaded models or images). Blender installed on the user's instruction at 12:38; it bakes light, builds hero props and renders Cycles targets (cook/refs/T01 to T08). No sound. Fonts and icons from npm (Plus Jakarta Sans, lucide). Slop ban list applies. Must include: the five journey stages, count over capacity gauges, Simulation and Simulated link labels, anonymous figures, no camera in fitting rooms. Words on screen stay inside the per-shot budget in SHOTS.md.
Time: floor 8h. Started: 2026-12-08 12:08 MPST.
Usage: pace not readable from here; rounds sized 30 to 90 minutes.
Hardware: Intel Arc 140T integrated GPU. Realtime must hold 30 fps at 1920x1080 at peak crowd.
Deliverable: realtime web demo (npm run dev / dist build) plus approved stills in cook/stills.
Permissions: download no (Blender install approved by the user), push no, publish no. Local git commits only.
User's words: "focusing on the ui/ 3d interactive (can use blender too) for user experience instead of too many readeable text" / "use mobbin mcp to check where is the reference we can improve" / "install blender and keep looping until 9.9" / "your benchmark of 9/10 is to low compare to the reference. please proceed with loop until you hit 9.9/10"

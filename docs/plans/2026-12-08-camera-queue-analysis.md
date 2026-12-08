Camera and queue analysis

Goal

Give the operator a browser-accessible comparison of checkout interventions alongside the existing store demo, with reproducible evidence from the seven requested libraries.

Implementation

1. Reuse the RF-DETR, Supervision and ByteTrack benchmark. Apply Shapely zone geometry to its confirmed track coordinates. Keep annotated counts and camera errors visible.
2. Use SimPy to run paired checkout scenarios with the same customers and service requirements. Use JuPedSim to move pedestrians through the resulting queue footprint. Use PedPy to measure the trajectories in the affected corridor.
3. Select a recommendation from the computed metrics and disclose the scenario assumptions. Export compact results for an analysis view linked from the landing screen.

Verification

Reconcile the camera zones with the saved 383-frame benchmark. Exercise queue and crowd scenarios with fixed inputs and verify reproducibility and physical units. Check an adjacent demand case, the installed Python libraries, TypeScript compilation, the existing tests, the production build and browser navigation.

Scope

The analysis runs offline and serves recorded results in the web build. Camera occupancy is measured in image space. Store dimensions, service times and demand scaling are scenario assumptions.

Verified on 8 December 2026

The full camera refresh reproduced all 383 count rows. Four Python regression checks passed, including regeneration of the browser evidence. Type-checking and the production build passed. Chrome tested landing-page navigation, both demand presets, all resource combinations and mobile layout on the development server and production output. The existing TypeScript suite recorded 70 passing and 14 failing tests on both the working tree and a clean copy of baseline 288ce47.

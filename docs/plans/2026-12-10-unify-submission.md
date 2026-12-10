# Consolidate the published OmniFlow release

Use master as the default checkout for the twin, camera pages, relay, deck, datasets and submission draft. Preserve the published Git histories. Use the deployed release as the baseline for runtime files.

1. Keep the twin at the repository root. Import the combined camera and submission branches under camera-benchmark and the deployed presentation under pitch-deck.
2. Point assembly, verification and the project README at the files in this checkout. Compare the saved portal text with the local evidence.
3. Build the twin, run its tests and camera checks, and compare production assets and datasets with the assembled checkout. Verify the default branch and clean canonical local checkout against the merged commit.

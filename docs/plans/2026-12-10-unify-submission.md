# Consolidate the published OmniFlow release

Use master as the default checkout for the twin, camera pages, relay, deck, datasets and submission draft. Preserve the published Git histories. Use the deployed release as the baseline for runtime files.

1. Keep the twin at the repository root. Import the combined camera and submission branches under camera-benchmark and the deployed presentation under pitch-deck.
2. Point assembly, verification and the project README at the files in this checkout. Compare the saved portal text with the local evidence.
3. Build the twin, run its tests and camera checks, and compare production assets and datasets with the assembled checkout. Verify the default branch and clean canonical local checkout against the merged commit.

## Verification on 10 December 2026

The canonical D-drive checkout built the twin and assembled the camera pages. HTTP responses for all 87 twin assets, 20 relay assets and 82 presentation assets matched the local files byte for byte. This included the surge, network dataset, relay trial and camera replay JSON files. The presentation build reproduced all 82 published files.

| Deployed component | Cloudflare Worker version serving 100% of traffic | Imported release |
|---|---|---|
| Twin and dashboard | cd06b1ea-8426-4395-a76f-4882e881e1d3 | 7634682, runtime at 361566e |
| Camera pages and mobile relay | 162d8273-9230-4d60-9129-956b429295e3 (relay) | 3efb345, with benchmark and submission evidence from 24ab546 |
| Pitch deck and demo video | a6d86dc7-ffb1-43a7-95ef-c8dfc53f8325 | 0056e57 |

The twin passed type checking and 456 tests. The relay passed seven tests, the camera evaluator passed ten, and all 13 shared assets matched across the three local copies. The saved portal summary and description matched the tracked text after whitespace normalization. All eight portal image SHA-256 hashes matched their tracked files.

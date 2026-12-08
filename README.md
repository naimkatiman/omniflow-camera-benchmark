# OmniFlow visitor flow

Try the [Raya concourse simulation](https://omniflow-camera-benchmark.pages.dev/) as a floor supervisor at a fictional Kuala Lumpur mall. The landing page opens on nine people waiting. Open a second staffed lane or keep one lane, then inspect the same walkway after the response. Scenario controls let you change arrivals, compare staffing choices and interrupt the simulated signal. The [supervisor console](https://omniflow-camera-benchmark.pages.dev/console.html) retains the full minute-by-minute replay. The [release gallery](cook/ROUNDS.md) links to each saved version.

The queue starts with three people waiting. Six people join in the ordinary minute and twelve in the rush. Each staffed till calls one waiting person every ten seconds. The first five people fit in the queue zone, the next three occupy the passage and any additional people reach the entrance. Obstruction time measures seconds of overlap during each minute.

The Malaysian camera feed and 5G link are simulated. Interrupting the final ten seconds of updates hides the current queue estimate and prompts a floor check. A proposed pilot would compare edge-model counts with staff observations and measure time from obstruction to a confirmed decision over a real connection. The [AI NXT Visitor Flow brief](https://krackeddevs.com/ainxt/challenges/visitor-flow) and [U Mobile Enterprise Innovation Platform](https://www.u.com.my/en/enterprise-innovation-platform) informed this design. See also the organiser's 7 December briefing, pp. 4–6, 12 and 14–15.

## Live mobile uplink

For a two-device test, open the [live uplink](https://omniflow-live-uplink.m-naim.workers.dev/). A camera computer can publish observations over a 5G hotspot, or a phone can replay measured zone counts over mobile data. The supervisor receives current readings and can confirm or dismiss a sustained spill candidate. [Field trial and detector setup](live/README.md)

For recorded trials, [review the clip in Label Studio and score the supervisor export](evaluation/README.md). The workflow measures missed blockages and false alerts independently of the supervisor’s decision.

## Lisbon camera-count benchmark

The [camera evidence](https://omniflow-camera-benchmark.pages.dev/benchmark.html) uses a recorded corridor in Lisbon.

8 December 2026

The pipeline counted both annotated crossings in the correct direction. It assigned the same tracker ID to both events, which the annotations attribute to different people. Left-zone occupancy exceeded the annotated count in 343 of 383 frames.

| Zone | Annotated person-frames | Predicted person-frames | Mean absolute error, people per frame | Frames with exact count |
|---|---:|---:|---:|---:|
| Left | 1,183 | 1,665 | 1.27 | 39 / 383 |
| Right | 202 | 154 | 0.13 | 335 / 383 |

Both zones matched in the same 39 frames. A person-frame is one person counted in one frame. On a four-thread CPU run, decoding, inference, tracking and scoring took 107 seconds for 15.32 seconds of video, about 3.6 frames per second. This timing excludes model loading.

| Direction | Annotated frame and ID | Predicted frame and ID | Timing difference |
|---|---|---|---:|
| Right to left | 87, ID 2 | 87, ID 3 | 0 frames |
| Left to right | 234, ID 3 | 235, ID 3 | 1 frame late |

Two events matched and there were no extra events. One predicted track stayed on the left for 382 frames, with its horizontal anchor varying by less than two pixels. The annotations cover moving targets. These numbers alone cannot distinguish an unlabelled person from a false detection. Two events in a single camera view do not establish a general crossing accuracy rate. [Annotation scope](https://homepages.inf.ed.ac.uk/rbf/CAVIAR/gt.htm)

## Left-zone overcount investigation, 8 December 2026

Two tracks contribute 522 left-zone person-frames. ID 2 appears in frames 1 through 382 (382 frames). ID 6 appears in frames 243 through 382 (140 frames). In frame 243 the boxes cover two distinct figures standing side by side in the far corridor. The XML labels cover four other people. The image pairs the original frame with an overlay. Yellow marks the two distant tracks, cyan marks the other tracks and green marks the XML boxes. [Annotated frame 243](public/frame-243.png)

For a diagnostic comparison, omit IDs 2 and 6 from tracks.csv and recount the remaining tracks on each side of x = 192.

| Left-zone metric | Baseline | After omitting the two tracks |
|---|---:|---:|
| Predicted person-frames (1,183 annotated) | 1,665 | 1,143 |
| Frames over the annotated count | 343 | 1 |
| Frames at the annotated count | 39 | 342 |
| Frames under the annotated count | 1 | 40 |
| Mean absolute error, people per frame | 1.27 | 0.11 |

The two tracks masked undercounts elsewhere. Once omitted, the left count falls short in 40 frames. The sole remaining overcount is frame 234, when the tracker registers the outbound crossing one frame late. The right count is still exact in 335 frames. Both crossing directions, times and tracker IDs are identical in the two comparisons.

The diagnostic used all 383 saved frames. A fresh model run reproduced the first 1,347 saved track records through frame 300 before exhausting available memory. It supplied the detection boxes for the visual check.

## Floor-area occupancy benchmark, 8 December 2026

Two independent AI visual reviews counted everyone visible inside a fixed corridor area on frames 0, 25, …, 375. This samples the same 15.32-second clip once per second and includes startup. Both reviews used source images without model boxes or XML labels. They agreed on the definite occupants, including the stationary white-shirted person, and on which side each occupied. They differed on the adjacent dark silhouette. Its outline changes, but the post obscures its feet. The two boxes in the earlier frame-243 diagnostic therefore do not establish two separate people. [All 16 reviewed frames](public/occupancy-review.jpg)

| Interpretation of the dark silhouette | Visual count summed across 16 samples | Tracker count summed across samples | Frames exact | Frames under | Frames over | Mean absolute error, people per sample |
|---|---:|---:|---:|---:|---:|---:|
| Count confirmed people only | 66 | 68 | 8 | 2 | 6 | 0.625 |
| Count the silhouette as one additional person throughout | 82 | 68 | 6 | 10 | 0 | 0.875 |

Two misses hold under either interpretation. At frame 0 the tracker has zero confirmed tracks and at least three people are visible inside the area. At frame 100 two walkers overlap and the tracker counts three of at least four. From frame 250 onward, the six sampled totals each include the uncertain silhouette. Right-side counts match on all 16 samples, with one person on that side at frames 75, 250 and 275 and zero on the other 13 samples. These are count comparisons from one camera. The small difference between the aggregate totals conceals errors in individual frames.

The floor boundary was set before scoring. Its clockwise vertices in the original 384 × 288 image are (83,32), (159,32), (290,252) and (98,252). A person's estimated foot midpoint on or inside the boundary counts. A point at x ≥ 192 counts on the right. A red-shouldered walker at frame 150 and a crossing pedestrian at frame 175 are each within four pixels of the left edge. Both reviews placed their midpoints inside. Manual points include a few nearby outside cases so those decisions can be inspected. The orange ring marks the estimated position of the uncertain silhouette. [Visual foot labels](public/occupancy-labels.csv)

For reproduction, apply the same polygon to each saved detection's bottom centre. All 72 sampled track IDs matched a unique fresh person detection on the original frame at exactly the saved horizontal position and confidence. All 55 vertical positions covered by the earlier sequential replay also matched. Of the 72 sampled anchors, 68 fell inside the polygon. Frame 0 has no anchors. To check point membership numerically, require 32 ≤ y ≤ 252 and 83 + 15(y − 32)/220 ≤ x ≤ 159 + 131(y − 32)/220. [Sampled tracker anchors](public/occupancy-anchors.csv)

## Method

The input was EnterExitCrossingPaths1cor, a Lisbon shopping-centre corridor, 384 by 288 pixels at 25 frames per second. Each decoded frame was aligned by zero-based index with the corresponding XML frame. All individual boxes were included, including occluded observations. Group boxes were excluded.

RF-DETR Nano used stock COCO weights on RGB frames at a detection threshold of 0.10. Only person detections (class 1) went into Roboflow ByteTrack at 25 fps with its default association settings. Supervision supplied the bottom-centre coordinates of confirmed tracks. The script assigned x < 192 to the left zone and x >= 192 to the right. The XML box centre has the same horizontal coordinate as its bottom centre.

A crossing required a change of side by the same ID in consecutive frames. Predictions and labels were scored separately. Each predicted event could match at most one labelled event of the same direction within five frames (0.20 seconds). Matching individual IDs across sources was outside this event-count metric.

## Reproduction

The inputs are credited to the EC Funded CAVIAR project/IST 2001 37540. Place both downloads in the local .run directory under their original names. The script checks both file hashes before inference. [Dataset and attribution](https://groups.inf.ed.ac.uk/vision/DATASETS/CAVIAR/CAVIARDATA1/) · [Video](https://groups.inf.ed.ac.uk/vision/DATASETS/CAVIAR/CAVIARDATA2/EnterExitCrossingPaths1cor/EnterExitCrossingPaths1cor.mpg) · [XML labels](https://groups.inf.ed.ac.uk/vision/DATASETS/CAVIAR/CAVIARDATA2/EnterExitCrossingPaths1cor/ceecp1gt.xml)

Run from this directory in PowerShell. Create the .run directory for the two downloads first. These commands create the environment with Python 3.12 and uv. The validator writes its outputs at the repository root. The published baseline is in public/.

```powershell
uv venv --python 3.12 .run/venv
uv pip install --python .run/venv/Scripts/python.exe --torch-backend cpu rfdetr==1.13.0 supervision==0.32.3 trackers==2.7.0 torch==2.15.0 torchvision==0.29.2 av==19.0.2
.run/venv/Scripts/python.exe validate.py
```

The model checkpoint matched the upstream MD5 fb6504cce7fbdc783f7a46991f07639f. The per-frame counts, confirmed tracks and event results are available in [counts.csv](public/counts.csv), [tracks.csv](public/tracks.csv) and [results.json](public/results.json). Independent scoring from the XML labels and saved tracks reproduced every count row and both directional event matches.

## Dataset credit

Source footage and original annotations for EnterExitCrossingPaths1cor come from the EC Funded CAVIAR project/IST 2001 37540. OmniFlow selected frames and added detection boxes, a counting area, foot markers and labels. The adapted images and derived benchmark data are shared under Creative Commons Attribution-ShareAlike (CC BY-SA). [CAVIAR project](https://homepages.inf.ed.ac.uk/rbf/CAVIAR/) ? [Dataset and terms](https://homepages.inf.ed.ac.uk/rbf/CAVIARDATA1/)

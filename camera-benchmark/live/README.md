# Run a 5G field trial

Open the [supervisor console](https://omniflow-live-uplink.m-naim.workers.dev/) on the floor lead’s device and choose **Create trial session**. The service issues different private links for publishing observations and reviewing them. Use one sender per session. Keep the device clocks synchronized.

## Optional operator brief

Run `python live/operator_brief.py` and paste a supervisor link from the standalone trial at `omniflow-live-uplink.m-naim.workers.dev` into the hidden prompt. For a fresh reading, the script sends the zone counts, source, and alert status to OpenRouter for an explanation. Supply your own API key through `OPENROUTER_API_KEY` or the hidden prompt. Staff review the alert in the supervisor console.

## Phone uplink

1. Open the sender link on a phone. For a cellular trial, turn off Wi-Fi, use mobile data, verify the handset’s 5G indication and select the operator-reported 5G option. Leave the connection unspecified if its radio type is unknown.
2. Replay the camera samples. The phone sends 16 stored RF-DETR/ByteTrack observations from a Lisbon corridor, approximately one per second. The two adjacent test zones exercise the alert path. The footage has no verified checkout queue.
3. Watch the supervisor screen. Two or more detections in the queue zone plus at least one in the passage for three seconds trigger a request for a floor check. Confirm or dismiss after checking the scene. A break in the sequence or a long gap restarts the evidence window. After ten seconds without fresh data the current counts become unknown.
4. Download the sender’s trial CSV. The HTTP round-trip time uses one clock and includes the network and service response. The sender’s network declaration and Cloudflare’s observed network organisation, ASN and edge location are separate evidence. An ASN alone cannot identify the radio technology.

For a Wi-Fi comparison, create a fresh session and replay the same samples from the same phone. Compare acknowledged sample counts and median round-trip times, and record the location and handset’s connectivity indication for each run. A trial over this path measures application delivery, not a 5G radio-link latency guarantee.

## Camera or local recording

Use the Python environment in the [camera benchmark reproduction instructions](../README.md#reproduction). Connect the edge computer to a 5G handset hotspot or cellular router. Create a fresh supervisor session, then run the sender from the repository root. Paste the private sender link at its prompt.

Example for a Windows USB camera:

```powershell
.run/venv/Scripts/python.exe edge_sender.py --camera "Integrated Camera" --queue-zone 0,0,0.5,1 --passage-zone 0.5,0,1,1
```

Example for a recording:

```powershell
.run/venv/Scripts/python.exe edge_sender.py --video .run/EnterExitCrossingPaths1cor.mpg --queue-zone 0,0,0.5,1 --passage-zone 0.5,0,1,1
```

Replace the example rectangles with the actual queue and passage in the camera view. Coordinates are normalized left, top, right, bottom and rectangles must have no overlapping area. Add `--network 5g-reported` only after checking the hotspot’s cellular bearer. The edge sender samples fresh frames and runs RF-DETR Nano locally with a person detection threshold of 0.50. It assigns each detection by its bottom centre, sends counts only, and skips superseded frames when processing falls behind. The phone replay uses previously confirmed tracks from the separate benchmark with different model settings.

## Check whether the alert helps

Stage a queue spill and a group stopping to talk with consenting participants. Have a second observer independently mark each interval when the passage is actually blocked. Compare those times with the candidate alert, then record the supervisor’s confirmation or dismissal. Count false alerts and missed blocked intervals. A sustained count pattern alone cannot establish why people stopped. Record time from ground-truth obstruction to alert separately from the service’s alert-to-decision time.

After a recorded take, choose **Download supervisor log (CSV)** on the supervisor screen. It includes every accepted observation and first decision, even if the supervisor refreshed the page or a later reading cleared the alert. Download it before the 30-minute session expires. The phone CSV records sender timing separately. The relay stores aggregate observations, recording fingerprints and decisions for the session lifetime; video and individual detection boxes stay at the source.

For accuracy testing, use one recording per new session. Keep the original file used by the detector and annotate it privately in Label Studio. The scorer uses the recording’s SHA-256 and media times to match the two exports. Camera-only sessions can export operational logs but have no recording timeline for scoring. [Independent review and scoring guide](../evaluation/README.md)

## Public deployment check, 8 December 2026

Both runs below reached the production relay through the test computer’s Wi-Fi connection and Cloudflare’s Kuala Lumpur edge (KUL). The radio type was unspecified. The browser used a 390-pixel mobile viewport. No physical 5G handset took part.

| Sender and source | Acknowledged samples | Median HTTP round trip | Range |
|---|---:|---:|---:|
| Browser replay of saved Lisbon detections | 16 of 16 | 30.5 ms | 26–45 ms |
| Python sender running RF-DETR on the local Lisbon recording | 16 | 48.6 ms | 34.6–66.0 ms |

A separate browser context received the alert and recorded an automated dismissal. Once readings stopped, the supervisor displayed unknown counts and disabled decisions. The Python sender opens a new TLS connection for each sample, so its timing includes connection setup. A handset run can supply the corresponding cellular measurements.

## Reproduce the deployment

The standalone Worker serves this console and API. Each trial uses an isolated SQLite-backed Durable Object. The public Pages site links to the Worker.

```sh
python live/build_replay.py
wrangler deploy --config live/wrangler.jsonc
```

The replay generator reads the published one-second anchor samples. In the 384 × 288 source image, both regions use y in [32, 252). The mock checkout uses x in [96, 160), and the passage uses x in [160, 256). Footage and original annotations are from the EC Funded CAVIAR project/IST 2001 37540. The derived replay is shared under CC BY-SA. [Dataset and terms](https://homepages.inf.ed.ac.uk/rbf/CAVIARDATA1/)

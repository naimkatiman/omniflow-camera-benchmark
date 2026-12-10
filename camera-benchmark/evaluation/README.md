# Evaluate a recorded visitor-flow trial

Use the same recording for two independent steps. A reviewer labels what happened on the floor. The edge sender runs the detector and a supervisor responds to alerts. The scorer matches the exports by the video's SHA-256 and timeline. Video stays local throughout.

## Record and label

1. With consenting participants, record separate development and held-out takes showing normal flow, a checkout spill, and people stopping to talk. Mark the checkout and passage boundaries on the floor or provide a neutral diagram. Agree on what prevents a person from using the passage. Reserve the held-out take before tuning the alert rule.
2. Prepare the final browser-playable file first. Use H.264, 8-bit 4:2:0, constant frame rate, an MP4 starting at zero, and silent or AAC audio. Use that exact file for both inference and review. Place it under Label Studio's private local-files document root. Keep the files and exports outside the public site.
3. In Label Studio Community, use [label_config.xml](label_config.xml) as the project's labelling interface. Enable local file serving for a private media root, bind the service to loopback, and configure a subdirectory of that root as the project's local source storage. Use files in that subdirectory when importing the prepared task manifest. This workflow was tested with Community 1.23.2. [Local storage instructions](https://labelstud.io/guide/storage.html#Local-storage)
4. Create a manifest with Python 3.12 and ffprobe on the path. Import the resulting JSON as tasks. For a practice take, use `--split development`. Each file gets its own task.

```powershell
python evaluation/prepare_task.py D:/private-media/staged/held-out.mp4 --media-root D:/private-media --split held-out --out D:/trial-results/task.json
```

The reviewer watches the clip without the detector overlay, supervisor decisions or alerts. Complete the queue panel, then the passage panel. Each plays the same source file at the same frame rate. Label each timeline from the first frame to the last, including frames that are clear or unobservable.

| Timeline | Values | Question |
|---|---|---|
| Queue | Queue, No queue, Unknown | Are people visibly waiting their turn at this checkout? |
| Passage | Blocked, Clear, Unknown | Can someone use the marked through-route normally? |

A chatting group can block a passage without queuing. If the view is occluded, mark Unknown. Submit the annotation and export the project's native **JSON** including task data and annotations. Keep each reviewer’s original file; select one completed review or adjudicate disagreements before scoring.

## Capture and score

Start a fresh [supervisor session](https://omniflow-live-uplink.m-naim.workers.dev/) for each take. Use the [edge sender](../live/README.md#camera-or-local-recording) in recording mode with the actual queue and passage rectangles. Run from beginning to end at normal speed. Keep device clocks synchronized. Confirm or dismiss candidates in the supervisor view as they arise.

When playback finishes, choose **Download supervisor log (CSV)** before the 30-minute session expires. It contains one row per accepted observation and one per accepted decision. A recording fingerprint and source playback time link these to Label Studio. The phone sender's RTT download serves a different purpose.

The relay caps the log at 4,096 accepted rows per session and rejects further writes at that limit. Sessions created before export logging became available cannot supply complete historical logs. Start a new session for the take in either case.

```powershell
python evaluation/score.py D:/trial-results/labels.json D:/trial-results/supervisor.csv
```

The command prints JSON. It defaults to held-out data. Add `--split development` for a practice run, or `--annotation-id ID` to select a particular completed review. A fresh session is required for each take. Mixed clips, ambiguous labels, rewinds and insufficient sample coverage produce an error.

## Interpret the score

The report scores physical passage blockage and simultaneous queue-plus-blockage separately. Co-occurrence alone does not establish that the queue caused the blockage. A candidate is counted once when it first appears, even if the same alert is still active in later samples. Inspect missed episodes, false alerts and duplicate alerts alongside the number of labelled episodes. Alerts in unknown or out-of-clip intervals are reported separately.

By default, the scorer matches an alert to the source frame that triggered it. Its detection delay runs from the labelled onset to that frame and excludes network delivery. Alert-to-decision time uses the relay clock alone. For a receipt-time analysis, supply an independently measured `--server-minus-sender-ms` offset (zero for clocks verified in sync). The scorer then includes estimated transit time and checks which label was active at delivery. It refuses a negative calibrated transit time. A dismissal is a supervisor response, independent of the reference label. A missing response has no measured response time.

## Development check

An 18-second synthetic recording contained two passage blockages. A checkout queue caused the first; a stationary group occupied the passage in the second. Scripted zone readings went through the production relay. Its supervisor export contained 18 observations and one automated confirmation. Scoring that log against the fixture's native Label Studio export found one matched blockage, one missed blockage and zero false alerts. The queue-associated episode triggered four seconds after onset on the source timeline. This checks scoring and export behavior. Field accuracy requires an independently labelled, held-out participant recording.
